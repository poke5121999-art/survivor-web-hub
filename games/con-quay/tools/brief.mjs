// Kiểm dòng ngắn của món và bí kíp theo docs/BRIEF.md: node tools/brief.mjs [nhóm]. Thoát 1 nếu sai; không ghi nhóm thì đòi đủ mọi món và bí kíp.
import fs from 'node:fs'; import { PARTS, PART } from '../js/data/parts.js'; import { TRAINING, TRAINING_ALL } from '../js/data/training.js';
export const TOK = 'hit struck clash cd start heavy wall ult low fire win day sell buy if dmg burn poison charge shield heal lock spin drain rage stun freeze slow push pull crit evade haste again grow gold xp atk weak left right adj opp self all lua set gio dat am thep doc thu may no luoi nhac co an'.split(' ');
const dir = new URL('../js/data/brief/', import.meta.url), only = process.argv[2], all = {}, bad = []; const err = (id, m) => bad.push(`${id}: ${m}`);
for (const f of fs.readdirSync(dir)) { if (f === 'index.js' || (only && f !== only + '.js')) continue; const M = await import(new URL(f, dir)), m = M.default; for (const id in M.SAME_ID || {}) all['bk:' + id] = M.SAME_ID[id]; for (const id in m) { if (all[id]) err(id, 'có ở hai tệp'); all[id] = m[id]; } }
const nums = (s) => (s.match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(',', '.'));
let words = 0, lines = 0, long = 0;
for (const id in all) {
  const bk = id.startsWith('bk:'), p = bk ? null : PART[id], t = p ? null : TRAINING[bk ? id.slice(3) : id]; if (!p && !t) { err(id, 'không có món hay bí kíp này'); continue; } const L = all[id], src = [p ? p.text : t.text, ...(p ? [1, 2, 3].map((i) => p.perks?.[i]?.text || '') : [])];
  src.forEach((s, i) => { const b = L[i] || ''; if (s && !b) return err(id, `thiếu dòng đời ${i + 1}: "${s}"`); if (!s && b) return err(id, `đời ${i + 1} không có khả năng thêm`); if (!b) return;
    const seg = b.split('|'); if (seg.length > (i ? 1 : 2)) err(id, `quá nhiều dòng ở đời ${i + 1}`);
    for (const l of seg) { for (const m of l.matchAll(/<([a-z]+)(?: ([^>]*))?>/g)) if (!TOK.includes(m[1])) err(id, 'thẻ lạ <' + m[1] + '>'); const w = l.replace(/<[^>]*>/g, ' ').replace(/[.,:;+×x%()\d{}*]/g, ' ').trim().split(/\s+/).filter(Boolean).length; words += w; lines++; if (w > 7) { long++; err(id, `${w} chữ: "${l}"`); } if (/—|–|\bpart\b/i.test(l)) err(id, `chữ cấm: "${l}"`); if (!/</.test(l)) err(id, `không có biểu tượng nào: "${l}"`); }
    for (const m of b.matchAll(/\{(\w+)(?:\*\d+)?\}/g)) if (!s.includes(m[0])) err(id, `chỗ điền ${m[0]} không có trong câu gốc`);
    const N = new Set(nums(s)); for (const x of nums(b.replace(/\{[^}]*\}/g, ''))) if (!N.has(x)) err(id, `số ${x} không có trong câu gốc: "${s}"`); });
}
if (!only) { for (const p of PARTS) if (!all[p.id]) err(p.id, 'chưa có dòng ngắn'); for (const id of TRAINING_ALL) if (!all[PART[id] ? 'bk:' + id : id]) err(id, 'bí kíp chưa có dòng ngắn'); }
console.log(bad.slice(0, 60).join('\n')); console.log(`${Object.keys(all).length} mục, ${lines} dòng, trung bình ${(words / Math.max(1, lines)).toFixed(1)} chữ một dòng, ${bad.length} lỗi`); process.exit(bad.length ? 1 : 0);
