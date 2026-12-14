// M7 physics vehicles on the client. A vehicle's blocks are meshed once by the column mesher (in 16 x 16 tiles of its
// own frame, so it looks like the world it was built from and costs a few hundred quads) and the group is moved every frame
// to a pose interpolated 120 ms behind the server (10 Hz snapshots stamped with the server's clock, like
// proto/lib/snapshots.js). Nothing is allocated per frame: poses, snapshots and scratch vectors are kept.
// Riding: the rider sits on the seat of the drawn body and turns with it; the pilot's keys become the vehicle's controls
// (UX-5.16) and a HUD shows speed, height, fuel, throttle and a horizon (UX-3.10) with the key card of the vehicle.
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { meshColumn, RW, RH, M } from '../shared/mesher.js?v=20261214c';
import { KINDS, PASSENGER_KEYS, FUEL_ITEMS } from '../shared/vehicle-parts.js?v=20261214c';
import { SEA } from '../shared/worldgen.js?v=20261214c';
import { lockPointer } from './pointer.js?v=20261214c';
import { ID } from '../shared/blocks.js?v=20261214c';
import { entLit } from './entlight.js?v=20261214c';
import { L_SHADOW } from './train-fx.js?v=20261214c';

const DELAY = 0.12, L_OPAQUE = 1, L_CUTOUT = 2, NS = 8, DRAW_R = 300;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const key3 = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
let vol = null;

// The envelope of a built balloon (ACCEPT-M7 §4: the Bóng Khí blocks drew as a striped crate): every connected clump of
// balloon cells becomes one rounded envelope, cream and red gores, narrowing to a mouth over the burner, sized to the clump's
// box. The cells still float the balloon and take the clicks; only their faces give way to the envelope. Built once per model.
const ENV_PROFILE = [[0.3, -1], [0.46, -0.82], [0.68, -0.58], [0.87, -0.3], [0.98, -0.02], [1, 0.22], [0.95, 0.48], [0.82, 0.7], [0.6, 0.87], [0.33, 0.97], [0, 1]];
let ENV_GEO = null, ENV_MAT = null;
function envelopeGeo() {
  if (ENV_GEO) return ENV_GEO;
  const g = new THREE.LatheGeometry(ENV_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 48).toNonIndexed(), P = g.attributes.position, n = P.count, col = new Float32Array(n * 3);
  const cream = [0.93, 0.87, 0.74], red = [0.66, 0.15, 0.11], band = [0.55, 0.42, 0.26];
  for (let t = 0; t < n; t += 3) {
    let ax = 0, ay = 0, az = 0; for (let k = 0; k < 3; k++) { ax += P.getX(t + k); ay += P.getY(t + k); az += P.getZ(t + k); }
    const a = Math.atan2(az, ax), gore = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 12) % 12, y = ay / 3;
    const c = Math.abs(y + 0.62) < 0.06 || y < -0.9 ? band : gore % 2 ? red : cream, k0 = 0.94 + 0.06 * Math.sin(gore * 2.1);
    for (let k = 0; k < 3; k++) col.set([c[0] * k0, c[1] * k0, c[2] * k0], (t + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  return (ENV_GEO = g);
}
function envelopes(cells) {
  const at = new Map(), out = [];
  for (let i = 0; i < cells.length; i += 4) if (cells[i + 3] === ID.balloon) at.set(key3(cells[i], cells[i + 1], cells[i + 2]), [cells[i], cells[i + 1], cells[i + 2]]);
  for (const [k0, c0] of at) {
    if (!c0) continue; const st = [c0], lo = c0.slice(), hi = c0.slice(); at.set(k0, null);
    while (st.length) { const c = st.pop(); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], c[a]); hi[a] = Math.max(hi[a], c[a]); }
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const k = key3(c[0] + dx, c[1] + dy, c[2] + dz), q = at.get(k); if (q) { at.set(k, null); st.push(q); } } }
    out.push({ c: [(lo[0] + hi[0] + 1) / 2, (lo[1] + hi[1] + 1) / 2, (lo[2] + hi[2] + 1) / 2], h: [(hi[0] + 1 - lo[0]) * 0.56, (hi[1] + 1 - lo[1]) * 0.52, (hi[2] + 1 - lo[2]) * 0.56] });
  }
  return out;
}
// a model's cells -> meshes, one per 16 x 16 tile of its frame and per material (opaque, cutout)
function meshModel(W, cells) {
  vol ||= new Uint16Array(RW * RH * RW);
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (let i = 0; i < cells.length; i += 4) { x0 = Math.min(x0, cells[i]); y0 = Math.min(y0, cells[i + 1]); z0 = Math.min(z0, cells[i + 2]); x1 = Math.max(x1, cells[i]); z1 = Math.max(z1, cells[i + 2]); }
  const out = [];
  for (let tx = Math.floor(x0 / 16); tx <= Math.floor(x1 / 16); tx++) for (let tz = Math.floor(z0 / 16); tz <= Math.floor(z1 / 16); tz++) {
    vol.fill(0); let any = false;
    for (let i = 0; i < cells.length; i += 4) {
      if (cells[i + 3] === ID.balloon) continue;   // drawn as an envelope
      const lx = cells[i] - tx * 16, lz = cells[i + 2] - tz * 16, yy = cells[i + 1] - y0 + 2;
      if (lx < -M || lx >= 16 + M || lz < -M || lz >= 16 + M || yy < 1 || yy >= RH - 1) continue;
      vol[(yy * RW + (lz + M)) * RW + (lx + M)] = cells[i + 3]; if (lx >= 0 && lx < 16 && lz >= 0 && lz < 16) any = true;
    }
    if (!any) continue;
    const m = meshColumn(vol);
    for (const [k, mat, layer] of [['opaque', W.matOpaque, L_OPAQUE], ['cutout', W.matCutout, L_CUTOUT]]) {
      const p = m[k]; if (!p) continue;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('a', new THREE.BufferAttribute(p.a, 4)); geo.setAttribute('b', new THREE.BufferAttribute(p.b, 4));
      const q = p.verts / 4, idx = new Uint32Array(q * 6); for (let i = 0; i < q; i++) { const v = i * 4, j = i * 6; idx[j] = v; idx[j + 1] = v + 1; idx[j + 2] = v + 2; idx[j + 3] = v; idx[j + 4] = v + 2; idx[j + 5] = v + 3; }
      geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(8, 32, 8), 40);
      out.push({ geo, mat, layer, tris: q * 2, off: [tx * 16, y0 - 2, tz * 16] });
    }
  }
  return out;
}

