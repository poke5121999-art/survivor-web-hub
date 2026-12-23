// Creatures on the server (M2): spawning around players, simple AI (wander, graze, flee, chase, attack, sleep),
// gravity and step-up on the voxel grid, combat with LMB toward the aim, drops (items, coins to the wallet, gear by
// rarity with personal loot), elites. Runs at 10 Hz inside the server tick; snapshots go to nearby players at 10 Hz.
import { SOLID, KIND, ID, HALF, BLOCKS } from '../shared/blocks.js?v=20261223a';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261223a';
import { FAUNA, ELITE, MODS, MOD_CLASH, GEAR_CHANCE, DAY_S } from '../shared/data/fauna.js?v=20261223a';
import { rollGear } from '../shared/inventory.js?v=20261223a';
import { ECO, REGION, newRegion, stepRegion } from '../shared/ecology.js?v=20261223a';
import { weatherAt } from '../shared/weather.js?v=20261223a';
import { OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261223a';
import { TIER, tierRange, rollTier, distFrom } from '../shared/difficulty.js?v=20261223a';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261223a';

const SPECIES = Object.keys(FAUNA);
// caps per player, counted apart so river fish and grazing herds never use up the night's hostiles
const CAP_PER_PLAYER = 14, CAP_HOSTILE = 8, EARLY_DAYS = 2, EARLY_CAP = 3, EARLY_DMG = 0.5,   // the first two nights are gentler (acceptance M3 #6)
  NEAR = 56, DESPAWN = 96, VIEW = 64;
let nextId = 1;
const rnd = () => Math.random();   // late-bound so a test can seed Math.random

const LEAFY = BLOCKS.map(b => !!(b && b.leaves));   // leaf blocks (their tops are not ground for a spawn)
export function installMobs(Server) {
  const P = Server.prototype;
  P.mobsInit = function () { this.mobs = new Map(); this.mobAcc = 0; this.mobSnapAcc = 0; };

  // world queries on cached columns only; warmAround() keeps the columns near each player cached, one per tick
  P.mobBlock = function (dim, x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (y < 0) return ID.bedrock; if (y >= CH) return 0;
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), col = this.cols.get(chunkKey(dim, cx, cz));
    return col ? col.data[idx(x - cx * CW, y, z - cz * CW)] : -1;
  };
  P.warmAround = function (c) {
    const p = c.player; if (!p || this.warming) return; const pcx = Math.floor(p.pos[0] / CW), pcz = Math.floor(p.pos[2] / CW);
    for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || this.cols.has(chunkKey(p.dim, pcx + dx, pcz + dz))) continue;
      this.warming = true; this.column(p.dim, pcx + dx, pcz + dz).finally(() => { this.warming = false; }); return;
    }
  };
  P.groundY = function (dim, x, y, z) {
    for (let yy = Math.floor(y) + 2; yy > Math.floor(y) - 32; yy--) { const b = this.mobBlock(dim, x, yy - 1, z); if (b < 0) return null; if (SOLID[b]) return HALF[b] ? yy - 1 + HALF[b] / 16 : yy; }   // on a slab: its top
    return null;
  };

  // wildlife counts per region (Addendum 10): caught up lazily to the world's day, saved with the world
  P.region = function (x, z) {
    const rx = Math.floor(x / REGION), rz = Math.floor(z / REGION), k = rx + ',' + rz; this.regions ??= new Map();
    let R = this.regions.get(k); if (!R) { R = newRegion(this.world.seed, rx, rz); R.day = this.days(); this.regions.set(k, R); }
    const lag = this.days() - R.day; if (lag > 0.05) stepRegion(R, Math.min(lag, 30));
    return R;
  };
  P.villageCentre = function () { if (!this._vc) { const z = this.genZones && this.genZones()[0]; this._vc = z ? [z.x, z.z] : [0, 0]; } return this._vc; };
  // the grand sites (clock tower, towns): rust-bots gather round them, and a creature's tier counts from the village
  P.nearSite = function (x, z, r) { const zs = this.genZones ? this.genZones() : []; for (const s of zs) if (s.kind !== 'village' && Math.hypot(x - s.x, z - s.z) < s.r + r) return true; return false; };
  P.spawnMob = function (sp, dim, x, y, z, opt = {}) {
    const F = FAUNA[sp], m = { id: nextId++, sp, dim, pos: [x, y, z], vel: [0, 0, 0], yaw: rnd() * 6.28, hp: F.hp, maxHp: F.hp, state: 'idle', t: 0, target: null, cd: 0, act: 0, born: Date.now(), age: opt.age ?? (F.life ? F.life.adult + rnd() * F.life.adult : 1), variant: rnd() < 0.15 ? 1 : 0, elite: null, mods: [] };
    // PR-6.2: the tier comes from the distance to the village (opt.tier forces it); it sets level, HP, damage, elites and loot
    m.tier = opt.tier ?? rollTier(distFrom(x, z, this.villageCentre()), rnd()); const TR = TIER[m.tier];
    m.lvl = TR.lvl[0] + Math.floor(rnd() * (TR.lvl[1] - TR.lvl[0] + 1)); m.tdmg = TR.dmg; m.hp = m.maxHp = Math.round(F.hp * TR.hp);
    if (F.hostile === 2 && !opt.plain) {
      const r = rnd(); const rank = r < TR.elite[1] ? 'thu_linh' : r < TR.elite[1] + TR.elite[0] ? 'tinh_anh' : null;
      if (rank) {
        const E = ELITE[rank], n = E.mods[0] + Math.floor(rnd() * (E.mods[1] - E.mods[0] + 1)), keys = Object.keys(MODS);
        while (m.mods.length < n) { const k = keys[Math.floor(rnd() * keys.length)]; if (m.mods.includes(k) || MOD_CLASH.some(c => c.includes(k) && c.some(o => m.mods.includes(o)))) continue; m.mods.push(k); }
        m.elite = rank; m.hp = m.maxHp = Math.round(F.hp * TR.hp * E.hp);
      }
    }
    this.mobs.set(m.id, m);
    return m;
  };

  // spawn: per player, keep up to CAP creatures within NEAR; choose by light (time of day) and ground
  P.spawnAround = function (c) {
    const p = c.player; if (!p || p.dead || p.dim !== OVERWORLD) return;
    let near = 0, nearH = 0; for (const m of this.mobs.values()) if (!m.owner && m.dim === p.dim && Math.hypot(m.pos[0] - p.pos[0], m.pos[2] - p.pos[2]) < NEAR) { if (FAUNA[m.sp].hostile === 2) nearH++; else near++; }
    if (near >= CAP_PER_PLAYER && nearH >= CAP_HOSTILE) return;
    const t0 = this.time(); if (t0 > 0.7 && t0 < 0.72 && !(c.warnedDusk > this.days() - 0.5)) { c.warnedDusk = this.days(); c.send({ t: 'toast', key: 'duskWarn' }); }
    const wx = weatherAt(this.world.seed, p.pos[0], p.pos[2], this.days()), t = this.time(), night = t < 0.22 || t > 0.78 || wx.fog > 0.5 || wx.storm > 0.4, dusk = (t > 0.7 && t < 0.82) || (t > 0.18 && t < 0.3);
    const a = rnd() * 6.28, d = 20 + rnd() * 30, x = p.pos[0] + Math.cos(a) * d, z = p.pos[2] + Math.sin(a) * d;
    let gy = this.groundY(p.dim, x, p.pos[1] + 8, z); if (gy === null) return;
    if (LEAFY[this.mobBlock(p.dim, x, gy - 1, z)]) {   // under a canopy (v8 forests are thick): the forest floor, not the crowns
      let yy = Math.floor(gy) - 1; while (yy > gy - 30 && (LEAFY[this.mobBlock(p.dim, x, yy, z)] || this.mobBlock(p.dim, x, yy, z) === 0)) yy--;
      const f = yy + 1; if (f < gy - 1 && this.mobBlock(p.dim, x, f, z) === 0 && this.mobBlock(p.dim, x, f + 1, z) === 0) gy = f;
    }
    const below = this.mobBlock(p.dim, x, gy - 1, z), inWater = this.mobBlock(p.dim, x, gy, z) === ID.water;
    const village = Math.hypot(x, z) < 70, vc = this.villageCentre(), tr = tierRange(distFrom(x, z, vc)), site = this.nearSite(x, z, 90);
    const pool = SPECIES.filter(sp => {
      const S = FAUNA[sp].spawn;
      if (S.minTier && tr[1] < S.minTier) return false;   // PR-6.2: kỷ 2-3 creatures stay out of the first 250 m
      if (FAUNA[sp].hostile === 2 && (village || nearH >= (this.days() < EARLY_DAYS ? EARLY_CAP : CAP_HOSTILE))) return false;               // the village is safe
      if (FAUNA[sp].hostile < 2 && near >= CAP_PER_PLAYER) return false;
      if (S.light === 'day' && night) return false; if (S.light === 'night' && !night) return false;
      if (S.light === 'dusk' && !dusk && !night) return false; if (S.light === 'dark' && !night && gy > 55) return false;
      if (S.water) return inWater; if (inWater) return false;
      return below === ID.grass || below === ID.sand || below === ID.stone || below === ID.snow || below === ID.dirt;
    });
    if (!pool.length) return;
    const R = this.region(x, z), eco = sp => (ECO[sp] ? Math.min(1, R.n[sp] / 2) : 1);
    for (let i = pool.length - 1; i >= 0; i--) if (eco(pool[i]) <= 0.05) pool.splice(i, 1);
    if (!pool.length) return;
    const wt = k => FAUNA[k].spawn.weight * eco(k) * (FAUNA[k].spawn.site ? (site ? 4 : 0.5) : 1);   // site: round the clock tower and the towns
    let w = pool.reduce((s, sp) => s + wt(sp), 0) * rnd(), sp = pool[0];
    for (const k of pool) { w -= wt(k); if (w <= 0) { sp = k; break; } }
    const [g0, g1] = FAUNA[sp].spawn.group, n = g0 + Math.floor(rnd() * (g1 - g0 + 1));
    if (ECO[sp]) R.n[sp] = Math.max(0.05, R.n[sp] - n);   // the region lends its animals to the near simulation
    for (let i = 0; i < n; i++) this.spawnMob(sp, p.dim, x + rnd() * 3 - 1.5, gy, z + rnd() * 3 - 1.5, { age: FAUNA[sp].life && rnd() < 0.2 ? rnd() * FAUNA[sp].life.adult : undefined });
  };

  P.mobStep = function (m, F, move, dt) {
  // move with gravity and 1-block step-up; turn away from water and drops for land animals
    const vx = Math.cos(m.yaw) * move * dt, vz = Math.sin(m.yaw) * move * dt, nx = m.pos[0] + vx, nz = m.pos[2] + vz;
    if (F.flies || FAUNA[m.sp].spawn.water) { m.pos[0] = nx; m.pos[2] = nz; const gy = this.groundY(m.dim, nx, m.pos[1] + 2, nz); if (gy !== null) m.pos[1] += ((gy + (F.flies ? 1.5 : 0)) - m.pos[1]) * Math.min(1, dt * 2); return; }
    const gy = this.groundY(m.dim, nx, m.pos[1] + 1.2, nz);
    if (gy !== null && gy - m.pos[1] <= 1.05 && gy - m.pos[1] > -3.5 && this.mobBlock(m.dim, nx, gy, nz) !== ID.water && !SOLID[this.mobBlock(m.dim, nx, gy + 1, nz)]) { m.pos[0] = nx; m.pos[2] = nz; m.pos[1] = gy; }
    else if (move) { m.yaw += 1.6 + rnd(); }
  };

  P.tickMobs = function (dt) {
    const players = [...this.conns.values()].filter(c => c.player && !c.player.dead && !(c.away && Date.now() - c.away < 120000));   // an away guest (link quiet, see peerAway) is untargetable
    for (const c of players) this.warmAround(c);
    if (this.tickBosses) this.tickBosses(dt, players);   // M5-D: bosses and their adds are mobs, simulated in bosses.js
    if (this.ticks % 10 === 0) for (const c of players) this.spawnAround(c);
    for (const m of this.mobs.values()) {
      if (m.boss) continue;   // M5-D
      if (m.custom) { if (this.tickCustomMob) this.tickCustomMob(m, dt, players); continue; }   // M7: sky-rays and bandit rafts move in sky.js
      if (m.owner) { this.tickPet(m, dt, players); continue; }   // M5 fauna: tamed animals follow, sit and carry their owner (fauna5.js)
      const F = FAUNA[m.sp], E = m.elite ? ELITE[m.elite] : null;
      let best = null, bd = 1e9; for (const c of players) { if (c.player.dim !== m.dim) continue; const d = Math.hypot(c.player.pos[0] - m.pos[0], c.player.pos[1] - m.pos[1], c.player.pos[2] - m.pos[2]); if (d < bd) { bd = d; best = c; } }
      if (!best || bd > DESPAWN) { if (ECO[m.sp] && m.hp > 0) this.region(m.pos[0], m.pos[2]).n[m.sp] += 1; this.mobs.delete(m.id); continue; }   // back to the region
      if (m.hp <= 0) { if ((m.t += dt) > 1.2) this.mobs.delete(m.id); continue; }
      m.age += dt / DAY_S; m.cd -= dt; m.t += dt;
      if (m.frozen || m.calmUntil > Date.now()) continue;   // stunned (M5-A skills) or made to lose track of the player
      const speed = F.speed * (m.mods.includes('toc_luot') ? 1.5 : 1) * (m.age < (F.life ? F.life.adult : 0) ? 0.8 : 1);
      // decide
      // hostiles notice a player at 24 m and, within 48 m, roam toward them (a night out in the open is a fight; the
      // night-bot test showed that with 18 m and random roaming nothing ever reached a standing player)
      if (F.hostile === 2 && bd < (F.sense || 24) && !(this.mode() === 'creative')) { m.state = 'chase'; m.target = best.id; }
      else if (F.hostile === 2 && bd < 48 && m.state === 'wander' && !(this.mode() === 'creative') && m.t < 0.2) m.yaw = Math.atan2(best.player.pos[2] - m.pos[2], best.player.pos[0] - m.pos[0]) + (rnd() - 0.5) * 1.2;
      else if (F.hostile < 2 && m.hurtBy && Date.now() - m.hurtAt < 6000) { m.state = F.hostile === 1 && m.hp > m.maxHp * 0.3 ? 'chase' : 'flee'; m.target = m.hurtBy; }
      else if (m.state === 'chase' || m.state === 'flee' || m.t > 4 + rnd() * 6) { m.state = rnd() < 0.5 ? 'wander' : rnd() < 0.6 ? 'eat' : 'idle'; m.t = 0; if (m.state === 'wander') m.yaw = rnd() * 6.28; }
      const tc = m.target != null ? this.conns.get(m.target) : null, tp = tc && tc.player;
      let move = 0;
      if (m.state === 'chase' && tp) {
        const dx = tp.pos[0] - m.pos[0], dz = tp.pos[2] - m.pos[2], d = Math.hypot(dx, dz);
        m.yaw = Math.atan2(dz, dx);
        const reach = 1.1 + (F.size || 0) + (E ? 0.3 : 0);
        if (F.ranged && d < F.ranged.range && d > 3 && m.cd <= 0) { m.cd = F.ranged.every; m.act = 1; this.hurt(tc, F.ranged.dmg * (E ? E.dmg : 1) * m.tdmg, 'mob', m.sp); }
        else if (d < reach + 0.6 && Math.abs(tp.pos[1] - m.pos[1]) < 2 && m.cd <= 0) { m.cd = 1.1; m.act = 1; m.backoff = 1.6 + rnd();   /* bite, then step back: a pack takes turns instead of all biting at once */ const took = this.hurt(tc, F.dmg * (E ? E.dmg : 1) * m.tdmg * (this.days() < EARLY_DAYS ? EARLY_DMG : 1), 'mob', m.sp); if (took > 0 && this.reflectHit) this.reflectHit(tc, m, took); /* M6 Phản Đòn */ }
        else if (d > reach) move = speed;
        if (m.backoff > 0) { m.backoff -= dt; m.yaw = Math.atan2(m.pos[2] - tp.pos[2], m.pos[0] - tp.pos[0]); move = speed * 0.6; }
      } else if (m.state === 'flee' && tp) { m.yaw = Math.atan2(m.pos[2] - tp.pos[2], m.pos[0] - tp.pos[0]); move = speed * 1.3; }
      else if (m.state === 'wander') move = speed * 0.35;
      this.mobStep(m, F, move, dt);
    }
  };

  // snapshot: [id, species, variant, x, y, z, yaw, state, hp/max, elite rank, age, mods, tame] for mobs near each player
  P.sendMobs = function () {
    const ST = { idle: 0, wander: 1, eat: 2, chase: 3, flee: 4, sleep: 5, sit: 8 };
    for (const c of this.conns.values()) {
      const p = c.player; if (!p) continue; const list = [];
      for (const m of this.mobs.values()) if (!m.boss && m.dim === p.dim && Math.hypot(m.pos[0] - p.pos[0], m.pos[2] - p.pos[2]) < VIEW)
        list.push([m.id, m.sp, m.variant, +m.pos[0].toFixed(2), +m.pos[1].toFixed(2), +m.pos[2].toFixed(2), +m.yaw.toFixed(2), m.hp <= 0 ? 6 : m.act ? 7 : ST[m.state] || 0, +(Math.max(0, m.hp) / m.maxHp).toFixed(2), m.elite, +m.age.toFixed(2), m.mods, this.tameCode(m, c)]);
      c.send({ t: 'mobs', list });
    }
    for (const m of this.mobs.values()) m.act = 0;
  };

  // RMB on an animal with the food it likes (FAUNA.breed): it eats (one item), heals, and an adult goes into
  // 'love' for 30 s; two adults of a species in love within 8 m make a young one at their midpoint (cooldown 5 min).
  // Feeding a young one makes it grow faster. Hostiles ignore food.
  P.onFeed = function (c, msg) {
    const p = c.player, m = this.mobs.get(msg.id); if (!p || p.dead || !m || m.hp <= 0 || m.dim !== p.dim) return;
    const F = FAUNA[m.sp];
    if (Math.hypot(m.pos[0] - p.pos[0], m.pos[1] - p.pos[1], m.pos[2] - p.pos[2]) > 4.5) return;
    if (this.tameHook(c, m, p.inv.slots[p.sel | 0], msg)) return;   // M5 fauna: taming, mounting, follow/stay (fauna5.js)
    if (F.hostile === 2 || !F.breed) return;
    const held = p.inv.slots[p.sel | 0]; if (!held || ITEMS[held.id].key !== F.breed) { c.send({ t: 'toast', key: 'notFood' }); return; }
    const adult = m.age >= (F.life ? F.life.adult : 0), now = Date.now();
    if (adult && (m.breedCd || 0) > now) { c.send({ t: 'toast', key: 'notHungry' }); return; }
    if (--held.n <= 0) p.inv.slots[p.sel | 0] = null; this.sendInv(c);
    m.hp = Math.min(m.maxHp, m.hp + 2); m.state = 'eat'; m.t = 0; m.hurtBy = null; m.fed = (m.fed || 0) + 1;
    this.tameFed(c, m);   // M5 fauna: a fox counts the feeding toward being tamed
    if (!adult) { m.age += (F.life.adult) * 0.1; return; }
    m.love = now + 30000;
    for (const o of this.mobs.values()) {
      if (o === m || o.sp !== m.sp || o.dim !== m.dim || !(o.love > now) || o.hp <= 0) continue;
      if (Math.hypot(o.pos[0] - m.pos[0], o.pos[2] - m.pos[2]) > 8) continue;
      m.love = o.love = 0; m.breedCd = o.breedCd = now + 300000;
      const baby = this.spawnMob(m.sp, m.dim, (m.pos[0] + o.pos[0]) / 2, Math.max(m.pos[1], o.pos[1]), (m.pos[2] + o.pos[2]) / 2, { age: 0 });
      this.bred = (this.bred || 0) + 1; c.send({ t: 'toast', key: 'bred' }); this.grantXp(c, 2, 'breed');
      return baby;
    }
  };
  // LMB on a creature: the server checks reach and line, applies tool damage, crits, armour
  P.onAttack = function (c, msg) {
    const p = c.player, m = this.mobs.get(msg.id); if (!p || p.dead || !m || m.hp <= 0 || m.dim !== p.dim || m.owner) return;   // a tamed animal is never a target
    const eye = [p.pos[0], p.pos[1] + 1.6, p.pos[2]];
    if (Math.hypot(m.pos[0] - eye[0], m.pos[1] + 0.5 - eye[1], m.pos[2] - eye[2]) > 4.2 + (m.rad || 0)) return;
    if ((c.atkCd || 0) > Date.now()) return; c.atkCd = Date.now() + 380;
    const held = p.inv.slots[p.sel | 0], tool = held && ITEMS[held.id] && ITEMS[held.id].tool, F = FAUNA[m.sp];
    let dmg = (tool ? tool.dmg : 1) + ((p.stats && p.stats.atk) || 0);
    const crit = rnd() * 100 < ((p.stats && p.stats.crit) || 0) + 5; if (crit) dmg *= 1.6;
    if (p.debuffs && p.debuffs.some(d => d.key === 'choang_hon')) dmg *= 0.85;
    if (tool) this.wear(c, p.sel | 0);
    return this.damageMob(c, m, dmg, { crit });
  };
  // the one place a creature takes damage from a player (LMB and skills): armour, hurt-by, knockback, the 'hit' event,
  // death. opt: { crit, kb (metres, default 0.6), from: [x, z] to push away from (default the player) }
  P.damageMob = function (c, m, dmg, opt = {}) {
    const p = c.player, F = FAUNA[m.sp]; if (!p || !F || m.hp <= 0 || m.owner) return 0;
    dmg = Math.max(1, dmg - (F.armor || 0));
    if (m.boss) dmg = this.bossAbsorb(m, c, dmg);   // M5-D: shield, burrow, exposed, participants
    m.hp -= dmg; m.hurtBy = c.id; m.hurtAt = Date.now();
    const kb = m.boss ? 0 : (opt.kb ?? 0.6), fx = opt.from ? opt.from[0] : p.pos[0], fz = opt.from ? opt.from[1] : p.pos[2], ang = Math.atan2(m.pos[2] - fz, m.pos[0] - fx);
    if (kb) { m.pos[0] += Math.cos(ang) * kb; m.pos[2] += Math.sin(ang) * kb; }
    c.send({ t: 'hit', id: m.id, dmg: Math.round(dmg), crit: !!opt.crit, pos: m.pos });
    if (m.hp <= 0) this.mobDied(c, m);
    return dmg;
  };

  P.mobDied = function (c, m) {
    if (m.boss) return this.bossDied(c, m);   // M5-D
    const F = FAUNA[m.sp], E = m.elite ? ELITE[m.elite] : null, p = c.player, at = [m.pos[0], m.pos[1] + 0.6, m.pos[2]];
    m.t = 0; this.grantXp(c, F.xp * (E ? 3 : 1), 'kill'); this.classKill(c, m);   // M5-A: XP and trial progress live in server/classes.js
    for (const [key, a, b, chance = 1] of F.drops) { if (rnd() > chance) continue; const n = a + Math.floor(rnd() * (b - a + 1)); if (n > 0 && ITEM[key] !== undefined) this.spawnDrop(c.key, m.dim, at, { id: ITEM[key], n }, 0); }
    const TR = TIER[m.tier || 1];   // PR-6.2: richer loot further from the village
    if (F.coins) { const n = Math.round((F.coins[0] + rnd() * (F.coins[1] - F.coins[0])) * (E ? E.coins : 1) * TR.coins); this.spawnDrop(c.key, m.dim, at, { id: 'xu', n }, 0); }
    // gear by rarity (Addendum 13): normal kills sometimes, elites more and better
    const gear = Object.values(ITEMS).filter(it => it && it.gear && it.gear.tier <= 1);
    let count = E ? E.gear[0] + (rnd() < E.gear[1] % 1 ? 1 : 0) : (rnd() < GEAR_CHANCE[F.hostile] * (1 + TR.gear) ? 1 : 0);
    if (E && E.gear[1] >= 1) count = Math.max(1, Math.floor(E.gear[0] + rnd() * (E.gear[1] - E.gear[0] + 1)));
    for (let k = 0; k < count; k++) { const it = gear[Math.floor(rnd() * gear.length)], d = rollGear(rnd, (E ? (m.elite === 'thu_linh' ? 2 : 1) : 0) + TR.gear); this.spawnDrop(c.key, m.dim, [at[0] + rnd() - 0.5, at[1], at[2] + rnd() - 0.5], { id: it.id, n: 1, d }, d.r); }
    if (this.eliteLoot) this.eliteLoot(c, m, at);   // M5-D: essence and named pieces from elites
    c.send({ t: 'killed', id: m.id, sp: m.sp, xp: F.xp });
  };
}
