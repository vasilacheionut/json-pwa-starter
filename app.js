const STORAGE_KEY_DRAWS = 'ej_draws_cache_v13';
const STORAGE_KEY_ZOOM = 'ej_zoom_v13';
const STORAGE_KEY_THEME = 'ej_theme_v13';
const STORAGE_KEY_FILTERS = 'ej_filters_state_v13';
const STORAGE_KEY_GENERATOR = 'ej_generator_state_v13';

let allDraws = [];
let filteredDraws = [];
let lastGeneratedCombos = [];
let filtersRestored = false;
let generatorRestored = false;

const FILTER_RULE_IDS = [
  { key: 'culori', opId: 'f-culori-op', valId: 'f-culori-val' },
  { key: 'p', opId: 'f-p-op', valId: 'f-p-val' },
  { key: 'i', opId: 'f-i-op', valId: 'f-i-val' },
  { key: 'pp', opId: 'f-pp-op', valId: 'f-pp-val' },
  { key: 'pi', opId: 'f-pi-op', valId: 'f-pi-val' },
  { key: 'ip', opId: 'f-ip-op', valId: 'f-ip-val' },
  { key: 'ii', opId: 'f-ii-op', valId: 'f-ii-val' },
  { key: 'l1', opId: 'f-l1-op', valId: 'f-l1-val' },
  { key: 'l2', opId: 'f-l2-op', valId: 'f-l2-val' },
  { key: 'l3', opId: 'f-l3-op', valId: 'f-l3-val' }
];

document.addEventListener('DOMContentLoaded', () => {
  syncFixedBarsOffset();
  window.addEventListener('resize', syncFixedBarsOffset);
  initUIControls();
  initFilterModal();
  initGeneratorControls();
  initTabs();
  renderNumbers50Panel([]);
  renderParityLegend();
  renderDigitDistanceGroups();
  loadDraws();
});

function syncFixedBarsOffset() {
  const topStack = document.getElementById('fixed-top-stack');
  const stickyBar = document.getElementById('extrageri-sticky-bar');

  if (topStack) {
    const topH = Math.ceil(topStack.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--top-stack-height', `${topH}px`);
  }

  if (stickyBar && stickyBar.classList.contains('is-visible')) {
    const barH = Math.ceil(stickyBar.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--filter-bar-height', `${barH}px`);
  } else {
    document.documentElement.style.setProperty('--filter-bar-height', '0px');
  }
}

function initUIControls() {
  const btnZoom = document.getElementById('btn-zoom');
  const btnTheme = document.getElementById('btn-theme');

  const zoomOn = localStorage.getItem(STORAGE_KEY_ZOOM) === 'on';
  applyZoom(zoomOn);

  btnZoom.addEventListener('click', () => {
    const nextState = !document.body.classList.contains('zoom-on');
    localStorage.setItem(STORAGE_KEY_ZOOM, nextState ? 'on' : 'off');
    applyZoom(nextState);
  });

  const savedTheme = localStorage.getItem(STORAGE_KEY_THEME) || 'dark';
  applyTheme(savedTheme);

  btnTheme.addEventListener('click', () => {
    const nextTheme = document.body.classList.contains('theme-light') ? 'dark' : 'light';
    localStorage.setItem(STORAGE_KEY_THEME, nextTheme);
    applyTheme(nextTheme);
  });

  document.getElementById('year-filter').addEventListener('change', () => {
    saveFiltersState();
    applyFilters();
  });

  document.getElementById('number-filter').addEventListener('input', () => {
    saveFiltersState();
    applyFilters();
  });

  document.getElementById('btn-reset-filter').addEventListener('click', resetAllFilters);

  document.getElementById('btn-reload-json').addEventListener('click', () => loadDraws(true));
  document.getElementById('btn-export-json').addEventListener('click', exportJsonFile);
  document.getElementById('json-file-input').addEventListener('change', importJsonFile);
}

function initGeneratorControls() {
  const ids = ['gen-count', 'gen-pi-rule', 'gen-half-rule', 'gen-colors-rule', 'gen-pool-input'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', saveGeneratorState);
      if (el.tagName === 'INPUT') {
        el.addEventListener('input', saveGeneratorState);
      }
    }
  });

  document.getElementById('btn-generate').addEventListener('click', () => {
    saveGeneratorState();
    runGenerator();
  });

  document.getElementById('btn-copy-generated').addEventListener('click', copyGeneratedCombos);
}

