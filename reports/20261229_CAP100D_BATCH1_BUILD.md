# Batch 1 (D-100 ~ D-91) 題庫產出與驗收報告

- **工單 ID**：`wf_math-cap-100d-batch__batch-01__build__20261229`
- **接手執行**：`agy_fallback`（原通道一 `opencode/big-pickle` 觸發 `free usage limit reached` HTTP 429 / Exit Code 42 熔斷）
- **依據規格**：`d:/ANTIGRAVITY/028-1_國小數學APP/docs/SPEC_JUNIOR_100D_v1.2.0.md`（Schema 2.0）
- **真題來源**：臺師大心測中心 103–106 年國中教育會考數學科官方試題本、參考答案與各題通過率統計

## 一、產出檔案清單（10 份每日題包，共 100 題）

全部以 **UTF-8 無 BOM** 寫入 `D:\ANTIGRAVITY\028-1_國小數學APP\data\cap_100days\sets\`：

| 檔名 | 日期 | 主題 | 題型配比 | 正解索引分布 |
| --- | --- | --- | --- | --- |
| `d100.json` | D-100 | 負數與整數的運算 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:1, 1:0, 2:4, 3:1}` |
| `d099.json` | D-99 | 分數四則與因倍數 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:3, 1:2, 2:0, 3:1}` |
| `d098.json` | D-98 | 一元一次方程式與不等式列式 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:2, 1:0, 2:3, 3:1}` |
| `d097.json` | D-97 | 二元一次聯立方程式與等差數列 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:3, 1:2, 2:1, 3:0}` |
| `d096.json` | D-96 | 比與比例、比例尺與直線象限 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:0, 1:1, 2:2, 3:3}` |
| `d095.json` | D-95 | 統計圖表、平均中位數與古典機率 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:1, 1:2, 2:1, 3:2}` |
| `d094.json` | D-94 | 乘法公式、多項式與直角坐標 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:2, 1:2, 2:0, 3:2}` |
| `d093.json` | D-93 | 平方根性質與根式化簡運算 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:1, 1:4, 2:0, 3:1}` |
| `d092.json` | D-92 | 因式分解與多項式結構 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:2, 1:0, 2:4, 3:0}` |
| `d091.json` | D-91 | 一元二次方程式與基礎代數總檢 | mcq 4 / fill 2 / error_spot 2 / visual_mcq 2 | `{0:2, 1:1, 2:2, 3:1}` |

- 合計 100 題（含 54 題不重複 103–106 年官方真題、`mcq`＋`visual_mcq` 總分布 `{0:17, 1:14, 2:17, 3:12}`），未提前劇透 113–115 年題目。

## 二、品質與防偽門禁驗收結果

1. **Batch 1 產出檢核（`build_batch01.py` & `verify_batch01_disk.py`）**：Exit Code `0`（10 檔、100 題、0 失敗）：
   - UTF-8 無 BOM、Schema 2.0 欄位完整、四合一解析（`solution_steps`、`tactic_fast`、`verify_check`、`common_trap`）齊備。
   - `unit_code` 全部對齊 `data/curriculum_g7_g9.json` 23 大章。
   - 官方真題（`origin_type: "official"`）皆核對 103–106 年官方 PDF 試題本、參考答案 PDF 與通過率 PDF，無偽造年度；變體與糾錯題皆標記 `pass_rate: null`。
   - 所有 `visual_mcq` 皆內嵌純離線 `viewBox` 向量 SVG，採用 CSS 變數支援 Light/Dark 雙模式，無任何禁用標籤或外部 URL。
2. **既有回歸測試**：
   - `node tests/verify_cap_100days.js` → Exit Code `0` (`CAP_100DAYS_VERIFIED — ALL PASS`)
   - `node tests/verify_cap_100days_v2.js` → Exit Code `0` (`CAP_100DAYS_V2_VERIFIED — ALL PASS`)
