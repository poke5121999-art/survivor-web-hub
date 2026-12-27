// The Journey: one top, four chapters, a branching map (HANH-TRINH.md). Rules only; screens read run.s and call the methods below.
// Built on LRun (offers of three, links, shop, theft, story) and Run (events, charms, upgrades). Numbers: data/road.js.
// Phases: gift | map | fight | parts | lost | shop | quan | event | charm | upgrade | transmute | training | over. Everything is in run.s (plain JSON), so saving is JSON.stringify(run.s) after any call.
import { Run, rivalSpec, sellOf, tierCap } from './run.js'; import { FORMS, round, doMod, fielded, place } from './forms.js'; import { LRun, FOES, FOES2 } from './lrun.js';
import { sucOf, sucFoe, promise, LEAD, LEAD_BIG } from './suc.js'; import { lockAt } from '../sim/match.js';
import { ENC } from '../data/encounters.js'; import { BEASTS, RIVAL } from '../data/beasts.js'; import { PART } from '../data/parts.js'; import { linksOf, linkOf, verbOf, chainsOf } from '../data/verbs.js'; import { valueOf } from '../data/value.js'; import { BIG_TYPE } from '../data/types.js'; import { w as t, has } from '../data/words.js';
import { POOL24, RARE, SHARED } from '../data/road24.js'; import { PACKS, STEPS, LEAST } from '../data/roadpacks.js'; import { HEARTS, START, SPIRITS, MIX, CH, LAST_CH, LESS_K, SCORE, CHARM_POOL, GIFTS, RULE, PITY, JIT, TALES, RIVALS_MIN, BODY_OF, RUN_POOL, SHIELD_CAP, LESS_N, LAST_BOSS, THIEF, BOSS_K, DOTS } from '../data/road.js';
const BODY = { disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } }, NO_ULT = -1e6, BASE = Object.fromEntries([...FOES, ...FOES2, { rival: 'nhim', rage: 32, does: 'thorn', lock: 220, mul: 1.11, suc: 46, open: 3, ring: [{ id: 'ong-tiem', tier: 0, at: 0 }, { id: 'mong-ho', tier: 0, at: 2 }] }].filter((f) => f.rival).map((f) => [f.rival, f])), FIGHT = { dau: 1, kinh: 1, trum: 1 }, copy = (x) => JSON.parse(JSON.stringify(x));
/** Five spirits in unlock order. meta: { chap: highest chapter ever finished, row: lost runs in a row, pity: 1 once three were lost in a row }. The second one also opens by pity, so nobody is stuck. */
export const spirits = (meta = {}) => SPIRITS.map(([id, chapter, runs], i) => ({ id, open: (meta.chap || 0) >= chapter || (i === 1 ? meta.pity : (meta.runs || 0) >= runs) ? 1 : 0, need: { chapter, ...(i === 1 ? { lost: PITY, now: Math.min(PITY, meta.row || 0) } : i && { runs, now: Math.min(runs, meta.runs || 0) }) } }));
/** What a finished run (phase over) leaves behind. Returns a new meta; call once per run. `open`: spirits that are new. got: points, from: where the bar stood, packs: [[3 ids]] opened now (one a run, two after a full win). */
export function record(meta = {}, s) { const ph = s.phase, m = { runs: 0, chap: 0, row: 0, ...meta }, was = spirits(meta); if (ph.kind !== 'over') return { meta: m, open: [] }; m.runs++; if (ph.won) m.won = 1; m.last = { boss: { ...m.last?.boss, ...s.bosses }, tales: [...(s.seen || [])] }; m.chap = Math.max(m.chap, ph.won ? s.ch : s.ch - 1); m.row = ph.won ? 0 : m.row + 1; if (m.row >= PITY) m.pity = 1; const got = Math.max(LEAST, s.score), packs = []; let [n, x] = m.xp?.[s.beast] || [0, 0]; const from = x; x += got; for (let k = 0; k < (ph.won ? 2 : 1) && n < STEPS.length && x >= STEPS[n]; k++) { x -= STEPS[n]; packs.push(PACKS[s.beast][n]); n++; } if (n < STEPS.length) x = Math.min(x, STEPS[n] - 1); m.xp = { ...m.xp, [s.beast]: [n, x] }; return { got, from, packs, meta: m, open: spirits(m).filter((x, i) => x.open && !was[i].open).map((x) => x.id) }; }
/** Links whose first burst comes early in a fight. */
const EARLY = ['fume', 'same_cut', 'same_zap'];
/** Pieces a run can meet: the first 24 and what `n` opened packs hold; at most RUN_POOL of them: the 8 shared, the newest pack, the rest by lot. pick(n): a die. */
export function poolOf(beast, n = 0, pick = (k) => k - 1) { const p = PACKS[beast].slice(0, n), fresh = p.at(-1) || [], keep = [...SHARED, START[beast], ...fresh], rest = [...POOL24[beast], ...p.flat()].filter((id) => !keep.includes(id)), out = [...new Set(keep)]; if (out.length + rest.length <= RUN_POOL) return [...out, ...rest]; while (out.length < RUN_POOL && rest.length) out.push(rest.splice(pick(rest.length), 1)[0]); return out; }
/** Unlock bar of a spirit: { open: packs opened, at, need: points in the bar now, next: ids of the next pack }. meta.xp[beast] = [packs opened, points left over]. */
export function bar(meta = {}, beast) { const [n, at] = meta.xp?.[beast] || [0, 0]; return { open: n, at, need: STEPS[n] || 0, next: PACKS[beast][n] || null }; }
/** A known foe at a wanted strength: number over its head and health move together (same rule as after a loss, run/lrun.js LESS). */
export function foeAt(id, suc) { const f = BASE[id], k = suc / f.suc; return { core: 'thep', training: [], stance: 'nghieng', rage: NO_ULT, level: 1, ...BODY, ...copy(f), lock: Math.round(f.lock * k ** 1.2), suc: Math.round(suc) }; }
/** A foe of the big leagues (chapters 3 and 4) at a wanted strength: the day whose own strength is nearest, then health and number move to the mark. */
export function bigFoe(id, suc, seed) { let b = null; for (let d = 1; d <= 10; d++) { const f = rivalSpec(id, d, 1, seed), s = sucFoe(f), e = Math.abs(Math.log(s / suc)); if (!b || e < b.e) b = { e, f, s }; } const { f, s } = b, k = Math.min(1.6, Math.max(0.6, suc / s)); return { ...f, name: undefined, lock: Math.round(f.lock * k ** 1.2), suc: Math.round(suc), tri: 1, type: BIG_TYPE[id], stance: 'nghieng', rage: 20, open: 3.5 }; }

