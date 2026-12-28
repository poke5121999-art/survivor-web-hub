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
    // Chép hàng loạt: LIVE giả đang tắt khẩn và lệch một ô khác của nhóm features. Lệnh ghi bị chặn lại để đọc nội dung, không tới server.
    for (const [ten, live, dev] of [['LIVE đang TẮT khẩn, DEV không có ô này', false, undefined], ['DEV đang tắt, LIVE không có ô này', undefined, false], ['LIVE tắt, DEV bật', false, true]]) {
      const p2 = await ctx.newPage();
      p2.setDefaultTimeout(45000);
      let sent = null;
      const put = (doc, v) => { if (!doc.features) doc.features = {}; if (v === undefined) delete doc.features.newUpgrades; else doc.features.newUpgrades = v; };
      await p2.route(API + '/**', async (route) => {
        const body = route.request().postData() || '';
        if (/editor_request|"dryRun":false/.test(body)) return route.fulfill({ status: 400, contentType: 'application/json', body: '{"ok":false,"error":{"code":"TEST","message":"không ghi"}}' });
        if (!/"action":"list"/.test(body)) return route.continue();
        const res = await route.fetch(); const j = await res.json();
        put(j.tables.stage_rules.docs.find((d) => d._id === 'default'), dev);
        return route.fulfill({ response: res, json: j });
      });
      await p2.route('**/rpc/**', async (route) => {
        const body = route.request().postData() || '';
        if (/"@t":"LIVE_CONFIG_SET"/.test(body)) {
          const m = JSON.parse(body); sent = JSON.parse((m.docsJson !== undefined ? m : m.data || m.payload || m.input).docsJson);
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ '@t': 'LIVE_CONFIG_SET_RESPONSE', ok: false, error: { code: 'TEST', message: 'bài kiểm không ghi' } }) });
        }
        if (!/"@t":"LIVE_CONFIG_GET"/.test(body) || !/"table":"\*"/.test(body)) return route.continue();
        const res = await route.fetch(); const j = await res.json(); const t = JSON.parse(j.tableJson);
        const doc = t.tables.stage_rules.docs.find((d) => d._id === 'default');
        put(doc, live); doc.features.bagHintDelay = 77;
        j.tableJson = JSON.stringify(t);
        return route.fulfill({ response: res, json: j });
      });
      await p2.goto(base + 'dev');
      await p2.waitForFunction(() => document.querySelector('#dz-nav .dz-chip--live'));
      await p2.click('#btn-deploy-top-live');
      const row = '[data-deploy="stage_rules|features"]';
      await p2.waitForSelector(row);
      const txt = await p2.$eval('.dz-deploy__item[data-row="stage_rules|features"]', (e) => e.innerText);
      if (await p2.$('[data-ack="stage_rules|features"]')) await p2.check('[data-ack="stage_rules|features"]');
      await p2.check(row);
      await p2.check('#dz-deploy-confirm');
      await p2.click('#btn-deploy-go');
      await p2.waitForFunction(() => !document.getElementById('btn-deploy-close').disabled);
      const f = sent && sent[0].features;
      check('chép nhóm features, ' + ten + ': công tắc giữ của đích, ô khác vẫn theo DEV', !!f && f.newUpgrades === live && f.bagHintDelay !== 77 && !/Nâng cấp mới/.test(txt), f ? 'gửi newUpgrades=' + f.newUpgrades + ', bagHintDelay=' + f.bagHintDelay : 'không thấy lệnh ghi');
      await p2.close();
    }
    check('không lỗi trang', errs.length === 0, errs.join(' | '));
  } catch (e) { check('chạy hết bài', false, e.message); }
  finally { await b.close(); srv.close(); dev.kill(); }
  console.log(fail ? 'FAIL ' + fail : 'PASS');
  process.exit(fail ? 1 : 0);
})();
