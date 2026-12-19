// Shark Attack — Unified 3-Input Manager (WO-SA-BUILD-1B)
// Implements specs/sa-input-hud-spec.md §2:
// - Touch/Pointer per-finger pointerId tracking (steerId vs boostId) + setPointerCapture + pointercancel/lostpointercapture
// - Keyboard (WASD + Arrow Keys, Shift/B boost, Space or held Shift >= 250ms breach, Escape/P pause)
// - Standard Gamepad API (0.15 radial deadzone, D-pad merge, A/RT boost & breach, Start pause)
// - Seamless hot-switching + full state flush on blur/visibilitychange/pause/run-end.

export const BREACH_HOLD_MS = 250;
export const GAMEPAD_DEADZONE = 0.15;
export const TOUCH_STEER_FULL_FRAC = 0.25;
export const TILT_DEADZONE = 0.08; // WO-SA-B64-V1A radial deadzone for #tilt-pad

const KEY_UP = new Set(["KeyW", "ArrowUp"]);
const KEY_DOWN = new Set(["KeyS", "ArrowDown"]);
const KEY_LEFT = new Set(["KeyA", "ArrowLeft"]);
const KEY_RIGHT = new Set(["KeyD", "ArrowRight"]);
const KEY_BOOST = new Set(["ShiftLeft", "ShiftRight", "KeyB"]);
const KEY_BREACH = new Set(["Space"]);
const KEY_PAUSE = new Set(["Escape", "KeyP"]);
const KEY_PREVENT = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

function isMappedKey(code) {
  return (
    KEY_UP.has(code) ||
    KEY_DOWN.has(code) ||
    KEY_LEFT.has(code) ||
    KEY_RIGHT.has(code) ||
    KEY_BOOST.has(code) ||
    KEY_BREACH.has(code) ||
    KEY_PAUSE.has(code)
  );
}

export class InputManager {
  constructor(opts = {}) {
    this._canvas = opts.canvas || null;
    this._boostEl = opts.boostEl || null;
    // Virtual tilt pad (Phone Platform DOM contract: #tilt-pad / #tilt-knob). Optional; no-op if absent.
    const docRef = opts.document || (typeof globalThis !== "undefined" ? globalThis.document : null);
    const byId = (id) => (docRef && typeof docRef.getElementById === "function" ? docRef.getElementById(id) : null);
    this._tiltPad = opts.tiltPadEl || byId("tilt-pad") || null;
    this._tiltKnob = opts.tiltKnobEl || byId("tilt-knob") || null;
    this._win = opts.window || (typeof globalThis !== "undefined" ? globalThis.window : null);
    this._doc = opts.document || (typeof globalThis !== "undefined" ? globalThis.document : null);
    this._now = opts.now || (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
    this._getGamepads =
      opts.getGamepads ||
      (() => {
        if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
          return navigator.getGamepads();
        }
        return [];
      });
    this._getViewportWidth = opts.getViewportWidth || (() => (this._win && this._win.innerWidth) || 844);
    this._isPlayOrPaused = opts.isPlayOrPaused || (() => true);

    this.activeSource = "touch";

    // Touch / pointer state
    this._steerId = null;
    this._steerOriginX = 0;
    this._steerOriginY = 0;
    this._steerX = 0;
    this._steerY = 0;
    this._touchMoveX = 0;
    this._touchMoveY = 0;
    this._touchDrive = 0;

    this._boostId = null;
    this._touchBoostDownAt = null;
    this._touchBreachHeld = false;

    // Virtual tilt pad state (own pointer id, isolated from canvas steer & boost)
    this._tiltId = null;
    this._tiltMoveX = 0;
    this._tiltMoveY = 0; // screen convention: +Y = down (simulation flips to world up)
    this._tiltDrive = 0;

    // Keyboard state
    this._keys = new Set();
    this._shiftDownAt = null;
    this._kbBreachHeld = false;

    // Gamepad state
    this._padIndex = null;
    this._padMoveX = 0;
    this._padMoveY = 0;
    this._padDrive = 0;
    this._padSteerActive = false;
    this._padBoostPrev = false;
    this._padBoostHeld = false;
    this._padBoostDownAt = null;
    this._padBreachHeld = false;
    this._padStartPrev = false;

    // Latched one-frame edges
    this._boostEdge = false;
    this._breachEdge = false;
    this._pauseEdge = false;
    this._prevBreachHeld = false;

    // Resume input guard (200 ms per sa-input-hud-spec.md §2.7)
    this._ignoreUntilMs = 0;

    // Bound listeners for clean detach
    this._handlers = {};
    this._attached = false;
    if (opts.autoAttach !== false) {
      this.attach();
    }
  }

