/*
 * Hai bảng nâng cấp khi chọn LIVE ("LIVE" trỏ vào GameSpark DEV như design-live-env.js), KHÔNG GHI gì: người mở trang không có quyền designer và yêu cầu
 * đăng ký designer bị chặn ở trình duyệt.
 *   - LIVE hiện upgrade_v2, weapon_upgrade; bảng chưa có trên server thì trang hiện số gốc, nói rõ app mới đang dùng số đó
 *   - hộp lưu có ô tích ghi tên LIVE; không có nút chép hai bảng từ DEV
 *   - Luật ải có công tắc tắt khẩn features.newUpgrades
 *   node test/design-live-upgrade.js
 */
const PW = process.env.PW || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(require('os').tmpdir(), 'design-live-upgrade');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let fail = 0;
function check(name, ok, detail) { if (!ok) fail++; console.log((ok ? '✔ ' : '✘ ') + name + (detail ? ' — ' + String(detail).slice(0, 220) : '')); }

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const port = 20000 + Math.floor(Math.random() * 2000);
  const dev = spawn(process.execPath, [path.join(ROOT, 'supabase/functions/gs-design/dev-server.mjs')], { env: Object.assign({}, process.env, { PORT: String(port), EVENT_LIVE_TARGET: 'dev' }), stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => dev.stdout.once('data', ok));
  const API = 'http://127.0.0.1:' + port;
  const srv = http.createServer((rq, rs) => {
    const u = decodeURIComponent(rq.url.split('?')[0]);
    fs.readFile(path.join(ROOT, u), (e, b) => { rs.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream' }); rs.end(e ? '' : b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/design.html?api=' + encodeURIComponent(API) + '&env=';
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 'live@test', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 })));
    await ctx.route(API + '/**', (r) => (/editor_request|"dryRun":false/.test(r.request().postData() || '')
      ? r.fulfill({ status: 400, contentType: 'application/json', body: '{"ok":false,"error":{"code":"TEST","message":"bài kiểm không ghi"}}' }) : r.continue()));
    const p = await ctx.newPage();
    p.setDefaultTimeout(45000);
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base + 'live');
    await p.waitForSelector('#dz-nav [data-table="upgrade_v2"]');
    const pane = async (n) => { await p.click('#dz-nav [data-table="' + n + '"]'); await p.waitForSelector('.dz-pane [data-k]'); return p.$eval('.dz-pane', (e) => e.innerText); };
    const t = await pane('upgrade_v2');
    const g = await p.$eval('[data-k="default|steps.19.star3.gold"] input', (e) => e.value);
    check('LIVE chưa có upgrade_v2: hiện số gốc, nói app mới đang dùng số đó', g === '18000' && /Chưa có bảng riêng trên LIVE: app mới đang dùng đúng các số gốc này/.test(t), g + ' ' + (t.match(/Chưa có bảng[^\n]*/) || [''])[0]);
    check('không có nút đưa bảng này từ DEV lên', !(await p.$('#btn-deploy')));
    await p.screenshot({ path: path.join(SHOTS, '04-live-bang-20-cap.png') });
    await p.click('#btn-review');
    const lbl = await p.textContent('label[for="dz-takes-over"]');
    check('hộp lưu ghi tên LIVE và nút còn khoá', /app mới trên LIVE dùng giá và chỉ số 20 cấp theo bảng này/.test(lbl) && await p.$eval('#btn-save', (e) => e.disabled), lbl);
    await p.screenshot({ path: path.join(SHOTS, '05-live-xac-nhan.png') });
    await p.click('#btn-back');
    check('LIVE hiện bảng vũ khí', /Nâng cấp vũ khí/.test(await pane('weapon_upgrade')));
    check('Luật ải có công tắc tắt khẩn', /Nâng cấp mới \(hero 20 cấp và vũ khí\)/.test(await pane('stage_rules')) && !!(await p.$('[data-k="default|features.newUpgrades"]')));
    const sw = await p.$('[data-k="default|features.newUpgrades"]');
    if (sw) { await sw.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, '06-live-cong-tac.png') }); }
    await p.goto(base + 'dev');
    await p.waitForSelector('#dz-nav [data-table="upgrade_v2"]');
    await p.waitForFunction(() => document.querySelector('#dz-nav .dz-chip--live'));
    await pane('upgrade_v2');
    check('DEV: hai bảng không có nút "Đưa lên"', !(await p.$('#btn-deploy')));
    check('không lỗi trang', errs.length === 0, errs.join(' | '));
  } catch (e) { check('chạy hết bài', false, e.message); }
  finally { await b.close(); srv.close(); dev.kill(); }
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
})();
