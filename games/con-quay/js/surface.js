// Tiếng của mặt sân: chảo nhôm, mâm nhôm, chảo ăng-ten, bát đồng. Không có tệp mới: mỗi sân là một bảng các tần số riêng (modes) như vật thật khi bị gõ,
// cộng một lớp tiếng kim loại có sẵn trong audio/. Hàm render() thuần toán, chạy được cả trong Node nên đo mức bằng đúng thứ game phát (tools/surface-wav.mjs).
// audio.js dựng các đoạn này khi sân được nạp rồi phát qua cùng kho giọng, cùng trần, cùng bus với mọi tiếng khác.
// Nhạc trận ở giọng Rê trưởng, nên nốt chính của các sân là Rê hoặc La.

/** Một sân. warm: bão hoà; modes: [Hz, độ mạnh, giây để tắt 60 dB]; eq: hai bộ lọc phủ lên tiếng kim loại chung [loại, Hz, Q, dB]; hard: tần số mà cú chạm bắt đầu hụt (cao là giòn);
 *  rattle: [số lần nảy, khoảng đầu, khoảng cuối, sức còn lại] sau mỗi cú; grit: hạt lạo xạo của lưới; smp: [tệp, cao độ, độ mạnh, giây tắt] lớp tiếng thật; roll: tiếng mũi quay miết trên mặt;
 *  vol: mức phát từng loại (chỉnh theo bảng đo, docs/SFX.md mục 7); dry: phần còn lại của tiếng thép chung khi đã có mặt sân; cut: giây, sau đó tiếng thép chung tắt nhanh để thân vang của mặt sân lộ ra. */
