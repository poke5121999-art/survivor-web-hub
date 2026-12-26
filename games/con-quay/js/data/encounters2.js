// Sạp, thầy dạy, sự kiện thêm. Khuôn: xem docs/PACKS.md.
// options(r) được gọi lại mỗi lần vẽ, nên chỉ đọc trạng thái, không tung xúc xắc. Mọi may rủi nằm trong do(r, i).
import { nameOf, PART } from './parts.js';
import { TRAINING, TRAINING_ALL, TRAINING_IDS, trOf, trName } from './training.js';

const S = (id, art, name, text, pick, o) => ({ id, name, text, art: 'enc-' + art, w: 2, ...o, pick });
const ring = (p) => p.slot === 'ring', tag = (p, ...l) => !!p.tags?.some((t) => l.includes(t));
/** Part phòng thủ: có việc làm khi bị đánh, hoặc sống nhờ Giáp và khoá. Kê bằng id: luật không đọc chữ in ra màn, vì chữ đổi theo tiếng. */
const GUARDS = new Set('kim-thu-loi cau-chi trong-dong gach-bat-trang mai-rua da-ong coc-bach-dang mat-na-tuong keo-deo chay-gia mat-troi oc-sen binh-axit trung-ky-sinh ca-noc xa-vuong luon-dien que-kem cot-dien du-quay bong-bong quat-tran cao-cao coi-xay-gio coc-ngam-tien cuc-gach-xep-hang banh-chung nghe-da chau-xuong-rong u-moi nha-ong cua-da xe-rua voi-chin-nga thanh-co-loa bup-be-ghim so-nam-tao do-vong-xuyen xe-hu-tieu tra-sua ban-nao vo-sau-rieng lau-cu-lao'.split(' ')), guards = (p) => GUARDS.has(p.id);

