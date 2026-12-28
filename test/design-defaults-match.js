/*
 * Số gốc hai bảng nâng cấp trên trang (data/design-defaults.js) phải bằng số gốc trong server (cloudcode lib/upgradeseed.js, nguồn duy nhất).
 *   node test/design-defaults-match.js [đường dẫn upgradeseed.js]     không truyền: đọc origin/main của D:/REPO_Meta/repo-2d-topdown-cloudcode
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const REPO = process.env.CLOUDCODE || 'D:/REPO_Meta/repo-2d-topdown-cloudcode';
const src = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : execFileSync('git', ['-C', REPO, 'show', 'origin/main:lib/upgradeseed.js'], { encoding: 'utf8', timeout: 30000 });
const m = { exports: {} };
new Function('module', 'exports', src)(m, m.exports);
const w = {};
new Function('window', fs.readFileSync(path.resolve(__dirname, '../data/design-defaults.js'), 'utf8'))(w);
const T = w.DESIGN_DEFAULTS.tables;
const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v);
let bad = 0;
for (const [table, seed] of [['upgrade_v2', m.exports.hero], ['weapon_upgrade', m.exports.weapon]]) {
  const page = T[table][0];
  const diff = [...new Set([...Object.keys(page), ...Object.keys(seed)])].filter((k) => JSON.stringify(sort(page[k])) !== JSON.stringify(sort(seed[k])));
  if (diff.length || T[table].length !== 1) bad++;
  console.log((diff.length ? '✘ ' : '✔ ') + table + (diff.length ? ' lệch ở: ' + diff.join(', ') : ' khớp số gốc của server'));
}
process.exit(bad ? 1 : 0);
