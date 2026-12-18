// node test/may-gap-ti-hon-perf.js [WxH] — đo ms/khung (trung bình, p99) và draw call của sảnh + từng trò.
// Mặc định 2756x1268 (cỡ màn điện thoại chủ dự án, nằm ngang). Headless SwiftShader vẽ bằng CPU nên số ms
// chỉ để so tương đối giữa các trò/bản; draw call và tam giác là số tuyệt đối.
const path = require('path');
const { start } = require('./may-gap-ti-hon-serve.js');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);
const [vw, vh] = (process.argv[2] || '2756x1268').split('x').map(Number);
const SAMPLE_MS = +process.env.SAMPLE_MS || 6000;

(async () => {
  const srv = await start(8196);
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const kill = setTimeout(() => { console.log('FAIL hết giờ'); process.exit(2); }, 600000);
  try {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })));
    const page = await ctx.newPage();
    await page.goto('http://localhost:8196/games/may-gap-ti-hon/index.html');
    await page.waitForFunction(() => window.MGTH && window.MGTH.ready, null, { timeout: 120000 });
    const rows = [];
    const measure = async label => {
      await page.waitForTimeout(800);
      await page.evaluate(() => MGTH.resetFrames());
      await page.waitForTimeout(SAMPLE_MS);
      const s = await page.evaluate(() => MGTH.frameStats());
      rows.push({ label, ...s });
      console.log(`${label.padEnd(8)} avg ${s.avg.toFixed(1).padStart(6)} ms  p99 ${s.p99.toFixed(1).padStart(6)} ms  calls ${String(s.calls).padStart(3)}  tris ${s.tris}  geo ${s.geos} tex ${s.tex}`);
    };
    await measure('sảnh');
    for (const id of await page.evaluate(() => [...MGTH.micros, ...MGTH.bosses])) {
      page.evaluate(id => MGTH.runMicro(id, { want: 'none', freeze: true }), id).catch(() => {});
      await page.waitForFunction(id => MGTH.cur && MGTH.cur.micro.id === id && MGTH.phase === 'play', id, { timeout: 60000 });
      await measure(id);
    }
    const pr = await page.evaluate(() => MGTH.renderer.getPixelRatio());
    console.log(`viewport ${vw}x${vh}, pixelRatio ${pr.toFixed(2)}, draw call lớn nhất ${Math.max(...rows.map(r => r.calls))} (trần 80)`);
  } finally { clearTimeout(kill); await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
