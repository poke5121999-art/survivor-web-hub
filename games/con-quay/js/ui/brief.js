// Dòng ngắn của món và bí kíp: "khi nào › ra gì" bằng biểu tượng và số. Cú pháp ở docs/BRIEF.md, chữ ở js/data/brief/.
// Biểu tượng một bộ: khung 24, nét 2,4, đầu tròn. Khi nào thì xám nhạt; ra gì thì mang màu của hiệu ứng; hệ là đĩa màu; nhóm là ô viền.
import { BRIEF, TR_BRIEF } from '../data/brief/index.js';
import { PART, val, describe, perksOf } from '../data/parts.js';
import { TERMS } from '../data/terms.js';
import { trOf, trText } from '../data/training.js';

const P = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`, F = (d) => `<path d="${d}" fill="currentColor"/>`, C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" ${f ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2.4"'}/>`;
const SW = 'M19.5 3l-9.700 9.700M20.500 2.500l-.500 5-8 8-3-3 8-8zM6 13l5 5M7.700 16.300L3.500 20.500', LOCK = 'M6 11h12v9H6z';
const cell = (l, m, r) => ['M2.500 8h5v8h-5z', 'M9.500 7h5v10h-5z', 'M16.500 8h5v8h-5z'].map((d, i) => ([l, m, r][i] ? F(d) + P(d) : `<g opacity=".45">${P(d)}</g>`)).join('');
/** thẻ: [hình, màu, tên ngắn dưới hình, câu giải nghĩa]. Câu giải nghĩa của từ khoá lấy ở js/data/terms.js. */
const term = (n) => { const t = TERMS.find((x) => x[1] === n); return t ? t[2] : ''; };
const W = '#cfd8e8';
export const TOKENS = {
  hit: [F('M12 1.500l2.400 6.300 6.300-2.200-3.500 5.700 5.300 4-6.600.500.300 6.700-4.700-4.700L6.500 22l.800-6.300L1 14l5.700-3.300L4 4.700l6 2.300z'), W, 'Đánh trúng', 'món này chạm trúng đối thủ.'],
  struck: [P('M21 3l-9 9M12 6v6h6') + F('M3 13h8v8H3z') + P('M3 13h8v8H3z'), W, 'Bị đánh', 'đối thủ đánh vào cung này.'],
  clash: [C(6.5, 14, 4.500, 1) + C(17.5, 14, 4.500, 1) + P('M12 3v4M8 4l1.500 3M16 4l-1.500 3'), W, 'Mỗi cú va', 'hai con quay chạm nhau.'],
  cd: [C(12, 13.500, 7.500) + P('M12 9.500v4l2.500 2M9.500 2.500h5M12 2.500V6'), W, 'Hồi chiêu', 'cứ bấy nhiêu giây lại ra một lần.'],
  start: [P('M6 3v18') + F('M6 4h13l-3.500 4.500L19 13H6z') + P('M6 4h13l-3.500 4.500L19 13H6z'), W, 'Vào trận', 'ngay khi trận bắt đầu.'],
  heavy: [F('M7 9h10l3.500 11h-17z') + P('M7 9h10l3.500 11h-17z') + C(12, 5.500, 2.500), W, 'Cú nặng', 'cú va mạnh, có dồn lực.'],
  wall: [P('M20 3v18M3 12h11M10 7.500l4.500 4.500L10 16.500'), W, 'Đập thành', 'đối thủ đập vào thành sân hoặc rơi xuống.'],
  ult: [F('M12 1.500l2.600 7.900 7.900 2.600-7.900 2.600L12 22.500l-2.600-7.900L1.500 12l7.900-2.600z'), W, 'Chiêu cuối', 'linh thú tung chiêu cuối.'],
  low: [P('M8 11V7.500a4 4 0 0 1 8 0V11M6 11h12v9H6z') + F('M6 16h12v4H6z'), W, 'Khoá thấp', 'khoá của bạn còn dưới mức này.'],
  fire: [F('M4 12h7v8H4z') + P('M4 12h7v8H4zM14.500 9.500L20 4M15 14h6M11 7V2.500'), W, 'Món khác ra đòn', 'một món khác trên vòng vừa ra đòn.'],
  win: [F('M7 3h10v6a5 5 0 0 1-10 0z') + P('M7 5H3.500c0 3.500 1.200 5 3.500 5M17 5h3.500c0 3.500-1.200 5-3.500 5M12 14v4M8 20.500h8'), W, 'Thắng trận', 'sau mỗi trận thắng.'],
  day: [C(12, 12, 4.500, 1) + P('M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M5 19l1.700-1.700M17.300 6.700L19 5'), W, 'Mỗi sáng', 'đầu mỗi ngày mới.'],
  sell: [C(9, 14, 6.500) + P('M9 11.500v5M18 10V3M14.800 6L18 2.800 21.200 6'), W, 'Khi bán', 'lúc bạn bán món này.'],
  buy: [C(9, 14, 6.500) + P('M9 11.500v5M18 3v7M14.800 7L18 10.200 21.200 7'), W, 'Khi mua', 'lúc bạn mua món này.'],
  if: [P('M12 2.500L21.500 12 12 21.500 2.500 12z') + P('M8.500 12l2.500 2.500 4.500-5'), W, 'Điều kiện', 'chỉ có tác dụng khi đúng điều này.'],

  dmg: [P(SW), '#ff8a7c', 'Sát thương', 'trừ thẳng vào khoá của đối thủ.'],
  burn: [F('M12 1.500c1 4.200 6.500 6.300 6.500 12.700a6.500 6.500 0 0 1-13 0c0-2.200 1-3.800 2.200-5 .300 1.700 1.100 2.500 2.200 2.700C9.300 8.300 9.800 4.800 12 1.500z'), '#ff9a55', 'Nung', term('Nung')],
  poison: [F('M12 2c3.500 4.700 6.500 8 6.500 12.200a6.500 6.500 0 0 1-13 0C5.500 10 8.500 6.700 12 2z'), '#a4ea58', 'Độc', term('Độc')],
  charge: [F('M13.500 1.500L4 13.500h6.500l-1.500 9L19.500 9.800H13z'), '#6fcaff', 'Tích điện', term('Tích điện')],
  shield: [F('M12 1.800l8.500 3.200v6.300c0 5.300-3.700 9.300-8.500 11-4.800-1.700-8.500-5.700-8.500-11V5z'), '#f5cb74', 'Giáp', term('Giáp')],
  heal: [F('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'), '#5fe0a0', 'Vá', term('Vá')],
  lock: [F(LOCK) + P(LOCK + 'M8 11V7.500a4 4 0 0 1 8 0V11'), '#7cc8ff', 'Khoá tối đa', 'máu tối đa của con quay.'],
  spin: [P('M20 12a8 8 0 1 1-2.500-5.800M20.500 2.500V7H16'), '#5fe0a0', 'Sức quay', 'sức quay của bạn. Cạn là đổ.'],
  drain: [P('M4 12a8 8 0 1 0 2.500-5.800M3.500 2.500V7H8') + P('M12 9v6M9.500 12.800L12 15.300l2.500-2.500'), '#d7a3ff', 'Hút quay', 'lấy bớt sức quay của đối thủ.'],
  rage: [P('M6 3c1 6-1 12-2.500 18M13 3c1 6-1 12-2.500 18M20 3c1 6-1 12-2.500 18'), '#ffab5c', 'Nộ', term('Nộ')],
  stun: [F('M12 4l1.800 4.400 4.700.300-3.600 3 1.200 4.600-4.100-2.500-4.100 2.500 1.200-4.600-3.600-3 4.700-.300z') + P('M3 19c5 3.200 13 3.200 18 0'), '#ffe27a', 'Choáng', term('Choáng')],
  freeze: [P('M12 2v20M3.500 7l17 10M20.500 7l-17 10M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500'), '#a9e6ff', 'Đóng băng', term('Đóng băng')],
  slow: [P('M5 5l7 6 7-6M5 13l7 6 7-6'), '#c3b2ef', 'Chậm', 'đối thủ chạy chậm lại.'],
  push: [P('M3.500 4v16M8 12h12M15 7l5 5-5 5'), '#6fe3c4', 'Đẩy', 'xô đối thủ ra xa, dễ văng sân.'],
  pull: [P('M5 4v8a7 7 0 0 0 14 0V4M5 8h4M15 8h4M9 4v8a3 3 0 0 0 6 0V4'), '#6fe3c4', 'Kéo', 'hút đối thủ lại gần.'],
  crit: [C(12, 12, 7) + P('M12 1.500V7M12 17v5.500M1.500 12H7M17 12h5.500') + C(12, 12, 1.500, 1), '#ffd95c', 'Chí mạng', term('Chí mạng')],
  evade: [P('M3 19c1-8 5-12 12-12M11 3l4.500 4L11 11') + `<g opacity=".55">${P('M12 20c.500-3.500 2.500-5.500 6-6')}</g>`, '#bfe3ff', 'Né', 'đòn đánh tới bị trượt.'],
  haste: [P('M4 5l7 7-7 7M12 5l7 7-7 7'), '#6fe3c4', 'Hồi nhanh', 'món ra đòn mau hơn.'],
  again: [P('M4 11a8 8 0 0 1 14-4.500M18.500 2.500V7H14M20 13a8 8 0 0 1-14 4.500M5.500 21.500V17H10'), '#ffe27a', 'Thêm lần nữa', 'món ra đòn thêm một lần.'],
  grow: [P('M12 21V9M7 13l5-5 5 5M5 4h14'), '#a4ea58', 'Lớn dần', 'mạnh thêm theo thời gian, giữ luôn.'],
  gold: ['<circle cx="12" cy="12" r="10" fill="#b8741a"/><circle cx="12" cy="12" r="8.200" fill="#ffc53d"/><path d="M8.600 8.600h6.800v6.800H8.600z" fill="#8a4f0c"/>', '#ffc640', 'Vàng', 'tiền để mua món.'],
  xp: [F('M12 2l3 6.500 7 .800-5.200 4.700 1.500 7L12 17.500 5.700 21l1.500-7L2 9.300l7-.800z'), '#9fd0ff', 'Kinh nghiệm', 'đủ thì lên cấp.'],
  atk: [`<g transform="translate(-1.500 0)">${P('M16.500 5l-8.200 8.200M17.500 4l-.500 4.500-6.500 6.500-2.800-2.800L14 5.500zM5 12.500l5 5M6.800 15.700L3 19.500')}</g>` + P('M19.500 21v-7.500M16.500 16l3-3 3 3'), '#ffb199', 'Đòn mạnh hơn', 'mọi sát thương của món được cộng thêm.'],
  weak: [`<g transform="translate(-1.500 0)">${P('M16.500 5l-8.200 8.200M17.500 4l-.500 4.500-6.500 6.500-2.800-2.800L14 5.500zM5 12.500l5 5M6.800 15.700L3 19.500')}</g>` + P('M19.500 13v7.500M16.500 18l3 3 3-3'), '#c3b2ef', 'Đối thủ yếu đi', 'đòn của đối thủ nhẹ hơn.'],

  left: [cell(1, 0, 0), W, 'Bên trái', 'món ở cung bên trái.'], right: [cell(0, 0, 1), W, 'Bên phải', 'món ở cung bên phải.'], adj: [cell(1, 0, 1), W, 'Món kề', 'hai món sát bên.'], self: [cell(0, 1, 0), W, 'Món này', 'chính món này.'],
  opp: [`<g opacity=".45">${C(12, 12, 7.500)}</g>` + C(4.500, 12, 3.500, 1) + C(19.500, 12, 3.500, 1), W, 'Đối diện', 'cung nằm đối diện qua tâm.'],
  all: [`<g stroke-dasharray="6.400 3.200">${C(12, 12, 8.500)}</g>`, W, 'Cả vòng', 'mọi món trên vòng.'],
};
const G2 = '#e9d3a0';
Object.assign(TOKENS, {
  life: [F('M12 21C5.500 16.500 2 13 2 8.600A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10 2.600C22 13 18.500 16.500 12 21z'), '#ff7d97', 'Uy tín', 'mạng của lượt chơi. Hết là dừng.'], income: [C(9, 14, 6.500, 1) + P('M18 2v2M18 10v2M13 7h2M21 7h2M14.500 3.500l1.400 1.400M21.500 3.500l-1.400 1.400') + C(18, 7, 2, 1), G2, 'Thu nhập', 'vàng nhận thêm mỗi sáng.'],
  item: [P('M5 4h14v16H5z') + P('M9.500 9.500a2.500 2.500 0 1 1 3.300 2.400c-.600.200-.800.700-.800 1.400') + C(12, 16.500, .600, 1), W, 'Món', 'một món cho con quay.'], skill: [P('M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a3 3 0 0 1-3-3V5') + P('M9 8h6M9 12h6M9 16h3'), '#d7a3ff', 'Bí kíp', 'có tác dụng tới hết lượt.'],
  dice: [P('M4 4h16v16H4z') + C(8.500, 8.500, 1.200, 1) + C(15.500, 15.500, 1.200, 1) + C(12, 12, 1.200, 1), W, 'May rủi', 'tuỳ vận may.'], up: [P('M12 20V5M5 12l7-7 7 7'), '#55d998', 'Lên bậc', 'món cao hơn một bậc.'], swap: [P('M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4'), W, 'Đổi', 'đưa một món, nhận món khác.'], charm: [F('M12 2l7 10-7 10-7-10z'), '#9fd8ff', 'Bùa', 'dán lên một món cho nó thêm sức.'],
  disk: [C(12, 12, 9.500) + C(12, 12, 4) + C(12, 12, .800, 1), W, 'Đĩa', 'chỗ lắp ở thân con quay.'], joint: [F('M9 3h6v5h5v8h-5v5H9v-5H4V8h5z'), W, 'Khớp', 'chỗ lắp ở thân con quay.'], tip: [F('M5 4h14v5l-5.500 5L12 22l-1.500-8L5 9z'), W, 'Mũi', 'chỗ lắp ở thân con quay.'], launcher: [P('M3 12h9M12 5v14M12 5l8 7-8 7z'), W, 'Bệ phóng', 'chỗ lắp ở thân con quay.'], bag: [P('M3.500 11a4.500 4.500 0 0 1 4.500-5h8a4.500 4.500 0 0 1 4.500 5v8.500h-17zM3.500 12h17') + F('M10 10.500h4v5h-4z'), W, 'Đồ rương', 'để trong kho là có tác dụng.'],
  skull: [F('M12 2a8.500 8.500 0 0 0-8.500 8.500c0 3 1.500 5.300 3.500 6.500V21h10v-4c2-1.200 3.500-3.500 3.500-6.500A8.500 8.500 0 0 0 12 2zM8.700 13.500a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6.600 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z'), '#ff8a7c', 'Độ khó', 'càng nhiều sọ càng khó.'],
  scale: [P('M12 3v18M7 21h10M4 7h16M4 7l-2.500 7h5zM20 7l-2.500 7h5z'), W, 'Cân bằng', 'món nặng dồn một bên thì quay lắc.'],
});
const disc = (name, color, d) => [`<circle cx="12" cy="12" r="11" fill="${color}"/><g style="color:#0a0e16" transform="translate(5.400 5.400) scale(.55)">${d}</g>`, color, name, `món hệ ${name}.`];
Object.assign(TOKENS, { lua: disc('Lửa', '#ff7a33', TOKENS.burn[0]), set: disc('Sét', '#45bdff', TOKENS.charge[0]), doc: disc('Độc', '#93e23f', TOKENS.poison[0]), gio: disc('Gió', '#3fe0b0', P('M2 8h12a3.500 3.500 0 1 0-3.500-3.500M2 13h17a3.500 3.500 0 1 1-3.500 3.500M2 18h7')), dat: disc('Đất', '#e8b04a', F('M1 20L9 5l5 8 2.500-3.500L23 20z')), am: disc('Ám', '#c07bff', F('M17.500 16.500A9.500 9.500 0 1 1 11 2a8 8 0 0 0 6.500 14.500z')), thep: disc('Thép', '#b9c6d6', F('M12 1l10 5.500v11L12 23 2 17.500v-11zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z')) });
const tag = (name, d) => [`<rect x="1.200" y="1.200" width="21.600" height="21.600" rx="5" fill="none" stroke="currentColor" stroke-width="1.800"/><g transform="translate(4.600 4.600) scale(.62)">${d}</g>`, W, name, `món thuộc nhóm ${name}.`];
Object.assign(TOKENS, { thu: tag('Thú', C(5, 10, 2.200, 1) + C(9.500, 5, 2.200, 1) + C(14.500, 5, 2.200, 1) + C(19, 10, 2.200, 1) + F('M12 11c4 0 6 4 6 6.500S16 21 12 21s-6-1-6-3.500S8 11 12 11z')), may: tag('Máy', C(12, 12, 5) + P('M12 1.500V6M12 18v4.500M1.500 12H6M18 12h4.500M4.500 4.500L8 8M16 16l3.500 3.500M4.500 19.500L8 16M16 8l3.500-3.500')), no: tag('Nổ', C(10, 14.500, 7.500, 1) + P('M15.500 9L19 5.500M19 5.500l3-3M19 5.500V2M19 5.500h3.500')), luoi: tag('Lưỡi', F('M2 21C4 10 11 3 22 2c-1 9-6 14-13 15z') + P('M2 22l6-6')), nhac: tag('Nhạc', C(7, 18, 3.500, 1) + C(18, 16, 3.500, 1) + P('M10.500 18V5l11-2.500V16')), co: tag('Cổ Vật', F('M7 2h10l-2 4c5 3 5 11 0 16H9C4 17 4 9 9 6z')), an: tag('Đồ Ăn', F('M2 11h20c0 6-4 10-10 10S2 17 2 11z') + P('M8 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4')) });