// ── map
const nodeId = (ch, row, lane) => `${ch}.${row}.${lane}`;
/** Lines from row A to row B (lanes, sorted): next row only, one lane sideways at most, never crossing, everybody has a way in and a way out. Null if these two rows do not fit. */
function wire(A, B, rnd) { const E = []; let i = 0, j = 0; for (;;) { if (B.length > 1 && A.length > 1 && Math.abs(A[i] - B[j]) > 1) return null; E.push([A[i], B[j]]); const a = i < A.length - 1, b = j < B.length - 1; if (!a && !b) return E; const k = rnd(); if (a && b) { if (k < 0.5) { i++; j++; } else if (k < 0.75) i++; else j++; } else if (a) i++; else j++; } }
/** Every path from a node to the boss, as lists of kinds. */
export function paths(rows) { const by = Object.fromEntries(rows.flat().map((n) => [n.id, n])), go = (n) => (n.to.some((id) => by[id]) ? n.to.flatMap((id) => go(by[id]).map((l) => [n.kind, ...l])) : [[n.kind]]); return rows[0].flatMap(go); }
/** Fair map: every path meets a shop and the tea house and at least `min` fights, a hard foe can always be avoided, neighbours differ. */
export function fair(rows, min = 2) { const by = Object.fromEntries(rows.flat().map((n) => [n.id, n])); return paths(rows).every((l) => l.includes('sap') && l.includes('quan') && l.filter((k) => k === 'dau' || k === 'kinh').length >= min && l.filter((k) => k === 'sap').length < 3 && l.every((k, i) => !i || k === 'dau' || k !== l[i - 1])) && rows.every((r, i) => (i ? rows[i - 1].every((n) => n.to.some((id) => by[id].kind !== 'kinh')) : r.some((n) => n.kind !== 'kinh'))) && rows.slice(1, -1).every((r) => r.length < 2 || new Set(r.map((n) => n.kind)).size > 1); }

/** Name of a foe in the language of the moment. */
export const foeName = (f) => (f.key && has(f.key) ? t(f.key) : f.rival && RIVAL[f.rival] ? RIVAL[f.rival].name : f.key ? t(f.key) : '');
/** A foe in the save carries ids only (key, rival, look). `name` is read when somebody asks for it and never written to the save, so an old save speaks the new language. */
const dress = (f) => { if (!f) return f; delete f.name; f.key ||= f.rival ? 'rv:' + f.rival : 'foe1'; return Object.defineProperty(f, 'name', { get: () => foeName(f), enumerable: false, configurable: true }); };

