// Hành Trình nói rõ luật cho người mới: sau mỗi trận một câu vì sao thắng hay thua, chữ nhỏ ở chuyến đầu, vài câu dặn của ông từ, mỗi câu một lần.
import { T, nameIt } from './road-kit.js';
import { foeName } from './road-end.js';
import { LRun } from '../run/lrun.js';
import { typeOfVerb } from '../data/types.js';
import { PART } from '../data/parts.js';
import { verbOf } from '../data/verbs.js';
import { w as W, has } from '../data/words.js';
import { esc, thumb } from './widgets.js';
import { Tug } from './keo.js';

const VERBS = ['freeze', 'shield', 'cut', 'burn', 'poison', 'zap', 'ram'], or = (l) => l.map((v) => W('v_' + v)).join(` ${T('or')} `), cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Thắng: món làm được nhiều nhất và việc nó đã làm. Trả '' nếu trận vừa rồi không ghi chuyện (lượt lưu cũ). */
export function whyWon(J, w = J.run.s.wy) {
  if (!w?.won) return ''; const a = w.mine?.[0], b = w.mine?.[1]; if (!a) return `<p class="rm__why"><span><b>${T('won_body')}</b></span></p>`; const u = J.F.pics.get(a.id + '|' + a.tier) || thumb(a), k = 'won_' + (verbOf(a.id) || a.verb);
  return `<p class="rm__why"><img src="${u}" alt=""><span><b>${T(VERBS.includes(k.slice(4)) ? k : 'won_any', { it: nameIt(a) })}</b>${b ? `<small>${T('won_next', { it: nameIt(b) })}</small>` : ''}</span></p>${(w.bonds || []).filter((q) => q.times).slice(0, 2).map((q) => `<p class="rm__why is-bond"><span><b>${T('tb_did', { l: W('l_' + q.link), n: q.times, d: q.dmg })}${q.share >= 25 ? ` (${q.share}%)` : ''}</b></span></p>`).join('')}`;
}
/** Thua: vì đâu, và món gì trị được. Trùm có câu riêng (boss_<id>_counter); con khác thì theo loại nó sợ, bị đánh thẳng tay thì thêm Đỡ. */
export function whyLost(J, foe, w = J.run.s.wy) {
  if (!w || w.won || !w.cause || !foe) return ''; const c = w.cause, who = esc(foeName(foe)), k = c.k === 'main' ? 'lost_by_' + (has2('lost_by_' + c.verb) ? c.verb : 'ram') : 'lost_by_' + c.k, boss = bossHint(foe.rival), fear = LRun.fear(foe), l = VERBS.filter((v) => typeOfVerb(v) === fear).slice(0, 2); if (c.k === 'main' && ['cut', 'ram', 'zap'].includes(c.verb) && !l.includes('shield')) l.splice(1, 1, 'shield');
  const help = boss ? W(boss) : l.length ? T(l.length > 1 ? 'helps2' : 'helps1', { l: or(l) }) : ''; const h = w.his, f = 'fame_' + foe.rival, main = c.k === 'main' && FAME[foe.rival] && has2(f) && VERBS.includes(c.verb), q = w.near || {}; /* câu đầu: cái gì đánh bại mình, và nó có phải chiêu ai cũng sợ không; rồi số thật; rồi lúc bị vượt. Không có số nào được làm đẹp hơn thật */
  const top = main ? T(FAME[foe.rival] === c.verb ? 'lost_yes' : 'lost_not', { v: W('v_' + c.verb), f: T(f) }) : cap(T(k, { who, it: PART[c.id] ? nameIt(c) : '' })), sub = [main && h && PART[h.id] && q.max0 ? T('lost_got', { it: nameIt(h), n: h.raw, max: q.max0 }) : '', q.left > 0 && q.left <= 0.25 * q.max ? T('lost_near', { n: q.left, max: q.max }) : q.turn === 'ult' ? T('lost_turn_ult') : PART[q.turn] ? T('lost_turn', { it: nameIt({ id: q.turn, tier: 0 }) }) : ''].filter(Boolean);
  return `<b>${top}</b>${sub.map((x) => `<span class="is-n">${x}</span>`).join('')}${help ? `<span>${help}</span>` : ''}`;
}
/** Chiêu làm nên tên tuổi của từng địch thuộc loại đòn nào; tên chiêu ở khoá fame_<id>. */
const FAME = { 'banh-bao': 'shield', 'vit-vang': 'ram', 'ga-choi': 'ram', 'nhim': 'cut', 'keo-mut': 'cut', 'nho-tim': 'poison', 'lat-dat': 'ram', 'gau-bong': 'ram', 'but-chi': 'cut', 'am-sieu-toc': 'burn', 'tu-lanh': 'freeze', 'cuc-tay': 'shield', 'com-pa': 'cut', 'rubik': 'ram', 'dia-cau': 'ram', 'o-khoa': 'ram', 'heo-dat': 'ram', 'yo-yo': 'ram', 'dong-ho-bao-thuc': 'ram', 'con-doi': 'drain', 'robot-cot': 'ram', 'keo-tho-may': 'cut', 'truc-thang': 'ram', 'ban-nao': 'cut', 'tu-dien': 'ram', 'ong-dia': 'shield', 'ta-vang': 'ram', 'den-kho': 'burn', 'meo-than-tai': 'ram', 'tac-ke': 'cut', 'trung-kinh': 'shield', 'bo-hung': 'ram', 'ca-noc': 'ram', 'chua-mot-cot': 'shield', 'cay-da': 'drain', 'to-pho': 'burn', 'chan-tinh': 'ram', 'hac-thiet': 'ram', 'ma-troi': 'burn', 'da-tang': 'ram', 'dau-lan': 'burn', 'noi-ap-suat': 'burn', 'ca-chep': 'cut', 'hop-he': 'ram', 'may-gap': 'ram', 'banh-sinh-nhat': 'burn', 'thuong-luong': 'drain', 'no-than': 'cut', 'kem-oc-que': 'freeze' };
const has2 = (k) => T(k) !== k && !!T(k);

