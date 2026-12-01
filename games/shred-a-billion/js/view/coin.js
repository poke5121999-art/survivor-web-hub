// Drop 10 reskin (owner override): the money is a gold Bitcoin coin instead of the green banknote bundle.
// Everything is built in code: one 512x256 canvas atlas per finish (face with the embossed B-with-bars mark on the
// left half, four stacked reeded coin edges on the right half) and low-poly coin geometry (a 10-gon cap + side band:
// 30 triangles, under the 40-48 of the bundle meshes it replaces). Pile, flying FX and the held fan all share these.
import * as THREE from 'three';

const GOLD = { rim: '#b8801c', face: '#f2b933', deep: '#c98a17', hi: '#ffe58a', mark: '#d99a1c', markHi: '#fff1b0', edge: '#a86f12', groove: '#6e4608' };
const NEUTRAL = { rim: '#a9a9ab', face: '#ececee', deep: '#b6b6ba', hi: '#ffffff', mark: '#cfcfd3', markHi: '#ffffff', edge: '#7c7c80', groove: '#4e4e52' };
const NEUTRAL_GILT = { rim: '#c4c4c4', face: '#fafafa', deep: '#d4d4d4', hi: '#ffffff', mark: '#e4e4e4', markHi: '#ffffff', edge: '#9a9a9a', groove: '#6a6a6a' };
const GILT = { rim: '#d9a826', face: '#ffd84a', deep: '#e3a92a', hi: '#fff6c4', mark: '#f0b52a', markHi: '#ffffff', edge: '#c99020', groove: '#8a5c0c' };

// the B with two bars above and below (drawn, not a font glyph: not every font has U+20BF)
export function drawBitcoinMark(c, cx, cy, s, fill, stroke) {
  c.save(); c.translate(cx, cy); c.scale(s / 100, s / 100);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const path = () => {
    c.beginPath();
    c.moveTo(-26, -40); c.lineTo(10, -40); c.bezierCurveTo(38, -40, 38, -4, 12, -4);
    c.bezierCurveTo(44, -4, 44, 40, 12, 40); c.lineTo(-26, 40); c.closePath();
    c.moveTo(-12, -27); c.lineTo(8, -27); c.bezierCurveTo(20, -27, 20, -16, 8, -16); c.lineTo(-12, -16); c.closePath();
    c.moveTo(-12, 8); c.lineTo(10, 8); c.bezierCurveTo(26, 8, 26, 27, 10, 27); c.lineTo(-12, 27); c.closePath();
  };
  // bars
  c.fillStyle = fill; c.strokeStyle = stroke; c.lineWidth = 5;
  for (const x of [-10, 6]) { c.fillRect(x - 3.5, -52, 7, 14); c.strokeRect(x - 3.5, -52, 7, 14); c.fillRect(x - 3.5, 38, 7, 14); c.strokeRect(x - 3.5, 38, 7, 14); }
  path(); c.fill('evenodd'); c.stroke();
  c.restore();
}

// one coin face: raised rim, bevel light from the upper left, embossed mark
export function drawCoinFace(c, cx, cy, r, P = GOLD) {
  const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, P.hi); g.addColorStop(0.55, P.face); g.addColorStop(1, P.deep);
  c.fillStyle = P.rim; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * 0.86, 0, Math.PI * 2); c.fill();
  // rim bevel: bright upper-left arc, dark lower-right arc
  c.lineWidth = r * 0.07;
  c.strokeStyle = P.hi; c.beginPath(); c.arc(cx, cy, r * 0.93, Math.PI * 0.9, Math.PI * 1.65); c.stroke();
  c.strokeStyle = P.edge; c.beginPath(); c.arc(cx, cy, r * 0.93, Math.PI * -0.1, Math.PI * 0.65); c.stroke();
  // inner ring
  c.lineWidth = r * 0.025; c.strokeStyle = P.deep; c.beginPath(); c.arc(cx, cy, r * 0.8, 0, Math.PI * 2); c.stroke();
  // embossed mark: shadow offset down-right, highlight up-left, then the mark
  drawBitcoinMark(c, cx + r * 0.03, cy + r * 0.03, r * 0.95, P.edge, P.edge);
  drawBitcoinMark(c, cx - r * 0.015, cy - r * 0.015, r * 0.95, P.markHi, P.markHi);
  drawBitcoinMark(c, cx, cy, r * 0.95, P.mark, P.mark);
}

