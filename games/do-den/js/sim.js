// Luật một màn Đò Đèn, thuần dữ liệu: chạy được trong trình duyệt lẫn node (bộ giải, bộ sinh màn, test).
// Mọi thay đổi trạng thái đi qua step() và trả về danh sách sự kiện; renderer và âm thanh chỉ đọc sự kiện.

export const COLORS = ['r', 'o', 'y', 'g', 'c', 'b', 'p', 'k'];
export const BOAT_CAP = 3;
export const METER_MAX = 9;

// Bảng sự kiện: mỗi loại sự kiện sim phát ra. test/do-den-sim.mjs đòi mỗi loại có tiếng và hiệu ứng.
export const EVENT_TYPES = [
  'exit', 'board', 'bench', 'depart', 'arrive', 'reveal', 'thaw', 'wake', 'spawn', 'gate',
  'combo', 'charge', 'blocked', 'lift', 'shuffle', 'addBench', 'win', 'lose',
];

const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

// Level: { id, benches, boats: "rrgb…", grid: ["..rg.", …], mods: { "x,y": {ice, sleep, star, hidden, rope, tunnel, gate} } }
// Ký tự ô: '.' trống, '#' tường, chữ màu thường = khách, chữ HOA = khách ẩn màu đó, '^' = nhà ga (mods.tunnel), '+' = rào (mods.gate).
export function load(level) {
  const h = level.grid.length, w = level.grid[0].length;
  const cells = new Array(w * h).fill(null);
  let nid = 1;
  const mods = level.mods || {};
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = level.grid[y][x];
      const m = mods[x + ',' + y] || {};
      let o = null;
      if (ch === '#') o = { kind: 'wall' };
      else if (ch === '^') o = { kind: 'tunnel', dir: m.tunnel.dir, queue: m.tunnel.queue.split('') };
      else if (ch === '+') o = { kind: 'gate', color: m.gate.color, need: m.gate.need || 1 };
      else if (ch !== '.') {
        const lower = ch.toLowerCase();
        if (!/^[a-z]$/.test(lower)) throw new Error(`level ${level.id}: unknown cell '${ch}' at ${x},${y}`);
        o = { kind: 'p', color: lower, hidden: ch !== lower || !!m.hidden, ice: m.ice || 0, sleep: !!m.sleep, star: !!m.star };
      }
      if (o) { o.id = nid++; o.x = x; o.y = y; cells[y * w + x] = o; }
    }
  }
  const s = {
    w, h, cells, nid,
    boats: level.boats.split('').map(color => ({ color, seats: 0 })),
    bi: 0,
    bench: [],
    benchCap: level.benches || 5,
    phase: 'play',
    combo: 0,
    cascade: 0,
    meter: 0,
    charges: 0,
    departed: {},
    departures: 0,
    moves: 0,
    stars: 0,
  };
  for (const [key, m] of Object.entries(mods)) {
    if (!m.rope) continue;
    const [x, y] = key.split(',').map(Number);
    const a = at(s, x, y), b = at(s, m.rope[0], m.rope[1]);
    if (a && b) { a.rope = b.id; b.rope = a.id; }
  }
  const ev = [];
  settle(s, ev);
  return s;
}

export const clone = s => JSON.parse(JSON.stringify(s));
export const at = (s, x, y) => (x < 0 || y < 0 || x >= s.w || y >= s.h) ? undefined : s.cells[y * s.w + x];
const byId = (s, id) => s.cells.find(o => o && o.id === id);
export const boat = s => s.boats[s.bi];

// Đường ra bến: BFS qua ô trống tới hàng 0. Trả về danh sách ô [ [x,y]… ] tính cả ô xuất phát, hoặc null.
export function pathOut(s, o) {
  if (o.y === 0) return [[o.x, o.y]];
  const prev = new Map();
  const start = o.y * s.w + o.x;
  const q = [start];
  prev.set(start, -1);
  while (q.length) {
    const i = q.shift();
    const x = i % s.w, y = (i / s.w) | 0;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= s.w || ny >= s.h) continue;
      const j = ny * s.w + nx;
      if (prev.has(j) || s.cells[j]) continue;
      prev.set(j, i);
      if (ny === 0) {
        const path = [];
        for (let k = j; k !== -1; k = prev.get(k)) path.push([k % s.w, (k / s.w) | 0]);
        return path.reverse();
      }
      q.push(j);
    }
  }
  return null;
}

function canGo(s, o) {
  return o && o.kind === 'p' && !o.ice && !o.sleep && !o.hidden && pathOut(s, o);
}

