// Gói set-gio: 16 dòng Sét (điện, chí mạng, Choáng, hồi chiêu, đóng băng) + 16 dòng Gió (đẩy, hất, đập thành, nhiều nhát nhỏ). Khuôn: docs/PACKS.md
// Hướng mới: Hầm Đông (đóng băng), Quá Tải (điện đầy bình), Điện Chạy Vòng (part gọi part), Gió Lùa (cung trống), Bi Lắc (đập thành), Nhỏ Mà Đông (part 1 cung), Đổi Gió (đổi hàng ở sạp).
// Tệp này không được import parts.js: audio.js nạp gói trước, vòng import sẽ hỏng.
const R = (id, el, size, names, v, text, on, perks, o) => ({ id, name: names[0], names, slot: 'ring', el, size, v, text, on, perks: [null, ...perks], forms: { names, perks: [null, ...perks] }, ...o });
const DONE = { init() {} }; // khả năng đã viết thẳng trong hành vi gốc (xét theo c.part.tier)
const home = (p) => p.host || p;
const across = (c) => c.me.sectors[(home(c.part).at + 3) % 6];
const holes = (c) => c.me.sectors.filter((s) => !s).length;
const ringParts = (c) => c.me.parts.filter((p) => p.slot === 'ring' && p !== home(c.part));
const small = (p) => p.size === 1 && (p.slot === 'ring' || p.slot === 'inlay');
const kin = (c, f) => c.me.parts.some((p) => c.adjacent(p) && f(p));
const iced = (c) => c.foe.parts.filter((p) => p.frz > 0);
/** Mỗi `s` giây chỉ một lần, đếm riêng theo khoá. */
const gate = (c, key, s) => { if (c.time - (c.part[key] ?? -99) < s) return false; c.part[key] = c.time; return true; };
const after = (c, s, fn) => c.m.later(s, () => { if (!c.m.over) fn(); });
const call = (c, p, k) => { if (p && !p.dead) c.trigger(p, k); };
const both = (c, k) => { call(c, c.left(), k); if (c.right() !== c.left()) call(c, c.right(), k); };
/** Vừa mua một part vòng 1 cung? Hỏi nhờ luật khảm của lượt chơi. */
const boughtSmall = (r, x) => !!x.it && r.canInlay({ id: x.it.id }, { id: 'banh-da', in: [] });
const grow = (it, n, max) => { it.grow = Math.min(max, (it.grow || 0) + n); };

const eel = (c, v) => { if (!gate(c, 'zapT', 0.25)) return; c.dmg(v.dmg); c.stun(v.st); c.fx('eel-coil'); };
const popOne = (c, v) => { const p = c.part; if (!p.air) return; p.air--; c.dmg(v.dmg + (p.grow || 0)); c.push(v.p); c.fx('balloon-pop'); };
const throwBack = (c, v, n) => after(c, 0.6, () => { const T = c.part.tier; c.dmg(v.dmg * (c.right() ? 1 : 2)); c.fx('boomerang'); if (T >= 1) c.pull(0.5); if (n < 6 && ((n === 1 && T >= 2 && !c.left()) || (T >= 3 && c.chance(60)))) throwBack(c, v, n + 1); });
const kicks = (c, v) => { const p = c.part, n = v.n + (p.grow || 0) + (p.tier >= 2 && kin(c, (q) => c.is(q, 'an') || c.is(q, 'thu')) ? 3 : 0); p.boots = (p.boots || 0) + n; for (let i = 0; i < n; i++) c.dmg(v.dmg, { delay: 0.05 + i * 0.05 }); c.fx('hopper-kick'); };
const juggle = (c, n) => { const p = c.part; for (let i = 0; i < n; i++) after(c, 0.14 + i * 0.13, () => { if (c.foe.z < 0.04) return; const l = ringParts(c); if (l.length) call(c, l[p.mem++ % l.length], p.v.k / 100); else c.dmg(p.v.dmg * p.v.k / 100); }); };

