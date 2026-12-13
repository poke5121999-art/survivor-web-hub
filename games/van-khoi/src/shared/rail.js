// Rails, paths and timetables (M6, TDD §21, WORLDS §5). Pure: the server, the client, the generator and the tests share it.
//
// A rail cell is one block: straight (x or z), a quarter curve joining two sides, or a slope rising one block toward a side.
// A path is a dense polyline (x, y, z per point, ~0.5 m apart) with the distance along it; a train is a set of positions s
// on one path. Where a train is, far from every player, is a pure function of time (trainAt): the schedule of a line is a
// shuttle between its stations with a trapezoidal speed profile and a fixed dwell at each stop.
export const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
export const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
export const dirOf = (dx, dz) => (dx > 0 ? 'e' : dx < 0 ? 'w' : dz > 0 ? 's' : 'n');
// the two sides a rail block joins, and its rise: block id -> { a, b, up } (up: the side it climbs toward)
export function railKind(name) {
  if (!name) return null;
  if (name === 'rail_x') return { a: 'w', b: 'e' };
  if (name === 'rail_z') return { a: 'n', b: 's' };
  let m = name.match(/^rail_c_([ns])([ew])$/); if (m) return { a: m[1], b: m[2] };
  m = name.match(/^rail_up_([nesw])$/); if (m) return { a: OPP[m[1]], b: m[1], up: m[1] };
  // W-5.4 switch: a is the stem side, b the side the active state leads to (m: straight on, b: the branch); sw: its three sides
  m = name === 'rail_sw' ? ['', 'w', 'n', 'm'] : name.match(/^rail_sw_([nesw])([nesw])_([mb])$/);
  if (m) return { a: m[1], b: m[3] === 'm' ? OPP[m[1]] : m[2], sw: { stem: m[1], straight: OPP[m[1]], branch: m[2], state: m[3] } };
  return null;
}
// the block name for a cell joining sides a and b (a straight, a curve) or climbing toward `up`
export function railName(a, b, up) {
  if (up) return 'rail_up_' + up;
  const s = new Set([a, b]);
  if (s.has('e') && s.has('w')) return 'rail_x';
  if (s.has('n') && s.has('s')) return 'rail_z';
  return 'rail_c_' + (s.has('n') ? 'n' : 's') + (s.has('e') ? 'e' : 'w');
}

// ---- paths --------------------------------------------------------------------------------------------------------
export class Path {
  // pts: flat [x, y, z, x, y, z, ...]; loop: the last point joins the first
  constructor(pts, loop = false) {
    this.p = Float64Array.from(pts); this.n = this.p.length / 3; this.loop = loop;
    this.cum = new Float64Array(this.n); for (let i = 1; i < this.n; i++) this.cum[i] = this.cum[i - 1] + Math.hypot(this.p[i * 3] - this.p[i * 3 - 3], this.p[i * 3 + 1] - this.p[i * 3 - 2], this.p[i * 3 + 2] - this.p[i * 3 - 1]);
    this.len = this.n ? this.cum[this.n - 1] : 0;
  }
  seg(s) {   // index i with cum[i] <= s < cum[i+1] (binary search)
    let lo = 0, hi = this.n - 1; if (s <= 0) return 0; if (s >= this.len) return Math.max(0, this.n - 2);
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
    return lo;
  }
  at(s, out = [0, 0, 0]) {
    if (this.n < 2) { out[0] = this.p[0] || 0; out[1] = this.p[1] || 0; out[2] = this.p[2] || 0; return out; }
    s = Math.max(0, Math.min(this.len, s)); const i = this.seg(s), L = this.cum[i + 1] - this.cum[i], t = L > 0 ? (s - this.cum[i]) / L : 0, k = i * 3;
    out[0] = this.p[k] + (this.p[k + 3] - this.p[k]) * t; out[1] = this.p[k + 1] + (this.p[k + 4] - this.p[k + 1]) * t; out[2] = this.p[k + 2] + (this.p[k + 5] - this.p[k + 2]) * t;
    return out;
  }
  // heading (radians, atan2(dz, dx)) at s, averaged over ±w metres so a staircase of curve cells reads as one bend
  yaw(s, w = 1.5) { const a = this.at(s - w, [0, 0, 0]), b = this.at(s + w, [0, 0, 0]); return Math.atan2(b[2] - a[2], b[0] - a[0]); }
  // the s of the point of the path nearest to (x, z) (and its distance)
  nearest(x, y, z) {
    let best = 1e18, bs = 0;
    for (let i = 0; i < this.n - 1; i++) {
      const k = i * 3, ax = this.p[k], az = this.p[k + 2], bx = this.p[k + 3], bz = this.p[k + 5], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0, px = ax + dx * t, pz = az + dz * t, py = this.p[k + 1] + (this.p[k + 4] - this.p[k + 1]) * t;
      const d = (px - x) ** 2 + (pz - z) ** 2 + (y === null ? 0 : (py - y) ** 2 * 0.25); if (d < best) { best = d; bs = this.cum[i] + Math.sqrt(L2) * t; }
    }
    return { s: bs, d: Math.sqrt(best) };
  }
}

