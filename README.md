# MS Realtors property portal

A Cloudflare Worker. One file, `worker.js`, holds the whole portal: pages, logo, banner image,
login, listings, admin panel. Data lives in Cloudflare D1 (`ms-realtors-portal`).
Photos and videos go in an R2 bucket (see wrangler.toml; needs R2 enabled in Cloudflare).

Live address: https://portal.msrealtors.workers.dev

## Folder
- `worker.js`   the deployable file (generated from src/)
- `src/page.html`            design and screens (edit this to change the look)
- `src/worker.template.js`   server logic (login, listings, admin)
- `src/logo.webp`, `src/hero.webp`   images
- `build.py`    rebuilds worker.js from src/
- `wrangler.toml`, `schema.sql`

## Changing something
1. Edit files in `src/`.
2. Run `python3 build.py`.
3. Deploy the new `worker.js` (paste it in Workers & Pages > portal > Edit code, or push to GitHub
   if the repo is connected under Settings > Builds).

## Look and feel
Dark liquid-glass design with an animated background and a phone-style bottom tab bar on mobile. All styling lives in the `<style>` block of `src/page.html`.
