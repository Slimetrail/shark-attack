/**
 * Shark Attack — Unified 3D PBR Engine Entry Point
 * Exports createEngine(canvas, opts) + locked DEPTH_CONFIG constants.
 */

import { createRenderer } from './renderer.js';
import { createAssetLoader } from './assets.js';
import { createEnvironment } from './environment.js';
import { createEntities3D, SPECIES_TO_ARCHETYPE } from './entities3d.js';
import {
  DEPTH_CONFIG,
  UNIT_SCALE,
  LEVEL_17,
  DEPTH_LAYERS,
  SCALE_LADDER,
  SHARK_SPECIES,
  SHARK_SPECIES_BY_KEY,
  TANKER_BREACH,
  GROWTH_CURVES,
  PERF_BUDGET,
  cameraFramingForLength,
  lengthAtLevel,
} from '../config/depth-config.js';

export {
  DEPTH_CONFIG,
  UNIT_SCALE,
  LEVEL_17,
  DEPTH_LAYERS,
  SCALE_LADDER,
  SHARK_SPECIES,
  SHARK_SPECIES_BY_KEY,
  TANKER_BREACH,
  GROWTH_CURVES,
  PERF_BUDGET,
  SPECIES_TO_ARCHETYPE,
};

/**
 * Create the Shark Attack Three.js/WebGL2 3D PBR engine bound to a canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {object} [opts]
 */
export function createEngine(canvas, opts = {}) {
  const r = createRenderer(canvas, opts);
  const assets = createAssetLoader(opts);
  const env = createEnvironment(r.scene, r.lights, assets);
  const entities = createEntities3D(r.scene, assets);

  let mode = 'title'; // 'title' | 'gameplay'
  let camX = 0;
  let camY = -4;
  let camZ = 18;
  let lastPlayerAirborne = false;
  let bubbleAccum = 0;

  r.onQualityChange((_tier, cfg) => {
    env.setQuality(cfg);
  });
  env.setQuality(r.getTierConfig());

  async function loadAssets(onProgress) {
    const report = await assets.loadAll(onProgress);
    env.initFromAssets();
    entities.initFromAssets(true);
    if (mode === 'title') {
      env.update(1 / 60, { camX: 0, camY: -1.1, depthRaw: 0.12, verticalSpanM: 12 });
      entities.updateTitleStage(1 / 60, r.camera);
      r.renderFrame(1 / 60);
    }
    return report;
  }

  function startTitleStage() {
    mode = 'title';
    env.setTitleMode(true);
    entities.resetTitleAnimation();
    // Render one immediate frame so canvas is never blank on transition
    env.update(1 / 60, { camX: 0, camY: -1.1, depthRaw: 0.12, verticalSpanM: 12 });
    entities.updateTitleStage(1 / 60, r.camera);
    r.renderFrame(1 / 60);
  }

  /**
   * Sync the 3D world to Game Logic's state and render one frame.
   * Accepts either title mode (no player or mode === 'title') or active gameplay state.
   */
  function syncWorld(gameState, dt = 1 / 60) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 1 / 60));

    if (!gameState || gameState.mode === 'title' || (!gameState.player && !gameState.shark && mode === 'title')) {
      env.setTitleMode(true);
      env.update(safeDt, { camX: 0, camY: -1.1, depthRaw: 0.12, verticalSpanM: 12 });
      entities.updateTitleStage(safeDt, r.camera);
      r.renderFrame(safeDt);
      return;
    }

    mode = 'gameplay';
    env.setTitleMode(false);

    const p = gameState.player || gameState.shark || {};
    const px = p.x ?? 0;
    const py = p.y ?? -6;
    const pLenM = Math.max(
      0.5,
      p.lengthM ?? p.lenM ?? lengthAtLevel(p.species || 'white', p.lvl ?? 0)
    );
    const depthRaw = p.depthRaw ?? Math.max(0, -py / UNIT_SCALE.depthMPerScreenHeight);

    // Dynamic camera framing (smoothly pulls back from 0.35 m prey to 300 m tanker breach)
    const framing = cameraFramingForLength(pLenM, r.camera.aspect);
    const breachZoomOut = py > -1 ? Math.min(1.45, 1 + Math.max(0, py) / Math.max(8, pLenM * 3)) : 1.0;
    const targetZ = (gameState.camera?.z) ?? (framing.distanceM * breachZoomOut);
    const leadX = Math.max(-pLenM * 1.4, Math.min(pLenM * 1.4, (p.vx ?? 0) * 0.22));
    const targetX = (gameState.camera?.x) ?? (px + leadX);
    const targetY = (gameState.camera?.y) ?? (py + (py > -0.5 ? pLenM * 0.35 : 0));

    const lerpRate = gameState.camera?.snap ? 1.0 : Math.min(1.0, safeDt * 6.5);
    camX += (targetX - camX) * lerpRate;
    camY += (targetY - camY) * lerpRate;
    camZ += (targetZ - camZ) * lerpRate;

    r.camera.near = framing.nearM;
    r.camera.far = Math.max(framing.farM, targetZ * 10);
    r.camera.updateProjectionMatrix();
    r.camera.position.set(camX, camY, camZ);
    r.camera.lookAt(camX, camY, 0);

    // Automatic waterline crossing splash + ambient swim bubbles
    const airborne = p.airborne !== undefined ? Boolean(p.airborne) : py > 0.15;
    if (airborne !== lastPlayerAirborne) {
      env.emitSplash(px, 0, p.z ?? 0, Math.max(0.8, Math.min(3.0, pLenM / 3.5)));
      lastPlayerAirborne = airborne;
    }
    if (!airborne) {
      bubbleAccum += safeDt * (p.boost ? 22 : 7);
      if (bubbleAccum >= 1) {
        const emitN = Math.min(4, Math.floor(bubbleAccum));
        bubbleAccum -= emitN;
        env.emitBubbles(px - (p.facing < 0 ? -1 : 1) * pLenM * 0.4, py, p.z ?? 0, emitN);
      }
    }

    // Consume explicit gameplay VFX events if provided
    if (Array.isArray(gameState.events)) {
      for (let i = 0; i < gameState.events.length; i++) {
        const ev = gameState.events[i];
        if (!ev) continue;
        if (ev.type === 'splash' || ev.type === 'breach') {
          env.emitSplash(ev.x ?? px, ev.y ?? 0, ev.z ?? 0, ev.intensity ?? 1.5);
        } else if (ev.type === 'chomp' || ev.type === 'eat') {
          env.emitChomp(ev.x ?? px, ev.y ?? py, ev.z ?? 0, ev.scale ?? Math.max(0.8, pLenM * 0.4));
        } else if (ev.type === 'bubbles') {
          env.emitBubbles(ev.x ?? px, ev.y ?? py, ev.z ?? 0, ev.count ?? 4);
        }
      }
    }

    env.update(safeDt, {
      camX,
      camY,
      depthRaw,
      verticalSpanM: framing.verticalSpanM,
    });
    entities.syncGameplay(gameState, safeDt);
    r.renderFrame(safeDt);
  }

  function resize(width, height) {
    r.resize(width, height);
  }

  function setQualityTier(tier) {
    return r.setQualityTier(tier);
  }

  function getPerfStats() {
    return r.getPerfStats();
  }

  function dispose() {
    entities.dispose();
    env.dispose();
    assets.dispose();
    r.dispose();
  }

  return {
    loadAssets,
    startTitleStage,
    syncWorld,
    resize,
    setQualityTier,
    getPerfStats,
    dispose,
  };
}
