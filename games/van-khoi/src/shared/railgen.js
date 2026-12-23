// Generated NPC rail lines (v8, M7; the v7 copy is gen_v7/railgen.js; WORLDS §5, TDD §21): Làng Gió Đầu Nguồn -> the first Xích Thạch town, and the town ->
// Kinh Thành Gió Lộng when a route fits. Deterministic from the seed and the site list, integer-safe (only + - * / floor
// sqrt, no trig: the arcs are rational), so every engine rasterises the same cells.
//
// A line is planned once per seed (structures.js zones()): its stations stand outside the sites, on the side facing the
// other end; the track leaves each station straight along the major axis, turns twice on 24 m arcs, and its deck height
// follows the smoothed meadow with at most 1 in 10, rising over rivers and low ground onto a viaduct (cầu cạn) of piers and
// arches. The result is a list of cells (rails), and per world column a list of block writes the column stamp applies,
// plus the protected box of every cell (A8-4).
import { hash2 } from './hash.js?v=20261223a';
import { ID } from './blocks.js?v=20261223a';
import { railName, cellsToPoints, smoothPoints, Path, OPP, dirOf } from './rail.js?v=20261223a';
import { STATION } from './data/stations.js?v=20261223a';

// v8: platforms 2 PLAT + 1 = 35 m, TAIL m of track past the end of a terminus platform (BACK from the station's middle)
const FR = 24, PLAT = 17, TAIL = 62, BACK = PLAT + TAIL, GRADE = 0.1, CLEAR = 5;
const sq = (x, z) => Math.sqrt(x * x + z * z);
// quarter arc from pIn to pOut round a corner C (unit in / out directions), rational parameterisation: t = tan(θ/2)
function arcPoints(C, uin, uout, R, out, step) {
  const ox = C[0] - uin[0] * R + uout[0] * R, oz = C[1] - uin[1] * R + uout[1] * R, n = Math.max(4, Math.ceil(R * 1.5708 / step));
  for (let k = 1; k < n; k++) {   // the angle runs 0..90°: t = tan(θ/2) from 0 to 1, cos = (1-t²)/(1+t²), sin = 2t/(1+t²)
    const t = k / n, cc = (1 - t * t) / (1 + t * t), ss = (2 * t) / (1 + t * t);
    out.push(ox + R * (-uout[0] * cc + uin[0] * ss), oz + R * (-uout[1] * cc + uin[1] * ss));
  }
}
// sample a corner polyline with fillets every `step` metres: [x, z, x, z, ...]
export function filletLine(P, R, step = 0.25) {
  const out = [], unit = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = sq(dx, dz) || 1; return [dx / L, dz / L]; };
  let cur = P[0];
  const line = (a, b) => { const L = sq(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)); for (let k = 0; k < n; k++) out.push(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); };
  for (let i = 1; i < P.length - 1; i++) {
    const uin = unit(P[i - 1], P[i]), uout = unit(P[i], P[i + 1]), r = Math.min(R, sq(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / 2, sq(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 2);
    const pin = [P[i][0] - uin[0] * r, P[i][1] - uin[1] * r];
    line(cur, pin);
    if (r > 0.5 && Math.abs(uin[0] * uout[1] - uin[1] * uout[0]) > 0.5) arcPoints(P[i], uin, uout, r, out, step);
    cur = [P[i][0] + uout[0] * r, P[i][1] + uout[1] * r];
  }
  line(cur, P[P.length - 1]); out.push(P[P.length - 1][0], P[P.length - 1][1]);
  return out;
}
// cells crossed by the sampled line, 4-connected, in order
export function rasterise(xz) {
  const cells = [];
  for (let i = 0; i < xz.length; i += 2) {
    const x = Math.floor(xz[i]), z = Math.floor(xz[i + 1]), l = cells[cells.length - 1];
    if (l && l.x === x && l.z === z) continue;
    if (l && l.x !== x && l.z !== z) cells.push({ x, z: l.z });   // a diagonal step: through the side cell
    cells.push({ x, z });
  }
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], p = cells[i - 1], n = cells[i + 1];
    c.b = n ? dirOf(n.x - c.x, n.z - c.z) : null; c.a = p ? OPP[dirOf(c.x - p.x, c.z - p.z)] : null;
  }
  const f = cells[0], l = cells[cells.length - 1]; f.a = OPP[f.b]; l.b = OPP[l.a];
  return cells;
}

