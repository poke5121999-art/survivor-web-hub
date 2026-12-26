// Bí kíp thêm. Khuôn: xem docs/PACKS.md. 109 dòng, mỗi dòng 4 bậc.
// `th` là chủ đề, thầy dạy (encounters2.js) lọc theo nó:
//   bố cục: vitri (trái, phải, đối diện), ke (kề nhau), co (to nhỏ), trong (cung trống, kín cung, một mình), kham (đồ khảm), loai (đếm hệ, đếm loại), can (cân bằng)
//   còn lại: cong, thu, quay (sức quay), nhip (hồi chiêu), day (đẩy, hất), no (chiêu cuối), cuoi (thua thiệt mới mạnh), dau (đầu trận), bang (đóng băng), vang
// `on` chạy như một part ẩn không nằm trên vòng: part.mem để đếm, part.last để giãn nhịp, part.dead = 1 là xong việc.
const N = (id, el, th, names, text, v, on, src) => ({ id, name: names[0], names, el, th: th.split(' '), text, v, on, ...(src && { src }) });

// ── nhìn vòng part
const ring = (c) => c.me.parts.filter((p) => p.slot === 'ring');
/** Part ở cung đầu, phải nhất: theo cung bắt đầu, cung số 1 ở bên trái. */
const first = (c) => ring(c).reduce((a, p) => (!a || p.at < a.at ? p : a), null);
const last = (c) => ring(c).reduce((a, p) => (!a || p.at > a.at ? p : a), null);
const right = (c, p) => { if (p.slot !== 'ring') return null; const q = c.me.sectors[(p.at + p.size) % 6]; return q !== p ? q : null; };
const left = (c, p) => { if (p.slot !== 'ring') return null; const q = c.me.sectors[(p.at + 5) % 6]; return q !== p ? q : null; };
/** Các part ở phía đối diện của p trên vòng. */
const across = (c, p) => { const l = []; if (p.slot === 'ring') for (let i = 0; i < p.size; i++) { const q = c.me.sectors[(p.at + i + 3) % 6]; if (q && q !== p && !l.includes(q)) l.push(q); } return l; };
/** Số cặp kề nhau thoả f. */
const pairs = (c, f) => { const l = ring(c); let n = 0; for (const p of l) { const q = right(c, p); if (q && f(p, q)) n++; } return l.length === 2 ? Math.min(1, n) : n; };
/** Các cặp nằm đối diện nhau thoả f. */
const opposed = (c, f) => { const l = ring(c), out = []; for (const p of l) for (const q of across(c, p)) if (l.indexOf(p) < l.indexOf(q) && f(p, q)) out.push([p, q]); return out; };
const OPEN = [1, 1, 1, 3, 5, 7];
const used = (c) => ring(c).reduce((n, p) => n + p.size, 0);
const empty = (c) => Math.max(0, OPEN.filter((l) => c.me.level >= l).length - used(c));
const isIn = (p) => p.slot === 'inlay';
const inlays = (c) => c.me.parts.filter(isIn);
const gear = (c) => c.me.parts.filter((p) => ['ring', 'inlay', 'disk', 'joint', 'tip', 'launcher'].includes(p.slot));
const ofEl = (c, el) => gear(c).filter((p) => p.def.el === el).length;
const els = (c) => new Set(gear(c).map((p) => p.def.el)).size;
const tag = (c, t) => gear(c).filter((p) => p.tags.includes(t)).length;
// ── tác động
const amp = (p, x) => { if (p) p.amp *= 1 + x / 100; };
const fast = (p, x) => { if (p?.cd) p.cd *= 1 - x / 100; };
const hurry = (p, s) => { if (p?.cd) p.cdT += s; };
const every = (c, n) => ++c.part.mem % n === 0;
const cool = (c, s) => { if (c.time - (c.part.last ?? -99) < s) return false; c.part.last = c.time; return true; };
/** Bật tắt một chỉ số theo điều kiện, không cộng dồn. */
const tog = (c, yes, k, x) => { if (!!c.part.lit !== yes) { c.part.lit = yes; c.stat(k, yes ? x : -x); } };
const balanced = (c) => c.me.selfBalance || c.me.imb.k < 0.15;

