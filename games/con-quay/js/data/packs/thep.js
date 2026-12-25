// Gói thep: 32 dòng part vòng gom theo LOẠI để lối build theo loại thành hình. Khuôn: docs/PACKS.md
//   Đồ Ăn lớn dần sau mỗi trận thắng | Nhạc gọi nhau ra đòn | Máy bơm hồi chiêu | Lưỡi nhiều nhát | Cổ Vật biến vàng thành sức
import { PART } from '../part-ref.js';
const R = (id, el, size, tags, v, text, names, perks, on, extra) => ({ id, name: names[0], slot: 'ring', el, size, tags, v, text, names, perks: [null, ...perks], forms: { names, perks: [null, ...perks] }, on, ...extra });
const K = (text, on, run) => ({ text, ...(on && { on }), ...(run && { run }) });

/** Phần đã lớn vĩnh viễn của món này. */
const G = (c) => c.part.grow || 0;
const ringParts = (c) => c.me.parts.filter((p) => p.slot === 'ring' || p.slot === 'inlay');
const acts = (p) => !!(p.on.hit || p.on.cd);
/** Part nằm ngay cung đối diện (tính từ cung đầu của món này). */
const across = (c) => { const a = c.part.host || c.part, q = c.me.sectors[(a.at + 3) % 6]; return q && q !== a ? q : null; };
const beside = (c, tag) => ringParts(c).some((p) => c.adjacent(p) && (!tag || c.is(p, tag)));
const side = (c, k) => { const p = k ? c.right() : c.left(); return p && p !== c.part && p !== c.part.host ? p : null; };
/** Nhắc hiệu ứng không quá dày: ít nhất `s` giây một lần. */
const fxGap = (c, name, s = 0.5) => { if (c.time - (c.part.fxAt ?? -9) > s) { c.part.fxAt = c.time; c.fx(name); } };
/** Thắng trận, đang lắp trên con quay thì lớn thêm `v.g`. */
const growWon = (r, it, v, x) => { if (x?.loc?.zone !== 'bench') it.grow = (it.grow || 0) + v.g; };
// parts.js nạp gói này, nên không nhập ngược lúc khởi động (audio.js có thể nạp gói trước parts.js); chỉ cần bảng loại khi đã vào lượt chơi.

const isTag = (it, tag) => !!PART[it.id]?.tags.includes(tag);
const owned = (r, tag, skip) => r.all().map((x) => x.it).filter((it) => it !== skip && isTag(it, tag));

// ── Đòn dùng chung giữa hành vi gốc và khả năng thêm
const kernels = (c, v, n, k = 1) => { for (let i = 0; i < n; i++) c.dmg((v.dmg + G(c) / v.n) * k, { delay: i * 0.05 }); };
const pearls = (c, v, n) => { for (let i = 0; i < n; i++) c.dmg(v.dmg + G(c) / v.n, { delay: i * 0.06 }); };
const needleList = (c) => ringParts(c).filter((p) => p.slot === 'ring' && p !== c.part).sort((a, b) => ((a.at - c.part.at + 6) % 6) - ((b.at - c.part.at + 6) % 6));
const prize = (r, it, v) => {
  const t = it.tier; let miss = 0;
  for (let i = 0; i < (t >= 3 ? 2 : 1); i++) if (r.rnd() * 100 < v.p) { const x = r.rollPart((p) => p.slot === 'ring' && p.size === 1); r.spawn(x.id, t >= 3 ? Math.max(1, x.tier) : x.tier, it); } else miss++;
  it.miss = miss;
};
const blades = (c) => ringParts(c).filter((p) => p !== c.part && c.is(p, 'luoi') && acts(p));