// where a site's station stands: outside the site on the side facing `to`, along the major axis
// (axis `ax` when given, else the major axis); lat: metres off the site's axis line toward `to` (the capital's station stands
// beside its gate road, not on it)
function stationSpot(site, R, to, lat = 0, ax0 = null) {
  const dx = to.x - site.x, dz = to.z - site.z, ax = ax0 || (Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z'), sg = (ax === 'x' ? dx : dz) > 0 ? 1 : -1, off = R + BACK + 4;
  const ls = lat ? ((ax === 'x' ? dz : dx) >= 0 ? 1 : -1) : 0;
  return { ax, sg, lat: ls, x: ax === 'x' ? site.x + sg * off : site.x + ls * lat, z: ax === 'z' ? site.z + sg * off : site.z + ls * lat };
}

// plan the lines of a world (v8). Z: the other zones (village, clock tower, towns, city, lairs, ruins); H: { meadowH(x, z),
// wet(x, z), SEA }. Returns [{ id, name, stations: [...], cells, pts, len, plat, writes: Map, guard: Map }].
// v8 (ACCEPT-M6 §3.5, §3.6): ONE through line Làng Gió – Đá Son – Kinh Thành. Đá Son is a through station: the track runs
// past the town on one side, straight along its platform, so trains go on through it. Each terminus has TAIL m of track
// past the end of its platform, and the platforms are 2 PLAT + 1 m long: a 3-car train (29.4 m) stands beside each one and
// reverses out (push-pull). Without a town on the way, one line village – capital; without a capital, village – town.
export function planLines(seed, Z, H) {
  const village = Z.find(z => z.kind === 'village'), town = Z.find(z => z.kind === 'town' && z.n === 0), city = Z.find(z => z.kind === 'city');
  const R = { village: 72, town: 64, city: 120 };
  const others = Z.filter(z => z.r > 0 && z.kind !== 'village' && z.kind !== 'town' && z.kind !== 'city').concat(Z.filter(z => z.kind === 'town' && z.n !== 0));
  const NEED = PLAT + FR + 8;   // straight track a station keeps before the first turn
  const homes = [[village, 66], [town, 62], [city, 116]].filter(q => q[0]);   // the line's own places: never through their houses
  const hitsOf = xz => { let h = 0; for (let i = 0; i < xz.length; i += 16) { const x = xz[i], z = xz[i + 1]; for (const o of others) if (sq(x - o.x, z - o.z) < o.r + (o.edge || 0) + 8) h++; for (const [o, r] of homes) if (sq(x - o.x, z - o.z) < r) h += 3; } return h; };
  const clean = cs => { const c = cs.filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]); return c.filter((p, i) => i === 0 || i === c.length - 1 || !((p[0] === c[i - 1][0] && p[0] === c[i + 1][0]) || (p[1] === c[i - 1][1] && p[1] === c[i + 1][1]))); };
  // the corner list of one leg from station A to station B (each { x, z, ax, sg }: sg is the way a train leaving it goes);
  // a Z (same axis: two turns at a middle cross street) or an L (one turn). Returns [{ corners (A..B), hits, Z }] best first
  const legs = (A, B) => {
    const out = [], u = (p, ax) => (ax === 'x' ? p.x : p.z), v = (p, ax) => (ax === 'x' ? p.z : p.x), mk = (ax, uu, vv) => (ax === 'x' ? [uu, vv] : [vv, uu]), D = 2 * FR;
    const ok = cs => { for (let k = 1; k < cs.length; k++) { const L = sq(cs[k][0] - cs[k - 1][0], cs[k][1] - cs[k - 1][1]); if (L < ((k === 1 || k === cs.length - 1) ? NEED : D) && L > 0) return false; } return true; };
    if (A.ax === B.ax) {
      const ax = A.ax, ua = u(A, ax), ub = u(B, ax), va = v(A, ax), vb = v(B, ax), dv = Math.abs(va - vb);
      if (dv === 0 && A.sg === -B.sg && (ub - ua) * A.sg > 0) out.push({ corners: [[A.x, A.z], [B.x, B.z]], Z: true });
      else if (dv >= D) {
        const ums = [];
        if (A.sg === -B.sg) for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.22, 0.78]) ums.push(Math.round(ua + (ub - ua) * f));   // a Z between them
        else { const far = A.sg > 0 ? Math.max(ua, ub) : Math.min(ua, ub); for (const k of [0, 30, 70]) ums.push(far + A.sg * (NEED + k)); }   // a U round the far one
        for (const um of ums) { const cs = [[A.x, A.z], mk(ax, um, va), mk(ax, um, vb), [B.x, B.z]]; if ((um - ua) * A.sg >= NEED && (um - ub) * B.sg >= NEED && ok(cs)) out.push({ corners: cs, Z: A.sg === -B.sg }); }
      }
    } else {
      const C = A.ax === 'x' ? [B.x, A.z] : [A.x, B.z], uA = A.ax === 'x' ? C[0] - A.x : C[1] - A.z, vB = B.ax === 'x' ? C[0] - B.x : C[1] - B.z;
      if (uA * A.sg >= NEED && vB * B.sg >= NEED) out.push({ corners: [[A.x, A.z], C, [B.x, B.z]], Z: true });
      // an S: out of A along its axis, across, and into B along its axis (three turns)
      for (const t1 of [NEED, NEED + 40, NEED + 90]) for (const t2 of [NEED, NEED + 40, NEED + 90]) {
        const X1 = A.ax === 'x' ? [A.x + A.sg * t1, A.z] : [A.x, A.z + A.sg * t1], X2 = B.ax === 'x' ? [B.x + B.sg * t2, B.z] : [B.x, B.z + B.sg * t2];
        const Y = A.ax === 'x' ? [X1[0], X2[1]] : [X2[0], X1[1]], cs = [[A.x, A.z], X1, Y, X2, [B.x, B.z]];
        if (ok(cs)) out.push({ corners: cs, Z: false });
      }
    }
    for (const o of out) { const xz = filletLine(clean(o.corners), FR, 2); o.hits = hitsOf(xz); const seen = new Set(); for (let k = 0; k < xz.length; k += 2) { const q = Math.floor(xz[k] / 4) + ',' + Math.floor(xz[k + 1] / 4); if (seen.has(q) && k > 8) { o.hits += 50; break; } } }
    return out.sort((a, b) => a.hits - b.hits || (b.Z ? 1 : 0) - (a.Z ? 1 : 0));
  };
  const terminus = (site, r, to, ax, lat = 0) => { const S = stationSpot(site, r, to, lat, ax); return S; };
  const tail = S => (S.ax === 'x' ? [S.x - S.sg * BACK, S.z] : [S.x, S.z - S.sg * BACK]);
  let plan = null;
  if (village && town && city) {
    // the through station: on one of the four sides of the town, its track tangent to the town (across the line from it)
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ax = nx ? 'z' : 'x';
      const T = { x: town.x + nx * (R.town + 10), z: town.z + nz * (R.town + 10), ax, lat: 0, side: nx || nz };
      for (const d of [1, -1]) for (const axV of ['x', 'z']) for (const axC of ['x', 'z']) {
        const V = terminus(village, R.village, T, axV), C = terminus(city, R.city, T, axC, 22);
        const a = legs(V, { ...T, sg: -d })[0], b = legs({ ...T, sg: d }, C)[0];
        if (!a || !b) continue;
        const score = a.hits + b.hits + (a.Z ? 0 : 1) + (b.Z ? 0 : 1);
        if (!plan || score < plan.score) plan = { score, hits: a.hits + b.hits, stations: [V, { ...T, sg: d }, C], sites: [village, town, city], names: [STATION.village, STATION.town0, STATION.city], corners: [tail(V), ...a.corners, ...b.corners.slice(1), tail(C)] };
      }
    }
  }
  const pair = (sa, ra, sb, rb, na, nb, lat) => {
    let best = null;
    for (const axA of ['x', 'z']) for (const axB of ['x', 'z']) {
      const A = terminus(sa, ra, sb, axA), B = terminus(sb, rb, sa, axB, lat), l = legs(A, B)[0];
      if (l && (!best || l.hits + (l.Z ? 0 : 1) < best.score)) best = { score: l.hits + (l.Z ? 0 : 1), hits: l.hits, stations: [A, B], sites: [sa, sb], names: [na, nb], corners: [tail(A), ...l.corners, tail(B)] };
    }
    return best;
  };
  if (!plan && village && city) { const p = pair(village, R.village, city, R.city, STATION.village, STATION.city, 22); if (p && (!plan || p.hits < plan.hits)) plan = p; }
  if (!plan && village && town) plan = pair(village, R.village, town, R.town, STATION.village, STATION.town0, 0);
  if (!plan) return [];
  const L = lineOf(plan, H);
  buildWrites(seed, L);
  return [L];
}

