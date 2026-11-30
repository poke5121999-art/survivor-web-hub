// Drop 12 (owner-override addition, Mini-Mart style): a NEW staff fleet of Lóc Cóc helper robots, separate from the
// drones ("drone riêng"). The drones, their bay and every drone upgrade are untouched; nothing here reads or writes
// game.drones or a drone stat. Staff slots open by PLAYER LEVEL; each slot is hired for cash; each hired robot has its
// OWN four upgrade tracks with its OWN steep price curve, and its stats scale only its own collecting.
// The robots reuse the drone's collecting MECHANIC (hover out to the pile, dig, fly to the hopper, dump) with their own
// state, their own site picker and their own RNG (the game's shared RNG must not shift), and deliver through the same
// shredder queue as drones (SRC.Drone valuation: the economy's rules are unchanged).
import { num } from './sane.js';
import { SRC } from './economy.js';
import { NX, CELL, OX, OZ, T } from './pile.js';

// ---- tuning: every staff number in one block ----
export const STAFF = {
  slotLevels: [12, 30, 55, 85, 120, 160],                 // player level that opens slot i
  hire: [2.5e6, 2.5e7, 2.5e8, 2.5e9, 2.5e10, 2.5e11],    // $ to hire slot i
  stats: ['rate', 'cap', 'dig', 'speed'],                // per-robot upgrade tracks
  maxLv: 10,
  upBase: 0.4, upGrowth: 2.35,                            // track level l costs hire x upBase x upGrowth^l (x2.35 per level)
  per: { rate: 0.08, cap: 0.25, dig: 0.22, speed: 0.06 }, // + per level of that track
  base: { dig: 15678, cap: 78392, speed: 7.2, interval: 0.25 },   // level 0: 30 % of a stock drone's dig, 50 % of its cargo, 80 % of its speed
  takeRadius: 0.9, digHeight: 1.6, depositAt: 0.35, dumpTime: 1.1, playerExclusion: 6, rest: 3,
  paints: [0x7d7b4c, 0x9a5a34, 0x4f6f6a, 0x7a5470, 0x3f5f8f, 0x8f7a2f],
};
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sum6 = (t) => t[0] + t[1] + t[2] + t[3] + t[4] + t[5];

