// Gather the 48x128x48 region (column + 16 blocks on every side) a column mesh needs. get(cx,cz) -> Uint16Array|null.
import { CW, CH, idx } from './worldgen.js?v=20261212b';
import { RW, M } from './mesher.js?v=20261212b';
export function regionVolume(get, cx, cz, out = new Uint16Array(RW * CH * RW)) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const col = get(cx + dx, cz + dz), ox = M + dx * CW, oz = M + dz * CW;
    for (let y = 0; y < CH; y++) for (let z = 0; z < CW; z++) {
      const o = (y * RW + oz + z) * RW + ox, s = (y * CW + z) * CW;
      if (col) out.set(col.subarray(s, s + CW), o); else out.fill(0, o, o + CW);
    }
  }
  return out;
}
