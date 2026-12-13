// M2 gameplay rules on the server: inventory, crafting, containers (chests, furnaces), survival (health, hunger,
// air, falls), death without item loss, respawn, ground drops (personal loot, Addendum 13), equipment and stats.
import { BLOCKS, ID, SOLID, KIND, BASE } from '../shared/blocks.js?v=20261213b';
import { blueprintNeed, BP_MAX } from '../shared/blueprint.js?v=20261213b';
import { forecast, weatherAt } from '../shared/weather.js?v=20261213b';
import { CW, idx } from '../shared/worldgen.js?v=20261213b';
import { ITEMS, ITEM, SMELT, FUEL, digTime, dropsOf, TOOL_TYPES } from '../shared/data/items.js?v=20261213b';
import { newInventory, addItem, clickSlot, matchRecipe, gearStats, slotAccepts, unmetReq, rollGear, maxStack, INV_SIZE, RARITY, countItem, removeItem } from '../shared/inventory.js?v=20261213b';

export const MAX_HP = 100, MAX_HUNGER = 100;
export const AWAY_MAX_MS = 120000;   // a body left behind by a quiet link stays safe this long, then it counts as an ordinary player again
const DROP_TTL = [120, 180, 300, 600, Infinity, Infinity];   // seconds on the ground per rarity (D-23, A-23)
const STARTER = [[ITEM.planks, 8], [ITEM.torch, 4], [ITEM.rice_bowl, 2], [ITEM.apple, 3]];
let dropSeq = 1;

export function newPlayerState(p, mode) {
  if (!p.inv) {
    p.inv = newInventory();
    if (mode === 'creative') (p.hotbar || []).forEach((id, i) => { if (id) p.inv.slots[i] = { id, n: 99 }; });
    else for (const [id, n] of STARTER) addItem(p.inv, id, n);
    delete p.hotbar;
  }
  p.wallet ??= { xu: 0, phong: 0, xich: 0, tuyet: 0, thuy: 0, huy: 0, tinh: 0 };   // Addendum 14: money is a number, not an item
  p.hp ??= MAX_HP; p.hunger ??= MAX_HUNGER; p.air ??= 15; p.debuffs ??= []; p.knownStones ??= []; p.xp ??= 0;
  return p;
}

