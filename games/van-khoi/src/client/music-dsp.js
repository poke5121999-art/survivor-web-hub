// M8 audio: sample synthesis in plain JS (Float32Arrays), run in client/music.worker.js so the main thread never stalls.
// Techniques after the Saltline audio analysis (skills/fps-high-quality/references/saltline/audio.md §1, §5, §7): a seeded
// PRNG, RBJ biquads with a time-varying cutoff, exponential envelopes, modal (ringing) partials, seamless loops by an
// equal-power crossfade of the tail onto the head, impulse responses built from early reflections plus a filtered
// noise tail. The instruments are this game's own: đàn tranh (Karplus-Strong plucked metal string with a bright pick),
// sáo trúc (bamboo flute: hollow harmonics, breath, a scoop into the note, late vibrato), trống cơm, trống cái, mõ,
// chiêng, phách, a small bell; and a drone pad per mood.
import { mulberry32, TRANH_NOTES, SAO_NOTES, DRUMS, CHUONG_MIDI } from './audio-mix.js?v=20261223a';

export const MUSIC_SR = 22050;   // the music kit's rate (the browser resamples); halves memory against 44.1 kHz
const TAU = Math.PI * 2;
export const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const buf = (sr, sec) => new Float32Array(Math.max(1, Math.round(sr * sec)));
// RBJ biquad coefficients: type 'lp' | 'hp' | 'bp'
function coefs(type, f, Q, sr) {
  f = Math.min(Math.max(f, 10), sr * 0.47); const w = TAU * f / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * Q); let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; } else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al; return [b0 / a0, b1 / a0, b2 / a0, -2 * cw / a0, (1 - al) / a0];
}
// in place; f may be a number or a function of t01 (refreshed every 32 samples)
export function filt(x, type, f, Q, sr) {
  let z1 = 0, z2 = 0, c = coefs(type, typeof f === 'function' ? f(0) : f, Q, sr); const n = x.length;
  for (let i = 0; i < n; i++) {
    if (typeof f === 'function' && (i & 31) === 0) c = coefs(type, f(i / n), Q, sr);
    const v = x[i], y = c[0] * v + z1; z1 = c[1] * v - c[3] * y + z2; z2 = c[2] * v - c[4] * y; x[i] = y;
  }
  return x;
}
export function peak(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }
export function norm(x, to) { const p = peak(x); if (p > 0) { const k = to / p; for (let i = 0; i < x.length; i++) x[i] *= k; } return x; }
function fades(x, sr, inS, outS) { const a = Math.round(inS * sr), b = Math.round(outS * sr), n = x.length; for (let i = 0; i < a && i < n; i++) x[i] *= i / a; for (let i = 0; i < b && i < n; i++) { const k = i / b; x[n - 1 - i] *= k * k; } return x; }
function noise(n, rnd) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1; return x; }
function mix(dst, src, at, g) { for (let i = 0; i < src.length && at + i < dst.length; i++) if (at + i >= 0) dst[at + i] += src[i] * g; }
// a modal ring: [freq, decay tau (s), amp][]
function modal(sr, len, parts, rnd, att = 0.0006) {
  const x = buf(sr, len), n = x.length, a = Math.max(1, Math.round(att * sr));
  for (const [f, tau, amp] of parts) { if (f > sr * 0.46) continue; const ph = rnd() * TAU, w = TAU * f / sr, d = Math.exp(-1 / (tau * sr)); let e = amp; for (let i = 0; i < n; i++) { x[i] += Math.sin(ph + w * i) * e * (i < a ? i / a : 1); e *= d; } }
  return x;
}
// a sine thump with an exponential pitch fall f0 → f1
function thump(sr, len, f0, f1, fall, ampTau) {
  const x = buf(sr, len); let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / sr, f = f1 + (f0 - f1) * Math.exp(-t / fall); ph += TAU * f / sr; x[i] = Math.sin(ph) * Math.exp(-t / ampTau) * (1 - Math.exp(-t / 0.0008)); }
  return x;
}
// a noise burst through a filter with an exponential envelope
function burst(sr, len, rnd, decay, type, f, Q) { const x = noise(Math.round(sr * len), rnd); filt(x, type, f, Q, sr); for (let i = 0; i < x.length; i++) x[i] *= Math.exp(-i / sr / decay); return x; }

