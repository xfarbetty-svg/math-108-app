/**
 * cap_100days.js — 會考前 100 天專區（MVP 1 & 2 & 3）
 * 100% 純離線 Vanilla JS；只讀 data/ 三份 SSOT，進度只寫 math108_cap100_progress。
 */
'use strict';

const PROGRESS_KEY = 'math108_cap100_progress';
const THEME_KEY = 'math108_theme';
const TOTAL_SECONDS = 60 * 60;
const ERROR_TYPES = ['A', 'B', 'C'];
const ERROR_LABELS = { A: '觀念', B: '看錯', C: '粗心' };
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const state = {
  curriculum: null,
  checklist: null,
  practiceSet: null,
  practice: null,
  progress: loadProgress(),
  phaseFilter: 'all',
  remaining: TOTAL_SECONDS,
  timerId: null,
  retryVariants: new Map(),
  retryDegradeReason: '',
};

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function defaultProgress() {
  return {
    weak_units: ['', ''],
    days: {},
    d100_errors: [],
    error_counts: { A: 0, B: 0, C: 0 },
  };
}
function loadProgress() {
  let prog = defaultProgress();
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        prog = {
          weak_units: Array.isArray(obj.weak_units) ? [obj.weak_units[0] || '', obj.weak_units[1] || ''] : ['', ''],
          days: (obj.days && typeof obj.days === 'object') ? obj.days : {},
          d100_errors: Array.isArray(obj.d100_errors) ? obj.d100_errors.filter((e) => e && e.question_id && ERROR_TYPES.includes(e.type)) : [],
          error_counts: (obj.error_counts && typeof obj.error_counts === 'object') ? obj.error_counts : { A: 0, B: 0, C: 0 },
        };
      }
    }
  } catch (err) {
    console.warn('[cap100] 進度讀取失敗，改用空白帳本:', err);
    prog = defaultProgress();
  }
  ERROR_TYPES.forEach((t) => {
    prog.error_counts[t] = Math.max(0, parseInt(prog.error_counts[t], 10) || 0);
  });
  const d100 = dayRecordOn(prog.days, 'D-100');
  d100.errors = {
    A: prog.error_counts.A,
    B: prog.error_counts.B,
    C: prog.error_counts.C,
  };
  return prog;
}
function dayRecordOn(days, id) {
  if (!days[id]) days[id] = { done: false, errors: { A: 0, B: 0, C: 0 } };
  const rec = days[id];
  if (!rec.errors || typeof rec.errors !== 'object') rec.errors = { A: 0, B: 0, C: 0 };
  return rec;
}
function saveProgress() {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.progress));
  } catch (err) {
    console.warn('[cap100] 進度寫入失敗:', err);
  }
}
function dayRecord(id) {
  if (!state.progress.days[id]) {
    state.progress.days[id] = { done: false, errors: { A: 0, B: 0, C: 0 } };
  }
  const rec = state.progress.days[id];
  if (!rec.errors || typeof rec.errors !== 'object') rec.errors = { A: 0, B: 0, C: 0 };
  return rec;
}

/* ---------- Light / Dark 主題（共用 math108_theme） ---------- */
function applyTheme(theme) {
  const t = (theme === 'dark') ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(THEME_KEY, t); } catch (err) { console.warn('[cap100] 主題寫入失敗:', err); }
  const btn = $('btnThemeToggle');
  if (btn) {
    btn.textContent = (t === 'dark') ? '☀️' : '🌙';
    btn.title = (t === 'dark') ? '切換 Light 模式' : '切換 Dark 模式';
  }
}
function initTheme() {
  let saved = 'light';
  try { saved = localStorage.getItem(THEME_KEY) || 'light'; } catch (err) { console.warn('[cap100] 主題讀取失敗:', err); }
  applyTheme(saved);
  $('btnThemeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  window.addEventListener('message', (ev) => {
    if (ev.data && ev.data.type === 'THEME_CHANGE') applyTheme(ev.data.theme);
  });
}

