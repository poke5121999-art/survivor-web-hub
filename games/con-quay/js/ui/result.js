// Bảng kết quả trận: phán quyết và lý do bên trái, món nào làm được gì bên phải. Khung đứng yên khi đổi mặt nên nút Tiếp tục không chạy dưới ngón tay.
import { BEASTS, RIVAL } from '../data/beasts.js';
import { PART, nameOf } from '../data/parts.js';
import { trOf } from '../data/training.js';
import { COMBOS } from '../data/combos.js';
import { ICON, esc, art, thumb } from './widgets.js';
import { icon } from './brief.js';
import { play } from '../audio.js';

/** Vì sao trận dừng: [bên mất là bạn, bên mất là người khác]. */
const HOW = { burst: ['Khoá của bạn bị phá', 'Khoá bị phá'], out: ['Bạn bị hất khỏi sân', 'Bị hất khỏi sân'], spin: ['Bạn hết sức quay', 'Hết sức quay'], time: ['Hết giờ, bạn yếu hơn', 'Hết giờ, yếu hơn'] };
export const howLine = (res, name, mine) => `${mine ? HOW[res.how][0] : `${esc(name)}: ${HOW[res.how][1].toLowerCase()}`} sau ${Math.max(1, Math.round(res.time))} giây.`;
/** Hai con quay cùng ngã một lúc: nói thẳng vì sao bên này được tính thắng. Luật so khoá cộng sức quay còn lại (match.js check). */
export const tie = ([a, b]) => `${a.st === b.st ? { burst: 'Cùng vỡ khoá', out: 'Cùng văng', stop: 'Cùng hết sức' }[a.st] : 'Cùng ngã'}. Sức còn lại: bạn ${a.k}%, địch ${b.k}%.`;
/** Thua vì đâu và nên đổi gì: so số thật của trận vừa rồi, mỗi lần một lời khuyên. a, b: khoá hai bên lúc vào trận. */
export function why(res, a, b) {
  const my = res.total?.[0] ?? 0, his = res.total?.[1] ?? 0;
  return res.how === 'out' ? 'Thêm món nặng để khó bị hất.' : res.how === 'spin' ? 'Xếp món cho cân để quay lâu hơn.' : a < b * 0.8 ? `Khoá ${a}, địch ${b}. Thêm món cho Giáp, hồi khoá.` : my < his * 0.8 ? 'Đòn yếu hơn. Ghép món để lên bậc.' : 'Thua sát nút. Thử đổi chỗ các món.';
}
/** Một phần thưởng đếm lên từ 0: { ic, to, from = 0, pre = '+', post = '', bad, snd }. */
const gain = (g) => (g.text ? `<span class="gain ${g.bad ? 'bad' : ''}">${g.ic}<b>${g.text}</b></span>` : `<span class="gain ${g.bad ? 'bad' : ''} ${g.big ? 'gain--big' : ''}" data-from="${g.from || 0}" data-to="${g.to}" data-pre="${g.pre ?? '+'}" data-snd="${g.snd || ''}">${g.ic}<b>${g.pre ?? '+'}${g.to}</b>${g.post ? `<small>${g.post}</small>` : ''}</span>`);
/** Khung kết quả. cls: win hay lose. */
export const resultBox = ({ cls, title, line, tip = '', gains = [], btns, res, me, foe }) => `<div class="vd vd--${cls}"><h2>${title}</h2><p class="vd__l">${line}</p>${left(res)}${tip ? `<p class="vd__tip">${tip}</p>` : ''}${gains.length ? `<div class="gains" data-n="${gains.length}">${gains.map(gain).join('')}</div>` : ''}<div class="row">${btns}</div></div>${report(res, me, foe)}`;
/** Lúc trận dừng mỗi bên còn bao nhiêu khoá và sức quay: hai thanh đối đầu, nhìn là biết thua vì cái nào và sát nút hay cách xa. */
const left = ({ end: e }) => (e ? `<div class="left">${[['lock', ICON.lock], ['spin', icon('spin')]].map(([k, ic]) => `<b>${Math.round(e[0][k] * 100)}%</b><u class="l0"><i style="--w:${e[0][k].toFixed(3)}"></i></u>${ic}<u class="l1"><i style="--w:${e[1][k].toFixed(3)}"></i></u><b>${Math.round(e[1][k] * 100)}%</b>`).join('')}</div>` : '');
/** Chia chiều cao bảng kể cho đủ số dòng nguyên: không dòng nào bị cắt ngang ở mép dưới, còn dòng dư thì vuốt lên xem. */
function fitRows(box) {
  const v = box.querySelector('.recap'), r = v?.querySelector('.report:not([style*=none])'), H = r?.clientHeight; if (!H) return; const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), room = H - 1.625 * rem;
  for (const x of v.querySelectorAll('.report')) { const all = +x.style.getPropertyValue('--n'), n = Math.min(all, Math.floor(room / (2.375 * rem))); const rh = Math.floor(Math.min(3.375 * rem, room / n - 0.25 * rem)); x.style.setProperty('--rh', rh + 'px'); if (n < all) { x.style.maxHeight = Math.ceil(1.625 * rem + n * (rh + 0.25 * rem)) + 'px'; x.classList.add('is-more'); } }
}
/** Diễn phần thưởng: từng ô nảy lên rồi đếm. Chạm vào bảng thì hiện đủ ngay. */
export function tally(box, still) {
  fitRows(box);
  const l = [...box.querySelectorAll('.gain')]; if (still || !l.length) return; let skip = false; box.addEventListener('pointerdown', () => { skip = true; }, { once: true });
  l.forEach((e, i) => {
    const b = e.querySelector('b'), to = +e.dataset.to, from = +e.dataset.from, pre = e.dataset.pre || '', num = e.dataset.to != null, at = 380 + i * 260; if (!e.closest('.vd--win')) b.style.minWidth = b.offsetWidth + 'px'; if (num) b.textContent = pre + from;
    e.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.16)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: at, fill: 'backwards', easing: 'ease-out' });
    if (!num) return; const n = Math.abs(to - from), dur = Math.min(620, 160 + n * 45); let last = from, t0 = 0;
    const step = () => { if (!e.isConnected) return; const k = skip ? 1 : Math.min(1, (performance.now() - t0) / dur), v = Math.round(from + (to - from) * k); if (v !== last) { b.textContent = pre + v; last = v; if (!skip) play('ui_snap', { vol: 0.45, rate: 1 + 0.5 * k }); } if (k < 1) setTimeout(step, 45); else { if (e.dataset.snd) play(e.dataset.snd, { vol: 0.6 }); b.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], 220); } };
    setTimeout(() => { t0 = performance.now(); step(); }, skip ? 0 : at + 180);
  });
}

