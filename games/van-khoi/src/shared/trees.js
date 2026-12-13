// Thư viện dáng cây (M7, R-8 Thực vật). Mỗi dáng là một hàm thuần (rng, x, y, z, set):
//   rng()            số thực trong [0, 1), lấy từ bộ sinh của người gọi (cùng chuỗi rng -> cùng cây, từng khối một)
//   x, y, z          ô gốc thân: y là ô trống đầu tiên trên mặt đất (không ghi dưới y - 0, trừ rễ nổi ở chính y)
//   set(x, y, z, k)  đặt một khối loại k; gọi sau ghi đè gọi trước (thân luôn được ghi sau lá)
// k là tên ngữ nghĩa (KINDS), chưa gắn ID khối nào: người nối vào bộ sinh thế giới đổi k thành ID bằng blockFor().
// Không đụng worldgen.js / gen.js: chưa có chỗ nào gọi file này ngoài test và tools/m7-trees.mjs.
// Mọi dáng do tự thiết kế: ranh giới dựng từ cầu elip nhiễu, đĩa theo tầng, đường thẳng làm tròn.

export const KINDS = ['log', 'leaf', 'leaf_b', 'vine', 'cane', 'cane_leaf'];
// leaf_b: dành cho biến thể thu (chưa dùng: không dáng nào phát ra nó; blockFor đổi nó thành lá thường); vine: sợi lá rủ
// cane / cane_leaf: thân tre và bụi lá tre

// bộ sinh số nhỏ (mulberry32), để test và công cụ có rng riêng cho từng cây
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const R = Math.round;

// cầu elip rx, ry, rz quanh (cx, cy, cz); jag: độ lởm chởm mép; alt: tỉ lệ khối lá phụ
function ball(set, rng, cx, cy, cz, rx, ry, rz, jag = 0.25, alt = 0) {
  const ex = Math.ceil(rx), ey = Math.ceil(ry), ez = Math.ceil(rz);
  for (let dy = -ey; dy <= ey; dy++) for (let dz = -ez; dz <= ez; dz++) for (let dx = -ex; dx <= ex; dx++) {
    const d = (dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2;
    if (d < 1 - rng() * jag) set(R(cx) + dx, R(cy) + dy, R(cz) + dz, rng() < alt ? 'leaf_b' : 'leaf');
  }
}
// đường thẳng làm tròn từ (a) tới (b), gồm cả hai đầu
function line(set, ax, ay, az, bx, by, bz, k) {   // các ô kề mặt nhau (không nhảy chéo), để thân liền khối
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), Math.abs(bz - az), 1);
  let px = R(ax), py = R(ay), pz = R(az); set(px, py, pz, k);
  for (let i = 1; i <= n; i++) {
    const qx = R(ax + (bx - ax) * i / n), qy = R(ay + (by - ay) * i / n), qz = R(az + (bz - az) * i / n);
    while (px !== qx || py !== qy || pz !== qz) { if (py !== qy) py += Math.sign(qy - py); else if (px !== qx) px += Math.sign(qx - px); else pz += Math.sign(qz - pz); set(px, py, pz, k); }
  }
}

// mỗi dáng chạy vào một bảng cục bộ, rồi chỉ những khối nối với gốc thân qua các ô kề mặt (lá, thân) mới được đặt: không có lá lơ lửng
function joined(fn) {
  return (rng, x, y, z, set) => {
    const m = new Map(), key = (a, b, c) => ((a - x + 128) * 512 + (b - y + 128)) * 512 + (c - z + 128);   // numeric: the same order as the old string keys, far cheaper
    fn(rng, x, y, z, (a, b, c, k) => { const q = key(a, b, c), o = m.get(q); if (o && (o[3] === 'log' || o[3] === 'cane') && k !== 'log' && k !== 'cane') return; m.set(q, [a, b, c, k]); });
    const seen = new Set(), st = [];
    for (const [q, v] of m) if (v[1] === y && (v[3] === 'log' || v[3] === 'cane')) { seen.add(q); st.push(v); }
    while (st.length) {
      const [a, b, c] = st.pop();
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const q = key(a + dx, b + dy, c + dz), v = m.get(q); if (v && !seen.has(q)) { seen.add(q); st.push(v); } }
    }
    for (const q of seen) { const v = m.get(q); if (v[3] !== 'log' && v[3] !== 'cane') set(v[0], v[1], v[2], v[3]); }
    for (const q of seen) { const v = m.get(q); if (v[3] === 'log' || v[3] === 'cane') set(v[0], v[1], v[2], v[3]); }
  };
}

