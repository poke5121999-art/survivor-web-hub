// Như toCreasedNormals của three r160 nhưng pháp tuyến tính theo diện tích mặt (mặt lớn giữ phẳng, chỉ mép vát đổi sáng, đúng kiểu kim loại dập),
// và băm bằng số nguyên thay cho chuỗi: dựng part là việc nặng nhất lúc nạp trận trên máy yếu.
import { BufferAttribute } from '../../vendor/three.module.min.js';
const MUL = (1 + 1e-10) * 1e2; let HEAD = new Int32Array(1 << 12), STAMP = new Int32Array(1 << 12), run = 0;
export function toCreasedNormals(geometry, creaseAngle = Math.PI / 3) {
  const dotMin = Math.cos(creaseAngle), g = geometry.index ? geometry.toNonIndexed() : geometry, P = g.attributes.position.array, n = P.length / 3, nf = n / 3, F = new Float64Array(nf * 3), W = new Float64Array(nf), kx = new Int32Array(n), ky = new Int32Array(n), kz = new Int32Array(n), next = new Int32Array(n), tail = new Int32Array(n), slot = new Int32Array(n), out = new Float32Array(n * 3);
  let hs = 1 << 12; while (hs < n * 2) hs <<= 1; if (HEAD.length < hs) { HEAD = new Int32Array(hs); STAMP = new Int32Array(hs); } run++; const mask = HEAD.length - 1;
  for (let f = 0; f < nf; f++) {
    const i = f * 9, bx = P[i + 3], by = P[i + 4], bz = P[i + 5], ax = P[i + 6] - bx, ay = P[i + 7] - by, az = P[i + 8] - bz, cx = P[i] - bx, cy = P[i + 1] - by, cz = P[i + 2] - bz, x = ay * cz - az * cy, y = az * cx - ax * cz, z = ax * cy - ay * cx, l = Math.sqrt(x * x + y * y + z * z), s = 1 / (l || 1); W[f] = l; F[f * 3] = x * s; F[f * 3 + 1] = y * s; F[f * 3 + 2] = z * s;
    for (let j = 0; j < 3; j++) { // danh sách nối theo đúng thứ tự thêm vào, để phép cộng ra cùng số
      const v = f * 3 + j, a = kx[v] = ~~(P[i + j * 3] * MUL), b = ky[v] = ~~(P[i + j * 3 + 1] * MUL), c = kz[v] = ~~(P[i + j * 3 + 2] * MUL); let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & mask; next[v] = -1;
      for (;;) { if (STAMP[h] !== run) { STAMP[h] = run; HEAD[h] = v; tail[v] = v; slot[v] = v; break; } const q = HEAD[h]; if (kx[q] === a && ky[q] === b && kz[q] === c) { next[tail[q]] = v; tail[q] = v; slot[v] = q; break; } h = (h + 1) & mask; }
    }
  }
  for (let f = 0; f < nf; f++) {
    const x = F[f * 3], y = F[f * 3 + 1], z = F[f * 3 + 2];
    for (let j = 0; j < 3; j++) { const v = f * 3 + j; let sx = 0, sy = 0, sz = 0; for (let q = slot[v]; q >= 0; q = next[q]) { const e = Math.floor(q / 3), o = e * 3, a = F[o], b = F[o + 1], c = F[o + 2]; if (x * a + y * b + z * c > dotMin) { const w = W[e]; sx += a * w; sy += b * w; sz += c * w; } } const s = 1 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); out[v * 3] = sx * s; out[v * 3 + 1] = sy * s; out[v * 3 + 2] = sz * s; }
  }
  g.setAttribute('normal', new BufferAttribute(out, 3, false)); return g;
}
