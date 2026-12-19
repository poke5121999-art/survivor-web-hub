// Tiện ích dùng chung cho các test của Tiệm Máy Gắp: máy chủ tĩnh + Chrome hệ thống (PW_EXE) + khung trang.
const path = require('path');
const { start } = require('./tiem-may-gap-serve.js');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);
async function open({ port = 8297, vw = 423, vh = 919, query = '?fixed', save = null, init = null, dpr = 1 } = {}) {
  const srv = process.env.TMG_URL ? null : await start(port);
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, hasTouch: false });
  await ctx.addInitScript(([save, init]) => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' }));
    if (!sessionStorage.getItem('tmg-init')) { sessionStorage.setItem('tmg-init', '1'); if (save === null) localStorage.removeItem('tmg-save-v1'); else if (save) localStorage.setItem('tmg-save-v1', JSON.stringify(save)); if (init) eval(init); }
  }, [save, init]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const url = (process.env.TMG_URL || `http://localhost:${port}/games/tiem-may-gap/index.html`) + query;
  await page.goto(url);
  try { await page.waitForFunction(() => window.TMG && window.TMG.ready, null, { timeout: +process.env.TMG_WAIT || 60000 }); }
  catch (e) { console.log('Trang không sẵn sàng. Lỗi trang:', errors, await page.evaluate(() => document.getElementById('loadMsg') && document.getElementById('loadMsg').textContent).catch(() => '')); await browser.close(); if (srv) srv.close(); throw e; }
  const close = async () => { await browser.close(); if (srv) srv.close(); };
  return { page, errors, close, ctx, browser };
}
module.exports = { open };