// ───────────── SẠP
export const SHOPS2 = [
  // theo cỡ
  S('bi-ve', 'marble-stall', 'Hàng Bi Ve', 'Toàn món 1 cung. Nhỏ mà có võ, khảm vào đâu cũng vừa.', (p) => ring(p) && p.size === 1, { w: 3, n: 5 }),
  S('tiem-doi', 'pair-shop', 'Tiệm Đồ Đôi', 'Toàn món 2 cung. Hai cụ chỉ bán đồ có đôi có cặp.', (p) => ring(p) && p.size === 2, { w: 3 }),
  S('bai-xe-nang', 'forklift-yard', 'Bãi Xe Nâng', 'Toàn món 3 cung. Khuân về được thì khuân.', (p) => ring(p) && p.size === 3, { w: 2.5, day: 2, n: 3 }),
  S('kim-hoan', 'goldsmith', 'Thợ Kim Hoàn', 'Đồ khảm hạng sang: món 1 cung, cao hơn sạp thường một bậc.', (p) => ring(p) && p.size === 1, { day: 4, n: 3, boost: 1 }),
  S('hang-chong-chong', 'pinwheel-seller', 'Hàng Chong Chóng Giấy', 'Món vòng nhẹ hều. Giữ chặt kẻo bay.', (p) => ring(p) && p.mass <= 1, { day: 2 }),
  S('can-sat-vun', 'scrap-scale', 'Cô Cân Sắt Vụn', 'Chỉ nhận đồ nặng, cũng chỉ bán đồ nặng.', (p) => ring(p) && p.mass >= 1.8, { day: 2 }),
  // theo loại
  S('mai-dao', 'knife-grinder', 'Thợ Mài Dao Dạo', 'Món Lưỡi, cái nào cũng vừa qua đá mài.', (p) => tag(p, 'luoi'), { w: 2.5 }),
  S('pho-nhac', 'instrument-street', 'Phố Nhạc Cụ', 'Món Nhạc. Thử thoải mái, hàng xóm quen rồi.', (p) => tag(p, 'nhac'), { w: 2.5 }),
  S('cho-chim', 'bird-market', 'Chợ Thú Gỗ', 'Món Thú. Không cắn, trừ mấy con hay cắn.', (p) => tag(p, 'thu'), { w: 2.5 }),
  S('tiem-sua-may', 'repair-shop', 'Tiệm Sửa Đồ Điện', 'Món Máy. Lắp lại xong lúc nào cũng dư vài con ốc.', (p) => tag(p, 'may'), { w: 2.5 }),
  S('tiem-do-co', 'antique-shop', 'Tiệm Đồ Cổ', 'Món Cổ Vật. Sờ nhẹ thôi, bể là mua.', (p) => tag(p, 'co'), { day: 2 }),
  S('ganh-hang-rong', 'street-food-carrier', 'Gánh Hàng Rong', 'Đồ Ăn nóng, kèm vài món Thú con nít hay vòi.', (p) => tag(p, 'an') || (tag(p, 'thu') && p.size === 1), { w: 2.5 }),
  S('lo-phao', 'firework-workshop', 'Lò Pháo Hoa', 'Món Nổ và đồ Lửa cỡ nhỏ. Cấm hút thuốc.', (p) => tag(p, 'no') || (ring(p) && p.el === 'lua' && p.size === 1), { el: 'lua', day: 2 }),
  S('hot-toc', 'street-barber', 'Hớt Tóc Vỉa Hè', 'Đồ Lưỡi với đồ Máy, không quá 2 cung. Cắt lộn không đền.', (p) => ring(p) && p.size <= 2 && tag(p, 'luoi', 'may'), { day: 2 }),
  S('dong-ho', 'clock-shop', 'Tiệm Đồng Hồ', 'Chỉ bán món có hồi chiêu. Tới giờ là đánh, khỏi cần chạm.', (p) => ring(p) && !!p.v?.cd, { w: 2.5, day: 2 }),
  S('do-bao-ho', 'safety-gear-store', 'Kho Đồ Bảo Hộ', 'Món vòng biết đỡ đòn, giữ khoá. An toàn là trên hết.', (p) => ring(p) && guards(p), { el: 'dat', day: 2 }),
  // theo hệ
  S('thuoc-nam', 'herbal-medicine', 'Hàng Thuốc Nam', 'Món hệ Độc và hệ Đất. Liều lượng là chuyện của bạn.', (p) => p.slot !== 'launcher' && ['doc', 'dat'].includes(p.el), { el: 'doc', w: 3 }),
  S('vuon-nam', 'mushroom-garden', 'Vườn Nấm Sau Hè', 'Món vòng hệ Độc và hệ Ám, càng sáng càng độc.', (p) => ring(p) && ['doc', 'am'].includes(p.el), { el: 'doc', day: 3 }),
  S('tram-han', 'welding-station', 'Trạm Hàn Điện', 'Lửa gặp Sét. Đừng nhìn thẳng.', (p) => ring(p) && ['lua', 'set'].includes(p.el), { w: 2.5 }),
  S('tau-dem', 'night-train', 'Chuyến Tàu Đêm', 'Lật va li ra: toàn đồ Gió và Ám.', (p) => ['gio', 'am'].includes(p.el) && p.slot !== 'launcher', { w: 2.5, day: 2 }),
  S('cong-truong', 'construction-site', 'Công Trường', 'Đồ Đất, đồ Thép. Đội mũ vào rồi lựa.', (p) => ring(p) && ['dat', 'thep'].includes(p.el), { w: 2.5 }),
  S('cho-noi', 'floating-market', 'Chợ Nổi', 'Đồ Gió, đồ Đất treo lủng lẳng trên cây sào.', (p) => ring(p) && ['gio', 'dat'].includes(p.el), { day: 3 }),
  S('cho-dem', 'night-market', 'Chợ Đêm', 'Lửa, Ám, Độc. Toàn thứ làm địch héo từ từ.', (p) => ring(p) && ['lua', 'am', 'doc'].includes(p.el), { w: 2.5, day: 3 }),
  S('lo-duc-gang', 'cast-iron', 'Lò Đúc Nồi Gang', 'Đồ Thép nguyên khối. Gõ cái keng, nghe là biết thật.', (p) => p.el === 'thep' && p.slot !== 'launcher', { el: 'thep', w: 2.5 }),
  S('sac-pin', 'charging-kiosk', 'Quầy Sạc Pin', 'Đồ Sét và đồ Máy. Cắm nhầm lỗ ráng chịu.', (p) => p.el === 'set' || (ring(p) && tag(p, 'may')), { el: 'set', day: 3 }),
  // theo chỗ lắp
  S('xuong-dia', 'disk-foundry', 'Xưởng Đúc Đĩa', 'Chỉ bán đĩa. Thứ quyết định bạn lì tới đâu.', (p) => p.slot === 'disk' && !p.starter, { n: 3 }),
  S('tho-khoa', 'locksmith', 'Bác Thợ Khoá', 'Chỉ bán khớp. Bác đảm bảo bền hơn khoá nhà bác.', (p) => p.slot === 'joint' && !p.starter, { day: 2, n: 3 }),
  S('mai-mui', 'tip-grinder', 'Tiệm Mài Mũi', 'Chỉ bán mũi. Đổi mũi là đổi luôn dáng đi.', (p) => p.slot === 'tip' && !p.starter, { n: 3 }),
  S('san-phong', 'launch-yard', 'Sân Phóng Thử', 'Chỉ bán bệ phóng. Giật thử vài phát rồi hẵng mua.', (p) => p.slot === 'launcher' && !p.starter, { day: 3, n: 3 }),
  S('gara', 'motorbike-garage', 'Gara Xe Máy', 'Đĩa và khớp hàng độ, cao hơn sạp thường một bậc.', (p) => ['disk', 'joint'].includes(p.slot) && !p.starter, { day: 4, n: 3, boost: 1 }),
  S('do-choi', 'toy-store', 'Cửa Hàng Đồ Chơi', 'Mũi và bệ phóng xịn hơn một bậc. Có gói quà.', (p) => ['tip', 'launcher'].includes(p.slot) && !p.starter, { day: 5, n: 3, boost: 1 }),
  // đồ rương
  S('ve-chai', 'junk-collector', 'Cô Ve Chai', 'Đồ Rương bỏ túi là có tác dụng, thỉnh thoảng lẫn cái bệ phóng.', (p) => p.slot === 'bag' || (p.slot === 'launcher' && !p.starter), { w: 3, n: 5 }),
  S('tui-rut', 'pouch-seller', 'Cô Bán Túi Rút', 'Đồ Rương, Đồ Ăn, lẫn vài cái khớp. Món nào cũng cao hơn một bậc.', (p) => p.slot === 'bag' || tag(p, 'an') || (p.slot === 'joint' && !p.starter), { day: 5, n: 3, boost: 1 }),
  // theo cách bán
  S('be-bay-met', 'kid-mat-seller', 'Cậu Bé Bày Mẹt', 'Có đúng hai món nhỏ xíu, vét túi là đủ mua. Con chó thì không bán.', (p) => (ring(p) && p.size === 1) || p.slot === 'bag', { w: 1.5, n: 2 }),
  S('sieu-thi', 'mini-supermarket', 'Siêu Thị Mini', 'Sáu món một lượt, đủ hệ đủ cỡ. Tự lựa, tự khuân.', ring, { day: 3, n: 6 }),
  S('cho-gioi', 'flea-market', 'Chợ Giời Gầm Cầu', 'Đồ cũ thấp hơn một bậc nên rẻ. Khéo nhặt là đủ cặp để ghép.', (p) => ring(p) && !p.tier, { day: 4, n: 6, boost: -1 }),
  S('ham-trung-bay', 'private-showroom', 'Hầm Trưng Bày', 'Ba món to từ 2 cung, cao hơn một bậc. Nhìn thì miễn phí.', (p) => ring(p) && p.size >= 2, { day: 5, n: 3, boost: 1 }),
  S('xe-thung', 'mystery-truck', 'Xe Thùng Không Biển Số', 'Đúng hai món, cao hơn hai bậc. Trả tiền lẹ rồi đi.', ring, { w: 1.2, day: 6, n: 2, boost: 2 }),
  S('thuyen-buon', 'trading-boat', 'Thuyền Buôn Phương Xa', 'Năm món đủ chỗ lắp, cao hơn một bậc. Mai thuyền nhổ neo.', (p) => !p.starter && p.slot !== 'bag', { w: 1.8, day: 7, n: 5, boost: 1 }),
  S('dau-gia', 'auction-house', 'Phòng Đấu Giá', 'Ba món chỉ dân chơi mới biết, cao hơn hai bậc. Giá không mềm.', (p) => p.tier >= 1 && p.slot !== 'bag', { w: 1.5, day: 9, n: 3, boost: 2 }),
];