export class Staff {
  constructor(g, seed = 0x57AF) { this.g = g; let a = seed | 0; this.rand = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; this.reset(); }
  reset() { this.bots = STAFF.slotLevels.map((_, i) => this.fresh(i)); this.delivered = 0; this.notes = 0; }   // notes: delivered this session (pacing checks)
  fresh(i) { const home = this.home(i); return { i, hired: false, lv: [0, 0, 0, 0], state: 'idle', pos: home.slice(), home, cargo: [0, 0, 0, 0, 0, 0], value: 0, takeT: 0, t: 0, dry: 0, target: null, heading: 0 }; }
  // a row of hover spots by the shredder, behind the drone pads
  home(i) { const s = this.g.markers && this.g.markers.shredderIntake || [0, 3, 0]; return [s[0] - 6 + i * 1.6, s[1] + 2.2, s[2] + 4]; }
  // ---- progression ----
  unlocked(i) { return i >= 0 && i < STAFF.slotLevels.length && (this.g.econ.level | 0) >= STAFF.slotLevels[i]; }
  hireCost(i) { return STAFF.hire[i]; }
  upCost(i, k) { const b = this.bots[i]; if (!b || !b.hired || b.lv[k] >= STAFF.maxLv) return Infinity; return Math.round(STAFF.hire[i] * STAFF.upBase * Math.pow(STAFF.upGrowth, b.lv[k])); }
  hire(i, who = 0) {
    const b = this.bots[i]; if (!b || b.hired || !this.unlocked(i)) return false;
    if (!this.g.econ.trySpend(STAFF.hire[i])) return false;
    b.hired = true; b.state = 'idle'; b.t = 0; this.g.econ.track('StaffHired');
    this.g.events.push({ type: 'staffHire', i, who }); return true;
  }
  upgrade(i, k, who = 0) {
    const b = this.bots[i]; if (!b || !b.hired || !(k >= 0 && k < 4) || b.lv[k] >= STAFF.maxLv) return false;
    if (!this.g.econ.trySpend(this.upCost(i, k))) return false;
    b.lv[k]++; b.st = null; this.g.events.push({ type: 'staffUp', i, k, lv: b.lv[k], who }); return true;
  }
  // a robot's own numbers (only its own track levels count)
  statsOf(b) {
    const P = STAFF.per, B = STAFF.base;
    return { interval: B.interval / (1 + P.rate * b.lv[0]), cap: B.cap * (1 + P.cap * b.lv[1]), dig: B.dig * (1 + P.dig * b.lv[2]), speed: B.speed * (1 + P.speed * b.lv[3]) };
  }
  // ---- the fleet (host / solo sim) ----
  step(dt) {
    if (!(dt > 0)) return;
    const g = this.g, f = g.field, si = g.markers.shredderIntake, hopper = this._hop || (this._hop = [0, 0, 0]);   // reused: no allocation per frame
    hopper[0] = si[0]; hopper[1] = si[1] + 3; hopper[2] = si[2];
    for (const b of this.bots) {
      if (!b.hired) continue;
      const st = b.st || (b.st = this.statsOf(b));   // cached; cleared when a level changes
      if (b.state === 'idle') { b.t += dt; if (b.t >= STAFF.rest) { const site = this.pick(b); if (site) { b.target = site; b.state = 'out'; } else b.t = 0; } }
      else if (b.state === 'out') { const tgt = b.tgt || (b.tgt = [0, 0, 0]); tgt[0] = b.target[0]; tgt[1] = f.topY(b.target[3]) + STAFF.digHeight; tgt[2] = b.target[2]; if (this.fly(b, tgt, st.speed, dt)) { b.state = 'dig'; b.takeT = 0; b.dry = 0; } }
      else if (b.state === 'dig') {
        b.takeT = Math.min(b.takeT + dt, st.interval * 8);
        const c = b.target[3]; b.pos[1] += ((f.count[c] > 0 ? f.topY(c) : f.floorQ[c] * T) + STAFF.digHeight - b.pos[1]) * Math.min(1, dt * 4);
        while (b.takeT >= st.interval) {
          b.takeT -= st.interval;
          const tier = f.surfaceTier(c), face = tier >= 0 ? g.econ.face(tier) : 1;
          const fit = Math.min(1e15, Math.floor((st.cap - b.value) / Math.max(1, face) + 1e-6)), n = Math.min(fit, Math.floor(st.interval * st.dig));
          const tally = [0, 0, 0, 0, 0, 0], D = g.density();
          const got = n > 0 ? f.take(b.target[0], b.target[2], STAFF.takeRadius, D > 1 ? Math.max(1, Math.floor(n / D)) : n, { bowl: 0.3 }, tally) : 0;
          if (got > 0) { if (D > 1) for (let t = 0; t < 6; t++) tally[t] *= D; for (let t = 0; t < 6; t++) { b.cargo[t] += tally[t]; b.value += tally[t] * g.econ.face(t); } g.taken += got; g.events.push({ type: 'staffTake', i: b.i, n: got }); b.dry = 0; }
          else b.dry++;
          const p = g.player.pos, near = Math.hypot(p[0] - b.pos[0], p[2] - b.pos[2]) < STAFF.playerExclusion * 0.7;
          if (b.value >= st.cap - 1e-6 || fit <= 0 || b.dry >= 2 || near) { b.state = sum6(b.cargo) > 0 ? 'in' : 'back'; break; }
        }
      } else if (b.state === 'in') { if (this.fly(b, hopper, st.speed * (1 - 0.25 * clamp(b.value / st.cap, 0, 1)), dt)) { b.state = 'dump'; b.t = 0; } }
      else if (b.state === 'dump') {
        b.t += dt;
        if (b.t >= STAFF.depositAt && sum6(b.cargo) > 0) { this.notes += sum6(b.cargo); g.enqueue(b.cargo, b.pos, SRC.Drone, 0); this.delivered++; g.econ.track('StaffDeliveries'); g.events.push({ type: 'staffDump', i: b.i, n: sum6(b.cargo) }); b.cargo = [0, 0, 0, 0, 0, 0]; b.value = 0; }
        if (b.t >= STAFF.dumpTime) { const site = this.pick(b); if (site) { b.target = site; b.state = 'out'; } else b.state = 'back'; }
      } else if (b.state === 'back') { if (this.fly(b, b.home, st.speed, dt)) { b.state = 'idle'; b.t = 0; } }
    }
  }
  // the drone's flight rule (cruise 4 m over the money, slow over the lobby) without any drone stat (DroneTaxi is the drones')
  fly(d, tgt, vmax, dt) {
    const dx = tgt[0] - d.pos[0], dy = tgt[1] - d.pos[1], dz = tgt[2] - d.pos[2], dist = Math.hypot(dx, dy, dz);
    let v = vmax; if (Math.abs(d.pos[0]) < 14 && d.pos[2] > -2) v = Math.min(v, 6 + Math.max(0, -d.pos[2]) * 0.6);
    const L = v * dt; if (dist <= Math.max(0.15, L)) { d.pos[0] = tgt[0]; d.pos[1] = tgt[1]; d.pos[2] = tgt[2]; return true; }
    d.pos[0] += dx / dist * L; d.pos[2] += dz / dist * L;
    const ground = this.g.field.heightAt(d.pos[0], d.pos[2]), want = dist > 6 ? Math.max(tgt[1], (isFinite(ground) ? ground : 3) + 4, 6) : tgt[1];
    d.pos[1] += clamp(want - d.pos[1], -L, L); d.heading = Math.atan2(dx, dz); return false;
  }
  // the drone's site rule (tall money, away from the player, the drones' and the other robots' targets) on this fleet's RNG
  pick(b) {
    const g = this.g, f = g.field; let best = null, bestS = -1;
    for (let k = 0; k < 40; k++) {
      const cx = Math.floor(this.rand() * NX), cz = Math.floor(this.rand() * NX), c = cz * NX + cx; if (f.count[c] <= 0) continue;
      const x = OX + (cx + 0.5) * CELL, z = -(OZ + (cz + 0.5) * CELL), p = g.player.pos;
      if (Math.hypot(p[0] - x, p[2] - z) < STAFF.playerExclusion) continue;
      if (g.drones.some(o => o.target && o.state !== 'docked' && Math.hypot(o.target[0] - x, o.target[2] - z) < 3)) continue;
      if (this.bots.some(o => o !== b && o.target && o.state !== 'idle' && Math.hypot(o.target[0] - x, o.target[2] - z) < 3)) continue;
      const s = f.topY(c) + this.rand() * 0.5; if (s > bestS) { bestS = s; best = [x, 0, z, c]; }
    }
    return best;
  }
  // ---- save / load / co-op ----
  save() { return { d: this.delivered, b: this.bots.map(b => b.hired ? { h: 1, l: b.lv.slice(), c: b.cargo.slice() } : null) }; }
  load(s) {
    this.reset(); if (!s || typeof s !== 'object' || !Array.isArray(s.b)) return;
    this.delivered = num(s.d, 0, 0, 1e12) | 0;
    s.b.slice(0, this.bots.length).forEach((x, i) => { if (!x || typeof x !== 'object' || !x.h) return; const b = this.bots[i];
      b.hired = true; b.lv = [0, 1, 2, 3].map(k => num(Array.isArray(x.l) ? x.l[k] : 0, 0, 0, STAFF.maxLv) | 0);
      const c = Array.isArray(x.c) ? x.c : []; b.cargo = [0, 1, 2, 3, 4, 5].map(t => num(c[t], 0, 0, 1e15)); });
    // carried cargo is shredded on load like the drones' (nothing is lost)
    for (const b of this.bots) if (sum6(b.cargo) > 0) { this.g.enqueue(b.cargo, this.g.markers.shredderIntake, SRC.Drone, 0); b.cargo = [0, 0, 0, 0, 0, 0]; }
  }
  wire() { return this.bots.map(b => b.hired ? [1, b.lv.join(','), +b.pos[0].toFixed(2), +b.pos[1].toFixed(2), +b.pos[2].toFixed(2), +(b.heading || 0).toFixed(2), b.state === 'dig' ? 1 : 0, sum6(b.cargo) > 0 ? 1 : 0] : 0); }
  applyWire(w) {
    if (!Array.isArray(w)) return;
    w.forEach((x, i) => { const b = this.bots[i]; if (!b) return; if (!x) { b.hired = false; return; }
      b.hired = true; b.lv = String(x[1]).split(',').map(v => num(+v, 0, 0, STAFF.maxLv) | 0); b.net = [x[2], x[3], x[4]]; if (!b.seen) { b.pos = b.net.slice(); b.seen = true; } b.heading = x[5]; b.state = x[6] ? 'dig' : 'out'; b.full = !!x[7]; });
  }
}
