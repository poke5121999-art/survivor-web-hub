// Làng 3D ở màn hình chính: mỗi khu một sa bàn ven sông lúc chạng vạng, 5 hạng mục hiện dần khi dựng.
// Chưa dựng: bóng mờ (hạng mục kế tiếp sáng hơn, có biển "?"). Vừa dựng: rơi xuống, nhún, toé sáng.
// Mỗi món gộp thành một geometry tô màu đỉnh (phần nhận sáng + phần tự phát sáng + quầng đèn) để giữ ít draw call.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { colorGeo, shade, canvasTex, boatGeo, farBankTexture, Particles, PALETTE } from './view3d.js';

const TAU = Math.PI * 2;
const C = {
  grass: 0x93c466, grassD: 0x6fa651, soil: 0xa8714a, soilD: 0x80553a, sand: 0xe4c48e, shore: 0x8fcfc4,
  wood: 0xa0703f, woodD: 0x6e4728, woodL: 0xc8935a, roof: 0xc4482f, roofD: 0x8f3324, tile: 0xb2563a,
  wall: 0xf3e2c4, stone: 0xcfc4b2, stoneD: 0x9d9284, leaf: 0x4f9e4c, leafL: 0x74bd57, leafD: 0x3b7a43,
  bamboo: 0x9cc254, gold: 0xe8b445, bronze: 0xb4793a, red: 0xd63a30, skin: 0xf5d2b0, hat: 0xf1dfa6, rock: 0x8f8798,
};

// ——— Dụng cụ dựng hình ———
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (rt, rb, h, x = 0, y = 0, z = 0, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
const sph = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ws = 10, hs = 7) => new THREE.SphereGeometry(r, ws, hs).scale(sx, sy, sz).translate(x, y, z);
const cone = (r, h, x = 0, y = 0, z = 0, seg = 10) => new THREE.ConeGeometry(r, h, seg).translate(x, y, z);
const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
const rand = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(1234567);

// Gom các mảnh: lit (Lambert, nhận sáng), glow (tự sáng, không tone map), halo (quầng đèn cộng màu).
class Kit {
  constructor() { this.lit = []; this.glow = []; this.halo = []; }
  L(g, hex) { this.lit.push(colorGeo(g, hex)); return this; }
  G(g, hex) { this.glow.push(colorGeo(g, hex)); return this; }
  H(x, y, z, hex, size = 1) { this.halo.push([x, y, z, hex, size]); return this; }
  // Dựng một cụm trong toạ độ riêng rồi xoay/thu phóng/đặt vào kit này.
  put(fn, x, y, z, ry = 0, s = 1) {
    const k = new Kit();
    fn(k);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    for (const g of k.lit) this.lit.push(g.applyMatrix4(m));
    for (const g of k.glow) this.glow.push(g.applyMatrix4(m));
    const v = new THREE.Vector3();
    for (const h of k.halo) { v.set(h[0], h[1], h[2]).applyMatrix4(m); this.halo.push([v.x, v.y, v.z, h[3], h[4] * s]); }
    return this;
  }
}

// Mái cong kiểu đình: chóp nón biến thành mặt đa giác, giữa võng xuống, góc vểnh lên, có sống mái dài.
function roofGeo(w, d, h, { n = 4, curl = 0.28, ridge = 0, sag = 0.2 } = {}) {
  const radial = n * 4;
  const g = new THREE.ConeGeometry(1, 1, radial, 5, true);
  const p = g.attributes.position;
  const off = n === 4 ? Math.PI / 4 : 0;
  const seg = TAU / n, inR = Math.cos(Math.PI / n);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const r = 0.5 - y;                      // 0 ở chóp, 1 ở chân
    const th = (i % (radial + 1)) / radial * TAU;
    const a = Math.atan2(Math.cos(th), Math.sin(th));
    let la = ((a - off) % seg + seg) % seg - seg / 2;
    const R = inR / Math.cos(la);          // bán kính tới cạnh đa giác
    const corner = (R - inR) / (1 - inR);  // 0 giữa cạnh, 1 ở góc
    const ux = Math.cos(a) * R / inR, uz = Math.sin(a) * R / inR;
    const cc = Math.max(-1, Math.min(1, Math.cos(a) * 3));
    const X = ridge * cc + ux * r * (w / 2 - ridge);
    const Z = uz * r * d / 2;
    const Y = ((1 - r) - sag * Math.sin(Math.PI * r) + curl * corner * corner * r ** 4) * h;
    p.setXYZ(i, X, Y, Z);
  }
  g.computeVertexNormals();
  return g;
}

function blobShape(cx, cz, rx, rz, wob, seed, n = 56) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    const k = 1 + wob * (Math.sin(a * 3 + seed) * 0.6 + Math.sin(a * 5 + seed * 2.3) * 0.4);
    pts.push(new THREE.Vector2(cx + Math.cos(a) * rx * k, -(cz + Math.sin(a) * rz * k)));
  }
  return new THREE.Shape(pts);
}

// Một bờ đất kiểu bánh nhiều lớp: viền nước nông, lớp đất, lớp cỏ hơi lùi vào.
function bank(k, cx, cz, rx, rz, seed, top = C.grass) {
  const ext = (sx, sz, depth, y, bev) => new THREE.ExtrudeGeometry(blobShape(cx, cz, rx * sx, rz * sz, 0.05, seed), {
    depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 4,
  }).rotateX(-Math.PI / 2).translate(0, y, 0);
  k.L(ext(1.05, 1.08, 0.02, -0.14, 0.04), C.shore);
  k.L(ext(1, 1, 0.42, -0.36, 0.1), C.soil);
  k.L(ext(0.985, 0.97, 0.06, 0.12, 0.08), top);
}

function rock(k, x, y, z, s = 1, hex = C.rock) {
  k.L(sph(0.3 * s, x, y + 0.08 * s, z, 1.2, 0.7, 1, 8, 6).rotateY(x), hex);
  k.L(sph(0.18 * s, x + 0.26 * s, y + 0.04 * s, z + 0.1 * s, 1.1, 0.7, 1, 8, 6), shade(hex, 0.9));
}

function tuft(k, x, y, z, s = 1, hex = C.grassD) {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + x;
    k.L(cone(0.05 * s, 0.32 * s, 0, 0.14 * s, 0, 4).rotateZ(Math.cos(a) * 0.4).rotateX(Math.sin(a) * 0.4).translate(x + Math.cos(a) * 0.06 * s, y, z + Math.sin(a) * 0.06 * s), hex);
  }
}

function flowers(k, x, y, z, hex) {
  tuft(k, x, y, z, 0.8, C.leaf);
  for (let i = 0; i < 3; i++) k.L(sph(0.05, x + Math.cos(i * 2.1) * 0.09, y + 0.2, z + Math.sin(i * 2.1) * 0.09), hex);
}

// Bóng tiếp đất: đĩa cỏ sẫm dưới chân, thay cho đổ bóng thật.
function shadow(k, x, y, z, r, sz = 1) {
  k.L(new THREE.CircleGeometry(r, 18).scale(1, sz, 1).rotateX(-Math.PI / 2).translate(x, y + 0.012, z), shade(C.grass, 0.74));
}

function bush(k, x, y, z, s = 1, hex = C.leafL) {
  shadow(k, x, y, z, 0.42 * s);
  k.L(sph(0.3 * s, x, y + 0.18 * s, z, 1.2, 0.85, 1), hex);
  k.L(sph(0.22 * s, x - 0.26 * s, y + 0.12 * s, z + 0.08 * s), shade(hex, 0.86));
  k.L(sph(0.2 * s, x + 0.26 * s, y + 0.12 * s, z + 0.05 * s), shade(hex, 1.1));
}

function tree(k, x, y, z, s = 1, hex = C.leaf) {
  shadow(k, x, y, z, 0.6 * s);
  k.L(cyl(0.07 * s, 0.11 * s, 0.9 * s, x, y + 0.45 * s, z, 7), C.woodD);
  k.L(sph(0.5 * s, x, y + 1.15 * s, z, 1, 0.9, 1), hex);
  k.L(sph(0.36 * s, x - 0.32 * s, y + 0.95 * s, z + 0.12 * s), shade(hex, 0.88));
  k.L(sph(0.34 * s, x + 0.3 * s, y + 1.0 * s, z + 0.15 * s), shade(hex, 1.12));
  k.L(sph(0.3 * s, x + 0.05 * s, y + 1.5 * s, z - 0.05 * s), shade(hex, 1.2));
}

function pine(k, x, y, z, s = 1) {
  shadow(k, x, y, z, 0.5 * s);
  k.L(cyl(0.06 * s, 0.09 * s, 0.5 * s, x, y + 0.25 * s, z, 6), C.woodD);
  for (let i = 0; i < 3; i++) k.L(cone((0.55 - i * 0.13) * s, 0.65 * s, x, y + (0.65 + i * 0.36) * s, z, 9), shade(C.leafD, 1 + i * 0.12));
}

