(() => {
  "use strict";
  const api = (window.REEL_API_BASE || "").replace(/\/$/, "");
  const imageBase = "https://image.tmdb.org/t/p/";
  const recentKey = "brave-ankush.recent-searches.v1";
  const $ = (selector) => document.querySelector(selector);
  const safe = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  async function request(path) {
    const response = await fetch(`${api}/api${path}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  }

  function card(movie, index) {
    const poster = movie.poster_path ? `${imageBase}w342${movie.poster_path}` : "";
    const year = String(movie.release_date || "").slice(0, 4);
    return `<article class="film-card" aria-label="${index + 1}. ${safe(movie.title || "Untitled")}">
      <span class="poster">${poster ? `<img src="${safe(poster)}" alt="${safe(movie.title)} poster" loading="lazy" decoding="async">` : '<span class="poster-empty">—</span>'}</span>
      <h3>${safe(movie.title || "Untitled")}</h3>
      <span class="film-meta"><b>★ ${Number(movie.vote_average || 0).toFixed(1)}</b>${year ? `<span>${safe(year)}</span>` : ""}</span>
    </article>`;
  }

  function paintRail(movies, selector) {
    $(selector).innerHTML = movies.slice(0, 10).map(card).join("");
  }

  async function loadToday() {
    const status = $("#page-status");
    try {
      const data = await request("/home");
      const movies = (data.trending || []).slice(0, 10);
      paintRail(movies, "#movie-rail");
      status.textContent = movies.length ? "" : "Today’s selection is not available yet.";
    } catch {
      status.textContent = "Today’s selection is taking a moment. Try the search.";
      status.classList.add("error");
    }
  }

  const layer = $("#search-layer");
  const input = $("#search-input");
  const openSearch = () => {
    layer.hidden = false;
    renderRecent();
    requestAnimationFrame(() => input.focus());
  };
  const closeSearch = () => { layer.hidden = true; $("#search-open").focus(); };

  function getRecent() {
    try { return JSON.parse(localStorage.getItem(recentKey) || "[]").filter((x) => typeof x === "string").slice(0, 5); }
    catch { return []; }
  }
  function saveRecent(query) {
    try { localStorage.setItem(recentKey, JSON.stringify([query, ...getRecent().filter((x) => x.toLowerCase() !== query.toLowerCase())].slice(0, 5))); }
    catch { /* Search still works when storage is unavailable. */ }
  }
  function renderRecent() {
    const recent = getRecent();
    $("#recent-list").innerHTML = recent.length
      ? recent.map((query) => `<button type="button" class="recent-item" data-query="${safe(query)}">${safe(query)}<span>↗</span></button>`).join("")
      : "<p>Your searches will gather here.</p>";
  }
  async function search(query) {
    const term = query.trim();
    if (!term) return;
    saveRecent(term);
    renderRecent();
    closeSearch();
    const section = $("#search-results");
    const rail = $("#results-rail");
    const status = $("#results-status");
    section.hidden = false;
    $("#results-title").textContent = term;
    rail.replaceChildren();
    status.textContent = "Looking through the collection…";
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const data = await request(`/search?q=${encodeURIComponent(term)}`);
      const movies = data.results || [];
      paintRail(movies, "#results-rail");
      status.textContent = movies.length ? `${Math.min(movies.length, 10)} selected from your search.` : "No films found for that search.";
    } catch {
      status.textContent = "Search is unavailable. Please try again in a moment.";
      status.classList.add("error");
    }
  }

  $("#search-open").addEventListener("click", openSearch);
  $("#search-close").addEventListener("click", closeSearch);
  $("#search-scrim").addEventListener("click", closeSearch);
  $("#search-form").addEventListener("submit", (event) => { event.preventDefault(); search(input.value); });
  $("#recent-list").addEventListener("click", (event) => { const button = event.target.closest("[data-query]"); if (button) search(button.dataset.query); });
  $("#clear-recents").addEventListener("click", () => { try { localStorage.removeItem(recentKey); } catch {} renderRecent(); });
  $("#clear-search").addEventListener("click", () => { $("#search-results").hidden = true; $("#movie-rail").scrollTo({ left: 0, behavior: "smooth" }); });
  $("#rail-next").addEventListener("click", () => { const rail = $("#movie-rail"); rail.scrollBy({ left: rail.clientWidth * .72, behavior: "smooth" }); });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); }
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); openSearch(); }
    if (event.key === "Escape" && !layer.hidden) closeSearch();
  });

  loadToday();
})();