  attach() {
    if (this._attached) return;
    this._attached = true;

    this._handlers.onCanvasDown = (e) => this.handleCanvasPointerDown(e);
    this._handlers.onCanvasMove = (e) => this.handleCanvasPointerMove(e);
    this._handlers.onCanvasUp = (e) => this.handleCanvasPointerEnd(e);
    this._handlers.onBoostDown = (e) => this.handleBoostPointerDown(e);
    this._handlers.onBoostUp = (e) => this.handleBoostPointerEnd(e);
    this._handlers.onKeyDown = (e) => this.handleKeyDown(e);
    this._handlers.onKeyUp = (e) => this.handleKeyUp(e);
    this._handlers.onBlur = () => this.flush();
    this._handlers.onVisibility = () => {
      if (this._doc && this._doc.hidden) this.flush();
    };
    this._handlers.onGamepadDisconnected = (e) => this.handleGamepadDisconnected(e);
    this._handlers.onTiltDown = (e) => this.handleTiltPointerDown(e);
    this._handlers.onTiltMove = (e) => this.handleTiltPointerMove(e);
    this._handlers.onTiltUp = (e) => this.handleTiltPointerEnd(e);
    // Window-level pointerup/pointercancel fallback so an off-element release on S24 never leaves steering stuck
    this._handlers.onWinPointerEnd = (e) => {
      if (!e || e.pointerId === undefined || e.pointerId === null) return;
      if (this._tiltId !== null && e.pointerId === this._tiltId) this._clearTilt();
      if (this._steerId !== null && e.pointerId === this._steerId) this._clearTouchSteer();
      if (this._boostId !== null && e.pointerId === this._boostId) this._clearTouchBoost();
    };

    if (this._canvas && this._canvas.addEventListener) {
      this._canvas.addEventListener("pointerdown", this._handlers.onCanvasDown);
      this._canvas.addEventListener("pointermove", this._handlers.onCanvasMove);
      this._canvas.addEventListener("pointerup", this._handlers.onCanvasUp);
      this._canvas.addEventListener("pointercancel", this._handlers.onCanvasUp);
      this._canvas.addEventListener("lostpointercapture", this._handlers.onCanvasUp);
    }

    if (this._boostEl && this._boostEl.addEventListener) {
      this._boostEl.addEventListener("pointerdown", this._handlers.onBoostDown);
      this._boostEl.addEventListener("pointerup", this._handlers.onBoostUp);
      this._boostEl.addEventListener("pointercancel", this._handlers.onBoostUp);
      this._boostEl.addEventListener("lostpointercapture", this._handlers.onBoostUp);
    }

    if (this._tiltPad && this._tiltPad.addEventListener) {
      this._tiltPad.addEventListener("pointerdown", this._handlers.onTiltDown);
      this._tiltPad.addEventListener("pointermove", this._handlers.onTiltMove);
      this._tiltPad.addEventListener("pointerup", this._handlers.onTiltUp);
      this._tiltPad.addEventListener("pointercancel", this._handlers.onTiltUp);
      this._tiltPad.addEventListener("lostpointercapture", this._handlers.onTiltUp);
    }
    this._resetTiltKnob();

    if (this._win && this._win.addEventListener) {
      this._win.addEventListener("keydown", this._handlers.onKeyDown);
      this._win.addEventListener("keyup", this._handlers.onKeyUp);
      this._win.addEventListener("blur", this._handlers.onBlur);
      this._win.addEventListener("pointerup", this._handlers.onWinPointerEnd);
      this._win.addEventListener("pointercancel", this._handlers.onWinPointerEnd);
      this._win.addEventListener("gamepaddisconnected", this._handlers.onGamepadDisconnected);
    }

    if (this._doc && this._doc.addEventListener) {
      this._doc.addEventListener("visibilitychange", this._handlers.onVisibility);
    }
  }

