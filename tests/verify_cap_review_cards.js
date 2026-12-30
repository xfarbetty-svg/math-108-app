#!/usr/bin/env node
/**
 * 國中100D 單章 30 分鐘複習卡 Schema 驗證門禁
 *
 * 用法：
 *   node tests/verify_cap_review_cards.js
 *   node tests/verify_cap_review_cards.js --units G7-04,G7-05,G7-06
 *   node tests/verify_cap_review_cards.js --check-ready --units G7-04,G7-05,G7-06
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(ROOT, 'data', 'cap_100days', 'review_cards');
const CURRICULUM_PATH = path.join(ROOT, 'data', 'curriculum_g7_g9.json');
const CAP_JS_PATH = path.join(ROOT, 'app', 'js', 'cap_100days.js');

const REQUIRED_TOP = [
  'schema_version',
  'unit_code',
  'grade',
  'title',
  'cap_priority',
  'moe_codes',
  'exam_stats_104_112',
  'scope_boundaries',
  'core_concepts',
  'common_traps',
  'worked_examples',
  'study_flow_30m',
  'external_keywords',
];

const VALID_PRIORITIES = new Set(['high_core', 'basic_must', 'literacy_must', 'advanced']);
const UNIT_CODE_RE = /^G[789]-0[1-9]$/;
const MOE_CODE_RE = /^[NASGFD]-[789]-\d{1,2}$/;

function parseArgs(argv) {
  let units = null;
  let checkReady = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check-ready') {
      checkReady = true;
    } else if (arg === '--units' && argv[i + 1]) {
      units = argv[i + 1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      i += 1;
    }
  }
  return { units, checkReady };
}

function loadValidUnitCodes() {
  const raw = fs.readFileSync(CURRICULUM_PATH, 'utf8');
  const data = JSON.parse(raw);
  const codes = new Set();
  for (const g of data.grades || []) {
    for (const ch of g.chapters || g.topics || []) {
      const code = ch.code || ch.unit_code;
      if (code) codes.add(code);
    }
  }
  return codes;
}

function loadReadySet() {
  const js = fs.readFileSync(CAP_JS_PATH, 'utf8');
  const m = js.match(/const\s+REVIEW_READY\s*=\s*new\s+Set\(\[([^\]]*)\]\)/);
  if (!m) {
    throw new Error('找不到 app/js/cap_100days.js 中的 REVIEW_READY Set 定義');
  }
  const set = new Set();
  const re = /['"](G[789]-0[1-9])['"]/g;
  let hit;
  while ((hit = re.exec(m[1])) !== null) {
    set.add(hit[1]);
  }
  return set;
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function validateCard(unitCode, filePath, validCodes) {
  const errors = [];
  if (!fs.existsSync(filePath)) {
    return [`檔案不存在: ${path.relative(ROOT, filePath)}`];
  }
  const buf = fs.readFileSync(filePath);
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    errors.push('檔案包含 UTF-8 BOM（規定必須 UTF-8 無 BOM）');
  }
  let card;
  try {
    card = JSON.parse(buf.toString('utf8'));
  } catch (err) {
    return [`JSON 解析失敗: ${err.message}`];
  }

  for (const key of REQUIRED_TOP) {
    if (!(key in card)) errors.push(`缺少必填頂層欄位: ${key}`);
  }
  if (card.schema_version !== '1.0') {
    errors.push(`schema_version 必須為 "1.0"，實際為 ${JSON.stringify(card.schema_version)}`);
  }
  if (typeof card.unit_code !== 'string' || !UNIT_CODE_RE.test(card.unit_code)) {
    errors.push(`unit_code 格式錯誤: ${JSON.stringify(card.unit_code)}`);
  } else {
    if (card.unit_code !== unitCode) {
      errors.push(`檔名 (${unitCode}) 與 unit_code (${card.unit_code}) 不一致`);
    }
    if (!validCodes.has(card.unit_code)) {
      errors.push(`unit_code 不存在於 data/curriculum_g7_g9.json: ${card.unit_code}`);
    }
  }
  if (![7, 8, 9].includes(card.grade)) {
    errors.push(`grade 必須為 7、8 或 9，實際為 ${JSON.stringify(card.grade)}`);
  } else if (typeof card.unit_code === 'string' && !card.unit_code.startsWith(`G${card.grade}-`)) {
    errors.push(`grade (${card.grade}) 與 unit_code (${card.unit_code}) 不一致`);
  }
  if (typeof card.title !== 'string' || card.title.trim().length < 2) {
    errors.push('title 長度必須至少 2 字');
  }
  if (!VALID_PRIORITIES.has(card.cap_priority)) {
    errors.push(`cap_priority 無效: ${JSON.stringify(card.cap_priority)}`);
  }

  if (!Array.isArray(card.moe_codes) || card.moe_codes.length < 1) {
    errors.push('moe_codes 必須為非空陣列');
  } else {
    for (const mc of card.moe_codes) {
      if (typeof mc !== 'string' || !MOE_CODE_RE.test(mc)) {
        errors.push(`moe_codes 格式錯誤: ${JSON.stringify(mc)}`);
      }
    }
  }

  const es = card.exam_stats_104_112;
  if (!es || typeof es !== 'object') {
    errors.push('exam_stats_104_112 必須為物件');
  } else {
    if (!isNonEmptyString(es.frequency_summary)) errors.push('exam_stats_104_112.frequency_summary 不可為空');
    if (!Array.isArray(es.common_angles) || es.common_angles.length < 1) {
      errors.push('exam_stats_104_112.common_angles 至少 1 項');
    }
    if (!Array.isArray(es.sample_official_refs)) {
      errors.push('exam_stats_104_112.sample_official_refs 必須為陣列');
    } else {
      for (const ref of es.sample_official_refs) {
        if (!ref || !isNonEmptyString(ref.year_q) || !isNonEmptyString(ref.topic)) {
          errors.push('sample_official_refs 每筆必須含 year_q 與 topic');
          continue;
        }
        if (/\b(113|114|115)\b/.test(ref.year_q)) {
          errors.push(`sample_official_refs 禁止引用保留年度 113-115: ${ref.year_q}`);
        }
        if (ref.pass_rate !== undefined && ref.pass_rate !== null) {
          if (typeof ref.pass_rate !== 'number' || ref.pass_rate < 0 || ref.pass_rate > 1) {
            errors.push(`sample_official_refs.pass_rate 必須介於 0..1 或 null: ${ref.year_q}`);
          }
        }
      }
    }
    if (!isNonEmptyString(es.note)) errors.push('exam_stats_104_112.note 不可為空');
  }

  if (!Array.isArray(card.scope_boundaries) || card.scope_boundaries.length < 2) {
    errors.push('scope_boundaries 至少 2 筆');
  } else {
    for (const sb of card.scope_boundaries) {
      if (!sb || !isNonEmptyString(sb.moe_code) || !isNonEmptyString(sb.not_tested)) {
        errors.push('scope_boundaries 每筆必須含 moe_code 與 not_tested');
      }
    }
  }

  if (!Array.isArray(card.core_concepts) || card.core_concepts.length < 3 || card.core_concepts.length > 5) {
    errors.push('core_concepts 數量必須介於 3..5');
  } else {
    for (const cc of card.core_concepts) {
      if (!cc || !isNonEmptyString(cc.title) || !isNonEmptyString(cc.rule)) {
        errors.push('core_concepts 每筆必須含 title 與 rule');
      }
    }
  }

  if (!Array.isArray(card.common_traps) || card.common_traps.length !== 2) {
    errors.push('common_traps 數量必須恰好為 2');
  } else {
    for (const ct of card.common_traps) {
      if (!ct || !isNonEmptyString(ct.title) || !isNonEmptyString(ct.wrong) || !isNonEmptyString(ct.right)) {
        errors.push('common_traps 每筆必須含 title、wrong 與 right');
      }
    }
  }

  if (!Array.isArray(card.worked_examples) || card.worked_examples.length < 2 || card.worked_examples.length > 3) {
    errors.push('worked_examples 數量必須介於 2..3');
  } else {
    for (const ex of card.worked_examples) {
      if (!ex || typeof ex !== 'object') {
        errors.push('worked_examples 元素必須為物件');
        continue;
      }
      for (const f of ['id', 'origin_type', 'stem', 'answer', 'quick_check']) {
        if (!isNonEmptyString(ex[f])) errors.push(`worked_examples.${ex.id || '?'} 缺少或空白欄位: ${f}`);
      }
      if (ex.origin_type !== 'independent_basic') {
        errors.push(`worked_examples.${ex.id || '?'} origin_type 必須為 "independent_basic"，實際為 ${JSON.stringify(ex.origin_type)}`);
      }
      if (ex.options !== undefined) {
        if (!Array.isArray(ex.options) || ex.options.length !== 4 || ex.options.some((o) => !isNonEmptyString(o))) {
          errors.push(`worked_examples.${ex.id || '?'} options 若提供必須為 4 個非空字串`);
        }
      }
      if (!Array.isArray(ex.steps) || ex.steps.length < 1 || ex.steps.some((s) => !isNonEmptyString(s))) {
        errors.push(`worked_examples.${ex.id || '?'} steps 必須為至少 1 項的非空字串陣列`);
      }
    }
  }

  if (!Array.isArray(card.study_flow_30m) || card.study_flow_30m.length !== 3) {
    errors.push('study_flow_30m 數量必須恰好為 3');
  } else {
    for (const sf of card.study_flow_30m) {
      if (!sf || !isNonEmptyString(sf.range) || !isNonEmptyString(sf.task) || !isNonEmptyString(sf.self_check)) {
        errors.push('study_flow_30m 每筆必須含 range、task 與 self_check');
      }
    }
  }

  const ek = card.external_keywords;
  if (!ek || typeof ek !== 'object' || !Array.isArray(ek.junyi) || !Array.isArray(ek.adl_nodes)) {
    errors.push('external_keywords 必須含 junyi 與 adl_nodes 陣列');
  }

  return errors;
}

function main() {
  const { units, checkReady } = parseArgs(process.argv.slice(2));
  const validCodes = loadValidUnitCodes();
  let targets = units;
  if (!targets) {
    targets = fs
      .readdirSync(CARDS_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/i, ''))
      .sort();
  }
  if (targets.length === 0) {
    console.error('ERROR: 沒有找到任何待驗證的複習卡 JSON');
    process.exit(1);
  }

  const readySet = checkReady ? loadReadySet() : null;
  let totalErrors = 0;

  for (const unit of targets) {
    const filePath = path.join(CARDS_DIR, `${unit}.json`);
    const errs = validateCard(unit, filePath, validCodes);
    if (checkReady && !readySet.has(unit)) {
      errs.push(`未註冊於 app/js/cap_100days.js REVIEW_READY Set: ${unit}`);
    }
    if (errs.length > 0) {
      console.error(`FAIL ${unit}:`);
      for (const e of errs) console.error(`  - ${e}`);
      totalErrors += errs.length;
    } else {
      console.log(`PASS ${unit}`);
    }
  }

  if (totalErrors > 0) {
    console.error(`VERIFY_CAP_REVIEW_CARDS: FAILED (${totalErrors} error(s))`);
    process.exit(1);
  }
  console.log(`VERIFY_CAP_REVIEW_CARDS: OK (${targets.length}/${targets.length} card(s))`);
  process.exit(0);
}

main();
