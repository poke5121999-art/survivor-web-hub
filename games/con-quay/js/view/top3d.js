// Lắp một con quay hoàn chỉnh từ các part. Hệ toạ độ và dải cao của từng khe: xem đầu tệp kit.js.
//   buildTop({ core:'chu-tuoc', ring:[{id,tier,at}], disk:{id,tier}, joint:{id,tier}, tip:{id,tier}, spinDir:1|-1, mergeForBattle:true })
//   parts: Map khoá 'core' | 'disk' | 'joint' | 'tip' | 'ring<at>' -> { group, id, slot, at, tier, size }
//   mergeForBattle: true gộp mesh tĩnh theo vật liệu, chỉ giữ chuyển động của vòng (và opt.keepAnimated: tên khe hoặc id); 'all' gộp tất.
//   update(t, dt, state): state = { omega: rad/s (tự xoay spinGroup theo spinDir), half, dead, parts: { ring0: { mem, dead, out, flash } } }
//   explode(k) tách tầng; setBlur(k) mờ dần lưỡi sắc sang đĩa nhoè; setMerged(bool) đổi giữa bản gộp và bản rời.
import { THREE, MATS, Builder, mergeGeometries, sector, plate, polar, DEG, TAU, RING, kTrunk } from './kit.js';
import { buildPart, partSteps } from './parts3d.js';
import { PART } from '../data/parts.js';
import { shapeOf } from '../sim/shape.js';
import { BEASTS } from '../data/beasts.js';
import { ELEMENTS } from '../data/parts.js';

export const LIFT = { core: 0.55, disk: -0.35, joint: -0.65, tip: -0.95, ring: 0, socket: 0, frame: 0 };
const STATIC = new THREE.Matrix4();
/** Ô nhớ của part đưa cho phần hình: đọc như số (st.mem * 2) thì ra n, đọc theo khoá (st.mem.ammo) vẫn được. Để {} trần thì phép tính ra NaN và nhóm chuyển động biến mất. */
export class Mem { valueOf() { return this.n || 0; } }

/** Nhân ma trận vào hình học; ma trận lật gương thì đảo luôn chiều tam giác để pháp tuyến và mặt trước vẫn đúng. */
export function bake(geo, m) {
  const g = geo.clone().applyMatrix4(m);
  if (m.determinant() < 0) {
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
    else for (const at of Object.values(g.attributes)) {
      const a = at.array, n = at.itemSize;
      for (let i = 0; i < a.length; i += n * 3) for (let j = 0; j < n; j++) { const t = a[i + j]; a[i + j] = a[i + n + j]; a[i + n + j] = t; }
    }
  }
  return g;
}

/** Lật part vòng cho con quay quay ngược: mesh tĩnh lật thẳng trong hình học, nhóm chuyển động bọc trong nhóm lật. */
function mirror(g) {
  const m = new THREE.Matrix4().makeScale(1, 1, -1), wrap = new THREE.Group(); wrap.scale.z = -1;
  for (const c of [...g.children]) { if (c.isMesh) { const old = c.geometry; c.geometry = bake(old, m); old.dispose(); } else wrap.add(c); }
  if (wrap.children.length) g.add(wrap);
}

