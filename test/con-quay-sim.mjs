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
setGhosts(GHOSTS); ok(GHOSTS.length >= 11 && GHOSTS.every((g) => g.length >= 4), 'kho bóng đủ ngày');
{ // vòng chơi
  const r = Run.create('chu-tuoc', 5); ok(r.s.phase.kind === 'gift' && r.takeGift(0).ok && r.s.phase.kind === 'choose' && r.s.phase.opts.length === 3 && new Set(r.s.phase.opts).size === 3, 'nhận quà mở màn rồi có 3 chỗ ghé khác nhau'); r.choose(0); ok(r.s.phase.kind === 'shop', 'ngày 1 luôn có sạp');
  const g = r.s.gold, x = r.s.phase.stock[0]; const b = r.buy(0); ok(b.ok && r.s.gold === g - x.cost && x.cost === costOf(x.it.tier === 0 ? x.it : x.it) || b.merged, 'mua thì trừ đúng giá'); ok(!r.buy(0).ok, 'không mua lại món đã bán'); r.s.gold = 0; ok(!r.buy(1).ok && !r.reroll().ok, 'hết vàng thì không mua, không đổi hàng');
  const s = r.s; s.ring = []; s.bench = []; r.receive(r.item('nanh-than', 0)); r.receive(r.item('nanh-than', 0)); ok(s.ring.length === 1 && s.ring[0].tier === 1, 'hai món giống nhau ghép lên một bậc');
  s.ring = []; const big = r.item('bua-ta', 0), a = r.item('dao-xung', 0), c = r.item('rang-doi', 0); r.placeRing(a, 0); r.placeRing(c, 1); r.placeRing(big, 0); ok(s.ring.includes(big) && s.ring.includes(a) !== s.bench.includes(a) && s.ring.length + s.bench.length === 3, 'thả món lớn đè lên thì món cũ dạt chỗ khác, không mất'); ok(new Set(r.occupied().filter(Boolean)).size === s.ring.length, 'không có hai part chồng cung');
  const lone = r.move(big.uid, { zone: 'tip' }); ok(!lone.ok, 'part vòng không lắp vào chỗ mũi');
}
let runs = 0; for (const b of BEAST_IDS) for (let i = 0; i < 4; i++) { const r = playRun(b, i * 31 + 9, i % 2); runs++; ok(r.s.phase.kind === 'over' && (r.s.wins >= WIN_GOAL || r.s.prestige <= 0), `${b} lượt ${i}: chơi tới hết`); ok(Object.values(r.s).every((v) => typeof v !== 'number' || Number.isFinite(v)) && r.s.gold >= 0, `${b} lượt ${i}: không số lỗi, vàng không âm`); JSON.parse(JSON.stringify(r.s)); }
ok(lockAt(1) < lockAt(5) && TRAINING_IDS.length >= 12, 'khoá tăng theo cấp'); ok(['burst', 'out', 'spin'].every((k) => KO.has(k)), 'có đủ ba kiểu kết liễu: ' + [...KO]);
{ const dir = (d) => readdirSync(new URL(d, G)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(d + f, G), 'utf8')).join('\n'), vp = dir('js/view/packs/'), sig = readFileSync(new URL('js/view/sigfx.js', G), 'utf8') + vp, au = readFileSync(new URL('js/audio.js', G), 'utf8') + vp + dir('js/data/packs/'), man = JSON.parse(readFileSync(new URL('audio/manifest.json', G))); for (const f of FX) ok(sig.includes(`'${f}'`) || new RegExp(`\\b${f}\\b`).test(sig), `hiệu ứng ${f} có trong sigfx.js`); for (const f of FX) ok(au.includes(`'${f}'`) || new RegExp(`\\n?[ ,{]${f}:`).test(au), `hiệu ứng ${f} có tiếng`); for (const [k, m] of Object.entries(man)) for (const q of m.files || [m.file]) ok(existsSync(new URL('audio/' + q, G)), `tiếng ${k} có tệp`); }
console.log(`\n${n - fails.length}/${n} đạt, ${runs} lượt chơi trọn, ${FX.size} hiệu ứng part đã gặp`); process.exit(fails.length ? 1 : 0);