export const SURFACES = {
  // nhôm mỏng, lòng rỗng: sáng, ngân ngắn, có hơi vang của lòng chảo
  chao: { name: 'Chảo nhôm', warm: 2.8, hard: 5200, dry: 0.74, cut: 0.10, eq: [['highpass', 170, 0.6, 0], ['peaking', 2700, 0.8, 4]], rattle: [2, 0.055, 0.03, 0.22], smp: ['metal_ring', 0.94, 0.5, 0.5],
    modes: [[294, 0.4, 0.3], [440, 0.62, 0.5], [446, 0.38, 0.45], [741, 0.6, 0.5], [880, 0.85, 0.62], [887, 0.5, 0.55], [1187, 0.75, 0.52], [1523, 0.85, 0.5], [1968, 0.8, 0.44], [2486, 0.8, 0.38], [3110, 0.62, 0.3], [3870, 0.45, 0.22]],
    roll: { modes: [[880, 0.5, 0.10], [1523, 1, 0.09], [2486, 0.8, 0.07], [3870, 0.35, 0.05]], hiss: 0.10, beat: [7, 0.35], tick: 0 },
    vol: { tap: 0.833, hit: 0.917, crit: 0.856, wall: 0.646, land: 1.065, out: 0.799, roll: 0.25, amb: 0 } },
  // mâm dẹt kê trên két gỗ: nốt dày và ngắn hơn, đánh vào là lạch cạch
  mam: { name: 'Mâm nhôm', warm: 4, hard: 2900, dry: 0.72, cut: 0.07, eq: [['peaking', 950, 0.8, 3], ['highshelf', 4200, 0.7, -4]], rattle: [7, 0.052, 0.020, 0.62], smp: ['metal_ring', 0.63, 0.22, 0.16],
    modes: [[185, 0.8, 0.16], [262, 0.7, 0.17], [370, 0.9, 0.22], [494, 0.85, 0.21], [587, 1, 0.24], [718, 0.8, 0.2], [902, 0.75, 0.18], [1130, 0.7, 0.16], [1420, 0.6, 0.14], [1790, 0.5, 0.12], [2260, 0.4, 0.1], [2900, 0.28, 0.08]],
    roll: { modes: [[587, 0.7, 0.05], [902, 1, 0.05], [1420, 0.8, 0.04], [2260, 0.5, 0.03]], hiss: 0.10, beat: [11, 0.5], tick: 0.5 },
    vol: { tap: 0.914, hit: 1.182, crit: 1.065, wall: 0.846, land: 1.311, out: 1.041, roll: 0.277, amb: 0.233 } },
  // tôn sơn bắt bu lông: đục, tắt ngay, lưới quanh mép rung lạo xạo
  dia: { name: 'Chảo ăng-ten', warm: 4, hard: 1700, dry: 0.80, cut: 0.045, eq: [['peaking', 280, 0.8, 4], ['lowpass', 1700, 0.6, 0]], rattle: [2, 0.07, 0.045, 0.3], grit: [46, 0.26, 0.17], smp: ['landing', 0.78, 0.45, 0.22],
    modes: [[110, 0.9, 0.17], [147, 1, 0.19], [203, 0.9, 0.16], [278, 0.8, 0.14], [361, 0.7, 0.12], [482, 0.5, 0.09], [640, 0.36, 0.07], [860, 0.24, 0.055], [1180, 0.14, 0.045]],
    roll: { modes: [[203, 0.7, 0.05], [361, 1, 0.05], [640, 0.9, 0.04], [1180, 0.6, 0.03]], hiss: 0.16, beat: [6, 0.3], tick: 1 },
    vol: { tap: 1.128, hit: 1.318, crit: 0.876, wall: 0.928, land: 1.318, out: 1.128, roll: 0.378, amb: 0.253 } },
  // đồng đúc dày: chuông Rê, âm trầm ngân dài, hai nốt sát nhau nên có nhịp vỗ chậm
  bat: { name: 'Bát đồng', warm: 1.5, hard: 1900, dry: 0.62, cut: 0.08, eq: [['lowshelf', 240, 0.7, 2.5], ['highshelf', 3000, 0.7, -6]], rattle: [0, 0, 0, 0], smp: ['f_gong', 0.5, 0.42, 1.5],
    modes: [[73.4, 0.26, 4.4], [146.8, 0.72, 3.6], [147.7, 0.5, 3.4], [220.3, 0.45, 2.5], [293.7, 1, 2.5], [294.9, 0.62, 2.4], [370, 0.3, 1.8], [440.4, 0.62, 1.7], [587.6, 0.74, 1.45], [880.6, 0.5, 1.0], [1183, 0.36, 0.7], [1562, 0.24, 0.48], [2080, 0.15, 0.32]],
    roll: { modes: [[146.8, 0.9, 0.5], [293.7, 1, 0.4], [587.6, 0.6, 0.2], [1002, 0.35, 0.1]], hiss: 0.035, beat: [3, 0.3], tick: 0 },
    vol: { tap: 0.516, hit: 0.767, crit: 1.318, wall: 0.708, land: 0.737, out: 1.209, roll: 0.225, amb: 0.353 } },
};
/** Từng loại tiếng: tier, trần giọng, khoảng cách tối thiểu ms, số bản khác nhau, dài tối đa giây, sức gõ, độ cứng cú chạm, tỉ lệ thời gian ngân. */
export const KINDS = {
  tap: { tier: 'routine', maxVoices: 3, minGapMs: 45, n: 3, sec: 0.7, hit: 0.62, hard: 1, ring: 0.55 }, hit: { tier: 'routine', maxVoices: 2, minGapMs: 90, n: 2, sec: 1.8, hit: 0.9, hard: 1.1, ring: 0.8 }, crit: { tier: 'feedback', maxVoices: 1, minGapMs: 250, n: 1, sec: 3.4, hit: 1, hard: 1.25, ring: 1 },
  wall: { tier: 'routine', maxVoices: 2, minGapMs: 200, n: 2, sec: 1.1, hit: 0.7, hard: 1.5, ring: 0.55 }, land: { tier: 'feedback', maxVoices: 2, minGapMs: 60, n: 1, sec: 1.6, hit: 1, hard: 0.55, ring: 0.7 }, out: { tier: 'stinger', maxVoices: 1, minGapMs: 500, n: 1, sec: 3.6, hit: 1, hard: 1.1, ring: 1 },
};
const TAU = Math.PI * 2, rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Cộng một mode tắt dần vào o từ mẫu i0 (bộ cộng hưởng hai cực, rẻ hơn gọi sin từng mẫu). */
function ping(o, sr, i0, hz, amp, t60) {
  if (amp < 1e-4 || hz > sr * 0.45) return; const r = Math.exp(-6.91 / (t60 * sr)), c = 2 * r * Math.cos(TAU * hz / sr), r2 = r * r; let y1 = 0, y2 = 0, x = amp * Math.sin(TAU * hz / sr); const end = Math.min(o.length, i0 + Math.ceil(t60 * sr * 1.15)); for (let i = i0; i < end; i++) { const y = c * y1 - r2 * y2 + x; x = 0; o[i] += y; y2 = y1; y1 = y; }
}
/** Một cú chạm: mọi mode cùng nổ, cú càng mềm thì mode cao càng hụt; thêm tiếng "tách" rất ngắn lúc hai mặt thép chạm nhau. */
function strike(o, sr, i0, S, R, amp, hard, ring) {
  for (const [hz, g, t] of S.modes) ping(o, sr, i0, hz * (1 + (R() - 0.5) * 0.004), (R() < 0.5 ? -1 : 1) * amp * g * (0.7 + R() * 0.6) * Math.exp(-((hz / (S.hard * hard)) ** 2)), t * ring);
  const n = Math.min(o.length - i0, sr * 0.012 | 0); let lp = 0; const k = Math.min(0.9, S.hard * hard / 5200); for (let i = 0; i < n; i++) { lp += ((R() * 2 - 1) - lp) * k; o[i0 + i] += lp * amp * 0.16 * Math.exp(-i / (sr * 0.0022)); }
}
/** Đưa đỉnh về v. warm: bão hoà nhẹ cho đỉnh nhọn thấp xuống, thân tiếng dày lên (loa điện thoại nghe ra được). */
const peak = (o, v = 0.85, warm = 0) => { let p = 0; for (const x of o) p = Math.max(p, Math.abs(x)); if (!p) return o; if (warm) { const m = Math.tanh(warm); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] / p * warm) / m * v; } else for (let i = 0; i < o.length; i++) o[i] *= v / p; return o; };
/** Lớp tiếng thật lấy từ tệp sẵn có, đổi cao độ, tắt nhanh hơn. s: { d, sr }. */
function sample(o, sr, i0, s, rate, amp, t60) { if (!s) return; let p = 0; for (let i = 0; i < s.d.length; i += 3) p = Math.max(p, Math.abs(s.d[i])); let a = 0; while (a < s.d.length && Math.abs(s.d[a]) < p * 0.08) a++; const q = rate * s.sr / sr, k = 6.91 / (t60 * 2 * sr); for (let i = 0; i0 + i < o.length; i++) { const x = a + i * q, j = x | 0; if (j + 1 >= s.d.length) break; o[i0 + i] += (s.d[j] + (s.d[j + 1] - s.d[j]) * (x - j)) / p * amp * Math.exp(-i * k); } }
/** Lưới đục lỗ rung: nhiều hạt kim loại rất nhỏ dồn ở đầu rồi thưa dần. */
function grit(o, sr, i0, R, n, sec, amp) { for (let i = 0; i < n; i++) { const u = R() ** 1.7, hz = 2300 + R() * 3600; ping(o, sr, i0 + (u * sec * sr | 0), hz, amp * (0.3 + R() * 0.7) * (1 - u) ** 1.4, 0.022 + R() * 0.02); } }
/** Tần số mẫu của từng loại: tiếng nền không có gì trên 6 kHz nên dựng ở nửa tần số. */
export const rateOf = (kind) => (kind === 'amb' ? 16000 : 32000);
/** Dựng một đoạn. smp(tên) trả { d, sr } hoặc null. build() nhả nhịp giữa các bước để hình không khựng; render() chạy một mạch. */
export function render(...a) { const g = build(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export function* build(key, kind, sr, v = 0, smp = () => null) {
  const S = SURFACES[key], K = KINDS[kind], R = rng(97 * v + kind.charCodeAt(0) * 31 + kind.length * 7 + key.charCodeAt(1)); if (kind === 'roll') return yield* roll(S, sr, R); if (kind === 'amb') return yield* ambience(key, sr, R, smp);
  const [file, rate, sa, st] = S.smp, long = Math.max(...S.modes.map((m) => m[2])) * K.ring, sec = Math.min(K.sec, Math.max(0.3, long * 1.05)) + (kind === 'out' ? 0.9 : S.rattle[0] ? 0.3 : 0), o = new Float32Array(Math.ceil(sec * sr)), i0 = 0;
  const hits = (at, n, d0, d1, k, a) => { let t = at, g = a; for (let i = 0; i < n; i++) { t += d0 + (d1 - d0) * (i / Math.max(1, n - 1)) * (0.85 + R() * 0.3); g *= k * (0.85 + R() * 0.3); strike(o, sr, t * sr | 0, S, R, g, K.hard * 0.8, K.ring * 0.5); if (S.grit) grit(o, sr, t * sr | 0, R, 8, 0.05, g * S.grit[2]); } };
  // sát thành: mép răng của con quay gõ một tràng rất nhanh, rồi thành mới ngân
  if (kind === 'wall') for (let i = 0; i < 6; i++) strike(o, sr, (i * 0.0125 + R() * 0.002) * sr | 0, S, R, K.hit * (1 - i / 7), K.hard, K.ring * (i ? 0.5 : 1)); else strike(o, sr, i0, S, R, K.hit, K.hard, K.ring);
  if (kind === 'land') { ping(o, sr, 0, 92, 0.9, 0.12); ping(o, sr, 0, 61, 0.6, 0.16); }
  sample(o, sr, i0, smp(file), rate * (1 + (R() - 0.5) * 0.02), sa * K.hit * (kind === 'tap' ? 0.6 : 1), st * (kind === 'tap' ? 0.5 : 1));
  if (S.grit) grit(o, sr, i0, R, S.grit[0] * (kind === 'tap' ? 0.4 : 1) | 0, S.grit[1] * (kind === 'tap' ? 0.4 : 1), S.grit[2] * K.hit);
  // văng khỏi sân: đồ vật bị hất chao đi chao lại rồi nằm yên, nhịp gõ dày dần như đồng xu sắp đổ
  if (kind === 'out') { let t = 0.16, g = 0.8, d = key === 'bat' ? 0.30 : 0.155; const n = key === 'bat' ? 3 : 11, q = key === 'bat' ? 0.62 : 0.80; for (let i = 0; i < n; i++) { strike(o, sr, t * sr | 0, S, R, g, K.hard * 0.7, K.ring * (key === 'bat' ? 0.7 : 0.6)); if (S.grit) grit(o, sr, t * sr | 0, R, 12, 0.07, g * S.grit[2]); t += d * (0.92 + R() * 0.16); d *= 0.86; g *= q; } } else if (S.rattle[0]) { const [n, a, b, k] = S.rattle; hits(0.012, kind === 'tap' ? Math.ceil(n / 2) : n, a, b, k, K.hit * 0.62); }
  const f = Math.min(o.length, sr * 0.05 | 0); for (let i = 0; i < f; i++) o[o.length - 1 - i] *= i / f; return peak(o, 0.85, S.warm);
}
const LOOP = 3; // giây một vòng miết
/** Mũi quay miết: nhiễu chạy qua vài mode ngắn. Lọc hai vòng liền rồi lấy vòng sau, nên đầu và cuối khớp nhau. */
function* roll(S, sr, R) {
  const n = LOOP * sr | 0, x = new Float32Array(n), o = new Float32Array(n), Q = S.roll; for (let i = 0; i < n; i++) { const t = i / n, w = 0.62 + 0.38 * Math.sin(TAU * t * 2 + 1) * Math.sin(TAU * t * 3); x[i] = (R() * 2 - 1) * w * (1 - Q.beat[1] + Q.beat[1] * Math.sin(TAU * t * Q.beat[0] * LOOP) ** 2); if (R() < 26 / sr) x[i] += (R() * 2 - 1) * 9; }
  if (Q.tick) for (let i = 0; i < 17; i++) { const j = (i + R() * 0.5) / 17 * n | 0; for (let k = 0; k < 40; k++) x[(j + k) % n] += (R() * 2 - 1) * 7 * Q.tick * Math.exp(-k / 12); } // vấp nẹp, vấp múi dập
  for (const [hz, g, t60] of Q.modes) { const r = Math.exp(-6.91 / (t60 * sr)), c = 2 * r * Math.cos(TAU * hz / sr), b = (1 - r) * 2; let y1 = 0, y2 = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const y = c * y1 - r * r * y2 + x[i] * b; y2 = y1; y1 = y; if (p) o[i] += y * g; } yield; }
  let l = 0, h = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { l += (x[i] - l) * 0.45; h += (l - h) * 0.08; if (p) o[i] += (l - h) * Q.hiss; } return peak(o, 0.7);
}
// ───── tiếng nền, chỉ những thứ dựng bằng mã mà phổ còn ra hình của nó: nồi nước dùng sôi, ve sầu, trống đình vọng xa, than hương nổ. Vịt kêu, lá xào xạc, tiếng người thì không (ra tiếng xì hoặc giả ngay), nên sân chảo không có tiếng nền (vol.amb = 0).
const AMB = 12;
/** Nhiễu lọc dải, vòng khép kín. env(t 0..1) là độ lớn, phải lặp theo t. */
function* band(o, sr, R, lo, hi, amp, env) { const n = o.length, a = 1 - Math.exp(-TAU * hi / sr), b = 1 - Math.exp(-TAU * lo / sr), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = R() * 2 - 1; let l = 0, l2 = 0, h = 0; for (let p = 0; p < 2; p++) for (let i = p ? 0 : Math.max(0, n - sr); i < n; i++) { l += (x[i] - l) * a; l2 += (l - l2) * a; h += (l2 - h) * b; if (p) o[i] += (l2 - h) * amp * env(i / n); if (i % 48000 === 0) yield; } yield; }
function wrapAdd(o, i0, f) { const n = o.length; for (let i = 0; i < f.length; i++) o[(i0 + i) % n] += f[i]; }
function* ambience(key, sr, R, smp) {
  const n = AMB * sr | 0, o = new Float32Array(n), S = (t, k, p) => Math.sin(TAU * (t * k + p)), gust = (t) => 0.62 + 0.18 * S(t, 2, 0.1) + 0.12 * S(t, 5, 0.4) + 0.07 * S(t, 11, 0.7);
  if (key === 'dia') { const k = 0.1; yield* band(o, sr, R, 900, 4200, k, gust); for (let i = 0; i < 240 * k; i++) { const t = R(); if (R() > gust(t) * 1.3) continue; ping(o, sr, t * (n - sr * 0.05) | 0, 2600 + R() * 2800, 0.05 * k * R(), 0.012); } } // gió dồn từng đợt, lá cọ vào nhau
  if (key === 'dia') for (const [hz, hum, amp, at] of [[4650, 93, 0.30, 0.05], [5230, 117, 0.22, 0.52]]) { let l = 0, y1 = 0, y2 = 0; const r = Math.exp(-TAU * 260 / sr), c = 2 * r * Math.cos(TAU * hz / sr); void l; for (let i = 0; i < n; i++) { const t = i / n, u = (t - at + 1) % 1, e = u < 0.46 ? Math.min(1, u / 0.09) * Math.min(1, (0.46 - u) / 0.12) : 0, p = Math.max(0, Math.sin(TAU * hum * (AMB * t) + 0.6 * S(t, 9, 0))) ** 3, y = c * y1 - r * r * y2 + (R() * 2 - 1) * (1 - r); y2 = y1; y1 = y; o[i] += y * p * e * amp * 5; if (i % 24000 === 0) yield; } } // ve: tiếng rít trong dải hẹp, đập đều theo nhịp màng, từng con một kêu rồi nghỉ
  if (key === 'mam') { yield* band(o, sr, R, 90, 420, 0.38, (t) => 0.7 + 0.3 * S(t, 7, 0.2)); yield* band(o, sr, R, 2200, 6000, 0.12, (t) => 0.7 + 0.3 * S(t, 4, 0.6)); for (let i = 0; i < 420; i++) { const f0 = 260 + R() * R() * 900, len = (0.018 + R() * 0.045) * sr | 0, f = new Float32Array(len), a = 0.05 + R() * 0.16; let ph = 0; for (let k = 0; k < len; k++) { const u = k / len; ph += TAU * f0 * (1 + 0.55 * u * u) / sr; f[k] = Math.sin(ph) * a * Math.sin(Math.PI * Math.min(1, u * 5) / 2) * (1 - u) ** 2; } wrapAdd(o, R() * n | 0, f); } } // nồi nước dùng sôi lăn tăn: bong bóng vỡ, cao độ vút lên
  if (key === 'bat') { yield* band(o, sr, R, 120, 700, 0.22, gust); const s = smp('f_drum'); for (const [t, a] of [[0.02, 1], [0.27, 0.62], [0.335, 0.5], [0.52, 1], [0.77, 0.6]]) { const f = new Float32Array(sr * 1.5 | 0), q = new Float32Array(f.length); if (s) sample(f, sr, 0, s, 0.82, a, 1.1); else { ping(f, sr, 0, 84, a, 0.5); ping(f, sr, 0, 131, a * 0.4, 0.3); } let l = 0, l2 = 0; for (let i = 0; i < f.length; i++) { l += (f[i] - l) * 1440 / sr; l2 += (l - l2) * 2880 / sr; q[i] = l2; } const w = new Float32Array(f.length + sr); for (const [d, g] of [[0, 1], [0.083, 0.42], [0.161, 0.3], [0.247, 0.2], [0.391, 0.12]]) for (let i = 0; i < q.length; i++) w[i + (d * sr | 0)] += q[i] * g * 1.6; wrapAdd(o, t * n | 0, w); yield; } for (let i = 0; i < 95; i++) { const f = new Float32Array(sr * 0.012 | 0), a = 0.03 + R() ** 4 * 0.22; ping(f, sr, 0, 1700 + R() * 3600, a, 0.004 + R() * 0.006); wrapAdd(o, R() * n | 0, f); } } // trống đình vọng từ xa (tiếng trống sẵn có, nghe qua tường và sân), than hương nổ lách tách
  return peak(o, 0.7);
}
/** Sân đang dùng. arena.js và arena-lite.js gọi khi dựng hay đổi sân; audio.js nghe theo. */
const heard = []; export const surface = { key: null }; export const onSurface = (f) => { heard.push(f); if (surface.key) f(surface.key); };
export function setSurface(k) { const q = SURFACES[k] ? k : null; if (q === surface.key) return; surface.key = q; for (const f of heard) f(q); }
