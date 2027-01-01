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

  function stopAutoplay() { if (autoplayTimer) window.clearInterval(autoplayTimer); autoplayTimer = 0; }
  function startAutoplay() {
    stopAutoplay();
    if (document.hidden || !movies.length || !$("#search-layer").hidden) return;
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
    const rail = $("#thumb-rail");
    let buttons = [...rail.querySelectorAll(".thumb")];
    if (buttons.length !== movies.length) {
      buttons.forEach((button) => button.remove());
      movies.forEach((movie, i) => {
        const button = document.createElement("button");
        button.className = "thumb";
        button.dataset.index = String(i);
        button.setAttribute("aria-label", `Show film ${i + 1}: ${movie.title || "Untitled"}`);
        const image = posterUrl(movie);
        if (image) button.innerHTML = `<img src="${safe(image)}" alt="" loading="${i < 3 ? "eager" : "lazy"}" decoding="async">`;
        rail.append(button);
      });
      buttons = [...rail.querySelectorAll(".thumb")];
    }
    buttons.forEach((button, i) => {
      const selected = i === active;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-current", String(selected));
    });
    const selected = buttons[active];
    if (selected) $("#thumb-indicator").style.transform = `translate3d(${Math.max(0, selected.offsetLeft - 6)}px,0,0)`;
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
  const enterBrowse = () => { window.location.href = "/browse"; };
  $("#enter-browse").addEventListener("click", enterBrowse);
  $("#stage").addEventListener("click", (event) => {
    if (event.clientX >= window.innerWidth / 2 && !event.target.closest("button, a, input")) enterBrowse();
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
    if (Math.abs(dx) > 48 && $("#search-layer").hidden) select(active + (dx < 0 ? 1 : -1));
    touchX = null;
  }, { passive: true });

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
  loadToday();
})();
