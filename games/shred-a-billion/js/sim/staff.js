// Drop 12 (owner-override addition, Mini-Mart style): a NEW staff fleet of Lóc Cóc helper robots, separate from the
// drones ("drone riêng"). The drones, their bay and every drone upgrade are untouched; nothing here reads or writes
// game.drones or a drone stat. Staff slots open by PLAYER LEVEL; each slot is hired for cash; each hired robot has its
// OWN four upgrade tracks with its OWN steep price curve, and its stats scale only its own collecting.
// The robots reuse the drone's collecting MECHANIC (walk out to the pile, dig, walk to the hopper, dump) with their own
// drop 20: they are GROUND robots now: they walk / run over the pile surface and the hall floor, jump ledges, bend to pick and carry
// (same speed number as the flight cruise, same takes / cap / dump timing: the throughput is the fleet's, only the motion changed).
// state, their own site picker and their own RNG (the game's shared RNG must not shift), and deliver through the same
// shredder queue as drones (SRC.Drone valuation: the economy's rules are unchanged).
import { num } from './sane.js';
import { SRC } from './economy.js';
import { FEATURES } from './features.js';   // STAFF_ENABLED: off = nobody can be hired, no robot runs, saved staff data is kept untouched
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
  walk: { boost: 1.07, stepUp: 0.45, jumpRise: 1.0, jumpMax: 1.7, gravity: 20, arrive: 0.5, dropArrive: 0.8, stuckT: 0.5, teleportT: 4, hopMin: 3, hopMax: 7 },
  mouth: { z: 0.5, half: 7, past: 1.2 },
  // the vault stairs (VaultBig/Ramps/Ramp_0: a 2.6 m wide flight along x, 33 deg, from the lobby floor at x -3.6 down to the vault floor at x +3.9, z -1.3): used when the heap is too low to walk the ledge
  stairs: { top: [-3.4, -1.3], bottom: [3.9, -1.3], zMin: -3.0, zMax: 0.5, xMin: -4.2, xMax: 4.4, openBelow: 1.0 },   // the lobby opens onto the pile here: a trip across it goes through the mouth (the drones fly over the walls, the robots do not)
  paints: [0x7d7b4c, 0x9a5a34, 0x4f6f6a, 0x7a5470, 0x3f5f8f, 0x8f7a2f],
};
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sum6 = (t) => t[0] + t[1] + t[2] + t[3] + t[4] + t[5];

