// Mở game ngày 1→7 (tua đồng hồ trong localStorage), báo hỏng nếu trang không vào được. Dùng: node test/tiem-may-gap-days.js <URL index.html>
const path = require('path');
const { chromium } = require(path.join(process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core'));
const URL0 = process.argv[2];
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })));
  let fails = 0;
  const open = async (label) => {
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL0);
    const ok = await page.waitForFunction(() => window.TMG && TMG.ready, null, { timeout: 90000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(2500);
    const info = ok ? await page.evaluate(() => ({ day: TMG.sim.dayNo(), sessions: TMG.shop.fs.state().sessions, passPopups: TMG.S.passPopups, fsOverlay: !!document.querySelector('.fs-ov:not(.fs-out)'), modal: !document.getElementById('modal').classList.contains('hide') })) : await page.evaluate(() => (document.getElementById('loadMsg') || {}).textContent);
    if (!ok || errs.length) fails++;
    console.log(ok && !errs.length ? 'ok  ' : 'FAIL', label, JSON.stringify(info), errs.join(' | '));
    await page.close();
  };
  const shift = async (days) => {
    const p = await ctx.newPage(); await p.goto(URL0.replace(/games\/.*/, 'robots.txt')).catch(() => {});
    await p.evaluate((ms) => {
      const k = 'fakeshop.tiem-may-gap.state', s = JSON.parse(localStorage.getItem(k));
      s.firstTs -= ms; s.lastSeen -= ms; localStorage.setItem(k, JSON.stringify(s));
      const g = JSON.parse(localStorage.getItem('tmg-save-v1')); for (const f of ['lastSeen', 'born', 'savedAt']) if (g[f]) g[f] -= ms; localStorage.setItem('tmg-save-v1', JSON.stringify(g));
    }, days * 86400000);
    await p.close();
  };
  await open('ngày 1, phiên 1');
  for (let d = 2; d <= 7; d++) { await shift(1); await open('ngày ' + d); }
  console.log(fails ? `${fails} hỏng` : 'tất cả vào được');
  await browser.close();
})();
