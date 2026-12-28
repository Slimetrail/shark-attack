// Shark Attack — offline service worker for the 3D build (Build 64 · Version 22, WO-SA646-SWAP-CONTROLS; base WO-SA-B64-V5-3D).
// Network-first for HTML navigations, app.css, and src/*.js so live updates never mix stale shell/CSS with new JS;
// cache-first for heavy immutable assets (.glb, .png, vendor/, icons/, slimesplash/) with 100% offline fallback.
const CACHE = "shark-attack-v64-25-3d";
// Old Shark Attack caches on this origin: Build 63 "sharkattack-v*" (+ "sharkattack-vmeta") and any earlier "shark-attack-*".
const OWN_CACHE = /^(sharkattack-|shark-attack-)/;

// Every runtime file of the 3D build. Query strings (?v=64.22) are ignored on lookup, so entries carry no query.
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
  "./slimesplash/slimetrail-intro-landscape.mp4",
  "./slimesplash/shark-attack-intro-landscape.mp4",
  "./slimesplash/shark-attack-story.mp4",
  "./vendor/three/three.module.min.js",
  "./vendor/three/GLTFLoader.js",
  "./vendor/three/BufferGeometryUtils.js",
  "./src/main.js",
  "./src/config/depth-config.js",
  "./src/engine/index.js",
  "./src/engine/renderer.js",
  "./src/engine/assets.js",
  "./src/engine/environment.js",
  "./src/engine/depth-scenery.js",
  "./src/engine/entities3d.js",
  "./src/engine/mesh-kit.js",
  "./src/engine/shark-rig.js",
  "./src/engine/shark-meshy.js",
  "./assets-v2/meshy-sharks/blacktip.glb",
  "./assets-v2/meshy-sharks/blue.glb",
  "./assets-v2/meshy-sharks/bull.glb",
  "./assets-v2/meshy-sharks/cookie.glb",
  "./assets-v2/meshy-sharks/frilled.glb",
  "./assets-v2/meshy-sharks/goblin.glb",
  "./assets-v2/meshy-sharks/greenland.glb",
  "./assets-v2/meshy-sharks/hammer.glb",
  "./assets-v2/meshy-sharks/lantern.glb",
  "./assets-v2/meshy-sharks/lemon.glb",
  "./assets-v2/meshy-sharks/mako.glb",
  "./assets-v2/meshy-sharks/megamouth.glb",
  "./assets-v2/meshy-sharks/nurse.glb",
  "./assets-v2/meshy-sharks/reef.glb",
  "./assets-v2/meshy-sharks/sixgill.glb",
  "./assets-v2/meshy-sharks/thresher.glb",
  "./assets-v2/meshy-sharks/tiger.glb",
  "./assets-v2/meshy-sharks/whale.glb",
  "./assets-v2/meshy-sharks/white.glb",
  "./assets-v2/meshy-sharks/whitetip.glb",
  "./src/engine/shark-skin.js",
  "./src/engine/surface-props.js",
  "./src/engine/shark-preview.js",
  "./src/game/input.js",
  "./src/game/simulation.js",
  "./src/game/modes.js",
  "./src/game/challenges.js",
  "./src/game/save.js",
  "./src/game/audio.js",
  "./audio/intro-scary.ogg",
  "./audio/play-swim-piano.ogg",
  "./src/ui/title.js",
  "./src/ui/pick.js",
  "./src/ui/hud.js",
  "./src/ui/overlays.js",
  "./assets-v2/ui/title_shark_attack_v2.webp",
  "./assets-v2/shark-skins/megalodon.webp",
  "./assets-v2/shark-skins/sawshark.webp",
  "./assets-v2/ui/select/white.webp",
  "./assets-v2/ui/select/hammer.webp",
  "./assets-v2/ui/select/tiger.webp",
  "./assets-v2/ui/select/blacktip.webp",
  "./assets-v2/ui/select/reef.webp",
  "./assets-v2/ui/select/lemon.webp",
  "./assets-v2/ui/select/nurse.webp",
  "./assets-v2/ui/select/whale.webp",
  "./assets-v2/ui/select/mako.webp",
  "./assets-v2/ui/select/blue.webp",
  "./assets-v2/ui/select/bull.webp",
  "./assets-v2/ui/select/whitetip.webp",
  "./assets-v2/ui/select/thresher.webp",
  "./assets-v2/ui/select/sixgill.webp",
  "./assets-v2/ui/select/goblin.webp",
  "./assets-v2/ui/select/megamouth.webp",
  "./assets-v2/ui/select/cookie.webp",
  "./assets-v2/ui/select/frilled.webp",
  "./assets-v2/ui/select/lantern.webp",
  "./assets-v2/ui/select/greenland.webp",
  "./assets-v2/env/seabed_sand_albedo.webp",
  "./assets-v2/env/seabed_sand_normal.webp",
  "./assets-v2/env/seabed_rock_albedo.webp",
  "./assets-v2/env/seabed_rock_normal.webp",
  "./assets-v2/env/caustics_tile.webp",
  "./assets-v2/env/water_normal_tile.webp",
  "./assets-v2/env/godray_beam_alpha.webp",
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
  "./assets-v2/models-p3/prey_octopus.glb",
  "./assets-v2/models-p3/predator_ichthyosaur.glb",
  "./assets-v2/models-p3/predator_plesiosaur.glb",
  "./assets-v2/models-p3/predator_mosasaur.glb",
  "./assets-v2/models-p3-sharks/shark_white.glb",
  "./assets-v2/models-p3-sharks/shark_hammerhead.glb",
  "./assets-v2/models-p3-sharks/shark_tiger.glb",
  "./assets-v2/models-p3-sharks/shark_megalodon.glb",
  "./assets-v2/models-p4/deep_giant_manta.glb",
  "./assets-v2/models-p4/deep_giant_squid.glb",
  "./assets-v2/models-p4/deep_sperm_whale.glb",
  "./assets-v2/models-p4/deep_blue_whale.glb",
];

