// M8 audio, main thread: the kit loader (samples and impulse responses rendered by client/music.worker.js, turned into
// AudioBuffers one per task) and the contextual music: one player per mood (a gain that crossfades, four stem gains:
// pad, melody, accompaniment, drums), bars composed by audio-mix.js composeBar and scheduled ~0.35 s ahead from the
// 10 Hz audio update. Nothing runs, renders or is requested while the music slider is at 0.
import { MOODS, MOOD_NAMES, LAYERS, MusicDirector, layerGains, composeBar, mulberry32, TRANH_NOTES, SAO_NOTES, CHUONG_MIDI, nearestNote, rateOf } from './audio-mix.js?v=20261214c';
import { KIT_KEYS } from './music-dsp.js?v=20261214c';

export class Kit {
  constructor(ctx) { this.ctx = ctx; this.bufs = new Map(); this.asked = new Set(); this.w = null; this.cbs = new Map(); this.stats = { made: 0, ms: 0, maxCopyMs: 0, errors: 0 }; }
  get(key) { return this.bufs.get(key); }
  has(key) { return this.bufs.has(key); }
  // ask for keys (front: before whatever is queued); cb(key, buffer) once each arrives
  need(keys, front = false, cb = null) {
    const ask = [];
    for (const k of keys) { if (this.bufs.has(k)) { if (cb) cb(k, this.bufs.get(k)); continue; } if (cb) this.cbs.set(k, cb); if (front || !this.asked.has(k)) { ask.push(k); this.asked.add(k); } }
    if (!ask.length) return;
    if (!this.w) {
      if (typeof Worker === 'undefined') return;
      try { this.w = new Worker(new URL('./music.worker.js?v=20261214c', import.meta.url), { type: 'module' }); this.w.onmessage = e => this.got(e.data); this.w.onerror = () => { this.stats.errors++; }; }
      catch { this.w = null; return; }
      const again = [...this.asked].filter(k => !ask.includes(k)); if (again.length) this.w.postMessage({ keys: again, sr: this.ctx.sampleRate });   // a new worker after one was let go
    }
    this.w.postMessage({ keys: ask, sr: this.ctx.sampleRate, front });
  }
  got(m) {
    if (m.done) { if (!this.asked.size && this.w) { this.w.terminate(); this.w = null; } return; }   // nothing left: let the thread go
    this.asked.delete(m.key); if (m.error) { this.stats.errors++; return; }
    const t0 = performance.now(), b = this.ctx.createBuffer(m.data.length, m.data[0].length, m.sr);
    for (let c = 0; c < m.data.length; c++) b.copyToChannel(m.data[c], c);
    this.bufs.set(m.key, b); this.stats.made++; this.stats.ms += m.ms || 0; this.stats.maxCopyMs = Math.max(this.stats.maxCopyMs, performance.now() - t0);
    const cb = this.cbs.get(m.key); if (cb) { this.cbs.delete(m.key); cb(m.key, b); }
  }
  bytes() { let n = 0; for (const b of this.bufs.values()) n += b.length * b.numberOfChannels * 4; return n; }
}

