// M8 gun sound: every shot is a pre-rendered buffer built in plain JS DSP the first time a gun is drawn (no files), in four layers
// the way shipped shooters stack them (Saltline audio.md): a crack (band-passed noise, 2-6 ms attack, fast decay), a body thump
// (a sine falling 160 -> 45 Hz), mechanics (the action's metal clicks) and a tail (low-passed noise, slow decay with a few early
// reflections). Three variants per gun so a burst never repeats the same waveform; the silencer swaps in a muffled one. Reload
// foley, dry click, brass on the ground, impacts, the whiz of a near miss, rockets and explosions are built the same way.
// Playback is one BufferSource + gain (+ panner for others' shots) per sound, routed to the sfx bus when the mixer has one.
const SR = 44100;
const rnd = (a, b) => a + Math.random() * (b - a);
// ---- tiny DSP on Float32Arrays ----------------------------------------------------------------------------------------------
function biquad(x, type, f, Q) {   // RBJ cookbook, in place
  const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * Q); let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = a; b1 = 0; b2 = -a; }
  const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const xi = x[i], y = (b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = xi; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
const noise = n => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; return a; };
function env(x, at, dec, start = 0, curve = 1) {   // attack (s), exponential decay time constant (s), from `start` (s)
  const s0 = Math.floor(start * SR), na = Math.max(1, Math.floor(at * SR));
  for (let i = 0; i < x.length; i++) { const k = i - s0; let g = 0; if (k >= 0) g = k < na ? k / na : Math.pow(Math.exp(-(k - na) / (dec * SR)), curve); x[i] *= g; }
  return x;
}
function mix(dst, src, g = 1, at = 0) { const o = Math.floor(at * SR); for (let i = 0; i < src.length && o + i < dst.length; i++) if (o + i >= 0) dst[o + i] += src[i] * g; return dst; }
function sweep(n, f0, f1, k, dec, at = 0.002) { const a = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t * k); ph += 2 * Math.PI * f / SR; a[i] = Math.sin(ph); } return env(a, at, dec); }
function ping(n, f, dec, at = 0.0005) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.sin(2 * Math.PI * f * i / SR) * 0.7 + Math.sin(2 * Math.PI * f * 2.76 * i / SR) * 0.3; return env(a, at, dec); }
// a metal click: a few band-passed noise ticks with a ring
function click(len, f, g = 1) { const n = Math.floor(len * SR), a = env(biquad(noise(n), 'bp', f, 3), 0.0004, 0.006); mix(a, ping(n, f * 0.75, 0.012), 0.25); for (let i = 0; i < n; i++) a[i] *= g; return a; }
function scrape(len, f, g = 1) { const n = Math.floor(len * SR), a = biquad(biquad(noise(n), 'bp', f, 1.6), 'hp', 900, 0.7); for (let i = 0; i < n; i++) { const t = i / n; a[i] *= g * Math.sin(Math.PI * t) * (0.7 + 0.3 * Math.sin(i / SR * 2 * Math.PI * 37)); } return a; }
function reflect(x, taps) { const y = x.slice(); for (const [d, g] of taps) mix(y, x, g, d); return y; }
function norm(x, peak = 0.9) { let m = 1e-6; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); const k = peak / m; for (let i = 0; i < x.length; i++) x[i] *= k; return x; }
// soft clip: the crack is allowed to drive a little
function sat(x, d = 1.6) { const k = Math.tanh(d); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * d) / k; return x; }