// the cells, deck heights and stations of a planned line (v8: any number of stations)
function lineOf(plan, H) {
  const xz = filletLine(clean8(plan.corners), FR), cells = rasterise(xz), n = cells.length;
  const g = new Float64Array(n), T = new Float64Array(n), wet = new Uint8Array(n);
  for (let i = 0; i < n; i++) { g[i] = H.meadowH(cells[i].x, cells[i].z); wet[i] = H.wet(cells[i].x, cells[i].z) ? 1 : 0; }
  for (let i = 0; i < n; i++) {
    let s = 0, m = 0, w = 0; for (let k = Math.max(0, i - 16); k <= Math.min(n - 1, i + 16); k++) { s += g[k]; m++; if (wet[k] && Math.abs(k - i) <= 8) w = 1; }
    T[i] = Math.max(H.SEA + 3, Math.min(H.SEA + 45, s / m + 1)); if (w) T[i] = Math.max(T[i], H.SEA + 9);
  }
  for (let i = 1; i < n; i++) T[i] = Math.max(T[i], T[i - 1] - GRADE);
  for (let i = n - 2; i >= 0; i--) T[i] = Math.max(T[i], T[i + 1] - GRADE);
  { const U = Float64Array.from(T), lm = new Float64Array(n), rm = new Float64Array(n);
    for (let i = 0; i < n; i++) { let a = -1e9, b = -1e9; for (let k = Math.max(0, i - 40); k < i; k++) a = Math.max(a, U[k]); for (let k = i + 1; k <= Math.min(n - 1, i + 40); k++) b = Math.max(b, U[k]); lm[i] = a; rm[i] = b; }
    for (let i = 0; i < n; i++) T[i] = Math.max(T[i], Math.min(lm[i], rm[i])); }
  const S = plan.stations, stIdx = S.map(st => { let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.abs(cells[i].x + 0.5 - st.x) + Math.abs(cells[i].z + 0.5 - st.z); if (d < bd) { bd = d; bi = i; } } return bi; });
  const stDeck = S.map(st => Math.max(H.SEA + 3, Math.min(H.SEA + 30, Math.round(H.meadowH(st.x, st.z)) + 1)));
  for (let i = 0; i < n; i++) for (let j = 0; j < S.length; j++) { const d = Math.max(0, Math.abs(i - stIdx[j]) - PLAT - 2); T[i] = Math.min(Math.max(T[i], stDeck[j] - GRADE * d), stDeck[j] + GRADE * d); }
  // the tails past a terminus platform stay level with it (a train reverses there)
  for (const j of [0, S.length - 1]) { const lo = j ? stIdx[j] : 0, hi = j ? n - 1 : stIdx[j]; for (let i = lo; i <= hi; i++) T[i] = stDeck[j]; }
  let y = Math.round(T[0]), last = -9;
  for (let i = 0; i < n; i++) {
    const c = cells[i], want = Math.round(T[i]), straight = c.a === OPP[c.b];
    c.up = null;
    if (want > y && straight && i - last >= 6 && i > 0) { c.y = y; c.up = c.b; y++; last = i; }
    else if (want < y && straight && i - last >= 6 && i > 0) { y--; c.y = y; c.up = c.a; last = i; }
    else c.y = y;
    c.g = g[i]; c.id = ID[railName(c.a, c.b, c.up)];
  }
  const pts = smoothPoints(cellsToPoints(cells), 6), path = new Path(pts);
  const stations = S.map((st, j) => {
    const c = cells[stIdx[j]], { s } = path.nearest(c.x + 0.5, null, c.z + 0.5), site = plan.sites[j];
    const side = st.side || st.lat || (st.ax === 'x' ? 1 : -1) * st.sg;
    return { name: plan.names[j], site: site.kind === 'town' ? 'town0' : site.kind, cell: stIdx[j], s, x: c.x, z: c.z, y: c.y, ax: st.ax, side, sg: st.sg, through: j > 0 && j < S.length - 1 };
  });
  return { id: 'line_lang_gio', name: stations.map(q => q.name.replace('Ga ', '')).join(' – '), stations, cells, pts, len: path.len, hits: plan.hits, plat: PLAT + 0.5, tail: TAIL };
}
function clean8(cs) { const c = cs.filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]); return c.filter((p, i) => i === 0 || i === c.length - 1 || !((p[0] === c[i - 1][0] && p[0] === c[i + 1][0]) || (p[1] === c[i - 1][1] && p[1] === c[i + 1][1]))); }

