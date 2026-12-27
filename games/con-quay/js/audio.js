// Tiếng: nạp sẵn mọi hiệu ứng, kho giọng có trần, nhạc và vòng lặp tách bus, dìm nhạc theo kịch bản (docs/SFX.md mục 4, 5).
import { BAN, ultTime, dashTime } from './data/banner.js';
import { PACKS } from './data/packs/index.js';
import { SURFACES, KINDS, build, rateOf, surface, onSurface } from './surface.js';
const V = new URL(import.meta.url).search;
const base = new URL('../audio/', import.meta.url).href;
let ctx, man, buses, noise = {}, bufs = {}, voices = [], last = {}, lastVar = {}, loops = {}, music = null, wantMusic = null;
const pref = { sfx: true, music: true, voice: true, subs: true, ...JSON.parse(localStorage.getItem('conquay.sound') || '{}') };
export const soundPref = pref;
pref.vol = { master: 1, music: 1, sfx: 1, voice: 1, ...pref.vol };
/** The ringside commentator is off until the player himself switches him on (owner, 27/12). `voice: true` in an old save came from our own default, so only `call`, written by the player's hand, counts. */
const wanted = () => pref.call === true || /[?&]voice=1/.test(globalThis.location?.search || ''); pref.voice = wanted() && pref.vol.voice > 0;
/** Âm lượng 0..1 của tổng, nhạc, hiệu ứng (js/ui/pc.js). Kéo nhạc hay hiệu ứng về 0 là tắt, kéo lên là bật. */
export function setVolume(k, v, hand = 0) { pref.vol[k] = v; if (k === 'voice') { if (hand) pref.call = v > 0; pref.voice = wanted() && v > 0; } else if (k !== 'master') pref[k] = v > 0; localStorage.setItem('conquay.sound', JSON.stringify(pref)); level(); }
function level() { if (!ctx) return; const t = ctx.currentTime, V = pref.vol; for (const [b, v] of [[buses.master, V.master], [buses.musicMute, pref.music ? V.music : 0], [buses.sfxMute, pref.sfx ? V.sfx : 0], [buses.voice, pref.voice ? V.voice : 0]]) b.gain.setTargetAtTime(v, t, 0.05); }
/** Dừng trận: tiếng quay tắt, nhạc lùi xuống; không đụng đường dìm theo kịch bản. */
export const onPause = new Set();
export function pauseSound(on) { for (const f of onPause) f(on); if (!ctx) return; const t = ctx.currentTime; buses.loopHold.gain.setTargetAtTime(on ? 0 : 1, t, 0.05); buses.musicHold.gain.setTargetAtTime(on ? 0.3 : 1, t, 0.12); }
export function setPref(k, v) { pref[k] = v; localStorage.setItem('conquay.sound', JSON.stringify(pref)); if (!ctx) return; level(); }
/** Đỡ mệt tai: tiếng lặp dày thì nhỏ dần rồi tự hồi, và 1/4 giây chỉ nhận chừng 4 tiếng thường. */
let heat = {}, crowd = [];
const tired = (name, at) => { const h = heat[name] ||= { v: 0, t: at }; h.v *= Math.exp(-Math.max(0, at - h.t) / 1.6); h.t = at; const k = Math.max(0.3, 1 / (1 + 0.45 * h.v)); h.v += 1; return k; };
const PRI = { routine: 1, feedback: 2, stinger: 4 };

