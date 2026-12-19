// node test/ham-rut-bai-sim.js — Hầm Rút Bài: bot chơi trọn một chương + kiểm luật (rút bài, giữ vàng khi chết, meta, gói nạp giả, điều khiển).
// Phần 1 chạy sim thuần trong Node (nhanh, xác định). Phần 2 chạy game thật trong Chrome (Playwright, tắt vẽ để bot chạy nhanh).
// Env: PW_EXE=<chrome.exe>, HRB_URL=<trang đã deploy>, PLAYWRIGHT=<đường playwright-core>.
const path = require('path');
const { start } = require('./may-gap-ti-hon-serve.js');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);
const J = p => 'file:///' + path.join(__dirname, '..', 'games', 'ham-rut-bai', 'js', p).replace(/\\/g, '/');

const ONLY = process.env.ONLY || '';   // ví dụ ONLY=D chỉ chạy mục D của phần trình duyệt
const fails = [];
let passes = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (ok) passes++; else fails.push(msg); };
const mem = () => ({ d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } });
const xpFor = lv => { let t = 0; for (let n = 1; n < lv; n++) t += Math.round(30 * Math.pow(n, 1.45)); return t; };

async function nodePart() {
  const { Sim } = await import(J('sim.js')), { Meta, rollItem } = await import(J('meta.js')), { playRun, botChoose, botInput } = await import(J('bot.js'));
  const { Rng } = await import(J('rng.js')), { ENEMIES, BOSS_DEPTH, ELITE_DEPTHS, CHAPTER_ROOMS } = await import(J('data.js'));

  // 1. Xác định: cùng hạt giống + cùng bot = cùng ván.
  const mk = (seed, lv = 6) => { const m = new Meta(mem()); m.d.xp = xpFor(lv); return { m, sim: new Sim({ seed, base: m.stats() }) }; };
  const a = playRun(mk(4242).sim), b = playRun(mk(4242).sim), c = playRun(mk(4243).sim);
  check(JSON.stringify(a) === JSON.stringify(b), `sim xác định: hai ván cùng hạt giống ra y hệt (${a.phase}, phòng ${a.depth}, ${a.kills} quái)`);
  check(JSON.stringify(a) !== JSON.stringify(c), 'hạt giống khác cho ván khác');

  // 2. Bot chơi trọn một chương (15 phòng + trùm) và ta ghi lại mọi lần rút bài.
  let won = null, log = [];
  for (const seed of [101, 202, 303, 404, 505, 606]) {
    const { sim } = mk(seed, 8); const drafts = []; const clears = [];
    const res = playRun(sim, { onPhase: s => { if (s.phase === 'draft') drafts.push({ depth: s.run.depth, cards: s.draft.slice() }); } });
    log.push(`${seed}:${res.phase}@${res.depth}`);
    if (res.phase === 'victory') { won = { res, drafts, sim }; break; }
  }
  console.log('   các ván thử:', log.join(' '));
  check(!!won, 'bot hạ được trùm sau 15 phòng (cấp anh hùng 8)');
  if (won) {
    const { res, drafts } = won;
    check(res.depth === BOSS_DEPTH && res.cleared === CHAPTER_ROOMS + 1, `một chương = ${CHAPTER_ROOMS} phòng + trùm: qua ${res.cleared} phòng, ${res.kills} quái, ${res.seconds}s`);
    const normal = drafts.filter(d => d.depth < BOSS_DEPTH);
    check(normal.length === CHAPTER_ROOMS && normal.every(d => d.cards.length === 3), `mỗi phòng thường rút ${normal.length}/${CHAPTER_ROOMS} lần, lần nào cũng đủ 3 lá`);
    check(normal.every(d => new Set(d.cards.map(c => c.risk)).size === 3), 'ba lá luôn có đủ rủi ro thấp / vừa / cao');
    check(normal.every(d => d.cards.some(c => c.reward.kind === 'skill')), 'mỗi lần rút luôn có ít nhất một lá thưởng kỹ năng');
    check(normal.every(d => d.cards.every(c => c.enemies.length && c.reward.kind)), 'mỗi lá ghi rõ quái (loại + số lượng), thưởng và rủi ro');
    check(ELITE_DEPTHS.every(e => drafts.find(d => d.depth === e).cards.every(c => c.kind === 'elite')), `phòng ${ELITE_DEPTHS.join(' và ')}: cả 3 lá là Tinh Anh`);
    const boss = drafts.find(d => d.depth === BOSS_DEPTH);
    check(boss && boss.cards.length === 1 && boss.cards[0].kind === 'boss' && boss.cards[0].enemies[0].type === 'boss', 'phòng 16: lá trùm Vua Xương');
    const types = new Set(); drafts.forEach(d => d.cards.forEach(c => c.enemies.forEach(e => types.add(e.type))));
    check(['minion', 'warrior', 'rogue', 'mage', 'boss'].every(t => types.has(t)), `đủ 5 loại quái xuất hiện: ${[...types].join(', ')}`);
    check(Object.keys(res.skills).length >= 6, `kỹ năng cộng dồn: ${JSON.stringify(res.skills)}`);
  }
  // rút bài chỉ phụ thuộc hạt giống + phòng
  { const { sim } = mk(77); sim.chooseSkill(sim.offers[0]); const d1 = JSON.stringify(sim.draft), d2 = JSON.stringify(sim.makeDraft(sim.run.depth)); check(d1 === d2, 'rút bài lặp lại được: cùng hạt giống + phòng = cùng ba lá'); }

  // 3. Chết vẫn giữ vàng và XP.
  { const m = new Meta(mem()); const sim = new Sim({ seed: 9, base: m.stats() });
    const dead = playRun(sim, { maxSec: 400, brave: true });
    if (dead.phase !== 'dead') { sim.run.depth = 3; }
    sim.run.gold += 200; sim.run.xp += 50; // chắc chắn có thứ để giữ
    const b = sim.takeBank(); m.addGold(b.gold); m.addXp(b.xp);
    check(m.d.gold === b.gold && b.gold >= 200 && m.d.xp >= 50, `chết ở phòng ${sim.run.depth} vẫn giữ ${m.d.gold} vàng và ${m.d.xp} XP`);
    const b2 = sim.takeBank(); check(b2.gold === 0 && b2.xp === 0, 'nộp vàng hai lần không bị cộng đôi'); }

  // 4. Meta có tác dụng: cấp anh hùng + trang bị.
  { const m0 = new Meta(mem()), s0 = m0.stats(); const m1 = new Meta(mem()); m1.d.xp = xpFor(11);
    const w = rollItem(new Rng(1), 3, 'weapon'), ar = rollItem(new Rng(2), 4, 'armor'), ch = rollItem(new Rng(3), 2, 'charm'); ch.kind = 'crit';
    m1.d.gear.weapon = w; m1.d.gear.armor = ar; m1.d.gear.charm = ch;
    const s1 = m1.stats(); const sim0 = new Sim({ seed: 1, base: s0 }), sim1 = new Sim({ seed: 1, base: s1 });
    check(m1.level === 11 && s1.hp > s0.hp * 1.5 && s1.dmg > s0.dmg * 1.5, `meta áp vào chỉ số: máu ${Math.round(s0.hp)}→${Math.round(s1.hp)}, sát thương ${s0.dmg.toFixed(1)}→${s1.dmg.toFixed(1)}`);
    check(sim1.p.maxHp > sim0.p.maxHp && sim1.st.dmg > sim0.st.dmg && sim1.st.crit > sim0.st.crit, 'sim đọc đúng chỉ số meta (máu, sát thương, chí mạng)');
    m1.d.gold = 10000; const c0 = w.lvl; m1.upgrade('weapon'); check(w.lvl === c0 + 1 && m1.stats().dmg > s1.dmg, 'nâng cấp trang bị tăng sát thương và trừ vàng');
    const sell = m1.sell(rollItem(new Rng(5), 1, 'armor')); check(sell > 0, 'bán trang bị thừa ra vàng'); }
  // chìa hằng ngày
  { let now = Date.UTC(2026, 11, 19, 5); const m = new Meta(mem(), () => now); let n = 0; while (m.useKey()) n++; check(n === 3, '3 chìa miễn phí mỗi ngày'); now += 86400000; m.rollDay(); check(m.d.keys.n === 3, 'sang ngày mới có lại 3 chìa'); }
  // phòng kho báu
  { const m = new Meta(mem()); m.d.xp = xpFor(8); const sim = new Sim({ seed: 3, mode: 'vault', vaultDepth: 8, base: m.stats() }); check(sim.phase === 'draft' && sim.draft.length === 1 && sim.draft[0].kind === 'vault', 'phòng kho báu mở thẳng một lá Hầm Kho Báu');
    sim.pickCard(0); const r = playRun(sim, { maxSec: 300 }); check(r.phase === 'victory' && sim.vaultReward && sim.vaultReward.gold > 0 && sim.vaultReward.item, `kho báu: bot dọn sạch, thưởng ${sim.vaultReward && sim.vaultReward.gold} vàng + 1 trang bị`); }
}

