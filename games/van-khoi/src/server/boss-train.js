// Boss 3, Đầu Tàu Ma (M6, kỷ 3; PROGRESSION §2, CONTENT §10). A boss mob like the others (bosses.js: loot, XP, quest
// event, reset, HP scaling, telegraph snapshot), but it lives on the old loop of rails of Vòng Ray Cổ (ghosttrack.js):
//   - stalk: it creeps along the loop to the rail point nearest its target and stops there (its side is where to hit it);
//   - Phun Hơi (a jet of steam toward the player), Xả Hơi (a ring of steam round it), Mưa Than (burning coal);
//   - Lao Tới: the whole loop lights up (warning lamps, a red strip per 5.5 m of track that fills as the train comes),
//     then it runs one lap at 17 m/s; whoever stands on the track when it passes is hit (once per run);
//   - at 66 % and 33 % it turns to Hơi Ma: nothing touches it, it laps at 12 m/s with the track ahead lit, and the two
//     Ghi Bẫy levers glow. A lever thrown holds its switch for 4 s; if the train reaches that switch meanwhile it runs
//     onto the spur, hits the buffer and lies derailed for 12 s taking ×1.6 damage, then it is put back on the loop;
//   - Toa Ma (ghost wagons) roll off it from phase 2 on and chase the players.
// For worlds older than generator v7 the arena is stamped at run time (the same structure, ruins7.js ghostDepot).
import { ID, SOLID, BLOCKS } from '../shared/blocks.js?v=20261223a';
import { ITEMS } from '../shared/data/items.js?v=20261223a';
import { BOSSES, MIN_WIND, pickWeighted } from '../shared/data/bosses.js?v=20261223a';
import { ghostPaths, GHOST } from '../shared/ghosttrack.js?v=20261223a';
import { ghostDepot } from '../shared/ruins7.js?v=20261223a';
import { AIR } from '../shared/buildings.js?v=20261223a';
import { OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261223a';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261223a';
import { bossAddCast } from './bosses.js?v=20261223a';

const hyp = Math.hypot, rnd = () => Math.random();
const RESET_AFTER = 5, LEVER_R = 3.4, MODE = { stalk: 0, wind: 1, run: 2, ghost: 3, spur: 4, down: 5 };
const wrapS = (s, L) => ((s % L) + L) % L;

export function installBossTrain(Server) {
  const P = Server.prototype;

  // ---- geometry and state -----------------------------------------------------------------------------------------
  P.trainGeo = function (m) { const b = m.b; if (!b.geo) { const h = b.home; b.geo = ghostPaths(Math.floor(h[0]), h[1], Math.floor(h[2])); } return b.geo; };
  P.trainInit = function (m) {
    const B = BOSSES[m.boss], b = m.b, G = this.trainGeo(m);
    b.castMax = B.castMax; b.ghost = false; b.derailDone = []; b.stunT = 0;
    const s0 = G.loop.nearest(b.home[0], null, b.home[2] - GHOST.HZ).s;   // it appears on the north straight, facing along it
    b.trk = { s: s0, v: 0, mode: 'stalk', run: null, runN: 0, hit: new Map(), lev: [0, 0], spur: -1, sp: 0, gD: 0, gNext: 0, gRun: 0, derails: 0, crashCast: false };
    this.trainPlace(m);
  };
  P.trainPlace = function (m) {
    const b = m.b, T = b.trk, G = this.trainGeo(m), path = T.spur >= 0 ? G.spurs[T.spur].path : G.loop, s = T.spur >= 0 ? T.sp : T.s;
    const a = path.at(s); m.pos[0] = a[0]; m.pos[1] = a[1]; m.pos[2] = a[2];
    if (T.mode !== 'down') m.yaw = path.yaw(s, 2.5);
  };

  // ---- damage in ---------------------------------------------------------------------------------------------------------
  P.trainAbsorb = function (m, c, dmg) {
    const B = BOSSES[m.boss], b = m.b;
    if (b.ghost && c) this.trainImmuneHint(m, c);   // a blow at Hơi Ma: tell this player (at most every 6 s) what to do instead
    if (b.st === 'rise' || b.st === 'dead' || b.ghost || (b.trk && b.trk.spur >= 0 && b.trk.mode === 'spur')) return 0;   // Hơi Ma, or running into the dead end
    if (!b.engaged) this.bossEngage(m, [c]);
    if (b.stunT > 0) dmg *= B.stunTake;
    // a hit that would cross the next derail threshold stops there, and the train turns to Hơi Ma
    const i = B.derailAt.findIndex((at, k) => !b.derailDone[k] && m.hp > at * m.maxHp);
    if (i >= 0 && m.hp - dmg <= B.derailAt[i] * m.maxHp) { dmg = Math.max(0, m.hp - B.derailAt[i] * m.maxHp); b.derailDone[i] = true; this.trainGhost(m); }
    b.hitBy.set(c.id, (b.hitBy.get(c.id) || 0) + dmg);
    return dmg;
  };
  P.trainGhost = function (m) {
    const b = m.b, T = b.trk, G = this.trainGeo(m);
    if (T.spur >= 0) { T.s = G.spurs[T.spur].sOn; T.spur = -1; }   // crossed while it lay derailed: back on the loop first
    b.stunT = 0; b.st = 'fight'; b.ghost = true; b.casts = b.casts.filter(x => x.by !== 'boss'); T.run = null; T.mode = 'ghost'; T.gD = 0; T.gNext = 0; T.gRun = ++T.runN; T.lev = [0, 0];
    b.ghostBroke = 0; b.addT = Math.min(b.addT, 1.5);   // the wagons roll off at once: a second way out of Hơi Ma
    this.bossFx(m, 'ghost', { need: BOSSES[m.boss].ghostBreak });
  };
  // ACCEPT-M6 #4: Hơi Ma is told, not guessed. A blow at the ghost gets a reply naming both ways out.
  P.trainImmuneHint = function (m, c) {
    const now = Date.now(); if (now - (c.b3Hint || 0) < 6000) return; c.b3Hint = now;
    c.send({ t: 'bossfx', e: 'immune', k: m.boss, id: m.id, x: +m.pos[0].toFixed(1), y: +m.pos[1].toFixed(1), z: +m.pos[2].toFixed(1), n: m.b.ghostBroke | 0, need: BOSSES[m.boss].ghostBreak });
  };
  // a Toa Ma broken by player c: while Hơi Ma it counts toward blowing the ghost apart, otherwise it bursts into the train
  P.trainWagonDown = function (bm, c) {
    const B = BOSSES[bm.boss], b = bm.b, T = b.trk; if (!T || b.st === 'dead' || bm.hp <= 0) return;
    if (b.ghost) {
      b.ghostBroke = (b.ghostBroke | 0) + 1; this.bossFx(bm, 'wagonBurst', { n: b.ghostBroke, need: B.ghostBreak, ghost: 1 });
      if (b.ghostBroke >= B.ghostBreak) this.trainCollapse(bm);
      return;
    }
    if (T.mode === 'spur') return;
    const d = this.trainAbsorb(bm, c, B.wagonBurst * bm.maxHp); if (!(d > 0)) return;
    bm.hp -= d; bm.hurtBy = c.id; bm.hurtAt = Date.now();
    this.bossFx(bm, 'wagonBurst', { dmg: Math.round(d), ghost: 0 });
    if (bm.hp <= 0) this.mobDied(c, bm);
  };
  // the ghost blown apart: it drops onto the loop where it is and lies there like a derailed train
  P.trainCollapse = function (m) {
    const B = BOSSES[m.boss], b = m.b, T = b.trk;
    b.ghost = false; T.mode = 'down'; T.spur = -1; T.v = 0; T.lev = [0, 0]; b.stunT = B.stunFor; b.st = 'stun'; T.derails++; T.collapses = (T.collapses | 0) + 1;
    b.casts = b.casts.filter(x => x.by !== 'boss' && x.run !== T.gRun); this.trainPlace(m); this.bossFx(m, 'derail', { i: -1, why: 'wagons' });
  };
  const bossDied0 = P.bossDied;
  P.bossDied = function (c, m) {
    const owner = m.role === 'add' && m.b && this.mobs.get(m.b.owner), r = bossDied0.call(this, c, m);
    if (owner && BOSSES[owner.boss] && BOSSES[owner.boss].track && c && c.player) this.trainWagonDown(owner, c);
    return r;
  };

  // ---- casts ---------------------------------------------------------------------------------------------------------
  // a strip of track [d0, d1] metres ahead of loop point s0 as a line telegraph that lands when the train's middle passes
  const segCast = (b, G, s0, d0, d1, y, left, dmg, w, run, k) => {
    const L = G.loop.len, a = G.loop.at(wrapS(s0 + d0, L)), e = G.loop.at(wrapS(s0 + d1, L));
    bossAddCast(b, { k, shape: 'line', x: a[0], z: a[2], y, yaw: Math.atan2(e[2] - a[2], e[0] - a[0]), len: Math.max(0.5, hyp(e[0] - a[0], e[2] - a[2])), w, r: 0, left, total: left, dmg, by: 'boss', run });
  };
  P.trainCharge = function (m) {
    const B = BOSSES[m.boss], b = m.b, T = b.trk, G = this.trainGeo(m), a = B.attacks.lao_ray, hot = (b.enraged ? 0.8 : 1) * (B.phases[b.ph].hot ? 0.92 : 1);
    const wind = Math.max(MIN_WIND, a.wind * hot), v = B.track.charge * (b.enraged ? 1.15 : 1), dmg = a.dmg * (b.enraged ? 1.5 : 1) * (B.phases[b.ph].hot || 1), L = G.loop.len, seg = B.track.seg, run = ++T.runN, y = b.home[1];
    T.run = { t: 0, wind, v, d: 0, len: L, id: run }; T.mode = 'wind'; T.v = 0;
    for (let d = 0; d < L - 0.01; d += seg) { const d1 = Math.min(L, d + seg); segCast(b, G, T.s, d, d1, y, wind + (d + d1) / 2 / v, dmg, a.w, run, 'lao_ray'); }
    this.bossFx(m, 'charge', { v });
  };
  P.trainResolve = function (m, cast, players) {
    const T = m.b.trk; let seen = null; if (cast.run) { seen = T.hit.get(cast.run); if (!seen) { seen = new Set(); T.hit.set(cast.run, seen); if (T.hit.size > 8) T.hit.delete(T.hit.keys().next().value); } }
    for (const c of players) {
      const p = c.player; if (p.dim !== m.dim || p.dead || (seen && seen.has(c.id))) continue;
      if (!inShapeT(cast, p.pos[0], p.pos[2], p.pos[1])) continue;
      if (seen) seen.add(c.id); this.hurt(c, cast.dmg, 'mob', m.sp);
    }
    if (!cast.run || cast.k === 'dam_cut') this.bossFx(m, 'hit', { k2: cast.k, cx: +cast.x.toFixed(1), cz: +cast.z.toFixed(1), r: cast.shape === 'line' ? cast.len : cast.r });
  };

  // ---- the fight, once per mob tick ------------------------------------------------------------------------------------
  P.trainTick = function (m, dt, players) {
    const B = BOSSES[m.boss], b = m.b, T = b.trk, G = this.trainGeo(m), home = b.home, L = G.loop.len;
    if (b.st === 'dead') { if ((b.deadT += dt) > 6) this.mobs.delete(m.id); return; }
    if (m.hp <= 0) return;
    const arena = players.filter(c => c.player.dim === m.dim && hyp(c.player.pos[0] - home[0], c.player.pos[2] - home[2]) <= B.leash);
    if (b.st === 'rise') { if ((b.riseT -= dt) <= 0) b.st = 'idle'; return; }
    if (!b.engaged) { if (arena.some(c => hyp(c.player.pos[0] - m.pos[0], c.player.pos[2] - m.pos[2]) <= B.aggro)) this.bossEngage(m, arena); return; }
    if (!arena.length) { if ((b.alone += dt) > RESET_AFTER) this.bossReset(m); return; } b.alone = 0;
    b.fightT += dt; if (arena.length > b.n) this.bossScale(m, arena.length);
    const frac = m.hp / m.maxHp; let ph = 0; for (let i = 0; i < B.phases.length; i++) if (frac <= B.phases[i].at) ph = i;
    if (ph !== b.ph) { b.ph = ph; this.bossFx(m, 'phase', { ph, vi: B.phases[ph].vi }); }
    if (!b.enraged && b.fightT > B.enrageAt) { b.enraged = true; this.bossFx(m, 'enrage'); }
    let tgt = null, td = 1e9; for (const c of arena) { const d = hyp(c.player.pos[0] - m.pos[0], c.player.pos[2] - m.pos[2]); if (d < td) { td = d; tgt = c; } }
    b.target = tgt.id;
    for (let i = b.casts.length - 1; i >= 0; i--) { const x = b.casts[i]; if ((x.left -= dt) > 0) continue; b.casts.splice(i, 1); this.trainResolve(m, x, arena); }
    const PH = B.phases[b.ph];
    // Toa Ma: ghost wagons roll off the back of the train and chase (from phase 2 on, also while it is Hơi Ma)
    if (PH.adds && T.mode !== 'down') { if ((b.addT -= dt) <= 0) { b.addT = PH.adds[3]; let alive = 0; for (const id of b.adds) { const a = this.mobs.get(id); if (a && a.hp > 0) alive++; } for (let k = alive; k < PH.adds[1]; k++) { const q = G.loop.at(wrapS(T.s - 6 - k * 4, L)); this.bossAdd(m, PH.adds[0], q[0], q[2]); } } }
    // derailed: lying in the dead end, open to every blow
    if (T.mode === 'down') {
      if ((b.stunT -= dt) <= 0) { b.stunT = 0; if (T.spur >= 0) T.s = G.spurs[T.spur].sOn; T.spur = -1; T.mode = 'stalk'; T.v = 0; b.st = 'fight'; b.cd = 2; this.trainPlace(m); this.bossFx(m, 'rerail'); }
      return;
    }
    // into the spur: along it to the buffer, then the crash
    if (T.mode === 'spur') {
      const sp = G.spurs[T.spur]; T.sp += T.v * dt;
      if (T.sp >= sp.path.len - 4.5) { T.sp = sp.path.len - 4.5; T.mode = 'down'; T.v = 0; b.stunT = B.stunFor; b.st = 'stun'; T.derails++; b.casts = b.casts.filter(x => x.by !== 'boss' || x.k === 'dam_cut'); this.bossFx(m, 'derail', { i: T.spur }); }
      this.trainPlace(m); return;
    }
    if (b.ghost) {   // Hơi Ma: laps, the track ahead lit; a thrown switch takes it into the dead end
      T.v = Math.min(B.track.ghost * (b.enraged ? 1.15 : 1), T.v + 6 * dt); const s0 = T.s, ds = T.v * dt; T.s = wrapS(T.s + ds, L); T.gD += ds;
      const seg = B.track.seg, look = B.track.look * T.v + seg, dmg = B.attacks.lao_ray.dmg * 0.75 * (b.enraged ? 1.5 : 1);
      while (T.gNext < T.gD + look) { const d0 = T.gNext - T.gD; segCast(b, G, T.s, d0, d0 + seg, home[1], Math.max(MIN_WIND, (d0 + seg / 2) / Math.max(1, T.v)), dmg, B.attacks.lao_ray.w, T.gRun, 'lao_ray'); T.gNext += seg; }
      for (let i = 0; i < G.spurs.length; i++) {
        const sOn = G.spurs[i].sOn, passed = wrapS(sOn - s0, L) <= ds + 1e-6;
        if (passed && T.lev[i] + dt > b.fightT) {   // the switch is thrown as the train reaches it (the train is seen there up to one tick late): onto the spur
          T.spur = i; T.sp = 0; T.mode = 'spur'; b.ghost = false; T.lev = [0, 0];
          b.casts = b.casts.filter(x => x.run !== T.gRun);
          const e = G.spurs[i].path.at(G.spurs[i].path.len - 3), tl = Math.max(MIN_WIND, (G.spurs[i].path.len - 4.5) / T.v);
          bossAddCast(b, { k: 'dam_cut', shape: 'circle', x: e[0], z: e[2], y: home[1], yaw: 0, r: 4, left: tl, total: tl, dmg: 24, by: 'boss' });
          this.bossFx(m, 'divert', { i }); this.trainPlace(m); return;
        }
      }
      this.trainPlace(m); return;
    }
    // a charge: rev up in place (the lamps blink), then one lap at speed
    if (T.run) {
      const R = T.run;
      if (R.t < R.wind) { R.t += dt; T.v = 0; if (R.t >= R.wind) T.mode = 'run'; }
      else { const ds = Math.min(R.v * dt, R.len - R.d); R.d += ds; T.s = wrapS(T.s + ds, L); T.v = R.v; if (R.d >= R.len - 1e-6) { T.run = null; T.mode = 'stalk'; T.v = 0; b.cd = (PH.gap[0] + rnd() * (PH.gap[1] - PH.gap[0])) * (b.enraged ? 0.7 : 1); } }
      this.trainPlace(m); return;
    }
    // stalk: toward the loop point nearest the target, the short way round
    const want = G.loop.nearest(tgt.player.pos[0], null, tgt.player.pos[2]).s; let d = wrapS(want - T.s, L); if (d > L / 2) d -= L;
    const vmax = B.track.stalk * (b.enraged ? 1.3 : 1), vw = Math.abs(d) < 1.2 ? 0 : Math.sign(d) * Math.min(vmax, Math.sqrt(2 * 3 * Math.abs(d)));
    T.v += Math.max(-4 * dt, Math.min(4 * dt, vw - T.v)); T.s = wrapS(T.s + T.v * dt, L); T.mode = 'stalk'; this.trainPlace(m);
    // pick the next attack once the last one has landed
    if (!b.casts.some(x => x.by === 'boss') && (b.cd -= dt) <= 0) {
      const name = pickWeighted(PH.pick, rnd);
      if (name === 'lao_ray') this.trainCharge(m);
      else { const yaw = m.yaw; this.bossCast(m, name, tgt); m.yaw = yaw; b.cd = (PH.gap[0] + rnd() * (PH.gap[1] - PH.gap[0])) * (b.enraged ? 0.7 : 1); }
    }
  };

  // ---- levers (Ghi Bẫy): a right click on the lever, or a use with no target standing next to it --------------------------
  P.trainLeverAt = function (c, m) {
    const p = c.player; if (!p || p.dead) return null;
    for (const bm of this.mobs.values()) {
      if (bm.role !== 'boss' || !BOSSES[bm.boss].track || bm.dim !== p.dim) continue; const G = this.trainGeo(bm);
      for (let i = 0; i < G.spurs.length; i++) {
        const L = G.spurs[i], cell = L.leverCell, onBlock = m && m.x === cell[0] && m.z === cell[2] && Math.abs((m.y | 0) - cell[1]) <= 1;
        if (onBlock ? hyp(p.pos[0] - L.lever[0], p.pos[2] - L.lever[2]) < 7 : hyp(p.pos[0] - L.lever[0], p.pos[2] - L.lever[2]) < LEVER_R) return { bm, i };
      }
    }
    return null;
  };
  P.trainThrow = function (c, bm, i) {
    const B = BOSSES[bm.boss], b = bm.b, T = b.trk;
    if (!b.ghost) { c.send({ t: 'toast', key: 'Ghi Bẫy kẹt cứng. Chỉ bẻ được khi Đầu Tàu Ma hoá Hơi Ma.' }); return false; }
    T.lev[i] = b.fightT + B.leverHold;
    this.bossFx(bm, 'lever', { i });
    c.send({ t: 'toast', key: `Đã bẻ Ghi Bẫy! Ghi giữ ${B.leverHold} giây: tàu phải tới ghi trong lúc đó.` });
    return true;
  };
  const wrapUse = P.onUse;
  P.onUse = async function (c, m) {
    // clicking the lever, or a click at nothing while standing at it with something in hand that has no use of its own
    const hit = this.trainLeverAt(c, m), p = c.player, held = p && p.inv.slots[p.sel | 0], it = held && ITEMS[held.id];
    if (hit && (m.x !== undefined || !it || !(it.food || it.use || it.summon || it.ranged || it.vehicle))) { this.trainThrow(c, hit.bm, hit.i); return; }
    return wrapUse.call(this, c, m);
  };

  // ---- to the client: the train's state for the lamps, levers and the bar ----------------------------------------------------
  P.trainSnap = function (m) {
    const b = m.b, T = b.trk; if (!T) return null; const G = this.trainGeo(m), L = G.loop.len;
    const eta = i => (b.ghost && T.v > 0.5 ? +(wrapS(G.spurs[i].sOn - T.s, L) / T.v).toFixed(2) : -1), lev = i => (b.ghost ? (T.lev[i] > b.fightT ? 2 : 1) : 0);
    return { h: [b.home[0], b.home[1], b.home[2]], tk: [MODE[T.mode], +T.v.toFixed(2), lev(0), lev(1), eta(0), eta(1), +T.s.toFixed(2), T.spur, b.stunT > 0 ? +b.stunT.toFixed(1) : 0, T.derails, b.ghost ? b.ghostBroke | 0 : -1, BOSSES[m.boss].ghostBreak] };
  };

  // ---- the arena for worlds without it (generator < v7): the same structure stamped at run time, once -------------------
  P.trainBuildLair = async function (key) {
    const lair = this.bossSt.lairs[key], [X, Y, Z] = lair.pos, B = ghostDepot(this.world.seed >>> 0), G = B.ground, [ax, az] = B.meta.anchor;
    const ox = X - ax, oy = Y - 1 - G, oz = Z - az, cols = new Map(), list = [];
    for (let x = ox; x < ox + B.w; x += CW) for (let z = oz; z < oz + B.d; z += CW) for (const [xx, zz] of [[x, z], [Math.min(x + CW - 1, ox + B.w - 1), Math.min(z + CW - 1, oz + B.d - 1)]]) {
      const cx = Math.floor(xx / CW), cz = Math.floor(zz / CW), k = chunkKey(OVERWORLD, cx, cz); if (!cols.has(k)) cols.set(k, { col: await this.column(OVERWORLD, cx, cz), e: await this.editsOf(OVERWORLD, cx, cz), k, cx, cz });
    }
    const set = (x, y, z, v) => { if (y < 1 || y >= CH - 1) return; const cx = Math.floor(x / CW), cz = Math.floor(z / CW), C = cols.get(chunkKey(OVERWORLD, cx, cz)); if (!C) return; const i = idx(x - cx * CW, y, z - cz * CW); if (C.col.data[i] === v) return; C.col.data[i] = v; if (C.col.base[i] === v) C.e.delete(i); else C.e.set(i, v); this.dirty.add(C.k); list.push([x, y, z, v]); };
    const get = (x, y, z) => { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), C = cols.get(chunkKey(OVERWORLD, cx, cz)); return C ? C.col.data[idx(x - cx * CW, y, z - cz * CW)] : 0; };
    for (let lz = 0; lz < B.d; lz++) for (let lx = 0; lx < B.w; lx++) {
      const x = ox + lx, z = oz + lz;
      for (let y = oy - 6; y < oy; y++) { const cur = get(x, y, z); if (!cur || !SOLID[cur]) set(x, y, z, ID.redrock); }   // under the floor: no holes
      for (let ly = 0; ly < B.h + 4; ly++) { const v = ly < B.h ? B.a[B.i(lx, ly, lz)] : 0; if (v) set(x, oy + ly, z, v === AIR ? 0 : v); else if (ly > G) set(x, oy + ly, z, 0); }
    }
    for (let i = 0; i < list.length; i += 3000) { const part = list.slice(i, i + 3000); for (const o of this.conns.values()) if (o.player && o.player.dim === OVERWORLD) o.send({ t: 'blocks', dim: OVERWORLD, list: part }); }
    lair.built = true; this.bossSave(); this.log('info', `boss lair ${key} (Vòng Ray Cổ) built at ${X},${Y},${Z} (${list.length} blocks)`); void BLOCKS;
  };

  // ---- test and shot harness ("__" worlds): set the train's state directly -------------------------------------------------------
  const wrapDebug = P.onDebug;
  P.onDebug = async function (c, m) {
    if (m.op === 'qdone' && String(this.world.name).startsWith('__') && c.player && c.player.quests) {   // shot tools: chapters already played
      for (const id of m.ids || []) c.player.quests.done[id] = 1; this.sendQuests(c); return c.send({ t: 'debugged', op: m.op });
    }
    if (m.op === 'trainBoss' && String(this.world.name).startsWith('__') && c.player) {
      const bm = this.bossLive('dau_tau_ma'); if (!bm) return c.send({ t: 'debugged', op: m.op, ok: false });
      if (m.noDerail) bm.b.derailDone = BOSSES.dau_tau_ma.derailAt.map(() => true);
      if (m.hp !== undefined) bm.hp = Math.max(1, Math.round(bm.maxHp * m.hp));
      if (m.do === 'charge') { bm.b.casts = []; this.trainCharge(bm); }
      if (m.do === 'steam') { bm.b.casts = []; this.bossCast(bm, m.k || 'xa_hoi', c); }
      if (m.do === 'ghost') { const k = bm.b.derailDone.findIndex(x => !x); if (k >= 0) bm.b.derailDone[k] = true; this.trainGhost(bm); }
      if (m.do === 'derail') { const T = bm.b.trk, G = this.trainGeo(bm); bm.b.ghost = false; T.spur = m.i | 0; T.sp = G.spurs[T.spur].path.len - 4.5; T.mode = 'down'; T.v = 0; bm.b.stunT = BOSSES.dau_tau_ma.stunFor; bm.b.st = 'stun'; this.trainPlace(bm); this.bossFx(bm, 'derail', { i: T.spur }); }
      if (m.do === 'at') { const T = bm.b.trk, G = this.trainGeo(bm); T.s = G.loop.nearest(m.x, null, m.z).s; this.trainPlace(bm); }
      if (m.do === 'freeze') bm.b.cd = 1e9;
      const T = bm.b.trk; return c.send({ t: 'debugged', op: m.op, ok: true, s: T.s, mode: T.mode, home: bm.b.home, v: T.v, lev: T.lev, fightT: bm.b.fightT, ghost: bm.b.ghost, sOn: this.trainGeo(bm).spurs.map(q => q.sOn), L: this.trainGeo(bm).loop.len });
    }
    return wrapDebug.call(this, c, m);
  };
}

// the shape test of bosses.js (repeated here to keep the module import-light): circle, ring or line
function inShapeT(c, px, pz, py) {
  if (Math.abs(py - c.y) > 2.6) return false;
  const dx = px - c.x, dz = pz - c.z;
  if (c.shape === 'line') { const f = dx * Math.cos(c.yaw) + dz * Math.sin(c.yaw), s = -dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw); return f >= -0.5 && f <= c.len && Math.abs(s) <= c.w / 2; }
  return hyp(dx, dz) <= c.r;
}
