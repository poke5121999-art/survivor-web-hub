// Time of day -> sun, moon, sky and light colours. t in [0,1): 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset.
const K = [   // keyframes: t, zenith, horizon, sun colour * intensity, ambient sky, ambient ground, block-light boost
  [0.00, '#050a1c', '#0d1a33', [0.0, 0.0, 0.0], '#121c34', '#06070c'],
  [0.21, '#0b1530', '#2a2a48', [0.0, 0.0, 0.0], '#1e2c4c', '#0c0e14'],
  [0.25, '#3a5c8e', '#f2915a', [1.6, 0.75, 0.38], '#5a6a8a', '#2a2018'],
  [0.30, '#4f86c6', '#f6c79a', [2.2, 1.7, 1.25], '#6a88b0', '#342a20'],
  [0.40, '#3f7fd0', '#b9d6f2', [2.5, 2.3, 2.0], '#6f92c0', '#3a3226'],
  [0.60, '#3f7fd0', '#b9d6f2', [2.5, 2.3, 2.0], '#6f92c0', '#3a3226'],
  [0.70, '#4a78b8', '#f6c08a', [2.2, 1.5, 1.0], '#6a80a8', '#342a20'],
  [0.75, '#34406e', '#f07a48', [1.5, 0.6, 0.3], '#5a587a', '#2a1c16'],
  [0.79, '#0b1530', '#2a2448', [0.0, 0.0, 0.0], '#1e2c4c', '#0c0e14'],
  [1.00, '#050a1c', '#0d1a33', [0.0, 0.0, 0.0], '#121c34', '#06070c'],
];
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const lin = c => c.map(x => Math.pow(x, 2.2));
const mixv = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export function atmosphere(t) {
  t = ((t % 1) + 1) % 1;
  let i = 0; while (K[i + 1][0] < t) i++;
  const a = K[i], b = K[i + 1], f = (t - a[0]) / (b[0] - a[0]), s = f * f * (3 - 2 * f);
  const ang = (t - 0.25) * Math.PI * 2;                      // sun angle above the east horizon
  const sunDir = norm([Math.cos(ang), Math.sin(ang), 0.32]);
  const moonDir = sunDir.map(x => -x);
  const night = Math.max(0, Math.min(1, (-sunDir[1] + 0.05) * 6));
  const moonCol = [0.16 * night, 0.22 * night, 0.4 * night];
  return {
    t, sunDir, moonDir, night,
    zenith: lin(mixv(hex(a[1]), hex(b[1]), s)), horizon: lin(mixv(hex(a[2]), hex(b[2]), s)),
    sunCol: mixv(a[3], b[3], s), moonCol,
    ambSky: lin(mixv(hex(a[4]), hex(b[4]), s)), ambGround: lin(mixv(hex(a[5]), hex(b[5]), s)),
    // the light that casts shadows: the sun by day, the moon by night
    keyDir: sunDir[1] > -0.02 ? sunDir : moonDir, keyCol: sunDir[1] > -0.02 ? mixv(a[3], b[3], s) : moonCol,
  };
}
function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
