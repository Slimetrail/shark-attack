import { createEngine } from "./engine/index.js";
import { InputManager } from "./game/input.js";
import { GameSimulation } from "./game/simulation.js";
import { SaveManager } from "./game/save.js";
import { AudioSynth } from "./game/audio.js";
import { getLevelUnlocks, getHuntStage, MODE_LIST, DIFFICULTIES, getMode, getDifficulty } from "./game/modes.js";
import { TitleView } from "./ui/title.js";
import { PickView } from "./ui/pick.js";
import { HudView } from "./ui/hud.js";
import { OverlaysView } from "./ui/overlays.js";
const canvas = document.getElementById("c");
const boostEl = document.getElementById("boost");
const save = new SaveManager();
const audio = new AudioSynth(save.data.settings.sound);
const sim = new GameSimulation({ calmMode: save.data.settings.calm });
let screen = "title";
let paused = false;
let onboardingOpen = false;
let countdownS = 0;
let deferredInstallPrompt = null;
let swRegistration = null;
let swWaiting = null;
let resizeRaf = 0;
let runInitialBest = 0;
let endlessSaveClock = 0;
const input = new InputManager({
canvas,
boostEl,
tiltPadEl: document.getElementById("tilt-pad"),
tiltKnobEl: document.getElementById("tilt-knob"),
isPlayOrPaused: () => screen === "play",
});
let engine = null;
try {
engine = createEngine(canvas, {});
engine.startTitleStage();
engine
.loadAssets()
.then(() => {
if (screen === "title" && engine) engine.startTitleStage();
})
.catch((err) => {
console.warn("[SharkAttack] Asset preload fallback active:", err);
});
} catch (err) {
console.error("[SharkAttack] Engine initialization error:", err);
}
async function initServiceWorker() {
if (!("serviceWorker" in navigator)) return;
try {
swRegistration = await navigator.serviceWorker.register("./sw.js");
if (swRegistration.waiting) {
swWaiting = swRegistration.waiting;
titleView.setUpdateStatus("Update ready — tap Update to reload.", true);
}
swRegistration.addEventListener("updatefound", () => {
const installing = swRegistration.installing;
if (!installing) return;
installing.addEventListener("statechange", () => {
if (installing.state === "installed" && navigator.serviceWorker.controller) {
swWaiting = installing;
titleView.setUpdateStatus("Update ready — tap Update to reload.", true);
}
});
});
} catch {
}
}
async function checkForUpdate() {
audio.unlock();
audio.uiClick();
if (swWaiting) {
swWaiting.postMessage({ type: "SKIP_WAITING" });
location.reload();
return;
}
if (!swRegistration) {
titleView.setUpdateStatus("Up to date (offline ready).", false);
overlaysView.setPauseUpdateStatus("Up to date");
return;
}
try {
titleView.setUpdateStatus("Checking for update...", false);
overlaysView.setPauseUpdateStatus("Checking...");
await swRegistration.update();
if (swRegistration.waiting) {
swWaiting = swRegistration.waiting;
titleView.setUpdateStatus("Update ready — tap Update to reload.", true);
overlaysView.setPauseUpdateStatus("Reload to Update");
} else {
titleView.setUpdateStatus("You have the latest build.", false);
overlaysView.setPauseUpdateStatus("Up to date");
}
} catch {
titleView.setUpdateStatus("Offline — using cached build.", false);
overlaysView.setPauseUpdateStatus("Offline");
}
}
window.addEventListener("beforeinstallprompt", (e) => {
e.preventDefault();
deferredInstallPrompt = e;
titleView.setInstallAvailable(true);
});
const titleView = new TitleView(document.getElementById("titleUi"), {
onPlay: () => {
audio.unlock();
audio.uiClick();
openPickScreen();
},
onToggleSound: () => toggleSound(),
onOpenCredits: () => {
audio.unlock();
audio.uiClick();
overlaysView.showCredits();
},
onCheckUpdate: () => checkForUpdate(),
onInstall: async () => {
if (!deferredInstallPrompt) return;
deferredInstallPrompt.prompt();
try {
await deferredInstallPrompt.userChoice;
} catch {
}
deferredInstallPrompt = null;
titleView.setInstallAvailable(false);
},
});
const pickView = new PickView(document.getElementById("pickUi"), {
onSelectShark: (key) => {
audio.uiClick();
save.setSelectedShark(key);
},
onSelectMode: (modeId) => {
audio.uiClick();
save.setSelectedMode(modeId);
},
onSelectDifficulty: (id) => {
audio.uiClick();
save.setDifficulty(id);
},
onStart: (speciesKey, modeId) => {
audio.unlock();
audio.uiClick();
startRun(speciesKey, modeId);
},
onBack: () => {
audio.uiClick();
openTitleScreen();
},
});
const hudView = new HudView(document.getElementById("hudUi"), {
onPause: () => openPause(),
});
const overlaysView = new OverlaysView({
onResume: () => resumeWithCountdown(),
onOpenHowTo: () => {
audio.uiClick();
overlaysView.hidePause();
onboardingOpen = true;
overlaysView.showOnboarding(input.activeSource);
},
onToggleSound: () => toggleSound(),
onCheckUpdate: () => checkForUpdate(),
onQuitToTitle: () => {
audio.uiClick();
openTitleScreen();
},
onCloseOnboarding: (dismissForever) => {
audio.unlock();
audio.uiClick();
onboardingOpen = false;
overlaysView.hideOnboarding();
if (dismissForever) save.dismissOnboarding();
else save.recordOnboardingRun(false);
if (paused && screen === "play") {
paused = false;
input.setResumeGuard(200);
}
},
onPlayAgain: () => {
audio.unlock();
audio.uiClick();
startRun(save.data.selectedShark, save.data.selectedMode);
},
onChangeShark: () => {
audio.uiClick();
openPickScreen();
},
onCloseCredits: () => {
audio.uiClick();
overlaysView.hideCredits();
},
});
titleView.setSoundEnabled(save.data.settings.sound);
renderTitleOptions();
function toggleSound() {
const next = !save.data.settings.sound;
save.setSoundEnabled(next);
audio.setEnabled(next);
if (next) audio.unlock();
window.dispatchEvent(new Event("slimetrail:soundchange"));
titleView.setSoundEnabled(next);
if (paused) overlaysView.showPause(next);
if (next) audio.uiClick();
}
function renderTitleOptions() {
const mode = getMode(save.data.selectedMode);
const diff = getDifficulty(save.data.difficulty);
const modes = document.getElementById("titleModeTabs");
const diffs = document.getElementById("titleDifficulty");
const info = document.getElementById("titleModeInfo");
function button(label, active, attr, value, action) {
const b = document.createElement("button");
b.type = "button";
b.className = "mode-tab" + (active ? " active" : "");
b.textContent = label;
b.setAttribute(attr, value);
b.setAttribute("aria-pressed", String(active));
b.addEventListener("click", () => {
audio.unlock();
audio.uiClick();
action();
renderTitleOptions();
});
return b;
}
if (modes) {
modes.textContent = "";
for (const m of MODE_LIST) modes.appendChild(button(m.label, m.id === mode.id, "data-mode", m.id, () => save.setSelectedMode(m.id)));
}
if (diffs) {
diffs.innerHTML = '<span class="option-label">Difficulty</span>';
for (const d of Object.values(DIFFICULTIES)) diffs.appendChild(button(d.label, d.id === diff.id, "data-difficulty", d.id, () => save.setDifficulty(d.id)));
}
if (info) {
let text = mode.tagline;
if (mode.id === "endless") text += " · High Score: " + Number(save.data.bestScores.endless || 0).toLocaleString();
if (mode.id === "challenge") {
const st = getHuntStage(save.data.huntProgress.currentStage);
text = "Stage " + st.id + ": " + st.name + " · " + mode.tagline;
}
info.textContent = text + " · " + diff.description;
}
}
let lastPersistedHudSize = 1;
function persistSizeUnlocks() {
if (screen !== "play") return;
const hudSize = sim.player && Number.isFinite(sim.player.hudSize) ? sim.player.hudSize : 1;
const newly = getLevelUnlocks(hudSize, save.data.unlockedSpecies);
if (newly.length > 0) {
for (const key of newly) save.unlockSpecies(key);
}
lastPersistedHudSize = Math.max(lastPersistedHudSize, hudSize);
}
function persistEndless() {
persistSizeUnlocks();
if (screen === "play" && sim.modeId === "endless") {
save.saveEndlessProgress(sim.score);
if (sim.endlessWave > (save.data.endlessBestWave || 1)) save.recordEndlessWave(sim.endlessWave);
}
}
window.addEventListener("pagehide", persistEndless);
document.addEventListener("visibilitychange", () => {
if (document.hidden) persistEndless();
});
function openTitleScreen() {
persistEndless();
screen = "title";
audio.setMusicScene("title");
paused = false;
onboardingOpen = false;
countdownS = 0;
input.flush();
sim.resetRun({ startInTitle: true });
pickView.hide();
hudView.hide();
overlaysView.hideAll();
renderTitleOptions();
titleView.show();
if (engine) engine.startTitleStage();
}
function openPickScreen() {
screen = "pick";
paused = false;
input.flush();
titleView.hide();
hudView.hide();
overlaysView.hideAll();
pickView.show({
selectedShark: save.data.selectedShark,
selectedMode: save.data.selectedMode,
unlockedSpecies: save.data.unlockedSpecies,
huntStageId: save.data.huntProgress.currentStage,
difficulty: save.data.difficulty,
endlessBest: save.data.bestScores.endless || 0,
});
}
function startRun(speciesKey, modeId) {
persistSizeUnlocks();
lastPersistedHudSize = 1;
screen = "play";
paused = false;
audio.setMusicScene("play");
audio.unlock();
countdownS = 0;
input.flush();
titleView.hide();
pickView.hide();
overlaysView.hideAll();
hudView.show();
runInitialBest = save.data.bestScores[getMode(modeId).id] || 0;
endlessSaveClock = 0;
sim.resetRun({
speciesKey,
modeId,
difficulty: save.data.difficulty,
huntStageId: save.data.huntProgress.currentStage,
startInTitle: false,
});
if (save.shouldShowOnboarding()) {
paused = true;
onboardingOpen = true;
overlaysView.showOnboarding(input.activeSource);
}
}
function openPause() {
if (screen !== "play" || paused) return;
persistEndless();
audio.uiClick();
paused = true;
countdownS = 0;
input.flush();
overlaysView.hideCountdown();
overlaysView.showPause(save.data.settings.sound);
}
function resumeWithCountdown() {
if (screen !== "play") return;
audio.uiClick();
overlaysView.hidePause();
countdownS = 1.5;
overlaysView.showCountdown(3);
}
function finishRun() {
screen = "over";
audio.setMusicScene("title");
paused = false;
input.flush();
hudView.hide();
overlaysView.hideAll();
const hud = sim.getHudState();
const levelUnlocks = getLevelUnlocks(hud.hudSize, save.data.unlockedSpecies);
let completedStage = null;
let stageUnlocks = [];
if (hud.modeId === "challenge" && hud.phase === "stage_complete") {
const stg = getHuntStage(sim.huntStageId);
completedStage = stg.id;
stageUnlocks = [...stg.unlockSpecies];
}
const result = save.recordRunResult({
mode: hud.modeId,
score: hud.score,
hudSize: hud.hudSize,
eaten: hud.stats.eaten,
tankers: hud.stats.tankersEaten,
completedStage,
unlocked: [...levelUnlocks, ...stageUnlocks],
});
if (hud.modeId === "endless") save.recordEndlessWave(hud.endlessWave);
audio.gameOver();
overlaysView.showRunEnd({
modeId: hud.modeId,
difficulty: hud.difficulty,
endlessWave: hud.endlessWave,
victory: hud.phase === "stage_complete",
nextStage: hud.modeId === "challenge" && hud.phase === "stage_complete" && sim.huntStageId < 6,
reason: hud.endReason,
score: hud.score,
bestScore: save.data.bestScores[hud.modeId] || hud.score,
isNewBest: result.isNewBest || (hud.score > 0 && hud.score > runInitialBest),
hudSize: hud.hudSize,
lengthM: hud.lengthM,
eaten: hud.stats.eaten,
tankers: hud.stats.tankersEaten,
newlyUnlocked: result.newlyUnlocked,
});
}
function applyResize() {
resizeRaf = 0;
const w = Math.max(1, Math.round(window.innerWidth || document.documentElement.clientWidth || 844));
const h = Math.max(1, Math.round(window.innerHeight || document.documentElement.clientHeight || 390));
sim.setViewportAspect(w / h);
if (engine) engine.resize(w, h);
if (h > w) {
input.flush();
} else {
input.rebaseTouchOrigin();
}
}
function scheduleResize() {
if (!resizeRaf) {
resizeRaf = requestAnimationFrame(applyResize);
}
}
window.addEventListener("resize", scheduleResize);
window.addEventListener("pageshow", scheduleResize);
document.addEventListener("fullscreenchange", scheduleResize);
window.addEventListener("orientationchange", scheduleResize);
if (window.visualViewport) {
window.visualViewport.addEventListener("resize", scheduleResize);
}
applyResize();
let lastTs = performance.now();
function handleEvents(events) {
const engineEvents = [];
for (const ev of events) {
switch (ev.type) {
case "chomp":
audio.chomp(ev.big);
engineEvents.push({ type: "chomp", x: ev.x, y: ev.y, scale: ev.big ? 1.8 : 0.9 });
break;
case "boost":
audio.boost();
engineEvents.push({ type: "bubbles", x: ev.x, y: ev.y, count: 6 });
break;
case "breach_launch":
audio.splash(ev.power || 0.7);
engineEvents.push({ type: "breach", x: ev.x, y: 0, intensity: 1 + (ev.power || 0.5) });
break;
case "breach_splash":
audio.splash(ev.power || 0.8);
engineEvents.push({ type: "splash", x: ev.x, y: 0, intensity: 1.2 + (ev.power || 0.5) });
break;
case "tanker_destroy":
audio.breachBoom();
engineEvents.push({ type: "breach", x: ev.x, y: 0, intensity: 3.0 });
break;
case "challenge_complete":
audio.levelUp && audio.levelUp();
hudView.showToast(`GOAL DONE: ${ev.label} (+${ev.bonus})`);
break;
case "boss_spawn":
audio.predatorWarning && audio.predatorWarning();
hudView.showToast(`BOSS APPROACHES: ${ev.name}!`);
break;
case "boss_defeated":
audio.breachBoom && audio.breachBoom();
hudView.showToast(`BOSS DEFEATED: ${ev.name}! (+${ev.bonus})`);
break;
case "endless_wave":
audio.levelUp && audio.levelUp();
hudView.showToast("WAVE " + ev.wave + " · Predators are getting faster (+" + ev.bonus + ")");
persistEndless();
break;
case "tanker_finale":
audio.levelUp && audio.levelUp();
hudView.showToast("FINAL GOAL: Hold BOOST, dive, then leap into the tanker!");
break;
case "shield_used":
hudView.showToast("Shield used · " + ev.remaining + " left");
break;
case "vessel_bump":
audio.bump();
break;
case "level_up":
audio.levelUp();
break;
case "predator_warning":
audio.warning();
break;
default:
break;
}
}
return engineEvents;
}
function frame(nowTs) {
audio.setMusicPaused(screen === "play" && paused && !onboardingOpen);
const dt = Math.min(0.05, Math.max(0.001, (nowTs - lastTs) / 1000));
lastTs = nowTs;
const isPortrait = window.innerHeight > window.innerWidth;
const snap = input.update(nowTs);
if (screen === "play") {
if (snap.pauseEdge && !onboardingOpen) {
if (paused && countdownS <= 0) resumeWithCountdown();
else if (!paused) openPause();
}
if (onboardingOpen) {
overlaysView.showOnboarding(snap.activeSource);
}
if (countdownS > 0) {
countdownS = Math.max(0, countdownS - dt);
if (countdownS > 0) {
overlaysView.showCountdown(Math.ceil((countdownS / 1.5) * 3));
} else {
overlaysView.hideCountdown();
paused = false;
input.setResumeGuard(200);
}
}
let engineEvents = [];
if (!paused && !isPortrait && countdownS <= 0) {
sim.step(dt, snap);
engineEvents = handleEvents(sim.drainEvents());
if (sim.phase === "gameover" || sim.phase === "stage_complete") {
finishRun();
}
}
if (screen === "play") {
const hudState = sim.getHudState();
if (hudState.hudSize > lastPersistedHudSize) {
persistSizeUnlocks();
}
hudState.endlessBest = Math.max(save.data.bestScores.endless || 0, hudState.modeId === "endless" ? hudState.score : 0);
hudView.render(hudState, snap);
if (!paused && sim.modeId === "endless") {
endlessSaveClock += dt;
if (endlessSaveClock >= 2) {
endlessSaveClock = 0;
persistEndless();
}
}
if (engine) {
const renderState = sim.getRenderState(engineEvents);
renderState.autoQualityActive = !paused && !isPortrait && countdownS <= 0;
engine.syncWorld(renderState, dt);
}
}
} else if (screen === "title" || screen === "pick") {
if (engine) {
engine.syncWorld({ mode: "title" }, dt);
if (screen === "pick" && engine.renderPreview) engine.renderPreview(document.getElementById("pickPreviewCanvas"), pickView.previewSpecies, dt);
}
}
if (engine && engine.getPerfStats) {
const perf = engine.getPerfStats();
const vw = Math.max(1, Math.round(window.innerWidth || 844));
const vh = Math.max(1, Math.round(window.innerHeight || 390));
if (perf.width !== vw || perf.height !== vh) scheduleResize();
}
input.consume();
requestAnimationFrame(frame);
}
function introOpen() {
return Boolean(window.SlimeSplash && window.SlimeSplash.open());
}
function beginMenuMusic() {
if (introOpen()) return;
audio.startMusic();
}
if (!window.SlimeSplash || window.SlimeSplash.state() === "done") {
beginMenuMusic();
} else {
window.addEventListener("slimesplash:ended", beginMenuMusic, { once: true });
}
// Android grants audio activation on finger release; retry on every activation event.
for (const eventName of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) {
window.addEventListener(eventName, () => {
if (introOpen()) return;
audio.startMusic();
}, { capture: true, passive: true });
}
window.addEventListener("slimetrail:nativepause", () => audio.background());
window.addEventListener("pagehide", () => audio.background());
document.addEventListener("visibilitychange", () => {
if (document.hidden) audio.background();
});
window.addEventListener("slimetrail:audioresume", () => audio.foreground());
initServiceWorker();
requestAnimationFrame(frame);
