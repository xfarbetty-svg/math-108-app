/**
 * tests/verify_cap_100days.js — 會考前 100 天 MVP 1 & 2 靜態資料契約驗證
 * 零外部依賴；全部通過 Exit 0，任一失敗印出明確原因並 Exit 1。
 * 用法：node tests/verify_cap_100days.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

let failed = 0;
function check(ok, msg) {
  console.log((ok ? 'PASS ' : 'FAIL ') + msg);
  if (!ok) failed++;
}
function fail(msg) {
  console.error('FAIL ' + msg);
  process.exit(1);
}

let curriculum;
try {
  curriculum = readJson('data/curriculum_g7_g9.json');
  check(true, 'data/curriculum_g7_g9.json 可解析');
} catch (err) {
  fail('data/curriculum_g7_g9.json 解析失敗 → ' + err.message);
}

const EXPECT_GRADES = { 7: 8, 8: 9, 9: 6 };
check(curriculum.schema_version === '1.0', 'schema_version = "1.0"');
check(curriculum.title === '108課綱國中數學七至九年級預留課綱骨架', 'title 正確');
check(curriculum.status === 'placeholder', 'status = "placeholder"');
check(Array.isArray(curriculum.grades) && curriculum.grades.length === 3, 'grades 含 3 個年級');

const validCodes = new Set();
let chapterTotal = 0;
let curriculumOk = true;
if (Array.isArray(curriculum.grades)) {
  curriculum.grades.forEach((g) => {
    const expect = EXPECT_GRADES[g.grade];
    check(expect !== undefined, `年級 grade=${g.grade} 屬於 G7/G8/G9`);
    check(Array.isArray(g.chapters) && g.chapters.length === expect,
      `G${g.grade} 章節數 = ${g.chapters ? g.chapters.length : 0}（期望 ${expect}）`);
    (g.chapters || []).forEach((c) => {
      chapterTotal++;
      if (validCodes.has(c.code)) {
        curriculumOk = false;
        check(false, '重複 code: ' + c.code);
      }
      validCodes.add(c.code);
      const fields = ['code', 'title', 'topics', 'cap_priority', 'status'];
      const missing = fields.filter((k) => !(k in c));
      if (missing.length) { curriculumOk = false; check(false, `${c.code} 缺欄位: ${missing.join(',')}`); }
      if (!Array.isArray(c.topics) || !c.topics.length) { curriculumOk = false; check(false, `${c.code} topics 須為非空字串陣列`); }
      if (!['high_core', 'basic_must', 'literacy_must', 'advanced'].includes(c.cap_priority)) {
        curriculumOk = false; check(false, `${c.code} cap_priority 無效: ${c.cap_priority}`);
      }
      if (c.status !== 'placeholder') { curriculumOk = false; check(false, `${c.code} status 須為 placeholder`); }
    });
  });
}
check(chapterTotal === 23, `合計 23 大章（實際 ${chapterTotal}）`);
check(curriculumOk && validCodes.size === chapterTotal, `23 個 code 無重複（實際唯一數 ${validCodes.size}）`);

let checklist;
try {
  checklist = readJson('data/cap_100days/checklist_100d.json');
  check(true, 'data/cap_100days/checklist_100d.json 可解析');
} catch (err) {
  fail('data/cap_100days/checklist_100d.json 解析失敗 → ' + err.message);
}

check(checklist.schema_version === '1.0', 'checklist schema_version = "1.0"');
check(checklist.target_level === 'C_to_B', 'target_level = "C_to_B"');
check(checklist.daily_minutes === 60, 'daily_minutes = 60');
check(Array.isArray(checklist.phases) && checklist.phases.length === 3
  && checklist.phases.map((p) => p.phase).join('') === 'ABC', 'phases 為 A/B/C 三階段');
check(Array.isArray(checklist.days) && checklist.days.length === 100,
  `days.length === 100（實際 ${checklist.days ? checklist.days.length : 0}）`);

const expectedIds = new Set();
for (let n = 1; n <= 100; n++) expectedIds.add('D-' + n);
const seenIds = new Set();
let dayOk = true;
(checklist.days || []).forEach((d, idx) => {
  const expectedNum = 100 - idx;
  if (d.day_num !== expectedNum || d.id !== 'D-' + expectedNum) {
    dayOk = false; check(false, `第 ${idx + 1} 筆 id/day_num 不連續：${d.id}/${d.day_num}（期望 D-${expectedNum}/${expectedNum}）`);
  }
  seenIds.add(d.id);
  if (!['A', 'B', 'C'].includes(d.phase)) { dayOk = false; check(false, `${d.id} phase 無效: ${d.phase}`); }
  if (!d.week_label || typeof d.week_label !== 'string') { dayOk = false; check(false, `${d.id} 缺 week_label`); }
  if (!d.focus_title || typeof d.focus_title !== 'string') { dayOk = false; check(false, `${d.id} 缺 focus_title`); }
  if (!Array.isArray(d.tasks) || d.tasks.length !== 4 || d.tasks.some((t) => typeof t !== 'string' || !t)) {
    dayOk = false; check(false, `${d.id} tasks 須為 4 筆非空字串`);
  }
  if (!Array.isArray(d.suggested_codes) || !d.suggested_codes.length) {
    dayOk = false; check(false, `${d.id} suggested_codes 須為非空陣列`);
  } else {
    const bad = d.suggested_codes.filter((c) => !validCodes.has(c));
    if (bad.length) { dayOk = false; check(false, `${d.id} suggested_codes 不在課綱中: ${bad.join(',')}`); }
  }
});
check(dayOk, '100 天每日欄位、4 筆 tasks 與 suggested_codes 全數對齊課綱');
const missingDays = [...expectedIds].filter((id) => !seenIds.has(id));
check(missingDays.length === 0, '涵蓋 D-100 到 D-1 無缺漏' + (missingDays.length ? '（缺少 ' + missingDays.join(',') + '）' : ''));

const tactics = checklist.exam_tactics_mvp;
check(Array.isArray(tactics) && tactics.length >= 7,
  `exam_tactics_mvp.length >= 7（實際 ${tactics ? tactics.length : 0}）`);
let tacticsOk = Array.isArray(tactics);
if (tacticsOk) {
  tactics.forEach((t) => {
    const missing = ['id', 'title', 'fast_tactic', 'verify_check', 'common_trap'].filter((k) => !t[k]);
    if (missing.length) { tacticsOk = false; check(false, `題型卡片 ${t.id || '?'} 缺欄位: ${missing.join(',')}`); }
  });
}
check(tacticsOk, '7 大題型卡片欄位完整（id/title/fast_tactic/verify_check/common_trap）');

/* ---------- MVP 3：D-100 v1.3.1-draft 純官方真題 ---------- */
let sampleSet;
try {
  sampleSet = readJson('data/cap_100days/sets/d100.json');
  check(true, 'data/cap_100days/sets/d100.json 可解析');
} catch (err) {
  fail('data/cap_100days/sets/d100.json 解析失敗 → ' + err.message);
}
const rawSample = fs.readFileSync(path.join(ROOT, 'data/cap_100days/sets/d100.json'));
check(!(rawSample[0] === 0xEF && rawSample[1] === 0xBB && rawSample[2] === 0xBF), 'd100.json 為 UTF-8 無 BOM');
check(sampleSet.schema_version === '2.0', 'd100 schema_version = "2.0"');
check(sampleSet.day_id === 'D-100', 'd100 day_id = "D-100"');
check(sampleSet.spec_version === 'v1.3.1', 'd100 spec_version = "v1.3.1"');
check(typeof sampleSet.source === 'string' && /10[3-9]|11[0-2]/.test(sampleSet.source),
  'd100 source 標明 103–112 年官方試題');