const parts = [
  // ═════════════ SÉT
  R('chuong-cua', 'set', 1, ['Chuông Cửa Bà Tám', 'Chuông Đồng Bấm Tay', 'Chuông Trường Tan Học', 'Còi Báo Động Khu Phố'], { cd: [5, 4.6, 4.2, 3.6], k: [60, 70, 85, 110] },
    'Mỗi {cd} giây bấm chuông: món bên phải ra đòn ngay, mạnh {k}%.',
    { cd(c, v) { call(c, c.right(), v.k / 100); c.fx('doorbell'); } },
    [{ text: 'Mỗi hồi chuông: +3 Nộ.', on: { cd(c) { c.energy(3); } } },
      { text: 'Chuông reo hai hồi: 0,3 giây sau gọi thêm lần nữa ở nửa sức.', on: { cd(c, v) { after(c, 0.3, () => call(c, c.right(), v.k / 200)); } } },
      { text: 'Báo động cả vòng: các món vòng còn lại lần lượt ra đòn ở 35% sức.', on: { cd(c) { ringParts(c).filter((p) => p !== c.right()).forEach((p, i) => after(c, 0.15 + i * 0.12, () => call(c, p, 0.35))); } } }],
    { mass: 0.7, tags: ['may', 'nhac'], look: 'chuông bát đồng trên hộp nút bấm đỏ, bậc sau hai bát, ba bát, cuối là còi báo động loa xoay', sig: 'doorbell' }),

  R('vot-muoi', 'set', 1, ['Vợt Muỗi Vỉa Hè', 'Vợt Muỗi Sạc Điện', 'Vợt Muỗi Hai Mặt', 'Lưới Trời Lồng Lộng'], { dmg: [6, 9, 14, 22], m: [10, 14, 20, 32], z: [1.6, 2.4, 3.6, 5.6] },
    'Đánh trúng: gây {dmg} sát thương. Mỗi đòn nhỏ dưới {m} sát thương của bạn được xẹt thêm {z} (mỗi giây tối đa 4 lần).',
    { hit(c, v) { c.dmg(v.dmg); c.fx('zap-net'); }, dealt(c, v, h) { const p = c.part; if (h.dot || h.n >= v.m) return; const s = Math.floor(c.time); if (p.sec !== s) { p.sec = s; p.cnt = 0; } const open = p.tier >= 3 && c.foe.stun > 0; if (p.cnt >= 4 && !open) return; p.cnt++; p.mem++; c.dmg(v.z * (open ? 3 : 1)); if (gate(c, 'fxT', 0.7)) c.fx('zap-net'); } },
    [{ text: 'Cứ 8 lần xẹt: nạp 3 điện.', on: { dealt(c) { const p = c.part, n = Math.floor(p.mem / 8); if (n > (p.q8 || 0)) { p.q8 = n; c.charge(3); } } } },
      { text: 'Cứ 12 lần xẹt: Choáng 0,5 giây.', on: { dealt(c) { const p = c.part, n = Math.floor(p.mem / 12); if (n > (p.q12 || 0)) { p.q12 = n; c.stun(0.5); } } } },
      { text: 'Địch đang Choáng thì xẹt gấp ba và không giới hạn số lần.', on: DONE }],
    { mass: 0.6, tags: ['may'], look: 'vợt muỗi khung nhựa căng lưới kim loại, cán có đèn, bậc sau thêm mặt lưới, cuối là lưới trời xoè quạt', sig: 'zap-net' }),

  R('luon-dien', 'set', 1, ['Lươn Điện Ao Làng', 'Lươn Điện Lưng Gai', 'Lươn Chúa Đầm Sâu', 'Giao Long Điện'], { dmg: [7, 10, 16, 25], st: [0.4, 0.5, 0.6, 0.8], ch: [2, 3, 4, 6] },
    'Bị đánh vào cung này: quấn lại giật, gây {dmg} sát thương và Choáng {st} giây. Đánh trúng: gây nửa chừng đó và nạp {ch} điện.',
    { struck(c, v) { eel(c, v); }, hit(c, v) { c.charge(v.ch); c.dmg(v.dmg * 0.5); } },
    [{ text: 'Giật xong thì vẫy đuôi: món bên trái ra đòn ở 40% sức.', on: { struck(c) { call(c, c.left(), 0.4); } } },
      { text: 'Món Thú kề bên bị đánh thì lươn cũng giật.', on: { struckAny(c, v) { const p = c.me.sectors[c.me.sec]; if (p && p !== c.part && c.is(p, 'thu') && c.adjacent(p)) eel(c, v); } } },
      { text: 'Đang giữ từ 12 điện trở lên: bị đánh ở cung nào cũng giật lại.', on: { struckAny(c, v) { if (c.me.charge >= 12) eel(c, v); } } }],
    { mass: 1.0, tags: ['thu'], src: 'drop', from: ['dia-cau', 'but-chi', 'lo-vi-song', 'may-tinh', 'o-khoa', 'luon-dien', 'hai-dang'], look: 'con lươn xanh đen cuộn khúc ngóc đầu, sọc điện dọc thân, bậc sau thêm vây gai, sừng, râu rồng', sig: 'eel-coil' }),

  R('dom-dom', 'set', 1, ['Lọ Đom Đóm', 'Lồng Đèn Đom Đóm', 'Bình Đom Đóm Đêm Hè', 'Dải Ngân Hà Trong Lọ'], { n: [3, 4, 6, 9], g: [1, 1, 2, 2] },
    'Vào trận: nạp {n} điện, thêm 1 cho mỗi con đã bắt. Mỗi con cho 1% chí mạng. Mỗi sáng bắt thêm {g} con (tối đa 20).',
    { init(c, v) { c.stat('crit', v.n + (c.part.grow || 0)); }, launch(c, v) { c.charge(v.n + (c.part.grow || 0)); c.fx('firefly'); } },
    [{ text: 'Mỗi giây lập loè: gây 1 sát thương cho mỗi 3 con.', on: { tick(c, v) { c.dmg((v.n + (c.part.grow || 0)) / 3); if (gate(c, 'fxT', 2.5)) c.fx('firefly'); } } },
      { text: 'Thắng trận cũng bắt thêm 1 con.', run: { won(r, it) { grow(it, 1, 20); } } },
      { text: 'Khoá địch tụt dưới một nửa: mở nắp thả cả đàn, mỗi con đốt 5.', on: { dealt(c, v) { const p = c.part, f = c.foe; if (p.free || f.lock > f.lockMax / 2 || f.lock <= 0) return; p.free = 1; const n = v.n + (p.grow || 0); for (let i = 0; i < n; i++) c.dmg(5, { delay: 0.1 + i * 0.06 }); c.fx('firefly'); } } }],
    { mass: 0.5, tags: ['thu'], run: { dayStart(r, it, v) { grow(it, v.g, 20); } }, look: 'lọ thuỷ tinh nắp vải buộc dây, đốm vàng bay trong, bậc sau có quai, thêm lọ, quầng sao', sig: 'firefly' }),

  R('cong-to', 'set', 1, ['Công Tơ Điện Cũ', 'Công Tơ Điện Tử', 'Công Tơ Ba Pha', 'Đồng Hồ Nhà Máy Điện'], { n: [8, 8, 7, 6], dmg: [7, 10, 15, 23], g: [1, 1, 2, 3] },
    'Cứ {n} điện nhận vào thì nhảy một số: gây {dmg} sát thương. Thắng trận: thu {g} vàng tiền điện.',
    { youCharge(c, v, h) { const p = c.part; p.mem += h.n; let k = 0; while (p.mem >= v.n && k++ < 4) { p.mem -= v.n; p.num = (p.num || 0) + 1; c.dmg(v.dmg, { delay: k * 0.08 }); if (p.tier >= 1) c.stat('atk', 0.015); if (p.tier >= 2 && p.num % 4 === 0) after(c, 0.1, () => both(c, 0.5)); c.fx('meter-tick'); } } },
    [{ text: 'Mỗi số nhảy: mọi đòn mạnh hơn 1,5% tới hết trận.', on: DONE },
      { text: 'Cứ 4 số: hai món kề bên ra đòn ngay ở nửa sức.', on: DONE },
      { text: 'Thắng trận: thu nhập mỗi ngày +1 (tối đa 4 lần).', run: { won(r, it) { if ((it.n || 0) < 4) { it.n = (it.n || 0) + 1; r.gain({ income: 1 }); } } } }],
    { mass: 1.0, tags: ['may'], run: { won(r, it, v) { r.gain({ gold: v.g }); } }, look: 'hộp công tơ mặt kính tròn, đĩa nhôm quay, dãy số đỏ, bậc sau thêm mặt đồng hồ và cọc sứ', sig: 'meter-tick' }),

  // Hầm Đông
  R('que-kem', 'set', 1, ['Cà Rem Cây', 'Kem Que Hai Màu', 'Kem Ốc Quế Ba Viên', 'Tháp Kem Bắc Cực'], { dmg: [6, 9, 13, 20], s: [1.1, 1.3, 1.5, 1.9], l: [5, 8, 12, 18] },
    'Đánh trúng: gây {dmg} sát thương và đóng băng một món của địch {s} giây. Bán đi là ăn luôn cây kem: +{l} khoá tối đa.',
    { hit(c, v) { c.dmg(v.dmg); c.freeze(v.s); c.fx('ice-lick'); } },
    [{ text: 'Buốt răng: địch chậm 20% trong 1,5 giây.', on: { hit(c) { c.slow(0.2, 1.5); } } },
      { text: 'Kề món Đồ Ăn: đóng băng thêm một món nữa.', on: { hit(c, v) { if (kin(c, (p) => c.is(p, 'an'))) c.freeze(v.s); } } },
      { text: 'Buốt tận óc: từ ba món của nó đang đóng băng trở lên thì Choáng 0,8 giây (2 giây một lần).', on: { youFreeze(c) { if (iced(c).length >= 3 && gate(c, 'stT', 2)) c.stun(0.8); } } }],
    { mass: 0.6, tags: ['an'], run: { sold(r, it, v) { r.gain({ lock: v.l }); } }, look: 'cây kem que cắn dở nằm hướng ra vành, bậc sau hai que, ốc quế ba viên, tháp kem tinh thể băng', sig: 'ice-lick' }),

  R('bua-dap-da', 'set', 1, ['Búa Đập Đá Cây', 'Búa Đập Đá Quán Nước', 'Búa Đinh Phá Băng', 'Búa Kỷ Băng Hà'], { dmg: [7, 10, 15, 23], x: [7, 10, 15, 23] },
    'Đánh trúng: gây {dmg} sát thương, thêm {x} cho mỗi món của địch đang đóng băng.',
    { hit(c, v) { const n = iced(c).length; c.dmg(v.dmg + v.x * n); c.fx(n ? 'ice-smash' : 'ice-lick'); } },
    [{ text: 'Có món đang đóng băng thì đòn này thêm 30% cơ hội chí mạng.', on: { hit(c, v) { if (iced(c).length && c.chance(30)) c.dmg(v.dmg, { crit: true, delay: 0.1 }); } }, },
      { text: 'Món bên trái vừa ra đòn: búa gõ theo 12 nếu nó đang có món đóng băng.', on: { fired(c, v, h) { if (home(h.p) === c.left() && iced(c).length) { c.dmg(12); c.fx('ice-smash'); } } } },
      { text: 'Đập vụn: mỗi món đang đóng băng vỡ ra thêm 35 sát thương, rồi đóng băng lại cả đám 1 giây.', on: { hit(c) { const l = iced(c); if (!l.length) return; l.forEach((p, i) => c.dmg(35, { delay: 0.08 + i * 0.07 })); for (const p of l) p.frz = Math.max(p.frz, 1); } } }],
    { mass: 1.4, look: 'búa cán gỗ gối trên tảng nước đá, bậc sau đầu búa to, đầu đinh nhọn, cuối là búa băng tinh thể', sig: 'ice-smash' }),

  R('nhiet-ke', 'set', 1, ['Nhiệt Kế Thuỷ Tinh', 'Nhiệt Kế Âm Mười Độ', 'Nhiệt Kế Phòng Lạnh', 'Độ Không Tuyệt Đối'], { ext: [0.3, 0.4, 0.5, 0.7], d: [0.3, 0.4, 0.5, 0.7] },
    'Mỗi lần bạn đóng băng: mọi món đang đóng băng của nó lâu thêm {ext} giây. Mỗi giây, mỗi món đóng băng làm nó mất {d}% sức quay.',
    { youFreeze(c, v) { for (const p of iced(c)) p.frz = Math.min(4, p.frz + v.ext); if (gate(c, 'fxT', 0.8)) c.fx('cold-snap'); }, tick(c, v) { const n = iced(c).length; if (n) c.drainOnly(n * v.d); } },
    [{ text: 'Vào trận 1,5 giây thì tụt nhiệt: đóng băng một món của nó 2 giây.', on: { launch(c) { after(c, 1.5, () => c.freeze(2)); } } },
      { text: 'Mỗi món đang đóng băng làm nó chịu thêm 4 sát thương mỗi giây.', on: { tick(c) { const n = iced(c).length; if (n) c.dmg(4 * n); } } },
      { text: 'Đóng băng mãi: cứ đếm đủ 8 món bị đóng băng thì đông cứng cả con quay, Choáng 1,5 giây.', on: { youFreeze(c, v, h) { const p = c.part; p.mem += h.n; if (p.mem >= 8) { p.mem -= 8; c.stun(1.5); c.fx('cold-snap'); } } } }],
    { mass: 0.4, src: 'drop', from: ['pha-le', 'cuc-tay', 'o-khoa'], look: 'ống nhiệt kế bầu thuỷ ngân xanh, vạch chia trắng, bậc sau tuyết bám, hai ống, cuối là lăng trụ băng', sig: 'cold-snap' }),

  R('tu-da', 'set', 2, ['Tủ Đá Sinh Viên', 'Tủ Kem Tạp Hoá', 'Tủ Đông Lò Mổ', 'Hầm Đông Vĩnh Cửu'], { cd: [5, 4.7, 4.3, 3.7], dmg: [12, 18, 27, 42], s: [1.6, 1.8, 1.9, 2.4], n: [1, 1, 2, 2] },
    'Mỗi {cd} giây mở cửa phả hơi lạnh: gây {dmg} sát thương, đóng băng {n} món của địch {s} giây. Mỗi sáng: mỗi món nằm trong rương bán được thêm 1 vàng (tối đa 4).',
    { cd(c, v) { c.dmg(v.dmg); c.freeze(v.s, v.n); c.fx('freezer'); } },
    [{ text: 'Đóng băng xong nhận 15 Giáp băng.', on: { cd(c) { c.shield(15); } } },
      { text: 'Hai món kề bên được ướp lạnh: ra đòn có 25% cơ hội đóng băng một món 1,2 giây.', on: { fired(c, v, h) { if (c.adjacent(h.p) && c.chance(25)) c.freeze(1.2); } } },
      { text: 'Khoá của bạn lần đầu tụt dưới 40%: đóng băng toàn bộ món của nó 3 giây.', on: { click(c) { const p = c.part; if (p.ice || c.me.lock > c.me.lockMax * 0.4) return; p.ice = 1; c.freeze(3, 6); c.fx('freezer'); } } }],
    { mass: 2.4, tags: ['may'], run: { dayStart(r) { for (const x of r.all()) if (x.loc.zone === 'bench') x.it.val = Math.max(x.it.val || 0, Math.min(4, (x.it.val || 0) + 1)); } }, look: 'tủ đá trắng cửa hé, khói lạnh và đá viên bên trong, bậc sau tủ kem kính, tủ thép, hầm băng tua tủa', sig: 'freezer' }),

  R('dieu-hoa', 'set', 2, ['Điều Hoà Cũ Chảy Nước', 'Điều Hoà Hai Chiều', 'Điều Hoà Âm Trần', 'Bão Tuyết Trung Tâm'], { cd: [4.6, 4.3, 4, 3.4], dmg: [11, 16, 24, 38], sl: [20, 24, 30, 40], h: [0.8, 1, 1.3, 1.8] },
    'Mỗi {cd} giây thổi khí lạnh: gây {dmg} sát thương, địch chậm {sl}% trong 2 giây. Mỗi khi bạn đóng băng được nó: hai món kề bên hồi chiêu nhanh {h} giây.',
    { cd(c, v) { c.dmg(v.dmg); c.slow(v.sl / 100, 2); c.fx('cold-wind'); }, youFreeze(c, v) { c.hasteAdj(v.h); } },
    [{ text: 'Từ lần thổi thứ hai: đóng băng thêm một món 1,2 giây.', on: { cd(c) { if (c.part.mem++ > 0) c.freeze(1.2); } } },
      { text: 'Kề món Gió: mỗi lần thổi còn đẩy nó lùi.', on: { cd(c) { if (kin(c, (p) => p.def.el === 'gio')) c.push(0.9); } } },
      { text: 'Bão tuyết: mỗi khi bạn đóng băng được địch, mọi đòn mạnh hơn 5% tới hết trận.', on: { youFreeze(c) { c.stat('atk', 0.05); if (gate(c, 'fxT', 1.5)) c.fx('cold-wind'); } } }],
    { mass: 1.9, tags: ['may'], look: 'cục điều hoà trắng dài lá gió hé, đèn led, bậc sau cục nóng quạt tròn, cửa gió bốn hướng, tháp tuyết', sig: 'cold-wind' }),

  R('cot-dien', 'set', 2, ['Cột Điện Đầu Ngõ', 'Cột Điện Rối Dây', 'Cột Điện Mạng Nhện', 'Búi Dây Cả Thành Phố'], { k: [0.25, 0.3, 0.38, 0.5] },
    'Mỗi khi một món ra đòn: mọi món khác có hồi chiêu nhanh thêm {k} giây. Bị đánh vào cung này thì chập, rò mất 3 điện.',
    { fired(c, v, h) { for (const p of c.me.parts) if (p.cd && p !== h.p) p.cdT += v.k; c.part.mem++; if (gate(c, 'fxT', 0.9)) c.fx('wire-run'); }, struck(c) { c.charge(-3); } },
    [{ text: 'Cứ 6 lần dây rung: nạp 4 điện.', on: { fired(c) { if (c.part.mem % 6 === 0) c.charge(4); } } },
      { text: 'Hai món kề bên được nhanh gấp đôi.', on: { fired(c, v, h) { for (const p of c.me.parts) if (p.cd && p !== h.p && c.adjacent(p)) p.cdT += v.k; } } },
      { text: 'Cứ 14 lần dây rung: cả khu bật sáng, mọi món có hồi chiêu ra đòn ngay.', on: { fired(c) { if (c.part.mem % 14 === 0) { c.refresh(9); c.fx('overload'); } } } }],
    { mass: 1.9, tier: 1, tags: ['may'], look: 'cột bê tông xà ngang sứ cách điện, mớ dây đen võng xuống, bậc sau dây dày hơn, thêm cột, cuối thành búi khổng lồ', sig: 'wire-run' }),

  R('ban-bi', 'set', 2, ['Bàn Bắn Bi Gỗ', 'Bàn Bắn Bi Đèn Màu', 'Máy Bắn Bi Quán Net', 'Vua Bắn Bi'], { dmg: [7, 10, 15, 24], w: [11, 16, 25, 39] },
    'Đánh trúng: gây {dmg} sát thương và đẩy nhẹ. Địch văng vào thành sân: gạt nó bật ngược vào giữa, gây {w} sát thương, mỗi lần sau mạnh hơn 25% (tối đa 5 nấc).',
    { hit(c, v) { c.dmg(v.dmg); c.push(0.5); c.fx('flipper'); }, foeWall(c, v) { if (!gate(c, 'wT', 0.35)) return; const p = c.part; c.dmg(v.w * (1 + 0.25 * p.mem)); p.mem = Math.min(5, p.mem + 1); c.pull(0.8); c.fx('flipper'); } },
    [{ text: 'Mỗi lần bật: nạp 3 điện.', on: { foeWall(c) { if (c.part.wT === c.time) c.charge(3); } } },
      { text: 'Từ nấc 3: mỗi lần bật làm Choáng 0,4 giây.', on: { foeWall(c) { if (c.part.wT === c.time && c.part.mem >= 3) c.stun(0.4); } } },
      { text: 'Lên nấc 5 thì nhả ba viên bi: mỗi viên gây 30 sát thương và đẩy địch ra thành lần nữa. Rồi đếm lại từ nấc 2.', on: { foeWall(c) { if (c.part.wT !== c.time || c.part.mem < 5) return; c.part.mem = 2; for (let i = 0; i < 3; i++) c.shot('mini', () => { c.dmg(30); c.push(0.6); }, 0.2 + i * 0.15); } } }],
    { mass: 1.7, tags: ['may'], look: 'mặt bàn bắn bi nghiêng, hai cần gạt đỏ, ba nấm bật phát sáng, bậc sau thêm nấm, vòng lượn, bảng điểm', sig: 'flipper' }),

  R('coi-hoi', 'set', 2, ['Còi Hơi Xe Khách', 'Còi Hơi Ba Ống', 'Còi Hơi Xe Công', 'Còi Tàu Viễn Dương'], { cd: [6, 5.6, 5.2, 4.6], dmg: [14, 21, 32, 50], p: [0.8, 0.9, 1.05, 1.3] },
    'Mỗi {cd} giây bóp một hồi còi: gây {dmg} sát thương, đẩy địch. Nó đang Choáng thì lực đẩy gấp đôi rưỡi. Thắng trận: từ sau trận nào cũng có thêm 1 Nộ lúc đầu (tối đa 15).',
    { cd(c, v) { c.dmg(v.dmg); c.push(v.p * (c.foe.stun > 0 ? 2.5 : 1)); c.fx('horn-blast'); } },
    [{ text: 'Mỗi món Nhạc khác trên con quay: còi hồi chiêu nhanh hơn 8%.', on: { init(c) { c.part.cd *= Math.max(0.5, 1 - 0.08 * (c.count('nhac') - 1)); } } },
      { text: 'Bóp xong còn ù tai: Choáng 0,5 giây.', on: { cd(c) { after(c, 0.12, () => c.stun(0.5)); } } },
      { text: 'Hễ địch bị Choáng: còi rú ngay một hồi nữa ở nửa sức (2 giây một lần).', on: { youStun(c) { if (gate(c, 'stT', 2)) c.trigger(c.part, 0.5); } } }],
    { mass: 2.4, tags: ['nhac', 'may'], run: { won(r, it) { if ((it.n || 0) < 15) { it.n = (it.n || 0) + 1; r.gain({ rage: 1 }); } } }, look: 'hai ống còi mạ kền dài loe miệng trên bình hơi đỏ, bậc sau ba, bốn ống, cuối là còi tàu miệng khổng lồ', sig: 'horn-blast' }),

  R('bien-ap', 'set', 3, ['Máy Biến Áp Ù Ù', 'Trạm Biến Áp Khu Phố', 'Trạm Cao Thế', 'Nhà Máy Sấm Sét'], { ch: [2, 2.5, 3, 4], k: [3, 4.2, 5.2, 6.2] },
    'Mỗi giây nạp {ch} điện. Điện đầy bình là nổ: xả sạch, mỗi điểm điện gây {k} sát thương, bạn cũng cháy mất 4% khoá.',
    { tick(c, v) { c.charge(v.ch); if (c.me.charge >= c.me.chargeMax) blow(c, v); }, hit(c, v) { c.charge(v.ch); }, clash(c, v) { if (c.me.charge >= c.me.chargeMax) blow(c, v); } },
    [{ text: 'Lúc nổ làm địch Choáng 0,8 giây.', on: DONE },
      { text: 'Nổ xong còn giữ lại một phần ba số điện.', on: DONE },
      { text: 'Hết tự cháy. Mỗi lần nổ mạnh hơn lần trước 20%, và mọi món có hồi chiêu ra đòn theo.', on: DONE }],
    { mass: 3.4, tags: ['may'], look: 'thùng biến áp xám cánh tản nhiệt, sứ cách điện nâu cao vút, biển tia sét, bậc sau thêm sứ và cầu điện', sig: 'overload' }),

  R('du-quay', 'set', 3, ['Đu Quay Hội Chợ', 'Đu Quay Đèn Màu', 'Đu Quay Hai Vòng', 'Vòng Quay Nhật Nguyệt'], { cd: [2.4, 2.2, 2, 1.7], k: [55, 62, 72, 90], dmg: [12, 18, 27, 42] },
    'Mỗi {cd} giây đu quay xoay một nấc: lần lượt từng món vòng khác ra đòn ở {k}% sức (không có ai thì tự gây {dmg} sát thương). Bị đánh vào cung này thì đu quay khựng 1 giây.',
    { cd(c, v) { const l = ringParts(c), p = c.part; if (!l.length) c.dmg(v.dmg); else { const q = l[p.mem % l.length]; call(c, q, v.k / 100); if (p.tier >= 2 && q.size === 1) after(c, 0.15, () => call(c, q, v.k / 100)); } p.mem++; c.fx('wheel-turn'); if (l.length && p.mem % l.length === 0) { if (p.tier >= 1) c.energy(6); if (p.tier >= 3) l.forEach((q, i) => after(c, 0.25 + i * 0.07, () => call(c, q, 0.6))); } }, struck(c) { c.part.cdT -= 1; } },
    [{ text: 'Xoay trọn một vòng: +6 Nộ.', on: DONE },
      { text: 'Tới lượt món 1 cung thì nó đánh hai lần.', on: DONE },
      { text: 'Xoay trọn một vòng: cả bến cùng reo, mọi món vòng cùng ra đòn ở 60% sức.', on: DONE }],
    { mass: 2.4, tags: ['may'], look: 'vòng đu quay đứng nan thép, cabin đủ màu treo quanh, chân chữ A, bậc sau thêm cabin, đèn viền, hai vòng lồng nhau, tâm mặt trời', sig: 'wheel-turn' }),

  R('tam-set', 'set', 3, ['Lưỡi Tầm Sét Mẻ', 'Lưỡi Tầm Sét', 'Rìu Ông Thiên Lôi', 'Rìu Khai Thiên'], { dmg: [16, 21, 27, 36], ch: [1, 1, 2, 2] },
    'Mỗi giây và mỗi lần đánh trúng: nạp {ch*2} điện. Cứ gom đủ 10 điện nhận vào: trời giáng một nhát rìu, gây {dmg} sát thương và luôn chí mạng.',
    { tick(c, v) { c.charge(v.ch * 2); }, hit(c, v) { c.charge(v.ch * 2); }, youCharge(c, v, h) { const p = c.part; p.mem += h.n; let k = 0; while (p.mem >= 10 && k++ < 3) { p.mem -= 10; p.bolts = (p.bolts || 0) + 1; c.dmg(v.dmg * (p.tier >= 3 ? 1 + 0.1 * (p.bolts - 1) : 1), { crit: true, delay: 0.12 + k * 0.12 }); if (p.tier >= 2 && p.bolts % 3 === 0) after(c, 0.3, () => c.stun(0.8)); c.fx('sky-axe'); } } },
    [{ text: 'Hai món kề bên nhiễm sét: ra đòn thì nạp 2 điện.', on: { fired(c, v, h) { if (c.adjacent(h.p)) c.charge(2); } } },
      { text: 'Cứ ba nhát rìu: Choáng 0,8 giây.', on: DONE },
      { text: 'Mỗi nhát rìu mạnh hơn nhát trước 10%, cộng dồn không trần.', on: DONE }],
    { mass: 3.2, tier: 2, src: 'legend', tags: ['luoi', 'co'], look: 'rìu đá trời hai lưỡi khắc mây, vết nứt phát sáng, lưỡi vươn khỏi vành, bậc cuối thêm vầng sét', sig: 'sky-axe' }),

  // ═════════════ GIÓ
  R('dieu-giay', 'gio', 1, ['Diều Giấy Học Trò', 'Diều Đuôi Phướn', 'Diều Cánh Bướm', 'Diều Phượng Bay Đêm'], { ev: [1.5, 2, 2.5, 3.5], kn: [4, 6, 8, 12] },
    'Mỗi cung trống trên vòng: +{ev}% né đòn và +{kn}% lực đẩy (tính tối đa 4 cung).',
    { init(c, v) { const n = Math.min(4, holes(c)); c.stat('evade', n * v.ev / 100); c.stat('knock', n * v.kn / 100); }, evaded(c) { c.fx('kite-soar'); } },
    [{ text: 'Né được một đòn: +4 Nộ và đẩy nhẹ địch.', on: { evaded(c) { c.energy(4); c.push(0.5); } } },
      { text: 'Cung bên phải trống: né được thì giật dây hất địch lên (3 giây một lần).', on: { evaded(c) { if (!c.right() && gate(c, 'upT', 3)) c.lift(0.9); } } },
      { text: 'Địch chạm vào cung trống của bạn thì diều bổ xuống mổ 26.', on: { clash(c) { if (!c.me.sectors[c.me.sec]) { c.dmg(26); c.fx('kite-soar'); } } } }],
    { mass: 0.3, look: 'diều thoi giấy đỏ vàng nan tre, đuôi giấy nối đốt, bậc sau thêm đuôi, thành cánh bướm, thành phượng', sig: 'kite-soar' }),

  R('may-bay-giay', 'gio', 1, ['Máy Bay Giấy Ô Li', 'Phi Cơ Giấy Bìa', 'Biên Đội Giấy', 'Phi Đội Báo Tường'], { dmg: [3, 4.4, 6.6, 10] },
    'Mỗi khi một món 1 cung khác ra đòn: phóng một máy bay giấy, gây {dmg} sát thương.',
    { fired(c, v, h) { const p = c.part; if (h.p === p || !small(h.p)) return; const wing = p.tier >= 3 && c.me.parts.filter(small).length >= 4 ? 2 : 1; for (let i = 0; i < wing; i++) c.dmg((v.dmg + (p.grow || 0)) * (++p.mem % 5 === 0 && p.tier >= 2 ? 3 : 1), { delay: 0.3 + i * 0.12 }); if (gate(c, 'fxT', 0.3)) c.fx('plane-launch'); } },
    [{ text: 'Mỗi lần mua một món 1 cung: máy bay đau thêm 0,5 (tối đa 8).', run: { anyBought(r, it, v, x) { if (boughtSmall(r, x)) grow(it, 0.5, 8); } } },
      { text: 'Chiếc thứ năm nào cũng đâm mạnh gấp ba.', on: DONE },
      { text: 'Có từ bốn món 1 cung (tính cả đồ khảm): mỗi lượt phóng hai chiếc.', on: DONE }],
    { mass: 0.2, look: 'máy bay gấp bằng giấy vở kẻ ô, bậc sau giấy màu, ba chiếc xếp đội, năm chiếc vệt khói', sig: 'plane-launch' }),

  R('bong-bong', 'gio', 1, ['Bóng Bay Hội Chợ', 'Cặp Bóng Bay Nhũ', 'Chùm Bóng Bay Lên Trời', 'Khinh Khí Cầu Tí Hon'], { dmg: [9, 13, 20, 31], p: [0.7, 0.8, 0.95, 1.2], n: [1, 2, 3, 4] },
    'Bị đánh vào cung này: một quả bóng nổ, gây {dmg} sát thương và đẩy địch bật ra. Cứ 3 giây bơm lại một quả (chứa {n} quả). Mỗi lần bạn bán một món: bóng nổ đau thêm 1 (tối đa 15).',
    { init(c, v) { c.part.air = v.n; }, tick(c, v) { if (++c.part.mem % 3 === 0 && c.part.air < v.n) c.part.air++; }, struck(c, v) { popOne(c, v); } },
    [{ text: 'Bóng nổ còn hất địch lên.', on: { struck(c) { if (gate(c, 'upT', 1)) c.lift(0.75); } } },
      { text: 'Bóng nổ giật mình: hai món kề bên hồi chiêu nhanh 1,5 giây.', on: { struck(c) { c.hasteAdj(1.5); } } },
      { text: 'Khoá lần đầu tụt dưới 40%: bơm đầy cả chùm rồi nổ liên hoàn.', on: { click(c, v) { const p = c.part; if (p.all || c.me.lock > c.me.lockMax * 0.4) return; p.all = 1; p.air = v.n; for (let i = 0; i < v.n; i++) after(c, 0.1 + i * 0.13, () => popOne(c, v)); } } }],
    { mass: 0.2, run: { anySold(r, it) { grow(it, 1, 15); } }, look: 'bóng bay tròn bóng loáng buộc dây, một quả rồi hai, chùm năm quả, cuối cùng là khinh khí cầu có giỏ', sig: 'balloon-pop' }),

  R('may-say', 'gio', 1, ['Máy Sấy Tóc', 'Máy Sấy Tiệm Tóc', 'Máy Sấy Hai Nòng', 'Động Cơ Phản Lực Mini'], { dmg: [1.6, 2.4, 3.6, 5.6], p: [0.16, 0.19, 0.23, 0.3], b: [0.6, 0.9, 1.4, 2.2] },
    'Mỗi giây thổi một hơi: gây {dmg} sát thương và đẩy nhẹ. Kề một món Lửa thì thành gió nóng: gây thêm {b} Cháy.',
    { tick(c, v) { const p = c.part, n = p.tier >= 3 && c.time > 6 ? 3 : 1, k = p.tier >= 2 && (c.foe.stun > 0 || c.foe.z > 0.05) ? 3 : 1, hot = kin(c, (q) => q.def.el === 'lua'); for (let i = 0; i < n; i++) { c.dmg(v.dmg * k, { delay: i * 0.12 }); c.push(v.p * (k > 1 ? 2 : 1)); if (hot) c.burn(v.b); } if (++p.mem % 2) c.fx('hot-air'); } },
    [{ text: 'Kề một món Sét: mỗi giây nạp 1 điện.', on: { tick(c) { if (kin(c, (q) => q.def.el === 'set')) c.charge(1); } } },
      { text: 'Địch đang Choáng hoặc đang bay: hơi thổi đau gấp ba, đẩy gấp đôi.', on: DONE },
      { text: 'Sau 6 giây bật nấc cao nhất: mỗi giây thổi ba hơi.', on: DONE }],
    { mass: 0.8, tags: ['may'], look: 'máy sấy tóc hồng nòng loe, tay cầm công tắc, bậc sau chụp loe, hai nòng, thành động cơ phản lực', sig: 'hot-air' }),

  R('ga-gio', 'gio', 1, ['Gà Chỉ Gió', 'Gà Đồng Nóc Nhà', 'Gà Gáy Đổi Mùa', 'Kim Kê Gọi Bão'], { dmg: [6, 9, 14, 22], g: [1, 1.4, 2, 3] },
    'Đánh trúng: gây {dmg} sát thương, cộng phần đã lớn. Mỗi lần bạn đổi hàng ở sạp: lớn thêm {g} (mỗi ngày tối đa 4 lần).',
    { hit(c, v) { const n = v.dmg + (c.part.grow || 0); c.dmg(n); if (c.part.tier >= 3) for (let i = 1; i < 3; i++) c.dmg(n * 0.45, { delay: i * 0.1 }); c.fx('cock-crow'); } },
    [{ text: 'Gáy sáng: mỗi sáng +1 vàng.', run: { dayStart(r) { r.gain({ gold: 1 }); } } },
      { text: 'Một phần ba chỗ đã lớn cộng luôn cho mỗi đòn đánh trúng của món bên phải.', on: { init(c) { const q = c.right(); if (q && q !== c.part) q.bonus += (c.part.grow || 0) / 3; } } },
      { text: 'Đánh trúng thì quay tít, chém thêm hai nhát ở 45% sức.', on: DONE }],
    { mass: 0.8, tags: ['co', 'thu'], run: { dayStart(r, it) { it.n = 0; }, reroll(r, it, v) { if ((it.n || 0) < 4) { it.n = (it.n || 0) + 1; it.grow = Math.round(((it.grow || 0) + v.g) * 10) / 10; } } }, look: 'gà trống đồng đứng trên mũi tên chỉ hướng, bậc sau đuôi xoè hơn, vòng bốn hướng, thành gà vàng xoè cánh', sig: 'cock-crow' }),

  R('bu-me-rang', 'gio', 1, ['Bu Mê Răng Gỗ', 'Bu Mê Răng Bịt Đồng', 'Bu Mê Răng Ba Cánh', 'Bu Mê Răng Trăng Khuyết'], { dmg: [6, 9, 14, 21] },
    'Đánh trúng: gây {dmg} sát thương, 0,6 giây sau bay về chém thêm {dmg}. Cung bên phải trống thì lượt về đau gấp đôi.',
    { hit(c, v) { c.dmg(v.dmg); throwBack(c, v, 1); c.fx('boomerang'); } },
    [{ text: 'Lượt về móc địch kéo lại gần.', on: DONE },
      { text: 'Cung bên trái cũng trống: bay thêm một vòng nữa.', on: DONE },
      { text: 'Không chịu rơi: mỗi lượt về có 60% bay tiếp (tối đa 6 lượt).', on: DONE }],
    { mass: 0.6, tags: ['luoi'], src: 'drop', from: ['keo-mut', 'but-chi', 'yo-yo', 'may-xay', 'may-khoan'], look: 'cánh cong chữ V gỗ sơn sọc, bậc sau bịt kim loại, ba cánh, cuối thành vầng trăng sắc', sig: 'boomerang' }),

  R('quat-tran', 'gio', 2, ['Quạt Trần Lắc Lư', 'Quạt Trần Năm Cánh', 'Quạt Trần Đèn Chùm', 'Quạt Trần Cánh Đại Bàng'], { cd: [4, 3.7, 3.4, 3], dmg: [6, 9, 14, 21], p: [0.4, 0.45, 0.52, 0.62] },
    'Mỗi {cd} giây lên một số (tối đa số 3) rồi thổi: mỗi số gây {dmg} sát thương và đẩy mạnh thêm. Bị đánh vào cung này thì tăng lại từ đầu.',
    { cd(c, v) { const p = c.part, top = p.tier >= 2 ? 4 : 3; p.mem = Math.min(top, p.mem + 1); c.dmg(v.dmg * p.mem); c.push(v.p * p.mem); if (p.mem === top) { if (p.tier >= 1) c.hasteAdj(1); if (p.tier >= 3) { p.held = 1; c.lift(0.9); } } c.fx('fan-gear'); }, struck(c) { if (!c.part.held) c.part.mem = 0; } },
    [{ text: 'Đang ở số cao nhất: hai món kề bên hồi chiêu nhanh 1 giây mỗi lần quạt.', on: DONE },
      { text: 'Có thêm số 4.', on: DONE },
      { text: 'Đã lên số cao nhất thì không tụt nữa, quạt lần nào hất địch lên lần đó.', on: DONE }],
    { mass: 1.8, tags: ['may'], look: 'quạt trần ba cánh gỗ bản dài quanh bầu động cơ, bậc sau năm cánh, thêm đèn chùm, cánh lông đại bàng thép', sig: 'fan-gear' }),

  R('thuyen-buom', 'gio', 2, ['Thuyền Buồm Lá Chuối', 'Ghe Buồm Nâu', 'Thuyền Ba Buồm', 'Hạm Đội Căng Gió'], { cd: [5.4, 5.1, 4.8, 4.3], dmg: [18, 25, 37, 54] },
    'Mỗi {cd} giây căng buồm lao vào địch, cú va đó gây thêm {dmg} sát thương. Cung đối diện trống thì lao nhanh hơn và đau gấp rưỡi.',
    { cd(c) { c.part.mem = 1; c.dash(across(c) ? 1.0 : 1.4); c.fx('sail-ram'); }, clash(c, v) { const p = c.part; if (!p.mem) return; p.mem = 0; p.ram = c.time; c.dmg(v.dmg * (across(c) ? 1 : 1.5)); } },
    [{ text: 'Đâm trúng: +4% sức quay.', on: { clash(c) { if (c.part.ram === c.time) c.spin(4); } } },
      { text: 'Đâm trúng còn hất văng địch ra xa.', on: { clash(c) { if (c.part.ram === c.time) c.push(0.9); } } },
      { text: 'Đâm xong quay buồm lao thêm lần nữa.', on: { clash(c) { const p = c.part; if (p.ram !== c.time) return; if (p.second) { p.second = 0; return; } p.second = 1; after(c, 0.45, () => { p.mem = 1; c.dash(1.2); c.fx('sail-ram'); }); } } }],
    { mass: 1.5, look: 'thuyền gỗ mũi cong, buồm nâu xếp nan, bậc sau thêm cột buồm, cờ và mũi đồng nhọn', sig: 'sail-ram' }),

  R('cua-chop', 'gio', 2, ['Cửa Sổ Gió Lùa', 'Cửa Chớp Hai Cánh', 'Cửa Vòm Kính Màu', 'Cổng Gió Trời'], { dmg: [11, 16, 25, 39] },
    'Địch chạm vào cung trống của bạn: gió lùa qua cửa, gây {dmg} sát thương và đẩy nó ra. Chạm vào cung này thì chỉ gây một nửa.',
    { clash(c, v) { if (c.me.sectors[c.me.sec]) return; const p = c.part; p.mem++; p.gust = c.time; c.dmg(v.dmg); c.push(0.85); c.fx('draft'); }, hit(c, v) { c.dmg(v.dmg * 0.5); } },
    [{ text: 'Mỗi lần gió lùa: +3 Nộ.', on: { clash(c) { if (c.part.gust === c.time) c.energy(3); } } },
      { text: 'Cứ lần gió lùa thứ ba thì cửa sập cái rầm: thêm 45 sát thương, Choáng 0,5 giây.', on: { clash(c) { if (c.part.gust === c.time && c.part.mem % 3 === 0) { c.dmg(45); c.stun(0.5); c.fx('shutter-slam'); } } } },
      { text: 'Mỗi lần gió lùa kéo theo món to nhất ra đòn ở 45% sức.', on: { clash(c) { if (c.part.gust === c.time) call(c, c.biggest(), 0.45); } } }],
    { mass: 1.2, look: 'khung cửa sổ sơn xanh, cánh chớp mở, rèm trắng bay, bậc sau hai cánh, vòm kính màu, cổng xoáy gió', sig: 'draft' }),

  R('cao-cao', 'gio', 2, ['Cào Cào Lá Dừa', 'Cào Cào Càng To', 'Cào Cào Giáp Tre', 'Chúa Tể Châu Chấu'], { cd: [4.6, 4.3, 4, 3.5], n: [4, 5, 6, 7], dmg: [2.8, 3.6, 4.8, 6.4] },
    'Mỗi {cd} giây, và mỗi khi bị đánh vào cung này: cào cào nhảy ra đá {n} phát, mỗi phát {dmg}. Thắng trận: đá thêm được 1 phát (tối đa 8).',
    { cd(c, v) { kicks(c, v); }, struck(c, v) { if (gate(c, 'sT', 0.8)) kicks(c, v); } },
    [{ text: 'Mỗi lần nhảy ra còn gặm mất 12 Giáp của địch.', on: { cd(c) { c.foe.shield = Math.max(0, c.foe.shield - 12); }, struck(c) { if (c.part.sT === c.time) c.foe.shield = Math.max(0, c.foe.shield - 12); } } },
      { text: 'Kề món Đồ Ăn hoặc món Thú: đá thêm 3 phát.', on: DONE },
      { text: 'Đá đủ 25 phát thì địch bầm dập: mọi đòn của bạn mạnh hơn 35% tới hết trận.', on: { tick(c) { if (!c.part.mad && c.part.boots >= 25) { c.part.mad = 1; c.stat('atk', 0.35); c.fx('hopper-kick'); } } } }],
    { mass: 1.2, src: 'drop', from: ['sau-rieng', 'chao-ran', 'keo-cao-su', 'ga-choi'], tags: ['thu'], run: { won(r, it) { grow(it, 1, 8); } }, look: 'cào cào tết bằng lá dừa xanh, càng sau gập cao, râu dài, bậc sau càng to gai, giáp tre, thêm cánh và vương miện', sig: 'hopper-kick' }),

  R('gang-dam', 'gio', 2, ['Găng Đấm Lò Xo', 'Găng Đấm Hộp Quà', 'Găng Đấm Đôi', 'Nắm Đấm Vô Địch'], { dmg: [6, 9, 14, 21], p: [0.9, 1.0, 1.15, 1.4], w: [18, 27, 42, 65] },
    'Đánh trúng: găng bật ra đấm {dmg} và đẩy mạnh. Địch văng vào thành sân ngay sau đó thì chịu thêm {w}.',
    { init(c) { c.part.jab = 0; }, hit(c, v) { const p = c.part, hook = p.tier >= 3 && ++p.jab % 3 === 0; c.dmg(v.dmg * (hook ? 3 : 1)); c.push(v.p * (p.tier >= 1 && c.me.spin > 70 ? 1.35 : 1)); c.wallbang(v.w); if (hook) c.lift(1.1); c.fx('spring-punch'); } },
    [{ text: 'Sức quay còn trên 70%: đấm đẩy mạnh hơn 35%.', on: DONE },
      { text: 'Địch văng vào thành sân thì găng đấm bồi thêm một cú 30 (1 giây một lần).', on: { foeWall(c) { if (gate(c, 'wT', 1)) { c.dmg(30); c.fx('spring-punch'); } } } },
      { text: 'Cú đấm thứ ba luôn là cú móc: đau gấp ba, hất địch lên trời.', on: DONE }],
    { mass: 1.5, look: 'găng đấm bốc đỏ trên lò xo, bậc sau có hộp quà bật nắp, hai găng, găng vàng đai vô địch', sig: 'spring-punch' }),

  R('dan-co', 'gio', 2, ['Cò Trắng Bụi Lúa', 'Cặp Cò Ruộng Chín', 'Đàn Cò Chữ V', 'Hạc Đầu Đàn'], { cd: [5, 4.7, 4.3, 3.7], dmg: [6, 9, 13.5, 21] },
    'Mỗi {cd} giây: cứ mỗi món 1 cung bạn có (tính cả đồ khảm) thì một con cò bổ xuống mổ {dmg}.',
    { cd(c, v) { const p = c.part, n = Math.min(8, c.me.parts.filter(small).length), d = v.dmg + (p.grow || 0); if (!n) return; for (let i = 0; i < n; i++) c.dmg(d, { delay: 0.1 + i * 0.09 }); if (p.tier >= 2) after(c, 0.15 + n * 0.09, () => c.lift(1)); if (p.tier >= 3 && n >= 4) c.dmg(d * n * 0.6, { delay: 0.25 + n * 0.09 }); p.birds = n; c.fx('stork-dive'); } },
    [{ text: 'Mỗi lần mua một món 1 cung: cò mổ đau thêm 0,5 (tối đa 8).', run: { anyBought(r, it, v, x) { if (boughtSmall(r, x)) grow(it, 0.5, 8); } } },
      { text: 'Con cuối cùng tha địch lên không trung.', on: DONE },
      { text: 'Đàn từ 4 con: con đầu đàn mổ thêm một cú bằng 60% cả đàn cộng lại.', on: DONE }],
    { mass: 1.0, tags: ['thu'], look: 'cò trắng xoè cánh cổ dài mỏ vàng trên bụi lúa, bậc sau thêm con, xếp chữ V, hạc đầu đàn mào đỏ', sig: 'stork-dive' }),

  R('coi-xay-gio', 'gio', 3, ['Cối Xay Gió Giấy Bồi', 'Cối Xay Gió Làng', 'Cối Xay Gió Bốn Mùa', 'Tua Bin Bờ Biển'], { dmg: [9, 13, 20, 31], k: [7, 8, 10, 13], kn: [2, 2.5, 3, 4] },
    'Mỗi giây +{kn}% lực đẩy. Đánh trúng: gây {dmg} sát thương, mạnh hơn {k}% cho mỗi 10% lực đẩy đang có. Bị đánh vào cung này thì khựng, mất 5% lực đẩy.',
    { tick(c, v) { c.stat('knock', v.kn / 100); }, hit(c, v) { const p = c.part, n = v.dmg * (1 + Math.max(0, c.me.mods.knock) * 10 * v.k / 100); p.mem++; c.dmg(n); if (p.tier >= 2) c.push(0.55); if (p.tier >= 3 && c.me.mods.knock >= 0.8) c.dmg(n * 0.8, { delay: 0.14 }); c.fx('windmill'); }, struck(c) { c.me.mods.knock -= Math.min(0.05, Math.max(0, c.me.mods.knock)); } },
    [{ text: 'Cứ 3 lần đánh trúng: +6% sức quay.', on: { hit(c) { if (c.part.mem % 3 === 0) c.spin(6); } } },
      { text: 'Đánh trúng còn đẩy địch lùi.', on: DONE },
      { text: 'Lực đẩy cộng thêm từ 80% trở lên: đánh trúng thì cánh quạt chém thêm một nhát 80% sức.', on: DONE }],
    { mass: 3.0, tier: 1, tags: ['may'], look: 'tháp cối xay trắng mái đỏ, bốn cánh lưới to quay chậm, bậc sau tám cánh, cánh bốn màu, thành tua bin', sig: 'windmill' }),

  R('truc-thang', 'gio', 3, ['Trực Thăng Đồ Chơi', 'Trực Thăng Cứu Hộ', 'Trực Thăng Hai Tầng Cánh', 'Pháo Đài Bay'], { cd: [6.4, 6, 5.5, 4.8], dmg: [38, 57, 86, 133] },
    'Mỗi {cd} giây bay bổng lên rồi giáng xuống đầu địch: gây {dmg} sát thương. Đang bay thì không ai chạm được, nhưng các món khác cũng đứng chờ.',
    { cd(c, v) { if (c.foe.sky) return; const T = c.part.tier, k = T >= 2 ? 1 + 0.12 * c.count('may') : 1; c.fx('rotor'); c.skyDrop(() => { c.dmg(v.dmg * k); c.push(0.5); if (T >= 1) c.lift(1.1); }); } },
    [{ text: 'Đáp xuống làm địch nảy lên.', on: DONE },
      { text: 'Mỗi món Máy trên con quay: cú giáng mạnh hơn 12%.', on: DONE },
      { text: 'Lúc bay thả bốn thùng hàng, mỗi thùng 28.', on: { cd(c) { for (let i = 0; i < 4; i++) c.shot('mini', () => c.dmg(28), 0.15 + i * 0.15); } } }],
    { mass: 2.8, src: 'drop', from: ['ta-vang', 'chao-ran', 'keo-cao-su', 'xe-cuu-hoa', 'truc-thang'], tags: ['may'], look: 'trực thăng buồng kính tròn, cánh quạt dài vượt vành, càng đáp, đuôi, bậc sau thêm phao, tầng cánh và súng', sig: 'rotor' }),

  R('cung-thach-sanh', 'gio', 3, ['Cung Gỗ Đốn Củi', 'Cung Tre Bắn Chim', 'Cung Vàng Thạch Sanh', 'Cung Thần Bắn Đại Bàng'], { cd: [4, 3.7, 3.4, 2.8], dmg: [5, 7, 10, 15.5] },
    'Mỗi khi một món khác ra đòn: lắp thêm một mũi tên. Mỗi {cd} giây bắn sạch, tối thiểu 4 và tối đa 20 mũi, mỗi mũi {dmg}.',
    { fired(c, v, h) { if (h.p !== c.part) c.part.mem = Math.min(20, c.part.mem + 1); }, cd(c, v) { const p = c.part, n = Math.max(4, p.mem); p.mem = 0; p.volley = n; for (let i = 0; i < n; i++) c.dmg(v.dmg, { delay: 0.18 + i * 0.04, crit: i === 9 }); if (n >= 10 && p.tier >= 2) after(c, 0.3, () => c.push(1.2)); if (p.tier >= 3) after(c, 0.3, () => c.hasteAll(n * 0.12)); c.fx('arrow-volley'); } },
    [{ text: 'Mũi thứ mười trong mỗi loạt luôn chí mạng.', on: DONE },
      { text: 'Loạt từ 10 mũi trở lên hất địch lùi về vành.', on: DONE },
      { text: 'Mỗi mũi tên bắn ra làm mọi món khác hồi chiêu nhanh 0,12 giây.', on: DONE }],
    { mass: 2.6, tier: 2, src: 'legend', tags: ['co', 'luoi'], look: 'cung vàng khổng lồ uốn hai đầu hình lông vũ, mũi tên xếp quạt chĩa ra ngoài vành, bậc cuối hai tầng cung và cánh đại bàng', sig: 'arrow-volley' }),

  R('voi-rong', 'gio', 3, ['Lốc Xoáy Đầu Mùa', 'Vòi Rồng Cửa Biển', 'Rồng Cuốn Nước', 'Rồng Thiêng Nuốt Bão'], { cd: [5, 4.7, 4.3, 3.6], k: [30, 35, 45, 60], dmg: [20, 28, 40, 62] },
    'Mỗi {cd} giây nổi vòi rồng cuốn địch lên trời. Nó còn lơ lửng thì các món vòng của bạn thay nhau bay lên đánh, mỗi đòn {k}% sức.',
    { cd(c) { const p = c.part; p.fly = 1; if (c.foe.z > 0.05) juggle(c, 8); else c.lift(1.9); p.fly = 0; c.fx('twister'); }, foeLift(c) { if (c.part.fly) juggle(c, 8); } },
    [{ text: 'Món khác hất nó lên thì vòi rồng cũng cho đánh ké ba đòn.', on: { foeLift(c) { if (!c.part.fly) juggle(c, 3); } } },
      { text: 'Địch rơi xuống thì chịu thêm 40 sát thương và Choáng 0,5 giây.', on: { foeLand(c) { c.dmg(40); c.stun(0.5); } } },
      { text: 'Vừa chạm đất là bị cuốn lên lần nữa (mỗi lần nổi vòi rồng một lần).', on: { cd(c) { c.part.again = 1; }, foeLand(c) { const p = c.part; if (!p.again) return; p.again = 0; after(c, 0.12, () => { p.fly = 1; c.lift(1.5); p.fly = 0; c.fx('twister'); }); } } }],
    { mass: 1.6, tier: 2, src: 'legend', tags: ['thu'], look: 'cột lốc xoáy ngọc lam nhiều tầng, thân rồng quấn quanh, bậc cuối đầu rồng ngậm ngọc nhô lên', sig: 'twister' }),
];
/** Biến áp nổ. Xét ở nhịp giây và ở cú va, để món khác cùng xài điện vẫn thấy bình đầy một thoáng. */
function blow(c, v) {
  const t = c.me, p = c.part, T = p.tier, n = t.charge; c.charge(-n); p.mem++;
  c.dmg(v.k * n * (T >= 3 ? 1 + 0.2 * (p.mem - 1) : 1), { delay: 0.1 }); c.fx('overload');
  if (T < 3) c.hurtSelf(t.lockMax * 0.04); if (T >= 1) c.stun(0.8); if (T >= 2) t.charge = Math.floor(n / 3); if (T >= 3) c.refresh(9);
}

