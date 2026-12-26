// Tầng combo: bùa gắn lên từng part, tuyệt kỹ khi ghép đúng cặp kề nhau, và sổ lối chơi để người chơi biết mình đang đi hướng nào.
// Bùa: `fire(c, n)` chạy mỗi khi part mang bùa ra đòn (trúng cung hoặc hết hồi chiêu); n = số cung x hệ số bậc.
import { COMBOS2, BUILDS2 } from './combos2.js';
import { SECS } from './parts.js';
export const CHARMS = {
  chay: { name: 'Bùa Cháy', el: 'lua', text: 'Mỗi lần ra đòn: gây thêm {n} Cháy.', k: 2.4, fire(c, n) { c.burn(n); } },
  doc: { name: 'Bùa Độc', el: 'doc', text: 'Mỗi lần ra đòn: gây thêm {n} Độc.', k: 1.1, fire(c, n) { c.poison(n); } },
  loi: { name: 'Bùa Lôi', el: 'set', text: 'Mỗi lần ra đòn: nạp {n} điện.', k: 1.3, fire(c, n) { c.charge(Math.max(1, Math.round(n))); } },
  bang: { name: 'Bùa Băng', el: 'set', text: 'Mỗi lần ra đòn: đóng băng một món của địch {n} giây.', k: 0.35, flat: 1, fire(c, n) { c.freeze(n); } },
  phong: { name: 'Bùa Phong', el: 'gio', text: 'Mỗi lần ra đòn: đẩy địch, món càng to đẩy càng mạnh.', k: 0.45, fire(c, n) { c.push(Math.min(1.6, n)); } },
  toc: { name: 'Bùa Thần Tốc', el: 'gio', text: 'Hồi chiêu nhanh hơn 35%. Món không có hồi chiêu thì tự ra đòn mỗi 4 giây.', k: 0, fast: 0.65, auto: 4 },
  thuc: { name: 'Bùa Thúc Giục', el: 'gio', text: 'Mỗi lần ra đòn: hai món kề bên hồi chiêu nhanh {n} giây.', k: 0.6, flat: 1, fire(c, n) { c.hasteAdj(n); } },
  giap: { name: 'Bùa Hộ Thân', el: 'dat', text: 'Mỗi lần ra đòn: nhận {n} Giáp.', k: 5, fire(c, n) { c.shield(n); } },
  lanh: { name: 'Bùa Lành', el: 'dat', text: 'Mỗi lần ra đòn: hồi {n} khoá.', k: 3.6, fire(c, n) { c.repair(n); } },
  reu: { name: 'Bùa Rêu', el: 'dat', text: 'Mỗi lần ra đòn: từ giờ tới hết trận, mỗi giây hồi thêm {n} khoá.', k: 0.35, fire(c, n) { c.regen(n); } },
  hut: { name: 'Bùa Hút Hồn', el: 'am', text: 'Mỗi lần ra đòn: hút {n}% sức quay.', k: 0.9, fire(c, n) { c.drain(n); } },
  lay: { name: 'Bùa Sa Lầy', el: 'am', text: 'Mỗi lần ra đòn: địch chậm 30% trong {n} giây.', k: 0.6, flat: 1, fire(c, n) { c.slow(0.3, n); } },
  hacdieu: { name: 'Bùa Hắc Diệu', el: 'am', text: 'Sát thương của món này gấp đôi. Món không gây sát thương thì mỗi lần ra đòn gây {n} sát thương.', k: 7, amp: 2, fire(c, n) { if (!c.part.v.dmg) c.dmg(n / 2); } },
  sat: { name: 'Bùa Chí Tử', el: 'thep', text: 'Chí mạng +{n}% cho cả con quay.', k: 7, init(c, n) { c.stat('crit', n); } },
  doi: { name: 'Bùa Song Đả', el: 'thep', text: 'Mỗi lần ra đòn thì ra thêm một đòn nữa, mạnh bằng một nửa.', k: 0, twice: 0.5 },
  rang: { name: 'Bùa Rạng Ngời', el: 'thep', text: 'Món này và hai món kề bên không bao giờ bị đóng băng hay phá hỏng, và mạnh hơn 20%.', k: 0, amp: 1.2, safe: 1 },
  vang: { name: 'Bùa Kim', el: 'thep', text: 'Sát thương của món này mạnh hơn 30%. Bán được giá gấp ba.', k: 0, amp: 1.3 },
};
export const CHARM_IDS = Object.keys(CHARMS);
export const charmPower = (id, size, tier) => Math.round(CHARMS[id].k * size * (CHARMS[id].flat ? [1, 1.25, 1.55, 2] : [1, 1.6, 2.5, 4])[tier] * 10) / 10;
const CHARM_N = new RegExp('\\{n\\}' + SECS.source);
export const charmText = (id, size, tier) => CHARMS[id].text.replace(CHARM_N, (_, g) => { const n = charmPower(id, size, tier); return String(g || n < 3 ? n : Math.round(n)).replace('.', ','); });