async function load(file) {
  const r = await fetch(base + file + V, { priority: 'low' }); if (!r.ok) throw new Error('không tải được tiếng ' + file);
  return ctx.decodeAudioData(await r.arrayBuffer());
}
/** Gọi trong lần chạm đầu tiên của người chơi. */
export function unlock() { prime(); if (ctx.state !== 'running') ctx.resume(); all ||= base0.then(() => load1((k) => !/^ui_/.test(k))).then(() => { if (wantMusic) { const w = wantMusic; wantMusic = null; playMusic(w); } if (surface.key && !bufs.sf_tap) floor(surface.key); }); }
let all = null, base0 = null;
/** Dựng sẵn đường tiếng và nạp tiếng bấm trước lần chạm đầu, để chính cú chạm đó đã có tiếng. */
export function prime() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const G = (v = 1, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.12;
  const out = G(0.62, ctx.destination), master = G(pref.vol.master, lim); lim.connect(out);
  const sfxDuck = G(1, master), sfxMute = G(pref.sfx ? pref.vol.sfx : 0, sfxDuck), musicMute = G(pref.music ? pref.vol.music : 0, master), loopHold = G(1, sfxMute), musicHold = G(1, musicMute), voiceDuck = G(1, musicHold);
  buses = { master, sfxDuck, sfxMute, musicMute, loopHold, musicHold, voiceDuck, voice: G(pref.voice ? pref.vol.voice : 0, master), sfx: G(1, sfxMute), loop: G(1, loopHold), music: G(1, voiceDuck) };
  const e1 = ctx.createBiquadFilter(), e2 = ctx.createBiquadFilter(); e1.connect(e2); e2.connect(sfxMute); buses.hit = G(1, e1); buses.eq = [e1, e2]; tone(); // tiếng thép chung đi qua hai bộ lọc của mặt sân
  document.addEventListener('visibilitychange', () => { document.hidden ? ctx.suspend() : ctx.resume(); });
  base0 = fetch(base + 'manifest.json' + V).then((r) => r.json()).then((m) => { man = m; onSurface(floor); return load1((k) => /^ui_/.test(k)); });
}
/** Nạp hai tệp một lúc: hơn trăm tệp tiếng cùng xin một lượt thì tranh của màn đầu phải xếp hàng sau chúng. */
async function load1(ok) { const l = Object.entries(man).filter(([k]) => ok(k)).flatMap(([k, m]) => (m.files || [m.file]).map((f) => [k, m, f])), go = async () => { for (let x; (x = l.shift());) { const [k, m, f] = x; try { const b = await load(f); (bufs[k] ||= []).push({ b, off: lead(b, m) }); } catch (e) { console.warn(e.message); } } }; await Promise.all([go(), go()]); }
/** Bộ giải mã mp3 có thể chèn khoảng lặng đầu tệp; bù lại để tiếng rơi đúng khung hình. */
function lead(b, m) {
  if (m.loopStart != null) return 0;
  const d = b.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i += 4) pk = Math.max(pk, Math.abs(d[i]));
  let i = 0; while (i < d.length && Math.abs(d[i]) < pk * 0.1) i++;
  return Math.max(0, i / b.sampleRate - (m.onsetMs || 0) / 1000 - 0.002);
}
export function play(name, { vol = 1, rate = 1, pan = 0, delay = 0, vary = 0.04, cut = 0 } = {}) {
  const m = man?.[name], l = bufs[name]; if (!m || !l?.length || !pref.sfx) return; if (ctx.state !== 'running') { if (/^ui_/.test(name) && !delay) { const t = performance.now(); ctx.resume().then(() => performance.now() - t < 150 && play(name, { vol, rate, pan, vary })); } return; }
  const now = ctx.currentTime, at = now + delay;
  if (at - (last[name] || -9) < (m.minGapMs || 30) / 1000) return;
  voices = voices.filter((v) => v.end > now);
  if (m.group === 'surface') vol *= tired(name, at); else if (m.group !== 'ui' && m.group !== 'flow') { crowd = crowd.filter((x) => at - x < 0.25); if ((PRI[m.tier] || 2) < 4 && crowd.length >= 4) return; crowd.push(at); vol *= tired(name, at); }
  const same = voices.filter((v) => v.name === name), pri = PRI[m.tier] || 2;
  if (same.length >= (m.maxVoices || 2)) kill(same[0]);
  if (voices.length >= 24) { const v = voices.reduce((a, b) => (b.pri < a.pri || (b.pri === a.pri && b.t < a.t) ? b : a)); if (v.pri > pri) return; kill(v); }
  last[name] = at; globalThis.SFXLOG?.push([+at.toFixed(3), name, +(m.gain * vol).toFixed(3), +rate.toFixed(2)]);
  let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === lastVar[name]) i = (i + 1) % l.length; lastVar[name] = i;
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner?.();
  s.buffer = l[i].b; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = m.gain * vol;
  s.connect(g); if (p) { p.pan.value = Math.max(-0.5, Math.min(0.5, pan)); g.connect(p); p.connect(buses[HITS.has(name) ? 'hit' : 'sfx']); } else g.connect(buses[HITS.has(name) ? 'hit' : 'sfx']);
  s.start(at, l[i].off); if (cut) g.gain.setTargetAtTime(0, at + cut, 0.035);
  voices.push({ name, s, g, pri, t: at, end: at + s.buffer.duration / s.playbackRate.value }); return true;
}
// ── Mặt sân (js/surface.js): tiếng thép chung lọc theo chất liệu, dưới nó là thân vang của chính sân. Sân cũ không có bảng thì mọi tiếng như trước.
const HITS = new Set(['clash_light', 'clash_heavy', 'clash_crit', 'rim_scrape', 'landing', 'ring_out', 'wobble', 'metal_ring']); let laid = 0;
function tone() { const q = music?.name === 'music_battle' ? SURFACES[surface.key]?.eq : null; buses.eq.forEach((f, i) => { const [type, hz, Q, db] = q?.[i] || ['peaking', 1000, 1, 0]; f.type = type; f.frequency.value = hz; f.Q.value = Q; f.gain.value = db; }); }
/** Dựng tiếng của sân vừa nạp, mỗi loại một nhịp để không khựng hình. Lớp tiếng thật lấy từ tệp đã giải mã; chưa có tệp thì đợi nạp xong. */
async function floor(key) {
  const id = ++laid; tone(); if (key && !all) return; // chưa chạm màn hình lần nào: unlock() sẽ gọi lại
  for (const k of ['sf_amb', 'sf_roll']) { delete bufs[k]; loopStop(k); } if (!key) { for (const k in KINDS) delete bufs['sf_' + k]; return; }
  await all; const S = SURFACES[key], smp = (n) => { const b = bufs[n]?.[0]?.b; return b ? { d: b.getChannelData(0), sr: b.sampleRate } : null; };
  for (const [k, K] of [...Object.entries(KINDS), ['roll', { tier: 'ambience', maxVoices: 2, n: 1 }], ['amb', { tier: 'ambience', maxVoices: 1, n: 1 }]]) { if (!S.vol[k]) continue; const l = []; for (let v = 0; v < K.n; v++) { const g = build(key, k, rateOf(k), v, smp); let q, t = performance.now(); while (!(q = g.next()).done) if (performance.now() - t > 5) { await new Promise((r) => setTimeout(r)); if (id !== laid) return; t = performance.now(); } const b = ctx.createBuffer(1, q.value.length, rateOf(k)); b.copyToChannel(q.value, 0); l.push({ b, off: 0 }); await new Promise((r) => setTimeout(r)); if (id !== laid) return; } man['sf_' + k] = { gain: S.vol[k], group: 'surface', tier: K.tier, maxVoices: K.maxVoices, minGapMs: K.minGapMs || 0 }; bufs['sf_' + k] = l; }
  ambient();
}
/** Bộ lọc và tiếng nền của mặt sân chỉ có trong trận (nhạc trận đang chạy); ra xưởng thì tiếng thép trở lại như thường. */
function ambient() { tone(); if (music?.name === 'music_battle' && bufs.sf_amb) loopSet('sf_amb', 'sf_amb'); else loopStop('sf_amb'); }
function kill(v) { const t = ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.006); try { v.s.stop(t + 0.03); } catch {} v.end = 0; }
function startLoop(name, bus, vol) {
  const m = man[name], b = bufs[name]?.[0]?.b; if (!b) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true;
  const a = m.loopStart ?? 0, z = m.loopEnd ?? b.duration; s.loopStart = a; s.loopEnd = z;
  g.gain.value = 0; s.connect(g); g.connect(buses[bus]); s.start(0, a); g.gain.setTargetAtTime(m.gain * vol, ctx.currentTime, 0.15);
  return { s, g, m };
}
export function loopSet(key, name, { vol = 1, rate = 1 } = {}) {
  if (name === 'spin' && bufs.sf_roll && /^s\d$/.test(key)) { loopSet('r' + key, 'sf_roll', { vol: vol * 1.15, rate: 0.8 + rate * 0.22 + (key === 's1' ? 0.05 : 0) }); vol *= 0.75; } // trong trận: mũi quay miết lên mặt sân, quạt gió lùi lại
  if (!man || !bufs[name]) return; const l = (loops[key] ||= startLoop(name, 'loop', 0)); if (!l) return;
  const t = ctx.currentTime; l.g.gain.setTargetAtTime(l.m.gain * vol, t, 0.05); l.s.playbackRate.setTargetAtTime(rate, t, 0.05);
}
export function loopStop(key) { if (loops['r' + key]) loopStop('r' + key); const l = loops[key]; if (!l) return; delete loops[key]; l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); l.s.stop(ctx.currentTime + 0.4); }
export function playMusic(name) {
  if (!man || !bufs[name]) { wantMusic = name; return; }
  if (music?.name === name) return;
  if (music) { music.g.gain.setTargetAtTime(0, ctx.currentTime, 0.17); music.s.stop(ctx.currentTime + 1.2); music = null; }
  if (name) { music = startLoop(name, 'music', 1); if (music) music.name = name; }
  ambient();
}
/** Dìm nhạc và vòng lặp: db âm, xuống nhanh, giữ, rồi lên lại. */
export function duck(musicDb, loopDb, hold, up = 0.6, down = 0.08) {
  if (!ctx) return; const t = ctx.currentTime;
  for (const [b, db] of [[buses.music, musicDb], [buses.loop, loopDb]]) { const g = b.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(10 ** (db / 20), t + down); g.setValueAtTime(10 ** (db / 20), t + down + hold); g.linearRampToValueAtTime(1, t + down + hold + up); }
}

