/**
 * cap_100days.js — 會考前 100 天專區（MVP 1 & 2 & 3）
 * 100% 純離線 Vanilla JS；只讀 data/ 三份 SSOT，進度只寫 math108_cap100_progress。
 */
'use strict';

const PROGRESS_KEY = 'math108_cap100_progress';
const LAST_SECTION_KEY = 'math108_last_section';
const RECENT_KEY = 'math108_recent_targets';
const THEME_KEY = 'math108_theme';
function saveLastSection(sec) {
  try { localStorage.setItem(LAST_SECTION_KEY, sec); } catch (err) { console.warn('[cap100] section 寫入失敗:', err); }
}
function recordRecentTarget(entry) {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const arr = Array.isArray(list) ? list.filter((x) => x && x.kind !== entry.kind) : [];
    arr.unshift(Object.assign({}, entry, { ts: Date.now() }));
    localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 3)));
  } catch (err) {
    console.warn('[cap100] recent 寫入失敗:', err);
  }
}
const TOTAL_SECONDS = 60 * 60;
const ERROR_TYPES = ['A', 'B', 'C'];
const ERROR_LABELS = { A: '觀念', B: '看錯', C: '粗心' };
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
/* 後續 Batch 1–10 只要往 READY_DAYS 新增 day_id → 題包路徑即可無縫載入 */
const READY_DAYS = {
  'D-100': '../data/cap_100days/sets/d100.json',
  'D-99': '../data/cap_100days/sets/d099.json',
  'D-98': '../data/cap_100days/sets/d098.json',
  'D-97': '../data/cap_100days/sets/d097.json',
  'D-96': '../data/cap_100days/sets/d096.json',
  'D-95': '../data/cap_100days/sets/d095.json',
  'D-94': '../data/cap_100days/sets/d094.json',
  'D-93': '../data/cap_100days/sets/d093.json',
  'D-92': '../data/cap_100days/sets/d092.json',
  'D-91': '../data/cap_100days/sets/d091.json',
  'D-90': '../data/cap_100days/sets/d090.json',
  'D-89': '../data/cap_100days/sets/d089.json',
  'D-88': '../data/cap_100days/sets/d088.json',
  'D-87': '../data/cap_100days/sets/d087.json',
  'D-86': '../data/cap_100days/sets/d086.json',
  'D-85': '../data/cap_100days/sets/d085.json',
  'D-84': '../data/cap_100days/sets/d084.json',
  'D-83': '../data/cap_100days/sets/d083.json',
  'D-82': '../data/cap_100days/sets/d082.json',
  'D-81': '../data/cap_100days/sets/d081.json',
};
const Q_TYPES = ['mcq', 'fill', 'error_spot', 'visual_mcq', 'non_choice', 'group'];
const TYPE_LABELS = {
  mcq: '單選題',
  fill: '填空／簡答',
  error_spot: '糾錯判斷',
  visual_mcq: '看圖選擇',
  non_choice: '非選擇／計算說明',
  group: '素養題組',
};