// per gun: crack band / level, body pitch, tail length, mechanics
const VOICE = {
  gun_pistol: { crack: [2600, 1.0, 0.035], body: [190, 60, 0.05, 0.7], tail: [0.45, 1600, 0.35], mech: [[0.004, 5200, 0.4], [0.05, 3800, 0.35]], len: 0.7 },
  gun_rifle: { crack: [2000, 1.0, 0.045], body: [160, 52, 0.07, 0.85], tail: [0.7, 1200, 0.45], mech: [[0.004, 4200, 0.35], [0.06, 3100, 0.3]], len: 0.9 },
  gun_sniper: { crack: [1500, 1.0, 0.07], body: [120, 40, 0.12, 1.0], tail: [1.5, 900, 0.6], mech: [], len: 1.8 },
  gun_shotgun: { crack: [1100, 1.0, 0.06], body: [110, 42, 0.12, 1.0], tail: [1.1, 800, 0.6], mech: [], len: 1.4 },
  gun_launcher: { crack: [700, 0.7, 0.12], body: [80, 35, 0.2, 1.0], tail: [1.4, 600, 0.6], mech: [], len: 1.6, whoosh: true },
};
function shotBuffer(key, sil) {
  const V = VOICE[key], n = Math.floor(V.len * SR), out = new Float32Array(n);
  const [cf, cg, cd] = V.crack, [b0, b1, bk, bg] = V.body, [tl, tf, tg] = V.tail;
  if (!sil) {
    const cr = env(biquad(biquad(noise(Math.floor(0.25 * SR)), 'bp', cf * rnd(0.9, 1.1), 0.7), 'hp', 500, 0.7), 0.0015, cd * 0.35); mix(out, sat(cr, 2.2), cg);
    const hiss = env(biquad(noise(Math.floor(0.12 * SR)), 'hp', 5000, 0.7), 0.0005, 0.012); mix(out, hiss, 0.45);
    mix(out, sweep(Math.floor(0.5 * SR), b0, b1, 1 / bk * 3, bk), bg * 1.1);
    const tail = reflect(env(biquad(noise(Math.floor(tl * SR)), 'lp', tf, 0.6), 0.01, tl * 0.28), [[0.043, 0.35], [0.071, 0.25], [0.113, 0.18], [0.19, 0.1]]); mix(out, tail, tg, 0.01);
  } else {   // silenced: a cough, more body than crack, the action loud by comparison
    const cr = env(biquad(noise(Math.floor(0.15 * SR)), 'bp', 900, 1.2), 0.002, 0.018); mix(out, cr, 0.6);
    mix(out, sweep(Math.floor(0.3 * SR), b0 * 0.8, b1, 30, 0.04), 0.55);
    mix(out, env(biquad(noise(Math.floor(0.3 * SR)), 'lp', 700, 0.6), 0.005, 0.06), 0.25, 0.005);
  }
  for (const [t, f, g] of V.mech) mix(out, click(0.04, f * rnd(0.95, 1.05), 1), g * (sil ? 1.6 : 1), t);
  if (V.whoosh) { const w = scrape(0.9, 500, 1); biquad(w, 'lp', 1400, 0.7); mix(out, w, 0.5, 0.02); }
  return norm(out, sil ? 0.5 : 0.95);
}
function explosionBuffer(big) {
  const L = big ? 3.2 : 2.4, n = Math.floor(L * SR), out = new Float32Array(n);
  mix(out, sat(env(biquad(noise(Math.floor(0.3 * SR)), 'bp', 900, 0.6), 0.002, 0.03), 2.5), 1.0);
  mix(out, sweep(Math.floor(1.2 * SR), 90, 28, 6, 0.35, 0.004), 1.3);
  const rum = env(biquad(biquad(noise(n), 'lp', 260, 0.7), 'lp', 400, 0.6), 0.03, L * 0.3); mix(out, reflect(rum, [[0.09, 0.4], [0.21, 0.3], [0.37, 0.2]]), 1.1, 0.01);
  for (let i = 0; i < 14; i++) mix(out, click(0.03, rnd(1500, 4000), 1), rnd(0.05, 0.15), rnd(0.15, 1.2));   // debris ticking down
  return norm(out, 0.95);
}
// reload foley: each is a list of [time (s), buffer, gain]
function foley(kind) {
  const C = (f, g = 1, l = 0.05) => click(l, f, g), S = (l, f, g = 1) => scrape(l, f, g);
  switch (kind) {
    case 'magOut': return [[0, C(3200, 1)], [0.03, S(0.12, 2400, 0.6)]];
    case 'magIn': return [[0, S(0.1, 2000, 0.5)], [0.1, C(1800, 1.2, 0.08)], [0.12, sweep(Math.floor(0.12 * SR), 220, 120, 40, 0.03)]];
    case 'rack': return [[0, C(3600, 1)], [0.02, S(0.09, 3000, 0.7)], [0.12, C(2600, 1.2)], [0.13, S(0.05, 2600, 0.4)]];
    case 'slide': return [[0, C(4200, 0.8)], [0.07, C(3000, 1.1)]];
    case 'boltUp': return [[0, C(3000, 0.9)], [0.02, S(0.08, 2200, 0.5)]];
    case 'boltBack': return [[0, S(0.1, 2600, 0.7)], [0.1, C(2400, 1)]];
    case 'boltFwd': return [[0, S(0.08, 2600, 0.6)], [0.08, C(3200, 1.1)], [0.14, C(2600, 0.7)]];
    case 'pump': return [[0, S(0.12, 1400, 0.8)], [0.11, C(1600, 1.2, 0.07)], [0.2, S(0.1, 1500, 0.7)], [0.3, C(2000, 1.2, 0.07)]];
    case 'shell': return [[0, S(0.08, 1800, 0.5)], [0.07, C(1400, 1, 0.06)]];
    case 'rocketIn': return [[0, S(0.35, 800, 0.7)], [0.33, sweep(Math.floor(0.2 * SR), 160, 70, 25, 0.06)], [0.34, C(1200, 0.8, 0.08)]];
    case 'dry': return [[0, C(5200, 0.7, 0.03)]];
    case 'brass': return [[0, ping(Math.floor(0.12 * SR), rnd(4200, 6200), 0.03)]];
    case 'hull': return [[0, env(biquad(noise(Math.floor(0.06 * SR)), 'bp', 900, 2), 0.001, 0.012)]];
    case 'raise': return [[0, S(0.18, 1800, 0.35)], [0.16, C(2800, 0.6)]];
    case 'attach': return [[0, C(2600, 0.8)], [0.06, C(3400, 1.0)]];
    case 'hitmark': return [[0, ping(Math.floor(0.08 * SR), 2400, 0.018)]];
    case 'headmark': return [[0, ping(Math.floor(0.12 * SR), 3200, 0.03)], [0.02, ping(Math.floor(0.1 * SR), 4300, 0.025)]];
    case 'killmark': return [[0, sweep(Math.floor(0.15 * SR), 300, 140, 30, 0.05)], [0, ping(Math.floor(0.14 * SR), 1900, 0.04)]];
    case 'whiz': { const n = Math.floor(0.25 * SR), a = biquad(noise(n), 'bp', 3000, 2); for (let i = 0; i < n; i++) { const t = i / n; a[i] *= Math.exp(-Math.pow((t - 0.45) * 5, 2)); } return [[0, a]]; }
    case 'thwack': return [[0, env(biquad(noise(Math.floor(0.1 * SR)), 'lp', 1200, 0.8), 0.001, 0.02)], [0, sweep(Math.floor(0.1 * SR), 160, 80, 40, 0.03)]];
    case 'fuse': { const n = Math.floor(0.6 * SR), a = biquad(noise(n), 'hp', 3500, 0.7); for (let i = 0; i < n; i++) a[i] *= 0.4 * (0.6 + 0.4 * Math.random()); return [[0, a]]; }
  }
  return [];
}
const flat = list => { let L = 0; for (const [t, b] of list) L = Math.max(L, t + b.length / SR); const out = new Float32Array(Math.ceil(L * SR) + 8); for (const [t, b, g] of list) mix(out, b, g ?? 1, t); return out; };

