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
  await page.evaluate(() => { TMG.sim.dayOverride = 9; });   // chỉ để bot đi hết các khu; ảnh khoá theo ngày chụp riêng
  const bot = async (secs, mode = 'human') => page.evaluate(async ([secs, mode]) => {
    const { makeBot } = await import(new URL('tools/bot.mjs', location.href).href);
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
  // album + chi nhánh
  await page.evaluate(() => { const S = TMG.S; for (const id of ['ginger', 'gingerw', 'snowman', 'deer', 'block']) S.album[id] = 2; TMG.ui.openSheet('album'); }); await shot('08-album');
  await page.evaluate(() => TMG.ui.closeSheet());
  // khoảnh khắc jackpot: móc kẹp đúng món cực hiếm đã nhắm
  await page.evaluate(() => { const sim = TMG.sim, C = sim.claw; sim.S.p.x = 2.2; sim.S.p.z = 4.65; sim.clawHold = false; C.pit = [{ x: 0.0, z: 0.0, tier: 2, prize: 'snowhat', id: 7001 }, { x: 0.35, z: 0.1, tier: 0, prize: 'ginger', id: 7002 }, { x: -0.4, z: -0.1, tier: 1, prize: 'deer', id: 7003 }, { x: 0.1, z: 0.25, tier: 0, prize: 'snowman', id: 7004 }]; });
  await frames(120); await page.waitForTimeout(4500);
  await page.evaluate(() => { const C = TMG.sim.claw; C.phase = 'sweepZ'; C.lockX = 0; C.z = 0; C.t = 0; });
  await frames(2); await shot('09-gap-nham-trung-tam');
  await page.evaluate(() => { const C = TMG.sim.claw; C.phase = 'drop'; C.t = 0; C.lockZ = 0; C.x = 0; C.z = 0; });
  await frames(26); await shot('10-gap-trung-hiem');
  await page.evaluate(() => TMG.sim.leaveClaw());
  // Pass ngày 5 (có đường free) và hộp vắng chủ
  await page.evaluate(() => { document.body.classList.remove('s1'); const st = TMG.shop.fs.state(); st.sessions = 3; st.firstTs = Date.now() - 4 * 86400000; TMG.S.passPopups = 0; TMG.S.stats.plays = 130; TMG.passPopup(); }); await shot('11-pass-ngay5-co-free');
  await page.click('#modal .btns button:last-child'); await frames(2);
  await page.evaluate(() => { TMG.sim.dayOverride = null; TMG.S.born = Date.now(); TMG.away(24 * 3600); }); await shot('12-vang-24-gio-co-tran');
  await page.click('#modal .btns button:last-child'); await frames(2);
  await page.evaluate(() => { TMG.S.area = 2; for (const id of ['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','q11']) TMG.S.padsDone[id] = true; TMG.S.p.x = 0; TMG.S.p.z = -7; }); await frames(200); await page.waitForTimeout(4000); await shot('13-the-khoa-ngay-3');
  console.log('lỗi trang:', t.errors.length ? t.errors : 'không');
  await t.close(); clearTimeout(kill);
})().catch(e => { console.error(e); process.exit(1); });
