const API_KEY = 'aa5adbd9372746248005e40381ac9839'; // replace with your own if needed
const API_BASE = 'https://api.rawg.io/api';

/* ---------- Elements ---------- */
const searchInput = document.querySelector('.search-input');
const searchButton = document.querySelector('.search-button');
const micBtn = document.querySelector('#mic-btn');
const categoriesWrapper = document.getElementById('categories-wrapper');
const appGrid = document.getElementById('app-grid');
const gamesContainer = document.getElementById('games');
const moodButtons = document.querySelectorAll('.mood-buttons button');
const moodTitle = document.getElementById('moodTitle');
const modalRoot = document.getElementById('modal-root');

/* Utility: safe image fallback */
function safeImage(url) {
  return url || 'https://via.placeholder.com/640x360?text=No+Image';
}

/* Utility: simple element builder */
function el(tag, props = {}, children = '') {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else node.setAttribute(k, v);
  });
  if (children) {
    if (typeof children === 'string') node.innerHTML += children;
    else if (Array.isArray(children)) children.forEach(c => node.appendChild(c));
  }
  return node;
}

/* ---------- Search handling ---------- */
async function handleSearch() {
  const query = (searchInput.value || '').trim();
  if (!query) return;

  // hide categories and show search grid
  categoriesWrapper.style.display = 'none';
  appGrid.innerHTML = '<p>🔎 Searching…</p>';

  try {
    const url = `${API_BASE}/games?key=${API_KEY}&search=${encodeURIComponent(query)}&page_size=24`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Search failed: ${res.status}`);
    const data = await res.json();

    appGrid.innerHTML = '';
    if (!data.results || data.results.length === 0) {
      appGrid.innerHTML = '<p>No games found.</p>';
      return;
    }

    data.results.forEach(game => {
      const card = el('div', { class: 'app-card game-card' });
      card.innerHTML = `
        <img src="${safeImage(game.background_image)}" alt="${escapeHtml(game.name)}">
        <h3>${escapeHtml(game.name)}</h3>
        <p>${game.released || 'Unknown release'}</p>
      `;
      card.addEventListener('click', () => {
        showGameDetail(game.id);
        trackGameView(game.id); // ✅ MBA hook
      });
      appGrid.appendChild(card);
    });

  } catch (err) {
    console.error(err);
    appGrid.innerHTML = '<p>Failed to search. See console for details.</p>';
  }
}

/* Keyboard Enter to search */
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleSearch();
});
searchButton.addEventListener('click', handleSearch);

/* ---------- Fetch games for category containers ---------- */
async function fetchGames(url, containerId) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
    const data = await res.json();
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';
    (data.results || []).forEach(game => {
      const card = el('div', { class: 'game-card' });
      card.innerHTML = `
        <img src="${safeImage(game.background_image)}" alt="${escapeHtml(game.name)}">
        <h3>${escapeHtml(game.name)}</h3>
        <p>⭐ ${game.rating ?? 'N/A'}</p>
      `;
      card.addEventListener('click', () => {
        showGameDetail(game.id);
        trackGameView(game.id); // ✅ MBA hook
      });
      container.appendChild(card);
    });

  } catch (err) {
    console.error('Failed to fetch games:', err);
  }
}

/* ---------- Show game detail modal ---------- */
function closeModal(modalEl) {
  modalEl.remove();
  document.body.style.overflow = ''; // restore
  modalRoot.setAttribute('aria-hidden', 'true');
}
async function showGameDetail(gameId) {
  try {
    const res = await fetch(`${API_BASE}/games/${gameId}?key=${API_KEY}`);
    if (!res.ok) throw new Error(`Detail fetch failed: ${res.status}`);
    const game = await res.json();

    const modal = el('div', { class: 'game-modal', role: 'dialog', 'aria-modal': 'true' });
    const content = el('div', { class: 'modal-content' });
    content.innerHTML = `
      <button class="close-btn" aria-label="Close modal">&times;</button>
      <h2>${escapeHtml(game.name)}</h2>
      <img src="${safeImage(game.background_image)}" alt="${escapeHtml(game.name)}">
      <p><strong>Genres:</strong> ${(game.genres || []).map(g => g.name).join(', ') || 'N/A'}</p>
      <p><strong>Released:</strong> ${game.released || 'N/A'}</p>
      <p><strong>Rating:</strong> ${game.rating || 'N/A'} (${game.ratings_count || 0} votes)</p>
      <hr>
      <div>${escapeHtml(game.description_raw || 'No description available.')}</div>
    `;
    modal.appendChild(content);
    modalRoot.appendChild(modal);
    modalRoot.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    // events
    content.querySelector('.close-btn').addEventListener('click', () => closeModal(modal));
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') {
        closeModal(modal);
        document.removeEventListener('keydown', esc);
      }
    });

  } catch (err) {
    console.error('Failed to fetch game details:', err);
  }
}

/* ---------- Mood-based discovery ---------- */
async function findGames(mood, moodText) {
  if (!moodThemes[mood]) return;
  // update UI
  moodButtons.forEach(b => { b.style.background = ''; b.style.color = ''; b.style.borderColor = ''; });
  document.querySelector(`[data-mood="${mood}"]`).style.background = 'rgba(255,255,255,0.06)';
  moodTitle.innerText = moodText || `Mood: ${mood}`;
  document.body.style.background = moodThemes[mood].bg;
  document.body.style.backgroundSize = '400% 400%';

  categoriesWrapper.style.display = 'none';
  gamesContainer.innerHTML = '🔄 Loading games...';

  try {
    const tag = moodThemes[mood].tag || mood;
    const res = await fetch(`${API_BASE}/games?tags=${encodeURIComponent(tag)}&key=${API_KEY}&page_size=12`);
    if (!res.ok) throw new Error('Mood fetch failed');
    const data = await res.json();

    gamesContainer.innerHTML = '';
    (data.results || []).forEach(game => {
      const card = el('div', { class: 'game-card glow-card' });
      card.style.setProperty('--glow-color', moodThemes[mood].glow);
      card.innerHTML = `
        <img src="${safeImage(game.background_image)}" alt="${escapeHtml(game.name)}">
        <h3>${escapeHtml(game.name)}</h3>
        <p>⭐ ${game.rating ?? 'N/A'}</p>
      `;
      card.addEventListener('click', () => {
        showGameDetail(game.id);
        trackGameView(game.id); // ✅ MBA hook
      });
      gamesContainer.appendChild(card);
    });

  } catch (err) {
    console.error(err);
    gamesContainer.innerHTML = '⚠️ Error loading games for this mood.';
  }
}

/* attach mood listeners */
moodButtons.forEach(btn => {
  const mood = btn.dataset.mood;
  btn.addEventListener('click', () => findGames(mood, btn.innerText));
});


/* ---------- Voice input (speech recognition) ---------- */
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
  const ClassRef = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new ClassRef();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-US';

  micBtn.addEventListener('click', () => {
    try {
      recognition.start();
      micBtn.textContent = '🎙️';
    } catch (err) {
      console.warn('Speech start failed', err);
    }
  });

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    searchInput.value = transcript;
    handleSearch();
    micBtn.textContent = '🎤';
  };

  recognition.onerror = (e) => {
    console.error('Speech error', e);
    micBtn.textContent = '🎤';
  };
} else {
  micBtn.disabled = true;
  micBtn.title = 'Speech not supported in this browser';
}

/* ---------- Helpers ---------- */
function escapeHtml(str = '') {
  return String(str).replace(/[&<>"'`]/g, (s) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;'
  }[s]));
}