/** For js/ui/voice.js: the voice's own bus, and the dip of the music under it (its own node, so a scripted duck() never fights with it). */
export const voiceOut = () => (ctx ? { ctx, bus: buses.voice, dip: (db, sec) => { const g = buses.voiceDuck.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(10 ** (db / 20), t + sec); },
  /** All effects step back while a call is spoken from t0 to t1; at `hit` (the blow the call is about) they come up for a moment, so that the blow is still felt. */
  under: (t0, t1, hit) => { const g = buses.sfxDuck.gain; g.cancelScheduledValues(t0); g.setTargetAtTime(UNDER.call, t0, 0.02); if (hit != null) { g.setTargetAtTime(UNDER.hit, Math.max(t0, hit - 0.015), 0.004); g.setTargetAtTime(UNDER.after, hit + UNDER.sec, 0.02); } g.setTargetAtTime(1, t1, 0.09); },
  free: () => { const g = buses.sfxDuck.gain; g.cancelScheduledValues(0); g.setTargetAtTime(1, ctx.currentTime, 0.05); } } : null);
const UNDER = { call: 0.4, hit: 0.56, after: 0.3, sec: 0.05 };

// ── Nối sự kiện trận đấu với tiếng. `bx`: vị trí ngang -1..1.
const CRY = { 'chu-tuoc': 'beast_bird', 'thanh-long': 'beast_dragon', 'bach-ho': 'beast_tiger', 'huyen-vu': 'beast_tortoise', 'cuu-vi-ho': 'beast_fox', thep: 'clash_crit' };
const ELS = { lua: 'el_fire', set: 'el_thunder', gio: 'el_wind', dat: 'el_earth', am: 'el_shadow', doc: 'el_shadow' };
const HIT = { 'chu-tuoc': 'ult_phoenix', 'thanh-long': 'ult_dragon', 'bach-ho': 'ult_tiger', 'huyen-vu': 'ult_mountain' };
/** Sự kiện đánh thẳng một tiếng: [tiếng, to, cao độ]. */
const EV = { freeze: ['st_freeze', 0.9, 1], thaw: ['st_thaw', 0.8, 1], stun: ['st_stun', 0.9, 1], evade: ['st_evade', 1, 1], block: ['st_block', 1, 1], double: ['st_double', 0.9, 1], edge: ['st_edge', 1, 1], partbreak: ['st_break', 1, 1], cling: ['st_cling', 0.85, 1] };
const FX = {
  'ember-bite': ['f_chomp', 0.55, 1.3], 'rubber-grind': ['rim_scrape', 0.5, 0.6], balls: ['ui_snap', 0.6, 1.6], firecracker: ['f_cracker', 0.55, 1.1], 'firecracker-last': ['burst', 0.9, 1.1], 'forge-glow': ['el_fire', 0.5, 0.8], 'phoenix-open': ['beast_bird', 0.7, 1.15], flint: ['rim_scrape', 0.6, 1.4],
  'rod-spark': ['el_thunder', 0.35, 1.6], 'pulse-cut': ['st_double', 0.77, 1.15], magnet: ['el_shadow', 0.5, 1.5], 'rail-charge': ['rail_dash', 0.8, 1.1], 'rail-hit': ['el_thunder', 0.9, 1], 'fuse-blow': ['el_thunder', 0.8, 1.3],
  gust: ['el_wind', 0.9, 0.75], 'triple-claw': ['st_double', 0.77, 1], upper: ['el_wind', 0.8, 0.95], 'combo-slash': ['st_double', 0.88, 0.95], flute: ['heal', 0.6, 1.3],
  drum: ['f_drum', 0.55, 1], 'drum-wave': ['f_drum', 1, 0.85], 'tile-crack': ['f_glass', 0.77, 1.3], 'tile-break': ['f_glass', 0.55, 1], 'shell-up': ['shield_up', 0.8, 0.85], 'stone-grow': ['el_earth', 0.25, 1.5], stake: ['f_wood', 0.55, 0.7], root: ['el_earth', 0.35, 1.2],
  mirror: ['f_glass', 0.55, 1.45], mist: ['f_steam', 0.55, 0.65], hourglass: ['el_shadow', 0.7, 1.2], 'mask-red': ['clash_light', 0.6, 0.8], 'mask-white': ['shield_up', 0.5, 1.2], 'mask-black': ['el_shadow', 0.5, 1.1],
  saw: ['rim_scrape', 0.7, 1.2], hammer: ['clash_crit', 0.8, 0.8], coin: ['f_coins', 0.88, 1.1], spring: ['f_boing', 0.77, 1], jelly: ['f_goo', 0.55, 1.15], screw: ['rim_scrape', 0.45, 0.8], mercury: ['f_water', 0.55, 0.75],
  rip: ['launch_rip', 0.5, 1.5], rivet: ['ui_snap', 0.6, 1.5], splash: ['f_water', 0.55, 1], 'bat-bite': ['f_chomp', 0.55, 1.4], skid: ['f_motor', 0.61, 1.15], pinwheel: ['f_boing', 0.55, 1.6], ratchet: ['ui_snap', 0.6, 0.85], thud: ['f_drum', 0.66, 1.1], 'pulse-tap': ['el_thunder', 0.3, 1.7], halo: ['shield_up', 0.5, 1.3], 'feather-shot': ['launch_rip', 0.4, 1.6],
  'offbeat': ['f_drum', 0.7, 1.35], 'coin-tap': ['f_coins', 0.7, 1.25], 'counter': ['f_wood', 0.7, 1.15], 'mill': ['f_motor', 0.7, 1.2], 'frost': ['st_freeze', 0.7, 1.2], 'rail-dash': ['rail_dash', 0.7, 1.1],
  beat: ['f_drum', 1, 1.5], tighten: ['f_whip', 0.55, 1.45], cicada: ['f_cracker', 0.66, 1.6], 'tire-worn': ['rim_scrape', 0.5, 0.7], morph: ['ui_snap', 0.8, 0.9], 'sword-entry': ['el_wind', 1, 0.8], 'grinder-entry': ['grind', 0.9, 1], 'sky-drop': ['el_earth', 1, 0.8], revolver: ['f_cracker', 0.55, 1.25],
  'grape-burst': ['burst', 1, 0.9], 'roly-poly': ['f_boing', 0.99, 0.75], steam: ['f_steam', 1, 1], 'demon-rage': ['beast_tiger', 0.8, 0.8],
};
for (const k of PACKS) Object.assign(FX, k.sfx);
export const addSfx = (o) => Object.assign(FX, o);
const P = play;
let fxAt = -9, ultAt = -9;
/** Tiếng đi cùng hình: `e.g` là mức mở van của battle.js. Hình không diễn thì tiếng im; món đang diễn trọn (`e.hero`) kêu to, đòn lặp kêu nhỏ và cách nhau. */
export function battleSound(e, bx = 0, speed = 1) {
  if (!man || e.g === 0) return;
  switch (e.k) {
    case 'clash': { const k = Math.min(1, e.power / 2.2), n = e.power > 2.05 ? 'clash_crit' : e.heavy ? 'clash_heavy' : 'clash_light'; const S = SURFACES[surface.key], on = P(n, { vol: (0.72 + 0.28 * k) * (S ? S.dry : 1), rate: 1.03 - 0.06 * k, pan: bx * 0.5, cut: S && n !== 'clash_crit' ? S.cut : 0 }); if (S && on) P(n === 'clash_crit' ? 'sf_crit' : e.heavy ? 'sf_hit' : 'sf_tap', { vol: 0.75 + 0.25 * k, rate: 1.02 - 0.04 * k, pan: bx * 0.5, vary: 0.02 }); if (n === 'clash_crit') duck(-4, -2, 0.25); if (e.heavy && !S) P('metal_ring', { vol: 0.5, pan: bx * 0.5 }); break; }
    case 'grind': P('rim_scrape', { vol: 0.4, rate: 1.25, pan: bx }); break;
    case 'wall': { const v = Math.min(1, 0.4 + e.v * 0.3), S = SURFACES[surface.key]; P('rim_scrape', { vol: S ? v * 0.6 : v, pan: bx }); if (S) P('sf_wall', { vol: v, pan: bx, vary: 0.02 }); break; }
    case 'rail': P('rail_dash', { pan: bx }); break;
    case 'land': { const v = Math.min(1, 0.4 + e.v * 0.2); P('landing', { vol: v * (SURFACES[surface.key]?.dry || 1), pan: bx }); P('sf_land', { vol: v, pan: bx, vary: 0.02 }); break; }
    case 'shieldbreak': P('burst', { vol: 0.45, rate: 1.5, pan: bx }); break;
    case 'notch': P('ui_snap', { vol: 1, rate: 0.6, pan: bx }); P('clash_light', { vol: 0.5, rate: 1.4 }); break;
    case 'shield': if (e.n >= 8) P('shield_up', { vol: 0.6, pan: bx }); break;
    case 'repair': case 'spin': if (e.n >= 5) P('heal', { vol: 0.6, pan: bx }); break;
    case 'bolt': P('el_thunder', { vol: 0.75, pan: bx }); break;
    case 'shot': { const q = { mini: ['launch_rip', 1.4], tua: ['el_wind', 1.6], dart: ['launch_rip', 1.7], cannon: ['burst', 0.8], missile: ['el_fire', 1], rocket: ['el_fire', 1.2] }[e.kind] || [ELS[e.el] || 'el_wind', 1.4]; P(q[0], { vol: 0.5, rate: q[1], pan: bx }); }; break;
    case 'low': P('wobble', { vol: 0.8, pan: bx }); break;
    case 'combo': case 'fx': { const f = FX[e.k === 'fx' ? e.name : e.shown ? e.id : '']; /* tuyệt kỹ: chỉ kêu khi battle.js có diễn hình */ if (!f) break;
      const t = ctx.currentTime, big = e.k === 'combo' || e.hero !== false; if (!big && t - fxAt < 0.14) break; fxAt = t; P(f[0], { vol: big ? Math.max(0.8, f[1]) : f[1] * 0.6, rate: f[2], pan: bx * 0.6 }); break; }
    case 'ult': { // dải tên chiêu đập vào ở khung đầu, thú kêu lúc trồi lên, tiếng nạp dâng (dài 1,4 giây) lên đỉnh đúng lúc trúng. Giờ: banner.js + quãng lao (DASH, lần sau 0,8 lần)
      const T = ultTime(e.first !== false, e.core, speed), hit = T + dashTime(e.core, e.first !== false) / Math.max(1, speed); ultAt = ctx.currentTime; duck(-14, -40, hit * 0.8); P('ult_cutin', { vary: 0 }); P('ult_charge', { rate: Math.max(1, Math.min(2.2, 1.4 / hit)), delay: Math.max(0, hit - 1.4), vary: 0 }); P(CRY[e.core], { delay: e.first !== false ? BAN.full / Math.max(1, speed) : T * 0.55, vary: 0 }); break; }
    case 'ulthit': if (e.last && HIT[e.core]) { duck(-9, -12, 0.7); P(HIT[e.core], { vary: 0, pan: bx * 0.3 }); } else P(ELS[e.el] || 'el_earth', { vol: 0.8, rate: 1.15, pan: bx * 0.5 }); if (e.last) P('clash_crit', { vol: HIT[e.core] ? 0.55 : 0.95 }); break;
    case 'poison': if (e.n >= 2) P('st_poison', { vol: Math.min(1, 0.55 + e.n * 0.05), pan: bx }); break;
    case 'clonehit': if (ctx.currentTime - ultAt < 2) { ultAt = -9; duck(-9, -12, 0.5); P('el_shadow', { vol: 1, rate: 0.95 }); P('clash_crit', { vol: 0.55 }); } /* cú cắn đầu là đòn của chính con cáo */ else P('el_wind', { vol: 0.5, rate: 1.4 }); break;
    case 'meteor': P('el_earth', { vol: 0.5, rate: 0.6 }); break;
    case 'wallbreak': P('burst', { vol: 1, rate: 0.8 }); break;
    case 'ko': duck(-20, -60, 2.6); P('ko_boom', { vary: 0 }); if (e.how === 'burst') P('burst', { delay: 0.18 }); else if (e.how === 'out') { P('ring_out', { delay: 0.15 }); P('sf_out', { delay: 0.12, vary: 0 }); } else P('wobble', { delay: 0.1 }); P('crowd_cheer', { delay: 0.5 }); break;
    default: { const q = EV[e.k]; if (q) P(q[0], { vol: q[1], rate: q[2], pan: bx * 0.6 }); }
  }
}
