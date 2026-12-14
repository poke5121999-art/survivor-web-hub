// M8 audio: the mixer's rules and the music's score, as plain data and pure functions (no WebAudio here, so Node tests
// read them; client/audio.js and client/music.js play them).
//   · buses: Master → { music, sfx, amb, ui }, each with its own slider in Cài đặt (settings keys below), persisted with
//     the other settings. Every sound of the game is routed to exactly one bus (busOfSound).
//   · ducking: heavy hits lower the music for a moment (FEEDBACK §1: W3+ hits -6 dB for 500 ms, a hard break -3 dB 300 ms)
//   · the music director: which mood plays (day/village pentatonic, night and cave minor, drums for a boss fight), with
//     hysteresis and a dwell time so a cave mouth or dusk does not flap between two moods, and an intensity 0..1 that
//     brings in the stems (pad, melody, accompaniment, drums)
//   · the score: a bar at a time from a seeded random walk on the mood's scale (đàn tranh, sáo trúc, trống, mõ, chiêng)

export const BUSES = ['music', 'sfx', 'amb', 'ui'];
// bus → settings key (settings.js DEFAULTS); 'volume' stays the master
export const BUS_SETTING = { music: 'music', sfx: 'sfx', amb: 'amb', ui: 'uiVol' };
export const BUS_DEFAULT = { music: 0.5, sfx: 1, amb: 1, ui: 1 };
const clamp01 = v => (v > 1 ? 1 : v > 0 ? v : 0);
// the gain of a bus from the settings (missing or broken values fall back to the default)
export function busLevel(settings, name) {
  const k = BUS_SETTING[name]; if (!k) return 0;
  const v = settings ? settings[k] : undefined; return Number.isFinite(v) ? clamp01(v) : BUS_DEFAULT[name];
}
// the bus of a named sound (feedback.js SOUNDS ids and the action registry): interface clicks on the UI bus, the rest is SFX
const UI_SOUNDS = new Set(['ui.open', 'ui.hotbar', 'journal.page', 'craft.done']);
export function busOfSound(id) { return UI_SOUNDS.has(id) || /^ui\./.test(id) ? 'ui' : 'sfx'; }

// ducking of the music bus: [dB, hold ms] per action (FEEDBACK §1 'Ducking', table rows mob.hit.heavy, boss.hit, block.break.hard)
export const DUCK = { 'mob.hit.crit': [-6, 500], 'boss.hit': [-6, 500], 'player.hurt': [-6, 500], 'boss.attack.impact': [-6, 500], 'boss.storm.dive': [-6, 500], 'boss.train.derail': [-6, 500], 'block.break.hard': [-3, 300] };
export const duckGain = db => Math.pow(10, db / 20);
// combat heat added by an action (decays over ~10 s); drives the music's intensity
export const HEAT = { 'mob.hit': 0.12, 'mob.hit.crit': 0.2, 'boss.hit': 0.15, 'player.hurt': 0.25, 'mob.kill': 0.05, 'mob.rustbot.attack': 0.15 };

// ---- moods ---------------------------------------------------------------------------------------------------------
// tonic: MIDI of scale degree 0. scale: semitones of the mode. Day is the northern 'điệu Bắc' pentatonic (D E G A B),
// night the 'điệu Nam' minor pentatonic (D F G A C, with the bends 'nhấn' on F and C), the cave a darker pentatonic with
// a flat second (D Eb G A C), the boss fight D phrygian over drums ('trống dồn').
export const MOODS = {
  day:   { bpm: 84,  tonic: 62, scale: [0, 2, 5, 7, 9],         xfade: 4,   pad: 'pad_day' },
  night: { bpm: 64,  tonic: 62, scale: [0, 3, 5, 7, 10],        xfade: 5,   pad: 'pad_night', bend: true },
  cave:  { bpm: 54,  tonic: 50, scale: [0, 1, 5, 7, 10],        xfade: 3.5, pad: 'pad_cave' },
  boss:  { bpm: 132, tonic: 50, scale: [0, 1, 3, 5, 7, 8, 10],  xfade: 1.5, pad: 'pad_boss' },
};
export const MOOD_NAMES = Object.keys(MOODS);
export const LAYERS = ['pad', 'mel', 'acc', 'perc'];
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// stem gains of a mood at intensity L (0..1), written into out[LAYERS index]
export function layerGains(mood, L, out = [0, 0, 0, 0]) {
  if (mood === 'day')        { out[0] = 0.75; out[1] = 1;   out[2] = smooth(0.15, 0.55, L) * 0.8; out[3] = smooth(0.4, 0.85, L) * 0.9; }
  else if (mood === 'night') { out[0] = 0.85; out[1] = 0.9; out[2] = smooth(0.3, 0.7, L) * 0.6;  out[3] = smooth(0.5, 1, L) * 0.7; }
  else if (mood === 'cave')  { out[0] = 1;    out[1] = 0.8; out[2] = smooth(0.35, 0.8, L) * 0.5; out[3] = smooth(0.5, 1, L) * 0.6; }
  else if (mood === 'boss')  { out[0] = 0.8;  out[1] = 0.55 + 0.45 * L; out[2] = 1; out[3] = 0.75 + 0.25 * L; }
  else { out[0] = out[1] = out[2] = out[3] = 0; }
  return out;
}

