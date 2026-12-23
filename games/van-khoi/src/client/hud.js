// HUD pieces: block icons (isometric, painted from the texture atlas), hotbar, minimap and the world map.
import { LAYERS, FACE_LAYER, KIND, BLOCKS } from '../shared/blocks.js?v=20261223a';
import { paintLayers, TEXS as TS, PIXEL } from '../shared/textures.js?v=20261223a';
import { CW } from '../shared/worldgen.js?v=20261223a';

let atlas = null;
export function layerCanvas(L) {
  atlas = atlas || paintLayers(LAYERS);
  const c = document.createElement('canvas'); c.width = c.height = TS;
  const img = c.getContext('2d').createImageData(TS, TS); img.data.set(atlas.subarray(L * TS * TS * 4, (L + 1) * TS * TS * 4)); c.getContext('2d').putImageData(img, 0, 0);
  return c;
}
const iconCache = new Map();
export function blockIcon(b, size = 48) {
  const k = b + ':' + size; if (iconCache.has(k)) return iconCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const top = layerCanvas(FACE_LAYER[b * 6 + 3]), side = layerCanvas(FACE_LAYER[b * 6 + 0]), front = layerCanvas(FACE_LAYER[b * 6 + 4]);
  const s = size / 2, h = size * 0.29;
  if (KIND[b] === 1 || KIND[b] === 3) { g.drawImage(side, size * 0.12, size * 0.12, size * 0.76, size * 0.76); }
  else {
    const slab = /_slab$/.test(BLOCKS[b].id) ? 0.5 : 1, y0 = size * 0.5 * (1 - slab) + 2;
    // top rhombus
    g.save(); g.setTransform(s / TS, h / TS, -s / TS, h / TS, s, y0 + 0); g.drawImage(top, 0, 0); g.restore();
    // left face
    g.save(); g.setTransform(s / TS, h / TS, 0, (size - y0 - 2 * h - 2) / TS * 1, 0, y0 + h); g.drawImage(side, 0, 0); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, TS, TS); g.restore();
    // right face
    g.save(); g.setTransform(s / TS, -h / TS, 0, (size - y0 - 2 * h - 2) / TS, s, y0 + 2 * h); g.drawImage(front, 0, 0); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, TS, TS); g.restore();
  }
  const url = c.toDataURL(); iconCache.set(k, url); return url;
}

