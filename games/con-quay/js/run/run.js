// Một lượt chơi: ngày, giờ, sạp, sự kiện, lên cấp, đấu quay dị, đấu bóng người chơi. Thuần dữ liệu, không DOM; mọi thay đổi đi qua lệnh.
// `s` là toàn bộ trạng thái (JSON được, để lưu localStorage). `s.phase.kind`:
//   choose (3 chỗ ghé) | shop | event | parts (chọn 1 part) | training | upgrade | transmute | charm | rivals | fight | over
//   level (lên cấp), mile (mốc 4 và 7 trận thắng), fate (mạng cuối): ba màn này là ba ô thưởng khác loại, dựng ở _offer(), trao ở grant().
// Lệnh trả { ok, why?, ... }. Sự kiện cho giao diện nằm ở `this.log` (giao diện đọc rồi xoá).
import { PARTS, PART, runHooks, sockets, val, nameOf } from '../data/parts.js';
import { BUILD, detectBuild, CHARM_IDS, CHARMS } from '../data/combos.js';
import { BEASTS, BEAST_IDS, RIVALS, RIVAL } from '../data/beasts.js';
import { POOL } from '../data/pools.js';
import { TEACH } from '../data/teach.js';
import { TRAINING_IDS, TRAINING, trOf } from '../data/training.js';
import { ENC, SHOPS, EVENTS, GHOST_NAMES } from '../data/encounters.js';
import { lockAt } from '../sim/match.js';
// Nội dung có thể còn trống: thiếu bảng nào thì game vẫn chạy như chưa có tính năng đó.
import * as QD from '../data/quests.js';
import * as GD from '../data/beast-gifts.js';
import * as MD from '../data/milestones.js';
const QUEST = QD.QUEST || {}, MILE = MD.MILE || {}, FATE = MD.FATE || { opts: [{ k: 'gold', gold: 20 }, { k: 'up', n: 2 }, { k: 'skill' }] };
/** Nhiệm vụ đang chạy của một món, kèm số đã đếm được; rỗng khi không có hoặc đã xong. */
export const questsOf = (it) => (it.qd ? [] : (QUEST[it.id] || []).map((b) => ({ ...b, k: Math.min(b.n, it.q?.[b.id] || 0) })));
const GIFT0 = [{ id: 'khoa', name: 'Vảy Hộ Thân', text: 'Khoá dày thêm', icon: 'lock', do: (r) => r.gain({ lock: r.hpGift() }) }];
export const giftsOf = (beast) => (GD.BEAST_GIFT?.[beast]?.length ? GD.BEAST_GIFT[beast] : GIFT0);
/** Ô thưởng viết bằng hàm do(run) trong milestones.js: lượt chơi chỉ lưu số thứ tự, tên và việc tra lại ở bảng. */
export const goalDef = (ph, o) => (ph.kind === 'mile' ? MILE[ph.wins] : FATE).opts[o.i];
/** Bí kíp, sự kiện riêng của một linh thú: linh thú khác không gặp, còn chính nó thì hay gặp gấp 2,5 lần. */
const forBeast = (x, beast) => !x.beast || x.beast === beast, OWN_W = 2.5;

export const HOURS = ['ghe', 'ghe', 'pve', 'ghe', 'pvp'];
export const WIN_GOAL = 10, PRESTIGE = 20, BENCH_MAX = 10, XP_PER_LEVEL = 7, MAX_LEVEL = 14;
export const SLOTS = ['disk', 'joint', 'tip', 'launcher'];
const STARTER = { disk: 'dia-goc', joint: 'khop-goc', tip: 'mui-goc', launcher: 'day-keo' };
const SIZE_COST = [0, 2, 4, 6], SLOT_COST = { disk: 4, joint: 3, tip: 3, launcher: 3, bag: 2 }, TIER_MUL = [1, 2, 4, 8];
export const costOf = (it) => { const p = PART[it.id]; return (p.slot === 'ring' ? SIZE_COST[p.size] : SLOT_COST[p.slot]) * TIER_MUL[it.tier]; };
const VANG = (it) => (it.charm === 'vang' ? 3 : 1);
export const sellOf = (it) => (PART[it.id].starter && !it.tier ? 0 : Math.max(1, Math.floor(costOf(it) / 2) * VANG(it) + (it.val || 0)));
/** Cung thứ i (0..5) mở ở cấp nào; rương rộng dần tới 10 ô. */
export const OPEN_AT = [1, 1, 1, 3, 5, 7];
export const openSectors = (lv) => OPEN_AT.filter((l) => lv >= l).length;
export const bagSize = (lv) => Math.min(BENCH_MAX, 4 + Math.floor(lv / 2));
const ODDS = [[100, 0, 0, 0], [86, 14, 0, 0], [68, 32, 0, 0], [50, 48, 2, 0], [34, 54, 12, 0], [20, 56, 24, 0], [10, 50, 40, 0], [4, 40, 48, 8], [0, 30, 52, 18], [0, 18, 50, 32]];
/** Bậc cao nhất sạp, quà và lần nâng được cho theo ngày: Vàng từ ngày 4, Kim Cương từ ngày 8. Ghép hai món giống nhau thì không bị chặn. */
export const tierCap = (day) => (day < 4 ? 1 : day < 8 ? 2 : 3);
export const tierOdds = (day) => ODDS[Math.min(day, ODDS.length) - 1];
/** Lên cấp thì chọn giữa ba LOẠI thưởng, như Chợ Phiên. Cấp không ghi ở đây: món, vàng kèm Đồ Rương, quà linh thú. */
const LEVEL_KINDS = { 4: ['up', 'skill', 'gift'], 7: ['up', 'skill', 'gift'], 9: ['up', 'skill', 'gift'], 10: ['part', 'charm', 'gift'], 12: ['up', 'skill', 'gift'] };
/** Hàng giảm giá: cứ năm món có một, bớt một phần tư. */
const SALE = 0.2, SALE_OFF = 0.25;