export class VehiclesView {
  constructor(g) {
    this.g = g; this.models = new Map(); this.veh = new Map(); this.riding = null; this.tris = 0; this.calls = 0;
    this.root = new THREE.Group(); g.W.scene.add(this.root);
    this.offs = new Float64Array(32); this.offN = 0; this.offset = null; this.vel2 = [0, 0]; this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._d = new THREE.Vector3();
    this.ctl = { thr: 0, steer: 0, lift: 0, pitch: 0, roll: 0, ap: false, brake: 0 }; this.sent = ''; this.sentAt = 0; this.down = 0; this.riders = new Map();
    if (!$('#vehhud')) { const d = document.createElement('div'); d.id = 'vehhud'; d.className = 'hidden'; d.innerHTML = HUD_HTML; document.body.appendChild(d); const p = document.createElement('div'); p.id = 'vehdlg'; p.className = 'hidden'; document.body.appendChild(p); const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
    this.hud = $('#vehhud'); this.hz = this.hud.querySelector('canvas').getContext('2d'); addEventListener('resize', () => { if (this.riding) this.fitHud(); });
    addEventListener('keydown', e => { if (!this.riding || g.overlay || (e.target && e.target.tagName === 'INPUT')) return; if (e.code === 'Space' && this.riding.pilot && this.riding.kind === 'plane' && !e.repeat) { this.ctl.ap = !this.ctl.ap; this.g.toast(this.ctl.ap ? 'Tự lái: giữ độ cao, giữ hướng.' : 'Tự lái: tắt.'); this.sendCtl(true); }
      if (e.code === 'KeyL' && this.riding.pilot && this.riding.kind === 'plane' && this.ctl.ap && !e.repeat) { this.ctl.ap = 'land'; this.g.toast('Tự lái: hạ cánh thẳng phía trước, giữ hướng, phanh khi chạm đất.'); this.sendCtl(true); } });
  }
  onServer(m) {
    switch (m.t) {
      case 'vmodel': this.models.set(m.id, { rev: m.rev, cells: m.cells, com: m.com, seats: m.seats, kind: m.kind, name: m.name, meshes: null, occ: null }); { const V = this.veh.get(m.id); if (V && V.rev !== m.rev) this.drop(V); } return true;
      case 'vehicles': this.onSnap(m); return true;
      case 'vride': this.riding = { id: m.id, seat: m.seat, pilot: m.pilot, kind: m.kind, name: m.name, at: performance.now(), yaw: null }; Object.assign(this.ctl, { thr: 0, steer: 0, lift: 0, pitch: 0, roll: 0, ap: false, brake: 0 }); this.hud.classList.remove('hidden'); this.cardFor(); this.fitHud(); this.g.feel && this.g.feel.event('vehicle.board'); this.g.toast(m.pilot ? `Lái ${KINDS[m.kind] ? KINDS[m.kind].vi : ''}: xem phím ở góc trái, trên đồng hồ.` : 'Đã ngồi ghế khách. Shift giữ để xuống.'); return true;
      case 'valight': this.riding = null; this.hud.classList.add('hidden'); if (m.pos) { this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; } return true;
      case 'vinfo': this.openInfo(m); return true;
      case 'vfx': if (this.g.feel) this.g.feel.event(m.k, m.at); return true;
    }
    return false;
  }
  // server time: the newest packets set the offset (min of localNow - at over recent packets: a late one never drags it back)
  onSnap(m) {
    const now = performance.now() / 1000, off = now - m.at; this.offs[this.offN++ % 32] = off; let mn = 1e9; for (let i = 0; i < Math.min(32, this.offN); i++) mn = Math.min(mn, this.offs[i]); this.offset = mn;
    const seen = this.seenSet ||= new Set(); seen.clear(); this.riders.clear();
    for (const q of m.list) {
      const id = q[0]; seen.add(id); let V = this.veh.get(id);
      if (!V) { const md = this.models.get(id); if (!md) continue; V = { id, md, rev: md.rev, group: null, snaps: Array.from({ length: NS }, () => ({ t: -1, p: new Float64Array(3), q: new Float64Array(4), v: new Float64Array(3) })), n: 0, cur: { p: new Float64Array(3), q: new Float64Array(4) } }; this.veh.set(id, V); }
      const S = V.snaps[V.n++ % NS]; S.t = m.at; S.p[0] = q[1]; S.p[1] = q[2]; S.p[2] = q[3]; S.q[0] = q[4]; S.q[1] = q[5]; S.q[2] = q[6]; S.q[3] = q[7]; S.v[0] = q[8]; S.v[1] = q[9]; S.v[2] = q[10];
      V.fuel = q[11]; V.thr = q[12]; V.flags = q[13]; V.heat = q[15]; V.steer = q[16];
      for (const [cid, si] of q[14]) this.riders.set(cid, { V, si });
    }
    for (const [id, V] of this.veh) if (!seen.has(id)) { this.drop(V); this.veh.delete(id); }
    if (this.riding && !seen.has(this.riding.id) && !this.veh.has(this.riding.id)) { /* not sent this round: keep the last pose */ }
  }
  drop(V) { if (V.group) this.root.remove(V.group); V.group = null; }
  // the interpolated pose of V at render time into V.cur (allocation-free)
  pose(V, now) {
    const t = now / 1000 - (this.offset || 0) - DELAY, S = V.snaps, n = Math.min(V.n, NS); let a = null, b = null;
    for (let i = 0; i < n; i++) { const s = S[i]; if (s.t <= t && (!a || s.t > a.t)) a = s; if (s.t > t && (!b || s.t < b.t)) b = s; }
    const c = V.cur;
    if (!a && !b) return null;
    if (!a) { c.p.set(b.p); c.q.set(b.q); return c; }
    if (!b) { const dt = Math.min(0.15, t - a.t); for (let k = 0; k < 3; k++) c.p[k] = a.p[k] + a.v[k] * dt; c.q.set(a.q); return c; }   // ran out: extrapolate a little
    const f = (t - a.t) / (b.t - a.t || 1);
    for (let k = 0; k < 3; k++) c.p[k] = a.p[k] + (b.p[k] - a.p[k]) * f;
    let d = 0; for (let k = 0; k < 4; k++) d += a.q[k] * b.q[k]; const sg = d < 0 ? -1 : 1; let l = 0;
    for (let k = 0; k < 4; k++) { c.q[k] = a.q[k] + (sg * b.q[k] - a.q[k]) * f; l += c.q[k] * c.q[k]; } l = Math.sqrt(l); for (let k = 0; k < 4; k++) c.q[k] /= l;
    return c;
  }
  // a point of the vehicle frame (cells) in the world, for pose c of model md
  toWorld(md, c, x, y, z, out) {
    const [qx, qy, qz, qw] = c.q, a = x - md.com[0], b = y - md.com[1], d = z - md.com[2];
    const ix = qw * a + qy * d - qz * b, iy = qw * b + qz * a - qx * d, iz = qw * d + qx * b - qy * a, iw = -qx * a - qy * b - qz * d;
    out[0] = c.p[0] + ix * qw + iw * -qx + iy * -qz - iz * -qy; out[1] = c.p[1] + iy * qw + iw * -qy + iz * -qx - ix * -qz; out[2] = c.p[2] + iz * qw + iw * -qz + ix * -qy - iy * -qx; return out;
  }
  update(dt) {
    const now = performance.now(), cam = this.g.W.camera.position; let tris = 0, calls = 0, built = false;
    if (this.veh.size) for (const V of this.veh.values()) {   // (size first: an empty Map still made an iterator every frame)
      const md = V.md;
      if (!V.group) {
        if (built) continue;   // one model meshed per frame (the column mesher is not free)
        if (!md.meshes) { md.meshes = meshModel(this.g.W, md.cells); built = true; }
        const grp = new THREE.Group(); for (const ms of md.meshes) { const o = new THREE.Mesh(ms.geo, ms.mat); o.layers.set(ms.layer); o.position.set(ms.off[0] - md.com[0], ms.off[1] - md.com[1], ms.off[2] - md.com[2]); o.userData.tris = ms.tris; o.frustumCulled = false; grp.add(o); }
        for (const e of (md.envs ||= envelopes(md.cells))) { const o = new THREE.Mesh(envelopeGeo(), ENV_MAT ||= entLit(new THREE.MeshLambertMaterial({ vertexColors: true }))); o.layers.set(0); o.layers.enable(L_SHADOW); o.position.set(e.c[0] - md.com[0], e.c[1] - md.com[1], e.c[2] - md.com[2]); o.scale.set(e.h[0], e.h[1], e.h[2]); o.userData.tris = ENV_GEO.attributes.position.count / 3; o.frustumCulled = false; grp.add(o); }
        V.group = grp; this.root.add(grp);
      }
      const c = this.pose(V, now); if (!c) { V.group.visible = false; continue; }
      V.group.position.set(c.p[0], c.p[1], c.p[2]); V.group.quaternion.set(c.q[0], c.q[1], c.q[2], c.q[3]);
      V.group.visible = Math.hypot(c.p[0] - cam.x, c.p[2] - cam.z) < DRAW_R;
      if (V.group.visible) for (const ms of V.group.children) { tris += ms.userData.tris; calls++; }
    }
    this.tris = tris; this.calls = calls;
    if (this.riding && (this.hudAt = (this.hudAt || 0) - dt) <= 0) { this.hudAt = 0.1; this.drawHud(); }
    this.engine(dt);
  }
  // where a co-op rider sits (the avatar is drawn there, not at its own 10 Hz position)
  seatOf(cid, out) {
    const r = this.riders.get(cid); if (!r || !r.V.group) return null; const s = r.V.md.seats[r.si]; if (!s) return null;
    return this.toWorld(r.V.md, r.V.cur, s[0], s[1], s[2], out);
  }
  // riding: the player sits on the seat of the drawn body and turns with it; returns true while riding
  rideStep(dt, P, keys) {
    const R = this.riding; if (!R) { this.vel2[0] = this.vel2[1] = 0; return false; }
    const V = this.veh.get(R.id); if (!V || !V.group) return true;
    const c = V.cur, s = V.md.seats[R.seat];
    if (s) { const q = this.toWorld(V.md, c, s[0], s[1], s[2], this._s ||= [0, 0, 0]); P.pos[0] = q[0]; P.pos[1] = q[1]; P.pos[2] = q[2]; P.vel[0] = P.vel[1] = P.vel[2] = 0; }
    const S = V.snaps[(V.n - 1 + NS) % NS]; this.vel2[0] = S.v[0]; this.vel2[1] = S.v[2];
    // heading of the body (player yaw convention: dir = (cos yaw, ·, sin yaw)); the view turns with the vehicle
    const f = this.fwdOf(c, this._f ||= [0, 0, 0]), yaw = Math.atan2(f[2], f[0]);
    if (R.yaw !== null) { let d = yaw - R.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; P.yaw += d; }
    R.yaw = yaw;
    if (R.pilot && R.kind === 'plane') { P.yaw = yaw; P.pitch = Math.asin(Math.max(-1, Math.min(1, f[1]))) * 0.8 - 0.08; }   // the stick is the mouse: the view looks along the nose
    const now = performance.now(), held = k => keys.has(k), C = this.ctl, kind = R.kind;
    if (R.pilot) {
      const f1 = (held('forward') ? 1 : 0) - (held('back') ? 1 : 0), s1 = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), up = held('jump') ? 1 : 0, dn = held('sneak') ? 1 : 0;
      if (kind === 'heli' || kind === 'balloon') C.thr = f1; else {   // a balloon's screws push while W is held (ACCEPT-M7 §3.11: it kept the throttle and drifted 135 m)
       C.thr = Math.max(-0.5, Math.min(1, C.thr + f1 * dt * (kind === 'plane' ? 0.5 : 0.8))); if (!f1 && Math.abs(C.thr) < 0.04) C.thr = 0; }
      C.steer = s1; C.lift = kind === 'balloon' || kind === 'heli' ? up - dn : 0; C.brake = kind === 'plane' && C.thr <= 0 && held('back') ? 1 : 0;
      if (kind === 'plane') { const k = Math.exp(-dt * 1.5); C.pitch *= k; C.roll *= k; }
      this.sendCtl(false);
    }
    // getting off: Shift held 0.6 s (in a balloon or a helicopter Shift is "down": only on the ground)
    const grounded = V.flags & 32, shiftIsDown = R.pilot && (kind === 'balloon' || kind === 'heli');
    if (held('sneak') && (!shiftIsDown || grounded)) { if (!this.down) this.down = now; else if (now - this.down > 600) { this.down = 0; this.g.send({ t: 'valight' }); } } else this.down = 0;
    return true;
  }
  // the mouse is the stick in a plane's pilot seat: returns true when it took the movement
  mouse(dx, dy, sens) {
    const R = this.riding; if (!R || !R.pilot || R.kind !== 'plane') return false;
    const C = this.ctl; C.pitch = Math.max(-1, Math.min(1, C.pitch - dy * 0.004 * sens)); C.roll = Math.max(-1, Math.min(1, C.roll + dx * 0.004 * sens)); return true;
  }
  sendCtl(force) {   // on change (at most 20 a second) and every 250 ms; no string built per frame
    const C = this.ctl, now = performance.now(), L = this.lastC ||= new Float64Array(7);
    const same = Math.abs(L[0] - C.thr) < 0.005 && L[1] === C.steer && L[2] === C.lift && Math.abs(L[3] - C.pitch) < 0.005 && Math.abs(L[4] - C.roll) < 0.005 && L[5] === (C.ap === 'land' ? 2 : +C.ap) && L[6] === C.brake;
    if (!force && (same ? now - this.sentAt < 250 : now - this.sentAt < 50)) return;
    L[0] = C.thr; L[1] = C.steer; L[2] = C.lift; L[3] = C.pitch; L[4] = C.roll; L[5] = C.ap === 'land' ? 2 : +C.ap; L[6] = C.brake;
    this.sentAt = now; this.g.send({ t: 'vctl', thr: +C.thr.toFixed(3), steer: C.steer, lift: C.lift, pitch: +C.pitch.toFixed(3), roll: +C.roll.toFixed(3), ap: C.ap, brake: C.brake });
  }
  fwdOf(c, o) { const [x, y, z, w] = c.q; o[0] = 2 * (x * z + y * w); o[1] = 2 * (y * z - x * w); o[2] = 1 - 2 * (x * x + y * y); return o; }
  speed() { return Math.hypot(this.vel2[0], this.vel2[1]); }
  camDist() { const R = this.riding, V = R && this.veh.get(R.id); if (!V) return 4; const md = V.md; if (!md.rad) { let r = 0; for (let i = 0; i < md.cells.length; i += 4) r = Math.max(r, Math.hypot(md.cells[i] - md.com[0], md.cells[i + 1] - md.com[1], md.cells[i + 2] - md.com[2])); md.rad = r; } return Math.min(40, 4 + md.rad * 1.6); }
  // a right click: the vehicle block under the crosshair (closer than the world's) -> 'vclick'
  tryClick(eye, dir, worldDist, sel) {
    let best = null;
    for (const V of this.veh.values()) {
      if (!V.group || !V.group.visible) continue; const md = V.md, c = V.cur;
      if (Math.hypot(c.p[0] - eye[0], c.p[1] - eye[1], c.p[2] - eye[2]) > 80) continue;
      if (!md.occ) { md.occ = new Set(); for (let i = 0; i < md.cells.length; i += 4) md.occ.add(key3(md.cells[i], md.cells[i + 1], md.cells[i + 2])); }
      // the ray into the vehicle frame: inverse rotation of (eye - pos), plus the COM
      const [qx, qy, qz, qw] = c.q, rot = (x, y, z, o) => { const ix = qw * x - qy * z + qz * y, iy = qw * y - qz * x + qx * z, iz = qw * z - qx * y + qy * x, iw = qx * x + qy * y + qz * z; o[0] = ix * qw + iw * qx - iy * qz + iz * qy; o[1] = iy * qw + iw * qy - iz * qx + ix * qz; o[2] = iz * qw + iw * qz - ix * qy + iy * qx; return o; };
      const e = rot(eye[0] - c.p[0], eye[1] - c.p[1], eye[2] - c.p[2], [0, 0, 0]), d = rot(dir[0], dir[1], dir[2], [0, 0, 0]);
      for (let s = 0.2; s <= Math.min(7, worldDist ?? 7); s += 0.1) {
        const x = Math.floor(e[0] + d[0] * s + md.com[0]), y = Math.floor(e[1] + d[1] * s + md.com[1]), z = Math.floor(e[2] + d[2] * s + md.com[2]);
        if (md.occ.has(key3(x, y, z))) { if (!best || s < best.s) best = { s, id: V.id, cell: [x, y, z] }; break; }
      }
    }
    if (!best) return false;
    this.g.send({ t: 'vclick', id: best.id, cell: best.cell, sel }); return true;
  }
  // ---- HUD (UX-3.10) and key card (UX-5.16) ---------------------------------------------------------------------------
  cardFor() {
    const R = this.riding, K = R.pilot ? (KINDS[R.kind] || KINDS.boat).keys : PASSENGER_KEYS;
    this.hud.querySelector('.kc').innerHTML = `<b>${esc(R.pilot ? (KINDS[R.kind] || KINDS.boat).vi : 'Hành khách')}</b>` + K.map(([k, t]) => `<div><kbd>${esc(k)}</kbd><span>${esc(t)}</span></div>`).join('') + (R.pilot ? '<div><kbd>Chuột phải</kbd><span>Đổ nhiên liệu (cầm Than / Dầu Đốt)</span></div>' : '');
  }
  // the gauges and the key card stand in the left column (ACCEPT-M7 §3.5: the card covered the quest tracker and the clock):
  // above the hotbar stack when they would reach over it, shrunk (never grown) to the height left under the top-left buttons.
  // On boarding and on resize only.
  fitHud() {
    const h = this.hud, st = h.style; st.transform = ''; st.bottom = '96px';
    const H = innerHeight, r0 = h.getBoundingClientRect();
    let bottom = 96; for (const sel of ['#hotbar', '#sv .bars', '#skhud']) { const e = $(sel); if (!e || !e.offsetWidth) continue; const b = e.getBoundingClientRect(); if (b.left < r0.right + 8 && b.right > r0.left) bottom = Math.max(bottom, H - b.top + 8); }
    const room = H - bottom - Math.max(56, H * 0.18 + 104),   // clear of the toast (top 18 %: a 20 px title over two lines and a 14 px note, x --ui, and a gap; M8 polish: +60 touched it at 800x600)
      k = Math.min(1, room / Math.max(1, r0.height), (innerWidth - 28) / Math.max(1, r0.width));
    st.bottom = bottom + 'px'; if (k < 1) st.transform = `scale(${Math.max(0.5, k).toFixed(3)})`;
  }
  drawHud() {
    const R = this.riding, V = this.veh.get(R.id); if (!V || !V.group) return;
    if ((this.fitN = (this.fitN || 0) + 1) % 15 === 0) this.fitHud();   // drawn every 0.1 s: the card and gauges settle after boarding, fit again every 1.5 s
    const c = V.cur, S = V.snaps[(V.n - 1 + NS) % NS], sp = Math.hypot(S.v[0], S.v[1], S.v[2]), h = this.hud;
    const f = this.fwdOf(c, this._f2 ||= [0, 0, 0]), [qx, qy, qz, qw] = c.q, ly = 2 * (qx * qy + qz * qw);   // left.y
    const pitch = Math.asin(Math.max(-1, Math.min(1, f[1]))), roll = Math.asin(Math.max(-1, Math.min(1, ly)));
    const free = V.flags & 16, empty = V.flags & 8;
    h.querySelector('.nm').textContent = (V.md.name || '') + (V.flags & 4 ? ' · TỰ LÁI' : '');
    h.querySelector('.sp').textContent = `${(sp * 3.6).toFixed(0)} km/h`;
    h.querySelector('.al').textContent = `${(c.p[1] - SEA).toFixed(0)} m`;
    h.querySelector('.vs').textContent = `${S.v[1] >= 0 ? '↑' : '↓'} ${Math.abs(S.v[1]).toFixed(1)} m/s`;
    const fb = h.querySelector('.fuel i'); fb.style.width = (free ? 100 : V.fuel * 100) + '%'; fb.style.background = empty ? '#c0392b' : V.fuel < 0.2 ? '#e0a030' : '#5ab06a';
    h.querySelector('.fuel b').textContent = free ? '∞' : empty ? 'HẾT' : Math.round(V.fuel * 100) + '%';
    const tb = h.querySelector('.thr i'), th = R.kind === 'heli' || R.kind === 'balloon' ? (V.heat || 0) : V.thr; tb.style.width = Math.abs(th) * 100 + '%'; tb.style.background = th < 0 ? '#c88a3a' : '#d9b25a';
    h.querySelector('.thr b').textContent = R.kind === 'heli' ? 'Nâng' : R.kind === 'balloon' ? 'Lò' : th < 0 ? 'Lùi' : 'Ga';
    h.querySelector('.st').classList.toggle('on', !!(V.flags & 1) && R.kind === 'plane');
    // the horizon: sky over earth, turned by the roll, moved by the pitch; the fixed wings mark in the middle
    const g = this.hz, W = 112, H = 112, cx = W / 2, cy = H / 2;
    g.save(); g.clearRect(0, 0, W, H); g.beginPath(); g.arc(cx, cy, 54, 0, 6.283); g.clip();
    g.translate(cx, cy); g.rotate(roll); const off = Math.max(-50, Math.min(50, pitch * 180 / Math.PI * 2));
    g.fillStyle = '#4a8ac8'; g.fillRect(-90, -120 + off, 180, 120); g.fillStyle = '#8a5a32'; g.fillRect(-90, off, 180, 120);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-60, off); g.lineTo(60, off); g.stroke();
    g.lineWidth = 1; for (const d of [-20, -10, 10, 20]) { g.beginPath(); g.moveTo(-14, off - d * 2); g.lineTo(14, off - d * 2); g.stroke(); }
    g.restore(); g.strokeStyle = '#ffd25a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 30, cy); g.lineTo(cx - 10, cy); g.lineTo(cx - 4, cy + 6); g.moveTo(cx + 30, cy); g.lineTo(cx + 10, cy); g.lineTo(cx + 4, cy + 6); g.stroke();
    g.strokeStyle = '#d9b25a88'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 54, 0, 6.283); g.stroke();
    h.querySelector('.ang').textContent = `chúi ${(pitch * 57.3).toFixed(0)}° · nghiêng ${(roll * 57.3).toFixed(0)}°`;
  }
  // a low engine drone while riding something with the throttle open (one bed, no nodes per vehicle)
  engine(dt) {
    const a = this.g.audio; if (!a || !a.ctx) return; const R = this.riding, V = R && this.veh.get(R.id);
    const lv = V ? Math.min(1, Math.abs(V.thr || 0) + (V.heat || 0) * 0.5) * (V.flags & 8 ? 0 : 1) : 0;
    if (!this.eng && lv <= 0) return;
    const c = a.ctx, t = c.currentTime;
    if (!this.eng) { const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 380; o.connect(lp); o2.connect(lp); lp.connect(g); g.gain.value = 0; g.connect(a.master); o.start(); o2.start(); this.eng = { o, o2, g, lp }; }
    const f = 45 + lv * 70 + (R && R.kind === 'plane' ? 40 : 0);
    this.eng.o.frequency.setTargetAtTime(f, t, 0.4); this.eng.o2.frequency.setTargetAtTime(f * 2.01, t, 0.4); this.eng.g.gain.setTargetAtTime(lv * 0.05, t, 0.5);
  }
  // ---- the Lõi Neo panel --------------------------------------------------------------------------------------------
  openInfo(m) {
    const d = $('#vehdlg'), g = this.g; g.overlay = 'vehdlg'; document.exitPointerLock && document.exitPointerLock();
    const close = () => { d.classList.add('hidden'); g.overlay = null; lockPointer(); };
    const K = KINDS[m.kind] || KINDS.boat, body = m.mode === 'body';
    d.innerHTML = `<div class="sd"><div class="nm">Lõi Neo<i>${body ? esc(m.name) + ' · đang là phương tiện' : 'công trình quanh lõi'}</i></div>
      <table class="tb"><tr><td>Loại</td><td><b>${esc(K.vi)}</b></td></tr><tr><td>Số khối</td><td>${m.n} / 2 048</td></tr><tr><td>Khối lượng</td><td>${m.mass} t</td></tr>
      <tr><td>Ghế</td><td>${m.pilot} ghế lái, ${m.seats - m.pilot} ghế khách</td></tr><tr><td>Nhiên liệu</td><td>${m.free ? '∞ (sáng tạo)' : `${Math.round(m.fuel)} / ${m.cap}`}</td></tr></table>
      ${m.left ? `<div class="lf">${m.left} khối nằm trên đất tự nhiên (ván bờ, đường băng, bệ) không đi theo phương tiện.</div>` : ''}
      ${m.error ? `<div class="er">${esc(m.error)}</div>` : ''}
      <div class="ft">${body ? 'Hạ neo: phương tiện xoay về hướng gần nhất và thành khối trở lại tại chỗ (phải đứng yên).' : 'Kích hoạt: mọi khối bạn đặt nối với lõi (không tính đất đá tự nhiên) thành một phương tiện có khối lượng, lực nổi, va chạm. Đổ Than (25) hoặc Dầu Đốt (100) vào bằng chuột phải.'} Nhiên liệu: ${Object.keys(FUEL_ITEMS).length} loại.</div>
      <div class="bt">${body ? '<button class="an">Hạ neo</button>' : `<button class="ac" ${m.fatal ? 'disabled' : ''}>Kích hoạt</button><button class="ab" ${m.fatal || !m.pilot ? 'disabled' : ''}>Kích hoạt và ngồi lái</button>`}<button class="cl">Đóng</button></div></div>`;
    d.classList.remove('hidden');
    d.querySelector('.cl').onclick = close;
    const ac = d.querySelector('.ac'), ab = d.querySelector('.ab'), an = d.querySelector('.an');
    if (ac) ac.onclick = () => { g.send({ t: 'vop', op: 'activate', x: m.x, y: m.y, z: m.z }); close(); };
    if (ab) ab.onclick = () => { g.send({ t: 'vop', op: 'activate', x: m.x, y: m.y, z: m.z, board: true }); close(); };
    if (an) an.onclick = () => { g.send({ t: 'vop', op: 'anchor', id: m.id }); close(); };
  }
}
const HUD_HTML = `<div class="pn"><div class="nm"></div><div class="row"><canvas width="112" height="112"></canvas><div class="gs">
  <div class="g"><span>Tốc độ</span><b class="sp">0</b></div><div class="g"><span>Độ cao</span><b class="al">0</b><small class="vs"></small></div>
  <div class="bar fuel"><span>Nhiên liệu</span><em><i></i></em><b></b></div><div class="bar thr"><span>Ga</span><em><i></i></em><b></b></div>
  <div class="ang"></div><div class="st">CHÒNG CHÀNH</div></div></div></div><div class="kc"></div>`;
