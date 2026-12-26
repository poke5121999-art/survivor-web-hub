// Lượt chơi của các giải nhỏ: cùng khuôn trạng thái với Run (lưu, ghép, lắp dùng lại nguyên), chỉ khác nhịp: không ngày giờ, đánh trước rồi mới nhận đồ.
// `s.lg` là số giải, `s.n` là trận thứ mấy (từ 0). Pha: fight | parts (món rớt, hoặc món cứu khi thua: `mercy`) | over.
import { Run, rivalSpec, inPool } from './run.js';
import { sucTop, sucOf, sucFoe, promise, LEAD_BIG } from './suc.js';
import { ENC, GHOST_NAMES } from '../data/encounters.js';
import { LEAGUES } from './league.js';
import { BEASTS, RIVAL, RIVALS } from '../data/beasts.js';
import { w as t, has } from '../data/words.js';
import { PART, PARTS } from '../data/parts.js';
import { verbOf, linkOf, linksOf } from '../data/verbs.js';
import { BIG_TYPE, fearOf, typeOf, typeOfVerb } from '../data/types.js';

const NO_ULT = -1e6, BODY = { disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } };
/** Món của giải 1: mỗi động từ hai món, trừ Húc. Giải 2 thêm họ món của linh thú mới. Động từ và số in trên thẻ ở data/verbs.js. */
const POOL = { 1: ['nanh-than', 'ot-hiem', 'ran-luc', 'ong-tiem', 'keo-deo', 'cuc-gach-xep-hang', 'mong-ho', 'meo-mun', 'oc-long'], 2: ['dao-xung', 'bua-dap-da', 'que-kem', 'vot-muoi', 'kim-thu-loi'] };
/** Địch của giải 1: nhẹ hơn luật thường. `open` là nhịp mở bài (giây): trận ngắn thì đòn nặng sớm. */
const R = (...l) => l.map((id, i) => ({ id, tier: 0, at: i * 2 }));
/** Đeo món bậc Bạc mà khoá mỏng: địch kiểu Công chỉ thật sự sợ Đỡ và Băng khi trận ngắn (khoá Kẹo Mút, Bút Chì quá 200 thì hết sợ, đo bằng tools/types.mjs foe). */
const R2 = (...l) => R(...l).map((x) => ({ ...x, tier: 1 }));
/** lock: khoá, mul: đánh đau gấp mấy. Dò bằng tools/keo.mjs tune cho người chơi tạm thắng dần khó: giải 1 .74 .70 .66 .50, giải 2 từ .76 xuống .48. */
const FOES = [
  { get name() { return t('foe1'); }, core: 'thep', ring: [{ id: 'nanh-than', tier: 0, at: 0 }], lock: 26, level: 1, open: 2.5, suc: 12 },
  // Thứ tự dạy đủ ba hệ: món đầu tiên rớt ra là Đốt (Bào) gặp Bánh Bao (Thủ); rồi Vịt (Bào) sợ Công, Gà (Công) sợ Thủ, trùm Gấu (Thủ) sợ Bào.
  { rival: 'banh-bao', does: 'shield', lock: 394, mul: 1.13, level: 1, open: 3, suc: 44, ring: R('cuc-gach-xep-hang', 'mong-ho') },
  { rival: 'vit-vang', does: 'evade', lock: 313, mul: 0.9, level: 1, open: 3.5, suc: 54, ring: R('ot-hiem', 'ran-luc') },
  { rival: 'ga-choi', does: 'cut', lock: 290, mul: 1.16, level: 1, open: 4, suc: 63, ring: R('mong-ho', 'meo-mun') },
  { rival: 'gau-bong', does: 'big', lock: 307, mul: 1.07, level: 1, open: 4.5, big: 1.24, suc: 84, ring: R('keo-deo', 'oc-long', 'nanh-than') },
];
const FOES2 = [
  { rival: 'nhim', rage: 32, does: 'thorn', lock: 220, mul: 1.11, suc: 46, open: 3, ring: R('ong-tiem', 'mong-ho') },
  { rival: 'keo-mut', rage: 32, does: 'reach', lock: 190, mul: 1.15, suc: 61, open: 3.5, ring: R2('mong-ho', 'dao-xung') },
  { rival: 'nho-tim', rage: 32, does: 'boom', lock: 290, mul: 1.08, suc: 77, open: 4, ring: R('ran-luc', 'ong-tiem', 'mong-ho') },
  { rival: 'but-chi', rage: 32, does: 'crit', lock: 190, mul: 1.23, suc: 101, open: 4, ring: R2('oc-long', 'dao-xung') },
  { rival: 'lat-dat', type: 'thu', rage: 32, does: 'stay', lock: 240, mul: 1.22, suc: 123, open: 4.5, ring: [{ id: 'mong-ho', tier: 1, at: 0 }, { id: 'oc-long', tier: 2, at: 2 }, { id: 'cuc-gach-xep-hang', tier: 0, at: 4 }] },
  { rival: 'am-sieu-toc', rage: 32, does: 'burn', lock: 433, mul: 0.88, suc: 153, open: 4.5, ring: R('nanh-than', 'oc-long', 'ran-luc') },
  { rival: 'tu-lanh', rage: 32, does: 'freeze', lock: 380, mul: 1.05, suc: 179, open: 5, big: 1.2, ring: [{ id: 'que-kem', tier: 1, at: 0 }, { id: 'cuc-gach-xep-hang', tier: 0, at: 2 }, { id: 'nanh-than', tier: 2, at: 4 }] },
];
/** Số trên đầu địch tụt một phần thì khoá nó phải tụt mấy phần để ở đúng số vẫn thắng 3 trong 4 (tools/promise.mjs). */
const LESS = 1.2;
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
  static start(beast, seed = (Math.random() * 1e9) | 0, lg = 1) {
    const L = LEAGUES[lg], s = { v: 1, lg, seed, rs: seed >>> 0, beast, day: 1, hour: 0, gold: 0, ...(L.hearts && { hearts: L.hearts }), income: 0, prestige: 20, wins: 0, losses: 0, level: 1, xp: 0, lockBonus: 0, rage: 0, uid: 1, n: 0, lost: 0, ring: [], disk: null, joint: null, tip: null, launcher: null, bench: [], training: [], phase: null, hist: [], seen: [] };
    const r = new LRun(s); for (const z in BODY) s[z] = r.item(BODY[z].id, 0); s.tip = r.item(BEASTS[beast].tip, 0); if (lg > 1) { s.lockBonus = 40 * (lg - 1); r.receive(r.item(BEASTS[beast].start[0], 0), { zone: 'ring', at: 0 }); r.log.length = 0; } r.toFight(); return r;
  }
  /** Lỗ kế tiếp sẽ sáng: null khi mọi lỗ của giải đã đầy. */
  get hole() { const o = this.occupied(); return this.L.holes.find((a) => !o[a]) ?? null; }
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
  get nextFoe() { const s = this.s, ph = s.phase; return this.foeSpec(ph.kind === 'parts' && !ph.mercy ? s.n + 1 : s.n); }
  /** Hệ mà địch này sợ, hoặc null. */
  static fear(foe) { return (foe && typeOfVerb(fearOf(foe)[0])) || null; }
  toFight() { const s = this.s; s.phase = { kind: 'fight', pvp: 0, n: s.n, foe: this.foeSpec() }; }
  fightSeed() { const s = this.s; return s.lg === 1 && s.n === 0 ? SURE[s.seed % SURE.length] : (s.seed ^ ((s.n + 1) * 7919 + s.lost * 104729)) >>> 0; }
  spec(extra = {}) { const q = super.spec({ stance: 'nghieng', ...extra }); q.open = this.s.phase.foe?.open; q.hw = this.s.lg === 1 ? 1 : 0.85; if (this.s.lg === 1 && this.s.n < this.L.fights - 1) q.nocut = 1; q.links = linksOf(q.ring); if (this.s.phase.foe?.suc && this.s.n + this.s.lg > 1) Object.assign(q, promise(q, this.s.phase.foe)); if (this.s.n < this.L.ultFrom) q.rage = NO_ULT; else q.rage = this.s.lg === 1 ? 50 : 20; return q; }
  /** Chuyện của trận vừa xong, một câu: thắng thì món nào giỏi nhất, thua thì cái gì đánh gục mình và còn thiếu món gì. */
  story(res, foe, won) {
    const s = this.s, own = (v) => s.ring.filter((r) => verbOf(r.id) === v), sum = {}, L = (res.parts?.[won ? 0 : 1]) || [];
    if (won) {
      for (const p of L) if (p.slot === 'ring' && verbOf(p.id)) sum[p.id] = (sum[p.id] || 0) + p.dmg; else if (p.id === 'burn' || p.id === 'poison') { const l = own(p.id); for (const r of l) sum[r.id] = (sum[r.id] || 0) + p.dmg / l.length; }
      for (const p of res.guard?.[0] || []) if (p.slot === 'ring' && verbOf(p.id) === 'shield') sum[p.id] = (sum[p.id] || 0) + p.arm;
      s.per ||= {}; for (const k in sum) s.per[k] = Math.round((s.per[k] || 0) + sum[k]); const b = Object.entries(sum).sort((x, y) => y[1] - x[1])[0], r = b && s.ring.find((x) => x.id === b[0]); return r && b[1] >= 1 ? { won: 1, id: r.id, tier: r.tier, verb: verbOf(r.id), n: Math.round(b[1]) } : null;
    }
    for (const p of L) { const v = p.slot === 'ring' ? verbOf(p.id) || 'cut' : { burn: 'burn', poison: 'poison', ult: 'ult' }[p.id] || 'ram'; sum[v] = (sum[v] || 0) + p.dmg; }
    const [verb, n] = Object.entries(sum).sort((x, y) => y[1] - x[1])[0] || ['ram', 0], want = res.how === 'out' ? ['ram', 'shield'] : res.how === 'spin' ? ['burn', 'ram'] : ['shield', 'ram', 'burn']; const needT = LRun.fear(foe); if (needT) want.unshift(...LRun.pool(s.lg).filter((id) => typeOf(id) === needT).map(verbOf).filter((v, i, a) => a.indexOf(v) === i)); const need = want.find((v) => own(v).length < 2) || want[0]; return { won: 0, how: res.how, foe: foe.rival, verb, n: Math.round(n), need, needT };
  }
  /** Thua thì trong đám món mời phải có món trả lời đúng chỗ thiếu. */
  answer(out, need) { if (!need || out.some((x) => verbOf(x.id) === need)) return out; const s = this.s, dup = s.ring.find((x) => verbOf(x.id) === need && x.tier < 3), id = LRun.pool(s.lg).find((q) => verbOf(q) === need && !s.ring.some((x) => x.id === q)), it = dup ? this.item(dup.id, dup.tier) : id && this.hole != null ? this.item(id, 0) : null; if (it) { if (out.length > 1) out[out.length - 1] = it; else out[0] = it; } return out; }
  /** Bốc `k` món, không món nào trùng động từ: một món địch sắp tới sợ, một món ăn với bàn của mình (trùng để ghép, hoặc đứng cạnh thì thành mối), còn lại may rủi. n: trận sắp đánh. */
  offer(k, dup, tier = () => 0, n = this.s.n) {
    const s = this.s, own = s.ring.filter((x) => x.tier < 3), out = [], mine = (id) => s.ring.find((x) => x.id === id), one = (l) => l[this.int(l.length)], free = (id) => !out.some((x) => verbOf(x.id) === verbOf(id)), add = (id) => { if (!id || !free(id)) return; const m = mine(id); if (m ? m.tier < 3 : this.hole != null) out.push(this.item(id, m ? m.tier : tier())); }, fear = LRun.fear(this.foeSpec(n)), pool = LRun.pool(s.lg).filter((id) => { const m = mine(id); return m ? m.tier < 3 : this.hole != null; });
    if (this.hole == null && own.length <= 1) return own.map((x) => this.item(x.id, x.tier));
    add(one(pool.filter((id) => typeOf(id) === fear))); if (out.length < k && dup && own.length) { const x = one(own); add(x.id); }
    if (out.length < Math.min(2, k) && s.ring.length) add(one(pool.filter((id) => !mine(id) && free(id) && s.ring.some((x) => linkOf(verbOf(id), verbOf(x.id))))));
    for (let g = 0; out.length < k && g < 60; g++) add(one(pool)); return out.sort(() => this.rnd() - 0.5);
  }
  /** Hai món trùng để đòi lại đồ: ghép vào món đang có nên lỗ trống vẫn để dành cho món bị giật. */
  offer2() { const own = this.s.ring.filter((x) => x.tier < 3).sort(() => this.rnd() - 0.5).slice(0, 2).map((x) => this.item(x.id, x.tier)); while (own.length < 2) { const x = this.offer(1, 0).find((y) => !own.some((z) => z.id === y.id)); if (!x) break; own.push(x); } return own; }
  drops(k, n) { const s = this.s; return s.n === 0 && !s.lost ? [this.item('nanh-than', 0)] : this.offer(k, k > 2 && this.rnd() < 0.5, () => 0, n); }
  /** Lắp món thứ i vừa rớt. Trả { it, at, merged }: màn hình cần biết nó vào lỗ nào hay nhập vào món nào. */
  pick(i, hole) {
    const s = this.s, ph = s.phase, it = ph.opts?.[i]; if (ph.kind !== 'parts' || !it) return { ok: false, why: t('noPick') };
    const h = this.heir(it), at = h ? h.it.at : hole ?? this.bestHole(it), r = this.receive(it, h ? undefined : { zone: 'ring', at }); if (!r.ok) return r;
    if (!ph.mercy) s.n++; this.toFight(); return { ...r, at, it: r.merged || it, from: it };
  }
  // ───── giải 2: vàng và sạp ba món
  stock3(need) { const s = this.s; return this.answer(this.offer(this.L.shop, this.rnd() < 0.6, () => (s.n > 2 && this.rnd() < 0.3 ? 1 : 0)), need).map((it) => ({ it, cost: this.price(it) })); }
  buy(i, hole) { const x = this.s.phase.stock?.[i], h = x && this.heir(x.it); if (x && !x.sold && !h && this.hole == null) return { ok: false, full: 1, why: t('full') }; const at = h ? h.it.at : hole ?? (x && this.bestHole(x.it)), prev = h && { ...h.it }, r = super.buy(i, h ? undefined : { zone: 'ring', at }); return r.ok ? { ...r, at, it: r.merged || x.it, from: x.it, prev } : r; }
  leave() { if (this.s.phase.kind !== 'shop') return { ok: false, why: t('noLeave') }; this.toFight(); return { ok: true }; }
  finish2(won, out) {
    const s = this.s; if (!won && --s.hearts <= 0) { s.phase = { kind: 'over', won: 0 }; return { ...out, over: 1, heart: 1 }; } if (won) s.n++; if (s.n >= this.L.fights) { s.phase = { kind: 'over', won: 1 }; return { ...out, over: 1 }; }
    const g = won ? 4 + (s.n > 3 ? 1 : 0) : 3; s.gold += g; s.phase = { kind: 'shop', id: 'hem', stock: this.stock3(out.why?.need), rerolls: 0, why: out.why }; return { ...out, gold: g, ...(!won && { heart: 1 }) };
  }
  finish(res) {
    const s = this.s, ph = s.phase, won = res.win === 0; if (ph.kind !== 'fight') return { ok: false, why: t('noFight') };
    s.hist.push({ n: s.n, won, how: res.how, foe: ph.foe.name }); s.dmg = (s.dmg || 0) + (res.total?.[0] || 0); { const b = (s.by ||= {}), put = (k, n) => { if (k && n > 0) b[k] = Math.round((b[k] || 0) + n); }; for (const p of res.parts?.[0] || []) put({ burn: 'burn', poison: 'poison' }[p.id] || (p.slot === 'ring' && verbOf(p.id)), p.dmg); for (const p of res.guard?.[0] || []) put(verbOf(p.id) === 'shield' && 'shield', p.arm); } if (won) s.wins++; else s.lost++; const why = this.story(res, ph.foe, won); if (this.L.shop) return this.finish2(won, { ok: true, won, why });
    if (won && s.taken) { const o = this.occupied(), at = this.free[0] ?? [2, 5].find((a) => !o[a]); if (at != null) { s.ring.push({ ...s.taken, at }); s.back = 1; } s.taken = null; }
    if (won && s.n >= this.L.fights - 1) { s.phase = { kind: 'over', won: 1 }; return { ok: true, won, over: 1 }; }
    // Thua trùm: nó giật món yếu nhất của mình và ôm trên tay; chọn một trong hai món trùng rồi đánh đòi lại.
    let taken = 0; if (!won && s.n === this.L.fights - 1 && s.ring.length > 1) { if (!s.taken) { const x = [...s.ring].sort((a, b) => sucOf(a) - sucOf(b))[0]; s.ring.splice(s.ring.indexOf(x), 1); s.taken = { ...x }; } taken = 1; }
    const k = won ? this.L.drops[s.n] || 3 : taken ? 2 : 1; let opts = this.answer(taken ? this.offer2() : this.drops(k, won ? s.n + 1 : s.n), why?.need); if (!opts.length) { this.toFight(); return { ok: true, won }; } // mọi món đã lên bậc cao nhất
    s.phase = { kind: 'parts', loot: 1, opts, ...(!won && { mercy: 1 }), ...(taken && { taken: 1 }), why }; return { ok: true, won };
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
    const last = s.n >= this.L.fights - 1, l = RIVALS.filter((r) => (last ? r.boss && r.day <= 8 : !r.boss && r.day <= s.day + 2)), want = this.L.foe[Math.min(s.n, this.L.foe.length - 1)], c = []; for (let i = 0; i < 14; i++) if (s.n % 2 && !last) { const pool = Run.ghosts[this.int(Math.min(5, 1 + (s.n >> 1), Run.ghosts.length))] || []; if (pool.length) { const { p, ...g } = pool[this.int(pool.length)]; const q = { ...g, training: [], ring: [...g.ring], name: GHOST_NAMES[this.int(GHOST_NAMES.length)] }; while (q.ring.length > 1 && sucTop(q) > want * 1.12) q.ring.splice(q.ring.indexOf([...q.ring].sort((a, b) => sucOf(a) - sucOf(b))[0]), 1); /* bàn quá mạnh so với trận này thì tháo bớt món yếu nhất */ c.push(q); } } else c.push(rivalSpec(l[this.int(l.length)].id, 1 + this.int(s.day + 2), last ? 2 : this.int(3), this.int(1e9)));
    const foe = c.sort((a, b) => Math.abs(sucTop(a) - want) - Math.abs(sucTop(b) - want))[0] || rivalSpec(l[0].id, s.day, 1, 1); if (!this.L.stance) foe.stance = 'thang'; if (last) foe.suc = Math.round(sucFoe(foe) * 1.12); /* trùm lì hơn con số đoán từ món (đo bằng tools/promise.mjs) */ foe.tri = 1; foe.type = BIG_TYPE[foe.rival]; /* tam giác kiểu: data/types.js */ s.phase = { kind: 'fight', pvp: 0, n: s.n, rival: foe.rival ? { id: foe.rival, gold: 0, xp: 0 } : null, foe };
  }
  /** Chỗ ghé: giải 3 chỉ có sạp, giải 4 thêm sự kiện (chưa có trạm bùa). */
  places() { const sells = (e) => PARTS.filter((p) => !p.starter && !p.src && e.pick(p) && this.sellable(p) && inPool(this.s.beast, p)).length >= 5, ok = (id) => (ENC[id].kind === 'shop' ? sells(ENC[id]) : this.L.ev && !ENC[id].altar), out = []; for (let g = 0; g < 30 && out.length < this.L.places; g++) for (const id of this.rollChoices()) if (ok(id) && !out.includes(id) && out.length < this.L.places) out.push(id); return out; }
  /** Giải 4 chưa có bùa: sự kiện nào cho bùa thì trả bằng vàng. */
  addCharm() {}
  pickEvent(i) { const r = super.pickEvent(i); if (this.s.phase.kind === 'charm') { this.gain({ gold: 5 }); this.endHour(); } return r; }
  stock(e) { return super.stock({ ...e, n: this.L.shop }); }
  nextHour() { const s = this.s; s.hour++; if (s.hour >= this.hours.length) s.hour = 0; this.enterHour(); }
  spec(extra = {}) { const q = super.spec(this.L.stance ? extra : { ...extra, stance: 'thang' }), f = this.s.phase.foe; q.hw = this.s.lg === 3 ? 0.75 : 0.65; return f ? Object.assign(q, promise(q, f, LEAD_BIG)) : q; }
  get habit() { return this.L.stance ? super.habit : 'thang'; }
  fightSeed() { const s = this.s; return (s.seed ^ ((s.n + 1) * 7919 + s.lost * 104729)) >>> 0; }
  finish(res) {
    const s = this.s, ph = s.phase, won = res.win === 0; if (ph.kind !== 'fight') return { ok: false, why: t('noFight') }; const out = { ok: true, won, how: res.how, pvp: false }; s.hist.push({ n: s.n, won, how: res.how, foe: ph.foe.name }); s.dmg = (s.dmg || 0) + (res.total?.[0] || 0); { const b = (s.by ||= {}), put = (k, n) => { if (k && n > 0) b[k] = Math.round((b[k] || 0) + n); }; for (const p of res.parts?.[0] || []) put({ burn: 'burn', poison: 'poison' }[p.id] || (p.slot === 'ring' && verbOf(p.id)), p.dmg); for (const p of res.guard?.[0] || []) put(verbOf(p.id) === 'shield' && 'shield', p.arm); }
    if (won) { s.wins++; s.n++; } else { s.losses++; s.lost++; s.hearts--; out.lost = 1; } const g = (won ? 5 : 4) + Math.floor(s.n / 2); if (s.hearts <= 0 || s.n >= this.L.fights) { s.phase = { kind: 'over', won: s.hearts > 0 }; return out; }
    s.gold += g; out.gold = g; if (won && ph.foe.rival) { s.phase = { kind: 'parts', loot: 1, foe: ph.foe.name, opts: this.rollParts(3, (p) => p.slot === 'ring') }; return out; } this.nextHour(); return out;
  }
}
for (const k of ['finish']) { const f = GRun.prototype[k]; GRun.prototype[k] = function (...a) { const r = f.apply(this, a); this.settle(); return r; }; }
Run.league = (b, seed, lg) => (lg > 2 ? GRun : LRun).start(b, seed, lg); Run.leagueWrap = (s) => (s.lg > 2 ? new GRun(s) : new LRun(s));