const qs = sampleSet.questions;
check(Array.isArray(qs) && qs.length === 10, `questions.length === 10（實際 ${qs ? qs.length : 0}）`);

const EXPECTED_IDS = ['D100-01', 'D100-02', 'D100-03', 'D100-04', 'D100-05', 'D100-06', 'D100-07', 'D100-08', 'D100-09', 'D100-10'];
const seenQids = new Set();
let qOk = true;
if (Array.isArray(qs)) {
  qs.forEach((q, idx) => {
    if (seenQids.has(q.id)) { qOk = false; check(false, `重複題號: ${q.id}`); }
    seenQids.add(q.id);
    if (q.id !== EXPECTED_IDS[idx]) { qOk = false; check(false, `第 ${idx + 1} 題 id 應為 ${EXPECTED_IDS[idx]}`); }
    if (q.origin_type !== 'official') { qOk = false; check(false, `${q.id} origin_type 應為 official（實際 ${q.origin_type}）`); }
    if (!validCodes.has(q.unit_code)) { qOk = false; check(false, `${q.id} unit_code 不在課綱中: ${q.unit_code}`); }
    if (!q.stem || typeof q.stem !== 'string') { qOk = false; check(false, `${q.id} 缺 stem`); }
    if (!Array.isArray(q.clues) || !q.clues.length) { qOk = false; check(false, `${q.id} 缺 clues`); }
    if (idx < 9) {
      if (!Array.isArray(q.options) || q.options.length !== 4 || !Number.isInteger(q.answer_index)) {
        qOk = false; check(false, `${q.id} 單選題選項或正解不完整`);
      }
    } else if (q.question_type !== 'non_choice' || !Array.isArray(q.rubric) || q.rubric.length !== 4) {
      qOk = false; check(false, `${q.id} 第 10 題必須為 non_choice 且含 0–3 分 rubric`);
    }
    if (!Array.isArray(q.solution_steps) || !q.solution_steps.length) { qOk = false; check(false, `${q.id} 缺 solution_steps`); }
    ['tactic_fast', 'verify_check', 'common_trap'].forEach((k) => {
      if (!q[k] || typeof q[k] !== 'string') { qOk = false; check(false, `${q.id} 缺 ${k}`); }
    });
  });
}
check(qOk, '10 題全為官方真題（9 單選＋Q10 非選）、課綱代碼與四合一解析全數合格');
const officialCount = qs.filter((q) => q.origin_type === 'official').length;
const nonChoiceCount = qs.filter((q) => q.question_type === 'non_choice').length;
check(officialCount === 10, `official 恰好 10 題（實際 ${officialCount}）`);
check(nonChoiceCount === 1, `non_choice 恰好 1 題（實際 ${nonChoiceCount}）`);

