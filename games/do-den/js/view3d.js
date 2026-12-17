// Cảnh 3D một màn: bến sông lúc chạng vạng, khách đội nón lá cầm đèn lồng, đò mui màu.
// Sim giải xong ngay; view đặt mỗi sự kiện lên một mốc thời gian (Timeline) để hình và tiếng rơi đúng khung.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { BOAT_CAP } from './sim.js';

export const PALETTE = {
  r: 0xe8303a, o: 0xff8a1a, y: 0xffdc2e, g: 0x3fbf5a, c: 0x2fd3e0, b: 0x3a6cf0, p: 0x9b4fe8, k: 0xff6fb5,
};
const HIDDEN = 0x8c8a96;
const CELL = 1;
const BENCH_Z = -1.45;
const PIER_Z = -3.05;
const WALK = 7.5;          // ô/giây khi đi trên bến
const BOARD_HOP = 0.32;    // giây nhảy từ cầu tàu lên đò

const ease = {
  out: t => 1 - (1 - t) * (1 - t),
  inOut: t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2,
  back: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};

export function colorGeo(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (geo.index) geo = geo.toNonIndexed();
  geo.deleteAttribute('uv');
  return geo;
}

export function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return c.getHex();
}

// Một khách: áo dài phồng, đầu, nón lá, cây sào nhỏ treo đèn lồng màu. Gộp thành một geometry (1 draw call).
function personGeo(hex, hidden) {
  const robeC = hidden ? HIDDEN : hex;
  const parts = [];
  const robe = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.25, 0.05), new THREE.Vector2(0.2, 0.3),
    new THREE.Vector2(0.15, 0.44), new THREE.Vector2(0.09, 0.5), new THREE.Vector2(0.0, 0.52),
  ], 14);
  parts.push(colorGeo(robe, robeC));
  const sash = new THREE.CylinderGeometry(0.175, 0.19, 0.05, 14).translate(0, 0.33, 0);
  parts.push(colorGeo(sash, shade(robeC, 0.62)));
  const head = new THREE.SphereGeometry(0.135, 14, 10).translate(0, 0.6, 0);
  parts.push(colorGeo(head, 0xf5d2b0));
  const hat = new THREE.ConeGeometry(0.22, 0.15, 18, 1, true).translate(0, 0.745, 0);
  parts.push(colorGeo(hat, 0xf1dfa6));
  const brim = new THREE.CylinderGeometry(0.22, 0.22, 0.012, 18).translate(0, 0.67, 0);
  parts.push(colorGeo(brim, 0xd9c283));
  const ribbon = new THREE.CylinderGeometry(0.135, 0.165, 0.035, 18, 1, true).translate(0, 0.715, 0);
  parts.push(colorGeo(ribbon, robeC));
  const eyeL = new THREE.SphereGeometry(0.022, 6, 4).translate(-0.05, 0.61, 0.12);
  const eyeR = new THREE.SphereGeometry(0.022, 6, 4).translate(0.05, 0.61, 0.12);
  parts.push(colorGeo(eyeL, 0x2a1d1d), colorGeo(eyeR, 0x2a1d1d));
  const pole = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5).rotateZ(-0.5).translate(0.25, 0.5, 0.06);
  parts.push(colorGeo(pole, 0x6b4a2b));
  const lantern = new THREE.SphereGeometry(0.13, 12, 8).scale(1, 1.15, 1).translate(0.4, 0.56, 0.08);
  parts.push(colorGeo(lantern, hidden ? 0x4d4a55 : shade(hex, 1.15)));
  const cap1 = new THREE.CylinderGeometry(0.05, 0.06, 0.035, 8).translate(0.4, 0.71, 0.08);
  const cap2 = new THREE.CylinderGeometry(0.06, 0.05, 0.035, 8).translate(0.4, 0.41, 0.08);
  parts.push(colorGeo(cap1, 0xc9962e), colorGeo(cap2, 0xc9962e));
  return mergeGeometries(parts).scale(1.15, 1.15, 1.15);
}

// Đò: thân gỗ thuôn hai đầu, mui tre màu, đèn mũi.
export function boatGeo(hex) {
  const parts = [];
  const shape = new THREE.Shape();
  shape.moveTo(-1.05, 0); shape.quadraticCurveTo(-0.95, -0.28, -0.55, -0.3); shape.lineTo(0.55, -0.3);
  shape.quadraticCurveTo(0.95, -0.28, 1.05, 0); shape.quadraticCurveTo(0.9, 0.3, 0.55, 0.3); shape.lineTo(-0.55, 0.3);
  shape.quadraticCurveTo(-0.9, 0.3, -1.05, 0);
  const hull = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10 })
    .rotateX(Math.PI / 2).translate(0, 0.14, 0);
  parts.push(colorGeo(hull, 0x8a5a33));
  const rim = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.17, 0).scale(1.02, 1, 1.08);
  parts.push(colorGeo(rim, 0x5e3a1f));
  const floor = new THREE.BoxGeometry(1.5, 0.03, 0.46).translate(0, 0.0, 0);
  parts.push(colorGeo(floor, 0xb88a5a));
  const canopy = new THREE.CylinderGeometry(0.36, 0.36, 0.46, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(0.76, 0.16, 0);
  parts.push(colorGeo(canopy, hex));
  const band = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.08, 0).scale(1.035, 1, 1.1);
  parts.push(colorGeo(band, hex));
  for (const x of [0.55, 0.76, 0.97]) {
    const rib = new THREE.TorusGeometry(0.365, 0.02, 4, 14, Math.PI).rotateY(Math.PI / 2).translate(x, 0.16, 0);
    parts.push(colorGeo(rib, shade(hex, 0.6)));
  }
  const post = new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5).translate(-0.98, 0.42, 0);
  parts.push(colorGeo(post, 0x5e3a1f));
  const lamp = new THREE.SphereGeometry(0.09, 10, 8).scale(1, 1.2, 1).translate(-0.98, 0.7, 0);
  parts.push(colorGeo(lamp, shade(hex, 1.2)));
  return mergeGeometries(parts);
}

