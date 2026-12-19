// Shark Attack — Title Screen UI Controller (WO-SA-BUILD-1B)
// Wires assets-v2/ui/title_shark_attack_v2.png over the live 3D front-facing shark stage,
// visible Update button, and exact SlimeTrail Productions credits.

export class TitleView {
  constructor(root, callbacks = {}) {
    this.root = root;
    this.cb = callbacks;
    this._els = {
      playBtn: root.querySelector("#titlePlayBtn"),
      soundBtn: root.querySelector("#titleSoundBtn"),
      creditsBtn: root.querySelector("#titleCreditsBtn"),
      updateBtn: root.querySelector("#updb"),
      installBtn: root.querySelector("#instb"),
      statusMsg: root.querySelector("#titleStatusMsg"),
    };
    this._bind();
  }

  _bind() {
    if (this._els.playBtn) {
      this._els.playBtn.addEventListener("click", () => this.cb.onPlay && this.cb.onPlay());
    }
    if (this._els.soundBtn) {
      this._els.soundBtn.addEventListener("click", () => this.cb.onToggleSound && this.cb.onToggleSound());
    }
    if (this._els.creditsBtn) {
      this._els.creditsBtn.addEventListener("click", () => this.cb.onOpenCredits && this.cb.onOpenCredits());
    }
    if (this._els.updateBtn) {
      this._els.updateBtn.addEventListener("click", () => this.cb.onCheckUpdate && this.cb.onCheckUpdate());
    }
    if (this._els.installBtn) {
      this._els.installBtn.addEventListener("click", () => this.cb.onInstall && this.cb.onInstall());
    }
  }

  show() {
    this.root.classList.remove("hide");
  }

  hide() {
    this.root.classList.add("hide");
  }

  setSoundEnabled(on) {
    if (this._els.soundBtn) {
      this._els.soundBtn.textContent = on ? "Sound: ON" : "Sound: OFF";
      this._els.soundBtn.setAttribute("aria-pressed", String(Boolean(on)));
    }
  }

  setUpdateStatus(text, ready = false) {
    if (this._els.updateBtn) {
      this._els.updateBtn.classList.toggle("ready", Boolean(ready));
      if (ready) {
        this._els.updateBtn.textContent = "Update Ready — Reload";
      } else {
        this._els.updateBtn.textContent = "Update";
      }
    }
    if (this._els.statusMsg && text) {
      this._els.statusMsg.textContent = text;
    }
  }

  setInstallAvailable(available) {
    if (this._els.installBtn) {
      this._els.installBtn.classList.toggle("hide", !available);
    }
  }
}
