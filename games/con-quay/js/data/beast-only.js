// Bí kíp và sự kiện riêng của từng linh thú: chỉ linh thú đó mới gặp (run.js lọc theo `beast`). Khuôn: docs/PACKS.md, training2.js, encounters2.js.
// Mỗi bí kíp phải nuôi đúng thiên phú hoặc chiêu cuối của linh thú mình, không cộng sát thương chung chung.
import { nameOf, PART } from './parts.js';

// ───────────── BÍ KÍP
const N = (beast, el) => (id, th, names, text, v, on) => ({ id, beast, el, name: names[0], names, th: th.split(' '), text, v, on });
const cool = (c, s) => { if (c.time - (c.part.last ?? -99) < s) return false; c.part.last = c.time; return true; };
/** Đếm Tích điện y như Vảy Sấm của Thanh Long: đủ 10 thì thiên phú giáng sét, bí kíp ăn theo đúng lúc đó. */
const scales = (c, n) => { c.part.mem += n; if (c.part.mem < 10) return false; c.part.mem = Math.min(9, c.part.mem - 10); return true; };
const CT = N('chu-tuoc', 'lua'), TL = N('thanh-long', 'set'), BH = N('bach-ho', 'gio'), HV = N('huyen-vu', 'dat'), CV = N('cuu-vi-ho', 'am');

