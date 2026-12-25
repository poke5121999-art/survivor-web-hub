// node tools/bake-lite.mjs : nướng lại ảnh sân của bậc nhẹ (art/lite-<sân>.webp). Chạy khi arena.js hay ảnh nền sân đổi.
import fs from 'node:fs'; import path from 'node:path'; import { ROOT, serve, launch } from './shoot.mjs';
const { s, base } = await serve(), b = await launch(), kill = setTimeout(() => { console.error('quá 120 giây'); process.exit(2); }, 120000), p = await b.newPage({ viewport: { width: 1200, height: 800 } }); p.on('pageerror', (e) => console.error('LỖI', e.message)); p.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 900)));
await p.goto(base + 'tools/bake.html'); await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
const mean = (u) => p.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.drawImage(i, 0, i.height * 0.12, i.width / 2, i.height * 0.5, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let n = 0; for (let k = 0; k < d.length; k += 4) n += d[k] + d[k + 1] + d[k + 2]; return n / 3072; }, u);
for (const t of ['temple', 'market', 'toyshop']) {
  let u, m = 0; for (let k = 0; k < 6 && m < 25; k++) { u = await p.evaluate((t) => BAKE(t), t); m = await mean(u); } // máy đồ hoạ đang quá tải có lúc bỏ sót cả lòng bát: ảnh đen thì nướng lại
  if (m < 25) { console.error('ảnh sân ' + t + ' bị đen, không ghi'); process.exitCode = 1; continue; }
  const d = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(ROOT, `games/con-quay/art/lite-${t}.webp`), d); console.log(t, d.length, 'sáng', m.toFixed(0));
}
clearTimeout(kill); await b.close(); s.close();
