/**
 * Shark Attack — Locked Scaling, Depth, Breach, Growth & S24 Ultra Budget Config
 * Pure ES module (zero DOM / Three.js dependencies) so Node tests & browser modules share one source.
 *
 * Locked against:
 *   - specs/sa-scaling-depth-math.md (§6 PARAMS-BEGIN)
 *   - specs/sa-3d-architecture-plan.md (§2.8, §7.4–§7.6)
 *   - assets-v2/models/manifest.json
 */

export const UNIT_SCALE = Object.freeze({
  worldUnitM: 1.0,
  visualHitboxParity: 1.0,
  depthMPerScreenHeight: 60,
});

export const LEVEL_17 = Object.freeze({
  HUD_SIZE_17: 17,
  INTERNAL_LVL_16: 16,
  hudSizeFromLevel(internalLvl) {
    return Math.floor(Number(internalLvl) || 0) + 1;
  },
  levelFromHudSize(hudSize) {
    return Math.max(0, Math.floor(Number(hudSize) || 1) - 1);
  },
});

export const hudSizeFromLevel = LEVEL_17.hudSizeFromLevel;
export const levelFromHudSize = LEVEL_17.levelFromHudSize;

export const DEPTH_LAYERS = Object.freeze({
  L1_MAX: 1.6,
  L2_MAX: 2.8,
  TRANSITION_BAND: 0.1,
  START_DEPTH_BY_ZONE: Object.freeze({ 0: 0.15, 1: 0.2, 2: 0.25, 3: 0.25 }),
  LAYER_1: Object.freeze({ id: 1, key: 'layer_1_safe_sunlit', name: 'Sunlit', min: 0, max: 1.6 }),
  LAYER_2: Object.freeze({ id: 2, key: 'layer_2_open_water_light_risk', name: 'Twilight', min: 1.6, max: 2.8 }),
  LAYER_3: Object.freeze({ id: 3, key: 'layer_3_deep_abyss', name: 'Deep', min: 2.8, max: Infinity }),
});

/**
 * Hard gameplay layer classification from normalized depthRaw (0 at surface, positive downward).
 * @param {number} depthRaw
 * @returns {1|2|3}
 */
export function getDepthLayer(depthRaw) {
  const d = Number.isFinite(depthRaw) ? depthRaw : 0;
  if (d < DEPTH_LAYERS.L1_MAX) return 1;
  if (d < DEPTH_LAYERS.L2_MAX) return 2;
  return 3;
}

/**
 * Smooth visual blend weights across the 0.10-depthRaw transition bands (1.50-1.70, 2.70-2.90).
 * @param {number} depthRaw
 * @returns {{ layer: 1|2|3, l1: number, l2: number, l3: number, abyssT: number }}
 */
export function getDepthBlend(depthRaw) {
  const d = Math.max(0, Number.isFinite(depthRaw) ? depthRaw : 0);
  const b = DEPTH_LAYERS.TRANSITION_BAND;
  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const t12 = smoothstep(DEPTH_LAYERS.L1_MAX - b, DEPTH_LAYERS.L1_MAX + b, d);
  const t23 = smoothstep(DEPTH_LAYERS.L2_MAX - b, DEPTH_LAYERS.L2_MAX + b, d);
  const l1 = 1 - t12;
  const l2 = t12 * (1 - t23);
  const l3 = t23;
  const abyssT = smoothstep(2.8, 4.0, d);
  return { layer: getDepthLayer(d), l1, l2, l3, abyssT };
}

/**
 * Strict real-world scale ladder (1 unit = 1 m, 1:1 visual-to-hitbox parity).
 * Locked order: small_fish (0.35 m) < tuna/turtle (1.1–1.4 m) < surfer (2.2 m) < sailboat (9 m) < cargo_ship (140 m) < oil_tanker (300 m).
 */
