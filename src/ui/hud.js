// Shark Attack — In-Run Minimal HUD Controller (Build 64 · Version 1, WO-SA-B64-V1B)
// Top-left SCORE pill + circular Pause, top-center single slim SIZE bar + thin HP strip,
// no timer, no L17 gate marker, no top BOOST meter, depth rail removed.
// Bottom-center stage pill stays hidden; TANKER BREACH bar shows only at Tanker Size (>= 300 m).
// Brief compact toast only on a real level-up or tanker-ready milestone.
// Every DOM lookup is null-guarded, so removed/hidden elements can never throw.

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
    // Stage objective pill is never shown during normal play in Version 1.
    if (this._els.huntStrip) this._els.huntStrip.classList.add("hide");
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

    // Single slim SIZE bar (e.g. "SIZE 1 · 1.0 m")
    const size = Number(hud.hudSize) || 1;
    const len = Number(hud.lengthM);
    if (e.lvlLabel) e.lvlLabel.textContent = `SIZE ${size}`;
    if (e.sizeMeta && Number.isFinite(len)) {
      e.sizeMeta.textContent = `${len.toFixed(len >= 100 ? 0 : 1)} m`;
    }

    // Level-up toast (only when SIZE actually increases during this run)
    if (this._lastSize != null && size > this._lastSize) {
      this._showToast(`SIZE ${size}`);
    }
    this._lastSize = size;

    // TANKER BREACH bar: hidden until Tanker Size (>= 300 m); never shows the LOCKED progress state.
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

    // Stage objective pill stays hidden during normal play.
    if (e.huntStrip) e.huntStrip.classList.add("hide");

    // Predator warning badge (small, top-right; only while a predator is near)
    if (e.warnBadge) {
      e.warnBadge.classList.toggle("hide", !hud.predatorWarning);
    }

    // Breach hold cue
    const breachHeld = Boolean(inputSnap && inputSnap.breachHeld);
    if (e.breachCue) {
      e.breachCue.classList.toggle("hide", !breachHeld);
    }

    // Boost / Breach button state (the button's ring shows boost charge)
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
