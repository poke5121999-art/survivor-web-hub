// Lượt chơi của các giải nhỏ: cùng khuôn trạng thái với Run (lưu, ghép, lắp dùng lại nguyên), chỉ khác nhịp: không ngày giờ, đánh trước rồi mới nhận đồ.
// `s.lg` là số giải, `s.n` là trận thứ mấy (từ 0). Pha: fight | parts (món rớt, hoặc món cứu khi thua: `mercy`) | over.
import { Run, rivalSpec, inPool } from './run.js'; import { round, doMod, fielded, formOf, place } from './forms.js';
import { sucTop, sucOf, sucFoe, promise, LEAD_BIG } from './suc.js';
import { ENC, GHOST_NAMES } from '../data/encounters.js';
import { LEAGUES } from './league.js';
import { BEASTS, RIVAL, RIVALS } from '../data/beasts.js';
import { w as t, has } from '../data/words.js';
import { PART, PARTS } from '../data/parts.js';
import { receipt } from '../data/value.js';
import { verbOf, linkOf, linksOf, LINK_K } from '../data/verbs.js';
import { BIG_TYPE, fearOf, typeOf, typeOfVerb } from '../data/types.js';

const NO_ULT = -1e6, BODY = { disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } };
/** Món của giải 1: mỗi động từ hai món, trừ Húc. Giải 2 thêm họ món của linh thú mới. Động từ và số in trên thẻ ở data/verbs.js. */
const POOL = { 1: ['nanh-than', 'ot-hiem', 'ran-luc', 'ong-tiem', 'keo-deo', 'cuc-gach-xep-hang', 'mong-ho', 'meo-mun', 'oc-long'], 2: ['dao-xung', 'bua-dap-da', 'que-kem', 'vot-muoi', 'kim-thu-loi'] };
/** Địch của giải 1: nhẹ hơn luật thường. `open` là nhịp mở bài (giây): trận ngắn thì đòn nặng sớm. */
const R = (...l) => l.map((id, i) => ({ id, tier: 0, at: i * 2 }));
/** Đeo món bậc Bạc mà khoá mỏng: địch kiểu Công chỉ thật sự sợ Đỡ và Băng khi trận ngắn (khoá Kẹo Mút, Bút Chì quá 200 thì hết sợ, đo bằng tools/types.mjs foe). */
const R2 = (...l) => R(...l).map((x) => ({ ...x, tier: 1 }));
/** lock: khoá, mul: đánh đau gấp mấy. Dò bằng tools/keo.mjs tune cho người chơi tạm thắng dần khó: giải 1 (tools/four.mjs, chọn món đại) .98 .90 .75 .55, giải 2 từ .76 xuống .48. */
export const FOES = [
  { get name() { return t('foe1'); }, look: 'nap-keng', core: 'thep', ring: [{ id: 'nanh-than', tier: 0, at: 0 }], lock: 26, level: 1, open: 2.5, suc: 12 },
  // Bốn trận, chừng năm phút, rồi tới chợ: Bánh Bao (Thủ) ai cũng thắng, Gà (Công) là lựa chọn thật đầu tiên, trùm Gấu (Thủ). Vịt mở màn giải 2.
  { rival: 'banh-bao', does: 'shield', lock: 230, mul: 0.9, level: 1, open: 3, suc: 44, ring: R('cuc-gach-xep-hang', 'mong-ho') },
  { rival: 'ga-choi', does: 'cut', lock: 281, mul: 1.23, level: 1, open: 4, suc: 54, ring: R('mong-ho', 'meo-mun') },
  { rival: 'gau-bong', does: 'big', lock: 278, mul: 1.45, level: 1, open: 4.5, big: 1.24, suc: 70, ring: R('keo-deo', 'oc-long', 'ong-tiem') },
];
export const FOES2 = [
  { rival: 'vit-vang', rage: 32, does: 'evade', lock: 312, mul: 1.3, suc: 46, open: 3, ring: R('ot-hiem', 'ran-luc') },
  { rival: 'keo-mut', rage: 32, does: 'reach', lock: 190, mul: 1.19, suc: 61, open: 3.5, ring: R2('mong-ho', 'dao-xung') },
  { rival: 'nho-tim', rage: 32, does: 'boom', lock: 290, mul: 1.34, suc: 77, open: 4, ring: R('ran-luc', 'ong-tiem', 'mong-ho') },
  { rival: 'but-chi', rage: 32, does: 'crit', lock: 190, mul: 1.22, suc: 101, open: 4, ring: R2('oc-long', 'dao-xung') },
  { rival: 'lat-dat', type: 'thu', rage: 32, does: 'stay', lock: 240, mul: 1.55, suc: 123, open: 4.5, ring: [{ id: 'mong-ho', tier: 1, at: 0 }, { id: 'oc-long', tier: 2, at: 2 }, { id: 'cuc-gach-xep-hang', tier: 0, at: 4 }] },
  { rival: 'am-sieu-toc', rage: 32, does: 'burn', lock: 433, mul: 1.45, suc: 153, open: 4.5, ring: R('nanh-than', 'oc-long', 'ran-luc') },
  { rival: 'tu-lanh', rage: 32, does: 'freeze', lock: 380, mul: 1.37, suc: 179, open: 5, big: 1.2, ring: [{ id: 'que-kem', tier: 1, at: 0 }, { id: 'cuc-gach-xep-hang', tier: 0, at: 2 }, { id: 'nanh-than', tier: 2, at: 4 }] },
];
/** Số trên đầu địch tụt một phần thì khoá nó phải tụt mấy phần để ở đúng số vẫn thắng 3 trong 4 (tools/promise.mjs). */
const LESS = 1.2;
/** Hai món mời đầu bảng được chênh nhau chừng này phần thắng; quá thì phạt [ngưỡng, nặng]. Hai số sau, chỉ ở giải 1: món nhất và món tệ nhất, để chọn thanh dài nhất không ăn đứt chọn đại (tools/four.mjs). */
/** Một bộ mời có món nối thành dãy ba thì được ưu tiên chừng này (Road.cands đánh dấu `grow`). */
const GROW = 2;
export const GAP = [0.03, 40, 0.03, 50];
const FOE_OF = { 1: FOES, 2: FOES2 };
/** Trận mở đầu ai vào cũng thấy: chọn sẵn vài hạt giống thắng gọn trong 6 tới 8 giây, chạm nhau sớm (tools/first-tune.mjs). */
export const SURE = [228, 301];

