// Câu ngắn của món và bí kíp: tiếng Việt thường, con số nào cũng có hình đứng trước và tên đứng sau. Cú pháp ở docs/BRIEF.md, chữ ở js/data/brief/.
// Biểu tượng một bộ: khung 24, nét 2,4, đầu tròn. Khi nào thì xám nhạt; ra gì thì mang màu của hiệu ứng; hệ là đĩa màu; nhóm là ô viền.
import { BRIEF, TR_BRIEF } from '../data/brief/index.js';
import { PART, TIERS, val, describe, perksOf, num, fillText, isDead } from '../data/parts.js';
import { TERMS } from '../data/terms.js';
import { TR_SHORT } from '../data/brief/foe.js';
import { trOf, trText } from '../data/training.js';

const P = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`, F = (d) => `<path d="${d}" fill="currentColor"/>`, C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" ${f ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.4"'}/>`;
const SW = 'M19.5 3l-9.700 9.700M20.500 2.500l-.500 5-8 8-3-3 8-8zM6 13l5 5M7.700 16.300L3.500 20.500', LOCK = 'M6 11h12v9H6z';
const cell = (l, m, r) => ['M2.500 8h5v8h-5z', 'M9.500 7h5v10h-5z', 'M16.500 8h5v8h-5z'].map((d, i) => ([l, m, r][i] ? F(d) + P(d) : `<g opacity=".45">${P(d)}</g>`)).join('');
/** thẻ: [hình, màu, tên ngắn dưới hình, câu giải nghĩa]. Câu giải nghĩa của từ khoá lấy ở js/data/terms.js. */
const term = (n) => { const t = TERMS.find((x) => x[1] === n); return t ? t[2] : ''; };
const W = '#cfd8e8';
export const TOKENS = {
  hit: [F('M12 1.500l2.400 6.300 6.300-2.200-3.500 5.700 5.300 4-6.600.500.300 6.700-4.700-4.700L6.500 22l.800-6.300L1 14l5.700-3.300L4 4.700l6 2.300z'), W, 'Đánh trúng', 'món này chạm trúng địch.'],
  struck: [P('M21 3l-9 9M12 6v6h6') + F('M3 13h8v8H3z') + P('M3 13h8v8H3z'), W, 'Bị đánh', 'địch đánh vào cung này.'],
  clash: [C(6.5, 14, 4.500, 1) + C(17.5, 14, 4.500, 1) + P('M12 3v4M8 4l1.500 3M16 4l-1.500 3'), W, 'Mỗi cú va', 'hai con quay chạm nhau.'],
  cd: [C(12, 13.500, 7.500) + P('M12 9.500v4l2.500 2M9.500 2.500h5M12 2.500V6'), W, 'Hồi chiêu', 'cứ bấy nhiêu giây lại ra một lần.'],
  start: [P('M6 3v18') + F('M6 4h13l-3.500 4.500L19 13H6z') + P('M6 4h13l-3.500 4.500L19 13H6z'), W, 'Vào trận', 'ngay khi trận bắt đầu.'],
  heavy: [F('M7 9h10l3.500 11h-17z') + P('M7 9h10l3.500 11h-17z') + C(12, 5.500, 2.500), W, 'Cú nặng', 'cú va mạnh, có dồn lực.'],
  wall: [P('M20 3v18M3 12h11M10 7.500l4.500 4.500L10 16.500'), W, 'Văng vào thành', 'địch văng vào thành sân hoặc rơi xuống.'],
  ult: [F('M12 1.500l2.600 7.900 7.900 2.600-7.900 2.600L12 22.500l-2.600-7.900L1.500 12l7.900-2.600z'), W, 'Chiêu cuối', 'linh thú tung chiêu cuối.'],
  low: [P('M8 11V7.500a4 4 0 0 1 8 0V11M6 11h12v9H6z') + F('M6 16h12v4H6z'), W, 'Khoá thấp', 'khoá của bạn còn dưới mức này.'],
  fire: [F('M4 12h7v8H4z') + P('M4 12h7v8H4zM14.500 9.500L20 4M15 14h6M11 7V2.500'), W, 'Món khác ra đòn', 'một món khác trên vòng vừa ra đòn.'],
  win: [F('M7 3h10v6a5 5 0 0 1-10 0z') + P('M7 5H3.500c0 3.500 1.200 5 3.500 5M17 5h3.500c0 3.500-1.200 5-3.500 5M12 14v4M8 20.500h8'), W, 'Thắng trận', 'sau mỗi trận thắng.'],
  day: [C(12, 12, 4.500, 1) + P('M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M5 19l1.700-1.700M17.300 6.700L19 5'), W, 'Mỗi sáng', 'đầu mỗi ngày mới.'],
  sell: [C(9, 14, 6.500) + P('M9 11.500v5M18 10V3M14.800 6L18 2.800 21.200 6'), W, 'Khi bán', 'lúc bạn bán món này.'],
  buy: [C(9, 14, 6.500) + P('M9 11.500v5M18 3v7M14.800 7L18 10.200 21.200 7'), W, 'Khi mua', 'lúc bạn mua món này.'],
  if: [P('M12 2.500L21.500 12 12 21.500 2.500 12z') + P('M8.500 12l2.500 2.500 4.500-5'), W, 'Điều kiện', 'chỉ có tác dụng khi đúng điều này.'],

  dmg: [P(SW), '#ff8a7c', 'Sát thương', 'trừ thẳng vào khoá của địch.'],
  burn: [F('M12 1.500c1 4.200 6.500 6.300 6.500 12.700a6.500 6.500 0 0 1-13 0c0-2.200 1-3.800 2.200-5 .300 1.700 1.100 2.500 2.200 2.700C9.300 8.300 9.800 4.800 12 1.500z'), '#ff9a55', 'Cháy', term('Cháy')],
  poison: [F('M12 2c3.500 4.700 6.500 8 6.500 12.200a6.500 6.500 0 0 1-13 0C5.500 10 8.500 6.700 12 2z'), '#a4ea58', 'Độc', term('Độc')],
  charge: [F('M13.500 1.500L4 13.500h6.500l-1.500 9L19.500 9.800H13z'), '#6fcaff', 'Điện', term('Điện')],
  shield: [F('M12 1.800l8.500 3.200v6.300c0 5.300-3.700 9.300-8.500 11-4.800-1.700-8.500-5.700-8.500-11V5z'), '#f5cb74', 'Giáp', term('Giáp')],
  heal: [F('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'), '#5fe0a0', 'Hồi khoá', 'lấy lại khoá đã mất.'],
  lock: [F(LOCK) + P(LOCK + 'M8 11V7.500a4 4 0 0 1 8 0V11'), '#7cc8ff', 'Khoá tối đa', 'máu tối đa của con quay.'],
  spin: [P('M20 12a8 8 0 1 1-2.500-5.800M20.500 2.500V7H16'), '#5fe0a0', 'Sức quay', 'sức quay của bạn. Cạn là đổ.'],
  drain: [P('M4 12a8 8 0 1 0 2.500-5.800M3.500 2.500V7H8') + P('M12 9v6M9.500 12.800L12 15.300l2.500-2.500'), '#d7a3ff', 'Hút quay', 'lấy bớt sức quay của địch.'],
  rage: [P('M6 3c1 6-1 12-2.500 18M13 3c1 6-1 12-2.500 18M20 3c1 6-1 12-2.500 18'), '#ffab5c', 'Nộ', term('Nộ')],
  stun: [F('M12 4l1.800 4.400 4.700.300-3.600 3 1.200 4.600-4.100-2.500-4.100 2.500 1.200-4.600-3.600-3 4.700-.300z') + P('M3 19c5 3.200 13 3.200 18 0'), '#ffe27a', 'Choáng', term('Choáng')],
  freeze: [P('M12 2v20M3.500 7l17 10M20.500 7l-17 10M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500'), '#a9e6ff', 'Đóng băng', term('Đóng băng')],
  slow: [P('M5 5l7 6 7-6M5 13l7 6 7-6'), '#c3b2ef', 'Chậm', 'địch chạy chậm lại.'],
  push: [P('M3.500 4v16M8 12h12M15 7l5 5-5 5'), '#6fe3c4', 'Đẩy', 'xô địch ra xa, dễ văng sân.'],
  pull: [P('M5 4v8a7 7 0 0 0 14 0V4M5 8h4M15 8h4M9 4v8a3 3 0 0 0 6 0V4'), '#6fe3c4', 'Kéo', 'hút địch lại gần.'],
  crit: [C(12, 12, 7) + P('M12 1.500V7M12 17v5.500M1.500 12H7M17 12h5.500') + C(12, 12, 1.500, 1), '#ffd95c', 'Chí mạng', term('Chí mạng')],
  evade: [P('M3 19c1-8 5-12 12-12M11 3l4.500 4L11 11') + `<g opacity=".55">${P('M12 20c.500-3.500 2.500-5.500 6-6')}</g>`, '#bfe3ff', 'Né', 'đòn đánh tới bị trượt.'],
  haste: [P('M4 5l7 7-7 7M12 5l7 7-7 7'), '#6fe3c4', 'Hồi nhanh', 'món ra đòn mau hơn.'],
  again: [P('M4 11a8 8 0 0 1 14-4.500M18.500 2.500V7H14M20 13a8 8 0 0 1-14 4.500M5.500 21.500V17H10'), '#ffe27a', 'Thêm lần nữa', 'món ra đòn thêm một lần.'],
  grow: [P('M12 21V9M7 13l5-5 5 5M5 4h14'), '#a4ea58', 'Lớn dần', 'mạnh thêm theo thời gian, giữ luôn.'],
  gold: ['<circle cx="12" cy="12" r="10" fill="#b8741a"/><circle cx="12" cy="12" r="8.200" fill="#ffc53d"/><path d="M8.600 8.600h6.800v6.800H8.600z" fill="#8a4f0c"/>', '#ffc640', 'Vàng', 'tiền để mua món.'],
  xp: [F('M12 2l3 6.500 7 .800-5.200 4.700 1.500 7L12 17.500 5.700 21l1.500-7L2 9.300l7-.800z'), '#9fd0ff', 'Kinh nghiệm', 'đủ thì lên cấp.'],
  atk: [`<g transform="translate(-1.500 0)">${P('M16.500 5l-8.200 8.200M17.500 4l-.500 4.500-6.500 6.500-2.800-2.800L14 5.500zM5 12.500l5 5M6.800 15.700L3 19.500')}</g>` + P('M19.500 21v-7.500M16.500 16l3-3 3 3'), '#ffb199', 'Đòn mạnh hơn', 'mọi sát thương của món được cộng thêm.'],
  weak: [`<g transform="translate(-1.500 0)">${P('M16.500 5l-8.200 8.200M17.500 4l-.500 4.500-6.500 6.500-2.800-2.800L14 5.500zM5 12.500l5 5M6.800 15.700L3 19.500')}</g>` + P('M19.500 13v7.500M16.500 18l3 3 3-3'), '#c3b2ef', 'Địch yếu đi', 'đòn của địch nhẹ hơn.'],

  left: [cell(1, 0, 0), W, 'Bên trái', 'món ở cung bên trái.'], right: [cell(0, 0, 1), W, 'Bên phải', 'món ở cung bên phải.'], adj: [cell(1, 0, 1), W, 'Món kề', 'hai món sát bên.'], self: [cell(0, 1, 0), W, 'Món này', 'chính món này.'],
  opp: [`<g opacity=".45">${C(12, 12, 7.500)}</g>` + C(4.500, 12, 3.500, 1) + C(19.500, 12, 3.500, 1), W, 'Đối diện', 'cung nằm đối diện qua tâm.'],
  all: [`<g stroke-dasharray="6.400 3.200">${C(12, 12, 8.500)}</g>`, W, 'Cả vòng', 'mọi món trên vòng.'],
};
const G2 = '#e9d3a0';
Object.assign(TOKENS, {
  life: [F('M12 21C5.500 16.500 2 13 2 8.600A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10 2.600C22 13 18.500 16.500 12 21z'), '#ff7d97', 'Uy tín', 'mạng của lượt chơi. Hết là dừng.'], income: [C(9, 14, 6.500, 1) + P('M18 2v2M18 10v2M13 7h2M21 7h2M14.500 3.500l1.400 1.400M21.500 3.500l-1.400 1.400') + C(18, 7, 2, 1), G2, 'Thu nhập', 'vàng nhận thêm mỗi sáng.'],
  item: [P('M5 4h14v16H5z') + P('M9.500 9.500a2.500 2.500 0 1 1 3.300 2.400c-.600.200-.800.700-.800 1.400') + C(12, 16.500, .600, 1), W, 'Món', 'một món cho con quay.'], skill: [P('M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a3 3 0 0 1-3-3V5') + P('M9 8h6M9 12h6M9 16h3'), '#d7a3ff', 'Bí kíp', 'có tác dụng tới hết lượt.'],
  dice: [P('M4 4h16v16H4z') + C(8.500, 8.500, 1.200, 1) + C(15.500, 15.500, 1.200, 1) + C(12, 12, 1.200, 1), W, 'May rủi', 'tuỳ vận may.'], up: [P('M12 20V5M5 12l7-7 7 7'), '#55d998', 'Lên bậc', 'món cao hơn một bậc.'], swap: [P('M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4'), W, 'Đổi', 'đưa một món, nhận món khác.'], charm: [F('M12 2l7 10-7 10-7-10z'), '#9fd8ff', 'Bùa', 'dán lên một món cho nó thêm sức.'],
  disk: [C(12, 12, 9.500) + C(12, 12, 4) + C(12, 12, .800, 1), W, 'Đĩa', 'chỗ lắp ở thân con quay.'], joint: [F('M9 3h6v5h5v8h-5v5H9v-5H4V8h5z'), W, 'Khớp', 'chỗ lắp ở thân con quay.'], tip: [F('M5 4h14v5l-5.500 5L12 22l-1.500-8L5 9z'), W, 'Mũi', 'chỗ lắp ở thân con quay.'], launcher: [P('M3 12h9M12 5v14M12 5l8 7-8 7z'), W, 'Bệ phóng', 'chỗ lắp ở thân con quay.'], bag: [P('M3.500 11a4.500 4.500 0 0 1 4.500-5h8a4.500 4.500 0 0 1 4.500 5v8.500h-17zM3.500 12h17') + F('M10 10.500h4v5h-4z'), W, 'Đồ rương', 'để trong rương là có tác dụng.'],
  curse: [P('M12 2.500c-4.700 0-8 3.300-8 7.700 0 2.600 1.300 4.700 3.200 6v4.300h9.600v-4.300c1.900-1.300 3.200-3.400 3.200-6 0-4.400-3.300-7.700-8-7.700z') + C(9, 11, 1.500, 1) + C(15, 11, 1.500, 1), '#d08cff', 'Nguyền', term('Nguyền')],
  skull: [F('M12 2a8.500 8.500 0 0 0-8.500 8.500c0 3 1.500 5.300 3.500 6.500V21h10v-4c2-1.200 3.500-3.500 3.500-6.500A8.500 8.500 0 0 0 12 2zM8.700 13.500a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6.600 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z'), '#ff8a7c', 'Độ khó', 'càng nhiều sọ càng khó.'],
  scale: [P('M12 3v18M7 21h10M4 7h16M4 7l-2.500 7h5zM20 7l-2.500 7h5z'), W, 'Cân bằng', 'món nặng dồn một bên thì quay lắc.'],
});
const disc = (name, color, d) => [`<circle cx="12" cy="12" r="11" fill="${color}"/><g style="color:#0a0e16" transform="translate(5.400 5.400) scale(.55)">${d}</g>`, color, name, `món hệ ${name}.`];
Object.assign(TOKENS, { lua: disc('Lửa', '#ff7a33', TOKENS.burn[0]), set: disc('Sét', '#45bdff', TOKENS.charge[0]), doc: disc('Độc', '#93e23f', TOKENS.poison[0]), gio: disc('Gió', '#3fe0b0', P('M2 8h12a3.500 3.500 0 1 0-3.500-3.500M2 13h17a3.500 3.500 0 1 1-3.500 3.500M2 18h7')), dat: disc('Đất', '#e8b04a', F('M1 20L9 5l5 8 2.500-3.500L23 20z')), am: disc('Ám', '#c07bff', F('M17.500 16.500A9.500 9.500 0 1 1 11 2a8 8 0 0 0 6.500 14.500z')), thep: disc('Thép', '#b9c6d6', F('M12 1l10 5.500v11L12 23 2 17.500v-11zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z')) });
const tag = (name, d) => [`<rect x="1.200" y="1.200" width="21.600" height="21.600" rx="5" fill="none" stroke="currentColor" stroke-width="1.800"/><g transform="translate(4.600 4.600) scale(.62)">${d}</g>`, W, name, `món thuộc nhóm ${name}.`];
Object.assign(TOKENS, { thu: tag('Thú', C(5, 10, 2.200, 1) + C(9.500, 5, 2.200, 1) + C(14.500, 5, 2.200, 1) + C(19, 10, 2.200, 1) + F('M12 11c4 0 6 4 6 6.500S16 21 12 21s-6-1-6-3.500S8 11 12 11z')), may: tag('Máy', C(12, 12, 5) + P('M12 1.500V6M12 18v4.500M1.500 12H6M18 12h4.500M4.500 4.500L8 8M16 16l3.500 3.500M4.500 19.500L8 16M16 8l3.500-3.500')), no: tag('Nổ', C(10, 14.500, 7.500, 1) + P('M15.500 9L19 5.500M19 5.500l3-3M19 5.500V2M19 5.500h3.500')), luoi: tag('Lưỡi', F('M2 21C4 10 11 3 22 2c-1 9-6 14-13 15z') + P('M2 22l6-6')), nhac: tag('Nhạc', C(7, 18, 3.500, 1) + C(18, 16, 3.500, 1) + P('M10.500 18V5l11-2.500V16')), co: tag('Cổ Vật', F('M7 2h10l-2 4c5 3 5 11 0 16H9C4 17 4 9 9 6z')), an: tag('Đồ Ăn', F('M2 11h20c0 6-4 10-10 10S2 17 2 11z') + P('M8 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4')) });

