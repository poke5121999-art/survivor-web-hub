// Bốn dạng tiến hoá của các part trong parts2.js. perks[1..3] cộng dồn; bậc 1, 2 đẩy một hướng dựng, bậc 3 đổi cách chơi.
// Trạng thái riêng của khả năng thêm nằm ở c.part.p1 / p2 / p3 để không đụng mem, last, n của part gốc.
import { PART } from './part-ref.js'; // chỉ dùng trong hàm, lúc chạy trận hoặc lượt chơi
const F = (names, ...perks) => ({ names: names.split('|'), perks: [null, ...perks] });
const on = (text, o) => ({ text, on: o }), run = (text, r) => ({ text, run: r });
const L = (c) => c.left(), RR = (c) => c.right();
const beside = (c, f) => { const a = L(c), b = RR(c); return !!((a && a !== c.part && f(a)) || (b && b !== c.part && f(b))); };
const near = (c, tag) => beside(c, (p) => c.is(p, tag));
const empty = (c) => { let n = 0; for (const s of c.me.sectors) if (!s) n++; return n; };
const ringOf = (t) => t.parts.filter((p) => p.slot === 'ring');
/** Cung nằm đối diện tâm món này. */
const across = (c) => { const p = c.part.host || c.part; return p.at < 0 ? null : c.me.sectors[(p.at + Math.floor(p.size / 2) + 3) % 6]; };
const every = (c, k, s) => { if (c.time - (c.part[k] ?? -99) < s) return false; c.part[k] = c.time; return true; };
const up = (c, k = 'p3') => (c.part[k] = (c.part[k] || 0) + 1);
const tagged = (r, tag) => r.all().filter((x) => PART[x.it.id].tags.includes(tag)).length;
const bothSides = (c, k) => { for (const p of new Set([L(c), RR(c)])) if (p && p !== c.part) c.trigger(p, k); };
const vanish = (c) => { if (up(c) % 3 === 0) { c.ghost(1); c.part.p3b = 1; } };

