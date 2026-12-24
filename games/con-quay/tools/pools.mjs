// Lập pool sạp riêng cho từng linh thú: node tools/pools.mjs → js/data/pools.js
// Theo The Bazaar: hero nào sạp nấy, gần như không chung món. Món cùng hệ thuộc hẳn linh thú hệ đó. Thép và Độc không có linh thú chủ nên mỗi món vòng
// chỉ chia cho 3 trên 5 linh thú hợp nó nhất; đĩa, khớp, mũi, bệ phóng thì ai cũng mua được. Ràng buộc: mỗi lối chơi và tuyệt kỹ phải có ít nhất một linh thú ráp trọn từ sạp nhà.
import fs from 'node:fs';
import { PARTS, PART } from '../js/data/parts.js'; import { BEASTS, BEAST_IDS } from '../js/data/beasts.js'; import { COMBOS, BUILDS } from '../js/data/combos.js';
const SHARE = 3, sold = (id) => PART[id] && !PART[id].src && !PART[id].starter, el = (b) => BEASTS[b].el, byEl = Object.fromEntries(BEAST_IDS.map((b) => [el(b), b]));
const extra = Object.fromEntries(BEAST_IDS.map((b) => [b, new Set()])), has = (b, id) => PART[id].el === el(b) || extra[b].has(id), give = (b, id) => { if (sold(id) && !has(b, id)) extra[b].add(id); };
const wide = PARTS.filter((p) => sold(p.id) && ['thep', 'doc'].includes(p.el)), ring = wide.filter((p) => p.slot === 'ring' || p.slot === 'bag');
for (const p of wide) if (!ring.includes(p)) BEAST_IDS.forEach((b) => give(b, p.id));
// đồ khởi đầu và mũi hợp lối chạy của từng con thì sạp nhà phải có
const TIP = { 'chu-tuoc': ['mui-cao-su', 'mui-phang'], 'thanh-long': ['mui-dem-tu', 'mui-cao-su', 'mui-phang'], 'bach-ho': ['mui-cao-su', 'mui-phang'], 'huyen-vu': ['mui-bi', 'mui-kim'], 'cuu-vi-ho': ['mui-kim', 'mui-bi'] };
for (const b of BEAST_IDS) [...BEASTS[b].start, BEASTS[b].tip, ...TIP[b]].forEach((id) => give(b, id));
const near = (b, id) => { // món này hay đi cùng đồ của linh thú b tới đâu
  let v = 0; for (const C of COMBOS) if (C.need.flat().includes(id)) v += 2 * C.need.flat().filter((x) => PART[x]?.el === el(b)).length / C.need.flat().length;
  for (const B of BUILDS) { const l = [...B.key, ...B.plus]; if (l.includes(id)) v += 3 * l.filter((x) => PART[x]?.el === el(b)).length / l.length; }
  const mine = PARTS.filter((q) => sold(q.id) && q.el === el(b)); for (const t of PART[id].tags) v += 1.5 * mine.filter((q) => q.tags.includes(t)).length / mine.length; return v;
};
const core = (B) => [...B.key.filter(sold), ...B.plus.filter(sold).slice(0, Math.ceil(B.plus.filter(sold).length / 2))], count = (id) => BEAST_IDS.filter((b) => has(b, id)).length;
for (const B of BUILDS) { // lối có chủ thì chủ đủ đồ; lối Thép, Độc thì chia cả bộ cho 2 linh thú hợp nhất, để không ai cầm nửa bộ
  const l = core(B), home = byEl[B.el]; if (home) { l.forEach((id) => give(home, id)); continue; }
  const r = BEAST_IDS.map((b) => [b, l.reduce((a, id) => a + near(b, id) + (has(b, id) ? 1 : 0), 0) - extra[b].size * 0.12]).sort((x, y) => y[1] - x[1]); for (const [b] of r.slice(0, 2)) l.forEach((id) => give(b, id));
}
const miss = (b, C) => C.need.flatMap((n) => { const l = Array.isArray(n) ? n : [n]; return l.some((x) => has(b, x) || PART[x].src) ? [] : [l.find(sold)]; }).filter(Boolean);
for (const C of COMBOS) { const l = BEAST_IDS.map((b) => [b, miss(b, C)]).sort((x, y) => x[1].length - y[1].length || extra[x[0]].size - extra[y[0]].size); l[0][1].forEach((id) => give(l[0][0], id)); }
for (const p of ring) while (count(p.id) < SHARE) { const b = BEAST_IDS.filter((x) => !has(x, p.id)).sort((x, y) => near(y, p.id) - extra[y].size * 0.15 - (near(x, p.id) - extra[x].size * 0.15))[0]; give(b, p.id); }
const pool = Object.fromEntries(BEAST_IDS.map((b) => [b, PARTS.filter((p) => sold(p.id) && has(b, p.id)).map((p) => p.id)]));
for (const b of BEAST_IDS) { const o = BEAST_IDS.filter((x) => x !== b).map((x) => pool[b].filter((i) => pool[x].includes(i)).length / pool[b].length); const m = PARTS.filter((p) => p.slot === 'ring' && pool[b].includes(p.id));
  console.log(b.padEnd(11), 'sạp', pool[b].length, '(vòng', m.length + ')', '| trùng với linh thú khác', o.map((x) => Math.round(x * 100) + '%').join(' '), '| tuyệt kỹ', COMBOS.filter((C) => !miss(b, C).length).length + '/' + COMBOS.length, '| lối đủ đồ', BUILDS.filter((B) => core(B).every((i) => has(b, i))).length + '/' + BUILDS.length); }
const bad = [...COMBOS.filter((C) => BEAST_IDS.every((b) => miss(b, C).length)), ...BUILDS.filter((B) => BEAST_IDS.every((b) => core(B).some((i) => !has(b, i))))]; if (bad.length) { console.error('không ai ráp được:', bad.map((x) => x.id)); process.exit(1); }
fs.writeFileSync(new URL('../js/data/pools.js', import.meta.url), `// Sinh bởi tools/pools.mjs, đừng sửa tay. Ngoài món cùng hệ, sạp của từng linh thú còn bán những món này.\nexport const POOL = ${JSON.stringify(Object.fromEntries(BEAST_IDS.map((b) => [b, [...extra[b]].sort()])))};\n`);
