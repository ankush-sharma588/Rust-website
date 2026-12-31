// Local preview uses Axum on port 3000; Vercel uses the deployed Render API.
window.REEL_API_BASE = window.REEL_API_BASE || ((location.hostname === "localhost" || location.hostname === "127.0.0.1") ? "http://localhost:3000" : "https://brave-ankush-api.onrender.com");