function potGeo() {
  const parts = [];
  parts.push(colorGeo(new THREE.CylinderGeometry(0.36, 0.28, 0.36, 12).translate(0, 0.18, 0), 0x9b4f2e));
  parts.push(colorGeo(new THREE.CylinderGeometry(0.39, 0.37, 0.06, 12).translate(0, 0.37, 0), 0xb4623a));
  parts.push(colorGeo(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 12).translate(0, 0.36, 0), 0x2f6f5d));
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    parts.push(colorGeo(new THREE.CircleGeometry(0.17, 10).rotateX(-Math.PI / 2 + 0.25).translate(Math.cos(a) * 0.15, 0.4, Math.sin(a) * 0.15), 0x3f9a56));
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    parts.push(colorGeo(new THREE.SphereGeometry(0.08, 6, 4).scale(0.6, 1.4, 0.6).rotateZ(Math.cos(a) * 0.5).rotateX(Math.sin(a) * 0.5)
      .translate(Math.cos(a) * 0.06, 0.55, Math.sin(a) * 0.06), 0xff9fc4));
  }
  parts.push(colorGeo(new THREE.SphereGeometry(0.05, 6, 4).translate(0, 0.56, 0), 0xffe27a));
  return mergeGeometries(parts);
}

function houseGeo() {
  const parts = [];
  parts.push(colorGeo(new THREE.BoxGeometry(0.86, 0.5, 0.86).translate(0, 0.25, 0), 0xf3e2c4));
  const roof = new THREE.ConeGeometry(0.72, 0.38, 4).rotateY(Math.PI / 4).translate(0, 0.69, 0);
  parts.push(colorGeo(roof, 0xc2502f));
  parts.push(colorGeo(new THREE.BoxGeometry(0.3, 0.34, 0.04).translate(0, 0.17, 0.43), 0x6b3b22));
  return mergeGeometries(parts);
}

export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function labelSprite(text, bg, fg, scale = 0.42) {
  const tex = canvasTex(128, 128, (g) => {
    g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
    g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
    g.fillStyle = fg; g.font = 'bold 66px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 70);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.setScalar(scale);
  s.renderOrder = 10;
  return s;
}

// Hạt: một Points duy nhất cho mọi hiệu ứng (lấp lánh khi lên đò, bọt nước, pháo giấy, đom đóm).
// Bờ bên kia: dãy mái nhà, cây và dây đèn, vẽ một lần lên canvas (màn chơi và làng dùng chung).
export function farBankTexture() {
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#3d2f5c';
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, 150 - Math.sin(x * 0.012) * 26 - Math.sin(x * 0.05) * 8);
    g.lineTo(w, h); g.fill();
    for (let i = 0; i < 14; i++) {
      const x = 30 + i * 72 + (i % 3) * 9, bw = 52 + (i % 4) * 8, bh = 40 + (i * 37) % 30;
      g.fillStyle = i % 2 ? '#56406f' : '#4a3863';
      g.fillRect(x, 170 - bh, bw, bh + 90);
      g.fillStyle = '#7c3f4b';
      g.beginPath(); g.moveTo(x - 10, 172 - bh); g.lineTo(x + bw / 2, 140 - bh); g.lineTo(x + bw + 10, 172 - bh); g.fill();
      g.fillStyle = 'rgba(255,205,120,.9)';
      for (let k = 0; k < 2; k++) g.fillRect(x + 10 + k * 22, 186 - bh, 10, 13);
    }
    g.strokeStyle = 'rgba(255,230,180,.55)'; g.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      g.beginPath();
      for (let x = 0; x <= w; x += 6) g.lineTo(x, 60 + s * 30 + Math.abs(Math.sin((x + s * 90) / 170 * Math.PI)) * 28);
      g.stroke();
    }
    const cols = ['#ff6a5a', '#ffd35a', '#ff9b4a', '#ff7ab6', '#7bd5ff'];
    for (let s = 0; s < 3; s++) for (let x = 20; x < w; x += 34) {
      const y = 62 + s * 30 + Math.abs(Math.sin((x + s * 90) / 170 * Math.PI)) * 28;
      g.fillStyle = cols[(x / 34 + s) % cols.length | 0];
      g.beginPath(); g.ellipse(x, y + 7, 6, 8, 0, 0, Math.PI * 2); g.fill();
    }
  });
}

