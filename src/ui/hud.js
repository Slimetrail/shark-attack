const TOAST_MS = 2200;
export class HudView {
constructor(root, callbacks = {}) {
this.root = root || document.querySelector("#hudUi");
this.cb = callbacks || {};
const q = (sel) => (this.root && this.root.querySelector ? this.root.querySelector(sel) : null) || document.querySelector(sel);
this._els = {
pauseBtn: q("#pauseBtn"),
scoreVal: q("#hudScoreVal"),
hpFill: q("#hudHpFill"),
lvlLabel: q("#hudLvlLabel"),
sizeMeta: q("#hudSizeMeta"),
tankerBox: q("#hudTankerBox"),
tankerStatus: q("#hudTankerStatus"),
tankerFill: q("#hudTankerFill"),
huntStrip: q("#hudHuntStrip"),
challengeStrip: q("#hudChallengeStrip"),
bossBar: q("#hudBossBar"),
bossName: q("#hudBossName"),
bossFill: q("#hudBossFill"),
breachCue: q("#hudBreachCue"),
warnBadge: q("#hudWarnBadge"),
toast: q("#hudToast"),
boostBtn: document.querySelector("#boost"),
boostText: document.querySelector("#boost span"),
tiltPad: document.querySelector("#tilt-pad"),
};
this._lastSize = null;
this._wasTankerReady = false;
this._toastTimer = 0;
if (this._els.pauseBtn) {
this._els.pauseBtn.addEventListener("click", (e) => {
e.stopPropagation();
if (this.cb && this.cb.onPause) this.cb.onPause();
});
}
if (this._els.huntStrip) this._els.huntStrip.classList.add("hide");
if (this._els.bossBar) this._els.bossBar.classList.add("hide");
this._lastHuntText = null;
this._lastChallengeText = null;
}
_setRunControls(visible) {
if (this._els.boostBtn) this._els.boostBtn.classList.toggle("hide", !visible);
if (this._els.tiltPad) this._els.tiltPad.classList.toggle("hide", !visible);
}
show() {
if (this.root && this.root.classList) this.root.classList.remove("hide");
this._setRunControls(true);
this._lastSize = null;
this._wasTankerReady = false;
this._hideToast();
}
hide() {
if (this.root && this.root.classList) this.root.classList.add("hide");
this._setRunControls(false);
this._hideToast();
}
_hideToast() {
if (this._toastTimer) {
clearTimeout(this._toastTimer);
this._toastTimer = 0;
}
if (this._els.toast) this._els.toast.classList.add("hide");
}
showToast(text) { this._showToast(text); }
_showToast(text) {
const el = this._els.toast;
if (!el) return;
el.textContent = text;
el.classList.remove("hide");
if (this._toastTimer) clearTimeout(this._toastTimer);
this._toastTimer = setTimeout(() => {
this._toastTimer = 0;
if (this._els.toast) this._els.toast.classList.add("hide");
}, TOAST_MS);
}
render(hud, inputSnap = null) {
if (!hud) return;
const e = this._els;
if (e.scoreVal) {
e.scoreVal.textContent = Number(hud.score || 0).toLocaleString();
}
if (e.hpFill) {
e.hpFill.style.width = `${Math.round((hud.hpFrac ?? 1) * 100)}%`;
}
const size = Number(hud.hudSize) || 1;
const len = Number(hud.lengthM);
if (e.lvlLabel) e.lvlLabel.textContent = `SIZE ${size}`;
if (e.sizeMeta && Number.isFinite(len)) {
e.sizeMeta.textContent = `${len.toFixed(len >= 100 ? 0 : 1)} m`;
}
if (this._lastSize != null && size > this._lastSize) {
this._showToast(`SIZE ${size}`);
}
this._lastSize = size;
const tankerReady = Boolean(hud.tankerSizeReached);
if (e.tankerBox) {
e.tankerBox.classList.toggle("hide", !tankerReady);
e.tankerBox.classList.remove("locked");
e.tankerBox.classList.toggle("ready", tankerReady && Boolean(hud.canTankerBreach));
if (tankerReady) {
const chargePct = Math.min(100, Math.round((hud.breachCharge || 0) * 100));
if (e.tankerStatus) {
e.tankerStatus.textContent = hud.canTankerBreach ? "FULL BREACH READY" : `ARMING ${chargePct}%`;
}
if (e.tankerFill) e.tankerFill.style.width = `${chargePct}%`;
}
}
if (tankerReady && !this._wasTankerReady) {
this._showToast("TANKER SIZE · FULL BREACH UNLOCKED");
}
this._wasTankerReady = tankerReady;
if (e.huntStrip) {
const hs = hud.huntStage;
if (hud.modeId === "hunt" && hs && Array.isArray(hs.checks) && hs.checks.length) {
const text = "STAGE " + hs.stage.id + " GOAL · " + hs.checks.map((c) => c.label + " " + c.current + "/" + c.target + (c.done ? " ✓" : "")).join(" · ");
if (text !== this._lastHuntText) {
e.huntStrip.textContent = "";
const head = document.createElement("span");
head.textContent = "STAGE " + hs.stage.id + " GOAL";
e.huntStrip.appendChild(head);
for (const c of hs.checks) {
e.huntStrip.appendChild(document.createTextNode(" · "));
const sp = document.createElement("span");
if (c.done) sp.className = "done";
sp.textContent = c.label + " " + c.current + "/" + c.target + (c.done ? " ✓" : "");
e.huntStrip.appendChild(sp);
}
this._lastHuntText = text;
}
e.huntStrip.classList.remove("hide");
e.huntStrip.hidden = false;
} else {
e.huntStrip.classList.add("hide");
}
}
if (e.challengeStrip && hud.modeId !== "challenge") {
const diffName = String(hud.difficulty || "normal").toUpperCase();
let text = "";
if (hud.modeId === "endless") {
const next = Math.max(1, Math.ceil(30 - ((hud.timeS || 0) % 30)));
text = "ENDLESS · " + diffName + " · WAVE " + hud.endlessWave + " · Next wave " + next + "s · ENERGY " + Math.ceil(hud.hunger || 0) + "%" +
(hud.combo > 1 ? " · COMBO " + hud.combo + " (×" + hud.comboMultiplier + ")" : "") +
" · HIGH SCORE " + Number(hud.endlessBest || 0).toLocaleString();
} else {
text = "FREE PLAY · " + diffName + " · Eat and grow · No time limit";
}
if (hud.difficulty === "easy") text += " · SHIELDS " + (hud.shields || 0);
if (text !== this._lastChallengeText) {
e.challengeStrip.textContent = text;
this._lastChallengeText = text;
}
e.challengeStrip.classList.toggle("low-energy", hud.modeId === "endless" && hud.hunger < 25);
e.challengeStrip.classList.remove("hide");
} else if (e.challengeStrip) {
e.challengeStrip.classList.remove("low-energy");
const ch = hud.challenges;
if (Array.isArray(ch) && ch.length) {
const text = ch.map((c) => c.label + " " + c.current + "/" + c.target + (c.done ? " ✓" : "")).join(" · ") + "|" + hud.difficulty + "|" + hud.shields + "|" + hud.tankerFinale + "|" + Boolean(hud.boss);
if (text !== this._lastChallengeText) {
e.challengeStrip.textContent = "";
const head = document.createElement("span");
head.textContent = `STAGE ${hud.challengeLevel || 1} GOALS`;
if (hud.tankerFinale) {
head.textContent = "FINAL GOAL · Destroy the tanker with a FULL BREACH";
} else if (hud.boss) {
head.textContent = hud.boss.edible ? ("STAGE " + (hud.challengeLevel || 1) + " · BIGGER! Eat " + hud.boss.name + "!") : ("STAGE " + (hud.challengeLevel || 1) + " · Outgrow & eat " + hud.boss.name);
}
e.challengeStrip.appendChild(head);
for (const c of ch) {
e.challengeStrip.appendChild(document.createTextNode(" · "));
const sp = document.createElement("span");
if (c.done) sp.className = "done";
sp.textContent = c.label + " " + c.current + "/" + c.target + (c.done ? " ✓" : "");
e.challengeStrip.appendChild(sp);
}
const extra = document.createElement("span");
extra.className = "hud-extra";
extra.textContent = " · " + String(hud.difficulty || "normal").toUpperCase() + (hud.difficulty === "easy" ? " · SHIELDS " + (hud.shields || 0) : "");
e.challengeStrip.appendChild(extra);
this._lastChallengeText = text;
}
e.challengeStrip.classList.remove("hide");
} else {
e.challengeStrip.classList.add("hide");
}
}
if (e.bossBar) {
const b = hud.boss;
if (b) {
const edible = Boolean(b.edible);
const pLen = Number(b.playerLengthM || 0).toFixed(1);
const bLen = Number(b.lengthM || 0).toFixed(1);
const dirL = hud.bossDirection < 0 ? "← " : "";
const dirR = hud.bossDirection > 0 ? " →" : "";
if (e.bossName) {
e.bossName.textContent = edible ? `BIGGER! EAT ${b.name}!` : `${b.name} · ${pLen}m / ${bLen}m`;
}
const hint = document.getElementById("hudBossHint");
if (hint) {
hint.textContent = edible ? (dirL + "EAT NOW!" + dirR) : (dirL + "GROW TO EAT" + dirR);
}
if (e.bossFill) {
const pct = edible ? 100 : Math.max(5, Math.min(99, Math.round((b.progressFrac || 0) * 100)));
e.bossFill.style.width = `${pct}%`;
}
e.bossBar.classList.toggle("edible", edible);
e.bossBar.classList.remove("hide");
} else {
e.bossBar.classList.remove("edible");
e.bossBar.classList.add("hide");
}
}
if (e.warnBadge) {
e.warnBadge.classList.toggle("hide", !hud.predatorWarning);
}
const breachHeld = Boolean(inputSnap && inputSnap.breachHeld);
if (e.breachCue) {
e.breachCue.classList.toggle("hide", !breachHeld);
}
if (e.boostBtn) {
const pct = Math.round((hud.boostFrac ?? 1) * 100);
e.boostBtn.style.setProperty("--p", `${pct}%`);
const boostOn = Boolean(hud.boostActive);
e.boostBtn.classList.toggle("on", boostOn);
e.boostBtn.classList.toggle("active", boostOn);
e.boostBtn.classList.toggle("breach", breachHeld);
e.boostBtn.classList.toggle("cd", !hud.boostReady && !hud.boostActive);
if (e.boostText) {
e.boostText.textContent = breachHeld ? "BREACH" : "BOOST";
}
}
}
}
