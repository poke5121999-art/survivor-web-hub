// The call of one fight, planned ahead. A fight is settled the moment SPIN! is released, so it is run once without pictures (Trace), read as a story (moments, thread),
// and a call is laid over it whose stressed words fall ON the hits (plan). Pure: no DOM, no sound, no clock; the real match is never touched.
import { endOf } from './data/verbs.js';

export const HZ = 120;
/** Run a match to its end, a few milliseconds at a time; keep what matters to a caller and how both tops stand, ten times a second. */
export class Trace {
  constructor(m, cord) { this.m = m; if (cord) m.cord(); this.ev = []; this.at = []; this.end = 0; this.u = []; this.ko = 99; }
  work(ms, clock) {
    const m = this.m, stop = clock() + ms; while (!m.over) { for (let i = 0; i < 24 && !m.over; i++) { if (m.n % 12 === 0) this.look(); m.step(); if (m.events.length) this.read(m.events); } if (clock() > stop) return false; }
    this.look(); this.end = this.ko = m.time; this.win = m.result.win; this.how = m.result.how; return true;
  }
  look() { const [a, b] = this.m.t, s = (t) => Math.max(0, t.lock) / t.lockMax; this.at.push([+this.m.time.toFixed(2), s(a), s(b), Math.max(0, a.spin), Math.max(0, b.spin)]); }
  read(l) {
    const t = this.m.time, n = this.m.n; for (const e of l) switch (e.k) {
      case 'dmg': if (!e.dot && e.hp > 0.004) this.ev.push({ k: 'dmg', t, n, side: e.side, hp: e.hp, ult: !!e.ult }); break;
      case 'clash': this.ev.push({ k: 'clash', t, n, p: e.power, h: !!e.heavy }); break;
      case 'wall': this.ev.push({ k: 'wall', t, n, side: e.side, v: e.v }); break;
      case 'notch': this.ev.push({ k: 'notch', t, n, side: e.side, left: e.left }); break;
      case 'ult': this.u.push(t); this.ev.push({ k: 'ult', t, n, side: e.side, core: e.core }); break;
      case 'ulthit': case 'clonehit': this.ev.push({ k: 'strike', t, n, side: e.side, core: this.m.t[e.side].spec.core || 'thep', last: !!e.last || e.k === 'clonehit' }); break;
      case 'evade': case 'late': this.ev.push({ k: e.k, t, n, side: e.side }); break;
      case 'stun': if (e.t >= 0.4) this.ev.push({ k: 'stun', t, n, side: e.side }); break;
      case 'freeze': this.ev.push({ k: 'freeze', t, n, side: e.side }); break;
      case 'ko': this.ev.push({ k: 'ko', t, n, side: e.side, how: e.how, end: endOf(e) }); break;
      default:
    } l.length = 0;
  }
  /** Share of latches of a side at second t of the fight. */
  share(side, t) { const a = this.at, i = Math.max(0, Math.min(a.length - 1, Math.floor(t * 10 + 1e-6))); return a[i][1 + side]; }
}

/** On which real second does the player see step n? The picture stands still for hits, slows down for big ones and stops for the banner of an ultimate; this is the same clock as js/view/fx.js clock(), battle.js
    on_clash / on_notch / on_wall / _gain and beasts.js introTime, run over the events of the trace. Returns a Float32Array: real seconds from the first contact with the bowl, one entry per step. */
export function screenClock(ev, steps, speed = 1) {
  const R = new Float32Array(steps + 2), D = 1 / 240; let stop = 0, slow = 0, slowK = 1, hold = 0, big = -9, hush = -9, t = 0, sim = 0, i = 0, n = 0; const used = [0, 0], halt = (s) => { stop = Math.max(stop, s / speed); }, drag = (k, s) => { if (slow > 0 && k > slowK) return; slowK = k; slow = s / speed; }; halt(0.05);
  while (n <= steps && t < 120) {
    for (; i < ev.length && ev[i].n < n; i++) { const e = ev[i], b = t < big; switch (e.k) {
      case 'clash': if (t < hush) break; if (e.h) { const huge = e.p > 1.95; halt(huge ? 0.13 : 0.095); if (!b) drag(0.32, huge ? 0.46 : 0.32); } else if (!b) halt(0.033 + 0.012 * e.p); break;
      case 'wall': if (!b && e.v >= 2.6) halt(0.07); break;
      case 'notch': if (!b) drag(0.45, 0.16); break;
      case 'ult': hold += used[e.side]++ ? 0.9 : e.core === 'thep' ? 0.45 : 2.2; big = t + 1.9; break;
      case 'strike': big = Math.max(big, t + 0.45); if (e.last) { halt(0.13); drag(0.4, 0.2); if (e.core !== 'thep') big = hush = t + 1.8; } break;
      default: } }
    let k = 1; if (stop > 0) { stop -= D; k = 0; } else if (slow > 0) { slow -= D; k = 1 + (slowK - 1) * Math.min(1, slow / 0.08); } if (hold > 0) { hold -= D; k = 0; } if ((steps - n) / HZ < 0.13) k = Math.min(k, 0.42);
    t += D; sim += D * k * speed * HZ; while (n <= steps && n <= sim) R[n++] = t;
  }
  return R;
}