/** Lối b có khắc quay dị r không (lối mới tính theo lối gốc gần nhất). */
export const fits = (r, b) => !!r.weak && (r.weak.includes(b.id) || r.weak.includes(b.like));
export const BOSS_DAYS = [5, 8, 11];
// ── Pool sạp: hero nào sạp nấy, theo The Bazaar. Món cùng hệ và phần Thép, Độc được chia (data/pools.js, sinh bởi tools/pools.mjs).
const KIT = Object.fromEntries(Object.entries(POOL).map(([b, l]) => [b, new Set(l)]));
export const inPool = (beast, p) => p.el === BEASTS[beast].el || KIT[beast].has(p.id);
/** Linh thú chủ của món, rỗng nếu món thuộc hệ không có linh thú. */
export const homeOf = (p) => BEAST_IDS.find((b) => BEASTS[b].el === p.el) || '';
const forSale = (p) => !p.starter && !p.src;
/** Hàng của một chỗ: `any` 1 là mọi linh thú, 2 là chỉ linh thú khác, không ghi là sạp nhà. */
const stocked = (beast, any) => (any === 2 ? (p) => !inPool(beast, p) : any ? () => true : (p) => inPool(beast, p));
const servesMemo = {};
/** Sạp có đủ hàng cho linh thú này không; không đủ thì không ghé, như các thương nhân chỉ gặp với vài hero. */
export const serves = (beast, e) => (servesMemo[beast + e.id] ??= !e.pick || !!e.any || PARTS.filter((p) => forSale(p) && e.pick(p) && inPool(beast, p)).length >= (e.n || 4) + 1);
export class Run {
  constructor(state) { this.s = state; this.log = []; if (state.phase?.kind === 'level' && !state.phase.opts) state.phase = this.levelPhase(state.phase.level); /* bản lưu cũ chưa có ba ô thưởng */ }
  /** `lg`: giải nhỏ 1 tới 4 (league.js, lrun.js). Không ghi là trò chơi đầy đủ. */
  static create(beast, seed = (Math.random() * 1e9) | 0, lg = 0, carry = null) {
    if (lg) return Run.league(beast, seed, lg, carry);
    const b = BEASTS[beast], s = {
      v: 1, seed, rs: seed >>> 0, beast, day: 1, hour: 0, gold: 10, income: 6, prestige: PRESTIGE, wins: 0, losses: 0, level: 1, xp: 0, lockBonus: 0, rage: 0, uid: 1,
      ring: [], disk: null, joint: null, tip: null, launcher: null, bench: [], training: [], phase: null, hist: [], seen: [],
    };
    const r = new Run(s);
    for (const id of b.start) r.autoPlace(r.item(id, 0));
    s.disk = r.item('dia-goc', 0); s.joint = r.item('khop-goc', 0); s.tip = r.item(b.tip, 0); s.launcher = r.item('day-keo', 0);
    s.phase = { kind: 'gift', opts: r.gifts() };
    return r;
  }
  /** Ba món quà mở màn, như lựa chọn đầu lượt của Chợ Phiên: tiền, một part đã yểm bùa, hoặc một bí kíp. */
  gifts() { const el = BEASTS[this.s.beast].el, it = this.rollPart((p) => p.slot === 'ring' && p.size === 1 && (p.el === el || p.el === 'thep')); it.tier = 0; let c; do c = CHARM_IDS[this.int(CHARM_IDS.length)]; while (c === 'vang' || c === 'rang'); it.charm = c; return [{ k: 'gold', gold: 10, income: 1 }, { k: 'part', it, gold: 3 }, { k: 'skill', gold: 2 }]; }
  takeGift(i) {
    const s = this.s, g = s.phase.opts?.[i]; if (s.phase.kind !== 'gift' || !g) return { ok: false, why: 'Không chọn được lúc này.' };
    if (g.k === 'gold') { s.gold += g.gold; s.income += g.income; this.say('gain', { gold: g.gold, income: g.income }); } else { s.gold += g.gold; if (g.k === 'part') this.receive(g.it); }
    if (g.k === 'skill') { const n = this.offerTraining().phase; if (n) { n.free = 1; s.phase = n; return { ok: true }; } }
    this.enterHour(); return { ok: true };
  }
  // ── ngẫu nhiên có lưu trạng thái
  rnd() { const s = this.s; s.rs = (s.rs + 0x6D2B79F5) >>> 0; let t = s.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.rnd() * n); }
  weighted(list, w = (x) => x.w || 1) { let sum = 0; for (const x of list) sum += w(x); let k = this.rnd() * sum; for (const x of list) { k -= w(x); if (k <= 0) return x; } return list[list.length - 1]; }
  item(id, tier) { return { id, tier, uid: this.s.uid++ }; }
  say(k, d) { this.log.push({ k, ...(this.src && { src: this.src }), ...d }); }
  rollTier(boost = 0) { const o = tierOdds(this.s.day); let k = this.rnd() * 100, t = 0; for (let i = 0; i < 4; i++) { k -= o[i]; if (k <= 0) { t = i; break; } } return Math.min(tierCap(this.s.day), t + boost); }
  /** Rút một part theo bộ lọc. Hệ của linh thú và món đang có được ưu tiên nhẹ để ráp được bộ. */
  rollPart(filter, { boost = 0, not = [], any = this.any } = {}) {
    const home = stocked(this.s.beast, any), el = BEASTS[this.s.beast].el, own = new Set(this.all().map((x) => x.it.id));
    for (let tries = 0; tries < 12; tries++) {
      const tier = this.rollTier(boost), pool = PARTS.filter((p) => filter(p) && forSale(p) && home(p) && p.tier <= tier && !not.includes(p.id));
      if (!pool.length) continue;
      const p = this.weighted(pool, (q) => (q.el === el ? 2 : 1) * (own.has(q.id) ? 1.6 : 1) * (q.size === 3 ? 0.8 : 1));
      return this.item(p.id, tier);
    }
    const all = PARTS.filter((p) => filter(p) && forSale(p) && !not.includes(p.id)), near = all.filter(home), l = near.length ? near : all, p = l[this.int(l.length)] || PART['nanh-than'];
    return this.item(p.id, Math.max(p.tier, 0));
  }
  /** Đồ không bán ở sạp: src 'drop' chỉ rớt từ quái (p.from = [id quái], bỏ trống là quái nào cũng rớt), src 'legend' chỉ từ trùm và sự kiện hiếm. */
  rollLegend(el) { const own = new Set(this.all().map((x) => x.it.id)), l = PARTS.filter((p) => p.src === 'legend' && !own.has(p.id)), e = l.filter((p) => p.el === (el || BEASTS[this.s.beast].el)); const k = e.length && this.rnd() < 0.55 ? e : l; return k.length ? this.item(k[this.int(k.length)].id, 2) : this.rollPart((p) => p.slot === 'ring', { boost: 2 }); }
  offerLegend(n = 3) { const o = []; for (let i = 0; i < n * 4 && o.length < n; i++) { const it = this.rollLegend(); if (!o.some((x) => x.id === it.id)) o.push(it); } return { phase: { kind: 'parts', legend: 1, opts: o } }; }
  /** Món chỉ quái này mới rớt và bí kíp chỉ nó mới dạy, để xem trước khi chọn. */
  spoils(o) { return { parts: o.boss ? [] : PARTS.filter((p) => p.src === 'drop' && p.from?.includes(o.id)).map((p) => p.id), teach: o.boss ? [] : (TEACH[o.id] || []).filter((t) => !this.s.training.some((x) => trOf(x).id === t)) }; }
  /** Chiến lợi phẩm: món quái đang đeo (để học lối của nó), món chỉ nó mới rớt, và một món ngẫu nhiên. Trùm rớt huyền thoại. */
  loot(o, foe) {
    if (o.boss) return this.offerLegend(3).phase.opts;
    const out = [], add = (it) => { if (it && !out.some((x) => x.id === it.id)) out.push(it); }, worn = foe.ring.map((r) => r.id).filter((id) => !PART[id].src), ex = PARTS.filter((p) => p.src === 'drop' && (!p.from || p.from.includes(o.id)));
    if (ex.length && this.rnd() < [0.35, 0.55, 0.85][o.hard]) { const l = ex.filter((p) => p.from), k = l.length && this.rnd() < 0.75 ? l : ex, p = k[this.int(k.length)]; add(this.item(p.id, Math.max(p.tier, this.rollTier()))); }
    if (worn.length) { const id = worn[this.int(worn.length)]; add(this.item(id, Math.max(PART[id].tier, this.rollTier(o.hard === 2 ? 1 : 0)))); }
    while (out.length < 3) add(this.rollPart((p) => true, { boost: o.hard === 2 ? 1 : 0, not: out.map((x) => x.id) }));
    return out;
  }
  rollParts(n, filter, opt = {}) { const out = [], not = []; for (let i = 0; i < n; i++) { const it = this.rollPart(filter, { ...opt, not }); not.push(it.id); out.push(it); } return out; }

  // ── bàn part: vị trí là { zone:'ring', at } | { zone:'bench', i } | { zone:'disk'|'joint'|'tip'|'launcher' }
  get open() { return openSectors(this.s.level); }
  get bag() { return bagSize(this.s.level); }
  get build() { const l = []; for (const r of this.s.ring) { l.push(r.id); for (const x of r.in || []) l.push(x.id); } for (const z of SLOTS) if (this.s[z]) l.push(this.s[z].id); return detectBuild(l); }
  all() { const s = this.s, l = [], inl = (h) => (h.in || []).forEach((it, i) => l.push({ it, loc: { zone: 'inlay', host: h.uid, i } })); s.ring.forEach((it) => { l.push({ it, loc: { zone: 'ring', at: it.at } }); inl(it); }); for (const z of SLOTS) if (s[z]) l.push({ it: s[z], loc: { zone: z } }); s.bench.forEach((it, i) => { l.push({ it, loc: { zone: 'bench', i } }); inl(it); }); return l; }
  find(uid) { return this.all().find((x) => x.it.uid === uid); }
  occupied(skip) { const o = Array(6).fill(null); for (const it of this.s.ring) if (it !== skip) for (let i = 0; i < PART[it.id].size; i++) o[(it.at + i) % 6] = it; return o; }
  canPlace(it, at, skip) {
    const n = PART[it.id].size, open = this.open, o = this.occupied(skip);
    for (let i = 0; i < n; i++) { const k = at + i; if (open < 6 ? k >= open : false) return false; if (o[k % 6]) return false; }
    return at >= 0 && at < open;
  }
  freeAt(it, skip) { for (let a = 0; a < this.open; a++) if (this.canPlace(it, a, skip)) return a; return -1; }
  detach(it) { const s = this.s; s.ring = s.ring.filter((x) => x !== it); s.bench = s.bench.filter((x) => x !== it); for (const z of SLOTS) if (s[z] === it) s[z] = null; for (const h of [...s.ring, ...s.bench]) if (h.in?.includes(it)) h.in = h.in.filter((x) => x !== it); delete it.at; }
  /** Khảm một part 1 cung vào part to hơn: không tốn cung, ra đòn cùng món chủ ở nửa sức. */
  canInlay(it, h) { const p = PART[it.id]; return !!h && h !== it && p.slot === 'ring' && p.size === 1 && (h.in?.length || 0) < sockets(h.id) && !h.in?.includes(it); }
  inlay(uid, hostUid) { const a = this.find(uid), h = this.find(hostUid); if (!a || !h || !this.canInlay(a.it, h.it)) return { ok: false, why: 'Lỗ khảm chỉ nhận món 1 cung, và phải còn trống.' }; this.detach(a.it); (h.it.in ||= []).push(a.it); this.say('inlay', { it: a.it, host: h.it }); return { ok: true }; }
  runEv(ev, x = {}, only) { for (const { it, loc } of only || this.all()) for (const f of runHooks(PART[it.id], it.tier, ev)) { const o = this.src; this.src = it; try { f(this, it, val(PART[it.id], it.tier), { ...x, loc }); } finally { this.src = o; } }
    if (!only) for (const id of [...this.s.training]) { const { t, tier } = trOf(id), f = t?.run?.[ev]; if (f) f(this, { id: t.id, tier }, Object.fromEntries(Object.entries(t.v).map(([k, a]) => [k, a[tier]])), x); }
    this.questEv(ev, x, only);
  }
  /** Đếm nhiệm vụ in trên món (data/quests.js). Nhánh nào đủ trước thì trả thưởng nhánh đó, món hết nhiệm vụ. */
  questEv(ev, x, only) {
    const on = ev === 'won' ? (x.pvp ? ['won', 'wonPvp'] : ['won']) : ev === 'anySold' ? ['sold'] : ev === 'sold' || ev === 'questDone' ? [] : [ev]; if (!on.length) return;
    for (const { it } of only || this.all()) for (const b of (!it.qd && QUEST[it.id]) || []) {
      if (!on.includes(b.on)) continue; const f = this.find(it.uid); if (!f) break; if (b.when && !b.when(this, x, f)) continue;
      const q = (it.q ||= {}); q[b.id] = (q[b.id] || 0) + 1; if (q[b.id] >= b.n) { this.questDone(it, b); break; }
    }
  }
  questDone(it, b) {
    const from = it.id, g = b.gift || {}; it.qd = 1; delete it.q; if (b.to && PART[b.to]) this.turnInto(it, b.to); let tier = 0, plus = 0;
    if (g.grow) it.grow = (it.grow || 0) + g.grow; if (g.val) it.val = (it.val || 0) + g.val; if (g.charm) it.charm = g.charm;
    if (g.tier) { if (it.tier < 3) { it.tier = Math.min(3, it.tier + g.tier); tier = 1; } else if (PART[it.id].slot === 'ring' && (it.plus || 0) < 5) { it.plus = (it.plus || 0) + 1; plus = 1; } else this.s.gold += 8; } // đã Kim Cương thì tôi thêm một nấc, hết nấc thì ra vàng
    const got = {}; for (const k of ['gold', 'xp', 'lock']) if (g[k]) got[k] = g[k]; const o = this.src; this.src = it; try { this.pay(got); } finally { this.src = o; }
    this.say('quest', { it, from, to: it.id !== from ? it.id : null, branch: b.id, gift: g, tier, plus }); if (tier) this.runEv('upgraded', { it }); this.runEv('questDone', { it, branch: b.id, from });
  }
  /** Món hoá thành món khác: giữ bậc, bùa, đồ khảm, tôi luyện, phần đã lớn. Không vừa chỗ cũ thì xuống rương (rương được phép tràn một ô). */
  turnInto(it, id) {
    const s = this.s, f = this.find(it.uid), a = PART[it.id], b = PART[id], z = f?.loc.zone, at = it.at; it.id = id; for (const k of ['n', 'k', 's', 'no', 'cap']) delete it[k]; /* sổ đếm riêng của món cũ */
    if (z && z !== 'bench' && !(a.slot === b.slot && b.size <= a.size)) { this.detach(it); this.fillBody(); if (!(z === 'ring' && b.slot === 'ring' && this.placeRing(it, at))) s.bench.push(it); }
    while ((it.in?.length || 0) > sockets(id)) s.bench.push(it.in.pop());
  }
  /** Đồ do part đẻ ra: vào rương nếu còn chỗ, đầy thì đổi thẳng ra vàng. */
  spawn(id, tier = 0, from) { const it = this.item(id, tier); if (this.s.bench.length < this.bag || this.all().some((x) => x.it.id === id && x.it.tier === tier && tier < 3)) { this.s.bench.push(it); this.say('spawn', { it, from }); } else { const g = Math.max(1, sellOf(it)); this.s.gold += g; this.say('spawn', { it, from, g }); } return it; }
  addCharm(it, id) { it.charm = id || CHARM_IDS[this.int(CHARM_IDS.length)]; this.say('charm', { it, id: it.charm }); }
  offerCharm() { const l = [...CHARM_IDS], out = []; while (out.length < 3) out.push(l.splice(this.int(l.length), 1)[0]); return this.s.ring.length ? { phase: { kind: 'charm', opts: out } } : this.gain({ gold: 5 }); }
  /** Xếp lại cả vòng khi thả vào chỗ đang có đồ: món cũ dạt sang chỗ trống, hết chỗ thì xuống kho. */
  placeRing(it, at) {
    const s = this.s, n = PART[it.id].size, open = this.open;
    if (PART[it.id].slot !== 'ring' || at < 0 || at >= open || n > open) return false;
    if (open < 6) at = Math.min(at, open - n);
    const host = [...s.ring, ...s.bench].find((h) => h.in?.includes(it)), oldIn = host?.in; if (host) host.in = oldIn.filter((x) => x !== it);
    const cover = new Set(Array.from({ length: n }, (_, i) => (at + i) % 6)), out = [];
    const keep = s.ring.filter((x) => { if (x === it) return false; for (let i = 0; i < PART[x.id].size; i++) if (cover.has((x.at + i) % 6)) { out.push(x); return false; } return true; });
    const old = s.ring, oldBench = s.bench, prev = new Map(old.map((x) => [x, x.at]));
    s.ring = keep; s.bench = s.bench.filter((x) => x !== it); it.at = at; s.ring.push(it);
    for (const x of out.sort((a, b) => PART[b.id].size - PART[a.id].size)) {
      const a = this.freeAt(x);
      if (a >= 0) { x.at = a; s.ring.push(x); } else if (s.bench.length < this.bag) { delete x.at; s.bench.push(x); } else { s.ring = old; s.bench = oldBench; for (const [y, v] of prev) y.at = v; if (!prev.has(it)) delete it.at; if (host) host.in = oldIn; return false; }
    }
    return true;
  }
  autoPlace(it) {
    const s = this.s, p = PART[it.id];
    if (p.slot === 'ring') { const a = this.freeAt(it); if (a >= 0) { it.at = a; s.ring.push(it); return { zone: 'ring', at: a }; } }
    else if (p.slot !== 'bag' && (!s[p.slot] || (PART[s[p.slot].id].starter && !s[p.slot].tier))) { s[p.slot] = it; return { zone: p.slot }; }
    else if (p.slot !== 'bag' && it.tier > s[p.slot].tier && s.bench.length < this.bag) { s.bench.push(s[p.slot]); s[p.slot] = it; return { zone: p.slot }; } // món thân bậc cao hơn thì lắp luôn, món cũ về rương
    if (s.bench.length < this.bag) { s.bench.push(it); return { zone: 'bench', i: s.bench.length - 1 }; }
    return null;
  }
  /** Món đang có mà nhận thêm món này thì lên đời: cùng bậc thì ghép, bậc cao hơn thì thay xác giữ bùa, giữ phần đã lớn, giữ đồ khảm. */
  heir(it) { return this.all().map((x) => x).filter((x) => x.it !== it && x.it.id === it.id && x.it.tier < 3 && x.it.tier <= it.tier).sort((a, b) => b.it.tier - a.it.tier)[0]; }
  /** Món b nhập vào món a: giữ bùa, phần đã lớn và giá cộng thêm; đồ khảm của b sang lỗ trống của a, rồi xuống rương, hết chỗ thì đổi ra vàng. */
  fuse(a, b) {
    const s = this.s; a.charm ||= b.charm; for (const k of ['grow', 'val', 'plus']) if (b[k]) a[k] = Math.max(a[k] || 0, b[k]);
    if (b.q && !a.qd) for (const [k, n] of Object.entries(b.q)) (a.q ||= {})[k] = Math.max(a.q?.[k] || 0, n);
    for (const x of b.in || []) if ((a.in?.length || 0) < sockets(a.id)) (a.in ||= []).push(x); else if (s.bench.length < this.bag) s.bench.push(x); else s.gold += sellOf(x);
    b.in = null;
  }
  /** Hai món cùng loại cùng bậc thì tự nhập một, dù chúng thành cùng bậc bằng đường nào (mua, nâng bậc, đổi món, món tự sinh). Mọi lệnh đều gọi khi xong việc. `keep` là món được giữ chỗ, không ghi thì giữ món đang lắp. */
  settle(keep) {
    for (;;) {
      const l = this.all(), same = (a) => l.find((x) => x.it !== a.it && x.it.id === a.it.id && x.it.tier === a.it.tier && a.it.tier < 3), h = (keep && l.find((x) => x.it === keep && same(x))) || (!keep && l.find(same)); if (!h) return;
      const o = same(h).it; this.detach(o); this.fuse(h.it, o); this.fillBody(); h.it.tier++; this.say('merge', { it: h.it, loc: h.loc, auto: 1 });
    }
  }
  /** Bản sao nguyên vẹn của lượt chơi, để hoàn tác. */
  snap() { return structuredClone(this.s); }
  /** Thử một lệnh trên bản sao rồi trả kết quả và bàn sau đó. Màn kéo thả dùng nó để báo trước: cùng một đường mã với lúc thả thật nên không thể lệch. */
  dry(f) { const c = new this.constructor(this.snap()); return { r: f(c), s: c.s, log: c.log }; }
  receive(it, loc) {
    const h = this.heir(it);
    if (h) {
      const g = h.it; g.tier = Math.min(3, g.tier === it.tier ? g.tier + 1 : it.tier); g.charm ||= it.charm; g.grow = Math.max(g.grow || 0, it.grow || 0); this.say('merge', { it: g, loc: h.loc }); this.runEv('upgraded', { it: g });
      this.settle(g);
      return { ok: true, merged: g };
    }
    if (loc && this.putAt(it, loc)) { this.say('place', { it, loc }); return { ok: true, it }; }
    const l = this.autoPlace(it);
    if (!l) return { ok: false, full: 1, why: 'Rương đã đầy. Bán bớt hoặc khảm bớt một món trước.' };
    this.say('place', { it, loc: l });
    return { ok: true, it };
  }
  /** Bốn chỗ trên thân không bao giờ trống: thiếu thì lắp món gốc. */
  fillBody() { for (const z of SLOTS) this.s[z] ||= this.item(STARTER[z], 0); }
  putAt(it, loc) {
    const s = this.s, p = PART[it.id];
    if (loc.zone === 'ring') { const h = !loc.body && this.occupied(it)[loc.at]; if (h && this.canInlay(it, h)) /* loc.body: thả lên thân thẻ, chỉ đổi chỗ, không khảm */ { this.detach(it); (h.in ||= []).push(it); return true; } return this.placeRing(it, loc.at); }
    if (loc.zone === 'bench') { if (s.bench.includes(it)) return true; if (s.bench.length >= this.bag) return false; this.detach(it); s.bench.push(it); return true; }
    if (loc.zone !== p.slot || p.slot === 'bag') return false;
    const old = s[p.slot]; if (old === it) return true;
    const starter = old && PART[old.id].starter && !old.tier, inBench = s.bench.includes(it);
    if (old && !starter && !inBench && s.bench.length >= this.bag) return false;
    this.detach(it); s[p.slot] = it; if (old && !starter) s.bench.push(old);
    return true;
  }
  move(uid, loc) {
    const f = this.find(uid); if (!f) return { ok: false, why: 'Không thấy món này.' };
    const { it } = f, p = PART[it.id];
    if (loc.zone !== 'ring' && loc.zone !== 'bench' && f.loc.zone === loc.zone) return { ok: true };
    if (SLOTS.includes(f.loc.zone)) { // tháo thân ra kho thì lắp lại món gốc cho khỏi trống
      if (loc.zone !== 'bench') return { ok: false, why: 'Món này không lắp vào chỗ đó được.' };
      if (p.starter && !it.tier) return { ok: false, why: 'Món gốc không tháo ra được.' };
      if (this.s.bench.length >= this.bag) return { ok: false, full: 1, why: 'Kho đã đầy.' };
      this.detach(it); this.s.bench.push(it); this.s[p.slot] = this.item(STARTER[p.slot], 0);
      return { ok: true };
    }
    // Thả lên đúng món cùng loại cùng bậc thì ghép
    const at = loc.zone === 'ring' ? this.occupied(it)[loc.at] : loc.zone === 'bench' ? this.s.bench[loc.i] : this.s[loc.zone];
    if (at && at !== it && at.id === it.id && at.tier === it.tier && it.tier < 3) { this.detach(it); this.fuse(at, it); at.tier++; this.say('merge', { it: at, loc }); this.runEv('upgraded', { it: at }); return { ok: true, merged: at }; }
    if (!this.putAt(it, loc)) return { ok: false, why: loc.zone === 'ring' ? (p.slot === 'ring' ? 'Không đủ cung trống.' : 'Món này không lắp lên vòng được.') : 'Không để vào đó được.' };
    this.say('place', { it, loc });
    return { ok: true };
  }
  /** Đổi chỗ thật thì báo 'move'. Dời không mất tiền, nên mỗi món mỗi giờ chỉ tính một lần, kẻo kéo qua kéo lại là xong nhiệm vụ. */
  moved(uid, was) { const s = this.s, f = this.find(uid), h = s.day * 10 + s.hour; if (!f || JSON.stringify(f.loc) === was) return; if (s.mv?.h !== h) s.mv = { h, u: [] }; if (s.mv.u.includes(uid)) return; s.mv.u.push(uid); this.runEv('move', { it: f.it, loc: f.loc }); }
  sell(uid) {
    const f = this.find(uid); if (!f) return { ok: false, why: 'Không thấy món này.' };
    const g = sellOf(f.it); if (!g) return { ok: false, why: 'Món gốc không bán được.' };
    if (this.s.phase.kind === 'over') return { ok: false, why: 'Lượt chơi đã kết thúc.' };
    for (const x of f.it.in || []) { if (this.s.bench.length < this.bag + (f.loc.zone === 'bench' ? 1 : 0)) this.s.bench.push(x); else this.s.gold += sellOf(x); } f.it.in = null;
    this.detach(f.it); const z = PART[f.it.id].slot;
    if (SLOTS.includes(f.loc.zone)) this.s[z] = this.item(STARTER[z], 0);
    this.s.gold += g; this.say('sell', { it: f.it, g }); this.runEv('sold', {}, [f]); this.runEv('anySold', { it: f.it });
    return { ok: true, g };
  }

  // ── nhịp ngày
  get hourKind() { return HOURS[this.s.hour]; }
  enterHour() {
    const s = this.s, k = this.hourKind;
    if (k === 'ghe') s.phase = { kind: 'choose', opts: this.rollChoices() };
    else if (k === 'pve') s.phase = { kind: 'rivals', opts: this.rollRivals() };
    else s.phase = { kind: 'fight', pvp: 1, foe: this.rollGhost() };
  }
  rollChoices() {
    const s = this.s, ok = (e) => forBeast(e, s.beast) && (e.day || 1) <= s.day && !s.seen.slice(-3).includes(e.id) && serves(s.beast, e), el = BEASTS[s.beast].el;
    const shops = SHOPS.filter(ok), evs = EVENTS.filter(ok), out = [];
    const w = (e) => (e.w || 1) * (e.el === el ? 1.8 : 1);
    for (let i = 0; i < 2; i++) { const e = this.weighted(shops.filter((x) => !out.includes(x)), w); out.push(e); }
    out.push(this.weighted(evs, (e) => (e.w || 1) * (e.beast ? OWN_W : 1)));
    const ids = out.map((e) => e.id);
    if (s.day === 1 && s.hour === 0 && !ids.includes('ba-tu')) ids[0] = 'ba-tu';
    return ids;
  }
  choose(i) {
    const s = this.s, id = s.phase.opts?.[i]; if (s.phase.kind !== 'choose' || !id) return { ok: false, why: 'Không chọn được lúc này.' };
    const e = ENC[id]; s.seen.push(id);
    if (e.kind === 'shop') { s.phase = { kind: 'shop', id, stock: this.stock(e), rerolls: 0 }; } else s.phase = { kind: 'event', id };
    this.say('enter', { id }); this.runEv('visit', { id, kind: e.kind, teacher: !!e.teacher, altar: e.altar || '', enc: e });
    return { ok: true };
  }
  stock(e) {
    const s = this.s, l = this.rollParts(e.n || 4, e.pick, { boost: e.boost || 0, any: e.any });
    // Từ ngày 3, sạp hay có sẵn đời kế của một món bạn đang xài.
    if (s.day >= 3 && this.rnd() < 0.65) {
      const top = tierOdds(s.day).reduce((a, o, i) => (o >= 5 ? i : a), 0), own = this.all().filter((x) => x.loc.zone !== 'bench' && x.it.tier < Math.min(3, top + (x.it.tier < top ? 1 : 0)) && e.pick(PART[x.it.id]) && (e.any !== 2 || !inPool(s.beast, PART[x.it.id])) && !PART[x.it.id].starter && !l.some((y) => y.id === x.it.id));
      if (own.length) { const o = own[this.int(own.length)].it; l[this.int(l.length)] = this.item(o.id, Math.min(top, o.tier + 1)); }
    }
    return l.map((it) => { const sale = this.rnd() < SALE ? 1 : 0; return { it, cost: this.price(it, sale), ...(sale && { sale }) }; });
  }
  /** Mua đời cao hơn của món đang có thì bù tiền: món cũ được tính vào giá. */
  price(it, sale) { const h = this.heir(it), c = Math.max(1, costOf(it) - (h && h.it.tier < it.tier ? Math.floor(costOf(h.it) / 2) * 2 : 0)); return sale ? Math.max(1, c - Math.max(1, Math.round(c * SALE_OFF))) : c; }
  rerollCost() { return 1 + this.s.phase.rerolls; }
  reroll() { const s = this.s, c = this.rerollCost(); if (s.phase.kind !== 'shop') return { ok: false, why: 'Không ở trong sạp.' }; if (s.gold < c) return { ok: false, poor: 1, why: 'Không đủ vàng để đổi hàng.' }; s.gold -= c; s.phase.rerolls++; s.phase.stock = this.stock(ENC[s.phase.id]); this.say('reroll'); this.runEv('reroll'); return { ok: true }; }
  buy(i, loc) {
    const s = this.s, x = s.phase.stock?.[i]; if (!x || x.sold) return { ok: false, why: 'Món này đã bán.' };
    if (s.gold < x.cost) return { ok: false, poor: 1, why: `Còn thiếu ${x.cost - s.gold} vàng.` };
    const r = this.receive(x.it, loc); if (!r.ok) return r;
    s.gold -= x.cost; x.sold = 1; this.say('buy', { it: x.it, cost: x.cost }); const f = this.find((r.merged || x.it).uid); if (f && !r.merged) this.runEv('bought', {}, [f]); this.runEv('anyBought', { it: r.merged || x.it }); for (const y of s.phase.stock) if (!y.sold) y.cost = this.price(y.it, y.sale);
    return r;
  }
  pickEvent(i) {
    const s = this.s, e = ENC[s.phase.id], o = e.options(this)[i]; if (s.phase.kind !== 'event' || !o) return { ok: false, why: 'Không chọn được lúc này.' };
    if (o.cost && s.gold < o.cost) return { ok: false, poor: 1, why: `Còn thiếu ${o.cost - s.gold} vàng.` };
    if (o.cost) s.gold -= o.cost;
    this.any = e.any; let next; try { next = e.do(this, i); } finally { this.any = false; }
    if (next?.phase) s.phase = next.phase; else this.endHour();
    return { ok: true, got: next?.got };
  }
  /** Khoá do Đồ Rương cho thì nhân theo cấp, để về cuối lượt vẫn đáng giữ. */
  get bagLock() { return Math.round(Math.sqrt(lockAt(this.s.level) / lockAt(1)) * 10) / 10; }
  /** Tôi luyện: chỗ tiêu vàng cuối lượt. Món từ bậc Vàng, tối đa 5 nấc, mỗi nấc ra đòn mạnh thêm 12%. */
  temperCost(it) { return 6 + 4 * (it.plus || 0) + 2 * PART[it.id].size; }
  canTemper(it) { return PART[it.id].slot === 'ring' && it.tier >= 1 && (it.plus || 0) < 5; }
  temper(uid) {
    const s = this.s, f = this.find(uid); if (!f || !this.canTemper(f.it) || s.phase.kind === 'over') return { ok: false, why: 'Món này chưa tôi luyện được.' };
    const c = this.temperCost(f.it); if (s.gold < c) return { ok: false, poor: 1, why: `Còn thiếu ${c - s.gold} vàng.` };
    s.gold -= c; f.it.plus = (f.it.plus || 0) + 1; this.say('temper', { it: f.it, loc: f.loc }); return { ok: true };
  }
  /** Độ món như dân chơi thật: khoan lỗ cho nhẹ, đắp chì cho nặng. Đổi qua lại được, mỗi lần 2 vàng, gỡ thì miễn phí. */
  tune(uid, m) {
    const s = this.s, f = this.find(uid); if (!f || PART[f.it.id].slot !== 'ring') return { ok: false, why: 'Chỉ độ được món vòng.' };
    if ((f.it.mod || 0) === m) m = 0; if (m && s.gold < 2) return { ok: false, poor: 1, why: `Còn thiếu ${2 - s.gold} vàng.` };
    if (m) { s.gold -= 2; f.it.mod = m; } else delete f.it.mod; this.say('tune', { it: f.it, loc: f.loc, m }); return { ok: true };
  }
  /** Thế đối thủ hay dùng: đúng 7 trên 10 lần. Tính từ seed của trận nên xem lại bao nhiêu lần cũng ra một thế. */
  get habit() { const f = this.s.phase.foe, l = ['thang', 'nghieng', 'bo'], h = (Math.imul(this.fightSeed() ^ 0x9e3779b9, 2654435761) >>> 0) / 4294967296, st = f?.stance || 'thang'; return h < 0.7 ? st : l.filter((x) => x !== st)[h < 0.85 ? 0 : 1]; }
  hpGift() { return 10 + this.s.day * 5; }
  pay(g) {
    const s = this.s; for (let [k, v] of Object.entries(g)) { if (k === 'xp') this.addXp(v); else if (k === 'lock') { if (this.src && PART[this.src.id]?.slot === 'bag') { v = Math.round(v * this.bagLock); g = { ...g, lock: v }; } s.lockBonus += v; } else if (k === 'prestige') s.prestige = Math.min(PRESTIGE, s.prestige + v); else s[k] += v; }
    return g;
  }
  gain(g) { g = this.pay(g); this.say('gain', g); return { got: g };
  }
  givePart({ boost = 0 }) { return this.offerParts(1, (p) => !p.starter, { boost }); }
  offerParts(n, filter, opt) { return { phase: { kind: 'parts', opts: this.rollParts(n, filter, opt) } }; }