  detach() {
    if (!this._attached) return;
    this._attached = false;

    if (this._canvas && this._canvas.removeEventListener) {
      this._canvas.removeEventListener("pointerdown", this._handlers.onCanvasDown);
      this._canvas.removeEventListener("pointermove", this._handlers.onCanvasMove);
      this._canvas.removeEventListener("pointerup", this._handlers.onCanvasUp);
      this._canvas.removeEventListener("pointercancel", this._handlers.onCanvasUp);
      this._canvas.removeEventListener("lostpointercapture", this._handlers.onCanvasUp);
    }

    if (this._boostEl && this._boostEl.removeEventListener) {
      this._boostEl.removeEventListener("pointerdown", this._handlers.onBoostDown);
      this._boostEl.removeEventListener("pointerup", this._handlers.onBoostUp);
      this._boostEl.removeEventListener("pointercancel", this._handlers.onBoostUp);
      this._boostEl.removeEventListener("lostpointercapture", this._handlers.onBoostUp);
    }

    if (this._tiltPad && this._tiltPad.removeEventListener) {
      this._tiltPad.removeEventListener("pointerdown", this._handlers.onTiltDown);
      this._tiltPad.removeEventListener("pointermove", this._handlers.onTiltMove);
      this._tiltPad.removeEventListener("pointerup", this._handlers.onTiltUp);
      this._tiltPad.removeEventListener("pointercancel", this._handlers.onTiltUp);
      this._tiltPad.removeEventListener("lostpointercapture", this._handlers.onTiltUp);
    }

    if (this._win && this._win.removeEventListener) {
      this._win.removeEventListener("keydown", this._handlers.onKeyDown);
      this._win.removeEventListener("keyup", this._handlers.onKeyUp);
      this._win.removeEventListener("blur", this._handlers.onBlur);
      this._win.removeEventListener("pointerup", this._handlers.onWinPointerEnd);
      this._win.removeEventListener("pointercancel", this._handlers.onWinPointerEnd);
      this._win.removeEventListener("gamepaddisconnected", this._handlers.onGamepadDisconnected);
    }

    if (this._doc && this._doc.removeEventListener) {
      this._doc.removeEventListener("visibilitychange", this._handlers.onVisibility);
    }
    this.flush();
  }

  setResumeGuard(durationMs = 200) {
    this._ignoreUntilMs = this._now() + Math.max(0, durationMs);
    this.flush();
  }

  rebaseTouchOrigin() {
    if (this._steerId !== null) {
      this._steerOriginX = this._steerX;
      this._steerOriginY = this._steerY;
      this._touchMoveX = 0;
      this._touchMoveY = 0;
      this._touchDrive = 0;
    }
  }

  _switchSource(nextSource) {
    if (this.activeSource === nextSource) return;
    const prev = this.activeSource;
    this.activeSource = nextSource;

    // Release previous source's held steer/breach state so nothing sticks.
    // WO-SA-B64-V2D-2: never drop a physically held #boost pointer or #tilt-pad finger here;
    // those are released only by their own pointerup/pointercancel/lostpointercapture,
    // the window fallback, or flush().
    if (prev === "touch") {
      this._clearTouchSteer();
    } else if (prev === "keyboard") {
      this._keys.clear();
      this._shiftDownAt = null;
      this._kbBreachHeld = false;
    } else if (prev === "gamepad") {
      this._padMoveX = 0;
      this._padMoveY = 0;
      this._padDrive = 0;
      this._padSteerActive = false;
      this._padBoostDownAt = null;
      this._padBreachHeld = false;
    }
  }

