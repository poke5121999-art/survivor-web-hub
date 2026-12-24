// node tools/turn.mjs [thư mục ảnh] : kiểm phần xoay ngang trên máy cảm ứng giả lập. Bấm "Lượt mới" ở tư thế dọc phải xin toàn màn hình và khoá ngang;
// khoá không được thì phải nhắc xoay; bấm "Vẫn chơi dọc" thì thôi nhắc, tải lại vẫn nhớ; xoay ngang thì lời nhắc tự tắt.
import { serve, launch } from './shoot.mjs'; import fs from 'node:fs';
const dir = process.argv[2] || 'turn'; fs.mkdirSync(dir, { recursive: true }); const kill = setTimeout(() => process.exit(2), 110000), { s, base } = await serve(), br = await launch(); let bad = 0;
const ok = (c, t) => { console.log(c ? 'đạt' : 'HỎNG', t); if (!c) bad++; };
for (const lock of [false, true]) {
  const c = await br.newContext({ viewport: { width: 423, height: 919 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(); p.on('pageerror', (e) => ok(false, e.message));
  await c.addInitScript((lock) => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); window.LK = []; Element.prototype.requestFullscreen = async () => { LK.push('full'); }; Object.defineProperty(ScreenOrientation.prototype, 'lock', { value: async (x) => { LK.push(x); if (!lock) throw new Error('không cho'); } }); }, lock);
  await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelector('#rotate').hidden), 'màn chờ không nhắc'); await p.tap('[data-t=new]'); if (lock) await p.setViewportSize({ width: 919, height: 423 }); await p.waitForTimeout(1100);
  ok((await p.evaluate(() => LK.join())) === 'full,landscape', 'xin toàn màn hình rồi khoá ngang: ' + (await p.evaluate(() => LK.join()))); const hid = await p.evaluate(() => document.querySelector('#rotate').hidden); await p.screenshot({ path: `${dir}/khoa-${lock}.png` });
  ok(hid === lock, lock ? 'khoá được thì không nhắc' : 'khoá không được thì nhắc xoay');
  if (!lock) { await p.setViewportSize({ width: 919, height: 423 }); await p.waitForTimeout(300); ok(await p.evaluate(() => document.querySelector('#rotate').hidden), 'tự xoay máy thì lời nhắc tắt'); await p.setViewportSize({ width: 423, height: 919 }); await p.waitForTimeout(300); await p.tap('[data-r=tall]'); ok(await p.evaluate(() => document.querySelector('#rotate').hidden), 'chọn chơi dọc'); await p.reload(); await p.waitForFunction(() => window.READY); await p.tap('[data-t=new]'); await p.waitForTimeout(1000); ok(await p.evaluate(() => document.querySelector('#rotate').hidden && !LK.length), 'tải lại vẫn nhớ chơi dọc'); }
  await c.close();
}
clearTimeout(kill); await br.close(); s.close(); process.exit(bad ? 1 : 0);
