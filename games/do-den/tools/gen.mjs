// Sinh màn Đò Đèn có lời giải chắc chắn, rồi xáo màu tới khi độ khó (tỉ lệ thắng của kiểu chơi "casual") rơi vào khoảng đích.
// Cách dựng: đặt khung (tường, nhà ga, rào), cho mọi khách cùng một màu giả 'x' và đi một lượt rút ngẫu nhiên;
// thứ tự khách rời bến chia thành từng nhóm 3 = một chuyến đò, mỗi chuyến nhận một màu. Lượt rút đó là lời giải hoàn hảo.
// node games/do-den/tools/gen.mjs  → ghi games/do-den/js/levels.js
import * as S from '../js/sim.js';
import { analyze, solve } from './solve.mjs';
import { writeFileSync } from 'node:fs';
import { HAND, PLAN } from './plan.mjs';

function rng(seed) {
  let r = seed >>> 0 || 1;
  const f = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
  f.int = n => Math.floor(f() * n);
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}

// Khung: lưới w×h với tường đối xứng trái phải (nhìn gọn mắt), số khách chia hết cho 3.
function frame(p, R) {
  const { w, h } = p;
  const g = Array.from({ length: h }, () => Array(w).fill('x'));
  const holes = p.walls || 0;
  for (let k = 0; k < holes; k++) {
    const x = R.int(Math.ceil(w / 2)), y = 1 + R.int(h - 1);
    g[y][x] = '#'; g[y][w - 1 - x] = '#';
  }
  if (p.shape === 'diamond') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.abs(x - (w - 1) / 2), cy = Math.abs(y - (h - 1) / 2);
    if (cx / (w / 2) + cy / (h / 2) > 1.15) g[y][x] = '.';
  }
  if (p.shape === 'arch') for (let y = Math.floor(h / 2); y < h; y++) for (let x = Math.floor(w / 3); x < w - Math.floor(w / 3); x++) g[y][x] = y === h - 1 ? 'x' : '.';
  if (p.shape === 'lanes') for (let y = 1; y < h; y += 1) for (let x = 1; x < w; x += 3) if (y < h - 1) g[y][x] = '#';
  if (p.shape === 'heart') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = (x - (w - 1) / 2) / (w / 2) * 1.25, ny = 1.1 - y / (h - 1) * 2.2;
    if ((nx * nx + ny * ny - 1) ** 3 - nx * nx * ny ** 3 > 0) g[y][x] = '.';
  }
  const tunnels = [];
  for (let k = 0; k < (p.tunnels || 0); k++) {
    for (let tries = 0; tries < 40; tries++) {
      const x = R.int(w), y = 2 + R.int(Math.max(1, h - 2));
      if (y >= h || g[y][x] !== 'x' || y - 1 < 0 || g[y - 1][x] !== 'x') continue;
      g[y][x] = '^'; tunnels.push({ x, y, n: p.tunnelLen || 3 }); break;
    }
  }
  const gates = [];
  for (let k = 0; k < (p.gates || 0); k++) {
    for (let tries = 0; tries < 40; tries++) {
      const x = R.int(w), y = 1 + R.int(h - 2);
      if (g[y][x] !== 'x') continue;
      g[y][x] = '+'; gates.push({ x, y }); break;
    }
  }
  // Số khách (kể cả khách trong nhà ga) phải chia hết cho 3: bỏ bớt khách ở hàng cuối.
  const count = () => g.flat().filter(c => c === 'x').length + tunnels.reduce((a, t) => a + t.n, 0);
  for (let y = h - 1; count() % 3 && y >= 0; y--) for (let x = 0; x < w && count() % 3; x++) if (g[y][x] === 'x') g[y][x] = '.';
  return { g, tunnels, gates };
}

function toLevel(id, p, fr, mods = {}) {
  const m = { ...mods };
  for (const t of fr.tunnels) m[t.x + ',' + t.y] = { ...(m[t.x + ',' + t.y] || {}), tunnel: { dir: 'u', queue: 'x'.repeat(t.n) } };
  fr.gates.forEach((q, i) => { m[q.x + ',' + q.y] = { gate: { color: 'x', need: (p.gateNeed || 2) + i * 2 } }; });
  return { id, benches: p.benches || 5, boats: '', grid: fr.g.map(r => r.join('')), mods: m };
}

// Một lượt rút ngẫu nhiên với màu giả: ghi thứ tự khách rời bến và mốc rào mở.
function perfectRun(level, R) {
  const L = JSON.parse(JSON.stringify(level));
  const s0 = S.load({ ...L, boats: 'x' });
  const total = S.census(s0).x || 0;
  L.boats = 'x'.repeat(total / 3);
  const s = S.load(L);
  const order = [];
  const gateAt = {};
  while (s.phase === 'play') {
    const moves = S.tappable(s);
    if (!moves.length) return null;
    // Ưu tiên khách ở hàng trên, nhưng có ngẫu nhiên: lời giải trông như người chơi thật đi từ ngoài vào.
    moves.sort((a, b) => a.y - b.y);
    const o = moves[Math.min(moves.length - 1, R.int(Math.min(moves.length, 4)))];
    const ev = S.step(s, { type: 'tap', x: o.x, y: o.y });
    for (const e of ev) {
      if (e.t === 'exit') order.push(e.id);
      if (e.t === 'gate') gateAt[e.x + ',' + e.y] = s.departures;
    }
  }
  return { order, gateAt, final: s };
}

