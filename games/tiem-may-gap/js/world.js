// Hiển thị 3D của Tiệm Máy Gắp. Chỉ ĐỌC trạng thái từ sim (sim là nguồn sự thật), không quyết luật chơi.
// Ngân sách: tối đa 80 draw call. Sàn/tường gộp theo pack, quà/tiền/bóng/glow là InstancedMesh, chữ nổi và bong bóng là DOM.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { inst, character, template, packMaterial } from './assets.js';
import { FX } from './fx.js';
import {
  AREA_Z, SLOTS, SLOT_X, COUNTER, WAREHOUSE, TRAY, CRATE, DOOR, PRIZES, PRIZE_IDS, TIERS, MACHINES, DECOS, WORKER_ROLES, PADS, SNACK_SLOT,
} from './data.js';

const TMP_M = new THREE.Matrix4(), TMP_Q = new THREE.Quaternion(), TMP_E = new THREE.Euler(), TMP_V = new THREE.Vector3(), TMP_S = new THREE.Vector3(), TMP_C = new THREE.Color();
// Chế độ gắp: lùi camera để thấy cả hố + kho, hố nằm nửa trên màn hình (nút GẮP! nằm dưới, không che hố).
export const CLAW_CAM = { spanX: 2.9, spanZ: 2.9, pitch: 62, tz: -0.75 };
const ease = t => 1 - Math.pow(1 - t, 3);
const backOut = t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

// Model nén meshopt dùng thuộc tính lượng tử hoá (Int16...): đổi sang Float32 để gộp được.
function floatGeom(src, matrix, skinned) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const a = src.attributes[k]; if (!a) continue;
    const n = a.count, sz = a.itemSize, arr = new Float32Array(n * sz);
    for (let i = 0; i < n; i++) {
      if (skinned && k === 'position') { skinned.getVertexPosition(i, TMP_V); arr[i * 3] = TMP_V.x; arr[i * 3 + 1] = TMP_V.y; arr[i * 3 + 2] = TMP_V.z; continue; }
      arr[i * sz] = a.getX(i); arr[i * sz + 1] = a.getY(i); if (sz > 2) arr[i * sz + 2] = a.getZ(i);
    }
    g.setAttribute(k, new THREE.BufferAttribute(arr, sz));
  }
  if (src.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1));
  if (skinned) { const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals(); if (matrix) ng.applyMatrix4(matrix); return ng; }
  if (matrix) g.applyMatrix4(matrix);
  return g;
}

