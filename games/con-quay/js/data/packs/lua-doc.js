// Gói lua-doc: 12 dòng Lửa, 20 dòng Độc. Khuôn: docs/PACKS.md
// Độc: mỗi giây ăn một nửa số Độc, xuyên Giáp, không tự tan; đối thủ vá khoá thì bớt.
//   Ba lối Độc: ủ lâu (rượu rắn, lá ngón, đầm lầy, ốc sên), phát độc (bọ cạp, cây nắp ấm, thùng phuy), lây nhanh (ong, tổ ong, rết, trùng, ống tiêm).
//   Hai lối Lửa mới: nổ ga (dồn Nung rồi đốt một phát), phố nướng (lửa nướng Đồ Ăn cho lớn mãi).

import { PART } from '../part-ref.js';
const R = (id, name, el, size, v, text, on, extra) => ({ id, name, slot: 'ring', el, size, v, text, on, tags: [], ...extra, forms: { names: extra.names, perks: extra.perks } });
const K = (text, on, run) => ({ text, ...(on && { on }), ...(run && { run }) });
const flag = (k) => ({ init(c) { c.part[k] = 1; } });
/** Part ở cung đối diện (món 1 cung). */
const across = (c) => { const a = c.part.host || c.part; return a.slot === 'ring' ? c.me.sectors[(a.at + 3) % 6] : null; };
const near = (c, fn) => { let n = 0; for (const p of c.me.parts) if (c.adjacent(p) && fn(p)) n++; return n; };
/** Hiệu ứng không bắn dày quá mỗi s giây. */
const fxq = (c, name, s = 0.6) => { if (c.time - (c.part.fxT ?? -9) > s) { c.part.fxT = c.time; c.fx(name); } };
const gap = (c) => Math.hypot(c.me.x - c.foe.x, c.me.y - c.foe.y);
/** Món lắp kề bên lúc ngoài trận, kể cả món khảm bên trong. */
const side = (r, it, x) => {
  if (x.loc?.zone !== 'ring' || !PART[it.id]) return [];
  const n = PART[it.id].size, l = r.s.ring.filter((y) => y !== it && ((it.at + n) % 6 === y.at || (y.at + PART[y.id].size) % 6 === it.at));
  return [...l, ...(it.in || [])];
};
const isTag = (it, t) => !!PART[it.id]?.tags.includes(t), isEl = (it, e) => PART[it.id]?.el === e;
const grow = (it, n) => { it.grow = Math.round(((it.grow || 0) + n) * 10) / 10; };

