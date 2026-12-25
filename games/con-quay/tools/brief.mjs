// Soát mọi chữ người chơi đọc: node tools/brief.mjs [p0|p1|p2|p3|bk]  ·  in ra để đọc bằng mắt: node tools/brief.mjs --print [món|bk|foe|event|long]
// Thoát 1 nếu có câu sai luật (docs/BRIEF.md): số sai với câu gốc, "+0", "0%", hình trơ không chữ, một thứ gọi hai tên, câu quá dài.
import fs from 'node:fs'; import { PARTS, PART } from '../js/data/parts.js'; import { TRAINING, TRAINING_ALL, trText } from '../js/data/training.js';
import { TOKENS, partSay, partBrief, partUp, trSay, trBrief } from '../js/ui/brief.js'; import { fightLine, optLine, goodsText, charmLine } from '../js/ui/say.js';
import { describe } from '../js/data/parts.js'; import { RIVALS, BEASTS, BEAST_IDS, ultText } from '../js/data/beasts.js'; import { CHARMS, charmText, COMBOS, BUILDS } from '../js/data/combos.js'; import { ENC } from '../js/data/encounters.js'; import { QUEST } from '../js/data/quests.js'; import { BEAST_GIFT } from '../js/data/beast-gifts.js'; import { TERMS } from '../js/data/terms.js'; import { Run } from '../js/run/run.js';
const print = process.argv[2] === '--print', only = print ? null : process.argv[2], show = print ? process.argv[3] : '', bad = [], err = (id, m) => bad.push(`${id}: ${m}`);
const strip = (h) => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<img[^>]*>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const wc = (s) => (s.match(/[\p{L}\p{N}%,+−-]+/gu) || []).filter((x) => /\p{L}/u.test(x)).length;
let lines = 0, words = 0; const out = [];

// ── Từ vựng: mỗi thứ một tên. [mẫu cấm, phải viết]
const L = '(?<!\\p{L})', R = '(?!\\p{L})', V = (s) => new RegExp(L + s + R, 'u');
export const VOCAB = [[V('(?:[Đđ]ối thủ|[Kk]ẻ địch)'), 'địch'], [V('[Pp]arts?'), 'món'], [/(?<!Đất |Gạch |Lò )Nung(?! Nấu| Chung| vào vòng)/, 'Cháy'], [V('[Vv]á'), 'hồi khoá'], [V('siết lại'), 'hồi khoá'], [V('lỏng'), 'mất khoá'], [/Tích điện/, 'nạp điện'], [V('(?:vào|về|trong) kho'), 'rương'], [/Kho (?:đầy|đồ của bạn)/, 'Rương'], [V('[Yy]ểm [Bb]ùa'), 'dán bùa'], [V('(?:lên|[Đđ]ời) (?:đời|kế)'), 'bậc'], [/đấu trường|[Tt]rận bóng/, 'người chơi khác'], [/(?<![\p{L}\d])XP(?!\p{L})/u, 'kinh nghiệm'], [/Khách lạ/, 'Hàng lạ'], [/một ít|một chút sức/, 'con số cụ thể'], [/—|–/, 'dấu phẩy hoặc dấu chấm']];
const vocab = (id, s) => { for (const [re, w] of VOCAB) { const m = s.match(re); if (m) err(id, `"${m[0]}" phải là "${w}": "${s.slice(0, 120)}"`); } };
/** Luật chung cho một câu đã điền số. */
const say = (id, s, max) => { lines++; const n = wc(s); words += n; vocab(id, s); if (max && n > max) err(id, `${n} chữ, tối đa ${max}: "${s}"`); if (/(?<![\d,])[+−-]?0(?![\d,])\s*%?/.test(s)) err(id, `có số 0: "${s}"`); if (/NaN|undefined|null|[{}<>]/.test(s)) err(id, `lỗi điền số: "${s}"`); if (/\d,\d{2,}/.test(s) && !/0,0\d/.test(s) && !/0,(?:12|15|25)/.test(s)) err(id, `số quá lẻ: "${s}"`); const p = s.search(new RegExp(L + '[Nn]ó' + R, 'u')); if (p >= 0 && !/địch|[Mm]ón|bùa|dấu|đuôi|nấm|đồ cổ|Thời gian/i.test(s.slice(0, p))) err(id, `"nó" là ai? "${s}"`); };
/** Hình đi kèm số phải nằm trong một câu có chữ, không đứng trơ. */
const html = (id, h) => { const t = strip(h); if (wc(t) < 2) err(id, `chỉ có hình, không có chữ: "${t}"`); for (const m of h.matchAll(/<b>([^<]*)<\/b><\/span><\/span>/g)) { const before = strip(h.slice(0, m.index)).slice(-24), after = strip(h.slice(m.index + m[0].length)).slice(0, 14); if (!/\p{L}/u.test(before) || (!/%/.test(m[1]) && !/^\p{L}/u.test(after))) err(id, `số trơ không tên: "${before}${m[1]} ${after}"`); } };