// cells [{x, y, z, a, b, up}] in order along the track (a: the side the path enters by, b: the side it leaves by) -> points
// through the middle of each cell's sides: straights are 1 m, curves a quarter arc of radius 0.5, slopes rise 1 m. y is the
// height of the rail top (cell y + 3/16), so a bogey stands on it.
export const RAIL_TOP = 3 / 16;
export function cellsToPoints(cells) {
  const out = [];
  const edge = (c, side) => { const d = DIRS[side]; return [c.x + 0.5 + d[0] * 0.5, c.z + 0.5 + d[1] * 0.5]; };
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], [ax, az] = edge(c, c.a), [bx, bz] = edge(c, c.b);
    const y0 = c.y + RAIL_TOP + (c.up && c.up === c.a ? 1 : 0), y1 = c.y + RAIL_TOP + (c.up && c.up === c.b ? 1 : 0);
    const straight = c.a === OPP[c.b];
    const steps = straight ? 2 : 4;
    for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
      const t = k / steps; let x, z;
      if (straight) { x = ax + (bx - ax) * t; z = az + (bz - az) * t; }
      else {   // quarter arc about the cell corner shared by the two sides
        const da = DIRS[c.a], db = DIRS[c.b], ox = c.x + 0.5 + (da[0] + db[0]) * 0.5, oz = c.z + 0.5 + (da[1] + db[1]) * 0.5;
        const a0 = Math.atan2(az - oz, ax - ox), a1 = Math.atan2(bz - oz, bx - ox); let d = a1 - a0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        x = ox + Math.cos(a0 + d * t) * 0.5; z = oz + Math.sin(a0 + d * t) * 0.5;
      }
      out.push(x, y0 + (y1 - y0) * t, z);
    }
  }
  return out;
}
// moving average over ±w points (keeps the ends): staircases of curve cells become one smooth bend
export function smoothPoints(pts, w) {
  const n = pts.length / 3, out = pts.slice();
  if (w <= 0) return out;
  for (let i = 1; i < n - 1; i++) {
    const r = Math.min(w, i, n - 1 - i); let sx = 0, sy = 0, sz = 0;
    for (let k = -r; k <= r; k++) { sx += pts[(i + k) * 3]; sy += pts[(i + k) * 3 + 1]; sz += pts[(i + k) * 3 + 2]; }
    const m = 2 * r + 1; out[i * 3] = sx / m; out[i * 3 + 1] = sy / m; out[i * 3 + 2] = sz / m;
  }
  return out;
}
// follow rail cells from a start cell through their joins: get(x, y, z) -> block name or null. Returns ordered cells
// with their a/b sides (a chain: stops at an end or after max cells; a loop comes back to the start)
export function traceRails(get, x0, y0, z0, max = 4096) {
  const k0 = railKind(get(x0, y0, z0)); if (!k0) return null;
  const key = (x, y, z) => x + ',' + y + ',' + z;
  // the cell a side leads to: same level, or one up / down when a slope joins
  const next = (c, side) => {
    // the height of the side's edge; the neighbour's matching edge must be at the same height (a slope rising toward us
    // sits one block lower)
    const d = DIRS[side], nx = c.x + d[0], nz = c.z + d[1], h = c.y + (c.up === side ? 1 : 0), back = OPP[side];
    for (const ny of [h, h - 1]) {
      const k = railKind(get(nx, ny, nz)); if (!k || (k.a !== back && k.b !== back)) continue;
      if (ny + (k.up === back ? 1 : 0) !== h) continue;
      return { x: nx, y: ny, z: nz, ...k, enter: back };
    }
    return null;
  };
  const walk = (start, side) => {
    const out = []; const seen = new Set([key(start.x, start.y, start.z)]); let c = start, s = side;
    for (let i = 0; i < max; i++) {
      const n = next(c, s); if (!n || seen.has(key(n.x, n.y, n.z))) return { out, loop: !!n && n.x === start.x && n.y === start.y && n.z === start.z };
      seen.add(key(n.x, n.y, n.z)); const exit = n.a === n.enter ? n.b : n.a; out.push({ x: n.x, y: n.y, z: n.z, a: n.enter, b: exit, up: n.up }); c = n; s = exit;
    }
    return { out, loop: false };
  };
  const start = { x: x0, y: y0, z: z0, ...k0 };
  const fw = walk(start, k0.b);
  if (fw.loop) return { cells: [{ x: x0, y: y0, z: z0, a: k0.a, b: k0.b, up: k0.up }, ...fw.out], loop: true };
  const bw = walk(start, k0.a);
  const back = bw.out.reverse().map(c => ({ ...c, a: c.b, b: c.a }));
  return { cells: [...back, { x: x0, y: y0, z: z0, a: k0.a, b: k0.b, up: k0.up }, ...fw.out], loop: false };
}

