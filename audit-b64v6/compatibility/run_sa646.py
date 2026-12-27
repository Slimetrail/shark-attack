#!/usr/bin/env python3
"""WO-SA646-QA Compatibility Track — Shark Attack 64.6 swapped touch controls layout & clearance gate.
Strictly read-only on dist/: serves it over a local ephemeral HTTP port and drives headless Chrome.
All writes go to this audit directory only."""
import threading, http.server, json, os, time, datetime
from playwright.sync_api import sync_playwright

DIST = "/workspace/projects/shark-attack/dist"
OUT = "/workspace/projects/shark-attack/audit-b64v6/compatibility"
VIEWPORTS = [("915x412", 915, 412, 2), ("880x412", 880, 412, 2), ("699x360", 699, 360, 2)]
MODES = [("touch", True), ("notouch", False)]

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

JS_MEASURE = r"""
() => {
  const vw = innerWidth, vh = innerHeight;
  const R = (el) => { const r = el.getBoundingClientRect(); return {left:+r.left.toFixed(2), top:+r.top.toFixed(2), right:+r.right.toFixed(2), bottom:+r.bottom.toFixed(2), width:+r.width.toFixed(2), height:+r.height.toFixed(2)}; };
  const vis = (el) => { const cs = getComputedStyle(el); if (cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)===0) return false; const r = el.getBoundingClientRect(); return r.width>0.5 && r.height>0.5; };
  const label = (el) => el.id ? '#'+el.id : el.tagName.toLowerCase() + (typeof el.className==='string' && el.className.trim() ? '.'+el.className.trim().split(/\s+/).join('.') : '');
  const clipPct = (r) => { const A = r.width*r.height; if (A<=0) return 0; const iw = Math.max(0, Math.min(r.right, vw)-Math.max(r.left,0)); const ih = Math.max(0, Math.min(r.bottom, vh)-Math.max(r.top,0)); return +((1 - iw*ih/A)*100).toFixed(3); };
  const clipAnc = (el) => { let a = el.parentElement; const out=[]; while (a && a!==document.documentElement) { const cs=getComputedStyle(a); if (['hidden','clip','auto','scroll'].includes(cs.overflowX)||['hidden','clip','auto','scroll'].includes(cs.overflowY)) { const ar=a.getBoundingClientRect(); const r=el.getBoundingClientRect(); if (r.left<ar.left-0.5||r.right>ar.right+0.5||r.top<ar.top-0.5||r.bottom>ar.bottom+0.5) out.push(label(a)); } a=a.parentElement; } return out; };
  const info = (el) => { if (!el) return null; const cs = getComputedStyle(el); const r = R(el); return {sel: label(el), visible: vis(el), display: cs.display, visibility: cs.visibility, opacity: cs.opacity, hideClass: el.classList.contains('hide'), rect: r, clippedPct: vis(el)?clipPct(r):null, ancestorClip: clipAnc(el), text: (el.innerText||'').trim().replace(/\s+/g,' ').slice(0,50), cssPos: {left: cs.left, right: cs.right, bottom: cs.bottom, width: cs.width, height: cs.height}}; };
  const tilt = document.getElementById('tilt-pad'), boost = document.getElementById('boost'), hb = document.querySelector('.hud-bottom');
  const tiltKids = [...tilt.querySelectorAll('*')].map(info);
  const hbKids = [...hb.querySelectorAll('*')].map(e => info(e));
  // all other visible HUD widgets (inside #hudUi) plus #boost, not descendants of controls
  const hudEls = [...document.querySelectorAll('#hudUi *')].filter(e => vis(e) && !(e.closest('svg') && e.tagName.toLowerCase()!=='svg') && !e.closest('#tilt-pad') && e !== tilt);
  const widgets = hudEls.map(info);
  const it = info(tilt), ib = info(boost), ih = info(hb);
  const gap = (a, b) => {
    // separation: positive = gap on that axis; compute euclidean-free axis clearances and overlap
    const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const horiz = a.right <= b.left ? b.left - a.right : (b.right <= a.left ? a.left - b.right : -ix);
    const vert = a.bottom <= b.top ? b.top - a.bottom : (b.bottom <= a.top ? a.top - b.bottom : -iy);
    return {horizontalGap: +horiz.toFixed(2), verticalGap: +vert.toFixed(2), overlaps: ix>0.5 && iy>0.5, overlapArea: (ix>0&&iy>0)? +(ix*iy).toFixed(2) : 0};
  };
  const t = it.rect, b = ib.rect, h = ih.rect;
  const pairs = {};
  pairs['tilt-pad <-> boost'] = gap(t, b);
  pairs['tilt-pad <-> .hud-bottom (container)'] = gap(t, h);
  pairs['boost <-> .hud-bottom (container)'] = gap(b, h);
  const visHbKids = hbKids.filter(k => k.visible);
  for (const k of visHbKids) { pairs['tilt-pad <-> ' + k.sel] = gap(t, k.rect); pairs['boost <-> ' + k.sel] = gap(b, k.rect); }
  // controls vs every other visible HUD widget
  const ctrlVsWidgets = [];
  for (const w of widgets) { if (w.sel === '.hud-bottom' || hb.contains(document.querySelector('#hudUi')) && false) {}
    const el = null; }
  const widgetPairs = [];
  for (const e of hudEls) { const wi = info(e); if (e === hb) continue;
    if (!hb.contains(e)) { widgetPairs.push({widget: wi.sel, vsTilt: gap(t, wi.rect), vsBoost: gap(b, wi.rect)}); } }
  // elementFromPoint coverage on the controls (is anything drawn on top?)
  const cover = (el) => { const r = el.getBoundingClientRect(); let n=0, c=0; const who={}; for (let i=1;i<=5;i++) for (let j=1;j<=5;j++) { const x=r.left+r.width*i/6, y=r.top+r.height*j/6; const top=document.elementFromPoint(x,y); n++; if (!top || !(top===el||el.contains(top))) { c++; const k=top?label(top):'(none)'; who[k]=(who[k]||0)+1; } } return {coveredPct:+(c/n*100).toFixed(1), coverers: who}; };
  const edge = (r) => ({left: +r.left.toFixed(2), right: +(vw - r.right).toFixed(2), top: +r.top.toFixed(2), bottom: +(vh - r.bottom).toFixed(2)});
  const mq = matchMedia('(orientation: landscape) and (max-height: 370px)').matches;
  const hidden = (id) => { const e=document.getElementById(id); return !e || e.classList.contains('hide'); };
  return {
    viewport: {vw, vh, dpr: devicePixelRatio, shortLandscapeMQ: mq, maxTouchPoints: navigator.maxTouchPoints, coarse: matchMedia('(pointer: coarse)').matches},
    state: {hud: !hidden('hudUi'), title: !hidden('titleUi'), pick: !hidden('pickUi'), onboard: !hidden('onboardUi'), pause: !hidden('pauseUi'), over: !hidden('overUi'),
            score: (document.getElementById('hudScoreVal')||{}).textContent, size: (document.getElementById('hudSizeMeta')||{}).textContent},
    tiltPad: it, tiltChildren: tiltKids, boost: ib, hudBottom: ih, hudBottomChildren: hbKids,
    placement: {
      tiltBottomLeft: t.right < vw/2 && t.top > vh/2, tiltCenterX: +((t.left+t.right)/2).toFixed(2), tiltCenterY: +((t.top+t.bottom)/2).toFixed(2),
      boostBottomRight: b.left > vw/2 && b.top > vh/2, boostCenterX: +((b.left+b.right)/2).toFixed(2), boostCenterY: +((b.top+b.bottom)/2).toFixed(2)},
    edgeClearances: {tiltPad: edge(t), boost: edge(b), hudBottom: edge(h)},
    pairs, widgetPairs,
    coverage: {tiltPad: vis(tilt)?cover(tilt):null, boost: vis(boost)?cover(boost):null},
    docOverflow: {scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight},
  };
}
"""

