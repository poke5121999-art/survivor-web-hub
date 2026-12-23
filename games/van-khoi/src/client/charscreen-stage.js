// Addendum 20: the 3D side of the new-character screen. One WebGLRenderer on its own canvas (made when the screen opens,
// context released when it closes). Each frame draws the class's diorama with the two showcase characters (left: the start
// look, right: job tier 5) once full screen, then each visible carousel card's live bust portrait into the card's rectangle
// (viewport + scissor on the same canvas; the DOM card is a transparent frame over it). No read-backs, no render targets.
// Everything is built from boxes in code (avatar.js Boxes), merged per diorama into one lit mesh and one glowing mesh; the
// moving bits (gear wheel, clouds, sails, drone) are a few meshes more; weather motes are one Points per scene, moved in the
// vertex shader. Per frame: no allocation (scratch vectors, numbers only), no DOM reads.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { Avatar, Boxes, LIT, GLOW } from './avatar.js?v=20261223a';
import { Dresser } from './gear-visual.js?v=20261223a';
import { CLASS_LOOK } from './class-preview.js?v=20261223a';
import { ITEM } from '../shared/data/items.js?v=20261223a';
import { CLASSES } from '../shared/data/classes.js?v=20261223a';
import { INTRO } from '../shared/data/class-intro.js?v=20261223a';

const PI = Math.PI, TAU = PI * 2;
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y = 0) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const ease = (cur, to, dt, k) => cur + (to - cur) * Math.min(1, dt * k);
const hex = c => (typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16));

// ---- per class scene: sky, fog, lights, motes ---------------------------------------------------------------------------
// motes: 0 rising embers, 1 falling snow, 2 wind streaks, 3 fireflies, 4 tumbling leaves
export const SCENES = {
  forge: { top: 0x120a07, hor: 0x4a2414, bot: 0x0a0604, fog: 0x24120b, fogN: 9, fogF: 36, sun: 0xffc48a, sunI: 1.5, sunDir: [-0.5, 0.9, 0.6], sky: 0xffb070, gnd: 0x2a140a, hemiI: 0.75, rim: 0xff8a3a, rimI: 1.6, acc: 0xff7a2a, accI: 34, accP: [0, 1.4, -5.2], mote: 0, moteC: 0xffa040, moteN: 170, stars: 0, sunDisc: 0, exp: 1.05 },
  sky: { top: 0x2f78c0, hor: 0xcfe6f6, bot: 0x9cc2e0, fog: 0xc6e0f2, fogN: 22, fogF: 90, sun: 0xfff0d8, sunI: 2.5, sunDir: [0.6, 0.75, 0.4], sky: 0xd6ecff, gnd: 0x6a8a4a, hemiI: 1.05, rim: 0xffffff, rimI: 1.2, acc: 0, accI: 0, accP: [0, 0, 0], mote: 2, moteC: 0xffffff, moteN: 110, stars: 0, sunDisc: 1, exp: 1.0 },
  snow: { top: 0x0b1224, hor: 0x4a5f88, bot: 0x222c44, fog: 0x34445f, fogN: 10, fogF: 42, sun: 0xa8bfff, sunI: 1.35, sunDir: [-0.4, 0.7, 0.5], sky: 0x9cb2e0, gnd: 0x2a3348, hemiI: 0.85, rim: 0xd0e0ff, rimI: 1.5, acc: 0xff9a50, accI: 22, accP: [5.6, 0.8, -3.2], mote: 1, moteC: 0xffffff, moteN: 320, stars: 1, sunDisc: 2, exp: 1.1 },
  bamboo: { top: 0x8fb39a, hor: 0xf2dcbc, bot: 0x6e7c5c, fog: 0xd9d8c2, fogN: 6, fogF: 30, sun: 0xffdcaa, sunI: 2.1, sunDir: [0.5, 0.65, -0.2], sky: 0xeaf2dc, gnd: 0x4a5a36, hemiI: 0.95, rim: 0xfff0c8, rimI: 1.4, acc: 0, accI: 0, accP: [0, 0, 0], mote: 4, moteC: 0x9cc060, moteN: 90, stars: 0, sunDisc: 1, exp: 1.0 },
  lantern: { top: 0x060b18, hor: 0x1e3446, bot: 0x04070b, fog: 0x0e1c28, fogN: 9, fogF: 44, sun: 0xa8c0ff, sunI: 1.7, sunDir: [0.35, 0.8, 0.6], sky: 0x7a9ac0, gnd: 0x2a2420, hemiI: 1.15, rim: 0x7fffd0, rimI: 2.2, acc: 0xffb060, accI: 30, accP: [-3.6, 2.4, 0.6], mote: 3, moteC: 0x9fffd0, moteN: 80, stars: 1, sunDisc: 2, exp: 1.25 },
};
export const sceneOf = cls => (INTRO[cls] && INTRO[cls].scene) || 'forge';

// ---- materials: plain lit Lambert (the in-game ones read the world's light rig, which is not running here) --------------
function makeMats() {
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), byColor = new Map();
  const shaft = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const swap = root => root.traverse(o => {
    if (!o.isMesh || !o.material || o.userData.csMat) return;
    const m = o.material;
    if (m === LIT || (m.isMeshLambertMaterial && m.vertexColors)) o.material = lit;
    else if (m === GLOW || m.isMeshBasicMaterial) { o.userData.csMat = 1; return; }
    else if (m.isMeshLambertMaterial) {   // gear-visual colours, with the rarity glow kept as emissive
      const k = m.color.getHex() + ':' + (m.emissive ? m.emissive.getHex() : 0); let p = byColor.get(k);
      if (!p) { p = new THREE.MeshLambertMaterial({ color: m.color.getHex() }); if (m.emissive) { p.emissive.copy(m.emissive); p.emissiveIntensity = m.emissiveIntensity; } byColor.set(k, p); }
      o.material = p;
    }
    o.userData.csMat = 1; o.castShadow = true;
  });
  return { lit, glow, shaft, swap, dispose() { lit.dispose(); glow.dispose(); shaft.dispose(); for (const m of byColor.values()) m.dispose(); } };
}

// ---- sky dome ------------------------------------------------------------------------------------------------------------
function skyDome() {
  const u = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uStars: { value: 0 }, uDisc: { value: 0 }, uTime: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uTop, uHor, uBot, uSun, uSunDir; uniform float uStars, uDisc, uTime; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 c = h > 0.0 ? mix(uHor, uTop, pow(clamp(h * 1.4, 0.0, 1.0), 0.7)) : mix(uHor, uBot, clamp(-h * 4.0, 0.0, 1.0));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        c += uSun * (pow(s, 10.0) * 0.18 + pow(s, 80.0) * 0.35);
        if (uDisc > 0.5) c = mix(c, uSun * (uDisc > 1.5 ? 1.25 : 2.6), smoothstep(0.9988, 0.9993, s));
        if (uStars > 0.0) { vec3 q = floor(d * 260.0); float r = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          c += vec3(0.9, 0.95, 1.0) * step(0.9975, r) * uStars * (0.55 + 0.45 * sin(uTime * 2.0 + r * 90.0)) * smoothstep(0.02, 0.3, h); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u };
}

