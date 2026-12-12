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
    this.ctx = new C(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.ambience();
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
  // ambience: a filtered-noise wind bed, plus bird chirps by day and crickets by night, scheduled from update()
  ambience() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const g = c.createGain(); g.gain.value = 0.05;
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start();
    this.amb = { lp, g, next: 0 };
  }
  update(dt, night, height, underground) {
    if (!this.ctx || !this.amb) return;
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
    if (!this.hum) {
      const o = c.createOscillator(), o2 = c.createOscillator(), src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; src.buffer = this.noise; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 3;
      lfo.frequency.value = 3; lg.gain.value = 0.35; lfo.connect(lg); lg.connect(g.gain);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
      o.connect(lp); o2.connect(lp); src.connect(bp); bp.connect(lp); lp.connect(g); g.gain.value = 0; g.connect(this.master);
      o.start(); o2.start(); src.start(); lfo.start(); this.hum = { o, o2, g, lfo };
    }
    const f = 38 + Math.min(64, Math.abs(rpm)) * 1.1;
    this.hum.o.frequency.setTargetAtTime(f, t, 0.3); this.hum.o2.frequency.setTargetAtTime(f * 1.5, t, 0.3); this.hum.lfo.frequency.setTargetAtTime(Math.max(0.5, Math.abs(rpm) / 4), t, 0.3);
    this.hum.g.gain.setTargetAtTime(Math.min(1, level) * 0.06, t, 0.4);
  }
  thunder(dist = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + 0.4 + dist * 1.5;
    const src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.25; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(90, t + 3);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 / (1 + dist), t + 0.06); g.gain.exponentialRampToValueAtTime(0.001, t + 3.5);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(t, Math.random(), 3.6);
  }
  chirp(f, t, gain, len) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + len + 0.02);
  }
}
