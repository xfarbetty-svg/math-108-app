/**
 * tests/verify_cap_100days_v2.js — 國中100D Schema 2.0（6 大題型）靜態驗證器
 * 零外部依賴；全部通過 Exit 0，任一失敗印出明確原因並 Exit 1。
 * 用法：node tests/verify_cap_100days_v2.js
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

const DEMO_REL = 'data/cap_100days/sets/d099_multitype_demo.json';
const SETS_DIR = path.join(ROOT, 'data/cap_100days/sets');
const DEMO_TYPES = ['mcq', 'fill', 'error_spot', 'visual_mcq', 'non_choice', 'group'];
const VALID_ORIGINS = ['official', 'variant', 'error_spot_adapted'];
const PHASE_RATIOS = {
  A: { mcq: 4, fill: 2, error_spot: 2, visual_mcq: 2 },
  B: { mcq: 3, fill: 1, visual_mcq: 2, non_choice: 1, group: 1 },
};
const SPOILER_YEAR_RE = /(11[3-5])\s*年/;
const FORBIDDEN_SVG = [
  /<script\b/i,
  /<foreignObject\b/i,
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /javascript:/i,
  /https?:\/\//i,
  /\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i,
];

function svgSafe(markup, label) {
  if (typeof markup !== 'string' || !markup.trim()) {
    check(false, `${label} svg_markup 須為非空字串`);
    return false;
  }
  let ok = true;
  if (!/<svg\b/i.test(markup) || !/viewBox\s*=/i.test(markup)) {
    check(false, `${label} SVG 須含 <svg> 與 viewBox`);
    ok = false;
  }
  FORBIDDEN_SVG.forEach((re) => {
    if (re.test(markup)) {
      check(false, `${label} SVG 含禁止內容：${re}`);
      ok = false;
    }
  });
  return ok;
}
function nonEmptyStr(v) { return typeof v === 'string' && v.trim().length > 0; }
function nonEmptyList(v) { return Array.isArray(v) && v.length > 0 && v.every(nonEmptyStr); }
function fourInOne(q) {
  return nonEmptyList(q.solution_steps)
    && nonEmptyStr(q.tactic_fast)
    && nonEmptyStr(q.verify_check)
    && nonEmptyStr(q.common_trap);
}
function validOptions(opts, label) {
  if (!Array.isArray(opts) || opts.length !== 4 || opts.some((o) => !nonEmptyStr(o))) {
    check(false, `${label} options 須為 4 個非空字串`);
    return false;
  }
  const norm = opts.map((o) => o.trim());
  if (new Set(norm).size !== 4) {
    check(false, `${label} options 不得重複`);
    return false;
  }
  return true;
}

const COMMON_Q_FIELDS = [
  'id', 'question_type', 'origin_type', 'origin_label', 'pass_rate',
  'unit_code', 'stem', 'clues', 'solution_steps', 'tactic_fast', 'verify_check', 'common_trap',
];

function validateQuestionTypeFields(q, label, reportFn) {
  const rep = reportFn || check;
  switch (q.question_type) {
    case 'mcq': {
      const ok = validOptions(q.options, label)
        && Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index <= 3;
      rep(ok, `${label} mcq：4 個不重複選項與 answer_index 合法`);
      return ok;
    }
    case 'fill': {
      const okAns = Array.isArray(q.accepted_answers) && q.accepted_answers.length > 0
        && q.accepted_answers.every(nonEmptyStr);
      const okHint = nonEmptyStr(q.answer_hint);
      rep(okAns, `${label} fill：accepted_answers 為非空字串陣列`);
      rep(okHint, `${label} fill：answer_hint 存在`);
      return okAns && okHint;
    }
    case 'error_spot': {
      const okSteps = Array.isArray(q.shown_steps) && q.shown_steps.length >= 3 && q.shown_steps.length <= 4
        && q.shown_steps.every(nonEmptyStr);
      const okIdx = Number.isInteger(q.wrong_step_index)
        && q.wrong_step_index >= 0
        && q.wrong_step_index < (q.shown_steps ? q.shown_steps.length : 0);
      const okFix = nonEmptyStr(q.fix_explanation);
      rep(okSteps, `${label} error_spot：shown_steps 為 3~4 步非空字串`);
      rep(okIdx, `${label} error_spot：wrong_step_index 在步驟範圍內`);
      rep(okFix, `${label} error_spot：fix_explanation 存在`);
      return okSteps && okIdx && okFix;
    }
    case 'visual_mcq': {
      const okSvg = svgSafe(q.svg_markup, label);
      const okOpts = validOptions(q.options, label)
        && Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index <= 3;
      rep(okOpts, `${label} visual_mcq：4 個不重複選項與 answer_index 合法`);
      return okSvg && okOpts;
    }
    case 'non_choice': {
      const okSub = nonEmptyList(q.sub_prompts);
      const rubric = q.rubric;
      const rubricOk = Array.isArray(rubric) && rubric.length === 4
        && rubric.map((r) => r.score).join(',') === '0,1,2,3'
        && rubric.every((r) => nonEmptyStr(r.desc));
      rep(okSub, `${label} non_choice：sub_prompts 為非空字串陣列`);
      rep(rubricOk, `${label} non_choice：rubric 含 0/1/2/3 分與完整描述`);
      return okSub && rubricOk;
    }
    case 'group': {
      const subs = q.sub_questions;
      let ok = Array.isArray(subs) && subs.length === 2;
      rep(ok, `${label} group：恰含 2 個 sub_questions`);
      if (q.svg_markup !== undefined) {
        ok = svgSafe(q.svg_markup, label) && ok;
      }
      if (Array.isArray(subs)) {
        subs.forEach((sq, si) => {
          const sl = `${label} 小題 ${si + 1}`;
          const okBase = nonEmptyStr(sq.id) && nonEmptyStr(sq.stem);
          const okType = ['mcq', 'fill'].includes(sq.question_type);
          rep(okBase, `${sl}：id / stem 合法`);
          rep(okType, `${sl}：題型為 mcq 或 fill`);
          if (!okBase || !okType) ok = false;
          if (sq.question_type === 'mcq') {
            const okM = validOptions(sq.options, sl)
              && Number.isInteger(sq.answer_index) && sq.answer_index >= 0 && sq.answer_index <= 3;
            rep(okM, `${sl}：4 個不重複選項與 answer_index 合法`);
            if (!okM) ok = false;
          } else if (sq.question_type === 'fill') {
            const okF = Array.isArray(sq.accepted_answers) && sq.accepted_answers.length > 0
              && sq.accepted_answers.every(nonEmptyStr);
            rep(okF, `${sl}：accepted_answers 為非空字串陣列`);
            if (!okF) ok = false;
          }
        });
      }
      return ok;
    }
    default:
      rep(false, `${label} 未知題型：${q.question_type}`);
      return false;
  }
}

/* ---------- 1. 課綱 SSOT ---------- */
let curriculum;
try {
  curriculum = readJson('data/curriculum_g7_g9.json');
  check(true, 'data/curriculum_g7_g9.json 可解析');
} catch (err) {
  fail('data/curriculum_g7_g9.json 解析失敗 → ' + err.message);
}
const validCodes = new Set(curriculum.grades.flatMap((g) => g.chapters.map((c) => c.code)));
check(validCodes.size === 23, `課綱共有 23 個有效 unit_code（實際 ${validCodes.size}）`);