const _emitC = new THREE.Color();
export class Particles {
  constructor(scene, max = 900) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.age = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 300 } },
      vertexShader: `attribute float size; attribute float alpha; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d);
        float a = smoothstep(0.5, 0.0, r); a = a * a; gl_FragColor = vec4(vC * (0.6 + a), a * vA); }`,
      vertexColors: true,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.alive = 0;
  }
  emit(x, y, z, n, o) {
    const c = _emitC.set(o.color ?? 0xffffff);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % this.max;
      this.pos[i * 3] = x + (Math.random() - 0.5) * (o.spread ?? 0.2);
      this.pos[i * 3 + 1] = y + (Math.random() - 0.5) * (o.spreadY ?? 0.1);
      this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * (o.spread ?? 0.2);
      const a = Math.random() * Math.PI * 2, sp = (o.speed ?? 1.5) * (0.4 + Math.random() * 0.6);
      this.vel[i * 3] = Math.cos(a) * sp * (o.flat ?? 1);
      this.vel[i * 3 + 1] = (o.up ?? 1.5) * (0.5 + Math.random() * 0.7);
      this.vel[i * 3 + 2] = Math.sin(a) * sp * (o.flat ?? 1);
      const tint = o.tint ? (Math.random() * 0.3 + 0.85) : 1;
      this.col[i * 3] = c.r * tint; this.col[i * 3 + 1] = c.g * tint; this.col[i * 3 + 2] = c.b * tint;
      this.size[i] = (o.size ?? 0.18) * (0.6 + Math.random() * 0.8);
      this.life[i] = (o.life ?? 0.7) * (0.7 + Math.random() * 0.6);
      this.age[i] = 0;
      this.grav[i] = o.grav ?? 4;
      this.alpha[i] = 1;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.age[i] >= this.life[i]) { if (this.alpha[i] !== 0) { this.alpha[i] = 0; } continue; }
      this.age[i] += dt;
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const k = this.age[i] / this.life[i];
      this.alpha[i] = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true;
    g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true;
  }
}

export class Board {
  constructor(canvas, hooks) {
    this.hooks = hooks;   // { cue(name, data) } — âm thanh, rung, UI nghe theo mốc hình
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
    this.clock = 0;
    this.cues = [];
    this.actors = new Map();
    this.boatObjs = [];
    this.geoCache = new Map();
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.static = new THREE.Group();
    this.scene.add(this.static);
    this.lights();
    this.sky();
    this.water();
    this.fx = new Particles(this.scene);
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.fireflyT = 0;
  }