// All-or-nothing precache on install, then activate immediately via skipWaiting() so stale HTML/CSS cannot linger.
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
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (OWN_CACHE.test(k) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// src/main.js Update button posts { type: "SKIP_WAITING" }. Kept supported alongside install skipWaiting().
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

function isNetworkFirst(req, url) {
  if (req.mode === "navigate") return true;
  const scopePath = new URL("./", self.location.href).pathname;
  const rel = url.pathname.startsWith(scopePath) ? url.pathname.slice(scopePath.length) : url.pathname.replace(/^\/+/, "");
  if (rel === "" || rel === "index.html" || rel === "app.css") return true;
  if (rel.startsWith("src/") && rel.endsWith(".js")) return true;
  return false;
}

// Network-first for navigations/index.html/app.css/src/*.js (with offline ignoreSearch cache fallback);
// cache-first for heavy immutable assets (.glb, .png, vendor/, slimesplash/, icons/).
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (isNetworkFirst(r, u)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const net = await fetch(r);
        if (net && net.ok && net.status === 200) {
          const cacheKey = r.mode === "navigate" ? "./index.html" : (u.origin + u.pathname);
          await c.put(cacheKey, net.clone());
        }
        return net;
      } catch (err) {
        let hit = await c.match(r, { ignoreSearch: true });
        if (!hit && r.mode === "navigate") hit = await c.match("./index.html");
        if (hit) return hit;
        return new Response("", { status: 504, statusText: "Offline" });
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r, { ignoreSearch: true });
    if (hit) return r.headers.has("range") && hit.status === 200 ? rangeResponse(r, hit) : hit;
    try {
      return await fetch(r);
    } catch (err) {
      return new Response("", { status: 504, statusText: "Offline" });
    }
  })());
});