function palm(k, x, y, z, s = 1, lean = 0.25, ry = 0) {
  shadow(k, x, y, z, 0.3 * s);
  k.put(q => {
    let px = 0, py = 0;
    for (let i = 0; i < 6; i++) {
      const a = lean * i / 5;
      q.L(new THREE.CylinderGeometry(0.07, 0.085, 0.36, 7).translate(0, 0.18, 0).rotateZ(-a).translate(px, py, 0), i % 2 ? 0x9a7650 : 0x8a6644);
      px += Math.sin(a) * 0.34; py += Math.cos(a) * 0.34;
    }
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU;
      q.L(sph(0.42, 0, 0, 0, 1, 0.08, 0.22, 8, 3).translate(0.4, 0, 0).rotateZ(-0.45).rotateY(a).translate(px, py, 0), i % 2 ? C.leaf : C.leafL);
    }
    for (let i = 0; i < 3; i++) q.L(sph(0.07, px + Math.cos(i * 2) * 0.08, py - 0.08, Math.sin(i * 2) * 0.08), 0x6b5a2a);
  }, x, y, z, ry, s);
}

function house(k, x, y, z, ry = 0, s = 1, wall = C.wall, roof = C.roof) {
  shadow(k, x, y, z + 0.1 * s, 0.95 * s, 0.8);
  k.put(q => {
    q.L(box(1.1, 0.12, 0.9, 0, 0.06, 0), C.stoneD);
    q.L(box(1.0, 0.62, 0.8, 0, 0.43, 0), wall);
    q.L(roofGeo(1.5, 1.2, 0.62, { ridge: 0.3, curl: 0.22 }).translate(0, 0.72, 0), roof);
    q.L(box(0.62, 0.05, 0.05, 0, 1.33, 0), shade(roof, 0.7));
    q.L(box(0.26, 0.4, 0.04, 0, 0.32, 0.41), C.woodD);
    q.G(box(0.18, 0.16, 0.03, -0.32, 0.5, 0.41), 0xffc86a);
    q.G(box(0.18, 0.16, 0.03, 0.32, 0.5, 0.41), 0xffc86a);
  }, x, y, z, ry, s);
}

function stiltHouse(k, x, y, z, s = 1, wall = 0x9fd0e0, roof = C.tile) {
  k.put(q => {
    for (const px of [-0.45, 0.45]) for (const pz of [-0.3, 0.35]) q.L(cyl(0.04, 0.04, 0.7, px, 0.1, pz, 5), C.woodD);
    q.L(box(1.15, 0.08, 0.9, 0, 0.44, 0), C.wood);
    q.L(box(1.0, 0.6, 0.72, 0, 0.78, -0.04), wall);
    q.L(roofGeo(1.45, 1.15, 0.55, { ridge: 0.28, curl: 0.18 }).translate(0, 1.04, -0.04), roof);
    q.L(box(0.24, 0.38, 0.03, -0.2, 0.67, 0.33), C.woodD);
    q.G(box(0.22, 0.18, 0.03, 0.25, 0.82, 0.33), 0xffc86a);
  }, x, y, z, 0, s);
}

function lantern(k, x, y, z, hex, s = 1, string = 0) {
  if (string) k.L(cyl(0.008, 0.008, string, x, y + 0.13 * s + string / 2, z, 4), 0x3b2a1d);
  k.G(sph(0.12 * s, x, y, z, 1, 1.15, 1, 10, 6), hex);
  k.L(cyl(0.05 * s, 0.065 * s, 0.035 * s, x, y + 0.14 * s, z, 8), C.gold);
  k.L(cyl(0.065 * s, 0.05 * s, 0.035 * s, x, y - 0.14 * s, z, 8), C.gold);
  k.L(cyl(0.012 * s, 0.012 * s, 0.1 * s, x, y - 0.2 * s, z, 4), C.red);
  k.H(x, y, z, hex, 0.75 * s);
}

// Dây đèn võng giữa hai điểm.
function lanternString(k, a, b, sag, n, cols, s = 1) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t));
  }
  k.L(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 4), 0x3b2a1d);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    lantern(k, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.2 * s, a[2] + (b[2] - a[2]) * t, cols[i % cols.length], s, 0.06);
  }
}

function figure(k, robe, { sit = false, hat = true } = {}) {
  const h = sit ? 0.7 : 1;
  k.L(lathe([[0, 0], [0.22, 0], [0.23, 0.05], [0.19, 0.28 * h], [0.14, 0.42 * h], [0.08, 0.48 * h], [0, 0.5 * h]]), robe);
  k.L(cyl(0.165, 0.18, 0.04, 0, 0.31 * h, 0, 12), shade(robe, 0.62));
  k.L(sph(0.13, 0, 0.5 * h + 0.09, 0, 1, 1, 1, 12, 9), C.skin);
  k.L(sph(0.02, -0.05, 0.5 * h + 0.1, 0.115, 1, 1, 1, 6, 4), 0x2a1d1d);
  k.L(sph(0.02, 0.05, 0.5 * h + 0.1, 0.115, 1, 1, 1, 6, 4), 0x2a1d1d);
  if (hat) {
    k.L(new THREE.ConeGeometry(0.24, 0.16, 16, 1, true).translate(0, 0.5 * h + 0.25, 0), C.hat);
    k.L(cyl(0.135, 0.16, 0.03, 0, 0.5 * h + 0.2, 0, 14), robe);
  } else k.L(sph(0.135, 0, 0.5 * h + 0.13, -0.02, 1, 0.8, 1, 12, 8), 0x2a1d1d);
}

// Thân ghe hở (không mui), cùng dáng với đò trong màn chơi.
function hullGeo(len = 1, hex = 0x8a5a33, band = PALETTE.c) {
  const shape = new THREE.Shape();
  shape.moveTo(-1.05, 0); shape.quadraticCurveTo(-0.95, -0.28, -0.55, -0.3); shape.lineTo(0.55, -0.3);
  shape.quadraticCurveTo(0.95, -0.28, 1.05, 0); shape.quadraticCurveTo(0.9, 0.3, 0.55, 0.3); shape.lineTo(-0.55, 0.3);
  shape.quadraticCurveTo(-0.9, 0.3, -1.05, 0);
  const parts = [];
  parts.push(colorGeo(new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.14, 0), hex));
  parts.push(colorGeo(new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.17, 0).scale(1.02, 1, 1.08), shade(hex, 0.68)));
  parts.push(colorGeo(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.08, 0).scale(1.035, 1, 1.1), band));
  parts.push(colorGeo(box(1.5, 0.03, 0.46, 0, 0, 0), 0xb88a5a));
  // mắt ghe ở mũi
  parts.push(colorGeo(sph(0.045, 0.82, 0.06, 0.25, 1, 1, 0.3, 8, 6), 0xffffff), colorGeo(sph(0.025, 0.84, 0.06, 0.265, 1, 1, 0.3, 8, 6), 0x1a1a1a));
  parts.push(colorGeo(sph(0.045, 0.82, 0.06, -0.25, 1, 1, 0.3, 8, 6), 0xffffff), colorGeo(sph(0.025, 0.84, 0.06, -0.265, 1, 1, 0.3, 8, 6), 0x1a1a1a));
  return mergeGeometries(parts).scale(len, 1, 1);
}

function lotus(k, x, y, z, s = 1, hex = 0xff8fb8, glow = false) {
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    k.L(sph(0.11, 0, 0, 0, 0.55, 1, 0.3, 6, 4).rotateX(-0.5).translate(0, 0.08, 0.07).rotateY(a).scale(s, s, s).translate(x, y, z), i % 2 ? hex : shade(hex, 1.12));
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + 0.3;
    k.L(sph(0.08, 0, 0, 0, 0.5, 0.9, 0.28, 6, 4).rotateX(-0.25).translate(0, 0.11, 0.035).rotateY(a).scale(s, s, s).translate(x, y, z), 0xffd0e0);
  }
  if (glow) { k.G(cyl(0.035 * s, 0.035 * s, 0.1 * s, x, y + 0.12 * s, z, 8), 0xfff1c0); k.G(sph(0.04 * s, x, y + 0.2 * s, z, 0.7, 1.4, 0.7, 8, 6), 0xffd27a); k.H(x, y + 0.18 * s, z, 0xffc86a, 0.9 * s); }
  else k.L(sph(0.05 * s, x, y + 0.1 * s, z), 0xffe27a);
}

function lilyPad(k, x, y, z, s = 1) {
  k.L(new THREE.CircleGeometry(0.2 * s, 14, 0.4, TAU - 0.4).rotateX(-Math.PI / 2).translate(x, y, z), 0x4f9e4c);
}

// ——— Sa bàn bốn khu ———
// Toạ độ: x sang phải, z về phía người xem, mặt nước y=-0.12, mặt bờ y≈0.2.
const TOP = 0.25;
const HILL = { x: 0, z: -5.4, r: 3.9, h: 2.6 };
function hillY(x, z) {
  const r = Math.hypot(x - HILL.x, z - HILL.z) / HILL.r;
  return r >= 1 ? TOP : TOP + HILL.h * Math.cos(r * Math.PI / 2) ** 1.6;
}

// Cầu Ánh Trăng bắc chéo qua sông để thấy rõ dáng vòm từ phía người xem.
const BR = { at: [0.6, 0, -1.0], ry: 0.6, L: 5.4, H: 1.3 };
const bdY = z => TOP + 0.22 + BR.H * Math.sin(Math.PI * (BR.L / 2 - z) / BR.L);

