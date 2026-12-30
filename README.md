# وَمِيض | WAMEED

Arabic RTL learning platform: six foreign languages, six programming
tracks, and a Quran section (reading/listening/tafsir only).
Live: https://wameed-3ko.pages.dev — full Arabic readme: `README-AR.md`.
Version in this repo: **S83** (27 Dec 2026). `index.html` is stored split
in `index-parts/` — see `REASSEMBLE.txt`. Mushaf pages, images, flags,
code logos, voice audio and icons are excluded from this repo and live
only in the Cloudflare deploy package.

## Deploy (Cloudflare Pages, direct upload)
This folder is the complete deploy package: `index.html` (the whole
app, single file — not split), `assets/` (604 mushaf `.svgz` pages,
images, flags, code logos, voice clips, workers), `sw.js`,
`manifest.webmanifest`, `_headers`, `_redirects`, `privacy.html`,
`package.json`, `wrangler.toml`.

Upload the folder (or its zip) to the Pages project `wameed`.
Hash routing means no redirect rules are needed. After deploying,
hard-refresh / check the service-worker cache version in `sw.js`
(`wameed-assets-vNNN-...`) so phones pick up the new build.

## Not in the Pages deploy
- `worker-tts.js` — source of the standalone Cloudflare Worker
  `wameed-ai` (AI + HQ TTS proxy). Deploy it separately as a Worker;
  uploading this folder to Pages does not update it. The Gemini key
  lives only as a Worker secret, never in this package.
- `functions/api/ai.js` — Pages Function kept for reference; direct
  upload does not deploy `functions/`, and the app calls the Worker.
- `backend/` — FastAPI auth backend, not hosted yet (see
  `backend/README.md`). Accounts are device-local until it is hosted
  and `WAMEED_API_BASE` in `index.html` points to it.

## Local preview
`npm start` (serves on :8080) or any static server. Note: the AI/TTS
Worker only accepts the production origin, so AI/HQ voice fall back
to local rules/device voice on localhost by design.