const LUA = [
  N('than-hong', 'lua', 'vitri cong', ['Đầu Than', 'Đầu Than Đỏ', 'Đầu Than Trắng', 'Đầu Tàu Lửa'], 'Món ở cung đầu ra đòn: gây thêm {b} Cháy.', { b: [3, 4.5, 7, 11] },
    { fired(c, v, h) { if (h.p === first(c)) c.burn(v.b); } }),
  N('lua-lan', 'lua', 'ke cong', ['Cháy Lan', 'Cháy Sang Nhà Bên', 'Cháy Cả Dãy', 'Cháy Rụi Cả Phố'], 'Mỗi cặp món Lửa nằm kề nhau: Cháy đau hơn {p}%.', { p: [32, 45, 62, 92] },
    { init(c, v) { c.stat('burnAmp', v.p / 100 * pairs(c, (a, b) => a.def.el === 'lua' && b.def.el === 'lua')); } }),
  N('mot-lo', 'lua', 'loai thu', ['Lò Ba Hòn', 'Lò Bát Tràng', 'Lò Luyện Thép', 'Lò Mặt Trời'], 'Có từ 3 món Lửa: mỗi lần gây Cháy, nhận {s} Giáp.', { s: [2.5, 3.8, 5.7, 9] },
    { youBurn(c, v) { if (ofEl(c, 'lua') >= 3 && cool(c, 0.3)) c.shield(v.s); } }),
  N('qua-toc', 'lua', 'quay cong', ['Đua Nóng', 'Đua Cháy Lốp', 'Đua Xé Gió', 'Đua Tan Đường Nhựa'], 'Sức quay còn trên 80%: đòn mạnh hơn {p}%.', { p: [28, 38, 52, 75] },
    { launch(c, v) { tog(c, true, 'atk', v.p / 100); }, tick(c, v) { tog(c, c.me.spin > 80, 'atk', v.p / 100); } }),
  N('do-dau', 'lua', 'cong', ['Đổ Dầu', 'Đổ Dầu Vào Lửa', 'Đổ Cả Can', 'Đổ Cả Bồn'], 'Va vào địch đang có từ 8 Cháy: gây thêm {d} sát thương.', { d: [4, 6, 9, 14] },
    { clash(c, v) { if (c.foe.burn >= 8) c.dmg(v.d); } }),
  N('nen-dang', 'lua', 'trong cong', ['Nến Trong Phòng Trống', 'Đèn Dầu Phòng Trống', 'Đuốc Giữa Đại Sảnh', 'Lửa Thiêng Điện Vắng'], 'Mỗi cung đang mở mà bỏ trống: mỗi giây gây {b} Cháy.', { b: [0.7, 1, 1.5, 2.4] },
    { tick(c, v) { const n = empty(c); if (n) c.burn(v.b * n); } }),
  N('lo-gach', 'lua', 'co cong', ['Gạch Nung', 'Gạch Đỏ Rực', 'Tường Lửa', 'Trường Thành Lửa'], 'Món 3 cung ra đòn: gây thêm {b} Cháy.', { b: [6, 9, 13, 21] },
    { fired(c, v, h) { if (h.p.slot === 'ring' && h.p.size === 3) c.burn(v.b); } }),
  N('phao-tep', 'lua', 'co dau', ['Pháo Tép', 'Pháo Dây', 'Pháo Cối', 'Pháo Lệnh Khai Hội'], 'Vào trận, mỗi món 1 cung trên vòng bắn một viên pháo: gây {d} sát thương.', { d: [9, 13.5, 20, 31] },
    { launch(c, v) { ring(c).filter((p) => p.size === 1).forEach((_, i) => c.shot('mini', () => c.dmg(v.d), 0.7 + i * 0.25)); } }),
  N('tay-nuong', 'lua', 'kham cong', ['Nướng Kèm', 'Nướng Than Hoa', 'Nướng Lửa Lớn', 'Đại Tiệc Nướng'], 'Món khảm ra đòn: gây {b} Cháy.', { b: [3, 4.5, 7, 11] },
    { fired(c, v, h) { if (isIn(h.p)) c.burn(v.b); } }),
  N('day-ngoi', 'lua', 'loai cong', ['Dây Ngòi', 'Dây Ngòi Dài', 'Dây Ngòi Chập', 'Dây Ngòi Bất Tận'], 'Món Nổ ra đòn: gây {b} Cháy, và {p}% cơ hội được nạp lại một viên.', { b: [2, 2.8, 3.8, 5], p: [25, 33, 42, 60] },
    { fired(c, v, h) { if (!c.is(h.p, 'no')) return; c.burn(v.b); if (h.p.ammo != null && c.chance(v.p)) h.p.ammo++; } }),
  N('boc-dau', 'lua', 'dau cong', ['Bốc Đầu', 'Bốc Đầu Nẹt Pô', 'Bốc Đầu Một Bánh', 'Bốc Đầu Qua Đèo'], '5 giây đầu, mỗi cú va: gây {b} Cháy, đổi lại tự mất 0,5% sức quay.', { b: [5, 7.5, 11, 17] },
    { clash(c, v) { if (c.time <= 5) { c.burn(v.b); c.spin(-0.5); } } }, 'drop'),
  N('tuc-nuoc', 'lua', 'cuoi', ['Tức Nước', 'Tức Nước Vỡ Bờ', 'Giận Sôi Gan', 'Giận Long Trời'], 'Khoá của bạn bị phá: gây {b} Cháy. Tối đa mỗi giây một lần.', { b: [2.5, 3.6, 5.4, 8] },
    { click(c, v) { if (cool(c, 1)) c.burn(v.b); } }),
  N('doi-lua', 'lua', 'vitri cong', ['Hai Đầu Bếp Lửa', 'Hai Miệng Lò', 'Hai Mặt Trời', 'Nhật Nguyệt Cùng Cháy'], 'Có hai món Lửa nằm đối diện nhau: đòn mạnh hơn {p}%.', { p: [24, 33, 45, 66] },
    { init(c, v) { if (opposed(c, (a, b) => a.def.el === 'lua' && b.def.el === 'lua').length) c.stat('atk', v.p / 100); } }),
  N('lua-rom', 'lua', 'cong', ['Lửa Rơm', 'Lửa Rơm Bùng', 'Lửa Kho Thóc', 'Lửa Nuốt Cánh Đồng'], 'Cháy trên địch chạm 15: bùng một lần hết sạch, gây {x} sát thương cho mỗi lớp Cháy.', { x: [2.8, 3.6, 4.6, 6.4] },
    { youBurn(c, v) { const n = c.foe.burn; if (n < 15) return; c.foe.burn = 0; c.dmg(n * v.x); } }, 'drop'),
  N('tro-tan', 'lua', 'cuoi thu', ['Tro Còn Ấm', 'Tro Còn Đỏ', 'Tro Bùng Lại', 'Từ Tro Tàn Đứng Dậy'], 'Lần đầu sắp bung: bật dậy với {p}% khoá và gây {b} Cháy.', { p: [22, 30, 40, 55], b: [10, 15, 23, 36] },
    { burst(c, v) { if (c.part.dead) return false; c.part.dead = 1; c.me.lock = Math.round(c.me.lockMax * v.p / 100); c.burn(v.b); return true; } }, 'legend'),
];