// ---- drop 11: each tier is a coin struck from a more precious MATERIAL (owner's final choice, 2026-11-30) ----
// lookOfTier order, value ascending: copper, silver, gold, diamond, emerald, ruby (the 6th look, the gold-bar
// denomination). Every coin keeps the shape and the embossed mark. The coin atlas is ONE neutral silver-white finish
// (coinAtlas); the material colour rides the vertex colours (pile: multiplied into the baked light; viewmodel: a
// colour attribute on a cached per-tier copy of the geometry; FX: instanceColor). Metal tiers use the shared coin
// material; gem tiers use ONE shared gem material (gemify: an inner glow from the face centre and twinkling facet
// glints, brighter colour) so rare coins pop. Gilt = the extra-bright gold gleam on top of any tier (giltTint).
const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export const TIER_MATS = [
  // drop 12 C1 (owner: copper and gold read the same): copper a deep red-brown, gold a bright clear yellow, silver a cool
  // blue-grey; the whole range spread so every tier differs in hue AND lightness. Drop 13: silver a neutral cool grey and
  // diamond a vivid ice cyan (Lab distance 23.9 -> 35.1, now the closest pair of the six)
  { name: 'copper', c: '#a3431b', gem: false }, { name: 'silver', c: '#b4bcc6', gem: false }, { name: 'gold', c: '#ffd318', gem: false },
  { name: 'diamond', c: '#45d4ff', gem: true }, { name: 'emerald', c: '#0fc25a', gem: true }, { name: 'ruby', c: '#e0103c', gem: true }];
