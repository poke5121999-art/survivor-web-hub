// node test/ham-rut-bai-perf.js — Hầm Rút Bài: số draw call, tam giác và ms/khung theo từng cảnh (Chrome thật, 390x844).
// Lưu ý: máy chạy test thường dùng SwiftShader (vẽ bằng CPU), nên ms/khung ở đây là CẬN TRÊN. Draw call và tam giác thì chính xác ở mọi GPU.
// Cột "vẽ" = thời gian world.frame (đồng bộ + gửi lệnh); "gl" = vẽ + chờ GPU xong (gl.finish). Ngân sách: ≤ 80 draw call.
const path = require('path');
const { start } = require('./may-gap-ti-hon-serve.js');
const { chromium } = require(process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core'));
const BUDGET = 80;
(async () => {
  const srv = process.env.HRB_URL ? null : await start(8198);
  const URL = process.env.HRB_URL || 'http://localhost:8198/games/ham-rut-bai/index.html';
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const kill = setTimeout(() => { console.log('hết giờ'); process.exit(2); }, 420000);
  const rows = []; let bad = 0;
  try {
    const W = +(process.env.W || 390), H = +(process.env.H || 844);
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })));
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL); await page.waitForFunction(() => window.HRB && window.HRB.ready, null, { timeout: 120000 });
    await page.evaluate(() => {
      HRB.meta.d.flags.tutorial = true; HRB.meta.d.xp = 1500;
      const w = HRB.world(), gl = w.renderer.getContext(); const o = w.frame.bind(w);
      window.__f = { cpu: [], gl: [], calls: 0, tris: 0 };
      w.frame = (s, dt) => { const t0 = performance.now(); o(s, dt); const t1 = performance.now(); gl.finish(); const t2 = performance.now(); __f.cpu.push(t1 - t0); __f.gl.push(t2 - t0); __f.calls = Math.max(__f.calls, w.stats.calls); __f.tris = Math.max(__f.tris, w.stats.tris); };
    });
    const scenes = [
      ['sảnh (3D anh hùng)', () => HRB.goHome()],
      ['phòng 3, bầy lính', () => { HRB.jump(3, { multishot: 1 }, { pick: 0 }); }],
      ['phòng 8, hỗn chiến, đủ kỹ năng', () => { HRB.jump(8, { multishot: 2, orbit: 3, pierce: 2, explosive: 2, burn: 2, ricochet: 2 }, { pick: 2 }); HRB.auto = true; }],
      ['phòng 10 tinh anh + đàn em', () => { HRB.jump(10, { multishot: 2, orbit: 2, rapid: 3 }, { pick: 0 }); HRB.auto = true; }],
      ['phòng 14, 3 đợt, tối đa quái', () => { HRB.jump(14, { multishot: 3, orbit: 4, rapid: 4, power: 4, pierce: 3, explosive: 3, chain: 3 }, { pick: 1 }); HRB.auto = true; }],
      ['tối đa: 12 quái đủ loại + tinh anh', () => { HRB.jump(12, { multishot: 3, orbit: 4 }, { pick: 0 }); const g = HRB.get(); g.p.iframes = 1e9; g.enemies.length = 0; const T = ['minion', 'warrior', 'rogue', 'mage']; for (let i = 0; i < 12; i++) { const e = g.addEnemy(T[i % 4], i === 3, g.rng); e.spawnT = 0.01; } g.room.waveIdx = g.room.waves.length; HRB.input().bot = () => ({ mx: Math.sin(performance.now() / 700), mz: 0, fire: true, ax: 0, az: -1 }); }],
      ['trùm Vua Xương', () => { HRB.jump(16, { multishot: 2, orbit: 2, power: 2 }, { pick: 0 }); HRB.auto = true; }],
    ];
    for (const [name, setup] of scenes) {
      await page.evaluate(s => { HRB.auto = false; HRB.input().bot = null; __f.cpu.length = 0; __f.gl.length = 0; __f.calls = 0; __f.tris = 0; (0, eval)('(' + s + ')')(); }, setup.toString());
      await page.waitForTimeout(name.startsWith('sảnh') ? 2500 : 9000);
      const r = await page.evaluate(() => {
        const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))] || 0; };
        const s = HRB.get(); const live = s ? s.enemies.length : 0;
        return { n: __f.cpu.length, cpu50: q(__f.cpu, .5), cpu99: q(__f.cpu, .99), gl50: q(__f.gl, .5), gl99: q(__f.gl, .99), calls: __f.calls, tris: __f.tris, enemies: live, bullets: s ? s.bullets.length : 0 };
      });
      rows.push({ name, ...r });
      if (r.calls > BUDGET) bad++;
    }
    // Chi phí mô phỏng: 600 bước/khung của sim với 14 quái, bot chơi (không vẽ).
    const sim = await page.evaluate(async () => {
      const m = await import('./js/sim.js'), b = await import('./js/bot.js');
      const s = new m.Sim({ seed: 8, base: HRB.meta.stats() }); s.chooseSkill(s.offers[0]); s.pickCard(0);
      let n = 0, t = 0; const t0 = performance.now();
      while (n < 6000 && s.phase !== 'dead') { if (b.botChoose(s)) continue; s.step(1 / 60, b.botInput(s)); s.drain(); n++; }
      return { steps: n, usPerStep: (performance.now() - t0) / Math.max(1, n) * 1000 };
    });
    console.log(`\nPerf Hầm Rút Bài ${W}x${H} (SwiftShader = cận trên). Ngân sách draw call ≤ ${BUDGET}\n`);
    console.log('cảnh'.padEnd(36), 'call'.padStart(5), 'tam giác'.padStart(9), 'vẽ p50/p99 ms'.padStart(16), 'gl p50/p99 ms'.padStart(16), 'quái'.padStart(5), 'khung'.padStart(6));
    for (const r of rows) console.log(r.name.padEnd(36), String(r.calls).padStart(5), String(r.tris).padStart(9), `${r.cpu50.toFixed(1)} / ${r.cpu99.toFixed(1)}`.padStart(16), `${r.gl50.toFixed(1)} / ${r.gl99.toFixed(1)}`.padStart(16), String(r.enemies).padStart(5), String(r.n).padStart(6));
    console.log(`\nsim: ${sim.usPerStep.toFixed(0)} µs mỗi bước 1/60 s (${sim.steps} bước, bot đang chơi) = ${(sim.usPerStep / 166.7).toFixed(2)}% ngân sách một khung 60 fps`);
    console.log(`draw call tối đa ${Math.max(...rows.map(r => r.calls))} / ${BUDGET}: ${bad ? 'VƯỢT' : 'đạt'}`);
    if (errors.length) console.log('lỗi trang:', errors.slice(0, 3).join(' | '));
    process.exitCode = bad || errors.length ? 1 : 0;
  } finally { clearTimeout(kill); await browser.close(); if (srv) srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
