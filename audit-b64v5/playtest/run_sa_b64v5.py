#!/usr/bin/env python3
"""
WO-SA-B64-V5-QA (Playtest & Visual Track) - Shark Attack Build 64 Version 5 (64.5)
Live WebGL2 & Deep-Sea Giants gate. Strictly read-only on dist/ (runtime-only JS instrumentation
is injected by Playwright route interception in the browser; no file on disk is modified).
Run: timeout 150 python3 -u run_sa_b64v5.py
"""
import re, functools, http.server, socketserver, threading, time, json, subprocess, hashlib, os
from pathlib import Path
from playwright.sync_api import sync_playwright

DIST = Path("/workspace/projects/shark-attack/dist")
OUT = Path("/workspace/projects/shark-attack/audit-b64v5/playtest")
GIANTS = ["deep_giant_manta", "deep_giant_squid", "deep_sperm_whale", "deep_blue_whale"]
SHOTS = {"deep_giant_manta": "05_giant_manta_915x412.png", "deep_giant_squid": "06_giant_squid_915x412.png",
         "deep_sperm_whale": "07_sperm_whale_915x412.png", "deep_blue_whale": "08_blue_whale_915x412.png"}
BANDS = [("surface", "01_surface_915x412.png"), ("layer2", "02_layer2_915x412.png"),
         ("layer3", "03_layer3_915x412.png"), ("abyss", "04_abyss_915x412.png")]

def log(*a):
    print(*a, flush=True)

def dist_fingerprint():
    files = sorted(p for p in DIST.rglob("*") if p.is_file())
    h = hashlib.sha256()
    total = 0
    for p in files:
        b = p.read_bytes(); total += len(b)
        h.update(str(p.relative_to(DIST)).encode()); h.update(hashlib.sha256(b).digest())
    return {"files": len(files), "bytes": total, "tree_sha256": h.hexdigest()}

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True; allow_reuse_address = True

WEBGL_COUNTER_JS = r"""
(() => {
  const S = window.__webglFrameStats = { calls: 0, tris: 0, lastCalls: 0, lastTris: 0, maxCalls: 0, maxTris: 0, frames: 0 };
  const tri = (mode, count) => mode === 4 ? count / 3 : (mode === 5 || mode === 6) ? Math.max(0, count - 2) : 0;
  const P = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  if (P) {
    const de = P.drawElements; P.drawElements = function(m, c, t, o) { S.calls++; S.tris += tri(m, c); return de.apply(this, arguments); };
    const da = P.drawArrays; P.drawArrays = function(m, f, c) { S.calls++; S.tris += tri(m, c); return da.apply(this, arguments); };
    const dei = P.drawElementsInstanced; P.drawElementsInstanced = function(m, c, t, o, n) { S.calls++; S.tris += tri(m, c) * (n || 0); return dei.apply(this, arguments); };
    const dai = P.drawArraysInstanced; P.drawArraysInstanced = function(m, f, c, n) { S.calls++; S.tris += tri(m, c) * (n || 0); return dai.apply(this, arguments); };
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function(cb) {
    return raf(function(ts) {
      if (S.calls > 0) { S.lastCalls = S.calls; S.lastTris = Math.round(S.tris); S.maxCalls = Math.max(S.maxCalls, S.lastCalls); S.maxTris = Math.max(S.maxTris, S.lastTris); S.frames++; }
      S.calls = 0; S.tris = 0;
      return cb(ts);
    });
  };
})();
"""

