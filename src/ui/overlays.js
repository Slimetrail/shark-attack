import { SHARK_SPECIES_BY_KEY } from "../config/depth-config.js";
export function getOnboardingLines(activeSource = "touch") {
const steerLine =
activeSource === "keyboard"
? "WASD or Arrow keys to swim. Shift or B to boost."
: activeSource === "gamepad"
? "Left stick or D-pad to swim. A or RT to boost."
: "Use the joystick to swim. Push it farther to swim faster.";
return [
steerLine,
"Swim down, then surge up fast to leap through the surface.",
"Challenge: complete 3 goals, then use BOOST to ram the boss.",
"Endless: keep eating to refill energy and survive each new wave.",
"Bigger creatures can eat you. Oil tankers need Tanker Size (300 m) and a FULL BREACH jump.",
"3 Ocean Layers: Sunlit Shallows is safe, Twilight Waters has light risk, The Abyss is dangerous.",
];
}
export class OverlaysView {
constructor(callbacks = {}) {
this.cb = callbacks;
this._pauseEl = document.querySelector("#pauseUi");
this._countdownEl = document.querySelector("#countdownUi");
this._countdownNumEl = document.querySelector("#countdownNum");
this._onboardEl = document.querySelector("#onboardUi");
this._onboardList = document.querySelector("#onboardList");
this._overEl = document.querySelector("#overUi");
this._credEl = document.querySelector("#credUi");
this._pauseSoundBtn = document.querySelector("#pauseSoundBtn");
this._pauseUpdBtn = document.querySelector("#pauseUpdateBtn");
this._overReason = document.querySelector("#overReason");
this._overScore = document.querySelector("#overScore");
this._overBest = document.querySelector("#overBest");
this._overStats = document.querySelector("#overStats");
this._overUnlocks = document.querySelector("#overUnlocks");
this._bind();
}
_bind() {
const on = (sel, fn) => {
const el = document.querySelector(sel);
if (el) el.addEventListener("click", fn);
};
on("#pauseResumeBtn", () => this.cb.onResume && this.cb.onResume());
on("#pauseHowToBtn", () => this.cb.onOpenHowTo && this.cb.onOpenHowTo());
on("#pauseSoundBtn", () => this.cb.onToggleSound && this.cb.onToggleSound());
on("#pauseUpdateBtn", () => this.cb.onCheckUpdate && this.cb.onCheckUpdate());
on("#pauseQuitBtn", () => this.cb.onQuitToTitle && this.cb.onQuitToTitle());
on("#onboardGotItBtn", () => this.cb.onCloseOnboarding && this.cb.onCloseOnboarding(false));
on("#onboardDismissBtn", () => this.cb.onCloseOnboarding && this.cb.onCloseOnboarding(true));
on("#overAgainBtn", () => this.cb.onPlayAgain && this.cb.onPlayAgain());
on("#overPickBtn", () => this.cb.onChangeShark && this.cb.onChangeShark());
on("#overTitleBtn", () => this.cb.onQuitToTitle && this.cb.onQuitToTitle());
on("#credBackBtn", () => this.cb.onCloseCredits && this.cb.onCloseCredits());
}
hideAll() {
[this._pauseEl, this._countdownEl, this._onboardEl, this._overEl, this._credEl].forEach((el) => {
if (el) el.classList.add("hide");
});
}
showPause(soundEnabled) {
if (this._pauseSoundBtn) {
this._pauseSoundBtn.textContent = soundEnabled ? "Sound: ON" : "Sound: OFF";
}
if (this._pauseEl) this._pauseEl.classList.remove("hide");
}
hidePause() {
if (this._pauseEl) this._pauseEl.classList.add("hide");
}
setPauseUpdateStatus(text) {
if (this._pauseUpdBtn && text) {
this._pauseUpdBtn.textContent = text;
}
}
showCountdown(num) {
if (this._countdownEl && this._countdownNumEl) {
this._countdownNumEl.textContent = String(num);
this._countdownEl.classList.remove("hide");
}
}
hideCountdown() {
if (this._countdownEl) this._countdownEl.classList.add("hide");
}
showOnboarding(activeSource = "touch") {
if (this._onboardList) {
const lines = getOnboardingLines(activeSource);
this._onboardList.innerHTML = lines.map((line) => `<li>${line}</li>`).join("");
}
if (this._onboardEl) this._onboardEl.classList.remove("hide");
}
hideOnboarding() {
if (this._onboardEl) this._onboardEl.classList.add("hide");
}
showRunEnd({ reason, score, bestScore, isNewBest, hudSize, lengthM, eaten, tankers, newlyUnlocked = [], modeId, difficulty, endlessWave, nextStage } = {}) {
const again = document.getElementById("overAgainBtn");
if (again) again.textContent = nextStage ? "Next Stage" : "Play Again";
const safeReason = reason && /time/i.test(String(reason)) ? "Run Complete" : reason;
if (this._overReason) this._overReason.textContent = safeReason || "Run Complete";
if (this._overScore) this._overScore.textContent = Number(score || 0).toLocaleString();
if (this._overBest) {
this._overBest.textContent = isNewBest
? `NEW BEST: ${Number(bestScore || 0).toLocaleString()}`
: `Best: ${Number(bestScore || 0).toLocaleString()}`;
}
if (this._overStats) {
this._overStats.textContent = `Size ${hudSize} (${lengthM.toFixed(1)} m) · Prey eaten: ${eaten}${
tankers > 0 ? ` · Tankers: ${tankers}` : ""
}`;
}
if (this._overStats) {
const modeName = modeId === "challenge" ? "Challenge" : modeId === "endless" ? "Endless" : "Free Play";
const diffName = difficulty ? difficulty.charAt(0).toUpperCase() + difficulty.slice(1) : "Normal";
this._overStats.textContent += " · " + modeName + " · " + diffName + (modeId === "endless" ? " · Wave " + endlessWave : "");
}
if (modeId === "endless" && this._overBest) {
this._overBest.textContent = (isNewBest ? "NEW HIGH SCORE: " : "High Score: ") + Number(bestScore || 0).toLocaleString();
}
if (this._overUnlocks) {
if (newlyUnlocked.length > 0) {
this._overUnlocks.textContent = `Unlocked: ${newlyUnlocked.map((k) => (SHARK_SPECIES_BY_KEY[k] && SHARK_SPECIES_BY_KEY[k].name) || k).join(", ")}`;
this._overUnlocks.classList.remove("hide");
} else {
this._overUnlocks.classList.add("hide");
}
}
if (this._overEl) this._overEl.classList.remove("hide");
}
hideRunEnd() {
if (this._overEl) this._overEl.classList.add("hide");
}
showCredits() {
if (this._credEl) this._credEl.classList.remove("hide");
}
hideCredits() {
if (this._credEl) this._credEl.classList.add("hide");
}
}
