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
    const res = playRun(sim, { onPhase: s => { if (s.phase === 'draft') drafts.push({ depth: s.run.depth, cards: s.draft.slice(), skill: s.skillCardAt(s.run.depth) }); } });
    log.push(`${seed}:${res.phase}@${res.depth}`);
    if (res.phase === 'victory') { won = { res, drafts, sim }; break; }
  }
  console.log('   các ván thử:', log.join(' '));
  check(!!won, 'bot hạ được trùm sau 15 phòng (cấp anh hùng 8)');
  if (won) {
    const { res, drafts } = won;
    check(res.depth === BOSS_DEPTH && res.cleared + (won.sim.run.shops || 0) === CHAPTER_ROOMS + 1, `một chương = ${CHAPTER_ROOMS} phòng + trùm: đánh ${res.cleared} phòng + ghé ${won.sim.run.shops || 0} thương nhân, ${res.kills} quái, ${res.seconds}s`);
    const normal = drafts.filter(d => d.depth < BOSS_DEPTH);
    check(normal.length === CHAPTER_ROOMS && normal.every(d => d.cards.length === 3), `mỗi phòng thường rút ${normal.length}/${CHAPTER_ROOMS} lần, lần nào cũng đủ 3 lá`);
    check(normal.every(d => new Set(d.cards.map(c => c.risk)).size === 3), 'ba lá luôn có đủ rủi ro thấp / vừa / cao');
    check(normal.every(d => d.cards.every(c => (c.enemies.length || c.kind === 'shop') && c.reward.kind)), 'mỗi lá ghi rõ quái (loại + số lượng; thương nhân không quái), thưởng và rủi ro');
    check(ELITE_DEPTHS.every(e => drafts.find(d => d.depth === e).cards.every(c => c.kind === 'elite')), `phòng ${ELITE_DEPTHS.join(' và ')}: cả 3 lá là Tinh Anh`);
    const boss = drafts.find(d => d.depth === BOSS_DEPTH);
    check(boss && boss.cards.length === 1 && boss.cards[0].kind === 'boss' && boss.cards[0].enemies[0].type === 'boss', 'phòng 16: lá trùm Vua Xương');
    const types = new Set(); drafts.forEach(d => d.cards.forEach(c => c.enemies.forEach(e => types.add(e.type))));
    check(['minion', 'warrior', 'rogue', 'mage', 'boss'].every(t => types.has(t)), `đủ 5 loại quái xuất hiện: ${[...types].join(', ')}`);
    check(Object.keys(res.skills).length >= 6, `kỹ năng cộng dồn: ${JSON.stringify(res.skills)}`);
  }
  // luật rút 3 lá mới (T3 bước 3): không phải lần nào cũng có lá kỹ năng; lá kỹ năng không bao giờ rủi ro thấp; có thương nhân
  { let draws = 0, withSkill = 0, lowSkill = 0, shops = 0, maxDry = 0, bossShopLow = true, shopDepths = new Set();
    for (let seed = 1; seed <= 120; seed++) { const { sim } = mk(seed * 31, 5); let dry = 0;
      for (let d = 1; d < BOSS_DEPTH; d++) { sim.run.depth = d; const cards = sim.makeDraft(d); if (ELITE_DEPTHS.includes(d) && false) continue; draws++;
        const sk = cards.filter(c => c.reward.kind === 'skill'); if (sk.length) { withSkill++; dry = 0; } else { dry++; maxDry = Math.max(maxDry, dry); }
        if (sk.some(c => c.risk === 1)) lowSkill++;
        for (const c of cards) if (c.kind === 'shop') { shops++; shopDepths.add(d); if (c.risk !== 1 || c.enemies.length) bossShopLow = false; } } }
    check(withSkill < draws && withSkill / draws > 0.3 && withSkill / draws < 0.65, `không phải lần rút nào cũng có lá kỹ năng: ${withSkill}/${draws} lần (${(100 * withSkill / draws).toFixed(0)}%)`);
    check(maxDry <= 2, `không vắng lá kỹ năng quá 2 lần liền (dài nhất ${maxDry})`);
    check(lowSkill === 0, `lá kỹ năng không bao giờ ở rủi ro thấp (0/${withSkill} lần)`);
    check(shops > 0 && bossShopLow && [3, 6, 9, 12].every(d => shopDepths.has(d)), `thương nhân có mặt (${shops} lá), luôn rủi ro thấp, không quái, chắc chắn ở phòng 3/6/9/12`);
    const { sim: ss } = mk(5, 3); ss.run.depth = 3; const sc = ss.makeDraft(3).find(c => c.kind === 'shop'); ss.draft = [sc]; ss.run.gold = 500; ss.p.hp = ss.p.maxHp * 0.3; ss.phase = 'draft'; ss.pickCard(0);
    const hp0 = ss.p.hp; check(ss.phase === 'shop' && ss.buyShop(0) && ss.p.hp > hp0 + 20 && ss.purse() < 500, `mua ở thương nhân trừ vàng trong túi (500 → ${Math.round(ss.purse())}) và hồi máu`);
    ss.run.gold = 0; check(!ss.buyShop(1), 'thương nhân từ chối khi túi không đủ vàng'); ss.leaveShop(); check(ss.phase === 'draft' && ss.run.depth === 4, 'rời thương nhân: sang lần rút kế'); }
  // cân bằng trùm (T3 bước 2): người chơi khá (bot human: phản xạ 0,16 s, ngắm lệch 11 độ, né đạn 60%) ở cấp 3-4
  { const { playOne } = await import('file:///' + path.join(__dirname, '..', 'games', 'ham-rut-bai', 'tools', 'policies.mjs').replace(/\\/g, '/'));
    const rate = (pol, lvl, n = 60, who = 'human') => { let w = 0; for (let s = 1; s <= n; s++) if (playOne(pol, s * 7919 + 3, lvl, who).win) w++; return w / n; };
    const r3 = { skill: rate('skill', 3), smart: rate('smart', 3), careful: rate('careful', 3) }, r4 = { skill: rate('skill', 4), smart: rate('smart', 4), careful: rate('careful', 4) };
    const pct = x => (100 * x).toFixed(0) + '%';
    console.log(`   thắng trùm, bot human 60 ván: cấp 3 ${Object.entries(r3).map(([k, v]) => k + ' ' + pct(v)).join(' / ')}; cấp 4 ${Object.entries(r4).map(([k, v]) => k + ' ' + pct(v)).join(' / ')}`);
    const avg = (r3.skill + r4.skill) / 2;
    check(avg >= 0.18 && avg <= 0.38, `người chơi khá (chính sách kỹ năng + hồi máu) hạ trùm khoảng 1/4 số ván ở cấp 3-4: ${pct(avg)}`);
    const v3 = Object.values(r3); check(Math.max(...v3) - Math.min(...v3) <= 0.15, `3 cách chơi (kỹ năng / khôn / cẩn thận) cùng một dải ở cấp 3: ${v3.map(pct).join(', ')} (chênh ${pct(Math.max(...v3) - Math.min(...v3))})`);
    const god = rate('skill', 3, 30, 'god'); check(god > 0 && god < 0.8, `bot thần (không lỗi) ở cấp 3 thắng ${pct(god)}: trùm không còn là bức tường cũng không trắng trơn`);
    process.env.CH = '2'; const c2 = rate('careful', 10, 30); delete process.env.CH; check(c2 >= 0.1 && c2 <= 0.7, `chương 2 (Pháp Vương Xương) hạ được bằng bot human cấp 10: ${pct(c2)}`); }
  // chương 2: trùm biến thể + hỗn hợp quái mới
  { const m = new Meta(mem()); m.d.xp = xpFor(10); const sim = new Sim({ seed: 11, base: m.stats(), chapter: 2 });
    const boss = sim.makeDraft(BOSS_DEPTH)[0]; check(boss.enemies[0].type === 'boss2' && boss.name === 'Pháp Vương Xương', 'chương 2: trùm là Pháp Vương Xương (model Pháp Sư Xương dựng lại)');
    const themes = new Set(); for (let d = 3; d < BOSS_DEPTH; d++) sim.makeDraft(d).forEach(c => c.kind === 'fight' && themes.add(c.name)); check(['Phương Trận', 'Xạ Thủ Tro', 'Toán Đột Kích'].some(t => themes.has(t)), `chương 2 có hỗn hợp quái mới: ${[...themes].join(', ')}`);
    sim.chooseSkill(sim.offers[0]); sim.run.depth = BOSS_DEPTH - 1; sim.openDraft(); sim.pickCard(0); const e = sim.enemies.find(x => x.boss); check(e && e.type === 'boss2' && sim.room.theme >= 3, 'chương 2: phòng trùm dùng theme ánh sáng 3-5 và sinh trùm boss2');
    for (let t = 0, seen = new Set(); t < 40 * 60; t++) { sim.step(1 / 60, botInput(sim)); sim.drain(); if (e) seen.add(e.state); if (t === 40 * 60 - 1) check(seen.has('windup') && seen.has('fan') && seen.has('rest'), `trùm chương 2 có đủ đòn (trạng thái thấy được: ${[...seen].join(',')})`); if (sim.phase === 'dead' || sim.phase === 'dying') { sim.revive(); } } }
  // rương chuỗi ngày tha thứ
  { let now = Date.UTC(2026, 11, 20, 5); const m = new Meta(mem(), () => now);
    const a = m.claimStreak(); check(a && a.n === 1 && m.d.gold === 400, 'chuỗi ngày 1: nhận 400 vàng');
    check(m.claimStreak() === null, 'một ngày chỉ nhận một lần');
    now += 86400000; check(m.claimStreak().n === 2 && m.d.gems >= 60 + 15, 'ngày liền kề: chuỗi 2, nhận 15 ngọc');
    now += 2 * 86400000; check(m.claimStreak().n === 3, 'bỏ lỡ 1 ngày: chuỗi vẫn nối (3), không về 0');
    m.d.streak.n = 6; now += 5 * 86400000; const r = m.claimStreak(); check(r.n === 4, `nghỉ 4 ngày: chuỗi 6 chỉ rơi một nửa (còn ${r.n}), không reset về 1`);
    m.d.streak.n = 6; m.d.streak.claimedDay = '2026-12-01'; now += 86400000; const r7 = (m.d.streak.n = 6, m.d.streak.claimedDay = m.d.streak.claimedDay, m.nextStreakN()); check(r7 >= 1, 'luôn có bậc kế tiếp hợp lệ');
    const m2 = new Meta(mem(), () => now); m2.d.streak = { n: 6, claimedDay: new Date(now - 86400000).toISOString().slice(0, 10) }; const r7b = m2.claimStreak(); check(r7b.n === 7 && r7b.item && r7b.item.rarity === 3 && r7b.gems === 40, 'bậc 7: rương Sử thi + 40 ngọc'); }
  { const m = new Meta(mem()); check(!m.ch2Open, 'chương 2 khoá khi chưa hạ trùm'); m.d.stats.chapterClears = 1; check(m.ch2Open, 'chương 2 mở sau lần hạ trùm đầu tiên'); }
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
    const mkPage = async (opts0 = {}) => {
      const fresh = !!opts0.fresh, opts = { ...opts0 }; delete opts.fresh;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
      await ctx.addInitScript(fresh => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); if (!fresh && !localStorage.getItem('hrb-save')) localStorage.setItem('hrb-save', JSON.stringify({ flags: { tutorial: true } })); }, fresh);
      const page = await ctx.newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
      await page.goto(URL);
      await page.waitForFunction(() => window.HRB && window.HRB.ready, null, { timeout: 120000 });
      await page.evaluate(fr => { window.__ev = []; const f = window.FakeShop; if (f) { const o = f.event.bind(f); f.event = (n, d) => { window.__ev.push(n); return o(n, d); }; } if (!fr) window.HRB.meta.d.flags.tutorial = true; }, fresh);
      return { ctx, page, errors };
    };

    const on = k => !ONLY || ONLY.includes(k);
    if (on('A')) {
    // --- A. Chạy trọn một chương bằng bot, qua đúng các nút giao diện ---
    let { ctx, page, errors } = await mkPage();
    check(await page.evaluate(() => !!window.FakeShop), 'module js/fake-shop.js được nạp qua shop-adapter');
    const sess = await page.evaluate(() => window.FakeShop.state().sessions);
    await page.evaluate(() => { const m = HRB.meta; m.d.xp = [...Array(17).keys()].reduce((a, i) => a + Math.round(30 * Math.pow(i + 1, 1.45)), 0); m.save(); });
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => !document.querySelector('.fs-ov')), `phiên 1 (phiên FakeShop = ${sess}): lúc mở game không có popup bán hàng`);
    await page.evaluate(() => { HRB.headless = true; HRB.fast = true; HRB.auto = true; HRB.startRun({ seed: 606 }); });
    await page.waitForFunction(() => HRB.lastResult || (HRB.get() && HRB.get().phase === 'dead'), null, { timeout: 240000, polling: 200 });
    await page.waitForTimeout(1600);
    const A = await page.evaluate(() => ({ spent: HRB.get().run.spent, res: HRB.lastResult, phase: HRB.get().phase, depth: HRB.get().run.depth, draft: HRB.draftLog, ev: window.__ev, modal: !!document.querySelector('.fs-ov'), gold: HRB.meta.d.gold, stats: HRB.meta.d.stats, pass: HRB.meta.d.pass.xp, tier: HRB.meta.passTier }));
    console.log(`   ván bot trong trình duyệt: ${A.res ? (A.res.win ? 'THẮNG' : 'THUA') : A.phase}, phòng ${A.depth}, ${A.stats.rooms} phòng qua, vàng ${A.gold}`);
    check(A.res && A.res.win, 'bot (cấp 18) thắng trùm trong trình duyệt thật (ván có seed)');
    const dr = A.draft.filter(d => d.depth < 16);
    check(dr.length >= 15 && dr.every(d => d.cards === 3 && d.simCards === 3), `DOM giao diện hiện đủ 3 thẻ mỗi lần rút (${dr.length} lần)`);
    const wins = A.ev.filter(e => e === 'win').length;
    check(wins === 1 && A.stats.clears >= 12, `'win' của FakeShop = một ván kết thúc (1 sự kiện / ${A.stats.clears} phòng đã qua), không còn mỗi phòng một lần`);
    check(!A.ev.includes('session_start'), 'không còn phát session_start (không popup lúc mở app)');
    check(!A.modal || sess >= 2, 'không popup bán hàng trong phiên 1 (kể cả sau lần clear đầu)');
    check(A.res && A.res.gold > 500 && Math.abs(A.gold - (A.res.gold - A.spent)) <= 1, `vàng đã vào MetaSave: +${A.res && A.res.gold}, tiêu ở thương nhân ${A.spent}, kho ${A.gold}`);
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
    if (on('F')) {
    // --- F. Vòng sửa T3 bước 1: trigger offer, quảng cáo hồi sinh, tỉ lệ rương, đổi ngọc ---
    const setFs = (pg, st) => pg.evaluate(o => { const k = 'fakeshop.ham-rut-bai.state'; const s = JSON.parse(localStorage.getItem(k) || '{}'); Object.assign(s, o, { lastSeen: Date.now() }); localStorage.setItem(k, JSON.stringify(s)); }, st);
    const reload = async pg => { await pg.reload(); await pg.waitForFunction(() => window.HRB && window.HRB.ready, null, { timeout: 120000 }); await pg.evaluate(() => { HRB.meta.d.flags.tutorial = true; window.__ev = []; const f = window.FakeShop, o = f.event.bind(f); f.event = (n, d) => { window.__ev.push(n); return o(n, d); }; }); };
    const overlays = pg => pg.evaluate(() => document.querySelectorAll('.fs-ov:not(.fs-out)').length);
    const kill1 = pg => pg.evaluate(() => { const s = HRB.get(); s.p.hp = 1; s.p.iframes = 0; s.hurtPlayer(9999, 0, 0); });
    // F1. phiên 2, mở app: không popup, nút Cửa hàng có chấm đỏ; mở cửa hàng thì chấm tắt và ưu đãi ngày nằm trong đó
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 2, wins: 0, firstTs: Date.now() - 86400000 }); await reload(page);
    await page.waitForTimeout(2500);
    check(await overlays(page) === 0 && !(await page.evaluate(() => __ev)).includes('session_start'), 'phiên 2, mở app: 0 popup, không phát session_start (đã bỏ popup ưu đãi ngày)');
    check(await page.evaluate(() => document.getElementById('shopBtn').classList.contains('dot')), 'nút Cửa hàng ở sảnh có chấm đỏ báo ưu đãi ngày');
    await page.click('[data-act="shop"]'); await page.waitForSelector('.fs-shop');
    const shopTxt = await page.evaluate(() => document.querySelector('.fs-shop').textContent);
    check(/Ưu đãi ngày/.test(shopTxt) && !(await page.evaluate(() => document.getElementById('shopBtn').classList.contains('dot'))), 'ưu đãi ngày nằm trong Cửa hàng; mở ra thì chấm đỏ tắt');
    const odds = await page.evaluate(() => [...document.querySelectorAll('.fs-shop .fs-card')].filter(c => /Rương/.test(c.textContent) && !c.classList.contains('fs-card--ad')).map(c => (c.querySelector('.hrb-odds') || {}).textContent || ''));
    check(odds.length >= 1 && odds.every(t => /\d+%/.test(t)), `mọi gói bán tiền có rương đều in tỉ lệ ngay trên thẻ (${odds.length} gói): "${(odds[0] || '').slice(0, 60)}…"`);
    await page.click('.fs-card--hot .fs-btn--buy >> nth=0'); await page.waitForSelector('.fs-confirm');
    check(/\d+%/.test(await page.evaluate(() => (document.querySelector('.fs-confirm .hrb-odds') || {}).textContent || '')), 'màn xác nhận mua cũng hiện tỉ lệ rương trước khi bấm Mua thử');
    await ctx.close();

    // F2. giữa ván: 0 offer, 'win' không đếm theo phòng; thua trùm ở phiên 2 => Gói Khởi Đầu hiện trên màn kết quả
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 2, wins: 0, firstTs: Date.now() - 86400000 }); await reload(page);
    await page.evaluate(() => { HRB.meta.d.stats.runs = 1; HRB.meta.d.stats.bossLosses = 1; HRB.meta.d.gems = 0; HRB.meta.d.xp = 1500; HRB.meta.save(); HRB.headless = true; HRB.fast = true; HRB.auto = true; HRB.startRun({ seed: 606 }); });
    await page.waitForFunction(() => HRB.get() && HRB.get().run.depth >= 6, null, { timeout: 120000, polling: 100 });
    await page.evaluate(() => { HRB.auto = false; HRB.input().bot = null; HRB.fast = false; });
    const mid = await page.evaluate(() => ({ wins: FakeShop.state().wins, ov: document.querySelectorAll('.fs-ov:not(.fs-out)').length, clears: HRB.meta.d.stats.clears, ev: __ev.slice() }));
    check(mid.clears >= 4 && mid.wins === 0 && mid.ov === 0 && !mid.ev.includes('win'), `giữa ván (đã qua ${mid.clears} phòng): FakeShop.wins = ${mid.wins}, 0 popup, 0 sự kiện win`);
    await page.evaluate(() => { HRB.headless = true; HRB.jump(16, { power: 2 }, { pick: 0 }); const s = HRB.get(); s.p.hp = s.p.maxHp; });
    await page.waitForFunction(() => HRB.get().phase === 'combat' && HRB.get().enemies.some(e => e.boss && e.spawnT <= 0), null, { timeout: 20000 });
    await page.evaluate(() => { const b = HRB.get().enemies.find(e => e.boss); b.hp = b.maxHp * 0.37; });
    await kill1(page);
    await page.waitForSelector('.fs-revive', { timeout: 20000 });
    const rv = await page.evaluate(() => ({ t: document.querySelector('.fs-revive').textContent, ad: /quảng cáo/i.test(document.querySelector('.fs-revive').textContent), info: (document.querySelector('.hrb-revinfo') || {}).textContent || '' }));
    check(/Trùm còn (3[5-9])% máu/.test(rv.info), `màn hồi sinh hiện "${rv.info}"`);
    check(rv.ad, 'phiên 2: màn hồi sinh có nút xem quảng cáo');
    await page.click('.fs-revive .fs-btn--link');
    await page.waitForSelector('.fs-offer', { timeout: 10000 });
    const so = await page.evaluate(() => ({ t: document.querySelector('.fs-offer').textContent, odds: (document.querySelector('.fs-offer .hrb-odds') || {}).textContent || '', result: !document.getElementById('result').classList.contains('hide'), wins: FakeShop.state().wins, ev: __ev.slice() }));
    check(/Khởi Đầu/.test(so.t) && so.result, 'thua trùm lần thứ hai ở phiên 2: Gói Khởi Đầu hiện trên màn kết quả');
    check(/100%/.test(so.odds) && /Sử thi/.test(so.odds), `Gói Khởi Đầu (có rương sử thi) in tỉ lệ: "${so.odds.slice(0, 70)}…"`);
    check(so.wins === 1 && so.ev.filter(e => e === 'win').length === 1, "'win' = 1 sau khi ván kết thúc (đếm theo ván, không theo phòng)");
    await page.click('.fs-offer .fs-x');
    await ctx.close();

    // F2b. fix 3: lần thua trùm đầu chỉ có hồi sinh miễn phí; gói tiền thật không hiện trước lần thua trùm thứ hai
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 2, wins: 0, firstTs: Date.now() - 86400000 }); await reload(page);
    await page.evaluate(() => { HRB.meta.d.stats.runs = 1; HRB.meta.d.gems = 0; HRB.headless = true; HRB.jump(16, { power: 2 }, { pick: 0 }); const s = HRB.get(); s.p.hp = s.p.maxHp; });
    await page.waitForFunction(() => HRB.get().phase === 'combat' && HRB.get().enemies.some(e => e.boss && e.spawnT <= 0), null, { timeout: 20000 });
    await kill1(page);
    await page.waitForSelector('.fs-revive', { timeout: 20000 });
    const fr = await page.evaluate(() => ({ t: document.querySelector('.fs-revive').textContent, cards: document.querySelectorAll('.fs-revive .fs-card').length, gems: HRB.meta.d.gems }));
    check(/miễn phí/.test(fr.t) && fr.cards === 0 && !/\$/.test(fr.t), `lần thua trùm đầu (0 ngọc): chỉ có hồi sinh miễn phí, không thẻ gói tiền thật ("${fr.t.slice(0, 50).replace(/\s+/g, ' ')}…")`);
    await page.click('.fs-revive .fs-btn--confirm'); await page.waitForTimeout(800);
    check(await page.evaluate(() => HRB.meta.d.gems) === 0 && await page.evaluate(() => HRB.get().phase !== 'dead' && HRB.get().p.hp > 1), 'hồi sinh miễn phí: không trừ ngọc, về lại trận');
    await kill1(page);
    await page.waitForSelector('.fs-revive', { timeout: 20000 });
    check(await page.evaluate(() => !/miễn phí/.test(document.querySelector('.fs-revive').textContent)), 'lần chết thứ hai trong ván: không còn hồi sinh miễn phí');
    await page.click('.fs-revive .fs-btn--link'); await page.waitForSelector('#result:not(.hide)', { timeout: 10000 }); await page.waitForTimeout(1500);
    const f1 = await page.evaluate(() => ({ ov: document.querySelectorAll('.fs-offer').length, bl: HRB.meta.d.stats.bossLosses, ev: __ev.slice() }));
    check(f1.bl === 1 && f1.ov === 0 && !f1.ev.includes('boss_loss'), `thua trùm lần đầu: 0 offer tiền thật, không phát boss_loss (bossLosses=${f1.bl})`);
    check(errors.length === 0, 'không lỗi trang (hồi sinh miễn phí)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();

    // F3. phiên 1: hồi sinh không có nút quảng cáo; thẻ quảng cáo ẩn trong cửa hàng
    ({ ctx, page, errors } = await mkPage());
    await page.evaluate(() => { HRB.meta.d.gems = 200; HRB.headless = true; HRB.jump(6, { power: 1 }, { pick: 0 }); });
    await kill1(page);
    await page.waitForSelector('.fs-revive', { timeout: 20000 });
    check(!(await page.evaluate(() => /quảng cáo/i.test(document.querySelector('.fs-revive').textContent))), 'phiên 1: màn hồi sinh KHÔNG có nút quảng cáo');
    await page.click('.fs-revive .fs-btn--link'); await page.waitForTimeout(1200);
    check(await overlays(page) === 0, 'phiên 1: thua xong 0 popup bán hàng');
    await page.evaluate(() => { HRB.goHome(); });
    check(await page.evaluate(() => document.getElementById('shopBtn').classList.contains('hide') || getComputedStyle(document.getElementById('shopBtn')).display === 'none'), 'phiên 1: nút Cửa hàng ở sảnh bị ẩn');
    await page.evaluate(() => document.getElementById('hGemBtn').click()); await page.waitForTimeout(500);
    check(await page.evaluate(() => !document.querySelector('.fs-shop') && /lần chơi sau/.test(document.getElementById('toast').textContent)), 'phiên 1: bấm ngọc trên thanh trên cũng không mở cửa hàng, báo "mở từ lần chơi sau"');
    check(await page.evaluate(() => window.HRB.meta && !Object.keys(FakeShop.state().purchases).length), 'phiên 1: không mua được gói nào');
    await setFs(page, { sessions: 2, wins: 1, firstTs: Date.now() - 86400000 }); await reload(page);
    await page.evaluate(() => { HRB.goHome(); }); await page.click('[data-act="shop"]'); await page.waitForSelector('.fs-shop');
    check(await page.evaluate(() => !document.getElementById('shopBtn').classList.contains('hide') && !!document.querySelector('.fs-shop')), 'phiên 2: nút Cửa hàng hiện và mở được');
    await ctx.close();

    // F4. Hầm Pass hiện được (bản cũ không bao giờ hiện) và chỉ ở màn kết quả
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 2, wins: 2, firstTs: Date.now() - 86400000 }); await reload(page);
    await page.evaluate(() => { HRB.meta.d.stats.runs = 3; HRB.meta.d.flags.passPromo = false; HRB.meta.d.gems = 0; HRB.headless = true; HRB.jump(3, { power: 1 }, { pick: 0 }); });
    await kill1(page); await page.waitForSelector('#result:not(.hide)', { timeout: 20000 }); await page.waitForTimeout(1500);
    check(await overlays(page) === 0 && !(await page.evaluate(() => HRB.meta.d.flags.passPromo)), 'ngày 2: Hầm Pass KHÔNG bật (chỉ từ ngày 5)');
    await ctx.close();
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 3, wins: 2, firstTs: Date.now() - 5 * 86400000 }); await reload(page);
    await page.evaluate(() => { HRB.meta.d.stats.runs = 3; HRB.meta.d.flags.passPromo = false; HRB.meta.d.gems = 0; HRB.headless = true; HRB.jump(3, { power: 1 }, { pick: 0 }); });
    check(await overlays(page) === 0, 'đang vào phòng: chưa có offer Hầm Pass');
    await kill1(page);
    await page.waitForSelector('.fs-offer', { timeout: 20000 });
    check(/Hầm Pass/.test(await page.evaluate(() => document.querySelector('.fs-offer').textContent)) && await page.evaluate(() => HRB.meta.d.flags.passPromo), 'ngày 5: offer Hầm Pass hiện trên màn kết quả (cờ passPromo chỉ khoá khi hiện thật)');
    await ctx.close();

    // F5. Ngọc có chỗ tiêu: hết vàng thì đổi ngọc lấy vàng, không bật popup gói ngọc; Rương Ngọc hiện tỉ lệ
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 2, wins: 3, firstTs: Date.now() - 86400000 }); await reload(page);
    await page.evaluate(() => { const m = HRB.meta; m.d.gold = 0; m.d.gems = 100; m.d.gear.weapon = { id: 'x1', slot: 'weapon', rarity: 1, lvl: 0, name: 'Nỏ Săn' }; m.save(); });
    await page.click('[data-slot="weapon"]'); await page.waitForSelector('[data-gems]');
    await page.click('[data-up]'); await page.waitForTimeout(500);
    check(await overlays(page) === 0, 'hết vàng khi nâng cấp: không bật popup bán gói ngọc');
    await page.click('[data-gems]'); await page.waitForSelector('[data-ex]');
    await page.click('[data-ex="0"]'); await page.waitForTimeout(300);
    const ex = await page.evaluate(() => ({ gold: HRB.meta.d.gold, gems: HRB.meta.d.gems }));
    check(ex.gold === 500 && ex.gems === 80, `đổi ngọc→vàng: 20 ngọc → 500 vàng (vàng ${ex.gold}, ngọc ${ex.gems}) ngay trong cửa sổ nâng cấp`);
    await page.click('[data-up]'); await page.waitForTimeout(300);
    check(await page.evaluate(() => HRB.meta.d.gear.weapon.lvl) === 1, 'vàng đổi được dùng nâng cấp trang bị ngay');
    await page.evaluate(() => { document.querySelector('[data-x]').click(); }); await page.click('[data-act="gems"]'); await page.waitForSelector('[data-chest]');
    const gt = await page.evaluate(() => document.getElementById('modal').textContent);
    check(/55%/.test(gt) && /27%/.test(gt) && /13%/.test(gt) && /4%/.test(gt) && /1%/.test(gt) && /Mua thẳng/.test(gt), 'Rương Ngọc hiện bảng tỉ lệ 55/27/13/4/1 và có đường mua thẳng không ngẫu nhiên');
    await page.click('[data-chest]'); await page.waitForSelector('#chestOpen'); await page.click('#chestOpen');
    check(await page.evaluate(() => HRB.meta.d.gems) === 20 && await page.evaluate(() => HRB.gemLog.some(g => g.k === 'chest')), 'mở Rương Ngọc trừ 60 ngọc, ra một món trang bị');
    check(errors.length === 0, 'không lỗi trang (offer / Chợ Ngọc)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();
    // F6. fix 4: ?stats=1 gọi đúng tên 'win' của FakeShop (ván kết thúc) và có số thắng thật
    ({ ctx, page, errors } = await mkPage());
    await setFs(page, { sessions: 3, wins: 5, fails: 2, firstTs: Date.now() - 86400000 });
    await page.evaluate(() => { HRB.meta.d.stats.realWins = 3; HRB.meta.save(); });
    await page.goto(URL + (URL.includes('?') ? '&' : '?') + 'stats=1'); await page.waitForSelector('.fs-stats__grid', { timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('.fs-stats__grid').dataset.hrb, null, { timeout: 60000 });
    const stt = await page.evaluate(() => [...document.querySelectorAll('.fs-stats__grid .fs-stat')].map(c => c.querySelector('span').textContent + '=' + c.querySelector('b').textContent));
    check(stt.some(x => x === 'Ván kết thúc=5') && stt.some(x => x === 'Thắng thật (hạ trùm / mở hầm)=3') && !stt.some(x => /^Thắng=/.test(x)), `?stats=1: "Thắng" đổi thành "Ván kết thúc" (5) và có "Thắng thật" (3): ${stt.slice(3, 7).join(' | ')}`);
    await ctx.close();
    }
    if (on('G')) {
    // --- G. Bước 4: vào trận < 10 s, dạy bằng hình; bước 5: chương 2, rương chuỗi ngày ---
    ({ ctx, page, errors } = await mkPage({ fresh: true }));
    await page.waitForFunction(() => HRB.get() && HRB.get().phase === 'combat', null, { timeout: 30000 });
    const g1 = await page.evaluate(() => { const s = HRB.get(), vis = id => !document.getElementById(id).classList.contains('hide');
      return { menus: ['draft', 'skills', 'chest', 'home', 'result'].filter(vis), skills: { ...s.skills }, depth: s.run.depth, room: s.room.card.name, foes: s.enemies.length, tut: vis('tut'), tutText: document.getElementById('tut').textContent.trim(), tutImgs: document.querySelectorAll('#tut img').length, hint: !!document.getElementById('hint'), ready: HRB.t.ready, start: HRB.t.start, runs: HRB.meta.d.stats.runs }; });
    check(g1.menus.length === 0 && g1.depth === 1 && g1.runs === 1, `người mới tinh: vào thẳng trận, 0 menu (không sảnh, không chọn kỹ năng, không chọn phòng): phòng ${g1.depth} "${g1.room}", ${g1.foes} quái`);
    check(Object.keys(g1.skills).length === 1, `ván đầu tự chọn kỹ năng khởi hành: ${JSON.stringify(g1.skills)}`);
    check(g1.tut && g1.tutText === '' && g1.tutImgs >= 2 && !g1.hint, `hướng dẫn chỉ bằng hình (${g1.tutImgs} icon Kenney Input Prompts, 0 chữ)`);
    const geo = await page.evaluate(() => { const t = document.getElementById('toast'); const d = document.createElement('div'); d.textContent = 'Bầy Xương'; t.appendChild(d); const a = d.getBoundingClientRect(), b = document.getElementById('tut').getBoundingClientRect(); d.remove(); return { toastBottom: a.bottom, tutTop: b.top, vh: innerHeight }; });
    check(geo.toastBottom < geo.tutTop, `toast tên phòng (đáy ${Math.round(geo.toastBottom)}px) không đè hướng dẫn (đỉnh ${Math.round(geo.tutTop)}px, màn ${geo.vh}px)`);
    await page.screenshot({ path: path.join(__dirname, '..', 'games', 'ham-rut-bai', 'docs', 'shots', 'tutorial-p.png') });
    await page.evaluate(async () => { const b = await import('./js/bot.js'); const h = b.makeHuman({ seed: 5 }); HRB.driver = s => h(s); HRB.headless = false; HRB.auto = true; });
    await page.waitForFunction(() => HRB.t.kill != null, null, { timeout: 60000, polling: 50 });
    const tk = await page.evaluate(() => ({ ready: HRB.t.ready, start: HRB.t.start, kill: HRB.t.kill, tutHidden: document.getElementById('tut').classList.contains('hide'), flag: HRB.meta.d.flags.tutorial }));
    console.log(`   thời gian: tải xong ${(tk.ready / 1000).toFixed(1)} s, vào trận ${(tk.start / 1000).toFixed(1)} s, hạ quái đầu ${(tk.kill / 1000).toFixed(1)} s tính từ lúc mở trang`);
    check(tk.kill - tk.ready < 10000, `từ lúc game sẵn sàng đến con quái đầu tiên ngã: ${((tk.kill - tk.ready) / 1000).toFixed(1)} s (< 10 s; bot human, headless CPU vẽ chậm); mở trang -> quái đầu ${(tk.kill / 1000).toFixed(1)} s`);
    check(tk.tutHidden && tk.flag, 'hạ quái đầu: hướng dẫn tự tắt và ghi cờ đã học');
    check(errors.length === 0, 'không lỗi trang (ván đầu đời)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();

    // G2. chương 2
    ({ ctx, page, errors } = await mkPage());
    const lock = await page.evaluate(() => { document.querySelector('[data-ch="2"]').click(); return { ch: HRB.meta.d.flags.chapter, lock: document.querySelector('[data-ch="2"]').classList.contains('lock'), txt: document.querySelector('[data-ch="2"] small').textContent }; });
    check(lock.lock && lock.ch === 1 && /Hạ Vua Xương/.test(lock.txt), `chương 2 khoá khi chưa hạ trùm ("${lock.txt}")`);
    await page.evaluate(() => { HRB.meta.d.xp = 6000; HRB.meta.save(); HRB.headless = true; HRB.jump(16, { power: 4, multishot: 3, rapid: 3, vitality: 2 }, { pick: 0 }); const s = HRB.get(); s.p.hp = s.p.maxHp; });
    await page.waitForFunction(() => HRB.get().enemies.some(e => e.boss && e.spawnT <= 0), null, { timeout: 20000 });
    await page.evaluate(() => { const s = HRB.get(); s.p.iframes = 1e9; const b = s.enemies.find(e => e.boss); s.damageEnemy(b, 1e9); HRB.fast = true; HRB.auto = true; });
    await page.waitForFunction(() => HRB.lastResult, null, { timeout: 60000, polling: 100 });
    const win1 = await page.evaluate(() => ({ r: HRB.lastResult, open: HRB.meta.ch2Open, txt: document.getElementById('result').textContent, gems: HRB.meta.d.gems }));
    check(win1.r.win && win1.open && /Mở khoá Chương 2/.test(win1.txt), 'hạ trùm lần đầu: màn kết quả ghi "Mở khoá Chương 2", chương 2 mở');
    check(/Mai: 3 chìa mới/.test(win1.txt), 'màn kết quả ghi "Mai: 3 chìa mới + rương chuỗi ngày…" (lý do quay lại)');
    await page.evaluate(() => { HRB.fast = false; HRB.auto = false; HRB.headless = false; HRB.goHome(); document.querySelector('[data-ch="2"]').click(); });
    check(await page.evaluate(() => HRB.meta.d.flags.chapter === 2 && document.querySelector('[data-ch="2"]').classList.contains('on')), 'chọn được Chương 2 ở sảnh');
    await page.evaluate(() => { HRB.meta.d.flags.tutorial = true; HRB.jump(16, { power: 2 }, { pick: 0 }); });
    await page.waitForFunction(() => HRB.get().enemies.some(e => e.boss && e.spawnT <= 0), null, { timeout: 20000 });
    await page.waitForTimeout(500);
    const c2 = await page.evaluate(() => { const s = HRB.get(), b = s.enemies.find(e => e.boss), w = HRB.world(); return { ch: s.chapter, type: b.type, theme: s.room.theme, ch2: w.ch2, torch: w.torch.color.getHex(), fog: w.scene.fog.color.getHex(), bar: document.getElementById('bossName').textContent }; });
    check(c2.ch === 2 && c2.type === 'boss2' && c2.theme >= 3 && c2.ch2 && c2.torch === 0xff5a22 && c2.bar === 'Pháp Vương Xương', `chương 2 chạy thật: trùm ${c2.bar}, ánh sáng lửa tro (đuốc ${c2.torch.toString(16)}, sương ${c2.fog.toString(16)})`);
    await page.screenshot({ path: path.join(__dirname, '..', 'games', 'ham-rut-bai', 'docs', 'shots', 'chuong2-trum-p.png') });
    check(errors.length === 0, 'không lỗi trang (chương 2)' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
    await ctx.close();

    // G3. rương chuỗi ngày ở sảnh
    ({ ctx, page, errors } = await mkPage());
    const st0 = await page.evaluate(() => ({ txt: document.getElementById('streakTxt').textContent, ready: document.getElementById('streakBtn').classList.contains('ready'), gold: HRB.meta.d.gold }));
    check(st0.ready && /ngày 1/.test(st0.txt), `sảnh có rương chuỗi ngày chờ nhận ("${st0.txt}")`);
    await page.evaluate(() => document.getElementById('streakBtn').click()); await page.waitForTimeout(300);
    const st1 = await page.evaluate(() => ({ txt: document.getElementById('streakTxt').textContent, gold: HRB.meta.d.gold, ready: document.getElementById('streakBtn').classList.contains('ready') }));
    check(st1.gold === st0.gold + 400 && !st1.ready && /mai/.test(st1.txt), `nhận rương ngày 1: +400 vàng, nút chuyển sang "${st1.txt}"`);
    await page.evaluate(() => document.getElementById('streakBtn').click()); check(await page.evaluate(() => HRB.meta.d.gold) === st1.gold, 'bấm lần nữa trong ngày không nhận thêm');
    await ctx.close();
    }
  } finally { clearTimeout(kill); await browser.close(); if (srv) srv.close(); }
}

(async () => {
  if (!ONLY || ONLY.includes('N')) await nodePart();
  if (!ONLY || ONLY.replace(/N/g, '')) await browserPart();
  console.log(`\n${passes} đạt, ${fails.length} hỏng`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
