// M5 class / skill / gear pass on the server. Installed after installClasses (server.js).
//   - passive skills with a real effect: machine speed and aura, machine build speed, reach, x-ray over machine networks,
//     blast resistance (explodeAt), vehicle stats (vehicleStats: the hook M7 vehicles will call), gun/crossbow spread,
//     recoil, reload, ammunition crafting and splinter hits, sword digging (digRules)
//   - the bamboo crossbow (LMB shoots a bolt along the aim; no auto-aim), the steam canister, the anvil and enhancement
//   - mining experience for rare ore
//   client -> server: shoot {dir} · enhance {area, i | slot}
//   server -> client: bolt {id, o, d, v, who} · boltEnd {id, at, hit} · shot {reload, recoil, ammo} · xray {list} · enhanced {lv}
import { BLOCKS, ID, SOLID, KIND, LEAVES } from '../shared/blocks.js?v=20261213d';
import { ITEM, ITEMS, ORE_XP, digTime, dropsOf } from '../shared/data/items.js?v=20261213d';
import { countItem, removeItem } from '../shared/inventory.js?v=20261213d';
import { enhCost, ENH_MAX } from '../shared/enhance.js?v=20261213d';
import {
  machineSpeed, machineEat, AURA_R, HEAT_R, reachBonus, xrayRange, blastBreaks, vehicleMod, gunMod, armStackOf, ammoCraftCount, SPLINTER, splinterChance,
} from '../shared/classmods.js?v=20261213d';

const NO_CASTER = { id: -1, key: null, player: null, send() {} };   // a trap or a creature's bomb: no player to spare or to credit
const BOLT_STEP = 0.5, BOLT_HIT = 0.9, MAX_BOLTS = 64;
let boltSeq = 1;

