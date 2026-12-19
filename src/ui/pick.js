// Shark Attack — Shark & Mode Pick Screen UI Controller (WO-SA-BUILD-1B)
// Dark-ocean steel/sea-glass cards matching assets-v2/ui/pick_screen_844x390_mockup.png
// with pinned 48px Back footer (0 clip at 844x390, 699x360, 915x412, 1280x720).

import { SHARK_SPECIES, SHARK_SPECIES_BY_KEY } from "../config/depth-config.js";
import { MODE_LIST, SPECIES_UNLOCK_LEVEL, getMode, getHuntStage } from "../game/modes.js";

const ZONE_LABELS = ["Sunlit Reef", "Open Water", "Twilight Deep", "Abyss"];

export class PickView {
  constructor(root, callbacks = {}) {
    this.root = root;
    this.cb = callbacks;
    this._selectedShark = "white";
    this._selectedMode = "timed";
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

  show({ selectedShark, selectedMode, unlockedSpecies, huntStageId }) {
    this._unlockedSet = new Set(unlockedSpecies || ["white", "tiger", "blacktip"]);
    this._selectedShark = this._unlockedSet.has(selectedShark) ? selectedShark : "white";
    this._selectedMode = selectedMode || "timed";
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
          <svg viewBox="0 0 120 56" class="shark-sil" aria-hidden="true">
            <path d="M12 30 C24 18, 48 14, 72 18 L86 8 L82 20 C96 22, 108 25, 114 28 C108 32, 95 36, 78 36 L68 46 L62 36 C44 38, 26 36, 12 30 Z" fill="var(--body)" stroke="var(--hi)" stroke-width="1.5"/>
            <path d="M22 31 C42 35, 68 35, 98 30 C80 33, 50 33, 22 31 Z" fill="var(--belly)" opacity="0.85"/>
            <path d="M14 29 L4 18 L9 30 L3 40 Z" fill="var(--body)" stroke="var(--hi)" stroke-width="1.2"/>
            <circle cx="98" cy="25" r="2.2" fill="#09131c"/>
          </svg>
          ${unlocked ? "" : `<span class="lock-pill">LVL ${reqLvl}</span>`}
        </div>
        <div class="shark-name">${sp.name}</div>
        <div class="shark-status">${
          selected ? '<span class="pill-sel">SELECTED</span>' : unlocked ? '<span class="pill-open">UNLOCKED</span>' : `<span class="pill-lock">Reach Size ${reqLvl}</span>`
        }</div>
      `;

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
      if (mode.id === "hunt") {
        const stg = getHuntStage(this._huntStageId);
        this._els.modeLabel.textContent = `OCEAN HUNT · STAGE ${stg.id}`;
      } else {
        this._els.modeLabel.textContent = mode.label;
      }
    }
    if (this._els.modeTagline) {
      if (mode.id === "hunt") {
        const stg = getHuntStage(this._huntStageId);
        this._els.modeTagline.textContent = `${stg.name}: ${stg.summary}`;
      } else {
        this._els.modeTagline.textContent = mode.tagline;
      }
    }
  }
}