// Bản sao vật liệu của riêng một con quay: phần vòng tan dần theo lưới chấm khi uBlur tăng (không cần sắp xếp trong suốt).
function fadeMats(uBlur, all, uShine) {
  const out = new Map();
  return (src) => {
    if (!Object.values(MATS).includes(src)) return src;
    if (out.has(src)) return out.get(src);
    const m = src.clone(), key = src.customProgramCacheKey?.() || '';
    m.onBeforeCompile = (s, r) => {
      src.onBeforeCompile?.(s, r);
      s.uniforms.uBlur = uBlur;
      if (!all && src === MATS.glow) { // khối phát sáng gộp chung vẫn nhấp nháy riêng từng part
        s.uniforms.uShine = uShine;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; uniform float uShine[12];').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= uShine[int(aPart + .5)];');
      }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTop;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTop = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTop;\nuniform float uBlur;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (uBlur > 0.001${all ? '' : ' && vTop.y > -0.126 && dot(vTop.xz, vTop.xz) > 0.29'}) {
            float ig = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
            if (ig < uBlur * 1.02) discard;
          }`);
    };
    m.customProgramCacheKey = () => `top-${all ? 'a' : src === MATS.glow ? 'g' : 'r'}-${src.type}-${key}`;
    out.set(src, m);
    return m;
  };
}

export function socket(b) {
  const h = 30 * DEG - RING.gap / 2;
  b.add('matte', sector(RING.r0, 0.84, -h, h, { y: -0.1, h: 0.07, bevel: 0.015 }), '#232a36');
  b.add('metal', sector(0.80, 0.86, -h, h, { y: -0.1, h: 0.1, bevel: 0.014 }), '#4d5768');
  b.add('metal', sector(RING.r0, 0.56, -h, h, { y: -0.1, h: 0.1, bevel: 0.012 }), '#4d5768');
  const a = 0.022, c = 0.068, plus = [[-a, -c], [a, -c], [a, -a], [c, -a], [c, a], [a, a], [a, c], [-a, c], [-a, a], [-c, a], [-c, -a], [-a, -a]];
  b.add('metal', plate(plus, { y: -0.035, h: 0.018, bevel: 0.005, seg: 1 }), '#7f8da3', { at: [0.68, 0, 0] });
  for (const s of [-1, 1]) { const [x, z] = polar(0.68, s * 20 * DEG); b.add('metal', kTrunk(0.022, 0.026, 0.02, 8), '#69758a', { at: [x, -0.024, z] }); }
}
/** Vành gọn thay cho ổ trống lúc vào trận: con quay ít món nhìn thon, không lộ ổ rỗng. */
export function fairing(b, col) {
  const h = 30 * DEG; b.add('metal', sector(RING.r0, 0.635, -h, h, { y: -0.1, h: 0.13, bevel: 0.03 }), '#2c3442'); b.add('gloss', sector(0.6, 0.665, -h * 0.82, h * 0.82, { y: -0.055, h: 0.045, bevel: 0.012 }), col);
}
/** Đồ độ theo dáng: nhẹ thì vây gió xoè theo chiều quay, nặng thì vành thép bắt bu lông ôm gầm. */
export function trimOf(cls, col, hot, dir) {
  return (b) => {
    if (cls < 2) { const n = 3, len = cls ? 20 : 30; for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a0 = (i * 120 + 60 + dir * (k - 2) * len / 4 - len / 8) * DEG, r = 0.7 + k * (cls ? 0.05 : 0.075); b.add(k === 3 ? 'glow' : 'gloss', sector(0.6 + k * 0.03, r, a0, a0 + len / 4 * DEG * 1.05, { y: -0.165, h: 0.035, bevel: 0.008, n: 3 }), k === 3 ? hot : col); } return; }
    if (cls < 3) return;
    b.add('metal', sector(0.74, cls > 3 ? 1.09 : 1.01, 0, TAU - 0.0001, { y: -0.225, h: 0.095, bevel: 0.024, n: 72 }), '#3b4454'); b.add('gloss', sector(cls > 3 ? 1.03 : 0.955, cls > 3 ? 1.12 : 1.035, 0, TAU - 0.0001, { y: -0.205, h: 0.055, bevel: 0.018, n: 72 }), col);
    const n = cls > 3 ? 12 : 6; for (let i = 0; i < n; i++) { const [x, z] = polar(cls > 3 ? 1.0 : 0.93, (i + 0.5) * TAU / n); b.add('metal', kTrunk(0.034, 0.04, 0.045, 6), '#c3ccd8', { at: [x, -0.118, z] }); }
    if (cls > 3) for (let i = 0; i < 6; i++) b.add('metal', sector(1.02, 1.17, (i * 60 + 19) * DEG, (i * 60 + 41) * DEG, { y: -0.245, h: 0.15, bevel: 0.03, n: 6 }), '#5b6679');
  };
}
/** Món đã độ: hai cục chì kẹp mép, hoặc một hàng lỗ khoan viền sáng. */
export function modMark(m, size) {
  return (b) => { const n = size + 1; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n - 0.5) * size * 54 * DEG;
    if (m > 0) { // cục chì to kẹp hai mặt mép, đai vàng
      b.add('metal', new THREE.BoxGeometry(0.17, 0.2, 0.2), '#454c58', { at: [1.0, 0.03, 0], spin: a }); b.add('gloss', new THREE.BoxGeometry(0.184, 0.06, 0.212), '#e0a63a', { at: [1.0, 0.03, 0], spin: a }); b.add('metal', kTrunk(0.036, 0.036, 0.03, 6), '#dfe6ee', { at: [1.0, 0.14, 0], spin: a });
    } else { // lỗ khoan sâu, vành sáng, mép cháy cam
      const [x, z] = polar(0.88, a); b.add('metal', new THREE.TorusGeometry(0.078, 0.02, 8, 20), '#f2f6fb', { at: [x, 0.15, z], rot: [Math.PI / 2, 0, 0] }); b.add('matte', kTrunk(0.07, 0.07, 0.05, 18), '#020308', { at: [x, 0.13, z] }); b.add('glow', new THREE.TorusGeometry(0.062, 0.007, 6, 18), '#ff9a3d', { at: [x, 0.158, z], rot: [Math.PI / 2, 0, 0] });
    } } };
}
export function frame(b) {
  // Khung mang: cổ thép nối lõi với vòng, sáu gân nhỏ nằm đúng khe giữa các cung.
  b.add('metal', sector(0.43, 0.525, 0, TAU - 0.0001, { y: -0.12, h: 0.2, bevel: 0.015, n: 60 }), '#39424f');
  for (let i = 0; i < 6; i++) b.add('metal', sector(0.5, 0.8, -1.1 * DEG, 1.1 * DEG, { y: -0.11, h: 0.06, bevel: 0.006, n: 2 }), '#7c8899', { spin: i * 60 * DEG });
}

const whole = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
/** Dựng một mạch. */
export const buildTop = (spec, opt) => whole(topSteps(spec, opt));
/** Cũng con quay đó, nhả nhịp sau từng món và từng khối: chạy bằng spread() của gently.js. opt.ms: mỗi miếng dài bao lâu. */
export function* topSteps(spec, opt = {}) {
  const dir = spec.spinDir === -1 ? -1 : 1, wantMerge = opt.mergeForBattle ?? spec.mergeForBattle ?? false, freeze = wantMerge === 'all', keep = opt.keepAnimated ?? ['mui-bien-hinh'];
  const group = new THREE.Group(), spinGroup = new THREE.Group(), parts = new Map(), all = [], uBlur = { value: 0 };
  const matAll = fadeMats(uBlur, true), uShine = { value: new Array(12).fill(1) }, matRegion = fadeMats(uBlur, false, uShine), made = new Set();
  group.name = 'top'; group.add(spinGroup);
  const norm = (p) => (typeof p === 'string' ? { id: p, tier: 0 } : p);

  const put = (key, slot, g, o = {}) => {
    const rec = { key, group: g, slot, id: g.name, at: o.at ?? 0, size: o.size ?? 0, tier: o.tier ?? 0, angle: o.angle ?? 0, anim: g.userData.anim, statics: [], st: { mem: new Mem(), dead: false, out: false, flash: 0, half: false, dir } };
    g.rotation.y = -rec.angle;
    // Trong trận, cơ cấu nhỏ ở gầm (đĩa, khớp, mũi) không ai thấy khi quay: đóng băng vào bản gộp, trừ món được giữ trong keep.
    if (freeze || (wantMerge && ['disk', 'joint', 'tip'].includes(slot) && !keep.includes(g.name) && !keep.includes(slot))) { rec.anim?.(0.3, rec.st); rec.anim = null; g.updateMatrixWorld(true); g.traverse((m) => m.isMesh && rec.statics.push(m)); } else for (const c of g.children) if (c.isMesh) rec.statics.push(c);
    if (!opt.plain && (slot === 'ring' || slot === 'socket')) g.traverse((m) => { if (m.isMesh) { const n = matAll(m.material); if (n !== m.material) { made.add(n); m.material = n; } } });
    spinGroup.add(g); all.push(rec);
    if (slot !== 'socket' && slot !== 'frame') parts.set(key, rec);
    return rec;
  };
  // opt.make: lấy part đã dựng sẵn; opt.plain: giữ vật liệu chung (xưởng không cần mờ dần, đổi món khỏi dịch lại shader); opt.kit: nhớ khung, ổ, vây dùng lại
  const make = opt.make || buildPart, own = (name, fn, key) => { if (key && opt.kit) { let k = opt.kit.get(key); if (!k) { opt.kit.set(key, (k = own(name, fn))); k.traverse((m) => { if (m.isMesh) m.userData.keep = 1; }); } const c = k.clone(); c.name = name; return c; } const b = new Builder(0); fn(b); const g = b.build(); g.name = name; return g; };

  const mk1 = function* (id, tier, r) { if (!opt.make && opt.ms) return yield* partSteps(id, tier, opt.ms); const g = make(id, tier, r); yield; return g; };
  if (spec.core) put('core', 'core', yield* mk1(spec.core.startsWith?.('core-') ? spec.core : 'core-' + spec.core, spec.coreTier || 0));
  const shape = spec.shape || shapeOf(spec), pal0 = ELEMENTS[BEASTS[spec.core]?.el || 'thep'], pal = opt.team ? { ...pal0, color: opt.team, hot: opt.team } : pal0, used = new Array(6).fill(false);
  for (const r of spec.ring || []) {
    const size = PART[r.id]?.size || 1, g = yield* mk1(r.id, r.tier || 0, r); if (r.mod) { const mk = own('mark', modMark(r.mod, size)); for (const c of [...mk.children]) g.add(c); const q = r.mod > 0 ? 1.1 : 0.88; g.scale.set(q, r.mod > 0 ? 1.18 : 0.82, q); }
    for (let i = 0; i < size; i++) used[(r.at + i) % 6] = true;
    if (dir < 0 && !g.userData.mir) { mirror(g); g.userData.mir = 1; }
    put('ring' + r.at, 'ring', g, { at: r.at, size, tier: r.tier || 0, angle: (r.at + size / 2) * 60 * DEG });
  }
  for (const [i, u] of used.entries()) { yield; if (!u) put('socket' + i, 'socket', (wantMerge || (spec.holes && !spec.holes.includes(i)) ? own('socket', (b) => fairing(b, pal.color), 'fairing' + pal.color) : own('socket', socket, 'socket')), { at: i, size: 1, angle: (i + 0.5) * 60 * DEG }); }
  yield; put('frame', 'frame', own('frame', frame, 'frame')); yield; if (shape.cls !== 2) put('trim', 'frame', own('trim', trimOf(shape.cls, pal.color, pal.hot, dir), 'trim' + shape.cls + pal.color + dir));
  for (const slot of ['disk', 'joint', 'tip']) { const p = norm(spec[slot]); if (p) put(slot, slot, yield* mk1(p.id, p.tier || 0, undefined), { tier: p.tier || 0 }); yield; }

  // ── Bản gộp cho trận đấu: mọi mesh tĩnh dồn theo vật liệu, tối đa 5 lượt vẽ; nhóm chuyển động vẫn đứng riêng trong part.
  let merged = null, isMerged = false, exK = 0;
  const makeMerged = () => whole(mergeSteps()), mergeSteps = function* () {
    const bins = new Map();
    for (const [ri, rec] of all.entries()) {
      if (ri % 3 === 2) yield;
      rec.group.position.set(0, 0, 0); rec.group.updateMatrix();
      for (const m of rec.statics) {
        m.updateMatrix(); STATIC.copy(m.matrix);
        for (let p = m.parent; p && p !== spinGroup; p = p.parent) { p.updateMatrix(); STATIC.premultiply(p.matrix); }
        if (!bins.has(m.name)) bins.set(m.name, []);
        const g = bake(m.geometry, STATIC); g.morphAttributes = {};
        if (m.name === 'glow') g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(ri), 1));
        bins.get(m.name).push(g);
      }
    }
    const M = new THREE.Group(); M.name = 'merged';
    for (const [name, list] of bins) {
      yield;
      const mat = matRegion(MATS[name]); made.add(mat);
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); list.forEach((g) => g.dispose());
      mesh.name = name; mesh.castShadow = mesh.receiveShadow = name !== 'glow' && name !== 'glass'; if (name === 'glass') mesh.renderOrder = 2;
      M.add(mesh);
    }
    merged = M; spinGroup.add(merged);
  };
  const applyMerge = () => {
    const on = isMerged && exK < 0.0001;
    if (on && !merged) makeMerged();
    if (merged) merged.visible = on;
    for (const rec of all) for (const m of rec.statics) m.visible = !on;
  };
  const setMerged = (v) => { isMerged = v; applyMerge(); };

  const explode = (k) => {
    exK = k;
    for (const rec of all) {
      const push = rec.slot === 'ring' || rec.slot === 'socket' ? 0.12 * k : 0, [x, z] = polar(push, rec.angle);
      rec.group.position.set(x, LIFT[rec.slot] * k, z);
    }
    applyMerge();
  };

  // ── Nhoè chuyển động
  let blur = null, blurK = 0;
  /** Dựng sẵn đĩa nhoè, từng món một. */
  const blurSteps = function* () { if (blur) return; const b = yield* discFrom(all.filter((r) => r.slot === 'ring' || r.slot === 'socket')); if (blur) return b.geometry.dispose(); blur = b; blur.visible = false; spinGroup.add(blur); };
  const setBlur = (k) => {
    blurK = Math.min(1, Math.max(0, k)); uBlur.value = blurK;
    if (blurK > 0 && !blur) whole(blurSteps());
    if (blur) { blur.visible = blurK > 0.001; blur.material.opacity = Math.min(1, blurK * 1.15); }
    for (const r of all) if (r.slot === 'ring') for (const c of r.group.children) if (!c.isMesh) c.visible = blurK < 0.98;
  };

  const update = (t, dt = 0, state) => {
    if (state?.omega) spinGroup.rotation.y -= dir * state.omega * dt;
    for (const rec of all) {
      if (!rec.anim) continue;
      const st = rec.st, own = state?.parts?.[rec.key];
      st.dead = own?.dead ?? state?.dead ?? false; st.out = own?.out ?? false; st.flash = own?.flash ?? 0; st.half = state?.half ?? own?.half ?? false;
      if (own) for (const k in own) st[k] = own[k]; // mem, ammo, combo... của sim đi thẳng tới part
      st.omega = state?.omega || 0;
      rec.anim(t, st, dt);
    }
    if (isMerged) for (let i = 0; i < all.length; i++) for (const m of all[i].statics) if (m.userData.own && m.name === 'glow') uShine.value[i] = m.material.color.r;
    if (blur?.visible) blur.rotation.y = -spinGroup.rotation.y * 0.86; // vệt nhoè trôi chậm hơn hẳn thân nên không nhấp nháy
  };

  const dispose = () => {
    group.traverse((m) => { if (m.isMesh && !m.userData.keep) m.geometry.dispose(); });
    for (const m of made) m.dispose();
    blur?.material.dispose(); group.removeFromParent(); parts.clear(); all.length = 0;
  };
  if (wantMerge) { yield* mergeSteps(); setMerged(true); } // 'all': đóng băng cả nhóm chuyển động vào bản gộp, tối đa 5 lượt vẽ, dùng cho con quay ở xa
  return { shape, group, spinGroup, parts, explode, update, dispose, setBlur, blurSteps, setMerged, get blur() { return blurK; }, spec, spinDir: dir };
}

// Quét mọi tam giác của các part vòng vào lưới (bán kính × góc), lấy mặt trên cùng mỗi ô rồi trung bình quanh vòng.
function* discFrom(recs) {
  const NR = 26, NA = 90, R0 = 0.5, R1 = 1.16, N = NR * NA;
  const top = new Float32Array(N).fill(-9), col = new Float32Array(N * 3), glow = new Float32Array(N * 3), M = new THREE.Matrix4();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const root = recs[0]?.group.parent; root?.updateMatrixWorld(true);
  const inv = new THREE.Matrix4(); if (root) inv.copy(root.matrixWorld).invert();
  const each = []; for (const rec of recs) rec.group.traverse((m) => { if (m.isMesh && m.geometry.attributes.color) each.push([m, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)]); }); // lấy vị trí một lần: giữa các nhịp nghỉ con quay vẫn đang xoay
  for (const [m, Q] of each) {
    yield; M.copy(Q);
    const g = m.geometry, P = g.attributes.position, K = g.attributes.color, ix = g.index, isGlow = m.name === 'glow', w = m.name === 'glass' ? 0.6 : m.name === 'metal' ? 0.85 : 1;
    const n = ix ? ix.count : P.count;
    for (let i = 0; i < n; i += 3) {
      if (i % 1800 === 1797) yield; const id = [0, 1, 2].map((j) => (ix ? ix.getX(i + j) : i + j));
      for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(P, id[j]).applyMatrix4(M);
      const area = ab.subVectors(v[1], v[0]).cross(ac.subVectors(v[2], v[0])).length() / 2, s = Math.min(24, Math.max(1, Math.ceil(Math.sqrt(area) / 0.018)));
      for (let a = 0; a < s; a++) for (let b = 0; b < s - a; b++) {
        const p = (a + 1 / 3) / s, q = (b + 1 / 3) / s, o = 1 - p - q;
        const x = v[0].x * o + v[1].x * p + v[2].x * q, y = v[0].y * o + v[1].y * p + v[2].y * q, z = v[0].z * o + v[1].z * p + v[2].z * q;
        const ri = Math.floor((Math.hypot(x, z) - R0) / (R1 - R0) * NR); if (ri < 0 || ri >= NR) continue;
        const c = ri * NA + Math.min(NA - 1, Math.floor((Math.atan2(z, x) / TAU + 0.5) * NA)); if (y <= top[c]) continue;
        top[c] = y;
        for (let j = 0; j < 3; j++) { const k = [K.getX, K.getY, K.getZ][j]; const e = k.call(K, id[0]) * o + k.call(K, id[1]) * p + k.call(K, id[2]) * q; col[c * 3 + j] = isGlow ? 0 : e * w; glow[c * 3 + j] = isGlow ? e : 0; }
      }
    }
  }
  // Trung bình màu hay ra xám bùn: đẩy bão hoà lên để còn nhận ra hệ của con quay.
  const vivid = (c) => { const l = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.max(0, l + (v - l) * 1.55) * 0.9); };
  const rows = [];
  for (let r = 0; r < NR; r++) {
    let n = 0, y = 0; const c = [0, 0, 0], e = [0, 0, 0];
    for (let a = 0; a < NA; a++) { const i = r * NA + a; if (top[i] < -5) continue; n++; y += top[i]; for (let j = 0; j < 3; j++) { c[j] += col[i * 3 + j]; e[j] += glow[i * 3 + j]; } }
    if (n) rows.push({ r: R0 + (r + 0.5) / NR * (R1 - R0), y: y / n, cov: n / NA, c: vivid(c.map((q) => q / n)), e: e.map((q) => q / n * 0.8) });
  }
  return discMesh(rows);
}
/** Đĩa nhoè từ các vành đã tính: { r, y, cov, c: màu, e: phát sáng }. seg, mat: bậc nhẹ dùng ít đoạn và vật liệu riêng. */
export function discMesh(rows, SEG = 96, own) {
  if (!rows.length) rows.push({ r: 0.52, y: 0, cov: 0, c: [0.3, 0.3, 0.3], e: [0, 0, 0] }, { r: 0.9, y: 0, cov: 0, c: [0.3, 0.3, 0.3], e: [0, 0, 0] });
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < rows.length - 1; i++) rows[i].y = (rows[i - 1].y + rows[i].y * 2 + rows[i + 1].y) / 4;
  // Mặt đĩa gần phẳng, hơi gồ ở giữa vành rồi vát xuống ở mép. Giữ nguyên chiều cao từng món thì mép ngoài vểnh lên thành cái tô.
  { let w = 0, y = 0; for (const q of rows) { w += q.cov * q.r; y += q.y * q.cov * q.r; } y = w ? y / w : 0; const A = rows[0].r, B = rows[rows.length - 1].r - A || 1; for (const q of rows) { const u = (q.r - A) / B, t = Math.max(0, (u - 0.72) / 0.28); q.y = y + (q.y - y) * 0.22 + 0.035 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.1)) - 0.075 * t * t; } }
  const last = rows[rows.length - 1], rim = rows.filter((q) => q.cov > 0.5).pop() || last;
  // Thành ngoài: kéo mép xuống đáy vòng để nhìn ngang vẫn thấy khối, không phải tờ giấy.
  const skirt = [0.35, 0.7, 1].map((k) => ({ ...rim, r: rim.r + 0.012 - 0.05 * k * k, y: rim.y + (-0.1 - rim.y) * k, cov: 0.95 * (1 - k * 0.25), wall: 1 }));
  rows[rows.length - 1].cov *= 0.4;
  const pos = [], nor = [], clr = [], glo = [], idx = [];
  const strip = (list, base) => {
    list.forEach((q, i) => {
      const a = list[Math.max(0, i - 1)], b = list[Math.min(list.length - 1, i + 1)], dr = b.r - a.r, dy = b.y - a.y, l = Math.hypot(dr, dy) || 1, nr = q.wall ? 1 : -dy / l, ny = q.wall ? 0.15 : dr / l;
      for (let s = 0; s <= SEG; s++) { const t = s / SEG * TAU, cx = Math.cos(t), cz = Math.sin(t); pos.push(q.r * cx, q.y, q.r * cz); nor.push(nr * cx, ny, nr * cz); clr.push(...q.c, q.cov < 0.2 ? q.cov * 4 : Math.min(1, 0.88 + q.cov * 0.2)); glo.push(...q.e); }
    });
    for (let i = 0; i < list.length - 1; i++) for (let s = 0; s < SEG; s++) { const a = base + i * (SEG + 1) + s, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  strip(rows, 0); strip([{ ...rim, wall: 1, r: rim.r + 0.012 }, ...skirt], rows.length * (SEG + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 4)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glo, 3)); g.setIndex(idx);
  if (own) { const m = new THREE.Mesh(g, own); m.name = 'blur'; m.renderOrder = 3; return m; }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, metalness: 0.96, roughness: 0.3, side: THREE.FrontSide /* mặt sau không bao giờ thấy: cắt ở đây rẻ hơn tô rồi discard, và đỡ một lượt vẽ */, depthWrite: false, envMapIntensity: 0.9 });
  // Thép tiện tròn đang xoay: rãnh đồng tâm sáng tối xen nhau, vệt sáng hình nan quạt đứng yên theo đèn (vân xước chạy vòng nên đèn kéo thành nan, như mặt đĩa CD).
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vGlow; varying vec3 vP; varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vP = position; vT = normalMatrix * vec3(-position.z, 0., position.x);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow; varying vec3 vP; varying vec3 vT;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float an = atan(vP.z, vP.x), rr = length(vP.xz);
        float st = .5 + .25 * sin(an * 5. + rr * 9.) + .25 * sin(an * 13. - rr * 21.);
        float bi = floor(rr * 34.), band = fract(bi * .618034 + bi * bi * .137), fine = .5 + .5 * sin(rr * 150.), lip = smoothstep(.12, .0, abs(fract(rr * 34.) - .5) - .38);
        diffuseColor.rgb *= (.62 + .3 * st) * (.62 + .62 * band) * (.88 + .16 * fine) * mix(.35, 1., lip); diffuseColor.a *= .95 + .05 * st;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * (.7 + .6 * st);\n{ vec3 T = normalize(vT), V = normalize(vViewPosition), k1 = normalize((viewMatrix * vec4(-.52, .78, .34, 0.)).xyz + V), k2 = normalize((viewMatrix * vec4(.45, .42, -.79, 0.)).xyz + V); float a1 = dot(T, k1), a2 = dot(T, k2), up = smoothstep(.05, .5, abs(normal.y) + abs(normal.z)); vec3 tint = mix(vec3(.55), diffuseColor.rgb * 2.2, .5) * (.55 + .75 * band); totalEmissiveRadiance += tint * up * lip * (1.5 * exp(-a1 * a1 * 70.) * vec3(1., .93, .84) + .95 * exp(-a2 * a2 * 90.) * vec3(.75, .88, 1.)); }');
  };
  mat.customProgramCacheKey = () => 'top-blur';
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'blur'; mesh.renderOrder = 3; mesh.receiveShadow = false;
  return mesh;
}
/** Đĩa nhoè đứng một mình (xem trước hoặc dùng cho con quay ở xa). */
export function blurDisc(spec) {
  const top = buildTop({ ...spec, mergeForBattle: false });
  const mesh = whole(discFrom([...top.spinGroup.children].filter((g) => g.name && (PART[g.name]?.slot === 'ring' || g.name === 'socket')).map((group) => ({ group }))));
  top.dispose();
  return mesh;
}
