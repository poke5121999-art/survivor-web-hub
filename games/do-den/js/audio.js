// Âm thanh: một bảng tiếng (SOUNDS) giữ tầng, âm lượng chơi thật, trần bản sao, giãn cách và độ lệch cao độ.
// Số âm lượng ở đây là số đã đo bằng game-audio-discipline (docs/AUDIO.md); đổi số thì đo lại.
export const SOUNDS = {
  music:     { file: 'music_river', tier: 'music', vol: 0.75, loop: true },
  ambience:  { file: 'amb_river', tier: 'ambience', vol: 0.75, loop: true },
  tap:       { file: 'tap_step', tier: 'routine', vol: 0.75, cap: 4, cd: 0.03, pitch: 0.08 },
  bench:     { file: 'bench_sit', tier: 'routine', vol: 0.75, cap: 3, cd: 0.04, pitch: 0.06 },
  board:     { file: 'board_wood', tier: 'routine', vol: 0.75, cap: 4, cd: 0.03, pitch: 0.05 },
  chime:     { file: 'combo_chime', tier: 'routine', vol: 0.75, cap: 4, cd: 0.03 },
  depart:    { file: 'boat_depart', tier: 'feedback', vol: 0.75, cap: 2, cd: 0.1, pitch: 0.04 },
  arrive:    { file: 'boat_arrive', tier: 'routine', vol: 0.75, cap: 2, cd: 0.1, pitch: 0.04 },
  blocked:   { file: 'blocked_bonk', tier: 'routine', vol: 0.75, cap: 2, cd: 0.08, pitch: 0.05 },
  reveal:    { file: 'reveal_pop', tier: 'routine', vol: 0.75, cap: 3, cd: 0.05, pitch: 0.08 },
  thaw:      { file: 'ice_crack', tier: 'feedback', vol: 0.75, cap: 2, cd: 0.08, pitch: 0.06 },
  wake:      { file: 'wake_chirp', tier: 'routine', vol: 0.75, cap: 2, cd: 0.08, pitch: 0.08 },
  spawn:     { file: 'door_pop', tier: 'routine', vol: 0.75, cap: 2, cd: 0.08, pitch: 0.05 },
  gate:      { file: 'gate_open', tier: 'feedback', vol: 0.75, cap: 2, cd: 0.1 },
  charge:    { file: 'charge_shimmer', tier: 'feedback', vol: 0.75, cap: 1, cd: 0.3 },
  magnet:    { file: 'booster_firefly', tier: 'feedback', vol: 0.75, cap: 1, cd: 0.2 },
  lift:      { file: 'lift_whoosh', tier: 'routine', vol: 0.75, cap: 3, cd: 0.05, pitch: 0.06 },
  shuffle:   { file: 'booster_shuffle', tier: 'feedback', vol: 0.75, cap: 1, cd: 0.3 },
  addBench:  { file: 'booster_seat', tier: 'feedback', vol: 0.75, cap: 1, cd: 0.3 },
  win:       { file: 'stinger_win', tier: 'stinger', vol: 0.75, cap: 1, cd: 1, duck: true },
  lose:      { file: 'stinger_lose', tier: 'stinger', vol: 0.75, cap: 1, cd: 1, duck: true },
  hard:      { file: 'banner_hard', tier: 'stinger', vol: 0.6, cap: 1, cd: 1, duck: true },
  superhard: { file: 'banner_superhard', tier: 'stinger', vol: 0.75, cap: 1, cd: 1, duck: true },
  coin:      { file: 'coin_tick', tier: 'feedback', vol: 0.75, cap: 3, cd: 0.05, pitch: 0.1 },
  star:      { file: 'star_get', tier: 'feedback', vol: 0.75, cap: 2, cd: 0.15 },
  ui:        { file: 'ui_click', tier: 'routine', vol: 0.75, cap: 2, cd: 0.04 },
  popup:     { file: 'ui_popup', tier: 'routine', vol: 0.75, cap: 1, cd: 0.1 },
  build:     { file: 'village_build', tier: 'feedback', vol: 0.75, cap: 1, cd: 0.3, duck: true },
};

// Thang ngũ cung cho chuỗi lên đò liền mạch: mỗi khách lên thẳng đò nâng chuông một bậc, ngắt chuỗi thì về gốc.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Audio {
  constructor(base) {
    this.base = base;
    this.ctx = null;
    this.buf = {};
    this.live = {};
    this.last = {};
    this.on = { music: true, sfx: true };
    this.loops = {};
  }

  // Trình duyệt chỉ cho phát tiếng sau lần chạm đầu.
  async unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    // Hãm đỉnh ở đầu ra: nhiều tiếng chồng nhau (thắng + xu + nhạc) không vượt -1.5 dBFS.
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -4; this.limiter.knee.value = 3; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002; this.limiter.release.value = 0.12;
    this.master.connect(this.limiter).connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.connect(this.master);
    this.apply();
    await Promise.all(Object.entries(SOUNDS).map(async ([name, s]) => {
      try {
        const r = await fetch(`${this.base}${s.file}.mp3`);
        if (!r.ok) return;
        this.buf[name] = await this.ctx.decodeAudioData(await r.arrayBuffer());
      } catch (e) { /* thiếu tệp thì im, không chặn game */ }
    }));
    this.startLoop('music'); this.startLoop('ambience');
  }

  apply() {
    if (!this.ctx) return;
    this.musicBus.gain.value = this.on.music ? 1 : 0;
    this.sfxBus.gain.value = this.on.sfx ? 1 : 0;
  }

  startLoop(name) {
    const b = this.buf[name];
    if (!b || this.loops[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = b; src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = SOUNDS[name].vol;
    src.connect(g).connect(this.musicBus);
    src.start();
    this.loops[name] = { src, g };
  }

  // Hạ nhạc 5 dB dưới stinger, xuống trong 0.2 s, lên lại trong 0.8 s.
  duck(len) {
    const m = this.loops.music;
    if (!m) return;
    const t = this.ctx.currentTime, v = SOUNDS.music.vol;
    m.g.gain.cancelScheduledValues(t);
    m.g.gain.setValueAtTime(m.g.gain.value, t);
    m.g.gain.linearRampToValueAtTime(v * 0.56, t + 0.2);
    m.g.gain.setValueAtTime(v * 0.56, t + Math.max(0.3, len - 0.4));
    m.g.gain.linearRampToValueAtTime(v, t + len + 0.4);
  }

  play(name, opt = {}) {
    const s = SOUNDS[name];
    const b = this.buf[name];
    if (!s || !b || !this.ctx || !this.on.sfx) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[name] || -9) < (s.cd || 0)) return;
    this.live[name] = (this.live[name] || []).filter(x => x.end > now);
    if (this.live[name].length >= (s.cap || 4)) return;
    this.last[name] = now;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    let rate = opt.semis != null ? 2 ** (opt.semis / 12) : 1;
    if (s.pitch) rate *= 1 + (Math.random() * 2 - 1) * s.pitch;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = s.vol * (opt.gain ?? 1) * (0.94 + Math.random() * 0.06);
    src.connect(g).connect(this.sfxBus);
    src.start();
    this.live[name].push({ end: now + b.duration / rate });
    if (s.duck) this.duck(b.duration);
  }

  combo(n) { this.play('chime', { semis: PENTA[Math.min(n - 1, PENTA.length - 1)] }); }
}
