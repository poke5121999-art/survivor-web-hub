// Tầng combo: bùa gắn lên từng part, tuyệt kỹ khi ghép đúng cặp kề nhau, và sổ lối chơi để người chơi biết mình đang đi hướng nào.
// Bùa: `fire(c, n)` chạy mỗi khi part mang bùa ra đòn (trúng cung hoặc hết hồi chiêu); n = số cung x hệ số bậc.
import { COMBOS2, BUILDS2 } from './combos2.js';
export const CHARMS = {
  chay: { name: 'Bùa Cháy', el: 'lua', text: 'Mỗi lần ra đòn: Nung thêm {n}.', k: 2.4, fire(c, n) { c.burn(n); } },
  doc: { name: 'Bùa Độc', el: 'doc', text: 'Mỗi lần ra đòn: Độc thêm {n}.', k: 1.1, fire(c, n) { c.poison(n); } },
  loi: { name: 'Bùa Lôi', el: 'set', text: 'Mỗi lần ra đòn: Tích điện {n}.', k: 1.3, fire(c, n) { c.charge(Math.max(1, Math.round(n))); } },
  bang: { name: 'Bùa Băng', el: 'set', text: 'Mỗi lần ra đòn: đóng băng một part của đối thủ {n} giây.', k: 0.35, flat: 1, fire(c, n) { c.freeze(n); } },
  phong: { name: 'Bùa Phong', el: 'gio', text: 'Mỗi lần ra đòn: đẩy đối thủ, part càng to đẩy càng mạnh.', k: 0.45, fire(c, n) { c.push(Math.min(1.6, n)); } },
  toc: { name: 'Bùa Thần Tốc', el: 'gio', text: 'Hồi chiêu nhanh hơn 35%. Part không có hồi chiêu thì tự ra đòn mỗi 4 giây.', k: 0, fast: 0.65, auto: 4 },
  thuc: { name: 'Bùa Thúc Giục', el: 'gio', text: 'Mỗi lần ra đòn: hai part kề bên hồi chiêu nhanh {n} giây.', k: 0.6, flat: 1, fire(c, n) { c.hasteAdj(n); } },
  giap: { name: 'Bùa Hộ Thân', el: 'dat', text: 'Mỗi lần ra đòn: nhận {n} Giáp.', k: 5, fire(c, n) { c.shield(n); } },
  lanh: { name: 'Bùa Lành', el: 'dat', text: 'Mỗi lần ra đòn: vá {n} khoá.', k: 3.6, fire(c, n) { c.repair(n); } },
  reu: { name: 'Bùa Rêu', el: 'dat', text: 'Mỗi lần ra đòn: từ giờ tới hết trận, mỗi giây vá thêm {n} khoá.', k: 0.35, fire(c, n) { c.regen(n); } },
  hut: { name: 'Bùa Hút Hồn', el: 'am', text: 'Mỗi lần ra đòn: hút {n}% sức quay.', k: 0.9, fire(c, n) { c.drain(n); } },
  lay: { name: 'Bùa Sa Lầy', el: 'am', text: 'Mỗi lần ra đòn: đối thủ chậm 30% trong {n} giây.', k: 0.6, flat: 1, fire(c, n) { c.slow(0.3, n); } },
  hacdieu: { name: 'Bùa Hắc Diệu', el: 'am', text: 'Sát thương của part này gấp đôi. Part không gây sát thương thì mỗi lần ra đòn gây {n}.', k: 7, amp: 2, fire(c, n) { if (!c.part.v.dmg) c.dmg(n / 2); } },
  sat: { name: 'Bùa Chí Tử', el: 'thep', text: 'Chí mạng +{n}% cho cả con quay.', k: 7, init(c, n) { c.stat('crit', n); } },
  doi: { name: 'Bùa Song Đả', el: 'thep', text: 'Mỗi lần ra đòn thì ra thêm một đòn nữa, mạnh bằng một nửa.', k: 0, twice: 0.5 },
  rang: { name: 'Bùa Rạng Ngời', el: 'thep', text: 'Part này và hai part kề bên không bao giờ bị đóng băng hay phá hỏng, và mạnh hơn 20%.', k: 0, amp: 1.2, safe: 1 },
  vang: { name: 'Bùa Kim', el: 'thep', text: 'Sát thương của part này mạnh hơn 30%. Bán được giá gấp ba.', k: 0, amp: 1.3 },
};
export const CHARM_IDS = Object.keys(CHARMS);
export const charmPower = (id, size, tier) => Math.round(CHARMS[id].k * size * (CHARMS[id].flat ? [1, 1.25, 1.55, 2] : [1, 1.6, 2.5, 4])[tier] * 10) / 10;
export const charmText = (id, size, tier) => CHARMS[id].text.replace('{n}', String(charmPower(id, size, tier)).replace('.', ','));

