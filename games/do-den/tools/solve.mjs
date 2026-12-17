// Đo độ khó một màn: bộ giải DFS (giải được không) + chơi thử ngẫu nhiên theo hai kiểu người chơi.
// node games/do-den/tools/solve.mjs [số màn…]   → in bảng; module: import { analyze } from './solve.mjs'
import * as S from '../js/sim.js';

function rng(seed) {
  let r = seed >>> 0 || 1;
  return () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const key = s => s.cells.map(o => !o ? '.' : o.kind === 'p' ? (o.hidden ? o.color.toUpperCase() : o.color) + (o.ice || '') + (o.sleep ? 'z' : '') : o.kind[0] + (o.queue ? o.queue.length : ''))
  .join('') + '|' + s.bench.map(o => o.color).sort().join('') + '|' + s.bi + ':' + (S.boat(s) ? S.boat(s).seats : 0);

// DFS có ghi nhớ. Trả về { win: bool | null (hết ngân sách), nodes }.
export function solve(level, budget = 200000) {
  const seen = new Set();
  let nodes = 0;
  const rec = s => {
    if (s.phase === 'won') return true;
    if (s.phase === 'lost') return false;
    if (++nodes > budget) throw 0;
    const k = key(s);
    if (seen.has(k)) return false;
    seen.add(k);
    const b = S.boat(s);
    const ordered = S.tappable(s).sort((a, c) => (c.color === b.color) - (a.color === b.color));
    for (const o of ordered) {
      const n = S.clone(s);
      S.step(n, { type: 'tap', x: o.x, y: o.y });
      if (rec(n)) return true;
    }
    return false;
  };
  try { return { win: rec(S.load(level)), nodes }; } catch (e) { if (e === 0) return { win: null, nodes }; throw e; }
}

// Kiểu người chơi: 'casual' ưu tiên khách lên thẳng đò, còn lại bấm bừa; 'smart' nhìn thêm 2 đò kế tiếp.
export function playout(level, policy, seed) {
  const s = S.load(level);
  const r = rng(seed);
  for (let guard = 0; s.phase === 'play' && guard < 2000; guard++) {
    const moves = S.tappable(s);
    if (!moves.length) { s.phase = 'stuck'; break; }
    const b = S.boat(s);
    let pick = moves.filter(o => o.color === b.color && !o.rope);
    if (!pick.length && policy === 'smart') {
      const soon = s.boats.slice(s.bi + 1, s.bi + 3).map(x => x.color);
      pick = moves.filter(o => soon.includes(o.color));
    }
    if (!pick.length || (policy === 'casual' && r() < 0.15)) pick = moves;
    const o = pick[Math.floor(r() * pick.length)];
    S.step(s, { type: 'tap', x: o.x, y: o.y });
  }
  return { won: s.phase === 'won', moves: s.moves, benchPeak: s.benchCap };
}

export function analyze(level, runs = 200) {
  const errs = S.validate(level);
  if (errs.length) return { id: level.id, errs };
  const sol = solve(level);
  let casual = 0, smart = 0;
  for (let i = 1; i <= runs; i++) {
    if (playout(level, 'casual', i * 7919).won) casual++;
    if (playout(level, 'smart', i * 104729).won) smart++;
  }
  return { id: level.id, solvable: sol.win, nodes: sol.nodes, casual: casual / runs, smart: smart / runs };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const { LEVELS } = await import('../js/levels.js');
  const want = process.argv.slice(2).map(Number);
  const list = want.length ? want.map(n => LEVELS[n - 1]) : LEVELS;
  for (const L of list) {
    const a = analyze(L);
    console.log(a.errs ? `${L.id}\tLỖI ${a.errs.join('; ')}` :
      `${L.id}\t${a.solvable === null ? '?' : a.solvable ? 'giải được' : 'KHÔNG GIẢI ĐƯỢC'}\tcasual ${(a.casual * 100).toFixed(0)}%\tsmart ${(a.smart * 100).toFixed(0)}%\tnút ${a.nodes}\t${L.tag || ''}`);
  }
}
