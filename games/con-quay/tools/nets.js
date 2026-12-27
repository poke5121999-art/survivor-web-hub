// Nặn khối từ hàm khoảng cách (nets), chỉ cho công cụ nướng hình: tools/road-keeper.mjs.
const { min, max, abs, sqrt, hypot, round } = Math, cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
// ───── nặn khối bằng hàm khoảng cách
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ball = (x, y, z, cx, cy, cz, rx, ry = rx, rz = rx) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = sqrt(a * a + b * b + c * c), g = sqrt(a * a / (rx * rx) + b * b / (ry * ry) + c * c / (rz * rz)); return g < 1e-6 ? -min(rx, ry, rz) : k * (k - 1) / g; };
export const cone = (x, y, z, ax, ay, az, bx, by, bz, r0, r1) => { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = x - ax, vy = y - ay, vz = z - az, t = cl((vx * ux + vy * uy + vz * uz) / (ux * ux + uy * uy + uz * uz)), px = vx - ux * t, py = vy - uy * t, pz = vz - uz * t; return sqrt(px * px + py * py + pz * pz) - (r0 + (r1 - r0) * t); };
/** Lưới mượt của mặt f = 0 trong hộp lo..hi, ô vuông cạnh h. Trả { p, n, k: [khe, gờ], i }. */
export function nets(f, lo, hi, h) { const it = netSteps(f, lo, hi, h); let r; do r = it.next(); while (!r.done); return r.value; }
/** Cũng lưới đó, cho hàm forge: nghỉ theo `beat` giữa các lát, vì một khối đầu mất 100 tới 300 ms. */
export async function netsSoon(beat, f, lo, hi, h) { const it = netSteps(f, lo, hi, h); for (;;) { const r = it.next(); if (r.done) return r.value; await beat(); } }
function* netSteps(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k), p = [], idx = [];
  const Q = 4, far = h * Q * 1.45 + h; // khối 4x4x4 nào ở xa mặt thì khỏi tính từng điểm
  for (let k = 0; k < nz; k += Q) for (let j = 0; j < ny; j += Q) for (let i = 0; i < nx; i += Q) {
    if (!i) yield;
    const K1 = min(nz, k + Q), J1 = min(ny, j + Q), I1 = min(nx, i + Q), d = f(lo[0] + (i + Q / 2 - 0.5) * h, lo[1] + (j + Q / 2 - 0.5) * h, lo[2] + (k + Q / 2 - 0.5) * h), skip = abs(d) > far;
    for (let c = k; c < K1; c++) for (let b = j; b < J1; b++) for (let a = i; a < I1; a++) F[at(a, b, c)] = skip ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!i && !(j & 7)) yield;
    const w = at(i, j, k), v = nx, u = nx * ny, sg = (F[w] < 0) + (F[w + 1] < 0) + (F[w + v] < 0) + (F[w + v + 1] < 0) + (F[w + u] < 0) + (F[w + u + 1] < 0) + (F[w + u + v] < 0) + (F[w + u + v + 1] < 0); if (!sg || sg === 8) continue;
    let c = 0, x = 0, y = 0, z = 0; const e = (i0, j0, k0, i1, j1, k1) => { const a = F[at(i + i0, j + j0, k + k0)], b = F[at(i + i1, j + j1, k + k1)]; if (a < 0 === b < 0) return; const t = a / (a - b); x += i0 + (i1 - i0) * t; y += j0 + (j1 - j0) * t; z += k0 + (k1 - k0) * t; c++; };
    for (const a of [0, 1]) for (const b of [0, 1]) { e(0, a, b, 1, a, b); e(a, 0, b, a, 1, b); e(a, b, 0, a, b, 1); } if (!c) continue; id[at(i, j, k)] = p.length / 3; p.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[at(i, j, k)] < 0; if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]); if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)]); if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]); }
  const n = [], K = [], q = h * 0.35, G = [0, 0, 0], grad = (x, y, z) => { G[0] = f(x + q, y, z) - f(x - q, y, z); G[1] = f(x, y + q, z) - f(x, y - q, z); G[2] = f(x, y, z + q) - f(x, y, z - q); const l = sqrt(G[0] * G[0] + G[1] * G[1] + G[2] * G[2]) || 1; G[0] /= l; G[1] /= l; G[2] /= l; };
  for (let v = 0; v < p.length; v += 3) { if (v % 180 === 177) yield; { grad(p[v], p[v + 1], p[v + 2]); const d = max(-h, min(h, f(p[v], p[v + 1], p[v + 2]))) * 0.8; for (let c = 0; c < 3; c++) p[v + c] -= G[c] * d; } grad(p[v], p[v + 1], p[v + 2]); n.push(G[0], G[1], G[2]); const o = (d) => f(p[v] + G[0] * d, p[v + 1] + G[1] * d, p[v + 2] + G[2] * d); const e = 0.028, x = p[v], y = p[v + 1], z = p[v + 2], lap = (f(x + e, y, z) + f(x - e, y, z) + f(x, y + e, z) + f(x, y - e, z) + f(x, y, z + e) + f(x, y, z - e) - 6 * f(x, y, z)) / (e * e); /* độ cong: gờ thì sáng, khe thì tối, như nét vẽ */
    K.push(cl(max(1 - 0.55 * o(0.06) / 0.06 - 0.45 * o(0.16) / 0.16, (-lap - 5) / 34)), cl(max(0.8 * cl(1 + o(-0.12) / 0.12), (lap - 15) / 34))); }
  return { p, n, K, i: idx };
}