  _clearTouchSteer() {
    this._steerId = null;
    this._touchMoveX = 0;
    this._touchMoveY = 0;
    this._touchDrive = 0;
  }

  _clearTouchBoost() {
    this._boostId = null;
    this._touchBoostDownAt = null;
    this._touchBreachHeld = false;
  }

  flush() {
    this._clearTouchSteer();
    this._clearTouchBoost();
    this._keys.clear();
    this._shiftDownAt = null;
    this._kbBreachHeld = false;
    this._padMoveX = 0;
    this._padMoveY = 0;
    this._padDrive = 0;
    this._padSteerActive = false;
    this._padBoostDownAt = null;
    this._padBreachHeld = false;
    this._padBoostPrev = false;
    this._padBoostHeld = false;
    this._padStartPrev = false;
    this._boostEdge = false;
    this._breachEdge = false;
    this._pauseEdge = false;
    this._prevBreachHeld = false;
    this._clearTilt();
  }

  // ---- Virtual tilt pad (#tilt-pad / #tilt-knob) ----

  _resetTiltKnob() {
    if (this._tiltKnob && this._tiltKnob.style) {
      this._tiltKnob.style.transform = "translate3d(0px, 0px, 0)";
    }
  }

  _clearTilt() {
    this._tiltId = null;
    this._tiltMoveX = 0;
    this._tiltMoveY = 0;
    this._tiltDrive = 0;
    this._resetTiltKnob();
  }

  _applyTiltFromPointer(e) {
    const pad = this._tiltPad;
    if (!pad || typeof pad.getBoundingClientRect !== "function") return;
    const rect = pad.getBoundingClientRect();
    const w = rect.width || pad.offsetWidth || 112;
    const h = rect.height || pad.offsetHeight || 112;
    const cx = rect.left + w / 2;
    const cy = rect.top + h / 2;
    const knob = this._tiltKnob;
    const knobW = knob ? knob.offsetWidth || 46 : 46;
    const radius = Math.max(12, Math.min(w, h) / 2 - knobW / 2);
    let dx = (Number(e.clientX) || 0) - cx;
    let dy = (Number(e.clientY) || 0) - cy;
    const dist = Math.hypot(dx, dy);
    let nx = dx / radius;
    let ny = dy / radius;
    const mag = Math.hypot(nx, ny);
    if (mag > 1) {
      nx /= mag;
      ny /= mag;
    }
    if (knob && knob.style) {
      const kx = nx * radius;
      const ky = ny * radius;
      knob.style.transform = `translate3d(${kx.toFixed(2)}px, ${ky.toFixed(2)}px, 0)`;
    }
    const m = Math.min(1, mag);
    if (m <= TILT_DEADZONE || dist === 0) {
      this._tiltMoveX = 0;
      this._tiltMoveY = 0;
      this._tiltDrive = 0;
      return;
    }
    const scaled = (m - TILT_DEADZONE) / (1 - TILT_DEADZONE);
    this._tiltMoveX = (nx / Math.max(m, 1e-6)) * scaled;
    this._tiltMoveY = (ny / Math.max(m, 1e-6)) * scaled;
    this._tiltDrive = scaled;
  }

  handleTiltPointerDown(e) {
    if (!e || e.pointerId === undefined || e.pointerId === null) return;
    if (this._tiltId !== null) return; // second finger on the pad is ignored
    if (typeof e.stopPropagation === "function") e.stopPropagation();
    if (typeof e.preventDefault === "function") e.preventDefault();
    this._tiltId = e.pointerId;
    this.activeSource = "touch";
    if (this._tiltPad && typeof this._tiltPad.setPointerCapture === "function") {
      try {
        this._tiltPad.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic or detached pointer
      }
    }
    this._applyTiltFromPointer(e);
  }