// Tuyệt kỹ: hai part nằm kề nhau trên vòng (hoặc `any`: cùng có mặt trên con quay). `on` chạy như một part ẩn; c.combo(tên) hiện chữ giữa trận.
const K = (id, name, a, b, text, on, o) => ({ id, name, need: [a, b], text, on, ...o });
export const COMBOS = [
  K('hoa-diem-son', 'Hoả Diệm Sơn', 'quat-ba-tieu', ['nanh-than', 'lo-ren', 'than-to-ong', 'duoc-te'], 'Quạt Ba Tiêu ra đòn: Cháy trên địch tăng gấp rưỡi.', { fired(c, v, h) { if (h.p.id === 'quat-ba-tieu' && c.foe.burn > 1) { c.foe.burn *= 1.5; c.combo(); } } }),
  K('tu-truong', 'Bão Từ Trường', 'nam-cham', ['cuon-tesla', 'mat-bao', 'ac-quy'], 'Cú va ngay sau khi Nam Châm hút: xả hết điện, mỗi điện gây 1,6 sát thương.', { fired(c, v, h) { if (h.p.id === 'nam-cham') c.part.mem = 1; }, clash(c) { if (c.part.mem && c.me.charge > 2) { c.part.mem = 0; const n = c.me.charge; c.charge(-n); c.bolt(() => c.dmg(n * 1.6 * c.me.scale)); c.combo(); } } }),
  K('dap-muoi', 'Tung Hứng', 'canh-nang', ['bua-ta', 'ta-xich', 'chay-gia'], 'Hất tung địch: gây ngay 16 sát thương, đập địch rơi xuống.', { foeLift(c) { if (c.time - (c.part.last ?? -9) < 1.5) return; c.part.last = c.time; c.dmg(16 * c.me.scale, { delay: 0.18 }); c.foe.vz = -3; c.combo(); } }),
  K('hoi-lang', 'Hội Làng', 'trong-dong', ['sao-dieu', 'phach-tre', 'ken-xung-tran', 'chuong-gio'], 'Trống Đồng trả đòn: mọi món Nhạc ra đòn ngay, thêm 12 Nộ.', { fired(c, v, h) { if (h.p.id === 'trong-dong' && h.wave) { c.energy(12); for (const p of c.me.parts) if (p.cd && c.is(p, 'nhac')) p.cdT = p.cd; c.combo(); } } }),
  K('thanh-dong', 'Thành Đồng Vách Sắt', 'mai-rua', ['gach-bat-trang', 'da-ong', 'trong-dong'], 'Mỗi lần nhận Giáp: nhận nhiều hơn 35%.', { init(c) { c.stat('shieldAmp', 0.35); c.combo(); } }),
  K('ma-ca-rong', 'Dạ Yến', 'rang-doi', ['cao-su-den', 'moi-cau-hon', 'nhen-giang'], 'Mỗi 1% sức quay bạn hút được: hồi 2 khoá.', { youDrain(c, v, h) { c.repair(h.n * 2 * c.me.scale); if (c.time - (c.part.last ?? -9) > 3) { c.part.last = c.time; c.combo(); } } }),
  K('song-chuy', 'Song Chuỳ', 'guong-vo', ['bua-ta', 'doc-co-kiem', 'banh-da', 'vuot-cuong-phong'], 'Gương Vỡ đánh lại đòn mạnh gấp đôi.', { init(c) { c.me.mirrorAmp = 2; c.combo(); } }),
  K('giao-thua', 'Đêm Giao Thừa', 'banh-phao', ['phao-hoa', 'da-lua', 'den-troi'], 'Lướt vành sân: nổ liền ba viên pháo, mỗi viên gây 8 sát thương.', { rail(c) { const p = c.me.parts.find((q) => q.id === 'banh-phao'); if (!p?.ammo) return; const n = Math.min(3, p.ammo); p.ammo -= n; for (let i = 0; i < n; i++) c.dmg(8 * c.me.scale, { delay: 0.15 + i * 0.12 }); c.combo(); } }),
  K('may-xe', 'Xưởng Xẻ Gỗ', 'luoi-cua', ['lo-xo', 'bi-sat', 'banh-da'], 'Mỗi lần Lưỡi Cưa ra đòn: mọi đòn mạnh thêm 3% tới hết trận.', { fired(c, v, h) { if (h.p.id === 'luoi-cua') { c.stat('atk', 0.03); if (++c.part.mem % 4 === 1) c.combo(); } } }),
  K('bay-song', 'Trận Địa Cọc', 'coc-bach-dang', ['re-da', 'keo-deo', 'nhen-giang', 'sung-trau'], 'Mỗi lần bạn trả đòn: địch chậm 30% trong 1,5 giây.', { youReflect(c) { c.slow(0.3, 1.5); if (c.time - (c.part.last ?? -9) > 3) { c.part.last = c.time; c.combo(); } } }),
  K('cho-vay', 'Cho Vay Nặng Lãi', 'so-no', ['dong-xu-co', 'can-can'], 'Sổ Nợ được tính thêm 10 vàng. Thắng trận: nhận 2 vàng.', { init(c) { c.me.purse += 10; c.me.gold += 2; c.combo(); } }),
  K('lien-hoan', 'Liên Hoàn Cước', 'mong-ho', ['vuot-cuong-phong', 'bao-kim', 'dao-xung'], 'Mỗi lần Móng Hổ ra đòn: thêm 2% chí mạng tới hết trận, tối đa 25 lần.', { fired(c, v, h) { if (h.p.id === 'mong-ho' && c.part.mem < 25) { c.part.mem++; c.stat('crit', 2); if (c.part.mem % 4 === 1) c.combo(); } } }),
  K('tran-dien', 'Đoản Mạch', 'cau-dao', ['kim-thu-loi', 'cau-chi', 'mat-bao', 'cuon-tesla'], 'Mỗi lần làm địch Choáng: mỗi điện đang có gây 0,8 sát thương.', { youStun(c) { if (c.me.charge > 1) { c.dmg(c.me.charge * 0.8 * c.me.scale); c.combo(); } } }),
  K('ao-anh', 'Kính Vạn Hoa', 'guong-vo', ['bong-doi', 'man-suong', 'mat-na-tuong'], 'Mỗi lần né được: né tiếp mọi đòn trong 0,5 giây.', { evaded(c) { c.ghost(0.5); c.combo(); } }),
  K('bep-nha', 'Bữa Cơm Nhà', 'noi-pho', ['banh-mi', 'keo-deo'], 'Đồ Ăn đã mạnh thêm bao nhiêu điểm: mọi đòn mạnh hơn 2% cho mỗi điểm.', { init(c) { let g = 0; for (const p of c.me.parts) g += p.grow || 0; c.stat('atk', g * 0.02); c.combo(); } }),
  K('phuong-hoang', 'Phượng Hoàng Niết Bàn', 'canh-phuong', ['long-vu-ruc', 'duoc-te', 'than-to-ong'], 'Khoá lần đầu dưới 25%: hồi 20% khoá, gây 10 Cháy.', { click(c) { if (c.part.dead || c.me.lock > c.me.lockMax * 0.25 || c.me.lock <= 0) return; c.part.dead = 1; c.repair(c.me.lockMax * 0.2); c.burn(10 * c.me.scale); c.combo(); } }),
];
COMBOS.push(...COMBOS2);
const has = (n, id) => (Array.isArray(n) ? n.includes(id) : n === id);
/** Vòng part trải phẳng: cả món khảm, mỗi món kèm chỗ đứng (at) và bề rộng (n) của món chủ. */
export const flat = (ring, sizeOf) => ring.flatMap((r) => { const n = sizeOf(r.id); return [{ id: r.id, at: r.at, n }, ...(r.in || []).map((x) => ({ id: x.id, at: r.at, n, host: r.id }))]; });
/** Các tuyệt kỹ đang kích hoạt với vòng part này: hai món kề nhau, hoặc món này khảm trong món kia. */
export function activeCombos(ring, sizeOf) {
  const l = flat(ring, sizeOf), near = (x, y) => x.at === y.at || (x.at + x.n) % 6 === y.at || (y.at + y.n) % 6 === x.at;
  return COMBOS.filter((k) => l.some((x) => has(k.need[0], x.id) && l.some((y) => y !== x && has(k.need[1], y.id) && near(x, y))));
}
/** Sắp thành: đã có một nửa, và nửa kia là những món nào. */
export const halfCombos = (ids) => COMBOS.filter((k) => ids.some((i) => has(k.need[0], i)) !== ids.some((i) => has(k.need[1], i)));

