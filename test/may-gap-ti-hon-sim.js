// node test/may-gap-ti-hon-sim.js — bot chơi từng trò của Máy Gắp Tí Hon trong Chromium thật.
// Mỗi trò (16 trò + 2 trùm): hai đường thắng và một đường thua qua model input (bot ghi vào input, không gọi thẳng logic thắng),
// thêm đường thắng ở tốc độ tối đa ×2,2, và 3 trò chơi bằng chuột thật (page.mouse) để chắc đường sự kiện con trỏ chạy.
// Cuối cùng chạy một vòng thật từ sảnh tới hết mạng để kiểm state machine + tăng tốc + lưu.
// Env: PW_EXE=<chrome.exe>, MGTH_URL=<trang đã deploy>.
const path = require('path');
const { start } = require('./may-gap-ti-hon-serve.js');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);

const fails = [];
let passes = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (ok) passes++; else fails.push(msg); };

(async () => {
  const srv = process.env.MGTH_URL ? null : await start(8195);
  const URL = process.env.MGTH_URL || 'http://localhost:8195/games/may-gap-ti-hon/index.html';
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const kill = setTimeout(() => { console.log('FAIL hết giờ toàn bộ (25 phút)'); process.exit(2); }, 1500000);
  try {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); localStorage.removeItem('mgth-save'); });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL + '?fixed');
    await page.waitForFunction(() => window.MGTH && window.MGTH.ready, null, { timeout: 120000 });
    const ids0 = await page.evaluate(() => MGTH.micros), bosses = await page.evaluate(() => MGTH.bosses);
    check(ids0.length === 16, `bảng MICRO có 16 trò: ${ids0.join(', ')}`);
    check(bosses.length === 2, `có 2 trùm: ${bosses.join(', ')}`);
    const ids = (process.env.ONLY ? process.env.ONLY.split(',') : [...ids0, ...bosses]);
    const timing = {};

    const run = (id, want, speed = 1) => page.evaluate(([id, want, speed]) => MGTH.runMicro(id, { want, speed }), [id, want, speed]);
    for (const id of ids) {
      const t0 = Date.now();
      for (let k = 0; k < 2; k++) check(await run(id, 'win') === 'won', `${id}: bot muốn thắng → thắng (lần ${k + 1})`);
      check(await run(id, 'lose') === 'lost', `${id}: bot muốn thua → thua`);
      check(await run(id, 'win', 2.2) === 'won', `${id}: thắng được ở tốc độ ×2,2`);
      const dur = await page.evaluate(() => MGTH.cur && MGTH.cur.total);
      timing[id] = ((Date.now() - t0) / 1000).toFixed(1) + ' s';
    }
    console.log('thời gian chạy 4 lượt mỗi trò:', JSON.stringify(timing));
    if (process.env.ONLY) { console.log(`\n${passes} đạt, ${fails.length} hỏng`); process.exit(fails.length ? 1 : 0); }

    // Chuột thật: đưa con trỏ tới chỗ bot muốn chạm rồi bấm/nhả bằng page.mouse.
    for (const id of ['kela', 'tien', 'ban']) {
      page.evaluate(id => MGTH.runMicro(id, { want: 'none' }), id).catch(() => {});
      await page.waitForFunction(id => MGTH.cur && MGTH.cur.micro.id === id && MGTH.phase === 'play', id, { timeout: 30000 });
      for (let i = 0; i < 400; i++) {
        const st = await page.evaluate(() => {
          if (MGTH.phase !== 'play') return { done: true, state: MGTH.cur && MGTH.cur.m.state };
          const b = MGTH.cur.m.bot('win'); return { b, w: innerWidth, h: innerHeight };
        });
        if (st.done) { check(st.state === 'won', `${id}: thắng bằng chuột thật (page.mouse)`); break; }
        if (st.b && st.b.down) {
          await page.mouse.move((st.b.x + 1) / 2 * st.w, (1 - st.b.y) / 2 * st.h);
          await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up();
        } else if (st.b) await page.mouse.move((st.b.x + 1) / 2 * st.w, (1 - st.b.y) / 2 * st.h);
        await page.waitForTimeout(30);
      }
      await page.waitForFunction(() => MGTH.phase === 'idle', null, { timeout: 10000 }).catch(() => {});
    }

    // Vòng thật từ sảnh: không ai chơi → thua 4 trò liền → hết mạng. Kiểm tăng tốc sau 4 trò, lưu kỷ lục.
    await page.evaluate(() => MGTH.enterLobby());
    await page.waitForTimeout(500);
    await page.click('#playBtn');
    await page.waitForFunction(() => MGTH.phase === 'play', null, { timeout: 30000 });
    const seen = new Set();
    let sawSpeed = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 240000) {   // dt bị kẹp nên SwiftShader chậm thì 4 trò kéo dài hơn giờ thật
      const s = await page.evaluate(() => ({ phase: MGTH.phase, id: MGTH.cur && MGTH.cur.micro.id, lives: MGTH.run.lives, speed: MGTH.run.speed }));
      if (s.id) seen.add(s.id);
      if (s.phase === 'speedUp') sawSpeed = true;
      if (s.phase === 'over') break;
      await page.waitForTimeout(100);
    }
    const end = await page.evaluate(() => ({ phase: MGTH.phase, count: MGTH.run.count, lives: MGTH.run.lives, speed: MGTH.run.speed, save: JSON.parse(localStorage.getItem('mgth-save')) }));
    check(end.phase === 'over' && end.lives === 0 && end.count === 4, `vòng thật: 4 lần thua → hết mạng (phase ${end.phase}, trò ${end.count})`);
    check(seen.size === 4, `vòng thật bốc 4 trò khác nhau từ túi: ${[...seen].join(', ')}`);
    check(!sawSpeed && end.speed === 1, 'chưa qua trò thứ 4 nên chưa tăng tốc (tăng tốc chỉ khi còn mạng)');
    check(end.save && end.save.best === 4, `kỷ lục lưu ở mgth-save: ${end.save && end.save.best}`);
    // Tăng tốc: thắng 4 trò liền bằng bot qua state machine thật.
    const ticketsBefore = await page.evaluate(() => MGTH.save.tickets);
    await page.click('[data-act="again"]');
    await page.waitForFunction(() => MGTH.phase === 'intro' || MGTH.phase === 'play', null, { timeout: 30000 });
    await page.evaluate(() => { MGTH.input.bot = () => MGTH.cur && MGTH.phase === 'play' ? MGTH.cur.m.bot('win') : null; });
    await page.waitForFunction(() => MGTH.phase === 'speedUp' || MGTH.phase === 'over', null, { timeout: 240000, polling: 50 });
    const sp = await page.evaluate(() => ({ phase: MGTH.phase, speed: MGTH.run.speed, wins: MGTH.run.wins, tickets: MGTH.save.tickets }));
    await page.evaluate(() => { MGTH.input.bot = null; });
    check(sp.phase === 'speedUp' && Math.abs(sp.speed - 1.12) < 1e-6 && sp.wins === 4, `thắng 4 trò → NHANH HƠN, tốc độ ×${sp.speed}`);
    check(sp.tickets === ticketsBefore + 4, `mỗi trò thắng +1 vé: ${ticketsBefore} → ${sp.tickets}`);

    // Gacha: tốn 3 vé, mở đúng một nhân vật mới, chọn luôn nhân vật đó, lưu lại.
    await page.evaluate(() => MGTH.enterLobby());
    await page.waitForTimeout(600);
    await page.click('[data-act="gacha"]');
    const g0 = await page.evaluate(() => ({ t: MGTH.save.tickets, n: MGTH.save.unlocked.length }));
    await page.click('#spinBtn');
    await page.waitForFunction(() => /nhận được/.test(document.getElementById('gachaMsg').textContent), null, { timeout: 20000 });
    const g1 = await page.evaluate(() => ({ t: MGTH.save.tickets, n: MGTH.save.unlocked.length, cur: MGTH.save.current, saved: JSON.parse(localStorage.getItem('mgth-save')), msg: document.getElementById('gachaMsg').textContent }));
    check(g1.t === g0.t - 3 && g1.n === g0.n + 1 && g1.saved.unlocked.includes(g1.cur), `gacha: ${g0.t}→${g1.t} vé, ${g0.n}→${g1.n} nhân vật, "${g1.msg}"`);
    check(errors.length === 0, 'không có lỗi trang' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  } finally { clearTimeout(kill); await browser.close(); if (srv) srv.close(); }
  console.log(`\n${passes} đạt, ${fails.length} hỏng`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