const parts = [
  // ═════════════ ĐỒ ĂN: vào sớm, thắng đều, lớn mãi
  R('bap-nuong', 'lua', 1, ['an'], { n: [3, 3, 4, 4], dmg: [2.5, 4, 5, 8], g: [1.5, 2, 3, 4] },
    'Đánh trúng: nổ {n} hạt bắp, mỗi hạt gây {dmg} sát thương. Thắng trận: cả loạt mạnh thêm {g} vĩnh viễn.',
    ['Bắp Nướng Vỉa Hè', 'Bắp Nướng Mỡ Hành', 'Bắp Nướng Bơ Phô Mai', 'Nồi Bắp Rang Nổ Tung'],
    [K('Địch đang cháy: nổ thêm 2 hạt.', { hit(c, v) { if (c.foe.burn > 0) kernels(c, v, 2); } }),
      K('Kề bên có món Đồ Ăn khác thì thơm nức mũi: mỗi lần trúng gây thêm 4 Cháy.', { hit(c) { if (beside(c, 'an')) c.burn(4); } }),
      K('Món Đồ Ăn nào khác ra đòn thì cả loạt bắp rang cũng nổ theo, mạnh một nửa.', { fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'an')) { kernels(c, v, v.n, 0.5); fxGap(c, 'popcorn', 0.4); } } })],
    { hit(c, v) { kernels(c, v, v.n); c.fx('popcorn'); } },
    { mass: 1.0, run: { won: growWon }, look: 'trái bắp nướng cháy cạnh gác trên vỉ than, bậc cao thành cả nồi bắp rang phồng trắng', sig: 'popcorn' }),

  R('banh-xeo', 'lua', 2, ['an'], { dmg: [11, 17, 25, 39], burn: [3, 4, 6, 9], cd: [5.5, 5.1, 4.7, 4.2], g: [1.5, 2, 3, 4.5] },
    'Mỗi {cd} giây đổ một cái bánh: gây {dmg} sát thương và {burn} Cháy. Thắng trận: bánh mạnh thêm {g} vĩnh viễn.',
    ['Bánh Xèo Chảo Con', 'Bánh Xèo Tôm Nhảy', 'Bánh Xèo Miền Tây', 'Bánh Xèo Trùm Vành Chảo'],
    [K('Kề bên có món Đồ Ăn khác: lật bánh hai mặt, gây thêm một nửa.', { cd(c, v) { if (beside(c, 'an')) c.dmg((v.dmg + G(c)) * 0.5, { delay: 0.25 }); } }),
      K('Địch đang có từ 8 Cháy: xèo một tiếng giật mình, Choáng 0,5 giây.', { cd(c) { if (c.foe.burn >= 8) c.stun(0.5); } }),
      K('Bánh sau to hơn bánh trước 30%, cứ thế tới hết trận.', { cd(c) { c.part.amp += 0.3; } })],
    { cd(c, v) { c.dmg(v.dmg + G(c)); c.burn(v.burn); c.fx('banh-xeo'); } },
    { mass: 1.9, src: 'drop', from: ['noi-com', 'banh-mi-thit', 'to-pho', 'banh-sinh-nhat', 'ong-dia', 'cho-ben-thanh'], run: { won: growWon }, look: 'chảo gang đen, vỏ bánh vàng giòn gập đôi rìa ren, tôm đỏ thò ra', sig: 'banh-xeo' }),

  R('ca-phe-phin', 'thep', 1, ['an'], { s: [1.2, 1.5, 1.9, 2.6], en: [3, 4, 5, 8], cd: [4.5, 4.2, 3.8, 3.2], g: [1.5, 2, 3, 4] },
    'Mỗi {cd} giây nhỏ xong một ly: món bên phải hồi chiêu nhanh {s} giây, bạn nhận {en} Nộ. Thắng trận: mỗi ly tạt thêm {g} sát thương vĩnh viễn.',
    ['Cà Phê Phin Nhôm', 'Cà Phê Sữa Đá', 'Bạc Xỉu Sài Gòn', 'Cà Phê Trứng Thượng Hạng'],
    [K('Sáng nào cũng làm một ly cho tỉnh: +1 kinh nghiệm mỗi ngày.', null, { dayStart(r) { r.gain({ xp: 1 }); } }),
      K('Món bên phải không có hồi chiêu thì cũng tỉnh ngủ: ra đòn luôn ở mức 60%.', { cd(c) { const p = side(c, 1); if (p && !p.cd) c.trigger(p, 0.6); } }),
      K('Từ ly thứ ba thì say cà phê: mọi món đều được hồi chiêu nhanh như món bên phải.', { cd(c, v) { if ((c.part.n = (c.part.n || 0) + 1) >= 3) c.hasteAll(v.s); } })],
    { cd(c, v) { const p = side(c, 1); if (p?.cd) p.cdT += v.s; c.energy(v.en); if (G(c)) c.dmg(G(c)); c.fx('phin'); } },
    { mass: 0.8, run: { won: growWon }, look: 'phin nhôm úp trên ly, giọt cà phê đang rơi, bậc cao thêm ly đá, lớp sữa và kem trứng bồng', sig: 'phin' }),

  R('xe-hu-tieu', 'thep', 3, ['an', 'nhac'], { dmg: [12, 18, 27, 42], g: [2, 2.5, 3.5, 5], slow: [0.5, 0.5, 0.4, 0.4] },
    'Đánh trúng: gây {dmg} sát thương. Thắng trận: mạnh thêm {g} vĩnh viễn. Cồng kềnh: bị đánh vào cung này thì sánh nước lèo, mọi món của bạn hồi chiêu chậm {slow} giây.',
    ['Xe Hủ Tiếu Đẩy Tay', 'Xe Hủ Tiếu Gõ', 'Xe Hủ Tiếu Nam Vang', 'Nhà Hàng Hủ Tiếu Lăn Bánh'],
    [K('Sáng dọn hàng ra: được một Bánh Mì vào rương, ăn hay bán tuỳ bạn.', null, { dayStart(r, it) { r.spawn('banh-mi', 0, it); } }),
      K('Cứ ba lần trúng thì gõ cốc cốc gọi khách: mọi món Đồ Ăn khác ra đòn ở mức 60%.', { hit(c) { if (++c.part.mem % 3) return; for (const p of ringParts(c)) if (p !== c.part && c.is(p, 'an') && acts(p)) c.trigger(p, 0.6); c.fx('tok-tok'); } }),
      K('Tiếng lành đồn xa: mỗi trận thắng, mọi món Đồ Ăn bạn có, kể cả trong rương, lớn thêm 2.', null, { won(r, it) { for (const x of owned(r, 'an')) x.grow = (x.grow || 0) + 2; } })],
    { hit(c, v) { c.dmg(v.dmg + G(c)); fxGap(c, 'broth', 0.6); }, struck(c, v) { for (const p of c.me.parts) if (p.cd) p.cdT = Math.max(0, p.cdT - v.slow); } },
    { mass: 4.0, run: { won: growWon }, look: 'xe đẩy hủ tiếu có nồi nước lèo, mái sọc, hai bánh xe, lên bậc thành tiệm hai tầng mái', sig: 'tok-tok' }),

  R('chan-ga', 'thep', 1, ['an', 'luoi'], { dmg: [4, 6, 9, 14], g: [1.5, 2, 3, 4] },
    'Đánh trúng: quào hai móng, mỗi móng {dmg}. Mỗi lần bạn bán một món Đồ Ăn: cả hai móng cộng lại mạnh thêm {g} vĩnh viễn.',
    ['Chân Gà Luộc', 'Chân Gà Sả Ớt', 'Chân Gà Nướng Muối Ớt', 'Phượng Trảo Hấp Tàu Xì'],
    [K('Bán món này: mọi món Đồ Ăn còn lại của bạn lớn thêm 2.', null, { sold(r, it) { for (const x of owned(r, 'an', it)) x.grow = (x.grow || 0) + 2; } }),
      K('Kề bên có món Lưỡi: quào thêm một móng nữa.', { hit(c, v) { if (beside(c, 'luoi')) c.dmg(v.dmg + G(c) / 2, { delay: 0.16 }); } }),
      K('Bán món gì cũng tính, không cần là Đồ Ăn.', null, { anySold(r, it, v, x) { if (x.it !== it && !isTag(x.it, 'an')) it.grow = (it.grow || 0) + v.g; } })],
    { hit(c, v) { for (let i = 0; i < 2; i++) c.dmg(v.dmg + G(c) / 2, { delay: i * 0.08 }); c.fx('chicken-claw'); } },
    { mass: 0.6, run: { anySold(r, it, v, x) { if (x.it !== it && isTag(x.it, 'an')) it.grow = (it.grow || 0) + v.g; } }, look: 'chân gà vàng ươm xoè móng ra ngoài, bậc cao thêm ớt sả, hai chân bắt chéo, rồi thành vuốt phượng đỏ au trên xửng', sig: 'chicken-claw' }),

  R('tra-sua', 'am', 1, ['an'], { n: [3, 3, 4, 4], dmg: [4, 6, 8, 13], sl: [12, 15, 19, 25], g: [1.5, 2, 3, 4] },
    'Bị đánh vào cung này: bắn trả {n} viên trân châu, mỗi viên gây {dmg} sát thương, địch chậm {sl}% trong 1,5 giây. Thắng trận: cả loạt mạnh thêm {g} vĩnh viễn.',
    ['Trà Sữa Vỉa Hè', 'Trà Sữa Trân Châu', 'Trà Sữa Kem Trứng', 'Trà Sữa Ly Một Lít'],
    [K('Đánh trúng cũng bắn một viên.', { hit(c, v) { pearls(c, v, 1); fxGap(c, 'pearls'); } }),
      K('Địch đang chậm: mỗi lần bắn trả hút thêm 2% sức quay.', { struck(c) { if (c.foe.slow > 0) c.drain(2); } }),
      K('Lần đầu khoá xuống dưới một nửa: hút rột một hơi cạn ly, hồi 15% khoá rồi bắn liền 12 viên.', { click(c, v) { if (c.part.gulp || c.me.lock <= 0 || c.me.lock > c.me.lockMax * 0.5) return; c.part.gulp = 1; c.repair(c.me.lockMax * 0.15); pearls(c, v, 12); c.fx('pearls'); } })],
    { struck(c, v) { pearls(c, v, v.n); c.slow(v.sl / 100, 1.5); c.fx('pearls'); } },
    { mass: 0.9, run: { won: growWon }, look: 'ly nhựa trong thấy trân châu đen, ống hút hồng to chĩa ra, bậc cao nắp vòm và lớp kem', sig: 'pearls' }),

  R('met-bun-dau', 'doc', 3, ['an'], { po: [5, 8, 12, 19], cd: [4.6, 4.3, 4, 3.5], ch: [25, 22, 20, 15], g: [0.5, 0.75, 1, 1.5] },
    'Mỗi {cd} giây dậy mùi: gây {po} Độc. Thắng trận: thêm {g} Độc vĩnh viễn. Nồng quá: món kề bên không phải Đồ Ăn hồi chiêu chậm hơn {ch}%.',
    ['Mẹt Bún Đậu Sinh Viên', 'Mẹt Bún Đậu Mắm Tôm', 'Mẹt Bún Đậu Tá Lả', 'Mẹt Bún Đậu Hoàng Gia'],
    [K('Địch dính Độc từ 12 trở lên thì xây xẩm: chậm 20%.', { tick(c) { if (c.foe.poison >= 12) c.slow(0.2, 1.2); } }),
      K('Ám mùi khắp người: mỗi lần bạn bị đánh trúng, kẻ đánh dính thêm 2 Độc.', { struckAny(c) { c.poison(2); } }),
      K('Món nào cũng chấm mắm tôm: món Đồ Ăn khác ra đòn thì gây thêm 4 Độc.', { fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'an')) { c.poison(4); fxGap(c, 'stink', 0.8); } } })],
    { init(c, v) { for (const p of ringParts(c)) if (p.cd && c.adjacent(p) && !c.is(p, 'an')) p.cd *= 1 + v.ch / 100; }, cd(c, v) { c.poison(v.po + G(c) / 4); c.fx('stink'); } },
    { mass: 3.0, tier: 1, run: { won(r, it, v, x) { if (x?.loc?.zone !== 'bench') it.grow = (it.grow || 0) + v.g * 4; } }, look: 'mẹt tre bày đậu rán vàng, bún lá trắng, rau thơm quanh chén mắm tôm tím bốc khói', sig: 'stink' }),

  // ═════════════ NHẠC: món này kêu thì món kia kêu theo
  R('dan-bau', 'am', 1, ['nhac'], { dmg: [4, 6, 9, 14] },
    'Mỗi khi một món có hồi chiêu của bạn ra đòn: đàn ngân theo nửa giây sau, gây {dmg} sát thương.',
    ['Đàn Bầu Ống Tre', 'Đàn Bầu Gỗ Vông', 'Đàn Bầu Khảm Trai', 'Đàn Bầu Gọi Hồn'],
    [K('Tiếng ngân rút theo 0,5% sức quay.', { fired(c, v, h) { if (h.p.cd) c.drain(0.5); } }),
      K('Kề bên có món Nhạc: ngân thêm một tiếng nữa.', { fired(c, v, h) { if (h.p.cd && beside(c, 'nhac')) c.dmg(v.dmg, { delay: 0.85 }); } }),
      K('Vuốt cần đàn: mỗi tiếng ngân mạnh hơn tiếng trước 8%, tới hết trận.', { fired(c, v, h) { if (h.p.cd) c.part.amp += 0.08; } })],
    { fired(c, v, h) { if (!h.p.cd) return; c.dmg(v.dmg, { delay: 0.5 }); fxGap(c, 'monochord', 0.35); } },
    { mass: 0.7, look: 'thân đàn dài một dây, cần cong vút lên bầu tròn, bậc cao thêm khảm trai và lửa hồn', sig: 'monochord' }),

  R('trong-com', 'thep', 1, ['nhac'], { dmg: [5, 8, 12, 18], pct: [45, 55, 70, 90] },
    'Đánh trúng: gây {dmg} sát thương rồi vỗ trống. Lần lẻ gọi món bên trái, lần chẵn gọi món bên phải ra đòn ở mức {pct}%.',
    ['Trống Cơm Làng', 'Trống Cơm Gánh Chèo', 'Trống Cơm Hội Lim', 'Trống Cơm Song Tấu'],
    [K('Mỗi lần vỗ: +3 Nộ.', { hit(c) { c.energy(3); } }),
      K('Gọi trúng món Nhạc hay Đồ Ăn thì nó ra đòn thêm lần nữa, mạnh một nửa.', { hit(c, v) { const p = c.part.call; if (p && (c.is(p, 'nhac') || c.is(p, 'an'))) c.trigger(p, v.pct / 200); } }),
      K('Vỗ hai đầu một lúc: gọi cả hai bên. Cứ ba giây lại tự vỗ một lần.', { hit(c, v) { const p = side(c, c.part.mem % 2 === 1); if (p) c.trigger(p, v.pct / 100); }, tick(c) { if ((c.part.n = (c.part.n || 0) + 1) % 3 === 0) c.trigger(c.part, 1); } })],
    { hit(c, v) { c.dmg(v.dmg); const p = side(c, ++c.part.mem % 2 === 0); c.part.call = p; if (p) c.trigger(p, v.pct / 100); c.fx('rice-drum'); } },
    { mass: 1.0, look: 'trống dài hai mặt nằm ngang quấn dây chằng, bậc cao thành hai trống bắt chéo', sig: 'rice-drum' }),

  R('dan-trung', 'gio', 2, ['nhac'], { dmg: [5, 7.5, 11, 17], cd: [5, 4.7, 4.3, 3.7] },
    'Mỗi {cd} giây chạy một chuỗi nốt, mỗi nốt gây {dmg}: một nốt của đàn, thêm một nốt cho mỗi món 1 cung trên vòng (tính cả món khảm).',
    ['Đàn Trưng Ống Nứa', 'Đàn Trưng Tre Già', 'Đàn Trưng Suối Reo', 'Đàn Trưng Mùa Hội'],
    [K('Nốt cuối cùng hất nhẹ địch lên.', { cd(c) { c.lift(0.7); } }),
      K('Có từ ba món Nhạc trở lên: chạy ngược lại một lượt nữa, mạnh một nửa.', { cd(c, v) { if (c.count('nhac') >= 3) for (let i = 0; i < c.part.notes; i++) c.dmg(v.dmg * 0.5, { delay: 0.7 + i * 0.08 }); } }),
      K('Nốt của món nào thì món đó ra đòn theo, ở mức 35%.', { cd(c) { for (const p of ringParts(c)) if (p !== c.part && p.size === 1 && acts(p)) c.trigger(p, 0.35); } })],
    { cd(c, v) { const n = 1 + ringParts(c).filter((p) => p !== c.part && p.size === 1).length; c.part.notes = n; for (let i = 0; i < n; i++) c.dmg(v.dmg, { delay: i * 0.08 }); c.fx('bamboo-run'); } },
    { mass: 1.1, look: 'dàn ống tre dài ngắn xếp hình quạt treo trên giá, bậc cao hai tầng có tua lông chim', sig: 'bamboo-run' }),

  R('cong-chieng', 'thep', 3, ['nhac'], { dmg: [32, 48, 72, 112], s: [2, 2.5, 3, 4], cd: [6.6, 6.2, 5.8, 5.2] },
    'Mỗi {cd} giây nện một tiếng cồng: gây {dmg} sát thương, đẩy lùi, mọi món Nhạc khác hồi chiêu nhanh {s} giây. Nặng nề: đầu trận phải đợi trọn một hồi chiêu.',
    ['Cồng Chiêng Buôn Làng', 'Cồng Chiêng Mừng Lúa', 'Cồng Chiêng Đại Ngàn', 'Cồng Chiêng Thức Núi'],
    [K('Địch ù tai: Choáng 0,6 giây.', { cd(c) { c.stun(0.6); } }),
      K('Cung đối diện để trống thì tiếng vang xa: tiếng cồng mạnh hơn 40%.', { cd(c, v) { if (!c.me.sectors[(c.part.at + 4) % 6]) c.dmg(v.dmg * 0.4, { delay: 0.1 }); } }),
      K('Dư âm không dứt: mỗi giây sau cú nện dội lại 14% sát thương của cú đó, cho tới cú kế tiếp.', { tick(c, v) { if (c.part.rung) { c.dmg(v.dmg * 0.14); } }, cd(c) { c.part.rung = 1; } })],
    { init(c) { c.part.cdT = 0; }, cd(c, v) { c.dmg(v.dmg); c.push(1.1); c.hasteAll(v.s, 'nhac'); c.fx('gong'); } },
    { mass: 4.2, tier: 1, look: 'mâm cồng đồng có núm giữa, bậc cao thêm chiêng con xếp hàng trên giá gỗ chạm', sig: 'gong' }),

  R('dan-organ', 'set', 2, ['nhac', 'may'], { dmg: [4, 6, 9, 14], cap: [6, 7, 8, 10], cd: [4.4, 4.1, 3.8, 3.3], self: [3, 4, 5, 7] },
    'Món Nhạc nào ra đòn thì tăng một nấc điệu (tối đa {cap}). Mỗi {cd} giây dập một hợp âm: gây {dmg} sát thương cho mỗi nấc. Quẩy quá tay nên bạn mất {self} khoá mỗi lần dập.',
    ['Đàn Organ Học Trò', 'Đàn Organ Nhạc Sống', 'Đàn Organ Đám Cưới', 'Đàn Organ Ba Tầng Phím'],
    [K('Bật sẵn điệu: vào trận đã có thêm 2 nấc.', { init(c) { c.part.mem += 2; } }),
      K('Từ nấc 6 trở lên: hợp âm đẩy địch văng ra.', { cd(c) { if (c.part.mem >= 6) c.push(1.2); } }),
      K('Chạm nấc tối đa: hai món kề bên nhảy theo, mỗi hợp âm là ra đòn ở mức 70%.', { cd(c, v) { if (c.part.mem >= v.cap) for (const p of ringParts(c)) if (c.adjacent(p) && acts(p)) c.trigger(p, 0.7); } })],
    { init(c) { c.part.mem += 2; }, fired(c, v, h) { if (c.is(h.p, 'nhac')) c.part.mem = Math.min(v.cap, c.part.mem + 1); }, cd(c, v) { c.part.mem = Math.min(v.cap, c.part.mem); c.dmg(v.dmg * c.part.mem); c.hurtSelf(v.self); c.fx('chord'); } },
    { mass: 1.9, look: 'dãy phím trắng đen uốn theo cung, bậc cao thêm nút nhấp nháy, loa nhỏ, rồi ba tầng phím xoè như cánh', sig: 'chord' }),

  R('dan-da', 'dat', 3, ['nhac', 'co'], { dmg: [10, 16, 26, 42], pct: [60, 75, 100, 140] },
    'Đánh trúng: gây {dmg} sát thương. Món vòng nào ra đòn cũng gõ sáng một phiến đá. Sáng đủ 7 phiến thì tấu nhạc: mọi món vòng khác cùng ra đòn ở mức {pct}%.',
    ['Đàn Đá Lòng Suối', 'Đàn Đá Buôn Cổ', 'Đàn Đá Nghìn Năm', 'Đàn Đá Gọi Trời'],
    [K('Mỗi lần tấu nhạc: +10 Nộ.', { fired(c) { if (c.part.song === c.time) c.energy(10); } }),
      K('Món Nhạc ra đòn thì gõ sáng hai phiến.', { fired(c, v, h) { if (c.is(h.p, 'nhac') && c.part.song !== c.time) c.part.mem++; } }),
      K('Tấu xong vẫn còn sáng 3 phiến, và lần tấu sau mạnh hơn lần trước 25%.', { fired(c) { if (c.part.song === c.time) { c.part.mem = 3; c.part.up = (c.part.up || 1) + 0.25; } } })],
    {
      hit(c, v) { c.dmg(v.dmg); },
      fired(c, v, h) {
        if (h.p.slot !== 'ring' && h.p.slot !== 'inlay') return;
        if (++c.part.mem < 7) { fxGap(c, 'stone-note', 0.3); return; }
        c.part.mem = 0; c.part.song = c.time;
        for (const p of ringParts(c)) if (p !== c.part && acts(p)) c.trigger(p, v.pct / 100 * (c.part.up || 1));
        c.fx('stone-song');
      },
    },
    { mass: 4.0, tier: 2, src: 'legend', look: 'bảy phiến đá xám dài ngắn gác trên xà gỗ, vân khắc sáng dần, bậc cao phiến đá lơ lửng', sig: 'stone-song' }),

  // ═════════════ MÁY: cỗ máy bơm hồi chiêu
  R('may-khau', 'thep', 2, ['may'], { dmg: [3.5, 5.5, 8.5, 14], fix: [1, 1.5, 2, 3], s: [0.8, 1, 1.3, 1.8], cd: [1.6, 1.5, 1.4, 1.2] },
    'Mỗi {cd} giây khâu một mũi: gây {dmg} sát thương, hồi {fix} khoá. Món bên trái ra đòn thì món bên phải hồi chiêu nhanh {s} giây, và ngược lại.',
    ['Máy Khâu Đạp Chân', 'Máy Khâu Con Bướm', 'Máy Khâu Tiệm May', 'Máy Khâu Chỉ Vàng'],
    [K('Cứ 5 mũi thì thắt nút một lần: khoá tối đa +12.', { cd(c) { if ((c.part.n = (c.part.n || 0) + 1) % 5 === 0) c.maxLock(12); } }),
      K('Hai món kề bên cùng hệ: đường kim mạnh gấp đôi.', { cd(c, v) { const a = c.left(), b = c.right(); if (a && b && a !== b && a.def.el === b.def.el) c.dmg(v.dmg, { delay: 0.1 }); } }),
      K('Khâu hai bên làm một: món bên này ra đòn thì món bên kia ra đòn theo ở mức 40%.', { fired(c, v, h) { const a = side(c, 0), b = side(c, 1), q = h.p === a ? b : h.p === b ? a : null; if (q && q !== h.p) c.trigger(q, 0.4); } })],
    { cd(c, v) { c.dmg(v.dmg); c.repair(v.fix); fxGap(c, 'stitch', 1.2); }, fired(c, v, h) { const a = side(c, 0), b = side(c, 1), q = h.p === a ? b : h.p === b ? a : null; if (q?.cd && q !== h.p) q.cdT += v.s; } },
    { mass: 2.2, look: 'máy khâu gang đen cổ cong, bánh đà bên hông, ống chỉ màu, bậc cao hai đầu kim và chỉ vàng', sig: 'stitch' }),

  R('binh-nhot', 'thep', 1, ['may'], { s: [0.22, 0.3, 0.42, 0.62] },
    'Mỗi giây nhỏ một giọt nhớt: hai món kề bên hồi chiêu nhanh thêm {s} giây.',
    ['Bình Nhớt Vịt Dầu', 'Can Nhớt Nửa Lít', 'Can Nhớt Đua Xe', 'Thùng Nhớt Vàng Mười'],
    [K('Món kề bên không có hồi chiêu thì trơn tay: đòn mạnh hơn 15%.', { init(c) { for (const p of ringParts(c)) if (c.adjacent(p) && !p.cd) p.amp *= 1.15; } }),
      K('Cứ 5 giây nhớt loang ra sân một lần: địch trượt chân, chậm 25% trong 2 giây.', { tick(c) { if (c.part.n % 5 === 0) c.slow(0.25, 2); } }),
      K('Nhớt chảy lan cả vòng, không chỉ hai bên.', { tick(c, v) { for (const p of c.me.parts) if (p.cd && p !== c.part && !c.adjacent(p)) p.cdT += v.s; } })],
    { tick(c, v) { c.part.n = (c.part.n || 0) + 1; c.hasteAdj(v.s); if (c.part.n % 3 === 1) c.fx('oil-drip'); } },
    { mass: 0.8, look: 'vịt dầu bụng tròn vòi dài cong, bậc cao thành can nhựa có quai rồi thùng phuy vàng hai vòi', sig: 'oil-drip' }),

  R('xe-may-cu', 'thep', 2, ['may'], { dmg: [11, 17, 27, 46], k: [10, 11, 13, 16], cd: [4.6, 4.3, 3.9, 3.3] },
    'Mỗi {cd} giây rồ ga húc một phát: gây {dmg} sát thương. Máy càng chạy càng bốc: mỗi lần húc, hồi chiêu ngắn đi {k}% (nhanh nhất 1 giây).',
    ['Xe Máy Cà Tàng', 'Xe Máy Chở Hàng', 'Xe Máy Độ Pô', 'Xe Máy Bốc Đầu'],
    [K('Sáng nào cũng chạy một cuốc xe ôm: +1 vàng.', null, { dayStart(r) { r.gain({ gold: 1 }); } }),
      K('Món Máy kề bên ra đòn thì sang số: lao thẳng vào địch (3 giây một lần).', { fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'may') && c.adjacent(h.p) && c.time - (c.part.gear ?? -9) > 3) { c.part.gear = c.time; c.dash(1.2); } } }),
      K('Hồi chiêu còn dưới 2 giây thì bốc đầu: húc mạnh hơn 50% và hất địch lên.', { cd(c, v) { if (c.part.cd < 2) { c.dmg(v.dmg * 0.5, { delay: 0.08 }); c.lift(0.8); } } })],
    { cd(c, v) { c.dmg(v.dmg); c.push(0.5); c.part.cd = Math.max(1, c.part.cd * (1 - v.k / 100)); c.fx('vroom'); } },
    { mass: 2.4, look: 'xe máy cũ hai bánh yếm nhựa, thùng hàng sau xe, ống pô mạ, bậc cao chổng bánh trước', sig: 'vroom' }),

  R('may-ban-nuoc', 'thep', 3, ['may'], { dmg: [23, 35, 56, 92], p: [35, 45, 55, 70], cd: [5.4, 5.1, 4.7, 4.1] },
    'Mỗi {cd} giây nhả một lon vào đầu địch: gây {dmg} sát thương và đẩy lùi. Hay kẹt: lon thứ ba không bao giờ ra. Mỗi sáng có {p}% rớt ra một món 1 cung.',
    ['Máy Bán Nước Hay Kẹt', 'Máy Bán Nước Góc Phố', 'Máy Bán Nước Đèn Màu', 'Máy Bán Nước Nhả Cả Kho'],
    [K('Sáng nào máy không rớt món thì vỗ một phát, rơi ra 2 vàng.', null, { dayStart(r, it) { if (it.miss) r.gain({ gold: 2 }); } }),
      K('Mỗi lần nhả lon, món 1 cung kề bên cũng ra đòn luôn.', { cd(c) { if (c.part.out) for (const p of ringParts(c)) if (p.size === 1 && c.adjacent(p) && acts(p)) c.trigger(p, 1); } }),
      K('Mỗi sáng rớt hai lượt, trúng là từ bậc Bạc trở lên. Trong trận không kẹt nữa.', { init(c) { c.part.sure = 1; } })],
    { cd(c, v) { c.part.out = c.part.sure || ++c.part.mem % 3 ? 1 : 0; if (!c.part.out) { c.fx('can-stuck'); return; } c.dmg(v.dmg, { delay: 0.25 }); c.push(0.8); c.fx('can-drop'); } },
    { mass: 3.4, tier: 1, run: { dayStart: prize }, look: 'tủ bán nước kính sáng xếp lon màu, khe nhả lon, bậc cao thêm cánh tủ, bảng đèn và lon vọt ra', sig: 'can-drop' }),

  R('day-cu-roa', 'thep', 1, ['may'], { dmg: [5, 8, 12, 18], s: [1.2, 1.5, 2, 2.8] },
    'Đánh trúng: gây {dmg} sát thương. Món ở cung đối diện ra đòn thì hai món kề bên hồi chiêu nhanh {s} giây.',
    ['Dây Cu Roa Máy Cày', 'Dây Cu Roa Răng Cưa', 'Dây Cu Roa Ba Trục', 'Dây Cu Roa Vô Tận'],
    [K('Đối diện là món Máy: kéo khoẻ hơn, thêm 0,6 giây.', { fired(c, v, h) { if (h.p === across(c) && c.is(h.p, 'may')) c.hasteAdj(0.6); } }),
      K('Mỗi lần kéo: hồi 1,5% sức quay.', { fired(c, v, h) { if (h.p === across(c)) c.spin(1.5); } }),
      K('Kéo cả chiều ngược lại: món kề bên ra đòn thì món đối diện ra đòn theo ở mức 45%.', { fired(c, v, h) { const q = across(c); if (q && h.p !== q && h.p !== c.part && c.adjacent(h.p) && acts(q)) { c.trigger(q, 0.45); fxGap(c, 'belt'); } } })],
    { hit(c, v) { c.dmg(v.dmg); }, fired(c, v, h) { if (h.p !== across(c)) return; c.hasteAdj(v.s); fxGap(c, 'belt', 0.4); } },
    { mass: 1.1, look: 'hai puly thép nối bằng dây đai đen, bậc cao thêm răng, thêm trục, rồi xoắn hình số tám', sig: 'belt' }),

  R('may-dien-tu', 'thep', 1, ['may'], { dmg: [11, 16, 23, 35] },
    'Đủ ba món khác nhau ra đòn (không kể nó) thì ghi điểm: gây {dmg} sát thương, một món bất kỳ hồi chiêu xong ngay, rồi đếm lại từ đầu. Vòng có ít hơn ba món khác thì đủ mặt là được.',
    ['Máy Điện Tử Bỏ Túi', 'Máy Điện Tử Bốn Nút', 'Máy Điện Tử Hai Tay Cầm', 'Máy Điện Tử Phá Đảo'],
    [K('Mỗi lần ghi điểm: +5 Nộ.', { fired(c) { if (c.part.won === c.time) c.energy(5); } }),
      K('Phá kỷ lục: lần ghi điểm sau mạnh hơn lần trước 12%.', { fired(c) { if (c.part.won === c.time) c.part.amp += 0.12; } }),
      K('Còn một mạng: lần đầu sắp bung thì chơi tiếp với 25% khoá.', { burst(c) { if (c.part.life) return false; c.part.life = 1; c.me.lock = c.me.lockMax * 0.25; c.fx('arcade'); return true; } })],
    { init(c) { c.part.need = Math.max(1, Math.min(3, ringParts(c).filter((p) => p !== c.part).length)); }, fired(c, v, h) { const p = c.part; p.seq ||= []; if (h.p === p || p.seq.includes(h.p)) return; p.seq.push(h.p); if (p.seq.length < p.need) return; p.seq = []; p.won = c.time; c.dmg(v.dmg); c.refresh(1); c.fx('arcade'); } },
    { mass: 0.6, src: 'drop', from: ['keo-mut', 'trong-boi', 'rubik', 'robot-cot', 'dong-ho-bao-thuc', 'hop-nhac', 'xich-lo', 'dau-may', 'ca-chep'], look: 'máy chơi game cầm tay màn xanh, bậc cao thêm nút màu, hai tay cầm, rồi thành thùng máy có cần gạt', sig: 'arcade' }),

  R('may-ep-mia', 'thep', 2, ['may', 'an'], { n: [7, 7, 6, 6], dmg: [12, 18, 27, 42], fix: [6, 9, 14, 22], sp: [2, 2.5, 3, 4] },
    'Mỗi lần va hoặc ghì nhau là đút vào một khúc mía. Đủ {n} khúc thì ép: gây {dmg} sát thương, hồi {fix} khoá, hồi {sp}% sức quay.',
    ['Máy Ép Mía Quay Tay', 'Máy Ép Mía Đầu Ngõ', 'Máy Ép Mía Siêu Sạch', 'Máy Ép Mía Trục Vàng'],
    [K('Thắng trận: bán được ly nước mía, +1 vàng.', null, { won(r, it, v, x) { if (x?.loc?.zone !== 'bench') r.gain({ gold: 1 }); } }),
      K('Ép xong thì món Đồ Ăn kề bên ra đòn theo ở mức 60%.', { clash(c) { eatNext(c); }, grind(c) { eatNext(c); } }),
      K('Càng ghì càng ngọt: mỗi khúc mía làm mọi đòn mạnh thêm 1%, tới hết trận (tối đa 40%).', { clash(c) { sweet(c); }, grind(c) { sweet(c); } })],
    { clash(c, v) { cane(c, v); }, grind(c, v) { cane(c, v); } },
    { mass: 2.4, look: 'hai trục thép có răng cuốn cây mía xanh, tay quay to, ly nước mía vàng, bậc cao ba trục vàng', sig: 'cane' }),

  // ═════════════ LƯỠI: nhiều nhát, nhát này gọi nhát kia
  R('dao-lam', 'thep', 1, ['luoi'], { dmg: [5, 7.5, 11, 17] },
    'Đánh trúng: rạch một nhát {dmg}, thêm một nhát nữa cho mỗi món Lưỡi khác trên con quay.',
    ['Dao Lam Tiệm Hớt Tóc', 'Dao Lam Bẻ Đôi', 'Dao Lam Thép Xanh', 'Dao Lam Trăm Lưỡi'],
    [K('Rạch thêm một nhát cuối luôn chí mạng.', { hit(c, v) { c.dmg(v.dmg, { crit: true, delay: 0.3 }); } }),
      K('Món Lưỡi kề bên ra đòn thì dao lam rạch ké một nhát.', { fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'luoi') && c.adjacent(h.p)) { c.dmg(v.dmg); fxGap(c, 'razor', 0.3); } } }),
      K('Mỗi món Lưỡi ra đòn làm khoá địch rỉ thêm: mọi đòn của bạn mạnh hơn 3%, tới hết trận (tối đa 60%).', { fired(c, v, h) { if (c.is(h.p, 'luoi') && (c.part.rust || 0) < 20) { c.part.rust = (c.part.rust || 0) + 1; c.stat('atk', 0.03); } } })],
    { hit(c, v) { const n = c.count('luoi'); for (let i = 0; i < Math.max(1, n); i++) c.dmg(v.dmg, { delay: i * 0.05 }); c.fx('razor'); } },
    { mass: 0.4, look: 'lưỡi lam mỏng có rãnh giữa, bậc cao bẻ đôi, xếp quạt, rồi thành chùm lưỡi xoè như hoa', sig: 'razor' }),

  R('ban-nao', 'thep', 1, ['luoi'], { dmg: [9, 13, 20, 31], sh: [25, 30, 40, 55] },
    'Đánh trúng: nạo mất {sh}% Giáp của địch rồi cứa một nhát {dmg}.',
    ['Bàn Nạo Dừa', 'Bàn Nạo Đu Đủ', 'Bàn Nạo Răng Kép', 'Bàn Nạo Lột Vỏ Thép'],
    [K('Nằm giữa hai món Lưỡi: nạo hai nhát.', { hit(c, v) { const a = c.left(), b = c.right(); if (a && b && c.is(a, 'luoi') && c.is(b, 'luoi')) c.dmg(v.dmg, { delay: 0.12 }); } }),
      K('Bị đánh vào cung này thì kẻ đánh trầy tay: chậm 25% trong 1,5 giây.', { struck(c) { c.slow(0.25, 1.5); } }),
      K('Nạo tới bánh răng: mỗi nhát trúng làm mọi món của địch hồi chiêu chậm lại 0,8 giây.', { hit(c) { for (const p of c.foe.parts) if (p.cd) p.cdT = Math.max(0, p.cdT - 0.8); } })],
    { hit(c, v) { c.foe.shield *= 1 - v.sh / 100; c.dmg(v.dmg); c.fx('grate'); } },
    { mass: 0.8, src: 'drop', from: ['dia-cua', 'ban-nao', 'may-xay', 'com-pa', 'keo-tho-may', 'tu-dien', 'no-than'], look: 'tấm nạo thép đầy răng nhọn dựng xéo, tay cầm gỗ, bậc cao thành hai tấm rồi ống nạo tròn đầy gai', sig: 'grate' }),

  R('dao-bau', 'thep', 2, ['luoi'], { dmg: [12, 18, 27, 42], e: [35, 38, 42, 50] },
    'Đánh trúng: chặt một nhát {dmg}. Khoá địch còn dưới {e}% thì chặt mạnh gấp đôi.',
    ['Dao Bầu Nhà Bếp', 'Dao Bầu Hàng Thịt', 'Dao Bầu Rèn Tay', 'Dao Bầu Một Nhát'],
    [K('Trúng cú nặng thì băm thêm hai nhát nhỏ.', { heavy(c, v) { if (c.mine) for (let i = 1; i < 3; i++) c.dmg(v.dmg * 0.35, { delay: i * 0.1 }); } }),
      K('Kề bên có món Đồ Ăn thì thái luôn: mỗi nhát chặt cộng thêm phần đã lớn của món đó.', { hit(c) { let g = 0; for (const p of ringParts(c)) if (c.adjacent(p) && c.is(p, 'an')) g += p.grow || 0; if (g) c.dmg(g, { delay: 0.05 }); } }),
      K('Địch còn dưới 15% khoá: chặt một nhát là xong.', { hit(c) { const f = c.foe; if (f.lock > 0 && f.lock < f.lockMax * 0.15) { c.dmg((f.lock + f.shield) * 2.5 + 10); c.fx('cleave-end'); } } })],
    { hit(c, v) { c.dmg(v.dmg * (c.foe.lock < c.foe.lockMax * v.e / 100 ? 2 : 1)); c.fx('cleave'); } },
    { mass: 2.3, look: 'dao phay bản to cán gỗ gác trên thớt, bậc cao vết búa rèn, thêm con dao thứ hai, lưỡi nung sáng', sig: 'cleave' }),

  R('may-cat-co', 'thep', 2, ['luoi', 'may'], { dmg: [5, 7.5, 11, 17], cd: [2.2, 2, 1.8, 1.5] },
    'Mỗi {cd} giây chém một vòng {dmg}. Món Lưỡi kề bên ra đòn thì máy chém ké thêm một vòng.',
    ['Máy Cắt Cỏ Quay Tay', 'Máy Cắt Cỏ Hai Thì', 'Máy Cắt Cỏ Lưỡi Kép', 'Máy Cắt Cỏ Dọn Sạch Đồng'],
    [K('Địch đang bay thì vòng chém mạnh gấp đôi.', { cd(c, v) { if (c.foe.z > 0.05) c.dmg(v.dmg); } }),
      K('Cứ 4 vòng chém, một món Lưỡi khác bị cuốn theo và ra đòn ngay.', { cd(c) { if (++c.part.mem % 4) return; const l = blades(c); if (l.length) c.trigger(l[Math.floor(c.part.mem / 4) % l.length], 1); } }),
      K('Mỗi món Lưỡi khác trên con quay làm hồi chiêu của máy ngắn đi 14%.', { init(c) { c.part.cd *= 0.86 ** Math.max(0, c.count('luoi') - 1); } })],
    { cd(c, v) { c.dmg(v.dmg); fxGap(c, 'mow', 0.9); }, fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'luoi') && c.adjacent(h.p)) { c.dmg(v.dmg); fxGap(c, 'mow', 0.9); } } },
    { mass: 1.7, look: 'động cơ nhỏ có dây giật, cần nối ra mâm lưỡi quay tít, bậc cao hai mâm lưỡi', sig: 'mow' }),

  R('vo-sau-rieng', 'doc', 1, ['an', 'luoi'], { dmg: [8, 12, 18, 28], po: [1, 1.5, 2, 3], g: [1.5, 2, 3, 4] },
    'Bị đánh vào cung này: gai đâm ngược {dmg} và gây {po} Độc. Thắng trận: gai mạnh thêm {g} vĩnh viễn.',
    ['Sầu Riêng Non', 'Sầu Riêng Cơm Vàng', 'Sầu Riêng Hạt Lép', 'Sầu Riêng Chín Nứt'],
    [K('Đánh trúng cũng đâm, mạnh một nửa.', { hit(c, v) { c.dmg((v.dmg + G(c)) * 0.5); fxGap(c, 'durian'); } }),
      K('Mùi bay cả vòng: kề bên có món Đồ Ăn thì mỗi lần đâm thêm 2 Độc.', { struck(c) { if (beside(c, 'an')) c.poison(2); } }),
      K('Bị đánh lần thứ ba thì nứt tung múi: gai nổ gấp bốn, gây 10 Độc, rồi chín lại từ đầu.', { struck(c, v) { if ((c.part.n = (c.part.n || 0) + 1) % 3 === 0) { c.dmg((v.dmg + G(c)) * 4); c.poison(10); c.push(1); c.fx('durian-burst'); } } })],
    { struck(c, v) { c.dmg(v.dmg + G(c)); c.poison(v.po); c.fx('durian'); } },
    { mass: 1.4, src: 'drop', from: ['sau-rieng', 'banh-mi-thit', 'chom-chom', 'nhim', 'ong-dia'], run: { won: growWon }, look: 'trái sầu riêng gai nhọn tua tủa, bậc cao vỏ nứt lộ múi vàng óng', sig: 'durian' }),

  R('guom-rua-vang', 'thep', 3, ['luoi', 'co'], { dmg: [11, 16, 24, 38], pct: [35, 45, 55, 75], n: [6, 7, 8, 10] },
    'Đánh trúng: chém {dmg}, rồi mọi món Lưỡi khác trên vòng chém theo ở mức {pct}%. Khoá địch xuống dưới 35% thì rùa vàng đòi gươm: trút {n} nhát liên tiếp, một lần mỗi trận.',
    ['Gươm Rỉ Đáy Hồ', 'Gươm Mắc Lưới Chài', 'Gươm Thần Hồ Xanh', 'Gươm Rùa Vàng'],
    [K('Mỗi món Lưỡi khác trên con quay: gươm mạnh hơn 10%.', { init(c) { c.part.amp += 0.1 * Math.max(0, c.count('luoi') - 1); } }),
      K('Mỗi trận thắng người chơi khác: gươm sắc thêm 4 vĩnh viễn.', null, { won(r, it, v, x) { if (x?.pvp && x?.loc?.zone !== 'bench') it.grow = (it.grow || 0) + 4; } }),
      K('Rùa vàng không chờ lâu: đòi gươm ngay khi địch còn dưới 60% khoá, và cứ 5 giây lại đòi một lần.', { init(c) { c.part.greedy = 1; } })],
    {
      hit(c, v) { c.dmg(v.dmg + G(c)); for (const p of blades(c)) c.trigger(p, v.pct / 100); c.fx('jade-slash'); },
      dealt(c, v) {
        const p = c.part, f = c.foe, k = p.greedy ? 0.6 : 0.35;
        if (f.lock <= 0 || f.lock > f.lockMax * k || (p.greedy ? c.time - (p.last ?? -9) < 5 : p.last != null)) return;
        p.last = c.time; for (let i = 0; i < v.n; i++) c.dmg((v.dmg + G(c)) * 0.45, { delay: 0.25 + i * 0.07 }); c.fx('turtle-sword');
      },
    },
    { mass: 3.2, tier: 2, src: 'legend', look: 'gươm ngọc dài vắt ngang ba cung, rùa vàng cõng gươm, sóng nước hai bên', sig: 'turtle-sword' }),

  // ═════════════ CỔ VẬT: vàng là sức
  R('hu-vang', 'thep', 1, ['co'], { dmg: [6, 9, 13, 20], g: [1, 1, 2, 3], up: [1, 1.5, 2, 3] },
    'Đánh trúng: gây {dmg} sát thương. Mỗi sáng bỏ thêm vào hũ: bán được thêm {g} vàng, đòn mạnh thêm {up} vĩnh viễn.',
    ['Hũ Sành Gốc Chuối', 'Hũ Bạc Cắc', 'Hũ Vàng Lá', 'Hũ Vàng Gia Bảo'],
    [K('Bị đánh vào cung này thì kêu leng keng: nhận 10 Giáp.', { struck(c) { c.shield(10); fxGap(c, 'coin-tap', 0.6); } }),
      K('Thắng trận cũng được bỏ thêm vào hũ một lần.', null, { won(r, it, v) { it.val = (it.val || 0) + v.g; it.grow = (it.grow || 0) + v.up; } }),
      K('Lần đầu khoá xuống dưới 35%: đập hũ, vàng văng tung toé, gây gấp 6 đòn thường và nhận Giáp bằng một nửa số đó.', { click(c, v) { if (c.part.smash || c.me.lock <= 0 || c.me.lock > c.me.lockMax * 0.35) return; c.part.smash = 1; const n = (v.dmg + G(c)) * 6; c.dmg(n); c.shield(n / 2); c.fx('jar-smash'); } })],
    { hit(c, v) { c.dmg(v.dmg + G(c)); c.fx('jar'); } },
    { mass: 1.2, run: { dayStart(r, it, v) { it.val = (it.val || 0) + v.g; it.grow = (it.grow || 0) + v.up; } }, look: 'hũ sành nâu nút lá chuối, bậc cao miệng hũ đầy bạc rồi vàng thỏi trào ra, quai rồng', sig: 'jar' }),

  R('la-ban', 'thep', 2, ['co'], { dmg: [7, 10, 15, 24], k: [60, 80, 110, 160] },
    'Đánh trúng: gây {dmg} sát thương. Mỗi giây kim la bàn quay sang món vòng kế tiếp: món đang được chỉ đánh mạnh hơn {k}% và hồi chiêu nhanh gấp đôi.',
    ['La Bàn Đi Rừng', 'La Bàn Thầy Địa', 'La Bàn Long Mạch', 'La Bàn Thiên Cơ'],
    [K('Kim chỉ trúng món Cổ Vật: +4 Nộ và nhận 6 Giáp.', { tick(c) { if (c.part.aim?.some((p) => c.is(p, 'co'))) { c.energy(4); c.shield(6); } } }),
      K('Kim chỉ trúng món to nhất trên vòng thì đứng lại đó thêm một giây.', { init(c) { c.part.linger = 1; } }),
      K('Kim hai đầu: món ở phía đối diện cũng được chỉ cùng lúc.', { init(c) { c.part.twin = 1; } })],
    {
      hit(c, v) { c.dmg(v.dmg); },
      tick(c, v) {
        const me = c.part, l = needleList(c); if (!l.length) return;
        if (me.linger && !me.stay && me.aim && me.aim[0] === c.biggest()) { me.stay = 1; for (const p of me.aim) if (p.cd) p.cdT += 1; return; }
        me.stay = 0; for (const p of me.aim || []) p.amp -= v.k / 100;
        const p = l[me.mem++ % l.length], q = me.twin && c.me.sectors[(p.at + 3) % 6]; me.aim = q && q !== p && q !== me ? [p, q] : [p];
        for (const x of me.aim) { x.amp += v.k / 100; if (x.cd) x.cdT += 1; }
        fxGap(c, 'compass', 1.9);
      },
    },
    { mass: 1.5, look: 'mặt la bàn tròn nhiều vành khắc, kim đỏ đen quay thật, bậc cao thêm vành bát quái và rồng ôm', sig: 'compass' }),

  R('con-dau', 'thep', 1, ['co'], { dmg: [7, 10, 15, 24], g: [0.7, 1, 1.5, 2.2] },
    'Đánh trúng: đóng một dấu, gây {dmg} sát thương. Mỗi lần bạn bán một món bất kỳ: con dấu mạnh thêm {g} vĩnh viễn.',
    ['Con Dấu Gỗ Mít', 'Con Dấu Đồng Thau', 'Con Dấu Ngọc Bích', 'Ấn Rồng Niêm Phong'],
    [K('Bán được một món Cổ Vật thì khách boa thêm 2 vàng.', null, { anySold(r, it, v, x) { if (x.it !== it && isTag(x.it, 'co')) r.gain({ gold: 2 }); } }),
      K('Mỗi món Cổ Vật khác trên con quay: dấu đóng mạnh hơn 15%.', { init(c) { c.part.amp += 0.15 * Math.max(0, c.count('co') - 1); } }),
      K('Đóng đủ ba dấu là niêm phong: địch Choáng 1 giây, mọi món của nó phải hồi chiêu lại từ đầu.', { hit(c) { if (++c.part.mem % 3) return; c.stun(1); for (const p of c.foe.parts) if (p.cd) p.cdT = 0; c.fx('seal-lock'); } })],
    { hit(c, v) { c.dmg(v.dmg + G(c)); c.fx('seal'); } },
    { mass: 1.3, run: { anySold(r, it, v, x) { if (x.it !== it) it.grow = (it.grow || 0) + v.g; } }, look: 'con dấu vuông có núm cầm, mặt dấu son đỏ chìa ra ngoài, bậc cao núm thành rồng cuộn', sig: 'seal' }),

  R('ket-sat', 'thep', 3, ['co', 'may'], { dmg: [8, 12, 18, 28], k: [0.4, 0.5, 0.7, 1], cap: [20, 25, 30, 40], i: [2, 2, 3, 4] },
    'Đánh trúng: gây {dmg} sát thương, cộng {k} cho mỗi vàng đang giữ (tính tối đa {cap}). Mỗi sáng sinh lời 1 vàng cho mỗi 10 vàng đang giữ (tối đa {i}). Giữ dưới 5 vàng thì két rỗng, đánh yếu một nửa.',
    ['Két Sắt Mini', 'Két Sắt Gia Đình', 'Két Sắt Tiệm Vàng', 'Kho Bạc Di Động'],
    [K('Vào trận nhận Giáp bằng số vàng đang giữ (tối đa 40).', { launch(c) { c.shield(Math.min(40, c.me.purse)); } }),
      K('Bị đánh vào cung này: két lì đòn, nhận Giáp bằng một phần ba số vàng đang giữ (tối đa 20).', { struck(c) { c.shield(Math.min(20, c.me.purse / 3)); } }),
      K('Cú nặng của bạn, dù trúng cung nào, đều ném theo một bao tiền: gây thêm 1 sát thương cho mỗi vàng đang giữ (tối đa 80).', { heavy(c) { c.dmg(Math.min(80, c.me.purse)); c.fx('money-bag'); } })],
    { hit(c, v) { const n = c.me.purse; c.dmg((v.dmg + Math.min(v.cap, n) * v.k) * (n < 5 ? 0.5 : 1)); fxGap(c, 'vault', 0.6); } },
    { mass: 5.0, run: { dayStart(r, it, v) { const n = Math.min(v.i, Math.floor(r.s.gold / 10)); if (n > 0) r.gain({ gold: n }); } }, look: 'két sắt cửa dày có núm xoay và tay quay, bậc cao cửa tròn mở toang, vàng thỏi trào ra', sig: 'vault' }),

  R('ong-than-tai', 'thep', 2, ['co'], { dmg: [11, 17, 25, 39], n: [3, 3, 2, 2], cap: [2, 3, 4, 5] },
    'Đánh trúng: gây {dmg} sát thương. Cứ {n} lần trúng thì rơi 1 vàng (tối đa {cap} mỗi trận). Kề bên có món Cổ Vật khác: mạnh hơn 25%.',
    ['Thần Tài Thạch Cao', 'Thần Tài Men Sứ', 'Thần Tài Đúc Đồng', 'Thần Tài Hiện Linh'],
    [K('Sáng cúng ly trà: một phần ba cơ hội được 3 vàng.', null, { dayStart(r) { if (r.int(3) === 0) r.gain({ gold: 3 }); } }),
      K('Vàng rơi trúng đầu địch: mỗi vàng rơi ra gây thêm 20 sát thương.', { hit(c) { if (c.part.drop === c.time) c.dmg(20, { delay: 0.2 }); } }),
      K('Vía lớn: mỗi trận thắng, thu nhập hằng ngày +1 (tối đa 4 lần).', null, { won(r, it, v, x) { if (x?.loc?.zone !== 'bench' && (it.n || 0) < 4) { it.n = (it.n || 0) + 1; r.gain({ income: 1 }); } } })],
    { init(c) { if (beside(c, 'co')) c.part.amp += 0.25; }, hit(c, v) { c.dmg(v.dmg); if (++c.part.mem % v.n === 0 && c.part.mem / v.n <= v.cap) { c.part.drop = c.time; c.me.gold++; c.fx('fortune'); } } },
    { mass: 2.4, src: 'drop', from: ['ta-vang', 'heo-dat', 'may-gap', 'meo-than-tai'], look: 'ông Thần Tài bụng tròn mũ cánh chuồn, tay ôm thỏi vàng, bậc cao vầng hào quang tiền xu', sig: 'fortune' }),

  R('lau-cu-lao', 'thep', 2, ['an', 'co'], { dmg: [9, 14, 21, 32], l: [22, 26, 32, 42], g: [1, 1, 2, 3] },
    'Đánh trúng: gây {dmg} sát thương. Phần đã lớn của mọi món Đồ Ăn được tính gấp đôi trong trận. Lần đầu sắp bung thì ăn một bữa no: sống lại với {l}% khoá. Thắng trận: mọi món Đồ Ăn lớn thêm {g}.',
    ['Lẩu Cù Lao Nguội', 'Lẩu Cù Lao Sôi', 'Lẩu Cù Lao Thập Cẩm', 'Lẩu Cù Lao Không Đáy'],
    [K('Mỗi món Đồ Ăn trên con quay: khoá tối đa +15.', { init(c) { c.maxLock(15 * c.count('an')); } }),
      K('Ăn hết lại đầy: 10 giây sau bữa no, nồi lẩu cứu được thêm một lần nữa.', { init(c) { c.part.refill = 1; } }),
      K('No căng bụng: sau mỗi bữa no, mọi món vòng ra đòn một lượt và mọi đòn mạnh hơn 30% tới hết trận.', { tick(c) { if (c.part.meal) { c.part.meal = 0; c.stat('atk', 0.3); for (const p of ringParts(c)) if (p !== c.part && acts(p)) c.trigger(p, 1); c.fx('hotpot'); } } })],
    {
      init(c) { for (const p of c.me.parts) if (c.is(p, 'an')) p.grow *= 2; },
      hit(c, v) { c.dmg(v.dmg + G(c)); fxGap(c, 'hotpot', 0.8); },
      burst(c, v) {
        const p = c.part; if (p.ate != null && !(p.refill && p.meals < 2 && c.time - p.ate >= 10)) return false;
        p.ate = c.time; p.meals = (p.meals || 0) + 1; p.meal = 1; c.me.lock = c.me.lockMax * v.l / 100; c.fx('hotpot-feast'); return true;
      },
    },
    { mass: 2.4, tier: 2, src: 'legend', run: { won(r, it, v, x) { if (x?.loc?.zone !== 'bench') for (const y of owned(r, 'an')) y.grow = (y.grow || 0) + v.g; } }, look: 'nồi lẩu đồng có ống khói than hồng giữa nồi, tôm rau nổi quanh, bậc cao nồi vàng hai tầng nước lẩu trào', sig: 'hotpot-feast' }),
];