export const BEAST_TRAINING = [
  // Chu Tước: Tâm Hoả cần đối thủ Nung từ 6; chiêu cuối bay lên bổ xuống; phượng hoàng chết đi sống lại.
  CT('lua-khong-tat', 'cong', ['Lửa Không Tắt', 'Lửa Ngàn Năm', 'Lửa Trong Tim', 'Lửa Bất Diệt'], 'Địch đã bén lửa thì Cháy không tụt dưới {n}, Tâm Hoả sáng hoài.', { n: [9, 15, 26, 44] },
    { tick(c, v) { if (c.foe.burn > 0 && c.foe.burn < v.n) c.burn(v.n - c.foe.burn); } }),
  CT('mua-long-vu', 'no cong', ['Lông Phượng Rơi', 'Mưa Lông Phượng', 'Bão Lông Phượng', 'Trời Đổ Lông Phượng'], 'Tung chiêu cuối: lông phượng rơi 5 giây, mỗi giây gây {d} sát thương và {b} Cháy.', { d: [9, 13.5, 20, 32], b: [4, 6, 9, 14] },
    { ult(c) { c.part.mem = 6; }, tick(c, v) { if (c.part.mem > 0 && c.part.mem-- < 6) { c.dmg(v.d); c.burn(v.b); } } }),
  CT('niet-ban', 'cuoi no', ['Niết Bàn', 'Niết Bàn Rực Lửa', 'Niết Bàn Trùng Sinh', 'Niết Bàn Bất Tử'], 'Lần đầu khoá dưới 50%: nhận ngay {e} Nộ để cất cánh, gây {b} Cháy.', { e: [50, 65, 80, 100], b: [14, 20, 28, 40] },
    { click(c, v) { if (c.me.lock > 0 && c.me.lock < c.me.lockMax * 0.5) { c.part.dead = 1; c.energy(v.e); c.burn(v.b); } } }),
  CT('trung-phuong', 'no thu', ['Trứng Phượng', 'Trứng Phượng Ấm', 'Trứng Phượng Nứt Vỏ', 'Phượng Con Chào Đời'], 'Tung chiêu cuối: cháy ra tro rồi sống lại, hồi {p}% khoá đã mất.', { p: [32, 38, 45, 58] },
    { ult(c, v) { c.repair((c.me.lockMax - c.me.lock) * v.p / 100); } }),

  // Thanh Long: Vảy Sấm giáng sét cứ mỗi 10 Tích điện nhận vào; chiêu cuối xuyên năm lần.
  TL('sam-sinh-doi', 'cong', ['Sấm Sinh Đôi', 'Sấm Sinh Ba', 'Sấm Nối Đuôi', 'Sấm Chín Tầng'], 'Mỗi lần Vảy Sấm giáng sét: thêm một tia nữa, gây {d} sát thương.', { d: [18, 27, 50, 95] },
    { youCharge(c, v, h) { if (scales(c, h.n)) c.bolt(() => c.dmg(v.d)); } }),
  TL('rong-tro-minh', 'no', ['Rồng Trở Mình', 'Rồng Vươn Vai', 'Rồng Thức Giấc', 'Rồng Rời Vực'], 'Mỗi lần Vảy Sấm giáng sét: nhận {e} Nộ.', { e: [11, 15, 20, 28] },
    { youCharge(c, v, h) { if (scales(c, h.n)) c.energy(v.e); } }),
  TL('nuot-may', 'cong', ['Nuốt Mây', 'Nuốt Mây Đen', 'Nuốt Mây Giông', 'Nuốt Trọn Cơn Bão'], 'Tung cú nặng: nạp {n} điện, Vảy Sấm mau đầy.', { n: [4, 5, 7, 10] },
    { heavy(c, v) { c.charge(v.n); } }),
  TL('cuoi-sam', 'no cong', ['Cưỡi Sấm', 'Cưỡi Sấm Đạp Chớp', 'Cưỡi Bão', 'Cưỡi Rồng Lên Trời'], 'Tung chiêu cuối: mỗi điện đang giữ gây thêm {x} sát thương. Điện còn nguyên.', { x: [6, 9, 22, 38] },
    { ult(c, v) { const n = c.me.charge; if (n > 0) for (let i = 1; i <= 3; i++) c.dmg(n * v.x / 3, { delay: 0.3 * i }); } }),

  // Bạch Hổ: thắng bằng cách đánh văng; Săn Mồi vồ theo khi đối thủ đập thành; chiêu cuối phá thành.
  BH('ngui-mui-mau', 'day', ['Ngửi Thấy Mồi', 'Bám Dấu Mồi', 'Dồn Mồi Vào Góc', 'Mồi Hết Đường Chạy'], 'Mỗi lần địch văng vào thành sân: lực đẩy +{p}% tới hết trận, tối đa 6 lần.', { p: [12, 16, 22, 32] },
    { foeWall(c, v) { if (c.part.mem < 6 && cool(c, 0.4)) { c.part.mem++; c.stat('knock', v.p / 100); } } }),
  BH('gam-nut-thanh', 'no day', ['Gầm Nứt Thành', 'Gầm Vỡ Thành', 'Gầm Sập Hai Bên', 'Gầm Tan Cả Sân'], 'Chiêu cuối phá thêm mảng thành phía đối diện trong {s} giây, đẩy thêm một lực {k}.', { s: [6, 8, 10, 14], k: [0.5, 0.7, 1, 1.5] },
    { ult(c, v) { const { me, foe } = c, a = Math.atan2(foe.y, foe.x); c.m.must(0.5, () => { c.m.breakWall(a + Math.PI, 0.5, v.s); c.push(v.k); }); } }),
  BH('ho-doi', 'day no', ['Hổ Đói', 'Hổ Đói Ba Ngày', 'Hổ Đói Rời Rừng', 'Chúa Sơn Lâm Đói'], 'Săn Mồi vồ mạnh hơn: địch văng vào thành sân thì mất thêm {d}, Choáng {s} giây, bạn nhận {e} Nộ.', { d: [18, 22, 28, 38], s: [0.8, 0.9, 1, 1.2], e: [20, 24, 28, 34] },
    { foeWall(c, v) { if (cool(c, 0.4)) { c.dmg(v.d); c.stun(v.s); c.energy(v.e); } } }),
  BH('vo-con-moi-yeu', 'day cuoi', ['Vồ Con Yếu', 'Vồ Con Què', 'Vồ Con Kiệt Sức', 'Vồ Là Bay'], 'Địch cứ mất 10% khoá: lực đẩy của bạn +{p}%.', { p: [5, 7, 10, 15] },
    { tick(c, v) { const n = Math.floor((1 - c.foe.lock / c.foe.lockMax) * 10); if (n > c.part.mem) { c.stat('knock', v.p / 100 * (n - c.part.mem)); c.part.mem = n; } } }),

  // Huyền Vũ: Bàn Thạch chỉ chạy khi còn Giáp; chiêu cuối đánh bằng nửa Giáp; càng đỡ càng nặng.
  HV('mai-khong-ho', 'thu', ['Mai Không Hở', 'Mai Khép Kín', 'Mai Liền Khối', 'Mai Ngàn Năm'], 'Hết Giáp thì mọc lại Giáp bằng {p}% khoá tối đa, cứ 4 giây một lần. Bàn Thạch không bị đứt.', { p: [6, 8, 10.5, 13.5] },
    { tick(c, v) { if (c.me.shield < 1 && c.time > 1 && cool(c, 4)) c.shield(c.me.lockMax * v.p / 100); } }),
  HV('giap-hoa-nui', 'thu no', ['Giáp Hoá Đồi', 'Giáp Hoá Núi', 'Giáp Hoá Dãy Núi', 'Giáp Hoá Thái Sơn'], 'Đang có Giáp: mỗi giây nhận {e} Nộ và nặng thêm {m}%, núi rơi sớm hơn.', { e: [2, 2.7, 3.7, 5.2], m: [0.8, 1.1, 1.5, 2.2] },
    { tick(c, v) { if (c.me.shield > 0) { c.energy(v.e); c.stat('mass', v.m / 100); } } }),
  HV('ban-thach-gai', 'thu cong', ['Đá Mọc Gai', 'Đá Mọc Vuốt', 'Đá Mọc Răng', 'Đá Biết Cắn'], 'Đang có Giáp: Bàn Thạch phản thêm {p}% sát thương phải chịu.', { p: [40, 60, 92, 125] },
    { struckAny(c, v, h) { if (c.me.shield > 0) c.dmg(h.dmg * v.p / 100); } }),
  HV('nui-ngu-tren-lung', 'no thu', ['Cõng Đồi', 'Cõng Núi', 'Cõng Non', 'Cõng Cả Trời Đất'], 'Tung chiêu cuối: nặng thêm {m}% tới hết trận, nhận thêm Giáp bằng {p}% khoá tối đa để núi rơi đau hơn.', { m: [10, 13, 17, 24], p: [4, 5, 6.5, 9] },
    { ult(c, v) { c.stat('mass', v.m / 100); c.shield(c.me.lockMax * v.p / 100); } }),

  // Cửu Vĩ Hồ: quay ngược để trộm sức quay; chiêu cuối tách phân thân.
  CV('duoi-thu-muoi', 'no quay', ['Đuôi Thứ Mười', 'Đuôi Thứ Mười Một', 'Đuôi Thứ Mười Hai', 'Trăm Đuôi'], 'Phân thân không tan: tung chiêu cuối xong, mỗi giây một con cắn {d} và hút {p}% sức quay.', { d: [8, 12, 18, 28], p: [0.5, 0.7, 1, 1.4] },
    { ult(c) { c.part.lit = 1; }, tick(c, v) { if (c.part.lit) { c.dmg(v.d); c.drain(v.p); } } }),
  CV('trom-hoi', 'quay no', ['Trộm Hơi', 'Trộm Hơi Thở', 'Trộm Vía', 'Trộm Hồn'], 'Mỗi cú va trộm được sức quay: nhận {e} Nộ, phân thân ra sớm hơn.', { e: [4, 4.8, 5.5, 6.6] },
    { youDrain(c, v) { if (cool(c, 0.3)) c.energy(v.e); } }),
  CV('ho-ly-gia-dang', 'thu quay', ['Hồ Ly Giả Dạng', 'Hồ Ly Thay Mặt', 'Hồ Ly Tráo Bóng', 'Hồ Ly Vô Hình'], 'Né thêm {p}% đòn. Đánh trúng ảo ảnh thì bị trộm {q}% sức quay.', { p: [6, 7, 8.5, 10.5], q: [1.2, 1.4, 1.7, 2.1] },
    { init(c, v) { c.stat('evade', v.p / 100); }, evaded(c, v) { c.drain(v.q); } }),
  CV('bong-an-trom', 'quay cong', ['Bóng Ăn Trộm', 'Hai Bóng Ăn Trộm', 'Băng Bóng Ăn Trộm', 'Đạo Chích Chín Đuôi'], 'Cứ trộm đủ 5% sức quay: một phân thân hiện ra cắn {d}.', { d: [22, 34, 53, 85] },
    { youDrain(c, v, h) { c.part.mem += h.n; if (c.part.mem >= 5) { c.part.mem -= 5; c.m.ev({ k: 'clonehit', side: c.me.side, i: 0, x: c.foe.x, y: c.foe.y, last: 1 }); c.dmg(v.d); } } }),
];

