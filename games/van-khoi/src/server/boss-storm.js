// Boss 4, Phượng Bão (M7, kỷ 4; PROGRESSION §2, CONTENT §10). A boss mob like the others (bosses.js: loot, XP, quest event,
// reset, HP scaling per player, adds, enrage, the telegraph snapshot), fought on Đấu Trường Mây, the arena island of a v8
// world (sky.js; older worlds get the same island stamped over a flat spot at run time). It flies its own fight:
//   - glide: it circles its target low over the floor (about 2.3 m up, within reach of a blade) and picks an attack:
//       Sét Đánh: three marked spots, lightning falls on each when the wind-up ends (the client draws a storm column over
//                 each mark that brightens until the bolt);
//       Gió Quật: a wide lane in front of it; whoever stands in it when its wings beat is thrown 7 m along the lane, toward
//                 the edge of the island when the boss stands in the middle (there is no wall: the drop is the danger);
//       Mưa Lông: six small feather marks round the target;
//       Lốc Xoáy (phase 3): a ring round itself;
//   - Bổ Nhào (the dive): it climbs to 13 m (out of reach, nothing touches it), marks a lane toward its target, strikes down
//     it when the wind-up ends and stands grounded at the end of the lane for 4.2 s taking ×1.4 damage, then takes off;
//   - Linh Gió (wind wisps) join from phase 2; the bolts come faster when it is enraged (9 minutes).
import { ID, SOLID } from '../shared/blocks.js?v=20261223a';
import { ITEMS } from '../shared/data/items.js?v=20261223a';
import { BOSSES, MIN_WIND, pickWeighted } from '../shared/data/bosses.js?v=20261223a';
import { stormArena, skyGate, ARENA } from '../shared/sky.js?v=20261223a';
import { AIR } from '../shared/buildings.js?v=20261223a';
import { OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261223a';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261223a';
import { bossAddCast, inShape } from './bosses.js?v=20261223a';

const hyp = Math.hypot, rnd = () => Math.random();
const RESET_AFTER = 5, REST_MAX = 300, MODE = { glide: 0, climb: 1, high: 2, dive: 3, grounded: 4 }, DIVE_T = 0.35, SHOVE_T = 0.45;

export function installBossStorm(Server) {
  const P = Server.prototype;
  const SKY = m => BOSSES[m.boss].sky;

  P.skyInit = function (m) {
    const B = BOSSES[m.boss], b = m.b;
    b.castMax = B.castMax; b.fl = { mode: 'glide', t: 0, orbit: rnd() * 6.28, from: null, to: null };
    m.pos[1] = b.home[1] + B.sky.hover;
  };
  // out of reach while it climbs, hangs high or dives; grounded it takes more
  P.skyAbsorb = function (m, c, dmg) {
    const B = BOSSES[m.boss], b = m.b, F = b.fl;
    if (b.st === 'rise' || b.st === 'dead' || (F && (F.mode === 'climb' || F.mode === 'high' || F.mode === 'dive'))) return 0;
    if (!b.engaged) this.bossEngage(m, [c]);
    if (b.exposeT > 0) dmg *= B.exposeTake;
    if (this.strikeBy === 'minion' && B.droneTake) dmg *= B.droneTake;   // the gale throws small drones and robots about: they hit it less
    b.hitBy.set(c.id, (b.hitBy.get(c.id) || 0) + dmg);
    return dmg;
  };
  // a gust: everyone in its lane is hurt a little and thrown along it (the server moves the player, the client feels the push)
  P.skyShove = function (c, dx, dz, d) {
    const p = c.player; p.pos[0] += dx * d; p.pos[2] += dz * d; if (c.mv) c.mv.ref = null;
    c.send({ t: 'shove', v: [+(dx * d / SHOVE_T).toFixed(2), 3.2, +(dz * d / SHOVE_T).toFixed(2)], dur: SHOVE_T, pos: p.pos.slice() });
  };
  P.skyResolve = function (m, cast, players) {
    const B = BOSSES[m.boss], A = B.attacks[cast.k], b = m.b;
    if (cast.k === 'bo_nhao' && b.fl.mode === 'high') { b.fl.mode = 'dive'; b.fl.t = 0; b.fl.from = m.pos.slice(); b.fl.to = [cast.x + Math.cos(cast.yaw) * cast.len, b.home[1] + 0.2, cast.z + Math.sin(cast.yaw) * cast.len]; }
    for (const c of players) {
      const p = c.player; if (p.dim !== m.dim || p.dead || !inShape(cast, p.pos[0], p.pos[2], p.pos[1])) continue;
      this.hurt(c, cast.dmg, 'mob', m.sp);
      if (A && A.push) this.skyShove(c, Math.cos(cast.yaw), Math.sin(cast.yaw), A.push);
    }
    this.bossFx(m, 'hit', { k2: cast.k, cx: +cast.x.toFixed(1), cz: +cast.z.toFixed(1), r: cast.shape === 'line' ? cast.len : cast.r, yaw: +cast.yaw.toFixed(2) });
  };
  const keepIn = (b, R, x, z) => { const dx = x - b.home[0], dz = z - b.home[2], d = hyp(dx, dz); return d <= R ? [x, z] : [b.home[0] + dx / d * R, b.home[2] + dz / d * R]; };
  P.skyDive = function (m, tgt) {   // the lane of the dive, from where it hangs toward the target, kept on the floor
    const B = BOSSES[m.boss], b = m.b, A = B.attacks.bo_nhao, hot = (b.enraged ? 0.8 : 1) * (B.phases[b.ph].hot ? 0.92 : 1), wind = Math.max(MIN_WIND, A.wind * hot);
    const tp = tgt.player.pos, yaw = Math.atan2(tp[2] - m.pos[2], tp[0] - m.pos[0]), R = B.lair.radius - 1;
    let len = Math.min(A.len, hyp(tp[0] - m.pos[0], tp[2] - m.pos[2]) + 4);
    for (; len > 4; len -= 1) { const e = [m.pos[0] + Math.cos(yaw) * len, m.pos[2] + Math.sin(yaw) * len]; if (hyp(e[0] - b.home[0], e[1] - b.home[2]) <= R) break; }
    m.yaw = yaw;
    bossAddCast(b, { k: 'bo_nhao', shape: 'line', x: m.pos[0], z: m.pos[2], y: b.home[1], yaw, len, w: A.w, r: 0, left: wind, total: wind, dmg: A.dmg * (b.enraged ? 1.5 : 1) * (B.phases[b.ph].hot || 1), by: 'boss' });
    this.bossFx(m, 'dive', { yaw: +yaw.toFixed(2), len });
  };

  // ---- the fight, once per mob tick ------------------------------------------------------------------------------------
  P.skyTick = function (m, dt, players) {
    const B = BOSSES[m.boss], S = B.sky, b = m.b, F = b.fl, home = b.home;
    if (b.st === 'dead') { if ((b.deadT += dt) > 6) this.mobs.delete(m.id); m.pos[1] = Math.max(home[1], m.pos[1] - dt * 4); return; }
    if (m.hp <= 0) return;
    // the arena is the island: players below it (at the gate) or far off do not count
    const arena = players.filter(c => c.player.dim === m.dim && hyp(c.player.pos[0] - home[0], c.player.pos[2] - home[2]) <= B.leash && Math.abs(c.player.pos[1] - home[1]) < 24);
    if (b.st === 'rise') { if ((b.riseT -= dt) <= 0) b.st = 'idle'; m.pos[1] = home[1] + S.hover + Math.max(0, b.riseT) * 3; return; }
    if (!b.engaged) {
      m.yaw += dt * 0.4; F.orbit += dt * 0.3; m.pos[1] = home[1] + S.hover + Math.sin(F.orbit * 2) * 0.4;
      if (arena.some(c => hyp(c.player.pos[0] - m.pos[0], c.player.pos[2] - m.pos[2]) <= B.aggro)) this.bossEngage(m, arena);
      return;
    }
    // nobody on the island: its own gust throws players off it (the drop is the danger), so it does not heal for that. After
    // 5 s it stops casting, sends its wisps away and circles its altar with the HP it has; whoever climbs back finds the fight
    // where it was (the enrage clock waits too). Only an arena left empty for REST_MAX s starts over at full health.
    if (!arena.length) {
      if ((b.alone += dt) > REST_MAX) { b.resting = false; this.bossReset(m); return; }
      if (b.alone > RESET_AFTER && !b.resting) { b.resting = true; b.casts = []; for (const id of b.adds) this.mobs.delete(id); b.adds = []; F.mode = 'glide'; F.t = 0; b.exposeT = 0; this.bossFx(m, 'rest', { hp: +(m.hp / m.maxHp).toFixed(3), secs: REST_MAX }); }
      if (b.resting) { F.orbit += dt * 0.3; m.yaw += dt * 0.4; m.pos[0] += (home[0] + Math.cos(F.orbit) * 4 - m.pos[0]) * Math.min(1, dt); m.pos[2] += (home[2] + Math.sin(F.orbit) * 4 - m.pos[2]) * Math.min(1, dt); m.pos[1] += (home[1] + S.hover - m.pos[1]) * Math.min(1, dt * 2); }
      return;
    }
    if (b.resting) { b.resting = false; b.cd = Math.max(b.cd, 2.2); this.bossFx(m, 'resume', { hp: +(m.hp / m.maxHp).toFixed(3) }); }
    b.alone = 0;
    b.fightT += dt; if (arena.length > b.n) this.bossScale(m, arena.length);
    const frac = m.hp / m.maxHp; let ph = 0; for (let i = 0; i < B.phases.length; i++) if (frac <= B.phases[i].at) ph = i;
    if (ph !== b.ph) { b.ph = ph; this.bossFx(m, 'phase', { ph, vi: B.phases[ph].vi }); }
    if (!b.enraged && b.fightT > B.enrageAt) { b.enraged = true; this.bossFx(m, 'enrage'); }
    let tgt = null, td = 1e9; for (const c of arena) { const d = hyp(c.player.pos[0] - m.pos[0], c.player.pos[2] - m.pos[2]); if (d < td) { td = d; tgt = c; } }
    b.target = tgt.id;
    for (let i = b.casts.length - 1; i >= 0; i--) { const x = b.casts[i]; if ((x.left -= dt) > 0) continue; b.casts.splice(i, 1); this.skyResolve(m, x, arena); }
    const PH = B.phases[b.ph];
    if (PH.adds) { if ((b.addT -= dt) <= 0) { b.addT = PH.adds[3]; let alive = 0; for (const id of b.adds) { const a = this.mobs.get(id); if (a && a.hp > 0) alive++; } for (let k = alive; k < PH.adds[1]; k++) { const an = rnd() * 6.28; this.bossAdd(m, PH.adds[0], home[0] + Math.cos(an) * 11, home[2] + Math.sin(an) * 11); } } }
    if (b.exposeT > 0) b.exposeT -= dt;
    F.t += dt;
    if (F.mode === 'climb') { m.pos[1] = home[1] + S.hover + (S.high - S.hover) * Math.min(1, F.t / S.climb); if (F.t >= S.climb) { F.mode = 'high'; F.t = 0; this.skyDive(m, tgt); } return; }
    if (F.mode === 'high') { m.pos[1] = home[1] + S.high + Math.sin(F.t * 3) * 0.3; if (!b.casts.some(x => x.k === 'bo_nhao')) { F.mode = 'glide'; F.t = 0; } return; }
    if (F.mode === 'dive') { const k = Math.min(1, F.t / DIVE_T); for (let a = 0; a < 3; a++) m.pos[a] = F.from[a] + (F.to[a] - F.from[a]) * k; if (k >= 1) { F.mode = 'grounded'; F.t = 0; b.exposeT = B.exposeFor; b.st = 'fight'; this.bossFx(m, 'land'); } return; }
    if (F.mode === 'grounded') { m.pos[1] = home[1] + 0.2; if (b.exposeT <= 0) { F.mode = 'glide'; F.t = 0; b.cd = Math.max(b.cd, 1.2); this.bossFx(m, 'takeoff'); } return; }
    // glide: circle the target low over the floor, face it, keep inside the arena
    const aiming = b.casts.some(x => x.by === 'boss' && x.shape === 'line' && x.k === 'gio_quat');
    F.orbit += dt * (0.55 + (b.enraged ? 0.2 : 0));
    const tp = tgt.player.pos, [wx, wz] = keepIn(b, B.lair.radius - 2, tp[0] + Math.cos(F.orbit) * S.orbit, tp[2] + Math.sin(F.orbit) * S.orbit);
    const dx = wx - m.pos[0], dz = wz - m.pos[2], d = hyp(dx, dz), sp = B.speed * dt * (b.enraged ? 1.3 : 1);
    if (!aiming && d > 0.2 && !F.still) { m.pos[0] += dx / d * Math.min(d, sp); m.pos[2] += dz / d * Math.min(d, sp); }   // still: the shot tool holds it in place
    m.pos[1] += (home[1] + S.hover + Math.sin(F.t * 1.7) * 0.25 - m.pos[1]) * Math.min(1, dt * 3);
    if (!aiming) { const want = Math.atan2(tp[2] - m.pos[2], tp[0] - m.pos[0]); let dy = want - m.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; m.yaw += dy * Math.min(1, dt * 6); }
    if (!b.casts.some(x => x.by === 'boss') && (b.cd -= dt) <= 0) {
      const name = pickWeighted(PH.pick, rnd);
      if (name === 'bo_nhao') { F.mode = 'climb'; F.t = 0; this.bossFx(m, 'climb'); }
      else {
        const n0 = b.casts.length; this.bossCast(m, name, tgt);
        for (let i = n0; i < b.casts.length; i++) { const x = b.casts[i]; x.y = home[1]; if (name === 'gio_quat') { x.x = m.pos[0]; x.z = m.pos[2]; } }   // marks lie on the floor, not at its flying height
        if (name === 'set_danh') this.bossFx(m, 'thunder');
      }
      b.cd = (PH.gap[0] + rnd() * (PH.gap[1] - PH.gap[0])) * (b.enraged ? 0.7 : 1);
    }
  };
  P.skySnap = function (m) { const F = m.b.fl; return F ? { fl: [MODE[F.mode], +(m.pos[1] - m.b.home[1]).toFixed(2), m.b.exposeT > 0 ? +m.b.exposeT.toFixed(1) : 0] } : null; };

  // ---- the arena for worlds older than v8: the same island stamped high over a flat spot at run time, its gate under it ----
  const lairPos = P.bossLairPos;
  P.bossLairPos = async function (key) {
    const r = await lairPos.call(this, key);
    if (BOSSES[key].lair.style !== 'sky' || r.gen || r.sky || r.built) return r;
    const g = r.pos.slice(); r.ground = g; r.pos = [g[0], Math.min(150, Math.max(g[1] + 72, 128)) + 1, g[2]]; r.sky = true; this.bossSave();
    return r;
  };
  P.skyBuildLair = async function (key) {
    const lair = this.bossSt.lairs[key], [X, Y, Z] = lair.pos, seed = this.world.seed >>> 0, cols = new Map(), list = [];
    const A = stormArena(seed), G8 = skyGate(seed), ox = X - A.meta.anchor[0], oy = Y - 1 - A.ground, oz = Z - A.meta.anchor[1];
    const gx = X + ARENA.R + 8, gz = Z + 2, gy = lair.ground ? Math.max(2, await this.bossSurface(gx, gz)) : Y - 72, gox = gx - G8.meta.anchor[0], goy = gy - 1 - G8.ground, goz = gz - G8.meta.anchor[1];
    const need = async (x, z) => { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), k = chunkKey(OVERWORLD, cx, cz); if (!cols.has(k)) cols.set(k, { col: await this.column(OVERWORLD, cx, cz), e: await this.editsOf(OVERWORLD, cx, cz), k, cx, cz }); };
    for (const [bx, bz, B] of [[ox, oz, A], [gox, goz, G8]]) for (let x = bx; x < bx + B.w + CW; x += CW) for (let z = bz; z < bz + B.d + CW; z += CW) await need(Math.min(x, bx + B.w - 1), Math.min(z, bz + B.d - 1));
    const set = (x, y, z, v) => { if (y < 1 || y >= CH - 1) return; const cx = Math.floor(x / CW), cz = Math.floor(z / CW), C = cols.get(chunkKey(OVERWORLD, cx, cz)); if (!C) return; const i = idx(x - cx * CW, y, z - cz * CW); if (C.col.data[i] === v) return; C.col.data[i] = v; if (C.col.base[i] === v) C.e.delete(i); else C.e.set(i, v); this.dirty.add(C.k); list.push([x, y, z, v]); };
    for (const [bx, by, bz, B] of [[ox, oy, oz, A], [gox, goy, goz, G8]]) for (let ly = 0; ly < B.h; ly++) for (let lz = 0; lz < B.d; lz++) for (let lx = 0; lx < B.w; lx++) { const v = B.a[B.i(lx, ly, lz)]; if (v) set(bx + lx, by + ly, bz + lz, v === AIR ? 0 : v); }
    lair.pad = [ox + A.meta.shrine[0], oy + A.meta.shrine[1], oz + A.meta.shrine[2]]; lair.gatePad = [gox + G8.meta.pad[0], goy + G8.meta.pad[1], goz + G8.meta.pad[2]];
    for (let i = 0; i < list.length; i += 3000) { const part = list.slice(i, i + 3000); for (const o of this.conns.values()) if (o.player && o.player.dim === OVERWORLD) o.send({ t: 'blocks', dim: OVERWORLD, list: part }); }
    lair.built = true; this.bossSave(); this.log('info', `boss lair ${key} (Đấu Trường Mây) built at ${X},${Y},${Z} (${list.length} blocks)`); void SOLID; void ID;
  };

  // the horn only sounds on the arena itself: from the ground under the island it points up
  const wrapUse = P.onUse;
  P.onUse = async function (c, m) {
    const p = c.player, held = p && !p.dead && p.inv.slots[p.sel | 0], it = held && ITEMS[held.id];
    if (it && it.summon && BOSSES[it.summon] && BOSSES[it.summon].sky && p.dim === OVERWORLD) {
      const lair = await this.bossLairPos(it.summon), dx = lair.pos[0] - p.pos[0], dz = lair.pos[2] - p.pos[2];
      if (hyp(dx, dz) <= 28 && lair.pos[1] - p.pos[1] > 8) return c.send({ t: 'toast', key: `${it.vi} vang lên mà gió không đáp: Đấu Trường Mây ở trên đầu bạn, cao ${Math.round(lair.pos[1] - p.pos[1])} m. Lên bằng Đá Dịch Chuyển hoặc khí cầu.` });
    }
    return wrapUse.call(this, c, m);
  };

  // ---- test and shot harness ("__" worlds) ---------------------------------------------------------------------------------
  const wrapDebug = P.onDebug;
  P.onDebug = async function (c, m) {
    if (m.op === 'stormBoss' && String(this.world.name).startsWith('__') && c.player) {
      const bm = this.bossLive('phuong_bao'); if (!bm) return c.send({ t: 'debugged', op: m.op, ok: false });
      const tgt = c, F = bm.b.fl;
      if (m.hp !== undefined) bm.hp = Math.max(1, Math.round(bm.maxHp * m.hp));
      if (m.do === 'freeze') { bm.b.cd = 1e9; F.still = m.still !== undefined ? !!m.still : F.still; }
      if (m.do === 'bolt') { bm.b.casts = []; this.bossCast(bm, 'set_danh', tgt); for (const x of bm.b.casts) x.y = bm.b.home[1]; if (m.hold) for (const x of bm.b.casts) { x.left = x.total = m.hold; } this.bossFx(bm, 'thunder'); }
      if (m.do === 'gust') { bm.b.casts = []; this.bossCast(bm, 'gio_quat', tgt); for (const x of bm.b.casts) { x.y = bm.b.home[1]; if (m.hold) x.left = x.total = m.hold; } }
      if (m.do === 'dive') { bm.b.casts = []; F.mode = 'climb'; F.t = 0; if (m.hold) { F.t = BOSSES.phuong_bao.sky.climb; this.skyTick(bm, 0.001, [...this.conns.values()].filter(o => o.player)); for (const x of bm.b.casts) x.left = x.total = m.hold; } }
      if (m.do === 'at') { bm.pos[0] = m.x; bm.pos[2] = m.z; if (m.y !== undefined) bm.pos[1] = m.y; if (m.yaw !== undefined) bm.yaw = m.yaw; }
      if (m.do === 'ground') { F.mode = 'grounded'; F.t = 0; bm.b.exposeT = m.secs || 30; bm.pos[1] = bm.b.home[1] + 0.2; }
      return c.send({ t: 'debugged', op: m.op, ok: true, mode: F.mode, home: bm.b.home, pos: bm.pos.slice(), casts: bm.b.casts.length });
    }
    return wrapDebug.call(this, c, m);
  };
}