/* ---------- 頁籤與 hash ---------- */
const TAB_KEYS = ['checklist', 'practice', 'tactics', 'curriculum'];
function activateTab(name) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const on = btn.dataset.tab === name;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  TAB_KEYS.forEach((key) => {
    const panel = $('panel' + key.charAt(0).toUpperCase() + key.slice(1));
    if (panel) panel.classList.toggle('active', key === name);
  });
}
function handleHash() {
  const h = window.location.hash.toLowerCase();
  if (h === '#g7' || h === '#g8' || h === '#g9') {
    activateTab('curriculum');
    const grade = h.slice(1).toUpperCase();
    const el = $('grade-' + grade);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (h === '#tactics') {
    activateTab('tactics');
  } else if (h === '#practice') {
    activateTab('practice');
  } else if (h === '#checklist') {
    activateTab('checklist');
  }
}
function initTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });
  const jump = $('btnPracticeJump');
  if (jump) {
    jump.addEventListener('click', () => {
      activateTab('practice');
      if (window.location.hash.toLowerCase() !== '#practice') window.location.hash = 'practice';
      const tabs = document.querySelector('.tabs');
      if (tabs) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  window.addEventListener('hashchange', handleHash);
  handleHash();
}

/* ---------- 本週最弱 2 單元 ---------- */
function allChapters() {
  return state.curriculum.grades.flatMap((g) => g.chapters);
}
function renderWeakSelectors() {
  const codes = new Set(allChapters().map((c) => c.code));
  ['weakUnit1', 'weakUnit2'].forEach((id, idx) => {
    const sel = $(id);
    const html = ['<option value="">— 請選擇最弱單元 —</option>'];
    state.curriculum.grades.forEach((g) => {
      html.push(`<optgroup label="${esc(g.name)}">`);
      g.chapters.forEach((c) => {
        const chosen = state.progress.weak_units[idx] === c.code ? ' selected' : '';
        html.push(`<option value="${esc(c.code)}"${chosen}>${esc(c.code)} ${esc(c.title)}</option>`);
      });
      html.push('</optgroup>');
    });
    sel.innerHTML = html.join('');
    sel.addEventListener('change', () => {
      state.progress.weak_units[idx] = codes.has(sel.value) ? sel.value : '';
      saveProgress();
      renderWeakTags();
    });
  });
  state.progress.weak_units = state.progress.weak_units.map((c) => (codes.has(c) ? c : ''));
  renderWeakTags();
}
function renderWeakTags() {
  const byCode = new Map(allChapters().map((c) => [c.code, c]));
  const chips = state.progress.weak_units.map((code, i) => {
    const ch = byCode.get(code);
    return ch ? `<span class="weak-tag">最弱 ${i + 1}：${esc(ch.code)} ${esc(ch.title)}</span>` : '';
  }).filter(Boolean);
  $('weakTags').innerHTML = chips.length
    ? chips.join('')
    : '<span class="weak-tag">尚未設定：請從上方下拉選單挑選 2 個章節</span>';
}

/* ---------- 60 分鐘計時器 ---------- */
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function renderTimer() {
  $('timerDisplay').textContent = fmtTime(state.remaining);
  const elapsed = TOTAL_SECONDS - state.remaining;
  const segIdx = elapsed < 600 ? 0 : (elapsed < 2100 ? 1 : (elapsed < 3300 ? 2 : 3));
  document.querySelectorAll('#segBar .seg').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.seg) === segIdx);
  });
}
function initTimer() {
  $('btnTimerStart').addEventListener('click', () => {
    if (state.timerId) return;
    if (state.remaining <= 0) state.remaining = TOTAL_SECONDS;
    state.timerId = window.setInterval(() => {
      state.remaining = Math.max(0, state.remaining - 1);
      renderTimer();
      if (state.remaining === 0) {
        window.clearInterval(state.timerId);
        state.timerId = null;
      }
    }, 1000);
    renderTimer();
  });
  $('btnTimerPause').addEventListener('click', () => {
    if (state.timerId) { window.clearInterval(state.timerId); state.timerId = null; }
  });
  $('btnTimerReset').addEventListener('click', () => {
    if (state.timerId) { window.clearInterval(state.timerId); state.timerId = null; }
    state.remaining = TOTAL_SECONDS;
    renderTimer();
  });
  renderTimer();
}

