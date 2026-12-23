// M7 sky on the server (kỷ 4; CONTENT §10, §13; PROGRESSION §5 chương 4):
//   - Đá Dịch Chuyển: a right click on the waystone of a gate on the ground carries the player up to the sky shrine of the
//     island over it; the waystone of the shrine carries them back down. This is the route to Đấu Trường Mây that works
//     without vehicles (the vehicle system gives the other one);
//   - Cá Đuối Trời (mob_skyray): up to three glide in rings round every sky island a player is near; passive until hit,
//     then it turns, dives and bites, and goes back to its ring when the player runs off or it has bitten enough;
//   - Bè Cướp (mob_bandit_raft): a raft with three bandits drifting on wide water more than 300 m from the village; its
//     archer shoots arrows at whoever comes within 26 m. An arrow flies (the client draws it) and hurts only if the player
//     is still where it was aimed when it lands, so it can be dodged;
//   - chest loot of the new sites; the quest hooks of chapter 4 (vehicle events, arriving on an island).
// Events for the vehicle system (documented in docs/design/PROGRESSION.md §5): this.questEvent(c, { type: 'vehicle.activated',
// kind }) when a player starts a vehicle they built, this.questEvent(c, { type: 'vehicle.altitude', kind, y }) while flying.
import { ID, SOLID } from '../shared/blocks.js?v=20261223a';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261223a';
import { FAUNA } from '../shared/data/fauna.js?v=20261223a';
import { BOSSES } from '../shared/data/bosses.js?v=20261223a';
import { genFor } from '../shared/gen.js?v=20261223a';
import { rollGear } from '../shared/inventory.js?v=20261223a';
import { OVERWORLD } from '../shared/dimensions.js?v=20261223a';
import { SEA } from '../shared/worldgen.js?v=20261223a';

const hyp = Math.hypot, rnd = () => Math.random();
const RAY_NEAR = 170, RAY_MAX = 3, RAFT_NEAR = 110, ARROW_V = 24, ARROW_HIT = 1.4;
const LOOT = {
  sky_island: { items: [['steel_plate', 2, 5, 0.6], ['brass_plate', 1, 3, 0.5], ['cloudstone', 4, 12, 0.7], ['jade_gem', 1, 2, 0.35], ['travel_charm', 1, 2, 0.4], ['phoi_thep', 1, 2, 0.35]], gear: [0.45, 3, 2] },
  sky_arena: { items: [['steel_plate', 3, 6, 0.8], ['cloudstone', 6, 14, 0.8], ['travel_charm', 2, 3, 0.6], ['cooked_fish', 4, 8, 0.7]], gear: [0.5, 3, 2] },
  wreck_airship: { sure: [['loi_neo_hong', 1]], items: [['brass_plate', 2, 4, 0.7], ['steel_plate', 1, 3, 0.5], ['paper', 4, 10, 0.6], ['balloon_cloth', 4, 10, 0.7], ['coal', 4, 10, 0.5]], gear: [0.35, 3, 1] },
  sunken_city: { sure: [['ban_do_gio', 1]], items: [['jade_gem', 1, 3, 0.6], ['silver_dust', 2, 6, 0.6], ['brass_plate', 1, 4, 0.5], ['sea_lamp', 2, 6, 0.6], ['steel_plate', 1, 3, 0.4]], gear: [0.5, 3, 2] },
};
const SURE_ONCE = { sunken_city: 'temple', wreck_airship: 'any' };

