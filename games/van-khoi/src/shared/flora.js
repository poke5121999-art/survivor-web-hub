// Undergrowth scan (M7, R-8 Thực vật): decoration derived from the blocks that already exist, never stored in the world.
// For one column's meshing region it finds grass ground and how much canopy sits over and around it, then lists small
// sprite instances (fern, bush, fallen leaves, grass tuft) chosen by a hash of the world position, so the same world
// always grows the same undergrowth and worldgen is untouched. The client draws them instanced (client/flora-view.js).
// Record = 8 bytes: [x 0..15, y of the cell above the ground, z 0..15, kind, hashA, hashB, sky light * 16, canopy class].
import { ID, LEAVES, OPAQUE, KIND } from './blocks.js?v=20261214a';
import { hash2 } from './hash.js?v=20261214a';
import { RW, M } from './mesher.js?v=20261214a';

export const FK = { FERN: 0, BUSH: 1, LEAF: 2, TUFT: 3 };
export const CANOPY = { BROAD: 0, PINE: 1, MAPLE: 2, MANGROVE: 3, BAMBOO: 4, OPEN: 5 };
const SY = RW * RW, N = 20, MAXREC = 260;
const LOGS = new Uint8Array(ID.mangrove_log + 64); LOGS[ID.log] = LOGS[ID.pine_log] = LOGS[ID.mangrove_log] = 1;
const CLS = new Uint8Array(1024);
CLS[ID.leaves] = CANOPY.BROAD; CLS[ID.pine_leaves] = CLS[ID.snow_leaves] = CANOPY.PINE; CLS[ID.maple_leaves] = CANOPY.MAPLE; CLS[ID.mangrove_leaves] = CANOPY.MANGROVE;
// scratch for one scan: canopy leaf count, canopy class and ground height of the 20x20 cells (16 + a 2-cell rim)
const cnt = new Uint8Array(N * N), cls = new Uint8Array(N * N), gy = new Int16Array(N * N), gb = new Uint16Array(N * N);
let out = new Uint8Array(MAXREC * 8);

// vol: the 48 x 192 x 48 block region of meshColumn; sky: its sky light (mesher.skyBuf); top: highest non-air y + 1;
// wx0, wz0: world position of the column's corner; lite: low preset (half the density). Returns Uint8Array (n * 8) or null.
export function scanFlora(vol, sky, top, wx0, wz0, lite) {
  const t = Math.min(top, 190);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, p0 = (j - 2 + M) * RW + (i - 2 + M);
    let c = 0, cl = CANOPY.OPEN, y = t, b = 0;
    for (; y > 0; y--) {
      b = vol[y * SY + p0];
      if (b === 0 || KIND[b] === 1) continue;
      if (LEAVES[b]) { if (c < 255) c++; if (c === 1) cl = CLS[b]; continue; }
      if (LOGS[b]) continue;
      break;
    }
    cnt[k] = c; cls[k] = cl; gy[k] = y; gb[k] = b;
  }
  let n = 0;
  for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const k = (z + 2) * N + x + 2;
    if (gb[k] !== ID.grass) continue;
    const y = gy[k] + 1, p = (z + M) * RW + x + M;
    if (vol[y * SY + p] !== 0) continue;   // something already stands on this cell (a plant, a torch)
    let d = 0, cl = cls[k];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const q = k + dz * N + dx; if (cnt[q]) { d++; if (cl === CANOPY.OPEN) cl = cls[q]; } }
    const wx = wx0 + x, wz = wz0 + z, h = hash2(wx, wz, 0x5f1a), r1 = (h & 255) / 256, r2 = ((h >>> 8) & 255) / 256, r3 = (h >>> 16) & 255;
    const patch = (hash2(wx >> 3, wz >> 3, 0x77a1) & 255) / 256;   // 8 m patches: open meadow grows tufts in clumps, not evenly
    let prob, kind;
    if (d >= 7) {   // inside a forest: thick, ferns and bushes, leaves on the floor
      prob = 0.3 + 0.5 * Math.min(1, (d - 7) / 12);
      kind = r2 < 0.36 ? FK.FERN : r2 < 0.54 ? (d >= 12 ? FK.BUSH : FK.FERN) : r2 < 0.86 ? FK.LEAF : FK.TUFT;
      if (cnt[k] === 0 && kind === FK.LEAF && r2 > 0.7) kind = FK.TUFT;   // leaves fall where the canopy is
    } else if (d >= 2) {   // forest edge
      prob = 0.14; kind = r2 < 0.3 ? FK.FERN : r2 < 0.45 ? FK.BUSH : r2 < 0.6 ? FK.LEAF : FK.TUFT;
    } else {   // open grass
      prob = patch > 0.55 ? 0.16 : 0.025; kind = r2 < 0.14 ? FK.FERN : FK.TUFT;
    }
    if (r1 >= prob || (lite && (r3 & 1))) continue;
    if (n >= MAXREC) break;
    const o = n * 8;
    out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = kind; out[o + 4] = h & 255; out[o + 5] = (h >>> 8) & 255;
    out[o + 6] = sky[y * SY + p] * 16; out[o + 7] = cl;
    n++;
  }
  return n ? out.slice(0, n * 8) : null;
}