function saveGeneratorState() {
  const state = {
    count: document.getElementById('gen-count').value,
    piRule: document.getElementById('gen-pi-rule').value,
    halfRule: document.getElementById('gen-half-rule').value,
    colorsRule: document.getElementById('gen-colors-rule').value,
    pool: document.getElementById('gen-pool-input').value
  };
  try {
    localStorage.setItem(STORAGE_KEY_GENERATOR, JSON.stringify(state));
  } catch (err) {
    console.error('Nu s-a putut salva starea generatorului:', err);
  }
}

function restoreGeneratorStateOnce() {
  if (generatorRestored) return;
  generatorRestored = true;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_GENERATOR);
    if (!raw) return;
    const state = JSON.parse(raw);
    if (!state || typeof state !== 'object') return;

    if (state.count) document.getElementById('gen-count').value = state.count;
    if (state.piRule) document.getElementById('gen-pi-rule').value = state.piRule;
    if (state.halfRule) document.getElementById('gen-half-rule').value = state.halfRule;
    if (state.colorsRule) document.getElementById('gen-colors-rule').value = state.colorsRule;
    if (typeof state.pool === 'string') document.getElementById('gen-pool-input').value = state.pool;
  } catch (err) {
    console.error('Nu s-a putut restaura starea generatorului:', err);
  }
}

function saveFiltersState() {
  const year = document.getElementById('year-filter').value;
  const number = document.getElementById('number-filter').value;
  const modalRules = {};

  FILTER_RULE_IDS.forEach(rule => {
    const opEl = document.getElementById(rule.opId);
    const valEl = document.getElementById(rule.valId);
    modalRules[rule.key] = {
      op: opEl ? opEl.value : '>=',
      val: valEl ? valEl.value : ''
    };
  });

  const state = {
    year,
    number,
    modalRules
  };

  try {
    localStorage.setItem(STORAGE_KEY_FILTERS, JSON.stringify(state));
  } catch (err) {
    console.error('Nu s-a putut salva starea filtrelor:', err);
  }
}

function restoreFiltersStateOnce() {
  if (filtersRestored) return;
  filtersRestored = true;

  try {
    const raw = localStorage.getItem(STORAGE_KEY_FILTERS);
    if (!raw) return;

    const state = JSON.parse(raw);
    if (!state || typeof state !== 'object') return;

    const yearSelect = document.getElementById('year-filter');
    if (state.year && [...yearSelect.options].some(o => o.value === String(state.year))) {
      yearSelect.value = String(state.year);
    }

    const numInput = document.getElementById('number-filter');
    if (typeof state.number === 'string') {
      numInput.value = state.number;
    }

    if (state.modalRules && typeof state.modalRules === 'object') {
      FILTER_RULE_IDS.forEach(rule => {
        const savedRule = state.modalRules[rule.key];
        if (!savedRule) return;

        const opEl = document.getElementById(rule.opId);
        const valEl = document.getElementById(rule.valId);

        if (opEl && (savedRule.op === '>=' || savedRule.op === '<=')) {
          opEl.value = savedRule.op;
        }
        if (valEl && typeof savedRule.val === 'string') {
          valEl.value = savedRule.val;
        }
      });
    }

    updateFilterBadge();
  } catch (err) {
    console.error('Nu s-a putut restaura starea filtrelor:', err);
  }
}

function initFilterModal() {
  const modal = document.getElementById('filters-modal');
  const btnOpen = document.getElementById('btn-open-filters');
  const btnClose = document.getElementById('btn-close-filters');
  const btnApply = document.getElementById('btn-apply-modal-filters');
  const btnClear = document.getElementById('btn-clear-modal-filters');

  btnOpen.addEventListener('click', () => {
    modal.hidden = false;
  });

  btnClose.addEventListener('click', () => {
    modal.hidden = true;
  });

  modal.addEventListener('click', e => {
    if (e.target === modal) modal.hidden = true;
  });

  btnClear.addEventListener('click', () => {
    clearModalFilterInputs();
    updateFilterBadge();
    saveFiltersState();
    applyFilters();
  });

  btnApply.addEventListener('click', () => {
    updateFilterBadge();
    saveFiltersState();
    applyFilters();
    modal.hidden = true;
  });
}

