// Procedural sound: every effect is synthesised with WebAudio (noise bursts through filters, short tones).
// Materials: stone, wood, soil, grass/plants, sand/gravel, glass-like, water. Ambience: wind by day, crickets at night.
const MAT = { stone: [1800, 6, 0.09, 0.7], wood: [700, 4, 0.11, 0.6], soil: [450, 1.5, 0.12, 0.8], grass: [2600, 0.8, 0.1, 0.5], sand: [3200, 0.6, 0.14, 0.6], water: [900, 1, 0.25, 0.5], metal: [3000, 12, 0.18, 0.4] };
export function materialOf(name) {
  if (/water|lava/.test(name)) return 'water';
  if (/log|planks|bamboo|thatch|lacquer|fence|post|wall/.test(name)) return 'wood';
  if (/sand|gravel|snow/.test(name)) return 'sand';
  if (/grass|leaves|flower|fern|bush|shroom|mossy/.test(name)) return 'grass';
  if (/dirt|clay|path/.test(name)) return 'soil';
  if (/gold|lantern|iron/.test(name)) return 'metal';
  return 'stone';
}
export class Audio {
  constructor() { this.ctx = null; this.volume = 0.8; this.amb = null; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume;
    // a limiter on the bus: 30 breaks at once no longer clip at 0 dBFS (render audit #22)
    const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    // ceiling about -3 dBFS: the compressor squeezes everything over -12 dB at 20:1, then a fixed -3 dB trim leaves headroom
    // for the few transients that slip through its 1 ms attack (coordinator review: crit peaked at 0 dBFS)
    const ceil = this.ctx.createGain(); ceil.gain.value = 0.708;
    // one low-pass on the master bus: wide open on land, closed to ~500 Hz while the camera is underwater (everything is muffled at once)
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 22000; lp.Q.value = 0.6; this.lp = lp; this._under = false;
    this.master.connect(lp); lp.connect(lim); lim.connect(ceil); ceil.connect(this.ctx.destination); this.limiter = lim;
    const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.ambience();
  }
  // underwater: slide the master low-pass down (and back up when the head leaves the water); only acts on a change
  setUnder(on) {
    if (!this.ctx || !this.lp || on === this._under) return; this._under = on;
    const t = this.ctx.currentTime; this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(on ? 480 : 22000, t, on ? 0.05 : 0.12);
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  burst(mat, gain = 0.5, pitch = 1, dur) {
    if (!this.ctx) return;
    const [f, q, len, g0] = MAT[mat] || MAT.stone, c = this.ctx, t = c.currentTime, L = dur || len;
    const src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * pitch * (0.85 + Math.random() * 0.3); bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * g0, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + L);
    src.connect(bp); bp.connect(g); g.connect(this.master); src.start(t, Math.random() * 0.5, L + 0.05);
  }
  thud(gain = 0.4, freq = 90) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq * 1.6, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2);
  }
  dig(mat) { this.burst(mat, 0.35, 1.1); }
  broke(mat) { this.burst(mat, 0.9, 0.8, 0.22); this.thud(0.25, mat === 'stone' ? 70 : 110); }
  place(mat) { this.burst(mat, 0.6, 0.9); this.thud(0.35, 85); }
  step(mat) { this.burst(mat, 0.22, 1.2); }
  land(speed) { this.thud(Math.min(0.6, speed * 0.04), 60); }
  splash() { this.burst('water', 0.8, 1, 0.4); }
  ui() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.type = 'triangle'; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.1); }
  // a soft low double blip: the server refused something (a placement); quiet on purpose
  deny() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime; for (const [k, f] of [[0, 260], [1, 200]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + k * 0.09); g.gain.linearRampToValueAtTime(0.07, t + k * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + k * 0.09 + 0.09); o.connect(g); g.connect(this.master); o.start(t + k * 0.09); o.stop(t + k * 0.09 + 0.1); } }
  // M5 bosses: a rising warning tone when a telegraph appears (pitch tells the shape), a roar, an impact boom
  warn(pitch = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 900;
    o.frequency.setValueAtTime(150 * pitch, t); o.frequency.exponentialRampToValueAtTime(330 * pitch, t + 0.7); o2.frequency.setValueAtTime(75 * pitch, t); o2.frequency.exponentialRampToValueAtTime(165 * pitch, t + 0.7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.05); g.gain.linearRampToValueAtTime(0.1, t + 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.master); o.start(t); o2.start(t); o.stop(t + 0.9); o2.stop(t + 0.9);
  }
  roar(gain = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain();
    src.buffer = this.noise; src.playbackRate.value = 0.3; bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(90, t + 1.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * gain, t + 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 1.5); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.16 * gain, t + 0.2); og.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    src.connect(bp); bp.connect(g); g.connect(this.master); o.connect(og); og.connect(this.master); src.start(t, Math.random(), 1.9); o.start(t); o.stop(t + 1.8);
  }
  boom(gain = 1, dist = 0) { const k = gain / (1 + dist * 0.08); this.thud(Math.min(0.9, 0.7 * k), 46); this.burst('stone', Math.min(1, 0.9 * k), 0.5, 0.35); }
  // ambience: a filtered-noise wind bed, plus bird chirps by day and crickets by night, scheduled from update()
  ambience() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const g = c.createGain(); g.gain.value = 0.05;
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
    this.amb = { lp, g, next: 0 };
  }
  update(dt, night, height, underground) {
    if (!this.ctx || !this.amb) return;
    // main.js calls this ten times a second (plenty for a 1 s glide): every frame added two automation events and read
    // currentTime (a new boxed number) at hundreds of frames a second
    const t = this.ctx.currentTime, a = this.amb;
    a.g.gain.setTargetAtTime(underground ? 0.015 : 0.03 + Math.min(0.08, Math.max(0, height - 70) * 0.002), t, 1);
    a.lp.frequency.setTargetAtTime(300 + Math.sin(t * 0.3) * 120 + Math.max(0, height - 70) * 4, t, 1);
    if (underground || t < a.next) return;
    a.next = t + 1.5 + Math.random() * 4;
    if (night > 0.5) { for (let i = 0; i < 6; i++) this.chirp(4200 + Math.random() * 300, t + i * 0.07, 0.012, 0.03); }
    else if (night < 0.2) { const f = 2400 + Math.random() * 1600; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) this.chirp(f * (1 + i * 0.12), t + i * 0.11, 0.02, 0.07); }
  }
  // weather (Addendum 12): a band-passed noise bed for rain, a long low rumble for thunder
  rain(level, inside) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (!this.rainBed) { const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 0.4; const g = c.createGain(); g.gain.value = 0; src.connect(hp); hp.connect(g); g.connect(this.master); src.start(); this.rainBed = { g, hp }; }
    this.rainBed.g.gain.setTargetAtTime(level * (inside ? 0.05 : 0.14), t, 0.8); this.rainBed.hp.frequency.setTargetAtTime(inside ? 900 : 2600, t, 0.8);
  }
  // M4: machines hum. level 0..1 from how many moving parts are near and how close; rpm sets the pitch; a soft
  // ratchet clicks at the cog rate. One looping bed, no per-machine nodes.
  machines(level, rpm) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (!this.hum && level <= 0) return;   // no bed at all until a machine is near
    if (!this.hum) {
      const o = c.createOscillator(), o2 = c.createOscillator(), src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; src.buffer = this.noise; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 3;
      // the ratchet LFO modulates an AM stage around 1 (0.75 ± 0.25), and the level gain g (0 with no machine near) comes
      // after it: before, the LFO was added straight onto g.gain, so a ±0.35 throb played forever with no machine at all
      // (render audit blocker 1)
      const am = c.createGain(); am.gain.value = 0.75; lfo.frequency.value = 3; lg.gain.value = 0.25; lfo.connect(lg); lg.connect(am.gain);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
      o.connect(lp); o2.connect(lp); src.connect(bp); bp.connect(lp); lp.connect(am); am.connect(g); g.gain.value = 0; g.connect(this.master);
      o.start(); o2.start(); src.start(); lfo.start(); this.hum = { o, o2, g, lfo };
    }
    const f = 38 + Math.min(64, Math.abs(rpm)) * 1.1;
    this.hum.o.frequency.setTargetAtTime(f, t, 0.3); this.hum.o2.frequency.setTargetAtTime(f * 1.5, t, 0.3); this.hum.lfo.frequency.setTargetAtTime(Math.max(0.5, Math.abs(rpm) / 4), t, 0.3);
    this.hum.g.gain.setTargetAtTime(Math.min(1, level) * 0.06, t, 0.4);
  }
  // thunder arrives after the light: 3 s per km (sound is ~343 m/s); far thunder is quieter, duller and rumbles longer
  thunder(distM = 1000) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + distM / 1000 * 3, far = Math.min(1, distM / 3500), len = 2.8 + far * 2.2;
    const src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.25; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900 - far * 500, t); lp.frequency.exponentialRampToValueAtTime(80, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.8 / (1 + distM / 700), t + 0.06 + far * 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.5);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(t, Math.random(), len + 0.6);
    if (distM < 700) { const k = c.createBufferSource(), hp = c.createBiquadFilter(), kg = c.createGain(); k.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 1500; kg.gain.setValueAtTime(0.5 * (1 - distM / 700), t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.18); k.connect(hp); hp.connect(kg); kg.connect(this.master); k.start(t, Math.random(), 0.25); }   // the crack of a close strike
  }
  chirp(f, t, gain, len) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + len + 0.02);
  }
}
