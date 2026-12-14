// Where to change, on a route graph of every NPC line (rail and air): the hint the Trưởng Ga / Trưởng Bến gives and the
// arrival toast prints (M8, fixing M7: Bến Bay Kinh Thành sent riders for Ga Đá Son to Ga Làng Gió and never named Ga Kinh
// Thành, the city's own station 363 m away; the old rule only looked at the nearest station of each other line).
//   nodes : every station of every line;
//   ride  : station i to j of the same line: half the line's headway to wait, then the time on board from the timetable
//           (runs and the 40 s stops between);
//   walk  : to a station of another line within 400 m: the straight distance × 1.3 (paths bend) at walking pace (4.4 m/s).
// For each station a rider could want on another line, the quickest route from here is found. If it starts with a walk,
// the hint names that station; if it starts by riding this line, the change is somewhere further on and its own hint says
// so there. Among first walks that come within 20 % of the quickest, the station of this same place (site) is named:
// people find their way by places, and a hint to walk to another village's station reads as going back.
import { compass } from './data/stations.js?v=20261214c';

export const WALK = { speed: 4.4, bend: 1.3, max: 400, samePlace: 1.2 };

// seconds on board from stop i to stop j of a timetable (the first run that leaves i toward j, through to its arrival at j)
export function rideTime(tt, i, j) {
  const ph = tt.phases, n = ph.length; let best = Infinity;
  for (let a = 0; a < n; a++) {
    const p = ph[a]; if (p.kind !== 'run' || p.from !== i || (p.to - i) * (j - i) <= 0) continue;
    let t = 0; for (let k = 0; k < n; k++) { const q = ph[(a + k) % n]; t += q.T; if (q.kind === 'run' && q.to === j) { if (t < best) best = t; break; } }
  }
  return best;
}
const walkT = d => d * WALK.bend / WALK.speed;

// lines: [{ id, air, tt, stations: [{ name, x, z, site }] }]. Returns a function (li, i) -> [{ line, st, name, d, dir, to: [names] }]
export function transferPlanner(lines) {
  const N = []; lines.forEach((L, li) => L.stations.forEach((S, i) => N.push({ li, i, S })));
  const id = (li, i) => N.findIndex(n => n.li === li && n.i === i);
  // edges: [to, seconds, walk metres or -1 for a ride]
  const E = N.map(a => {
    const out = [], L = lines[a.li], wait = (L.tt.headway || L.tt.C) / 2;
    L.stations.forEach((_, j) => { if (j !== a.i) { const t = rideTime(L.tt, a.i, j); if (t < Infinity) out.push([id(a.li, j), wait + t, -1]); } });
    N.forEach((b, k) => { if (b.li === a.li) return; const d = Math.hypot(b.S.x - a.S.x, b.S.z - a.S.z); if (d <= WALK.max) out.push([k, walkT(d), d]); });
    return out;
  });
  const dijkstra = (src, ban) => {   // ban: a node the route may not pass through (the station we start from)
    const dist = N.map(() => Infinity), done = N.map(() => false); dist[src] = 0;
    for (;;) { let u = -1; for (let k = 0; k < N.length; k++) if (!done[k] && dist[k] < Infinity && (u < 0 || dist[k] < dist[u])) u = k; if (u < 0) break; done[u] = true;
      for (const [v, w] of E[u]) if (v !== ban && dist[u] + w < dist[v]) dist[v] = dist[u] + w; }
    return dist;
  };
  const memo = new Map();
  return (li, i) => {
    const key = li + ':' + i; if (memo.has(key)) return memo.get(key);
    const s = id(li, i), here = N[s].S, firsts = E[s].map(([v, w, d]) => ({ v, w, d, dist: dijkstra(v, s) }));
    const groups = new Map();
    N.forEach((D, k) => {
      if (D.li === li) return;   // on this line: ride it
      let best = Infinity; for (const f of firsts) best = Math.min(best, f.w + f.dist[k]);
      if (best === Infinity) return;
      const walks = firsts.filter(f => f.d >= 0 && f.w + f.dist[k] <= best * WALK.samePlace + 1e-6);
      if (!walks.length) return;   // the quickest way starts by riding this line: the change is further on
      const exact = walks.find(f => f.w + f.dist[k] <= best + 1e-6), same = walks.find(f => N[f.v].S.site && N[f.v].S.site === here.site);
      const f = exact && N[exact.v].S.site === here.site ? exact : same || exact; if (!f) return;
      let g = groups.get(f.v); if (!g) { const T = N[f.v].S; g = { line: lines[N[f.v].li].id, air: !!lines[N[f.v].li].air, st: N[f.v].i, name: T.name, d: Math.round(f.d), dir: compass(T.x - here.x, T.z - here.z), to: [] }; groups.set(f.v, g); }
      if (k !== f.v) g.to.push(D.S.name);
    });
    const out = [...groups.values()].sort((a, b) => a.d - b.d);
    memo.set(key, out); return out;
  };
}
// the text: "Đi A, B: đổi tàu ở T, đi bộ d m về hướng H." per change, then the stations that are quickest on foot in one
// sentence: "Đi bộ tới T 284 m về hướng Nam, U 363 m về hướng Đông."
export function transferSentence(q) { return `Đi ${q.to.join(', ')}: ${q.air ? 'đổi sang khí cầu' : 'đổi tàu'} ở ${q.name}, đi bộ ${q.d} m về hướng ${q.dir}.`; }
export function transferText(list) {
  const walk = list.filter(q => !q.to.length), out = list.filter(q => q.to.length).map(transferSentence);
  if (walk.length) out.push(`Đi bộ tới ${walk.map(q => `${q.name} ${q.d} m về hướng ${q.dir}`).join(', ')}.`);
  return out.join(' ');
}