function colorize(level, run, colors, R) {
  const n = run.order.length / 3;
  const boats = [];
  for (let i = 0; i < n; i++) {
    let c;
    do c = R.pick(colors); while (boats.length >= 2 && c === boats[boats.length - 1] && c === boats[boats.length - 2]);
    boats.push(c);
  }
  // Rào: cần màu của chuyến đã rời bến ngay trước lúc rào mở trong lời giải.
  const colorOf = new Map(run.order.map((id, i) => [id, boats[Math.floor(i / 3)]]));
  return { boats, colorOf };
}

// Ghi màu vào lưới: khách trên lưới theo id (id gán theo thứ tự đọc hàng), khách nhà ga theo thứ tự nhả.
function realize(level, run, col, deco) {
  const L = JSON.parse(JSON.stringify(level));
  const s = S.load({ ...L, boats: 'x' });
  const grid = L.grid.map(r => r.split(''));
  const idAt = new Map();
  for (const o of s.cells) if (o && o.kind === 'p') idAt.set(o.id, o);
  for (const [id, o] of idAt) {
    const c = col.colorOf.get(id);
    grid[o.y][o.x] = deco.hidden.has(id) ? c.toUpperCase() : c;
  }
  // Nhà ga: id khách nhả ra cấp tuần tự sau mọi ô lưới (sim cấp s.nid++), theo thứ tự nhả của lượt rút.
  const spawned = run.order.filter(id => !idAt.has(id)).sort((a, b) => a - b);
  const tunnels = s.cells.filter(o => o && o.kind === 'tunnel');
  const queues = new Map(tunnels.map(t => [t.id, []]));
  // Nhà ga nhả theo thứ tự id tăng dần; ánh xạ id → nhà ga bằng cách chạy lại lượt rút.
  const R2 = run.spawnFrom;
  for (const id of spawned) queues.get(R2.get(id)).push(col.colorOf.get(id));
  for (const t of tunnels) L.mods[t.x + ',' + t.y].tunnel.queue = queues.get(t.id).join('');
  for (const [k, need] of Object.entries(run.gateAt)) {
    const di = need - 1;
    const c = col.boats[di];
    const sameBefore = col.boats.slice(0, di + 1).filter(x => x === c).length;
    L.mods[k] = { gate: { color: c, need: sameBefore } };
  }
  for (const [id, o] of idAt) {
    const k = o.x + ',' + o.y;
    const m = {};
    if (deco.ice.has(id)) m.ice = deco.ice.get(id);
    if (deco.sleep.has(id)) m.sleep = true;
    if (deco.star.has(id)) m.star = true;
    if (deco.rope.has(id)) { const b = idAt.get(deco.rope.get(id)); m.rope = [b.x, b.y]; }
    if (Object.keys(m).length) L.mods[k] = { ...(L.mods[k] || {}), ...m };
  }
  L.grid = grid.map(r => r.join(''));
  L.boats = col.boats.join('');
  return L;
}

function decorate(level, run, p, R) {
  const s = S.load({ ...level, boats: 'x' });
  const ids = new Map();
  for (const o of s.cells) if (o && o.kind === 'p') ids.set(o.id, o);
  const idx = new Map(run.order.map((id, i) => [id, i]));
  const grid = [...ids.values()];
  const deco = { hidden: new Set(), ice: new Map(), sleep: new Set(), star: new Set(), rope: new Map() };
  const take = (n, filt) => {
    const c = grid.filter(filt).sort(() => R() - 0.5).slice(0, n);
    return c;
  };
  for (const o of take(p.hidden || 0, o => o.y >= 2)) deco.hidden.add(o.id);
  // Băng tan sau n chuyến; trong lời giải khách này rời bến ở chuyến thứ floor(i/3), nên n ≤ số chuyến đã chạy trước đó.
  for (const o of take(p.ice || 0, o => idx.get(o.id) >= 6 && !deco.hidden.has(o.id))) deco.ice.set(o.id, Math.max(1, Math.min(4, Math.floor(idx.get(o.id) / 3) - R.int(2))));
  for (const o of take(p.sleep || 0, o => o.y >= 1 && !deco.hidden.has(o.id) && !deco.ice.has(o.id))) deco.sleep.add(o.id);
  for (const o of take(p.star || 0, o => true)) deco.star.add(o.id);
  // Dây buộc: hai khách đứng cạnh nhau rời bến liền nhau trong lời giải.
  let ropes = p.ropes || 0;
  for (let i = 0; i + 1 < run.order.length && ropes > 0; i++) {
    const a = ids.get(run.order[i]), b = ids.get(run.order[i + 1]);
    if (!a || !b || deco.rope.has(a.id) || deco.rope.has(b.id) || deco.ice.has(a.id) || deco.ice.has(b.id) || deco.sleep.has(a.id) || deco.sleep.has(b.id) || deco.hidden.has(a.id) || deco.hidden.has(b.id)) continue;
    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1 || R() < 0.5) continue;
    deco.rope.set(a.id, b.id); deco.rope.set(b.id, a.id); ropes--;
  }
  return deco;
}

