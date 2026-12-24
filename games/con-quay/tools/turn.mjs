// node tools/turn.mjs [thư mục ảnh] : game chỉ có màn ngang. Máy đang dọc thì chỉ thấy màn nhắc xoay, bấm nút thì xin toàn màn hình và khoá ngang, xoay ngang thì lời nhắc tự tắt.
import { serve, launch } from './shoot.mjs'; import fs from 'node:fs';
const dir = process.argv[2] || 'turn'; fs.mkdirSync(dir, { recursive: true }); const kill = setTimeout(() => process.exit(2), 110000), { s, base } = await serve(), br = await launch(); let bad = 0;
const ok = (c, t) => { console.log(c ? 'đạt' : 'HỎNG', t); if (!c) bad++; };
for (const lock of [false, true]) {
  const c = await br.newContext({ viewport: { width: 423, height: 919 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => ok(false, e.message));
  await c.addInitScript((lock) => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); window.LK = []; Element.prototype.requestFullscreen = async () => { LK.push('full'); }; Object.defineProperty(ScreenOrientation.prototype, 'lock', { value: async (x) => { LK.push(x); if (!lock) throw new Error('không cho'); } }); }, lock);
  const shown = () => p.evaluate(() => { const e = document.querySelector('#rotate'), r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width >= innerWidth && r.height >= innerHeight && e.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)); });
  await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY); await p.waitForTimeout(400); ok(await shown(), 'máy dọc: màn nhắc xoay che hết game'); await p.screenshot({ path: `${dir}/doc-${lock}.png` });
  await p.tap('[data-r=go]'); await p.waitForTimeout(300); ok((await p.evaluate(() => LK.join())) === 'full,landscape', 'bấm nút thì xin toàn màn hình rồi khoá ngang'); ok(await shown(), 'máy chưa xoay thì vẫn nhắc');
  await p.setViewportSize({ width: 919, height: 423 }); await p.waitForTimeout(300); ok(!await shown(), 'xoay ngang thì lời nhắc tự tắt'); await p.tap('[data-t=new]'); await p.waitForTimeout(300); ok(await p.evaluate(() => CQ.screen === 'beasts'), 'chơi được ngay'); await p.tap('[data-start]'); await p.waitForTimeout(500);
  await p.setViewportSize({ width: 423, height: 919 }); await p.waitForTimeout(300); ok(await shown(), 'đang chơi mà xoay dọc thì nhắc lại'); await p.setViewportSize({ width: 919, height: 423 }); await p.waitForTimeout(400); ok(!await shown() && await p.evaluate(() => CQ.screen === 'run' && document.documentElement.scrollWidth <= innerWidth), 'xoay về thì chơi tiếp'); await p.screenshot({ path: `${dir}/ngang-${lock}.png` }); await c.close();
}
clearTimeout(kill); await br.close(); s.close(); process.exit(bad ? 1 : 0);
