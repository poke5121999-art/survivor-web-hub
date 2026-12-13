// Villagers as data (M5-B): jobs, names, looks, day schedule and dialogue. Shared by the server (npcs.js simulates them)
// and the client (npcs-view.js draws them). A game year is 8 game days (WORLDS §9); a day is 24 min of real time.
export const YEAR_DAYS = 8;
export const ADULT_AGE = 16;

// place: where the job is done: a building kind/name rule resolved by the server, or a named spot of the town.
export const JOBS = {
  farmer:  { vi: 'Nông dân',    place: 'fields', outdoor: true },
  smith:   { vi: 'Thợ rèn',     place: 'building' },
  trader:  { vi: 'Thương nhân', place: 'building', shop: true },
  guard:   { vi: 'Lính gác',    place: 'gate', outdoor: true },
  fisher:  { vi: 'Ngư dân',     place: 'pond', outdoor: true },
  scholar: { vi: 'Học giả',     place: 'building' },
  cook:    { vi: 'Đầu bếp',     place: 'building' },
  builder: { vi: 'Thợ xây',     place: 'yard', outdoor: true },
  potter:  { vi: 'Thợ gốm',     place: 'building', culture: 'xich_thach' },
  weaver:  { vi: 'Thợ dệt',     place: 'building', shop: false },
  miner:   { vi: 'Thợ mỏ',      place: 'quarry', outdoor: true, culture: 'xich_thach' },
  stationmaster: { vi: 'Trưởng Ga', place: 'station', outdoor: true, fixed: true },   // M6: stands on the platform of an NPC line (server/trains.js), never in a town's job list
};
// jobs a town of this culture can offer
export const CULTURE_JOBS = {
  dai_phong: ['farmer', 'smith', 'trader', 'guard', 'fisher', 'scholar', 'cook', 'builder', 'weaver'],
  xich_thach: ['farmer', 'smith', 'trader', 'guard', 'fisher', 'scholar', 'cook', 'builder', 'potter', 'weaver', 'miner'],
};
export const CULTURE = { dai_phong: { vi: 'Đại Phong' }, xich_thach: { vi: 'Xích Thạch' } };

// ---- names ----------------------------------------------------------------------------------------------------------
const NAMES = {
  dai_phong: {
    family: ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Phan', 'Võ', 'Trịnh'],
    mid: { m: ['Văn', 'Đức', 'Minh', 'Quang', 'Hữu', 'Xuân'], f: ['Thị', 'Ngọc', 'Thu', 'Kim', 'Hồng', 'Diệu'] },
    given: { m: ['Hùng', 'Long', 'Phong', 'Nam', 'Khoa', 'Tâm', 'Bình', 'Sơn', 'Thành', 'Dũng', 'Hải', 'Lâm', 'Quân', 'Tuấn', 'Việt', 'Kiên', 'An', 'Bảo'], f: ['Lan', 'Hoa', 'Mai', 'Linh', 'Thảo', 'Hạnh', 'Ngân', 'Trang', 'Yến', 'Liên', 'Cúc', 'Đào', 'Hằng', 'Nhung', 'Oanh', 'Phượng', 'Nga', 'Sương'] },
  },
  xich_thach: {
    family: ['Karaz', 'Tamur', 'Sedrah', 'Ouram', 'Belisk', 'Nahrim', 'Zedek', 'Hasim', 'Ordal', 'Pyrel', 'Dukan', 'Ameth'],
    mid: { m: [''], f: [''] },
    given: { m: ['Idrem', 'Karo', 'Tavis', 'Selum', 'Ranad', 'Dorim', 'Hakem', 'Zuran', 'Ostar', 'Mekan', 'Bahir', 'Tolem', 'Esdan', 'Kiram'], f: ['Isara', 'Neta', 'Selah', 'Miru', 'Daliya', 'Tamsa', 'Orene', 'Zaida', 'Kalima', 'Rezha', 'Sunai', 'Lamira', 'Odena', 'Tirza'] },
  },
};
// rnd: () => [0,1). Family name may be given (children take their father's); returns { name, family, given }
export function makeName(rnd, culture, sex, family) {
  const N = NAMES[culture] || NAMES.dai_phong, pick = a => a[Math.floor(rnd() * a.length)];
  family = family || pick(N.family); const mid = pick(N.mid[sex]), given = pick(N.given[sex]);
  return { family, given, name: culture === 'dai_phong' ? `${family} ${mid} ${given}` : `${given} ${family}` };
}
export const shortName = (n, culture) => (culture === 'dai_phong' ? n.split(' ').slice(-1)[0] + ' ' + n.split(' ')[0] : n.split(' ')[0] + ' ' + n.split(' ')[1]);

