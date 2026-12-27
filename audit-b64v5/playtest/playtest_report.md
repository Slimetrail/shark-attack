# Shark Attack Build 64 · Version 5 (`64.5`) — Live WebGL2 & Deep-Sea Giants Gate (`WO-SA-B64-V5-QA`)

- **Date:** 2026-12-18, final run finished 23:39 ET
- **Role:** QA · Playtest Simulation (Themis / Assurance)
- **Target:** `/workspace/projects/shark-attack/dist/` — read-only. Before and after the run: **67 files, 13,838,378 B**, tree SHA-256 `d1b36a9c…067d` (unchanged). `sha256sum -c` against `security-build/dist_SHA256SUMS.txt`: **67/67 OK**. Build meta `64.5`.
- **Viewport:** headless Chrome, **915×412, DPR-2** (canvas 1601×721 backing store). WebGL2 confirmed: `gl instanceof WebGL2RenderingContext === true`, `WebGL 2.0 (OpenGL ES 3.0 Chromium)`, ANGLE SwiftShader.
- **Door context cited by Themis:** `M-606059`, `M-792442`, `M-606046`, `M-606048` (forwarded in the work order; I did not query Door).
- **Runtime instrumentation (disclosed):** `dist/` has no debug hooks. Playwright route interception added, in the browser only, `window.__qaSim` / scene / renderer references, a WebGL2 draw counter, a camera-framing override used only for the giant close-ups, and a test-only override of `_endRun` so the Size-1 player could survive deep-predator contact long enough to observe. No file on disk was changed. Service workers were blocked so every asset request reached the local HTTP server.

## Overall verdict: **PASS** (with 3 non-blocking observations)

All required gates passed on measured evidence: 0 console errors, 0 page errors, 0 HTTP 4xx/5xx, 26/26 GLBs HTTP 200, draw calls ≤ 21 and triangles ≤ 89,660 in every band, all 4 Phase-4 giants spawned, rendered and animated, giant/predator lengths stayed fixed while the player moved across depth bands, 0 lethal predators or giants in Layer 1 (< 96 m), and deep predators actively chased and closed on the player at ≥ 96 m.

## 1. Live WebGL2 budget & cleanliness (915×412 DPR-2)

| Band | Player depth | Three.js calls (max) | Three.js tris (max) | WebGL2 hook calls (max) | WebGL2 hook tris (max) | ≤60 / ≤120k | Screenshot |
|---|---|---|---|---|---|---|---|
| Surface | 2.4 m | 21 | 49,278 | 0 (hook missed this window) | 0 | PASS | `01_surface_915x412.png` |
| Layer 2 | 120.49 m | 20 | 58,256 | 20 | 58,256 | PASS | `02_layer2_915x412.png` |
| Layer 3 | 200 m | 17 | 49,112 | 17 | 49,112 | PASS | `03_layer3_915x412.png` |
| Abyss | 300 m | 17 | 54,904 | 17 | 50,920 | PASS | `04_abyss_915x412.png` |

- Peak across the giant close-ups: **20 calls / 89,660 tris** (manta close-up). Still within budget.
- Cleanliness over the whole run: **0** console errors, **0** page errors, **0** HTTP 4xx/5xx (65 responses). One console warning: "Service Worker registration blocked by Playwright", which the test setup caused.
- **GLBs: 26/26 requested, 26/26 HTTP 200**, none missing. All giant pools report GLB geometry (`isGLB: true`), and each giant rendered as 1 visible instance.
- **`M-606059` forceSinglePass:** the budget holds, but the flag is **not** set on the game's transparent DoubleSide materials. The surface water `MeshStandardMaterial` and `SA_ParallaxBgFish` (`MeshBasicMaterial`) both have `forceSinglePass: false`. Only one ShaderMaterial has it true, and that mesh was hidden. The comment at `entities3d.js:96-98` describes the double-pass cost, and the budget code counts it (`materialPassMul`), but nothing applies the fix. It does not break the budget here (peak 21 calls). See observation O3.

## 2. Phase-4 deep-sea giants

Source rules (`dist/src/game/simulation.js`): `PHASE4_DEEP_GIANTS` lines 113–118; `phase4GiantLengthM` lines 122–131 (abyss scaling `base * (18 + (depth−260)·0.14) / 18` from 260 m); `_maintainPhase4DeepGiants` lines 1135–1180; per-species ceilings lines 1319–1328 (manta ≥ 96 m, squid and sperm whale ≥ 160 m, blue whale ≥ 260 m). Render pools and swim shaders are in `dist/src/engine/entities3d.js` lines 159–163 and 390–394. Note: `dist/src/render/renderer3d.js` does not exist; the 3D renderer lives in `dist/src/engine/` (`entities3d.js`, `renderer.js`, `index.js`).