export class Road extends LRun {
  constructor(s) { super(s); this.dressAll(); }
  dressAll() { const s = this.s, ph = s.phase; for (const r of s.map?.rows || []) for (const n of r) if (n.foe) { dress(n.foe); dress(n.foe.second); } for (const p of [ph, ph?.fight]) if (p) { dress(p.foe); dress(p.foe?.second); dress(p.set?.main); dress(p.set?.main?.second); } for (const h of s.hist || []) if (h.key == null && h.foe != null) { delete h.foe; } }
  /** opt: { first: teaching run, packs: how many packs of this spirit are open (bar(meta, beast).open), meta: what record() returned, so that boss and tales differ from the run before } */
  static start(beast, seed = (Math.random() * 1e9) | 0, opt = {}) {
    const s = { v: 1, road: 1, lg: 1, ch: 1, seed, rs: seed >>> 0, beast: opt.first ? 'chu-tuoc' : beast, day: CH[1].day, hour: 0, gold: 0, hearts: HEARTS, income: 0, prestige: 20, wins: 0, losses: 0, level: 1, xp: 0, lockBonus: BODY_OF[opt.first ? 'chu-tuoc' : beast], rage: 0, uid: 1, n: 0, lost: 0, score: 0, ring: [], disk: null, joint: null, tip: null, launcher: null, bench: [], training: [], phase: null, hist: [], seen: [], rules: [], ...(opt.first && { first: 1 }), ...((opt.bonds ?? 1) && { bonds: 1 }), ...(opt.meta?.last && { avoid: opt.meta.last }), ...(opt.meta?.won && { won1: 1 }) };
    const r = new Road(s); s.pool = opt.pool || poolOf(s.beast, opt.packs || 0, (n) => r.int(n)); for (const z in BODY) s[z] = r.item(BODY[z].id, 0); s.tip = r.item(BEASTS[s.beast].tip, 0); if (!s.first) s.ring.push({ ...r.item(START[s.beast], 0), at: 0 }); s.map = r.makeMap(1); s.phase = { kind: 'gift', opts: r.drawGifts(opt.gift) }; return r;
  }
  static load(s) { return new Road(s); }
  /** Chapter numbers. Links have their own rule in every new run (opt.bonds: 0 = the old hidden bonus, for tests and old saves); then three pieces must be able to lie side by side, so chapter 1 opens other holes. */
  get C() { const c = CH[this.s.ch]; return this.s.bonds && c.holes3 ? { ...c, holes: c.holes3 } : c; }
  get L() { return { fights: 99, holes: this.C.holes, shop: 3, flip: 1, sell: 1, ultFrom: 0, hearts: HEARTS }; }
  get open() { return 6; }
  get bag() { return this.C.bag; }
  get owned() { const s = this.s; return [...s.ring, ...s.bench, ...['disk', 'joint', 'tip'].map((z) => s[z]).filter((x) => x && !PART[x.id].starter)]; }
  /** A piece with a tier of its own never appears below it. */
  item(id, tier) { return super.item(id, Math.max(tier, PART[id].tier || 0)); }
  get room() { return this.hole != null || this.bag > 0; }
  /** What may lie on a tray this time: rare pieces of the first pool come a third as often. */
  get shelf() { const own = this.owned, r = RARE[this.s.beast]; return this.s.pool.filter((id) => !r.includes(id) || own.some((x) => x.id === id) || this.rnd() < 0.34); }
  newT() { return this.s.ch > 1 ? this.newTier() : 0; }
  oddT() { return this.s.ch > 1 ? Math.min(3, this.newTier() + 1) : 1; }
  /** Holes a piece may start from today (its size counts). */
  get free() { const o = this.occupied(); return this.C.holes.filter((a) => !o[a]); }
  /** The chain this piece would stand in at hole `at`: { k, size, at, big, rule, was }, was = longest chain of that link it extends (0: a new link). Null: no link there. */
  chainAt(it, at) { const rest = this.s.ring.filter((x) => x.uid !== it.uid && !(this.under({ id: it.id }, at) || []).includes(x)), c = chainsOf([...rest, { id: it.id, at }]).filter((q) => q.at.includes(at)).sort((a, b) => b.size - a.size || b.rule - a.rule)[0]; if (!c) return null; const old = chainsOf(rest).filter((q) => q.k === c.k && q.at.some((h) => c.at.includes(h)))[0]; return { ...c, was: old?.size || 0 }; }
  /** Offers know which link they would make or grow with today's ring (also when the ring is full and one piece must go), so two of three can point in different directions (LRun.set3). */
  cands(n) {
    const l = super.cands(n); if (!this.s.bonds) return l; const own = (id) => this.owned.find((x) => x.id === id), dir = new Set(); for (const x of l) { const c = this.lkOf(x.id, 1); if (c) { x.lk = c.k; if (c.size > 2 && !own(x.id)) x.grow = 1; dir.add(c.k); if (!own(x.id)) x.why.join = 1; } }
    { let g = l.some((x) => x.grow); const q = this.shelf.filter((id) => !own(id) && PART[id].slot === 'ring').map((id) => [this.rnd(), id]).sort((a, b) => a[0] - b[0]); for (const [, id] of q) { if (dir.size > 2 && g) break; const c = this.lkOf(id, 1), w = c && c.size > 2; if (c && ((w && !g) || (dir.size < 3 && !dir.has(c.k)))) { dir.add(c.k); if (w) g = true; l.push({ id, tier: this.newT(), why: { link: 1, join: 1 }, lk: c.k, ...(w && { grow: 1 }) }); } } } return l;
  }
  /** The link this piece would make or grow on today's ring, or null. all: the whole chain, not only its name. */
  lkOf(id, all) { const c = this.lkOf0(id); return all ? c : c?.k || null; }
  lkOf0(id) { const own = this.s.ring.find((y) => y.id === id); if (own) return chainsOf(this.s.ring).find((q) => q.at.includes(own.at)) || null; const at = this.bestHole({ id }) ?? this.swapHole({ id, tier: 0 })?.at; return at == null ? null : this.chainAt({ id }, at); }
  /** Very first run, no link worn yet: a normal reward holds exactly one piece that makes the first link, one of those that fire early. phase.first1 = its index in opts. */
  get teach() { const s = this.s; return !!(s.first && s.bonds && s.ch === 1 && s.ring.length && !chainsOf(s.ring).length); }
  one(l) { const j = l.filter((x) => x.lk), e = j.filter((x) => EARLY.includes(x.lk)), k = (e.length ? e : j).reduce((a, b) => (a && a.tier <= b.tier ? a : b), null); return k ? l.filter((x) => !x.lk || x === k) : l; }
  recast(l) { const ph = this.s.phase, t = ph.kind === 'parts' && !ph.mercy && !ph.boss && this.teach, ok = super.recast(t ? this.one(l) : l); if (t) this.pin1(); return ok; }
  /** Makes sure of it, also when nobody weighed the offer. */
  pin1() {
    const s = this.s, ph = s.phase, l = this.cands(s.n + 1), at = ph.opts.map((x, i) => (this.lkOf(x.id) ? i : -1)).filter((i) => i >= 0);
    if (!at.length) { const x = this.one(l).find((y) => y.lk), i = ph.opts.length - 1; if (!x) return; ph.opts[i] = this.item(x.id, x.tier); if (ph.win) ph.win[i] = 0.5; at.push(i); }
    for (const i of at.slice(1)) { const x = l.find((y) => !y.lk && !ph.opts.some((z) => z.id === y.id)); if (x) { ph.opts[i] = this.item(x.id, x.tier); if (ph.win) ph.win[i] = 0.5; } } ph.first1 = at[0];
  }
  /** How good a hole is for links: a third in a row counts more than a new pair. */
  pull(it, at) { if (!this.s.bonds) return this.linksAt(it, at).length; const c = this.chainAt(it, at); return this.linksAt(it, at).length + (c ? (c.big ? 2 : 0) + c.rule : 0); }
  bestHole(it) { let b = null, n = -1; for (const at of this.free) { if (!this.canPlace(it, at)) continue; const k = this.pull(it, at); if (k > n) { b = at; n = k; } } return b; }
  /** Ring pieces that would have to make room for `it` at hole `at`. Null if it never fits there. */
  under(it, at) { if (!this.canPlace(it, at, null, 1)) return null; const o = this.occupied(it), l = []; for (let i = 0; i < PART[it.id].size; i++) { const x = o[(at + i) % 6]; if (x && !l.includes(x)) l.push(x); } return l; }
  /** Where a new piece costs least when the ring is full: { at, out: [pieces that go to the chest] }, or null. */
  swapHole(it) { let b = null; for (const at of this.C.holes) { const out = this.under(it, at); if (!out) continue; const c = out.reduce((a, x) => a + valueOf(x, x.tier, this.s.ch), 0) - 4 * this.linksAt(it, at).length; if (!b || c < b.c) b = { at, out, c }; } return b && { at: b.at, out: b.out }; }
  /** Put a piece that is not on the ring at hole `at`; what lies there goes to the chest. */
  wear(it, at) { const s = this.s, out = this.under(it, at); if (!out) return { ok: false }; const inBag = s.bench.includes(it) ? 1 : 0; if (out.length && s.bench.length - inBag + out.length > this.bag) return { ok: false, bag: 1 }; s.bench = s.bench.filter((x) => x !== it); for (const x of out) { s.ring.splice(s.ring.indexOf(x), 1); delete x.at; s.bench.push(x); } it.at = at; s.ring.push(it); this.say('place', { it, loc: { zone: 'ring', at } }); return { ok: true, it, at, out: out.map((x) => x.uid) }; }
  /** Move on the ring; on a taken hole the two trade places if both fit. */
  shift(from, to) { const r = this.s.ring, a = r.find((x) => x.at === from), l = a && from !== to ? this.under(a, to) : null; if (!l || l.length > 1 || this.s.phase.kind === 'over') return false; if (!l.length) { a.at = to; return true; } const b = l[0], was = b.at; a.at = to; b.at = -9; const o = this.occupied(b); b.at = from; for (let i = 0; i < PART[b.id].size; i++) if (o[(from + i) % 6] || !this.C.holes.includes((from + i) % 6)) { a.at = from; b.at = was; return false; } return true; }
  /** Chest to ring and back. */
  swap(uid, at) { const it = this.s.bench.find((x) => x.uid === uid); if (!it || this.busy) return { ok: false }; const h = at ?? this.bestHole(it) ?? this.swapHole(it)?.at; return h == null ? { ok: false } : this.wear(it, h); }
  stow(uid) { const s = this.s, it = s.ring.find((x) => x.uid === uid); if (!it || this.busy) return { ok: false }; if (s.bench.length >= this.bag) return { ok: false, bag: 1 }; s.ring.splice(s.ring.indexOf(it), 1); delete it.at; s.bench.push(it); return { ok: true }; }
  get busy() { return !!this.s.phase.set || this.s.phase.kind === 'mod' || this.s.phase.kind === 'over'; }
  /** Take a piece that was won or bought: merge with its twin, else hole `at`, 'bench' = chest, nothing = best free hole, else the swap that costs least. */
  gainPart(it, at) {
    const s = this.s, z = PART[it.id].slot; it.tier = Math.max(it.tier, PART[it.id].tier || 0); const h = this.heir(it); if (!h && BODY[z]) { const old = s[z], sold = sellOf(old); s[z] = it; s.gold += sold; this.say('place', { it, loc: { zone: z } }); return { ok: true, it, at: null, body: z, sold }; } if (h) { const a = h.it.at ?? null /* món trong túi không có lỗ */, r = this.receive(it); return { ...r, at: a }; } if (at === 'bench') { if (s.bench.length >= this.bag) return { ok: false, bag: 1 }; s.bench.push(it); return { ok: true, it }; }
    at ??= this.bestHole(it) ?? (this.bag ? this.swapHole(it)?.at : null); if (at == null) return { ok: false, full: 1, why: t('full') }; if (!this.bag && this.under(it, at)?.length) return { ok: false, full: 1, why: t('full') }; return this.wear(it, at);
  }
  trial(c, n) {
    const q = Road.load(copy(this.s)), foe = this.foeSpec(n), it = { id: c.id, tier: c.tier, uid: -1 }, h = q.heir(it); q.s.n = n; q.s.phase = { kind: 'map' }; if (h) h.it.tier = Math.min(3, h.it.tier === c.tier ? c.tier + 1 : c.tier); else { const r = q.gainPart(it); if (!r.ok) { const w = q.swapHole(it); if (!w || !q.bag) return null; q.s.bench.length = 0; if (!q.wear(it, w.at).ok) return null; } } q.s.phase = { kind: 'fight', foe }; return { me: q.spec(), foe };
  }
  canPlace(it, at, skip, any) { const o = any ? [] : this.occupied(skip), h = this.C.holes; for (let i = 0; i < PART[it.id].size; i++) { const k = (at + i) % 6; if (!h.includes(k) || o[k]) return false; } return at >= 0; }
  freeAt(it, skip) { return this.C.holes.find((a) => this.canPlace(it, a, skip)) ?? -1; }
  has(rule) { return this.s.rules.includes(rule); }

