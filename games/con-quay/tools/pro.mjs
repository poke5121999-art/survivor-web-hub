// node tools/pro.mjs [phút=4] : tìm bản mạnh nhất của từng lối chơi (bậc Kim cương, đủ sáu cung, khảm, bùa, bí kíp) rồi ghi js/data/pro.js kèm bảng thắng thua.
import fs from 'node:fs';
import { PARTS, PART } from '../js/data/parts.js';
import { BUILDS, CHARM_IDS } from '../js/data/combos.js';
import { BEAST_IDS, BEASTS } from '../js/data/beasts.js';
import { TRAINING, TRAINING_ALL } from '../js/data/training.js';
import { runMatch } from '../js/sim/match.js';

const T1 = Date.now() + (+process.argv[2] || 4) * 60000, N = BUILDS.length, r = Math.random, LV = 12, SL = ['disk', 'joint', 'tip', 'launcher'];
// Món lớn dần thì tính như đã qua chừng 10 trận thắng, đúng lúc cuối lượt.
const fat = (it) => { const p = PART[it.id], v = p.v || {}, f = p.tags.includes('an') || /lớn thêm|mạnh thêm|vĩnh viễn/.test(p.text + p.perks.map((k) => k?.text || '').join()); if (f) it.grow = Math.round(p.on?.grow ? p.on.grow(Object.fromEntries(Object.entries(v).map(([k, a]) => [k, a[3]]))) * 10 : 14); return it; };
const any = (l) => l[Math.floor(r() * l.length)], ranks = (t) => (TRAINING[t].max ? t + '@' + TRAINING[t].max : t);

function make(b) {
  const pool = [...b.key, ...b.plus].filter((i) => PART[i]), solo = b.id === 'docco', same = PARTS.filter((p) => p.slot === 'ring' && !p.starter && (p.el === b.el || p.el === 'thep'));
  const must = b.key.filter((i) => PART[i]?.slot === 'ring').sort((x, y) => PART[y].size - PART[x].size || r() - 0.5), extra = pool.filter((i) => PART[i].slot === 'ring' && !must.includes(i)).sort(() => r() - 0.5), ring = [], left = [];
  let used = 0; const put = (id) => { const n = PART[id].size; if (used + n > 6) return false; ring.push({ id, tier: 3, at: used, in: [] }); used += n; return true; };
  for (const i of [...must, ...(solo ? [] : extra)]) if (!put(i)) left.push(i);
  for (let g = 0; !solo && used < 6 && g < 60; g++) { const p = any(same); if (!ring.some((x) => x.id === p.id)) put(p.id); }
  for (const h of ring) while (h.in.length < PART[h.id].size - 1) { const k = left.findIndex((i) => PART[i].size === 1), id = k >= 0 ? left.splice(k, 1)[0] : any(same.filter((p) => p.size === 1)).id; h.in.push({ id, tier: 3 }); }
  for (const x of ring) { if (r() < 0.3) x.mod = r() < 0.5 ? 1 : -1; if (r() < 0.8) x.charm = any(CHARM_IDS); fat(x); x.in.forEach(fat); }
  const s = { core: r() < 0.7 ? BEAST_IDS.find((x) => BEASTS[x].el === b.el) || any(BEAST_IDS) : any(BEAST_IDS), level: LV, lock: 8000, show: 1, gold: 30, rage: 20, ring, training: [] };
  for (const z of SL) { const l = pool.filter((i) => PART[i].slot === z); s[z] = { id: l.length ? any(l) : any(PARTS.filter((p) => p.slot === z && !p.starter)).id, tier: 3 }; }
  const tr = TRAINING_ALL.filter((t) => TRAINING[t].el === b.el || TRAINING[t].el === 'thep');
  while (s.training.length < Math.min(5, tr.length)) { const t = ranks(any(tr)); if (!s.training.includes(t)) s.training.push(t); }
  return s;
}
function mutate(b, s) {
  const n = make(b), o = structuredClone(s), k = Math.floor(r() * 5);
  if (k === 0) o.ring = n.ring; else if (k === 1) o.training[Math.floor(r() * o.training.length)] = any(n.training); else if (k === 2) { const z = any(SL); o[z] = n[z]; } else if (k === 3) any(o.ring).charm = any(CHARM_IDS); else o.core = n.core;
  o.training = [...new Set(o.training)]; return o;
}
const duel = (a, b, n, sd = 0) => { let w = 0; for (let i = 0; i < n; i++) { const f = i & 1, x = runMatch(f ? { ...b, name: 'b' } : { ...a, name: 'a' }, f ? { ...a, name: 'a' } : { ...b, name: 'b' }, sd + i * 7 + 1); w += (x.win === 0) !== !!f; } return w / n; };
const best = BUILDS.map((b) => make(b)), fit = (s, i, ks, sd) => { let w = 0; for (const k of ks) w += duel(s, best[k], 1, sd + k * 31); return w / ks.length; };
// So bản mới với bản đang giữ trên cùng một nhóm đối thủ và cùng seed; lối đang yếu được thử nhiều hơn.
const sc = best.map(() => 0.5); let it = 0;
while (Date.now() < T1) {
  let i = it++ % N; if (it > N && r() < 0.6) { const l = [0, 0, 0].map(() => Math.floor(r() * N)); i = l.sort((a, b) => sc[a] - sc[b])[0]; }
  const ks = []; while (ks.length < 12) { const k = Math.floor(r() * N); if (k !== i && !ks.includes(k)) ks.push(k); } const sd = Math.floor(r() * 1e5), c = it < N * 3 ? make(BUILDS[i]) : mutate(BUILDS[i], best[i]), a = fit(c, i, ks, sd), b = fit(best[i], i, ks, sd);
  if (a > b) best[i] = c; sc[i] = sc[i] * 0.7 + Math.max(a, b) * 0.3;
}
const WR = best.map((a, i) => best.map((b, j) => (i === j ? 50 : j > i ? Math.round(duel(a, b, 20, 1000) * 100) : 0)));
for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) WR[i][j] = 100 - WR[j][i];
const out = best.map((s, i) => ({ build: BUILDS[i].id, wr: Math.round(WR[i].reduce((a, x, j) => a + (j === i ? 0 : x), 0) / (N - 1)), spec: s })), ord = out.map((_, i) => i).sort((a, b) => out[b].wr - out[a].wr);
fs.writeFileSync(new URL('../js/data/pro.js', import.meta.url), `// Sinh bằng tools/pro.mjs: bản mạnh nhất tìm được của từng lối chơi, và bảng thắng trên 100 trận của từng cặp.\nexport const PRO = ${JSON.stringify(ord.map((i) => out[i]))};\nexport const PRO_WR = ${JSON.stringify(ord.map((i) => ord.map((j) => WR[i][j])))};\n`);
console.log(it, 'lần thử');
for (const i of ord) console.log(out[i].wr + '%', BUILDS[i].name, out[i].spec.core, out[i].spec.ring.map((x) => x.id + (x.charm ? '*' + x.charm : '') + (x.in.length ? '[' + x.in.map((y) => y.id) + ']' : '')).join(' '));
