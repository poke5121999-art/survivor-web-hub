// node test/con-quay-sim.mjs — luật Con Quay Thần Thú: trận tất định, từng cơ chế part, vòng chơi, và mọi hiệu ứng/tiếng được gọi đều tồn tại.
import { Match, imbalance, resonance, lockAt } from '../games/con-quay/js/sim/match.js';
import { PARTS, PART, describe } from '../games/con-quay/js/data/parts.js';
import { BEASTS, BEAST_IDS, RIVALS } from '../games/con-quay/js/data/beasts.js';
import { SHOPS, EVENTS } from '../games/con-quay/js/data/encounters.js';
import { TRAINING_IDS } from '../games/con-quay/js/data/training.js';
import { Run, setGhosts, rivalSpec, costOf, WIN_GOAL } from '../games/con-quay/js/run/run.js';
import { GHOSTS } from '../games/con-quay/js/data/ghosts.js';
import { playRun } from '../games/con-quay/tools/bot.mjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
const G = new URL('../games/con-quay/', import.meta.url), fails = []; let n = 0;
const ok = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL', m); } };
const base = (o = {}) => ({ name: 'x', core: 'thep', level: 3, ring: [], disk: { id: 'dia-goc', tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 }, training: [], ...o });
const full = (id, tier = 0) => { const s = PART[id].size, r = []; for (let a = 0; a + s <= 6; a += s) r.push({ id, tier, at: a }); return r; };
const play = (a, b, seed = 1, watch) => { const m = new Match(a, b, seed), ev = []; while (!m.over) { m.step(); for (const e of m.events) { if (ev.length < 20000) ev.push(e); watch?.(e, m); } m.events.length = 0; } return { m, ev, r: m.result }; };