// the block name of a switch with this stem and branch in state m or b (the canonical item is rail_sw)
export const switchName = (stem, branch, state) => (stem === 'w' && branch === 'n' && state === 'm' ? 'rail_sw' : `rail_sw_${stem}${branch}_${state}`);
// W-5.4 shipping: goods handed in at station `from` of a line at time t ride the next train that leaves `from` (one that
// still stands there at least `lead` s) and arrive when that train next reaches `to`: the start of its stop there.
// Returns { k, depart, arrive } in the timetable's clock, or null.
export function shipEta(tt, t, from, to, lead = 3) {
  let best = null; const n = tt.phases.length;
  for (let k = 0; k < tt.N; k++) {
    const u0 = (((t + k * tt.headway) % tt.C) + tt.C) % tt.C, base = t - u0;
    for (let lap = 0; lap < 3; lap++) for (let i = 0; i < n; i++) {
      const p = tt.phases[i]; if (p.kind !== 'dwell' || p.at !== from) continue;
      const dep = base + lap * tt.C + p.t0 + p.T; if (dep < t + lead) continue;
      for (let j = 1; j <= n; j++) { const q = tt.phases[(i + j) % n]; if (q.kind === 'dwell' && q.at === to) { const arrive = base + lap * tt.C + (i + j >= n ? tt.C : 0) + q.t0; if (!best || arrive < best.arrive) best = { k, depart: dep, arrive }; break; } }
      break;
    }
  }
  return best;
}
export const shipFee = (d, count) => 1 + Math.ceil(d / 100) + Math.ceil(count / 16);   // WORLDS §5: by distance (and a little by load)