export const SCALE_LADDER_RUNGS = Object.freeze([
  Object.freeze({ id: 'plankton', lengthM: 0.06, collisionRadiusM: 0.02, eatThresholdM: 0.0, growthPts: 0.6, points: 1, layer: '1' }),
  Object.freeze({ id: 'small_fish', lengthM: 0.35, collisionRadiusM: 0.09, eatThresholdM: 0.4, growthPts: 1.2, points: 1, layer: '1', asset: 'prey_school_fish' }),
  Object.freeze({ id: 'medium_fish', lengthM: 0.70, collisionRadiusM: 0.17, eatThresholdM: 0.8, growthPts: 1.8, points: 2, layer: '1-2', asset: 'prey_school_fish' }),
  Object.freeze({ id: 'large_fish', lengthM: 1.25, collisionRadiusM: 0.30, eatThresholdM: 1.4, growthPts: 2.4, points: 3, layer: '2-3', asset: 'prey_tuna' }),
  Object.freeze({ id: 'turtle', lengthM: 1.10, collisionRadiusM: 0.30, eatThresholdM: 1.25, growthPts: 2.2, points: 3, layer: '1-2', asset: 'prey_turtle' }),
  Object.freeze({ id: 'tuna', lengthM: 1.40, collisionRadiusM: 0.32, eatThresholdM: 1.5, growthPts: 2.5, points: 4, layer: '2-3', asset: 'prey_tuna' }),
  Object.freeze({ id: 'swimmer', lengthM: 1.80, collisionRadiusM: 0.42, eatThresholdM: 2.0, growthPts: 2.0, points: 15, layer: 'surface' }),
  Object.freeze({ id: 'surfer', lengthM: 2.20, collisionRadiusM: 0.50, eatThresholdM: 2.4, growthPts: 2.0, points: 15, layer: 'surface', asset: 'surfer' }),
  Object.freeze({ id: 'sailboat', lengthM: 9.0, collisionRadiusM: 1.80, eatThresholdM: 9.0, growthPts: 3.0, points: 25, layer: 'surface', asset: 'vessel_sailboat' }),
  Object.freeze({ id: 'large_ship', lengthM: 140.0, collisionRadiusM: 22.0, eatThresholdM: 140.0, growthPts: 4.0, points: 40, layer: 'surface', asset: 'vessel_cargo' }),
  Object.freeze({ id: 'tanker', lengthM: 300.0, collisionRadiusM: 45.0, eatThresholdM: 300.0, growthPts: 5.0, points: 55, layer: 'surface', asset: 'vessel_tanker' }),
]);

export const SCALE_LADDER = Object.freeze({
  plankton: 0.06,
  small_fish: 0.35,
  medium_fish: 0.70,
  turtle: 1.10,
  large_fish: 1.25,
  tuna: 1.40,
  swimmer: 1.80,
  surfer_board: 2.20,
  surfer: 2.20,
  sailboat: 9.0,
  cargo_ship: 140.0,
  large_ship: 140.0,
  oil_tanker: 300.0,
  tanker: 300.0,
  byId: Object.freeze(Object.fromEntries(SCALE_LADDER_RUNGS.map((r) => [r.id, r]))),
});

export function eatThreshold(rungId) {
  const rung = SCALE_LADDER.byId[rungId];
  return rung ? rung.eatThresholdM : 0;
}

