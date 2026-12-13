// Column mesher. Input: block ids of a 48x128x48 region (the column and 16 blocks around it, see volume.js).
// 1. Light: sky light (straight down, then BFS sideways) and block light (torch, lava) flood-filled over the region.
// 2. Greedy cube faces; a quad merges only if texture layer, per-corner AO, per-corner sky and block light all match.
// 3. Cross plants (X quads), torches (small boxes), water and lava surfaces.
// Vertex = a: Uint16 [x*16, y*16, z*16, face | flags<<3], b: Uint8 [layer, ao, sky*4 (sum of 4), block*4 (sum of 4)].
import { FACE_LAYER, OPAQUE, SOLID, KIND, LIGHT, LEAVES, CALM, BOXES, EMISSIVE, PROP, MACHINE_LIKE, FLOOR, HALF } from './blocks.js?v=20261214b';
// Low preset (acceptance M3 #4: 541 k triangles at the village on low, budget 400 k): furniture is drawn as one box
// per block (its bounding box, main texture) instead of its detail boxes.
let lite = false;
export function setLite(v) { lite = !!v; }
// slab-like shapes whose top face the greedy pass draws (height in 1/16, 1..15); not emissive tops (hearth)
const HALF_TOP = HALF.map((h, b) => (h > 0 && h < 16 && !EMISSIVE[FACE_LAYER[b * 6 + 3]] ? h : 0));
const LITE_BOXES = BOXES.map((bs, b) => {
  if (!bs || bs.length < 2) return bs;
  // machines keep their three biggest boxes (still nameable by shape, a third of the faces) (acceptance M4 #9)
  if (MACHINE_LIKE[b]) { const vol = x => (x[3] - x[0]) * (x[4] - x[1]) * (x[5] - x[2]); return bs.length <= 3 ? bs : [...bs].sort((p, q) => vol(q) - vol(p)).slice(0, 3); }
  if (!PROP[b]) return bs;
  const o = [16, 16, 16, 0, 0, 0]; for (const x of bs) for (let k = 0; k < 3; k++) { o[k] = Math.min(o[k], x[k]); o[k + 3] = Math.max(o[k + 3], x[k + 3]); }
  return [o];
});
// does a box of shaped block nb fill the cell face opposite our face (axis d, side s) over [lo..hi] in u and v?
function covered(nb, d, s, lo, hi, u, v) {
  for (const q of (lite ? LITE_BOXES : BOXES)[nb]) if ((s ? q[d] === 0 : q[d + 3] === 16) && q[u] <= lo[u] && q[u + 3] >= hi[u] && q[v] <= lo[v] && q[v + 3] >= hi[v]) return true;
  return false;
}

export const RW = 48, RH = 192, M = 16;   // region width, height, margin
const ri = (x, y, z) => (y * RW + z) * RW + x;
const SX = 1, SY = RW * RW, SZ = RW;
const WATER = 5, LAVA = 19;
export const F_LEAF = 1, F_SWAY = 2, F_EMIT = 4, F_LIQUID = 8;

class Out {
  constructor() { this.a = new Uint16Array(1 << 15); this.b = new Uint8Array(1 << 15); this.n = 0; }
  ensure(v) { if ((this.n + v) * 4 <= this.a.length) return; const a = new Uint16Array(this.a.length * 2); a.set(this.a); this.a = a; const b = new Uint8Array(this.b.length * 2); b.set(this.b); this.b = b; }
  v(x, y, z, face, flags, layer, ao, sky, blk) {
    const o = this.n * 4;
    this.a[o] = Math.round(x * 16); this.a[o + 1] = Math.round(y * 16); this.a[o + 2] = Math.round(z * 16); this.a[o + 3] = face | (flags << 3);
    this.b[o] = layer; this.b[o + 1] = ao; this.b[o + 2] = sky; this.b[o + 3] = blk; this.n++;
  }
  take() { const n = this.n; this.n = 0; return n ? { a: this.a.slice(0, n * 4), b: this.b.slice(0, n * 4), verts: n } : null; }
}
const opaque = new Out(), cutout = new Out(), liquid = new Out();
const sky = new Uint8Array(RW * RH * RW), blk = new Uint8Array(RW * RH * RW);
const queue = new Int32Array(RW * RH * RW);

