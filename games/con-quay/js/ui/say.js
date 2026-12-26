// Nói một câu ngắn cho mọi thứ không phải món: nơi ghé, lựa chọn trong sự kiện, tuyệt chiêu của địch, linh thú, bùa.
// Câu viết sẵn ở js/data/brief/foe.js; lựa chọn trong sự kiện thì rút gọn từ chính câu của nó nên đổi số trong dữ liệu là câu đổi theo.
// Không đọc nghĩa từ chữ đang hiện: tiếng khác thì lựa chọn mang theo câu gốc ở `src` (js/lang.js); món phải đưa, bùa thì đi bằng id (`lose`, `charm`).
import { PARTS, PART } from '../data/parts.js';
import { CHARMS } from '../data/combos.js';
import { NUMS, RIVALS } from '../data/beasts.js';
import { FOE, BEAST_SAY, CHARM_SAY, CHARM_SHORT, SHOP_SAY } from '../data/brief/foe.js';
import { icon, line, TOKENS } from './brief.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Tra theo loại và id: trick (tuyệt chiêu của địch), p (nội tại), u (chiêu cuối). */
const SAY = new Map(RIVALS.map((r) => ['trick ' + r.id, () => [FOE[r.id]]])), at = (l) => Object.fromEntries(l.map((n, i) => [i, n]));
for (const id of Object.keys(BEAST_SAY)) { SAY.set('p ' + id, () => [BEAST_SAY[id][0], at(NUMS[id].p)]); SAY.set('u ' + id, () => [BEAST_SAY[id][1], at(NUMS[id].u)]); }
export const fightLine = (kind, id, big = false) => { const s = SAY.get(kind + ' ' + id)?.(); return s?.[0] ? line(s[0], s[1], big) : ''; };