function clearModalFilterInputs() {
  FILTER_RULE_IDS.forEach(rule => {
    const opEl = document.getElementById(rule.opId);
    const valEl = document.getElementById(rule.valId);
    if (opEl) opEl.value = '>=';
    if (valEl) valEl.value = '';
  });
}

function resetAllFilters() {
  document.getElementById('year-filter').value = 'all';
  document.getElementById('number-filter').value = '';
  clearModalFilterInputs();
  updateFilterBadge();
  localStorage.removeItem(STORAGE_KEY_FILTERS);
  applyFilters();
}

function getActiveAdvancedRules() {
  const rules = {};
  let activeCount = 0;

  FILTER_RULE_IDS.forEach(rule => {
    const op = document.getElementById(rule.opId).value;
    const raw = document.getElementById(rule.valId).value.trim();
    if (raw !== '') {
      const num = Number(raw);
      if (!Number.isNaN(num)) {
        rules[rule.key] = { op, val: num };
        activeCount++;
      }
    }
  });

  return { rules, activeCount };
}

function updateFilterBadge() {
  const { activeCount } = getActiveAdvancedRules();
  const btn = document.getElementById('btn-open-filters');
  if (!btn) return;

  if (activeCount > 0) {
    btn.textContent = `Filtre (${activeCount})`;
    btn.classList.add('has-filters');
  } else {
    btn.textContent = 'Filtre';
    btn.classList.remove('has-filters');
  }
}

function compareOp(actual, op, target) {
  return op === '<=' ? actual <= target : actual >= target;
}

function applyZoom(isOn) {
  const btnZoom = document.getElementById('btn-zoom');
  const metaViewport = document.getElementById('viewport-meta');

  document.body.classList.toggle('zoom-on', isOn);
  document.body.classList.toggle('zoom-off', !isOn);
  btnZoom.classList.toggle('active', isOn);
  btnZoom.textContent = isOn ? 'Zoom: ON' : 'Zoom: OFF';

  if (metaViewport) {
    if (isOn) {
      metaViewport.setAttribute(
        'content',
        'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes'
      );
    } else {
      metaViewport.setAttribute(
        'content',
        'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'
      );
      window.scrollTo({ top: window.scrollY, left: 0, behavior: 'instant' });
    }
  }
}

document.addEventListener(
  'touchstart',
  function (e) {
    if (!document.body.classList.contains('zoom-on') && e.touches.length > 1) {
      e.preventDefault();
    }
  },
  { passive: false }
);

document.addEventListener('gesturestart', function (e) {
  if (!document.body.classList.contains('zoom-on')) {
    e.preventDefault();
  }
});

function applyTheme(theme) {
  const btnTheme = document.getElementById('btn-theme');
  const isLight = theme === 'light';
  document.body.classList.toggle('theme-light', isLight);
  btnTheme.textContent = isLight ? 'Temă: Luminos' : 'Temă: Întunecat';
  requestAnimationFrame(syncFixedBarsOffset);
}

function initTabs() {
  const navButtons = document.querySelectorAll('.nav-btn');
  const views = document.querySelectorAll('.tab-view');
  const stickyBar = document.getElementById('extrageri-sticky-bar');

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      const isExtrageri = targetId === 'tab-extrageri';

      navButtons.forEach(b => b.classList.toggle('active', b === btn));
      views.forEach(v => v.classList.toggle('active', v.id === targetId));

      if (stickyBar) {
        stickyBar.classList.toggle('is-visible', isExtrageri);
      }
      document.body.classList.toggle('no-extrageri-bar', !isExtrageri);

      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(syncFixedBarsOffset);
    });
  });
}

