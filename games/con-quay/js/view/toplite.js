// Con quay bậc nhẹ: cùng part, cùng màu, cùng dáng với buildTop (top3d.js) nhưng đã gộp đỉnh và chỉ tốn một lượt vẽ (thêm đĩa nhoè khi quay tít).
//   liteGeo(id, tier)              hình gọn của một part, nhớ lại dùng chung cho ảnh nhỏ, xưởng, trận
//   buildTopLite(spec, { rig, team, battle })   trả cùng khuôn với buildTop: group, spinGroup, parts, shape, update, setBlur, setMerged, explode, dispose
//   liteModel(model, rig)          đổi quay dị, bệ phóng... đã dựng sẵn sang bậc nhẹ tại chỗ
import { THREE, Builder, DEG, TAU, polar, pieces } from './kit.js';
import { buildPart } from './parts3d.js';
import { PART, ELEMENTS } from '../data/parts.js';
import { BEASTS } from '../data/beasts.js';
import { shapeOf } from '../sim/shape.js';
import { LIFT, socket, fairing, trimOf, modMark, frame, discMesh, Mem } from './top3d.js';
import { compact, shrink, gather, join, toGeometry, liteMat, blurMat } from './lite.js';

const CACHE = new Map(), M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4(), ID = new THREE.Matrix4();
/** Cỡ lưới cho con quay trong sân (bán kính 1 chừng 40 tới 90 điểm ảnh). */
const FAR = +(new URLSearchParams(globalThis.location?.search || '').get('far') || 0.03);
const free = (g) => g.traverse((m) => m.isMesh && m.geometry.dispose());
const pose = { mem: new Mem(), dead: false, out: false, flash: 0, half: false, dir: 1 };
const pack = (g, cell) => { g.userData.anim?.(0.3, { ...pose, mem: new Mem() }); const d = compact(gather(g), cell); free(g); return d; };
export function liteGeo(id, tier = 0) { const k = id + '|' + tier; let d = CACHE.get(k); if (!d) CACHE.set(k, (d = pack(buildPart(id, tier)))); return d; }
/** Cũng hình đó nhưng dựng theo miếng chừng 40 ms, nhường bằng `beat` giữa các miếng. */
export async function liteSoon(id, tier, beat, ms = 40) { const k = id + '|' + tier, T = { l: [], ms }; let g; for (;;) { if (CACHE.has(k)) return; if ((g = pieces(() => buildPart(id, tier), T))) break; await beat(); } await beat(); if (CACHE.has(k)) free(g); else CACHE.set(k, pack(g)); }
export const hasLite = (id, tier = 0) => CACHE.has(id + '|' + tier);
/** Khối phụ (khung, ổ, vây...) dựng bằng Builder; khoá theo tên để dùng lại. */
const extra = (key, fn) => { let d = CACHE.get(key); if (!d) { const b = new Builder(0); fn(b); CACHE.set(key, (d = pack(b.build()))); } return d; };

/** Đĩa nhoè tính thẳng từ khối gọn của phần vòng: trung bình màu theo bán kính. */
function disc(d, rig, all) {
  const NR = 13, R0 = all ? 0 : 0.5, R1 = 1.16, hi = new Float32Array(NR).fill(-9), n = new Float32Array(NR), y = new Float32Array(NR), cov = new Uint8Array(NR * 48), c = new Float32Array(NR * 3), e = new Float32Array(NR * 3), { P, N, C, I } = d;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], q = I[t + 2]; if (C[a * 4 + 3] & 16) continue; if (!all && C[a * 4 + 3] < 8) continue; if (N[a * 4 + 1] + N[b * 4 + 1] + N[q * 4 + 1] < 60) continue;
    const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3] - ax, bz = P[b * 3 + 2] - az, qx = P[q * 3] - ax, qz = P[q * 3 + 2] - az, area = Math.abs(bx * qz - bz * qx) / 2, s = Math.min(5, Math.max(1, Math.ceil(Math.sqrt(area) / 0.05))), w = area / (s * (s + 1) / 2), glow = (C[a * 4 + 3] & 7) === 3;
    for (let i = 0; i < s; i++) for (let j = 0; j < s - i; j++) {
      const u = (i + 1 / 3) / s, v = (j + 1 / 3) / s, x = ax + bx * u + qx * v, z = az + bz * u + qz * v, yy = P[a * 3 + 1] * (1 - u - v) + P[b * 3 + 1] * u + P[q * 3 + 1] * v, r = Math.floor((Math.hypot(x, z) - R0) / (R1 - R0) * NR); if (r < 0 || r >= NR) continue;
      const k = w * (yy > hi[r] - 0.1 ? 1 : 0.25); hi[r] = Math.max(hi[r], yy); n[r] += k; y[r] += yy * k; cov[r * 48 + Math.min(47, Math.floor((Math.atan2(z, x) / TAU + 0.5) * 48))] = 1;
      for (let g = 0; g < 3; g++) { const cv = C[a * 4 + g] / 255; (glow ? e : c)[r * 3 + g] += cv * cv * 4 * k; }
    }
  }
  const rows = [], vivid = (q) => { const l = (q[0] + q[1] + q[2]) / 3; return q.map((v) => Math.max(0, l + (v - l) * 1.55) * 0.9); };
  for (let r = 0; r < NR; r++) if (n[r] > 0) { let cv = 0; for (let i = 0; i < 48; i++) cv += cov[r * 48 + i]; rows.push({ r: R0 + (r + 0.5) / NR * (R1 - R0), y: y[r] / n[r], cov: cv / 48, c: vivid([0, 1, 2].map((g) => c[r * 3 + g] / n[r])), e: [0, 1, 2].map((g) => e[r * 3 + g] / n[r] * 0.8) }); }
  return discMesh(rows, 40, blurMat(rig));
}