const LUA = [
  // ───────────── NỔ GA: dồn Nung rồi đốt một phát
  R('bat-lua-ga', 'Bật Lửa Ga', 'lua', 1, { dmg: [6, 9, 13, 20], need: [7, 10, 15, 24], k: [3.3, 3.6, 4, 4.6] },
    'Đánh trúng: gây {dmg} sát thương. Địch đang có từ {need} Cháy trở lên thì châm nổ sạch: {k} sát thương cho mỗi điểm Cháy.',
    {
      hit(c, v) {
        c.dmg(v.dmg); const f = c.foe, n = f.burn, p = c.part;
        if (n < v.need) { c.fx('lighter'); return; }
        f.burn = p.half ? n / 2 : 0; c.dmg(n * v.k); c.fx('gas-flash');
        if (p.ember) c.burn(n * 0.25); if (p.chain) c.hasteAll(2, 'no');
      },
    },
    { mass: 0.7, tags: ['no', 'may'], names: ['Bật Lửa Quẹt', 'Bật Lửa Ga', 'Bật Lửa Khò', 'Bật Lửa Rồng Phun'],
      perks: [null, K('Nổ xong để lại tàn lửa: để lại một phần tư số vừa đốt.', flag('ember')), K('Mỗi lần châm nổ: các món Nổ khác hồi chiêu nhanh 2 giây.', flag('chain')), K('Châm nổ chỉ tốn một nửa số Cháy, sát thương vẫn tính đủ.', flag('half'))],
      look: 'bật lửa nằm ngang phun lửa ra ngoài: một ống, hai ống, đầu khò, rồi đầu rồng', sig: 'gas-flash' }),
  R('binh-ga', 'Bình Ga Mini', 'lua', 2, { n: [12, 18, 26, 40], dmg: [44, 66, 98, 152], self: [6, 9, 13, 20] },
    'Bạn gây Cháy bao nhiêu, bình căng bấy nhiêu. Căng tới {n} thì nổ: gây {dmg} sát thương, đẩy văng, bạn mất {self} khoá.',
    {
      youBurn(c, v, h) {
        const p = c.part; p.mem += h.n; if (p.mem < v.n) return;
        p.mem = 0; c.dmg(v.dmg); c.push(1.2); if (p.twin) { c.dmg(v.dmg * 0.6, { delay: 0.25 }); c.lift(1); } else c.hurtSelf(v.self);
        if (p.valve) c.hasteAdj(9); c.fx('gas-boom');
      },
    },
    { mass: 2.2, tags: ['no'], names: ['Bình Ga Mini', 'Bình Ga Bếp Nhà', 'Bình Ga Quán Nhậu', 'Bồn Ga Trạm Chiết'],
      perks: [null, K('Vào trận đã căng sẵn nửa bình.', { launch(c, v) { c.part.mem = v.n / 2; } }), K('Bình nổ thì hai món kề bên hồi chiêu xong ngay.', flag('valve')), K('Bình đôi: nổ thêm quả thứ hai hất địch bay lên, và bạn không còn mất khoá.', flag('twin'))],
      look: 'bình ga có van và đồng hồ áp suất; một bình nhỏ, bình to, hai bình, rồi bồn dài kèm bình', sig: 'gas-boom' }),

  // ───────────── PHỐ NƯỚNG: lửa nướng Đồ Ăn
  R('bep-than-hoa', 'Bếp Than Hoa', 'lua', 2, { dmg: [12, 18, 27, 42], burn: [4, 6, 9, 14], g: [2, 3, 4, 6] },
    'Đánh trúng: gây {dmg} sát thương và {burn} Cháy. Đầu mỗi ngày: món Đồ Ăn kề bên hoặc khảm trong bếp lớn thêm {g}.',
    { hit(c, v) { c.dmg(v.dmg + (c.part.grow || 0)); c.burn(v.burn); c.fx('grill'); } },
    { mass: 2.1, tags: ['an'], run: { dayStart(r, it, v, x) { for (const y of side(r, it, x)) if (isTag(y, 'an')) grow(y, v.g); } }, names: ['Bếp Than Hoa', 'Bếp Nướng Vỉa Hè', 'Lò Nướng Nguyên Con', 'Đại Tiệc Lửa Trại'],
      perks: [null, K('Món Đồ Ăn kề bên ra đòn: gây 4 Cháy.', { fired(c, v, h) { if (c.adjacent(h.p) && c.is(h.p, 'an')) { c.burn(4); fxq(c, 'grill', 1.5); } } }), K('Mỗi trận thắng: món Đồ Ăn kề bên lớn thêm 2.', null, { won(r, it, v, x) { for (const y of side(r, it, x)) if (isTag(y, 'an')) grow(y, 2); } }), K('Chín tới: món Đồ Ăn khác ra đòn thì gây thêm sát thương bằng số Cháy trên địch (tối đa 40).', { fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'an') && c.foe.burn > 1) c.dmg(Math.min(40, c.foe.burn)); } })],
      look: 'khay than hồng dưới vỉ sắt; thêm xiên thịt, thêm con gà quay, thêm nóc lửa trại', sig: 'grill' }),
  R('xien-nuong', 'Xiên Nướng', 'lua', 1, { dmg: [6, 9, 14, 22], g: [1, 2, 3, 4] },
    'Đánh trúng: đâm {dmg} cộng phần đã lớn. Thắng trận: lớn thêm {g}, kề món Lửa thì gấp đôi.',
    {
      hit(c, v) {
        const p = c.part, g = p.grow || 0, n = v.dmg + g; c.dmg(n); if (p.juice && c.foe.burn > 0) c.dmg(n * 0.5, { delay: 0.1 });
        if (p.multi) for (let i = 1; i <= Math.min(3, Math.floor(g / 10)); i++) c.dmg(n * 0.5, { delay: 0.1 + i * 0.09 });
        c.fx('skewer');
      },
    },
    { mass: 0.8, tags: ['an', 'luoi'], run: { won(r, it, v, x) { if (x.loc?.zone !== 'bench') grow(it, v.g * (side(r, it, x).some((y) => isEl(y, 'lua')) ? 2 : 1)); } }, names: ['Xiên Bẩn Cổng Trường', 'Xiên Nướng Sa Tế', 'Xiên Bò Lá Lốt', 'Xiên Thần Tài'],
      perks: [null, K('Địch đang cháy: đâm thêm một nhát nửa lực.', flag('juice')), K('Đầu mỗi ngày: lớn thêm 2, nằm trong rương cũng được.', null, { dayStart(r, it) { grow(it, 2); } }), K('Cứ mỗi 10 điểm đã lớn thì bay ra thêm một xiên nửa lực (tối đa 3).', flag('multi'))],
      look: 'xiên que thò nhọn ra ngoài, thịt và ớt chuông xen kẽ; một, hai, ba xiên, rồi bốn xiên xoè quạt trên lá', sig: 'skewer' }),
  R('ot-hiem', 'Ớt Hiểm', 'lua', 1, { burn: [4, 6, 9, 14], h: [0.8, 1, 1.2, 1.6], cd: [4, 3.8, 3.5, 3.1] },
    'Mỗi {cd} giây: gây {burn} Cháy, và món bên phải cay quá hồi chiêu nhanh {h} giây.',
    { cd(c, v) { const q = c.right(); c.burn(v.burn * (c.part.spicy && q && c.is(q, 'an') ? 1.5 : 1)); if (q?.cd && q !== c.part) q.cdT += v.h; c.fx('chili'); } },
    { mass: 0.5, tags: ['an'], names: ['Ớt Hiểm', 'Ớt Chỉ Thiên', 'Ớt Ma', 'Ớt Rồng Thở Lửa'],
      perks: [null, K('Bên phải là món Đồ Ăn thì gây Cháy mạnh gấp rưỡi.', flag('spicy')), K('Bán đi: mọi món Đồ Ăn đang lắp lớn thêm 2.', null, { sold(r) { for (const y of r.s.ring) if (isTag(y, 'an')) grow(y, 2); } }), K('Cay xé lưỡi: địch từ 30 Cháy trở lên thì chậm hẳn 25%.', { tick(c) { if (c.foe.burn >= 30) c.slow(0.25, 1.1); } })],
      look: 'chùm ớt đỏ cong nhọn chĩa ra; một, ba, năm trái, trái cuối bốc lửa có mặt rồng', sig: 'chili' }),
  R('noi-ap-suat', 'Nồi Áp Suất', 'lua', 2, { k: [7, 10.5, 16, 25] },
    'Mỗi giây dồn thêm hơi. Đánh trúng thì xả sạch: {k} sát thương cho mỗi giây đã dồn (tối đa 8 giây).',
    {
      tick(c) { const p = c.part; p.mem += p.fast ? 1.5 : 1; if (!p.open2) p.mem = Math.min(8, p.mem); if (!p.sang && p.mem >= 8) { p.sang = 1; c.fx('kettle'); } },
      hit(c, v) { const p = c.part, s = p.mem; if (s < 1) return; p.mem = 0; p.sang = 0; c.dmg(v.k * (s + Math.max(0, s - 8))); if (p.pop && s >= 8) c.lift(1.1); c.fx('pressure'); },
    },
    { mass: 2.4, tags: ['an', 'may'], names: ['Nồi Áp Suất', 'Nồi Hầm Xương', 'Nồi Hơi Đầu Máy', 'Lò Hơi Nhà Máy'],
      perks: [null, K('Kề món Lửa: dồn hơi nhanh gấp rưỡi.', { init(c) { if (near(c, (p) => p.def.el === 'lua')) c.part.fast = 1; } }), K('Dồn đủ 8 giây mới xả: hất địch bay lên.', flag('pop')), K('Bỏ van an toàn: dồn bao lâu cũng được, mỗi giây sau giây thứ 8 tính gấp đôi.', flag('open2'))],
      look: 'nồi inox nắp khoá, van xoay xì hơi; lên bậc thêm đồng hồ, ống khói, rồi thành nồi hơi ba ống', sig: 'pressure' }),

  // ───────────── MÓN LỬA LẺ
  R('dau-may', 'Đầu Máy Hơi Nước', 'lua', 3, { dmg: [25, 37, 56, 87], up: [10, 13, 17, 24] },
    'Đánh trúng: gây {dmg} sát thương. Lướt vành sân là xúc thêm than: mọi hồi chiêu nhanh 1 giây, cung này mạnh thêm {up}% (tối đa 5 xẻng). Bốn giây đầu máy nguội, chỉ gây một nửa.',
    {
      rail(c) { const p = c.part; c.hasteAll(1); if (p.mem < 5) p.mem++; if (p.rush) c.dash(1.15); c.fx('coal'); },
      hit(c, v) {
        const p = c.part, cold = c.time < 4 && !p.mem; c.dmg(v.dmg * (cold ? 0.5 : 1) * (1 + p.mem * v.up / 100)); if (p.sear && !cold) c.burn(6); c.fx('train');
        if (p.cars && p.mem >= 5) for (const q of c.me.parts) if (q !== p && q.slot === 'ring' && c.adjacent(q)) c.trigger(q, 0.6);
      },
    },
    { mass: 4.8, tier: 1, tags: ['may'], names: ['Xe Goòng Chở Than', 'Đầu Máy Hơi Nước', 'Tàu Chợ Bắc Nam', 'Tàu Rồng Thép'],
      perks: [null, K('Máy nóng rồi thì đánh trúng kèm 6 Cháy.', flag('sear')), K('Xúc than xong là lao thẳng vào địch.', flag('rush')), K('Đủ 5 xẻng than: mỗi cú trúng kéo theo hai món kề bên cùng ra đòn, mạnh 60%.', flag('cars'))],
      look: 'đầu tàu uốn theo cung: nồi hơi, ống khói, bánh sắt, mũi gạt đường; lên bậc thêm toa và đầu rồng', sig: 'train' }),
  R('duoi-cao', 'Đuôi Cáo Lửa', 'lua', 1, { dmg: [5, 8, 12, 19], burn: [3, 4, 6, 10] },
    'Món ở cung đối diện ra đòn: đuôi quất theo, gây {dmg} sát thương và {burn} Cháy.',
    {
      fired(c, v, h) {
        const p = c.part, me = p.host || p, q = h.p.host || h.p, o = across(c); if (q === me || q.slot !== 'ring') return;
        const hit = o === q; if (!hit && !p.nine) return;
        const k = hit ? (p.big && o.size > 1 ? 1.5 : 1) : 0.6; c.dmg(v.dmg * k); if (p.warm && c.foe.burn > 0) c.spin(1); c.burn(v.burn * k); fxq(c, 'fox-tail', 0.5);
      },
    },
    { mass: 0.5, src: 'drop', from: ['noi-com', 'hac-thiet', 'am-sieu-toc', 'banh-sinh-nhat', 'den-keo-quan', 'cau-rong'], tags: ['thu'], names: ['Đuôi Cáo Lửa', 'Đuôi Cáo Ba Chùm', 'Đuôi Hồ Ly Sáu Chùm', 'Đuôi Hoả Hồ Chín Chùm'],
      perks: [null, K('Đối diện là món từ 2 cung trở lên: quất mạnh gấp rưỡi.', flag('big')), K('Quất trúng lúc địch đang cháy: hồi 1% sức quay.', flag('warm')), K('Chín đuôi: món vòng nào ra đòn cũng quất theo, không cần đối diện, mạnh 60%.', flag('nine'))],
      look: 'đuôi cáo xù cam chóp trắng cháy sáng; một, ba, sáu, chín đuôi xoè quạt', sig: 'fox-tail' }),
  R('nui-lua', 'Miệng Núi Lửa', 'lua', 3, { dmg: [38, 57, 86, 133], burn: [10, 15, 23, 35], cd: [6, 5.7, 5.3, 4.8] },
    'Mỗi {cd} giây phun trào: gây {dmg} sát thương và {burn} Cháy. Mỗi cung bỏ trống trên con quay: phun mạnh thêm 15% (tối đa 3 cung).',
    { cd(c, v) { const e = Math.min(3, c.me.sectors.filter((s) => !s).length), k = 1 + e * 0.15; c.dmg(v.dmg * k); c.burn(v.burn * k); if (c.part.quake) c.push(1.3); c.fx('eruption'); } },
    { mass: 4.6, tier: 1, src: 'drop', from: ['da-tang', 'noi-com', 'ta-vang', 'lon-nuoc-ngot', 'bap-rang', 'dau-lan', 'ngua-sat'], tags: ['no'], names: ['Núi Lửa Ngủ', 'Núi Lửa Trở Mình', 'Núi Lửa Phun Trào', 'Núi Lửa Tận Thế'],
      perks: [null, K('Phun xong đất rung: đẩy bật địch ra xa.', flag('quake')), K('Bị đánh vào cung này: phun sớm hơn 1 giây.', { struck(c) { c.part.cdT += 1; } }), K('Lần đầu khoá xuống dưới 40%: vỡ miệng núi, phun liền ba đợt nửa lực.', { click(c) { const p = c.part; if (p.boom || c.me.lock > c.me.lockMax * 0.4) return; p.boom = 1; for (let i = 0; i < 3; i++) c.m.later(0.1 + i * 0.35, () => { if (!c.m.over) c.trigger(p, 0.5); }); } })],
      look: 'dãy núi đá đen nứt dung nham; một miệng, hai miệng, ba miệng tràn dung nham, rồi núi vỡ có cột lửa', sig: 'eruption' }),
  R('mat-troi', 'Mặt Trời Con', 'lua', 3, { burn: [2, 3, 5, 7.5], self: [1, 1, 1, 0.8] },
    'Cháy trên địch không bao giờ tắt. Mỗi giây gây thêm {burn} Cháy. Đổi lại chính bạn cũng cháy {self}% khoá tối đa mỗi giây.',
    {
      youBurn(c) { c.part.keep = c.foe.burn; },
      foeBurnTick(c) { const p = c.part; if (p.keep > c.foe.burn) c.foe.burn = p.keep; },
      tick(c, v) { c.burn(v.burn); c.part.keep = c.foe.burn; c.hurtSelf(c.me.lockMax * v.self / 100); if (Math.round(c.time) % 3 === 0) c.fx('sunflare'); },
    },
    { mass: 3, tier: 2, src: 'legend', names: ['Mặt Trời Nguội', 'Mặt Trời Non', 'Mặt Trời Con', 'Mặt Trời Không Lặn'],
      perks: [null, K('Đánh trúng: gây sát thương bằng số Cháy trên địch (tối đa 60).', { hit(c) { c.dmg(Math.min(60, c.foe.burn)); } }), K('Món Lửa khác ra đòn: gây thêm 3 Cháy.', { fired(c, v, h) { if (h.p !== c.part && h.p.def?.el === 'lua') { c.burn(3); c.part.keep = c.foe.burn; } } }), K('Cứ 4 giây mặt trời loé một lần: toàn bộ số Cháy nổ thành sát thương mà Cháy vẫn còn nguyên.', { tick(c) { if (Math.round(c.time) % 4 === 0 && c.foe.burn > 1) { c.dmg(c.foe.burn); c.fx('sunburst'); } } })],
      look: 'quả cầu lửa trong vòng nhật hoa vàng, tia nắng dài ngắn; tia dày dần, thêm vành, thêm hai mặt trời con', sig: 'sunflare' }),
  R('nhang-vong', 'Nhang Vòng', 'lua', 1, { burn: [2, 3, 4.5, 7], g: [2, 3, 5, 8] },
    'Cứ 2 giây lại gây {burn} Cháy. Đầu mỗi ngày nhang cháy thêm một vòng: giá bán tăng {g} vàng.',
    { tick(c, v) { if (++c.part.mem % 2) return; c.burn(v.burn * (c.part.old ? 1.5 : 1)); if (c.part.mem % 4 === 0) c.fx('incense'); } },
    { mass: 0.5, tags: ['co'], run: { dayStart(r, it, v) { it.val = (it.val || 0) + v.g; } }, names: ['Nhang Vòng', 'Nhang Trầm Hương', 'Nhang Đại Đình Làng', 'Nhang Rồng Cuộn Mây'],
      perks: [null, K('Kề món Cổ Vật khác: gây Cháy mạnh gấp rưỡi.', { init(c) { if (near(c, (p) => c.is(p, 'co'))) c.part.old = 1; } }), K('Bán đi: nhận thêm 2 kinh nghiệm.', null, { sold(r) { r.gain({ xp: 2 }); } }), K('Cứ 3 ngày cháy trọn một cuộn: một món đang lắp được lên bậc.', null, { dayStart(r, it) { it.n = (it.n || 0) + 1; if (it.n % 3 === 0) r.upgradeRandom(1); } })],
      look: 'nhang xoắn ốc hình nón đầu đỏ rực; thêm vòng, thêm tầng, tầng trên cùng thành rồng', sig: 'incense' }),
  R('dau-lan', 'Đầu Lân Phun Lửa', 'lua', 2, { dmg: [9, 14, 21, 33], burn: [9, 14, 21, 33], h: [1, 1.1, 1.3, 1.6], cd: [5, 4.7, 4.3, 3.8] },
    'Mỗi {cd} giây phun một hơi lửa: gây {dmg} sát thương, {burn} Cháy. Món bên trái ra đòn thì nạp hơi nhanh {h} giây.',
    {
      cd(c, v) { const p = c.part, k = p.duet && c.left() && c.is(c.left(), 'nhac') ? 1.5 : 1; c.dmg(v.dmg * k); c.burn(v.burn * k); if (p.cheer) c.energy(4); p.hot = c.time + 2; c.fx('dragon-breath'); },
      fired(c, v, h) { if (h.p === c.left() && h.p !== c.part) c.part.cdT += v.h; },
    },
    { mass: 1.7, tags: ['thu', 'nhac'], names: ['Đầu Lân Giấy Bồi', 'Đầu Lân Phun Lửa', 'Đầu Rồng Đình Làng', 'Long Vương Khạc Lửa'],
      perks: [null, K('Phun lửa xong: +4 Nộ.', flag('cheer')), K('Bên trái là món Nhạc: phun mạnh gấp rưỡi.', flag('duet')), K('Phun xong còn đang hăng: trong 2 giây, cú va nào cũng khạc thêm 8 Cháy.', { clash(c) { if (c.time < (c.part.hot || 0)) { c.burn(8); fxq(c, 'dragon-breath', 0.8); } } })],
      look: 'đầu lân đỏ vàng mắt lồi há miệng; thêm sừng, thêm râu, thêm bờm và thân rồng', sig: 'dragon-breath' }),
];

