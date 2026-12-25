// node tools/masher.mjs [số lượt mỗi linh thú=30] [dừng sau ngày] : người bấm bừa. Không biết build, không sắp vòng, chọn gì cũng bốc đại.
// Quái là chỗ nhặt đồ (chủ dự án 25/12/2026), nên người này vẫn phải thắng quái đều. Ngưỡng ở cuối tệp, hụt thì thoát mã 1.
import { Run, setGhosts } from '../js/run/run.js'; import { Match } from '../js/sim/match.js'; import { PART } from '../js/data/parts.js'; import { BEAST_IDS } from '../js/data/beasts.js'; import { ENC } from '../js/data/encounters.js'; import { GHOSTS } from '../js/data/ghosts.js';
setGhosts(GHOSTS);
export function mash(beast, seed, rec, last = 99) {
  const run = Run.create(beast, seed); let z = seed ^ 0x2f6e2b1; const rnd = () => { z = (z + 0x6D2B79F5) >>> 0; let t = z; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, R = (n) => Math.floor(rnd() * n);
  const put = () => { for (const it of [...run.s.bench]) if (PART[it.id].slot === 'ring' && run.used + PART[it.id].size <= run.open) run.move(it.uid, { zone: 'ring', at: R(6) }); }; // thấy ô trống thì nhét vào
  for (let g = 0; g < 900 && run.s.phase.kind !== 'over' && run.s.day <= last; g++) {
    const s = run.s, ph = s.phase; run.log.length = 0; let r;
    if (ph.kind === 'gift') r = run.takeGift(R(3));
    else if (ph.kind === 'charm') r = run.pick(s.ring.length ? { uid: s.ring[R(s.ring.length)].uid, charm: ph.opts[R(ph.opts.length)] } : -1);
    else if (ph.kind === 'choose') r = run.choose(R(ph.opts.length));
    else if (ph.kind === 'shop') { for (let t = 0; t < 5; t++) { const l = ph.stock.map((x, i) => i).filter((i) => !ph.stock[i].sold && ph.stock[i].cost <= s.gold); if (!l.length || rnd() < 0.2) break; if (!run.buy(l[R(l.length)]).ok) { if (s.bench.length && rnd() < 0.7) run.sell(s.bench[R(s.bench.length)].uid); else break; } put(); } r = run.leave(); }
    else if (ph.kind === 'event') { const o = ENC[ph.id].options(run), ok = o.map((x, i) => i).filter((i) => !o[i].cost || o[i].cost <= s.gold); r = ok.length ? run.pickEvent(ok[R(ok.length)]) : run.leave(); }
    else if (ph.kind === 'parts' || ph.kind === 'training') { r = run.pick(ph.opts.length ? R(ph.opts.length) : -1); if (!r.ok) r = run.pick(-1); put(); }
    else if (ph.kind === 'upgrade' || ph.kind === 'transmute') { const l = run.all(); r = { ok: false }; for (let t = 0; t < 12 && !r.ok && l.length; t++) r = run.pick(l[R(l.length)].it.uid); if (!r.ok) r = run.pick(-1); }
    else if (ph.kind === 'level') r = run.claimLevel(R(ph.opts.length));
    else if (ph.kind === 'mile' || ph.kind === 'fate') { r = run.pickGoal(R(ph.opts.length)); for (let k = 0; k < ph.opts.length && !r.ok; k++) r = run.pickGoal(k); }
    else if (ph.kind === 'rivals') { put(); r = run.chooseRival(R(ph.opts.length)); }
    else if (ph.kind === 'fight') { put(); const m = new Match(run.spec({ stance: ['thang', 'nghieng', 'bo'][R(3)], power: 0.4 + rnd() * 0.6 }), ph.foe, run.fightSeed()); while (!m.over) { m.step(); m.events.length = 0; } rec({ day: s.day, pvp: !!ph.pvp, hard: ph.rival?.hard, boss: !!ph.rival?.boss, id: ph.rival?.id, win: m.result.win === 0, left: m.t?.[0] ? m.t[0].lock / m.t[0].lockMax : 0 }); r = run.finish(m.result); }
    if (!r?.ok) throw new Error(ph.kind + ': ' + r?.why);
  }
  return run;
}
if (process.argv[1]?.endsWith('masher.mjs')) {
  const N = +process.argv[2] || 30, LAST = +process.argv[3] || 99, S = [], W = []; for (const b of BEAST_IDS) for (let i = 0; i < N; i++) { const r = mash(b, i * 7717 + 29, (x) => S.push({ ...x, b, run: b + i }), LAST); W.push([b, r.s.wins, r.s.day]); }
  const pc = (l) => l.length ? (l.filter((x) => x.win).length / l.length * 100).toFixed(0) + '%(' + l.length + ')' : '-', E = S.filter((x) => !x.pvp), days = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const h of [0, 1, 2]) console.log(['dễ ', 'vừa', 'khó'][h], days.map((d) => pc(E.filter((x) => x.day === d && x.hard === h && !x.boss))).join(' ')); console.log('trùm', days.map((d) => pc(E.filter((x) => x.day === d && x.boss))).join(' ')); console.log('người', days.map((d) => pc(S.filter((x) => x.pvp && x.day === d))).join(' '));
  for (const b of BEAST_IDS) console.log(b, 'quái ngày 1-3', pc(E.filter((x) => x.b === b && x.day < 4)), 'người ngày 1-3', pc(S.filter((x) => x.b === b && x.pvp && x.day < 4)), 'thắng tb', (W.filter((x) => x[0] === b).reduce((a, x) => a + x[1], 0) / N).toFixed(1), 'ngày tb', (W.filter((x) => x[0] === b).reduce((a, x) => a + x[2], 0) / N).toFixed(1));
  const by = {}; for (const x of S) (by[x.run] ||= []).push(x); const dry = Object.values(by).filter((l) => l.slice(0, 4).every((x) => !x.win)).length; console.log('lượt thua cả bốn trận đầu:', dry, '/', Object.keys(by).length);
}