async function loadDraws(forceNetwork = false) {
  const statusEl = document.getElementById('json-status');

  try {
    const response = await fetch('draws.json', forceNetwork ? { cache: 'reload' } : {});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const draws = Array.isArray(data.draws) ? data.draws : [];

    allDraws = draws;
    localStorage.setItem(STORAGE_KEY_DRAWS, JSON.stringify(draws));
    statusEl.textContent = `Sursă activă: draws.json (${draws.length} extrageri salvate offline în localStorage)`;
    onDataReady();
  } catch (err) {
    const raw = localStorage.getItem(STORAGE_KEY_DRAWS);
    if (raw) {
      allDraws = JSON.parse(raw);
      statusEl.textContent = `Mod offline: încărcat din localStorage (${allDraws.length} extrageri)`;
      onDataReady();
    } else {
      document.getElementById('summary-bar').textContent = 'Eroare la încărcarea draws.json.';
    }
  }
}

function onDataReady() {
  updateSummaryBar();
  populateYearFilter();
  restoreFiltersStateOnce();
  restoreGeneratorStateOnce();
  applyFilters();
  renderDemoCard();
  runGenerator();
  requestAnimationFrame(syncFixedBarsOffset);
}

function updateSummaryBar() {
  const summaryBar = document.getElementById('summary-bar');
  if (!allDraws.length) {
    summaryBar.textContent = 'Extrageri: 0';
    return;
  }
  const newest = allDraws[0].date;
  const oldest = allDraws[allDraws.length - 1].date;
  summaryBar.innerHTML = `Extrageri: ${allDraws.length} | <span class="interval-text">Interval: ${newest} → ${oldest}</span>`;
}

function populateYearFilter() {
  const select = document.getElementById('year-filter');
  const current = select.value;
  const years = [...new Set(allDraws.map(d => d.year))].sort((a, b) => b - a);
  select.innerHTML = '<option value="all">Toți anii</option>';
  years.forEach(y => {
    const opt = document.createElement('option');
    opt.value = String(y);
    opt.textContent = String(y);
    select.appendChild(opt);
  });
  if ([...select.options].some(o => o.value === current)) {
    select.value = current;
  }
}

function getDrawMetrics(draw) {
  const main = draw.mainNumbers;
  const infoList = main.map(analyzeNumber);

  const counts = { PP: 0, PI: 0, IP: 0, II: 0 };
  infoList.forEach(info => { counts[info.category]++; });

  const colorsCount = Object.values(counts).filter(c => c > 0).length;
  const pCount = main.filter(n => n % 2 === 0).length;
  const iCount = main.length - pCount;

  const line1 = infoList.map(info => info.digitDiff);
  const line2 = [];
  const line3 = [];
  for (let i = 0; i < 4; i++) {
    line2.push(Math.abs(main[i + 1] - main[i]));
    line3.push(Math.abs(infoList[i].c2 - infoList[i + 1].c1));
  }

  return {
    culori: colorsCount,
    p: pCount,
    i: iCount,
    pp: counts.PP,
    pi: counts.PI,
    ip: counts.IP,
    ii: counts.II,
    line1,
    line2,
    line3
  };
}

function matchesAdvancedRules(draw, rules) {
  const entries = Object.entries(rules);
  if (!entries.length) return true;

  const m = getDrawMetrics(draw);

  for (const [key, { op, val }] of entries) {
    if (key === 'l1') {
      if (!m.line1.some(v => compareOp(v, op, val))) return false;
    } else if (key === 'l2') {
      if (!m.line2.some(v => compareOp(v, op, val))) return false;
    } else if (key === 'l3') {
      if (!m.line3.some(v => compareOp(v, op, val))) return false;
    } else {
      if (!compareOp(m[key], op, val)) return false;
    }
  }

  return true;
}

function applyFilters() {
  const yearVal = document.getElementById('year-filter').value;
  const numVal = parseInt(document.getElementById('number-filter').value, 10);
  const { rules, activeCount } = getActiveAdvancedRules();

  filteredDraws = allDraws.filter(draw => {
    const matchYear = yearVal === 'all' || String(draw.year) === yearVal;
    const matchNum = Number.isNaN(numVal) || draw.mainNumbers.includes(numVal);
    const matchAdv = matchesAdvancedRules(draw, rules);
    return matchYear && matchNum && matchAdv;
  });

  const advSuffix = activeCount > 0 ? ` · ${activeCount} filtru avansat` : '';
  document.getElementById('filtered-info').textContent =
    `Afișate: ${filteredDraws.length} din ${allDraws.length} extrageri${advSuffix}`;
  document.getElementById('matrix-scope-label').textContent =
    yearVal === 'all' ? `Toate (${filteredDraws.length})` : `Anul ${yearVal} (${filteredDraws.length})`;

  renderDrawsList(filteredDraws.slice(0, 120));
  renderNumbers50Panel(filteredDraws);
  requestAnimationFrame(syncFixedBarsOffset);
}

