// Mảnh giao diện dùng lại: icon, thẻ part, tờ chi tiết, bánh xe part (vòng sáu cung + bốn khe thân), chữ mô tả.
import { termsIn } from '../data/terms.js';
import { isSource } from '../data/words.js';
import { gloss } from './gloss.js';
import { partBrief, partUp, partChips, partSay, partFull, icon, hasBrief, TOKENS } from './brief.js';
import { PART, ELEMENTS, TIERS, fmt, nameOf, sockets, TAGS } from '../data/parts.js';
import { CHARMS, charmText, COMBOS } from '../data/combos.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { homeOf, sellOf, questsOf } from '../run/run.js';
import { bit } from './say.js';

export const V = new URL(import.meta.url).search;
export const art = (n) => new URL(`../../art/${n}.webp`, import.meta.url).href + V;
/** Mặt của một địch trong khung tròn: tranh của nó, nắp chai của trận đầu cũng có tranh riêng. */
export const faceOf = (f) => art(RIVAL[f?.rival]?.art || (f?.look === 'nap-keng' ? 'enc-rival-bottle-cap' : 'emblem-' + (f?.core && f.core !== 'thep' ? f.core : 'neutral')));
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
import { MOD_MASS } from '../sim/shape.js';
const I = (d, o = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${o}>${d}</svg>`;
export const ICON = {
  chest: I('<path d="M3 10a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v1H3z" fill="#c07a3a"/><path d="M3 12h18v7a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 19z" fill="#9a5c28"/><path d="M6.500 5.200v15.300M17.500 5.200v15.300" stroke="#ffc53d" stroke-width="1.800"/><rect x="10" y="9.800" width="4" height="4.800" rx=".8" fill="#ffc53d"/>'),
  up: I('<path d="M12 20V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  hand: I('<path d="M9 21c-2-1.500-4-4.500-4.800-6.300-.6-1.400 1-2.300 2-1.300L8 15V5.500a1.500 1.500 0 0 1 3 0V11l5.500 1.200c1.500.300 2.300 1.300 2.100 2.800L17.800 21z" fill="#fff" stroke="#0a0e16" stroke-width="1.400" stroke-linejoin="round"/>'),
  gold: I('<circle cx="12" cy="12" r="10" fill="#b8741a"/><circle cx="12" cy="12" r="8.2" fill="#ffc53d"/><rect x="8.6" y="8.6" width="6.8" height="6.8" rx=".8" fill="#8a4f0c"/>'),
  prestige: I('<path d="M12 21C5.500 16.500 2 13 2 8.600A5.300 5.300 0 0 1 12 6a5.300 5.300 0 0 1 10 2.600C22 13 18.500 16.500 12 21z" fill="#ff5f7e"/><path d="M6 8.500A2.300 2.300 0 0 1 8.300 6.400" fill="none" stroke="#ffd0da" stroke-width="1.800" stroke-linecap="round"/>'),
  hammer: I('<path d="M6 3.500h9l4.500 4v3.500H16V9.500H6z" fill="currentColor"/><path d="M10.500 9.500V21" stroke="currentColor" stroke-width="3.200" stroke-linecap="round"/>'),
  shut: I('<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M6 6l12 12" stroke="currentColor" stroke-width="2.200"/>'),
  win: I('<path d="M6 3h12v5a6 6 0 0 1-12 0z" fill="#ffc53d"/><path d="M6 5H3c0 4 1.500 5.500 4 5.800M18 5h3c0 4-1.500 5.500-4 5.800" fill="none" stroke="#ffc53d" stroke-width="1.800"/><path d="M10.500 13.500h3V17h2.500v3h-8v-3h2.500z" fill="#d18e1c"/>'),
  lock: I('<rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7.500a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.200"/>'),
  swords: I('<path d="M4 3l9.500 9.500-2 2L3 5V3zM20 3l-9.500 9.500 2 2L21 5V3z" fill="currentColor"/><path d="M6.500 13.500l4 4M17.500 13.500l-4 4M5 19l3-3M19 19l-3-3" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>'),
  stall: I('<path d="M3 9l2-5h14l2 5z" fill="currentColor"/><path d="M5 11v9h14v-9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 20v-5h6v5" fill="currentColor"/>'),
  crown: I('<path d="M3 18l-1-11 5.500 4L12 4l4.500 7L22 7l-1 11z" fill="currentColor"/>'),
  sound: I('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.500a5 5 0 0 1 0 7M18.500 6a8.500 8.500 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'),
  mute: I('<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.500 9.500l5 5M21.500 9.500l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  dice: I('<path d="M20 12a8 8 0 1 1-2.600-5.900" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/><path d="M21 3v5h-5z" fill="currentColor"/>'),
  menu: I('<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'),
  shield: I('<path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z" fill="currentColor"/>'),
  bolt: I('<path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor"/>'),
  flame: I('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.500C9.500 8 10 5 12 2z" fill="currentColor"/>'),
  back: I('<path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
  gauge: I('<path d="M5 20V12M12 20V4M19 20V9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  link: I('<path d="M9 12h6M8 7H6.500a5 5 0 0 0 0 10H8M16 7h1.500a5 5 0 0 1 0 10H16" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'),
  eye: I('<path d="M2 12s3.800-6.500 10-6.500S22 12 22 12s-3.800 6.500-10 6.500S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.200"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'),
  info: I('<circle cx="12" cy="12" r="9.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.200v.1" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'),
  next: I('<path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
  thang: I('<path d="M12 3v16M6.500 13.500L12 19l5.500-5.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
  nghieng: I('<path d="M5 6c9 0 12 4 12.500 12M12.500 14l5 4.500L21 13" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
  bo: I('<path d="M4 17C5 8 9 4 13 4c4 0 5 4 5 13M13.500 13l4.500 5 4-5.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
  x: I('<path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/>'),
};
/** Con quay huy chương: đồng, bạc, vàng cho 4, 7, 10 trận thắng. 0 là khung trống. */
export const medalOf = (wins) => (wins >= 10 ? 3 : wins >= 7 ? 2 : wins >= 4 ? 1 : 0);
export const MEDAL = ['Chưa có', 'Con quay đồng', 'Con quay bạc', 'Con quay vàng'];
export const medal = (n, cls = '') => `<img class="medal m${n} ${cls}" src="${art('top-' + n)}" alt="${MEDAL[n]}" decoding="sync">`;
export const SLOT_NAME = { ring: 'Vòng', disk: 'Đĩa nặng', joint: 'Khớp', tip: 'Mũi', launcher: 'Bệ phóng', bag: 'Đồ Rương' };
export const elName = (el) => ELEMENTS[el].name;

/** Chữ trong dữ liệu còn gọi món là "part": mọi chỗ in ra màn đều đi qua đây. Không đụng thuộc tính kiểu data-part. */
export const mon = (h) => !isSource() ? String(h) : String(h).replace(/(?<![\w-])part(?![\w=-])/g, 'món').replace(/(?<![\w-])Part(?![\w=-])/g, 'Món').replace(/(?<![\w-])PART(?![\w=-])/g, 'MÓN').replace(/món món/g, 'món');
let thumbOf = () => '';
export const setThumbs = (fn) => { thumbOf = fn; };
export const thumb = (it) => thumbOf(it.id, it.tier);

/** Dòng giải nghĩa các từ khoá có trong chữ. */
export const terms = (s, max) => { const l = termsIn(s, max); return l.length ? `<p class="terms">${l.map(([, n, t]) => `<b>${n}:</b> ${t}`).join('<br>')}</p>` : ''; };
/** Dấu cỡ cung: vòng sáu cung, món chiếm mấy cung thì sáng mấy cung. */
const ARC = Array.from({ length: 6 }, (_, i) => { const f = (d) => `${(12 + 8.5 * Math.cos(d * Math.PI / 180)).toFixed(2)} ${(12 + 8.5 * Math.sin(d * Math.PI / 180)).toFixed(2)}`; return `M${f(i * 60 - 85)}A8.5 8.5 0 0 1 ${f(i * 60 - 35)}`; });
export const arcs = (n) => `<svg class="arcg" viewBox="0 0 24 24" aria-hidden="true">${ARC.map((d, i) => `<path${i < n ? ' class="on"' : ''} d="${d}"/>`).join('')}</svg>`;
/** Tên ngắn của chỗ lắp, vừa trong nhãn nhỏ. */
export const SLOT_SHORT = { ring: 'Vòng', disk: 'Đĩa', joint: 'Khớp', tip: 'Mũi', launcher: 'Phóng', bag: 'Rương' };
/** Thẻ part. Mỗi thông tin một chỗ cố định: cỡ (trên trái), giá (trên phải), cờ (chân hình, mỗi thẻ một cờ), tên (dưới hình), bậc (viền và chấm). attrs: chuỗi data-* để kéo hoặc bấm. */
/** Tên chia đẹp nhất thành hai dòng thì dòng dài mấy chữ cái: thẻ hẹp nhìn số này để biết có đủ chỗ cho tên không. */
const half = (s) => { const w = s.split(' '); let b = s.length; for (let i = 1; i < w.length; i++) b = Math.min(b, Math.max(w.slice(0, i).join(' ').length, w.slice(i).join(' ').length)); return b; };
/** Giải nhỏ in đúng một con số trên thẻ (SỨC tăng thêm); null là in như trò chơi đầy đủ. */
let plain = null; export const setPlain = (fn) => { plain = fn; };
export function card(it, { cost, sale = 0, old = 0, attrs = '', sold = false, poor = false, twin = false, small = false, guest = '', own = false, no = '', span = '', foe = false, hot = false } = {}) {
  const p = PART[it.id], nm = esc(nameOf(it.id, it.tier)), sell = own ? sellOf(it) : 0, so = no !== '' ? sockets(it.id) : 0, ins = it.in || [];
  if (sold) return '<div class="card card--sold" aria-hidden="true"></div>';
  const flag = twin || small || own ? null : p.src ? ['is-rare', p.src === 'legend' ? '★' : icon('skull')] : guest ? ['is-guest', `<img src="${art('emblem-' + guest)}" alt="Hàng của linh thú khác">`] : null, slot = no === '' && p.slot !== 'ring' ? `<span class="card__flag is-slot">${icon(p.slot)}</span>` : '';
  return `<button class="card t${it.tier} el-${p.el}${p.slot === 'ring' && p.size > 1 ? ' szw sz' + p.size : ''}${small ? ' card--small' : ''}${poor ? ' is-poor' : ''}${own ? ' is-own' : ''}" ${attrs}${span ? ` style="${span}"` : ''} aria-label="${nm}, bậc ${TIERS[it.tier]}, ${p.slot === 'ring' ? p.size + ' cung' : SLOT_NAME[p.slot]}${it.charm ? ', ' + CHARMS[it.charm].name : ''}${cost != null ? `, giá ${cost} vàng${old > cost ? `, giảm từ ${old}` : ''}` : ''}${sell ? `, bán được ${sell} vàng` : ''}"${small ? ` title="${nm}"` : ''}>
    <span class="card__pic"><img src="${thumb(it)}" alt="" draggable="false"><span class="card__flags">${slot}${flag ? `<span class="card__flag ${flag[0]}">${flag[1]}</span>` : ''}</span>${twin ? `<span class="card__up" title="Mua là lên bậc">${UP}</span>` : ''}${small || twin || foe ? '' : `<span class="card__m">${hot ? `<i class="hot" title="Đủ vàng để tôi luyện">${ICON.hammer}</i>` : ''}${questBadge(it)}</span>`}</span>
    ${no !== '' ? `<span class="card__no">${no}</span>` : p.slot === 'ring' ? `<span class="card__size">${arcs(p.size)}</span>` : ''}${cost != null ? `<span class="card__cost${sale ? ' is-sale' : ''}">${old > cost ? `<s>${old}</s>` : ''}${cost}</span>` : ''}${sell ? `<span class="card__sell">+${sell}</span>` : ''}${it.charm ? `<i class="card__charm el-${CHARMS[it.charm].el}"></i>` : ''}${so ? `<span class="holes">${Array.from({ length: so }, (_, i) => `<i class="hole ${ins[i] ? '' : 'free'}" data-hole="${it.uid}">${ins[i] ? `<img src="${thumb(ins[i])}" alt="">` : ''}</i>`).join('')}</span>` : ''}
    ${small ? '' : plain ? plain(it) : partChips(it)}<b class="card__name ${nm.length > 18 ? 'n3' : nm.length > 15 ? 'n2' : ''}${half(nm) > 13 ? ' n5' : half(nm) > 11 ? ' n4' : ''}"><span>${nm}</span></b><span class="card__tier">${'<i></i>'.repeat(it.tier + 1)}</span></button>`;
}
/** Nhiệm vụ trên thẻ: nhánh đi xa nhất, số đếm được trên số cần, nền đầy dần. */
const questBadge = (it) => { const l = questsOf(it); if (!l.length) return ''; const q = l.reduce((a, b) => (b.k / b.n > a.k / a.n ? b : a)); return `<span class="qb${q.k ? '' : ' is-0'}" style="--q:${Math.round(q.k / q.n * 100)}%" aria-label="Nhiệm vụ ${q.k} trên ${q.n}">${q.k}/${q.n}</span>`; };
/** Thưởng của một nhánh: hình món sẽ hoá thành, hoặc biểu tượng và số. */
export const giftBits = (g = {}, w) => ['tier', 'grow', 'val', 'charm', 'gold', 'xp', 'lock'].filter((k) => g[k]).map((k) => (k === 'charm' ? `<span class="bi qch el-${CHARMS[g.charm]?.el}" title="${CHARMS[g.charm]?.name || ''}"><span class="bi__v"><i class="gem"></i>${icon(CHARMS[g.charm]?.el)}${w === '' ? '' : `<u>${CHARMS[g.charm]?.name || ''}</u>`}</span></span>` : bit({ tier: 'up', val: 'sell' }[k] || k, '+' + g[k], w))).join('');
/** Phần thưởng của một nhiệm vụ, nói bằng chữ. Bùa mới sẽ đè bùa đang dán thì báo trước. */
const questGift = (q, it) => {
  if (q.to && PART[q.to]) return `<button class="quest__to" data-info="${q.to}" data-tier="${it.tier}"><img src="${thumb({ id: q.to, tier: it.tier })}" alt=""><span>Thành <i class="nm">${esc(nameOf(q.to, it.tier))}</i></span></button>`;
  const g = q.gift || {}, c = CHARMS[g.charm], l = [];
  if (c) l.push(`<span class="quest__ch el-${c.el}"><i class="gem"></i><i class="nm">${c.name}</i></span>${it.charm ? `<em>${it.charm === g.charm ? 'đã có' : `thay bùa ${icon(CHARMS[it.charm].el)}`}</em>` : ''}`);
  if (g.tier) l.push(it.tier < 3 ? `Lên ${g.tier} bậc` : 'Tôi luyện +1'); if (g.gold) l.push(`+${g.gold} vàng`); if (g.xp) l.push(`+${g.xp} kinh nghiệm`); if (g.lock) l.push(`+${g.lock} khoá tối đa`); if (g.grow) l.push(`Mạnh thêm ${g.grow}`); if (g.val) l.push(`Giá bán +${g.val} vàng`);
  return `<span class="quest__g">${l.map((x) => `<span>${x}</span>`).join('')}</span>`;
};
/** Mỗi nhiệm vụ một dòng riêng: việc phải làm, đếm tới đâu, được gì. Xong một cái là hết cái kia. */
const questRows = (it) => { const l = questsOf(it).sort((a, b) => b.k / b.n - a.k / a.n); return l.length ? `<div class="quests">${l.map((q) => `<div class="quest" style="--q:${Math.round(q.k / q.n * 100)}%"><span class="quest__do">${esc(q.text)}</span><b>${q.k}/${q.n}</b><span class="quest__rw"><i>${ARROW}</i>${questGift(q, it)}</span></div>`).join('')}</div>` : ''; };
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Vòng sáu cung trải phẳng. Món vắt qua cung 6 và cung 1 thì phần lớn hơn là thẻ thật, phần còn lại là mẩu nối ở đầu kia. `mine`: vòng của người chơi (có giá bán, cầm được). */
export function strip(ring, { open = 6, mine = false, at0 = [], hot = () => false } = {}) {
  const o = Array(6).fill(0); for (const r of ring) for (let i = 0; i < PART[r.id].size; i++) o[(r.at + i) % 6] = 1;
  const cells = o.map((v, i) => `<div class="cell ${i >= open ? 'cell--lock' : ''}" data-cell="${i}" style="grid-column:${i + 1}" ${mine ? `aria-label="Cung ${i + 1}${i >= open ? `, mở ở cấp ${at0[i]}` : v ? '' : ' còn trống'}"` : ''}>${i >= open ? `${ICON.lock}<em class="lvb">Cấp ${at0[i]}</em>` : v ? '' : `<b>${i + 1}</b>`}</div>`).join('');
  const cards = ring.map((r) => {
    const n = PART[r.id].size, over = Math.max(0, r.at + n - 6), head = n - over, big = over > head ? [1, over] : [r.at + 1, head], at = mine ? `data-uid="${r.uid}"` : `data-info="${r.id}" data-tier="${r.tier}"`, C = (cls, sp, no) => card(r, { own: mine, foe: !mine, hot: hot(r), no, attrs: at, span: `grid-column:${sp[0]}/span ${sp[1]}` }).replace('class="card ', `class="card ${cls} `);
    if (!over) return C('', big, r.at + 1); const small = over > head ? [r.at + 1, head] : [1, over];
    return C(over > head ? 'cut-l' : 'cut-r', big, over > head ? 1 : r.at + 1) + `<button class="card stub szw ${over > head ? 'cut-r' : 'cut-l'} t${r.tier} el-${PART[r.id].el}" ${at} style="grid-column:${small[0]}/span ${small[1]}" aria-label="Phần nối của ${esc(nameOf(r.id, r.tier))}"><span class="card__pic"><img src="${thumb(r)}" alt="" draggable="false"></span><span class="card__no">${small[0]}</span></button>`;
  }).join('');
  return `<div class="strip__in${open === 6 ? ' is-round' : ''}">${cells}${cards}</div>`;
}
/** Ô lựa chọn ở hàng trên: hình (tranh, món 3D hoặc huy hiệu men), tên một dòng, một dòng nói được gì. Chạm lần đầu để xem, chạm lần nữa để chọn. */
export const tile = (attr, { el = '', img = '', k = '', n, x = '', c = '', cls = '' }) => `<button class="tile ${el ? 'el-' + el : ''} ${cls}" ${attr}><img src="${img}" alt="" draggable="false" decoding="sync"><span class="tile__b"><b>${n}</b>${x ? `<small>${x}</small>` : ''}</span>${k ? `<span class="tile__k">${k}</span>` : ''}${c}</button>`;
/** Huy hiệu men của một thẻ trong TOKENS (thêm 'legend'): thứ gì không có tranh riêng thì dùng cái này. */
export const em = (k) => art('em-' + k);