export function installPlay(Server) {
  const P = Server.prototype;

  P.sendInv = function (c) {
    this.invDirty = true;
    const p = c.player; p.stats = gearStats(p.inv.equip);
    c.send({ t: 'inv', slots: p.inv.slots, equip: p.inv.equip, cursor: c.cursor || null, craft: c.craft, result: this.craftResult(c), stats: p.stats, sel: p.sel });
  };
  P.sendStat = function (c) { const p = c.player; c.send({ t: 'stat', hp: p.hp, maxHp: MAX_HP + ((p.stats && p.stats.hp) || 0), hunger: p.hunger, air: p.air, debuffs: p.debuffs, dead: !!p.dead }); };
  P.mode = function () { return this.world.mode || ((this.world.genVersion || 2) < 3 ? 'creative' : 'survival'); };   // M1 worlds were creative

  P.craftResult = function (c) {
    if (!c.craft) return null;
    const w = c.craftW || 2, r = matchRecipe(c.craft.map(s => (s ? s.id : 0)), w, c.station, c.player && c.player.plans);
    return r ? { id: r.out, n: this.craftCount ? this.craftCount(c, r) : r.n } : null;   // craftCount: Đạn Tự Chế (m5-class.js)
  };
  // who a player is for gear requirements: class id and level (A4-7)
  P.whoOf = function (p) { return { id: (p.cls && p.cls.id) || null, level: (p.cls && p.cls.level) || 1 }; };

  // all inventory interaction goes through one message: { t:'click', area, i, button, shift }
  P.onClick = async function (c, m) {
    const p = c.player; if (!p || p.dead) return;
    const inv = p.inv; c.craft ??= new Array(4).fill(null);
    const area = m.area, i = m.i | 0, btn = m.button ? 1 : 0;
    const box = c.open && c.open.kind !== 'table' ? await this.container(c.open.key, c.open.kind) : null;
    const move = (stack, targets) => { for (const arr of targets) { const tmp = { slots: arr }; const left = addItemTo(tmp, stack); if (!left) return null; stack.n = left; } return stack; };
    if (area === 'inv' && i >= 0 && i < INV_SIZE) {
      if (m.shift && inv.slots[i]) {
        const s = inv.slots[i]; inv.slots[i] = null;
        const g = ITEMS[s.id].gear || ITEMS[s.id].tool;
        let left = s;
        if (box && box.kind === 'chest') left = move(s, [box.slots]);
        else if (box && box.kind === 'furnace') {
          const k = SMELT.some(r => r.in === s.id) ? 0 : FUEL[s.id] ? 1 : -1, t = k >= 0 ? box.slots[k] : null;
          if (k >= 0 && !t) { box.slots[k] = s; left = null; }
          else if (k >= 0 && t.id === s.id && !t.d) { const q = Math.min(s.n, maxStack(s.id) - t.n); t.n += q; s.n -= q; left = s.n ? s : null; }
          if (k === 0) this.furnaces.add(c.open.key);
        }
        else if (g && ITEMS[s.id].gear) { const slot = Object.keys(inv.equip).find(k => slotAccepts(k, s, this.whoOf(p)) && !inv.equip[k]); if (slot) { inv.equip[slot] = s; left = null; } else if (unmetReq(s, this.whoOf(p)).length) c.send({ t: 'toast', key: 'reqUnmet', item: s.id }); }
        if (left) { const sub = i < 9 ? inv.slots.slice(9) : inv.slots.slice(0, 9); const tmp = { slots: sub }; const l2 = addItemTo(tmp, left); const back = i < 9 ? inv.slots.slice(0, 9).concat(sub) : sub.concat(inv.slots.slice(9)); for (let k = 0; k < INV_SIZE; k++) inv.slots[k] = back[k]; if (l2) { left.n = l2; inv.slots[i] = left; } }
        if (box) this.containerDirty(c.open.key);
      } else c.cursor = clickSlot(inv.slots, i, c.cursor, btn);
    } else if (area === 'equip' && inv.equip[m.slot] !== undefined) {
      const arr = [inv.equip[m.slot]], who = this.whoOf(p); if (c.cursor && slotAccepts(m.slot, c.cursor) && unmetReq(c.cursor, who).length) c.send({ t: 'toast', key: 'reqUnmet', item: c.cursor.id });
      c.cursor = clickSlot(arr, 0, c.cursor, 0, s => slotAccepts(m.slot, s, who)); inv.equip[m.slot] = arr[0];
    } else if (area === 'craft' && i >= 0 && i < c.craft.length) {
      c.cursor = clickSlot(c.craft, i, c.cursor, btn);
    } else if (area === 'result') {
      for (let k = 0; k < (m.shift ? 64 : 1); k++) {
        const r = this.craftResult(c); if (!r) break;
        const it = ITEMS[r.id], d = it.gear ? rollGear(Math.random) : it.tool ? { dur: it.tool.dur, ...rollGear(Math.random) } : it.canister ? { steam: 0 } : undefined;
        if (m.shift) { if (addItem(inv, r.id, r.n, d)) break; }
        else if (!c.cursor) c.cursor = { id: r.id, n: r.n, ...(d ? { d } : {}) };
        else if (c.cursor.id === r.id && !c.cursor.d && !d && c.cursor.n + r.n <= maxStack(r.id)) c.cursor.n += r.n;
        else break;
        for (let q = 0; q < c.craft.length; q++) if (c.craft[q]) { c.craft[q].n--; if (!c.craft[q].n) c.craft[q] = null; }
        if (it.gear && d.r >= 2) c.send({ t: 'toast', key: 'craftedRare', item: r.id, r: d.r });
        this.craftXp(c, r.id);   // M5-A: first craft of each item gives XP
      }
    } else if (area === 'box' && box && i >= 0 && i < box.slots.length) {
      if (m.shift && box.slots[i]) { const s = box.slots[i]; box.slots[i] = null; const left = addItem(inv, s.id, s.n, s.d); if (left) box.slots[i] = { ...s, n: left }; }
      else c.cursor = clickSlot(box.slots, i, c.cursor, btn, s => !(box.kind === 'furnace' && i === 2) && !(box.kind === 'furnace' && i === 1 && !FUEL[s.id]));
      this.containerDirty(c.open.key);
      if (box.kind === 'furnace') this.furnaces.add(c.open.key);
    } else if (area === 'drop' && c.cursor) {   // click outside the panels: throw the cursor stack on the ground in front
      const p0 = p.pos, d = [Math.cos(p.yaw), 0, Math.sin(p.yaw)];
      this.spawnDrop(c.key, p.dim, [p0[0] + d[0] * 1.5, p0[1] + 1.2, p0[2] + d[2] * 1.5], c.cursor, 0); c.cursor = null;
    }
    this.sendInv(c); if (box) c.send({ t: 'box', kind: box.kind, slots: box.slots, prog: box.prog || 0, burn: box.burn || 0 });
  };

  P.closeUi = function (c) {
    const p = c.player; if (!p) return;
    for (const s of [...(c.craft || []), c.cursor]) if (s) { const left = addItem(p.inv, s.id, s.n, s.d); if (left) this.spawnDrop(c.key, p.dim, [p.pos[0], p.pos[1] + 1, p.pos[2]], { ...s, n: left }, 0); }
    c.craft = new Array(4).fill(null); c.craftW = 2; c.cursor = null; c.open = null; this.sendInv(c);
  };

  // --- containers: chests (30 slots, 6x5) and furnaces [input, fuel, output] ---------------------------------------
  P.container = async function (key, kind) {
    let b = this.boxes.get(key);
    if (!b) {
      b = await this.store.get('containers', `${this.worldId}/${key}`);
      if (!b) { b = { kind, slots: new Array(kind === 'chest' ? 30 : kind === 'depot' ? 81 : 3).fill(null), prog: 0, burn: 0 }; if (kind === 'chest') await this.structureLoot(key, b); }
      this.boxes.set(key, b);
    }
    return b;
  };
  P.containerDirty = function (key) { this.boxDirty.add(key); };
  // a chest that was part of a generated structure is filled once, from the site's loot table, seeded by position
  P.structureLoot = async function (key, b) {
    const [dim, xyz] = key.split('/'), [x, y, z] = xyz.split(',').map(Number), cx = Math.floor(x / CW), cz = Math.floor(z / CW);
    const col = await this.column(dim, cx, cz); if (col.base[idx(x - cx * CW, y, z - cz * CW)] !== ID.chest) return;
    let h = (x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ this.world.seed) >>> 0; const r = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296);
    const zs = this.genZones ? this.genZones() : [], tower = zs.find(q => q.kind === 'clocktower'), inTower = tower && Math.hypot(x - tower.x, z - tower.z) < 30, top = inTower && y > tower.h + 70;
    const table = top ? [['travel_charm', 2, 4, 1], ['jade_gem', 2, 5, 1], ['brass_ingot', 2, 4, 0.8], ['silver_dust', 3, 6, 0.7]]
      : inTower ? [['paper', 2, 6, 0.6], ['iron_ingot', 1, 3, 0.5], ['coal', 3, 8, 0.6], ['torch', 4, 8, 0.6], ['travel_charm', 1, 1, 0.2], ['bone', 1, 4, 0.4]]
      : [['rice_grain', 3, 8, 0.8], ['apple', 1, 4, 0.6], ['bread', 0, 0, 0], ['stick', 2, 6, 0.5], ['torch', 2, 5, 0.5], ['planks', 4, 12, 0.5], ['paper', 1, 3, 0.3], ['copper_ingot', 1, 2, 0.25], ['rice_bowl', 1, 2, 0.4]];
    let i = 0;
    for (const [k, a, bb, ch] of table) if (ITEM[k] !== undefined && r() < ch) { b.slots[(i * 7 + 3) % 30] = { id: ITEM[k], n: a + Math.floor(r() * (bb - a + 1)) }; i++; }
    const gearN = top ? 2 : inTower ? (r() < 0.5 ? 1 : 0) : (r() < 0.15 ? 1 : 0);
    const gear = ITEMS.filter(it => it && it.gear && it.gear.tier <= (top ? 2 : 1));
    for (let k = 0; k < gearN; k++) { const it = gear[Math.floor(r() * gear.length)], d = rollGear(r, top ? 3 : 0.5); if (top) d.r = Math.max(d.r, 2); b.slots[(i++ * 7 + 3) % 30] = { id: it.id, n: 1, d }; }
    this.boxDirty.add(key);
  };
  P.tickFurnaces = function (dt) {
    for (const key of this.furnaces) {
      const b = this.boxes.get(key); if (!b) { this.furnaces.delete(key); continue; }
      const [inp, fuel, out] = b.slots, r = inp && SMELT.find(s => s.in === inp.id);
      const can = r && (!out || (out.id === r.out && out.n < maxStack(r.out)));
      if (can && b.burn <= 0 && fuel && FUEL[fuel.id]) { b.burn = FUEL[fuel.id] * r.time; b.burnMax = b.burn; fuel.n--; if (!fuel.n) b.slots[1] = null; }
      if (b.burn > 0) b.burn -= dt;
      if (can && b.burn > 0) { b.prog += dt; if (b.prog >= r.time) { b.prog = 0; inp.n--; if (!inp.n) b.slots[0] = null; if (out) out.n++; else b.slots[2] = { id: r.out, n: 1 }; } }
      else { b.prog = 0; if (b.burn <= 0) this.furnaces.delete(key); }
      this.boxDirty.add(key);
      for (const c of this.conns.values()) if (c.open && c.open.key === key) c.send({ t: 'box', kind: 'furnace', slots: b.slots, prog: b.prog / 6, burn: b.burn > 0 ? b.burn / (b.burnMax || 1) : 0 });
    }
  };

  // --- using blocks and items (right mouse) --------------------------------------------------------------------------
  P.onUse = async function (c, m) {
    const p = c.player; if (!p || p.dead) return;
    const held = p.inv.slots[p.sel | 0];
    if (held && held.id === ITEM.blueprint && m.x !== undefined) return this.useBlueprint(c, held, m);
    if (held && ITEMS[held.id].plan) {   // W-7.6: a decorative blueprint is learnt once and used up
      const k = ITEMS[held.id].plan; p.plans ??= {};
      if (p.plans[k]) return c.send({ t: 'toast', key: 'Bạn đã học bản vẽ này rồi.' });
      p.plans[k] = 1; this.take(c, p.sel | 0, 1); c.send({ t: 'plans', plans: p.plans }); return c.send({ t: 'toast', key: `Đã học bản vẽ: ${ITEMS[held.id].vi}. Mở bàn chế để làm.` });
    }
    if (m.x !== undefined) {
      const b = await this.blockAt(p.dim, m.x, m.y, m.z), key = `${p.dim}/${m.x},${m.y},${m.z}`;
      if (b === ID.anvil) return this.openAnvil(c);   // M5: enhancement (m5-class.js)
      if (b === ID.crafting_table || b === ID.blueprint_table || b === ID.mech_workbench) { c.station = b === ID.blueprint_table ? 'blueprint_table' : b === ID.mech_workbench ? 'mech_workbench' : 'table'; c.open = { kind: 'table', key }; c.craft = (c.craft || []).concat(new Array(9).fill(null)).slice(0, 9); c.craftW = 3; this.sendInv(c); return c.send({ t: 'open', kind: 'table' }); }
      if (b === ID.chest || b === ID.furnace) { const kind = b === ID.chest ? 'chest' : 'furnace'; const box = await this.container(key, kind); c.open = { kind, key }; c.send({ t: 'open', kind }); return c.send({ t: 'box', kind, slots: box.slots, prog: 0, burn: 0 }); }
      if (b === ID.clutch || b === ID.clutch_off) return this.setBlock(c, m.x, m.y, m.z, b === ID.clutch ? ID.clutch_off : ID.clutch, undefined, true);
      const mr = this.mach && this.mach.get(key); if (mr) return this.machineUse(c, mr);
      if (b === ID.bed) { p.respawn = { dim: p.dim, pos: [m.x + 0.5, m.y + 1, m.z + 0.5] }; return c.send({ t: 'toast', key: 'bedSet' }); }
      if (b === ID.da_dan_duong) return this.touchStone(c, m.x, m.y, m.z);
      if (b === ID.barometer) return c.send({ t: 'forecast', at: [m.x, m.z], list: forecast(this.world.seed, m.x, m.z, this.days()) });
      if (held && ITEMS[held.id].tool && ITEMS[held.id].tool.type === 'hoe' && (b === ID.grass || b === ID.dirt) && !(await this.blockAt(p.dim, m.x, m.y + 1, m.z))) {
        await this.setBlock(c, m.x, m.y, m.z, ID.farmland, undefined, true); this.wear(c, p.sel | 0); return;
      }
      if (held && held.id === ITEM.rice_grain && b === ID.farmland && !(await this.blockAt(p.dim, m.x, m.y + 1, m.z))) {
        await this.setBlock(c, m.x, m.y + 1, m.z, ID.rice_0, undefined, true); this.take(c, p.sel | 0, 1); this.plant(p.dim, m.x, m.y + 1, m.z); return;
      }
    }
    if (held && ITEMS[held.id].food && p.hunger < MAX_HUNGER) { p.hunger = Math.min(MAX_HUNGER, p.hunger + ITEMS[held.id].food); this.take(c, p.sel | 0, 1); this.sendStat(c); c.send({ t: 'ate', id: held.id }); }
  };
  // Bản Vẽ (CONTENT §5, kỷ 4): RMB a first corner, RMB the second → the box (≤ 16 × 16 × 16) is recorded into the
  // item; RMB with a recorded blueprint pastes it with its low corner on top of the clicked block, facing as recorded.
  // Survival pays every block from the bag (all or nothing); creative pastes free. Air is never pasted over blocks.
  P.useBlueprint = async function (c, bp, m) {
    const p = c.player, d = bp.d || (bp.d = {});
    if (!d.blocks) {
      if (!d.a) { d.a = [m.x, m.y, m.z]; this.sendInv(c); return c.send({ t: 'toast', key: 'bpCorner' }); }
      const [x0, x1] = [Math.min(d.a[0], m.x), Math.max(d.a[0], m.x)], [y0, y1] = [Math.min(d.a[1], m.y), Math.max(d.a[1], m.y)], [z0, z1] = [Math.min(d.a[2], m.z), Math.max(d.a[2], m.z)];
      if (x1 - x0 >= BP_MAX || y1 - y0 >= BP_MAX || z1 - z0 >= BP_MAX) { delete d.a; this.sendInv(c); return c.send({ t: 'toast', key: 'bpTooBig' }); }
      const list = []; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const v = await this.blockAt(p.dim, x, y, z); if (v > 0 && v !== ID.water && v !== ID.lava && v !== ID.bedrock) list.push(x - x0, y - y0, z - z0, v); }
      delete d.a; d.blocks = list; d.size = [x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1]; this.sendInv(c); return c.send({ t: 'toast', key: 'bpSaved', n: list.length / 4 });
    }
    // only the cells that are really built cost something: a solid block already standing there is kept and not paid for
    const L = d.blocks, todo = [];
    for (let i = 0; i < L.length; i += 4) { const cur = await this.blockAt(p.dim, m.x + L[i], m.y + 1 + L[i + 1], m.z + L[i + 2]); if (!(cur && SOLID[cur])) todo.push(i); }
    const need = blueprintNeed(L, todo);
    if (this.mode() !== 'creative') {
      for (const [b, n] of need) if (countItem(p.inv, id => id === b) < n) return c.send({ t: 'toast', key: 'bpMissing', item: b, n });
      for (const [b, n] of need) removeItem(p.inv, id => id === b, n);
      this.sendInv(c);
    }
    let placed = 0;
    for (const i of todo) { await this.setBlock(c, m.x + L[i], m.y + 1 + L[i + 1], m.z + L[i + 2], L[i + 3], undefined, true); placed++; }
    c.send({ t: 'toast', key: 'bpPasted', n: placed });
  };
  // Q throws the held item (one, or the stack with Ctrl) a little ahead; anyone may pick it up (owner '*')
  P.onToss = function (c, m) {
    const p = c.player; if (!p || p.dead) return; const i = p.sel | 0, s = p.inv.slots[i]; if (!s) return;
    const n = m.all ? s.n : 1, st = { id: s.id, n, d: s.d }; s.n -= n; if (s.n <= 0) p.inv.slots[i] = null; this.sendInv(c);
    const f = [Math.cos(p.yaw || 0), Math.sin(p.yaw || 0)];
    this.spawnDrop('*', p.dim, [p.pos[0] - f[1] * 1.2, p.pos[1] + 1.2, p.pos[2] + f[0] * 1.2], st);
  };
  // F swaps the held item with the off hand
  P.onSwapHand = function (c) {
    const p = c.player; if (!p || p.dead) return; const i = p.sel | 0, held = p.inv.slots[i], off = p.inv.equip.off;
    if (held && !slotAccepts('off', held)) return c.send({ t: 'toast', key: 'noOffhand' });
    p.inv.slots[i] = off || null; p.inv.equip.off = held || null; this.sendInv(c);
  };
  P.take = function (c, i, n) { const s = c.player.inv.slots[i]; if (!s) return; s.n -= n; if (s.n <= 0) c.player.inv.slots[i] = null; this.sendInv(c); };
  P.wear = function (c, i) {
    const s = c.player.inv.slots[i]; if (!s || !s.d || s.d.dur === undefined) return;
    if (--s.d.dur <= 0) { c.player.inv.slots[i] = null; c.send({ t: 'toast', key: 'toolBroke', item: s.id }); }
    this.sendInv(c);
  };

  // survival: dig gives drops by tool; place consumes the held block (creative worlds skip both)
  P.digRules = function (c, b) {
    const p = c.player; if (this.mode() === 'creative' || !p) return [];
    const held = p.inv.slots[p.sel | 0], dt = digTime(b, held && held.id);
    if (dt.time === Infinity) return null;
    if (held && ITEMS[held.id].tool) this.wear(c, p.sel | 0);
    p.hunger = Math.max(0, p.hunger - 0.15);
    return dt.drops ? dropsOf(b, Math.random) : [];
  };
  P.placeRules = function (c, id) {
    const p = c.player; if (this.mode() === 'creative') return true;
    const s = p.inv.slots[p.sel | 0], want = BASE[id];   // a rotated twin is placed from its base item
    if (!s || s.id !== want) return false;
    this.take(c, p.sel | 0, 1); return true;
  };
  P.giveOrDrop = function (c, list) {
    const p = c.player; for (const [id, n] of list) { const left = addItem(p.inv, id, n); if (left) this.spawnDrop(c.key, p.dim, [p.pos[0], p.pos[1] + 1, p.pos[2]], { id, n: left }, 0); }
    if (list.length) { this.sendInv(c); c.send({ t: 'got', list }); }
  };

  // --- ground drops (personal loot) ----------------------------------------------------------------------------------
  P.spawnDrop = function (owner, dim, pos, stack, rarity = stack.d && stack.d.r ? stack.d.r : 0) {
    const d = { id: dropSeq++, owner, dim, pos: pos.map(v => +v.toFixed(2)), stack, r: rarity, born: Date.now() };
    this.drops.set(d.id, d);
    for (const c of this.conns.values()) if (c.key === owner || (owner === '*' && c.player && c.player.dim === dim)) c.send({ t: 'drop', drop: d });
    return d;
  };
  P.onPickup = function (c, m) {
    const d = this.drops.get(m.id), p = c.player; if (!d || (d.owner !== c.key && d.owner !== '*') || !p) return;
    if (Math.hypot(d.pos[0] - p.pos[0], d.pos[1] - (p.pos[1] + 0.9), d.pos[2] - p.pos[2]) > (d.stack.id === 'xu' ? 3.6 : 2.6)) return;   // coins: 3-block magnet
    if (d.stack.id === 'xu') { p.wallet.xu = Math.min(9999999, p.wallet.xu + d.stack.n); this.drops.delete(d.id); c.send({ t: 'undrop', id: d.id, picked: true, r: 0 }); c.send({ t: 'wallet', wallet: p.wallet, gain: d.stack.n }); return; }   // coins go to the wallet
    const left = addItem(p.inv, d.stack.id, d.stack.n, d.stack.d);
    if (left) { d.stack.n = left; return; }
    this.drops.delete(d.id); c.send({ t: 'undrop', id: d.id, picked: true, r: d.r }); this.sendInv(c);
    if (d.owner === '*') for (const o of this.conns.values()) if (o !== c) o.send({ t: 'undrop', id: d.id });
  };
  P.tickDrops = function () {
    const now = Date.now();
    for (const d of this.drops.values()) if (now - d.born > DROP_TTL[d.r] * 1000) { this.drops.delete(d.id); for (const c of this.conns.values()) if (c.key === d.owner) c.send({ t: 'undrop', id: d.id }); }
  };

  // --- survival tick (1 Hz) ------------------------------------------------------------------------------------------
  P.tickSurvival = function () {
    if (this.mode() === 'creative') return;
    for (const c of this.conns.values()) {
      const p = c.player; if (!p || p.dead) continue;
      const maxHp = MAX_HP + ((p.stats && p.stats.hp) || 0);
      p.hunger = Math.max(0, p.hunger - (c.sprinting ? 0.25 : 0.07));
      if (p.hunger > 80 && p.hp < maxHp) p.hp = Math.min(maxHp, p.hp + 1 + ((p.stats && p.stats.regen) || 0));
      if (p.hunger <= 0) this.hurt(c, 1, 'starve');
      if (c.underwater) { p.air = Math.max(0, p.air - 1); if (p.air === 0) this.hurt(c, 4, 'drown'); } else p.air = Math.min(15, p.air + 3);
      p.debuffs = p.debuffs.filter(d => d.until > Date.now());
      this.sendStat(c);
    }
  };
  P.hurt = function (c, dmg, cause, from) {
    const p = c.player; if (!p || p.dead || this.mode() === 'creative') return 0;
    if (c.away && Date.now() - c.away < AWAY_MAX_MS) return 0;   // a co-op guest whose link went quiet: the body is safe until they are back or dropped
    const def = (p.stats && p.stats.def) || 0, real = cause === 'mob' ? Math.max(1, dmg * (20 / (20 + def))) : dmg;
    p.hp -= real; c.lastHurt = Date.now();
    c.send({ t: 'hurt', dmg: real, cause, from });
    if (p.hp <= 0) this.die(c, cause);
    this.sendStat(c);
    return real;
  };
  P.onFall = function (c, m) { const v = +m.v || 0; if (v > 13) this.hurt(c, Math.round((v - 13) * 4), 'fall'); };
  // death keeps every item (Addendum 6); a mild penalty: -5 % durability on worn gear and "Choáng Hồn" for 60 s (A-18)
  P.die = function (c, cause) {
    const p = c.player; p.dead = true; p.hp = 0; p.deathPos = { dim: p.dim, pos: p.pos.slice() };
    for (const s of Object.values(p.inv.equip)) if (s && s.d && s.d.dur !== undefined) s.d.dur = Math.max(1, Math.floor(s.d.dur * 0.95));
    c.send({ t: 'died', cause, deathPos: p.deathPos });
    this.log('info', `${c.name} died (${cause})`);
  };
  P.onRespawn = function (c) {
    const p = c.player; if (!p || !p.dead) return;
    const r = p.respawn || this.spawnPoint();
    p.dead = false; p.hp = MAX_HP; p.hunger = Math.max(p.hunger, 60); p.air = 15; p.dim = r.dim; p.pos = r.pos.slice();
    p.debuffs = [{ key: 'choang_hon', until: Date.now() + 60000, atk: -0.15, speed: -0.1 }];
    c.send({ t: 'respawned', pos: p.pos, dim: p.dim }); this.sendStat(c); this.sendInv(c);
  };
}