  // ── starting gift
  /** want: tools ask for one gift by name. */
  drawGifts(want) {
    const s = this.s, mine = s.ring[0]; if (s.first) return ['nanh-than', 'mong-ho'].map((id) => ({ id: 'first', key: 'gift_first_' + verbOf(id), kind: 'piece', it: this.item(id, 0), at: 0 }));
    const l = GIFTS.filter((g) => g.id !== want), out = GIFTS.filter((g) => g.id === want); while (out.length < 3) { const g = l.splice(this.int(l.length), 1)[0]; if (out.filter((x) => x.kind === g.kind).length > (g.kind === 'piece' ? 0 : 1)) continue; out.push(g); }
    const one = (l) => l[this.int(l.length)], other = s.pool.filter((id) => id !== mine.id), fit = other.filter((id) => linkOf(verbOf(id), verbOf(mine.id)));
    return out.map(({ id, kind, tier = 0, pair, up, n, pool, rule, cost }) => { const g = { id, key: 'gift_' + id, kind, ...(cost && { cost, costKey: 'gift_cost_' + cost, lose: cost === 'lock' ? -RULE.loan : 1 }) };
      if (kind === 'gold') return { ...g, n }; if (kind === 'charm') return { ...g, ...(n && { n }), charm: one(CHARM_POOL[pool]), uid: mine.uid, it: copy(mine) }; if (kind === 'rule') return { ...g, rule, n: { lock: RULE.lock, rage: RULE.rage, tip: RULE.tip, hunter: RULE.hunter[1] }[rule] || 0 };
      if (up) return { ...g, up: 1, it: { ...copy(mine), tier: 1 }, at: 0, uid: mine.uid }; const it = this.item(one(pair && fit.length ? fit : other), tier), at = this.bestHole(it); return { ...g, it, at, ...(pair && { its: [copy(mine), it], link: this.linksAt(it, at)[0] || null }) }; });
  }
  get gifts() { return this.s.phase.kind === 'gift' ? this.s.phase.opts : []; }
  take(i) {
    const s = this.s, g = this.gifts[i]; if (!g) return { ok: false }; s.gift = g.id; if (g.cost === 'heart') s.hearts--; if (g.cost === 'lock') s.lockBonus -= g.lose;
    if (g.kind === 'gold') s.gold += g.n; else if (g.kind === 'charm') { this.addCharm(this.find(g.uid).it, g.charm); s.gold += g.n || 0; } else if (g.kind === 'rule') { s.rules.push(g.rule); if (g.rule === 'lock') s.lockBonus += RULE.lock; if (g.rule === 'rage') s.rage0 = RULE.rage; } else if (g.up) this.find(g.uid).it.tier = 1; else this.receive(g.it, { zone: 'ring', at: g.at });
    this.toMap(); return { ok: true };
  }