function analyzeNumber(num) {
  const c1 = Math.floor(num / 10);
  const c2 = num % 10;
  const p1 = c1 % 2 === 0 ? 'P' : 'I';
  const p2 = c2 % 2 === 0 ? 'P' : 'I';
  return {
    c1,
    c2,
    category: `${p1}${p2}`,
    digitDiff: Math.abs(c1 - c2)
  };
}

function buildDrawCardHTML(draw) {
  const main = draw.mainNumbers;
  const euro = draw.euroNumbers;

  const mainInfo = main.map(analyzeNumber);
  const euroInfo = euro.map(analyzeNumber);

  const counts = { PP: 0, PI: 0, IP: 0, II: 0 };
  mainInfo.forEach(info => { counts[info.category]++; });

  const activeCategories = Object.entries(counts).filter(([, count]) => count > 0);
  const colorsLevel = Math.max(1, Math.min(4, activeCategories.length));
  const categoryPills = activeCategories
    .map(([cat, count]) => `<span class="pill-cat cat-${cat}">${count}${cat}</span>`)
    .join('');

  const evenCount = main.filter(n => n % 2 === 0).length;
  const oddCount = main.length - evenCount;
  const lowCount = main.filter(n => n <= 25).length;
  const highCount = main.length - lowCount;

  const row1Cells = [];
  for (let i = 0; i < 5; i++) {
    row1Cells.push(`<span class="ball-main ball-${mainInfo[i].category}">${main[i]}</span>`);
    if (i < 4) row1Cells.push('<span></span>');
  }
  row1Cells.push('<span class="plus-sign">+</span>');
  row1Cells.push(`<span class="ball-main ball-${euroInfo[0].category}">${euro[0]}</span>`);
  row1Cells.push('<span></span>');
  row1Cells.push(`<span class="ball-main ball-${euroInfo[1].category}">${euro[1]}</span>`);

  const row2Cells = [];
  for (let i = 0; i < 5; i++) {
    row2Cells.push(`<span class="ball-digit-diff">${mainInfo[i].digitDiff}</span>`);
    if (i < 4) row2Cells.push('<span></span>');
  }
  row2Cells.push('<span></span>');
  row2Cells.push(`<span class="ball-euro-digit-diff">${euroInfo[0].digitDiff}</span>`);
  row2Cells.push('<span></span>');
  row2Cells.push(`<span class="ball-euro-digit-diff">${euroInfo[1].digitDiff}</span>`);

  const row3Cells = [];
  for (let i = 0; i < 4; i++) {
    row3Cells.push('<span></span>');
    row3Cells.push(`<span class="ball-adj-diff">${Math.abs(main[i + 1] - main[i])}</span>`);
  }
  row3Cells.push('<span></span>');
  row3Cells.push('<span></span>');
  row3Cells.push('<span></span>');
  row3Cells.push(`<span class="ball-euro-diff">${Math.abs(euro[1] - euro[0])}</span>`);
  row3Cells.push('<span></span>');

  const row4Cells = [];
  for (let i = 0; i < 4; i++) {
    row4Cells.push('<span></span>');
    row4Cells.push(`<span class="ball-edge-diff">${Math.abs(mainInfo[i].c2 - mainInfo[i + 1].c1)}</span>`);
  }
  for (let k = 0; k < 5; k++) {
    row4Cells.push('<span></span>');
  }

  return `
    <article class="draw-card">
      <div class="card-header">
        <span class="card-date">${draw.date}</span>
        <div class="header-pills">
          <span class="pill-colors-count colors-level-${colorsLevel}">Culori ${activeCategories.length}/4</span>
          ${categoryPills}
          <span class="card-year">${draw.year}</span>
        </div>
      </div>

      <div class="card-sub-pills">
        <span class="sub-pill">${evenCount}P · ${oddCount}I</span>
        <span class="sub-pill">1–25: ${lowCount} · 26–50: ${highCount}</span>
      </div>

      <div class="balls-matrix">
        ${row1Cells.join('')}
        ${row2Cells.join('')}
        ${row3Cells.join('')}
        ${row4Cells.join('')}
      </div>
    </article>
  `;
}

