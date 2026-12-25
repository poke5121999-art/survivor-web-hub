// Quay dị thêm, nửa b: con vật, xe cộ, đồ nghề, công trình, chuyện xưa. Khuôn: docs/PACKS.md, mục Quay dị.
// Dòng chú thích dưới mỗi con là lý do các lối trong `weak` khắc nó. `only: 1`: chỉ đeo đúng `deck`, chừa cung trống.
const T = (id, name, day, build, trickName, trickText, trick, o) => ({ id, name, day, build, trickName, trickText, trick, ...o });
const S = (c) => c.me.scale;
/** Chặn hiệu ứng lặp quá dày: true nếu đã qua s giây từ lần trước. */
const every = (c, s) => { if (c.time - (c.part.last ?? -99) < s) return false; c.part.last = c.time; return true; };

/** Thân dày: khoá tối đa thêm k phần, tính lúc vào trận. grip: lì trước lực đẩy. */
const thick = (k, grip = 0) => (c) => { c.maxLock(Math.round(c.me.lockMax * k)); if (grip) c.stat('grip', grip); };

export default [
  // ═════════════ Ngày 1
  T('ga-choi', 'Gà Chọi', 1, 'ngannhat', 'Song Phi', 'Cứ ba cú va lại nhảy lên đá liền hai cựa, mỗi cựa 5.',
    { clash(c) { if (++c.part.mem % 3) return; c.dmg(5 * S(c), { delay: 0.08 }); c.dmg(5 * S(c), { delay: 0.2 }); c.fx('triple-claw'); } },
    { mass: 6, tip: 'flat', color: '#d8431f', els: ['gio', 'thep'], deck: ['mong-ho', 'dinh-tan', 'bao-kim', 'luoi-cua'], weak: ['gai', 'thanhtri', 'nangky', 'khoacung'], art: 'enc-rival-rooster' }),
  // Nhiều nhát nhỏ: gai đâm lại từng nhát, Giáp và sức nặng nuốt hết, bị Choáng thì mất nhịp ba cú.
  T('nhim', 'Nhím Xù', 1, 'gai', 'Càng Chạm Càng Xù', 'Mỗi lần bị đánh, đâm lại 2 và lông dài thêm: lần sau đau hơn 0,8.',
    { struckAny(c) { c.dmg((2 + 0.8 * c.part.mem) * S(c)); if (c.part.mem < 12) c.part.mem++; if (every(c, 0.6)) c.fx('stake'); } },
    { mass: 7, tip: 'ball', color: '#8a6a48', els: ['dat'], deck: ['sung-trau', 'coc-bach-dang', 'keo-deo', 're-da'], weak: ['thieu', 'hutmau', 'vangsan', 'phao'], art: 'enc-rival-hedgehog' }),
  // Đừng chạm: đốt, hút, ném pháo từ xa, hoặc đẩy văng trước khi lông kịp dài.

  // ═════════════ Ngày 2
  T('bo-hung', 'Bọ Hung Lăn Bóng', 2, 'nangky', 'Vo Viên', 'Mỗi 2 giây viên bóng nặng thêm 8%, húc đau hơn 8%.',
    { tick(c) { if (++c.part.mem % 2 || c.part.mem > 28) return; c.stat('mass', 0.08); c.stat('atk', 0.08); c.fx('stone-grow'); } },
    { mass: 11, tip: 'ball', color: '#6b4a24', els: ['dat'], deck: ['ta-xich', 'da-ong', 'mai-rua', 'gach-bat-trang'], weak: ['ngannhat', 'chimang', 'thieu', 'hutmau'], art: 'enc-rival-dung-beetle' }),
  // Lúc đầu còn nhẹ: đánh nhanh thì bóng chưa kịp to. Đốt và hút không sợ nặng.
  T('con-doi', 'Dơi Treo Ngược', 2, 'hutmau', 'Đói Là Cắn', 'Mỗi cú va cắn thêm 5, hút 0,7% sức quay. Sức quay tụt dưới một nửa thì hút mạnh gấp đôi, cắn đau gấp ba.',
    { half(c) { c.part.mem = 1; c.stat('drainAmp', 1); }, clash(c) { c.dmg((c.part.mem ? 15 : 5) * S(c)); c.drain(0.7); if (c.part.mem && every(c, 1)) c.fx('bat-bite'); } },
    { mass: 6, tip: 'sharp', color: '#5b2a86', els: ['am'], deck: ['rang-doi', 'moi-cau-hon', 'cao-su-den', 'nhen-giang'], weak: ['daquay', 'thanhtri', 'phao', 'docco'], art: 'enc-rival-bat' }),
  // Quay dư sức thì hút không cạn, Giáp chặn gần nửa cú hút, còn pháo và kiếm lớn hạ nó trước khi nó đói.
  T('xich-lo', 'Xích Lô', 2, 'dannhac', 'Kính Coong', 'Cứ 3 giây bấm chuông xin đường: một món hồi chiêu ngay, thêm 6 Nộ, tiếng chuông gây 6 sát thương.',
    { cd(c) { c.refresh(1); c.energy(6); c.dmg(6 * S(c)); c.fx('beat'); } },
    { mass: 10, tip: 'semi', cd: 3, color: '#1f8f7a', els: ['gio', 'thep'], deck: ['sao-dieu', 'phach-tre', 'chuong-gio', 'ken-xung-tran', 'trong-dong'], weak: ['khoacung', 'bongma', 'nangky', 'vangsan'], art: 'enc-rival-cyclo' }),
  // Choáng thì chuông tắt, né thì chuông gọi đồ ra đánh gió, xe ba bánh cao nghều thì rất dễ bị ủi.

  // ═════════════ Ngày 3
  T('ca-noc', 'Cá Nóc', 3, 'thanhtri', 'Phồng To', 'Khoá tụt dưới 2/3 rồi dưới 1/3: phồng lên, nhận Giáp bằng 15% khoá tối đa và hất địch ra.',
    { click(c) { const k = c.me.lock / c.me.lockMax, n = k < 1 / 3 ? 2 : k < 2 / 3 ? 1 : 0; if (n <= c.part.mem || c.me.lock <= 0) return; c.part.mem = n; c.shield(c.me.lockMax * 0.15); c.push(1.1); c.fx('shell-up'); } },
    { mass: 9, tip: 'ball', color: '#e8b53a', els: ['dat'], deck: ['mai-rua', 'gach-bat-trang', 'da-ong', 'chay-gia'], weak: ['thieu', 'guong', 'docco', 'tuthieu'], art: 'enc-rival-pufferfish' }),
  // Phồng có hai lần: lửa cháy mãi thì mòn hết Giáp, còn một cú thật to thì mất luôn một lần phồng.
  T('o-khoa', 'Ổ Khoá Rỉ', 3, 'khoacung', 'Bốn Nấc', 'Mỗi cú va vặn một nấc. Đủ bốn nấc thì khoá địch, Choáng 0,8 giây và gây 8 sát thương.',
    { clash(c) { if (++c.part.mem % 4) return; c.stun(0.8); c.dmg(8 * S(c)); c.fx('ratchet'); } },
    { mass: 14, tip: 'semi', color: '#b98a3c', els: ['set', 'thep'], deck: ['cau-dao', 'nhen-giang', 'mat-bao', 'ray-dien', 'cau-chi'], weak: ['bongma', 'thieu', 'thanhtri', 'gai'], art: 'enc-rival-padlock' }),
  // Phải chạm mới vặn được nấc: lướt qua thì nó vặn hụt, còn lửa, Giáp và gai vẫn làm việc lúc mình đứng yên.
  T('meo-than-tai', 'Mèo Thần Tài', 3, 'chusotien', 'Vẫy Là Có', 'Cứ 3 giây vẫy tay một cái: ví thêm 2 vàng rồi ném xu, gây 30% số vàng trong ví.',
    { cd(c) { c.me.purse += 2; c.dmg(c.me.purse * 0.3 * S(c)); c.fx('coin'); } },
    { mass: 9, tip: 'ball', cd: 3, color: '#f2c230', els: ['thep'], deck: ['dong-xu-co', 'so-no', 'can-can'], weak: ['ngannhat', 'khoacung', 'chimang', 'vangsan'], art: 'enc-rival-lucky-cat' }),
  // Ví phải đầy dần: đánh dồn sớm thì nó còn nghèo, bị Choáng thì hết vẫy, văng khỏi sân thì tiền cũng vô ích.

  // ═════════════ Ngày 4
  T('tac-ke', 'Tắc Kè Bông', 4, 'bongma', 'Đổi Màu', 'Cứ 4 giây tàng hình 0,9 giây. Cú va đầu tiên sau đó đớp thêm 18.',
    { cd(c) { c.ghost(0.9); c.part.mem = 1; c.fx('mist'); }, clash(c) { if (!c.part.mem) return; c.part.mem = 0; c.dmg(18 * S(c)); c.fx('upper'); } },
    { mass: 7, tip: 'semi', cd: 4, color: '#3fae4a', els: ['am'], deck: ['guong-vo', 'mat-na-tuong', 'man-suong', 'bong-doi'], weak: ['thieu', 'daquay', 'quanan', 'nangky'], art: 'enc-rival-chameleon' }),
  // Trốn được cú va chứ không trốn được lửa đang cháy. Trận kéo dài thì ai quay bền và lì hơn sẽ thắng.
  T('ong-dia', 'Ông Địa', 4, 'quanan', 'Vỗ Bụng', 'Cứ 4 giây vỗ bụng cười khà: khoá tối đa thêm 2%, hồi 3% khoá.',
    { cd(c) { c.maxLock(c.me.lockMax * 0.02); c.repair(c.me.lockMax * 0.03); c.fx('beat'); } },
    { mass: 15, tip: 'ball', cd: 4, color: '#f0a63c', els: ['thep', 'dat'], deck: ['banh-mi', 'keo-deo', 'noi-pho', 'can-can'], weak: ['thieu', 'chimang', 'binhdien', 'vangsan'], art: 'enc-rival-ong-dia' }),
  // Vá đều tay nhưng chậm: lửa ăn nhanh hơn, cú dồn to thì vá không kịp, đẩy khỏi sân thì khỏi cần phá khoá.
  T('den-kho', 'Đèn Khò', 4, 'thieu', 'Lửa Xanh', 'Mỗi giây khò thêm 1,6 Cháy và làm chảy một phần tư Giáp của địch.',
    { tick(c) { c.burn(1.6 * S(c)); c.foe.shield *= 0.75; if (every(c, 3)) c.fx('forge-glow'); } },
    { mass: 8, tip: 'semi', color: '#2f7ae0', els: ['lua'], deck: ['than-to-ong', 'nanh-than', 'den-troi', 'lo-ren', 'long-vu-ruc'], weak: ['ngannhat', 'docco', 'khoacung', 'vangsan'], art: 'enc-rival-blowtorch' }),
  // Lửa cần thời gian: ai kết thúc sớm thì thắng. Đừng ngồi ôm Giáp chờ nó khò.

  // ═════════════ Ngày 5
  T('luon-dien', 'Lươn Điện', 5, 'binhdien', 'Chạm Là Giật', 'Vào trận đã có 8 điện. Bị đánh lúc đang giữ từ 4 điểm: xả một nửa, mỗi điểm gây 3 sát thương.',
    { launch(c) { c.charge(8); }, struckAny(c) { const n = Math.floor(c.me.charge / 2); if (n < 2) return; c.charge(-n); c.bolt(() => c.dmg(n * 3 * S(c))); } },
    { mass: 8, tip: 'sharp', color: '#27c7d8', els: ['set'], deck: ['ac-quy', 'kim-thu-loi', 'cuon-tesla', 'nam-cham'], weak: ['ngannhat', 'hutmau', 'thieu', 'nangky'], art: 'enc-rival-electric-eel' }),
  // Nhát nhỏ liên tục ép nó xả lẻ khi bình còn vơi. Hút và đốt thì khỏi chạm.
  T('may-khoan', 'Máy Khoan', 5, 'chimang', 'Khoan Tới Cùng', 'Mỗi cú va thêm 5% chí mạng. Đã chí mạng thì khoan thêm 14 rồi đếm lại từ đầu.',
    { clash(c) { if (c.part.mem < 12) { c.part.mem++; c.stat('crit', 5); } }, youCrit(c) { if (!c.part.mem) return; c.stat('crit', -5 * c.part.mem); c.part.mem = 0; c.dmg(14 * S(c), { delay: 0.12 }); c.fx('screw'); } },
    { mass: 12, tip: 'sharp', color: '#e2a312', els: ['set'], deck: ['dao-xung', 'mat-bao', 'ac-quy', 'mong-ho', 'bao-kim'], weak: ['bongma', 'thanhtri', 'gai', 'nangky'], art: 'enc-rival-drill' }),
  // Né một cú là phí một lần tích. Giáp dày nuốt được cú chí mạng, còn gai phạt từng lần nó ép vào.
  T('xe-cuu-hoa', 'Xe Cứu Hoả', 5, 'vangsan', 'Vòi Rồng', 'Cứ 5 giây tự dập lửa trên người bạn rồi xịt ba phát liền, phát nào cũng đẩy lùi.',
    { cd(c) { c.me.burn = 0; for (let i = 0; i < 3; i++) c.m.later(0.05 + i * 0.16, () => c.push(0.55)); c.fx('splash'); } },
    { mass: 17, tip: 'flat', cd: 5, color: '#e0261c', els: ['gio'], deck: ['chong-chong', 'quat-ba-tieu', 'chuong-gio', 'canh-nang'], weak: ['nangky', 'thanhtri', 'khoacung', 'gai'], art: 'enc-rival-fire-truck' }),
  // Nặng thì xịt không lung lay, bị Choáng thì vòi khoá lại. Đừng đem lửa ra chơi với xe cứu hoả.
  T('chan-tinh', 'Chằn Tinh', 5, 'tuthieu', 'Chặt Đầu Mọc Đầu', 'Lần đầu vỡ khoá thì mọc đầu mới: sống lại với 40% khoá, đòn mạnh hơn 40%.',
    { burst(c) { if (c.part.mem) return false; c.part.mem = 1; c.me.lock = c.me.lockMax * 0.4; c.me.burn *= 0.5; c.stat('atk', 0.4); c.fx('demon-rage'); return true; } },
    { boss: 1, mass: 20, tip: 'semi', color: '#4c7a2a', els: ['lua', 'am'], deck: ['oc-long', 'duoc-te', 'canh-phuong', 'nanh-than', 'cau-chi'], weak: ['vangsan', 'khoacung', 'hutmau', 'thieu'], art: 'enc-rival-ogre' }),
  // Mọc đầu chỉ cứu lúc vỡ khoá: đẩy văng hay hút cạn sức quay là xong. Lửa còn cháy tiếp trên cái đầu mới.

  // ═════════════ Ngày 6
  T('keo-tho-may', 'Kéo Thợ May', 6, 'docco', 'Cắt Đôi', 'Cứ 5 giây cắt phăng 11% số khoá địch đang còn.',
    { cd(c) { c.dmg(c.foe.lock * 0.11); c.fx('combo-slash'); } },
    { only: 1, mass: 9, tip: 'flat', cd: 5, color: '#c7d0dc', els: ['thep'], deck: ['doc-co-kiem', 'dinh-tan'], weak: ['thanhtri', 'gai', 'bongma', 'tunghung'], art: 'enc-rival-scissors' }),
  // Nhát cắt đếm theo khoá, Giáp đỡ thay được. Vòng của nó trống nhiều nên gai và đòn hất chọc vào rất dễ.
  T('truc-thang', 'Trực Thăng', 6, 'tunghung', 'Bốc Thẳng Đứng', 'Cứ 7 giây bay vút lên, không ai với tới, rồi bổ xuống gây 14 sát thương và hất tung.',
    { cd(c) { c.skyDrop(() => { c.dmg(14 * S(c)); c.lift(0.9); c.fx('hammer'); }); } },
    { mass: 9, tip: 'semi', cd: 7, color: '#4f7d3a', els: ['gio'], deck: ['sao-dieu', 'du-luon', 'canh-nang', 'den-troi', 'phao-hoa'], weak: ['nangky', 'binhdien', 'thieu', 'thanhtri'], art: 'enc-rival-helicopter' }),
  // Nặng thì khó hất, lửa vẫn cháy lúc nó ở trên trời, còn bình điện có thêm giờ để sạc.
  T('chua-mot-cot', 'Chùa Một Cột', 6, 'thanhtri', 'Tĩnh Tâm', 'Hai giây liền không ai chạm tới thì mỗi giây sau đó nhận 7 Giáp và hồi 3 khoá.',
    { struckAny(c) { c.part.mem = 0; }, tick(c) { if (++c.part.mem < 2) return; c.shield(7 * S(c)); c.repair(3 * S(c)); if (every(c, 1.8)) c.fx('halo'); } },
    { mass: 14, tip: 'ball', color: '#a5482c', els: ['dat'], deck: ['mai-rua', 'da-ong', 'chay-gia', 'gach-bat-trang'], weak: ['ngannhat', 'phao', 'daquay', 'docco'], art: 'enc-rival-one-pillar-pagoda' }),
  // Phá thiền bằng cách đánh không ngừng tay, hoặc gom một cú thật to cho đổ cả lớp Giáp.
  T('bua-dinh', 'Búa Đóng Đinh', 6, 'guong', 'Gõ Thêm Cái Nữa', 'Sau cú nặng, món to nhất đang đeo ra đòn lại, mạnh 60%. Nghỉ 1,5 giây mới gõ tiếp.',
    { heavy(c) { if (!every(c, 1.5)) return; const b = c.biggest(); if (b) c.m.later(0.22, () => { if (!c.m.over) c.trigger(b, 0.6); }); c.fx('rivet'); } },
    { mass: 15, tip: 'flat', color: '#c5502c', els: ['thep', 'am'], deck: ['bua-ta', 'guong-vo', 'banh-da', 'mat-na-tuong'], weak: ['bongma', 'khoacung', 'tunghung', 'vangsan'], art: 'enc-rival-claw-hammer' }),
  // Không cho nó đánh được cú nặng là xong: né, khoá cứng, hất lên trời hoặc đẩy ra xa.

  // ═════════════ Ngày 7
  T('dau-lan', 'Đầu Lân', 7, 'phao', 'Cướp Pháo', 'Bị đánh một cú thì nuốt một viên pháo. Cứ 5 giây nhả hết, mỗi viên 8, viên cuối gấp ba.',
    { struckAny(c) { if (c.part.mem < 8) c.part.mem++; }, cd(c) { const n = c.part.mem + 1; c.part.mem = 0; for (let i = 0; i < n; i++) c.dmg((i === n - 1 ? 24 : 8) * S(c), { delay: 0.1 * i }); c.fx(n > 4 ? 'firecracker-last' : 'firecracker'); } },
    { mass: 12, tip: 'flat', cd: 5, color: '#f0452a', els: ['lua'], deck: ['banh-phao', 'da-lua', 'phao-hoa', 'canh-nang'], weak: ['guong', 'thieu', 'khoacung', 'hutmau'], art: 'enc-rival-lion-dance' }),
  // Đánh ít mà đau thì nó ít pháo để nhả. Đốt và hút không tính là cú đánh nào cả.
  T('xe-lu', 'Xe Lu', 7, 'nangky', 'Cán Phẳng', 'Cọ sát vào là cán: mỗi lần gây 10 sát thương và làm chậm 30% trong 1 giây.',
    { grind(c) { c.dmg(10 * S(c)); c.slow(0.3, 1); if (every(c, 1.2)) c.fx('mill'); } },
    { mass: 26, tip: 'semi', color: '#f2b01e', els: ['dat'], deck: ['ta-xich', 'da-ong', 'mai-rua', 'bua-ta', 'gach-bat-trang'], weak: ['thieu', 'bongma', 'hutmau', 'tunghung'], art: 'enc-rival-road-roller' }),
  // Đừng dính vào thành xe: đốt, hút, lướt qua như ma, hoặc hất nó lên cho hết cán.
  T('thap-rua', 'Tháp Rùa', 7, 'gai', 'Mai Cụ Rùa', 'Không đòn nào lấy được quá 4% khoá tối đa của nó.',
    { init(c) { c.me.capHit = 0.04; }, struckAny(c) { if (every(c, 2.5)) c.fx('shell-up'); } },
    { mass: 18, tip: 'ball', color: '#7f8a6a', els: ['dat'], deck: ['coc-bach-dang', 'sung-trau', 'trong-dong', 'keo-deo'], weak: ['ngannhat', 'thieu', 'hutmau', 'vangsan'], art: 'enc-rival-turtle-tower' }),
  // Cú to bị chặn trần: hãy đánh nhiều nhát nhỏ, đốt từng chút, hút cạn hoặc đẩy cả tháp xuống hồ.

  // ═════════════ Ngày 8
  T('hai-dang', 'Hải Đăng', 8, 'chimang', 'Quét Đèn', 'Cứ 4 giây rọi chói mắt, làm chậm 35%. Cú va kế tiếp thêm một phát 17 chắc chắn chí mạng.',
    { cd(c) { c.part.mem = 1; c.slow(0.35, 1.2); c.fx('pulse-tap'); }, clash(c) { if (!c.part.mem) return; c.part.mem = 0; c.dmg(17 * S(c), { crit: true }); c.fx('pulse-cut'); } },
    { mass: 13, tip: 'sharp', cd: 4, color: '#f4f0e6', els: ['set'], deck: ['mat-bao', 'dao-xung', 'ac-quy', 'bao-kim', 'mong-ho'], weak: ['bongma', 'gai', 'thanhtri', 'vangsan'], art: 'enc-rival-lighthouse' }),
  // Tháp cao, chân nhỏ, đẩy là chao. Né cú sau khi đèn rọi, hoặc có Giáp dày để hứng thay.
  T('cho-ben-thanh', 'Chợ Bến Thành', 8, 'quanan', 'Bốn Cửa Đông Khách', 'Mỗi lần có món ra đòn là thêm một khách: mọi đòn mạnh hơn 2%, tối đa 40 khách.',
    { fired(c) { if (c.part.mem >= 40) return; c.part.mem++; c.stat('atk', 0.02); if (c.part.mem % 8 === 0) c.fx('coin'); } },
    { mass: 19, tip: 'semi', color: '#e8c667', els: ['thep'], deck: ['banh-mi', 'noi-pho', 'keo-deo', 'dong-xu-co', 'can-can'], weak: ['khoacung', 'chimang', 'phao', 'bongma'], art: 'enc-rival-ben-thanh-market' }),
  // Chợ mới mở thì vắng: ra tay sớm và mạnh. Khoá cứng hay né đòn thì khách đến chậm.
  T('cay-da', 'Cây Đa Chú Cuội', 8, 'hutmau', 'Rễ Bám', 'Cứ 5 giây thả rễ kéo lại gần, trói chậm 45% và hút 4% sức quay.',
    { cd(c) { c.pull(1.1); c.slow(0.45, 1.4); c.drain(4); c.fx('root'); } },
    { mass: 18, tip: 'ball', cd: 5, color: '#4f8a34', els: ['am', 'dat'], deck: ['moi-cau-hon', 'cao-su-den', 'rang-doi', 'nhen-giang', 'dong-ho-cat'], weak: ['daquay', 'thieu', 'gai', 'thanhtri'], art: 'enc-rival-banyan' }),
  // Cây thì sợ lửa. Nó tự kéo mình vào gai, còn quay dư sức hoặc có Giáp thì rễ hút không được bao nhiêu.
  T('bach-tuoc', 'Bạch Tuộc Khổng Lồ', 8, 'khoacung', 'Tám Vòi Siết', 'Khoá dày hơn 45%, khó xô. Cứ 4 giây quấn lấy địch, Choáng 0,5 giây và siết 8. Mỗi lần sau siết đau thêm 8, tối đa 64.',
    { init: thick(0.45, 0.5), cd(c) { if (c.part.mem < 8) c.part.mem++; c.pull(1.2); c.stun(0.5); c.dmg(8 * c.part.mem * S(c), { delay: 0.2 }); c.fx('tighten'); } },
    { boss: 1, mass: 22, tip: 'semi', cd: 4, color: '#a3234f', els: ['set', 'am'], deck: ['ray-dien', 'cau-dao', 'mat-bao', 'nhen-giang', 'cau-chi'], weak: ['gai', 'thieu', 'daquay', 'docco'], art: 'enc-rival-kraken' }),
  // Càng lâu càng siết đau nên phải nhanh. Nó tự ôm vào gai, còn lửa thì cháy cả khi mình bị trói.

  // ═════════════ Ngày 9
  T('dau-may', 'Đầu Máy Hơi Nước', 9, 'daquay', 'Đầy Hơi', 'Mỗi giây thêm 5% sức quay, vượt cả 100%. Đang trên 100% thì cú va nào cũng húc thêm 10.',
    { tick(c) { c.spin(5, { over: 1 }); if (every(c, 3)) c.fx('steam'); }, clash(c) { if (c.me.spin > 100) c.dmg(10 * S(c)); } },
    { mass: 23, tip: 'flat', color: '#2f3540', els: ['thep'], deck: ['banh-da', 'bi-sat', 'dinh-tan', 'lo-xo'], weak: ['hutmau', 'khoacung', 'vangsan', 'gai'], art: 'enc-rival-steam-engine' }),
  // Hút sức quay là tháo hơi. Choáng cho nó đứng lại, để nó tự lao vào gai, hoặc xô nó trật ray.
  T('den-keo-quan', 'Đèn Kéo Quân', 9, 'guong', 'Bóng Nối Bóng', 'Cứ 2,5 giây một bóng chạy qua: lần lượt từng món trên vòng ra đòn lại, mạnh 70%.',
    { cd(c) { const l = c.me.parts.filter((p) => p.slot === 'ring' && (p.on.hit || p.on.cd)); if (!l.length) return; c.trigger(l[c.part.mem++ % l.length], 0.7); c.fx('mirror'); } },
    { mass: 8, tip: 'sharp', cd: 2.5, color: '#ffb04a', els: ['am', 'lua'], deck: ['guong-vo', 'bua-ta', 'mat-na-tuong', 'man-suong'], weak: ['ngannhat', 'thieu', 'vangsan', 'khoacung'], art: 'enc-rival-shadow-lantern' }),
  // Thân giấy nhẹ hều: đốt, đẩy hay đánh dồn đều sợ. Choáng thì bóng ngừng chạy.
  T('ngua-sat', 'Ngựa Sắt Thánh Gióng', 9, 'tuthieu', 'Càng Đau Càng Phun Lửa', 'Mình sắt: khoá dày hơn 20%, khó xô. Mỗi giây phun Cháy, khoá càng vơi càng nhiều: tới 7 khi sắp vỡ.',
    { init: thick(0.2, 0.5), tick(c) { const k = 1 - c.me.lock / c.me.lockMax; c.burn(7 * k * S(c)); if (k > 0.25 && every(c, 2.5)) c.fx('ember-bite'); } },
    { mass: 21, tip: 'flat', color: '#4b5058', els: ['lua'], deck: ['oc-long', 'duoc-te', 'canh-phuong', 'nanh-than', 'cau-chi'], weak: ['vangsan', 'hutmau', 'guong', 'phao'], art: 'enc-rival-iron-horse' }),
  // Đừng rỉa cho nó bực: hạ bằng vài cú thật to, hoặc thắng kiểu không cần phá khoá.

  // ═════════════ Ngày 10
  T('cau-rong', 'Cầu Rồng', 10, 'thieu', 'Phun Lửa Phun Nước', 'Dầm thép, khoá dày hơn 20%. Cứ 4 giây đổi phiên: phun lửa thì gây 8 Cháy; phun nước thì đẩy mạnh và rửa trôi nửa Giáp.',
    { init: thick(0.2), cd(c) { if (c.part.mem++ % 2) { c.push(1.6); c.foe.shield *= 0.5; c.fx('splash'); } else { c.burn(8 * S(c)); c.fx('phoenix-open'); } } },
    { mass: 22, tip: 'semi', cd: 4, color: '#f5b82e', els: ['lua'], deck: ['lo-ren', 'than-to-ong', 'nanh-than', 'den-troi', 'quat-ba-tieu', 'long-vu-ruc'], weak: ['nangky', 'hutmau', 'docco', 'khoacung'], art: 'enc-rival-dragon-bridge' }),
  // Thân dài, quay đầu chậm: nặng thì nước không đẩy nổi, hút cạn hay chém gọn trước khi lửa chồng cao.
  T('ma-troi', 'Ma Trơi', 10, 'bongma', 'Đốm Lửa Lạc', 'Bị đánh trúng thì vụt sang bên kia sân, để lại gây 5 Cháy. Nghỉ 2,5 giây mới vụt tiếp.',
    { struckAny(c) { if (!every(c, 2.5)) return; const { me, foe } = c, r = Math.hypot(foe.x, foe.y), far = r > 0.12; me.ghost = 0.35; me.x = far ? -foe.x * 0.75 : 0.5; me.y = far ? -foe.y * 0.75 : 0.3; me.vx *= 0.2; me.vy *= 0.2; c.burn(5 * S(c)); c.fx('mist'); } },
    { mass: 5, tip: 'ice', color: '#46e0b0', els: ['am'], deck: ['bong-doi', 'guong-vo', 'man-suong', 'mat-na-tuong'], weak: ['thieu', 'binhdien', 'daquay', 'phao'], art: 'enc-rival-will-o-wisp' }),
  // Rượt theo chỉ mệt: để lửa, sét và pháo tự tìm tới, hoặc quay bền hơn chờ nó tắt.
  T('no-than', 'Nỏ Thần', 10, 'docco', 'Lên Dây', 'Lên dây đủ 6 giây thì bắn một mũi: địch mất 14% khoá tối đa.',
    { cd(c) { const n = c.foe.lockMax * 0.14; c.shot('feather', () => { c.dmg(n); c.fx('sword-entry'); }); } },
    { only: 1, mass: 13, tip: 'sharp', cd: 6, color: '#9a6a34', els: ['thep'], deck: ['doc-co-kiem', 'dinh-tan'], weak: ['khoacung', 'thanhtri', 'ngannhat', 'tunghung'], art: 'enc-rival-magic-crossbow' }),
  // Choáng thì dây đứng yên, Giáp hứng được mũi tên. Áp sát đánh dồn vì vòng của nó gần như trống.

  // ═════════════ Ngày 11
  T('ca-chep', 'Cá Chép Vượt Vũ Môn', 11, 'daquay', 'Hoá Rồng', 'Trụ được 7 giây thì hoá rồng: thêm 40% sức quay, đòn mạnh hơn 60%.',
    { tick(c) { if (++c.part.mem !== 7) return; c.part.hp = 1; c.spin(40, { over: 1 }); c.stat('atk', 0.6); c.me.haste = 1.4; c.fx('phoenix-open'); } },
    { mass: 12, tip: 'flat', color: '#ff6a2a', els: ['thep', 'gio'], deck: ['bi-sat', 'banh-da', 'dinh-tan', 'lo-xo'], weak: ['ngannhat', 'chimang', 'phao', 'hutmau'], art: 'enc-rival-carp-dragon' }),
  // Bảy giây đầu vẫn là cá: đánh thật gắt, hoặc hút cho nó hết đà mà nhảy.
  T('nui-lua', 'Núi Lửa Thức Giấc', 11, 'thieu', 'Phun Trào', 'Khoá dày hơn 40%, rất khó xô. Cứ mất 20% lại phun một trận: đá rơi 30, gây 9 Cháy và đẩy lùi.',
    { init: thick(0.4, 1.2), click(c) { const n = Math.floor((1 - c.me.lock / c.me.lockMax) * 5); if (n <= c.part.mem || c.me.lock <= 0) return; c.part.mem = n; c.dmg(30 * S(c), { delay: 0.35 }); c.burn(9 * S(c)); c.push(1); c.fx('forge-glow'); } },
    { boss: 1, mass: 28, tip: 'semi', color: '#d8401a', els: ['lua'], deck: ['lo-ren', 'than-to-ong', 'nanh-than', 'den-troi', 'long-vu-ruc', 'quat-ba-tieu'], weak: ['guong', 'hutmau', 'vangsan', 'docco'], art: 'enc-rival-volcano' }),
  // Cú to nhảy qua mấy mốc một lần nên nó phun ít trận hơn. Hút cạn hay đẩy văng thì núi ngủ luôn.
  T('thuong-luong', 'Thuồng Luồng', 11, 'binhdien', 'Nước Dâng', 'Khoá dày hơn 45%, khó xô. Cứ 3,5 giây sóng quật 20, nước dâng làm địch hao sức quay nhanh hơn 15%, còn nó nạp 3 điện.',
    { init: thick(0.45, 0.8), cd(c) { if (c.part.mem < 8) { c.part.mem++; c.foe.decayMul *= 1.15; } c.charge(3); c.dmg(20 * S(c), { delay: 0.2 }); c.fx('rail-charge'); } },
    { boss: 1, mass: 24, tip: 'semi', cd: 3.5, color: '#1f6f8f', els: ['set'], deck: ['cuon-tesla', 'ac-quy', 'kim-thu-loi', 'nam-cham'], weak: ['daquay', 'ngannhat', 'nangky', 'hutmau'], art: 'enc-rival-water-serpent' }),
  // Để lâu là chìm: quay dư sức hoặc hút ngược lại của nó, hay đánh dồn cho nó hết giờ chờ nước.
];