/** Ô thưởng: hình to bên trái là đúng thứ sẽ nhận, một tên, một dòng số. */
export const rtile = (attr, { pic, n, x = '', el = '', t = -1, cls = '' }) => `<button class="tile tile--rw ${el ? 'el-' + el : ''} ${t >= 0 ? 't' + t : ''} ${cls}" ${attr}><span class="rwp">${pic}</span><span class="tile__b"><b>${n}</b>${x ? `<small>${x}</small>` : ''}</span></button>`;
/** Một mẩu tin nhỏ trong tờ món, chạm vào thì giải thích bằng một câu. */
export const fact = (html, exp = '', cls = '') => `<span class="fact ${cls}"${exp ? ` data-exp="${esc(exp)}"` : ''}>${html}</span>`;
/** Tờ món. Chạm một lần là đủ hiểu: tên, bậc, hệ, cỡ bằng chữ; một câu nói nó làm gì; nghĩa của từ người chơi chưa quen; mẩu tin cho lúc này. Nút i chỉ mở thêm chi tiết. */
export function detail(it, { actions = '', facts = '', tweak = '', own = false, up = null, lead = '' } = {}) {
  const p = PART[it.id], kb = COMBOS.filter((k) => k.need.flat().includes(it.id)), so = sockets(it.id), ins = it.in || [], ch = it.charm && CHARMS[it.charm];
  const other = (k) => (k.need[0] === it.id ? [k.need[1]].flat() : [k.need[0]].flat()).filter((x) => PART[x]).slice(0, 3).map((x) => PART[x].name).join(' hoặc ');
  const kg = p.mass ? fmt(Math.round(p.mass * MOD_MASS[it.mod || 0] * 10) / 10) : 0, home = !p.src && !p.starter && homeOf(p), more = [p.tags.length && `<b>Nhóm:</b> ${p.tags.map((t) => TAGS[t]).join(', ')}`, kg && `<b>Nặng:</b> ${kg}${it.mod ? (it.mod > 0 ? ', đã đắp chì' : ', đã khoan lỗ') : ''}`, home && `<b>Hàng nhà:</b> ${BEASTS[home].name}`].filter(Boolean).join('. ');
  const holes = ins.length >= so ? `Đang khảm ${ins.length} món` : `Khảm được ${so - ins.length} món nhỏ`, F = facts + (ch ? fact(`<i class="gem"></i><i class="nm">${ch.name}</i>`, `${ch.name}: ${charmText(it.charm, p.size, it.tier)}`, 'el-' + ch.el) : '') + (it.plus ? fact(`Tôi luyện +${it.plus * 12}%`, `Tôi luyện ${it.plus}/5: ra đòn mạnh hơn ${it.plus * 12}% so với số ghi trên.`, 'up') : '') + (it.grow ? fact(`Đã mạnh thêm ${fmt(it.grow)}`, 'Số này đã cộng vào món, giữ tới hết lượt.') : '') + (so && own ? fact(`${ins.map((q) => `<img src="${thumb(q)}" alt="">`).join('')}${holes}`, `${ins.length} trên ${so} lỗ khảm. Thả món 1 cung lên món này để khảm.${own && ins.length ? ' Bấm dấu i ở góc để gỡ ra.' : ''}`, 'fact--kb') : ''), inl = ins.length ? `<div class="inls"><span>Đang khảm</span>${ins.map((q) => card(q, { small: true, attrs: own ? `data-uid="${q.uid}"` : `data-info="${q.id}" data-tier="${q.tier}"` })).join('')}</div>` : '';
  return `<div class="detail t${it.tier} el-${p.el}${hasBrief(it.id) ? '' : ' no-brief'}"><header class="dh"><span class="dh__pic"><img src="${thumb(it)}" alt=""></span><div><h3>${esc(nameOf(it.id, it.tier))}</h3>
    <p class="dh__meta"><span class="tier" data-exp="Bậc ${TIERS[it.tier]}."><span class="pips">${'<i></i>'.repeat(it.tier + 1)}</span>${TIERS[it.tier]}</span>${p.el in TOKENS ? `<span class="el" data-ic="${p.el}">${icon(p.el)}${elName(p.el)}</span>` : ''}<span data-exp="${p.slot === 'ring' ? `Chiếm ${p.size} cung trên vòng.` : SLOT_NAME[p.slot] + '.'}">${p.slot === 'ring' ? `${arcs(p.size)}${p.size} cung` : icon(p.slot) + SLOT_NAME[p.slot]}</span></p></div><button class="dh__i" data-more="1" aria-label="Đọc kỹ">${ICON.info}</button></header><div class="db">
    <div class="brief">${lead ? lead : up != null ? `<p class="upto t${up}">${TIERS[it.tier]} → <b>${TIERS[up]}</b></p>${partUp(it, up, mark)}` : partBrief(it, mark)}${lead ? '' : gloss(partSay(it.id, up ?? it.tier))}${F ? `<div class="facts">${F}</div>` : ''}</div>${up != null ? '' : questRows(it)}
    <div class="full">${inl}${tweak ? `<div class="tune">${tweak}</div>` : ''}${partFull(it, mark)}
    ${ch ? `<p class="el-${ch.el}"><b style="color:var(--el)">${ch.name}.</b> ${mark(charmText(it.charm, p.size, it.tier))}</p>` : ''}${it.plus ? `<p><b>Tôi luyện ${it.plus}/5.</b> Ra đòn mạnh hơn ${it.plus * 12}% so với số ghi trên.</p>` : ''}${terms(partSay(it.id, it.tier), 2)}
    ${kb.slice(0, 2).map((k) => `<p><b>Tuyệt kỹ ${k.name}:</b> đặt kề ${esc(other(k))}. ${mark(k.text)}</p>`).join('')}${so && !ins.length ? '<p><b>Khảm:</b> thả món 1 cung lên món này. Món đó ra đòn cùng, mạnh một nửa, không tốn cung.</p>' : ''}${more ? `<p>${more}.</p>` : ''}</div></div>
    <p class="say" role="status"></p>${actions ? `<footer class="detail__act">${actions}</footer>` : ''}</div>`;
}
/** Tô màu từ khoá để đọc lướt. */
export const mark = (s) => esc(s).replace(/((?:\d[\d,]* )?Độc)(?! Đắc| Cô| Hành)/g, '<i class="k-doc">$1</i>').replace(/([Đđ]óng băng)/g, '<i class="k-set">$1</i>').replace(/((?:\d[\d,]* )?Cháy)/g, '<i class="k-lua">$1</i>').replace(/(\d[\d,]* điện|Choáng)/g, '<i class="k-set">$1</i>').replace(/(\d[\d,]* Giáp|Giáp)/g, '<i class="k-dat">$1</i>').replace(/(hút [\d,]+%(?: sức quay)?)/g, '<i class="k-am">$1</i>').replace(/(\d[\d,]*%? sát thương)/g, '<i class="k-dmg">$1</i>');
export const sellText = (it) => { const g = sellOf(it); return g ? `Bán ${ICON.gold}${g}` : ''; };

