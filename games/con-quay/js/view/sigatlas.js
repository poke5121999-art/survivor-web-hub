// Tấm hình của mọi hiệu ứng part, vẽ bằng canvas lúc nạp (không tệp ảnh): 64 ô 256 px + 4 hình sàn 512 px.
import * as THREE from '../../vendor/three.module.min.js';
const TAU = Math.PI * 2, G = 8, S = 256;
export const seed = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const CELL = {};
let tex = null;
const NAMES = ('soft needle slash ringT ringB burst smoke puff flame fang feather paper coin leaf claw maskR maskW maskK shardA shardB tile hex vinyl glass jawU jawD sawd magnet pinwheel hammer '
  + 'gear nut wrench screw steam lid drop bubble jelly stoneA stoneB stake birdL drumR stick wing husk snow tread mini sword grape demon fuse prism cloud swirl fan chev doll fish ball bar star4').split(' ');
/** Vẽ từng ô một. Phải vẽ bằng CPU và ép xong ngay từng ô (getImageData): để mặc định thì 68 ô đầy bóng nhoè dồn hết cho GPU của máy yếu, cả trang đứng hình ba giây. */
export const atlas = () => { if (!tex) { const it = steps(); while (!it.next().done); } return tex; };
export async function warmAtlas(drip) { if (!tex) await drip(steps()); }
function* steps() {
  const cv = document.createElement('canvas'); cv.width = G * S; cv.height = G * S + 512;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round';
  const H = cv.height, Wd = cv.width, R0 = seed(7), B = (d) => new Path2D(d);
  const P = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const F = (c) => { g.fillStyle = c; g.fill(); }, St = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const Ci = (x, y, r, a = 0, b = TAU) => { g.beginPath(); g.arc(x, y, r, a, b); }, El = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); };
  const stops = (q, st) => { st.forEach(([o, c]) => q.addColorStop(o, c)); return q; };
  const rad = (r, st, x = 0, y = 0) => stops(g.createRadialGradient(x, y, 0, x, y, r), st), lin = (x0, y0, x1, y1, st) => stops(g.createLinearGradient(x0, y0, x1, y1), st);
  const glow = (c, b) => { g.shadowColor = c; g.shadowBlur = b; }, cut = (fn) => { g.globalCompositeOperation = 'destination-out'; fn(); g.globalCompositeOperation = 'source-over'; };
  const poly = (n, r, a0 = 0) => P(Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * TAU) * r, Math.sin(a0 + i / n * TAU) * r]));
  const star = (n, r0, r1, j = 0, a0 = 0) => P(Array.from({ length: n * 2 }, (_, i) => { const r = (i % 2 ? r0 : r1) * (1 - j * R0()), a = a0 + i / n / 2 * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }));
  const LAC = 'M-122,-8 L-58,-26 C-50,-44 -34,-44 -28,-28 L28,-10 L-10,-96 L40,-30 L62,-8 L122,-34 L96,0 L122,20 L58,14 L20,30 L30,86 L-10,34 C-40,26 -52,10 -58,-12Z';
  function mask(a, b, ink, ac, kind) {
    const p = B('M0,-120 C62,-120 98,-78 96,-20 C94,50 52,104 0,122 C-52,104 -94,50 -96,-20 C-98,-78 -62,-120 0,-120Z');
    glow(kind === 2 ? '#c060ff' : kind ? '#ffffff' : '#ff4030', 12); g.fillStyle = rad(160, [[0, a], [1, b]], 0, -20); g.fill(p); g.shadowBlur = 0; g.save(); g.clip(p);
    // Lông mày và viền mắt kiểu hát bội: nét cong hất ngược lên thái dương.
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1); g.fillStyle = kind === 1 ? ink : kind ? ac : ink; g.fill(B('M8,-34 C30,-70 66,-84 94,-104 C92,-66 62,-44 10,-22Z'));
      g.fillStyle = kind === 1 ? ac : '#fff'; g.fill(B('M14,-6 C36,-30 62,-26 82,-40 C78,-8 48,14 16,6Z')); Ci(42, -8, 11); F(kind === 2 ? '#d02020' : '#111');
      g.strokeStyle = kind === 0 ? '#ffd23f' : kind === 1 ? ink : '#f3ead2'; g.lineWidth = 8; g.stroke(B('M22,30 C60,24 74,48 56,66 C44,76 32,62 42,54')); g.restore();
    }
    g.fillStyle = kind === 0 ? '#ffd23f' : ac; g.fill(B('M0,-116 C12,-96 12,-66 0,-46 C-12,-66 -12,-96 0,-116Z')); g.fillStyle = kind === 2 ? '#d02020' : ink; g.fill(B('M-34,74 C-14,64 14,64 34,74 C18,94 -18,94 -34,74Z')); g.fillStyle = '#fff'; g.fillRect(-20, 73, 40, 6); g.restore(); g.strokeStyle = kind === 2 ? '#f3ead2' : '#ffe6a0'; g.lineWidth = 6; g.stroke(p);
  }
  function ceramic(p) {
    P(p); F('#8a5a34'); g.save(); g.clip(); P(p.map(([x, y]) => [x * 0.93 - 3, y * 0.93 - 5])); F(lin(-90, -90, 90, 90, [[0, '#fff'], [1, '#cddcf0']])); g.clip();
    Ci(-60, 80, 90); St('#1d4fae', 12); Ci(-60, 80, 62); St('#5f8fe0', 7); for (const a of [0, 1, 2]) { El(34 + a * 8, -46 + a * 24, 9, 24, 0.9 + a * 0.8); F('#1d4fae'); } g.restore();
  }
  function stone(p) {
    P(p); F(lin(-60, -100, 60, 100, [[0, '#d98a52'], [0.5, '#8f4a26'], [1, '#43200f']])); g.save(); g.clip();
    for (let i = 0; i < 26; i++) { const x = R0() * 200 - 100, y = R0() * 200 - 100, r = 5 + R0() * 13; Ci(x, y, r); F('rgba(50,20,8,.62)'); Ci(x + 2, y + 4, r, 0.2, 2.6); St('rgba(255,190,130,.55)', 3); } g.restore(); P(p); St('#ffc58a', 5);
  }
  function jaw(up) {
    glow('#b04bff', 16); g.fillStyle = lin(0, -60, 0, 80, [[0, '#2a0f45'], [1, '#0c0318']]); g.fill(B('M-122,40 C-118,-60 -60,-104 0,-104 C60,-104 118,-60 122,40 C100,-6 60,-30 0,-30 C-60,-30 -100,-6 -122,40Z')); g.strokeStyle = '#c878ff'; g.lineWidth = 5; g.stroke(B('M-122,40 C-118,-60 -60,-104 0,-104 C60,-104 118,-60 122,40'));
    const t = up ? [[-66, 118, 17], [66, 118, 17], [-100, 60, 10], [100, 60, 10], [-34, 24, 11], [34, 24, 11], [0, 14, 11]] : [[-84, 70, 13], [84, 70, 13], [-48, 40, 11], [48, 40, 11], [-16, 22, 11], [16, 22, 11]];
    for (const [x, y, w] of t) { const y0 = -28 + Math.abs(x) * 0.42; P([[x - w, y0], [x + w, y0], [x * 0.96, y]]); F('#fff'); }
  }
  const D = {
    soft() { g.fillStyle = rad(124, [[0, '#fff'], [0.16, 'rgba(255,255,255,.62)'], [0.45, 'rgba(255,255,255,.16)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(-128, -128, 256, 256); },
    needle() { glow('#fff', 16); g.fillStyle = lin(0, -120, 0, 120, [[0, 'rgba(255,255,255,0)'], [0.12, '#fff'], [0.35, '#fff'], [1, 'rgba(255,255,255,0)']]); const p = B('M0,-122 Q13,-60 0,122 Q-13,-60 0,-122Z'); g.fill(p); g.fill(p); },
    slash() { glow('#fff', 12); g.fillStyle = lin(-120, 0, 120, 0, [[0, 'rgba(255,255,255,0)'], [0.3, '#fff'], [0.8, '#fff'], [1, 'rgba(255,255,255,.5)']]); const p = B('M-120,52 Q0,-88 120,42 Q4,-28 -120,52Z'); g.fill(p); g.fill(p); },
    ringT() { glow('#fff', 14); Ci(0, 0, 104); St('#fff', 7); Ci(0, 0, 104); St('#fff', 4); },
    ringB() { glow('#fff', 10); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + R0() * 0.3; Ci(0, 0, 100 + R0() * 6, a, a + 0.25 + R0() * 0.36); St('#fff', 5 + R0() * 12); } },
    burst() { glow('#fff', 8); star(13, 44, 124, 0.34); F('#fff'); star(13, 26, 70, 0.2, 0.3); F('#fff'); },
    smoke() { for (let i = 0; i < 26; i++) { const a = R0() * TAU, r = R0() * 62, q = 24 + R0() * 38, x = Math.cos(a) * r, y = Math.sin(a) * r; Ci(x, y, q); F(rad(q, [[0, 'rgba(255,255,255,.26)'], [1, 'rgba(255,255,255,0)']], x, y)); } },
    puff() { const L = [[-46, 18, 52], [40, 24, 56], [0, -26, 62], [-8, 34, 50], [66, -8, 34], [-74, -14, 34]]; for (const [x, y, r] of L) { Ci(x, y, r); F('#fff'); } g.globalCompositeOperation = 'source-atop'; for (const [x, y, r] of L.slice(0, 3)) { Ci(x, y, r); F(rad(r, [[0.55, 'rgba(120,130,150,0)'], [1, 'rgba(120,130,150,.42)']], x - 8, y - 12)); } },
    flame() { glow('#ff7a1f', 18); g.fillStyle = lin(0, -110, 0, 110, [[0, '#ff3a08'], [0.45, '#ff8a1f'], [1, '#ffd25a']]); g.fill(B('M0,-120 C22,-70 74,-40 62,30 C56,84 26,116 0,116 C-30,116 -64,86 -60,30 C-58,0 -34,-14 -36,-52 C-14,-40 -8,-70 0,-120Z')); g.shadowBlur = 0; g.fillStyle = lin(0, -40, 0, 110, [[0, '#ffd25a'], [1, '#fffbe8']]); g.fill(B('M2,-40 C14,0 40,16 32,58 C28,92 10,104 0,104 C-20,104 -34,84 -30,52 C-24,28 -4,14 2,-40Z')); },
    fang() { glow('#ff5a10', 20); const p = B('M-64,-108 C-10,-122 52,-108 66,-86 C74,0 40,84 -22,122 C-6,60 -24,-20 -64,-108Z'); g.fillStyle = lin(0, -110, -10, 120, [[0, '#3a1712'], [0.3, '#8f2408'], [0.65, '#ff6a14'], [1, '#fff3c0']]); g.fill(p); g.clip(p); glow('#ffb040', 12); g.strokeStyle = '#ffd060'; g.lineWidth = 6; for (const d of ['M-50,-90 L-10,-60 L-24,-30 L20,-4 L4,34 L16,60', 'M50,-100 L30,-64 L48,-30 L20,-4', 'M-10,-60 L30,-64', 'M4,34 L-14,64']) g.stroke(B(d)); },
    feather() {
      g.rotate(0.12); g.fillStyle = lin(0, -120, 0, 120, [[0, '#fff3b0'], [0.3, '#ffb52a'], [0.7, '#ff5a14'], [1, '#b01c08']]); g.fill(B('M0,-122 C40,-84 48,-10 30,54 C22,82 8,96 0,122 C-8,96 -22,82 -30,54 C-48,-10 -40,-84 0,-122Z'));
      g.globalCompositeOperation = 'source-atop'; for (let i = -8; i < 8; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, i * 14 + 18); g.quadraticCurveTo(s * 20, i * 14 + 6, s * 52, i * 14 - 22); St(i % 2 ? 'rgba(130,20,0,.45)' : 'rgba(255,240,170,.5)', 3); }
      cut(() => { P([[20, 30], [60, 6], [60, 22]]); F('#000'); P([[-24, -30], [-60, -60], [-60, -40]]); F('#000'); }); g.beginPath(); g.moveTo(0, -108); g.lineTo(0, 124); St('#fff6c8', 6);
    },
    paper() { P([[-70, -58], [38, -84], [86, 20], [30, 74], [-20, 52], [-84, 66]]); F('#d4141c'); g.clip(); P([[-90, -20], [90, -60], [90, -40], [-90, 6]]); F('#f7c33c'); P([[30, 80], [0, 20], [90, -10], [90, 90]]); F('#8f0a12'); },
    coin() {
      Ci(0, 0, 118); F('#7a4a10'); Ci(0, 0, 112); F(lin(-90, -90, 90, 90, [[0, '#fff0a8'], [0.45, '#e2a52c'], [1, '#93590f']])); Ci(0, 0, 94); St('#7a4a10', 7); g.fillStyle = '#7a4a10';
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4); g.fillRect(-18, -80, 36, 7); g.fillRect(-4, -84, 8, 34); g.fillRect(-20, -64, 40, 6); g.fillRect(-14, -52, 28, 6); g.restore(); } g.clearRect(-28, -28, 56, 56); g.strokeStyle = '#fff0a8'; g.lineWidth = 7; g.strokeRect(-31, -31, 62, 62);
    },
    leaf() { g.fillStyle = lin(-50, 0, 50, 0, [[0, '#0e7a52'], [0.5, '#4fe39a'], [1, '#12966a']]); g.fill(B('M0,-120 C62,-70 62,40 0,118 C-62,40 -62,-70 0,-120Z')); g.beginPath(); g.moveTo(0, -112); g.lineTo(0, 122); St('#d8ffe4', 5); for (let i = -4; i < 5; i++) { g.beginPath(); g.moveTo(-38, i * 20 - 8); g.lineTo(0, i * 20 + 10); g.lineTo(38, i * 20 - 8); St('rgba(216,255,228,.55)', 3); } },
    claw() { glow('#fff', 10); const p = B('M-20,-124 C34,-60 34,40 -4,124 C0,50 -6,-30 -20,-124Z'); g.fillStyle = '#fff'; g.fill(p); g.fill(p); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.stroke(B('M26,-60 C40,-10 34,40 20,80')); },
    maskR() { mask('#c4120e', '#7a0606', '#111', '#fff', 0); }, maskW() { mask('#f6f1e4', '#c9bfa8', '#1a1a1a', '#c4120e', 1); }, maskK() { mask('#17141c', '#000', '#f3ead2', '#b04bff', 2); },
    shardA() { ceramic([[-92, -64], [40, -98], [92, 10], [10, 88], [-58, 44]]); }, shardB() { ceramic([[-40, -112], [66, -30], [30, 104], [-70, 20]]); },
    tile() {
      P([[-112, -112], [112, -112], [112, 112], [-112, 112]]); F('#6b4426'); g.fillStyle = lin(-90, -100, 90, 100, [[0, '#ffffff'], [1, '#d5e2f0']]); g.fillRect(-102, -102, 204, 204); g.save(); g.beginPath(); g.rect(-90, -90, 180, 180); St('#1d4fae', 6); g.clip();
      for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); El(0, -44, 14, 28); F(i % 2 ? '#1d4fae' : '#5f8fe0'); g.restore(); } Ci(0, 0, 16); F('#1d4fae'); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Ci(x * 90, y * 90, 34); St('#1d4fae', 6); } g.restore();
    },
    hex() { poly(6, 120); F(rad(120, [[0, 'rgba(60,190,150,.25)'], [0.7, 'rgba(24,120,96,.5)'], [1, 'rgba(8,60,52,.8)']])); glow('#9dffd8', 14); poly(6, 112); St('#c8ffe8', 9); poly(6, 76); St('rgba(190,255,228,.75)', 5); poly(6, 40); St('rgba(190,255,228,.6)', 5); },
    vinyl() { Ci(0, 0, 122); F('#0e0c14'); for (let r = 52; r < 120; r += 5) { Ci(0, 0, r); St(`rgba(190,170,230,${0.1 + 0.14 * (r % 3)})`, 1.6); } for (const a of [0.5, 0.5 + Math.PI]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 120, a, a + 0.42); F('rgba(214,170,255,.36)'); } Ci(0, 0, 44); F('#ff5a24'); Ci(0, 0, 30); St('#ffd08a', 4); Ci(0, 0, 7); F('#0e0c14'); },
    glass() {
      for (const y of [-118, 100]) { g.fillStyle = lin(-70, 0, 70, 0, [[0, '#5b3510'], [0.4, '#f2c060'], [1, '#6a3e12']]); g.fillRect(-78, y, 156, 18); }
      const p = B('M-58,-98 L58,-98 C58,-40 10,-22 10,0 C10,22 58,40 58,98 L-58,98 C-58,40 -10,22 -10,0 C-10,-22 -58,-40 -58,-98Z'); g.fillStyle = 'rgba(200,170,255,.3)'; g.fill(p); g.save(); g.clip(p); glow('#b04bff', 14); g.fillStyle = '#c878ff'; g.fill(B('M-60,-52 Q0,-34 60,-52 L0,6Z')); g.fillRect(-3, 0, 6, 98); g.fill(B('M-60,98 Q0,22 60,98Z')); g.restore(); g.strokeStyle = '#efe2ff'; g.lineWidth = 6; g.stroke(p);
    },
    jawU() { jaw(1); }, jawD() { g.scale(1, -1); jaw(0); },
    sawd() { // đĩa cưa thép: răng xéo, rãnh thoát nhiệt, lỗ trục
      const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; p.push([Math.cos(a) * 122, Math.sin(a) * 122], [Math.cos(a + 0.09) * 94, Math.sin(a + 0.09) * 94], [Math.cos(a + 0.34) * 100, Math.sin(a + 0.34) * 100]); }
      P(p); F(lin(-90, -90, 90, 90, [[0, '#ffffff'], [0.35, '#8fa2ba'], [0.55, '#eef5ff'], [1, '#4a586c']])); St('#ffffff', 4); Ci(0, 0, 84); St('rgba(40,54,74,.7)', 4); Ci(0, 0, 44); F('#2a3444'); Ci(0, 0, 38); St('#ff8a3a', 7);
      for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); g.strokeStyle = '#1c2636'; g.lineWidth = 7; g.stroke(B('M54,0 Q66,8 78,4')); g.restore(); } cut(() => { Ci(0, 0, 16); F('#000'); });
    },
    magnet() {
      g.lineCap = 'butt'; g.beginPath(); g.arc(0, 10, 72, Math.PI, 1.5 * Math.PI); St('#e8262a', 50); g.beginPath(); g.arc(0, 10, 72, 1.5 * Math.PI, TAU); St('#2a62ff', 50); g.fillStyle = '#e8262a'; g.fillRect(-97, 9, 50, 50); g.fillStyle = '#2a62ff'; g.fillRect(47, 9, 50, 50);
      g.fillStyle = lin(-97, 0, 97, 0, [[0, '#fff'], [0.3, '#a9b6c8'], [0.7, '#fff'], [1, '#a9b6c8']]); g.fillRect(-97, 58, 50, 40); g.fillRect(47, 58, 50, 40); g.beginPath(); g.arc(0, 10, 84, Math.PI * 1.1, Math.PI * 1.9); St('rgba(255,255,255,.55)', 7);
    },
    pinwheel() { ['#ff4d4d', '#ffd23f', '#3fe0b0', '#4f9dff'].forEach((c, i) => { g.save(); g.rotate(i * TAU / 4); P([[0, 0], [0, -118], [92, -92], [30, -30]]); F(c); P([[0, 0], [0, -118], [38, -108]]); F('#fff'); P([[0, 0], [30, -30], [92, -92], [70, -30]]); F('rgba(0,0,0,.25)'); g.restore(); }); Ci(0, 0, 13); F('#ffd978'); St('#7a4a10', 4); },
    hammer() { g.fillStyle = lin(-14, 0, 14, 0, [[0, '#7c4e22'], [0.5, '#e8c48e'], [1, '#7c4e22']]); g.fillRect(-15, -124, 30, 130); const p = [[-108, 0], [-92, -28], [92, -28], [108, 0], [108, 84], [92, 112], [-92, 112], [-108, 84]]; P(p); F(lin(0, -28, 0, 112, [[0, '#8b97a8'], [0.35, '#4a5361'], [1, '#20252e']])); St('#c6d2e2', 7); P([[-92, 112], [92, 112], [108, 84], [-108, 84]]); F('#eef4ff'); g.font = '900 62px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#b8c4d4'; g.fillText('100', 0, 62); },
    gear() { const p = []; for (let i = 0; i < 12; i++) for (const [o, r] of [[0, 92], [0.18, 92], [0.27, 120], [0.73, 120], [0.82, 92]]) p.push([Math.cos((i + o) / 12 * TAU) * r, Math.sin((i + o) / 12 * TAU) * r]); P(p); F(lin(-90, -90, 90, 90, [[0, '#ffe39a'], [0.5, '#c98a2c'], [1, '#70420e']])); St('#fff0c0', 5); cut(() => { Ci(0, 0, 54); F('#000'); }); Ci(0, 0, 56); St('#fff0c0', 6); },
    nut() { poly(6, 120); F(lin(-90, -90, 90, 90, [[0, '#ffffff'], [0.4, '#a9b7c9'], [1, '#465264']])); poly(6, 112); St('#fff', 6); Ci(0, 0, 74); St('#5b6678', 10); cut(() => { Ci(0, 0, 66); F('#000'); }); },
    wrench() { g.fillStyle = lin(-20, 0, 20, 0, [[0, '#7d8ba0'], [0.5, '#fff'], [1, '#7d8ba0']]); g.fillRect(-17, -50, 34, 150); Ci(0, -76, 46); F('#c9d6e6'); g.clearRect(-20, -128, 40, 56); Ci(0, 100, 24); F('#c9d6e6'); cut(() => { Ci(0, 100, 11); F('#000'); }); },
    screw() { const m = lin(-70, 0, 70, 0, [[0, '#7a5230'], [0.35, '#ffe0b8'], [1, '#6b3d1c']]); P([[-62, -120], [62, -120], [72, -96], [62, -74], [-62, -74], [-72, -96]]); F(m); g.fillRect(-30, -74, 60, 150); P([[-30, 76], [30, 76], [0, 122]]); F(m); for (let y = -62; y < 88; y += 20) { const w = y > 64 ? 30 : 46; P([[-w, y + 12], [w, y - 6], [w, y + 4], [-w, y + 22]]); F('#ffb46a'); P([[-w, y + 20], [w, y + 2], [w, y + 6], [-w, y + 24]]); F('#4c2a12'); } },
    steam() { g.strokeStyle = '#fff'; glow('#fff', 14); for (const [d, w] of [['M-50,120 C-90,60 -10,20 -50,-40 C-70,-76 -40,-100 -24,-112', 24], ['M10,120 C-26,66 50,30 14,-30 C-4,-66 24,-86 36,-100', 32], ['M66,120 C40,80 90,50 70,4 C58,-22 74,-40 84,-50', 19]]) { g.lineWidth = w; g.stroke(B(d)); } },
    lid() { g.fillStyle = lin(0, -40, 0, 50, [[0, '#ffffff'], [1, '#9fb0c4']]); g.fill(B('M-118,40 C-112,-40 -60,-70 0,-70 C60,-70 112,-40 118,40Z')); g.fillStyle = '#e23b3b'; g.fillRect(-120, 36, 240, 20); Ci(0, -84, 20); F('#2a3140'); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 8; g.stroke(B('M-84,6 C-72,-28 -46,-44 -20,-50')); },
    drop() { g.fillStyle = lin(-50, -60, 50, 100, [[0, '#fff'], [0.35, '#cfd8e6'], [1, '#6f7d92']]); g.fill(B('M0,-116 C30,-50 66,-8 66,44 C66,88 36,116 0,116 C-36,116 -66,88 -66,44 C-66,-8 -30,-50 0,-116Z')); El(-24, 40, 13, 28, 0.3); F('rgba(255,255,255,.95)'); },
    bubble() { Ci(0, 0, 110); F(rad(112, [[0.5, 'rgba(255,255,255,.04)'], [0.88, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,.9)']])); El(-46, -50, 22, 34, 0.8); F('#fff'); Ci(44, 54, 10); F('#fff'); },
    jelly() {
      const p = B('M-76,-92 C-104,-120 -40,-126 -36,-96 C-14,-106 14,-106 36,-96 C40,-126 104,-120 76,-92 C98,-52 76,-34 66,-24 C110,-20 118,20 78,22 C76,40 74,50 70,60 C104,82 92,118 52,112 C30,108 28,94 0,94 C-28,94 -30,108 -52,112 C-92,118 -104,82 -70,60 C-74,50 -76,40 -78,22 C-118,20 -110,-20 -66,-24 C-76,-34 -98,-52 -76,-92Z');
      g.fillStyle = rad(150, [[0, 'rgba(255,120,130,.85)'], [0.6, 'rgba(240,30,60,.8)'], [1, 'rgba(150,0,30,.95)']], -20, -30); g.fill(p); g.strokeStyle = '#ffc0c8'; g.lineWidth = 5; g.stroke(p); El(-36, -70, 12, 22, 0.7); F('rgba(255,255,255,.9)'); El(-34, 16, 11, 26, 0.3); F('rgba(255,255,255,.9)'); for (const x of [-18, 22]) { Ci(x, -52, 8); F('#7a0018'); }
    },
    stoneA() { stone([[-96, 20], [-60, -80], [20, -104], [96, -40], [84, 60], [10, 104], [-70, 80]]); }, stoneB() { stone([[-80, -60], [0, -110], [90, -70], [70, 40], [100, 90], [-40, 100], [-104, 30]]); },
    stake() { g.fillStyle = lin(-30, 0, 30, 0, [[0, '#4a2c14'], [0.4, '#a8713a'], [1, '#3a200c']]); g.fill(B('M-26,122 L-30,-40 L0,-122 L30,-40 L26,122Z')); g.strokeStyle = 'rgba(40,20,6,.6)'; g.lineWidth = 4; g.stroke(B('M-10,120 L-8,-30 M12,120 L10,-20')); g.fillStyle = lin(-30, 0, 30, 0, [[0, '#6b7686'], [0.4, '#fff'], [1, '#5a6474']]); g.fill(B('M-30,-34 L0,-124 L30,-34Z')); g.fillStyle = '#d9b26a'; g.fillRect(-30, 30, 60, 10); g.fillRect(-30, 46, 60, 10); },
    birdL() { glow('#ffd890', 10); g.fillStyle = '#ffe9b0'; g.fill(B(LAC)); Ci(-46, -22, 5); F('#5a3a10'); },
    drumR() { Ci(0, 0, 122); F('#8f0a12'); for (let i = 0; i < 24; i++) { Ci(Math.cos(i / 24 * TAU) * 110, Math.sin(i / 24 * TAU) * 110, 7); F('#ffd060'); } Ci(0, 0, 98); F(rad(98, [[0, '#fff4d8'], [1, '#e0bf8a']])); Ci(0, 0, 52); St('#c4120e', 9); star(5, 17, 42, 0, -Math.PI / 2 + 0.628); g.save(); g.rotate(-Math.PI / 2); star(8, 20, 40); F('#c4120e'); g.restore(); },
    stick() { g.fillStyle = lin(-10, 0, 10, 0, [[0, '#8a5526'], [0.5, '#f0c080'], [1, '#6a3c14']]); g.fillRect(-9, -90, 18, 212); Ci(0, -98, 26); F('#c4120e'); Ci(-8, -106, 8); F('rgba(255,255,255,.5)'); },
    wing() { const p = B('M-20,120 C-60,40 -50,-70 10,-120 C70,-90 60,30 -20,120Z'); g.fillStyle = 'rgba(255,210,130,.3)'; g.fill(p); g.save(); g.clip(p); g.strokeStyle = 'rgba(255,240,200,.95)'; g.lineWidth = 3.5; g.stroke(B('M-20,120 C-10,40 -10,-40 10,-120 M-20,120 C10,40 26,-20 36,-90 M-20,120 C-34,40 -36,-20 -20,-90 M-40,20 L44,-10 M-46,-20 L46,-46 M-34,60 L24,40 M-36,-60 L40,-80')); g.restore(); g.strokeStyle = '#fff0c8'; g.lineWidth = 6; g.stroke(p); },
    husk() {
      const p = B('M0,-110 C34,-112 62,-90 58,-62 C70,-40 60,-10 52,10 C48,60 24,110 0,122 C-24,110 -48,60 -52,10 C-60,-10 -70,-40 -58,-62 C-62,-90 -34,-112 0,-110Z'); g.fillStyle = lin(0, -110, 0, 120, [[0, 'rgba(255,190,90,.85)'], [1, 'rgba(180,90,20,.7)']]); g.fill(p); g.strokeStyle = '#ffe6b0'; g.lineWidth = 6; g.stroke(p);
      for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-46 + i * 5, 14 + i * 16); g.quadraticCurveTo(0, 28 + i * 16, 46 - i * 5, 14 + i * 16); St('rgba(110,50,8,.7)', 5); } for (const x of [-44, 44]) { Ci(x, -86, 13); F('#5a2408'); } g.strokeStyle = '#fff8e0'; g.lineWidth = 9; glow('#fff', 10); g.stroke(B('M0,-100 L4,-60 L-5,-30 L3,4'));
    },
    snow() { glow('#bff4ff', 10); for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.strokeStyle = '#f2fdff'; g.lineWidth = 9; g.stroke(B('M0,0 L0,-118 M0,-56 L-28,-84 M0,-56 L28,-84 M0,-86 L-18,-106 M0,-86 L18,-106')); g.restore(); } },
    tread() { for (let y = -160; y < 128; y += 32) for (const s of [-1, 1]) { P([[s * 66, y + 4], [s * 6, y + 18], [s * 6, y + 30], [s * 66, y + 16]]); F('#fff'); } g.fillRect(-82, -128, 9, 256); g.fillRect(73, -128, 9, 256); },
    mini() { g.fillStyle = lin(-90, 0, 90, 0, [[0, '#1f62c8'], [0.4, '#bfeaff'], [1, '#1a3f8c']]); g.fill(B('M-112,-30 L112,-30 L84,14 L22,40 L0,110 L-22,40 L-84,14Z')); g.fillStyle = '#ffd060'; g.fillRect(-112, -42, 224, 16); g.fillStyle = lin(-20, 0, 20, 0, [[0, '#8fa0b8'], [0.5, '#fff'], [1, '#8fa0b8']]); g.fillRect(-14, -100, 28, 58); },
    sword() { glow('#7fd8ff', 14); g.fillStyle = lin(-22, 0, 22, 0, [[0, '#5ab8ff'], [0.48, '#eaffff'], [0.52, '#a8e4ff'], [1, '#2a78d8']]); g.fill(B('M0,-126 L20,-96 L16,58 L-16,58 L-20,-96Z')); g.shadowBlur = 0; g.fillStyle = '#ffd060'; g.fillRect(-46, 56, 92, 14); g.fillStyle = '#1a3a7a'; g.fillRect(-9, 70, 18, 40); Ci(0, 116, 11); F('#ffd060'); },
    grape() { Ci(0, 0, 108); F(rad(150, [[0, '#e0a0ff'], [0.35, '#8a2be0'], [1, '#2c0660']], -34, -40)); El(-40, -48, 20, 32, 0.7); F('rgba(255,255,255,.85)'); },
    demon() {
      glow('#ff1a1a', 20); const p = B('M-40,-34 C-70,-60 -96,-90 -84,-124 C-116,-90 -118,-40 -86,-4 C-92,40 -60,96 0,122 C60,96 92,40 86,-4 C118,-40 116,-90 84,-124 C96,-90 70,-60 40,-34 C20,-46 -20,-46 -40,-34Z'); g.fillStyle = lin(0, -120, 0, 120, [[0, '#5a0a10'], [0.4, '#23252e'], [1, '#0c0d12']]); g.fill(p); g.strokeStyle = '#ff3a2a'; g.lineWidth = 6; g.stroke(p);
      for (const s of [-1, 1]) { P([[s * 62, 4], [s * 14, 24], [s * 22, 36], [s * 56, 26]]); F('#ffec9a'); } P([[-44, 62], [-34, 88], [-26, 64], [-12, 90], [0, 64], [12, 90], [26, 64], [34, 88], [44, 62], [30, 56], [-30, 56]]); F('#ff4a2a');
    },
    fuse() { g.fillStyle = 'rgba(190,235,255,.35)'; g.fillRect(-70, -34, 140, 68); g.strokeStyle = '#eaffff'; g.lineWidth = 5; g.strokeRect(-70, -34, 140, 68); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(-60, -26, 120, 9); for (const x of [-116, 68]) { g.fillStyle = lin(0, -44, 0, 44, [[0, '#8a4a18'], [0.35, '#ffd9a0'], [1, '#7a3c10']]); g.fillRect(x, -44, 48, 88); } glow('#ffffff', 16); g.strokeStyle = '#fff6b0'; g.lineWidth = 6; g.stroke(B('M-70,0 L-40,-10 L-20,10 L0,-10 L20,10 L40,-10 L70,0')); },
    prism() { P([[-88, 50], [-30, -110], [92, -44], [50, 96]]); g.globalAlpha = 0.88; F(lin(-90, -60, 90, 80, [[0, '#ff6a8a'], [0.2, '#ffd36a'], [0.42, '#a8ffb0'], [0.6, '#ffffff'], [0.75, '#7ad0ff'], [1, '#c07aff']])); g.globalAlpha = 1; St('#fff', 7); P([[-30, -110], [50, 96], [10, -72]]); F('rgba(255,255,255,.55)'); },
    cloud() { g.strokeStyle = '#fff'; glow('#fff', 6); g.lineWidth = 13; g.stroke(B('M-112,64 C-60,72 -10,72 20,60 C70,36 58,-30 6,-30 C-34,-30 -44,20 -8,26 C14,28 22,6 6,0 M20,60 C60,72 112,50 108,6 C104,-28 62,-26 62,4 C62,20 80,22 84,10 M-60,68 C-104,50 -100,-6 -62,-6 C-36,-6 -32,26 -54,28 M-38,-24 C-44,-70 20,-90 48,-52')); },
    swirl() { g.strokeStyle = '#fff'; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * TAU / 3); for (let j = 0; j < 40; j++) { const a = j / 40 * 3.6, r = 14 + j * 2.6; g.lineWidth = 1 + j * 0.32 * (1 - j / 46) * 2.4; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + 0.1) * (r + 2.6), Math.sin(a + 0.1) * (r + 2.6)); g.stroke(); } g.restore(); } },
    fan() { const p = B('M0,122 C-30,60 -118,30 -112,-40 C-100,-90 -40,-120 0,-124 C40,-120 100,-90 112,-40 C118,30 30,60 0,122Z'); g.fillStyle = lin(0, -120, 0, 120, [[0, '#8dffd0'], [0.5, '#1fb587'], [1, '#0a5a4c']]); g.fill(p); g.save(); g.clip(p); for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(0, 122); g.quadraticCurveTo(i * 10, 10, i * 26, -124); St('rgba(235,255,240,.75)', 4); } g.restore(); g.strokeStyle = '#ffd978'; g.lineWidth = 7; g.stroke(p); Ci(0, 112, 13); F('#ffd978'); },
    chev() { glow('#fff', 10); P([[-96, 40], [0, -56], [96, 40], [96, 92], [0, -4], [-96, 92]]); F('#fff'); P([[-60, 92], [0, 32], [60, 92], [60, 116], [0, 58], [-60, 116]]); F('rgba(255,255,255,.55)'); },
    doll() { g.fillStyle = rad(170, [[0, '#ff6a5a'], [0.5, '#e01e22'], [1, '#7c0408']], -30, -20); g.fill(B('M0,-122 C46,-122 62,-86 52,-52 C104,-30 118,40 86,84 C60,122 -60,122 -86,84 C-118,40 -104,-30 -52,-52 C-62,-86 -46,-122 0,-122Z')); Ci(0, -74, 34); F('#ffe6cc'); for (const x of [-12, 12]) { Ci(x, -78, 5); F('#1a1210'); } g.beginPath(); g.arc(0, -70, 13, 0.3, Math.PI - 0.3); St('#1a1210', 4); g.save(); g.translate(0, 30); star(5, 15, 36, 0, -Math.PI / 2 + TAU / 10 * 0); F('#ffd23f'); g.restore(); },
    fish() { g.fillStyle = lin(0, -50, 0, 50, [[0, '#ffb03a'], [1, '#ff4a14']]); g.fill(B('M-110,0 C-70,-56 10,-58 50,-8 C76,-50 116,-52 122,-40 C104,-14 104,14 122,44 C110,50 76,44 50,8 C10,58 -70,52 -110,0Z')); g.fill(B('M-40,-40 C-20,-80 20,-76 24,-30Z')); Ci(-72, -8, 11); F('#fff'); Ci(-74, -8, 6); F('#111'); for (let i = 0; i < 3; i++) { Ci(-34 + i * 26, 0, 22, -0.9, 0.9); St('rgba(255,240,190,.8)', 4); } },
    ball() { Ci(0, 0, 114); F('#1c2430'); Ci(0, 0, 106); F(rad(170, [[0, '#ffffff'], [0.22, '#e4edf8'], [0.5, '#8b9bb2'], [0.78, '#3a4658'], [1, '#6f86a8']], -40, -48)); g.save(); Ci(0, 0, 106); g.clip(); El(0, 34, 104, 20, 0.12); F('rgba(20,28,40,.55)'); El(10, 78, 70, 20); F('rgba(170,200,235,.55)'); g.restore(); El(-40, -52, 28, 20, -0.6); F('#fff'); },
    bar() { g.fillStyle = lin(0, 124, 0, -124, [[0, 'rgba(255,255,255,.25)'], [1, '#fff']]); for (let y = -120; y < 124; y += 31) g.fillRect(-44, y, 88, 23); },
    star4() { glow('#fff', 16); for (const [r, w] of [[126, 9], [70, 12]]) { P([[0, -r], [w, -w], [r, 0], [w, w], [0, r], [-w, w], [-r, 0], [-w, -w]]); F('#fff'); g.rotate(Math.PI / 4); } },
  };
  for (const [i, n] of NAMES.entries()) {
    const x = (i % G) * S, y = Math.floor(i / G) * S; g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x + 128, y + 128); D[n](); g.restore(); CELL[n] = [x / Wd, 1 - (y + S) / H, S / Wd, S / H]; g.getImageData(x, y, 1, 1); yield;
  }
  const big = {
    dongson() {
      const pt = (r, a) => [Math.cos(a) * r, Math.sin(a) * r], O = '#ffe2a0'; glow('#ffcf80', 6); star(14, 20, 58, 0, 0.1); F(O);
      for (const r of [68, 74, 100, 106, 152, 158, 196, 202, 242]) { Ci(0, 0, r); St(O, r === 242 ? 8 : 3); }
      for (let i = 0; i < 36; i++) { const [x, y] = pt(87, i / 36 * TAU); Ci(x, y, 7); St(O, 3); Ci(x, y, 2); F(O); }
      for (let i = 0; i < 10; i++) { g.save(); g.rotate(i / 10 * TAU); g.translate(0, -129); g.scale(0.32, 0.26); g.fillStyle = O; g.fill(B(LAC)); g.restore(); }
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; P([pt(164, a), pt(190, a + 0.065), pt(164, a + 0.13)]); F(O); } for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; g.beginPath(); g.moveTo(...pt(208, a)); g.lineTo(...pt(234, a)); St(O, 3.4); }
    },
    crack() {
      glow('#fff', 9); const go = (x, y, a, l, w) => { for (let i = 0; i < 7 && w > 0.8; i++) { const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; if (Math.hypot(nx, ny) > 238) return; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); St('#fff', w); if (R0() < 0.55) go(nx, ny, a + (R0() < 0.5 ? -1 : 1) * (0.5 + R0() * 0.5), l * 0.72, w * 0.6); x = nx; y = ny; a += (R0() - 0.5) * 0.9; w *= 0.78; } };
      for (let i = 0; i < 9; i++) go(0, 0, i / 9 * TAU + R0() * 0.3, 40 + R0() * 16, 13); poly(7, 26); F('#fff');
    },
    mill() { for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); g.beginPath(); for (let j = 0; j <= 20; j++) { const a = j / 20 * 0.85, r = 46 + j * 9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } St('#fff', 9); g.restore(); } Ci(0, 0, 238); St('#fff', 9); Ci(0, 0, 40); St('#fff', 8); g.fillStyle = '#fff'; g.fillRect(-14, -14, 28, 28); },
    splat() { Ci(0, 0, 110); F('#fff'); for (let i = 0; i < 19; i++) { const a = i / 19 * TAU + R0() * 0.2, r = 120 + R0() * 96, w = 8 + R0() * 15, c = (q, s) => [Math.cos(a + q) * s, Math.sin(a + q) * s]; g.beginPath(); g.moveTo(...c(-0.18, 96)); g.quadraticCurveTo(...c(0, 120), ...c(0, r)); g.quadraticCurveTo(...c(0, 120), ...c(0.18, 96)); g.fill(); Ci(...c(0, r), w); g.fill(); } },
  };
  for (const [i, n] of Object.keys(big).entries()) { const x = i * 512, y = G * S; g.save(); g.beginPath(); g.rect(x, y, 512, 512); g.clip(); g.translate(x + 256, y + 256); big[n](); g.restore(); CELL[n] = [x / Wd, 1 - (y + 512) / H, 512 / Wd, 512 / H]; g.getImageData(x, y, 1, 1); yield; }
  if (tex) return tex;
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.premultiplyAlpha = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
  return tex;
}
