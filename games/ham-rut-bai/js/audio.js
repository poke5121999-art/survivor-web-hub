// Âm thanh Kenney (CC0), đã đưa về đỉnh -3 dBFS bằng tools/copy-media.sh. GAIN là thang trộn tương đối theo vai trò:
// lặp dày (bắn, nhặt xu, đánh trúng) nhỏ nhất, phản hồi (trúng đòn, hạ quái) vừa, chốt sự kiện (hết phòng, trùm, thắng) to nhất.
const AU_BASE = new URL('../audio/', import.meta.url).href;
export const GAIN = {
  shoot: 0.389,
  hit1: 0.646,
  hit2: 0.638,
  hit3: 0.295,
  bounce: 0.432,
  blade: 0.18,
  coin: 0.432,
  step: 0.202,
  click: 1.0,
  pick: 0.519,
  back: 1.0,
  kill: 0.646,
  'boss-hit': 1.0,
  hurt: 0.977,
  boom: 1.0,
  door: 0.537,
  chest: 1.0,
  latch: 0.832,
  ok: 0.468,
  no: 0.871,
  open: 0.479,
  bong: 1.0,
  coins: 0.716,
  clear: 0.617,
  levelup: 0.596,
  victory: 0.794,
  defeat: 0.646,
  boss: 1.0,
};
const VARY = { shoot: 0.07, hit1: 0.1, hit2: 0.1, hit3: 0.08, kill: 0.08, coin: 0.12, bounce: 0.1, blade: 0.1, step: 0.1, hurt: 0.04 };
const MIN_GAP = { shoot: 0.045, hit1: 0.04, hit2: 0.04, hit3: 0.04, coin: 0.05, blade: 0.12, kill: 0.05, bounce: 0.05, step: 0.2 };
export const sfx = {
  ctx: null, buf: {}, muted: false, last: {}, live: {}, master: null,
  names: Object.keys(GAIN),
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1; this.master.connect(this.ctx.destination);
    for (const n of this.names) fetch(AU_BASE + n + '.ogg').then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(d => { this.buf[n] = d; }).catch(() => {});
  },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 1; },
  play(n, { rate = 1, vol = 1 } = {}) {
    if (this.muted || !this.ctx || !this.buf[n]) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[n] || -1) < (MIN_GAP[n] || 0.03) || (this.live[n] || 0) >= 4) return;
    this.last[n] = now; this.live[n] = (this.live[n] || 0) + 1;
    const v = VARY[n] || 0;
    const s = this.ctx.createBufferSource(); s.buffer = this.buf[n]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * v);
    const g = this.ctx.createGain(); g.gain.value = GAIN[n] * vol;
    s.onended = () => { this.live[n]--; };
    s.connect(g).connect(this.master); s.start();
  },
};