// helper: like addItem but into an arbitrary slot array wrapper
function addItemTo(tmp, s) { return addItem(tmp, s.id, s.n, s.d); }

// crops (rice): each planted cell grows one stage per ~half a game day, faster in rain (Addendum 12)
export function installCrops(Server) {
  const P = Server.prototype;
  P.crops = async function () { if (!this._crops) this._crops = (await this.store.get('world_state', `${this.worldId}/crops`)) || { v: 1, list: [] }; return this._crops; };
  P.plant = async function (dim, x, y, z) { const C = await this.crops(); C.list.push({ dim, x, y, z, stage: 0, at: this.days() }); this.cropsDirty = true; };
  P.tickCrops = async function () {
    const C = await this.crops(), now = this.days(); let changed = false;
    for (let i = C.list.length - 1; i >= 0; i--) {
      const k = C.list[i], b = await this.blockAt(k.dim, k.x, k.y, k.z);
      if (b !== ID['rice_' + k.stage]) { C.list.splice(i, 1); changed = true; continue; }   // harvested or trampled
      const wet = weatherAt(this.world.seed, k.x, k.z, now).rain > 0.25 ? 1.5 : 1;
      if ((now - k.at) * wet >= 0.5) { k.stage++; k.at = now; changed = true; await this.setBlock({ player: { dim: k.dim, pos: [k.x, k.y, k.z] }, id: -1, send() {} }, k.x, k.y, k.z, ID['rice_' + k.stage], undefined, true); if (k.stage >= 3) C.list.splice(i, 1); }
    }
    if (changed || this.cropsDirty) { this.cropsDirty = false; await this.store.put('world_state', `${this.worldId}/crops`, C); }
  };
}

// placeholders filled by later M2 modules (Đá Dẫn Đường, crops); kept here so play.js runs on its own in tests
export function installPlayDefaults(Server) {
  const P = Server.prototype;
  P.touchStone ??= function () {};
  P.plant ??= function () {};
}
