// Client side of M5-B2: time-of-day clock (top right, under the quest tracker), the waypoint (Y or Alt+middle-click:
// beam and distance in the world, marker on the minimap and the map), quest marks on the minimap, and the festival
// decorations (lantern poles with pennants, a stall) the server asks for on festival days. The "!" and "?" above heads
// live in npcs-view.js; this only forwards the list. Everything is drawn with a handful of merged boxes and two sprites.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { drawMarker } from './hud.js?v=20261223a';
import { hcMini } from './hud-compact.js?v=20261223a';
import { festivalDay } from '../shared/data/story.js?v=20261223a';

const $ = s => document.querySelector(s);
const PI = Math.PI, DAY_S = 24 * 60;
const CSS = `
#vkclock{zoom:var(--ui,1);position:absolute;right:12px;width:230px;padding:5px 10px;background:#120d0acc;border:1px solid #8a6a2c;border-radius:6px;font:600 13px/1.3 var(--f,system-ui);color:#f3e8d2;text-shadow:0 1px 2px #000;pointer-events:none;display:flex;gap:8px;align-items:center;box-sizing:border-box}
#vkclock .ic{font-size:15px;width:18px;text-align:center} #vkclock .tm{font:700 15px Georgia,serif;color:#f0d890;letter-spacing:.04em} #vkclock .dy{color:#b9a98d;font-weight:500;flex:1;text-align:right}
#vkclock .fe{color:#ffb060;font-weight:700} #vkclock.hidden{display:none}
`;
const BOX = (() => { const g = new THREE.BoxGeometry(1, 1, 1); return { p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array }; })();
class Buf {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  box(x, y, z, w, h, d, hex, ry = 0) {
    const base = this.pos.length / 3, c = new THREE.Color(hex), cs = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < 24; i++) {
      const px = BOX.p[i * 3] * w, py = BOX.p[i * 3 + 1] * h, pz = BOX.p[i * 3 + 2] * d, nx = BOX.n[i * 3], nz = BOX.n[i * 3 + 2];
      this.pos.push(x + px * cs + pz * sn, y + py, z - px * sn + pz * cs); this.nor.push(nx * cs + nz * sn, BOX.n[i * 3 + 1], -nx * sn + nz * cs);
      const sh = BOX.n[i * 3 + 1] > 0.5 ? 1.08 : BOX.n[i * 3 + 1] < -0.5 ? 0.7 : 0.92; this.col.push(c.r * sh, c.g * sh, c.b * sh);
    }
    for (let i = 0; i < BOX.i.length; i++) this.idx.push(base + BOX.i[i]);
  }
  tri(a, b, c, hex) { const base = this.pos.length / 3, k = new THREE.Color(hex); for (const p of [a, b, c]) { this.pos.push(...p); this.nor.push(0, 0, 1); this.col.push(k.r, k.g, k.b); } this.idx.push(base, base + 1, base + 2, base + 2, base + 1, base); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.computeBoundingSphere(); return g; }
}
const FLAGS = [0xc9402a, 0xf0c050, 0x3f9fb0, 0xe8e0c8, 0x6aa85a, 0xd06a9a];
const LANT = [0xff5a3a, 0xffb040];