// ---- timetables -------------------------------------------------------------------------------------------------------
export const TRAIN = { vmax: 30, acc: 1.2, dwell: 40, headway: 180, maxHeadway: 360, carLen: 9, gap: 1.2 };
export const ticketPrice = d => 2 + Math.ceil(d / 100);   // WORLDS §5 (A-19)
// a run of length d from rest to rest: accelerate, cruise at vmax, brake. { T, at(t) -> [s, v] }
export function runProfile(d, vmax = TRAIN.vmax, acc = TRAIN.acc) {
  const ta = vmax / acc, da = 0.5 * acc * ta * ta;
  if (2 * da >= d) { const t1 = Math.sqrt(d / acc); return { T: 2 * t1, at: t => (t <= t1 ? [0.5 * acc * t * t, acc * t] : [d - 0.5 * acc * (2 * t1 - t) ** 2, acc * (2 * t1 - t)]) }; }
  const tc = (d - 2 * da) / vmax, T = 2 * ta + tc;
  return { T, at: t => (t <= ta ? [0.5 * acc * t * t, acc * t] : t <= ta + tc ? [da + vmax * (t - ta), vmax] : [d - 0.5 * acc * (T - t) ** 2, acc * (T - t)]) };
}
// where a shuttle's consist stands at each stop: the s of its head bogey. The consist keeps one orientation on the line
// (cars trail toward lower s: carPoses with dir +1) and reverses out of a terminus (push-pull), so it never turns round on
// the 12 m of track past a terminal platform. It stands with its whole length beside the platform (±plat m round the
// station's s), centred on it where the line allows and never closer than `end` m to a track end (the buffer stop).
// Returns null for a station whose platform cannot hold the consist.
export const consistSpan = cars => cars.reduce((a, c, i) => a + c.len + (i ? c.gap ?? TRAIN.gap : 0), 0);
export const CAR_OVERHANG = 0.5;   // body past the outer bogeys (the engine's buffer beam 0.35 m, the coach's 0.25 m) + margin
export function consistStops(stationS, len, cars, plat = 13.5, end = 1) {
  const L = consistSpan(cars), o = CAR_OVERHANG;
  return stationS.map(s => {
    const lo = Math.max(end + o + L, s - plat + o + L), hi = Math.min(len - end - o, s + plat - o);
    return lo > hi + 1e-9 ? null : Math.max(lo, Math.min(hi, s + L / 2));
  });
}
// a shuttle over stations at s[0] < s[1] < ... (the line's path): legs out and back, dwell at every stop. Returns the cycle
// and the phases; trains on it are spread evenly over the cycle, headway in [3, 6) minutes
export function timetable(stops, o = {}) {
  const dwell = o.dwell ?? TRAIN.dwell, vmax = o.vmax ?? TRAIN.vmax, acc = o.acc ?? TRAIN.acc, ph = [];
  const order = [...stops.keys(), ...[...stops.keys()].reverse().slice(1, -1)];   // 0,1,..,n,n-1,..,1 then back to 0
  let t = 0;
  for (let k = 0; k < order.length; k++) {
    const i = order[k], j = order[(k + 1) % order.length];
    ph.push({ kind: 'dwell', at: i, t0: t, T: dwell }); t += dwell;
    const run = runProfile(Math.abs(stops[j] - stops[i]), vmax, acc); ph.push({ kind: 'run', from: i, to: j, t0: t, T: run.T, run }); t += run.T;
  }
  let C = t; const minC = o.headway ?? TRAIN.headway;
  if (C < minC) { ph.unshift({ kind: 'layover', at: 0, t0: 0, T: minC - C }); let tt = 0; for (const p of ph) { p.t0 = tt; tt += p.T; } C = minC; }   // a short line lays over at its first stop before the 40 s stop (riders get off, nobody boards yet)
  const N = Math.max(1, Math.floor(C / minC));
  return { stops: stops.slice(), phases: ph, C, N, headway: C / N, dwell, ori: 1 };   // ori: the consist's fixed orientation (push-pull)
}
// where train k of a timetable is at time t (seconds): { s, v, dir (+1 toward higher s), stop (station index or -1), next, leave }
export function trainAt(tt, k, t) {
  let u = (t + k * tt.headway) % tt.C; if (u < 0) u += tt.C;
  for (let i = 0; i < tt.phases.length; i++) {
    const p = tt.phases[i]; if (u >= p.t0 + p.T && i < tt.phases.length - 1) continue;
    const x = Math.min(p.T, u - p.t0);
    // a layover stands at the platform with the doors shut to boarding; a dwell is the 40 s stop
    if (p.kind === 'layover' || p.kind === 'dwell') { let j = i + 1; while (tt.phases[j % tt.phases.length].kind !== 'run') j++; const nx = tt.phases[j % tt.phases.length]; if (p.kind === 'layover') return { s: tt.stops[p.at], v: 0, dir: nx.to > nx.from ? 1 : -1, stop: p.at, next: nx.to, leave: 0, from: p.at, parked: true }; return { s: tt.stops[p.at], v: 0, dir: nx.to > nx.from ? 1 : -1, stop: p.at, next: nx.to, leave: p.T - x, from: p.at }; }
    const [d, v] = p.run.at(x), sg = tt.stops[p.to] > tt.stops[p.from] ? 1 : -1;
    return { s: tt.stops[p.from] + sg * d, v: v * sg, dir: sg, stop: -1, next: p.to, leave: 0, from: p.from };
  }
  return { s: tt.stops[0], v: 0, dir: 1, stop: 0, next: 1, leave: 0, from: 0 };
}
// the pose of the cars of a train whose head is at s on path P going dir: [{ s0, s1, x, y, z, yaw, pitch }] per car (front
// and rear bogey at s0 and s1 = s0 - len). Cars trail behind the head.
export function carPoses(P, s, dir, cars, out = []) {
  let at = s; const a = [0, 0, 0], b = [0, 0, 0];
  for (let i = 0; i < cars.length; i++) {
    const L = cars[i].len, s0 = at, s1 = at - dir * L; P.at(s0, a); P.at(s1, b);
    const o = out[i] || (out[i] = {});
    o.s0 = s0; o.s1 = s1; o.x = (a[0] + b[0]) / 2; o.y = (a[1] + b[1]) / 2; o.z = (a[2] + b[2]) / 2;
    o.yaw = Math.atan2(a[2] - b[2], a[0] - b[0]); o.pitch = Math.atan2(a[1] - b[1], Math.hypot(a[0] - b[0], a[2] - b[2]));
    at = s1 - dir * (cars[i + 1] ? cars[i + 1].gap ?? TRAIN.gap : TRAIN.gap);
  }
  out.length = cars.length; return out;
}