/** Vỏ chung: các khối con [{ key, name, slot, d, at, size, tier, angle, out, ring }] thành một con quay điều khiển được. */
function shell(recs, { rig, dir, shape, spec, spread, all, far, lay, grip }) {
  if (far) for (const r of recs) r.d = r.d.far ||= shrink(r.d, FAR);
  const group = new THREE.Group(), spinGroup = new THREE.Group(), parts = new Map(), uBlur = { value: 0 }, uStill = { value: 0 }, mat = liteMat(rig, uBlur, uStill), solo = liteMat(rig); let merged = null, md = null, isMerged = false, exK = 0, blur = null, blurK = 0; group.name = 'top'; group.add(spinGroup); const hold = grip ? new THREE.Group() : undefined; if (hold) spinGroup.add(hold); /* tay cầm món giật được, ngồi vòng bi */
  for (const r of recs) { r.group = new THREE.Group(); r.group.name = r.name; r.group.rotation.y = -r.angle; r.mesh = null; spinGroup.add(r.group); if (r.slot !== 'socket' && r.slot !== 'frame') parts.set(r.key, r); }
  const solos = () => { for (const r of recs) if (!r.mesh) { r.mesh = new THREE.Mesh(r.m ? toGeometry(join([{ d: r.d, m: r.m }])) : toGeometry(r.d), solo); r.group.add(r.mesh); } };
  const whole = () => md || (md = join(recs.map((r) => ({ d: r.d, m: M1.makeRotationY(-r.angle).multiply(r.m || ID).clone(), ring: r.ring, still: r.still })), !lay));
  const apply = () => { const on = isMerged && exK < 1e-4; if (on && !merged) { merged = new THREE.Mesh(toGeometry(whole()), mat); merged.name = 'merged'; spinGroup.add(merged); } if (!on) solos(); if (merged) merged.visible = on; for (const r of recs) if (r.mesh) { r.mesh.visible = !on; if (r.still) r.mesh.rotation.y = uStill.value; } };
  const M = {
    lite: true, hold, shape, group, spinGroup, parts, spec, spinDir: dir, get blur() { return blurK; }, setMerged(v) { isMerged = !!v; apply(); },
    explode(k) { exK = k; for (const r of recs) r.group.position.set(...spread(r, k)); apply(); },
    setBlur(k) { blurK = Math.min(1, Math.max(0, k)); uBlur.value = blurK; if (blurK > 0 && !blur) { blur = disc(whole(), rig, all); spinGroup.add(blur); } if (blur) { blur.visible = blurK > 0.02; blur.material.uniforms.uOp.value = Math.min(1, blurK * 1.15); } },
    update(t, dt = 0, st) { if (st?.omega) spinGroup.rotation.y -= dir * st.omega * dt; uStill.value = st?.look === undefined ? 0 : -st.look - spinGroup.rotation.y; if (hold) hold.rotation.y = uStill.value; if (blur?.visible) blur.rotation.y = -spinGroup.rotation.y * 0.86; },
    dispose() { for (const r of recs) { r.mesh?.geometry.dispose(); r.mesh = null; } merged?.geometry.dispose(); blur?.geometry.dispose(); blur?.material.dispose(); mat.dispose(); solo.dispose(); group.removeFromParent(); parts.clear(); },
  };
  return M;
}