const _bar = (v) => Math.max(1, Math.min(5, Math.round(v)));
const _sp = (s) => {
  const startLenM = Math.max(1.0, Number((s.adultLenM * 0.4).toFixed(4)));
  const startDepthRaw = DEPTH_LAYERS.START_DEPTH_BY_ZONE[s.zone] ?? 0.15;
  const bars = s.bars || Object.freeze({
    Size: _bar(1 + (s.sizeTrait - 0.8) * 8),
    Speed: _bar((s.speed - 0.75) * 10),
    Jump: _bar((s.leap - 0.6) * 6),
  });
  return Object.freeze({
    id: s.key,
    key: s.key,
    name: s.name,
    zone: s.zone,
    startDepthRaw,
    adultLenM: s.adultLenM,
    startLenM,
    sizeTrait: s.sizeTrait,
    speed: s.speed,
    acc: s.acc,
    turn: s.turn,
    catchR: s.catchR ?? 1.0,
    leap: s.leap,
    grow: s.grow,
    filter: Boolean(s.filter),
    hammer: Boolean(s.hammer),
    stripe: s.stripe ?? null,
    colors: Object.freeze({ body: s.body, hi: s.hi, belly: s.belly, ext: s.ext }),
    desc: s.desc,
    bars,
  });
};

/**
 * All 20 playable shark species (every species starts in Layer 1 per locked Math §2.2).
 */
