// M6 trains on the server (CONTENT §6, WORLDS §5, TDD §21, GDD §3.2).
//
// Two kinds of track share one model (shared/rail.js): a path with a distance s along it.
//  · NPC lines (generator v7, railgen.js): a shuttle timetable. Far from every player a train is only trainAt(tt, k, t), a
//    pure function of world time; within 160 m of a player (or while someone rides it) it becomes a body that follows the
//    timetable (autopilot) and is sent to clients. Tickets from the Trưởng Ga: 2 + ceil(d / 100) xu (rep ≥ 30: −10 %),
//    no boarding in combat (8 s since the last hit), a ride ends at the ticket's station or at any stop the rider chooses;
//    a rider who quits mid-trip comes back at the next station (W-5.3). Rails, stations and trains are protected (A8-4).
//  · Player rails: rail blocks form paths (traced from the rail cells this module keeps, so nothing here needs a loaded
//    column). Bogeys under a contraption of blocks become a train (assemble); chests in it are its wagons; a Bảng Lịch
//    Trình schedule (go to station, wait full / empty / N s, loop) drives it; Cửa Bốc Dỡ loaders move items between their
//    chest and a train waiting at their station; Đèn Tín Hiệu keeps a second train out of an occupied section. Simulated
//    every tick wherever they are. Xe Goòng and Bè Tre are one-car vehicles a rider pushes.
//  · World option `trainPhysics` (G-14, S5.2-l, default off): trains derail when a curve is taken too fast, collide, and
//    feel the grade.
//   client -> server: board {id, car?} · alight · ticket {line, to} · vride {f, s} · train {op: assemble | disassemble |
//                     schedule | name, ...} · worldOpt {trainPhysics}
//   server -> client: trains {list} 10 Hz · tmodel {key, cars} · ride {id, car, seat} · alight {pos} · stationDialog {...}
import { ID, BLOCKS, SOLID, KIND, BASE } from '../shared/blocks.js?v=20261214b';
import { genFor } from '../shared/gen.js?v=20261214b';
import { OVERWORLD, chunkKey } from '../shared/dimensions.js?v=20261214b';
import { ITEM, ITEMS } from '../shared/data/items.js?v=20261214b';
import { addItem, countItem, removeItem } from '../shared/inventory.js?v=20261214b';
import { Path, timetable, consistStops, trainAt, carPoses, ticketPrice, traceRails, cellsToPoints, smoothPoints, railKind, railName, switchName, shipEta, shipFee, DIRS, OPP, RAIL_TOP, TRAIN } from '../shared/rail.js?v=20261214b';
import { NPC_CONSIST, NPC_CONSIST_3, MINECART, RAFT, AIRSHIP } from '../shared/data/trains.js?v=20261214b';
import { AIR } from '../shared/airgen.js?v=20261214b';
import { CW, CH, idx, SEA } from '../shared/worldgen.js?v=20261214b';
import { JOBS } from '../shared/data/npcs.js?v=20261214b';
import { mainDef, describeStep } from '../shared/data/quests.js?v=20261214b';
import { compass, masterName } from '../shared/data/stations.js?v=20261214b';

export const NEAR = 160, SEND_R = 220, COMBAT_MS = 8000, BOARD_R = 7;
export const NEAR_AIR = 420, SEND_R_AIR = 480;   // M7: an airship is seen from far over the trees; still one body per line
const P_VMAX = 20, P_ACC = 1.5, LAT_MAX = 3.5, DT_IO = 0.25;
const isRail = id => !!(BLOCKS[id] && railKind(BLOCKS[id].id));
const isSwitch = id => !!(BLOCKS[id] && /^rail_sw/.test(BLOCKS[id].id));
const isBogey = id => id === ID.bogey_x || id === ID.bogey_z;
const k3 = (x, y, z) => x + ',' + y + ',' + z;
const p3 = k => k.split(',').map(Number);
const SEAT_IDS = new Set(['train_controls', 'bench_x', 'bench_z', 'chair_s', 'chair_w', 'chair_n', 'chair_e', 'cushion', 'mine_cart'].map(n => ID[n]));

// the world position of a point (a, y, l) of a car whose pose is o (centre on the rail top, yaw of forward)
export function carPoint(o, a, y, l, out = [0, 0, 0]) {
  const fx = Math.cos(o.yaw), fz = Math.sin(o.yaw);
  out[0] = o.x + fx * a + fz * l; out[1] = o.y - RAIL_TOP + y + Math.sin(o.pitch || 0) * a; out[2] = o.z + fz * a - fx * l;
  return out;
}

