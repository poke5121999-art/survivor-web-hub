// Client column worker: regenerate a column from the seed, apply the server's edits, light and mesh it with its
// neighbours, and return the mesh, the column's blocks (for collision and raycasts on the main thread) and a 16x16
// minimap tile. Every worker keeps its own cache of generated+edited columns.
import { idx, CW, CH } from '../shared/worldgen.js?v=20261213d';
import { genFor } from '../shared/gen.js?v=20261213d';
import { regionVolume } from '../shared/volume.js?v=20261213d';
import { meshColumn, RW, RH, setLite, skyBuf, topY } from '../shared/mesher.js?v=20261213d';
import { scanFlora } from '../shared/flora.js?v=20261213d';
import { BLOCKS, FACE_LAYER, KIND } from '../shared/blocks.js?v=20261213d';

let seed = 0, colors = null, ver = 3, lite = false;
const cache = new Map(), edits = new Map();   // "cx,cz" -> Map(index -> value), only for columns the server sent
const vol = new Uint16Array(RW * RH * RW);
function col(cx, cz) {
  const k = cx + ',' + cz; let c = cache.get(k);
  if (c) { cache.delete(k); cache.set(k, c); return c; }
  c = genFor(ver).generateColumn(seed, cx, cz);
  const e = edits.get(k); if (e) for (const [i, v] of e) c[i] = v;
  cache.set(k, c); if (cache.size > 900) cache.delete(cache.keys().next().value);
  return c;
}
function minimapTile(c) {   // RGB per x,z of the top non-air, non-plant block, shaded by height steps
  const t = new Uint8Array(CW * CW * 4), hs = new Int16Array(CW * CW);
  for (let z = 0; z < CW; z++) for (let x = 0; x < CW; x++) {
    let y = CH - 1; while (y > 0 && (c[idx(x, y, z)] === 0 || KIND[c[idx(x, y, z)]] === 1 || KIND[c[idx(x, y, z)]] === 3)) y--;
    hs[z * CW + x] = y;
    const b = c[idx(x, y, z)], col3 = colors[FACE_LAYER[b * 6 + 3]] || [0, 0, 0], o = (z * CW + x) * 4;
    t[o] = col3[0]; t[o + 1] = col3[1]; t[o + 2] = col3[2]; t[o + 3] = y;
  }
  for (let z = 0; z < CW; z++) for (let x = 0; x < CW; x++) {   // hill shading from the north-west neighbour
    const o = (z * CW + x) * 4, d = hs[z * CW + x] - hs[Math.max(0, z - 1) * CW + Math.max(0, x - 1)], k = d > 0 ? 1.15 : d < 0 ? 0.8 : 1;
    t[o] = Math.min(255, t[o] * k); t[o + 1] = Math.min(255, t[o + 1] * k); t[o + 2] = Math.min(255, t[o + 2] * k);
  }
  return t;
}
self.onmessage = e => {
  const m = e.data;
  if (m.t === 'init') { seed = m.seed; colors = m.colors; ver = m.genVersion || 2; setLite(m.lite); lite = !!m.lite; cache.clear(); edits.clear(); return; }
  if (m.t === 'edits') {   // a column's full edit list from the server (on load) or single changes
    for (const [cx, cz, arr, replace] of m.list) {
      const k = cx + ',' + cz; let ed = edits.get(k); if (!ed || replace) { ed = new Map(); edits.set(k, ed); }
      for (let i = 0; i < arr.length; i += 2) ed.set(arr[i], arr[i + 1]);
      const c = cache.get(k);
      if (c) { if (replace) { cache.delete(k); } else for (let i = 0; i < arr.length; i += 2) c[arr[i]] = arr[i + 1]; }
    }
    return;
  }
  if (m.t === 'mesh') {
    const t0 = performance.now();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) col(m.cx + dx, m.cz + dz);
    const t1 = performance.now();
    regionVolume(col, m.cx, m.cz, vol);
    const mesh = meshColumn(vol);
    mesh.fl = scanFlora(vol, skyBuf, topY(), m.cx * 16, m.cz * 16, lite);   // undergrowth records, drawn instanced by the client (M7)
    const blocks = col(m.cx, m.cz).slice(), tile = minimapTile(blocks);
    const t2 = performance.now();
    const tr = [blocks.buffer, tile.buffer]; for (const p of [mesh.opaque, mesh.cutout, mesh.liquid]) if (p) tr.push(p.a.buffer, p.b.buffer);
    if (mesh.fl) tr.push(mesh.fl.buffer);
    postMessage({ t: 'mesh', cx: m.cx, cz: m.cz, gen: m.gen, mesh, blocks, tile, tGen: t1 - t0, tMesh: t2 - t1 }, tr);
  }
};
