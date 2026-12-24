// Nói bằng hình: đổi câu tả trong dữ liệu (nơi ghé, lựa chọn, tuyệt chiêu của đối thủ, linh thú, bùa) thành một dòng biểu tượng và số.
// Rút thẳng từ chính câu chữ và bộ lọc hàng của game nên đổi số trong dữ liệu là hình đổi theo. Câu đầy đủ luôn nằm sau nút i.
import { PARTS, PART } from '../data/parts.js';
import { CHARMS } from '../data/combos.js';
import { draw, icon, TOKENS } from './brief.js';

const EL = { Lửa: 'lua', Sét: 'set', Gió: 'gio', Đất: 'dat', Ám: 'am', Thép: 'thep', Độc: 'doc' }, N = '([\\d]+(?:,\\d+)?%?)';
const R = (list) => list.map(([k, re, f]) => [k, new RegExp(re, 'gu'), f]);
const scan = (text, rules, max) => {
  const hit = []; for (const [k, re, f] of rules) for (const m of text.matchAll(re)) { const n = f ? f(m) : m.slice(1).find((x) => x) || ''; hit.push({ k, n, i: m.index, e: m.index + m[0].length }); }
  hit.sort((a, b) => a.i - b.i || b.e - a.e); const out = []; let end = -1; for (const h of hit) { if (h.i < end) continue; end = h.e; const same = out.find((x) => x.k === h.k); if (same) { if (!same.n) same.n = h.n; continue; } out.push(h); } return out.slice(0, max);
};
const FIGHT = R([
  ['cd', `(?:[Mm]ỗi|[Cc]ứ) ${N} giây`], ['cd', '[Mm]ỗi giây', () => '1s'], ['clash', '[Mm]ỗi cú va|[Cc]ứ \\S+ cú va|cú va kế tiếp|[Cc]ọ sát', () => ''], ['struck', '[Bb]ị đánh(?: trúng)?', () => ''], ['start', '[Vv]ào trận', () => ''], ['heavy', '[Cc]ú nặng', () => ''], ['wall', 'đập vào thành', () => ''], ['low', '[Kk]hoá (?:còn |tụt )*dưới (?:một )?nửa|[Dd]ưới nửa khoá|sắp ngã|vỡ khoá', () => '50'],
  ['burn', `Nung (?:từ )?${N}|Nung`], ['poison', `Độc ${N}|${N} Độc`], ['charge', `Tích điện ${N}|${N} Tích điện|Tích điện`], ['shield', `${N} Giáp|Giáp`], ['rage', `${N} Nộ|Nộ`], ['stun', `Choáng ${N}|Choáng`], ['slow', `chậm ${N}|chậm`], ['evade', `[Nn]é (?:\\+)?${N}|[Nn]é được|(?<!\\p{L})[Nn]é(?!\\p{L})`], ['drain', `hút ${N} sức quay|[Hh]út sức quay`], ['spin', `${N} sức quay`],
  ['lock', `khoá tối đa \\+?${N}|${N} khoá tối đa|[Kk]hoá dày hơn ${N}`], ['heal', `vá ${N}|sống lại với ${N}`], ['atk', `mạnh (?:hơn|thêm) ${N}|đau hơn ${N}`], ['haste', `nhanh hơn ${N}|hồi chiêu ngay|chạy nhanh hơn`], ['crit', `chí mạng \\+?${N}|${N} chí mạng|chí mạng`], ['again', 'ra đòn lại|ra đòn thêm|lần nữa|đánh kép', () => ''],
  ['dmg', `gây (?:thêm )?${N}|${N} sát thương|(?:quật|đâm lại|cắn(?: thêm)?|phản|rơi|chịu|mỗi (?:viên|nhát|hạt|cựa|lần)|phát|nổ) (?:thêm )?(?:một phát )?${N}`], ['push', '(?<!lực |khó )đẩy|(?<!\\p{L})hất(?!\\p{L})|(?<!\\p{L})văng', () => ''], ['pull', '(?:hút|kéo) (?:bạn|đối thủ|lại)|giật ngược', () => ''], ['gold', `${N} (?:vàng|xu)`],
]);
/** Câu mà đọc máy ra dễ hiểu sai thì để trống, chỗ gọi sẽ hiện tên tuyệt chiêu. */
const SKIP = /^Không đòn nào|^Lên dây đủ|^Nén mọi|^Bị đánh trúng thì kêu/;
/** Câu tả đòn đánh thành dòng hình, mặc định nhiều nhất 5 hình. */
export const fightLine = (text, max = 5, big = false) => { if (SKIP.test(text)) return ''; const o = scan(text.replace(/[{}]/g, ''), FIGHT, max).map((x) => ({ k: x.k, n: x.k === 'cd' && x.n && !/s$/.test(x.n) ? x.n + 's' : x.k === 'low' ? '<50%' : x.k === 'stun' && x.n ? x.n + 's' : x.n })); const w = o.findIndex((x) => /^(cd|clash|struck|start|heavy|wall|low)$/.test(x.k)); if (w > 0 && w < 2) o.unshift(...o.splice(w, 1)); return o.length ? draw(o, big) : ''; };