/* ---------- 2 & 3. 舊版多題型 demo 已於 v1.3.1 退場，若存在才檢 ---------- */
if (fs.existsSync(path.join(ROOT, DEMO_REL))) {
  const raw = fs.readFileSync(path.join(ROOT, DEMO_REL));
  check(!(raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF), `${DEMO_REL} 為 UTF-8 無 BOM`);
  const demo = JSON.parse(raw.toString('utf8'));
  check(demo.schema_version === '2.0', 'schema_version = "2.0"');
} else {
  check(true, `${DEMO_REL} 已退場（改用純官方 d099.json）`);
}

/* ---------- 4. 前端引擎與日期切換契約 ---------- */
const capJs = fs.readFileSync(path.join(ROOT, 'app/js/cap_100days.js'), 'utf8');
const capHtml = fs.readFileSync(path.join(ROOT, 'app/cap_100days.html'), 'utf8');
check(capJs.includes("'D-100': '../data/cap_100days/sets/d100.json'")
  && capJs.includes("'D-99': '../data/cap_100days/sets/d099.json'"),
'READY_DAYS 同時註冊 D-100 與 D-99 純官方題包');
check(DEMO_TYPES.every((t) => capJs.includes(`'${t}'`)),
'cap_100days.js 含 6 大題型引擎分支');
check(capHtml.includes('d099.json') && capHtml.includes('practiceDayLabel'),
'cap_100days.html 預取 D-99 題包並顯示目前載入日期');