// ---- looks (client): colours by culture and job; hex ints --------------------------------------------------------
export const LOOK = {
  dai_phong: {
    skin: [0xe6b98f, 0xd9a577, 0xc58f63, 0xeec9a2], hair: [0x1a1512, 0x2a1d17, 0x3a2a20, 0x151210],
    cloth: { farmer: [0x7a5a34, 0x5d4a2c], smith: [0x4a4038, 0x2e2a28], trader: [0x2f5d6a, 0x7a2a22], guard: [0x7a1f1a, 0x2a2e34], fisher: [0x3a6070, 0x5a5648], scholar: [0x2b3f6a, 0xe8e0c8], cook: [0xe8e0c8, 0x7a5a34], builder: [0x8a6a3a, 0x4a3a28], weaver: [0x6a3a6a, 0xc9a24a], default: [0x4f6a4a, 0x6a5a40],
      windgran: [0x3f7f86, 0xe6dcc4], master_tho_may: [0x6a4a2a, 0xd9a441], master_hoa_tieu: [0x3a6f9a, 0xe8e0c8], master_xa_thu: [0x7a2a22, 0x2a2e34], master_kiem_khach: [0x3a5a48, 0xc9b27a], master_co_su: [0x2f3640, 0xc9402a] },
    hat: { stationmaster: 'khan', farmer: 'non', fisher: 'non', scholar: 'khan', guard: 'helm', cook: 'cookhat', builder: 'headband', trader: 'khan', master_tho_may: 'goggles', master_hoa_tieu: 'flightcap', master_xa_thu: 'ranger', master_kiem_khach: 'non' },
  },
  xich_thach: {
    skin: [0xc99366, 0xb27a4e, 0xa56a42, 0xd8a678], hair: [0x120e0c, 0x20150f, 0x2e1f16, 0x100c0a],
    cloth: { farmer: [0xcfc2a0, 0x9a6a3a], smith: [0x5a3a2a, 0x2e2a28], trader: [0x1b8f95, 0xe8dfc6], guard: [0xa8442a, 0x2e2a28], fisher: [0x2a7a88, 0xcfc2a0], scholar: [0xe8dfc6, 0x1b6f85], cook: [0xf1ead6, 0xa8442a], builder: [0xb87a4a, 0x6a4a30], potter: [0xc2623a, 0xf1ead6], weaver: [0x8a2a4a, 0xe8c25a], miner: [0x6a5a4a, 0x3a342e], default: [0xd8c9a8, 0x9a6a3a] },
    hat: { stationmaster: 'turban', farmer: 'wrap', fisher: 'wrap', scholar: 'turban', guard: 'helm', cook: 'cookhat', builder: 'wrap', trader: 'turban', smith: 'headband', potter: 'wrap', weaver: 'headband', miner: 'helm' },
  },
};

// ---- the day (hours 0..24) ----------------------------------------------------------------------------------------
// what an adult does at this hour: sleep | wake (at home) | work | eat | gather (the square) | home
export function dayPlan(hour, age, restDay) {
  if (age < ADULT_AGE) { // children: sleep, school (the scholars' hall), play in the square, home
    if (hour < 6.5 || hour >= 21) return 'sleep'; if (hour < 8) return 'wake'; if (hour < 12) return restDay ? 'gather' : 'school'; if (hour < 13) return 'eat'; if (hour < 18.5) return 'gather'; return 'home';
  }
  const elder = age >= 62;
  if (hour < 6 || hour >= 22) return 'sleep';
  if (restDay) return hour < 8 ? 'wake' : hour < 12 ? 'gather' : hour < 13 ? 'eat' : hour < 19 ? 'gather' : 'home';
  if (hour < 7) return 'wake';
  if (hour < 12) return 'work';
  if (hour < 13) return 'eat';
  if (hour < (elder ? 15 : 17.5)) return elder ? 'gather' : 'work';
  if (hour < 20) return 'gather';
  return 'home';
}

