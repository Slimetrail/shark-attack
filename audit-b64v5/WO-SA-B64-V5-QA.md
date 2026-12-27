# WO-SA-B64-V5-QA — Shark Attack Build 64 · Version 5 (`64.5`) Assurance Gate Report

- **Verdict:** **SHIP**
- **Date:** 2026-12-18 (America/New_York)
- **Target:** `/workspace/projects/shark-attack/dist/` (`67` files, `13,838,378` B, `<meta name="build" content="64.5">`, `sw.js` `shark-attack-v64-5-3d`; strictly read-only, zero edits, zero pushes)
- **Door Reference:** `M-913912` (prior context: `M-606059`, `M-792442`, `M-606046`, `M-606048`)

## Seat Matrix (2/2 PASS)

| Seat | Verdict | Key Evidence | Report |
|---|---|---|---|
| `Security · Build Integrity` | **PASS** | `67/67` `dist_SHA256SUMS.txt` OK (`13,838,378` B); `sw.js` (`shark-attack-v64-5-3d`) `66/66` precache parity (`26/26` GLBs including all 4 deep-sea giants); `0` leaks/debug hooks/ads/XSS; valid CSP & exact credits `"Designed and created by SlimeTrail Productions"` | `audit-b64v5/security-build/security_build_report.md` (`3786fce3…`) |
| `QA · Playtest Simulation` | **PASS** | `915×412` DPR-2 WebGL2: `0` console/page/HTTP errors, `26/26` GLBs HTTP `200`, peak `21` draw calls (`<= 60`) & `89,660` tris (`<= 120k`) across Surface/L2/L3/Abyss; all 4 Phase-4 deep-sea giants present, animating smoothly (`11/11` frames), visually verified; V4 non-rescaling depth sizing intact; L1 safety (`0/184`); active deep predator hunting (`125/215/310 m`) | `audit-b64v5/playtest/playtest_report.md` (`SHA256SUMS.txt` `16/16` OK) |

## Direct Visual & Telemetry Verification (Themis)
- Visually inspected all 4 Phase-4 deep-sea giant captures (`audit-b64v5/playtest/05_giant_manta_915x412.png`, `06_giant_squid_915x412.png`, `07_sperm_whale_915x412.png`, `08_blue_whale_915x412.png`): gull-wing manta, crimson giant squid, sperm whale with lower-jaw teeth & sucker scars, and abyssal blue whale with throat pleats all render crisply and animate cleanly.
- Depth-band renderer budget (`915×412` DPR-2):
  - Surface (`2.4 m`): `21` calls / `49,278` tris
  - Layer 2 (`120.5 m`): `20` calls / `58,256` tris
  - Layer 3 (`200 m`): `17` calls / `49,112` tris
  - Abyss (`300 m`): `17` calls / `54,904` tris (global peak `21` calls, `89,660` tris during manta close-up)

## Non-Blocking Observations
1. `M-606059` `forceSinglePass` is not set on the transparent two-sided water/background-fish materials in `64.5` `dist/`, though live draw calls remain far under budget (`<= 21` vs `60` limit).
2. Headless SwiftShader ran at `~0.1×` real time, so natural dive reached `~46 m`; deep bands (`120.5–310 m`) were reached via disclosed page-session depth placement (zero repo edits).

## What Was Not Checked
- Real Samsung S24 Ultra hardware / 20-minute 60 fps thermal soak / audio / airplane-mode offline SW playback / live hosting HTTP headers.
- Live Layer 1 safety specifically between `46–96 m`, whether `deep_blue_whale` itself initiates chase, and Level 17+ behavior.