const sfx = {
  doorbell: ['count_tick', 0.8, 1.6], 'zap-net': ['el_thunder', 0.3, 1.8], 'eel-coil': ['el_thunder', 0.6, 1.3], firefly: ['f_swarm', 0.55, 1.6], 'meter-tick': ['ui_click', 0.7, 1.3],
  'ice-lick': ['st_freeze', 0.55, 1.3], 'ice-smash': ['f_glass', 0.66, 1.2], 'cold-snap': ['st_freeze', 0.55, 1.15], freezer: ['st_freeze', 0.77, 1], 'cold-wind': ['st_freeze', 0.77, 0.85],
  'wire-run': ['el_thunder', 0.25, 1.7], flipper: ['f_boing', 0.88, 1.4], 'horn-blast': ['ring_out', 0.6, 0.7], overload: ['el_thunder', 1, 0.8], 'wheel-turn': ['wobble', 0.5, 1.4], 'sky-axe': ['el_thunder', 1, 0.95],
  'kite-soar': ['f_paper', 0.55, 0.75], 'plane-launch': ['f_paper', 0.55, 1.35], 'balloon-pop': ['f_glass', 0.61, 1.7], 'hot-air': ['f_steam', 0.55, 0.75], 'cock-crow': ['beast_bird', 0.45, 1.5], boomerang: ['el_wind', 0.5, 1.75],
  'fan-gear': ['f_motor', 0.55, 1.5], 'sail-ram': ['rail_dash', 0.6, 0.8], draft: ['f_whip', 0.77, 1.15], 'shutter-slam': ['clash_heavy', 0.8, 0.8], 'hopper-kick': ['f_boing', 0.66, 1.15], 'spring-punch': ['f_boing', 0.66, 0.7],
  'stork-dive': ['beast_bird', 0.5, 0.95], windmill: ['el_wind', 0.8, 0.65], rotor: ['f_motor', 0.88, 1.25], 'arrow-volley': ['launch_rip', 0.7, 1.5], twister: ['el_wind', 1, 0.6],
};
export default { parts, sfx };
