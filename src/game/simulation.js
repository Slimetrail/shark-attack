// Shark Attack — Pure Gameplay Simulation (WO-SA-BUILD-1B)
// Zero DOM / Three.js coupling. Imports locked math contracts from src/config/depth-config.js.

import {
  UNIT_SCALE,
  LEVEL_17,
  DEPTH_LAYERS,
  SCALE_LADDER,
  SCALE_LADDER_RUNGS,
  SHARK_SPECIES,
  SHARK_SPECIES_BY_KEY,
  PREDATOR_RULES,
  TANKER_BREACH,
  GROWTH_CURVES,
  getDepthLayer,
  getDepthBlend,
  hudSizeFromLevel,
  lengthAtLevel,
  growthNeedForLevel,
  cameraFramingForLength,
} from "../config/depth-config.js";
import { getMode, getHuntStage, evaluateHuntStage } from "./modes.js";

const DEPTH_M_PER_H = UNIT_SCALE.depthMPerScreenHeight; // 60 m per 1.0 depthRaw
// WO-SA-B64-V3-A (t2881u): endless deep diving — ocean floor removed (the old finite seabed is gone).
// Export name retained as -Infinity so existing imports never break.
export const SEABED_FLOOR_Y = -Infinity;
const BOOST_MULT = 3.0; // WO-SA-B64-V3-A (t2881u): hold-to-boost = 3.0x normal swim speed (was 1.85)
const BREACH_HEIGHT_SCALE = 0.5; // WO-SA-B64-V3-A (t2881u): breach apex height halved vs Version 2
const BOOST_TAP_BURST_S = 0.45;
const BOOST_DRAIN_PER_S = 0.36;
const BOOST_REGEN_PER_S = 0.32;
const BOOST_DEPLETE_LOCK_S = 0.35;
const STEER_VK = 0.45;
const STEER_VDEAD = 0.10;
const LAUNCH_MIN_UP_SIN = 0.35; // upward velocity sin > 0.35 (world +Y is up)
const LAUNCH_MIN_SPEED_FRAC = 0.45;
const LAUNCH_MIN_POWER = 0.22;
// WO-SA-B64-V1A (t2849u): target active prey near the camera per layer (instanced pools allow
// prey_school_fish 64 + prey_tuna 24 + prey_turtle 16 + plankton 48 = 152).
export const PREY_TARGET_BY_LAYER = Object.freeze({ 1: 32, 2: 24, 3: 18 });
const PREY_POOL_CAPS = Object.freeze({ prey_school_fish: 64, prey_tuna: 24, prey_turtle: 16, prey_octopus: 12, plankton: 48 });
// WO-SA-B64-V3-ADD1 (t2884u): starter Layer 1 plankton are at least 0.22 m so Level 1 sharks
// (start ~1.0-2.2 m, 8% = ~0.08-0.18 m) can eat them right away; bigger sharks later swim past them.
const PLANKTON_STARTER_MIN_LEN_M = 0.22;
// WO-SA-B64-V3-ADD2 (t2885u): prehistoric dinosaur predators — chase 50% of normal unboosted shark top speed,
// idle patrol 43% (always <= 45%).
const PREHISTORIC_DINO_PREDATORS = new Set(["predator_ichthyosaur", "predator_plesiosaur", "predator_mosasaur"]);
const DINO_CHASE_FRAC = 0.50;
const DINO_IDLE_FRAC = 0.43;
// WO-SA-B64-V3-ADD3 (t2886u): larger deep predators always patrol BELOW the player once past the 96 m safe band.
const DEEP_BELOW_TOP_M = 96; // Layer 1 (0-96 m) stays the safe band before Level 17
// WO-SA-B64-V4-A: new patrol predators spawn below the player in
// [max(96, playerDepth + 14) .. max(150, playerDepth + 80)] and then swim freely (no 20 m clamp).
const DEEP_BELOW_SPAWN_GAP_M = 14;
const DEEP_BELOW_SPAWN_MIN_BOTTOM_M = 150;
const DEEP_BELOW_SPAWN_BOTTOM_GAP_M = 80;
const DEEP_BELOW_SPAN_M = 140;
const DEEP_BELOW_COUNT = 4;
const DEEP_BELOW_MAX_TOTAL = 8;
const DEEP_BELOW_MAX_ATTACKERS = 2; // at most 2 below-player patrol members hunt the player at once; the rest keep patrolling below
// WO-SA-B64-V4-A: chase lasts up to 6.0 s, then a 1.5 s rest; telegraph before closing = 0.25 s.
const PREDATOR_CHASE_MAX_S = 6.0;
const PREDATOR_REST_S = 1.5;
const PREDATOR_TELEGRAPH_S = 0.25;
// WO-SA-B64-V4-ADD1 (t2901u): deep predator lengthM is a real-world size fixed by DEPTH at spawn,
// never by player size, and is never rescaled afterwards.
const DEPTH_TIER_L2_END_M = 160;
const DEPTH_TIER_L3_END_M = 260;
function depthTierPredatorLengthM(kind, depthM, r) {
  let lenM;
  if (depthM < DEPTH_TIER_L2_END_M) {
    // 96-160 m: 3.5-9 m sharks & big deep predators; ichthyosaur 8 m
    lenM = kind === "predator_ichthyosaur" ? 8.0 : 3.5 + r * 5.5;
  } else if (depthM < DEPTH_TIER_L3_END_M) {
    // 160-260 m: 10-20 m giant sharks & orcas; plesiosaur 12 m; mosasaur 16 m
    lenM = 10 + r * 10;
    if (kind === "predator_plesiosaur") lenM = 12.0;
    else if (kind === "predator_mosasaur") lenM = 16.0;
  } else {
    // 260 m+ endless abyss: grows continuously with depth
    const baseLenM = 18 + (depthM - 260) * 0.14;
    const kindMul = kind === "predator_mosasaur" ? 1.08 : kind === "predator_plesiosaur" ? 1.04 : 0.95 + r * 0.15;
    lenM = baseLenM * kindMul;
  }
  return lenM;
}
const OCTOPUS_PREY_RUNG = Object.freeze({
  id: "octopus",
  lengthM: 1.2,
  collisionRadiusM: 0.32,
  eatThresholdM: 1.35,
  growthPts: 2.5,
  points: 4,
  layer: "1-2",
  asset: "prey_octopus",
});
const DEEP_SPECIAL_PREDATORS = new Set([
  "predator_anglerfish",
  "predator_orca",
  "predator_ichthyosaur",
  "predator_plesiosaur",
  "predator_mosasaur",
  // WO-SA-B64-V5-SIM: Phase-4 deep-sea giants share the Layer 1 leash
  "deep_giant_manta",
  "deep_giant_squid",
  "deep_sperm_whale",
  "deep_blue_whale",
]);
// WO-SA-B64-V5-SIM (64.5): Phase-4 Deep-Sea Giants. kind === speciesKey === modelKey === the GLB id
// (deep_giant_manta.glb, deep_giant_squid.glb, deep_sperm_whale.glb, deep_blue_whale.glb).
// Real-world lengthM fixed by spawn DEPTH only; never rescaled afterwards.
export const PHASE4_DEEP_GIANTS = Object.freeze({
  deep_giant_manta: Object.freeze({ minDepthM: 96, maxDepthM: 160, lenLoM: 6, lenHiM: 8 }),
  deep_giant_squid: Object.freeze({ minDepthM: 160, maxDepthM: Infinity, lenLoM: 14, lenHiM: 22 }),
  deep_sperm_whale: Object.freeze({ minDepthM: 160, maxDepthM: Infinity, lenLoM: 18, lenHiM: 26 }),
  deep_blue_whale: Object.freeze({ minDepthM: 260, maxDepthM: Infinity, lenLoM: 28, lenHiM: 40 }),
});
export const PHASE4_DEEP_GIANT_IDS = Object.freeze(Object.keys(PHASE4_DEEP_GIANTS));
const PHASE4_GIANT_SET = new Set(PHASE4_DEEP_GIANT_IDS);
const PHASE4_GIANT_MAX_ALIVE = 4; // at most 4 Phase-4 giants alive at once (one of each band species)
export function phase4GiantLengthM(kind, depthM, r) {
  const g = PHASE4_DEEP_GIANTS[kind];
  if (!g) return null;
  const rr = Math.max(0, Math.min(1, Number(r) || 0));
  const base = g.lenLoM + rr * (g.lenHiM - g.lenLoM);
  if (depthM < DEPTH_TIER_L3_END_M) return base;
  // 260 m+ endless abyss: titan-scaled continuous abyss formula — multiply the species' real-world
  // band by baseLenM / 18, so at 260 m it keeps its band (blue whale 28-40 m) and grows smoothly deeper.
  const baseLenM = 18 + (depthM - 260) * 0.14;
  return base * (baseLenM / 18);
}
const VESSEL_POOL_CAPS = Object.freeze({ surfer: 6, swimmer: 6, sailboat: 4, large_ship: 3, tanker: 2 });
const SURFACE_TARGET_CRAFT = 5;
// Cargo / tanker become visible iconic surface targets well before they are edible.
const CARGO_VISIBLE_FROM_M = 40;
const TANKER_VISIBLE_FROM_M = 90;

export const MIN_BREACH_APEX_FRAC = 0.08; // Resolution-relative 0.08 * H (never hardcoded 31.2px)

export function requiredTankerApexFrac(speciesLeap = 1.0) {
  const leap = Math.max(0.5, Number(speciesLeap) || 1.0);
  return Math.min(0.22, 0.256 * leap);
}

export function getTopHitboxDepthRaw(entity) {
  const topY = (entity.y || 0) + (entity.radiusM || 0);
  return Math.max(0, -topY) / DEPTH_M_PER_H;
}

