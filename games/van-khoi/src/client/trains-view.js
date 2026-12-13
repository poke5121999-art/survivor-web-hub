// M6 trains on the client: every car of a train is one moving group drawn with the terrain's own materials (its blocks are
// meshed once by the column mesher, so a train looks like the world it is built from and costs a few hundred quads per
// car). Poses come from the server at 10 Hz ('trains') and are drawn 120 ms late, interpolated, so motion is smooth.
// Riding: the rider sits on the seat of the interpolated car (free look), Shift gets off at a stop, W/A/S/D drive a
// minecart, a raft or a player train from its driver's seat. The Trưởng Ga's ticket window ('stationDialog').
import * as THREE from '../../vendor/three.module.min.js?v=20261213c';
import { meshColumn, RW, RH, M } from '../shared/mesher.js?v=20261213c';
import { RAIL_TOP } from '../shared/rail.js?v=20261213c';
import { lockPointer } from './pointer.js?v=20261213c';
import { itemIcon } from './survival.js?v=20261213c';
import { ITEMS } from '../shared/data/items.js?v=20261213c';
import { shipFee } from '../shared/rail.js?v=20261213c';

const DELAY = 120, L_OPAQUE = 1, L_CUTOUT = 2;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lerpA = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };
// the world point (a, y, l) of a car posed at [x, y, z, yaw, pitch]
export function carPointC(o, a, y, l, out = [0, 0, 0]) { const fx = Math.cos(o[3]), fz = Math.sin(o[3]); out[0] = o[0] + fx * a + fz * l; out[1] = o[1] - RAIL_TOP + y + Math.sin(o[4] || 0) * a; out[2] = o[2] + fz * a - fx * l; return out; }

let vol = null;
// one car's blocks -> { opaque, cutout } meshes in the car frame (x = a, y up, z = -l, origin on the rail top under its middle)
function meshCar(W, car) {
  vol ||= new Uint16Array(RW * RH * RW); vol.fill(0);
  for (const [a, y, l, id] of car.blocks) { const x = M + 8 + a, z = M + 8 - l, yy = 2 + y; if (x < M || x >= M + 16 || z < M || z >= M + 16 || yy < 1 || yy >= 40) continue; vol[(yy * RW + z) * RW + x] = id; }
  const m = meshColumn(vol), out = [];
  for (const [key, mat, layer] of [['opaque', W.matOpaque, L_OPAQUE], ['cutout', W.matCutout, L_CUTOUT]]) {
    const p = m[key]; if (!p) continue;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('a', new THREE.BufferAttribute(p.a, 4)); geo.setAttribute('b', new THREE.BufferAttribute(p.b, 4));
    const q = p.verts / 4, idx = new Uint32Array(q * 6); for (let i = 0; i < q; i++) { const v = i * 4, j = i * 6; idx[j] = v; idx[j + 1] = v + 1; idx[j + 2] = v + 2; idx[j + 3] = v; idx[j + 4] = v + 2; idx[j + 5] = v + 3; }
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, 4, 8), 12);
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(-8.5, -2 - RAIL_TOP, -8.5); mesh.layers.set(layer); mesh.frustumCulled = false; mesh.userData.tris = q * 2; out.push(mesh);
  }
  return out;
}