['app/cap_100days.html', 'app/js/cap_100days.js'].forEach((rel) => {
  check(fs.existsSync(path.join(ROOT, rel)), `${rel} 存在`);
});
const capHtml = fs.readFileSync(path.join(ROOT, 'app/cap_100days.html'), 'utf8');
const capJs = fs.readFileSync(path.join(ROOT, 'app/js/cap_100days.js'), 'utf8');
check(capHtml.includes('d100.json'), 'app/cap_100days.html 參照 d100.json');
check(capJs.includes("fetch('../data/cap_100days/sets/d100.json'"), 'app/js/cap_100days.js 載入 d100.json');
check(capHtml.includes('data-tab="practice"') && capHtml.includes('id="panelPractice"'), '存在「📝 今日練題」頁籤與面板');
check(capJs.includes("h === '#practice'") && capJs.includes('btnPracticeJump'), '支援 #practice hash 與頁首按鈕切換');
check(capJs.includes('originBadgeHtml(q)') && capJs.includes('summaryOriginStat'), '題目頂部顯示來源徽章與小結統計官方／仿真答對數');

/* ---------- T-CAP100-RETRY：D-100 卡片直達 ＋ 錯題變形重練題庫 ---------- */
const variantRel = 'data/cap_100days/sets/d100_retry_variants.json';
const rawVariants = fs.readFileSync(path.join(ROOT, variantRel));
check(!(rawVariants[0] === 0xEF && rawVariants[1] === 0xBB && rawVariants[2] === 0xBF), 'd100_retry_variants.json 為 UTF-8 無 BOM');
let variantsData;
try {
  variantsData = JSON.parse(rawVariants.toString('utf8'));
  check(true, 'data/cap_100days/sets/d100_retry_variants.json 可解析');
} catch (err) {
  fail('d100_retry_variants.json 解析失敗 → ' + err.message);
}
check(variantsData.schema_version === '1.0' && variantsData.day_id === 'D-100', '變形題庫 schema_version / day_id 正確');
const variants = variantsData.variants;
check(Array.isArray(variants) && variants.length === 10, `variants.length === 10（實際 ${variants ? variants.length : 0}）`);