// ───── bảng kể, ba mặt: sát thương; giáp và vá; số lần ra đòn
const SUM = { burn: ['Cháy', 'k-lua', 'burn'], poison: ['Độc', 'k-doc', 'poison'], ult: ['Chiêu cuối', 'k-gio', 'ult'], other: ['Khắc thế, phản đòn', '', 'struck'], core: ['Va chạm thường', '', 'clash'] };
export function report(res, me, foe) {
  const V = [['dmg', 'Sát thương', 'dmg'], ['guard', 'Đỡ và hồi khoá', 'shield'], ['shots', 'Số đòn', 'fire']];
  return `<div class="recap" data-v="dmg"><div class="seg" role="tablist">${V.map(([k, n, i]) => `<button role="tab" data-rv="${k}">${icon(i)}<span>${n}</span></button>`).join('')}</div>${dmgView(res, me, foe)}${sideView('guard', res, me, foe)}${sideView('shots', res, me, foe)}</div>`;
}
/** Tên và hình của một nguồn, dòng nào cũng có hình. */
function source(p, spec) {
  const pic = (src) => `<img src="${src}" alt="">`, face = () => pic(spec.rival ? art(RIVAL[spec.rival].art) : art('emblem-' + (spec.core === 'thep' ? 'neutral' : spec.core)));
  if (PART[p.id]) return [pic(thumb({ id: p.id, tier: p.tier || 0 })), nameOf(p.id, p.tier || 0), ''];
  if (p.id === 'passive') return [face(), BEASTS[spec.core]?.passiveName || 'Linh thú', '']; if (p.id === 'rival') return [face(), RIVAL[spec.rival]?.trickName || 'Tuyệt chiêu riêng', ''];
  if (p.heal) return [icon('heal'), p.id === 'core' ? 'Linh thú' : 'Tự hồi khoá', '']; if (SUM[p.id]) return [icon(SUM[p.id][2]), SUM[p.id][0], SUM[p.id][1]];
  if (p.id.startsWith('tr-')) return [icon('grow'), trOf(p.id.slice(3)).t?.name || 'Bí kíp', '']; return [icon('fire'), COMBOS.find((k) => 'kb-' + k.id === p.id)?.name || p.id, ''];
}
/** Dấu của món đã lên bậc (viên nhỏ theo bậc) và đã tôi luyện (+n). */
const grown = (p, l) => { const plus = l.find((r) => r.id === p.id && (r.tier || 0) === (p.tier || 0))?.plus; return p.tier || plus ? `<em class="tp t${p.tier || 0}">${p.tier ? '<u></u>'.repeat(p.tier + 1) : ''}${plus ? `+${plus}` : ''}</em>` : ''; };
const row = (p, spec, i, bars, n, tail = '') => { const [pic, name, cls] = source(p, spec); return `<div class="rep ${cls}" style="--i:${i}"><span>${pic}${esc(name)}${tail}</span>${bars}<b>${n}</b></div>`; };
const bar = (w, x = 0, c = '') => `<i class="${c}" style="--w:${w.toFixed(3)};--x:${x.toFixed(3)}"></i>`;
const head = (name, what, n) => `<h4>${esc(name)} <small>${what} ${n}</small></h4>`;
function sideView(kind, res, me, foe) {
  const g = kind === 'guard', L = res[kind] || [[], []], v = (p) => (g ? p.arm + p.fix : p.n), max = Math.max(1, ...L.flat().map(v));
  const col = (l, spec) => `<div>${head(spec.name, g ? 'đỡ và hồi' : 'ra', l.reduce((a, p) => a + v(p), 0))}${l.slice(0, 7).map((p, i) => row(g ? { ...p, heal: 1 } : p, spec, i, g ? bar(p.arm / max, 0, 'r-arm') + bar(p.fix / max, p.arm / max, 'r-fix') : bar(Math.max(0.04, p.n / max)), v(p))).join('') || '<p class="none">Không có</p>'}</div>`;
  return `<div class="report" data-r="${kind}" style="--n:${Math.min(7, Math.max(3, L[0].length, L[1].length))}">${col(L[0], me)}${col(L[1], foe)}</div>`;
}
function dmgView(res, me, foe) {
  const spec = [me, foe], worn = (s) => (spec[s].ring || []).flatMap((r) => [r, ...(r.in || [])]), max = Math.max(1, ...res.parts.flat().map((p) => p.dmg));
  /** Mọi nguồn sát thương xếp chung, lớn nhất đứng đầu, dù là món, cháy, độc, chiêu cuối hay nội tại linh thú. Món phụ trợ không gây sát thương thì không có mặt ở đây. */
  const src = (l, s) => l.flatMap((p) => { if (p.id !== 'core' || !res.base) return [p]; const b = Math.round(Math.min(p.dmg, res.base[s])); return [{ ...p, dmg: b }, { id: 'passive', dmg: p.dmg - b }]; }).filter((p) => p.dmg > 0).sort((a, b) => b.dmg - a.dmg);
  const col = (l0, s) => { const l = src(l0, s), rest = l.slice(7).reduce((a, p) => a + p.dmg, 0); return `<div>${head(spec[s].name, 'gây', res.total?.[s] ?? 0)}${l.slice(0, 7).map((p, i) => row(p, spec[s], i, bar(Math.max(0.04, p.dmg / max)), p.dmg, PART[p.id] ? grown(p, worn(s)) : '')).join('') || '<p class="none">Không có</p>'}${rest ? `<p class="none">Còn lại ${rest}</p>` : ''}</div>`; };
  return `<div class="report" data-r="dmg" style="--n:${Math.min(8, Math.max(3, ...res.parts.map((l, s) => src(l, s).length)))}">${col(res.parts[0], 0)}${col(res.parts[1], 1)}</div>`;
}
/** Hình các món (hoặc địa chỉ tranh) sắp hiện ở màn xưởng: dựng trước lúc bảng kết quả còn mở, để đóng bảng là xưởng hiện ngay. */
export async function warm(list) { for (const x of list) { if (typeof x !== 'string' && !PART[x?.id]) continue; await new Promise((ok) => setTimeout(ok, 40)); const i = new Image(); i.src = typeof x === 'string' ? x : thumb({ id: x.id, tier: x.tier || 0 }); (warm.keep ||= []).push(i); if (warm.keep.length > 8) warm.keep.shift(); i.decode().catch(() => {}); } }
export { ICON };