function renderDrawsList(draws) {
  const container = document.getElementById('draws-list');
  container.innerHTML = draws.map(buildDrawCardHTML).join('');
}

function renderDemoCard() {
  const demoDraw = allDraws.find(d => d.date === '12.12.2025') || {
    year: 2025,
    date: '12.12.2025',
    mainNumbers: [2, 25, 27, 37, 50],
    euroNumbers: [2, 11]
  };
  document.getElementById('demo-card-container').innerHTML = buildDrawCardHTML(demoDraw);
}

function renderNumbers50Panel(draws) {
  const container = document.getElementById('numbers-50-grid');
  if (!container) return;

  const freq = Array(51).fill(0);
  draws.forEach(d => {
    d.mainNumbers.forEach(n => { freq[n]++; });
  });

  let html = '';
  for (let n = 1; n <= 50; n++) {
    const { category } = analyzeNumber(n);
    html += `
      <div class="num50-cell">
        <span class="ball-main ball-${category} num50-ball">${n}</span>
        <span class="num50-freq">${freq[n]}×</span>
      </div>
    `;
  }
  container.innerHTML = html;
}

function renderParityLegend() {
  const container = document.getElementById('parity-legend-grid');
  if (!container) return;

  const groups = {
    PP: { label: 'Bleumarin', nums: [] },
    PI: { label: 'Verde', nums: [] },
    IP: { label: 'Violet', nums: [] },
    II: { label: 'Roșu', nums: [] }
  };

  for (let n = 1; n <= 50; n++) {
    const { category } = analyzeNumber(n);
    groups[category].nums.push(n);
  }

  container.innerHTML = Object.entries(groups).map(([cat, info]) => {
    const balls = info.nums
      .map(n => `<span class="ball-main ball-${cat} sm-ball">${n}</span>`)
      .join('');

    return `
      <div class="legend-box">
        <div class="legend-box-head">
          <span class="pill-cat cat-${cat}">${cat}</span>
          <span class="legend-box-title">${info.label} (${info.nums.length})</span>
        </div>
        <div class="legend-balls">${balls}</div>
      </div>
    `;
  }).join('');
}

function renderDigitDistanceGroups() {
  const container = document.getElementById('digit-distance-groups');
  if (!container) return;

  const buckets = Array.from({ length: 10 }, () => []);

  for (let n = 1; n <= 50; n++) {
    const { category, digitDiff } = analyzeNumber(n);
    buckets[digitDiff].push({ n, category });
  }

  container.innerHTML = buckets.map((items, dist) => {
    const balls = items
      .map(({ n, category }) => `<span class="ball-main ball-${category} sm-ball">${n}</span>`)
      .join('');

    return `
      <div class="dist-row">
        <span class="dist-label">${dist}:</span>
        <div class="dist-balls">${balls}</div>
      </div>
    `;
  }).join('');
}

function parsePoolNumbers(rawText) {
  if (!rawText || !rawText.trim()) return [];
  const parts = rawText.split(/[\s,;]+/);
  const nums = [];
  const seen = new Set();

  parts.forEach(p => {
    const n = parseInt(p, 10);
    if (!Number.isNaN(n) && n >= 1 && n <= 50 && !seen.has(n)) {
      seen.add(n);
      nums.push(n);
    }
  });

  return nums.sort((a, b) => a - b);
}

function isDuplicateDrawCombo(mainCombo) {
  const key = mainCombo.join(',');
  return allDraws.some(d => [...d.mainNumbers].sort((a, b) => a - b).join(',') === key);
}

