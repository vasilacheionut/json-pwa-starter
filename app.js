const STORAGE_KEY_DRAWS = 'ej_draws_cache_v10';
const STORAGE_KEY_ZOOM = 'ej_zoom_v10';
const STORAGE_KEY_THEME = 'ej_theme_v10';

let allDraws = [];
let filteredDraws = [];

document.addEventListener('DOMContentLoaded', () => {
  syncFixedBarsOffset();
  window.addEventListener('resize', syncFixedBarsOffset);
  initUIControls();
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

  document.getElementById('year-filter').addEventListener('change', applyFilters);
  document.getElementById('number-filter').addEventListener('input', applyFilters);
  document.getElementById('btn-reset-filter').addEventListener('click', () => {
    document.getElementById('year-filter').value = 'all';
    document.getElementById('number-filter').value = '';
    applyFilters();
  });

  document.getElementById('btn-generate').addEventListener('click', runGenerator);
  document.getElementById('btn-reload-json').addEventListener('click', () => loadDraws(true));
  document.getElementById('btn-export-json').addEventListener('click', exportJsonFile);
  document.getElementById('json-file-input').addEventListener('change', importJsonFile);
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

function applyFilters() {
  const yearVal = document.getElementById('year-filter').value;
  const numVal = parseInt(document.getElementById('number-filter').value, 10);

  filteredDraws = allDraws.filter(draw => {
    const matchYear = yearVal === 'all' || String(draw.year) === yearVal;
    const matchNum = Number.isNaN(numVal) || draw.mainNumbers.includes(numVal);
    return matchYear && matchNum;
  });

  document.getElementById('filtered-info').textContent = `Afișate: ${filteredDraws.length} din ${allDraws.length} extrageri`;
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
          <span class="pill-colors-count">Culori ${activeCategories.length}/4</span>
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

function runGenerator() {
  const count = parseInt(document.getElementById('gen-count').value, 10) || 5;
  const piRule = document.getElementById('gen-pi-rule').value;
  const results = [];

  for (let i = 0; i < count; i++) {
    let main = [];
    let valid = false;
    let guard = 0;

    while (!valid && guard < 200) {
      guard++;
      main = pickUniqueRandom(5, 50);
      const evens = main.filter(n => n % 2 === 0).length;
      valid = piRule === 'any' || evens === 2 || evens === 3;
    }

    const euro = pickUniqueRandom(2, 12);
    results.push({
      year: new Date().getFullYear(),
      date: `Varianta #${i + 1}`,
      mainNumbers: main,
      euroNumbers: euro
    });
  }

  document.getElementById('generated-list').innerHTML = results.map(buildDrawCardHTML).join('');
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