// thân dày: hình vuông w x w có góc dưới ở (x, z), tầng yy
function slab(set, x, yy, z, w, k = 'log') { for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) set(x + i, yy, z + j, k); }
// cành dày: ba đường song song (lệch một ô theo y và theo x), tất cả liền mặt nhau
function limb(set, ax, ay, az, bx, by, bz) { line(set, ax, ay, az, bx, by, bz, 'log'); line(set, ax, ay + 1, az, bx, by + 1, bz, 'log'); line(set, ax + 1, ay, az, bx + 1, by, bz, 'log'); }

// 1. Sồi lớn: thân 2x2 dưới, 7-10 khối, 4-5 cành dày toả ra, tán là chùm cầu rộng 10-14 khối; tổng cao 12-18
export const broadleaf = joined(function broadleaf(rng, x, y, z, set) {
  const H = ri(rng, 7, 10), top = y + H, Rc = 5 + rng() * 1.8, nf = ri(rng, 4, 5), a0 = rng() * 6.283;
  ball(set, rng, x + 1, top + 2, z + 1, Rc, Rc * 0.78, Rc, 0.3, 0);
  const forks = [];
  for (let k = 0; k < nf; k++) {
    const a = a0 + (k / nf) * 6.283 + rng() * 0.5, len = 3.5 + rng() * 2, bx = R(Math.cos(a) * len), bz = R(Math.sin(a) * len), by = top + 1 + rng() * 2.5;
    forks.push([bx, bz]);
    ball(set, rng, x + 1 + bx, by, z + 1 + bz, Rc * 0.62, Rc * 0.5, Rc * 0.62, 0.3, 0);
  }
  for (const [bx, bz] of forks) limb(set, x, top - 3, z, x + bx, top, z + bz);
  for (let yy = y; yy <= top + 1; yy++) slab(set, x, yy, z, yy < y + 5 ? 2 : 1);
});

// 2. Thông cao: thân 16-25, gốc 2x2, các tầng cành xoè rồi cụp như váy, tầng càng lên càng nhỏ, đỉnh nhọn
export const conifer = joined(function conifer(rng, x, y, z, set) {
  const H = ri(rng, 16, 23), bare = 4, Rmax = 4 + rng() * 1.5 + (H > 20 ? 1 : 0), span = H - bare, tw = rng() * 6.283, cx = x + 0.5, cz = z + 0.5;
  for (let yy = bare; yy <= H; yy++) {
    const t = (yy - bare) / span, base = Rmax * Math.pow(1 - t, 0.85), phase = (yy - bare) % 4;   // 0: tầng xoè rộng nhất
    const r = Math.max(0, base * (phase === 0 ? 1 : phase === 1 ? 0.6 : phase === 2 ? 0.75 : 0.88));
    const reach = Math.ceil(r) + 1;
    for (let i = -reach; i <= reach + 1; i++) for (let j = -reach; j <= reach + 1; j++) {
      const d = Math.hypot(x + i - cx, z + j - cz);
      const wob = Math.cos(Math.atan2(z + j - cz, x + i - cx) * 3 + tw + yy * 0.7) * 0.4;
      if (d <= r + wob + (rng() - 0.5) * 0.4) set(x + i, y + yy, z + j, 'leaf');
    }
  }
  set(x, y + H + 1, z, 'leaf'); set(x, y + H + 2, z, 'leaf'); set(x, y + H + 3, z, 'leaf');
  for (let yy = 0; yy <= H; yy++) slab(set, x, y + yy, z, yy < 7 ? 2 : 1);
});

