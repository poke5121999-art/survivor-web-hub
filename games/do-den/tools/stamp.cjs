// node games/do-den/tools/stamp.cjs <rev>
// GitHub Pages đệm mọi file 10 phút, còn import giữa các module không mang ?v=. Import map trong index.html trỏ mọi
// module sang chính nó kèm ?v=<rev>, để main.js mới không chạy chung với sim.js cũ. Cùng cách với games/fish-bowl/tools/stamp.js.
'use strict';
const fs = require('fs');
const path = require('path');

const rev = process.argv[2];
if (!/^\d{8}[a-z]$/.test(rev || '')) {
  console.error('usage: node stamp.js <rev dạng 20261217a>');
  process.exit(1);
}
const G = path.join(__dirname, '..');
const modules = fs.readdirSync(path.join(G, 'js')).filter(f => f.endsWith('.js')).sort().map(f => `js/${f}`);
const imports = { three: `./vendor/three.module.min.js?v=${rev}`, './vendor/BufferGeometryUtils.js': `./vendor/BufferGeometryUtils.js?v=${rev}` };
for (const f of modules) imports[`./${f}`] = `./${f}?v=${rev}`;
const page = path.join(G, 'index.html');
const html = fs.readFileSync(page, 'utf8')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">\n${JSON.stringify({ imports }, null, 2)}\n</script>`)
  .replace(/\?v=\d{8}[a-z]/g, `?v=${rev}`);
fs.writeFileSync(page, html);
const games = path.join(G, '..', '..', 'data', 'games.js');
console.log(`games/do-den/index.html: ${modules.length} module gắn ?v=${rev}. Nhớ đặt rev: "${rev}" trong ${path.relative(process.cwd(), games)}.`);
