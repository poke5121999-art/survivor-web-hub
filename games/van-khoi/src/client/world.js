// Client copy of the world: the blocks of loaded columns (from the column workers) for collision, raycasts and the
// minimap. Read-mostly; local edits are predictions until the server answers.
import { CW, CH, idx } from '../shared/worldgen.js?v=20261214c';
import { SOLID, KIND, BOXES } from '../shared/blocks.js?v=20261214c';

// The column map counts its changes, so get() can keep the last column it looked up: raycasts, physics and the camera
// read hundreds of cells a frame, nearly all in one or two columns. A miss goes through a second index keyed by a small
// integer, not the "cx,cz" string (a new string per lookup: idle allocation, acceptance M6 #1; rain and the cave test
// read cells across column borders every frame). The integer wraps every 32768 columns (524 km): never two loaded at once.
const numKey = (cx, cz) => ((cx & 0x7fff) << 15) | (cz & 0x7fff);   // < 2^30: a small integer (Smi)
const parseKey = k => { const i = k.indexOf(','); return numKey(+k.slice(0, i), +k.slice(i + 1)); };
class ColMap extends Map {
  constructor() { super(); this.ver = 0; this.num = new Map(); }
  set(k, v) { this.ver++; this.num.set(parseKey(k), v); return super.set(k, v); }
  delete(k) { this.ver++; this.num.delete(parseKey(k)); return super.delete(k); }
  clear() { this.ver++; this.num.clear(); return super.clear(); }
}
export class ClientWorld {
  constructor() { this.cols = new ColMap(); this.lcx = NaN; this.lcz = NaN; this.lver = -1; this.lc = null; }
  key(cx, cz) { return cx + ',' + cz; }
  col(cx, cz) {
    if (cx === this.lcx && cz === this.lcz && this.lver === this.cols.ver) return this.lc;
    this.lcx = cx; this.lcz = cz; this.lver = this.cols.ver; return (this.lc = this.cols.num.get(numKey(cx, cz)));
  }
  get(x, y, z) {
    if (y < 0 || y >= CH) return 0;
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), c = this.col(cx, cz);
    return c ? c[idx(x - cx * CW, y, z - cz * CW)] : -1;   // -1: not loaded (treated as solid by physics)
  }
  set(x, y, z, v) {
    const cx = Math.floor(x / CW), cz = Math.floor(z / CW), c = this.col(cx, cz);
    if (c) c[idx(x - cx * CW, y, z - cz * CW)] = v;
  }
  // collision boxes of a cell in world units, or null. The list and its boxes are reused by the next call (the player's
  // sweep reads them at once): no arrays per cell per frame.
  boxes(x, y, z) {
    const b = this.get(x, y, z);
    if (b !== -1 && (!b || !SOLID[b])) return null;
    const bx = b === -1 ? null : BOXES[b], out = this.bxOut ||= [], pool = this.bxPool ||= [];
    const n = bx ? bx.length : 1; out.length = n;
    for (let i = 0; i < n; i++) {
      const o = out[i] = pool[i] ||= [0, 0, 0, 0, 0, 0];
      if (!bx) { o[0] = x; o[1] = y; o[2] = z; o[3] = x + 1; o[4] = y + 1; o[5] = z + 1; }
      else { const q = bx[i]; o[0] = x + q[0] / 16; o[1] = y + q[1] / 16; o[2] = z + q[2] / 16; o[3] = x + q[3] / 16; o[4] = y + q[4] / 16; o[5] = z + q[5] / 16; }
    }
    return out;
  }
  // DDA ray through cells; returns { x,y,z, b, nx,ny,nz, dist } of the first non-air, non-liquid cell
  // out: a record to fill instead of a new one (the frame's own aim, read at once)
  raycast(o, d, max, out) {
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
    const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]);
    const tdx = Math.abs(1 / d[0]), tdy = Math.abs(1 / d[1]), tdz = Math.abs(1 / d[2]);
    let tx = (sx > 0 ? x + 1 - o[0] : o[0] - x) * tdx, ty = (sy > 0 ? y + 1 - o[1] : o[1] - y) * tdy, tz = (sz > 0 ? z + 1 - o[2] : o[2] - z) * tdz;
    let nx = 0, ny = 0, nz = 0, t = 0;
    while (t <= max) {
      const b = this.get(x, y, z);
      if (b > 0 && KIND[b] !== 2) { if (!out) return { x, y, z, b, nx, ny, nz, dist: t }; out.x = x; out.y = y; out.z = z; out.b = b; out.nx = nx; out.ny = ny; out.nz = nz; out.dist = t; return out; }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
}