/** Mời học: bí kíp mới, hoặc bậc kế của bí kíp đã biết. `filter` lọc theo thầy. */
  offerTraining(filter = () => true, n = 3) {
    const have = new Map(this.s.training.map((x) => { const { id, tier } = trOf(x); return [id, tier]; })), l = TRAINING_IDS.filter((t) => forBeast(TRAINING[t], this.s.beast) && filter(TRAINING[t]) && !((have.get(t) ?? -1) >= TRAINING[t].max && have.has(t))), out = [], el = BEASTS[this.s.beast].el, bd = this.build?.el;
    const up = tierOdds(this.s.day), roll = () => { let k = this.rnd() * 100; for (let i = 0; i < 4; i++) { k -= up[i]; if (k <= 0) return i; } return 0; };
    while (out.length < n && l.length) { const t = this.weighted(l, (x) => (TRAINING[x].el === el || TRAINING[x].el === bd ? 2 : 1) * (have.has(x) ? 2 : 1) * (TRAINING[x].beast ? OWN_W : 1)); l.splice(l.indexOf(t), 1); const tier = Math.min(TRAINING[t].max, have.has(t) ? have.get(t) + 1 : roll()); out.push(tier ? t + '@' + tier : t); }
    return out.length ? { phase: { kind: 'training', opts: out } } : this.gain({ gold: 5 });
  }
  learn(x) { const { id } = trOf(x), i = this.s.training.findIndex((y) => trOf(y).id === id); if (i >= 0) this.s.training[i] = x; else this.s.training.push(x); this.say('learn', { id: x }); }
  /** Còn món nào chọn được cho pha nâng bậc / đổi món không (bán hoặc ghép giữa chừng có thể làm hết sạch). */
  canPick(k) { return this.all().some((x) => (k === 'upgrade' ? x.it.tier < tierCap(this.s.day) : PART[x.it.id].slot === 'ring')); }
  offerUpgrade() { return this.canPick('upgrade') ? { phase: { kind: 'upgrade' } } : this.gain({ gold: 8 }); }
  offerTransmute() { return this.canPick('transmute') ? { phase: { kind: 'transmute' } } : this.gain({ gold: 4 }); }
  upgradeRandom(n) { const l = this.all().filter((x) => x.it.tier < tierCap(this.s.day) && x.loc.zone !== 'bench'), got = []; for (let i = 0; i < n && l.length; i++) { const x = l.splice(this.int(l.length), 1)[0]; x.it.tier++; got.push(x.it); this.say('merge', { it: x.it, loc: x.loc }); if (!this.inUp) { this.inUp = 1; this.runEv('upgraded', { it: x.it }); this.inUp = 0; } } return { got: { up: got } }; }
  copyPart() { const r = this.s.ring; if (!r.length) return this.gain({ gold: 5 }); const x = r[this.int(r.length)]; return { phase: { kind: 'parts', opts: [this.item(x.id, x.tier)] } }; }
  /** Chọn trong pha parts / training / upgrade / transmute. i = -1 là bỏ qua (được 1 vàng mỗi lần bỏ part). */
  pick(i) {
    const s = this.s, ph = s.phase; let r = { ok: true };
    if (ph.kind === 'parts') { if (i < 0) { s.gold += 2; this.say('gain', { gold: 2 }); } else { r = this.receive(ph.opts[i]); if (!r.ok) return r; } }
    else if (ph.kind === 'training') { if (i >= 0) this.learn(ph.opts[i]); }
    else if (i === -1 && (ph.kind === 'charm' || (['upgrade', 'transmute'].includes(ph.kind) && !this.canPick(ph.kind)))) { /* bỏ qua */ }
    else if (ph.kind === 'upgrade') { const f = this.find(i); if (!f || f.it.tier >= tierCap(s.day)) return { ok: false, why: f && f.it.tier < 3 ? `Từ ngày ${f.it.tier < 2 ? 4 : 8} mới nâng được lên bậc này.` : 'Món này đã ở bậc cao nhất.' }; f.it.tier++; this.say('merge', { it: f.it, loc: f.loc }); this.runEv('upgraded', { it: f.it }); }
    else if (ph.kind === 'transmute') {
      const f = this.find(i); if (!f || PART[f.it.id].slot !== 'ring') return { ok: false, why: 'Chọn một món vòng.' };
      const p = PART[f.it.id], n = this.weighted(PARTS.filter((q) => q.slot === 'ring' && !q.src && q.size === p.size && q.id !== p.id), () => 1);
      delete f.it.q; delete f.it.qd; f.it.id = n.id; f.it.tier = Math.max(n.tier, f.it.tier, Math.min(tierCap(s.day), f.it.tier + 1)); this.say('merge', { it: f.it, loc: f.loc });
    } else if (ph.kind === 'charm') { // i = { uid, charm }
      const f = this.find(i?.uid); if (!f || PART[f.it.id].slot !== 'ring' || !ph.opts.includes(i.charm)) return { ok: false, why: 'Chọn một lá bùa rồi chọn một món vòng.' }; const up = ph.up && f.it.tier < 3; if (up) f.it.tier = Math.min(3, f.it.tier + ph.up); this.addCharm(f.it, i.charm); if (up) this.runEv('upgraded', { it: f.it });
    } else return { ok: false, why: 'Không chọn được lúc này.' };
    if (ph.free) { this.enterHour(); return r; }
    if (ph.then) { const t = ph.then; delete ph.then; s.phase = t; return r; }
    this.endHour();
    return r;
  }
  leave() { if (!['shop', 'event'].includes(this.s.phase.kind)) return { ok: false, why: 'Không rời được lúc này.' }; this.endHour(); return { ok: true }; }
  addXp(n) { const s = this.s; if (s.level >= MAX_LEVEL) return; s.xp += n; while (s.xp >= XP_PER_LEVEL && s.level < MAX_LEVEL) { s.xp -= XP_PER_LEVEL; s.level++; s.pendingLevels = (s.pendingLevels || 0) + 1; this.say('level', { level: s.level }); } }
  /** Hết giờ: cộng 1 kinh nghiệm, trả thưởng lên cấp nếu có, rồi sang giờ kế. */
  endHour() {
    const s = this.s; this.addXp(1);
    this.endHourNoXp();
  }
  // ── ba ô thưởng khác loại: lên cấp, mốc thắng, mạng cuối dùng chung
  /** Dựng một ô từ loại của nó. Món, huyền thoại, quà đều rút sẵn, để ô hiện đúng hình thứ sẽ nhận. */
  _offer(o, lv = this.s.level, big) {
    const s = this.s; if (typeof o === 'string') o = { k: o };
    if (o.k === 'part') return { ...o, its: this.rollParts(3, (p) => !p.starter && p.slot !== 'bag', { boost: lv >= 6 ? 1 : 0 }) };
    if (o.k === 'legend') { const it = this.rollLegend(); it.tier = Math.max(PART[it.id].tier, o.tier || 0); return { ...o, it }; }
    if (o.k === 'gold') return big ? { ...o } : { ...o, gold: 4 + Math.floor(lv / 2), it: this.rollPart((p) => p.slot === 'bag') };
    if (o.k === 'gift') { const l = giftsOf(s.beast).map((g) => g.id), ids = []; for (let i = 0; i < (o.n || 1) && ids.length < l.length; i++) { const left = l.filter((x) => !ids.includes(x)), p = left.length > 1 ? left.filter((x) => x !== s.lastGift) : left; /* không cho lại món quà vừa rồi */ ids.push(p[this.int(p.length)]); } return { ...o, ids }; }
    return { ...o };
  }
  levelPhase(level) { return { kind: 'level', level, opts: (LEVEL_KINDS[level] || ['part', 'gold', 'gift']).map((k) => this._offer(k, level)) }; }
  /** Trao một ô. Trả { phase } nếu còn phải chọn tiếp, hoặc { ok: false, why } nếu chưa nhận được. */
  grant(o) {
    const s = this.s, chain = (a, b) => { if (!a) return b; let e = a; while (e.then) e = e.then; e.then = b; return a; };
    if (o.k === 'do') return goalDef(s.phase, o).do(this) || {};
    if (o.k === 'part') return { phase: { kind: 'parts', opts: o.its } };
    if (o.k === 'legend') { const r = this.receive(o.it); return r.ok ? { it: r.merged || o.it } : r; }
    if (o.k === 'gold') { this.gain({ gold: o.gold, ...(o.xp && { xp: o.xp }) }); if (o.it && !this.receive(o.it).ok) s.gold += sellOf(o.it); return {}; }
    if (o.k === 'gift') { let ph = null; for (const id of o.ids) { const g = giftsOf(s.beast).find((x) => x.id === id) || giftsOf(s.beast)[0]; s.lastGift = g.id; const r = g.do(this); if (r?.phase) ph = chain(ph, r.phase); } return ph ? { phase: ph } : {}; }
    if (o.k === 'up') { const r = this.offerUpgrade(); if (r.phase) for (let i = 1; i < (o.n || 1); i++) chain(r.phase, { kind: 'upgrade' }); return r; }
    if (o.k === 'skill') return this.offerTraining();
    const r = this.offerCharm(); if (r.phase && o.up) r.phase.up = o.up; return r;
  }
  claimLevel(i = 0) {
    const s = this.s, o = s.phase.opts?.[i]; if (s.phase.kind !== 'level' || !o) return { ok: false, why: 'Không có thưởng lên cấp.' };
    s.pendingLevels--; s.gold += 2; const n = this.grant(o); if (n.phase) s.phase = n.phase; else this.endHourNoXp();
    return { ok: true, it: o.it };
  }
  /** Chọn thưởng ở mốc thắng hoặc ở mạng cuối. */
  pickGoal(i) {
    const s = this.s, o = s.phase.opts?.[i]; if (!['mile', 'fate'].includes(s.phase.kind) || !o) return { ok: false, why: 'Không chọn được lúc này.' };
    const n = this.grant(o); if (n.ok === false) return n; if (n.phase) s.phase = n.phase; else this.endHour(); return { ok: true, it: n.it };
  }
  goalPhase(kind, def, x) { return { kind, ...x, opts: def.opts.map((o, i) => (o.do ? { k: 'do', i } : this._offer(o, this.s.level, 1))) }; }
  endHourNoXp() { const s = this.s; if (s.pendingLevels > 0) s.phase = this.levelPhase(s.level - s.pendingLevels + 1); else this.nextHour(); }
  nextHour() {
    const s = this.s; s.hour++;
    if (s.hour >= HOURS.length) { s.hour = 0; s.day++; s.gold += s.income; this.say('day', { day: s.day, income: s.income }); this.runEv('dayStart'); }
    this.runEv('hourStart'); this.enterHour();
  }

  // ── đấu
  spec(extra = {}) {
    const s = this.s, c = (x) => x && { id: x.id, tier: x.tier, ...(x.charm && { charm: x.charm }), ...(x.grow && { grow: x.grow }), ...(x.plus && { plus: x.plus }), ...(x.mod && { mod: x.mod }) };
    return { name: 'Bạn', core: s.beast, level: s.level, lock: lockAt(s.level) + s.lockBonus, rage: s.rage, gold: s.gold, ring: s.ring.map((r) => ({ ...c(r), at: r.at, ...(r.in?.length && { in: r.in.map(c) }) })), disk: c(s.disk), joint: c(s.joint), tip: c(s.tip), launcher: c(s.launcher), training: [...s.training], ...extra };
  }
  rollRivals() {
    const s = this.s, l = RIVALS.filter((r) => !r.boss && r.day <= s.day && r.day > Math.min(s.day, 9) - 7), out = [];
    for (let d = 0; d < 3 && l.length; d++) { const r = l.splice(this.int(l.length), 1)[0]; out.push({ id: r.id, hard: d, seed: this.int(1e9), gold: 3 + d * 2 + Math.floor(s.day / 3), xp: 2 + d }); }
    // Đã thành lối chơi thì trong ba con luôn có một con hợp bài.
    const b = s.day >= 3 && this.build, fit = b && RIVALS.filter((r) => !r.boss && r.day <= s.day && fits(r, b));
    if (fit?.length && !out.some((o) => fits(RIVAL[o.id], b))) { const o = out[this.int(out.length)]; o.id = fit[this.int(fit.length)].id; }
    // Ngày 5, 8, 11: con khó nhất là trùm, thắng thì chọn một món huyền thoại.
    if (BOSS_DAYS.includes(s.day)) { const bs = RIVALS.filter((r) => r.boss && r.day <= s.day); if (bs.length) { const r = bs[this.int(bs.length)]; out[2] = { id: r.id, hard: 2, boss: 1, seed: this.int(1e9), gold: 10 + s.day, xp: 5 }; } }
    for (const o of out) o.edge = !!b && fits(RIVAL[o.id], b);
    return out;
  }
  rivalSpec(o) { return rivalSpec(o.id, this.s.day, o.hard + (o.boss ? 1 : 0), o.seed); }
  chooseRival(i) { const s = this.s, o = s.phase.opts?.[i]; if (s.phase.kind !== 'rivals' || !o) return { ok: false, why: 'Không chọn được lúc này.' }; s.phase = { kind: 'fight', pvp: 0, rival: o, foe: this.rivalSpec(o), edge: o.edge }; return { ok: true }; }
  rollGhost() {
    // Thắng nhiều hơn thua từ bốn trận: gặp người đi trước một ngày.
    const s = this.s, day = Math.min(s.day + (s.day > 2 && s.wins - s.losses >= 4 ? 1 : 0), Run.ghosts.length || 1), pool = Run.ghosts[day - 1] || [];
    if (!pool.length) return synthGhost(s.day, this.int(1e9));
    // Bóng hợp sức: đang thắng nhiều thì gặp bàn mạnh, đang thua thì gặp bàn nhẹ; ngày đầu luôn nhẹ. Không gặp lại bàn vừa gặp.
    const n = s.wins + s.losses, want = s.day === 1 ? 0.1 : (0.02 + 0.9 * ((s.wins + 1) / (n + 2))) * (s.day === 2 ? 0.6 : s.day === 3 ? 0.75 : s.day === 4 ? 0.88 : 1), near = pool.map((g, i) => [i, Math.abs((g.p ?? 0.5) - want)]).filter(([i]) => !(s.met || []).includes(day * 100 + i)).sort((x, y) => x[1] - y[1]).slice(0, 5), i = (near[this.int(near.length)] || [this.int(pool.length)])[0];
    s.met = [...(s.met || []), day * 100 + i].slice(-10); const { p, ...g } = pool[i]; return { ...g, name: GHOST_NAMES[this.int(GHOST_NAMES.length)] };
  }
  fightSeed() { return (this.s.seed ^ (this.s.day * 7919 + this.s.hour * 104729)) >>> 0; }
  finish(res) {
    const s = this.s, ph = s.phase, won = res.win === 0; if (ph.kind !== 'fight') return { ok: false, why: 'Không có trận nào.' };
    s.gold += res.gold || 0; s.hist.push({ day: s.day, pvp: ph.pvp, won, how: res.how, foe: ph.foe.name });
    const out = { ok: true, won, how: res.how, pvp: !!ph.pvp, bonusGold: Math.round(res.gold || 0) };
    for (const { it, loc } of this.all()) if (won && loc.zone !== 'bench') { const p = PART[it.id], v = val(p, it.tier); if (p.on?.grow) it.grow = (it.grow || 0) + p.on.grow(v); if (p.on?.growAll) for (const y of this.all()) if (PART[y.it.id].tags.includes('an')) y.it.grow = (y.it.grow || 0) + p.on.growAll(v); }
    const p0 = s.prestige; if (ph.pvp && !won) s.prestige -= s.day; // trừ trước rồi mới chạy part, kẻo đang đầy thì phần hồi bị trần nuốt mất
    this.runEv(won ? 'won' : 'lost', { pvp: ph.pvp }); if (won) this.runEv('ko', { how: res.how, pvp: !!ph.pvp, rival: ph.foe.rival || '' });
    if (ph.pvp) {
      if (won) { s.wins++; s.gold += 3; out.gold = 3; this.addXp(1); } else { out.lost = Math.max(0, p0 - Math.max(0, s.prestige)); s.losses++; }
      // Lần đầu cạn uy tín thì được cứu một lần, kèm quà để lội ngược dòng.
      if (s.prestige <= 0 && !s.fated && s.wins < WIN_GOAL) { s.fated = 1; s.prestige = 1; out.fate = 1; this.say('fate', {}); this.addXp(4); s.phase = this.goalPhase('fate', FATE); return out; }
      if (s.wins >= WIN_GOAL || s.prestige <= 0) { s.prestige = Math.max(0, s.prestige); s.phase = { kind: 'over', won: s.wins >= WIN_GOAL }; this.say('over', { won: s.wins >= WIN_GOAL }); return out; }
      if (won && MILE[s.wins]) { out.mile = s.wins; s.phase = this.goalPhase('mile', MILE[s.wins], { wins: s.wins }); return out; }
      this.endHour(); return out;
    }
    if (won) {
      const o = ph.rival; s.gold += o.gold; this.addXp(o.xp); out.gold = o.gold; out.xp = o.xp;
      if (ph.edge) { s.gold += 2; out.gold += 2; out.edge = 1; }
      const tr = !o.boss && TEACH[o.id]?.filter((t) => !s.training.some((x) => trOf(x).id === t)); // bí kíp chỉ học được từ quái này
      s.phase = { kind: 'parts', loot: 1, legend: o.boss ? 1 : 0, foe: ph.foe.name, opts: this.loot(o, ph.foe) };
      if (tr?.length && this.rnd() < [0.2, 0.35, 0.6][o.hard]) { const t = tr[this.int(tr.length)]; s.phase.then = { kind: 'training', from: ph.foe.name, opts: [t] }; }
      return out;
    }
    const g = 1 + Math.floor(ph.rival.gold * (1 - (res.left ?? 1)) * 0.8); s.gold += g; out.gold = g; this.endHour(); return out; // thua vẫn giữ vàng theo phần khoá đã phá
  }
}
// Lệnh nào làm xong cũng ngó lại một lượt: hai món vừa trùng bậc (nâng, đổi, tự sinh, quà đầu ngày) thì tự nhập một.
for (const k of ['takeGift', 'choose', 'buy', 'pick', 'pickEvent', 'move', 'inlay', 'sell', 'temper', 'reroll', 'leave', 'claimLevel', 'pickGoal', 'chooseRival', 'finish']) { const f = Run.prototype[k]; if (!f) throw new Error('thiếu lệnh ' + k); const mv = k === 'move' || k === 'inlay';
  Run.prototype[k] = function (...a) { const was = mv && JSON.stringify(this.find(a[0])?.loc), r = f.apply(this, a); this.settle(); if (mv && r.ok) this.moved(a[0], was); return r; }; }