// a page canvas as a PNG Blob, encoded in mapsave.worker.js (a data URL string where there is no OffscreenCanvas); null when
// that failed (the page is tried again next save). A Blob keeps the image out of the JS heap: the data URLs of a high-preset
// view were megabytes of strings landing on the main thread at each save (idle allocation, acceptance M6 #1).
let saver = null, saveId = 0; const saveWaits = new Map();
function pageURL(c) {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined' || typeof Worker === 'undefined') return Promise.resolve(c.toDataURL('image/png'));
  if (!saver) {
    saver = new Worker(new URL('./mapsave.worker.js?v=20261223a', import.meta.url), { type: 'module' });
    saver.onmessage = e => { const r = saveWaits.get(e.data.id); saveWaits.delete(e.data.id); if (e.data.err) console.warn('map page encode', e.data.err); if (r) r(e.data.blob || e.data.url || null); };
    saver.onerror = e => { console.warn('map save worker', e.message); for (const r of saveWaits.values()) r(null); saveWaits.clear(); };
  }
  return createImageBitmap(c).then(bmp => new Promise(res => { const id = ++saveId; saveWaits.set(id, res); saver.postMessage({ id, bmp }, [bmp]); }), () => null);
}
// --- map tiles: 16x16 RGBA per column (A = height), grouped in 32x32-column pages of 512x512 px -------------------
export class MapTiles {
  constructor() { this.pages = new Map(); this.explored = new Set(); this.dirty = new Set(); this.rev = 0; }   // rev: bumped on every change, so the minimap knows when to repaint
  put(cx, cz, tile) {
    const px = Math.floor(cx / 32), pz = Math.floor(cz / 32), k = px + ',' + pz;
    let p = this.pages.get(k);
    if (!p) { const c = document.createElement('canvas'); c.width = c.height = 512; p = { c, g: c.getContext('2d'), img: null, wx: px * 512, wz: pz * 512 }; this.pages.set(k, p); }
    const img = this.img || (this.img = new ImageData(CW, CW));   // one, reused: a new ImageData per column was garbage for the GC to trace
    for (let i = 0; i < tile.length; i += 4) { img.data[i] = tile[i]; img.data[i + 1] = tile[i + 1]; img.data[i + 2] = tile[i + 2]; img.data[i + 3] = 255; }
    p.g.putImageData(img, (cx - px * 32) * CW, (cz - pz * 32) * CW);
    this.explored.add(cx + ',' + cz); this.dirty.add(k); this.rev++;
  }
  // draw world rect centred on (x,z) with `scale` px per block into g (w x h), rotated by `rot`
  draw(g, w, h, x, z, scale, rot = 0) {
    g.save(); g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h / 2); g.rotate(rot); g.scale(scale, scale); g.translate(-x, -z); g.imageSmoothingEnabled = scale < 1;
    const R = Math.hypot(w, h) / scale / 2 + 512;
    for (const p of this.pages.values()) { const wx = p.wx, wz = p.wz; if (wx > x + R || wx + 512 < x - R || wz > z + R || wz + 512 < z - R) continue; g.drawImage(p.c, wx, wz); }
    g.restore();
  }
  // explored pages as PNG data URLs, saved per world. Only pages changed since the last save are encoded, in a worker:
  // toDataURL on every page read each 512x512 canvas back from the GPU and encoded it on the main thread, 26 ms and
  // more every 30 s, growing with the explored area (a 50-100 ms frame every 30 s flying at 30 m/s).
  async serialize() {
    const out = {};
    for (const [k, p] of this.pages) {
      if (!p.url || this.dirty.has(k)) { this.dirty.delete(k); const u = await pageURL(p.c); if (u) p.url = u; else this.dirty.add(k); }
      if (p.url) out[k] = p.url;
    }
    return { v: 1, pages: out, explored: [...this.explored] };
  }
  async restore(rec) {
    if (!rec || !rec.pages) return;
    for (const [k, url] of Object.entries(rec.pages)) {
      let img = null;   // a PNG Blob (saved since M6) or a data URL (older saves, exported worlds)
      if (typeof url === 'string') { img = new Image(); img.src = url; await img.decode().catch(() => {}); } else img = await createImageBitmap(url).catch(() => null);
      const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); if (img) g.drawImage(img, 0, 0); if (img && img.close) img.close(); const [px, pz] = k.split(',').map(Number); this.pages.set(k, { c, g, wx: px * 512, wz: pz * 512, url }); this.rev++;
    }
    for (const e of rec.explored || []) this.explored.add(e);
  }
}

export function drawMarker(g, x, y, kind, label, rot = 0) {
  g.save(); g.translate(x, y);
  if (kind === 'player') { g.rotate(rot); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, 5); g.lineTo(-2, 0); g.lineTo(-5, -5); g.closePath(); g.fill(); g.stroke(); }
  else if (kind === 'village') { g.fillStyle = '#e8c15a'; g.strokeStyle = '#3a2410'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -7); g.lineTo(7, 0); g.lineTo(4, 0); g.lineTo(4, 6); g.lineTo(-4, 6); g.lineTo(-4, 0); g.lineTo(-7, 0); g.closePath(); g.fill(); g.stroke(); }
  else if (kind === 'landmark') { g.fillStyle = '#c8d4e8'; g.strokeStyle = '#1c2230'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -9); g.lineTo(4, 6); g.lineTo(-4, 6); g.closePath(); g.fill(); g.stroke(); }
  else if (kind === 'death') { g.strokeStyle = '#ff5a4a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(5, -5); g.lineTo(-5, 5); g.stroke(); }
  else if (kind === 'station') { g.fillStyle = '#d9dde4'; g.strokeStyle = '#1c2230'; g.lineWidth = 1.5; g.fillRect(-5, -5, 10, 10); g.strokeRect(-5, -5, 10, 10); g.fillStyle = '#7a4a22'; g.fillRect(-4, -1.2, 8, 2.4); }   // a station: a grey house with a rail across
  else if (kind === 'airfield') { g.fillStyle = '#c8433a'; g.strokeStyle = '#2a1410'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -2, 5, 5.5, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#7a4a22'; g.fillRect(-2, 4, 4, 3); }   // a Bến Bay: a balloon over its basket
  else if (kind === 'waypoint') { g.fillStyle = '#5ad1ff'; g.strokeStyle = '#06222e'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke(); }
  if (label) { if (kind === 'player') { g.rotate(-rot); g.translate(0, 26); }   /* upright, and under the arrow so it never covers a place name */
    g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(label, 0, -12); g.fillStyle = '#fff'; g.fillText(label, 0, -12); }
  g.restore();
}
