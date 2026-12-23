// node tools/stamp.mjs <rev> — đóng số bản vào index.html. Mọi module con được đổi địa chỉ qua importmap nên trình duyệt không giữ mã cũ;
// ảnh, tiếng lấy lại đúng ?v= từ import.meta.url của module gọi nó.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rev = process.argv[2]; if (!/^\d{8}[a-z]+$/.test(rev || '')) { console.error('thiếu số bản, vd 20261223a'); process.exit(1); }
const list = []; const walk = (d) => { for (const f of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = d + '/' + f.name; if (f.isDirectory()) walk(p); else if (/\.js$/.test(f.name)) list.push('./' + p); } }; walk('js'); walk('vendor');
const map = { imports: { three: `./vendor/three.module.min.js?v=${rev}`, ...Object.fromEntries(list.sort().map((p) => [p, `${p}?v=${rev}`])) } };
const f = path.join(root, 'index.html'); let s = fs.readFileSync(f, 'utf8');
s = s.replace(/<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">${JSON.stringify(map)}</script>`).replace(/\?v=[\w]+(?=")/g, (m, i) => `?v=${rev}`).replace(/(href="css\/[a-z]+\.css)(\?v=\w+)?"/g, `$1?v=${rev}"`).replace(/src="js\/main\.js(\?v=\w+)?"/, `src="js/main.js?v=${rev}"`);
fs.writeFileSync(f, s); console.log('đã đóng', rev, 'cho', list.length, 'module');
