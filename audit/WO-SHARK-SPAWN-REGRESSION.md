# WO-SHARK-SPAWN-REGRESSION — Shark Attack spawn/spacing fix regression

QA · Regression Testing. Run Thursday Dec 24, 2026, about 5:02–5:35 PM ET.

## Overall verdict: **FAIL**

The census numbers pass: 0 overlap and 0 duplicate pair-frames on every seed, including the spawn frame and the frame right after each spawn call. Spawn counts are within ±5% of baseline. The visual pass fails: **twin sailboats are still on screen**. In the browser play run (seed 1, Tiger Shark, about 203 s of sim time), sailboats show up as close side-by-side pairs with an edge gap of about 2.0–2.5 m. This happens in 39 of the 40 periodic in-play screenshots (f01–f39). The headless census agrees: 71,248 of 288,000 natural frames (24.7%) have 2 or more sailboats in view, and 32,359 of those frames have a sailboat pair with an edge gap under 3 m. The convoy metric is also not zero: convoy_z finds 12,216 of 288,000 natural frames (4.2%) with a convoy.

| Check | Verdict |
|---|---|
| 1. Soak census (overlap/dup, counts, code citations) | PASS on overlap, duplicates and counts. Convoy metric is not zero (see below). |
| 2. Visual pass in play | **FAIL**: twin sailboat pairs |
| 3. No regressions (joystick, boost, cards, story, studio intro, errors) | PASS |

## Build under test
- Repo `/workspace/projects/shark-attack/`, HEAD `f51670817189364626f5df86392c76a80a292340`.
- `src/game/simulation.js` and `dist/src/game/simulation.js` sha256 `95f64d213defa15b61c8f46c199cb231b6e56e9daa4f860127db976267d71ee8` (checked before and after).
- The census and browser runs used copies in `/workspace/scratch/wo-shark-spawn-regression/` (`game/`, `dist/`). The copied simulation.js files hash to `95f64d21…`.
- Pre-existing uncommitted working-tree changes were left alone: `app.css`, `index.html`, `sw.js`, icons, `src/**`, splash files and vendor files are modified; `assets-v2/env/*.png` and `assets-v2/ui/title_shark_attack_v2.png` are deleted; there are untracked files. `git status --short` lists 78 entries.
- **External change during the run:** at 5:08:53 PM ET another process changed `index.html`, `dist/index.html`, `sw.js` and `dist/sw.js`. The build label went from 64.6 to 64.7, the `?v=` query strings changed, and the SW cache name went from `shark-attack-v64-9-3d` to `shark-attack-v64-10-3d`. I did not make this change. My browser runs served the `dist/` copy I made before it, which is Build 64 Version 6. The simulation file did not change.

## Check 1 — Soak census: PASS (numbers), convoy residual noted

Method: Physics' `census_all.mjs`, `convoy.mjs` and `convoy_z.mjs`, copied unchanged and run against the copied game. I also wrote `qa_census.mjs`. It uses the same mulberry32 seeds 1–20, 240 s at 60 Hz, and the same steering. It adds three things: it scans the state right after `resetRun` (the initial spawn frame, 4 vessels), it scans right after every `_spawnSurfaceVessel` call returns, and it reports per seed. Overlap means edge gap = |dx| − (lenA+lenB)/2 < −1e-6. Duplicate means |dx| < 0.01 or a repeated id. This matches the Physics tools.

### Totals (rerun by me)
| scenario | swimmer | surfer | sailboat | large_ship | tanker | overlap pair-frames | dup pair-frames | restarts |
|---|---|---|---|---|---|---|---|---|
| natural, 20 seeds | **201** | **212** | **292** | 0 | 0 | **0** | **0** | 0 |
| 120 m (big), 5 seeds | **30** | **30** | **20** | **5** | **5** | **0** | **0** | 0 |
| 320 m (tanker), 5 seeds | **5** | **10** | **5** | **5** | **5** | **0** | **0** | 0 |

`census_all.mjs` gave the same totals and the same 0/0.

- Natural vs baseline 208/216/282: swimmer 201 (−7, **−3.365%**), surfer 212 (−4, **−1.852%**), sailboat 292 (+10, **+3.546%**). All three are within ±5% (allowed ranges 197.6–218.4, 205.2–226.8, 267.9–296.1). These match Hephaestus's claimed 201/212/292.
- The "plus 5/5" categories are **large_ship (cargo) / tanker**. 120 m gives 30/30/20 + 5/5 and 320 m gives 5/10/5 + 5/5. Both match.
- Spawn-frame coverage (M-606185): the initial post-reset frame had 0 overlap and 0 duplicates on all 30 runs. The scan right after each spawn call found 0 overlap and 0 duplicates. `_spawnSurfaceVessel` calls `_separateSurfaceVessels()` at line 720 before it returns, and returns without adding anything when no free spot exists (line 699).
- Smallest edge gap seen: 0.149 m (120 m, seed 3). It is positive, so there is no overlap.

