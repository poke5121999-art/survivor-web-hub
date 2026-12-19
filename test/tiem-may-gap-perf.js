// node test/tiem-may-gap-perf.js [WxH] — ms/khung (trung bình, p99), draw call, tam giác ở các trạng thái: khởi đầu, kho gắp, giữa khu 1, khu 2, khu 3 đầy.
// SwiftShader vẽ bằng CPU nên ms chỉ để so tương đối; draw call là số tuyệt đối (trần 80).
const { open } = require('./tiem-may-gap-lib.js');
const [vw, vh] = (process.argv[2] || '2756x1268').split('x').map(Number);
const SAMPLE = +process.env.SAMPLE_MS || 6000;
(async () => {
  const kill = setTimeout(() => { console.log('FAIL hết giờ'); process.exit(2); }, 900000);
  const t = await open({ vw, vh, query: '' });
  const { page } = t; const rows = [];
  await page.evaluate(() => { TMG.sim.dayOverride = 9; });   // tắt khoá theo ngày để bot tới khu 3 và đo ca nặng nhất
  const bot = secs => page.evaluate(async secs => {
    const { makeBot } = await import(new URL('tools/bot.mjs', location.href).href);
    const sim = TMG.sim, b = TMG.bot || (TMG.bot = makeBot(sim, 'optimal'));
    for (let i = 0; i < secs * 60; i++) { b.act(1 / 60); sim.step(1 / 60); } sim.events.length = 0;
  }, secs);
  const measure = async label => {
    await page.waitForTimeout(1200); await page.evaluate(() => TMG.resetFrames()); await page.waitForTimeout(SAMPLE);
    const s = await page.evaluate(() => ({ ...TMG.frameStats(), cust: TMG.sim.customers.length, calls: TMG.world.lastCalls, tris: TMG.world.lastTris, mem: performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0, fps: 0 }));
    rows.push({ label, ...s });
    console.log(`${label.padEnd(10)} render ${s.avg.toFixed(1).padStart(6)} ms  p99 ${s.p99.toFixed(1).padStart(6)} ms  calls ${String(s.calls).padStart(3)}  tris ${s.tris}  geo ${s.geos} tex ${s.tex}  khách ${s.cust}`);
  };
  await measure('khởi đầu');
  await page.evaluate(() => { TMG.S.p.x = 2.2; TMG.S.p.z = 4.65; }); await measure('kho gắp');
  await page.evaluate(() => TMG.sim.leaveClaw());
  await bot(600); await page.evaluate(() => { TMG.sim.clawHold = true; TMG.sim.claw.phase = 'off'; }); await measure('10 phút');
  await bot(900); await measure('25 phút');
  await bot(1500); await measure('50 phút');
  // tải thêm: nhiều khách
  const info = await page.evaluate(() => ({ area: TMG.S.area, machines: TMG.S.machines.length, workers: TMG.S.workers.length }));
  const pr = await page.evaluate(() => TMG.world.renderer.getPixelRatio());
  const heap = await page.evaluate(() => ({ geos: TMG.world.renderer.info.memory.geometries, tex: TMG.world.renderer.info.memory.textures, dom: document.querySelectorAll('*').length }));
  console.log(`viewport ${vw}x${vh}, pixelRatio ${pr.toFixed(2)}, khu ${info.area}, ${info.machines} máy, ${info.workers} nhân viên, draw call lớn nhất ${Math.max(...rows.map(r => r.calls))} (trần 80), DOM ${heap.dom} phần tử, geometry ${heap.geos}, texture ${heap.tex}`);
  console.log('lỗi trang:', t.errors.length ? t.errors : 'không');
  await t.close(); clearTimeout(kill);
})().catch(e => { console.error(e); process.exit(1); });