export const SHARK_SPECIES = Object.freeze([
  _sp({ key: 'white', name: 'Great White', zone: 1, adultLenM: 5.0, sizeTrait: 1.2, speed: 1.12, acc: 0.8, turn: 0.8, catchR: 1.0, leap: 1.0, grow: 1.0, body: '#5d6e7e', hi: '#93a3b0', belly: '#eceff1', ext: '#26323d', desc: 'Biggest and fastest, but turns wide and speeds up slowly.', bars: Object.freeze({ Size: 5, Speed: 5, Jump: 3 }) }),
  _sp({ key: 'hammer', name: 'Hammerhead', zone: 0, adultLenM: 3.5, sizeTrait: 1.0, speed: 1.0, acc: 1.0, turn: 1.3, catchR: 1.35, leap: 0.9, grow: 1.0, hammer: true, body: '#6a7a74', hi: '#a2afa9', belly: '#e9ece8', ext: '#2e3a35', desc: 'Turns the tightest and grabs surfers best. Jumps a bit lower.', bars: Object.freeze({ Size: 3, Speed: 3, Jump: 2 }) }),
  _sp({ key: 'tiger', name: 'Tiger Shark', zone: 1, adultLenM: 4.3, sizeTrait: 0.9, speed: 1.0, acc: 1.3, turn: 1.05, catchR: 1.0, leap: 1.2, grow: 1.5, stripe: '#2c281b', body: '#7a7660', hi: '#b0a988', belly: '#efe9d8', ext: '#3a3626', desc: 'Smallest, but quick off the mark, jumps highest and grows fast.', bars: Object.freeze({ Size: 2, Speed: 3, Jump: 5 }) }),
  _sp({ key: 'blacktip', name: 'Blacktip Reef', zone: 0, adultLenM: 1.6, sizeTrait: 0.8475, speed: 1.05, acc: 1.25, turn: 1.25, leap: 1.1, grow: 1.3, body: '#a69c84', hi: '#cbc2a8', belly: '#f6f4ee', ext: '#4a4636', desc: 'Sunlit reefs. Small and nimble, black tips on every fin.' }),
  _sp({ key: 'reef', name: 'Grey Reef', zone: 0, adultLenM: 1.9, sizeTrait: 0.8853, speed: 1.05, acc: 1.15, turn: 1.2, leap: 1.0, grow: 1.25, body: '#66788c', hi: '#9fb0c0', belly: '#eef1f3', ext: '#27323d', desc: 'Sunlit reefs. Plain grey, broad black edge on the tail.' }),
  _sp({ key: 'lemon', name: 'Lemon Shark', zone: 0, adultLenM: 2.8, sizeTrait: 0.9706, speed: 1.0, acc: 1.05, turn: 1.1, leap: 1.0, grow: 1.0, body: '#a8925a', hi: '#cdb985', belly: '#f3ecd6', ext: '#5a4c2a', desc: 'Sunlit shallows. Yellow-brown, two big back fins.' }),
  _sp({ key: 'nurse', name: 'Nurse Shark', zone: 0, adultLenM: 2.8, sizeTrait: 0.9706, speed: 0.85, acc: 0.95, turn: 1.05, leap: 0.8, grow: 1.0, body: '#8a6a46', hi: '#a98a63', belly: '#d8c7a8', ext: '#4a3622', desc: 'Sunlit sea floor. Slow but sturdy, whiskers on the snout.' }),
  _sp({ key: 'whale', name: 'Whale Shark', zone: 0, adultLenM: 12.0, sizeTrait: 1.2908, speed: 0.85, acc: 0.75, turn: 0.75, leap: 0.7, grow: 0.9, filter: true, body: '#3f566b', hi: '#5f7a90', belly: '#e4e9ec', ext: '#22313f', desc: 'Sunlit open sea. The biggest fish of all. Gentle filter feeder.' }),
  _sp({ key: 'mako', name: 'Shortfin Mako', zone: 1, adultLenM: 3.2, sizeTrait: 1.0, speed: 1.2, acc: 1.3, turn: 0.95, leap: 1.3, grow: 1.0, body: '#2e4d8c', hi: '#5f86c4', belly: '#f2f4f8', ext: '#162648', desc: 'Open water. The fastest shark in the sea.' }),
  _sp({ key: 'blue', name: 'Blue Shark', zone: 1, adultLenM: 3.1, sizeTrait: 0.993, speed: 1.1, acc: 1.05, turn: 1.1, leap: 1.0, grow: 1.0, body: '#2f6ec4', hi: '#6ea3e6', belly: '#f3f6fb', ext: '#173a6c', desc: 'Open water. Slim, bright blue, very long side fins.' }),
  _sp({ key: 'bull', name: 'Bull Shark', zone: 1, adultLenM: 2.6, sizeTrait: 0.9543, speed: 1.0, acc: 1.15, turn: 1.05, leap: 1.0, grow: 1.2, body: '#85887f', hi: '#adb0a6', belly: '#efefe9', ext: '#363a34', desc: 'Open water and rivers. Stocky, short blunt snout.' }),
  _sp({ key: 'whitetip', name: 'Oceanic Whitetip', zone: 1, adultLenM: 3.0, sizeTrait: 0.9858, speed: 1.0, acc: 1.0, turn: 1.05, catchR: 1.15, leap: 1.0, grow: 1.0, body: '#77705f', hi: '#a8a291', belly: '#f0eee6', ext: '#38352c', desc: 'Open ocean. Long paddle fins with white tips.' }),
  _sp({ key: 'thresher', name: 'Thresher', zone: 2, adultLenM: 4.5, sizeTrait: 1.075, speed: 1.05, acc: 1.0, turn: 1.15, leap: 1.15, grow: 1.0, body: '#5b5a7c', hi: '#8b8aac', belly: '#eceaf2', ext: '#2b2a45', desc: 'Deep water. Whips prey with a giant tail. Big eyes.' }),
  _sp({ key: 'sixgill', name: 'Bluntnose Sixgill', zone: 2, adultLenM: 4.8, sizeTrait: 1.0892, speed: 0.9, acc: 0.9, turn: 0.9, leap: 1.0, grow: 1.0, body: '#5c5246', hi: '#7d7263', belly: '#a59a8a', ext: '#2e281f', desc: 'Deep water. One back fin far back, six gill slits.' }),
  _sp({ key: 'goblin', name: 'Goblin Shark', zone: 2, adultLenM: 3.5, sizeTrait: 1.0197, speed: 0.85, acc: 1.1, turn: 1.0, catchR: 1.25, leap: 1.0, grow: 1.0, body: '#c99090', hi: '#e3b4b2', belly: '#efd2cf', ext: '#8a5a60', desc: 'Deep water. Long flat snout and a jaw that shoots out.' }),
  _sp({ key: 'megamouth', name: 'Megamouth', zone: 2, adultLenM: 5.5, sizeTrait: 1.1192, speed: 0.8, acc: 0.8, turn: 0.8, leap: 0.7, grow: 1.0, filter: true, body: '#4a4441', hi: '#6c6460', belly: '#bdb4ad', ext: '#262220', desc: 'Deep water. Huge round head and giant mouth. Filter feeder.' }),
  _sp({ key: 'cookie', name: 'Cookiecutter', zone: 2, adultLenM: 0.45, sizeTrait: 0.8, speed: 1.05, acc: 1.3, turn: 1.3, leap: 1.2, grow: 1.6, body: '#9a8068', hi: '#bfa688', belly: '#d6c3a8', ext: '#5a4636', desc: 'Deep water. Tiny, dark collar behind the head, glowing belly.' }),
  _sp({ key: 'frilled', name: 'Frilled Shark', zone: 3, adultLenM: 1.7, sizeTrait: 0.8608, speed: 0.9, acc: 1.1, turn: 1.2, leap: 1.0, grow: 1.3, body: '#5a4a3f', hi: '#7a6a5d', belly: '#8f8072', ext: '#2e241d', desc: 'Abyss. Eel-like body and frilly gills. Ancient.' }),
  _sp({ key: 'lantern', name: 'Velvet Lantern', zone: 3, adultLenM: 0.45, sizeTrait: 0.8, speed: 1.05, acc: 1.3, turn: 1.3, leap: 1.2, grow: 1.6, body: '#3e3128', hi: '#5d4c3f', belly: '#0d0f14', ext: '#1d1712', desc: 'Abyss. Tiny shark with a glowing blue belly.' }),
  _sp({ key: 'greenland', name: 'Greenland Shark', zone: 3, adultLenM: 5.5, sizeTrait: 1.1192, speed: 0.8, acc: 0.85, turn: 0.85, leap: 0.75, grow: 0.9, body: '#5d5f63', hi: '#7f8186', belly: '#9a9ca0', ext: '#2e3034', desc: 'Abyss. Thick, slow, tiny fins. Lives for 400 years.' }),
]);