// 3. Liễu rủ: thân nghiêng 8-10, tán vòm rộng 10-12, sợi lá rộng một khối buông quanh mép tán xuống cách đất 2 khối
export const willow = joined(function willow(rng, x, y, z, set) {
  const H = ri(rng, 8, 10), lx = rng() < 0.5 ? 1 : -1, lz = rng() < 0.5 ? 1 : -1, bend = ri(rng, 3, 4);
  const tx = x + lx, tz = z + (rng() < 0.5 ? lz : 0), top = y + H, Rc = 5.2 + rng() * 0.8, floor = y + 2;
  ball(set, rng, tx + 1, top, tz + 1, Rc, 2.6, Rc, 0.3, 0);
  // sợi: một ô mỗi sợi, cách nhau ít nhất một ô trống; vòng mép gần như kín quanh tán, vòng trong thưa hơn
  const used = new Set(), strand = (r, a) => {
    const vx = R(tx + 1 + Math.cos(a) * r), vz = R(tz + 1 + Math.sin(a) * r), key = vx + ',' + vz;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (used.has((vx + dx) + ',' + (vz + dz))) return;
    used.add(key);
    set(vx, top - 1, vz, 'leaf');
    const stop = floor + ri(rng, 0, 1) + (r < Rc * 0.7 ? ri(rng, 2, 4) : 0);
    for (let yy = top - 2; yy >= stop; yy--) set(vx, yy, vz, 'vine');
  };
  const a0 = rng() * 6.283;
  for (let i = 0; i < 48; i++) strand(Rc - 0.35, a0 + (i / 48) * 6.283);
  for (let i = 0; i < 20; i++) strand(Rc * (0.45 + rng() * 0.2), rng() * 6.283);
  limb(set, x, y + bend, z, tx, top - 1, tz);
  for (let yy = y; yy <= y + bend; yy++) slab(set, x, yy, z, yy < y + 4 ? 2 : 1);
  slab(set, tx, top - 1, tz, 2); slab(set, tx, top, tz, 1);
});

// 4. Bụi tre: 5-9 ống mọc thành khóm liền nhau, cao thấp lệch, nghiêng một bậc ở lưng chừng, chùm lá ở ngọn
export const bambooClump = joined(function bambooClump(rng, x, y, z, set) {
  const n = ri(rng, 9, 20), cells = [[0, 0]];
  for (let guard = 0; cells.length < n && guard < 400; guard++) {   // mỗi ô mới kề (8 hướng) một ô đã có: khóm liền, bán kính tới 3
    const [bx, bz] = cells[ri(rng, 0, cells.length - 1)], px = bx + ri(rng, -1, 1), pz = bz + ri(rng, -1, 1);
    if (Math.abs(px) <= 3 && Math.abs(pz) <= 3 && !cells.some(c => c[0] === px && c[1] === pz)) cells.push([px, pz]);
  }
  for (const [bx, bz] of cells) {
    const edge = Math.max(Math.abs(bx), Math.abs(bz)), H = Math.max(8, Math.min(14, ri(rng, 9, 14) - (edge > 2 ? 1 : 0)));
    const sx = rng() < 0.4 ? (rng() < 0.5 ? 1 : -1) : 0, sz = sx ? 0 : rng() < 0.3 ? (rng() < 0.5 ? 1 : -1) : 0, at = R(H * 0.6);
    let cx = x + bx, cz = z + bz;
    for (let h = 0; h <= H; h++) {
      if (h === at) { set(cx, y + h, cz, 'cane'); cx += sx; cz += sz; }
      set(cx, y + h, cz, 'cane');
      if (h >= H * 0.5 && h < H) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rng() < 0.4) set(cx + ax, y + h, cz + az, 'cane_leaf');   // chùm lá dọc nửa trên
    }
    set(cx, y + H + 1, cz, 'cane_leaf'); set(cx, y + H + 2, cz, 'cane_leaf');
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rng() < 0.7) set(cx + ax, y + H + 1, cz + az, 'cane_leaf');
  }
});