// ---- dialogue (Vietnamese) --------------------------------------------------------------------------------------------
export const SAY = {
  farmer: { work: ['Lúa năm nay lên tốt, chỉ sợ mưa dồn một lúc.', 'Cuốc đất xong còn phải dẫn nước. Đỡ tôi một tay không?', 'Đất này nuôi cả làng đấy, đừng giẫm lên luống nhé.'], rest: ['Hôm nay được nghỉ tay, tôi ra chợ xem có hạt giống mới không.', 'Làm ruộng cả đời, chỉ mong mưa thuận gió hòa.'] },
  smith: { work: ['Đồng nóng thì phải rèn ngay, bạn đứng xa chút kẻo bỏng.', 'Mang quặng tới đây, tôi rèn cho thứ vừa tay.', 'Tiếng búa là nhịp tim của cái lò này.'], rest: ['Lò đang nguội, tôi ra uống chén trà.', 'Thợ rèn giỏi biết khi nào để lửa nghỉ.'] },
  trader: { work: ['Hàng mới về, xem thử không? Giá phải chăng.', 'Mua nhiều tôi bớt. Bán lại cũng được, tôi trả công bằng.', 'Đường xa mới có hàng lạ, bạn có gì hay mang tới không?'], rest: ['Sổ sách hôm nay tạm gác, mai tính tiếp.', 'Chợ đông thế này là mừng rồi.'] },
  guard: { work: ['Cổng yên ổn. Đêm tới nhớ cẩn thận ngoài đồng.', 'Tôi canh cổng này mười năm rồi, chưa để ai làm loạn.', 'Thấy gì lạ ngoài kia, cứ báo tôi.'], rest: ['Đổi ca rồi, tôi đi dạo một vòng.', 'Canh gác chán thật, nhưng làng ngủ ngon là đủ.'] },
  fisher: { work: ['Cá hôm nay cắn câu lười lắm.', 'Ngồi im nào, nói to cá chạy mất.', 'Mưa thì cá nổi, tiếc là tôi phải về.'], rest: ['Mẻ lưới nhẹ, nhưng bữa tối vẫn có cá.', 'Nước sâu thì cá lớn, người cũng vậy.'] },
  scholar: { work: ['Sách là cái cầu nối đời này với đời trước.', 'Bạn biết chữ không? Ghé xem kệ sách mới đi.', 'Lũ trẻ học nhanh hơn tôi nghĩ.'], rest: ['Tối nay tôi đọc tới khuya mất.', 'Biết thì nhiều, hiểu mới là chuyện khác.'] },
  cook: { work: ['Bếp đang sôi, ngồi xuống ăn gì đi đã.', 'Món này nấu từ sáng, ăn mới thấm.', 'Đói thì đừng đi xa, quán này lúc nào cũng có phần.'], rest: ['Hết giờ bán, tôi mới được ăn phần mình.', 'Ngon hay dở cũng là tâm huyết cả.'] },
  builder: { work: ['Tường này phải thẳng, lệch một chút là cả nhà xô.', 'Gạch vữa đủ rồi, còn thiếu người nâng giàn.', 'Làng lớn lên nhờ từng viên gạch.'], rest: ['Hôm nay tôi xem lại nhà ai cần sửa.', 'Nhà vững thì người yên.'] },
  potter: { work: ['Đất sét phải nhào cho dẻo, nóng quá thì nứt.', 'Bình này nung ba ngày mới ra men đẹp.', 'Mùi lò gốm là mùi quê tôi.'], rest: ['Lò nghỉ một buổi, đất cũng cần thở.', 'Chiếc bình hỏng cũng dạy ta điều hay.'] },
  weaver: { work: ['Sợi này nhuộm bột màu son, bền màu lắm.', 'Khung cửi kêu là biết ngày yên.', 'Một tấm thảm bằng cả tháng nhẫn nại.'], rest: ['Tay mỏi rồi, ra ngồi bóng râm thôi.', 'Hoa văn nhà tôi truyền từ bà nội.'] },
  miner: { work: ['Mạch đồng chạy sâu lắm, đào mãi chưa tới.', 'Đèn tắt là phải lên ngay, hầm ở đây không đùa được.', 'Mang đồng thô tới lò, thợ rèn trả công tốt.'], rest: ['Bụi đồng bám cả vào giấc ngủ.', 'Lên mặt đất mới thấy trời rộng.'] },
};
export const SAY_PERIOD = {
  morning: ['Chào buổi sáng. Sương còn đọng, đi cẩn thận.', 'Dậy sớm là có phước đấy.'],
  noon: ['Nắng gắt thế này, tìm bóng râm đi bạn.', 'Giờ trưa rồi, ăn gì chưa?'],
  evening: ['Chiều rồi, ra quảng trường ngồi cho mát.', 'Đèn sắp lên, trời tối nhanh lắm.'],
  night: ['Khuya thế này còn đi đâu vậy? Về nghỉ đi.', 'Suỵt, nhà tôi đang ngủ.'],
};
export const SAY_RAIN = ['Trời mưa rồi, vào hiên nhà tránh đi.', 'Mưa thế này ruộng mừng, người thì ướt.'];
export const SAY_CHILD = ['Bạn có kể chuyện không? Con thích nghe chuyện ngoài làng.', 'Con đang chơi trốn tìm, đừng mách nhé!', 'Lớn lên con sẽ làm thợ rèn như bác ấy.'];
export const SAY_ELDER = ['Già rồi, đi chậm, nhưng chuyện xưa thì nhớ như in.', 'Thời trẻ tôi cũng đi khắp nơi như bạn.', 'Cứ ở lại ít bữa, làng này hiền lắm.'];
export const SAY_FAMILY = { partner: 'Chồng/vợ tôi là {p}, hai đứa sống ở đây từ lâu.', kids: 'Nhà tôi có {n} đứa nhỏ, nghịch lắm.', single: 'Tôi vẫn một mình, chưa gặp được ai hợp.', orphan: 'Cha mẹ tôi đã khuất, tôi sống nhờ bà con.' };

