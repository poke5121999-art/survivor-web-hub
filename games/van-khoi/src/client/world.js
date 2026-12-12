// Client copy of the world: the blocks of loaded columns (from the column workers) for collision, raycasts and the
// minimap. Read-mostly; local edits are predictions until the server answers.
import { CW, CH, idx } from '../shared/worldgen.js?v=20261212d';
import { SOLID, KIND, BOXES } from '../shared/blocks.js?v=20261212d';

export class ClientWorld {
  constructor() { this.cols = new Map(); }
  key(cx, cz) { return cx + ',' + cz; }
  get(x, y, z) {
    if (y < 0 || y >= CH) return 0;
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), c = this.cols.get(cx + ',' + cz);
    return c ? c[idx(x - cx * CW, y, z - cz * CW)] : -1;   // -1: not loaded (treated as solid by physics)
  }
  set(x, y, z, v) {
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), c = this.cols.get(cx + ',' + cz);
    if (c) c[idx(x - cx * CW, y, z - cz * CW)] = v;
  }
  // collision boxes of a cell in world units, or null
  boxes(x, y, z) {
    const b = this.get(x, y, z);
    if (b === -1) return [[x, y, z, x + 1, y + 1, z + 1]];
    if (!b || !SOLID[b]) return null;
    const bx = BOXES[b];
    if (!bx) return [[x, y, z, x + 1, y + 1, z + 1]];
    return bx.map(q => [x + q[0] / 16, y + q[1] / 16, z + q[2] / 16, x + q[3] / 16, y + q[4] / 16, z + q[5] / 16]);
  }
  // DDA ray through cells; returns { x,y,z, b, nx,ny,nz, dist } of the first non-air, non-liquid cell
  raycast(o, d, max) {
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
    const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]);
    const tdx = Math.abs(1 / d[0]), tdy = Math.abs(1 / d[1]), tdz = Math.abs(1 / d[2]);
    let tx = (sx > 0 ? x + 1 - o[0] : o[0] - x) * tdx, ty = (sy > 0 ? y + 1 - o[1] : o[1] - y) * tdy, tz = (sz > 0 ? z + 1 - o[2] : o[2] - z) * tdz;
    let nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= max) {
      const b = this.get(x, y, z);
      if (b > 0 && KIND[b] !== 2) return { x, y, z, b, nx, ny, nz, dist: t };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
}
