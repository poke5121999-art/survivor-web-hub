import * as THREE from 'three';
import { inst, instanced, character } from './assets.js';

const SHADOW_MAX = 24;
let blobTex = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  gr.addColorStop(0, 'rgba(20,10,40,0.55)'); gr.addColorStop(1, 'rgba(20,10,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}

const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

// Một diorama: gốc toạ độ riêng trên vòng xoay, nhân vật có mixer, bóng tròn gom một InstancedMesh.
export class Diorama {
  constructor(scene, origin, ctx) {
    this.scene = scene; this.ctx = ctx;
    this.root = new THREE.Group(); this.root.position.copy(origin); scene.add(this.root);
    this.chars = []; this.shadowOf = [];
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), SHADOW_MAX);
    this.shadows.count = 0; this.shadows.frustumCulled = false; this.shadows.renderOrder = 1;
    this.root.add(this.shadows);
  }
  // Mâm xoay dưới diorama: mặt trên màu nền của pack, viền tối hơn, để cảnh không lơ lửng.
  base(color, r = 6.5) {
    const top = new THREE.Mesh(this.own(new THREE.CylinderGeometry(r, r, 0.4, 56).translate(0, -0.21, 0)), this.own(new THREE.MeshLambertMaterial({ color })));
    const c = new THREE.Color(color).multiplyScalar(0.55);
    const rim = new THREE.Mesh(this.own(new THREE.CylinderGeometry(r + 0.25, r * 0.92, 0.9, 56).translate(0, -0.86, 0)), this.own(new THREE.MeshLambertMaterial({ color: c })));
    this.root.add(top, rim);
    return top;
  }
  put(id, x = 0, y = 0, z = 0, ry = 0, s = 1, parent = this.root) {
    const o = inst(id); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); parent.add(o); return o;
  }
  tiles(id, list, parent = this.root) { const g = instanced(id, list); parent.add(g); return g; }
  grid(id, x0, x1, z0, z1, y = 0, step = 1) {
    const l = [];
    for (let x = x0; x <= x1 + 1e-6; x += step) for (let z = z0; z <= z1 + 1e-6; z += step) l.push({ x, y, z });
    return this.tiles(id, l);
  }
  char(id, x = 0, z = 0, ry = 0, anim = 'idle', s = 1) {
    const c = character(id);
    c.obj.position.set(x, 0, z); c.obj.rotation.y = ry; c.obj.scale.setScalar(s);
    this.root.add(c.obj); c.play(anim);
    c.mixer.update(Math.random() * 0.5);
    this.chars.push(c);
    this.shadow(c.obj, 0.55 * s);
    return c;
  }
  shadow(obj, r) { if (this.shadowOf.length < SHADOW_MAX) this.shadowOf.push({ obj, r }); }
  update(dt) {
    for (let i = 0; i < this.chars.length; i++) this.chars[i].mixer.update(dt);
    const n = this.shadowOf.length;
    for (let i = 0; i < n; i++) {
      const { obj, r } = this.shadowOf[i];
      obj.getWorldPosition(_v); this.root.worldToLocal(_v);
      const vis = obj.visible && obj.parent;
      const h = Math.max(0, _v.y);
      _s.set(1, 1, 1).multiplyScalar(vis ? r * Math.max(0.35, 1 - h * 0.6) : 0);
      _v.y = 0.015;
      _m.compose(_v, _q, _s); this.shadows.setMatrixAt(i, _m);
    }
    this.shadows.count = n;
    this.shadows.instanceMatrix.needsUpdate = true;
  }
  // Toạ độ cục bộ -> NDC (để bot và để chọn bằng chạm theo khoảng cách màn hình).
  toNdc(local, out) {
    _v.copy(local).add(this.root.position).project(this.ctx.camera);
    return out.set(_v.x, _v.y);
  }
  world(local, out) { return out.copy(local).add(this.root.position); }
  dispose() {
    this.scene.remove(this.root);
    // Mỗi skeleton clone có texture xương riêng trên GPU: không dispose là rò texture mỗi trò.
    for (const c of this.chars) { c.mixer.stopAllAction(); c.mixer.uncacheRoot(c.obj); c.obj.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
    this.shadows.geometry.dispose(); this.shadows.material.dispose();
    this.root.traverse(o => { if (o.isInstancedMesh && o !== this.shadows) o.dispose(); });
    // Geometry và vật liệu pack dùng chung với template nên không dispose.
    for (const d of this.disposables || []) d.dispose();
  }
  own(x) { (this.disposables ||= []).push(x); return x; }
}

// Pixel khoảng cách giữa con trỏ và một điểm NDC.
export function ndcDistPx(a, b, w, h) { return Math.hypot((a.x - b.x) * w / 2, (a.y - b.y) * h / 2); }
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const ease = { out: t => 1 - (1 - t) * (1 - t), inOut: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2) };