### Comparison with the reference files (those files were not used as results)
| source | natural sw/su/sa | natural overlap / dup | big | big overlap/dup | tanker | tanker overlap/dup |
|---|---|---|---|---|---|---|
| baseline-census.txt "prefix" | 198/210/342 | 1,108,868 / 796 | 30/30/20+5/5 | 150,381 / 42 | 5/10/5+5/5 | 22,173 / 3 |
| baseline-census.txt "spacing" | 222/249/284 | 6 / 0 | 15/20/13+5/5 | 0 / 0 | 5/10/5+5/5 | 0 / 0 |
| final-census.txt "after_retune" (the 208/216/282 baseline) | 208/216/282 | 2 / 0 | 30/30/20+5/5 | 0 / 0 | 5/10/5+5/5 | 0 / 0 |
| variety-census.txt "variety" | 201/212/292 | 0 / 0 | 30/30/20+5/5 | 0 / 0 | 5/10/5+5/5 | 0 / 0 |
| **my rerun of live 95f64d21** | **201/212/292** | **0 / 0** | **30/30/20+5/5** | **0 / 0** | **5/10/5+5/5** | **0 / 0** |

### Per-seed table

**Natural**

| seed | swimmer | surfer | sailboat | large_ship | tanker | overlap pair-frames | dup pair-frames | initial-frame overlap | overlap right after spawn call | min edge gap (m) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 18 | 17 | 23 | 0 | 0 | 0 | 0 | 0 | 0 | 0.188 |
| 2 | 18 | 11 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 0.196 |
| 3 | 8 | 11 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0.2 |
| 4 | 6 | 10 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0.23 |
| 5 | 6 | 7 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0.183 |
| 6 | 12 | 14 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0.225 |
| 7 | 13 | 14 | 18 | 0 | 0 | 0 | 0 | 0 | 0 | 0.195 |
| 8 | 8 | 8 | 12 | 0 | 0 | 0 | 0 | 0 | 0 | 0.183 |
| 9 | 16 | 19 | 29 | 0 | 0 | 0 | 0 | 0 | 0 | 0.19 |
| 10 | 15 | 13 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0.187 |
| 11 | 2 | 5 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0.201 |
| 12 | 5 | 6 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0.226 |
| 13 | 13 | 11 | 18 | 0 | 0 | 0 | 0 | 0 | 0 | 0.206 |
| 14 | 7 | 8 | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 0.197 |
| 15 | 8 | 9 | 13 | 0 | 0 | 0 | 0 | 0 | 0 | 0.202 |
| 16 | 6 | 6 | 12 | 0 | 0 | 0 | 0 | 0 | 0 | 0.159 |
| 17 | 17 | 13 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0.193 |
| 18 | 12 | 15 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 0.224 |
| 19 | 1 | 4 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0.24 |
| 20 | 10 | 11 | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0.2 |

**120 m**

| seed | swimmer | surfer | sailboat | large_ship | tanker | overlap pair-frames | dup pair-frames | initial-frame overlap | overlap right after spawn call | min edge gap (m) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 6 | 6 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0.171 |
| 2 | 6 | 6 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0.21 |
| 3 | 6 | 6 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0.149 |
| 4 | 6 | 6 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0.198 |
| 5 | 6 | 6 | 4 | 1 | 1 | 0 | 0 | 0 | 0 | 0.163 |

**320 m**

| seed | swimmer | surfer | sailboat | large_ship | tanker | overlap pair-frames | dup pair-frames | initial-frame overlap | overlap right after spawn call | min edge gap (m) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0.25 |
| 2 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0.25 |
| 3 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0.25 |
| 4 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0.25 |
| 5 | 1 | 2 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 0.24 |