function flood(L, vol, qn) {
  let head = 0, tail = qn;
  while (head < tail) {
    const i = queue[head++], l = L[i];
    if (l <= 1) continue;
    const x = i % RW, z = ((i / RW) | 0) % RW, y = (i / SY) | 0;
    for (let k = 0; k < 6; k++) {
      let j;
      if (k === 0) { if (x === 0) continue; j = i - SX; } else if (k === 1) { if (x === RW - 1) continue; j = i + SX; }
      else if (k === 2) { if (z === 0) continue; j = i - SZ; } else if (k === 3) { if (z === RW - 1) continue; j = i + SZ; }
      else if (k === 4) { if (y === 0) continue; j = i - SY; } else { if (y === RH - 1) continue; j = i + SY; }
      const b = vol[j];
      if (OPAQUE[b]) continue;
      const nl = l - (b === WATER || LEAVES[b] ? 2 : 1);
      if (nl > L[j]) { L[j] = nl; queue[tail++] = j; }
    }
  }
}
let TOP = RH - 1;
// read-only views for the flora scan (shared/flora.js), valid until the next meshColumn call
export const skyBuf = sky;
export const topY = () => TOP;
function computeLight(vol) {
  // everything above the highest non-air block is open sky: start there
  TOP = 1; for (let y = RH - 1; y > 0; y--) { const o = y * SY; let any = false; for (let i = 0; i < SY; i++) if (vol[o + i]) { any = true; break; } if (any) { TOP = Math.min(RH - 1, y + 1); break; } }
  sky.fill(15, (TOP + 1) * SY); sky.fill(0, 0, (TOP + 1) * SY); blk.fill(0);
  let qn = 0;
  for (let z = 0; z < RW; z++) for (let x = 0; x < RW; x++) {
    let l = 15;
    for (let y = TOP; y >= 0; y--) {
      const i = ri(x, y, z), b = vol[i];
      if (OPAQUE[b]) l = 0; else if (b === WATER || LEAVES[b]) l = Math.max(0, l - 2);
      sky[i] = l;
      if (l === 0) { if (OPAQUE[b]) continue; }
    }
  }
  // seed the BFS with lit cells that border a darker open cell
  for (let y = 1; y <= TOP; y++) for (let z = 1; z < RW - 1; z++) for (let x = 1; x < RW - 1; x++) {
    const i = ri(x, y, z), l = sky[i];
    if (l < 2) continue;
    const t = l - 1;
    if ((sky[i - 1] < t && !OPAQUE[vol[i - 1]]) || (sky[i + 1] < t && !OPAQUE[vol[i + 1]]) || (sky[i - SZ] < t && !OPAQUE[vol[i - SZ]]) || (sky[i + SZ] < t && !OPAQUE[vol[i + SZ]]) || (sky[i - SY] < t && !OPAQUE[vol[i - SY]])) queue[qn++] = i;
  }
  flood(sky, vol, qn);
  qn = 0;
  for (let i = 0, n = (TOP + 1) * SY; i < n; i++) { const e = LIGHT[vol[i]]; if (e) { blk[i] = e; queue[qn++] = i; } }
  flood(blk, vol, qn);
}

const DIMS = [16, 192, 16], UA = [2, 0, 0], VA = [1, 2, 1], STR = [SX, SY, SZ];
const mA = new Int32Array(16 * 192), mS = new Int32Array(16 * 192), mB = new Int32Array(16 * 192);