// 5. Cổ thụ xù xì: gốc 3x3 rồi 2x2 gần hết thân, chỉ ngọn 1x1, thân nghiêng và vặn, rễ bạnh, ba bốn cành dày, tán lệch nhiều cụm; tổng cao 10-16, rộng
export const gnarled = joined(function gnarled(rng, x, y, z, set) {
  const H = ri(rng, 8, 11), path = [[0, 0]], lean = [rng() < 0.5 ? -1 : 1, rng() < 0.5 ? -1 : 1];
  let cx = 0, cz = 0;
  for (let h = 1; h <= H; h++) {   // thân nghiêng về một phía, thỉnh thoảng rẽ
    if (h > 2 && rng() < 0.42) { if (rng() < 0.5) cx = Math.max(-4, Math.min(4, cx + (rng() < 0.7 ? lean[0] : -lean[0]))); else cz = Math.max(-4, Math.min(4, cz + (rng() < 0.7 ? lean[1] : -lean[1]))); }
    path.push([cx, cz]);
  }
  for (let h = 0; h <= H; h++) {   // 3x3 nửa dưới, 2x2 nửa trên
    const w = h < H / 2 ? 3 : 2, [px, pz] = path[h];
    slab(set, x + px - (w >> 1), y + h, z + pz - (w >> 1), w);
    if (h > 0) { const [qx, qz] = path[h - 1]; slab(set, x + qx - (w >> 1), y + h, z + qz - (w >> 1), w); }   // tầng trước cũng phủ tầng này: các tầng nối mặt
  }
  // hai cành lớn chẻ ra ở khoảng 60 % thân, ngược hướng nhau, dày ba đường song song, vươn 6-8 khối và hơi lên
  const a0 = rng() * 6.283, lobes = [], h0 = R(H * 0.6), [px, pz] = path[h0];
  for (let k = 0; k < 2; k++) {
    const a = a0 + k * 3.1416 + (rng() - 0.5) * 0.6, len = 6 + rng() * 2, ex = px + R(Math.cos(a) * len), ez = pz + R(Math.sin(a) * len), ey = h0 + ri(rng, 3, 4);
    limb(set, x + px, y + h0, z + pz, x + ex, y + ey, z + ez);
    limb(set, x + px, y + h0 - 1, z + pz, x + ex - Math.sign(ex - px), y + ey - 1, z + ez - Math.sign(ez - pz));
    lobes.push([ex, ey, ez]);
  }
  for (const [ex, ey, ez] of lobes) ball(set, rng, x + ex, y + ey + 2, z + ez, 4 + rng() * 1.4, 2.6 + rng() * 0.7, 4 + rng() * 1.4, 0.5, 0);
  const [tx, tz] = path[H];
  ball(set, rng, x + tx, y + H + 2, z + tz, 3.5 + rng() * 1, 2.4, 3.5 + rng() * 1, 0.5, 0);
  // rễ bạnh: 5-6 rễ từ gốc ra 4-5 khối, cao hai khối sát thân rồi sát đất
  const nr = ri(rng, 5, 6), r0 = rng() * 6.283;
  for (let k = 0; k < nr; k++) {
    const a = r0 + (k / nr) * 6.283 + (rng() - 0.5) * 0.4, len = 4 + rng() * 1.5;
    line(set, x + R(Math.cos(a) * 1.6), y + 2, z + R(Math.sin(a) * 1.6), x + R(Math.cos(a) * (len + 1.6)), y, z + R(Math.sin(a) * (len + 1.6)), 'log');
    line(set, x + R(Math.cos(a) * 1.6), y + 3, z + R(Math.sin(a) * 1.6), x + R(Math.cos(a) * 2.8), y + 1, z + R(Math.sin(a) * 2.8), 'log');
  }
});

// 6. Bụi cây: hai ba cụm lá thấp sát đất, cao tối đa 3
export const bush = joined(function bush(rng, x, y, z, set) {
  const n = ri(rng, 2, 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + rng(), d = k ? 1 + rng() * 0.8 : 0, r = 1.3 + rng() * 0.6;
    ball(set, rng, x + Math.cos(a) * d, y + 1, z + Math.sin(a) * d, r, Math.min(1.3, r * 0.75), r, 0.3, 0);
  }
  set(x, y, z, 'log');
});

