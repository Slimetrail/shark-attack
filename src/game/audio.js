export class AudioSynth {
constructor(enabled = true) {
this._enabled = Boolean(enabled);
this._ctx = null;
this._noiseBuffer = null;
this._sfxBus = null;
this._music = {};
this._scene = "title";
this._musicReady = false;
this._musicPaused = false;
this._pendingMusic = new Map();
}
get enabled() {
return this._enabled;
}
_away() {
return Boolean(document.hidden || (window.__audioBgPause && window.__audioBgPause.isAway()));
}
setEnabled(on) {
this._enabled = Boolean(on);
if (this._sfxBus && this._ctx) {
this._sfxBus.gain.setValueAtTime(this._enabled ? 1 : 0, this._ctx.currentTime);
}
if (this._enabled) this.unlock();
else this.syncMusic();
}
unlock() {
if (!this._enabled || this._away()) return;
try {
const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
if (!Ctx) return;
if (this._ctx && this._ctx.state === "closed") {
this._ctx = null;
this._sfxBus = null;
this._noiseBuffer = null;
}
if (!this._ctx) {
this._ctx = new Ctx();
this._sfxBus = this._ctx.createGain();
this._sfxBus.gain.value = this._enabled ? 1 : 0;
this._sfxBus.connect(this._ctx.destination);
const ctx = this._ctx;
ctx.addEventListener("statechange", () => {
if (ctx === this._ctx && ctx.state === "running") this.syncMusic();
});
}
if (this._ctx.state !== "running") {
const resumed = this._ctx.resume();
if (resumed && resumed.then) resumed.then(() => this.syncMusic()).catch(() => {});
}
} catch {
}
this.syncMusic();
}
_ready() {
if (!this._enabled || this._away()) return null;
if (!this._ctx || this._ctx.state === "closed") this.unlock();
if (!this._ctx) return null;
if (this._ctx.state !== "running") {
this.unlock();
return null;
}
return this._ctx;
}
startMusic() {
this._musicReady = true;
this.unlock();
this.syncMusic();
}
setMusicScene(scene) {
const next = scene === "play" ? "game" : "title";
if (next !== this._scene) {
const old = this._music[this._scene];
if (old) {
try { old.pause(); old.currentTime = 0; } catch {}
}
this._scene = next;
}
this._musicPaused = false;
this.syncMusic();
}
setMusicPaused(paused) {
paused = Boolean(paused);
if (this._musicPaused === paused) return;
this._musicPaused = paused;
this.syncMusic();
}
_musicWanted(key) {
return this._musicReady && this._enabled && !this._musicPaused && !this._away() && key === this._scene;
}
syncMusic() {
for (const key of Object.keys(this._music)) {
if (!this._musicWanted(key)) {
const m = this._music[key];
if (!m.paused) m.pause();
}
}
const key = this._scene;
if (!this._musicWanted(key)) return;
let m = this._music[key];
if (!m) {
try {
const url = new URL(key === "game" ? "../../audio/play-swim-piano.ogg" : "../../audio/intro-scary.ogg", import.meta.url);
m = new Audio(url.href);
m.dataset.sharkMusic = "1";
m.preload = "auto";
m.loop = true;
this._music[key] = m;
} catch {
return;
}
}
m.muted = false;
m.volume = key === "game" ? 0.32 : 0.5;
if (!m.paused) return;
if (this._pendingMusic.has(key)) {
this._pendingMusic.get(key).again = true;
return;
}
const pending = { again: false };
this._pendingMusic.set(key, pending);
const settle = (failed) => {
this._pendingMusic.delete(key);
if (!this._musicWanted(key)) {
if (!m.paused) m.pause();
} else if (failed && (pending.again || this._retryMusic)) {
this._retryMusic = false;
this.syncMusic();
}
};
try {
const result = m.play();
if (result && result.then) result.then(() => settle(false), () => settle(true));
else settle(false);
} catch {
settle(false);
}
}
background() {
for (const m of Object.values(this._music)) {
if (!m.paused) m.pause();
}
}
foreground() {
if (this._away() || !this._musicReady) return;
this._retryMusic = true;
this.unlock();
this.syncMusic();
}
_getNoiseBuffer(ctx) {
if (this._noiseBuffer && this._noiseBuffer.sampleRate === ctx.sampleRate) {
return this._noiseBuffer;
}
const len = Math.floor(ctx.sampleRate * 0.45);
const buf = ctx.createBuffer(1, len, ctx.sampleRate);
const data = buf.getChannelData(0);
for (let i = 0; i < len; i++) {
data[i] = Math.random() * 2 - 1;
}
this._noiseBuffer = buf;
return buf;
}
chomp(big = false) {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "triangle";
osc.frequency.setValueAtTime(big ? 210 : 320, t);
osc.frequency.exponentialRampToValueAtTime(big ? 58 : 95, t + (big ? 0.13 : 0.085));
gain.gain.setValueAtTime(0.001, t);
gain.gain.linearRampToValueAtTime(big ? 0.24 : 0.16, t + 0.01);
gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.15 : 0.1));
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(t);
osc.stop(t + (big ? 0.16 : 0.11));
}
boost() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const src = ctx.createBufferSource();
src.buffer = this._getNoiseBuffer(ctx);
const filter = ctx.createBiquadFilter();
filter.type = "bandpass";
filter.frequency.setValueAtTime(280, t);
filter.frequency.exponentialRampToValueAtTime(1100, t + 0.22);
filter.Q.value = 1.6;
const gain = ctx.createGain();
gain.gain.setValueAtTime(0.001, t);
gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
src.connect(filter);
filter.connect(gain);
gain.connect(this._sfxBus);
src.start(t);
src.stop(t + 0.28);
}
splash(intensity = 0.6) {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const dur = 0.18 + Math.min(1, intensity) * 0.22;
const src = ctx.createBufferSource();
src.buffer = this._getNoiseBuffer(ctx);
const filter = ctx.createBiquadFilter();
filter.type = "lowpass";
filter.frequency.setValueAtTime(1400 + intensity * 1200, t);
filter.frequency.exponentialRampToValueAtTime(220, t + dur);
const gain = ctx.createGain();
gain.gain.setValueAtTime(0.001, t);
gain.gain.linearRampToValueAtTime(0.14 + intensity * 0.12, t + 0.015);
gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
src.connect(filter);
filter.connect(gain);
gain.connect(this._sfxBus);
src.start(t);
src.stop(t + dur + 0.02);
}
breachBoom() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "sawtooth";
osc.frequency.setValueAtTime(150, t);
osc.frequency.exponentialRampToValueAtTime(36, t + 0.36);
gain.gain.setValueAtTime(0.001, t);
gain.gain.linearRampToValueAtTime(0.28, t + 0.02);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(t);
osc.stop(t + 0.4);
this.splash(1.0);
}
bump() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "sine";
osc.frequency.setValueAtTime(145, t);
osc.frequency.exponentialRampToValueAtTime(64, t + 0.14);
gain.gain.setValueAtTime(0.2, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(t);
osc.stop(t + 0.17);
}
warning() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "sine";
osc.frequency.setValueAtTime(580, t);
osc.frequency.setValueAtTime(440, t + 0.09);
gain.gain.setValueAtTime(0.001, t);
gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(t);
osc.stop(t + 0.22);
}
levelUp() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const notes = [440, 554.37, 659.25];
notes.forEach((freq, idx) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "triangle";
const start = t + idx * 0.055;
osc.frequency.setValueAtTime(freq, start);
gain.gain.setValueAtTime(0.001, start);
gain.gain.linearRampToValueAtTime(0.12, start + 0.01);
gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(start);
osc.stop(start + 0.19);
});
}
uiClick() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "sine";
osc.frequency.setValueAtTime(640, t);
osc.frequency.exponentialRampToValueAtTime(420, t + 0.04);
gain.gain.setValueAtTime(0.08, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(t);
osc.stop(t + 0.05);
}
gameOver() {
const ctx = this._ready();
if (!ctx) return;
const t = ctx.currentTime;
const notes = [330, 261.63, 196];
notes.forEach((freq, idx) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = "triangle";
const start = t + idx * 0.11;
osc.frequency.setValueAtTime(freq, start);
gain.gain.setValueAtTime(0.001, start);
gain.gain.linearRampToValueAtTime(0.15, start + 0.015);
gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
osc.connect(gain);
gain.connect(this._sfxBus);
osc.start(start);
osc.stop(start + 0.27);
});
}
}