{ // tất định
  const a = base({ core: 'chu-tuoc', ring: full('nanh-than') }), b = base({ core: 'cuu-vi-ho', ring: full('rang-doi') }), sig = (s) => { const x = play(a, b, s); return JSON.stringify([x.r, x.ev.length, x.m.t[0].x, x.m.t[1].w]); };
  ok(sig(42) === sig(42), 'cùng seed thì trận y hệt'); ok(sig(42) !== sig(43), 'khác seed thì trận khác');
}
const FX = new Set(), KO = new Set();
for (const p of PARTS) { // từng part: vào trận thật, không lỗi, chữ điền đủ số, có gây tác động quan sát được
  if (p.slot === 'bag') continue;
  for (let t = 0; t < 4; t++) ok(!/undefined|NaN|\{/.test(describe(p, t)), `${p.id} bậc ${t}: chữ mô tả đủ số`);
  const with_ = base({ level: 4, ...(p.slot === 'ring' ? { ring: full(p.id, 2) } : { [p.slot]: { id: p.id, tier: 2 }, ring: full('dinh-tan') }) }), without = base({ level: 4, ring: p.slot === 'ring' ? [] : full('dinh-tan') });
  let diff = false; for (let s = 1; s <= 6; s++) { const foe = base({ level: 4, core: 'huyen-vu', ring: full('nanh-than') }), x = play(with_, foe, s), y = play(without, foe, s); for (const e of x.ev) { if (e.k === 'fx') FX.add(e.name); if (e.k === 'ko') KO.add(e.how); } ok(Number.isFinite(x.r.time) && Number.isFinite(x.m.t[0].lock) && Number.isFinite(x.m.t[0].w), `${p.id}: trận ra số hữu hạn`); if (Math.abs(x.r.time - y.r.time) > 1e-6 || x.r.win !== y.r.win || JSON.stringify(x.r.parts[0]) !== JSON.stringify(y.r.parts[0])) diff = true; }
  ok(diff || p.starter, `${p.id}: có part này thì trận khác đi`);
}
{ // cơ chế riêng
  const foe = base({ level: 3, ring: full('nanh-than') });
  let ammo = 8; const f = play(base({ level: 9, ring: [{ id: 'banh-phao', tier: 0, at: 0 }] }), base({ level: 14 }), 3); ammo = f.m.t[0].parts.find((p) => p.id === 'banh-phao').ammo; const shots = f.ev.filter((e) => e.k === 'fx' && /^firecracker/.test(e.name)).length; ok(8 - ammo === shots && shots > 0, 'Bánh Pháo: mỗi lần trúng mất đúng một viên');
  const t = play(base({ ring: full('gach-bat-trang') }), foe, 5); ok(t.ev.filter((e) => e.k === 'block' && e.side === 0).length === Math.min(12, t.ev.filter((e) => e.k === 'block' && e.side === 0).length) && t.ev.some((e) => e.k === 'block'), 'Gạch Bát Tràng: có chặn trọn đòn, không quá 2 lần mỗi viên');
  const v = play(base({ level: 1, joint: { id: 'khop-ve-sau', tier: 3 } }), base({ level: 9, ring: full('oc-long', 3) }), 2); ok(v.ev.filter((e) => e.k === 'molt').length <= 1, 'Khớp Ve Sầu: chỉ cứu một lần');
  let maxLoss = 0, cap = play(base({ level: 5, joint: { id: 'khop-giam-chan', tier: 0 } }), base({ level: 14, ring: full('bua-ta', 3), core: 'chu-tuoc' }), 4, (e, m) => { if (e.k === 'dmg' && e.side === 0) maxLoss = Math.max(maxLoss, e.n / m.t[0].lockMax); }); ok(maxLoss <= PART['khop-giam-chan'].v.cap[0] / 100 + 1e-9, 'Khớp Giảm Chấn: không đòn nào vượt trần');
  let lifted = 0; for (let s = 1; s < 8; s++) lifted += play(base({ joint: { id: 'khop-lun', tier: 0 } }), base({ ring: full('canh-nang', 3) }), s).ev.filter((e) => e.k === 'lift' && e.side === 0).length; ok(lifted === 0, 'Khớp Lùn: không bị xúc bay');
  ok(imbalance([{ id: 'bua-ta', at: 0 }]).k > 0.6 && imbalance(full('nanh-than')).k < 1e-6, 'cân bằng: dồn một bên thì lệch, đủ vòng đều thì cân');
  ok(resonance(base({ ring: full('nanh-than') })).find((r) => r.el === 'lua').lv === 2, 'cộng hưởng: đủ 5 part cùng hệ lên bậc 2');
}
for (const b of BEAST_IDS) { let u = 0; for (let s = 1; s <= 8; s++) { const x = play(base({ core: b, level: 6, launcher: { id: 'trong-lenh', tier: 3 }, training: ['no-khi'] }), base({ level: 12 }), s); if (x.ev.some((e) => e.k === 'ult' && e.side === 0)) u++; } ok(u > 0, `${b}: chiêu cuối có kích hoạt`); }
for (const r of RIVALS) for (let d = r.day; d < 14; d += 3) for (let h = 0; h < 3; h++) { const x = play(base({ core: 'chu-tuoc', level: d, ring: full('nanh-than', 1) }), rivalSpec(r.id, d, h, d * 97 + h), h + 1); for (const e of x.ev) if (e.k === 'fx') FX.add(e.name); ok(Number.isFinite(x.r.time), `${r.id} ngày ${d}: trận kết thúc`); ok(existsSync(new URL(`art/${r.art}.webp`, G)), `${r.id}: có tranh`); }
for (const e of [...SHOPS, ...EVENTS]) ok(existsSync(new URL(`art/${e.art}.webp`, G)), `${e.id}: có tranh`);
for (const s of SHOPS) ok(PARTS.filter((p) => s.pick(p) && !p.starter && !p.src && p.tier <= ((s.day || 1) > 3 ? 2 : 0)).length >= 4, `${s.id}: đủ 4 món cho ngày đầu`);
// Pro Build và kho bóng: part nào cũng phải còn, và đấu được một trận.
{ const { PRO, PRO_WR } = await import('../games/con-quay/js/data/pro.js'), { BUILDS } = await import('../games/con-quay/js/data/combos.js'); const lost = (s) => [...s.ring.flatMap((r) => [r, ...(r.in || [])]), s.disk, s.joint, s.tip, s.launcher].filter((x) => !PART[x?.id]).map((x) => x?.id);
  ok(PRO.length === BUILDS.length && PRO_WR.length === PRO.length, `mỗi lối có một Pro Build (${PRO.length}/${BUILDS.length})`); let ult = 0;
  PRO.forEach((p, i) => { ok(!lost(p.spec).length, `Pro ${p.build} trỏ tới part đã bỏ: ${lost(p.spec)}`); const m = new Match(structuredClone(p.spec), structuredClone(PRO[(i + 7) % PRO.length].spec), i + 1); while (!m.over) { m.step(); m.events.length = 0; } ult += m.result.ults[0] + m.result.ults[1] > 0; ok(m.result.how, `Pro ${p.build} đấu được`); });
  ok(ult >= PRO.length * 0.8, `trận Pro có chiêu cuối: ${ult}/${PRO.length}`); ok(GHOSTS.flat().every((g) => !lost(g).length), 'kho bóng không trỏ tới part đã bỏ'); }
// Dáng: ít món và nhẹ thì nhanh, nhiều món và nặng thì trâu; khoan lỗ và đắp chì đẩy dáng về hai phía; nhanh hơn thì có đánh kép.
{ const { shapeOf, doubleChance } = await import('../games/con-quay/js/sim/shape.js'), S = (ring, disk = 'dia-goc') => ({ core: 'bach-ho', level: 6, ring, disk: { id: disk, tier: 0 }, joint: { id: 'khop-goc', tier: 0 }, tip: { id: 'mui-goc', tier: 0 }, launcher: { id: 'day-keo', tier: 0 }, training: [], name: 'x' }), r = (id, at, mod) => ({ id, tier: 0, at, ...(mod && { mod }) });
  const be = S([r('long-vu-ruc', 0)], 'vanh-xe-dap'), to = S([r('ta-xich', 0), r('da-ong', 3), r('bua-ta', 4)], 'dia-gang'), a = shapeOf(be), b = shapeOf(to); ok(a.scale < 0.9 && b.scale > 1.15 && a.agil > b.agil + 0.35 && b.lock > a.lock + 0.18, 'nhỏ thì nhanh, to thì trâu');
  const base1 = S([r('bua-ta', 0)]), k = (m) => shapeOf(S([r('bua-ta', 0, m)])).size; ok(k(-1) < shapeOf(base1).size && k(1) > shapeOf(base1).size, 'khoan lỗ thì thu, đắp chì thì phình'); ok(doubleChance(a, b) > 0.3 && doubleChance(b, a) === 0, 'chỉ con nhanh hơn được đánh kép');
  let d = 0; for (let i = 1; i <= 6; i++) { const m = new Match(be, to, i); ok(m.t[0].a < m.t[1].a && m.t[0].lockMax < m.t[1].lockMax, 'bán kính va chạm và khoá theo dáng'); while (!m.over) { m.step(); d += m.events.filter((e) => e.k === 'double' && e.side === 0).length; m.events.length = 0; } } ok(d > 0, 'con bé có đánh kép: ' + d); }
{ const R = Run.create('chu-tuoc', 5); R.takeGift(0); const it = R.s.ring[0], g = R.s.gold; ok(R.tune(it.uid, 1).ok && it.mod === 1 && R.s.gold === g - 2 && R.spec().ring.find((x) => x.id === it.id).mod === 1, 'đắp chì tốn 2 vàng, vào trận có tính'); ok(R.tune(it.uid, 1).ok && !it.mod && R.s.gold === g - 2, 'gỡ chì miễn phí'); }
setGhosts(GHOSTS); ok(GHOSTS.length >= 11 && GHOSTS.every((g) => g.length >= 4), 'kho bóng đủ ngày');
{ // vòng chơi
  const r = Run.create('chu-tuoc', 5); ok(r.s.phase.kind === 'gift' && r.takeGift(0).ok && r.s.phase.kind === 'choose' && r.s.phase.opts.length === 3 && new Set(r.s.phase.opts).size === 3, 'nhận quà mở màn rồi có 3 chỗ ghé khác nhau'); r.choose(0); ok(r.s.phase.kind === 'shop', 'ngày 1 luôn có sạp');
  const g = r.s.gold, x = r.s.phase.stock[0]; const b = r.buy(0); ok(b.ok && r.s.gold === g - x.cost && x.cost === costOf(x.it.tier === 0 ? x.it : x.it) || b.merged, 'mua thì trừ đúng giá'); ok(!r.buy(0).ok, 'không mua lại món đã bán'); r.s.gold = 0; ok(!r.buy(1).ok && !r.reroll().ok, 'hết vàng thì không mua, không đổi hàng');
  const s = r.s; s.ring = []; s.bench = []; r.receive(r.item('nanh-than', 0)); r.receive(r.item('nanh-than', 0)); ok(s.ring.length === 1 && s.ring[0].tier === 1, 'hai món giống nhau ghép lên một bậc');
  s.ring = []; const big = r.item('bua-ta', 0), a = r.item('dao-xung', 0), c = r.item('rang-doi', 0); r.placeRing(a, 0); r.placeRing(c, 1); r.placeRing(big, 0); ok(s.ring.includes(big) && s.ring.includes(a) !== s.bench.includes(a) && s.ring.length + s.bench.length === 3, 'thả món lớn đè lên thì món cũ dạt chỗ khác, không mất'); ok(new Set(r.occupied().filter(Boolean)).size === s.ring.length, 'không có hai part chồng cung');
  const lone = r.move(big.uid, { zone: 'tip' }); ok(!lone.ok, 'part vòng không lắp vào chỗ mũi');
}
{ // hai món trùng bậc bằng đường nào cũng tự nhập một; chạy thử không đụng lượt thật; thả lên thân thẻ thì không khảm
  const two = (t0, t1, bench) => { const r = Run.create('chu-tuoc', 5), s = r.s, a = r.item('dao-xung', t0), b = r.item('dao-xung', t1); s.ring = []; s.bench = []; s.day = 9; s.level = 7; r.placeRing(a, 1); if (bench) s.bench.push(b); else r.placeRing(b, 4); return { r, s, a, b }; };
  { const { r, s, a, b } = two(0, 1); s.phase = { kind: 'upgrade' }; ok(r.pick(a.uid).ok && s.ring.length === 1 && s.ring[0].tier === 2, 'nâng bậc xong trùng món kia thì tự ghép, còn một món bậc cao hơn'); }
  { const { r, s, a } = two(0, 1, true); s.phase = { kind: 'upgrade' }; r.pick(a.uid); ok(!s.bench.length && s.ring.length === 1 && s.ring[0].uid === a.uid && s.ring[0].tier === 2, 'trùng với món trong kho thì món đang lắp giữ chỗ'); }
  { const { r, s, b } = two(0, 0, true); s.ring[0].tier = 1; b.tier = 1; s.phase = { kind: 'shop', id: 'ba-tu', rerolls: 0, stock: [] }; s.gold = 9; r.reroll(); ok(s.ring.length + s.bench.length === 1 && s.ring[0].tier === 2, 'món tự sinh trùng bậc thì ghép sau lệnh kế tiếp'); }
  { const { r, s, a } = two(3, 3); s.phase = { kind: 'shop', id: 'ba-tu', rerolls: 0, stock: [] }; s.gold = 9; r.reroll(); ok(s.ring.length === 2 && a.tier === 3, 'bậc cao nhất thì không ghép nữa'); }
  { const { r, s, a } = two(0, 1); const j = JSON.stringify(s), q = r.dry((x) => x.move(a.uid, { zone: 'ring', at: 0 })); ok(q.r.ok && q.s.ring.some((x) => x.uid === a.uid && x.at === 0) && JSON.stringify(s) === j, 'chạy thử không đổi lượt thật'); const real = r.move(a.uid, { zone: 'ring', at: 0 }); ok(real.ok && JSON.stringify(s) === JSON.stringify(q.s), 'chạy thử và chạy thật ra cùng một bàn'); }
  { const r = Run.create('chu-tuoc', 5), s = r.s, h = r.item('trong-dong', 1), x = r.item('dao-xung', 0); s.ring = []; s.level = 7; r.placeRing(h, 0); s.bench = [x]; ok(r.dry((q) => q.move(x.uid, { zone: 'ring', at: 1 })).s.ring[0].in?.length === 1, 'thả lên món có lỗ thì khảm'); ok(!r.dry((q) => q.move(x.uid, { zone: 'ring', at: 1, body: 1 })).s.ring.some((q) => q.in?.length), 'thả lên thân thẻ (body) thì không khảm'); }
  { const { r, s, a } = two(1, 0); const back = r.snap(), j = JSON.stringify(s); r.sell(a.uid); r.s = back; ok(JSON.stringify(r.s) === j, 'hoàn tác bán trả lại y nguyên'); }
}
let runs = 0; for (const b of BEAST_IDS) for (let i = 0; i < 4; i++) { const r = playRun(b, i * 31 + 9, i % 2); runs++; ok(r.s.phase.kind === 'over' && (r.s.wins >= WIN_GOAL || r.s.prestige <= 0), `${b} lượt ${i}: chơi tới hết`); ok(Object.values(r.s).every((v) => typeof v !== 'number' || Number.isFinite(v)) && r.s.gold >= 0, `${b} lượt ${i}: không số lỗi, vàng không âm`); JSON.parse(JSON.stringify(r.s)); }
ok(lockAt(1) < lockAt(5) && TRAINING_IDS.length >= 12, 'khoá tăng theo cấp'); ok(['burst', 'out', 'spin'].every((k) => KO.has(k)), 'có đủ ba kiểu kết liễu: ' + [...KO]);
{ const dir = (d) => readdirSync(new URL(d, G)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(d + f, G), 'utf8')).join('\n'), vp = dir('js/view/packs/'), sig = readFileSync(new URL('js/view/sigfx.js', G), 'utf8') + vp, au = readFileSync(new URL('js/audio.js', G), 'utf8') + vp + dir('js/data/packs/'), man = JSON.parse(readFileSync(new URL('audio/manifest.json', G))); for (const f of FX) ok(sig.includes(`'${f}'`) || new RegExp(`\\b${f}\\b`).test(sig), `hiệu ứng ${f} có trong sigfx.js`); for (const f of FX) ok(au.includes(`'${f}'`) || new RegExp(`\\n?[ ,{]${f}:`).test(au), `hiệu ứng ${f} có tiếng`); for (const [k, m] of Object.entries(man)) for (const q of m.files || [m.file]) ok(existsSync(new URL('audio/' + q, G)), `tiếng ${k} có tệp`); }
{ // pool sạp riêng: sạp nhà không lạc món, thuyền buôn chỉ bán món linh thú khác, hai ngày đầu không có khách lạ, mọi tuyệt kỹ và lối chơi vẫn có linh thú ráp trọn
  const { inPool, serves } = await import('../games/con-quay/js/run/run.js'), { COMBOS, BUILDS } = await import('../games/con-quay/js/data/combos.js'), by = Object.fromEntries(SHOPS.map((e) => [e.id, e]));
  for (const b of BEAST_IDS) { let stray = 0, own = 0, early = 0, short = 0; for (let k = 0; k < 12; k++) { const r = Run.create(b, 900 + k); for (let d = 1; d <= 12; d++) { r.s.day = d; for (const id of r.rollChoices()) { const e = by[id]; if (!e) continue; if (e.any) { if (d < 3) early++; if (e.any === 2) own += r.stock(e).filter((x) => inPool(b, PART[x.it.id])).length; continue; } const l = r.stock(e); if (l.length < (e.n || 4)) short++; stray += l.filter((x) => !inPool(b, PART[x.it.id])).length; } } }
    ok(!stray, `${b}: sạp nhà bày ${stray} món ngoài pool`); ok(!own, `${b}: thuyền buôn bày ${own} món của chính mình`); ok(!early, `${b}: khách lạ xuất hiện trước ngày 3`); ok(!short, `${b}: sạp thiếu hàng`); ok(SHOPS.filter((e) => serves(b, e) && (e.day || 1) <= 1 && !e.any).length >= 8, `${b}: ngày 1 có ít nhất 8 sạp`); }
  const can = (id) => (b) => PART[id].src || PART[id].starter || inPool(b, PART[id]); for (const c of COMBOS) ok(BEAST_IDS.some((b) => c.need.every((q) => [q].flat().some((i) => can(i)(b)))), `tuyệt kỹ ${c.id} có linh thú ráp trọn từ sạp nhà`); for (const c of BUILDS) ok(BEAST_IDS.some((b) => c.key.every((i) => can(i)(b))), `lối ${c.id} có linh thú ráp trọn từ sạp nhà`); }
{ const { TEACH } = await import('../games/con-quay/js/data/teach.js'), T = await import('../games/con-quay/js/data/training.js'); for (const id of T.TRAINING_ALL) if (T.TRAINING[id].src === 'drop') ok(RIVALS.some((r) => !r.boss && TEACH[r.id]?.includes(id)), `bí kíp ${id} có quái dạy`); }
console.log(`\n${n - fails.length}/${n} đạt, ${runs} lượt chơi trọn, ${FX.size} hiệu ứng part đã gặp`); process.exit(fails.length ? 1 : 0);