/** Khoá của câu nên nói về một trùm: điều riêng của nó, không có thì luật của nó. Không phải trùm thì ''. */
const bossHint = (id) => ['counter', 'rule'].map((k) => `boss_${id}_${k}`).find(has) || '';
/** Trùm đứng ở trận sau hay cách hai bước: một dòng nên mang gì, đừng mang gì, ngay lúc còn chọn được món. */
export function bossNear(J) {
  const M = J.run.s.map, h = J.run.here, b = M?.rows.at(-1)[0], d = b && h ? M.rows.length - 1 - h.row : 0, k = bossHint(b?.foe?.rival); if (d < 1 || d > 2 || !k) return '';
  return `<p class="rm__near"><b>${T('boss_near', { who: esc(foeName(b.foe)) })}</b> <span>${W(k)}</span></p>`;
}
/** Chuyến đầu trong đời. */
export const newbie = (meta) => !meta.road?.runs;
/** Một câu dặn, mỗi câu một lần trong đời. host: phần tử sẽ mang nó. Trả hàm cất đi. Không chặn bấm: chơi tiếp là nó tan. */
export function lesson(meta, save, k, host, v) {
  const m = (meta.road ||= {}), L = (m.les ||= {}); if (L[k] || !newbie(meta) || !host) return () => {}; L[k] = 1; save?.(); const e = document.createElement('div'); e.className = 'rm__les k-' + k; e.innerHTML = `<span>${T('les_' + k, v)}</span>`; host.append(e); { const s = window.CQVOICE; if (s?.told) { s.cut = true; s.hush(); } }
  return () => { if (!e.isConnected) return; const a = e.animate([{ opacity: 1 }, { opacity: 0 }], 180), off = () => e.remove(); a.finished.then(off, off); setTimeout(off, 260); };
}
/** Cả chuyến đầu: chữ nhỏ "cơ thắng của bạn" đứng trên đầu thanh kèo, và thanh nói thẳng thắng hay thua. */
export function oddsWords(F) { const on = newbie(F.meta); Tug.plain = on ? T : null; F.keoEl.classList.toggle('is-new', on); let e = F.keoEl.querySelector('.keo__lb'); if (!e) F.keoEl.append((e = Object.assign(document.createElement('small'), { className: 'keo__lb' }))); e.textContent = on ? T('w_odds') : ''; }
/** First gọi lúc hai con đã đứng trong sân. Trận đầu tiên: chữ ở hai thanh và câu dặn thứ nhất. Trả hàm gọi khi bấm quay. */
export function duelWords(F) {
  const r = F.fight.root, on = newbie(F.meta) && !F.run.s.hist.length; oddsWords(F); if (F.tug.word) { F.tug.word = ''; F.tug.set(F.tug.p, 99, true); } /* thanh đã nói một chữ trước khi tới đây: nói lại cho đúng giọng */ r.classList.toggle('is-words', on); if (!on) return () => {}; for (const k of ['hp', 'ult']) r.style.setProperty('--w-' + k, JSON.stringify(T('w_' + k))); return lesson(F.meta, () => F.saveMeta?.(), 'fight', F.el);
}