HELPERS_JS = r"""
window.__qa = {
  snap() {
    const s = window.__qaSim;
    return { phase: s.phase, t: +s.timeS.toFixed(2), pd: +(-s.player.y).toFixed(2), px: +s.player.x.toFixed(2),
      pl: +s.player.lengthM.toFixed(3), lvl: s.player.internalLvl, hp: s.player.hp,
      vspan: +s.camera.framing.verticalSpanM.toFixed(2), hspan: +s.camera.framing.horizontalSpanM.toFixed(2),
      sharks: s.sharks.map(q => ({ id: q.id, kind: q.kind, d: +(-q.y).toFixed(2), top: +(-q.y - (q.radiusM||0)).toFixed(2),
        x: +q.x.toFixed(2), dx: +(q.x - s.player.x).toFixed(2), len: +q.lengthM.toFixed(3), lethal: !!q.lethal,
        deepBelow: !!q.deepBelow, p4: !!q.phase4Giant, chase: +(q.chaseTimerS||0).toFixed(2), tele: +(q.telegraphS||0).toFixed(2),
        rest: +(q.restTimerS||0).toFixed(2), phase: +(q.swimPhase||0).toFixed(3),
        dist: +Math.hypot(q.x - s.player.x, q.y - s.player.y).toFixed(2) })) };
  },
  pools() {
    const out = {};
    window.__qaScene.traverse(o => { if (o.isInstancedMesh && /^INST_/.test(o.name)) {
      const m = o.matrixWorld; out[o.name.slice(5)] = { visible: o.visible, count: o.count, isGLB: !o.userData.procedural }; } });
    return out;
  },
  mats() {
    const out = [];
    window.__qaScene.traverse(o => { if ((o.isMesh || o.isInstancedMesh)) { const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) if (m && m.transparent && m.side === 2) out.push({ name: o.name || o.type, type: m.type, forceSinglePass: !!m.forceSinglePass, visible: o.visible }); } });
    return out;
  },
  perf() { const i = window.__qaRenderer.info.render; const w = window.__webglFrameStats;
    return { three_calls: i.calls, three_tris: i.triangles, gl_lastCalls: w.lastCalls, gl_lastTris: w.lastTris }; },
  resetMax() { const w = window.__webglFrameStats; w.maxCalls = 0; w.maxTris = 0; w.frames = 0; },
  maxes() { const w = window.__webglFrameStats; return { gl_maxCalls: w.maxCalls, gl_maxTris: w.maxTris, frames: w.frames }; },
  webgl2() { const gl = document.querySelector('canvas').getContext('webgl2'); return { isWebGL2: gl instanceof WebGL2RenderingContext, version: gl && gl.getParameter(gl.VERSION), renderer: gl && (() => { const d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : null; })(), canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height] }; },
  hud() { const g = (id) => document.querySelector(id)?.textContent?.trim() || null;
    return { depthTitle: g('#depthCalloutTitle'), depthSub: g('#depthCalloutSub'), lvl: g('#hudLvlLabel'), size: g('#hudSizeMeta'),
      over: !document.querySelector('#overUi')?.classList.contains('hide') }; },
  giantRender(kind) {
    const m = window.__qaScene.getObjectByName('INST_' + kind);
    if (!m) return null;
    const THREE = window.__qaTHREE; const cam = window.__qaRenderer.camera ? null : null;
    const res = { visible: m.visible, count: m.count, swimTime: m.material && null, instances: [] };
    const M = new THREE.Matrix4(); const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3();
    for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); M.decompose(p, q, sc); res.instances.push({ pos: [p.x, p.y, p.z].map(v => +v.toFixed(3)), scale: +sc.x.toFixed(4) }); }
    // swim uniform: find via onBeforeCompile stored uniforms is not exposed; read program uniforms instead
    return res;
  },
};
"""

def patch(route, marker, inject, where="after"):
    resp = route.fetch(); body = resp.text()
    assert marker in body, marker
    body = body.replace(marker, marker + inject if where == "after" else inject + marker, 1)
    route.fulfill(response=resp, body=body)