export function meshColumn(vol) {
  computeLight(vol);
  for (let d = 0; d < 3; d++) {
    const u = UA[d], v = VA[d], du = DIMS[u], dv = u === 1 || v === 1 ? Math.min(DIMS[v], TOP + 1) : DIMS[v], dd = d === 1 ? Math.min(DIMS[d], TOP + 1) : DIMS[d], sd = STR[d], su = STR[u], sv = STR[v];
    for (let s = 0; s < 2; s++) {
      const face = d * 2 + s, nd = s ? sd : -sd;
      for (let k = 0; k < dd; k++) {
        let any = false;
        for (let j = 0; j < dv; j++) for (let i = 0; i < du; i++) {
          const c = [0, 0, 0]; c[d] = k; c[u] = i; c[v] = j;
          const p = ri(c[0] + M, c[1], c[2] + M), b = vol[p], mi = i + du * j;
          mA[mi] = 0;
          // the top of a slab-like shape (one floor-wide box, terrain v5 slabs) joins the greedy top faces at its own height
          // and so do its sides (one cell high, never merged upwards)
          const half = KIND[b] === 4 && face !== 2 ? HALF_TOP[b] : 0;
          if (!b || (KIND[b] !== 0 && !half)) continue;
          const top = d === 1 && s === 1 && k === dd - 1, bot = d === 1 && s === 0 && k === 0;
          if (bot) continue;
          const htop = half && face === 3, nb = top || htop ? 0 : vol[p + nd];
          if (OPAQUE[nb] || (LEAVES[b] && LEAVES[nb]) || (face === 3 && FLOOR[nb]) || (half && HALF[nb] >= half)) continue;   // a slab or other floor-wide shape on top hides the top face
          const q = top || htop ? p : p + nd;
          // per corner: AO from the 3 cells around it in the face's front plane; light = sum over the open ones
          const o1 = OPAQUE[vol[q - su]], o2 = OPAQUE[vol[q + su]], o3 = OPAQUE[vol[q - sv]], o4 = OPAQUE[vol[q + sv]];
          const c00 = OPAQUE[vol[q - su - sv]], c10 = OPAQUE[vol[q + su - sv]], c11 = OPAQUE[vol[q + su + sv]], c01 = OPAQUE[vol[q - su + sv]];
          const ao = (a, bb, cc) => a && bb ? 0 : 3 - a - bb - cc;
          const sumL = (L, a, aOp, bI, bOp, cI, cOp) => { const base = L[q]; let s0 = base, n = 1; if (!aOp) { s0 += L[a]; n++; } if (!bOp) { s0 += L[bI]; n++; } if (!cOp && !(aOp && bOp)) { s0 += L[cI]; n++; } const v = Math.round(s0 * 4 / n); return lite ? (v + 2) & ~3 : v; };   // lite: light in steps of one level, so more quads merge
          const s0 = sumL(sky, q - su, o1, q - sv, o3, q - su - sv, c00), s1 = sumL(sky, q + su, o2, q - sv, o3, q + su - sv, c10), s2 = sumL(sky, q + su, o2, q + sv, o4, q + su + sv, c11), s3 = sumL(sky, q - su, o1, q + sv, o4, q - su + sv, c01);
          const b0 = sumL(blk, q - su, o1, q - sv, o3, q - su - sv, c00), b1 = sumL(blk, q + su, o2, q - sv, o3, q + su - sv, c10), b2 = sumL(blk, q + su, o2, q + sv, o4, q + su + sv, c11), b3 = sumL(blk, q - su, o1, q + sv, o4, q - su + sv, c01);
          let a0 = ao(o1, o3, c00), a1 = ao(o2, o3, c10), a2 = ao(o2, o4, c11), a3 = ao(o1, o4, c01); if (lite && d !== 1) a0 = a1 = a2 = a3 = 3;   // lite: AO only on top faces, flat sides merge into big quads
          mA[mi] = (1 << 24) | (LEAVES[b] << 23) | (CALM[b] << 22) | (half << 16) | FACE_LAYER[b * 6 + face] | (a0 << 8) | (a1 << 10) | (a2 << 12) | (a3 << 14);
          mS[mi] = s0 | (s1 << 8) | (s2 << 16) | (s3 << 24);
          mB[mi] = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);
          any = true;
        }
        if (!any) continue;
        for (let j = 0; j < dv; j++) for (let i = 0; i < du;) {
          const mi = i + du * j, ka = mA[mi];
          if (!ka) { i++; continue; }
          const ks = mS[mi], kb = mB[mi];
          const same = n => mA[n] === ka && mS[n] === ks && mB[n] === kb;
          let w = 1; while (i + w < du && same(mi + w)) w++;
          let h = 1;
          grow: while (j + h < dv && !(ka & 0xf0000)) { for (let x = 0; x < w; x++) if (!same(i + x + du * (j + h))) break grow; h++; }
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mA[i + x + du * (j + y)] = 0;
          quad(ka & (1 << 23) ? cutout : opaque, ka, ks, kb, d, u, v, s, k, i, j, w, h, face);
          i += w;
        }
      }
    }
  }
  specials(vol);
  return { opaque: opaque.take(), cutout: cutout.take(), liquid: liquid.take() };
}

