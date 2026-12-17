#!/usr/bin/env node
/*
 * Ảnh thẻ hub (assets/thumbnails/do-den.png): bến đò giữa màn 22, HUD ẩn, cắt khung 16:9 quanh bến.
 *   PLAYWRIGHT_PATH=<playwright module> node games/do-den/tools/thumb.cjs [màn, mặc định 22] [số cú chạm, mặc định 6]
 */
'use strict';
const path = require('path');
const L = require(path.join(__dirname, '..', '..', '..', 'tools', 'thumb-lib.js'));

async function main() {
  const level = +(process.argv[2] || 22), taps = +(process.argv[3] || 6);
  const srv = await L.serve();
  // PW_EXE: máy chỉ có headless shell khác bản playwright-core đòi (vd chromium_headless_shell-1243).
  const { chromium } = require(process.env.PLAYWRIGHT_PATH || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core'));
  const br = process.env.PW_EXE ? await chromium.launch({ executablePath: process.env.PW_EXE, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }) : await L.browser();
  // Cổng đăng nhập (js/game-gate.js) chỉ cho session member vào trang game.
  const ctx = await br.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })));
  const page = await ctx.newPage(), problems = [];
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.goto(srv.base + '/games/do-den/index.html');
  await page.waitForFunction(() => window.__dd, null, { timeout: 60000 });
  await page.evaluate(n => { __dd.st.level = n; __dd.start(n); }, level);
  await page.waitForTimeout(800);
  for (let i = 0; i < taps; i++) {
    await page.evaluate(() => {
      const d = __dd, s = d.game.s, b = d.S.boat(s), m = d.S.tappable(s), o = m.find(x => x.color === b.color) || m[0];
      if (o) d.tapCell(o.x, o.y);
    });
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(1200);
  await page.evaluate(() => { for (const s of ['#hud', '#tip', '#hand', '#toast', 'a.hub']) { const e = document.querySelector(s); if (e) e.style.visibility = 'hidden'; } });
  // Cắt khung 16:9 quanh bến đò và mấy hàng khách đầu, chụp cả màn dọc thì khách chỉ còn vài pixel ở cỡ thẻ.
  console.log('ảnh thẻ: ' + await L.saveThumb(page, 'do-den', { x: 0, y: 70, width: 405, height: 228 }));
  if (problems.length) console.log(problems.join('\n'));
  await br.close(); srv.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
