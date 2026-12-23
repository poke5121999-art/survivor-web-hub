// FROZEN copy for genVersion 6 (worlds made by builds 20261212k and later until v7). Do not edit: those worlds regenerate
// their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it. Copied verbatim from src/shared before v7.
// Buildings from floor plans (Addendum 15): a footprint is split into rooms, rooms get doors, storeys get a stair run
// with a hole and a railing above it, and every room is furnished for its role. A building is made in a local frame
// with its front door facing +z, then stamped into a site rotated to face its street.
import { ID, BLOCKS } from '../blocks.js?v=20261223a';
import { hash2 } from '../hash.js?v=20261223a';

export const AIR = 0xffff;   // a structure cell that forces air (carves terrain)
export class Build {
  constructor(w, h, d) { this.w = w; this.h = h; this.d = d; this.a = new Uint16Array(w * h * d); this.meta = { buildings: [] }; }
  i(x, y, z) { return (y * this.d + z) * this.w + x; }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  set(x, y, z, id) { if (this.in(x, y, z)) this.a[this.i(x, y, z)] = id; }
  get(x, y, z) { return this.in(x, y, z) ? this.a[this.i(x, y, z)] : 0; }
  box(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, id); }
  shell(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) this.set(x, y, z, id); }
  empty(x, y, z) { const v = this.get(x, y, z); return v === 0 || v === AIR; }
}

