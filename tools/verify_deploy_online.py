#!/usr/bin/env python3
"""確定性線上部署一致性驗證腳本（不依賴任何模型）。

檢查項目：
1. 線上 VERSION 與本機 VERSION 是否完全相同（HTTP 200 + 去空白全等比對）。
2. 指定目錄（預設 data/cap_100days/sets/d*.json）之每一份檔案：
   - 線上回傳 HTTP 200
   - 線上內容與本機檔案之 SHA-256 雜湊值完全一致

用法：
  python tools/verify_deploy_online.py
  python tools/verify_deploy_online.py --days d100 d099 d098
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BASE_URL = "https://math-108.pages.dev"
TIMEOUT_SEC = 15


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fetch_bytes(url: str) -> tuple[int, bytes, str | None]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "math108-verify-deploy/1.0",
            "Cache-Control": "no-cache",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_SEC) as resp:
            return resp.status, resp.read(), None
    except urllib.error.HTTPError as e:
        return e.code, b"", f"HTTP {e.code}"
    except Exception as e:
        return 0, b"", f"{type(e).__name__}: {e}"


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Verify deployed online files match local SHA-256.")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--days", nargs="*", help="Only check specific day stems, e.g. d100 d099")
    args = parser.parse_args()

    base = args.base_url.rstrip("/")
    local_ver_path = ROOT / "VERSION"
    if not local_ver_path.is_file():
        print(f"FAIL: missing local {local_ver_path}")
        return 1
    local_ver = local_ver_path.read_text(encoding="utf-8").strip()

    ver_url = f"{base}/VERSION"
    status, body, err = fetch_bytes(ver_url)
    online_ver = body.decode("utf-8", errors="replace").strip() if status == 200 else ""
    ver_match = status == 200 and online_ver == local_ver
    print(f"[VERSION] local={local_ver} online={online_ver or err} http={status} match={ver_match}")

    sets_dir = ROOT / "data" / "cap_100days" / "sets"
    if args.days:
        targets = [sets_dir / f"{d.removesuffix('.json')}.json" for d in args.days]
    else:
        targets = sorted(
            p for p in sets_dir.glob("d*.json") if len(p.stem) == 4 and p.stem[1:].isdigit()
        )

    if not targets:
        print("FAIL: no target JSON files found")
        return 1

    mismatches = []
    for fp in targets:
        if not fp.is_file():
            mismatches.append((fp.name, "local_missing"))
            print(f"[FILE] {fp.name}: FAIL (local_missing)")
            continue
        local_bytes = fp.read_bytes()
        local_hash = sha256_bytes(local_bytes)
        rel = fp.relative_to(ROOT).as_posix()
        url = f"{base}/{rel}"
        st, rbytes, rerr = fetch_bytes(url)
        if st != 200:
            mismatches.append((fp.name, f"online_{rerr or st}"))
            print(f"[FILE] {fp.name}: FAIL http={st} ({rerr})")
            continue
        online_hash = sha256_bytes(rbytes)
        ok = online_hash == local_hash
        if not ok:
            mismatches.append((fp.name, f"sha256_mismatch local={local_hash[:12]} online={online_hash[:12]}"))
        print(f"[FILE] {fp.name}: {'PASS' if ok else 'FAIL'} http={st} sha256={online_hash[:12]}")

    all_ok = ver_match and len(mismatches) == 0
    result = {
        "base_url": base,
        "local_version": local_ver,
        "online_version": online_ver,
        "online_version_match": ver_match,
        "checked_files": len(targets),
        "mismatches": mismatches,
        "all_ok": all_ok,
    }
    print(json.dumps(result, ensure_ascii=False))
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