// ---- motes: one Points per scene, all motion in the shader ---------------------------------------------------------------
function motes(n) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(n * 4), pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 4; i++) seed[i] = hash(i * 1.37 + 0.11, i * 0.73);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const u = { uTime: { value: 0 }, uMode: { value: 0 }, uColor: { value: new THREE.Color() }, uBox: { value: new THREE.Vector3(26, 9, 18) }, uPx: { value: 300 }, uBurst: { value: 9 }, uB0: { value: new THREE.Vector3() }, uB1: { value: new THREE.Vector3() } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uMode, uPx, uBurst; uniform vec3 uBox, uB0, uB1; varying float vA; varying float vK;
      void main(){ vec3 s = aSeed.xyz; float t = uTime; vec3 p; float sz = 0.06; vA = 1.0; vK = 0.0;
        if (uMode < 0.5) { float h = mod(s.y * uBox.y + t * (0.5 + s.z * 0.9), uBox.y); p = vec3((s.x - 0.5) * uBox.x * 0.5 + sin(t * 0.9 + s.z * 20.0) * 0.35, h, -6.0 + s.z * 5.0); p.x += sin(h * 0.8 + s.x * 9.0) * 0.4; vA = (1.0 - h / uBox.y) * (0.6 + 0.4 * sin(t * 9.0 + s.x * 40.0)); sz = 0.05 + 0.04 * s.z; }
        else if (uMode < 1.5) { float h = uBox.y - mod(s.y * uBox.y + t * (0.6 + s.z * 0.6), uBox.y); p = vec3((s.x - 0.5) * uBox.x + sin(t * 0.7 + s.z * 30.0) * 0.5, h - 0.5, (s.z - 0.75) * uBox.z); sz = 0.04 + 0.05 * s.x; vA = 0.85; }
        else if (uMode < 2.5) { float w = mod(s.x * uBox.x * 1.6 + t * (7.0 + s.z * 6.0), uBox.x * 1.6) - uBox.x * 0.8; p = vec3(w, 0.4 + s.y * 6.0 + sin(t + s.z * 9.0) * 0.3, -2.0 - s.z * 12.0); sz = 0.08; vK = 1.0; vA = 0.32 * smoothstep(0.0, 3.0, uBox.x * 0.8 - abs(w)); }
        else if (uMode < 3.5) { p = vec3((s.x - 0.5) * uBox.x * 0.7 + sin(t * 0.4 + s.y * 30.0) * 0.8, 0.3 + s.y * 4.0 + sin(t * 0.7 + s.z * 20.0) * 0.4, -1.0 - s.z * 10.0); sz = 0.06; vA = pow(0.5 + 0.5 * sin(t * (1.5 + s.z * 2.0) + s.x * 50.0), 3.0); }
        else { float h = uBox.y - mod(s.y * uBox.y + t * (0.35 + s.z * 0.3), uBox.y); p = vec3((s.x - 0.5) * uBox.x + sin(t * 0.8 + s.z * 30.0) * 1.2, h - 0.5, (s.z - 0.8) * uBox.z); sz = 0.07; vA = 0.9; vK = 2.0 + fract(s.x * 7.0); }
        // the class flourish: motes thrown out from both characters, falling back, fading in 1.4 s
        if (uBurst < 1.6 && aSeed.w < 0.45) { vec3 c = aSeed.w < 0.225 ? uB0 : uB1; float a = s.x * 6.2832, e = s.y * 1.2 + 0.2, sp = 2.0 + s.z * 3.5, k = 1.0 - exp(-uBurst * 3.0);
          p = c + vec3(cos(a) * cos(e), sin(e) + 0.3, sin(a) * cos(e)) * sp * k * 0.9 - vec3(0.0, 1.4 * uBurst * uBurst, 0.0); vA = (1.0 - uBurst / 1.6) * 1.4; sz = 0.07; vK = 0.0; }
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * sz / max(0.5, -mv.z); }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; varying float vK;
      void main(){ vec2 q = gl_PointCoord - 0.5; float a;
        if (vK > 1.5) { float r = fract(vK) * 6.28; vec2 w = mat2(cos(r), -sin(r), sin(r), cos(r)) * q; a = step(abs(w.x), 0.42) * step(abs(w.y), 0.16); }
        else if (vK > 0.5) a = smoothstep(0.5, 0.0, abs(q.x) * 0.25 + abs(q.y) * 4.0);
        else a = smoothstep(0.5, 0.05, length(q));
        vec3 c = vK > 1.5 ? uColor * (0.6 + 0.6 * fract(vK * 3.7)) : uColor;
        gl_FragColor = vec4(c * a * vA, a * vA);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5;
  return { pts, u };
}

// ---- dioramas --------------------------------------------------------------------------------------------------------------
// b: lit boxes ('l'), glowing boxes ('g'), and parts that move ('a0', 'a1'...) built in their own frame
function jit(hexc, k, i) { const v = 1 + (hash(i * 3.1, k) - 0.5) * 0.18; const f = s => Math.max(0, Math.min(255, Math.round((hexc >> s & 255) * v))); return (f(16) << 16) | (f(8) << 8) | f(0); }
function ground(b, colA, colB, x0, x1, z0, z1, tile = 2, y = 0, seed = 1) {
  let i = 0; for (let x = x0; x < x1; x += tile) for (let z = z0; z < z1; z += tile) { const c = hash(x * 0.37 + seed, z * 0.53) > 0.5 ? colA : colB; b.box('l', x + tile / 2, y - 0.25 + hash(x, z + seed) * 0.04, z + tile / 2, tile, 0.5, tile, jit(c, seed, i++)); }
}
function pine(b, x, z, h, snow) {
  b.box('l', x, h * 0.12, z, 0.35, h * 0.24, 0.35, 0x3a2618);
  const L = 5; for (let k = 0; k < L; k++) { const t = k / L, w = (1 - t) * h * 0.42 + 0.3, y = h * 0.22 + t * h * 0.72; b.box('l', x, y, z, w, h * 0.16, w, jit(0x1f3a2c, k, x * 7 + z)); if (snow) b.box('l', x, y + h * 0.085, z, w * 0.8, 0.1, w * 0.8, 0xe6eef8); }
}
function bambooClump(b, x, z, n, h, seed) {
  for (let k = 0; k < n; k++) {
    const dx = (hash(seed + k, 1) - 0.5) * 1.4, dz = (hash(seed + k, 2) - 0.5) * 1.4, hh = h * (0.75 + hash(seed + k, 3) * 0.4), lean = (hash(seed + k, 4) - 0.5) * 0.08, c = jit(0x6a8a3a, k, seed);
    for (let y = 0; y < hh; y += 0.9) { b.box('l', x + dx + lean * y, y + 0.45, z + dz, 0.13, 0.88, 0.13, c); b.box('l', x + dx + lean * y, y + 0.9, z + dz, 0.16, 0.05, 0.16, 0xb8c070); }
    for (let j = 0; j < 4; j++) { const yy = hh * (0.62 + j * 0.1), s = j & 1 ? 1 : -1; b.box('l', x + dx + lean * yy + s * 0.35, yy, z + dz, 0.7, 0.04, 0.16, jit(0x7aa04a, j, seed + k), { rz: s * 0.35, ry: hash(k, j) * 2 }); }
  }
}
// a paper lantern: a glowing body between lacquered caps, dark ribs, a tassel; the cord up to the line above it
function lanternBox(b, x, y, z, col = 0xffb060, s = 1, cord = 0) {
  b.box('g', x, y, z, 0.34 * s, 0.44 * s, 0.34 * s, col, { flat: true }).box('g', x, y, z, 0.4 * s, 0.3 * s, 0.4 * s, col, { flat: true });
  for (const d of [-0.1, 0.1]) { b.box('l', x + d * s, y, z, 0.025 * s, 0.46 * s, 0.42 * s, 0x5a1a12); b.box('l', x, y, z + d * s, 0.42 * s, 0.46 * s, 0.025 * s, 0x5a1a12); }
  b.box('l', x, y + 0.26 * s, z, 0.28 * s, 0.07 * s, 0.28 * s, 0x2a1c14).box('l', x, y - 0.26 * s, z, 0.24 * s, 0.06 * s, 0.24 * s, 0x2a1c14).box('l', x, y - 0.38 * s, z, 0.04 * s, 0.18 * s, 0.04 * s, 0xc9402a);
  if (cord) b.box('l', x, y + 0.29 * s + cord / 2, z, 0.025, cord, 0.025, 0x2a2018);
}
function crate(b, x, z, s, y = 0) { b.box('l', x, y + s / 2, z, s, s, s, 0x8a5a32).box('l', x, y + s / 2, z, s * 1.02, s * 0.12, s * 1.02, 0x5a3a22).box('l', x, y + s / 2, z, s * 0.12, s * 1.01, s * 1.02, 0x5a3a22); }
function barrel(b, x, z, h = 1) { b.box('l', x, h / 2, z, 0.62, h, 0.62, 0x7a4a2a).box('l', x, h / 2, z, 0.7, h * 0.86, 0.5, 0x7a4a2a).box('l', x, h * 0.2, z, 0.66, 0.06, 0.66, 0x3a3a40).box('l', x, h * 0.8, z, 0.66, 0.06, 0.66, 0x3a3a40); }
function rock(b, x, z, s, col = 0x6a6a70) { b.box('l', x, s * 0.35, z, s, s * 0.7, s * 0.8, jit(col, 1, x + z), { ry: hash(x, z) * 2 }).box('l', x + s * 0.2, s * 0.6, z, s * 0.6, s * 0.5, s * 0.5, jit(col, 2, x - z), { ry: hash(z, x) * 2 }); }

function buildForge(b, A) {
  ground(b, 0x3a3634, 0x2e2a28, -16, 16, -8, 6, 2, 0, 3);
  for (let x = -15; x < 15; x += 2.2) for (let k = 0; k < 4; k++) b.box('l', x + (hash(x, k) - 0.5) * 1.2, 0.02, -7 + hash(k, x) * 12, 0.5, 0.06, 0.4, 0x4a2a1a);   // clay and soot
  for (let y = 0; y < 7; y += 0.5) { const off = (y * 2) & 1 ? 0.5 : 0; for (let x = -16 + off; x < 16; x += 1) b.box('l', x, y + 0.25, -7.6, 0.96, 0.46, 0.5, jit(0x6a3424, y * 10, x)); }   // brick wall
  for (const x of [-9, 9]) { b.box('l', x, 3.5, -7.1, 0.7, 7, 0.7, 0x4a2a1e); }   // pilasters
  b.box('l', 0, 1.6, -6, 4.4, 3.2, 2.4, 0x5a4a44).box('l', 0, 3.4, -6, 4.8, 0.4, 2.8, 0x3a302c).box('l', 0, 5.6, -6.6, 1.6, 4.2, 1.4, 0x4a3a34);   // furnace, hood, chimney
  b.box('l', 0, 3.9, -5.9, 3.6, 0.6, 2.2, 0x3a302c, { rx: 0.0 });
  b.box('g', 0, 1.25, -4.79, 2.0, 1.2, 0.05, 0xff7a24, { flat: true }).box('g', 0, 1.25, -4.85, 1.6, 0.9, 0.05, 0xffd070, { flat: true });   // the mouth
  for (let k = 0; k < 9; k++) b.box('g', -0.8 + k * 0.2, 0.62, -4.9 + hash(k) * 0.3, 0.18, 0.12, 0.18, k & 1 ? 0xff5a1a : 0xffa040, { flat: true });   // coals
  // anvil and its stump (left), workbench with tools (right), barrels, crates, a quench trough
  b.box('l', -5.4, 0.35, -2.6, 0.9, 0.7, 0.9, 0x5a3a24).box('l', -5.4, 0.85, -2.6, 0.5, 0.3, 0.4, 0x3a3e46).box('l', -5.4, 1.07, -2.6, 1.2, 0.16, 0.48, 0x4a4e56).box('l', -4.75, 1.07, -2.6, 0.3, 0.1, 0.3, 0x4a4e56);
  b.box('l', 5.6, 0.95, -3, 3, 0.14, 1.1, 0x6a4428); for (const x of [4.3, 6.9]) for (const z of [-3.4, -2.6]) b.box('l', x, 0.45, z, 0.14, 0.9, 0.14, 0x4a2e1a);
  b.box('l', 5.0, 1.1, -3.1, 0.6, 0.12, 0.2, 0x8e939c).box('l', 6.2, 1.12, -2.9, 0.24, 0.24, 0.24, 0xc9a24a).box('l', 6.6, 1.1, -3.2, 0.5, 0.1, 0.14, 0x6b4423);
  barrel(b, -7.6, -4.2, 1.1); barrel(b, -8.4, -3.2, 1.0); barrel(b, 8.3, -4.6, 1.1); crate(b, 7.6, -1.2, 0.9); crate(b, 7.9, -1.4, 0.6, 0.9); crate(b, -8.0, -0.6, 0.8);
  b.box('l', 3.2, 0.3, -4.6, 1.8, 0.6, 0.8, 0x4a4e56).box('l', 3.2, 0.58, -4.6, 1.6, 0.04, 0.6, 0x3a6a8a);
  // tool rack on the wall, chains from the beam, lanterns
  b.box('l', -3.6, 2.6, -7.25, 2.4, 0.12, 0.2, 0x5a3a24); for (let k = 0; k < 5; k++) b.box('l', -4.6 + k * 0.5, 2.2, -7.2, 0.08, 0.7, 0.06, k & 1 ? 0x8e939c : 0x6b4423);
  b.box('l', 0, 6.4, -2, 30, 0.4, 0.4, 0x3a2418); for (const x of [-6.5, 6.5]) { for (let y = 0; y < 5; y++) b.box('l', x, 6.1 - y * 0.22, -2, 0.06, 0.2, 0.06, 0x3a3a40); lanternBox(b, x, 4.8, -2); }
  // the big gear wheel on the wall (moves)
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; A[0].box('a0', Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0, 0.42, 0.42, 0.3, 0xb07a3a, { rz: a }); }
  A[0].box('a0', 0, 0, 0, 2.6, 2.6, 0.22, 0x8a5a2a).box('a0', 0, 0, 0.05, 0.6, 0.6, 0.3, 0x3a3a40); for (let k = 0; k < 4; k++) A[0].box('a0', 0, 0, 0.08, 0.2, 2.4, 0.12, 0x5a3a1e, { rz: k * PI / 4 });
  return [{ pos: [-6.2, 4.2, -7.1], spin: 0.25 }];
}
function buildSky(b, A) {
  // grassy cliff top with tufts, falling away at the back
  for (let x = -18; x < 18; x += 1.5) for (let z = -6; z < 6; z += 1.5) { const edge = z < -4.5 ? hash(x, z) * 0.8 : 0; b.box('l', x + 0.75, -0.3 - edge, z + 0.75, 1.5, 0.6, 1.5, jit(hash(x * 0.3, z) > 0.5 ? 0x6aa040 : 0x5a9238, 1, x * 9 + z)); b.box('l', x + 0.75, -1.6 - edge, z + 0.75, 1.5, 2, 1.5, jit(0x7a6a4a, 2, x + z)); }
  for (let k = 0; k < 120; k++) { const x = (hash(k, 1) - 0.5) * 34, z = -5.5 + hash(k, 2) * 11; if (Math.abs(x) < 1.6 && z > -2) continue; b.box('l', x, 0.12, z, 0.08, 0.24 + hash(k, 3) * 0.3, 0.08, jit(0x8ac05a, k, 3), { rz: (hash(k, 4) - 0.5) * 0.5 }); }
  for (let k = 0; k < 18; k++) { const x = (hash(k, 7) - 0.5) * 30, z = -4 + hash(k, 8) * 8; if (Math.abs(x) < 3) continue; b.box('l', x, 0.1, z, 0.14, 0.14, 0.14, [0xe8d24a, 0xe86a6a, 0xf2f0e8][k % 3]); }
  rock(b, -7.5, -3.5, 1.4, 0x8a8478); rock(b, 8.4, -2.6, 1.1, 0x8a8478);
  // windsock pole and flag (right), a parked bamboo glider (left)
  b.box('l', 6.6, 2.5, -3.6, 0.12, 5, 0.12, 0x6b4423);
  for (let k = 0; k < 5; k++) A[1].box('a1', 0.35 + k * 0.38, 0, 0, 0.38, 0.5 - k * 0.05, 0.05, k & 1 ? 0xe8dcc0 : 0xc9402a);
  b.box('l', -6.4, 0.5, -3.2, 3.6, 0.08, 0.08, 0xc9b07a, { ry: 0.3 }).box('l', -6.4, 0.9, -3.2, 0.08, 1.2, 0.08, 0xc9b07a).box('l', -6.4, 1.5, -3.2, 4.6, 0.05, 1.3, 0xd8cfb8, { ry: 0.3, rz: 0.06 }).box('l', -6.4, 1.52, -3.2, 4.4, 0.05, 0.12, 0xb8322a, { ry: 0.3, rz: 0.06 });
  // a floating island with a windmill far off, sea of clouds below the cliff
  for (let k = 0; k < 9; k++) { const w = 6 - k * 0.6; b.box('l', 14, 9 - k * 0.7, -42, w, 0.8, w * 0.8, k ? jit(0x7a6a4a, k, 5) : 0x6aa040); }
  b.box('l', 14, 10.6, -42, 1.0, 2.4, 1.0, 0xe8dcc0).box('l', 14, 12, -42, 1.3, 0.6, 1.3, 0xb8322a);
  for (let k = 0; k < 4; k++) A[2].box('a2', 0, 0, 0, 0.25, 2.4, 0.05, 0xe8dcc0, { rz: k * PI / 2 }).box('a2', 0, 1.0, 0.02, 0.5, 1.2, 0.03, 0xd8cfb8, { rz: k * PI / 2 });
  for (let k = 0; k < 7; k++) { const w = 4 - k * 0.5; b.box('l', -22, 6 - k * 0.5, -55, w, 0.6, w * 0.8, k ? jit(0x7a6a4a, k, 9) : 0x6aa040); }
  for (let k = 0; k < 40; k++) { const x = (hash(k, 11) - 0.5) * 120, z = -20 - hash(k, 12) * 60, s = 3 + hash(k, 13) * 6; b.box('l', x, -6 + hash(k, 14) * 1.5, z, s * 2, s * 0.5, s, 0xf4f8fc); b.box('l', x + s * 0.4, -5.4 + hash(k, 15), z, s, s * 0.5, s * 0.7, 0xffffff); }
  // drifting clouds overhead (moves)
  for (let k = 0; k < 10; k++) { const x = (hash(k, 21) - 0.5) * 70, y = 10 + hash(k, 22) * 8, z = -18 - hash(k, 23) * 30, s = 2 + hash(k, 24) * 3; A[3].box('a3', x, y, z, s * 2.2, s * 0.5, s, 0xffffff).box('a3', x + s * 0.5, y + s * 0.3, z, s * 1.2, s * 0.45, s * 0.8, 0xffffff); }
  return [{ pos: [6.6, 4.6, -3.6], flag: 1 }, { pos: [14, 11.6, -41.3], spin: 0.9 }, { pos: [0, 0, 0], drift: 0.8 }];
}
function buildSnow(b, A) {
  ground(b, 0xe8eef6, 0xd8e2ee, -18, 18, -18, 6, 2, 0, 5);
  for (let k = 0; k < 26; k++) { const x = (hash(k, 31) - 0.5) * 34, z = -3 - hash(k, 32) * 15; if (Math.abs(x) < 3.5 && z > -7) continue; pine(b, x, z, 3.5 + hash(k, 33) * 4, true); }
  for (const [x, z] of [[-9, -2], [10, -1.5], [-12, 1], [12, 2]]) pine(b, x, z, 4.5, true);
  rock(b, -6.8, -1.5, 1.2, 0x5a6270); rock(b, 7.4, -5.2, 1.6, 0x5a6270); b.box('l', -6.8, 0.85, -1.5, 1.0, 0.12, 0.7, 0xf0f4fa);
  // the hunters' camp: a hide tent, a fire ring with its glow, a stump target stuck with bolts
  b.box('l', 6.4, 0.9, -3.6, 2.4, 0.1, 2.6, 0x8a6a4a, { rz: 0.75 }).box('l', 5.0, 0.9, -3.6, 2.4, 0.1, 2.6, 0x7a5a3a, { rz: -0.75 }).box('l', 5.7, 1.8, -3.6, 0.12, 0.12, 2.8, 0x4a3020);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.box('l', 5.6 + Math.cos(a) * 0.55, 0.1, -3.2 + 0.0 + Math.sin(a) * 0.55 + 0.0, 0.3, 0.2, 0.3, 0x5a5a60); }
  b.box('g', 5.6, 0.35, -3.2, 0.5, 0.5, 0.5, 0xff8a3a, { flat: true }).box('g', 5.6, 0.6, -3.2, 0.25, 0.4, 0.25, 0xffd080, { flat: true });
  b.box('l', -5.6, 0.45, -4.4, 0.9, 0.9, 0.9, 0x6a4a2a).box('l', -5.6, 0.92, -4.4, 0.8, 0.06, 0.8, 0xc9a070);
  for (let k = 0; k < 3; k++) b.box('l', -5.4 + k * 0.15, 0.6 + k * 0.1, -3.9, 0.04, 0.04, 0.6, 0x3a2a1e, { rx: 0.2 }).box('l', -5.4 + k * 0.15, 0.62 + k * 0.1, -3.62, 0.1, 0.1, 0.04, 0xe8dcc0);
  return [];
}
function buildBamboo(b, A) {
  ground(b, 0x4a5a32, 0x56663a, -18, 18, -18, 6, 2, 0, 7);
  for (let z = -16; z < 4; z += 1.1) b.box('l', (hash(z, 1) - 0.5) * 0.3, 0.03, z, 1.2 + hash(z, 2) * 0.3, 0.08, 0.9, jit(0x8a8a80, 1, z * 7));   // stone path
  for (let k = 0; k < 22; k++) { const s = k & 1 ? 1 : -1, x = s * (4.4 + hash(k, 41) * 10), z = -1 - hash(k, 42) * 15; bambooClump(b, x, z, 3 + Math.floor(hash(k, 43) * 3), 6 + hash(k, 44) * 5, k * 13); }
  bambooClump(b, -11, 2, 4, 9, 77); bambooClump(b, 11.5, 1.5, 4, 9, 91);
  // a small gate at the end of the path, a stone lantern by it
  for (const x of [-1.6, 1.6]) b.box('l', x, 1.8, -12, 0.35, 3.6, 0.35, 0x7a1d16);
  b.box('l', 0, 3.4, -12, 4.4, 0.3, 0.5, 0x7a1d16).box('l', 0, 3.85, -12, 5.2, 0.25, 1.1, 0x3a3030).box('l', 0, 4.05, -12, 4.4, 0.2, 0.9, 0x3a3030).box('l', 0, 2.8, -12, 3.6, 0.18, 0.3, 0x7a1d16);
  for (const s of [-1, 1]) b.box('l', s * 2.6, 3.95, -12, 0.6, 0.18, 1.0, 0x3a3030, { rz: s * 0.35 });
  b.box('l', 3.4, 0.4, -9, 0.5, 0.8, 0.5, 0x8a8a84).box('l', 3.4, 0.95, -9, 0.8, 0.3, 0.8, 0x8a8a84).box('g', 3.4, 0.95, -9, 0.45, 0.22, 0.85, 0xffd090, { flat: true }).box('l', 3.4, 1.25, -9, 1.0, 0.2, 1.0, 0x7a7a74);
  rock(b, -5.8, -1.2, 1.0, 0x7a7a6a); b.box('l', -5.8, 0.78, -1.2, 0.9, 0.06, 0.6, 0x5a8a3a);
  // shafts of morning light through the grove (glowing, faint)
  for (let k = 0; k < 6; k++) b.box('sh', -9 + k * 3.6 + hash(k, 5), 5, -8 - hash(k, 6) * 5, 0.9, 14, 0.05, 0x2a2418, { flat: true, rz: -0.45 });
  return [];
}
function buildLantern(b, A) {
  for (let x = -16; x < 16; x += 0.6) b.box('l', x + 0.3, -0.1, 1.2, 0.56, 0.2, 5.6, jit(0x6a4a2e, 3, x * 11));   // the dock's planks
  for (const x of [-12, -6, 6, 12]) b.box('l', x, -0.8, -1.4, 0.3, 1.6, 0.3, 0x3a2a1c);
  b.box('l', 0, -0.55, -25, 80, 0.1, 52, 0x0a1a26);   // the canal
  for (let k = 0; k < 24; k++) { const x = (hash(k, 51) - 0.5) * 36, z = -3 - hash(k, 52) * 12; b.box('g', x, -0.48, z, 0.12 + hash(k, 53) * 0.3, 0.02, 0.6 + hash(k, 54) * 1.4, k % 3 ? 0x3a2a18 : 0x1a3a34, { flat: true }); }   // light on the water
  // stilt houses across the water, lit windows
  for (let k = 0; k < 7; k++) { const x = -18 + k * 6 + hash(k, 61) * 2, z = -13 - hash(k, 62) * 3, w = 3.4 + hash(k, 63), h = 2.6 + hash(k, 64) * 1.5;
    for (const dx of [-w / 2 + 0.3, w / 2 - 0.3]) b.box('l', x + dx, 0.4, z, 0.25, 2, 0.25, 0x2a2018);
    b.box('l', x, 1.4 + h / 2, z, w, h, 2.4, jit(0x3a4a48, k, 7)).box('l', x, 1.5 + h + 0.4, z, w + 0.8, 0.3, 3.0, 0x1e2a2a).box('l', x, 1.5 + h + 0.75, z, w * 0.7, 0.4, 2.2, 0x1e2a2a);
    for (const [wx, on] of [[-0.22, 1], [0.22, k & 1]]) { if (!on) continue; const X = x + wx * w, Y = 1.4 + h * 0.55, Z = z + 1.22;   // a lit window: warm paper behind a dark lattice
      b.box('g', X, Y, Z, 0.6, 0.62, 0.02, wx < 0 ? 0xe8a050 : 0xc87838, { flat: true }).box('l', X, Y, Z + 0.02, 0.05, 0.66, 0.03, 0x1a1410).box('l', X, Y, Z + 0.02, 0.66, 0.05, 0.03, 0x1a1410).box('l', X, Y - 0.36, Z + 0.05, 0.76, 0.07, 0.12, 0x2a2018); } }
  // an arched bridge
  for (let k = 0; k <= 16; k++) { const t = k / 16, x = -8 + t * 16, y = 0.4 + Math.sin(t * PI) * 2.4; b.box('l', x, y, -8, 1.1, 0.25, 2.2, 0x5a4030); if (k % 4 === 0) b.box('l', x, y + 0.55, -7, 0.12, 0.9, 0.12, 0x3a2a1c); }
  // strings of lanterns, a workbench with a clockwork doll on the dock
  for (let k = 0; k < 9; k++) { const x = -10 + k * 2.5, y = 4.0 - Math.sin(k / 8 * PI) * 0.6; lanternBox(b, x, y, -4, k % 3 ? 0xff6a30 : 0xffa848, 0.9, 4.9 - y); }
  b.box('l', 0, 4.9, -4, 26, 0.04, 0.04, 0x2a2018);
  b.box('l', -6.4, 0.85, -0.4, 2.4, 0.12, 1.0, 0x5a3a24); for (const x of [-7.4, -5.4]) b.box('l', x, 0.4, -0.4, 0.12, 0.8, 0.9, 0x3a2a1c);
  b.box('l', -6.8, 1.25, -0.5, 0.36, 0.5, 0.3, 0x6a6f76).box('l', -6.8, 1.62, -0.5, 0.3, 0.26, 0.26, 0x8a8f96).box('g', -6.76, 1.64, -0.36, 0.08, 0.06, 0.02, 0x7fffd0, { flat: true }).box('g', -6.86, 1.64, -0.36, 0.08, 0.06, 0.02, 0x7fffd0, { flat: true });
  for (let k = 0; k < 4; k++) b.box('l', -5.8 + k * 0.22, 1.0, -0.3, 0.16, 0.16, 0.06, 0xc9a24a, { rz: k });
  lanternBox(b, 7.0, 0.95, -0.6, 0xffb060, 1.1); b.box('l', 7.0, 0.35, -0.6, 0.12, 0.7, 0.12, 0x2a2018);
  // the little drone that hovers by the right character (moves)
  A[4].box('a4', 0, 0, 0, 0.5, 0.22, 0.5, 0x6a6f76).box('a4', 0, 0.14, 0, 0.3, 0.1, 0.3, 0x8a8f96);
  for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) A[4].box('a4', x, 0.08, z, 0.42, 0.02, 0.06, 0x2a2420, { ry: x * z > 0 ? 0.7 : -0.7 });
  A[5].box('a5', 0, -0.02, 0.26, 0.16, 0.06, 0.02, 0x7fffd0, { flat: true });
  return [{ pos: [3.6, 2.6, -1.2], hover: 1 }];
}
const BUILD = { forge: buildForge, sky: buildSky, snow: buildSnow, bamboo: buildBamboo, lantern: buildLantern };

