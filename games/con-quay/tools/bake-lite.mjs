// node tools/bake-lite.mjs : nướng lại ảnh sân của bậc nhẹ (art/lite-<sân>.webp). Chạy khi arena.js hay ảnh nền sân đổi.
import fs from 'node:fs'; import path from 'node:path'; import { ROOT, serve, launch } from './shoot.mjs';
const { s, base } = await serve(), b = await launch(), kill = setTimeout(() => { console.error('quá 120 giây'); process.exit(2); }, 120000), p = await b.newPage({ viewport: { width: 1200, height: 800 } }); p.on('pageerror', (e) => console.error('LỖI', e.message)); p.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 900)));
await p.goto(base + 'tools/bake.html'); await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
for (const t of ['temple', 'market', 'toyshop']) { const d = Buffer.from((await p.evaluate((t) => BAKE(t), t)).split(',')[1], 'base64'); fs.writeFileSync(path.join(ROOT, `games/con-quay/art/lite-${t}.webp`), d); console.log(t, d.length); }
clearTimeout(kill); await b.close(); s.close();