const SET = [
  N('day-dan', 'set', 'ke nhip', ['Dây Dẫn', 'Dây Đồng', 'Dây Cao Thế', 'Dây Siêu Dẫn'], 'Món Sét ra đòn: các món kề nó hồi chiêu nhanh {s} giây.', { s: [0.5, 0.7, 0.95, 1.4] },
    { fired(c, v, h) { if (h.p.def.el === 'set') { hurry(left(c, h.p), v.s); hurry(right(c, h.p), v.s); } } }),
  N('cot-dien', 'set', 'vitri', ['Cột Điện Đầu Ngõ', 'Cột Điện Đầu Phố', 'Trạm Biến Áp', 'Nhà Máy Điện'], 'Món ở cung đầu ra đòn: nạp {n} điện và gây {d} sát thương.', { n: [1, 2, 3, 4], d: [3, 4.5, 7, 11] },
    { fired(c, v, h) { if (h.p === first(c)) { c.charge(v.n); c.dmg(v.d); } } }),
  N('sam-to', 'set', 'co', ['Sấm Rền', 'Sấm Vỡ Kính', 'Sấm Lở Núi', 'Sấm Câm Cả Trời'], 'Món 3 cung ra đòn: địch Choáng {s} giây.', { s: [0.35, 0.45, 0.6, 0.9] },
    { fired(c, v, h) { if (h.p.slot === 'ring' && h.p.size === 3) c.stun(v.s); } }),
  N('dien-ap', 'set', 'cong', ['Điện Áp Cao', 'Điện Áp Trung Thế', 'Điện Áp Cao Thế', 'Điện Áp Sấm Sét'], 'Chứa thêm {n} điện. Đang giữ từ 8 điện: đòn mạnh hơn {p}%.', { n: [8, 12, 16, 24], p: [26, 36, 50, 72] },
    { init(c, v) { c.me.chargeMax += v.n; }, tick(c, v) { tog(c, c.me.charge >= 8, 'atk', v.p / 100); } }),
  N('chop-mat', 'set', 'trong cong', ['Chớp Mắt', 'Chớp Giật', 'Chớp Rạch Trời', 'Chớp Không Kịp Thấy'], 'Mỗi cung đang mở mà bỏ trống: chí mạng +{p}%.', { p: [10, 13, 17, 24] },
    { init(c, v) { c.stat('crit', v.p * empty(c)); } }),
  N('song-song', 'set', 'vitri', ['Mắc Song Song', 'Hai Cực Bằng Nhau', 'Hai Cực Hút Nhau', 'Lưỡng Cực Hoàn Hảo'], 'Có hai món cùng cỡ nằm đối diện nhau: chí mạng +{p}%, vào trận có {n} điện.', { p: [16, 21, 28, 40], n: [3, 4, 6, 9] },
    { init(c, v) { if (opposed(c, (a, b) => a.size === b.size).length) { c.stat('crit', v.p); c.part.lit = 1; } }, launch(c, v) { if (c.part.lit) c.charge(v.n); } }),
  N('bugi', 'set', 'nhip', ['Bugi', 'Bugi Bạch Kim', 'Bugi Đôi', 'Bugi Tên Lửa'], 'Mỗi lần chí mạng: món hồi chiêu lâu nhất của bạn nhanh thêm {s} giây.', { s: [0.8, 1.1, 1.5, 2.2] },
    { youCrit(c, v) { let b = null; for (const p of c.me.parts) if (p.cd && (!b || p.cd > b.cd)) b = p; hurry(b, v.s); } }),
  N('thua-co', 'set', 'cong', ['Thừa Cơ', 'Thừa Cơ Đánh Úp', 'Thừa Thắng Xông Lên', 'Thừa Sức Áp Đảo'], 'Làm địch Choáng: đòn mạnh hơn {p}% trong 2,5 giây.', { p: [32, 44, 60, 88] },
    { youStun(c, v) { c.part.mem = c.time + 2.5; tog(c, true, 'atk', v.p / 100); }, tick(c, v) { if (c.part.lit && c.time >= c.part.mem) tog(c, false, 'atk', v.p / 100); } }),
  N('pin-du-phong', 'set', 'loai dau', ['Pin Con Thỏ', 'Pin Dự Phòng', 'Pin Xe Điện', 'Pin Nhà Máy'], 'Vào trận, mỗi món Máy đang lắp cho sẵn {n} điện và {s} Giáp.', { n: [2, 3, 4, 6], s: [5, 7.5, 11, 17] },
    { launch(c, v) { const n = tag(c, 'may'); if (n) { c.charge(v.n * n); c.shield(v.s * n); } } }),
  N('da-kham-lanh', 'set', 'kham bang', ['Đá Khảm Lạnh', 'Đá Khảm Sương', 'Đá Khảm Tuyết', 'Đá Khảm Ngàn Năm'], 'Món khảm ra đòn: đóng băng một món của địch {s} giây.', { s: [0.8, 1, 1.3, 1.8] },
    { fired(c, v, h) { if (isIn(h.p)) c.freeze(v.s); } }),
  N('cu-thu-nam', 'set', 'cong', ['Cú Thứ Năm', 'Cú Thứ Năm Tê Tay', 'Cú Thứ Năm Nổ Đom Đóm', 'Cú Thứ Năm Nhớ Đời'], 'Cứ 5 cú va thì cú thứ năm chắc chắn chí mạng: gây thêm {d} sát thương, nhân đôi.', { d: [9, 13.5, 20, 31] },
    { clash(c, v) { if (every(c, 5)) c.dmg(v.d, { crit: true }); } }, 'drop'),
  N('ho-dien', 'set', 'trong thu', ['Hở Điện', 'Hở Dây Âm', 'Hở Cầu Dao', 'Hàng Rào Điện'], 'Bị đánh vào cung trống: nạp {n} điện và gây {d} sát thương.', { n: [2, 3, 4, 6], d: [7, 10.5, 16, 25] },
    { struckAny(c, v) { if (!c.me.sectors[c.me.sec]) { c.charge(v.n); c.dmg(v.d); } } }),
  N('mach-hon-hop', 'set', 'loai cong', ['Mạch Hỗn Hợp', 'Mạch Bảy Màu', 'Mạch Tích Hợp', 'Mạch Chủ Toàn Năng'], 'Mỗi hệ khác nhau trên con quay: chí mạng +{p}%.', { p: [4, 5.5, 7.5, 11] },
    { init(c, v) { c.stat('crit', v.p * els(c)); } }),
  N('qua-tai', 'set', 'cong', ['Quá Tải', 'Quá Tải Nhảy Cầu Dao', 'Quá Tải Cháy Trạm', 'Quá Tải Tối Cả Tỉnh'], 'Nạp điện chạm 8: xả sạch, gây {x} sát thương cho mỗi điện.', { x: [1.8, 2.7, 4, 6.2] },
    { youCharge(c, v) { const n = c.me.charge; if (n < 8) return; c.charge(-n); c.bolt(() => c.dmg(n * v.x)); } }, 'drop'),
  N('thien-loi', 'set', 'cong', ['Thiên Lôi Gõ Cửa', 'Thiên Lôi Nổi Giận', 'Thiên Lôi Giáng Thế', 'Thiên Lôi Xử Án'], 'Cứ 4 giây sét giáng một lần: gây sát thương bằng {p}% khoá địch đang còn.', { p: [6, 8, 10.5, 15] },
    { tick(c, v) { if (every(c, 4)) { const n = c.foe.lock * v.p / 100; c.bolt(() => c.dmg(n)); } } }, 'legend'),
];

