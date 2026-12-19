// Shark Attack — In-Run Dark-Ocean HUD Controller (WO-SA-BUILD-1B)
// Implements colorblind-safe 3-layer depth indicator, Level-17 predator gate marker,
// TANKER BREACH meter gated strictly on Tanker Size (>= 300 m, NOT Level 17!),
// and 48x48px top-left Pause button.

export class HudView {
  constructor(root, callbacks = {}) {
    this.root = root;
    this.cb = callbacks;
    this._els = {
      pauseBtn: root.querySelector("#pauseBtn"),
      scoreVal: root.querySelector("#hudScoreVal"),
      timerBox: root.querySelector("#hudTimerBox"),
      timerLabel: root.querySelector("#hudTimerLabel"),
      timerVal: root.querySelector("#hudTimerVal"),
      hpFill: root.querySelector("#hudHpFill"),
      boostFill: root.querySelector("#hudBoostFill"),
      lvlLabel: root.querySelector("#hudLvlLabel"),
      sizeMeta: root.querySelector("#hudSizeMeta"),
      growthFill: root.querySelector("#hudGrowthFill"),
      gateMarker: root.querySelector("#hudL17Marker"),
      depthL1: root.querySelector("#depthL1"),
      depthL2: root.querySelector("#depthL2"),
      depthL3: root.querySelector("#depthL3"),
      depthCallout: root.querySelector("#depthCallout"),
      depthCalloutTitle: root.querySelector("#depthCalloutTitle"),
      depthCalloutSub: root.querySelector("#depthCalloutSub"),
      tankerBox: root.querySelector("#hudTankerBox"),
      tankerStatus: root.querySelector("#hudTankerStatus"),
      tankerFill: root.querySelector("#hudTankerFill"),
      huntStrip: root.querySelector("#hudHuntStrip"),
      breachCue: root.querySelector("#hudBreachCue"),
      warnBadge: root.querySelector("#hudWarnBadge"),
      boostBtn: document.querySelector("#boost"),
      boostText: document.querySelector("#boost span"),
    };

    if (this._els.pauseBtn) {
      this._els.pauseBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.cb.onPause && this.cb.onPause();
      });
    }
  }

  show() {
    this.root.classList.remove("hide");
    if (this._els.boostBtn) this._els.boostBtn.classList.remove("hide");
  }

  hide() {
    this.root.classList.add("hide");
    if (this._els.boostBtn) this._els.boostBtn.classList.add("hide");
  }

  render(hud, inputSnap = null) {
    if (!hud) return;

    if (this._els.scoreVal) {
      this._els.scoreVal.textContent = Number(hud.score || 0).toLocaleString();
    }

    if (this._els.timerVal && this._els.timerLabel) {
      if (hud.modeId === "timed" && hud.timeLeftS != null) {
        this._els.timerLabel.textContent = "TIME";
        const sec = Math.ceil(hud.timeLeftS);
        this._els.timerVal.textContent = `${sec}s`;
        this._els.timerBox && this._els.timerBox.classList.toggle("urgent", sec <= 10);
      } else {
        this._els.timerLabel.textContent = hud.modeId === "hunt" ? "STAGE" : "TIME";
        const m = Math.floor((hud.timeS || 0) / 60);
        const s = Math.floor((hud.timeS || 0) % 60);
        this._els.timerVal.textContent = `${m}:${String(s).padStart(2, "0")}`;
        this._els.timerBox && this._els.timerBox.classList.remove("urgent");
      }
    }

    if (this._els.hpFill) {
      this._els.hpFill.style.width = `${Math.round((hud.hpFrac ?? 1) * 100)}%`;
    }
    if (this._els.boostFill) {
      this._els.boostFill.style.width = `${Math.round((hud.boostFrac ?? 1) * 100)}%`;
    }

    // Growth / Size bar + Level-17 predator gate marker
    if (this._els.lvlLabel) {
      this._els.lvlLabel.textContent = `SIZE ${hud.hudSize}`;
    }
    if (this._els.sizeMeta) {
      this._els.sizeMeta.textContent = `${hud.lengthM.toFixed(hud.lengthM >= 100 ? 0 : 1)} m`;
    }
    if (this._els.growthFill) {
      this._els.growthFill.style.width = `${Math.round((hud.growthFrac || 0) * 100)}%`;
    }
    if (this._els.gateMarker) {
      this._els.gateMarker.classList.toggle("crossed", Boolean(hud.level17GateReached));
    }

    // Colorblind-safe 3-layer depth indicator (shape + pattern + text label)
    const layer = hud.layer || 1;
    if (this._els.depthL1) this._els.depthL1.classList.toggle("active", layer === 1);
    if (this._els.depthL2) this._els.depthL2.classList.toggle("active", layer === 2);
    if (this._els.depthL3) this._els.depthL3.classList.toggle("active", layer === 3);

    if (this._els.depthCallout && this._els.depthCalloutTitle && this._els.depthCalloutSub) {
      this._els.depthCallout.dataset.layer = String(layer);
      if (layer === 1) {
        this._els.depthCalloutTitle.textContent = "L1 · SHALLOWS";
        this._els.depthCalloutSub.textContent = "SAFE · 0 PREDATORS";
      } else if (layer === 2) {
        this._els.depthCalloutTitle.textContent = "L2 · MID-WATER";
        this._els.depthCalloutSub.textContent = hud.level17GateReached ? "ACTIVE HUNTERS" : "LIGHT RISK";
      } else {
        this._els.depthCalloutTitle.textContent = "L3+ · APEX DEEP";
        this._els.depthCalloutSub.textContent = "HIGH DANGER";
      }
    }

    // TANKER BREACH meter — STRICTLY gated on Tanker Size (>= 300 m), NOT Level 17!
    if (this._els.tankerBox && this._els.tankerStatus && this._els.tankerFill) {
      const unlocked = Boolean(hud.tankerSizeReached);
      this._els.tankerBox.classList.toggle("locked", !unlocked);
      this._els.tankerBox.classList.toggle("ready", Boolean(hud.canTankerBreach));
      if (!unlocked) {
        const pct = Math.min(100, Math.round((hud.lengthM / (hud.tankerSizeReqM || 300)) * 100));
        this._els.tankerStatus.textContent = `LOCKED · ${Math.floor(hud.lengthM)} / 300m`;
        this._els.tankerFill.style.width = `${pct}%`;
      } else {
        const chargePct = Math.min(100, Math.round((hud.breachCharge || 0) * 100));
        this._els.tankerStatus.textContent = hud.canTankerBreach ? "FULL BREACH READY" : `ARMING ${chargePct}%`;
        this._els.tankerFill.style.width = `${chargePct}%`;
      }
    }

    // Ocean Hunt objective strip
    if (this._els.huntStrip) {
      if (hud.huntStage && hud.huntStage.checks) {
        this._els.huntStrip.classList.remove("hide");
        const parts = hud.huntStage.checks.map(
          (c) => `<span class="${c.done ? "done" : ""}">${c.done ? "✓" : "○"} ${c.label} (${c.current}/${c.target})</span>`
        );
        this._els.huntStrip.innerHTML = `<strong>STAGE ${hud.huntStage.stage.id}:</strong> ${parts.join(" · ")}`;
      } else {
        this._els.huntStrip.classList.add("hide");
      }
    }

    // Predator warning badge
    if (this._els.warnBadge) {
      this._els.warnBadge.classList.toggle("hide", !hud.predatorWarning);
    }

    // Breach hold cue (lower-edge strip per sa-input-hud-spec.md §2.6)
    const breachHeld = Boolean(inputSnap && inputSnap.breachHeld);
    if (this._els.breachCue) {
      this._els.breachCue.classList.toggle("hide", !breachHeld);
    }

    // Boost / Breach button state
    if (this._els.boostBtn) {
      const pct = Math.round((hud.boostFrac ?? 1) * 100);
      this._els.boostBtn.style.setProperty("--p", `${pct}%`);
      this._els.boostBtn.classList.toggle("on", Boolean(hud.boostActive));
      this._els.boostBtn.classList.toggle("breach", breachHeld);
      this._els.boostBtn.classList.toggle("cd", !hud.boostReady && !hud.boostActive);
      if (this._els.boostText) {
        this._els.boostText.textContent = breachHeld ? "BREACH" : "BOOST";
      }
    }
  }
}
