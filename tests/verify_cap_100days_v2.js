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
const DEMO_TYPES = ['mcq', 'fill', 'error_spot', 'visual_mcq', 'non_choice', 'group'];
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

/* ---------- 2. 題包基本契約 ---------- */
const raw = fs.readFileSync(path.join(ROOT, DEMO_REL));
check(!(raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF), `${DEMO_REL} 為 UTF-8 無 BOM`);
let demo;
try {
  demo = JSON.parse(raw.toString('utf8'));
  check(true, `${DEMO_REL} 可解析`);
} catch (err) {
  fail(`${DEMO_REL} 解析失敗 → ${err.message}`);
}
check(demo.schema_version === '2.0', 'schema_version = "2.0"');
check(demo.day_id === 'D-99', 'day_id = "D-99"');
check(['A', 'B', 'C'].includes(demo.phase), `phase 合法（實際 ${demo.phase}）`);
check(nonEmptyStr(demo.title) && nonEmptyStr(demo.source), 'title / source 為非空字串');
const officialYearPattern = /(10[3-9]|11[0-5])\s*年|會考真題|官方試題本|心測中心\s*1\d{2}/;
check(!officialYearPattern.test(demo.source), 'source 未偽造官方年度');

const qs = demo.questions;
check(Array.isArray(qs) && qs.length === 6, `questions.length === 6（實際 ${qs ? qs.length : 0}）`);
const typeCounts = new Map(DEMO_TYPES.map((t) => [t, 0]));
const seenIds = new Set();

if (Array.isArray(qs)) {
  qs.forEach((q, idx) => {
    const label = q.id || `第 ${idx + 1} 題`;
    const common = ['id', 'question_type', 'origin_type', 'origin_label', 'pass_rate',
      'unit_code', 'stem', 'clues', 'solution_steps', 'tactic_fast', 'verify_check', 'common_trap'];
    const missing = common.filter((k) => !(k in q));
    check(missing.length === 0, `${label} 必填欄位完整${missing.length ? '（缺 ' + missing.join(',') + '）' : ''}`);
    if (seenIds.has(q.id)) check(false, `${label} 題號重複`);
    seenIds.add(q.id);
    check(DEMO_TYPES.includes(q.question_type), `${label} question_type 合法：${q.question_type}`);
    typeCounts.set(q.question_type, (typeCounts.get(q.question_type) || 0) + 1);
    check(q.origin_type === 'variant', `${label} origin_type = "variant"`);
    check(nonEmptyStr(q.origin_label) && !officialYearPattern.test(q.origin_label),
      `${label} origin_label 無偽造年度`);
    check(q.pass_rate === null || (typeof q.pass_rate === 'number' && q.pass_rate >= 0 && q.pass_rate <= 1),
      `${label} pass_rate 合法`);
    check(validCodes.has(q.unit_code), `${label} unit_code 存在於課綱：${q.unit_code}`);
    check(nonEmptyStr(q.stem) && nonEmptyList(q.clues), `${label} stem / clues 合法`);
    check(fourInOne(q), `${label} 四合一解析（標準詳解／速解／驗算／陷阱）完整`);

    switch (q.question_type) {
      case 'mcq': {
        check(validOptions(q.options, label)
          && Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index <= 3,
        `${label} mcq：4 個不重複選項與 answer_index 合法`);
        break;
      }
      case 'fill': {
        check(Array.isArray(q.accepted_answers) && q.accepted_answers.length > 0
          && q.accepted_answers.every(nonEmptyStr),
        `${label} fill：accepted_answers 為非空字串陣列`);
        check(nonEmptyStr(q.answer_hint), `${label} fill：answer_hint 存在`);
        break;
      }
      case 'error_spot': {
        check(Array.isArray(q.shown_steps) && q.shown_steps.length >= 3 && q.shown_steps.length <= 4
          && q.shown_steps.every(nonEmptyStr),
        `${label} error_spot：shown_steps 為 3~4 步非空字串`);
        check(Number.isInteger(q.wrong_step_index)
          && q.wrong_step_index >= 0
          && q.wrong_step_index < (q.shown_steps ? q.shown_steps.length : 0),
        `${label} error_spot：wrong_step_index 在步驟範圍內`);
        check(nonEmptyStr(q.fix_explanation), `${label} error_spot：fix_explanation 存在`);
        break;
      }
      case 'visual_mcq': {
        check(svgSafe(q.svg_markup, label), `${label} visual_mcq：SVG 安全且自適應`);
        check(validOptions(q.options, label)
          && Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index <= 3,
        `${label} visual_mcq：4 個不重複選項與 answer_index 合法`);
        break;
      }
      case 'non_choice': {
        check(nonEmptyList(q.sub_prompts), `${label} non_choice：sub_prompts 為非空字串陣列`);
        const rubric = q.rubric;
        const rubricOk = Array.isArray(rubric) && rubric.length === 4
          && rubric.map((r) => r.score).join(',') === '0,1,2,3'
          && rubric.every((r) => nonEmptyStr(r.desc));
        check(rubricOk, `${label} non_choice：rubric 含 0/1/2/3 分與完整描述`);
        break;
      }
      case 'group': {
        const subs = q.sub_questions;
        check(Array.isArray(subs) && subs.length === 2, `${label} group：恰含 2 個 sub_questions`);
        if (q.svg_markup !== undefined) {
          check(svgSafe(q.svg_markup, label), `${label} group：選填 SVG 安全且自適應`);
        }
        if (Array.isArray(subs)) {
          subs.forEach((sq, si) => {
            const sl = `${label} 小題 ${si + 1}`;
            check(nonEmptyStr(sq.id) && nonEmptyStr(sq.stem), `${sl}：id / stem 合法`);
            check(['mcq', 'fill'].includes(sq.question_type), `${sl}：題型為 mcq 或 fill`);
            if (sq.question_type === 'mcq') {
              check(validOptions(sq.options, sl)
                && Number.isInteger(sq.answer_index) && sq.answer_index >= 0 && sq.answer_index <= 3,
              `${sl}：4 個不重複選項與 answer_index 合法`);
            } else if (sq.question_type === 'fill') {
              check(Array.isArray(sq.accepted_answers) && sq.accepted_answers.length > 0
                && sq.accepted_answers.every(nonEmptyStr),
              `${sl}：accepted_answers 為非空字串陣列`);
            }
          });
        }
        break;
      }
      default:
        check(false, `${label} 未知題型：${q.question_type}`);
    }
  });
}
check(DEMO_TYPES.every((t) => typeCounts.get(t) === 1),
  `6 大題型各恰好 1 題（實際 ${JSON.stringify(Object.fromEntries(typeCounts))}）`);

