(() => {
  "use strict";
  const api = (window.REEL_API_BASE || "").replace(/\/$/, "");
  const images = "https://image.tmdb.org/t/p/";
  const recentKey = "brave-ankush.recent-searches.v1";
  const $ = (s) => document.querySelector(s);
  const safe = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let movies = [];
  let active = 0;
  let frontLayer = 0;
  let autoplayTimer = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function stopAutoplay() { if (autoplayTimer) window.clearInterval(autoplayTimer); autoplayTimer = 0; }
  function startAutoplay() {
    stopAutoplay();
    if (document.hidden || reducedMotion.matches || !movies.length || !$("#search-layer").hidden || !$("#index-view").hidden) return;
    autoplayTimer = window.setInterval(() => select(active + 1), 6500);
  }

  async function request(path) {
    const response = await fetch(`${api}/api${path}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  }
  const posterUrl = (movie, size = "w185") => movie.poster_path ? `${images}${size}${movie.poster_path}` : "";
  const year = (movie) => String(movie.release_date || "").slice(0, 4);

  function drawThumbs() {
    $("#thumb-rail").innerHTML = movies.map((movie, i) => {
      const poster = posterUrl(movie);
      return `<button class="thumb${i === active ? " active" : ""}" data-index="${i}" aria-label="Show film ${i + 1}: ${safe(movie.title)}" aria-current="${i === active ? "true" : "false"}">${poster ? `<img src="${safe(poster)}" alt="" loading="${i < 3 ? "eager" : "lazy"}" decoding="async">` : ""}</button>`;
    }).join("");
  }
  function drawIndex() {
    $("#index-list").innerHTML = movies.map((movie, i) => `<button type="button" class="index-row${i === active ? " active" : ""}" data-index="${i}"><span class="number">${String(i + 1).padStart(2, "0")}</span><span class="name">${safe(movie.title)}</span><span class="score">${Number(movie.vote_average || 0).toFixed(1)}${year(movie) ? ` · ${year(movie)}` : ""}</span></button>`).join("");
  }
  function select(index) {
    if (!movies.length) return;
    active = (index + movies.length) % movies.length;
    const movie = movies[active];
    const path = movie.backdrop_path || movie.poster_path;
    const nextLayer = frontLayer === 0 ? $("#backdrop-b") : $("#backdrop-a");
    const oldLayer = frontLayer === 0 ? $("#backdrop-a") : $("#backdrop-b");
    nextLayer.style.backgroundImage = path ? `url("${images}w1280${path}")` : "";
    nextLayer.classList.add("visible");
    oldLayer.classList.remove("visible");
    frontLayer = 1 - frontLayer;
    $("#feature-title").textContent = (movie.title || "Untitled").toUpperCase();
    $("#feature-meta").textContent = `${Number(movie.vote_average || 0).toFixed(1)}  ·  ${year(movie) || "TODAY"}`;
    $("#counter").textContent = `${String(active + 1).padStart(2, "0")} / ${String(movies.length).padStart(2, "0")}`;
    drawThumbs();
    drawIndex();
    $("#thumb-rail").querySelector(".thumb.active")?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }
  async function loadToday() {
    try {
      const data = await request("/home");
      movies = (data.trending || []).slice(0, 10);
      if (movies.length) {
        $("#loading-note").textContent = "";
        select(0);
        startAutoplay();
      } else $("#loading-note").textContent = "Today’s selection is not available yet.";
    } catch {
      $("#loading-note").textContent = "Today’s selection is taking a moment. Search the index instead.";
    }
  }

  $("#thumb-rail").addEventListener("click", (event) => { const button = event.target.closest("[data-index]"); if (button) select(Number(button.dataset.index)); });
  $("#index-list").addEventListener("click", (event) => { const row = event.target.closest("[data-index]"); if (row) select(Number(row.dataset.index)); });
  const enterBrowse = () => { window.location.href = "/browse"; };
  $("#enter-browse").addEventListener("click", enterBrowse);
  $("#stage").addEventListener("click", (event) => {
    if (event.clientX >= window.innerWidth / 2 && !event.target.closest("button, a, input, .view-switch")) enterBrowse();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" && $("#search-layer").hidden) select(active + 1);
    if (event.key === "ArrowLeft" && $("#search-layer").hidden) select(active - 1);
  });
  let touchX = null;
  $("#stage").addEventListener("touchstart", (event) => { touchX = event.changedTouches[0].clientX; }, { passive: true });
  $("#stage").addEventListener("touchend", (event) => {
    if (touchX === null) return;
    const dx = event.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 48 && $("#search-layer").hidden && !$("#index-view").hidden) select(active + (dx < 0 ? 1 : -1));
    touchX = null;
  }, { passive: true });

  function setView(mode) {
    const gallery = mode === "gallery";
    $("#gallery-view").hidden = !gallery;
    $("#index-view").hidden = gallery;
    $("#gallery-button").classList.toggle("selected", gallery);
    $("#index-button").classList.toggle("selected", !gallery);
    $("#gallery-button").setAttribute("aria-pressed", String(gallery));
    $("#index-button").setAttribute("aria-pressed", String(!gallery));
    gallery ? startAutoplay() : stopAutoplay();
  }
  $("#gallery-button").addEventListener("click", () => setView("gallery"));
  $("#index-button").addEventListener("click", () => setView("index"));

  const layer = $("#search-layer");
  const input = $("#search-input");
  function readRecent() { try { return JSON.parse(localStorage.getItem(recentKey) || "[]").filter((v) => typeof v === "string").slice(0, 5); } catch { return []; } }
  function saveRecent(query) { try { localStorage.setItem(recentKey, JSON.stringify([query, ...readRecent().filter((x) => x.toLowerCase() !== query.toLowerCase())].slice(0, 5))); } catch { /* Storage can be disabled. */ } }
  function renderRecent() {
    const queries = readRecent();
    $("#recent-list").innerHTML = queries.length ? queries.map((q) => `<button class="recent-item" type="button" data-query="${safe(q)}">${safe(q)}<span>↗</span></button>`).join("") : "<p>Your searches will gather here.</p>";
  }
  function openSearch() { stopAutoplay(); layer.hidden = false; renderRecent(); requestAnimationFrame(() => input.focus()); }
  function closeSearch() { layer.hidden = true; $("#search-open").focus(); startAutoplay(); }
  async function search(query) {
    const term = query.trim();
    if (!term) return;
    saveRecent(term); renderRecent();
    $("#search-results").hidden = false;
    $("#results-list").innerHTML = "";
    closeSearch();
    try {
      const data = await request(`/search?q=${encodeURIComponent(term)}`);
      const found = (data.results || []).slice(0, 10);
      $("#results-list").innerHTML = found.map((movie, i) => `<div class="result-row"><span>${String(i + 1).padStart(2, "0")} · ${Number(movie.vote_average || 0).toFixed(1)}</span>${safe(movie.title || "Untitled")}</div>`).join("") || '<p class="result-row">No films found.</p>';
    } catch { $("#results-list").innerHTML = '<p class="result-row">Search is unavailable at the moment.</p>'; }
  }
  $("#search-open").addEventListener("click", openSearch);
  $("#search-close").addEventListener("click", closeSearch);
  $("#search-scrim").addEventListener("click", closeSearch);
  $("#search-form").addEventListener("submit", (event) => { event.preventDefault(); search(input.value); });
  $("#recent-list").addEventListener("click", (event) => { const item = event.target.closest("[data-query]"); if (item) search(item.dataset.query); });
  $("#clear-recents").addEventListener("click", () => { try { localStorage.removeItem(recentKey); } catch {} renderRecent(); });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); }
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); openSearch(); }
    if (event.key === "Escape" && !layer.hidden) closeSearch();
  });
  document.addEventListener("visibilitychange", () => document.hidden ? stopAutoplay() : startAutoplay());
  reducedMotion.addEventListener?.("change", () => reducedMotion.matches ? stopAutoplay() : startAutoplay());
  loadToday();
})();