const GIO = [
  N('canh-cua', 'gio', 'vitri day', ['Cửa Sập Gió', 'Cửa Sập Bão', 'Cửa Trời Mở', 'Cửa Ngục Gió'], 'Món ở cung cuối ra đòn: đẩy thêm một lực {k}.', { k: [0.4, 0.55, 0.75, 1.1] },
    { fired(c, v, h) { if (h.p === last(c)) c.push(v.k); } }),
  N('nhe-tenh', 'gio', 'co nhip', ['Nhẹ Tênh', 'Nhẹ Như Lông Hồng', 'Nhẹ Như Khói', 'Nhẹ Hơn Cả Gió'], 'Cả vòng toàn món 1 cung (từ 3 món): hồi chiêu nhanh hơn {p}%, đòn mạnh hơn {q}%.', { p: [20, 26, 33, 43], q: [14, 19, 26, 38] },
    { init(c, v) { const l = ring(c); if (l.length >= 3 && l.every((p) => p.size === 1)) { for (const p of c.me.parts) fast(p, v.p); c.stat('atk', v.q / 100); } } }),
  N('cua-so-mo', 'gio', 'trong thu', ['Để Hở Cửa Sổ', 'Nhà Lộng Gió', 'Nhà Không Tường', 'Nhà Trên Mây'], 'Mỗi cung đang mở mà bỏ trống: né {p}% đòn, tối đa 60%.', { p: [7, 9, 12, 16] },
    { init(c, v) { c.stat('evade', Math.min(0.6, v.p / 100 * empty(c))); } }),
  N('gio-lua', 'gio', 'trong day', ['Gió Lùa', 'Gió Lùa Khe Núi', 'Gió Hú Hẻm Đá', 'Gió Xé Vách Trời'], 'Mỗi cung trống nằm lọt giữa hai món: lực đẩy +{p}%.', { p: [30, 42, 58, 85] },
    { init(c, v) { const s = c.me.sectors; let n = 0; for (let i = 0; i < 6; i++) if (!s[i] && s[(i + 5) % 6] && s[(i + 1) % 6]) n++; c.stat('knock', v.p / 100 * n); } }),
  N('dap-tuong', 'gio', 'day cong', ['Đập Tường', 'Đập Nứt Tường', 'Đập Sập Tường', 'Đập Bay Cả Nhà'], 'Hất địch đập vào vành sân: gây {d} sát thương.', { d: [8, 12, 18, 28] },
    { foeWall(c, v) { if (cool(c, 0.4)) c.dmg(v.d); } }),
  N('bat-tung', 'gio', 'day cong', ['Bật Tung', 'Bật Tung Mái Tôn', 'Bật Gốc Cây', 'Bật Khỏi Mặt Đất'], 'Địch rơi xuống sàn: gây {d} sát thương và nhận {e} Nộ.', { d: [10, 15, 23, 36], e: [4, 5, 7, 10] },
    { foeLand(c, v) { if (cool(c, 0.4)) { c.dmg(v.d); c.energy(v.e); } } }),
  N('ngan-nhat', 'gio', 'co cong', ['Nhát Kèm', 'Nhát Chồng Nhát', 'Nhát Nối Nhát', 'Nhát Không Đếm Nổi'], 'Món 1 cung ra đòn: {p}% cơ hội ra thêm một đòn nữa.', { p: [22, 30, 40, 58] },
    { fired(c, v, h) { if (h.p.slot === 'ring' && h.p.size === 1 && c.chance(v.p)) c.trigger(h.p, 1); } }),
  N('noi-nhip', 'gio', 'ke nhip', ['Chuyền Tay', 'Chuyền Tay Nhanh', 'Chuyền Không Rơi', 'Chuyền Như Chớp'], 'Món nào ra đòn thì món bên phải nó hồi chiêu nhanh {s} giây.', { s: [0.45, 0.6, 0.8, 1.2] },
    { fired(c, v, h) { hurry(right(c, h.p), v.s); } }),
  N('dap-bang', 'gio', 'bang cong', ['Đập Đá Lạnh', 'Đập Đá Cây', 'Đập Núi Băng', 'Đập Vỡ Kỷ Băng Hà'], 'Đóng băng được món địch: gây {d} sát thương. Tự bạn cứ 6 giây cũng đóng băng một món 1 giây.', { d: [9, 13.5, 20, 31] },
    { youFreeze(c, v) { c.dmg(v.d); }, tick(c) { if (every(c, 6)) c.freeze(1); } }),
  N('dung-thang', 'gio', 'can day', ['Đứng Thẳng', 'Đứng Thẳng Lưng', 'Đứng Một Chân', 'Đứng Trên Đầu Gió'], 'Cân bằng trên 85%: đẩy địch mạnh hơn {p}%, hao sức quay chậm hơn {q}%.', { p: [26, 36, 50, 74], q: [12, 16, 21, 30] },
    { init(c, v) { if (balanced(c)) { c.stat('knock', v.p / 100); c.stat('decay', -v.q / 100); } } }),
  N('gio-bac', 'gio', 'bang', ['Gió Bấc', 'Gió Mùa Đông Bắc', 'Rét Đậm', 'Rét Cắt Da Cắt Thịt'], 'Cứ 4 giây: đóng băng một món của địch {s} giây và gây {d} sát thương.', { s: [1.4, 1.8, 2.3, 3.2], d: [8, 12, 18, 28] },
    { tick(c, v) { if (every(c, 4)) { c.freeze(v.s); c.dmg(v.d); } } }),
  N('len-dong', 'gio', 'loai no', ['Phường Kèn', 'Phường Bát Âm', 'Dàn Đại Nhạc', 'Đại Hội Trống Kèn'], 'Món Nhạc ra đòn: nhận {e} Nộ và gây {d} sát thương.', { e: [3, 4, 5.5, 8], d: [3, 4.5, 7, 11] },
    { fired(c, v, h) { if (c.is(h.p, 'nhac')) { c.energy(v.e); c.dmg(v.d); } } }),
  N('don-chan-tuong', 'gio', 'day', ['Dồn Chân Tường', 'Dồn Vào Góc', 'Dồn Hết Đường Lui', 'Dồn Ra Khỏi Sân'], 'Địch ở gần vành sân: mỗi cú va đẩy thêm một lực {k}.', { k: [0.4, 0.55, 0.75, 1.1] },
    { clash(c, v) { if (Math.hypot(c.foe.x, c.foe.y) > 0.55) c.push(v.k); } }, 'drop'),
  N('cuong-phong', 'gio', 'co day', ['Đủ Cỡ Bão', 'Đủ Cỡ Cuồng Phong', 'Đủ Cỡ Siêu Bão', 'Đủ Cỡ Tận Thế'], 'Mỗi cỡ món khác nhau trên vòng (1, 2, 3 cung): lực đẩy +{p}%, đòn mạnh hơn {q}%.', { p: [16, 22, 30, 44], q: [13, 18, 25, 36] },
    { init(c, v) { const n = new Set(ring(c).map((p) => p.size)).size; c.stat('knock', v.p / 100 * n); c.stat('atk', v.q / 100 * n); } }, 'legend'),
];

