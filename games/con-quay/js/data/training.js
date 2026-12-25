import { TRAINING2 } from './training2.js';
import { BEAST_TRAINING } from './beast-only.js';
import { fillText } from './parts.js';
// Bí kíp: thụ động nhận khi lên cấp hoặc từ sự kiện. Cùng hệ sự kiện với part (xem parts.js), nhưng tác động lên cả con quay.
const T = (id, name, el, text, on, v) => ({ id, name, el, text, on, v });
const L = [
  T('kep-chat', 'Kẹp Chặt', 'thep', 'Khoá tối đa +{p}%.', { init(c, v) { c.maxLock(Math.round(c.me.lockMax * v.p / 100)); } }, { p: [12, 18, 26, 38] }),
  T('song-kiem', 'Bồi Đòn', 'thep', 'Cứ 6 cú va thì cú thứ sáu gây thêm {p}% khoá tối đa của bạn.', { clash(c, v) { if (++c.part.mem % 6 === 0) c.dmg(c.me.lockMax * v.p / 100); } }, { p: [6, 9, 13, 20] }),
  T('gio-bao', 'Mắt Bão', 'gio', 'Lực đẩy +{p}%.', { init(c, v) { c.stat('knock', v.p / 100); } }, { p: [30, 42, 58, 85] }),
  T('tan-luc', 'Xả Hết', 'lua', '6 giây đầu trận: đòn mạnh hơn {p}%.', { init(c, v) { c.stat('atk', v.p / 100); }, tick(c, v) { if (c.time > 6 && !c.part.dead) { c.part.dead = 1; c.stat('atk', -v.p / 100); } } }, { p: [45, 60, 80, 115] }),
  T('hoi-quang', 'Hồi Quang', 'lua', 'Sức quay dưới 30%: hồi {s}% và đòn mạnh hơn {p}%.', { low(c, v) { c.spin(v.s); c.stat('atk', v.p / 100); } }, { s: [14, 18, 23, 32], p: [30, 40, 55, 80] }),
  T('nung-nau', 'Nung Nấu', 'lua', 'Cháy đau hơn {p}%.', { init(c, v) { c.stat('burnAmp', v.p / 100); } }, { p: [60, 85, 120, 180] }),
  T('dien-tinh', 'Điện Tĩnh', 'set', 'Mỗi giây nạp {n} điện. Chí mạng +{p}%.', { init(c, v) { c.stat('crit', v.p); }, tick(c, v) { c.charge(v.n); } }, { n: [1, 1, 2, 3], p: [12, 16, 21, 30] }),
  T('so-tay', 'Sét Đánh Trước', 'set', '2 giây sau khi vào trận: địch Choáng {n} giây.', { tick(c, v) { if (c.time >= 2 && !c.part.dead) { c.part.dead = 1; c.stun(v.n); } } }, { n: [1.5, 1.9, 2.4, 3.2] }),
  T('giap-day', 'Giáp Dày', 'dat', 'Vào trận có Giáp bằng {p}% khoá tối đa.', { launch(c, v) { c.shield(c.me.lockMax * v.p / 100); } }, { p: [18, 25, 34, 50] }),
  T('gan-li', 'Gan Lì', 'dat', 'Giảm {p}% lực đẩy phải chịu.', { init(c, v) { c.stat('grip', v.p / 100); } }, { p: [16, 23, 32, 46] }),
  T('hap-huyet', 'Hấp Huyết', 'am', 'Mỗi cú va hút {p}% sức quay.', { clash(c, v) { c.drain(v.p); } }, { p: [0.4, 0.6, 0.9, 1.4] }),
  T('bong-ma', 'Bóng Ma', 'am', 'Né {p}% đòn.', { init(c, v) { c.stat('evade', v.p / 100); } }, { p: [14, 18, 23, 31] }),
  T('no-khi', 'Nộ Khí', 'thep', 'Mỗi giây thêm {n} Nộ.', { tick(c, v) { c.energy(v.n); } }, { n: [1.5, 2.1, 2.9, 4.2] }),
  T('nhip-nhang', 'Nhịp Nhàng', 'thep', 'Hồi chiêu món nhanh hơn {p}%.', { init(c, v) { for (const p of c.me.parts) if (p.cd) p.cd *= 1 - v.p / 100; } }, { p: [25, 31, 38, 48] }),
  T('dai-suc', 'Dai Sức', 'thep', 'Hao sức quay chậm hơn {p}%.', { init(c, v) { c.stat('decay', -v.p / 100); } }, { p: [22, 28, 35, 45] }),
  T('cu-nang', 'Quyền Nặng', 'thep', 'Cú nặng mạnh hơn {p}%.', { init(c, v) { c.stat('heavy', v.p / 100); } }, { p: [35, 50, 70, 105] }),
];
L.push(...TRAINING2, ...BEAST_TRAINING); // bí kíp có `beast` thì chỉ linh thú đó mới gặp, run.js lọc
export const TRAINING = {};
for (const t of L) { t.names ??= [t.name, t.name + ' II', t.name + ' III', t.name + ' Tối Thượng']; t.v ??= {}; t.max = t.flat ? 0 : 3; TRAINING[t.id] = t; for (let i = 1; i <= t.max; i++) TRAINING[t.id + '@' + i] = t; }
/** Bí kíp ghi trong lượt chơi là 'id' (bậc 0) hoặc 'id@n'. */
export const trOf = (s) => { const [id, n] = s.split('@'), t = TRAINING[id]; return { t, tier: +(n || 0), id }; };
export const trName = (s) => { const { t, tier } = trOf(s); return t.names[tier]; };
export const trText = (s) => { const { t, tier } = trOf(s); return fillText(t.text, Object.fromEntries(Object.entries(t.v || {}).map(([k, a]) => [k, a[tier]]))); };
/** src: 'drop' chỉ học từ quái, 'legend' chỉ từ sự kiện hiếm; không ghi thì thầy nào cũng dạy. */
export const TRAINING_IDS = L.filter((t) => !t.src).map((t) => t.id);
export const TRAINING_ALL = L.map((t) => t.id);
