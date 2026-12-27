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
import { getMode, getHuntStage, evaluateHuntStage, getStageBoss, getDifficulty } from "./modes.js";
import { createChallengeCounters, noteChallengeEat, challengeLevelFor, evaluateChallenges } from "./challenges.js";
const DEPTH_M_PER_H = UNIT_SCALE.depthMPerScreenHeight;
export const SEABED_FLOOR_Y = -Infinity;
const BOOST_MULT = 3.0;
const BREACH_HEIGHT_SCALE = 0.5;
const BOOST_TAP_BURST_S = 0.45;
const BOOST_DRAIN_PER_S = 0.36;
const BOOST_REGEN_PER_S = 0.32;
const BOOST_DEPLETE_LOCK_S = 0.35;
const STEER_VK = 0.45;
const STEER_VDEAD = 0.10;
const LAUNCH_MIN_UP_SIN = 0.35;
const LAUNCH_MIN_SPEED_FRAC = 0.45;
const LAUNCH_MIN_POWER = 0.22;
export const PREY_TARGET_BY_LAYER = Object.freeze({ 1: 32, 2: 24, 3: 18 });
const PREY_POOL_CAPS = Object.freeze({ prey_school_fish: 64, prey_tuna: 24, prey_turtle: 16, prey_octopus: 12, plankton: 48 });
const PLANKTON_STARTER_MIN_LEN_M = 0.22;
const PREHISTORIC_DINO_PREDATORS = new Set(["predator_ichthyosaur", "predator_plesiosaur", "predator_mosasaur"]);
const DINO_CHASE_FRAC = 0.50;
const DINO_IDLE_FRAC = 0.43;
const DEEP_BELOW_TOP_M = 96;
const DEEP_BELOW_SPAWN_GAP_M = 14;
const DEEP_BELOW_SPAWN_MIN_BOTTOM_M = 150;
const DEEP_BELOW_SPAWN_BOTTOM_GAP_M = 80;
const DEEP_BELOW_SPAN_M = 140;
const DEEP_BELOW_COUNT = 4;
const DEEP_BELOW_MAX_TOTAL = 8;
const DEEP_BELOW_MAX_ATTACKERS = 2;
const PREDATOR_CHASE_MAX_S = 6.0;
const PREDATOR_REST_S = 1.5;
const PREDATOR_TELEGRAPH_S = 0.25;
const DEPTH_TIER_L2_END_M = 160;
const DEPTH_TIER_L3_END_M = 260;
function depthTierPredatorLengthM(kind, depthM, r) {
let lenM;
if (depthM < DEPTH_TIER_L2_END_M) {
lenM = kind === "predator_ichthyosaur" ? 8.0 : 3.5 + r * 5.5;
} else if (depthM < DEPTH_TIER_L3_END_M) {
lenM = 10 + r * 10;
if (kind === "predator_plesiosaur") lenM = 12.0;
else if (kind === "predator_mosasaur") lenM = 16.0;
} else {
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
"deep_giant_manta",
"deep_giant_squid",
"deep_sperm_whale",
"deep_blue_whale",
]);
export const PHASE4_DEEP_GIANTS = Object.freeze({
deep_giant_manta: Object.freeze({ minDepthM: 96, maxDepthM: 160, lenLoM: 6, lenHiM: 8 }),
deep_giant_squid: Object.freeze({ minDepthM: 160, maxDepthM: Infinity, lenLoM: 14, lenHiM: 22 }),
deep_sperm_whale: Object.freeze({ minDepthM: 160, maxDepthM: Infinity, lenLoM: 18, lenHiM: 26 }),
deep_blue_whale: Object.freeze({ minDepthM: 260, maxDepthM: Infinity, lenLoM: 28, lenHiM: 40 }),
});
export const PHASE4_DEEP_GIANT_IDS = Object.freeze(Object.keys(PHASE4_DEEP_GIANTS));
const PHASE4_GIANT_SET = new Set(PHASE4_DEEP_GIANT_IDS);
const PHASE4_GIANT_MAX_ALIVE = 4;
export function phase4GiantLengthM(kind, depthM, r) {
const g = PHASE4_DEEP_GIANTS[kind];
if (!g) return null;
const rr = Math.max(0, Math.min(1, Number(r) || 0));
const base = g.lenLoM + rr * (g.lenHiM - g.lenLoM);
if (depthM < DEPTH_TIER_L3_END_M) return base;
const baseLenM = 18 + (depthM - 260) * 0.14;
return base * (baseLenM / 18);
}
const VESSEL_POOL_CAPS = Object.freeze({ surfer: 6, swimmer: 6, sailboat: 4, large_ship: 3, tanker: 2 });
const SURFACE_TARGET_CRAFT = 5;
// WO-SHARK-SPAWN-RETUNE: cargo-size band is player 40 m up to (not incl.) tanker size 300 m
const RETUNE_BIG_BAND_MAX_M = 300;
function varietyHash01(n) {
let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
h ^= h >>> 13;
h = Math.imul(h, 0xc2b2ae35);
h ^= h >>> 16;
return (h >>> 0) / 4294967296;
}
// WO-SHARK-PROP-SPACING-VARIETY
const VARIETY_SAME_TYPE_MIN_GAP_M = 0.5;
const VARIETY_RANDOM_EXTRA_MAX_M = 1.5;
const VARIETY_LANE_Z_M = Object.freeze({ sailboat: 2.2, surfer: 0.7, swimmer: 0.7 });
const CARGO_VISIBLE_FROM_M = 40;
const TANKER_VISIBLE_FROM_M = 90;
// WO-SHARK-TWIN-SAILBOAT: surface-prop hull lengths (m) from GLB POSITION accessor bounds
// (surfer 2.2, vessel_sailboat 9.0, vessel_cargo 140.0, vessel_tanker 300.0; nodes are identity,
// runtime scale = lengthM / target_length_m = 1). Swimmer is procedural; 1.80 m is its rung length.
const SURFACE_HULL_LENGTH_M = Object.freeze({ surfer: 2.2, swimmer: 1.8, sailboat: 9.0, large_ship: 140.0, tanker: 300.0 });
const SURFACE_SEPARATION_MARGIN_M = 0.25;
export const MIN_BREACH_APEX_FRAC = 0.08;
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
this.phase = "title";
this.modeId = "freeplay";
this.huntStageId = 1;
this.speciesKey = "white";
this.events = [];
this.resetRun({ speciesKey: "white", modeId: "freeplay", huntStageId: 1, startInTitle: true });
}
resetRun({ speciesKey = "white", modeId = "freeplay", huntStageId = 1, startInTitle = false, difficulty = "normal" } = {}) {
const sp = SHARK_SPECIES_BY_KEY[speciesKey] || SHARK_SPECIES_BY_KEY.white;
const mode = getMode(modeId);
this.speciesKey = sp.key;
this.species = sp;
this.modeId = mode.id;
this.mode = mode;
this.difficulty = getDifficulty(difficulty);
this.endlessWave = 1;
this.hunger = 100;
this.combo = 0;
this.comboTimerS = 0;
this.survivalScoreS = 0;
this.invulnerableS = 0;
this.tankerFinale = false;
this.huntStageId = huntStageId || 1;
this.challengeCounters = createChallengeCounters();
this.completedChallenges = new Set();
this.stageBoss = null;
this.stageBossDefeated = false;
this.phase = startInTitle ? "title" : "play";
this.events = [];
const startLenM = lengthAtLevel(sp, 0);
const startDepthRaw = sp.startDepthRaw;
const startY = -Math.min(startDepthRaw * DEPTH_M_PER_H, Math.max(2.4, startLenM * 1.2));
this.timeS = 0;
this.timeLeftS = null;
this.score = 0;
this.endReason = "";
this.hitstopS = 0;
this.cameraShake = 0;
this.lastEnvBeat = { layer: 1, surfSwell: 0, nearPierLane: false, currentDir: 0, currentStrength: 0, updraftStrength: 0 };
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
angle: 0,
facing: 1,
internalLvl: 0,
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
boostGraceS: 0,
boostActive: false,
boostActiveS: 0,
boostCooldownS: 0,
biteCooldownS: 0,
stunS: 0,
jawOpen: 0,
biteAnimS: -1,
jawVisual: 0,
shields: this.difficulty.shields,
swimPhase: 0,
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
this._separateSurfaceVessels();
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
const base = 7.5 + this.player.lengthM * 0.95;
return base * (this.species.speed || 1.0);
}
getDepthRaw(y = this.player.y) {
return Math.max(0, -y) / DEPTH_M_PER_H;
}
_getEnvironmentalBeat(x, y, depthRaw = this.getDepthRaw(y)) {
const layer = getDepthLayer(depthRaw);
const beat = { layer, surfSwell: 0, nearPierLane: false, currentDir: 0, currentStrength: 0, updraftStrength: 0 };
if (layer === 1) {
if (y > -7.0) {
const depthFade = clamp(1 - Math.max(0, -y) / 7.0, 0, 1);
beat.surfSwell = Math.sin(x * 0.085 + this.timeS * 1.5) * depthFade;
const pierMod = (((x % 46) + 46) % 46) - 23;
beat.nearPierLane = Math.abs(pierMod) < 6.5;
}
} else if (layer === 2) {
const wave = Math.sin(y * 0.13 + this.timeS * 0.22);
if (Math.abs(wave) > 0.45) {
beat.currentDir = wave > 0 ? 1 : -1;
beat.currentStrength = clamp((Math.abs(wave) - 0.45) / 0.55, 0, 1);
}
} else {
const plumeMod = (((x % 44) + 44) % 44) - 22;
if (Math.abs(plumeMod) < 6.0) {
beat.updraftStrength = clamp(1 - Math.abs(plumeMod) / 6.0, 0, 1);
}
}
return beat;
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
_seedInitialWorld() {
const spanX = this.camera.framing.horizontalSpanM;
const spanY = this.camera.framing.verticalSpanM;
const px = this.player.x;
const py = this.player.y;
const halfW = spanX * 0.46;
const topY = Math.min(-0.8, py + spanY * 0.42);
const botY = Math.max(-(DEPTH_LAYERS.L1_MAX - 0.08) * DEPTH_M_PER_H, Math.max(py - spanY * 0.44, py - Math.max(3.5, spanY * 0.4)));
const startingTurtles = 4;
for (let t = 0; t < startingTurtles; t++) {
const frac = (t + 0.5) / startingTurtles;
const tx = px + (frac * 2 - 1) * (halfW * 0.85);
const ty = clamp(botY + (0.25 + ((t * 0.31) % 0.6)) * (topY - botY), botY, topY);
this._spawnPreyAt(tx, ty, 1, "turtle");
}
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
const cx = px + ((school + 0.5) / schoolCount) * (2 * halfW) - halfW;
const cy = botY + ((school * 0.37 + 0.2) % 1) * (topY - botY);
const x = clamp(cx + randRange(this._rng, -halfW * 0.16, halfW * 0.16), px - spanX * 0.5, px + spanX * 0.5);
const y = clamp(cy + randRange(this._rng, -spanY * 0.07, spanY * 0.07), botY, topY);
this._spawnPreyAt(x, y, 1);
}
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
const poolKey = this._preyPoolKey(rung.id);
const used = this.prey.filter((e) => this._preyPoolKey(e.rungId) === poolKey).length;
if (used >= PREY_POOL_CAPS[poolKey]) {
rung = SCALE_LADDER.byId.small_fish;
if (this.prey.filter((e) => this._preyPoolKey(e.rungId) === "prey_school_fish").length >= 64) return;
}
let lenM = rung.id === "plankton" ? Math.max(rung.lengthM, PLANKTON_STARTER_MIN_LEN_M) : rung.lengthM;
let radM = rung.id === "plankton" ? rung.collisionRadiusM * (lenM / rung.lengthM) : rung.collisionRadiusM;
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
const pDepthRaw = this.getDepthRaw();
const shift = Math.max(0, pDepthRaw - (DEPTH_LAYERS.L2_MAX + 1.8));
depthRaw = randRange(this._rng, DEPTH_LAYERS.L2_MAX + 0.12 + shift, DEPTH_LAYERS.L2_MAX + 1.8 + shift);
}
const y = -(depthRaw * DEPTH_M_PER_H);
let lethal = false;
if (layer === 1) {
lethal = false;
} else if (this.timeS < PREDATOR_RULES.START_GRACE_S) {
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
if (isFilter) {
lethal = false;
}
let lenM;
if (!lethal) {
const capFrac = layer === 1 ? PREDATOR_RULES.L1_SIZE_CAP_FRAC : 0.83;
lenM = pLen * randRange(this._rng, 0.45, capFrac);
} else {
lenM = depthTierPredatorLengthM(kind, -y, this._rng());
}
if (layer === 1 && !isFilter) {
lenM = Math.min(lenM, pLen * PREDATOR_RULES.L1_SIZE_CAP_FRAC);
lethal = false;
}
const radiusM = lenM * 0.22;
let spawnY = y;
if (lethal || DEEP_SPECIAL_PREDATORS.has(kind)) {
const leashCenterY = -(PREDATOR_RULES.L1_LEASH_DEPTH * DEPTH_M_PER_H) - radiusM;
if (spawnY > leashCenterY) spawnY = leashCenterY;
}
const dir = -side;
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
// Lateral (z) lane stagger: same-type props alternate between a nearer and a farther lane.
// z does not move a prop off the waterline (that is y, which stays 0).
_nextVarietyZ(id) {
const amp = VARIETY_LANE_Z_M[id] || 0;
if (!amp) return 0;
if (!this._varietyLane) this._varietyLane = {};
const n = this._varietyLane[id] || 0;
this._varietyLane[id] = n + 1;
return (n % 2 === 0 ? -1 : 1) * amp * (0.7 + 0.3 * varietyHash01((this._varietySerial || 0) * 2 + 1));
}
_surfaceHalfLen(v) {
const hull = SURFACE_HULL_LENGTH_M[v.rungId] || v.lengthM || 2.2;
return Math.max(hull, v.lengthM || 0) * 0.5;
}
_surfaceRequiredGap(a, b) {
// WO-SHARK-PROP-SPACING-VARIETY: same-type pairs also keep a minimum extra gap plus each
// prop's own random extra, so identical props do not settle into evenly spaced rows.
const same = a.rungId === b.rungId ? VARIETY_SAME_TYPE_MIN_GAP_M + (a.gapExtraM || 0) + (b.gapExtraM || 0) : 0;
return this._surfaceHalfLen(a) + this._surfaceHalfLen(b) + SURFACE_SEPARATION_MARGIN_M + same;
}
// Nearest free x to the requested spawn x (checked against every live surface prop, and against
// predicted positions over the next few seconds so a craft is not born right in front of one
// closing on it). Returns null if no free spot exists inside the spawn band.
_findSurfaceSpot(x, id, dir) {
const me = { rungId: id, lengthM: (SCALE_LADDER.byId[id] || {}).lengthM || 2.2, gapExtraM: this._pendingGapExtraM || 0 };
const speed = id === "tanker" ? 2.2 : id === "large_ship" ? 3.0 : id === "sailboat" ? 3.6 : 1.4;
const vx = dir * speed;
const free = (cx) => {
for (const o of this.vessels) {
const need = this._surfaceRequiredGap(me, o);
if (Math.abs(o.x - cx) < need) return false;
for (const t of [1, 2, 3, 4]) {
if (Math.abs((o.x + o.vx * t) - (cx + vx * t)) < need) return false;
}
}
return true;
};
if (free(x)) return x;
const spanX = this.camera.framing.horizontalSpanM;
const lo = this.player.x - spanX * 1.6;
const hi = this.player.x + spanX * 1.6;
const step = 0.25;
for (let k = 1; k * step <= spanX * 3.2; k++) {
const a = x + k * step;
const b = x - k * step;
if (a <= hi && free(a)) return a;
if (b >= lo && free(b)) return b;
}
return null;
}
// Runtime pass: surface props never pass through or sit inside each other. Pairs closer than
// their hull-length spacing are pushed apart along x, split by inverse hull length.
_divergeSailboats() {
// WO-SHARK-ONE-SAIL-PER-SPAN: adjacent sailboats closer than 1.4 spans turn away from each other.
const span = this._sailSpanNatural();
if (!(span > 0)) return;
const sb = this.vessels.filter((v) => v.rungId === "sailboat").sort((p, q) => p.x - q.x || p.id - q.id);
for (let i = 0; i + 1 < sb.length; i++) {
const a = sb[i], b = sb[i + 1];
if (b.x - a.x < span * 1.4) {
const sa = Math.abs(a.vx) || 3.6, sbv = Math.abs(b.vx) || 3.6;
a.vx = -sa; a.facing = -1;
b.vx = sbv; b.facing = 1;
}
}
}
_separateSurfaceVessels() {
this._divergeSailboats();
const vs = this.vessels;
const n = vs.length;
if (n < 2) return;
// Order left-to-right. "side" remembers which craft was on the left, so a pair keeps its
// left/right order while in contact instead of swapping through each other.
const order = vs.slice().sort((p, q) => p.x - q.x || p.id - q.id);
for (let i = 0; i < n; i++) {
const a = order[i];
for (let j = i + 1; j < n; j++) {
const b = order[j];
const touching = Math.abs(b.x - a.x) < this._surfaceRequiredGap(a, b) + 1e-6;
if (!touching) continue;
if (!a._sepSide) a._sepSide = {};
if (!b._sepSide) b._sepSide = {};
if (a._sepSide[b.id] === undefined) {
let leftIsA;
if (b.x - a.x > 1e-9) leftIsA = true;
else if (a.x - b.x > 1e-9) leftIsA = false;
else leftIsA = a.vx !== b.vx ? a.vx > b.vx : a.id < b.id;
a._sepSide[b.id] = leftIsA ? 1 : -1;
b._sepSide[a.id] = leftIsA ? -1 : 1;
}
}
}
// Sweep left-to-right then right-to-left; each violating pair is split by inverse hull length.
for (let iter = 0; iter < 16; iter++) {
let moved = false;
for (let pass = 0; pass < 2; pass++) {
for (let k = 0; k < n; k++) {
const i = pass === 0 ? k : n - 1 - k;
const a = order[i];
for (let m = 0; m < n; m++) {
const j = pass === 0 ? m : n - 1 - m;
if (j === i) continue;
const b = order[j];
const side = a._sepSide ? a._sepSide[b.id] : undefined;
if (side === undefined) continue;
// left = craft that should stay on the left
const left = side === 1 ? a : b;
const right = side === 1 ? b : a;
const need = this._surfaceRequiredGap(left, right);
const gap = right.x - left.x;
if (gap >= need - 1e-9) continue;
const overlap = need - gap;
const wl = this._surfaceHalfLen(right);
const wr = this._surfaceHalfLen(left);
left.x -= overlap * (wl / (wl + wr));
right.x += overlap * (wr / (wl + wr));
moved = true;
}
}
}
if (!moved) break;
}
// WO-SHARK-PROP-SPACING-VARIETY: same-type extras can leave a crowded chain short of the
// hull gap after 16 sweeps. Finish with hull-only sweeps (never below the original rule).
for (let iter = 0; iter < 16; iter++) {
let moved = false;
for (let i = 0; i < n; i++) {
const a = order[i];
for (let j = i + 1; j < n; j++) {
const b = order[j];
const side = a._sepSide ? a._sepSide[b.id] : undefined;
if (side === undefined) continue;
const left = side === 1 ? a : b;
const right = side === 1 ? b : a;
const need = this._surfaceHalfLen(left) + this._surfaceHalfLen(right) + SURFACE_SEPARATION_MARGIN_M;
const gap = right.x - left.x;
if (gap >= need - 1e-9) continue;
const overlap = need - gap;
const wl = this._surfaceHalfLen(right);
const wr = this._surfaceHalfLen(left);
left.x -= overlap * (wl / (wl + wr));
right.x += overlap * (wr / (wl + wr));
moved = true;
}
}
if (!moved) break;
}
// Forget contact memory for pairs that have separated or whose partner is gone.
const live = new Set(vs.map((v) => v.id));
for (const a of vs) {
if (!a._sepSide) continue;
for (const key of Object.keys(a._sepSide)) {
const b = vs.find((v) => v.id === Number(key));
if (!live.has(Number(key)) || !b || Math.abs(b.x - a.x) >= this._surfaceRequiredGap(a, b) + 1.0) delete a._sepSide[key];
}
}
}
_countVessels(id) {
return this.vessels.filter((v) => v.rungId === id).length;
}
_pickSurfaceVesselTier() {
const tiers = ["swimmer", "surfer", "surfer", "sailboat"];
const open = tiers.filter((t) => this._countVessels(t) < VESSEL_POOL_CAPS[t]);
const list = open.length ? open : ["surfer"];
return list[Math.floor(this._rng() * list.length)];
}
_sailSpanNatural() {
// WO-SHARK-ONE-SAIL-PER-SPAN: natural band = player below cargo size.
return this.player && this.player.lengthM < CARGO_VISIBLE_FROM_M && this.camera && this.camera.framing ? this.camera.framing.horizontalSpanM : 0;
}
_sailWithin(x, dist) {
return this.vessels.some((v) => v.rungId === "sailboat" && Math.abs(v.x - x) < dist);
}
_spawnSurfaceVessel(x, tierId = null) {
let id = tierId || this._pickSurfaceVesselTier();
const sailSpan = this._sailSpanNatural();
if (id === "sailboat" && sailSpan > 0 && this._sailWithin(x, sailSpan * 1.5)) {
id = varietyHash01((this._varietySerial || 0) * 2 + 7) < 0.5 ? "swimmer" : "surfer";
}
const rung = SCALE_LADDER.byId[id] || SCALE_LADDER.byId.surfer;
if (this._countVessels(id) >= (VESSEL_POOL_CAPS[id] || 6)) return;
if (id === "tanker" || id === "large_ship") {
if (this.vessels.some((v) => v.rungId === id)) return;
}
const dir = this._rng() < 0.5 ? 1 : -1;
const speed = id === "tanker" ? 2.2 : id === "large_ship" ? 3.0 : id === "sailboat" ? 3.6 : 1.4;
// WO-SHARK-SPAWN-FRAME-CLEAR: if no free spot exists, defer this spawn; the maintenance
// tick retries while the in-view count stays below target.
// Variety draws use their own hash stream so the gameplay rng sequence is unchanged.
this._varietySerial = (this._varietySerial || 0) + 1;
this._lastGapExtraM = varietyHash01(this._varietySerial * 2) * VARIETY_RANDOM_EXTRA_MAX_M;
this._pendingGapExtraM = this._lastGapExtraM;
const spotX = this._findSurfaceSpot(x, rung.id, dir);
this._pendingGapExtraM = 0;
if (spotX === null) return;
if (id === "sailboat" && sailSpan > 0 && this._sailWithin(spotX, sailSpan * 1.35)) return;
this.vessels.push({
id: nextId(),
kind: "vessel",
rungId: rung.id,
asset: rung.asset || "surfer",
x: spotX,
y: 0,
vx: dir * speed,
vy: 0,
facing: dir,
lengthM: rung.lengthM,
radiusM: rung.collisionRadiusM,
eatThresholdM: rung.eatThresholdM,
growthPts: rung.growthPts,
points: rung.points,
bumpImmuneS: 0,
gapExtraM: this._lastGapExtraM || 0,
z: this._nextVarietyZ(rung.id),
});
// Clear any overlap on the spawn frame itself.
this._separateSurfaceVessels();
}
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
this._updatePlayer(dt, input || {});
this._updateSpawns(dt);
this._updatePrey(dt);
this._updateAiSharks(dt);
this._updateVessels(dt);
this._updateCamera(dt);
const layer = getDepthLayer(this.getDepthRaw());
if (layer > this.stats.maxLayerReached) {
this.stats.maxLayerReached = layer;
}
if (layer >= 2) {
this.stats.deepTimeS += dt;
}
this.stats.hudSize = this.player.hudSize;
this.stats.lengthM = this.player.lengthM;
if (this.phase !== "play") return;
this._updateModeRules(dt);
if (this.phase !== "play") return;
this.stats.hudSize = this.player.hudSize;
this.stats.lengthM = this.player.lengthM;
if (this.modeId === "challenge") {
const curChallenges = evaluateChallenges(challengeLevelFor(this.modeId, this.huntStageId, this.player.hudSize), this.challengeCounters, this.stats);
let allGoalsDone = curChallenges.length > 0;
for (const ch of curChallenges) {
if (!ch.done) allGoalsDone = false;
if (ch.done && !this.completedChallenges.has(ch.label)) {
this.completedChallenges.add(ch.label);
this._grantChallengeReward(ch.label, 50);
}
}
if (allGoalsDone) {
if (!this.stageBoss && !this.stageBossDefeated) {
this._spawnStageBoss(this.huntStageId);
} else if (this.stageBossDefeated) {
const stg = getHuntStage(this.huntStageId);
if (stg.id === 6 && this.stats.tankersEaten < 1) {
if (!this.tankerFinale) {
this.tankerFinale = true;
this._growToLength(SCALE_LADDER.tanker);
this._emit("tanker_finale", {});
}
this._maintainFinaleTanker();
} else {
this.phase = "stage_complete";
if (stg.id === 6) this.score += 1000;
this.endReason = stg.id === 6 ? "Tanker Destroyed! You rule the ocean!" : "Stage " + stg.id + ": " + stg.name + " Complete!";
this._emit("stage_complete", { stageId: stg.id, stageName: stg.name });
}
}
}
}
}
_growToLength(target) {
const p = this.player;
let guard = 0;
while (p.lengthM < target && guard++ < 100) {
p.internalLvl += 1;
p.hudSize = hudSizeFromLevel(p.internalLvl);
p.lengthM = lengthAtLevel(this.species, p.internalLvl);
p.radiusM = p.lengthM * 0.22;
p.growthNeed = growthNeedForLevel(p.internalLvl);
p.growthPts = 0;
}
}
_maintainFinaleTanker() {
const p = this.player;
const spanX = cameraFramingForLength(p.lengthM, this.viewportAspect).horizontalSpanM;
let tanker = this.vessels.find((v) => v.rungId === "tanker");
if (tanker && Math.abs(tanker.x - p.x) > spanX * 0.9) {
this.vessels = this.vessels.filter((v) => v !== tanker);
tanker = null;
}
if (!tanker) {
const side = p.facing >= 0 ? 1 : -1;
const x = p.x + side * (p.lengthM * 0.5 + 150 + Math.max(70, p.lengthM * 0.25));
this.vessels = this.vessels.filter((v) => Math.abs(v.x - x) > 150 + v.lengthM * 0.5 + 5);
const rung = SCALE_LADDER.byId.tanker;
tanker = {
id: nextId(), kind: "vessel", rungId: "tanker", asset: rung.asset,
x, y: 0, vx: 0, vy: 0, facing: -side,
lengthM: rung.lengthM, radiusM: rung.collisionRadiusM,
eatThresholdM: rung.eatThresholdM, growthPts: rung.growthPts,
points: rung.points, bumpImmuneS: 0, gapExtraM: 0, z: 0, finale: true,
};
this.vessels.push(tanker);
this._separateSurfaceVessels();
}
}
_updateModeRules(dt) {
const p = this.player;
if (this.invulnerableS > 0) this.invulnerableS = Math.max(0, this.invulnerableS - dt);
if (this.modeId !== "endless") return;
const wave = 1 + Math.floor(this.timeS / 30);
if (wave !== this.endlessWave) {
this.endlessWave = wave;
const bonus = 50 * (wave - 1);
this.score += bonus;
this._emit("endless_wave", { wave, bonus });
if (wave % 3 === 0 && !this.stageBoss) {
this._spawnStageBoss(Math.min(6, wave / 3));
}
}
const drain = (1.6 + Math.min(12, wave - 1) * 0.22) * (this.difficulty.id === "easy" ? 0.7 : this.difficulty.id === "hard" ? 1.3 : 1);
this.hunger = Math.max(0, this.hunger - drain * dt);
if (this.hunger <= 0) {
p.hp = Math.max(0, p.hp - 8 * dt);
if (p.hp <= 0) {
this._endRun("Your shark ran out of energy.");
return;
}
}
if (this.comboTimerS > 0) {
this.comboTimerS -= dt;
if (this.comboTimerS <= 0) {
this.comboTimerS = 0;
this.combo = 0;
}
}
this.survivalScoreS += dt;
if (this.survivalScoreS >= 1) {
this.survivalScoreS -= 1;
this.score += wave;
}
}
_predatorDamage(reason) {
const p = this.player;
if (this.invulnerableS > 0) return;
if (p.shields > 0) {
p.shields -= 1;
this.invulnerableS = 2.0;
p.hp = Math.max(1, p.hp - 20);
this._emit("shield_used", { remaining: p.shields });
return;
}
p.hp = 0;
if (this.phase === "play") this._endRun(reason);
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
this._updateJaw(dt);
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
if (p.boostActive || p.boostTapS > 0) {
p.boostGraceS = 0.28;
} else if (p.boostGraceS > 0) {
p.boostGraceS = Math.max(0, p.boostGraceS - dt);
}
p.boostActiveS = p.boostActive ? Math.max(0.05, p.boostStamina / BOOST_DRAIN_PER_S) : 0;
p.boostCooldownS = p.boostLockS;
const topSpeed = this.getPlayerTopSpeedMps();
const effectiveTop = p.boostActive ? topSpeed * BOOST_MULT : topSpeed;
if (!p.airborne) {
let dirX = Number(input.moveX) || 0;
let rawMoveY = Number(input.moveY) || 0;
const rawUpInput = -rawMoveY;
const nearSurfaceBreachClimb =
p.y > -Math.max(8, p.lengthM * 0.35) && rawUpInput > 0.25 && input.steerActive && p.stunS <= 0;
if (Math.abs(rawMoveY) < STEER_VDEAD) rawMoveY = 0;
else if (nearSurfaceBreachClimb) rawMoveY = -rawUpInput;
else rawMoveY *= STEER_VK;
let dirY = -rawMoveY;
const drive = clamp(Number(input.drive) || 0, 0, 1);
if (input.steerActive && drive > 0 && p.stunS <= 0) {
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
const targetVx = (p.facing || 1) * effectiveTop;
const accel = clamp(dt * 12.0 * (sp.acc || 1.0), 0, 1);
p.vx += (targetVx - p.vx) * accel;
p.vy *= Math.exp(-dt * 8.0);
if (Math.abs(p.vy) < 0.02) p.vy = 0;
} else {
p.vx *= Math.exp(-dt * 3.2);
p.vy *= Math.exp(-dt * 8.0);
if (Math.abs(p.vx) < 0.02) p.vx = 0;
if (Math.abs(p.vy) < 0.02) p.vy = 0;
}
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
const envBeat = this._getEnvironmentalBeat(p.x, p.y);
this.lastEnvBeat = envBeat;
if (p.stunS <= 0) {
if (envBeat.layer === 1 && envBeat.surfSwell !== 0) {
p.y += envBeat.surfSwell * topSpeed * 0.075 * dt;
if (envBeat.nearPierLane && p.vy > 0) {
p.vy += topSpeed * 0.35 * dt;
}
} else if (envBeat.layer === 2 && envBeat.currentStrength > 0) {
p.x += envBeat.currentDir * envBeat.currentStrength * topSpeed * 0.24 * dt;
} else if (envBeat.layer === 3 && envBeat.updraftStrength > 0) {
p.y += envBeat.updraftStrength * topSpeed * 0.34 * dt;
if (p.vy > -topSpeed * 0.2) {
p.vy = Math.min(effectiveTop * 1.18, p.vy + envBeat.updraftStrength * topSpeed * 0.65 * dt);
}
}
}
p.x += p.vx * dt;
p.y += p.vy * dt;
if (Math.abs(p.vx) > 0.2) p.facing = p.vx >= 0 ? 1 : -1;
if (spd > 0.25) p.angle = Math.atan2(p.vy, p.vx);
p.swimPhase += dt * (4 + (spd / Math.max(1, topSpeed)) * 8);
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
this.challengeCounters.leaps += 1;
this._triggerBite(true);
} else {
p.y = surfaceThresholdY;
if (p.vy > 0) p.vy = 0;
}
}
} else {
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
_updateSpawns(dt) {
this.spawnTimerS += dt;
if (this.vesselRespawnCooldownS > 0) {
this.vesselRespawnCooldownS = Math.max(0, this.vesselRespawnCooldownS - dt);
}
if (this.spawnTimerS < 0.25) return;
this.spawnTimerS = 0;
const spanX = this.camera.framing.horizontalSpanM;
const cullX = spanX * 1.9;
this.prey = this.prey.filter(
(e) => Math.abs(e.x - this.player.x) <= cullX && Math.abs(e.y - this.player.y) <= Math.max(cullX, this.camera.framing.verticalSpanM * 1.9)
);
{
const behindDir = this.player.vx < -0.3 ? 1 : -1;
const behindLimit = spanX * 0.85;
this.prey = this.prey.filter((e) => !((e.x - this.player.x) * behindDir > behindLimit));
this.vessels = this.vessels.filter(
(v) => v.rungId === "large_ship" || v.rungId === "tanker" || !((v.x - this.player.x) * behindDir > spanX * 1.0)
);
}
this.sharks = this.sharks.filter(
(s) =>
s.isBoss || (Math.abs(s.x - this.player.x) <= cullX &&
(s.deepBelow
? Math.abs(s.y - this.player.y) <= DEEP_BELOW_SPAN_M + 80
: Math.abs(s.y - this.player.y) <= Math.max(cullX, this.camera.framing.verticalSpanM * 1.9)))
);
this.vessels = this.vessels.filter((v) => Math.abs(v.x - this.player.x) <= cullX * 1.3);
const playerLayer = getDepthLayer(this.getDepthRaw());
const foodFloor =
playerLayer === 1
? PREDATOR_RULES.foodFloorPerScreen.L1
: playerLayer === 2
? PREDATOR_RULES.foodFloorPerScreen.L2
: PREDATOR_RULES.foodFloorPerScreen.L3;
void foodFloor;
const preyTarget = PREY_TARGET_BY_LAYER[playerLayer] || PREY_TARGET_BY_LAYER[1];
const spanY = this.camera.framing.verticalSpanM;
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
const side = this._rng() < 0.7 ? travelDir : -travelDir;
x = camX + side * spanX * randRange(this._rng, 0.3, 0.48);
y = camY + randRange(this._rng, -spanY * 0.45, spanY * 0.45);
} else if (i % 3 === 2) {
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
if (i === 0 && this.prey.length < 116) {
if (playerLayer === 1 && this._rng() < 0.35) {
for (let k = 0; k < 3; k++) {
this._spawnPreyAt(x + randRange(this._rng, -1.8, 1.8), Math.min(-1.0, y + randRange(this._rng, -1.2, 1.2)), 1, "small_fish");
}
} else if (playerLayer === 3 && this._rng() < 0.4) {
const plumeCenterX = Math.round((x - 22) / 44) * 44 + 22;
for (let k = 0; k < 3; k++) {
this._spawnPreyAt(plumeCenterX + randRange(this._rng, -3.0, 3.0), y + randRange(this._rng, -2.5, 2.5), 3, "large_fish");
}
}
}
}
}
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
const aiSharkCount = this.sharks.filter((s) => !s.phase4Giant).length;
if (aiSharkCount < maxSharks && (needsL3Deep || this._rng() < 0.55)) {
this._spawnAiShark(deepSpawnLayer);
}
this._maintainDeepBelowPatrol();
const travelDir = this.player.vx < -0.3 ? -1 : 1;
const pLenGate = this.player.lengthM;
const smallCraft = this.vessels.filter((v) => v.rungId !== "large_ship" && v.rungId !== "tanker");
const inViewCraft = smallCraft.filter((v) => Math.abs(v.x - this.camera.x) <= spanX * 0.5).length;
const inBigBand = pLenGate >= CARGO_VISIBLE_FROM_M && pLenGate < RETUNE_BIG_BAND_MAX_M;
if (inViewCraft < (inBigBand ? 5 : 4)) {
const side = this._rng() < 0.75 ? travelDir : -travelDir;
const x = this.camera.x + side * randRange(this._rng, spanX * 0.54, spanX * 0.8);
const wantSail = this._rng() < (inBigBand ? 0.4 : 0.55) || !smallCraft.some((v) => v.rungId === "sailboat" && Math.abs(v.x - this.camera.x) <= spanX);
this._spawnSurfaceVessel(x, wantSail ? "sailboat" : null);
}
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
this.sharks = this.sharks.filter((s) => {
if (!s.deepBelow) return true;
const d = -s.y;
return d >= pDepth - 100 && d <= pDepth + DEEP_BELOW_SPAN_M + 10 && Math.abs(s.x - p.x) <= spanX * 1.6;
});
const patrolAll = this.sharks.filter((s) => s.deepBelow);
let have = patrolAll.filter((s) => -s.y >= top - 6).length;
let total = patrolAll.length;
while (have < DEEP_BELOW_COUNT && total < DEEP_BELOW_MAX_TOTAL) {
let slotDepth = top + ((have + 0.5) / DEEP_BELOW_COUNT) * (bottom - top) + randRange(this._rng, -4, 4);
const deep = slotDepth >= 168;
const roll = this._rng();
let kind;
const patrol = this.sharks.filter((q) => q.deepBelow);
if (bottom >= 168 && !patrol.some((q) => q.kind === "predator_mosasaur")) {
kind = "predator_mosasaur";
slotDepth = Math.max(slotDepth, 168 + 2);
} else if (!patrol.some((q) => q.kind === "predator_plesiosaur")) {
kind = "predator_plesiosaur";
} else if (!patrol.some((q) => q.kind === "predator_ichthyosaur")) {
kind = "predator_ichthyosaur";
} else if (!deep) {
kind = roll < 0.4 ? "predator_ichthyosaur" : roll < 0.75 ? "predator_plesiosaur" : "shark";
} else {
kind = roll < 0.34 ? "predator_mosasaur" : roll < 0.52 ? "predator_plesiosaur" : roll < 0.66 ? "predator_ichthyosaur" : roll < 0.8 ? "predator_orca" : "shark";
}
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
for (const s of this.sharks) {
if (!s.deepBelow) continue;
const d = -s.y;
if (d > pDepth + DEEP_BELOW_SPAN_M) s.y = -(pDepth + DEEP_BELOW_SPAN_M);
}
}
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
if (this._isTooSmallToEat(e.lengthM)) continue;
this._consumeFood(e.points, e.growthPts, e.x, e.y, false);
noteChallengeEat(this.challengeCounters, e.rungId);
this.prey.splice(i, 1);
}
}
}
}
_updateAiSharks(dt) {
const p = this.player;
const pTop = this.getPlayerTopSpeedMps();
const viewH = Math.max(8, this.camera.framing.verticalSpanM);
const senseRadius = Math.max(1.35 * viewH, 32, 3.0 * p.lengthM);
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
if (s.isBoss) {
if (s.attackCooldownS > 0) s.attackCooldownS = Math.max(0, s.attackCooldownS - dt);
// Slower-growing hunter boss: grows gently until the player outgrows it (never sneaks back bigger while fleeing)
if (p.lengthM >= s.lengthM) s.outgrown = true;
if (!s.outgrown && s.lengthM < s.maxGrowLenM) {
s.lengthM = Math.min(s.maxGrowLenM, s.lengthM * (1 + (s.growthRatePerS || 0.006) * dt));
s.radiusM = s.lengthM * 0.22;
}
const edible = Boolean(s.outgrown || p.lengthM >= s.lengthM);
s.edible = edible;
s.lethal = !edible;
const bdx = p.x - s.x;
const bdy = p.y - s.y;
const bdist = Math.hypot(bdx, bdy);
const binv = 1 / Math.max(0.01, bdist);
const nx = bdist > 0.01 ? bdx * binv : (p.facing >= 0 ? -1 : 1);
const ny = bdist > 0.01 ? bdy * binv : 0;
// While bigger: chases player at a fair, dodgeable speed. Once player outgrows it: flees!
const dirSign = edible ? -1 : 1;
const bSpd = pTop * (edible ? 0.60 : 0.72 * this.difficulty.predatorSpeed);
s.vx += (dirSign * nx * bSpd - s.vx) * clamp(dt * 3.0, 0, 1);
s.vy += (dirSign * ny * bSpd - s.vy) * clamp(dt * 3.0, 0, 1);
s.x += s.vx * dt;
s.y = Math.min(-1.2, s.y + s.vy * dt);
if (Math.abs(s.vx) > 0.1) s.facing = s.vx >= 0 ? 1 : -1;
anyWarning = !edible;
const minSep = p.radiusM + s.radiusM;
const curDx = p.x - s.x;
const curDy = p.y - s.y;
const curDist = Math.hypot(curDx, curDy);
if (curDist <= minSep) {
if (edible) {
// Player outgrew the boss: clean one-chomp eat with 0 player damage!
p.jawOpen = 1.0;
this._triggerBite(true);
this._consumeFood(250, 4.0, s.x, s.y, true);
this.sharks.splice(i, 1);
this.stageBoss = null;
this.stageBossDefeated = true;
this._emit("boss_defeated", { name: s.bossName, bonus: 250 });
} else if (s.attackCooldownS <= 0) {
// Boss is still bigger: deal normal damage WITH clean i-frames and knockback separation
const cInv = 1 / Math.max(0.01, curDist);
const sepX = curDist > 0.01 ? curDx * cInv : nx;
const sepY = curDist > 0.01 ? curDy * cInv : ny;
if (this.invulnerableS <= 0) {
if (p.shields > 0) {
p.shields -= 1;
this.invulnerableS = 2.0;
this._emit("shield_used", { remaining: p.shields });
} else {
p.hp = Math.max(0, p.hp - Math.round(s.damage * this.difficulty.damage));
this.invulnerableS = Math.max(this.invulnerableS, 1.8);
}
}
s.attackCooldownS = 1.25;
const pushOut = (minSep - curDist) + 0.65;
p.x += sepX * pushOut * 0.65;
p.y = Math.min(-0.8, p.y + sepY * pushOut * 0.65);
s.x -= sepX * pushOut * 0.35;
s.y = Math.min(-1.2, s.y - sepY * pushOut * 0.35);
p.vx = sepX * Math.max(6.5, pTop * 0.55);
p.vy = sepY * Math.max(3.5, pTop * 0.30);
if (!this.calmMode) this.cameraShake = 0.45;
this._emit("vessel_bump", { x: s.x, y: s.y, tier: "boss" });
if (p.hp <= 0 && this.phase === "play") this._endRun("Defeated by " + s.bossName + ".");
}
}
continue;
}
const sLayer = getDepthLayer(this.getDepthRaw(s.y));
const isLethalNow = !s.filter && s.lengthM >= p.lengthM * PREDATOR_RULES.EAT_REL;
s.lethal = isLethalNow;
const dx = p.x - s.x;
const dy = p.y - s.y;
const dist = Math.hypot(dx, dy);
const playerInLayer1 = getDepthLayer(this.getDepthRaw(p.y)) === 1;
let chasingNow = false;
if (isLethalNow && !playerInLayer1 && this.timeS >= PREDATOR_RULES.START_GRACE_S && dist <= senseRadius && s.restTimerS <= 0 && (!s.deepBelow || dbAttackers.has(s.id))) {
anyWarning = true;
s.telegraphS += dt;
if (s.telegraphS >= PREDATOR_TELEGRAPH_S) {
s.chaseTimerS += dt;
const [cLo, cHi] = sLayer === 2 ? PREDATOR_RULES.L2_CHASE_SPEED_FRAC : PREDATOR_RULES.L3_CHASE_SPEED_FRAC;
const endlessSpeed = this.modeId === "endless" ? 1 + Math.min(8, this.endlessWave - 1) * 0.06 : 1;
const chaseSpd = (PREHISTORIC_DINO_PREDATORS.has(s.kind)
? pTop * DINO_CHASE_FRAC
: pTop * ((cLo + cHi) * 0.5)) * this.difficulty.predatorSpeed * endlessSpeed;
chasingNow = true;
const inv = 1 / Math.max(0.01, dist);
s.vx += (dx * inv * chaseSpd - s.vx) * clamp(dt * 3.5, 0, 1);
s.vy += (dy * inv * chaseSpd - s.vy) * clamp(dt * 3.5, 0, 1);
if (s.chaseTimerS >= PREDATOR_CHASE_MAX_S) {
s.chaseTimerS = 0;
s.restTimerS = PREDATOR_REST_S;
if (this.challengeCounters) this.challengeCounters.survived += 1;
s._wasChasing = false;
} else {
s._wasChasing = true;
}
}
} else {
if (s._wasChasing && playerInLayer1 && this.phase === "play" && this.challengeCounters) this.challengeCounters.survived += 1;
s._wasChasing = false;
s.telegraphS = Math.max(0, s.telegraphS - dt * 2);
s.chaseTimerS = 0;
s.vy *= Math.exp(-dt * 2);
}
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
if (PHASE4_GIANT_SET.has(s.kind)) {
const ceilM = PHASE4_DEEP_GIANTS[s.kind].minDepthM;
const ceilCenterY = -ceilM - s.radiusM;
if (s.y > ceilCenterY) {
s.y = ceilCenterY;
if (s.vy > 0) s.vy = -Math.abs(s.vy) * 0.6;
s.chaseTimerS = 0;
}
}
const hitDist = Math.hypot(s.x - p.x, s.y - p.y);
if (hitDist <= p.radiusM + s.radiusM) {
if (s.lengthM <= p.lengthM * PREDATOR_RULES.FOOD_REL && !this._isTooSmallToEat(s.lengthM)) {
this._consumeFood(12, 2.5, s.x, s.y, true);
this.sharks.splice(i, 1);
} else if (isLethalNow && !p.airborne && getDepthLayer(this.getDepthRaw(p.y)) >= 2) {
this._predatorDamage("Gulp! Eaten by a larger predator.");
}
}
}
if (anyWarning && !this.predatorWarning) {
this._emit("predator_warning", {});
}
this.predatorWarning = anyWarning;
}
evaluateVesselContact(vessel, overridePlayer = null) {
const p = overridePlayer || this.player;
const sp = this.species || SHARK_SPECIES_BY_KEY.white;
if (!vessel || (vessel.bumpImmuneS > 0 && !p.airborne)) return "ignore";
const tier = vessel.rungId;
const sizeOk = p.lengthM >= vessel.eatThresholdM;
if (tier === "surfer" || tier === "swimmer") {
if (!sizeOk) return "bump";
if (p.biteCooldownS > 0) return "ignore";
const nearSurface = p.airborne || p.y >= -2.5;
return nearSurface ? "eat" : "ignore";
}
if (tier === "sailboat") {
if (!sizeOk) return "bump";
if (p.airborne) {
if ((p.apexScreenFrac || 0) < MIN_BREACH_APEX_FRAC) return "bump";
const ok = TANKER_BREACH.canBreachVessel("sailboat", p, sp.leap);
return ok ? "eat" : "bump";
}
const topSpeed = this.getPlayerTopSpeedMps();
const isChargeRam = p.vy >= topSpeed * 0.70 && p.y >= -4.0;
return isChargeRam ? "eat" : "bump";
}
if (tier === "large_ship" || tier === "cargo") {
if (!sizeOk || !p.airborne) return "bump";
if ((p.launchPower || 0) >= 0.25 && (p.exitAngleDeg || 0) >= 20 && ((p.predictedApexFrac || 0) >= 0.08 && p.y > 0 || (p.airborneSec || 0) >= 0.20)) {
return "eat";
}
return TANKER_BREACH.canBreachVessel("cargo", p, sp.leap) ? "eat" : "bump";
}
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
noteChallengeEat(this.challengeCounters, v.rungId);
this.vessels.splice(i, 1);
} else if (verdict === "bump") {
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
this._separateSurfaceVessels();
}
_isTooSmallToEat(targetLenM) {
const ratio = PREDATOR_RULES.MIN_EDIBLE_RATIO ?? 0.08;
return Number(targetLenM) < this.player.lengthM * ratio;
}
_triggerBite(force = false) {
const p = this.player;
// Finish the current bite before starting another, so frequent feeding
// cannot prevent the jaws from snapping shut.
if (p.biteAnimS < 0 || p.biteAnimS >= 0.30 || (force && p.biteAnimS >= 0.20)) {
p.biteAnimS = 0;
}
}
_updateJaw(dt) {
const p = this.player;
if (p.biteAnimS >= 0) {
p.biteAnimS += dt;
const t = p.biteAnimS;
if (t < 0.14) {
const u = t / 0.14;
p.jawVisual = u * u * (3 - 2 * u);
} else if (t < 0.22) {
p.jawVisual = 1;
} else if (t < 0.29) {
const u = (t - 0.22) / 0.07;
p.jawVisual = 1 - u * u;
} else {
p.jawVisual = 0;
p.biteAnimS = -1;
}
return;
}
let approaching = false;
for (const e of this.prey) {
const dx = e.x - p.x, dy = e.y - p.y;
if (dx * (p.facing || 1) >= -p.radiusM * 0.2 &&
Math.hypot(dx, dy) < (p.radiusM + e.radiusM) * 1.65 &&
(p.lengthM >= e.eatThresholdM || e.lengthM <= p.lengthM * PREDATOR_RULES.FOOD_REL) &&
!this._isTooSmallToEat(e.lengthM)) {
approaching = true;
break;
}
}
if (!approaching) {
for (const v of this.vessels) {
if (p.lengthM >= v.eatThresholdM &&
Math.abs(v.x - p.x) < p.lengthM * 0.85 + v.radiusM &&
Math.abs(v.y - p.y) < p.lengthM * 0.65 + v.radiusM) {
approaching = true;
break;
}
}
}
const target = approaching ? 0.65 : 0;
p.jawVisual += (target - p.jawVisual) * (1 - Math.exp(-dt * 16));
if (p.jawVisual < 0.002) p.jawVisual = 0;
}
_consumeFood(points, growthPts, x, y, big) {
const p = this.player;
let awarded = points;
if (this.modeId === "endless") {
this.combo = this.comboTimerS > 0 ? this.combo + 1 : 1;
this.comboTimerS = 4.0;
awarded = points * Math.min(5, 1 + Math.floor((this.combo - 1) / 3));
this.hunger = Math.min(100, this.hunger + (big ? 22 : 12));
}
awarded = Math.round(awarded * this.difficulty.score);
this.score += awarded;
this._triggerBite();
this.stats.eaten += 1;
p.jawOpen = 1.0;
const gainScale = Math.pow(GROWTH_CURVES.GAIN_RATIO, p.internalLvl) * (this.species.grow || 1.0) * this.mode.incomeMult * this.difficulty.growth;
const barFrac = growthPts / GROWTH_CURVES.NEED_BASE;
const gained = p.growthNeed * barFrac * gainScale * (GROWTH_CURVES.PACE_MULT ?? 0.45);
p.growthPts += gained;
if (!this.calmMode) {
this.hitstopS = big ? 0.08 : 0.05;
this.cameraShake = Math.max(this.cameraShake, big ? 0.45 : 0.18);
}
this._emit("chomp", { x, y, points, big });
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
_grantChallengeReward(label, bonus = 50) {
const p = this.player;
this.score += bonus;
p.growthPts += p.growthNeed * 0.15;
while (p.growthPts >= p.growthNeed) {
p.growthPts -= p.growthNeed;
p.internalLvl += 1;
p.hudSize = hudSizeFromLevel(p.internalLvl);
p.growthNeed = growthNeedForLevel(p.internalLvl);
p.lengthM = lengthAtLevel(this.species, p.internalLvl);
p.radiusM = p.lengthM * 0.22;
this._emit("level_up", { internalLvl: p.internalLvl, hudSize: p.hudSize, lengthM: p.lengthM, crossedLevel17: p.internalLvl === LEVEL_17.INTERNAL_LVL_16 });
}
this._emit("challenge_complete", { label, bonus });
}
_spawnStageBoss(stageId) {
const spec = getStageBoss(stageId);
const p = this.player;
const side = p.facing >= 0 ? 1 : -1;
const lenM = Math.max(p.lengthM * 1.35, 3.2);
const growthRatePerS = this.difficulty.id === "easy" ? 0.004 : this.difficulty.id === "hard" ? 0.0085 : 0.006;
const boss = {
id: nextId(),
kind: spec.kind,
isBoss: true,
bossName: spec.name,
hp: 1,
maxHp: 1,
edible: false,
growthRatePerS,
maxGrowLenM: lenM * 1.45,
damage: spec.damage,
hitCooldownS: 0,
attackCooldownS: 0.6,
x: p.x + side * Math.max(p.lengthM * 1.8, this.camera.framing.horizontalSpanM * 0.38),
y: Math.min(-2.2, p.y),
vx: -side * 3.5,
vy: 0,
facing: -side,
lengthM: lenM,
radiusM: lenM * 0.22,
lethal: true,
swimPhase: 0,
telegraphS: 0,
chaseTimerS: 0,
restTimerS: 0,
};
this.sharks.push(boss);
this.stageBoss = boss;
this._emit("boss_spawn", { name: spec.name, lengthM: lenM, stageId });
}
getHudState() {
const p = this.player;
const depthRaw = this.getDepthRaw();
const layer = getDepthLayer(depthRaw);
const tankerSizeReached = this.isTankerSizeReached();
const boostFrac = clamp(p.boostStamina, 0, 1);
return {
phase: this.phase,
modeId: this.modeId,
difficulty: this.difficulty.id,
endlessWave: this.endlessWave,
hunger: this.hunger,
combo: this.combo,
comboMultiplier: Math.min(5, 1 + Math.floor(Math.max(0, this.combo - 1) / 3)),
shields: p.shields,
tankerFinale: this.tankerFinale,
victory: Boolean(this.tankerFinale && this.phase === "stage_complete"),
bossDirection: this.stageBoss ? (this.stageBoss.x < p.x ? -1 : 1) : 0,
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
layer,
level17GateReached: this.isPostLevel17(),
predatorWarning: this.predatorWarning,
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
huntStage: null,
challenges: this.modeId === "challenge" ? evaluateChallenges(challengeLevelFor(this.modeId, this.huntStageId, p.hudSize), this.challengeCounters, this.stats) : null,
challengeLevel: challengeLevelFor(this.modeId, this.huntStageId, p.hudSize),
boss: this.stageBoss ? { name: this.stageBoss.bossName, lengthM: this.stageBoss.lengthM, playerLengthM: p.lengthM, edible: p.lengthM >= this.stageBoss.lengthM, progressFrac: clamp(p.lengthM / Math.max(0.1, this.stageBoss.lengthM), 0, 1), hp: p.lengthM >= this.stageBoss.lengthM ? 0 : 1, maxHp: 1 } : null,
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
modeId: this.modeId,
huntStageId: this.huntStageId,
envBeat: this.lastEnvBeat,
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
chomp: p.jawVisual,
jawOpen: p.jawOpen,
jawVisual: p.jawVisual,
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
z: v.z || 0,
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
