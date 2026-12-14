// M7 physics vehicles on the server (CONTENT §7, TDD §3 Body, ROADMAP M7).
//  · Lõi Neo: "Kích hoạt" floods the build from the core (face neighbours the player built, ≤ 2 048 blocks), takes it out of
//    the world and makes it a rigid body (vbody.js); "Hạ neo" snaps it to the nearest quarter turn and writes it back as blocks.
//  · Seats are mount points; the pilot seat's look is the vehicle's forward. Riders are moved by the server every tick and
//    their position packets are ignored (as on trains: the 'pos' handler answers, moveGrace on getting off).
//  · Fuel lives in the vehicle (≤ 400 per Bình Nhiên Liệu); a frozen build keeps it in a record of its core.
//  · Far bodies sleep (no player within NEAR and nobody on board); still bodies sleep too until something drives them.
//  · Bodies go to clients at 10 Hz within SEND_R ('vehicles'), the model once per client ('vmodel'); saved in 'vehicles'.
//   client -> server: vop {op: info | activate | anchor, x, y, z | id} · vclick {id, cell, sel} · vboard {id, seat?} ·
//                     valight · vctl {thr, steer, lift, pitch, roll, ap}
//   server -> client: vinfo {...} · vmodel {id, rev, cells, com, seats, kind} · vehicles {at, list} · vride {...} ·
//                     valight {pos} · vfx {k, at}
import { ID, BLOCKS, MACHINE, SOLID, KIND } from '../shared/blocks.js?v=20261214c';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261214c';
import { chunkKey } from '../shared/dimensions.js?v=20261214c';
import { ITEMS } from '../shared/data/items.js?v=20261214c';
import { MAX_BLOCKS, BUILDABLE, FUEL_ITEMS, PART_OF, KINDS, rotOffset, rotId, facingTurns, vehicleKind, isPart } from '../shared/vehicle-parts.js?v=20261214c';
import { VBody, planeAutopilot } from './vbody.js?v=20261214c';

export const NEAR = 160, SEND_R = 220, BOARD_R = 9, CEILING = 172;
const LOCKED = /^(rail|bogey|station|loader|signal|schedule|ship_counter|train_controls)/;
const D6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const quatY = k => { const a = (k * Math.PI) / 4; return [0, Math.sin(a), 0, Math.cos(a)]; };   // k quarter turns about +y
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 10000) / 10000;

