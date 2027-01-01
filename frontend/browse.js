(() => {
  "use strict";
  const api = (window.REEL_API_BASE || "").replace(/\/$/, "");
  const imageBase = "https://image.tmdb.org/t/p/";
  const key = "brave-ankush.recent-searches.v1";
  const $ = (s) => document.querySelector(s);
  const safe = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  async function request(path) {
    const response = await fetch(`${api}/api${path}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Request failed");
    return response.json();
  }
  function card(movie) {
    const poster = movie.poster_path ? `${imageBase}w342${movie.poster_path}` : "";
    const year = String(movie.release_date || "").slice(0, 4);
    return `<article class="browse-card"><span class="browse-poster">${poster ? `<img src="${safe(poster)}" alt="${safe(movie.title)} poster" loading="lazy" decoding="async">` : ""}</span><h3>${safe(movie.title || "Untitled")}</h3><p>${Number(movie.vote_average || 0).toFixed(1)}${year ? ` · ${safe(year)}` : ""}</p></article>`;
  }
  function fill(selector, list) { $(selector).innerHTML = (list || []).map(card).join(""); }
  async function load() {
    try {
      const data = await request("/catalog");
      fill("#today-row", data.today);
      fill("#popular-row", data.popular);
      fill("#rated-row", data.top_rated);
      const feature = data.today?.[0];
      if (feature) {
        $("#hero-title").textContent = feature.title || "A little further in.";
        $("#hero-copy").textContent = feature.overview || "Films to find, revisit, and keep close.";
        if (feature.backdrop_path) $("#browse-hero").style.backgroundImage = `linear-gradient(90deg,#090a0c 0%,#090a0cb3 35%,transparent 100%),linear-gradient(0deg,#090a0c88,transparent 55%),url("${imageBase}w1280${feature.backdrop_path}")`;
      }
      $("#browse-status").textContent = "";
    } catch { $("#browse-status").textContent = "The collection is taking a moment to arrive."; }
  }
  $(".browse-main").addEventListener("click", (event) => {
    const button = event.target.closest(".row-next");
    if (button) $(`#${button.dataset.target}`).scrollBy({ left: innerWidth * .65, behavior: "smooth" });
  });

  const layer = $("#search-layer");
  const input = $("#search-input");
  function readRecent() { try { return JSON.parse(localStorage.getItem(key) || "[]").filter((v) => typeof v === "string").slice(0, 5); } catch { return []; } }
  function saveRecent(query) { try { localStorage.setItem(key, JSON.stringify([query, ...readRecent().filter((v) => v.toLowerCase() !== query.toLowerCase())].slice(0, 5))); } catch { /* Storage may be blocked. */ } }
  function renderRecent() { const items = readRecent(); $("#recent-list").innerHTML = items.length ? items.map((q) => `<button class="recent-item" type="button" data-query="${safe(q)}">${safe(q)}<span>↗</span></button>`).join("") : "<p>Your searches will gather here.</p>"; }
  function open() { layer.hidden = false; $("#search-results").hidden = true; renderRecent(); requestAnimationFrame(() => input.focus()); }
  function close() { layer.hidden = true; $("#search-open").focus(); }
  async function search(query) {
    const term = query.trim(); if (!term) return;
    saveRecent(term); renderRecent(); close(); $("#search-results").hidden = false; $("#results-list").textContent = "Searching…";
    try {
      const data = await request(`/search?q=${encodeURIComponent(term)}`);
      const results = (data.results || []).slice(0, 10);
      $("#results-list").innerHTML = results.map((m, i) => `<div class="result-row">${safe(m.title || "Untitled")}<span>${String(i + 1).padStart(2, "0")} · ${Number(m.vote_average || 0).toFixed(1)}</span></div>`).join("") || '<div class="result-row">No films found.</div>';
    } catch { $("#results-list").textContent = "Search is unavailable at the moment."; }
  }
  $("#search-open").addEventListener("click", open);
  $("#search-close").addEventListener("click", close);
  $("#search-scrim").addEventListener("click", close);
  $("#search-form").addEventListener("submit", (e) => { e.preventDefault(); search(input.value); });
  $("#recent-list").addEventListener("click", (e) => { const item = e.target.closest("[data-query]"); if (item) search(item.dataset.query); });
  $("#clear-recents").addEventListener("click", () => { try { localStorage.removeItem(key); } catch {} renderRecent(); });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
    if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { e.preventDefault(); open(); }
    if (e.key === "Escape" && !layer.hidden) close();
  });
  load();
})();
