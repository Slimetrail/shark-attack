# WO-SA646-QA (Functional Track): Shark Attack 64.6 Multi-Touch Steer + Boost Gate

QA · Functional Testing. Run on Sat Dec 19, 2026, 5:35–6:06 AM ET. Target was read-only: `/workspace/projects/shark-attack/dist/`.

## Verdict: PASS on function, with one cleanliness deviation

- **Multi-touch steer + boost: PASS.** With real Chrome touch input (CDP `Input.dispatchTouchEvent`) and with synthetic `PointerEvent`s, `#tilt-pad` (finger 1) and `#boost` (finger 2) were held at the same time. Neither control cancelled the other, and each one released on its own.
- **Sticky controls: PASS, 0 stuck.** Every release, cancel, blur, visibilitychange and drag-off-the-pad case ended clean.
- **Runtime cleanliness: deviation.** There were 0 console errors, 0 page errors and 0 HTTP responses >= 400. But each run logged 4 console **warnings**: Chromium WebGL `GPU stall due to ReadPixels`. They come from the headless SwiftShader driver, not from game code. The gate asked for 0 warnings, so this item is not a clean pass.
- **One gameplay observation (not an input defect):** in the CDP run, a left pad drag made while boost was held ran the shark into an obstacle. Boost switched off and speed fell to about 5 for a moment, even though the boost finger was still down (boostId stayed 14, snapBoostHeld stayed true). Boost came back by itself once the pad was released (speed 41.4). This looks like a collision/stun effect in the simulation, not one input cancelling the other. I did not confirm the stun value (stunS was not sampled).

## Read-only integrity
- git HEAD: `c8e48c03c41cd89d85aa399d9d146db066671eb5`
- dist/: 67 files, 13,838,760 B. No `dist/version.json`; the version comes from `index.html:11` `<meta name="build" content="64.6">`, `index.html:45` "Build 64 · Version 6", and `sw.js:8` cache `shark-attack-v64-6-3d`.
- SHA-256 of all dist/ files, before vs after: identical (`dist_sha256_before.txt` and `dist_sha256_after.txt`, both sha256 `6ebb67e5…6212`). `git status` shows no changes under dist/.
- The state hook was added only in memory: a Playwright route appended `window.__qa` to `src/main.js`. Nothing was written to dist/.
- Local server: `127.0.0.1:8969`.

## Source citations (dist/)
- `index.html:132` `#tilt-pad` (bottom-left per comment at :131); `index.html:142` `#boost` (bottom-right per comment at :141).
- `app.css:759-773` `#boost` is `position:fixed; right:…; bottom:…`; `app.css:974-985` `.tilt-pad` is `position:fixed; left:…; bottom:…`.
- Input uses **PointerEvents only**. There are no touchstart/touchend/touchcancel listeners anywhere in `src/`.
- `src/game/input.js:60` `_steerId`, `:69` `_boostId`, `:74` `_tiltId`: separate pointer IDs for each control.
- `input.js:133-138` window-level `pointerup`/`pointercancel` fallback. `:148-153` boost listeners (pointerdown/up/cancel/lostpointercapture). `:155-161` tilt-pad listeners (pointerdown/move/up/cancel/lostpointercapture). `:167` blur → `flush()`. `:173-174` visibilitychange → `flush()` when hidden.
- `input.js:241-243` `_switchSource` never drops a held #boost or #tilt-pad finger. `:273-293` `flush()` clears everything, including the tilt pad (`_clearTilt` `:303-309`).
- `input.js:350-365` tilt down: ignores a second finger and captures the pointer. `:367-370` tilt move only reacts to its own id. `:372-376` tilt end only reacts to its own id.
- `input.js:431-450` boost down (own id, `_boostEdge`). `:452-456` boost end only reacts to its own id.
- `input.js:626-630` hold >= 250 ms arms breach. `:659-665` the tilt pad has steering priority while held. `:706-712` `boostHeld = _boostId !== null || keys || pad`.
- `src/game/simulation.js:723-728` boost runs while `boostHeld`, unless airborne, stunned or locked. `:731-732` boost drains stamina.

## Live telemetry (915×412, DPR 2, hasTouch)
Full data is in `telemetry_b64v6.json` (runs `cdp_touch` and `synthetic_pointer`).

### Layout
- `#tilt-pad`: x 16, y 286, 112×112, right edge 128, bottom edge 398. Visible, pointer-events auto, and it is the topmost element at its centre. Bottom-left: yes.
- `#boost`: x 837, y 334, 64×64, right edge 901, bottom edge 398. Visible and interactive. Bottom-right: yes.

### Individual controls (CDP real touch; synthetic results were equivalent)
- Idle baseline: dx 0, dy 0 over 600 ms.
- Pad right: tiltMoveX +1, drive 1, knob `translate3d(33px,0,0)`. vx went 0 → 2.83 → 6.48, dx +0.57 over 600 ms.
- Pad left: tiltMoveX −1, vx went +2.53 → −1.99 → −6.02, dx −0.52.
- Pad up: tiltMoveY −1 (screen up), vy +5.39 → +10.80, dy +0.98, and the shark went airborne.
- Pad down: tiltMoveY +1, dy −0.51.
- After every release: tiltId null, vector 0,0, knob reset.
- Boost tap (~80 ms): boostId set, boostActive true, speed 0.43 → 17.08.
- Boost hold: speed 1.71 → 29.15 (400 ms) → 34.12 (800 ms), breach armed (button class `on active breach`). The input cleared on release. boostActive stayed true briefly after release because of the tap-burst tail, while stamina kept draining.

