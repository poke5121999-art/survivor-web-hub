// Thư viện dáng cây (M7, R-8 Thực vật). Mỗi dáng là một hàm thuần (rng, x, y, z, set):
//   rng()            số thực trong [0, 1), lấy từ bộ sinh của người gọi (cùng chuỗi rng -> cùng cây, từng khối một)
//   x, y, z          ô gốc thân: y là ô trống đầu tiên trên mặt đất (không ghi dưới y - 0, trừ rễ nổi ở chính y)
//   set(x, y, z, k)  đặt một khối loại k; gọi sau ghi đè gọi trước (thân luôn được ghi sau lá)
// k là tên ngữ nghĩa (KINDS), chưa gắn ID khối nào: người nối vào bộ sinh thế giới đổi k thành ID bằng blockFor().
// Không đụng worldgen.js / gen.js: chưa có chỗ nào gọi file này ngoài test và tools/m7-trees.mjs.
// Mọi dáng do tự thiết kế: ranh giới dựng từ cầu elip nhiễu, đĩa theo tầng, đường thẳng làm tròn.

export const KINDS = ['log', 'leaf', 'leaf_b', 'vine', 'cane', 'cane_leaf'];
// leaf_b: lá phụ (lá già, lá vàng, hoa) trộn khoảng 10-25 %; vine: lá rủ (đặt khối lá thường hoặc cây chữ thập khi nối)
// cane / cane_leaf: thân tre và bụi lá tre

// bộ sinh số nhỏ (mulberry32), để test và công cụ có rng riêng cho từng cây
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const R = Math.round;

// cầu elip rx, ry, rz quanh (cx, cy, cz); jag: độ lởm chởm mép; alt: tỉ lệ khối lá phụ
function ball(set, rng, cx, cy, cz, rx, ry, rz, jag = 0.25, alt = 0.06) {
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
    const m = new Map(), key = (a, b, c) => a + ',' + b + ',' + c;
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

// 1. Sồi tròn: thân 4-6, hai ba cành toả ra, tán là chùm cầu chồng nhau, tròn đầy
export const broadleaf = joined(function broadleaf(rng, x, y, z, set) {
  const H = ri(rng, 4, 6), top = y + H, Rc = 3 + rng() * 1.2, nf = ri(rng, 2, 3), a0 = rng() * 6.283;
  ball(set, rng, x, top + 1, z, Rc, Rc * 0.82, Rc, 0.3);
  const forks = [];
  for (let k = 0; k < nf; k++) {
    const a = a0 + (k / nf) * 6.283 + rng() * 0.5, len = 2 + rng() * 1.6, bx = R(Math.cos(a) * len), bz = R(Math.sin(a) * len);
    forks.push([bx, bz]);
    ball(set, rng, x + bx, top + 1 + rng() * 1.2, z + bz, Rc * 0.66, Rc * 0.55, Rc * 0.66, 0.3);
  }
  for (const [bx, bz] of forks) line(set, x, top - 2, z, x + bx, top - 1, z + bz, 'log');
  line(set, x, y, z, x, top, z, 'log');
});

// 2. Thông cao: thân 12-17, các tầng cành xoè rồi cụp như váy, tầng càng lên càng nhỏ, đỉnh nhọn
export const conifer = joined(function conifer(rng, x, y, z, set) {
  const H = ri(rng, 12, 17), bare = 3, Rmax = 3 + (rng() < 0.4 ? 1 : 0), span = H - bare, tw = rng() * 6.283;
  for (let yy = bare; yy <= H; yy++) {
    const t = (yy - bare) / span, base = Rmax * Math.pow(1 - t, 0.85), phase = (yy - bare) % 3;   // 0: tầng xoè rộng nhất
    const r = Math.max(0, base * (phase === 0 ? 1 : phase === 1 ? 0.62 : 0.8));
    const reach = Math.ceil(r);
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
      const d = Math.hypot(dx, dz);
      const wob = Math.cos(Math.atan2(dz, dx) * 3 + tw + yy * 0.7) * 0.35;   // mép lượn, xoắn dần theo độ cao
      if (d <= r + wob + (rng() - 0.5) * 0.4) set(x + dx, y + yy, z + dz, rng() < 0.08 ? 'leaf_b' : 'leaf');
    }
  }
  set(x, y + H + 1, z, 'leaf'); set(x, y + H + 2, z, 'leaf');
  line(set, x, y, z, x, y + H, z, 'log');
});