// ── Câu của món và bí kíp
const dir = new URL('../js/data/brief/', import.meta.url), all = {}, nums = (s) => (s.match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(',', '.'));
for (const f of fs.readdirSync(dir)) { if (!/^(p\d|bk)\.js$/.test(f) || (only && f !== only + '.js')) continue; const M = await import(new URL(f, dir)), m = M.default; for (const id in M.SAME_ID || {}) all['bk:' + id] = M.SAME_ID[id]; for (const id in m) { if (all[id]) err(id, 'có ở hai tệp'); all[id] = m[id]; } }
/** Số viết bằng chữ trong câu gốc cũng tính là có. */
const WORDN = { 'một nửa': 50, 'nửa': 50, 'gấp rưỡi': 50 };
for (const id in all) {
  const bk = id.startsWith('bk:'), p = bk ? null : PART[id], t = p ? null : TRAINING[bk ? id.slice(3) : id]; if (!p && !t) { err(id, 'không có món hay bí kíp này'); continue; }
  const B = all[id], src = [p ? p.text : t.text, ...(p ? [1, 2, 3].map((i) => p.perks?.[i]?.text || '') : [])];
  const ALL = src.join(' ').replace(/thứ tư/g, '4'); src.forEach((s, i) => { const b = B[i] || ''; if (s && !b) return err(id, `thiếu câu bậc ${i + 1}: "${s}"`); if (!s && b) return err(id, `bậc ${i + 1} không có khả năng thêm`); if (!b) return;
    for (const m of b.matchAll(/<([a-z]+)!? ?([^>]*)>/g)) if (!TOKENS[m[1]] || !m[2]) err(id, `thẻ sai <${m[1]} ${m[2]}>`);
    for (const m of b.matchAll(/\{(\w+)(?:\*\d+)?\}/g)) if (!(p ? p.v : t.v)?.[m[1]]) err(id, `chỗ điền ${m[0]} không có trong số của nó`);
    const N = new Set(nums(ALL)); for (const w in WORDN) if (s.includes(w)) N.add(String(WORDN[w])); for (const x of nums(b.replace(/\{[^}]*\}/g, ''))) if (!N.has(x) && !(x === '1' && /đầu|một/.test(s)) && !(x === '100' && /\*100/.test(b)) && !(x === '10' && /\*10/.test(b))) err(id, `số ${x} không có trong câu gốc: "${s}"`); if (!/[.]$/.test(b)) err(id, `thiếu dấu chấm cuối: "${b}"`); });
  if (p) { for (let k = 0; k < 4; k++) { say(`${id}@${k}`, partSay(id, k), 24); html(`${id}@${k}`, partBrief({ id, tier: k }, strip)); if (k) html(`${id}@${k - 1}→${k}`, partUp({ id, tier: k - 1 }, k, strip)); } for (const k of [1, 2, 3]) if (B[k]) say(`${id} bậc ${k + 1}`, partSay(id, 3, k), 18); if (!show || show === 'món') out.push(`${id}: ${partSay(id, 0)} | ${[1, 2, 3].map((k) => partSay(id, 3, k)).join(' | ')}`); }
  else for (let k = 0; k < 4; k++) { const q = `${bk ? id.slice(3) : id}@${k}`; say('bí kíp ' + q, trSay(q), 20); if (trSay(q).length > 72) err(q, `${trSay(q).length} ký tự, thẻ chỉ đủ ba dòng (72)`); html('bí kíp ' + q, trBrief(q, strip, true)); if (!k && show === 'bk') out.push(`${q}: ${trSay(q)}`); }
}
if (!only) {
  for (const p of PARTS) if (!all[p.id]) err(p.id, 'chưa có câu ngắn'); for (const id of TRAINING_ALL) if (!all[PART[id] ? 'bk:' + id : id]) err(id, 'bí kíp chưa có câu ngắn');
  // ── Câu đầy đủ sau nút i: không giới hạn độ dài nhưng cùng một bộ từ
  for (const p of PARTS) { for (let k = 0; k < 4; k++) say(`${p.id}@${k} câu dài`, describe(p, k)); for (const k of p.perks) if (k) say(`${p.id} khả năng dài`, k.text); if (show === 'long') out.push(`${p.id}: ${describe(p, 0)} | ${p.perks.filter(Boolean).map((k) => k.text).join(' | ')}`); } for (const id of TRAINING_ALL) for (let k = 0; k < 4; k++) say(`bí kíp ${id}@${k} câu dài`, trText(`${id}@${k}`));
  // ── Địch, linh thú, bùa, tuyệt kỹ, lối chơi, từ khoá
  for (const r of RIVALS) { const h = fightLine(r.trickText); if (!h) { err(r.id, 'địch chưa có câu ngắn (data/brief/foe.js)'); continue; } say('địch ' + r.id, strip(h), 7); say('địch ' + r.id + ' câu dài', r.trickText.replace(/Đồ Ăn của nó|lấy được quá 4% khoá tối đa của nó|sát thương nó|khoá tối đa của nó|9 sát thương, nó/g, 'món')); if (show === 'foe') out.push(`${r.name}: ${strip(h)}`); }
  for (const b of BEAST_IDS) for (const t of [BEASTS[b].passiveText, ultText(b, 1)]) { const h = fightLine(t); if (!h) err(b, 'thiếu câu ngắn'); else { say('linh thú ' + b, strip(h), 18); html('linh thú ' + b, h); } say('linh thú ' + b + ' câu dài', t.replace(/[{}]/g, '')); if (show === 'foe') out.push(`${b}: ${strip(h)}`); }
  for (const c in CHARMS) { const h = charmLine(c); if (!h) err(c, 'bùa chưa có câu'); else say('bùa ' + c, strip(h), 12); for (let n = 1; n < 4; n++) for (let k = 0; k < 4; k++) say('bùa ' + c + ' câu dài', charmText(c, n, k)); if (show === 'foe') out.push(`${c}: ${strip(h)}`); }
  for (const c of COMBOS) say('tuyệt kỹ ' + c.id, c.text, 26); for (const b of BUILDS) say('lối ' + b.id, b.text, 20); for (const [, n, a, b] of TERMS) { say('từ ' + n, a.replace('Về 0', 'Cạn')); say('từ ' + n, b.replace('về 0', 'cạn'), 10); }
  // ── Nhiệm vụ, quà linh thú
  for (const p in QUEST) for (const q of QUEST[p]) say('nhiệm vụ ' + q.id, q.text, 7); for (const b in BEAST_GIFT) for (const g of BEAST_GIFT[b]) say('quà ' + g.id, g.text, 9);
  // ── Nơi ghé: mọi lựa chọn, thử với cả năm linh thú và một bàn có đồ
  for (const b of BEAST_IDS) { const r = Run.create(b, 7), s = r.s; r.takeGift(0); s.day = 5; s.gold = 30; for (const id of ['nanh-than', 'dao-xung', 'mai-rua']) s.bench.push(r.item(id, 1)); s.training = ['no-khi@0', 'gai-mit@0'];
    for (const id in ENC) { const e = ENC[id]; let o = []; try { o = e.options?.(r) || []; } catch (x) { err(id, 'không dựng được lựa chọn: ' + x.message); } const g = goodsText(e, o); say('nơi ghé ' + id, g, 8); vocab('nơi ghé ' + id, e.text); if (g === 'Chuyện lạ') err(id, 'không nói được nơi này có gì'); if (show === 'event' && b === 'bach-ho') out.push(`${e.name}: ${g}`); let n = 0; for (const x of o) { const t = strip(optLine(x, [], null)); n += wc(t); say(`${id}, ${x.name}`, t, 14); vocab(`${id}, ${x.name}`, x.name + '. ' + x.text); if (show === 'event' && b === 'bach-ho') out.push(`    ${x.name}: ${t}`); } if (n > 30) err(id, `${o.length} lựa chọn cộng lại ${n} chữ, tối đa 30`); } }
  // ── Mẩu tin trong hộp xem: phần hiện ra phải có chữ, không chỉ hình và số
  for (const f of ['js/main.js', 'js/ui/widgets.js']) for (const m of fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/(?<![\w.])fact\(`((?:[^`$]|\$(?!\{)|\$\{(?:[^{}`]|`[^`]*`|\{[^{}]*\})*\})*)`/g)) { const t = m[1].replace(/<[^>]+>/g, ' ').replace(/\$\{(?:ICON|icon)[^}]*\}/g, ' '), named = /\$\{(?:n|ch\.name|k\.name|TIERS|holes)/.test(t); if (!named && !/\p{L}{2,}/u.test(t.replace(/\$\{(?:[^{}`]|`[^`]*`|\{[^{}]*\})*\}/g, ''))) err(f, `mẩu tin không có chữ: ${m[1].slice(0, 80)}`); }
  // ── Chữ viết thẳng trong giao diện
  for (const f of ['js/main.js', 'js/ui/fight.js', 'js/ui/result.js', 'js/ui/versus.js', 'js/ui/widgets.js', 'js/ui/hands.js', 'js/ui/pro.js', 'js/run/run.js', 'index.html']) fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').forEach((l, i) => { if (/^const GIVES/.test(l) || /^\s*(\/\/|\/?\*)/.test(l)) return; l = l.replace(/\/\*.*?\*\//g, '').replace(/<!--.*?-->/g, '').replace(/(^|[;}),]\s*)\/\/ .*$/, '$1').replace(/\/(?:\\.|[^/\n])+\/[gu]+/g, ''); for (const m of l.matchAll(/(?<=['`>"}])([^'`<>"{}$]*[à-ỹÀ-Ỹ][^'`<>"{}$]*)(?=['`<"$])/g)) vocab(`${f}:${i + 1}`, m[1].trim()); });
}
if (print) console.log(out.join('\n')); const uniq = [...new Set(bad)];
console.log(uniq.slice(0, 80).join('\n')); console.log(`${Object.keys(all).length} mục, ${lines} câu, trung bình ${(words / Math.max(1, lines)).toFixed(1)} chữ một câu, ${uniq.length} lỗi`); process.exit(uniq.length ? 1 : 0);
