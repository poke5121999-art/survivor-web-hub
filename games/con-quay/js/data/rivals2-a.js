// Quay dị thêm, nửa a: bếp, đồ ăn, đồ chơi, đồ đi học. Khuôn: docs/PACKS.md, mục Quay dị.
// Mỗi con dạy một lối. `build` + `deck` là bộ đồ nó đeo, trò riêng (`trick`) ăn khớp với lối đó. Dòng "Khắc" nói vì sao các lối trong `weak` thắng được nó.
const T = (id, name, day, trickName, trickText, trick, o) => ({ id, name, day, trickName, trickText, trick, ...o });
/** Mốc khoá: gọi fn mỗi khi khoá tụt thêm `step` phần khoá tối đa, tối đa `max` lần. */
const everyLost = (step, max, fn) => (c) => { const n = Math.min(max, Math.floor((1 - Math.max(0, c.me.lock) / c.me.lockMax) / step)); while (c.part.mem < n) { c.part.mem++; fn(c); } };

export default [
  // ───── Ngày 1
  // Khắc: Nung chảy khoá mặc nó nặng, gương nhân đôi món to, Quá Tốc và chí mạng đánh dồn trước khi bột kịp nở.
  T('banh-bao', 'Bánh Bao', 1, 'Bột Nở', 'Mỗi 3 giây nở thêm một cỡ: nặng thêm 6% và nhận 4 Giáp.', { tick(c) { if (++c.part.mem % 3 === 0) { if (c.part.mem <= 24) c.stat('mass', 0.06); c.shield(4 * c.me.scale); c.fx('tighten'); } } },
    { mass: 10, tip: 'ball', color: '#fff4e4', els: ['dat', 'thep'], build: 'nangky', deck: ['da-ong', 'mai-rua', 'ta-xich', 'bua-ta'], weak: ['thieu', 'guong', 'daquay', 'chimang'], art: 'enc-rival-steam-bun' }),
  // Khắc: Quá Tốc húc dồn dập nên trượt vài cú không sao, Choáng thì hết trôi, gai và sét khỏi cần húc trúng.
  T('vit-vang', 'Vịt Vàng', 1, 'Chít Một Cái', 'Bị đánh trúng thì kêu chít, 35% cơ hội trôi tuột qua cú kế tiếp.', { struckAny(c) { if (c.chance(35)) { c.ghost(0.55); c.fx('splash'); } } },
    { mass: 6, tip: 'semi', color: '#ffd21a', els: ['am', 'gio'], build: 'bongma', deck: ['guong-vo', 'rang-doi', 'man-suong', 'bong-doi'], weak: ['daquay', 'khoacung', 'gai', 'binhdien'], art: 'enc-rival-rubber-duck' }),
  // Khắc: gai phản từng nhát, Giáp nuốt hết nhát nhỏ, nặng thì nạo không nhúc nhích, món ăn vá lại kịp.
  T('ban-nao', 'Bàn Nạo', 1, 'Nạo Sợi', 'Mỗi cú va nạo thêm hai nhát, mỗi nhát 1,5.', { clash(c) { c.dmg(1.5 * c.me.scale, { delay: 0.08 }); c.dmg(1.5 * c.me.scale, { delay: 0.18 }); c.fx('grinder-entry'); } },
    { mass: 7, tip: 'flat', color: '#d5dde6', els: ['gio', 'thep'], build: 'ngannhat', deck: ['mong-ho', 'dinh-tan', 'luoi-cua', 'bao-kim'], weak: ['gai', 'thanhtri', 'nangky', 'quanan'], art: 'enc-rival-grater' }),

  // ───── Ngày 2
  // Khắc: Choáng thì ấm nguội, Tự Thiêu bị đốt càng hăng, đá văng thì khỏi chờ sôi, hai bên cùng đốt thì ấm nhẹ cháy trước.
  T('am-sieu-toc', 'Ấm Siêu Tốc', 2, 'Reo Còi', 'Cháy trên bạn chạm 10 thì ấm reo: Choáng 0,6 giây, gây 10 sát thương. Nghỉ 5 giây rồi reo tiếp.', { tick(c) { if (c.foe.burn >= 10 && c.time - (c.part.last ?? -9) >= 5) { c.part.last = c.time; c.stun(0.6); c.dmg(10 * c.me.scale); c.fx('steam'); } } },
    { mass: 9, tip: 'semi', color: '#e2372b', els: ['lua'], build: 'thieu', deck: ['nanh-than', 'than-to-ong', 'long-vu-ruc', 'den-troi', 'lo-ren'], weak: ['khoacung', 'tuthieu', 'vangsan', 'thieu'], art: 'enc-rival-kettle' }),
  // Khắc: Choáng thì ít va nên lon không được lắc, đá nặng lon tông không nhúc nhích, Giáp đỡ trọn cú bật, gai làm lon móp trước.
  T('lon-nuoc-ngot', 'Lon Nước Ngọt', 2, 'Lắc Rồi Bật', 'Mỗi cú va là một lần lắc. Đủ 6 lần thì bật nắp: phóng thẳng vào bạn, gây 18 sát thương.', { clash(c) { if (++c.part.mem >= 6) { c.part.mem = 0; c.dash(1.5); c.dmg(18 * c.me.scale, { delay: 0.2 }); c.fx('splash'); } } },
    { mass: 7, tip: 'flat', color: '#d81f2e', els: ['lua', 'gio'], build: 'phao', deck: ['banh-phao', 'da-lua', 'phao-hoa', 'canh-nang'], weak: ['khoacung', 'nangky', 'thanhtri', 'gai'], art: 'enc-rival-soda-can' }),
  // Khắc: lửa và sét bào nhanh hơn nó ăn, Quá Tốc kết trận sớm, hút cạn sức quay thì khoá đầy cũng gục.
  T('banh-mi-thit', 'Bánh Mì Thịt', 2, 'Thêm Miếng Nữa', 'Mỗi 4 giây ăn một miếng: hồi 4% khoá, đòn mạnh thêm 5%.', { cd(c) { c.repair(c.me.lockMax * 0.04); c.stat('atk', 0.05); c.fx('tighten'); } },
    { mass: 9, tip: 'semi', cd: 4, color: '#d98a34', els: ['thep'], build: 'quanan', deck: ['banh-mi', 'keo-deo', 'noi-pho', 'can-can'], weak: ['thieu', 'binhdien', 'daquay', 'hutmau'], art: 'enc-rival-banh-mi' }),
  // Khắc: nhát nhỏ bào bút nhẹ rất mau, hất lên thì nó chém hụt, có đồ ăn thì chờ bút tự mòn, bóng ma né cú chí mạng.
  T('but-chi', 'Bút Chì', 2, 'Vót Nhọn', 'Vào trận đã nhọn: chí mạng +12%. Mỗi 3 giây vót thêm 9%, nhưng bút mòn mất 1% khoá.', { init(c) { c.stat('crit', 12); }, tick(c) { if (++c.part.mem % 3 === 0 && c.part.mem <= 30) { c.stat('crit', 9); c.hurtSelf(c.me.lockMax * 0.01); c.fx('rivet'); } } },
    { mass: 6, tip: 'sharp', color: '#f6b71e', els: ['set', 'thep'], build: 'chimang', deck: ['dao-xung', 'ac-quy', 'mat-bao', 'mong-ho', 'bao-kim'], weak: ['ngannhat', 'tunghung', 'quanan', 'bongma'], art: 'enc-rival-pencil' }),

  // ───── Ngày 3
  // Khắc: nặng thì rơi đỡ văng, Choáng làm trễ nhịp đảo, pháo gặp chảo nóng thì nổ đã tay, có đồ ăn thì vá lại sau mỗi cú rơi.
  T('chao-ran', 'Chảo Rán', 3, 'Đảo Chảo', 'Mỗi 5 giây xúc bạn bay lên, rơi xuống chịu 9.', { cd(c) { c.lift(1.15); c.onFoeLand(9 * c.me.scale); c.fx('upper'); } },
    { mass: 13, tip: 'semi', cd: 5, color: '#33363c', els: ['gio', 'thep'], build: 'tunghung', deck: ['canh-nang', 'du-luon', 'sao-dieu', 'bua-ta', 'den-troi'], weak: ['nangky', 'khoacung', 'phao', 'quanan'], art: 'enc-rival-frying-pan' }),
  // Khắc: nặng thì lì được cơn cay, hút cạn và đá văng không đụng tới khoá nên nó khỏi xịt, Quá Tốc hạ nó trước khi ngấm.
  T('tuong-ot', 'Tương Ớt', 3, 'Cay Xé Lưỡi', 'Cứ mất 12% khoá là xịt một phát: gây 5 sát thương, 9 Cháy lên bạn.', { click: everyLost(0.12, 7, (c) => { c.dmg(5 * c.me.scale); c.burn(9 * c.me.scale); c.fx('ember-bite'); }) },
    { mass: 11, tip: 'flat', color: '#e01a10', els: ['lua'], build: 'tuthieu', deck: ['nanh-than', 'oc-long', 'duoc-te', 'cau-chi', 'canh-phuong'], weak: ['nangky', 'hutmau', 'vangsan', 'daquay'], art: 'enc-rival-chili-sauce' }),
  // Khắc: Quá Tốc dư sức quay, bóng ma làm nó hút không khí, pháo và Độc Cô đánh nổ khoá trước khi cạn.
  T('tra-sua', 'Trà Sữa', 3, 'Ống Hút To', 'Mỗi 3 giây rút một hơi: hút 2,5% sức quay. Sức quay bạn dưới 40% thì hút gấp đôi.', { cd(c) { c.drain(c.foe.spin < 40 ? 5 : 2.5); c.fx('bat-bite'); } },
    { mass: 9, tip: 'sharp', cd: 3, color: '#c99a6b', els: ['am'], build: 'hutmau', deck: ['rang-doi', 'moi-cau-hon', 'cao-su-den', 'mat-na-tuong'], weak: ['daquay', 'bongma', 'phao', 'docco'], art: 'enc-rival-bubble-tea' }),
  // Khắc: nặng thì quăng không đi, gai đón lúc nó kéo lại, Choáng giữa chừng là đứt dây.
  T('yo-yo', 'Yo-yo', 3, 'Quăng Ra Giật Về', 'Mỗi 4,5 giây đẩy bạn ra vành, nửa giây sau giật ngược về và gây 8 sát thương.', { cd(c) { c.push(1.3); c.fx('gust'); c.m.later(0.55, () => { c.pull(1.5); c.dmg(8 * c.me.scale, { delay: 0.2 }); c.fx('skid'); }); } },
    { mass: 8, tip: 'flat', cd: 4.5, color: '#1c6fe0', els: ['gio'], build: 'vangsan', deck: ['chong-chong', 'quat-ba-tieu', 'chuong-gio', 'sao-dieu'], weak: ['nangky', 'gai', 'khoacung', 'thanhtri'], art: 'enc-rival-yoyo' }),

  // ───── Ngày 4
  // Khắc: đốt, phóng điện, gõ nhạc đều không cần húc vào lông; đá văng chỉ cần đúng một cú.
  T('chom-chom', 'Chôm Chôm', 4, 'Lông Quấn', 'Bị đánh thì lông đâm lại 6, một nửa số lần còn quấn chặt: bạn chậm 30% trong 1,5 giây.', { struckAny(c) { c.dmg(6 * c.me.scale); if (c.chance(50)) { c.slow(0.3, 1.5); c.fx('root'); } } },
    { mass: 10, tip: 'ball', color: '#d4202c', els: ['dat', 'am'], build: 'gai', deck: ['coc-bach-dang', 'sung-trau', 'nhen-giang', 'trong-dong'], weak: ['thieu', 'binhdien', 'dannhac', 'vangsan'], art: 'enc-rival-rambutan' }),
  // Khắc: kem trơn nên đẩy một phát là trôi, nhạc và sét không bao giờ hụt, Quá Tốc thắng trước khi nó chảy hết.
  T('kem-oc-que', 'Kem Ốc Quế', 4, 'Tan Chảy', 'Mỗi 2 giây chảy thêm: né +4% đòn, tối đa 32%. Né được thì kem dính vào bạn, chậm 25%.', { tick(c) { if (++c.part.mem % 2 === 0 && c.part.mem <= 16) c.stat('evade', 0.04); }, evaded(c) { c.slow(0.25, 1.2); c.fx('jelly'); } },
    { mass: 8, tip: 'ice', color: '#ff9fc4', els: ['am'], build: 'bongma', deck: ['man-suong', 'guong-vo', 'bong-doi', 'mat-na-tuong'], weak: ['vangsan', 'dannhac', 'daquay', 'binhdien'], art: 'enc-rival-ice-cream' }),
  // Khắc: Giáp che trận mưa xu, đánh nhanh thì bụng heo còn rỗng, Tự Thiêu ăn xu càng hăng, hút cạn thì heo không kịp vỡ.
  T('heo-dat', 'Heo Đất', 4, 'Nuôi Rồi Đập', 'Mỗi cú va bỏ bụng 1 xu, tối đa 14. Khoá còn dưới nửa thì vỡ bụng: mỗi xu bắn ra gây 4 sát thương.', { clash(c) { if (!c.part.done && c.part.mem < 14) { c.part.mem++; c.me.purse++; if (c.part.mem % 3 === 0) c.fx('coin'); } }, click(c) { if (!c.part.done && c.me.lock < c.me.lockMax / 2) { c.part.done = 1; for (let i = 0; i < c.part.mem; i++) c.dmg(4 * c.me.scale, { delay: 0.05 + 0.05 * i }); c.fx('coin-tap'); } } },
    { mass: 11, tip: 'ball', color: '#e8431f', els: ['thep'], build: 'chusotien', deck: ['so-no', 'dong-xu-co', 'can-can', 'keo-deo'], weak: ['thanhtri', 'ngannhat', 'tuthieu', 'hutmau'], art: 'enc-rival-piggy-bank' }),
  // Khắc: những lối không sống nhờ hồi chiêu: chém tay, hất tung, một thanh kiếm, càng quay càng mạnh.
  T('cuc-tay', 'Cục Tẩy', 4, 'Xoá Trắng', 'Mỗi 5 giây tẩy một vệt: mọi món đang hồi chiêu của bạn đếm lại từ đầu, bay 40% Giáp, chịu 9.', { cd(c) { for (const p of c.foe.parts) if (p.cd) p.cdT = 0; c.foe.shield *= 0.6; c.dmg(9 * c.me.scale); c.fx('rubber-grind'); } },
    { mass: 9, tip: 'rubber', cd: 5, color: '#ff8fa8', els: ['set', 'thep'], build: 'khoacung', deck: ['mat-bao', 'cau-dao', 'nhen-giang', 'cau-chi'], weak: ['ngannhat', 'tunghung', 'docco', 'daquay'], art: 'enc-rival-eraser' }),

  // ───── Ngày 5
  // Khắc: gai phản cú lao vào, Giáp dày xay không thủng, Tự Thiêu bị xay càng hăng, nặng thì xay ì.
  T('may-xay', 'Máy Xay Sinh Tố', 5, 'Bật Nấc Ba', 'Mỗi 7 giây lao vào xay liền sáu nhát, mỗi nhát 3,5.', { cd(c) { c.dash(1.2); for (let i = 0; i < 6; i++) c.dmg(3.5 * c.me.scale, { delay: 0.3 + i * 0.13 }); c.fx('saw'); } },
    { mass: 13, tip: 'flat', cd: 7, color: '#6fd23a', els: ['gio', 'thep'], build: 'ngannhat', deck: ['luoi-cua', 'bao-kim', 'dinh-tan', 'mong-ho'], weak: ['gai', 'thanhtri', 'tuthieu', 'nangky'], art: 'enc-rival-blender' }),
  // Khắc: lửa cháy hoài thì ráp không kịp, hút sức quay khỏi cần phá khoá, gương nện búa hai lần, có tiền thì đập một phát sập.
  T('gach-xep', 'Lâu Đài Xếp Hình', 5, 'Ráp Thêm Tầng', 'Mỗi lần nhận Giáp thì ráp thêm một viên: khoá tối đa +2%, tối đa 12 viên.', { gotShield(c) { if (c.part.mem < 12) { c.part.mem++; c.maxLock(Math.round(c.me.lockMax * 0.02)); c.fx('ratchet'); } } },
    { mass: 13, tip: 'semi', color: '#e02a22', els: ['dat'], build: 'thanhtri', deck: ['mai-rua', 'chay-gia', 'da-ong', 'gach-bat-trang'], weak: ['thieu', 'hutmau', 'guong', 'chusotien'], art: 'enc-rival-toy-bricks' }),
  // Khắc: Choáng cho tắt tiếng, pháo nổ át tiếng trống, đánh to trước khi cả dàn vào nhịp.
  T('trong-boi', 'Trống Bỏi', 5, 'Tung Tung Cắc', 'Món nào của nó ra đòn thì hai hạt cũng gõ theo: gây 3,5 sát thương.', { fired(c) { c.dmg(3.5 * c.me.scale, { delay: 0.1 }); if (++c.part.mem % 4 === 1) c.fx('beat'); } },
    { mass: 9, tip: 'semi', color: '#e2352c', els: ['thep', 'gio'], build: 'dannhac', deck: ['phach-tre', 'ken-xung-tran', 'chuong-gio', 'sao-dieu', 'trong-dong'], weak: ['khoacung', 'phao', 'chimang', 'docco'], art: 'enc-rival-rattle-drum' }),
  // Trùm ngày 5. Khắc: bông bắt lửa, bám dai cũng bị hút cạn, né thì ôm hụt, nợ càng nhiều đánh càng đau.
  T('gau-bong', 'Gấu Bông Khổng Lồ', 5, 'Ôm Một Cái Nào', 'Mỗi 5 giây kéo bạn vào lòng ôm chặt: chậm 60% trong 1,2 giây, gây 9 sát thương, nó nhận 11 Giáp.', { cd(c) { c.pull(2); c.slow(0.6, 1.2); c.dmg(9 * c.me.scale, { delay: 0.35 }); c.shield(11 * c.me.scale); c.fx('thud'); } },
    { boss: 1, mass: 20, tip: 'ball', cd: 5, color: '#a5682f', els: ['dat'], build: 'nangky', deck: ['ta-xich', 'mai-rua', 'da-ong', 'bua-ta'], weak: ['thieu', 'hutmau', 'bongma', 'chusotien'], art: 'enc-rival-boss-teddy' }),

  // ───── Ngày 6
  // Khắc: nhát nhỏ hạ nó trước tiếng ting thứ hai, gió đẩy cái hộp ra cửa, Choáng thì đứng đồng hồ, Tự Thiêu càng bị giật càng hăng.
  T('lo-vi-song', 'Lò Vi Sóng', 6, 'Ting!', 'Mỗi giây nạp 1 điện. Mỗi 6 giây kêu ting: gây 1,6 sát thương cho mỗi điện đang giữ, không hao điện.', { tick(c) { c.charge(1); }, cd(c) { const n = c.me.charge; if (n > 0) c.bolt(() => c.dmg(n * 1.6 * c.me.scale)); c.fx('pulse-tap'); } },
    { mass: 14, tip: 'semi', cd: 6, color: '#e9e4d8', els: ['set'], build: 'binhdien', deck: ['cuon-tesla', 'ac-quy', 'kim-thu-loi', 'nam-cham'], weak: ['ngannhat', 'vangsan', 'khoacung', 'tuthieu'], art: 'enc-rival-microwave' }),
  // Khắc: Choáng thì kẹt khớp, đánh văng khỏi cần giải, Gương soi Gương thì ai có món to hơn thắng, sét chẳng sợ búa.
  T('rubik', 'Khối Rubik', 6, 'Xoay Một Mặt', 'Mỗi 4 giây xoay một mặt: gây 4 sát thương, món to nhất nó đeo ra đòn thêm lần nữa, mạnh 60%.', { cd(c) { const b = c.biggest(); if (b) c.trigger(b, 0.6); c.dmg(4 * c.me.scale); c.fx('ratchet'); } },
    { mass: 12, tip: 'sharp', cd: 4, color: '#ffffff', els: ['am', 'thep'], build: 'guong', deck: ['guong-vo', 'bua-ta', 'banh-da'], weak: ['khoacung', 'vangsan', 'guong', 'binhdien'], art: 'enc-rival-puzzle-cube' }),
  // Khắc: né đúng nhát chém là xong, đàn gõ rải rác không cho nó canh nhịp, hất lên thì chân trụ rời sân, chém trúng gai thì tự đau.
  T('com-pa', 'Com Pa', 6, 'Khép Kín Vòng Tròn', 'Cắm chặt giữa sân, khó đẩy. Mỗi 4 giây vẽ xong một vòng: cú va kế tiếp gây thêm 18 sát thương.', { init(c) { c.stat('grip', 0.4); }, cd(c) { c.part.mem = 1; c.fx('halo'); }, clash(c) { if (c.part.mem) { c.part.mem = 0; c.dmg(18 * c.me.scale); c.fx('combo-slash'); } } },
    { mass: 11, tip: 'sharp', cd: 4, color: '#b9c6d6', els: ['thep'], build: 'docco', deck: ['doc-co-kiem'], solo: 1, weak: ['bongma', 'dannhac', 'tunghung', 'gai'], art: 'enc-rival-compass' }),

  // ───── Ngày 7
  // Khắc: nặng thì bắp nổ như gãi ngứa, Giáp chặn vụn bắp, hút cạn thì lò nguội, gương nhân đôi món to nên khỏi qua khúc nổ dồn.
  T('bap-rang', 'Bắp Rang Bơ', 7, 'Nổ Lách Tách', 'Mỗi giây nổ một hạt vào bạn: 3,5 sát thương. Khoá càng vơi nổ càng nhiều, tối đa 4 hạt.', { tick(c) { const n = 1 + Math.floor((1 - c.me.lock / c.me.lockMax) * 3.99); for (let i = 0; i < n; i++) c.dmg(3.5 * c.me.scale, { delay: 0.08 + i * 0.17 }); if (++c.part.mem % 3 === 0) c.fx('firecracker'); } },
    { mass: 10, tip: 'flat', color: '#ffe9b0', els: ['lua'], build: 'phao', deck: ['phao-hoa', 'banh-phao', 'da-lua', 'nanh-than'], weak: ['nangky', 'thanhtri', 'hutmau', 'guong'], art: 'enc-rival-popcorn' }),
  // Khắc: hút sức quay là rút dây cót, Choáng thì nó hụt đà, gai phản lại đúng cú to của nó, nặng thì đứng vững.
  T('robot-cot', 'Rô Bốt Dây Cót', 7, 'Lên Dây Cót', 'Mỗi 6 giây vặn khoá lưng: hồi 13% sức quay, vượt được 100%.', { cd(c) { c.spin(13, { over: 1 }); c.fx('ratchet'); } },
    { mass: 15, tip: 'flat', cd: 6, color: '#3aa0b8', els: ['thep', 'lua'], build: 'daquay', deck: ['banh-da', 'bi-sat', 'lo-xo'], weak: ['hutmau', 'khoacung', 'gai', 'nangky'], art: 'enc-rival-windup-robot' }),
  // Khắc: nặng thì thổi không đi, chọc sớm cho nổ khi còn nhỏ, gai chọc giùm bạn, pháo nổ trước bong bóng.
  T('keo-cao-su', 'Kẹo Cao Su', 7, 'Thổi Phồng', 'Mỗi giây phồng to: lực đẩy +3%, tối đa 30%. Khoá còn dưới nửa thì nổ bụp: gây 12 sát thương, hất văng bạn, rồi thổi lại từ đầu.', { tick(c) { if (c.part.mem < 10) { c.part.mem++; c.stat('knock', 0.03); } }, click(c) { if (!c.part.done && c.me.lock < c.me.lockMax / 2) { c.part.done = 1; c.push(1.7); c.dmg(12 * c.me.scale); c.stat('knock', -0.03 * c.part.mem); c.part.mem = 0; c.fx('jelly'); } } },
    { mass: 9, tip: 'semi', color: '#ff62a8', els: ['gio'], build: 'vangsan', deck: ['quat-ba-tieu', 'chong-chong', 'chuong-gio', 'canh-nang'], weak: ['nangky', 'ngannhat', 'gai', 'phao'], art: 'enc-rival-bubble-gum' }),

  // ───── Ngày 8
  // Khắc: lửa cháy tiếp sau khi nó húp, gương dồn một lèo qua mốc húp, hút cạn thì khoá đầy cũng gục, Quá Tốc đánh nhanh hơn nó nguội.
  T('to-pho', 'Tô Phở Đặc Biệt', 8, 'Húp Cạn Tô', 'Đồ Ăn của nó đã lớn sẵn. Lần đầu khoá còn dưới 45%: húp một hơi, hồi 22% khoá, bạn bị 10 Cháy.', { init(c) { for (const p of c.me.parts) if (c.is(p, 'an')) p.grow += 4 * c.me.level; }, click(c) { if (!c.part.done && c.me.lock > 0 && c.me.lock < c.me.lockMax * 0.45) { c.part.done = c.part.mem = 1; c.repair(c.me.lockMax * 0.22); c.burn(10 * c.me.scale); c.fx('splash'); } } },
    { mass: 15, tip: 'ball', color: '#e9f0fb', els: ['thep', 'lua'], build: 'quanan', deck: ['noi-pho', 'banh-mi', 'keo-deo', 'can-can'], weak: ['thieu', 'guong', 'hutmau', 'daquay'], art: 'enc-rival-pho-bowl' }),
  // Khắc: Choáng làm nó đứng kim, hút sức quay là hết pin, càng cuống đâm vào gai càng đau, hất lên trời thì cuống cũng chạy vào không khí.
  T('dong-ho-bao-thuc', 'Đồng Hồ Báo Thức', 8, 'Trễ Học Rồi', 'Mỗi 2 giây cuống thêm: chạy nhanh hơn và đánh mạnh hơn 5%, tối đa 50%.', { tick(c) { if (++c.part.mem % 2 === 0 && c.part.mem <= 20) { c.stat('atk', 0.05); c.me.haste += 0.05; c.fx(c.part.mem % 4 ? 'pulse-tap' : 'beat'); } } },
    { mass: 12, tip: 'gear', color: '#f0392b', els: ['thep', 'set'], build: 'daquay', deck: ['bi-sat', 'banh-da', 'lo-xo', 'dao-xung'], weak: ['khoacung', 'hutmau', 'gai', 'tunghung'], art: 'enc-rival-alarm-clock' }),
  // Khắc: không có Giáp cho nó thấm: bóng ma né, Quá Tốc dư quay, một nhát kiếm hay một bao tiền là rách.
  T('bot-bien', 'Bọt Biển Rửa Chén', 8, 'Thấm Sạch', 'Mỗi cú va thấm 20% Giáp của bạn sang mình và hút 0,8% sức quay.', { clash(c) { const n = c.foe.shield * 0.2; if (n > 0.5) { c.foe.shield -= n; c.shield(n); } c.drain(0.8); if (++c.part.mem % 3 === 1) c.fx('splash'); } },
    { mass: 9, tip: 'ice', color: '#f7d62a', els: ['am'], build: 'hutmau', deck: ['cao-su-den', 'moi-cau-hon', 'rang-doi', 'man-suong'], weak: ['bongma', 'daquay', 'docco', 'chusotien'], art: 'enc-rival-dish-sponge' }),
  // Trùm ngày 8. Khắc: gai không cần cử động mới ra đòn, Độc Cô và chí mạng chỉ cần một nhát lọt qua, đồ ăn thì để tủ lạnh, vá khoá giữa hai đợt lạnh.
  T('tu-lanh', 'Tủ Lạnh Ma', 8, 'Cấp Đông', 'Mỗi 6 giây phả hơi lạnh: gây 12 sát thương, Choáng 0,7 giây rồi chậm 40% trong 2,5 giây.', { cd(c) { c.stun(0.7); c.slow(0.4, 3.2); c.dmg(12 * c.me.scale); c.fx('frost'); } },
    { boss: 1, mass: 24, tip: 'semi', cd: 6, color: '#bfe6f2', els: ['set', 'am'], build: 'khoacung', deck: ['ray-dien', 'cau-dao', 'mat-bao', 'nhen-giang'], weak: ['gai', 'docco', 'chimang', 'quanan'], art: 'enc-rival-boss-fridge' }),
  // Trùm ngày 8. Khắc: hề ăn may, Độc Cô chỉ cần một nhát chắc; có đồ ăn, nặng hay né được thì cứ lì chờ hề hết trò.
  T('hop-he', 'Hộp Thằng Hề', 8, 'Ú Oà!', 'Mỗi giây có 16% cơ hội bật nắp, chưa bật thì giây sau +6%: gây 22 sát thương, Choáng 0,4 giây, hất bạn lên.', { tick(c) { c.part.mem++; if (c.chance(10 + 6 * c.part.mem)) { c.part.mem = 0; c.stun(0.4); c.dmg(22 * c.me.scale); c.lift(0.8); c.fx('spring'); } } },
    { boss: 1, mass: 17, tip: 'semi', color: '#8a35d6', els: ['set'], build: 'chimang', deck: ['mat-bao', 'dao-xung', 'ac-quy', 'bao-kim'], weak: ['docco', 'quanan', 'nangky', 'bongma'], art: 'enc-rival-boss-jack-box' }),

  // ───── Ngày 9
  // Khắc: hất lên hay đẩy ra xa thì đếm mãi không đủ năm cú, nhát nhỏ hạ nó trước dấu bằng, đốt từ xa khỏi va.
  T('may-tinh', 'Máy Tính Bỏ Túi', 9, 'Bấm Dấu Bằng', 'Cộng dồn sát thương nó gây ra. Đến cú va thứ 5 thì bấm bằng: đánh thêm 45% tổng đó.', { dealt(c, v, h) { c.part.sum = (c.part.sum || 0) + h.n; }, clash(c) { if (++c.part.mem >= 5) { c.part.mem = 0; const n = c.part.sum || 0; c.part.sum = 0; c.bolt(() => c.dmg(n * 0.45)); c.fx('pulse-cut'); } } },
    { mass: 11, tip: 'gear', color: '#3b4a5e', els: ['set'], build: 'binhdien', deck: ['cuon-tesla', 'kim-thu-loi', 'nam-cham', 'ac-quy'], weak: ['tunghung', 'ngannhat', 'thieu', 'vangsan'], art: 'enc-rival-calculator' }),
  // Khắc: gió đẩy bay cả nến lẫn bánh, hất lên thì bánh úp mặt, một nhát kiếm to thì khỏi đợi hát xong, Tự Thiêu được thắp nến càng hăng.
  T('banh-sinh-nhat', 'Bánh Sinh Nhật', 9, 'Năm Ngọn Nến', 'Mỗi 2 giây bắn một ngọn nến: gây 8 Cháy. Hết năm ngọn thì cả bánh nổ: gây 36 sát thương.', { cd(c) { if (c.part.mem >= 5) return; c.part.mem++; c.burn(8 * c.me.scale); c.fx('feather-shot'); if (c.part.mem === 5) { c.dmg(36 * c.me.scale, { delay: 0.8 }); c.fx('firecracker-last'); } } },
    { mass: 13, tip: 'semi', cd: 2, color: '#ff9ec6', els: ['lua'], build: 'thieu', deck: ['than-to-ong', 'den-troi', 'lo-ren', 'nanh-than', 'long-vu-ruc'], weak: ['vangsan', 'tunghung', 'docco', 'tuthieu'], art: 'enc-rival-birthday-cake' }),
  // Khắc: sét không cần đà nên bị ru vẫn đánh, nhát nhỏ cũng vậy, Quá Tốc và Tự Thiêu đánh xong trước điệp khúc.
  T('hop-nhac', 'Hộp Nhạc', 9, 'Điệu Ru', 'Mỗi 6 giây hát ru: gây 6 sát thương, bạn chậm 35% trong 2,5 giây, mọi món Nhạc của nó hồi chiêu nhanh 2 giây, +10 Nộ.', { cd(c) { c.slow(0.35, 2.5); c.hasteAll(2, 'nhac'); c.energy(10); c.dmg(6 * c.me.scale); c.fx('flute'); } },
    { mass: 12, tip: 'sharp', cd: 6, color: '#e6b04a', els: ['thep', 'gio'], build: 'dannhac', deck: ['ken-xung-tran', 'phach-tre', 'chuong-gio', 'sao-dieu', 'trong-dong'], weak: ['binhdien', 'ngannhat', 'daquay', 'tuthieu'], art: 'enc-rival-music-box' }),

  // ───── Ngày 10, 11
  // Khắc: né cú rơi, nặng thì cú nào cũng bớt nặng, Tung Hứng cho sách bay, sách rơi trúng gai thì rách bìa.
  T('tu-dien', 'Từ Điển Dày Cộp', 10, 'Rơi Trúng Chân', 'Cú nặng gây thêm 6% khoá tối đa của bạn và làm bạn chậm 40% trong 1,5 giây.', { heavy(c) { c.m.damage(c.me, c.foe, c.foe.lockMax * 0.06, { part: c.part }); c.slow(0.4, 1.5); c.fx('hammer'); } },
    { mass: 20, tip: 'flat', color: '#7a2f1c', els: ['thep'], build: 'docco', deck: ['doc-co-kiem'], solo: 1, weak: ['bongma', 'nangky', 'tunghung', 'gai'], art: 'enc-rival-dictionary' }),
  // Khắc: bóng ma gắp hụt, lửa vẫn cháy lúc đang bị gắp, đập máy nhanh thì chưa kịp nuốt xu.
  T('may-gap', 'Máy Gắp Gấu', 11, 'Nuốt Xu', 'Mỗi giây nuốt 1 xu vào ví. Mỗi 6 giây thả càng: gắp bạn lên rồi thả rơi, gây 0,7 sát thương cho mỗi xu, tính tối đa 40 xu.', { tick(c) { if (c.me.purse < 40) c.me.purse++; }, cd(c) { c.pull(0.8); c.lift(1); c.dmg(Math.min(40, c.me.purse) * 0.7 * c.me.scale, { delay: 0.35 }); c.fx('magnet'); } },
    { mass: 18, tip: 'semi', cd: 6, color: '#ff3fa0', els: ['thep'], build: 'chusotien', deck: ['so-no', 'dong-xu-co', 'can-can', 'keo-deo', 'bua-ta'], weak: ['bongma', 'thieu', 'chimang', 'tuthieu'], art: 'enc-rival-claw-machine' }),
  // Trùm ngày 11. Khắc: hút cạn và đá văng không làm tăng áp, Giáp đỡ cú xì, dàn nhạc đầy Nộ sớm nên tung chiêu cuối vượt luôn mấy nấc áp.
  T('noi-ap-suat', 'Nồi Áp Suất', 11, 'Sắp Nổ Rồi!', 'Nén mọi sát thương lên khoá. Cứ mất 20% khoá là xì van: trả lại bạn nửa số đó và đẩy văng.', { click: everyLost(0.2, 4, (c) => { c.m.damage(c.me, c.foe, c.me.lockMax * 0.1, { flat: 1, part: c.part }); c.push(1.8); c.fx('steam'); }) },
    { boss: 1, mass: 22, tip: 'semi', color: '#c2ccd6', els: ['lua'], build: 'tuthieu', deck: ['duoc-te', 'oc-long', 'canh-phuong', 'cau-chi'], weak: ['hutmau', 'vangsan', 'thanhtri', 'dannhac'], art: 'enc-rival-boss-pressure-cooker' }),
];
