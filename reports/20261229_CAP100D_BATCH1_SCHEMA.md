# Batch 1 (D-100 ~ D-91) Schema 2.0 靜態門禁驗收報告

- **工單 ID**：`wf_math-cap-100d-batch__batch-01__schema__20261229`
- **工作流**：`math-cap-100d-batch`（`階段 A 穩固基礎` / `2. Schema門禁`）
- **接手執行**：`agy_fallback`（原通道一 `opencode/big-pickle` 觸發 `free usage limit reached` HTTP 429 / Exit Code 42 熔斷）
- **依據規格**：`D:\ANTIGRAVITY\028-1_國小數學APP\docs\SPEC_JUNIOR_100D_v1.2.0.md`
- **驗收結論**：**PASS（`verify_cap_100days_v2.js` 與 `verify_cap_100days.js` 皆 Exit Code `0`）**

---

## 一、故障原因確認

- 讀取 `J:\我的雲端硬碟\ANTIGRAVITY_SPEC\archive\failed_superseded\wf_math-cap-100d-batch__batch-01__schema__20261229_error.json` 與本機執行日誌 `D:\ANTIGRAVITY\028-1_國小數學APP\reports\logs\wf_math-cap-100d-batch__batch-01__schema__20261229.log`：
  - 通道一 `opencode/big-pickle` 於 `2026-12-29T17:35:43+08:00` 啟動即收到 provider 429 `FreeUsageLimitError`（`Free usage limit reached`），`QUOTA_FUSE: CHANNEL_1_LADDER_EXHAUSTED_429 (tried=2)`，Exit Code `42`。

---

## 二、驗證器補強與實測結果

1. **補齊 `tests/verify_cap_100days_v2.js` 每日批次掃描（Section 5）**：
   - 原版 `verify_cap_100days_v2.js` 僅檢核 `d099_multitype_demo.json` 與前端檔案，未涵蓋 `d100.json`～`d091.json`。
   - 本次保留全部原有示範檔與前端契約檢查，並新增第 5 節掃描 `data/cap_100days/sets/d\d{3}.json`（強制檢查 Batch 1 `d100.json`～`d091.json` 存在性、UTF-8 無 BOM、`schema_version === "2.0"`、`day_id`、`phase === "A"`、無 `113–115` 年劇透、12 項必填題目欄位、`unit_code` 存在於 `data/curriculum_g7_g9.json` 23 大章、`origin_type`／`pass_rate` 規則、四合一解析、各題型專屬欄位、SVG 安全性、階段 A 每日配比 `{mcq:4, fill:2, error_spot:2, visual_mcq:2}` 與選擇題正解索引分布）。
2. **實測指令與真實 Exit Code**：
   - `node tests/verify_cap_100days_v2.js` → **Exit Code `0`**（`DAILY_SETS_VERIFIED: 10 files, 100 questions`，`CAP_100DAYS_V2_VERIFIED (6 question types / D-99 demo / SVG safe / daily sets) — ALL PASS`）
   - `node tests/verify_cap_100days.js` → **Exit Code `0`**（`CAP_100DAYS_VERIFIED (23 chapters / 100 days / 7 tactics / D-100 10 questions) — ALL PASS`）
3. **Batch 1 (D-100 ~ D-91) 摘要**：
   - 10 份檔案（`d100.json`～`d091.json`），皆 UTF-8 無 BOM，合計 100 題。
   - 每日固定配比：`mcq: 4` / `visual_mcq: 2` / `fill: 2` / `error_spot: 2`（階段 A 規格）。
   - 選擇題（60 題 `mcq` + `visual_mcq`）`answer_index` 總分布：`{"0":17,"1":14,"2":17,"3":12}`。
   - 全數 `unit_code` 皆合法存在於 `data/curriculum_g7_g9.json`（23 大章）。
