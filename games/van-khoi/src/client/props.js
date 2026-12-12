// Structure props drawn as models (review M2): the clock tower's gears are real 3D gears (toothed rim, spokes, hub)
// that turn slowly on their shafts. Built once per gear size, shown only within 80 m, rotated without allocating.
import * as THREE from '../../vendor/three.module.min.js?v=20261212e';

// indoor sun light does not reach the tower core: an emissive floor stands in for the lanterns' glow on the metal
const brass = new THREE.MeshLambertMaterial({ color: 0xc9962e, emissive: 0x5a3c10 }), iron = new THREE.MeshLambertMaterial({ color: 0x4a4e56, emissive: 0x1c1e24 });
const cache = new Map();
function gearGeometry(r, teeth, depth) {
  const k = `${r}:${teeth}:${depth}`; if (cache.has(k)) return cache.get(k);
  const sh = new THREE.Shape(), ro = r, ri = r - Math.min(0.45, r * 0.14), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = i % 4, rad = q === 1 || q === 2 ? ro : ri; const x = Math.cos(a) * rad, y = Math.sin(a) * rad; if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y); }
  // windows between the spokes
  const spokes = r > 2 ? 6 : 4, rim = ri - Math.max(0.35, r * 0.12), hub = Math.max(0.35, r * 0.18);
  for (let s = 0; s < spokes; s++) {
    const a0 = (s + 0.18) / spokes * Math.PI * 2, a1 = (s + 0.82) / spokes * Math.PI * 2, h = new THREE.Path();
    h.moveTo(Math.cos(a0) * (hub + 0.15), Math.sin(a0) * (hub + 0.15));
    for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; h.lineTo(Math.cos(a) * rim, Math.sin(a) * rim); }
    h.lineTo(Math.cos(a1) * (hub + 0.15), Math.sin(a1) * (hub + 0.15)); sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals();
  const hubG = new THREE.CylinderGeometry(hub, hub, depth + 0.3, 12); hubG.rotateX(Math.PI / 2);
  const v = { g, hubG }; cache.set(k, v); return v;
}

export class Props {
  constructor(scene) { this.scene = scene; this.items = []; }
  add(sites) {
    for (const s of sites) for (const p of (s.b.meta && s.b.meta.props) || []) {
      if (p.kind !== 'gear') continue;
      const { g, hubG } = gearGeometry(p.r, p.teeth, p.depth), grp = new THREE.Group(), spin = new THREE.Group();
      spin.add(new THREE.Mesh(g, brass)); spin.add(new THREE.Mesh(hubG, iron)); grp.add(spin);
      if (p.axis === 'x') grp.rotation.y = Math.PI / 2; else if (p.axis === 'y') grp.rotation.x = Math.PI / 2;
      grp.position.set(p.pos[0] + s.x, p.pos[1] + s.y, p.pos[2] + s.z); grp.visible = false; this.scene.add(grp);
      this.items.push({ grp, spin, speed: p.speed });
    }
  }
  update(dt, cam) {
    for (const it of this.items) {
      const d = it.grp.position.distanceTo(cam); it.grp.visible = d < 80;
      if (it.grp.visible) it.spin.rotation.z += it.speed * dt;
    }
  }
}