function quad(out, ka, ks, kb, d, u, v, s, k, i, j, w, h, face) {
  out.ensure(4);
  const layer = ka & 255, leaf = (ka >> 23) & 1 & ~((ka >> 22) & 1);   // calm cutouts (glass) do not sway
  const ao = [(ka >> 8) & 3, (ka >> 10) & 3, (ka >> 12) & 3, (ka >> 14) & 3];
  const L = [ks & 255, (ks >>> 8) & 255, (ks >>> 16) & 255, ks >>> 24], B = [kb & 255, (kb >>> 8) & 255, (kb >>> 16) & 255, kb >>> 24];
  const hh = (ka >> 16) & 15, dk = hh && d === 1 ? k + hh / 16 : s ? k + 1 : k;   // hh: slab top at k + hh/16
  const vh = hh && d !== 1 ? hh / 16 : h;   // a slab side is hh/16 high
  const cs = [[i, j], [i + w, j], [i + w, j + vh], [i, j + vh]];
  const flip = d === 2 ? s === 0 : s === 1;
  const bright = q => ao[q] * 4 + (L[q] + B[q]) / 16;
  let order = flip ? [0, 3, 2, 1] : [0, 1, 2, 3];
  if (bright(0) + bright(2) < bright(1) + bright(3)) order = flip ? [1, 0, 3, 2] : [1, 2, 3, 0];
  for (const q of order) {
    const c = [0, 0, 0]; c[d] = dk; c[u] = cs[q][0]; c[v] = cs[q][1];
    out.v(c[0], c[1], c[2], face, leaf ? F_LEAF : 0, layer, ao[q], L[q], B[q]);
  }
}

