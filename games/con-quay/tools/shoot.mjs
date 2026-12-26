// node tools/shoot.mjs <đường dẫn trang + query> <ảnh ra.png> [rộng=1440] [cao=auto]  — chụp trang tĩnh bằng Chrome thật (có GPU), không mở cửa sổ.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const WIN = process.platform === 'win32', LINUX_PW = path.join(os.homedir(), 'twt-pw/node_modules/playwright-core');
export const { chromium } = require(process.env.PLAYWRIGHT || (!WIN ? LINUX_PW : path.join(process.env.APPDATA || '', 'npm/node_modules/@playwright/cli/node_modules/playwright-core')));
export const ROOT = process.env.CQ_BUILD ? path.resolve(process.env.CQ_BUILD) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
// serve(): công cụ soát các giải 1 tới 5, mở thẳng chế độ giải cũ. serve(1): trang đúng như người chơi thấy (Hành Trình).
export const serve = (road) => new Promise((ok) => { const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(!e && !road && f.endsWith('index.html') ? String(b).replace('<head>', '<head><script>window.CQ_LEAGUES=1</script>') : b); }); }).listen(0, '127.0.0.1', () => ok({ s, base: `http://127.0.0.1:${s.address().port}/games/con-quay/` })); });
// Cả máy tối đa 3 Chrome chụp ảnh cùng lúc: giữ một chỗ bằng thư mục khoá, chỗ bỏ quên quá 10 phút thì lấy lại.
const LOCK = WIN ? 'D:/con-quay-ref/locks' : path.join(os.tmpdir(), 'cq-locks');
async function slot() {
  fs.mkdirSync(LOCK, { recursive: true });
  for (let t = 0; t < 900; t++) {
    for (let i = 1; i <= (+process.env.CQ_SLOTS || 3); i++) { const d = `${LOCK}/${i}`; try { fs.mkdirSync(d); return () => fs.rmSync(d, { recursive: true, force: true }); } catch { try { if (Date.now() - fs.statSync(d).mtimeMs > 600000) fs.rmSync(d, { recursive: true, force: true }); } catch { /* vừa nhả */ } } }
    await new Promise((r) => setTimeout(r, 700));
  }
  throw new Error('chờ chỗ chụp quá lâu');
}
// Mặc định thử trên điện thoại cắm USB (tools/phone.mjs); CQ_PC=1 mới mở Chrome ẩn trên PC, chỉ khi chủ dự án cho.
export const launch = async () => { if (!process.env.CQ_PC && WIN) return (await import('./phone.mjs')).launchPhone(); const free = await slot(); process.on('exit', free); try { const b = await chromium.launch({ channel: 'chrome', headless: true, args: [WIN ? '--use-angle=d3d11' : '--use-angle=gl-egl' /* Linux: đường khác thì rớt mảnh hoặc chạy bằng CPU */, '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }); b.on('disconnected', free); return b; } catch (e) { free(); throw e; } };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , url, out, w = 1440, h] = process.argv, { s, base } = await serve(), b = await launch(), kill = setTimeout(() => { console.error('quá 90 giây'); process.exit(2); }, 90000), p = await b.newPage({ viewport: { width: +w, height: +(h || 900) } });
  p.on('pageerror', (e) => console.error('LỖI TRANG', e.message)); p.on('console', (m) => m.type() === 'error' && console.error(m.text().slice(0, 600)));
  await p.goto(base + url); await p.waitForFunction(() => window.READY, null, { timeout: 60000 }).catch(() => console.error('trang không READY'));
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  await p.screenshot({ path: out, fullPage: !h }); console.log(JSON.stringify(await p.evaluate(() => window.INFO || null)));
  clearTimeout(kill); await b.close(); s.close();
}
