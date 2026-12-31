# Portfolio Website for Ankush Sharma

This is a modern, responsive portfolio website built with Rust (Axum) and deployed on Vercel. It features:
- Light and dark themes (auto and toggle)
- About, Projects, and Contact sections
- Automated dependency and security updates via Dependabot
- CI for build and test

## Local Development

1. **Update Rust toolchain:**
   ```sh
   rustup update stable
   rustup component add rust-src
   ```
2. **Run the server:**
   ```sh
   cargo run --manifest-path backend/Cargo.toml
   ```
   Visit [http://localhost:3000](http://localhost:3000)

## Deployment

Push to GitHub and connect to Vercel. Vercel will auto-build and deploy.

## Automated Maintenance
- Dependabot keeps dependencies up to date and secure.
- GitHub Actions CI ensures builds and tests pass.

---

**Design inspired by [natya.dev](https://natya.dev/).**

---

Feel free to fork and customize!