const AREA_DEFS = [
  { // Bến Đò Đầu Làng
    sky: ['#2b2a5c', '#7b4f8c', '#f08a6a', '#ffc98a'], fog: 0x6a4a7e, top: 2.4,
    water: [[0.16, 0.42, 0.5], [0.55, 0.36, 0.55], [1.0, 0.72, 0.45]],
    base(k, dyn) {
      bank(k, 0, 4.6, 9.5, 3.8, 1.3);
      bank(k, 0, -6.9, 10.5, 4.1, 4.2);
      k.L(new THREE.CircleGeometry(1, 24).scale(0.55, 1.6, 1).rotateX(-Math.PI / 2).translate(1.35, TOP + 0.031, 2.1), C.sand);
      k.L(new THREE.CircleGeometry(1, 24).scale(1.6, 0.5, 1).rotateX(-Math.PI / 2).translate(0.6, TOP + 0.031, 3.2), C.sand);
      house(k, -2.6, TOP, -4.3, 0.15, 1.05);
      house(k, 0.5, TOP, -5.2, -0.1, 0.9, 0xf0d6b0, C.tile);
      house(k, 3.1, TOP, -4.6, -0.3, 1.0, 0xe9dcc0, C.roofD);
      tree(k, -4.6, TOP, -4.2, 1.2); tree(k, 4.8, TOP, -3.6, 1.0, C.leafL); tree(k, -0.9, TOP, -6.4, 1.3, C.leafD); tree(k, 2.1, TOP, -6.6, 1.1);
      palm(k, 3.9, TOP, 2.6, 1.15, 0.35, 2.6);
      palm(k, -4.4, TOP, 2.9, 1.0, 0.3, 0.3);
      for (const [x, z] of [[-1.2, -0.5], [1.3, 0.05], [1.75, -0.85], [0.9, -1.2]]) k.L(cyl(0.06, 0.07, 0.6, x, -0.05, z, 6), C.woodD);
      rock(k, -3.3, TOP, 1.2, 1.1); rock(k, 2.6, TOP, 1.3, 0.8); rock(k, -1.6, TOP, -3.0, 0.9); rock(k, 4.2, TOP, -2.9, 0.8);
      for (const [x, z] of [[-0.6, 1.5], [2.4, 2.4], [-3.9, 1.9], [-1.4, 3.2], [3.3, -3.2], [-3.9, -3.3], [1.0, -3.5]]) tuft(k, x, TOP, z);
      flowers(k, -0.3, TOP, 2.6, 0xff8fb8); flowers(k, 2.9, TOP, 1.8, 0xffe27a); flowers(k, -2.4, TOP, -3.3, 0xff9b4a);
      flowers(k, 0.2, TOP, 1.4, 0xffffff); flowers(k, 2.4, TOP, 3.0, 0xff8fb8); flowers(k, -1.0, TOP, 2.2, 0xffe27a);
      bush(k, -0.9, TOP, 3.4, 1.1); bush(k, 2.9, TOP, 2.9, 0.9, C.leaf); bush(k, -3.9, TOP, 1.4, 0.8); bush(k, 4.2, TOP, -3.3, 0.9);
      // hàng rào tre thấp dọc lối đi
      for (let i = 0; i < 5; i++) { k.L(cyl(0.035, 0.04, 0.34, 0.55, TOP + 0.17, 1.4 + i * 0.4, 6), C.woodL); k.L(cyl(0.035, 0.04, 0.34, 2.15, TOP + 0.17, 1.4 + i * 0.4, 6), C.woodL); }
      for (const x of [0.55, 2.15]) for (const y of [0.12, 0.26]) k.L(box(0.03, 0.03, 1.7, x, TOP + y, 2.2), C.wood);
      dyn.push({ geo: boatGeo(PALETTE.o), x: -2.6, z: -1.2, ry: 0.15, kind: 'bob' });
    },
    items: [
      { at: [1.35, 0, 0.75], sign: 1.0, build(k) { // cầu tàu
        for (let i = 0; i < 9; i++) k.L(box(0.95, 0.07, 0.22, 0, TOP + 0.02, -i * 0.25), (i % 3 === 0) ? C.woodL : (i % 3 === 1 ? C.wood : shade(C.wood, 1.08)));
        for (const x of [-0.42, 0.42]) k.L(box(0.07, 0.1, 2.3, x, TOP - 0.06, -1.0), C.woodD);
        for (const x of [-0.46, 0.46]) for (const z of [-0.3, -1.2, -2.05]) k.L(cyl(0.06, 0.07, 0.75, x, TOP - 0.15, z, 7), C.woodD);
        k.L(cyl(0.08, 0.08, 0.4, -0.46, TOP + 0.2, -2.05, 8), C.woodD);
        k.L(new THREE.TorusGeometry(0.09, 0.025, 5, 10).rotateX(Math.PI / 2).translate(-0.46, TOP + 0.3, -2.05), 0xd9c283);
        lantern(k, 0.46, TOP + 0.65, -2.05, PALETTE.y, 1);
        k.L(cyl(0.025, 0.025, 0.55, 0.46, TOP + 0.3, -2.05, 5), C.woodD);
      } },
      { at: [0, 0, 1.0], sign: 2.6, build(k) { // dây đèn
        for (const x of [-3.2, 3.2]) {
          k.L(cyl(0.05, 0.07, 2.5, x, TOP + 1.25, 0, 7), C.woodD);
          k.L(sph(0.08, x, TOP + 2.52, 0), C.gold);
        }
        lanternString(k, [-3.2, TOP + 2.35, 0], [3.2, TOP + 2.35, 0], 0.55, 10, [PALETTE.r, PALETTE.y, PALETTE.o, PALETTE.k, PALETTE.c], 1.05);
        lanternString(k, [-3.2, TOP + 2.0, 0], [3.2, TOP + 2.0, 0], 0.32, 7, [PALETTE.o, PALETTE.k, PALETTE.y], 0.9);
      } },
      { at: [-2.4, 0, 2.15], sign: 1.9, build(k) { // quán nước mái đỏ
        k.L(box(1.5, 0.1, 1.15, 0, TOP + 0.05, 0), C.woodD);
        for (const x of [-0.62, 0.62]) for (const z of [-0.45, 0.45]) k.L(cyl(0.045, 0.05, 0.95, x, TOP + 0.55, z, 7), C.wood);
        k.L(roofGeo(1.85, 1.45, 0.55, { ridge: 0.35, curl: 0.35 }).translate(0, TOP + 0.98, 0), C.red);
        k.L(box(0.7, 0.05, 0.05, 0, TOP + 1.55, 0), C.roofD);
        k.L(box(0.95, 0.42, 0.3, 0, TOP + 0.31, -0.2), C.woodL);
        k.L(box(1.0, 0.04, 0.36, 0, TOP + 0.54, -0.2), C.woodD);
        k.L(sph(0.09, -0.2, TOP + 0.63, -0.2, 1, 0.8, 1), 0x4f8fa8);
        k.L(cyl(0.012, 0.03, 0.08, -0.1, TOP + 0.66, -0.2, 5).rotateZ(0.6), 0x4f8fa8);
        for (const x of [0.12, 0.26]) k.L(cyl(0.035, 0.03, 0.06, x, TOP + 0.59, -0.15, 8), 0xf3f0e8);
        for (const x of [-0.35, 0.35]) k.L(cyl(0.1, 0.1, 0.26, x, TOP + 0.13, 0.32, 10), C.woodL);
        k.L(box(0.5, 0.2, 0.03, 0, TOP + 1.05, 0.62), 0xfff1d0);
        k.L(box(0.38, 0.04, 0.032, 0, TOP + 1.07, 0.625), C.red);
        lantern(k, 0.62, TOP + 0.72, 0.5, PALETTE.r, 0.9, 0.12);
        lantern(k, -0.62, TOP + 0.72, 0.5, PALETTE.y, 0.9, 0.12);
      } },
      { at: [0, 0, -3.3], sign: 2.8, anim: 'sway', build(k) { // hàng tre
        for (const [cx, n] of [[-4.0, 5], [-1.0, 3], [2.6, 5], [4.6, 3]]) {
          for (let i = 0; i < n; i++) {
            const x = cx + (i - n / 2) * 0.2 + (rand() - 0.5) * 0.1, z = (rand() - 0.5) * 0.4, h = 1.8 + rand() * 1.1, lean = (rand() - 0.5) * 0.25;
            k.put(q => {
              q.L(cyl(0.035, 0.045, h, 0, h / 2, 0, 6), C.bamboo);
              for (let y = 0.3; y < h; y += 0.32) q.L(cyl(0.05, 0.05, 0.03, 0, y, 0, 6), shade(C.bamboo, 0.8));
              for (let j = 0; j < 6; j++) {
                const a = j * 2.4 + i;
                q.L(sph(0.26, 0, 0, 0, 1, 0.12, 0.3, 6, 3).translate(0.24, 0, 0).rotateZ(-0.5).rotateY(a).translate(0, h - 0.25 + (j % 3) * 0.18, 0), j % 2 ? C.leafL : C.leaf);
              }
            }, x, TOP, z, lean);
          }
        }
      } },
      { at: [0, -0.1, -1.0], sign: 1.0, anim: 'float', build(k) { // đèn hoa đăng
        for (const [x, z, c] of [[-2.6, 0.2, 0xff8fb8], [-1.5, -0.6, 0xffd0e0], [-0.4, 0.4, 0xff8fb8], [0.4, -0.9, 0xffb0cc], [2.4, 0.5, 0xff8fb8], [3.0, -0.6, 0xffd0e0], [-3.4, -0.9, 0xffb0cc]]) {
          k.L(cyl(0.2, 0.17, 0.05, x, 0, z, 12), 0x5aa860);
          lotus(k, x, 0.02, z, 1.3, c, true);
        }
      } },
    ],
  },
  { // Chợ Nổi
    sky: ['#22305a', '#5a6aa8', '#e8907a', '#ffd08a'], fog: 0x5a5a8a, top: 2.6,
    water: [[0.14, 0.4, 0.46], [0.45, 0.42, 0.6], [1.0, 0.78, 0.5]],
    base(k, dyn) {
      bank(k, 0, 5.3, 9.5, 3.8, 2.1);
      bank(k, 0, -7.5, 10.5, 3.9, 0.7);
      stiltHouse(k, -3.2, -0.25, -3.6, 1.05, 0x9fd0e0, C.tile);
      stiltHouse(k, 0.1, -0.25, -3.9, 1.1, 0xf4d77a, C.roofD);
      stiltHouse(k, 3.3, -0.25, -3.6, 1.0, 0xf2a7b0, C.tile);
      tree(k, -1.6, TOP, -5.4, 1.2, C.leafD); tree(k, 1.8, TOP, -5.6, 1.3); tree(k, 4.9, TOP, -4.8, 1.1, C.leafL);
      palm(k, -4.9, TOP, -4.6, 1.2, 0.3, 0.4);
      palm(k, 4.3, TOP, 3.0, 1.1, 0.35, 2.4);
      // cây bẹo: sào treo hàng
      k.L(cyl(0.03, 0.04, 2.6, -1.7, 1.2, -2.9, 6), 0x9cc254);
      for (let i = 0; i < 3; i++) k.L(sph(0.11, -1.7 + (i - 1) * 0.12, 2.2 - i * 0.18, -2.9, 1, 1.2, 1), [0xff9b3a, 0x7bc24a, 0xffd23a][i]);
      for (const [x, z, c] of [[-3.6, 2.4, 0xc8935a], [-3.0, 2.7, 0xb07a48]]) { k.L(cyl(0.22, 0.17, 0.26, x, TOP + 0.13, z, 10), c); k.L(sph(0.18, x, TOP + 0.27, z, 1, 0.5, 1), 0xff9b3a); }
      rock(k, 2.4, TOP, 1.9, 0.8); rock(k, -0.6, TOP, 2.2, 0.6);
      for (const [x, z] of [[1.0, 2.3], [-1.9, 2.6], [3.0, 1.9], [-4.4, 1.9]]) tuft(k, x, TOP, z);
      dyn.push({ geo: boatGeo(PALETTE.g), x: -4.3, z: 0.3, ry: 0.4, kind: 'bob' });
      dyn.push({ geo: boatGeo(PALETTE.b), x: 4.4, z: -2.2, ry: -0.3, kind: 'bob' });
    },
    items: [
      { at: [-1.9, -0.1, -1.4], sign: 1.4, anim: 'bob', build(k) { // ghe trái cây
        k.lit.push(hullGeo(1.15, 0x8a5a33, PALETTE.g));
        const fruit = [[0xff9b3a, 0.11], [0xffd23a, 0.1], [0x5fae3a, 0.16], [0xe84a8a, 0.12], [0xff9b3a, 0.11]];
        let i = 0;
        for (let x = -0.75; x <= 0.65; x += 0.16) for (let z = -0.18; z <= 0.18; z += 0.17) {
          const [c, r] = fruit[i++ % fruit.length];
          const hh = 0.12 + Math.cos(x * 2.2) * 0.12;
          k.L(sph(r, x + (rand() - 0.5) * 0.04, hh + r * 0.6, z, c === 0xffd23a ? 1.3 : 1, 0.9, 1, 10, 7), c);
        }
        for (let j = 0; j < 4; j++) k.L(sph(0.09, -0.2 + j * 0.2, 0.42, 0, 1, 0.9, 1, 9, 6), [0xff9b3a, 0xe84a8a, 0xffd23a, 0x5fae3a][j]);
        k.put(q => figure(q, PALETTE.b, { sit: true }), 0.95, 0.03, 0, -Math.PI / 2, 0.9);
      } },
      { at: [0.1, 0, -3.0], sign: 2.2, build(k) { // mái bạt sọc
        for (const [x, c1, c2] of [[-3.3, 0xe8473a, 0xfff1d8], [0.0, 0x3a7cf0, 0xfff1d8], [3.3, 0x3fbf5a, 0xffe27a]]) {
          k.put(q => {
            for (let i = 0; i < 7; i++) q.L(box(0.17, 0.03, 0.85, -0.51 + i * 0.17, 0, 0).rotateX(0.38).translate(0, 0.9, 0.42), i % 2 ? c2 : c1);
            for (let i = 0; i < 7; i++) q.L(cone(0.085, 0.12, -0.51 + i * 0.17, 0.66, 0.83, 4).rotateX(Math.PI), i % 2 ? c2 : c1);
            for (const px of [-0.58, 0.58]) q.L(cyl(0.025, 0.025, 0.82, px, 0.36, 0.8, 5), C.woodD);
          }, x, -0.25 + 0.15, -0.15, 0, 1.0);
        }
      } },
      { at: [-2.6, 0, 2.35], sign: 1.9, build(k) { // sạp bánh
        k.L(box(1.3, 0.06, 0.7, 0, TOP + 0.5, 0), C.woodL);
        k.L(box(1.34, 0.22, 0.74, 0, TOP + 0.38, 0), 0xe85a6a);
        for (const x of [-0.58, 0.58]) for (const z of [-0.28, 0.28]) k.L(cyl(0.03, 0.03, 0.5, x, TOP + 0.25, z, 5), C.woodD);
        const cakes = [0xff9fc4, 0x8ad07a, 0xffe27a, 0xffffff, 0xb98cf0];
        for (let i = 0; i < 5; i++) {
          const x = -0.48 + i * 0.24;
          for (let j = 0; j < 3 - (i % 2); j++) k.L(cyl(0.09, 0.09, 0.07, x, TOP + 0.57 + j * 0.075, 0.05, 12), shade(cakes[(i + j) % 5], j % 2 ? 0.92 : 1));
        }
        for (let i = 0; i < 3; i++) { k.L(box(0.16, 0.12, 0.16, -0.36 + i * 0.36, TOP + 0.6, -0.2), 0x3f8a3a); k.L(box(0.17, 0.02, 0.03, -0.36 + i * 0.36, TOP + 0.6, -0.2), 0xe8d48a); }
        k.L(cyl(0.02, 0.02, 1.5, 0.66, TOP + 0.75, 0.3, 5), C.woodD);
        k.L(roofGeo(1.6, 1.6, 0.4, { n: 8, curl: 0.1, sag: 0.05 }).translate(0.66, TOP + 1.3, 0.3), 0xe8473a);
        k.L(sph(0.05, 0.66, TOP + 1.72, 0.3), C.gold);
        lantern(k, -0.58, TOP + 0.95, 0.28, PALETTE.r, 0.8, 0.12);
      } },
      { at: [2.5, -0.1, -0.9], sign: 1.5, anim: 'bob', build(k) { // đèn ghe
        [[-0.5, 0.0, 0x7a5030, 0.1], [0.35, -0.55, 0x8a5a33, -0.15], [0.9, 0.35, 0x6e4728, 0.2]].forEach(([x, z, c, ry], j) => {
          k.put(q => {
            q.lit.push(hullGeo(0.55, c, [PALETTE.r, PALETTE.y, PALETTE.k][j]));
            q.L(cyl(0.02, 0.02, 0.85, 0.48, 0.45, 0, 5), C.woodD);
            q.L(cyl(0.012, 0.012, 0.3, 0.6, 0.86, 0, 4).rotateZ(-1.2).translate(0.13, 0.1, 0), C.woodD);
            lantern(q, 0.72, 0.68, 0, [PALETTE.y, PALETTE.r, PALETTE.o][j], 0.9, 0.15);
          }, x, 0, z, ry, 1);
        });
      } },
      { at: [0.1, -0.1, 0.25], sign: 1.4, anim: 'bob', notes: true, build(k) { // nhạc công trên ghe
        k.lit.push(boatGeo(PALETTE.p).rotateY(Math.PI));
        k.put(q => {
          figure(q, PALETTE.k, { sit: true });
          q.L(cyl(0.13, 0.13, 0.04, 0, 0, 0, 14).rotateX(Math.PI / 2).translate(0.12, 0.32, 0.16), C.woodL);
          q.L(box(0.03, 0.03, 0.45, 0, 0, 0).rotateY(0.9).translate(0.32, 0.38, -0.02), C.woodD);
        }, 0.15, 0.04, 0, 0.3, 1);
        k.put(q => figure(q, PALETTE.y, { sit: true, hat: false }), -0.35, 0.04, 0.02, 0.6, 0.85);
      } },
    ],
  },
  { // Chùa Trên Đồi
    sky: ['#2a2346', '#6a4a7e', '#f29a72', '#ffc98a'], fog: 0x6a4a7e, top: 5.6, topZ: -5.7,
    water: [[0.16, 0.4, 0.48], [0.55, 0.38, 0.55], [1.0, 0.7, 0.45]],
    base(k, dyn) {
      bank(k, 0, 4.0, 9.5, 3.6, 3.1);
      bank(k, 0, -6.6, 10.5, 4.8, 1.9);
      // đồi: tiện tròn theo profile hillY
      const pts = [];
      for (let i = 14; i >= 0; i--) { const r = i / 14; pts.push([r * HILL.r, HILL.h * Math.cos(r * Math.PI / 2) ** 1.6]); }
      k.L(lathe(pts, 28).translate(HILL.x, TOP - 0.02, HILL.z), C.grass);
      // chùa trên đỉnh
      const ty = hillY(0, -5.7);
      k.put(q => {
        q.L(box(2.0, 0.2, 1.3, 0, 0.1, 0), C.stone);
        q.L(box(1.7, 0.7, 1.0, 0, 0.55, 0), 0xf2dca8);
        for (const x of [-0.75, -0.25, 0.25, 0.75]) q.L(cyl(0.05, 0.05, 0.72, x, 0.56, 0.52, 7), C.red);
        q.L(box(0.4, 0.5, 0.03, 0, 0.45, 0.505), 0x8f3324);
        q.G(box(0.2, 0.22, 0.03, -0.55, 0.6, 0.505), 0xffc86a); q.G(box(0.2, 0.22, 0.03, 0.55, 0.6, 0.505), 0xffc86a);
        q.L(roofGeo(2.4, 1.6, 0.55, { ridge: 0.6, curl: 0.4 }).translate(0, 0.86, 0), C.tile);
        q.L(box(1.3, 0.6, 0.8, 0, 1.4, 0), 0xf2dca8);
        q.L(roofGeo(1.8, 1.25, 0.6, { ridge: 0.45, curl: 0.45 }).translate(0, 1.65, 0), C.tile);
        q.L(box(1.0, 0.08, 0.08, 0, 2.2, 0), C.roofD);
        q.L(sph(0.09, 0, 2.3, 0), C.gold);
        for (const s of [-1, 1]) q.L(cone(0.06, 0.25, 0.55 * s, 2.28, 0, 6).rotateZ(-s * 0.6), C.roofD);
      }, 0, ty - 0.05, -5.7, 0, 1.15);
      pine(k, -2.8, hillY(-2.8, -5.2), -5.2, 1.3); pine(k, 2.7, hillY(2.7, -5.6), -5.6, 1.2); pine(k, -1.9, hillY(-1.9, -6.9), -6.9, 1.1);
      pine(k, 3.4, hillY(3.4, -4.2), -4.2, 1.0); tree(k, -3.6, hillY(-3.6, -3.9), -3.9, 1.0, C.leafL); tree(k, 4.6, TOP, -2.8, 1.2, C.leafD);
      tree(k, -4.9, TOP, -5.6, 1.4);
      // lối mòn lên đồi
      for (let i = 0; i < 12; i++) { const z = -2.3 - i * 0.24; k.L(box(0.9, 0.05, 0.26, 0, hillY(0, z), z), C.sand); }
      palm(k, 4.3, TOP, 2.3, 1.0, 0.3, 2.5);
      rock(k, -1.2, TOP, 1.6, 0.8); rock(k, 3.4, TOP, 1.2, 0.9); rock(k, -1.6, hillY(-1.6, -2.4), -2.4, 0.8); rock(k, 1.6, hillY(1.6, -2.3), -2.3, 0.7);
      for (const [x, z] of [[0.6, 1.5], [-3.8, 1.4], [1.0, 2.6], [-2.6, -2.6], [2.3, -2.6]]) tuft(k, x, hillY(x, z), z);
      flowers(k, -0.4, TOP, 2.3, 0xffffff); flowers(k, 3.0, TOP, 2.6, 0xff8fb8);
      bush(k, 0.9, TOP, 2.9, 1.0); bush(k, -3.7, TOP, 2.6, 0.9, C.leaf); flowers(k, 1.4, TOP, 1.2, 0xffe27a); flowers(k, -1.6, TOP, 2.8, 0xff8fb8);
    },
    items: [
      { at: [0, 0, 0], sign: 0, signAt: [0, 2.0, -3.4], build(k) { // bậc đá
        for (let i = 0; i < 11; i++) {
          const z = -2.35 - i * 0.25, y = hillY(0, z);
          k.L(box(0.82, 0.12, 0.3, 0, y + 0.04, z), (i % 2) ? C.stone : shade(C.stone, 0.94));
          for (const s of [-1, 1]) k.L(box(0.1, 0.18, 0.3, s * 0.47, y + 0.06, z), C.stoneD);
        }
      } },
      { at: [0, 0, -2.05], sign: 1.9, build(k) { // cổng tam quan
        const y = TOP;
        for (const x of [-1.05, -0.38, 0.38, 1.05]) { k.L(box(0.2, 1.05, 0.2, x, y + 0.52, 0), 0xf2dca8); k.L(box(0.24, 0.08, 0.24, x, y + 1.08, 0), C.stoneD); k.L(sph(0.07, x, y + 1.17, 0), C.gold); }
        k.L(box(0.58, 0.18, 0.18, 0, y + 1.0, 0), 0xf2dca8);
        k.L(box(0.34, 0.1, 0.03, 0, y + 0.88, 0.1), C.red);
        k.L(roofGeo(1.0, 0.55, 0.32, { ridge: 0.2, curl: 0.4 }).translate(0, y + 1.16, 0), C.tile);
        k.L(box(0.35, 0.05, 0.05, 0, y + 1.46, 0), C.roofD);
        for (const s of [-1, 1]) {
          k.L(box(0.48, 0.12, 0.16, s * 0.71, y + 0.72, 0), 0xf2dca8);
          k.L(roofGeo(0.8, 0.45, 0.22, { ridge: 0.15, curl: 0.35 }).translate(s * 0.71, y + 0.8, 0), C.tile);
        }
      } },
      { at: [2.4, 0, 1.6], sign: 1.0, build(k) { // hồ sen
        k.L(new THREE.TorusGeometry(0.85, 0.11, 6, 26).scale(1, 1, 0.75).rotateX(Math.PI / 2).translate(0, TOP + 0.06, 0), C.stone);
        k.L(new THREE.CircleGeometry(0.86, 26).scale(1, 0.75, 1).rotateX(-Math.PI / 2).translate(0, TOP + 0.04, 0), 0x3f8fa8);
        for (const [x, z, s] of [[-0.4, -0.15, 1], [0.35, 0.2, 1.2], [0.1, -0.35, 0.8], [-0.2, 0.3, 0.9], [0.5, -0.2, 0.7]]) lilyPad(k, x, TOP + 0.055, z, s);
        lotus(k, -0.38, TOP + 0.07, -0.12, 1.1); lotus(k, 0.36, TOP + 0.07, 0.18, 1.3, 0xffb0cc); lotus(k, 0.1, TOP + 0.07, -0.35, 0.9, 0xffffff);
        for (const [x, z] of [[-0.15, 0.25], [0.55, -0.15]]) { k.L(cyl(0.012, 0.012, 0.3, x, TOP + 0.2, z, 4), C.leafD); k.L(sph(0.05, x, TOP + 0.38, z, 0.8, 1.4, 0.8, 8, 6), 0xff8fb8); }
      } },
      { at: [-1.8, 0, -3.2], sign: 1.6, build(k) { // chuông đồng
        const y = hillY(-1.8, -3.2);
        k.L(box(0.9, 0.08, 0.7, 0, y + 0.04, 0), C.stone);
        for (const x of [-0.35, 0.35]) k.L(cyl(0.05, 0.055, 1.1, x, y + 0.6, 0, 7), C.red);
        k.L(box(0.82, 0.08, 0.1, 0, y + 1.12, 0), C.woodD);
        k.L(roofGeo(1.1, 0.7, 0.3, { ridge: 0.25, curl: 0.4 }).translate(0, y + 1.16, 0), C.tile);
        k.L(lathe([[0, 0.46], [0.08, 0.46], [0.13, 0.42], [0.16, 0.28], [0.19, 0.08], [0.23, 0], [0, 0]], 16).translate(0, y + 0.55, 0), C.bronze);
        k.L(cyl(0.2, 0.2, 0.025, 0, y + 0.72, 0, 16), shade(C.bronze, 1.25));
        k.L(cyl(0.165, 0.165, 0.02, 0, y + 0.9, 0, 16), shade(C.bronze, 1.25));
        k.L(cyl(0.04, 0.04, 0.6, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(0.55, y + 0.72, 0), C.woodL);
      } },
      { at: [-2.5, 0, 1.6], sign: 2.3, anim: 'spin', build(k) { // đèn kéo quân
        k.L(cyl(0.04, 0.05, 1.3, 0, TOP + 0.65, 0, 7), C.woodD);
        k.L(cyl(0.18, 0.22, 0.1, 0, TOP + 0.05, 0, 8), C.stoneD);
        const y = TOP + 1.65;
        k.G(cyl(0.34, 0.34, 0.5, 0, y, 0, 6), 0xffb24a);
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * TAU + Math.PI / 6;
          k.L(box(0.03, 0.56, 0.03, Math.cos(a) * 0.34, y, Math.sin(a) * 0.34), C.red);
          k.G(box(0.09, 0.16, 0.01, 0, 0, 0).rotateY(-a + Math.PI / 2).translate(Math.cos(a + 0.5) * 0.3, y - 0.02, Math.sin(a + 0.5) * 0.3), 0xb83a1e);
        }
        k.L(cone(0.42, 0.18, 0, y + 0.34, 0, 6), C.red);
        k.L(cone(0.42, 0.14, 0, y - 0.32, 0, 6).rotateX(Math.PI).translate(0, 2 * (y - 0.32), 0), C.red);
        k.L(sph(0.05, 0, y + 0.47, 0), C.gold);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.L(cyl(0.01, 0.02, 0.25, Math.cos(a) * 0.42, y - 0.42, Math.sin(a) * 0.42, 4), C.gold); }
        k.H(0, y, 0, 0xffb24a, 2.2);
      } },
    ],
  },
  { // Cầu Ánh Trăng
    sky: ['#121838', '#2e3a74', '#7a6aae', '#e8a8a0'], fog: 0x3a3a6e, top: 2.4, moon: true,
    water: [[0.1, 0.25, 0.42], [0.32, 0.32, 0.58], [0.95, 0.88, 0.7]],
    base(k, dyn) {
      bank(k, 0, 4.7, 9.5, 3.8, 5.3);
      bank(k, 0, -7.2, 10.5, 4.2, 2.8);
      k.put(q => {
        for (const z of [BR.L / 2 - 0.15, -BR.L / 2 + 0.15]) {
          q.L(box(1.5, 0.5, 0.7, 0, TOP - 0.1, z), C.stone);
          q.L(box(1.6, 0.08, 0.8, 0, TOP + 0.17, z), C.stoneD);
        }
      }, BR.at[0], 0, BR.at[2], BR.ry);
      house(k, -2.9, TOP, -4.6, 0.25, 1.0, 0xe9dcc0, C.tile);
      house(k, 3.3, TOP, -4.3, -0.3, 1.05, C.wall, C.roofD);
      for (const [x, z, s] of [[-4.4, -3.6, 1.1], [-1.3, -5.6, 1.2], [1.9, -5.9, 1.3], [4.9, -5.2, 1.0]]) tree(k, x, TOP, z, s, C.leafD);
      // liễu rủ ở bờ trước
      k.put(q => {
        q.L(cyl(0.08, 0.13, 1.2, 0, 0.6, 0, 7), C.woodD);
        q.L(sph(0.6, 0, 1.45, 0, 1.1, 0.6, 1), C.leafL);
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; q.L(sph(0.12, Math.cos(a) * 0.55, 0.95, Math.sin(a) * 0.5, 0.6, 3.2, 0.6, 6, 6), i % 2 ? C.leafL : C.leaf); }
      }, 3.9, TOP, 2.3, 0, 1.05);
      rock(k, -0.9, TOP, 1.8, 0.8); rock(k, 2.0, TOP, 2.6, 0.7); rock(k, -3.8, TOP, -3.1, 0.9);
      for (const [x, z] of [[-1.6, 2.5], [1.6, 1.6], [-4.3, 1.7], [-0.2, -3.6], [2.4, -3.4]]) tuft(k, x, TOP, z);
      flowers(k, 1.3, TOP, 2.7, 0xffffff); flowers(k, -0.4, TOP, 2.9, 0xffe27a);
      bush(k, 2.4, TOP, 3.0, 1.0); bush(k, -0.8, TOP, 3.4, 0.9, C.leaf); flowers(k, 2.9, TOP, 1.4, 0xff8fb8); flowers(k, -1.9, TOP, 3.2, 0xffffff);
      dyn.push({ geo: boatGeo(PALETTE.c), x: -2.6, z: -1.0, ry: 0.3, kind: 'bob' });
    },
    items: [
      { at: BR.at, ry: BR.ry, signAt: [0.5, 2.3, -1.0], build(k) { // nhịp cầu vòm
        const { L } = BR, n = 28;
        const top = new THREE.Shape();
        for (let i = 0; i <= n; i++) { const z = L / 2 - L * i / n; i ? top.lineTo(-z, bdY(z)) : top.moveTo(-z, bdY(z)); }
        for (let i = n; i >= 0; i--) { const z = L / 2 - L * i / n; top.lineTo(-z, bdY(z) - 0.22 - 0.3 * (1 - Math.sin(Math.PI * i / n))); }
        k.L(new THREE.ExtrudeGeometry(top, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 4 }).rotateY(Math.PI / 2).translate(-0.5, 0, 0), C.stoneD);
        // vòm đá sáng viền dưới hai bên mặt cầu
        for (const x of [-0.53, 0.53]) {
          const pts = [];
          for (let i = 2; i <= n - 2; i++) { const z = L / 2 - L * i / n; pts.push(new THREE.Vector3(x, bdY(z) - 0.22 - 0.3 * (1 - Math.sin(Math.PI * i / n)) + 0.06, z)); }
          k.L(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.05, 5), C.stone);
        }
        for (let i = 0; i < 20; i++) {
          const z = L / 2 - 0.1 - (L - 0.2) * (i + 0.5) / 20;
          const slope = (bdY(z - 0.01) - bdY(z + 0.01)) / 0.02;
          k.L(box(1.04, 0.05, L / 20 * 0.92, 0, 0, 0).rotateX(Math.atan(slope)).translate(0, bdY(z) + 0.03, z), i % 2 ? C.woodL : C.wood);
        }
      } },
      { at: BR.at, ry: BR.ry, signAt: [0.5, 2.6, -1.0], build(k) { // lan can đỏ
        const { L } = BR;
        for (const x of [-0.48, 0.48]) {
          const pts = [];
          for (let i = 0; i <= 16; i++) { const z = L / 2 - 0.1 - (L - 0.2) * i / 16; pts.push(new THREE.Vector3(x, bdY(z) + 0.36, z)); }
          k.L(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.035, 6), C.red);
          for (let i = 0; i <= 14; i++) {
            const z = L / 2 - 0.1 - (L - 0.2) * i / 14;
            k.L(box(0.06, 0.38, 0.06, x, bdY(z) + 0.2, z), C.red);
            k.L(sph(0.045, x, bdY(z) + 0.42, z, 1, 1, 1, 8, 6), C.gold);
          }
        }
      } },
      { at: BR.at, ry: BR.ry, signAt: [0.5, 3.0, -1.0], build(k) { // lồng đèn trên cầu
        const { L } = BR;
        for (const x of [-0.48, 0.48]) for (let i = 1; i < 14; i += 2) {
          const z = L / 2 - 0.1 - (L - 0.2) * i / 14;
          k.L(cyl(0.012, 0.012, 0.42, x, bdY(z) + 0.6, z, 4), C.woodD);
          k.L(box(0.012, 0.012, 0.16, x, bdY(z) + 0.8, z), C.woodD);
          lantern(k, x, bdY(z) + 0.6, z, i % 4 === 1 ? PALETTE.r : PALETTE.y, 0.85);
        }
      } },
      { at: [-2.5, 0, 2.0], sign: 2.2, build(k) { // đình hóng mát
        k.L(cyl(0.95, 1.0, 0.18, 0, TOP + 0.09, 0, 6), C.stone);
        k.L(cyl(0.8, 0.8, 0.06, 0, TOP + 0.2, 0, 6), C.woodL);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.L(cyl(0.05, 0.055, 0.95, Math.cos(a) * 0.72, TOP + 0.68, Math.sin(a) * 0.72, 8), C.red); }
        for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; if (i === 1) continue; k.L(box(0.68, 0.05, 0.05, 0, 0, 0).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 0.63, TOP + 0.48, Math.sin(a) * 0.63), C.red); }
        k.L(roofGeo(2.1, 2.1, 0.75, { n: 6, curl: 0.55, sag: 0.22 }).translate(0, TOP + 1.12, 0), C.tile);
        k.L(cyl(0.05, 0.08, 0.2, 0, TOP + 1.95, 0, 8), C.gold);
        k.L(sph(0.09, 0, TOP + 2.1, 0), C.gold);
        k.L(cyl(0.25, 0.25, 0.04, 0, TOP + 0.45, 0, 12), C.woodL);
        lantern(k, 0, TOP + 1.05, 0, PALETTE.r, 1.1, 0.06);
      } },
      { at: [2.9, 0, -3.9], sign: 1.2, fireworks: true, build(k) { // pháo hoa
        k.L(box(1.1, 0.12, 0.5, 0, TOP + 0.06, 0), C.woodD);
        for (let i = 0; i < 5; i++) {
          const x = -0.42 + i * 0.21;
          k.L(cyl(0.065, 0.065, 0.36 + (i % 2) * 0.1, x, TOP + 0.3, 0, 8).rotateZ((i - 2) * 0.06), [PALETTE.r, PALETTE.y, PALETTE.b, PALETTE.k, PALETTE.g][i]);
          k.L(cyl(0.07, 0.07, 0.04, x, TOP + 0.5 + (i % 2) * 0.05, 0, 8), C.gold);
        }
      } },
    ],
  },
];