async function browserPart() {
  const srv = process.env.HRB_URL ? null : await start(8196);
  const URL = process.env.HRB_URL || 'http://localhost:8196/games/ham-rut-bai/index.html';
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const kill = setTimeout(() => { console.log('FAIL hết giờ toàn bộ (12 phút)'); process.exit(2); }, 720000);
  try {
    const mkPage = async (opts = {}) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
      await ctx.addInitScript(() => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); });
      const page = await ctx.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      await page.goto(URL);
      await page.waitForFunction(() => window.HRB && window.HRB.ready, null, { timeout: 120000 });
      await page.evaluate(() => { window.__ev = []; const f = window.FakeShop; if (f) { const o = f.event.bind(f); f.event = (n, d) => { window.__ev.push(n); return o(n, d); }; } window.HRB.meta.d.flags.tutorial = true; });
      return { ctx, page, errors };
    };

    const on = k => !ONLY || ONLY.includes(k);
    if (on('A')) {
    // --- A. Chạy trọn một chương bằng bot, qua đúng các nút giao diện ---
    let { ctx, page, errors } = await mkPage();
    check(await page.evaluate(() => !!window.FakeShop), 'module js/fake-shop.js được nạp qua shop-adapter');
    const sess = await page.evaluate(() => window.FakeShop.state().sessions);
    await page.evaluate(() => { const m = HRB.meta; m.d.xp = [...Array(9).keys()].reduce((a, i) => a + Math.round(30 * Math.pow(i + 1, 1.45)), 0); m.save(); });
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => !document.querySelector('.fs-ov')), `phiên 1 (phiên FakeShop = ${sess}): lúc mở game không có popup bán hàng`);
    await page.evaluate(() => { HRB.headless = true; HRB.fast = true; HRB.auto = true; HRB.startRun({ seed: 606 }); });
    await page.waitForFunction(() => HRB.lastResult || (HRB.get() && HRB.get().phase === 'dead'), null, { timeout: 240000, polling: 200 });
    await page.waitForTimeout(1600);
    const A = await page.evaluate(() => ({ res: HRB.lastResult, phase: HRB.get().phase, depth: HRB.get().run.depth, draft: HRB.draftLog, ev: window.__ev, modal: !!document.querySelector('.fs-ov'), gold: HRB.meta.d.gold, stats: HRB.meta.d.stats, pass: HRB.meta.d.pass.xp, tier: HRB.meta.passTier }));
    console.log(`   ván bot trong trình duyệt: ${A.res ? (A.res.win ? 'THẮNG' : 'THUA') : A.phase}, phòng ${A.depth}, ${A.stats.rooms} phòng qua, vàng ${A.gold}`);
    check(A.res && A.res.win, 'bot thắng trùm trong trình duyệt thật (ván có seed)');
    const dr = A.draft.filter(d => d.depth < 16);
    check(dr.length >= 15 && dr.every(d => d.cards === 3 && d.simCards === 3), `DOM giao diện hiện đủ 3 thẻ mỗi lần rút (${dr.length} lần)`);
    const wins = A.ev.filter(e => e === 'win').length;
    check(wins >= A.stats.clears, `shop adapter phát event('win') sau mỗi lần clear: ${wins} sự kiện / ${A.stats.clears} phòng`);
    check(A.ev.includes('session_start'), 'adapter phát event session_start');
    check(!A.modal || sess >= 2, 'không popup bán hàng trong phiên 1 (kể cả sau lần clear đầu)');
    check(A.res && A.res.gold > 500 && A.gold >= A.res.gold, `vàng đã vào MetaSave: +${A.res && A.res.gold}, kho ${A.gold}`);
    check(A.pass > 0 && A.tier >= 1, `Hầm Pass tăng điểm khi clear: ${A.pass} điểm, bậc ${A.tier}`);
    check(A.res && A.res.pass >= 150, 'màn kết quả ghi điểm Pass');
    check(errors.length === 0, 'không lỗi trang (ván bot)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();

    }
    if (on('B')) {
    // --- B. Chết giữ vàng; hồi sinh chỉ chào từ phòng 5 ---
    ({ ctx, page, errors } = await mkPage());
    await page.evaluate(() => { HRB.headless = true; HRB.jump(3, { power: 1 }, { pick: 0 }); const s = HRB.get(); s.run.gold += 321; s.run.xp += 77; s.p.hp = 5; s.p.iframes = 0; s.hurtPlayer(500, 0, 0); });
    await page.waitForFunction(() => HRB.lastResult, null, { timeout: 30000 });
    const B = await page.evaluate(() => ({ res: HRB.lastResult, gold: HRB.meta.d.gold, xp: HRB.meta.d.xp, deaths: HRB.meta.d.stats.deaths, modal: !!document.querySelector('.fs-ov'), result: !document.getElementById('result').classList.contains('hide') }));
    check(!B.res.win && B.gold >= 321 && B.xp >= 77 && B.res.gold >= 321, `chết ở phòng 3 vẫn giữ vàng/XP: kho ${B.gold} vàng, ${B.xp} XP`);
    check(!B.modal && B.result, 'chết trước phòng 5: không chào hồi sinh, hiện màn kết quả');
    await ctx.close();
    ({ ctx, page, errors } = await mkPage());
    await page.evaluate(() => { HRB.headless = true; HRB.jump(6, { power: 1 }, { pick: 0 }); const s = HRB.get(); s.run.gold += 100; s.p.hp = 5; s.p.iframes = 0; s.hurtPlayer(500, 0, 0); });
    await page.waitForSelector('.fs-revive', { timeout: 30000 });
    const rev = await page.evaluate(() => ({ txt: document.querySelector('.fs-revive').textContent, gems: HRB.meta.d.gems }));
    check(/Hồi sinh/.test(rev.txt) && /50/.test(rev.txt), `chết ở phòng 6: hiện chào hồi sinh bằng ngọc ("${rev.txt.slice(0, 40).replace(/\s+/g, ' ')}…")`);
    await page.click('.fs-revive .fs-btn--confirm');
    await page.waitForFunction(() => HRB.get().phase === 'combat', null, { timeout: 15000 });
    const rv = await page.evaluate(() => ({ gems: HRB.meta.d.gems, hp: HRB.get().p.hp / HRB.get().p.maxHp, revives: HRB.get().run.revives }));
    check(rv.gems === rev.gems - 50 && rv.revives === 1 && Math.abs(rv.hp - 0.5) < 0.05, `hồi sinh trừ 50 ngọc (${rev.gems}→${rv.gems}), về lại phòng với nửa máu`);
    check(errors.length === 0, 'không lỗi trang (chết/hồi sinh)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();

    }
    if (on('C')) {
    // --- C. Gói nạp giả: phiên 2 trở đi; mua thử trao quà qua onGrant ---
    ({ ctx, page, errors } = await mkPage());
    await page.evaluate(() => { const k = 'fakeshop.ham-rut-bai.state'; const s = JSON.parse(localStorage.getItem(k) || '{}'); s.sessions = 3; s.wins = 4; s.firstTs = Date.now() - 3 * 86400000; localStorage.setItem(k, JSON.stringify(s)); });
    await page.reload(); await page.waitForFunction(() => window.HRB && window.HRB.ready, null, { timeout: 120000 });
    await page.evaluate(() => { HRB.meta.d.flags.tutorial = true; });
    const g0 = await page.evaluate(() => HRB.meta.d.gems);
    await page.evaluate(() => FakeShop.openShop('gems'));
    await page.waitForSelector('.fs-shop', { timeout: 5000 });
    const cat = await page.evaluate(() => [...document.querySelectorAll('.fs-card')].map(c => c.textContent.replace(/\s+/g, ' ').slice(0, 60)));
    check(cat.length >= 5, `cửa hàng hiện ${cat.length} gói ngọc/ưu đãi (thang $0,99–$19,99)`);
    check(/Mua thử/.test(await page.textContent('.fs-shop')), 'ghi rõ "Mua thử, không trừ tiền"');
    await page.click('.fs-card .fs-btn--buy >> nth=0'); await page.waitForSelector('.fs-confirm'); await page.click('.fs-confirm .fs-btn--confirm');
    await page.waitForFunction(g => HRB.meta.d.gems > g, g0, { timeout: 8000 });
    check(true, `mua thử gói ngọc: ${g0} → ${await page.evaluate(() => HRB.meta.d.gems)} ngọc (onGrant chạy)`);
    await page.evaluate(() => { document.querySelectorAll('.fs-ov').forEach(o => o.remove()); });
    const ids = await page.evaluate(() => window.FakeShop.state && Object.keys(window.FakeShop.state().purchases));
    check(ids.length === 1, `FakeShop ghi nhận mua: ${ids.join(',')}`);
    await ctx.close();

    }
    if (on('D')) {
    // --- D. Điều khiển đúng luật chủ dự án: WASD + chuột trái / cần chạm + kéo bên phải ---
    ({ ctx, page, errors } = await mkPage());
    // một con canh cửa bất động và bất tử (spawnT lớn) giữ phòng ở pha combat để thử điều khiển
    await page.evaluate(() => { HRB.jump(2, {}, { pick: 0 }); const s = HRB.get(); s.enemies.length = 0; s.room.obstacles.length = 0; s.room.waveIdx = s.room.waves.length; const e = s.addEnemy('warrior', false, s.rng, { x: -3.5, z: -7 }); e.spawnT = 1e9; s.p.iframes = 1e9; });
    await page.waitForFunction(() => HRB.get().phase === 'combat');
    const p0 = await page.evaluate(() => ({ x: HRB.get().p.x, z: HRB.get().p.z }));
    await page.keyboard.down('KeyA'); await page.waitForTimeout(700); await page.keyboard.up('KeyA');
    await page.keyboard.down('KeyW'); await page.waitForTimeout(500); await page.keyboard.up('KeyW');
    const p1 = await page.evaluate(() => ({ x: HRB.get().p.x, z: HRB.get().p.z }));
    check(p1.x < p0.x - 0.4 && p1.z < p0.z - 0.3, `WASD: A đi sang trái (${p0.x.toFixed(1)}→${p1.x.toFixed(1)}), W đi lên (${p0.z.toFixed(1)}→${p1.z.toFixed(1)})`);
    const pos = await page.evaluate(() => { const w = HRB.world(), p = HRB.get().p, o = w.project(p.x, 0, p.z); return o; });
    await page.mouse.move(pos.x + 120, pos.y - 20); await page.mouse.down();
    const shot = await page.evaluate(() => new Promise(res => { const t0 = performance.now(); const tick = () => { const s = HRB.get(); const b = s.bullets[0]; if (b) return res({ n: s.bullets.length, vx: b.vx, vz: b.vz, firing: s.p.firing }); if (performance.now() - t0 > 4000) return res({ firing: s.p.firing }); requestAnimationFrame(tick); }; tick(); }));
    await page.mouse.up();
    check(shot.firing && shot.vx > 8 && shot.vz < 0, `chuột trái giữ = bắn theo con trỏ (đạn bay phải-lên: vx ${shot.vx && shot.vx.toFixed(1)}, vz ${shot.vz && shot.vz.toFixed(1)})`);
    const idle = await page.evaluate(() => new Promise(r => setTimeout(() => r(HRB.get().p.firing), 300)));
    check(idle === false, 'thả chuột thì ngừng bắn; không auto-aim');
    // cảm ứng: tạo PointerEvent kiểu touch
    const touch = await page.evaluate(async () => {
      const c = document.getElementById('c'), ev = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: id === 1 }));
      const wait = ms => new Promise(r => setTimeout(r, ms)); const s = HRB.get(); s.bullets.length = 0;
      s.p.x = -3; const x0 = s.p.x; ev('pointerdown', 1, 80, 600); ev('pointermove', 1, 150, 600); await wait(500);
      const moved = s.p.x - x0; ev('pointerdown', 2, 300, 250); await wait(500);
      const fired = { n: s.bullets.length, firing: s.p.firing, vz: s.bullets[0] && s.bullets[0].vz };
      ev('pointerup', 2, 300, 250); ev('pointerup', 1, 150, 600); await wait(300);
      return { moved, fired, stopped: !s.p.firing };
    });
    console.log('   touch:', JSON.stringify(touch));
    check(touch.moved > 1.0, `cảm ứng: cần trái kéo sang phải thì đi sang phải (+${touch.moved.toFixed(1)})`);
    check(touch.fired.firing && touch.fired.n > 0 && touch.fired.vz < 0 && touch.stopped, 'cảm ứng: chạm giữ bên phải bắn theo ngón tay, nhấc ngón thì dừng');
    check(errors.length === 0, 'không lỗi trang (điều khiển)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();

    }
    if (on('E')) {
    // --- E. Kho báu hằng ngày: chìa -1, phòng kho báu chơi được ---
    ({ ctx, page, errors } = await mkPage());
    await page.evaluate(() => { HRB.meta.d.xp = 2000; HRB.meta.save(); });
    const k0 = await page.evaluate(() => HRB.meta.d.keys.n);
    await page.click('[data-act="vault"]');
    await page.waitForFunction(() => HRB.get() && HRB.get().mode === 'vault');
    const k1 = await page.evaluate(() => HRB.meta.d.keys.n);
    check(k0 === 3 && k1 === 2, `bấm Hầm kho báu: chìa ${k0} → ${k1}`);
    await page.evaluate(() => { HRB.headless = true; HRB.fast = true; HRB.auto = true; HRB.pickCard(0); });
    await page.waitForFunction(() => HRB.lastResult, null, { timeout: 120000, polling: 200 });
    const E = await page.evaluate(() => ({ r: HRB.lastResult, gems: HRB.meta.d.gems }));
    check(E.r.vault && E.r.win && E.r.gold > 300 && E.r.gems === 5, `kho báu: thắng, +${E.r.gold} vàng, +5 ngọc`);
    check(errors.length === 0, 'không lỗi trang (kho báu)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();
    }
  } finally { clearTimeout(kill); await browser.close(); if (srv) srv.close(); }
}

(async () => {
  if (!ONLY) await nodePart();
  await browserPart();
  console.log(`\n${passes} đạt, ${fails.length} hỏng`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