// Tuyệt kỹ: hai part nằm kề nhau trên vòng (hoặc `any`: cùng có mặt trên con quay). `on` chạy như một part ẩn; c.combo(tên) hiện chữ giữa trận.
const K = (id, name, a, b, text, on, o) => ({ id, name, need: [a, b], text, on, ...o });
export const COMBOS = [
  K('hoa-diem-son', 'Hoả Diệm Sơn', 'quat-ba-tieu', ['nanh-than', 'lo-ren', 'than-to-ong', 'duoc-te'], 'Quạt Ba Tiêu thổi bùng lửa: mỗi lần quạt làm Nung trên đối thủ tăng gấp rưỡi.', { fired(c, v, h) { if (h.p.id === 'quat-ba-tieu' && c.foe.burn > 1) { c.foe.burn *= 1.5; c.combo(); } } }),
  K('tu-truong', 'Bão Từ Trường', 'nam-cham', ['cuon-tesla', 'mat-bao', 'ac-quy'], 'Cú va ngay sau khi Nam Châm hút tới xả hết Tích điện thành sét.', { fired(c, v, h) { if (h.p.id === 'nam-cham') c.part.mem = 1; }, clash(c) { if (c.part.mem && c.me.charge > 2) { c.part.mem = 0; const n = c.me.charge; c.charge(-n); c.bolt(() => c.dmg(n * 1.6 * c.me.scale)); c.combo(); } } }),
  K('dap-muoi', 'Tung Hứng', 'canh-nang', ['bua-ta', 'ta-xich', 'chay-gia'], 'Hất đối thủ lên thì món nặng kề bên giáng ngay xuống đầu nó.', { foeLift(c) { if (c.time - (c.part.last ?? -9) < 1.5) return; c.part.last = c.time; c.dmg(16 * c.me.scale, { delay: 0.18 }); c.foe.vz = -3; c.combo(); } }),
  K('hoi-lang', 'Hội Làng', 'trong-dong', ['sao-dieu', 'phach-tre', 'ken-xung-tran', 'chuong-gio'], 'Trống dội thì cả hội cùng lên: mọi part Nhạc hồi chiêu xong, +12 Nộ.', { fired(c, v, h) { if (h.p.id === 'trong-dong' && h.wave) { c.energy(12); for (const p of c.me.parts) if (p.cd && c.is(p, 'nhac')) p.cdT = p.cd; c.combo(); } } }),
  K('thanh-dong', 'Thành Đồng Vách Sắt', 'mai-rua', ['gach-bat-trang', 'da-ong', 'trong-dong'], 'Mỗi lần nhận Giáp, nhận thêm 35%.', { init(c) { c.stat('shieldAmp', 0.35); c.combo(); } }),
  K('ma-ca-rong', 'Dạ Yến', 'rang-doi', ['cao-su-den', 'moi-cau-hon', 'nhen-giang'], 'Hút sức quay thì vá luôn khoá: 2 điểm cho mỗi 1%.', { youDrain(c, v, h) { c.repair(h.n * 2 * c.me.scale); if (c.time - (c.part.last ?? -9) > 3) { c.part.last = c.time; c.combo(); } } }),
  K('song-chuy', 'Song Chuỳ', 'guong-vo', ['bua-ta', 'doc-co-kiem', 'banh-da', 'vuot-cuong-phong'], 'Gương Vỡ soi món lớn kề bên: bản sao mạnh gấp đôi.', { init(c) { c.me.mirrorAmp = 2; c.combo(); } }),
  K('giao-thua', 'Đêm Giao Thừa', 'banh-phao', ['phao-hoa', 'da-lua', 'den-troi'], 'Lướt vành sân thì châm ngòi: nổ liền ba viên pháo.', { rail(c) { const p = c.me.parts.find((q) => q.id === 'banh-phao'); if (!p?.ammo) return; const n = Math.min(3, p.ammo); p.ammo -= n; for (let i = 0; i < n; i++) c.dmg(8 * c.me.scale, { delay: 0.15 + i * 0.12 }); c.combo(); } }),
  K('may-xe', 'Xưởng Xẻ Gỗ', 'luoi-cua', ['lo-xo', 'bi-sat', 'banh-da'], 'Lưỡi Cưa ăn sâu: mỗi nhát cưa làm mọi nhát sau trong trận mạnh hơn 1,5%.', { fired(c, v, h) { if (h.p.id === 'luoi-cua') { c.stat('atk', 0.03); if (++c.part.mem % 4 === 1) c.combo(); } } }),
  K('bay-song', 'Trận Địa Cọc', 'coc-bach-dang', ['re-da', 'keo-deo', 'nhen-giang', 'sung-trau'], 'Kẻ mắc cạn: bị phản đòn thì đối thủ chậm 30% trong 1,5 giây.', { youReflect(c) { c.slow(0.3, 1.5); if (c.time - (c.part.last ?? -9) > 3) { c.part.last = c.time; c.combo(); } } }),
  K('cho-vay', 'Cho Vay Nặng Lãi', 'so-no', ['dong-xu-co', 'can-can'], 'Vào trận tính thêm 10 vàng cho Sổ Nợ. Thắng trận: +2 vàng.', { init(c) { c.me.purse += 10; c.me.gold += 2; c.combo(); } }),
  K('lien-hoan', 'Liên Hoàn Cước', 'mong-ho', ['vuot-cuong-phong', 'bao-kim', 'dao-xung'], 'Chuỗi nhát nhỏ không dứt: mỗi lần ra đòn, chí mạng +2% tới hết trận.', { fired(c, v, h) { if (h.p.id === 'mong-ho' && c.part.mem < 25) { c.part.mem++; c.stat('crit', 2); if (c.part.mem % 4 === 1) c.combo(); } } }),
  K('tran-dien', 'Đoản Mạch', 'cau-dao', ['kim-thu-loi', 'cau-chi', 'mat-bao', 'cuon-tesla'], 'Làm Choáng thì giật thêm: gây sát thương bằng số Tích điện đang giữ.', { youStun(c) { if (c.me.charge > 1) { c.dmg(c.me.charge * 0.8 * c.me.scale); c.combo(); } } }),
  K('ao-anh', 'Kính Vạn Hoa', 'guong-vo', ['bong-doi', 'man-suong', 'mat-na-tuong'], 'Né được đòn thì tan thành sương 0,5 giây.', { evaded(c) { c.ghost(0.5); c.combo(); } }),
  K('bep-nha', 'Bữa Cơm Nhà', 'noi-pho', ['banh-mi', 'keo-deo'], 'Ăn no mới có sức: vào trận mọi đòn mạnh hơn 2% cho mỗi điểm Đồ Ăn đã lớn.', { init(c) { let g = 0; for (const p of c.me.parts) g += p.grow || 0; c.stat('atk', g * 0.02); c.combo(); } }),
  K('phuong-hoang', 'Phượng Hoàng Niết Bàn', 'canh-phuong', ['long-vu-ruc', 'duoc-te', 'than-to-ong'], 'Lần đầu khoá dưới 25%: bùng cháy, hồi 20% khoá và Nung 10.', { click(c) { if (c.part.dead || c.me.lock > c.me.lockMax * 0.25 || c.me.lock <= 0) return; c.part.dead = 1; c.repair(c.me.lockMax * 0.2); c.burn(10 * c.me.scale); c.combo(); } }),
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
  { id: 'thieu', name: 'Thiêu Rụi', el: 'lua', win: 'Bung', key: ['than-to-ong', 'nanh-than', 'lo-ren', 'den-troi'], plus: ['quat-ba-tieu', 'bep-hong-ngoai', 'long-vu-ruc'], text: 'Chồng Nung thật nhiều, giữ lâu không tắt, để lửa làm chảy khoá.' },
  { id: 'phao', name: 'Đêm Giao Thừa', el: 'lua', win: 'Bung', key: ['banh-phao', 'phao-hoa', 'da-lua'], plus: ['mui-banh-rang', 'canh-nang'], text: 'Pháo nổ tới đâu nạp lại tới đó, viên cuối luôn gấp ba.' },
  { id: 'tuthieu', name: 'Tự Thiêu', el: 'lua', win: 'Bung', key: ['duoc-te', 'canh-phuong', 'oc-long'], plus: ['may-mai', 'khop-ve-sau', 'cau-chi'], text: 'Càng gần bung càng đánh đau, sống sót nhờ một lần hồi sinh.' },
  { id: 'binhdien', name: 'Bình Điện Khổng Lồ', el: 'set', win: 'Bung', key: ['ac-quy', 'cuon-tesla', 'kim-thu-loi'], plus: ['nam-cham', 'dia-song-sinh', 'khop-dong-ho'], text: 'Giữ thật nhiều Tích điện rồi để Cuộn Tesla xả từng tia khổng lồ.' },
  { id: 'chimang', name: 'Một Nhát Chí Mạng', el: 'set', win: 'Bung', key: ['dao-xung', 'mat-bao', 'ac-quy'], plus: ['mong-ho', 'bao-kim'], text: 'Dồn tỉ lệ chí mạng, mỗi lần chí mạng lại nạp điện và làm Choáng.' },
  { id: 'khoacung', name: 'Khoá Cứng', el: 'set', win: 'Cạn', key: ['cau-dao', 'ray-dien', 'mat-bao'], plus: ['nhen-giang', 'cau-chi', 'khop-dong-ho'], text: 'Choáng nối Choáng, đối thủ đứng yên chịu đòn.' },
  { id: 'vangsan', name: 'Đá Văng Khỏi Sân', el: 'gio', win: 'Văng', key: ['quat-ba-tieu', 'chong-chong', 'chuong-gio'], plus: ['mui-phang', 'khop-ca-kheo', 'na-thun'], text: 'Lực đẩy tăng dần, không cần phá khoá.' },
  { id: 'tunghung', name: 'Tung Hứng', el: 'gio', win: 'Bung', key: ['canh-nang', 'du-luon', 'sao-dieu'], plus: ['bua-ta', 'den-troi', 'phao-hoa'], text: 'Hất lên, rơi xuống, lại hất lên. Đối thủ gần như không chạm đất.' },
  { id: 'ngannhat', name: 'Ngàn Nhát', el: 'gio', win: 'Bung', key: ['bao-kim', 'mong-ho', 'luoi-cua'], plus: ['dinh-tan', 'vuot-cuong-phong'], text: 'Thật nhiều nhát nhỏ, nhát nào cũng được Đinh Tán cộng thêm.' },
  { id: 'thanhtri', name: 'Thành Trì Biết Đi', el: 'dat', win: 'Cạn', key: ['mai-rua', 'chay-gia', 'da-ong'], plus: ['coi-xay', 'dia-gang', 'gach-bat-trang'], text: 'Chồng Giáp rồi biến chính Giáp thành sát thương.' },
  { id: 'gai', name: 'Đừng Chạm Vào Tôi', el: 'dat', win: 'Bung', key: ['coc-bach-dang', 'sung-trau', 'trong-dong'], plus: ['mui-bi', 'khop-tu-siet', 'keo-deo'], text: 'Để đối thủ tự húc vào gai.' },
  { id: 'nangky', name: 'Tảng Đá Lăn', el: 'dat', win: 'Văng', key: ['ta-xich', 'da-ong', 'mai-rua'], plus: ['dia-gang', 'bua-ta'], text: 'Mỗi lần nhận Giáp lại nặng thêm, cuối trận không ai đẩy nổi.' },
  { id: 'hutmau', name: 'Dạ Yến', el: 'am', win: 'Cạn', key: ['rang-doi', 'cao-su-den', 'moi-cau-hon'], plus: ['mui-kim', 'nhan-tinh-cau', 'dong-ho-cat'], text: 'Hút sức quay vừa hồi cho mình vừa gây sát thương.' },
  { id: 'bongma', name: 'Bóng Ma', el: 'am', win: 'Cạn', key: ['bong-doi', 'man-suong', 'guong-vo'], plus: ['mui-bang', 'mat-na-tuong'], text: 'Đánh không trúng, mà mỗi lần hụt lại bị phản đòn.' },
  { id: 'guong', name: 'Gương Soi Gương', el: 'am', win: 'Bung', key: ['guong-vo', 'bua-ta'], plus: ['banh-da', 'dia-lech'], text: 'Nhân đôi đúng một món thật to.' },
  { id: 'dannhac', name: 'Dàn Nhạc Xuất Quân', el: 'thep', win: 'Bung', key: ['ken-xung-tran', 'phach-tre', 'sao-dieu', 'chuong-gio'], plus: ['trong-dong', 'dia-than', 'trong-lenh'], text: 'Món này kêu thì món kia kêu theo, Nộ đầy liên tục.' },
  { id: 'chusotien', name: 'Trùm Cho Vay', el: 'thep', win: 'Bung', key: ['so-no', 'dong-xu-co'], plus: ['can-can', 'ban-xoay-gom'], text: 'Để dành vàng, không tiêu. Vàng chính là sát thương.' },
  { id: 'quanan', name: 'Quán Ăn Đêm', el: 'thep', win: 'Bung', key: ['banh-mi', 'noi-pho', 'keo-deo'], plus: ['can-can'], text: 'Vào sớm, thắng đều, món ăn lớn mãi không trần.' },
  { id: 'docco', name: 'Độc Cô Cầu Bại', el: 'thep', win: 'Bung', key: ['doc-co-kiem'], plus: ['dia-lech', 'mui-cao-su', 'may-mai'], text: 'Bỏ trống cả vòng, chỉ đeo một thanh kiếm.' },
  { id: 'daquay', name: 'Quá Tốc', el: 'thep', win: 'Bung', key: ['banh-da', 'may-mai', 'bi-sat'], plus: ['nhan-tinh-cau', 'canh-phuong'], text: 'Giữ sức quay trên 100% càng lâu càng tốt.' },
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