export function installVehicles(Server) {
  const P = Server.prototype;
  const wrap = (name, f) => { const o = P[name]; P[name] = function (...a) { return f.call(this, o, ...a); }; };

  // ---- setup, save ------------------------------------------------------------------------------------------------
  wrap('openWorld', async function (o, id) { const w = await o.call(this, id); await this.vehiclesInit(); return w; });
  P.vehiclesInit = async function () {
    this.vehicles = new Map(); this.vehSeq = 1; this.vehCols = new Set();
    for (const k of await this.store.keys('vehicles', this.worldId + '/')) {
      const r = await this.store.get('vehicles', k); if (!r || !r.cells || r.core) continue;
      const v = this.makeVehicle(r.cells, r.dim, r.pos, r.q, { id: r.id, name: r.name, owner: r.owner, fuel: r.fuel });
      v.body.vel.set(r.vel || [0, 0, 0]); v.body.ang.set(r.ang || [0, 0, 0]);
      this.vehSeq = Math.max(this.vehSeq, (+String(r.id).replace(/\D/g, '') || 0) + 1);
    }
  };
  P.makeVehicle = function (cells, dim, pos, q, o = {}) {
    const body = new VBody(cells, { ceiling: CEILING });
    body.pos.set(pos); body.q.set(q); body.updateR(); body.fuel = Math.min(body.tank, o.fuel || 0);
    const id = o.id || 'v' + this.vehSeq++;
    const v = { id, dim, body, cells: body.cells, riders: new Map(), name: o.name || `${KINDS[body.kind].vi} ${this.vehicles.size + 1}`, owner: o.owner || null, rev: 1, dirty: true, kind: body.kind, ap: null };
    body.free = this.mode() === 'creative';
    this.vehicles.set(id, v); return v;
  };
  P.saveVehicles = async function (force) {
    if (!this.vehicles) return;
    const out = [];
    for (const v of this.vehicles.values()) if (v.dirty || force) { v.dirty = false; const b = v.body; out.push([`${this.worldId}/${v.id}`, { v: 1, id: v.id, dim: v.dim, name: v.name, owner: v.owner, kind: v.kind, cells: Array.from(v.cells), pos: Array.from(b.pos), q: Array.from(b.q), vel: Array.from(b.vel), ang: Array.from(b.ang), fuel: b.fuel }]); }
    if (out.length) await this.store.putMany('vehicles', out);
  };
  wrap('save', async function (o, force) { const r = await o.call(this, force); await this.saveVehicles(force); return r; });

  // ---- the build around a core ---------------------------------------------------------------------------------------
  // flood fill over face neighbours that a player placed (the cell differs from the generated terrain) and that can be part
  // of a vehicle. Returns { list: [[x, y, z, id]], core, error, left }
  // M8 (ACCEPT-M7 §3.7): a plain block (not a part) lying straight on untouched ground, on dry land, is a dock plank, a
  // slipway or a runway: it stays, and the fill does not go on through it (`left` counts them, the panel says so). Blocks
  // placed into water (a hull's floor on a lake bed) and blocks on other placed blocks (a plane's floor on a plank runway,
  // a hull on a stone slipway a player laid) still come along. A build whose Lõi Neo itself sits on the ground (a cart, a
  // boat built on the beach) is all on the ground: it comes along whole, as before (all = true).
  const onGround = (col, i0) => { const iB = i0 - CW * CW, g = col.base[iB]; return !!(g && g !== ID.water && SOLID[g] && col.data[iB] === g); };
  P.floodBuild = async function (dim, x, y, z, all = false) {
    const seen = new Set([`${x},${y},${z}`]), st = [[x, y, z]], list = []; let core = null, bad = null, left = 0;
    while (st.length) {
      const [a, b, c] = st.pop();
      const id = await this.blockAt(dim, a, b, c), cx = Math.floor(a / CW), cz = Math.floor(c / CW), col = await this.column(dim, cx, cz);
      if (!BUILDABLE(id) || b < 1 || b >= CH - 1) continue;
      const i0 = idx(a - cx * CW, b, c - cz * CW);
      if (col.base[i0] === id) continue;   // terrain and the world's own buildings never come along
      if (id === ID.anchor_core && !all && b > 1 && onGround(col, i0)) return this.floodBuild(dim, a, b, c, true);
      if (!all && b > 1 && !isPart(id) && col.base[i0] !== ID.water && onGround(col, i0)) { left++; continue; }
      if (list.length >= MAX_BLOCKS) return { list, core, error: `Công trình quá ${MAX_BLOCKS.toLocaleString('vi')} khối (có thể đang dính vào nhà hoặc tường khác).` };
      list.push([a, b, c, id]);
      if (id === ID.anchor_core) { if (core && (core[0] !== a || core[1] !== b || core[2] !== c)) return { list, core, error: 'Một công trình chỉ được có một Lõi Neo.' }; core = [a, b, c]; }
      if (id === ID.chest || id === ID.furnace || id === ID.da_dan_duong || MACHINE[id] || LOCKED.test(BLOCKS[id].id)) bad = BLOCKS[id].id;
      for (const [dx, dy, dz] of D6) { const k = `${a + dx},${b + dy},${c + dz}`; if (!seen.has(k)) { seen.add(k); st.push([a + dx, b + dy, c + dz]); } }
    }
    if (bad) return { list, core, left, error: `Tháo ${ITEMS[bad === 'chest' ? ID.chest : ID[bad]]?.vi || bad} ra khỏi công trình trước khi kích hoạt (rương, máy, ray không đi theo phương tiện).` };
    return { list, core, left, error: null };
  };
  const coreKey = (S, dim, p) => `${S.worldId}/core:${dim}/${p[0]},${p[1]},${p[2]}`;
  // many blocks at once: straight into the columns, one 'blocks' message per player (water comes back where it was)
  P.bulkSet = async function (dim, list) {
    const out = [];
    for (const [x, y, z, v] of list) {
      const cx = Math.floor(x / CW), cz = Math.floor(z / CW), i = idx(x - cx * CW, y, z - cz * CW), col = await this.column(dim, cx, cz), e = await this.editsOf(dim, cx, cz);
      const val = v === 0 && col.base[i] === ID.water ? ID.water : v;
      col.data[i] = val; if (col.base[i] === val) e.delete(i); else e.set(i, val); this.dirty.add(chunkKey(dim, cx, cz)); out.push([x, y, z, val]);
    }
    for (const o of this.conns.values()) if (o.player && o.player.dim === dim) o.send({ t: 'blocks', dim, list: out });
    this.vWakeNear(dim, out);
  };
  // a block changed near a sleeping body (a dock broken under it, a build placed through it, a vehicle activated beside
  // it): wake it, or it would hang in the air where its support was. Cost: vehicles x changed cells, a sphere test each.
  P.vWakeNear = function (dim, cells) {
    if (!this.vehicles || !this.vehicles.size) return;
    for (const v of this.vehicles.values()) {
      const b = v.body; if (v.dim !== dim || !b.sleeping) continue;
      if (b.rad === undefined) { let r = 0; for (let i = 0; i < b.n; i++) r = Math.max(r, Math.hypot(b.bp[i * 3], b.bp[i * 3 + 1], b.bp[i * 3 + 2])); b.rad = r + 2.5; }
      for (const q of cells) if (Math.hypot(q[0] + 0.5 - b.pos[0], q[1] + 0.5 - b.pos[1], q[2] + 0.5 - b.pos[2]) < b.rad) { b.wake(); break; }
    }
  };
  P.vInfoBlock = async function (c, x, y, z) {
    const dim = c.player.dim, f = await this.floodBuild(dim, x, y, z), fuel = ((await this.store.get('vehicles', coreKey(this, dim, [x, y, z]))) || {}).fuel || 0;
    let mass = 0, tank = 0; const counts = { n: f.list.length, liftProps: 0 };
    for (const [, , , id] of f.list) { const Pp = PART_OF[id]; mass += Pp.rho; tank += Pp.tank || 0; counts[Pp.base] = (counts[Pp.base] || 0) + 1; if (Pp.thrust && Pp.medium === 'air' && Pp.axis && Pp.axis[1]) counts.liftProps++; }
    const pilot = f.list.filter(q => PART_OF[q[3]].seat === 2).length, seats = f.list.filter(q => PART_OF[q[3]].seat).length;
    c.send({ t: 'vinfo', mode: 'block', x, y, z, n: f.list.length, mass: +mass.toFixed(1), kind: vehicleKind(counts), fuel: Math.min(fuel, tank), cap: tank, pilot, seats, left: f.left | 0, error: f.error || (!pilot ? 'Chưa có Ghế Phi Công: phương tiện sẽ không lái được.' : null), fatal: !!f.error });
  };

  // ---- activate: build -> body --------------------------------------------------------------------------------------
  P.vActivate = async function (c, x, y, z) {
    const p = c.player, dim = p.dim;
    if ((await this.blockAt(dim, x, y, z)) !== ID.anchor_core) return { error: 'Không thấy Lõi Neo ở đó.' };
    if (Math.hypot(x + 0.5 - p.pos[0], y + 0.5 - p.pos[1], z + 0.5 - p.pos[2]) > 10) return { error: 'Đứng gần Lõi Neo hơn.' };
    const f = await this.floodBuild(dim, x, y, z); if (f.error) return { error: f.error };
    // the vehicle frame: the pilot seat looks along +z (the seat nearest the core when there are several)
    const seats = f.list.filter(q => PART_OF[q[3]].seat === 2).sort((a, b) => Math.hypot(a[0] - x, a[1] - y, a[2] - z) - Math.hypot(b[0] - x, b[1] - y, b[2] - z));
    const k = seats.length ? facingTurns(PART_OF[seats[0][3]].facing) : 0;
    const cells = [];
    for (const [a, b, cc, id] of f.list) { const [ox, oz] = rotOffset(-k, a - x, cc - z); cells.push(ox, b - y, oz, rotId(-k, id)); }
    const rec = (await this.store.get('vehicles', coreKey(this, dim, [x, y, z]))) || {};
    // the body's place: the core's centre stays where it was
    const v = this.makeVehicle(cells, dim, [0, 0, 0], quatY(k), { fuel: rec.fuel || 0, owner: c.key || null });
    const b = v.body, cw = b.toWorld(0.5, 0.5, 0.5);   // where the core's centre is with pos at 0
    b.pos[0] = x + 0.5 - cw[0]; b.pos[1] = y + 0.5 - cw[1]; b.pos[2] = z + 0.5 - cw[2];
    await this.bulkSet(dim, f.list.map(([a, bb, cc]) => [a, bb, cc, 0]));
    await this.store.del('vehicles', coreKey(this, dim, [x, y, z]));
    this.vFx(dim, [x + 0.5, y + 0.5, z + 0.5], 'vehicle.activate');
    this.log('info', `vehicle ${v.id} (${v.kind}, ${b.n} blocks, ${b.mass.toFixed(1)} t) activated by ${c.name}`);
    return { vehicle: v, left: f.left | 0 };
  };
  // ---- anchor: body -> blocks (snapped to the nearest quarter turn and cell) -------------------------------------------
  P.vAnchor = async function (c, v) {
    const b = v.body;
    if (Math.hypot(b.vel[0], b.vel[1], b.vel[2]) > 1.5) return 'Dừng hẳn rồi mới hạ neo.';
    b.updateR(); const f = b.fwd([0, 0, 0]), k = ((Math.round(Math.atan2(f[0], f[2]) / (Math.PI / 2)) % 4) + 4) % 4;
    const cw = b.toWorld(0.5, 0.5, 0.5), core = [Math.floor(cw[0]), Math.floor(cw[1]), Math.floor(cw[2])];
    const fits = async dy => {
      for (let i = 0; i < v.cells.length; i += 4) {
        const [ox, oz] = rotOffset(k, v.cells[i], v.cells[i + 2]), X = core[0] + ox, Y = core[1] + v.cells[i + 1] + dy, Z = core[2] + oz;
        if (Y < 1 || Y >= CH - 1) return false;
        const cur = await this.blockAt(v.dim, X, Y, Z); if (cur && cur !== ID.water && KIND[cur] !== 1) return false;
        if (this.railGuard && this.railGuard(v.dim, X, Y, Z)) return false;
      }
      return true;
    };
    let dy = null; for (const d of [0, 1, 2, 3]) if (await fits(d)) { dy = d; break; }
    if (dy === null) return 'Chỗ hạ neo bị vướng khối khác: lái ra chỗ trống rồi thử lại.';
    for (const [cid] of [...v.riders]) { const oc = this.conns.get(cid); if (oc) this.vAlight(oc); }
    const list = [];
    for (let i = 0; i < v.cells.length; i += 4) { const [ox, oz] = rotOffset(k, v.cells[i], v.cells[i + 2]); list.push([core[0] + ox, core[1] + v.cells[i + 1] + dy, core[2] + oz, rotId(k, v.cells[i + 3])]); }
    await this.bulkSet(v.dim, list);
    const at = [core[0], core[1] + dy, core[2]];
    await this.store.put('vehicles', coreKey(this, v.dim, at), { core: 1, fuel: b.fuel });
    this.vehicles.delete(v.id); await this.store.del('vehicles', `${this.worldId}/${v.id}`);
    this.vFx(v.dim, [at[0] + 0.5, at[1] + 0.5, at[2] + 0.5], 'vehicle.anchor');
    this.log('info', `vehicle ${v.id} anchored at ${at.join(',')} by ${c.name}`);
    return null;
  };
  P.vFx = function (dim, at, k) { for (const o of this.conns.values()) if (o.player && o.player.dim === dim && Math.hypot(o.player.pos[0] - at[0], o.player.pos[2] - at[2]) < 96) o.send({ t: 'vfx', k, at }); };

  // ---- fuel -----------------------------------------------------------------------------------------------------------
  // a Than (25) or a Dầu Đốt (100) from the hand into the tanks; as many as fit (one item at a time is not much fun)
  P.vRefuel = async function (c, v, coreAt) {
    const p = c.player, held = p.inv.slots[p.sel | 0], per = held && FUEL_ITEMS[held.id];
    if (!per) return false;
    let fuel, cap;
    if (v) { fuel = v.body.fuel; cap = v.body.tank; }
    else { const f = await this.floodBuild(p.dim, ...coreAt); cap = f.list.reduce((s, q) => s + (PART_OF[q[3]].tank || 0), 0); fuel = ((await this.store.get('vehicles', coreKey(this, p.dim, coreAt))) || {}).fuel || 0; }
    if (!cap) { c.send({ t: 'toast', key: 'Chưa có Bình Nhiên Liệu nào để đổ vào.' }); return true; }
    const n = Math.min(held.n, Math.floor((cap - fuel) / per)); if (n <= 0) { c.send({ t: 'toast', key: 'Bình nhiên liệu đã đầy.' }); return true; }
    this.take(c, p.sel | 0, n); fuel += n * per;
    if (v) { v.body.fuel = fuel; v.dirty = true; v.body.wake(); } else await this.store.put('vehicles', coreKey(this, p.dim, coreAt), { core: 1, fuel });
    c.send({ t: 'toast', key: `Đã đổ ${n} ${ITEMS[held.id].vi}: nhiên liệu ${Math.round(fuel)}/${cap}.` }); c.send({ t: 'vfx', k: 'vehicle.refuel', at: p.pos.slice() });
    return true;
  };

  // ---- riding -------------------------------------------------------------------------------------------------------
  P.seatWorld = function (v, si) { const s = v.body.seats[si]; return s ? v.body.toWorld(s.x, s.y, s.z) : null; };
  P.vBoard = function (c, v, want) {
    const p = c.player; if (!p || p.dead) return null;
    if (c.trainRide || c.mount != null) return this.trainToast ? this.trainToast(c, 'Đang ngồi chỗ khác.') : null;
    if (v.dim !== p.dim) return null;
    const S = v.body.seats; if (!S.length) { c.send({ t: 'toast', key: 'Phương tiện này không có ghế.' }); return null; }
    const taken = si => [...v.riders].some(([cid, s]) => s === si && cid !== c.id);
    let best = -1, bd = 1e9;
    if (want !== undefined && S[want] && !taken(want)) { const q = this.seatWorld(v, want); if (Math.hypot(q[0] - p.pos[0], q[1] - p.pos[1], q[2] - p.pos[2]) < BOARD_R) best = want; }
    if (best < 0) S.forEach((s, si) => { if (taken(si)) return; const q = this.seatWorld(v, si), d = Math.hypot(q[0] - p.pos[0], q[1] - p.pos[1], q[2] - p.pos[2]) - (s.pilot ? 6 : 0); if (d < BOARD_R + 2 && d < bd) { bd = d; best = si; } });   // a free pilot seat first
    if (best < 0) { c.send({ t: 'toast', key: 'Không còn ghế trống gần bạn.' }); return null; }
    if (c.vride) this.vAlight(c, true);
    v.riders.set(c.id, best); c.vride = { id: v.id, seat: best }; p.vride = { id: v.id, seat: best };
    p.pos = this.seatWorld(v, best);
    const pilot = S[best].pilot; if (pilot) this.vPilotMods(c, v);
    v.body.wake();
    c.send({ t: 'vride', id: v.id, seat: best, pilot, kind: v.kind, name: v.name });
    return v;
  };
  P.vAlight = function (c, quiet) {
    const R = c.vride; if (!R) return false; const v = this.vehicles.get(R.id), p = c.player;
    c.vride = null; if (p) delete p.vride;
    if (v) { v.riders.delete(c.id); if (v.body.seats[R.seat] && v.body.seats[R.seat].pilot) this.vPilotOff(v); }
    if (quiet) return true;
    if (p && v) { const q = this.seatWorld(v, R.seat) || p.pos; p.pos = [q[0], q[1] + 0.6, q[2]]; }
    if (p) this.moveGrace(c);
    c.send({ t: 'valight', pos: p ? p.pos.slice() : null }); return true;
  };
  const pilotOf = (S, v) => { for (const [cid, si] of v.riders) if (v.body.seats[si] && v.body.seats[si].pilot) return S.conns.get(cid) || null; return null; };
  // Hoa Tiêu passives (CL-3.1..3.3) on the vehicle the player flies: the existing vehicleMod hook (classmods.js)
  P.vPilotMods = function (c, v) {
    const base = { thrust: 1, stable: 1, mass: 1, lift: 1, speed: 1, ceiling: CEILING, hp: 100, reload: 1, climb: 0 };
    const m = this.vehicleStats ? this.vehicleStats(c, base) : base;
    Object.assign(v.body.mods, { thrust: m.thrust, stable: m.stable, mass: m.mass, lift: m.lift, speed: m.speed, ceiling: m.ceiling });
    v.stats = m; v.body.free = this.mode() === 'creative' || (m.speed > 1.001 && !!(this.m5Mods && this.m5Mods(c).vehicleSpeed));   // Vạn Dặm: no fuel used while it runs
  };
  P.vPilotOff = function (v) { const C = v.body.control; C.thr = C.steer = C.pitch = C.roll = C.brake = 0; C.lift = 0; v.ap = null; Object.assign(v.body.mods, { thrust: 1, stable: 1, mass: 1, lift: 1, speed: 1, ceiling: CEILING }); v.body.free = this.mode() === 'creative'; };

  // ---- messages -----------------------------------------------------------------------------------------------------
  const cl = (x, a = -1, b = 1) => Math.max(a, Math.min(b, +x || 0));
  wrap('handle', async function (o, c, m) {
    if (!this.vehicles || !c.player) return o.call(this, c, m);
    switch (m.t) {
      case 'pos': if (c.vride) { const v = this.vehicles.get(c.vride.id), q = v && this.seatWorld(v, c.vride.seat); if (q) { c.player.pos = q; c.player.yaw = +m.yaw || 0; c.player.pitch = +m.pitch || 0; return; } } break;
      case 'vop': {
        if (m.op === 'info' && m.x !== undefined) return this.vInfoBlock(c, m.x | 0, m.y | 0, m.z | 0);
        if (m.op === 'activate') { const r = await this.vActivate(c, m.x | 0, m.y | 0, m.z | 0); if (r.error) c.send({ t: 'toast', key: r.error }); else { c.send({ t: 'toast', key: `Đã kích hoạt: ${r.vehicle.name} (${r.vehicle.body.n} khối, ${r.vehicle.body.mass.toFixed(1)} t). Bấm chuột phải lên ghế để ngồi.` + (r.left ? ` ${r.left} khối nằm trên đất (ván bờ, đường băng) ở lại.` : '') }); if (m.board) this.vBoard(c, r.vehicle); } return r;
        }
        const v = this.vehicles.get(String(m.id)); if (!v) return;
        if (m.op === 'info') return c.send({ t: 'vinfo', mode: 'body', id: v.id, name: v.name, n: v.body.n, mass: +v.body.mass.toFixed(1), kind: v.kind, fuel: Math.round(v.body.fuel), cap: v.body.tank, seats: v.body.seats.length, pilot: v.body.seats.filter(s => s.pilot).length, free: v.body.free });
        if (m.op === 'anchor') { const e = await this.vAnchor(c, v); c.send({ t: 'toast', key: e || 'Đã hạ neo: phương tiện thành khối trở lại.' }); return e; }
        return;
      }
      case 'vclick': {   // a right click on a vehicle: fuel in the hand fills it, the core opens its panel, a seat (or the nearest one) seats you
        const v = this.vehicles.get(String(m.id)); if (!v || v.dim !== c.player.dim) return;
        if (m.sel !== undefined) c.player.sel = m.sel | 0;
        if (await this.vRefuel(c, v)) return;
        const cell = Array.isArray(m.cell) ? m.cell.map(n => n | 0) : null;
        if (cell && cell[0] === 0 && cell[1] === 0 && cell[2] === 0) return this.handle(c, { t: 'vop', op: 'info', id: v.id });
        const si = cell ? v.body.seats.findIndex(s => s.cell[0] === cell[0] && s.cell[1] === cell[1] && s.cell[2] === cell[2]) : -1;
        return this.vBoard(c, v, si >= 0 ? si : undefined);
      }
      case 'vboard': { const v = this.vehicles.get(String(m.id)); return v ? this.vBoard(c, v, m.seat === undefined ? undefined : m.seat | 0) : undefined; }
      case 'valight': return this.vAlight(c);
      case 'vctl': {
        const R = c.vride, v = R && this.vehicles.get(R.id); if (!v || !v.body.seats[R.seat] || !v.body.seats[R.seat].pilot) return;
        const C = v.body.control; C.thr = cl(m.thr, -0.5, 1); C.steer = cl(m.steer); C.lift = cl(m.lift); C.pitch = cl(m.pitch); C.roll = cl(m.roll); C.brake = v.kind === 'plane' && C.thr <= 0 && m.brake ? 1 : 0;
        if (m.ap && v.kind === 'plane') { if (!v.ap) v.ap = { alt: v.body.pos[1] + (v.body.contacts ? 40 : 0), mode: m.ap === 'land' ? 'land' : 'fly' }; else if (m.ap === 'land') v.ap.mode = 'land'; } else v.ap = null;
        if (C.thr || C.steer || C.lift || C.pitch || C.roll || v.ap) v.body.wake();
        return;
      }
      case 'travel': if (c.vride) this.vAlight(c); break;
      case 'respawn': if (c.vride) this.vAlight(c, true); break;
    }
    return o.call(this, c, m);
  });
  // a right click on a block: the core's panel, fuel poured into a frozen build (core or tank)
  wrap('setBlock', async function (o, c, x, y, z, v, ...rest) {
    const r = await o.call(this, c, x, y, z, v, ...rest); if (c && c.player) this.vWakeNear(c.player.dim, [[x, y, z]]); return r;
  });
  wrap('onUse', async function (o, c, m) {
    const p = c.player; if (!p || p.dead || !this.vehicles || m.x === undefined) return o.call(this, c, m);
    const b = await this.blockAt(p.dim, m.x, m.y, m.z);
    if (b === ID.anchor_core || b === ID.fuel_tank) {
      const held = p.inv.slots[p.sel | 0];
      if (held && FUEL_ITEMS[held.id]) {
        let core = b === ID.anchor_core ? [m.x, m.y, m.z] : (await this.floodBuild(p.dim, m.x, m.y, m.z)).core;
        if (!core) return c.send({ t: 'toast', key: 'Bình này chưa nối với Lõi Neo nào.' });
        return this.vRefuel(c, null, core);
      }
      if (b === ID.anchor_core) return this.vInfoBlock(c, m.x, m.y, m.z);
    }
    if (PART_OF[b] && PART_OF[b].seat) {   // a seat of a build not yet activated: the panel of its core (ACCEPT-M7 §3.7)
      const f = await this.floodBuild(p.dim, m.x, m.y, m.z);
      if (f.core) return this.vInfoBlock(c, ...f.core);
      return c.send({ t: 'toast', key: 'Ghế này chưa nối với Lõi Neo nào: đặt một Lõi Neo chạm vào công trình rồi bấm chuột phải vào lõi hoặc ghế.' });
    }
    return o.call(this, c, m);
  });
  wrap('handle', async function (o, c, m) {   // after hello: back into the seat the save remembers
    const r = await o.call(this, c, m);
    if (m && m.t === 'hello' && c.player && c.player.vride && this.vehicles) {
      const R = c.player.vride, v = this.vehicles.get(R.id);
      if (v && !v.riders.has(c.id) && ![...v.riders.values()].includes(R.seat) && v.body.seats[R.seat]) { v.riders.set(c.id, R.seat); c.vride = { id: v.id, seat: R.seat }; c.player.pos = this.seatWorld(v, R.seat); if (v.body.seats[R.seat].pilot) this.vPilotMods(c, v); c.send({ t: 'vride', id: v.id, seat: R.seat, pilot: v.body.seats[R.seat].pilot, kind: v.kind, name: v.name }); }
      else delete c.player.vride;
    }
    return r;
  });

  // ---- the tick -----------------------------------------------------------------------------------------------------
  wrap('tick', function (o) { o.call(this); if (this.vehicles && this.vehicles.size) { const t0 = performance.now(); this.tickVehicles(); this.vehMs = performance.now() - t0; if (this.ticks % 2 === 0) this.sendVehicles(); } });
  // the columns a body may touch in the next second must be loaded (the server keeps columns only where it checks rules)
  P.vColumns = function (v) {
    const b = v.body, r = b.radius + 2, list = v.colList ||= [], pend = this.vehPend ||= new Set();
    let n = 0, missing = 0;
    const x0 = Math.floor((Math.min(b.pos[0], b.pos[0] + b.vel[0]) - r) / CW), x1 = Math.floor((Math.max(b.pos[0], b.pos[0] + b.vel[0]) + r) / CW);
    const z0 = Math.floor((Math.min(b.pos[2], b.pos[2] + b.vel[2]) - r) / CW), z1 = Math.floor((Math.max(b.pos[2], b.pos[2] + b.vel[2]) + r) / CW);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = chunkKey(v.dim, cx, cz), col = this.cols.get(k);
      if (!col) { missing++; if (!pend.has(k) && pend.size < 6) { pend.add(k); this.column(v.dim, cx, cz).catch(e => this.log('error', 'vehicle column: ' + e.message)).finally(() => pend.delete(k)); } continue; }
      this.cols.delete(k); this.cols.set(k, col);   // recently used: not the next one evicted
      const e = list[n] || (list[n] = { cx: 0, cz: 0, data: null }); e.cx = cx; e.cz = cz; e.data = col.data; n++;
    }
    v.colN = n; v.last = null;
    return missing === 0;
  };
  P.tickVehicles = function () {
    const players = [...this.conns.values()].filter(c => c.player && !c.player.dead);
    for (const v of this.vehicles.values()) {
      const b = v.body;
      // riders who left or died get off
      for (const [cid] of v.riders) { const rc = this.conns.get(cid); if (!rc || !rc.player || rc.player.dead || !rc.vride || rc.vride.id !== v.id) { v.riders.delete(cid); if (rc && rc.vride && rc.vride.id === v.id) this.vAlight(rc, true); } }
      const near = v.riders.size > 0 || players.some(c => c.player.dim === v.dim && Math.hypot(c.player.pos[0] - b.pos[0], c.player.pos[2] - b.pos[2]) < NEAR);
      v.far = !near; if (!near) continue;   // far bodies sleep where they are
      const pilot = pilotOf(this, v);
      if (v.ap && pilot) { const vk = this.vGround(v); planeAutopilot(b, { alt: v.ap.alt, mode: v.ap.mode, ground: vk }); if (v.ap.mode === 'land' && b.contacts && Math.hypot(b.vel[0], b.vel[1], b.vel[2]) < 0.5) v.ap = null; b.wake(); }
      if (b.sleeping) continue;
      if (!this.vColumns(v)) continue;   // wait for the columns around it (it stays still meanwhile)
      const fuel0 = b.fuel;
      b.tick(v.world ||= { peek: (x, y, z) => vPeek(v, x, y, z) });
      b.settle(); v.dirty = true;
      if (fuel0 > 0 && b.fuel <= 0 && !b.free) { for (const [cid] of v.riders) { const rc = this.conns.get(cid); if (rc) { rc.send({ t: 'toast', key: 'Hết nhiên liệu! Đổ Than hoặc Dầu Đốt vào Bình Nhiên Liệu.' }); rc.send({ t: 'vfx', k: 'vehicle.empty', at: rc.player.pos.slice() }); } } }
      if (b.pos[1] < -40 || !Number.isFinite(b.pos[0] + b.pos[1] + b.pos[2])) { this.log('warn', `vehicle ${v.id} fell out of the world`); for (const [cid] of [...v.riders]) { const rc = this.conns.get(cid); if (rc) this.vAlight(rc); } this.vehicles.delete(v.id); this.store.del('vehicles', `${this.worldId}/${v.id}`).catch(() => {}); continue; }
      for (const [cid, si] of v.riders) { const rc = this.conns.get(cid); if (rc && rc.player) rc.player.pos = this.seatWorld(v, si); }
      if (pilot) this.vWhyStill(v, pilot);
    }
  };
  // the pilot asks and nothing happens: say why, once per cause every 15 s (ACCEPT-M7 §3.7: a boat stuck on the shore, A/D
  // with no rudder). Counts in ticks (20 Hz); the reasons are looked up only when a count runs over.
  P.vWhyStill = function (v, pc) {
    const b = v.body, C = b.control, sp = Math.hypot(b.vel[0], b.vel[2]), boat = v.kind === 'boat' || v.kind === 'warship';
    v.noGo = Math.abs(C.thr) > 0.05 && sp < 0.4 && !v.ap ? (v.noGo | 0) + 1 : 0;
    v.noTurn = C.steer && (boat || v.kind === 'plane') && Math.abs(b.ang[1]) < 0.02 ? (v.noTurn | 0) + 1 : 0;
    let why = null;
    if (v.noGo > 60) why = this.vWhyNoGo(v);
    else if (v.noTurn > 30) {
      const side = b.thr.some(T => T.role === 'side');
      if (!b.rudders.length && !side) why = boat ? 'Thuyền chưa có Bánh Lái: A/D không xoay được. Đặt Bánh Lái ở đuôi, dưới mặt nước.' : 'Máy bay chưa có Bánh Lái (đuôi đứng): A/D không xoay được.';
      else if (boat && !C.thr) why = 'Bánh Lái chỉ xoay được thuyền đang chạy: giữ W rồi bấm A/D.';
    }
    if (!why) return;
    const now = this.ticks | 0, last = (v.whySaid ||= {})[why];
    if (last !== undefined && now - last < 300) return;
    v.whySaid[why] = now; pc.send({ t: 'toast', key: why });
  };
  P.vWhyNoGo = function (v) {
    const b = v.body, boat = v.kind === 'boat' || v.kind === 'warship';
    const fwd = b.thr.filter(T => T.role === 'fwd');
    if (!fwd.length) return boat ? 'Thuyền chưa có Chân Vịt Nước: W/S không đẩy được. Đặt Chân Vịt ở đuôi, dưới mặt nước.' : `${KINDS[v.kind].vi} chưa có cánh quạt hay động cơ hướng về trước: W/S không đẩy được.`;
    if (!b.free && fwd.some(T => T.burn) && b.fuel <= 0) return b.tank ? 'Hết nhiên liệu! Đổ Than hoặc Dầu Đốt vào Bình Nhiên Liệu.' : 'Chưa có Bình Nhiên Liệu: động cơ không có gì để đốt.';
    if (boat) {
      const wetOK = fwd.some(T => { const i = T.i, q = b.toWorld(b.cells[i * 4] + 0.5, b.cells[i * 4 + 1] + 0.5, b.cells[i * 4 + 2] + 0.5, this._wq ||= [0, 0, 0]); return vPeek(v, Math.floor(q[0]), Math.floor(q[1]), Math.floor(q[2])) === ID.water; });
      if (!wetOK && b.submerged > 0) return 'Chân Vịt Nước nằm trên mặt nước nên không đẩy được: đặt nó thấp hơn, dưới mặt nước.';
      if (b.contacts) return b.submerged < b.mass * 0.5 ? 'Thuyền đang mắc cạn trên bờ: nó chỉ chạy được khi nổi trên nước. Hạ neo, dời ra chỗ nước sâu hơn rồi kích hoạt lại.' : 'Thuyền đang tì vào bờ hoặc khối khác: lùi ra (S), hoặc phá khối đang chèn.';
    }
    if (b.contacts) return `${KINDS[v.kind].vi} đang kẹt vào khối xung quanh: lùi ra (S) hoặc phá khối đang chèn.`;
    return null;
  };
  // the ground under a plane's centre (for the autopilot's landing): the first solid cell below
  P.vGround = function (v) { const b = v.body; if (!this.vColumns(v)) return null; const x = Math.floor(b.pos[0]), z = Math.floor(b.pos[2]); for (let y = Math.floor(b.pos[1]); y > 0; y--) { const id = vPeek(v, x, y, z); if (id > 0 && (SOLID[id] || id === ID.water)) return y + 1 + b.com[1] - b.minY; } return null; };
  P.sendVehicles = function () {
    const at = this.ticks * 0.05;
    for (const c of this.conns.values()) {
      const p = c.player; if (!p) continue; const list = [];
      for (const v of this.vehicles.values()) {
        if (v.dim !== p.dim) continue; const b = v.body, mine = c.vride && c.vride.id === v.id;
        if (!mine && Math.hypot(b.pos[0] - p.pos[0], b.pos[2] - p.pos[2]) > SEND_R) continue;
        const key = v.id + ':' + v.rev; c.vmodels ||= new Set();
        if (!c.vmodels.has(key)) { c.vmodels.add(key); c.send({ t: 'vmodel', id: v.id, rev: v.rev, kind: v.kind, name: v.name, cells: Array.from(v.cells), com: b.com.map(r4), seats: b.seats.map(s => [s.x, s.y, s.z, s.pilot ? 1 : 0, ...s.cell]) }); }
        const C = b.control, flags = (b.stalled ? 1 : 0) | (b.sleeping || v.far ? 2 : 0) | (v.ap ? 4 : 0) | (!b.free && b.fuel <= 0 && b.tank ? 8 : 0) | (b.free ? 16 : 0) | (b.contacts ? 32 : 0);
        list.push([v.id, r3(b.pos[0]), r3(b.pos[1]), r3(b.pos[2]), r4(b.q[0]), r4(b.q[1]), r4(b.q[2]), r4(b.q[3]), r2(b.vel[0]), r2(b.vel[1]), r2(b.vel[2]), b.tank ? r2(b.fuel / b.tank) : 0, r2(C.thr), flags, [...v.riders].map(([cid, si]) => [cid, si]), r2(b.kind === 'heli' ? b.liftCmd : b.heat), r2(C.steer)]);
      }
      if (list.length || c.hadVeh) { c.send({ t: 'vehicles', at, list }); c.hadVeh = list.length > 0; }
    }
  };
  // shot and test tools ("__" worlds): build a ready-made vehicle from a cell list at x, y, z ('vbuild' {cells, x, y, z}),
  // set fuel ('vfuel' {id, fuel}), put a vehicle somewhere ('vput' {id, pos, q, vel}), move the asking player ('vtp' {pos}), run the plane autopilot ('vap' {id, alt, mode})
  wrap('onDebug', async function (o, c, m) {
    if (!String(this.world.name).startsWith('__') || !c.player || !this.vehicles) return o.call(this, c, m);
    if (m.op === 'vbuild') { const L = m.cells || [], list = []; for (let i = 0; i < L.length; i += 4) list.push([m.x + L[i], m.y + L[i + 1], m.z + L[i + 2], L[i + 3]]); await this.bulkSet(c.player.dim, list); return c.send({ t: 'debugged', op: m.op, info: { n: list.length } }); }
    if (m.op === 'vspawn') {   // a body straight from a cell list, its core at 'at' (bench and shot tools): no blocks written
      const k = m.k | 0, v = this.makeVehicle(m.cells, c.player.dim, [0, 0, 0], quatY(k), { fuel: m.fuel ?? 400, name: m.name }), b = v.body, cw = b.toWorld(0.5, 0.5, 0.5);
      b.pos[0] = m.at[0] + 0.5 - cw[0]; b.pos[1] = m.at[1] + 0.5 - cw[1]; b.pos[2] = m.at[2] + 0.5 - cw[2];
      if (m.hover) { b.targetY = b.pos[1]; b.holdY = b.pos[1]; }
      if (m.ctl) Object.assign(b.control, m.ctl);
      return c.send({ t: 'debugged', op: m.op, info: { id: v.id, kind: v.kind, n: b.n } });
    }
    if (m.op === 'vfuel') { const v = this.vehicles.get(String(m.id)) || [...this.vehicles.values()].pop(); if (v) { v.body.fuel = Math.min(v.body.tank, +m.fuel || 0); v.body.wake(); } return c.send({ t: 'debugged', op: m.op }); }
    if (m.op === 'vtp' && Array.isArray(m.pos)) { c.player.pos = m.pos.map(Number); this.moveGrace(c); c.send({ t: 'valight', pos: c.player.pos.slice() }); return c.send({ t: 'debugged', op: m.op }); }   // shot tools: a co-op guest walks up to a vehicle
    if (m.op === 'vput') { const v = this.vehicles.get(String(m.id)); if (v) { if (m.pos) v.body.pos.set(m.pos); if (m.q) v.body.q.set(m.q); v.body.vel.set(m.vel || [0, 0, 0]); v.body.ang.fill(0); v.body.updateR(); v.body.wake(); } return c.send({ t: 'debugged', op: m.op }); }
    if (m.op === 'vap') { const v = this.vehicles.get(String(m.id)); if (v) { v.ap = m.mode ? { alt: +m.alt || v.body.pos[1], mode: m.mode } : null; v.body.wake(); } return c.send({ t: 'debugged', op: m.op }); }
    if (m.op === 'vlist') return c.send({ t: 'debugged', op: m.op, info: [...this.vehicles.values()].map(v => ({ id: v.id, kind: v.kind, n: v.body.n, pos: Array.from(v.body.pos), fuel: v.body.fuel, ms: this.vehMs })) });
    return o.call(this, c, m);
  });
}
// a block of the world for a body: its columns are listed in v.colList by vColumns (no strings, no Map per lookup)
function vPeek(v, x, y, z) {
  if (y < 0) return ID.bedrock; if (y >= CH) return 0;
  const cx = x >> 4, cz = z >> 4; let e = v.last;
  if (!e || e.cx !== cx || e.cz !== cz) { e = null; for (let i = 0; i < v.colN; i++) { const q = v.colList[i]; if (q.cx === cx && q.cz === cz) { e = q; break; } } if (!e) return -1; v.last = e; }
  return e.data[((y << 4) + (z & 15) << 4) + (x & 15)];
}