const state = {
  curriculum: null,
  checklist: null,
  practiceSet: null,
  practice: null,
  activeDay: 'D-100',
  readySets: new Map(),
  progress: loadProgress(),
  phaseFilter: 'all',
  chunkFilter: '0',
  checklistView: 'picker',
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
    last_day_id: '',
    d100_errors: [],
    error_counts: { A: 0, B: 0, C: 0 },
    sessions: {},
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
          last_day_id: typeof obj.last_day_id === 'string' ? obj.last_day_id : '',
          d100_errors: Array.isArray(obj.d100_errors) ? obj.d100_errors.filter((e) => e && e.question_id && ERROR_TYPES.includes(e.type)) : [],
          error_counts: (obj.error_counts && typeof obj.error_counts === 'object') ? obj.error_counts : { A: 0, B: 0, C: 0 },
          sessions: (obj.sessions && typeof obj.sessions === 'object') ? obj.sessions : {},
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
function syncChunkFocusMode() {
  const activePanel = $('panelChecklist');
  const inChecklist = activePanel && activePanel.classList.contains('active');
  document.body.classList.toggle('is-chunk-focus', Boolean(inChecklist && state.checklistView === 'chunk'));
}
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
  syncChunkFocusMode();
}
function handleHash() {
  const h = window.location.hash.toLowerCase();
  if (h === '#g7' || h === '#g8' || h === '#g9') {
    state.checklistView = 'picker';
    saveLastSection(h.slice(1));
    activateTab('curriculum');
    const grade = h.slice(1).toUpperCase();
    const el = $('grade-' + grade);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (h === '#tactics') {
    state.checklistView = 'picker';
    saveLastSection('cap100');
    activateTab('tactics');
  } else if (h === '#practice') {
    state.checklistView = 'picker';
    saveLastSection('cap100');
    activateTab('practice');
  } else if (/^#chunk-\d+$/.test(h)) {
    saveLastSection('cap100');
    state.chunkFilter = h.slice(7);
    state.checklistView = 'chunk';
    activateTab('checklist');
    if (state.checklist) renderDays();
  } else if (h === '#checklist') {
    saveLastSection('cap100');
    state.checklistView = 'picker';
    activateTab('checklist');
    if (state.checklist) renderDays();
  } else if (!h) {
    saveLastSection('cap100');
    state.checklistView = 'picker';
    syncChunkFocusMode();
  }
}
function goAppHome() {
  saveLastSection('elementary');
  window.location.href = 'index.html?stay=elementary';
}
function goJuniorHome() {
  saveLastSection('cap100');
  state.checklistView = 'picker';
  activateTab('checklist');
  if (state.checklist) {
    state.phaseFilter = 'all';
    renderDays();
  }
  if (window.location.hash.toLowerCase() !== '#checklist') {
    history.replaceState(null, '', '#checklist');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function initTabs() {
  const titleHome = $('btnTitleHome');
  if (titleHome) titleHome.addEventListener('click', goJuniorHome);
  const juniorHome = $('btnJuniorHome');
  if (juniorHome) {
    juniorHome.addEventListener('click', (ev) => {
      ev.preventDefault();
      goAppHome();
    });
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.altKey && (ev.key === 'h' || ev.key === 'H')) {
      ev.preventDefault();
      goAppHome();
    }
  });
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      activateTab(tab);
      if (tab !== 'curriculum') {
        saveLastSection('cap100');
        if (['#g7', '#g8', '#g9'].includes(window.location.hash.toLowerCase())) {
          history.replaceState(null, '', '#' + tab);
        }
      }
    });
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
const TIMER_SEG_LABELS = ['10m 錯題重算', '25m 章節複習卡', '20m 綜合搶分', '5m 檢核'];
function renderTimer() {
  $('timerDisplay').textContent = fmtTime(state.remaining);
  const elapsed = TOTAL_SECONDS - state.remaining;
  const segIdx = elapsed < 600 ? 0 : (elapsed < 2100 ? 1 : (elapsed < 3300 ? 2 : 3));
  const chip = $('timerSegChip');
  if (chip) chip.textContent = TIMER_SEG_LABELS[segIdx] || TIMER_SEG_LABELS[0];
  const shell = $('timerShell');
  if (shell) shell.classList.toggle('is-running', Boolean(state.timerId));
  document.querySelectorAll('#segBar .seg').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.seg) === segIdx);
  });
}
function initTimer() {
  const expandBtn = $('btnTimerExpand');
  const shell = $('timerShell');
  if (expandBtn && shell) {
    expandBtn.addEventListener('click', () => {
      const open = shell.classList.toggle('expanded');
      expandBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  $('btnTimerStart').addEventListener('click', () => {
    if (state.timerId) return;
    if (state.remaining <= 0) state.remaining = TOTAL_SECONDS;
    state.timerId = window.setInterval(() => {
      state.remaining = Math.max(0, state.remaining - 1);
      renderTimer();
      if (state.remaining === 0) {
        window.clearInterval(state.timerId);
        state.timerId = null;
        renderTimer();
      }
    }, 1000);
    renderTimer();
  });
  $('btnTimerPause').addEventListener('click', () => {
    if (state.timerId) { window.clearInterval(state.timerId); state.timerId = null; }
    renderTimer();
  });
  $('btnTimerReset').addEventListener('click', () => {
    if (state.timerId) { window.clearInterval(state.timerId); state.timerId = null; }
    state.remaining = TOTAL_SECONDS;
    renderTimer();
  });
  renderTimer();
}

/* ---------- 100 天檢核表（10 天分段＋直達跳轉） ---------- */
function buildDayChunks(phase) {
  const days = state.checklist.days.filter((d) => phase === 'all' || d.phase === phase);
  const chunks = [];
  const SIZE = 10;
  for (let i = 0; i < days.length; i += SIZE) {
    const slice = days.slice(i, i + SIZE);
    const first = slice[0];
    const last = slice[slice.length - 1];
    const label = first.id === last.id ? first.id : `${first.id}~${last.day_num}`;
    chunks.push({ key: String(chunks.length), label, days: slice });
  }
  return chunks;
}
function renderDayJumpSelect() {
  const sel = $('dayJumpSelect');
  if (!sel || !state.checklist) return;
  const cur = sel.value;
  sel.innerHTML = '<option value="">快速直達：選擇天數 (D-100 ~ D-1)…</option>' +
    state.checklist.days.map((d) => {
      const doneMark = dayRecord(d.id).done ? '✓ ' : '';
      return `<option value="${esc(d.id)}">${doneMark}${esc(d.id)}（階段 ${esc(d.phase)}）</option>`;
    }).join('');
  if (cur) sel.value = cur;
}
function renderChunkFilters(chunks) {
  const box = $('chunkFilters');
  if (!box) return;
  box.innerHTML = chunks.map((c) => {
    const done = c.days.filter((d) => dayRecord(d.id).done === true).length;
    const total = c.days.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const phases = [...new Set(c.days.map((d) => d.phase))].join('/');
    const cls = ['chunk-pick-btn'];
    if (done === total && total > 0) cls.push('done');
    else if (done > 0) cls.push('has-progress');
    return `<button class="${cls.join(' ')}" type="button" data-chunk="${esc(c.key)}">
      <span class="chunk-pick-title">${esc(c.label)}</span>
      <span class="chunk-pick-meta"><span>階段 ${esc(phases)}</span><span class="done-num">${done} / ${total}</span></span>
      <span class="chunk-pick-bar"><span style="width:${pct}%"></span></span>
    </button>`;
  }).join('');
}
function openChunkView(chunkKey, pushHash = true) {
  state.chunkFilter = String(chunkKey);
  state.checklistView = 'chunk';
  activateTab('checklist');
  renderDays();
  if (pushHash) {
    const targetHash = '#chunk-' + state.chunkFilter;
    if (window.location.hash.toLowerCase() !== targetHash) {
      window.location.hash = targetHash;
    }
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}
function jumpToDay(dayId) {
  const target = state.checklist.days.find((d) => d.id === dayId);
  if (!target) return;
  state.phaseFilter = 'all';
  const chunks = buildDayChunks('all');
  const found = chunks.find((c) => c.days.some((d) => d.id === dayId));
  openChunkView(found ? found.key : '0', true);
  window.requestAnimationFrame(() => {
    const el = $('day-' + dayId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('highlight');
      window.setTimeout(() => el.classList.remove('highlight'), 1800);
    }
  });
}
function resolveNextSequentialDay() {
  const days = (state.checklist && state.checklist.days) || [];
  if (!days.length) return { target: null, lastDay: null };
  const lastId = state.progress.last_day_id;
  const lastIdx = lastId ? days.findIndex((d) => d.id === lastId) : -1;
  if (lastIdx >= 0) {
    const lastDay = days[lastIdx];
    if (!dayRecord(lastDay.id).done) {
      return { target: lastDay, lastDay, mode: 'continue' };
    }
    const nextAfter = days.slice(lastIdx + 1).find((d) => !dayRecord(d.id).done);
    if (nextAfter) {
      return { target: nextAfter, lastDay, mode: 'next' };
    }
  }
  const firstTodo = days.find((d) => !dayRecord(d.id).done) || null;
  return { target: firstTodo, lastDay: lastIdx >= 0 ? days[lastIdx] : null, mode: 'todo' };
}
function chunkKeyForDay(dayId) {
  const chunks = buildDayChunks('all');
  const found = chunks.find((c) => c.days.some((d) => d.id === dayId));
  return found ? found.key : '0';
}
function syncCap100Recent() {
  const info = resolveNextSequentialDay();
  if (!info.target) return;
  const ck = chunkKeyForDay(info.target.id);
  const label = (info.mode === 'next' && info.lastDay)
    ? `國中100D · 接著做 ${info.target.id}`
    : `國中100D · 繼續 ${info.target.id}`;
  const sub = (info.mode === 'next' && info.lastDay)
    ? `上次完成 ${info.lastDay.id} → 直接跳到 ${info.target.id}`
    : (info.target.focus_title || '一鍵回到上次檢核區間');
  recordRecentTarget({
    kind: 'cap100',
    label,
    sub,
    href: `cap_100days.html#chunk-${ck}`,
    day_id: info.target.id,
  });
}
function markLastDay(dayId) {
  if (!dayId) return;
  state.progress.last_day_id = dayId;
  saveProgress();
  if (state.checklist) syncCap100Recent();
}
function renderProgressSummary() {
  const days = state.checklist.days;
  const done = days.filter((d) => dayRecord(d.id).done === true).length;
  $('progressText').textContent = `已完成 ${done} / ${days.length} 天`;
  $('progressFill').style.width = `${(done / days.length) * 100}%`;
  const nextBtn = $('btnJumpNextTodo');
  if (nextBtn) {
    const info = resolveNextSequentialDay();
    if (!info.target) {
      nextBtn.textContent = '🎉 100 天全部完成！';
      nextBtn.disabled = true;
    } else if (info.mode === 'next' && info.lastDay) {
      nextBtn.textContent = `▶ 接著做 ${info.target.id}（上次完成 ${info.lastDay.id}）`;
      nextBtn.disabled = false;
    } else if (info.mode === 'continue') {
      nextBtn.textContent = `▶ 繼續 ${info.target.id}（上次停留）`;
      nextBtn.disabled = false;
    } else {
      nextBtn.textContent = `📍 繼續下一個未完成（${info.target.id}）`;
      nextBtn.disabled = false;
    }
    nextBtn.dataset.targetDay = info.target ? info.target.id : '';
  }
}
function renderDays() {
  const byCode = new Map(allChapters().map((c) => [c.code, c]));
  const chunks = buildDayChunks('all');
  if (!chunks.some((c) => c.key === state.chunkFilter)) {
    state.chunkFilter = chunks.length ? chunks[0].key : '0';
  }
  renderChunkFilters(chunks);
  renderProgressSummary();
  syncChunkFocusMode();
  if (state.checklistView !== 'chunk') {
    $('daysList').innerHTML = '';
    return;
  }
  const activeChunk = chunks.find((c) => c.key === state.chunkFilter) || chunks[0];
  const list = activeChunk ? activeChunk.days : [];
  const doneInList = list.filter((d) => dayRecord(d.id).done === true).length;
  const focusTitle = $('chunkFocusTitle');
  const focusSub = $('chunkFocusSub');
  if (focusTitle && activeChunk) focusTitle.textContent = activeChunk.label;
  if (focusSub) focusSub.textContent = `已完成 ${doneInList} / ${list.length} 天`;
  $('daysList').innerHTML = list.map((d) => {
    const rec = dayRecord(d.id);
    const chips = d.suggested_codes.map((code) => {
      const ch = byCode.get(code);
      const label = `${esc(code)}${ch ? ' ' + esc(ch.title) : ''}`;
      if (REVIEW_READY.has(code)) {
        const href = `cap_review_preview.html?unit=${encodeURIComponent(code)}&from=${encodeURIComponent(d.id)}`;
        return `<a class="code-chip has-review" href="${href}" title="打開 ${esc(code)} 30 分鐘複習卡">📖 ${label}</a>`;
      }
      return `<span class="code-chip">${label}</span>`;
    }).join('');
    const reviewCode = d.suggested_codes.find((c) => REVIEW_READY.has(c));
    const reviewBtn = reviewCode
      ? `<a class="btn-day-review" href="cap_review_preview.html?unit=${encodeURIComponent(reviewCode)}&from=${encodeURIComponent(d.id)}" title="先看 ${esc(reviewCode)} 30 分鐘複習卡">📖 複習卡 ${esc(reviewCode)}</a>`
      : '';
    const tasks = d.tasks.map((t) => `<li>${esc(t)}</li>`).join('');
    const err = rec.errors;
    const sess = state.progress.sessions && state.progress.sessions[d.id];
    const sessTotal = (sess && sess.total > 0) ? sess.total : 10;
    const sessChecked = sess ? Object.keys(sess.checked || {}).filter((k) => sess.checked[k] === true).length : 0;
    const sessOk = sess ? Object.values(sess.results || {}).filter((v) => v === 'correct').length : 0;
    const progressPill = sessChecked > 0
      ? `<span class="pill progress">已答 ${sessChecked}/${sessTotal} · 對 ${sessOk}</span>`
      : '';
    const startBtnLabel = (sessChecked > 0 && !rec.done)
      ? `📝 繼續練題 (${sessChecked}/${sessTotal}) →`
      : '📝 開始練題 →';
    return `<article class="day-card${rec.done ? ' done' : ''}" data-card="${esc(d.id)}" id="day-${esc(d.id)}">
      <div class="day-head">
        <span class="day-id">${esc(d.id)}</span>
        <span class="pill ${esc(d.phase)}">階段 ${esc(d.phase)}</span>
        <span class="pill">${esc(d.week_label)}</span>
        ${progressPill}
        ${reviewBtn}
        ${READY_DAYS[d.id]
          ? `<button class="btn-day-start" type="button" data-start-day="${esc(d.id)}">${startBtnLabel}</button>`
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
  $('daysList').addEventListener('click', async (ev) => {
    const reviewLink = ev.target.closest('a[href*="cap_review_preview.html"]');
    if (reviewLink) {
      const m = reviewLink.getAttribute('href').match(/unit=([^&]+)/);
      const code = m ? decodeURIComponent(m[1]) : '';
      if (code) {
        recordRecentTarget({
          kind: 'junior_unit',
          label: `複習卡 · ${code}`,
          sub: '一鍵回到上次觀看的國中章節複習卡',
          href: reviewLink.getAttribute('href'),
          unit_code: code,
        });
      }
      return;
    }
    const btn = ev.target.closest('[data-start-day]');
    if (!btn) return;
    const dayId = btn.dataset.startDay;
    if (!READY_DAYS[dayId]) return;
    markLastDay(dayId);
    try {
      await selectPracticeDay(dayId);
    } catch (err) {
      const box = $('loadError');
      box.hidden = false;
      box.textContent = `${dayId} 題包載入失敗：${err.message}`;
      console.error('[cap100]', err);
    }
  });
  const phaseBox = $('phaseFilters');
  if (phaseBox) {
    phaseBox.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.phase-btn');
      if (!btn) return;
      state.phaseFilter = btn.dataset.phase;
      state.chunkFilter = '0';
      document.querySelectorAll('.phase-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderDays();
    });
  }
  const chunkBox = $('chunkFilters');
  if (chunkBox) {
    chunkBox.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.chunk-pick-btn');
      if (!btn) return;
      openChunkView(btn.dataset.chunk, true);
    });
  }
  const backChunks = $('btnBackChunks');
  if (backChunks) {
    backChunks.addEventListener('click', () => {
      goJuniorHome();
    });
  }
  const jumpSel = $('dayJumpSelect');
  if (jumpSel) {
    jumpSel.addEventListener('change', () => {
      if (jumpSel.value) jumpToDay(jumpSel.value);
    });
  }
  const jumpTodo = $('btnJumpNextTodo');
  if (jumpTodo) {
    jumpTodo.addEventListener('click', () => {
      const targetId = jumpTodo.dataset.targetDay;
      const info = resolveNextSequentialDay();
      const id = targetId || (info.target && info.target.id);
      if (id) jumpToDay(id);
    });
  }
  $('daysList').addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.matches('input[data-check]')) {
      const dayId = el.dataset.check;
      const rec = dayRecord(dayId);
      rec.done = el.checked;
      markLastDay(dayId);
      renderDays();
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
const REVIEW_READY = new Set(['G7-01', 'G7-02', 'G7-03', 'G7-04', 'G7-05', 'G7-06']);
function renderCurriculum() {
  $('curriculumList').innerHTML = state.curriculum.grades.map((g) => `
    <div class="grade-block" id="grade-${esc('G' + g.grade)}">
      <h3>${esc(g.name)}（${g.chapters.length} 大章）</h3>
      <div class="chapter-grid">
        ${g.chapters.map((c) => {
          const ready = REVIEW_READY.has(c.code);
          const statusHtml = ready
            ? `<a class="chapter-status" href="cap_review_preview.html?unit=${encodeURIComponent(c.code)}" style="background:var(--coral-deep);color:#fff;border-color:transparent;display:inline-block;text-decoration:none;">📖 30 分鐘複習卡 →</a>`
            : `<span class="chapter-status">建置中・預留</span>`;
          return `
          <article class="chapter-card">
            <div class="chapter-top">
              <span class="chapter-code">${esc(c.code)}</span>
              <span class="badge-priority ${esc(c.cap_priority)}">${esc(PRIORITY_LABEL[c.cap_priority] || c.cap_priority)}</span>
            </div>
            <h4>${esc(c.title)}</h4>
            <div class="chapter-topics">${c.topics.map((t) => esc(t)).join(' · ')}</div>
            ${statusHtml}
          </article>`;
        }).join('')}
      </div>
    </div>`).join('');
}

/* ---------- 今日練題（Schema 2.0：6 大題型 × 四合一解析 × 錯題分類） ---------- */
async function loadDaySet(dayId) {
  const url = READY_DAYS[dayId];
  if (!url) throw new Error(`未註冊的日期題包：${dayId}`);
  if (state.readySets.has(dayId)) return state.readySets.get(dayId);
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${dayId} HTTP ${res.status}`);
  const set = await res.json();
  if (!set || !Array.isArray(set.questions) || !set.questions.length) {
    throw new Error(`${dayId} 題包格式不正確`);
  }
  state.readySets.set(dayId, set);
  return set;
}
async function selectPracticeDay(dayId) {
  const set = await loadDaySet(dayId);
  state.activeDay = dayId;
  initPracticeState(set);
  updatePracticeHeader();
  renderReadyDaySwitcher();
  renderPractice();
  activateTab('practice');
  if (window.location.hash.toLowerCase() !== '#practice') window.location.hash = 'practice';
  const tabs = document.querySelector('.tabs');
  if (tabs) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function updatePracticeHeader() {
  const label = $('practiceDayLabel');
  if (label) label.textContent = state.activeDay;
  const note = $('practiceSourceNote');
  if (note && state.practiceSet) note.textContent = state.practiceSet.source || '';
}
function renderReadyDaySwitcher() {
  const box = $('readyDaySwitcher');
  if (!box) return;
  box.innerHTML = '<span class="day-switcher-label">已上線題包：</span>' +
    Object.keys(READY_DAYS).map((id) =>
      `<button class="day-switch-btn${id === state.activeDay ? ' active' : ''}" type="button" data-switch-day="${esc(id)}">${esc(id)}</button>`
    ).join('');
}
function persistPracticeSession() {
  const p = state.practice;
  if (!p || p.wrongOnly || !state.activeDay) return;
  if (!state.progress.sessions || typeof state.progress.sessions !== 'object') {
    state.progress.sessions = {};
  }
  state.progress.sessions[state.activeDay] = {
    index: p.index,
    answers: p.answers,
    checked: p.checked,
    results: p.results,
    total: p.queue.length,
  };
  saveProgress();
}
function initPracticeState(set, options) {
  const fresh = Boolean(options && options.fresh);
  state.practiceSet = set;
  const dayId = (set && set.day_id) || state.activeDay;
  if (!state.progress.sessions || typeof state.progress.sessions !== 'object') {
    state.progress.sessions = {};
  }
  if (fresh) {
    delete state.progress.sessions[dayId];
    saveProgress();
  }
  const saved = (!fresh && state.progress.sessions[dayId]) ? state.progress.sessions[dayId] : null;
  const queue = set.questions.slice();
  const maxIdx = Math.max(0, queue.length - 1);
  state.practice = {
    queue,
    index: saved ? Math.max(0, Math.min(maxIdx, parseInt(saved.index, 10) || 0)) : 0,
    answers: (saved && saved.answers && typeof saved.answers === 'object') ? Object.assign({}, saved.answers) : {},
    checked: (saved && saved.checked && typeof saved.checked === 'object') ? Object.assign({}, saved.checked) : {},
    results: (saved && saved.results && typeof saved.results === 'object') ? Object.assign({}, saved.results) : {},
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
function qType(q) { return (q && q.question_type) || 'mcq'; }
function safeSvgMarkup(svg) {
  return String(svg || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:https?:)?\/\/[^\s"'<>]+/gi, '');
}
function svgFigureHtml(markup) {
  return markup ? `<div class="svg-figure" aria-label="題目附圖">${safeSvgMarkup(markup)}</div>` : '';
}
function normalizeAnswer(s) {
  return String(s == null ? '' : s)
    .trim()
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[\u3000\s]+/g, '')
    .replace(/[−–—﹣﹘]/g, '-')
    .toLowerCase();
}
function numericValue(s) {
  const t = normalizeAnswer(s);
  if (/^[+-]?\d+(\.\d+)?$/.test(t)) return Number(t);
  if (/^[+-]?\d+\/\d+$/.test(t)) {
    const [a, b] = t.split('/');
    return Number(b) === 0 ? null : Number(a) / Number(b);
  }
  const mixed = t.match(/^([+-]?\d+)又(\d+)\/(\d+)$/);
  if (mixed) {
    const den = Number(mixed[3]);
    return den === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / den;
  }
  return null;
}
function answerMatches(user, accepted) {
  const a = normalizeAnswer(user);
  const b = normalizeAnswer(accepted);
  if (!a || !b) return false;
  if (a === b) return true;
  const na = numericValue(a);
  const nb = numericValue(b);
  return na !== null && nb !== null && Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) < 1e-9;
}
function subHasAnswer(qType, ans) {
  return qType === 'fill' ? (typeof ans === 'string' && ans.trim() !== '') : Number.isInteger(ans);
}
function subIsCorrect(sq, ans) {
  if (qType(sq) === 'fill') {
    return Array.isArray(sq.accepted_answers) && sq.accepted_answers.some((a) => answerMatches(ans, a));
  }
  return ans === sq.answer_index;
}
function hasAnswer(q) {
  const v = state.practice.answers[q.id];
  switch (qType(q)) {
    case 'mcq':
    case 'visual_mcq':
    case 'error_spot': return Number.isInteger(v);
    case 'fill': return typeof v === 'string' && v.trim() !== '';
    case 'non_choice': return !!(v && Number.isInteger(v.selfScore));
    case 'group': return !!(v && Array.isArray(q.sub_questions)
      && q.sub_questions.every((sq) => subHasAnswer(qType(sq), v[sq.id])));
    default: return v !== undefined;
  }
}
function judgeQuestion(q, ans) {
  switch (qType(q)) {
    case 'mcq':
    case 'visual_mcq': return ans === q.answer_index ? 'correct' : 'wrong';
    case 'fill': return (Array.isArray(q.accepted_answers)
      && q.accepted_answers.some((a) => answerMatches(ans, a))) ? 'correct' : 'wrong';
    case 'error_spot': return ans === q.wrong_step_index ? 'correct' : 'wrong';
    case 'non_choice': return ans && ans.selfScore >= 2 ? 'correct' : 'wrong';
    case 'group': return (Array.isArray(q.sub_questions)
      && q.sub_questions.every((sq) => subIsCorrect(sq, ans && ans[sq.id]))) ? 'correct' : 'wrong';
    default: return 'wrong';
  }
}
function correctAnswerText(q, ans) {
  switch (qType(q)) {
    case 'mcq':
    case 'visual_mcq': return `${OPTION_LETTERS[q.answer_index]}. ${q.options[q.answer_index]}`;
    case 'fill': return (q.accepted_answers || []).join(' 或 ');
    case 'error_spot': return `第 ${q.wrong_step_index + 1} 步`;
    case 'non_choice': return `自評 ${ans && ans.selfScore} / 3 分（請對照下方 0／1／2／3 分評分規準）`;
    case 'group': return (q.sub_questions || []).map((sq, i) =>
      `小題 ${i + 1}：${qType(sq) === 'fill'
        ? (sq.accepted_answers || []).join(' 或 ')
        : `${OPTION_LETTERS[sq.answer_index]}. ${sq.options[sq.answer_index]}`}`).join('｜');
    default: return '';
  }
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
  const dayRec = dayRecord(state.activeDay);
  dayRec.errors = {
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
  const day = state.activeDay;
  const done = dayRecord(day).done === true;
  return `<div class="summary-card" id="practiceSummary">
    <h3>🎉 ${p.wrongOnly ? '變形重練小結' : `${day} 練題小結`}</h3>
    <div class="summary-score">答對 ${correct} / ${p.queue.length}</div>
    ${secLines}
    ${originLine}
    <div class="summary-actions">
      <button class="btn-ctrl primary" type="button" data-act="retry-wrong"${wrongIds.size ? '' : ' disabled'}>🔁 錯題變形重練${wrongIds.size ? `（${wrongIds.size} 題）` : ''}</button>
      <button class="btn-ctrl" type="button" data-act="checkin"${done ? ' disabled' : ''}>${done ? `✅ ${day} 已打卡` : `✅ 完成 ${day} 打卡`}</button>
      ${p.wrongOnly ? `<button class="btn-ctrl" type="button" data-act="reset-practice">↩ 返回 ${day} 原題</button>` : ''}
    </div>
  </div>`;
}
function optionsHtml(options, selected, isChecked, answerIndex, btnAttr, extraAttr) {
  return `<div class="opt-list" role="group" aria-label="選項">${(options || []).map((opt, i) => {
    const cls = ['opt-btn'];
    if (selected === i) cls.push('selected');
    if (isChecked && i === answerIndex) cls.push('correct');
    else if (isChecked && selected === i) cls.push('incorrect');
    return `<button class="${cls.join(' ')}" type="button" ${btnAttr}="${i}"${extraAttr || ''}>
      <span class="opt-letter">${OPTION_LETTERS[i]}</span><span>${esc(opt)}</span>
    </button>`;
  }).join('')}</div>`;
}
function fillInputHtml(hint, value, isChecked, attr) {
  return `<div class="fill-area">
    <label class="input-label">${esc(hint || '請輸入答案')}</label>
    <input class="answer-input" type="text" autocomplete="off" placeholder="${esc(hint || '輸入答案')}" ${attr} value="${esc(value || '')}"${isChecked ? ' disabled' : ''}>
  </div>`;
}
function renderQuestionInput(q, selected, isChecked, ans) {
  switch (qType(q)) {
    case 'mcq':
      return optionsHtml(q.options, selected, isChecked, q.answer_index, 'data-opt');
    case 'visual_mcq':
      return svgFigureHtml(q.svg_markup)
        + optionsHtml(q.options, selected, isChecked, q.answer_index, 'data-opt');
    case 'fill':
      return fillInputHtml(q.answer_hint, selected, isChecked, 'data-fill');
    case 'error_spot':
      return `<p class="input-label">請點選「從哪一步開始出錯」：</p>
        <div class="step-list" role="group" aria-label="錯題步驟">${(q.shown_steps || []).map((s, i) => {
          const cls = ['step-btn'];
          if (selected === i) cls.push('selected');
          if (isChecked && i === q.wrong_step_index) cls.push('correct');
          else if (isChecked && selected === i) cls.push('incorrect');
          return `<button class="${cls.join(' ')}" type="button" data-step="${i}">
            <span class="step-no">第 ${i + 1} 步</span><span>${esc(s)}</span>
          </button>`;
        }).join('')}</div>`;
    case 'non_choice':
      return svgFigureHtml(q.svg_markup)
        + `<div class="sub-prompt-box"><b>✍️ 步驟引導：</b><ol>${(q.sub_prompts || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
        <div class="fill-area">
          <label class="input-label">寫下你的計算過程與最終答案（供自我核對）</label>
          <textarea class="answer-input" rows="3" placeholder="在此寫出配方、因式分解與答案…" data-nonchoice-text${isChecked ? ' disabled' : ''}>${esc(ans && ans.text ? ans.text : '')}</textarea>
        </div>
        <div class="rubric-box">
          <div class="input-label">📊 對照心測中心 0／1／2／3 分評分規準自評（勾選一項後即可檢查並計入進度）：</div>
          ${(q.rubric || []).map((r) => `<button class="rubric-btn${ans && ans.selfScore === r.score ? ' selected' : ''}" type="button" data-rubric="${r.score}">
            <span class="rubric-score">${r.score} 分</span><span>${esc(r.desc)}</span>
          </button>`).join('')}
        </div>`;
    case 'group':
      return svgFigureHtml(q.svg_markup)
        + `<div class="sub-q-list">${(q.sub_questions || []).map((sq, si) => {
          const sv = ans && ans[sq.id] !== undefined ? ans[sq.id] : undefined;
          const subOk = isChecked && subIsCorrect(sq, sv);
          const subAnsText = qType(sq) === 'fill'
            ? (sq.accepted_answers || []).join(' 或 ')
            : `${OPTION_LETTERS[sq.answer_index]}. ${sq.options[sq.answer_index]}`;
          const inputPart = qType(sq) === 'fill'
            ? fillInputHtml(sq.answer_hint || '請輸入最簡分數', sv, isChecked, `data-sub-fill="${esc(sq.id)}"`)
            : optionsHtml(sq.options, sv, isChecked, sq.answer_index, 'data-sub-opt', ` data-sub-id="${esc(sq.id)}"`);
          return `<div class="sub-q-card">
            <div class="sub-q-title">小題 ${si + 1} · ${esc(TYPE_LABELS[qType(sq)] || qType(sq))}</div>
            <div class="q-stem">${esc(sq.stem)}</div>
            ${inputPart}
            ${isChecked ? `<div class="sub-verdict ${subOk ? 'ok' : 'bad'}">${subOk ? '✅ 小題答對' : `❌ 小題答錯　正解：${esc(subAnsText)}`}</div>` : ''}
          </div>`;
        }).join('')}</div>`;
    default:
      return '';
  }
}
function renderFeedbackHtml(q, selected, isChecked, ok) {
  if (!isChecked) return '';
  const type = qType(q);
  const verdictPrefix = type === 'non_choice'
    ? (ok ? '✅ 已達通過標準' : '❌ 請對照評分規準再訂正')
    : (ok ? '✅ 答對了！' : '❌ 答錯了');
  let html = `<div class="verdict ${ok ? 'ok' : 'bad'}">${verdictPrefix}　正確答案：${esc(correctAnswerText(q, selected))}</div>
    <div class="feedback-card">
      <div class="sol-block"><h4>✅ 標準詳解</h4><ol>${(q.solution_steps || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
  if (type === 'error_spot' && q.fix_explanation) {
    html += `<div class="sol-block"><h4>🔧 錯誤成因與修正</h4><div>${esc(q.fix_explanation)}</div></div>`;
  }
  html += `<div class="sol-block"><h4>⚡ 速解破題</h4><div>${esc(q.tactic_fast)}</div></div>
      <div class="sol-block"><h4>🔍 驗算防呆</h4><div>${esc(q.verify_check)}</div></div>
      <div class="sol-block"><h4>⚠ 常見陷阱</h4><div>${esc(q.common_trap)}</div></div>
    </div>`;
  return html;
}
function renderPractice() {
  const p = state.practice;
  if (!p || !p.queue.length) return;
  const q = currentQuestion();
  const no = questionNumber(q);
  const type = qType(q);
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
    ? `<div class="clue-box"><ul>${(q.clues || []).map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`
    : '';

  let feedbackHtml = '';
  if (isChecked) {
    feedbackHtml += renderFeedbackHtml(q, selected, isChecked, ok);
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
      <span class="q-section">${esc(q.section_label || state.activeDay + ' 練題')}</span>
      <span class="q-type-tag">${esc(TYPE_LABELS[type] || type)}</span>
      ${originBadgeHtml(q)}
      <span class="q-meta">${esc(q.unit_code)} · 第 ${no} / ${state.practiceSet.questions.length} 題${p.wrongOnly ? `（重練 ${p.index + 1}/${p.queue.length}）` : ''}</span>
    </div>
    <div class="q-stem">${esc(q.stem)}</div>
    <button class="clue-toggle" type="button" data-act="clue">${p.clueOpen ? '🔎 關鍵圈選提示 ▲ 收合' : '🔎 關鍵圈選提示 ▼ 展開'}</button>
    ${clueHtml}
    ${renderQuestionInput(q, selected, isChecked, selected)}
    <div class="practice-controls">
      <button class="btn-ctrl" type="button" data-act="prev"${p.index === 0 ? ' disabled' : ''}>← 上一題</button>
      <button class="btn-ctrl primary" type="button" data-act="check"${!hasAnswer(q) || isChecked ? ' disabled' : ''}>${isChecked ? '✔ 已檢查' : '✔ 檢查答案'}</button>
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

function setQuestionAnswer(q, value) {
  const p = state.practice;
  delete p.checked[q.id];
  delete p.results[q.id];
  p.answers[q.id] = value;
  p.showTagPicker = false;
  persistPracticeSession();
}
function initPractice() {
  const body = $('practiceBody');
  body.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button');
    const p = state.practice;
    if (!btn || !p) return;
    const q = currentQuestion();
    if (!q) return;

    if (btn.dataset.dot !== undefined) {
      p.index = Number(btn.dataset.dot);
      p.clueOpen = false;
      p.showTagPicker = false;
      persistPracticeSession();
      renderPractice();
      return;
    }
    if (btn.dataset.opt !== undefined || btn.dataset.step !== undefined) {
      const val = Number(btn.dataset.opt !== undefined ? btn.dataset.opt : btn.dataset.step);
      if (p.checked[q.id] && p.answers[q.id] === val) return;
      setQuestionAnswer(q, val);
      renderPractice();
      return;
    }
    if (btn.dataset.subOpt !== undefined) {
      const subId = btn.dataset.subId;
      const val = Number(btn.dataset.subOpt);
      const cur = (p.answers[q.id] && typeof p.answers[q.id] === 'object') ? p.answers[q.id] : {};
      if (p.checked[q.id] && cur[subId] === val) return;
      delete p.checked[q.id];
      delete p.results[q.id];
      cur[subId] = val;
      setQuestionAnswer(q, cur);
      renderPractice();
      return;
    }
    if (btn.dataset.rubric !== undefined) {
      const cur = (p.answers[q.id] && typeof p.answers[q.id] === 'object') ? p.answers[q.id] : { text: '' };
      if (p.checked[q.id] && cur.selfScore === Number(btn.dataset.rubric)) return;
      delete p.checked[q.id];
      delete p.results[q.id];
      cur.selfScore = Number(btn.dataset.rubric);
      setQuestionAnswer(q, cur);
      renderPractice();
      return;
    }
    switch (btn.dataset.act) {
      case 'clue':
        p.clueOpen = !p.clueOpen;
        renderPractice();
        break;
      case 'prev':
        if (p.index > 0) { p.index--; p.clueOpen = false; p.showTagPicker = false; persistPracticeSession(); renderPractice(); }
        break;
      case 'next':
        if (p.index < p.queue.length - 1) { p.index++; p.clueOpen = false; p.showTagPicker = false; persistPracticeSession(); renderPractice(); }
        break;
      case 'check': {
        if (!hasAnswer(q)) return;
        p.checked[q.id] = true;
        p.results[q.id] = judgeQuestion(q, p.answers[q.id]);
        p.showTagPicker = false;
        persistPracticeSession();
        renderDays();
        renderPractice();
        break;
      }
      case 'tag-toggle':
        p.showTagPicker = true;
        renderPractice();
        break;
      case 'tag': {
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
        initPracticeState(state.practiceSet, { fresh: true });
        renderDays();
        renderPractice();
        break;
      case 'checkin':
        dayRecord(state.activeDay).done = true;
        markLastDay(state.activeDay);
        renderDays();
        renderPractice();
        break;
      default:
        break;
    }
  });
  body.addEventListener('input', (ev) => {
    const el = ev.target;
    const p = state.practice;
    if (!p) return;
    const q = currentQuestion();
    if (!q || p.checked[q.id]) return;
    if (el.matches('input[data-fill]')) {
      setQuestionAnswer(q, el.value);
    } else if (el.matches('textarea[data-nonchoice-text]')) {
      const cur = (p.answers[q.id] && typeof p.answers[q.id] === 'object') ? p.answers[q.id] : { selfScore: undefined };
      cur.text = el.value;
      p.answers[q.id] = cur;
      persistPracticeSession();
    } else if (el.matches('input[data-sub-fill]')) {
      const cur = (p.answers[q.id] && typeof p.answers[q.id] === 'object') ? p.answers[q.id] : {};
      cur[el.dataset.subFill] = el.value;
      p.answers[q.id] = cur;
    } else {
      return;
    }
    const checkBtn = body.querySelector('button[data-act="check"]');
    if (checkBtn) checkBtn.disabled = !hasAnswer(q);
  });
  const switcher = $('readyDaySwitcher');
  if (switcher) {
    switcher.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('[data-switch-day]');
      if (!btn || btn.dataset.switchDay === state.activeDay) return;
      try {
        await selectPracticeDay(btn.dataset.switchDay);
      } catch (err) {
        const box = $('loadError');
        box.hidden = false;
        box.textContent = `${btn.dataset.switchDay} 題包載入失敗：${err.message}`;
        console.error('[cap100]', err);
      }
    });
  }
  renderReadyDaySwitcher();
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
      fetch('../data/cap_100days/sets/d100.json', { cache: 'no-store' }),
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
    state.readySets.set('D-100', sampleSet);
    state.activeDay = 'D-100';
    initPracticeState(sampleSet);
    updatePracticeHeader();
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
  const curBox = $('curriculumList');
  if (curBox) {
    curBox.addEventListener('click', (ev) => {
      const a = ev.target.closest('a[href*="cap_review_preview.html"]');
      if (!a) return;
      const m = a.getAttribute('href').match(/unit=([^&]+)/);
      const code = m ? decodeURIComponent(m[1]) : '';
      if (code) {
        recordRecentTarget({
          kind: 'junior_unit',
          label: `複習卡 · ${code}`,
          sub: '一鍵回到上次觀看的國中章節複習卡',
          href: a.getAttribute('href'),
          unit_code: code,
        });
      }
    });
  }
  initChecklist();
  renderDays();
  renderTactics();
  renderCurriculum();
  initPractice();
  handleHash();
}
boot();
