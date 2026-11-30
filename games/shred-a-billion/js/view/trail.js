// Drop 14: the CUSTOMIZE trail in the world (set.note.trail: "your steps and your jetpack leave it behind"). One pooled
// THREE.Points (96 sparkles, additive), emitted from the robot's feet while it moves or thrusts; each sparkle rises, drifts
// and fades in 0.9 s. Typed arrays only, no allocation per frame; drawn only while a sparkle lives.
import * as THREE from 'three';
import { SETS } from '../sim/cosmetics.js';

const N = 96, LIFE = 0.9;
export class TrailFx {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pts.frustumCulled = false; this.pts.visible = false; scene.add(this.pts);
    this.v = new Float32Array(N * 3); this.l = new Float32Array(N); this.c0 = new Float32Array(N * 3); this.i = 0; this.acc = 0; this.k = -1; this.ca = new THREE.Color(); this.cb = new THREE.Color();
  }
  // trail: the set index; feet [x,y,z]; moving: speed m/s; thrust: jetpack on
  update(dt, trail, feet, moving, thrust) {
    if (trail !== this.k) { this.k = trail; const t = SETS.trail[trail] || SETS.trail[0]; this.on = !!t[1]; if (t[1]) { this.ca.setRGB(t[1][0], t[1][1], t[1][2], 'srgb'); this.cb.setRGB(t[2][0], t[2][1], t[2][2], 'srgb'); } }
    const P = this.pts.geometry.attributes.position.array, C = this.pts.geometry.attributes.color.array;
    if (this.on && (moving > 1 || thrust)) { this.acc += dt * (thrust ? 40 : 18); while (this.acc >= 1) { this.acc--; const i = this.i; this.i = (i + 1) % N;
      P[i * 3] = feet[0] + (Math.random() - 0.5) * 0.3; P[i * 3 + 1] = feet[1] + 0.05 + Math.random() * 0.2; P[i * 3 + 2] = feet[2] + (Math.random() - 0.5) * 0.3;
      this.v[i * 3] = (Math.random() - 0.5) * 0.4; this.v[i * 3 + 1] = thrust ? -0.6 : 0.5 + Math.random() * 0.4; this.v[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      const c = i & 1 ? this.ca : this.cb; this.c0[i * 3] = c.r; this.c0[i * 3 + 1] = c.g; this.c0[i * 3 + 2] = c.b; this.l[i] = LIFE; } }
    let any = false;
    for (let i = 0; i < N; i++) { if (this.l[i] <= 0) { C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = 0; continue; } any = true; this.l[i] -= dt; const f = Math.max(0, this.l[i] / LIFE);
      P[i * 3] += this.v[i * 3] * dt; P[i * 3 + 1] += this.v[i * 3 + 1] * dt; P[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      C[i * 3] = this.c0[i * 3] * f; C[i * 3 + 1] = this.c0[i * 3 + 1] * f; C[i * 3 + 2] = this.c0[i * 3 + 2] * f; }
    this.pts.visible = any; if (any) { this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true; }
  }
}