  lights() {
    this.scene.add(new THREE.HemisphereLight(0xffe2c4, 0x4a3b6b, 1.55));
    const sun = new THREE.DirectionalLight(0xffc48a, 1.7);
    sun.position.set(-4, 9, 6);
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x8fb6ff, 0.55);
    rim.position.set(5, 4, -8);
    this.scene.add(rim);
  }

  sky() {
    this.scene.background = canvasTex(8, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#2b2a5c'); gr.addColorStop(0.45, '#7b4f8c'); gr.addColorStop(0.75, '#f08a6a'); gr.addColorStop(1, '#ffc98a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    this.scene.fog = new THREE.Fog(0x6a4a7e, 22, 48);
    const tex = farBankTexture();
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: true }));
    bank.position.set(0, 3.2, -13.5);
    this.scene.add(bank);
  }

  water() {
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      fog: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float t; varying vec3 vW;
        float h(vec2 p){ return sin(p.x*1.7 + t*0.9) * sin(p.y*2.3 - t*0.7) + sin(p.x*0.6 - p.y*1.1 + t*0.5)*0.6; }
        void main(){
          float d = clamp((-vW.z - 2.0) / 11.0, 0.0, 1.0);
          vec3 near = vec3(0.16, 0.42, 0.5), far = vec3(0.55, 0.36, 0.55), glow = vec3(1.0, 0.72, 0.45);
          vec3 c = mix(near, far, d);
          float r = h(vW.xz * 1.3);
          float lines = smoothstep(0.93, 1.0, sin(vW.x * 1.3 + r * 0.9 + t * 0.5) * 0.5 + 0.5) * smoothstep(0.55, 1.0, sin(vW.z * 4.0 + r * 0.6) * 0.5 + 0.5);
          c += lines * mix(vec3(0.35,0.6,0.65), glow, d) * 0.22;
          c *= 0.92 + 0.08 * r;
          c += glow * pow(d, 2.5) * 0.35;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(60, 20, 1, 1).rotateX(-Math.PI / 2), m);
    w.position.set(0, -0.18, -12.2);
    this.scene.add(w);
    this.waterMat = m;
  }

  geo(kind, color) {
    const k = kind + color;
    if (!this.geoCache.has(k)) {
      this.geoCache.set(k, kind === 'person' ? personGeo(PALETTE[color], false) : kind === 'hidden' ? personGeo(0, true)
        : kind === 'boat' ? boatGeo(PALETTE[color]) : kind === 'pot' ? potGeo() : houseGeo());
    }
    return this.geoCache.get(k);
  }

  cellPos(x, y) { return new THREE.Vector3((x - (this.w - 1) / 2) * CELL, 0, y * CELL); }
  benchPos(i) { return new THREE.Vector3((i - (this.benchCap - 1) / 2) * 0.86, 0.12, BENCH_Z); }
  boatSlot(k) { return new THREE.Vector3(k === 0 ? 0 : 1.2 + k * 2.4, 0, PIER_Z); }

  // Dựng lại cảnh cho một màn mới từ trạng thái sim vừa load.
  // Giải phóng geometry/material/texture riêng của một màn; geometry trong geoCache và this.mat dùng chung nên giữ lại.
  drop(o) {
    if (!o) return;
    o.parent && o.parent.remove(o);
    const shared = new Set(this.geoCache.values());
    o.traverse(n => {
      if (n.geometry && !n.isSprite && !shared.has(n.geometry)) n.geometry.dispose();
      for (const m of [].concat(n.material || [])) {
        if (m === this.mat) continue;
        if (m.map) m.map.dispose();
        m.dispose();
      }
    });
  }

  build(s) {
    for (const a of this.actors.values()) this.drop(a.mesh), this.drop(a.tag);
    if (this.ropes) for (const r of new Set(this.ropes.values())) this.drop(r);
    for (const b of this.boatObjs) b && this.scene.remove(b.mesh);
    for (const c of [...this.static.children]) this.drop(c);
    this.actors.clear();
    this.boatObjs = [];
    this.cues = [];
    this.clock = 0;
    this.w = s.w; this.h = s.h; this.benchCap = s.benchCap;
    this.laneFree = 0;
    this.buildGround(s);
    for (const o of s.cells) if (o) this.addActor(o);
    // Dây buộc đôi bạn: một sợi thừng vàng giữa hai người, gỡ khi họ rời ô.
    this.ropes = new Map();
    for (const o of s.cells) {
      if (!o || !o.rope || o.id > o.rope) continue;
      const b = s.cells.find(c => c && c.id === o.rope);
      const pa = this.cellPos(o.x, o.y), pb = this.cellPos(b.x, b.y);
      const len = pa.distanceTo(pb);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe0b04a }));
      r.position.copy(pa).add(pb).multiplyScalar(0.5).setY(0.36);
      r.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x);
      this.scene.add(r);
      this.ropes.set(o.id, r); this.ropes.set(b.id, r);
    }
    s.boats.forEach((b, i) => {
      const mesh = new THREE.Mesh(this.geo('boat', b.color), this.mat);
      const k = i - s.bi;
      mesh.position.copy(this.boatSlot(Math.min(k, 3)));
      mesh.visible = k <= 2;
      this.scene.add(mesh);
      this.boatObjs.push({ mesh, color: b.color, ready: 0, lastSeat: 0, seated: 0, tw: null, gone: false });
    });
    this.lanterns = s.cells.filter(o => o && o.kind === 'p').length;
    this.fit();
  }

  buildGround(s) {
    const W = Math.max(s.w, 6.2), D = s.h;
    const plazaTex = canvasTex(64 * s.w, 64 * s.h, (g, w, h) => {
      g.fillStyle = '#c9b089'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
        const v = ((x * 7 + y * 13) % 5) * 4;
        g.fillStyle = `rgb(${214 - v},${196 - v},${160 - v})`;
        const r = 10;
        const px = x * 64 + 3, py = y * 64 + 3, sz = 58;
        g.beginPath(); g.moveTo(px + r, py); g.arcTo(px + sz, py, px + sz, py + sz, r); g.arcTo(px + sz, py + sz, px, py + sz, r);
        g.arcTo(px, py + sz, px, py, r); g.arcTo(px, py, px + sz, py, r); g.fill();
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(px + 6, py + 5, sz - 12, 6);
      }
    });
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(s.w * CELL, s.h * CELL).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: plazaTex }));
    plaza.position.set(0, 0, (s.h - 1) / 2 * CELL);
    this.static.add(plaza);
    const border = new THREE.Mesh(new THREE.BoxGeometry(s.w * CELL + 0.5, 0.2, s.h * CELL + 0.5),
      new THREE.MeshLambertMaterial({ color: 0x8e6b55 }));
    border.position.set(0, -0.11, (s.h - 1) / 2 * CELL + 0.12);
    this.static.add(border);
    const sqTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#9c8a74'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const v = ((x * 5 + y * 3) % 4) * 6;
        g.fillStyle = `rgb(${168 - v},${150 - v},${124 - v})`;
        g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 32 + 1, 30, 30);
      }
    });
    sqTex.wrapS = sqTex.wrapT = THREE.RepeatWrapping;
    sqTex.repeat.set(10, 8);
    const square = new THREE.Mesh(new THREE.PlaneGeometry(40, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: sqTex }));
    square.position.set(0, -0.21, 15);
    this.static.add(square);
    const potM = new THREE.Mesh(this.geo('pot', ''), this.mat);
    for (const sx of [-1, 1]) for (let k = 0; k < Math.ceil(s.h / 2) + 1; k++) {
      const p = potM.clone();
      p.position.set(sx * (s.w / 2 + 0.75), -0.2, k * 2 + 0.3);
      p.scale.setScalar(0.85);
      this.static.add(p);
    }
    const deckTex = canvasTex(512, 128, (g, w, h) => {
      for (let i = 0; i < 16; i++) {
        const v = (i * 37) % 3 * 10;
        g.fillStyle = `rgb(${150 + v},${102 + v},${64 + v})`;
        g.fillRect(i * 32, 0, 30, h);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(i * 32 + 30, 0, 2, h);
        g.fillStyle = 'rgba(60,35,20,.5)'; g.fillRect(i * 32 + 13, 20 + (i % 3) * 30, 4, 4);
      }
    });
    deckTex.wrapS = THREE.RepeatWrapping;
    deckTex.repeat.set(W * 2 / 6, 1);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 6, 0.16, 2.0), [
      new THREE.MeshLambertMaterial({ color: 0x6e4a2e }), new THREE.MeshLambertMaterial({ color: 0x6e4a2e }),
      new THREE.MeshLambertMaterial({ map: deckTex }), new THREE.MeshLambertMaterial({ color: 0x6e4a2e }),
      new THREE.MeshLambertMaterial({ color: 0x6e4a2e }), new THREE.MeshLambertMaterial({ color: 0x6e4a2e }),
    ]);
    deck.position.set(0, -0.06, -1.55);
    this.static.add(deck);
    const postGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.7, 8);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x5b3a22 });
    for (let x = -W; x <= W; x += 1.6) {
      const p = new THREE.Mesh(postGeo, postMat);
      p.position.set(x, -0.15, -2.55);
      this.static.add(p);
    }
    for (let i = 0; i < this.benchCap; i++) this.addBenchSeat(i);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.9), new THREE.MeshLambertMaterial({ color: 0x9a6a40 }));
    pier.position.set(0, -0.02, -2.6);
    this.static.add(pier);
  }

  addBenchSeat(i) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.1, 16), new THREE.MeshLambertMaterial({ color: 0xe8d3a8 }));
    m.position.copy(this.benchPos(i)); m.position.y = 0.04;
    m.userData.bench = i;
    this.static.add(m);
  }

  addActor(o) {
    let mesh, tag = null;
    if (o.kind === 'p') {
      mesh = new THREE.Mesh(this.geo(o.hidden ? 'hidden' : 'person', o.color), this.mat);
      if (o.hidden) tag = labelSprite('?', '#4d4a63', '#fff');
      else if (o.ice) tag = labelSprite(String(o.ice), '#7fd3ff', '#08324a');
      else if (o.sleep) tag = labelSprite('z', '#3b3f7a', '#fff', 0.34);
      if (o.ice) {
        const ice = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.95, 0.72), new THREE.MeshLambertMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55 }));
        ice.position.y = 0.47;
        mesh.add(ice);
        mesh.userData.ice = ice;
      }
      if (o.star) {
        const st = labelSprite('★', '#ffcc33', '#fff', 0.26);
        st.position.set(0.38, 0.9, 0.08);
        mesh.add(st);
      }
    } else if (o.kind === 'wall') {
      mesh = new THREE.Mesh(this.geo('pot', ''), this.mat);
      mesh.rotation.y = (o.x * 1.7 + o.y) % 3;
    } else if (o.kind === 'tunnel') {
      mesh = new THREE.Mesh(this.geo('house', ''), this.mat);
      mesh.rotation.y = { d: 0, u: Math.PI, l: -Math.PI / 2, r: Math.PI / 2 }[o.dir];
      tag = labelSprite(String(o.queue.length), '#c2502f', '#fff', 0.38);
    } else if (o.kind === 'gate') {
      mesh = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.12), new THREE.MeshLambertMaterial({ color: PALETTE[o.color] }));
      bar.position.y = 0.3;
      mesh.add(bar);
      for (const dx of [-0.42, 0, 0.42]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), new THREE.MeshLambertMaterial({ color: 0xd9b26b }));
        p.position.set(dx, 0.37, 0);
        mesh.add(p);
      }
      tag = labelSprite('🔒', '#ffffff', '#000', 0.36);
    }
    const pos = this.cellPos(o.x, o.y);
    mesh.position.copy(pos);
    if (o.kind === 'p') mesh.rotation.y = Math.PI;
    this.scene.add(mesh);
    if (tag) { tag.position.copy(pos).add(new THREE.Vector3(0, 1.05, 0)); this.scene.add(tag); }
    const a = { id: o.id, o: { ...o }, mesh, tag, t: 0, path: null, seat: null, phase: Math.random() * 6, scale: 1, pop: 0, shake: 0 };
    this.actors.set(o.id, a);
    return a;
  }

  // Ống kính dọc: chọn khoảng cách sao cho từ đò tới hàng khách cuối vừa khung, chừa trên cho HUD, dưới cho thanh trợ giúp.
  fit() {
    const W = innerWidth, H = innerHeight;
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
    const halfW = Math.max(this.w * CELL / 2 + 0.3, this.benchCap * 0.43 + 0.3, 2.6);
    const top = PIER_Z - 0.7, bot = this.h - 0.35;
    const pts = [[-halfW, top], [halfW, top], [-halfW, bot], [halfW, bot]];
    const v = new THREE.Vector3();
    const TOP = 0.66, BOT = -0.66;   // khung chừa HUD trên và thanh trợ giúp dưới (NDC)
    let cz = (top + bot) / 2, d = 20;
    for (let pass = 0; pass < 4; pass++) {
      let lo = 3, hi = 80;
      for (let it = 0; it < 28; it++) {
        d = (lo + hi) / 2;
        this.placeCam(cz, d);
        const ok = pts.every(([x, z]) => { v.set(x, 0, z).project(this.camera); return Math.abs(v.x) < 0.98 && v.y < TOP && v.y > BOT; });
        if (ok) hi = d; else lo = d;
      }
      d = hi;
      this.placeCam(cz, d);
      const yt = v.set(0, 0, top).project(this.camera).y, yb = v.set(0, 0, bot).project(this.camera).y;
      const mid = (yt + yb) / 2 - (TOP + BOT) / 2;
      cz -= mid * (bot - top) * 0.5;
    }
    this.placeCam(cz, d);
    this.fx.points.material.uniforms.scale.value = H * 0.9;
  }

  placeCam(cz, d) {
    const tilt = 1.02;
    this.camera.position.set(0, Math.sin(tilt) * d, cz + Math.cos(tilt) * d);
    this.camera.lookAt(0, 0, cz);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  // Chạm: lấy điểm trên mặt bến, chọn khách gần nhất trong 0.75 ô để ngón cái to vẫn trúng.
  pick(clientX, clientY) {
    const ndc = new THREE.Vector2(clientX / innerWidth * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35), hit);
    if (!hit) return null;
    const gx = hit.x / CELL + (this.w - 1) / 2, gy = hit.z / CELL;
    const x = Math.round(gx), y = Math.round(gy);
    if (Math.abs(gx - x) > 0.75 || Math.abs(gy - y) > 0.75 || x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return { x, y };
  }

  screenOf(v3) {
    const v = v3.clone().project(this.camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  }

  at(t, fn) { this.cues.push({ t, fn }); }

  // Đặt các sự kiện của một hành động lên dòng thời gian. Mỗi khách và mỗi đò giữ mốc rảnh riêng.
  play(events, s) {
    const now = this.clock;
    const boatDeparting = new Set();
    for (const e of events) {
      const a = this.actors.get(e.id);
      switch (e.t) {
        case 'exit': {
          a.t = Math.max(a.t, now);
          const pts = e.path.map(([x, y]) => this.cellPos(x, y));
          const top = pts[pts.length - 1].clone(); top.z = -0.62;
          pts.push(top);
          this.walk(a, pts, a.t);
          const rope = this.ropes.get(e.id);
          this.at(a.t, () => { this.hooks.cue('exit', e); if (rope) this.scene.remove(rope); });
          a.t += this.pathLen(pts) / WALK;
          if (a.tag) { this.drop(a.tag); a.tag = null; }
          break;
        }
        case 'lift': {
          a.t = Math.max(a.t, now);
          const p = a.mesh.position.clone();
          const top = new THREE.Vector3(p.x * 0.5, 1.6, -0.6);
          const ropeL = this.ropes.get(e.id);
          this.at(a.t, () => { if (ropeL) this.scene.remove(ropeL); this.hooks.cue('lift', e); this.fx.emit(p.x, 0.5, p.z, 14, { color: 0xfff2a8, up: 2, size: 0.16 }); });
          this.arc(a, top, a.t, 0.35);
          a.t += 0.35;
          if (a.tag) { this.drop(a.tag); a.tag = null; }
          this.drop(a.mesh.userData.ice);
          break;
        }
        case 'bench': {
          const dst = this.benchPos(e.slot);
          const src = a.lastPos || a.mesh.position.clone();
          this.walk(a, [src, dst], a.t);
          a.t += src.distanceTo(dst) / WALK + 0.05;
          a.bench = e.slot;
          this.at(a.t, () => { this.hooks.cue('bench', e); this.squash(a); });
          break;
        }
        case 'board': {
          const bo = this.boatObjs[e.boat];
          const start = Math.max(a.t, bo.ready, now);
          const seat = this.seatOffset(e.seat);
          if (e.fromBench && a.bench != null) a.bench = null;
          this.hop(a, bo, seat, start);
          const land = start + BOARD_HOP + 0.04;
          a.t = land;
          bo.lastSeat = Math.max(bo.lastSeat, land);
          this.at(land, () => {
            this.hooks.cue('board', e);
            const wp = bo.mesh.position.clone().add(seat);
            this.fx.emit(wp.x, 0.55, wp.z, 10, { color: PALETTE[e.color], up: 1.6, size: 0.2, tint: true });
          });
          break;
        }
        case 'combo':
          this.at(Math.max(this.lastBoardT(events, e) ?? now, now), () => this.hooks.cue('combo', e));
          break;
        case 'charge':
          this.at(this.lastBoardT(events, e) ?? now, () => this.hooks.cue('charge', e));
          break;
        case 'depart': {
          const bo = this.boatObjs[e.boat];
          const t = Math.max(bo.lastSeat + 0.12, this.laneFree, now);
          boatDeparting.add(e.boat);
          this.at(t, () => {
            this.hooks.cue('depart', e);
            bo.tw = { t0: this.clock, dur: 1.1, from: bo.mesh.position.clone(), to: new THREE.Vector3(-13, 0, PIER_Z - 0.4), e: ease.inOut, wake: true };
            const p = bo.mesh.position;
            for (let k = 0; k < 3; k++) this.fx.emit(p.x - 0.6 + k * 0.5, 0.9, p.z, 1, { color: PALETTE[e.color], up: 0.9, speed: 0.12, size: 0.34, life: 2.6, grav: -0.05, spread: 0.1 });
            this.fx.emit(p.x, 0.5, p.z, 16, { color: 0xfff0b0, up: 1.4, speed: 1.2, size: 0.14, life: 0.8 });
          });
          this.laneFree = t + 0.32;
          bo.gone = t;
          break;
        }
        case 'arrive': {
          const t = Math.max(this.laneFree, now);
          const dur = 0.55;
          const bo = this.boatObjs[e.boat];
          bo.ready = t + dur;
          this.at(t, () => {
            this.hooks.cue('arrive', e);
            for (let k = 0; k < 4; k++) {
              const b2 = this.boatObjs[e.boat + k];
              if (!b2) break;
              b2.mesh.visible = k <= 2;
              b2.tw = { t0: this.clock, dur, from: b2.mesh.position.clone(), to: this.boatSlot(k), e: ease.back };
            }
          });
          this.laneFree = t + dur;
          break;
        }
        case 'reveal':
          this.at(now + 0.12, () => { this.swapGeo(a, 'person'); this.hooks.cue('reveal', e); this.pop(a); });
          break;
        case 'thaw':
          this.at(this.laneFree - 0.1, () => {
            this.hooks.cue('thaw', e);
            if (a.tag) { this.drop(a.tag); a.tag = null; }
            if (e.left > 0) { a.tag = labelSprite(String(e.left), '#7fd3ff', '#08324a'); a.tag.position.copy(a.mesh.position).add(new THREE.Vector3(0, 1.05, 0)); this.scene.add(a.tag); }
            else if (a.mesh.userData.ice) { this.drop(a.mesh.userData.ice); a.mesh.userData.ice = null; const p = a.mesh.position; this.fx.emit(p.x, 0.5, p.z, 18, { color: 0xcff3ff, up: 2.2, size: 0.17 }); }
            this.pop(a);
          });
          break;
        case 'wake':
          this.at(now + 0.15, () => { if (a.tag) { this.drop(a.tag); a.tag = null; } this.hooks.cue('wake', e); this.pop(a); });
          break;
        case 'spawn': {
          const from = this.actors.get(e.from);
          const o = { kind: 'p', id: e.id, color: e.color, x: e.x, y: e.y, hidden: false, ice: 0, sleep: false, star: false };
          const t = now + 0.2;
          const na = this.addActor(o);
          na.mesh.visible = false;
          this.at(t, () => {
            na.mesh.visible = true;
            na.mesh.position.copy(from.mesh.position);
            this.walk(na, [from.mesh.position.clone(), this.cellPos(e.x, e.y)], this.clock);
            if (from.tag) { this.scene.remove(from.tag); from.tag = null; }
            if (e.left > 0) { from.tag = labelSprite(String(e.left), '#c2502f', '#fff', 0.38); from.tag.position.copy(from.mesh.position).add(new THREE.Vector3(0, 1.05, 0)); this.scene.add(from.tag); }
            this.hooks.cue('spawn', e);
          });
          break;
        }
        case 'gate':
          this.at(this.laneFree, () => {
            this.hooks.cue('gate', e);
            const p = a.mesh.position;
            this.fx.emit(p.x, 0.4, p.z, 24, { color: PALETTE[a.o.color], up: 2.4, size: 0.2 });
            this.scene.remove(a.mesh); if (a.tag) this.scene.remove(a.tag);
          });
          break;
        case 'shuffle':
          for (const [id, color] of e.ids) {
            const sa = this.actors.get(id);
            sa.o.color = color;
            this.at(now + Math.random() * 0.3, () => { this.swapGeo(sa, 'person'); this.pop(sa); });
          }
          this.at(now, () => this.hooks.cue('shuffle', e));
          break;
        case 'addBench':
          this.benchCap = e.cap;
          this.addBenchSeat(e.cap - 1);
          for (let i = 0; i < e.cap - 1; i++) this.static.children.filter(c => c.userData.bench === i).forEach(c => c.position.copy(this.benchPos(i)).setY(0.04));
          this.static.children.filter(c => c.userData.bench === e.cap - 1).forEach(c => c.position.copy(this.benchPos(e.cap - 1)).setY(0.04));
          this.at(now, () => this.hooks.cue('addBench', e));
          break;
        case 'blocked':
          if (a) { a.shake = 0.35; }
          this.hooks.cue('blocked', e);
          break;
        case 'win': {
          const t = Math.max(this.laneFree + 0.6, now);
          this.at(t, () => this.hooks.cue('win', e));
          break;
        }
        case 'lose': {
          const last = Math.max(...[...this.actors.values()].map(x => x.t), now);
          this.at(last + 0.25, () => this.hooks.cue('lose', e));
          break;
        }
      }
    }
    // Ghế chờ dồn lại khi có người rời ghế: mỗi người đi về ghế theo thứ tự mới, sau khi đã tới ghế cũ.
    s.bench.forEach((o, i) => {
      const a = this.actors.get(o.id);
      if (a.bench != null && a.bench !== i) {
        const t0 = Math.max(a.t, now);
        const from = this.benchPos(a.bench);
        a.bench = i;
        this.walk(a, [from, this.benchPos(i)], t0);
        a.t = t0 + from.distanceTo(this.benchPos(i)) / WALK;
      }
    });
    this.cues.sort((x, y) => x.t - y.t);
  }

  lastBoardT(events, e) {
    const i = events.indexOf(e);
    for (let k = i - 1; k >= 0; k--) if (events[k].t === 'board') return this.actors.get(events[k].id).t;
    return null;
  }

  seatOffset(i) { return new THREE.Vector3(-0.62 + i * 0.5, 0.06, 0); }

  pathLen(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += pts[i].distanceTo(pts[i - 1]); return d; }

  // Mỗi khách có hàng đợi chuyển động theo mốc t0; chuyển động sau chỉ bắt đầu khi tới mốc của nó.
  queue(a, tw) { (a.tws || (a.tws = [])).push(tw); a.tws.sort((x, y) => x.t0 - y.t0); }

  walk(a, pts, t0) {
    this.queue(a, { kind: 'walk', pts, t0, dur: Math.max(0.08, this.pathLen(pts) / WALK) });
    a.lastPos = pts[pts.length - 1].clone();
  }

  arc(a, to, t0, dur) { this.queue(a, { kind: 'arc', from: null, to, t0, dur }); a.lastPos = to.clone(); }

  hop(a, bo, seat, t0) {
    this.queue(a, { kind: 'hop', bo, seat, t0, dur: BOARD_HOP, from: null });
    a.lastPos = null;
  }

  swapGeo(a, kind) { a.mesh.geometry = this.geo(kind, a.o.color); }
  pop(a) { a.pop = 0.3; }
  squash(a) { a.pop = 0.22; }

  update(dt) {
    this.clock += dt;
    this.waterMat.uniforms.t.value = this.clock;
    while (this.cues.length && this.cues[0].t <= this.clock) this.cues.shift().fn();
    const c = this.clock;
    for (const a of this.actors.values()) {
      if (a.o.kind !== 'p') continue;
      const m = a.mesh;
      while (a.tws && a.tws.length > 1 && a.tws[1].t0 <= c) a.tws.shift();
      const tw = a.tws && a.tws[0];
      let moving = false;
      if (tw && c >= tw.t0) {
        const k = Math.min(1, (c - tw.t0) / tw.dur);
        if (tw.kind === 'walk') {
          const L = this.pathLen(tw.pts) * k;
          let acc = 0;
          for (let i = 1; i < tw.pts.length; i++) {
            const seg = tw.pts[i].distanceTo(tw.pts[i - 1]);
            if (acc + seg >= L || i === tw.pts.length - 1) {
              const f = seg ? Math.min(1, (L - acc) / seg) : 1;
              m.position.lerpVectors(tw.pts[i - 1], tw.pts[i], f);
              const dx = tw.pts[i].x - tw.pts[i - 1].x, dz = tw.pts[i].z - tw.pts[i - 1].z;
              if (dx || dz) m.rotation.y = Math.atan2(dx, dz);
              break;
            }
            acc += seg;
          }
          m.position.y = (tw.pts[0].y || 0) + Math.abs(Math.sin(k * this.pathLen(tw.pts) * 3.2)) * 0.09;
          moving = k < 1;
        } else if (tw.kind === 'arc') {
          if (!tw.from) tw.from = m.position.clone();
          m.position.lerpVectors(tw.from, tw.to, ease.out(k));
          m.position.y += Math.sin(k * Math.PI) * 0.6;
          moving = k < 1;
        } else if (tw.kind === 'hop') {
          if (!tw.from) tw.from = m.position.clone();
          const dst = tw.bo.mesh.position.clone().add(tw.seat);
          m.position.lerpVectors(tw.from, dst, ease.inOut(k));
          m.position.y += Math.sin(k * Math.PI) * 0.55;
          m.rotation.y = Math.PI;
          if (k >= 1) { a.seatOn = tw.bo; a.seatOff = tw.seat.clone(); a.pop = 0.25; }
          moving = k < 1;
        }
        if (k >= 1) a.tws.shift();
      }
      if (a.seatOn) {
        m.position.copy(a.seatOn.mesh.position).add(a.seatOff);
        m.visible = a.seatOn.mesh.visible;
      }
      const breathe = moving ? 1 : 1 + Math.sin(c * 2.2 + a.phase) * 0.025;
      let sx = 1, sy = breathe;
      if (a.pop > 0) { a.pop -= dt; const k = a.pop / 0.3; sy *= 1 - Math.sin(k * Math.PI) * 0.18; sx = 1 + Math.sin(k * Math.PI) * 0.12; }
      m.scale.set(sx, sy, sx);
      if (a.shake > 0) { a.shake -= dt; m.rotation.z = Math.sin(a.shake * 60) * 0.12 * (a.shake / 0.35); } else m.rotation.z = 0;
    }
    for (const b of this.boatObjs) {
      if (b.tw) {
        const k = Math.min(1, (c - b.tw.t0) / b.tw.dur);
        b.mesh.position.lerpVectors(b.tw.from, b.tw.to, b.tw.e(k));
        if (b.tw.wake && Math.random() < 0.7) this.fx.emit(b.mesh.position.x + 1.0, 0.0, b.mesh.position.z, 2, { color: 0xd8f6ff, up: 0.6, speed: 0.4, size: 0.22, life: 0.8, grav: 1 });
        if (k >= 1) { if (b.tw.wake) b.mesh.visible = false; b.tw = null; }
      }
      b.mesh.position.y = Math.sin(c * 1.6 + b.mesh.position.x) * 0.035 - 0.02;
      b.mesh.rotation.z = Math.sin(c * 1.3 + b.mesh.position.x * 0.7) * 0.025;
    }
    this.fireflyT -= dt;
    if (this.fireflyT < 0) {
      this.fireflyT = 0.35;
      this.fx.emit((Math.random() - 0.5) * 9, 0.6 + Math.random() * 1.6, -2 - Math.random() * 6, 1, { color: 0xfff1a0, up: 0.15, speed: 0.15, size: 0.12, life: 3.2, grav: -0.02 });
    }
    this.fx.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  burst(kind) {
    if (kind === 'win') {
      for (let i = 0; i < 26; i++) {
        const col = Object.values(PALETTE)[i % 8];
        this.at(this.clock + i * 0.07, () => this.fx.emit((Math.random() - 0.5) * 7, 0.4, -1 - Math.random() * 4, 1, { color: col, up: 1.1, speed: 0.15, size: 0.4, life: 3.4, grav: -0.08, spread: 0.3 }));
      }
      for (let i = 0; i < 6; i++) {
        const x = (Math.random() - 0.5) * 6, z = -1 - Math.random() * 3;
        const col = Object.values(PALETTE)[i % 8];
        this.at(this.clock + i * 0.12, () => this.fx.emit(x, 2.2, z, 40, { color: col, up: 2.5, speed: 2.4, size: 0.2, life: 1.3, grav: 2.2, tint: true }));
      }
    }
  }
}