export function installSky(Server) {
  const P = Server.prototype;
  const gen = S => genFor(S.world.genVersion);

  // ---- islands: the generated ones of a v8 world, plus the arena stamped at run time in an older world ----------------------
  P.skyIslandsOf = function () {
    const g = gen(this), out = g.skyIslands ? g.skyIslands(this.world.seed).slice() : [];
    const L = this.bossSt && this.bossSt.lairs.phuong_bao;
    if (L && L.sky && L.built && L.pad) out.push({ kind: 'sky_arena', x: L.pos[0], z: L.pos[2], top: L.pos[1] - 1, R: 39, floor: 19, pad: L.pad, gate: L.gatePad, lair: true, runtime: true });
    return out;
  };
  // the island a position stands on (inside its radius, at most 12 m over its top and not far under it), or null
  P.skyIslandAt = function (pos) {
    for (const I of this.skyIslandsOf()) if (hyp(pos[0] - I.x, pos[2] - I.z) <= I.R + 4 && pos[1] >= I.top - 4 && pos[1] <= I.top + 14) return I;
    return null;
  };
  P.onSkyIsland = function (p) { return !!(p && p.dim === OVERWORLD && !p.dead && this.skyIslandAt(p.pos)); };

  // ---- Đá Dịch Chuyển -------------------------------------------------------------------------------------------------------
  P.skyWarp = async function (c, x, y, z) {
    const p = c.player, I = this.skyIslandsOf(); let to = null, name = null, up = false;
    const shrine = I.find(q => hyp(q.pad[0] - x, q.pad[2] - z) < 6 && Math.abs(q.pad[1] - y) < 4);
    if (shrine) {
      if (shrine.gate) to = [shrine.gate[0] + 0.5, shrine.gate[1], shrine.gate[2] + 0.5];
      else { const gy = await this.bossSurface(Math.floor(shrine.x), Math.floor(shrine.z)); if (gy < 0) return c.send({ t: 'toast', key: 'Dưới đảo này chỉ có nước: Đá Dịch Chuyển không có chỗ đáp. Hãy xuống bằng khí cầu.' }); to = [shrine.x + 0.5, gy, shrine.z + 0.5]; }
      name = 'mặt đất dưới ' + (shrine.kind === 'sky_arena' ? 'Đấu Trường Mây' : 'Đảo Trời');
    } else {
      const gate = I.find(q => q.gate && hyp(q.gate[0] - x, q.gate[2] - z) < 6 && Math.abs(q.gate[1] - y) < 4);
      if (!gate) return c.send({ t: 'toast', key: 'Đá Dịch Chuyển im lặng: không có đảo trời nào nối với nó.' });
      to = [gate.pad[0] + 0.5, gate.pad[1], gate.pad[2] + 0.5]; name = gate.kind === 'sky_arena' ? 'Đấu Trường Mây (đảo trời)' : 'Đảo Trời'; up = true;
    }
    p.pos = to; if (c.mv) c.mv.ref = null;
    c.send({ t: 'tp', dim: p.dim, pos: p.pos, name }); c.send({ t: 'skyfx', e: up ? 'warpUp' : 'warpDown', pos: to });
    this.log('info', `${c.name} took a waystone ${up ? 'up to' : 'down from'} ${name}`);
    if (up && this.questEvent) this.questEvent(c, { type: 'sky', how: 'waystone', pos: to });
  };
  const wrapUse = P.onUse;
  P.onUse = async function (c, m) {
    const p = c.player;
    if (p && !p.dead && m.x !== undefined && p.dim === OVERWORLD && (await this.blockAt(p.dim, m.x, m.y, m.z)) === ID.sky_waystone) {
      if (hyp(p.pos[0] - m.x - 0.5, p.pos[2] - m.z - 0.5) > 6) return;
      return this.skyWarp(c, m.x, m.y, m.z);
    }
    return wrapUse.call(this, c, m);
  };

  // ---- chests of the new sites ----------------------------------------------------------------------------------------------
  const structureLoot = P.structureLoot;
  P.structureLoot = async function (key, b) {
    const [dim, xyz] = key.split('/'), [x, y, z] = xyz.split(',').map(Number);
    const zs = dim === OVERWORLD ? (this.genZones ? this.genZones() : []) : [];
    const site = zs.find(q => LOOT[q.kind] && Math.abs(x - q.x) <= 72 && Math.abs(z - q.z) <= 72 && (q.kind === 'sky_island' || q.kind === 'sky_arena' ? y > q.h - 30 : y < (q.kind === 'sunken_city' ? SEA + 10 : q.h + 30)))
      || (this.bossSt && this.bossSt.lairs.phuong_bao && this.bossSt.lairs.phuong_bao.sky && hyp(x - this.bossSt.lairs.phuong_bao.pos[0], z - this.bossSt.lairs.phuong_bao.pos[2]) < 60 && y > 100 ? { kind: 'sky_arena' } : null);
    if (!site) return structureLoot.call(this, key, b);
    let h = (x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ this.world.seed) >>> 0; const r = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296);
    const T = LOOT[site.kind]; let i = 0;
    const sure = T.sure && (SURE_ONCE[site.kind] === 'any' || (Math.abs(x - site.x) <= 3 && Math.abs(z - site.z) <= 3));   // Thành Chìm: the temple's chest
    if (sure) for (const [k, n] of T.sure) b.slots[(i++ * 7 + 3) % 30] = { id: ITEM[k], n };
    for (const [k, a, bb, ch] of T.items) if (ITEM[k] !== undefined && r() < ch) { b.slots[(i * 7 + 3) % 30] = { id: ITEM[k], n: a + Math.floor(r() * (bb - a + 1)) }; i++; }
    const [gch, tier, rar] = T.gear, gear = ITEMS.filter(it => it && it.gear && !it.named && it.gear.tier <= tier);
    if (gear.length && r() < gch) { const it = gear[Math.floor(r() * gear.length)]; b.slots[(i++ * 7 + 3) % 30] = { id: it.id, n: 1, d: rollGear(r, rar) }; }
    b.site = site.kind;
  };

  // ---- Cá Đuối Trời and Bè Cướp ----------------------------------------------------------------------------------------------
  const wrapTick = P.tickMobs;
  P.tickMobs = function (dt) {
    const r = wrapTick.call(this, dt);
    this._skyAcc = (this._skyAcc || 0) + dt;
    if (this._skyAcc >= 1 && this.mobsOn !== false) { this._skyAcc = 0; this.skySpawns(); }
    this.skyArrows(dt);
    return r;
  };
  P.skySpawns = function () {
    if (this.mode() === 'creative') return;
    const players = [...this.conns.values()].filter(c => c.player && !c.player.dead && c.player.dim === OVERWORLD);
    if (!players.length) return;
    const islands = this.skyIslandsOf();
    for (const I of islands) {
      if (!players.some(c => hyp(c.player.pos[0] - I.x, c.player.pos[2] - I.z) < RAY_NEAR)) continue;
      let n = 0; for (const m of this.mobs.values()) if (m.custom === 'skyray' && m.isl === I.x + ',' + I.z && m.hp > 0) n++;
      if (n >= RAY_MAX || rnd() > 0.5) continue;
      const a = rnd() * 6.28, R = I.R + 6 + rnd() * 10, alt = I.top + 3 + rnd() * 9;
      const m = this.spawnMob('mob_skyray', OVERWORLD, I.x + Math.cos(a) * R, alt, I.z + Math.sin(a) * R, { plain: true, tier: 4 });
      if (m) Object.assign(m, { custom: 'skyray', isl: I.x + ',' + I.z, home: [I.x, alt, I.z], ring: R, ang: a, dirn: rnd() < 0.5 ? 1 : -1, rad: 1.4, state: 'wander' });
    }
    // rafts: one at a time near a player far out, on wide open water
    if ((this._raftAcc = (this._raftAcc || 0) + 1) % 4) return;
    const vc = this.villageCentre ? this.villageCentre() : [0, 0];
    for (const c of players) {
      const p = c.player; if (hyp(p.pos[0] - vc[0], p.pos[2] - vc[1]) < 300) continue;
      if ([...this.mobs.values()].some(m => m.custom === 'raft' && m.hp > 0 && hyp(m.pos[0] - p.pos[0], m.pos[2] - p.pos[2]) < RAFT_NEAR)) continue;
      if (rnd() > 0.35) continue;
      for (let k = 0; k < 6; k++) {
        const a = rnd() * 6.28, d = 30 + rnd() * 30, x = Math.floor(p.pos[0] + Math.cos(a) * d), z = Math.floor(p.pos[2] + Math.sin(a) * d);
        if (!this.skyWideWater(x, z)) continue;
        const m = this.spawnMob('mob_bandit_raft', OVERWORLD, x + 0.5, SEA + 0.85, z + 0.5, { plain: true, tier: 4 });
        if (m) Object.assign(m, { custom: 'raft', rad: 1.8, yaw: rnd() * 6.28, state: 'wander', cd: 1.5 });
        break;
      }
    }
  };
  P.skyWideWater = function (x, z) { for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3]]) { if (this.mobBlock(OVERWORLD, x + dx, SEA, z + dz) !== ID.water || this.mobBlock(OVERWORLD, x + dx, SEA + 1, z + dz) !== 0) return false; } return true; };
  P.tickCustomMob = function (m, dt, players) {
    let best = null, bd = 1e9; for (const c of players) { if (c.player.dim !== m.dim) continue; const d = hyp(c.player.pos[0] - m.pos[0], c.player.pos[1] - m.pos[1], c.player.pos[2] - m.pos[2]); if (d < bd) { bd = d; best = c; } }
    if (m.hp <= 0) { if ((m.t += dt) > 1.6) this.mobs.delete(m.id); if (m.custom === 'skyray') m.pos[1] -= dt * 6; return; }
    if (!best || bd > (m.custom === 'skyray' ? 200 : 120)) { this.mobs.delete(m.id); return; }
    m.cd -= dt; m.t += dt;
    if (m.frozen || m.calmUntil > Date.now()) return;
    if (m.custom === 'skyray') return this.skyRayTick(m, dt);
    return this.raftTick(m, dt, players);
  };
  // a sky-ray: glides its ring; hit, it hunts the one who hit it, bites, swings away, comes back; gives up after 12 s or 40 m
  P.skyRayTick = function (m, dt) {
    const F = FAUNA[m.sp], tc = m.hurtBy != null ? this.conns.get(m.hurtBy) : null, tp = tc && tc.player;
    const angry = tp && !tp.dead && Date.now() - (m.hurtAt || 0) < 12000 && hyp(tp.pos[0] - m.home[0], tp.pos[2] - m.home[2]) < m.ring + 40;
    if (angry) {
      m.state = 'chase'; const dx = tp.pos[0] - m.pos[0], dy = tp.pos[1] + 1.1 - m.pos[1], dz = tp.pos[2] - m.pos[2], d = Math.max(0.01, hyp(dx, dy, dz));
      if (m.backoff > 0) { m.backoff -= dt; m.pos[0] -= dx / d * F.speed * 0.8 * dt; m.pos[2] -= dz / d * F.speed * 0.8 * dt; m.pos[1] += 2.5 * dt; m.yaw = Math.atan2(-dz, -dx); return; }
      m.yaw = Math.atan2(dz, dx);
      if (d < 2.3 && m.cd <= 0) { m.cd = 1.4; m.act = 1; m.backoff = 1.2; this.hurt(tc, F.dmg * (m.tdmg || 1), 'mob', m.sp); return; }
      const st = Math.min(d, F.speed * 1.2 * dt); m.pos[0] += dx / d * st; m.pos[1] += dy / d * st; m.pos[2] += dz / d * st; return;
    }
    // back to the ring and glide it, rising and dipping slowly
    m.state = 'wander'; m.ang += m.dirn * F.speed / m.ring * dt * 0.7;
    const wx = m.home[0] + Math.cos(m.ang) * m.ring, wz = m.home[2] + Math.sin(m.ang) * m.ring, wy = m.home[1] + Math.sin(m.ang * 2 + m.id) * 1.6;
    const dx = wx - m.pos[0], dy = wy - m.pos[1], dz = wz - m.pos[2], d = hyp(dx, dz);
    if (d > 0.05) { const st = Math.min(d, F.speed * dt); m.pos[0] += dx / d * st; m.pos[2] += dz / d * st; m.yaw = Math.atan2(dz, dx); }
    m.pos[1] += dy * Math.min(1, dt * 1.5);
  };
  // a bandit raft: drifts along the water and turns at the shore; its archer shoots whoever is in range
  P.raftTick = function (m, dt, players) {
    const F = FAUNA[m.sp]; let tgt = null, td = 1e9;
    for (const c of players) { const p = c.player; if (p.dim !== m.dim || p.dead) continue; const d = hyp(p.pos[0] - m.pos[0], p.pos[2] - m.pos[2]); if (d < td && Math.abs(p.pos[1] - m.pos[1]) < 14) { td = d; tgt = c; } }
    if (tgt && td < F.ranged.range && this.mode() !== 'creative') {
      m.state = 'chase'; const tp = tgt.player.pos; m.yaw = Math.atan2(tp[2] - m.pos[2], tp[0] - m.pos[0]);
      if (m.cd <= 0) { m.cd = F.ranged.every; m.act = 1; this.skyShoot(m, tgt); }
      if (td > 14) this.raftMove(m, F.speed * 0.6, dt);   // closes in a little, keeps its distance
      return;
    }
    m.state = 'wander'; if (m.t > 6 + rnd() * 6) { m.t = 0; m.yaw += (rnd() - 0.5) * 1.6; }
    this.raftMove(m, F.speed * 0.45, dt);
  };
  P.raftMove = function (m, v, dt) {
    const nx = m.pos[0] + Math.cos(m.yaw) * v * dt, nz = m.pos[2] + Math.sin(m.yaw) * v * dt, ax = nx + Math.cos(m.yaw) * 2.2, az = nz + Math.sin(m.yaw) * 2.2;
    if (this.mobBlock(m.dim, ax, SEA, az) === ID.water && !SOLID[this.mobBlock(m.dim, ax, SEA + 1, az)]) { m.pos[0] = nx; m.pos[2] = nz; m.pos[1] = SEA + 0.85; }
    else m.yaw += 1.4 + rnd();
  };
  P.skyShoot = function (m, c) {
    const p = c.player, from = [m.pos[0] + Math.cos(m.yaw) * 0.6, m.pos[1] + 1.7, m.pos[2] + Math.sin(m.yaw) * 0.6], to = [p.pos[0], p.pos[1] + 1.1, p.pos[2]];
    const dur = Math.max(0.5, hyp(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / ARROW_V);
    (this._arrows ||= []).push({ c, from, to, left: dur, dmg: FAUNA[m.sp].ranged.dmg * (m.tdmg || 1), sp: m.sp });
    const msg = { t: 'arrow', from: from.map(v => +v.toFixed(2)), to: to.map(v => +v.toFixed(2)), dur: +dur.toFixed(2) };
    for (const o of this.conns.values()) if (o.player && o.player.dim === m.dim && hyp(o.player.pos[0] - m.pos[0], o.player.pos[2] - m.pos[2]) < 90) o.send(msg);
  };
  P.skyArrows = function (dt) {
    const A = this._arrows; if (!A || !A.length) return;
    for (let i = A.length - 1; i >= 0; i--) {
      const a = A[i]; if ((a.left -= dt) > 0) continue; A.splice(i, 1);
      const p = a.c.player; if (!p || p.dead || !this.conns.has(a.c.id)) continue;
      if (hyp(p.pos[0] - a.to[0], p.pos[2] - a.to[2]) <= ARROW_HIT && Math.abs(p.pos[1] + 1.1 - a.to[1]) < 2) { this.hurt(a.c, a.dmg, 'mob', a.sp); this.skyArrowHits = (this.skyArrowHits || 0) + 1; }
      else this.skyArrowMiss = (this.skyArrowMiss || 0) + 1;
    }
  };

  // ---- quest hooks: arriving on an island counts for chapter 4 (any route: waystone, vehicle, or a ladder of blocks) --------
  const wrapEvent = P.questEvent;
  P.questEvent = function (c, ev) {
    if (ev && ev.type === 'pos' && c.player && c.player.quests && c.player.quests.active.some(q => q.state === 'active' && q.steps[q.step] && q.steps[q.step].type === 'vehicle' && (q.steps[q.step].alt || []).some(a => a.sky)) && this.onSkyIsland(c.player)) wrapEvent.call(this, c, { type: 'sky', how: 'walk', pos: c.player.pos.slice() });
    return wrapEvent.call(this, c, ev);
  };

  // ---- the physics vehicles (vehicles.js) report to the quests: vehicle.activated {kind} when a Lõi Neo build becomes a body,
  // vehicle.altitude {kind, y} once a second for everyone riding a body (y: the rider's height)
  if (P.vActivate) {
    const wrapAct = P.vActivate;
    P.vActivate = async function (c, x, y, z) { const r = await wrapAct.call(this, c, x, y, z); if (r && r.vehicle) this.questEvent(c, { type: 'vehicle.activated', kind: r.vehicle.kind }); return r; };
  }
  if (P.tickVehicles) {
    const wrapVT = P.tickVehicles;
    P.tickVehicles = function (...a) {
      const r = wrapVT.apply(this, a);
      if ((this._vAltAt = (this._vAltAt || 0) + 1) % 20 === 0) for (const v of this.vehicles.values()) for (const [cid] of v.riders) { const rc = this.conns.get(cid); if (rc && rc.player) this.questEvent(rc, { type: 'vehicle.altitude', kind: v.kind, y: rc.player.pos[1] }); }
      return r;
    };
  }

  // ---- chapter 4: the tracker points at the sites; a world without them (made before v8) has Bà Lão Gió hand over what they keep
  const wrapSetup = P.questMainSetup;
  P.questMainSetup = function (c, q) {
    if (wrapSetup) wrapSetup.call(this, c, q);
    const zs = this.genZones ? this.genZones() : [];
    for (const st of q.steps) if (st.site && !zs.some(z => z.kind === st.site)) { this.giveOrDrop(c, [[ITEM[st.item], st.n]]); c.send({ t: 'toast', key: `Bà Lão Gió đưa con ${ITEMS[ITEM[st.item]].vi}: vùng này không có ${st.site === 'wreck_airship' ? 'Xác Khí Cầu' : 'Thành Chìm'}.` }); }
  };
  const wrapMark = P.questMarkLairs;
  P.questMarkLairs = function (c) {
    if (wrapMark) wrapMark.call(this, c);
    const zs = this.genZones ? this.genZones() : [];
    for (const q of c.player.quests.active) for (const st of q.steps) {
      if (st.mark) continue;
      if (st.site) { const z = zs.find(o => o.kind === st.site); if (z) st.mark = [z.x, z.h + 1, z.z]; }
      else if (st.type === 'vehicle' && (st.alt || []).some(a => a.sky)) {
        const I = this.skyIslandsOf(), g = I.find(i => i.lair && i.gate) || I.find(i => i.gate), L = this.bossSt && this.bossSt.lairs.phuong_bao;
        if (g) st.mark = g.gate.slice(); else if (L && L.ground) st.mark = [L.ground[0] + 35, L.ground[1], L.ground[2] + 2];
      }
    }
  };

  // ---- test and shot harness ("__" worlds) ---------------------------------------------------------------------------------
  const wrapDebug = P.onDebug;
  P.onDebug = async function (c, m) {
    if (String(this.world.name).startsWith('__') && c.player && m.op === 'skySpawn') {
      const p = c.player, sp = m.sp; let mob = null;
      if (sp === 'mob_skyray') { const I = this.skyIslandsOf()[0] || { x: p.pos[0], z: p.pos[2], top: p.pos[1], R: 10 }; mob = this.spawnMob(sp, OVERWORLD, m.x ?? p.pos[0] + 6, m.y ?? p.pos[1] + 3, m.z ?? p.pos[2], { plain: true, tier: 4 }); Object.assign(mob, { custom: 'skyray', isl: I.x + ',' + I.z, home: [m.hx ?? I.x, m.y ?? I.top + 6, m.hz ?? I.z], ring: m.ring ?? I.R + 8, ang: 0, dirn: 1, rad: 1.4, state: 'wander', frozen: !!m.frozen }); }
      else { mob = this.spawnMob('mob_bandit_raft', OVERWORLD, m.x, SEA + 0.85, m.z, { plain: true, tier: 4 }); Object.assign(mob, { custom: 'raft', rad: 1.8, yaw: m.yaw || 0, state: 'wander', cd: 1.5, frozen: !!m.frozen }); }
      return c.send({ t: 'debugged', op: m.op, id: mob.id });
    }
    if (String(this.world.name).startsWith('__') && c.player && m.op === 'skyIslands') return c.send({ t: 'debugged', op: m.op, list: this.skyIslandsOf(), zones: this.genZones().filter(z => ['sunken_city', 'wreck_airship', 'old_station', 'fortress_ruin', 'sky_gate'].includes(z.kind)) });
    return wrapDebug.call(this, c, m);
  };
  void BOSSES;
}