/* ---------- 3. 數學答案抽驗（避免數值錯誤混入示範題包） ---------- */
const byType = new Map((qs || []).map((q) => [q.question_type, q]));
const qMcq = byType.get('mcq');
check(qMcq && 3 * 4 + 2 * 2 === 16 && 4 - 2 * 2 === 0 && qMcq.options[qMcq.answer_index] === '6',
  'mcq 正解驗算：x = 4、y = 2 → x + y = 6');
const qFill = byType.get('fill');
check(qFill && qFill.accepted_answers.includes('4/3') && Math.abs((2 / 3) - (-1 / 6) * 4 - 4 / 3) < 1e-9,
  'fill 正解驗算：2/3 − (−1/6)×4 = 4/3');
const qErr = byType.get('error_spot');
check(qErr && qErr.wrong_step_index === 1 && qErr.fix_explanation.includes('−10')
  && 2 * (-10 - 3) === 3 * (-10) + 4,
'error_spot 正解驗算：第 2 步移項漏變號，正解 x = −10');
const qVis = byType.get('visual_mcq');
check(qVis && qVis.options[qVis.answer_index] === '2'
  && (6 - 2) / (2 - 0) === 2 && qVis.svg_markup.includes('A(0, 2)') && qVis.svg_markup.includes('B(2, 6)'),
'visual_mcq 正解驗算：A(0,2) 到 B(2,6) 斜率 = 2');
const qNon = byType.get('non_choice');
check(qNon && qNon.solution_steps.join(' ').includes('(2, −1)')
  && qNon.solution_steps.join(' ').includes('x = 1') && qNon.solution_steps.join(' ').includes('x = 3')
  && (2 - 2) ** 2 - 1 === -1 && (1 - 1) * (1 - 3) === 0 && (3 - 1) * (3 - 3) === 0,
'non_choice 正解驗算：頂點 (2, −1)，兩根 1、3');
const qGroup = byType.get('group');
check(qGroup && qGroup.sub_questions[0].options[qGroup.sub_questions[0].answer_index] === '1/5'
  && qGroup.sub_questions[1].accepted_answers.includes('1/15')
  && 2 / 10 === 1 / 5 && (3 / 10) * (2 / 9) === 1 / 15,
'group 正解驗算：小題一 1/5、小題二 1/15');

/* ---------- 4. 前端引擎與日期切換契約 ---------- */
const capJs = fs.readFileSync(path.join(ROOT, 'app/js/cap_100days.js'), 'utf8');
const capHtml = fs.readFileSync(path.join(ROOT, 'app/cap_100days.html'), 'utf8');
check(capJs.includes("'D-100': '../data/cap_100days/sets/d100_sample.json'")
  && capJs.includes("'D-99': '../data/cap_100days/sets/d099_multitype_demo.json'"),
'READY_DAYS 同時註冊 D-100 與 D-99 題包');
check(DEMO_TYPES.every((t) => capJs.includes(`'${t}'`)),
'cap_100days.js 含 6 大題型引擎分支');
check(capHtml.includes('d099_multitype_demo.json') && capHtml.includes('practiceDayLabel'),
'cap_100days.html 預取 D-99 題包並顯示目前載入日期');

if (failed > 0) {
  console.error(`CAP_100DAYS_V2_FAILED (${failed} checks failed)`);
  process.exit(1);
}
console.log('CAP_100DAYS_V2_VERIFIED (6 question types / D-99 demo / SVG safe) — ALL PASS');
process.exit(0);