export const SHARK_SPECIES_BY_KEY = Object.freeze(
  Object.fromEntries(SHARK_SPECIES.map((s) => [s.key, s]))
);

export const PREDATOR_RULES = Object.freeze({
  FOOD_REL: 0.87,
  MIN_EDIBLE_RATIO: 0.08, // WO-SA-B64-V3-ADD1 (t2884u): prey/AI/vessels smaller than 8% of player length are swum past, never eaten
  EAT_REL: 1.3,
  L1_SIZE_CAP_FRAC: 0.84,
  L1_PREDATOR_SPAWN_WEIGHT: 0,
  L1_LEASH_DEPTH: 1.6,
  L1_APEX_ALLOWED: false,
  L2_PRE17_RATIO: Object.freeze([1.35, 1.5]),
  L2_POST17_RATIO: Object.freeze([1.35, 1.6]),
  l2LethalCapPre17: 1,
  l2LethalCapPost17: 2,
  L2_LETHAL_ROLL_P: 0.35,
  L2_MANDATORY_BEFORE_17: false,
  L3_RATIO: Object.freeze([1.5, 2.2]),
  L3_CAP_RATIO: 2.6,
  DEPTH_K: 0.15,
  DYN_PER_LEVEL: 0.03,
  DYN_CAP: 1.3,
  L2_CHASE_SPEED_FRAC: Object.freeze([0.6, 0.7]),
  L3_CHASE_SPEED_FRAC: Object.freeze([0.65, 0.78]),
  L2_DODGE_SUCCESS: 0.85,
  START_GRACE_S: 10,
  capsPerScreen: Object.freeze({ L1: 0, L2_pre17: 1, L2_post17: 2, L3_pre17: 2, L3_post17: 3 }),
  foodFloorPerScreen: Object.freeze({ L1: 4, L2: 3, L3: 2 }),
});

/**
 * Surface ship & oil tanker full-breach gate (Build 63 bite-from-below ship farming removed).
 */
