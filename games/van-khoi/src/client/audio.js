// Procedural sound: every effect is synthesised with WebAudio (noise bursts through filters, short tones).
// Materials: stone, wood, soil, grass/plants, sand/gravel, glass-like, water. Ambience: wind by day, crickets at night.
import { BUSES, BUS_DEFAULT, busLevel, DUCK, HEAT, duckGain } from './audio-mix.js?v=20261223a';
import { Kit, Music } from './music.js?v=20261223a';
const ROOM_SFX = [0.08, 0.34], ROOM_MUS = [0.1, 0.2];   // reverb send of the sfx / music bus: open sky + extra in a cave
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
// M8 mixer: Master (the 'volume' slider) → low-pass → limiter → ceiling, fed by four buses with their own sliders:
//   music (→ duck → master), sfx, amb, ui; plus a room reverb: `reverbSend` → two convolvers (outdoor short, cave long and
//   dark, impulse responses generated in client/music.worker.js) crossfaded by the enclosure (uCave), → master. The sfx
//   and music buses send to it, more in a cave. Other modules route through `bus(name)` and `reverbSend`.
export class Audio {
  constructor() { this.ctx = null; this.volume = 0.8; this.amb = null; this.levels = { ...BUS_DEFAULT }; this.buses = null; this.reverbSend = null; this.kit = null; this.music = null; this.cave = 0; this.boss = 0; this.dead = false; this.night = 0; }
  // the input GainNode of a bus: 'music' | 'sfx' | 'amb' | 'ui'; null before start() (no AudioContext yet)
  bus(name) { return this.buses ? this.buses[name] || null : null; }
  out(name) { return this.buses ? this.buses[name] : this.master; }
  // bus levels from the settings (busLevel: settings.music / sfx / amb / uiVol, 0..1); works before start() too
  setLevels(settings) {
    for (const b of BUSES) this.levels[b] = busLevel(settings, b);
    if (!this.buses) return;
    for (const b of BUSES) this.buses[b].gain.value = this.levels[b];
    if (this.music) this.music.setVolume(this.levels.music);
  }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ctx = new C(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume;
    this.buses = {}; for (const b of BUSES) { const g = this.ctx.createGain(); g.gain.value = this.levels[b]; this.buses[b] = g; }
    this.buses.sfx.connect(this.master); this.buses.amb.connect(this.master); this.buses.ui.connect(this.master);
    this.duckG = this.ctx.createGain(); this.buses.music.connect(this.duckG); this.duckG.connect(this.master);   // ducking acts after the slider
    this.room();
    // a limiter on the bus: 30 breaks at once no longer clip at 0 dBFS (render audit #22)
    const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 3; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    // ceiling about -3 dBFS: the compressor squeezes everything over -12 dB at 20:1, then a fixed -3 dB trim leaves headroom
    // for the few transients that slip through its 1 ms attack (coordinator review: crit peaked at 0 dBFS)
    const ceil = this.ctx.createGain(); ceil.gain.value = 0.708;
    // one low-pass on the master bus: wide open on land, closed to ~500 Hz while the camera is underwater (everything is muffled at once)
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 22000; lp.Q.value = 0.6; this.lp = lp; this._under = false;
    this.master.connect(lp); lp.connect(lim); lim.connect(ceil); ceil.connect(this.ctx.destination); this.limiter = lim; this.output = ceil;   // the last node before the speakers (meters tap it)
    const n = this.ctx.sampleRate; this.noise = this.ctx.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.ambience();
    this.music = new Music(this); this.music.setVolume(this.levels.music);
  }
  // the room: reverbSend → outdoor / cave convolvers (sends crossfaded by the enclosure) → master; sfx and music send to it
  room() {
    const c = this.ctx; this.kit = new Kit(c);
    this.reverbSend = c.createGain(); const ret = c.createGain(); ret.connect(this.master);
    const conv = {}, send = {};
    for (const k of ['outdoor', 'cave']) { conv[k] = c.createConvolver(); send[k] = c.createGain(); send[k].gain.value = k === 'cave' ? 0 : 1; this.reverbSend.connect(send[k]); send[k].connect(conv[k]); conv[k].connect(ret); }
    this.rv = { conv, send, sfx: c.createGain(), mus: c.createGain(), c: -1 };
    this.buses.sfx.connect(this.rv.sfx); this.rv.sfx.connect(this.reverbSend); this.duckG.connect(this.rv.mus); this.rv.mus.connect(this.reverbSend);
    this.setRoom(0, true);
    this.kit.need(['ir_outdoor', 'ir_cave'], true, (key, b) => { conv[key.slice(3)].buffer = b; });
  }
  // enclosure 0 (open sky) .. 1 (deep cave): the sends glide over ~0.6 s; only acts on a change of 0.03 or more
  setRoom(cave, now = false) {
    const R = this.rv; if (!R || (!now && Math.abs(cave - R.c) < 0.03)) return; R.c = cave;
    const t = this.ctx.currentTime, k = now ? 0.001 : 0.6, set = (p, v) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, k); };
    set(R.send.outdoor.gain, 1 - cave); set(R.send.cave.gain, cave); set(R.sfx.gain, ROOM_SFX[0] + ROOM_SFX[1] * cave); set(R.mus.gain, ROOM_MUS[0] + ROOM_MUS[1] * cave);
  }
  // music ducking: down by db at once, back up after ms (FEEDBACK: heavy hits -6 dB 500 ms)
  duck(db, ms) {
    if (!this.duckG) return; const t = this.ctx.currentTime, g = this.duckG.gain, v = duckGain(db);
    if (t < this.duckUntil && v >= this.duckV) return;   // a deeper duck is already holding
    this.duckV = v; this.duckUntil = t + ms / 1000; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, 0.012); g.setTargetAtTime(1, t + ms / 1000, 0.15);
  }
  // a game action was played (feel.js): ducking and the music's combat heat
  onEvent(id) { const d = DUCK[id]; if (d) this.duck(d[0], d[1]); const h = HEAT[id]; if (h && this.music) this.music.dir.addHeat(h); }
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
    src.connect(bp); bp.connect(g); g.connect(this.out('sfx')); src.start(t, Math.random() * 0.5, L + 0.05);
  }
  thud(gain = 0.4, freq = 90) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq * 1.6, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(this.out('sfx')); o.start(t); o.stop(t + 0.2);
  }
  dig(mat) { this.burst(mat, 0.35, 1.1); }
  broke(mat) { this.burst(mat, 0.9, 0.8, 0.22); this.thud(0.25, mat === 'stone' ? 70 : 110); }
  place(mat) { this.burst(mat, 0.6, 0.9); this.thud(0.35, 85); }
  step(mat) { this.burst(mat, 0.22, 1.2); }
  land(speed) { this.thud(Math.min(0.6, speed * 0.04), 60); }
  splash() { this.burst('water', 0.8, 1, 0.4); }
  ui() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.type = 'triangle'; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(g); g.connect(this.out('ui')); o.start(t); o.stop(t + 0.1); }
  // a soft low double blip: the server refused something (a placement); quiet on purpose
  deny() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime; for (const [k, f] of [[0, 260], [1, 200]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + k * 0.09); g.gain.linearRampToValueAtTime(0.07, t + k * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + k * 0.09 + 0.09); o.connect(g); g.connect(this.out('ui')); o.start(t + k * 0.09); o.stop(t + k * 0.09 + 0.1); } }
  // M5 bosses: a rising warning tone when a telegraph appears (pitch tells the shape), a roar, an impact boom
  warn(pitch = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 900;
    o.frequency.setValueAtTime(150 * pitch, t); o.frequency.exponentialRampToValueAtTime(330 * pitch, t + 0.7); o2.frequency.setValueAtTime(75 * pitch, t); o2.frequency.exponentialRampToValueAtTime(165 * pitch, t + 0.7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.05); g.gain.linearRampToValueAtTime(0.1, t + 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.out('sfx')); o.start(t); o2.start(t); o.stop(t + 0.9); o2.stop(t + 0.9);
  }
  roar(gain = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain();
    src.buffer = this.noise; src.playbackRate.value = 0.3; bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(90, t + 1.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * gain, t + 0.15); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 1.5); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.16 * gain, t + 0.2); og.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    src.connect(bp); bp.connect(g); g.connect(this.out('sfx')); o.connect(og); og.connect(this.out('sfx')); src.start(t, Math.random(), 1.9); o.start(t); o.stop(t + 1.8);
  }
  boom(gain = 1, dist = 0) { const k = gain / (1 + dist * 0.08); if (k > 0.3) this.duck(-6, 500);   // boss.attack.impact (FEEDBACK): the music ducks
    this.thud(Math.min(0.9, 0.7 * k), 46); this.burst('stone', Math.min(1, 0.9 * k), 0.5, 0.35); }
  // ambience: a filtered-noise wind bed, plus bird chirps by day and crickets by night, scheduled from update()
  ambience() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const g = c.createGain(); g.gain.value = 0.05;
    src.connect(lp); lp.connect(g); g.connect(this.out('amb')); src.start();
    this.amb = { lp, g, next: 0 };
  }
  // 10 Hz from main.js. cave: the enclosure 0..1 (renderer uCave: sky light blocked above the eye; a boolean still works);
  // boss: 0 = no fight near, else 0.5..1 (boss-view fightLevel); dead: the player is down (the music stops)
  update(dt, night, height, cave, boss = 0, dead = false) {
    if (!this.ctx || !this.amb) return;
    const cv = +cave || 0, underground = cv > 0.5; this.cave = cv; this.night = night; this.boss = boss; this.dead = dead;
    this.setRoom(cv);
    if (this.music) this.music.tick(dt, this);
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
    if (!this.rainBed) { const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 0.4; const g = c.createGain(); g.gain.value = 0; src.connect(hp); hp.connect(g); g.connect(this.out('amb')); src.start(); this.rainBed = { g, hp }; }
    this.rainBed.g.gain.setTargetAtTime(level * (inside ? 0.05 : 0.14), t, 0.8); this.rainBed.hp.frequency.setTargetAtTime(inside ? 900 : 2600, t, 0.8);
  }
  // M4: machines hum. level 0..1 from how many moving parts are near and how close; rpm sets the pitch; a soft
  // ratchet clicks at the cog rate. One looping bed, no per-machine nodes.
  machines(level, rpm, steam = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    this.steam(steam, rpm);
    if (!this.hum && level <= 0) return;   // no bed at all until a machine is near
    if (!this.hum) {
      const o = c.createOscillator(), o2 = c.createOscillator(), src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; src.buffer = this.noise; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 3;
      // the ratchet LFO modulates an AM stage around 1 (0.75 ± 0.25), and the level gain g (0 with no machine near) comes
      // after it: before, the LFO was added straight onto g.gain, so a ±0.35 throb played forever with no machine at all
      // (render audit blocker 1)
      const am = c.createGain(); am.gain.value = 0.75; lfo.frequency.value = 3; lg.gain.value = 0.25; lfo.connect(lg); lg.connect(am.gain);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
      o.connect(lp); o2.connect(lp); src.connect(bp); bp.connect(lp); lp.connect(am); am.connect(g); g.gain.value = 0; g.connect(this.out('amb'));
      o.start(); o2.start(); src.start(); lfo.start(); this.hum = { o, o2, g, lfo };
    }
    const f = 38 + Math.min(64, Math.abs(rpm)) * 1.1;
    this.hum.o.frequency.setTargetAtTime(f, t, 0.3); this.hum.o2.frequency.setTargetAtTime(f * 1.5, t, 0.3); this.hum.lfo.frequency.setTargetAtTime(Math.max(0.5, Math.abs(rpm) / 4), t, 0.3);
    this.hum.g.gain.setTargetAtTime(Math.min(1, level) * 0.06, t, 0.4);
  }
  // M8 (AA-5.4): steam machines hiss. level 0..1 from the running steam engines and boilers near (kinetics-view
  // steamLoudness); a high band of noise pulsed by the piston (two exhausts per turn, rpm sets the rate), plus the safety
  // valve letting off now and then. One looping bed, made the first time a steam machine is near.
  steam(level, rpm) {
    if (!this.hiss && level <= 0) return;
    const c = this.ctx, t = c.currentTime;
    if (!this.hiss) {
      const src = c.createBufferSource(), hp = c.createBiquadFilter(), bp = c.createBiquadFilter(), am = c.createGain(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.93; hp.type = 'highpass'; hp.frequency.value = 2200; bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 0.6;
      am.gain.value = 0.6; lfo.type = 'sawtooth'; lfo.frequency.value = 2; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(am.gain);   // exhaust puffs: a sharp rise and a slow fall
      g.gain.value = 0; src.connect(hp); hp.connect(bp); bp.connect(am); am.connect(g); g.connect(this.buses.amb); src.start(); lfo.start();
      this.hiss = { g, lfo, next: t + 4 };
    }
    const H = this.hiss; H.g.gain.setTargetAtTime(Math.min(1, level) * 0.05, t, 0.4); H.lfo.frequency.setTargetAtTime(Math.max(0.8, Math.abs(rpm) / 30), t, 0.3);
    if (level > 0.25 && t > H.next) {   // the safety valve: a louder hiss of 0.6..1.3 s that swells and dies
      H.next = t + 7 + Math.random() * 9; const len = 0.6 + Math.random() * 0.7, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 3800 + Math.random() * 1500; f.Q.value = 1.1;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06 * Math.min(1, level), t + 0.08); g.gain.setTargetAtTime(0.0001, t + len * 0.7, len * 0.2);
      s.connect(f); f.connect(g); g.connect(this.buses.amb); s.start(t, Math.random() * 0.3, len + 0.4);
    }
  }
  // thunder arrives after the light: 3 s per km (sound is ~343 m/s); far thunder is quieter, duller and rumbles longer
  thunder(distM = 1000) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + distM / 1000 * 3, far = Math.min(1, distM / 3500), len = 2.8 + far * 2.2;
    const src = c.createBufferSource(); src.buffer = this.noise; src.playbackRate.value = 0.25; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900 - far * 500, t); lp.frequency.exponentialRampToValueAtTime(80, t + len);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.8 / (1 + distM / 700), t + 0.06 + far * 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + len + 0.5);
    src.connect(lp); lp.connect(g); g.connect(this.out('amb')); src.start(t, Math.random(), len + 0.6);
    if (distM < 700) { const k = c.createBufferSource(), hp = c.createBiquadFilter(), kg = c.createGain(); k.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 1500; kg.gain.setValueAtTime(0.5 * (1 - distM / 700), t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.18); k.connect(hp); hp.connect(kg); kg.connect(this.out('amb')); k.start(t, Math.random(), 0.25); }   // the crack of a close strike
  }
  chirp(f, t, gain, len) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.25, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g); g.connect(this.out('amb')); o.start(t); o.stop(t + len + 0.02);
  }
}
