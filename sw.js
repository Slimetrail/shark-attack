// Shark Attack — offline service worker for the 3D build (WO-SA-BUILD-2A, build 64).
// Replaces the Build 63 worker (version.json + "check"/"status"/"apply" messages, which the 3D src/main.js never sends).
// Update protocol = exactly what src/main.js uses: the new worker installs and WAITS; the title-screen Update button
// posts {type:"SKIP_WAITING"} to registration.waiting, then calls location.reload(). Only then does the new worker activate.
const CACHE = "shark-attack-v64-1-3d";
// Old Shark Attack caches on this origin: Build 63 "sharkattack-v*" (+ "sharkattack-vmeta") and any earlier "shark-attack-*".
const OWN_CACHE = /^(sharkattack-|shark-attack-)/;

// Every runtime file of the 3D build. Query strings (?v=64, ?v=1) are ignored on lookup, so entries carry no query.
const PRECACHE = [
  "./",
  "./index.html",
  "./app.css",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./slimesplash/splash.css",
  "./slimesplash/splash.js",
  "./slimesplash/logo3-neon-chosen-v1.jpg",
  "./slimesplash/logo-sound-3-neon-glow.mp3",
  "./vendor/three/three.module.min.js",
  "./vendor/three/GLTFLoader.js",
  "./vendor/three/BufferGeometryUtils.js",
  "./src/main.js",
  "./src/config/depth-config.js",
  "./src/engine/index.js",
  "./src/engine/renderer.js",
  "./src/engine/assets.js",
  "./src/engine/environment.js",
  "./src/engine/entities3d.js",
  "./src/game/input.js",
  "./src/game/simulation.js",
  "./src/game/modes.js",
  "./src/game/save.js",
  "./src/game/audio.js",
  "./src/ui/title.js",
  "./src/ui/pick.js",
  "./src/ui/hud.js",
  "./src/ui/overlays.js",
  "./assets-v2/ui/title_shark_attack_v2.png",
  "./assets-v2/env/seabed_sand_albedo.png",
  "./assets-v2/env/seabed_sand_normal.png",
  "./assets-v2/env/seabed_rock_albedo.png",
  "./assets-v2/env/seabed_rock_normal.png",
  "./assets-v2/env/caustics_tile.png",
  "./assets-v2/env/water_normal_tile.png",
  "./assets-v2/env/godray_beam_alpha.png",
  "./assets-v2/env/underwater_zones_v2.json",
  "./assets-v2/models/manifest.json",
  "./assets-v2/models/shark_great_white.glb",
  "./assets-v2/models/prey_school_fish.glb",
  "./assets-v2/models/prey_tuna.glb",
  "./assets-v2/models/prey_turtle.glb",
  "./assets-v2/models/surfer.glb",
  "./assets-v2/models/vessel_sailboat.glb",
  "./assets-v2/models/vessel_cargo.glb",
  "./assets-v2/models/vessel_tanker.glb",
  "./assets-v2/models-p2/manifest_p2.json",
  "./assets-v2/models-p2/shark_hammerhead.glb",
  "./assets-v2/models-p2/shark_thresher.glb",
  "./assets-v2/models-p2/shark_whale.glb",
  "./assets-v2/models-p2/shark_goblin.glb",
  "./assets-v2/models-p2/predator_anglerfish.glb",
  "./assets-v2/models-p2/predator_orca.glb",
];

// All-or-nothing: every file is fetched fresh and must be 200 before anything is written, so a half-downloaded
// update can never replace a working offline build. A failure rejects install and the old worker keeps control.
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const files = PRECACHE.filter((u) => u !== "./");
    const res = await Promise.all(files.map((u) =>
      fetch(new Request(u, { cache: "reload" })).then((r) => {
        if (!r.ok || r.status !== 200) throw new Error("precache " + u + " " + r.status);
        return r;
      })));
    await caches.delete(CACHE);
    const c = await caches.open(CACHE);
    for (let i = 0; i < files.length; i++) await c.put(files[i], res[i]);
    // No skipWaiting() here: the new build waits for the Update button.
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (OWN_CACHE.test(k) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// src/main.js line 83: swWaiting.postMessage({ type: "SKIP_WAITING" }). The plain string is accepted too.
self.addEventListener("message", (e) => {
  const d = e.data;
  if (d === "SKIP_WAITING" || (d && typeof d === "object" && d.type === "SKIP_WAITING")) self.skipWaiting();
});

// Media elements (the splash logo sound) may ask for byte ranges; answer from the cached full body.
async function rangeResponse(req, full) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!m || (m[1] === "" && m[2] === "")) return full;
  const buf = await full.clone().arrayBuffer(), size = buf.byteLength;
  let start, end;
  if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
  const h = new Headers(full.headers);
  h.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  h.set("Content-Length", String(end - start + 1));
  h.set("Accept-Ranges", "bytes");
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: "Partial Content", headers: h });
}

// Cache-first, same-origin GET only. Lookup ignores ?v=...; navigations fall back to ./index.html when offline.
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    let hit = await c.match(r, { ignoreSearch: true });
    if (!hit && r.mode === "navigate") hit = await c.match("./index.html");
    if (hit) return r.headers.has("range") && hit.status === 200 ? rangeResponse(r, hit) : hit;
    try {
      return await fetch(r);
    } catch (err) {
      if (r.mode === "navigate") {
        const idx = await c.match("./index.html");
        if (idx) return idx;
      }
      return new Response("", { status: 504, statusText: "Offline" });
    }
  })());
});
