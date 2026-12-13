// M6 trains on the client: every car of a train is one moving group drawn with the terrain's own materials (its blocks are
// meshed once by the column mesher, so a train looks like the world it is built from and costs a few hundred quads per
// car). Poses come from the server at 10 Hz ('trains') and are drawn 120 ms late, interpolated, so motion is smooth.
// Riding: the rider sits on the seat of the interpolated car (free look), Shift gets off at a stop, W/A/S/D drive a
// minecart, a raft or a player train from its driver's seat. The Trưởng Ga's ticket window ('stationDialog').
import * as THREE from '../../vendor/three.module.min.js?v=20261214b';
import { meshColumn, RW, RH, M } from '../shared/mesher.js?v=20261214b';
import { RAIL_TOP } from '../shared/rail.js?v=20261214b';
import { lockPointer } from './pointer.js?v=20261214b';
import { itemIcon } from './survival.js?v=20261214b';
import { ITEMS } from '../shared/data/items.js?v=20261214b';
import { shipFee } from '../shared/rail.js?v=20261214b';
import { ID } from '../shared/blocks.js?v=20261214b';
import { Kit, buildLoco, buildCoach, addBogie, addWagonBody, buildCargo, cargoKind, LOCO_WHEELS, COACH_WHEELS, LOCO_ROD, LOCO_STACK, buildAirship, airProp, AIR_PROPS } from './train-models.js?v=20261214b';
import { TrainParts, TrainSmoke, StationClocks, L_SHADOW } from './train-fx.js?v=20261214b';
import { entLit, entLight } from './entlight.js?v=20261214b';
import { GLOW } from './creatures.js?v=20261214b';

const DELAY = 120, L_OPAQUE = 1, L_CUTOUT = 2;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
// the world point (a, y, l) of a car posed at [x, y, z, yaw, pitch]
export function carPointC(o, a, y, l, out = [0, 0, 0]) { const fx = Math.cos(o[3]), fz = Math.sin(o[3]); out[0] = o[0] + fx * a + fz * l; out[1] = o[1] - RAIL_TOP + y + Math.sin(o[4] || 0) * a; out[2] = o[2] + fz * a - fx * l; return out; }

let vol = null;
const STORE = new Set([ID.chest, ID.crate, ID.barrel]);
export const TLIT = entLit(new THREE.MeshLambertMaterial({ vertexColors: true }));   // procedural car parts (bound per car to its light)
const procMesh = (geo, glow) => { const m = new THREE.Mesh(geo, glow ? GLOW : TLIT); m.layers.set(0); if (!glow) m.layers.enable(L_SHADOW); m.frustumCulled = false; m.userData.tris = geo.index.count / 3; m.userData.proc = true; return m; };
// one car's blocks -> { list: meshes in the car frame (x = a, y up, z = -l, origin on the rail top under its middle), wheels,
// wagon }. A player car's bogey blocks become bogies with wheels that turn (TrainParts); a car carrying chests becomes a
// freight wagon: plank sides on stakes round its floor, the chests (and crates, barrels) above the floor give way to the
// load drawn from what they hold (buildCargo).
function meshCar(W, car, kind) {
  vol ||= new Uint16Array(RW * RH * RW); vol.fill(0);
  const player = kind !== 'npc', wagon = player && car.blocks.some(b => b[3] === ID.chest);
  let fy = 99; for (const [, y, , id] of car.blocks) if (id !== ID.bogey_x && id !== ID.bogey_z && y < fy) fy = y;
  const k = new Kit(), wheels = [];
  for (const [a, y, l, id] of car.blocks) {
    if (player && (id === ID.bogey_x || id === ID.bogey_z)) { addBogie(k, a, l, wheels); continue; }
    if (wagon && y > fy && STORE.has(id)) continue;
    const x = M + 8 + a, z = M + 8 - l, yy = 2 + y; if (x < M || x >= M + 16 || z < M || z >= M + 16 || yy < 1 || yy >= 40) continue; vol[(yy * RW + z) * RW + x] = id;
  }
  const m = meshColumn(vol), out = [];
  for (const [key, mat, layer] of [['opaque', W.matOpaque, L_OPAQUE], ['cutout', W.matCutout, L_CUTOUT]]) {
    const p = m[key]; if (!p) continue;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('a', new THREE.BufferAttribute(p.a, 4)); geo.setAttribute('b', new THREE.BufferAttribute(p.b, 4));
    const q = p.verts / 4, idx = new Uint32Array(q * 6); for (let i = 0; i < q; i++) { const v = i * 4, j = i * 6; idx[j] = v; idx[j + 1] = v + 1; idx[j + 2] = v + 2; idx[j + 3] = v; idx[j + 4] = v + 2; idx[j + 5] = v + 3; }
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, 4, 8), 12);
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(-8.5, -2 - RAIL_TOP, -8.5); mesh.layers.set(layer); mesh.frustumCulled = false; mesh.userData.tris = q * 2; out.push(mesh);
  }
  let box = null;
  if (wagon) {
    let a0 = 99, a1 = -99, l0 = 99, l1 = -99; for (const [a, y, l] of car.blocks) if (y === fy) { a0 = Math.min(a0, a); a1 = Math.max(a1, a); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
    box = [a0 - 0.5, a1 + 0.5, -l1 - 0.5, -l0 + 0.5, fy + 1 - RAIL_TOP]; addWagonBody(k, ...box);
  }
  const g = k.finish(); if (g.lit) out.push(procMesh(g.lit, false));
  return { list: out, wheels, wagon: box };
}
// the NPC consist: an engine, then coaches (built once)
let NPC = null;
function npcCars(cars) {
  if (NPC && NPC.length >= cars.length) return NPC;
  NPC = cars.map((c, i) => { const g = i === 0 ? buildLoco() : buildCoach(c.seats || []); const list = [procMesh(g.lit, false)]; if (g.glow) list.push(procMesh(g.glow, true)); return { list, wheels: i === 0 ? LOCO_WHEELS : COACH_WHEELS, rods: i === 0 ? LOCO_ROD : null, stack: i === 0 ? LOCO_STACK : null }; });
  return NPC;
}
// M7: the airship of the air route (built once): its body and two propellers at their hubs (userData.prop: the view spins them)
let AIRS = null;
function airCars(cars) {
  if (AIRS) return AIRS;
  const g = buildAirship(cars[0].seats || []), list = [procMesh(g.lit, false)]; if (g.glow) list.push(procMesh(g.glow, true));
  const pg = airProp(); for (const [x, y, z] of AIR_PROPS) { const m = procMesh(pg, false); m.position.set(x, y, z); m.userData.prop = true; list.push(m); }
  return (AIRS = [{ list, wheels: [], rods: null, stack: null }]);
}
const JOINT = 12.5;   // metres between rail joints (the clack)
const _tv = new THREE.Vector3();
function toWorld(M, p) { _tv.set(p[0], p[1], p[2]).applyMatrix4(M); p[0] = _tv.x; p[1] = _tv.y; p[2] = _tv.z; return p; }
const procMeshOwn = geo => procMesh(geo, false);

