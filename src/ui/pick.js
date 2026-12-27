import { SHARK_SPECIES, SHARK_SPECIES_BY_KEY } from "../config/depth-config.js";
import { MODE_LIST, SPECIES_UNLOCK_LEVEL, getMode, getHuntStage, DIFFICULTIES, getDifficulty, getStageBoss } from "../game/modes.js";
import { evaluateChallenges } from "../game/challenges.js";
const ZONE_LABELS = ["Sunlit Shallows", "Open Water", "Twilight Waters", "The Abyss"];
const PORTRAIT_DIR = "assets-v2/ui/select/";
// Old shared inline SVG silhouette, kept verbatim as the per-card fallback if a portrait fails to load.
function fallbackSilhouette() {
return `<svg viewBox="0 0 120 56" class="shark-sil" aria-hidden="true">
<path d="M12 30 C24 18, 48 14, 72 18 L86 8 L82 20 C96 22, 108 25, 114 28 C108 32, 95 36, 78 36 L68 46 L62 36 C44 38, 26 36, 12 30 Z" fill="var(--body)" stroke="var(--hi)" stroke-width="1.5"/>
<path d="M22 31 C42 35, 68 35, 98 30 C80 33, 50 33, 22 31 Z" fill="var(--belly)" opacity="0.85"/>
<path d="M14 29 L4 18 L9 30 L3 40 Z" fill="var(--body)" stroke="var(--hi)" stroke-width="1.2"/>
<circle cx="98" cy="25" r="2.2" fill="#09131c"/>
</svg>`;
}
// Scoped styles for the painted selection portraits (kept here so app.css stays untouched).
const PORTRAIT_CSS = `
#pickList .pick-shark{justify-content:flex-start;gap:3px}
#pickList .shark-thumb{flex:0 0 auto;width:100%;min-height:0;aspect-ratio:2/1;overflow:hidden}
#pickList .shark-thumb .shark-portrait{display:block;width:100%;height:100%;max-height:none;object-fit:contain;pointer-events:none;-webkit-user-drag:none}
#pickList .shark-thumb .shark-sil{display:block;width:100%;height:100%;max-height:none}
#pickList .pick-shark.locked .shark-thumb .shark-portrait,#pickList .pick-shark.locked .shark-thumb .shark-sil{filter:grayscale(1) brightness(1.1)}
#pickList .shark-thumb .lock-pill{top:3px;right:3px;padding:2px 6px;font-size:10px;line-height:1.2;z-index:1}
#pickList .shark-name{margin-top:3px}
#pickList{align-items:center}
#pickList .pick-shark{flex:0 0 185px;align-self:center;height:auto;padding-bottom:8px}
`;
function injectPortraitStyles() {
if (typeof document === "undefined" || document.getElementById("pickPortraitStyles")) return;
const st = document.createElement("style");
st.id = "pickPortraitStyles";
st.textContent = PORTRAIT_CSS;
(document.head || document.documentElement).appendChild(st);
}
injectPortraitStyles();
export class PickView {
constructor(root, callbacks = {}) {
this.root = root;
this.cb = callbacks;
this._selectedShark = "white";
this._selectedMode = "freeplay";
this._unlockedSet = new Set(["white", "tiger", "blacktip"]);
this._huntStageId = 1;
this._els = {
modeTabs: root.querySelector("#pickModeTabs"),
unlockedBadge: root.querySelector("#pickUnlockedBadge"),
list: root.querySelector("#pickList"),
detailName: root.querySelector("#pickDetailName"),
detailDesc: root.querySelector("#pickDetailDesc"),
barSpeed: root.querySelector("#pickBarSpeed"),
barSize: root.querySelector("#pickBarSize"),
barJump: root.querySelector("#pickBarJump"),
modeLabel: root.querySelector("#pickModeLabel"),
modeTagline: root.querySelector("#pickModeTagline"),
startBtn: root.querySelector("#pickStartBtn"),
backBtn: root.querySelector("#pickBack"),
};
this._bind();
}
_bind() {
if (this._els.startBtn) {
this._els.startBtn.addEventListener("click", () => {
if (!this._unlockedSet.has(this._selectedShark)) return;
this.cb.onStart && this.cb.onStart(this._selectedShark, this._selectedMode);
});
}
if (this._els.backBtn) {
this._els.backBtn.addEventListener("click", () => {
this.cb.onBack && this.cb.onBack();
});
}
}
show({ selectedShark, selectedMode, unlockedSpecies, huntStageId, difficulty = "normal", endlessBest = 0 }) {
this._difficulty = getDifficulty(difficulty).id;
this._endlessBest = endlessBest;
this._unlockedSet = new Set(unlockedSpecies || ["white", "tiger", "blacktip"]);
this._selectedShark = this._unlockedSet.has(selectedShark) ? selectedShark : "white";
this._selectedMode = selectedMode || "freeplay";
this._huntStageId = huntStageId || 1;
this._renderModeTabs();
this._renderList();
this._renderDetail();
this.root.classList.remove("hide");
}
hide() {
this.root.classList.add("hide");
}
_renderModeTabs() {
if (!this._els.modeTabs) return;
this._els.modeTabs.innerHTML = "";
for (const mode of MODE_LIST) {
const btn = document.createElement("button");
btn.type = "button";
btn.className = "mode-tab" + (mode.id === this._selectedMode ? " active" : "");
btn.textContent = mode.label;
btn.setAttribute("aria-pressed", String(mode.id === this._selectedMode));
btn.addEventListener("click", () => {
this._selectedMode = mode.id;
this.cb.onSelectMode && this.cb.onSelectMode(mode.id);
this._renderModeTabs();
this._renderDetail();
});
this._els.modeTabs.appendChild(btn);
}
}
_renderList() {
if (!this._els.list) return;
this._els.list.innerHTML = "";
const unlockedCount = SHARK_SPECIES.filter((s) => this._unlockedSet.has(s.key)).length;
if (this._els.unlockedBadge) {
this._els.unlockedBadge.textContent = `${unlockedCount} / ${SHARK_SPECIES.length} UNLOCKED`;
}
for (const sp of SHARK_SPECIES) {
const unlocked = this._unlockedSet.has(sp.key);
const selected = sp.key === this._selectedShark;
const reqLvl = SPECIES_UNLOCK_LEVEL[sp.key] || 1;
const card = document.createElement("button");
card.type = "button";
card.className = "pick-shark" + (selected ? " sel" : "") + (unlocked ? "" : " locked");
card.setAttribute("data-shark", sp.key);
card.setAttribute("aria-pressed", String(selected));
const bodyCol = (sp.colors && sp.colors.body) || "#5d6e7e";
const hiCol = (sp.colors && sp.colors.hi) || "#93a3b0";
const bellyCol = (sp.colors && sp.colors.belly) || "#eceff1";
card.innerHTML = `
<div class="shark-thumb" style="--body:${bodyCol};--hi:${hiCol};--belly:${bellyCol}">
<img class="shark-portrait" src="${PORTRAIT_DIR}${encodeURIComponent(sp.key)}.webp" alt="${sp.name}" draggable="false" decoding="async">
${unlocked ? "" : `<span class="lock-pill">Size ${reqLvl}</span>`}
</div>
<div class="shark-name">${sp.name}</div>
<div class="shark-status">${
selected ? '<span class="pill-sel">SELECTED</span>' : unlocked ? '<span class="pill-open">UNLOCKED</span>' : `<span class="pill-lock">Reach Size ${reqLvl}</span>`
}</div>
`;
const portrait = card.querySelector("img.shark-portrait");
if (portrait) {
const fallback = () => {
const thumb = portrait.parentNode;
if (!thumb) return;
const tpl = document.createElement("template");
tpl.innerHTML = fallbackSilhouette().trim();
thumb.replaceChild(tpl.content.firstChild, portrait);
};
portrait.addEventListener("error", fallback);
if (portrait.complete && portrait.naturalWidth === 0) fallback();
}
card.addEventListener("click", () => {
if (!unlocked) return;
this._selectedShark = sp.key;
this.cb.onSelectShark && this.cb.onSelectShark(sp.key);
this._renderList();
this._renderDetail();
});
this._els.list.appendChild(card);
}
}
_renderDetail() {
const sp = SHARK_SPECIES_BY_KEY[this._selectedShark] || SHARK_SPECIES_BY_KEY.white;
const mode = getMode(this._selectedMode);
if (this._els.detailName) {
this._els.detailName.textContent = `${sp.name} · ${ZONE_LABELS[sp.zone] || "Ocean"}`;
}
if (this._els.detailDesc) {
this._els.detailDesc.textContent = sp.desc || "";
}
if (this._els.barSpeed) {
this._els.barSpeed.style.width = `${((sp.bars && sp.bars.Speed) || 3) * 20}%`;
}
if (this._els.barSize) {
this._els.barSize.style.width = `${((sp.bars && sp.bars.Size) || 3) * 20}%`;
}
if (this._els.barJump) {
this._els.barJump.style.width = `${((sp.bars && sp.bars.Jump) || 3) * 20}%`;
}
if (this._els.modeLabel) {
if (mode.id === "challenge") {
const stg = getHuntStage(this._huntStageId);
this._els.modeLabel.textContent = `CHALLENGE · STAGE ${stg.id}`;
} else {
this._els.modeLabel.textContent = mode.label;
}
}
if (this._els.modeTagline) {
if (mode.id === "challenge") {
const stg = getHuntStage(this._huntStageId);
this._els.modeTagline.textContent = `${stg.name}: Complete 3 goals & defeat the boss.`;
} else {
this._els.modeTagline.textContent = mode.tagline;
}
}
const diff = getDifficulty(this._difficulty || "normal");
const diffEl = this.root.querySelector("#pickDifficulty");
if (diffEl) {
diffEl.innerHTML = '<span class="option-label">Difficulty</span>';
for (const d of Object.values(DIFFICULTIES)) {
const b = document.createElement("button");
b.type = "button";
b.className = "mode-tab" + (d.id === diff.id ? " active" : "");
b.textContent = d.label;
b.setAttribute("data-difficulty", d.id);
b.setAttribute("aria-pressed", String(d.id === diff.id));
b.addEventListener("click", () => {
this._difficulty = d.id;
this.cb.onSelectDifficulty && this.cb.onSelectDifficulty(d.id);
this._renderDetail();
});
diffEl.appendChild(b);
}
}
const info = this.root.querySelector("#pickStageInfo");
if (info) {
if (mode.id === "challenge") {
const stg = getHuntStage(this._huntStageId);
const goals = evaluateChallenges(stg.id, null, {}).map(c => c.label).join(" · ");
info.textContent = stg.name + ": " + goals + " → " + getStageBoss(stg.id).name + (stg.id === 6 ? " → Tanker finale" : "");
} else if (mode.id === "endless") {
info.textContent = "High Score: " + Number(this._endlessBest || 0).toLocaleString() + " · New wave every 30 s · Keep eating to refill energy";
} else {
info.textContent = diff.description + " · Explore and grow at your own pace";
}
}
if (this._els.startBtn) {
this._els.startBtn.textContent = mode.id === "challenge" ? "START CHALLENGE" : mode.id === "endless" ? "START ENDLESS" : "START FREE PLAY";
}
const previewName = this.root.querySelector("#pickPreviewName");
if (previewName) previewName.textContent = sp.name;
this.previewSpecies = sp.key;
}
}
