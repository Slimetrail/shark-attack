export const MODES = Object.freeze({
freeplay: Object.freeze({
id: "freeplay",
label: "FREE PLAY",
shortLabel: "FREE PLAY",
tagline: "Eat, grow and explore with no time limit",
timeLimitS: null,
incomeMult: 1.06,
hasStages: false,
}),
endless: Object.freeze({
id: "endless",
label: "ENDLESS",
shortLabel: "ENDLESS",
tagline: "Survive escalating waves. Keep eating to stay fed!",
timeLimitS: null,
incomeMult: 1.0,
hasStages: false,
}),
challenge: Object.freeze({
id: "challenge",
label: "CHALLENGE",
shortLabel: "CHALLENGE",
tagline: "Complete 3 goals, then defeat the boss",
timeLimitS: null,
incomeMult: 1.0,
hasStages: true,
}),
});
export const MODE_LIST = Object.freeze([MODES.challenge, MODES.endless, MODES.freeplay]);
export const DIFFICULTIES = Object.freeze({
easy: Object.freeze({ id: "easy", label: "EASY", growth: 1.35, predatorSpeed: 0.78, damage: 0.55, bossHp: -1, score: 1, shields: 2, description: "Faster growth, slower predators, 2 shields" }),
normal: Object.freeze({ id: "normal", label: "NORMAL", growth: 1.0, predatorSpeed: 1.0, damage: 1.0, bossHp: 0, score: 1.25, shields: 0, description: "Standard predators and growth · 1.25× score" }),
hard: Object.freeze({ id: "hard", label: "HARD", growth: 0.85, predatorSpeed: 1.18, damage: 1.4, bossHp: 2, score: 1.5, shields: 0, description: "Faster predators, tougher bosses · 1.5× score" }),
});
export function getDifficulty(id) {
return DIFFICULTIES[id] || DIFFICULTIES.normal;
}
export const STAGE_BOSSES = Object.freeze({
1: Object.freeze({ name: "Reef Alpha Shark", kind: "enemy_shark", scaleMul: 1.45, hp: 3, damage: 24 }),
2: Object.freeze({ name: "Tidebreaker Orca", kind: "predator_orca", scaleMul: 1.35, hp: 4, damage: 28 }),
3: Object.freeze({ name: "Twilight Angler", kind: "predator_anglerfish", scaleMul: 1.6, hp: 4, damage: 30 }),
4: Object.freeze({ name: "Abyssal Ichthyosaur", kind: "predator_ichthyosaur", scaleMul: 1.35, hp: 5, damage: 32 }),
5: Object.freeze({ name: "Titan Plesiosaur", kind: "predator_plesiosaur", scaleMul: 1.35, hp: 5, damage: 35 }),
6: Object.freeze({ name: "Mosasaur Sovereign", kind: "predator_mosasaur", scaleMul: 1.35, hp: 6, damage: 38 }),
});
export function getStageBoss(stageId) {
return STAGE_BOSSES[stageId] || STAGE_BOSSES[1];
}
export const SPECIES_UNLOCK_LEVEL = Object.freeze({
white: 1,
tiger: 1,
blacktip: 1,
hammer: 3,
reef: 4,
bull: 5,
lemon: 6,
nurse: 8,
mako: 10,
blue: 11,
whitetip: 12,
whale: 14,
goblin: 17,
thresher: 19,
sixgill: 21,
megamouth: 24,
cookie: 26,
frilled: 28,
lantern: 30,
greenland: 33,
});
export const HUNT_STAGES = Object.freeze([
Object.freeze({
id: 1,
name: "Sunlit Reef",
summary: "Hunt in the safe Sunlit Shallows and grow to Size 5.",
objectives: Object.freeze({
minEaten: 12,
minHudSize: 5,
}),
unlockSpecies: Object.freeze(["hammer", "reef", "lemon"]),
}),
Object.freeze({
id: 2,
name: "Surface Breakers",
summary: "Reach Size 10 and take 3 surfers or swimmers at the surface.",
objectives: Object.freeze({
minHudSize: 10,
minSurfacePrey: 3,
}),
unlockSpecies: Object.freeze(["bull", "nurse", "blue"]),
}),
Object.freeze({
id: 3,
name: "Twilight Descent",
summary: "Dive into Twilight Waters, reach Size 14, and breach 2 sailboats.",
objectives: Object.freeze({
minHudSize: 14,
minLayerReached: 2,
minSailboats: 2,
}),
unlockSpecies: Object.freeze(["mako", "whitetip", "whale"]),
}),
Object.freeze({
id: 4,
name: "Predator Gate",
summary: "Break past the Level 17 gate and survive 15 s in Twilight Waters or The Abyss.",
objectives: Object.freeze({
minHudSize: 17,
minDeepTimeS: 15,
}),
unlockSpecies: Object.freeze(["goblin", "thresher", "sixgill"]),
}),
Object.freeze({
id: 5,
name: "Abyssal Leviathan",
summary: "Enter The Abyss, reach Size 25, and breach a Cargo Ship.",
objectives: Object.freeze({
minHudSize: 25,
minLayerReached: 3,
minCargoShips: 1,
}),
unlockSpecies: Object.freeze(["megamouth", "cookie", "frilled"]),
}),
Object.freeze({
id: 6,
name: "Tanker Breaker",
summary: "Reach Tanker Size (300 m) and destroy an Oil Tanker with a Full Breach.",
objectives: Object.freeze({
minLengthM: 300,
minTankers: 1,
}),
unlockSpecies: Object.freeze(["lantern", "greenland"]),
}),
]);
export function getMode(modeId) {
if (modeId === "timed") return MODES.challenge;
if (modeId === "hunt") return MODES.challenge;
return MODES[modeId] || MODES.freeplay;
}
export function getHuntStage(stageId) {
const idx = Math.max(0, Math.min(HUNT_STAGES.length - 1, Math.floor(Number(stageId) || 1) - 1));
return HUNT_STAGES[idx];
}
export function evaluateHuntStage(stageId, stats) {
const stage = getHuntStage(stageId);
const obj = stage.objectives;
const checks = [];
if (obj.minEaten != null) {
const cur = stats.eaten || 0;
checks.push({
label: `Eat ${obj.minEaten} prey`,
current: Math.min(cur, obj.minEaten),
target: obj.minEaten,
done: cur >= obj.minEaten,
});
}
if (obj.minHudSize != null) {
const cur = stats.hudSize || 1;
checks.push({
label: `Reach Size ${obj.minHudSize}`,
current: Math.min(cur, obj.minHudSize),
target: obj.minHudSize,
done: cur >= obj.minHudSize,
});
}
if (obj.minSurfacePrey != null) {
const cur = stats.surfacePreyEaten || 0;
checks.push({
label: `Eat ${obj.minSurfacePrey} swimmers/surfers`,
current: Math.min(cur, obj.minSurfacePrey),
target: obj.minSurfacePrey,
done: cur >= obj.minSurfacePrey,
});
}
if (obj.minLayerReached != null) {
const cur = stats.maxLayerReached || 1;
checks.push({
label: `Dive to ${obj.minLayerReached >= 3 ? "The Abyss" : obj.minLayerReached === 2 ? "Twilight Waters" : "Sunlit Shallows"}`,
current: Math.min(cur, obj.minLayerReached),
target: obj.minLayerReached,
done: cur >= obj.minLayerReached,
});
}
if (obj.minSailboats != null) {
const cur = stats.sailboatsEaten || 0;
checks.push({
label: `Breach ${obj.minSailboats} sailboats`,
current: Math.min(cur, obj.minSailboats),
target: obj.minSailboats,
done: cur >= obj.minSailboats,
});
}
if (obj.minDeepTimeS != null) {
const cur = Math.floor(stats.deepTimeS || 0);
checks.push({
label: `Survive ${obj.minDeepTimeS}s in Twilight Waters or The Abyss`,
current: Math.min(cur, obj.minDeepTimeS),
target: obj.minDeepTimeS,
done: (stats.deepTimeS || 0) >= obj.minDeepTimeS,
});
}
if (obj.minCargoShips != null) {
const cur = stats.cargoEaten || 0;
checks.push({
label: `Breach ${obj.minCargoShips} cargo ship`,
current: Math.min(cur, obj.minCargoShips),
target: obj.minCargoShips,
done: cur >= obj.minCargoShips,
});
}
if (obj.minLengthM != null) {
const cur = Math.floor(stats.lengthM || 0);
checks.push({
label: `Grow to ${obj.minLengthM} m`,
current: Math.min(cur, obj.minLengthM),
target: obj.minLengthM,
done: (stats.lengthM || 0) >= obj.minLengthM,
});
}
if (obj.minTankers != null) {
const cur = stats.tankersEaten || 0;
checks.push({
label: `Full-breach ${obj.minTankers} tanker`,
current: Math.min(cur, obj.minTankers),
target: obj.minTankers,
done: cur >= obj.minTankers,
});
}
const completed = checks.length > 0 && checks.every((c) => c.done);
const doneCount = checks.filter((c) => c.done).length;
return {
stage,
completed,
progress: checks.length > 0 ? doneCount / checks.length : 0,
checks,
};
}
export function getLevelUnlocks(hudSize, currentlyUnlocked = []) {
const owned = new Set(currentlyUnlocked);
const unlocked = [];
for (const [key, reqLvl] of Object.entries(SPECIES_UNLOCK_LEVEL)) {
if (hudSize >= reqLvl && !owned.has(key)) {
unlocked.push(key);
}
}
return unlocked;
}
