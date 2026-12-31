(() => {
  "use strict";
  const api = (window.REEL_API_BASE || "").replace(/\/$/, "");
  const imageBase = "https://image.tmdb.org/t/p/";
  const $ = (selector) => document.querySelector(selector);
  const safe = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const year = (date = "") => String(date).slice(0, 4);

  async function request(path) {
    const response = await fetch(`${api}/api${path}`, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
  }

  function card(movie, index = 0) {
    const poster = movie.poster_path ? `${imageBase}w342${movie.poster_path}` : "";
    return `<article class="film" style="animation-delay:${Math.min(index * 28, 220)}ms">
      <span class="film-art">${poster ? `<img src="${safe(poster)}" alt="${safe(movie.title)} poster" loading="lazy" decoding="async">` : ""}</span>
      <span class="film-title">${safe(movie.title || "Untitled")}</span>
      <span class="film-meta"><b>★ ${Number(movie.vote_average || 0).toFixed(1)}</b><span>${safe(year(movie.release_date))}</span></span>
    </article>`;
  }

  function renderMovies(movies, target, limit = 12) {
    $(target).innerHTML = movies.slice(0, limit).map(card).join("");
  }

  async function loadHome() {
    const state = $("#load-state");
    try {
      const data = await request("/home");
      const movies = data.trending || data.popular || [];
      if (movies.length) {
        const pick = movies[0];
        $("#feature-title").textContent = pick.title || "A film for tonight";
        $("#feature-overview").textContent = pick.overview || "A story to take you somewhere else for a while.";
        $("#feature-meta").innerHTML = `<strong>★ ${Number(pick.vote_average || 0).toFixed(1)}</strong>${safe(year(pick.release_date))}`;
        if (pick.backdrop_path) $("#feature-image").style.backgroundImage = `url("${imageBase}w1280${pick.backdrop_path}")`;
      }
      renderMovies(movies, "#movie-grid");
      state.textContent = "";
    } catch {
      $("#feature-title").textContent = "The evening is yours";
      $("#feature-overview").textContent = "Search for a familiar favorite or find a new story to spend the night with.";
      state.textContent = "Movie picks will appear here when the API is connected.";
      state.classList.add("error");
    }
  }

  const dialog = $("#search-dialog");
  const input = $("#search-input");
  const openSearch = () => { dialog.showModal(); requestAnimationFrame(() => input.focus()); };
  $("#search-open").addEventListener("click", openSearch);
  $("#search-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); openSearch(); }
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); openSearch(); }
  });

  $("#search-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    dialog.close();
    const section = $("#search-results");
    const grid = $("#results-grid");
    section.hidden = false;
    $("#results-title").textContent = query;
    grid.innerHTML = '<p class="load-state">Looking through the collection…</p>';
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const data = await request(`/search?q=${encodeURIComponent(query)}`);
      const movies = data.results || [];
      grid.innerHTML = movies.length ? movies.slice(0, 18).map(card).join("") : '<p class="load-state">No films found for that search.</p>';
    } catch {
      grid.innerHTML = '<p class="load-state error">Search is unavailable. Check the API connection.</p>';
    }
  });
  $("#clear-search").addEventListener("click", () => { $("#search-results").hidden = true; $("#results-grid").replaceChildren(); $("#collection").scrollIntoView({ behavior: "smooth" }); });
  loadHome();
})();