const CSS = `#vehhud{position:fixed;left:14px;bottom:96px;display:flex;flex-direction:column-reverse;align-items:flex-start;gap:6px;pointer-events:none;z-index:21;font:13px system-ui;color:#efe6d2;transform-origin:0 100%}#vehhud.hidden{display:none}
#vehhud .pn{background:linear-gradient(#20180ee0,#15100ae0);border:1px solid #d9b25a66;border-radius:12px;padding:8px 12px 10px;box-shadow:0 6px 24px #0008}
#vehhud .nm{font:600 14px Georgia,serif;color:#f0d890;margin-bottom:6px}#vehhud .row{display:flex;gap:12px;align-items:center}
#vehhud .gs{display:grid;grid-template-columns:120px 120px;gap:4px 12px}#vehhud .g span,#vehhud .bar span{display:block;font-size:11px;opacity:.75}#vehhud .g b{font:700 20px ui-monospace,monospace;color:#fff}#vehhud .g small{margin-left:6px;opacity:.8}
#vehhud .bar em{display:block;height:9px;background:#0008;border:1px solid #d9b25a55;border-radius:5px;overflow:hidden}#vehhud .bar i{display:block;height:100%;width:0}#vehhud .bar b{font-size:11px}
#vehhud .ang{grid-column:1/3;font-size:11px;opacity:.8}#vehhud .st{grid-column:1/3;display:none;color:#ff6a4a;font-weight:700;letter-spacing:1px}#vehhud .st.on{display:block;animation:vb .5s infinite alternate}@keyframes vb{to{opacity:.3}}
#vehhud .kc{background:#15100acc;border:1px solid #d9b25a55;border-radius:10px;padding:6px 10px;max-width:330px}#vehhud .kc b{color:#f0d890;display:block;margin-bottom:4px}
#vehhud .kc div{display:flex;gap:8px;align-items:center;margin:2px 0}#vehhud kbd{background:#d9b25a33;border:1px solid #d9b25a88;border-radius:4px;padding:1px 6px;font:12px ui-monospace,monospace;white-space:nowrap}#vehhud .kc span{font-size:12px;opacity:.9}
#vehdlg{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0006;z-index:40;font:14px system-ui;color:#efe6d2}#vehdlg.hidden{display:none}
#vehdlg .sd{width:min(440px,94vw);background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:16px 18px;box-shadow:0 10px 40px #000a}
#vehdlg .nm{font:600 18px Georgia,serif;color:#f0d890}#vehdlg .nm i{display:block;font:12px system-ui;color:#cbbd9a;font-style:normal;margin-top:2px}
#vehdlg .tb{width:100%;margin:10px 0;border-collapse:collapse}#vehdlg td{padding:3px 4px;border-bottom:1px solid #ffffff14}#vehdlg td:first-child{opacity:.75;width:40%}
#vehdlg .er{color:#ff9a7a;margin:6px 0}#vehdlg .lf{color:#e8c878;margin:6px 0;font-size:13px}#vehdlg .ft{font-size:12px;opacity:.8;line-height:1.5;margin:8px 0}
#vehdlg button{background:#d9b25a33;border:1px solid #d9b25a88;color:#efe6d2;border-radius:6px;padding:5px 12px;cursor:pointer;margin-right:6px}#vehdlg button:disabled{opacity:.4}#vehdlg .bt{margin-top:10px}`;