### Simultaneous multi-touch
CDP touch IDs: Chrome renumbers them to 6–32. Synthetic pointerIds were 1 (pad) and 2 (boost). The IDs were always distinct.
- **Pad (finger 1) right, then boost (finger 2), release boost first (CDP):**
  - Both held: tiltId 12 and boostId 13, tiltMoveX +1, steerActive true, boostHeld true, boostActive true. Speed 3.02 (pad only) → 32.80 → 39.51, dx +3.84.
  - After releasing boost 2: boostId null, boostHeld false. Tilt 12 still held with tiltMoveX +1, dx +2.10 more.
  - After releasing pad 1: all clean.
- **Boost 2, then pad 1 left, release pad first (CDP):**
  - Boost only: speed 33.41, boostActive true.
  - Both held: tiltId 15 and boostId 14, tiltMoveX −1. Boost input still held, but boostActive went false for a moment (the obstacle hit described above).
  - After releasing pad 1: tilt cleared, boostId 14 still held, boostActive true again, vx −41.40 → −43.98.
  - After releasing boost 2: all clean.
- **Same case, synthetic PointerEvents:** both held: tiltId 1 and boostId 2, tiltMoveX −1, boostHeld true, boostActive true, speed 30.79 → 41.18 → 41.57. After releasing the pad, boost 2 stayed held and boostActive stayed true (speed 41.78 → 41.89). After releasing boost, all clean.
- **Pad right then boost, release boost first, synthetic:** both held: tilt 1 and boost 2, speed 25.01 → 33.17, boostActive true. After releasing boost, the pad stayed active (tiltMoveX +1, steerActive true). All clean at the end.
- Proof screenshot: `proof_simultaneous_steer_boost.png`. The pad knob is pushed right and the boost button shows BREACH/active.

### Release / cancel matrix (0 sticky in every case)
"Clean" means tiltId, boostId and steerId are null, the tilt vector is 0,0,0, breach is not held, and the knob is reset.

| Case | CDP real touch | Synthetic PointerEvent |
|---|---|---|
| pad pointerup / touchend | clean | clean |
| boost pointerup / touchend | clean | clean |
| pad cancel (touchcancel / pointercancel) | clean | clean |
| boost cancel | clean | clean |
| multi-touch cancel (cancels all fingers) | clean | n/a |
| multi: pointercancel on pad 1 only | n/a | pad cleared, boost 2 correctly still held |
| multi: pointercancel on boost 2 only | n/a | boost cleared, pad 1 correctly still held (moveX 1) |
| pad / boost / multi window blur | clean / clean / clean | clean / clean / clean |
| pad / boost / multi visibilitychange hidden | clean / clean / clean | clean / clean / clean |
| pad dragged off the pad, then released (window fallback) | clean | clean |

The single-finger pointercancel cases left the other finger's control active, which is correct independent handling.

### Console / page / HTTP
For each run: console errors 0, page errors 0, HTTP >= 400 0, failed requests 0, console warnings 4 (all `GPU stall due to ReadPixels`, WebGL driver performance warnings). No `willReadFrequently` warning.

## Checked vs not checked
Checked:
- Source wiring and layout.
- Individual pad steering in 4 directions.
- Individual boost tap and hold.
- Simultaneous multi-touch in both orders, with each finger released independently.
- The release, cancel, blur, visibilitychange and off-element release matrix.
- Console, page and HTTP errors.
- dist/ integrity before and after.

Not checked:
- A real Samsung S24 Ultra device (headless Chrome only).
- `lostpointercapture` as a standalone case: it is bound to the same handler as pointerup/cancel, but I did not run it separately because of the time limit.
- Gamepad and keyboard combinations.
- Boost under stun, confirmed directly (stunS was not sampled).
- Portrait orientation.

## Proposed Door lesson
- **Problem:** The multi-touch gate needed live internal input and player state, but dist/ exposes no debug hook, and CDP touch dispatch was very slow and stalled under SwiftShader.
- **Attempt:** I exposed state in memory with a Playwright route that appended `window.__qa` to `main.js`. I drove input two ways, CDP touch and synthetic PointerEvents, and wrote partial results to disk during the run.
- **Result:** dist/ hashes were unchanged. Both input methods agreed on multi-touch independence and 0 sticky controls. `boostActive` dipped once during a collision even though boost was still held, which could be misread as an input failure.
- **Lesson:** Check input state (pointer IDs, held flags) separately from simulation output (`boostActive`, speed). Simulation output can drop because of stun, airborne or collisions. Also, the browser assigns its own CDP touch IDs, so check that IDs are distinct rather than expecting the literal values 1 and 2.