function specials(vol) {
  for (let y = 0; y <= TOP; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const p = ri(x + M, y, z + M), b = vol[p], kind = KIND[b];
    if (!b || kind === 0) continue;
    const ls = sky[p] * 4, lb = blk[p] * 4, layer = FACE_LAYER[b * 6];
    if (kind === 1) {   // two crossed quads, slightly jittered; upper corners sway
      cutout.ensure(8);
      const j = (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % 7 / 7 * 0.2 - 0.1;
      const lo = 0.15, hi = 0.85;
      for (const [ax, az, bx, bz] of [[lo, lo, hi, hi], [lo, hi, hi, lo]]) {
        cutout.v(x + ax + j, y, z + az, 6, 0, layer, 3, ls, lb);
        cutout.v(x + bx + j, y, z + bz, 6, 0, layer, 3, ls, lb);
        cutout.v(x + bx + j, y + 1, z + bz, 6, F_SWAY, layer, 3, ls, lb);
        cutout.v(x + ax + j, y + 1, z + az, 6, F_SWAY, layer, 3, ls, lb);
      }
    } else if (kind === 3) {   // torch: 2/16 x 10/16 stick, its top glows
      cutout.ensure(24);
      const a = 7 / 16, c = 9 / 16, t = 10 / 16;
      const boxF = [[[a, 0, a], [a, 0, c], [a, t, c], [a, t, a]], [[c, 0, c], [c, 0, a], [c, t, a], [c, t, c]], [[a, t, a], [a, t, c], [c, t, c], [c, t, a]], [[c, 0, a], [a, 0, a], [a, t, a], [c, t, a]], [[a, 0, c], [c, 0, c], [c, t, c], [a, t, c]]];
      const faces = [0, 1, 3, 4, 5];
      boxF.forEach((f, n) => { for (const [px, py, pz] of f) cutout.v(x + px, y + py, z + pz, faces[n], F_EMIT, layer, 3, ls, 60); });
    } else if (kind === 4) {   // shaped: every box face, skipping faces flush with an opaque neighbour
      for (const bx of (lite ? LITE_BOXES : BOXES)[b]) for (let f = 0; f < 6; f++) {
        if (f !== 2 && HALF_TOP[b]) continue;   // top and sides drawn by the greedy pass
        const d = f >> 1, s = f & 1, lo = [bx[0], bx[1], bx[2]], hi = [bx[3], bx[4], bx[5]];
        const plane = s ? hi[d] : lo[d];
        const u = UA[d], v = VA[d];
        if ((s && plane === 16) || (!s && plane === 0)) {
          const nb = vol[p + (s ? STR[d] : -STR[d])]; if (OPAQUE[nb] || (d !== 1 && lo[1] === 0 && HALF[nb] >= hi[1])) continue;   // side against an equal or taller slab: hidden
          // flush against a box of a shaped neighbour that covers the whole face (stairs side by side in a roof, slab rows): hidden
          if (KIND[nb] === 4 && covered(nb, d, s, lo, hi, u, v)) continue;
        }
        const lay = bx.L ? bx.L[f] : FACE_LAYER[b * 6 + f], fl = EMISSIVE[lay] ? F_EMIT : 0;
        const n = (s && plane === 16) || (!s && plane === 0) ? p + (s ? STR[d] : -STR[d]) : p;
        const ls2 = Math.max(sky[n], sky[p]) * 4, lb2 = Math.max(blk[n], blk[p]) * 4, aoF = f === 2 ? 2 : 3;
        opaque.ensure(4);
        const cs = [[lo[u], lo[v]], [hi[u], lo[v]], [hi[u], hi[v]], [lo[u], hi[v]]];
        const flip = d === 2 ? s === 0 : s === 1, order = flip ? [0, 3, 2, 1] : [0, 1, 2, 3];
        for (const q of order) { const c = [0, 0, 0]; c[d] = plane; c[u] = cs[q][0]; c[v] = cs[q][1]; opaque.v(x + c[0] / 16, y + c[1] / 16, z + c[2] / 16, f, fl, lay, aoF, ls2, lb2); }
      }
    } else if (kind === 2) {   // liquid: faces toward air or other non-solid, top lowered when nothing liquid sits on it
      const above = vol[p + SY], topH = above === b ? 1 : 14 / 16, emit = b === LAVA ? F_EMIT : 0;
      for (let f = 0; f < 6; f++) {
        const d = f >> 1, s = f & 1, n = p + (s ? STR[d] : -STR[d]), nb = vol[n];
        if (nb === b || SOLID[nb]) continue;
        if (f === 2) continue;
        liquid.ensure(4);
        const nsky = sky[n] * 4, nblk = Math.max(blk[n], blk[p]) * 4;
        const quadPts = {
          0: [[0, 0, 0], [0, 0, 1], [0, topH, 1], [0, topH, 0]], 1: [[1, 0, 1], [1, 0, 0], [1, topH, 0], [1, topH, 1]],
          3: [[0, topH, 0], [0, topH, 1], [1, topH, 1], [1, topH, 0]], 4: [[1, 0, 0], [0, 0, 0], [0, topH, 0], [1, topH, 0]], 5: [[0, 0, 1], [1, 0, 1], [1, topH, 1], [0, topH, 1]],
        }[f];
        for (const [px, py, pz] of quadPts) liquid.v(x + px, y + py, z + pz, f, F_LIQUID | emit, FACE_LAYER[b * 6 + f], 3, nsky, nblk);
      }
    }
  }
}