// ---- the stage -----------------------------------------------------------------------------------------------------------
export class Stage {
  constructor(canvas, { preset = 'med' } = {}) {
    this.preset = preset; this.low = preset === 'low';
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: !this.low, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = false;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1.25 : 2));
    if (!this.low) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
    // two material sets: one per lit scene. A material shared by two scenes with different lights is re-validated
    // (program key rebuilt) on every switch, which allocated ~70 kB a frame here
    this.mats = makeMats(); this.pMats = makeMats();
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.Fog(0, 10, 40);
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 500); this.cam.rotation.order = 'YXZ';
    this.sky = skyDome(); S.add(this.sky.mesh);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1); S.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xffffff, 1); this.key.position.set(-4, 8, 6); S.add(this.key, this.key.target);
    if (!this.low) { const sc = this.key.shadow; sc.mapSize.set(1024, 1024); sc.camera.left = -7; sc.camera.right = 7; sc.camera.top = 5; sc.camera.bottom = -1; sc.camera.near = 1; sc.camera.far = 30; sc.bias = -0.0008; sc.normalBias = 0.02; this.key.castShadow = true; }
    this.rim = new THREE.DirectionalLight(0xffffff, 1); this.rim.position.set(0, 4, -8); S.add(this.rim);
    this.acc = new THREE.PointLight(0xffffff, 0, 16, 1.6); S.add(this.acc);
    this.cur = { ...SCENES.forge }; this.sceneId = null; this.dio = new Map(); this.anim = [];
    this.motes = motes(320); S.add(this.motes.pts);
    // blob shadows (all presets) under each character
    const blobMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45, depthWrite: false, map: blobTex() });
    this.hold = [0, 1].map(i => { const h = new THREE.Group(); S.add(h); const bl = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), blobMat); bl.rotation.x = -PI / 2; bl.position.y = 0.015; h.add(bl);
      return { g: h, av: null, dr: null, rot: 0, vel: 0, base: i ? -0.42 : 0.42, idle: 9, x: i ? 2.5 : -2.5, s: 1, t: hash(i + 3) * 9, gest: -1, gT: 0, next: 2.5 + i * 2.2, rise: 1, cls: null }; });
    this.blobMat = blobMat;
    // portraits: their own little scene and camera, one avatar per card, shared lights
    this.pScene = new THREE.Scene(); this.pCam = new THREE.PerspectiveCamera(24, 0.78, 0.1, 30);
    this.pHemi = new THREE.HemisphereLight(0xfff0e0, 0x302018, 1.1); this.pKey = new THREE.DirectionalLight(0xfff0dc, 2.2); this.pKey.position.set(2, 3, 4); this.pRim = new THREE.DirectionalLight(0xffffff, 1.8); this.pRim.position.set(-3, 2, -3);
    this.pScene.add(this.pHemi, this.pKey, this.pKey.target, this.pRim, this.pRim.target);
    this.pBack = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.ShaderMaterial({ uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } }, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uA, uB; varying vec2 vU; void main(){ float d = length(vU - vec2(0.5, 0.62)); gl_FragColor = vec4(mix(uA, uB, smoothstep(0.0, 0.65, d)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.pScene.add(this.pBack);
    this.cards = []; this.rects = new Float32Array(0); this.cardN = 0;
    this.oScene = new THREE.Scene(); this.oCam = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1); this.quads = []; this.rt = null; this.slotW = 0; this.slotH = 0; this.rr = 0; this.flip = 0;
    this.qMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false });
    this.t = 0; this.dip = 1; this.pending = null; this.burst = 9; this.w = 1; this.h = 1; this.stats = { calls: 0, tris: 0 };
    this._v = new THREE.Vector3(); this._c = new THREE.Color();
  }
  // ---- layout: where the characters stand, from the free space beside the panel (CSS px) --------------------------------
  setLayout(L) {
    const r = this.r; this.w = L.w; this.h = L.h; r.setSize(L.w, L.h, false);
    const cam = this.cam, t = Math.tan(cam.fov * PI / 360); cam.aspect = L.w / L.h; cam.updateProjectionMatrix();
    const o = this.oCam; o.left = 0; o.right = L.w; o.top = 0; o.bottom = L.h; o.updateProjectionMatrix();   // CSS pixels, y down
    // feet just above the carousel, head below the top bar; the height shrinks until a character fits beside the panel
    const sideW = Math.max(40, Math.min(L.panelL, L.w - L.panelR)), toN = y => 1 - 2 * y / L.h;
    const phone = L.h < 520, free = L.carTop - L.topH;
    let headY = L.topH + free * (phone ? 0.1 : 0.15), feetY = L.carTop - (phone ? 30 : Math.max(40, L.h * 0.06));
    for (let k = 0; k < 16; k++) { const pxPerM = (feetY - headY) / 2.15; if (pxPerM * 1.6 <= sideW * 0.92) break; headY += (feetY - headY) * 0.07; }
    const fN = toN(feetY), hN = toN(headY), H = 2.15, d = H / (t * (hN - fN)), cy = -fN * d * t;
    cam.position.set(0, cy, d); cam.rotation.set(0, 0, 0); this.d = d;
    const xl = (L.panelL / 2) / L.w * 2 - 1, xr = ((L.panelR + L.w) / 2) / L.w * 2 - 1;
    this.hold[0].x = xl * d * t * cam.aspect; this.hold[1].x = xr * d * t * cam.aspect;
    for (const h of this.hold) { h.g.position.set(h.x, 0, 0); }
    // the whole diorama sits relative to the camera's distance so wide and narrow screens frame it alike
    this.motes.u.uPx.value = L.h * r.getPixelRatio() / (2 * t);
    if (this.key.castShadow) { const s = this.key.shadow.camera, X = Math.max(Math.abs(this.hold[0].x), Math.abs(this.hold[1].x)) + 1.5; s.left = -X; s.right = X; s.updateProjectionMatrix(); }
    if (this.sceneId) this.applyScene(this.sceneId);   // fog distances follow the camera distance
  }
  // ---- the scene of a class --------------------------------------------------------------------------------------------
  diorama(id) {
    let D = this.dio.get(id); if (D) return D;
    const b = new Boxes(), A = [0, 1, 2, 3, 4, 5].map(() => new Boxes());
    const spec = BUILD[id](b, A) || [], g = new THREE.Group(), lit = b.geo('l'), gl = b.geo('g');
    if (lit) { const m = new THREE.Mesh(lit, this.mats.lit); m.receiveShadow = !this.low; g.add(m); }
    if (gl) g.add(new THREE.Mesh(gl, this.mats.glow));
    const sh = b.geo('sh'); if (sh) { const m = new THREE.Mesh(sh, this.mats.shaft); m.renderOrder = 4; g.add(m); }   // light shafts: added, never occluding
    const anim = [];
    A.forEach((bx, i) => {
      const lg = bx.geo('a' + i); if (!lg) return; const m = new THREE.Mesh(lg, i === 5 ? this.mats.glow : this.mats.lit);
      if (i === 5) { anim[anim.length - 1].m.add(m); return; }   // the drone's eye rides on the drone
      const s = spec.shift() || {}; if (s.pos) m.position.fromArray(s.pos); m.castShadow = !this.low; g.add(m); anim.push({ m, ...s });
    });
    g.visible = false; this.scene.add(g); D = { g, anim }; this.dio.set(id, D); return D;
  }
  applyScene(id) {
    const C = SCENES[id] || SCENES.forge; this.cur = C;
    for (const [k, D] of this.dio) D.g.visible = k === id; this.anim = this.diorama(id).anim; this.diorama(id).g.visible = true;
    const u = this.sky.u; u.uTop.value.setHex(C.top); u.uHor.value.setHex(C.hor); u.uBot.value.setHex(C.bot); u.uSun.value.setHex(C.sun); u.uSunDir.value.fromArray(C.sunDir).normalize(); u.uStars.value = C.stars; u.uDisc.value = C.sunDisc;
    this.scene.fog.color.setHex(C.fog); this.scene.fog.near = C.fogN * this.d / 9; this.scene.fog.far = C.fogF * this.d / 9 + 10;
    this.hemi.color.setHex(C.sky); this.hemi.groundColor.setHex(C.gnd); this.hemi.intensity = C.hemiI;
    this.key.color.setHex(C.sun); this.key.intensity = C.sunI; this.key.position.set(C.sunDir[0] * 10, C.sunDir[1] * 10, C.sunDir[2] * 10 + 2);
    this.rim.color.setHex(C.rim); this.rim.intensity = C.rimI;
    this.acc.color.setHex(C.acc || 0); this.acc.intensity = C.accI; this.acc.position.fromArray(C.accP);
    const mu = this.motes.u; mu.uMode.value = C.mote; mu.uColor.value.setHex(C.moteC); this.motes.pts.geometry.setDrawRange(0, C.moteN);
    this.r.setClearColor(C.bot, 1);
  }
  // ---- the two showcase characters -------------------------------------------------------------------------------------
  // spec: { cls, look, left: { t5, equip, held }, right: { ... } }; swap: dip the light and raise the new pair
  show(spec, swap = true) {
    const scene = sceneOf(spec.cls);
    const go = () => {
      if (scene !== this.sceneId) { this.sceneId = scene; this.applyScene(scene); }
      for (let i = 0; i < 2; i++) this.dress(this.hold[i], spec.cls, spec.look, i ? spec.right : spec.left);
      for (const h of this.hold) { h.rise = 0; h.rot = 0; h.vel = 0; h.idle = 9; }
    };
    if (!swap || this.sceneId === null) { go(); this.dip = 1; return; }
    this.pending = go; this.dip = 0;
  }
  dress(h, cls, look, o = {}) {
    if (!h.av) { h.av = new Avatar(cls || 'none', look); h.dr = new Dresser(h.av); h.g.add(h.av.root); }
    h.av.setLook(look); h.av.setTier5(!!o.t5); h.dr.set(o.equip || {}, o.held || 0, cls || 'none'); h.cls = cls;
    this.mats.swap(h.av.root);
  }
  setLook(look) { for (const h of this.hold) if (h.av) h.av.setLook(look); }
  flourish() { this.burst = 0; }
  drag(side, dx) { const h = this.hold[side]; if (!h) return; h.vel = dx * 0.012; h.rot += dx * 0.012; h.idle = 0; }
  // ---- carousel portraits ----------------------------------------------------------------------------------------------
  // list: [{ cls, look, t5, equip, held } | null (a card with no portrait)]
  setCards(list) {
    for (const c of this.cards) if (c) { this.pScene.remove(c.av.root); c.dr.clear(); }
    this.cards = list.map((s, i) => {
      if (!s) return null;
      const av = new Avatar(s.cls || 'none', s.look), dr = new Dresser(av); av.setTier5(!!s.t5); dr.set(s.equip || {}, s.held || 0, s.cls || 'none');
      av.root.position.set(i * 6, 0, 0); this.pScene.add(av.root); this.pMats.swap(av.root);
      return { av, dr, pos: [i * 6, 0, 0], col: hex(CLASSES[s.cls] ? CLASSES[s.cls].color : '#b9a98d'), t: hash(i * 7.7) * 9, lit: 0.6 };
    });
    this.cardN = list.length; this.rects = new Float32Array(list.length * 5); this.atlas();
  }
  // Portraits live in one atlas texture: one card is re-rendered per frame (the selected one every other frame, the rest
  // in turn), and the screen pass draws each card as a quad. Six live portraits cost one small render a frame, not six.
  setCardSize(w, h) { const pr = this.r.getPixelRatio(), W = Math.ceil(w * pr), H = Math.ceil(h * pr); if (W === this.slotW && H === this.slotH) return; this.slotW = W; this.slotH = H; this.atlas(); }
  atlas() {
    for (const q of this.quads) { this.oScene.remove(q); q.geometry.dispose(); }
    this.quads.length = 0; if (this.rt) { this.rt.dispose(); this.rt = null; }
    const n = this.cardN, W = this.slotW, H = this.slotH; if (!n || !W || !H) return;
    this.rt = new THREE.WebGLRenderTarget(W * n, H, { type: THREE.HalfFloatType, depthBuffer: true }); this.rt.scissorTest = true;
    this.qMat.map = this.rt.texture; this.qMat.needsUpdate = true;
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / n);
      const q = new THREE.Mesh(g, this.qMat); q.visible = false; q.frustumCulled = false; q.userData.fresh = true; this.oScene.add(q); this.quads.push(q);
    }
  }
  renderCard(i, dt) {
    const c = this.cards[i], R = this.rects, r = this.r; if (!c) return;
    c.lit = ease(c.lit, R[i * 5 + 4], dt, 8); c.t += dt;
    const av = c.av; if (!this.freeze) av.update(dt, c.pos, PI / 2 - 0.14 * Math.sin(c.t * 0.25), 0, 0, 0); breathe(av, c.t, 0.6); c.dr.update(dt, false);
    const L = 0.45 + 0.75 * c.lit; this.pHemi.intensity = 1.0 * L; this.pKey.intensity = 2.1 * L; this.pRim.color.setHex(c.col); this.pRim.intensity = 2.6 * L;
    const cam = this.pCam; cam.aspect = this.slotW / this.slotH; cam.position.set(i * 6 + 0.05, 1.5, 3.1); cam.lookAt(i * 6, 1.36, 0); cam.updateProjectionMatrix();
    this.pKey.position.set(i * 6 + 2, 3, 4); this.pKey.target.position.set(i * 6, 1.2, 0); this.pRim.position.set(i * 6 - 3, 2.4, -3); this.pRim.target.position.set(i * 6, 1.3, 0);
    const bu = this.pBack.material.uniforms; this._c.setHex(c.col).multiplyScalar(0.18 + 0.32 * c.lit); bu.uA.value.copy(this._c); bu.uB.value.setHex(0x0c0806); this.pBack.position.set(i * 6, 1.3, -1.4);
    const rt = this.rt; rt.viewport.set(i * this.slotW, 0, this.slotW, this.slotH); rt.scissor.copy(rt.viewport);
    r.setRenderTarget(rt); r.clear(); r.render(this.pScene, cam); r.setRenderTarget(null);
    this.quads[i].userData.fresh = false;
  }
  // rects: x, y, w, h (CSS px, top-left), lit 0..1 for each card; written by the UI only when the cards move
  cardRect(i, x, y, w, h, lit) { const R = this.rects, k = i * 5; R[k] = x; R[k + 1] = y; R[k + 2] = w; R[k + 3] = h; R[k + 4] = lit; }
  // ---- per frame -------------------------------------------------------------------------------------------------------
  frame(dt) {
    this.t += dt; const t = this.t, C = this.cur;
    // the light dips while the scene and the characters swap, then comes back
    if (this.dip < 1) { const was = this.dip; this.dip = Math.min(1, this.dip + dt / 0.55); if (was < 0.5 && this.dip >= 0.5 && this.pending) { const p = this.pending; this.pending = null; p(); } }
    const dipK = 1 - 0.8 * Math.sin(this.dip * PI);
    this.r.toneMappingExposure = C.exp * dipK;
    this.burst = Math.min(9, this.burst + dt);
    this.sky.u.uTime.value = t; const mu = this.motes.u; mu.uTime.value = t; mu.uBurst.value = this.burst;
    mu.uB0.value.set(this.hold[0].x, 1.1, 0.3); mu.uB1.value.set(this.hold[1].x, 1.1, 0.3);
    if (C.accI) this.acc.intensity = C.accI * (0.85 + 0.1 * Math.sin(t * 13) + 0.06 * Math.sin(t * 31.7) + (this.burst < 0.5 ? 1.2 * (1 - this.burst / 0.5) : 0));
    for (const a of this.anim) {
      if (a.spin) a.m.rotation.z = t * a.spin;
      if (a.flag) { a.m.rotation.y = 0.3 + Math.sin(t * 1.7) * 0.25; a.m.scale.y = 1 + Math.sin(t * 6) * 0.06; }
      if (a.drift) a.m.position.x = Math.sin(t * 0.02 * a.drift) * 12;
      if (a.hover) { const h1 = this.hold[1]; a.m.position.set(h1.x + 1.1, 2.4 + Math.sin(t * 2.1) * 0.12, -0.9); a.m.rotation.y = Math.sin(t * 0.7) * 0.6; }
    }
    if (!this.freeze) for (let i = 0; i < 2; i++) this.pose(this.hold[i], dt, i);
    // draw: the stage full screen, then the cards
    const r = this.r; let calls = 0, tris = 0;
    r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); r.clear(); r.render(this.scene, this.cam); calls += r.info.render.calls; tris += r.info.render.triangles;
    // the cards: every card's clock runs, one portrait is redrawn (any never drawn first), then all quads go on top
    const R = this.rects, n = this.cards.length, on = !this.cardsOff && this.rt;
    for (let i = 0; i < n; i++) if (this.cards[i]) this.cards[i].acc = (this.cards[i].acc || 0) + dt;
    if (on) {
      let sel = -1, best = -1; for (let i = 0; i < n; i++) if (this.cards[i] && R[i * 5 + 4] > best) { best = R[i * 5 + 4]; sel = i; }
      let k = -1; for (let i = 0; i < n; i++) if (this.cards[i] && this.quads[i].userData.fresh) { k = i; break; }
      if (k < 0) { this.flip ^= 1; if (this.flip && sel >= 0) k = sel; else for (let j = 0; j < n; j++) { this.rr = (this.rr + 1) % n; if (this.cards[this.rr] && this.rr !== sel) { k = this.rr; break; } } }
      if (k < 0) k = sel;
      if (k >= 0) { this.renderCard(k, Math.min(0.25, this.cards[k].acc)); this.cards[k].acc = 0; calls += r.info.render.calls; tris += r.info.render.triangles; }
    }
    for (let i = 0; i < this.quads.length; i++) {
      const q = this.quads[i], k = i * 5, w = R[k + 2], h = R[k + 3];
      q.visible = !!(on && this.cards[i] && w >= 4 && h >= 4 && !q.userData.fresh);
      if (q.visible) { q.position.set(R[k] + w / 2, R[k + 1] + h / 2, 0); q.scale.set(w, -h, 1); }
    }
    if (on) { r.render(this.oScene, this.oCam); calls += r.info.render.calls; }
    this.stats.calls = calls; this.stats.tris = tris;
    if (r.info.programs.length !== this._np) { this._np = r.info.programs.length; fastSetters(r); }
  }
  pose(h, dt, side) {
    if (!h.av) return;
    h.rise = Math.min(1, h.rise + dt / 0.7); const e = 1 - Math.pow(1 - h.rise, 3);
    h.idle += dt; if (Math.abs(h.vel) > 1e-4) { h.rot += h.vel; h.vel *= Math.pow(0.04, dt); }
    if (h.idle > 3.5) h.rot = ease(h.rot, 0, dt, 1.6);   // back to facing the panel after a while
    const spin = (1 - e) * (side ? -1 : 1) * 1.6;
    h.g.rotation.y = h.base + h.rot + spin; h.g.position.y = -0.35 * (1 - e); h.g.scale.setScalar(0.92 + 0.08 * e);
    h.t += dt; const av = h.av;
    av.update(dt, ZERO, PI / 2, 0, 0, 0);
    breathe(av, h.t, 1);
    // a small gesture every few seconds: lift the tool, look out, roll the shoulders, a salute
    h.next -= dt; if (h.gest < 0 && h.next <= 0) { h.gest = Math.floor(hash(h.t, side) * 4); h.gT = 0; }
    if (h.gest >= 0) { h.gT += dt; const D = 2.6, u = h.gT / D, w = sm(0, 0.22, u) * (1 - sm(0.72, 1, u)); gesture(av, h.gest, w, h.gT); if (u >= 1) { h.gest = -1; h.next = 4 + hash(h.t * 3.3, side) * 4; } }
    h.dr.update(dt, false);
  }
  // Everything this renderer drew gets a 'dispose' event, shared pieces too (avatar outfits, gear materials, LIT): the
  // renderer hangs a listener on each object it uploads, and a listener left on a module-level object keeps the whole
  // closed screen (renderer, canvas, DOM) alive. The event only frees GPU copies; a later renderer uploads them again.
  dispose() {
    const objs = new Set(), tex = m => { for (const k in m) { const v = m[k]; if (v && v.isTexture) objs.add(v); } };
    for (const sc of [this.scene, this.pScene, this.oScene]) sc.traverse(o => {
      if (o.geometry) objs.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { objs.add(m); tex(m); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) objs.add(v); } }
    });
    for (const c of this.cards) if (c) c.dr.clear();
    for (const h of this.hold) if (h.dr) h.dr.clear();
    for (const D of this.dio.values()) D.g.traverse(o => { if (o.geometry) objs.add(o.geometry); });
    for (const o of objs) o.dispose();
    this.blobMat.map.dispose(); if (this.rt) this.rt.dispose();
    this.mats.dispose(); this.pMats.dispose(); this.qMat.dispose(); this.r.renderLists.dispose(); this.r.dispose(); this.r.forceContextLoss();
  }
}
const ZERO = [0, 0, 0];
// The matrix uniforms are set 3 times for every draw (modelView, model, normal). three.js's shared setters run deoptimised
// on this page (V8 reports them interpreted), and an interpreted read of each double allocates: ~300 B a draw, ~40 kB a
// frame with ~180 draws. The screen's own programs get small monomorphic setters with a Float64Array cache instead: the
// same compare-then-upload, exact values, nothing boxed. Anything that is not a Matrix3/4 goes to three's setter.
const F16 = new Float32Array(16), F9 = new Float32Array(9);
function setM4(gl, v) {
  const e = v.elements; if (e === undefined || e.length !== 16) return this.slow(gl, v);
  const c = this.cache; let same = true; for (let i = 0; i < 16; i++) if (c[i] !== e[i]) { same = false; break; }
  if (same) return; for (let i = 0; i < 16; i++) { c[i] = e[i]; F16[i] = e[i]; } gl.uniformMatrix4fv(this.addr, false, F16);
}
function setM3(gl, v) {
  const e = v.elements; if (e === undefined || e.length !== 9) return this.slow(gl, v);
  const c = this.cache; let same = true; for (let i = 0; i < 9; i++) if (c[i] !== e[i]) { same = false; break; }
  if (same) return; for (let i = 0; i < 9; i++) { c[i] = e[i]; F9[i] = e[i]; } gl.uniformMatrix3fv(this.addr, false, F9);
}
function fastSetters(r) {
  const walk = seq => { for (const u of seq) { if (u.seq) { walk(u.seq); continue; } if ('size' in u || u.slow) continue;
    const f = u.type === 0x8B5C ? setM4 : u.type === 0x8B5B ? setM3 : null; if (!f) continue;
    u.slow = u.setValue; u.cache = new Float64Array(u.type === 0x8B5C ? 16 : 9).fill(NaN); u.setValue = f; } };
  for (const p of r.info.programs) { const U = p.getUniforms && p.getUniforms(); if (U && U.seq) walk(U.seq); }
}
function breathe(av, t, k) {
  const b = Math.sin(t * 1.9);
  av.torso.rotation.x += 0.018 * b * k; av.armL.rotation.z -= 0.03 * (0.5 + 0.5 * b) * k; av.armR.rotation.z += 0.03 * (0.5 + 0.5 * b) * k;
  av.head.rotation.x -= 0.02 * b * k; av.head.rotation.y += 0.12 * Math.sin(t * 0.37) * k; av.hips.rotation.z = 0.02 * Math.sin(t * 0.5) * k;
}
function gesture(av, g, w, t) {
  if (w <= 0) return;
  if (g === 0) { av.armR.rotation.x -= 2.0 * w; av.armR.rotation.z += 0.25 * w; av.foreR.rotation.x -= 0.5 * w; av.torso.rotation.y -= 0.15 * w; av.head.rotation.x -= 0.2 * w; }   // lift the tool high
  else if (g === 1) { av.armL.rotation.x -= 2.3 * w; av.armL.rotation.z += 0.55 * w; av.foreL.rotation.x -= 1.6 * w; av.head.rotation.y += 0.45 * w * Math.sin(t * 1.3); av.head.rotation.x -= 0.12 * w; }   // shade the eyes and look out
  else if (g === 2) { const s = Math.sin(t * 5); av.armL.rotation.z -= 0.25 * w * s; av.armR.rotation.z += 0.25 * w * s; av.torso.rotation.z = 0.06 * w * s; av.head.rotation.z = -0.08 * w * s; }   // roll the shoulders
  else { av.armR.rotation.x -= 1.3 * w; av.armR.rotation.y += 0.9 * w; av.foreR.rotation.x -= 1.1 * w; av.torso.rotation.x += 0.12 * w; av.head.rotation.x += 0.18 * w; }   // a salute, hand to chest, a small bow
}
function blobTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
// what a class wears at the start (class-preview.js) and at job tier 5 (the same pieces, legendary: glowing trims and the ring)
export function gearOf(cls, t5) {
  const look = CLASS_LOOK[cls]; if (!look) return { equip: {}, held: 0 };
  const eq = {}; for (const k of look.equip) { const [slot, key] = k.includes(':') ? k.split(':') : [null, k], id = ITEM[key]; if (id === undefined) continue; eq[slot || ({ head: 'head', chest: 'chest', legs: 'legs', feet: 'feet', hands: 'hands', belt: 'belt' }[key.split('_')[0]] || 'chest')] = { id, n: 1, d: { r: t5 ? 4 : 0 } }; }
  return { equip: eq, held: ITEM[look.held] || 0 };
}