export function buildTopLite(spec, { rig, team, battle = false } = {}) {
  const dir = spec.spinDir === -1 ? -1 : 1, recs = [], norm = (p) => (typeof p === 'string' ? { id: p, tier: 0 } : p), shape = spec.shape || shapeOf(spec), p0 = ELEMENTS[BEASTS[spec.core]?.el || 'thep'], color = team || p0.color, hot = team || p0.hot, used = new Array(6).fill(false);
  const put = (key, slot, name, d, o = {}) => recs.push({ key, slot, name, id: name, d, at: 0, size: 0, tier: 0, angle: 0, ring: slot === 'ring' || slot === 'socket', ...o });
  if (spec.core) { const id = spec.core.startsWith('core-') ? spec.core : 'core-' + spec.core; put('core', 'core', id, liteGeo(id, spec.coreTier || 0)); }
  for (const r of spec.ring || []) {
    const size = PART[r.id]?.size || 1; let d = liteGeo(r.id, r.tier || 0); for (let i = 0; i < size; i++) used[(r.at + i) % 6] = true;
    if (r.mod) d = join([{ d, m: ID }, { d: extra(`mark${r.mod > 0 ? 1 : -1}|${size}`, modMark(r.mod, size)), m: ID }]);
    let m = null; if (r.mod || dir < 0) { const q = r.mod ? (r.mod > 0 ? 1.1 : 0.88) : 1; m = new THREE.Matrix4().makeScale(q, r.mod ? (r.mod > 0 ? 1.18 : 0.82) : 1, q * dir); }
    put('ring' + r.at, 'ring', r.id, d, { at: r.at, size, tier: r.tier || 0, angle: (r.at + size / 2) * 60 * DEG, m });
  }
  used.forEach((u, i) => { if (!u) put('socket' + i, 'socket', 'socket', battle || (spec.holes && !spec.holes.includes(i)) /* chỉ lỗ đang mở mới lộ ra */ ? extra('fairing|' + color, (b) => fairing(b, color)) : extra('socket', socket), { at: i, size: 1, angle: (i + 0.5) * 60 * DEG }); });
  put('frame', 'frame', 'frame', extra('frame', frame)); if (shape.cls !== 2) put('trim', 'frame', 'trim', extra(`trim${shape.cls}|${color}|${hot}|${dir}`, trimOf(shape.cls, color, hot, dir)));
  for (const slot of ['disk', 'joint', 'tip']) { const p = norm(spec[slot]); if (p) put(slot, slot, p.id, liteGeo(p.id, p.tier || 0), { tier: p.tier || 0 }); }
  const M = shell(recs, { rig, dir, shape, spec, spread: (r, k) => { const [x, z] = polar(r.ring ? 0.12 * k : 0, r.angle); return [x, LIFT[r.slot] * k, z]; }, far: battle }); M.setMerged(battle); return M;
}
/** Quay dị: gom từng khối của mô hình đã dựng. */
export function liteModel(model, rig) {
  model.setMerged(false); const recs = []; for (const r of model.parts.values()) { const still = []; r.group.traverse((g) => { if (g.userData.still) still.push(g); });
    const cut = (key, l, on) => { if (l.length) recs.push({ key, slot: r.slot, name: on ? key : r.group.name, id: r.id, at: r.at, size: r.size, tier: 0, angle: r.angle, out: r.out, ring: !!model.asym && !on && !(model.iron && r.slot === 'core') /* êcu trên đỉnh không nhoè */, still: on, d: compact(l, 0.026) }); };
    if (!still.length) { cut(r.key, gather(r.group), 0); continue; }
    for (const g of still) g.visible = false; cut(r.key, gather(r.group), 0); r.group.updateMatrixWorld(true); const inv = r.group.matrixWorld.clone().invert(), l = []; for (const g of still) { g.visible = true; g.rotation.y = 0; g.updateMatrixWorld(true); const m = inv.clone().multiply(g.matrixWorld); for (const q of gather(g)) l.push({ ...q, m: m.clone().multiply(q.m) }); } cut(r.key + 'b', l, 1); // phần trên vòng bi đứng riêng một khối, vẫn chung một lượt vẽ
  }
  const M = shell(recs, { rig, dir: model.spinDir, shape: model.shape, spec: model.spec, spread: (r, k) => [r.out[0] * k, r.out[1] * k, r.out[2] * k], all: true, far: true, lay: model.iron /* con này đổ nằm thì lòi đáy ra */, grip: !!model.hold }); M.iron = model.iron; M.peek = model.peek; M.slim = model.slim; model.dispose(); M.setMerged(true); return M;
}
/** Một nhóm tĩnh bất kỳ (bệ phóng) thành một mesh. */
export const liteStatic = (g, mat, cell = 0.03) => { const d = compact(gather(g), cell); free(g); const o = new THREE.Group(); o.add(new THREE.Mesh(toGeometry(d), mat)); return o; };
