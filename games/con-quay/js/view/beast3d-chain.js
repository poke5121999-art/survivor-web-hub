// Thân dài chạy theo một đường: rồng, rắn, đuôi. Đường là dãy điểm cách đều trong thế giới, đốt thứ i nằm sau đầu một quãng cố định nên thân luôn trườn đúng vệt đầu vừa đi qua.
//   const p = new Path(900); p.clear(); p.spline([[x,y,z,w]...]); p.at(s) → p.x p.y p.z (điểm), p.tx.. (hướng), p.nx.. (mặt lưng)
//   w: điểm đó bám theo đối thủ bao nhiêu (0..1); p.dx/dy/dz là quãng đối thủ đã dời kể từ lúc vẽ đường.
const DS = 0.14;
export class Path {
  constructor(max = 900) { this.max = max; this.P = new Float32Array(max * 4); this.N = new Float32Array(max * 3); this.dx = this.dy = this.dz = 0; this.clear(); }
  clear() { this.n = 0; this.dx = this.dy = this.dz = 0; }
  get len() { return (this.n - 1) * DS; }
  _put(x, y, z, w) {
    const { P, N, n } = this; if (n >= this.max) return; const a = n * 4, b = n * 3; P[a] = x; P[a + 1] = y; P[a + 2] = z; P[a + 3] = w;
    if (!n) { N[0] = this.ux ?? 0; N[1] = this.uy ?? 1; N[2] = this.uz ?? 0; } else { let tx = x - P[a - 4], ty = y - P[a - 3], tz = z - P[a - 2]; const l = 1 / (Math.hypot(tx, ty, tz) || 1); tx *= l; ty *= l; tz *= l; let nx = N[b - 3], ny = N[b - 2], nz = N[b - 1]; const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; nx += (this.bx || 0) * 0.02; ny += (this.by || 0) * 0.02; nz += (this.bz || 0) * 0.02; const d2 = nx * tx + ny * ty + nz * tz; nx -= d2 * tx; ny -= d2 * ty; nz -= d2 * tz; const m = 1 / (Math.hypot(nx, ny, nz) || 1); N[b] = nx * m; N[b + 1] = ny * m; N[b + 2] = nz * m; } this.n++;
  }
  /** Nối tới điểm này bằng các bước đều nhau. */
  to(x, y, z, w = 0) { if (!this.n) return this._put(x, y, z, w); for (let g = 0; g < 200; g++) { const a = (this.n - 1) * 4, P = this.P, dx = x - P[a], dy = y - P[a + 1], dz = z - P[a + 2], d = Math.hypot(dx, dy, dz); if (d < DS) return; const k = DS / d; this._put(P[a] + dx * k, P[a + 1] + dy * k, P[a + 2] + dz * k, P[a + 3] + (w - P[a + 3]) * k); if (this.n >= this.max) return; } }
  /** Đường cong mượt qua các mốc; nối tiếp từ chỗ đang dừng. */
  spline(K) { const n = K.length; for (let i = 0; i < n - 1; i++) { const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], m = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / 0.1)); for (let j = i ? 1 : 0; j <= m; j++) { const f = j / m, q = (g) => { const A = a[g] || 0, B = b[g] || 0, C = c[g] || 0, D = d[g] || 0; return 0.5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f * f * f); }; this.to(q(0), q(1), q(2), q(3)); } } }
  _p(s, o) { const { P, n } = this; let u = s / DS; u = u < 0 ? 0 : u > n - 1.001 ? n - 1.001 : u; const i = u | 0, f = u - i, a = i * 4, w = P[a + 3] + (P[a + 7] - P[a + 3]) * f; o[0] = P[a] + (P[a + 4] - P[a]) * f + this.dx * w; o[1] = P[a + 1] + (P[a + 5] - P[a + 1]) * f + this.dy * w; o[2] = P[a + 2] + (P[a + 6] - P[a + 2]) * f + this.dz * w; this.w = w; this.i = i; return o; }
  at(s) { const a = this._p(s - 0.22, A), b = this._p(s + 0.22, B); this.tx = b[0] - a[0]; this.ty = b[1] - a[1]; this.tz = b[2] - a[2]; const l = 1 / (Math.hypot(this.tx, this.ty, this.tz) || 1); this.tx *= l; this.ty *= l; this.tz *= l; this._p(s, C); this.x = C[0]; this.y = C[1]; this.z = C[2]; const i = this.i * 3; this.nx = this.N[i]; this.ny = this.N[i + 1]; this.nz = this.N[i + 2]; return this; }
}
const A = new Float64Array(3), B = new Float64Array(3), C = new Float64Array(3);