// ---- the director --------------------------------------------------------------------------------------------------
// scene: { night 0..1, cave 0..1 (enclosure), boss 0 = no fight, else 0.5..1 by phase, dead, heat } → mood + intensity.
// Hysteresis: a cave is entered above 0.6 and left below 0.3; night starts above 0.55 and ends below 0.4. A new mood must
// be wanted for SETTLE seconds, and the current one is held at least DWELL seconds before a calmer one may follow (a boss
// fight and death act at once; leaving a fight waits for the dwell).
export const DWELL = 6, SETTLE = 1.5;
export class MusicDirector {
  constructor() { this.mood = null; this.held = 0; this.L = 0; this.heat = 0; this.inCave = false; this.isNight = false; this.pend = null; this.pendT = 0; }
  want(s) {
    if (s.dead) return 'silent';
    if (s.boss > 0) return 'boss';
    this.inCave = this.inCave ? s.cave > 0.3 : s.cave > 0.6;
    this.isNight = this.isNight ? s.night > 0.4 : s.night > 0.55;
    return this.inCave ? 'cave' : this.isNight ? 'night' : 'day';
  }
  // dt seconds; returns the mood to play now
  update(dt, s) {
    this.held += dt; this.heat = Math.max(0, this.heat - dt * 0.09);
    const w = this.want(s); if (w !== this.pend) { this.pend = w; this.pendT = 0; } else this.pendT += dt;
    if (w !== this.mood && (this.mood === null || w === 'boss' || w === 'silent' || (this.held >= DWELL && this.pendT >= SETTLE))) { this.mood = w; this.held = 0; }
    const target = this.mood === 'boss' ? Math.max(0.6, s.boss) : Math.min(1, this.heat);
    this.L += (target - this.L) * (1 - Math.exp(-dt * (target > this.L ? 1.5 : 0.25)));   // up fast, down slowly
    return this.mood;
  }
  addHeat(a) { this.heat = Math.min(1.2, this.heat + a); }
}

