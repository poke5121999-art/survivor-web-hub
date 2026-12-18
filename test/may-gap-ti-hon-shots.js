// node test/may-gap-ti-hon-shots.js [WxH] — chụp sảnh, gacha, 16 trò và 2 trùm vào games/may-gap-ti-hon/docs/shots/.
// Env: PW_EXE=<chrome.exe>, MGTH_URL=<trang đã deploy>.
const path = require('path');
const { start } = require('./may-gap-ti-hon-serve.js');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);
const OUT = path.join(__dirname, '..', 'games', 'may-gap-ti-hon', 'docs', 'shots');
const [vw, vh] = (process.argv[2] || '1268x2756').split('x').map(Number);
const SUF = process.argv[3] || '';

(async () => {
  const srv = process.env.MGTH_URL ? null : await start(8194);
  const URL = process.env.MGTH_URL || 'http://localhost:8194/games/may-gap-ti-hon/index.html';
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const kill = setTimeout(() => { console.log('FAIL hết giờ toàn bộ'); process.exit(2); }, 600000);
  try {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(URL + '?fixed');
    await page.waitForFunction(() => window.MGTH && window.MGTH.ready, null, { timeout: 120000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `lobby${SUF}.png`) });
    console.log('ok   sảnh');
    await page.evaluate(() => MGTH.openGacha());
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `gacha${SUF}.png`) });
    console.log('ok   gacha');
    const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
    for (const id of await page.evaluate(() => [...MGTH.micros, ...MGTH.bosses])) {
      if (only && !only.includes(id)) continue;
      page.evaluate(id => MGTH.runMicro(id, { want: 'none', freeze: true }), id).catch(() => {});
      await page.waitForFunction(id => MGTH.cur && MGTH.cur.micro.id === id && MGTH.phase === 'play', id, { timeout: 60000 });
      await page.waitForTimeout(+process.env.WAIT || 1200);
      await page.screenshot({ path: path.join(OUT, `${id}${SUF}.png`) });
      console.log('ok  ', id);
    }
    // Khoảnh khắc kết quả: dấu ĐẠT/TOANG + hạt sao/khói.
    for (const [id, want] of [['ruong', 'win'], ['kela', 'lose']]) {
      page.evaluate(([id, want]) => MGTH.runMicro(id, { want }), [id, want]).catch(() => {});
      await page.waitForFunction(id => MGTH.cur && MGTH.cur.micro.id === id && MGTH.phase === 'result', id, { timeout: 60000, polling: 30 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUT, `result-${want}${SUF}.png`) });
      console.log('ok   kết quả', want);
      await page.waitForFunction(() => MGTH.phase === 'idle', null, { timeout: 20000 });
    }
    console.log(errors.length ? 'LỖI TRANG:\n' + errors.join('\n') : 'không có lỗi trang');
  } finally { clearTimeout(kill); await browser.close(); if (srv) srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