  // ── map
  get map() { return this.s.map; }
  get next() { const m = this.s.map; return this.s.phase.kind !== 'map' ? [] : m.at ? this.node(m.at).to : m.rows[0].map((n) => n.id); }
  node(id) { for (const r of this.s.map.rows) for (const n of r) if (n.id === id) return n; return null; }
  get here() { return this.s.map.at && this.node(this.s.map.at); }
  makeMap(ch) {
    const s = this.s, C = { ...CH[ch], ...(s.first && CH[ch].first) }, last = C.rows - 1, rnd = () => this.rnd(), roll = (row) => { for (;;) { let k = this.rnd() * Object.values(MIX).reduce((a, b) => a + b, 0); for (const [id, w] of Object.entries(MIX)) if ((k -= w) < 0) { if ((id === 'kinh' && row < 2) || (id === 'quan' && (row < 2 || row === last - 1))) break; return id; } } }; let rows = null;
    if (s.first && ch === 1) rows = [[1, 'dau']].map((x) => [x]).concat([[[0, 'dau'], [2, 'dau']], [[1, 'sap']], [[0, 'dau'], [2, 'la']], [[1, 'quan']]]).map((r, i) => r.map(([lane, kind]) => ({ id: nodeId(ch, i, lane), row: i, lane, kind, to: [] })));
    for (let g = 0; !rows && g < 40000; g++) {
      const q = Array.from({ length: C.rows }, (_, i) => { const n = i === 0 ? 2 + this.int(2) : i === last ? 1 + this.int(2) : 2 + this.int(2), l = [0, 1, 2]; while (l.length > n) l.splice(this.int(l.length), 1); return l.map((lane) => ({ id: nodeId(ch, i, lane), row: i, lane, kind: i === 0 ? 'dau' : i === last ? 'quan' : roll(i), to: [] })); });
      let ok = 1; for (let i = 0; ok && i < last; i++) { const E = wire(q[i].map((n) => n.lane), q[i + 1].map((n) => n.lane), rnd); if (!E) ok = 0; else for (const [a, b] of E) q[i].find((n) => n.lane === a).to.push(nodeId(ch, i + 1, b)); } if (!ok || !fair(q)) continue; rows = q; { let k = q.flat().filter((n) => n.kind === 'kinh').length; const l = q.slice(2).flat().filter((n) => n.kind === 'dau'); while (k < RIVALS_MIN && l.length) { const n = l.splice(this.int(l.length), 1)[0]; n.kind = 'kinh'; if (fair(q)) k++; else n.kind = 'dau'; } }
    }
    if (s.first && ch === 1) rows.forEach((r, i) => { const b = rows[i + 1]; if (b) for (const n of r) n.to = b.map((x) => x.id); });
    const boss = { id: nodeId(ch, C.rows, 1), row: rows.length, lane: 1, kind: 'trum', to: [] }; for (const n of rows.at(-1)) n.to = [boss.id]; rows.push([boss]); (s.bosses ||= {}); let last2 = [];
    const teach = { '1.0.1': 'nap-keng', '1.1.0': 'banh-bao', '1.1.2': 'vit-vang', '1.3.0': 'ga-choi' }, evs = C.ev.filter((id) => !s.seen.includes(id) && !s.avoid?.tales?.includes(id));
    for (const r of rows) { const used = []; let u = this.rnd(); for (const n of r) { const base = C.suc[Math.min(n.row, C.suc.length - 1)]; if (n.kind === 'la') n.enc = s.first && ch === 1 ? 'hop-qua' : evs.splice(this.int(evs.length), 1)[0] || C.ev.filter((id) => !s.seen.includes(id))[0] || C.ev[0]; if (!FIGHT[n.kind]) continue;
      if (n.kind === 'trum') n.foe = this.bossOf(ch, C); else if (s.first && teach[n.id] === 'nap-keng') n.foe = { ...foeAt('banh-bao', 20), rival: undefined, look: 'nap-keng', does: undefined, ring: [{ id: 'nanh-than', tier: 0, at: 0 }], lock: 60, open: 2.5, mul: 0.8 };
      else { const l = (n.kind === 'kinh' ? C.hard : C.dau), free = l.filter((id) => !used.includes(id) && !last2.includes(id)), id = (s.first && teach[n.id]) || (free.length ? free : l.filter((id) => !used.includes(id)))[this.int((free.length ? free : l.filter((id) => !used.includes(id))).length)] || l[0]; used.push(id); n.foe = (ch > 2 ? bigFoe : foeAt)(id, base * (n.kind === 'kinh' ? C.kinh : s.first || !n.row ? 1 : 1 + JIT * (2 * u - 1)), ch > 2 ? this.int(1e9) : 0); u = 1 - u; }
      dress(n.foe); } last2 = used; }
    s.bosses[ch] = boss.foe.rival; return { ch, rows, at: null, done: [] };
  }
  /** The boss of a chapter, drawn when the map is made. */
  bossOf(ch, C = CH[ch]) { const s = this.s, l = C.bosses, free = l.filter((id) => id !== s.avoid?.boss?.[ch]), id = (s.first && ch === 1) || (ch === LAST_CH && !s.won1) ? l[0] : free[this.int(free.length)]; return this.bossFoe(ch, id, C); }
  bossFoe(ch, id, C = CH[ch]) { const k = BOSS_K[id] || 1, f = BASE[id] && ch < 3 ? foeAt(id, C.trum * k) : bigFoe(id, C.trum * k, 7); if (ch === LAST_CH && id !== LAST_BOSS) f.second = dress(bigFoe(LAST_BOSS, C.trum * (BOSS_K[LAST_BOSS] || 1) * 0.9, 7)); return f; }
  toMap() { this.s.phase = { kind: 'map' }; }
  /** Step onto the next node. */
  go(id) {
    const s = this.s; if (!this.next.includes(id)) return { ok: false }; if (s.map.at && !s.map.done.includes(s.map.at)) s.map.done.push(s.map.at); s.map.at = id; const n = this.node(id); s.score += SCORE.row; delete s.lnk;
    if (FIGHT[n.kind]) this.toFight(); else { s.map.done.push(id); if (n.kind === 'sap') { s.phase = { kind: 'shop', id: 'hem', stock: this.stock3(), rerolls: 0 }; this.weigh(s.n); } else if (n.kind === 'quan') s.phase = this.quan(); else if (n.kind === 'ruong') { const c = CHARM_POOL.common; s.phase = { kind: 'charm', opts: [c[this.int(c.length)]], chest: 1 }; } else { s.phase = { kind: 'event', id: n.enc }; s.seen.push(n.enc); } }
    return { ok: true, kind: n.kind };
  }