/** Đơn vị đi sau con số, để không số nào đứng trơ. Muốn số đứng một mình (câu đã nói rõ) thì viết <thẻ! số>. */
const UNIT = { dmg: 'sát thương', burn: 'Cháy', poison: 'Độc', curse: 'dấu Nguyền', charge: 'điện', shield: 'Giáp', heal: 'khoá', lock: 'khoá tối đa', spin: 'sức quay', drain: 'sức quay', rage: 'Nộ', crit: 'chí mạng', gold: 'vàng', xp: 'kinh nghiệm', grow: 'mỗi lần ra đòn', cd: 'giây', stun: 'giây', freeze: 'giây', haste: 'giây' };
const SEC = new Set(['cd', 'stun', 'freeze', 'haste']), QUIET = new Set(['cd']); // số giây hồi chiêu là chữ thường, không kèm hình
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TOKENS[k][0]}</svg>`;
/** Tách câu thành mảnh: chữ { t } và số có hình { k, n, u }. */
const parse = (s, v = {}) => { const o = []; let i = 0; const T = (x) => { if (x) o.push({ t: fillText(x, v) }); }; for (const m of s.matchAll(/<([a-z]+)(!?) ([^>]+)>/g)) { T(s.slice(i, m.index)); const k = m[1], n = m[3].replace(/\{(\w+)(?:\*(\d+))?\}/g, (_, q, x) => (v[q] == null ? q : num(v[q] * (x || 1), SEC.has(k) && !/%/.test(m[3])))); o.push({ k, n, u: m[2] || (SEC.has(k) && /%$/.test(n)) ? '' : UNIT[k] || '' }); i = m.index + m[0].length; } T(s.slice(i)); return o; };
const plain = (o) => o.map((x) => x.t ?? `${x.n}${x.u ? ' ' + x.u : ''}`).join('');
/** Từ khoá trong câu được tô màu, chạm vào thì giải nghĩa. */
const KEY = [['Cháy', 'burn'], ['Độc', 'poison'], ['Giáp', 'shield'], ['Nộ', 'rage'], ['Choáng', 'stun'], ['đóng băng', 'freeze'], ['Đóng băng', 'freeze'], ['Nguyền', 'curse']], KRE = new RegExp(`(?<!\\p{L})(${KEY.map((x) => x[0]).join('|')})(?!\\p{L})`, 'gu'), KOF = Object.fromEntries(KEY);
const words = (t) => esc(t).replace(KRE, (w) => `<i class="bs" data-ic="${KOF[w]}" style="--c:${TOKENS[KOF[w]][1]}">${w}</i>`);
/** Vẽ một câu: chữ thường, con số thì có hình đứng trước và tên đứng sau. big: câu chính của món. */
export const draw = (o, big) => `<span class="bl bl--say${big ? ' bl--say1' : ''}"><span>${o.map((x) => (x.t != null ? words(x.t) : QUIET.has(x.k) ? `<b>${esc(x.n)}</b> ${x.u}` : `<span class="bi" data-ic="${x.k}" style="--c:${TOKENS[x.k][1]}"><span class="bi__v">${icon(x.k)}<b>${esc(x.n)}</b></span></span>${x.u ? ` <i class="bs" data-ic="${x.k}" style="--c:${TOKENS[x.k][1]}">${x.u}</i>` : ''}`)).join('')}</span></span>`;
/** Câu viết sẵn theo cú pháp ở docs/BRIEF.md, cho bùa, địch, lựa chọn. */
export const line = (s, v, big) => draw(parse(s, v), big);
export const lineText = (s, v) => plain(parse(s, v));
const DEAD = 'Đồ gốc, chưa có tác dụng gì. Nên thay sớm.', src = (id, i, tier) => (!i && isDead(PART[id], tier) ? DEAD : BRIEF[id]?.[i]), lines = (id, i, v, tier) => { const s = src(id, i, tier); return s ? parse(s, v) : null; };
/** Câu của món ở một bậc, dạng chữ trơn: để soát và để đọc cho người khiếm thị. */
export const partSay = (id, tier, i = 0) => { const l = lines(id, i, val(PART[id], tier), tier); return l ? plain(l) : ''; };
export const trSay = (s) => { const { t, tier, id } = trOf(s), b = TR_BRIEF[id]?.[0]; return b ? plain(parse(b, Object.fromEntries(Object.entries(t.v || {}).map(([k, a]) => [k, a[tier]])))) : ''; };
/** Khối đọc nhanh của món: câu chính, mỗi bậc đã mở một câu kèm chấm bậc. */
export function partBrief(it, mark) {
  const p = PART[it.id], v = val(p, it.tier), main = lines(it.id, 0, v, it.tier), pk = [1, 2, 3].filter((i) => i <= it.tier && p.perks[i]);
  const tiers = pk.map((i) => { const l = lines(it.id, i, v, it.tier); return `<li class="t${i}"><span class="pip"></span>${l ? draw(l) : `<span>${mark(p.perks[i].text)}</span>`}</li>`; }).join('');
  return (main ? draw(main, true) : `<p class="detail__text">${mark(describe(p, it.tier))}</p>`) + (tiers ? `<ul class="tl">${tiers}</ul>` : '');
}
/** Mặt đọc kỹ: vẫn đúng những câu đó, thêm khả năng của các bậc chưa tới (mờ, có tên bậc). Không có bản văn dài nào khác. */
export const partFull = (it, mark) => { const p = PART[it.id], v = val(p, it.tier), m = lines(it.id, 0, v, it.tier); return (m ? draw(m, true) : `<p class="detail__text">${mark(describe(p, it.tier))}</p>`) + `<ul class="tl">${[1, 2, 3].filter((i) => p.perks[i]).map((i) => { const on = i <= it.tier, l = lines(it.id, i, v, it.tier); return `<li class="t${i}${on ? '' : ' is-next'}"><span class="pip"></span><span>${on ? '' : `<b>${TIERS[i]}:</b> `}${l ? draw(l) : mark(p.perks[i].text)}</span></li>`; }).join('')}</ul>`; };
/** Câu chính cỡ nhỏ, cho nơi liệt kê nhiều món. */
export const partLine = (it) => { const l = lines(it.id, 0, val(PART[it.id], it.tier), it.tier); return l ? draw(l) : ''; };
/** Một, hai con số đầu của câu chính, cho mặt thẻ. */
export const partChips = (it, was) => { let l = lines(it.id, 0, val(PART[it.id], it.tier), it.tier); if (was != null) l = zip(lines(it.id, 0, val(PART[it.id], was), was), l); if (!l) return ''; const o = l.filter((x, i, a) => x.k && !QUIET.has(x.k) && a.findIndex((y) => y.k === x.k) === i).slice(0, 2); /* cùng một hình thì chỉ ghi số đầu: hai thanh kiếm cạnh nhau không ai biết số nào là gì */ return o.length ? `<span class="card__bf">${o.map((x) => `<span class="bi" data-ic="${x.k}" style="--c:${TOKENS[x.k][1]}"><span class="bi__v">${icon(x.k)}<b>${esc(x.n)}</b></span></span>`).join('')}</span>` : ''; };
/** Trước → sau khi lên một bậc: cùng câu chính, số nào đổi thì ghi cả hai, rồi câu mới mở ở bậc sau. */
const zip = (a, b) => (a && b && a.length === b.length ? b.map((x, j) => { const y = a[j]; return x.k && y.k === x.k && y.n !== x.n ? { ...x, n: `${y.n} → ${x.n}` } : x; }) : b);
export function partUp(it, to, mark) {
  const p = PART[it.id], z = zip(lines(it.id, 0, val(p, it.tier), it.tier), lines(it.id, 0, val(p, to), to)), pk = p.perks[to], l = lines(it.id, to, val(p, to), to);
  return (z ? draw(z, true) : `<p class="detail__text">${mark(describe(p, to))}</p>`) + (pk ? `<ul class="tl"><li class="t${to}"><span class="pip"></span>${l ? draw(l) : `<span>${mark(pk.text)}</span>`}</li></ul>` : '');
}
/** Bí kíp: câu ngắn, chưa có thì câu đầy đủ. */
export function trBrief(s, mark, big) { const { t, tier, id } = trOf(s), b = TR_BRIEF[id]?.[0]; return b ? line(b, Object.fromEntries(Object.entries(t.v || {}).map(([k, a]) => [k, a[tier]])), big) : mark(trText(s)); }
/** Bí kíp nói gọn cho mặt thẻ: một ý, tối đa bốn chữ. Lấy hiệu ứng đầu tiên trong câu nên đổi số trong dữ liệu là đổi theo; điều kiện và phần còn lại đọc ở hộp xem. */
const SHORT = { lock: ['+', ' khoá'], dmg: ['Gây ', ' sát thương'], push: ['Đẩy mạnh ', ''], atk: ['Đòn mạnh ', ''], 'spin!': ['Ít hao quay ', ''], spin: ['Hồi ', ' sức quay'], crit: ['Chí mạng +', ''], stun: ['Choáng ', ' giây'], shield: ['+', ' Giáp'], 'shield!': ['Giáp bằng ', ' khoá'], drain: ['Hút ', ' sức quay'], evade: ['Né ', ''], rage: ['+', ' Nộ'], haste: ['Hồi nhanh ', ''], burn: ['Gây ', ' Cháy'], 'burn!': ['Cháy đau hơn ', ''], poison: ['Gây ', ' Độc'], 'poison!': ['Độc nhiều hơn ', ''], charge: ['Nạp ', ' điện'], heal: ['Hồi ', ' khoá'], freeze: ['Đóng băng ', ' giây'], slow: ['Địch chậm ', ''], again: ['Đánh theo ', ''] };
export function trShort(s) {
  const { t, tier, id } = trOf(s), v = Object.fromEntries(Object.entries(t.v || {}).map(([k, a]) => [k, a[tier]])), say = TR_SHORT[id]; if (say) return `<span class="bl"><u>${esc(fillText(say, v))}</u></span>`;
  const m = (TR_BRIEF[id]?.[0] || '').match(/<([a-z]+)(!?) ([^>]+)>/); if (!m || !(m[1] in SHORT)) return `<span class="bl"><u>${esc(t.name)}</u></span>`; const n = parse(m[0], v)[0].n, w = SHORT[m[1] + m[2]] || SHORT[m[1]], sec = m[1] === 'haste' && !/%$/.test(n) ? ' giây' : w[1];
  return `<span class="bl"><span class="bi" style="--c:${TOKENS[m[1]][1]}"><span class="bi__v">${icon(m[1])}<u>${w[0]}${esc(n)}${sec}</u></span></span></span>`;
}
export const hasBrief = (id) => !!BRIEF[id];
/** Câu giải nghĩa khi chạm một biểu tượng. */
export const explain = (k) => (TOKENS[k] ? `<b>${TOKENS[k][2]}:</b> ${TOKENS[k][3]}` : '');
export { describe, perksOf };