export function installTrains(Server) {
  const P = Server.prototype;
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { return f.call(this, o, ...a); }; };

  // ---- setup ------------------------------------------------------------------------------------------------------
  wrap('openWorld', async function (o, id) { const w = await o.call(this, id); await this.trainsInit(); return w; });
  P.trainNow = function () { return this.trainClock !== undefined ? this.trainClock : (Date.now() - this.t0) / 1000 + (this.trainOffset || 0); };
  P.trainsInit = async function () {
    const gen = genFor(this.world.genVersion);
    this.lines = (gen.railLines ? gen.railLines(this.world.seed) : []).map(L => {
      const cars = (this.world.genVersion || 2) >= 8 ? NPC_CONSIST_3 : NPC_CONSIST;   // v8: 3 cars on the through line's long platforms; v7: engine + 1 coach
      const path = new Path(L.pts), stops = consistStops(L.stations.map(s => s.s), path.len, cars, L.plat ?? 13.5), tt = timetable(stops.map((h, i) => h ?? L.stations[i].s));
      return { id: L.id, name: L.name, path, tt, stations: L.stations, cars, len: L.len };
    });
    // M7: the air route (v8): the same NPC line machinery on a path through the air, one airship that turns on each field
    for (const L of gen.airLines ? gen.airLines(this.world.seed) : []) {
      const path = new Path(L.pts), tt = timetable([0, path.len], { vmax: AIR.vmax, acc: AIR.acc, dwell: AIR.dwell });
      this.lines.push({ id: L.id, name: L.name, path, tt, stations: L.stations, cars: [AIRSHIP], len: path.len, air: true });
    }
    this.npcBodies = new Map(); this.trains = new Map(); this.trainSeq = 1;
    const net = (await this.store.get('trains', `${this.worldId}/net`)) || {};
    this.railNet = { v: 1, cells: net.cells || {}, under: net.under || {}, stations: net.stations || [], loaders: net.loaders || [], signals: net.signals || [], parcels: net.parcels || [], parcelSeq: net.parcelSeq || 1 };
    this.railPathsDirty = true; this.rebuildRailPaths();
    for (const t of net.trains || []) { t.riders = new Map(); t.v = 0; this.trains.set(t.id, t); this.trainSeq = Math.max(this.trainSeq, (+String(t.id).replace(/\D/g, '') || 0) + 1); this.attachTrain(t); }
  };
  P.saveTrains = async function () {
    if (!this.railNet) return;
    const trains = [...this.trains.values()].map(({ riders, path, ...t }) => ({ ...t, v: 0 }));
    await this.store.put('trains', `${this.worldId}/net`, { ...this.railNet, trains });
  };
  wrap('save', async function (o, force) { const r = await o.call(this, force); if (this.railNet && (this.trainsDirty || force)) { this.trainsDirty = false; await this.saveTrains(); } return r; });
  wrap('tick', function (o) { o.call(this); if (this.lines && this.ticks % 2 === 0) { this.tickTrains(0.1); this.sendTrains(); } });

  // ---- the player rail network: paths from rail cells ----------------------------------------------------------------
  P.rebuildRailPaths = function () {
    const net = this.railNet;
    if (this.trains && this.railPaths) for (const t of this.trains.values()) { const Q = t.kind !== 'raft' && pathOf(this, t); t.hd = Q ? headingAt(Q, t.s) : null; }   // so a train keeps its way when the paths are cut anew (W-5.4)
    this.railGen = (this.railGen || 0) + 1; this.railPaths = []; this.railCellPath = new Map();
    const get = (x, y, z) => { const v = net.cells[k3(x, y, z)]; return v ? BLOCKS[v].id : null; };
    for (const key of Object.keys(net.cells)) {
      if (this.railCellPath.has(key)) continue;
      const [x, y, z] = p3(key), tr = traceRails(get, x, y, z); if (!tr || !tr.cells.length) continue;
      const pts = smoothPoints(cellsToPoints(tr.cells), 2), path = new Path(pts, tr.loop), id = this.railPaths.length;
      this.railPaths.push({ id, path, cells: tr.cells });
      for (const c of tr.cells) this.railCellPath.set(k3(c.x, c.y, c.z), id);
    }
    // stations, loaders and signals sit on the path whose track passes within 4 m
    const attach = o => { o.path = -1; let best = 4; for (const R of this.railPaths) { const n = R.path.nearest(o.pos[0] + 0.5, o.pos[1], o.pos[2] + 0.5); if (n.d < best) { best = n.d; o.path = R.id; o.s = n.s; } } };
    for (const o of [...net.stations, ...net.loaders, ...net.signals]) attach(o);
    for (const L of net.loaders) { const st = net.stations.filter(s => s.path === L.path).sort((a, b) => Math.abs(a.s - L.s) - Math.abs(b.s - L.s))[0]; L.station = st && Math.abs(st.s - L.s) < 24 ? st.id : null; }
    this.railPathsDirty = false;
    if (this.trains) for (const t of this.trains.values()) if (t.kind !== 'raft') this.attachTrain(t);
  };
  P.attachTrain = function (t) {
    if (t.kind === 'raft' || !this.railPaths) return;
    let best = 3, hit = null; for (const R of this.railPaths) { const n = R.path.nearest(t.pos[0], t.pos[1], t.pos[2]); if (n.d < best) { best = n.d; hit = { R, s: n.s }; } }
    if (hit) { t.path = hit.R.id; t.s = hit.s; if (t.hd) { const h = headingAt(hit.R.path, t.s); if (h && h[0] * t.hd[0] + h[1] * t.hd[1] < 0) { t.ori = -t.ori; t.v = -t.v; } } } else t.path = -1;
    t.hd = null;
  };
  const headingAt = (Q, s) => { const a = Q.at(s - 1, [0, 0, 0]), b = Q.at(s + 1, [0, 0, 0]); return [b[0] - a[0], b[2] - a[2]]; };
  const pathOf = (S, t) => (t.path >= 0 && S.railPaths[t.path] ? S.railPaths[t.path].path : null);
  const totalLen = cars => cars.reduce((a, c, i) => a + c.len + (i ? c.gap ?? TRAIN.gap : 0), 0);

  // ---- block hooks: rails keep their shape and their record; protection of the NPC lines --------------------------------
  P.railGuard = function (dim, x, y, z) { const g = genFor(this.world.genVersion); return dim === OVERWORLD && g.railProtected ? g.railProtected(this.world.seed, x, y, z) : null; };
  wrap('setBlock', async function (o, c, x, y, z, v, seq, force = false) {
    const dim = c.player ? c.player.dim : OVERWORLD;
    if (!force && this.railGuard(dim, x, y, z)) return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'protected');
    if (!force && c.player && dim === OVERWORLD && this.railNet) {
      // a bogey placed on top of a rail goes into the rail's cell, along the rail (the rail is remembered under it)
      // (ACCEPT-M6 §3.7b) a second click at a bogey just placed into the rail would stack another one on it: refused
      if (isBogey(v)) { const below = await this.blockAt(dim, x, y - 1, z); if (isBogey(below)) { if (this.mode() !== 'creative') { addItem(c.player.inv, BASE[v] ?? v, 1); this.sendInv(c); } c.send({ t: 'toast', key: 'Ở đây đã có Bộ Bánh Toa. Đặt bộ thứ hai lên ô ray khác.' }); return this.reject(c, { x, y, z, seq }, await this.blockAt(dim, x, y, z), 'occupied'); } if (isRail(below)) {
        this.railNet.under[k3(x, y - 1, z)] = below; const k = railKind(BLOCKS[below].id), bg = k.a === 'n' || k.b === 'n' || k.a === 's' ? ID.bogey_z : ID.bogey_x;
        const r = await o.call(this, c, x, y - 1, z, bg, seq, true);
        // the client predicted the bogey in the cell above and takes a reply of the same block for its own echo: tell it
        // plainly where the bogey went and that the cell above is empty (ACCEPT-M6 §3.7b: else it shows no bogey on the
        // rail, a ghost one above, and the player clicks again)
        c.send({ t: 'blocks', list: [[x, y - 1, z, await this.blockAt(dim, x, y - 1, z)], [x, y, z, await this.blockAt(dim, x, y, z)]] });
        return r;
      } }
      // a rail takes the shape its neighbours ask for: a straight, a curve between two of them, a slope up to a higher one
      if (v === ID.rail_x) v = await this.railShape(dim, x, y, z, c.player.yaw);
      else if (v === ID.rail_sw) v = await this.switchShape(dim, x, y, z, c.player.yaw);
    }
    const cur = await this.blockAt(dim, x, y, z);
    const r = await o.call(this, c, x, y, z, v, seq, force);
    if (dim === OVERWORLD && this.railNet && (await this.blockAt(dim, x, y, z)) === v) { await this.railBlockChanged(x, y, z, cur, v); if (!force && isRail(v)) await this.railReshapeAround(c, dim, x, y, z); }
    return r;
  });
  // sides with a rail (or bogey) next to it: flat ones (dy 0), or one up (a slope climbs to it); `back`: that rail already
  // reaches toward this cell, so it is preferred when there are more than two
  P.railSides = async function (dim, x, y, z) {
    const sides = [];
    for (const s of ['n', 'e', 's', 'w']) {
      const d = DIRS[s];
      for (const dy of [0, 1, -1]) { const b = await this.blockAt(dim, x + d[0], y + dy, z + d[1]); if (isRail(b) || isBogey(b)) { const k = isRail(b) ? railKind(BLOCKS[b].id) : { a: 'w', b: 'e' }; sides.push({ s, dy, back: k.a === OPP[s] || k.b === OPP[s] }); break; } }
    }
    return sides.sort((a, b) => (b.back ? 1 : 0) - (a.back ? 1 : 0));
  };
  P.railShape = async function (dim, x, y, z, yaw, must) {
    const sides = await this.railSides(dim, x, y, z);
    const up = sides.find(q => q.dy === 1); if (up) return ID['rail_up_' + up.s];
    let flat = sides.filter(q => q.dy === 0).map(q => q.s); if (must) flat = [must, ...flat.filter(q => q !== must)];
    if (flat.length >= 2) return ID[railName(flat[0], flat[1])];
    if (flat.length === 1) return ID[railName(flat[0], OPP[flat[0]])];
    return Math.abs(Math.cos(yaw || 0)) > Math.abs(Math.sin(yaw || 0)) ? ID.rail_x : ID.rail_z;
  };
  // after a rail is placed: a neighbouring rail with a free end turns to meet it
  P.railReshapeAround = async function (c, dim, x, y, z) {
    for (const s of ['n', 'e', 's', 'w']) {
      const d = DIRS[s], nx = x + d[0], nz = z + d[1], b = await this.blockAt(dim, nx, y, nz); if (!isRail(b)) continue;
      const k = railKind(BLOCKS[b].id); if (k.up || k.sw || k.a === OPP[s] || k.b === OPP[s]) continue;
      let joined = 0; for (const side of [k.a, k.b]) { const e = DIRS[side], q = await this.blockAt(dim, nx + e[0], y, nz + e[1]); if (isRail(q)) { const kq = railKind(BLOCKS[q].id); if (kq.a === OPP[side] || kq.b === OPP[side]) joined++; } }
      if (joined >= 2) continue;
      const v = await this.railShape(dim, nx, y, nz, 0, OPP[s]); if (v !== b) await this.setBlock(c, nx, y, nz, v, undefined, true);
    }
  };
  P.railBlockChanged = async function (x, y, z, was, v) {
    const net = this.railNet, key = k3(x, y, z);
    let changed = false;
    if (isRail(v) || isBogey(v)) { net.cells[key] = isBogey(v) ? (net.under[key] || (v === ID.bogey_z ? ID.rail_z : ID.rail_x)) : v; changed = true; }
    else if (net.cells[key] !== undefined && !isRail(v) && !isBogey(v)) { delete net.cells[key]; delete net.under[key]; changed = true; }
    const reg = (list, keep) => { const i = list.findIndex(q => q.pos[0] === x && q.pos[1] === y && q.pos[2] === z); if (i >= 0 && !keep) { list.splice(i, 1); changed = true; } return i; };
    if (v === ID.station) { if (reg(net.stations, true) < 0) { const n = net.stations.length + 1; net.stations.push({ id: 'st' + Date.now().toString(36) + n, name: 'Ga ' + n, pos: [x, y, z] }); changed = true; } } else reg(net.stations, false);
    if (v === ID.loader || v === ID.loader_unload) { const i = reg(net.loaders, true); if (i < 0) { net.loaders.push({ pos: [x, y, z], mode: v === ID.loader ? 'load' : 'unload', chest: await this.findChest(x, y, z) }); changed = true; } else net.loaders[i].mode = v === ID.loader ? 'load' : 'unload'; } else reg(net.loaders, false);
    if (v === ID.signal || v === ID.signal_red) { if (reg(net.signals, true) < 0) { net.signals.push({ pos: [x, y, z] }); changed = true; } } else reg(net.signals, false);
    if (v === ID.chest) for (const L of net.loaders) if (!L.chest && Math.abs(L.pos[0] - x) + Math.abs(L.pos[1] - y) + Math.abs(L.pos[2] - z) === 1) L.chest = [x, y, z];
    if (changed) { this.rebuildRailPaths(); this.trainsDirty = true; if (v === ID.station) for (const t of this.trains.values()) this.schedFill(t); }
    void was;
  };
  P.findChest = async function (x, y, z) { for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) if ((await this.blockAt(OVERWORLD, x + dx, y + dy, z + dz)) === ID.chest) return [x + dx, y + dy, z + dz]; return null; };

  // ---- using things: the rail ruler, the minecart and raft items, the station, loader, schedule and train blocks -----
  wrap('onUse', async function (o, c, m) {
    const p = c.player; if (!p || p.dead || !this.railNet) return o.call(this, c, m);
    let held = p.inv.slots[p.sel | 0];
    // creative (ACCEPT-M6 §3.7e): the palette's tools live in the client's hotbar only; the server keeps one per player so
    // the ruler remembers its first point between the two clicks
    const ci = this.mode() === 'creative' && m.item !== undefined && ITEMS[m.item | 0];
    if (ci && (ci.key === 'thuoc_ray' || ci.vehicle)) held = p.creativeTool && p.creativeTool.id === (m.item | 0) ? p.creativeTool : (p.creativeTool = { id: m.item | 0, n: 1, d: {} });
    const it = held && ITEMS[held.id];
    if (it && it.key === 'thuoc_ray' && m.x !== undefined) return this.useRuler(c, held, m);
    if (it && it.vehicle && m.x !== undefined) return this.placeVehicle(c, it, m);
    if (m.x !== undefined) {
      const b = await this.blockAt(p.dim, m.x, m.y, m.z);
      if (b === ID.loader || b === ID.loader_unload) return this.setBlock(c, m.x, m.y, m.z, b === ID.loader ? ID.loader_unload : ID.loader, undefined, true);
      if (isSwitch(b)) return this.switchUse(c, m.x, m.y, m.z, b);
      if (b === ID.ship_counter) return this.shipOpen(c, m.x, m.y, m.z);
      if (b === ID.station) { const st = this.railNet.stations.find(s => s.pos[0] === m.x && s.pos[1] === m.y && s.pos[2] === m.z); if (st && m.name) { st.name = String(m.name).slice(0, 24); this.trainsDirty = true; } return c.send({ t: 'toast', key: st ? `${st.name}: ${st.path >= 0 ? 'đã nối với đường ray' : 'chưa có ray chạy qua cạnh ga'}.` : 'Nhà ga chưa đăng ký.' }); }
      if (b === ID.schedule && (this.railGuard(p.dim, m.x, m.y, m.z) || !(await this.bogeyNear(m.x, m.y, m.z)))) return this.scheduleBoard(c, m.x, m.y, m.z);   // a board standing alone: the timetable / a train's schedule
      if (isBogey(b) || b === ID.train_controls || b === ID.schedule) { const r = await this.assembleAt(c, m.x, m.y, m.z); if (r.error) c.send({ t: 'toast', key: r.error }); else c.send({ t: 'toast', key: `Đã ghép tàu: ${r.train.cars.length} toa.` }); return; }
    }
    return o.call(this, c, m);
  });
  // Thước Ray: the first right click marks a cell, the second lays rails from it: along the longer axis, then a turn,
  // then along the other; one block up every 2 cells where the end is higher (rail_up). Survival pays one Ray a cell.
  P.useRuler = async function (c, held, m) {
    // (ACCEPT-M6 §3.7a) aimed at tall grass, a flower or a rail, the rail goes in that cell (the plant is replaced), not on top
    const p = c.player, d = held.d || (held.d = {}), hb = await this.blockAt(p.dim, m.x, m.y, m.z), inCell = hb && (isRail(hb) || KIND[hb] === 1), at = [m.x, inCell ? m.y : m.y + 1, m.z];
    if (!d.a) { d.a = at; this.sendInv(c); return c.send({ t: 'toast', key: 'Thước Ray: đã đánh dấu điểm đầu. Bấm điểm cuối để đặt ray.' }); }
    const a = d.a; delete d.a; this.sendInv(c);
    const cells = rulerCells(a, at); if (cells.length > 256) return c.send({ t: 'toast', key: 'Thước Ray: đoạn dài quá (tối đa 256 ô).' });
    const todo = []; for (const q of cells) { const cur = await this.blockAt(p.dim, q.x, q.y, q.z); if (!isRail(cur) && !(cur && SOLID[cur])) todo.push(q); }
    if (this.mode() !== 'creative') { if (countItem(p.inv, id => id === ID.rail_x) < todo.length) return c.send({ t: 'toast', key: `Thước Ray: cần ${todo.length} Ray trong túi.` }); removeItem(p.inv, id => id === ID.rail_x, todo.length); this.sendInv(c); }
    for (const q of todo) await this.setBlock(c, q.x, q.y, q.z, ID[q.name], undefined, true);
    for (const q of todo) await this.railBlockChanged(q.x, q.y, q.z, 0, ID[q.name]);
    c.send({ t: 'toast', key: `Thước Ray: đã đặt ${todo.length} ô ray.` });
  };

  // ---- assembling a train from blocks ----------------------------------------------------------------------------
  // the bogeys on the straight track through the clicked block's run, the blocks standing on them within one cell of the
  // track and five above become cars (bogeys paired in order along the track; a Móc Nối between two cars couples them,
  // without one the train ends there). The blocks leave the world; the bogey cells become rails again.
  P.assembleAt = async function (c, x, y, z) {
    const dim = OVERWORLD;
    let bx = x, by = y, bz = z; if (!isBogey(await this.blockAt(dim, x, y, z))) { let f = null; for (let dy = 0; dy >= -3 && !f; dy--) for (let dx = -3; dx <= 3 && !f; dx++) for (let dz = -3; dz <= 3 && !f; dz++) if (isBogey(await this.blockAt(dim, x + dx, y + dy, z + dz))) f = [x + dx, y + dy, z + dz]; if (!f) return { error: 'Không thấy Bộ Bánh Toa nào trên ray gần đây.' }; [bx, by, bz] = f; }
    const R = this.railPaths[this.railCellPath.get(k3(bx, by, bz))]; if (!R) return { error: 'Bộ Bánh Toa không nằm trên đường ray.' };
    const along = (await this.blockAt(dim, bx, by, bz)) === ID.bogey_z ? 'z' : 'x', bog = [];
    for (let d = -40; d <= 40; d++) { const xx = along === 'x' ? bx + d : bx, zz = along === 'z' ? bz + d : bz; if (isBogey(await this.blockAt(dim, xx, by, zz))) bog.push(d); }
    if (bog.length < 2) return { error: 'Cần ít nhất 2 Bộ Bánh Toa cho một toa.' };
    const cars = [], taken = new Set(), toClear = [];
    const cell = (d, l) => (along === 'x' ? [bx + d, bz + l] : [bx + l, bz + d]);
    for (let i = 0; i + 1 < bog.length; i += 2) {
      const d0 = bog[i], d1 = bog[i + 1], mid = (d0 + d1) / 2;
      if (i > 0) { let coupled = false; for (let d = bog[i - 1]; d <= d0 && !coupled; d++) for (let yy = by; yy <= by + 2 && !coupled; yy++) { const [xx, zz] = cell(d, 0); if ((await this.blockAt(dim, xx, yy, zz)) === ID.coupler) coupled = true; } if (!coupled) break; }
      const blocks = [], seats = [], chests = [];
      const lo = i === 0 ? d0 - 3 : Math.ceil((bog[i - 1] + d0) / 2), hi = i + 2 >= bog.length ? d1 + 3 : Math.floor((d1 + bog[i + 2]) / 2);
      for (let d = lo; d <= hi; d++) for (let l = -1; l <= 1; l++) for (let yy = by; yy <= by + 5; yy++) {
        const [xx, zz] = cell(d, l), v = await this.blockAt(dim, xx, yy, zz), key = k3(xx, yy, zz);
        if (!v || taken.has(key) || v === ID.water || (yy === by && !isBogey(v))) continue;
        if (this.railGuard(dim, xx, yy, zz)) continue;
        taken.add(key); const a = mid - d, ll = along === 'x' ? l : -l;   // car frame: +a toward the first bogey (forward), +l to its left
        blocks.push([a, yy - by, ll, isBogey(v) ? ID.bogey_x : v]); toClear.push([xx, yy, zz, v]);
        if (SEAT_IDS.has(v)) seats.push([a, yy - by + (v === ID.train_controls ? 0.45 : 0.4), ll, v === ID.train_controls ? 1 : 0]);
        if (v === ID.chest) { const box = await this.container(`${dim}/${key}`, 'chest'); chests.push(box.slots.map(s => (s ? { ...s } : null))); box.slots.fill(null); this.containerDirty(`${dim}/${key}`); }
      }
      cars.push({ len: Math.max(0.01, d1 - d0), gap: i > 0 ? d0 - bog[i - 1] : 0, blocks, seats, slots: chests.flat() });
    }
    // the train's s: its first car's front bogey; orientation: the cars run toward lower track d from car 0
    const [fx, fz] = cell(bog[0], 0), n = R.path.nearest(fx + 0.5, by, fz + 0.5), n2 = R.path.nearest(...(() => { const [x2, z2] = cell(bog[1], 0); return [x2 + 0.5, by, z2 + 0.5]; })());
    const ori = n2.s < n.s ? 1 : -1;   // car 0 heads toward higher s when the next bogey lies at lower s
    for (const [xx, yy, zz, v] of toClear) await this.setBlock(c, xx, yy, zz, isBogey(v) ? (this.railNet.under[k3(xx, yy, zz)] || (v === ID.bogey_z ? ID.rail_z : ID.rail_x)) : 0, undefined, true);
    const t = { id: 't' + this.trainSeq++, kind: 'player', path: R.id, s: n.s, ori, v: 0, cars, sched: { steps: [], i: 0, state: 'idle' }, pos: [fx + 0.5, by, fz + 0.5], riders: new Map(), name: 'Tàu ' + (this.trains.size + 1) };
    if (cars.some(q => q.blocks.some(b => b[3] === ID.schedule))) t.sched.steps = this.defaultSchedule(t);
    if (c.key) t.owner = c.key;
    this.trains.set(t.id, t); this.trainsDirty = true;
    if (c.player && this.questEvent) this.questEvent(c, { type: 'train', op: 'assemble', cargo: cars.some(q => q.slots && q.slots.length) && t.sched.steps.length > 0 });   // M6 chapter 3
    return { train: t };
  };
  // a Bảng Lịch Trình on board: shuttle between the stations of the path, loading at the first and unloading at the next
  // (ACCEPT-M6 §3.7d) a board on a train whose track had no stations yet when it was built: the shuttle fills in as soon as
  // two stations stand by its track (asked when the schedule opens and when a station is placed)
  P.schedFill = function (t) { if (t.kind === 'player' && t.sched && !t.sched.steps.length && !t.sched.edited && t.cars.some(q => q.blocks.some(b => b[3] === ID.schedule))) { const st = this.defaultSchedule(t); if (st.length >= 2) { t.sched.steps = st; t.sched.i = 0; t.sched.state = 'idle'; this.trainsDirty = true; } } return t; };
  P.defaultSchedule = function (t) { const st = this.railNet.stations.filter(s => s.path === t.path).sort((a, b) => a.s - b.s); return st.map((s, i) => ({ station: s.id, wait: i === 0 ? 'full' : 'empty' })); };
  P.disassemble = async function (c, t) {
    const Pth = pathOf(this, t); if (!Pth || Math.abs(t.v) > 0.1) return 'Tàu phải đứng yên trên ray.';
    const poses = carPoses(Pth, t.s, t.ori, t.cars), fill = [];
    for (let i = 0; i < t.cars.length; i++) {
      const o = poses[i], car = t.cars[i];
      for (const [a, y, l, v] of car.blocks) { const q = carPoint(o, a, y + 0.5, l); const x = Math.floor(q[0]), yy = Math.floor(q[1]), z = Math.floor(q[2]); fill.push([x, yy, z, v]); }
    }
    for (const [x, y, z, v] of fill) { const cur = await this.blockAt(OVERWORLD, x, y, z); if (cur && !isRail(cur) && !(cur === ID.water)) return 'Chỗ đặt lại tàu bị vướng khối khác.'; }
    let si = 0; const slots = t.cars.flatMap(q => q.slots || []);
    for (const [x, y, z, v] of fill) {
      await this.setBlock(c, x, y, z, isBogey(v) ? (Math.abs(Math.cos(Pth.yaw(t.s))) > 0.7 ? ID.bogey_x : ID.bogey_z) : v, undefined, true);
      if (v === ID.chest) { const key = `${OVERWORLD}/${x},${y},${z}`, box = await this.container(key, 'chest'); for (let k = 0; k < 30; k++) box.slots[k] = slots[si++] || null; this.containerDirty(key); }
    }
    for (const [cid] of t.riders) { const oc = this.conns.get(cid); if (oc) this.trainAlight(oc); }
    this.trains.delete(t.id); this.trainsDirty = true; return null;
  };

  // ---- vehicles: Xe Goòng on rails, Bè Tre on water ------------------------------------------------------------------
  P.placeVehicle = async function (c, it, m) {
    const p = c.player, b = await this.blockAt(p.dim, m.x, m.y, m.z);
    if (it.vehicle === 'minecart') {
      const R = this.railPaths[this.railCellPath.get(k3(m.x, m.y, m.z))]; if (!R) return c.send({ t: 'toast', key: 'Đặt Xe Goòng lên ray.' });
      const n = R.path.nearest(m.x + 0.5, m.y, m.z + 0.5), t = { id: 't' + this.trainSeq++, kind: 'cart', path: R.id, s: n.s, ori: 1, v: 0, cars: [MINECART], sched: { steps: [], i: 0, state: 'idle' }, pos: [m.x + 0.5, m.y, m.z + 0.5], riders: new Map() };
      this.trains.set(t.id, t); this.take(c, p.sel | 0, 1); this.trainsDirty = true; return t;
    }
    if (it.vehicle === 'raft') {
      let wy = m.y; if (b !== ID.water) { if ((await this.blockAt(p.dim, m.x, m.y + 1, m.z)) !== ID.water) return c.send({ t: 'toast', key: 'Thả Bè Tre xuống mặt nước.' }); wy = m.y + 1; }
      while ((await this.blockAt(p.dim, m.x, wy + 1, m.z)) === ID.water) wy++;
      const t = { id: 't' + this.trainSeq++, kind: 'raft', path: -1, s: 0, ori: 1, v: 0, yaw: p.yaw || 0, cars: [RAFT], pos: [m.x + 0.5, wy + 0.875, m.z + 0.5], riders: new Map(), sched: { steps: [], i: 0, state: 'idle' } };
      this.trains.set(t.id, t); this.take(c, p.sel | 0, 1); this.trainsDirty = true; return t;
    }
  };

  // ---- poses ---------------------------------------------------------------------------------------------------------
  P.trainPoses = function (t) {
    if (t.kind === 'raft') { const o = t.poses?.[0] || {}; o.x = t.pos[0]; o.y = t.pos[1]; o.z = t.pos[2]; o.yaw = t.yaw; o.pitch = 0; return (t.poses = [o]); }
    if (t.npc && t.npc.line.air) return (t.poses = [airPose(t, t.poses && t.poses[0])]);
    const Pth = t.npc ? t.npc.path : pathOf(this, t); if (!Pth) return t.poses || [];
    return (t.poses = carPoses(Pth, t.s, t.ori, t.cars, t.poses || []));
  };
  // an airship: level but for a slight pitch with the climb, heading along its way; on a field it swings round through
  // 180° between 8 s and 30 s of its 40 s stop (its arrival heading -> its departure heading), on the spot
  const _a = [0, 0, 0], _b = [0, 0, 0];
  function airPose(t, o = {}) {
    const P = t.npc.path, s = t.s, n = t.npc; P.at(s, _a); o.x = _a[0]; o.y = _a[1]; o.z = _a[2]; o.s0 = o.s1 = s;
    P.at(s - 3, _a); P.at(s + 3, _b); const yaw = Math.atan2(_b[2] - _a[2], _b[0] - _a[0]), dh = Math.hypot(_b[0] - _a[0], _b[2] - _a[2]), slope = dh > 0.05 ? (_b[1] - _a[1]) / dh : 0;
    const dir = n.stop >= 0 ? n.dir : (t.v < 0 ? -1 : t.v > 0 ? 1 : n.dir || 1);
    let turn = 0;
    if (n.stop >= 0) { const T = n.line.tt.dwell, el = n.parked ? 0 : T - (n.leave ?? T), u = Math.max(0, Math.min(1, (el - 8) / 22)); turn = (1 - u * u * (3 - 2 * u)) * Math.PI; }   // dir is the way out: before the turn it faces the way it came
    o.yaw = yaw + (dir < 0 ? Math.PI : 0) + turn; if (o.yaw > Math.PI) o.yaw -= 2 * Math.PI; if (o.yaw > Math.PI) o.yaw -= 2 * Math.PI;
    o.pitch = Math.max(-0.12, Math.min(0.12, Math.atan(slope) * 0.4)) * (n.stop >= 0 ? 0 : dir);
    return o;
  }
  const seatPos = (S, t, ci, si) => { const o = S.trainPoses(t)[ci], st = t.cars[ci].seats[si]; return o && st ? carPoint(o, st[0], st[1], st[2]) : null; };

  // ---- riding ------------------------------------------------------------------------------------------------------
  wrap('hurt', function (o, c, dmg, cause, from) { const r = o.call(this, c, dmg, cause, from); if (dmg > 0 && c) c.hurtAt = Date.now(); return r; });
  const inCombat = c => Date.now() - (c.hurtAt || 0) < COMBAT_MS;
  P.trainById = function (id) { return this.trains.get(id) || this.npcBodies.get(id) || null; };
  // board {id, car?}: the nearest free seat (in the asked car, else the car nearest the player)
  P.trainBoard = function (c, m) {
    const p = c.player; if (!p || p.dead || c.trainRide) return null;
    const t = this.trainById(String(m.id)); if (!t) return this.trainToast(c, 'Không thấy tàu.');
    if (inCombat(c)) return this.trainToast(c, 'Đang đánh nhau, chưa lên tàu được (chờ 8 giây không bị đánh).');
    const poses = this.trainPoses(t); let best = null;
    for (let ci = 0; ci < t.cars.length; ci++) {
      if (m.car !== undefined && ci !== (m.car | 0)) continue;
      if (t.kind === 'npc' && ci === 0) continue;   // the cab is the crew's (an airship's gondola is all for riders)
      const o = poses[ci]; if (!o) continue; const d = Math.hypot(o.x - p.pos[0], o.z - p.pos[2]); if (d > BOARD_R + t.cars[ci].len / 2) continue;
      t.cars[ci].seats.forEach((st, si) => { if ([...t.riders.values()].some(r => r.car === ci && r.seat === si)) return; if (st[3] && t.npc) return; const q = carPoint(o, st[0], st[1], st[2]), dd = Math.hypot(q[0] - p.pos[0], q[2] - p.pos[2]); if (!best || dd < best.d) best = { ci, si, d: dd }; });
    }
    if (!best) return this.trainToast(c, 'Không còn ghế trống gần bạn.');
    if (t.npc) {   // NPC line: needs a ticket from the station the train is standing at
      const L = t.npc.line, st = t.npc.stop, A = L.air;
      if (st < 0) return this.trainToast(c, A ? 'Chỉ lên khí cầu khi nó đã đáp xuống bến.' : 'Chỉ lên tàu khi tàu đỗ ở ga.');
      if (t.npc.parked) return this.trainToast(c, A ? 'Khí cầu đang nghỉ ở bến, chưa mở cửa đón khách. Chờ Trưởng Bến báo chuyến.' : 'Tàu đang nghỉ ở ga cuối, chưa mở cửa đón khách. Chờ Trưởng Ga báo chuyến.');
      const tk = p.ticket; if (!tk || tk.line !== L.id || tk.from !== st) return this.trainToast(c, A ? `Cần vé bay đi từ ${L.stations[st].name}. Mua vé ở Trưởng Bến.` : `Cần vé đi từ ${L.stations[st].name}. Mua vé ở Trưởng Ga.`);
      p.trip = { line: L.id, k: t.npc.k, to: tk.to, next: tk.to, from: st }; p.ticket = null;
    }
    t.riders.set(c.id, { car: best.ci, seat: best.si }); c.trainRide = { id: t.id, car: best.ci, seat: best.si };
    const q = seatPos(this, t, best.ci, best.si); if (q) p.pos = q;
    c.send({ t: 'ride', id: t.id, car: best.ci, seat: best.si, kind: t.kind }); this.trainsDirty = true;
    return t;
  };
  P.trainAlight = function (c, at) {
    const R = c.trainRide; if (!R) return false; const t = this.trainById(R.id); const p = c.player;
    if (t) t.riders.delete(c.id); c.trainRide = null;
    let pos = at;
    if (!pos && t && t.npc) { const st = t.npc.stop; if (st < 0) { c.trainRide = R; if (t) t.riders.set(c.id, { car: R.car, seat: R.seat }); this.trainToast(c, t.npc.line.air ? 'Khí cầu đang bay, chờ đáp xuống bến hãy xuống.' : 'Tàu đang chạy, chờ tới ga hãy xuống.'); return false; } pos = t.npc.line.stations[st].board.slice(); }
    if (!pos && t) { const o = this.trainPoses(t)[R.car]; if (o) pos = carPoint(o, 0, 1.2, t.kind === 'raft' ? 0 : 2.2); }
    if (p) { if (pos) p.pos = pos.slice(); p.trip = null; }
    c.send({ t: 'alight', pos: p ? p.pos.slice() : null }); this.trainsDirty = true; return true;
  };
  P.trainToast = function (c, s) { c.send({ t: 'toast', key: s }); return null; };
  wrap('handle', async function (o, c, m) {
    if (!this.lines || !c.player) return o.call(this, c, m);
    switch (m.t) {
      case 'quest': if (m.op === 'main') { const d = mainDef(String(m.id)); if (d && this.mainGiver && this.mainGiver(d) === 'stationmaster') {   // chapter 3: in person at a Trưởng Ga
        const def = this.masterDefs().find(q => Math.hypot(q.pos[0] - c.player.pos[0], q.pos[2] - c.player.pos[2]) < 6); if (!def) return this.trainToast(c, `Hãy tới gặp ${d.giver} để nhận chương.`);
        if (!this.availableMain(c.player, 'stationmaster').some(x => x.id === d.id)) return; this.acceptMain(c, d.id); this.sendQuests(c); return this.onTalk(c, { id: def.id }); } } break;
      case 'ship': return this.shipOp(c, m);
      case 'board': return this.trainBoard(c, m);
      case 'alight': return this.trainAlight(c);
      case 'ticket': return this.buyTicket(c, m);
      case 'vride': { const cl = v => Math.max(-1, Math.min(1, +v || 0)); c.vin = { f: cl(m.f), s: cl(m.s) }; return; }
      case 'train': {
        const t = this.trains.get(String(m.id));
        if (m.op === 'assemble') { const r = await this.assembleAt(c, m.x | 0, m.y | 0, m.z | 0); c.send({ t: 'trainInfo', ok: !r.error, error: r.error, id: r.train && r.train.id }); return r; }
        if (!t) return;
        if (m.op === 'disassemble') { const e = await this.disassemble(c, t); c.send({ t: 'trainInfo', ok: !e, error: e }); return e; }
        if (m.op === 'schedule') { if (!this.schedAllowed(c, t)) return this.trainToast(c, 'Đứng gần tàu (hoặc ngồi trên tàu) mới sửa được lịch.'); const ok = new Set(this.railNet.stations.filter(q => q.path >= 0).map(q => q.id)); t.sched = { edited: true, steps: (m.steps || []).slice(0, 16).filter(s => ok.has(String(s.station))).map(s => ({ station: String(s.station), wait: s.wait === 'full' || s.wait === 'empty' ? s.wait : Math.max(1, Math.min(600, Math.round(+s.wait || 10))) })), i: 0, state: 'idle', trips: t.sched.trips || 0, carried: t.sched.carried || 0 }; if (m.name) t.name = String(m.name).slice(0, 24); this.trainsDirty = true; this.sendSched(c, t, 'Đã lưu lịch trình.'); return; }
        if (m.op === 'schedOpen') { if (!this.schedAllowed(c, t)) return this.trainToast(c, 'Đứng gần tàu (hoặc ngồi trên tàu) mới xem được lịch.'); return this.sendSched(c, this.schedFill(t)); }
        return;
      }
      case 'worldOpt': if (c.id === [...this.conns.keys()][0] || String(this.world.name).startsWith('__')) { if ('trainPhysics' in m) this.world.trainPhysics = !!m.trainPhysics; c.send({ t: 'toast', key: this.world.trainPhysics ? 'Tàu vật lý thật: BẬT (trật bánh, đâm nhau, dốc).' : 'Tàu vật lý thật: TẮT.' }); } return;
      case 'pos': if (c.trainRide) { const t = this.trainById(c.trainRide.id), q = t && seatPos(this, t, c.trainRide.car, c.trainRide.seat); if (q) { c.player.pos = q; c.player.yaw = m.yaw; c.player.pitch = m.pitch; return; } } break;
    }
    return o.call(this, c, m);
  });
  // shot and bench tools ("__" worlds): move the line's clock so a train stands at a station (op 'trainStop' {st}) or runs
  // past the player `ahead` m away (op 'trainSync'); give coins ('xu')
  wrap('onDebug', async function (o, c, m) {
    if (!String(this.world.name).startsWith('__') || !c.player || !this.lines || !['trainStop', 'trainSync', 'xu', 'trainPhysics', 'cargoDemo', 'w54Yard', 'w54Counter'].includes(m.op)) return o.call(this, c, m);
    if (m.op === 'w54Yard' || m.op === 'w54Counter') { const info = m.op === 'w54Yard' ? await this.w54Yard(c, m.x | 0, m.y | 0, m.z | 0, m.state === 'b') : await this.w54Counter(c); c.send({ t: 'debugged', op: m.op, info }); return; }
    if (m.op === 'cargoDemo') { const info = await this.cargoDemo(c, m.x | 0, m.y | 0, m.z | 0, m.len || 48, m.load, m.fill); c.send({ t: 'debugged', op: m.op, info }); return; }
    const L = this.lines[m.line | 0], now = this.trainNow(), p = c.player; let found = null;
    if (m.op === 'xu') { p.wallet.xu = (p.wallet.xu || 0) + (m.n | 0); c.send({ t: 'wallet', wallet: p.wallet }); this.sendStat(c); }
    if (m.op === 'trainPhysics') this.world.trainPhysics = !!m.on;
    if (L && m.op === 'trainStop') for (let d = 0; d < 2 * L.tt.C && !found; d += 0.5) for (let k = 0; k < L.tt.N; k++) { const q = trainAt(L.tt, k, now + d); if (q.stop === (m.st | 0) && q.leave >= (m.left ?? 30)) { found = { d, k }; break; } }
    if (L && m.op === 'trainSync') { const at = m.at || p.pos; for (let d = 0; d < 2 * L.tt.C && !found; d += 0.25) for (let k = 0; k < L.tt.N; k++) { const q = trainAt(L.tt, k, now + d), x = L.path.at(q.s); const x2 = L.path.at(trainAt(L.tt, k, now + d + 1).s), d1 = Math.hypot(x[0] - at[0], x[2] - at[2]), d2 = Math.hypot(x2[0] - at[0], x2[2] - at[2]); if (Math.abs(q.v) > (m.minV ?? 5) && d1 < (m.ahead || 80) && d1 > (m.ahead || 80) - 12 && d2 < d1) { found = { d, k }; break; } } }
    if (found) this.trainOffset = (this.trainOffset || 0) + found.d;
    c.send({ t: 'debugged', op: m.op, info: found ? { ...found, id: L ? `npc:${L.id}:${found.k}` : null, stations: L.stations.map(q => ({ name: q.name, board: q.board, master: q.master })), len: L.len } : null });
  });
  // a little freight line for the shot tools: track along +x on a stone bed, a station with a loader and a full chest at
  // each end (one loads, one unloads), and a two-car train (a cab, a wagon with two chests) with a timetable board
  P.cargoDemo = async function (c, X, Y, Z, len, load, fill = 1) {   // load: an item key put straight into the wagon (shot tools)
    const put = (x, y, z, v) => this.setBlock(c, x, y, z, v, undefined, true);
    for (let x = X - 2; x <= X + len + 2; x++) { for (let dz = -2; dz <= 3; dz++) await put(x, Y - 1, Z + dz, dz === 0 ? ID.gravel : ID.stone_brick); for (let y = Y; y <= Y + 4; y++) for (let dz = -2; dz <= 3; dz++) await put(x, y, Z + dz, 0); await put(x, Y, Z, ID.rail_x); }
    const A = X + 4, B = X + len - 4;
    for (const [sx, mode] of [[A, ID.loader], [B, ID.loader_unload]]) { await put(sx, Y, Z + 3, ID.station); await put(sx + 2, Y, Z + 2, ID.chest); await put(sx + 2, Y, Z + 1, mode); await put(sx + 2, Y + 1, Z + 2, ID.lantern); }
    const ca = `${OVERWORLD}/${A + 2},${Y},${Z + 2}`, boxA = await this.container(ca, 'chest'); for (let k = 0; k < 20; k++) boxA.slots[k] = { id: k % 2 ? ITEM.iron_ingot : ITEM.coal, n: 64 }; this.containerDirty(ca);
    const tx = A + 6;
    for (const x of [tx, tx + 4, tx + 6, tx + 10]) await put(x, Y, Z, ID.bogey_x);
    for (let x = tx - 1; x <= tx + 11; x++) await put(x, Y + 1, Z, x === tx + 5 ? ID.coupler : ID.black_lacquer);
    await put(tx + 2, Y + 2, Z, ID.train_controls); await put(tx + 1, Y + 2, Z, load ? ID.lacquer_red : ID.schedule); await put(tx + 3, Y + 2, Z, ID.lacquer_red); await put(tx + 3, Y + 3, Z, ID.roof_tile_slab); await put(tx + 1, Y + 3, Z, ID.roof_tile_slab); await put(tx + 2, Y + 3, Z, ID.roof_tile_slab);
    for (const x of [tx + 7, tx + 9]) { await put(x, Y + 2, Z, ID.chest); }
    await put(tx + 8, Y + 2, Z, ID.crate); await put(tx + 7, Y + 3, Z, ID.barrel); await put(tx + 9, Y + 3, Z, ID.barrel);
    const r = await this.assembleAt(c, tx, Y, Z);
    if (r.train && load && ITEM[load] !== undefined) for (const q of r.train.cars) if (q.slots) for (let k = 0; k < q.slots.length; k++) q.slots[k] = k < Math.round(q.slots.length * fill) ? { id: ITEM[load], n: 64 } : null;
    return { ok: !!r.train, error: r.error, id: r.train && r.train.id, A, B, chestA: [A + 2, Y, Z + 2], chestB: [B + 2, Y, Z + 2] };
  };
  // shot tools (W-5.4): a little yard (a switch on a main line, a branch going north, a lamp post) and a shipping counter at the
  // first NPC station with coins and goods in the bag
  P.w54Yard = async function (c, X, Y, Z, thrown) {
    const put = (x, y, z, v) => this.setBlock(c, x, y, z, v, undefined, true);
    for (let x = X - 12; x <= X + 14; x++) for (let z = Z - 14; z <= Z + 9; z++) { await put(x, Y - 1, z, (x + z) & 1 ? ID.stone_brick : ID.stone); for (let y = Y; y <= Y + 9; y++) await put(x, y, z, 0); }
    for (let x = X - 10; x <= X + 12; x++) if (x !== X) await put(x, Y, Z, ID.rail_x);
    for (let z = Z - 12; z < Z; z++) await put(X, Y, z, ID.rail_z);
    await put(X, Y, Z, thrown ? ID.rail_sw_wn_b : ID.rail_sw); await put(X + 3, Y, Z + 2, ID.lantern); await put(X + 5, Y, Z + 5, ID.ship_counter);
    return { x: X, y: Y, z: Z };
  };
  P.w54Counter = async function (c) {
    const L = this.lines[0], free = async (st) => {   // an open spot (air above a solid floor) a few blocks from the platform
      const bx = Math.floor(st.board[0]), bz = Math.floor(st.board[2]);
      for (let r = 4; r <= 14; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        for (let y = st.board[1] + 3; y >= st.board[1] - 3; y--) {
          if (!(await this.blockAt(OVERWORLD, bx + dx, y - 1, bz + dz)) || (await this.blockAt(OVERWORLD, bx + dx, y - 1, bz + dz)) === ID.water) continue;
          let open = true; for (let k = 0; k < 5 && open; k++) for (const [ex, ez] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) if (await this.blockAt(OVERWORLD, bx + dx + ex, y + k, bz + dz + ez)) { open = false; break; }
          if (open) return [bx + dx, y, bz + dz]; break;
        }
      }
      return [bx + 4, st.board[1], bz + 4];
    };
    const a = await free(L.stations[0]), b = await free(L.stations[1]);
    await this.setBlock(c, a[0], a[1], a[2], ID.ship_counter, undefined, true); await this.setBlock(c, b[0], b[1], b[2], ID.ship_counter, undefined, true);
    const p = c.player; p.wallet.xu = (p.wallet.xu || 0) + 60; addItem(p.inv, ITEM.iron_ingot, 24); addItem(p.inv, ITEM.coal, 16); this.sendInv(c); c.send({ t: 'wallet', wallet: p.wallet }); this.sendStat(c);
    return { from: a, to: b, pos: L.stations[0].board };
  };
  P.cargoState = async function (id) { const t = this.trains.get(id); return t ? { s: t.s, v: t.v, sched: t.sched, wagon: t.cars.flatMap(q => q.slots || []).reduce((a, q) => a + (q ? q.n : 0), 0) } : null; };
  // a rider who left mid-trip comes back at the next station of the line, the ticket used (W-5.3)
  P.trainHello = function (c) {
    const p = c.player; if (!p || !p.trip || !this.lines) return;
    const L = this.lines.find(q => q.id === p.trip.line), st = L && L.stations[p.trip.next];
    if (st) { p.pos = st.board.slice(); c.send({ t: 'toast', key: `Bạn xuống ${st.name} (vé đã dùng).` }); }
    p.trip = null;
  };


  // ---- W-5.4: Ghi Ray Giao Cắt (switches) ----------------------------------------------------------------------------
  // A switch is a rail cell whose block id carries its state (rail_sw_<stem><branch>_<m|b>): the rail graph reads the side it
  // leads to, so the active branch is the path and everything else (signals, schedules, stations) just follows the paths.
  P.switchShape = async function (dim, x, y, z, yaw) {
    const sides = (await this.railSides(dim, x, y, z)).filter(q => q.dy === 0).map(q => q.s), fw = [Math.cos(yaw || 0), Math.sin(yaw || 0)];
    const behind = (a, b) => (DIRS[a][0] * fw[0] + DIRS[a][1] * fw[1]) - (DIRS[b][0] * fw[0] + DIRS[b][1] * fw[1]);   // the end behind the player is the stem
    let stem, branch;
    const pair = ['n', 'e', 's', 'w'].filter(d => sides.includes(d) && sides.includes(OPP[d]));
    if (sides.length >= 3 && pair.length >= 2) { stem = pair.sort(behind)[0]; branch = sides.find(d => d !== stem && d !== OPP[stem]); }
    else { stem = Math.abs(fw[0]) > Math.abs(fw[1]) ? (fw[0] > 0 ? 'w' : 'e') : (fw[1] > 0 ? 'n' : 's'); const side = ['n', 'e', 's', 'w']; branch = sides.find(d => d !== stem && d !== OPP[stem]) || side[(side.indexOf(stem) + 1) % 4]; }
    return ID[switchName(stem, branch, 'm')];
  };
  const swInfo = id => { const k = isSwitch(id) && railKind(BLOCKS[id].id); return k ? k.sw : null; };
  // is a train standing on (or reaching over) the switch cell? the points are locked then
  P.switchBusy = function (pos) {
    const cx = pos[0] + 0.5, cz = pos[2] + 0.5;
    for (const t of this.trains.values()) { if (t.kind === 'raft') continue; const Q = pathOf(this, t); if (!Q) continue; const L = totalLen(t.cars), a = Math.min(t.s, t.s - t.ori * L) - 1, b = Math.max(t.s, t.s - t.ori * L) + 1; for (let s = Math.max(0, a); s <= Math.min(Q.len, b); s += 0.75) { const q = Q.at(s, [0, 0, 0]); if (Math.abs(q[0] - cx) < 1.6 && Math.abs(q[2] - cz) < 1.6 && Math.abs(q[1] - pos[1]) < 2.5) return true; } }
    return false;
  };
  // set a switch (sync: the rail graph changes at once; the block in the world follows)
  P.switchSet = function (pos, state) {
    const key = k3(...pos), id = this.railNet.cells[key], sw = swInfo(id); if (!sw) return false; if (sw.state === state) return true;
    const nid = ID[switchName(sw.stem, sw.branch, state)]; this.railNet.cells[key] = nid; this.rebuildRailPaths(); this.trainsDirty = true;
    this.setBlock({ player: null, send() {} }, pos[0], pos[1], pos[2], nid, undefined, true).catch(e => this.log('error', 'switch block: ' + e.message));
    return true;
  };
  P.switchUse = async function (c, x, y, z, b) {
    const sw = swInfo(b), pos = [x, y, z]; if (this.switchBusy(pos)) return c.send({ t: 'toast', key: 'Ghi Ray đang khóa: có tàu đang qua.' });
    const state = sw.state === 'm' ? 'b' : 'm', side = state === 'm' ? sw.straight : sw.branch;
    await this.setBlock(c, x, y, z, ID[switchName(sw.stem, sw.branch, state)], undefined, true);
    c.send({ t: 'toast', key: `Ghi Ray: tàu sẽ rẽ ${state === 'm' ? 'đi thẳng' : 'vào nhánh'} (về phía ${{ n: 'bắc', e: 'đông', s: 'nam', w: 'tây' }[side]}).` });
  };
  // the schedule wants station `st`, which lies on another path than the train: try each switch next to either path in its
  // other state; keep the one that puts the train and the station on one path (the train must stand clear of its points)
  P.routeTo = function (t, st) {
    if (t.routeFail && t.routeFail.st === st.id && t.routeFail.gen === this.railGen) return false;
    const net = this.railNet, near = new Set([t.path, st.path]);
    for (const key of Object.keys(net.cells)) {
      const sw = swInfo(net.cells[key]); if (!sw) continue;
      const [x, y, z] = p3(key), sides = [sw.stem, sw.straight, sw.branch].map(d => { for (const dy of [0, 1, -1]) { const q = this.railCellPath.get(k3(x + DIRS[d][0], y + dy, z + DIRS[d][1])); if (q !== undefined) return q; } return -2; });
      if (!sides.some(q => near.has(q)) || this.switchBusy([x, y, z])) continue;
      const was = sw.state, other = was === 'm' ? 'b' : 'm', gen0 = this.railGen;
      this.switchSet([x, y, z], other); this.attachTrain(t);
      if (t.path >= 0 && t.path === this.railNetStationPath(st)) return true;
      this.switchSet([x, y, z], was); this.attachTrain(t); void gen0;
    }
    t.routeFail = { st: st.id, gen: this.railGen }; return false;
  };
  P.railNetStationPath = function (st) { return st.path; };

  // ---- W-5.4: Quầy Gửi Hàng (shipping counter) -------------------------------------------------------------------------
  // A counter within 30 m of an NPC station belongs to it. Items handed in there, addressed to another station of the line,
  // ride the next NPC train that leaves and arrive when it reaches that station (shipEta: the timetable's own clock), then
  // wait at a counter of the destination for their sender. Parcels are records in the rail net, saved with it.
  P.shipStationAt = function (x, z) {
    let best = null; for (const L of this.lines || []) L.stations.forEach((st, i) => { const d = Math.hypot(st.board[0] - x - 0.5, st.board[2] - z - 0.5); if (d <= 30 && (!best || d < best.d)) best = { L, i, d }; });
    return best;
  };
  const ownerOf = c => String(c.key ?? c.player.name ?? 'p');
  P.shipOpen = async function (c, x, y, z) {
    const p = c.player, at = this.shipStationAt(x, z); if (!at) return c.send({ t: 'toast', key: 'Quầy Gửi Hàng chỉ làm việc khi đặt trong 30 m quanh một Nhà Ga của tuyến tàu.' });
    const { L, i } = at, now = this.trainNow(), me = ownerOf(c), nameOf = (l, j) => (this.lines.find(q => q.id === l) || { stations: [] }).stations[j]?.name || '?';
    const dests = L.stations.map((st, j) => j === i ? null : { to: j, name: st.name, d: Math.round(Math.abs(st.s - L.stations[i].s)) }).filter(Boolean);
    const bag = []; p.inv.slots.forEach((q, slot) => { if (q) bag.push([slot, q.id, q.n]); });
    const mine = this.railNet.parcels.filter(q => q.owner === me);
    c.send({ t: 'shipDialog', x, y, z, station: L.stations[i].name, line: L.name, xu: p.wallet.xu || 0, dests, bag,
      ready: mine.filter(q => q.line === L.id && q.to === i && now >= q.arrive).map(q => ({ id: q.id, from: nameOf(q.line, q.from), items: q.items.map(it => [it.id, it.n]) })),
      moving: mine.filter(q => now < q.arrive).map(q => ({ id: q.id, from: nameOf(q.line, q.from), to: nameOf(q.line, q.to), in: Math.ceil(q.arrive - now), items: q.items.map(it => [it.id, it.n]) })) });
  };
  P.shipOp = async function (c, m) {
    const p = c.player; if (!p || p.dead || !this.railNet) return;
    const x = m.x | 0, y = m.y | 0, z = m.z | 0;
    if (Math.hypot(p.pos[0] - x - 0.5, p.pos[2] - z - 0.5) > 8 || (await this.blockAt(p.dim, x, y, z)) !== ID.ship_counter) return this.trainToast(c, 'Đứng gần Quầy Gửi Hàng mới gửi hoặc nhận được hàng.');
    const at = this.shipStationAt(x, z); if (!at) return this.trainToast(c, 'Quầy này không thuộc ga nào.');
    const { L, i } = at, now = this.trainNow(), me = ownerOf(c);
    if (m.op === 'send') {
      const to = m.to | 0, slot = m.slot | 0, q = p.inv.slots[slot]; if (to === i || !L.stations[to]) return this.trainToast(c, 'Chọn một ga khác của tuyến để gửi tới.');
      const n = Math.max(1, Math.min(q ? q.n : 0, m.n | 0 || (q ? q.n : 0))); if (!q || !n) return this.trainToast(c, 'Ô đồ đó trống.');
      const d = Math.abs(L.stations[to].s - L.stations[i].s), fee = shipFee(d, n), eta = shipEta(L.tt, now, i, to);
      if (!eta) return this.trainToast(c, 'Chưa có chuyến tàu nào chở hàng đi ga đó.');
      if ((p.wallet.xu || 0) < fee) return this.trainToast(c, `Không đủ tiền: cước ${fee} xu.`);
      p.wallet.xu -= fee; const item = { id: q.id, n, ...(q.d ? { d: q.d } : {}) }; q.n -= n; if (q.n <= 0) p.inv.slots[slot] = null;
      this.railNet.parcels.push({ id: 'p' + this.railNet.parcelSeq++, owner: me, line: L.id, from: i, to, items: [item], fee, sent: now, k: eta.k, depart: eta.depart, arrive: eta.arrive });
      this.trainsDirty = true; this.sendInv(c); this.invDirty = true; c.send({ t: 'wallet', wallet: p.wallet }); this.sendStat(c);
      c.send({ t: 'toast', key: `Đã gửi ${n} ${(ITEMS[q.id] || {}).vi || 'món'} tới ${L.stations[to].name}: cước ${fee} xu. Hàng đi chuyến tàu kế, tới nơi sau khoảng ${Math.ceil(eta.arrive - now)} giây.` });
      return this.shipOpen(c, x, y, z);
    }
    if (m.op === 'collect') {
      const pr = this.railNet.parcels.find(q => q.id === String(m.id) && q.owner === me); if (!pr) return;
      if (pr.line !== L.id || pr.to !== i) return this.trainToast(c, `Hàng này gửi tới ${(this.lines.find(q => q.id === pr.line) || L).stations[pr.to].name}, hãy nhận ở quầy ga đó.`);
      if (now < pr.arrive) return this.trainToast(c, 'Tàu chở hàng chưa tới ga.');
      for (const it of pr.items) { const left = addItem(p.inv, it.id, it.n, it.d); it.n = left; }
      pr.items = pr.items.filter(it => it.n > 0); const all = !pr.items.length; if (all) this.railNet.parcels.splice(this.railNet.parcels.indexOf(pr), 1);
      this.trainsDirty = true; this.sendInv(c); this.invDirty = true; c.send({ t: 'toast', key: all ? 'Đã nhận hàng.' : 'Túi đồ đầy: phần còn lại vẫn ở quầy.' });
      return this.shipOpen(c, x, y, z);
    }
  };
  P.parcelsTick = function (now) {   // tell the sender when goods reach the destination counter
    for (const q of this.railNet.parcels) if (!q.told && now >= q.arrive) { q.told = true; this.trainsDirty = true; const oc = [...this.conns.values()].find(o => o.player && ownerOf(o) === q.owner); const L = this.lines.find(l => l.id === q.line); if (oc && L) oc.send({ t: 'toast', key: `Hàng của bạn đã tới ${L.stations[q.to].name}: nhận ở Quầy Gửi Hàng.` }); }
  };

  // ---- tickets and the Trưởng Ga -------------------------------------------------------------------------------------
  // v7 lays the village line and the capital line as two lines (ACCEPT-M6 §3.5; one through line needs new track: v8):
  // where a station of another line stands within 400 m, the Trưởng Ga and the arrival say where to change
  P.transfersAt = function (L, i) {
    const S = L.stations[i], out = [];
    for (const M of this.lines || []) if (M !== L) M.stations.forEach((T, j) => {
      const d = Math.hypot(T.x - S.x, T.z - S.z); if (d > 400) return;
      // with the air route (M7): only the nearest station of the other line, toward places clearly further than it
      const air = L.air || M.air, dd = k => Math.hypot(M.stations[k].x - S.x, M.stations[k].z - S.z);
      if (air && M.stations.some((q, k) => k !== j && dd(k) < d)) return;
      const far = M.stations.map((q, k) => k).filter(k => k !== j && (!air || dd(k) > d + 150)).map(k => M.stations[k].name); if (!far.length) return;
      out.push({ line: M.id, st: j, name: T.name, d: Math.round(d), dir: compass(T.x - S.x, T.z - S.z), to: far });
    });
    return out;
  };
  P.transferText = function (L, i) { return this.transfersAt(L, i).map(q => `Đi ${q.to.join(', ')}: đổi tàu ở ${q.name}, đi bộ ${q.d} m về hướng ${q.dir}.`).join(' '); };
  P.masterDefs = function () {
    if (this._masters) return this._masters; const out = (this._masters = []); for (const L of this.lines || []) L.stations.forEach((st, i) => out.push({ id: `npc_stationmaster_${L.id}_${i}`, name: L.air ? 'Trưởng Bến ' + st.name.replace(/^Bến Bay /, '') : masterName(st.name), job: 'stationmaster', age: 48, sex: (i + L.id.length) & 1 ? 'f' : 'm', look: (i * 37 + L.id.length * 11) & 1023, nation: st.site === 'town0' ? 'xich_thach' : 'dai_phong', line: L, st: i, pos: st.master, yaw: st.yaw }));
    return out;
  };
  P.ticketsFor = function (c, L, from) {
    const p = c.player, rep = this.repOf ? this.repOf(p, L.stations[from].site === 'town0' ? 'xich_thach' : 'dai_phong', L.stations[from].site) : 0;
    return L.stations.map((st, i) => { if (i === from) return null; const d = Math.abs(st.s - L.stations[from].s), base = ticketPrice(d) * (L.air ? 2 : 1), price = rep >= 30 ? Math.ceil(base * 0.9) : base; return { to: i, name: st.name, d: Math.round(d), price }; }).filter(Boolean);
  };
  P.nextDeparture = function (L, from) {
    const now = this.trainNow(); let best = null;
    for (let k = 0; k < L.tt.N; k++) for (let dt = 0; dt < L.tt.C; dt += 2) { const st = trainAt(L.tt, k, now + dt); if (st.stop === from) { if (!best || dt < best) best = dt; break; } }
    return best;
  };
  P.buyTicket = function (c, m) {
    const p = c.player, def = this.masterDefs().find(d => d.line.id === m.line && Math.hypot(d.pos[0] - p.pos[0], d.pos[2] - p.pos[2]) < 6);
    if (!def) return this.trainToast(c, 'Hãy tới gặp Trưởng Ga để mua vé.');
    const offer = this.ticketsFor(c, def.line, def.st).find(o => o.to === (m.to | 0)); if (!offer) return null;
    if ((p.wallet.xu || 0) < offer.price) return this.trainToast(c, `Không đủ tiền: vé ${offer.price} xu.`);
    p.wallet.xu -= offer.price; p.ticket = { line: def.line.id, from: def.st, to: offer.to, price: offer.price };
    c.send({ t: 'wallet', wallet: p.wallet }); this.sendStat(c); this.invDirty = true;
    c.send({ t: 'toast', key: `Đã mua vé ${def.line.stations[def.st].name} → ${offer.name}: ${offer.price} xu. ${def.line.air ? 'Lên khí cầu khi nó đáp xuống bến.' : 'Lên tàu khi tàu đỗ ở ga.'}` });
    return p.ticket;
  };
  wrap('onTalk', async function (o, c, m) {
    const def = typeof m.id === 'string' && m.id.startsWith('npc_stationmaster_') ? this.masterDefs().find(d => d.id === m.id) : null;
    if (!def) return o.call(this, c, m);
    const p = c.player; if (!p || p.dead) return; if (Math.hypot(def.pos[0] - p.pos[0], def.pos[2] - p.pos[2]) > 6) return c.send({ t: 'toast', key: 'Bạn đứng quá xa để nói chuyện.' });
    const nx = this.nextDeparture(def.line, def.st), main = this.availableMain && p.quests ? this.availableMain(p, 'stationmaster') : [], cur = p.quests && p.quests.active.find(q => q.id === 'main3');
    const text = main.length ? main[0].intro : cur && cur.state === 'active' ? `${cur.title}: việc tiếp theo là ${describeStep(cur.steps[Math.min(cur.step, cur.steps.length - 1)]).toLowerCase()}.`
      : def.line.air ? (nx === 0 ? 'Khí cầu đang đậu trên bãi, mua vé rồi lên ngay kẻo nó cất cánh!' : `Chuyến bay tới đáp xuống sau khoảng ${Math.ceil((nx || 0) / 10) * 10} giây. Khí cầu đậu 40 giây, quay mũi rồi cất cánh.`)
      : nx === 0 ? 'Tàu đang đỗ ở ga, mua vé rồi lên ngay kẻo lỡ chuyến!' : `Chuyến tới vào ga sau khoảng ${Math.ceil((nx || 0) / 10) * 10} giây. Tàu đỗ 40 giây rồi chạy.`;
    c.send({ t: 'stationDialog', id: def.id, name: def.name, line: def.line.id, lineName: def.line.name, station: def.line.stations[def.st].name, transfer: this.transferText(def.line, def.st), xu: p.wallet.xu || 0, offers: this.ticketsFor(c, def.line, def.st), next: nx, ticket: p.ticket || null, text,
      timetable: this.timetableFor(def.line, def.st, 4), talk: def.line.air ? AIR_TALK : MASTER_TALK, air: !!def.line.air, main: main.map(d => ({ id: d.id, title: d.title, desc: d.intro, steps: d.steps.map(describeStep), reward: d.reward })) });
    if (this.questEvent) this.questEvent(c, { type: 'talk', npc: def.id, role: 'stationmaster' });
  });
  wrap('storyEntries', function (o, c, list, info, withInfo) {
    if (o) o.call(this, c, list, info, withInfo);
    const p = c.player; if (!p || p.dim !== OVERWORLD) return;
    for (const d of this.masterDefs()) {
      if (Math.hypot(d.pos[0] - p.pos[0], d.pos[2] - p.pos[2]) > 72) continue;
      list.push([d.id, +d.pos[0].toFixed(2), +d.pos[1].toFixed(2), +d.pos[2].toFixed(2), +d.yaw.toFixed(2), 0, 0]);
      c.npcSeen ||= new Set(); if (withInfo || !c.npcSeen.has(d.id)) { c.npcSeen.add(d.id); info.push([d.id, d.name, d.job, d.age, d.sex, d.look, d.nation]); }
    }
  });
  wrap('sendNpcs', function (o) {   // the npc list goes out only where towns exist: stations stand outside them
    if (o && this.towns) return o.call(this);
    for (const c of this.conns.values()) { if (!c.player) continue; const list = [], info = []; this.storyEntries(c, list, info, false); if (list.length || c.hadNpcs) { c.send({ t: 'npcs', list, info }); c.hadNpcs = list.length > 0; } }
  });
  void JOBS;

  // ---- M6: the timetable, the Trưởng Ga's talk and chapter 3, the schedule board ----------------------------------------------
  // the next departures from station `from` of line L: [{ in (s), to (next stop name), arr: [[station name, in (s)], ...] }]
  P.timetableFor = function (L, from, n = 4) {
    const now = this.trainNow(), tt = L.tt, ph = tt.phases, out = [];
    for (let j = 0; j < ph.length; j++) {
      const p = ph[j]; if (p.kind !== 'dwell' || p.at !== from) continue;
      const dep = p.t0 + p.T, arr = []; let t = dep;
      for (let k = 1; k < ph.length && arr.length < L.stations.length - 1; k++) { const q = ph[(j + k) % ph.length]; if (q.kind === 'run') { t += q.T; arr.push([L.stations[q.to].name, q.to]); arr[arr.length - 1].push(t - dep); } else t += q.T; if (q.kind === 'dwell' && q.at === from) break; }
      for (let k = 0; k < tt.N; k++) { const u = ((now + k * tt.headway) % tt.C + tt.C) % tt.C; let w = dep - u; while (w < 0) w += tt.C; for (let r = 0; r <= Math.ceil(n / tt.N); r++) out.push({ in: Math.round(w + r * tt.C), to: arr[0] ? arr[0][0] : '', arr: arr.map(a => [a[0], Math.round(w + r * tt.C + a[2])]) }); }
    }
    return out.sort((a, b) => a.in - b.in).slice(0, n);
  };
  const MASTER_TALK = [
    'Tàu dừng ở ga bốn mươi giây. Lên chậm là đứng nhìn khói đấy.',
    'Đường ray này đặt qua cầu cạn, đi êm như thuyền. Ngồi gần cửa sổ mà ngắm.',
    'Hồi trước ở Hẻm Đá Son có một vòng ray cổ. Đêm đêm người ta vẫn nghe còi tàu hú dưới đó, dù chuyến cuối đã đi từ đời ông tôi.',
    'Muốn tự chạy tàu thì đặt hai Nhà Ga cạnh ray, gắn Bảng Lịch Trình lên đầu tàu, Cửa Bốc Dỡ cạnh rương ở ga. Tàu tự đi, tự chờ, tự dỡ.',
    'Kinh Thành Gió Lộng có ga ngay trước cổng thành. Hỏi tôi chỗ đổi tàu, tôi chỉ cho.',
    'Vé rẻ thôi: hai xu cộng mỗi trăm mét một xu. Ai được dân quý thì tôi bớt cho.',
  ];
  const AIR_TALK = [
    'Khí cầu đậu trên bãi bốn mươi giây, quay mũi về hướng bay rồi mới cất cánh. Ngồi yên trong khoang, đừng thò tay ra ngoài.',
    'Từ trên cao nhìn xuống, ruộng lúa Làng Gió như bàn cờ xanh. Còn Kinh Thành thì mái ngói lấp lánh như vảy rồng.',
    'Vé bay đắt gấp đôi vé tàu, nhưng không phải vòng qua Đá Son.',
    'Phi công bảo gặp đảo trời là bay vòng, không ai dại gì chui dưới bụng đảo: đá rơi như mưa.',
    'Ngày xưa có một chiếc khí cầu rơi ngoài đồng, giờ chỉ còn cái xác vải rách. Từ đó tụi tôi kiểm tra Lõi Neo mỗi sáng.',
  ];
  P.mainMasterPos = function () { const d = this.masterDefs().find(q => q.line.id === 'line_lang_gio' && q.st === 0) || this.masterDefs()[0]; return d ? d.pos.slice() : null; };
  P.questMainSetup = function (c, q) {   // a world without the NPC line: the ride of chapter 3 counts as done
    for (const st of q.steps) if (st.type === 'ride' && !(this.lines || []).some(L => L.id === st.line)) st.prog = st.n;
  };
  const wrapMark = P.questMarkLairs;
  P.questMarkLairs = function (c) {   // the tracker points at the station to board from
    if (wrapMark) wrapMark.call(this, c);
    for (const q of c.player.quests.active) for (const st of q.steps) if (st.type === 'ride' && !st.mark) { const L = (this.lines || []).find(l => l.id === st.line); if (L) st.mark = L.stations[st.to === 0 ? 1 : 0].board.slice(); }
  };
  const wrapMarks = P.storyMarks;
  P.storyMarks = async function (c) {   // '!' over the Trưởng Ga of Ga Làng Gió when chapter 3 waits there
    const out = wrapMarks ? await wrapMarks.call(this, c) : [], p = c.player;
    if (p && p.quests && this.availableMain && this.availableMain(p, 'stationmaster').length) { const d = this.masterDefs().find(q => q.line.id === 'line_lang_gio' && q.st === 0); if (d) out.push([d.id, '!', +d.pos[0].toFixed(1), +d.pos[1].toFixed(1), +d.pos[2].toFixed(1)]); }
    return out;
  };
  P.trainTrip = function (t) {   // a timetable loop is done: chapter 3 counts it when goods were carried
    const S = t.sched, carried = (S.carried || 0) - (S.carriedAt || 0); S.carriedAt = S.carried || 0;
    const oc = t.owner && [...this.conns.values()].find(o => o.key === t.owner && o.player);
    if (oc && this.questEvent) this.questEvent(oc, { type: 'train', op: 'trip', cargo: carried > 0 });
  };
  P.bogeyNear = async function (x, y, z) { for (let dy = 0; dy >= -3; dy--) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (isBogey(await this.blockAt(OVERWORLD, x + dx, y + dy, z + dz))) return true; return false; };
  P.schedAllowed = function (c, t) { const p = c.player; if (c.trainRide && c.trainRide.id === t.id) return true; const o = this.trainPoses(t)[0]; return !!o && Math.hypot(o.x - p.pos[0], o.z - p.pos[2]) < 40; };
  P.sendSched = function (c, t, note) {
    const S = t.sched, stations = this.railNet.stations.filter(q => q.path >= 0).sort((a, b) => (a.path === t.path ? -1 : 0) - (b.path === t.path ? -1 : 0) || a.path - b.path || a.s - b.s).map(q => ({ id: q.id, name: q.name }));
    c.send({ t: 'schedDialog', id: t.id, name: t.name || 'Tàu', steps: S.steps, stations, state: S.state, i: S.i, at: S.at ? (stations.find(q => q.id === S.at) || {}).name || null : null, trips: S.trips || 0, carried: S.carried || 0, wagon: t.cars.reduce((a, q) => a + (q.slots ? q.slots.length : 0), 0), note: note || null });
  };
  // the Bảng Lịch Trình of an NPC station shows the line's timetable; a board of the player's: the nearest train's schedule
  P.scheduleBoard = function (c, x, y, z) {
    const p = c.player, L = this.railGuard(p.dim, x, y, z);
    if (L) { const line = this.lines.find(q => q.id === L.id), st = line && line.stations.map((s, i) => [Math.hypot(s.x - x, s.z - z), i]).sort((a, b) => a[0] - b[0])[0][1]; if (line) return c.send({ t: 'schedDialog', npc: true, line: line.id, lineName: line.name, station: line.stations[st].name, timetable: this.timetableFor(line, st, 6) }); }
    let best = null, bd = 96; for (const t of this.trains.values()) { if (t.kind !== 'player') continue; const o = this.trainPoses(t)[0]; if (!o) continue; const d = Math.hypot(o.x - p.pos[0], o.z - p.pos[2]); if (d < bd) { bd = d; best = t; } }
    if (!best) return this.trainToast(c, 'Không có tàu nào của bạn trong vòng 96 m. Ghép tàu có Bảng Lịch Trình trước.');
    if (Math.hypot(this.trainPoses(best)[0].x - p.pos[0], this.trainPoses(best)[0].z - p.pos[2]) >= 40) return this.trainToast(c, 'Tàu gần nhất ở xa quá. Lại gần tàu (dưới 40 m) để sửa lịch.');
    return this.sendSched(c, this.schedFill(best));
  };

  // ---- the tick ------------------------------------------------------------------------------------------------------
  P.tickTrains = function (dt) {
    const now = this.trainNow(), players = [...this.conns.values()].filter(c => c.player && !c.player.dead && c.player.dim === OVERWORLD);
    // NPC lines: abstract far away, a body near a player or with riders
    for (const L of this.lines) for (let k = 0; k < L.tt.N; k++) {
      const key = `npc:${L.id}:${k}`, st = trainAt(L.tt, k, now); let b = this.npcBodies.get(key);
      const at = L.path.at(st.s), R = L.air ? NEAR_AIR : NEAR, near = players.some(c => Math.hypot(c.player.pos[0] - at[0], c.player.pos[2] - at[2]) < R);
      if (!near && !(b && b.riders.size)) { if (b) this.npcBodies.delete(key); continue; }
      if (!b) { b = { id: key, kind: L.air ? 'air' : 'npc', s: st.s, v: st.v, ori: L.tt.ori, cars: L.cars, riders: new Map(), npc: { line: L, k, stop: st.stop, path: L.path }, model: L.air ? 'air' : 'npc' }; this.npcBodies.set(key, b); b.born = now; }
      // autopilot: drive to where the timetable puts the train at the end of this step
      if (b.born === now || Math.abs(st.s - b.s) > 40) { b.s = st.s; b.v = st.v; }   /* born, or the clock jumped (a debug tool, a host's clock): be where the timetable says */ else { b.v = Math.max(st.v - 3, Math.min(st.v + 3, (st.s - b.s) / dt)); b.s += b.v * dt; }   /* the speed that reaches the timetable's place, at most 3 m/s off its speed */ if (st.stop >= 0 && Math.abs(st.s - b.s) < 0.5) { b.s = st.s; b.v = 0; }
      b.ori = L.tt.ori; /* push-pull: the cars keep their order and the train backs out of a terminus */ const was = b.npc.stop; b.npc.stop = st.stop; b.npc.parked = !!st.parked; b.npc.next = st.next; b.npc.dir = st.dir; b.npc.leave = st.leave;
      if (st.stop >= 0 && was !== st.stop) this.npcArrived(b, st.stop);
      if (st.stop < 0) for (const [cid] of b.riders) { const rc = this.conns.get(cid); if (rc && rc.player.trip) rc.player.trip.next = st.next; }
    }
    this.parcelsTick(now);
    // player trains and vehicles
    const phys = !!this.world.trainPhysics;
    for (const t of this.trains.values()) {
      if (t.kind === 'raft') { this.tickRaft(t, dt); continue; }
      const Pth = pathOf(this, t); if (!Pth) continue;
      if (t.derailed) { t.v = 0; continue; }
      let want = 0;
      const rider = [...t.riders.keys()].map(id => this.conns.get(id)).find(oc => oc && oc.vin);
      if (t.kind === 'cart') want = rider ? rider.vin.f * 8 : t.v * 0.98;
      else if (t.sched.steps.length) { const gen = this.railGen; want = this.schedSpeed(t, Pth, dt, now); if (gen !== this.railGen) continue; }   // a switch was thrown for it: the paths are new, start over next tick
      else if (rider && t.riders.get(rider.id) && t.cars[t.riders.get(rider.id).car].seats[t.riders.get(rider.id).seat]?.[3]) want = rider.vin.f * P_VMAX;
      // signals: stop short of a signal whose section ahead holds another train
      const sig = this.signalStop(t, Pth, want); if (sig !== null) { const d = (sig - t.s) * Math.sign(t.v || want || 1); if (d > 0) want = Math.sign(want) * Math.min(Math.abs(want), Math.sqrt(2 * P_ACC * Math.max(0, d - 1))); }
      // curves: the autopilot keeps under the lateral limit; with real physics nothing does
      const k = curvature(Pth, t.s + Math.sign(want || t.v) * 6), vc = k > 1e-4 ? Math.sqrt(LAT_MAX / k) : 99;
      if (!phys && Math.abs(want) > vc) want = Math.sign(want) * vc;
      const acc = t.kind === 'cart' ? 4 : P_ACC; t.v += Math.max(-acc * dt, Math.min(acc * dt, want - t.v));
      if (phys) { const pt = carPoses(Pth, t.s, t.ori, t.cars.slice(0, 1))[0]; t.v -= 9.8 * Math.sin(pt.pitch) * Math.sign(t.ori) * dt * 0.5; }
      const s1 = Math.max(0, Math.min(Pth.len, t.s + t.v * dt)); if (s1 === 0 || s1 === Pth.len) t.v = 0; t.s = s1;
      if (phys && Math.abs(t.v) > 0.5) { const kk = curvature(Pth, t.s); if (t.v * t.v * kk > LAT_MAX * 1.6) { t.derailed = true; t.v = 0; this.trainEvent(t, `${t.name || 'Tàu'} trật bánh ở khúc cua!`); } }
      t.pos = Pth.at(t.s);
    }
    if (phys) this.trainCollisions();
    // the riders ride along (the server's idea of where they are, for saves and for everyone else)
    for (const t of [...this.trains.values(), ...this.npcBodies.values()]) for (const [cid, r] of t.riders) { const rc = this.conns.get(cid); if (!rc || !rc.player) { t.riders.delete(cid); continue; } const q = seatPos(this, t, r.car, r.seat); if (q) rc.player.pos = q; }
    if ((this.ioT = (this.ioT || 0) + dt) >= DT_IO && !this.ioBusy) { this.ioT = 0; this.ioBusy = true; this.trainIO().catch(e => this.log('error', 'trains io: ' + e.message)).finally(() => { this.ioBusy = false; }); }
  };
  // arrivals of an NPC train: riders whose ticket ends here get off on the platform
  P.npcArrived = function (b, stop) {
    for (const [cid] of [...b.riders]) { const rc = this.conns.get(cid); if (!rc || !rc.player) continue; const tr = rc.player.trip; if (tr) tr.next = stop; if (tr && tr.to === stop) { const st = b.npc.line.stations[stop]; this.trainAlight(rc, st.board); rc.send({ t: 'toast', key: `Đã tới ${st.name}. ${this.transferText(b.npc.line, stop)}`.trim() }); if (this.questEvent) this.questEvent(rc, { type: 'ride', line: b.npc.line.id, to: stop, from: tr.from }); } }
  };
  function curvature(Pth, s) { const a = Pth.yaw(s - 2, 1), b = Pth.yaw(s + 2, 1); let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) / 4; }
  // the speed the schedule asks for now (and the step machine: run -> wait -> next)
  P.schedSpeed = function (t, Pth, dt, now) {
    const S = t.sched, step = S.steps[S.i % S.steps.length], st = this.railNet.stations.find(q => q.id === step.station && q.path >= 0);
    if (!st) { S.i = (S.i + 1) % S.steps.length; return 0; }
    if (st.path !== t.path && S.state !== 'wait') { if (!this.routeTo(t, st)) { S.i = (S.i + 1) % S.steps.length; S.state = 'run'; S.at = null; } return 0; }   // a stop on another line of track: throw the switch that joins it (W-5.4)
    const L = totalLen(t.cars), target = st.s + t.ori * L / 2;
    if (S.state === 'idle' || S.state === 'run') {
      S.state = 'run'; const d = target - t.s;
      if (Math.abs(d) < 0.08 && Math.abs(t.v) < 0.3) { t.s = target; t.v = 0; S.state = 'wait'; S.since = now; S.moved = now; S.at = st.id; return 0; }
      return Math.sign(d) * Math.min(P_VMAX, Math.sqrt(2 * P_ACC * Math.abs(d)) * 0.92 + 0.15);
    }
    if (S.state === 'wait') {
      const w = step.wait, slots = t.cars.flatMap(q => q.slots || []), full = slots.length && slots.every(s => s && s.n >= (ITEMS[s.id].stack || 99)), empty = slots.every(s => !s), idle = now - (S.moved || S.since) > 3;
      const done = w === 'full' ? full || idle : w === 'empty' ? empty || idle : now - S.since >= +w;
      if (done && now - S.since >= 1) { S.i = (S.i + 1) % S.steps.length; S.state = 'run'; S.at = null; S.trips = (S.trips || 0) + (S.i === 0 ? 1 : 0); if (S.i === 0) this.trainTrip(t); }
      return 0;
    }
    return 0;
  };
  // loaders at stations move items between their chest and the waiting train (async: chests come from the store)
  P.trainIO = async function () {
    const now = this.trainNow();
    for (const t of this.trains.values()) {
      const S = t.sched; if (!S || S.state !== 'wait' || !S.at) continue;
      const slots = t.cars.flatMap(q => q.slots || []); if (!slots.length) continue;
      const inv = { slots }; let moved = 0;
      for (const L of this.railNet.loaders) {
        if (L.station !== S.at || !L.chest) continue;
        const key = `${OVERWORLD}/${L.chest.join(',')}`, box = await this.container(key, 'chest');
        let budget = 32;
        const [from, to] = L.mode === 'load' ? [box, inv] : [inv, box];
        for (let i = 0; i < from.slots.length && budget > 0; i++) {
          const s = from.slots[i]; if (!s) continue; const n = Math.min(s.n, budget), left = addItem(to, s.id, n, s.d); const k = n - left; if (!k) continue;
          s.n -= k; if (!s.n) from.slots[i] = null; budget -= k; moved += k;
        }
        this.containerDirty(key);
        if (budget < 32 && now - (L.fxAt || -9) > 0.6) {   // the client shows a few items flying between the chest and the wagon
          L.fxAt = now;
          const ci = Math.max(0, t.cars.findIndex(q => q.slots && q.slots.length)), o = this.trainPoses(t)[ci], wq = o ? carPoint(o, 0, 2.2, 0) : null, cq = [L.chest[0] + 0.5, L.chest[1] + 0.8, L.chest[2] + 0.5], it = (from.slots.find(Boolean) || to.slots.find(Boolean) || {}).id;
          if (wq && it) for (const oc of this.conns.values()) if (oc.player && Math.hypot(oc.player.pos[0] - cq[0], oc.player.pos[2] - cq[2]) < 64) oc.send({ t: 'loadFx', from: L.mode === 'load' ? cq : wq, to: L.mode === 'load' ? wq : cq, id: it });
        }
        // write the wagon slots back to their cars
        let o = 0; for (const car of t.cars) if (car.slots) for (let j = 0; j < car.slots.length; j++) car.slots[j] = slots[o++];
        L.moved = (L.moved || 0) + 0;
      }
      if (moved) { S.moved = now; S.carried = (S.carried || 0) + moved; this.trainsDirty = true; }
    }
    // signal lamps show their section (red while a train holds it)
    for (const sg of this.railNet.signals) { const red = this.sectionBusy(sg, null); if (red !== !!sg.red) { sg.red = red; const c0 = { player: null, send() {} }; await this.setBlock(c0, sg.pos[0], sg.pos[1], sg.pos[2], red ? ID.signal_red : ID.signal, undefined, true); } }
  };
  // the section a signal guards: from it to the next signal (or the path's end) in each direction of travel
  P.sectionBusy = function (sg, except, dir = 0) {
    if (sg.path < 0) return false; const sigs = this.railNet.signals.filter(q => q.path === sg.path).map(q => q.s).sort((a, b) => a - b), Pth = this.railPaths[sg.path].path;
    const hiEnd = sigs.find(s => s > sg.s + 0.5) ?? Pth.len, loEnd = [...sigs].reverse().find(s => s < sg.s - 0.5) ?? 0;
    const [lo, hi] = dir > 0 ? [sg.s, hiEnd] : dir < 0 ? [loEnd, sg.s] : [loEnd, hiEnd];
    for (const t of this.trains.values()) { if (t === except || t.path !== sg.path) continue; const L = totalLen(t.cars), a = Math.min(t.s, t.s - t.ori * L), b = Math.max(t.s, t.s - t.ori * L); if (b >= lo && a <= hi) return true; }
    return false;
  };
  P.signalStop = function (t, Pth, want = 0) {
    const dir = Math.sign(t.v) || Math.sign(want); if (!dir) return null;
    const L = totalLen(t.cars), front = dir === t.ori ? t.s : t.s - t.ori * L; let best = null;
    for (const sg of this.railNet.signals) { if (sg.path !== t.path) continue; const d = (sg.s - front) * dir; if (d < 0.5 || d > 12 + 0.6 * t.v * t.v / P_ACC) continue; /* beyond braking distance and a margin */ if (this.sectionBusy(sg, t, dir)) { const at = t.s + (sg.s - front) - dir * 1; if (best === null || Math.abs(at - t.s) < Math.abs(best - t.s)) best = at; } }
    void Pth; return best;
  };
  P.trainCollisions = function () {
    const list = [...this.trains.values()].filter(t => t.path >= 0 && t.kind !== 'raft');
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; if (a.path !== b.path) continue;
      const ra = [Math.min(a.s, a.s - a.ori * totalLen(a.cars)), Math.max(a.s, a.s - a.ori * totalLen(a.cars))], rb = [Math.min(b.s, b.s - b.ori * totalLen(b.cars)), Math.max(b.s, b.s - b.ori * totalLen(b.cars))];
      if (ra[1] >= rb[0] && rb[1] >= ra[0] && Math.abs(a.v - b.v) > 0.5) { a.crashed = b.crashed = true; a.v = b.v = 0; this.trainEvent(a, 'Hai tàu đâm nhau!'); }
    }
  };
  P.trainEvent = function (t, text) { for (const c of this.conns.values()) if (c.player) { const q = t.pos || [0, 0, 0]; if (Math.hypot(c.player.pos[0] - q[0], c.player.pos[2] - q[2]) < SEND_R) c.send({ t: 'toast', key: text }); } this.trainsDirty = true; };
  // Bè Tre: W/S paddle, A/D turn, only on water (a cached column says so; an unknown one stops it)
  P.tickRaft = function (t, dt) {
    const rid = [...t.riders.keys()][0], rc = rid !== undefined && this.conns.get(rid), vin = rc && rc.vin;
    if (vin) t.yaw += vin.s * 1.4 * dt;
    const want = vin ? vin.f * 4.5 : 0; t.v += Math.max(-3 * dt, Math.min(3 * dt, want - t.v));
    const nx = t.pos[0] + Math.cos(t.yaw) * t.v * dt, nz = t.pos[2] + Math.sin(t.yaw) * t.v * dt, wy = Math.floor(t.pos[1]);
    const peek = (x, y, z) => { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), col = this.cols.get(`${OVERWORLD}/${cx},${cz}`) || this.cols.get(`${cx},${cz}`); return col ? col.data[idx(Math.floor(x) - cx * CW, y, Math.floor(z) - cz * CW)] : -1; };
    const ahead = peek(nx + Math.cos(t.yaw) * 1.2 * Math.sign(t.v || 1), wy, nz + Math.sin(t.yaw) * 1.2 * Math.sign(t.v || 1));
    if (ahead === ID.water || ahead === -2) { t.pos[0] = nx; t.pos[2] = nz; } else t.v = 0;
  };

  // ---- to the clients ------------------------------------------------------------------------------------------------
  P.sendTrains = function () {
    const all = [...this.npcBodies.values(), ...this.trains.values()];
    for (const c of this.conns.values()) {
      const p = c.player; if (!p || p.dim !== OVERWORLD) continue; const list = [];
      for (const t of all) {
        const poses = this.trainPoses(t); if (!poses.length) continue; const o = poses[0];
        if (Math.hypot(o.x - p.pos[0], o.z - p.pos[2]) > (t.kind === 'air' ? SEND_R_AIR : SEND_R) && !t.riders.has(c.id)) continue;
        const key = t.model || t.id + ':' + (t.cars.length + ':' + t.cars.reduce((a, q) => a + q.blocks.length, 0));
        if (!(c.tmodels ||= new Set()).has(key)) { c.tmodels.add(key); c.send({ t: 'tmodel', key, cars: t.cars.map(q => ({ len: q.len, blocks: q.blocks, seats: q.seats, raft: !!q.raft })) }); }
        list.push({ id: t.id, key, kind: t.kind, v: +t.v.toFixed(2), stop: t.npc ? t.npc.stop : t.sched && t.sched.state === 'wait' ? 1 : -1, poses: poses.map(q => [+q.x.toFixed(3), +q.y.toFixed(3), +q.z.toFixed(3), +q.yaw.toFixed(4), +q.pitch.toFixed(4)]), name: t.npc ? t.npc.line.name : t.name || null, derailed: !!t.derailed, ld: t.kind === 'player' ? loadOf(t) : undefined });
      }
      if (list.length || c.hadTrains) { c.send({ t: 'trains', list, at: this.trainNow() }); c.hadTrains = list.length > 0; }
    }
  };
}

