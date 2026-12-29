#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tools/fetch_cap_official_pdfs.py — 國中教育會考官方 PDF 通用抓取工具

資料來源：臺師大心測中心公開頁面 https://cap.rcpet.edu.tw/exam/{year}/{year}exam.html
用途：一鍵下載指定年度（103~115）與科目（數學/國文/英文/社會/自然）的官方試題本、
      參考答案、各題通過率、各題鑑別度，供數學會考 APP 與未來其他科目 APP 重用。

用法範例：
  python tools/fetch_cap_official_pdfs.py --years 115,114,113 --subjects math --include-stats
  python tools/fetch_cap_official_pdfs.py --years 114 --subjects chinese,english_read,social,science
"""

import argparse
import json
import os
import re
import ssl
import sys
import tempfile
import urllib.request
from pathlib import Path

for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "data" / "cap_100days" / "official_pdfs"

SUBJECT_KEYWORDS = {
    "math": ["數學科"],
    "chinese": ["國文科"],
    "english_read": ["英語（閱讀）", "英語(閱讀)", "英文（閱讀）"],
    "english_listen": ["英語（聽力）", "英語(聽力)", "英文（聽力）"],
    "social": ["社會科"],
    "science": ["自然科"],
    "writing": ["寫作測驗"],
}

STAT_KEYWORDS = {
    "answers": ["參考答案"],
    "pass_rate": ["各題通過率"],
    "discrimination": ["各題鑑別度"],
}

DRIVE_ID_RE = re.compile(r"/file/d/([a-zA-Z0-9_-]+)")
LINK_RE = re.compile(r'href="(https://drive\.google\.com/file/d/[^"]+)"[^>]*>(.*?)</a>', re.S)


def make_ctx() -> ssl.SSLContext:
    return ssl.create_default_context()


def http_get(url: str, ctx: ssl.SSLContext, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        return resp.read()


def atomic_write(dest: Path, data: bytes) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".tmp_", dir=str(dest.parent))
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        os.replace(tmp_path, dest)
    except Exception:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise


def extract_links(year: str, ctx: ssl.SSLContext) -> dict:
    page_url = f"https://cap.rcpet.edu.tw/exam/{year}/{year}exam.html"
    html = http_get(page_url, ctx, timeout=20).decode("utf-8", errors="replace")
    found = {}
    for m in LINK_RE.finditer(html):
        href = m.group(1)
        label = re.sub(r"<[^>]+>", "", m.group(2)).strip()
        id_m = DRIVE_ID_RE.search(href)
        if not id_m:
            continue
        fid = id_m.group(1)
        for key, kws in {**SUBJECT_KEYWORDS, **STAT_KEYWORDS}.items():
            if key not in found and any(kw in label for kw in kws):
                found[key] = {"label": label, "file_id": fid, "view_url": href}
    return found


def download_drive_pdf(file_id: str, dest: Path, ctx: ssl.SSLContext, force: bool = False) -> tuple:
    if dest.exists() and not force and dest.stat().st_size > 1024:
        head = dest.read_bytes()[:4]
        if head == b"%PDF":
            return ("skipped_exists", dest.stat().st_size)
    url = f"https://drive.google.com/uc?export=download&id={file_id}"
    data = http_get(url, ctx, timeout=45)
    if data[:4] != b"%PDF":
        raise RuntimeError(f"下載內容非 PDF（file_id={file_id}, bytes={len(data)}）")
    atomic_write(dest, data)
    return ("downloaded", len(data))


def main() -> int:
    parser = argparse.ArgumentParser(description="抓取國中教育會考官方 PDF 試題與統計表")
    parser.add_argument("--years", default="115,114,113", help="逗號分隔民國年度，例如 115,114,113")
    parser.add_argument(
        "--subjects",
        default="math",
        help="逗號分隔科目：math,chinese,english_read,english_listen,social,science,writing,all",
    )
    parser.add_argument("--include-stats", action="store_true", help="一併下載參考答案、通過率、鑑別度")
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT), help="輸出根目錄")
    parser.add_argument("--force", action="store_true", help="強制覆蓋既有 PDF")
    args = parser.parse_args()

    years = [y.strip() for y in args.years.split(",") if y.strip()]
    if args.subjects.strip().lower() == "all":
        subjects = list(SUBJECT_KEYWORDS.keys())
    else:
        subjects = [s.strip() for s in args.subjects.split(",") if s.strip()]
        for s in subjects:
            if s not in SUBJECT_KEYWORDS:
                print(f"ERROR: 未知科目 '{s}'，可用：{', '.join(SUBJECT_KEYWORDS.keys())}", file=sys.stderr)
                return 1

    want_keys = list(subjects)
    if args.include_stats:
        want_keys.extend(STAT_KEYWORDS.keys())

    out_root = Path(args.out_dir)
    ctx = make_ctx()
    summary = {"years": {}, "ok": True}

    for yr in years:
        print(f"=== 處理 {yr} 年 ===")
        links = extract_links(yr, ctx)
        yr_dir = out_root / yr
        yr_report = {}
        for key in want_keys:
            meta = links.get(key)
            if not meta:
                print(f"  [MISS] {yr}_{key}: 官方頁面未找到對應連結")
                yr_report[key] = {"status": "missing"}
                continue
            dest = yr_dir / f"{yr}_{key}.pdf"
            status, size = download_drive_pdf(meta["file_id"], dest, ctx, force=args.force)
            print(f"  [{status.upper()}] {dest.name} ({size} bytes) — {meta['label']}")
            yr_report[key] = {
                "status": status,
                "size": size,
                "file_id": meta["file_id"],
                "label": meta["label"],
                "path": str(dest),
            }
        summary["years"][yr] = yr_report

    manifest_path = out_root / "fetch_manifest.json"
    atomic_write(manifest_path, (json.dumps(summary, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    print(f"完成！清單已寫入：{manifest_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