/* ---------- 100 天檢核表 ---------- */
function renderProgressSummary() {
  const days = state.checklist.days;
  const done = days.filter((d) => dayRecord(d.id).done === true).length;
  $('progressText').textContent = `已完成 ${done} / ${days.length} 天`;
  $('progressFill').style.width = `${(done / days.length) * 100}%`;
}
function renderDays() {
  const byCode = new Map(allChapters().map((c) => [c.code, c]));
  const list = state.checklist.days.filter((d) => state.phaseFilter === 'all' || d.phase === state.phaseFilter);
  $('daysList').innerHTML = list.map((d) => {
    const rec = dayRecord(d.id);
    const chips = d.suggested_codes.map((code) => {
      const ch = byCode.get(code);
      return `<span class="code-chip">${esc(code)}${ch ? ' ' + esc(ch.title) : ''}</span>`;
    }).join('');
    const tasks = d.tasks.map((t) => `<li>${esc(t)}</li>`).join('');
    const err = rec.errors;
    return `<article class="day-card${rec.done ? ' done' : ''}" data-card="${esc(d.id)}">
      <div class="day-head">
        <span class="day-id">${esc(d.id)}</span>
        <span class="pill ${esc(d.phase)}">階段 ${esc(d.phase)}</span>
        <span class="pill">${esc(d.week_label)}</span>
        ${d.id === 'D-100'
          ? '<button class="btn-day-start" type="button" data-start-day="D-100">📝 開始練題 →</button>'
          : '<span class="day-wip">題庫建置中</span>'}
      </div>
      <div class="day-title">${esc(d.focus_title)}</div>
      <div class="code-chips">${chips}</div>
      <ol class="task-list">${tasks}</ol>
      <div class="day-foot">
        <label class="done-label"><input type="checkbox" data-check="${esc(d.id)}"${rec.done ? ' checked' : ''}>已完成</label>
        <div class="err-grid">
          <label class="err-field">A 觀念<input type="number" min="0" max="99" inputmode="numeric" data-err="${esc(d.id)}" data-type="A" value="${esc(err.A)}"></label>
          <label class="err-field">B 看錯<input type="number" min="0" max="99" inputmode="numeric" data-err="${esc(d.id)}" data-type="B" value="${esc(err.B)}"></label>
          <label class="err-field">C 粗心<input type="number" min="0" max="99" inputmode="numeric" data-err="${esc(d.id)}" data-type="C" value="${esc(err.C)}"></label>
        </div>
      </div>
    </article>`;
  }).join('');
  renderProgressSummary();
}
function initChecklist() {
  $('daysList').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-start-day]');
    if (!btn) return;
    activateTab('practice');
    if (window.location.hash.toLowerCase() !== '#practice') window.location.hash = 'practice';
    const tabs = document.querySelector('.tabs');
    if (tabs) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('phaseFilters').addEventListener('click', (ev) => {
    const btn = ev.target.closest('.phase-btn');
    if (!btn) return;
    state.phaseFilter = btn.dataset.phase;
    document.querySelectorAll('.phase-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderDays();
  });
  $('daysList').addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.matches('input[data-check]')) {
      const rec = dayRecord(el.dataset.check);
      rec.done = el.checked;
      saveProgress();
      const card = el.closest('.day-card');
      if (card) card.classList.toggle('done', rec.done);
      renderProgressSummary();
    } else if (el.matches('input[data-err]')) {
      const rec = dayRecord(el.dataset.err);
      const v = Math.max(0, Math.min(99, parseInt(el.value, 10) || 0));
      el.value = String(v);
      rec.errors[el.dataset.type] = v;
      if (el.dataset.err === 'D-100') {
        ERROR_TYPES.forEach((t) => { state.progress.error_counts[t] = rec.errors[t]; });
      }
      saveProgress();
    }
  });
}

/* ---------- 速解與驗算 ---------- */
function renderTactics() {
  $('tacticsList').innerHTML = state.checklist.exam_tactics_mvp.map((t) => `
    <article class="tactic-card">
      <h3>${esc(t.id)} · ${esc(t.title)}</h3>
      <div class="tactic-row"><b>速解破題技巧：</b>${esc(t.fast_tactic)}</div>
      <div class="tactic-row"><b>驗算防呆：</b>${esc(t.verify_check)}</div>
      <div class="tactic-row"><b>常見陷阱：</b>${esc(t.common_trap)}</div>
    </article>`).join('');
}