// 3. Liễu rủ: thân ngắn nghiêng, tán vòm dẹt, rèm lá rủ dọc mép tán xuống 3-7 khối
export const willow = joined(function willow(rng, x, y, z, set) {
  const H = ri(rng, 5, 6), lx = rng() < 0.5 ? 1 : -1, lz = rng() < 0.5 ? 1 : -1, bend = ri(rng, 2, 3);
  const tx = x + lx, tz = z + (rng() < 0.5 ? lz : 0), top = y + H, Rc = 3.2 + rng() * 0.6;
  ball(set, rng, tx, top, tz, Rc, 1.9, Rc, 0.3, 0.04);
  // rèm rủ: các sợi đơn cách nhau ít nhất một ô trống (không thành bức tường), dài ngắn khác nhau, buông từ mép và từ trong tán
  const used = new Set(), strand = (r, L) => {
    const a = rng() * 6.283, vx = R(tx + Math.cos(a) * r), vz = R(tz + Math.sin(a) * r);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (used.has((vx + dx) + ',' + (vz + dz))) return;
    used.add(vx + ',' + vz);
    for (let d = 1; d <= L && top - 1 - d > y; d++) set(vx, top - 1 - d, vz, 'vine');
  };
  for (let i = 0; i < 40; i++) strand(Rc - 0.3 - rng() * 0.4, ri(rng, 4, 8));
  for (let i = 0; i < 14; i++) strand(Rc * (0.35 + rng() * 0.25), ri(rng, 2, 5));
  line(set, x, y, z, x, y + bend, z, 'log');
  line(set, x, y + bend, z, tx, top - 1, tz, 'log');
  set(tx, top, tz, 'log');
});

// 4. Bụi tre: 5-9 ống mọc thành khóm liền nhau, cao thấp lệch, nghiêng một bậc ở lưng chừng, chùm lá ở ngọn
export const bambooClump = joined(function bambooClump(rng, x, y, z, set) {
  const n = ri(rng, 5, 9), cells = [[0, 0]];
  while (cells.length < n) {   // mỗi ô mới kề (8 hướng) một ô đã có: khóm liền
    const [bx, bz] = cells[ri(rng, 0, cells.length - 1)], dx = ri(rng, -1, 1), dz = ri(rng, -1, 1), px = bx + dx, pz = bz + dz;
    if (Math.abs(px) <= 2 && Math.abs(pz) <= 2 && !cells.some(c => c[0] === px && c[1] === pz)) cells.push([px, pz]);
    else if (rng() < 0.02) break;
  }
  for (const [bx, bz] of cells) {
    const edge = Math.max(Math.abs(bx), Math.abs(bz)), H = Math.max(6, ri(rng, 9, 14) - edge * 2);
    const sx = rng() < 0.4 ? (rng() < 0.5 ? 1 : -1) : 0, sz = sx ? 0 : rng() < 0.3 ? (rng() < 0.5 ? 1 : -1) : 0, at = R(H * 0.6);
    let cx = x + bx, cz = z + bz;
    for (let h = 0; h <= H; h++) {
      if (h === at) { set(cx, y + h, cz, 'cane'); cx += sx; cz += sz; }
      set(cx, y + h, cz, 'cane');
      if (h >= H - 2 && h < H) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rng() < 0.3) set(cx + ax, y + h, cz + az, 'cane_leaf');
    }
    set(cx, y + H + 1, cz, 'cane_leaf'); set(cx, y + H, cz, 'cane'); set(cx, y + H + 2, cz, 'cane_leaf');
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rng() < 0.6) set(cx + ax, y + H + 1, cz + az, 'cane_leaf');
  }
});

// 5. Cổ thụ xù xì: gốc 2x2 với rễ nổi, thân vặn, hai cành lớn, tán lệch thành ba cụm có khe sáng, một cành chết
export const gnarled = joined(function gnarled(rng, x, y, z, set) {
  const H = ri(rng, 9, 12), path = [[0, 0]];
  let cx = 0, cz = 0;
  for (let h = 1; h <= H; h++) {   // thân vặn: trôi tối đa 3 ô khỏi tâm
    if (h > 3 && rng() < 0.38) { const d = rng() < 0.5 ? 0 : 1, s = rng() < 0.5 ? -1 : 1; if (d) cz = Math.max(-3, Math.min(3, cz + s)); else cx = Math.max(-3, Math.min(3, cx + s)); }
    path.push([cx, cz]);
  }
  const lobes = [];
  const nb = ri(rng, 2, 3), a0 = rng() * 6.283;
  for (let k = 0; k < nb; k++) {   // cành lớn: bắt đầu ở 55-70 % thân, vươn ra và hơi lên
    const a = a0 + (k / nb) * 6.283 + rng() * 0.7, len = 3 + rng() * 1.8, h0 = R(H * (0.55 + rng() * 0.15)), [px, pz] = path[h0];
    const ex = px + R(Math.cos(a) * len), ez = pz + R(Math.sin(a) * len), ey = h0 + ri(rng, 1, 3);
    lobes.push([ex, ey, ez, h0, px, pz]);
  }
  const [tx, tz] = path[H];
  ball(set, rng, x + tx, y + H + 1, z + tz, 2.4 + rng() * 0.8, 1.7, 2.4 + rng() * 0.8, 0.45, 0.15);
  for (const [ex, ey, ez] of lobes) ball(set, rng, x + ex, y + ey + 1, z + ez, 2.3 + rng() * 0.9, 1.6 + rng() * 0.5, 2.3 + rng() * 0.9, 0.5, 0.15);
  for (const [ex, ey, ez, h0, px, pz] of lobes) line(set, x + px, y + h0, z + pz, x + ex, y + ey, z + ez, 'log');
  // cành chết: cụt, không lá
  { const a = a0 + 3.1, [px, pz] = path[R(H * 0.45)]; line(set, x + px, y + R(H * 0.45), z + pz, x + px + R(Math.cos(a) * 3), y + R(H * 0.45) + 2, z + pz + R(Math.sin(a) * 3), 'log'); }
  // lá rủ lẻ tẻ dưới các cụm
  for (const [ex, ey, ez] of lobes) if (rng() < 0.7) { const L = ri(rng, 2, 4); for (let d = 1; d <= L && ey - d > 0; d++) set(x + ex, y + ey - d, z + ez, 'vine'); }
  for (let h = 0; h <= H; h++) {
    const [px, pz] = path[h]; set(x + px, y + h, z + pz, 'log');
    if (h > 0) set(x + path[h - 1][0], y + h, z + path[h - 1][1], 'log');   // thân vặn: ô tầng trước cũng có ở tầng này, các tầng nối mặt
    if (h < 3) { set(x + px + 1, y + h, z + pz, 'log'); set(x + px, y + h, z + pz + 1, 'log'); set(x + px + 1, y + h, z + pz + 1, 'log'); }   // gốc 2x2
  }
  for (const [dx, dz] of [[-1, 0], [2, 0], [0, -1], [0, 2], [-1, -1], [2, 2]]) if (rng() < 0.7) { set(x + dx, y, z + dz, 'log'); if (rng() < 0.5) set(x + R(dx * 1.5), y, z + R(dz * 1.5), 'log'); }   // rễ nổi
});

