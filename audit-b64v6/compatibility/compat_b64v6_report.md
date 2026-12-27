# WO-SA646-QA (Compatibility Track) — Shark Attack 64.6 (`shark-attack-v64-6-3d`, t2987u) Swapped Touch Controls Layout & Clearance Gate

**Verdict: PASS** (all 3 viewports, DPR-2, both `has_touch=True` and `has_touch=False`)

Run: 2026-12-19 ~05:36–05:38 AM ET, headless `/usr/bin/google-chrome` via Playwright (ANGLE + SwiftShader), `dist/` served read-only by Python `ThreadingHTTPServer` on 127.0.0.1 ephemeral port. Strictly read-only on `dist/`; Door not queried; status file not touched.

## CSS read first (dist/app.css)
- `.hud-bottom` (l.680): `left: safe-l + 144px; right: safe-r + 96px; bottom: safe-b + 12px` — mirrored clearances (comment l.679: #tilt-pad 112px bottom-left, #boost 64px bottom-right).
- `#boost` (l.759): `right: safe-r + 14px; left: auto; bottom: safe-b + 14px; 64×64`.
- `.tilt-pad` (l.974): `left: safe-l + 16px; right: auto; bottom: safe-b + 14px; 112×112`.
- `@media (orientation: landscape) and (max-height: 370px)` (l.1052): `.tilt-pad` 100×100, left +12, bottom +10; `.hud-bottom` left +128, bottom +10 (right stays +96).
- Controls visibility is state-driven (`hud.js _setRunControls`), not touch-driven: both controls were visible in gameplay with and without touch emulation.

## Drive path
Splash → Title → PLAY (`#titlePlayBtn`) → Pick → START (`#pickStartBtn`) → Onboarding (shown, `#onboardGotItBtn`) → gameplay HUD; clicks via DOM `.click()` in `page.evaluate`; gated on DOM state transitions (`#hudUi` visible, `#tilt-pad` displayed, `#boost` not hidden); short movement with ArrowRight so the HUD is live (score 4).

## Measurements (CSS px; touch and no-touch runs identical)

| Viewport | #tilt-pad [L,T,R,B] | #boost [L,T,R,B] | .hud-bottom container [L,R] (y) | tilt↔hud-bottom gap | boost↔hud-bottom gap | tilt↔boost gap | tilt edge L/B | boost edge R/B | clipping | overlaps |
|---|---|---|---|---|---|---|---|---|---|---|
| 915×412 DPR-2 | 16, 286, 128, 398 (112×112) | 837, 334, 901, 398 (64×64) | 144 … 819 (y 400, h 0) | 16 px | 18 px | 709 px | 16 / 14 | 14 / 14 | 0% | 0 |
| 880×412 DPR-2 | 16, 286, 128, 398 (112×112) | 802, 334, 866, 398 (64×64) | 144 … 784 (y 400, h 0) | 16 px | 18 px | 674 px | 16 / 14 | 14 / 14 | 0% | 0 |
| 699×360 DPR-2 (short MQ active) | 12, 250, 112, 350 (100×100) | 621, 282, 685, 346 (64×64) | 128 … 603 (y 350, h 0) | 16 px | 18 px | 509 px | 12 / 10 | 14 / 14 | 0% | 0 |

- Placement: `#tilt-pad` centre (72, 342) at 915/880 and (62, 300) at 699 → bottom-left (right edge < width/2, top > height/2). `#boost` centre (869, 366), (834, 366), (653, 314) → bottom-right (left edge > width/2, top > height/2). Confirmed at all 3 viewports.
- `#tilt-pad` children: 4 chevrons + `#tilt-knob` (46×46) all visible and fully inside the pad at all viewports (chevron clip figure −0.177% is a rounding artefact of the rotated chevron boxes; treated as 0).
- `.hud-bottom` children (`#hudToast`, `#hudBreachCue`, `#hudHuntStrip`, `#hudTankerBox` + tanker head/track/fill): all `display:none` during normal early play (size 2.0 m; tanker box only at ≥300 m), so the container is a 0-height strip and no visible child existed to measure. Clearances above are to the container box.
- Other visible HUD widgets (score box, pause button, growth/HP box and children, top containers): 0 overlaps with `#tilt-pad` or `#boost` at all viewports.
- `elementFromPoint` 5×5 sampling: 0% of `#tilt-pad` and `#boost` covered by other elements. No document overflow (scrollW/H = viewport).

## Runtime cleanliness (6 runs total)
Console errors 0 · page errors 0 · HTTP ≥400 0 · failed requests 0 · Canvas2D warnings 0 (0 console messages of any kind captured).

## Screenshots (visually inspected with Read)
- `915x412_dpr2_gameplay.png` (1830×824) — tilt pad bottom-left, BOOST bottom-right, clear of HUD.
- `880x412_dpr2_gameplay.png` (1760×824) — same.
- `699x360_dpr2_gameplay.png` (1398×720) — smaller 100px pad bottom-left, BOOST bottom-right, nothing clipped.
- Supplemental no-touch: `*_gameplay_notouch.png` ×3 — same layout, controls visible.

## Integrity
SHA-256 of all 67 `dist/` files before and after: identical (see `SHA256SUMS.txt`). `dist/` files last modified 05:22 AM ET, before this run.

## Checked
CSS rules; swapped positions; bounding boxes of controls, pad children, `.hud-bottom` container and children; clearances and edge gaps; clipping; overlaps with HUD widgets; hit-test coverage; console/page/HTTP/request/Canvas2D; 3 required screenshots + 3 no-touch; hashes before/after.

## Not checked
Real S24 Ultra hardware (headless emulation only); `.hud-bottom` with a visible child (toast/breach cue/tanker box), since none appears in early play; safe-area insets (0 in emulation); portrait orientation; pause/game-over control hiding (out of this gate's scope); control input behaviour.