const lin = (c) => { const k = new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace); return [k.r, k.g, k.b]; };
export const tierIndex = (t) => Math.max(0, Math.min(TIER_MATS.length - 1, t | 0));
export const isGemTier = (t) => TIER_MATS[tierIndex(t)].gem;
export const TIER_TINT = TIER_MATS.map(m => lin(hex(m.c)));                     // linear multipliers
const GILD = lin(hex('#ffd24a'));
// gilt: the tier's material lifted with a gold sheen added (not mixed: a gilded emerald stays green, with the gilt
// atlas's star glints and a warm gleam)
export const GILT_TINT = TIER_TINT.map(c => c.map((v, i) => Math.min(1.7, v * 1.3 + GILD[i] * 0.16)));
export const tierTint = (t, gilt = false) => (gilt ? GILT_TINT : TIER_TINT)[tierIndex(t)];
export const TIER_CSS = TIER_MATS.map(m => m.c);
// HUD coin icon of tier t (64 px data URL): the coin face drawn in that tier's material (drop 11). Made once per tier.
const icons = [];
export function tierIconURL(t) {
  t = tierIndex(t); if (icons[t]) return icons[t];
  const c0 = hex(TIER_MATS[t].c).map(v => v * 255), mixc = (k, w) => `rgb(${c0.map(v => Math.round(v + ((w ? 255 : 0) - v) * k)).join(',')})`;
  const P = { rim: mixc(0.3, 0), face: mixc(0, 0), deep: mixc(0.25, 0), hi: mixc(0.6, 1), mark: mixc(0.15, 0), markHi: mixc(0.8, 1), edge: mixc(0.45, 0), groove: mixc(0.65, 0) };
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); drawCoinFace(c, 32, 32, 30, P);
  if (TIER_MATS[t].gem) { c.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y, z] of [[20, 18, 5], [44, 26, 3.5]]) { c.beginPath(); c.moveTo(x, y - z); c.lineTo(x + z * 0.3, y); c.lineTo(x, y + z); c.lineTo(x - z * 0.3, y); c.fill(); c.beginPath(); c.moveTo(x - z, y); c.lineTo(x, y + z * 0.3); c.lineTo(x + z, y); c.lineTo(x, y - z * 0.3); c.fill(); } }
  return (icons[t] = cv.toDataURL('image/png'));
}
// a copy of a coin geometry with a colour attribute of tier t (and gilt); cached per (geometry, tier, gilt)
const tinted = new Map();
export function tierGeometry(g, t, gilt = false) {
  const key = g.uuid + ':' + tierIndex(t) + (gilt ? 'g' : ''); let r = tinted.get(key); if (r) return r;
  r = g.clone(); const c = tierTint(t, gilt), n = r.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(c, i * 3);
  r.setAttribute('color', new THREE.BufferAttribute(a, 3)); tinted.set(key, r); return r;
}
// the shared gem look: patch any three material that has a map (basic or phong): inner glow toward the face centre
// (the coin face sits at uv (0.25, 0.5), radius 0.245 x 0.49), glints on a world-space facet grid twinkling with time
export const gemTime = { value: 0 };
export function gemify(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGemTime = gemTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGemWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 gw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n gw = instanceMatrix * gw;\n#endif\n vGemWP = (modelMatrix * gw).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGemWP; uniform float uGemTime;\nfloat gemHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { vec2 q = vec2((vMapUv.x - 0.25) / 0.245, (vMapUv.y - 0.5) / 0.49); float face = step(vMapUv.x, 0.5);
        float glow = face * (1.0 - smoothstep(0.0, 1.0, length(q)));
        vec3 cell = floor(vGemWP * 38.0); float h = gemHash(cell);
        float tw = step(0.93, h) * pow(max(0.0, sin(uGemTime * (3.0 + 5.0 * h) + h * 40.0)), 8.0);
        gl_FragColor.rgb = gl_FragColor.rgb * (1.1 + 0.45 * glow) + gl_FragColor.rgb * gl_FragColor.rgb * 0.35 * glow + vec3(1.0, 0.98, 0.92) * tw * 1.6; }`);
  };
  mat.customProgramCacheKey = () => 'gem1' + (mat.isMeshPhongMaterial ? 'p' : 'b');
  mat.userData.gem = true;
  return mat;
}

const atlases = {};
// left half (u 0..0.5): the face disc; right half (u 0.5..1): four coin edges stacked bottom to top (v 0..1)
// drop 11: the finish is NEUTRAL silver-white (the tier material comes from the vertex colour); the gilt finish is the
// same coin brighter with star glints
export function coinAtlas(gilt = false) {
  const k = gilt ? 'gilt' : 'gold'; if (atlases[k]) return atlases[k];
  const P = gilt ? NEUTRAL_GILT : NEUTRAL;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = P.rim; c.fillRect(0, 0, 512, 256);
  drawCoinFace(c, 128, 128, 126, P);
  for (let i = 0; i < 4; i++) {
    const y0 = i * 64;
    // drop 12 C2: the edge reads as a reeded metal rim: dark lip at the top (separates it from the face), a bright band
    // that catches the light, then darker toward the bottom; strong reeding ridges
    const g = c.createLinearGradient(0, y0, 0, y0 + 64); g.addColorStop(0, P.groove); g.addColorStop(0.14, P.hi); g.addColorStop(0.34, P.hi); g.addColorStop(0.62, P.face); g.addColorStop(1, P.edge);
    c.fillStyle = g; c.fillRect(256, y0, 256, 64);
    c.fillStyle = P.groove; c.fillRect(256, y0, 256, 6); c.fillRect(256, y0 + 58, 256, 6);
    for (let x = 256; x < 512; x += 8) { c.fillStyle = 'rgba(0,0,0,0.24)'; c.fillRect(x, y0 + 7, 3, 50); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(x + 3, y0 + 7, 1, 50); }   // reeding (drop 13: softer, no moire on far stacks)
  }
  if (gilt) { let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = 25 + rnd() * 75, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, z = 6 + rnd() * 8;
      c.fillStyle = 'rgba(255,250,220,0.95)'; c.beginPath(); c.moveTo(x, y - z); c.lineTo(x + z * 0.25, y); c.lineTo(x, y + z); c.lineTo(x - z * 0.25, y); c.fill();
      c.beginPath(); c.moveTo(x - z, y); c.lineTo(x, y + z * 0.25); c.lineTo(x + z, y); c.lineTo(x, y - z * 0.25); c.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (atlases[k] = t);
}

// the pile underlay: a tiling field of overlapping coins in shadow (what shows between the drawn coins)
export function coinUnderlay() {
  if (atlases.under) return atlases.under;
  // drop 15 (owner: from a distance the pile read as a brown rocky mound): the far pile is a heap of STACKED GOLD COIN COLUMNS
  // (owner reference shred-pile-reference.png): staggered rows of coin columns seen from a raised side, each column a stack of
  // reeded gold edges capped by a bright face (some with the ₿ mark), warm highlights, dark gold gaps. Gold on its own (the
  // pile only shades it slightly per tier). 512 px, seamless (columns crossing an edge are drawn again on the other side).
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  c.fillStyle = '#5a3a0c'; c.fillRect(0, 0, S, S);
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const R = 30, RY = 11, TH = 9, COLS = 8, ROWS = 12, dx = S / COLS, dy = S / ROWS;
  const cols = [];
  for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) cols.push({ x: (k + (r % 2) * 0.5) * dx + (rnd() - 0.5) * 10, y: r * dy + (rnd() - 0.5) * 6, n: 2 + Math.floor(rnd() * 5), mark: rnd() < 0.3, tilt: (rnd() - 0.5) * 0.25 });
  const column = (x, y, n, mark, tilt) => {   // y = the base of the column; coins stack upward (toward -y)
    for (let i = 0; i < n; i++) {
      const yb = y - i * TH;
      const g = c.createLinearGradient(x - R, 0, x + R, 0);
      g.addColorStop(0, '#8a5a0e'); g.addColorStop(0.22, '#e8b02c'); g.addColorStop(0.42, '#fff0a0'); g.addColorStop(0.62, '#f2c23a'); g.addColorStop(1, '#7a4c0a');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, yb, R, RY, tilt, 0, Math.PI); c.lineTo(x - R, yb - TH); c.ellipse(x, yb - TH, R, RY, tilt, Math.PI, 0, true); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(70,40,5,0.55)'; c.lineWidth = 1.2; for (let a = 0.15; a < Math.PI; a += 0.22) { const ex = x - Math.cos(a) * R, ey = yb + Math.sin(a) * RY; c.beginPath(); c.moveTo(ex, ey - 1); c.lineTo(ex, ey - TH + 1); c.stroke(); }   // reeding
      c.strokeStyle = 'rgba(60,32,4,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, yb, R, RY, tilt, 0, Math.PI); c.stroke();
    }
    const yt = y - n * TH, fg = c.createRadialGradient(x - R * 0.35, yt - RY * 0.4, 2, x, yt, R);
    fg.addColorStop(0, '#fff6c2'); fg.addColorStop(0.45, '#ffd84a'); fg.addColorStop(1, '#c98a14');
    c.fillStyle = fg; c.beginPath(); c.ellipse(x, yt, R, RY, tilt, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#a8700e'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, yt, R * 0.82, RY * 0.82, tilt, 0, Math.PI * 2); c.stroke();
    if (mark) { c.save(); c.translate(x, yt); c.scale(1, RY / R); drawBitcoinMark(c, 0, 0, R * 0.7, '#b07610', '#b07610'); c.restore(); }
    c.fillStyle = 'rgba(255,255,235,0.85)'; c.beginPath(); c.ellipse(x - R * 0.35, yt - RY * 0.35, R * 0.22, RY * 0.22, tilt, 0, Math.PI * 2); c.fill();   // glint
  };
  // back rows first (top of the canvas = farther), every column drawn at its wrapped copies too
  cols.sort((a, b) => a.y - b.y);
  for (const o of cols) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const x = o.x + ox, y = o.y + oy + RY + TH * o.n;
    if (x < -R - 2 || x > S + R + 2 || y - TH * o.n - RY > S + 2 || y + RY < -2) continue; column(x, y, o.n, o.mark, o.tilt); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return (atlases.under = t);
}

// a coin (or a stack of `stack` coins, 1..4) lying on y = 0: 10-gon top cap + side band, no bottom (never seen on the
// pile; the held fan shows the face). `tilt` (rad) leans it about X, as a coin resting on its neighbour.
// drop 12 C2: thicker coins, and a rim that catches light: close-up coins (seg >= 12: the hand, the bucket / shovel
// loads, the flying coins) get a bevel (the face disc stops at 90 % of the radius, a chamfer ring slopes down to the
// edge); pile coins (seg 10, thousands of them) get no extra triangles, only the edge's upper normals tilted up so the
// baked light grades across the rim
export function coinGeometry({ r = 0.13, h = 0.03, stack = 1, seg = 10, tilt = 0, tier = -1 } = {}) {
  const B = seg >= 12, H = h * stack, pos = [], nrm = [], uv = [], idx = [], bev = B ? Math.min(h * 0.32, r * 0.05) : 0, ri = B ? r * 0.9 : r;
  const add = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v); return pos.length / 3 - 1; };
  const c0 = add(0, H, 0, 0, 1, 0, 0.25, 0.5);
  const top = [], cha = [];
  for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); top.push(add(x * ri, H, z * ri, 0, 1, 0, 0.25 + 0.245 * 0.9 * x, 0.5 - 0.49 * 0.9 * z)); }
  for (let i = 0; i < seg; i++) idx.push(c0, top[(i + 1) % seg], top[i]);
  if (B) for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    cha.push([add(x * ri, H, z * ri, x * 0.55, 0.83, z * 0.55, 0.25 + 0.245 * 0.9 * x, 0.5 - 0.49 * 0.9 * z), add(x * r, H - bev, z * r, x * 0.55, 0.83, z * 0.55, 0.25 + 0.245 * x, 0.5 - 0.49 * z)]); }
  if (B) for (let i = 0; i < seg; i++) { const [a0, a1] = cha[i], [b0, b1] = cha[(i + 1) % seg]; idx.push(a0, b0, b1, a0, b1, a1); }
  const vTop = Math.min(1, stack / 4);
  const ring = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), u = 0.5 + 0.5 * i / seg;
    ring.push([add(x * r, 0, z * r, x, 0, z, u, 0), B ? add(x * r, H - bev, z * r, x, 0, z, u, vTop) : add(x * r, H, z * r, x * 0.8, 0.6, z * 0.8, u, vTop)]); }
  for (let i = 0; i < seg; i++) { const [a0, a1] = ring[i], [b0, b1] = ring[i + 1]; idx.push(a0, a1, b1, a0, b1, b0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (tilt) { g.translate(0, 0, r * 0.6); g.rotateX(tilt); g.translate(0, Math.sin(Math.abs(tilt)) * r * 0.4, -r * 0.6); }
  g.computeBoundingBox(); g.computeBoundingSphere();
  return tier >= 0 ? tierGeometry(g, tier) : g;   // tier >= 0: a copy carrying that tier's material colour; -1: no colour (the pile tints per item)
}

// drop 17 (owner: the near drop 16 coins looked fused): the NEAR pile coin is a properly modelled coin like the owner's wireframe
// reference: a recessed face (the B struck into it), a raised rim ring with an inner wall, a rounded outer edge, a reeded side
// band (the atlas edge strip repeated `reeds` times round the coin: 32 x reeds grooves, seams duplicated) and a small bottom
// chamfer + bottom face (propped coins show it). A lathe of 9 profile strips with hard edges where the profile breaks; 14 x seg
// triangles (seg 20: 280). Only the dense coins within a few metres of the eye use it.
export function heroCoinGeometry({ r = 0.105, h = 0.032, seg = 20, reeds = 4 } = {}) {
  const pos = [], nrm = [], uv = [], idx = [];
  const rec = h * 0.16, b = h * 0.32, rf = 0.72 * r, rw = 0.8 * r, ro = r - b, rb = r - b * 0.6, s45 = Math.SQRT1_2;
  // profile top centre -> bottom centre: [radius, y, normal r, normal y, uv mode (f face / r rim / e edge strip), edge v, cut]
  const P = [
    [0, h - rec, 0, 1, 'f'], [rf, h - rec, 0, 1, 'f'],
    [rf, h - rec, -0.85, 0.53, 'r', 0, 1], [rw, h, -0.85, 0.53, 'r'],
    [rw, h, 0, 1, 'r', 0, 1], [ro, h, 0.15, 0.99, 'r'], [ro + b * s45, h - b + b * s45, s45, s45, 'r'], [r, h - b, 1, 0, 'r'],
    [r, h - b, 1, 0, 'e', 0.23, 1], [r, b * 0.6, 1, 0, 'e', 0.03], [rb, 0, 0.5, -0.87, 'e', 0.0],
    [rb, 0, 0, -1, 'f', 0, 1], [0, 0, 0, -1, 'f']];
  const ring = (p) => { const [rho, y, nr, ny, m, ev] = p, out = [];
    const n = rho === 0 ? 1 : seg + 1, per = seg / reeds;
    for (let i = 0; i < n; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      let u, v;
      if (m === 'e') { const k = i / per, w = k - Math.floor(k);
        if (w === 0 && i > 0 && i < seg) { pos.push(x * rho, y, z * rho); nrm.push(nr * x, ny, nr * z); uv.push(1, ev); out.push(-1 - (pos.length / 3 - 1)); }   // seam: the closing copy (u 1), marked negative
        u = 0.5 + 0.5 * (i === seg ? 1 : w); v = ev; }
      else { const s = m === 'f' ? (rho / (y > 0 ? rf : rb)) * 0.79 : 0.82 + (rho - rf) / (r - rf) * 0.17; u = 0.25 + 0.245 * s * x; v = 0.5 - 0.49 * s * z; }
      pos.push(x * rho, y, z * rho); nrm.push(nr * x, ny, nr * z); uv.push(u, v); out.push(pos.length / 3 - 1); }
    return out; };
  // a ring -> per quad i its start vertex A[i] and end vertex B[i] (a seam's closing copy ends the quad before it)
  const split = (raw) => { if (raw.length === 1) return raw; const A = [], B = []; let pend = -1;
    for (const v of raw) { if (v < 0) { pend = -1 - v; continue; } if (A.length) B.push(pend >= 0 ? pend : v); A.push(v); pend = -1; }
    A.pop(); return { A, B }; };
  let prev = null;
  for (const p of P) { const R = split(ring(p));
    if (prev && !p[6]) for (let i = 0; i < seg; i++) {
      if (prev.length === 1) idx.push(R.A[i], prev[0], R.B[i]);
      else if (R.length === 1) idx.push(R[0], prev.A[i], prev.B[i]);
      else idx.push(R.A[i], prev.A[i], prev.B[i], R.A[i], prev.B[i], R.B[i]); }
    prev = R; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// per pile tier (MoneyPile looks tier0..tier4 = bills, stacks, bundles, bricks, crates): a single coin up to a fat
// four-coin stack, each with a "loose" variant leaning on a neighbour
export const TIER_COINS = [
  // drop 12 C2: each coin 12 % of its diameter thick (was 8 %)
  { r: 0.125, h: 0.03, stack: 1 }, { r: 0.13, h: 0.031, stack: 2 }, { r: 0.135, h: 0.032, stack: 3 },
  { r: 0.14, h: 0.034, stack: 4 }, { r: 0.155, h: 0.037, stack: 4 }];

// the texture file of a material built by scenegraph.buildMaterial (userData.src = the Unity material record) or loaded
const texFile = (m) => { if (!m || !m.map) return ''; const u = m.userData && m.userData.src && m.userData.src._BaseMap; if (u && u.file) return u.file;
  const img = m.map.image; return ((img && (img.currentSrc || img.src)) || '').replace(/^.*\//, ''); };
// swap every mesh under `root` whose texture is a banknote-bundle atlas (BundleAtlas: bucket fill, shovel load, drone
// cargo; GoldBundleAtlas: the golden note) for a coin stack fitted to the mesh's bounds (diameter = the bill's width
// x 1.25, stacked by its height), same material type, coin atlas map. Returns how many meshes were swapped.
export function coinify(root, test = /(^|\/)(Gold)?BundleAtlas/) {
  let n = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const fn = texFile(m);
    if (!test.test(fn)) return;
    o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
    const thin = Math.min(sx, sy, sz), wide = [sx, sy, sz].sort((a, b) => a - b)[1];
    const r = Math.max(0.01, wide * 0.62), stack = Math.max(1, Math.min(4, Math.round(thin / Math.max(0.004, r * 0.24))));   // drop 12 C2: 12 % thick coins
    const gilt = /GoldBundleAtlas/.test(fn);
    const g = coinGeometry({ r, h: thin / stack, stack, seg: 12 }).clone();   // block UVs: retiered below
    // the coin's flat axis follows the bill's thin axis
    if (thin === sx) g.rotateZ(-Math.PI / 2); else if (thin === sz) g.rotateX(Math.PI / 2);
    g.computeBoundingBox(); const gb = g.boundingBox;
    g.translate((bb.min.x + bb.max.x - gb.min.x - gb.max.x) / 2, (bb.min.y + bb.max.y - gb.min.y - gb.max.y) / 2, (bb.min.z + bb.max.z - gb.min.z - gb.max.z) / 2);
    // drop 11: material by vertex colour (golden note = a gilded gold coin, the rest copper; bucket fill / shovel load are retiered live by vm.js)
    o.geometry = gilt ? tierGeometry(g, 2, true) : tierGeometry(g, 0); o.userData.coinBase = g;
    const mm = m.clone(); mm.map = coinAtlas(gilt); mm.vertexColors = true;
    if (mm.color) mm.color.setRGB(1, 1, 1);
    if ('metalness' in mm) { mm.metalness = Math.max(mm.metalness || 0, 0.35); mm.roughness = Math.min(mm.roughness ?? 1, 0.45); }
    o.material = mm; n++;
  });
  return n;
}

// the crate / pallet money atlas (1024x1024: bills, bands and bundle tops everywhere except the wooden crate at the
// lower right): repainted as a field of coins, the crate wood copied from the original once it has loaded
const moneyAtlases = new Map();
export function coinMoneyAtlas(orig) {
  if (moneyAtlases.has(orig)) return moneyAtlases.get(orig);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d');
  const field = coinUnderlay().image;
  for (let y = 0; y < 1024; y += 256) for (let x = 0; x < 1024; x += 256) c.drawImage(field, x, y);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) drawCoinFace(c, rnd() * 1024, rnd() * 1024, 34 + rnd() * 16, GOLD);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = orig.flipY; t.wrapS = orig.wrapS; t.wrapT = orig.wrapT;
  const copyWood = () => { const img = orig.image; if (!img || !img.width) return false; const k = img.width / 1024; c.drawImage(img, 512 * k, 620 * k, 512 * k, 404 * k, 512, 620, 512, 404); t.needsUpdate = true; return true; };
  // TextureLoader assigns the image only once it has loaded: retry for up to 15 s
  let tries = 0; const wait = () => { if (!copyWood() && ++tries < 60) setTimeout(wait, 250); }; wait();
  moneyAtlases.set(orig, t);
  return t;
}
export function coinifyMoneyAtlas(root) {
  let n = 0;
  root.traverse(o => { if (!o.isMesh) return; const m = o.material;
    if (!m || !m.map || !/money_atlas/.test(texFile(m))) return; o.material = m.clone(); o.material.map = coinMoneyAtlas(m.map); n++; });
  return n;
}

// drop 11 (owner: "bit coin nên nghiền ra kiểu khác"; the drop 10 recolour left the mound GREEN: M_ShrMound's base colour
// is green (0.16, 0.54, 0.14) and the late atlas swap never touched it): the shredder output is ground Bitcoin, built
// directly. Every shred material gets a code-made texture and a WHITE base colour, so no green can survive anywhere.
// SHRED_LOOK picks the look in one spot: 'granules' (default: gold grit, coin shards and dust) or 'digital' (glowing
// orange bit pixels). The texture is cut out by alpha like the original strip atlas, so the mound keeps its shape.
export const SHRED_LOOK = 'granules';
const shredTex = {};
export function shredTexture(kind = SHRED_LOOK) {
  if (shredTex[kind]) return shredTex[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  let s = 23; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (kind === 'digital') {
    for (let i = 0; i < 520; i++) { const x = Math.floor(rnd() * 32) * 8, y = Math.floor(rnd() * 32) * 8, k = rnd();
      c.fillStyle = k < 0.15 ? '#fff1c2' : k < 0.6 ? '#ff9a1a' : '#e06a00'; c.fillRect(x + 1, y + 1, 6, 6); }
  } else {
    for (let i = 0; i < 900; i++) {   // gold grit: rounded nuggets with a highlight, chipped coin shards, fine dust
      const x = rnd() * 256, y = rnd() * 256, k = rnd(), r = k < 0.12 ? 7 + rnd() * 6 : k < 0.5 ? 3 + rnd() * 3 : 1 + rnd() * 1.5;
      const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, '#fff3b8'); g.addColorStop(0.45, '#f2b933'); g.addColorStop(1, '#8a5a0c');
      c.fillStyle = g; c.beginPath();
      if (k < 0.12) { const a = rnd() * 6.28; c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); for (let j = 1; j < 5; j++) { const b = a + j * 1.257 + (rnd() - 0.5) * 0.5, rr = r * (0.6 + rnd() * 0.4); c.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr); } c.closePath(); }
      else c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  return (shredTex[kind] = t);
}
export function goldShreds(root) {
  let n = 0;
  root.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const out = ms.map(m => { if (!m) return m;
      const isMound = m.name === 'M_ShrMound' || (m.map && /ShrShredAtlas/.test(texFile(m) + ' ' + (m.map.image && m.map.image.src || '')));
      if (m.name === 'M_ShrMoundCore') { n++; const mm = m.clone(); if (mm.color) mm.color.setRGB(0.36, 0.22, 0.03, THREE.SRGBColorSpace); if (mm.map) mm.map = null; return mm; }
      if (!isMound) return m;
      n++; const mm = m.clone(); mm.map = shredTexture(); if (mm.color) mm.color.setRGB(1, 1, 1);
      mm.alphaTest = Math.max(mm.alphaTest || 0, 0.4); mm.transparent = false; mm.needsUpdate = true; return mm; });
    o.material = Array.isArray(o.material) ? out : out[0]; });
  return n;
}