/** Con số kèm tên, dùng ở nhãn nhỏ: "+5 vàng", "+1 bậc". */
const WORD = { dice: 'may rủi', item: 'món', skill: 'bí kíp', charm: 'bùa', swap: 'đổi món', up: 'lên bậc', income: 'vàng mỗi ngày', life: 'uy tín', rage: 'Nộ', xp: 'kinh nghiệm', lock: 'khoá', gold: 'vàng', sell: 'giá bán', grow: 'sức mạnh', atk: 'mạnh hơn' }, BARE = new Set(['item', 'swap', 'dice']);
const cap = (t) => t[0].toUpperCase() + t.slice(1);
export function bit(k, n = '', w = WORD[k]) {
  n = String(n); const m = n.match(/^1\/(\d)$/); if (m) { n = ''; w = `chọn 1 trong ${m[1]} ${w}`; } if (k === 'up' && n) w = 'bậc'; if (w && !n) w = cap(w);
  return `<span class="bi" data-ic="${k}" style="--c:${TOKENS[k][1]}"><span class="bi__v">${BARE.has(k) || m ? '' : icon(k === 'income' ? 'gold' : k)}${n ? `<b>${n}</b>` : ''}${w ? `<u>${w}</u>` : ''}</span></span>`;
}
/** Lựa chọn kiểu "Cầm X", "Nấu chảy X": trả món phải đưa và động từ đứng trước tên món. */
export const giveOf = (o, have) => { const x = o.verb && lostOf(o, have); return x ? { ...x, verb: o.verb.replace(/^Đem đổi$/, 'Đổi') } : null; };
/** Câu gốc của một lựa chọn, dù đang hiện tiếng nào. */
const raw = (o) => o.src || o;
/** Rút gọn câu của một lựa chọn: bỏ lời kể, giữ được gì, mất gì, may rủi bao nhiêu. */
export const optText = (t) => t
  .replace(/^Một nửa cơ hội được (\d+) vàng, thua vẫn có (\d+)\.$/, '50% được $1 vàng, không thì $2 vàng.').replace(/^Có người thách (\d+) vàng\. Một nửa cơ hội qua được, ngã thì ướt và được (\d+) kinh nghiệm\.$/, '50% được $1 vàng, ngã thì được $2 kinh nghiệm.')
  .replace(/^Mười lần thắng sáu\. Thắng nhận/, '60% nhận').replace(/^Bốn lần mới thắng một\. Thắng nhận/, '25% nhận').replace(/^Mười lần thắng bốn\. Thắng thì nhận (.*?), thua được (\d+) vàng an ủi\.$/, '40% nhận $1, thua được $2 vàng.').replace(/^Mười tờ có một tờ trúng (\d+) vàng, ba tờ trúng (\d+) vàng\.$/, '10% trúng $1 vàng, 30% trúng $2 vàng.').replace(/^Ba lần thì hai lần được: (.*?)\. Xui thì chỉ nhặt được (\d+) vàng\.$/, '67%: $1. Xui thì $2 vàng.').replace(/^Mười trận anh thắng tám\. /, '20% thắng. ')
  .replace(/^(?:Lối quay to|Lối quay nhỏ|Kết thân cả xóm|Bạn cũ có con y hệt|Nhặt cá dọc đường đem bán|Chia đôi tiền lời|Chắc chắn): c?/, (m) => (m.endsWith('c') ? 'C' : '')).replace(/ cao hơn sạp thường (một|hai) bậc/g, ' cao hơn $1 bậc').replace(/, cao hơn (một|hai) bậc/g, ' cao hơn $1 bậc').replace(/, bậc như sạp thường/, '').replace(/ vĩnh viễn/g, '').replace(/ trên con quay/g, '').replace(/, không mất tiền/, '').replace(/, đúng bằng giá mua mới/, '').replace(/ Món chưa có bùa được khắc trước\./, '').replace(/, hợp với bộ đồ hiện giờ/, '').replace(/Trận nào cũng khởi đầu với thêm (\d+) Nộ/, 'Đầu mỗi trận thêm $1 Nộ').replace(/Khoá tối đa \+(\d+)/g, 'Thêm $1 khoá tối đa').replace(/khoá tối đa \+(\d+)/g, 'thêm $1 khoá tối đa').replace(/Thu nhập mỗi ngày \+(\d+)/, 'Mỗi ngày thêm $1 vàng').replace(/thu nhập mỗi ngày \+(\d+)/, 'mỗi ngày thêm $1 vàng').replace(/thu nhập mỗi ngày giảm (\d+)/, 'mỗi ngày bớt $1 vàng').replace(/Nhận ngẫu nhiên: (.*), hoặc/, 'Nhận $1 hoặc').replace(/một bậc/g, '1 bậc').replace(/hai bậc/g, '2 bậc').replace(/^(?:Chọn một món vòng, đổi lấy|Đổi một món lấy) món khác cùng cỡ cao hơn 1 bậc/, 'Đổi lấy món cùng cỡ, cao hơn 1 bậc').replace(/^Nhận bản sao một món .*vòng\./, 'Nhận thêm một món giống món đang lắp.').replace(/^Chọn một món, nâng 1 bậc/, 'Nâng một món lên 1 bậc').replace(/^Hai món trên vòng, mỗi cái nhận một lá bùa ngẫu nhiên/, 'Dán bùa ngẫu nhiên lên hai món').replace(/^Chọn một món vòng, dán (Bùa .*?) lên món đó/, 'Dán $1 lên một món').replace(/^Mỗi lần từng đánh văng địch đáng 3 vàng: nhận/, 'Đánh văng địch càng nhiều càng được nhiều: nhận').replace(/^Chọn một bí kíp đã biết để lên bậc kế\..*$/, 'Một bí kíp đã biết lên 1 bậc.').replace(/^Mỗi món Sét đang lắp cho 3 Nộ lúc vào trận: thêm (\d+) Nộ/, 'Đầu mỗi trận thêm $1 Nộ').replace(/^Mất món này, chọn một món còn lại lên/, 'Chọn một món khác lên').replace(/^Mất món này(?:, |\. )/, '').replace(/^Bạn quên bí kíp này, bù lại được chọn 1 trong 5 bí kíp khác/, 'Quên bí kíp này, chọn 1 trong 5 bí kíp khác').replace(/^Hai lần liền, mỗi lần chọn một món lên 1 bậc/, 'Nâng một món lên 1 bậc, hai lần').replace(/^Một nửa cơ hội được (\d+) vàng, diễn hỏng được (\d+)/, '50% được $1 vàng, không thì $2 vàng').replace(/Thắng nhận/, 'Được').replace(/^Mọi món trên vòng nặng thêm/, 'Mọi món nặng thêm').replace(/^./, (c) => c.toUpperCase());
