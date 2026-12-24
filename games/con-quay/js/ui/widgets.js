// Mảnh giao diện dùng lại: icon, thẻ part, bánh xe part (vòng sáu cung + bốn khe thân), chữ mô tả.
import { termsIn } from '../data/terms.js';
import { PART, ELEMENTS, TIERS, describe, fmt, nameOf, perksOf, sockets, TAGS } from '../data/parts.js';
import { CHARMS, charmText, COMBOS } from '../data/combos.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { homeOf, sellOf } from '../run/run.js';

export const V = new URL(import.meta.url).search;
export const art = (n) => new URL(`../../art/${n}.webp`, import.meta.url).href + V;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
import { MOD_MASS } from '../sim/shape.js';
const I = (d, o = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${o}>${d}</svg>`;
export const ICON = {
  gold: I('<circle cx="12" cy="12" r="10" fill="#b8741a"/><circle cx="12" cy="12" r="8.2" fill="#ffc53d"/><rect x="8.6" y="8.6" width="6.8" height="6.8" rx=".8" fill="#8a4f0c"/>'),
  prestige: I('<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.500C9.500 8 10 5 12 2z" fill="#ff5a3c"/><path d="M12 11c.6 2 2.600 2.600 2.600 5a2.600 2.600 0 0 1-5.200 0c0-1.600 1.400-2.600 2.600-5z" fill="#ffd27a"/>'),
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
  x: I('<path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/>'),
};
export const SLOT_NAME = { ring: 'Vòng', disk: 'Đĩa nặng', joint: 'Khớp', tip: 'Mũi', launcher: 'Bệ phóng', bag: 'Đồ Rương' };
export const elName = (el) => ELEMENTS[el].name;

let thumbOf = () => '';
export const setThumbs = (fn) => { thumbOf = fn; };
export const thumb = (it) => thumbOf(it.id, it.tier);

/** Dòng giải nghĩa các từ khoá có trong chữ. */
export const terms = (s, max) => { const l = termsIn(s, max); return l.length ? `<p class="terms">${l.map(([, n, t]) => `<b>${n}:</b> ${t}`).join('<br>')}</p>` : ''; };
/** Thẻ part. attrs: chuỗi data-* để kéo hoặc bấm. */
export function card(it, { cost, attrs = '', sold = false, poor = false, twin = false, small = false, guest = '' } = {}) {
  const p = PART[it.id];
  if (sold) return '<div class="card card--sold" aria-hidden="true"></div>';
  return `<button class="card t${it.tier} el-${p.el}${small ? ' card--small' : ''}${poor ? ' is-poor' : ''}" ${attrs} aria-label="${esc(nameOf(it.id, it.tier))}, bậc ${TIERS[it.tier]}${cost != null ? `, giá ${cost} vàng` : ''}">
    <span class="card__pips">${p.slot === 'ring' ? '<i></i>'.repeat(p.size) : `<em>${SLOT_NAME[p.slot]}</em>`}</span>
    <img src="${thumb(it)}" alt="" draggable="false"><b>${esc(nameOf(it.id, it.tier))}</b>${it.charm ? `<span class="card__charm el-${CHARMS[it.charm].el}">${CHARMS[it.charm].name.replace('Bùa ', '')}</span>` : ''}${guest ? `<span class="card__src card__src--guest">${guest}</span>` : ''}${p.src && !small ? `<span class="card__src">${p.src === 'legend' ? 'Huyền thoại' : 'Quái rớt'}</span>` : ''}
    ${cost != null ? `<span class="card__cost">${ICON.gold}${cost}</span>` : ''}${twin ? `<span class="card__twin">${twin === 'up' ? 'Lên đời' : 'Ghép'}</span>` : ''}</button>`;
}
export function detail(it, { actions = '', note = '' } = {}) {
  const p = PART[it.id], pk = perksOf(p, it.tier), nx = it.tier < 3 && p.perks[it.tier + 1], kb = COMBOS.filter((k) => k.need.flat().includes(it.id));
  const other = (k) => (k.need[0] === it.id ? [k.need[1]].flat() : [k.need[0]].flat()).filter((x) => PART[x]).map((x) => PART[x].name).join(', ');
  return `<div class="detail t${it.tier} el-${p.el}"><div class="detail__pic"><img src="${thumb(it)}" alt=""></div>
    <div class="detail__body"><h3>${esc(nameOf(it.id, it.tier))}</h3>
    <p class="detail__tags"><span class="tag tag--tier">${TIERS[it.tier]}</span><span class="tag tag--el">${elName(p.el)}</span>${!p.src && !p.starter && homeOf(p) ? `<span class="tag">Hàng nhà ${BEASTS[homeOf(p)].name}</span>` : ''}<span class="tag">${SLOT_NAME[p.slot]}${p.slot === 'ring' ? `, ${p.size} cung` : ''}</span>${p.tags.map((t) => `<span class="tag">${TAGS[t]}</span>`).join('')}${sockets(it.id) ? `<span class="tag">${it.in?.length || 0}/${sockets(it.id)} lỗ khảm</span>` : ''}${p.mass ? `<span class="tag">Nặng ${fmt(Math.round(p.mass * MOD_MASS[it.mod || 0] * 10) / 10)}${it.mod ? (it.mod > 0 ? ' (đắp chì)' : ' (khoan lỗ)') : ''}</span>` : ''}</p>
    <p class="detail__text">${mark(describe(p, it.tier))}${it.grow ? ` <i class="k-lua">Đã lớn thêm ${it.grow}.</i>` : ''}</p>
    ${pk.map((k) => `<p class="detail__perk">${mark(k.text)}</p>`).join('')}
    ${it.plus ? `<p class="detail__perk k-lua">Tôi luyện ${it.plus}/5: ra đòn mạnh hơn ${it.plus * 12}% so với số ghi trên.</p>` : ''}
    ${it.charm ? `<p class="detail__charm el-${CHARMS[it.charm].el}"><b>${CHARMS[it.charm].name}.</b> ${mark(charmText(it.charm, p.size, it.tier))}</p>` : ''}
    ${kb.length ? `<p class="detail__combo">${kb.map((k) => `<b>${k.name}</b> khi kề ${esc(other(k))}`).join('; ')}</p>` : ''}
    ${terms(describe(p, it.tier) + pk.map((k) => k.text).join(' '))}
    ${it.tier < 3 ? `<p class="detail__next"><b>Đời kế: ${esc(nameOf(it.id, it.tier + 1))}.</b> ${nx ? mark(nx.text) : mark(describe(p, it.tier + 1))}</p>` : ''}${note ? `<p class="detail__note">${note}</p>` : ''}
    <div class="detail__act">${actions}</div></div></div>`;
}
/** Tô màu từ khoá để đọc lướt. */
export const mark = (s) => esc(s).replace(/(Độc(?: \d[\d,]*)?)/g, '<i class="k-doc">$1</i>').replace(/([Đđ]óng băng)/g, '<i class="k-set">$1</i>').replace(/(Nung(?: \d[\d,]*)?)/g, '<i class="k-lua">$1</i>').replace(/(Tích điện(?: \d[\d,]*)?|Choáng)/g, '<i class="k-set">$1</i>').replace(/(\d[\d,]* Giáp|Giáp)/g, '<i class="k-dat">$1</i>').replace(/(hút [\d,]+%(?: sức quay)?)/g, '<i class="k-am">$1</i>').replace(/(gây (?:thêm )?\d[\d,]*)/g, '<i class="k-dmg">$1</i>');
export const sellText = (it) => { const g = sellOf(it); return g ? `Bán +${g}` : ''; };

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
