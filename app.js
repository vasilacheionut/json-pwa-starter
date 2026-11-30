let allDraws = [];

document.addEventListener('DOMContentLoaded', () => {
  const yearFilter = document.getElementById('year-filter');

  fetch('draws.json')
    .then(response => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      allDraws = Array.isArray(data.draws) ? data.draws : [];
      populateYearFilter(allDraws);
      renderDraws(allDraws);
    })
    .catch(error => {
      console.error('Eroare la încărcarea draws.json:', error);
      document.getElementById('stats-bar').textContent = 'Eroare la încărcarea datelor.';
    });

  yearFilter.addEventListener('change', (event) => {
    const selectedYear = event.target.value;
    if (selectedYear === 'all') {
      renderDraws(allDraws);
    } else {
      const filtered = allDraws.filter(draw => String(draw.year) === selectedYear);
      renderDraws(filtered);
    }
  });
});

function populateYearFilter(draws) {
  const yearFilter = document.getElementById('year-filter');
  const years = [...new Set(draws.map(d => d.year))].sort((a, b) => b - a);

  years.forEach(year => {
    const option = document.createElement('option');
    option.value = String(year);
    option.textContent = String(year);
    yearFilter.appendChild(option);
  });
}

function renderDraws(draws) {
  const container = document.getElementById('draws-container');
  const statsBar = document.getElementById('stats-bar');

  statsBar.textContent = `Extrageri afișate: ${draws.length}`;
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