  // ── foes. n > s.n (a reward screen asks about the coming fight) or nothing to fight here: the nearest foe ahead
  get ahead() { const m = this.s.map; let l = m.at ? this.node(m.at).to : m.rows[0].map((n) => n.id); while (l.length) { const q = l.map((id) => this.node(id)), f = q.find((n) => FIGHT[n.kind]); if (f) return f; l = q.flatMap((n) => n.to); } return this.node(m.rows.at(-1)[0].id); }
  /** The foe on a node as he would stand there today, and my top against him: for the chance bar on hover. */
  foeOf(node) { return this.foeSpec(0, node); }
  specFor(node) { const s = this.s, q = s.phase; s.phase = { kind: 'fight', foe: this.foeOf(node) }; try { return this.spec(); } finally { s.phase = q; } }
  foeSpec(at = this.s.n, node = null) { const s = this.s, h = this.here, n = node || (h && FIGHT[h.kind] && !s.map.done.includes(h.id) && at <= s.n ? h : this.ahead), k = (n.kind === 'trum' ? LESS_K : LESS_N) ** (s.map.tries?.[n.id] || 0) * (n.kind === 'kinh' && this.has('hunter') ? RULE.hunter[0] : 1); return dress({ ...copy(n.foe), lock: Math.round(n.foe.lock * k ** 1.2), suc: Math.round(n.foe.suc * k), ...(s.taken && n.kind === 'trum' && { paw: { id: s.taken.id, tier: s.taken.tier } }) }); }
  get nextFoe() { return this.foeSpec(); }
  toFight() { this.s.phase = { kind: 'fight', pvp: 0, n: this.s.n, node: this.s.map.at, foe: this.foeSpec() }; }
  fightSeed() { const s = this.s; let h = s.seed ^ (s.lost * 104729); for (const c of s.map.at || '') h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ ((s.phase.set?.g || 0) * 15485863)) >>> 0; }
  /** Rule of this chapter's boss: 3 the blackboard, 4 the second top (run/forms.js). */
  get form() { return { 3: FORMS[3], 4: FORMS[4] }[this.s.ch] || null; }
  mod(i, at) { const r = doMod(this, i, at); this.dressAll(); return r; }
  move(uid, loc, at) { return typeof loc === 'string' ? place(this, uid, loc, at) : super.move(uid, loc); }
  spec(extra = {}) { return fielded(this, () => this.spec0(extra)); }
  spec0(extra) { const s = this.s, q = Run.prototype.spec.call(this, { stance: 'nghieng', ...extra }), f = s.phase.foe; q.auto = 1; q.open = f?.open; q.hw = s.ch === 1 ? 1 : 0.85; q.links = linksOf(q.ring); if (s.bonds) { q.bonds = 1; q.shieldCap = SHIELD_CAP; const at = this.C.lone; if (at != null && q.ring.some((x) => x.at === at)) q.lone = at; } q.nofall = Math.min(2, s.ch); q.steady = 1; [q.burnK, q.poisonK] = DOTS[s.ch]; if (s.ch === 1) { q.cling = 1; q.nocut = 1; } q.rage = Math.min(90, (s.ch === 1 ? 50 : 20) + (s.rage0 || 0) + s.rage); if (f?.suc) Object.assign(q, promise(q, f, s.ch > 2 ? LEAD_BIG : LEAD)); return q; }

  // ── offers: LRun's three, from this run's pool
  offer(k, dup, tier, n) { return super.offer(k, dup, tier || (() => this.newTier()), n); }
  newTier() { const o = this.C.tier; let k = this.rnd(); for (let i = o.length - 1; i > 0; i--) if ((k -= o[i]) < 0) return i; return 0; }
  stock3() { return this.offer(3, this.rnd() < 0.6).map((it) => ({ it, cost: this.price(it) })); }
  rollPart(filter, { boost = 0, not = [] } = {}) { const own = (id) => this.owned.find((x) => x.id === id), ok = this.s.pool.filter((id) => !not.includes(id) && (own(id) ? own(id).tier < 3 : this.room)), l = ok.filter((id) => filter(PART[id])), q = l.length ? l : ok, id = q[this.int(q.length)] || this.s.ring[0]?.id || 'nanh-than'; return this.item(id, Math.min(3, Math.max(own(id)?.tier ?? 0, this.newTier()) + boost)); }

  // ── a fight is over
  finish(res) {
    const s = this.s, ph = s.phase, n = this.here, sum = ph.kind === 'fight' && n.kind === 'trum' && this.form ? round(this, res) : null; if (ph.kind !== 'fight') return { ok: false, why: t('noFight') }; if (sum?.more) { this.dressAll(); return { ...sum.out, node: n.kind }; } if (sum) res = { ...res, win: sum.win }; const won = res.win === 0; s.hist.push({ n: s.n, won, how: res.how, key: ph.foe.key, node: n.id, kind: n.kind }); s.dmg = (s.dmg || 0) + (res.total?.[0] || 0);
    { const b = (s.by ||= {}), put = (k, v) => { if (k && v > 0) b[k] = Math.round((b[k] || 0) + v); }; for (const p of res.parts?.[0] || []) put({ burn: 'burn', poison: 'poison' }[p.id] || (p.slot === 'ring' && verbOf(p.id)), p.dmg); for (const p of res.guard?.[0] || []) put(verbOf(p.id) === 'shield' && 'shield', p.arm); }
    const why = this.story(res, ph.foe, won), out = { ok: true, won, why, node: n.kind, ...(sum && { set: sum.out.set }), ...(res.bonds && { bonds: res.bonds[0] }) }, C = this.C; if (res.bonds) why.bonds = res.bonds[0];
    if (!won) {
      s.losses++; s.lost++; (s.map.tries ||= {})[n.id] = (s.map.tries[n.id] || 0) + 1; if (this.has('save') && !s.saved) { s.saved = 1; out.saved = 1; } else { s.hearts--; out.heart = 1; } if (s.hearts <= 0) return this.end(0, out);
      if (n.kind === 'trum' && ph.foe.rival === THIEF && !s.taken && s.ring.length > 1) { const x = [...s.ring].sort((a, b) => sucOf(a) - sucOf(b))[0]; s.ring.splice(s.ring.indexOf(x), 1); s.taken = { ...x }; out.taken = 1; }
      const opts = n.kind === 'trum' ? this.after(2) : []; /* only a boss hands out a consolation piece: elsewhere a lost fight costs a heart and the reward, so the way one picks matters */ s.phase = opts.length ? { kind: 'parts', loot: 1, opts, mercy: 1, ...(out.taken && { taken: 1 }), why } : this.lostPhase(); if (opts.length) this.weigh(s.n); return out;
    }
    s.wins++; s.map.done.push(n.id); s.score += SCORE[n.kind] * (n.kind === 'trum' ? s.ch : 1); if (s.taken) { const at = this.free[0] ?? [2, 5].find((a) => !this.occupied()[a]); if (at != null) { s.ring.push({ ...s.taken, at }); s.back = 1; } s.taken = null; }
    const g = C.gold[{ dau: 0, kinh: 1, trum: 2 }[n.kind]] + (this.has('tip') ? RULE.tip : 0) + (n.kind === 'kinh' && this.has('hunter') ? RULE.hunter[1] : 0); s.gold += g; out.gold = g; if (n.kind === 'trum') { if (s.ch >= LAST_CH || !CH[s.ch + 1]) return this.end(1, out); if (s.hearts < HEARTS) { s.hearts++; out.mend = 1; } out.chapter = s.ch; }
    if (n.kind === 'kinh') s.due = 'charm'; const opts = this.offer(3 + (this.has('wide') ? 1 : 0), this.rnd() < 0.5, n.kind === 'trum' ? () => C.prize : n.kind === 'kinh' ? () => this.oddT() : undefined, s.n + 1); if (!opts.length) { this.onDone(); return out; } s.phase = { kind: 'parts', loot: 1, opts, why, ...(n.kind === 'trum' && { boss: 1 }) }; if (n.kind !== 'trum') { if (this.teach) this.pin1(); this.weigh(s.n + 1); } return out;
  }
  end(won, out) { const s = this.s; s.score += s.hearts * SCORE.heart * (won ? 1 : 0) + (won ? SCORE.win : 0); s.phase = { kind: 'over', won, ch: s.ch, score: s.score }; return { ...out, over: 1 }; }
  /** Reward taken: what is still owed, then the next chapter or the map. */
  onDone() { const s = this.s, n = this.here; if (s.due === 'charm') { delete s.due; const l = [...CHARM_POOL.rare], o = []; while (o.length < 3 && l.length) o.push(l.splice(this.int(l.length), 1)[0]); s.phase = { kind: 'charm', opts: o, rare: 1 }; return; } if (n?.kind === 'trum' && s.map.done.includes(n.id)) { s.ch++; s.lg = s.ch; s.day = this.C.day; s.level = this.C.lvl; s.lockBonus += this.C.lock + Math.round(BODY_OF[s.beast] * (lockAt(this.C.lvl) - lockAt(CH[s.ch - 1].lvl)) / lockAt(1)); /* the spirit's own health grows with the rest */ s.map = this.makeMap(s.ch); } this.toMap(); }
  endHour() { this.onDone(); }
  /** less: by how many percent the foe has weakened since the fight just lost (the whole of it, number and health). */
  lostPhase() { const b = this.here.kind === 'trum'; return { kind: 'lost', on: b ? 0 : 1, less: Math.round(100 * (1 - (b ? LESS_K : LESS_N))) }; }
  /** For the lost screen: the second try as it stands now. Ask again after moving pieces and hand { me, foe } to run/odds.js. total: percent below the foe's first strength. */
  get retry() { if (this.s.phase.kind !== 'lost') return null; const n = this.here, foe = this.foeOf(n); return { less: this.s.phase.less, total: Math.round(100 * (1 - (1 - this.s.phase.less / 100) ** (this.s.map.tries?.[n.id] || 0))), foe, me: this.specFor(n) }; }
  /** parts: piece i (hole optional), -1 passes. charm: { uid, charm } or -1. upgrade, transmute: uid. training: i. */
  pick(i, hole) {
    const s = this.s, ph = s.phase; if (ph.kind === 'transmute' && i !== -1) { const x = this.metal.find((y) => y.uid === i); if (!x || !this.morph(x)) return { ok: false }; this.onDone(); return { ok: true, it: x }; } if (ph.kind === 'upgrade' && i !== -1 && !this.metal.some((x) => x.uid === i)) return { ok: false }; if (ph.kind !== 'parts') return Run.prototype.pick.call(this, i); if (i < 0) { if (ph.mercy) s.phase = this.lostPhase(); else { if (ph.loot) s.n++; this.onDone(); } return { ok: true }; } const it = ph.opts?.[i]; if (!it) return { ok: false, why: t('noPick') };
    const r = this.gainPart(it, hole); if (!r.ok) return r; if (ph.mercy) s.phase = this.lostPhase(); else { if (ph.loot) s.n++; if (ph.then) s.phase = ph.then; else this.onDone(); } return { ...r, it: r.merged || it, from: it };
  }
  skip() { return this.s.phase.kind === 'parts' ? this.pick(-1) : { ok: false }; }
  buy(i, hole) {
    const s = this.s, x = s.phase.kind === 'shop' && s.phase.stock?.[i]; if (!x || x.sold || s.gold < x.cost) return { ok: false }; const h = this.heir(x.it), prev = h && { ...h.it }, r = this.gainPart(x.it, hole); if (!r.ok) return r; s.gold -= x.cost; x.sold = 1; return { ...r, it: r.merged || x.it, from: x.it, ...(prev && { prev }) };
  }
  /** Teachers come later; until then a lesson is worth coins. */
  offerTraining(...a) { return this.C.skill ? super.offerTraining(...a) : this.gain({ gold: 5 }); }
  /** After a lost fight: the same foe again, or on without the reward. */
  again() { if (this.s.phase.kind !== 'lost') return { ok: false }; this.toFight(); return { ok: true }; }
  onward() { const s = this.s; if (s.phase.kind !== 'lost' || !s.phase.on) return { ok: false }; s.map.done.push(s.map.at); this.toMap(); return { ok: true }; }

  // ── odd tales: keys only. Texts: ev_<id>, ev_<id>_t, then ev_<id>_<i> and ev_<id>_<i>_t for each answer
  get event() { const s = this.s, ph = s.phase; if (ph.kind !== 'event') return null; const k = 'ev_' + ph.id, T = TALES[ph.id]; if (T) return { id: ph.id, key: k, art: T.art, opts: T.opts(this).map((o, i) => ({ key: `${k}_${i}`, cost: o.cost || 0, ok: (o.cost || 0) <= s.gold && !o.off ? 1 : 0, ...(o.n && { n: o.n }), ...(o.m && { m: o.m }), ...(o.it && { it: o.it }), ...(o.it2 && { it2: o.it2 }) })) }; return { id: ph.id, key: k, art: ENC[ph.id].art, opts: ENC[ph.id].options(this).map((o, i) => ({ key: `${k}_${i}`, cost: o.cost || 0, ok: (o.cost || 0) <= s.gold ? 1 : 0, ...(/\+(\d+)/.test(o.text) && { n: +/\+(\d+)/.exec(o.text)[1] }) })) }; }
  pickEvent(i) { const s = this.s, e = this.event, T = e && TALES[e.id]; if (!T) return super.pickEvent(i); const o = e.opts[i]; if (!o?.ok) return { ok: false }; s.gold -= o.cost; const r = T.do(this, i); if (r?.phase) s.phase = r.phase; else this.toMap(); return { ok: true, got: r?.got }; }
  /** No levels in the Journey. */
  addXp() {}
  /** The ring piece worth least, and most: the ones a tale takes or raises (named in its text). lose: gone from the ring. */
  get weakest() { return [...this.s.ring].sort((a, b) => valueOf(a, a.tier, this.s.ch) - valueOf(b, b.tier, this.s.ch))[0]; }
  get best() { return [...this.s.ring].sort((a, b) => valueOf(b, b.tier, this.s.ch) - valueOf(a, a.tier, this.s.ch))[0]; }
  lose(x) { const s = this.s; if (x) s.ring.splice(s.ring.indexOf(x), 1); return x; }
  /** What a smith can work on: the ring and the chest, never disk, joint or tip. An `upgrade` or `transmute` phase opens only if something can be chosen; otherwise the price comes back with a little on top. */
  get metal() { return [...this.s.ring, ...this.s.bench]; }
  others(it) { const own = this.owned; return this.s.pool.filter((id) => PART[id].slot === 'ring' && PART[id].size === PART[it.id].size && !own.some((x) => x.id === id)); }
  canPick(k) { return this.metal.some((x) => (k === 'upgrade' ? x.tier < tierCap(this.s.day) : this.others(x).length)); }
  offerUpgrade() { return this.canPick('upgrade') ? { phase: { kind: 'upgrade' } } : this.gain({ gold: 6 + Math.min(9, this.s.day) }); }
  offerTransmute() { return this.canPick('transmute') ? { phase: { kind: 'transmute' } } : this.gain({ gold: 4 }); }
  /** Another piece of this run's pool, same size, one tier up; never one that is already worn. */
  morph(it) { const l = this.others(it); if (!l.length) return false; it.id = l[this.int(l.length)]; it.tier = Math.min(3, it.tier + 1); this.say('merge', { it, loc: this.find(it.uid).loc }); return true; }
  /** Storms and smiths of the Journey only touch ring pieces. */
  upgradeRandom(n) { const l = this.s.ring.filter((x) => x.tier < 3), up = []; for (let i = 0; i < n && l.length; i++) { const it = l.splice(this.int(l.length), 1)[0]; it.tier++; up.push(it); this.say('merge', { it, loc: { zone: 'ring', at: it.at } }); } return { got: { up } }; }

  // ── tea house: mend a heart or raise a piece one tier (both with the gift `tea`)
  quan(did = {}) { const s = this.s; return { kind: 'quan', heal: s.hearts < HEARTS && !did.heal ? 1 : 0, up: did.up ? [] : this.metal.filter((x) => x.tier < 3).map((x) => x.uid), did }; }
  tea(k) { const s = this.s, did = { ...s.phase.did, [k]: 1 }, q = this.quan(did); if (this.has('tea') && (q.heal || q.up.length) && !(did.heal && did.up)) s.phase = q; else this.toMap(); return { ok: true }; }
  heal() { const s = this.s; if (s.phase.kind !== 'quan' || !s.phase.heal) return { ok: false }; s.hearts++; return this.tea('heal'); }
  upgrade(uid) { const s = this.s, x = s.phase.kind === 'quan' && s.phase.up.includes(uid) && this.owned.find((y) => y.uid === uid); if (!x) return { ok: false }; x.tier++; this.say('merge', { it: x, loc: this.find(uid).loc }); return this.tea('up'); }
  leave() { if (!['shop', 'quan', 'event'].includes(this.s.phase.kind)) return { ok: false, why: t('noLeave') }; this.toMap(); return { ok: true }; }
  get canFlip() { return this.s.phase.kind === 'shop' && this.s.gold >= 1; }
}
{ const w = Run.leagueWrap, o = Run.wrap; Run.leagueWrap = (s) => (s.road ? new Road(s) : w(s)); Run.wrap = (s) => (s.road ? new Road(s) : o(s)); }
