// One brush sign for every charm, red ink on the yellow slip (owner's sheet SLOP-UI 27/12, no. 2: seventeen charms wore the same slip). Each sign shows what the charm DOES: flame = Burn, snail = Slow, two arrows = faster.
// The signs are SVG paths in a 100 x 120 field, one string per stroke; the brush is laid along them here, so the 3D slip, the collection and the top bar share one hand.
const ring = (x, y, r) => `M${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y + 1}`, rays = (n, x, y, a, b, t = 0) => Array.from({ length: n }, (_, i) => { const q = t + i / n * Math.PI * 2, f = (r) => `${(x + Math.cos(q) * r).toFixed(1)} ${(y + Math.sin(q) * r).toFixed(1)}`; return `M${f(a)}L${f(b)}`; });
export const SIGN = {
  chay: ['M52 6C60 32 88 48 82 80C78 104 58 114 42 108C20 100 14 76 28 52C32 64 38 70 44 64C52 52 42 32 52 6', 'M52 100C42 92 46 82 54 74C62 84 62 94 52 100'],
  doc: ['M50 6C68 36 84 54 82 78C80 100 66 112 50 112C34 112 20 100 18 78C16 54 32 36 50 6', 'M36 72L43 79', 'M64 72L57 79', 'M38 96C46 90 54 90 62 96'],
  loi: ['M66 4L24 62L56 58L32 116'],
  bang: ['M50 6L50 114', 'M4 33L96 87', 'M96 33L4 87', 'M36 14L50 28L64 14', 'M36 106L50 92L64 106'],
  phong: ['M8 44C34 38 52 44 68 40C88 34 82 10 66 14C56 17 58 28 66 28', 'M8 66C40 62 66 66 92 60', 'M8 88C34 84 50 86 64 90C82 96 76 116 62 112C54 109 56 100 63 100'],
  toc: ['M14 20L48 60L14 100', 'M52 20L86 60L52 100'],
  thuc: [ring(50, 60, 12), 'M30 60L4 60', 'M16 44L3 60L16 76', 'M70 60L96 60', 'M84 44L97 60L84 76'],
  giap: ['M50 8C62 20 76 24 88 24C90 66 78 96 50 114C22 96 10 66 12 24C24 24 38 20 50 8', 'M50 30L50 90'],
  lanh: ['M50 12L50 108', 'M6 60L94 60'],
  reu: ['M50 114C48 92 52 72 50 52', 'M50 80C22 80 10 62 10 38C36 38 50 54 50 80', 'M50 54C52 28 68 10 92 10C92 38 76 54 50 54'],
  hut: ['M90 52C82 12 16 10 12 60C10 108 80 112 80 66C80 34 34 34 34 64C34 82 58 82 58 66'],
  lay: ['M4 106C30 108 56 108 74 104C92 100 88 78 90 62', 'M90 62L98 42', 'M88 62L76 44', 'M70 98C76 48 14 44 14 78C14 104 54 104 54 80C54 66 34 66 34 80'],
  hacdieu: ['M50 4L76 54L50 116L24 54L50 4', 'M24 54L50 66L76 54', 'M50 66L50 112'],
  sat: [ring(50, 60, 32), ring(50, 60, 6), 'M50 4L50 34', 'M50 86L50 116', 'M2 60L26 60', 'M74 60L98 60'],
  doi: ['M46 8C40 44 28 80 10 112', 'M88 8C82 44 70 80 52 112'],
  rang: [ring(50, 60, 18), ...rays(8, 50, 60, 31, 50, 0.39)],
  vang: [ring(50, 60, 46), 'M34 44L66 44L66 76L34 76L34 43'],
};
const NS = 'http://www.w3.org/2000/svg';
/** Lay the sign of charm id into g: field 100 x 120, its middle at (x, y), k = scale, tall = stretch upwards only (the brush keeps its width). Thick where the brush lands, thin where it lifts. */
export function brush(g, id, x, y, k = 1, w = 11, tall = 1) {
  let z = 7; const R = () => (z = (z * 16807) % 2147483647) / 2147483647, p = document.createElementNS(NS, 'path'); g.save(); g.translate(x - 50 * k, y - 60 * k * tall); g.scale(k, k); g.fillStyle = '#a81f14';
  for (const d of SIGN[id] || []) { p.setAttribute('d', d); const L = p.getTotalLength(), n = Math.max(6, Math.ceil(L / 1.2)); g.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n, q = p.getPointAtLength(L * t), r = w * (0.5 + 0.13 * Math.sin(t * 7 + L) - 0.2 * t * t + (t < 0.06 ? 0.08 : 0)) + (R() - 0.5) * 0.9; g.moveTo(q.x + r, q.y * tall); g.ellipse(q.x, q.y * tall, r, r * 0.86, -0.6, 0, 7); } g.fill(); }
  g.restore();
}
/** The slip on a canvas: paper, one red line round it, the sign. */
export function slip(g, w, h, id) { g.fillStyle = '#f2c757'; g.fillRect(0, 0, w, h); const m = w * 0.075; g.strokeStyle = '#a81f14'; g.lineWidth = w * 0.035; g.strokeRect(m, m, w - 2 * m, h - 2 * m); brush(g, id, w / 2, h / 2, w * 0.0074, 15, 1.32); }
const URL_ = {};
/** Picture of a charm: the slip, or with dot = 1 only the sign on a round bit of paper. */
export function signUrl(id, dot = 0) { return (URL_[id + dot] ||= (() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = dot ? 128 : 256; if (dot) { g.fillStyle = '#f2c757'; g.fillRect(0, 0, 128, 128); brush(g, id, 64, 64, 0.78, 13); } else slip(g, 128, 256, id); return c.toDataURL(); })()); }