/* ---------- 5. 每日批次題包靜態 Schema 門禁（d001.json ~ d100.json） ---------- */
function expectedPhaseForDay(dayNum) {
  if (dayNum >= 61) return 'A';
  if (dayNum >= 21) return 'B';
  return 'C';
}

function validateDailySetFile(fileName) {
  const m = /^d(\d{3})\.json$/.exec(fileName);
  const dayNum = Number(m[1]);
  const rel = `data/cap_100days/sets/${fileName}`;
  const buf = fs.readFileSync(path.join(SETS_DIR, fileName));
  const noBom = !(buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF);
  check(noBom, `${rel} 為 UTF-8 無 BOM`);

  let doc;
  try {
    doc = JSON.parse(buf.toString('utf8'));
  } catch (err) {
    check(false, `${rel} JSON 解析失敗：${err.message}`);
    return null;
  }

  const expectPhase = expectedPhaseForDay(dayNum);
  check(doc.schema_version === '2.0', `${rel} schema_version = "2.0"`);
  check(doc.day_id === `D-${dayNum}`, `${rel} day_id = "D-${dayNum}"（實際 ${doc.day_id}）`);
  check(doc.phase === expectPhase, `${rel} phase = "${expectPhase}"（實際 ${doc.phase}）`);
  check(nonEmptyStr(doc.title) && nonEmptyStr(doc.source), `${rel} title / source 為非空字串`);
  if (expectPhase === 'A' || expectPhase === 'B') {
    check(!SPOILER_YEAR_RE.test(doc.source), `${rel} source 未提前劇透 113–115 年`);
  }

  const list = doc.questions;
  const expectCount = expectPhase === 'C' ? list && list.length >= 10 : Array.isArray(list) && list.length === 10;
  check(Array.isArray(list) && expectCount, `${rel} 題數合法（實際 ${list ? list.length : 0}）`);
  if (!Array.isArray(list)) return null;

  const counts = {};
  const ansDist = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const ids = new Set();
  let allFieldsOk = true;

  list.forEach((q, idx) => {
    const label = `${fileName}:${q.id || idx + 1}`;
    const missing = COMMON_Q_FIELDS.filter((k) => !(k in q));
    if (missing.length) {
      allFieldsOk = false;
      check(false, `${label} 缺必填欄位：${missing.join(',')}`);
    }
    if (!nonEmptyStr(q.id) || ids.has(q.id)) {
      allFieldsOk = false;
      check(false, `${label} 題號重複或為空`);
    }
    ids.add(q.id);
    if (!DEMO_TYPES.includes(q.question_type)) {
      allFieldsOk = false;
      check(false, `${label} question_type 無效：${q.question_type}`);
    }
    counts[q.question_type] = (counts[q.question_type] || 0) + 1;
    if (!VALID_ORIGINS.includes(q.origin_type)) {
      allFieldsOk = false;
      check(false, `${label} origin_type 無效：${q.origin_type}`);
    }
    if (!nonEmptyStr(q.origin_label)) {
      allFieldsOk = false;
      check(false, `${label} origin_label 不可為空`);
    } else if (q.origin_type !== 'official' && (expectPhase === 'A' || expectPhase === 'B')
      && SPOILER_YEAR_RE.test(q.origin_label)) {
      allFieldsOk = false;
      check(false, `${label} origin_label 不得含 113–115 年劇透`);
    }
    const passOk = q.origin_type === 'official'
      ? (q.question_type === 'non_choice' ? (q.pass_rate === null || (typeof q.pass_rate === 'number' && q.pass_rate >= 0 && q.pass_rate <= 1))
        : (typeof q.pass_rate === 'number' && q.pass_rate >= 0 && q.pass_rate <= 1))
      : (q.pass_rate === null);
    if (!passOk) {
      allFieldsOk = false;
      check(false, `${label} pass_rate 與 origin_type (${q.origin_type}) 不符：${q.pass_rate}`);
    }
    if (!validCodes.has(q.unit_code)) {
      allFieldsOk = false;
      check(false, `${label} unit_code 不在課綱中：${q.unit_code}`);
    }
    if (!nonEmptyStr(q.stem) || !nonEmptyList(q.clues) || !fourInOne(q)) {
      allFieldsOk = false;
      check(false, `${label} stem / clues / 四合一解析不完整`);
    }
    const typeOk = (doc.spec_version === 'v1.3.1' && q.question_type === 'non_choice')
      ? (Array.isArray(q.rubric) && [0, 1, 2, 3].every((s) => q.rubric.some((r) => r && r.score === s && nonEmptyStr(r.desc))))
      : validateQuestionTypeFields(q, label, (ok, msg) => {
        if (!ok) {
          allFieldsOk = false;
          check(false, msg);
        }
      });
    if (!typeOk) allFieldsOk = false;
    if ((q.question_type === 'mcq' || q.question_type === 'visual_mcq')
      && Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index <= 3) {
      ansDist[q.answer_index]++;
    }
  });

  check(allFieldsOk, `${rel} 全題（${list.length} 題）必填欄位、unit_code 與題型契約通過`);

  if (doc.spec_version === 'v1.3.1') {
    const choiceN = (counts.mcq || 0) + (counts.visual_mcq || 0);
    const ncN = counts.non_choice || 0;
    const allOfficial = list.every((q) => q.origin_type === 'official');
    const ratioOk = choiceN === 9 && ncN === 1 && list[9].question_type === 'non_choice' && allOfficial;
    check(ratioOk, `${rel} v1.3.1 配比正確（9 單選＋Q10 非選，100% 官方，實際 ${JSON.stringify(counts)}）`);
  } else {
    const targetRatio = PHASE_RATIOS[expectPhase];
    if (targetRatio) {
      const ratioOk = Object.entries(targetRatio).every(([t, n]) => (counts[t] || 0) === n)
        && Object.keys(counts).every((t) => targetRatio[t] !== undefined);
      check(ratioOk, `${rel} 階段 ${expectPhase} 題型配比正確（實際 ${JSON.stringify(counts)}）`);
    }
  }
  return { fileName, dayNum, count: list.length, ansDist };
}