/* ---------- Boot: initial data loads ---------- */
document.addEventListener('DOMContentLoaded', () => {
  // Category fetches
  fetchGames(`${API_BASE}/games?key=${API_KEY}&genres=action,adventure&ordering=-rating&page_size=12`, 'recommended-container');
  fetchGames(`${API_BASE}/games?key=${API_KEY}&tags=anime&ordering=-rating&page_size=12`, 'anime-container');
  fetchGames(`${API_BASE}/games?key=${API_KEY}&genres=casual&ordering=-rating&page_size=12`, 'casual-container');
  fetchGames(`${API_BASE}/games?key=${API_KEY}&genres=action&ordering=-rating&page_size=12`, 'action-container');
  fetchGames(`${API_BASE}/games?key=${API_KEY}&genres=simulation&ordering=-rating&page_size=12`, 'simulation-container');
  fetchGames(`${API_BASE}/games?key=${API_KEY}&genres=puzzle&ordering=-rating&page_size=12`, 'puzzle-container');
  fetchGames(`${API_BASE}/games?key=${API_KEY}&tags=nsfw&ordering=-rating&page_size=12`, 'adult-container'); // keep hidden with aria-hidden

  // simple accessibility: allow clicking menu anchors to scroll
  document.querySelectorAll('.menu a').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const id = a.getAttribute('href').substring(1);
      const elTarget = document.getElementById(id);
      if (elTarget) elTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
});

/* ---------- Platform filter ---------- */
async function filterByPlatform(platformId) {
  const apiKey = API_KEY; // make sure API_KEY exists

  const resultsEl = document.getElementById("games");
  const categoryWrap = document.getElementById("categories-wrapper");

  // hide categories / show results area
  categoryWrap.style.display = "none";
  resultsEl.innerHTML = "<p style='color:#00ffcc'>Loading games…</p>";

  const response = await fetch(
    `https://api.rawg.io/api/games?key=${apiKey}&platforms=${platformId}&ordering=-rating&page_size=20`
  );

  const data = await response.json();
  resultsEl.innerHTML = "";

  data.results.forEach(game => {
    const card = document.createElement("div");
    card.className = "game-card";
    card.innerHTML = `
      <img src="${game.background_image}" alt="${game.name}">
      <p>${game.name}</p>
    `;
    card.addEventListener('click', () => {
      showGameDetail(game.id);
      trackGameView(game.id); // ✅ MBA hook already here
    });
    resultsEl.appendChild(card);
  });
}