### Code citations (`src/game/simulation.js`, sha 95f64d21)
- Sail chance 0.55: line 1030, `const wantSail = this._rng() < (inBigBand ? 0.4 : 0.55) || !smallCraft.some(...)`. **Confirmed.**
- Same-type minimum gap: lines 118–119, `VARIETY_SAME_TYPE_MIN_GAP_M = 0.5` and `VARIETY_RANDOM_EXTRA_MAX_M = 1.5`. Lines 545–549, `_surfaceRequiredGap` adds `0.5 + a.gapExtraM + b.gapExtraM` for same-type pairs. Lines 694–696 set the per-prop random extra from a hash stream. Measured: the smallest same-type edge gap over 20 natural seeds was **0.908 m**, and 0 of 2,633,072 same-type neighbour samples were under 0.5 m.
- z-lane stagger: line 120, `VARIETY_LANE_Z_M = { sailboat: 2.2, surfer: 0.7, swimmer: 0.7 }`. Lines 533–539, `_nextVarietyZ` alternates sign per type. Line 717 assigns `z`. Line 1569 passes `z: v.z || 0` to the renderer. Measured z ranges: sailboat about ±1.8 to ±2.19, surfer and swimmer about ±0.5 to ±0.70. No small prop had z = 0. Neighbouring same-type props had the same z sign in 1,021,826 of 2,633,072 samples (38.8%), so the alternation is not strict once props move past each other.
- Deferred spawn: lines 691–699. If `_findSurfaceSpot` returns null, the spawn returns without adding a vessel, and the maintenance tick (lines 1027–1031) retries. Lines 554–580 search for the nearest free x.
- Spawn-frame clear: lines 719–720 call `this._separateSurfaceVessels()` right after the push. Line 251 does the same after the initial seeding. Line 1393 does it at the end of the step.

### Convoy check
| tool | natural | 120 m | 320 m |
|---|---|---|---|
| convoy_z.mjs (uses z lanes) | surfer 8,865, sailboat 2,928, swimmer 423; any convoy in **12,216 / 288,000 (4.2%)** | 0 / 72,000 | 0 / 72,000 |
| convoy.mjs (uses y, which is always 0) | **105,460 / 288,000 (36.6%)** | 12,571 / 72,000 (17.5%) | 0 |

The z-aware metric still flags 4.2% of natural frames. That matches the earlier "variety" figure in convoy-z.txt, which I did not rely on. Visually, the early frames (f00–f03, sim t 8–22 s) show three surfers/paddle-boarders in a line on the right side of the screen.

### Twin-sailboat proximity (headless, natural, 20 seeds)
Frames with 2 or more sailboats in view: 71,248 / 288,000 (24.7%). Of those, 32,359 frames have a closest in-view sailboat pair with an edge gap under 3 m, and 6,090 have a gap under 1 m. The smallest in-view sailboat edge gap was 0.91 m. Per seed, the share of frames with 2+ sailboats in view ranges from 0% (seeds 11, 12, 14, 19) to 76.7% (seed 4). See `data/qa_twins.txt`.

## Check 2 — Visual pass in play: **FAIL**

Setup: Playwright with headless Chrome (swiftshader), 915×412 landscape, DPR 2, touch and mobile on, fresh context, service workers blocked, HTTP cache disabled over CDP. The server was a threaded Python server on an ephemeral port inside `unshare -rn`. It served the copied `dist/`. Math.random was seeded with 1, as in `browser_run.py`. The run went through the intro, PLAY, Tiger Shark card, START HUNT and Got it. Play continued to sim t ≈ 202.7 s, with touch steering on the joystick plus 240 extra sim steps between screenshots so that many spawns were seen. 40 periodic in-play screenshots were taken (f00–f39), plus start, joystick and boost shots.

Browser telemetry over 10,524 sim steps: overlap pair-frames **0**, duplicate pair-frames **0**, minimum edge gap 0.207 m. There were 24 spawn events, and the smallest nearest-neighbour gap at the moment of a spawn was 0.282 m. Births: sailboat 6, surfer 11, swimmer 7.

Findings from reading the screenshots myself:
- **Twin sailboats: FAIL.** From `play_s1_f01_t13.png` through `play_s1_f39_t202.png`, sailboats appear as close side-by-side pairs. The logged state puts the pair edge gaps at about 2.01 m and 2.53 m. The pairs sit on opposite z lanes (for example z +1.93 and −2.11), which offsets them slightly in depth but does not separate them on screen. Examples: f02 t17 (crop `crop_play_s1_f02_t17.png`), f09 t51, where two pairs are visible and the right pair's hulls nearly touch (`crop_play_s1_f09_t51.png`), f11, f17, f20, f23, f27, f31, f35 and f39. The hulls do not overlap, which fits the 0-overlap census, but the boats read as twins.
- Overlapping props at spawn: none seen. This matches 0 overlap in the telemetry.
- Convoy rows: three small surfers/paddle-boarders stand in a line on the right in f00 t8, f01 t13 and f02 t17. Later frames show scattered small props.

