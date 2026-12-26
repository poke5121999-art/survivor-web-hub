// Whole fights through js/voice.js without a browser, for test/con-quay-voice.mjs and tools/voice-table.mjs. The player's clock is played here:
// the fight stands still for the banner (2.2 s the first time a side does it, 0.9 s after), the state is read ten times a second, x2 makes the fight faster but not the speech.
import { Match } from '../js/sim/match.js'; import { LRun } from '../js/run/lrun.js'; import { Caller, Book, Memory, Seer, readTime } from '../js/voice.js'; import { LINES } from '../js/data/voice-lines.js';
const DT = 1 / 120, P = ['nanh-than', 'mong-ho', 'keo-deo', 'ot-hiem', 'oc-long', 'cuc-gach-xep-hang', 'ong-tiem', 'meo-mun', 'ran-luc'];
/** Tops as the small leagues build them, all five spirits. */
export const pairs = (n) => Array.from({ length: n }, (_, i) => { const lg = i % 2 + 1, r = LRun.start(['chu-tuoc', 'thanh-long', 'bach-ho', 'huyen-vu', 'cuu-vi-ho'][i % 5], 900 + i, lg); r.s.n = i % (lg === 1 ? 4 : 5); for (let k = 0; k < r.s.n && k < 4; k++) { const at = r.hole; if (at == null) break; const it = r.item(P[(i + k * 2) % 9], i % 3 === 0 ? 1 : 0); it.at = at; r.s.ring.push(it); } return { me: { ...r.spec(), auto: 1 }, foe: r.foeSpec(), seed: 5000 + i }; });
/** One fight. Without a caller: just the result. */
export function play({ me, foe, seed, ctx }, caller, t0 = 0, { speed = 1, foresee = 1 } = {}) {
  const m = new Match(me, foe, seed), first = [1, 1]; let now = t0; if (!caller) { while (!m.over) { m.step(); m.events.length = 0; } return { res: m.result, now }; }
  caller.begin(now, { core: me.core, rival: foe.rival, links: me.links, ...ctx }); if (foresee) { const s = new Seer(new Match(me, foe, seed), 0); while (!s.work(1, () => performance.now())); caller.foresee(s.plan); }
  let next = now; const st = {}, tick = () => { if (now < next) return; next = now + 0.1; Object.assign(st, { t: m.time, v: speed, k0: Math.max(0, m.t[0].lock) / m.t[0].lockMax, k1: Math.max(0, m.t[1].lock) / m.t[1].lockMax, e0: m.t[0].energy, e1: m.t[1].energy }); caller.tick(now, st); };
  tick(); while (!m.over) { m.step(); now += DT / speed; for (const e of m.events.splice(0)) { caller.on(e, now); if (e.k === 'ult') { let q = first[e.side] ? 2.2 : 0.9; first[e.side] = 0; for (; q > 0; q -= 0.05) { now += 0.05; tick(); } } } tick(); }
  const t1 = now; for (let q = 0; q < 200 && caller.ending; q++) { now += 0.05; tick(); } caller.leave(); return { res: m.result, now, t1 };
}
/** Fights in a row with one memory; the page is loaded anew before each. */
export function evening(fights, o = {}) {
  let text = null; const store = { get: () => text, set: (t) => { text = t; } }, log = [], book = new Book(o.lines || LINES), res = [], info = []; let now = 0, stops = 0;
  for (const f of fights) { const c = new Caller({ book, mem: new Memory(store), log, out: { say() {}, stop: () => stops++, len: o.len || ((l) => readTime(l.subtitle) * (o.quick || 1)) } }), t0 = now + 1, r = play(f, c, t0, o); now = r.now; res.push(JSON.stringify(r.res)); info.push({ t0, t1: r.t1, sim: r.res.time }); }
  return { log, res, stops, info };
}
