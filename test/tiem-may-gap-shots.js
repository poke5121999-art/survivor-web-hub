// node test/tiem-may-gap-shots.js [WxH] — ảnh chụp màn dọc vào games/tiem-may-gap/docs/shots (khởi đầu, kho gắp, 3 phút, 10 phút, khu 2, nâng cấp...).
const path = require('path');
const { open } = require('./tiem-may-gap-lib.js');
const OUT = path.join(__dirname, '../games/tiem-may-gap/docs/shots');
const [vw, vh] = (process.argv[2] || '423x919').split('x').map(Number);
(async () => {
  const kill = setTimeout(() => { console.log('FAIL hết giờ'); process.exit(2); }, 600000);
  const t = await open({ vw, vh, dpr: 1, query: '?fixed&shop=1' });
  const { page } = t;
  const shot = async n => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, n + '.png') }); console.log('chụp', n); };
  const bot = async (secs, mode = 'optimal') => page.evaluate(async ([secs, mode]) => {
    const { makeBot } = await import('/games/tiem-may-gap/tools/bot.mjs');
    const sim = TMG.sim, b = TMG.bot || (TMG.bot = makeBot(sim, mode));
    for (let i = 0; i < secs * 60; i++) { b.act(1 / 60); sim.step(1 / 60); } sim.events.length = 0; TMG.bot = b;
  }, [secs, mode]);
  const frames = async n => { await page.evaluate(n => TMG.stepSim(n), n); };
  await page.waitForTimeout(1500); await shot('01-start');
  await page.evaluate(() => { const s = TMG.sim; s.S.p.x = 2.2; s.S.p.z = 4.65; });
  await frames(240); await page.waitForTimeout(500); await shot('02-kho-gap');
  await page.evaluate(() => { TMG.sim.leaveClaw(); }); await bot(150); await shot('03-3-phut');
  await bot(420); await shot('04-10-phut');
  await bot(240); await shot('05-khu-2');
  await page.evaluate(() => TMG.ui.openSheet('up')); await shot('06-nang-cap');
  await page.evaluate(() => { TMG.ui.openSheet('staff'); }); await shot('07-nhan-vien');
  await page.evaluate(() => TMG.ui.closeSheet());
  console.log('lỗi trang:', t.errors.length ? t.errors : 'không');
  await t.close(); clearTimeout(kill);
})().catch(e => { console.error(e); process.exit(1); });