def attach_logs(page, logs, tag):
    page.on("console", lambda m: logs.append({"run": tag, "kind": "console", "level": m.type, "text": m.text[:400]}))
    page.on("pageerror", lambda e: logs.append({"run": tag, "kind": "pageerror", "level": "error", "text": str(e)[:400]}))
    page.on("requestfailed", lambda r: logs.append({"run": tag, "kind": "requestfailed", "level": "error", "text": f"{r.url} {r.failure}"}))
    page.on("response", lambda r: logs.append({"run": tag, "kind": "http", "level": "error", "text": f"{r.status} {r.url}"}) if r.status >= 400 else None)

def click(page, sel):
    page.evaluate("(s) => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }", sel)

def run(browser, base, name, w, h, dpr, mode, touch, logs):
    tag = f"{name}_dpr{dpr}_{mode}"
    R = {"run": tag, "viewport": [w, h], "dpr": dpr, "has_touch": touch, "steps": []}
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr, has_touch=touch, is_mobile=False)
    page = ctx.new_page()
    attach_logs(page, logs, tag)
    page.goto(base + "/index.html", wait_until="load")
    page.wait_for_function("() => window.SlimeSplash !== undefined", timeout=20000)
    page.wait_for_timeout(800)
    if page.evaluate("() => window.SlimeSplash && window.SlimeSplash.open()"):
        page.keyboard.press("Enter")
        page.wait_for_function("() => !window.SlimeSplash.open()", timeout=15000)
    page.wait_for_function("() => { const t=document.getElementById('titleUi'); return t && !t.classList.contains('hide'); }", timeout=20000)
    R["steps"].append("title")
    # pre-game: controls should not be shown on title
    R["titleControls"] = page.evaluate("() => ({tiltHidden: getComputedStyle(document.getElementById('tilt-pad')).display==='none', boostHidden: getComputedStyle(document.getElementById('boost')).display==='none'})")
    click(page, "#titlePlayBtn")
    page.wait_for_function("() => !document.getElementById('pickUi').classList.contains('hide')", timeout=15000)
    R["steps"].append("pick")
    click(page, "#pickStartBtn")
    page.wait_for_function("() => !document.getElementById('onboardUi').classList.contains('hide') || !document.getElementById('hudUi').classList.contains('hide')", timeout=15000)
    R["onboardingShown"] = page.evaluate("() => !document.getElementById('onboardUi').classList.contains('hide')")
    if R["onboardingShown"]:
        R["steps"].append("onboarding")
        R["onboardControls"] = page.evaluate("() => ({tiltHidden: getComputedStyle(document.getElementById('tilt-pad')).display==='none', boostHidden: getComputedStyle(document.getElementById('boost')).display==='none'})")
        click(page, "#onboardGotItBtn")
    page.wait_for_function("() => !document.getElementById('hudUi').classList.contains('hide') && getComputedStyle(document.getElementById('tilt-pad')).display !== 'none' && !document.getElementById('boost').classList.contains('hide')", timeout=20000)
    R["steps"].append("gameplay")
    # let the run progress a little with movement so HUD is live
    page.keyboard.down("ArrowRight"); page.wait_for_timeout(1500); page.keyboard.up("ArrowRight")
    page.wait_for_timeout(700)
    R["measure"] = page.evaluate(JS_MEASURE)
    if touch:
        p = os.path.join(OUT, f"{name}_dpr{dpr}_gameplay.png")
    else:
        p = os.path.join(OUT, f"{name}_dpr{dpr}_gameplay_notouch.png")
    page.screenshot(path=p)
    R["screenshot"] = p
    # supplemental: pause state -> controls hiding? (informational)
    ctx.close()
    return R

def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), lambda *a, **k: H(*a, directory=DIST, **k))
    port = srv.server_address[1]
    th = threading.Thread(target=srv.serve_forever, daemon=True); th.start()
    base = f"http://127.0.0.1:{port}"
    logs, results = [], []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path="/usr/bin/google-chrome",
                                        args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            try:
                for name, w, h, dpr in VIEWPORTS:
                    for mode, touch in MODES:
                        try:
                            results.append(run(browser, base, name, w, h, dpr, mode, touch, logs))
                        except Exception as e:
                            results.append({"run": f"{name}_dpr{dpr}_{mode}", "error": str(e)[:500]})
            finally:
                browser.close()
    finally:
        srv.shutdown(); srv.server_close()
    out = {"workOrder": "WO-SA646-QA", "generated": datetime.datetime.now().isoformat(timespec="seconds"), "port": port, "results": results, "logs": logs}
    with open(os.path.join(OUT, "compat_b64v6_results.json"), "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps({"runs": [r["run"] for r in results], "errors": [r.get("error") for r in results if r.get("error")], "logCount": len(logs)}))

if __name__ == "__main__":
    main()
