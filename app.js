const STORAGE_KEY_DRAWS = 'eurojackpot_draws_v1';
const STORAGE_KEY_YEAR = 'eurojackpot_selected_year_v1';

let allDraws = [];

document.addEventListener('DOMContentLoaded', () => {
  const yearFilter = document.getElementById('year-filter');
  const savedYear = localStorage.getItem(STORAGE_KEY_YEAR) || 'all';

  loadDrawsData(savedYear);

  yearFilter.addEventListener('change', (event) => {
    const selectedYear = event.target.value;
    localStorage.setItem(STORAGE_KEY_YEAR, selectedYear);
    applyYearFilter(selectedYear);
  });
});

async function loadDrawsData(preferredYear = 'all') {
  const statsBar = document.getElementById('stats-bar');

  try {
    const response = await fetch('draws.json', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const draws = Array.isArray(data.draws) ? data.draws : [];

    allDraws = draws;
    saveDrawsToStorage(draws);

    populateYearFilter(allDraws, preferredYear);
    applyYearFilter(preferredYear);
  } catch (error) {
    console.warn('Fetch eșuat, încercăm citirea din localStorage:', error);
    const cachedDraws = getDrawsFromStorage();

    if (cachedDraws && cachedDraws.length > 0) {
      allDraws = cachedDraws;
      populateYearFilter(allDraws, preferredYear);
      applyYearFilter(preferredYear, ' (offline · localStorage)');
    } else {
      statsBar.textContent = 'Eroare la încărcarea datelor (fără rețea și fără date în localStorage).';
    }
  }
}

function saveDrawsToStorage(draws) {
  try {
    localStorage.setItem(STORAGE_KEY_DRAWS, JSON.stringify(draws));
  } catch (err) {
    console.warn('Nu s-au putut salva datele în localStorage:', err);
  }
}

function getDrawsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAWS);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    console.warn('Eroare la citirea din localStorage:', err);
    return null;
  }
}

function populateYearFilter(draws, selectedYear = 'all') {
  const yearFilter = document.getElementById('year-filter');
  const years = [...new Set(draws.map(d => d.year))].sort((a, b) => b - a);

  yearFilter.innerHTML = '<option value="all">Toți anii</option>';

  years.forEach(year => {
    const option = document.createElement('option');
    option.value = String(year);
    option.textContent = String(year);
    yearFilter.appendChild(option);
  });

  const hasSelected = selectedYear === 'all' || years.some(y => String(y) === selectedYear);
  yearFilter.value = hasSelected ? selectedYear : 'all';
}

function applyYearFilter(selectedYear, suffix = '') {
  const yearFilter = document.getElementById('year-filter');
  const activeYear = selectedYear || yearFilter.value || 'all';

  if (activeYear === 'all') {
    renderDraws(allDraws, suffix);
  } else {
    const filtered = allDraws.filter(draw => String(draw.year) === activeYear);
    renderDraws(filtered, suffix);
  }
}

function renderDraws(draws, statusSuffix = '') {
  const container = document.getElementById('draws-container');
  const statsBar = document.getElementById('stats-bar');

  statsBar.textContent = `Extrageri afișate: ${draws.length}${statusSuffix}`;
  container.innerHTML = '';

  const fragment = document.createDocumentFragment();

  draws.forEach(draw => {
    const card = document.createElement('article');
    card.className = 'draw-card';

    const mainBalls = draw.mainNumbers
      .map(num => `<span class="ball main-ball">${num}</span>`)
      .join('');

    const euroBalls = draw.euroNumbers
      .map(num => `<span class="ball euro-ball">${num}</span>`)
      .join('');

    card.innerHTML = `
      <div class="draw-meta">
        <span class="draw-date">${draw.date}</span>
        <span class="draw-year">${draw.year}</span>
      </div>
      <div class="numbers-row">
        <div class="balls-group">${mainBalls}</div>
        <div class="balls-group euro-group">${euroBalls}</div>
      </div>
    `;

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .catch(err => console.error('Eroare Service Worker:', err));
  });
}