/* ---------- G7–G9 預留課綱 ---------- */
const PRIORITY_LABEL = {
  high_core: '會考核心',
  basic_must: '基礎必拿',
  literacy_must: '素養必備',
  advanced: '進階衝刺',
};
function renderCurriculum() {
  $('curriculumList').innerHTML = state.curriculum.grades.map((g) => `
    <div class="grade-block" id="grade-${esc('G' + g.grade)}">
      <h3>${esc(g.name)}（${g.chapters.length} 大章）</h3>
      <div class="chapter-grid">
        ${g.chapters.map((c) => `
          <article class="chapter-card">
            <div class="chapter-top">
              <span class="chapter-code">${esc(c.code)}</span>
              <span class="badge-priority ${esc(c.cap_priority)}">${esc(PRIORITY_LABEL[c.cap_priority] || c.cap_priority)}</span>
            </div>
            <h4>${esc(c.title)}</h4>
            <div class="chapter-topics">${c.topics.map((t) => esc(t)).join(' · ')}</div>
            <span class="chapter-status">建置中・預留</span>
          </article>`).join('')}
      </div>
    </div>`).join('');
}

/* ---------- D-100 今日練題（MVP 3：單題互動 × 四合一解析 × 錯題分類） ---------- */
function initPracticeState(set) {
  state.practiceSet = set;
  state.practice = {
    queue: set.questions.slice(),
    index: 0,
    answers: {},
    checked: {},
    results: {},
    clueOpen: false,
    showTagPicker: false,
    wrongOnly: false,
    notice: '',
  };
}
function currentQuestion() {
  const p = state.practice;
  return p && p.queue.length ? p.queue[p.index] : null;
}
function questionNumber(q) {
  const baseId = (q.source_question_id || q.id || '').replace(/-V$/, '');
  const idx = state.practiceSet.questions.findIndex((x) => x.id === baseId);
  return idx >= 0 ? idx + 1 : 0;
}
function errorTagFor(q) {
  const qid = (q && q.origin_type === 'retry_variant')
    ? (q.source_question_id || q.id)
    : (typeof q === 'string' ? q : (q && q.id));
  return state.progress.d100_errors.find((e) => e.question_id === qid) || null;
}
function originBadgeHtml(q) {
  if (!q.origin_type || !q.origin_label) return '';
  if (q.origin_type === 'retry_variant') {
    return `<span class="pill origin-badge retry">🔁 ${esc(q.origin_label)}</span>`;
  }
  if (q.origin_type === 'official') {
    const rate = typeof q.pass_rate === 'number'
      ? ` · 通過率 ${Math.round(q.pass_rate * 100)}%` : '';
    return `<span class="origin-badge official" style="font-size:11px;font-weight:800;padding:3px 10px;border-radius:999px;background:var(--badge-done-bg,#dcfce7);color:var(--badge-done-text,#166534);border:1px solid var(--ok-line,#7bc9b2)">✅ ${esc(q.origin_label)}${esc(rate)}</span>`;
  }
  return `<span class="origin-badge variant" style="font-size:11px;font-weight:800;padding:3px 10px;border-radius:999px;background:var(--badge-progress-bg,#f3e8ff);color:var(--badge-progress-text,#6b21a8);border:1px solid currentColor">🧪 ${esc(q.origin_label)}</span>`;
}
function tagQuestion(q, type) {
  const list = state.progress.d100_errors;
  const qid = q.origin_type === 'retry_variant' ? (q.source_question_id || q.id) : q.id;
  const idx = list.findIndex((e) => e.question_id === qid);
  const prev = idx >= 0 ? list[idx] : null;
  if (prev && prev.type === type) {
    list.splice(idx, 1);
    state.progress.error_counts[type] = Math.max(0, state.progress.error_counts[type] - 1);
  } else {
    if (prev) state.progress.error_counts[prev.type] = Math.max(0, state.progress.error_counts[prev.type] - 1);
    state.progress.error_counts[type] = (state.progress.error_counts[type] || 0) + 1;
    const rec = {
      question_id: qid,
      type,
      selected_index: state.practice.answers[q.id],
      answer_index: q.answer_index,
    };
    if (idx >= 0) list[idx] = rec; else list.push(rec);
  }
  const d100 = dayRecord('D-100');
  d100.errors = {
    A: state.progress.error_counts.A,
    B: state.progress.error_counts.B,
    C: state.progress.error_counts.C,
  };
  saveProgress();
}
function renderSummary() {
  const p = state.practice;
  const allChecked = p.queue.length > 0 && p.queue.every((q) => p.checked[q.id] === true);
  if (!allChecked) return '';
  const correct = p.queue.filter((q) => p.results[q.id] === 'correct').length;
  const secMap = new Map();
  p.queue.forEach((q) => {
    if (!secMap.has(q.section)) secMap.set(q.section, { label: q.section_label, total: 0, ok: 0 });
    const row = secMap.get(q.section);
    row.total++;
    if (p.results[q.id] === 'correct') row.ok++;
  });
  const secLines = [...secMap.entries()].map(([, row]) =>
    `<div class="summary-sec">${esc(row.label)}：答對 ${row.ok} / ${row.total}</div>`).join('');
  const officialQs = p.queue.filter((q) => q.origin_type === 'official');
  const variantQs = p.queue.filter((q) => q.origin_type === 'variant' || q.origin_type === 'retry_variant');
  const originLine = (officialQs.length || variantQs.length)
    ? `<div class="summary-sec" id="summaryOriginStat">官方真題答對 ${officialQs.filter((q) => p.results[q.id] === 'correct').length} / ${officialQs.length}｜仿真／變形題答對 ${variantQs.filter((q) => p.results[q.id] === 'correct').length} / ${variantQs.length}</div>`
    : '';
  const wrongIds = new Set(p.queue
    .filter((q) => p.results[q.id] === 'wrong' || errorTagFor(q))
    .map((q) => q.source_question_id || q.id));
  const done = dayRecord('D-100').done === true;
  return `<div class="summary-card" id="practiceSummary">
    <h3>🎉 ${p.wrongOnly ? '變形重練小結' : 'D-100 練題小結'}</h3>
    <div class="summary-score">答對 ${correct} / ${p.queue.length}</div>
    ${secLines}
    ${originLine}
    <div class="summary-actions">
      <button class="btn-ctrl primary" type="button" data-act="retry-wrong"${wrongIds.size ? '' : ' disabled'}>🔁 錯題變形重練${wrongIds.size ? `（${wrongIds.size} 題）` : ''}</button>
      <button class="btn-ctrl" type="button" data-act="checkin"${done ? ' disabled' : ''}>${done ? '✅ D-100 已打卡' : '✅ 完成 D-100 打卡'}</button>
      ${p.wrongOnly ? '<button class="btn-ctrl" type="button" data-act="reset-practice">↩ 返回 D-100 原題</button>' : ''}
    </div>
  </div>`;
}
function renderPractice() {
  const p = state.practice;
  if (!p || !p.queue.length) return;
  const q = currentQuestion();
  const no = questionNumber(q);
  const isChecked = p.checked[q.id] === true;
  const selected = p.answers[q.id];
  const ok = p.results[q.id] === 'correct';
  const tagged = errorTagFor(q);

  const dots = p.queue.map((item, i) => {
    const cls = ['q-dot'];
    if (p.checked[item.id]) cls.push(p.results[item.id] === 'correct' ? 'correct' : 'wrong');
    if (i === p.index) cls.push('current');
    return `<button class="${cls.join(' ')}" type="button" data-dot="${i}" aria-label="第 ${questionNumber(item)} 題">${questionNumber(item)}</button>`;
  }).join('');

  const clueHtml = p.clueOpen
    ? `<div class="clue-box"><ul>${q.clues.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`
    : '';

  const optionsHtml = q.options.map((opt, i) => {
    const cls = ['opt-btn'];
    if (selected === i) cls.push('selected');
    if (isChecked && i === q.answer_index) cls.push('correct');
    else if (isChecked && selected === i) cls.push('incorrect');
    return `<button class="${cls.join(' ')}" type="button" data-opt="${i}">
      <span class="opt-letter">${OPTION_LETTERS[i]}</span><span>${esc(opt)}</span>
    </button>`;
  }).join('');

  let feedbackHtml = '';
  if (isChecked) {
    feedbackHtml += `<div class="verdict ${ok ? 'ok' : 'bad'}">${ok ? '✅ 答對了！' : '❌ 答錯了'}　正確答案：${OPTION_LETTERS[q.answer_index]}. ${esc(q.options[q.answer_index])}</div>
      <div class="feedback-card">
        <div class="sol-block"><h4>✅ 標準詳解</h4><ol>${q.solution_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
        <div class="sol-block"><h4>⚡ 速解破題</h4><div>${esc(q.tactic_fast)}</div></div>
        <div class="sol-block"><h4>🔍 驗算防呆</h4><div>${esc(q.verify_check)}</div></div>
        <div class="sol-block"><h4>⚠ 常見陷阱</h4><div>${esc(q.common_trap)}</div></div>
      </div>`;
    const showTags = !ok || tagged || p.showTagPicker;
    feedbackHtml += `<div class="err-tag-row">
      <span class="err-tag-label">${tagged ? '已標記（可改選／再點取消）：' : '標記錯題類型：'}</span>
      ${showTags ? ERROR_TYPES.map((t) =>
        `<button class="tag-btn${tagged && tagged.type === t ? ' active' : ''}" type="button" data-act="tag" data-type="${t}">[${t} ${ERROR_LABELS[t]}]</button>`).join('')
        : '<button class="tag-btn tag-toggle" type="button" data-act="tag-toggle">🏷 主動標記錯題類型</button>'}
    </div>`;
  }

  $('practiceBody').innerHTML = `
    <div class="q-dots" role="group" aria-label="題號導航">${dots}</div>
    ${p.wrongOnly ? `<div class="mode-banner">${esc(p.notice || `🔁 重練錯題模式：${p.queue.length} 題`)}</div>` : ''}
    <div class="q-head">
      <span class="q-section">${esc(q.section_label)}</span>
      ${originBadgeHtml(q)}
      <span class="q-meta">${esc(q.unit_code)} · 第 ${no} / ${state.practiceSet.questions.length} 題${p.wrongOnly ? `（重練 ${p.index + 1}/${p.queue.length}）` : ''}</span>
    </div>
    <div class="q-stem">${esc(q.stem)}</div>
    <button class="clue-toggle" type="button" data-act="clue">${p.clueOpen ? '🔎 關鍵圈選提示 ▲ 收合' : '🔎 關鍵圈選提示 ▼ 展開'}</button>
    ${clueHtml}
    <div class="opt-list" role="group" aria-label="選項">${optionsHtml}</div>
    <div class="practice-controls">
      <button class="btn-ctrl" type="button" data-act="prev"${p.index === 0 ? ' disabled' : ''}>← 上一題</button>
      <button class="btn-ctrl primary" type="button" data-act="check"${selected === undefined || isChecked ? ' disabled' : ''}>${isChecked ? '✔ 已檢查' : '✔ 檢查答案'}</button>
      <button class="btn-ctrl" type="button" data-act="next"${p.index === p.queue.length - 1 ? ' disabled' : ''}>下一題 →</button>
    </div>
    ${feedbackHtml}
    ${renderSummary()}`;
}