def main():
    t0 = time.time()
    T = {"timestamp_et": time.strftime("%Y-%m-%d %H:%M:%S %Z"), "dist_before": dist_fingerprint()}
    srv = S(("127.0.0.1", 0), functools.partial(Q, directory=str(DIST))); port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{port}"
    console, perr, responses = [], [], []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=[
                "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--no-sandbox"])
            ctx = b.new_context(viewport={"width": 915, "height": 412}, device_scale_factor=2, service_workers="block")
            pg = ctx.new_page()
            pg.add_init_script(WEBGL_COUNTER_JS)
            pg.on("console", lambda m: console.append({"type": m.type, "text": m.text[:300]}))
            pg.on("pageerror", lambda e: perr.append(str(e)[:300]))
            pg.on("response", lambda r: responses.append({"path": r.url.split(base)[-1].split("?")[0], "status": r.status}))
            def patch_main(route):
                resp = route.fetch(); body = resp.text()
                m1 = "const sim = new GameSimulation({ calmMode: save.data.settings.calm });"
                m2 = "  engine = createEngine(canvas, {});"
                assert m1 in body and m2 in body
                body = body.replace(m1, m1 + "\nwindow.__qaSim = sim;\n" + HELPERS_JS, 1)
                body = body.replace(m2, m2 + "\nwindow.__qaEngine = engine;\n" + r"""
window.__qaCam = null;
{ const _sw = engine.syncWorld.bind(engine);
  engine.syncWorld = function(st, dt) {
    if (window.__qaCam && st && st.player) { st = Object.assign({}, st, { camera: Object.assign({}, st.camera || {}, { x: window.__qaCam.x, y: window.__qaCam.y, z: window.__qaCam.z || undefined, snap: true }) }); }
    return _sw(st, dt);
  };
}
                """, 1)
                route.fulfill(response=resp, body=body)
            pg.route(re.compile(r"/src/main\.js"), patch_main)
            pg.route(re.compile(r"/src/engine/renderer\.js"), lambda r: patch(r, "const scene = new THREE.Scene();", "\nwindow.__qaRenderer = renderer; window.__qaScene = scene; window.__qaTHREE = THREE;"))
            pg.goto(f"{base}/index.html", wait_until="networkidle", timeout=30000)
            pg.wait_for_timeout(2000)
            T["instrumentation"] = pg.evaluate("() => [!!window.__qaSim, !!window.__qaRenderer, !!window.__qaScene, !!window.__qa]")
            log("pre", T["instrumentation"], console, perr); T["webgl"] = pg.evaluate("() => window.__qa ? window.__qa.webgl2() : null")
            log("instrumentation", T["instrumentation"], T["webgl"], console, perr)

            def splash():
                for _ in range(4):
                    if not pg.evaluate("() => { const s=document.querySelector('#slsplash'); return !!s && !s.hidden; }"):
                        return
                    pg.mouse.click(457, 206); pg.wait_for_timeout(1200)
            splash()
            pg.wait_for_timeout(800)
            # start Endless as default species
            pg.evaluate("() => document.querySelector('#titlePlayBtn').click()"); pg.wait_for_timeout(400)
            pg.evaluate("""() => { const t=[...document.querySelectorAll('#pickModeTabs button')].find(b=>/endless/i.test(b.textContent)); if(t) t.click(); }""")
            pg.wait_for_timeout(200)
            pg.evaluate("() => document.querySelector('#pickStartBtn').click()"); pg.wait_for_timeout(500)
            pg.evaluate("""() => { const ob=document.querySelector('#onboardUi'); if (ob && !ob.classList.contains('hide')) { (document.querySelector('#onboardDismissBtn')||document.querySelector('#onboardGotItBtn')).click(); } }""")
            pg.wait_for_timeout(1000)

            snap = lambda: pg.evaluate("() => window.__qa.snap()")
            def god():
                pg.evaluate("""() => { const s = window.__qaSim; s.player.hp = 100;
                  if (!s.__qaGod) { s.__qaGod = true; s.__qaDeaths = 0; s._endRun = function(reason) { s.__qaDeaths++; s.player.hp = 100; s.phase = 'play'; }; } }""")
            god()

            band_results = {}
            def measure_band(name, shot):
                pg.evaluate("() => window.__qa.resetMax()")
                samples = []
                for _ in range(8):
                    pg.wait_for_timeout(150)
                    samples.append(pg.evaluate("() => window.__qa.perf()"))
                mx = pg.evaluate("() => window.__qa.maxes()")
                st = snap()
                pools = pg.evaluate("() => window.__qa.pools()")
                pg.screenshot(path=str(OUT / shot))
                r = {"player_depth_m": st["pd"], "player_len_m": st["pl"], "sim_time_s": st["t"], "hud": pg.evaluate("() => window.__qa.hud()"),
                     "three_calls_samples": [x["three_calls"] for x in samples], "three_tris_samples": [x["three_tris"] for x in samples],
                     "gl_calls_samples": [x["gl_lastCalls"] for x in samples], "gl_tris_samples": [x["gl_lastTris"] for x in samples],
                     **mx, "screenshot": shot,
                     "visible_pools": {k: v["count"] for k, v in pools.items() if v["visible"] and v["count"] > 0},
                     "entities": [(q["kind"], q["d"], q["len"]) for q in st["sharks"]]}
                r["three_calls_max"] = max(r["three_calls_samples"]); r["three_tris_max"] = max(r["three_tris_samples"])
                r["budget_ok"] = max(r["three_calls_max"], mx["gl_maxCalls"]) <= 60 and max(r["three_tris_max"], mx["gl_maxTris"]) <= 120000
                band_results[name] = r
                log("BAND", name, json.dumps({k: r[k] for k in ["player_depth_m", "three_calls_max", "three_tris_max", "gl_maxCalls", "gl_maxTris", "budget_ok", "hud", "visible_pools"]}))
                return r

            # ---- Natural dive from surface; L1 safety sampling ----
            l1 = {"samples": 0, "lethal_in_L1_top_edge_above_96": 0, "lethal_centres_above_96": 0, "giants_in_L1": 0, "max_depth_seen": 0, "kinds": {}}
            def l1_check(st):
                if st["pd"] >= 96: return
                l1["samples"] += 1
                for q in st["sharks"]:
                    if q["lethal"] and q["top"] < 96: l1["lethal_in_L1_top_edge_above_96"] += 1
                    if q["lethal"] and q["d"] < 96: l1["lethal_centres_above_96"] += 1
                    if q["p4"] and q["d"] < 96: l1["giants_in_L1"] += 1
                    if q["lethal"]: l1["kinds"][q["kind"]] = l1["kinds"].get(q["kind"], 0) + 1
            st = snap(); log("start", st["phase"], st["pd"])
            measure_band("surface", "01_surface_915x412.png")
            pg.keyboard.down("ArrowDown"); pg.keyboard.down("Shift")
            natural = {"reached": {}, "trace": []}
            giant_first_seen = {}
            l1_surface_extra = 0
            deadline = time.time() + 32
            bands_done = set()
            while time.time() < deadline:
                pg.wait_for_timeout(200)
                st = snap(); l1_check(st)
                d = st["pd"]
                natural["trace"].append([round(time.time()-t0,1), st["t"], d, st["phase"]])
                for q in st["sharks"]:
                    if q["p4"] and q["kind"] not in giant_first_seen:
                        giant_first_seen[q["kind"]] = {"sim_t": st["t"], "player_depth_m": d, "giant_depth_m": q["d"], "len_m": q["len"]}
                if "layer2" not in bands_done and d >= 110:
                    pg.keyboard.up("Shift"); pg.keyboard.up("ArrowDown"); pg.wait_for_timeout(700)
                    measure_band("layer2", "02_layer2_915x412.png"); bands_done.add("layer2")
                    pg.keyboard.down("ArrowDown"); pg.keyboard.down("Shift")
                if "layer3" not in bands_done and d >= 190:
                    pg.keyboard.up("Shift"); pg.keyboard.up("ArrowDown"); pg.wait_for_timeout(700)
                    measure_band("layer3", "03_layer3_915x412.png"); bands_done.add("layer3")
                    pg.keyboard.down("ArrowDown"); pg.keyboard.down("Shift")
                if d >= 285:
                    pg.keyboard.up("Shift"); pg.keyboard.up("ArrowDown"); pg.wait_for_timeout(900)
                    measure_band("abyss", "04_abyss_915x412.png"); bands_done.add("abyss")
                    break
            pg.keyboard.up("Shift"); pg.keyboard.up("ArrowDown")
            natural["bands_done"] = sorted(bands_done)
            natural["giant_first_seen_natural_dive"] = giant_first_seen
            natural["end_state"] = snap()
            log("natural bands", sorted(bands_done), "first seen", json.dumps(giant_first_seen))
            T["natural_dive"] = natural

            # make sure all bands captured even if natural dive fell short (teleport fallback, disclosed)
            for name, shot, dep in [("layer2", "02_layer2_915x412.png", 120), ("layer3", "03_layer3_915x412.png", 200), ("abyss", "04_abyss_915x412.png", 300)]:
                if name not in bands_done:
                    pg.evaluate("(d) => { const s = window.__qaSim; s.player.y = -d; s.camera.y = -d; }", dep)
                    pg.wait_for_timeout(2500)
                    measure_band(name, shot); band_results[name]["teleport_fallback"] = True
            T["bands"] = band_results
            T["transparent_doubleside_materials"] = pg.evaluate("() => window.__qa.mats()")
            log("transparent DoubleSide mats", T["transparent_doubleside_materials"])

            # ---- Giants: ensure presence at appropriate depths, animation, screenshots ----
            giants = {}
            def goto_depth(d, settle=2500):
                pg.evaluate("(d) => { const s = window.__qaSim; s.player.y = -d; s.player.vy = 0; }", d)
                pg.wait_for_timeout(settle)
            targets = [("deep_giant_manta", 125), ("deep_giant_squid", 215), ("deep_sperm_whale", 215), ("deep_blue_whale", 310)]
            for kind, dep in targets:
                g = {"target_player_depth_m": dep}
                found = None
                for attempt in range(5):
                    goto_depth(dep, 900)
                    st = snap()
                    cands = [q for q in st["sharks"] if q["kind"] == kind]
                    if cands: found = cands[0]; break
                st = snap()
                g["natural_spawn_observed"] = found is not None
                g["present_in_natural_dive"] = kind in giant_first_seen
                if not found:
                    giants[kind] = g; log("NOT FOUND", kind); continue
                g["spawn_state"] = found
                g["all_giants_alive_now"] = [(q["kind"], q["d"], q["len"]) for q in st["sharks"] if q["p4"]]
                # animation: sample swim uniform time + swimPhase + instance matrix over consecutive frames
                anim = pg.evaluate("""async (kind) => {
                  const m = window.__qaScene.getObjectByName('INST_' + kind);
                  const gl = window.__qaRenderer.getContext();
                  const out = [];
                  const THREE = window.__qaTHREE; const M = new THREE.Matrix4();
                  for (let f = 0; f < 12; f++) {
                    await new Promise(r => requestAnimationFrame(r));
                    const s = window.__qaSim; const q = s.sharks.find(z => z.kind === kind);
                    let swimU = null;
                    try { const props = window.__qaRenderer.properties.get(m.material); const pr = props.currentProgram || props.programs && [...props.programs.values()][0];
                      if (pr) { const loc = gl.getUniformLocation(pr.program, 'uSwimTime'); if (loc) swimU = gl.getUniform(pr.program, loc); } } catch (e) { swimU = 'err ' + e; }
                    const mats = []; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); mats.push(Array.from(M.elements).map(v => +v.toFixed(4))); }
                    out.push({ t: performance.now(), simT: s.timeS, swimPhase: q ? q.swimPhase : null, uSwimTime: swimU, count: m.count, visible: m.visible, mats });
                  }
                  return out;
                }""", kind)
                phases = [a["swimPhase"] for a in anim if a["swimPhase"] is not None]
                us = [a["uSwimTime"] for a in anim if isinstance(a["uSwimTime"], (int, float))]
                mat_changes = sum(1 for i in range(1, len(anim)) if anim[i]["mats"] != anim[i-1]["mats"])
                g["animation"] = {"frames": len(anim), "swimPhase_first": phases[0] if phases else None, "swimPhase_last": phases[-1] if phases else None,
                                  "swimPhase_delta": round(phases[-1] - phases[0], 3) if len(phases) > 1 else None,
                                  "uSwimTime_gpu_first": us[0] if us else None, "uSwimTime_gpu_last": us[-1] if us else None,
                                  "uSwimTime_gpu_delta": round(us[-1] - us[0], 3) if len(us) > 1 else None,
                                  "instance_matrix_changes_between_frames": mat_changes, "instance_count": anim[-1]["count"], "visible": anim[-1]["visible"],
                                  "instance_scale_first": None}
                # camera framing: centre camera on giant (runtime camera override only), keep player nearby in depth
                def frame(kind):
                    return pg.evaluate("""(kind) => { const s = window.__qaSim; const q = s.sharks.find(z => z.kind === kind); if (!q) return null;
                       window.__qaCam = { x: q.x, y: q.y, z: Math.max(s.camera.framing.distanceM, q.lengthM * 1.35) }; return { x: q.x, y: q.y, len: q.lengthM }; }""", kind)
                fr = frame(kind)
                pg.wait_for_timeout(500)
                # consecutive-frame pixel capture for animation (two frames ~250 ms apart), cropped later
                frame(kind); pg.wait_for_timeout(300)
                pg.screenshot(path=str(OUT / SHOTS[kind]))
                pg.wait_for_timeout(250)
                frame(kind); pg.wait_for_timeout(60)
                pg.screenshot(path=str(OUT / ("anim_" + SHOTS[kind])))
                g["screenshot"] = SHOTS[kind]; g["anim_pair_screenshot"] = "anim_" + SHOTS[kind]
                g["framed_on"] = fr
                g["render_instances"] = pg.evaluate("(k) => window.__qa.giantRender(k)", kind)
                g["perf_at_shot"] = pg.evaluate("() => window.__qa.perf()")
                pg.evaluate("() => { window.__qaCam = null; }")
                giants[kind] = g
                log("GIANT", kind, json.dumps({k: g[k] for k in ["natural_spawn_observed", "present_in_natural_dive", "spawn_state", "animation", "render_instances", "perf_at_shot"]}))
            T["giants"] = giants

            # ---- V4 non-rescaling sizing: track each giant/predator lengthM while player changes depth band & size ----
            sizing = {"tracks": {}, "samples": []}
            pg.evaluate("() => { window.__qaLen = {}; }")
            for dep in [125, 150, 110, 200, 240, 170, 300, 340, 215, 125]:
                goto_depth(dep, 1000)
                st = snap()
                row = {"player_depth_m": st["pd"], "player_len_m": st["pl"], "ents": {}}
                for q in st["sharks"]:
                    if q["deepBelow"] or q["p4"]:
                        key = f'{q["kind"]}#{q["id"]}'
                        row["ents"][key] = [q["len"], q["d"]]
                        tr = sizing["tracks"].setdefault(key, {"kind": q["kind"], "lens": [], "player_depths": [], "ent_depths": []})
                        tr["lens"].append(q["len"]); tr["player_depths"].append(st["pd"]); tr["ent_depths"].append(q["d"])
                sizing["samples"].append(row)
            for k, tr in sizing["tracks"].items():
                tr["n"] = len(tr["lens"]); tr["min"] = min(tr["lens"]); tr["max"] = max(tr["lens"])
                tr["constant"] = (tr["max"] - tr["min"]) < 1e-6
                tr["player_depth_range"] = [min(tr["player_depths"]), max(tr["player_depths"])]
                tr["ent_depth_range"] = [min(tr["ent_depths"]), max(tr["ent_depths"])]
            T["sizing"] = sizing
            log("SIZING", json.dumps({k: {kk: v[kk] for kk in ["n", "min", "max", "constant", "player_depth_range", "ent_depth_range"]} for k, v in sizing["tracks"].items()}))

            # ---- Deep hunting >= 96 m: hold player still in deep band, watch predator distance / chase timers ----
            hunt = {}
            for label, dep in [("layer2_125m", 125), ("layer3_215m", 215), ("abyss_310m", 310)]:
                goto_depth(dep, 1500)
                pg.evaluate("() => { const p = window.__qaSim.player; p.vx = 0; p.vy = 0; }")
                series = []
                for i in range(25):
                    pg.wait_for_timeout(160)
                    st = snap()
                    series.append({"t": st["t"], "pd": st["pd"], "ents": [{"id": q["id"], "kind": q["kind"], "d": q["d"], "dist": q["dist"], "chase": q["chase"], "tele": q["tele"], "lethal": q["lethal"], "p4": q["p4"]} for q in st["sharks"] if q["deepBelow"] or q["p4"]]})
                # per entity: closing distance & chase observed
                per = {}
                for s_ in series:
                    for e in s_["ents"]:
                        k = f'{e["kind"]}#{e["id"]}'
                        per.setdefault(k, {"kind": e["kind"], "p4": e["p4"], "dists": [], "chase_max": 0, "tele_max": 0, "min_depth": 1e9})
                        per[k]["dists"].append(e["dist"]); per[k]["chase_max"] = max(per[k]["chase_max"], e["chase"]); per[k]["tele_max"] = max(per[k]["tele_max"], e["tele"]); per[k]["min_depth"] = min(per[k]["min_depth"], e["d"])
                summ = {}
                for k, v in per.items():
                    summ[k] = {"kind": v["kind"], "p4": v["p4"], "n": len(v["dists"]), "dist_first": v["dists"][0], "dist_min": min(v["dists"]), "dist_last": v["dists"][-1],
                               "closed_m": round(v["dists"][0] - min(v["dists"]), 2), "chase_max_s": v["chase_max"], "telegraph_max_s": v["tele_max"], "min_depth_m": v["min_depth"]}
                hunt[label] = {"player_depth_m": series[-1]["pd"], "entities": summ,
                               "any_chase": any(v["chase_max_s"] > 0 for v in summ.values()),
                               "any_closing_gt_3m": any(v["closed_m"] > 3 for v in summ.values())}
                log("HUNT", label, json.dumps(hunt[label]))
            T["deep_hunting"] = hunt

            # ---- L1 safety revisit: ascend to Layer 1 (< 96 m) and sample ----
            pg.evaluate("() => { const s = window.__qaSim; s.player.y = -40; }")
            l1b = {"samples": 0, "deepBelow_or_giant_present": 0, "lethal_top_edge_above_96": 0, "chasing_in_L1": 0, "max_player_depth": 0}
            pg.keyboard.down("ArrowUp")
            for i in range(30):
                pg.wait_for_timeout(200)
                st = snap()
                if st["pd"] < 96:
                    l1b["samples"] += 1; l1b["max_player_depth"] = max(l1b["max_player_depth"], st["pd"])
                    for q in st["sharks"]:
                        if q["deepBelow"] or q["p4"]: l1b["deepBelow_or_giant_present"] += 1
                        if q["lethal"] and q["top"] < 96: l1b["lethal_top_edge_above_96"] += 1
                        if q["chase"] > 0: l1b["chasing_in_L1"] += 1
            pg.keyboard.up("ArrowUp")
            T["layer1_safety"] = {"natural_descent_before_96m": l1, "after_return_to_L1": l1b, "final_state": snap()["pd"]}
            log("L1", json.dumps(T["layer1_safety"]["natural_descent_before_96m"]), json.dumps(l1b))

            # network / errors
            glb = {}
            for r in responses:
                if r["path"].endswith(".glb"):
                    glb.setdefault(r["path"], []).append(r["status"])
            expected = sorted(str(p.relative_to(DIST)).join(["/", ""]) for p in DIST.rglob("*.glb"))
            T["http"] = {"responses": len(responses), "errors_4xx_5xx": [r for r in responses if r["status"] >= 400],
                         "glb_files_on_disk": len(expected), "glb_requested": len(glb),
                         "glb_status": {k: v for k, v in sorted(glb.items())},
                         "glb_all_200": sum(1 for k in expected if k in glb and all(s == 200 for s in glb[k])),
                         "glb_missing_requests": [k for k in expected if k not in glb]}
            T["console"] = {"errors": [c for c in console if c["type"] == "error"], "warnings": [c for c in console if c["type"] == "warning"], "all_count": len(console)}
            T["page_errors"] = perr
            T["pools_final"] = pg.evaluate("() => window.__qa.pools()")
            b.close()
    finally:
        srv.shutdown(); srv.server_close()
    T["dist_after"] = dist_fingerprint()
    T["dist_unchanged"] = T["dist_after"] == T["dist_before"]
    T["elapsed_s"] = round(time.time() - t0, 1)
    (OUT / "playtest_telemetry.json").write_text(json.dumps(T, indent=2))
    log("HTTP", json.dumps(T["http"]), "console errors", len(T["console"]["errors"]), "page errors", len(perr), "dist unchanged", T["dist_unchanged"], "elapsed", T["elapsed_s"])

if __name__ == "__main__":
    main()
