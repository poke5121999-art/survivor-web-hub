// Bot chơi trọn một lượt. skill 1: biết ráp hệ và ghép bậc; skill 0: mua đại như người mới.
// node tools/bot.mjs [số lượt mỗi linh thú=20] [--ghosts]  → thống kê; --ghosts ghi data/ghosts.js từ chính các bàn của bot.
import fs from 'node:fs';
import { Run, setGhosts, costOf, tierCap } from '../js/run/run.js';
import { Match } from '../js/sim/match.js';
import { PART } from '../js/data/parts.js';
import { BEASTS, BEAST_IDS } from '../js/data/beasts.js';
import { ENC } from '../js/data/encounters.js';

const TIP_FIT = { 'chu-tuoc': ['mui-cao-su', 'mui-phang'], 'thanh-long': ['mui-dem-tu', 'mui-cao-su', 'mui-phang'], 'bach-ho': ['mui-cao-su', 'mui-phang'], 'huyen-vu': ['mui-bi', 'mui-kim'], 'cuu-vi-ho': ['mui-kim', 'mui-bi'] };
export function score(run, it, skill, rnd) {
  const p = PART[it.id], el = BEASTS[run.s.beast].el; let v = [1, 2.1, 4.2, 8][it.tier] * (p.slot === 'ring' ? [0, 1, 2, 3.1][p.size] : 1.3);
  if (!skill) return v * (0.5 + rnd());
  v *= p.el === el ? 1.7 : p.el === 'thep' ? 1.1 : 0.75;
  if (run.all().some((x) => x.it.id === it.id && x.it.tier === it.tier)) v *= 1.9;
  if (p.slot === 'tip') v *= TIP_FIT[run.s.beast].includes(p.id) ? 1.5 : 0.3;
  if (p.starter && !it.tier) v = 0.2;
  return v * (0.9 + rnd() * 0.2);
}
/** Sắp lại con quay: lấy tổ hợp part giá trị nhất vừa số cung, rồi xoay cho cân. */
function arrange(run, skill, rnd) {
  const s = run.s, pool = [...s.ring, ...s.bench.filter((x) => PART[x.id].slot === 'ring')].map((it) => ({ it, v: score(run, it, skill, rnd), n: PART[it.id].size }));
  let best = null; const m = Math.min(pool.length, 12); pool.sort((a, b) => b.v / b.n - a.v / a.n);
  for (let k = 0; k < 1 << m; k++) { let n = 0, v = 0; for (let i = 0; i < m; i++) if (k >> i & 1) { n += pool[i].n; v += pool[i].v; } if (n <= run.open && (!best || v > best.v)) best = { v, k }; }
  const keep = pool.filter((_, i) => i < m && best.k >> i & 1).map((x) => x.it), rest = pool.map((x) => x.it).filter((x) => !keep.includes(x));
  s.ring = []; s.bench = s.bench.filter((x) => PART[x.id].slot !== 'ring'); let at = 0; keep.sort((a, b) => PART[b.id].size - PART[a.id].size);
  if (skill) for (const h of [...keep]) { h.in ||= []; const sm = rest.filter((x) => PART[x.id].size === 1); while (h.in.length < PART[h.id].size - 1 && sm.length) { const x = sm.shift(); rest.splice(rest.indexOf(x), 1); delete x.at; h.in.push(x); } }
  for (const it of keep) { it.at = at; at += PART[it.id].size; s.ring.push(it); }
  for (const it of rest) { delete it.at; s.bench.push(it); }
  while (s.bench.length > run.bag - 1) { const w = s.bench.map((it) => [it, score(run, it, skill, rnd)]).sort((a, b) => a[1] - b[1])[0][0]; if (!run.sell(w.uid).ok) break; }
  for (const it of [...s.bench]) { const z = PART[it.id].slot; if (z !== 'ring' && z !== 'bag' && score(run, it, skill, rnd) > score(run, s[z], skill, rnd)) run.move(it.uid, { zone: z }); }
}
export function playRun(beast, seed, skill, { onPvp, stats, from } = {}) { // from: chơi tiếp từ một bản lưu
  const run = from ? new Run(from) : Run.create(beast, seed); let z = seed ^ 0x5bd1e995; const rnd = () => { z = (z + 0x6D2B79F5) >>> 0; let t = z; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const must = (r) => { if (!r.ok) throw new Error(run.s.phase.kind + ': ' + r.why); return r; };
  /** Ba ô thưởng khác loại: bot khéo nghiêng về lên bậc, huyền thoại, món; vẫn có lúc lấy thứ khác. Bot mới chơi bốc đại. */
  const WISH = { up: 5, legend: 5, part: 4, charm: 3.5, skill: 3.5, gift: 2.5, gold: 2 }, wish = (o) => { if (!skill) return Math.floor(rnd() * o.length); const v = o.map((x) => WISH[x.k] * (0.5 + rnd())); return v.indexOf(Math.max(...v)); };
  for (let guard = 0; guard < 900 && run.s.phase.kind !== 'over'; guard++) {
    const s = run.s, ph = s.phase; run.log.length = 0;
    if (ph.kind === 'gift') must(run.takeGift(skill ? (rnd() < 0.6 ? 0 : 1) : Math.floor(rnd() * 3)));
    else if (ph.kind === 'charm') { const l = [...s.ring].sort((a, b) => score(run, b, 1, () => 0.5) - score(run, a, 1, () => 0.5)), t = l.find((x) => !x.charm) || l[0]; must(run.pick(t ? { uid: t.uid, charm: ph.opts[Math.floor(rnd() * ph.opts.length)] } : -1)); }
    else if (ph.kind === 'choose') { const v = ph.opts.map((id) => { const e = ENC[id]; return (e.kind === 'shop' ? (s.gold > 5 ? 2 : 0.6) * (e.el === BEASTS[beast].el ? 1.8 : e.el ? 0.7 : 1.2) : 1.4) * (skill ? 0.8 + rnd() * 0.4 : rnd()); }); must(run.choose(v.indexOf(Math.max(...v)))); }
    else if (ph.kind === 'shop') {
      for (let t = 0; t < 8; t++) {
        const l = ph.stock.map((x, i) => ({ x, i, v: x.sold || x.cost > s.gold ? 0 : score(run, x.it, skill, rnd) / x.cost })).sort((a, b) => b.v - a.v)[0];
        if (l.v > (skill ? 0.42 : 0.25)) { const r = run.buy(l.i); if (!r.ok) { const w = s.bench.map((it) => [it, score(run, it, skill, rnd)]).sort((a, b) => a[1] - b[1])[0]; if (!w || !run.sell(w[0].uid).ok) break; } else arrange(run, skill, rnd); } else if (skill && s.gold > run.rerollCost() + 5 && ph.rerolls < 3) must(run.reroll()); else break;
      }
      if (skill && s.day >= 4) for (let g = 0; g < 6; g++) { const l = s.ring.filter((x) => run.canTemper(x) && run.temperCost(x) + 4 <= s.gold).sort((a, b) => run.temperCost(a) - run.temperCost(b)); if (!l.length) break; must(run.temper(l[0].uid)); }
      must(run.leave());
    } else if (ph.kind === 'event') { const o = ENC[ph.id].options(run), ok = o.map((x, i) => i).filter((i) => !o[i].cost || o[i].cost <= s.gold); if (!ok.length) must(run.leave()); else must(run.pickEvent(skill ? ok[0] : ok[Math.floor(rnd() * ok.length)])); }
    else if (ph.kind === 'parts') { const v = ph.opts.map((it) => score(run, it, skill, rnd)); let r = run.pick(v.indexOf(Math.max(...v))); if (!r.ok) must(run.pick(-1)); arrange(run, skill, rnd); }
    else if (ph.kind === 'training') must(run.pick(ph.opts.length ? Math.floor(rnd() * ph.opts.length) : -1));
    else if (ph.kind === 'upgrade') { const l = run.all().filter((x) => x.it.tier < tierCap(s.day)).sort((a, b) => (b.loc.zone === 'ring') - (a.loc.zone === 'ring') || PART[b.it.id].size - PART[a.it.id].size); must(run.pick(l.length ? l[0].it.uid : -1)); /* lần nâng thứ hai có thể hết món */ }
    else if (ph.kind === 'transmute') { const l = run.all().filter((x) => PART[x.it.id].slot === 'ring').sort((a, b) => score(run, a.it, 1, () => 0.5) - score(run, b.it, 1, () => 0.5)); must(run.pick(l[0].it.uid)); arrange(run, skill, rnd); }
    else if (ph.kind === 'level') must(run.claimLevel(wish(ph.opts)));
    else if (ph.kind === 'mile' || ph.kind === 'fate') { const i = wish(ph.opts); let r = run.pickGoal(i); if (!r.ok) for (let k = 0; k < ph.opts.length && !r.ok; k++) r = run.pickGoal(k); must(r); arrange(run, skill, rnd); }
    else if (ph.kind === 'rivals') { arrange(run, skill, rnd); must(run.chooseRival(skill ? (rnd() < 0.5 ? 1 : 0) : Math.floor(rnd() * ph.opts.length))); }
    else if (ph.kind === 'fight') {
      arrange(run, skill, rnd);
      const me = run.spec({ stance: skill && rnd() < 0.8 ? { thang: 'bo', nghieng: 'thang', bo: 'nghieng' }[run.habit] : ['thang', 'nghieng', 'bo'][Math.floor(rnd() * 3)], power: 0.4 + rnd() * 0.6 });
      if (ph.pvp) onPvp?.(s.day, me, run);
      const m = new Match(me, ph.foe, run.fightSeed()); while (!m.over) { m.step(); m.events.length = 0; }
      if (stats) stats({ day: s.day, pvp: ph.pvp, hard: ph.rival?.hard, rival: ph.rival?.id, win: m.result.win === 0, how: m.result.how, time: m.result.time, hits: m.result.hits, me, foe: ph.foe, beast });
      must(run.finish(m.result));
    } else throw new Error('pha lạ ' + ph.kind);
  }
  return run;
}
if (/[\\/]bot\.mjs$/.test(process.argv[1] || '')) {
  const N = +process.argv[2] || 20, make = process.argv.includes('--ghosts'), GF = new URL('../js/data/ghosts.js', import.meta.url);
  if (!make) await import(GF).then((m) => setGhosts(m.GHOSTS)).catch(() => console.log('(chưa có data/ghosts.js, dùng bóng dựng tạm)'));
  for (let round = 0; round < (make ? 3 : 1); round++) {
    const snaps = [], S = [], over = {};
    for (const skill of [1, 0]) for (const b of BEAST_IDS) for (let i = 0; i < N; i++) {
      const r = playRun(b, i * 7717 + 13 + round * 1e6, skill, { stats: (x) => S.push({ ...x, skill }), onPvp: (d, sp) => { (snaps[d - 1] ||= []).push({ ...sp, skill }); } });
      const o = (over[skill + b] ||= { win: 0, n: 0, wins: 0, day: 0 }); o.n++; o.wins += r.s.wins; o.day += r.s.day; if (r.s.phase.won) o.win++;
    }
    const pc = (l) => l.length ? Math.round(l.filter((x) => x.win).length / l.length * 100) + '%' : '-';
    for (const skill of [1, 0]) {
      const T = S.filter((x) => x.skill === skill); console.log(`\n== vòng ${round} | ${skill ? 'bot khéo' : 'bot mới chơi'}`);
      console.log('vô địch / thắng tb / ngày tb:', BEAST_IDS.map((b) => { const o = over[skill + b]; return `${b} ${Math.round(o.win / o.n * 100)}% / ${(o.wins / o.n).toFixed(1)} / ${(o.day / o.n).toFixed(1)}`; }).join(' | '));
      console.log('PvP theo ngày:', Array.from({ length: 13 }, (_, d) => pc(T.filter((x) => x.pvp && x.day === d + 1))).join(' '));
      console.log('PvE dễ/vừa/khó:', [0, 1, 2].map((h) => pc(T.filter((x) => !x.pvp && x.hard === h))).join(' '), '| PvE theo ngày', Array.from({ length: 11 }, (_, d) => pc(T.filter((x) => !x.pvp && x.day === d + 1))).join(' '));
      console.log('PvP theo linh thú:', BEAST_IDS.map((b) => b + ' ' + pc(T.filter((x) => x.pvp && x.beast === b))).join(', '));
      const how = {}; for (const x of T) how[x.how] = (how[x.how] || 0) + 1; const q = (k, p) => { const a = T.map((x) => x[k]).sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
      console.log('kết liễu:', Object.entries(how).map(([k, v]) => k + ' ' + Math.round(v / T.length * 100) + '%').join(' '), '| giây', [0.1, 0.5, 0.9].map((p) => q('time', p).toFixed(1)).join('/'), '| cú va', [0.1, 0.5, 0.9].map((p) => q('hits', p)).join('/'));
    }
    if (make) {
      // Ngày đầu lấy bàn trung bình của bot, về sau trải đều; giữ 16 bàn mỗi ngày, đủ năm linh thú.
      const G = Array.from({ length: 14 }, (_, d) => { const src = snaps[d] || snaps[snaps.length - 1] || [], novice = src.filter((x) => !x.skill), pro = src.filter((x) => x.skill), nn = d < 3 ? 13 : 12, l = []; for (let i = 0; i < Math.max(novice.length, pro.length); i++) { if (pro[i]) l.push(pro[i]); if (novice[i]) l.push(novice[i]); } const out = [], by = {}; for (const x of l) (by[x.core] ||= []).push(x); for (let i = 0; out.length < 16 && i < 60; i++) for (const b of BEAST_IDS) { const x = by[b]?.[i]; if (x && out.length < 16 && out.filter((y) => y.skill === x.skill).length < (x.skill ? 16 - nn : nn)) out.push(x); } return out; }).filter((g) => g.length >= 4);
      setGhosts(G);
      if (round === 2) { const slim = G.map((g) => g.map(({ name, power, skill, ...x }) => ({ ...x, lock: Math.round(x.lock) }))); fs.writeFileSync(GF, `// Sinh bằng: node tools/bot.mjs ${N} --ghosts. Bàn của bot chụp ngay trước trận bóng mỗi ngày.\nexport const GHOSTS = ${JSON.stringify(slim)};\n`); console.log('\nghi', G.length, 'ngày bóng,', fs.statSync(GF).size, 'byte'); }
    }
  }
}
