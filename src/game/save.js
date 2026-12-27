export const SAVE_KEY = "sa_v2_save";
export const SAVE_VERSION = 2;
export const DEFAULT_UNLOCKED_SPECIES = Object.freeze(["white", "tiger", "blacktip"]);
export function createDefaultSave() {
return {
version: SAVE_VERSION,
bestScores: {
freeplay: 0,
endless: 0,
challenge: 0,
timed: 0,
hunt: 0,
},
bestHudSize: 1,
totalRuns: 0,
totalEaten: 0,
tankersDestroyed: 0,
selectedShark: "white",
selectedMode: "challenge",
difficulty: "normal",
endlessBestWave: 1,
unlockedSpecies: [...DEFAULT_UNLOCKED_SPECIES],
huntProgress: {
currentStage: 1,
completedStages: [],
},
settings: {
sound: true,
calm: false,
},
onboarding: {
runs: 0,
dismissed: false,
},
};
}
function getDefaultStorage() {
try {
if (typeof globalThis !== "undefined" && globalThis.localStorage) {
return globalThis.localStorage;
}
} catch {
}
return null;
}
function sanitizeSave(raw) {
const base = createDefaultSave();
if (!raw || typeof raw !== "object") return base;
const out = createDefaultSave();
if (raw.bestScores && typeof raw.bestScores === "object") {
for (const k of ["freeplay", "endless", "challenge", "timed", "hunt"]) {
const v = Number(raw.bestScores[k]);
out.bestScores[k] = Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
}
}
out.bestHudSize = Math.max(1, Math.floor(Number(raw.bestHudSize) || 1));
out.totalRuns = Math.max(0, Math.floor(Number(raw.totalRuns) || 0));
out.totalEaten = Math.max(0, Math.floor(Number(raw.totalEaten) || 0));
out.tankersDestroyed = Math.max(0, Math.floor(Number(raw.tankersDestroyed) || 0));
if (typeof raw.selectedShark === "string" && raw.selectedShark.length > 0) {
out.selectedShark = raw.selectedShark;
}
if (raw.selectedMode === "freeplay" || raw.selectedMode === "endless" || raw.selectedMode === "challenge") {
out.selectedMode = raw.selectedMode;
} else if (raw.selectedMode === "timed") {
out.selectedMode = "challenge";
} else if (raw.selectedMode === "hunt") {
out.selectedMode = "challenge";
}
out.difficulty = ["easy", "normal", "hard"].includes(raw.difficulty) ? raw.difficulty : "normal";
out.endlessBestWave = Math.max(1, Math.floor(Number(raw.endlessBestWave) || 1));
const unlocked = new Set(DEFAULT_UNLOCKED_SPECIES);
if (Array.isArray(raw.unlockedSpecies)) {
for (const key of raw.unlockedSpecies) {
if (typeof key === "string" && key.length > 0) unlocked.add(key);
}
}
out.unlockedSpecies = [...unlocked];
if (raw.huntProgress && typeof raw.huntProgress === "object") {
out.huntProgress.currentStage = Math.max(1, Math.floor(Number(raw.huntProgress.currentStage) || 1));
if (Array.isArray(raw.huntProgress.completedStages)) {
const uniq = new Set(
raw.huntProgress.completedStages
.map((n) => Math.floor(Number(n)))
.filter((n) => Number.isFinite(n) && n >= 1)
);
out.huntProgress.completedStages = [...uniq].sort((a, b) => a - b);
}
}
if (raw.settings && typeof raw.settings === "object") {
out.settings.sound = raw.settings.sound !== false;
out.settings.calm = Boolean(raw.settings.calm);
}
if (raw.onboarding && typeof raw.onboarding === "object") {
out.onboarding.runs = Math.max(0, Math.floor(Number(raw.onboarding.runs) || 0));
out.onboarding.dismissed = Boolean(raw.onboarding.dismissed);
}
out.version = SAVE_VERSION;
return out;
}
export class SaveManager {
constructor(storage = getDefaultStorage(), key = SAVE_KEY) {
this._storage = storage;
this._key = key;
this._data = this.load();
}
load() {
if (!this._storage) return createDefaultSave();
try {
const rawText = this._storage.getItem(this._key);
if (!rawText) return createDefaultSave();
const parsed = JSON.parse(rawText);
return sanitizeSave(parsed);
} catch {
return createDefaultSave();
}
}
save() {
if (!this._storage) return false;
try {
this._storage.setItem(this._key, JSON.stringify(this._data));
return true;
} catch {
return false;
}
}
get data() {
return this._data;
}
reset() {
this._data = createDefaultSave();
this.save();
return this._data;
}
isSpeciesUnlocked(speciesKey) {
return this._data.unlockedSpecies.includes(speciesKey);
}
unlockSpecies(speciesKey) {
if (!speciesKey || this._data.unlockedSpecies.includes(speciesKey)) return false;
this._data.unlockedSpecies.push(speciesKey);
this.save();
return true;
}
setSelectedShark(speciesKey) {
this._data.selectedShark = speciesKey;
this.save();
}
setSelectedMode(modeId) {
if (modeId === "freeplay" || modeId === "endless" || modeId === "challenge") {
this._data.selectedMode = modeId;
this.save();
}
}
setDifficulty(difficulty) {
if (["easy", "normal", "hard"].includes(difficulty)) {
this._data.difficulty = difficulty;
this.save();
}
}
recordEndlessWave(wave) {
const w = Math.max(1, Math.floor(Number(wave) || 1));
if (w > (this._data.endlessBestWave || 1)) this._data.endlessBestWave = w;
this.save();
}
saveEndlessProgress(score) {
const clean = Math.max(0, Math.floor(Number(score) || 0));
if (clean > (this._data.bestScores.endless || 0)) {
this._data.bestScores.endless = clean;
this.save();
}
}
setSoundEnabled(enabled) {
this._data.settings.sound = Boolean(enabled);
this.save();
}
setCalmMode(enabled) {
this._data.settings.calm = Boolean(enabled);
this.save();
}
shouldShowOnboarding() {
return !this._data.onboarding.dismissed && this._data.onboarding.runs < 3;
}
recordOnboardingRun(dismissed = false) {
this._data.onboarding.runs = Math.min(999, this._data.onboarding.runs + 1);
if (dismissed) this._data.onboarding.dismissed = true;
this.save();
}
dismissOnboarding() {
this._data.onboarding.dismissed = true;
this.save();
}
recordRunResult({ mode, score = 0, hudSize = 1, eaten = 0, tankers = 0, completedStage = null, unlocked = [] }) {
const cleanScore = Math.max(0, Math.floor(Number(score) || 0));
const cleanHud = Math.max(1, Math.floor(Number(hudSize) || 1));
this._data.totalRuns += 1;
this._data.totalEaten += Math.max(0, Math.floor(Number(eaten) || 0));
this._data.tankersDestroyed += Math.max(0, Math.floor(Number(tankers) || 0));
let isNewBest = false;
if (mode && Object.prototype.hasOwnProperty.call(this._data.bestScores, mode)) {
if (cleanScore > this._data.bestScores[mode]) {
this._data.bestScores[mode] = cleanScore;
isNewBest = true;
}
}
if (cleanHud > this._data.bestHudSize) {
this._data.bestHudSize = cleanHud;
}
const newlyUnlocked = [];
for (const key of unlocked) {
if (key && !this._data.unlockedSpecies.includes(key)) {
this._data.unlockedSpecies.push(key);
newlyUnlocked.push(key);
}
}
if (Number.isFinite(completedStage) && completedStage >= 1) {
const s = Math.floor(completedStage);
if (!this._data.huntProgress.completedStages.includes(s)) {
this._data.huntProgress.completedStages.push(s);
this._data.huntProgress.completedStages.sort((a, b) => a - b);
}
if (s >= this._data.huntProgress.currentStage) {
this._data.huntProgress.currentStage = Math.min(6, s + 1);
}
}
this.save();
return { isNewBest, newlyUnlocked };
}
}