// ───────────── SỰ KIỆN
// options(r) được gọi lại mỗi lần vẽ nên chỉ đọc trạng thái. Tranh dùng lại của các chỗ ghé có sẵn.
const E = (beast, el) => (id, art, name, text, options, act, o) => ({ id, beast, el, name, text, art: 'enc-' + art, w: 2, day: 2, ...o, options, do: act });
const ring = (p) => p.slot === 'ring', nm = (it) => nameOf(it.id, it.tier), day = (r, k = 1) => Math.floor(r.s.day * k);
/** Vài món vòng đem hiến được: rương trước, rồi tới vòng, vòng luôn chừa lại ít nhất một món. */
const spare = (r, n, ok = () => true) => [...r.s.bench, ...(r.s.ring.length > 1 ? [...r.s.ring].sort((a, b) => a.at - b.at) : [])].filter((it) => ring(PART[it.id]) && ok(it)).slice(0, n);
/** Lấy hẳn một món; đồ khảm trong nó rơi ra rương, hết chỗ thì thành vàng. */
const take = (r, it) => { r.detach(it); for (const x of it.in || []) if (r.s.bench.length < r.bag) r.s.bench.push(x); else r.s.gold += Math.ceil(r.price(x) / 2); it.in = null; };
const shame = (r, n) => { r.s.prestige = Math.max(1, r.s.prestige - n); };
const lock = (r, k = 1) => Math.round(r.hpGift() * k);
/** Mời học bí kíp riêng của linh thú. */
const own = (r, n = 3) => r.offerTraining((t) => t.beast === r.s.beast, n);
const charm = (r, id) => (r.s.ring.length ? { phase: { kind: 'charm', opts: [id] } } : r.gain({ gold: 5 }));
const wearing = (r, e) => r.all().filter((x) => x.loc.zone !== 'bench' && PART[x.it.id].el === e).length;
const outs = (r) => Math.min(6, r.s.hist.filter((h) => h.won && h.how === 'out').length);
const big = (r) => [...r.s.ring].sort((a, b) => PART[b.id].size - PART[a.id].size || b.tier - a.tier)[0];
/** Hồ Rùa: món nhỏ nhất trên vòng đổi lấy một bậc cho món to nhất. Trần bậc theo ngày giống tierCap của run.js. */
const sink = (r) => { const b = big(r), small = r.s.ring.filter((x) => x !== b).sort((a, c) => PART[a.id].size - PART[c.id].size || a.tier - c.tier)[0]; return b && small && b.tier < (r.s.day >= 8 ? 3 : r.s.day >= 4 ? 2 : 1) ? { big: b, small } : null; };
const RAGE = [8, 12, 18, 26];
/** Lựa chọn đưa hẳn một món; xem encounters2.js. */
const give = (verb, it, text) => ({ name: `${verb} ${nm(it)}`, text, verb, lose: it.uid });
const EC = E('chu-tuoc', 'lua'), ET = E('thanh-long', 'set'), EB = E('bach-ho', 'gio'), EH = E('huyen-vu', 'dat'), EV = E('cuu-vi-ho', 'am');

