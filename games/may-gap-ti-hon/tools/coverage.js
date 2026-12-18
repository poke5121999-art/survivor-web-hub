// node games/may-gap-ti-hon/tools/coverage.js — đếm model trong manifest được mã game nhắc tới ('pack/tên').
// Một model tính là dùng khi chuỗi 'pack/tên' xuất hiện nguyên văn trong js/*.js (không tính tools/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const G = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const man = JSON.parse(fs.readFileSync(path.join(G, 'models', 'manifest.json'), 'utf8'));
const code = fs.readdirSync(path.join(G, 'js')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(G, 'js', f), 'utf8')).join('\n');
const used = [], unused = [];
for (const m of man.models) {
  const id = `${m.pack}/${m.name}`;
  (new RegExp(`['"\`]${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`).test(code) ? used : unused).push(id);
}
const byPack = {};
for (const m of man.models) { const p = byPack[m.pack] ||= { used: 0, total: 0 }; p.total++; if (used.includes(`${m.pack}/${m.name}`)) p.used++; }
console.log(`Phủ asset: ${used.length}/${man.models.length}`);
for (const [p, v] of Object.entries(byPack)) console.log(`  ${p.padEnd(11)} ${v.used}/${v.total}`);
if (unused.length) console.log(`Chưa dùng (${unused.length}):\n  ` + unused.join('\n  '));
process.exitCode = 0;
