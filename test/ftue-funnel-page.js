/*
 * Bộ kiểm trang ftue-funnel.html bằng Chromium của Playwright (không dùng Chrome của chủ), qua HTTP thật.
 *   node test/ftue-funnel-page.js              hàm gs-funnel GIẢ trong tiến trình (route), số theo bản mẫu đã duyệt
 *   API=http://127.0.0.1:8788/ SHOT=file.png node test/ftue-funnel-page.js --real   chỉ chụp trang với hàm thật (dev-server.mjs), token "designer"
 */
const PW = process.env.PW || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const coreP = import(require('url').pathToFileURL(path.join(__dirname, '../supabase/functions/gs-funnel/funnel-core.js')).href);
const SHOTS = process.env.SHOTS || path.join(require('os').tmpdir(), 'ftue-funnel-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const real = process.argv.includes('--real');

const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});

// Bản mẫu đã duyệt: 1240 người, từng bước như funnel-mock.html.
const B = (shown, extra) => Object.assign({ shown, done: shown, skipped: 0, stuck: 0, quit: 0, close: 0, background: 0, p50: null, p90: null }, extra || {});
const MOCK = {
  beats: {
    intro_comic: B(1240), r1_grab: B(1166), r1_pad: B(1141), r1_cart_load: B(1042, { stuck: 146, p50: 33, p90: 70 }), r1_cart_drive: B(1017),
    r1_extract1: B(1004), r1_board1: B(992), r1_shop: B(992), r1_house2: B(893, { stuck: 196, p50: 18, p90: 41, quit: 12, close: 70, background: 17 }),
    r1_revive: B(70), ftue_pull: B(856), r2_arrive: B(818), r2_vanish: B(756), r2_play: B(720), r3_arrive: B(694), r3_gun: B(630), r3_play: B(596),
  },
  order: [], runs: { 1: { won: 880 }, 2: { won: 720 }, 3: { won: 595 } }, endCount: { finished: 595, quit: 400, skipped: 120 },
  d1: { finished: { n: 595, kept: 244 }, quit: { n: 400, kept: 88 }, skipped: { n: 120, kept: 42 }, never: { n: 125, kept: 11 } }, cohort: { n: 1240, kept: 396 },
  kpi: { base: 1240, won1: 880, won3: 595, d1: { n: 1240, kept: 396 }, warn: [] },
};
const TABLE = [['intro_comic', 0, 'Comic'], ['r1_grab', 1, 'Nhặt đồ'], ['r1_pad', 1, 'Đặt đồ lên bệ'], ['r1_cart_load', 1, 'Chất đồ lên xe đẩy'], ['r1_cart_drive', 1, 'Lái xe đẩy'], ['r1_extract1', 1, 'Hút đồ lần 1'],
  ['r1_board1', 1, 'Lên xe tải'], ['r1_shop', 1, 'Mua đồ ở trạm'], ['r1_house2', 1, 'Nhà 2 · xe tới'], ['r1_revive', 1, 'Được đồng đội đỡ dậy', 1], ['r1_win', 1, 'Thắng ca 1'], ['ftue_pull', 1, 'Quay Shade miễn phí', 0, 1],
  ['r2_arrive', 2, 'Ca 2 · nhà đầu'], ['r2_vanish', 2, 'Dạy Shade tàng hình'], ['r2_play', 2, 'Ca 2 · tự chơi'], ['r2_win', 2, 'Thắng ca 2'], ['r3_arrive', 3, 'Ca 3 · nhà đầu'], ['r3_gun', 3, 'Dạy dùng súng'], ['r3_play', 3, 'Ca 3 · tự chơi'], ['r3_win', 3, 'Thắng ca 3 · xong']]
  .map(([id, run, vi, optional, after]) => Object.assign({ id, run, vi }, optional ? { optional: true } : {}, after ? { after: true } : {}));
MOCK.beats.r1_win = B(880); MOCK.beats.r2_win = B(720); MOCK.beats.r3_win = B(595);
const NOW = Date.parse('2026-12-16T08:05:00Z');
const reply = (o) => Object.assign({ ok: true, env: 'dev', range: 7, platform: 'all', build: '', options: [{ name: '0.3.347+abc', players: 300 }], state: 'fresh', data: MOCK, computedAt: NOW, ageSec: 120 }, o);