export const BEAST_EVENTS = [
  EC('o-phuong', 'common-furnace', 'Ổ Phượng', 'Tổ đan bằng cành cháy dở. Bỏ thứ gì vào thì lửa ăn thứ đó, và nhớ ơn.',
    (r) => [...spare(r, 2).map((it) => give('Đốt', it, `Mất món này. Trận nào cũng khởi đầu với thêm ${RAGE[it.tier]} Nộ.`)), { name: 'Ấp lửa qua đêm', text: 'Chọn 1 trong 3 bí kíp Chu Tước.', cost: 4 + day(r, 0.5) }, { name: 'Nhặt than ấm', text: 'Nhận 3 kinh nghiệm.' }],
    (r, i) => { const l = spare(r, 2), x = l[i]; if (!x) return i === l.length ? own(r) : r.gain({ xp: 3 }); const n = RAGE[x.tier]; take(r, x); return r.gain({ rage: n }); }),
  EC('dan-hoa-tang', 'blacksmith-girl', 'Đàn Lửa Tái Sinh', 'Tro bay lên thành hình con chim, rồi thành thứ khác hẳn.',
    (r) => [...spare(r, 2, (it) => PART[it.id].el !== 'lua').map((it) => give('Giao', it, `Mất món này, chọn 1 trong 3 món Lửa ${PART[it.id].size} cung, cao hơn sạp thường một bậc.`)), { name: 'Bước qua lửa', text: 'Mất 2 uy tín, chọn một món lên một bậc.' }, { name: 'Nhặt tro về rải ruộng', text: 'Nhận 2 kinh nghiệm và 2 vàng.' }],
    (r, i) => { const l = spare(r, 2, (it) => PART[it.id].el !== 'lua'), x = l[i]; if (!x) { if (i > l.length) return r.gain({ xp: 2, gold: 2 }); shame(r, 2); return r.offerUpgrade(); } const n = PART[x.id].size; take(r, x); return r.offerParts(3, (p) => ring(p) && p.el === 'lua' && p.size === n, { boost: 1 }); }, { day: 3 }),
  ET('dinh-giong', 'magnet-storm', 'Đỉnh Núi Giông', 'Mây tím cuộn tròn trên đầu, sét chạy ngang như rồng đùa.',
    (r) => [{ name: 'Giơ quay hứng sét', text: 'Chọn một món vòng, dán Bùa Lôi lên món đó.', charm: 'loi' }, { name: 'Cưỡi rồng vào mây', text: 'Chọn 1 trong 3 bí kíp Thanh Long.', cost: 4 + day(r, 0.5) }],
    (r, i) => (i ? own(r) : charm(r, 'loi'))),
  ET('ao-rong', 'village-well', 'Ao Rồng Ngủ', 'Mặt ao lặng như gương. Kim loại trong túi bạn khẽ rung.',
    (r) => [{ name: 'Đánh thức rồng', text: wearing(r, 'set') ? `Mỗi món Sét đang lắp cho 3 Nộ lúc vào trận: thêm ${3 * Math.min(6, wearing(r, 'set'))} Nộ.` : 'Mỗi món Sét đang lắp cho 3 Nộ. Bạn chưa lắp món nào.' }, { name: 'Vớt vảy rồng', text: 'Chọn 1 trong 3 món Sét, cao hơn sạp thường một bậc.', cost: 5 + day(r) }],
    (r, i) => (i ? r.offerParts(3, (p) => ring(p) && p.el === 'set', { boost: 1 }) : r.gain({ rage: 3 * Math.min(6, wearing(r, 'set')) })), { day: 3 }),
  EB('rung-san-dem', 'night-training', 'Rừng Săn Đêm', 'Trăng khuyết, cỏ lặng. Có tiếng thở không phải của bạn.',
    (r) => [{ name: 'Khoe chiến tích', text: `Mỗi lần từng đánh văng địch đáng 3 vàng: nhận ${4 + 3 * outs(r)} vàng.` }, { name: 'Rình cùng cọp mẹ', text: 'Chọn 1 trong 3 bí kíp Bạch Hổ.', cost: 4 + day(r, 0.5) }],
    (r, i) => (i ? own(r) : r.gain({ gold: 4 + 3 * outs(r) }))),
  EB('hang-ho', 'monkey-bridge', 'Hang Cọp', 'Không vào hang thì sao bắt được cọp con.',
    () => [{ name: 'Vào tận đáy hang', text: 'Mất 2 uy tín, chọn 1 trong 3 món Gió cao hơn sạp thường hai bậc.' }, { name: 'Mài vuốt ngoài cửa hang', text: 'Chọn một món vòng, dán Bùa Phong lên món đó.', charm: 'phong' }],
    (r, i) => { if (i) return charm(r, 'phong'); shame(r, 2); return r.offerParts(3, (p) => ring(p) && p.el === 'gio', { boost: 2 }); }, { day: 3 }),
  EH('bia-da', 'stone-mason', 'Bia Đá Lưng Rùa', 'Khắc tên lên bia thì tiếng tăm vơi đi, nhưng đá đứng mãi.',
    (r) => [{ name: 'Khắc tên lên bia', text: `Mất 3 uy tín, khoá tối đa +${lock(r, 3)} vĩnh viễn.` }, { name: 'Ngồi nghe rùa kể', text: 'Chọn 1 trong 3 bí kíp Huyền Vũ.', cost: 4 + day(r, 0.5) }],
    (r, i) => { if (i) return own(r); shame(r, 3); return r.gain({ lock: lock(r, 3) }); }),
  EH('ho-rua', 'waterfall-meditation', 'Hồ Rùa Ngàn Tuổi', 'Hòn đảo giữa hồ vừa chớp mắt.',
    (r) => { const x = sink(r); return [{ name: 'Bồi thêm một lớp mai', text: 'Chọn một món vòng, dán Bùa Hộ Thân lên món đó.', charm: 'giap' }, { name: 'Đắp chì cả vòng', text: `Mọi món trên vòng nặng thêm, khoá tối đa +${lock(r)} vĩnh viễn.` }, ...(x ? [give('Giao', x.small, `Mất món này, ${nm(x.big)} lên một bậc.`)] : [])]; },
    (r, i) => {
      if (!i) return charm(r, 'giap');
      if (i === 1) { for (const it of r.s.ring) it.mod = 1; return r.gain({ lock: lock(r) }); }
      const x = sink(r); take(r, x.small); x.big.tier++; r.say('merge', { it: x.big, loc: r.find(x.big.uid).loc }); r.runEv('upgraded', { it: x.big }); return { got: { up: [x.big] } };
    }, { day: 3 }),
  EV('mieu-ho-ly', 'shadow-dealer', 'Miếu Hồ Ly', 'Đồ cúng bày la liệt, không ai trông. Hay là có?',
    (r) => [{ name: 'Trộm đồ cúng', text: 'Mất 1 uy tín, chọn 1 trong 3 món của linh thú khác, cao hơn sạp thường một bậc.' }, { name: 'Khấn xin thêm đuôi', text: 'Chọn 1 trong 3 bí kíp Cửu Vĩ Hồ.', cost: 4 + day(r, 0.5) }],
    (r, i) => { if (i) return own(r); shame(r, 1); return r.offerParts(3, ring, { boost: 1, any: 2 }); }),
  EV('guong-ho', 'antique-shop', 'Hồ Trong Gương', 'Trong gương có chín cái đuôi. Quay lại nhìn thì chẳng có gì.',
    (r) => { const b = big(r); return [{ name: 'Kéo bóng ra khỏi gương', text: b ? `Nhận một món: bản sao ${nm(b)}, thấp hơn một bậc.` : 'Nhận 5 vàng.' }, { name: 'Thổi hồn vào gương', text: 'Chọn một món vòng, dán Bùa Hút Hồn lên món đó.', charm: 'hut' }]; },
    (r, i) => { if (i) return charm(r, 'hut'); const b = big(r); return b ? { phase: { kind: 'parts', opts: [r.item(b.id, Math.max(PART[b.id].tier, b.tier - 1))] } } : r.gain({ gold: 5 }); }, { day: 3 }),
];