// a player train's load for the client's wagons: per car [fill 0..1, the item most of it is] (null for a car without chests)
function loadOf(t) {
  if (!t.cars.some(q => q.slots && q.slots.length)) return undefined;
  return t.cars.map(q => { if (!q.slots || !q.slots.length) return null; let n = 0, best = 0, bn = 0; const by = new Map(); for (const s of q.slots) if (s) { n += s.n; const c = (by.get(s.id) || 0) + s.n; by.set(s.id, c); if (c > bn) { bn = c; best = s.id; } } return [+(n / (q.slots.length * 64)).toFixed(3), best]; });
}
// the cells the rail ruler lays from a to b: along the longer axis, a curve, along the other; rail_up where it climbs
export function rulerCells(a, b) {
  const out = [], dx = b[0] - a[0], dz = b[2] - a[2], first = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z';
  let x = a[0], y = a[1], z = a[2]; const rise = b[1] - a[1]; let need = rise;
  const pts = []; const sx = Math.sign(dx), sz = Math.sign(dz);
  if (first === 'x') { while (x !== b[0]) { pts.push([x, z]); x += sx; } while (z !== b[2]) { pts.push([x, z]); z += sz; } } else { while (z !== b[2]) { pts.push([x, z]); z += sz; } while (x !== b[0]) { pts.push([x, z]); x += sx; } }
  pts.push([b[0], b[2]]);
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], pv = pts[i - 1], nx = pts[i + 1];
    const bd = nx ? (nx[0] > p[0] ? 'e' : nx[0] < p[0] ? 'w' : nx[1] > p[1] ? 's' : 'n') : null, ad = pv ? (pv[0] > p[0] ? 'e' : pv[0] < p[0] ? 'w' : pv[1] > p[1] ? 's' : 'n') : null;
    const A = ad || OPP[bd], Bd = bd || OPP[ad], straight = A === OPP[Bd];
    let up = null; if (straight && need !== 0 && i > 0 && i % 2 === 0) { if (need > 0) { up = Bd; out.push({ x: p[0], y, z: p[1], name: railName(A, Bd, up) }); y++; need--; continue; } y--; need++; up = A; }
    out.push({ x: p[0], y, z: p[1], name: railName(A, Bd, up) });
  }
  void ID; void CH; void SEA;
  return out;
}