// Ghi lại khách nào do nhà ga nào nhả (để đổ màu vào hàng đợi đúng nhà).
function trackSpawns(level, run) {
  const L = JSON.parse(JSON.stringify(level));
  const total = run.order.length;
  L.boats = 'x'.repeat(total / 3);
  const s = S.load(L);
  const from = new Map();
  let i = 0;
  const ev0 = [];
  while (s.phase === 'play' && i < run.order.length) {
    const id = run.order[i];
    const o = s.cells.find(c => c && c.id === id);
    const ev = S.step(s, { type: 'tap', x: o.x, y: o.y });
    for (const e of ev) { if (e.t === 'spawn') from.set(e.id, e.from); }
    i += ev.filter(e => e.t === 'exit').length;
    ev0.push(...ev);
  }
  return from;
}

// Xáo màu: đổi màu hai khách bất kỳ (giữ nguyên số lượng mỗi màu). Càng nhiều lần đổi, lời giải hoàn hảo càng xa.
function swapColors(L, k, R) {
  const L2 = JSON.parse(JSON.stringify(L));
  const g = L2.grid.map(r => r.split(''));
  const cells = [];
  g.forEach((r, y) => r.forEach((c, x) => { if (/[a-z]/i.test(c) && !(L2.mods[x + ',' + y] && L2.mods[x + ',' + y].rope)) cells.push([x, y]); }));
  for (let i = 0; i < k; i++) {
    const [ax, ay] = R.pick(cells), [bx, by] = R.pick(cells);
    const a = g[ay][ax], b = g[by][bx];
    const up = c => c === c.toUpperCase();
    g[ay][ax] = up(a) ? b.toUpperCase() : b.toLowerCase();
    g[by][bx] = up(b) ? a.toUpperCase() : a.toLowerCase();
  }
  L2.grid = g.map(r => r.join(''));
  return L2;
}

export function generate(id, p, seed) {
  const R = rng(seed);
  let best = null;
  for (let attempt = 0, layouts = 0; attempt < 80 && layouts < 10; attempt++) {
    const fr = frame(p, R);
    const base = toLevel(id, p, fr);
    const run = perfectRun(base, R);
    if (!run || run.order.length < 6) continue;
    run.spawnFrom = trackSpawns(base, run);
    const col = colorize(base, run, S.COLORS.slice(0, p.colors), R);
    const deco = decorate(base, run, p, R);
    const perfect = realize(base, run, col, deco);
    if (S.validate(perfect).length) continue;
    layouts++;
    // Tìm số lần đổi màu cho độ khó (tỉ lệ thắng kiểu chơi casual) rơi vào [lo, hi]; giữ bản gần đích nhất qua mọi bố cục.
    for (let k = 0; k <= (p.maxSwaps ?? 24); k++) {
      const cand = swapColors(perfect, k, rng(seed * 31 + k * 7 + attempt));
      if (solve(cand, 60000).win !== true) continue;
      const a = analyze(cand, 120);
      const score = Math.abs(a.casual - (p.lo + p.hi) / 2);
      if (!best || score < best.score) best = { L: cand, a, score, k };
      if (a.casual < p.lo) break;
    }
    if (best && best.a.casual >= p.lo && best.a.casual <= p.hi) break;
  }
  if (!best) throw new Error(`level ${id}: no layout fits ${JSON.stringify(p)}`);
  best.L.tag = p.tag || '';
  if (p.intro) best.L.intro = p.intro;
  best.L.stats = { casual: +best.a.casual.toFixed(2), smart: +best.a.smart.toFixed(2), swaps: best.k };
  return best.L;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const out = [];
  for (const L of HAND) {
    const a = analyze(L, 120);
    if (a.errs || a.solvable !== true) throw new Error(`hand level ${L.id}: ${JSON.stringify(a)}`);
    L.stats = { casual: +a.casual.toFixed(2), smart: +a.smart.toFixed(2), swaps: 0 };
    out.push(L);
  }
  for (const [i, p] of PLAN.entries()) {
    const id = HAND.length + i + 1;
    const L = generate(id, p, 1000 + id * 17);
    out.push(L);
    console.log(`${id}\t${p.w}x${p.h}\t${p.colors} màu\tcasual ${(L.stats.casual * 100).toFixed(0)}% (đích ${Math.round(p.lo * 100)}-${Math.round(p.hi * 100)})\tđổi ${L.stats.swaps}\t${L.tag}`);
  }
  const body = `// Sinh bởi tools/gen.mjs — đừng sửa tay; sửa tools/plan.mjs rồi chạy lại.\nexport const LEVELS = ${JSON.stringify(out)};\n`;
  writeFileSync(new URL('../js/levels.js', import.meta.url), body.replace(/\},\{"id"/g, '},\n{"id"'));
  console.log(`ghi ${out.length} màn`);
}