const dailyFiles = fs.existsSync(SETS_DIR)
  ? fs.readdirSync(SETS_DIR).filter((f) => /^d\d{3}\.json$/.test(f)).sort().reverse()
  : [];

if (dailyFiles.length > 0) {
  const batchAnsDist = { 0: 0, 1: 0, 2: 0, 3: 0 };
  let totalQuestions = 0;
  for (let d = 100; d >= 91; d--) {
    const expectedName = `d${String(d).padStart(3, '0')}.json`;
    check(dailyFiles.includes(expectedName), `Batch 1 題包存在：data/cap_100days/sets/${expectedName}`);
  }
  for (let d = 90; d >= 81; d--) {
    const expectedName = `d${String(d).padStart(3, '0')}.json`;
    check(dailyFiles.includes(expectedName), `Batch 2 題包存在：data/cap_100days/sets/${expectedName}`);
  }
  dailyFiles.forEach((f) => {
    const summary = validateDailySetFile(f);
    if (summary) {
      totalQuestions += summary.count;
      [0, 1, 2, 3].forEach((k) => { batchAnsDist[k] += summary.ansDist[k]; });
    }
  });
  const totalChoice = batchAnsDist[0] + batchAnsDist[1] + batchAnsDist[2] + batchAnsDist[3];
  const balanced = totalChoice === 0 || [0, 1, 2, 3].every((k) => batchAnsDist[k] > 0);
  check(balanced, `每日批次選擇題正解索引分布均衡（共 ${totalChoice} 題：${JSON.stringify(batchAnsDist)}）`);
  console.log(`DAILY_SETS_VERIFIED: ${dailyFiles.length} files, ${totalQuestions} questions`);
}

if (failed > 0) {
  console.error(`CAP_100DAYS_V2_FAILED (${failed} checks failed)`);
  process.exit(1);
}
console.log('CAP_100DAYS_V2_VERIFIED (6 question types / D-99 demo / SVG safe / daily sets) — ALL PASS');
process.exit(0);