const DOC = [
  // ───────────── Ủ LÂU: Độc ngấm dần, càng kéo dài càng thắng
  R('ran-luc', 'Rắn Lục', 'doc', 1, { dmg: [4, 6, 9, 14], p: [4.5, 6.5, 10, 15] },
    'Đánh trúng: cắn {dmg} và gây {p} Độc.',
    { hit(c, v) { const p = c.part; c.dmg(v.dmg); c.poison(v.p * (p.first && !p.bit ? 2 : 1)); p.bit = 1; if (p.king && c.foe.poison >= 40) c.stun(0.4); c.fx('viper'); } },
    { mass: 0.7, tags: ['thu', 'luoi'], names: ['Rắn Lục Con', 'Rắn Lục Đuôi Đỏ', 'Rắn Hổ Mang', 'Rắn Hổ Mây Chúa'],
      perks: [null, K('Cú cắn đầu tiên trong trận: Độc gấp đôi.', flag('first')), K('Món Độc kề bên ra đòn: rắn mổ theo, gây 3 Độc.', { fired(c, v, h) { if (h.p.def?.el === 'doc' && c.adjacent(h.p)) { c.poison(3); fxq(c, 'viper', 1); } } }), K('Địch từ 40 Độc trở lên: mỗi cú cắn làm Choáng 0,4 giây.', flag('king'))],
      look: 'rắn cuộn ngóc đầu nhe nanh ra ngoài; thêm khúc cuộn, bạnh mang, rồi vương miện và mang rộng', sig: 'viper' }),
  R('oc-sen', 'Ốc Sên Độc', 'doc', 1, { p: [3.5, 5, 7.5, 12], h: [0.6, 0.7, 0.8, 1], cd: [4, 3.8, 3.5, 3.1] },
    'Mỗi {cd} giây trây nhớt: gây {p} Độc. Mỗi lần bạn nhận Giáp: trây sớm hơn {h} giây.',
    {
      cd(c, v) { const p = c.part; c.poison(v.p); p.n = (p.n || 0) + 1; if (p.rain && p.n % 4 === 0) { c.foe.poison *= 1.5; c.fx('slime-wave'); } else c.fx('slime'); if (p.skin) c.shield(Math.min(30, c.foe.poison / 4)); },
      gotShield(c, v) { c.part.cdT += v.h; },
    },
    { mass: 1.2, tags: ['thu'], names: ['Ốc Sên Vườn', 'Ốc Sên Nhớt Xanh', 'Ốc Sên Vỏ Gai', 'Ốc Sên Cõng Núi'],
      perks: [null, K('Đầu mỗi ngày bò đi nhặt về 1 vàng.', null, { dayStart(r) { r.gain({ gold: 1 }); } }), K('Trây nhớt xong nhận Giáp bằng một phần tư số Độc trên địch (tối đa 30).', flag('skin')), K('Nhớt phủ kín: cứ lần trây thứ tư, Độc trên địch tăng thêm một nửa.', flag('rain'))],
      look: 'ốc sên vỏ xoắn, hai râu mắt, vệt nhớt xanh; vỏ to dần, mọc gai, rồi cõng cả ngọn núi có cây', sig: 'slime' }),
  R('la-ngon', 'Lá Ngón', 'doc', 1, { p: [3, 5, 7, 11], k: [3, 4, 5, 7] },
    'Vào trận gieo sẵn gây {p} Độc. Mỗi giây, Độc trên địch tự sinh sôi thêm {k}%.',
    { launch(c, v) { c.poison(v.p); }, tick(c, v) { const f = c.foe, p = c.part; if (f.poison > 0) f.poison *= 1 + v.k * (p.half && f.lock < f.lockMax / 2 ? 2 : 1) / 100; if (++p.mem % 4 === 0) c.fx('leaf-grow'); } },
    { mass: 0.4, names: ['Lá Ngón', 'Cành Lá Ngón', 'Bụi Lá Ngón Trổ Hoa', 'Vườn Lá Ngón Vàng'],
      perks: [null, K('Bên phải là món Độc: món đó ra đòn thì mọc thêm 2 Độc.', { fired(c, v, h) { if (h.p === c.right() && h.p !== c.part && h.p.def?.el === 'doc') c.poison(2); } }), K('Khoá địch còn dưới một nửa: sinh sôi nhanh gấp đôi.', flag('half')), K('Nở rộ: đúng giây thứ 10 và giây thứ 18, Độc trên địch nhân đôi.', { tick(c) { const t = Math.round(c.time); if (t === 10 || t === 18) { c.foe.poison *= 2; c.fx('bloom'); } } })],
      look: 'lá xanh nhọn mọc từ chậu; một nhành ba lá, thêm lá, thêm hoa vàng, rồi vòm hoa', sig: 'leaf-grow' }),
  R('binh-ruou-ran', 'Bình Rượu Rắn', 'doc', 2, { p: [1.6, 2.4, 3.6, 5.5], g: [0.2, 0.3, 0.4, 0.6] },
    'Mỗi giây rỉ {p} Độc, từ giây thứ 6 thì gấp đôi. Mỗi trận thắng: rượu ngấm thêm {g} Độc mỗi giây, vĩnh viễn.',
    { tick(c, v) { const p = c.part, t = c.time; c.poison((v.p + (p.grow || 0)) * (p.century && t > 12 ? 4 : t > (p.early || 5.5) ? 2 : 1)); if (Math.round(t) === 6 || (p.century && Math.round(t) === 13)) c.fx('snake-wine'); }, grow(v) { return v.g; } },
    { mass: 2.2, tags: ['co'], names: ['Bình Rượu Rắn', 'Bình Rượu Ngũ Xà', 'Chum Rượu Hạ Thổ', 'Chum Rượu Trăm Năm'],
      perks: [null, K('Để đâu cũng ngấm, kể cả trong rương: mỗi ngày thêm 0,3 Độc mỗi giây.', null, { dayStart(r, it) { grow(it, 0.3); } }), K('Kề món Cổ Vật khác: gấp đôi ngay từ giây thứ 3.', { init(c) { if (near(c, (p) => c.is(p, 'co'))) c.part.early = 2.5; } }), K('Rượu trăm năm: qua giây thứ 12, Độc rỉ ra gấp bốn.', flag('century'))],
      look: 'bình thuỷ tinh rượu vàng có rắn cuộn trong; thêm bình, thêm chum sành, thêm vải đỏ và rồng', sig: 'snake-wine' }),
  R('am-sac', 'Ấm Sắc Thuốc', 'doc', 1, { heal: [6, 9, 14, 22], p: [3, 4, 6, 9], g: [0.5, 0.7, 1, 1.5], cd: [5, 4.7, 4.3, 3.8] },
    'Mỗi {cd} giây: hồi {heal} khoá và gây {p} Độc. Bán một món Độc khác: ấm đậm thêm {g} Độc, vĩnh viễn.',
    { cd(c, v) { const p = c.part; c.repair(v.heal + (p.dan ? Math.min(60, c.foe.poison) : 0)); if (p.clean) c.me.poison = Math.max(0, c.me.poison - 4); c.poison(v.p + (p.grow || 0)); c.fx('brew'); } },
    { mass: 1.1, tags: ['co'], run: { anySold(r, it, v, x) { if (x.it && x.it !== it && isEl(x.it, 'doc')) grow(it, v.g); } }, names: ['Ấm Đất Sắc Thuốc', 'Ấm Thuốc Gia Truyền', 'Siêu Thuốc Bắc', 'Lò Luyện Đan'],
      perks: [null, K('Uống xong giải độc: bớt thêm 4 Độc trên người mình.', flag('clean')), K('Bán món Độc từ bậc Bạc trở lên: thêm 2 vàng.', null, { anySold(r, it, v, x) { if (x.it && x.it !== it && x.it.tier > 0 && isEl(x.it, 'doc')) r.gain({ gold: 2 }); } }), K('Lấy độc trị độc: địch dính bao nhiêu Độc thì mỗi lần hồi thêm bấy nhiêu khoá (tối đa 60).', flag('dan'))],
      look: 'ấm đất vòi cong bốc hơi xanh; thêm bếp, thêm thang thuốc, rồi lò luyện đan ba chân', sig: 'brew' }),
  R('dam-lay', 'Đầm Lầy', 'doc', 3, { p: [4.5, 7, 10.5, 17] },
    'Mỗi giây: địch ở gần thì dính {p} Độc và chậm 15%, ở xa chỉ dính một nửa. Món này không tự đánh ai cả.',
    { tick(c, v) { const n = gap(c) < 0.6, p = c.part; c.poison(n ? v.p : v.p / 2); if (n) { c.slow(0.15, 1.1); if (p.sink) c.stat('atk', 0.03); } p.t = (p.t || 0) + 1; if (p.suck && p.t % 3 === 0) c.pull(1); if (p.t % 3 === 1) c.fx('swamp'); } },
    { mass: 3.2, tier: 1, names: ['Vũng Lầy', 'Đầm Lầy', 'Đầm Lầy Ma', 'Rừng U Minh'],
      perks: [null, K('Bị đánh vào cung này: bùn nuốt đòn, nhận 12 Giáp.', { struck(c) { c.shield(12); } }), K('Cứ 3 giây lại kéo địch lại gần một nhịp.', flag('suck')), K('Lún tới cổ: mỗi giây địch ở gần, mọi đòn của bạn mạnh thêm 3% tới hết trận.', flag('sink'))],
      look: 'vũng nước xanh rì giữa bờ bùn, lau sậy; thêm rễ đước, thêm đôi mắt cá sấu, thêm rừng cây và đom đóm', sig: 'swamp' }),

  // ───────────── PHÁT ĐỘC: gom Độc rồi cho nổ
  R('bo-cap', 'Bọ Cạp', 'doc', 1, { dmg: [7, 10, 15, 24], need: [10, 15, 22, 34], k: [3.2, 3.6, 4.2, 5.2] },
    'Đánh trúng: gây {dmg} sát thương. Địch có từ {need} Độc trở lên thì chích phát độc: rút một nửa số Độc, mỗi điểm nổ {k} sát thương.',
    {
      hit(c, v) {
        c.dmg(v.dmg); const f = c.foe, p = c.part; if (f.poison < v.need) { c.fx('scorpion'); return; }
        const n = f.poison / 2; f.poison -= p.twin ? n / 2 : n; c.dmg(n * v.k * (p.ambush && f.slow + f.stun > 0 ? 1.4 : 1)); c.fx('venom-pop');
        if (p.rush) for (const q of c.me.parts) if (q.cd && q !== p && q.def.el === 'doc') q.cdT += 1;
      },
    },
    { mass: 0.9, tags: ['thu', 'luoi'], names: ['Bọ Cạp Đất', 'Bọ Cạp Rừng', 'Bọ Cạp Vàng', 'Bọ Cạp Chúa Hai Đuôi'],
      perks: [null, K('Địch đang chậm hoặc Choáng: phát độc mạnh hơn 40%.', flag('ambush')), K('Phát độc xong: các món Độc khác hồi chiêu nhanh 1 giây.', flag('rush')), K('Đuôi thứ hai: phát độc chỉ tốn một phần tư số Độc, sát thương vẫn tính một nửa.', flag('twin'))],
      look: 'hai càng, thân đốt, đuôi cong vắt qua đầu; càng to dần, đuôi thêm đốt, cuối cùng hai đuôi', sig: 'venom-pop' }),
  R('cay-nap-am', 'Cây Nắp Ấm', 'doc', 2, { dmg: [15, 22, 33, 51], k: [2, 2.4, 3, 4] },
    'Đánh trúng: đớp {dmg}. Nếu Độc trên địch nhân {k} đã bằng khoá còn lại của nó: nuốt chửng luôn!',
    { hit(c, v) { c.dmg(v.dmg); if (c.part.hold) c.slow(0.25, 1.5); if (!swallow(c, v)) c.fx('chomp'); } },
    { mass: 1.8, tags: ['thu'], names: ['Cây Bắt Ruồi', 'Cây Nắp Ấm', 'Hoa Ăn Thịt', 'Hoa Ma Nuốt Rồng'],
      perks: [null, K('Đớp trúng thì ngậm chặt: địch chậm 25% trong 1,5 giây.', flag('hold')), K('Ăn no: mỗi trận thắng nhả ra 1 vàng.', null, { won(r, it, v, x) { if (x.loc?.zone !== 'bench') r.gain({ gold: 1 }); } }), K('Há sẵn miệng: không cần đánh trúng, đủ Độc lúc nào là nuốt lúc đó.', { tick(c, v) { swallow(c, v); } })],
      look: 'hàm cây hai mảnh gai răng há ra ngoài, lòng đỏ; một hàm, thêm nắp ấm, hai hàm, rồi hoa khổng lồ ba hàm', sig: 'chomp' }),
  R('thung-phuy', 'Thùng Phuy Hoá Chất', 'doc', 3, { p: [1.5, 2.2, 3.3, 5], step: [14, 21, 32, 50], dmg: [52, 78, 117, 180], self: [8, 12, 18, 28] },
    'Có 3 thùng, mỗi giây rò {p} Độc. Cứ thêm {step} Độc trên địch thì một thùng nổ: gây {dmg} sát thương và đẩy lùi. Bạn cũng mất {self} khoá mỗi lần nổ.',
    { init(c) { c.part.ammo = 3; }, tick(c, v) { c.poison(v.p); barrel(c, v); }, youPoison(c, v) { barrel(c, v); } },
    { mass: 4.4, tier: 1, tags: ['no', 'may'], names: ['Thùng Phuy Rỉ', 'Thùng Phuy Hoá Chất', 'Thùng Phuy Phóng Xạ', 'Nhà Máy Rò Rỉ'],
      perks: [null, K('Thùng nổ văng tung toé: gây 6 Độc.', flag('spill')), K('Món Nổ hoặc Máy kề bên ra đòn: rò thêm 2 Độc.', { fired(c, v, h) { if (c.adjacent(h.p) && (c.is(h.p, 'no') || c.is(h.p, 'may'))) c.poison(2); } }), K('Nổ đủ ba thùng: tan chảy lõi, Độc trên địch nhân đôi.', flag('melt'))],
      look: 'ba thùng phuy vàng đen rò nhớt xanh; dựng lệch, thêm đai, phát sáng, rồi thêm ống khói nhà máy', sig: 'barrel' }),
  R('binh-axit', 'Bình Axit', 'doc', 2, { dmg: [8, 12, 18, 28], p: [6, 9, 14, 22], eat: [25, 30, 38, 50] },
    'Đánh trúng: gây {dmg} sát thương, {p} Độc, ăn mòn {eat}% Giáp của địch. Cứ 10 Giáp bị ăn thì hoá thành 1 Độc.',
    { hit(c, v) { const f = c.foe, n = f.shield * v.eat / 100; f.shield -= n; c.dmg(v.dmg); c.poison(v.p + n / 10); c.fx('acid'); } },
    { mass: 1.7, tags: ['may'], names: ['Lọ Giấm Chua', 'Bình Axit', 'Bình Cường Toan', 'Bồn Vương Thuỷ'],
      perks: [null, K('Ghì nhau là dính: mỗi nhịp ghì gây 1 Độc.', { grind(c) { c.poison(1); } }), K('Rỗ hết mặt giáp: địch nhận Giáp ít hơn 25%.', { launch(c) { c.foe.mods.shieldAmp -= 0.25; } }), K('Ngấm vào trục: cứ 10 Độc trên địch bào thêm 0,2% sức quay của nó mỗi giây.', { tick(c) { if (c.foe.poison > 0) c.drainOnly(Math.min(3, c.foe.poison * 0.02)); } })],
      look: 'bình tam giác thuỷ tinh sủi bọt, ống nối; một bình, hai bình, giàn chưng cất, bồn thép có ống xoắn', sig: 'acid' }),

  // ───────────── LÂY NHANH: nhiều nhát nhỏ, nhịp dày
  R('ong-vo-ve', 'Ong Vò Vẽ', 'doc', 1, { dmg: [2, 3, 5, 8], p: [1, 1.5, 2.5, 4] },
    'Mỗi khi món kề bên ra đòn: ong bám theo chích, gây {dmg} sát thương và {p} Độc.',
    { fired(c, v, h) { if (c.adjacent(h.p)) sting(c, v, c.part.pack && c.is(h.p, 'thu') ? 2 : 1); } },
    { mass: 0.4, tags: ['thu'], names: ['Ong Ruồi', 'Ong Vò Vẽ', 'Ong Bắp Cày', 'Ong Chúa Giáp Vàng'],
      perks: [null, K('Chính cung này đánh trúng cũng chích.', { hit(c, v) { sting(c, v, 1); } }), K('Kề món Thú: mỗi lần món đó ra đòn thì chích hai mũi.', flag('pack')), K('Cứ 8 mũi chích, ong chúa lao vào: gây sát thương bằng số Độc trên địch.', flag('queen'))],
      look: 'con ong vằn vàng đen, ngòi nhọn chĩa ra, cánh trong; một, hai, ba con, rồi ong chúa giáp vàng', sig: 'wasp' }),
  R('to-ong', 'Tổ Ong Vò Vẽ', 'doc', 2, { dmg: [3, 4.5, 7, 11], p: [1.6, 2.4, 4, 6.4], cd: [5, 4.7, 4.3, 3.8] },
    'Mỗi {cd} giây thả 3 con ong, thêm 1 con cho mỗi món Thú khác (tối đa 8). Mỗi con gây {dmg} sát thương và {p} Độc.',
    { cd(c, v) { const n = Math.min(8, 2 + c.count('thu')); for (let i = 0; i < n; i++) { c.dmg(v.dmg, { delay: 0.1 + i * 0.08 }); c.poison(v.p); } c.fx('swarm'); } },
    { mass: 1.2, tags: ['thu'], names: ['Tổ Ong Gầm Ghế', 'Tổ Ong Vò Vẽ', 'Tổ Ong Khổng Lồ', 'Vương Quốc Ong'],
      perks: [null, K('Bị đánh vào cung này: động tổ, thả ngay 2 con.', { struck(c, v) { for (let i = 0; i < 2; i++) { c.dmg(v.dmg, { delay: 0.1 + i * 0.1 }); c.poison(v.p); } fxq(c, 'swarm', 0.8); } }), K('Mua một món Thú: nhận lại 1 vàng.', null, { anyBought(r, it, v, x) { if (x.it && isTag(x.it, 'thu')) r.gain({ gold: 1 }); } }), K('Bu kín: địch từ 30 Độc trở lên thì mọi món Thú hồi chiêu nhanh gấp rưỡi.', { tick(c) { if (c.foe.poison >= 30) { c.hasteAll(0.5, 'thu'); c.part.cdT += 0.5; } } })],
      look: 'tổ ong giấy xếp vảy có lỗ, ong bay quanh; một tổ, hai tổ, tổ to nhiều cửa, rồi cung điện ong vương miện', sig: 'swarm' }),
  R('ong-tiem', 'Ống Tiêm', 'doc', 1, { p: [3, 4.5, 7, 11], up: [40, 50, 60, 80] },
    'Đánh trúng: tiêm {p} Độc. Mỗi mũi sau mạnh hơn mũi trước, cộng dồn {up}% (tối đa 4 lần cộng).',
    { hit(c, v) { inject(c, v); } },
    { mass: 0.6, tags: ['may'], names: ['Ống Tiêm Nhựa', 'Ống Tiêm Thú Y', 'Súng Tiêm', 'Súng Tiêm Sáu Nòng'],
      perks: [null, K('Từ mũi thứ ba trở đi có thuốc mê: địch chậm 30% trong 1,5 giây.', flag('dope')), K('Món bên trái ra đòn thì đẩy pít tông: tính như đã tiêm nửa mũi.', { fired(c, v, h) { if (h.p === c.left() && h.p !== c.part) c.part.mem = Math.min(5, c.part.mem + 0.5); } }), K('Tự lên đạn: cứ 3 giây tự bắn một mũi, khỏi cần chạm.', { tick(c, v) { if (Math.round(c.time) % 3 === 0) inject(c, v); } })],
      look: 'ống tiêm kim chĩa ra ngoài, thuốc xanh; một ống, ống to đồng, súng tiêm hai nòng, ổ xoay sáu nòng', sig: 'syringe' }),
  R('trung-ky-sinh', 'Trùng Ký Sinh', 'doc', 1, { p: [1.3, 1.9, 2.9, 4.5] },
    'Mỗi lần bạn bị đánh trúng, ở cung nào cũng vậy: trùng lây sang địch, gây {p} Độc.',
    { struckAny(c, v) { c.poison(v.p); if (c.part.feed) c.spin(0.5); fxq(c, 'parasite', 0.9); } },
    { mass: 0.5, src: 'drop', from: ['nho-tim', 'keo-mut', 'lat-dat'], tags: ['thu'], names: ['Trùng Con', 'Trùng Ký Sinh', 'Ổ Trùng Lúc Nhúc', 'Chúa Trùng Nghìn Mắt'],
      perks: [null, K('Bị đánh vào chính cung này: lây gấp ba.', { struck(c, v) { c.poison(v.p * 2); c.fx('parasite'); } }), K('Mỗi lần lây: hồi 0,5% sức quay.', flag('feed')), K('Lần đầu khoá xuống dưới 30%: trùng tràn ra, Độc trên địch nhân đôi.', { click(c) { const p = c.part; if (p.out3 || c.me.lock > c.me.lockMax * 0.3) return; p.out3 = 1; c.foe.poison *= 2; c.fx('bloom'); } })],
      look: 'sâu tròn mập có miệng răng vòng ngoi lên từ thịt tím; một, ba, năm con, rồi chúa trùng nhiều mắt', sig: 'parasite' }),
  R('nam-doc', 'Nấm Độc', 'doc', 1, { p: [4, 6, 9, 14] },
    'Đánh trúng: gây {p} Độc. Đang khảm trong món to thì mạnh gấp ba. Nuôi đủ 2 ngày: đẻ ra một cây nấm bậc Đồng.',
    { hit(c, v) { const h = c.part.host; c.poison(v.p * (h ? 3 : 1) + (h && c.part.root && h.def.el === 'doc' ? 8 : 0)); c.fx('spores'); } },
    { mass: 0.5, tags: ['an'], run: { dayStart(r, it) { it.n = (it.n || 0) + 1; if (it.n === 2) r.spawn('nam-doc', 0, it).n = 99; } }, names: ['Nấm Độc Đỏ', 'Cụm Nấm Đốm Trắng', 'Vòng Nấm Phù Thuỷ', 'Nấm Thành Tinh'],
      perks: [null, K('Khảm trong một món Độc: đánh trúng thêm 4 Độc.', flag('root')), K('Nuôi tới ngày thứ 4: đẻ thêm một cây bậc Bạc.', null, { dayStart(r, it) { if (it.n === 4) r.spawn('nam-doc', 1, it).n = 99; } }), K('Bung bào tử: vào trận gieo sẵn gây 3 Độc cho mỗi món Độc trên con quay.', { launch(c) { c.poison(3 * c.countEl('doc')); c.fx('spores'); } })],
      look: 'nấm mũ đỏ đốm trắng; một cây, cụm ba, vòng nấm phát sáng, rồi nấm khổng lồ có mặt', sig: 'spores' }),
  R('con-ret', 'Con Rết', 'doc', 2, { p: [2.1, 3.1, 4.7, 7.3], n: [3, 3, 4, 4] },
    'Đánh trúng: {n} chân cắm liên tiếp, mỗi chân gây {p} Độc. Kề bên mỗi món Độc thì thêm một chân.',
    { hit(c, v) { const p = c.part, n = v.n + near(c, (q) => q.def.el === 'doc') + (p.giant ? 2 : 0); for (let i = 0; i < n; i++) { c.poison(v.p); if (p.claw) c.dmg(2, { delay: i * 0.05 }); } c.fx('centipede'); } },
    { mass: 1.5, src: 'drop', from: ['sau-rieng', 'dia-cua', 'pha-le'], tags: ['thu'], names: ['Rết Nhà', 'Rết Rừng', 'Rết Khổng Lồ', 'Rết Thành Tinh'],
      perks: [null, K('Mỗi chân cắm gây thêm 2 sát thương.', flag('claw')), K('Kề món 3 cung: thêm hai chân nữa.', { init(c) { if (near(c, (q) => q.size === 3)) c.part.giant = 1; } }), K('Trăm chân: cứ mỗi lần bạn gây Độc, các món khác hồi chiêu nhanh 0,15 giây.', { youPoison(c) { c.hasteAll(0.15); } })],
      look: 'thân đốt dài uốn theo cung, chân nhọn hai bên, đầu có càng; thêm đốt, thêm gai lưng, thêm đầu thứ hai', sig: 'centipede' }),
  R('binh-xit', 'Bình Xịt Muỗi', 'doc', 2, { p: [7, 10, 15, 23], k: [0.4, 0.5, 0.6, 0.8], cd: [5, 4.7, 4.3, 3.8] },
    'Mỗi {cd} giây xịt một phát: gây {p} Độc. Địch đang cháy thì khói bắt lửa: gây {k} sát thương cho mỗi điểm Cháy và Độc trên nó.',
    { cd(c, v) { const f = c.foe; c.poison(v.p); if (f.burn > 0) { c.dmg((f.burn + f.poison) * v.k); c.fx('spray-fire'); } else c.fx('spray'); } },
    { mass: 1.5, tags: ['may'], names: ['Bình Xịt Muỗi', 'Bình Phun Thuốc Sâu', 'Máy Phun Khói', 'Trực Thăng Rải Thuốc'],
      perks: [null, K('Khói mù mịt: né 6% đòn.', { init(c) { c.stat('evade', 0.06); } }), K('Đầu mỗi ngày bán vỏ bình cho ve chai: 1 vàng.', null, { dayStart(r) { r.gain({ gold: 1 }); } }), K('Phun liên thanh: mỗi món Máy khác trên con quay làm nó xịt nhanh hơn 12% (tối đa 4 món).', { init(c) { const n = Math.min(4, c.count('may') - 1); if (n > 0) c.part.cd *= 1 - 0.12 * n; } })],
      look: 'lon xịt có đầu phun; lên bậc thành bình đeo vai, máy phun loa to, rồi có cánh quạt trực thăng', sig: 'spray' }),
  R('ca-noc', 'Cá Nóc', 'doc', 2, { sh: [10, 15, 23, 36], p: [4, 6, 9, 14] },
    'Bị đánh vào cung này: phồng lên, nhận {sh} Giáp và đâm {p} Độc. Lần sau phồng to hơn lần trước 15% (tối đa 5 lần).',
    {
      struck(c, v) {
        const p = c.part, k = 1 + p.mem * 0.15; c.shield(v.sh * k); c.poison(v.p * k); if (p.mem < 5) p.mem++;
        if (p.mem >= 5) { if (p.kick) c.push(1.2); if (p.jet) { p.mem = 0; c.dash(1.3); c.dmg(Math.min(200, c.me.shield)); c.fx('puffer-jet'); return; } }
        c.fx('puffer');
      },
    },
    { mass: 1.6, src: 'drop', from: ['sau-rieng', 'trung-kinh', 'gach-xep', 'ca-noc'], tags: ['thu', 'an'], names: ['Cá Nóc Con', 'Cá Nóc Gai', 'Cá Nóc Phồng Mang', 'Cá Nóc Hoàng Đế'],
      perks: [null, K('Phồng hết cỡ thì đẩy bật kẻ vừa đánh.', flag('kick')), K('Đang có Giáp: đánh trúng cũng đâm 8 Độc.', { hit(c) { if (c.me.shield > 0) { c.poison(8); fxq(c, 'puffer', 0.8); } } }), K('Xì hơi: phồng đủ 5 lần thì phóng thẳng vào địch, gây sát thương bằng số Giáp đang có (tối đa 200) rồi phồng lại từ đầu.', flag('jet'))],
      look: 'cá tròn mắt to vây nhỏ; dẹt, mọc gai, phồng tròn, rồi đội vương miện gai dài', sig: 'puffer' }),

  // ───────────── HUYỀN THOẠI
  R('xa-vuong', 'Xà Vương Chín Đầu', 'doc', 3, { dmg: [5, 8, 11, 17], p: [2, 3, 4.5, 7], step: [10, 14, 18, 26], cd: [4.5, 4.2, 3.8, 3.2] },
    'Mỗi {cd} giây từng đầu một cắn: gây {dmg} sát thương, {p} Độc. Vào trận có 3 đầu, cứ {step} Độc trên địch lại mọc thêm một (tối đa 9). Đổi lại khoá tối đa giảm 15%.',
    {
      init(c) { const n = c.me.lockMax * 0.15; c.part.debt = n; c.part.mem = 3; c.maxLock(-n); },
      cd(c, v) {
        const p = c.part, n = Math.min(9, 3 + Math.floor(c.foe.poison / v.step)); if (n > p.mem) p.mem = n;
        for (let i = 0; i < p.mem; i++) { c.dmg(v.dmg, { delay: i * 0.07 }); c.poison(v.p); }
        if (p.fang) c.drain(p.mem * 0.3); if (p.pack && p.mem >= 6) for (const q of c.me.parts) if (q !== p && q.slot === 'ring' && c.adjacent(q)) c.trigger(q, 1);
        if (p.nine && p.mem >= 9 && !p.done) { p.done = 1; c.maxLock(p.debt); c.stat('atk', 0.3); c.fx('hydra-nine'); } else c.fx('hydra');
      },
    },
    { mass: 3.6, tier: 2, src: 'legend', tags: ['thu', 'luoi'], names: ['Rắn Hai Đầu', 'Rắn Ba Đầu', 'Rắn Bảy Đầu', 'Xà Vương Chín Đầu'],
      perks: [null, K('Mỗi đầu cắn còn hút 0,3% sức quay.', flag('fang')), K('Mọc đủ 6 đầu: hai món kề bên ra đòn cùng lúc với rắn.', flag('pack')), K('Mọc đủ 9 đầu: lấy lại phần khoá đã mất, mọi đòn mạnh hơn 30%.', flag('nine'))],
      look: 'nhiều cổ rắn vươn ra từ một thân; hai, ba, bảy, chín đầu, đầu giữa đội vương miện', sig: 'hydra' }),
  R('vac-ngu-doc', 'Vạc Ngũ Độc', 'doc', 3, { k: [30, 38, 46, 60] },
    'Mọi đòn đánh của bạn chỉ còn một nửa sát thương, nhưng {k}% sát thương gây ra được nấu thành Độc.',
    { init(c) { c.stat('atk', -0.5); }, dealt(c, v, h) { if (h.dot) return; c.poison(h.n * v.k / 100); if (h.n > 6) fxq(c, 'cauldron', 1.4); } },
    { mass: 3.4, tier: 2, src: 'legend', tags: ['co'], names: ['Vạc Đồng Sứt Quai', 'Vạc Nấu Cao', 'Vạc Ngũ Độc', 'Vạc Vạn Độc'],
      perks: [null, K('Đánh trúng bằng cung này: gây 10 Độc.', { hit(c) { c.poison(10); c.fx('cauldron'); } }), K('Bạn Cháy, nạp điện hay hút sức quay thì cũng rớt vào vạc: mỗi lần thành gây 2 Độc.', { youBurn(c) { c.poison(2); }, youCharge(c) { c.poison(2); }, youDrain(c) { c.poison(2); } }), K('Vạc sôi trào: mỗi giây Độc cắn thêm một lượt nữa, mạnh bằng một nửa.', { tick(c) { const f = c.foe; if (f.poison > 0) { const g = f.shield; f.shield = 0; c.m.damage(c.me, f, f.poison * 0.25, { dot: 2, flat: 1, part: c.part }); f.shield = g; } } })],
      look: 'vạc đồng ba chân sủi nước độc xanh; thêm quai rồng, năm con độc vật bám miệng vạc, rồi cột khói đầu lâu', sig: 'cauldron' }),
];