// ───────────── ĐỒ NGHỀ CHUNG
const OLD = { 'kep-chat': 'thu', 'song-kiem': 'cong', 'gio-bao': 'day', 'tan-luc': 'dau', 'hoi-quang': 'cuoi', 'nung-nau': 'cong', 'dien-tinh': 'cong', 'so-tay': 'dau', 'giap-day': 'thu', 'gan-li': 'thu', 'hap-huyet': 'quay', 'bong-ma': 'thu', 'no-khi': 'no', 'nhip-nhang': 'nhip', 'dai-suc': 'quay', 'cu-nang': 'cong' };
/** Lọc bí kíp theo chủ đề `th` (training2.js), kèm 16 bí kíp đầu tiên. */
const th = (...l) => (t) => l.some((x) => t.th?.includes(x) || OLD[t.id] === x);
const el = (...l) => (t) => l.includes(t.el);
/** Bí kíp đã biết mà còn lên bậc được bằng cách ôn. */
const review = (r) => r.s.training.map(trOf).filter((x) => x.tier < x.t.max && TRAINING_IDS.includes(x.id)).map((x) => x.id);
/** Bí kíp huyền thoại không nằm trong danh sách dạy thường, nên tự rút: chưa biết thì từ bậc Bạc, biết rồi thì bậc kế. */
const learnLegend = (r, n = 3) => {
  const l = TRAINING_ALL.filter((id) => TRAINING[id].src === 'legend'), have = new Map(r.s.training.map((x) => { const { id, tier } = trOf(x); return [id, tier]; })), out = [];
  while (l.length && out.length < n) { const id = l.splice(r.int(l.length), 1)[0], t = have.has(id) ? have.get(id) + 1 : Math.max(1, r.rollTier()); if (t <= TRAINING[id].max) out.push(id + '@' + t); }
  return out.length ? { phase: { kind: 'training', opts: out } } : r.offerLegend(3);
};
/** Xong a thì tới b (cả hai là kết quả của lệnh offer...). */
const chain = (a, b) => { if (!a.phase) return b; if (b.phase) a.phase.then = b.phase; return a; };
/** Lựa chọn đưa hẳn một món: động từ, tên món, và uid của món (hình và dấu mất món đi theo uid, không theo chữ). */
const give = (verb, it, text) => ({ name: `${verb} ${nm(it)}`, text, verb, lose: it.uid });
const nm = (it) => nameOf(it.id, it.tier), isRing = (it) => PART[it.id].slot === 'ring';
const day = (r, k = 1) => Math.floor(r.s.day * k);
/** Lấy hẳn một món khỏi người chơi. Đồ khảm trong nó rơi ra rương, hết chỗ thì thành vàng. */
const take = (r, it) => { r.detach(it); for (const x of it.in || []) if (r.s.bench.length < r.bag) r.s.bench.push(x); else r.s.gold += Math.ceil(r.price(x) / 2); it.in = null; r.fillBody(); };
/** Vài món đem đi đổi được: trong rương trước, rồi tới trên vòng (vòng luôn chừa lại ít nhất một món). */
const spare = (r, n = 3, ok = () => true) => [...r.s.bench, ...(r.s.ring.length > 1 ? [...r.s.ring].sort((a, b) => a.at - b.at) : [])].filter(ok).slice(0, n);
/** Mất uy tín vì chơi xấu, nhưng không bao giờ thua lượt vì chuyện này. */
const shame = (r, n) => { r.s.prestige = Math.max(1, r.s.prestige - n); };
/** Part to nhất trên vòng, khi vòng còn món khác. */
const big = (r) => (r.s.ring.length > 1 ? r.s.ring.reduce((a, x) => (PART[x.id].size > PART[a.id].size ? x : a)) : null);
const EL = { lua: 'Lửa', set: 'Sét', gio: 'Gió', dat: 'Đất', am: 'Ám', doc: 'Độc', thep: 'Thép' };
/** Hệ của lối chơi đang có; chưa thành lối thì lấy hệ nhiều part nhất trên vòng. */
const inLine = (r) => { if (r.build) return r.build.el; const n = {}; let b = 'thep'; for (const x of r.s.ring) { const e = PART[x.id].el; n[e] = (n[e] || 0) + 1; if (n[e] > (n[b] || 0)) b = e; } return b; };
const parts = (n, f, opt) => (r) => r.offerParts(n, f, opt);
const lock = (r, k = 1) => Math.round(r.hpGift() * k);