// per-instrument level (linear) into its stem; the stems' sum is trimmed by the music bus
const INST_GAIN = { tranh: 0.42, sao: 0.3, tcLo: 0.42, tcHi: 0.3, trongCai: 0.48, mo: 0.18, chieng: 0.34, phach: 0.22, chuong: 0.22 };
const PAN = [0, -0.18, 0.22, 0.05];
const LI = { pad: 0, mel: 1, acc: 2, perc: 3 }, TKEY = {}, SKEY = {}; for (const m of TRANH_NOTES) TKEY[m] = 'tranh_' + m; for (const m of SAO_NOTES) SKEY[m] = 'sao_' + m;   // pad, melody, accompaniment, drums
const AHEAD = 0.35;
// the whole music under the effects: at the default slider (0.5) it peaks near -18 dBFS, RMS near -30 (live meter, tools/m8-audio-live.mjs),
// against -7 dBFS for a hit; measured -11 / -23 before this trim
export const MUSIC_TRIM = 0.45;
export class Music {
  constructor(audio) {
    this.a = audio; this.ctx = audio.ctx; this.dir = new MusicDirector(); this.players = new Map(); this.vol = 0; this.mood = null;
    this.g = [0, 0, 0, 0]; this.notes = 0; this.bars = 0; this.seed = 1 + Math.floor(Math.random() * 1e6); this.asked = false;
  }
  setVolume(v) {
    this.vol = v;
    if (v <= 0) { for (const P of this.players.values()) this.drop(P); this.players.clear(); }
  }
  // the kit: every instrument note, then the pads (the current mood's first)
  ask(mood) {
    const K = this.a.kit; if (!K) return;
    if (!this.asked) { this.asked = true; K.need(KIT_KEYS); K.need(MOOD_NAMES.map(m => MOODS[m].pad)); }
    if (mood && MOODS[mood] && !K.has(MOODS[mood].pad)) K.need([MOODS[mood].pad], true);
  }
  // 10 Hz from Audio.update. scene: { night, cave, boss, dead }
  tick(dt, scene) {
    if (!this.ctx || this.vol <= 0) return;
    const mood = this.dir.update(dt, scene), now = this.ctx.currentTime; this.mood = mood; this.ask(mood);
    for (let mi = 0; mi < MOOD_NAMES.length; mi++) {
      const name = MOOD_NAMES[mi]; let P = this.players.get(name); const on = name === mood;
      if (!P) { if (!on) continue; P = this.make(name, now); }
      if (on !== P.on) { P.on = on; P.since = now; P.out.gain.cancelScheduledValues(now); P.out.gain.setTargetAtTime(on ? MUSIC_TRIM : 0, now, MOODS[name].xfade / 3); if (on) P.nextT = Math.max(P.nextT, now + 0.05); }
      if (!P.on && now - P.since > MOODS[name].xfade * 1.6) { this.drop(P); this.players.delete(name); continue; }
      layerGains(name, this.dir.L, this.g);
      for (let i = 0; i < 4; i++) if (Math.abs(this.g[i] - P.lg[i]) > 0.02) { P.lg[i] = this.g[i]; P.lay[i].gain.setTargetAtTime(this.g[i], now, 0.6); }
      if (!P.pad) { const b = this.a.kit.get(MOODS[name].pad); if (b) { const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(P.lay[0]); s.start(now, Math.random() * b.duration); P.pad = s; } }
      if (!P.on) continue;
      const spb = 60 / MOODS[name].bpm, bar = 4 * spb;
      if (now > P.nextT + bar) P.nextT = now + 0.05;   // after a stall (hidden tab): start again, do not catch up
      while (P.nextT < now + AHEAD) {
        const ev = composeBar(name, P.bar, P.rnd, this.dir.L, P.st);
        // a stem at zero (drums and accompaniment when calm) is not played at all: no node for a note nobody hears
        for (let i = 0; i < ev.length; i++) if (P.lg[LI[ev[i].layer] ?? 1] >= 0.01) this.note(P, ev[i], P.nextT + ev[i].t * spb, spb);
        P.nextT += bar; P.bar++; this.bars++;
      }
    }
  }
  make(name, now) {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0; out.connect(this.a.bus('music'));
    const lay = LAYERS.map((_, i) => { const g = c.createGain(); g.gain.value = 0; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = PAN[i]; g.connect(p); p.connect(out); } else g.connect(out); return g; });
    const P = { name, out, lay, vb: [[], [], [], []], lg: [-1, -1, -1, -1], pad: null, on: false, since: now, nextT: now + 0.05, bar: 0, st: {}, rnd: mulberry32(this.seed + name.length * 101) };
    this.players.set(name, P); return P;
  }
  drop(P) { try { if (P.pad) P.pad.stop(); } catch { /* not started */ } P.pad = null; try { P.out.disconnect(); } catch { /* gone */ } }
  // the gain of a note goes to a per-layer level bucket (2 dB steps, made on first use), so a plucked or struck note is
  // one node (its source); only the sáo, which needs its own release, gets a gain of its own (idle allocation, M8 perf)
  level(P, li, v) {
    const db = 20 * Math.log10(Math.max(1e-4, v)), k = Math.max(0, Math.min(39, Math.round(-db / 2))), B = P.vb[li];
    let g = B[k]; if (!g) { g = B[k] = this.ctx.createGain(); g.gain.value = Math.pow(10, -k / 10); g.connect(P.lay[li]); }
    return g;
  }
  note(P, e, t, spb) {
    const K = this.a.kit, c = this.ctx, inst = e.inst; let key, rate = 1;
    if (inst === 'tranh') { const m = nearestNote(TRANH_NOTES, e.midi); key = TKEY[m]; rate = rateOf(m, e.midi); }
    else if (inst === 'sao') { const m = nearestNote(SAO_NOTES, e.midi); key = SKEY[m]; rate = rateOf(m, e.midi); }
    else if (inst === 'chuong') { key = 'chuong'; rate = rateOf(CHUONG_MIDI, e.midi); }
    else key = inst;
    const b = K.get(key); if (!b) return;
    const s = c.createBufferSource(), li = LI[e.layer] ?? 1, dur = e.dur * spb, v = e.vel * (INST_GAIN[inst] || 0.3);
    s.buffer = b; if (rate !== 1) s.playbackRate.value = rate;
    if (e.bend) { const r2 = rate * rateOf(0, e.bend), t1 = t + Math.min(0.35, dur * 0.3); s.playbackRate.setValueAtTime(rate, t1); s.playbackRate.linearRampToValueAtTime(r2, t1 + 0.11); if (dur > 1) { s.playbackRate.setValueAtTime(r2, t1 + 0.11 + dur * 0.25); s.playbackRate.linearRampToValueAtTime(rate, t1 + 0.3 + dur * 0.3); } }
    let end = t + b.duration / rate;
    if (inst === 'sao') { const g = c.createGain(), off = Math.min(t + dur, end - 0.4); g.gain.value = v; g.gain.setValueAtTime(v, off); g.gain.setTargetAtTime(0, off, 0.08); end = Math.min(end, off + 0.6); s.connect(g); g.connect(P.lay[li]); }
    else s.connect(this.level(P, li, v));
    s.start(t); s.stop(end); this.notes++;
  }
  state() { return { mood: this.mood, L: +this.dir.L.toFixed(2), heat: +this.dir.heat.toFixed(2), players: [...this.players.values()].map(P => P.name + (P.on ? '' : '~') + (P.pad ? '+pad' : '')), notes: this.notes, bars: this.bars }; }
}
