// Ảnh nhiễu và tấm hình hạt, thuần toán, không đụng three: chạy được cả ở luồng phụ (paint-worker.js) lẫn trên trang (fx.js).
const TAU = Math.PI * 2;
export function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function* fbmGrid(n, base, oct, seed) {
  const out = new Float32Array(n * n), R = rnd(seed); let amp = 1, tot = 0;
  for (let o = 0, f = base; o < oct; o++, f *= 2) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = R();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * f, v = y / n * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % f, j1 = ((j + 1) % f) * f, j0 = j * f;
      out[y * n + x] += amp * ((g[j0 + i] * (1 - p) + g[j0 + i1] * p) * (1 - q) + (g[j1 + i] * (1 - p) + g[j1 + i1] * p) * q);
    }
    tot += amp; amp *= 0.5; yield;
  }
  let lo = 9, hi = -9; for (const x of out) { if (x < lo) lo = x; if (x > hi) hi = x; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
export const KINDS = ['flame', 'smoke', 'puff', 'feather', 'leaf', 'petal', 'ink', 'glyph', 'mist', 'glow', 'flare', 'droplet', 'flame2', 'flame3', 'wisp', 'smoke2'];
/** Tô tấm hình hạt vào `d` (768 x 768 x 4). canvas(w, h): xin một canvas, trang hay luồng phụ đều được. */
export function* atlasPixels(d, canvas) {
  // R mật độ, G nhiễu để ăn mòn, B sáng/tối trong hình
  const C = 192, N = C * 4, n1 = yield* fbmGrid(C, 4, 5, 3), n2 = yield* fbmGrid(C, 6, 4, 9), n3 = yield* fbmGrid(C, 3, 5, 17);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cvs = canvas(C, C); const g = cvs.getContext('2d', { willReadFrequently: true });
  const shapes = {
    feather() { // lông vũ: trục cong, tơ xoè hai bên, có khe hở
      g.translate(C / 2, C / 2); g.strokeStyle = '#fff'; g.lineCap = 'round';
      for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const t = i / 45, y = 74 - t * 146, w = Math.sin(Math.pow(t, 0.75) * Math.PI) * 30 + 2; if (i % 13 === 7 + s) continue; g.globalAlpha = 0.72 + 0.28 * ((i * 7) % 5) / 5; g.lineWidth = 4.4; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * w * 0.6, y - 5, s * w, y - 20 - t * 6); g.stroke(); }
      g.globalAlpha = 1; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 88); g.lineTo(0, -74); g.stroke();
    },
    leaf() { g.translate(C / 2, C / 2); g.fillStyle = '#ddd'; g.beginPath(); g.moveTo(0, 82); g.bezierCurveTo(-46, 34, -34, -40, 0, -84); g.bezierCurveTo(34, -40, 46, 34, 0, 82); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 82); g.lineTo(0, -70); g.stroke(); g.lineWidth = 2.5; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 18 + 8); g.lineTo(24, i * 18 - 10); g.moveTo(0, i * 18 + 8); g.lineTo(-24, i * 18 - 10); g.stroke(); } },
    petal() { const q = g.createRadialGradient(C / 2, C * 0.72, 4, C / 2, C / 2, 84); q.addColorStop(0, '#fff'); q.addColorStop(1, '#999'); g.fillStyle = q; g.translate(C / 2, C / 2); g.beginPath(); g.moveTo(0, 74); g.bezierCurveTo(-74, 30, -56, -66, -12, -70); g.lineTo(0, -52); g.lineTo(12, -70); g.bezierCurveTo(56, -66, 74, 30, 0, 74); g.fill(); },
    glyph() { g.translate(C / 2, C / 2); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.stroke(); g.lineWidth = 11; for (let i = 0; i < 3; i++) { const y = -32 + i * 32; g.beginPath(); if (i === 1) { g.moveTo(-40, y); g.lineTo(-9, y); g.moveTo(9, y); g.lineTo(40, y); } else { g.moveTo(-40, y); g.lineTo(40, y); } g.stroke(); } },
  };
  for (const [ix, name] of KINDS.entries()) {
    yield; const ox = (ix % 4) * C, oy = Math.floor(ix / 4) * C; let img = null;
    if (shapes[name]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, C, C); shapes[name](); img = g.getImageData(0, 0, C, C).data; }
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const i = y * C + x, u = (x + 0.5) / C * 2 - 1, v = (y + 0.5) / C * 2 - 1, r = Math.hypot(u, v), k = ((oy + y) * N + ox + x) * 4;
      let a = 0, b = 1; const A = n1[i], B = n2[i], D = n3[i];
      if (img) { a = img[i * 4 + 3] / 255; b = img[i * 4] / 255; }
      else if (name.startsWith('flame')) { // lưỡi lửa: chân rộng, ngọn xé, v = -1 là ngọn
        const h = (1 - v) / 2, off = name === 'flame' ? 0 : name === 'flame2' ? 0.21 : 0.43, j = ((y + Math.floor(off * C * 2)) % C) * C + (x + Math.floor(off * C)) % C, sw = (n3[j] - 0.5) * 0.75 * h, w = 0.62 * Math.pow(1 - h, 0.62) * (0.55 + 0.9 * h ** 0.25) + 0.02;
        const tongue = Math.abs(u + sw) + (n1[j] - 0.45) * 0.62 * (0.25 + h); a = sm(w, w * 0.25, tongue) * sm(1, 0.78, Math.abs(v)) * sm(0.02, 0.12, h); b = sm(w * 0.9, 0, tongue) * (1 - h * 0.6);
      } else if (name.startsWith('smoke') || name === 'puff') { const q = name === 'smoke2' ? B : name === 'puff' ? D : A; a = sm(0.98, 0.25, r + (q - 0.5) * 0.85); b = 0.45 + 0.55 * sm(0.9, -0.6, u * 0.5 + v * 0.8 + (B - 0.5)); a *= 0.55 + 0.45 * q; }
      else if (name === 'ink') { const an = Math.atan2(v, u), s = 0.42 + 0.3 * Math.abs(Math.sin(an * 7 + A * 9)) * D + 0.18 * (B - 0.5); a = sm(s + 0.03, s - 0.03, r); }
      else if (name === 'mist') { a = sm(1, 0, r) * (0.35 + 0.65 * A); }
      else if (name === 'glow') { a = Math.exp(-r * r * 5.5) * sm(1, 0.7, r); }
      else if (name === 'flare') { a = (Math.exp(-r * r * 26) + 0.35 * Math.exp(-r * r * 6) + 0.6 * Math.exp(-Math.abs(v) * 60) * sm(1, 0, Math.abs(u))) * sm(1, 0.6, r); }
      else if (name === 'droplet') { a = sm(0.5, 0.42, r); b = 0.35 + 0.65 * sm(0.3, 0, Math.hypot(u + 0.16, v + 0.18)) + 0.4 * sm(0.3, 0.46, r); }
      else if (name === 'wisp') { const c = Math.sin(v * 3 + 1) * 0.28; a = sm(0.2, 0, Math.abs(u - c + (A - 0.5) * 0.3)) * sm(1, 0.3, Math.abs(v)); }
      if (r > 0.99 && !img) a = Math.min(a, sm(1.15, 0.98, Math.max(Math.abs(u), Math.abs(v)) + 0.15));
      d[k] = Math.min(1, a) * 255; d[k + 1] = (A * 0.6 + B * 0.4) * 255; d[k + 2] = Math.min(1, b) * 255; d[k + 3] = 255;
    }
  }
}
/** Ảnh nhiễu dùng chung 256 x 256 (R fbm mịn, G fbm thô, B cạnh voronoi, A hạt). */
export function* noisePixels() {
  const n = 256, d = new Uint8Array(n * n * 4), a = yield* fbmGrid(n, 8, 5, 11), b = yield* fbmGrid(n, 4, 4, 23), R = rnd(5), cells = 7, P = [];
  for (let i = 0; i < cells * cells; i++) P.push([R(), R()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * cells, v = y / n * cells, ci = Math.floor(u), cj = Math.floor(v); let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = P[((cj + j + cells) % cells) * cells + (ci + i + cells) % cells], q = Math.hypot(ci + i + p[0] - u, cj + j + p[1] - v);
      if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q;
    }
    const k = (y * n + x) * 4; d[k] = a[y * n + x] * 255; d[k + 1] = b[y * n + x] * 255; d[k + 2] = Math.min(1, (d2 - d1) * 1.6) * 255; d[k + 3] = R() * 255; if (x === n - 1 && y % 24 === 23) yield;
  }
  return d;
}
