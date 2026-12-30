# Batch 2 (D-90 ~ D-81) Schema 2.0 靜態門禁驗收報告

- **Job ID**：`wf_math-cap-100d-batch__batch-02__schema__20261230_200640`（最新一輪重跑複驗全綠；前輪 `..._200157` 等亦全綠，題庫零修改）
- **工作流**：`math-cap-100d-batch`（`階段 A 穩固基礎` / `2. Schema門禁`）
- **依據規格**：`docs/SPEC_JUNIOR_100D_v1.2.0.md`（含 v1.3.1 階段 A：每日 9 單選＋Q10 非選、100% 官方真題）
- **驗收結論**：**PASS（`verify_cap_100days_v2.js` 與獨立驗證腳本皆 Exit Code `0`）**

---

## 一、門禁補強

- 在 `tests/verify_cap_100days_v2.js` 第 5 節新增 **Batch 2 題包存在性檢查**（`d090.json`～`d081.json` 共 10 檔），與原 Batch 1 存在性檢查並列；其餘原有逐檔 Schema 掃描（UTF-8 無 BOM、`schema_version=2.0`、`day_id`、`phase=A`、無 113–115 年劇透、12 項必填欄位、`unit_code` 合法、`origin_type=official`、四合一解析、`non_choice` rubric 0–3、v1.3.1 配比、答案分布均衡）全數沿用。

## 二、驗證指令與真實 Exit Code

| 驗證指令 | Exit Code | 結果摘要 |
| --- | :---: | --- |
| `node tests/verify_cap_100days_v2.js` | 0 | `DAILY_SETS_VERIFIED: 20 files, 200 questions`；`CAP_100DAYS_V2_VERIFIED (6 question types / D-99 demo / SVG safe / daily sets) — ALL PASS` |
| `python _scratch/20261230_002_verify_batch2_independent.py` | 0 | `batch2_files=10 total_questions=100`；`types={'mcq': 90, 'non_choice': 10}`；`origins={'official': 100}`；`official_answers_crosschecked=90 pass_rate_crosschecked=90`；`ERRORS=0 RESULT=PASS` |

## 三、Batch 2 (D-90 ~ D-81) 摘要

| 檔案 | day_id | 題數 | 題型 | SHA-256（前 16 碼） |
| --- | --- | ---: | --- | --- |
| `d090.json` | D-90 | 10 | 9 mcq + 1 non_choice | `7529762C81E13FA4` |
| `d089.json` | D-89 | 10 | 9 mcq + 1 non_choice | `722C9EB1E73863AB` |
| `d088.json` | D-88 | 10 | 9 mcq + 1 non_choice | `05B99E3BCEFCED3E` |
| `d087.json` | D-87 | 10 | 9 mcq + 1 non_choice | `43890A1952B8B92C` |
| `d086.json` | D-86 | 10 | 9 mcq + 1 non_choice | `3C2E44C6458F540B` |
| `d085.json` | D-85 | 10 | 9 mcq + 1 non_choice | `5A3F5F2C46B28E82` |
| `d084.json` | D-84 | 10 | 9 mcq + 1 non_choice | `2A164D7AA0A745AA` |
| `d083.json` | D-83 | 10 | 9 mcq + 1 non_choice | `16811C8DA3F8F22A` |
| `d082.json` | D-82 | 10 | 9 mcq + 1 non_choice | `8BF6342221B78188` |
| `d081.json` | D-81 | 10 | 9 mcq + 1 non_choice | `7C55505E29899DA9` |

- 合計 **10 檔 / 100 題**，全數 UTF-8 無 BOM、`spec_version: v1.3.1`、`origin_type: official`、`unit_code` 全數存在於 `data/curriculum_g7_g9.json`（23 大章）。
- 選擇題（90 題）`answer_index` 分布：`{0: 20, 1: 22, 2: 25, 3: 23}`；與 `_scratch/cap_pool_meta.json` 官方答案表交叉核對 90/90、`pass_rate` 交叉核對 90/90，零誤差。
- 題庫檔案本輪未修改（SHA-256 與前輪一致）；全程零 Git 操作、無 429/reCAPTCHA、未自行發送 Telegram 推播。

---

## 四、2026-12-30 20:16 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_201123`）複驗

- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔存在、UTF-8 無 BOM、每檔 10 題（9 mcq＋1 non_choice，合計 100 題），100% 官方真題，本輪零資料變更（SHA-256 前 16 碼與前輪一致：d081 `7C55505E29899DA9`、d082 `8BF6342221B78188`、d083 `16811C8DA3F8F22A`、d084 `2A164D7AA0A745AA`、d085 `5A3F5F2C46B28E82`、d086 `3C2E44C6458F540B`、d087 `43890A1952B8B92C`、d088 `05B99E3BCEFCED3E`、d089 `722C9EB1E73863AB`、d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`）。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`、`RESULT=PASS`、`official_answers_crosschecked=90`、`pass_rate_crosschecked=90`、`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`）。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, typeTotals={mcq:90, non_choice:10}, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`）。
- 結案 JSON 已寫入 `J:\我的雲端硬碟\ANTIGRAVITY_SPEC\done\wf_math-cap-100d-batch__batch-02__schema__20261230_201123_result.json`。
- 全程未修改任何題庫或程式碼、零 Git 操作、無 429/reCAPTCHA、未自行發送 Telegram 推播。

---

## 五、2026-12-30 20:21 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_201637`）複驗

- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔存在、UTF-8 無 BOM、每檔 10 題（9 mcq＋1 non_choice，合計 100 題），100% 官方真題，本輪零資料變更（SHA-256 前 16 碼與前輪一致：d081 `7C55505E29899DA9`、d082 `8BF6342221B78188`、d083 `16811C8DA3F8F22A`、d084 `2A164D7AA0A745AA`、d085 `5A3F5F2C46B28E82`、d086 `3C2E44C6458F540B`、d087 `43890A1952B8B92C`、d088 `05B99E3BCEFCED3E`、d089 `722C9EB1E73863AB`、d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`）。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`、`RESULT=PASS`、`official_answers_crosschecked=90`、`pass_rate_crosschecked=90`、`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`）。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, typeTotals={mcq:90, non_choice:10}, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`）。
- 結案 JSON 已寫入 `J:\我的雲端硬碟\ANTIGRAVITY_SPEC\done\wf_math-cap-100d-batch__batch-02__schema__20261230_201637_result.json`。
- 全程未修改任何題庫或程式碼、零 Git 操作、無 429/reCAPTCHA、未自行發送 Telegram 推播。

---

## 六、2026-12-30 20:26 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_202120`）複驗

- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔存在、UTF-8 無 BOM、每檔 10 題（9 mcq＋1 non_choice，合計 100 題），100% 官方真題，本輪零資料變更（SHA-256 前 16 碼與前輪一致：d081 `7C55505E29899DA9`、d082 `8BF6342221B78188`、d083 `16811C8DA3F8F22A`、d084 `2A164D7AA0A745AA`、d085 `5A3F5F2C46B28E82`、d086 `3C2E44C6458F540B`、d087 `43890A1952B8B92C`、d088 `05B99E3BCEFCED3E`、d089 `722C9EB1E73863AB`、d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`）。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`、`RESULT=PASS`、`official_answers_crosschecked=90`、`pass_rate_crosschecked=90`、`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`）。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`）。
- 結案 JSON 已寫入 `J:\我的雲端硬碟\ANTIGRAVITY_SPEC\done\wf_math-cap-100d-batch__batch-02__schema__20261230_202120_result.json`。
- 全程未修改任何題庫或程式碼、零 Git 操作、無 429/reCAPTCHA、未自行發送 Telegram 推播。

---

## 七、2026-12-30 20:27 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_202705`）複驗

- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔存在、UTF-8 無 BOM、每檔 10 題（9 mcq＋1 non_choice，合計 100 題），100% 官方真題，本輪零資料變更（SHA-256 前 16 碼與前輪一致：d081 `7C55505E29899DA9`、d082 `8BF6342221B78188`、d083 `16811C8DA3F8F22A`、d084 `2A164D7AA0A745AA`、d085 `5A3F5F2C46B28E82`、d086 `3C2E44C6458F540B`、d087 `43890A1952B8B92C`、d088 `05B99E3BCEFCED3E`、d089 `722C9EB1E73863AB`、d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`）。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`、`RESULT=PASS`、`official_answers_crosschecked=90`、`pass_rate_crosschecked=90`、`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`）。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`）。
- 結案 JSON 已寫入 `J:\我的雲端硬碟\ANTIGRAVITY_SPEC\done\wf_math-cap-100d-batch__batch-02__schema__20261230_202705_result.json`。
- 全程未修改任何題庫或程式碼、零 Git 操作、無 429/reCAPTCHA、未自行發送 Telegram 推播。

---

## 八、2026-12-30 20:35 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_203117`）覆核
- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔俱在、UTF-8 無 BOM、每份 10 題（9 mcq + 1 non_choice），合計 100 題、100% 官方真題，本輪零資料變更（SHA-256 前 16 碼同前輪：d081 `7C55505E29899DA9`／d082 `8BF6342221B78188`／d083 `16811C8DA3F8F22A`／d084 `2A164D7AA0A745AA`／d085 `5A3F5F2C46B28E82`／d086 `3C2E44C6458F540B`／d087 `43890A1952B8B92C`／d088 `05B99E3BCEFCED3E`／d089 `722C9EB1E73863AB`／d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`），輸出存 `_scratch/batch02_verify_v2_203117.txt`。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`／`RESULT=PASS`／`official_answers_crosschecked=90`／`pass_rate_crosschecked=90`／`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`）。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, typeTotals={mcq:90, non_choice:10}, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`）。
- 本輪零修改任何題庫與程式碼、零 Git 操作、無 429/reCAPTCHA、未自行呼叫 Telegram 推播。

---

## 九、2026-12-30 20:36 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_203631`）覆核
- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔俱在、UTF-8 無 BOM、每份 10 題（9 mcq + 1 non_choice），合計 100 題、100% 官方真題，本輪零資料變更（SHA-256 前 16 碼同前輪：d081 `7C55505E29899DA9`／d082 `8BF6342221B78188`／d083 `16811C8DA3F8F22A`／d084 `2A164D7AA0A745AA`／d085 `5A3F5F2C46B28E82`／d086 `3C2E44C6458F540B`／d087 `43890A1952B8B92C`／d088 `05B99E3BCEFCED3E`／d089 `722C9EB1E73863AB`／d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`），輸出存 `_scratch/batch02_verify_v2_203631.txt`。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`／`RESULT=PASS`／`official_answers_crosschecked=90`／`pass_rate_crosschecked=90`／`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`），輸出存 `_scratch/batch02_verify_indep_203631.txt`。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, typeTotals={mcq:90, non_choice:10}, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`），輸出存 `_scratch/batch02_detail_203631.txt`。
- 本輪零修改任何題庫與程式碼、零 Git 操作、無 429/reCAPTCHA、未自行呼叫 Telegram 推播。

---

## 十、2026-12-30 20:46 再次派工（Job `wf_math-cap-100d-batch__batch-02__schema__20261230_204627`）覆核
- 確認 `data/cap_100days/sets/d090.json` ~ `d081.json` 共 10 檔俱在、UTF-8 無 BOM、每份 10 題（9 mcq + 1 non_choice），合計 100 題、100% 官方真題，本輪零資料變更（SHA-256 前 16 碼同前輪：d081 `7C55505E29899DA9`／d082 `8BF6342221B78188`／d083 `16811C8DA3F8F22A`／d084 `2A164D7AA0A745AA`／d085 `5A3F5F2C46B28E82`／d086 `3C2E44C6458F540B`／d087 `43890A1952B8B92C`／d088 `05B99E3BCEFCED3E`／d089 `722C9EB1E73863AB`／d090 `7529762C81E13FA4`）。
- `node tests/verify_cap_100days_v2.js` Exit 0（`DAILY_SETS_VERIFIED: 20 files, 200 questions` / `CAP_100DAYS_V2_VERIFIED — ALL PASS`），輸出存 `_scratch/batch02_verify_v2_204627.txt`。
- `python _scratch/20261230_002_verify_batch2_independent.py` Exit 0（`ERRORS=0`／`RESULT=PASS`／`official_answers_crosschecked=90`／`pass_rate_crosschecked=90`／`answer_distribution={0: 20, 1: 22, 2: 25, 3: 23}`），輸出存 `_scratch/batch02_verify_indep_204627.txt`。
- `node _scratch/verify_batch02_schema_detail.js` Exit 0（`files=10, totalQ=100, typeTotals={mcq:90, non_choice:10}, officialN=100, spoilerHits=0, badUnit=0, badPass=0, badRubric=0, badFields=0, bomN=0`），輸出存 `_scratch/batch02_detail_204627.txt`。
- 結案 JSON 已寫入 `J:\我的雲端硬碟\ANTIGRAVITY_SPEC\done\wf_math-cap-100d-batch__batch-02__schema__20261230_204627_result.json`（2261 bytes，JSON 可解析）。
- 本輪零修改任何題庫與程式碼、零 Git 操作、無 429/reCAPTCHA、未自行呼叫 Telegram 推播。