let _nextEntityId = 1;
function nextId() {
  return _nextEntityId++;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function randRange(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

export function computeDynamicDeepScale(hudSize, depthRaw) {
  const dyn = Math.min(
    PREDATOR_RULES.DYN_CAP,
    1 + PREDATOR_RULES.DYN_PER_LEVEL * Math.max(0, hudSize - LEVEL_17.HUD_SIZE_17)
  );
  const depthScale = 1 + PREDATOR_RULES.DEPTH_K * Math.max(0, depthRaw - DEPTH_LAYERS.L2_MAX);
  return { dyn, depthScale };
}

export class GameSimulation {
  constructor(opts = {}) {
    this._rng = opts.rng || Math.random;
    this.viewportAspect = opts.viewportAspect || 16 / 9;
    this.calmMode = Boolean(opts.calmMode);
    this.phase = "title"; // 'title' | 'play' | 'gameover' | 'stage_complete'
    this.modeId = "timed";
    this.huntStageId = 1;
    this.speciesKey = "white";
    this.events = [];
    this.resetRun({ speciesKey: "white", modeId: "timed", huntStageId: 1, startInTitle: true });
  }

  resetRun({ speciesKey = "white", modeId = "timed", huntStageId = 1, startInTitle = false } = {}) {
    const sp = SHARK_SPECIES_BY_KEY[speciesKey] || SHARK_SPECIES_BY_KEY.white;
    const mode = getMode(modeId);
    this.speciesKey = sp.key;
    this.species = sp;
    this.modeId = mode.id;
    this.mode = mode;
    this.huntStageId = huntStageId || 1;
    this.phase = startInTitle ? "title" : "play";
    this.events = [];

    const startLenM = lengthAtLevel(sp, 0);
    const startDepthRaw = sp.startDepthRaw; // Layer 1 baseline
    // WO-SA-B64-V1A-2: spawn shallow enough that sunlit surface (y=0) + surfers + sailboat are in frame at t=0s
    const startY = -Math.min(startDepthRaw * DEPTH_M_PER_H, Math.max(2.4, startLenM * 1.2));

    this.timeS = 0;
    // WO-SA-B64-V1A (t2850u): no countdown timer — null keeps every HUD path on elapsed time.
    this.timeLeftS = null;
    this.score = 0;
    this.endReason = "";
    this.hitstopS = 0;
    this.cameraShake = 0;
    this.spawnTimerS = 0;
    this.vesselRespawnCooldownS = 0;
    this.predatorWarning = false;
    this.predatorWarningTimerS = 0;

    this.stats = {
      eaten: 0,
      surfacePreyEaten: 0,
      sailboatsEaten: 0,
      cargoEaten: 0,
      tankersEaten: 0,
      maxLayerReached: 1,
      deepTimeS: 0,
      hudSize: 1,
      lengthM: startLenM,
      fullBreaches: 0,
    };

    this.player = {
      id: nextId(),
      speciesKey: sp.key,
      x: 0,
      y: startY,
      vx: 0,
      vy: 0,
      angle: 0, // radians, 0 = right, +PI/2 = up
      facing: 1,
      internalLvl: 0, // 0 = HUD Size 1, 16 = HUD Size 17
      hudSize: 1,
      growthPts: 0,
      growthNeed: growthNeedForLevel(0),
      lengthM: startLenM,
      radiusM: startLenM * 0.22,
      hp: 100,
      maxHp: 100,
      boostStamina: 1.0,
      boostLockS: 0,
      boostTapS: 0,
      boostActive: false,
      boostActiveS: 0,
      boostCooldownS: 0,
      biteCooldownS: 0,
      stunS: 0,
      jawOpen: 0,
      swimPhase: 0,
      // Breach state machine: SUBMERGED -> BREACH_LAUNCH -> AIRBORNE_BREACH -> RE_ENTRY_STRIKE -> COOLDOWN -> SUBMERGED
      breachState: "SUBMERGED",
      airborne: false,
      airborneSec: 0,
      launchPower: 0,
      exitAngleDeg: 0,
      apexM: 0,
      apexScreenFrac: 0,
      breachCooldownS: 0,
      runUpStartY: startY,
      rising: false,
      breachCharge: 0,
    };

    this.camera = {
      x: 0,
      y: startY,
      framing: cameraFramingForLength(startLenM, this.viewportAspect),
    };

    this.prey = [];
    this.sharks = [];
    this.vessels = [];

    if (!startInTitle) {
      this._seedInitialWorld();
    }
  }

  setViewportAspect(aspect) {
    if (Number.isFinite(aspect) && aspect > 0.3) {
      this.viewportAspect = aspect;
      this.camera.framing = cameraFramingForLength(this.player.lengthM, this.viewportAspect);
    }
  }

  setCalmMode(calm) {
    this.calmMode = Boolean(calm);
  }

  getPlayerTopSpeedMps() {
    // Scales smoothly with shark length so movement feels proportional at every size
    const base = 7.5 + this.player.lengthM * 0.95;
    return base * (this.species.speed || 1.0);
  }

  getDepthRaw(y = this.player.y) {
    return Math.max(0, -y) / DEPTH_M_PER_H;
  }

  isTankerSizeReached() {
    return this.player.lengthM >= SCALE_LADDER.tanker;
  }

  isPostLevel17() {
    return this.player.internalLvl >= LEVEL_17.INTERNAL_LVL_16;
  }

  _emit(type, payload = {}) {
    this.events.push({ type, timeS: this.timeS, ...payload });
  }

  drainEvents() {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---- Initial world seeding (strictly respects Layer 1 safety & 10s grace) ----

  _seedInitialWorld() {
    const spanX = this.camera.framing.horizontalSpanM;
    const spanY = this.camera.framing.verticalSpanM;
    const px = this.player.x;
    const py = this.player.y;

    // WO-SA-B64-V1A (t2849u): lively prey schools visible from t = 0 s.
    // Place them inside the actual starting camera rectangle (camera is centred on the player),
    // kept in Layer 1 and below the surface, so the screen is never empty at spawn.
    const halfW = spanX * 0.46;
    const topY = Math.min(-0.8, py + spanY * 0.42);
    const botY = Math.max(-(DEPTH_LAYERS.L1_MAX - 0.08) * DEPTH_M_PER_H, Math.max(py - spanY * 0.44, py - Math.max(3.5, spanY * 0.4)));
    // WO-SA-B64-V1A-3 (t2856u): guarantee 4 sea turtles visibly inside the starting viewport at t = 0s.
    const startingTurtles = 4;
    for (let t = 0; t < startingTurtles; t++) {
      const frac = (t + 0.5) / startingTurtles;
      const tx = px + (frac * 2 - 1) * (halfW * 0.85);
      const ty = clamp(botY + (0.25 + ((t * 0.31) % 0.6)) * (topY - botY), botY, topY);
      this._spawnPreyAt(tx, ty, 1, "turtle");
    }

    // WO-SA-B64-V2B (M-792438): guarantee 3 octopuses visibly inside the starting viewport at t = 0s.
    const startingOctopuses = 3;
    for (let o = 0; o < startingOctopuses; o++) {
      const frac = (o + 0.5) / startingOctopuses;
      const ox = px + (frac * 2 - 1) * (halfW * 0.78);
      const oy = clamp(botY + (0.2 + ((o * 0.37) % 0.55)) * (topY - botY), botY, topY);
      this._spawnPreyAt(ox, oy, 1, "octopus");
    }

    const target = PREY_TARGET_BY_LAYER[1] - startingTurtles - startingOctopuses;
    const schoolCount = 6;
    for (let i = 0; i < target; i++) {
      const school = i % schoolCount;
      // School centres spread across the view, alternating left/right of the player
      const cx = px + ((school + 0.5) / schoolCount) * (2 * halfW) - halfW;
      const cy = botY + ((school * 0.37 + 0.2) % 1) * (topY - botY);
      const x = clamp(cx + randRange(this._rng, -halfW * 0.16, halfW * 0.16), px - spanX * 0.5, px + spanX * 0.5);
      const y = clamp(cy + randRange(this._rng, -spanY * 0.07, spanY * 0.07), botY, topY);
      this._spawnPreyAt(x, y, 1);
    }

    // Surface craft: 2 surfers + 1 sailboat cruising at y = 0 inside/near the starting view.
    this._spawnSurfaceVessel(px - spanX * 0.3, "surfer");
    this._spawnSurfaceVessel(px + spanX * 0.34, "surfer");
    this._spawnSurfaceVessel(px + spanX * 0.08, "sailboat");
    this._spawnSurfaceVessel(px - spanX * 0.02, "swimmer");
  }

  _getPreyRungById(id) {
    if (id === "octopus") return OCTOPUS_PREY_RUNG;
    return SCALE_LADDER.byId[id] || SCALE_LADDER.byId.small_fish;
  }

  _pickPreyRungForLayer(layer) {
    if (layer === 1) {
      // Sea turtles & octopuses active in Layer 1 for every shark size (L1 size clamp keeps them safe & edible)
      const pool = ["plankton", "small_fish", "medium_fish", "turtle", "octopus"];
      const id = pool[Math.floor(this._rng() * pool.length)];
      return this._getPreyRungById(id);
    }
    if (layer === 2) {
      const pool = ["medium_fish", "turtle", "octopus", "large_fish", "tuna", "turtle"];
      const id = pool[Math.floor(this._rng() * pool.length)];
      return this._getPreyRungById(id);
    }
    const pool = ["large_fish", "tuna"];
    const id = pool[Math.floor(this._rng() * pool.length)];
    return this._getPreyRungById(id);
  }

  _preyPoolKey(rungId) {
    if (rungId === "plankton") return "plankton";
    if (rungId === "tuna" || rungId === "large_fish") return "prey_tuna";
    if (rungId === "turtle") return "prey_turtle";
    if (rungId === "octopus") return "prey_octopus";
    return "prey_school_fish";
  }

  _spawnPreyAt(x, y, layer, forcedRungId = null) {
    let rung = forcedRungId
      ? this._getPreyRungById(forcedRungId)
      : this._pickPreyRungForLayer(layer);
    // Respect entities3d.js instanced pool maxes (overflow would silently drop meshes)
    const poolKey = this._preyPoolKey(rung.id);
    const used = this.prey.filter((e) => this._preyPoolKey(e.rungId) === poolKey).length;
    if (used >= PREY_POOL_CAPS[poolKey]) {
      rung = SCALE_LADDER.byId.small_fish;
      if (this.prey.filter((e) => this._preyPoolKey(e.rungId) === "prey_school_fish").length >= 64) return;
    }
    let lenM = rung.id === "plankton" ? Math.max(rung.lengthM, PLANKTON_STARTER_MIN_LEN_M) : rung.lengthM;
    let radM = rung.id === "plankton" ? rung.collisionRadiusM * (lenM / rung.lengthM) : rung.collisionRadiusM;
    // Strict Layer 1 invariant: any AI creature in Layer 1 is clamped <= 0.84 * player length
    if (layer === 1) {
      const maxL1 = this.player.lengthM * PREDATOR_RULES.L1_SIZE_CAP_FRAC;
      if (lenM > maxL1) {
        const ratio = maxL1 / lenM;
        lenM = maxL1;
        radM = Math.max(0.02, radM * ratio);
      }
    }
    const dir = this._rng() < 0.5 ? 1 : -1;
    const speed = randRange(this._rng, 1.5, 4.2) * (1 + lenM * 0.12);
    this.prey.push({
      id: nextId(),
      kind: "prey",
      rungId: rung.id,
      asset: rung.asset || "prey_school_fish",
      modelKey: rung.asset || "prey_school_fish",
      x,
      y,
      vx: dir * speed,
      vy: 0,
      facing: dir,
      lengthM: lenM,
      radiusM: radM,
      eatThresholdM: rung.eatThresholdM,
      growthPts: rung.growthPts,
      points: rung.points,
      layer,
      swimPhase: this._rng() * Math.PI * 2,
    });
  }

  _countLethalSharksInLayer(layer) {
    const spanX = this.camera.framing.horizontalSpanM * 1.2;
    let count = 0;
    for (const s of this.sharks) {
      if (s.lethal && getDepthLayer(this.getDepthRaw(s.y)) === layer && Math.abs(s.x - this.player.x) <= spanX) {
        count++;
      }
    }
    return count;
  }

  _spawnAiShark(layer) {
    // Contract 2: Layer 1 NEVER spawns lethal predators (weight = 0 at every level)
    const pLen = this.player.lengthM;
    const post17 = this.isPostLevel17();
    const spanX = this.camera.framing.horizontalSpanM;
    const spanY = this.camera.framing.verticalSpanM;
    const minDist = Math.max(spanX * 0.65, Math.min(spanX, spanY));
    const side = this._rng() < 0.5 ? 1 : -1;
    const x = this.player.x + side * randRange(this._rng, minDist, spanX * 1.15);

    let depthRaw;
    if (layer === 1) {
      depthRaw = randRange(this._rng, 0.12, DEPTH_LAYERS.L1_MAX - 0.12);
    } else if (layer === 2) {
      depthRaw = randRange(this._rng, DEPTH_LAYERS.L1_MAX + 0.08, DEPTH_LAYERS.L2_MAX - 0.08);
    } else {
      // WO-SA-B64-V3-A (t2881u): endless diving — the deep band keeps its width but slides down with
      // the player, so deep predators always spawn around the player's current depth.
      const pDepthRaw = this.getDepthRaw();
      const shift = Math.max(0, pDepthRaw - (DEPTH_LAYERS.L2_MAX + 1.8));
      depthRaw = randRange(this._rng, DEPTH_LAYERS.L2_MAX + 0.12 + shift, DEPTH_LAYERS.L2_MAX + 1.8 + shift);
    }
    const y = -(depthRaw * DEPTH_M_PER_H);

    // Determine whether this AI shark is lethal or food
    let lethal = false;
    if (layer === 1) {
      lethal = false; // L1_PREDATOR_SPAWN_WEIGHT === 0
    } else if (this.timeS < PREDATOR_RULES.START_GRACE_S) {
      // 10s opening grace: no creature >= 0.87 * player length near player
      lethal = false;
    } else if (layer === 2) {
      const cap = post17 ? PREDATOR_RULES.capsPerScreen.L2_post17 : PREDATOR_RULES.capsPerScreen.L2_pre17;
      if (this._countLethalSharksInLayer(2) < cap && this._rng() < PREDATOR_RULES.L2_LETHAL_ROLL_P) {
        lethal = true;
      }
    } else if (layer === 3) {
      const cap = post17 ? PREDATOR_RULES.capsPerScreen.L3_post17 : PREDATOR_RULES.capsPerScreen.L3_pre17;
      if (this._countLethalSharksInLayer(3) < cap) {
        lethal = true;
      }
    }

    const hudSize = this.player.hudSize;
    // WO-SA-B64-V3-ADD3 (t2886u): deep predators are gated by DEPTH band, never by player size,
    // so even a Size 1 starter diving past 96 m / 168 m meets them.
    const canIchthyo = true;
    const canPlesio = true;
    const canMosa = true;

    let kind = "shark";
    if (layer === 2 && lethal) {
      const ichthyoCount = this.sharks.filter((s) => s.kind === "predator_ichthyosaur").length;
      const plesioCount = this.sharks.filter((s) => s.kind === "predator_plesiosaur").length;
      if (canPlesio && plesioCount === 0 && this._rng() < 0.55) {
        kind = "predator_plesiosaur";
      } else if (canIchthyo && ichthyoCount === 0) {
        kind = "predator_ichthyosaur";
      } else if (canPlesio && plesioCount < 2 && this._rng() < 0.35) {
        kind = "predator_plesiosaur";
      } else if (canIchthyo && ichthyoCount < 2 && this._rng() < 0.5) {
        kind = "predator_ichthyosaur";
      }
    } else if (layer >= 3) {
      const anglerCount = this.sharks.filter((s) => s.kind === "predator_anglerfish").length;
      const orcaCount = this.sharks.filter((s) => s.kind === "predator_orca").length;
      const ichthyoCount = this.sharks.filter((s) => s.kind === "predator_ichthyosaur").length;
      const plesioCount = this.sharks.filter((s) => s.kind === "predator_plesiosaur").length;
      const mosaCount = this.sharks.filter((s) => s.kind === "predator_mosasaur").length;
      if (anglerCount === 0) {
        kind = "predator_anglerfish";
      } else if (orcaCount === 0) {
        kind = "predator_orca";
      } else if (canMosa && mosaCount === 0) {
        kind = "predator_mosasaur";
      } else if (canPlesio && plesioCount === 0) {
        kind = "predator_plesiosaur";
      } else if (canIchthyo && ichthyoCount === 0) {
        kind = "predator_ichthyosaur";
      } else {
        const roll = this._rng();
        if (canMosa && mosaCount < 2 && roll < 0.22) {
          kind = "predator_mosasaur";
        } else if (canPlesio && plesioCount < 2 && roll < 0.40) {
          kind = "predator_plesiosaur";
        } else if (canIchthyo && ichthyoCount < 2 && roll < 0.58) {
          kind = "predator_ichthyosaur";
        } else if (roll < 0.76 && anglerCount < 4) {
          kind = "predator_anglerfish";
        } else if (roll < 0.90 && orcaCount < 3) {
          kind = "predator_orca";
        } else {
          kind = "shark";
        }
      }
    }

    const sp = SHARK_SPECIES[Math.floor(this._rng() * SHARK_SPECIES.length)];
    const isFilter = kind === "shark" ? sp.filter : false;
    // Filter feeders (whale shark, megamouth) NEVER eat the player
    if (isFilter) {
      lethal = false;
    }

    let lenM;
    if (!lethal) {
      const capFrac = layer === 1 ? PREDATOR_RULES.L1_SIZE_CAP_FRAC : 0.83;
      lenM = pLen * randRange(this._rng, 0.45, capFrac);
    } else {
      // WO-SA-B64-V4-ADD1 (t2901u): lethal deep predators get a real-world length from their spawn DEPTH
      lenM = depthTierPredatorLengthM(kind, -y, this._rng());
    }

    // Strict Layer 1 size clamp safeguard
    if (layer === 1 && !isFilter) {
      lenM = Math.min(lenM, pLen * PREDATOR_RULES.L1_SIZE_CAP_FRAC);
      lethal = false;
    }

    const radiusM = lenM * 0.22;
    let spawnY = y; // WO-SA-B64-V3-A: no seabed floor
    if (lethal || DEEP_SPECIAL_PREDATORS.has(kind)) {
      const leashCenterY = -(PREDATOR_RULES.L1_LEASH_DEPTH * DEPTH_M_PER_H) - radiusM;
      if (spawnY > leashCenterY) spawnY = leashCenterY;
    }

    const dir = -side;
    // WO-SA-B64-V3-ADD2 (t2885u): prehistoric dinos idle-patrol at <= 0.45x unboosted player top speed
    const isPrehistoricDino = PREHISTORIC_DINO_PREDATORS.has(kind);
    const baseSpeed = this.getPlayerTopSpeedMps() * (isPrehistoricDino ? DINO_IDLE_FRAC : (lethal ? 0.45 : 0.4));
    this.sharks.push({
      id: nextId(),
      kind,
      speciesKey: kind === "shark" ? sp.key : kind,
      modelKey: kind === "shark" ? sp.key : kind,
      filter: isFilter,
      lethal,
      x,
      y: spawnY,
      vx: dir * baseSpeed,
      vy: 0,
      facing: dir,
      lengthM: lenM,
      radiusM,
      layer,
      chaseTimerS: 0,
      restTimerS: 0,
      telegraphS: 0,
      swimPhase: this._rng() * Math.PI * 2,
    });
  }

  _countVessels(id) {
    return this.vessels.filter((v) => v.rungId === id).length;
  }

  _pickSurfaceVesselTier() {
    // Surfers, swimmers and sailboats cruise at every size; cargo/tanker are maintained separately.
    const tiers = ["swimmer", "surfer", "surfer", "sailboat"];
    const open = tiers.filter((t) => this._countVessels(t) < VESSEL_POOL_CAPS[t]);
    const list = open.length ? open : ["surfer"];
    return list[Math.floor(this._rng() * list.length)];
  }

  _spawnSurfaceVessel(x, tierId = null) {
    const id = tierId || this._pickSurfaceVesselTier();
    const rung = SCALE_LADDER.byId[id] || SCALE_LADDER.byId.surfer;
    if (this._countVessels(id) >= (VESSEL_POOL_CAPS[id] || 6)) return;
    // Anti-cheese: at most 1 edible top-tier vessel on screen
    if (id === "tanker" || id === "large_ship") {
      if (this.vessels.some((v) => v.rungId === id)) return;
    }
    const dir = this._rng() < 0.5 ? 1 : -1;
    const speed = id === "tanker" ? 2.2 : id === "large_ship" ? 3.0 : id === "sailboat" ? 3.6 : 1.4;
    this.vessels.push({
      id: nextId(),
      kind: "vessel",
      rungId: rung.id,
      asset: rung.asset || "surfer",
      x,
      y: 0, // sits on water surface y = 0
      vx: dir * speed,
      vy: 0,
      facing: dir,
      lengthM: rung.lengthM,
      radiusM: rung.collisionRadiusM,
      eatThresholdM: rung.eatThresholdM,
      growthPts: rung.growthPts,
      points: rung.points,
      bumpImmuneS: 0,
    });
  }

  // ---- Main Fixed-Step Update ----

  step(dtRaw, input) {
    if (this.phase !== "play") return;
    const dt = clamp(Number(dtRaw) || 0, 0, 0.05);
    if (dt <= 0) return;

    if (this.hitstopS > 0) {
      this.hitstopS = Math.max(0, this.hitstopS - dt);
      return;
    }

    this.timeS += dt;
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 3.5);
    }

    // WO-SA-B64-V1A (t2850u): countdown timer removed — no timer ever ends a run.
    // Runs end only when the player is eaten (or an Ocean Hunt stage completes).

    this._updatePlayer(dt, input || {});
    this._updateSpawns(dt);
    this._updatePrey(dt);
    this._updateAiSharks(dt);
    this._updateVessels(dt);
    this._updateCamera(dt);

    // Track depth stats
    const layer = getDepthLayer(this.getDepthRaw());
    if (layer > this.stats.maxLayerReached) {
      this.stats.maxLayerReached = layer;
    }
    if (layer >= 2) {
      this.stats.deepTimeS += dt;
    }
    this.stats.hudSize = this.player.hudSize;
    this.stats.lengthM = this.player.lengthM;

    // Check Ocean Hunt stage completion
    if (this.modeId === "hunt") {
      const evalRes = evaluateHuntStage(this.huntStageId, this.stats);
      if (evalRes.completed) {
        this.phase = "stage_complete";
        this.endReason = `Stage ${evalRes.stage.id}: ${evalRes.stage.name} Complete!`;
        this._emit("stage_complete", { stageId: evalRes.stage.id, stageName: evalRes.stage.name });
      }
    }
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    const sp = this.species;

    if (p.boostLockS > 0) p.boostLockS = Math.max(0, p.boostLockS - dt);
    if (p.boostTapS > 0) p.boostTapS = Math.max(0, p.boostTapS - dt);
    if (p.biteCooldownS > 0) p.biteCooldownS = Math.max(0, p.biteCooldownS - dt);
    if (p.stunS > 0) p.stunS = Math.max(0, p.stunS - dt);
    if (p.breachCooldownS > 0) {
      p.breachCooldownS = Math.max(0, p.breachCooldownS - dt);
      if (p.breachCooldownS === 0 && p.breachState === "COOLDOWN") {
        p.breachState = "SUBMERGED";
      }
    }
    if (p.jawOpen > 0) p.jawOpen = Math.max(0, p.jawOpen - dt * 4.0);

    // Hold-to-boost stamina + quick tap burst (WO-SA-B64-V2B-4 t2879u)
    const wasBoosting = Boolean(p.boostActive);
    if (input.boostEdge && !p.airborne && p.stunS <= 0 && p.boostLockS <= 0 && p.boostStamina > 0.05) {
      p.boostTapS = Math.max(p.boostTapS, BOOST_TAP_BURST_S);
    }
    const wantBoost =
      !p.airborne &&
      p.stunS <= 0 &&
      p.boostLockS <= 0 &&
      p.boostStamina > 0 &&
      (Boolean(input.boostHeld) || p.boostTapS > 0);
    if (wantBoost) {
      if (!wasBoosting) this._emit("boost", { x: p.x, y: p.y });
      p.boostActive = true;
      p.boostStamina = Math.max(0, p.boostStamina - BOOST_DRAIN_PER_S * dt);
      if (p.boostStamina <= 0) {
        p.boostStamina = 0;
        p.boostLockS = BOOST_DEPLETE_LOCK_S;
        p.boostTapS = 0;
        p.boostActive = false;
      }
    } else {
      p.boostActive = false;
      if (p.boostLockS <= 0) {
        p.boostStamina = Math.min(1, p.boostStamina + BOOST_REGEN_PER_S * dt);
      }
    }
    p.boostActiveS = p.boostActive ? Math.max(0.05, p.boostStamina / BOOST_DRAIN_PER_S) : 0;
    p.boostCooldownS = p.boostLockS;

    const topSpeed = this.getPlayerTopSpeedMps();
    const effectiveTop = p.boostActive ? topSpeed * BOOST_MULT : topSpeed;

    if (!p.airborne) {
      // Underwater steering (convert screen +Y down to world +Y up)
      let dirX = Number(input.moveX) || 0;
      let rawMoveY = Number(input.moveY) || 0;
      const rawUpInput = -rawMoveY; // > 0 when player steers UP on #tilt-pad / touch / keys / pad
      const nearSurfaceBreachClimb =
        p.y > -Math.max(8, p.lengthM * 0.35) && rawUpInput > 0.25 && input.steerActive && p.stunS <= 0;
      if (Math.abs(rawMoveY) < STEER_VDEAD) rawMoveY = 0;
      else if (nearSurfaceBreachClimb) rawMoveY = -rawUpInput; // full unthrottled upward surge near surface
      else rawMoveY *= STEER_VK;
      let dirY = -rawMoveY; // world +Y is up

      const drive = clamp(Number(input.drive) || 0, 0, 1);
      if (input.steerActive && drive > 0 && p.stunS <= 0) {
        // Clamp vector to unit circle without amplifying tiny vertical nudges into full upward thrust
        const len = Math.hypot(dirX, dirY);
        if (len > 1) {
          dirX /= len;
          dirY /= len;
        }
        const climbMult = nearSurfaceBreachClimb ? (p.boostActiveS > 0 ? 1.45 : 1.25) : 1.0;
        const targetVx = dirX * effectiveTop * drive;
        const targetVy = dirY * effectiveTop * drive * climbMult;
        const baseAccel = p.boostActive ? 12.0 : (nearSurfaceBreachClimb ? 9.5 : 6.5);
        const accel = clamp(dt * baseAccel * (sp.acc || 1.0), 0, 1);
        p.vx += (targetVx - p.vx) * accel;
        p.vy += (targetVy - p.vy) * accel;
      } else if (p.boostActive && p.stunS <= 0) {
        // Holding boost while gliding surges forward along facing while preserving neutral vertical buoyancy
        const targetVx = (p.facing || 1) * effectiveTop;
        const accel = clamp(dt * 12.0 * (sp.acc || 1.0), 0, 1);
        p.vx += (targetVx - p.vx) * accel;
        p.vy *= Math.exp(-dt * 8.0);
        if (Math.abs(p.vy) < 0.02) p.vy = 0;
      } else {
        // Strictly neutral buoyancy underwater (WO-SA-B64-V1A-4): zero upward drift, brisk vertical stop
        p.vx *= Math.exp(-dt * 3.2);
        p.vy *= Math.exp(-dt * 8.0);
        if (Math.abs(p.vx) < 0.02) p.vx = 0;
        if (Math.abs(p.vy) < 0.02) p.vy = 0;
      }

      // Track vertical run-up for breach power calculation (specMath §4.1)
      if (p.vy > topSpeed * 0.25) {
        if (!p.rising) {
          p.rising = true;
          p.runUpStartY = p.y;
        }
      } else if (p.vy < 0) {
        p.rising = false;
        p.runUpStartY = p.y;
      }

      const spd = Math.hypot(p.vx, p.vy);
      const viewH = Math.max(8, this.camera.framing.verticalSpanM);
      const runUpDist = Math.max(0, p.y - p.runUpStartY);
      const holdBonus = input.breachHeld ? 1.12 : 1.0;
      p.breachCharge = clamp(2.2 * (spd / Math.max(1, topSpeed)) * (runUpDist / viewH) * holdBonus, 0, 1);

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // WO-SA-B64-V3-A (t2881u): endless deep diving — no ocean floor; the player may dive forever.

      // Update facing and swim animation
      if (Math.abs(p.vx) > 0.2) p.facing = p.vx >= 0 ? 1 : -1;
      if (spd > 0.25) p.angle = Math.atan2(p.vy, p.vx);
      p.swimPhase += dt * (4 + (spd / Math.max(1, topSpeed)) * 8);

      // Surface crossing -> BREACH_LAUNCH check (WO-SA-B64-V2B-2: easy, high, satisfying breach)
      const surfaceThresholdY = -(p.lengthM * 0.08);
      if (p.y >= surfaceThresholdY) {
        const upSin = spd > 0.01 ? p.vy / spd : 0;
        const deliberateUp = input.steerActive && rawUpInput > 0.25 && p.stunS <= 0;
        const boostBonus = p.boostActiveS > 0 ? 0.18 : 0;
        const power = deliberateUp
          ? clamp(Math.max(p.breachCharge, 0.72 + rawUpInput * 0.22 + boostBonus), 0.72, 1.0)
          : p.breachCharge;
        const canLaunch =
          p.breachCooldownS <= 0 &&
          ((deliberateUp && p.vy > 0) ||
            (upSin > LAUNCH_MIN_UP_SIN && spd >= topSpeed * LAUNCH_MIN_SPEED_FRAC && power >= LAUNCH_MIN_POWER));

        if (canLaunch) {
          // Enter BREACH_LAUNCH -> AIRBORNE_BREACH with strong upward impulse arcing high above vessels
          const leap = sp.leap || 1.0;
          const targetApexM = 0.54 * viewH * power * leap * (p.boostActiveS > 0 ? 1.15 : 1.0) * BREACH_HEIGHT_SCALE;
          const gravity = 1.6 * viewH;
          const vy0 = Math.sqrt(2 * gravity * targetApexM);
          const rawExitAngle = (Math.atan2(Math.max(0.01, vy0), Math.abs(p.vx)) * 180) / Math.PI;
          const exitAngleDeg = deliberateUp ? Math.max(58, rawExitAngle) : rawExitAngle;

          p.y = 0.1;
          p.vy = vy0;
          p.airborne = true;
          p.breachState = "AIRBORNE_BREACH";
          p.airborneSec = 0;
          p.launchPower = power;
          p.exitAngleDeg = exitAngleDeg;
          p.apexM = 0;
          p.apexScreenFrac = 0;
          p.predictedApexFrac = targetApexM / viewH;
          this._emit("breach_launch", { x: p.x, y: 0, power, exitAngleDeg });
        } else {
          // Surface glide (not airborne — cannot eat boats/ships/tankers!)
          p.y = surfaceThresholdY;
          if (p.vy > 0) p.vy = 0;
        }
      }
    } else {
      // AIRBORNE_BREACH physics
      const viewH = Math.max(8, this.camera.framing.verticalSpanM);
      const gravity = 1.6 * viewH;
      p.vy -= gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.airborneSec += dt;
      if (p.y > p.apexM) {
        p.apexM = p.y;
        p.apexScreenFrac = p.apexM / viewH;
      }
      p.angle = Math.atan2(p.vy, p.vx);
      if (Math.abs(p.vx) > 0.2) p.facing = p.vx >= 0 ? 1 : -1;

      // Water re-entry -> RE_ENTRY_STRIKE -> COOLDOWN
      if (p.y <= 0 && p.vy < 0) {
        p.y = -0.1;
        p.airborne = false;
        p.breachState = "COOLDOWN";
        p.breachCooldownS = TANKER_BREACH.breachCooldownS;
        p.rising = false;
        p.runUpStartY = p.y;
        this._emit("breach_splash", {
          x: p.x,
          y: 0,
          power: p.launchPower,
          apexScreenFrac: p.apexScreenFrac,
          airborneSec: p.airborneSec,
        });
      }
    }
  }

  // ---- Spawning & World Maintenance ----

  _updateSpawns(dt) {
    this.spawnTimerS += dt;
    if (this.vesselRespawnCooldownS > 0) {
      this.vesselRespawnCooldownS = Math.max(0, this.vesselRespawnCooldownS - dt);
    }

    if (this.spawnTimerS < 0.25) return;
    this.spawnTimerS = 0;

    const spanX = this.camera.framing.horizontalSpanM;
    const cullX = spanX * 1.9;

    // Cull far entities
    this.prey = this.prey.filter(
      (e) => Math.abs(e.x - this.player.x) <= cullX && Math.abs(e.y - this.player.y) <= Math.max(cullX, this.camera.framing.verticalSpanM * 1.9)
    );
    {
      const behindDir = this.player.vx < -0.3 ? 1 : -1;
      const behindLimit = spanX * 0.85;
      this.prey = this.prey.filter((e) => !((e.x - this.player.x) * behindDir > behindLimit));
      // Keep surface craft from piling up far behind (respects pool caps)
      this.vessels = this.vessels.filter(
        (v) => v.rungId === "large_ship" || v.rungId === "tanker" || !((v.x - this.player.x) * behindDir > spanX * 1.0)
      );
    }
    this.sharks = this.sharks.filter(
      (s) =>
        Math.abs(s.x - this.player.x) <= cullX &&
        (s.deepBelow
          ? Math.abs(s.y - this.player.y) <= DEEP_BELOW_SPAN_M + 80 // ADD3: below-player patrol band reaches +140 m
          : Math.abs(s.y - this.player.y) <= Math.max(cullX, this.camera.framing.verticalSpanM * 1.9))
    );
    this.vessels = this.vessels.filter((v) => Math.abs(v.x - this.player.x) <= cullX * 1.3);

    const playerLayer = getDepthLayer(this.getDepthRaw());
    const foodFloor =
      playerLayer === 1
        ? PREDATOR_RULES.foodFloorPerScreen.L1
        : playerLayer === 2
          ? PREDATOR_RULES.foodFloorPerScreen.L2
          : PREDATOR_RULES.foodFloorPerScreen.L3;

    // WO-SA-B64-V1A (t2849u): high prey density with brisk respawns just off-screen.
    void foodFloor;
    const preyTarget = PREY_TARGET_BY_LAYER[playerLayer] || PREY_TARGET_BY_LAYER[1];
    const spanY = this.camera.framing.verticalSpanM;
    // Count prey actually inside the camera rectangle (camera follows the player)
    const camX = this.camera.x;
    const camY = this.camera.y;
    const nearbyPrey = this.prey.filter(
      (e) => Math.abs(e.x - camX) <= spanX * 0.5 && Math.abs(e.y - camY) <= spanY * 0.5
    ).length;
    if (nearbyPrey < preyTarget && this.prey.length < 120) {
      const deficit = preyTarget - nearbyPrey;
      const batch = Math.min(10, Math.max(1, Math.ceil(deficit / 2)), 120 - this.prey.length);
      const travelDir = this.player.vx < -0.3 ? -1 : 1;
      let dMin = 0.06;
      let dMax = DEPTH_LAYERS.L1_MAX - 0.08;
      if (playerLayer === 2) {
        dMin = DEPTH_LAYERS.L1_MAX + 0.05;
        dMax = DEPTH_LAYERS.L2_MAX - 0.05;
      } else if (playerLayer === 3) {
        dMin = DEPTH_LAYERS.L2_MAX + 0.1;
        dMax = Math.max(DEPTH_LAYERS.L2_MAX + 1.5, this.getDepthRaw() + 0.8);
      }
      for (let i = 0; i < batch; i++) {
        let x;
        let y;
        if (nearbyPrey < preyTarget * 0.7 && i % 2 === 0) {
          // Screen getting sparse: top up just inside the view edges (never dead centre on the shark)
          const side = this._rng() < 0.7 ? travelDir : -travelDir;
          x = camX + side * spanX * randRange(this._rng, 0.3, 0.48);
          y = camY + randRange(this._rng, -spanY * 0.45, spanY * 0.45);
        } else if (i % 3 === 2) {
          // Some drift in from above/below the view so vertical travel stays lively too
          x = this.player.x + randRange(this._rng, -spanX * 0.5, spanX * 0.5);
          const above = this._rng() < 0.5;
          y = this.player.y + (above ? 1 : -1) * spanY * randRange(this._rng, 0.55, 0.8);
        } else {
          const side = this._rng() < 0.65 ? travelDir : -travelDir;
          x = camX + side * randRange(this._rng, spanX * 0.52, spanX * 0.72);
          y = camY + randRange(this._rng, -spanY * 0.45, spanY * 0.45);
        }
        y = Math.min(-0.8, y);
        const dRaw = this.getDepthRaw(y);
        if (playerLayer !== 1 || dRaw <= dMax) {
          if (playerLayer === 1 && dRaw < dMin) y = -(dMin * DEPTH_M_PER_H);
        }
        if (playerLayer >= 2) {
          const dd = clamp(this.getDepthRaw(y), dMin, dMax);
          y = -(dd * DEPTH_M_PER_H);
        }
        this._spawnPreyAt(x, y, playerLayer);
      }
    }

    // Spawn AI sharks & deep/apex predators (strict Layer 1 = 0 lethal predators!)
    const deepSpawnLayer = (playerLayer >= 3 || this.getDepthRaw() >= 1.95) ? 3 : playerLayer;
    const pHud = this.player.hudSize;
    const pLenNow = this.player.lengthM;
    const needsL3Deep =
      deepSpawnLayer >= 3 &&
      (!this.sharks.some((s) => s.kind === "predator_anglerfish") ||
        !this.sharks.some((s) => s.kind === "predator_orca") ||
        !this.sharks.some((s) => s.kind === "predator_ichthyosaur") ||
        !this.sharks.some((s) => s.kind === "predator_plesiosaur") ||
        !this.sharks.some((s) => s.kind === "predator_mosasaur"));
    const maxSharks = deepSpawnLayer >= 3 ? 9 : 7;
    // WO-SA-B64-V5-SIM: Phase-4 giants are maintained separately and never count against the AI shark cap.
    const aiSharkCount = this.sharks.filter((s) => !s.phase4Giant).length;
    if (aiSharkCount < maxSharks && (needsL3Deep || this._rng() < 0.55)) {
      this._spawnAiShark(deepSpawnLayer);
    }

    // WO-SA-B64-V3-ADD3 (t2886u): always keep larger predators patrolling below the player past 96 m
    this._maintainDeepBelowPatrol();

    // Maintain surface vessels (WO-SA-B64-V1A: ~4-5 craft; surfers + sailboats at every size)
    const travelDir = this.player.vx < -0.3 ? -1 : 1;
    const smallCraft = this.vessels.filter((v) => v.rungId !== "large_ship" && v.rungId !== "tanker");
    const inViewCraft = smallCraft.filter((v) => Math.abs(v.x - this.camera.x) <= spanX * 0.5).length;
    if (inViewCraft < SURFACE_TARGET_CRAFT - 1) {
      // Spawn ahead of travel just off-screen so craft cruise into view
      const side = this._rng() < 0.75 ? travelDir : -travelDir;
      const x = this.camera.x + side * randRange(this._rng, spanX * 0.54, spanX * 0.8);
      const wantSail = this._rng() < 0.3 || !smallCraft.some((v) => v.rungId === "sailboat" && Math.abs(v.x - this.camera.x) <= spanX);
      this._spawnSurfaceVessel(x, wantSail ? "sailboat" : null);
    }

    // Cargo ships & tankers: visible surface targets from mid size upward. Visibility only —
    // eating still requires the unchanged airborne breach gates (tanker: >= 300 m full breach).
    const pLen = this.player.lengthM;
    if (pLen >= CARGO_VISIBLE_FROM_M && this._countVessels("large_ship") === 0) {
      const side = this._rng() < 0.5 ? 1 : -1;
      this._spawnSurfaceVessel(this.player.x + side * spanX * 0.42, "large_ship");
    }
    if (pLen >= TANKER_VISIBLE_FROM_M && this._countVessels("tanker") === 0 && this.vesselRespawnCooldownS <= 0) {
      const side = this._rng() < 0.5 ? 1 : -1;
      this._spawnSurfaceVessel(this.player.x + side * spanX * 0.3, "tanker");
    }
  }

  // WO-SA-B64-V3-ADD3 (t2886u): natural depth cap — larger sea predators (always > player length,
  // >= player.lengthM * (1.25 + depthBonus), scaling up with depth) patrol in the band
  // [max(96 m, playerDepth + 20 m) .. playerDepth + 140 m] below the player, at every player size.
  _maintainDeepBelowPatrol() {
    const p = this.player;
    const pDepth = -p.y;
    if (!(pDepth >= DEEP_BELOW_TOP_M)) {
      if (this.sharks.some((s) => s.deepBelow)) this.sharks = this.sharks.filter((s) => !s.deepBelow);
      return;
    }
    const top = Math.max(DEEP_BELOW_TOP_M, pDepth + DEEP_BELOW_SPAWN_GAP_M);
    const bottom = Math.max(DEEP_BELOW_SPAWN_MIN_BOTTOM_M, pDepth + DEEP_BELOW_SPAWN_BOTTOM_GAP_M);
    const spanX = this.camera.framing.horizontalSpanM;
    // WO-SA-B64-V4-A: patrol members may swim UP past the player to attack (no upward drop);
    // only drop members that sank far below the band or drifted far away sideways.
    // WO-SA-B64-V4-ADD1: members are never dropped for being smaller than a grown player.
    this.sharks = this.sharks.filter((s) => {
      if (!s.deepBelow) return true;
      const d = -s.y;
      // ...or were left > 100 m above the player after the player dived past them (respawned below).
      return d >= pDepth - 100 && d <= pDepth + DEEP_BELOW_SPAN_M + 10 && Math.abs(s.x - p.x) <= spanX * 1.6;
    });
    const patrolAll = this.sharks.filter((s) => s.deepBelow);
    // Count only members still patrolling below the player; attackers that swam up are replaced below.
    let have = patrolAll.filter((s) => -s.y >= top - 6).length;
    let total = patrolAll.length;
    while (have < DEEP_BELOW_COUNT && total < DEEP_BELOW_MAX_TOTAL) {
      let slotDepth = top + ((have + 0.5) / DEEP_BELOW_COUNT) * (bottom - top) + randRange(this._rng, -4, 4);
      const deep = slotDepth >= 168;
      const roll = this._rng();
      let kind;
      // Guarantee the band's signature hunters are present: plesiosaur in the 96-168 m band,
      // mosasaur once the below-player band reaches 168 m+.
      const patrol = this.sharks.filter((q) => q.deepBelow);
      if (bottom >= 168 && !patrol.some((q) => q.kind === "predator_mosasaur")) {
        kind = "predator_mosasaur";
        slotDepth = Math.max(slotDepth, 168 + 2); // mosasaur stays in its 168 m+ band
      } else if (!patrol.some((q) => q.kind === "predator_plesiosaur")) {
        kind = "predator_plesiosaur";
      } else if (!patrol.some((q) => q.kind === "predator_ichthyosaur")) {
        kind = "predator_ichthyosaur";
      } else if (!deep) {
        // 96-168 m band: ichthyosaur / plesiosaur / mid-deep sharks
        kind = roll < 0.4 ? "predator_ichthyosaur" : roll < 0.75 ? "predator_plesiosaur" : "shark";
      } else {
        // 168 m+ : mosasaur, deep dinosaurs, giant deep sharks
        kind = roll < 0.34 ? "predator_mosasaur" : roll < 0.52 ? "predator_plesiosaur" : roll < 0.66 ? "predator_ichthyosaur" : roll < 0.8 ? "predator_orca" : "shark";
      }
      // WO-SA-B64-V4-ADD1 (t2901u): real-world length fixed by the spawn DEPTH, not by player size
      const spawnDepthM = Math.max(top, Math.min(bottom, slotDepth));
      const lenM = depthTierPredatorLengthM(kind, spawnDepthM, this._rng());
      const radiusM = lenM * 0.22;
      const side = this._rng() < 0.5 ? 1 : -1;
      const isDino = PREHISTORIC_DINO_PREDATORS.has(kind);
      const spd = this.getPlayerTopSpeedMps() * (isDino ? DINO_IDLE_FRAC : 0.4);
      this.sharks.push({
        id: nextId(),
        kind,
        speciesKey: kind === "shark" ? "deep_giant" : kind,
        modelKey: kind,
        filter: false,
        lethal: true,
        deepBelow: true,
        x: p.x + side * randRange(this._rng, spanX * 0.25, spanX * 0.9),
        y: -Math.max(top, Math.min(bottom, slotDepth)),
        vx: -side * spd,
        vy: 0,
        facing: -side,
        lengthM: lenM,
        radiusM,
        layer: deep ? 3 : 2,
        chaseTimerS: 0,
        restTimerS: 0,
        telegraphS: 0,
        swimPhase: this._rng() * Math.PI * 2,
      });
      have++;
      total++;
    }
    this._maintainPhase4DeepGiants(top, bottom, spanX);

    // WO-SA-B64-V4-A / ADD1: no per-frame length rescaling and no upward clamp — once spawned, every
    // patrol predator keeps its real-world lengthM and may swim up to attack anywhere below Layer 1
    // (only the Layer 1 leash in _updateAiSharks stops it). Keep only the far-below bound.
    for (const s of this.sharks) {
      if (!s.deepBelow) continue;
      const d = -s.y;
      if (d > pDepth + DEEP_BELOW_SPAN_M) s.y = -(pDepth + DEEP_BELOW_SPAN_M);
    }
  }

  // WO-SA-B64-V5-SIM (64.5): keep the Phase-4 Deep-Sea Giants present in their exact depth bands,
  // spawning in the same below-player band as the V4 patrol (no 20 m clamp, free to swim up and hunt).
  //   deep_giant_manta  96-160 m  (6-8 m)
  //   deep_giant_squid  160 m+    (14-22 m in L3, abyss-scaled from 260 m)
  //   deep_sperm_whale  160 m+    (18-26 m in L3, abyss-scaled from 260 m)
  //   deep_blue_whale   260 m+    (28-40 m at 260 m, abyss-scaled deeper)
  _maintainPhase4DeepGiants(top, bottom, spanX) {
    const p = this.player;
    const giants = this.sharks.filter((s) => PHASE4_GIANT_SET.has(s.kind));
    const want = [];
    if (top < DEPTH_TIER_L2_END_M && !giants.some((s) => s.kind === "deep_giant_manta")) want.push("deep_giant_manta");
    if (bottom >= DEPTH_TIER_L2_END_M) {
      if (!giants.some((s) => s.kind === "deep_giant_squid")) want.push("deep_giant_squid");
      if (!giants.some((s) => s.kind === "deep_sperm_whale")) want.push("deep_sperm_whale");
    }
    if (bottom >= DEPTH_TIER_L3_END_M && !giants.some((s) => s.kind === "deep_blue_whale")) want.push("deep_blue_whale");
    let alive = giants.length;
    for (const kind of want) {
      if (alive >= PHASE4_GIANT_MAX_ALIVE) break;
      const g = PHASE4_DEEP_GIANTS[kind];
      // Intersect the below-player spawn band with the species' own depth band.
      const lo = Math.max(top, g.minDepthM, DEEP_BELOW_TOP_M);
      const hi = Math.min(bottom, g.maxDepthM);
      if (!(hi > lo)) continue;
      const spawnDepthM = randRange(this._rng, lo, hi);
      const lenM = phase4GiantLengthM(kind, spawnDepthM, this._rng());
      const radiusM = lenM * 0.22;
      const side = this._rng() < 0.5 ? 1 : -1;
      const spd = this.getPlayerTopSpeedMps() * (kind === "deep_giant_manta" ? 0.36 : 0.4);
      this.sharks.push({
        id: nextId(),
        kind,
        speciesKey: kind,
        modelKey: kind,
        filter: false,
        lethal: true,
        deepBelow: true,
        phase4Giant: true,
        x: p.x + side * randRange(this._rng, spanX * 0.3, spanX * 0.95),
        y: -Math.max(spawnDepthM, g.minDepthM + radiusM),
        vx: -side * spd,
        vy: 0,
        facing: -side,
        lengthM: lenM,
        radiusM,
        layer: spawnDepthM < DEPTH_TIER_L2_END_M ? 2 : 3,
        chaseTimerS: 0,
        restTimerS: 0,
        telegraphS: 0,
        swimPhase: this._rng() * Math.PI * 2,
      });
      alive++;
    }
  }

  _updatePrey(dt) {
    const p = this.player;
    for (let i = this.prey.length - 1; i >= 0; i--) {
      const e = this.prey[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.swimPhase += dt * 6;
      // WO-SA-B64-V1A: prey schools slowly follow the player's depth band (max ~2.2 m/s) so diving
      // or surfacing never leaves the screen empty; they stay inside their own layer band.
      {
        const dy = this.player.y - e.y;
        if (Math.abs(dy) > 0.5) {
          const follow = Math.sign(dy) * Math.min(2.2, Math.abs(dy) * 0.6);
          e.y += follow * dt;
        }
        if (e.layer === 2) {
          e.y = Math.min(-(DEPTH_LAYERS.L1_MAX + 0.02) * DEPTH_M_PER_H, e.y);
          e.y = Math.max(-(DEPTH_LAYERS.L2_MAX - 0.02) * DEPTH_M_PER_H, e.y);
        } else if (e.layer >= 3) {
          e.y = Math.min(-(DEPTH_LAYERS.L2_MAX + 0.05) * DEPTH_M_PER_H, e.y);
        } else {
          e.y = Math.max(-(DEPTH_LAYERS.L1_MAX - 0.05) * DEPTH_M_PER_H, e.y);
        }
      }
      if (e.y > -0.5) e.y = -0.5;

      // Enforce Layer 1 size clamp continuously if player shrinks/grows or entity drifts into Layer 1
      if (getDepthLayer(this.getDepthRaw(e.y)) === 1) {
        const maxL1 = p.lengthM * PREDATOR_RULES.L1_SIZE_CAP_FRAC;
        if (e.lengthM > maxL1) {
          e.lengthM = maxL1;
          e.radiusM = Math.max(0.02, e.lengthM * 0.24);
        }
      }

      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist <= p.radiusM + e.radiusM) {
        if (p.lengthM >= e.eatThresholdM || e.lengthM <= p.lengthM * PREDATOR_RULES.FOOD_REL) {
          // WO-SA-B64-V3-ADD1: too-small prey (< 8% of player length) is ignored — swim right past
          if (this._isTooSmallToEat(e.lengthM)) continue;
          this._consumeFood(e.points, e.growthPts, e.x, e.y, false);
          this.prey.splice(i, 1);
        }
      }
    }
  }

  _updateAiSharks(dt) {
    const p = this.player;
    const pTop = this.getPlayerTopSpeedMps();
    const viewH = Math.max(8, this.camera.framing.verticalSpanM);
    // WO-SA-B64-V4-A: deep predators visible below detect the player
    const senseRadius = Math.max(1.35 * viewH, 32, 3.0 * p.lengthM);
    // WO-SA-B64-V4-A / ADD3: the below-player patrol keeps its role as the natural depth cap —
    // at most DEEP_BELOW_MAX_ATTACKERS patrol members hunt the player at once; the rest keep
    // patrolling in the band below (they still bite on contact).
    const dbAttackers = new Set(
      this.sharks
        .filter((q) => q.deepBelow && q.restTimerS <= 0 && !q.filter && q.lengthM >= p.lengthM * PREDATOR_RULES.EAT_REL)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        .slice(0, DEEP_BELOW_MAX_ATTACKERS)
        .map((q) => q.id)
    );
    let anyWarning = false;

    for (let i = this.sharks.length - 1; i >= 0; i--) {
      const s = this.sharks[i];
      s.swimPhase += dt * 5;
      if (s.restTimerS > 0) s.restTimerS = Math.max(0, s.restTimerS - dt);

      const sLayer = getDepthLayer(this.getDepthRaw(s.y));
      const isLethalNow = !s.filter && s.lengthM >= p.lengthM * PREDATOR_RULES.EAT_REL;
      s.lethal = isLethalNow;

      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const dist = Math.hypot(dx, dy);

      // Chase logic for lethal predators (never in Layer 1, never during 10s grace)
      const playerInLayer1 = getDepthLayer(this.getDepthRaw(p.y)) === 1;
      let chasingNow = false;
      if (isLethalNow && !playerInLayer1 && this.timeS >= PREDATOR_RULES.START_GRACE_S && dist <= senseRadius && s.restTimerS <= 0 && (!s.deepBelow || dbAttackers.has(s.id))) {
        anyWarning = true;
        s.telegraphS += dt;
        // WO-SA-B64-V4-A: brief 0.25 s telegraph before full chase closing
        if (s.telegraphS >= PREDATOR_TELEGRAPH_S) {
          s.chaseTimerS += dt;
          const [cLo, cHi] = sLayer === 2 ? PREDATOR_RULES.L2_CHASE_SPEED_FRAC : PREDATOR_RULES.L3_CHASE_SPEED_FRAC;
          // WO-SA-B64-V3-ADD2 (t2885u): ichthyosaur / plesiosaur / mosasaur chase at exactly 0.50x the
          // player's NORMAL unboosted top speed (pTop never includes the 3x boost). Regular sharks unchanged.
          const chaseSpd = PREHISTORIC_DINO_PREDATORS.has(s.kind)
            ? pTop * DINO_CHASE_FRAC
            : pTop * ((cLo + cHi) * 0.5);
          chasingNow = true;
          const inv = 1 / Math.max(0.01, dist);
          s.vx += (dx * inv * chaseSpd - s.vx) * clamp(dt * 3.5, 0, 1);
          s.vy += (dy * inv * chaseSpd - s.vy) * clamp(dt * 3.5, 0, 1);
          if (s.chaseTimerS >= PREDATOR_CHASE_MAX_S) {
            s.chaseTimerS = 0;
            s.restTimerS = PREDATOR_REST_S;
          }
        }
      } else {
        s.telegraphS = Math.max(0, s.telegraphS - dt * 2);
        s.chaseTimerS = 0;
        s.vy *= Math.exp(-dt * 2);
      }
      // WO-SA-B64-V3-ADD2 (t2885u): outside an active chase, dinos settle back to idle patrol <= 0.45x pTop
      if (PREHISTORIC_DINO_PREDATORS.has(s.kind) && !chasingNow) {
        const idleMax = pTop * DINO_IDLE_FRAC;
        const spd = Math.hypot(s.vx, s.vy);
        if (spd > idleMax) {
          const k = idleMax / spd;
          s.vx *= k;
          s.vy *= k;
        }
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (Math.abs(s.vx) > 0.1) s.facing = s.vx >= 0 ? 1 : -1;

      // STRICT HITBOX-EDGE LAYER 1 LEASH INVARIANT (M-717375 / WO-SA-MATH-1B):
      // Top hitbox edge of every lethal predator (and all deep anglers/orcas) MUST satisfy depth - halfHitbox >= 1.60.
      if (isLethalNow || DEEP_SPECIAL_PREDATORS.has(s.kind)) {
        const leashCenterY = -(PREDATOR_RULES.L1_LEASH_DEPTH * DEPTH_M_PER_H) - s.radiusM;
        if (s.y > leashCenterY) {
          s.y = leashCenterY;
          if (s.vy > 0) s.vy = -Math.abs(s.vy) * 0.6;
          s.chaseTimerS = 0;
        }
      } else if (s.y > -1.0) {
        s.y = -1.0;
        if (s.vy > 0) s.vy = 0;
      }
      // WO-SA-B64-V5-FIX-SIM: each Phase-4 giant keeps its own vertical ceiling (top hitbox edge),
      // even while chasing or pushed upward: manta >= 96 m, squid & sperm whale >= 160 m,
      // blue whale >= 260 m. Layer 3 / abyss titans never enter Layer 2 (96-160 m).
      if (PHASE4_GIANT_SET.has(s.kind)) {
        const ceilM = PHASE4_DEEP_GIANTS[s.kind].minDepthM;
        const ceilCenterY = -ceilM - s.radiusM;
        if (s.y > ceilCenterY) {
          s.y = ceilCenterY;
          if (s.vy > 0) s.vy = -Math.abs(s.vy) * 0.6;
          s.chaseTimerS = 0;
        }
      }

      // Collision check (1:1 visual-to-hitbox parity)
      const hitDist = Math.hypot(s.x - p.x, s.y - p.y);
      if (hitDist <= p.radiusM + s.radiusM) {
        if (s.lengthM <= p.lengthM * PREDATOR_RULES.FOOD_REL && !this._isTooSmallToEat(s.lengthM)) {
          this._consumeFood(12, 2.5, s.x, s.y, true);
          this.sharks.splice(i, 1);
        } else if (isLethalNow && !p.airborne && getDepthLayer(this.getDepthRaw(p.y)) >= 2) {
          // Player eaten by lethal deep predator!
          p.hp = 0;
          // WO-SA-B64-V4-A: end the run once, but keep updating the remaining predators this frame
          if (this.phase === "play") this._endRun("Gulp! Eaten by a larger predator.");
        }
      }
    }

    if (anyWarning && !this.predatorWarning) {
      this._emit("predator_warning", {});
    }
    this.predatorWarning = anyWarning;
  }

  // ---- Surface Ship & Tanker Full-Breach Gate (M-717368) ----

  /**
   * Pure evaluator for vessel contact. Zero underwater ship-bite (Build 63 game.js:1073 removed).
   * Returns 'eat' | 'bump' | 'ignore'.
   */
  evaluateVesselContact(vessel, overridePlayer = null) {
    const p = overridePlayer || this.player;
    const sp = this.species || SHARK_SPECIES_BY_KEY.white;

    if (!vessel || (vessel.bumpImmuneS > 0 && !p.airborne)) return "ignore";

    const tier = vessel.rungId;
    const sizeOk = p.lengthM >= vessel.eatThresholdM;

    // 1. Surfers & Swimmers: edible via airborne breach OR shallow surface lunge
    if (tier === "surfer" || tier === "swimmer") {
      if (!sizeOk) return "bump";
      if (p.biteCooldownS > 0) return "ignore";
      const nearSurface = p.airborne || p.y >= -2.5;
      return nearSurface ? "eat" : "ignore";
    }

    // 2. Sailboat (9 m): qualified airborne breach OR upward charge-ram (never flat surface cruising)
    if (tier === "sailboat") {
      if (!sizeOk) return "bump";
      if (p.airborne) {
        if ((p.apexScreenFrac || 0) < MIN_BREACH_APEX_FRAC) return "bump";
        const ok = TANKER_BREACH.canBreachVessel("sailboat", p, sp.leap);
        return ok ? "eat" : "bump";
      }
      // Upward charge-ram while rising fast near surface
      const topSpeed = this.getPlayerTopSpeedMps();
      const isChargeRam = p.vy >= topSpeed * 0.70 && p.y >= -4.0;
      return isChargeRam ? "eat" : "bump";
    }

    // 3. Cargo Ship (140 m): strictly lengthM >= 140 m AND airborne breach (zero underwater bite!)
    if (tier === "large_ship" || tier === "cargo") {
      if (!sizeOk || !p.airborne) return "bump";
      if ((p.launchPower || 0) >= 0.25 && (p.exitAngleDeg || 0) >= 20 && ((p.predictedApexFrac || 0) >= 0.08 && p.y > 0 || (p.airborneSec || 0) >= 0.20)) {
        return "eat";
      }
      return TANKER_BREACH.canBreachVessel("cargo", p, sp.leap) ? "eat" : "bump";
    }

    // 4. Oil Tanker (300 m, WO-SA-B64-V2B-3 t2878u): strictly player_size >= 300 m AND relaxed airborne breach (NEVER !p.airborne!)
    if (tier === "tanker") {
      if (!sizeOk || !p.airborne) return "bump";
      const powerOk = (p.launchPower || 0) >= 0.25;
      const angleOk = (p.exitAngleDeg || 0) >= 20;
      const liveArcOk = (p.predictedApexFrac || 0) >= MIN_BREACH_APEX_FRAC && p.y > 0;
      const completedArcOk = (p.airborneSec || 0) >= 0.20;
      return powerOk && angleOk && (liveArcOk || completedArcOk) ? "eat" : "bump";
    }

    return "bump";
  }

  _updateVessels(dt) {
    const p = this.player;
    for (let i = this.vessels.length - 1; i >= 0; i--) {
      const v = this.vessels[i];
      v.x += v.vx * dt;
      if (v.bumpImmuneS > 0) v.bumpImmuneS = Math.max(0, v.bumpImmuneS - dt);

      const dist = Math.hypot(v.x - p.x, v.y - p.y);
      const hitRange = p.radiusM + v.radiusM;
      const canEatThisVessel = p.lengthM >= v.eatThresholdM;
      const airborneHullHit =
        p.airborne &&
        canEatThisVessel &&
        (v.rungId === "tanker" || v.rungId === "large_ship" || v.rungId === "sailboat") &&
        Math.abs(v.x - p.x) <= p.radiusM + Math.max(v.radiusM, v.lengthM * 0.55) &&
        p.y >= -p.radiusM * 0.5 &&
        p.y <= Math.max(v.radiusM * 2.6, p.radiusM * 2.4, 18);
      const isRisingForBreach = !p.airborne && (v.rungId === "tanker" || v.rungId === "large_ship") && p.vy > 1.5;
      const underwaterSurfaceHull =
        !p.airborne &&
        (v.rungId === "tanker" || v.rungId === "large_ship")
          ? Math.abs(v.x - p.x) <= p.radiusM + v.radiusM && p.y > -Math.min(6, p.radiusM * 0.35)
          : dist <= hitRange;
      if (!isRisingForBreach && (underwaterSurfaceHull || airborneHullHit)) {
        let verdict = this.evaluateVesselContact(v);
        // WO-SA-B64-V3-ADD1: vessels < 8% of player length are swum past (no eat / no bump);
        // a >= 300 m shark's breached tanker is always exempt.
        const tankerExempt = v.rungId === "tanker" && p.lengthM >= 300 && p.airborne;
        if (verdict === "eat" && !tankerExempt && this._isTooSmallToEat(v.lengthM)) verdict = "ignore";
        if (verdict === "eat") {
          const isBig = v.rungId === "large_ship" || v.rungId === "tanker";
          this._consumeFood(v.points, v.growthPts, v.x, v.y, isBig);
          if (v.rungId === "surfer" || v.rungId === "swimmer") {
            p.biteCooldownS = TANKER_BREACH.biteCooldownS;
            this.stats.surfacePreyEaten += 1;
          } else if (v.rungId === "sailboat") {
            this.stats.sailboatsEaten += 1;
          } else if (v.rungId === "large_ship") {
            this.stats.cargoEaten += 1;
          } else if (v.rungId === "tanker") {
            this.stats.tankersEaten += 1;
            this.stats.fullBreaches += 1;
            this._emit("tanker_destroy", { x: v.x, y: v.y, points: v.points });
          }
          this.vesselRespawnCooldownS = Math.max(this.vesselRespawnCooldownS, TANKER_BREACH.vesselRespawnMinS);
          this.vessels.splice(i, 1);
        } else if (verdict === "bump") {
          // Physical bump / bounce only — no eat, no kill
          v.bumpImmuneS = 1.5;
          p.vy = -Math.max(4, Math.abs(p.vy) * 0.65);
          p.vx *= -0.45;
          p.y = Math.min(p.y, -Math.max(0.5, p.radiusM));
          p.stunS = 0.25;
          if (!this.calmMode) this.cameraShake = 0.35;
          this._emit("vessel_bump", { x: v.x, y: v.y, tier: v.rungId });
        }
      }
    }
  }

  // WO-SA-B64-V3-ADD1 (t2884u): minimum edible size = 8% of player length
  _isTooSmallToEat(targetLenM) {
    const ratio = PREDATOR_RULES.MIN_EDIBLE_RATIO ?? 0.08;
    return Number(targetLenM) < this.player.lengthM * ratio;
  }

  _consumeFood(points, growthPts, x, y, big) {
    const p = this.player;
    this.score += points;
    this.stats.eaten += 1;
    p.jawOpen = 1.0;

    // Growth formula per specMath §5.1 (0.88^l gain curve prevents dead plateau & runaway snowball)
    const gainScale = Math.pow(GROWTH_CURVES.GAIN_RATIO, p.internalLvl) * (this.species.grow || 1.0) * this.mode.incomeMult;
    const barFrac = growthPts / GROWTH_CURVES.NEED_BASE;
    // WO-SA-B64-V3-ADD1 (t2884u): slower growth pace (0.45x per bite); level-length table unchanged
    const gained = p.growthNeed * barFrac * gainScale * (GROWTH_CURVES.PACE_MULT ?? 0.45);
    p.growthPts += gained;

    if (!this.calmMode) {
      this.hitstopS = big ? 0.08 : 0.05;
      this.cameraShake = Math.max(this.cameraShake, big ? 0.45 : 0.18);
    }
    this._emit("chomp", { x, y, points, big });

    // Level-up check
    while (p.growthPts >= p.growthNeed) {
      p.growthPts -= p.growthNeed;
      p.internalLvl += 1;
      p.hudSize = hudSizeFromLevel(p.internalLvl);
      p.growthNeed = growthNeedForLevel(p.internalLvl);
      p.lengthM = lengthAtLevel(this.species, p.internalLvl);
      p.radiusM = p.lengthM * 0.22;
      this._emit("level_up", {
        internalLvl: p.internalLvl,
        hudSize: p.hudSize,
        lengthM: p.lengthM,
        crossedLevel17: p.internalLvl === LEVEL_17.INTERNAL_LVL_16,
        reachedTankerSize: this.isTankerSizeReached(),
      });
    }
  }

  _updateCamera(dt) {
    const framing = cameraFramingForLength(this.player.lengthM, this.viewportAspect);
    this.camera.framing = framing;
    const lerp = clamp(dt * 7.5, 0, 1);
    const lookAheadX = this.player.vx * 0.28;
    this.camera.x += (this.player.x + lookAheadX - this.camera.x) * lerp;
    this.camera.y += (this.player.y - this.camera.y) * lerp;
  }

  _endRun(reason) {
    this.phase = "gameover";
    this.endReason = reason;
    this._emit("game_over", { reason, score: this.score, hudSize: this.player.hudSize });
  }

  // ---- Engine syncWorld(worldState) & HUD Snapshot ----

  getHudState() {
    const p = this.player;
    const depthRaw = this.getDepthRaw();
    const layer = getDepthLayer(depthRaw);
    const tankerSizeReached = this.isTankerSizeReached();
    const boostFrac = clamp(p.boostStamina, 0, 1);

    return {
      phase: this.phase,
      modeId: this.modeId,
      score: this.score,
      timeS: this.timeS,
      timeLeftS: this.timeLeftS,
      hudSize: p.hudSize,
      internalLvl: p.internalLvl,
      lengthM: p.lengthM,
      growthFrac: clamp(p.growthPts / Math.max(0.01, p.growthNeed), 0, 1),
      hpFrac: clamp(p.hp / p.maxHp, 0, 1),
      boostFrac: clamp(boostFrac, 0, 1),
      boostActive: Boolean(p.boostActive),
      boostReady: p.boostStamina > 0.08 && !p.airborne && p.boostLockS <= 0,
      depthRaw,
      layer, // 1 | 2 | 3
      level17GateReached: this.isPostLevel17(),
      predatorWarning: this.predatorWarning,
      // TANKER BREACH meter gated strictly on Tanker Size (>= 300 m), NOT Level 17!
      tankerSizeReached,
      tankerSizeReqM: SCALE_LADDER.tanker,
      breachState: p.breachState,
      breachCharge: p.breachCharge,
      airborne: p.airborne,
      airborneSec: p.airborneSec,
      apexScreenFrac: p.apexScreenFrac,
      exitAngleDeg: p.exitAngleDeg,
      launchPower: p.launchPower,
      canTankerBreach:
        tankerSizeReached &&
        (p.airborne
          ? TANKER_BREACH.canBreachVessel("tanker", p, this.species.leap)
          : p.breachCharge >= TANKER_BREACH.minLaunchPower),
      huntStage: this.modeId === "hunt" ? evaluateHuntStage(this.huntStageId, this.stats) : null,
      stats: { ...this.stats },
      endReason: this.endReason,
    };
  }

  getRenderState(vfxEvents = []) {
    const p = this.player;
    const depthRaw = this.getDepthRaw();
    const blend = getDepthBlend(depthRaw);

    const enemies = this.sharks.map((s) => ({
      id: s.id,
      kind: s.kind || "shark",
      type: s.kind || "shark",
      species: s.speciesKey,
      speciesKey: s.speciesKey,
      modelKey: s.modelKey || s.kind || "shark",
      x: s.x,
      y: s.y,
      z: 0,
      vx: s.vx,
      vy: s.vy,
      facing: s.facing,
      lengthM: s.lengthM,
      radiusM: s.radiusM,
      lethal: s.lethal,
      telegraph: s.telegraphS > 0,
      swimPhase: s.swimPhase,
    }));

    return {
      mode: this.phase === "title" ? "title" : "gameplay",
      phase: this.phase,
      timeS: this.timeS,
      depthRaw,
      layer: blend.layer,
      depthBlend: blend,
      camera: {
        x: this.camera.x,
        y: this.camera.y,
        shake: this.cameraShake,
        ...this.camera.framing,
      },
      player: {
        id: p.id,
        species: p.speciesKey,
        speciesKey: p.speciesKey,
        lvl: p.internalLvl,
        depthRaw,
        x: p.x,
        y: p.y,
        z: 0,
        vx: p.vx,
        vy: p.vy,
        angle: p.angle,
        facing: p.facing,
        lengthM: p.lengthM,
        radiusM: p.radiusM,
        chomp: p.jawOpen,
        jawOpen: p.jawOpen,
        swimPhase: p.swimPhase,
        airborne: p.airborne,
        boost: Boolean(p.boostActive),
        boostActive: Boolean(p.boostActive),
      },
      prey: this.prey.map((e) => ({
        id: e.id,
        kind: e.rungId,
        type: e.rungId,
        rungId: e.rungId,
        asset: e.asset,
        x: e.x,
        y: e.y,
        z: 0,
        vx: e.vx,
        vy: e.vy,
        facing: e.facing,
        lengthM: e.lengthM,
        radiusM: e.radiusM,
        swimPhase: e.swimPhase,
      })),
      enemies,
      sharks: enemies,
      vessels: this.vessels.map((v) => ({
        id: v.id,
        kind: v.rungId,
        type: v.rungId,
        rungId: v.rungId,
        asset: v.asset,
        x: v.x,
        y: v.y,
        z: 0,
        vx: v.vx,
        vy: v.vy,
        facing: v.facing,
        lengthM: v.lengthM,
        radiusM: v.radiusM,
        bumped: v.bumpImmuneS > 0,
      })),
      events: vfxEvents,
    };
  }
}