// ---- Hình học tĩnh từ model đã nạp (kể cả mesh skin của nhân vật, dùng làm thú bông) ----
function staticGeom(id, extra) {
  const root = template(id); root.updateMatrixWorld(true);
  const gs = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = floatGeom(o.geometry, o.matrixWorld, o.isSkinnedMesh ? o : null);
    if (extra) g.applyMatrix4(extra);
    gs.push(g.index ? g.toNonIndexed() : g);
  });
  return mergeGeometries(gs, false);
}
function placeMatrix(x, y, z, ry, s, sy = s, sz = s) { TMP_E.set(0, ry, 0); TMP_Q.setFromEuler(TMP_E); return TMP_M.compose(TMP_V.set(x, y, z), TMP_Q, TMP_S.set(s, sy, sz)).clone(); }
// Gộp nhiều bản đặt model cùng pack thành 1 mesh mỗi pack
function mergeStatic(list, tint) {
  const byPack = new Map();
  for (const it of list) {
    const root = template(it.id); root.updateMatrixWorld(true);
    const pm = placeMatrix(it.x || 0, it.y || 0, it.z || 0, it.ry || 0, it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1);
    root.traverse(o => {
      if (!o.isMesh) return;
      const g = floatGeom(o.geometry, TMP_M.multiplyMatrices(pm, o.matrixWorld));
      const pack = it.id.split('/')[0];
      if (!byPack.has(pack)) byPack.set(pack, []);
      byPack.get(pack).push(g.index ? g.toNonIndexed() : g);
    });
  }
  const grp = new THREE.Group();
  for (const [pack, gs] of byPack) { let mat = packMaterial(pack); if (tint) { mat = mat.clone(); mat.color = new THREE.Color(tint); }
    const m = new THREE.Mesh(mergeGeometries(gs, false), mat); m.frustumCulled = false; grp.add(m); }
  return grp;
}
// Một model nhiều mesh → một mesh gộp (1 draw call mỗi vật thay vì N); hình học dùng chung theo id.
const mergedCache = new Map();
function mergedObj(id) {
  let g = mergedCache.get(id); if (!g) { g = staticGeom(id); mergedCache.set(id, g); }
  const m = new THREE.Mesh(g, packMaterial(id.split('/')[0])); m.userData.merged = true; return m;
}
function colorBox(w, h, d, x, y, z, hex) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z);
  const c = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a2150);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xa08fc9, 1.45));
    const d = new THREE.DirectionalLight(0xfff0d6, 1.5); d.position.set(3, 7, 5); this.scene.add(d);
    this.fx = new FX(this.scene);
    this.camTarget = new THREE.Vector3(0, 0, 3); this.camSmooth = new THREE.Vector3(0, 0, 3);
    this.zoom = 0;             // 0 = tiệm, 1 = cận cảnh kho gắp
    this.chars = new Map();    // id sim -> {char, last}
    this.machineViews = new Map(); this.padViews = new Map(); this.deco = new Map(); this.workerViews = new Map();
    this.flyers = []; this.t = 0; this.frames = []; this.lastCalls = 0;
    this.areaGroups = [];
  }

  async build(sim) {
    this.sim = sim;
    this.buildAreas(); this.buildWarehouse(); this.buildStations();
    this.buildPools();
    this.player = this.makeChar('arcade/character-gamer', 0, 4.7);
    this.player.s = 1.25; this.player.char.obj.scale.setScalar(1.25);
    this.resize();
    this.syncStatic();
  }

  // ---------- Dựng khu ----------
  buildAreas() {
    this.floorRoot = new THREE.Group(); this.scene.add(this.floorRoot);
    for (let a = 1; a <= 3; a++) {
      const { min, max } = AREA_Z[a - 1], list = [];
      const rows = Math.ceil(max - min);
      for (let r = 0; r < rows; r++) for (let c = -3; c <= 3; c++) {
        const z = max - 0.5 - r, odd = (r + c + 400) % 2;
        const id = a === 1 ? (odd ? 'arcade/floor' : 'shop/floor-wood') : a === 2 ? (odd ? 'shop/floor' : 'arcade/floor') : (odd ? 'arena/floor' : 'arena/floor-detail');
        list.push({ id, x: c, y: 0.004 * a, z });
      }
      for (let r = 0; r < rows; r++) {
        const z = max - 0.5 - r, id = 'arcade/wall';
        list.push({ id, x: -3.6, z, ry: Math.PI / 2, s: 1.02, sy: 0.85, sz: 0.4 }); list.push({ id, x: 3.6, z, ry: -Math.PI / 2, s: 1.02, sy: 0.85, sz: 0.4 });
      }
      if (a === 3) for (let c = -3; c <= 3; c++) list.push({ id: 'arcade/wall', x: c, z: min - 0.2, ry: 0, s: 1.02, sy: 0.85, sz: 0.4 });
      const g = mergeStatic(list, a === 2 ? 0xe6b8ff : a === 3 ? 0xffe0a0 : 0); g.visible = false; this.scene.add(g); this.areaGroups[a] = g;
    }
    // hàng rào chặn cổng
    this.fences = [];
    for (const [i, z] of [[2, AREA_Z[0].min + 0.05], [3, AREA_Z[1].min + 0.05]]) {
      const list = []; for (let c = -3; c <= 3; c++) list.push({ id: 'shop/fence', x: c + 0.4, z, ry: 0, s: 1.0 });
      const g = mergeStatic(list); this.scene.add(g); this.fences[i] = g;
      // biển "ĐANG XÂY": vài cọc
    }
    // thảm cửa
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc2185b }));
    mat.position.set(0, 0.03, 5.15); this.scene.add(mat);
  }

  buildWarehouse() {
    const g = [], W = WAREHOUSE;
    g.push(colorBox(1.84, 0.36, 0.94, 0, 0.18, 0, 0x6f56b8));
    g.push(colorBox(1.64, 0.03, 0.74, 0, 0.375, 0, 0x2f2757));
    g.push(colorBox(1.9, 0.05, 1.0, 0, 0.385 + 0.02, 0, 0x8a6fe0).applyMatrix4(new THREE.Matrix4().makeScale(1, 0.01, 1)));
    for (const [x, z] of [[-0.9, -0.46], [0.9, -0.46]]) g.push(colorBox(0.07, 0.95, 0.07, x, 0.85, z, 0xffd23f));
    for (const x of [-0.9, 0.9]) g.push(colorBox(0.06, 0.06, 0.92, x, 1.33, 0, 0xffd23f));
    g.push(colorBox(1.9, 0.07, 0.07, 0, 1.33, -0.46, 0xffd23f));
    g.push(colorBox(0.9, 0.2, 0.05, 0, 1.52, -0.46, 0xff5da2));      // biển hiệu
    const mesh = new THREE.Mesh(mergeGeometries(g, false), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.position.set(W.x, 0, W.z); this.scene.add(mesh);
    this.whTable = mesh;
    // khay lấy quà
    const tray = new THREE.Mesh(mergeGeometries([colorBox(0.8, 0.06, 0.5, 0, 0.03, 0, 0xffd23f), colorBox(0.74, 0.03, 0.44, 0, 0.07, 0, 0xfff1b8)], false), new THREE.MeshLambertMaterial({ vertexColors: true }));
    tray.position.set(TRAY.x, 0, TRAY.z); this.scene.add(tray);
    // móc gắp
    const hub = (r) => {
      const gs = [colorBox(0.14, 0.06, 0.14, 0, 0, 0, 0xcfd8dc)];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const b = colorBox(0.03, 0.2, 0.03, Math.cos(a) * r, -0.12, Math.sin(a) * r, 0xff5d5d); gs.push(b); }
      return mergeGeometries(gs, false);
    };
    this.clawOpen = hub(0.11); this.clawShut = hub(0.045);
    this.clawMesh = new THREE.Mesh(this.clawOpen, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0xe9e4f5 }));
    this.scene.add(this.clawMesh, this.rope);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2), ringMat); this.ring.renderOrder = 5; this.ring.visible = false;
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.86).rotateX(-Math.PI / 2), ringMat); this.lane.renderOrder = 5; this.lane.visible = false;
    this.scene.add(this.ring, this.lane);
    // quầy đổi xu
    this.counterObj = mergedObj('arcade/cash-register'); this.counterObj.position.set(COUNTER.x, 0, COUNTER.z); this.counterObj.rotation.y = Math.PI / 2; this.counterObj.scale.setScalar(1.55); this.scene.add(this.counterObj);
    this.signObj = mergedObj('arcade/prizes'); this.signObj.position.set(WAREHOUSE.x + 0.1, 0, WAREHOUSE.z - 0.78); this.signObj.scale.setScalar(1.1); this.scene.add(this.signObj);
  }
  buildStations() {
    this.crateObj = mergedObj('dungeon/chest'); this.crateObj.position.set(CRATE.x, 0, CRATE.z); this.crateObj.scale.setScalar(1.5);
    const gm = packMaterial('dungeon').clone(); gm.color = new THREE.Color(1.4, 1.15, 0.45); gm.emissive = new THREE.Color(0x553300);
    this.crateObj.traverse(o => { if (o.isMesh) o.material = gm; });
    this.scene.add(this.crateObj);
  }

  // ---------- Pool InstancedMesh ----------
  buildPools() {
    // quà
    this.prizeIM = {};
    for (const id of PRIZE_IDS) {
      const P = PRIZES[id], geo = staticGeom(P.model);
      if (P.tilt) geo.rotateX(-P.tilt);   // đồ dẹt (bánh gừng) nằm nghiêng cho camera nhìn thấy mặt
      geo.computeBoundingBox(); const bb = geo.boundingBox;
      geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      geo.scale(0.5 / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z), 0.5 / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z), 0.5 / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z));
      const im = new THREE.InstancedMesh(geo, packMaterial(P.model.split('/')[0]), 90);
      im.count = 0; im.frustumCulled = false; this.scene.add(im); this.prizeIM[id] = im;
    }
    // tiền
    const bill = new THREE.BoxGeometry(0.15, 0.03, 0.09);
    this.cashIM = new THREE.InstancedMesh(bill, new THREE.MeshLambertMaterial({ color: 0xffffff }), 360);
    this.cashIM.count = 0; this.cashIM.frustumCulled = false; this.scene.add(this.cashIM);
    for (let i = 0; i < 360; i++) this.cashIM.setColorAt(i, TMP_C.set(i % 3 ? 0x58d36b : 0x7ee08d));
    // bục trưng bày trên máy
    this.plateIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 0.3), new THREE.MeshLambertMaterial({ color: 0xffffff }), 40);
    this.plateIM.count = 0; this.plateIM.frustumCulled = false; this.scene.add(this.plateIM);
    // vòng sáng sàn
    const gtex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 4, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    this.glowIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gtex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 24);
    this.glowIM.count = 0; this.glowIM.frustumCulled = false; this.glowIM.renderOrder = 2; this.scene.add(this.glowIM);
    // bóng tròn
    this.shadowIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: gtex, color: 0x1b0f33, transparent: true, opacity: 0.55, depthWrite: false }), 32);
    this.shadowIM.count = 0; this.shadowIM.frustumCulled = false; this.shadowIM.renderOrder = 1; this.scene.add(this.shadowIM);
    this.padTex = this.padMeshes = [];
    for (let i = 0; i < 4; i++) {
      const c = document.createElement('canvas'); c.width = c.height = 192;
      const tex = new THREE.CanvasTexture(c);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.position.y = 0.04; m.visible = false; m.renderOrder = 3; m.userData = { c, tex, key: '' }; this.scene.add(m); this.padMeshes.push(m);
    }
  }

  // ---------- Nhân vật ----------
  makeChar(id, x, z, extra = {}) {
    const ch = character(id); ch.obj.position.set(x, 0, z);
    this.scene.add(ch.obj); ch.play('idle');
    return { char: ch, x, z, px: x, pz: z, s: 1, ...extra };
  }
  syncChar(v, x, z, face, dt, forceAnim) {
    v.px = v.x; v.pz = v.z; v.x = x; v.z = z;
    const o = v.char.obj, mv = Math.hypot(v.x - v.px, v.z - v.pz) / Math.max(dt, 1e-3);
    o.position.set(x, 0, z);
    let da = face - o.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); o.rotation.y += da * Math.min(1, dt * 12);
    const a = forceAnim || (mv > 0.3 ? (mv > 2.6 ? 'sprint' : 'walk') : 'idle');
    v.char.play(a, { speed: a === 'walk' ? 1.1 : 1 });
    v.char.mixer.update(dt);
  }

  // ---------- Đồng bộ đối tượng tĩnh theo sim ----------
  syncStatic() {
    const S = this.sim.S;
    for (let a = 1; a <= 3; a++) this.areaGroups[a].visible = a <= S.area;
    if (this.fences[2]) this.fences[2].visible = S.area < 2;
    if (this.fences[3]) this.fences[3].visible = S.area < 3;
    for (const m of S.machines) if (!this.machineViews.has(m.id)) this.addMachineView(m);
    for (const p of PADS) {
      if (!S.padsDone[p.id] || this.deco.has(p.id)) continue;
      if (p.kind === 'deco') { const D = DECOS[p.deco], o = mergedObj(D.model); const q = this.sim.padPos(p); o.position.set(q.x, 0, q.z); o.scale.setScalar(D.s); o.userData.born = this.t; this.scene.add(o); this.deco.set(p.id, o); }
      else if (p.kind === 'snack') { const sl = SLOTS[SNACK_SLOT], o = mergedObj('shop/display-bread'); o.position.set(sl.x, 0, sl.z); o.rotation.y = sl.ry; o.scale.setScalar(1.55); o.userData.born = this.t; this.scene.add(o); this.deco.set(p.id, o); }
    }
    for (const w of S.workers) if (!this.workerViews.has(w.id)) {
      const mid = w.role === 'vip' ? WORKER_ROLES.vip.model : WORKER_ROLES[w.role].model;
      const v = this.makeChar(mid, w.x, w.z); v.born = this.t; v.char.obj.scale.setScalar(1.2); v.s = 1.2;
      this.workerViews.set(w.id, v);
    }
  }
  addMachineView(m) {
    const D = MACHINES[m.type], o = mergedObj(D.model), sl = SLOTS[m.slot];
    o.position.set(sl.x, 0, sl.z); o.rotation.y = sl.ry; o.scale.setScalar(D.s);
    if (m.skin === 'gold') this.skin(o);
    this.scene.add(o);
    this.machineViews.set(m.id, { obj: o, m, born: this.t, shake: 0, baseS: D.s });
  }
  skin(o) {
    if (!this.goldMat) {
      const src = packMaterial('arcade'); this.goldMat = src.clone(); this.goldMat.color = new THREE.Color(1.5, 1.2, 0.55); this.goldMat.emissive = new THREE.Color(0x4a3300);
    }
    o.traverse(x => { if (x.isMesh) x.material = this.goldMat; });
  }
  applyGoldSkin() { for (const v of this.machineViews.values()) if (v.m.type === 'claw') this.skin(v.obj); }

  // ---------- Sự kiện sim → hiệu ứng ----------
  onEvent(e) {
    const S = this.sim.S;
    switch (e.t) {
      case 'pay': this.flyBills(this.custPos(e.id) || e, this.pileSpot(e.kind), 3, 0.55, false); break;
      case 'collect': {
        const from = this.pileSpot(e.kind), to = e.worker ? from : { x: S.p.x, z: S.p.z };
        this.flyBills(from, to, Math.min(10, 3 + Math.floor(Math.sqrt(e.amount))), 0.5, true);
        break;
      }
      case 'pad_done': this.syncStatic(); this.fx.burst('star', { x: e.x, y: 0.6, z: e.z }, 30, { color: 0xffe066, speed: 4.2, life: 1, size: 1.1, lift: 2.5 }); this.fx.burst('dot', { x: e.x, y: 0.5, z: e.z }, 22, { color: 0x6cf0ff, speed: 4.5, life: 0.9, size: 0.4, gravity: 8, jitter: 0.8 }); this.fx.shake(0.1, 0.25); break;
      case 'caught': this.fx.burst('star', { x: e.x, y: 0.6, z: e.z }, e.tier >= 2 ? 24 : 8, { color: TIERS[e.tier].hex, speed: 3, life: 0.7, size: e.tier >= 2 ? 1 : 0.6, lift: 2 }); break;
      case 'play_end': { const v = [...this.machineViews.values()].find(x => x.m.slot === e.slot); if (v) { v.shake = 0; v.pop = this.t; } this.fx.burst(e.tier >= 2 ? 'star' : 'dot', { x: e.x * 0.85, y: 0.9, z: e.z }, e.tier >= 2 ? 20 : 6, { color: TIERS[e.tier].hex, speed: 2.4, life: 0.7, size: 0.6 }); break; }
      case 'crate': this.fx.burst('star', { x: e.x, y: 0.8, z: e.z }, 40, { color: 0xffd23f, speed: 5, life: 1.1, size: 1.2, lift: 3 }); break;
      case 'worker_catch': break;
      case 'deliver': { const sl = SLOTS[e.slot]; this.flyPrize(e.from === 'player' ? { x: S.p.x, z: S.p.z, y: 1.3 } : { x: e.x, z: e.z, y: 0.9 }, { x: sl.x, z: sl.z, y: 1.1 }, e.prize); break; }
    }
  }
  custPos(id) { const v = this.chars.get(id); return v ? { x: v.x, z: v.z } : null; }
  pileSpot(kind) {
    if (kind === 'counter') return { x: COUNTER.x + 0.5, z: COUNTER.z + 0.9 };
    if (kind === 'snack') { const sl = SLOTS[SNACK_SLOT]; return { x: sl.side * 1.95, z: sl.z + 0.62 }; }
    const sl = SLOTS[kind]; return sl ? { x: sl.side * 1.95, z: sl.z + 0.62 } : { x: 0, z: 3 };
  }
  flyBills(a, b, n, dur, toPlayer) {
    for (let i = 0; i < n; i++) this.flyers.push({ kind: 'bill', ax: a.x + (Math.random() - 0.5) * 0.3, az: a.z + (Math.random() - 0.5) * 0.3, ay: 0.5, bx: b.x, bz: b.z, by: toPlayer ? 0.9 : 0.15, t: -i * 0.05, dur, spin: Math.random() * 6 });
  }
  flyPrize(a, b, id) { this.flyers.push({ kind: 'prize', id: PRIZES[id] ? id : 'ginger', ax: a.x, az: a.z, ay: a.y, bx: b.x, bz: b.z, by: b.y, t: 0, dur: 0.4, spin: 0 }); }

  // ---------- Camera ----------
  resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, w < 800 ? 2 : 1.5);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.fx.setScale(h * dpr * 0.9);
  }
  camDist(spanX, spanZ) {
    const a = this.camera.aspect, vf = this.camera.fov * Math.PI / 360;
    const hf = Math.atan(Math.tan(vf) * a);
    return Math.max(spanX / 2 / Math.tan(hf), spanZ / 2 / Math.tan(vf));
  }
  updateCamera(dt, claw) {
    const S = this.sim.S, P = S.p;
    this.zoom += ((claw ? 1 : 0) - this.zoom) * Math.min(1, dt * 5);
    const z = this.zoom;
    let ai = 0; for (let k = 0; k < S.area; k++) if (P.z <= AREA_Z[k].max + 0.3) ai = k;
    const A = AREA_Z[ai], follow = Math.max(A.min + 2.6, Math.min(A.max - 5.0, P.z - 1.0));
    const tx = THREE.MathUtils.lerp(P.x * 0.1, WAREHOUSE.x + 0.1, z), tz = THREE.MathUtils.lerp(follow, WAREHOUSE.z + CLAW_CAM.tz, z);
    this.camTarget.set(tx, 0, tz);
    this.camSmooth.lerp(this.camTarget, Math.min(1, dt * 4.5));
    const pitch = THREE.MathUtils.lerp(58, CLAW_CAM.pitch, z) * Math.PI / 180;
    const d = THREE.MathUtils.lerp(this.camDist(7.7, 8.6), this.camDist(CLAW_CAM.spanX, CLAW_CAM.spanZ), z);
    this.camera.position.set(this.camSmooth.x, Math.sin(pitch) * d, this.camSmooth.z + Math.cos(pitch) * d);
    this.camera.lookAt(this.camSmooth.x, THREE.MathUtils.lerp(0, 0.3, z), this.camSmooth.z);
  }
  project(x, y, z) {
    TMP_V.set(x, y, z).project(this.camera);
    return { x: (TMP_V.x + 1) / 2 * innerWidth, y: (1 - TMP_V.y) / 2 * innerHeight, vis: TMP_V.z < 1 && TMP_V.z > -1 };
  }
  groundAt(px, py) {
    const ndc = new THREE.Vector2(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  // ---------- Khung hình ----------
  frame(dt) {
    const sim = this.sim, S = sim.S, P = S.p, C = sim.claw;
    this.t += dt;
    const clawOn = C.phase !== 'off';
    // người chơi (ẩn khi camera đã lùi vào chế độ gắp: khỏi che mép hố)
    const pv = this.player; pv.char.obj.visible = this.zoom < 0.35;
    const spawnPrizeAnim = clawOn ? 'idle' : (P.carry.length ? (P.moving ? 'walk' : 'idle') : null);
    this.syncChar(pv, P.x, P.z, clawOn ? Math.PI : P.face, dt, clawOn ? 'interact-right' : (P.moving ? 'sprint' : null));
    // khách
    const seen = new Set();
    for (const c of sim.customers) {
      seen.add(c.id);
      let v = this.chars.get(c.id);
      if (!v) { v = this.makeChar(c.model, c.x, c.z); v.char.obj.scale.setScalar(1.2); v.s = 1.2; v.born = this.t; this.chars.set(c.id, v); }
      const anim = c.state === 'play' ? 'interact-right' : (c.state === 'buy' || c.state === 'snack' ? 'interact-left' : null);
      this.syncChar(v, c.x, c.z, c.face, dt, anim);
    }
    for (const [id, v] of this.chars) if (!seen.has(id)) { this.scene.remove(v.char.obj); v.char.obj.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); this.chars.delete(id); }
    // nhân viên
    for (const w of S.workers) {
      const v = this.workerViews.get(w.id); if (!v) continue;
      const mech = w.role === 'mechanic' || w.role === 'vip';
      this.syncChar(v, w.x, w.z, mech ? Math.PI : (w.face || 0), dt, mech ? 'interact-right' : (w.st === 'drop' ? 'interact-right' : null));
      const k = Math.min(1, (this.t - v.born) / 0.5); v.char.obj.scale.setScalar(1.2 * backOut(k));
    }
    for (const v of this.chars.values()) { const k = Math.min(1, (this.t - v.born) / 0.25); v.char.obj.scale.setScalar(1.2 * k); }
    // máy
    for (const mv of this.machineViews.values()) {
      const m = mv.m, k = Math.min(1, (this.t - mv.born) / 0.55), playing = !!m.busy;
      const pulse = mv.pop ? Math.max(0, 1 - (this.t - mv.pop) / 0.35) : 0;
      mv.obj.scale.setScalar(mv.baseS * backOut(k) * (1 + pulse * 0.1));
      mv.obj.rotation.z = playing ? Math.sin(this.t * 40) * 0.015 : 0;
      mv.obj.position.y = playing ? Math.abs(Math.sin(this.t * 9)) * 0.012 : 0;
    }
    for (const o of this.deco.values()) { o.visible = !(this.zoom > 0.35 && o.position.z > 4.3); const k = Math.min(1, (this.t - o.userData.born) / 0.55); o.scale.setScalar((o.userData.s0 || (o.userData.s0 = o.scale.x)) * backOut(k)); }
    this.crateObj.visible = sim.crateReady();
    this.crateObj.rotation.y = this.t * 1.2; this.crateObj.position.y = 0.08 + Math.sin(this.t * 3) * 0.05;
    this.updatePool(dt);
    this.updateClaw();
    this.updatePads();
    this.updateCamera(dt, clawOn || this.zoomHold);
    this.fx.update(dt, this.camera);
    const r = this.renderer;
    r.info.autoReset = false; r.info.reset();
    const t0 = performance.now();
    r.render(this.scene, this.camera);
    this.lastCalls = r.info.render.calls; this.lastTris = r.info.render.triangles;
    this.frames.push(performance.now() - t0 + 0); if (this.frames.length > 600) this.frames.shift();
  }

  updatePool(dt) {
    const sim = this.sim, S = sim.S, P = S.p, C = sim.claw;
    const counts = {}; for (const id of PRIZE_IDS) counts[id] = 0;
    const put = (id, x, y, z, ry, s) => {
      const im = this.prizeIM[id], i = counts[id]; if (i >= 90) return;
      counts[id]++; const P0 = PRIZES[id];
      im.setMatrixAt(i, placeMatrix(x, y, z, ry, s * P0.s));
    };
    // quà trong hố
    const clawOn = C.phase !== 'off';
    for (const o of C.pit) {
      const bob = o.tier >= 2 ? Math.sin(this.t * 3 + o.id) * 0.02 : 0;
      const tg = clawOn && C.target === o && (C.phase === 'sweepZ' || C.phase === 'drop');
      put(o.prize, WAREHOUSE.x + o.x, 0.4 + bob + (tg ? 0.05 + Math.sin(this.t * 12) * 0.02 : 0), WAREHOUSE.z + o.z, o.id * 1.7 + (o.tier >= 2 ? this.t * 0.8 : 0), 0.72 * (tg ? 1.25 : 1) * (o.tier >= 2 ? 1.1 : 1));
      if (o.tier >= 2 && clawOn && Math.random() < dt * 0.9) this.fx.burst('star', { x: WAREHOUSE.x + o.x, y: 0.75, z: WAREHOUSE.z + o.z }, 1, { color: TIERS[o.tier].hex, speed: 0.4, life: 0.8, size: 0.5, gravity: -0.5, up: 0.5 });
    }
    // quà đang kẹp
    if (C.result && C.result.length && (C.phase === 'grab' || C.phase === 'rise' || C.phase === 'result')) {
      C.result.forEach((o, i) => put(o.prize, WAREHOUSE.x + C.x + i * 0.12, 0.28 + C.y * 0.35 + 0.0, WAREHOUSE.z + C.z, this.t * 3, 0.62 * (o.tier >= 2 ? 1.0 + 0.9 * Math.min(1, (1 - C.y) + (C.phase === 'result' ? 1 : 0)) : 1)));
    }
    const view = this.zoom > 0.35;   // chế độ gắp: ẩn chồng quà trên đầu người chơi/nhân viên và khay
    // khay
    if (!view) S.tray.forEach((id, i) => put(id, TRAY.x + ((i % 3) - 1) * 0.25, 0.08 + Math.floor(i / 3) * 0.17, TRAY.z + (((i / 3) | 0) % 2 ? 0.08 : -0.08), i * 1.3, 0.62));
    // túi người chơi
    if (!view) P.carry.forEach((id, i) => put(id, P.x + Math.sin(this.t * 4 + i) * 0.02, 1.15 + i * 0.2, P.z, this.t * 1.5 + i, 0.6));
    // túi nhân viên giao hàng
    if (!view) for (const w of S.workers) w.carry && w.carry.forEach((id, i) => put(id, w.x, 1.15 + i * 0.2, w.z, i, 0.55));
    // máy: bục + quà
    let plates = 0, glows = 0;
    for (const mv of this.machineViews.values()) {
      const m = mv.m, D = MACHINES[m.type], sl = SLOTS[m.slot], top = D.h * D.s * Math.min(1, (this.t - mv.born) / 0.55) + 0.16;
      const n = m.stock.length, cap = sim.machineCap(m);
      const per = 0.2, w0 = Math.max(0.5, cap * per), colN = cap;
      // bục theo trục z của máy (máy xoay 90° nên hàng chạy dọc trục z)
      TMP_M.compose(TMP_V.set(sl.x, top - 0.02, sl.z), TMP_Q.identity(), TMP_S.set(0.28, 1, w0 + 0.1));
      if (plates < 40) { this.plateIM.setMatrixAt(plates, TMP_M); this.plateIM.setColorAt(plates, TMP_C.set(n ? TIERS[sim.maxTier(m)].hex : 0x6b5a99)); plates++; }
      m.stock.forEach((id, i) => put(id, sl.x, top + 0.01, sl.z + (i - (colN - 1) / 2) * per, 0.4 + i, 0.52));
      const mt = sim.maxTier(m);
      if (mt >= 1 && glows < 24) { TMP_M.compose(TMP_V.set(sl.x * 0.93, 0.03, sl.z), TMP_Q.identity(), TMP_S.set(1.7, 1, 1.7)); this.glowIM.setMatrixAt(glows, TMP_M); this.glowIM.setColorAt(glows, TMP_C.set(TIERS[mt].hex).multiplyScalar(0.6 + 0.4 * Math.sin(this.t * 4 + glows) * (mt >= 2 ? 1 : 0.4))); glows++; }
    }
    // cổng ô đang trả tiền: không cần
    // quà bay
    this.flyers.forEach(f => { if (f.kind === 'prize') { f.t += dt; const k = Math.min(1, f.t / f.dur); put(f.id, f.ax + (f.bx - f.ax) * ease(k), f.ay + (f.by - f.ay) * k + Math.sin(k * Math.PI) * 0.6, f.az + (f.bz - f.az) * ease(k), k * 6, 0.55); } });
    for (const id of PRIZE_IDS) { const im = this.prizeIM[id]; im.count = counts[id]; im.instanceMatrix.needsUpdate = true; }
    this.plateIM.count = plates; this.plateIM.instanceMatrix.needsUpdate = true; if (this.plateIM.instanceColor) this.plateIM.instanceColor.needsUpdate = true;
    this.glowIM.count = glows; this.glowIM.instanceMatrix.needsUpdate = true; if (this.glowIM.instanceColor) this.glowIM.instanceColor.needsUpdate = true;

    // tiền: chồng tại trạm + tờ bay
    let n = 0; const addBill = (x, y, z, ry) => { if (n < 360) this.cashIM.setMatrixAt(n++, placeMatrix(x, y, z, ry, 1)); };
    const stack = (spot, val, unit) => {
      const cnt = Math.min(14, Math.ceil(Math.log2(1 + val / unit) * 2.4));
      for (let i = 0; i < cnt; i++) addBill(spot.x + (i % 2 ? 0.09 : -0.09), 0.03 + Math.floor(i / 2) * 0.034, spot.z + ((i >> 1) % 2 ? 0.02 : -0.02), (i % 2 ? 0.25 : -0.2) + (i % 3) * 0.05);
    };
    const mt = sim.incomeMult();
    stack(this.pileSpot('counter'), S.counterPile, 6 * mt);
    if (sim.hasSnack()) stack(this.pileSpot('snack'), S.snackPile, 8 * mt);
    for (const mv of this.machineViews.values()) if (mv.m.pile > 0.5) stack(this.pileSpot(mv.m.slot), mv.m.pile, 6 * mt);
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i]; if (f.kind !== 'bill') { if (f.t >= f.dur) this.flyers.splice(i, 1); continue; }
      f.t += dt; if (f.t < 0) continue;
      const k = Math.min(1, f.t / f.dur), e = ease(k);
      addBill(f.ax + (f.bx - f.ax) * e, f.ay + (f.by - f.ay) * k + Math.sin(k * Math.PI) * 0.7, f.az + (f.bz - f.az) * e, f.spin + k * 9);
      if (k >= 1) this.flyers.splice(i, 1);
    }
    this.cashIM.count = n; this.cashIM.instanceMatrix.needsUpdate = true;

    // bóng
    let sc = 0; const shadow = (x, z, r) => { if (sc < 32) { this.shadowIM.setMatrixAt(sc++, TMP_M.compose(TMP_V.set(x, 0.012, z), TMP_Q.identity(), TMP_S.set(r, 1, r))); } };
    shadow(P.x, P.z, 0.85); for (const c of sim.customers) shadow(c.x, c.z, 0.8); for (const w of S.workers) shadow(w.x, w.z, 0.8);
    this.shadowIM.count = sc; this.shadowIM.instanceMatrix.needsUpdate = true;
  }

  updateClaw() {
    const C = this.sim.claw, W = WAREHOUSE;
    const x = W.x + C.x, z = W.z + C.z;
    const on = C.phase !== 'off';
    const hy = on ? 0.62 + C.y * 0.58 : 1.2;
    const cx = on ? x : W.x, cz = on ? z : W.z;
    this.clawMesh.position.set(cx, hy, cz);
    this.clawMesh.geometry = (C.phase === 'grab' || C.phase === 'rise' || C.phase === 'result') && !C.miss ? this.clawShut : this.clawOpen;
    this.rope.position.set(cx, hy, cz); this.rope.scale.y = Math.max(0.01, 1.33 - hy);
    const aiming = C.phase === 'sweepX' || C.phase === 'sweepZ';
    this.ring.visible = on && C.phase !== 'result'; this.lane.visible = C.phase === 'sweepZ';
    const r = this.sim.upVal('radius'); this.ring.scale.set(r, 1, r); this.ring.position.set(x, 0.44, z);
    this.lane.position.set(W.x + (C.lockX || 0), 0.44, W.z);
    this.ring.material.opacity = aiming ? 0.6 + 0.3 * Math.sin(this.t * 14) : 0.9;
    this.ring.material.color.set(C.target && on ? TIERS[C.target.tier].hex : 0xffffff);   // màu vòng = bậc của món sẽ kẹp
  }

  updatePads() {
    const sim = this.sim, S = sim.S, vis = sim.visiblePads(), P = S.p;
    this.padMeshes.forEach((m, i) => {
      const p = vis[i]; if (!p) { m.visible = false; return; }
      const q = sim.padPos(p), paid = S.padPaid[p.id] || 0, prog = paid / p.cost, afford = S.cash + paid >= p.cost;
      const near = sim.padOn === p;
      m.visible = this.zoom < 0.35; m.position.set(q.x, 0.04, q.z);
      const sc = 1 + (near ? 0.12 : 0) + (afford ? Math.sin(this.t * 5) * 0.04 : 0); m.scale.set(sc, 1, sc);
      const key = `${p.id}|${Math.round(prog * 60)}|${afford ? 1 : 0}|${near ? 1 : 0}`;
      if (m.userData.key !== key) {
        m.userData.key = key;
        const c = m.userData.c, g = c.getContext('2d'); g.clearRect(0, 0, 192, 192);
        g.beginPath(); g.arc(96, 96, 78, 0, Math.PI * 2); g.fillStyle = afford ? 'rgba(80,220,120,.55)' : 'rgba(30,20,60,.55)'; g.fill();
        g.lineWidth = 12; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke();
        if (prog > 0) { g.beginPath(); g.arc(96, 96, 78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); g.strokeStyle = '#ffd23f'; g.lineWidth = 14; g.stroke(); }
        g.beginPath(); g.arc(96, 96, 50, 0, Math.PI * 2); g.setLineDash([6, 8]); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke(); g.setLineDash([]);
        g.fillStyle = '#fff'; g.font = '800 54px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 96, 100);
        m.userData.tex.needsUpdate = true;
      }
    });
  }
  frameStats() {
    const a = this.frames.slice().sort((x, y) => x - y);
    if (!a.length) return { avg: 0, p99: 0, calls: this.lastCalls, tris: this.lastTris || 0 };
    return { avg: a.reduce((s, v) => s + v, 0) / a.length, p99: a[Math.floor(a.length * 0.99)], calls: this.lastCalls, tris: this.lastTris || 0, geos: this.renderer.info.memory.geometries, tex: this.renderer.info.memory.textures };
  }
}
