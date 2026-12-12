// Procedural feel sounds (Addendum 19): plays the layer recipes of shared/data/feedback.js on any AudioContext, the
// live one or an OfflineAudioContext (tools/feel-capture.mjs renders WAVs from the same code). One noise buffer per
// context; a voice limit with priorities so nothing clips or stacks; distance attenuation and a muffle for occlusion.
import { VARIANTS, PITCH, GAIN_DB, VOICES } from '../shared/data/feedback.js?v=20261212j';

const db = g => Math.pow(10, g / 20);
const noiseOf = new WeakMap();
function noise(ctx) {
  let b = noiseOf.get(ctx); if (b) return b;
  const n = ctx.sampleRate; b = ctx.createBuffer(1, n, n); const d = b.getChannelData(0);
  let s = 12345; for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 2147483648) - 1; }   // seeded: captures are repeatable
  noiseOf.set(ctx, b); return b;
}
// one layer at time t into dest, scaled by pitch k and gain g (linear)
function layer(ctx, dest, L, t, k, g, rnd) {
  if (L.k === 'x') { const n = L.n[0] + Math.floor(rnd() * (L.n[1] - L.n[0] + 1)); for (let i = 0; i < n; i++) layer(ctx, dest, L.layer, t + rnd() * L.over, k * (0.85 + rnd() * 0.3), g * (0.6 + rnd() * 0.4), rnd); return; }
  const amp = g * db(L.g || 0), out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(amp, t + 0.003); out.gain.exponentialRampToValueAtTime(0.0001, t + (L.d || 0.01) + (L.k === 'm' ? Math.max(...L.ds) : 0));
  out.connect(dest);
  if (L.k === 'n') {
    const src = ctx.createBufferSource(); src.buffer = noise(ctx); src.playbackRate.value = 0.9 + rnd() * 0.2;
    let node = ctx.createBiquadFilter(); node.type = 'bandpass'; node.frequency.value = L.f * k; node.Q.value = L.q * (0.85 + rnd() * 0.3); src.connect(node);
    if (L.hp) { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = L.hp * k; node.connect(h); node = h; }
    if (L.lp) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = L.lp * k; node.connect(l); node = l; }
    node.connect(out); src.start(t, rnd() * 0.5, L.d + 0.05); return src;
  }
  if (L.k === 't' || L.k === 's') {
    const o = ctx.createOscillator(); o.type = L.wave || (L.k === 's' ? 'sine' : 'triangle');
    o.frequency.setValueAtTime(L.f * k * (L.k === 's' ? 1.5 : 1), t); o.frequency.exponentialRampToValueAtTime((L.f2 || L.f) * k, t + L.d * 0.8);
    o.connect(out); o.start(t); o.stop(t + L.d + 0.05); return o;
  }
  if (L.k === 'm') {   // a few inharmonic partials, each with its own decay
    L.fs.forEach((f, i) => { const o = ctx.createOscillator(), e = ctx.createGain(), d = L.ds[i] || L.ds[0]; o.type = 'sine'; o.frequency.value = f * k * (0.995 + rnd() * 0.01);
      e.gain.setValueAtTime(amp / (i + 1), t); e.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(e); e.connect(dest); o.start(t); o.stop(t + d + 0.05); });
    out.disconnect(); return null;
  }
}
// play a recipe (list of layers). opt: { pitch (extra factor), gain (linear), dist (m), muffled, prio, t, rnd }
export function playRecipe(ctx, dest, recipe, opt = {}, voices = null) {
  if (!ctx || !recipe || !recipe.length) return;
  const rnd = opt.rnd || Math.random, t = opt.t ?? ctx.currentTime;
  if (voices) {   // voice limit: drop the oldest lowest-priority voice
    const now = ctx.currentTime; for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < now) voices.splice(i, 1);
    if (voices.length >= VOICES) { let w = 0; for (let i = 1; i < voices.length; i++) if (voices[i].prio < voices[w].prio || (voices[i].prio === voices[w].prio && voices[i].start < voices[w].start)) w = i;
      if ((opt.prio || 1) < voices[w].prio) return; try { voices[w].bus.disconnect(); } catch { /* gone */ } voices.splice(w, 1); }
  }
  const variant = VARIANTS[Math.floor(rnd() * VARIANTS.length)], k = variant * (1 + (rnd() * 2 - 1) * PITCH) * (opt.pitch || 1);
  const dist = opt.dist || 0, att = 1 / (1 + dist * dist * 0.012);   // ~ -6 dB at 9 m, -20 dB at 27 m
  const g = (opt.gain ?? 1) * db((rnd() * 2 - 1) * GAIN_DB) * att;
  if (g < 0.003) return;
  let bus = ctx.createGain(); bus.gain.value = 1;
  if (opt.muffled) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; bus.connect(lp); lp.connect(dest); } else bus.connect(dest);
  let len = 0; for (const L of recipe) { layer(ctx, bus, L, t, k, g, rnd); len = Math.max(len, (L.d || 0) + (L.over || 0) + (L.ds ? Math.max(...L.ds) : 0) + (L.layer ? L.layer.d : 0)); }
  if (voices) voices.push({ bus, prio: opt.prio || 1, start: t, end: t + len + 0.1 });
  return len;
}