// ---- the score -----------------------------------------------------------------------------------------------------
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// MIDI of degree d of a mood (d may run past one octave, and below 0)
export function degMidi(M, d) { const n = M.scale.length, o = Math.floor(d / n); return M.tonic + 12 * o + M.scale[((d % n) + n) % n]; }
// rhythms of one 4/4 bar: [start beat, length in beats]
const RHY = [
  [[0, 1], [1, 0.5], [1.5, 0.5], [2, 2]],
  [[0, 1.5], [1.5, 0.5], [2, 1], [3, 1]],
  [[0, 0.5], [0.5, 0.5], [1, 1], [2, 0.5], [2.5, 0.5], [3, 1]],
  [[0, 3], [3, 1]],
  [[0, 2], [2, 1], [3, 1]],
  [[0.5, 0.5], [1, 1], [2, 1.5], [3.5, 0.5]],
];
const SLOW = [[[0, 4]], [[0, 3], [3, 1]], [[0, 2], [2, 2]], [[1, 3]]];
const END_Q = [[0, 1], [1, 1], [2, 2]];   // the last bar of a phrase: three notes, the last one long
// one bar: a list of events { t (beats), inst, midi, dur (beats), vel 0..1, layer, bend (semitones, optional), grace }
// st: the mood's running state (melody degree, phrase plan), kept by the caller between bars
export function composeBar(mood, bar, rnd, L, st) {
  const M = MOODS[mood], ev = []; if (!M) return ev;
  const n = M.scale.length;
  st.deg ??= n; st.plan ??= 0;
  const pb = bar % 4, phrase = Math.floor(bar / 4);
  const push = (t, inst, midi, dur, vel, layer, extra) => { const e = { t, inst, midi, dur, vel, layer }; if (extra) Object.assign(e, extra); ev.push(e); };
  const walk = (lo, hi) => { const r = rnd(); let s = r < 0.16 ? 0 : r < 0.72 ? 1 : r < 0.92 ? 2 : 3; if (rnd() < 0.5) s = -s; let d = st.deg + s; if (d < lo || d > hi) d = st.deg - s; st.deg = Math.max(lo, Math.min(hi, d)); return st.deg; };
  if (mood === 'day' || mood === 'night') {
    const night = mood === 'night';
    // the phrase plan, a cycle of six phrases: tranh / tranh with sáo answering / sáo / tranh / rest / sparse
    const role = (phrase + (st.plan | 0)) % 6;
    const lo = 1, hi = 2 * n - 1;
    if (role !== 4) {
      const lead = role === 2 ? 'sao' : 'tranh', sparse = role === 5 || (night && role === 3);
      let rh = pb === 3 ? END_Q : (lead === 'sao' || sparse ? SLOW : RHY)[Math.floor(rnd() * (lead === 'sao' || sparse ? SLOW : RHY).length)];
      if (night && lead === 'tranh' && pb !== 3 && rnd() < 0.5) rh = SLOW[Math.floor(rnd() * SLOW.length)];
      for (let i = 0; i < rh.length; i++) {
        const [t, d] = rh[i], last = pb === 3 && i === rh.length - 1;
        let deg = walk(lo, hi);
        if (last) { deg = st.deg = phrase % 2 ? n : 3; }   // a question ends on the fifth, the answer on the tonic
        const vel = (t === 0 ? 0.9 : t % 1 === 0 ? 0.75 : 0.6) * (sparse ? 0.8 : 1) * (0.9 + rnd() * 0.2);
        const extra = {};
        if (lead === 'tranh' && d >= 1.5 && rnd() < (night ? 0.55 : 0.25)) extra.bend = night && (M.scale[((deg % n) + n) % n] === 3 || M.scale[((deg % n) + n) % n] === 10) ? 1 : 2;   // nhấn: the string pressed after the pluck
        if (lead === 'tranh' && rnd() < 0.18 && t >= 0.25) push(t - 0.12, 'tranh', degMidi(M, deg + 1), 0.12, vel * 0.55, 'mel');   // láy: a grace note from above
        push(t, lead, degMidi(M, deg) + (lead === 'sao' ? 12 : 0), d, vel, 'mel', extra.bend ? extra : null);
      }
      if (role === 1 && pb >= 2) {   // the sáo answers in the second half of the phrase, an octave up, long notes
        const d = pb === 2 ? walk(lo, hi) : n + (rnd() < 0.5 ? 2 : 0);
        push(pb === 2 ? 1 : 0, 'sao', degMidi(M, d) + 12, pb === 2 ? 3 : 4, 0.6, 'mel');
      }
    }
    // accompaniment: low tranh, tonic / fifth / octave broken on eighths (day) or quarters (night); the root moves every two bars
    const roots = night ? [0, 0, -2, 1] : [0, 0, 2, 3], root = roots[Math.floor(bar / 2) % 4];
    const pat = night ? [[0, 0], [1, 3], [2, 5], [3, 3]] : [[0, 0], [0.5, 3], [1, 5], [1.5, 3], [2, 0], [2.5, 3], [3, 5], [3.5, 6]];
    for (const [t, k] of pat) push(t, 'tranh', degMidi(M, root + k - n), night ? 1 : 0.5, (t === 0 ? 0.55 : 0.38) * (0.9 + rnd() * 0.2), 'acc');
    // drums: trống cơm (low 'tùng' / high 'tình') and mõ
    const tc = night ? [[0, 'tcLo', 0.8], [2.5, 'tcHi', 0.5]] : [[0, 'tcLo', 0.9], [1.5, 'tcHi', 0.6], [2, 'tcLo', 0.7], [3, 'tcHi', 0.65], [3.5, 'tcHi', 0.4]];
    for (const [t, k, v] of tc) push(t, k, 0, 0.5, v, 'perc');
    for (let t = 0.5; t < 4; t += 1) if (rnd() < (night ? 0.3 : 0.6)) push(t, 'mo', 0, 0.25, 0.35 + rnd() * 0.2, 'perc');
    if (pb === 3 && phrase % 2 === 1) push(3.5, 'phach', 0, 0.25, 0.5, 'perc');
  } else if (mood === 'cave') {
    // sparse: one low tranh note or a bell drop now and then, long silences, the drone holds it together
    if (rnd() < 0.55) { const deg = walk(0, n + 2); push(rnd() < 0.5 ? 0 : 2, 'tranh', degMidi(M, deg), 3, 0.7, 'mel', rnd() < 0.3 ? { bend: 1 } : null); }
    if (rnd() < 0.3) push(1 + Math.floor(rnd() * 3), 'chuong', degMidi(M, 2 * n + Math.floor(rnd() * n)), 2, 0.4 + rnd() * 0.2, 'mel');
    if (pb === 0) push(0, 'tranh', degMidi(M, 0), 4, 0.45, 'acc');
    if (pb === 0 && phrase % 2 === 0) push(0, 'trongCai', 0, 2, 0.5, 'perc');
    if (pb === 2) push(2, 'trongCai', 0, 2, 0.35, 'perc');
  } else if (mood === 'boss') {
    // trống dồn: the big drum on 1 and 3, trống cơm on the off-beats, a roll that speeds up into every fourth bar, a gong on bar 1
    push(0, 'trongCai', 0, 1, 1, 'perc'); push(2, 'trongCai', 0, 1, 0.85, 'perc');
    for (let t = 0.5; t < 4; t += 1) push(t, 'tcHi', 0, 0.5, 0.7, 'perc');
    if (pb === 3) { let t = 2; for (let k = 0; t < 4; k++) { push(t, 'tcLo', 0, 0.25, 0.5 + 0.5 * (t - 2) / 2, 'perc'); t += Math.max(0.125, 0.5 - k * 0.07); } }   // dồn: faster and louder
    else for (let t = 0.25; t < 4; t += 0.5) if (rnd() < 0.35 + 0.4 * L) push(t, 'mo', 0, 0.25, 0.3, 'perc');
    if (pb === 0 && phrase % 2 === 0) push(0, 'chieng', 0, 4, 0.85, 'perc');
    // ostinato: low tranh on eighths, D D F D G D Eb D (phrygian), the accent on the beat
    const ost = [0, 0, 2, 0, 3, 0, 1, 0], up = phrase % 4 === 2 ? 3 : 0;
    for (let i = 0; i < 8; i++) push(i * 0.5, 'tranh', degMidi(M, ost[i] + up), 0.5, i % 2 ? 0.5 : 0.8, 'acc');
    // melody: sáo cries over the top every other phrase, tranh runs in sixteenths now and then
    if (phrase % 2 === 1) { const rh = pb === 3 ? END_Q : SLOW[Math.floor(rnd() * SLOW.length)]; for (const [t, d] of rh) push(t, 'sao', degMidi(M, walk(n, 2 * n + 2)) + 12, d, 0.75, 'mel'); }
    else if (rnd() < 0.3 + 0.5 * L) { let d = n + Math.floor(rnd() * n); for (let i = 0; i < 8; i++) { push(2 + i * 0.25, 'tranh', degMidi(M, d), 0.25, 0.55 + i * 0.04, 'mel'); d += rnd() < 0.75 ? 1 : -1; } }
  }
  return ev;
}
// instruments of the kit, and the MIDI notes they are rendered at (every third semitone: playback shifts at most 1.5)
export const TRANH_NOTES = [38, 41, 44, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 83, 86];
export const SAO_NOTES = [68, 71, 74, 77, 80, 83, 86, 89, 92, 95];
export const DRUMS = ['tcLo', 'tcHi', 'trongCai', 'mo', 'chieng', 'phach'];
export const CHUONG_MIDI = 84;   // the small bell is rendered once and pitched by playback rate
// the rendered note nearest to midi, and the playback rate that makes it midi
export function nearestNote(list, midi) { let b = list[0]; for (const m of list) if (Math.abs(m - midi) < Math.abs(b - midi)) b = m; return b; }
export const rateOf = (from, to) => Math.pow(2, (to - from) / 12);