| Giant | Spawn depth / length (live) | Rule band | Swim shader | swimPhase Δ over 12 frames | GPU `uSwimTime` Δ | Instance matrix changes | Rendered scale | Screenshot |
|---|---|---|---|---|---|---|---|---|
| `deep_giant_manta` | 140.57 m / 7.215 m | 96–160 m, 6–8 m ✔ | manta_glide | +2.750 | +0.550 | 11/11 | 1.1628 | `05_giant_manta_915x412.png` |
| `deep_giant_squid` | 163.15 m / 14.317 m | ≥160 m, 14–22 m ✔ | tentacle_pulse | +2.500 | +0.500 | 11/11 | 1.0226 | `06_giant_squid_915x412.png` |
| `deep_sperm_whale` | 178.24 m / 24.315 m | ≥160 m, 18–26 m ✔ | cetacean_fluke | +2.750 | +0.550 | 11/11 | 1.3508 | `07_sperm_whale_915x412.png` |
| `deep_blue_whale` | 268.22 m / 37.347 m | ≥260 m, 28–40 m ✔ | cetacean_fluke | +2.750 | +0.550 | 11/11 | 1.3338 | `08_blue_whale_915x412.png` |

- All 4 giants were alive at the same time during the giant checks (max alive = 4).
- **Animation: PASS for all 4.** The swim deformation runs in the vertex shader from `uSwimTime`. Over 12 consecutive rendered frames, the GPU uniform advanced by 0.50–0.55, swimPhase advanced by 2.5–2.75, and the instance matrices changed on 10–11 of 11 frame steps. No giant was frozen or in a T-pose. Paired frames are saved as `anim_0[5-8]_*.png`.
- **Visual inspection (Read):**
  - Manta: centre frame, unobstructed. It is seen mostly edge-on, with one wing hanging down as a triangle and the tail trailing. It reads as a ray, but the wingspan is foreshortened (O1).
  - Squid: fully in frame, red mantle, eye and trailing tentacles clearly visible.
  - Sperm whale: fully in frame, long dark body with the blunt head at the left. It is dark against the deep background but readable. "PREDATOR NEAR" HUD shown.
  - Blue whale: fully in frame, long blue-grey body. A giant manta is also visible at the top right.
  - None of the giant shots is blank, and none shows a game-over overlay.

## 3. V4 non-rescaling real-world depth sizing

The player was moved through depths 125 → 150 → 110 → 200 → 240 → 170 → 300 → 340 → 215 → 125 m (player length 2.35 m throughout). Every tracked deep entity kept a constant `lengthM`:

| Entity | Samples | lengthM min–max | Constant | Player depth range |
|---|---|---|---|---|
| deep_giant_manta #431 | 6 | 6.888–6.888 | yes | 110–240 m |
| deep_giant_squid #432 | 6 | 18.912–18.912 | yes | 110–240 m |
| deep_sperm_whale #433 | 6 | 24.616–24.616 | yes | 110–240 m |
| deep_blue_whale #499 | 7 | 28.766–28.766 | yes | 125–340 m |
| deep_blue_whale #203 | 2 | 37.347–37.347 | yes | 125–150 m |
| predator_mosasaur #202 | 7 | 16–16 | yes | 110–300 m |
| predator_plesiosaur #430 / #497 | 7 / 7 | 12–12 | yes | 110–340 m |
| predator_ichthyosaur #330 / #498 | 10 / 6 | 16.985 / 19.494 | yes | 110–340 m |

Abyss-scaled respawns follow the depth formula: squid 34.157 m at ~340 m, sperm whale 35.991 m at 343 m. **PASS.**

## 4. Layer 1 safety (< 96 m)

- Natural keyboard descent (ArrowDown + Shift boost) from 2.4 m: **154 samples**, all with the player < 96 m. It reached 45.8 m only, because the simulation clock ran at about 0.1× wall time under SwiftShader.
- Across those samples: **0** lethal predators with top hitbox edge < 96 m, **0** lethal centres < 96 m, **0** giants in Layer 1.
- After returning to Layer 1 from the abyss: **30 samples**, player depth ≤ 39.7 m. **0** deep-below patrol members or giants present, **0** lethal top edges < 96 m, **0** chasing.
- **PASS** for the sampled depths. The 46–96 m part of Layer 1 was **not sampled live**; there the result rests on the leash code (`simulation.js:1305-1328`) only.

## 5. Active deep predator hunting (≥ 96 m)

The player was held still at each depth for 25 samples:

