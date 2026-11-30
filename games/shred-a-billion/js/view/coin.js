// Drop 10 reskin (owner override): the money is a gold Bitcoin coin instead of the green banknote bundle.
// Everything is built in code: one 512x256 canvas atlas per finish (face with the embossed B-with-bars mark on the
// left half, four stacked reeded coin edges on the right half) and low-poly coin geometry (a 10-gon cap + side band:
// 30 triangles, under the 40-48 of the bundle meshes it replaces). Pile, flying FX and the held fan all share these.
import * as THREE from 'three';

const GOLD = { rim: '#b8801c', face: '#f2b933', deep: '#c98a17', hi: '#ffe58a', mark: '#d99a1c', markHi: '#fff1b0', edge: '#a86f12', groove: '#6e4608' };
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

const atlases = {};
// left half (u 0..0.5): the face disc; right half (u 0.5..1): four coin edges stacked bottom to top (v 0..1)
export function coinAtlas(gilt = false) {
  const k = gilt ? 'gilt' : 'gold'; if (atlases[k]) return atlases[k];
  const P = gilt ? GILT : GOLD;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = P.rim; c.fillRect(0, 0, 512, 256);
  drawCoinFace(c, 128, 128, 126, P);
  for (let i = 0; i < 4; i++) {
    const y0 = i * 64;
    const g = c.createLinearGradient(0, y0, 0, y0 + 64); g.addColorStop(0, P.hi); g.addColorStop(0.5, P.face); g.addColorStop(1, P.edge);
    c.fillStyle = g; c.fillRect(256, y0, 256, 64);
    c.fillStyle = P.groove; c.fillRect(256, y0, 256, 4); c.fillRect(256, y0 + 60, 256, 4);
    c.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 256; x < 512; x += 8) c.fillRect(x, y0 + 8, 3, 48);   // reeding
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (atlases[k] = t);
}

// the pile underlay: a tiling field of overlapping coins in shadow (what shows between the drawn coins)
export function coinUnderlay() {
  if (atlases.under) return atlases.under;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#7a520f'; c.fillRect(0, 0, 256, 256);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 22 + rnd() * 10;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
      if (x + dx < -r || x + dx > 256 + r || y + dy < -r || y + dy > 256 + r) continue;
      c.globalAlpha = 0.55 + rnd() * 0.3; drawCoinFace(c, x + dx, y + dy, r, GOLD);
    }
  }
  c.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (atlases.under = t);
}

// a coin (or a stack of `stack` coins, 1..4) lying on y = 0: 10-gon top cap + side band, no bottom (never seen on the
// pile; the held fan shows the face). `tilt` (rad) leans it about X, as a coin resting on its neighbour.
export function coinGeometry({ r = 0.13, h = 0.022, stack = 1, seg = 10, tilt = 0 } = {}) {
  const H = h * stack, pos = [], nrm = [], uv = [], idx = [];
  const add = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v); return pos.length / 3 - 1; };
  const c0 = add(0, H, 0, 0, 1, 0, 0.25, 0.5);
  const top = [];
  for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); top.push(add(x * r, H, z * r, 0, 1, 0, 0.25 + 0.245 * x, 0.5 - 0.49 * z)); }
  for (let i = 0; i < seg; i++) idx.push(c0, top[(i + 1) % seg], top[i]);
  const vTop = Math.min(1, stack / 4);
  const ring = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), u = 0.5 + 0.5 * i / seg;
    ring.push([add(x * r, 0, z * r, x, 0, z, u, 0), add(x * r, H, z * r, x, 0, z, u, vTop)]); }
  for (let i = 0; i < seg; i++) { const [a0, a1] = ring[i], [b0, b1] = ring[i + 1]; idx.push(a0, a1, b1, a0, b1, b0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (tilt) { g.translate(0, 0, r * 0.6); g.rotateX(tilt); g.translate(0, Math.sin(Math.abs(tilt)) * r * 0.4, -r * 0.6); }
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// per pile tier (MoneyPile looks tier0..tier4 = bills, stacks, bundles, bricks, crates): a single coin up to a fat
// four-coin stack, each with a "loose" variant leaning on a neighbour
export const TIER_COINS = [
  { r: 0.125, h: 0.02, stack: 1 }, { r: 0.13, h: 0.021, stack: 2 }, { r: 0.135, h: 0.022, stack: 3 },
  { r: 0.14, h: 0.022, stack: 4 }, { r: 0.155, h: 0.024, stack: 4 }];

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
    const r = Math.max(0.01, wide * 0.62), stack = Math.max(1, Math.min(4, Math.round(thin / Math.max(0.004, r * 0.16))));
    const g = coinGeometry({ r, h: thin / stack, stack, seg: 12 });
    // the coin's flat axis follows the bill's thin axis
    if (thin === sx) g.rotateZ(-Math.PI / 2); else if (thin === sz) g.rotateX(Math.PI / 2);
    g.computeBoundingBox(); const gb = g.boundingBox;
    g.translate((bb.min.x + bb.max.x - gb.min.x - gb.max.x) / 2, (bb.min.y + bb.max.y - gb.min.y - gb.max.y) / 2, (bb.min.z + bb.max.z - gb.min.z - gb.max.z) / 2);
    o.geometry = g;
    const gilt = /GoldBundleAtlas/.test(fn), mm = m.clone(); mm.map = coinAtlas(gilt);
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

// the shredder's output mound (ShrShredAtlas: green shredded-bill strips) recoloured once to gold strips: shredded coins
// come out gold (drop 10 reskin). Luminance of each texel -> a dark-gold .. pale-gold ramp, alpha kept. One canvas per
// atlas, made when the image has loaded; the material is cloned so nothing else shares the change.
const shredAtlases = new Map();
function goldShredAtlas(orig) {
  if (shredAtlases.has(orig)) return shredAtlases.get(orig);
  const cv = document.createElement('canvas'); cv.width = cv.height = 4; const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = orig.flipY; t.wrapS = orig.wrapS; t.wrapT = orig.wrapT; t.repeat.copy(orig.repeat); t.offset.copy(orig.offset);
  const paint = () => { const img = orig.image; if (!img || !img.width) return false;
    cv.width = img.width; cv.height = img.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, cv.width, cv.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const l = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255, k = Math.min(1, l * 1.35);
      p[i] = 120 + 135 * k; p[i + 1] = 72 + 150 * k; p[i + 2] = 10 + 70 * k * k; }
    c.putImageData(d, 0, 0); t.needsUpdate = true; return true; };
  let tries = 0; const wait = () => { if (!paint() && ++tries < 60) setTimeout(wait, 250); }; wait();
  shredAtlases.set(orig, t); return t;
}
export function goldShreds(root) {
  let n = 0;
  root.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    // matched by material name too: the hall's merged materials carry no source file and the image may still be loading
    const out = ms.map(m => { if (!m) return m;
      if (m.name === 'M_ShrMoundCore' && m.color) { n++; const mm = m.clone(); mm.color.multiply(new THREE.Color(0, 0, 0)).add(new THREE.Color().setRGB(0.42, 0.27, 0.04, THREE.SRGBColorSpace)); return mm; }
      if (!m.map || !(m.name === 'M_ShrMound' || /ShrShredAtlas/.test(texFile(m) + ' ' + (m.map.image && m.map.image.src || '')))) return m;
      n++; const mm = m.clone(); mm.map = goldShredAtlas(m.map); return mm; });
    o.material = Array.isArray(o.material) ? out : out[0]; });
  return n;
}