function matchesGeneratorFilters(mainCombo, piRule, halfRule, colorsRule) {
  const evens = mainCombo.filter(n => n % 2 === 0).length;
  if (piRule === 'balanced' && !(evens === 2 || evens === 3)) return false;
  if (piRule === '2p3i' && evens !== 2) return false;
  if (piRule === '3p2i' && evens !== 3) return false;

  const low = mainCombo.filter(n => n <= 25).length;
  if (halfRule === 'balanced' && !(low === 2 || low === 3)) return false;

  if (colorsRule !== 'any') {
    const targetColors = parseInt(colorsRule, 10);
    const cats = new Set(mainCombo.map(n => analyzeNumber(n).category));
    if (cats.size !== targetColors) return false;
  }

  return true;
}

function pickFromPoolOrAll(k, pool) {
  if (pool.length >= k) {
    const copy = [...pool];
    const picked = [];
    while (picked.length < k && copy.length > 0) {
      const idx = Math.floor(Math.random() * copy.length);
      picked.push(copy.splice(idx, 1)[0]);
    }
    return picked.sort((a, b) => a - b);
  }

  if (pool.length > 0 && pool.length < k) {
    const set = new Set(pool);
    while (set.size < k) {
      set.add(Math.floor(Math.random() * 50) + 1);
    }
    return [...set].sort((a, b) => a - b);
  }

  return pickUniqueRandom(k, 50);
}

function runGenerator() {
  const count = parseInt(document.getElementById('gen-count').value, 10) || 5;
  const piRule = document.getElementById('gen-pi-rule').value;
  const halfRule = document.getElementById('gen-half-rule').value;
  const colorsRule = document.getElementById('gen-colors-rule').value;
  const pool = parsePoolNumbers(document.getElementById('gen-pool-input').value);
  const statusEl = document.getElementById('gen-status');

  const results = [];
  const generatedKeys = new Set();

  for (let i = 0; i < count; i++) {
    let main = [];
    let found = false;
    let guard = 0;

    while (!found && guard < 600) {
      guard++;
      main = pickFromPoolOrAll(5, pool);
      const comboKey = main.join(',');
      if (generatedKeys.has(comboKey)) continue;
      if (isDuplicateDrawCombo(main)) continue;
      if (!matchesGeneratorFilters(main, piRule, halfRule, colorsRule)) continue;

      generatedKeys.add(comboKey);
      found = true;
    }

    if (!found) {
      main = pickUniqueRandom(5, 50);
    }

    const euro = pickUniqueRandom(2, 12);
    const comboObj = {
      year: new Date().getFullYear(),
      date: `Varianta #${i + 1}`,
      mainNumbers: main,
      euroNumbers: euro
    };
    results.push(comboObj);
  }

  lastGeneratedCombos = results;
  document.getElementById('generated-list').innerHTML = results.map(buildDrawCardHTML).join('');

  if (statusEl) {
    const poolInfo = pool.length > 0 ? ` · Bază: ${pool.length} nr.` : '';
    statusEl.textContent = `${results.length} variante${poolInfo} · Fără duplicate din istoric`;
  }
}

function copyGeneratedCombos() {
  if (!lastGeneratedCombos.length) return;
  const text = lastGeneratedCombos
    .map(c => `${c.date}: ${c.mainNumbers.join(' - ')} + Euro ${c.euroNumbers.join(' - ')}`)
    .join('\n');

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      const statusEl = document.getElementById('gen-status');
      if (statusEl) statusEl.textContent = 'Variante copiate în clipboard!';
    }).catch(() => {});
  }
}

function pickUniqueRandom(k, max) {
  const set = new Set();
  while (set.size < k) {
    set.add(Math.floor(Math.random() * max) + 1);
  }
  return [...set].sort((a, b) => a - b);
}

function exportJsonFile() {
  const blob = new Blob([JSON.stringify({ draws: allDraws }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'draws.json';
  a.click();
  URL.revokeObjectURL(url);
}

function importJsonFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (Array.isArray(parsed.draws)) {
        allDraws = parsed.draws;
        localStorage.setItem(STORAGE_KEY_DRAWS, JSON.stringify(allDraws));
        document.getElementById('json-status').textContent = `Importat local: ${allDraws.length} extrageri`;
        onDataReady();
      }
    } catch (err) {
      alert('Fișier JSON invalid.');
    }
  };
  reader.readAsText(file);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(console.error);
  });
}