// ---- the blocks of a line, per world column -------------------------------------------------------------------------
// writes: Map "cx,cz" -> [op, ...]; op = [x, y, z, id] (AIR = 0xffff carves), ['fill', x, yTop, z, id, kind] (fill down
// from yTop through air, water and plants: kind 1 to the ground, n > 1: n blocks), or ['bed', x, railY, z, mine, bay,
// parapet] (the track bed: see structures.js stampRails)
// guard: Map "x,z" -> [ylo, yhi] (A8-4: nobody digs or builds there)
const AIRV = 0xffff;
function buildWrites(seed, L) {
  const W = new Map(), G = new Map(), prio = new Map();
  const col = (x, z) => { const k = Math.floor(x / 16) + ',' + Math.floor(z / 16); let a = W.get(k); if (!a) W.set(k, a = []); return a; };
  const guard = (x, z, lo, hi) => { const k = x + ',' + z, g = G.get(k); if (!g) G.set(k, [lo, hi]); else { g[0] = Math.min(g[0], lo); g[1] = Math.max(g[1], hi); } };
  const put = (x, y, z, id, p = 1) => { const k = x + ',' + y + ',' + z, q = prio.get(k) || 0; if (q > p) return; prio.set(k, p); col(x, z).push([x, y, z, id]); };
  const fill = (x, yTop, z, id, kind) => col(x, z).push(['fill', x, yTop, z, id, kind]);
  const cells = L.cells, onTrack = new Set(cells.map(c => c.x + ',' + c.z));
  cells.forEach((c, i) => {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const x = c.x + dx, z = c.z + dz, mine = !dx && !dz;
      if (!mine && onTrack.has(x + ',' + z)) continue;   // a neighbouring track cell writes its own
      // the bed and what holds it up are decided by the stamp, which sees the real ground: an embankment, or a viaduct
      // (pier / arch by the cell's place in the 12 m bay) where the ground is more than 3 below the bed
      col(x, z).push(['bed', x, c.y, z, mine ? 1 : 0, i % 12, (dx === 0 || dz === 0) && i % 2 === 0 ? 1 : 0]);
      for (let y = c.y + (mine ? 1 : 0); y <= c.y + CLEAR; y++) put(x, y, z, AIRV, mine ? 3 : 1);
      if (mine) put(x, c.y, z, c.id, 3);
      guard(x, z, c.y - 1, c.y + CLEAR);
    }
  });
  // buffer stops at both ends
  for (const c of [cells[0], cells[cells.length - 1]]) put(c.x, c.y + 1, c.z, ID.black_lacquer, 4);
  for (const S of L.stations) station(seed, L, S, put, fill, guard);
  L.writes = W; L.guard = G;
}
// a station: a 4-wide platform along PLAT*2+1 cells on its side, a tiled canopy on lacquered posts with lanterns, a small
// station house with the Nhà Ga block, the Bảng Lịch Trình and a counter; where the Trưởng Ga stands (S.master) and where a
// rider boards and gets off (S.board)
function station(seed, L, S, put, fill, guard) {
  const ax = S.ax, side = S.side, at = (u, v) => (ax === 'x' ? [S.x + u, S.z + v * side] : [S.x + v * side, S.z + u]);
  const y = S.y;
  for (let u = -PLAT; u <= PLAT; u++) {
    for (let v = 2; v <= 5; v++) {
      const [x, z] = at(u, v);
      put(x, y + 1, z, v === 2 ? ID.gold_trim : (u + v) % 2 ? ID.stone_brick : ID.cobble, 5); fill(x, y, z, ID.stone_brick, 1);
      for (let yy = y + 2; yy <= y + 6; yy++) put(x, yy, z, AIRV, 4);
      put(x, y + 7, z, v === 5 || v === 2 ? ID.roof_tile_slab : ID.roof_tile, 5);
      guard(x, z, y - 1, y + 8);
    }
    if (u % 6 === 0) { const [x, z] = at(u, 5); for (let yy = y + 2; yy <= y + 6; yy++) put(x, yy, z, ID.lacquer_post, 6); }
    if (u % 6 === 3) { const [x, z] = at(u, 3); put(x, y + 6, z, ID.hanging_lamp, 6); }
    const [fx, fz] = at(u, -2); put(fx, y, fz, ID.fence_post, 2);
  }
  // the house: 9 along × 6 deep behind the platform, door onto it
  for (let u = -4; u <= 4; u++) for (let v = 6; v <= 11; v++) {
    const [x, z] = at(u, v), wall = u === -4 || u === 4 || v === 6 || v === 11;
    put(x, y + 1, z, ID.planks, 5); fill(x, y, z, ID.stone_brick, 1); guard(x, z, y - 1, y + 9);
    for (let yy = y + 2; yy <= y + 5; yy++) put(x, yy, z, wall ? ((u === -4 || u === 4) && (v === 6 || v === 11) ? ID.lacquer_post : yy === y + 3 && !(u % 2) && v !== 6 ? ID.glass : ID.lacquer_red) : AIRV, 5);
    put(x, y + 6, z, ID.roof_tile, 5); if (!wall) put(x, y + 7, z, v === 8 || v === 9 ? ID.roof_tile : ID.roof_tile_slab, 5);
    for (let yy = y + 8; yy <= y + 9; yy++) put(x, yy, z, AIRV, 4);
  }
  const door = at(0, 6); put(door[0], y + 2, door[1], AIRV, 6); put(door[0], y + 3, door[1], AIRV, 6);
  const sb = at(-2, 10); put(sb[0], y + 2, sb[1], ID.station, 6);
  const sc = at(2, 7); put(sc[0], y + 2, sc[1], ID.schedule, 6);
  const ct = at(1, 10); put(ct[0], y + 2, ct[1], ID.counter, 6);
  const ln = at(-3, 7); put(ln[0], y + 2, ln[1], ID.floor_lamp, 6);
  const bn = at(-8, 5); put(bn[0], y + 2, bn[1], ID.bench_x, 6);
  const m = at(-3, 4); S.master = [m[0] + 0.5, y + 2, m[1] + 0.5];
  const b = at(0, 3); S.board = [b[0] + 0.5, y + 2, b[1] + 0.5];
  S.yaw = ax === 'x' ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
  void hash2;
}
