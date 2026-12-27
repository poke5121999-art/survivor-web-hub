// node tools/physcheck.mjs [id,id...|tren|ta] [json=<tệp>] [goc=<độ nghiêng lớn nhất trong trận>] [lite]
// Soi con quay có quay được thật không: trọng tâm lệch trục, cao thấp, có chạm sàn ngoài mũi không, có thấy trục và vành thép không. Không cần trình duyệt.
//   (trống): mọi địch, xếp từ tệ tới tốt | ta: con quay người chơi | nap-keng: địch mở đầu, lắp từ part
// Cách đo: đổ mặt vào lưới ô 0,04, loang từ ngoài vào, ô không loang tới là ruột. Hai kiểu nặng:
//   "nhìn"  mọi ô nặng như nhau, tức là cái mắt thấy;  "thật" thép và đồng trần nặng 1, còn lại (tôn, gỗ, nhựa rỗng ruột) nặng 0,3.
import { register } from 'node:module'; import fs from 'node:fs';
const V = new URL('../vendor/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, n) => (s === 'three' ? { url: '${V}', shortCircuit: true } : n(s, c));`));
const A = process.argv.slice(2), opt = (k, d) => A.find((x) => x.startsWith(k + '='))?.slice(k.length + 1) ?? d, lite = A.includes('lite'), pick = A.find((x) => !x.includes('=') && x !== 'lite' && x !== 'moi');
globalThis.location ||= { search: (lite ? '?gpu=lite' : '?gpu=full') + (A.includes('moi') ? '&trum=moi' : '') }; globalThis.matchMedia ||= () => ({ matches: false });
const { buildRival, RIVAL_IDS } = await import('../js/view/rivals3d.js'), { buildTop } = await import('../js/view/top3d.js'), { THREE, TAU } = await import('../js/view/kit.js');
export const LIM = { off: 0.04, com: 0.5, tall: 1.1 }; const LEAN = +opt('goc', 26);
const C = 0.04, N = 72, NY = 72, OX = -1.44, OY = -0.86, at = (i, j, k) => (i * NY + j) * N + k;

export function measure(m) {
  const P = [], B = [], T = []; m.group.updateMatrixWorld(true); let tris = 0, draws = 0;
  m.spinGroup.traverse((o) => {
    if (!o.isMesh || o.name === 'blur') return; let up = o; while (up && up.name !== 'merged') up = up.parent; if (up) return; let vis = true; for (let q = o.parent; q; q = q.parent) if (!q.visible) vis = false; if (!vis) return;
    if (o.name === 'glass' && o.geometry.attributes.aS) return; // hơi nước
    const a = o.geometry.attributes.position, w = o.geometry.attributes.aW, ix = o.geometry.index, n = ix ? ix.count : a.count, v = [0, 1, 2].map(() => new THREE.Vector3()); tris += n / 3;
    for (let t = 0; t < n; t += 3) {
      const id = [0, 1, 2].map((e) => (ix ? ix.getX(t + e) : t + e)); id.forEach((e, q) => v[q].fromBufferAttribute(a, e).applyMatrix4(o.matrixWorld)); const bare = w ? w.getX(id[0]) > 0.6 : o.name === 'metal';
      const e1 = v[1].clone().sub(v[0]), e2 = v[2].clone().sub(v[0]), s = Math.min(90, Math.max(1, Math.ceil(Math.max(e1.length(), e2.length(), v[1].distanceTo(v[2])) / (C * 0.6))));
      for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { P.push(v[0].x + (e1.x * i + e2.x * j) / s, v[0].y + (e1.y * i + e2.y * j) / s, v[0].z + (e1.z * i + e2.z * j) / s); B.push(bare ? 1 : 0); }
    }
  });
  m.spinGroup.traverseVisible((o) => { if (o.isMesh) draws++; });
  const G = new Uint8Array(N * NY * N); let hi = -9, lo = 9, R = 0, touch = 90, touchAt = null; const rs = [];
  const cell = (q) => [Math.floor((P[q] - OX) / C), Math.floor((P[q + 1] - OY) / C), Math.floor((P[q + 2] - OX) / C)];
  for (let i = 0; i < B.length; i++) {
    const q = i * 3, y = P[q + 1], r = Math.hypot(P[q], P[q + 2]); hi = Math.max(hi, y); lo = Math.min(lo, y); R = Math.max(R, r); rs.push(r);
    if (r > 0.1) { const g = Math.atan2(y + 0.74, r) * 180 / Math.PI; if (g < touch) { touch = g; touchAt = [+r.toFixed(2), +y.toFixed(2)]; } } // nghiêng tới góc này thì chỗ khác ngoài mũi chạm sàn
    const [a, b, c] = cell(q); if (a < 0 || b < 0 || c < 0 || a >= N || b >= NY || c >= N) continue; const k = at(a, b, c); if (B[i]) G[k] = 2; else if (!G[k]) G[k] = 1;
  }
  const st = [0]; const Z = new Uint8Array(G.length); Z[0] = 1; const D6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  while (st.length) { const k = st.pop(), c = k % N, b = Math.floor(k / N) % NY, a = Math.floor(k / N / NY); for (const [x, y, z] of D6) { const i = a + x, j = b + y, l = c + z; if (i < 0 || j < 0 || l < 0 || i >= N || j >= NY || l >= N) continue; const q = at(i, j, l); if (Z[q] || G[q]) continue; Z[q] = 1; st.push(q); } }
  // ruột mang chất của mặt gần nhất
  let F = []; for (let k = 0; k < G.length; k++) if (G[k]) F.push(k); while (F.length) { const X = []; for (const k of F) { const c = k % N, b = Math.floor(k / N) % NY, a = Math.floor(k / N / NY); for (const [x, y, z] of D6) { const q = at(a + x, b + y, c + z); if (q >= 0 && q < G.length && !Z[q] && !G[q]) { G[q] = G[k]; X.push(q); } } } F = X; }
  const sum = (d) => { let w = 0, x = 0, y = 0, z = 0; for (let k = 0; k < G.length; k++) if (G[k]) { const e = d[G[k]], c = k % N, b = Math.floor(k / N) % NY, a = Math.floor(k / N / NY); w += e; x += e * (OX + (a + 0.5) * C); y += e * (OY + (b + 0.5) * C); z += e * (OX + (c + 0.5) * C); } return { off: Math.hypot(x, z) / w, y: y / w, dir: Math.round(Math.atan2(z, x) * 180 / Math.PI) }; };
  const eye = sum([0, 1, 1]), real = sum([0, 0.3, 1]);
  // vành: dải cao 0,05 có thép trần ở bán kính lớn, phủ quanh vòng
  const YB = 40, NAZ = 72, ring = Array.from({ length: YB }, () => new Float32Array(NAZ)); let ax = -9, cap = -9, capB = 0;
  for (let i = 0; i < B.length; i++) { const q = i * 3, y = P[q + 1], r = Math.hypot(P[q], P[q + 2]); if (r < 0.1 && y > cap) { cap = y; capB = B[i]; } if (!B[i]) continue; const j = Math.floor((y + 0.8) / 0.05); if (j < 0 || j >= YB) continue; const a = Math.floor((Math.atan2(P[q + 2], P[q]) / TAU + 0.5) * NAZ) % NAZ; ring[j][a] = Math.max(ring[j][a], r); }
  let rim = { r: 0, y: 0 }; ring.forEach((g, j) => { const s = [...g].sort((a, b) => a - b), r = s[Math.floor(NAZ * 0.06)]; if (r > rim.r) rim = { r, y: (j + 0.5) * 0.05 - 0.8 }; }); void ax;
  // chỗ rộng thứ hai trở xuống: bề rộng của phần không phải thép
  return { tris: Math.round(tris), draws, R, hi, lo, offEye: eye.off / R, offReal: real.off / R, dir: eye.dir, com: (real.y - lo) / (hi - lo), comEye: (eye.y - lo) / (hi - lo), tall: (hi - lo) / (2 * R), touch, touchAt, axle: !!capB, cap, rimR: rim.r / R, rimY: (rim.y - lo) / (hi - lo) };
}
/** Điểm lỗi: mỗi luật vượt bao nhiêu thì cộng bấy nhiêu, để xếp hạng. */
export const faults = (q, lean = LEAN) => { const f = []; const add = (k, v) => v > 0 && f.push([k, v]); add('lệch', (Math.max(q.offReal, q.offEye * 0.5) - LIM.off) / LIM.off); add('cao', (q.tall - LIM.tall) / 0.12); add('tâm cao', (q.com - LIM.com) / 0.06); add('quét sàn', (lean - q.touch) / 5); if (!q.axle) f.push(['không trục', 1]); add('không vành', (0.75 - q.rimR) / 0.15); if (q.lo < -0.76) f.push(['lút sàn', 3]); return f; };
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const base = { core: 'thep', disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 } }, L = [];
  if (pick === 'ta') { const { BEASTS } = await import('../js/data/beasts.js'), { PART } = await import('../js/data/parts.js'); for (const b of Object.keys(BEASTS)) if (BEASTS[b].start) for (const [n, ring] of [['trống', []], ['món đầu', [{ id: BEASTS[b].start[0], tier: 0, at: 0 }]]]) L.push([b + ' ' + n, () => buildTop({ ...base, core: b, tip: { id: BEASTS[b].tip, tier: 0 }, ring })]); for (const p of Object.values(PART)) if (p.slot === 'ring') L.push(['1 món ' + p.id, () => buildTop({ ...base, core: 'chu-tuoc', ring: [{ id: p.id, tier: 0, at: 0 }] })]); }
  else for (const id of pick ? pick.split(',') : [...new Set(['nap-keng', ...RIVAL_IDS])]) L.push([id, () => (id === 'nap-keng' && !RIVAL_IDS.includes(id) ? buildTop({ ...base, ring: [{ id: 'nanh-than', tier: 0, at: 0 }] }) : buildRival(id, { mergeForBattle: false }))]);
  const out = []; for (const [id, mk] of L) { try { const m = mk(); m.update(0.6, 0.016); const q = measure(m); m.dispose(); const f = faults(q); out.push({ id, ...q, f, score: +f.reduce((a, x) => a + Math.min(4, x[1]), 0).toFixed(2) }); } catch (e) { console.error(id, e.stack.split('\n').slice(0, 3).join(' ')); process.exitCode = 1; } }
  out.sort((a, b) => b.score - a.score); const p = (x, n) => String(x).padStart(n), pc = (x) => p((x * 100).toFixed(1), 5);
  console.log('con'.padEnd(26), 'lỗi  lệch% (nhìn) tâm%  cao/rộng chạm° trục vành(bk% cao%)  tam giác'); for (const q of out) console.log(q.id.padEnd(26), p(q.score, 5), pc(q.offReal), pc(q.offEye), pc(q.com), p(q.tall.toFixed(2), 6), p(q.touch.toFixed(0), 5), q.axle ? '  có ' : '  -  ', pc(q.rimR), pc(q.rimY), p(q.tris, 7), ' ', q.f.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(out)); console.log(out.length, 'con,', out.filter((q) => !q.f.length).length, 'đạt hết');
}
