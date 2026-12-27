# WO-SA646-QA — Regression Track — Shark Attack 64.6 (t2987u)

**Verdict: PASS** (with one observation on the Update check status, see below)

Target: `/workspace/projects/shark-attack/dist/` (read-only), served by an in-thread local HTTP server inside `unshare -rn`.
Browser: headless Chrome, 915×412, DPR-2, touch + mobile emulation, SwiftShader WebGL.
Run time: 2026-12-19, about 05:43–05:49 ET.

## Checks

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Front-facing title shark on Title screen | PASS — front-facing 3D shark under the SHARK ATTACK emblem, clean render (visually inspected) | 01_title_915x412_dpr2.png |
| 2 | Visible Update button | PASS — `#updb` text "Update", box 80.4×44 at (516.4, 286), fully in viewport, opacity 1, topmost at its centre; still visible after offline reload | 01_title, 05_offline_reload_title |
| 3 | Exact credits "Designed and created by SlimeTrail Productions" | PASS — title `.title-credits` exact match, visible; Credits modal exact match, visible; offline reload exact match | 01_title, 01b_credits_modal, 05_offline_reload_title |
| 4 | Gameplay start + HUD, 0 overlap | PASS — PLAY → pick → START HUNT → How to Hunt → play. Score box, Pause, SIZE/HP box, tilt pad, BOOST all visible and in viewport; 0 overlapping pairs among 5 HUD boxes | 01d_pick, 02_gameplay |
| 5 | Keyboard controls | PASS — ArrowRight/ArrowLeft/ArrowDown/W and Shift boost changed the scene; score went 4 → 55 → 71 and size SIZE 1 → SIZE 4 → SIZE 6 (shark eating and growing). Note: scene-diff counts are not directional proof because the scene animates while idle (idle diff 25827) | 02b_gameplay_after_keyboard |
| 6 | Touch controls | PASS — tilt pad drag right moved knob to translate3d(33px, 0px), release returned it to 0px; BOOST touch hold set class "on active breach", release cleared it | 03b_touch_tilt_drag |
| 7 | Pause | PASS — Escape opened pause; Resume → 3-2-1 countdown → play; HUD Pause button opened pause; Escape closed it; `p` key opened pause; Resume from it ran countdown 3-2-1 and returned to play | 03_pause_or_controls, 03c_pause_via_P_key, 04_gameplay_after_resume (countdown "1"), 04b_after_resume_settled |
| 8 | Version / SW consistency | PASS — meta build `64.6`, title label "Build 64 · Version 6", sw.js CACHE `shark-attack-v64-6-3d`, SW active and controlling, single cache `shark-attack-v64-6-3d` with 66 entries (before and after play) | results_b64v6.json |
| 9 | Offline reload | PASS — offline reload booted to Title with PLAY, Update, exact credits, "Build 64 · Version 6", SW controlling | 05_offline_reload_title |
| 10 | Runtime errors | PASS — main run: 0 console, 0 page, 0 HTTP ≥400, 0 failed requests. Follow-up: 0 / 0 / 0 / 0 | both JSON files |

## Observation (not a gate failure under the stated criteria)
- After clicking the Title **Update** button, the status text stayed **"Checking for update..."** for the full 12 s sampled in the follow-up (01e), and the pause menu's update button still read "Checking..." afterwards (03c). In the main run the pause menu later read "Up to date" (03). The test ran in an isolated network namespace, so this may be the offline path resolving slowly rather than a defect; the "Offline — using cached build." fallback was never reached in the sampled window. Not root-caused. Suggest the Functional seat confirm the Update check settles.

## Counts
- Title/64.5 regression items intact: 3/3 (title shark, Update button, exact credits).
- Gameplay items: HUD no-overlap, keyboard, touch tilt, touch boost, pause (Escape / HUD button / p) = 6/6.
- Version/SW consistency: PASS. Offline reload: PASS.
- Errors: 0 console, 0 page, 0 HTTP/404, 0 failed requests (both runs).

## dist/ integrity
- `dist_before.sha256` and `dist_after.sha256`: 67 files each, byte-identical (`cmp` reported IDENTICAL). dist/ untouched.

## Not checked
- Real S24 Ultra device, gamepad input, audio.
- Live SW upgrade from 64.5 → 64.6 (not in this gate's scope).
- Full depth layers, giants, tanker breach, multi-touch boost + steer together.
- Why the Update status stayed on "Checking for update...".
- Door memory entries (M-717410, M-606066, M-913912): not read, per the no-Door rule; graded against the order text only.

## Door lesson (for Themis to log)
Regression gates should sample the Update button's status text until it settles, not just check that the button is visible. A visible button can still sit on "Checking for update...". Also, Playwright `press("KeyP")` does not send the P key; use `press("p")`, or a working pause key looks broken.

## Files
Screenshots: 01_title, 01b_credits_modal, 01c_after_update_click, 01d_pick, 01e_update_status_settled, 02_gameplay, 02b_gameplay_after_keyboard, 03_pause_or_controls, 03b_touch_tilt_drag, 03c_pause_via_P_key, 04_gameplay_after_resume, 05_offline_reload_title, 04b_after_resume_settled (all `*_915x412_dpr2.png`), each visually inspected with Read.
Data: results_b64v6.json, results_b64v6_followup.json, dist_before.sha256, dist_after.sha256, SHA256SUMS.txt.
Helper scripts/logs: /workspace/scratch/wo-sa646-qa/.