(async () => {
  MOCK.rows = (await coreP).buildRows(MOCK.beats, TABLE, 1240);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1240, height: 944 } });
  await ctx.addInitScript((tok) => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 'designer@example.com', accessToken: tok, refreshToken: 'r', expiresAt: Date.now() + 36e5 }));
  }, real ? 'designer' : 'x');
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_|404/.test(m.text())) errors.push(m.text()); });

  if (real) {
    await page.goto(base + '/ftue-funnel.html?api=' + encodeURIComponent(process.env.API));
    await page.waitForFunction(() => { const t = document.getElementById('ff-stamp').textContent; return t && !/Đang tải/.test(t); }, null, { timeout: 170000 });
    await page.screenshot({ path: process.env.SHOT || path.join(SHOTS, 'real.png'), fullPage: true });
    console.log(await page.evaluate(() => document.getElementById('ff-stamp').textContent + ' | ' + document.getElementById('ff-banner').textContent));
    console.log(await page.evaluate(() => document.getElementById('ff-body').innerText.slice(0, 1800)));
    await browser.close(); server.close(); process.exit(errors.length ? 1 : 0);
  }

  const bodies = [];
  let mode = 'fresh';
  await page.route('**/stub', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}');
    const hdr = { 'access-control-allow-origin': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: Object.assign({ 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }, hdr) });
    if (b.action === 'info') return route.fulfill({ contentType: 'application/json', headers: hdr, body: JSON.stringify({ ok: true, envs: ['dev', 'live'] }) });
    bodies.push(b);
    let r = reply({ env: b['env'], range: b.range, platform: b.platform, build: b.build });
    if (mode === 'stale') r = reply({ env: b['env'], range: b.range, state: 'stale', why: 'quota', message: 'Hạn mức truy vấn không đủ.', ageSec: 4000, computedAt: NOW - 4000000 });
    if (mode === 'empty') r = reply({ env: b['env'], state: 'computed', data: { beats: {}, rows: [], order: [], runs: { 1: {}, 2: {}, 3: {} }, endCount: { finished: 6, quit: 3, skipped: 3 }, d1: { finished: { n: 0, kept: 0 }, quit: { n: 0, kept: 0 }, skipped: { n: 0, kept: 0 }, never: { n: 892, kept: 2 } }, cohort: { n: 892, kept: 2 } } });
    if (mode === 'none') r = reply({ state: 'empty', data: null, computedAt: null, ageSec: null, why: 'quota', message: 'Chưa có bản tính nào.' });
    return route.fulfill({ contentType: 'application/json', headers: hdr, body: JSON.stringify(r) });
  });
  const api = encodeURIComponent(base + '/stub');
  const text = (sel) => page.locator(sel).first().innerText();
  let n = 0; const ok = (name) => { n++; console.log('ok  ' + name); };

  await page.goto(base + '/ftue-funnel.html?api=' + api);
  await page.waitForSelector('.kpis');
  await page.screenshot({ path: path.join(SHOTS, 'mock-data.png'), fullPage: true });
  assert.strictEqual(await text('#ff-env'), 'DEV'); ok('mặc định DEV');
  assert.ok(/cập nhật lúc \d\d:\d\d/.test(await text('#ff-stamp'))); ok('hiện "cập nhật lúc HH:MM"');
  assert.strictEqual((await text('.kpi')).split('\n')[0], '1.240'); ok('KPI người mới');
  assert.ok(await page.locator('.row .stuck').count() >= 2); ok('huy hiệu kẹt');
  const reds = await page.locator('.drop.bad').count(); assert.ok(reds >= 3); ok('rơi đỏ ' + reds);
  assert.strictEqual(await page.locator('.ctop li').count(), 3); ok('3 chỗ rơi nhiều nhất');
  await page.locator('.row', { hasText: 'Lái xe đẩy' }).click();
  assert.ok(/Lái xe đẩy/.test(await text('.detail h2'))); ok('bấm bước xem chi tiết');
  assert.ok((await page.locator('.row.sel').count()) === 1); ok('hàng chọn nổi bật');
  assert.deepStrictEqual((await page.locator('.kpi').allInnerTexts()).map((t) => t.split('\n')[0]), ['1.240', '71%', '48%', '32%']); ok('4 KPI cùng cohort');
  await page.locator('.chip', { hasText: 'hiện dữ liệu test' }).click(); await page.waitForTimeout(200);
  assert.strictEqual(bodies[bodies.length - 1].test, true); ok('nút hiện dữ liệu test gửi test:true');
  await page.locator('.chip', { hasText: 'hiện dữ liệu test' }).click(); await page.waitForTimeout(200);
  assert.strictEqual(bodies[bodies.length - 1].test, false);
  await page.locator('.chip', { hasText: '30 ngày' }).click(); await page.waitForTimeout(200);
  await page.locator('.chip', { hasText: 'Steam' }).click(); await page.waitForTimeout(200);
  await page.selectOption('#ff-build', '0.3.347+abc'); await page.waitForTimeout(200);
  const last = bodies[bodies.length - 1];
  assert.deepStrictEqual(last, { env: 'dev', range: 30, platform: 'steam', build: '0.3.347+abc', test: false }); ok('bộ lọc gửi đúng: ' + JSON.stringify(last));
  await page.locator('.chip', { hasText: 'LIVE' }).click(); await page.waitForTimeout(200);
  assert.strictEqual(await text('#ff-env'), 'LIVE'); assert.ok(/LIVE: người chơi thật/.test(await text('#ff-banner'))); assert.strictEqual(bodies[bodies.length - 1]['env'], 'live');
  ok('chuyển LIVE (chỉ đọc), thẻ LIVE + dải cảnh báo');
  await page.screenshot({ path: path.join(SHOTS, 'live.png') });
  mode = 'stale'; await page.locator('.chip', { hasText: '7 ngày' }).click(); await page.waitForTimeout(250);
  assert.ok(/bản cũ/.test(await text('#ff-stamp')) && /Hạn mức/.test(await text('#ff-banner'))); ok('hết hạn mức: bản cũ + giờ + lý do');
  mode = 'empty'; await page.locator('.chip', { hasText: '30 ngày' }).click(); await page.waitForTimeout(250);
  assert.ok(/Chưa có số cho phễu/.test(await text('#ff-body'))); assert.ok(/đi hết 6/.test(await text('#ff-body'))); ok('trạng thái rỗng, vẫn hiện số server');
  await page.screenshot({ path: path.join(SHOTS, 'empty.png'), fullPage: true });
  mode = 'none'; await page.locator('.chip', { hasText: '7 ngày' }).click(); await page.waitForTimeout(250);
  assert.ok(/Chưa có số/.test(await text('#ff-body'))); ok('chưa có bản tính nào');
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); assert.ok(!over); ok('không tràn ngang');
  assert.deepStrictEqual(errors, []); ok('không lỗi console');
  console.log(n + ' kiểm đạt, ảnh ở ' + SHOTS);
  await browser.close(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });
