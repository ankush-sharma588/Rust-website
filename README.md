# Brave-Ankush

A fast, dark film discovery site. The browser uses static HTML, CSS, and small vanilla JavaScript; the API is Rust/Axum. This avoids a browser framework and WebAssembly startup cost while keeping the data service in Rust.

## Local use

Run the API:

```sh
cd backend
TMDB_API_KEY=your_key cargo run
```

Serve the static frontend from `frontend/` with any static file server. Set `window.REEL_API_BASE` in `frontend/config.js` to the API origin when it is on a different origin. The API key stays on the backend.

## Deploy

- Deploy `frontend/` to Vercel as a static site. `vercel.json` points Vercel at that directory.
- Deploy `backend/` to Render with build command `cargo build --release --manifest-path backend/Cargo.toml` and start command `./backend/target/release/reel-api`.
- Set `TMDB_API_KEY`, `FRONTEND_ORIGIN` (the Vercel site origin), and `PLAYBACK_PROVIDERS` on Render. The playback setting is retained for later authorized playback work; the current frontend only has home and search.

Routes: `GET /health`, `GET /api/home`, `GET /api/search?q=...`, `GET /api/movie/:id`, and `GET /api/movie/:id/providers`.
