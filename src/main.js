// Shark Attack — Main Entry Point (WO-SA-BUILD-1B)
// Wires createEngine(canvas, opts) from ./engine/index.js with InputManager, GameSimulation,
// SaveManager, AudioSynth, and Dark-Ocean UI/HUD views. Zero URL debug hooks; zero ads.

import { createEngine } from "./engine/index.js";
import { InputManager } from "./game/input.js";
import { GameSimulation } from "./game/simulation.js";
import { SaveManager } from "./game/save.js";
import { AudioSynth } from "./game/audio.js";
import { getLevelUnlocks, getHuntStage } from "./game/modes.js";
import { TitleView } from "./ui/title.js";
import { PickView } from "./ui/pick.js";
import { HudView } from "./ui/hud.js";
import { OverlaysView } from "./ui/overlays.js";

const canvas = document.getElementById("c");
const boostEl = document.getElementById("boost");

const save = new SaveManager();
const audio = new AudioSynth(save.data.settings.sound);
const sim = new GameSimulation({ calmMode: save.data.settings.calm });

let screen = "title"; // 'title' | 'pick' | 'play' | 'over'
let paused = false;
let onboardingOpen = false;
let countdownS = 0;
let deferredInstallPrompt = null;
let swRegistration = null;
let swWaiting = null;
let resizeRaf = 0;

const input = new InputManager({
  canvas,
  boostEl,
  tiltPadEl: document.getElementById("tilt-pad"),
  tiltKnobEl: document.getElementById("tilt-knob"),
  isPlayOrPaused: () => screen === "play",
});

// Initialize 3D PBR Engine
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

// ---- Service Worker & Visible Update Button ----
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
    // Offline or file:// preview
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

// ---- UI Views ----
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
      // ignore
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

function toggleSound() {
  audio.unlock();
  const next = !save.data.settings.sound;
  save.setSoundEnabled(next);
  audio.setEnabled(next);
  titleView.setSoundEnabled(next);
  if (paused) overlaysView.showPause(next);
  if (next) audio.uiClick();
}

function openTitleScreen() {
  screen = "title";
  paused = false;
  onboardingOpen = false;
  countdownS = 0;
  input.flush();
  sim.resetRun({ startInTitle: true });
  pickView.hide();
  hudView.hide();
  overlaysView.hideAll();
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
  });
}

function startRun(speciesKey, modeId) {
  screen = "play";
  paused = false;
  countdownS = 0;
  input.flush();
  titleView.hide();
  pickView.hide();
  overlaysView.hideAll();
  hudView.show();

  sim.resetRun({
    speciesKey,
    modeId,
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
  countdownS = 1.5; // 1.5 s 3-2-1 countdown per sa-input-hud-spec.md §2.7
  overlaysView.showCountdown(3);
}

function finishRun() {
  screen = "over";
  paused = false;
  input.flush();
  hudView.hide();
  overlaysView.hideAll();

  const hud = sim.getHudState();
  const levelUnlocks = getLevelUnlocks(hud.hudSize, save.data.unlockedSpecies);
  let completedStage = null;
  let stageUnlocks = [];
  if (hud.modeId === "hunt" && hud.phase === "stage_complete") {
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

  audio.gameOver();
  overlaysView.showRunEnd({
    reason: hud.endReason,
    score: hud.score,
    bestScore: save.data.bestScores[hud.modeId] || hud.score,
    isNewBest: result.isNewBest,
    hudSize: hud.hudSize,
    lengthM: hud.lengthM,
    eaten: hud.stats.eaten,
    tankers: hud.stats.tankersEaten,
    newlyUnlocked: result.newlyUnlocked,
  });
}

// ---- Debounced Viewport Resize (window + visualViewport + orientationchange) ----
function applyResize() {
  resizeRaf = 0;
  const w = Math.max(1, window.innerWidth || 844);
  const h = Math.max(1, window.innerHeight || 390);
  sim.setViewportAspect(w / h);
  if (engine) engine.resize(w, h);
  if (h > w) {
    // Portrait lock active -> clear input cleanly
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
window.addEventListener("orientationchange", scheduleResize);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", scheduleResize);
}
applyResize();

// ---- Main Animation Loop ----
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
      // Keep onboarding copy synced to active input source within 1 frame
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
      hudView.render(sim.getHudState(), snap);
      if (engine) engine.syncWorld(sim.getRenderState(engineEvents), dt);
    }
  } else if (screen === "title" || screen === "pick") {
    if (engine) engine.syncWorld({ mode: "title" }, dt);
  }

  input.consume();
  requestAnimationFrame(frame);
}

initServiceWorker();
requestAnimationFrame(frame);