// Sổ lối chơi: mỗi lối nêu món chủ chốt, món phụ, và cách nó thắng.
export const BUILDS = [
  { id: 'thieu', name: 'Thiêu Rụi', el: 'lua', win: 'Bung', key: ['than-to-ong', 'nanh-than', 'lo-ren', 'den-troi'], plus: ['quat-ba-tieu', 'bep-hong-ngoai', 'long-vu-ruc'], text: 'Gây thật nhiều Cháy và giữ cho lửa không tắt.' },
  { id: 'phao', name: 'Đêm Giao Thừa', el: 'lua', win: 'Bung', key: ['banh-phao', 'phao-hoa', 'da-lua'], plus: ['mui-banh-rang', 'canh-nang'], text: 'Pháo nổ hết lại nạp đầy, viên cuối mạnh gấp ba.' },
  { id: 'tuthieu', name: 'Tự Thiêu', el: 'lua', win: 'Bung', key: ['duoc-te', 'canh-phuong', 'oc-long'], plus: ['may-mai', 'khop-ve-sau', 'cau-chi'], text: 'Khoá càng thấp đánh càng đau. Bung một lần thì sống lại.' },
  { id: 'binhdien', name: 'Bình Điện Khổng Lồ', el: 'set', win: 'Bung', key: ['ac-quy', 'cuon-tesla', 'kim-thu-loi'], plus: ['nam-cham', 'dia-song-sinh', 'khop-dong-ho'], text: 'Dồn thật nhiều điện rồi để Cuộn Tesla phóng sét.' },
  { id: 'chimang', name: 'Một Nhát Chí Mạng', el: 'set', win: 'Bung', key: ['dao-xung', 'mat-bao', 'ac-quy'], plus: ['mong-ho', 'bao-kim'], text: 'Chí mạng liên tục, mỗi lần chí mạng nạp điện và làm Choáng.' },
  { id: 'khoacung', name: 'Khoá Cứng', el: 'set', win: 'Cạn', key: ['cau-dao', 'ray-dien', 'mat-bao'], plus: ['nhen-giang', 'cau-chi', 'khop-dong-ho'], text: 'Mỗi cú làm Choáng kéo theo cả dàn món Sét đánh dồn.' },
  { id: 'vangsan', name: 'Đá Văng Khỏi Sân', el: 'gio', win: 'Văng', key: ['quat-ba-tieu', 'chong-chong', 'chuong-gio'], plus: ['mui-phang', 'khop-ca-kheo', 'na-thun'], text: 'Đẩy ngày càng mạnh cho tới khi địch văng khỏi sân.' },
  { id: 'tunghung', name: 'Tung Hứng', el: 'gio', win: 'Bung', key: ['canh-nang', 'du-luon', 'sao-dieu'], plus: ['bua-ta', 'den-troi', 'phao-hoa'], text: 'Hất tung địch hết lần này tới lần khác.' },
  { id: 'ngannhat', name: 'Ngàn Nhát', el: 'gio', win: 'Bung', key: ['bao-kim', 'mong-ho', 'luoi-cua'], plus: ['dinh-tan', 'vuot-cuong-phong'], text: 'Đánh thật nhiều nhát nhỏ, Đinh Tán làm nhát nào cũng đau hơn.' },
  { id: 'thanhtri', name: 'Thành Trì Biết Đi', el: 'dat', win: 'Cạn', key: ['mai-rua', 'chay-gia', 'da-ong'], plus: ['coi-xay', 'dia-gang', 'gach-bat-trang'], text: 'Dồn thật nhiều Giáp rồi lấy Giáp húc địch.' },
  { id: 'gai', name: 'Đừng Chạm Vào Tôi', el: 'dat', win: 'Bung', key: ['coc-bach-dang', 'sung-trau', 'trong-dong'], plus: ['mui-bi', 'khop-tu-siet', 'keo-deo'], text: 'Để địch tự húc vào gai của bạn.' },
  { id: 'nangky', name: 'Tảng Đá Lăn', el: 'dat', win: 'Văng', key: ['ta-xich', 'da-ong', 'mai-rua'], plus: ['dia-gang', 'bua-ta'], text: 'Mỗi lần nhận Giáp lại nặng thêm, cuối trận không ai đẩy nổi.' },
  { id: 'hutmau', name: 'Dạ Yến', el: 'am', win: 'Cạn', key: ['rang-doi', 'cao-su-den', 'moi-cau-hon'], plus: ['mui-kim', 'nhan-tinh-cau', 'dong-ho-cat'], text: 'Hút sức quay của địch để đánh đau và hồi khoá.' },
  { id: 'bongma', name: 'Bóng Ma', el: 'am', win: 'Cạn', key: ['bong-doi', 'man-suong', 'guong-vo'], plus: ['mui-bang', 'mat-na-tuong'], text: 'Né đòn, mỗi lần né xong thì đánh trả.' },
  { id: 'guong', name: 'Gương Soi Gương', el: 'am', win: 'Bung', key: ['guong-vo', 'bua-ta'], plus: ['banh-da', 'dia-lech'], text: 'Lắp một món thật to rồi đánh lại đòn của nó.' },
  { id: 'dannhac', name: 'Dàn Nhạc Xuất Quân', el: 'thep', win: 'Bung', key: ['ken-xung-tran', 'phach-tre', 'sao-dieu', 'chuong-gio'], plus: ['trong-dong', 'dia-than', 'trong-lenh'], text: 'Món Nhạc này ra đòn kéo theo món Nhạc kia, Nộ mau đầy.' },
  { id: 'chusotien', name: 'Trùm Cho Vay', el: 'thep', win: 'Bung', key: ['so-no', 'dong-xu-co'], plus: ['can-can', 'ban-xoay-gom'], text: 'Để dành vàng. Càng nhiều vàng đánh càng đau.' },
  { id: 'quanan', name: 'Quán Ăn Đêm', el: 'thep', win: 'Bung', key: ['banh-mi', 'noi-pho', 'keo-deo'], plus: ['can-can'], text: 'Lắp Đồ Ăn từ sớm, thắng trận nào mạnh thêm trận đó.' },
  { id: 'docco', name: 'Độc Cô Cầu Bại', el: 'thep', win: 'Bung', key: ['doc-co-kiem'], plus: ['dia-lech', 'mui-cao-su', 'may-mai'], text: 'Chỉ lắp một thanh kiếm, bỏ trống cả vòng.' },
  { id: 'daquay', name: 'Quá Tốc', el: 'thep', win: 'Bung', key: ['banh-da', 'may-mai', 'bi-sat'], plus: ['nhan-tinh-cau', 'canh-phuong'], text: 'Giữ sức quay thật cao để đánh đau hơn.' },
];
BUILDS.push(...BUILDS2);
export const BUILD = Object.fromEntries(BUILDS.map((b) => [b.id, b]));
/** Lối chơi khớp nhất với các món đang lắp (món chủ chốt tính 2, món phụ tính 1). Dưới 3 điểm thì coi như chưa thành lối. */
export function detectBuild(ids) {
  let best = null, sc = 2; const set = new Set(ids);
  for (const b of BUILDS) { let n = 0; for (const k of b.key) if (set.has(k)) n += 2; for (const k of b.plus) if (set.has(k)) n += 1; if (b.id === 'docco' && set.has('doc-co-kiem')) n += 3; if (n > sc) { sc = n; best = b; } }
  return best && { ...best, score: sc, max: b_max(best), have: [...best.key, ...best.plus].filter((k) => set.has(k)).length, all: best.key.length + best.plus.length, full: best.key.every((k) => set.has(k)) };
}
const b_max = (b) => b.key.length * 2 + b.plus.length;
