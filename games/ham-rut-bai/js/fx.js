import * as THREE from 'three';

// Hạt Kenney Particle Pack: mỗi loại ảnh là một THREE.Points với vùng đệm cố định,
// không cấp phát lúc chạy. Hạt hết đời thì thu nhỏ về 0.
const FX_BASE = new URL('../fx/', import.meta.url).href;
const MAX = 220;
const VS = `attribute float size; attribute vec3 color; attribute float alpha; varying vec3 vC; varying float vA;
uniform float scale;
void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }`;
const FS = `uniform sampler2D map; varying vec3 vC; varying float vA;
// Ảnh hạt Kenney là hình trắng: lấy độ sáng làm độ phủ để nền đen (nếu có) không hiện thành ô vuông.
void main(){ vec4 t=texture2D(map,gl_PointCoord); float a=max(t.r,max(t.g,t.b))*t.a*vA; if(a<0.01) discard; gl_FragColor=vec4(vC, a); }`;

const _c = new THREE.Color();
class Pool {
  constructor(name, blending) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 3);
    this.size = new Float32Array(MAX); this.alpha = new Float32Array(MAX);
    this.vel = new Float32Array(MAX * 3); this.life = new Float32Array(MAX); this.max = new Float32Array(MAX);
    this.s0 = new Float32Array(MAX); this.grav = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const tex = new THREE.TextureLoader().load(FX_BASE + name + '.png');
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: 600 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 10;
    this.g = g; this.next = 0; this.alive = 0;
  }
  emit(x, y, z, n, o) {
    const c = _c.set(o.color || 0xffffff);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % MAX;
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = (o.speed || 3) * (0.4 + Math.random() * 0.6);
      const r = Math.sqrt(1 - u * u);
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = Math.cos(a) * r * sp; this.vel[i * 3 + 1] = Math.abs(u) * sp * (o.up ?? 1) + (o.lift || 0); this.vel[i * 3 + 2] = Math.sin(a) * r * sp;
      const jit = o.jitter ?? 0.15;
      this.col[i * 3] = c.r * (1 - jit * Math.random()); this.col[i * 3 + 1] = c.g * (1 - jit * Math.random()); this.col[i * 3 + 2] = c.b * (1 - jit * Math.random());
      this.max[i] = this.life[i] = (o.life || 0.8) * (0.6 + Math.random() * 0.4);
      this.s0[i] = (o.size || 1) * (0.6 + Math.random() * 0.6); this.grav[i] = o.gravity ?? 6;
    }
    this.g.attributes.color.needsUpdate = true;
    this.alive = this.max.length;
  }
  update(dt) {
    let any = false, alive = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { if (this.size[i] !== 0) { this.size[i] = 0; any = true; } continue; }
      any = true; alive++;
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.max[i]);
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] * (0.4 + 0.6 * t); this.alpha[i] = Math.min(1, t * 2);
    }
    // Không còn hạt thì khỏi vẽ: tiết kiệm 1 draw call mỗi loại.
    this.pts.visible = alive > 0;
    if (any) { this.g.attributes.position.needsUpdate = true; this.g.attributes.size.needsUpdate = true; this.g.attributes.alpha.needsUpdate = true; }
  }
}

// Hiệu ứng hạt: mỗi loại ảnh Kenney một THREE.Points, vùng đệm cố định, không cấp phát lúc chạy.
export class FX {
  constructor(scene) {
    this.pools = {
      star: new Pool('star_06', THREE.AdditiveBlending),
      spark: new Pool('spark_05', THREE.AdditiveBlending),
      smoke: new Pool('smoke_04', THREE.NormalBlending),
      dot: new Pool('circle_05', THREE.NormalBlending),
    };
    for (const p of Object.values(this.pools)) scene.add(p.pts);
    this.shakeA = 0; this.shakeOn = true; this.camOff = { x: 0, y: 0 };
  }
  burst(kind, x, y, z, n, o = {}) { this.pools[kind].emit(x, y, z, n, o); }
  hit(x, z, crit) { this.burst('spark', x, 1.0, z, crit ? 9 : 4, { color: crit ? 0xffd23f : 0xffffff, speed: crit ? 5 : 3, life: 0.35, size: crit ? 0.9 : 0.55, gravity: 8 }); }
  kill(x, z, big) { this.burst('smoke', x, 0.8, z, big ? 8 : 4, { color: 0xd8d0c0, speed: 2, life: 0.6, size: big ? 1.0 : 0.6, gravity: -1 }); this.burst('star', x, 1, z, big ? 14 : 5, { color: 0xffe08a, speed: 4, life: 0.6, size: 0.8, gravity: 6 }); }
  boom(x, z, r) { this.burst('smoke', x, 0.5, z, 6, { color: 0xffa24a, speed: r * 1.4, life: 0.45, size: 0.85, gravity: -2, up: 0.2, jitter: 0.5 }); this.burst('spark', x, 0.6, z, 14, { color: 0xffd23f, speed: r * 2.2, life: 0.4, size: 0.8, gravity: 4, up: 0.3 }); }
  spawn(x, z) { this.burst('smoke', x, 0.2, z, 6, { color: 0x9d8cb8, speed: 1.6, life: 0.7, size: 0.8, gravity: -0.5, up: 0.4 }); }
  coin(x, z) { this.burst('star', x, 0.6, z, 3, { color: 0xffd23f, speed: 2, life: 0.4, size: 0.5, gravity: 2 }); }
  heal(x, z) { this.burst('star', x, 0.8, z, 12, { color: 0x6fdc7a, speed: 2.5, life: 0.9, size: 0.7, gravity: -2 }); }
  muzzle(x, z, a) { this.burst('spark', x + Math.cos(a) * 0.7, 1.2, z + Math.sin(a) * 0.7, 2, { color: 0xfff1b0, speed: 2.5, life: 0.18, size: 0.5, gravity: 0 }); }
  shake(a) { if (this.shakeOn) this.shakeA = Math.max(this.shakeA, a); }
  setScale(v) { for (const p of Object.values(this.pools)) p.mat.uniforms.scale.value = v; }
  update(dt) {
    for (const p of Object.values(this.pools)) p.update(dt);
    if (this.shakeA > 0.002) { this.shakeA *= Math.pow(0.0008, dt); this.camOff.x = (Math.random() - 0.5) * this.shakeA; this.camOff.y = (Math.random() - 0.5) * this.shakeA; } else { this.shakeA = 0; this.camOff.x = this.camOff.y = 0; }
  }
}

// Đạn phép của quái: một THREE.Points cộng sáng, vị trí lấy thẳng từ sim mỗi khung.
export class Bolts {
  constructor(scene, max = 96) {
    this.max = max;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    for (let i = 0; i < max; i++) { this.col[i * 3] = 1; this.col[i * 3 + 1] = 0.45; this.col[i * 3 + 2] = 0.25; this.alpha[i] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const tex = new THREE.TextureLoader().load(FX_BASE + 'circle_05.png');
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, scale: { value: 600 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 11; this.g = g; scene.add(this.pts);
  }
  update(list) {
    const n = Math.min(list.length, this.max);
    for (let i = 0; i < n; i++) { this.pos[i * 3] = list[i].x; this.pos[i * 3 + 1] = 1.1; this.pos[i * 3 + 2] = list[i].z; this.size[i] = 0.95; }
    for (let i = n; i < this.max; i++) this.size[i] = 0;
    this.pts.visible = n > 0;
    this.g.attributes.position.needsUpdate = true; this.g.attributes.size.needsUpdate = true;
  }
  setScale(v) { this.mat.uniforms.scale.value = v; }
}