const sampleById = new Map(qs.map((q) => [q.id, q]));
const variantDist = { 0: 0, 1: 0, 2: 0, 3: 0 };
const seenSources = new Set();
let variantOk = Array.isArray(variants);
if (variantOk) {
  variants.forEach((v, idx) => {
    const expectedSrc = EXPECTED_IDS[idx];
    const required = ['id', 'source_question_id', 'unit_code', 'section', 'section_label', 'origin_type', 'origin_label', 'pass_rate',
      'stem', 'clues', 'options', 'answer_index', 'solution_steps', 'tactic_fast', 'verify_check', 'common_trap'];
    const missing = required.filter((k) => !(k in v));
    if (missing.length) { variantOk = false; check(false, `變形第 ${idx + 1} 題缺欄位: ${missing.join(',')}`); }
    if (v.source_question_id !== expectedSrc || seenSources.has(v.source_question_id)) {
      variantOk = false; check(false, `變形第 ${idx + 1} 題 source_question_id 應為 ${expectedSrc} 且不可重複`);
    }
    seenSources.add(v.source_question_id);
    if (v.id !== `${expectedSrc}-V`) { variantOk = false; check(false, `${v.id} 應為 ${expectedSrc}-V`); }
    if (v.origin_type !== 'retry_variant' || v.pass_rate !== null) {
      variantOk = false; check(false, `${v.id} origin_type / pass_rate 不符`);
    }
    const orig = sampleById.get(expectedSrc);
    if (orig && v.stem === orig.stem) { variantOk = false; check(false, `${v.id} stem 抄襲原題`); }
    if (!Array.isArray(v.options) || v.options.length !== 4 || new Set(v.options).size !== 4
      || v.options.some((o) => typeof o !== 'string' || !o.trim())) {
      variantOk = false; check(false, `${v.id} options 須為 4 個互不重複非空字串`);
    }
    if (!Number.isInteger(v.answer_index) || v.answer_index < 0 || v.answer_index > 3) {
      variantOk = false; check(false, `${v.id} answer_index 無效`);
    } else {
      variantDist[v.answer_index]++;
    }
    if (!Array.isArray(v.clues) || !v.clues.length || !Array.isArray(v.solution_steps) || !v.solution_steps.length) {
      variantOk = false; check(false, `${v.id} clues / solution_steps 須為非空陣列`);
    }
    ['tactic_fast', 'verify_check', 'common_trap', 'section_label', 'origin_label'].forEach((k) => {
      if (!v[k] || typeof v[k] !== 'string') { variantOk = false; check(false, `${v.id} 缺 ${k}`); }
    });
  });
}
check(variantOk && seenSources.size === 10, '10 題變形題依序對應 D100-01..D100-10、考點一致且欄位完整');
check(Object.values(variantDist).every((n) => n >= 2 && n <= 3),
  `變形題 answer_index 分布均衡（每索引 2~3 題，實際 ${JSON.stringify(variantDist)}）`);
check(capJs.includes('d100_retry_variants.json') && capJs.includes('data-start-day') && capJs.includes('錯題變形重練'),
  'app/js/cap_100days.js 含變形題庫載入、D-100 直達按鈕與錯題變形重練');
check(capHtml.includes('btn-day-start') && capHtml.includes('day-wip') && capHtml.includes('origin-badge.retry'),
  'app/cap_100days.html 含直達按鈕／建置中徽章／變形重練徽章樣式');

const indexHtml = fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8');
check(indexHtml.includes('cap_100days.html'), 'app/index.html 含有 cap_100days.html 連結');

if (failed > 0) {
  console.error(`CAP_100DAYS_FAILED (${failed} checks failed)`);
  process.exit(1);
}
console.log('CAP_100DAYS_VERIFIED (23 chapters / 100 days / 7 tactics / D-100 10 questions) — ALL PASS');
process.exit(0);