// ── Máy Ép Mía: gom khúc mía
function cane(c, v) { const p = c.part; p.pressed = 0; if (++p.mem < v.n) return; p.mem = 0; p.pressed = 1; c.dmg(v.dmg + G(c)); c.repair(v.fix); c.spin(v.sp); c.fx('cane'); }
function eatNext(c) { if (!c.part.pressed) return; c.part.pressed = 0; for (const p of ringParts(c)) if (c.adjacent(p) && c.is(p, 'an') && acts(p)) c.trigger(p, 0.6); }
function sweet(c) { if ((c.part.sw || 0) < 40) { c.part.sw = (c.part.sw || 0) + 1; c.stat('atk', 0.01); } }

export default {
  parts,
  sfx: {
    popcorn: ['f_cracker', 0.55, 1.4], 'banh-xeo': ['el_fire', 0.7, 1.35], phin: ['f_steam', 0.55, 1.5], 'tok-tok': ['f_wood', 1, 0.9], broth: ['f_steam', 0.66, 1.1], 'chicken-claw': ['ui_snap', 0.75, 1.45], pearls: ['f_water', 0.66, 1.5], stink: ['f_goo', 0.55, 0.9],
    monochord: ['heal', 0.5, 0.75], 'rice-drum': ['f_drum', 0.55, 1.25], 'bamboo-run': ['f_wood', 0.99, 1.25], gong: ['f_gong', 1, 0.75], chord: ['victory', 0.35, 1.5], 'stone-note': ['f_gong', 0.55, 1.45], 'stone-song': ['f_gong', 0.99, 1.1],
    stitch: ['ui_click', 0.7, 1.5], 'oil-drip': ['ui_click', 0.5, 0.6], vroom: ['f_motor', 0.88, 1], 'can-drop': ['f_water', 1, 1.4], 'can-stuck': ['ui_error', 0.4, 1], belt: ['f_motor', 0.55, 1.45], arcade: ['ui_levelup', 0.6, 1.4], cane: ['grind', 0.6, 0.8],
    razor: ['st_double', 0.66, 1.3], grate: ['clash_light', 0.7, 1.7], cleave: ['clash_heavy', 0.7, 1.1], 'cleave-end': ['clash_crit', 1, 0.7], mow: ['f_motor', 0.55, 1.1], durian: ['f_chomp', 0.66, 1.1], 'durian-burst': ['burst', 0.9, 0.75], 'jade-slash': ['st_double', 0.88, 1.1], 'turtle-sword': ['beast_tortoise', 0.9, 1.3],
    jar: ['f_glass', 0.55, 1.55], 'jar-smash': ['f_glass', 1, 0.8], compass: ['ui_snap', 0.4, 1.7], seal: ['f_paper', 0.61, 0.8], 'seal-lock': ['shield_up', 0.9, 0.65], vault: ['clash_heavy', 0.6, 0.65], 'money-bag': ['f_coins', 0.88, 0.75], fortune: ['f_coins', 0.88, 1], hotpot: ['f_steam', 0.66, 0.9], 'hotpot-feast': ['crowd_cheer', 0.7, 1.15],
  },
};
