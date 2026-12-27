# Shark Attack `64.6` (`WO-SA646-QA`, `t2987u`) — Security · Build Integrity Report

- **Verdict:** **PASS**
- **Target (read-only):** `/workspace/projects/shark-attack/dist/`
- **Date:** 2026-12-19 (America/New_York)
- **Door context cited:** `M-717410`, `M-606066`, `M-913912`
- **Artifacts written:**
  - `/workspace/projects/shark-attack/audit-b64v6/security-build/dist_SHA256SUMS.txt` (`6,478 B`, SHA-256 `7e4e03b84afa81f763c95f15371c78f4fc02a056ec540410fcf35dee9924a3aa`)
  - `/workspace/projects/shark-attack/audit-b64v6/security-build/security_b64v6_report.md`

---

## 1. File Count, Byte Size & Delta vs `64.5` (`M-913912`)

- **File count:** `67` files in `dist/` (matches `64.5` count of `67`).
- **Total byte size:** `13,838,760 B` (`+382 B` vs `64.5` `13,838,378 B`).
- **Delta vs `64.5`** (`/workspace/projects/shark-attack/audit-b64v5/security-build/dist_SHA256SUMS.txt`):
  - **Added:** `0`
  - **Removed:** `0`
  - **Unchanged:** `64 / 67` files (byte-identical, including all `26/26` `.glb` models, all `src/**/*.js`, `vendor/three/*`, `slimesplash/*`, `icons/*`, and `manifest.webmanifest`).
  - **Changed (`3 / 67`):**
    1. `app.css` (`22,687 B`): `0f433ae594389e515bc3f96505757c60c6931f4f118f42ce0bf1576d8428f773` -> `c168546cda3b41a458a2f56867e3e2cfc752e46e570189c331174e5a58b9ce80` (bottom-left `#tilt-pad` / bottom-right `#boost` control swap).
    2. `index.html` (`10,108 B`): `6fbdde4ae2ecbf2cc72b6890235f07fa8b9f757a530ec8883c317181012fb79d` -> `cadbcaf024fc683abc137164582c52c3bfe62086cf8f57c6933053a31d0e754c` (`<meta name="build" content="64.6">`, `?v=64.6` pins, control-swap comments).
    3. `sw.js` (`7,203 B`): `4e9d8e8291e57892999d30b9954ccc0b2180be5fbd17e508754ceab65863cab6` -> `81695c67e23d70e7fea23aa5a9f7b3f9e6db2baff23c2291306907005b4552f4` (`CACHE = "shark-attack-v64-6-3d"`).
- **Root vs `dist/` parity for changed files:** `index.html`, `app.css`, and `sw.js` are byte-identical between `/workspace/projects/shark-attack/` and `/workspace/projects/shark-attack/dist/`.

---

## 2. Service Worker, Cache-Busting, CSP, Update Button & Credits

- **Cache name (`dist/sw.js:4`):** `const CACHE = "shark-attack-v64-6-3d";` with `OWN_CACHE = /^(sharkattack-|shark-attack-)/` eviction in `activate` (`sw.js:105`) and `skipWaiting()` + `SKIP_WAITING` message support (`sw.js:99, 111–114`).
- **Precache parity (`dist/sw.js` `PRECACHE`):**
  - `67` entries total (`"./"` + `66` unique file paths), matching `66 / 66` non-`sw.js` files in `dist/`.
  - `26 / 26` `.glb` files present and matched.
  - `0` missing, `0` stale, `0` duplicates inside `PRECACHE`.
- **Version & `?v=64.6` pins (`dist/index.html`):**
  - `L11`: `<meta name="build" content="64.6">`
  - `L14`: `<link rel="stylesheet" href="app.css?v=64.6">`
  - `L210`: `<script type="module" src="src/main.js?v=64.6"></script>`
  - (`slimesplash/splash.css?v=1` and `slimesplash/splash.js?v=1` remain on `?v=1` as unchanged shared splash assets; no stale `?v=64.5` pins exist anywhere in `dist/`.)
- **CSP (`dist/index.html:7`):**
  - `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self'; connect-src 'self' blob:`
  - Valid `<meta>` CSP; no `frame-ancestors` directive; no external origins.
- **Visible Update button (`dist/index.html:40`):** `<button id="updb" type="button" class="btn btn-sm">Update</button>`.
- **Exact credits (`dist/index.html:44, 196`):** `Designed and created by SlimeTrail Productions` (both title and credits modal).

---

## 3. Leaks, Debug/Cheat Hooks, Ads/Trackers & XSS Regression Check

- **Leaks / suspicious filenames:** `0` (no `.map`, `.git`, test/spec/audit files, `.env`, secrets, backups, or private keys; `0` matches for credential/password patterns).
- **Debug/cheat hooks:** `0` in non-vendor code (only 1 minified match in unchanged `vendor/three/three.module.min.js`).
- **Ads / trackers / external URLs:** `0` ad or tracker SDKs/URLs (only 5 false-positive word matches on `"amplitude"` for wave/cetacean math in `underwater_zones_v2.json` and `src/engine/entities3d.js`); `0` `http(s)://` URLs outside `vendor/three/GLTFLoader.js` spec comments; `0` `WebSocket`/`XMLHttpRequest`/`sendBeacon` calls.
- **XSS regression check:**
  - `0` inline `on*=` event handlers in `dist/index.html`.
  - `0` `eval`/`new Function`/`document.write` in non-vendor code.
  - All `src/**/*.js` files (including the 4 previously audited `innerHTML` sites in `src/ui/overlays.js:100` and `src/ui/pick.js:68, 87, 109`) are byte-identical to `64.5` (`M-913912`), so `0` XSS regressions were introduced.

---

## 4. Checked vs. Not Checked

- **Checked (direct read-only inspection on `/workspace/projects/shark-attack/dist/`):**
  - Full 67-file SHA-256 inventory and byte-size tally, plus exact diff against `64.5` (`audit-b64v5/security-build/dist_SHA256SUMS.txt`).
  - Root vs `dist/` SHA-256 parity for all 3 changed files (`app.css`, `index.html`, `sw.js`).
  - Full `dist/sw.js` `PRECACHE` array parity (`66/66` files, `26/26` GLBs, `0` missing/stale/dups) and `CACHE`/`OWN_CACHE` eviction logic.
  - `dist/index.html` `<meta name="build">`, `?v=64.6` pins, `<meta>` CSP, `#updb` Update button, exact credits, and absence of inline `on*=` handlers.
  - Static scans across all `dist/` text files for leaks, debug/cheat hooks, ads/trackers, external URLs, and XSS sinks.
- **Not checked (outside this read-only static build-integrity gate):**
  - Live browser/S24 Ultra rendering, touch ergonomics of the swapped `#tilt-pad` / `#boost` controls, offline SW activation in a live browser, and runtime FPS/gameplay playtesting.

## 5. What Is New & Why It Beats `64.5`

- Clean, minimal 3-file delta (`app.css`, `index.html`, `sw.js`) implementing the `64.6` control swap (`WO-SA646-SWAP-CONTROLS`) with synchronized `<meta name="build" content="64.6">`, `?v=64.6` cache-busting, and `shark-attack-v64-6-3d` service-worker cache bump while preserving `64/67` files byte-for-byte and introducing zero security or packaging regressions.