const DAT = [
  N('dau-tau', 'dat', 'co thu', ['Kê Tủ Chặn Cửa', 'Kê Sập Gụ Chặn Cửa', 'Kê Đá Tảng Chặn Cửa', 'Kê Cả Quả Núi'], 'Bị đánh trúng món to nhất: nhận {s} Giáp.', { s: [7, 10.5, 16, 25] },
    { struckAny(c, v) { const p = c.me.sectors[c.me.sec]; if (p && p === c.biggest()) c.shield(v.s); } }),
  N('tuong-thanh', 'dat', 'ke thu dau', ['Hai Viên Gạch', 'Tường Rào', 'Tường Thành', 'Vạn Lý Tường'], 'Vào trận, mỗi cặp món Đất nằm kề nhau cho {s} Giáp.', { s: [26, 39, 60, 95] },
    { launch(c, v) { const n = pairs(c, (a, b) => a.def.el === 'dat' && b.def.el === 'dat'); if (n) c.shield(v.s * n); } }),
  N('nang-bung', 'dat', 'co thu', ['Nặng Bụng', 'Nặng Mông', 'Nặng Như Chì', 'Nặng Không Nhấc Nổi'], 'Mỗi món từ 2 cung trở lên: khoá tối đa +{l}%, giảm {p}% lực đẩy phải chịu.', { l: [7, 10, 14, 20], p: [7, 10, 14, 20] },
    { init(c, v) { const n = ring(c).filter((p) => p.size >= 2).length; c.stat('grip', v.p / 100 * n); if (n) c.maxLock(Math.round(c.me.lockMax * v.l / 100 * n)); } }),
  N('gai-mit', 'dat', 'thu cong', ['Vỏ Mít', 'Vỏ Sầu Riêng', 'Vỏ Nhím', 'Áo Giáp Ngàn Gai'], 'Bị đánh: gây lại {d}.', { d: [2.5, 3.8, 5.7, 9] },
    { struckAny(c, v) { c.dmg(v.d); } }, 'drop'),
  N('de-khong', 'dat', 'trong thu', ['Đất Trống Đồi Trọc', 'Đất Lấp Hố', 'Đất Nện', 'Đất Mẹ Đỡ Đầu'], 'Bị đánh vào cung trống: nhận {s} Giáp.', { s: [10, 15, 23, 36] },
    { struckAny(c, v) { if (!c.me.sectors[c.me.sec]) c.shield(v.s); } }),
  N('kieng-ba-chan', 'dat', 'can thu', ['Kiềng Ba Chân', 'Kiềng Đồng', 'Kiềng Đá', 'Kiềng Chống Trời'], 'Vòng có đúng 3 món: khoá tối đa +{p}%, hao sức quay chậm hơn {q}%.', { p: [14, 20, 28, 41], q: [10, 14, 19, 27] },
    { init(c, v) { if (ring(c).length === 3) { c.maxLock(Math.round(c.me.lockMax * v.p / 100)); c.stat('decay', -v.q / 100); } } }),
  N('giap-no', 'dat', 'thu cong', ['Lấy Khiên Phang', 'Lấy Khiên Bổ', 'Lấy Khiên Nghiến', 'Lấy Thành Đè Người'], 'Cứ 4 giây: gây sát thương bằng {p}% Giáp đang có, Giáp vẫn còn nguyên.', { p: [30, 42, 58, 85] },
    { tick(c, v) { if (every(c, 4) && c.me.shield > 1) c.dmg(c.me.shield * v.p / 100); } }),
  N('loi-da', 'dat', 'kham thu', ['Lõi Đá', 'Lõi Đá Hoa Cương', 'Lõi Ngọc', 'Lõi Kim Cương'], 'Mỗi món đang khảm: khoá tối đa +{l}%.', { l: [9, 13, 18, 26] },
    { init(c, v) { const n = inlays(c).length; if (n) c.maxLock(Math.round(c.me.lockMax * v.l / 100 * n)); } }),
  N('kien-nhan', 'dat', 'thu', ['Mưa Dầm Thấm Đất', 'Mưa Lâu Đất Mềm', 'Phù Sa Bồi Bãi', 'Biển Hoá Nương Dâu'], 'Cứ 3 giây: từ đó tới hết trận, mỗi giây hồi thêm {r} khoá.', { r: [1.5, 2.3, 3.5, 5.5] },
    { tick(c, v) { if (every(c, 3)) c.regen(v.r); } }),
  N('cu-da', 'dat', 'thu', ['Húc Đầu', 'Húc Đầu Bò', 'Húc Đầu Trâu', 'Húc Đầu Voi'], 'Tung được cú nặng: nhận {s} Giáp và {e} Nộ.', { s: [8, 12, 18, 28], e: [3, 4, 5, 7] },
    { heavy(c, v) { c.shield(v.s); c.energy(v.e); } }, 'drop'),
  N('bap-benh', 'dat', 'vitri cong', ['Bập Bênh', 'Bập Bênh Gỗ Lim', 'Bập Bênh Khổng Lồ', 'Đòn Bẩy Trái Đất'], 'Bị đánh ở một bên thì món đối diện bật lại, mạnh {p}% đòn của nó. Tối đa 1,5 giây một lần.', { p: [55, 75, 100, 145] },
    { struckAny(c, v) { const q = c.me.sectors[(c.me.sec + 3) % 6]; if (q && c.time - (c.part.last ?? -9) > 1.5) { c.part.last = c.time; c.trigger(q, v.p / 100); } } }),
  N('nen-mong', 'dat', 'vitri thu', ['Móng Nhà', 'Móng Cọc', 'Móng Cầu', 'Móng Thành Cổ'], 'Món ở cung đầu là hệ Đất: mỗi giây hồi {r} khoá suốt trận.', { r: [3, 4.5, 7, 11] },
    { launch(c, v) { if (first(c)?.def.el === 'dat') c.regen(v.r); } }),
  N('rut-dau', 'dat', 'cuoi thu', ['Rụt Đầu', 'Rụt Cổ Vào Mai', 'Rụt Kín Mai', 'Rùa Ngàn Năm'], 'Lần đầu khoá dưới 40%: nhận Giáp bằng {p}% khoá tối đa.', { p: [25, 34, 46, 66] },
    { click(c, v) { if (c.me.lock > 0 && c.me.lock < c.me.lockMax * 0.4) { c.part.dead = 1; c.shield(c.me.lockMax * v.p / 100); } } }, 'drop'),
  N('thai-son', 'dat', 'co cong', ['Lấy Thịt Đè Người', 'Lấy Bàn Đè Người', 'Lấy Nhà Đè Người', 'Lấy Núi Đè Người'], 'Mỗi cung mà món to nhất của bạn chiếm: đòn mạnh hơn {p}%.', { p: [9, 12.5, 17, 25] },
    { init(c, v) { const b = c.biggest(); if (b) c.stat('atk', v.p / 100 * b.size); } }),
  N('dong-huong', 'dat', 'loai thu', ['Đồng Hương', 'Hội Đồng Hương', 'Cả Làng Ra Trận', 'Vạn Người Một Lòng'], 'Có từ 4 món cùng một hệ: khoá tối đa +{p}%, đòn mạnh hơn {q}%.', { p: [13, 18, 25, 36], q: [13, 18, 25, 36] },
    { init(c, v) { const n = {}; for (const p of gear(c)) n[p.def.el] = (n[p.def.el] || 0) + 1; if (Math.max(...Object.values(n), 0) >= 4) { c.maxLock(Math.round(c.me.lockMax * v.p / 100)); c.stat('atk', v.q / 100); } } }),
];