export const TANKER_BREACH = Object.freeze({
  // Locked oil tanker thresholds
  minLaunchPower: 0.80,
  minExitAngleDeg: 50,
  minApexScreenFrac: 0.22,
  minAirborneSec: 0.80,
  // Tiered surface vessel thresholds
  sailboat: Object.freeze({ minLaunchPower: 0.45, minExitAngleDeg: 35, minApexScreenFrac: 0.08, minAirborneSec: 0.30 }),
  cargo: Object.freeze({ minLaunchPower: 0.60, minExitAngleDeg: 40, minApexScreenFrac: 0.14, minAirborneSec: 0.55 }),
  tanker: Object.freeze({ minLaunchPower: 0.80, minExitAngleDeg: 50, minApexScreenFrac: 0.22, minAirborneSec: 0.80 }),
  // Anti-cheese & cooldowns
  breachCooldownS: 1.2,
  vesselRespawnMinS: 6.0,
  biteCooldownS: 0.45,
  allowBiteFromBelow: false,
  /**
   * Low-leap species (Whale 0.7, Megamouth 0.7, Greenland 0.75) reach max apex 0.32 * 0.80 * leap.
   */
  requiredTankerApexFrac(speciesLeap = 1.0) {
    const leap = Math.max(0.5, Number(speciesLeap) || 1.0);
    return Math.min(0.22, 0.32 * 0.80 * leap);
  },
  canBreachVessel(tier, breach, speciesLeap = 1.0) {
    if (!breach || !breach.airborne) return false;
    const t = tier === 'tanker' || tier === 'oil_tanker'
      ? this.tanker
      : tier === 'cargo' || tier === 'large_ship' || tier === 'cargo_ship'
        ? this.cargo
        : this.sailboat;
    const reqApex = (tier === 'tanker' || tier === 'oil_tanker')
      ? this.requiredTankerApexFrac(speciesLeap)
      : t.minApexScreenFrac;
    return (
      (breach.launchPower ?? 0) >= t.minLaunchPower &&
      (breach.exitAngleDeg ?? 0) >= t.minExitAngleDeg &&
      (breach.apexScreenFrac ?? 0) >= reqApex &&
      (breach.airborneSec ?? 0) >= t.minAirborneSec
    );
  },
});

export const GROWTH_CURVES = Object.freeze({
  NEED_BASE: 3,
  PACE_MULT: 0.45, // WO-SA-B64-V3-ADD1 (t2884u): growth gained per bite slowed to 0.45x (~2.2x slower)
  NEED_RATIO: 1.25,
  STEP: 1.175,
  START: 0.4,
  START_FLOOR_M: 1.0,
  GAIN_RATIO: 0.88,
  MAX_LEVEL_TIME_GROWTH: 1.3,
  incomeBarPerS: Object.freeze({ L1: 0.095, L2: 0.108, L3: 0.127, SURFACE: 0.114 }),
  TIMED: Object.freeze({ id: 'timed', name: 'Timed', incomeMult: 1.0, timeLimitS: 60 }),
  ENDLESS: Object.freeze({ id: 'endless', name: 'Endless', incomeMult: 1.0, timeLimitS: 2400 }),
  OCEAN_HUNT: Object.freeze({ id: 'ocean_hunt', name: 'Ocean Hunt', incomeMult: 0.75, timeLimitS: 2400 }),
  STRUCTURED: Object.freeze({ id: 'ocean_hunt', name: 'Ocean Hunt', incomeMult: 0.75, timeLimitS: 2400 }),
});

/**
 * Player shark length in metres at internal level lvl (lvl 0 = HUD Size 1, lvl 16 = HUD Size 17).
 * @param {string|object} speciesOrKey
 * @param {number} internalLvl
 * @returns {number}
 */