// ───────────── THẦY DẠY: trả tiền học theo chủ đề, hoặc một lối khác đáng cân nhắc. alt = [tên, lời, việc làm, giá]
const T = (id, art, name, text, filter, say, alt, o = {}) => {
  const { many = 3, fee = 0, dyn, ...rest } = o;
  return {
    id, name, text, art: 'enc-teacher-' + art, w: 1.2, teacher: 1, ...rest,
    options: (r) => [{ name: say[0], text: say[1], cost: 3 + Math.min(5, day(r, 0.5)) + fee }, { name: alt[0], ...(typeof alt[1] === 'function' ? told(alt[1](r)) : { text: alt[1] }), ...(alt[3] && { cost: alt[3](r) }) }],
    do(r, i) { return i === 0 ? r.offerTraining(dyn ? dyn(r) : filter, many) : alt[2](r); },
  };
};
const told = (x) => (typeof x === 'string' ? { text: x } : x);
export const TEACHERS = [
  T('ba-nhom-bep', 'stove-grandma', 'Bà Nhóm Bếp', 'Thổi một hơi, cả bếp than sáng rực. Bà bảo lửa cũng phải dỗ.', el('lua'), ['Học nhóm lửa', 'Chọn 1 trong 3 bí kíp hệ Lửa.'], ['Xin hòn than', 'Nhận một món vòng hệ Lửa.', parts(1, (p) => ring(p) && p.el === 'lua')], { el: 'lua' }),
  T('thay-vat-ly', 'physics', 'Thầy Vật Lý', 'Tóc thầy dựng đứng. Không phải do keo.', el('set'), ['Vào phòng thí nghiệm', 'Chọn 1 trong 3 bí kíp hệ Sét.'], ['Phụ thầy quấn dây đồng', 'Nhận 3 kinh nghiệm.', (r) => r.gain({ xp: 3 })], { el: 'set' }),
  T('chu-dieu-sao', 'kite-flutist', 'Chú Thả Diều Sáo', 'Diều hát trên trời, chú ngủ dưới đất.', el('gio'), ['Học nghe gió', 'Chọn 1 trong 3 bí kíp hệ Gió.'], ['Mượn cây sáo', 'Chọn 1 trong 2 món Nhạc.', parts(2, (p) => tag(p, 'nhac')), () => 2], { el: 'gio' }),
  T('cu-dap-de', 'dyke-builder', 'Cụ Đắp Đê', 'Nước lên một tấc, cụ đắp một thước.', el('dat'), ['Học đắp đê', 'Chọn 1 trong 3 bí kíp hệ Đất.'], ['Vác đất phụ cụ', (r) => `Khoá tối đa +${lock(r)} vĩnh viễn.`, (r) => r.gain({ lock: lock(r) })], { el: 'dat' }),
  T('bao-ve-ca-dem', 'night-guard', 'Chú Bảo Vệ Ca Đêm', 'Cái bóng của chú không giống chú lắm.', el('am'), ['Trực chung một ca', 'Chọn 1 trong 3 bí kíp hệ Ám.'], ['Đổi đồ với cái bóng', 'Chọn một món vòng, đổi lấy món khác cùng cỡ, cao hơn một bậc.', (r) => (r.s.ring.length ? r.offerTransmute() : r.gain({ gold: 4 + day(r) })), (r) => 4 + day(r)], { el: 'am', day: 2 }),
  T('thay-lang-ran', 'snake-healer', 'Thầy Lang Rắn', 'Độc hay thuốc, thầy bảo, chỉ khác nhau ở cái thìa.', el('doc'), ['Nếm thử một thìa', 'Chọn 1 trong 3 bí kíp hệ Độc.'], ['Xin thuốc bổ', 'Hồi 2 uy tín.', (r) => r.gain({ prestige: 2 })], { el: 'doc' }),
  T('vo-su-con', 'nunchaku', 'Nữ Võ Sư Côn', 'Côn vụt qua mũi bạn đúng một phân. Cô cố ý đấy.', el('thep'), ['Xin nhập môn', 'Chọn 1 trong 3 bí kíp hệ Thép.'], ['Đỡ thử ba côn', 'Trận nào cũng khởi đầu với thêm 6 Nộ.', (r) => r.gain({ rage: 6 })], { el: 'thep' }),
  T('co-xep-ban', 'wedding-seater', 'Cô Xếp Bàn Tiệc', 'Ai ngồi đâu, ai đối diện ai, cô nhớ hết sáu ghế.', th('vitri'), ['Học xếp chỗ', 'Chọn 1 trong 3 bí kíp về vị trí: trái, phải, đối diện.'], ['Bưng bê phụ cô', 'Nhận 4 vàng.', (r) => r.gain({ gold: 4 })]),
  T('to-truong', 'neighbourhood-warden', 'Bác Tổ Trưởng Dân Phố', 'Bán anh em xa, mua láng giềng gần.', th('ke'), ['Dự họp tổ dân phố', 'Chọn 1 trong 3 bí kíp về món nằm kề nhau.'], ['Xin thêm hàng xóm', 'Nhận một món vòng 1 cung.', parts(1, (p) => ring(p) && p.size === 1)]),
  T('tho-may', 'tailor', 'Bác Thợ May', 'Đo ba lần, cắt một lần. Quay to quay nhỏ gì cũng may vừa.', th('co'), ['Học đo ni', 'Chọn 1 trong 3 bí kíp về món to, món nhỏ.'], ['Đặt may đồ rộng', 'Chọn 1 trong 2 món 3 cung.', parts(2, (p) => ring(p) && p.size === 3), (r) => 4 + day(r)]),
  T('su-quet-la', 'leaf-monk', 'Chú Tiểu Quét Lá', 'Sân càng trống, chú cười càng tươi.', th('trong'), ['Quét cùng chú', 'Chọn 1 trong 3 bí kíp về cung trống, kín cung hoặc một mình.'], ['Buông bớt một món', (r) => { const x = r.s.bench[0]; return x ? { text: `Bỏ ${nm(x)} trong rương, khoá tối đa +${lock(r, 2)} vĩnh viễn.`, lose: x.uid } : 'Rương trống sẵn rồi, còn gì mà buông: nhận 3 kinh nghiệm.'; }, (r) => { const x = r.s.bench[0]; if (!x) return r.gain({ xp: 3 }); take(r, x); return r.gain({ lock: lock(r, 2) }); }], { day: 2 }),
  T('co-kham-trai', 'inlay-artisan', 'Cô Khảm Trai', 'Mảnh vỏ trai bé tí, đặt đúng chỗ là sáng cả tủ.', th('kham'), ['Học khảm', 'Chọn 1 trong 3 bí kíp về món đang khảm.'], ['Nhặt mảnh vụn', 'Chọn 1 trong 3 món 1 cung để khảm.', parts(3, (p) => ring(p) && p.size === 1), () => 2], { day: 2 }),
  T('bau-xiec', 'circus-master', 'Ông Bầu Gánh Xiếc', 'Voi, trống, xe đạp, người nuốt lửa. Càng lạ càng đông khách.', th('loai'), ['Vào gánh', 'Chọn 1 trong 3 bí kíp đếm theo hệ hoặc theo loại đồ.'], ['Lên diễn thử', 'Một nửa cơ hội được 8 vàng, diễn hỏng được 2.', (r) => r.gain({ gold: r.rnd() < 0.5 ? 8 : 2 })]),
  T('di-day', 'tightrope', 'Cô Đi Dây', 'Trên đầu cô là con quay, dưới chân cô là chợ.', th('can', 'quay'), ['Bước lên dây', 'Chọn 1 trong 3 bí kíp về cân bằng và sức quay.'], ['Mua cây sào', 'Chọn 1 trong 3 đĩa hoặc khớp.', parts(3, (p) => ['disk', 'joint'].includes(p.slot) && !p.starter), () => 3], { day: 2 }),
  T('thu-mon', 'goalkeeper', 'Thủ Môn Xóm Trên', 'Găng rách, đầu gối trầy, lưới vẫn sạch.', th('thu'), ['Tập bắt bóng', 'Chọn 1 trong 3 bí kíp phòng thủ.'], ['Đứng sút cho bạn ấy bắt', 'Nhận 2 kinh nghiệm và 2 vàng.', (r) => r.gain({ xp: 2, gold: 2 })]),
  T('co-quyen-anh', 'boxing-coach', 'Cô Huấn Luyện Quyền Anh', 'Cô nghỉ thi đấu rồi. Nắm đấm thì chưa.', th('cong'), ['Đeo găng vào', 'Chọn 1 trong 3 bí kíp tấn công.'], ['Nhảy dây tới tối', (r) => `Khoá tối đa +${lock(r)} vĩnh viễn.`, (r) => r.gain({ lock: lock(r) })]),
  T('nhac-truong', 'bandmaster', 'Nhạc Trưởng Bát Âm', 'Tám người thổi, một ông gõ nhịp, cả làng nhún theo.', th('nhip', 'no'), ['Học giữ nhịp', 'Chọn 1 trong 3 bí kíp về hồi chiêu và Nộ.'], ['Gõ ké một bài', 'Trận nào cũng khởi đầu với thêm 6 Nộ.', (r) => r.gain({ rage: 6 })], { day: 2 }),
  T('do-vat', 'wrestler', 'Đô Vật Hội Xuân', 'Anh ôm ai người đó bay ra khỏi vòng cát.', th('day'), ['Xuống sới vật', 'Chọn 1 trong 3 bí kíp đẩy, hất văng.'], ['Đặt cửa anh thắng', 'Mười trận anh thắng tám. Thắng nhận 7 vàng.', (r) => (r.rnd() < 0.8 ? r.gain({ gold: 7 }) : r.gain({ xp: 1 })), () => 3], { el: 'gio' }),
  T('cu-marathon', 'marathon-elder', 'Cụ Ông Chạy Bộ', 'Bảy mươi tuổi, đang chạy vòng thứ ba quanh thành phố.', th('cuoi', 'quay'), ['Chạy theo cụ', 'Chọn 1 trong 3 bí kíp về sức quay và lội ngược dòng.'], ['Chạy một đoạn rồi thôi', 'Hồi 2 uy tín.', (r) => r.gain({ prestige: 2 })], { day: 3 }),
  T('trong-tai', 'sprint-starter', 'Trọng Tài Đường Chạy', 'Đoàng! Ai còn đứng nghe là thua rồi.', th('dau'), ['Tập xuất phát', 'Chọn 1 trong 3 bí kíp mạnh ngay đầu trận.'], ['Mua bệ phóng cũ', 'Chọn 1 trong 3 bệ phóng.', parts(3, (p) => p.slot === 'launcher' && !p.starter), () => 3], { day: 2 }),
  T('gia-su', 'tutor', 'Cô Gia Sư', 'Cô không dạy bài mới. Cô bắt làm lại bài cũ tới khi thuộc.', null, ['Ôn bài cũ', 'Chọn một bí kíp đã biết để lên bậc kế. Chưa có bài nào thì học bài mới.'], ['Năn nỉ học bài mới', 'Chọn 1 trong 2 bí kíp bất kỳ.', (r) => r.offerTraining(() => true, 2), (r) => 2 + Math.min(4, day(r, 0.5))], { day: 5, dyn: (r) => { const l = review(r); return (t) => !l.length || l.includes(t.id); } }),
  T('ong-ke-chuyen', 'blind-storyteller', 'Ông Kể Chuyện Mù', 'Ông không nhìn thấy quay của bạn, nhưng nghe là biết thiếu gì.', () => true, ['Nghe hết năm chuyện', 'Chọn 1 trong 5 bí kíp đủ mọi hệ.'], ['Kể lại chuyện của mình', 'Nhận 4 kinh nghiệm.', (r) => r.gain({ xp: 4 })], { day: 4, many: 5, fee: 2, w: 1 }),
  T('ba-ben-song', 'fishing-witch', 'Bà Lão Bến Sông', 'Nồi của bà sôi quanh năm. Đừng hỏi trong đó có gì.', el('lua', 'doc', 'am'), ['Khuấy nồi phụ bà', 'Chọn 1 trong 4 bí kíp hệ Lửa, Độc hoặc Ám.'], ['Thả một món vào nồi', (r) => { const x = r.s.bench[0]; return x ? { text: `Mất ${nm(x)} trong rương, chọn 1 trong 3 món cao hơn sạp thường một bậc.`, lose: x.uid } : 'Rương trống, thả tạm hòn sỏi: nhận 3 kinh nghiệm.'; }, (r) => { const x = r.s.bench[0]; if (!x) return r.gain({ xp: 3 }); take(r, x); return r.offerParts(3, ring, { boost: 1 }); }], { day: 4, many: 4 }),
];

