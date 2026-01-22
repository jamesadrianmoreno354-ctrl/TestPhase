document.addEventListener("DOMContentLoaded", () => {
  const spotlightContainer = document.getElementById("spotlight-container");
  const refreshBtn = document.querySelector(".refresh-btn"); // button in header

  async function loadIndieSpotlight() {
    spotlightContainer.innerHTML = "<p style='color:#00ffcc'>Loading indie spotlight…</p>";
    try {
      // Fetch a larger batch of indie games
      const res = await fetch(`${API_BASE}/games?key=${API_KEY}&genres=indie&ordering=-rating&page_size=50`);
      if (!res.ok) throw new Error(`Spotlight fetch failed: ${res.status}`);
      const data = await res.json();

      spotlightContainer.innerHTML = "";

      // Shuffle results and pick 6 random games
      const shuffled = (data.results || []).sort(() => 0.5 - Math.random());
      shuffled.slice(0, 6).forEach(game => {
        const card = document.createElement("div");
        card.className = "spotlight-card";
        card.innerHTML = `
          <img src="${safeImage(game.background_image)}" alt="${escapeHtml(game.name)}">
          <h3>${escapeHtml(game.name)}</h3>
          <p>⭐ ${game.rating ?? "N/A"}</p>
          <span class="indie-badge">Indie Spotlight</span>
        `;
        card.addEventListener("click", () => showDeveloperStory(game.id));
        spotlightContainer.appendChild(card);
      });

      if (!spotlightContainer.children.length) {
        spotlightContainer.innerHTML = "<p>No indie games found.</p>";
      }
    } catch (err) {
      console.error("Failed to fetch indie spotlight:", err);
      spotlightContainer.innerHTML = "<p>⚠️ Error loading spotlight games.</p>";
    }
  }

  async function showDeveloperStory(gameId) {
    try {
      const res = await fetch(`${API_BASE}/games/${gameId}?key=${API_KEY}`);
      const game = await res.json();

      const modal = el("div", { class: "game-modal", role: "dialog", "aria-modal": "true" });
      const content = el("div", { class: "modal-content" });
      content.innerHTML = `
        <button class="close-btn" aria-label="Close modal">&times;</button>
        <h2>${escapeHtml(game.name)}</h2>
        <img src="${safeImage(game.background_image)}" alt="${escapeHtml(game.name)}">
        <p><strong>Developer:</strong> ${(game.developers || []).map(d => d.name).join(", ") || "Unknown"}</p>
        <hr>
        <div>
          <p><strong>Vision:</strong> ${escapeHtml("Crafting unique indie experiences.")}</p>
          <p><strong>Challenges:</strong> ${escapeHtml("Balancing creativity with limited resources.")}</p>
          <p><strong>Inspirations:</strong> ${escapeHtml("Retro classics and player feedback.")}</p>
        </div>
      `;
      modal.appendChild(content);
      modalRoot.appendChild(modal);
      modalRoot.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";

      content.querySelector(".close-btn").addEventListener("click", () => closeModal(modal));
      modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(modal); });
    } catch (err) {
      console.error("Failed to fetch developer story:", err);
    }
  }

  // Attach refresh button listener
  refreshBtn.addEventListener("click", loadIndieSpotlight);

  // Auto‑load spotlight when page first opens
  loadIndieSpotlight();
});