const AM = [
  N('bong-doi-dien', 'am', 'vitri cong', ['Bóng Bên Kia', 'Bóng Đi Theo', 'Bóng Cướp Lời', 'Bóng Đánh Trước Người'], 'Món ra đòn thì {p}% cơ hội món đối diện đánh theo, mạnh một nửa.', { p: [28, 38, 52, 75] },
    { fired(c, v, h) { const l = across(c, h.p); if (l.length && c.chance(v.p)) c.trigger(l[0], 0.5); } }),
  N('dem-den', 'am', 'trong quay', ['Khoảng Tối', 'Khoảng Tối Dưới Gầm', 'Khoảng Tối Không Đáy', 'Hố Đen Bỏ Túi'], 'Mỗi cung đang mở mà bỏ trống: mỗi cú va hút {p}% sức quay.', { p: [0.4, 0.55, 0.75, 1.1] },
    { clash(c, v) { const n = empty(c); if (n) c.drain(v.p * n); } }),
  N('thi-tham', 'am', 'ke quay', ['Rỉ Tai Nhau', 'Thì Thầm', 'Thì Thầm Trong Đêm', 'Lời Nguyền Truyền Miệng'], 'Mỗi cặp món Ám nằm kề nhau: hút sức quay mạnh hơn {p}%, mỗi cú va gây thêm {d} sát thương.', { p: [22, 30, 42, 60], d: [1.5, 2.3, 3.5, 5.5] },
    { init(c, v) { c.part.lit = pairs(c, (a, b) => a.def.el === 'am' && b.def.el === 'am'); c.stat('drainAmp', v.p / 100 * c.part.lit); }, clash(c, v) { if (c.part.lit) c.dmg(v.d * c.part.lit); } }),
  N('dan-em', 'am', 'ke co cong', ['Đại Ca Và Đàn Em', 'Đại Ca Phất Tay', 'Ông Trùm Gật Đầu', 'Bố Già Lên Tiếng'], 'Món to nhất ra đòn: hai món kề nó đánh hùa theo, mạnh {p}%.', { p: [22, 30, 42, 62] },
    { fired(c, v, h) { const b = c.biggest(); if (h.p !== b) return; const l = left(c, b), r = right(c, b); if (l) c.trigger(l, v.p / 100); if (r && r !== l) c.trigger(r, v.p / 100); } }),
  N('duoi-suc', 'am', 'quay cong', ['Đánh Kẻ Đuối', 'Đánh Kẻ Hụt Hơi', 'Đánh Kẻ Ngã Ngựa', 'Không Cho Ai Thở'], 'Địch còn dưới 60% sức quay: đòn mạnh hơn {p}%.', { p: [28, 38, 52, 76] },
    { tick(c, v) { tog(c, c.foe.spin < 60, 'atk', v.p / 100); } }),
  N('khat-khoa', 'am', 'quay thu', ['Khát', 'Khát Khô Cổ', 'Khát Máu Sắt', 'Uống Cạn Sông'], 'Hút sức quay: hồi {r} khoá cho mỗi 1% hút được.', { r: [2, 3, 4.5, 7] },
    { youDrain(c, v, h) { c.repair(h.n * v.r); } }),
  N('hut-la-tra', 'am', 'thu cong', ['Hụt Là Trả', 'Hụt Là Dính', 'Hụt Là Đau', 'Hụt Là Hết'], 'Né thêm {p}% đòn. Né được thì gây {d} sát thương.', { p: [8, 11, 14, 19], d: [8, 12, 18, 28] },
    { init(c, v) { c.stat('evade', v.p / 100); }, evaded(c, v) { c.dmg(v.d); } }),
  N('ma-don-coi', 'am', 'trong thu', ['Ma Cô Đơn', 'Ma Nhà Hoang', 'Ma Không Bóng', 'Chúa Tể Nhà Hoang'], 'Trên vòng chỉ có đúng 1 món: né {p}% đòn, hút khoá bằng {s}% sát thương gây ra.', { p: [20, 26, 33, 43], s: [10, 14, 19, 28] },
    { init(c, v) { if (ring(c).length === 1) { c.stat('evade', v.p / 100); c.stat('steal', v.s / 100); } } }),
  N('nghich-dao', 'am', 'cuoi quay', ['Nước Chảy Chỗ Trũng', 'Nước Rút Chỗ Cao', 'Nước Đổi Dòng', 'Lật Ngược Sông'], 'Mỗi giây, nếu sức quay của bạn thấp hơn địch: hút {p}% sức quay của nó.', { p: [1, 1.4, 1.9, 2.8] },
    { tick(c, v) { if (c.me.spin < c.foe.spin) c.drain(v.p); } }),
  N('da-khat', 'am', 'kham quay', ['Đá Khảm Khát', 'Mắt Mèo Khảm', 'Hắc Ngọc Khảm', 'Ngọc Nuốt Hồn'], 'Món khảm ra đòn: hút {p}% sức quay.', { p: [1, 1.3, 1.7, 2.1] },
    { fired(c, v, h) { if (isIn(h.p)) c.drain(v.p); } }),
  N('bay-thu', 'am', 'loai cong', ['Bầy Thú Đói', 'Bầy Thú Săn Đêm', 'Bầy Thú Vây Mồi', 'Chúa Sơn Lâm'], 'Địch còn dưới nửa khoá: mỗi món Thú đang lắp làm mọi đòn mạnh hơn {p}%.', { p: [11, 15, 20, 30] },
    { tick(c, v) { tog(c, c.foe.lock < c.foe.lockMax / 2, 'atk', v.p / 100 * tag(c, 'thu')); } }),
  N('rut-ruot', 'am', 'quay', ['Thọc Mạng Sườn', 'Thọc Huyệt', 'Thọc Trúng Tủ', 'Thọc Thủng Tâm Can'], 'Cú nặng: địch mất {p}% sức quay, bạn không được hồi.', { p: [1.8, 2.4, 3.3, 5] },
    { heavy(c, v) { c.drainOnly(v.p); } }),
  N('tan-hinh', 'am', 'thu nhip', ['Trốn Tìm', 'Trốn Kỹ', 'Biến Mất Tăm', 'Chưa Từng Tồn Tại'], 'Cứ 5 giây: tan thành sương {s} giây, không ai chạm được, rồi hiện ra sau lưng gây {d} sát thương.', { s: [0.4, 0.5, 0.6, 0.8], d: [16, 24, 36, 56] },
    { tick(c, v) { if (every(c, 5)) { c.ghost(v.s); c.dmg(v.d, { delay: v.s }); } } }, 'drop'),
  N('guong-doi', 'am', 'vitri co cong', ['Soi Gương', 'Soi Gương Hai Mặt', 'Gương Soi Gương', 'Cõi Trong Gương'], 'Hai món cùng cỡ nằm đối diện nhau: cả hai gây sát thương mạnh hơn {p}%.', { p: [45, 62, 85, 125] },
    { init(c, v) { for (const p of new Set(opposed(c, (a, b) => a.size === b.size).flat())) amp(p, v.p); } }, 'legend'),
  N('ac-mong', 'am', 'quay cong', ['Giật Mình', 'Bóng Đè', 'Ác Mộng', 'Ngủ Luôn Khỏi Dậy'], 'Lần đầu địch còn dưới 45% sức quay: hút ngay {p}% và gây {d} sát thương.', { p: [6, 8, 11, 16], d: [20, 30, 45, 70] },
    { tick(c, v) { if (c.foe.spin < 45) { c.part.dead = 1; c.drain(v.p); c.dmg(v.d); } } }, 'drop'),
];

