// node test/tiem-may-gap-sim.js — bot chơi Tiệm Máy Gắp trong Chrome thật (PW_EXE) và kiểm các đường chính:
//  1) sim xác định (cùng hạt giống → cùng kết quả), 2) chuột thật + WASD thật: đi, gắp quà bằng chạm, giao vào máy, nhặt tiền, mở ô,
//  3) bot chơi tới khu 2 (gắp, giao, nhặt, mở ô), 4) lưu/tải một vòng, 5) tiền ngoại tuyến (trần 2 giờ), 6) rương ngày,
//  7) adapter nhận feature_unlock + offer thật của FakeShop (mua thử gói khởi nghiệp → quà đúng), 8) không có lỗi trang.
// Env: PW_EXE=<chrome.exe>, TMG_URL=<trang đã deploy>.
const path = require('path');
const { open } = require('./tiem-may-gap-lib.js');
const fails = []; let passes = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (ok) passes++; else fails.push(msg); };
const BOT = (secs, mode = 'optimal') => async ([secs, mode]) => {
  const { makeBot } = await import('/games/tiem-may-gap/tools/bot.mjs');
  const sim = TMG.sim, b = TMG.bot || (TMG.bot = makeBot(sim, mode));
  const ev = TMG.evc || (TMG.evc = {});
  if (!TMG.evHook) { TMG.evHook = true; sim.listeners.push(e => { ev[e.t] = (ev[e.t] || 0) + 1; }); }
  for (let i = 0; i < secs * 60; i++) { b.act(1 / 60); sim.step(1 / 60); }
  sim.events.length = 0;
  return { t: sim.S.t, ev };
};

