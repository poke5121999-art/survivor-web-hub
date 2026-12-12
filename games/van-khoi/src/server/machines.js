// M4 automation on the server (GDD §3.2, CONTENT §5, TDD §machines): kinetic networks (sources, shafts, cogs,
// gearboxes, clutches) with speed and stress, belts that carry items, arms that move items, and the processing
// machines (crusher, press, mixer, smelter), funnels, splitters and the depot.
//
// Every machine block has a record in `this.mach` (key "dim/x,y,z"). Records are linked to their neighbours when the
// layout changes (async: it reads blocks and loads containers), so the tick itself is synchronous and allocation-light:
// networks first (speed, stress), then belts (downstream first), arms, machines. 10 steps per second.
import { BLOCKS, ID, BASE } from '../shared/blocks.js?v=20261212g';
import { ITEM, FUEL, SMELT } from '../shared/data/items.js?v=20261212g';
import { maxStack } from '../shared/inventory.js?v=20261212g';
import { SOURCES, COST, PROCESS, SMELTER_FUEL_S, BELT, ARM, DEPOT_SLOTS, OIL_WELL } from '../shared/data/machines.js?v=20261212g';

const DIR = { n: [0, 0, -1], e: [1, 0, 0], s: [0, 0, 1], w: [-1, 0, 0] };
const LEFT = { n: 'w', w: 's', s: 'e', e: 'n' }, RIGHT = { n: 'e', e: 's', s: 'w', w: 'n' };
const AXV = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const SPACING = 1 / BELT.perTile;

// what a block id is, for the machine layer: { type, dir?, axis? } or null
export const MACHINE = BLOCKS.map((b, i) => {
  if (!b) return null;
  const n = b.id;
  let m = n.match(/^(belt|arm|crusher|press|mixer|smelter|washer|funnel|splitter|steam_engine|combustion_engine)_([nesw])$/);
  if (m) return { type: m[1], dir: m[2] };
  m = n.match(/^(shaft|cog_small|cog_large|waterwheel|windmill)_([xyz])$/);
  if (m) return { type: m[1], axis: m[2] };
  if (n === 'gearbox' || n === 'clutch' || n === 'boiler' || n === 'depot' || n === 'oil_well' || n === 'refinery') return { type: n };
  return null;
});
const KINETIC = new Set(['shaft', 'cog_small', 'cog_large', 'gearbox', 'clutch', 'waterwheel', 'windmill', 'steam_engine', 'combustion_engine', 'belt', 'arm', 'crusher', 'press', 'mixer', 'washer', 'oil_well', 'funnel', 'splitter']);
// the client also draws smoke/glow for these: sent as rpm 1 while working (smelter/refinery status 'ok', boiler burning)
const FLAGGED = new Set(['smelter', 'refinery', 'boiler']);
// processors whose moving parts (wheels, hammer, whisk, paddle, pump beam) turn only while they actually work
const WORKS_WHEN_OK = new Set(['crusher', 'press', 'mixer', 'washer', 'oil_well']);
const SOURCE = new Set(['waterwheel', 'windmill', 'steam_engine', 'combustion_engine']);
const PROCESSOR = new Set(['crusher', 'press', 'mixer', 'smelter', 'washer', 'refinery', 'oil_well']);
const HEATED = new Set(['smelter', 'refinery']);
const BELTLIKE = new Set(['belt', 'funnel', 'splitter']);
const key = (dim, x, y, z) => `${dim}/${x},${y},${z}`;
const along = (v, a) => (a ? Math.abs(v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) === 1 : false);