const DOC = [
  N('noc-ran', 'doc', 'cong', ['Nọc Ong', 'Nọc Rết', 'Nọc Rắn Lục', 'Nọc Hổ Mang Chúa'], 'Mỗi cú va: gây {n} Độc.', { n: [0.8, 1.2, 1.8, 2.8] },
    { clash(c, v) { c.poison(v.n); } }),
  N('duoi-ong', 'doc', 'vitri cong', ['Đuôi Ong', 'Đuôi Bọ Cạp', 'Đuôi Cá Đuối', 'Đuôi Rồng Độc'], 'Món ở cung cuối ra đòn: gây {n} Độc.', { n: [2.5, 3.8, 5.7, 9] },
    { fired(c, v, h) { if (h.p === last(c)) c.poison(v.n); } }),
  N('lay-sang', 'doc', 'ke cong', ['Lây Sang Hàng Xóm', 'Lây Cả Ngõ', 'Lây Cả Phường', 'Đại Dịch'], 'Món nằm kề một món Độc cũng dính độc: ra đòn thì gây {n} Độc.', { n: [1.8, 2.7, 4, 6.3] },
    { fired(c, v, h) { if (left(c, h.p)?.def.el === 'doc' || right(c, h.p)?.def.el === 'doc') c.poison(v.n); } }),
  N('khi-doc', 'doc', 'trong cong', ['Khí Cống', 'Khí Đầm Lầy', 'Khí Mỏ Than', 'Khí Độc Tử Địa'], 'Mỗi cung đang mở mà bỏ trống: mỗi giây gây {n} Độc.', { n: [0.5, 0.7, 1.1, 1.7] },
    { tick(c, v) { const n = empty(c); if (n) c.poison(v.n * n); } }),
  N('doc-dac', 'doc', 'cong', ['Cô Đặc', 'Cô Đặc Hai Lần', 'Cô Còn Một Giọt', 'Một Giọt Chết Voi'], 'Độc đậm hơn {p}%.', { p: [45, 62, 85, 125] },
    { init(c, v) { c.stat('poisonAmp', v.p / 100); } }),
  N('ngam-lau', 'doc', 'cong', ['Ngấm Dần', 'Ngấm Vào Xương', 'Ngấm Tận Tuỷ', 'Hết Thuốc Chữa'], 'Địch dính từ 10 Độc: đòn mạnh hơn {p}%.', { p: [28, 38, 52, 76] },
    { tick(c, v) { tog(c, c.foe.poison >= 10, 'atk', v.p / 100); } }),
  N('thuoc-dang', 'doc', 'thu', ['Thuốc Đắng', 'Thuốc Đắng Dã Tật', 'Thuốc Gia Truyền', 'Thuốc Tiên'], 'Gây Độc được cho địch: từ đó mỗi giây hồi thêm {r} khoá. Tối đa 1,5 giây một lần.', { r: [0.8, 1.2, 1.8, 2.8] },
    { youPoison(c, v) { if (cool(c, 1.5)) c.regen(v.r); } }),
  N('te-liet', 'doc', 'cong', ['Tê Tay', 'Tê Nửa Người', 'Tê Liệt', 'Đơ Như Khúc Gỗ'], 'Cú nặng vào địch đang dính Độc: nó chậm 35% trong {s} giây và dính thêm {n} Độc.', { s: [1.2, 1.6, 2.1, 3], n: [1.5, 2.3, 3.5, 5.5] },
    { heavy(c, v) { if (c.foe.poison > 0) { c.slow(0.35, v.s); c.poison(v.n); } } }),
  N('nam-doc', 'doc', 'co dau', ['Nấm Con', 'Nấm Mọc Chùm', 'Nấm Đầy Vườn', 'Rừng Nấm Độc'], 'Vào trận, mỗi món 1 cung trên vòng: gây {n} Độc.', { n: [1.3, 2, 3, 4.7] },
    { launch(c, v) { const n = ring(c).filter((p) => p.size === 1).length; if (n) c.poison(v.n * n); } }),
  N('vac-thuoc', 'doc', 'co cong', ['Vạc Thuốc Nam', 'Vạc Thuốc Sôi', 'Vạc Phù Thuỷ', 'Vạc Của Diêm Vương'], 'Món to nhất ra đòn: gây {n} Độc cho mỗi cung nó chiếm.', { n: [1.1, 1.7, 2.5, 4] },
    { fired(c, v, h) { const b = c.biggest(); if (h.p === b) c.poison(v.n * b.size); } }),
  N('kim-tiem', 'doc', 'kham cong', ['Kim Giấu Kẽ', 'Kim Tẩm Độc', 'Ngàn Kim Tẩm Độc', 'Kim Thần Đoạt Mạng'], 'Món khảm ra đòn: gây {n} Độc.', { n: [2.2, 3.3, 5, 7.8] },
    { fired(c, v, h) { if (isIn(h.p)) c.poison(v.n); } }),
  N('khoi-doc', 'doc', 'cong', ['Khói Nhựa', 'Khói Lốp Xe', 'Khói Bãi Rác', 'Khói Che Mặt Trời'], 'Mỗi lần gây Cháy: kèm {n} Độc.', { n: [1, 1.5, 2.3, 3.6] },
    { youBurn(c, v) { if (cool(c, 0.25)) c.poison(v.n); } }),
  N('dia-doi', 'doc', 'quay cong', ['Đỉa Đói', 'Đỉa Trâu', 'Đỉa Bám Không Rời', 'Đỉa Chúa'], 'Mỗi lần hút sức quay: gây {n} Độc.', { n: [1, 1.5, 2.3, 3.6] },
    { youDrain(c, v) { if (cool(c, 0.25)) c.poison(v.n); } }),
  N('phat-tac', 'doc', 'cong', ['Phát Tác', 'Độc Phát Tác', 'Độc Công Tâm', 'Bảy Bước Là Gục'], 'Cứ 4 giây: gây {x} sát thương cho mỗi lớp Độc trên địch. Độc vẫn còn.', { x: [0.9, 1.3, 1.8, 2.8] },
    { tick(c, v) { if (every(c, 4) && c.foe.poison > 0) c.dmg(c.foe.poison * v.x); } }, 'drop'),
  N('axit', 'doc', 'cong', ['Nước Chanh', 'Giấm Chua', 'Axit Bình Điện', 'Nước Cường Toan'], 'Mỗi cú va: ăn mòn {s} Giáp của địch và gây {d} sát thương.', { s: [6, 9, 14, 22], d: [2, 3, 4.5, 7] },
    { clash(c, v) { c.foe.shield = Math.max(0, c.foe.shield - v.s); c.dmg(v.d); } }, 'drop'),
  N('hut-hoi', 'doc', 'loai quay', ['Hụt Hơi', 'Hụt Hơi Tím Mặt', 'Nghẹt Thở', 'Tắt Thở'], 'Có từ 3 món Độc: mỗi giây địch mất {p}% sức quay và dính {n} Độc.', { p: [0.8, 1.1, 1.5, 2.2], n: [0.8, 1.2, 1.8, 2.8] },
    { tick(c, v) { if (ofEl(c, 'doc') >= 3) { c.drainOnly(v.p); c.poison(v.n); } } }),
  N('ngu-doc', 'doc', 'loai cong', ['Ngũ Độc Nhập Môn', 'Ngũ Độc Tụ Hội', 'Ngũ Độc Đại Pháp', 'Ngũ Độc Giáo Chủ'], 'Mỗi giây gây {n} Độc cho từng hệ khác nhau trên con quay.', { n: [0.35, 0.5, 0.75, 1.15] },
    { tick(c, v) { c.poison(v.n * els(c)); } }, 'legend'),
];

