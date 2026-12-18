import * as THREE from 'three';

// Hạt Kenney Particle Pack: mỗi loại ảnh là một THREE.Points với vùng đệm cố định,
// không cấp phát lúc chạy. Hạt hết đời thì thu nhỏ về 0.
const FX_BASE = new URL('../fx/', import.meta.url).href;
const MAX = 160;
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

export class FX {
  constructor(scene) {
    this.pools = {
      star: new Pool('star_06', THREE.AdditiveBlending),
      spark: new Pool('spark_05', THREE.AdditiveBlending),
      smoke: new Pool('smoke_04', THREE.NormalBlending),
      dot: new Pool('circle_05', THREE.NormalBlending),
    };
    for (const p of Object.values(this.pools)) scene.add(p.pts);
    this.shakeT = 0; this.shakeA = 0;
  }
  burst(kind, p, n, o = {}) { this.pools[kind].emit(p.x, p.y, p.z, n, o); }
  win(p) { this.burst('star', p, 26, { color: 0xffe066, speed: 4, life: 0.9, size: 1.1, lift: 2 }); this.burst('dot', p, 24, { color: 0x6cf0ff, speed: 5, life: 1.0, size: 0.35, gravity: 9, jitter: 0.8 }); }
  lose(p) { this.burst('smoke', p, 12, { color: 0xb3a8c9, speed: 1.6, life: 1.0, size: 1.1, gravity: -1.5 }); this.burst('spark', p, 10, { color: 0xff6b6b, speed: 3, life: 0.5, size: 0.6 }); this.shake(0.25, 0.35); }
  shake(a, t) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }
  setScale(v) { for (const p of Object.values(this.pools)) p.mat.uniforms.scale.value = v; }
  update(dt, camera) {
    for (const p of Object.values(this.pools)) p.update(dt);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeA * Math.max(0, this.shakeT) * 3;
      camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a;
      if (this.shakeT <= 0) this.shakeA = 0;
    }
  }
}

// Âm thanh Kenney (ogg). WebAudio giải mã một lần, phát bằng buffer source.
// GAIN đặt mức phát theo bậc (đo bằng audio_levels.py, xem README "Âm thanh"): lặp lại -24, phản hồi -19, chốt -15 (Mmax).
// `vol` khi gọi là hệ số nhân trên GAIN, mặc định 1. Mỗi tiếng tối đa 4 bản cùng lúc, cách nhau ít nhất 30 ms.
const AU_BASE = new URL('../audio/', import.meta.url).href;
const GAIN = {
  tap: 0.50, tick: 0.90, whoosh: 0.46, swish: 1.00, thud: 0.72, click: 1.10, grind: 0.39,
  drop: 1.20, open: 0.65, coin: 1.25, clang: 1.25, bump: 1.25, crash: 0.95,
  win: 0.89, lose: 1.25, prize: 0.76, speedup: 0.72, over: 0.70,
};
const VARY = { tap: 0.06, tick: 0.08, swish: 0.08, thud: 0.1, click: 0.05, grind: 0.1, coin: 0.05, clang: 0.08, bump: 0.06 };
export const sfx = {
  ctx: null, buf: {}, muted: false, last: {}, live: {},
  names: Object.keys(GAIN),
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    for (const n of this.names) fetch(AU_BASE + n + '.ogg').then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(d => { this.buf[n] = d; }).catch(() => {});
  },
  play(n, { rate = 1, vol = 1 } = {}) {
    if (this.muted || !this.ctx || !this.buf[n]) return;
    const now = this.ctx.currentTime;
    if (now - (this.last[n] || -1) < 0.03 || (this.live[n] || 0) >= 4) return;
    this.last[n] = now; this.live[n] = (this.live[n] || 0) + 1;
    const v = VARY[n] || 0;
    const s = this.ctx.createBufferSource(); s.buffer = this.buf[n]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * v);
    const g = this.ctx.createGain(); g.gain.value = GAIN[n] * vol;
    s.onended = () => { this.live[n]--; };
    s.connect(g).connect(this.ctx.destination); s.start();
  },
};
