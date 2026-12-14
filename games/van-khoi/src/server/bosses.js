// Bosses (M5 part D): Mộc Quỷ Rễ Sâu (era 1) and Giun Khoan Mỏ Sâu (era 2). A boss is a mob in `this.mobs` flagged
// `boss`, so melee and skills use the normal damage path (mobs.js onAttack); mobs.js only calls the hooks below.
//   - lair: generator v6 builds the arenas into the world (zones with `lair`, structures.js); for older worlds a flat
//     arena the server finds near the start region at run time and stamps with existing blocks once
//     (no worldgen change); the boss is called by crafted summon items used at the arena;
//   - attacks are telegraphed: a shape on the ground with a wind-up of at least MIN_WIND seconds, damage lands at the end
//     on whoever still stands inside; phases by HP; adds; enrage timer; HP scales with the party (PROGRESSION §3);
//   - it resets when nobody alive is within the leash for 5 s; it never despawns;
//   - death: personal loot per participant, XP through grantXp, quest event `{type:'kill', boss}` (guarded: other agents).
import { ID, SOLID, BLOCKS } from '../shared/blocks.js?v=20261214c';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261214c';
import { FAUNA, ELITE } from '../shared/data/fauna.js?v=20261214c';
import { BOSSES, BOSS_KEYS, ADD_DEFS, BOSS_LOOT, ELITE_LOOT, MIN_WIND, hpScale, rollNamed, pickWeighted } from '../shared/data/bosses.js?v=20261214c';
import { rollGear } from '../shared/inventory.js?v=20261214c';
import { OVERWORLD } from '../shared/dimensions.js?v=20261214c';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261214c';
import { chunkKey } from '../shared/dimensions.js?v=20261214c';

let nextId = 1e6;
const rnd = () => Math.random();
const hyp = Math.hypot;
const SEND_R = 100, RESET_AFTER = 5, RISE = 3, CAST_MAX = 8;