Run.ghosts = [];
/** Dựng lại lượt chơi từ bản lưu, đúng loại của nó. */
Run.wrap = (s) => (s.lg ? Run.leagueWrap(s) : new Run(s));
/** Nạp bộ bóng người chơi (data/ghosts.js). */
export const setGhosts = (g) => { Run.ghosts = g; };

const mini = (seed) => { const r = new Run({ rs: seed >>> 0, day: 1, beast: 'chu-tuoc', ring: [], bench: [], level: 9, uid: 1 }); return r; };
const FILL = { 'nho-tim': ['am', 'lua'], 'keo-mut': ['thep', 'gio'], 'trung-kinh': ['thep', 'dat'], 'lat-dat': ['dat', 'thep'], 'da-tang': ['dat'], 'dia-cua': ['thep', 'set'], 'sau-rieng': ['dat', 'am'], 'dia-cau': ['set', 'gio'], 'ta-vang': ['thep', 'dat'], 'noi-com': ['lua', 'thep'], 'pha-le': ['set', 'am'], 'hac-thiet': ['lua', 'am'] };
/** Quái là chỗ nhặt đồ: bốn ngày đầu khoá mỏng và ít món, để người mới bấm bừa vẫn thắng. Từ ngày 5 trở đi khó dần theo sức. Hàng: ngày 1..4, cột: độ khó 0..2. */
const SOFT = [[0.4, 0.44, 0.5], [0.44, 0.5, 0.56], [0.54, 0.62, 0.7], [0.66, 0.78, 0.92]], FEW = [2, 1, 1, 0];
/** Bộ đồ của quay dị: hệ theo tính cách, số part và bậc theo ngày và độ khó 0..2. */
export function rivalSpec(id, day, hard, seed) {
  const R = mini(seed), rv = RIVAL[id]; R.s.day = Math.max(1, day - 1 + hard);
  const h = Math.min(2, hard), want = Math.max(1, Math.min(6, Math.ceil(day / 2) + hard + (day > 1 ? 1 : 0)) - (FEW[day - 1] || 0)), ring = []; let used = 0, guard = 0;
  const put = (id, tier) => { const n = PART[id].size; if (PART[id].slot !== 'ring' || used + n > want || ring.some((r) => r.id === id)) return; ring.push({ id, tier, at: used }); used += n; };
  // Bộ đồ theo đúng lối nó dạy: món chủ chốt trước, món phụ sau, còn trống thì lấp bằng đồ cùng hệ.
  const bd = BUILD[rv.build], deck = rv.deck || (bd ? [...bd.key, ...bd.plus] : []); for (const id of deck) if (PART[id]) put(id, Math.max(PART[id].tier, R.rollTier()));
  while (!rv.solo && !rv.only && used < want && guard++ < 20) { const it = R.rollPart((p) => p.slot === 'ring' && (rv.els || FILL[id] || ['thep']).includes(p.el) && p.size <= want - used, { any: true, not: ring.map((r) => r.id) }); put(it.id, it.tier); }
  const lv = Math.max(1, Math.round(1 + (day - 1) * 1.05 + (hard - 1) * 0.8)), t = Math.min(3, Math.floor((day + hard) / 4));
  return { name: rv.name, rival: id, core: 'thep', level: lv, lock: Math.round(lockAt(lv) * (SOFT[day - 1]?.[h] ?? 0.8 + hard * 0.14)), ring, disk: { id: 'dia-goc', tier: t }, joint: { id: 'khop-goc', tier: t }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: t }, training: [], stance: ['thang', 'nghieng', 'bo'][R.int(3)] };
}
/** Bóng dựng tạm khi chưa có data/ghosts.js. */
export function synthGhost(day, seed) {
  const R = mini(seed), ids = ['chu-tuoc', 'thanh-long', 'bach-ho', 'huyen-vu', 'cuu-vi-ho'], b = ids[R.int(5)], el = BEASTS[b].el; R.s.day = day; R.s.beast = b;
  const want = Math.min(6, 3 + Math.floor(day / 2)), ring = []; let used = 0, guard = 0;
  while (used < want && guard++ < 30) { const it = R.rollPart((p) => p.slot === 'ring' && (p.el === el || p.el === 'thep' || R.rnd() < 0.2) && p.size <= want - used, { not: ring.map((r) => r.id) }), n = PART[it.id].size; ring.push({ id: it.id, tier: it.tier, at: used }); used += n; }
  const lv = Math.min(MAX_LEVEL, 1 + Math.round((day - 1) * 1.15)), body = (slot, d0) => { if (day < 2 || R.rnd() < 0.3) return { id: d0, tier: 0 }; const it = R.rollPart((p) => p.slot === slot); return { id: it.id, tier: it.tier }; };
  const tr = [], ids2 = TRAINING_IDS.filter((t) => forBeast(TRAINING[t], b)); for (let i = 0; i < Math.floor(lv / 3); i++) { const t = ids2[R.int(ids2.length)]; if (!tr.includes(t)) tr.push(t); }
  return { name: GHOST_NAMES[R.int(GHOST_NAMES.length)], core: b, level: lv, ring, disk: body('disk', 'dia-goc'), joint: body('joint', 'khop-goc'), tip: body('tip', BEASTS[b].tip), launcher: body('launcher', 'day-keo'), training: tr, stance: ['thang', 'nghieng', 'bo'][R.int(3)] };
}
export { TRAINING };