export class StoryUI {
  constructor(game) {
    this.g = game; this.marks = []; this.wp = null; this.fest = new Map(); this.festOn = false; this.t = 0; this.lt = null; this.lat = 0;
    if (!document.getElementById('storycss')) { const st = document.createElement('style'); st.id = 'storycss'; st.textContent = CSS; document.head.appendChild(st); }
    (document.getElementById('hud') || document.body).insertAdjacentHTML('beforeend', '<div id="vkclock"><span class="ic"></span><span class="tm">--:--</span><span class="dy"></span></div>');
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true });
    this.lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  }
  restore(pl) { const w = pl && pl.waypoints && pl.waypoints[0]; if (w && w.dim === this.g.dim) this.setWaypoint(w.pos.slice(), false); }
  onServer(m) {
    if (m.t === 'qmarks') { this.marks = m.list; if (this.g.surv && this.g.surv.npcs) this.g.surv.npcs.setMarks(m.list); return true; }
    if (m.t === 'festival') { this.setFestival(m); return true; }
    return false;
  }

  // ---- clock ----
  clock(dt) {
    const g = this.g, now = performance.now(); if (g.time !== this.lt) { this.lt = g.time; this.lat = now; }
    const el = $('#vkclock'); if (!el) return;
    const extra = (now - this.lat) / 1000 / DAY_S, t = (this.lt ?? g.time ?? 0) + extra, days = (g.days || 0) + extra;
    const mins = Math.floor((t % 1) * 24 * 60), hh = Math.floor(mins / 60), mm = mins % 60;
    const night = hh < 6 || hh >= 19, icon = night ? '☾' : hh < 8 || hh >= 17 ? '◐' : '☀';
    const fest = festivalDay(days);
    // read the tracker's box first, then write only what changed: no forced layout, no DOM churn 4 times a second
    const tr = $('#qtrack'), S = (this.g.settings && this.g.settings.minimap) ? hcMini(this.g.settings) : 0;
    const top = (tr && !tr.classList.contains('hidden') ? tr.offsetTop + tr.offsetHeight + 6 : (S ? S + 44 : 14)) + 'px';
    const c = this.ck ||= { el: null, ic: null, tm: null, dy: null, icon: '', time: '', day: '', top: '' };
    if (c.el !== el) { c.el = el; c.ic = el.querySelector('.ic'); c.tm = el.querySelector('.tm'); c.dy = el.querySelector('.dy'); c.icon = c.time = c.day = c.top = ''; }
    const time = (hh < 10 ? '0' : '') + hh + (mm < 10 ? ':0' : ':') + mm, day = (Math.floor(days) + 1) * (fest ? -1 : 1);
    if (icon !== c.icon) { c.icon = icon; c.ic.textContent = icon; }
    if (time !== c.time) { c.time = time; c.tm.textContent = time; }
    if (day !== c.day) { c.day = day; c.dy.innerHTML = `Ngày ${Math.floor(days) + 1}${fest ? ' · <span class="fe">Lễ Hội Gió</span>' : ''}`; }
    if (top !== c.top) { c.top = top; el.style.top = top; }
  }

  // ---- waypoint ----
  setWaypoint(pos, send = true, label = null) {   // label: set by the tutorial pointer (tutor.js): a name above the distance, and the marker stays when you arrive
    this.clearWaypoint(false); this.wp = { pos: pos.slice(), dim: this.g.dim, label, tut: !!label };
    const grp = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x5ad1ff, transparent: true, forceSinglePass: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 30; grp.add(beam);
    const cv = document.createElement('canvas'); cv.width = 192; cv.height = 72; const tex = new THREE.CanvasTexture(cv);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false })); sp.renderOrder = 20; sp.position.y = 3.2; grp.add(sp);
    grp.position.set(pos[0], pos[1], pos[2]); this.g.W.scene.add(grp); this.wp.grp = grp; this.wp.cv = cv; this.wp.tex = tex; this.wp.sp = sp; this.wp.lastD = -1;
    if (send) this.sendWaypoint();
  }
  clearWaypoint(send = true) {
    if (!this.wp) return; const w = this.wp; this.wp = null; if (w.grp) { this.g.W.scene.remove(w.grp); w.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
    if (send) this.sendWaypoint();
  }
  sendWaypoint() { this.g.send({ t: 'waypoint', list: this.wp ? [{ dim: this.wp.dim, name: 'Điểm đánh dấu', pos: this.wp.pos }] : [] }); }
  // Y or Alt+middle-click: mark the block under the crosshair (far: up to 200 blocks); with Shift, or aiming at the marker itself, clear it
  key(clear) {
    const g = this.g, P = g.player, hit = g.world.raycast(P.eye(), P.dir(), 200);
    if (this.wp && (clear || !hit || Math.hypot(hit.x + 0.5 - this.wp.pos[0], hit.z + 0.5 - this.wp.pos[2]) < 3)) { this.clearWaypoint(); g.toast('Đã xoá điểm đánh dấu'); return 'clear'; }
    if (clear) return null;
    if (!hit) { g.toast('Không có chỗ nào để đánh dấu', 'Nhìn vào mặt đất hoặc công trình'); return null; }
    this.setWaypoint([hit.x + 0.5, hit.y + 1, hit.z + 0.5]); g.toast('Đã đặt điểm đánh dấu', Math.round(hit.dist) + ' m · Y xoá'); return 'set';
  }
  // the quest log's button: the target of a quest becomes the waypoint
  markQuest(q) {
    const st = q.steps[Math.min(q.step, q.steps.length - 1)], at = q.state === 'ready' ? (q.turnAt || q.giver.pos) : (st && (st.at || st.mark)) || (q.state === 'offered' ? q.giver.pos : null);
    if (!at) { this.g.toast('Việc này chưa có điểm đến cố định', 'Làm theo mục tiêu trong sổ'); return false; }
    this.setWaypoint([at[0], at[1] ?? this.g.player.pos[1], at[2]]); this.g.toast('Đã đánh dấu trên bản đồ', q.title); return true;
  }
  // marks on the minimap (big = 0, repainted only when it changes) and the map (big = 1): no allocation per mark
  drawMarks(g, to, big) {
    const L = this.marks, r = big ? 9 : 7, font = big ? '700 14px Georgia,serif' : '700 11px Georgia,serif';
    for (let i = 0; i < L.length; i++) {
      const e = L[i], k = e[1], o = to(e[2], e[4]), col = k === '!' ? '#f0d890' : '#8fd4ff';
      g.fillStyle = '#1a1208'; g.beginPath(); g.arc(o[0], o[1], r, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = col; g.stroke();
      if (g.font !== font) g.font = font;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(k, o[0], o[1] + 1);
    }
    g.textBaseline = 'alphabetic';
    if (this.wp && this.wp.dim === this.g.dim) { const o = to(this.wp.pos[0], this.wp.pos[2]), sx = o[0], sy = o[1], p = this.g.player.pos; drawMarker(g, sx, sy, 'waypoint', Math.round(Math.hypot(this.wp.pos[0] - p[0], this.wp.pos[2] - p[2])) + ' m'); }
  }
  updWaypoint() {
    const w = this.wp; if (!w || !w.grp) return; const p = this.g.player.pos, d = Math.round(Math.hypot(w.pos[0] - p[0], w.pos[1] - p[1], w.pos[2] - p[2]));
    const cam = this.g.W.camera.position, far = Math.hypot(w.pos[0] - cam.x, w.pos[1] - cam.y, w.pos[2] - cam.z);
    const k = w.tut ? 1.9 : 1; w.sp.scale.set(Math.max(1.6, far * 0.06) * 1.45 * k, Math.max(1.6, far * 0.06) * 0.55 * k, 1); w.sp.position.y = 3.2 + far * 0.02;
    if (d === w.lastD) return; w.lastD = d;
    const g = w.cv.getContext('2d'); g.clearRect(0, 0, 192, 72); g.fillStyle = '#06222ecc'; g.beginPath(); g.roundRect(8, 8, 176, 56, 14); g.fill(); g.lineWidth = 3; g.strokeStyle = '#5ad1ff'; g.stroke();
    g.font = '700 30px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    if (w.label) { g.font = '700 15px system-ui'; g.fillStyle = '#9fe3ff'; g.fillText(w.label, 96, 21); g.font = '700 26px system-ui'; g.fillStyle = '#fff'; g.fillText(d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m', 96, 45); }
    else g.fillText(d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m', 96, 38);
    w.tex.needsUpdate = true;
    if (d < 4 && !w.tut) { this.clearWaypoint(); this.g.toast('Đã tới điểm đánh dấu'); }
  }

  // ---- festival ----
  setFestival(m) {
    this.festOn = !!m.on;
    for (const [, f] of this.fest) { this.g.W.scene.remove(f.grp); f.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    this.fest.clear();
    if (!m.on) return;
    for (const s of m.sites || []) this.fest.set(s.site, this.build(s));
    this.g.toast('Hôm nay là Lễ Hội Gió', 'Đèn lồng treo khắp quảng trường, dân làng tụ về');
  }
  build(s) {
    const lit = new Buf(), glow = new Buf();
    for (let i = 0; i < s.poles.length; i++) {
      const [x, y, z] = s.poles[i], n = s.poles[(i + 1) % s.poles.length];
      lit.box(x, y + 1.6, z, 0.14, 3.2, 0.14, 0x4a3320); lit.box(x, y + 3.25, z, 0.3, 0.06, 0.3, 0x2a1d12);
      glow.box(x, y + 3.0, z, 0.34, 0.44, 0.34, LANT[i % 2]);
      const dx = n[0] - x, dz = n[2] - z, L = Math.hypot(dx, dz); if (L > 14 || L < 1) continue;
      const N = Math.max(3, Math.round(L / 0.9)); let fi = i;
      for (let k = 0; k < N; k++) {
        const a = k / N, b = (k + 1) / N, sag = t => Math.sin(t * PI) * -0.7, ya = y + 3.0 + sag(a), yb = y + 3.0 + sag(b);
        const pa = [x + dx * a, ya, z + dz * a], pb = [x + dx * b, yb, z + dz * b], mid = [(pa[0] + pb[0]) / 2, Math.min(ya, yb) - 0.5, (pa[2] + pb[2]) / 2];
        glow.tri(pa, pb, mid, FLAGS[fi++ % FLAGS.length]);
      }
    }
    if (s.stall) {
      const [x, y, z] = s.stall.pos, yaw = -s.stall.yaw + PI / 2;   // the counter faces the plaza
      const at = (ox, oy, oz, w, h, d, hex) => { const c = Math.cos(yaw), sn = Math.sin(yaw); lit.box(x + ox * c + oz * sn, y + oy, z - ox * sn + oz * c, w, h, d, hex, yaw); };
      at(0, 0.5, 0.7, 2.8, 1.0, 0.9, 0x7a5a34); at(0, 1.02, 0.7, 3.0, 0.06, 1.05, 0xb88a50);
      for (const sx of [-1.4, 1.4]) for (const sz of [-0.2, 1.2]) at(sx, 1.2, sz, 0.12, 2.4, 0.12, 0x4a3320);
      for (let i = 0; i < 7; i++) at(-1.5 + i * 0.5, 2.5 - i * 0.0, 0.5, 0.5, 0.08, 2.0, i % 2 ? 0xe8e0c8 : 0xc9402a);
      for (let i = 0; i < 5; i++) at(-1.1 + i * 0.55, 1.14, 0.7, 0.28, 0.2, 0.28, [0xe8b040, 0xc9402a, 0x6aa85a, 0x3f9fb0, 0xd06a9a][i]);
      glow.box(x, y + 2.25, z, 0.3, 0.4, 0.3, 0xffb040);
    }
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(lit.geometry(), this.lit), new THREE.Mesh(glow.geometry(), this.glow));
    for (const m of grp.children) { m.frustumCulled = true; } this.g.W.scene.add(grp);
    return { grp, ref: s.ref };
  }

  update(dt) {
    this.t += dt; if (this.t < 0.25) return; const step = this.t; this.t = 0;
    this.clock(step); this.updWaypoint();
    const p = this.g.player.pos; for (const f of this.fest.values()) f.grp.visible = Math.hypot(f.ref[0] - p[0], f.ref[2] - p[2]) < 140;
  }
}