export function installMachines(P) {
  // ---- layout ----------------------------------------------------------------------------------------------------
  P.machinesInit = async function () {
    this.mach = new Map(); this.nets = []; this.machDirty = false; this.layoutDirty = true; this.machStats = { tickMs: 0 };
    const rec = await this.store.get('world_state', `${this.worldId}/machines`);
    for (const r of (rec && rec.list) || []) this.mach.set(r.k, r);
    if (this.mach.size) await this.relink();
  };
  // called by setBlock after every change
  P.machineSet = async function (dim, x, y, z, v, cur, drops) {
    const k = key(dim, x, y, z), old = this.mach.get(k), info = MACHINE[v];
    if (old && (!info || old.id !== v)) {
      if (drops) for (const s of this.machineContents(old)) drops.push([s.id, s.n, s.d]);
      if (old.type === 'depot') { const b = this.boxes.get(k); if (b && drops) for (const s of b.slots) if (s) drops.push([s.id, s.n, s.d]); this.boxes.delete(k); await this.store.del('containers', `${this.worldId}/${k}`); }
      this.mach.delete(k);
    }
    if (info && (!old || old.id !== v)) {
      const r = { k, dim, x, y, z, id: v, type: info.type, dir: info.dir || null, axis: info.axis || null, rpm: 0, status: 'no power' };
      if (BELTLIKE.has(info.type)) r.items = [];
      if (PROCESSOR.has(info.type)) { r.inp = []; r.out = []; r.prog = 0; r.burn = 0; }
      if (info.type === 'boiler' || info.type === 'combustion_engine') { r.fuel = 0; r.burn = 0; }
      if (info.type === 'arm' || info.type === 'funnel') { r.filter = 0; r.t = 0; }
      if (info.type === 'splitter') r.flip = 0;
      if (info.type === 'depot') await this.container(k, 'depot');
      this.mach.set(k, r);
    }
    if (old || info || this.nearMachine(dim, x, y, z)) { this.layoutDirty = true; this.machDirty = true; }
  };
  P.nearMachine = function (dim, x, y, z) { for (const [dx, dy, dz] of FACES) if (this.mach.has(key(dim, x + dx, y + dy, z + dz))) return true; return false; };
  P.machineContents = function (r) {
    const out = [];
    for (const it of r.items || []) out.push({ id: it.id, n: 1 });
    for (const s of (r.inp || []).concat(r.out || [])) if (s) out.push(s);
    if (r.fuel) out.push({ id: r.type === 'combustion_engine' ? ITEM.fuel_oil : ITEM.coal, n: r.fuel });
    return out;
  };

  // link every record to its neighbours and build kinetic networks (async: reads blocks, loads containers)
  P.relink = async function () {
    this.layoutDirty = false;
    const M = this.mach;
    const at = (r, d) => M.get(key(r.dim, r.x + d[0], r.y + d[1], r.z + d[2]));
    for (const r of M.values()) {
      r.links = [];
      const D = r.dir ? DIR[r.dir] : null;
      if (D) {
        const fx = r.x + D[0], fy = r.y + D[1], fz = r.z + D[2], bx = r.x - D[0], by = r.y - D[1], bz = r.z - D[2];
        r.front = await this.endpoint(r.dim, fx, fy, fz); r.back = await this.endpoint(r.dim, bx, by, bz);
        if (r.type === 'funnel' || r.type === 'splitter') { const L = DIR[LEFT[r.dir]], R = DIR[RIGHT[r.dir]]; r.left = await this.endpoint(r.dim, r.x + L[0], r.y, r.z + L[2]); r.right = await this.endpoint(r.dim, r.x + R[0], r.y, r.z + R[2]); }
      }
      if (r.type === 'waterwheel') { let w = false; for (const [dx, dy, dz] of FACES) if (!along([dx, dy, dz], AXV[r.axis]) && (await this.blockAt(r.dim, r.x + dx, r.y + dy, r.z + dz)) === ID.water) w = true; r.water = w; }
      if (r.type === 'windmill') { let n = 0; const a = AXV[r.axis]; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { if (!u && !v) continue; const p = a[0] ? [0, u, v] : a[1] ? [u, 0, v] : [u, v, 0]; if ((await this.blockAt(r.dim, r.x + p[0], r.y + p[1], r.z + p[2])) === ID.sail) n++; } r.sails = n; }
      if (r.type === 'steam_engine') { const bs = []; let q = [r], seen = new Set([r.k]); while (q.length && bs.length < SOURCES.steam_engine.maxLevel) { const c = q.shift(); for (const d of FACES) { const o = at(c, d); if (o && o.type === 'boiler' && !seen.has(o.k)) { seen.add(o.k); bs.push(o); q.push(o); } } } r.boilers = bs.map(b => b.k); }
      if (r.type === 'washer' || r.type === 'oil_well') { let w = false, g = false; for (const [dx, dy, dz] of FACES) { const v = await this.blockAt(r.dim, r.x + dx, r.y + dy, r.z + dz); if (v === ID.water) w = true; } for (let d = 1; d <= 3; d++) { const v = await this.blockAt(r.dim, r.x, r.y - d, r.z); if (OIL_WELL.ground.some(k => ID[k] === v)) g = true; } r.water = w; r.oil = g; }
      if (r.type === 'boiler') { let w = false; for (const [dx, dy, dz] of FACES) if ((await this.blockAt(r.dim, r.x + dx, r.y + dy, r.z + dz)) === ID.water) w = true; r.water = w; }
    }
    // kinetic graph: an edge exists when both sides offer the shared face; ratio is the speed factor across the edge
    const offers = (r, d) => {
      switch (r.type) {
        case 'shaft': case 'waterwheel': case 'windmill': return along(d, AXV[r.axis]);
        case 'cog_small': case 'cog_large': return along(d, AXV[r.axis]) ? 1 : 'mesh';
        case 'gearbox': case 'clutch': return true;
        case 'steam_engine': case 'combustion_engine': { const D = DIR[r.dir]; return d[0] === D[0] && d[1] === D[1] && d[2] === D[2]; }
        case 'belt': case 'funnel': case 'splitter': { const D = DIR[r.dir]; return !(d[0] === D[0] && d[1] === 0 && d[2] === D[2]); }   // driven from any face but the one it delivers to
        default: return KINETIC.has(r.type);   // machines take power on any face
      }
    };
    const edgeRatio = (a, b, d) => {
      const oa = offers(a, d), ob = offers(b, [-d[0], -d[1], -d[2]]);
      if ((a.type === 'cog_small' || a.type === 'cog_large') && (b.type === 'cog_small' || b.type === 'cog_large') && oa === 'mesh' && ob === 'mesh' && a.axis === b.axis) {
        if (a.type === b.type) return a.type === 'cog_small' ? -1 : 0;   // two large cogs side by side would overlap
        return a.type === 'cog_small' ? -0.5 : -2;
      }
      if (BELTLIKE.has(a.type) && BELTLIKE.has(b.type)) return 1;     // a belt line is one shaft
      if (oa === 'mesh' || ob === 'mesh') return 0;
      return oa && ob ? 1 : 0;
    };
    const nets = []; const seen = new Set();
    for (const r of M.values()) {
      if (!KINETIC.has(r.type) || seen.has(r.k)) continue;
      const net = { nodes: [], sources: [], rpm: 0, used: 0, cap: 0, status: 'ok' }; nets.push(net);
      const q = [r]; r.ratio = 1; seen.add(r.k);
      while (q.length) {
        const c = q.pop(); net.nodes.push(c); c.net = net; if (SOURCE.has(c.type)) net.sources.push(c);
        for (const d of FACES) {
          const o = at(c, d); if (!o || !KINETIC.has(o.type)) continue;
          const k = edgeRatio(c, o, d); if (!k) continue;
          c.links.push(o);
          if (seen.has(o.k)) { if (Math.abs(o.ratio - c.ratio * k) > 1e-6) net.status = 'jammed'; continue; }
          seen.add(o.k); o.ratio = c.ratio * k; q.push(o);
        }
      }
    }
    // belt order: downstream first, so an item can move into the tile its neighbour just freed
    const belts = [...M.values()].filter(r => BELTLIKE.has(r.type));
    const next = new Map(); for (const b of belts) { const D = DIR[b.dir], f = M.get(key(b.dim, b.x + D[0], b.y, b.z + D[2])); if (f && BELTLIKE.has(f.type)) next.set(b, f); }
    const order = [], done = new Set();
    const visit = b => { if (done.has(b)) return; done.add(b); const f = next.get(b); if (f) visit(f); order.push(b); };
    for (const b of belts) visit(b);
    this.nets = nets; this.beltOrder = order;
    this.arms = [...M.values()].filter(r => r.type === 'arm');
    this.procs = [...M.values()].filter(r => PROCESSOR.has(r.type));
    this.fuelers = [...M.values()].filter(r => r.type === 'boiler' || r.type === 'combustion_engine');
    this.machKin = true;   // clients need the new speeds
  };
  // what sits at a cell, as something items can go into / come out of
  P.endpoint = async function (dim, x, y, z) {
    const k = key(dim, x, y, z), r = this.mach.get(k); if (r) return { m: r.k };
    const b = await this.blockAt(dim, x, y, z);
    if (b === ID.chest) { await this.container(k, 'chest'); return { box: k, kind: 'chest' }; }
    if (b === ID.furnace) { await this.container(k, 'furnace'); return { box: k, kind: 'furnace' }; }
    return null;
  };

  // ---- item transfer helpers (sync) -----------------------------------------------------------------------------
  // can `ep` take item id? if so take it (one item). Returns true when taken.
  P.give = function (ep, id, d, fromDir) {
    if (!ep) return false;
    if (ep.box) {
      const b = this.boxes.get(ep.box); if (!b) return false;
      if (ep.kind === 'furnace') {
        const slot = FUEL[id] && !SMELT.find(s => s.in === id) ? 1 : 0, s = b.slots[slot];
        if (s && (s.id !== id || s.n >= maxStack(id))) return false;
        if (s) s.n++; else b.slots[slot] = { id, n: 1 };
        this.furnaces.add(ep.box); this.boxDirty.add(ep.box); return true;
      }
      return this.putSlots(b.slots, id, d) && (this.boxDirty.add(ep.box), true);
    }
    const r = this.mach.get(ep.m); if (!r) return false;
    if (BELTLIKE.has(r.type)) { const it = r.items; if (it.length && it[it.length - 1].t < SPACING) return false; if (it.length >= BELT.perTile) return false; it.push({ id, t: 0 }); this.machDirty = true; return true; }
    if (PROCESSOR.has(r.type)) {
      if (HEATED.has(r.type) && (id === ITEM.coal || FUEL[id] && !PROCESS.some(p => p.machine === 'smelter' && p.in.some(([i]) => i === id)))) { if (r.burnStock >= 64) return false; r.burnStock = (r.burnStock || 0) + 1; return true; }
      if (!PROCESS.some(p => p.machine === r.type && p.in.some(([i]) => i === id))) return false;
      let s = r.inp.find(q => q.id === id); if (s && s.n >= 64) return false; if (!s) { if (r.inp.length >= 3) return false; r.inp.push(s = { id, n: 0 }); }
      s.n++; this.machDirty = true; return true;
    }
    if (r.type === 'boiler') { if (!FUEL[id] || r.fuel >= 64) return false; r.fuel++; return true; }
    if (r.type === 'combustion_engine') { if (id !== ITEM.fuel_oil || r.fuel >= 64) return false; r.fuel++; return true; }
    if (r.type === 'depot') { const b = this.boxes.get(r.k); return b ? this.putSlots(b.slots, id, d) && (this.boxDirty.add(r.k), true) : false; }
    return false;
  };
  P.putSlots = function (slots, id, d) {
    if (!d) for (const s of slots) if (s && s.id === id && !s.d && s.n < maxStack(id)) { s.n++; return true; }
    const i = slots.indexOf(null); if (i < 0) return false; slots[i] = d ? { id, n: 1, d } : { id, n: 1 }; return true;
  };
  // take one item (matching filter) from `ep`; returns {id, d} or null
  P.takeFrom = function (ep, filter) {
    if (!ep) return null;
    const ok = id => !filter || id === filter;
    if (ep.box) {
      const b = this.boxes.get(ep.box); if (!b) return null;
      const range = ep.kind === 'furnace' ? [2] : b.slots.map((_, i) => i);
      for (const i of range) { const s = b.slots[i]; if (s && ok(s.id)) { const out = { id: s.id, d: s.d }; if (--s.n <= 0) b.slots[i] = null; this.boxDirty.add(ep.box); return out; } }
      return null;
    }
    const r = this.mach.get(ep.m); if (!r) return null;
    if (BELTLIKE.has(r.type)) { const it = r.items; for (let i = 0; i < it.length; i++) if (it[i].t > 0.5 && ok(it[i].id)) { const x = it.splice(i, 1)[0]; return { id: x.id }; } return null; }
    if (PROCESSOR.has(r.type)) { for (let i = 0; i < r.out.length; i++) { const s = r.out[i]; if (ok(s.id)) { if (--s.n <= 0) r.out.splice(i, 1); return { id: s.id }; } } return null; }
    if (r.type === 'depot') { const b = this.boxes.get(r.k); if (!b) return null; for (let i = 0; i < b.slots.length; i++) { const s = b.slots[i]; if (s && ok(s.id)) { const o = { id: s.id, d: s.d }; if (--s.n <= 0) b.slots[i] = null; this.boxDirty.add(r.k); return o; } } }
    return null;
  };

  // ---- the tick ------------------------------------------------------------------------------------------------
  P.tickMachines = function (dt) {
    if (!this.mach || !this.mach.size) return;
    if (this.layoutDirty) { if (!this.relinking) { this.relinking = true; this.relink().finally(() => { this.relinking = false; }); } return; }
    const t0 = performance.now();
    // 1. fuel for boilers and engines
    for (const r of this.fuelers) { if (r.burn > 0) r.burn -= dt; else if (r.fuel > 0) { r.fuel--; r.burn = r.type === 'boiler' ? SOURCES.steam_engine.burn : SOURCES.combustion_engine.burn; this.machDirty = true; } }
    // 2. networks: base speed from the sources, stress
    for (const net of this.nets) {
      let rpm = 0, cap = 0, why = net.status === 'jammed' ? 'jammed' : null;
      for (const s of net.sources) {
        let sr = 0, sc = 0;
        if (s.type === 'waterwheel') { if (s.water) { sr = SOURCES.waterwheel.rpm; sc = SOURCES.waterwheel.cap; } else s.status = 'no water'; }
        else if (s.type === 'windmill') { if (s.sails) { sr = SOURCES.windmill.rpm; sc = SOURCES.windmill.capPerSail * Math.min(SOURCES.windmill.maxSails, s.sails); } else s.status = 'no sails'; }
        else if (s.type === 'steam_engine') { const bs = s.boilers.map(k => this.mach.get(k)).filter(Boolean), wet = bs.some(b => b.water), lv = wet ? bs.filter(b => b.burn > 0).length : 0; /* one wet boiler waters the joined tank */ if (lv) { sr = SOURCES.steam_engine.rpmPerLevel * lv; sc = SOURCES.steam_engine.capPerLevel * lv; } else s.status = 'no fuel'; }
        else if (s.type === 'combustion_engine') { if (s.burn > 0) { sr = SOURCES.combustion_engine.rpm; sc = SOURCES.combustion_engine.cap; } else s.status = 'no fuel'; }
        if (!sr) continue;
        const base = sr / s.ratio;                                     // the speed this source drives at ratio 1
        if (rpm && Math.abs(Math.abs(base) - Math.abs(rpm)) > 1e-6) why = 'jammed'; else rpm = base;
        cap += sc;
      }
      let used = 0; for (const n of net.nodes) used += (COST[n.type] || 0) * Math.abs(rpm * n.ratio);
      if (!why && used > cap) why = 'overload';
      net.rpm = why ? 0 : rpm; net.used = used; net.cap = cap; net.why = why || (rpm ? null : 'no power');
      for (const n of net.nodes) { const v = net.rpm * n.ratio; if (n.rpm !== v) { n.rpm = v; this.machKin = true; } if (!SOURCE.has(n.type) || net.rpm) n.status = net.why || 'ok'; }
    }
    // 3. belts, downstream first
    for (const b of this.beltOrder) {
      const it = b.items; if (!it.length) continue;
      const v = Math.abs(b.rpm) * BELT.tilesPerSecPerRpm * dt; if (!v) continue;
      for (let i = 0; i < it.length; i++) {
        const lim = i === 0 ? 1 : it[i - 1].t - SPACING;
        if (b.type === 'funnel' && b.filter && it[i].id === b.filter && it[i].t < 0.5 && it[i].t + v >= 0.5 && this.give(b.left, it[i].id)) { it.splice(i, 1); i--; continue; }
        it[i].t = Math.min(lim, it[i].t + v);
      }
      if (it[0].t >= 1) {
        let out = b.front;
        if (b.type === 'splitter') { const side = b.flip ? b.right : b.left; out = side || b.front; }
        if (this.give(out, it[0].id) || (b.type === 'splitter' && this.give(b.flip ? b.left : b.right, it[0].id))) { it.shift(); if (b.type === 'splitter') b.flip ^= 1; this.machDirty = true; }
      }
    }
    // 4. arms: back → front, one item per swing
    for (const a of this.arms) {
      if (!a.rpm) continue;
      a.t += dt * Math.abs(a.rpm) / 16;
      if (a.t < ARM.swingS) continue;
      const got = this.takeFrom(a.back, a.filter);
      if (got) { if (this.give(a.front, got.id, got.d)) { a.t = 0; a.moved = (a.moved || 0) + 1; a.status = 'ok'; } else { this.give(a.back, got.id, got.d); a.status = 'output full'; } }
      else a.status = 'no input';
    }
    // 5. processing machines
    for (const r of this.procs) {
      const heat = HEATED.has(r.type);
      if (r.type === 'oil_well') {   // pumps crude oil while driven, standing on the red desert
        if (!r.rpm) { r.status = 'no power'; continue; } if (!r.oil) { r.status = 'no oil'; continue; }
        if (r.out.reduce((s, q) => s + q.n, 0) >= 64) { r.status = 'output full'; continue; }
        r.prog += dt * Math.abs(r.rpm) / 16; r.status = 'ok';
        if (r.prog >= OIL_WELL.everyS) { r.prog -= OIL_WELL.everyS; const s = r.out[0]; if (s) s.n++; else r.out.push({ id: ITEM.crude_oil, n: 1 }); r.made = (r.made || 0) + 1; this.machDirty = true; }
        if (r.front) this.pushOut(r); continue;
      }
      if (r.type === 'washer' && !r.water) { r.status = 'no water'; continue; }
      if (!heat && !r.rpm) { r.prog = 0; continue; }
      if (r.out.length && r.out.reduce((s, q) => s + q.n, 0) >= 64) { r.status = 'output full'; this.pushOut(r); continue; }
      const rec = r.recipe && this.hasAll(r, r.recipe) ? r.recipe : (r.recipe = PROCESS.find(p => p.machine === r.type && this.hasAll(r, p)));
      if (!rec) { r.status = 'no input'; r.prog = 0; this.pushOut(r); continue; }
      if (heat) { if (r.burn <= 0) { if (r.burnStock > 0) { r.burnStock--; r.burn = SMELTER_FUEL_S; } else { r.status = 'no fuel'; this.pushOut(r); continue; } } r.burn -= dt; r.prog += dt; }
      else r.prog += dt * Math.abs(r.rpm) / 16;
      r.status = 'ok';
      if (r.prog >= rec.time) {
        r.prog -= rec.time;
        for (const [id, n] of rec.in) { const s = r.inp.find(q => q.id === id); s.n -= n; if (s.n <= 0) r.inp.splice(r.inp.indexOf(s), 1); }
        for (const [id, n] of rec.out) { const s = r.out.find(q => q.id === id); if (s) s.n += n; else r.out.push({ id, n }); }
        r.made = (r.made || 0) + 1; this.machDirty = true;
      }
      this.pushOut(r);
    }
    this.machStats.tickMs = performance.now() - t0;
  };
  P.hasAll = function (r, p) { for (const [id, n] of p.in) { const s = r.inp.find(q => q.id === id); if (!s || s.n < n) return false; } return true; };
  // a machine hands its products to whatever is in front (a belt, a container, another machine)
  P.pushOut = function (r) {
    if (!r.out.length || !r.front) return;
    const s = r.out[0];
    if (this.give(r.front, s.id)) { if (--s.n <= 0) r.out.shift(); }
  };

  // ---- players: info panel, filters, clutch ----------------------------------------------------------------------
  P.machineInfo = function (c, m) {
    const p = c.player; if (!p) return;
    const r = this.mach && this.mach.get(key(p.dim, m.x, m.y, m.z));
    if (!r) return c.send({ t: 'minfo', x: m.x, y: m.y, z: m.z, none: true });
    const net = r.net;
    c.send({ t: 'minfo', x: m.x, y: m.y, z: m.z, type: r.type, rpm: +(r.rpm || 0).toFixed(2), status: r.status, used: net ? Math.round(net.used) : 0, cap: net ? Math.round(net.cap) : 0,
      filter: r.filter || 0, inp: r.inp || null, out: r.out || null, items: r.items ? r.items.length : null, fuel: r.fuel ?? r.burnStock ?? null, prog: r.recipe ? +(r.prog / r.recipe.time).toFixed(2) : 0,
      sails: r.sails ?? null, water: r.water ?? null, boilers: r.boilers ? r.boilers.length : null });
  };
  // RMB on a machine: arms and funnels take the held item as their filter (empty hand clears); a clutch toggles;
  // a boiler / engine / smelter takes fuel from the hand; a processor hands its output to the player
  P.machineUse = async function (c, r) {
    const p = c.player, held = p.inv.slots[p.sel | 0];
    if (r.type === 'arm' || r.type === 'funnel') { r.filter = held ? held.id : 0; this.machDirty = true; return this.machineInfo(c, r); }
    if (r.type === 'clutch') return;   // handled by swapping blocks in onUse
    if ((r.type === 'boiler' || r.type === 'combustion_engine' || r.type === 'smelter' || PROCESSOR.has(r.type)) && held) {
      let n = 0; while (held.n > 0 && this.give({ m: r.k }, held.id)) { held.n--; n++; }
      if (held.n <= 0) p.inv.slots[p.sel | 0] = null; if (n) this.sendInv(c); return this.machineInfo(c, r);
    }
    if (PROCESSOR.has(r.type) && r.out.length) { const list = r.out.splice(0).map(s => [s.id, s.n]); this.giveOrDrop(c, list); }
    if (r.type === 'depot') { c.open = { kind: 'depot', key: r.k }; const b = await this.container(r.k, 'depot'); c.send({ t: 'open', kind: 'depot' }); c.send({ t: 'box', kind: 'depot', slots: b.slots }); this.sendInv(c); return; }
    this.machineInfo(c, r);
  };

  // ---- to clients: speeds of kinetic parts (on change) and belt items (4 Hz) ---------------------------------------
  P.sendMachines = function (force = false) {
    if (!this.mach || !this.mach.size) return;
    let kin = this.machKin || force; this.machKin = false;
    for (const r of this.mach.values()) {   // a working flag flipped: resend (cheap: one pass at 4 Hz)
      const w = FLAGGED.has(r.type) ? (r.type === 'boiler' ? (r.burn > 0 ? 1 : 0) : (r.status === 'ok' ? 1 : 0)) : WORKS_WHEN_OK.has(r.type) ? (r.status === 'ok' ? 1 : 0) : -1;
      if (w !== r.wk && w >= 0) { r.wk = w; kin = true; }
    }
    for (const c of this.conns.values()) {
      const p = c.player; if (!p) continue;
      const near = r => r.dim === p.dim && Math.abs(r.x - p.pos[0]) < 128 && Math.abs(r.z - p.pos[2]) < 128;   // moving parts drawn within 128 m
      if (kin || c.kinFor !== p.dim) {
        const list = []; for (const r of this.mach.values()) if (near(r)) { if (FLAGGED.has(r.type)) list.push(r.x, r.y, r.z, r.wk ? 1 : 0); else if (KINETIC.has(r.type)) list.push(r.x, r.y, r.z, WORKS_WHEN_OK.has(r.type) && !r.wk ? 0 : (r.rpm || 0)); }
        c.send({ t: 'kin', dim: p.dim, list: new Float32Array(list) }); c.kinFor = p.dim;
      }
      const items = []; for (const b of this.beltOrder || []) if (b.items.length && near(b)) for (const it of b.items) items.push(b.x, b.y, b.z, 'nesw'.indexOf(b.dir), it.t, it.id);
      if (items.length || c.hadItems) c.send({ t: 'beltItems', list: new Float32Array(items), v: 0 });
      c.hadItems = items.length > 0;
    }
  };
  P.saveMachines = async function () {
    if (!this.mach || !this.machDirty) return; this.machDirty = false;
    const list = []; for (const r of this.mach.values()) { const { links, net, front, back, left, right, recipe, wk, ...keep } = r; list.push(keep); }
    await this.store.put('world_state', `${this.worldId}/machines`, { v: 1, list });
  };
  P.depotSlots = DEPOT_SLOTS;
}