const THEP = [
  N('doc-hanh', 'thep', 'trong cong', ['Độc Hành', 'Độc Hành Hiệp Khách', 'Độc Hành Vạn Dặm', 'Một Mình Một Cõi'], 'Trên vòng chỉ có đúng 1 món: nó gây sát thương mạnh hơn {p}%.', { p: [75, 105, 145, 210] },
    { init(c, v) { const l = ring(c); if (l.length === 1) amp(l[0], v.p); } }),
  N('deu-tam-tap', 'thep', 'co cong', ['Đều Tăm Tắp', 'Đều Như Duyệt Binh', 'Đều Như Vắt Chanh', 'Đều Như Một Khuôn'], 'Từ 2 món trở lên và tất cả cùng cỡ: đòn mạnh hơn {p}%.', { p: [24, 33, 45, 66] },
    { init(c, v) { const l = ring(c); if (l.length > 1 && l.every((p) => p.size === l[0].size)) c.stat('atk', v.p / 100); } }),
  N('nghieng-ngua', 'thep', 'can cong', ['Nghiêng Ngả', 'Say Mà Không Ngã', 'Tuý Quyền', 'Tuý Quyền Lão Tổ'], 'Vòng lệch không còn làm con quay chao. Vòng càng lệch đòn càng mạnh, tới {p}%.', { p: [55, 75, 105, 150] },
    { init(c, v) { c.me.selfBalance = 1; c.stat('atk', c.me.imb.k * v.p / 100); } }),
  N('kin-vong', 'thep', 'trong thu', ['Kín Chỗ', 'Kín Như Bưng', 'Kín Như Hũ Nút', 'Kín Không Lọt Gió'], 'Mọi cung đang mở đều có món: khoá tối đa +{p}%.', { p: [16, 23, 32, 47] },
    { init(c, v) { if (ring(c).length && !empty(c)) c.maxLock(Math.round(c.me.lockMax * v.p / 100)); } }),
  N('bo-dao', 'thep', 'loai cong', ['Dao Hai Lưỡi', 'Bộ Dao Bếp', 'Bộ Dao Phi', 'Vạn Kiếm Quy Tông'], 'Mỗi món Lưỡi đang lắp: chí mạng +{p}%, đòn mạnh hơn {q}%.', { p: [4, 5.5, 7.5, 11], q: [4, 5.5, 7.5, 11] },
    { init(c, v) { const n = tag(c, 'luoi'); c.stat('crit', v.p * n); c.stat('atk', v.q / 100 * n); } }),
  N('thap-cam', 'thep', 'loai cong', ['Đĩa Thập Cẩm', 'Mẹt Thập Cẩm', 'Mâm Cỗ Thập Cẩm', 'Mãn Hán Toàn Tịch'], 'Mỗi loại khác nhau đang lắp (Lưỡi, Nổ, Nhạc, Thú, Máy...): đòn mạnh hơn {p}%.', { p: [7, 9.5, 13, 19] },
    { init(c, v) { c.stat('atk', v.p / 100 * new Set(gear(c).flatMap((p) => p.tags)).size); } }),
  N('tho-kham', 'thep', 'kham cong', ['Thợ Khảm Học Việc', 'Thợ Khảm Lành Nghề', 'Thợ Khảm Bậc Thầy', 'Thợ Khảm Của Vua'], 'Món khảm ra đòn mạnh {p}% thay vì 50%.', { p: [80, 95, 115, 150] },
    { init(c, v) { for (const p of inlays(c)) p.ctx.k = Math.max(p.ctx.k, v.p / 100 * (1 + 0.12 * p.plus)); } }),
  N('hai-dau', 'thep', 'vitri cong', ['Gánh Hai Đầu', 'Gánh Nặng Hai Đầu', 'Gánh Cả Chợ', 'Gánh Cả Giang Sơn'], 'Món ở cung đầu và món ở cung cuối gây sát thương mạnh hơn {p}%.', { p: [30, 42, 58, 85] },
    { init(c, v) { for (const p of new Set([first(c), last(c)])) amp(p, v.p); } }),
  N('chen-giua', 'thep', 'ke nhip', ['Ngồi Giữa', 'Chen Vào Giữa', 'Kẹp Giữa Bánh Mì', 'Trung Tâm Vũ Trụ'], 'Món có món khác kề cả hai bên: gây sát thương mạnh hơn {q}%, hồi chiêu nhanh hơn {p}%.', { q: [16, 22, 30, 44], p: [12, 16, 21, 29] },
    { init(c, v) { for (const p of ring(c)) if (left(c, p) && right(c, p)) { amp(p, v.q); fast(p, v.p); } } }),
  N('len-day-cot', 'thep', 'nhip', ['Lên Dây Cót', 'Lên Hết Dây Cót', 'Lên Căng Dây Cót', 'Lên Đứt Dây Cót'], 'Cứ 4 lần món ra đòn: mọi món hồi chiêu nhanh {s} giây.', { s: [0.6, 0.8, 1.1, 1.6] },
    { fired(c, v) { if (every(c, 4)) c.hasteAll(v.s); } }),
  N('du-am', 'thep', 'no cong', ['Dư Âm', 'Dư Âm Rền Vang', 'Hào Khí Còn Đó', 'Hào Khí Ngút Trời'], 'Vào trận có thêm {e} Nộ. Tung chiêu cuối xong: đòn mạnh hơn {p}% tới hết trận.', { e: [14, 18, 24, 34], p: [22, 30, 42, 60] },
    { launch(c, v) { c.energy(v.e); }, ult(c, v) { c.stat('atk', v.p / 100); } }),
  N('phu-dau', 'thep', 'dau cong', ['Đánh Phủ Đầu', 'Chào Bằng Nắm Đấm', 'Chào Sân Sấm Sét', 'Một Đòn Định Đoạt'], 'Cú va đầu tiên của trận: gây {d} sát thương.', { d: [28, 42, 64, 100] },
    { clash(c, v) { c.part.dead = 1; c.dmg(v.d); } }),
  N('ruot-tuong', 'thep', 'vang cong', ['Ruột Tượng', 'Ruột Tượng Căng', 'Két Sắt', 'Kho Bạc'], 'Vào trận, mỗi 10 vàng đang cầm làm đòn mạnh hơn {p}% (tính tới 50 vàng).', { p: [8, 11, 15, 22] },
    { init(c, v) { c.stat('atk', v.p / 100 * Math.min(5, Math.floor(c.me.purse / 10))); } }),
  N('an-khoe', 'thep', 'loai thu', ['Ăn Khoẻ', 'Ăn Ba Bát', 'Ăn Thủng Nồi', 'Ăn Hết Phần Thiên Hạ'], 'Mỗi món Đồ Ăn đang lắp: khoá tối đa +{l}%, vào trận thêm {s}% sức quay.', { l: [9, 13, 18, 26], s: [3, 4, 5, 7] },
    { init(c, v) { const n = tag(c, 'an'); if (n) c.maxLock(Math.round(c.me.lockMax * v.l / 100 * n)); }, launch(c, v) { const n = tag(c, 'an'); if (n) c.spin(v.s * n, { over: 1 }); } }),
  N('khong-lo', 'thep', 'co cong', ['Tay To', 'Tay To Vai Rộng', 'Người Khổng Lồ', 'Khổng Lồ Chống Trời'], 'Món to nhất gây sát thương mạnh hơn {p}%, đổi lại hồi chiêu của nó chậm hơn 20%.', { p: [45, 62, 85, 125] },
    { init(c, v) { const b = c.biggest(); amp(b, v.p); fast(b, -20); } }, 'drop'),
  N('noi-duoi', 'thep', 'vitri cong', ['Nối Đuôi', 'Nối Đuôi Thành Vòng', 'Đầu Đuôi Hô Ứng', 'Rồng Cắn Đuôi'], 'Món ở cung cuối ra đòn thì món ở cung đầu đánh theo, mạnh {p}%.', { p: [50, 68, 92, 135] },
    { fired(c, v, h) { const a = first(c), b = last(c); if (h.p === b && a !== b) c.trigger(a, v.p / 100); } }, 'drop'),
  N('can-nang', 'thep', 'can cong', ['Lên Bàn Cân', 'So Cân Nặng', 'Nặng Nhẹ Phân Minh', 'Nặng Nhẹ Đều Thắng'], 'Nặng hơn địch: đòn mạnh hơn {p}%. Nhẹ hơn: né {q}% đòn.', { p: [18, 25, 34, 50], q: [14, 18, 23, 32] },
    { launch(c, v) { if (c.me.baseMass > c.foe.baseMass) c.stat('atk', v.p / 100); else c.stat('evade', v.q / 100); } }, 'drop'),
  N('hiep-phu', 'thep', 'cuoi cong', ['Hiệp Phụ', 'Hiệp Phụ Bù Giờ', 'Phút Tám Mươi Chín', 'Bàn Thắng Vàng'], 'Từ giây thứ 6 của trận: mỗi giây đòn mạnh thêm {p}%.', { p: [6, 8, 11, 16] },
    { tick(c, v) { if (c.time >= 6) c.stat('atk', v.p / 100); } }, 'drop'),
];

export const TRAINING2 = [...LUA, ...SET, ...GIO, ...DAT, ...AM, ...DOC, ...THEP];