// ───────────── SỰ KIỆN
const E = (id, art, name, text, options, act, o) => ({ id, name, text, art: 'enc-' + art, w: 2, ...o, options, do: act });
const bet = (r) => 4 + 2 * day(r, 0.34);
export const EVENTS2 = [
  E('cam-do', 'pawn-shop', 'Tiệm Cầm Đồ', 'Ông chủ không hỏi vì sao bạn cần tiền. Ông chỉ hỏi đồ đâu.',
    (r) => [...spare(r).map((it) => give('Cầm', it, `Nhận ${r.price(it)} vàng, đúng bằng giá mua mới.`)), { name: 'Chuộc đồ người ta bỏ lại', text: 'Nhận một món cao hơn sạp thường một bậc.', cost: 4 + day(r) }, { name: 'Nghe ông kể chuyện nợ', text: 'Nhận 2 kinh nghiệm.' }],
    (r, i) => { const l = spare(r), x = l[i]; if (!x) return i === l.length ? r.givePart({ boost: 1 }) : r.gain({ xp: 2 }); const g = r.price(x); take(r, x); return r.gain({ gold: g }); }, { day: 2 }),
  E('lo-chung', 'common-furnace', 'Lò Nung Chung', 'Lò làng đỏ lửa mỗi tháng một lần. Muốn được gì thì bỏ vào thứ gì.',
    (r) => [...spare(r, 3, isRing).map((it) => give('Nấu chảy', it, 'Mất món này, chọn một món còn lại lên một bậc.')), { name: 'Đứng sưởi ké', text: 'Nhận 2 kinh nghiệm.' }, { name: 'Nhặt than vụn', text: 'Bán lại được 3 vàng.' }],
    (r, i) => { const l = spare(r, 3, isRing), x = l[i]; if (!x) return r.gain(i === l.length ? { xp: 2 } : { gold: 3 }); take(r, x); return r.offerUpgrade(); }, { day: 3, w: 2.5 }),
  E('nga-ba', 'fork-road', 'Ngã Ba Sương Mù', 'Biển chỉ đường trống trơn. Một bên toàn đá, một bên toàn đèn lồng.',
    () => [{ name: 'Đi đường đá', text: 'Lối quay to: chọn 1 trong 3 món 3 cung.' }, { name: 'Đi đường đèn lồng', text: 'Lối quay nhỏ: hai lần, mỗi lần chọn 1 trong 3 món 1 cung.' }],
    (r, i) => (i === 0 ? r.offerParts(3, (p) => ring(p) && p.size === 3) : chain(r.offerParts(3, (p) => ring(p) && p.size === 1), r.offerParts(3, (p) => ring(p) && p.size === 1))), { day: 2 }),
  E('dua-thuyen', 'dragon-boat', 'Đua Thuyền Rồng', 'Trống dồn, nước tung, chú bên cạnh đã khản cổ từ vòng loại.',
    (r) => [{ name: 'Đặt thuyền đỏ', text: `Mười lần thắng sáu. Thắng nhận ${bet(r) * 2} vàng.`, cost: bet(r) }, { name: 'Đặt thuyền xanh', text: `Bốn lần mới thắng một. Thắng nhận ${bet(r) * 5} vàng.`, cost: bet(r) }, { name: 'Chèo phụ', text: 'Nhận 3 kinh nghiệm.' }],
    (r, i) => { if (i === 2) return r.gain({ xp: 3 }); return r.rnd() < (i ? 0.25 : 0.6) ? r.gain({ gold: bet(r) * (i ? 5 : 2) }) : r.gain({ xp: 1 }); }),
  E('ve-so', 'lottery-seller', 'Cô Bé Bán Vé Số', 'Mưa lất phất, em còn đúng một xấp chưa bán.',
    () => [{ name: 'Mua một tờ', text: 'Mười tờ có một tờ trúng 30 vàng, ba tờ trúng 5 vàng.', cost: 2 }, { name: 'Mua hết cho em về', text: 'Hồi 3 uy tín, nhận 2 kinh nghiệm.', cost: 6 }],
    (r, i) => { if (i) return r.gain({ prestige: 3, xp: 2 }); const k = r.rnd(); return k < 0.1 ? r.gain({ gold: 30 }) : k < 0.4 ? r.gain({ gold: 5 }) : r.gain({ xp: 1 }); }),
  E('ruong-ba-khoa', 'three-lock-chest', 'Rương Ba Ổ Khoá', 'Mở ổ này thì hai ổ kia kẹt cứng. Người làm rương chắc vui tính lắm.',
    () => [{ name: 'Mở ổ nhỏ', text: 'Một món 1 cung, cao hơn sạp thường hai bậc.' }, { name: 'Mở ổ vừa', text: 'Một món 2 cung, cao hơn sạp thường một bậc.' }, { name: 'Mở ổ to', text: 'Chọn 1 trong 2 món 3 cung, bậc như sạp thường.' }],
    (r, i) => r.offerParts(i === 2 ? 2 : 1, (p) => ring(p) && p.size === i + 1, { boost: 2 - i }), { day: 3 }),
  E('gieng-lang', 'village-well', 'Giếng Làng', 'Nước trong veo. Dưới đáy có thứ gì cứ xoay hoài.',
    (r) => [{ name: 'Ném xu cầu may', text: 'Nhận ngẫu nhiên: 9 vàng, 5 kinh nghiệm, hoặc một món cao hơn một bậc.', cost: 3 }, { name: 'Uống một gáo', text: `Khoá tối đa +${lock(r)} vĩnh viễn.` }],
    (r, i) => { if (i) return r.gain({ lock: lock(r) }); const k = r.int(3); return k === 0 ? r.gain({ gold: 9 }) : k === 1 ? r.gain({ xp: 5 }) : r.givePart({ boost: 1 }); }),
  E('dam-cuoi', 'wedding-party', 'Đám Cưới Xóm Bên', 'Bạn không quen cô dâu, cũng không quen chú rể. Nhưng cỗ thì thơm.',
    (r) => [{ name: 'Mừng phong bì', text: 'Kết thân cả xóm: thu nhập mỗi ngày +1, hồi 1 uy tín.', cost: 4 + day(r, 0.5) }, { name: 'Vào ăn cỗ', text: 'Chọn 1 trong 2 món Đồ Ăn.' }],
    (r, i) => (i === 0 ? r.gain({ income: 1, prestige: 1 }) : r.offerParts(2, (p) => tag(p, 'an')))),
  E('cup-dien', 'blackout', 'Cúp Điện', 'Cả ngõ ồ lên một tiếng. Rồi ai cũng ra hiên ngồi.',
    () => [{ name: 'Thò tay vào thùng đồ', text: 'Nhận một món bất kỳ, cao hơn sạp thường một bậc.' }, { name: 'Cầm nhầm của hàng xóm', text: 'Chọn một món vòng, đổi lấy món khác cùng cỡ, cao hơn một bậc. Mất 1 uy tín.' }, { name: 'Thắp nến kể chuyện ma', text: 'Hồi 2 uy tín, nhận 1 kinh nghiệm.' }],
    (r, i) => { if (i === 2) return r.gain({ prestige: 2, xp: 1 }); if (i === 0) return r.givePart({ boost: 1 }); shame(r, 1); return r.s.ring.length ? r.offerTransmute() : r.gain({ gold: 4 }); }, { day: 4 }),
  E('tho-khac', 'seal-carver', 'Ông Khắc Dấu Cổng Chùa', 'Ông nhìn con quay một lúc lâu rồi bảo: để tôi chọn cho.',
    (r) => [{ name: 'Tuỳ ông khắc', text: 'Hai món trên vòng, mỗi cái nhận một lá bùa ngẫu nhiên. Món chưa có bùa được khắc trước.', cost: 4 + day(r, 0.5) }, { name: 'Học cầm dao khắc', text: 'Chọn 1 trong 2 bí kíp về món đang khảm.' }],
    (r, i) => {
      if (i) return r.offerTraining(th('kham'), 2);
      const l = [...r.s.ring].sort((a, b) => !!a.charm - !!b.charm).slice(0, 2); if (!l.length) return r.gain({ gold: 6 });
      for (const it of l) r.addCharm(it); return { got: { charm: l } };
    }, { day: 5 }),
  E('nuoc-len', 'flood', 'Nước Lên', 'Nước vào tới bậc thềm. Chỉ kịp cứu một thứ.',
    (r) => { const x = spare(r, 1)[0]; return [{ name: 'Cứu người trước', text: x ? `${nm(x)} trôi mất. Hồi 4 uy tín, nhận 4 kinh nghiệm.` : 'Hồi 4 uy tín.', lose: x?.uid }, { name: 'Ôm lấy thùng đồ', text: 'Mất 2 uy tín, chọn 1 trong 3 món cao hơn sạp thường một bậc.' }]; },
    (r, i) => { if (i) { shame(r, 2); return r.offerParts(3, (p) => !p.starter, { boost: 1 }); } const x = spare(r, 1)[0]; if (!x) return r.gain({ prestige: 4 }); take(r, x); return r.gain({ prestige: 4, xp: 4 }); }, { day: 4 }),
  E('cau-khi', 'monkey-bridge', 'Cầu Khỉ', 'Một cây tre bắc ngang kênh. Túi bạn thì nặng.',
    (r) => { const b = big(r); return [{ name: 'Bỏ bớt cho nhẹ', text: b ? `Bỏ lại ${nm(b)}. Khoá tối đa +${lock(r, 2)} vĩnh viễn, nhận 3 kinh nghiệm.` : `Chẳng có gì mà bỏ: khoá tối đa +${lock(r)} vĩnh viễn.`, lose: b?.uid }, { name: 'Cứ thế chạy qua', text: 'Có người thách 9 vàng. Một nửa cơ hội qua được, ngã thì ướt và được 1 kinh nghiệm.' }, { name: 'Đi vòng', text: 'Nhặt cá dọc đường đem bán: nhận 3 vàng.' }]; },
    (r, i) => { if (i === 2) return r.gain({ gold: 3 }); if (i === 1) return r.rnd() < 0.5 ? r.gain({ gold: 9 }) : r.gain({ xp: 1 }); const b = big(r); if (!b) return r.gain({ lock: lock(r) }); take(r, b); return r.gain({ lock: lock(r, 2), xp: 3 }); }, { day: 3 }),
  E('thay-boi', 'fortune-teller', 'Thầy Bói Xem Quay', 'Thầy đeo kính râm, sờ con quay của bạn rồi gật gù rất lâu.',
    (r) => [{ name: 'Hỏi lối đang đi', text: `Chọn 1 trong 3 món hệ ${EL[inLine(r)]}, hợp với bộ đồ hiện giờ.` }, { name: 'Hỏi lối chưa đi', text: 'Chọn 1 trong 3 món hệ khác, cao hơn sạp thường một bậc.' }],
    (r, i) => { const e = inLine(r); return i === 0 ? r.offerParts(3, (p) => ring(p) && p.el === e) : r.offerParts(3, (p) => ring(p) && p.el !== e, { boost: 1 }); }, { day: 2 }),
  E('hop-lop', 'class-reunion', 'Họp Lớp', 'Đứa thành giám đốc, đứa bán phở. Quay thì đứa nào cũng còn giữ.',
    (r) => [{ name: 'Đọ quay', text: 'Bạn cũ có con y hệt: nhận bản sao một món trên vòng.' }, { name: 'Ôn lại bài xưa', text: review(r).length ? 'Chọn một bí kíp đã biết, lên bậc kế.' : 'Nhận 4 kinh nghiệm.' }],
    (r, i) => { if (!i) return r.copyPart(); const l = review(r); return l.length ? r.offerTraining((t) => l.includes(t.id), 3) : r.gain({ xp: 4 }); }, { day: 4 }),
  E('khach-tay', 'lost-tourist', 'Khách Tây Lạc Đường', 'Anh cầm ngược bản đồ và đang rất tự tin.',
    () => [{ name: 'Dẫn tới tận nơi', text: 'Nhận 4 vàng, hồi 1 uy tín.' }, { name: 'Dẫn đi vòng cho đáng tiền', text: 'Nhận 9 vàng, mất 1 uy tín.' }, { name: 'Đổi đồ lưu niệm', text: 'Nhận một món ngẫu nhiên.' }],
    (r, i) => { if (i === 2) return r.givePart({}); if (i === 0) return r.gain({ gold: 4, prestige: 1 }); shame(r, 1); return r.gain({ gold: 9 }); }),
  E('phien-doi-do', 'barter-fair', 'Phiên Chợ Đổi Đồ', 'Ở đây không ai cầm tiền. Đồ đổi đồ, ưng là gật.',
    (r) => [...spare(r).map((it) => give('Đem đổi', it, `Chọn 1 trong 3 món ${isRing(it) ? `${PART[it.id].size} cung` : 'cùng chỗ lắp'}, cao hơn sạp thường một bậc.`)), { name: 'Ăn bát thắng cố', text: 'Nhận 3 kinh nghiệm.' }, { name: 'Dạy con nít chơi quay', text: 'Hồi 1 uy tín, nhận 1 kinh nghiệm.' }],
    (r, i) => { const l = spare(r), x = l[i]; if (!x) return r.gain(i === l.length ? { xp: 3 } : { prestige: 1, xp: 1 }); const p = PART[x.id]; take(r, x); return r.offerParts(3, (q) => q.slot === p.slot && q.size === p.size && q.id !== p.id, { boost: 1 }); }, { day: 3 }),
  E('mua-da', 'hailstorm', 'Mưa Đá', 'Mái tôn kêu như trống hội. Cục nào rơi trúng kim loại cũng loé vàng.',
    (r) => [{ name: 'Phơi cả con quay', text: 'Ba lần thì hai lần được: hai món ngẫu nhiên lên một bậc. Xui thì chỉ nhặt được 2 vàng.' }, { name: 'Thò ra một chút', text: 'Chắc chắn một món ngẫu nhiên lên một bậc.' }, { name: 'Trú dưới hiên', text: `Khoá tối đa +${lock(r)} vĩnh viễn.` }],
    (r, i) => { if (i === 2) return r.gain({ lock: lock(r) }); if (i === 1) return r.upgradeRandom(1); return r.rnd() < 0.667 ? r.upgradeRandom(2) : r.gain({ gold: 2 }); }, { day: 5, w: 1.5 }),
  E('gio-to-nghe', 'craft-ancestor-day', 'Giỗ Tổ Nghề Rèn', 'Trên bàn thờ là cái búa mòn vẹt và con quay đầu tiên của làng.',
    (r) => [{ name: 'Dâng lễ lớn', text: 'Hai lần liền, mỗi lần chọn một món lên một bậc.', cost: 9 + day(r) }, { name: 'Thắp nén nhang', text: `Trận nào cũng khởi đầu với thêm 8 Nộ, khoá tối đa +${lock(r, 0.5)}.` }],
    (r, i) => { if (i) return r.gain({ rage: 8, lock: lock(r, 0.5) }); let left = 0; for (const x of r.all()) left += 3 - x.it.tier; return left > 1 ? { phase: { kind: 'upgrade', then: { kind: 'upgrade' } } } : r.offerUpgrade(); }, { day: 6, w: 1.6 }),
  E('be-xin-hoc', 'little-apprentice', 'Cô Bé Xin Học', 'Con quay gỗ tự đẽo, lệch hẳn một bên. Mắt thì sáng quắc.',
    (r) => [...r.s.training.slice(0, 3).map((x) => ({ name: 'Truyền ' + trName(x), text: 'Bạn quên bí kíp này, bù lại được chọn 1 trong 5 bí kíp khác. Hồi 2 uy tín.' })), { name: 'Chỉ cách quấn dây', text: 'Nhận 4 kinh nghiệm.' }, { name: 'Mua tặng em sợi dây mới', text: 'Hồi 3 uy tín.', cost: 3 }],
    (r, i) => { const l = r.s.training.slice(0, 3), x = l[i]; if (!x) return r.gain(i === l.length ? { xp: 4 } : { prestige: 3 }); const { id } = trOf(x), o = r.offerTraining((t) => t.id !== id, 5); r.s.training = r.s.training.filter((y) => y !== x); r.gain({ prestige: 2 }); return o; }, { day: 5 }),
  E('len-doi', 'trade-up-counter', 'Quầy Lên Đời', 'Bù thêm ít tiền, cầm về đúng món đó nhưng bóng hơn.',
    (r) => [{ name: 'Bù tiền lấy bản xịn hơn', text: 'Chọn 1 trong 3 món bạn đang có, bản cao hơn một bậc.', cost: 4 + day(r) }, { name: 'Xin hàng trưng bày', text: 'Chọn 1 trong 2 đĩa, khớp hoặc mũi.' }],
    (r, i) => {
      if (i) return r.offerParts(2, (p) => ['disk', 'joint', 'tip'].includes(p.slot) && !p.starter);
      const l = r.all().filter((x) => x.it.tier < 3 && !PART[x.it.id].starter), out = [];
      while (l.length && out.length < 3) { const { it } = l.splice(r.int(l.length), 1)[0]; if (!out.some((x) => x.id === it.id)) out.push(r.item(it.id, it.tier + 1)); }
      return out.length ? { phase: { kind: 'parts', opts: out } } : r.offerUpgrade();
    }, { day: 3 }),
  E('cho-vay', 'moneylender', 'Anh Cho Vay Vui Tính', 'Anh cười suốt. Cuốn sổ của anh thì không.',
    (r) => [{ name: 'Vay nóng', text: `Nhận ngay ${12 + day(r)} vàng, thu nhập mỗi ngày giảm 1.` }, { name: 'Gửi tiết kiệm', text: 'Thu nhập mỗi ngày +2.', cost: 9 + day(r) }, { name: 'Uống trà rồi về', text: 'Nhận 2 kinh nghiệm.' }],
    (r, i) => { if (i === 2) return r.gain({ xp: 2 }); if (i === 1) return r.gain({ income: 2 }); r.s.income = Math.max(0, r.s.income - 1); return r.gain({ gold: 12 + day(r) }); }, { day: 2 }),
  E('tram-dung-chan', 'rest-stop', 'Trạm Dừng Chân', 'Hai giờ sáng, đèn vàng, tô mì bốc khói. Còn xa lắm mới tới.',
    (r) => [{ name: 'Gọi tô mì đặc biệt', text: 'Hồi 5 uy tín.', cost: 6 }, { name: 'Mắc võng ngủ một giấc', text: `Khoá tối đa +${lock(r)} vĩnh viễn, nhận 2 kinh nghiệm.` }, { name: 'Đấu quay với bác tài', text: 'Mười lần thắng bốn. Thắng thì nhận một món cao hơn hai bậc, thua được 3 vàng an ủi.' }],
    (r, i) => { if (i === 0) return r.gain({ prestige: 5 }); if (i === 1) return r.gain({ lock: lock(r), xp: 2 }); return r.rnd() < 0.4 ? r.givePart({ boost: 2 }) : r.gain({ gold: 3 }); }, { day: 8 }),
  // hiếm
  E('ruong-day-ho', 'lake-chest', 'Rương Đồng Đáy Hồ', 'Nắp rương hé một khe. Ánh sáng lọt ra không phải của trăng.',
    () => [{ name: 'Cạy nắp', text: 'Chọn 1 trong 3 món Huyền Thoại.' }, { name: 'Giao cho bảo tàng', text: 'Nhận 16 vàng, hồi 4 uy tín.' }],
    (r, i) => (i ? r.gain({ gold: 16, prestige: 4 }) : r.offerLegend(3)), { day: 4, w: 0.35, rare: 1 }),
  E('nghe-nhan-cuoi', 'last-artisan', 'Nghệ Nhân Cuối Cùng', 'Cụ nói đời cụ còn rèn được đúng một món. Cần thứ gì đó để nấu lại.',
    (r) => [...spare(r, 3, isRing).map((it) => give('Giao', it, 'Mất món này, chọn 1 trong 4 món Huyền Thoại.')), { name: 'Xin cụ truyền nghề', text: 'Chọn 1 trong 2 bí kíp Huyền Thoại.' }, { name: 'Đưa cụ ra chợ bán hàng', text: `Chia đôi tiền lời: nhận ${10 + day(r)} vàng, hồi 2 uy tín.` }],
    (r, i) => { const l = spare(r, 3, isRing), x = l[i]; if (!x) return i === l.length ? learnLegend(r, 2) : r.gain({ gold: 10 + day(r), prestige: 2 }); take(r, x); return r.offerLegend(4); }, { day: 6, w: 0.35, rare: 1 }),
  E('mo-quay-vang', 'golden-dream', 'Giấc Mơ Quay Vàng', 'Con quay to bằng quả núi, xoay chậm giữa trời sao. Nó biết tên bạn.',
    (r) => [{ name: 'Chạm tay vào', text: 'Chọn 1 trong 3 bí kíp Huyền Thoại.' }, { name: 'Trèo lên đỉnh', text: 'Chọn 1 trong 2 món Huyền Thoại.' }, { name: 'Ngủ tiếp', text: `Khoá tối đa +${lock(r, 2)} vĩnh viễn.` }],
    (r, i) => (i === 0 ? learnLegend(r) : i === 1 ? r.offerLegend(2) : r.gain({ lock: lock(r, 2) })), { day: 5, w: 0.3, rare: 1 }),
  E('gac-xep-ong', 'grandpa-attic', 'Gác Xép Của Ông', 'Hộp thiếc mở ra, con quay của ông vẫn tự xoay sau năm mươi năm.',
    () => [{ name: 'Xin con quay của ông', text: 'Chọn 1 trong 2 món Huyền Thoại, rồi chọn một món lên một bậc.' }, { name: 'Giữ tấm ảnh cũ', text: 'Hồi 6 uy tín, thu nhập mỗi ngày +2.' }],
    (r, i) => (i ? r.gain({ prestige: 6, income: 2 }) : chain(r.offerLegend(2), r.offerUpgrade())), { day: 7, w: 0.35, rare: 1 }),
];