| Player depth | Hunter | Distance first → min | Closed | chase timer max | telegraph max |
|---|---|---|---|---|---|
| 125 m (Layer 2) | deep_giant_manta #574 | 19.22 → 10.39 m | 8.83 m | 2.17 s | 2.42 s |
| 215 m (Layer 3) | deep_giant_squid #575 | 13.79 → 1.34 m | 12.45 m | 2.27 s | 2.48 s |
| 215 m (Layer 3) | predator_mosasaur #573 | 20.14 → 11.42 m | 8.72 m | 2.27 s | 2.48 s |
| 310 m (Abyss) | predator_mosasaur #640 | 22.94 → 14.15 m | 8.79 m | 1.93 s | 2.17 s |
| 310 m (Abyss) | predator_ichthyosaur #667 | 24.27 → 15.14 m | 9.13 m | 1.93 s | 2.17 s |
| 310 m (Abyss) | deep_sperm_whale #694 | 27.31 → 23.89 m | 3.42 m | 0 | 0 |

- **PASS:** deep predators detect and pursue the player at ≥ 96 m. The manta hunted in Layer 2 and the squid in Layer 3.
- The blue whale (#499) did not chase in these windows (distance ~47–52 m). At most `DEEP_BELOW_MAX_ATTACKERS = 2` patrol members hunt at once (`simulation.js`), so this is consistent with the design, but blue-whale hunting itself was **not observed**.
- In earlier runs without the test override, the player was eaten by a larger predator in deep water ("Gulp! Eaten by a larger predator."), which also shows the deep predators are lethal on contact.

## Observations (non-blocking)
- **O1:** The giant manta renders mostly edge-on in the side-view camera. Its wings span the Z axis, so the wingspan reads as a narrow profile with one wing triangle. It is identifiable but not a clear top/three-quarter manta silhouette.
- **O2:** In headless SwiftShader the simulation clock advanced at about 0.1× wall time (sim 3.85 s over ~32 s wall). The natural dive reached only ~46 m in the time budget, so the Layer 2, Layer 3 and Abyss band captures and the giant checks used runtime depth placement of the player (disclosed). The giants themselves spawned through the normal `_maintainPhase4DeepGiants` logic; none were injected.
- **O3:** `M-606059` `forceSinglePass` is not applied to the transparent DoubleSide water plane or parallax background fish. The budget still passes (peak 21 calls / 89,660 tris).

## Screenshots (all visually inspected with Read)
- `01_surface_915x412.png`: surface, sailboat, paddle-boarders, shark at the waterline, turtles, squid prey, god rays.
- `02_layer2_915x412.png`: Layer 2 at ~120 m, player shark, tuna, octopus.
- `03_layer3_915x412.png`: Layer 3 at 200 m, darker water, tuna schools.
- `04_abyss_915x412.png`: Abyss at 300 m, very dark, fish schools visible. The player shark is not clearly visible in this frame.
- `05_giant_manta_915x412.png`, `06_giant_squid_915x412.png`, `07_sperm_whale_915x412.png`, `08_blue_whale_915x412.png`: giant close-ups (camera centred on the giant and pulled back to fit its length).
- `anim_05…anim_08_*.png`: second frame of each giant, about 300 ms later.

## Checked vs Not Checked
- **Checked:** WebGL2 context; console, page and HTTP errors; 26/26 GLB HTTP status and pool binding; draw calls and triangles (Three.js info and WebGL2 hook) in Surface, Layer 2, Layer 3 and Abyss; forceSinglePass flags on transparent DoubleSide materials; source spawn, length, ceiling and pool rules for the 4 giants; live spawn depth and length of each giant; per-giant animation over 12 frames; visual inspection of all 8 screenshots; length constancy across depth changes; L1 safety (< 46 m sampled); deep hunting at 125, 215 and 310 m; dist/ unchanged.
- **Not Checked:** physical Samsung S24 Ultra performance or 20-minute 60 fps soak; live Layer 1 safety between 46 and 96 m; blue whale chase behaviour specifically; audio; offline play through the service worker (blocked for the test); Level-17+ behaviour.

## Door lesson for Themis
On Shark Attack 64.5 the WebGL2 budget held in every band (peak 21 calls / 89,660 tris), all 4 Phase-4 giants spawned in their depth bands at real-world lengths and animated, and deep predators hunted at ≥ 96 m. But the `M-606059` `forceSinglePass` flag is not actually set on the transparent DoubleSide water and parallax-fish materials, so budget passes should be confirmed from live draw counts rather than from the presence of the fix. Headless SwiftShader also ran the simulation clock at about 0.1× wall time, so deep-band checks needed disclosed runtime depth placement.
