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
// keyframe colours parsed once (they were parsed every frame: idle allocation, acceptance M5 #2); mixed in sRGB, then
// raised to 2.2 as before
const KH = K.map(k => [k[0], hex(k[1]), hex(k[2]), k[3], hex(k[4]), hex(k[5])]);
const mixInto = (o, a, b, t, g) => { for (let i = 0; i < 3; i++) { const x = a[i] + (b[i] - a[i]) * t; o[i] = g ? Math.pow(x, 2.2) : x; } return o; };
// returns the same object every call (the renderer reads it within the frame)
const OUT = { t: 0, sunDir: [0, 0, 0], moonDir: [0, 0, 0], night: 0, zenith: [0, 0, 0], horizon: [0, 0, 0], sunCol: [0, 0, 0], moonCol: [0, 0, 0], ambSky: [0, 0, 0], ambGround: [0, 0, 0], keyDir: null, keyCol: [0, 0, 0] };
export function atmosphere(t) {
  t = ((t % 1) + 1) % 1;
  let i = 0; while (K[i + 1][0] < t) i++;
  const a = KH[i], b = KH[i + 1], f = (t - a[0]) / (b[0] - a[0]), s = f * f * (3 - 2 * f), o = OUT;
  const ang = (t - 0.25) * Math.PI * 2;                      // sun angle above the east horizon
  const sx = Math.cos(ang), sy = Math.sin(ang), l = Math.hypot(sx, sy, 0.32), sd = o.sunDir, md = o.moonDir;
  sd[0] = sx / l; sd[1] = sy / l; sd[2] = 0.32 / l; md[0] = -sd[0]; md[1] = -sd[1]; md[2] = -sd[2];
  const night = Math.max(0, Math.min(1, (-sd[1] + 0.05) * 6));
  o.moonCol[0] = 0.16 * night; o.moonCol[1] = 0.22 * night; o.moonCol[2] = 0.4 * night;
  o.t = t; o.night = night;
  mixInto(o.zenith, a[1], b[1], s, true); mixInto(o.horizon, a[2], b[2], s, true);
  mixInto(o.sunCol, a[3], b[3], s, false);
  mixInto(o.ambSky, a[4], b[4], s, true); mixInto(o.ambGround, a[5], b[5], s, true);
  // the light that casts shadows: the sun by day, the moon by night
  // Near the horizon the sun's colour is kept for the sky, but the light it puts on the ground is desaturated toward its
  // luminance (render audit #14: at 0.735 the [1.6, 0.8, 0.45] light times the orange dirt made every step glow like lava)
  const day = sd[1] > -0.02, src = day ? o.sunCol : o.moonCol, kc = o.keyCol; o.keyDir = day ? sd : md;
  const sat = day ? 0.42 + 0.58 * Math.min(1, Math.max(0, (sd[1] - 0.04) / 0.36)) : 1, lum = 0.3 * src[0] + 0.6 * src[1] + 0.1 * src[2];
  for (let i = 0; i < 3; i++) kc[i] = lum + (src[i] - lum) * sat;
  return o;
}