// Khách bấm được: mọi khách có đường ra, và nếu buộc dây thì bạn đi cùng cũng ra được.
export function tappable(s) {
  if (s.phase !== 'play') return [];
  const out = [];
  for (const o of s.cells) {
    if (!o || o.kind !== 'p' || !canGo(s, o)) continue;
    if (o.rope) { const b = byId(s, o.rope); if (b && !canGo(s, b)) continue; }
    out.push(o);
  }
  return out;
}

// Một hành động người chơi. act: {type:'tap',x,y} | {type:'magnet'} | {type:'lift',x,y} | {type:'shuffle',seed} | {type:'addBench'}
export function step(s, act) {
  const ev = [];
  if (s.phase !== 'play') return ev;
  if (act.type === 'tap') tap(s, act.x, act.y, ev);
  else if (act.type === 'lift') lift(s, act.x, act.y, ev);
  else if (act.type === 'magnet') magnet(s, ev);
  else if (act.type === 'shuffle') shuffle(s, act.seed || 1, ev);
  else if (act.type === 'addBench') { s.benchCap++; ev.push({ t: 'addBench', cap: s.benchCap }); }
  else throw new Error(`unknown action ${act.type}`);
  return ev;
}

function tap(s, x, y, ev) {
  const o = at(s, x, y);
  if (!o || o.kind !== 'p') return;
  const why = o.hidden ? 'hidden' : o.ice ? 'ice' : o.sleep ? 'sleep' : null;
  const path = !why && pathOut(s, o);
  const mate = o.rope ? byId(s, o.rope) : null;
  const matePath = mate && canGo(s, mate);
  if (why || !path || (mate && !matePath)) {
    ev.push({ t: 'blocked', id: o.id, x, y, why: why || (path ? 'rope' : 'path') });
    return;
  }
  s.moves++;
  const group = mate ? [[o, path], [mate, matePath]] : [[o, path]];
  for (const [p] of group) s.cells[p.y * s.w + p.x] = null;
  for (const [p, pth] of group) {
    ev.push({ t: 'exit', id: p.id, color: p.color, path: pth, star: p.star });
    place(s, p, ev, true);
  }
  settle(s, ev);
}

function lift(s, x, y, ev) {
  const o = at(s, x, y);
  if (!o || o.kind !== 'p' || o.ice) { ev.push({ t: 'blocked', id: o && o.id, x, y, why: 'lift' }); return; }
  s.cells[o.y * s.w + o.x] = null;
  o.hidden = false; o.sleep = false;
  if (o.rope) { const b = byId(s, o.rope); if (b) b.rope = 0; o.rope = 0; }
  ev.push({ t: 'lift', id: o.id, color: o.color, x: o.x, y: o.y });
  place(s, o, ev, true);
  settle(s, ev);
}

// Đom đóm: gọi khách cùng màu đò đang đậu, từ ghế chờ trước rồi tới bất cứ đâu trên bến, cho tới khi đò đầy.
function magnet(s, ev) {
  const b = boat(s);
  if (!b) return;
  let need = BOAT_CAP - b.seats;
  const picks = s.bench.filter(o => o.color === b.color).slice(0, need);
  for (const o of picks) { s.bench.splice(s.bench.indexOf(o), 1); }
  need -= picks.length;
  const onGrid = s.cells.filter(o => o && o.kind === 'p' && o.color === b.color).sort((a, c) => a.y - c.y).slice(0, need);
  for (const o of onGrid) { s.cells[o.y * s.w + o.x] = null; o.hidden = false; o.ice = 0; o.sleep = false; if (o.rope) { const m = byId(s, o.rope); if (m) m.rope = 0; o.rope = 0; } }
  for (const o of [...picks, ...onGrid]) {
    ev.push({ t: 'lift', id: o.id, color: o.color, x: o.x, y: o.y, magnet: true });
    board(s, o, ev, false);
  }
  settle(s, ev);
}

function shuffle(s, seed, ev) {
  const ps = s.cells.filter(o => o && o.kind === 'p' && !o.hidden);
  const cols = ps.map(o => o.color);
  let r = seed >>> 0 || 1;
  for (let i = cols.length - 1; i > 0; i--) {
    r = (r * 1664525 + 1013904223) >>> 0;
    const j = r % (i + 1);
    [cols[i], cols[j]] = [cols[j], cols[i]];
  }
  ps.forEach((o, i) => { o.color = cols[i]; });
  ev.push({ t: 'shuffle', ids: ps.map(o => [o.id, o.color]) });
}

