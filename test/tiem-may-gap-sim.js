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
  const { makeBot } = await import(new URL('tools/bot.mjs', location.href).href);
  const sim = TMG.sim, b = TMG.bot || (TMG.bot = makeBot(sim, mode));
  const ev = TMG.evc || (TMG.evc = {});
  if (!TMG.evHook) { TMG.evHook = true; sim.listeners.push(e => { ev[e.t] = (ev[e.t] || 0) + 1; }); }
  for (let i = 0; i < secs * 60; i++) { b.act(1 / 60); sim.step(1 / 60); }
  sim.events.length = 0;
  return { t: sim.S.t, ev };
};

const SIM = '../games/tiem-may-gap/js/';
async function simSection() {
  const { createSim } = await import(SIM + 'sim.js'); const D = await import(SIM + 'data.js'); const { makeBot } = await import('../games/tiem-may-gap/tools/bot.mjs');
  const mk = (o = {}) => { const sim = createSim({ seed: 3, ...o }); sim.setDay('d'); sim.dayOverride = 9; return sim; };
  // --- gắp đúng món đã nhắm
  { const sim = mk(), C = sim.claw, S = sim.S; S.up.radius = 1;   // vòng 20 cm
    C.pit = [{ x: 0.04, z: 0, tier: 0, prize: 'ginger', id: 9001 }, { x: 0.15, z: 0, tier: 2, prize: 'alien', id: 9002 }, { x: -0.6, z: 0.3, tier: 1, prize: 'deer', id: 9003 }];
    C.phase = 'drop'; C.t = 0; C.x = 0; C.z = 0; C.lockX = 0; C.lockZ = 0; C.y = 1;
    check(sim.aimTargets({ x: 0, z: 0 })[0].prize === 'alien', 'gắp đúng món nhắm: vòng phủ cả món thường (4 cm) lẫn món cực hiếm (15 cm) → mục tiêu là món cực hiếm');
    sim.grabRule = 'nearest'; check(sim.aimTargets({ x: 0, z: 0 })[0].prize === 'ginger', 'luật cũ (gần nhất) sẽ lấy món thường: khác luật mới'); sim.grabRule = 'aimed';
    for (let i = 0; i < 40 && sim.claw.phase !== 'grab'; i++) sim.step(1 / 30);
    check(sim.S.p.carry.includes('alien') && !sim.S.p.carry.slice(2).includes('ginger') && C.pit.some(o => o.prize === 'deer'), 'thả móc: kẹp đúng món cực hiếm đã nhắm, món thường và món ngoài vòng ở lại hố');
    check(sim.S.album.alien === 1, 'món gắp được vào album ngay');
  }
  // --- thợ gắp lo hàng thường; hố chỉ còn quà hiếm trở lên
  { const sim = mk(), S = sim.S; check(sim.claw.pit.some(o => o.tier === 0), 'chưa có Thợ Gắp: hố có quà thường (người chơi tự gắp)');
    sim.buyPad(D.PAD_BY_ID.p2); check(sim.claw.pit.every(o => o.tier >= 1), 'thuê Thợ Gắp: hố chỉ còn quà hiếm / cực hiếm / huyền thoại');
    let g = 0; const tiers = [0, 0, 0, 0]; sim.listeners.push(e => { if (e.t === 'worker_catch') tiers[e.tier]++; });
    for (let i = 0; i < 30 * 600; i++) { S.tray.length = 0; sim.step(1 / 30); sim.events.length = 0; }
    check(tiers[0] > 50 && tiers[1] + tiers[2] + tiers[3] === 0, `Thợ Gắp chỉ gắp hàng thường: ${tiers.join('/')} trong 10 phút`);
  }
  // --- mũi tên: ô rẻ nhất đủ tiền đứng trước
  { const sim = mk(), S = sim.S; S.machines[0].stock.length = 0; S.p.carry = ['ginger']; S.cash = 40;
    check(sim.objective().k === 'pad' && sim.objective().pad === 'p1', 'mũi tên: đủ $30 → chỉ ô rẻ nhất (p1) dù đang cầm quà và máy trống');
    S.cash = 10; check(sim.objective().k === 'deliver', 'mũi tên: chưa đủ tiền ô nào → giao quà');
    S.p.carry = []; S.counterPile = 50; check(sim.objective().k === 'cash', 'mũi tên: không cầm quà, có tiền trên quầy → nhặt tiền');
    sim.buyPad(D.PAD_BY_ID.p1); S.cash = 150; S.padPaid = {}; const o = sim.objective(); check(o.k === 'pad' && o.pad === 'p2', 'mũi tên: đủ $150 chỉ tới ô rẻ nhất kế tiếp, không nhảy ô đắt');
  }
  // --- ngoại tuyến bị chặn theo giá ô kế tiếp
  { const sim = mk({ nowMs: () => 0 }), S = sim.S; sim.dayOverride = 2; const bot = makeBot(sim, 'optimal'); for (let i = 0; i < 60 * 60 * 20; i++) { bot.act(1 / 60); sim.step(1 / 60); sim.events.length = 0; }
    const pad = sim.nextPadCost(), raw = sim.offlineRaw(86400), cap = sim.offlineEarnings(86400), capAd = sim.offlineEarnings(86400, true);
    check(raw > pad * 1.5, `ngoại tuyến: tiền thô 24 giờ (${raw}) vượt xa giá ô kế tiếp (${pad})`);
    check(cap <= pad && capAd <= pad * 1.5 && capAd > cap, `ngoại tuyến: vắng 24 giờ chỉ nhận ${cap} (≤ 1 ô), xem quảng cáo ${capAd} (≤ 1,5 ô) thay vì ${raw}`);
    check(raw * 2 < 1e9 && sim.offlineEarnings(120) <= pad, 'ngoại tuyến: vắng ngắn cũng không vượt giá ô kế tiếp');
  }
  // --- ngày mở khoá
  { const sim = mk({ nowMs: () => 5 }); sim.S.born = 5; sim.dayOverride = null; const S = sim.S; S.area = 2; for (const id of ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9']) S.padsDone[id] = true;
    check(sim.dayNo() === 1 && sim.lockedPads().some(p => p.id === 'q10') && !sim.visiblePads().some(p => p.id === 'q10' || p.id === 'g3'), 'ngày 1: ô q10/q11 và cổng khu 3 bị khoá, hiện thẻ khoá');
    sim.dayOverride = 2; check(sim.visiblePads().some(p => p.id === 'q10'), 'ngày 2: ô q10 mở'); S.padsDone.q10 = true; S.padsDone.q11 = true;
    sim.dayOverride = 2; check(sim.lockedPads().some(p => p.id === 'g3') && !sim.visiblePads().some(p => p.id === 'g3'), 'ngày 2: cổng khu 3 vẫn khoá tới ngày 3');
    sim.dayOverride = 3; check(sim.visiblePads().some(p => p.id === 'g3'), 'ngày 3: cổng khu 3 mở');
  }
  // --- album + chi nhánh
  { const sim = mk(), S = sim.S; const base = sim.incomeMult();
    for (const id of D.ALBUM_SETS[0].ids) { S.album[id] = 1; }
    check(sim.albumSetDone(0) && !sim.albumSetDone(1), 'album: đủ 3 món bộ 1 thì bộ 1 hoàn thành, bộ 2 chưa');
    const g0 = S.gems; check(sim.claimAlbumSet(0) && S.gems === g0 + D.ALBUM_SETS[0].gems && Math.abs(sim.incomeMult() / base - 1.1) < 1e-9 && !sim.claimAlbumSet(0), 'album: nhận thưởng bộ 1 = +ngọc và thu nhập ×1,1, không nhận hai lần');
    check(!sim.openBranch() && !sim.branchReady(), 'chi nhánh: chưa xong ô Máy Điện Tử thì chưa mở được');
    const bot = makeBot(sim, 'optimal'); sim.dayOverride = 9; for (let i = 0; i < 60 * 60 * 60 && !S.padsDone[D.ECON.branchNeed]; i++) { bot.act(1 / 60); sim.step(1 / 60); sim.events.length = 0; }
    check(sim.branchReady(), 'chi nhánh: bot xong ô ' + D.ECON.branchNeed + ' sau ' + (S.t / 60).toFixed(0) + ' phút → mở được');
    const m0 = sim.incomeMult(); S.gems += 7; sim.openBranch();
    check(S.branches === 1 && S.area === 1 && Object.keys(S.padsDone).length === 0 && S.machines.length === 1 && S.cash === 0 && S.up.bag === 0 && S.albumClaimed[0] && S.album.ginger >= 1 && S.gems >= 7, 'chi nhánh: tiệm về khu 1 (ô, máy, tiền, nâng cấp reset), giữ album/ngọc');
    check(Math.abs(sim.branchMult() - 1.5) < 1e-9, 'chi nhánh: hệ số thu nhập vĩnh viễn ×1,5 (m0=' + m0.toFixed(2) + ')');
  }
  // --- bot người thật tới khu 2 trong 15 phút (3 hạt giống) và bot hoàn hảo
  { const { run } = await import('../games/tiem-may-gap/tools/balance.mjs'); const T = (mode, sd) => run(mode, 20, sd, null, 9).done.g2 / 60;
    const h = [1, 2, 3].map(sd => T('human', sd)), o = T('optimal', 1);
    check(h.every(v => v <= 15) && o < h[0] + 6, `khu 2: bot người thật ${h.map(v => v.toFixed(1)).join(' / ')} phút (≤ 15), bot hoàn hảo ${o.toFixed(1)} phút`);
  }
}

async function browserSection(page, errors, S, step) {
  const modalBtns = () => S(() => [...document.querySelectorAll('#modal .btns button')].map(b => b.textContent));
  const fsOpen = () => S(() => !!document.querySelector('.fs-ov:not(.fs-out)'));
  const closeFs = () => S(() => { document.querySelectorAll('.fs-ov .fs-x, .fs-ov .fs-btn--link').forEach(b => b.click()); });
  // === Phiên 1: tờ Ngọc không có đường vào cửa hàng ===
  await S(() => { TMG.shop.fs.reset(); localStorage.removeItem('fakeshop.anon'); });
  await page.evaluate(() => { document.getElementById('modal').classList.add('hide'); document.body.classList.add('s1'); TMG.ui.openSheet('gem'); });
  await page.waitForTimeout(300);
  check(await S(() => !document.querySelector('#sheetBody .buy.big')), 'A3 phiên 1: tờ Ngọc không có nút "Mở cửa hàng"');
  await S(() => { TMG.openShop(); }); await page.waitForTimeout(300);
  check(!(await fsOpen()), 'A3 phiên 1: openShop() không mở cửa hàng; nút cửa hàng/quảng cáo/+ ngọc ẩn (CSS)');
  check(await S(() => ['shopBtn', 'adBtn', 'gemPlus'].every(id => getComputedStyle(document.getElementById(id)).display === 'none')), 'A3 phiên 1: shopBtn, adBtn, gemPlus bị ẩn');
  await S(() => { TMG.ui.closeSheet(); document.body.classList.remove('s1'); });

  // === Phiên ≥ 2 ===
  await S(() => { const st = TMG.shop.fs.state(); st.sessions = 3; st.wins = 5; st.firstTs = Date.now() - 2 * 86400000; TMG.shop.fs.event('win', {}); });
  // hàng đợi: hộp game đang mở thì offer chờ, không chồng
  await S(() => { TMG.ui.modal('<h2>Chào mừng trở lại!</h2>', [{ text: 'Nhận', fn: () => {} }]); });
  await page.waitForTimeout(200);
  check(await S(() => !document.getElementById('modal').classList.contains('hide')), 'hàng đợi: hộp game mở ngay khi không có popup nào');
  await S(() => { TMG.S.cash = 0; TMG.shop.event('out_of_currency', { pad: 'x' }); });
  await page.waitForTimeout(900);
  check(!(await fsOpen()), 'hàng đợi: hộp game đang mở → offer FakeShop xếp hàng, KHÔNG chồng lên');
  await page.click('#modal .btns button'); await page.waitForTimeout(1200);
  check(await fsOpen() && await S(() => document.getElementById('modal').classList.contains('hide')), 'hàng đợi: đóng hộp game → offer hiện ra sau, mỗi lúc một popup');
  await closeFs(); await page.waitForTimeout(400);
  // đảo lại: FakeShop đang mở thì hộp game chờ
  await S(() => { TMG.shop.fs.openShop('featured'); });
  await page.waitForTimeout(300);
  await S(() => { TMG.ui.modal('<h2>Hộp thứ hai</h2>', [{ text: 'OK', fn: () => {} }]); });
  await page.waitForTimeout(700);
  check(await fsOpen() && await S(() => document.getElementById('modal').classList.contains('hide')), 'hàng đợi: cửa hàng FakeShop đang mở → hộp game chờ, không chồng');
  await closeFs(); await page.waitForTimeout(1200);
  check(await S(() => !document.getElementById('modal').classList.contains('hide')), 'hàng đợi: đóng cửa hàng → hộp game hiện');
  await page.click('#modal .btns button'); await page.waitForTimeout(300);
  // phiên ≥2: hộp ngoại tuyến có nút quảng cáo (tự chọn), có trần theo ô kế
  await S(() => { TMG.away(3 * 3600); }); await page.waitForTimeout(400);
  const b2 = await modalBtns();
  check(b2.length === 2 && b2[0].includes('quảng cáo'), 'A3 phiên ≥2: hộp ngoại tuyến có nút quảng cáo tự chọn: ' + b2.join(' | '));
  const lo2 = await S(() => TMG.lastOffline); check(lo2.amountAd <= lo2.padCost * 1.5 + 1 && lo2.amount <= lo2.padCost, 'ngoại tuyến (trình duyệt): nhận $' + lo2.amount + ' / quảng cáo $' + lo2.amountAd + ' ≤ giá ô kế $' + lo2.padCost);
  await page.click('#modal .btns button:last-child'); await page.waitForTimeout(300);

  // === Offer: chỉ 3 loại, không bật khi mở khu / mở app; Pass ngày 5–7 ===
  const off = await page.evaluate(async () => {
    const { OFFERS } = await import('./js/shop-adapter.js'); const fs = TMG.shop.fs; const st = fs.state(); const dec = (name, day) => { const s2 = { ...st, sessions: 5, wins: 9, firstTs: Date.now() - (day - 1) * 86400000, shows: {}, purchases: {} }; const o = fs.decideOffer(s2, { name, now: Date.now() }, OFFERS); return o && o.id; };
    return { n: new Set(OFFERS.map(o => o.productId)).size, ids: OFFERS.map(o => o.id), fu: dec('feature_unlock', 3), ss: [1, 2, 5, 6].map(d => dec('session_start', d)), pw: [1, 2, 4, 5, 6, 7].map(d => dec('pass_week', d)) };
  });
  check(off.n <= 3 && off.ids.length <= 3, 'offer: ra mắt chỉ ' + off.ids.length + ' loại (' + off.ids.join(', ') + ')');
  check(off.fu === null, 'offer: mở khu mới KHÔNG bật "Mở Khu Sớm" (feature_unlock không còn offer)');
  check(off.ss.every(v => v === null), 'offer: mở app (session_start) không bật offer nào, kể cả Pass');
  check(off.pw.slice(0, 3).every(v => v === null) && off.pw.slice(3).every(v => v === 'pass_week'), 'Pass: chỉ bật từ ngày 5 (ngày 1/2/4 = không, 5/6/7 = có): ' + JSON.stringify(off.pw));
  // tờ Pass của game: ngày 2 không hiện, ngày 5 hiện cùng đường FREE
  await S(() => { TMG.S.passPopups = 0; TMG.shop.fs.state().firstTs = Date.now() - 1 * 86400000; TMG.passPopup(); }); await page.waitForTimeout(500);
  check(await S(() => document.getElementById('modal').classList.contains('hide')), 'Pass: ngày 2 không hiện tờ Pass lúc mở app');
  await S(() => { TMG.shop.fs.state().firstTs = Date.now() - 4 * 86400000; TMG.S.stats.plays = 130; TMG.passPopup(); }); await page.waitForTimeout(500);
  const pp = await S(() => ({ open: !document.getElementById('modal').classList.contains('hide'), track: document.querySelectorAll('#modal .pt').length, ready: document.querySelectorAll('#modal .pt.ready').length, txt: document.getElementById('modal').textContent }));
  check(pp.open && pp.track === 6 && pp.ready === 2 && pp.txt.includes('FREE'), 'Pass: ngày 5 hiện tờ Pass có đường FREE (6 bậc, 2 bậc nhận được) + nút Xem Pass');
  const gems0 = await S(() => TMG.S.gems); await page.click('#modal .btns button:first-child'); await page.waitForTimeout(300);
  check(await S(() => TMG.S.gems) === gems0 + 25 && await S(() => TMG.S.passFree) === 2, 'Pass: nhận phần FREE đang mở = +25 ngọc, không cần trả tiền');
  await S(() => { TMG.S.passPopups = 0; TMG.passPopup(); }); await page.waitForTimeout(400);
  await page.click('#modal .btns button:nth-child(2)'); await page.waitForTimeout(900);
  check(await S(() => !!document.querySelector('.fs-ov .fs-card')), 'Pass: bấm "Xem Tiệm Pass" mới phát offer trả phí');
  await closeFs(); await page.waitForTimeout(300);

  // === Chế độ gắp: bố cục, ẩn thẻ giá, nút không che hố; plush ===
  await S(() => { const sim = TMG.sim; sim.S.p.x = 2.2; sim.S.p.z = 4.65; sim.clawHold = false; });
  await step(120); await page.waitForTimeout(5500);
  const lay = await S(() => {
    const W = TMG.world, WH = { x: 2.2, z: 3.7 }, c = [[-0.8, -0.45], [0.8, -0.45], [0.8, 0.45], [-0.8, 0.45]].map(([dx, dz]) => W.project(WH.x + dx, 0.4, WH.z + dz));
    const xs = c.map(p => p.x), ys = c.map(p => p.y), pit = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) }, br = document.getElementById('clawBtn').getBoundingClientRect();
    return { pit, br: { l: br.left, r: br.right, t: br.top, b: br.bottom }, tags: [...document.querySelectorAll('.padtag')].filter(t => !t.classList.contains('hide')).length, nav: getComputedStyle(document.querySelector('.nav')).display, player: TMG.world.player.char.obj.visible, calls: W.lastCalls, vw: innerWidth };
  });
  const ov = !(lay.pit.r < lay.br.l || lay.pit.l > lay.br.r || lay.pit.b < lay.br.t || lay.pit.t > lay.br.b);
  check(!ov, 'chế độ gắp: nút GẮP! (y ' + Math.round(lay.br.t) + '–' + Math.round(lay.br.b) + ') không che hố (y ' + Math.round(lay.pit.t) + '–' + Math.round(lay.pit.b) + ')');
  check(lay.pit.l >= 0 && lay.pit.r <= lay.vw && (lay.pit.r - lay.pit.l) > lay.vw * 0.5, 'chế độ gắp: hố nằm trọn trong màn hình và rộng ' + Math.round((lay.pit.r - lay.pit.l) / lay.vw * 100) + '% (camera lùi đủ thấy khung)');
  check(lay.tags === 0 && lay.nav === 'none' && lay.player === false, 'chế độ gắp: thẻ giá ô ẩn, thanh nút đáy ẩn, nhân vật không che mép hố');
  await page.screenshot({ path: path.join(__dirname, '../games/tiem-may-gap/docs/shots/09-gap-camera-lui.png') });
  await S(() => TMG.sim.leaveClaw());
}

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

  await simSection();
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
  check(off.e3 === off.e2 && off.e2 > 0, `ngoại tuyến: 3 giờ vắng = trần 2 giờ (${off.e2}); 30 phút vắng ${off.e30}; dưới 1 phút ${off.e0}`);
  check(off.e30 <= off.e2 && off.e0 === 0, 'ngoại tuyến không giảm theo thời gian vắng và bằng 0 khi vắng dưới 1 phút');
  const saved = await S(() => JSON.parse(localStorage.getItem('tmg-save-v1')));
  saved.lastSeen = Date.now() - 3 * 3600 * 1000;
  await page.evaluate(s => { sessionStorage.setItem('tmg-init', '1'); localStorage.setItem('tmg-save-v1', JSON.stringify(s)); }, saved);
  await page.evaluate(() => { window.__noPersist = true; });
  // persist() chạy lúc pagehide sẽ ghi đè lastSeen; chặn bằng cách ghi lại ngay trước khi tải
  await page.addInitScript(s => { if (!sessionStorage.getItem('off-done')) { sessionStorage.setItem('off-done', '1'); localStorage.setItem('tmg-save-v1', JSON.stringify(s)); } }, saved);
  await page.reload(); await page.waitForFunction(() => window.TMG && window.TMG.ready, null, { timeout: 60000 });
  const lo = await S(() => ({ off: TMG.lastOffline, modal: !document.getElementById('modal').classList.contains('hide'), cash: TMG.S.cash, txt: document.getElementById('modal').textContent }));
  check(lo.modal && lo.off && lo.off.eff === 7200 && lo.off.amount > 0 && lo.off.amount <= lo.off.padCost, `mở lại sau 3 giờ: hộp "Chào mừng trở lại" hiện, tính 2 giờ, thưởng $${lo.off && lo.off.amount}`);
  const cashBefore = lo.cash;
  const s1btns = await S(() => [...document.querySelectorAll('#modal .btns button')].map(b => b.textContent));
  check(s1btns.length === 1 && !s1btns.some(t => t.includes('quảng cáo')), `A3 phiên 1: hộp "Chào mừng trở lại" không có nút quảng cáo (nút: ${s1btns.join(' | ')})`);
  check(await S(() => document.body.classList.contains('s1') && !TMG.shop.log.some(e => e.name === 'ad_started')), 'A3 phiên 1: body.s1 bật, chưa quảng cáo nào chạy');
  await page.click('#modal .btns button:last-child'); await step(2);
  check(await S(() => TMG.S.cash) - cashBefore >= lo.off.amount - 1, 'bấm "Nhận": tiền ngoại tuyến vào ví');

  // 6) rương ngày
  const cr = await S(() => { const sim = TMG.sim; sim.setDay('2099-01-01'); const was = sim.crateReady(); const n0 = TMG.S.p.carry.length + TMG.S.tray.length; sim.claimCrate(); const n1 = TMG.S.p.carry.length + TMG.S.tray.length; return { was, d: n1 - n0, again: sim.crateReady(), tier: Math.max(...TMG.S.p.carry.concat(TMG.S.tray).map(id => ({ ginger: 0, gingerw: 0, snowman: 0, deer: 1, nutcracker: 1, block: 1, snowhat: 2, gift: 2, alien: 2, trophy: 3, chest: 3 }[id]))) }; });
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

  await browserSection(page, errors, S, step);
  check(errors.length === 0, 'không có lỗi trang' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  console.log(`\n${passes} đạt, ${fails.length} hỏng`);
  await t.close(); clearTimeout(kill);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