function swallow(c, v) {
  const f = c.foe; if (f.state !== 'spin' || f.poison <= 0 || f.poison * v.k < f.lock) return false;
  c.fx('swallow'); const g = f.shield; f.shield = 0; c.m.damage(c.me, f, f.lock + 1, { part: c.part, flat: 1 }); f.shield = g; return true;
}
function barrel(c, v) {
  const p = c.part; if (!p.ammo || c.foe.poison < v.step * (4 - p.ammo)) return;
  p.ammo--; c.dmg(v.dmg); c.push(1.1); c.hurtSelf(v.self); if (p.spill) c.poison(6);
  if (!p.ammo && p.melt) { c.foe.poison *= 2; c.fx('meltdown'); } else c.fx('barrel');
}
function sting(c, v, n) {
  const p = c.part; for (let i = 0; i < n; i++) { c.dmg(v.dmg, { delay: i * 0.08 }); c.poison(v.p); if (p.queen && ++p.mem % 8 === 0) { c.dmg(c.foe.poison); c.fx('queen-bee'); } }
  fxq(c, 'wasp', 0.7);
}
function inject(c, v) {
  const p = c.part; c.poison(v.p * (1 + Math.min(4, p.mem) * v.up / 100)); if (p.mem < 5) p.mem++;
  if (p.dope && p.mem >= 3) c.slow(0.3, 1.5); c.fx('syringe');
}