// 7. Cây dù (kiểu xavan): thân 8-11 gốc 2x2 chẻ ba cành dày, tán dẹt hai đĩa chồng rộng 10-13; tổng cao 12-16
export const umbrella = joined(function umbrella(rng, x, y, z, set) {
  const H = ri(rng, 8, 11), top = y + H, nb = 3, a0 = rng() * 6.283, Rc = 5 + rng() * 1.5, tips = [];
  for (let k = 0; k < nb; k++) {
    const a = a0 + (k / nb) * 6.283 + rng() * 0.4, len = 3 + rng() * 1.5;
    tips.push([R(Math.cos(a) * len), top + ri(rng, 2, 3), R(Math.sin(a) * len)]);
  }
  for (const [ex, ey, ez] of tips) for (let l = 0; l < 2; l++) {   // hai đĩa mỏng, đĩa trên nhỏ hơn
    const r = Rc * (l ? 0.62 : 1), reach = Math.ceil(r);
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) if (Math.hypot(dx, dz * 1.1) <= r - rng() * 0.6) set(x + ex + dx, ey + l, z + ez + dz, 'leaf');
  }
  for (const [ex, ey, ez] of tips) limb(set, x, top - 1, z, x + ex, ey, z + ez);
  for (let yy = y; yy <= top; yy++) slab(set, x, yy, z, yy < y + 4 ? 2 : 1);
});

// gắn dáng với loài (cho người nối vào bộ sinh): species chọn nhóm khối trong blockFor
export const TREES = [
  { name: 'broadleaf', vi: 'Sồi lớn', fn: broadleaf, species: 'broad', h: [12, 18], r: 8 },
  { name: 'conifer', vi: 'Thông cao', fn: conifer, species: 'pine', h: [16, 26], r: 7 },
  { name: 'willow', vi: 'Liễu rủ', fn: willow, species: 'broad', h: [10, 14], r: 8 },
  { name: 'bamboo', vi: 'Bụi tre', fn: bambooClump, species: 'bamboo', h: [8, 16], r: 5 },
  { name: 'gnarled', vi: 'Cổ thụ', fn: gnarled, species: 'broad', h: [10, 17], r: 12 },
  { name: 'bush', vi: 'Bụi cây', fn: bush, species: 'broad', h: [2, 4], r: 3 },
  { name: 'umbrella', vi: 'Cây dù', fn: umbrella, species: 'broad', h: [12, 16], r: 9 },
];

// tên ngữ nghĩa -> ID khối thật. ID: bảng ID của blocks.js; species: 'broad' | 'maple' | 'pine' | 'mangrove' | 'bamboo'
export function blockFor(ID, species, k) {
  const T = {
    broad: { log: ID.log, leaf: ID.leaves, leaf_b: ID.leaves, vine: ID.leaves },
    maple: { log: ID.log, leaf: ID.maple_leaves, leaf_b: ID.maple_leaves, vine: ID.maple_leaves },
    pine: { log: ID.pine_log, leaf: ID.pine_leaves, leaf_b: ID.pine_leaves, vine: ID.pine_leaves },
    mangrove: { log: ID.mangrove_log, leaf: ID.mangrove_leaves, leaf_b: ID.mangrove_leaves, vine: ID.mangrove_leaves },
    bamboo: { cane: ID.bamboo, cane_leaf: ID.bamboo_leaves },
  };
  const t = T[species] || T.broad;
  return t[k] !== undefined ? t[k] : k === 'cane' ? ID.bamboo : k === 'cane_leaf' ? ID.bamboo_leaves : ID.log;
}

// chạy một dáng vào Map "x,y,z" -> k (cho test, công cụ chụp, và người nối)
export function plant(tree, seed, x = 0, y = 0, z = 0) {
  const m = new Map(), fn = typeof tree === 'string' ? TREES.find(t => t.name === tree).fn : tree;
  fn(makeRng(seed), x, y, z, (a, b, c, k) => { if (k === 'log' || k === 'cane' || !m.has(a + ',' + b + ',' + c) || m.get(a + ',' + b + ',' + c) !== 'log') m.set(a + ',' + b + ',' + c, k); });
  return m;
}