// Hip roof of stairs: each ring steps in by one, stairs face outward (low side out), corners lifted one block for the
// upturned eaves, slabs on the ridge with lacquer finials. mat: 'roof_tile' | 'thatch' | 'jade_tile'.
export function roof(b, x0, y, z0, x1, z1, mat, eave) {
  const st = d => ID[mat + '_stairs_' + d], full = ID[mat], slab = ID[mat + '_slab'];
  let k = 0;
  for (; x0 - eave + k <= x1 + eave - k && z0 - eave + k <= z1 + eave - k; k++) {
    const ax = x0 - eave + k, bx = x1 + eave - k, az = z0 - eave + k, bz = z1 + eave - k, yy = y + k;
    if (bx - ax <= 1 || bz - az <= 1) { b.box(ax, yy, az, bx, yy, bz, slab); break; }
    for (let x = ax + 1; x < bx; x++) { b.set(x, yy, az, st('s')); b.set(x, yy, bz, st('n')); }
    for (let z = az + 1; z < bz; z++) { b.set(ax, yy, z, st('e')); b.set(bx, yy, z, st('w')); }
    for (const [cx, cz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) b.set(cx, yy, cz, full);
    if (k === 0) for (const [cx, cz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) b.set(cx, yy + 1, cz, slab);
    b.box(ax + 1, yy, az + 1, bx - 1, yy, bz - 1, full);
  }
  const top = y + k;
  for (const [cx, cz] of [[Math.floor((x0 + x1) / 2) - 1, Math.floor((z0 + z1) / 2)], [Math.ceil((x0 + x1) / 2) + 1, Math.floor((z0 + z1) / 2)]]) if (b.get(cx, top - 1, cz)) b.set(cx, top, cz, ID.black_lacquer_slab);
  return top;
}

// ---- rotation ------------------------------------------------------------------------------------------------------
// Rotating a building by 90° (k = 1) turns its +z front to face -x: s→w, w→n, n→e, e→s. Shapes with a direction
// (stairs, chairs) and with an axis (benches, curtains, banners) are swapped for their rotated twins.
const DIRS = ['n', 'e', 's', 'w'];
const ROT1 = new Uint16Array(BLOCKS.length).map((_, i) => {
  const n = BLOCKS[i] && BLOCKS[i].id; if (!n) return i;
  let m = n.match(/^(.*_stairs_|chair_)([nesw])$/); if (m) return ID[m[1] + DIRS[(DIRS.indexOf(m[2]) + 1) % 4]];
  m = n.match(/^(bench|curtain|banner|gear_plate|gear_tooth|shaft|spoke|rail)_([xz])$/); if (m) return ID[m[1] + '_' + (m[2] === 'x' ? 'z' : 'x')];
  return i;
});
export const FACING_K = { s: 0, w: 1, n: 2, e: 3 };
function rotXZ(lx, lz, w, d, k) { return k === 0 ? [lx, lz] : k === 1 ? [d - 1 - lz, lx] : k === 2 ? [w - 1 - lx, d - 1 - lz] : [lz, w - 1 - lx]; }
// stamp local build L into b with its local (0,0,0) corner landing on world (x, y, z) after rotation k
export function blit(b, L, x, y, z, k) {
  for (let ly = 0; ly < L.h; ly++) for (let lz = 0; lz < L.d; lz++) for (let lx = 0; lx < L.w; lx++) {
    let v = L.a[L.i(lx, ly, lz)]; if (!v) continue;
    if (v !== AIR) for (let r = 0; r < k; r++) v = ROT1[v];
    const [rx, rz] = rotXZ(lx, lz, L.w, L.d, k); b.set(x + rx, y + ly, z + rz, v);
  }
  const P = ([lx, ly, lz]) => { const [rx, rz] = rotXZ(lx, lz, L.w, L.d, k); return [x + rx, y + ly, z + rz]; };
  const m = L.meta, [a, c] = [P([0, 0, 0]), P([L.w - 1, 0, L.d - 1])];
  b.meta.buildings.push({ kind: m.kind, name: m.name, door: P(m.door), box: [Math.min(a[0], c[0]), y, Math.min(a[2], c[2]), Math.max(a[0], c[0]), y + L.h - 1, Math.max(a[2], c[2])],
    halls: (m.halls || []).map(h => { const p = P([h[0], h[1], h[2]]), q = P([h[3], h[4], h[5]]); return [Math.min(p[0], q[0]), p[1], Math.min(p[2], q[2]), Math.max(p[0], q[0]), q[1], Math.max(p[2], q[2])]; }) });
}
export const rotatedSize = (L, k) => (k & 1 ? [L.d, L.w] : [L.w, L.d]);

// ---- furnishing -------------------------------------------------------------------------------------------------
// Room recipes: props along the walls (cycled), a gap every `gap` cells, and a centre layout.
const R = {
  living: { wall: ['bookshelf', 'bonsai', 'goods_shelf', 'pot', 'wardrobe', 'floor_lamp'], gap: 4, center: 'dining', rug: 'rug_red', altar: true },
  kitchen: { wall: ['hearth', 'counter', 'barrel', 'goods_shelf', 'pot', 'counter', 'crate'], gap: 5, center: 'small_table' },
  store: { wall: ['barrel', 'crate', 'chest', 'pot', 'crate', 'barrel', 'goods_shelf'], gap: 6, center: 'crates' },
  bed: { wall: ['bed', 'chest', 'wardrobe', 'floor_lamp', 'bonsai', 'goods_shelf'], gap: 4, center: 'rug_cushions', rug: 'rug_jade' },
  guest: { wall: ['bed', 'chest', 'floor_lamp', 'wardrobe', 'bed', 'pot'], gap: 4, center: 'rug_cushions', rug: 'rug_red' },
  study: { wall: ['bookshelf', 'bookshelf', 'floor_lamp', 'bookshelf', 'bonsai'], gap: 5, center: 'dining', rug: 'rug_jade' },
  shop: { wall: ['goods_shelf', 'goods_shelf', 'pot', 'crate', 'barrel', 'goods_shelf'], gap: 5, center: 'counter' },
  common: { wall: ['barrel', 'counter', 'counter', 'goods_shelf', 'hearth', 'barrel', 'floor_lamp'], gap: 5, center: 'tables' },
  workshop: { wall: ['tool_wall', 'crafting_table', 'anvil', 'furnace', 'barrel', 'tool_wall', 'crate', 'hearth'], gap: 4, center: 'work' },
  guard: { wall: ['bed', 'tool_wall', 'chest', 'bed', 'banner_x', 'floor_lamp'], gap: 4, center: 'dining' },
  library: { wall: ['bookshelf', 'bookshelf', 'bookshelf', 'floor_lamp'], gap: 6, center: 'reading', rug: 'rug_jade' },
  shrine: { wall: ['banner_x', 'floor_lamp', 'bonsai', 'drum', 'banner_x', 'pot'], gap: 4, center: 'shrine', rug: 'rug_red' },
  archive: { wall: ['bookshelf', 'chest', 'bookshelf', 'crate', 'floor_lamp'], gap: 5, center: 'crates' },
  hallway: { wall: ['pot', 'bonsai', 'floor_lamp'], gap: 3, center: null },
};
export const ROOM_ROLES = Object.keys(R);

// room: { x0, z0, x1, z1 } inclusive interior cells; y: stand level; h: clear height; keep: Set('x,z') never filled;
// face toward which wall props turn is implied by the cell. rnd(k) -> [0,1).
export function furnish(b, room, role, y, h, keep, rnd) {
  const r = R[role], { x0, z0, x1, z1 } = room, used = new Set(keep);
  const free = (x, z) => !used.has(x + ',' + z) && b.empty(x, y, z) && b.empty(x, y + 1, z);
  const put = (x, z, id, yy = y) => { if (!free(x, z) && yy === y) return false; b.set(x, yy, z, ID[id]); if (yy === y) used.add(x + ',' + z); return true; };
  // the lane one cell in from the walls stays free so every door, stair and prop can be reached
  const lane = new Set(); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (Math.min(x - x0, x1 - x, z - z0, z1 - z) === 1) lane.add(x + ',' + z);
  // perimeter walk (clockwise): wall props
  const per = []; for (let x = x0; x <= x1; x++) per.push([x, z0, 's']); for (let z = z0 + 1; z <= z1; z++) per.push([x1, z, 'w']);
  for (let x = x1 - 1; x >= x0; x--) per.push([x, z1, 'n']); for (let z = z1 - 1; z > z0; z--) per.push([x0, z, 'e']);
  // an ancestral altar against the back wall, centre (living rooms)
  if (r.altar && x1 - x0 >= 4) { const cx = (x0 + x1) >> 1; if (put(cx, z0, 'altar')) { b.set(cx, y + 1, z0, ID.floor_lamp); put(cx - 1, z0, 'bonsai'); put(cx + 1, z0, 'bonsai'); } }
  const narrow = x1 - x0 < 2 || z1 - z0 < 2;   // a 1–2 wide room (hallway): props only at its ends
  let k = 0, n = 0;
  for (const [x, z, f] of per) {
    if (narrow && !((x === x0 || x === x1) && (z === z0 || z === z1)) && !(x1 - x0 < 2 && (z === z0 || z === z1))) continue;
    n++; if (r.gap && n % r.gap === 0) continue;
    if (!free(x, z)) continue;
    // never block a door: a wall cell right beside an opening stays free
    let id = r.wall[k++ % r.wall.length];
    if (id === 'banner_x' && (f === 'e' || f === 'w')) id = 'banner_z';
    if (id === 'chair') id = 'chair_' + f;
    put(x, z, id);
    if ((id === 'crate' || id === 'barrel') && rnd(x * 7 + z) < 0.4) b.set(x, y + 1, z, ID[id]);
    if (id === 'counter' && rnd(x * 5 + z) < 0.5) b.set(x, y + 1, z, ID[rnd(x + z * 3) < 0.5 ? 'pot' : 'teaset']);
  }
  for (const c of lane) used.add(c);
  // centre: the area two cells in from the walls
  const ix0 = x0 + 2, iz0 = z0 + 2, ix1 = x1 - 2, iz1 = z1 - 2;
  if (ix1 >= ix0 && iz1 >= iz0) {
    if (r.rug) for (let x = ix0; x <= ix1; x++) for (let z = iz0; z <= iz1; z++) if (free(x, z)) b.set(x, y, z, ID[r.rug]);
    const cx = (ix0 + ix1) >> 1, cz = (iz0 + iz1) >> 1, rug = r.rug ? ID[r.rug] : 0;
    const put2 = (x, z, id) => { const v = b.get(x, y, z); if ((v === rug && rug && !used.has(x + ',' + z)) || free(x, z)) { b.set(x, y, z, ID[id]); used.add(x + ',' + z); return true; } return false; };
    const tableSet = (tx, tz) => { if (!put2(tx, tz, 'table')) return; put2(tx - 1, tz, 'chair_e'); put2(tx + 1, tz, 'chair_w'); put2(tx, tz - 1, 'chair_s'); put2(tx, tz + 1, 'chair_n'); b.set(tx, y + 1, tz, ID[rnd(tx + tz) < 0.6 ? 'teaset' : 'floor_lamp']); };
    switch (r.center) {
      case 'dining': tableSet(cx, cz); break;
      case 'small_table': put2(cx, cz, 'table'); put2(cx + 1, cz, 'chair_w'); put2(cx - 1, cz, 'chair_e'); break;
      case 'rug_cushions': put2(cx, cz, 'cushion'); put2(cx + 1, cz, 'cushion'); if (iz1 > iz0) put2(cx, cz + 1, 'floor_lamp'); break;
      case 'crates': for (let x = ix0; x <= ix1; x += 2) for (let z = iz0; z <= iz1; z += 2) if (put2(x, z, rnd(x * 3 + z) < 0.5 ? 'crate' : 'barrel') && rnd(x + z * 11) < 0.5) b.set(x, y + 1, z, ID.crate); break;
      case 'counter': for (let x = ix0; x <= ix1; x++) if (x !== ix1 || ix1 === ix0) put2(x, iz0, 'counter'); put2(cx, iz0 + 1 <= iz1 ? iz0 + 1 : iz0, 'pot'); break;
      case 'tables': for (let x = ix0 + 1; x <= ix1 - 1; x += 4) for (let z = iz0 + 1; z <= iz1 - 1; z += 4) tableSet(x, z); if (ix1 - ix0 < 2 || iz1 - iz0 < 2) tableSet(cx, cz); break;
      case 'work': for (let x = ix0; x <= ix1; x += 3) for (let z = iz0; z <= iz1; z += 3) put2(x, z, ['crafting_table', 'anvil', 'barrel', 'crate'][(x + z) & 3]); break;
      case 'reading': for (let x = ix0; x <= ix1; x += 3) for (let z = iz0; z <= iz1; z += 3) if (put2(x, z, 'table')) { b.set(x, y + 1, z, ID.floor_lamp); put2(x, z + 1, 'cushion'); } break;
      case 'shrine': if (put2(cx, iz0, 'altar')) b.set(cx, y + 1, iz0, ID.floor_lamp); for (let x = ix0; x <= ix1; x += 2) if (iz0 + 2 <= iz1) put2(x, iz0 + 2, 'cushion'); break;
    }
  }
  // a paper lamp hung from the ceiling over the middle of the room
  const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1; if (b.empty(mx, y + h - 1, mz) && h >= 3) b.set(mx, y + h - 1, mz, ID.hanging_lamp);
  return used;
}

// ---- buildings ---------------------------------------------------------------------------------------------------
// o: { w, d, floors, fh (storey height incl. floor), kind, stilt, porch, eave, wall, roofMat, seed }
// kinds: house | shop | inn | workshop | bighouse
export function makeBuilding(o) {
  if ((o.floors || 1) > 2) throw new Error(`building with ${o.floors} floors: stair runs stack only for 2`);
  const { w, d, floors = 1, fh = 5, kind = 'house', stilt = 1, porch = 2, eave = 2, seed = 1 } = o;
  const rnd = k => hash2(k, seed, 7331) / 4294967296;
  const wall = ID[o.wall || 'planks'], roofMat = o.roofMat || 'roof_tile', e = eave + 2;
  const Y0 = 1 + stilt, Ytop = Y0 + floors * fh;
  const Lw = w + 2 * e, Ld = d + porch + 2 * e, H = Ytop + Math.ceil(Math.min(w, d + porch) / 2) + eave + 4;
  const L = new Build(Lw, H, Ld);
  const x0 = e, z0 = e, x1 = e + w - 1, z1 = e + d - 1, zf = z1 + porch;
  // stone plinth, porch, steps
  L.box(x0, 0, z0, x1, Y0 - 1, zf, ID.stone_brick);
  L.box(x0, Y0, z1 + 1, x1, Y0, zf, ID.planks);
  const xd = (x0 + x1) >> 1;
  for (let j = 0; j < Y0; j++) { L.set(xd, Y0 - j, zf + 1 + j, ID.planks_stairs_n); L.set(xd - 1, Y0 - j, zf + 1 + j, ID.stone_brick_stairs_n); L.set(xd + 1, Y0 - j, zf + 1 + j, ID.stone_brick_stairs_n); }
  for (let x = x0; x <= x1; x++) if (Math.abs(x - xd) > 1) L.set(x, Y0 + 1, zf, ID.fence_post);
  for (const px of [x0, x1, xd - 2, xd + 2]) if (px >= x0 && px <= x1 && porch > 0) L.box(px, Y0 + 1, zf, px, Ytop - 1, zf, ID.lacquer_post);
  L.set(x0, Ytop - 1, zf + 1, ID.lantern); L.set(x1, Ytop - 1, zf + 1, ID.lantern);
  const door = [xd, 1, zf + Y0 + 1];   // outside, on the ground in front of the steps
  const halls = [];
  // storeys
  const stairs = floors > 1 && d >= fh + 4 && w >= 9 && !o.noStairs;   // bare / noStairs: test fixtures for the structure audit
  const sx = x0 + 1, zs = z1 - 2;   // stair run: x = sx, from z = zs going -z, one step up per cell
  for (let f = 0; f < floors; f++) {
    const Y = Y0 + f * fh;
    L.box(x0, Y, z0, x1, Y, z1, ID.planks);
    L.shell(x0, Y + 1, z0, x1, Y + fh - 1, z1, wall);
    L.box(x0 + 1, Y + 1, z0 + 1, x1 - 1, Y + fh - 1, z1 - 1, AIR);
    // timber frame: corner and every-4th pillars, a skirting band and a top beam
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) if (x === x0 || x === x1 || (x - x0) % 4 === 0) L.box(x, Y + 1, z, x, Y + fh - 1, z, ID.lacquer_red);
    for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) if ((z - z0) % 4 === 0) L.box(x, Y + 1, z, x, Y + fh - 1, z, ID.lacquer_red);
    for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { L.set(x, Y + 1, z, ID.black_lacquer); L.set(x, Y + fh - 1, z, ID.black_lacquer); }
    for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { L.set(x, Y + 1, z, ID.black_lacquer); L.set(x, Y + fh - 1, z, ID.black_lacquer); }
    // windows: 2 high, on every wall, between pillars
    const win = (x, z) => { L.set(x, Y + 2, z, AIR); L.set(x, Y + 3, z, AIR); };
    for (let x = x0 + 2; x < x1 - 1; x += 4) { if (Math.abs(x - xd) > 1 || f) win(x, z1); win(x, z0); }
    for (let z = z0 + 2; z < z1 - 1; z += 4) { win(x0, z); win(x1, z); }
    if (f === 0) for (let y = Y + 1; y <= Y + 3; y++) { L.set(xd, y, z1, AIR); if (w >= 13) L.set(xd + 1, y, z1, AIR); }
  }
  L.box(x0 - 1, Ytop, z0 - 1, x1 + 1, Ytop, zf + 1, ID.black_lacquer);
  roof(L, x0, Ytop + 1, z0, x1, zf, roofMat, eave);

  // floor plans and furniture
  for (let f = 0; f < floors; f++) {
    const Y = Y0 + f * fh, y = Y + 1, h = fh - 1, keep = new Set();
    const pw = (x, z) => L.box(x, y, z, x, y + h - 1, z, wall);   // partition wall column
    const opening = (x, z) => { for (let k = 0; k < 3; k++) L.set(x, y + k, z, AIR); };
    if (stairs) {
      // the stair run from this storey to the next (the last storey has none) and the hole it comes up through
      if (f < floors - 1) {
        for (let i = 0; i < fh; i++) { L.set(sx, y + i, zs - i, ID.planks_stairs_n); for (let k = 1; k <= 3; k++) if (y + i + k < Y + 2 * fh) L.set(sx, y + i + k, zs - i, AIR); }
        for (let i = 0; i < fh; i++) keep.add(sx + ',' + (zs - i));
        keep.add(sx + ',' + (zs + 1)); keep.add((sx + 1) + ',' + (zs + 1));
        for (let i = 1; i < fh; i++) if (L.empty(sx, y, zs - i)) L.set(sx, y, zs - i, ID[i & 1 ? 'crate' : 'barrel']);   // storage under the stairs
      }
      if (f > 0) {   // the hole and the landing stay clear; the cell row beside the hole is the hallway
        for (let i = -1; i <= fh; i++) { keep.add(sx + ',' + (zs - i)); keep.add((sx + 1) + ',' + (zs - i)); }
      }
    }
    // front door inside cell(s)
    if (f === 0) { keep.add(xd + ',' + (z1 - 1)); keep.add(xd + ',' + (z1 - 2)); if (w >= 13) keep.add((xd + 1) + ',' + (z1 - 1)); }
    const rooms = [];
    if (kind === 'workshop' || (f === 0 && d - 2 < 8)) {
      rooms.push([{ x0: x0 + 1, z0: z0 + 1, x1: x1 - 1, z1: z1 - 1 }, f === 0 ? (kind === 'workshop' ? 'workshop' : 'living') : 'bed']);
    } else if (f === 0) {
      // front room across the width; back part split in two when wide enough
      const zb = z0 + 1 + Math.floor((d - 2) * 0.45), xa = stairs ? x0 + 2 : x0 + 1;
      for (let x = xa; x <= x1 - 1; x++) pw(x, zb);
      const split = x1 - 1 - xa >= 8, xm = (xa + x1 - 1) >> 1;
      if (split) for (let z = z0 + 1; z < zb; z++) pw(xm, z);
      const backs = split ? [[xa, xm - 1], [xm + 1, x1 - 1]] : [[xa, x1 - 1]];
      for (const [a, c] of backs) { const dx = (a + c) >> 1; opening(dx, zb); keep.add(dx + ',' + (zb - 1)); keep.add(dx + ',' + (zb + 1)); }
      const front = { kind: 'living', shop: 'shop', inn: 'common', bighouse: 'living', house: 'living' }[kind] || 'living';
      const backRoles = kind === 'inn' ? ['kitchen', 'store'] : kind === 'shop' ? ['store', 'kitchen'] : ['kitchen', 'store'];
      rooms.push([{ x0: x0 + 1, z0: zb + 1, x1: x1 - 1, z1: z1 - 1 }, front]);
      backs.forEach(([a, c], k) => rooms.push([{ x0: a, z0: z0 + 1, x1: c, z1: zb - 1 }, backRoles[k]]));
    } else {
      // upper storey: a hallway along the stair side, rooms off it
      const xw = x0 + 3;
      for (let z = z0 + 1; z <= z1 - 1; z++) pw(xw, z);
      const n = Math.max(1, Math.floor((d - 1) / 5)), span = (d - 2 - (n - 1)) / n;
      let za = z0 + 1;
      for (let r = 0; r < n; r++) {
        const zb = r === n - 1 ? z1 - 1 : Math.round(za + span - 1);
        if (r < n - 1) for (let x = xw + 1; x <= x1 - 1; x++) pw(x, zb + 1);
        const dz = (za + zb) >> 1; opening(xw, dz); keep.add((xw - 1) + ',' + dz); keep.add((xw + 1) + ',' + dz);
        rooms.push([{ x0: xw + 1, z0: za, x1: x1 - 1, z1: zb }, kind === 'inn' ? 'guest' : r === 0 && n > 1 ? 'study' : 'bed']);
        za = zb + 2;
      }
      rooms.push([{ x0: x0 + 1, z0: z0 + 1, x1: x0 + 2, z1: z1 - 1 }, 'hallway']);
    }
    if (!o.bare) for (const [room, role] of rooms) furnish(L, room, role, y, h, keep, k => rnd(k + f * 977 + room.x0 * 31 + room.z0));
  }
  L.meta = { kind, door, halls, buildings: [] };
  return L;
}