// Tiếng: [tên trong audio/manifest.json, âm lượng, tốc độ]
const sfx = {
  lighter: ['ui_click', 0.5, 1.5], 'gas-flash': ['f_steam', 0.83, 0.85], 'gas-boom': ['burst', 0.6, 0.85], grill: ['f_steam', 0.55, 1.3], skewer: ['f_wood', 0.61, 1.5], chili: ['el_fire', 0.45, 1.8], kettle: ['f_water', 0.55, 1.2], pressure: ['f_steam', 0.66, 1.2],
  coal: ['rim_scrape', 0.5, 0.8], train: ['clash_heavy', 0.6, 0.75], 'fox-tail': ['el_wind', 0.5, 1.6], eruption: ['ko_boom', 0.5, 0.8], sunflare: ['el_fire', 0.4, 0.7], sunburst: ['burst', 0.6, 1.2], incense: ['f_gong', 0.55, 1.3], 'dragon-breath': ['el_fire', 0.7, 0.8],
  viper: ['f_whip', 0.61, 1.55], slime: ['f_goo', 0.55, 0.75], 'slime-wave': ['f_goo', 0.55, 0.65], 'leaf-grow': ['heal', 0.3, 1.3], bloom: ['ui_levelup', 0.5, 0.8], 'snake-wine': ['f_water', 0.55, 1.25], brew: ['f_steam', 0.55, 1.25], swamp: ['f_goo', 0.55, 0.6],
  scorpion: ['f_whip', 0.55, 1.4], 'venom-pop': ['f_goo', 0.61, 1.2], chomp: ['f_chomp', 0.55, 1], swallow: ['f_chomp', 0.66, 0.75], barrel: ['burst', 0.65, 0.75], meltdown: ['ko_boom', 0.65, 0.7], acid: ['f_goo', 0.55, 1.1],
  wasp: ['f_swarm', 0.55, 1.2], 'queen-bee': ['f_swarm', 0.61, 0.7], swarm: ['f_swarm', 0.55, 1], syringe: ['ui_snap', 0.55, 1.5], parasite: ['f_goo', 0.55, 1.4], spores: ['f_goo', 0.55, 1.3], centipede: ['f_swarm', 0.55, 0.85],
  spray: ['f_steam', 0.55, 1.35], 'spray-fire': ['el_fire', 0.65, 1.2], puffer: ['shield_up', 0.5, 1.4], 'puffer-jet': ['f_water', 0.72, 1.3], hydra: ['beast_dragon', 0.4, 1.6], 'hydra-nine': ['beast_dragon', 0.65, 0.9], cauldron: ['f_goo', 0.55, 0.7],
};
export default { parts: [...LUA, ...DOC], sfx };
