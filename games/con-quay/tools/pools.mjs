// Lập pool sạp riêng cho từng linh thú: node tools/pools.mjs → js/data/pools.js
// Gốc: món cùng hệ + Thép + Độc (hai hệ chung). Mượn thêm món hệ khác vừa đủ để mỗi tuyệt kỹ và mỗi lối chơi có ít nhất một linh thú ráp được hoàn toàn từ sạp nhà.
import fs from 'node:fs';
import { PARTS, PART } from '../js/data/parts.js'; import { BEASTS, BEAST_IDS } from '../js/data/beasts.js'; import { COMBOS, BUILDS } from '../js/data/combos.js';
const sold = (id) => PART[id] && !PART[id].src && !PART[id].starter, own = (b, id) => ['thep', 'doc', BEASTS[b].el].includes(PART[id].el);
const lend = Object.fromEntries(BEAST_IDS.map((b) => [b, new Set()])), has = (b, id) => own(b, id) || lend[b].has(id), byEl = Object.fromEntries(BEAST_IDS.map((b) => [BEASTS[b].el, b]));
for (const B of BUILDS) { // lối chơi thuộc hệ nào thì linh thú hệ đó đủ món chính và quá nửa món phụ
  const b = byEl[B.el]; if (!b) continue; for (const k of B.key) if (sold(k) && !has(b, k)) lend[b].add(k);
  const plus = B.plus.filter(sold); for (const k of plus) if (plus.filter((x) => has(b, x)).length < Math.ceil(plus.length / 2) && !has(b, k)) lend[b].add(k);
}
const miss = (b, C) => C.need.flatMap((n) => { const l = (Array.isArray(n) ? n : [n]); if (l.some((x) => has(b, x) || PART[x].src)) return []; return [l.find(sold)]; }).filter(Boolean);
for (const C of COMBOS) { const l = BEAST_IDS.map((b) => [b, miss(b, C)]).sort((x, y) => x[1].length - y[1].length || lend[x[0]].size - lend[y[0]].size); for (const id of l[0][1]) lend[l[0][0]].add(id); }
const goal = Math.max(...BEAST_IDS.map((b) => PARTS.filter((p) => sold(p.id) && has(b, p.id)).length)), out = {};
for (const b of BEAST_IDS) { // bù cho mấy linh thú ít món: mượn món đi được với tuyệt kỹ của hệ mình
  const n = () => PARTS.filter((p) => sold(p.id) && has(b, p.id)).length;
  for (const C of COMBOS) { if (n() >= goal) break; const m = miss(b, C); if (m.length === 1 && C.need.flat().some((x) => PART[x].el === BEASTS[b].el)) lend[b].add(m[0]); }
  out[b] = [...lend[b]].sort();
  console.log(b, 'bán', n(), 'món, mượn', out[b].length, '| tuyệt kỹ ráp được từ sạp nhà', COMBOS.filter((C) => !miss(b, C).length).length + '/' + COMBOS.length);
}
fs.writeFileSync(new URL('../js/data/pools.js', import.meta.url), `// Sinh bởi tools/pools.mjs, đừng sửa tay. Món hệ khác mà sạp của từng linh thú vẫn bán; món cùng hệ, Thép và Độc thì luôn bán.\nexport const LEND = ${JSON.stringify(out, null, 1)};\n`);