/** The house rules of a call. Real seconds unless it says otherwise. */
export const CALL = {
  join: 0.07,       // between a name and what is said of it
  gap: 0.13,        // at least this between two lines
  air: [0.18, 0.5], // how much of a pause the fillers leave on each side
  share: 0.74,      // stop filling when this part of the fight is spoken over
  hold: 0.3, lead: 0.06, // a lead counts when it is this big (share of latches) for this long
  hit: 0.05, wall: 1.5, together: 0.3, // what is worth a call; blows this close together are one
  late: 1.1,        // a fact that stays true (a latch, a lead, ice) may be told this much after it happened
  breath: { duel: 0.6, comeback: 0.35, massacre: 0.3, chase: 0.4 }, // silence before the last blow
  name: 0.4,        // and after the scream, before the name
  rate: 0.055,      // a piece from a cooler take is played up to this much faster (and so higher: 5.5 % is one semitone) in a hot moment
  hole: 0.25,       // nothing is filled in this close before a big blow: it wants to be heard
};
const MINE = /_me$|:me$|^ult_build$|^hit3|^thread:(massacre|comeback)$/, HIS = /_foe$|:foe$/;
/** Who a line is about: 0 my top, 1 the foe, -1 nobody or both. */
const about = (l, t = l.trigger) => { return t === 'hit_foe' || t === 'lead_foe' ? 1 : t === 'still_foe' ? (l.foe ? 1 : 0) : /_short$/.test(t) ? -2 : MINE.test(t) ? 0 : HIS.test(t) ? 1 : -1; };