export function installM5Class(Server) {
  const P = Server.prototype;
  // the passives of a player who has a class; nobody else gets a class record made for them by a dig or a placement
  const NONE = Object.freeze({});
  P.m5Mods = function (c) { const p = c && c.player; return p && p.cls && p.cls.id ? this.clsMods(c) : NONE; };

  // ---- Đạn Tự Chế: ammunition comes out (1 + ammoCraft) times -----------------------------------------------------
  P.craftCount = function (c, r) { return ITEMS[r.out] && ITEMS[r.out].ammo ? ammoCraftCount(r.n, this.m5Mods(c)) : r.n; };

  // ---- machines: speed, aura, what they eat (CL-2.1, CL-2.2) --------------------------------------------------------
  // once a second: each machine's speed factor `spd` and stress factor `eat`. Skipped (no work at all) while nobody has a
  // machine passive or buff and nothing is boosted.
  P.machineBoost = function () {
    const owners = new Map(), near = []; let any = false;
    for (const c of this.conns.values()) {
      const p = c.player; if (!p) continue; const M = this.m5Mods(c);
      owners.set(c.key, M);
      if (M.armStack || M.machineSpeed || M.machineAura || M.machineSpeedBuff) { any = true; if (M.machineAura || M.machineSpeedBuff) near.push({ dim: p.dim, x: p.pos[0], z: p.pos[2], y: p.pos[1], aura: M.machineAura || 0, heat: M.machineSpeedBuff || 0 }); }
    }
    if (!any && !this.machBoosted) return;
    let boosted = false;
    for (const r of this.mach.values()) {
      const ownerM = r.owner ? owners.get(r.owner) : null; let aura = 0, heat = 0;
      for (const q of near) {
        if (q.dim !== r.dim) continue; const d = Math.hypot(q.x - r.x, q.y - r.y, q.z - r.z);
        if (q.aura && d <= AURA_R && q.aura > aura) aura = q.aura; if (q.heat && d <= HEAT_R && q.heat > heat) heat = q.heat;
      }
      const spd = machineSpeed(ownerM, { machineAura: aura }, { machineSpeedBuff: heat }), eat = machineEat(ownerM);
      if (spd !== 1 || eat !== 1) { r.spd = spd; r.eat = eat; boosted = true; } else if (r.spd !== undefined) { delete r.spd; delete r.eat; }
      const stack = r.type === 'arm' && ownerM ? armStackOf(ownerM) : 1;   // Tay Gắp Đôi (M6)
      if (stack > 1) { r.stack = stack; boosted = true; } else if (r.stack !== undefined) delete r.stack;
    }
    this.machBoosted = boosted;
  };
  const tm0 = P.tickMachines;
  P.tickMachines = function (dt) { if (this.mach && this.mach.size && this.ticks % 10 === 0) this.machineBoost(); return tm0.call(this, dt); };

  // ---- reach (Cờ Lê Nhanh): setBlock asks ------------------------------------------------------------------------------
  P.reachOf = function (c) { return reachBonus(this.m5Mods(c)); };

  // ---- Kính Soi Máy: load and capacity of every machine network within range, through walls ---------------------------
  P.sendXray = function () {
    for (const c of this.conns.values()) {
      const p = c.player; if (!p) continue; const R = xrayRange(this.m5Mods(c));
      if (!R) { if (c.hadXray) { c.hadXray = false; c.send({ t: 'xray', list: [], r: 0 }); } continue; }
      const list = [];
      for (const net of this.nets || []) {
        let best = null, bd = R;
        for (const n of net.nodes) { if (n.dim !== p.dim) continue; const d = Math.hypot(n.x - p.pos[0], n.y - p.pos[1], n.z - p.pos[2]); if (d <= bd) { bd = d; best = n; } }
        if (best) list.push([bd, best.x, best.y, best.z, Math.round(net.used), Math.round(net.cap), +(net.rpm || 0).toFixed(1), net.why || '']);
      }
      list.sort((a, b) => a[0] - b[0]);
      c.hadXray = true; c.send({ t: 'xray', r: R, list: list.slice(0, 12).map(e => e.slice(1)) });
    }
  };
  const sm0 = P.sendMachines;
  P.sendMachines = function (force) { sm0.call(this, force); this.sendXray(); };
  const tc0 = P.tickClasses;
  P.tickClasses = function (dt) { tc0.call(this, dt); if (this.bolts && this.bolts.length) this.tickBolts(dt); };

  // ---- explosions (Gia Cố, Thuốc Nổ Khéo) ----------------------------------------------------------------------------
  // The one place a blast breaks blocks; bombs, shells and launchers (M7+) call it. power is in seconds of bare-hand digging
  // that the blast can still beat at the centre (stone 5, dirt 0.6), fading to 0 at `radius`. Blocks the caster placed
  // resist (1 + blastResist) times as hard when the caster has Gia Cố; the caster is spared when he has Thuốc Nổ Khéo.
  P.explodeAt = async function (caster, dim, pos, radius, power) {
    const c = caster || NO_CASTER, M = caster ? this.m5Mods(caster) : {}, R = Math.min(8, radius), broken = [], by = c && c.key;
    const x0 = Math.floor(pos[0]), y0 = Math.floor(pos[1]), z0 = Math.floor(pos[2]), r = Math.ceil(R);
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      const x = x0 + dx, y = y0 + dy, z = z0 + dz, d = Math.hypot(x + 0.5 - pos[0], y + 0.5 - pos[1], z + 0.5 - pos[2]); if (d > R) continue;
      const b = await this.blockAt(dim, x, y, z); if (!b || b === ID.bedrock || b === ID.da_dan_duong || KIND[b] === 2) continue;
      const hard = digTime(b).time; if (hard === Infinity) continue;
      if (blastBreaks(power, d, R, hard, M, !!(by && this.placedBy && this.placedBy.get(`${dim}/${x},${y},${z}`) === by))) { await this.setBlock(c, x, y, z, 0, undefined, true); broken.push([x, y, z]); }
    }
    const p = c.player;
    if (p && !p.dead && !M.selfBlast && p.dim === dim) { const d = Math.hypot(p.pos[0] - pos[0], p.pos[1] + 1 - pos[1], p.pos[2] - pos[2]); if (d < R) this.hurt(c, power * (1 - d / R) * 2, 'blast'); }
    return broken;
  };
  // remember which blocks a Gia Cố player placed (only then: nothing is stored for anybody else)
  const sb0 = P.setBlock;
  P.setBlock = async function (c, x, y, z, v, seq, force = false) {
    const r = await sb0.call(this, c, x, y, z, v, seq, force);
    if (v && !force && c.player && this.m5Mods(c).blastResist > 0) {
      const m = this.placedBy ??= new Map(); m.set(`${c.player.dim}/${x},${y},${z}`, c.key); if (m.size > 20000) m.delete(m.keys().next().value);
    }
    return r;
  };

  // ---- vehicles (Tay Lái Lụa, Thân Nhẹ, Vỏ Dày, Tháp Nhanh, Nỏ Gắn Xe...) -----------------------------------------------
  // M7 vehicles call this with the vehicle's base numbers when a player boards or a part is fitted; until then only tests
  // drive it. base: { thrust, stable, mass, lift, hp, mountRate, turretSpin, ceiling, speed }
  P.vehicleStats = function (c, base) { return vehicleMod(base, this.m5Mods(c)); };

  // ---- guns and crossbows: the numbers of one weapon for this shooter (Tay Vững, Nạp Chớp) -----------------------------------
  P.gunStats = function (c, base) { return gunMod(base, this.m5Mods(c)); };
  // Mũi Vỡ: a hit may break into fragments that hurt what stands in a 3 m cone behind the target
  P.splinter = function (c, m, dmg, from) {
    const M = this.m5Mods(c); if (!(M.splinter > 0) || Math.random() >= splinterChance(M)) return 0;
    const p = c.player, fx = from ? from[0] : p.pos[0], fz = from ? from[1] : p.pos[2];
    let ax = m.pos[0] - fx, az = m.pos[2] - fz; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al; let n = 0;
    for (const o of this.clsFoes(p)) {
      if (o === m || o.hp <= 0) continue;
      const vx = o.pos[0] - m.pos[0], vz = o.pos[2] - m.pos[2], d = Math.hypot(vx, vz);
      if (d > SPLINTER.range || d < 0.01 || (vx * ax + vz * az) / d < SPLINTER.cos) continue;
      this.damageMob(c, o, Math.max(1, dmg * SPLINTER.pct), { kb: 0 }); n++;
    }
    return n;
  };
  const strike0 = P.clsStrike;
  P.clsStrike = function (c, s, m, pct, opt = {}) {
    const got = strike0.call(this, c, s, m, pct, opt);
    if (got > 0 && s.spec && (s.spec.p === 'proj' || (s.spec.p === 'summon' && s.spec.kind === 'turret'))) this.splinter(c, m, got, opt.from);
    return got;
  };

  // ---- the bamboo crossbow (C-8.9) -----------------------------------------------------------------------------------------
  const heldOf = p => p.inv && p.inv.slots[p.sel | 0];
  P.onShoot = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const held = heldOf(p), it = held && ITEMS[held.id], W = it && it.ranged; if (!W) return;
    const t = Date.now(), st = this.gunStats(c, W);
    if ((c.shootAt || 0) > t) return;
    const free = this.mode() === 'creative';
    if (!free && countItem(p.inv, id => id === ITEM[W.ammo]) < 1) return c.send({ t: 'toast', key: 'noAmmo' });
    let tank = null;   // Nỏ Hơi: every shot also eats steam from a Bình Hơi in the bag
    if (W.steam && !free) { tank = p.inv.slots.find(q => q && q.id === ITEM.steam_canister && q.d && q.d.steam >= W.steam); if (!tank) return c.send({ t: 'toast', key: 'noSteam' }); }
    if (tank) tank.d.steam -= W.steam;
    if (!free) { removeItem(p.inv, id => id === ITEM[W.ammo], 1); }
    c.shootAt = t + st.reload * 1000;
    let d = Array.isArray(m.dir) && m.dir.length === 3 && m.dir.every(Number.isFinite) ? m.dir : [Math.cos(p.yaw || 0) * Math.cos(p.pitch || 0), Math.sin(p.pitch || 0), Math.sin(p.yaw || 0) * Math.cos(p.pitch || 0)];
    const l = Math.hypot(d[0], d[1], d[2]) || 1; d = [d[0] / l, d[1] / l, d[2] / l];
    if (st.spread > 0) {   // a random point in a cone of `spread` degrees around the aim; no auto-aim, nothing pulls it toward a creature
      const a = Math.random() * 6.283, r = Math.tan(st.spread * Math.PI / 180) * Math.sqrt(Math.random()), up = Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
      let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u) || 1; u = u.map(v => v / ul);
      const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      d = [d[0] + (u[0] * Math.cos(a) + w[0] * Math.sin(a)) * r, d[1] + (u[1] * Math.cos(a) + w[1] * Math.sin(a)) * r, d[2] + (u[2] * Math.cos(a) + w[2] * Math.sin(a)) * r];
      const k = Math.hypot(...d); d = d.map(v => v / k);
    }
    const eye = [p.pos[0], p.pos[1] + 1.6, p.pos[2]], M = this.m5Mods(c);
    const b = { id: boltSeq++, c, dim: p.dim, pos: eye.slice(), d, left: W.range, v: W.speed, dmg: W.dmg, pierce: (W.pierce || 1) + Math.round(M.pierce || 0), leafPass: Math.max(W.leafPass || 0, M.pierce > 0 ? 1 : 0), w: it.key, hit: new Set(), o: eye.slice() };
    (this.bolts ??= []).push(b); if (this.bolts.length > MAX_BOLTS) this.bolts.shift();
    for (const o of this.conns.values()) if (o.player && o.player.dim === p.dim && Math.hypot(o.player.pos[0] - eye[0], o.player.pos[2] - eye[2]) < 96) o.send({ t: 'bolt', id: b.id, o: eye.map(v => +v.toFixed(2)), d: d.map(v => +v.toFixed(4)), v: W.speed, who: c.id, w: it.key });
    if (!free) this.wear(c, p.sel | 0);   // wear() sends the bag
    c.send({ t: 'shot', reload: st.reload, recoil: st.recoil, spread: st.spread, ammo: countItem(p.inv, id => id === ITEM[W.ammo]) });
    return b;
  };
  P.tickBolts = function (dt) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i], c = b.c, p = c.player; let end = null;
      if (!p || !this.conns.has(c.id)) { this.bolts.splice(i, 1); continue; }
      const foes = this.clsFoes({ dim: b.dim }), steps = Math.max(1, Math.round(b.v * dt / BOLT_STEP));
      for (let s = 0; s < steps && !end; s++) {
        b.pos[0] += b.d[0] * BOLT_STEP; b.pos[1] += b.d[1] * BOLT_STEP; b.pos[2] += b.d[2] * BOLT_STEP; b.left -= BOLT_STEP;
        const blk = this.mobBlock(b.dim, b.pos[0], b.pos[1], b.pos[2]);
        if (blk < 0) { end = { hit: 0 }; break; }
        if (SOLID[blk]) {   // Xuyên Thấu: a bolt goes through one block of leaves
          const cell = Math.floor(b.pos[0]) + ',' + Math.floor(b.pos[1]) + ',' + Math.floor(b.pos[2]);
          if (LEAVES[blk] && (b.cell === cell || b.leafPass > 0)) { if (b.cell !== cell) { b.leafPass--; b.cell = cell; } } else { end = { hit: 0 }; break; }
        }
        for (const mob of foes) {
          if (mob.hp <= 0 || b.hit.has(mob.id)) continue;
          if (Math.hypot(mob.pos[0] - b.pos[0], mob.pos[1] + 0.6 - b.pos[1], mob.pos[2] - b.pos[2]) > BOLT_HIT + (mob.rad || 0)) continue;
          b.hit.add(mob.id); this.boltHit(b, mob);
          if (--b.pierce <= 0) { end = { hit: 1 }; break; }
        }
        if (b.left <= 0) end = { hit: 0 };
      }
      if (end) {
        this.bolts.splice(i, 1);
        for (const o of this.conns.values()) if (o.player && o.player.dim === b.dim && Math.hypot(o.player.pos[0] - b.pos[0], o.player.pos[2] - b.pos[2]) < 128) o.send({ t: 'boltEnd', id: b.id, at: b.pos.map(v => +v.toFixed(2)), hit: end.hit });
      }
    }
  };
  P.boltHit = function (b, mob) {
    const c = b.c, p = c.player, M = this.m5Mods(c);
    let dmg = (b.dmg + ((p.stats && p.stats.atk) || 0)) * (1 + (M.dmg || 0));
    const crit = Math.random() * 100 < 5 + ((p.stats && p.stats.crit) || 0) + (M.crit || 0); if (crit) dmg *= 1.6 + (M.critDmg || 0);
    const got = this.damageMob(c, mob, dmg, { crit, kb: 0.4, from: [b.o[0], b.o[2]] });
    if (got > 0) this.splinter(c, mob, got, [b.o[0], b.o[2]]);
    return got;
  };

  // ---- the steam canister (C-16.4): charged at a burning boiler, spent as a forward burst ---------------------------------------
  P.chargeCanister = function (c, r, held) {
    const cap = ITEMS[held.id].canister.max, d = held.d ??= { steam: 0 };
    if (!(r.burn > 0) || !r.water) { c.send({ t: 'toast', key: 'boilerCold' }); return false; }
    if (d.steam >= cap) { c.send({ t: 'toast', key: 'canisterFull' }); return false; }
    d.steam = Math.min(cap, d.steam + 50); r.burn = Math.max(0, r.burn - 4); this.machDirty = true; this.sendInv(c);
    c.send({ t: 'toast', key: 'canisterCharged', n: d.steam }); return true;
  };
  P.steamBurst = function (c) {
    const p = c.player, held = heldOf(p), K = ITEMS[held.id].canister, d = held.d ??= { steam: 0 };
    if (d.steam < K.burst) { c.send({ t: 'toast', key: 'canisterEmpty' }); return false; }
    if ((c.steamAt || 0) > Date.now()) return false; c.steamAt = Date.now() + 1500;
    d.steam -= K.burst;
    const cp = Math.cos(p.pitch || 0), dir = [Math.cos(p.yaw || 0) * cp, Math.sin(p.pitch || 0), Math.sin(p.yaw || 0) * cp], ev = { k: 'steam', kind: 'dash', sk: null, o: [p.pos[0], p.pos[1] + 1.6, p.pos[2]], d: dir, hits: [] };
    this.clsDash(c, { spec: { dist: 8, up: 2, pct: 0 } }, dir, ev); this.clsFx(c, ev); this.sendInv(c); return true;
  };
  const use0 = P.onUse;
  P.onUse = async function (c, m) {
    const p = c.player;
    if (p && !p.dead && m.x === undefined) { const h = heldOf(p); if (h && h.id === ITEM.steam_canister) return this.steamBurst(c); }
    return use0.call(this, c, m);
  };

  // ---- the anvil: enhancement +1..+5 (A4-9, C-14.6) -------------------------------------------------------------------------------
  P.openAnvil = function (c) { c.open = { kind: 'anvil' }; this.sendInv(c); c.send({ t: 'open', kind: 'anvil' }); };
  P.onEnhance = function (c, m) {
    const p = c.player; if (!p || p.dead || !c.open || c.open.kind !== 'anvil') return;
    const s = m.area === 'equip' ? p.inv.equip[m.slot] : m.area === 'inv' ? p.inv.slots[m.i | 0] : null;
    const err = k => c.send({ t: 'toast', key: k, item: s && s.id });
    if (!s || !ITEMS[s.id] || !ITEMS[s.id].gear) return err('enhNotGear');
    const cost = enhCost(s); if (!cost) return err('enhMax');
    if (this.mode() !== 'creative') {
      for (const [k, n] of cost) if (countItem(p.inv, id => id === ITEM[k]) < n) return err('enhMissing');
      for (const [k, n] of cost) removeItem(p.inv, id => id === ITEM[k], n);
    }
    s.d ??= { r: 0, rolls: [], enh: 0 }; s.d.enh = Math.min(ENH_MAX, (s.d.enh || 0) + 1);
    this.sendInv(c); c.send({ t: 'enhanced', lv: s.d.enh, item: s.id }); return true;
  };

  // ---- digging: sword digging (Lực Phá), machine build speed on the server, mining experience (PR-1.2) -------------------------------
  const dig0 = P.digRules;
  P.digRules = function (c, b) {
    const p = c.player;
    if (p && this.mode() !== 'creative') {   // a Lực Phá sword gets the pick's drop rules: re-evaluate with the class mods
      const held = p.inv.slots[p.sel | 0], M = this.m5Mods(c);
      if (held && ITEMS[held.id].tool && ITEMS[held.id].tool.type === 'sword' && M.swordDig > 0) {
        const dt = digTime(b, held.id, M); if (dt.time === Infinity) return null;
        this.wear(c, p.sel | 0); p.hunger = Math.max(0, p.hunger - 0.15);
        const out = dt.drops ? dropsOf(b, Math.random) : []; this.mineXp(c, b, out); return out;
      }
    }
    const out = dig0.call(this, c, b); if (out && out.length) this.mineXp(c, b, out); return out;
  };
  P.mineXp = function (c, b, out) { const xp = ORE_XP[BLOCKS[b] && BLOCKS[b].id]; if (xp && out.length) this.grantXp(c, xp, 'mine'); };
}