  handleTiltPointerMove(e) {
    if (this._tiltId === null || !e || e.pointerId !== this._tiltId) return;
    this._applyTiltFromPointer(e);
  }

  handleTiltPointerEnd(e) {
    if (this._tiltId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this._tiltId) return;
    this._clearTilt();
  }

  // ---- Touch / Pointer handlers ----

  handleCanvasPointerDown(e) {
    if (e.pointerId === undefined || e.pointerId === null) return;
    // Second finger on canvas never steals or resets the active drag
    if (this._steerId !== null) return;
    if (this._boostId !== null && e.pointerId === this._boostId) return;
    if (this._tiltId !== null && e.pointerId === this._tiltId) return;

    this._switchSource("touch");
    this._steerId = e.pointerId;
    this._steerOriginX = e.clientX;
    this._steerOriginY = e.clientY;
    this._steerX = e.clientX;
    this._steerY = e.clientY;
    this._touchMoveX = 0;
    this._touchMoveY = 0;
    this._touchDrive = 0;

    if (this._canvas && typeof this._canvas.setPointerCapture === "function") {
      try {
        this._canvas.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic or detached pointer
      }
    }
  }

  handleCanvasPointerMove(e) {
    if (this._steerId === null || e.pointerId !== this._steerId) return;
    this._steerX = e.clientX;
    this._steerY = e.clientY;
    const dx = this._steerX - this._steerOriginX;
    const dy = this._steerY - this._steerOriginY;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      this._touchMoveX = dx / dist;
      this._touchMoveY = dy / dist;
      const fullDist = Math.max(40, this._getViewportWidth() * TOUCH_STEER_FULL_FRAC);
      this._touchDrive = Math.min(1, dist / fullDist);
    } else {
      this._touchMoveX = 0;
      this._touchMoveY = 0;
      this._touchDrive = 0;
    }
  }

  handleCanvasPointerEnd(e) {
    if (this._steerId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this._steerId) return;
    this._clearTouchSteer();
  }

  handleBoostPointerDown(e) {
    if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    const pid = e && e.pointerId != null ? e.pointerId : -1;
    if (this._boostId !== null) return;

    this._switchSource("touch");
    this._boostId = pid;
    this._touchBoostDownAt = this._now();
    this._touchBreachHeld = false;
    this._boostEdge = true;

    if (this._boostEl && typeof this._boostEl.setPointerCapture === "function" && pid >= 0) {
      try {
        this._boostEl.setPointerCapture(pid);
      } catch {
        // Synthetic pointer
      }
    }
  }

  handleBoostPointerEnd(e) {
    if (this._boostId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this._boostId) return;
    this._clearTouchBoost();
  }

  // ---- Keyboard handlers ----

  handleKeyDown(e) {
    const code = e.code;
    if (!isMappedKey(code)) return;

    if (KEY_PREVENT.has(code) && this._isPlayOrPaused() && typeof e.preventDefault === "function") {
      e.preventDefault();
    }

    if (e.repeat) return;

    this._switchSource("keyboard");

    if (KEY_PAUSE.has(code)) {
      this._pauseEdge = true;
      return;
    }

    this._keys.add(code);

    if (KEY_BOOST.has(code)) {
      this._boostEdge = true;
      if (code === "ShiftLeft" || code === "ShiftRight") {
        this._shiftDownAt = this._now();
      }
    } else if (KEY_BREACH.has(code)) {
      this._boostEdge = true;
      this._kbBreachHeld = true;
    }
  }

  handleKeyUp(e) {
    const code = e.code;
    // Always remove key on keyup even when paused or outside play
    this._keys.delete(code);
    if (code === "ShiftLeft" || code === "ShiftRight") {
      if (!this._keys.has("ShiftLeft") && !this._keys.has("ShiftRight")) {
        this._shiftDownAt = null;
        if (!this._keys.has("Space")) {
          this._kbBreachHeld = false;
        }
      }
    }
    if (code === "Space") {
      if (this._shiftDownAt === null || this._now() - this._shiftDownAt < BREACH_HOLD_MS) {
        this._kbBreachHeld = false;
      }
    }
  }

  // ---- Gamepad handlers ----

  handleGamepadDisconnected(e) {
    const pad = e && e.gamepad;
    if (pad && this._padIndex === pad.index) {
      this._padIndex = null;
      this._padMoveX = 0;
      this._padMoveY = 0;
      this._padDrive = 0;
      this._padSteerActive = false;
      this._padBoostDownAt = null;
      this._padBreachHeld = false;
      this._padBoostPrev = false;
      this._padBoostHeld = false;
      this._padStartPrev = false;
      if (this.activeSource === "gamepad") {
        this.activeSource = "keyboard";
      }
    }
  }

  _pollGamepad(nowMs) {
    const pads = this._getGamepads();
    if (!pads || !pads.length) {
      this._padBoostHeld = false;
      return;
    }

    let pad = null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected !== false && (p.mapping === "standard" || p.mapping === "")) {
        pad = p;
        break;
      }
    }
    if (!pad) {
      this._padBoostHeld = false;
      return;
    }

    // Left stick with 0.15 radial deadzone
    const ax = (pad.axes && pad.axes[0]) || 0;
    const ay = (pad.axes && pad.axes[1]) || 0;
    const mag = Math.hypot(ax, ay);
    let sx = 0;
    let sy = 0;
    let sDrive = 0;
    if (mag >= GAMEPAD_DEADZONE) {
      const scaled = (Math.min(mag, 1) - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE);
      sx = (ax / mag) * scaled;
      sy = (ay / mag) * scaled;
      sDrive = scaled;
    }

    // D-pad buttons 12 (up), 13 (down), 14 (left), 15 (right)
    const btns = pad.buttons || [];
    const btnOn = (idx) => Boolean(btns[idx] && (btns[idx].pressed || btns[idx].value > 0.5));
    const dx = (btnOn(15) ? 1 : 0) - (btnOn(14) ? 1 : 0);
    const dy = (btnOn(13) ? 1 : 0) - (btnOn(12) ? 1 : 0);
    const dMag = Math.hypot(dx, dy);

    let mx = sx;
    let my = sy;
    let drive = sDrive;
    if (dMag > sDrive) {
      mx = dx / dMag;
      my = dy / dMag;
      drive = 1;
    }

    const boostNow = Boolean(
      (btns[0] && (btns[0].pressed || btns[0].value > 0.5)) ||
      (btns[7] && (btns[7].pressed || btns[7].value > 0.25))
    );
    const startNow = Boolean(btns[9] && (btns[9].pressed || btns[9].value > 0.5));
    // Physical pad boost state, independent of activeSource (WO-SA-B64-V2D-2 hold-to-boost)
    this._padBoostHeld = boostNow;

    const hasNewPadActivity = drive > 0 || (boostNow && !this._padBoostPrev) || (startNow && !this._padStartPrev);
    if (hasNewPadActivity) {
      this._padIndex = pad.index != null ? pad.index : 0;
      this._switchSource("gamepad");
    }

    if (this.activeSource === "gamepad") {
      this._padMoveX = drive > 0 ? mx / (Math.hypot(mx, my) || 1) : 0;
      this._padMoveY = drive > 0 ? my / (Math.hypot(mx, my) || 1) : 0;
      this._padDrive = drive;
      this._padSteerActive = drive > 0;

      if (boostNow && !this._padBoostPrev) {
        this._boostEdge = true;
        this._padBoostDownAt = nowMs;
      }
      if (!boostNow) {
        this._padBoostDownAt = null;
        this._padBreachHeld = false;
      } else if (this._padBoostDownAt !== null && nowMs - this._padBoostDownAt >= BREACH_HOLD_MS) {
        this._padBreachHeld = true;
      }
    }

    if (startNow && !this._padStartPrev) {
      this._pauseEdge = true;
    }

    this._padBoostPrev = boostNow;
    this._padStartPrev = startNow;
  }

  // ---- Per-frame snapshot & edge consumption ----

  update(nowMs = this._now()) {
    this._pollGamepad(nowMs);

    // Hold timers for breach arming (>= 250 ms)
    if (this.activeSource === "touch" && this._touchBoostDownAt !== null) {
      if (nowMs - this._touchBoostDownAt >= BREACH_HOLD_MS) {
        this._touchBreachHeld = true;
      }
    }
    if (this.activeSource === "keyboard" && this._shiftDownAt !== null) {
      if (nowMs - this._shiftDownAt >= BREACH_HOLD_MS) {
        this._kbBreachHeld = true;
      }
    }

    const guarded = nowMs < this._ignoreUntilMs;
    if (guarded) {
      return {
        moveX: 0,
        moveY: 0,
        drive: 0,
        steerActive: false,
        boostEdge: false,
        boostHeld: false,
        breachHeld: false,
        breachEdge: false,
        pauseEdge: this._pauseEdge,
        activeSource: this.activeSource,
      };
    }

    let moveX = 0;
    let moveY = 0;
    let drive = 0;
    let steerActive = false;
    let breachHeld = false;

    if (this._tiltId !== null) {
      // Virtual tilt pad takes priority while a finger holds it
      moveX = this._tiltMoveX;
      moveY = this._tiltMoveY;
      drive = this._tiltDrive;
      steerActive = drive > 0;
      breachHeld = this._touchBreachHeld;
    } else if (this.activeSource === "touch") {
      moveX = this._touchMoveX;
      moveY = this._touchMoveY;
      drive = this._touchDrive;
      steerActive = this._steerId !== null && drive > 0;
      breachHeld = this._touchBreachHeld;
    } else if (this.activeSource === "keyboard") {
      const kx =
        (this._keys.has("KeyD") || this._keys.has("ArrowRight") ? 1 : 0) -
        (this._keys.has("KeyA") || this._keys.has("ArrowLeft") ? 1 : 0);
      const ky =
        (this._keys.has("KeyS") || this._keys.has("ArrowDown") ? 1 : 0) -
        (this._keys.has("KeyW") || this._keys.has("ArrowUp") ? 1 : 0);
      const km = Math.hypot(kx, ky);
      if (km > 0) {
        moveX = kx / km;
        moveY = ky / km;
        drive = 1;
        steerActive = true;
      }
      breachHeld = this._kbBreachHeld || this._keys.has("Space");
    } else if (this.activeSource === "gamepad") {
      moveX = this._padMoveX;
      moveY = this._padMoveY;
      drive = this._padDrive;
      steerActive = this._padSteerActive;
      breachHeld = this._padBreachHeld;
    }

    if (breachHeld && !this._prevBreachHeld) {
      this._breachEdge = true;
    }
    this._prevBreachHeld = breachHeld;

    return {
      moveX,
      moveY,
      drive,
      steerActive,
      boostEdge: this._boostEdge,
      boostHeld: Boolean(
        this._boostId !== null ||
          this._keys.has("ShiftLeft") ||
          this._keys.has("ShiftRight") ||
          this._keys.has("KeyB") ||
          this._padBoostHeld
      ),
      breachHeld,
      breachEdge: this._breachEdge,
      pauseEdge: this._pauseEdge,
      activeSource: this.activeSource,
    };
  }

  consume() {
    this._boostEdge = false;
    this._breachEdge = false;
    this._pauseEdge = false;
  }
}