// ---- đàn tranh: Karplus-Strong with a fractional delay (linear interpolation) so high notes stay in tune; the excitation
// is a bright pick (noise shaped by the pick position) plus a short metallic click; T60 shortens up the neck.
export function tranh(sr, midi, rnd, len = 2.6) {
  const f = hz(midi), N = sr / f, x = buf(sr, len), n = x.length, D = N - 0.5;
  const t60 = 2.6 - Math.min(1.6, (midi - 38) * 0.035), g = Math.pow(10, -3 / (t60 * f));
  const ex = noise(Math.ceil(N) + 2, rnd), pos = Math.max(1, Math.round(N * 0.12));
  for (let i = ex.length - 1; i >= pos; i--) ex[i] -= ex[i - pos];   // pick near the bridge: a comb that keeps the twang
  for (let i = 0; i < n; i++) {
    let y = i < ex.length ? ex[i] * 0.8 : 0;
    const p = i - D; if (p >= 1) { const k = Math.floor(p), fr = p - k, a = x[k] * (1 - fr) + x[k + 1 < i ? k + 1 : k] * fr, b = x[k - 1] * (1 - fr) + x[k] * fr; y += g * 0.5 * (a + b); }
    x[i] = y;
  }
  const click = burst(sr, 0.012, rnd, 0.003, 'bp', 3200, 1.2); mix(x, click, 0, 0.25);
  // body: a little of the low string resonance and the box
  const body = Float32Array.from(x); filt(body, 'bp', 280, 1.2, sr); mix(x, body, 0, 0.35);
  filt(x, 'lp', Math.min(9000, f * 9), 0.7, sr);
  return norm(fades(x, sr, 0, 0.08), 0.9);
}
// ---- sáo trúc: hollow harmonics, a scoop from 35 cents flat, breath noise, vibrato growing after 0.35 s
export function sao(sr, midi, rnd, len = 3.4) {
  const f = hz(midi), x = buf(sr, len), n = x.length, vr = 5.1 + rnd() * 0.5; let ph = 0;
  const H = [[1, 1], [2, 0.3], [3, 0.12], [4, 0.04]];
  for (let i = 0; i < n; i++) {
    const t = i / sr, scoop = -0.02 * Math.exp(-t / 0.045), depth = 0.009 * Math.min(1, Math.max(0, (t - 0.35) / 0.6)), fr = f * (1 + scoop + depth * Math.sin(TAU * vr * t));
    ph += TAU * fr / sr; let s = 0; for (const [h, a] of H) s += Math.sin(ph * h) * a;
    const env = (1 - Math.exp(-t / 0.05)) * (1 + 0.06 * Math.sin(TAU * vr * t + 1));
    x[i] = s * env;
  }
  const br = noise(n, rnd); filt(br, 'bp', f * 1.6, 1.4, sr); for (let i = 0; i < n; i++) { const t = i / sr; x[i] += br[i] * (0.09 + 0.35 * Math.exp(-t / 0.06)) * (1 - Math.exp(-t / 0.02)); }
  filt(x, 'lp', Math.min(8000, f * 6), 0.7, sr);
  return norm(fades(x, sr, 0.002, 0.35), 0.8);
}
// ---- percussion
export function drum(sr, k, rnd) {
  if (k === 'tcLo') { const x = thump(sr, 0.5, 210, 140, 0.03, 0.11); mix(x, burst(sr, 0.04, rnd, 0.012, 'bp', 900, 1), 0, 0.35); return norm(fades(x, sr, 0, 0.02), 0.9); }
  if (k === 'tcHi') { const x = thump(sr, 0.6, 380, 300, 0.02, 0.2); mix(x, modal(sr, 0.6, [[300 * 1.59, 0.12, 0.3], [300 * 2.14, 0.08, 0.15]], rnd), 0, 1); mix(x, burst(sr, 0.03, rnd, 0.008, 'bp', 2200, 1), 0, 0.4); return norm(fades(x, sr, 0, 0.02), 0.85); }
  if (k === 'trongCai') { const x = thump(sr, 1.3, 90, 52, 0.06, 0.42); const r = burst(sr, 1.2, rnd, 0.25, 'lp', 260, 0.8); mix(x, r, 0, 0.5); mix(x, burst(sr, 0.03, rnd, 0.01, 'bp', 1200, 1), 0, 0.25); return norm(fades(x, sr, 0, 0.05), 0.95); }
  if (k === 'mo') { const x = modal(sr, 0.25, [[820, 0.05, 1], [1980, 0.025, 0.45], [3150, 0.012, 0.2]], rnd, 0.0003); mix(x, burst(sr, 0.01, rnd, 0.002, 'bp', 2500, 1), 0, 0.3); return norm(fades(x, sr, 0, 0.02), 0.8); }
  if (k === 'phach') { const x = modal(sr, 0.18, [[1700, 0.03, 1], [2650, 0.02, 0.6], [4100, 0.01, 0.3]], rnd, 0.0002); mix(x, burst(sr, 0.02, rnd, 0.004, 'bp', 3000, 2), 0, 0.6); return norm(fades(x, sr, 0, 0.01), 0.8); }
  if (k === 'chieng') {   // gong: inharmonic partials, pairs a fraction of a hertz apart so it beats as it fades
    const f = 98, P = [[1, 3.2, 1], [1.004, 3.0, 0.6], [1.52, 2.4, 0.55], [2.03, 1.9, 0.45], [2.76, 1.4, 0.35], [3.42, 1.0, 0.25], [4.1, 0.8, 0.18], [5.4, 0.5, 0.12]];
    const x = modal(sr, 3.6, P.map(([m, t, a]) => [f * m, t, a]), rnd, 0.004); mix(x, thump(sr, 0.3, 120, 70, 0.04, 0.08), 0, 0.4); return norm(fades(x, sr, 0, 0.3), 0.9);
  }
  if (k === 'chuong') { const f = hz(CHUONG_MIDI); const x = modal(sr, 2.2, [[f, 1.6, 1], [f * 2.76, 0.7, 0.4], [f * 5.4, 0.3, 0.2], [f * 8.9, 0.15, 0.1]], rnd, 0.0004); return norm(fades(x, sr, 0, 0.2), 0.8); }
  return buf(sr, 0.01);
}
// ---- drone pads, one per mood: detuned soft partials with a slow filter and swell, made into a seamless loop
const PADS = {
  pad_day:   { notes: [50, 57, 62, 69], amps: [0.8, 0.6, 0.45, 0.2], H: 5, lp: [900, 1500], sub: 0.0, air: 0.0 },
  pad_night: { notes: [50, 57, 65, 62], amps: [0.8, 0.55, 0.3, 0.3], H: 4, lp: [600, 1000], sub: 0.0, air: 0.0 },
  pad_cave:  { notes: [38, 45, 51, 50], amps: [0.9, 0.6, 0.25, 0.4], H: 6, lp: [300, 650], sub: 0.3, air: 0.25 },
  pad_boss:  { notes: [38, 50, 57, 51], amps: [1, 0.7, 0.45, 0.18], H: 9, lp: [500, 1300], sub: 0.35, air: 0.0 },
};
export function pad(sr, name, rnd, loop = 16, xf = 2) {
  const P = PADS[name], n = Math.round(sr * (loop + xf)), x = new Float32Array(n), L = n / sr;
  P.notes.forEach((m, j) => {
    const f = hz(m), a0 = P.amps[j];
    for (const det of [-0.0035, 0.0035]) {   // two voices a few cents apart: the chorus
      const ph0 = rnd() * TAU, swell = 0.5 + rnd() * 0.6, sp = rnd() * TAU, v = new Float32Array(n);
      for (let h = 1; h <= P.H; h++) {   // each partial by a rotating phasor (no sin per sample), renormalised every 4096 samples
        const w = TAU * f * (1 + det) * h / sr, a = a0 / (h * h * 0.7 + 0.3), cw = Math.cos(w), sw = Math.sin(w); let s = Math.sin(ph0 * h), co = Math.cos(ph0 * h);
        for (let i = 0; i < n; i++) { v[i] += s * a; const s2 = s * cw + co * sw; co = co * cw - s * sw; s = s2; if ((i & 4095) === 4095) { const r = 1 / Math.hypot(s, co); s *= r; co *= r; } }
      }
      for (let i = 0; i < n; i++) x[i] += v[i] * (0.75 + 0.25 * Math.sin(TAU * swell * i / sr / L * 2 + sp));
    }
  });
  if (P.sub) { const w = TAU * hz(P.notes[0] - 12) / sr; for (let i = 0; i < n; i++) x[i] += Math.sin(w * i) * P.sub; }
  if (P.air) { const a = noise(n, rnd); filt(a, 'bp', 420, 0.7, sr); for (let i = 0; i < n; i++) x[i] += a[i] * P.air * (0.6 + 0.4 * Math.sin(TAU * i / n * 3)); }
  const [lo, hi] = P.lp; filt(x, 'lp', t => lo + (hi - lo) * (0.5 + 0.5 * Math.sin(TAU * t * 2 * (loop + xf) / loop)), 0.9, sr); filt(x, 'lp', hi * 1.4, 0.7, sr);
  // seamless loop: crossfade the extra tail onto the head (equal power), keep `loop` seconds
  const m = Math.round(sr * loop), k = n - m, out = x.subarray(0, m).slice();
  for (let i = 0; i < k; i++) { const t = i / k; out[i] = x[i] * Math.sin(t * Math.PI / 2) + x[m + i] * Math.cos(t * Math.PI / 2); }
  return norm(out, 0.7);
}
// ---- impulse responses (stereo, at the context's rate): outdoor short and open, cave long and dark
export function impulse(sr, kind, seed = 1) {
  const cave = kind === 'cave', len = cave ? 3.0 : 0.9, out = [];
  for (let ch = 0; ch < 2; ch++) {
    const rnd = mulberry32(seed * 31 + ch * 977 + (cave ? 5 : 0)), x = buf(sr, len), n = x.length;
    const ER = cave ? [[0.011, 0.8], [0.019, 0.65], [0.027, 0.6], [0.041, 0.5], [0.058, 0.42], [0.073, 0.35], [0.097, 0.3], [0.13, 0.22], [0.17, 0.15]] : [[0.024, 0.45], [0.047, 0.3], [0.081, 0.2], [0.13, 0.12]];
    for (const [t, g] of ER) { const at = Math.round((t * (ch ? 1.07 : 0.95) + rnd() * 0.004) * sr); const e = burst(sr, 0.012, rnd, 0.0025, 'lp', cave ? 3500 : 5500, 0.7); mix(x, e, at, g * (0.7 + rnd() * 0.45)); }
    const tail = noise(n, rnd), tau = cave ? 0.42 : 0.12, at = cave ? 0.02 : 0.03;
    filt(tail, 'lp', cave ? t => 3800 * Math.pow(500 / 3800, Math.pow(t, 0.6)) : t => 6500 * Math.pow(1500 / 6500, t), 0.7, sr); if (!cave) filt(tail, 'hp', 250, 0.7, sr);
    for (let i = 0; i < n; i++) { const t = i / sr; x[i] += tail[i] * (t < at ? t / at : 1) * Math.exp(-t / tau) * (cave ? 0.5 : 0.35); }
    if (cave) { const boom = noise(n, rnd); filt(boom, 'lp', 220, 0.9, sr); for (let i = 0; i < n; i++) { const t = i / sr; x[i] += boom[i] * Math.exp(-t / 0.5) * (1 - Math.exp(-t / 0.03)) * 0.5; } }
    out.push(norm(fades(x, sr, 0, 0.05), 0.9));
  }
  return out;
}
// ---- the jobs the worker runs: each returns { key, sr, data: Float32Array[] (channels) }
export function job(key, sr, seed = 7) {
  const rnd = mulberry32(seed + key.length * 7919 + key.charCodeAt(key.length - 1) * 131);
  if (key === 'ir_outdoor' || key === 'ir_cave') return { key, sr, data: impulse(sr, key.slice(3), seed) };
  if (key.startsWith('tranh_')) return { key, sr: MUSIC_SR, data: [tranh(MUSIC_SR, +key.slice(6), rnd)] };
  if (key.startsWith('sao_')) return { key, sr: MUSIC_SR, data: [sao(MUSIC_SR, +key.slice(4), rnd)] };
  if (key.startsWith('pad_')) return { key, sr: MUSIC_SR, data: [pad(MUSIC_SR, key, rnd)] };
  return { key, sr: MUSIC_SR, data: [drum(MUSIC_SR, key, rnd)] };
}
// every key of the kit, in the order to render (the reverbs first: the sound effects use them)
export const KIT_KEYS = [...TRANH_NOTES.map(m => 'tranh_' + m), ...SAO_NOTES.map(m => 'sao_' + m), ...DRUMS, 'chuong'];