(async () => {
  const kill = setTimeout(() => { console.log('FAIL hết giờ toàn bộ (20 phút)'); process.exit(2); }, 1200000);
  // 1) xác định: chạy hai sim cùng hạt giống ngay trong node
  {
    const { createSim } = await import('../games/tiem-may-gap/js/sim.js');
    const { makeBot } = await import('../games/tiem-may-gap/tools/bot.mjs');
    const go = seed => { const sim = createSim({ seed }); sim.setDay('d'); const b = makeBot(sim, 'optimal'); for (let i = 0; i < 60 * 60 * 6; i++) { b.act(1 / 60); sim.step(1 / 60); sim.events.length = 0; } return sim.S; };
    const a = go(7), b = go(7), c = go(8);
    check(a.cash === b.cash && a.earned === b.earned && JSON.stringify(a.stats) === JSON.stringify(b.stats), `sim xác định: hai lần chạy cùng hạt giống giống hệt (kiếm ${Math.round(a.earned)}, ${a.stats.plays} lượt chơi)`);
    check(c.earned !== a.earned, 'hạt giống khác cho kết quả khác');
  }

  const t = await open({ query: '?fixed' });
  const { page, errors } = t;
  const ev = () => page.evaluate(() => JSON.stringify(TMG.evc || {})).then(JSON.parse);
  const px = (x, z) => page.evaluate(([x, z]) => TMG.world.project(x, 0.1, z), [x, z]);
  const step = n => page.evaluate(n => TMG.stepSim(n), n);
  const S = f => page.evaluate(f);
  await page.evaluate(() => { const sim = TMG.sim; TMG.evc = {}; sim.listeners.push(e => { TMG.evc[e.t] = (TMG.evc[e.t] || 0) + 1; }); });
  check(await S(() => TMG.S.machines.length === 1 && TMG.S.padsDone.p1 !== true), 'khởi đầu: 1 máy, chưa mở ô nào');

  // 2) chuột thật: chạm đất → người chơi đi tới kho; chạm đúng lúc để gắp
  const w = await S(() => ({ x: 2.2, z: 4.65 }));
  let p = await px(w.x, w.z);
  await page.mouse.click(p.x, p.y);
  await step(400);
  check(await S(() => Math.hypot(TMG.S.p.x - 2.2, TMG.S.p.z - 4.65) < 0.5), 'chạm chuột vào kho: người chơi đi tới đứng trước máy kho');
  check(await S(() => TMG.sim.claw.phase !== 'off'), 'đứng yên ở kho: móc gắp tự bật');
  const caught0 = await S(() => TMG.S.stats.caught);
  let taps = 0;
  for (let k = 0; k < 4000 && taps < 24; k++) {
    const st = await S(() => { const C = TMG.sim.claw; const best = C.pit.slice().sort((a, b) => b.tier - a.tier)[0]; return { ph: C.phase, x: C.x, z: C.z, tx: best.x, tz: best.z }; });
    if (st.ph === 'sweepX' && Math.abs(st.x - st.tx) < 0.07) { await page.mouse.click(210, 400); taps++; }
    else if (st.ph === 'sweepZ' && Math.abs(st.z - st.tz) < 0.05) { await page.mouse.click(210, 400); taps++; }
    await step(2);
    if (await S(() => TMG.S.stats.caught) >= caught0 + 6) break;
  }
  const got = await S(() => TMG.S.stats.caught) - caught0;
  check(got >= 5, `chạm chuột đúng lúc: gắp được ${got} quà (${taps} lần chạm)`);
  await S(() => TMG.sim.leaveClaw()); await step(30);
  // giao quà: chạm vào chỗ đứng của máy đầu tiên (2,5 ; 2,3 → điểm đứng 1,3 ; 2,3)
  const carry0 = await S(() => TMG.S.p.carry.length), stock0 = await S(() => TMG.S.machines[0].stock.length);
  p = await px(1.3, 2.3); await page.mouse.click(p.x, p.y); await step(500);
  const stock1 = await S(() => TMG.S.machines[0].stock.length);
  check(stock1 > stock0 && await S(() => TMG.S.stats.delivered) > 0, `chạm vào máy: giao quà (túi ${carry0} → ${await S(() => TMG.S.p.carry.length)}, máy ${stock0} → ${stock1})`);
  // WASD thật
  const x0 = await S(() => TMG.S.p.x);
  await page.keyboard.down('KeyA'); await step(60); await page.keyboard.up('KeyA'); await step(5);
  const x1 = await S(() => TMG.S.p.x);
  check(x1 < x0 - 1, `WASD: phím A đưa người chơi sang trái (${x0.toFixed(2)} → ${x1.toFixed(2)})`);
  await step(60 * 30);
  check(await S(() => TMG.S.stats.plays) > 0 && await S(() => TMG.S.cash + TMG.S.counterPile + TMG.S.machines[0].pile) > 0, 'khách vào, đổi xu, chơi máy và trả tiền');

  // 3) bot tới khu 2
  await page.evaluate(() => { TMG.bot = null; });
  let r = null, area = 1, mins = 0;
  while (area < 2 && mins < 24) { r = await page.evaluate(BOT(60), [60, 'optimal']); mins++; area = await S(() => TMG.S.area); }
  const st = await S(() => ({ t: TMG.S.t, area: TMG.S.area, caught: TMG.S.stats.caught, delivered: TMG.S.stats.delivered, plays: TMG.S.stats.plays, pads: Object.keys(TMG.S.padsDone).length, workers: TMG.S.workers.length, machines: TMG.S.machines.length }));
  check(st.area === 2, `bot mở được khu 2 sau ${(st.t / 60).toFixed(1)} phút chơi`);
  check(st.pads >= 9 && st.machines >= 4 && st.workers >= 3, `đã mở ${st.pads} ô: ${st.machines} máy, ${st.workers} nhân viên`);
  const evs = await ev();
  check(evs.caught > 20 && evs.deliver > 20 && evs.collect > 10 && evs.pad_done >= 9, `sự kiện: gắp ${evs.caught}, giao ${evs.deliver}, nhặt tiền ${evs.collect}, mở ô ${evs.pad_done}`);
  const log = await S(() => TMG.shop.log.map(e => e.name));
  const fu = await S(() => TMG.shop.log.filter(e => e.name === 'feature_unlock').map(e => e.data.area));
  check(fu.includes(2), `adapter nhận feature_unlock cho khu 2 (log: ${log.filter((v, i, a) => a.indexOf(v) === i).join(', ')})`);
  check(await S(() => TMG.shop.log.some(e => e.name === 'win')), 'adapter nhận sự kiện win mỗi lần mở ô');
  check(await S(() => TMG.shop.has()), 'FakeShop thật đã nạp (js/fake-shop.js)');
  await page.screenshot({ path: path.join(__dirname, '../games/tiem-may-gap/docs/shots/test-khu2.png') });

  // 4) lưu/tải một vòng
  const snap = await S(() => { TMG.persist(); const s = TMG.S; return JSON.stringify({ cash: Math.round(s.cash), area: s.area, pads: s.padsDone, up: s.up, workers: s.workers.map(w => [w.role, w.lvl]), machines: s.machines.map(m => [m.slot, m.type, m.stock.length]), tray: s.tray.length, carry: s.p.carry.length, plays: s.stats.plays, gems: s.gems }); });
  await page.reload(); await page.waitForFunction(() => window.TMG && window.TMG.ready, null, { timeout: 60000 });
  const snap2 = await S(() => { const s = TMG.S; return JSON.stringify({ cash: Math.round(s.cash), area: s.area, pads: s.padsDone, up: s.up, workers: s.workers.map(w => [w.role, w.lvl]), machines: s.machines.map(m => [m.slot, m.type, m.stock.length]), tray: s.tray.length, carry: s.p.carry.length, plays: s.stats.plays, gems: s.gems }); });
  check(snap === snap2, 'lưu → tải lại trang: tiền, ô đã mở, nâng cấp, nhân viên, máy và hàng tồn giống hệt');
  await page.evaluate(() => { document.getElementById('modal').classList.add('hide'); });

  // 5) ngoại tuyến
  const off = await page.evaluate(() => {
    const sim = TMG.sim; const e2 = sim.offlineEarnings(7200), e3 = sim.offlineEarnings(3 * 3600), e30 = sim.offlineEarnings(1800), e0 = sim.offlineEarnings(30);
    return { e2, e3, e30, e0, rate: sim.incomePerMin() };
  });
  check(off.e3 === off.e2 && off.e2 > 0, `ngoại tuyến: 3 giờ vắng = trần 2 giờ ($${off.e2}); 30 phút vắng $${off.e30}; dưới 1 phút $${off.e0}`);
  check(off.e30 < off.e2 && off.e0 === 0, 'ngoại tuyến tăng theo thời gian vắng và bằng 0 khi vắng dưới 1 phút');
  const saved = await S(() => JSON.parse(localStorage.getItem('tmg-save-v1')));
  saved.lastSeen = Date.now() - 3 * 3600 * 1000;
  await page.evaluate(s => { sessionStorage.setItem('tmg-init', '1'); localStorage.setItem('tmg-save-v1', JSON.stringify(s)); }, saved);
  await page.evaluate(() => { window.__noPersist = true; });
  // persist() chạy lúc pagehide sẽ ghi đè lastSeen; chặn bằng cách ghi lại ngay trước khi tải
  await page.addInitScript(s => { if (!sessionStorage.getItem('off-done')) { sessionStorage.setItem('off-done', '1'); localStorage.setItem('tmg-save-v1', JSON.stringify(s)); } }, saved);
  await page.reload(); await page.waitForFunction(() => window.TMG && window.TMG.ready, null, { timeout: 60000 });
  const lo = await S(() => ({ off: TMG.lastOffline, modal: !document.getElementById('modal').classList.contains('hide'), cash: TMG.S.cash, txt: document.getElementById('modal').textContent }));
  check(lo.modal && lo.off && lo.off.eff === 7200 && lo.off.amount > 0, `mở lại sau 3 giờ: hộp "Chào mừng trở lại" hiện, tính 2 giờ, thưởng $${lo.off && lo.off.amount}`);
  const cashBefore = lo.cash;
  await page.click('#modal .btns button:last-child'); await step(2);
  check(await S(() => TMG.S.cash) - cashBefore >= lo.off.amount - 1, 'bấm "Nhận": tiền ngoại tuyến vào ví');

  // 6) rương ngày
  const cr = await S(() => { const sim = TMG.sim; sim.setDay('2099-01-01'); const was = sim.crateReady(); const n0 = TMG.S.p.carry.length + TMG.S.tray.length; sim.claimCrate(); const n1 = TMG.S.p.carry.length + TMG.S.tray.length; return { was, d: n1 - n0, again: sim.crateReady(), tier: Math.max(...TMG.S.p.carry.concat(TMG.S.tray).map(id => ({ potion: 0, pot: 0, barrel: 0, key: 1, zombie: 1, robot: 1, alien: 2, knight: 2, coin: 2, trophy: 3, chest: 3 }[id]))) }; });
  check(cr.was && cr.d === 1 && !cr.again && cr.tier >= 2, 'rương vàng ngày: có 1 lần, cho 1 quà bậc hiếm trở lên, nhận xong không nhận lại trong ngày');

  // 7) offer thật của FakeShop → mua thử gói khởi nghiệp → quà
  const fsOk = await page.evaluate(() => {
    const fs = TMG.shop.fs; const stt = fs.state(); stt.sessions = 3; stt.wins = Math.max(stt.wins, 2);
    const S = TMG.S; S.cash = 0;
    const g0 = S.gems;
    const o = TMG.shop.event('out_of_currency', { pad: 'test' });
    return { offer: o && o.id, shown: !!document.querySelector('.fs-offer, .fs-sheet, .fs-ov'), g0 };
  });
  check(fsOk.offer === 'starter_oc' && fsOk.shown, `out_of_currency → FakeShop bật offer ${fsOk.offer}`);
  const buy = await page.$('.fs-btn--buy');
  if (buy) { await buy.click(); await page.waitForTimeout(300); const c = await page.$('.fs-btn--confirm'); if (c) await c.click(); await page.waitForTimeout(2600); }
  const gr = await S(() => ({ grants: TMG.shop.grants.slice(), vip: TMG.S.vipOwned, gold: TMG.S.golden, gems: TMG.S.gems, w: TMG.S.workers.filter(w => w.role === 'vip').length }));
  check(gr.grants.includes('starter') && gr.vip && gr.gold && gr.gems >= 300 && gr.w === 1, `mua thử gói khởi nghiệp: nhận Cô Mai VIP, máy mạ vàng, ${gr.gems} ngọc`);

  check(errors.length === 0, 'không có lỗi trang' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(`\n${passes} đạt, ${fails.length} hỏng`);
  await t.close(); clearTimeout(kill);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