// Quầng đèn: Points cộng màu, nhấp nháy theo thời gian trong shader (không đổi buffer mỗi khung).
function haloMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { scale: { value: 300 }, t: { value: 0 }, a: { value: 1 } },
    vertexShader: `attribute float size; varying vec3 vC; varying float vF; uniform float scale; uniform float t;
      void main(){ vC = color; vF = 0.8 + 0.2 * sin(t * 3.1 + position.x * 7.0 + position.z * 3.0);
        vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vF; uniform float a; void main(){ float r = length(gl_PointCoord - 0.5);
      float k = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC * k * k * vF * a * 0.55, 1.0); }`,
  });
}

function signSprite() {
  const tex = canvasTex(128, 160, (g) => {
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(64, 150, 22, 6, 0, 0, TAU); g.fill();
    g.fillStyle = '#c9962e'; g.beginPath(); g.moveTo(48, 108); g.lineTo(80, 108); g.lineTo(64, 140); g.fill();
    const gr = g.createLinearGradient(0, 8, 0, 118);
    gr.addColorStop(0, '#ffe98a'); gr.addColorStop(1, '#f0a81e');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 62, 52, 0, TAU); g.fill();
    g.lineWidth = 8; g.strokeStyle = '#fff6e4'; g.stroke();
    g.fillStyle = '#7a4a10'; g.font = 'bold 76px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', 64, 68);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
  s.center.set(0.5, 0.05);
  s.renderOrder = 20;
  return s;
}

