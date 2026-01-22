// mba.js
const pairCounts = new Map();
const itemCounts = new Map();
const sessionViewedGameIds = new Set();
let viewCounter = 0;

// Cache RAWG enrichment
const gameCache = new Map();
async function enrichGame(gameId) {
  if (gameCache.has(gameId)) return gameCache.get(gameId);
  const res = await fetch(`${API_BASE}/games/${gameId}?key=${API_KEY}`);
  const game = await res.json();
  const enriched = { id: gameId, name: game.name, img: safeImage(game.background_image) };
  gameCache.set(gameId, enriched);
  return enriched;
}

// Track views
function trackGameView(gameId) {
  console.log("Tracking game:", gameId);
  sessionViewedGameIds.add(gameId);
  viewCounter++;
  if (viewCounter >= 3) {
    onDiscoveryCycleEnd();
    viewCounter = 0;
    sessionViewedGameIds.clear();
  }
}

// Update associations
function updateAssociationsFromSession() {
  const ids = Array.from(sessionViewedGameIds);
  ids.forEach(id => itemCounts.set(id, (itemCounts.get(id) || 0) + 1));
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = ids[i], b = ids[j];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
    }
  }
}

// Build rules
function buildAssociationRules({ minSupport = 1, minConfidence = 0.3 } = {}) {
  const rules = [];
  const total = Array.from(itemCounts.values()).reduce((s, v) => s + v, 0) || 1;
  for (const [key, pairCount] of pairCounts.entries()) {
    if (pairCount < minSupport) continue;
    const [a, b] = key.split('-').map(Number);
    const support = pairCount / total;
    const confAtoB = pairCount / (itemCounts.get(a) || pairCount);
    if (confAtoB >= minConfidence) {
      rules.push({ from: a, to: b, support, confidence: confAtoB });
    }
  }
  return rules.sort((r1, r2) => r2.support - r1.support);
}

// Render MBA section
// Render MBA section using same card style as apps.js
async function renderMBA(rules) {
  const top = rules.slice(0, 6);
  const listEl = document.getElementById('mba-pairs-list');
  listEl.innerHTML = '';

  const enrichedPairs = [];
  for (const r of top) {
    const [from, to] = await Promise.all([enrichGame(r.from), enrichGame(r.to)]);
    enrichedPairs.push({ from, to, supportPct: Math.round(r.support * 1000) / 10 });

    // ✅ Use same card structure as apps.js
    const card = el('div', { class: 'game-card' });
    card.innerHTML = `
      <img src="${safeImage(from.img)}" alt="${escapeHtml(from.name)}">
      <h3>${escapeHtml(from.name)} → ${escapeHtml(to.name)}</h3>
      <p>Support: ${Math.round(r.support * 1000) / 10}%</p>
    `;
    card.addEventListener('click', () => showGameDetail(to.id));
    listEl.appendChild(card);
  }

  // Chart.js rendering
  const ctx = document.getElementById('mbaChart').getContext('2d');
  if (window._mbaChart) window._mbaChart.destroy();
  window._mbaChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: enrichedPairs.map(p => `${p.from.name} → ${p.to.name}`),
      datasets: [{
        label: 'Support (%)',
        data: enrichedPairs.map(p => p.supportPct),
        backgroundColor: 'rgba(0,255,153,0.6)',
        borderColor: '#fff',
        borderWidth: 2
      }]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });
}

  // Chart.js
  const ctx = document.getElementById('mbaChart').getContext('2d');
  if (window._mbaChart) window._mbaChart.destroy();
  window._mbaChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: enrichedPairs.map(p => `${p.from.name} → ${p.to.name}`),
      datasets: [{
        label: 'Support (%)',
        data: enrichedPairs.map(p => p.supportPct),
        backgroundColor: 'rgba(0,255,153,0.6)',
        borderColor: '#fff',
        borderWidth: 2
      }]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });


// Trigger cycle end
function onDiscoveryCycleEnd() {
  updateAssociationsFromSession();
  const rules = buildAssociationRules();
  renderMBA(rules);
}

// Export function globally
window.trackGameView = trackGameView;