TOKENS.struckall = [TOKENS.struck[0], W, 'Bị đánh', 'đối thủ đánh trúng con quay, ở cung nào cũng tính.']; // bí kíp, khớp, mũi, đĩa không nằm ở cung nào
const WHEN = new Set('hit struck struckall clash cd start heavy wall ult low fire win day sell buy if'.split(' ')), PLACE = new Set('left right adj opp self all lua set gio dat am thep doc thu may no luoi nhac co an'.split(' '));
/** Số trong dòng ngắn: từ 3 trở lên lấy số nguyên, nhỏ hơn thì giữ một số lẻ, bỏ ",0". Giây và phần trăm dưới 10 luôn giữ một số lẻ vì lệch nửa đơn vị là khác hẳn. */
export const short = (n, fine) => String(Math.abs(n) >= (fine ? 10 : 3) ? Math.round(n) : Math.round(n * 10) / 10).replace('.', ',');
const SEC = new Set(['cd', 'stun', 'freeze', 'haste']), fill = (s, v, fine) => s.replace(/\{(\w+)(?:\*(\d+))?\}(%?)/g, (_, k, m, pc) => (v[k] == null ? k : short(v[k] * (m || 1), fine || pc)) + pc);
const unit = (k, x) => (!x ? '' : k === 'cd' || k === 'stun' || k === 'freeze' ? (/\d$/.test(x) ? x + 's' : x) : k === 'low' ? (/%$/.test(x) ? x : x + '%') : k === 'clash' ? x + ' cú' : x);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TOKENS[k][0]}</svg>`;
const parse = (s, v, whole) => s.split('|').map((l) => { if (whole || /con quay <struck/i.test(l)) l = l.replace(/<struck/g, '<struckall'); const o = []; let i = 0; for (const m of l.matchAll(/<([a-z]+)(?: ([^>]*))?>/g)) { const t = fill(l.slice(i, m.index), v).trim(); if (t) o.push({ t }); if (m[1] === 'if') o.push({ t: o.length ? 'nếu' : 'Nếu', m: 1 }); else if (TOKENS[m[1]]) o.push({ k: m[1], n: unit(m[1], fill(m[2] || '', v, SEC.has(m[1])).trim()) }); i = m.index + m[0].length; } const t = fill(l.slice(i), v).trim(); if (t) o.push({ t }); return o; });
const say = (o) => o.map((x) => x.t || `${TOKENS[x.k][2]}${x.n ? ' ' + x.n : ''}`).join(' ');
/** Lời của từng thẻ khi đứng giữa câu. Vị trí ghép với nhóm: "món Nổ kề bên". */
const SAYW = { hit: 'đánh trúng', struck: 'bị đánh', struckall: 'bị đánh', clash: 'va chạm', cd: 'mỗi lượt', start: 'vào trận', heavy: 'cú nặng', wall: 'đối thủ đập thành', ult: 'tung chiêu cuối', low: 'khoá thấp', fire: 'ra đòn', win: 'thắng trận', day: 'mỗi sáng', sell: 'khi bán', buy: 'khi mua', dmg: 'sát thương', lock: 'khoá', spin: 'sức quay', drain: 'hút sức quay', slow: 'làm chậm', push: 'đẩy', pull: 'kéo', evade: 'né', haste: 'hồi nhanh', again: 'thêm một lần', grow: 'lớn dần', gold: 'vàng', xp: 'kinh nghiệm', atk: 'đòn mạnh hơn', weak: 'đòn địch yếu đi', crit: 'chí mạng', life: 'uy tín', item: 'món', skill: 'bí kíp', charm: 'bùa', up: 'lên bậc', disk: 'đĩa', joint: 'khớp', tip: 'mũi', launcher: 'bệ phóng', bag: 'đồ rương', all: 'cả vòng', self: 'món này' };
const EFF = new Set('burn poison charge shield heal rage stun freeze'.split(' '));
const COUNT = { hit: 'lần đánh trúng', struck: 'lần bị đánh', struckall: 'lần bị đánh', clash: 'cú va', heavy: 'cú nặng', fire: 'lần ra đòn', wall: 'lần địch đập thành', day: 'ngày', win: 'trận thắng', buy: 'lần mua' };
const POS = { left: 'bên trái', right: 'bên phải', adj: 'kề bên', opp: 'đối diện' }, KIN = new Set('lua set gio dat am thep doc thu may no luoi nhac co an'.split(' '));
const cap = (t) => t.replace(/^(\s*)(\p{L})/u, (_, a, b) => a + b.toUpperCase());
/** Dòng có chữ: gom thành câu đọc được; thẻ nào có số thì giữ hình kèm số. */
function sentence(o) {
  const out = []; const word = (t, x) => out.push({ w: t, x });
  for (let i = 0; i < o.length; i++) {
    const x = o[i], next = o[i + 1], prev = o[i - 1];
    if (x.t) { let t = x.t; if (prev?.k === 'wall') t = t.replace(/^đập thành/, ''); if (prev && WHEN.has(prev.k)) t = t.replace(/^(thứ|đầu)(?= )/, 'lần $1').replace(/^lần đầu tiên/, 'lần đầu'); if (prev && !/[.]$/.test(prev.t || '')) t = t.replace(/^(Có|Một|Món|Thêm|Mỗi|Còn|Nếu)(?= )/, (m) => m.toLowerCase()); if (t) out.push({ t }); continue; }
    if (x.n && x.k !== 'cd' && x.k !== 'low' && x.k !== 'clash') { out.push({ ic: x }); continue; }
    if (x.k === 'struck' && !x.n && next?.k === 'self') { word('cung này bị đánh', x); i++; }
    else if (x.k === 'cd' && x.n) { word(`mỗi ${x.n.replace(/s$/, ' giây')}`, x); }
    else if (x.k === 'low' && x.n) word(`khoá dưới ${x.n}`, x);
    else if (x.k === 'clash' && x.n) word(`mỗi ${x.n} va`, x);
    else if (POS[x.k]) { const kin = []; let j = i + 1; while (o[j] && KIN.has(o[j].k)) kin.push(TOKENS[o[j++].k][2]); const empty = /^(để )?trống/.test(o[j]?.t || ''); word(`${/(^|\s)(cung|món)$/i.test(prev?.t || '') ? '' : empty ? 'cung ' : 'món '}${kin.length ? kin.join(', ') + ' ' : ''}${POS[x.k]}`, x); i = j - 1; }
    else if (KIN.has(x.k)) word(/món$/.test(prev?.t || '') ? TOKENS[x.k][2] : `món ${TOKENS[x.k][2]}`, x);
    else if (x.k === 'fire' && next && KIN.has(next.k)) { word(`món ${TOKENS[next.k][2]} khác ra đòn`, x); i++; }
    else if (x.k === 'fire') word(prev && (POS[prev.k] || KIN.has(prev.k) || (prev.t && !/[.:;,]$/.test(prev.t))) ? 'ra đòn' : 'món khác ra đòn', x);
    else if (x.k === 'slow' && /(địch|nó|đang|còn)$/i.test(prev?.t || '')) word('chậm', x);
    else if (x.k === 'low' && /^dưới /.test(next?.t || '')) { word('khoá ' + next.t.replace(/^(dưới [^ :,]+).*$/s, '$1'), x); const rest = next.t.replace(/^dưới [^ :,]+/, '').trim(); if (rest) out.push({ t: rest }); i++; continue; }
    else if (x.k === 'atk' && /^gấp/.test(next?.t || '')) word('đòn mạnh', x);
    else if (x.k === 'haste' && /^xong/.test(next?.t || '')) word('hồi', x);
    else if (x.k === 'buy' && /^(món|đồ ăn)/i.test(next?.t || '')) { word('mua', x); continue; }
    else if (COUNT[x.k] && /(^|\s)(cứ|mỗi|đủ|hai|ba|bốn|năm|\d+)$/i.test(prev?.t || '')) { word(COUNT[x.k], x); continue; }
    else word(SAYW[x.k] || TOKENS[x.k][2], x);
    const n2 = o[i + 1]; if (WHEN.has(x.k) && n2 && !(n2.t && /^([,:.;]|thứ|đầu|lần|\d+ lần|kế|xong|đập|của|hay|hoặc|và|cũng|được)/.test(n2.t))) out.push({ t: n2.k && !WHEN.has(n2.k) && !POS[n2.k] && !KIN.has(n2.k) ? ':' : ',' });
  }
  for (let i = 1; i < out.length; i++) if (/[.]$/.test(out[i - 1].t || '')) { if (out[i].w) out[i].w = cap(out[i].w); else if (out[i].t) out[i].t = cap(out[i].t); }
  for (let i = 0; i < out.length - 1; i++) {
    if (/:$/.test(out[i].t || '') && out[i + 1].w && WHEN.has(out[i + 1].x.k) && out[i + 2]?.t === ':') out[i].t = out[i].t.slice(0, -1) + ',';
    if (out[i].w && out[i + 1].w && EFF.has(out[i].x.k) && EFF.has(out[i + 1].x.k)) out[i].w += ',';
  }
  const f = out[0]; if (f?.w) f.w = cap(f.w); else if (f?.t) f.t = cap(f.t);
  return out.map((y) => (y.ic ? `<span class="bi" data-ic="${y.ic.k}" style="--c:${TOKENS[y.ic.k][1]}"><span class="bi__v">${icon(y.ic.k)}<b>${esc(y.ic.n)}</b>${y.ic.x || ''}</span></span>` : y.w ? `<span class="bs" data-ic="${y.x.k}" style="--c:${WHEN.has(y.x.k) || PLACE.has(y.x.k) ? 'inherit' : TOKENS[y.x.k][1]}">${esc(y.w)}</span>` : (/^[,.:;]/.test(y.t) ? `<span class="bs bs--p">${y.t[0]}</span>${y.t.length > 1 ? ` <span class="bs">${esc(y.t.slice(1).trim())}</span>` : ''}` : `<span class="bs">${esc(y.t)}</span>`))).join(' ').replace(/ (<span class="bs bs--p">)/g, '$1');
}
const wordy = (o) => o.some((x) => WHEN.has(x.k)) || o.some((x) => x.t && /\p{L}/u.test(x.t)) || o.some((x) => x.k && !x.n && (POS[x.k] || KIN.has(x.k) || x.k === 'fire'));
/** Vẽ một dòng đã tách. big: dòng chính, mỗi biểu tượng có tên ngắn bên dưới. */
export const draw = (o, big) => wordy(o) ? `<span class="bl bl--say${big ? ' bl--say1' : ''}" aria-label="${esc(say(o))}"><span>${sentence(o)}</span></span>` : `<span class="bl${big ? ' bl--big' : ''}" aria-label="${esc(say(o))}">${o.map((x, i) => (x.t ? `<span class="bl__t${x.m ? ' muted' : /^[,.:;]/.test(x.t) ? ' bl__p' : ''}">${esc(x.t)}</span>` : `<span class="bi${WHEN.has(x.k) ? ' bi--w' : ''}" data-ic="${x.k}" style="--c:${TOKENS[x.k][1]}"><span class="bi__v">${icon(x.k)}${x.n ? `<b>${esc(x.n)}</b>` : ''}${x.x || ''}</span>${big ? `<small>${TOKENS[x.k][2]}</small>` : ''}</span>`) + (x.k && WHEN.has(x.k) && o[i + 1]?.k && !WHEN.has(o[i + 1].k) ? '<i class="bl__a" aria-hidden="true"></i>' : '')).join('')}</span>`;
const lines = (id, i, v) => (BRIEF[id]?.[i] ? parse(BRIEF[id][i], v, PART[id].slot !== 'ring') : null);
/** Khối đọc nhanh của món: dòng chính to, mỗi đời một dòng nhỏ kèm chấm bậc. Món chưa có dòng ngắn thì trả câu đầy đủ đã tô màu. */
export function partBrief(it, mark) {
  const p = PART[it.id], v = val(p, it.tier), main = lines(it.id, 0, v), pk = [1, 2, 3].filter((i) => i <= it.tier && p.perks[i]);
  const tiers = pk.map((i) => { const l = main && lines(it.id, i, v); return `<li class="t${i}"><span class="pip"></span>${l ? draw(l.flat()) : `<span>${mark(p.perks[i].text)}</span>`}</li>`; }).join('');
  return (main ? main.map((o) => draw(o, true)).join('') : `<p class="detail__text">${mark(describe(p, it.tier))}</p>`) + (tiers ? `<ul class="tl">${tiers}</ul>` : '');
}
/** Dòng chính cỡ nhỏ, cho nơi liệt kê nhiều món. */
export const partLine = (it) => { const l = lines(it.id, 0, val(PART[it.id], it.tier)); return l ? draw(l[0]) : ''; };
/** Một, hai kết quả đầu có số, cho mặt thẻ. */
export const partChips = (it, was) => { let l = lines(it.id, 0, val(PART[it.id], it.tier)); if (was != null) l = zip(lines(it.id, 0, val(PART[it.id], was)), l); if (!l) return ''; const o = l.flat().filter((x) => x.k && x.n && !WHEN.has(x.k) && !PLACE.has(x.k)).slice(0, 2); return o.length ? `<span class="card__bf">${o.map((x) => `<span class="bi" style="--c:${TOKENS[x.k][1]}"><span class="bi__v">${icon(x.k)}<b>${esc(x.n)}</b></span></span>`).join('')}</span>` : ''; };
/** Trước → sau khi lên một bậc: cùng dòng chính, số nào đổi thì ghi cả hai, rồi dòng mới mở ở bậc sau. */
const zip = (a, b) => (a && b && a.length === b.length ? b.map((l, i) => l.map((x, j) => { const y = a[i][j]; return x.k && y?.k === x.k && y.n !== x.n && x.n ? { ...x, n: `${y.n} → ${x.n}` } : x; })) : b);
export function partUp(it, to, mark) {
  const p = PART[it.id], a = lines(it.id, 0, val(p, it.tier)), b = lines(it.id, 0, val(p, to)), z = zip(a, b), pk = p.perks[to], l = lines(it.id, to, val(p, to));
  return (z ? z.map((o) => draw(o, true)).join('') : `<p class="detail__text">${mark(describe(p, to))}</p>`) + (pk ? `<ul class="tl"><li class="t${to}"><span class="pip"></span>${l ? draw(l.flat()) : `<span>${mark(pk.text)}</span>`}</li></ul>` : '');
}
/** Bí kíp: dòng ngắn, chưa có thì câu đầy đủ. */
export function trBrief(s, mark, big) { const { t, tier, id } = trOf(s), v = Object.fromEntries(Object.entries(t.v || {}).map(([k, a]) => [k, a[tier]])), b = TR_BRIEF[id]?.[0], l = b && parse(b, v, true); return l ? l.map((o) => draw(o, big)).join('') : mark(trText(s)); }
export const hasBrief = (id) => !!BRIEF[id];
/** Câu giải nghĩa khi chạm một biểu tượng. */
export const explain = (k) => (TOKENS[k] ? `<b>${TOKENS[k][2]}:</b> ${TOKENS[k][3]}` : '');
export { describe, perksOf };