/** Tên ngắn hai chữ; lên bậc vẫn giữ tên, người mới khỏi tưởng là món khác. */
export const nick = (id) => (has('nick:' + id) ? t('nick:' + id) : PART[id].name);
export class LRun extends Run {
  /** Mọi món giải này có thể rớt hoặc bán. */
  static pool(lg) { return Object.entries(POOL).filter(([k]) => k <= lg).flatMap(([, l]) => l); }
  get L() { return LEAGUES[this.s.lg]; }
  get open() { return 6; }
  /** carry: vòng món mang theo từ giải trước, [{ id, tier, at }]. Con quay đi tiếp nguyên vẹn, chỉ thêm lỗ mới. */
  static start(beast, seed = (Math.random() * 1e9) | 0, lg = 1, carry = null) {
    const L = LEAGUES[lg], s = { v: 1, lg, seed, rs: seed >>> 0, beast, day: 1, hour: 0, gold: 0, ...(L.hearts && { hearts: L.hearts }), income: 0, prestige: 20, wins: 0, losses: 0, level: 1, xp: 0, lockBonus: 0, rage: 0, uid: 1, n: 0, lost: 0, ring: [], disk: null, joint: null, tip: null, launcher: null, bench: [], training: [], phase: null, hist: [], seen: [] };
    const r = new LRun(s); for (const z in BODY) s[z] = r.item(BODY[z].id, 0); s.tip = r.item(BEASTS[beast].tip, 0); if (lg > 1) s.lockBonus = 40 * (lg - 1); if (carry?.length) { s.carried = carry.length; for (const x of carry) { if (!PART[x.id]) continue; const o = r.occupied(), at = L.holes.includes(x.at) && !o[x.at] ? x.at : L.holes.find((a) => !o[a] && !carry.some((y) => y.at === a)) ?? null; if (at != null) s.ring.push({ ...r.item(x.id, x.tier || 0), at }); } } else if (lg > 1) { r.receive(r.item(BEASTS[beast].start[0], 0), { zone: 'ring', at: 0 }); r.log.length = 0; } r.toFight(); return r;
  }
  /** Lỗ kế tiếp sẽ sáng: null khi mọi lỗ của giải đã đầy. */
  get hole() { const o = this.occupied(); return this.L.holes.find((a) => !o[a]) ?? null; }
  /** Còn mời món mới được không; món đang có (để nhận ra món trùng); bậc của món mới thường và món lạ. Hành Trình đổi bốn cái này (run/road.js). */
  get room() { return this.hole != null; }
  get owned() { return this.s.ring; }
  get shelf() { return this.s.pool || LRun.pool(this.s.lg); }
  newT() { return 0; }
  oddT(n) { return n > 3 && this.rnd() < 0.5 ? 2 : 1; }
  /** Mọi lỗ còn trống, và các mối thành ra nếu đặt món này vào lỗ `at`. */
  get free() { const o = this.occupied(); return this.L.holes.filter((a) => !o[a]); }
  linksAt(it, at) { return linksOf([...this.s.ring.filter((x) => x.at !== at && x.uid !== it.uid), { id: it.id, at }]).filter((l) => l.a === at || l.b === at).map((l) => l.k); }
  bestHole(it) { let b = null, n = -1; for (const at of this.free) { const k = this.linksAt(it, at).length; if (k > n) { b = at; n = k; } } return b; }
  /** Đổi chỗ món trên vòng: sang lỗ trống thì dời, trúng món khác thì hoán đổi. */
  shift(from, to) { const r = this.s.ring, a = r.find((x) => x.at === from), b = r.find((x) => x.at === to); if (!a || from === to || !this.L.holes.includes(to)) return false; a.at = to; if (b) b.at = from; return true; }
  foeSpec(n = this.s.n) {
    const s = this.s;
    const f = { level: 1, ...FOE_OF[this.s.lg][n] }, rv = f.rival && RIVAL[f.rival]; const less = 0.93 ** Math.min(4, s.hist.filter((h) => h.n === n && !h.won).length); /* thua rồi thì nó yếu đi thật, và con số trên đầu nó tụt đúng chừng đó */ return { core: 'thep', ring: [], training: [], rage: NO_ULT, stance: 'nghieng', ...BODY, ...f, lock: Math.round(f.lock * less ** LESS), suc: Math.round(f.suc * less), ...(s.taken && { paw: { id: s.taken.id, tier: s.taken.tier } }), name: f.name || (has('rv:' + f.rival) ? t('rv:' + f.rival) : rv.name) };
  }
  /** Địch của trận tới, biết trước lúc chọn món. Đang chọn món sau trận thắng thì là trận kế, sau trận thua thì vẫn con đó. */
  get nextFoe() { const s = this.s, ph = s.phase; const n = ph.kind === 'parts' && !ph.mercy ? s.n + 1 : s.n; return n < this.L.fights ? this.foeSpec(n) : null; /* hết giải thì không còn ai */ }
  /** Hệ mà địch này sợ, hoặc null. */
  static fear(foe) { return (foe && typeOfVerb(fearOf(foe)[0])) || null; }
  toFight() { const s = this.s; s.phase = { kind: 'fight', pvp: 0, n: s.n, foe: this.foeSpec() }; }
  fightSeed() { const s = this.s; return s.lg === 1 && s.n === 0 ? SURE[s.seed % SURE.length] : (s.seed ^ ((s.n + 1) * 7919 + s.lost * 104729)) >>> 0; }
  spec(extra = {}) { const q = super.spec({ stance: 'nghieng', ...extra }); q.open = this.s.phase.foe?.open; q.hw = this.s.lg === 1 ? 1 : 0.85; if (this.s.lg === 1 && this.s.n < this.L.fights - 1) q.nocut = 1; q.links = linksOf(q.ring); q.nofall = this.s.lg; if (this.s.lg === 1) q.cling = 1; /* giải 1 không ai trong tay người chơi bị hất văng */ if (this.s.phase.foe?.suc && this.s.n + this.s.lg > 1) Object.assign(q, promise(q, this.s.phase.foe)); if (this.s.n < this.L.ultFrom) q.rage = NO_ULT; else q.rage = this.s.lg === 1 ? 50 : 20; return q; }
  /** Mỗi món của một bên đã làm được bao nhiêu: đòn của nó, cộng lửa hay độc nó châm, cộng Giáp nó dựng. [{ id, tier, verb, n }], giỏi nhất đứng đầu. */
  works(res, side, ring) {
    const sum = {}, own = (v) => ring.filter((r) => verbOf(r.id) === v), put = (id, n) => { sum[id] = (sum[id] || 0) + n; }; for (const p of res.parts?.[side] || []) if (p.slot === 'ring' && verbOf(p.id)) put(p.id, p.dmg); else if (p.id === 'burn' || p.id === 'poison') { const l = own(p.id); for (const r of l) put(r.id, p.dmg / l.length); if (!l.length) put(p.id, p.dmg); } else put(p.id === 'ult' ? 'ult' : 'ram', p.dmg);
    const card = {}; for (const x of receipt(ring, { ...res, parts: res.parts || [[], []], guard: res.guard || [[], []] }, side, this.s.lg)) card[x.id] = Math.max(card[x.id] || 0, x.n); // cùng đơn vị với số trên thẻ (T: data/value.js)
    for (const id in card) if (verbOf(id)) sum[id] ??= 0; return Object.entries(sum).map(([id, n]) => ({ id, tier: ring.find((r) => r.id === id)?.tier || 0, verb: verbOf(id) || id, raw: Math.round(n), n: card[id] ?? Math.round(n) })).filter((x) => x.n >= 1).sort((a, b) => b.n - a.n);
  }
  /** Chuyện của trận vừa xong: hai món giỏi nhất của mình, món đau nhất của địch, và nếu thua thì vì đâu. */
  story(res, foe, won) {
    const s = this.s, A = this.works(res, 0, s.ring), B = this.works(res, 1, foe.ring || []), T = res.tale || [], my = T[0] || { jam: {} }, his = T[1] || { jam: {} }, max = res.max?.[0] || 1; s.per ||= {}; for (const x of A) if (PART[x.id]) s.per[x.id] = (s.per[x.id] || 0) + x.n;
    s.lk ||= {}; for (const l of linksOf(s.ring)) { const a = s.ring.find((x) => x.at === l.a), b = s.ring.find((x) => x.at === l.b), n = (LINK_K / (1 + LINK_K)) * [a, b].reduce((q, x) => q + (A.find((y) => y.id === x.id)?.n || 0), 0), k = [a.id, b.id, l.k].join('|'); if (n) s.lk[k] = Math.round((s.lk[k] || 0) + n); }
    const out = { won: won ? 1 : 0, how: res.how, foe: foe.rival, mine: A.filter((x) => PART[x.id]).slice(0, 2), his: B[0] || null }; if (won) return out;
    const jam = Object.entries(my.jam).sort((a, b) => b[1] - a[1])[0], hit = B.find((x) => x.verb !== 'shield'), c = [['main', (hit?.raw || 0) / max * 0.4, { verb: hit?.verb || 'ram', n: hit?.raw || 0 }]]; if (res.how === 'time') c.push(['time', 0.45, {}]); if (jam?.[1] >= 3) c.push(['jam', jam[1] * 0.07, { id: jam[0], n: jam[1] }]); if (his.douse > 0.12 * max) c.push(['douse', his.douse / max, { n: Math.round(his.douse) }]); if (my.melt > 0.15 * max) c.push(['melt', my.melt / max, { n: Math.round(my.melt) }]); if (my.miss >= 4) c.push(['miss', my.miss * 0.05, { n: my.miss }]); if (res.how === 'spin') c.push(['spin', 0.45, {}]); if (res.how === 'out') c.push(['out', 9, {}]);
    const [k, , d] = c.sort((a, b) => b[1] - a[1])[0]; out.cause = { k, ...d }; return out;
  }
  /** Bốc `k` món, không món nào trùng động từ: một món địch sắp tới sợ, một món ăn với bàn của mình (trùng để ghép, hoặc đứng cạnh thì thành mối), còn lại may rủi. n: trận sắp đánh. */
  offer(k, dup, tier = () => 0, n = this.s.n) {
    const s = this.s, own = s.ring.filter((x) => x.tier < 3), out = [], mine = (id) => this.owned.find((x) => x.id === id), one = (l) => l[this.int(l.length)], free = (id) => !out.some((x) => verbOf(x.id) === verbOf(id)), add = (id) => { if (!id || !free(id)) return; const m = mine(id); if (m ? m.tier < 3 : this.room) out.push(this.item(id, m ? m.tier : tier())); }, fear = LRun.fear(this.foeSpec(n)), pool = this.shelf.filter((id) => { const m = mine(id); return m ? m.tier < 3 : this.room; });
    if (!this.room && own.length <= 1) return own.map((x) => this.item(x.id, x.tier));
    add(one(pool.filter((id) => PART[id].slot === 'ring' && typeOf(id) === fear))); if (out.length < k && dup && own.length) { const x = one(own); add(x.id); }
    if (out.length < Math.min(2, k) && s.ring.length) add(one(pool.filter((id) => !mine(id) && free(id) && s.ring.some((x) => linkOf(verbOf(id), verbOf(x.id))))));
    for (let g = 0; out.length < k && g < 60; g++) add(one(pool)); for (let i = out.length - 1; i > 0; i--) { const j = this.int(i + 1); [out[i], out[j]] = [out[j], out[i]]; } /* xáo bằng số lần tung cố định: sort() gọi hàm so sánh mấy lần là tuỳ trình duyệt, cùng hạt sẽ ra lượt khác */ return out;
  }
  /** Sau trận thua: `k` món, món đầu luôn khắc đúng con vừa thắng mình (nếu nó có hệ), và không bao giờ y hệt đám món vừa mời lần trước. */
  after(k) {
    const s = this.s, fear = LRun.fear(this.foeSpec(s.n)), mix = (l) => l.map((x) => [this.rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), mine = (id) => this.owned.find((x) => x.id === id), can = (id) => { const m = mine(id); return m ? m.tier < 3 : this.room; }, make = (id) => this.item(id, mine(id)?.tier ?? this.newT()), key = (l) => l.map((x) => x.id + x.tier).sort().join(), all = this.shelf.filter(can); let best = null; s.was = s.shown;
    for (let g = 0; g < 14; g++) { const out = [], put = (id) => { if (id && out.length < k && !out.some((x) => verbOf(x.id) === verbOf(id))) out.push(make(id)); }; put(mix(all.filter((id) => PART[id].slot === 'ring' && typeOf(id) === fear))[0]); for (const id of mix(all.filter(mine))) put(id); for (const id of mix(all)) put(id); if (!best || (out.length >= best.length && key(best) === s.shown)) best = out; if (key(out) !== s.shown) break; } s.shown = key(best); return mix(best);
  }
  // ───── ba món mời, ba lý do (V5): một món khắc địch, một món ăn với bàn đang có, một món mạnh hay lạ kéo bàn sang hướng khác.
  // Món nào cũng được đánh thử trên đúng bàn của người chơi trước khi bày (trang: luồng phụ ui/scout.js, chạy ngay trong lúc trận trước đang đánh; công cụ: LRun.eye).
  /** Các món đáng bày cho trận `n`, mỗi món kèm lý do. */
  cands(n) {
    const s = this.s, mix = (l) => l.map((x) => [this.rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), mine = (id) => this.owned.find((x) => x.id === id), hole = this.room, fear = LRun.fear(this.foeSpec(n)), all = this.shelf.filter((id) => { const m = mine(id); return m ? m.tier < 3 : hole; }), out = [], add = (id, tier, why) => { const o = out.find((x) => x.id === id && x.tier === tier); if (o) o.why[why] = 1; else out.push({ id, tier, why: { [why]: 1 } }); }, T = (id) => mine(id)?.tier ?? this.newT();
    for (const id of mix(all.filter((id) => PART[id].slot === 'ring' && typeOf(id) === fear)).slice(0, 4)) add(id, T(id), 'ctr');
    for (const id of mix(all.filter((id) => !mine(id) && s.ring.some((x) => linkOf(verbOf(id), verbOf(x.id))))).slice(0, 4)) add(id, T(id), 'link'); for (const id of mix(all.filter(mine)).slice(0, 4)) { add(id, T(id), 'link'); if (T(id) > 0) add(id, T(id), 'odd'); }
    for (const id of mix(all.filter((id) => !mine(id))).slice(0, 5)) add(id, this.oddT(n), 'odd'); for (const x of out) if (this.hole != null && !mine(x.id) && this.linksAt({ id: x.id }, this.bestHole({ id: x.id })).length) x.why.join = 1; return out;
  }
  /** Cặp đấu nếu lắp món `c` rồi vào trận `n`. */
  trial(c, n) {
    const q = Run.leagueWrap(JSON.parse(JSON.stringify(this.s))), foe = this.foeSpec(n), m = q.s.ring.find((x) => x.id === c.id && x.tier === c.tier); q.s.n = n; if (m) m.tier++; else { const at = q.bestHole(c); if (at == null) return null; q.s.ring.push({ id: c.id, tier: c.tier, at, uid: -1 }); } q.s.phase = { kind: 'fight', foe }; return { me: q.spec(), foe };
  }
  /** Chọn `k` món (3, sau trận thua là 2) từ danh sách đã đánh thử (p: phần thắng): hai món đầu sát nhau (chênh quá GAP thì phạt nặng), món tệ nhất vẫn có cửa, đủ lý do, và món khắc địch không phải lúc nào cũng nhất.
   *  must: phải có món khắc địch. join: phải có một món thành mối với bàn đang có. ban: bộ vừa mời lần trước, không lặp. */
  static set3(l, ctr = 0.5, must = 0, ban = '', k = 3, join = 0, tight = 0) {
    let best = null; const W = (x, r) => !!x.why[r], go = (t, i) => { if (t.length < k) { for (; i < l.length; i++) if (!t.some((x) => verbOf(x.id) === verbOf(l[i].id))) go([...t, l[i]], i + 1); return; }
      if ((must && !t.some((x) => W(x, 'ctr'))) || (join && !t.some((x) => W(x, 'join'))) || (join === 2 && new Set(t.map((x) => x.lk).filter(Boolean)).size < 2) || (join === 1.5 && t.filter((x) => x.lk).length < 2) || (ban && t.map((x) => x.id + x.tier).sort().join() === ban)) return;
      const p = t.map((x) => x.p), hi = Math.max(...p), lo = Math.min(...p), top = t[p.indexOf(hi)], near = [...p].sort((a, b) => b - a)[1]; let g = 0; if (k === 3) { const [a, b, c] = t; if ([[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]].some(([x, y, z]) => W(x, 'ctr') && W(y, 'link') && W(z, 'odd'))) g += 2.4; }
      g -= Math.max(0, hi - near - GAP[0]) * GAP[1]; if (tight) g -= Math.max(0, hi - lo - GAP[2]) * GAP[3]; g -= Math.max(0, 0.4 - lo) * 14; if (W(top, 'ctr')) g -= ctr >= 0.4 ? 4 : 1.2; g -= Math.abs(hi - 0.72) * 1.2; if (t.some((x) => x.grow)) g += GROW; if (!best || g > best.g) best = { g, t }; };
    go([], 0); return best?.t || null;
  }
  /** Thay đám món vừa bày bằng bộ đã cân. l: cands() kèm p. Phần thắng đã thử của từng món nằm ở ph.win, cùng thứ tự ph.opts. */
  recast(l) {
    const s = this.s, ph = s.phase, shop = ph.kind === 'shop', k = shop ? 3 : ph.opts?.length, lost = ph.mercy || (shop && s.hist.length && !s.hist.at(-1).won); if ((ph.kind !== 'parts' && !shop) || (shop ? ph.stock.length !== 3 || ph.stock.some((x) => x.sold) : k !== 3 && !(ph.mercy && k === 2))) return false; s.cb ||= [0, 0]; ph.seenAll ||= l; const oks = l.filter((x) => x.p != null && !(ph.off || []).includes(x.id + x.tier)), buy = shop ? oks.filter((x) => this.price({ id: x.id, tier: x.tier }) <= s.gold) : oks, ok3 = buy.length > 3 && (!lost || buy.some((x) => x.why.ctr)) ? buy : oks;
    const must = lost && ok3.some((x) => x.why.ctr), join = !ph.mercy && (s.bonds || (s.lg === 1 && !s.lnk)) && ok3.some((x) => x.why.join), rate = s.cb[1] ? s.cb[0] / s.cb[1] : 0.45, ban = ph.mercy ? s.was : s.shown, t = (join && s.bonds && !s.first && (LRun.set3(ok3, rate, must, ban, k, 2, s.lg === 1) || LRun.set3(ok3, rate, must, ban, k, 1.5, s.lg === 1))) || LRun.set3(ok3, rate, must, ban, k, join, s.lg === 1) || (join && LRun.set3(ok3, rate, must, ban, k, 0, s.lg === 1)); if (!t) return false; s.shown = t.map((x) => x.id + x.tier).sort().join(); if (t.some((x) => x.why.join)) s.lnk = 1;
    const hi = t.reduce((a, b) => (b.p > a.p ? b : a)); s.cb[1]++; if (hi.why.ctr) s.cb[0]++; const its = t.map((x) => [this.rnd(), this.item(x.id, x.tier), x.p]).sort((a, b) => a[0] - b[0]); ph.win = its.map((x) => x[2]); if (shop) ph.stock = its.map(([, it]) => ({ it, cost: this.price(it) })); else ph.opts = its.map((x) => x[1]); return true;
  }
  /** Công cụ và bot: LRun.eye(cặp đấu) trả phần thắng ngay; trang thì để ui/scout.js lo. */
  weigh(n) { if (!LRun.eye) return; this.recast(this.cands(n).map((c) => { const t = this.trial(c, n); return { ...c, p: t ? LRun.eye(t.me, t.foe, (this.s.seed ^ (n * 977)) >>> 0) : null }; })); }
  drops(k, n) { const s = this.s; return s.n === 0 && !s.lost ? [this.item('nanh-than', 0), this.item('mong-ho', 0)] : this.offer(k, k > 2 && this.rnd() < 0.5, () => 0, n); }
  /** Lắp món thứ i vừa rớt. Trả { it, at, merged }: màn hình cần biết nó vào lỗ nào hay nhập vào món nào. */
  pick(i, hole) {
    const s = this.s, ph = s.phase, it = ph.opts?.[i]; if (ph.kind !== 'parts' || !it) return { ok: false, why: t('noPick') };
    const h = this.heir(it), at = h ? h.it.at : hole ?? this.bestHole(it), r = this.receive(it, h ? undefined : { zone: 'ring', at }); if (!r.ok) return r;
    if (!ph.mercy) s.n++; this.toFight(); return { ...r, at, it: r.merged || it, from: it };
  }
  /** Sau trận thua: không lấy món nào, vào đánh lại ngay. */
  skip() { if (this.s.phase.kind !== 'parts' || !this.s.phase.mercy) return { ok: false }; this.toFight(); return { ok: true }; }
  // ───── giải 2: vàng và sạp ba món
  stock3() { const s = this.s; return this.offer(this.L.shop, this.rnd() < 0.6, () => (s.n > 2 && this.rnd() < 0.3 ? 1 : 0)).map((it) => ({ it, cost: this.price(it) })); }
  buy(i, hole) { const x = this.s.phase.stock?.[i], h = x && this.heir(x.it); if (x && !x.sold && !h && this.hole == null) return { ok: false, full: 1, why: t('full') }; const at = h ? h.it.at : hole ?? (x && this.bestHole(x.it)), prev = h && { ...h.it }, r = super.buy(i, h ? undefined : { zone: 'ring', at }); return r.ok ? { ...r, at, it: r.merged || x.it, from: x.it, prev } : r; }
  /** Lật hàng: một vàng, ba món khác. Mở từ sạp thứ hai, để lần đầu vào sạp chỉ học mỗi chuyện mua. */
  get canFlip() { const s = this.s; return !!this.L.flip && s.phase.kind === 'shop' && s.gold >= 1 && s.hist.length > 1; }
  flip() { const s = this.s, ph = s.phase; if (!this.canFlip) return { ok: false }; s.gold--; const old = ph.stock.filter((x) => !x.sold).map((x) => x.it.id + x.it.tier), same = !ph.stock.some((x) => x.sold) && ph.seenAll; ph.off = [...(ph.off || []), ...old]; if (!same || !this.recast(ph.seenAll)) { let l = null; for (let i = 0; i < 6; i++) { const n = this.stock3(); if (!l || n.filter((x) => old.includes(x.it.id + x.it.tier)).length < l.filter((x) => old.includes(x.it.id + x.it.tier)).length) l = n; } ph.stock = l; } return { ok: true }; }
  leave() { if (this.s.phase.kind !== 'shop') return { ok: false, why: t('noLeave') }; this.toFight(); return { ok: true }; }
  finish2(won, out) {
    const s = this.s; if (!won && --s.hearts <= 0) { s.phase = { kind: 'over', won: 0 }; return { ...out, over: 1, heart: 1 }; } if (won) s.n++; if (s.n >= this.L.fights) { s.phase = { kind: 'over', won: 1 }; return { ...out, over: 1 }; }
    const g = won ? 4 + (s.n > 3 ? 1 : 0) : 3; s.gold += g; s.phase = { kind: 'shop', id: 'hem', stock: this.stock3(), rerolls: 0, why: out.why }; this.weigh(s.n); return { ...out, gold: g, ...(!won && { heart: 1 }) };
  }
  finish(res) {
    const s = this.s, ph = s.phase, won = res.win === 0; if (ph.kind !== 'fight') return { ok: false, why: t('noFight') };
    s.hist.push({ n: s.n, won, how: res.how, foe: ph.foe.name }); s.dmg = (s.dmg || 0) + (res.total?.[0] || 0); { const b = (s.by ||= {}), put = (k, n) => { if (k && n > 0) b[k] = Math.round((b[k] || 0) + n); }; for (const p of res.parts?.[0] || []) put({ burn: 'burn', poison: 'poison' }[p.id] || (p.slot === 'ring' && verbOf(p.id)), p.dmg); for (const p of res.guard?.[0] || []) put(verbOf(p.id) === 'shield' && 'shield', p.arm); } if (won) s.wins++; else s.lost++; const why = this.story(res, ph.foe, won); if (this.L.shop) return this.finish2(won, { ok: true, won, why });
    if (won && s.taken) { const o = this.occupied(), at = this.free[0] ?? [2, 5].find((a) => !o[a]); if (at != null) { s.ring.push({ ...s.taken, at }); s.back = 1; } s.taken = null; }
    if (won && s.n >= this.L.fights - 1) { s.phase = { kind: 'over', won: 1 }; return { ok: true, won, over: 1 }; }
    // Thua trùm: nó giật món yếu nhất của mình và ôm trên tay; chọn một trong hai món trùng rồi đánh đòi lại.
    let taken = 0; if (!won && s.n === this.L.fights - 1 && s.ring.length > 1) { if (!s.taken) { const x = [...s.ring].sort((a, b) => sucOf(a) - sucOf(b))[0]; s.ring.splice(s.ring.indexOf(x), 1); s.taken = { ...x }; } taken = 1; }
    const k = won ? this.L.drops[s.n] || 3 : 2; let opts = won || (s.n === 0 && !s.ring.length) ? this.drops(k, won ? s.n + 1 : s.n) : this.after(k); if (!opts.length) { this.toFight(); return { ok: true, won }; } // mọi món đã lên bậc cao nhất
    s.phase = { kind: 'parts', loot: 1, opts, ...(!won && { mercy: 1 }), ...(taken && { taken: 1 }), why }; this.weigh(won ? s.n + 1 : s.n); return { ok: true, won };
  }
}
/** Giải 3 và 4: màn xưởng thật nhưng chỉ bày thứ đã mở. Mỗi vòng ghé một hai chỗ rồi đấu; thua mất một tim, hết tim là hết lượt. */
export class GRun extends Run {
  get L() { return LEAGUES[this.s.lg]; }
  get open() { return Math.min(this.L.holes.length, 3 + Math.floor(this.s.n / 2)); }
  get bag() { return 4; }
  receive(it, loc) { const r = super.receive(it, loc); return r.ok ? r : { ...r, why: t('chestFull') }; }
  static start(beast, seed, lg) { const r = new GRun(Run.create(beast, seed).s), s = r.s; Object.assign(s, { lg, n: 0, lost: 0, hearts: LEAGUES[lg].hearts, gold: 5, income: 0 }); s.log = undefined; r.enterHour(); return r; }
  // Chưa mở thì không có: kinh nghiệm, nhiệm vụ in trên món, khảm.
  addXp() {} questEv() {} canInlay() { return false; } offerCharm() { return this.gain({ gold: 5 }); }
  sellable(p) { return p.slot === 'ring' ? p.size <= this.open : p.slot !== 'bag' && p.slot !== 'launcher' && this.L.body >= { disk: 1, joint: 3, tip: 3 }[p.slot]; }
  rollPart(filter, opt = {}) { return super.rollPart((p) => filter(p) && this.sellable(p), opt); }
  get hours() { return this.s.lg === 3 ? ['ghe', 'dau'] : ['ghe', 'ghe', 'dau']; }
  enterHour() {
    const s = this.s; s.day = 1 + Math.floor(s.n * 0.75); s.level = 1 + Math.floor(s.n * 0.6); if (this.hours[s.hour] === 'ghe') { s.phase = { kind: 'choose', opts: this.places() }; return; }
    // Đối thủ chọn theo SỨC: bốc một nắm rồi lấy con gần mức của trận này nhất, nên khó dần đều chứ không may rủi.
    const last = s.n >= this.L.fights - 1, l = RIVALS.filter((r) => (last ? r.boss && r.day <= 8 : !r.boss && r.day <= s.day + 2)), FO = formOf(s.lg)?.foe || this.L.foe, want = FO[Math.min(s.n, FO.length - 1)], c = []; for (let i = 0; i < 14; i++) if (s.n % 2 && s.n > 1 && !last) { const pool = Run.ghosts[this.int(Math.min(5, 1 + (s.n >> 1), Run.ghosts.length))] || []; if (pool.length) { const { p, ...g } = pool[this.int(pool.length)]; const q = { ...g, training: [], ring: [...g.ring], name: GHOST_NAMES[this.int(GHOST_NAMES.length)] }; while (q.ring.length > 1 && sucTop(q) > want * 1.12) q.ring.splice(q.ring.indexOf([...q.ring].sort((a, b) => sucOf(a) - sucOf(b))[0]), 1); /* bàn quá mạnh so với trận này thì tháo bớt món yếu nhất */ c.push(q); } } else c.push(rivalSpec(l[this.int(l.length)].id, 1 + this.int(s.day + 2), last ? 2 : this.int(3), this.int(1e9)));
    const foe = c.sort((a, b) => Math.abs(sucTop(a) - want) - Math.abs(sucTop(b) - want))[0] || rivalSpec(l[0].id, s.day, 1, 1); if (!this.L.stance) foe.stance = 'thang'; if (last) foe.suc = Math.round(sucFoe(foe) * 1.12); /* trùm lì hơn con số đoán từ món (đo bằng tools/promise.mjs) */ foe.tri = 1; foe.type = BIG_TYPE[foe.rival]; /* tam giác kiểu: data/types.js */ s.phase = { kind: 'fight', pvp: 0, n: s.n, rival: foe.rival ? { id: foe.rival, gold: 0, xp: 0 } : null, foe };
  }
  /** Chỗ ghé: giải 3 chỉ có sạp, giải 4 thêm sự kiện (chưa có trạm bùa). */
  places() { const sells = (e) => PARTS.filter((p) => !p.starter && !p.src && e.pick(p) && this.sellable(p) && inPool(this.s.beast, p)).length >= 5, ok = (id) => (ENC[id].kind === 'shop' ? sells(ENC[id]) : this.L.ev && !ENC[id].altar), out = []; for (let g = 0; g < 30 && out.length < this.L.places; g++) for (const id of this.rollChoices()) if (ok(id) && !out.includes(id) && out.length < this.L.places) out.push(id); return out; }
  /** Giải 4 chưa có bùa: sự kiện nào cho bùa thì trả bằng vàng. */
  addCharm() {}
  pickEvent(i) { const r = super.pickEvent(i); if (this.s.phase.kind === 'charm') { this.gain({ gold: 5 }); this.endHour(); } return r; }
  stock(e) { return super.stock({ ...e, n: this.L.shop }); }
  nextHour() { const s = this.s; s.hour++; if (s.hour >= this.hours.length) s.hour = 0; this.enterHour(); }
  spec(extra = {}) { const q = fielded(this, () => super.spec(this.L.stance ? extra : { ...extra, stance: 'thang' })), f = this.s.phase.foe; q.hw = this.s.lg === 3 ? 0.75 : 0.65; return f ? Object.assign(q, promise(q, f, LEAD_BIG)) : q; }
  get habit() { return this.L.stance ? super.habit : 'thang'; }
  fightSeed() { const s = this.s; return (s.seed ^ ((s.n + 1) * 7919 + s.lost * 104729 + (s.phase.set?.g || 0) * 15485863)) >>> 0; }
  /** Giải 3, vừa thắng một hiệp nên phải cất món hay nhất: lấy món thứ i trong rương lắp vào, i = -1 thì để trống (forms.js). */
  mod(i, at) { return doMod(this, i, at); }
  /** Giải 4: move(uid, 'main' | 'sub' | 'bench', at) dời món giữa hai con quay và rương (forms.js, place). Lệnh cũ move(uid, { zone }) giữ nguyên; món rời rương bằng lệnh cũ thì quên lỗ dự bị. */
  move(uid, loc, at) {
    const s = this.s; if (typeof loc !== 'string') { const r = super.move(uid, loc); if (s.sub) s.sub = s.sub.filter((c) => s.bench.some((x) => x.uid === c.uid)); return r; }
    const w = this.find(uid)?.loc, was = w && JSON.stringify(w), r = place(this, uid, loc, at); if (r.ok) { this.settle(); const l = this.find(uid)?.loc; if (l && (l.zone !== w.zone || l.zone === 'ring')) this.moved(uid, was); } return r;
  }
  finish(res) {
    if (this.s.phase.kind !== 'fight') return { ok: false, why: t('noFight') }; const R = round(this, res); if (R?.more) return R.out; if (R) res = { ...res, win: R.win }; // giải nhiều hiệp: chưa phân thắng bại thì đánh tiếp
    const s = this.s, ph = s.phase, won = res.win === 0, out = { ok: true, won, how: res.how, pvp: false, ...(R && { set: R.out.set }) }; s.hist.push({ n: s.n, won, how: res.how, foe: ph.foe.name }); s.dmg = (s.dmg || 0) + (res.total?.[0] || 0); { const b = (s.by ||= {}), put = (k, n) => { if (k && n > 0) b[k] = Math.round((b[k] || 0) + n); }; for (const p of res.parts?.[0] || []) put({ burn: 'burn', poison: 'poison' }[p.id] || (p.slot === 'ring' && verbOf(p.id)), p.dmg); for (const p of res.guard?.[0] || []) put(verbOf(p.id) === 'shield' && 'shield', p.arm); }
    if (won) { s.wins++; s.n++; } else { s.losses++; s.lost++; s.hearts--; out.lost = 1; } const g = (won ? 5 : 4) + Math.floor(s.n / 2); if (s.hearts <= 0 || s.n >= this.L.fights) { s.phase = { kind: 'over', won: s.hearts > 0 }; return out; }
    s.gold += g; out.gold = g; if (won && ph.foe.rival) { s.phase = { kind: 'parts', loot: 1, foe: ph.foe.name, opts: this.rollParts(3, (p) => p.slot === 'ring') }; return out; } this.nextHour(); return out;
  }
}
for (const k of ['finish']) { const f = GRun.prototype[k]; GRun.prototype[k] = function (...a) { const r = f.apply(this, a); this.settle(); return r; }; }
Run.league = (b, seed, lg, carry) => (lg > 2 ? GRun : LRun).start(b, seed, lg, carry); Run.leagueWrap = (s) => (s.lg > 2 ? new GRun(s) : new LRun(s));
