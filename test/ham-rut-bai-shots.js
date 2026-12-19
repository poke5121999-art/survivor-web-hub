// node test/ham-rut-bai-shots.js — chụp ảnh màn hình Hầm Rút Bài vào games/ham-rut-bai/docs/shots/ (dọc 390x844 và PC 1280x720).
const path = require('path'), fs = require('fs');
const { start } = require('./may-gap-ti-hon-serve.js');
const { chromium } = require(process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core'));
const OUT = path.join(__dirname, '..', 'games', 'ham-rut-bai', 'docs', 'shots');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await start(8194);
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const kill = setTimeout(() => process.exit(2), 480000);
  try {
    for (const [tag, w, h] of [['p', 390, 844], ['pc', 1280, 720]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })));
      const page = await ctx.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`http://localhost:8194/games/ham-rut-bai/index.html`);
      await page.waitForFunction(() => window.HRB && window.HRB.ready, null, { timeout: 120000 });
      const shot = async n => { await page.screenshot({ path: path.join(OUT, `${n}-${tag}.png`) }); console.log('chụp', n, tag); };
      const w8 = ms => page.waitForTimeout(ms);
      await page.evaluate(() => { const m = HRB.meta; m.d.flags.tutorial = true; m.d.xp = 700; m.d.gold = 1840; m.d.gems = 135; m.d.stats.bestDepth = 9; m.d.stats.clears = 12; m.d.pass.xp = 540;
        m.d.gear.weapon = { id: 'a', slot: 'weapon', rarity: 2, lvl: 3, name: 'Nỏ Thép' }; m.d.gear.armor = { id: 'b', slot: 'armor', rarity: 1, lvl: 1, name: 'Áo Da' }; m.d.heroes = ['Rogue', 'Rogue_Hooded']; m.save(); HRB.goHome(); });
      await w8(1800); await shot('01-sanh');
      await page.evaluate(() => HRB.startRun({ seed: 3 })); await w8(900); await shot('02-chon-ky-nang');
      await page.evaluate(() => document.querySelector('#skills .card').click()); await w8(700); await shot('03-rut-phong');
      await page.evaluate(() => { HRB.jump(9, { multishot: 2, orbit: 3, pierce: 2, power: 2, rapid: 2, burn: 1, explosive: 1 }, { pick: 1 }); HRB.auto = true; HRB.get().p.hp = HRB.get().p.maxHp * 0.7; }); await w8(7000); await shot('04-chien-dau');
      await page.evaluate(() => { HRB.auto = false; HRB.jump(10, { multishot: 2, orbit: 2, rapid: 2 }, {}); }); await w8(700); await shot('05-tinh-anh');
      await page.evaluate(() => { HRB.pickCard(0); HRB.auto = true; }); await w8(6000); await shot('06-tinh-anh-danh');
      await page.evaluate(() => { HRB.auto = false; HRB.jump(16, { multishot: 2, orbit: 2, power: 2 }, { pick: 0 }); HRB.auto = true; }); await w8(8500); await shot('07-trum');
      await page.evaluate(() => { HRB.auto = false; HRB.input().bot = null; const s = HRB.get(); s.p.iframes = 0; s.phase = 'clear'; s.room.card.reward = { kind: 'chest', rarity: 3 }; s.enemies.length = 0; s.clearT = 5; });
      await w8(900); await shot('08-ruong'); await page.evaluate(() => document.getElementById('chestOpen') && document.getElementById('chestOpen').click()); await w8(900); await shot('09-nhan-do');
      await page.evaluate(() => { document.getElementById('chSell') && document.getElementById('chSell').click(); const s = HRB.get(); s.phase = 'combat'; s.p.iframes = 0; s.p.hp = 3; s.hurtPlayer(999, 0, 0); }); await w8(2200); await shot('10-hoi-sinh');
      await page.evaluate(() => { document.querySelectorAll('.fs-ov').forEach(o => o.remove()); const s = HRB.get(); }); await w8(300);
      await page.evaluate(() => { HRB.goHome(); }); await w8(600);
      await page.evaluate(() => { HRB.openPass(); }); await w8(700); await shot('11-ham-pass');
      await page.evaluate(() => { document.getElementById('passX').click(); const k = 'fakeshop.ham-rut-bai.state'; }); await w8(300);
      await page.evaluate(() => { FakeShop.openShop('featured'); }); await w8(800); await shot('12-cua-hang');
      await page.evaluate(() => document.querySelectorAll('.fs-ov').forEach(o => o.remove()));
      await page.evaluate(() => { HRB.startRun({ seed: 3 }); const s = HRB.get(); }); await w8(300);
      await page.evaluate(() => { const s = HRB.get(); s.run.gold += 640; s.run.xp += 210; s.run.cleared = 9; s.run.kills = 87; s.run.depth = 9; s.p.hp = 4; s.p.iframes = 0; s.phase = 'combat'; s.room = { card: { depth: 9, kind: 'fight', name: 'x', reward: { kind: 'gold' }, enemies: [], risk: 1 }, obstacles: [], waves: [], waveIdx: 0, hpMul: 1, dmgMul: 1, seed: 1, time: 0, theme: 0, total: 0, waveT: 0 }; s.run.depth = 3; s.hurtPlayer(99, 0, 0); }); await w8(2600); await shot('13-ket-qua');
      console.log(tag, 'lỗi trang:', errors.length, errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
  } finally { clearTimeout(kill); await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