const P2 = (r, a, c = 60) => [c + r * Math.cos(a), c + r * Math.sin(a)];
const arc = (r0, r1, a0, a1) => { const [x0, y0] = P2(r1, a0), [x1, y1] = P2(r1, a1), [x2, y2] = P2(r0, a1), [x3, y3] = P2(r0, a0), L = a1 - a0 > Math.PI ? 1 : 0; return `M${x0} ${y0}A${r1} ${r1} 0 ${L} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${L} 0 ${x3} ${y3}Z`; };
/** Bánh xe part của một con quay. Cung nằm đúng hướng như trên mô hình 3D. */
export function wheel(spec) {
  const S = Math.PI / 3; let seg = '', img = ''; const used = Array(6).fill(false);
  for (const r of spec.ring || []) {
    const p = PART[r.id], a0 = r.at * S + 0.035, a1 = (r.at + p.size) * S - 0.035, m = (a0 + a1) / 2, [x, y] = P2(43, m); for (let i = 0; i < p.size; i++) used[(r.at + i) % 6] = true;
    seg += `<g class="seg el-${p.el} t${r.tier}" data-seg="${r.at}"><path class="seg__bg" d="${arc(27, 58, a0, a1)}"/><path class="seg__cd" pathLength="1" d="M${P2(57, a0)}A57 57 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${P2(57, a1)}"/></g>`;
    img += `<img class="wheel__pic" data-pic="${r.at}" src="${thumb(r)}" alt="" style="left:${x / 1.2}%;top:${y / 1.2}%">`; (r.in || []).forEach((q, k) => { const [u, w] = P2(56, m + (k - (r.in.length - 1) / 2) * 0.42); img += `<img class="wheel__in" src="${thumb(q)}" alt="" style="left:${u / 1.2}%;top:${w / 1.2}%">`; });
  }
  used.forEach((u, i) => { if (!u) seg += `<path class="seg__none" d="${arc(27, 58, i * S + 0.035, (i + 1) * S - 0.035)}"/>`; });
  const body = ['disk', 'joint', 'tip', 'launcher'].map((z) => (spec[z] && PART[spec[z].id] ? `<span class="wheel__body t${spec[z].tier}" data-body="${z}" title="${esc(PART[spec[z].id].name)}"><img src="${thumb(spec[z])}" alt=""></span>` : '')).join('');
  const c = spec.rival ? art(RIVAL[spec.rival].art) : art('emblem-' + (BEASTS[spec.core] && spec.core !== 'thep' ? spec.core : 'neutral'));
  return `<div class="wheel"><svg viewBox="0 0 120 120">${seg}</svg>${img}<img class="wheel__core" src="${c}" alt=""></div><div class="wheel__bodies">${body}</div>`;
}
