// node test/con-quay-content.mjs [--stats]: soát sạp, thầy, sự kiện (encounters2.js) và bí kíp (training2.js).
// Đếm đủ số, chữ không sót, sạp có hàng, mọi lựa chọn chạy được ở ngày 1, 5, 10, mọi bí kíp chạy trận thật ở cả 4 bậc và có đổi trận.
import { existsSync, readFileSync } from 'node:fs';
import { PARTS, PART } from '../games/con-quay/js/data/parts.js';
import { Match } from '../games/con-quay/js/sim/match.js';
import { tierCap, Run, SLOTS } from '../games/con-quay/js/run/run.js';
import { ENC, SHOPS, EVENTS } from '../games/con-quay/js/data/encounters.js';
import { SHOPS2, TEACHERS, EVENTS2 } from '../games/con-quay/js/data/encounters2.js';
import { TRAINING, TRAINING_IDS, TRAINING_ALL, trText, trName } from '../games/con-quay/js/data/training.js';
import { TRAINING2 } from '../games/con-quay/js/data/training2.js';
import { CHARM_IDS } from '../games/con-quay/js/data/combos.js';

const bad = [], stat = { menu: 0, matches: 0, picks: 0 }; let n = 0;
const ok = (c, m) => { n++; if (!c) bad.push(m); };
const uniq = (l, what) => { const s = new Set(); for (const x of l) { ok(!s.has(x), `${what} trùng: ${x}`); s.add(x); } };
const ELS = ['lua', 'set', 'gio', 'dat', 'am', 'doc', 'thep'], LAY = ['vitri', 'ke', 'co', 'trong', 'kham', 'loai', 'can'];
const text = (s, m) => ok(typeof s === 'string' && s.length > 1 && !/undefined|NaN|null|\{|\}|—|–|\[object/.test(s) && (globalThis.CQ_TONGUE || !/\d\.\d/.test(s)), `${m}: chữ hỏng "${s}"`);

// ── số lượng, tên
ok(SHOPS2.length === 40 && SHOPS.length === 48, `sạp ${SHOPS2.length}, tổng ${SHOPS.length}`);
ok(TEACHERS.length === 23, `thầy ${TEACHERS.length}`); ok(EVENTS2.length === 26, `sự kiện ${EVENTS2.length}`);
ok(EVENTS2.filter((e) => e.rare).length === 4 && EVENTS2.every((e) => !e.rare === e.w > 0.4), 'sự kiện hiếm');
ok(TRAINING2.length === 109 && TRAINING_ALL.length === 145, `bí kíp ${TRAINING2.length}, tổng ${TRAINING_ALL.length}`);
const lay = TRAINING2.filter((t) => t.th.some((x) => LAY.includes(x))).length, src = (k) => TRAINING2.filter((t) => t.src === k).length;
ok(lay >= 60, `bí kíp bố cục ${lay}`); ok(src('drop') >= 15, `chỉ quái dạy ${src('drop')}`); ok(src('legend') === 5, `huyền thoại ${src('legend')}`);
uniq([...SHOPS, ...EVENTS].map((e) => e.id), 'id chỗ ghé'); uniq([...SHOPS, ...EVENTS].map((e) => e.name), 'tên chỗ ghé');
uniq(TRAINING_ALL, 'id bí kíp'); uniq(TRAINING_ALL.flatMap((id) => TRAINING[id].names), 'tên bí kíp');
for (const e of ELS) ok(TRAINING2.some((t) => t.el === e), `thiếu bí kíp hệ ${e}`);
const mine = [...SHOPS2, ...TEACHERS, ...EVENTS2]; uniq(mine.map((e) => e.art), 'tranh');
for (const e of mine) { text(e.name, e.id); text(e.text, e.id); ok(/^enc-[a-z0-9-]+$/.test(e.art), `${e.id}: art`); ok(e.w > 0, `${e.id}: w`); ok((e.day || 1) <= 10, `${e.id}: day`); }
const want = 'D:/con-quay-ref/art/want-enc.json';
if (existsSync(want)) { const w = new Set(JSON.parse(readFileSync(want, 'utf8')).map((x) => x.art)); for (const e of mine) ok(w.has(e.art), `${e.id}: ${e.art} không có trong danh sách tranh`); ok(w.size === mine.length, `danh sách tranh ${w.size}`); }

// ── sạp: ngày đầu gặp phải có hàng thật, đúng luật của sạp
for (const e of SHOPS2) {
  const ids = new Set(); let off = 0;
  for (let s = 1; s <= 30; s++) { const r = Run.create(['chu-tuoc', 'thanh-long', 'bach-ho', 'huyen-vu', 'cuu-vi-ho'][s % 5], s * 77); r.s.day = e.day || 1; const st = r.stock(ENC[e.id]); ok(st.length === (e.n || 4), `${e.id}: ${st.length} món`); ok(new Set(st.map((x) => x.it.id)).size === st.length, `${e.id}: hai món giống nhau`); for (const x of st) { ids.add(x.it.id); if (!e.pick(PART[x.it.id])) off++; ok(x.cost > 0 && Number.isFinite(x.cost) && x.it.tier >= 0 && x.it.tier <= 3, `${e.id}: giá ${x.cost} bậc ${x.it.tier}`); } }
  ok(ids.size >= 4, `${e.id}: chỉ có ${ids.size} món khác nhau`); ok(!off, `${e.id}: ${off} món trái luật`);
}

// ── lượt chơi ngẫu nhiên: ngày, cấp, đồ trên vòng, đồ khảm, rương, bí kíp
const rand = (d, seed, bare) => {
  const r = Run.create(['chu-tuoc', 'thanh-long', 'bach-ho', 'huyen-vu', 'cuu-vi-ho'][seed % 5], seed), s = r.s; s.day = d; s.level = Math.min(14, 1 + Math.round((d - 1) * 1.15)); s.gold = 60;
  if (bare) { s.ring = seed % 2 ? s.ring.slice(0, 1) : []; return r; }
  for (let i = 0; i < 14 && d > 1; i++) { const it = r.rollPart((p) => i < 9 || p.slot !== 'ring'); if (r.int(4) === 0) r.addCharm(it, CHARM_IDS[r.int(CHARM_IDS.length)]); r.receive(it); }
  for (const b of [...s.bench]) { const h = s.ring.find((x) => r.canInlay(b, x)); if (h) r.inlay(b.uid, h.uid); }
  const pool = [...TRAINING_ALL]; for (let i = 0; i < Math.floor(d / 2); i++) { const id = pool.splice(r.int(pool.length), 1)[0], t = r.int(4); s.training.push(t ? id + '@' + t : id); }
  r.log = []; return r;
};
const sane = (r, m) => {
  const s = r.s; ok([s.gold, s.income, s.prestige, s.xp, s.lockBonus, s.rage].every((x) => Number.isFinite(x) && x >= 0) && s.prestige >= 1 && s.prestige <= 20, `${m}: chỉ số lạ ${s.gold}/${s.income}/${s.prestige}`);
  ok(SLOTS.every((z) => s[z]), `${m}: thân bị trống`); ok(s.bench.length <= r.bag, `${m}: rương tràn ${s.bench.length}`);
  const u = r.all().map((x) => x.it.uid); ok(new Set(u).size === u.length, `${m}: đồ bị nhân đôi`); ok(r.all().every((x) => PART[x.it.id] && x.it.tier <= 3), `${m}: món lạ`);
  try { JSON.parse(JSON.stringify(s)); new Match(r.spec(), r.spec(), 1); } catch (e) { ok(false, `${m}: ${e.message}`); }
};
/** Chơi hết chuỗi pha mà lựa chọn mở ra, như người chơi bấm. */
const settle = (r, m) => {
  for (let g = 0; g < 8; g++) {
    const p = r.s.phase; let q; if (!['parts', 'training', 'upgrade', 'transmute', 'charm'].includes(p.kind)) return; stat.picks++;
    if (p.kind === 'parts' || p.kind === 'training') { ok(p.opts.length > 0, `${m}: pha ${p.kind} trống`); if (p.kind === 'parts') ok(p.opts.every((x) => PART[x.id] && x.tier >= 0 && x.tier <= 3), `${m}: món mời lạ`); else p.opts.forEach((x) => { ok(TRAINING[x], `${m}: bí kíp lạ ${x}`); text(trText(x), x); }); q = r.pick(r.int(p.opts.length)); if (!q.ok) q = r.pick(-1); }
    else if (p.kind === 'upgrade') { const x = r.all().find((y) => y.it.tier < tierCap(r.s.day)); q = r.pick(x?.it.uid); } else if (p.kind === 'transmute') q = r.pick(r.s.ring[0]?.uid); else q = r.pick({ uid: r.s.ring[0]?.uid, charm: p.opts[0] });
    if (!q.ok) return ok(false, `${m}: kẹt ở pha ${p.kind}: ${q.why}`);
  }
};
for (const e of [...EVENTS2, ...TEACHERS]) for (const d of [1, 5, 10]) for (let k = 0; k < 9; k++) {
  const mk = () => rand(d, 1000 * d + k * 13 + 1, k > 6), l = e.options(mk());
  ok(l.length >= 2 && l.length <= 5, `${e.id}: ${l.length} lựa chọn`); ok(new Set(l.map((o) => o.name)).size === l.length || l.length > 2, `${e.id}: lựa chọn trùng`); // mọi lựa chọn đều tốn tiền cũng được: giao diện có nút Đi tiếp khi không đủ vàng
  for (let i = 0; i < l.length; i++) {
    const r = mk(), m = `${e.id}[${i}] ngày ${d}`, before = JSON.stringify(r.s); stat.menu++;
    try {
      text(l[i].name, m); text(l[i].text, m); ok(l[i].cost == null || (Number.isInteger(l[i].cost) && l[i].cost > 0), `${m}: giá ${l[i].cost}`);
      e.options(r); ok(JSON.stringify(r.s) === before, `${m}: options làm đổi trạng thái`);
      r.s.phase = { kind: 'event', id: e.id }; const q = r.pickEvent(i); ok(q.ok, `${m}: ${q.why}`); ok(r.s.phase.kind !== 'event', `${m}: không đi tiếp`);
      settle(r, m); sane(r, m);
    } catch (x) { ok(false, `${m}: ${x.stack.split('\n').slice(0, 2).join(' ')}`); }
  }
}
for (const t of TEACHERS) for (let k = 0; k < 6; k++) { const r = rand(k % 2 ? 2 : 6, 500 + k); r.s.training = []; const o = t.do(r, 0); ok(o.phase?.kind === 'training' && o.phase.opts.length >= 3, `${t.id}: thầy không đủ bài`); }

// ── bí kíp trong trận thật
const body = { disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 } };
const boards = []; { // vài kiểu xếp cho mỗi hệ và mỗi loại, đủ để mọi điều kiện bố cục có chỗ xảy ra
  const base = PARTS.filter((p) => p.slot === 'ring' && !p.src), at = (l) => { let a = 0; return l.map((p) => { const x = { id: p.id, tier: Math.max(1, p.tier), at: a }; a += p.size; return x; }); };
  const take = (f, size, k, skip = 0) => base.filter((p) => f(p) && p.size === size).slice(skip, skip + k), add = (ring, o = {}) => boards.push({ name: 'x', core: 'thep', level: 7, gold: 40, training: [], ...body, ring, ...o });
  for (const e of ELS) { const f = (p) => p.el === e; add(at([...take(f, 1, 2), ...take(f, 2, 1), ...take(f, 1, 1, 2)])); add(at([...take(f, 3, 1), ...take(() => true, 1, 2, ELS.indexOf(e) * 3)])); add(at(take(f, 2, 3))); const h = take(f, 3, 1)[0]; if (h) add([{ id: h.id, tier: 2, at: 0, in: take(f, 1, 2).map((p) => ({ id: p.id, tier: 1 })) }]); }
  for (const g of ['luoi', 'no', 'nhac', 'co', 'an', 'thu', 'may']) { const l = base.filter((p) => p.tags.includes(g)).slice(0, 8), r = []; let a = 0; for (const p of l) if (a + p.size <= 5) { r.push({ id: p.id, tier: Math.max(1, p.tier), at: a }); a += p.size; } add(r); }
  const one = take(() => true, 1, 6, 2); add(one.map((p, i) => ({ id: p.id, tier: 1, at: i }))); add([0, 2, 4].map((a, i) => ({ id: one[i].id, tier: 1, at: a }))); add([{ id: one[3].id, tier: 3, at: 0 }]);
}
const play = (me, foe, seed) => { const m = new Match(me, foe, seed); let g = 0; while (!m.over && g++ < 20000) { m.step(); m.events.length = 0; } stat.matches++; const [a, b] = m.t; return { over: m.over, fin: [a.lock, b.lock, a.spin, b.spin, a.shield, a.dealt, b.dealt, a.x, b.y].every(Number.isFinite), dealt: a.dealt, win: m.result?.win, key: [m.result?.time, a.lock, b.lock, a.dealt, b.dealt, a.spin].join() }; };
const cache = new Map(), foeOf = (i) => boards[(i * 7 + 3) % boards.length];
const plain = (el, i, seed) => { const k = el + i + '/' + seed; if (!cache.has(k)) { cache.set(k, play({ ...boards[i], training: ['khong-' + el] }, foeOf(i), seed)); } return cache.get(k); };
for (const e of ELS) TRAINING['khong-' + e] = { id: 'khong-' + e, name: '', names: ['', '', '', ''], el: e, text: '', v: {}, on: {}, max: 3 }; // bí kíp rỗng cùng hệ, để so cho công bằng với part đếm hệ
const EV = new Set('init launch tick hit struck struckAny clash heavy cd rail grind nearRim foeWall foeLift foeLand low half ult click dying gotShield burst stopping fired dealt evaded blocked youBurn youPoison youDrain youCrit youStun youCharge youReflect youFreeze foeBurnTick'.split(' '));
const rows = [];
for (const t of TRAINING2) {
  ok(/^[a-z0-9-]+$/.test(t.id) && ELS.includes(t.el), `${t.id}: id hoặc hệ lạ`); ok(t.names.length === 4 && new Set(t.names).size === 4 && t.name === t.names[0], `${t.id}: tên`);
  for (const [k, a] of Object.entries(t.v)) { ok(a.length === 4 && a.every(Number.isFinite), `${t.id}.${k}: thiếu bậc`); ok(a.every((x, i) => !i || x > a[i - 1]), `${t.id}.${k}: bậc sau không hơn bậc trước`); ok(t.text.includes(`{${k}}`), `${t.id}: số ${k} không nói trong lời`); }
  for (const e of Object.keys(t.on)) ok(EV.has(e), `${t.id}: sự kiện lạ ${e}`);
  // Dò các bộ đồ cho tới khi có 8 trận bị đổi (hoặc hết bộ, hết 8 hạt giống), rồi chạy ba bậc sau trên chính các bộ đó.
  const good = []; let tried = 0;
  const one = (s, i, seed) => { try { const a = play({ ...boards[i], training: [s] }, foeOf(i), seed); ok(a.over && a.fin && a.dealt < 60000, `${s}: trận hỏng số (bộ ${i})`); return a.key !== plain(t.el, i, seed).key; } catch (e) { ok(false, `${s}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); return false; } };
  const order = boards.map((_, i) => (i + ELS.indexOf(t.el) * 4) % boards.length);
  for (let seed = 1; seed <= 8 && !good.length; seed++) for (const i of order) { if (good.length >= 8) break; tried++; if (one(t.id, i, seed)) good.push([i, seed]); }
  ok(good.length > 0, `${t.id}: không đổi trận nào trong 8 hạt giống`);
  for (let q = 0; q < 4; q++) { const s = q ? t.id + '@' + q : t.id; text(trName(s), s); text(trText(s), s); if (q) { let hit = 0; for (const [i, seed] of good.slice(0, 4)) hit += one(s, i, seed); ok(hit > 0 || !good.length, `${s}: không đổi trận nào`); } }
  rows.push([t.id, good.length, tried]);
}
if (process.argv.includes('--stats')) for (const r of rows) console.log(r[0].padEnd(18), `đổi ${r[1]}/${r[2]} trận`);
[...new Set(bad)].slice(0, 80).forEach((x) => console.log('FAIL', x));
console.log(`${n - bad.length}/${n} đạt. Sạp ${SHOPS2.length} (tổng ${SHOPS.length}), thầy ${TEACHERS.length}, sự kiện ${EVENTS2.length} (tổng ${EVENTS.length} cả trạm bùa và thầy), bí kíp ${TRAINING2.length} (tổng ${TRAINING_ALL.length}; bố cục ${lay}, quái dạy ${src('drop')}, huyền thoại ${src('legend')}). Đã chạy ${stat.menu} lựa chọn, ${stat.picks} pha chọn, ${stat.matches} trận trên ${boards.length} bộ đồ, kho ${PARTS.length} part.`);
process.exit(bad.length ? 1 : 0);
