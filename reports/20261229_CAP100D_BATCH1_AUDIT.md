# Batch 1 (D-100 ~ D-91) 數學答案與解析抽驗報告

- **工單 ID**：`wf_math-cap-100d-batch__batch-01__audit__20261229_171243`
- **工作流**：`math-cap-100d-batch`（`階段 A 穩固基礎` / `3. 數學抽驗`）
- **依據規格**：`d:/ANTIGRAVITY/028-1_國小數學APP/docs/SPEC_JUNIOR_100D_v1.2.0.md`
- **驗收目標**：`data/cap_100days/sets/d100.json` ～ `data/cap_100days/sets/d091.json`（共 10 份、100 題）
- **抽驗結論**：**PASS（全量 100 題 0 錯題、0 偽造年度、門禁全綠 Exit Code 0）**

---

## 一、全量盤點統計

| 檢查維度 | 實測結果 | 規格要求對照 | 狀態 |
| --- | --- | --- | --- |
| 檔案數與編碼 | 10 檔（`d100.json`–`d091.json`），皆 UTF-8 無 BOM | `schema_version = "2.0"`、`phase = "A"` | ✅ PASS |
| 總題數與每日題型配比 | 100 題；每日固定 `mcq` 4 + `fill` 2 + `error_spot` 2 + `visual_mcq` 2 | 階段 A 配比（`mcq 4 / fill 2 / error_spot 2 / visual_mcq 2`） | ✅ PASS |
| 題型合計 | `mcq` 40 / `fill` 20 / `error_spot` 20 / `visual_mcq` 20 / `non_choice` 0 / `group` 0 | `non_choice` 自階段 B（D-60）納入 | ✅ PASS |
| 來源分類 | `official` 54 / `variant` 26 / `error_spot_adapted` 20 | 拆解 `103–109` 年官方真題＋變體改編 | ✅ PASS |
| 課綱代碼 (`unit_code`) | 全數存在於 `data/curriculum_g7_g9.json`（23 大章） | 100% 合法對齊 | ✅ PASS |
| 選擇題正解分布 | `{0: 17, 1: 14, 2: 17, 3: 12}`（共 60 題 `mcq` + `visual_mcq`） | 選項 4 欄不重複、分布均勻 | ✅ PASS |

---

## 二、分項硬門禁查驗結果

### 1. 無偽造年度與官方真題雙向核對
- **無劇透／無偽造年度**：全部 10 檔 `source` 與 100 題 `origin_label` 僅引用 `103`、`104`、`105`、`106` 年會考真題，未出現 `113–115` 年劇透，亦無將變體題冒充官方年度情事；所有 `variant`（26 題）與 `error_spot_adapted`（20 題）之 `pass_rate` 皆為 `null`。
- **官方通過率 100% 吻合（54 / 54）**：以座標精準解析 `data/cap_100days/official_pdfs/103–106/{yr}_pass_rate.pdf`「數學」欄位，54 題 `official` 題目之 `pass_rate` 與心測中心公布值完全一致（0 誤差）。
- **官方參考答案 100% 吻合（40 / 40）**：`104–106` 年共 40 題 `official` 題目逐一比對 `{yr}_answers.pdf`「數學」欄與 `{yr}_math.pdf` 試題原文，JSON `answer_index` 與官方公布答案 100% 一致。其餘 14 題 `103` 年官方真題（因 `103_math.pdf`／`103_answers.pdf` 為無內嵌文字層之掃描 PDF）已全部人工逐題演算驗證正確。

### 2. 數學答案與四合一解析全量複算（100 / 100 題）
- **`mcq`（40 題）＋ `visual_mcq`（20 題）**：逐題複算題幹算式、選項內容與 `solution_steps`、`tactic_fast`、`verify_check`、`common_trap`，60 題正解皆唯一且無數學瑕疵。
- **`visual_mcq` SVG 視覺／數據一致性（20 題）**：全數含 `<svg>` 與 `viewBox`、採用 CSS 主題變數（無 `<script>`／`<foreignObject>`／外部 URL），且圖表數值（如 `D100-08` 線段比 `12:240 = 1:20`、`D099-06` 12 格塗色 5 格、`D095-03` 長條圖人數總和各 55 人、`D095-04` 盒狀圖 Q1/Q3 寬度、`D094-05` 直線象限位置）皆與題幹及正解完全相符。
- **`fill` `accepted_answers` 檢核（20 題）**：每題皆附非空 `accepted_answers` 與 `answer_hint`；以分數精算 (`fractions.Fraction`) 驗證多寫法等價性（例如 `D100-05`：`7.2 = 36/5 = 7又1/5`；`D099-07`：`4/3 = 1又1/3`；`D100-09`：`-57` / `−57`；`D092-08`：`-1` / `−1`），20 題皆數學等價且可被前端 `cap_100days.js` 之 `answerMatches()` 正確判定。
- **`error_spot` 糾錯步驟檢核（20 題）**：每題皆具 3–4 步 `shown_steps`，`wrong_step_index` 精準指向第一個出錯步驟，且 `fix_explanation` 與正解算式一致。
- **`non_choice` `rubric` 說明**：Batch 1（`D-100..D-91`）屬於階段 A，依規格書配比不含 `non_choice` 題型（實測 `0` 題）；同目錄示範檔 `d099_multitype_demo.json` 之 `non_choice` 題目具完整 `0/1/2/3` 分 `rubric`，並已通過 `verify_cap_100days_v2.js` 檢核。

---

## 三、執行指令與真實 Exit Code 證據

1. `node tests/verify_cap_100days.js` → **Exit Code 0** (`CAP_100DAYS_VERIFIED (23 chapters / 100 days / 7 tactics / D-100 10 questions) — ALL PASS`)
2. `node tests/verify_cap_100days_v2.js` → **Exit Code 0** (`CAP_100DAYS_V2_VERIFIED (6 question types / D-99 demo / SVG safe) — ALL PASS`)
3. Batch 1 全量數學／PDF 雙向抽驗腳本（`verify_batch01_audit.py`）→ **Exit Code 0**（`10 files / 100 questions / 0 failures`）

---

## 四、非阻塞整合備註（供後續階段參考，本次審驗未改動業務碼）
- `app/js/cap_100days.js` 目前之 `READY_DAYS` 仍僅註冊示範檔（`D-100 -> d100_sample.json`、`D-99 -> d099_multitype_demo.json`），待後續前端整合／CDP 驗收工單將 `d100.json`–`d091.json` 掛入 `READY_DAYS` 並執行 390px Light/Dark 實機截圖門禁。