export function periodOf(hour) { return hour < 5 || hour >= 21.5 ? 'night' : hour < 11 ? 'morning' : hour < 16.5 ? 'noon' : 'evening'; }

// ---- mood (A11-5): what a villager says depends on the world, not only on the clock ---------------------------------------
// Order is priority: a monster attack outweighs a festival, a festival outweighs rain, and so on. 'calm' keeps the lines above.
export const MOODS = ['alarm', 'festival', 'rain', 'hungry', 'fond', 'wary', 'night'];
export const ALARM_MS = 240000;   // a monster attack near the town counts for four real minutes
export const MOOD_SAY = {
  farmer:  { alarm: ['Quái vừa lảng vảng ngoài ruộng, tôi không dám ra cuốc nữa.', 'Lúa chưa gặt mà đã có quái rình bờ ruộng, bạn xử giúp tôi nhé.'], festival: ['Hội làng mà, tôi gánh nếp mới ra góp một mâm.', 'Hôm nay ruộng tạm nghỉ, ai cũng ra quảng trường.'], rain: ['Mưa đúng lúc, lúa mừng lắm. Chỉ tội cái áo tôi.', 'Nước về đầy mương rồi, đỡ phải gánh.'], hungry: ['Mùa này thiếu ăn, lúa chưa kịp chín, bụng cứ réo.', 'Kho gạo làng vơi nhiều rồi, ai có lương thực xin chia bớt.'], fond: ['Bạn là người tốt của làng này, nải chuối đầu mùa xin biếu bạn.', 'Có bạn ở đây, tôi yên bụng ra đồng hẳn.'], wary: ['Đừng có giẫm lên luống của tôi, tôi nhìn bạn đấy.', 'Danh tiếng bạn ở đây không tốt đâu, đi cho khuất mắt.'] },
  smith:   { alarm: ['Quái đánh tới thì lò này rèn kiếm suốt đêm, cần gì bạn cứ nói.', 'Búa đang nóng, quái mà vào làng là biết tay.'], festival: ['Hôm nay lò nghỉ, tôi rèn mấy cái chuông nhỏ treo hội.', 'Pháo hoa là nhờ thuốc súng, mà thuốc súng là nghề của tôi đấy.'], rain: ['Mưa tạt vào lò thì sắt kêu xèo xèo, nghe vui tai lắm.', 'Mưa thế này sắt nguội nhanh, rèn khó hơn.'], hungry: ['Đói thì búa cũng nặng. Bạn có gì ăn được không?', 'Thợ rèn đói thì sắt cũng méo, làng thiếu lương rồi.'], fond: ['Bạn xứng đáng được thanh kiếm tốt, lần sau tôi tính rẻ.', 'Người như bạn tôi mới dám giao sắt hảo hạng.'], wary: ['Hàng của tôi không dành cho người tiếng xấu.', 'Đứng xa lò ra, tôi chưa tin bạn đâu.'] },
  trader:  { alarm: ['Quái về gần làng, hàng không dám đưa ra quầy nữa.', 'Đường buôn bị chặn rồi, bạn mà dẹp được lũ quái thì tôi biết ơn lắm.'], festival: ['Hội làng, hàng bán chạy như tôm tươi, mua gì đi!', 'Ngày hội tôi giảm giá miệng, bạn cứ hỏi.'], rain: ['Mưa thì khách thưa, bạn vào hiên xem hàng đi.', 'Mưa làm ướt hàng, nhưng ướt nhất vẫn là túi tiền tôi.'], hungry: ['Lương thực khan, giá gạo nhảy múa rồi bạn ơi.', 'Chợ thiếu đồ ăn, ai mang thức ăn tới tôi trả giá hậu.'], fond: ['Khách quý của làng, tôi để dành món hời cho bạn.', 'Bạn là khách quen đáng tin, giá cứ để tôi lo.'], wary: ['Tiếng bạn không tốt, tôi bán thì bán nhưng giữ tay đấy.', 'Tôi nghe người ta kể về bạn, không hay lắm.'] },
  guard:   { alarm: ['Có quái tấn công gần đây! Ở trong làng, đừng ra ngoài cổng.', 'Tôi đang tăng ca gác, thấy gì lạ báo ngay.'], festival: ['Hôm nay hội, tôi gác mà mắt cứ liếc về phía quảng trường.', 'Hội làng thì phải gác kỹ, kẻo kẻ xấu lẫn vào.'], rain: ['Mưa thấm áo giáp, cổng này lạnh lắm.', 'Mưa to thì quái ít ra, được cái đỡ lo.'], hungry: ['Gác mà bụng đói thì khó, làng thiếu lương rồi.', 'Khẩu phần lính cũng bị cắt, tôi chưa kêu ai đâu.'], fond: ['Có bạn là làng an tâm hơn, cứ vào đi, không cần hỏi.', 'Bạn từng giúp làng, lính gác này nhớ.'], wary: ['Tôi có nhìn thấy bạn. Đừng làm gì ở trong làng.', 'Tiếng bạn xấu, tôi sẽ theo dõi.'] },
  fisher:  { alarm: ['Quái ngoi lên cả bờ sông, tôi bỏ cần chạy về.', 'Cá còn nhiều mà quái dưới nước nhiều hơn, hôm nay không câu.'], festival: ['Hôm nay tôi mang cá chép vàng ra góp lễ hội.', 'Hội làng thì cá nướng là món đầu tiên cháy hàng.'], rain: ['Mưa thì cá nổi, chỉ tiếc tôi cũng ướt như cá.', 'Mưa rơi lộp độp mặt sông, nghe mà thương.'], hungry: ['Cá cũng chẳng bõ nuôi cả làng đói, tôi câu từ sáng.', 'Thiếu lương thế này thì cá nào cũng quý.'], fond: ['Bạn là người tốt, mẻ cá ngon nhất tôi để phần bạn.', 'Ngồi xuống câu với tôi một lúc, tôi mến bạn.'], wary: ['Bạn đừng quăng gì xuống ao của tôi.', 'Tôi nghe tiếng bạn không hay, đứng xa bờ đi.'] },
  scholar: { alarm: ['Sách đã ghi: quái nổi lên khi làng lơ là. Mong bạn bảo vệ kệ sách.', 'Tôi cất hết sổ sách vào hầm rồi, quái đang đánh gần đây.'], festival: ['Hội làng là ngày tôi kể sử cho lũ trẻ nghe, bạn ghé không?', 'Mỗi lễ hội là một trang sử, đứng xem đi.'], rain: ['Mưa là lúc đọc sách tuyệt nhất, bạn vào hiên đọc cùng không?', 'Sách sợ ẩm, tôi đang che kệ.'], hungry: ['Đói thì chữ cũng nhảy múa, làng đang thiếu lương.', 'Tôi ghi lại: năm nay thiếu ăn, sổ sách ghi rõ.'], fond: ['Bạn xứng được xem cuốn sách quý nhất của làng.', 'Tôi ghi tên bạn vào sổ các ân nhân.'], wary: ['Tên bạn xuất hiện trong sổ ghi tội, tôi tin bạn thế nào đây.', 'Tôi nghe người ta kể về bạn nhiều chuyện không hay.'] },
  cook:    { alarm: ['Quái mà vào bếp tôi thì tôi đập bằng muôi, nhưng mong bạn đuổi chúng đi.', 'Tối nay tôi khóa cửa bếp sớm, quái đang quanh làng.'], festival: ['Hội làng, tôi nấu nguyên một nồi lớn, ăn cho no nhé.', 'Bánh nếp hôm nay cho bạn ăn thử miễn phí, hội mà.'], rain: ['Mưa thì canh nóng bán chạy nhất, vào đây.', 'Trời mưa là lúc nồi cháo thơm nhất.'], hungry: ['Kho bếp vơi dần, tôi chỉ còn cháo loãng.', 'Ai có thịt, rau, gạo xin mang tới, bếp đang thiếu.'], fond: ['Bạn ngồi đi, phần ngon nhất tôi để dành cho bạn.', 'Quán này luôn có chỗ cho bạn, tôi quý bạn.'], wary: ['Tôi nghe người ta nói về bạn. Ăn xong thì trả tiền đi.', 'Bếp này không hợp với người tiếng xấu.'] },
  builder: { alarm: ['Quái phá hàng rào rồi, tôi đang dựng lại, ai giúp không?', 'Tường mà thủng là quái vào làng, tôi sửa gấp.'], festival: ['Hội làng, tôi dựng giàn đèn cho cả quảng trường.', 'Hôm nay không xây gì, chỉ ăn và nhìn pháo hoa.'], rain: ['Mưa thì vữa không khô, hôm nay đành nghỉ tay.', 'Mưa xối thế này, mái nhà nào hở là biết ngay.'], hungry: ['Đói thì không nâng nổi gạch, làng thiếu lương rồi.', 'Công trình để đó, tôi đi tìm gạo trước.'], fond: ['Bạn cứ xin gạch, tôi cho bạn mượn cả giàn giáo.', 'Làng này dựng lên cũng nhờ người như bạn.'], wary: ['Đừng chạm vào giàn giáo của tôi.', 'Tôi chưa tin bạn, đừng lại gần công trình.'] },
  potter:  { alarm: ['Quái đánh tới thì bình gốm vỡ hết, bạn giúp tôi giữ lò.', 'Tôi đắp thêm tường lò, quái đã tới gần làng.'], festival: ['Hội làng, tôi mang bình men mới ra bày, đẹp lắm.', 'Mỗi lễ hội tôi nung một mẻ chén nhỏ tặng trẻ con.'], rain: ['Mưa làm đất sét ướt, nung mẻ này sẽ nứt.', 'Mưa ngoài hiên, lửa trong lò, thế là yên.'], hungry: ['Đói thì tay nhào đất cũng run, làng thiếu ăn.', 'Gốm nung xong tôi đổi lấy gạo, ai có gạo không?'], fond: ['Chiếc bình đẹp nhất mẻ này xin tặng bạn.', 'Bạn là khách quý của lò gốm.'], wary: ['Đừng sờ vào bình của tôi.', 'Tôi nghe nói về bạn, hàng của tôi không bán lúc này.'] },
  weaver:  { alarm: ['Quái về làng, tôi cuộn vội các tấm vải cất đi.', 'Khung cửi đứng im, ai cũng lo vì quái đánh gần đây.'], festival: ['Hội làng, tôi dệt cờ hoa treo khắp quảng trường.', 'Vải hội năm nay nhuộm son, đẹp không?'], rain: ['Mưa thế này vải khó khô, tôi chỉ ngồi dệt thôi.', 'Tiếng mưa với tiếng thoi cũng hợp nhau.'], hungry: ['Đói thì sợi cũng đứt, làng thiếu ăn thật rồi.', 'Tôi đổi tấm vải này lấy ít gạo, bạn có không?'], fond: ['Tấm thảm này tôi dệt riêng, bạn cầm xem đi.', 'Bạn là người tốt, tôi dệt thêm cho bạn một dải.'], wary: ['Tay bạn bẩn, đừng đụng vải của tôi.', 'Tôi nghe người ta kể chuyện về bạn, đứng xa ra.'] },
  miner:   { alarm: ['Quái từ hầm chui ra tận làng, tôi bịt cửa hầm rồi.', 'Có tiếng quái dưới hầm, hôm nay tôi không xuống.'], festival: ['Hội làng, tôi lên mặt đất đốt pháo bằng bột đồng.', 'Một ngày không xuống hầm, thơm như ngày Tết.'], rain: ['Mưa ngập hầm rồi, hôm nay nghỉ.', 'Mưa thì đất lở, hầm nguy hiểm hơn.'], hungry: ['Xuống hầm mà bụng rỗng thì chân run, làng thiếu lương.', 'Đồng thô tôi đổi lấy gạo, thương nhân có không?'], fond: ['Bạn là bạn của thợ mỏ, mạch đồng tốt nhất tôi chỉ cho bạn.', 'Hầm này luôn rộng cửa với bạn.'], wary: ['Hầm này không dành cho người như bạn.', 'Tôi nhìn thấy bạn rồi, đừng mon men tới cửa hầm.'] },
  stationmaster: { alarm: ['Có quái gần ga, tôi cho tàu chạy thẳng không đỗ lâu đâu.', 'Đánh nhau thì không lên tàu được đâu, xong việc hẵng quay lại.'], festival: ['Ngày hội, tàu chở khách đông nhất năm.', 'Hội làng thì tôi treo đèn lồng dọc sân ga.'], rain: ['Mưa thì đường ray trơn, tàu chạy chậm một chút.', 'Đứng dưới mái ga mà chờ, mưa không tạt tới.'], hungry: ['Tàu chở gạo chưa về, cả ga đang ngóng.', 'Đói thì tôi vẫn đứng đây, lịch tàu không chờ ai.'], fond: ['Khách quen của ga đây rồi! Hôm nay đi đâu?', 'Bạn đi tàu nhiều, tôi nhớ mặt rồi.'], wary: ['Mua vé rồi hẵng lên, ga này có luật.', 'Đứng sau vạch vàng, tàu vào ga đấy.'] },
};
// villagers without a job (and the quiet fallback for everyone): one set per mood
export const MOOD_ANY = {
  alarm: ['Quái đánh gần làng, bạn nhớ cẩn thận!', 'Có tiếng gầm ngoài kia, tôi sợ lắm.'], festival: ['Hội làng đấy, bạn ra quảng trường chưa?', 'Hôm nay cả làng cùng vui, bạn đừng bỏ lỡ.'], rain: ['Trời mưa, vào hiên nhà tôi tránh đi.', 'Mưa tạnh rồi thì làng sạch sẽ cả.'], hungry: ['Làng đang thiếu ăn, bạn có gì chia bớt không?', 'Bụng tôi réo suốt từ sáng.'], fond: ['Bạn là người tốt của làng, cứ ghé thăm hoài nhé.', 'Thấy bạn là tôi yên tâm.'], wary: ['Tôi nghe nói về bạn, không hay lắm.', 'Bạn nên cư xử cho tốt, làng đang để mắt đến bạn.'], night: ['Khuya rồi, đường tối, bạn về nghỉ đi.', 'Suỵt, làng đang ngủ đấy.'],
};
export const MOOD_CHILD = {
  alarm: ['Con sợ quái lắm, mẹ bảo ở trong nhà.', 'Bác gác cổng bảo có quái, con không ra ngoài đâu.'], festival: ['Hội làng! Con được ăn bánh và xem pháo hoa!', 'Bạn xem đèn lồng kìa, đẹp quá!'], rain: ['Con thích nhảy vào vũng nước!', 'Mưa rồi, mẹ không cho con ra ngoài chơi.'], hungry: ['Con đói quá, bữa nay chỉ có cháo thôi.', 'Bạn có bánh không?'], fond: ['Bạn là người tốt, con mến bạn.', 'Lớn lên con cũng sẽ giỏi như bạn.'], wary: ['Mẹ bảo đừng nói chuyện với bạn.', 'Con sợ bạn.'], night: ['Con buồn ngủ quá, bạn kể chuyện đi.', 'Khuya rồi mà con chưa ngủ được.'],
};
// the mood of one villager: pure, so a test can pin every input. w = { alarm, festival, rain, hungry, rep, hour }
export function moodOf(w) {
  if (w.alarm) return 'alarm'; if (w.festival) return 'festival'; if (w.rain) return 'rain'; if (w.hungry) return 'hungry';
  if (w.rep >= 30) return 'fond'; if (w.rep <= -20) return 'wary';
  if (w.hour < 5 || w.hour >= 21.5) return 'night'; return 'calm';
}
export function moodLines(job, child, mood) {
  if (mood === 'calm') return null;
  if (child) return MOOD_CHILD[mood]; return (job && MOOD_SAY[job] && MOOD_SAY[job][mood]) || MOOD_ANY[mood];
}