const FIT_PTS = [[-3.4, 0, 2.6], [3.4, 0, 2.6], [-3.4, 0, -4.6], [3.4, 0, -4.6]];

export class Village {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
    this.t = 0;
    this.cur = -1;
    this.areas = [];
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.13, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.nextMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.haloMat = haloMaterial();
    this.scene.add(new THREE.HemisphereLight(0xffe2c4, 0x4a3b6b, 1.55));
    this.sun = new THREE.DirectionalLight(0xffc48a, 1.7);
    this.sun.position.set(-4, 9, 6);
    this.scene.add(this.sun);
    const rim = new THREE.DirectionalLight(0x8fb6ff, 0.55);
    rim.position.set(5, 4, -8);
    this.scene.add(rim);
    this.scene.fog = new THREE.Fog(0x6a4a7e, 30, 60);
    this.skies = [];
    // Bờ xa: dùng lại tranh bờ bên kia của màn chơi.
    this.far = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), new THREE.MeshBasicMaterial({ map: farBankTexture(), transparent: true, fog: false }));
    this.far.position.set(0, 0.5, -15);
    this.scene.add(this.far);
    this.waterU = { t: { value: 0 }, near: { value: new THREE.Vector3() }, far: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() } };
    const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 26).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.waterU, fog: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float t; uniform vec3 near, far, glow; varying vec3 vW;
        float h(vec2 p){ return sin(p.x*1.7 + t*0.9) * sin(p.y*2.3 - t*0.7) + sin(p.x*0.6 - p.y*1.1 + t*0.5)*0.6; }
        void main(){
          float d = clamp((2.0 - vW.z) / 13.0, 0.0, 1.0);
          vec3 c = mix(near, far, d);
          float r = h(vW.xz * 1.3);
          float lines = smoothstep(0.93, 1.0, sin(vW.x * 1.3 + r * 0.9 + t * 0.5) * 0.5 + 0.5) * smoothstep(0.55, 1.0, sin(vW.z * 4.0 + r * 0.6) * 0.5 + 0.5);
          c += lines * mix(vec3(0.35,0.6,0.65), glow, d) * 0.25;
          c *= 0.92 + 0.08 * r;
          float streak = exp(-abs(vW.x + sin(vW.z * 3.0 + t) * 0.15) * 0.9) * smoothstep(-1.0, -9.0, vW.z);
          c += glow * (pow(d, 2.5) * 0.3 + streak * 0.18 * (0.75 + 0.25 * sin(vW.z * 9.0 - t * 2.0)));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    water.position.set(0, -0.12, -5);
    this.scene.add(water);
    const moonTex = canvasTex(128, 128, (g) => {
      const gr = g.createRadialGradient(54, 50, 10, 64, 64, 62);
      gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.8, '#fbe9bf'); gr.addColorStop(1, '#f0d49a');
      g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
      g.fillStyle = 'rgba(190,160,110,.28)';
      for (const [x, y, r] of [[44, 54, 13], [80, 40, 8], [78, 82, 15], [50, 90, 7], [96, 64, 6]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    });
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, toneMapped: false, fog: false }));
    this.moon.position.set(-1.1, 2.0, -16);
    this.scene.add(this.moon);
    this.moonHalo = new THREE.Points(new THREE.BufferGeometry(), this.haloMat);
    this.moonHalo.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1.1, 2.0, -15.9], 3));
    this.moonHalo.geometry.setAttribute('color', new THREE.Float32BufferAttribute([0.9, 0.85, 0.7], 3));
    this.moonHalo.geometry.setAttribute('size', new THREE.Float32BufferAttribute([9], 1));
    this.moonHalo.frustumCulled = false;
    this.scene.add(this.moonHalo);
    this.fx = new Particles(this.scene, 700);
    this.sign = signSprite();
    this.scene.add(this.sign);
    this.target = new THREE.Vector3();
    this.camBase = { d: 24, el: 0.62, cz: -1 };
    this.fireflyT = 0; this.fwT = 1.5; this.noteT = 0;
    // Tuỳ chọn hạt dựng sẵn: update() không cấp phát object mới.
    this.oFly = { color: 0xfff1a0, up: 0.12, speed: 0.18, size: 0.16, life: 3.6, grav: -0.02, spread: 0.3 };
    this.oSpark = { color: 0xfff2a8, up: 3.2, speed: 2.2, size: 0.26, life: 0.9, grav: 4, spread: 0.8, spreadY: 0.4, tint: true };
    this.oRing = { color: 0xffffff, up: 0.6, speed: 3.0, size: 0.2, life: 0.6, grav: 1, spread: 0.2, flat: 1 };
    this.oDust = { color: 0xe8d2a8, up: 0.8, speed: 1.6, size: 0.3, life: 0.6, grav: 2, spread: 0.6, spreadY: 0.05 };
    this.oFw = { color: 0xff6a5a, up: 0.4, speed: 2.6, size: 0.3, life: 1.4, grav: 1.4, spread: 0.1, spreadY: 0.1, tint: true };
    this.oTrail = { color: 0xffe2a0, up: 9.5, speed: 0.05, size: 0.22, life: 0.55, grav: 6, spread: 0.02, spreadY: 0.02 };
    this.oNote = { color: 0xfff0b0, up: 0.6, speed: 0.15, size: 0.28, life: 1.6, grav: -0.1, spread: 0.2 };
    this.fwCols = [PALETTE.r, PALETTE.y, PALETTE.k, PALETTE.c, PALETTE.o, 0xffffff];
  }

  sky(i) {
    if (!this.skies[i]) {
      const s = AREA_DEFS[i].sky;
      this.skies[i] = canvasTex(8, 512, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, s[0]); gr.addColorStop(0.42, s[1]); gr.addColorStop(0.72, s[2]); gr.addColorStop(1, s[3]);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      });
    }
    return this.skies[i];
  }

  haloPoints(list) {
    if (!list.length) return null;
    const pos = [], col = [], size = [], c = new THREE.Color();
    for (const [x, y, z, hex, s] of list) { pos.push(x, y, z); c.set(hex); col.push(c.r, c.g, c.b); size.push(s); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    const p = new THREE.Points(g, this.haloMat);
    p.frustumCulled = false;
    p.renderOrder = 6;
    return p;
  }

  kitGroup(k) {
    const g = new THREE.Group();
    const lit = k.lit.length ? new THREE.Mesh(mergeGeometries(k.lit), this.mat) : null;
    const glow = k.glow.length ? new THREE.Mesh(mergeGeometries(k.glow), this.glowMat) : null;
    const halo = this.haloPoints(k.halo);
    for (const m of [lit, glow, halo]) if (m) g.add(m);
    for (const m of [lit, glow]) if (m) { m.geometry.computeBoundingBox(); }
    return { group: g, lit, glow, halo };
  }

  buildArea(i) {
    const def = AREA_DEFS[i];
    const root = new THREE.Group();
    const k = new Kit(), dyn = [];
    def.base(k, dyn);
    const base = this.kitGroup(k);
    root.add(base.group);
    const boats = dyn.map(d => {
      const m = new THREE.Mesh(d.geo, this.mat);
      m.position.set(d.x, -0.1, d.z); m.rotation.y = d.ry;
      root.add(m);
      return { mesh: m, x: d.x, z: d.z };
    });
    const items = def.items.map((it, n) => {
      const ik = new Kit();
      it.build(ik);
      const o = this.kitGroup(ik);
      const [x, y, z] = it.at;
      // Đưa gốc của món về chân món để nhún quanh đáy (geometry dựng theo toạ độ thế giới tương đối điểm at).
      o.group.position.set(x, y, z);
      o.group.rotation.y = it.ry || 0;
      root.add(o.group);
      let top = 0;
      for (const m of [o.lit, o.glow]) if (m) top = Math.max(top, m.geometry.boundingBox.max.y);
      return { ...o, def: it, x, y, z, top, n, state: '', pop: -1 };
    });
    root.visible = false;
    this.scene.add(root);
    return { root, base, boats, items, def };
  }

  show(areaIndex, done, justBuilt = -1) {
    const ai = Math.max(0, Math.min(AREA_DEFS.length - 1, areaIndex));
    if (!this.areas[ai]) this.areas[ai] = this.buildArea(ai);
    for (const a of this.areas) if (a) a.root.visible = false;
    const A = this.areas[ai];
    A.root.visible = true;
    this.cur = ai;
    this.A = A;
    const def = A.def;
    this.scene.background = this.sky(ai);
    this.scene.fog.color.setHex(def.fog);
    this.waterU.near.value.fromArray(def.water[0]);
    this.waterU.far.value.fromArray(def.water[1]);
    this.waterU.glow.value.fromArray(def.water[2]);
    this.moon.visible = this.moonHalo.visible = !!def.moon;
    this.far.material.color.setHex(def.moon ? 0x8a90c0 : 0xe6d6ee);
    this.done = done;
    for (const it of A.items) {
      const built = it.n < done;
      this.setState(it, built ? 'built' : it.n === done ? 'next' : 'ghost');
      it.pop = built && it.n === justBuilt ? 0 : -1;
      it.landed = false;
      it.group.visible = it.pop < 0;
      it.group.scale.set(1, 1, 1);
      it.group.position.set(it.x, it.y, it.z);
    }
    const nx = done < A.items.length ? A.items[done] : null;
    this.sign.visible = !!nx;
    if (nx) {
      const sa = nx.def.signAt;
      this.signPos = sa ? sa : [nx.x + 0, nx.top + 0.25 + nx.y, nx.z];
    }
    this.fit();
  }

  setState(it, st) {
    it.state = st;
    const m = st === 'built' ? null : st === 'next' ? this.nextMat : this.ghostMat;
    if (it.lit) it.lit.material = m || this.mat;
    if (it.glow) it.glow.material = m || this.glowMat;
    if (it.halo) it.halo.visible = !m;
  }

  // Ống kính: giữ sa bàn trong ~65% trên của khung dọc (dưới là thẻ khu và nút Chơi), bề ngang vừa khít.
  fit() {
    const W = innerWidth, H = innerHeight;
    this.renderer.setSize(W, H, false);
    const cam = this.camera;
    cam.aspect = W / H;
    // Dời khung nhìn để tâm sa bàn nằm ở 37% chiều cao màn hình.
    cam.setViewOffset(W, H, 0, H * 0.13, W, H);
    const top = this.A ? this.A.def.top : 2.4;
    const pts = FIT_PTS.concat([[0, top + TOP, this.A ? this.A.def.topZ ?? -4.8 : -4.8]]);
    const v = this.target.clone();
    const TOPY = 0.76, BOTY = -0.36, X = W / H > 0.75 ? 0.8 : 0.86;
    let cz = -1, d = 20;
    const el = W / H > 0.75 ? 0.62 : 0.56;
    for (let pass = 0; pass < 8; pass++) {
      let lo = 4, hi = 90;
      for (let it = 0; it < 30; it++) {
        d = (lo + hi) / 2;
        this.place(cz, d, el, 0);
        const ok = pts.every(([x, y, z]) => { v.set(x, y, z).project(cam); return Math.abs(v.x) < X && v.y < TOPY && v.y > BOTY; });
        if (ok) hi = d; else lo = d;
      }
      d = hi;
      this.place(cz, d, el, 0);
      let ymin = 9, ymax = -9;
      for (const [x, y, z] of pts) { v.set(x, y, z).project(cam); ymin = Math.min(ymin, v.y); ymax = Math.max(ymax, v.y); }
      const mid = (ymin + ymax) / 2 - (TOPY + BOTY) / 2;
      cz -= mid * 3.5;
    }
    this.camBase = { d, el, cz };
    this.place(cz, d, el, 0);
    this.scene.fog.near = d + 4; this.scene.fog.far = d + 34;
    const ps = H * 0.9 * d / 16;
    this.fx.points.material.uniforms.scale.value = ps;
    this.haloMat.uniforms.scale.value = ps;
  }

  place(cz, d, el, sway) {
    const az = sway;
    this.camera.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, cz + Math.cos(az) * Math.cos(el) * d);
    this.target.set(0, 0.6, cz);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  update(dt) {
    const A = this.A;
    if (!A) return;
    this.t += dt;
    const t = this.t;
    this.waterU.t.value = t;
    this.haloMat.uniforms.t.value = t;
    this.nextMat.opacity = 0.26 + 0.12 * Math.sin(t * 3);
    // Lắc ống kính rất nhẹ.
    const cb = this.camBase;
    this.place(cb.cz, cb.d * (1 + Math.sin(t * 0.23) * 0.008), cb.el + Math.sin(t * 0.31) * 0.012, Math.sin(t * 0.17) * 0.035);
    for (const b of A.boats) {
      b.mesh.position.y = -0.1 + Math.sin(t * 1.6 + b.x) * 0.035;
      b.mesh.rotation.z = Math.sin(t * 1.3 + b.x * 0.7) * 0.03;
    }
    for (const it of A.items) {
      const g = it.group;
      const an = it.def.anim;
      let bx = it.x, by = it.y, bz = it.z;
      if (an === 'bob') { by += Math.sin(t * 1.5 + it.x) * 0.04; g.rotation.z = Math.sin(t * 1.2 + it.x) * 0.03; g.rotation.x = Math.sin(t * 0.9 + it.z) * 0.02; }
      else if (an === 'float') { by += Math.sin(t * 1.1) * 0.03; g.rotation.y = Math.sin(t * 0.2) * 0.02; }
      else if (an === 'spin' && it.state === 'built') { if (it.glow) it.glow.rotation.y = t * 0.8; }
      else if (an === 'sway') { g.rotation.z = Math.sin(t * 0.7) * 0.006; }
      if (it.pop >= 0) {
        it.pop += dt;
        const p = it.pop - 0.35;           // chờ một nhịp cho người chơi kịp nhìn
        if (p < 0) { g.visible = false; }
        else if (p < 0.32) {
          g.visible = true;
          const k = p / 0.32;
          by += (1 - k * k) * 3.2;
          g.scale.set(0.85, 1.2, 0.85);
        } else {
          if (!it.landed) { it.landed = true; this.burst(it); }
          const u = p - 0.32, e = Math.exp(-5.5 * u) * Math.cos(16 * u);
          g.scale.set(1 + 0.2 * e, 1 - 0.32 * e, 1 + 0.2 * e);
          if (u > 1.2) { it.pop = -1; g.scale.set(1, 1, 1); }
        }
      }
      g.position.set(bx, by, bz);
    }
    if (this.sign.visible) {
      const s = this.signPos, b = Math.sin(t * 2.6);
      this.sign.position.set(s[0], s[1] + 0.12 + b * 0.1, s[2]);
      const sc = this.camBase.d * 0.032;
      this.sign.scale.set(sc * (1 + b * 0.03), sc * 1.25 * (1 - b * 0.03), 1);
    }
    this.fireflyT -= dt;
    if (this.fireflyT < 0) {
      this.fireflyT = 0.28;
      this.fx.emit((Math.random() - 0.5) * 8, 0.6 + Math.random() * 1.8, -3.5 + Math.random() * 6, 1, this.oFly);
    }
    const last = A.items[A.items.length - 1];
    if (last.def.fireworks && last.state === 'built' && last.pop < 0) {
      this.fwT -= dt;
      if (this.fwT < 0) {
        this.fwT = 1.1 + Math.random() * 1.2;
        this.firework(last.x + (Math.random() - 0.5) * 5 - 2.5, 3.4 + Math.random() * 1.0, -6 - Math.random() * 2);
      }
    }
    for (const it of A.items) if (it.def.notes && it.state === 'built') {
      this.noteT -= dt;
      if (this.noteT < 0) { this.noteT = 0.7; this.oNote.color = this.fwCols[(t * 3 | 0) % 5]; this.fx.emit(it.x + 0.2, 1.1, it.z, 1, this.oNote); }
    }
    this.fx.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  firework(x, y, z) {
    const o = this.oFw;
    o.color = this.fwCols[(Math.random() * this.fwCols.length) | 0];
    this.fx.emit(x, y, z, 46, o);
    this.oTrail.color = o.color;
    this.fx.emit(x, y - 0.4, z, 6, this.oTrail);
  }

  // Toé sáng khi món vừa dựng chạm đất.
  burst(it) {
    const x = it.x, z = it.z, y = it.y + 0.3;
    this.fx.emit(x, y, z, 30, this.oSpark);
    this.oSpark.color = 0xffffff; this.fx.emit(x, y + 0.4, z, 14, this.oSpark); this.oSpark.color = 0xfff2a8;
    this.fx.emit(x, it.y + 0.25, z, 22, this.oRing);
    this.fx.emit(x, it.y + 0.2, z, 12, this.oDust);
    if (it.def.fireworks) for (let i = 0; i < 4; i++) this.firework(x - 4.5 + i * 1.8, 3.5 + (i % 2) * 0.6, -6.5);
  }
}