function retryWrongQuestions() {
  const p = state.practice;
  const wrong = p.queue.filter((q) => p.results[q.id] === 'wrong' || errorTagFor(q));
  const sourceQueue = wrong.length ? wrong : state.practiceSet.questions.slice();
  let degraded = false;
  p.queue = sourceQueue.map((q) => {
    if (q.origin_type === 'retry_variant') return q;
    const variant = state.retryVariants.get(q.id);
    if (variant) return variant;
    degraded = true;
    return q;
  });
  p.index = 0;
  p.answers = {};
  p.checked = {};
  p.results = {};
  p.clueOpen = false;
  p.showTagPicker = false;
  p.wrongOnly = true;
  const degradeNote = degraded
    ? ` ⚠ DEGRADED：變形題庫載入失敗（${state.retryDegradeReason || 'unknown'}），部分題目已退回原題`
    : '';
  p.notice = `🔁 錯題變形重練：${p.queue.length} 題（同考點換數字／情境，確認不是背答案）${degradeNote}`;
  renderPractice();
}

function initPractice() {
  $('practiceBody').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button');
    const p = state.practice;
    if (!btn || !p) return;

    if (btn.dataset.dot !== undefined) {
      p.index = Number(btn.dataset.dot);
      p.clueOpen = false;
      p.showTagPicker = false;
      renderPractice();
      return;
    }
    if (btn.dataset.opt !== undefined) {
      const q = currentQuestion();
      const idx = Number(btn.dataset.opt);
      if (p.checked[q.id] && p.answers[q.id] === idx) return;
      delete p.checked[q.id];
      delete p.results[q.id];
      p.answers[q.id] = idx;
      p.showTagPicker = false;
      renderPractice();
      return;
    }
    switch (btn.dataset.act) {
      case 'clue':
        p.clueOpen = !p.clueOpen;
        renderPractice();
        break;
      case 'prev':
        if (p.index > 0) { p.index--; p.clueOpen = false; p.showTagPicker = false; renderPractice(); }
        break;
      case 'next':
        if (p.index < p.queue.length - 1) { p.index++; p.clueOpen = false; p.showTagPicker = false; renderPractice(); }
        break;
      case 'check': {
        const q = currentQuestion();
        if (p.answers[q.id] === undefined) return;
        p.checked[q.id] = true;
        p.results[q.id] = p.answers[q.id] === q.answer_index ? 'correct' : 'wrong';
        p.showTagPicker = false;
        renderPractice();
        break;
      }
      case 'tag-toggle':
        p.showTagPicker = true;
        renderPractice();
        break;
      case 'tag': {
        const q = currentQuestion();
        if (ERROR_TYPES.includes(btn.dataset.type)) {
          tagQuestion(q, btn.dataset.type);
          renderPractice();
          renderDays();
        }
        break;
      }
      case 'retry-wrong':
        retryWrongQuestions();
        break;
      case 'reset-practice':
        initPracticeState(state.practiceSet);
        renderPractice();
        break;
      case 'checkin':
        dayRecord('D-100').done = true;
        saveProgress();
        renderDays();
        renderPractice();
        break;
      default:
        break;
    }
  });
  renderPractice();
}