export class TrainsView {
  constructor(g) {
    this.g = g; this.models = new Map(); this.geos = new Map(); this.trains = new Map(); this.riding = null; this.vel = [0, 0]; this.tris = 0; this.calls = 0;
    this.root = new THREE.Group(); g.W.scene.add(this.root);
    if (!$('#stationdlg')) { for (const id of ['stationdlg', 'scheddlg', 'shipdlg']) { const d = document.createElement('div'); d.id = id; d.className = 'hidden'; document.body.appendChild(d); } const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
    // L in the driver's seat of one's own train: its Bảng Lịch Trình
    addEventListener('keydown', e => { if (e.code === 'KeyL' && this.riding && this.riding.kind === 'player' && !g.overlay && !(e.target && e.target.tagName === 'INPUT')) g.send({ t: 'train', op: 'schedOpen', id: this.riding.id }); });
  }
  onServer(m) {
    switch (m.t) {
      case 'tmodel': this.models.set(m.key, m.cars); (this.pending ||= []).push(m.key); return true;
      case 'trains': this.onTrains(m.list); return true;
      case 'ride': this.riding = { id: m.id, car: m.car, seat: m.seat, kind: m.kind, at: 0 }; this.g.toast(m.kind === 'npc' ? 'Đã lên tàu. Nhìn quanh tự do; Shift để xuống khi tàu đỗ ở ga.' : m.kind === 'raft' ? 'Lên bè: W/S chèo, A/D quay, Shift để lên bờ.' : m.kind === 'player' ? 'Đã lên: W/S để chạy, L mở Bảng Lịch Trình, Shift để xuống.' : 'Đã lên: W/S để chạy, Shift để xuống.'); return true;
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
    const now = performance.now(), seen = new Set();
    for (const q of list) {
      seen.add(q.id); let T = this.trains.get(q.id);
      if (!T) {
        const cars = this.models.get(q.key); if (!cars) continue;
        // car meshes are made once per model (the column mesher is not free) and shared by every train of that model
        let geo = this.geos.get(q.key); if (!geo || geo.length < cars.length) { geo ||= []; while (geo.length < cars.length) geo.push(meshCar(this.g.W, cars[geo.length])); this.geos.set(q.key, geo); }
        T = { id: q.id, key: q.key, kind: q.kind, cars, groups: geo.map(list => { const grp = new THREE.Group(); grp.rotation.order = 'YZX'; for (const ms of list) { const m2 = new THREE.Mesh(ms.geometry, ms.material); m2.position.copy(ms.position); m2.layers.mask = ms.layers.mask; m2.frustumCulled = false; m2.userData.tris = ms.userData.tris; grp.add(m2); } this.root.add(grp); return grp; }), snaps: [] };
        this.trains.set(q.id, T);
      }
      T.snaps.push({ at: now, poses: q.poses }); if (T.snaps.length > 4) T.snaps.shift(); T.v = q.v; T.stop = q.stop; T.name = q.name; T.derailed = q.derailed;
    }
    for (const [id, T] of this.trains) if (!seen.has(id)) { for (const grp of T.groups) this.root.remove(grp); this.trains.delete(id); }   // geometry stays with its model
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
    if (this.pending && this.pending.length) { const k = this.pending[0], cars = this.models.get(k), have = this.geos.get(k) || []; if (!this.geos.has(k)) this.geos.set(k, have); if (cars && have.length < cars.length) have.push(meshCar(this.g.W, cars[have.length])); if (!cars || have.length >= cars.length) this.pending.shift(); } const t = performance.now() - DELAY; let tris = 0, calls = 0; const cam = this.g.W.camera.position;
    for (const T of this.trains.values()) for (let i = 0; i < T.groups.length; i++) {
      const o = this.pose(T, i, t), grp = T.groups[i]; if (!o) { grp.visible = false; continue; }
      grp.visible = Math.hypot(o[0] - cam.x, o[2] - cam.z) < 260; grp.position.set(o[0], o[1], o[2]); grp.rotation.set(0, -o[3], o[4]);
      if (grp.visible) for (const ms of grp.children) { tris += ms.userData.tris; calls++; }
    }
    this.tris = tris; this.calls = calls;
  }
  // riding: the player sits on the seat of the drawn car; returns true while riding
  rideStep(dt, P, keys) {
    const R = this.riding; if (!R) { this.vel[0] = this.vel[1] = 0; return false; }
    const T = this.trains.get(R.id), cars = T && T.cars; if (!T) return true;
    const o = this.pose(T, R.car, performance.now() - DELAY), seat = cars[R.car] && cars[R.car].seats[R.seat];
    if (o && seat) { const q = carPointC(o, seat[0], seat[1] - 0.55, seat[2], this._q ||= [0, 0, 0]); if (R.last) { this.vel[0] = this.vel[0] * 0.8 + 0.2 * (q[0] - R.last[0]) / Math.max(dt, 1e-3); this.vel[1] = this.vel[1] * 0.8 + 0.2 * (q[2] - R.last[2]) / Math.max(dt, 1e-3); } else R.last = [0, 0, 0]; R.last[0] = q[0]; R.last[1] = q[1]; R.last[2] = q[2]; P.pos[0] = q[0]; P.pos[1] = q[1]; P.pos[2] = q[2]; P.vel[0] = P.vel[1] = P.vel[2] = 0; }
    const now = performance.now(), f = (keys.has('forward') ? 1 : 0) - (keys.has('back') ? 1 : 0), s = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), k = f + ',' + s;
    if (R.kind !== 'npc' && (now - R.at > 150 || (k !== R.keys && now - R.at > 40))) { R.at = now; R.keys = k; this.g.send({ t: 'vride', f, s }); }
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
  tryBoard(eye, dir) {
    if (this.riding) return false; const t = performance.now() - DELAY; let best = null;
    for (const T of this.trains.values()) for (let i = 0; i < T.groups.length; i++) {
      const o = this.pose(T, i, t); if (!o) continue; const car = T.cars[i], len = Math.max(1.5, car.len + 2);
      for (let s = 0.5; s <= 6; s += 0.25) {   // walk the ray, test against the car's box in its own frame
        const x = eye[0] + dir[0] * s - o[0], y = eye[1] + dir[1] * s - (o[1] - RAIL_TOP), z = eye[2] + dir[2] * s - o[2], fx = Math.cos(o[3]), fz = Math.sin(o[3]);
        const a = x * fx + z * fz, l = x * fz - z * fx;
        if (Math.abs(a) < len / 2 && Math.abs(l) < 1.6 && y > 0 && y < 5) { if (!best || s < best.s) best = { s, id: T.id, car: i }; break; }
      }
    }
    if (!best) return false;
    this.g.send({ t: 'board', id: best.id, car: best.car }); return true;
  }
  openStation(m) {
    const d = $('#stationdlg'), g = this.g; g.overlay = 'stationdlg'; document.exitPointerLock && document.exitPointerLock();
    const nx = m.next == null ? 'chưa rõ' : m.next === 0 ? 'đang đỗ' : `${Math.ceil(m.next / 10) * 10} giây`;
    const mm = s => { s = Math.max(0, Math.round(s)); return s >= 60 ? `${Math.floor(s / 60)} phút ${String(s % 60).padStart(2, '0')}` : `${s} giây`; };
    const main = (m.main || []).map(c => `<div class="ch"><b>★ ${esc(c.title)}</b><small>${esc(c.steps.join(' · '))}</small><span class="rw">Thưởng: ${c.reward.xu} xu · ${c.reward.xp} EXP</span><button data-main="${esc(c.id)}">Nhận chương</button></div>`).join('');
    const tt = (m.timetable || []).map(r => `<tr><td>${r.in <= 0 ? 'đang đỗ' : 'sau ' + mm(r.in)}</td><td>→ <b>${esc(r.to)}</b></td><td>${r.arr.map(a => `${esc(a[0])}: sau ${mm(a[1])}`).join('<br>')}</td></tr>`).join('');
    d.innerHTML = `<div class="sd"><div class="nm">${esc(m.name)}<i>${esc(m.station)} · tuyến ${esc(m.lineName)}</i></div><div class="tx">${esc(m.text)}</div>${main}
      ${tt ? `<div class="hd">Lịch tàu chạy từ ${esc(m.station)}</div><table class="tt"><tr><th>Tàu chạy</th><th>Hướng</th><th>Tới ga</th></tr>${tt}</table>` : ''}
      <div class="hd">Vé tàu · bạn có ${m.xu} xu · chuyến tới: ${nx}</div>
      ${m.offers.map(o => `<div class="row"><span>${esc(m.station)} → <b>${esc(o.name)}</b> <small>${o.d} m</small></span><b class="pr">${o.price} xu</b><button data-to="${o.to}" ${m.xu < o.price ? 'disabled' : ''}>Mua vé</button></div>`).join('')}
      ${m.ticket ? `<div class="tk">Bạn đang có vé tới ${esc((m.offers.find(o => o.to === m.ticket.to) || {}).name || '')}. Lên tàu khi tàu đỗ ở ga: bấm chuột phải vào toa.</div>` : ''}
      <div class="ft">Tàu dừng ở ga 40 giây. Đang đánh nhau thì không lên được. Thoát game giữa chuyến: lần sau bạn ở ga kế tiếp.</div>${m.talk && m.talk.length ? '<button class="tk2">Hỏi chuyện</button>' : ''}<button class="cl">Đóng</button></div>`;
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