export class TrainsView {
  constructor(g) {
    this.g = g; this.models = new Map(); this.geos = new Map(); this.trains = new Map(); this.riding = null; this.vel = [0, 0]; this.tris = 0; this.calls = 0;
    this.root = new THREE.Group(); g.W.scene.add(this.root);
    this.parts = new TrainParts(g.W.scene); this.smoke = new TrainSmoke(g.W.scene); this.clackAt = 0; this._p = [0, 0, 0]; this._o = { pitch: 1, prio: 1 }; this._seen = new Set(); this.sfx = { clack: 0, whistle: 0, brake: 0 };
    let lines = null; try { lines = g.genr && g.genr.railLines ? g.genr.railLines(g.seed) : null; } catch { lines = null; }
    this.clocks = lines && lines.length ? new StationClocks(g.W.scene, lines) : null;
    if (!$('#stationdlg')) { for (const id of ['stationdlg', 'scheddlg', 'shipdlg']) { const d = document.createElement('div'); d.id = id; d.className = 'hidden'; document.body.appendChild(d); } const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
    // L in the driver's seat of one's own train: its Bảng Lịch Trình
    addEventListener('keydown', e => { if (e.code === 'KeyL' && this.riding && this.riding.kind === 'player' && !g.overlay && !(e.target && e.target.tagName === 'INPUT')) g.send({ t: 'train', op: 'schedOpen', id: this.riding.id }); });
  }
  onServer(m) {
    switch (m.t) {
      case 'tmodel': this.models.set(m.key, m.cars); (this.pending ||= []).push(m.key); return true;
      case 'trains': this.onTrains(m.list); return true;
      case 'ride': this.riding = { id: m.id, car: m.car, seat: m.seat, kind: m.kind, at: 0 }; this.g.toast(m.kind === 'air' ? 'Đã lên khí cầu. Nhìn quanh tự do; Shift để xuống khi khí cầu đáp xuống bến.' : m.kind === 'npc' ? 'Đã lên tàu. Nhìn quanh tự do; Shift để xuống khi tàu đỗ ở ga.' : m.kind === 'raft' ? 'Lên bè: W/S chèo, A/D quay, Shift để lên bờ.' : m.kind === 'player' ? 'Đã lên: W/S để chạy, L mở Bảng Lịch Trình, Shift để xuống.' : 'Đã lên: W/S để chạy, Shift để xuống.'); return true;
      case 'alight': this.riding = null; if (m.pos) { this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; } return true;
      case 'stationDialog': this.openStation(m); return true;
      case 'schedDialog': this.openSched(m); return true;
      case 'shipDialog': this.openShip(m); return true;
      case 'trainInfo': if (m.error) this.g.toast(m.error); return true;
      case 'loadFx': this.loadFx(m); return true;
    }
    return false;
  }
  onTrains(list) {
    const now = performance.now(), seen = this._seen; seen.clear();
    for (const q of list) {
      seen.add(q.id); let T = this.trains.get(q.id);
      if (!T) {
        const cars = this.models.get(q.key); if (!cars) continue;
        // car meshes are made once per model (the column mesher is not free) and shared by every train of that model;
        // the NPC consist is built in code (train-models.js)
        let geo; if (q.key === 'npc') geo = npcCars(cars); else if (q.key === 'air') geo = airCars(cars); else { geo = this.geos.get(q.key); if (!geo || geo.length < cars.length) { geo ||= []; while (geo.length < cars.length) geo.push(meshCar(this.g.W, cars[geo.length])); this.geos.set(q.key, geo); } }
        T = { id: q.id, key: q.key, kind: q.kind, cars, info: geo, groups: [], ents: [], cargo: [], joints: geo.map(G => new Int32Array(G.wheels.length)), jointOk: geo.map(() => false), snaps: [], dist: 0, last: [0, 0, 0], lastOk: false, spd: 0, dir: 1, acc: 0, chuff: 0, squealAt: 0 };
        for (const G of geo) {
          const grp = new THREE.Group(); grp.rotation.order = 'YZX';
          for (const ms of G.list) { const m2 = new THREE.Mesh(ms.geometry, ms.material); m2.position.copy(ms.position); m2.layers.mask = ms.layers.mask; m2.frustumCulled = false; m2.userData.tris = ms.userData.tris; m2.userData.proc = ms.userData.proc; m2.userData.prop = ms.userData.prop; grp.add(m2); }
          this.root.add(grp); T.groups.push(grp); T.ents.push(G.list.some(ms => ms.userData.proc) ? entLight.add(grp, 5, false) : null);
        }
        this.trains.set(q.id, T); this.tlist = null;
      }
      if (T.stop >= 0 && q.stop < 0) T.whistle = 1;   // leaving a station: the whistle
      if (T.at) { const a = (Math.abs(q.v) - Math.abs(T.v || 0)) / Math.max(0.05, (now - T.at) / 1000); T.acc = T.acc * 0.5 + a * 0.5; } T.at = now;
      T.snaps.push({ at: now, poses: q.poses }); if (T.snaps.length > 4) T.snaps.shift(); T.v = q.v; T.stop = q.stop; T.name = q.name; T.derailed = q.derailed;
      if (q.ld) this.setLoad(T, q.ld);
    }
    for (const [id, T] of this.trains) if (!seen.has(id)) {   // geometry stays with its model; a load is the train's own
      for (const grp of T.groups) this.root.remove(grp); for (const e of T.ents) if (e) entLight.remove(e); for (const c of T.cargo) if (c) c.mesh.geometry.dispose(); this.trains.delete(id); this.tlist = null;
    }
  }
  // a wagon's load: [fill 0..1, item id] per car (null for a car without chests): the load model of that item, drawn as
  // far as the wagon is full (draw range over pieces laid bottom-up)
  setLoad(T, ld) {
    for (let i = 0; i < T.info.length; i++) {
      const box = T.info[i].wagon, L = ld[i]; if (!box) continue;
      const id = L ? L[1] : 0, key = id && ITEMS[id] ? ITEMS[id].key : null, kind = cargoKind(key); let C = T.cargo[i];
      if (C && (C.key !== key)) { T.groups[i].remove(C.mesh); C.mesh.geometry.dispose(); C = T.cargo[i] = null; }
      if (!C && kind) { const c = buildCargo(kind, key, ...box); if (!c.geo) continue; const mesh = procMeshOwn(c.geo); T.groups[i].add(mesh); C = T.cargo[i] = { mesh, ends: c.ends, key }; }
      if (!C) continue;
      const n = L && L[0] > 0 ? Math.max(1, Math.min(C.ends.length, Math.round(L[0] * C.ends.length))) : 0, cnt = n ? C.ends[n - 1] : 0;
      C.mesh.geometry.setDrawRange(0, cnt); C.mesh.visible = n > 0; C.mesh.userData.tris = cnt / 3; C.n = n;
    }
  }
  // the interpolated pose of car i of train T at render time (allocation-free: writes into T.cur[i])
  pose(T, i, t) {
    const S = T.snaps; T.cur ||= []; const o = T.cur[i] || (T.cur[i] = [0, 0, 0, 0, 0]);
    let a = S[0], b = S[S.length - 1]; for (let k = 0; k < S.length - 1; k++) if (S[k].at <= t && S[k + 1].at >= t) { a = S[k]; b = S[k + 1]; break; }
    if (t > b.at) a = b;
    const pa = a.poses[i], pb = b.poses[i]; if (!pa || !pb) return null;
    const u = b.at > a.at ? Math.max(0, Math.min(1, (t - a.at) / (b.at - a.at))) : 1;
    for (let k = 0; k < 3; k++) o[k] = pa[k] + (pb[k] - pa[k]) * u; o[3] = lerpA(pa[3], pb[3], u); o[4] = pa[4] + (pb[4] - pa[4]) * u; return o;
  }
  update(dt = 0.016) {
    this.stepFx(dt);
    if (this.pending && this.pending.length) { const k = this.pending[0], cars = this.models.get(k), have = this.geos.get(k) || []; if (k === 'npc' || k === 'air') { if (cars) (k === 'air' ? airCars : npcCars)(cars); this.pending.shift(); } else { if (!this.geos.has(k)) this.geos.set(k, have); if (cars && have.length < cars.length) have.push(meshCar(this.g.W, cars[have.length])); if (!cars || have.length >= cars.length) this.pending.shift(); } }
    const t = performance.now() - DELAY; let tris = 0, calls = 0, shadow = 0; const cam = this.g.W.camera.position, now = performance.now() / 1000, P = this.parts, sm = this.smoke, p = this._p;
    P.begin();
    // per frame: the trains as an array (rebuilt when one comes or goes), the car placed through fields, the camera distance
    // handed to carCues in this.carD: a Map iterator and boxed doubles per car per frame otherwise (idle allocation, M6 #1)
    const TL = this.tlist ||= [...this.trains.values()];
    for (let ti = 0; ti < TL.length; ti++) { const T = TL[ti];
      for (let i = 0; i < T.groups.length; i++) {
        const o = this.pose(T, i, t), grp = T.groups[i]; if (!o) { grp.visible = false; continue; }
        const air = T.kind === 'air', d = Math.hypot(o[0] - cam.x, o[2] - cam.z); grp.visible = d < (air ? 520 : 260); { const gp = grp.position, gr = grp.rotation; gp.x = o[0]; gp.y = o[1]; gp.z = o[2]; gr._x = 0; gr._y = -o[3]; gr._z = o[4]; gr._onChangeCallback(); }
        if (i === 0) {   // the distance run (wheels, rods, chuffs, clacks): the first car's travel along its own heading
          const fx = Math.cos(o[3]), fz = Math.sin(o[3]);
          if (T.lastOk) { const dd = (o[0] - T.last[0]) * fx + (o[2] - T.last[2]) * fz; if (Math.abs(dd) < 3) { T.dist += dd; T.spd = T.spd * 0.85 + 0.15 * Math.abs(dd) / Math.max(dt, 1e-3); if (Math.abs(dd) > 1e-4) T.dir = dd > 0 ? 1 : -1; } }
          T.last[0] = o[0]; T.last[1] = o[1]; T.last[2] = o[2]; T.lastOk = true;
        }
        if (!grp.visible) continue;
        for (const ms of grp.children) { if (!ms.visible) continue; tris += ms.userData.tris; calls++; if (ms.userData.proc) shadow++; }
        if (air) { T.spin = (T.spin || 0) * 0.98 + (T.stop < 0 ? 22 : 1.5) * 0.02; const ch = grp.children; for (let c = 0; c < ch.length; c++) if (ch[c].userData.prop) ch[c].rotation.x += T.spin * dt; continue; }   // an airship: its propellers turn (fast in flight, idling on the field)
        const G = T.info[i]; if (d > 200) continue;
        grp.updateMatrix(); const M = grp.matrix;
        P.carWheels(M, G.wheels, T); if (G.rods) P.engineRods(M, G.rods, T);
        this.carD = d; this.carCues(T, i, G, M, o, dt, now, p, sm);
      }
    }
    const r = P.end(); tris += r.tris; calls += r.calls; if (r.calls) shadow++;
    sm.update(dt); if (sm.steam.live) { calls++; tris += sm.steam.live * 2; } if (sm.sparks.live) { calls++; tris += sm.sparks.live * 2; }
    if (this.clocks) { const ct = this.g.dim === undefined || this.g.dim === 'overworld' ? this.clocks.update(dt, this.g.time || 0, cam) : 0; if (ct) { tris += ct; calls += 2; } }
    this.g.W.entShadow = shadow;   // renderer.js: draw the procedural train parts into the sun's shadow map
    this.tris = tris; this.calls = calls;
  }
  // the motion cues of car i near the camera: steam from the engine's chimney (a chuff per quarter turn of the drivers,
  // a wisp at a stand), the whistle on leaving a station, sparks at the treads and a squeal while braking into one, the
  // clack of each axle over a rail joint
  carCues(T, i, G, M, o, dt, now, p, sm) {
    const d = this.carD;   // the camera's distance to the car (update() sets it)
    const fx = Math.cos(o[3]) * T.dir, fz = Math.sin(o[3]) * T.dir, v = T.spd, feel = this.g.feel;
    if (G.stack) {
      p[0] = G.stack[0]; p[1] = G.stack[1]; p[2] = G.stack[2]; toWorld(M, p);
      const ch = Math.floor(T.dist / (Math.PI * 2 * 0.72 / 4));
      if (ch !== T.chuff) { const n = Math.min(4, 2 * Math.abs(ch - T.chuff)); T.chuff = ch; if (d < 220) for (let k = 0; k < n; k++) sm.puff(p[0], p[1], p[2], fx * v, fz * v, 1 + Math.max(0, 1 - v / 12)); }
      else if (v < 0.3 && d < 220 && Math.random() < dt * 0.9) sm.puff(p[0], p[1], p[2], 0, 0, 0.5);
      if (T.whistle) { T.whistle = 0; this.sfx.whistle++; if (feel) feel.event('train.whistle', p); p[0] = -1; p[1] = 3.9; p[2] = 0; toWorld(M, p); for (let k = 0; k < 5; k++) sm.puff(p[0], p[1], p[2], fx * v, fz * v, 0.6); }
    }
    const W = G.wheels;
    // braking into a station: sparks off the treads, a squeal now and then
    if (T.acc < -0.35 && T.stop < 0 && Math.abs(T.v || 0) > 0.3 && Math.abs(T.v || 0) < 16 && d < 140 && W.length) {
      const k = Math.min(1.5, -T.acc / 1.2), n = Math.floor(7 * W.length * 2 * k * dt + Math.random());
      for (let j = 0; j < n; j++) {
        const w = W[(Math.random() * W.length) | 0], s = Math.random() < 0.5 ? 1 : -1;
        p[0] = w[0] + T.dir * w[3] * 0.4; p[1] = 0.06; p[2] = w[2] + s * (w[5] + 0.14); toWorld(M, p);
        const f = v * 0.3 + Math.random() * 2.5, sd = (Math.random() - 0.5) * 1.6; sm.spark(p[0], p[1], p[2], fx * f - fz * sd, 0.6 + Math.random() * 2.2, fz * f + fx * sd);
      }
      if (i === 0 && d < 90 && now - T.squealAt > 1.7) { T.squealAt = now; this.sfx.brake++; if (feel) { p[0] = 0; p[1] = 0.3; p[2] = 0; toWorld(M, p); feel.event('train.brake', p); } }
    }
    // the clack: each axle over each rail joint (12.5 m), heard within 35 m
    const J = T.joints[i];
    if (!T.jointOk[i]) { for (let k = 0; k < W.length; k++) J[k] = Math.floor((T.dist + W[k][0]) / JOINT); T.jointOk[i] = true; return; }
    for (let k = 0; k < W.length; k++) {
      const j = Math.floor((T.dist + W[k][0]) / JOINT); if (j === J[k]) continue; J[k] = j;
      if (v < 1.5 || d > 35 || now - this.clackAt < 0.03 || !feel) continue;
      this.clackAt = now; this.sfx.clack++; p[0] = W[k][0]; p[1] = 0.2; p[2] = W[k][2]; toWorld(M, p);
      this._o.pitch = 0.85 + Math.min(0.35, v / 80) + (W[k][3] > 0.6 ? -0.1 : 0); this._o.prio = 1; feel.event('train.clack', p, this._o);
    }
  }
  // riding: the player sits on the seat of the drawn car; returns true while riding
  rideStep(dt, P, keys) {
    const R = this.riding; if (!R) { this.vel[0] = this.vel[1] = 0; return false; }
    const T = this.trains.get(R.id), cars = T && T.cars; if (!T) return true;
    const o = this.pose(T, R.car, performance.now() - DELAY), seat = cars[R.car] && cars[R.car].seats[R.seat];
    if (o && seat) { const q = carPointC(o, seat[0], seat[1] - 0.55, seat[2], this._q ||= [0, 0, 0]); if (R.last) { this.vel[0] = this.vel[0] * 0.8 + 0.2 * (q[0] - R.last[0]) / Math.max(dt, 1e-3); this.vel[1] = this.vel[1] * 0.8 + 0.2 * (q[2] - R.last[2]) / Math.max(dt, 1e-3); } else R.last = [0, 0, 0]; R.last[0] = q[0]; R.last[1] = q[1]; R.last[2] = q[2]; P.pos[0] = q[0]; P.pos[1] = q[1]; P.pos[2] = q[2]; P.vel[0] = P.vel[1] = P.vel[2] = 0; }
    const now = performance.now(), f = (keys.has('forward') ? 1 : 0) - (keys.has('back') ? 1 : 0), s = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), k = f + ',' + s;
    if (R.kind !== 'npc' && R.kind !== 'air' && (now - R.at > 150 || (k !== R.keys && now - R.at > 40))) { R.at = now; R.keys = k; this.g.send({ t: 'vride', f, s }); }
    if (keys.has('sneak') && now - (R.down || 0) > 600) { R.down = now; this.g.send({ t: 'alight' }); }
    return true;
  }
  // a loader at work: item icons hop from the chest to the wagon (or back) in a short arc; a pool of 12 sprites
  loadFx(m) {
    this.fx ||= []; this.tex ||= new Map();
    let tex = this.tex.get(m.id); if (!tex) { const img = new Image(); img.src = itemIcon(m.id, 32); tex = new THREE.Texture(img); img.onload = () => { tex.needsUpdate = true; }; tex.magFilter = THREE.NearestFilter; this.tex.set(m.id, tex); }
    for (let k = 0; k < 4; k++) {
      let f = this.fx.find(q => !q.on); if (!f) { if (this.fx.length >= 16) return; f = { sp: new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })) }; f.sp.scale.set(0.75, 0.75, 0.75); this.root.add(f.sp); this.fx.push(f); }
      f.on = true; f.t = -k * 0.18; f.from = m.from; f.to = m.to; f.sp.material.map = tex; f.sp.material.needsUpdate = true; f.sp.visible = false;
    }
  }
  stepFx(dt) {
    if (!this.fx) return;
    for (const f of this.fx) { if (!f.on) continue; f.t += dt / 0.7; if (f.t >= 1) { f.on = false; f.sp.visible = false; continue; } if (f.t < 0) continue; const u = f.t; f.sp.visible = true; f.sp.position.set(f.from[0] + (f.to[0] - f.from[0]) * u, f.from[1] + (f.to[1] - f.from[1]) * u + Math.sin(u * Math.PI) * 1.4, f.from[2] + (f.to[2] - f.from[2]) * u); }
  }
  speed() { return Math.hypot(this.vel[0], this.vel[1]); }
  // a right click on a car within reach: board it (the server picks the nearest free seat)
  // maxD: the block the crosshair is on (a loader, a chest at the station): a car behind it does not take the click.
  // A click on a player train's Bảng Lịch Trình opens its schedule instead of boarding (ACCEPT-M6 §3.7d)
  tryBoard(eye, dir, maxD = 7) {
    if (this.riding) return false; const t = performance.now() - DELAY; let best = null;
    for (const T of this.trains.values()) for (let i = 0; i < T.groups.length; i++) {
      const o = this.pose(T, i, t); if (!o) continue; const car = T.cars[i], len = T.kind === 'air' ? 9.6 : Math.max(1.5, car.len + 2);
      for (let s = 0.5; s <= 6; s += 0.25) {   // walk the ray, test against the car's box in its own frame
        const x = eye[0] + dir[0] * s - o[0], y = eye[1] + dir[1] * s - (o[1] - RAIL_TOP), z = eye[2] + dir[2] * s - o[2], fx = Math.cos(o[3]), fz = Math.sin(o[3]);
        const a = x * fx + z * fz, l = x * fz - z * fx;
        if (s > maxD + 0.05) break;
        if (T.kind !== 'npc' && T.kind !== 'air' && car.blocks) {   // a car built of blocks: its blocks, not a box (a loader by the track is not the car)
          let blk = 0; for (const b of car.blocks) if (Math.abs(b[0] - a) <= 0.5 && y >= b[1] && y <= b[1] + 1 && Math.abs(b[2] - l) <= 0.5) { blk = b[3]; break; }
          if (blk) { if (!best || s < best.s) best = { s, id: T.id, car: i, blk }; break; }
        } else if (Math.abs(a) < len / 2 && Math.abs(l) < 1.6 && y > 0 && y < 5) { if (!best || s < best.s) best = { s, id: T.id, car: i, blk: 0 }; break; }
      }
    }
    if (!best) return false;
    if (best.blk === ID.schedule) { this.g.send({ t: 'train', op: 'schedOpen', id: best.id }); return true; }
    this.g.send({ t: 'board', id: best.id, car: best.car }); return true;
  }
  openStation(m) {
    const d = $('#stationdlg'), g = this.g; g.overlay = 'stationdlg'; document.exitPointerLock && document.exitPointerLock();
    const nx = m.next == null ? 'chưa rõ' : m.next === 0 ? 'đang đỗ' : `${Math.ceil(m.next / 10) * 10} giây`;
    const mm = s => { s = Math.max(0, Math.round(s)); return s >= 60 ? `${Math.floor(s / 60)} phút ${String(s % 60).padStart(2, '0')}` : `${s} giây`; };
    const main = (m.main || []).map(c => `<div class="ch"><b>★ ${esc(c.title)}</b><small>${esc(c.steps.join(' · '))}</small><span class="rw">Thưởng: ${c.reward.xu} xu · ${c.reward.xp} EXP</span><button data-main="${esc(c.id)}">Nhận chương</button></div>`).join('');
    const tt = (m.timetable || []).map(r => `<tr><td>${r.in <= 0 ? 'đang đỗ' : 'sau ' + mm(r.in)}</td><td>→ <b>${esc(r.to)}</b></td><td>${r.arr.map(a => `${esc(a[0])}: sau ${mm(a[1])}`).join('<br>')}</td></tr>`).join('');
    d.innerHTML = `<div class="sd"><div class="nm">${esc(m.name)}<i>${esc(m.station)} · tuyến ${esc(m.lineName)}</i></div><div class="tx">${esc(m.text)}</div>${m.transfer ? `<div class="tk">${esc(m.transfer)}</div>` : ''}${main}
      ${tt ? `<div class="hd">${m.air ? 'Lịch bay từ' : 'Lịch tàu chạy từ'} ${esc(m.station)}</div><table class="tt"><tr><th>${m.air ? 'Cất cánh' : 'Tàu chạy'}</th><th>Hướng</th><th>${m.air ? 'Tới bến' : 'Tới ga'}</th></tr>${tt}</table>` : ''}
      <div class="hd">${m.air ? 'Vé bay' : 'Vé tàu'} · bạn có ${m.xu} xu · chuyến tới: ${nx}</div>
      ${m.offers.map(o => `<div class="row"><span>${esc(m.station)} → <b>${esc(o.name)}</b> <small>${o.d} m</small></span><b class="pr">${o.price} xu</b><button data-to="${o.to}" ${m.xu < o.price ? 'disabled' : ''}>Mua vé</button></div>`).join('')}
      ${m.ticket ? `<div class="tk">Bạn đang có vé tới ${esc((m.offers.find(o => o.to === m.ticket.to) || {}).name || '')}. ${m.air ? 'Lên khí cầu khi nó đậu trên bãi: bấm chuột phải vào khoang.' : 'Lên tàu khi tàu đỗ ở ga: bấm chuột phải vào toa.'}</div>` : ''}
      <div class="ft">${m.air ? 'Khí cầu đậu ở bến 40 giây, quay mũi rồi cất cánh. Đang đánh nhau thì không lên được. Thoát game giữa chuyến: lần sau bạn ở bến kế tiếp.' : 'Tàu dừng ở ga 40 giây. Đang đánh nhau thì không lên được. Thoát game giữa chuyến: lần sau bạn ở ga kế tiếp.'}</div>${m.talk && m.talk.length ? '<button class="tk2">Hỏi chuyện</button>' : ''}<button class="cl">Đóng</button></div>`;
    d.classList.remove('hidden');
    d.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { g.send({ t: 'ticket', line: m.line, to: +b.dataset.to }); close(); });
    const close = () => { d.classList.add('hidden'); g.overlay = null; lockPointer(); };
    d.querySelector('.cl').onclick = close;
    d.querySelectorAll('[data-main]').forEach(b => b.onclick = () => g.send({ t: 'quest', op: 'main', id: b.dataset.main }));
    const tk = d.querySelector('.tk2'); if (tk) { let i = 0; tk.onclick = () => { d.querySelector('.tx').textContent = '“' + m.talk[i++ % m.talk.length] + '”'; }; }
  }
  // Quầy Gửi Hàng: pick a stack of the bag and a station of the line, the fee by distance shows, goods in transit and goods
  // waiting here are listed with a collect button
  openShip(m) {
    const d = $('#shipdlg'), g = this.g; g.overlay = 'shipdlg'; document.exitPointerLock && document.exitPointerLock();
    const close = () => { d.classList.add('hidden'); g.overlay = null; lockPointer(); }, nm = id => (ITEMS[id] && ITEMS[id].vi) || '?';
    const st = this.shipSel && this.shipSel.at === m.station ? this.shipSel : (this.shipSel = { at: m.station, to: m.dests.length ? m.dests[0].to : 0 });
    const stack = ([sl, id, n]) => `<div class="it" data-sl="${sl}"><img src="${itemIcon(id, 32)}" width="32" height="32"><b>${esc(nm(id))}</b><small>x${n}</small><input type="number" min="1" max="${n}" value="${n}"><button data-send="${sl}">Gửi</button></div>`;
    const dest = m.dests.find(q => q.to === st.to) || m.dests[0];
    const list = its => its.map(([id, n]) => `${esc(nm(id))} x${n}`).join(', ');
    d.innerHTML = `<div class="sd"><div class="nm">Quầy Gửi Hàng<i>${esc(m.station)} · tuyến ${esc(m.line)} · bạn có ${m.xu} xu</i></div>
      <div class="hd">Gửi tới <select class="to">${m.dests.map(q => `<option value="${q.to}" ${q.to === st.to ? 'selected' : ''}>${esc(q.name)} (${q.d} m)</option>`).join('')}</select> <span class="fee"></span></div>
      <div class="bag">${m.bag.length ? m.bag.map(stack).join('') : '<div class="tx">Túi đồ trống.</div>'}</div>
      ${m.ready.length ? `<div class="hd">Hàng đã tới ${esc(m.station)}</div>${m.ready.map(q => `<div class="row"><span>từ ${esc(q.from)}: ${list(q.items)}</span><button data-take="${esc(q.id)}">Nhận hàng</button></div>`).join('')}` : ''}
      ${m.moving.length ? `<div class="hd">Hàng đang trên tàu</div>${m.moving.map(q => `<div class="row"><span>${esc(q.from)} → <b>${esc(q.to)}</b>: ${list(q.items)}</span><b class="pr">còn ${q.in} giây</b></div>`).join('')}` : ''}
      <div class="ft">Hàng đi chuyến tàu kế của tuyến và tới ga nhận đúng lúc tàu tới. Cước tính theo quãng đường và số món. Nhận hàng ở Quầy Gửi Hàng của ga đến.</div><button class="cl">Đóng</button></div>`;
    d.classList.remove('hidden');
    const fee = () => { const q = m.dests.find(o => o.to === st.to), el = d.querySelector('.fee'); if (el && q) el.textContent = 'cước ' + shipFee(q.d, 1) + '+ xu'; };
    d.querySelector('.to').onchange = e => { st.to = +e.target.value; fee(); }; fee(); void dest;
    d.querySelectorAll('[data-send]').forEach(b => b.onclick = () => { const sl = +b.dataset.send, n = +d.querySelector(`.it[data-sl="${sl}"] input`).value || 1; g.send({ t: 'ship', op: 'send', x: m.x, y: m.y, z: m.z, slot: sl, n, to: st.to }); });
    d.querySelectorAll('[data-take]').forEach(b => b.onclick = () => g.send({ t: 'ship', op: 'collect', x: m.x, y: m.y, z: m.z, id: b.dataset.take }));
    d.querySelector('.cl').onclick = close;
  }
  // Bảng Lịch Trình: an NPC station's board shows the line's timetable; a player train's board lists its stops (which
  // station, how long to wait: until full, until empty, or N seconds), reorders, adds, removes, renames, saves
  openSched(m) {
    const d = $('#scheddlg'), g = this.g; g.overlay = 'scheddlg'; document.exitPointerLock && document.exitPointerLock();
    const mm = s => { s = Math.max(0, Math.round(s)); return s >= 60 ? `${Math.floor(s / 60)} phút ${String(s % 60).padStart(2, '0')}` : `${s} giây`; };
    const close = () => { d.classList.add('hidden'); g.overlay = null; lockPointer(); };
    if (m.npc) {
      d.innerHTML = `<div class="sd"><div class="nm">Bảng Lịch Trình<i>${esc(m.station)} · tuyến ${esc(m.lineName)}</i></div><table class="tt"><tr><th>Tàu chạy</th><th>Hướng</th><th>Tới ga</th></tr>${m.timetable.map(r => `<tr><td>${r.in <= 0 ? 'đang đỗ' : 'sau ' + mm(r.in)}</td><td>→ <b>${esc(r.to)}</b></td><td>${r.arr.map(a => `${esc(a[0])}: sau ${mm(a[1])}`).join('<br>')}</td></tr>`).join('')}</table><div class="ft">Vé mua ở Trưởng Ga đứng trên sân ga.</div><button class="cl">Đóng</button></div>`;
      d.classList.remove('hidden'); d.querySelector('.cl').onclick = close; return;
    }
    const steps = m.steps.map(q => ({ ...q })), name = { v: m.name };
    const waitSel = q => `<select data-k="w">${[['full', 'Chờ đầy toa'], ['empty', 'Chờ dỡ hết'], ['n', 'Chờ số giây']].map(([v, t]) => `<option value="${v}" ${(typeof q.wait === 'number' ? 'n' : q.wait) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${typeof q.wait === 'number' ? `<input data-k="n" type="number" min="1" max="600" value="${q.wait}"> giây` : ''}`;
    const draw = () => {
      const state = m.state === 'wait' ? `đang chờ ở ${esc(m.at || '')}` : m.state === 'run' ? `đang chạy tới điểm dừng ${m.i + 1}` : 'đang đứng';
      d.innerHTML = `<div class="sd"><div class="nm">Bảng Lịch Trình<i><input class="tn" value="${esc(name.v)}" maxlength="24"> · ${state} · ${m.trips} chuyến · đã chở ${m.carried} món · toa ${m.wagon} ô</i></div>
        ${m.stations.length < 2 ? '<div class="tx">Đường ray này mới có ' + m.stations.length + ' Nhà Ga. Đặt Nhà Ga cạnh ray để thêm điểm dừng.</div>' : ''}
        <table class="tt sc"><tr><th>#</th><th>Ga</th><th>Chờ</th><th></th></tr>${steps.map((q, i) => `<tr data-i="${i}"><td>${i + 1}</td><td><select data-k="st">${m.stations.map(s => `<option value="${esc(s.id)}" ${s.id === q.station ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></td><td>${waitSel(q)}</td><td><button data-a="up">↑</button><button data-a="dn">↓</button><button data-a="rm">✕</button></td></tr>`).join('')}</table>
        <div class="row2"><button class="add" ${m.stations.length ? '' : 'disabled'}>+ Thêm điểm dừng</button><span class="nt">${esc(m.note || '')}</span></div>
        <div class="ft">Tàu chạy lần lượt từng điểm dừng rồi quay lại điểm đầu. Chờ đầy / chờ dỡ hết: Cửa Bốc Dỡ cạnh rương ở ga đổ hàng vào hoặc lấy hàng ra; quá 3 giây không có gì chuyển thì tàu đi tiếp.</div>
        <button class="sv">Lưu lịch</button><button class="cl">Đóng</button></div>`;
      d.querySelector('.tn').oninput = e => { name.v = e.target.value; };
      d.querySelectorAll('tr[data-i]').forEach(tr => { const i = +tr.dataset.i, q = steps[i];
        tr.querySelector('[data-k=st]').onchange = e => { q.station = e.target.value; };
        tr.querySelector('[data-k=w]').onchange = e => { q.wait = e.target.value === 'n' ? 10 : e.target.value; draw(); };
        const n = tr.querySelector('[data-k=n]'); if (n) n.oninput = e => { q.wait = Math.max(1, Math.min(600, Math.round(+e.target.value || 1))); };
        tr.querySelector('[data-a=up]').onclick = () => { if (i > 0) { [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; draw(); } };
        tr.querySelector('[data-a=dn]').onclick = () => { if (i < steps.length - 1) { [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]]; draw(); } };
        tr.querySelector('[data-a=rm]').onclick = () => { steps.splice(i, 1); draw(); };
      });
      d.querySelector('.add').onclick = () => { if (steps.length < 16 && m.stations.length) { steps.push({ station: m.stations[steps.length % m.stations.length].id, wait: 10 }); draw(); } };
      d.querySelector('.sv').onclick = () => g.send({ t: 'train', op: 'schedule', id: m.id, name: name.v, steps });
      d.querySelector('.cl').onclick = close;
    };
    draw(); d.classList.remove('hidden');
  }
}
const CSS = `#shipdlg{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0006;z-index:40;font:14px system-ui;color:#efe6d2}#shipdlg.hidden{display:none}
#shipdlg .sd{width:min(560px,94vw);max-height:90vh;overflow:auto;background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:16px 18px;box-shadow:0 10px 40px #000a}
#shipdlg .nm{font:600 18px Georgia,serif;color:#f0d890}#shipdlg .nm i{display:block;font:12px system-ui;color:#cbbd9a;font-style:normal;margin-top:2px}#shipdlg .hd{margin:10px 0 6px;color:#f0d890;font-weight:600}#shipdlg .fee{color:#9fe0a8;font-weight:400}
#shipdlg .bag{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;max-height:34vh;overflow:auto}#shipdlg .it{display:flex;gap:6px;align-items:center;padding:3px 4px;border-bottom:1px solid #ffffff14}#shipdlg .it b{flex:1;font-weight:500}#shipdlg .it small{opacity:.7}#shipdlg .it img{image-rendering:pixelated}
#shipdlg .row{display:flex;gap:10px;align-items:center;padding:6px 4px;border-bottom:1px solid #ffffff14}#shipdlg .row span{flex:1}#shipdlg .pr{color:#f0d890}#shipdlg .tx,#shipdlg .ft{margin:8px 0;font-size:12px;opacity:.8;line-height:1.5}
#shipdlg select,#shipdlg input{background:#0006;color:#efe6d2;border:1px solid #d9b25a66;border-radius:5px;padding:2px 4px;font:13px system-ui}#shipdlg input[type=number]{width:3.6em}
#shipdlg button{background:#d9b25a33;border:1px solid #d9b25a88;color:#efe6d2;border-radius:6px;padding:3px 9px;cursor:pointer}#shipdlg .cl{margin-top:10px;float:right}
#stationdlg,#scheddlg{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0006;z-index:40;font:14px system-ui;color:#efe6d2}
#stationdlg.hidden,#scheddlg.hidden{display:none}
#stationdlg .sd{width:min(520px,94vw);background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:16px 18px;box-shadow:0 10px 40px #000a}
#stationdlg .nm{font:600 18px Georgia,serif;color:#f0d890}#stationdlg .nm i{display:block;font:12px system-ui;color:#cbbd9a;font-style:normal;margin-top:2px}
#stationdlg .tx{margin:10px 0;line-height:1.5}#stationdlg .hd{margin:10px 0 6px;color:#f0d890;font-weight:600}
#stationdlg .row{display:flex;gap:10px;align-items:center;padding:6px 4px;border-bottom:1px solid #ffffff14}#stationdlg .row span{flex:1}#stationdlg .row small{opacity:.7}
#stationdlg .pr{color:#f0d890}#stationdlg button{background:#d9b25a33;border:1px solid #d9b25a88;color:#efe6d2;border-radius:6px;padding:4px 10px;cursor:pointer}#stationdlg button:disabled{opacity:.4}
#stationdlg .tk{margin-top:8px;color:#9fe0a8}
#stationdlg .ch{margin:10px 0;padding:8px 10px;border:1px solid #d9b25a66;border-radius:8px;background:#d9b25a14}#stationdlg .ch b{color:#f0d890;display:block}#stationdlg .ch small{display:block;opacity:.8;margin:4px 0;line-height:1.45}#stationdlg .ch .rw{display:block;font-size:12px;color:#cbbd9a;margin-bottom:6px}
#stationdlg .tt,#scheddlg .tt{width:100%;border-collapse:collapse;font-size:13px}#stationdlg .tt th,#scheddlg .tt th{text-align:left;color:#cbbd9a;font-weight:500;padding:3px 4px;border-bottom:1px solid #ffffff22}#stationdlg .tt td,#scheddlg .tt td{padding:4px;border-bottom:1px solid #ffffff10;vertical-align:top}
#scheddlg .sd{width:min(620px,94vw);background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:16px 18px;box-shadow:0 10px 40px #000a}
#scheddlg .nm{font:600 18px Georgia,serif;color:#f0d890}#scheddlg .nm i{display:block;font:12px system-ui;color:#cbbd9a;font-style:normal;margin-top:4px}#scheddlg .tn{width:9em}
#scheddlg select,#scheddlg input{background:#0006;color:#efe6d2;border:1px solid #d9b25a66;border-radius:5px;padding:2px 4px;font:13px system-ui}#scheddlg input[type=number]{width:4.2em;margin:0 4px}
#scheddlg button{background:#d9b25a33;border:1px solid #d9b25a88;color:#efe6d2;border-radius:6px;padding:3px 9px;cursor:pointer;margin-left:3px}#scheddlg .row2{margin-top:8px;display:flex;gap:10px;align-items:center}#scheddlg .nt{color:#9fe0a8}
#scheddlg .tx,#scheddlg .ft{margin:8px 0;font-size:12px;opacity:.8;line-height:1.5}#scheddlg .sv{margin-top:10px}#scheddlg .cl{margin-top:10px;float:right}#stationdlg .tk2{margin-top:12px}#stationdlg .ft{margin-top:10px;font-size:12px;opacity:.75;line-height:1.5}#stationdlg .cl{margin-top:12px;float:right}`;