function place(s, o, ev, byTap) {
  const b = boat(s);
  if (b && b.color === o.color && b.seats < BOAT_CAP) { board(s, o, ev, byTap); return; }
  s.combo = 0;
  s.bench.push(o);
  ev.push({ t: 'bench', id: o.id, color: o.color, slot: s.bench.length - 1 });
}

function board(s, o, ev, byTap) {
  const b = boat(s);
  b.seats++;
  if (o.star) s.stars++;
  ev.push({ t: 'board', id: o.id, color: o.color, seat: b.seats - 1, boat: s.bi, fromBench: !byTap });
  if (byTap) {
    s.combo++;
    ev.push({ t: 'combo', n: s.combo });
    s.meter++;
    if (s.meter >= METER_MAX) { s.meter = 0; s.charges++; ev.push({ t: 'charge', charges: s.charges }); }
  }
  if (b.seats === BOAT_CAP) depart(s, ev);
}

function depart(s, ev) {
  const b = boat(s);
  s.departed[b.color] = (s.departed[b.color] || 0) + 1;
  s.departures++;
  s.cascade++;
  ev.push({ t: 'depart', boat: s.bi, color: b.color, cascade: s.cascade });
  s.bi++;
  for (const o of s.cells) {
    if (o && o.kind === 'p' && o.ice) { o.ice--; ev.push({ t: 'thaw', id: o.id, left: o.ice }); }
  }
  const nb = boat(s);
  if (!nb) return;
  ev.push({ t: 'arrive', boat: s.bi, color: nb.color });
  for (let i = 0; i < s.bench.length && nb.seats < BOAT_CAP;) {
    const o = s.bench[i];
    if (o.color !== nb.color) { i++; continue; }
    s.bench.splice(i, 1);
    board(s, o, ev, false);
    if (s.bi !== s.boats.indexOf(nb)) return;
  }
}

// Sau mỗi hành động: mở rào, nhà ga nhả khách, khách ẩn hiện màu, khách ngủ thức dậy; lặp tới khi đứng yên.
function settle(s, ev) {
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < s.cells.length; i++) {
      const o = s.cells[i];
      if (!o) continue;
      if (o.kind === 'gate' && (s.departed[o.color] || 0) >= o.need) {
        s.cells[i] = null; changed = true;
        ev.push({ t: 'gate', id: o.id, x: o.x, y: o.y, color: o.color });
      } else if (o.kind === 'tunnel' && o.queue.length) {
        const [dx, dy] = DIRS[o.dir];
        const nx = o.x + dx, ny = o.y + dy;
        if (at(s, nx, ny) === null) {
          const color = o.queue.shift();
          const p = { kind: 'p', color, hidden: false, ice: 0, sleep: false, star: false, id: s.nid++, x: nx, y: ny };
          s.cells[ny * s.w + nx] = p; changed = true;
          ev.push({ t: 'spawn', id: p.id, from: o.id, color, x: nx, y: ny, left: o.queue.length });
        }
      } else if (o.kind === 'p' && o.hidden && pathOut(s, o)) {
        o.hidden = false; changed = true;
        ev.push({ t: 'reveal', id: o.id, color: o.color });
      } else if (o.kind === 'p' && o.sleep) {
        const awake = [[0, -1], [-1, 0], [1, 0], [0, 1]].some(([dx, dy]) => at(s, o.x + dx, o.y + dy) === null);
        if (awake) { o.sleep = false; changed = true; ev.push({ t: 'wake', id: o.id }); }
      }
    }
  }
  s.cascade = 0;
  if (s.bi >= s.boats.length) { s.phase = 'won'; ev.push({ t: 'win', moves: s.moves, stars: s.stars }); return; }
  if (s.bench.length >= s.benchCap) { s.phase = 'lost'; ev.push({ t: 'lose', reason: 'bench' }); }
}

// Đếm khách theo màu (trên bến + trong nhà ga + ghế chờ) để kiểm số đò khớp số khách.
export function census(s) {
  const n = {};
  const add = c => { n[c] = (n[c] || 0) + 1; };
  for (const o of s.cells) {
    if (!o) continue;
    if (o.kind === 'p') add(o.color);
    else if (o.kind === 'tunnel') o.queue.forEach(add);
  }
  s.bench.forEach(o => add(o.color));
  return n;
}

export function validate(level) {
  const s = load(level);
  const n = census(s);
  const need = {};
  for (const c of level.boats) need[c] = (need[c] || 0) + BOAT_CAP;
  const errs = [];
  for (const c of new Set([...Object.keys(n), ...Object.keys(need)])) {
    if ((n[c] || 0) !== (need[c] || 0)) errs.push(`${c}: ${n[c] || 0} khách, ${need[c] || 0} chỗ trên đò`);
  }
  return errs;
}