// 6. Bụi cây: hai ba cụm lá thấp sát đất, cao tối đa 3
export const bush = joined(function bush(rng, x, y, z, set) {
  const n = ri(rng, 2, 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + rng(), d = k ? 1 + rng() * 0.8 : 0, r = 1.3 + rng() * 0.6;
    ball(set, rng, x + Math.cos(a) * d, y + 1, z + Math.sin(a) * d, r, Math.min(1.3, r * 0.75), r, 0.3, 0.1);
  }
  set(x, y, z, 'log');
});

// 7. Cây dù (kiểu xavan): thân thẳng 5-7 chẻ ba, tán dẹt nhiều đĩa mỏng chồng lệch tầng
export const umbrella = joined(function umbrella(rng, x, y, z, set) {
  const H = ri(rng, 5, 7), top = y + H, nb = 3, a0 = rng() * 6.283, Rc = 3 + rng() * 1.2;
  const tips = [];
  for (let k = 0; k < nb; k++) {
    const a = a0 + (k / nb) * 6.283 + rng() * 0.4, len = 2 + rng() * 1.2, ex = R(Math.cos(a) * len), ez = R(Math.sin(a) * len), ey = top + ri(rng, 1, 2);
    tips.push([ex, ey, ez]);
  }
  for (const [ex, ey, ez] of tips) {
    for (let l = 0; l < 2; l++) {   // hai đĩa mỏng, đĩa trên nhỏ hơn
      const r = Rc * (l ? 0.62 : 1), reach = Math.ceil(r);
      for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
        if (Math.hypot(dx, dz * 1.1) <= r - rng() * 0.6) set(x + ex + dx, ey + l, z + ez + dz, rng() < 0.1 ? 'leaf_b' : 'leaf');
      }
    }
  }
  for (const [ex, ey, ez] of tips) line(set, x, top - 1, z, x + ex, ey, z + ez, 'log');
  line(set, x, y, z, x, top - 1, z, 'log');
});

// gắn dáng với loài (cho người nối vào bộ sinh): species chọn nhóm khối trong blockFor
export const TREES = [
  { name: 'broadleaf', vi: 'Sồi tròn', fn: broadleaf, species: 'broad', h: [4, 11], r: 5 },
  { name: 'conifer', vi: 'Thông cao', fn: conifer, species: 'pine', h: [14, 20], r: 4 },
  { name: 'willow', vi: 'Liễu rủ', fn: willow, species: 'broad', h: [5, 9], r: 5 },
  { name: 'bamboo', vi: 'Bụi tre', fn: bambooClump, species: 'bamboo', h: [6, 15], r: 4 },
  { name: 'gnarled', vi: 'Cổ thụ', fn: gnarled, species: 'broad', h: [9, 16], r: 7 },
  { name: 'bush', vi: 'Bụi cây', fn: bush, species: 'broad', h: [2, 4], r: 3 },
  { name: 'umbrella', vi: 'Cây dù', fn: umbrella, species: 'broad', h: [6, 11], r: 6 },
];

// tên ngữ nghĩa -> ID khối thật. ID: bảng ID của blocks.js; species: 'broad' | 'maple' | 'pine' | 'mangrove' | 'bamboo'
export function blockFor(ID, species, k) {
  const T = {
    broad: { log: ID.log, leaf: ID.leaves, leaf_b: ID.maple_leaves, vine: ID.leaves },
    maple: { log: ID.log, leaf: ID.maple_leaves, leaf_b: ID.leaves, vine: ID.maple_leaves },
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