## Check 3 — No regressions: PASS
- **Studio intro, no tap gate (t5383u): PASS.** On a fresh load with no input, the pointer-event counter stayed at 0. The clips played in order: studio `slimetrail-intro-landscape.mp4` (seen at 3.6 s), Shark Attack title `shark-attack-intro-landscape.mp4` (8.7 s), story `shark-attack-story.mp4` (16.4 s). The menu (PLAY / Sound / Credits / Update) was showing at 22.9 s and 25.5 s. Screenshots: `intro_00_3.6s.png`, `intro_01_8.7s.png`, `intro_02_16.4s.png`, `intro_03_22.9s.png`, `intro_04_25.5s.png`, `intro_menu_final.png`. The title clip and story show an optional "Tap to skip ▸" hint. It is not a gate, because the sequence advanced without any tap.
- **Story intro: PASS.** The story clip played by default with captions ("Now for sailboats!", "Eat fish. Grow big!", "Jump up and get it!") and ended on its own.
- **Select cards: PASS.** PLAY opened the picker. Tapping the TIGER SHARK card changed the detail line from "Great White · Open Water" to "Tiger Shark · Open Water", and the run started with species `tiger`. (`play_s1_01_select_cards.png`, `play_s1_02_card_selected.png`)
- **Joystick: PASS.** A touch drag right on `#tilt-pad` moved the shark from x 0 to x 5.11 with vx +9.74. A drag left gave vx −6.94. The knob is visibly right in `play_s1_05_joystick_right.png` and left in `play_s1_06_joystick_left.png`.
- **Boost: PASS.** Holding `#boost` set boostActive to true. Stamina drained from 1.0 to 0.928, and speed rose from 2.69 to 33.41. After release, boostActive was false. `play_s1_07_boost_held.png` shows the bubble trail and the BREACH button state.
- **Errors:** intro run and play run each had 0 console errors, 0 page errors, 0 HTTP ≥400 and 0 failed requests. The console warnings were "Service Worker registration blocked by Playwright" (expected, because SWs were blocked) and swiftshader ReadPixels performance messages. The service worker controller was not active.

## Screenshots (`audit/WO-SHARK-SPAWN-REGRESSION/`)
Intro: intro_00_3.6s.png, intro_01_8.7s.png, intro_02_16.4s.png, intro_03_22.9s.png, intro_04_25.5s.png, intro_menu_final.png.
Play: play_s1_01_select_cards.png, play_s1_02_card_selected.png, play_s1_03_onboard.png, play_s1_04_play_start.png, play_s1_05_joystick_right.png, play_s1_06_joystick_left.png, play_s1_07_boost_held.png, play_s1_f00_t8.png … play_s1_f39_t202.png (40 frames).
Failure crops: crop_play_s1_f00_t8.png, crop_play_s1_f02_t17.png, crop_play_s1_f09_t51.png.
I read every one of these screenshots myself. Raw data is in `data/`.

## Read-only proof
A sha256 manifest of the whole repo working tree, excluding .git, was taken before and after (620 files). The diff shows 4 changed files: `index.html`, `dist/index.html`, `sw.js`, `dist/sw.js`. Their mtimes are 5:08:52–5:08:53 PM ET, and the change is the external 64.6 → 64.7 version bump described above. No file was added or removed apart from this report and its folder, which were written after the "after" manifest. Manifests: `data/manifest-before.sha256`, `data/manifest-after.sha256`. The simulation hashes are unchanged. No commit or push was made. `/workspace/scratch/shark-spawn-retune/proof/` was only read and copied.

## Checked vs Not Checked
Checked: all 30 census runs per seed, including the initial frame and the post-spawn-call scan; census_all; convoy and convoy_z; the code citations; same-type gap and z measurements; sailboat-pair proximity; one browser play session (seed 1, Tiger, about 203 s sim) with 40+ screenshots read; intro with no tap; joystick, boost and cards; console, page and HTTP errors; manifests.
Not checked: browser visual runs on other seeds or species; real S24 Ultra hardware (headless Chrome only); Steam/console; audio; portrait orientation; 120 m / 320 m visuals in the browser; performance.

## Door lesson (for Themis to log)
A zero-overlap census does not prove the "no twin sailboats" or "no convoy rows" goals. Props can sit a couple of metres apart without overlapping and still read as twins on screen. Spawn-spacing regressions need a visual pass, plus a proximity metric for same-type pairs, alongside the overlap count. Also, record repo manifests right before and after a QA run, because other workers may change unrelated files (a version bump) during the run.
