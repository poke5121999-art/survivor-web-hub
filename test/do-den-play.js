// node test/do-den-play.js — Đò Đèn trong Chromium thật, khung điện thoại dọc 423x919, chạm bằng chuột vào đúng chỗ người
// chơi chạm. Đi hết: vào thẳng màn 1 có bàn tay hướng dẫn → thắng → làng mở → dựng hạng mục → màn 2 → thua → hồi sinh
// bằng xu → cửa hàng → tải lại trang giữ tiến trình. Env: DD_URL=<trang đã deploy>, PW_EXE=<chrome-headless-shell>.
const path = require('path');
const { start } = require('./serve.js');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg); };

(async () => {
  const srv = process.env.DD_URL ? null : await start(8137);
  const URL = process.env.DD_URL || 'http://localhost:8137/do-den/index.html';
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 423, height: 919 }, deviceScaleFactor: 1, hasTouch: false });
  await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' }))); // qua cổng game-gate.js trên Pages
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const S = fn => page.evaluate(fn);
  const until = async (fn, ms, label) => {
    try { await page.waitForFunction(fn, null, { timeout: ms, polling: 100 }); return true; } catch (e) { console.log(`  (hết giờ chờ: ${label})`); return false; }
  };
  // Chạm như người: lấy vị trí màn hình của khách trên bến, bấm chuột đúng chỗ đó.
  const tapPassenger = async pick => {
    const p = await page.evaluate(pick);
    if (!p) return false;
    await page.mouse.click(p.x, p.y);
    return true;
  };
  const smartPick = () => {
    const d = __dd, s = d.game.s;
    if (!s || s.phase !== 'play' || d.game.screen !== 'play') return null;
    const b = d.S.boat(s), m = d.S.tappable(s);
    const o = m.find(x => x.color === b.color) || m[0];
    if (!o) return null;
    return d.board.screenOf(d.board.cellPos(o.x, o.y).setY(0.35));
  };
  const playOut = async (limit = 200) => {
    for (let i = 0; i < limit; i++) {
      const ph = await S(() => __dd.game.s.phase);
      if (ph !== 'play') return ph;
      if (!(await tapPassenger(smartPick))) await page.waitForTimeout(150);
      await page.waitForTimeout(120);
    }
    return S(() => __dd.game.s.phase);
  };

  await page.goto(URL);
  await until(() => window.__dd, 30000, 'game boot');
  check(await S(() => __dd.game.screen === 'play' && __dd.game.L.id === 1), 'người chơi mới vào thẳng màn 1, không qua menu');
  await page.waitForTimeout(800);
  check(await S(() => !document.getElementById('hand').classList.contains('hide')), 'màn 1 có bàn tay chỉ người cần chạm');
  const blank = await S(() => { const c = document.getElementById('c'); return c.width > 0 && c.height > 0; });
  check(blank, 'canvas 3D đã dựng');
  const coins0 = await S(() => __dd.st.coins);
  check(await playOut() === 'won', 'chạm chuột thật qua hết màn 1');
  check(await until(() => /Tuyệt vời/.test(document.getElementById('popCard').textContent), 6000, 'popup thắng'), 'hiện bảng thắng');
  check(await S(() => __dd.st.coins) > coins0 && await S(() => __dd.st.lamps) === 1, 'thắng màn được xu và 1 đèn');
  check(await S(() => Object.keys(__dd.audio.buf).length) >= 20, 'âm thanh đã nạp sau lần chạm đầu');
  await page.click('[data-act="winNext"]');
  check(await until(() => !document.getElementById('home').classList.contains('hide'), 4000, 'màn hình chính'), 'sau màn 1 về làng');
  check(await until(() => /Làng Bến Đèn/.test(document.getElementById('popCard').textContent), 3000, 'thẻ Mới làng'), 'làng mở khoá với thẻ "Mới!"');
  await page.click('[data-act="closeNew"]');
  await page.click('[data-act="build"]');
  check(await S(() => __dd.st.village.ben === 1 && __dd.st.lamps === 0), 'dùng 1 đèn dựng hạng mục đầu của làng');
  await page.waitForTimeout(400);
  await page.click('[data-act="play"]', { force: true }); // nút Chơi "thở" liên tục nên Playwright coi là chưa đứng yên
  check(await S(() => __dd.game.L.id === 2), 'nút Chơi vào màn 2');
  check(await playOut() === 'won', 'qua màn 2 (có ghế chờ)');
  await page.click('[data-act="winNext"]');

  // Thua và hồi sinh: vào màn khó, chạm sai màu cho tới khi đầy ghế.
  await S(() => { __dd.st.level = 14; __dd.st.coins = 2000; __dd.st.lives = 5; });
  await page.click('[data-act="play"]', { force: true }).catch(() => {});
  await S(() => { if (__dd.game.L.id !== 14) __dd.start(14); });
  check(await until(() => /Màn Khó/.test((document.querySelector('.hard-banner') || {}).textContent || ''), 2000, 'banner màn khó'), 'màn khó mở bằng banner "Màn Khó"');
  await page.waitForTimeout(500);
  for (let i = 0; i < 40; i++) {
    const ph = await S(() => __dd.game.s.phase);
    if (ph !== 'play') break;
    await tapPassenger(() => { const d = __dd, s = d.game.s, b = d.S.boat(s); const o = d.S.tappable(s).find(x => x.color !== b.color); return o && d.board.screenOf(d.board.cellPos(o.x, o.y).setY(0.35)); });
    await page.waitForTimeout(100);
  }
  check(await until(() => /Hết ghế chờ/.test(document.getElementById('popCard').textContent), 6000, 'popup thua'), 'đầy ghế chờ thì hiện bảng thua có lời mời hồi sinh');
  const cap0 = await S(() => __dd.game.s.benchCap);
  await page.click('[data-act="continueCoins"]');
  check(await page.evaluate(c => __dd.game.s.phase === 'play' && __dd.game.s.benchCap === c + 2 && __dd.st.coins === 1700, cap0), 'hồi sinh bằng 300 xu: thêm 2 ghế, chơi tiếp');

  // Cửa hàng mô phỏng.
  await page.click('[data-act="shop"]');
  const c1 = await S(() => __dd.st.coins);
  await page.click('[data-act="buyPack"][data-key="p1"]');
  check(await S(() => __dd.st.coins) === c1 + 500, 'mua gói 500 xu (mô phỏng) cộng đúng 500');
  await page.click('[data-act="close"]').catch(() => {});

  await page.evaluate(() => { __dd.st.tries = { 3: 3 }; __dd.start(3); });
  const base3 = await S(() => __dd.game.s.benchCap);
  await page.waitForTimeout(1200);
  check(await page.evaluate(b => __dd.game.s.benchCap === b + 1, base3), 'thua 3 lần liền ở một màn thì lần sau được thêm 1 ghế chờ');

  // Tải lại trang: tiến trình còn nguyên.
  const lvl = await S(() => __dd.st.level);
  await page.reload();
  await until(() => window.__dd, 30000, 'reload');
  check(await S(() => __dd.st.level) === lvl && await S(() => __dd.st.village.ben) === 1, 'tải lại trang vẫn giữ màn và làng');
  check(await S(() => __dd.game.screen === 'home'), 'người chơi cũ mở game vào làng');

  // Đo khung hình trong lúc chơi một màn lớn (SwiftShader chạy bằng CPU: số chỉ để so A/B, không phải số điện thoại).
  await S(() => { __dd.st.level = 39; __dd.start(39); });
  await page.waitForTimeout(500);
  for (let i = 0; i < 25; i++) { await tapPassenger(smartPick); await page.waitForTimeout(150); }
  const fm = await S(() => { const f = __dd.frameMs.slice(-200).sort((a, b) => a - b); return { n: f.length, p50: f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)] }; });
  console.log(`  khung hình màn 39 (SwiftShader): p50 ${fm.p50.toFixed(1)} ms, p99 ${fm.p99.toFixed(1)} ms, ${fm.n} khung`);
  const draws = await S(() => __dd.board.renderer.info.render.calls);
  console.log(`  draw call mỗi khung: ${draws}`);
  check(draws < 220, `draw call mỗi khung dưới 220 (đo ${draws})`);

  check(errors.length === 0, `không lỗi JS (${errors.slice(0, 3).join(' | ') || 'sạch'})`);
  await browser.close();
  if (srv) srv.close();
  console.log(fails.length ? `\n${fails.length} FAIL` : '\nall ok');
  process.exit(fails.length ? 1 : 0);
})();