/* ---------- 啟動 ---------- */
async function boot() {
  initTheme();
  initTimer();
  initTabs();
  try {
    const [cRes, kRes, sRes] = await Promise.all([
      fetch('../data/curriculum_g7_g9.json', { cache: 'no-store' }),
      fetch('../data/cap_100days/checklist_100d.json', { cache: 'no-store' }),
      fetch('../data/cap_100days/sets/d100_sample.json', { cache: 'no-store' }),
    ]);
    if (!cRes.ok || !kRes.ok || !sRes.ok) {
      throw new Error(`資料載入失敗：curriculum=${cRes.status}, checklist=${kRes.status}, d100_sample=${sRes.status}`);
    }
    state.curriculum = await cRes.json();
    state.checklist = await kRes.json();
    const sampleSet = await sRes.json();
    if (!sampleSet || !Array.isArray(sampleSet.questions) || sampleSet.questions.length !== 10) {
      throw new Error('D-100 題庫格式不正確（需 10 題）');
    }
    initPracticeState(sampleSet);
    const note = $('practiceSourceNote');
    if (note) note.textContent = sampleSet.source;
  } catch (err) {
    const box = $('loadError');
    box.hidden = false;
    box.textContent = 'SSOT 資料載入失敗（請透過本機 HTTP 伺服器開啟，勿直接 file:// 開啟）：' + err.message;
    console.error('[cap100]', err);
    return;
  }
  try {
    const vRes = await fetch('../data/cap_100days/sets/d100_retry_variants.json', { cache: 'no-store' });
    if (!vRes.ok) throw new Error(`HTTP ${vRes.status}`);
    const vData = await vRes.json();
    if (!vData || !Array.isArray(vData.variants)) throw new Error('variants 不是陣列');
    vData.variants.forEach((v) => {
      if (v && v.source_question_id) state.retryVariants.set(v.source_question_id, v);
    });
  } catch (err) {
    state.retryDegradeReason = err.message;
    console.warn('[cap100] 變形重練題庫載入失敗，降級為原題重練:', err);
  }
  renderWeakSelectors();
  initChecklist();
  renderDays();
  renderTactics();
  renderCurriculum();
  initPractice();
  handleHash();
}
boot();