/** Một lựa chọn trong sự kiện. Phải đưa món nào thì hình món đó đứng trước kèm dấu trừ. `have`: các món đang có. */
export const lostOf = (o, have) => (o.lose == null ? null : have.find((x) => x.it.uid === o.lose) || null);
/** thumb: trong hộp xem, vẽ hình món phải mất kèm tên. Trên thẻ thì hình của thẻ đã là món đó. */
export function optLine(o, have, thumb) {
  const lost = lostOf(o, have), foreign = !!o.src, short = foreign ? (t) => t : optText;
  return `${lost && thumb ? `<span class="bl"><span class="bi lose" title="${esc(lost.name)}"><img src="${thumb(lost.it)}" alt="">Mất${o.name.includes(lost.name) ? '' : ' ' + esc(lost.name)}</span></span>` : ''}${line(short(lost ? ((t) => (thumb || t === o.text ? t : 'Mất món này. ' + t))(o.text.replace(`Bỏ lại ${lost.name}. `, '').replace(`${lost.name} trôi mất. `, '')) : o.text))}`;
}
const NAME = { lua: 'Lửa', set: 'Sét', gio: 'Gió', dat: 'Đất', am: 'Ám', thep: 'Thép', doc: 'Độc' }, memo = {};
/** Nơi ghé này có gì. Sạp chưa có câu viết sẵn thì suy từ bộ lọc hàng. */
export function goodsText(e, options) {
  options = options?.map(raw);
  if (e.kind === 'shop') { let t = SHOP_SAY[e.id]; if (!t) { const els = [...new Set(PARTS.filter((p) => !p.starter && !p.src && e.pick(p)).map((p) => p.el))]; t = els.length <= 3 ? 'Món ' + els.map((k) => NAME[k]).join(', ') : 'Đủ thứ, đủ hệ'; } return t + (e.boost > 0 ? `, cao hơn ${e.boost} bậc` : ''); }
  if (e.id === 'vong-quay') return 'Quay may rủi'; if (e.altar) return 'Dán ' + CHARMS[e.altar].name; if (e.teacher) return 'Học bí kíp';
  const all = (options || []).map((x) => x.text).join(' '), l = [[/Huyền Thoại/, 'món Huyền Thoại'], [/bí kíp/, 'bí kíp'], [/món(?! Huyền| này| còn|\p{L})/u, 'món'], [/lên (?:một |hai )?bậc|nâng một bậc/, 'lên bậc'], [/[Tt]hu nhập/, 'vàng mỗi ngày'], [/\d vàng/, 'vàng'], [/uy tín/, 'uy tín'], [/[Kk]hoá tối đa/, 'khoá'], [/\d Nộ/, 'Nộ'], [/kinh nghiệm/, 'kinh nghiệm']].filter(([re]) => re.test(all)).map((x) => x[1]).slice(0, 2);
  if (l.join() === 'món') { const m = all.match(/[Cc]họn 1 trong (\d) món/); return m ? `Chọn 1 trong ${m[1]} món` : /bản sao/.test(all) ? 'Thêm một món y hệt' : /[Đđ]ổi/.test(all) ? 'Đổi lấy món khác' : 'Thêm một món'; } if (l.join() === 'bí kíp') return 'Học bí kíp';
  return l.length ? cap(l.join(' hoặc ')) : 'Chuyện lạ';
}
export const goodsLine = (e, options) => (memo[e.id] ||= line(esc(goodsText(e, options))));
export const charmShort = (id) => `<span class="bl"><u>${CHARM_SHORT[id]}</u></span>`;
/** Một lựa chọn trong sự kiện, gọn tới mức đọc lướt: tối đa hai mẩu hình và số. Câu đủ nằm ở hộp xem. `narrow`: năm ô một hàng, chỉ đủ chỗ cho số. */
export function optBits(x, narrow) {
  const o = optText(raw(x).text), l = [], W = (k, n, w) => l.push(bit(k, n, narrow ? '' : w)), T = (k, w, n = '') => l.push(`<span class="bi" style="--c:${TOKENS[k][1]}"><span class="bi__v">${icon(k)}${n ? `<b>${n}</b>` : ''}<u>${w}</u></span></span>`), g = (re) => o.match(re)?.[1];
  const luck = g(/^(\d+%)/); if (luck) T('dice', narrow ? '' : 'trúng', luck); const less = g(/[Mm]ất (\d+) uy tín/); if (less) l.push(`<span class="neg">${bit('life', '−' + less, narrow ? '' : undefined)}</span>`);
  const one = o.match(/[Cc]họn 1 trong (\d) (bí kíp|món|bệ|đĩa)/); if (one && narrow && /Huyền Thoại/.test(o)) l.push(`<u class="hi">★ 1 trong ${one[1]}</u>`); else if (one) T(one[2] === 'bí kíp' ? 'skill' : 'item', `${/Huyền Thoại/.test(o) ? '★ ' : ''}1 trong ${one[1]}${narrow ? '' : ' ' + (/bệ|đĩa/.test(one[2]) ? 'món' : one[2])}`);
  else if (/Dán |[Mm]ỗi lần ra đòn|hồi chiêu nhanh hơn|gây sát thương gấp đôi|dễ chí mạng|Ra đòn hai lần|Món này/.test(o)) { T('charm', x.charm && /Bùa /.test(o) ? 'bùa ' + CHARMS[x.charm].name.replace(/^Bùa /, '') : /bùa/.test(o) ? 'bùa ngẫu nhiên' : 'dán bùa'); }
  else if (/lá bùa/.test(o)) T('charm', 'chọn bùa'); else if (/Một bí kíp|một bí kíp/.test(o)) T('skill', 'bí kíp'); else if (/giống món|y hệt|bản sao/.test(o)) T('item', 'món y hệt'); else if (/Đổi lấy món/.test(o)) T('swap', 'đổi món'); else if (/ngẫu nhiên|Nhận \d+ vàng, \d+ kinh/.test(o) && /món/.test(o) && !/lên 1 bậc/.test(o)) T('item', narrow ? '1' : 'món bất kỳ'); else if (/(?:Nhận|Được|cho) (?:một|1) món|^Một món/.test(o)) T('item', narrow ? '1' : 'thêm món');
  const up = o.match(/(?:cao hơn[^,.]*?|lên) (1|2|hai|một) bậc/); if (up && narrow) { if (!one) T('up', '', '+' + ({ hai: 2, 'một': 1 }[up[1]] || up[1])); } else if (up) T('up', /[Hh]ai lần/.test(o) ? 'bậc, hai lần' : 'bậc', '+' + ({ hai: 2, 'một': 1 }[up[1]] || up[1]));
  const n = (k, re, s = '+', w) => { const m = g(re); if (m && l.length < 3) W(k, s + m, w); }; n('gold', /(?:Nhận|nhận|Được|được|trúng|và)(?: ngay| chắc)? (\d+) vàng/); n('income', /[Mm]ỗi ngày thêm (\d+) vàng/, '+', 'mỗi ngày'); n('income', /[Mm]ỗi ngày bớt (\d+) vàng/, '−', 'mỗi ngày'); n('life', /[Hh]ồi (\d+) uy tín/); n('lock', /[Tt]hêm (\d+) khoá/); n('rage', /[Tt]hêm (\d+) Nộ/); n('xp', /(\d+) kinh nghiệm/);
  if (!l.length) T('dice', 'may rủi');
  return `<span class="bl bl--o">${l.slice(0, 2).join('')}</span>`;
}
/** Hình của một lựa chọn: thứ đáng giá nhất nó cho; đọc từ câu gốc. */
const GIVES = [['dice', /[Nn]gẫu nhiên: |may rủi|cơ hội|lần thắng|thắng một|lần thì|Mười tờ|bí kíp hoặc một món/], ['charm', /lá bùa/], ['skill', /bí kíp/], ['legend', /Huyền Thoại/], ['swap', /[Đđ]ổi (?:một|lấy)|đổi lấy/], ['up', /(?:lên|nâng) một bậc/], ['again', /bản sao/], ['item', /(?:[Nn]hận|[Cc]họn|cho)[^.]*(?:món|đĩa)|^(?:Một|Hai) món/], ['lock', /[Kk]hoá tối đa/], ['income', /[Tt]hu nhập mỗi ngày \+/], ['rage', /Nộ/], ['life', /[Hh]ồi \d+ uy tín/], ['gold', /vàng/], ['xp', /kinh nghiệm/]];
export const picOf = (o) => (GIVES.find(([, re]) => re.test(raw(o).text)) || ['item'])[0];
/** Lựa chọn này cho chọn một món để nâng bậc. */
export const raises = (o) => /[Cc]họn (?:một )?(?:part|món)[^.]*(?:nâng|lên)[^.]*bậc/.test(raw(o).text);
export const charmLine = (id) => (CHARM_SAY[id] ? line(CHARM_SAY[id]) : '');
export { PART };