/** What the fight is about, seen from its end. */
export function threadOf(tr) {
  let lo = 0, hi = 0, flips = 0, s = 0; for (const x of tr.at) { const d = (x[1] - x[2]) * (tr.win ? -1 : 1); lo = Math.min(lo, d); hi = Math.max(hi, d); const q = d > CALL.lead ? 1 : d < -CALL.lead ? -1 : 0; if (q && q !== s) { flips++; s = q; } }
  const z = tr.at.at(-1), left = z[1 + tr.win]; return left < 0.12 && lo > -0.15 && hi < 0.2 ? 'duel' : lo < -0.18 ? 'comeback' : left > 0.5 ? 'massacre' : 'chase';
}
/** Everything worth a word, with its step, weight and how it may be said. */
export function moments(tr, thread, links = []) {
  const M = [], add = (trig, n, w, o = {}) => M.push({ trig: Array.isArray(trig) ? trig : [trig], n, w, ...o }), ev = tr.ev, sh = (s, n) => tr.share(s, n / HZ), latch = [3, 3];
  const c = ev.find((e) => e.k === 'clash'); if (c) { add('contact', c.n, 80); add('contact_after', c.n, 40, { late: 1, after: 0.3 }); }
  // blows: everything inside a third of a second is one, on its hardest part
  for (const side of [0, 1]) { const l = ev.filter((e) => e.k === 'dmg' && e.side === side && !e.ult); for (let i = 0; i < l.length;) { let j = i, sum = 0, top = l[i]; while (j < l.length && l[j].t - l[i].t <= CALL.together) { sum += l[j].hp; if (l[j].hp > top.hp) top = l[j]; j++; } if (sum >= CALL.hit) { const big = l.slice(i, j).filter((e) => e.hp >= 0.05).length, me = side === 1; if (me && big >= 3 && sh(0, l[i].n) < sh(1, l[i].n)) add(['hit3_me', 'hit_me'], l[i].n, 62 + sum * 120, { size: sum }); else add(me ? ['hit_me', 'hit_short:me'] : 'hit_foe', top.n, 52 + sum * 120, { size: sum }); } i = j; } }
  { const l = ev.filter((e) => e.k === 'wall' && e.v >= CALL.wall); let last = -99; l.forEach((e, i) => { const o = l.find((q, k) => k > i && q.side !== e.side && q.t - e.t < 0.3); if (e.t - last < 1) return; last = e.t; if (o) { add(['wall_both'], o.n, 55 + 2 * (e.v + o.v), { size: 0.1 }); last = o.t; } else add([e.side ? 'wall_foe' : 'wall_me', 'wall_short'], e.n, 44 + 4 * e.v, { side: e.side, size: e.v / 40 }); }); }
  for (const e of ev) if (e.k === 'notch') { latch[e.side] = e.left; const who = e.side ? 'foe' : 'me'; if (e.left > 0) add([`latch${e.left}_${who}`, `latch${e.left}_short`], e.n, e.left === 1 ? 84 : 66, { late: 1, side: e.side, left: e.left }); }
  { const on = [3, 3]; let n1 = 0; for (const e of ev) if (e.k === 'notch') { on[e.side] = e.left; if (on[0] === 1 && on[1] === 1 && !n1) { n1 = e.n; add('thread:duel', e.n, 70, { late: 1, both: 1, wait: 0.9 }); } } }
  ev.forEach((e, i) => { if (e.k !== 'ult') return; const s = ev.slice(i).find((x) => x.k === 'strike' && x.side === e.side); if (s) { add(e.side ? 'ult_build:foe' : 'ult_build', s.n, 92, { from: e.n, size: 0.3, core: e.core }); if (e.core !== 'thep') add(e.side ? 'ult_rise:foe' : 'ult_rise', e.n, 46, { late: 1, after: 0.35, until: s.n, core: e.core }); add(e.side ? 'ult_after:foe' : 'ult_after', s.n, 45, { late: 1, after: 0.3, core: e.core }); } });
  { let s = 0, w = 0, k = 0, led = 0; for (const x of tr.at) { const d = x[1] - x[2], q = d > CALL.lead ? 1 : d < -CALL.lead ? -1 : 0; if (!q || q === s) { k = 0; continue; } if (q !== w) { w = q; k = 0; } if (++k > CALL.hold * 10) { s = q; k = 0; add(q > 0 ? 'lead_me' : 'lead_foe', Math.round(x[0] * HZ), 58, { late: 1, ahead: q, flip: led }); led = q; } } }
  for (const e of ev) if (e.k === 'evade') add(e.side ? 'dodge_foe' : 'dodge_me', e.n, 50, { late: 1 }); else if (e.k === 'late') add('late', e.n, 60, { late: 1, after: 0.05 });
  { let k = 0; const x = tr.at.find((q) => q[4] < SPIN && (k = 1)); if (k && x[0] < tr.end - 1) add('wobble_foe', Math.round(x[0] * HZ), 50, { late: 1, side: 1 }); }
  { let last = -9; for (const e of ev) if (e.k === 'freeze' && e.side === 1 && e.t - last > 2) { last = e.t; add(['freeze_foe', 'freeze_short'], e.n, 47, { late: 1, side: 1, ice: 1 }); } }
  for (const l of links) { const x = ev.find((e) => e.k === (l.k === 'thorn' ? 'dmg' : 'dmg') && e.side === 1 && e.t > 2); if (x) add('link:' + l.k, x.n, 41, {}); }
  const ko = ev.at(-1); if (ko?.k === 'ko') add([...(tr.win === 0 ? [thread === 'comeback' && sh(0, ko.n - 60) < sh(1, ko.n - 60) && 'ko_scream:comeback', 'ko_scream:down', tr.at.at(-1)[1] < 0.03 && 'ko_scream:photo', 'ko_scream:win:' + ko.end, 'ko_scream:win'] : ['ko_scream:lost:' + ko.end, 'ko_scream:lost'])].filter(Boolean), ko.n, 100, { ko: 1, size: 1 });
  return M;
}
/** Conditions a piece carries with it (its list is in r6/N/frag.json); every one must hold while it is spoken, from step a to b. */
const SPIN = 0.25;
const NEED = {
  ahead: (s) => s.d > 0.02, behind: (s) => s.d < -0.02, level: (s) => Math.abs(s.d) <= 0.07, me1: (s) => s.l0 === 1, foe1: (s) => s.l1 === 1, both1: (s) => s.l0 === 1 && s.l1 === 1, melow: (s) => s.x < 0.2, foelow: (s) => s.y < 0.2, foespin: (s) => s.f < SPIN, bothlow: (s) => s.x < 0.2 && s.y < 0.2, open: (s, tr) => s.t < tr.end * 0.6,
  latefight: (s, tr) => tr.ev.some((e) => e.k === 'late' && e.t <= s.t), chase: (s, tr) => s.d > 0.02 && s.d < s.d1, kept: (s) => s.d > 0.02 && s.d >= s.d1,
};
const blows = (tr) => tr.blows ||= tr.ev.filter((e) => e.k === 'dmg' && e.hp >= 0.02).reduce((l, e) => { const p = l.at(-1); if (p && p.side === e.side && e.t - p.t < 0.3) p.t1 = e.t; else l.push({ side: e.side, t: e.t, t1: e.t, n: e.n }); return l; }, []);
const ONCE = { // looked at once, against what has happened
  last: (tr, m, a) => !tr.ev.some((e) => (e.k === 'dmg' && e.hp >= CALL.hit || e.k === 'strike') && e.n > a && e.n < tr.ev.at(-1).n - 12), swap: (tr, m) => m.ahead === -1 && m.flip === 1, took: (tr, m) => m.ahead === 1 && m.flip === -1, me2hits: (tr, m, a, p) => { const l = blows(tr).filter((b) => b.t <= p / HZ + 0.05).slice(-3); return l.length === 3 && l.every((b) => b.side === 1); },
  win: (tr) => tr.win === 0, lost: (tr) => tr.win === 1, narrow: (tr) => tr.win === 0 && tr.at.at(-1)[1] < 0.03, win1: (tr) => tr.win === 0 && left(tr, 0, 1e9) === 1, time: (tr) => tr.how === 'time', nose: (tr) => tr.how === 'time' && Math.abs(tr.at.at(-1)[1] - tr.at.at(-1)[2]) < 0.05, quick: (tr) => tr.end < 6,
  struckfoe: (tr, m, a, p) => blows(tr).some((b) => b.side === 1 && b.t <= p / HZ + 0.15 && b.t1 > p / HZ - 1.5), struckme: (tr, m, a, p) => blows(tr).some((b) => b.side === 0 && b.t <= p / HZ + 0.15 && b.t1 > p / HZ - 1.5), long: () => false, won3: () => false, stole: () => false,
};
function left(tr, side, n) { let k = 3; for (const e of tr.ev) if (e.k === 'notch' && e.side === side && e.n <= n) k = e.left; return k; }
/** l.need: list of codes, 'x|y' = one of them. a..b: steps while it is spoken, p: the step of its stressed word. */
function fits(l, tr, m, a, b, p) {
  if (!l.need) return true; const end = tr.ev.at(-1).n; return l.need.every((c) => c.split('|').some((k) => { if (/^(me1|foe1)$/.test(k) && m.side != null && c.includes('|')) return left(tr, m.side, a) === 1 && left(tr, m.side, Math.min(b, end)) === 1; if (ONCE[k]) return ONCE[k](tr, m, a, p); if (!NEED[k]) return false; for (let n = Math.min(p, b); ; n += 12) { const q = Math.min(n, b, end), t = q / HZ, x = tr.share(0, t), y = tr.share(1, t), o = Math.max(0, t - 1); if (!NEED[k]({ t, x, y, d: x - y, d1: tr.share(0, o) - tr.share(1, o), l0: left(tr, 0, q), l1: left(tr, 1, q), f: tr.at[Math.min(tr.at.length - 1, Math.floor(t * 10 + 1e-6))][4] }, tr)) return false; if (n >= b) return true; } }));
}
/** Whose name may stand before a piece said for this trigger: 0 mine, 1 the foe's, -1 nobody's. */
function whose(role, g) { const foe = /_foe$|:foe$|:win/.test(g), me = /_me$|:me$|:lost|massacre/.test(g); if (!foe && !me) return -1; const w = foe ? 1 : 0; return role === 'striker' && /^hit/.test(g) ? 1 - w === 1 && /^hit_foe/.test(g) ? 1 : /^hit_me|^hit3/.test(g) ? 0 : 1 : role === 'victim' && /^hit/.test(g) ? /^hit_foe/.test(g) ? 0 : 1 : w; }
/** Is this filler true from step a to step b (and a little after)? */
function holds(trig, foe, tr, a, b) {
  for (let t = a / HZ; t <= b / HZ + 0.2; t += 0.1) { const x = tr.share(0, t), y = tr.share(1, t), d = x - y; switch (trig) {
    case 'still_me': if (d < CALL.lead) return false; break; case 'still_foe': if (d > -CALL.lead) return false; break; case 'close': if (Math.abs(d) > 0.07) return false; break;
    case 'thread:massacre': if (d < 0.25) return false; break; case 'thread:comeback': if (d > -0.08) return false; break; case 'thread:duel_low': if (x > 0.14 || y > 0.14) return false; break; case 'question': if (Math.min(x, y) > 0.34 || (foe && d > -CALL.lead)) return false; break; case 'low_me': if (left(tr, 0, t * HZ) !== 1) return false; break; case 'low_foe': if (left(tr, 1, t * HZ) !== 1) return false; break; case 'both_low': if (left(tr, 0, t * HZ) !== 1 || left(tr, 1, t * HZ) !== 1) return false; break; case 'behind_question': if (d > -0.02) return false; break; case 'ahead_question': if (d < 0.02 || Math.min(x, y) > 0.67) return false; break;
    case 'late': if (!tr.ev.some((e) => e.k === 'late' && e.n < a)) return false; break;
    case 'clutch': if (tr.ev.some((e) => e.k === 'dmg' && e.n > a && e.hp >= CALL.hit && e.n < tr.ev.at(-1).n - 12)) return false; if (Math.min(x, y) > 0.34) return false; break; default: return false; } } return true;
}
const plain = (t) => t.toLowerCase().replace(/[^a-z' ]/g, '').trim();
/** Lay the call over the fight. lines: { id, triggers | trigger, heat, foe?, core?, whole?, name?, sec, punch } (punch: when the stressed word begins). R: screenClock. heard(id): was this whole line said lately? core: my spirit. Returns cues in real seconds, in order. */
export function plan(...a) { const g = planning(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** The same in small steps (a generator that stops for breath many times), so that a phone can plan while the player is getting ready. */
export function* planning(tr, R, lines, { foe, core, links = [], pairs = [], heard = () => false } = {}) {
  const thread = threadOf(tr), end = tr.ev.at(-1).n, K = R[end], cues = [], used = new Set(), texts = [], by = new Map(), step = (t) => { let a = 0, b = end; while (a < b) { const m = (a + b) >> 1; if (R[m] < t) a = m + 1; else b = m; } return a; }; const file = (l, g) => { let a = by.get(g); if (!a) by.set(g, (a = [])); a.push([l, g]); }, all = new Map(lines.map((l) => [l.id, l])), here = (l) => (!l.foe || l.foe === foe) && (!l.core || l.core === core || /^ult_/.test((l.triggers || [])[0]));
  for (const l of lines) if (here(l) && !l.after && !l.before) for (const g of l.triggers || [l.trigger]) file(l, g);
  yield; let every = 0;
  for (const [x, y] of pairs) { if (++every % 24 === 0) yield; const a = all.get(x), b = all.get(y); if (!a || !b || !here(a) || !here(b)) continue; const two = { ...b, id: x + '+' + y, parts: [a, b], foe: a.foe || b.foe, core: a.core || b.core, sec: a.sec + CALL.join + b.sec, punch: a.sec + CALL.join + b.punch, name: 0, subtitle: a.subtitle + ' ' + b.subtitle, need: [...(a.need || []), ...(b.need || [])] }; if (b.before || a.after) continue; for (const g of b.triggers) { if (a.name && b.role) { const w = whose(b.role, g); if (w < 0 || w !== (a.foe ? 1 : 0)) continue; } else if (a.name && !/^name_win/.test(g)) continue; file(two, g); } if (/^win_lead/.test(a.triggers[0])) file({ ...two, name: 1 }, 'name_win:me'); }
  // heat only ever rises
  const H = []; { let h = 1; for (let i = 0; i < tr.at.length; i++) { const [t, x, y] = tr.at[i], q = 1 + 1.35 * (1 - Math.min(x, y)) + 0.55 * (t / tr.end) + (Math.abs(x - y) < 0.1 && x < 0.7 ? 0.25 : 0); h = Math.max(h, q); H.push(h < 1.75 ? 1 : h < 2.35 ? 2 : 3); } } const heat = (n) => H[Math.min(H.length - 1, Math.floor(n / 12))];
  const free = (a, b, g = CALL.gap) => !cues.some((c) => a < c.end + g && b > c.at - g), before = (t) => { let p = null; for (const c of cues) if (c.at < t && (!p || c.at > p.at)) p = c; return p; };
  const named = (l, m, at) => { if (l.parts || (about(l, l.trig) !== -2 && !l.need?.includes('me1|foe1'))) return true; const p = before(at); return !!p && at - p.end < 1.2 && p.who === m.side && !/_short$/.test(p.trig); };
  const fresh = (l) => { if (l.parts ? l.parts.some((q) => used.has(q.id) || (!q.name && !fresh(q))) : used.has(l.id) || (l.whole && heard(l.id))) return false; if (l.name) return true; const t = plain(l.subtitle); return !texts.some((u) => u === t || (l.whole && t.includes(u)) || (u.length > t.length && u.includes(t))); };
  /** A line as it will be spoken in heat h: cooler takes go a little faster. */
  const dress = (l, g, h) => { const rate = 1 + CALL.rate * Math.max(0, Math.min(1, (h - l.heat) / 2)); return { ...l, trig: g, rate, sec: l.sec / rate, punch: l.punch / rate, src: l }; };
  const pick = (trigs, h, c) => { const o = []; trigs.forEach((t, k) => { for (const [l, g] of by.get(t) || []) if (fresh(l) && (!l.core || l.core === (c || core))) { const end = /^name_win/.test(g); o.push([(l.heat > h ? 1.6 : 1.4) * Math.abs(l.heat - h) + k * 2 - (l.foe || l.core ? 0.4 : 0) + (l.parts || [l]).reduce((s, q) => s + (heard(q.id) ? (q.name && !end ? 0.2 : 1.5) : 0), 0) + (l.whole ? 1 : 0) + (l.triggers ? l.triggers.indexOf(g) * 0.3 : 0) + (!l.parts ? (l.foe && l.name && /^(hit|lead)_foe/.test(g) && !cues.some((c) => c.foe) ? -4.5 : 0) : end ? (thread === 'duel' || thread === 'comeback' ? 2 : -0.6) : /^latch|^low_foe/.test(g) ? (l.parts[0].foe && !cues.some((c) => c.foe) ? -3 : -1) : /^(hit|wall|freeze)/.test(g) ? (l.parts[0].foe && !cues.some((c) => c.foe) ? -1.6 : -0.5) : 0), dress(l, g, h)]); } }); return o.sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
  const put = (l, m, at, on) => { let t = at; const h = Math.max(l.heat, heat(on ? m.n : step(at))); (l.parts || [l]).forEach((q, i, P) => { used.add(q.id); if (!q.name) texts.push(plain(q.subtitle)); const sec = q.sec / l.rate, last = i === P.length - 1, w = q.name ? (q.foe ? 1 : 0) : about(q, l.trig); cues.push({ id: q.id, trig: last ? l.trig : 'name', heat: h, rate: l.rate, at: t, end: t + sec, punch: t + q.punch / l.rate, hit: on && last ? R[m.n] : null, n: on && last ? m.n : step(t), m: m.n ?? null, who: w === -2 ? m.side : w, foe: !!q.foe, side: m.side, w: m.w, size: m.size || 0 }); t += sec + CALL.join; }); return true; };
  const good = (l, m, at) => fits(l, tr, m, step(at), step(Math.min(K, at + l.sec)), step(Math.min(K, at + l.punch)));
  yield; const M = moments(tr, thread, links).sort((a, b) => b.w - a.w), quiet = [K - CALL.breath[thread], K];
  // the finish first: silence, scream, breath, name
  const ko = M.find((m) => m.ko); let tail = K; if (ko) { const l = pick(ko.trig, 3).find((l) => good(l, ko, K)); if (l) { const at = K - l.punch + (thread === 'duel' ? 0.16 : 0); put(l, ko, at, true); quiet[1] = at; quiet[0] = Math.min(quiet[0], at - (thread === 'duel' ? 0.37 : 0.12)); tail = at + l.sec; } const w = pick([tr.win === 0 ? 'name_win:me' : 'name_win:foe'], 3)[0]; if (w) put(w, { n: end, w: 99 }, tail + CALL.name, false); }
  const barred = (a, b) => a < 0.05 || (b > quiet[0] && a < quiet[1]);
  for (const m of M) { yield; if (m.ko) continue; const T = R[m.n], L = pick(m.trig, /^ult/.test(m.trig[0]) ? 3 : heat(m.n), m.core); let ok = false;
    if (!m.after) for (const l of L) { if (l.whole && !/^ult/.test(l.trig)) continue; /* a joke comes after the blow, never on it */ const at = T - l.punch; if (l.parts && M.some((x) => x !== m && x.w >= Math.max(66, m.w - 5) && !x.done && x.from == null && R[x.n] > at - 0.05 && R[x.n] < T - 0.25)) continue; /* the name would talk over a bigger thing */ if (m.from != null && at < R[m.from] - 0.25 && !(l.sec < 1.2)) continue; if (m.both && T) continue; if (!barred(at, at + l.sec) && free(at, at + l.sec) && named(l, m, at) && good(l, m, at)) { ok = m.done = put(l, m, at, true); break; } }
    if (ok || !m.late) continue;
    for (let s = m.after || (m.wait ? 0.25 : 0.05); s <= CALL.late + (m.wait || 0) && !ok; s += 0.05) for (const l of L) { const at = T + s, b = at + l.sec, n2 = step(b); if (barred(at, b) || !free(at, b) || !named(l, m, at) || !good(l, m, at)) continue; if (m.left && tr.ev.some((e) => e.k === 'notch' && e.side === m.side && e.n > m.n && e.n <= n2)) continue; if (m.ahead && (tr.share(0, n2 / HZ) - tr.share(1, n2 / HZ)) * m.ahead < CALL.lead * 0.6) continue; if (m.ice && s + l.punch > 0.85) continue; if (m.until && b > R[m.until] - 0.05) continue; ok = put(l, m, at, false); break; } }
  // the jokes: a whole line, only where there is room for all of it, right after the thing it is about
  for (const m of [...M].sort((a, b) => a.n - b.n)) { yield; if (m.ko || m.from != null || m.after) continue; const T = R[m.n], h = heat(m.n); if (h > 2) continue; let ok = false; for (const l of pick(m.trig, h, m.core)) { if (!l.whole) continue; for (let s = 0.1; s <= 0.7 && !ok; s += 0.1) { const at = T + s, b = at + l.sec; if (!barred(at, b) && free(at, b, 0.18) && !M.some((x) => x.w >= 75 && R[x.n] > at && R[x.n] < b) && good(l, m, at)) ok = put(l, m, at, false); } if (ok) break; } }
  // fill what is still empty with what is true at that moment
  const said = () => cues.reduce((s, c) => s + Math.max(0, Math.min(c.end, K) - Math.max(0, c.at)), 0) / K, big = M.filter((m) => m.w >= 60 && !m.ko).map((m) => R[m.n]), asked = () => cues.some((c) => /question$/.test(c.trig));
  const rises = tr.ev.filter((e) => e.k === 'ult' && e.core !== 'thep').map((e) => { const x = tr.ev.find((q) => q.k === 'strike' && q.side === e.side && q.n >= e.n); return [R[e.n], R[x ? x.n : e.n], e.side, e.core]; }); // while a spirit rises only the spirit is worth a word
  for (let guard = 0; guard < 40 && said() < CALL.share; guard++) { yield; const o = [...cues].sort((a, b) => a.at - b.at), holes = []; let p = 0.1; for (const c of [...o, { at: quiet[0], end: K }]) { const z = Math.min(c.at, quiet[0]); if (z - p > 0.8) holes.push([p, z]); p = Math.max(p, c.end); } holes.sort((a, b) => b[1] - b[0] - (a[1] - a[0])); let done = false;
    for (const [a, z] of holes) { const n = step(a), U = rises.find((u) => a < u[1] - 0.05 && z > u[0] + 0.05), late = a > K * 0.62, trigs = U ? [U[2] ? 'ult_rise:foe' : 'ult_rise'] : ['clutch', late && !asked() && 'question', late && !asked() && 'ahead_question', late && !asked() && 'behind_question', 'thread:' + thread, thread === 'duel' && 'thread:duel_low', 'both_low', 'late', 'low_me', 'low_foe', 'close', 'still_me', 'still_foe'].filter(Boolean); for (const l of pick(trigs, U ? 3 : heat(n), U && U[3])) { if (!U && l.heat > heat(n) + 1) continue; if (U && (a < U[0] || z - a - l.sec < 0.3)) continue; const room = z - a - l.sec; if (room < CALL.air[0] * 2) continue; const at = a + Math.min(CALL.air[1], Math.max(CALL.air[0], room * 0.35)), b = at + l.sec; if (big.some((t) => t > at - 0.05 && t < b + CALL.hole && !cues.some((c) => c.hit && Math.abs(c.hit - t) < 0.05 && c.at > b))) continue; if (U ? b > U[1] - 0.05 : !holds(l.trig, l.foe, tr, n, step(b)) || !named(l, {}, at) || !good(l, {}, at)) continue; const lastSame = o.findLast?.((c) => c.end <= at && c.trig === l.trig); if (!U && lastSame && at - lastSame.end < 1.5) continue; put(l, { w: 20 }, at, false); done = true; break; } if (done) break; } if (!done) break; }
  cues.sort((a, b) => a.at - b.at); return { thread, cues, share: said(), K, moments: M };
}

/** Speaks a planned call against the fight as it is really shown. Knows no screen and no sound: `out.say(cue, delay)` hands a line over at most `ahead` seconds before it is due, `out.cancel()` takes it back (or fades it) when things change.
    A change of speed, a pause, a skip or an ultimate nobody foresaw: it changes to the plan for that speed or says nothing, never a line about something that did not happen. All times in seconds of a clock that stands still in a pause. */
export class Crier {
  /** plans(speed): { R, cues } once it is ready, else null. */
  constructor(tr, plans, out) { Object.assign(this, { tr, plans, out, ahead: 0.34, zero: null, lag: 0, next: 0, cues: null, speed: 0, over: false, ko: false, said: new Set(), now: null, halts: tr.ev.filter((e) => e.k === 'ult').map((e) => e.n) }); }
  /** The tops touch the bowl. */
  start(t) { this.zero = t; }
  silence(why) { if (this.over) return; this.over = true; this.why = why; if (this.cur) this.out.cancel(); this.cur = null; }
  event(e) {
    if (this.over) return; if (e.k === 'ko') { if (e.skipped) return this.silence('skipped'); if (e.step != null && Math.abs(e.step - this.tr.ev.at(-1).n) > 3) return this.silence('ended otherwise than foreseen'); this.ko = true; return; }
    if ((e.k === 'ult' || e.k === 'notch') && e.step != null && !this.tr.ev.some((x) => x.k === e.k && x.side === e.side && Math.abs(x.n - e.step) <= 2)) this.silence('not foreseen: ' + e.k);
  }
  /** Take back what has not been heard, or what runs up to a blow that is still to come. */
  back(t, sn) { const c = this.cur; if (!c) return; if (t < c.from) { this.out.cancel(); this.said.delete(c.cue.id); this.cur = null; if (this.cues?.[this.next - 1] === c.cue) this.next--; } else if (t < c.to && c.cue.hit != null && c.cue.n > sn) { this.out.cancel(); this.cur = null; } }
  hold(t, sn) { if (this.cur && t < this.cur.from) this.back(t, sn); }
  /** s: { sn: step on the screen, speed, live: this match is on the screen and still being fought } */
  tick(t, s) {
    if (this.over || this.zero == null) return; const now = t - this.zero; if (now < 0.2) s = { ...s, sn: 0 }; /* the picture may still carry the last step of the fight before */ if (s.live || this.ko) this.gone = null; else if (now > 0.5) { this.gone ??= t; if (!this.near(s.sn) || t - this.gone > 0.2) return this.silence('fight left'); } /* at the very end the knock-out may be a moment away */
    if (s.live && (s.speed !== this.speed || !this.cues)) {
      if (s.speed !== this.speed) { this.back(t, s.sn); this.cues = null; this.speed = s.speed; } const P = this.plans(s.speed), hush = this.halts.some((h) => Math.abs(s.sn - h) < 8); if (!P || hush) return; this.R = P.R; const k = Math.floor(s.sn), from = this.speed0 == null && now < 0.6 ? -1 : Math.max(P.R[k] + 0.25, this.cur && t < this.cur.to ? P.R[k] + this.cur.to - t + CALL.gap : 0); this.speed0 = s.speed;
      let l = P.cues.filter((c) => c.at > from && !this.said.has(c.id)); l = l.filter((c, i) => (c.trig === 'name' ? l[i + 1] && l[i + 1].at - c.end < 0.12 : true)); l = l.filter((c) => { const i = P.cues.indexOf(c), p = P.cues[i - 1]; return !(p && c.at - p.end < 0.1 && p.trig === 'name' && !l.includes(p)); }); this.cues = l; this.next = 0; this.lag = now - this.at(s.sn); /* where the picture is on the new clock */
    }
    if (!this.cues) { if (this.ko) this.silence('no plan in time'); return; } if (s.live && now > 0.2 && !this.halts.some((h) => Math.abs(s.sn - h) < 8)) this.lag = now - this.at(s.sn); // around a banner the picture stands still a step early or late: the step says nothing there
    for (; this.next < this.cues.length; this.next++) { const c = this.cues[this.next], d = c.at + this.lag - now; if (d > this.ahead) break; if (d < -0.05) continue; const w = Math.max(0, d); this.said.add(c.id); this.cur = { cue: c, from: t + w, to: t + w + c.end - c.at }; this.out.say(c, w); }
    if (this.next >= this.cues.length && this.ko && !(this.cur && t < this.cur.to)) { this.over = true; this.why = 'done'; }
  }
  at(sn) { const n = Math.max(0, Math.min(this.R.length - 2, sn)), k = Math.floor(n); return this.R[k] + (this.R[k + 1] - this.R[k]) * (n - k); }
  near(sn) { return sn >= this.tr.m.n - 30; }
}