const FOLIAGE = /leaves|_log$|^log$|bamboo|thatch|tallgrass|fern|flower|drybush|sapling|glowshroom|lantern|torch/;
const isGround = b => b > 0 && SOLID[b] && !FOLIAGE.test(BLOCKS[b].id);
const hash = (a, b) => { let h = (a ^ Math.imul(b, 0x9e3779b1)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const COMPASS = ['Đông', 'Nam', 'Tây', 'Bắc'];
const dirName = (dx, dz) => { const a = Math.atan2(dz, dx), k = Math.round(a / (Math.PI / 4)); return ['Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc', 'Bắc', 'Đông Bắc'][((k % 8) + 8) % 8] || COMPASS[0]; };

// is (px,pz) inside the shape of a cast?
export function inShape(c, px, pz, py = c.y) {
  if (Math.abs(py - c.y) > 2.6) return false;
  const dx = px - c.x, dz = pz - c.z;
  if (c.shape === 'line') { const f = dx * Math.cos(c.yaw) + dz * Math.sin(c.yaw), s = -dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw); return f >= -0.5 && f <= c.len && Math.abs(s) <= c.w / 2; }
  return hyp(dx, dz) <= c.r;
}

export const bossAddCast = (b, o) => { if (b.casts.length < (b.castMax || CAST_MAX)) b.casts.push(o); };
export function installBosses(Server) {
  const P = Server.prototype;

  // ---- persistence ------------------------------------------------------------------------------------------------
  P.bossLoad = function () {   // returns a promise; this.bossSt is set once the record is read
    return this._bossP ||= this.store.get('world_state', `${this.worldId}/bosses`).then(v => { this.bossSt = v || { v: 1, lairs: {}, awake: {}, down: {} }; }, () => { this.bossSt = { v: 1, lairs: {}, awake: {}, down: {} }; });
  };
  P.bossSave = function () { if (this.bossSt) this.store.put('world_state', `${this.worldId}/bosses`, this.bossSt).catch(() => {}); };

  // ---- lair ------------------------------------------------------------------------------------------------------
  // surface height of a column position (first solid non-foliage block from the top), or -1 over water / nothing
  P.bossSurface = async function (x, z) {
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), col = await this.column(OVERWORLD, cx, cz), lx = x - cx * CW, lz = z - cz * CW;
    for (let y = CH - 2; y > 1; y--) { const b = col.data[idx(lx, y, lz)]; if (b === ID.water) return -1; if (isGround(b)) return y + 1; }
    return -1;
  };
  // pick the flattest dry spot among six candidates on a ring around the village, deterministic from the world seed
  P.bossLairPos = async function (key) {
    await this.bossLoad();
    const S = this.bossSt; if (S.lairs[key]) return S.lairs[key];
    // generator v6 builds the arena into the world (Đền Bậc Thang, Mỏ Bỏ Hoang): use its altar, nothing to stamp
    const gz = (this.genZones ? this.genZones() : []).find(q => q.lair === key);
    if (gz) { S.lairs[key] = { pos: gz.pos.slice(), built: true, gen: true }; this.bossSave(); return S.lairs[key]; }
    const L = BOSSES[key].lair, seed = this.world.seed >>> 0, v = this.genZones ? this.genZones()[0] : { x: 0, z: 0 };
    let best = null;
    for (let k = 0; k < 6; k++) {
      const a = hash(seed, L.salt) * 6.283 + k * 1.047, d = L.dist[0] + hash(seed ^ L.salt, k) * (L.dist[1] - L.dist[0]), x = Math.round(v.x + Math.cos(a) * d), z = Math.round(v.z + Math.sin(a) * d);
      const hs = []; let wet = 0;
      for (const [ox, oz] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [6, 6], [-6, -6], [6, -6], [-6, 6]]) { const h = await this.bossSurface(x + ox, z + oz); if (h < 0) wet++; else hs.push(h); }
      if (wet > 1 || hs.length < 6) continue;
      hs.sort((p, q) => p - q); const score = hs[hs.length - 1] - hs[0] + wet * 8;
      if (!best || score < best.score) best = { score, x, z, y: hs[hs.length >> 1] };
    }
    if (!best) { const x = Math.round(v.x + L.dist[0]), z = Math.round(v.z); best = { x, z, y: Math.max(2, await this.bossSurface(x, z)) }; }
    S.lairs[key] = { pos: [best.x, best.y, best.z], built: false }; this.bossSave();
    return S.lairs[key];
  };
  // stamp the arena once with existing blocks: a flat floor, a dais with the altar, four pillars with lanterns, clear air above
  P.bossBuildLair = async function (key) {
    if (BOSSES[key].lair.style === 'rail' && this.trainBuildLair) return this.trainBuildLair(key);   // M6 boss 3: the old loop (boss-train.js)
    if (BOSSES[key].lair.style === 'sky' && this.skyBuildLair) return this.skyBuildLair(key);       // M7 boss 4: the arena island (boss-storm.js)
    const lair = this.bossSt.lairs[key], B = BOSSES[key], R = B.lair.radius, [X, Y, Z] = lair.pos, mine = B.lair.style === 'mine';
    const cols = new Map(), need = async (x, z) => { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), k = chunkKey(OVERWORLD, cx, cz); if (!cols.has(k)) cols.set(k, { cx, cz, col: await this.column(OVERWORLD, cx, cz), e: await this.editsOf(OVERWORLD, cx, cz), k }); return cols.get(k); };
    for (let dx = -R - 1; dx <= R + 1; dx += 8) for (let dz = -R - 1; dz <= R + 1; dz += 8) await need(X + dx, Z + dz);
    await need(X + R + 1, Z + R + 1); await need(X - R - 1, Z - R - 1); await need(X + R + 1, Z - R - 1); await need(X - R - 1, Z + R + 1);
    const list = [], set = (x, y, z, v) => {
      if (y < 1 || y >= CH - 1) return; const cx = Math.floor(x / CW), cz = Math.floor(z / CW), C = cols.get(chunkKey(OVERWORLD, cx, cz)); if (!C) return;
      const i = idx(x - cx * CW, y, z - cz * CW); if (C.col.data[i] === v) return;
      C.col.data[i] = v; if (C.col.base[i] === v) C.e.delete(i); else C.e.set(i, v); this.dirty.add(C.k); list.push([x, y, z, v]);
    };
    const floor = mine ? [ID.steel_plate_block, ID.concrete] : [ID.stone_brick, ID.mossy], rim = mine ? ID.iron_block : ID.ancient_brick, dais = mine ? ID.brass : ID.black_lacquer, fill = mine ? ID.stone : ID.dirt;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const d = hyp(dx, dz); if (d > R + 0.4) continue; const x = X + dx, z = Z + dz;
      const top = d > R - 1.2 ? rim : d < 3.2 ? dais : floor[(dx + dz) & 1 || hash(x, z) < 0.15 ? 1 : 0];
      set(x, Y - 1, z, top); for (let y = Y - 2; y >= Y - 7; y--) { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), C = cols.get(chunkKey(OVERWORLD, cx, cz)); const cur = C ? C.col.data[idx(x - cx * CW, y, z - cz * CW)] : 1; if (cur && SOLID[cur] && !FOLIAGE.test(BLOCKS[cur].id)) break; set(x, y, z, fill); }
      const rimH = d > R - 1.2 ? 1 : 0;   // a low kerb marks the edge but never walls the boss in
      for (let y = Y; y <= Y + 11; y++) set(x, y, z, y === Y && rimH && ((dx + dz) & 3) === 0 ? (mine ? ID.iron_block : ID.mossy) : 0);
    }
    set(X, Y, Z, ID.altar);
    for (const [ox, oz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const px = X + Math.round(ox * (R - 3.2)), pz = Z + Math.round(oz * (R - 3.2)); for (let h = 0; h < 4; h++) set(px, Y + h, pz, mine ? ID.iron_block : ID.lacquer_post); set(px, Y + 4, pz, ID.lantern); }
    for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) set(X + ox, Y, Z + oz, mine ? ID.gold_trim : ID.stone_brick);
    for (let i = 0; i < list.length; i += 3000) { const part = list.slice(i, i + 3000); for (const o of this.conns.values()) if (o.player && o.player.dim === OVERWORLD) o.send({ t: 'blocks', dim: OVERWORLD, list: part }); }
    lair.built = true; this.bossSave(); this.log('info', `boss lair ${key} built at ${X},${Y},${Z} (${list.length} blocks)`);
  };

  // ---- summoning ---------------------------------------------------------------------------------------------------
  const wrapUse = P.onUse;
  P.onUse = async function (c, m) {
    const p = c.player, held = p && !p.dead && p.inv.slots[p.sel | 0], it = held && ITEMS[held.id];
    if (it && it.summon && BOSSES[it.summon]) return this.bossSummon(c, held, it);
    return wrapUse.call(this, c, m);
  };
  P.bossLive = function (key) { for (const m of this.mobs.values()) if (m.boss === key && m.role === 'boss') return m; return null; };
  P.bossSummon = async function (c, held, it) {
    const p = c.player, key = it.summon, B = BOSSES[key];
    if (p.dim !== OVERWORLD) return c.send({ t: 'toast', key: 'Chỉ gọi được ở thế giới chính.' });
    const lair = await this.bossLairPos(key); if (!lair) return;
    const d = hyp(lair.pos[0] - p.pos[0], lair.pos[2] - p.pos[2]);
    if (d > 28) return c.send({ t: 'toast', key: `${it.vi} rung lên, chỉ về hướng ${dirName(lair.pos[0] - p.pos[0], lair.pos[2] - p.pos[2])}, cách chừng ${Math.max(10, Math.round(d / 10) * 10)} m (${B.lair.vi}).` });
    if (!lair.built) { await this.bossBuildLair(key); }
    if (this.bossLive(key)) return c.send({ t: 'toast', key: `${B.vi} đã thức rồi.` });
    this.take(c, p.sel | 0, 1); this.sendInv(c);
    this.bossSpawn(key, lair.pos);
    this.bossSt.awake[key] = true; this.bossSave();
    for (const o of this.conns.values()) if (o.player && o.player.dim === OVERWORLD && hyp(o.player.pos[0] - lair.pos[0], o.player.pos[2] - lair.pos[2]) < 120) o.send({ t: 'toast', key: `${B.vi} trỗi dậy!` });
    this.log('info', `${c.name} summoned ${key}`);
  };
  P.bossSpawn = function (key, pos, opt = {}) {
    const B = BOSSES[key], F = FAUNA[B.sp];
    const m = { id: nextId++, sp: B.sp, dim: OVERWORLD, pos: [pos[0] + 0.5, pos[1], pos[2] + 0.5 + 2], vel: [0, 0, 0], yaw: 1.57, hp: F.hp, maxHp: F.hp, state: 'idle', t: 0, target: null, cd: 0, act: 0, born: Date.now(), age: 1, mods: [], variant: 0,
      boss: key, role: 'boss', rad: B.rad, b: { st: opt.dormant ? 'idle' : 'rise', riseT: opt.dormant ? 0 : RISE, home: [pos[0] + 0.5, pos[1], pos[2] + 0.5], engaged: false, casts: [], adds: [], hitBy: new Map(), ph: 0, n: 1, fightT: 0, cd: 2, alone: 0, shield: 0, shieldDone: [], stunT: 0, exposeT: 0, burrowT: 0, burrowTo: null, addT: 6, tt: 0, deadT: 0, target: 0, dmgMul: 1 } };
    if (B.track && this.trainInit) this.trainInit(m);   // M6 boss 3: on its loop of rails
    if (B.sky && this.skyInit) this.skyInit(m);         // M7 boss 4: in the air over its arena
    this.mobs.set(m.id, m); return m;
  };

  // ---- damage in (mobs.js onAttack calls this before applying the hit) ------------------------------------------------
  P.bossAbsorb = function (m, c, dmg) {
    const B = BOSSES[m.boss], b = m.b; if (m.role !== 'boss') { b.hitBy ??= new Map(); return dmg; }
    if (B.track && this.trainAbsorb) return this.trainAbsorb(m, c, dmg);
    if (B.sky && this.skyAbsorb) return this.skyAbsorb(m, c, dmg);
    if (b.st === 'rise' || b.st === 'dead' || b.st === 'burrow' || b.shield) return 0;   // Vỏ Rễ, burrowed or still rising: nothing goes through
    if (!b.engaged) this.bossEngage(m, [c]);
    if (b.stunT > 0) dmg *= B.stunTake; else if (b.exposeT > 0) dmg *= B.exposeTake;
    // a hit that would cross the next shield threshold stops there and raises the shield
    if (B.shieldAt) { const i = B.shieldAt.findIndex((at, k) => !b.shieldDone[k] && m.hp > at * m.maxHp); if (i >= 0 && m.hp - dmg <= B.shieldAt[i] * m.maxHp) { dmg = Math.max(0, m.hp - B.shieldAt[i] * m.maxHp); b.shieldDone[i] = true; this.bossShield(m); } }
    b.hitBy.set(c.id, (b.hitBy.get(c.id) || 0) + dmg);
    return dmg;
  };
  P.bossShield = function (m) {
    const B = BOSSES[m.boss], b = m.b, n = B.rootsPerShield;
    b.shield = n; b.casts = b.casts.filter(x => x.by !== 'boss'); b.st = 'shield'; b.cd = 3; b.stunT = 0;
    for (let k = 0; k < n; k++) { const a = k * (Math.PI * 2 / n) + Math.PI / 4; this.bossAdd(m, 'boss_root', b.home[0] + Math.cos(a) * 8, b.home[2] + Math.sin(a) * 8); }
    this.bossFx(m, 'shield');
  };
  P.bossAdd = function (m, sp, x, z) {
    const D = ADD_DEFS[sp], b = m.b, a = { id: nextId++, sp, dim: m.dim, pos: [x, b.home[1], z], vel: [0, 0, 0], yaw: 0, hp: D.hp, maxHp: D.hp, state: 'idle', t: 0, target: null, cd: 0, act: 0, born: Date.now(), age: 1, mods: [], variant: 0, boss: m.boss, role: 'add', rad: D.size[0] / 2, b: { owner: m.id, cd: 1 + rnd() * 2, hitBy: new Map() } };
    this.mobs.set(a.id, a); b.adds.push(a.id); return a;
  };
  P.bossEngage = function (m, near) {
    const b = m.b; b.engaged = true; b.st = 'fight'; b.fightT = 0; b.cd = 2.2; b.alone = 0; this.bossScale(m, near.length);
    this.bossFx(m, 'engage');
  };
  P.bossScale = function (m, n) {   // HP only grows while the fight lasts: a latecomer adds health, a leaver does not remove it
    const B = BOSSES[m.boss], b = m.b, mx = Math.round(B.hp * hpScale(n)); b.n = Math.max(b.n, n);
    if (mx > m.maxHp) { m.hp += mx - m.maxHp; m.maxHp = mx; }
  };
  P.bossReset = function (m) {
    const B = BOSSES[m.boss], b = m.b;
    for (const id of b.adds) this.mobs.delete(id);
    m.maxHp = m.hp = B.hp; m.pos = [b.home[0], b.home[1], b.home[2] + 2]; m.yaw = 1.57;
    Object.assign(b, { st: 'idle', engaged: false, enraged: false, casts: [], adds: [], ph: 0, n: 1, fightT: 0, cd: 2, alone: 0, shield: 0, shieldDone: [], stunT: 0, exposeT: 0, burrowT: 0, burrowTo: null, addT: 6, dmgMul: 1 }); b.hitBy.clear();
    if (B.track && this.trainInit) this.trainInit(m);
    if (B.sky && this.skyInit) this.skyInit(m);
    this.bossFx(m, 'reset');
  };
  P.bossFx = function (m, e, extra = {}) {
    const msg = { t: 'bossfx', e, k: m.boss, id: m.id, x: +m.pos[0].toFixed(1), y: +m.pos[1].toFixed(1), z: +m.pos[2].toFixed(1), ...extra };
    for (const o of this.conns.values()) if (o.player && o.player.dim === m.dim && hyp(o.player.pos[0] - m.pos[0], o.player.pos[2] - m.pos[2]) < SEND_R) o.send(msg);
  };

  // ---- casts --------------------------------------------------------------------------------------------------------
  const addCast = (b, o) => { if (b.casts.length < (b.castMax || CAST_MAX)) b.casts.push(o); };
  P.bossCast = function (m, name, tgt, by = 'boss') {
    const B = BOSSES[m.boss], b = m.b, a = B.attacks[name], hot = (b.enraged ? 0.8 : 1) * (B.phases[b.ph].hot ? 0.92 : 1), wind = Math.max(MIN_WIND, a.wind * hot), dmg = a.dmg * (b.enraged ? 1.5 : 1) * (B.phases[b.ph].hot || 1);
    const tp = tgt.player.pos, yaw = Math.atan2(tp[2] - m.pos[2], tp[0] - m.pos[0]), y = m.pos[1];
    if (a.aim === 'scatter') { for (let i = 0; i < a.n; i++) { const r = 1 + rnd() * 5, an = rnd() * 6.28; addCast(b, { k: name, shape: 'circle', x: tp[0] + Math.cos(an) * r * (i ? 1 : 0.3), z: tp[2] + Math.sin(an) * r * (i ? 1 : 0.3), y: tp[1], yaw: 0, r: a.r, left: wind + i * 0.25, total: wind + i * 0.25, dmg, by }); } return; }
    if (a.aim === 'self') return addCast(b, { k: name, shape: 'circle', ring: 1, x: m.pos[0], z: m.pos[2], y, yaw: 0, r: a.r, left: wind, total: wind, dmg, by });
    if (a.shape === 'line') { m.yaw = yaw; return addCast(b, { k: name, shape: 'line', x: m.pos[0], z: m.pos[2], y, yaw, len: a.len, w: a.w, r: 0, left: wind, total: wind, dmg, by }); }
    if (a.burrow) { b.st = 'burrow'; b.burrowT = a.burrow; b.burrowTo = name; return; }
    addCast(b, { k: name, shape: 'circle', x: tp[0], z: tp[2], y: tp[1], yaw: 0, r: a.r, left: wind, total: wind, dmg, by });
  };
  P.bossResolve = function (m, cast, players) {
    for (const c of players) { const p = c.player; if (p.dim === m.dim && !p.dead && inShape(cast, p.pos[0], p.pos[2], p.pos[1])) this.hurt(c, cast.dmg, 'mob', m.sp); }
    this.bossFx(m, 'hit', { k2: cast.k, cx: +cast.x.toFixed(1), cz: +cast.z.toFixed(1), r: cast.shape === 'line' ? cast.len : cast.r });
  };

  // ---- the fight, once per mob tick (10 Hz) -----------------------------------------------------------------------------
  P.tickBosses = function (dt, players) {
    this.bossLoad(); if (!this.bossSt) return;
    this._bossAcc = (this._bossAcc || 0) + dt;
    if (this._bossAcc >= 2) {   // every 2 s: find the lair when someone is out and about, stamp it when someone is near, wake a sleeping boss
      this._bossAcc = 0;
      for (const key of BOSS_KEYS) {
        const lair = this.bossSt.lairs[key]; const ps = players.filter(c => c.player.dim === OVERWORLD);
        if (!lair) { if (ps.length && !this._lairBusy) { this._lairBusy = true; this.bossLairPos(key).catch(e => this.log('error', 'boss lair: ' + e.message)).finally(() => { this._lairBusy = false; }); } continue; }
        const near = ps.some(c => hyp(c.player.pos[0] - lair.pos[0], c.player.pos[2] - lair.pos[2]) < 90);
        if (near && !lair.built && !lair.building) { lair.building = true; this.bossBuildLair(key).catch(e => this.log('error', 'boss lair: ' + e.message)).finally(() => { lair.building = false; }); }
        if (near && lair.built && this.bossSt.awake[key] && !this.bossLive(key)) this.bossSpawn(key, lair.pos, { dormant: true });
      }
    }
    const live = [];
    for (const m of this.mobs.values()) if (m.boss && m.role === 'boss') { this.bossTick(m, dt, players); live.push(m); }
    for (const m of this.mobs.values()) if (m.boss && m.role === 'add') this.bossAddTick(m, dt, players);
    this.bossSend(live);
  };
  P.bossTick = function (m, dt, players) {
    const B = BOSSES[m.boss], b = m.b, home = b.home;
    if (B.track && this.trainTick) return this.trainTick(m, dt, players);   // M6 boss 3: the train runs its own fight (boss-train.js)
    if (B.sky && this.skyTick) return this.skyTick(m, dt, players);         // M7 boss 4: the storm roc flies its own fight (boss-storm.js)
    if (b.st === 'dead') { if ((b.deadT += dt) > 6) this.mobs.delete(m.id); return; }
    if (m.hp <= 0) return;
    const arena = players.filter(c => c.player.dim === m.dim && hyp(c.player.pos[0] - home[0], c.player.pos[2] - home[2]) <= B.leash);
    if (b.st === 'rise') { if ((b.riseT -= dt) <= 0) b.st = 'idle'; return; }
    if (!b.engaged) {
      if (arena.some(c => hyp(c.player.pos[0] - m.pos[0], c.player.pos[2] - m.pos[2]) <= B.aggro)) this.bossEngage(m, arena);
      return;
    }
    if (!arena.length) { if ((b.alone += dt) > RESET_AFTER) this.bossReset(m); return; } b.alone = 0;
    b.fightT += dt; if (arena.length > b.n) this.bossScale(m, arena.length);
    const frac = m.hp / m.maxHp; let ph = 0; for (let i = 0; i < B.phases.length; i++) if (frac <= B.phases[i].at) ph = i;
    if (ph !== b.ph) { b.ph = ph; this.bossFx(m, 'phase', { ph, vi: B.phases[ph].vi }); }
    if (!b.enraged && b.fightT > B.enrageAt) { b.enraged = true; this.bossFx(m, 'enrage'); }
    // target: the nearest player in the arena
    let tgt = null, td = 1e9; for (const c of arena) { const d = hyp(c.player.pos[0] - m.pos[0], c.player.pos[2] - m.pos[2]); if (d < td) { td = d; tgt = c; } }
    b.target = tgt.id;
    // casts count down and land
    for (let i = b.casts.length - 1; i >= 0; i--) { const x = b.casts[i]; if ((x.left -= dt) > 0) continue; b.casts.splice(i, 1); this.bossResolve(m, x, arena); if (x.k === 'chui_dat') { m.pos[0] = x.x; m.pos[2] = x.z; b.st = 'fight'; b.exposeT = B.exposeFor; b.cd = 1.4; } }
    // states
    if (b.shield) {   // Vỏ Rễ: the roots keep stabbing; once the last one falls the core is bare for a while
      let alive = 0; for (const id of b.adds) { const a = this.mobs.get(id); if (a && a.sp === 'boss_root' && a.hp > 0) alive++; }
      b.shield = alive; if (!alive) { b.st = 'stun'; b.stunT = B.stunFor; b.cd = 1; this.bossFx(m, 'stun'); }
    }
    if (b.stunT > 0) { if ((b.stunT -= dt) <= 0) b.st = 'fight'; return; }
    if (b.exposeT > 0) b.exposeT -= dt;
    if (b.st === 'burrow') {   // under the ground: the telegraph appears where the player is NOW, the head breaks out when it ends
      if ((b.burrowT -= dt) <= 0 && b.burrowTo) { const a = B.attacks[b.burrowTo], tp = tgt.player.pos; b.burrowTo = null; addCast(b, { k: 'chui_dat', shape: 'circle', x: tp[0], z: tp[2], y: tp[1], yaw: 0, r: a.r, left: Math.max(MIN_WIND, a.wind * (b.enraged ? 0.8 : 1)), total: Math.max(MIN_WIND, a.wind * (b.enraged ? 0.8 : 1)), dmg: a.dmg * (b.enraged ? 1.5 : 1) * (B.phases[b.ph].hot || 1), by: 'boss' }); }
      return;
    }
    // face and walk toward the target (leashed inside the arena), unless a line is being aimed
    const aiming = b.casts.some(x => x.shape === 'line'), dx = tgt.player.pos[0] - m.pos[0], dz = tgt.player.pos[2] - m.pos[2];
    if (!aiming) { const want = Math.atan2(dz, dx); let dy = want - m.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; m.yaw += dy * Math.min(1, dt * 6); }
    if (!aiming && !b.casts.some(x => x.ring) && td > B.melee) { const sp = B.speed * dt * (b.enraged ? 1.3 : 1), nx = m.pos[0] + Math.cos(m.yaw) * sp, nz = m.pos[2] + Math.sin(m.yaw) * sp; if (hyp(nx - home[0], nz - home[2]) < B.lair.radius - 4) { m.pos[0] = nx; m.pos[2] = nz; } }
    // adds: Mầm Rễ / Bọ Bánh Răng top up in later phases
    const PH = B.phases[b.ph];
    if (PH.adds && !b.shield) { if ((b.addT -= dt) <= 0) { b.addT = PH.adds[3]; let alive = 0; for (const id of b.adds) { const a = this.mobs.get(id); if (a && a.hp > 0 && a.sp === PH.adds[0]) alive++; } for (let k = alive; k < PH.adds[1]; k++) { const an = rnd() * 6.28; this.bossAdd(m, PH.adds[0], home[0] + Math.cos(an) * 9, home[2] + Math.sin(an) * 9); } } }
    // pick the next attack
    if ((b.st === 'fight' && b.casts.length === 0) || (b.st === 'shield' && b.casts.filter(x => x.by === 'boss').length === 0)) {
      if ((b.cd -= dt) <= 0) { const name = pickWeighted(PH.pick, rnd); if (b.st === 'shield' && name !== 'dap_re' && name !== 'quet_re') { b.cd = 1; } else { this.bossCast(m, name, tgt); b.cd = (PH.gap[0] + rnd() * (PH.gap[1] - PH.gap[0])) * (b.enraged ? 0.7 : 1) * (b.st === 'shield' ? 1.6 : 1); } }
    }
  };
  P.bossAddTick = function (a, dt, players) {
    const D = ADD_DEFS[a.sp], boss = this.mobs.get(a.b.owner), b = boss && boss.b;
    if (!boss || a.hp <= 0 || !b || !b.engaged) { if (!boss) this.mobs.delete(a.id); return; }
    const near = players.filter(c => c.player.dim === a.dim);
    let tgt = null, td = 1e9; for (const c of near) { const d = hyp(c.player.pos[0] - a.pos[0], c.player.pos[2] - a.pos[2]); if (d < td) { td = d; tgt = c; } }
    if (!tgt) return;
    a.yaw = Math.atan2(tgt.player.pos[2] - a.pos[2], tgt.player.pos[0] - a.pos[0]);
    if (D.cast) {   // a root: stands still, stabs where the player stands (telegraphed)
      if ((a.b.cd -= dt) <= 0 && b.casts.filter(x => x.by === a.id).length === 0) { a.b.cd = D.cast.every * (b.enraged ? 0.75 : 1); const w = Math.max(MIN_WIND, D.cast.wind); addCast(b, { k: 'dap_re_nho', shape: 'circle', x: tgt.player.pos[0], z: tgt.player.pos[2], y: tgt.player.pos[1], yaw: 0, r: D.cast.r, left: w, total: w, dmg: D.cast.dmg, by: a.id }); }
      return;
    }
    if (td > 1.4) { const sp = D.speed * dt, nx = a.pos[0] + Math.cos(a.yaw) * sp, nz = a.pos[2] + Math.sin(a.yaw) * sp; if (hyp(nx - b.home[0], nz - b.home[2]) < BOSSES[a.boss].lair.radius + 4) { a.pos[0] = nx; a.pos[2] = nz; } }
    else if ((a.b.cd -= dt) <= 0) { a.b.cd = D.melee.every; a.act = 1; this.hurt(tgt, D.melee.dmg, 'mob', a.sp); }
  };
  // 10 Hz snapshot to everyone within 100 m
  P.bossSend = function (live) {
    for (const c of this.conns.values()) {
      const p = c.player; if (!p) continue; let list = null;
      for (const m of live) {
        if (m.dim !== p.dim || hyp(m.pos[0] - p.pos[0], m.pos[2] - p.pos[2]) > SEND_R) continue; const b = m.b, B = BOSSES[m.boss];
        (list ||= []).push({ id: m.id, k: m.boss, x: +m.pos[0].toFixed(2), y: +m.pos[1].toFixed(2), z: +m.pos[2].toFixed(2), yaw: +m.yaw.toFixed(2), hp: Math.max(0, m.hp), max: m.maxHp, ph: b.ph, pv: B.phases[b.ph].vi, np: B.phases.length, st: b.st, sh: b.shield | 0, en: b.enraged ? 1 : 0, ex: b.exposeT > 0 || b.stunT > 0 ? 1 : 0, n: b.n,
          casts: b.casts.map(x => [x.k, x.shape, +x.x.toFixed(2), +x.z.toFixed(2), +x.y.toFixed(2), +x.yaw.toFixed(2), x.shape === 'line' ? x.len : x.r, x.shape === 'line' ? x.w : 0, +x.left.toFixed(2), +x.total.toFixed(2), x.ring ? 1 : 0]),
          adds: b.adds.map(id => this.mobs.get(id)).filter(a => a && a.hp > 0).map(a => [a.id, a.sp, +a.pos[0].toFixed(2), +a.pos[1].toFixed(2), +a.pos[2].toFixed(2), +a.yaw.toFixed(2), +(a.hp / a.maxHp).toFixed(2), a.act ? 1 : 0]), ...(B.track && this.trainSnap ? this.trainSnap(m) : null), ...(B.sky && this.skySnap ? this.skySnap(m) : null) });
      }
      if (list) c.send({ t: 'boss', list }); else if (c.bossSeen) c.send({ t: 'boss', list: [] });
      c.bossSeen = !!list;
    }
    for (const a of this.mobs.values()) if (a.role === 'add') a.act = 0;
  };

  // ---- death and loot (called from mobs.js mobDied) ------------------------------------------------------------------------
  P.bossDied = function (c, m) {
    const B = BOSSES[m.boss];
    if (m.role === 'add') { this.mobs.delete(m.id); c.send({ t: 'killed', id: m.id, sp: m.sp, xp: 0 }); this.bossFx(m, 'addDown'); return; }
    const b = m.b; if (b.st === 'dead') return;
    b.st = 'dead'; b.deadT = 0; b.casts = []; m.hp = 0; for (const id of b.adds) this.mobs.delete(id); b.adds = [];
    const who = [...b.hitBy.keys()].map(id => this.conns.get(id)).filter(o => o && o.player); if (!who.includes(c)) who.push(c);
    this.bossFx(m, 'down');
    for (const o of who) this.bossReward(o, m, B);
    if (this.bossSt) { this.bossSt.awake[m.boss] = false; this.bossSt.down[m.boss] = (this.bossSt.down[m.boss] || 0) + 1; this.bossSave(); }
    this.log('info', `${m.boss} down, ${who.length} participants`);
  };
  P.bossReward = function (c, m, B) {
    const p = c.player, T = BOSS_LOOT[m.boss], home = m.b.home, at = () => { const a = rnd() * 6.28, r = 1.5 + rnd() * 2.5; return [home[0] + Math.cos(a) * r, home[1] + 0.6, home[2] + Math.sin(a) * r]; };
    p.bossPity ??= {};
    for (const [key, a, b, chance = 1, sure = 0] of [...T.drops, ...T.extra]) {
      if (ITEM[key] === undefined) continue;
      // `sure`: a per-player pity count, the drop is certain on that kill of the same boss without one
      const pk = m.boss + ':' + key, miss = (p.bossPity[pk] || 0) + 1, hit = rnd() <= chance || (sure && miss >= sure);
      if (sure) p.bossPity[pk] = hit ? 0 : miss;
      if (!hit) continue; const n = a + Math.floor(rnd() * (b - a + 1)); if (n > 0) this.spawnDrop(c.key, m.dim, at(), { id: ITEM[key], n }, 0); }
    this.spawnDrop(c.key, m.dim, at(), { id: 'xu', n: Math.round(B.coins[0] + rnd() * (B.coins[1] - B.coins[0])) }, 0);
    const gear = Object.values(ITEMS).filter(it => it && it.gear && !it.named && it.gear.tier <= T.gear.tier), cnt = T.gear.n[0] + Math.floor(rnd() * (T.gear.n[1] - T.gear.n[0] + 1));
    for (let k = 0; k < cnt; k++) { const it = gear[Math.floor(rnd() * gear.length)]; let d = rollGear(rnd, T.gear.bonus); if (k === 0) for (let t = 0; t < 60 && d.r < 2; t++) d = rollGear(rnd, T.gear.bonus); if (k === 0 && d.r < 2) d = rollGear(() => 0.999, 0); this.spawnDrop(c.key, m.dim, at(), { id: it.id, n: 1, d }, d.r); }
    if (rnd() < T.named.chance) { const key = pickWeighted(T.named.pool, rnd), d = rollNamed(key, rnd); this.spawnDrop(c.key, m.dim, at(), { id: ITEM[key], n: 1, d }, d.r); c.send({ t: 'toast', key: `Nhặt được đồ có tên: ${ITEMS[ITEM[key]].vi}!` }); }
    if (this.grantXp) this.grantXp(c, B.xp, 'boss'); else p.xp = (p.xp || 0) + B.xp;
    if (this.questEvent) this.questEvent(c, { type: 'kill', boss: m.boss });
    c.send({ t: 'killed', id: m.id, sp: m.sp, xp: B.xp });
  };

  // elites: an essence and a small chance of a named piece, on top of the gear mobs.js already rolls
  P.eliteLoot = function (c, m, at) {
    const T = m.elite && ELITE_LOOT[m.elite]; if (!T) return;
    for (const [key, a, b, chance = 1] of T.drops) { if (ITEM[key] === undefined || rnd() > chance) continue; this.spawnDrop(c.key, m.dim, at, { id: ITEM[key], n: a + Math.floor(rnd() * (b - a + 1)) }, 0); }
    if (rnd() < T.named.chance) { const key = pickWeighted(T.named.pool, rnd), d = rollNamed(key, rnd); this.spawnDrop(c.key, m.dim, [at[0] + 0.4, at[1], at[2]], { id: ITEM[key], n: 1, d }, d.r); c.send({ t: 'toast', key: `${ELITE[m.elite].vi} rơi đồ có tên: ${ITEMS[ITEM[key]].vi}!` }); }
  };

  // ---- test harness (worlds named "__…"): summon a boss right at the player, bypassing the lair ------------------------------------
  const wrapDebug = P.onDebug;
  P.onDebug = async function (c, m) {
    if (m.op === 'boss' && String(this.world.name).startsWith('__') && c.player) {
      const key = m.key || 'moc_quy', p = c.player, pos = m.at || [Math.floor(p.pos[0]) + 8, Math.floor(p.pos[1]), Math.floor(p.pos[2])];
      await this.bossLoad();
      this.bossSt.lairs[key] = { pos, built: true }; const old = this.bossLive(key); if (old) this.mobs.delete(old.id);
      const b = this.bossSpawn(key, pos, { dormant: !!m.dormant }); if (m.engage) this.bossEngage(b, [c]);
      return c.send({ t: 'debugged', op: 'boss', id: b.id });
    }
    if (m.op === 'lair' && String(this.world.name).startsWith('__') && c.player) {   // find + stamp the lair, teleport next to it, optionally put the boss to sleep there
      const key = m.key || 'moc_quy', p = c.player, lair = await this.bossLairPos(key); if (!lair.built) await this.bossBuildLair(key);
      p.pos = [lair.pos[0] + 0.5 + (m.dx ?? -10), lair.pos[1], lair.pos[2] + 0.5 + (m.dz ?? 0)]; c.send({ t: 'tp', dim: p.dim, pos: p.pos, name: BOSSES[key].lair.vi });
      if (m.spawn && !this.bossLive(key)) { this.bossSpawn(key, lair.pos, { dormant: true }); this.bossSt.awake[key] = true; }
      return c.send({ t: 'debugged', op: 'lair', pos: lair.pos });
    }
    return wrapDebug.call(this, c, m);
  };
}