/** Hình ai cũng đoán được (vàng, khoá, ngôi sao) thì để hình; thứ phải đoán thì nói thẳng bằng chữ. */
const WORD = { dice: 'may rủi', item: 'món', skill: 'bí kíp', charm: 'bùa', swap: 'đổi món', up: 'lên bậc', income: 'mỗi ngày', life: 'uy tín', rage: 'Nộ', xp: 'XP', lock: 'khoá' }, BARE = new Set(['item', 'swap', 'dice']);
const cap = (t) => t[0].toUpperCase() + t.slice(1);
export function bit(k, n = '', w = WORD[k]) {
  n = String(n); if (/^1\/\d$/.test(n)) { n = ''; w = 'chọn ' + w; } if (k === 'up' && n) w = 'bậc'; if (w && !n) w = cap(w);
  return `<span class="bi" data-ic="${k}" style="--c:${TOKENS[k][1]}"><span class="bi__v">${BARE.has(k) ? '' : icon(k === 'income' ? 'gold' : k)}${n ? `<b>${n}</b>` : ''}${w ? `<u>${w}</u>` : ''}</span></span>`;
}
const bits = (l) => (l.length ? `<span class="bl">${l.map((x) => bit(x.k, x.n, x.w)).join('')}</span>` : '');
const PCT = { 'Một nửa cơ hội': '50%', 'một nửa cơ hội': '50%', 'Mười lần thắng sáu': '60%', 'Bốn lần mới thắng một': '25%', 'Mười lần thắng bốn': '40%', 'Mười trận anh thắng tám': '80%', 'Ba lần thì hai lần được': '67%', 'Mười tờ có một tờ trúng': '10%' };
const EVENT = R([
  ['dice', Object.keys(PCT).join('|') + '|[Nn]gẫu nhiên', (m) => PCT[m[0]] || ''], ['income', '[Tt]hu nhập mỗi ngày (?:\\+|giảm )(\\d+)', (m) => (/giảm/.test(m[0]) ? '−' : '+') + m[1]], ['lock', '[Kk]hoá tối đa \\+(\\d+)', (m) => '+' + m[1]], ['gold', '(\\d+) vàng', (m) => '+' + m[1]], ['xp', '(\\d+) kinh nghiệm', (m) => '+' + m[1]],
  ['life', '[Hh]ồi (\\d+) uy tín', (m) => '+' + m[1]], ['life', '[Mm]ất (\\d+) uy tín', (m) => '−' + m[1]], ['rage', 'thêm (\\d+) Nộ', (m) => '+' + m[1]], ['skill', '[Cc]họn 1 trong (\\d) bí kíp', (m) => '1/' + m[1]], ['skill', 'bí kíp', () => ''], ['item', '[Cc]họn 1 trong (\\d)', (m) => '1/' + m[1]], ['item', '(?:[Nn]hận|được) (?:một|bản sao một) (?:part|món)|[Mm]ột part \\d|một món cao hơn', () => '+1'], ['swap', '[Đđ]ổi (?:một|lấy|đồ)|đổi lấy', () => ''], ['up', 'lên (?:một |\\S+ )?bậc|bản cao hơn một bậc|nâng một bậc', () => ''], ['charm', '[Yy]ểm|lá bùa', () => ''],
]);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Lựa chọn kiểu "Cầm X", "Nấu chảy X": trả món phải đưa và động từ đứng trước tên món. */
export const giveOf = (o, have) => { const x = have.filter((q) => o.name.endsWith(' ' + q.name)).sort((a, b) => b.name.length - a.name.length)[0]; return x ? { ...x, verb: o.name.slice(0, -x.name.length).trim().replace(/^Đem đổi$/, 'Đổi') } : null; };
/** Một lựa chọn trong sự kiện: đánh đổi món nào thì hiện hình món đó kèm dấu trừ, rồi được gì. `have`: các món đang có. */
export function optLine(o, have, thumb, brief = false) { // brief: bốn, năm lựa chọn chen một hàng nên bỏ chữ "chọn"
  if (/^Vàng, kinh nghiệm, bí kíp hoặc/.test(o.text)) return bits([{ k: 'dice', n: '' }]); // Vòng Quay: trúng gì cũng được
  const t = o.text, all = `${o.name}. ${t}`, lost = !thumb ? null : /^(?:Cầm|Nấu chảy|Đem đổi|Giao) /.test(o.name) || /[Mm]ất món này|Bỏ (?:lại )?|trôi mất|^Mất /.test(t) ? have.find((x) => all.includes(x.name)) : null, l = scan(t.replace(/đúng bằng.*$/, ''), EVENT, 5), el = Object.keys(EL).filter((k) => new RegExp(`hệ [^.]*${k}`).test(t)), sz = t.match(/(\d) cung/), leg = /Huyền Thoại/.test(t);
  for (const x of l) if (x.k === 'item' || x.k === 'skill') x.w = leg ? 'huyền thoại' : sz && x.k === 'item' ? `món ${sz[1]} cung` : WORD[x.k];
  if (brief) for (const x of l) if (/^1\/\d$/.test(x.n)) { x.n = ''; if (x.k === 'item' && sz && !leg) x.w = `${sz[1]} cung`; }
  if (/một món còn lại lên/.test(t)) for (const x of l) if (x.k === 'up') x.w = 'món khác'; // món đưa đi mất, món KHÁC mới lên bậc
  const at = Math.max(0, l.findIndex((x) => x.k === 'skill' || x.k === 'item') + 1); if (el.length && at) l.splice(at, 0, ...el.map((k) => ({ k: EL[k], n: '', w: k }))); const more = t.match(/cao hơn(?: sạp thường)? (một|hai) bậc/); if (more && l.some((x) => x.k === 'item' || x.k === 'swap')) l.push({ k: 'up', n: more[1] === 'hai' ? '+2' : '+1' });
  if (!l.length && !lost) return ''; return `<span class="bl">${lost ? `<span class="bi lose" title="${esc(lost.name)}"><img src="${thumb(lost.it)}" alt="">−1</span>` : ''}</span>${bits(l)}`;
}
/** Sạp bán gì, nói gọn theo câu giới thiệu của sạp. <hệ> thành hình kèm tên hệ. Sạp mới chưa có dòng ở đây thì suy từ bộ lọc hàng. */
const SELL = {
  'ba-tu': 'Đủ hệ', 'lo-ren-than': '<lua> <thep>', 'ky-su-sam': '<set>', 'xuong-may': 'Đồ thân', 'hop-kin': 'Đồ vòng', 'bi-ve': 'Món 1 cung', 'tiem-doi': 'Món 2 cung', 'bai-xe-nang': 'Món 3 cung', 'kim-hoan': 'Món 1 cung', 'hang-chong-chong': 'Đồ nhẹ', 'can-sat-vun': 'Đồ nặng', 'mai-dao': 'Đồ Lưỡi', 'pho-nhac': 'Đồ Nhạc', 'cho-chim': 'Thú', 'tiem-sua-may': 'Máy', 'tiem-do-co': 'Cổ Vật', 'ganh-hang-rong': 'Đồ Ăn, Thú', 'lo-phao': 'Nổ, <lua>', 'hot-toc': 'Lưỡi, Máy', 'dong-ho': 'Món tự chạy', 'do-bao-ho': 'Đồ đỡ đòn', 'sac-pin': '<set> Máy',
  'xuong-dia': 'Đĩa', 'tho-khoa': 'Khớp', 'mai-mui': 'Mũi', 'san-phong': 'Bệ phóng', gara: 'Đĩa, khớp', 'do-choi': 'Mũi, bệ phóng', 've-chai': 'Đồ rương', 'tui-rut': 'Rương, đồ ăn', 'be-bay-met': 'Hai món nhỏ', 'sieu-thi': 'Sáu món', 'cho-gioi': 'Đồ cũ, rẻ', 'ham-trung-bay': 'Món to', 'xe-thung': 'Hai món', 'thuyen-buon': 'Năm món', 'dau-gia': 'Ba món',
};
const NAME = Object.fromEntries(Object.entries(EL).map(([n, k]) => [k, n])), memo = {};
export function goodsLine(e, options) {
  if (memo[e.id]) return memo[e.id];
  if (e.kind !== 'shop') {
    if (e.id === 'vong-quay') return bits([{ k: 'dice', n: '' }]); if (e.altar) return bits([{ k: 'charm', n: '', w: CHARMS[e.altar].name.toLowerCase() }]); const ks = e.teacher ? [{ k: 'skill', n: '' }] : [];
    for (const x of options || []) for (const y of scan(x.text, EVENT, 5)) if (!ks.some((q) => q.k === y.k)) ks.push({ k: y.k, n: '' }); return bits(ks.slice(0, e.teacher ? 1 : 3));
  }
  let t = SELL[e.id]; if (!t) { const els = [...new Set(PARTS.filter((p) => !p.starter && !p.src && e.pick(p)).map((p) => p.el))]; t = els.length <= 3 ? els.map((k) => `<${k}>`).join(' ') : ''; }
  const h = t.split(/(<\w+>)/).filter((x) => x.trim()).map((x) => (x[0] === '<' ? bit(x.slice(1, -1), '', NAME[x.slice(1, -1)]) : `<span class="bl__t">${x.trim().replace(/^,\s*/, '')}</span>`)).join('');
  return (memo[e.id] = `<span class="bl">${h}${e.boost > 0 ? bit('up', '+' + e.boost) : ''}</span>`);
}
const CH = { chay: '<hit> <burn>', doc: '<hit> <poison>', loi: '<hit> <charge>', bang: '<hit> <freeze>', phong: '<hit> <push>', toc: '<haste 35%>', thuc: '<hit> <adj> <haste>', giap: '<hit> <shield>', lanh: '<hit> <heal>', reu: '<hit> <heal> <grow>', hut: '<hit> <drain>', lay: '<hit> <slow 30%>', hacdieu: '<dmg ×2>', sat: '<crit>', doi: '<hit> <again 50%>', rang: '<adj> <atk 20%>', vang: '<atk 30%> <sell ×3>' };
export const charmLine = (id) => { const s = CH[id]; return s ? draw([...s.matchAll(/<([a-z]+)(?: ([^>]*))?>/g)].map((m) => ({ k: m[1], n: m[2] || '' }))) : ''; };
export { PART };