export class GunAudio {
  constructor(audio) { this.a = audio; this.bufs = new Map(); this.n = 0; }
  get ctx() { return this.a && this.a.ctx; }
  out() { const a = this.a; return a.bus ? a.bus('sfx') : a.master; }
  _buf(key, make) { let b = this.bufs.get(key); if (b) return b; const c = this.ctx; if (!c) return null; const x = make(); b = c.createBuffer(1, x.length, SR); b.copyToChannel(x, 0); this.bufs.set(key, b); return b; }
  // warm a gun's buffers (called when it is drawn, so the first shot does not stall)
  prepare(key) { if (!this.ctx || !VOICE[key]) return; for (let v = 0; v < 3; v++) this._buf(key + ':' + v, () => shotBuffer(key, false)); this._buf(key + ':s', () => shotBuffer(key, true)); }
  // play a buffer: gain, rate, and for a world position a panner with distance roll-off and a low-pass for far shots
  play(buf, gain, rate = 1, pos = null, far = 0) {
    const c = this.ctx; if (!c || !buf) return; const t = c.currentTime, src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain;
    let node = src; if (far > 0) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(500, 16000 / (1 + far * 0.06)); node.connect(lp); node = lp; }
    node.connect(g);
    if (pos && this.listener) { const p = c.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 0.9; p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; g.connect(p); p.connect(this.out()); }
    else g.connect(this.out());
    src.start(t); this.n++;
    if (this.a.reverbSend && gain > 0.2) try { const s = c.createGain(); s.gain.value = gain * 0.25; g.connect(s); s.connect(this.a.reverbSend); } catch { /* no reverb bus */ }
  }
  shot(key, sil, pos = null, dist = 0) {
    if (!this.ctx) return; const b = this._buf(sil ? key + ':s' : key + ':' + (Math.random() * 3 | 0), () => shotBuffer(key, sil));
    const loud = key === 'gun_sniper' || key === 'gun_shotgun' ? 1 : key === 'gun_pistol' ? 0.8 : 0.9;
    this.play(b, (sil ? 0.55 : 0.9) * loud, rnd(0.96, 1.04), pos, dist);
  }
  foley(kind, gain = 0.6, pos = null) { const b = this._buf('f:' + kind + (kind === 'brass' ? Math.random() * 3 | 0 : ''), () => flat(foley(kind))); this.play(b, gain, rnd(0.96, 1.04), pos); }
  boom(pos, dist) { const b = this._buf('boom', () => explosionBuffer(true)); this.play(b, Math.min(1.2, 1.4 / (1 + dist * 0.03)), rnd(0.9, 1.05), dist > 3 ? pos : null, dist); }
  shellBounce(p, red) { if (!this.ctx || !this.listenerPos) return; const d = Math.hypot(p.x - this.listenerPos[0], p.y - this.listenerPos[1], p.z - this.listenerPos[2]); if (d > 14) return; this.foley(red ? 'hull' : 'brass', 0.18 / (1 + d * 0.3)); }
  // follow the camera (for the panners)
  listen(cam) {
    const c = this.ctx; if (!c) return; const L = c.listener; this.listener = L; const p = cam.position; this.listenerPos ||= [0, 0, 0]; this.listenerPos[0] = p.x; this.listenerPos[1] = p.y; this.listenerPos[2] = p.z;
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; const e = cam.matrixWorld.elements; L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; }
  }
}
export const _test = { shotBuffer, explosionBuffer, foley, flat, SR };