export class Staff {
  constructor(g, seed = 0x57AF) { this.g = g; this.world = null; this.tele = 0; this.stuckEvents = 0; this.stuckLog = null; let a = seed | 0; this.rand = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; this.reset(); }
  reset() { this.bots = STAFF.slotLevels.map((_, i) => this.fresh(i)); this.delivered = 0; this.notes = 0; }   // notes: delivered this session (pacing checks)
  fresh(i) { const home = this.home(i); return { i, hired: false, lv: [0, 0, 0, 0], state: 'idle', pos: home.slice(), home, cargo: [0, 0, 0, 0, 0, 0], value: 0, takeT: 0, t: 0, dry: 0, target: null, heading: 0,
    air: false, vy: 0, stage: 0, speed: 0, bend: 0, landT: 0, hopT: 2 + i * 0.7, prog: 0, progT: 0, stuck: 0, side: 1, sideT: 0, tele: 0, jumps: 0 }; }
  // a row of standing spots on the lobby floor by the shredder, behind the drone pads (y 3.0 = the lobby floor; settled on the first step)
  home(i) { const s = this.g.markers && this.g.markers.shredderIntake || [0, 5.5, 0]; return [s[0] - 6 + i * 1.6, s[1] - 2.5, s[2] + 4]; }
  // ---- progression ----
  unlocked(i) { return FEATURES.STAFF_ENABLED && i >= 0 && i < STAFF.slotLevels.length && (this.g.econ.level | 0) >= STAFF.slotLevels[i]; }
  hireCost(i) { return STAFF.hire[i]; }
  upCost(i, k) { const b = this.bots[i]; if (!b || !b.hired || b.lv[k] >= STAFF.maxLv) return Infinity; return Math.round(STAFF.hire[i] * STAFF.upBase * Math.pow(STAFF.upGrowth, b.lv[k])); }
  hire(i, who = 0) {
    if (!FEATURES.STAFF_ENABLED) return false;
    const b = this.bots[i]; if (!b || b.hired || !this.unlocked(i)) return false;
    if (!this.g.econ.trySpend(STAFF.hire[i])) return false;
    b.hired = true; b.state = 'idle'; b.t = 0; this.g.econ.track('StaffHired');
    this.g.events.push({ type: 'staffHire', i, who }); return true;
  }
  upgrade(i, k, who = 0) {
    if (!FEATURES.STAFF_ENABLED) return false;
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
  // ground under (x, z) for a robot standing at y: the money heightfield, or a hall box top (floor, stairs, ledges) within reach
  ground(x, z, y) {
    let h = this.g.field.heightAt(x, z);
    if (this.world && (h === -Infinity || z > -4)) { const w = this.world.slopeAt(x, z, y - 1.6, y + 1.4, 0.2); if (w > h) h = w; }   // flat tops AND the ramps' walk slopes (the vault stairs)   // the hall boxes only where the pile is not (or by the lobby)
    else if (h === -Infinity) h = this.floorY();   // no hall collision (tests): the lobby floor
    return h;
  }
  // vertical motion: stand on the ground, fall off an edge, land (a jump or fall is b.air)
  vert(b, gy, dt) {
    if (!isFinite(gy)) gy = b.pos[1];
    if (b.landT > 0) b.landT -= dt;
    if (b.air) { b.vy -= STAFF.walk.gravity * dt; b.pos[1] += b.vy * dt; if (b.pos[1] <= gy && b.vy <= 0) { b.pos[1] = gy; b.air = false; b.vy = 0; b.landT = 0.2; } }
    else if (gy >= b.pos[1] - 0.04) b.pos[1] = gy;
    else if (b.pos[1] - gy > 0.7) { b.air = true; b.vy = 0; }
    else b.pos[1] += (gy - b.pos[1]) * Math.min(1, dt * 14);
  }
  floorY() { const s = this.g.markers.shredderIntake; return s[1] - 2.5; }
  jump(b, rise) { b.air = true; b.vy = Math.sqrt(2 * STAFF.walk.gravity * (rise + 0.35)); b.jumps++; }
  // walk to (tx, tz), through the lobby mouth when the lobby and the pile lie between the robot and the target
  go(b, tx, tz, vmax, dt, arrive) {
    const M = STAFF.mouth, S = STAFF.stairs, p = b.pos, zin = p[2] > M.z, tin = tz > M.z;
    let wx = tx, wz = tz, final = true;
    if (zin === tin) b.stage = 0;
    const onStair = p[2] > S.zMin && p[2] < S.zMax && p[0] > S.xMin && p[0] < S.xMax;
    if (zin !== tin) {
      // the lobby floor is a ledge over the pile: where the heap reaches it (within a short hop) walk the heap, else take the stairs (drop 20: the staff robot
      // used to stall at the foot of the flight when the heap was dug low)
      const mx = clamp(zin ? tx : p[0], -M.half, M.half), hm = this.g.field.heightAt(mx, M.z - 0.5), open = Number.isFinite(hm) && hm > this.floorY() - S.openBelow;
      if (open && !onStair) {
        if (zin) { wx = mx; wz = M.z - M.past - 2.5; final = false; }   // lobby -> pile: out through the mouth, then onto the pile
        else { wx = clamp(p[0], -M.half, M.half); if (Math.abs(p[0]) > M.half + 1.5 || p[2] < M.z - 3.6) wz = M.z - 3; else wz = M.z + M.past; final = false; }
      } else if (zin) { wx = S.top[0]; wz = S.top[1]; final = false; }   // lobby -> the top of the flight, then down it
      else if (b.stage === 2) { wx = S.top[0]; wz = M.z + M.past; final = false; }   // at the top: out onto the lobby floor
      else if (onStair || b.stage === 1) { const dx = p[0] - S.top[0], dz = p[2] - S.top[1]; b.stage = dx * dx + dz * dz < 0.8 * 0.8 ? 2 : 1; wx = S.top[0]; wz = S.top[1]; final = false; }   // on the flight: up it (stage 1), then off its top (stage 2)
      else { wx = S.bottom[0]; wz = S.bottom[1]; final = false; }   // pile -> the foot of the flight
    }
    if (!zin && !tin) {
      if (onStair && p[0] < S.bottom[0] - 1.0 && !(tz > S.zMin && tz < S.zMax)) { wx = S.bottom[0]; wz = S.bottom[1]; final = false; }   // down the flight to its foot first
      else if (p[2] > M.z - 3 && tz < M.z - 3.2) { wx = p[0]; wz = M.z - 3.6; final = false; }   // just out of the mouth: step off the wall before going sideways
    }
    if (b.wx !== wx || b.wz !== wz) { b.wx = wx; b.wz = wz; b.prog = 1e9; }
    return this.walk(b, wx, wz, vmax, dt, final ? arrive : 0.6) && final;
  }
  // walk / run toward (tx, tz) over the ground at <= vmax; true on arrival. Jumps ledges, hops now and then, sidesteps and (last resort)
  // hops to the target when a wall holds it: nothing is lost, the trip is just longer.
  walk(b, tx, tz, vmax, dt, arrive) {
    const W = STAFF.walk, p = b.pos, dx = tx - p[0], dz = tz - p[2], dist = Math.hypot(dx, dz);
    if (dist <= arrive) { b.speed = 0; this.vert(b, this.ground(p[0], p[2], p[1]), dt); return true; }
    let v = vmax * W.boost; if (Math.abs(p[0]) < 14 && p[2] > -2) v = Math.min(v, (6 + Math.max(0, -p[2]) * 0.6) * W.boost);   // the drone lobby rule (the boost makes up for the detours: same notes per minute as the flight)
    let ux = dx / dist, uz = dz / dist;
    if (b.sideT > 0) { b.sideT -= dt; const c = Math.cos(1.2 * b.side), sn = Math.sin(1.2 * b.side), qx = ux * c - uz * sn; uz = ux * sn + uz * c; ux = qx; }
    const L = Math.min(v * dt, dist);
    // progress watch (every stuckT s): moved less than a third of what the speed allows -> sidestep, then hop to the target
    b.progT += dt; if (b.progT >= W.stuckT) { b.stuck = b.prog - dist < v * b.progT * 0.3 ? b.stuck + b.progT : 0; b.prog = dist; b.progT = 0;
      if (b.stuck >= W.stuckT && b.sideT <= 0) { b.side = -b.side; b.sideT = 1.0; this.stuckEvents++; if (this.stuckLog) this.stuckLog.push([b.state, +p[0].toFixed(1), +p[1].toFixed(1), +p[2].toFixed(1), +tx.toFixed(1), +tz.toFixed(1)]); }
      if (b.stuck >= W.teleportT) { b.stuck = 0; b.tele++; this.tele++; p[0] = tx; p[2] = tz; p[1] = this.ground(tx, tz, p[1]); if (!isFinite(p[1])) p[1] = b.home[1]; b.air = false; b.vy = 0; return true; } }
    let nx = p[0] + ux * L, nz = p[2] + uz * L;
    const g0 = this.ground(nx, nz, p[1]), look = this.ground(p[0] + ux * 0.9, p[2] + uz * 0.9, p[1]);
    let blocked = !isFinite(g0);
    if (!b.air && !blocked) {
      const rise = Math.max(g0, isFinite(look) ? look : -Infinity) - p[1];
      if (rise > W.jumpRise && rise < W.jumpMax && b.landT <= 0) this.jump(b, rise);
      else if (g0 - p[1] > W.stepUp && rise >= W.jumpMax) blocked = true;   // a wall of money / a high ledge
      else if ((b.hopT -= dt) <= 0 && v > 4) { b.hopT = W.hopMin + this.rand() * (W.hopMax - W.hopMin); this.jump(b, 0.35); }   // an occasional hop (a run-and-jump)
    }
    if (this.world && !blocked && (p[2] > -4 || Math.abs(p[0]) > 33)) {   // hall walls / props: two spheres at the legs and the chest, only x / z are taken
      const s = this._s || (this._s = [0, 0, 0]), y = Math.max(p[1], isFinite(g0) ? g0 : p[1]);
      s[0] = nx; s[1] = y + 0.75; s[2] = nz; this.world.sphere(s, 0.3, null); s[1] = y + 1.3; this.world.sphere(s, 0.3, null);
      nx = s[0]; nz = s[2];
    }
    if (blocked) { b.speed *= 0.5; this.vert(b, this.ground(p[0], p[2], p[1]), dt); if (b.sideT <= 0 && (b.stuck += dt) >= W.stuckT) { b.stuck = 0; b.side = -b.side; b.sideT = 1.0; this.stuckEvents++; } return false; }
    const mv = Math.hypot(nx - p[0], nz - p[2]); p[0] = nx; p[2] = nz; b.speed += (mv / dt - b.speed) * Math.min(1, dt * 10);
    b.heading = Math.atan2(ux, uz);
    this.vert(b, this.ground(p[0], p[2], p[1]), dt);
    return false;
  }
  step(dt) {
    if (!FEATURES.STAFF_ENABLED || !(dt > 0)) return;
    const g = this.g, f = g.field, sp = g.markers.shredderInteract || g.markers.shredderIntake, drop = this._drop || (this._drop = [0, 0]);   // reused: no allocation per frame
    drop[0] = sp[0] - 1.5; drop[1] = sp[2];   // where the player stands to pour: the robots dump from the same spot
    const W = STAFF.walk;
    for (const b of this.bots) {
      if (!b.hired) continue;
      const st = b.st || (b.st = this.statsOf(b));   // cached; cleared when a level changes
      b.bend = b.state === 'dig' ? 1 : 0;
      if (b.state === 'idle') { b.speed = 0; this.vert(b, this.ground(b.pos[0], b.pos[2], b.pos[1]), dt); b.t += dt; if (b.t >= STAFF.rest) { const site = this.pick(b); if (site) { b.target = site; b.state = 'out'; b.prog = 1e9; b.stuck = 0; } else b.t = 0; } }
      else if (b.state === 'out') { if (this.go(b, b.target[0], b.target[2], st.speed, dt, W.arrive)) { b.state = 'dig'; b.takeT = 0; b.dry = 0; } }
      else if (b.state === 'dig') {
        b.speed = 0; this.vert(b, this.ground(b.pos[0], b.pos[2], b.pos[1]), dt);
        b.takeT = Math.min(b.takeT + dt, st.interval * 8);
        const c = b.target[3];
        while (b.takeT >= st.interval) {
          b.takeT -= st.interval;
          const tier = f.surfaceTier(c), face = tier >= 0 ? g.econ.face(tier) : 1;
          const fit = Math.min(1e15, Math.floor((st.cap - b.value) / Math.max(1, face) + 1e-6)), n = Math.min(fit, Math.floor(st.interval * st.dig));
          const tally = [0, 0, 0, 0, 0, 0], D = g.density();
          const got = n > 0 ? f.take(b.target[0], b.target[2], STAFF.takeRadius, D > 1 ? Math.max(1, Math.floor(n / D)) : n, { bowl: 0.3 }, tally) : 0;
          if (got > 0) { if (D > 1) for (let t = 0; t < 6; t++) tally[t] *= D; for (let t = 0; t < 6; t++) { b.cargo[t] += tally[t]; b.value += tally[t] * g.econ.face(t); } g.taken += got; g.events.push({ type: 'staffTake', i: b.i, n: got }); b.dry = 0; }
          else b.dry++;
          const p = g.player.pos, near = Math.hypot(p[0] - b.pos[0], p[2] - b.pos[2]) < STAFF.playerExclusion * 0.7;
          if (b.value >= st.cap - 1e-6 || fit <= 0 || b.dry >= 2 || near) { b.state = sum6(b.cargo) > 0 ? 'in' : 'back'; b.prog = 1e9; b.stuck = 0; break; }
        }
      } else if (b.state === 'in') { if (this.go(b, drop[0], drop[1], st.speed * (1 - 0.25 * clamp(b.value / st.cap, 0, 1)), dt, W.dropArrive)) { b.state = 'dump'; b.t = 0; } }
      else if (b.state === 'dump') {
        b.speed = 0; this.vert(b, this.ground(b.pos[0], b.pos[2], b.pos[1]), dt);
        b.t += dt;
        if (b.t >= STAFF.depositAt && sum6(b.cargo) > 0) { this.notes += sum6(b.cargo); g.enqueue(b.cargo, b.pos, SRC.Drone, 0); this.delivered++; g.econ.track('StaffDeliveries'); g.events.push({ type: 'staffDump', i: b.i, n: sum6(b.cargo) }); b.cargo = [0, 0, 0, 0, 0, 0]; b.value = 0; }
        if (b.t >= STAFF.dumpTime) { const site = this.pick(b); if (site) { b.target = site; b.state = 'out'; b.prog = 1e9; b.stuck = 0; } else { b.state = 'back'; b.prog = 1e9; b.stuck = 0; } }
      } else if (b.state === 'back') { if (this.go(b, b.home[0], b.home[2], st.speed, dt, W.arrive)) { b.state = 'idle'; b.t = 0; } }
    }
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
  save() { if (!FEATURES.STAFF_ENABLED && this._raw) return this._raw; return { d: this.delivered, b: this.bots.map(b => b.hired ? { h: 1, l: b.lv.slice(), c: b.cargo.slice() } : null) }; }
  load(s) {
    this.reset(); this._raw = s && typeof s === 'object' && Array.isArray(s.b) ? s : null; if (!FEATURES.STAFF_ENABLED || !this._raw) return;   // off: the saved fleet is kept as is and written back
    this.delivered = num(s.d, 0, 0, 1e12) | 0;
    s.b.slice(0, this.bots.length).forEach((x, i) => { if (!x || typeof x !== 'object' || !x.h) return; const b = this.bots[i];
      b.hired = true; b.lv = [0, 1, 2, 3].map(k => num(Array.isArray(x.l) ? x.l[k] : 0, 0, 0, STAFF.maxLv) | 0);
      const c = Array.isArray(x.c) ? x.c : []; b.cargo = [0, 1, 2, 3, 4, 5].map(t => num(c[t], 0, 0, 1e15)); });
    // carried cargo is shredded on load like the drones' (nothing is lost)
    for (const b of this.bots) if (sum6(b.cargo) > 0) { this.g.enqueue(b.cargo, this.g.markers.shredderIntake, SRC.Drone, 0); b.cargo = [0, 0, 0, 0, 0, 0]; }
  }
  wire() { if (!FEATURES.STAFF_ENABLED) return []; return this.bots.map(b => b.hired ? [1, b.lv.join(','), +b.pos[0].toFixed(2), +b.pos[1].toFixed(2), +b.pos[2].toFixed(2), +(b.heading || 0).toFixed(2), b.state === 'dig' ? 1 : 0, sum6(b.cargo) > 0 ? 1 : 0, b.air ? 1 : 0, +(b.speed || 0).toFixed(1)] : 0); }
  applyWire(w) {
    if (!FEATURES.STAFF_ENABLED || !Array.isArray(w)) return;
    w.forEach((x, i) => { const b = this.bots[i]; if (!b) return; if (!x) { b.hired = false; return; }
      b.hired = true; b.lv = String(x[1]).split(',').map(v => num(+v, 0, 0, STAFF.maxLv) | 0); b.net = [x[2], x[3], x[4]]; if (!b.seen) { b.pos = b.net.slice(); b.seen = true; } b.heading = x[5]; b.state = x[6] ? 'dig' : 'out'; b.full = !!x[7]; b.air = !!x[8]; b.speed = +x[9] || 0; b.bend = x[6] ? 1 : 0; });
  }
}