export function lengthAtLevel(speciesOrKey, internalLvl = 0) {
  const sp = typeof speciesOrKey === 'string'
    ? (SHARK_SPECIES_BY_KEY[speciesOrKey] || SHARK_SPECIES_BY_KEY.white)
    : (speciesOrKey || SHARK_SPECIES_BY_KEY.white);
  const base = Math.max(GROWTH_CURVES.START_FLOOR_M, (sp.adultLenM || 5.0) * GROWTH_CURVES.START);
  const lvl = Math.max(0, Number(internalLvl) || 0);
  return base * Math.pow(GROWTH_CURVES.STEP, lvl);
}

/**
 * Growth points needed to advance from internalLvl to internalLvl + 1.
 * @param {number} internalLvl
 * @returns {number}
 */
export function growthNeedForLevel(internalLvl = 0) {
  const lvl = Math.max(0, Math.floor(Number(internalLvl) || 0));
  return GROWTH_CURVES.NEED_BASE * Math.pow(GROWTH_CURVES.NEED_RATIO, lvl);
}

/**
 * Dynamic 3D camera distance and visible span (metres) for a given player length.
 * Smoothly pulls back from ~10 m (start shark & 0.35 m school fish) up to ~280 m (300 m tanker breach).
 * @param {number} playerLenM
 * @param {number} viewportAspect
 * @returns {{ distanceM: number, verticalSpanM: number, horizontalSpanM: number, nearM: number, farM: number }}
 */
export function cameraFramingForLength(playerLenM = 2.0, viewportAspect = 16 / 9) {
  const len = Math.max(1.0, Number(playerLenM) || 2.0);
  const aspect = Math.max(0.45, Math.min(3.0, Number(viewportAspect) || 1.777));
  // Keep shark ~14-18% of horizontal viewport width, scaling smoothly up to giant breach framing
  const verticalSpanM = Math.max(7.5, len * 4.4);
  const fovRad = (48 * Math.PI) / 180;
  const distanceM = (verticalSpanM * 0.5) / Math.tan(fovRad * 0.5);
  const horizontalSpanM = verticalSpanM * aspect;
  const nearM = Math.max(0.15, distanceM * 0.015);
  const farM = Math.max(420, distanceM * 14);
  return { distanceM, verticalSpanM, horizontalSpanM, nearM, farM };
}

/**
 * Samsung S24 Ultra formal performance cap (0.25x / M-952517): 60 fps sustained 20 min.
 */
export const PERF_BUDGET = Object.freeze({
  maxDrawCalls: 60,
  targetTrisMin: 80000,
  targetTrisMax: 120000,
  maxLights: 3,
  shadowMaps: 0,
  ao: false,
  dprCap: 1.75,
  targetFps: 60,
  QUALITY_TIERS: Object.freeze([
    Object.freeze({ tier: 0, dprCap: 1.75, particleScale: 1.0, godRayCount: 6, causticsEnabled: true }),
    Object.freeze({ tier: 1, dprCap: 1.50, particleScale: 0.85, godRayCount: 6, causticsEnabled: true }),
    Object.freeze({ tier: 2, dprCap: 1.25, particleScale: 0.70, godRayCount: 4, causticsEnabled: true }),
    Object.freeze({ tier: 3, dprCap: 1.10, particleScale: 0.55, godRayCount: 3, causticsEnabled: true }),
    Object.freeze({ tier: 4, dprCap: 1.00, particleScale: 0.40, godRayCount: 2, causticsEnabled: false }),
    Object.freeze({ tier: 5, dprCap: 0.85, particleScale: 0.25, godRayCount: 0, causticsEnabled: false }),
  ]),
});

export const DEPTH_CONFIG = Object.freeze({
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
  PERF_BUDGET,
  getDepthLayer,
  getDepthBlend,
  hudSizeFromLevel,
  levelFromHudSize,
  eatThreshold,
  lengthAtLevel,
  growthNeedForLevel,
  cameraFramingForLength,
});

export default DEPTH_CONFIG;