export const FORMS_C = {
  // ───── Lửa
  'than-to-ong': F('Than Tổ Ong|Than Kíp Lê|Bếp Than Đỏ Rực|Lò Than Trăm Viên',
    on('Kề bên một part hệ Lửa: vào trận Nung ngay 5.', { launch(c) { if (beside(c, (p) => p.def.el === 'lua')) c.burn(5); } }),
    on('Nung trên đối thủ từ 20 trở lên: mỗi giây bào của nó 0,6% sức quay.', { tick(c) { if (c.foe.burn >= 20) c.drainOnly(0.6); } }),
    on('Cứ lần gây Nung thứ năm thì nổ lò: gây sát thương bằng nửa số Nung đang cháy, lửa vẫn còn nguyên.', { youBurn(c) { if (up(c) % 5 === 0) { c.dmg(c.foe.burn * 0.5); c.fx('honeycoal'); } } })),
  'phao-hoa': F('Pháo Hoa Tầm Cao|Pháo Hoa Giàn|Pháo Hoa Bến Cảng|Đại Tiệc Pháo Hoa',
    on('Part Nổ kề bên ra đòn: quả kế tiếp lên nòng nhanh 0,8 giây.', { fired(c, v, h) { if (h.p !== c.part && c.is(h.p, 'no') && c.adjacent(h.p)) c.part.cdT += 0.8; } }),
    on('Có món khảm trong giàn: mỗi lần khai hoả Nung thêm 6.', { cd(c) { if (c.part.inlays?.length) c.burn(6); } }),
    on('Cứ lần khai hoả thứ ba thì bắn cả giàn: thêm 4 quả nối đuôi, mỗi quả gây bằng 35% quả chính.', { cd(c, v) { if (up(c) % 3 === 0) for (let i = 1; i <= 4; i++) c.shot('rocket', () => { c.dmg(v.dmg * 0.35); if (i === 4) c.fx('firework'); }, i * 0.14); } })),
  'den-troi': F('Đèn Trời|Đèn Trời Đôi|Đèn Hoa Đăng|Đêm Ngàn Đèn',
    on('Đối thủ bị hất lên: Nung 3.', { foeLift(c) { c.burn(3); } }),
    run('Thắng một trận: mỗi part Cổ Vật đang có cho 1 vàng (tối đa 3).', { won(r) { r.gain({ gold: Math.min(3, tagged(r, 'co')) }); } }),
    on('Đối thủ rơi xuống sàn: cả trời đèn sà theo, Nung đang có bùng lên gấp rưỡi (3 giây một lần).', { foeLand(c) { if (c.foe.burn > 1 && every(c, 'p3', 3)) { c.foe.burn *= 1.5; c.fx('sky-lantern'); } } })),
  'duoc-te': F('Đuốc Tế|Đuốc Tế Sân Đình|Đuốc Thần Nông|Lửa Thiêng Không Tắt',
    on('Khoá dưới một nửa: đánh trúng Nung thêm 4.', { hit(c) { if (c.me.lock < c.me.lockMax * 0.5) c.burn(4); } }),
    on('Mỗi cung còn trống trên vòng: mọi đòn mạnh hơn 6%.', { init(c) { c.stat('atk', empty(c) * 0.06); } }),
    on('Lần đầu sắp bung: ôm lửa đứng dậy với 15% khoá, Nung đối thủ 25, nhưng mất nửa sức quay.', { burst(c) { if (c.part.p3) return false; c.part.p3 = 1; c.me.lock = c.me.lockMax * 0.15; c.me.spin *= 0.5; c.burn(25); c.ghost(0.6); c.fx('torch-rite'); return true; } })),

  // ───── Sét
  'ac-quy': F('Ắc Quy|Ắc Quy Đôi|Ắc Quy Xe Tải|Trạm Điện Bỏ Túi',
    on('Kề bên một part Máy: vào trận có sẵn 6 Tích điện.', { launch(c) { if (near(c, 'may')) c.charge(6); } }),
    on('Mỗi lần được Tích điện: hai part kề bên hồi chiêu nhanh 0,25 giây.', { youCharge(c) { c.hasteAdj(0.25); } }),
    on('Bình đầy thì tự phóng: xả sạch, mỗi Tích điện gây 3 sát thương và Choáng 0,6 giây.', { tick(c) { const n = c.me.charge; if (n >= c.me.chargeMax) { c.charge(-n); c.bolt(() => { c.dmg(n * 3); c.stun(0.6); }); c.fx('storm-eye'); } } })),
  'mat-bao': F('Mắt Bão|Mắt Bão Cấp Tám|Mắt Siêu Bão|Con Mắt Của Trời',
    on('Part vòng bên phải ra đòn: Tích điện 1.', { fired(c, v, h) { if (h.p !== c.part && h.p === RR(c)) c.charge(1); } }),
    on('Đánh trúng đối thủ đang Choáng: bồi thêm một nhát chí mạng bằng nửa sức.', { hit(c, v) { if (c.foe.stun > 0) c.dmg(v.dmg * 0.5, { crit: true, delay: 0.1 }); } }),
    on('Cứ 5 lần chí mạng thì mở mắt: Choáng đối thủ 1,2 giây, mọi part Máy hồi chiêu xong ngay.', { youCrit(c) { if (up(c) % 5 === 0) { c.stun(1.2); for (const p of c.me.parts) if (p.cd && c.is(p, 'may')) p.cdT = p.cd; c.fx('storm-eye'); } } })),
  'cau-dao': F('Cầu Dao|Cầu Dao Đôi|Cầu Dao Tổng|Trạm Biến Áp',
    on('Vào trận: hai part kề bên đã hồi sẵn 2 giây.', { launch(c) { c.hasteAdj(2); } }),
    run('Mỗi khi ghép được một món lên bậc: tiền công đấu dây, +2 vàng.', { upgraded(r) { r.gain({ gold: 2 }); } }),
    on('Làm Choáng thì sập cả hai cầu: hai part kề bên ra đòn ngay ở 70% sức (2 giây một lần).', { youStun(c) { if (every(c, 'p3', 2)) { bothSides(c, 0.7); c.fx('breaker'); } } })),

  // ───── Gió
  'du-luon': F('Dù Lượn|Dù Lượn Hai Tầng|Dù Lượn Vách Núi|Phi Đội Dù Lượn',
    on('Đối thủ bị hất lên: +4 Nộ.', { foeLift(c) { c.energy(4); } }),
    on('Vòng không có món 3 cung: né 7% đòn.', { init(c) { if (!ringOf(c.me).some((p) => p.size > 2)) c.stat('evade', 0.07); } }),
    on('Mỗi lần đối thủ rơi, cú rơi sau đau thêm 40%, cộng mãi tới hết trận.', { foeLand(c, v) { const n = up(c) - 1; if (n) c.dmg(v.dmg * 0.4 * n); } })),
  'chuong-gio': F('Chuông Gió|Chuông Gió Bảy Ống|Chuông Gió Đầu Hồi|Dàn Chuông Đón Bão',
    on('Hai bên đều là part Nhạc: mỗi tiếng leng keng giúp cả hai hồi chiêu nhanh 0,4 giây.', { fired(c, v, h) { const a = L(c), b = RR(c); if (h.p !== c.part && a && b && a !== b && c.is(a, 'nhac') && c.is(b, 'nhac') && c.adjacent(h.p)) c.hasteAdj(0.4); } }),
    run('Cứ 3 lần đổi hàng ở sạp thì chuông reo gọi khách: +2 vàng.', { reroll(r, item) { item.n = (item.n || 0) + 1; if (item.n % 3 === 0) r.gain({ gold: 2 }); } }),
    on('Đủ 10 tiếng leng keng thì nổi bão: đẩy mạnh đối thủ, mọi part hệ Gió khác trên vòng ra đòn ngay.', { fired(c, v, h) { if (h.p === c.part || !c.adjacent(h.p) || up(c) % 10) return; c.push(1.5); for (const p of c.me.parts) if (p !== c.part && p.slot === 'ring' && p.def.el === 'gio') c.trigger(p, 0.8); c.fx('chime'); } })),
  'bao-kim': F('Bão Kim|Bão Kim Nhím|Bão Kim Vạn Mũi|Nhím Thép Nổi Giận',
    on('Bị đánh vào cung này: xù lông, tích thêm 2 kim.', { struck(c) { c.part.mem += 2; } }),
    on('Mỗi món 1 cung trên vòng: vào trận có sẵn 2 kim.', { launch(c) { c.part.mem += ringOf(c.me).filter((p) => p.size === 1).length * 2; } }),
    on('Mỗi loạt phóng xong thì loạt sau cần ít hơn 1 kim (ít nhất còn 5).', { dealt(c, v) { if (c.part.mem === 0) c.part.mem = c.part.p3 = Math.min(v.n - 5, (c.part.p3 || 0) + 1); } })),

  // ───── Đất
  'chay-gia': F('Chày Giã Gạo|Chày Đá Vùng Cao|Chày Đôi Giã Cốm|Cối Thần Giã Núi',
    on('Kề bên một part Đồ Ăn: mỗi lần nện vá 4 khoá.', { hit(c) { if (near(c, 'an')) c.repair(4); } }),
    on('Có món khảm trong cối: mỗi lần nện nhận thêm 8 Giáp.', { hit(c) { if (c.part.inlays?.length) c.shield(8); } }),
    on('Cứ lần nện thứ tư thì dốc cả cối: tiêu một nửa Giáp, gây sát thương bằng 120% số Giáp vừa tiêu.', { hit(c) { if (up(c) % 4 === 0 && c.me.shield > 1) { const n = c.me.shield / 2; c.me.shield -= n; c.dmg(n * 1.2); c.fx('pestle'); } } })),
  'sung-trau': F('Sừng Trâu|Sừng Trâu Mộng|Sừng Trâu Bịt Đồng|Trâu Đầu Đàn',
    on('Kề bên một món từ 2 cung trở lên: vào trận có 12 Giáp.', { launch(c) { if (beside(c, (p) => p.size > 1)) c.shield(12); } }),
    on('Bị hất ra sát vành: quay đầu húc lại ngay, +5 Nộ.', { nearRim(c) { if (every(c, 'p2', 1)) { c.dash(1.2); c.energy(5); } } }),
    on('Nộ từ 60 trở lên: mỗi lần phản đòn húc bồi thêm 60% và đẩy lùi. Giữ Nộ càng lâu càng lợi.', { youReflect(c, v, h) { if (c.me.energy >= 60) { c.dmg(h.n * 0.6); c.push(0.7); c.fx('buffalo'); } } })),
  'ta-xich': F('Quả Tạ Xích|Quả Tạ Gai|Quả Tạ Kéo Cổng|Quả Tạ Thiên Lao',
    on('Đánh trúng khi đang có Giáp: nặng thêm 2% tới hết trận (tối đa 10 lần).', { hit(c) { if (c.me.shield > 0 && (c.part.p1 || 0) < 10) { up(c, 'p1'); c.stat('mass', 0.02); } } }),
    on('Cung đối diện để trống: cú nặng mạnh hơn 40%.', { init(c) { if (!across(c)) c.stat('heavy', 0.4); } }),
    on('Cú nặng trúng cung này: xích đối thủ lại, chậm 40% trong 2 giây và mỗi giây bị kéo về phía mình.', { heavy(c) { if (c.mine) { c.slow(0.4, 2); c.part.p3 = 2; } }, tick(c) { if (c.part.p3 > 0) { c.part.p3--; c.pull(0.9); c.fx('chain-ball'); } } })),

  // ───── Ám
  'moi-cau-hon': F('Mồi Câu Hồn|Mồi Câu Đôi|Mồi Câu Đèn Lồng|Mồi Câu Chúa Quỷ',
    on('Part vòng bên trái là hệ Ám: đánh trúng hút thêm 0,7% sức quay.', { hit(c) { const p = L(c); if (p && p !== c.part && p.def.el === 'am') c.drain(0.7); } }),
    run('Thắng một trận: câu được cá lớn, món này bán đắt thêm 2 vàng (tối đa 12).', { won(r, item) { item.val = Math.min(12, (item.val || 0) + 2); } }),
    on('Đối thủ còn dưới 35% sức quay: mỗi lần hút, giật luôn 2% khoá tối đa của nó (nửa giây một lần).', { youDrain(c) { if (c.foe.spin < 35 && every(c, 'p3', 0.5)) { c.dmg(c.foe.lockMax * 0.02); c.fx('soul-hook'); } } })),
  'bong-doi': F('Bóng Đôi|Bóng Đôi Đêm Rằm|Bóng Đôi Nhật Thực|Bóng Đôi Vô Ảnh',
    on('Part vòng bên phải to từ 2 cung trở lên: né thêm 5%.', { init(c) { if (RR(c) !== c.part && RR(c)?.size > 1) c.stat('evade', 0.05); } }),
    on('Mỗi lần né: hút 1,2% sức quay.', { evaded(c) { c.drain(1.2); } }),
    on('Cứ né hoặc chặn lần thứ ba: tan vào bóng 1 giây, cú va đầu tiên khi hiện ra gây thêm 45.', { evaded: vanish, blocked: vanish, clash(c) { if (c.part.p3b) { c.part.p3b = 0; c.dmg(45); c.fx('shadow-twin'); } } })),
  'nhen-giang': F('Nhện Giăng Tơ|Nhện Hùm|Nhện Chúa Áo Gấm|Nhện Tinh Nghìn Tơ',
    on('Kề bên một part Thú: đánh trúng cắn thêm Độc 4.', { hit(c) { if (near(c, 'thu')) c.poison(4); } }),
    on('Làm đối thủ Choáng thì quấn tơ luôn: chậm 30% trong 3 giây.', { youStun(c) { c.slow(0.3, 3); c.fx('web'); } }),
    on('Đối thủ còn dính chậm: part kề bên ra đòn thì đánh thêm một nhát bằng 35%.', { fired(c, v, h) { if (h.p !== c.part && c.foe.slow > 0 && c.adjacent(h.p)) c.trigger(h.p, 0.35); } })),

  // ───── Thép
  'so-no': F('Sổ Nợ|Sổ Nợ Bìa Da|Sổ Nợ Gối Đầu|Sổ Nợ Thiên Tào',
    run('Đầu ngày đang giữ từ 10 vàng trở lên: +1 vàng tiền lãi.', { dayStart(r) { if (r.s.gold >= 10) r.gain({ gold: 1 }); } }),
    on('Kề bên một part Cổ Vật: đánh trúng cầm đồ, gây thêm 8.', { hit(c) { if (near(c, 'co')) c.dmg(8); } }),
    on('Ba lần đánh trúng đầu tiên là siết nợ: mỗi 10 vàng đang giữ lấy thêm 2% khoá tối đa của đối thủ (tính tối đa 30 vàng).', { hit(c) { if ((c.part.p3 || 0) < 3) { up(c); c.dmg(c.foe.lockMax * 0.02 * Math.floor(Math.min(30, c.me.purse) / 10)); } } })),
  'banh-mi': F('Bánh Mì Đặc Biệt|Bánh Mì Thập Cẩm|Bánh Mì Cháy Cạnh|Ổ Bánh Mì Khổng Lồ',
    run('Mỗi khi mua thêm một món Đồ Ăn khác: ổ này lớn thêm 3 vĩnh viễn.', { anyBought(r, item, v, x) { if (x.it && x.it !== item && PART[x.it.id].tags.includes('an')) item.grow = (item.grow || 0) + 3; } }),
    on('Đánh trúng: cắn một miếng, vá 4 khoá cộng một phần tư số đã lớn.', { hit(c) { c.repair(4 + (c.part.grow || 0) * 0.25); } }),
    on('Hai part kề bên ra đòn thì ném kèm một khúc bánh: gây sát thương bằng nửa số đã lớn.', { fired(c, v, h) { if (h.p !== c.part && c.part.grow > 0 && c.adjacent(h.p)) { c.dmg(c.part.grow * 0.5); c.fx('banh-mi'); } } })),
  'noi-pho': F('Nồi Phở Gia Truyền|Nồi Phở Tái Nạm|Nồi Phở Ba Đời|Nồi Phở Trăm Tô',
    on('Kề bên một part Đồ Ăn: mỗi lần vá nhận thêm 6 Giáp.', { cd(c) { if (near(c, 'an')) c.shield(6); } }),
    run('Đầu ngày mở hàng sớm: +1 vàng cho mỗi part Đồ Ăn đang có (tối đa 3).', { dayStart(r) { r.gain({ gold: Math.min(3, tagged(r, 'an')) }); } }),
    on('Khoá đã đầy mà vẫn múc: hắt cả vá nước sôi vào đối thủ, gây gấp ba lượng vá và Nung 5.', { cd(c, v) { if (c.me.lock >= c.me.lockMax * 0.97) { c.dmg((v.heal + (c.part.grow || 0)) * 3); c.burn(5); } } })),
  'ken-xung-tran': F('Kèn Xung Trận|Kèn Đồng Xung Trận|Kèn Hiệu Ba Quân|Kèn Rung Thành Ải',
    on('Vào trận: +4 Nộ cho mỗi part Nhạc trên con quay.', { launch(c) { c.energy(c.count('nhac') * 4); } }),
    on('Có món khảm trong kèn: mỗi hồi kèn thổi lùi đối thủ.', { cd(c) { if (c.part.inlays?.length) c.push(1.1); } }),
    on('Cứ hồi kèn thứ ba là tổng tấn công: mọi part Nhạc khác trên vòng ra đòn ngay ở 80% sức.', { cd(c) { if (up(c) % 3 === 0) for (const p of c.me.parts) if (p !== c.part && p.slot === 'ring' && c.is(p, 'nhac')) c.trigger(p, 0.8); } })),
  'phach-tre': F('Phách Tre|Phách Tre Đồng Tiền|Phách Tre Song Loan|Phách Tre Cầm Trịch',
    on('Cung hai bên đều có part: mỗi nhịp gõ nhận 6 Giáp.', { fired(c, v, h) { if (h.p !== c.part && c.part.mem % 3 === 0 && L(c) && RR(c)) c.shield(6); } }),
    run('Thua một trận: hát rong gỡ gạc, +3 vàng.', { lost(r) { r.gain({ gold: 3 }); } }),
    on('Cứ nhịp thứ ba thì cầm trịch cả dàn: part bên trái rồi part bên phải ra đòn ngay.', { fired(c, v, h) { if (h.p !== c.part && c.part.mem % 9 === 0) bothSides(c, 0.8); } })),
  'banh-da': F('Bánh Đà|Bánh Đà Tàu Hoả|Bánh Đà Nhà Máy|Bánh Đà Vĩnh Cửu',
    on('Kề bên một part Máy: hao sức quay chậm hơn 10%.', { init(c) { if (near(c, 'may')) c.stat('decay', -0.1); } }),
    on('Mỗi món khảm trong bánh đà: đánh trúng hồi 1,2% sức quay.', { hit(c) { const n = c.part.inlays?.length || 0; if (n) c.spin(1.2 * n); } }),
    on('Còn quay trên 85%: mỗi giây văng một vành thép, gây 10 cộng thêm 1 cho mỗi 1% vượt mốc.', { tick(c) { if (c.me.spin > 85) { c.dmg(10 + c.me.spin - 85); c.fx('flywheel'); } } })),
  'doc-co-kiem': F('Độc Cô Kiếm|Độc Cô Trọng Kiếm|Độc Cô Vô Phong|Độc Cô Tuyệt Kiếm',
    on('Là part vòng duy nhất: vào trận có 25 Giáp.', { launch(c) { if (c.part.solo) c.shield(25); } }),
    on('Đối thủ đeo nhiều part vòng hơn bạn: mỗi món chênh lệch làm mọi đòn mạnh hơn 6%.', { init(c) { c.stat('atk', Math.max(0, ringOf(c.foe).length - ringOf(c.me).length) * 0.06); } }),
    on('Cứ lần đánh trúng thứ tư là Kiếm Ý: chém thêm một nhát gấp đôi, đổi lại hao 5% sức quay.', { hit(c, v) { if (up(c) % 4 === 0) { c.dmg(v.dmg * 2 * (c.part.solo ? 1 + v.k / 100 : 1), { delay: 0.15 }); c.me.spin -= 5; c.fx('lone-sword'); } } })),
  'can-can': F('Cán Cân Công Lý|Cán Cân Tiểu Ly|Cán Cân Phủ Bao Công|Cán Cân Trời Đất',
    on('Hai part kề bên to bằng nhau: chí mạng +8%.', { init(c) { const a = L(c), b = RR(c); if (a && b && a !== b && a.size === b.size) c.stat('crit', 8); } }),
    run('Bán một món khác: cân đủ già, +1 vàng (mỗi ngày tối đa 2 lần).', { anySold(r, item, v, x) { if (x.it === item) return; if (item.d !== r.s.day) { item.d = r.s.day; item.n = 0; } if (item.n < 2) { item.n++; r.gain({ gold: 1 }); } } }),
    on('Khoá của bạn (tính theo phần trăm) thấp hơn đối thủ: mỗi giây chuyển 1,2% khoá của nó sang cho bạn.', { tick(c) { const f = c.foe, t = c.me; if (t.lock / t.lockMax < f.lock / f.lockMax) { const n = f.lockMax * 0.012; c.dmg(n); c.repair(n); if (every(c, 'p3', 3)) c.fx('scales'); } } })),

  // ───── Thân
  'bep-hong-ngoai': F('Bếp Hồng Ngoại|Bếp Hồng Ngoại Đôi|Bếp Hồng Ngoại Ba Vùng|Bếp Hồng Ngoại Nhà Hàng',
    on('Vào trận Nung 4, thêm 3 cho mỗi part Đồ Ăn trên con quay.', { launch(c) { c.burn(4 + c.count('an') * 3); } }),
    on('Mỗi món từ 2 cung trở lên trên vòng: Nung trên đối thủ tan chậm hơn 10%.', { init(c) { c.stat('burnKeep', ringOf(c.me).filter((p) => p.size > 1).length * 0.1); } }),
    on('Nung trên đối thủ vượt 40: hơi nóng nâng con quay, mỗi giây hồi 1% sức quay.', { tick(c) { if (c.foe.burn > 40) c.spin(1); } })),
  'ban-xoay-gom': F('Bàn Xoay Gốm|Bàn Xoay Làng Nghề|Bàn Xoay Tráng Men|Bàn Xoay Nghệ Nhân',
    on('Vào trận: mỗi part Cổ Vật cho 8 Giáp.', { launch(c) { const n = c.count('co'); if (n) c.shield(n * 8); } }),
    run('Đang lắp mà thắng trận: +4 khoá vĩnh viễn.', { won(r, item, v, x) { if (x.loc.zone === 'disk') r.gain({ lock: 4 }); } }),
    on('Part Cổ Vật ra đòn: nặn lại 1,5% khoá. Khoá đang đầy thì hoá thành Giáp.', { fired(c, v, h) { if (!c.is(h.p, 'co')) return; const n = c.me.lockMax * 0.015; if (c.me.lock >= c.me.lockMax) c.shield(n); else c.repair(n); } })),
  'khop-dong-ho': F('Khớp Đồng Hồ|Khớp Đồng Hồ Quả Quýt|Khớp Đồng Hồ Chuông Đôi|Khớp Đồng Hồ Thiên Văn',
    on('Chuông reo: +4 Nộ cho mỗi part Máy.', { tick(c) { if (c.part.mem && c.part.mem === c.time) c.energy(c.count('may') * 4); } }),
    on('Vòng có từ 4 món trở lên: hồi chuông đầu tiên reo sớm 5 giây.', { launch(c) { if (ringOf(c.me).length >= 4) c.part.mem = -5; } }),
    on('Cứ hồi chuông thứ hai: thời gian đứng lại, đối thủ Choáng 1,5 giây và cả dàn ra đòn thêm lượt nữa.', { tick(c) { if (c.part.mem && c.part.mem === c.time && up(c) % 2 === 0) { c.stun(1.5); c.m.later(0.6, () => c.refresh(9)); } } })),
  'mui-giac-hut': F('Mũi Giác Hút|Mũi Giác Hút Đôi|Mũi Vòi Bạch Tuộc|Mũi Chúa Bạch Tuộc',
    on('Mỗi lần kéo: hút 0,6% sức quay.', { tick(c) { if (c.part.mem % 2 === 0) c.drain(0.6); } }),
    on('Vòng không còn cung trống: mỗi lần kéo siết thêm 9 sát thương.', { tick(c) { if (c.part.mem % 2 === 0 && !empty(c)) c.dmg(9); } }),
    on('Đối thủ vừa bị kéo thì dính vòi: chậm 35% trong 1 giây, cú va kế tiếp của bạn gây thêm 30.', { tick(c) { if (c.part.mem % 2 === 0) { c.slow(0.35, 1); c.part.p3 = 1; } }, clash(c) { if (c.part.p3) { c.part.p3 = 0; c.dmg(30); } } })),
};
