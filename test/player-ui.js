/*
 * Bộ kiểm cho trang tra cứu người chơi (player.html): proxy GIẢ trong tiến trình, Chromium riêng của Playwright.
 * Kiểm: tra theo #ID, hiện hồ sơ/ví/bạn bè/log/sự cố, liên kết bạn bè mở hồ sơ người đó, lỗi hiện kèm mã,
 * LIVE gửi stage=live, không có nút ghi nào, không tự gọi lại (không polling).
 */
const PW = process.env.PW || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(require('os').tmpdir(), 'player-ui-shots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

const calls = [];
const PA = 'player_aaaa1111', PB = 'player_bbbb2222';
function view(pid) {
  const a = pid === PA;
  return {
    ok: true, stage: 'dev', project: 'p', playerId: pid, tag: a ? '4159048' : '9302878', via: 'tag',
    player: { _id: pid, displayName: a ? 'Khách #9558' : 'Bạn B', banned: false, createdAt: 1797088140914, lastSeenAt: 1797088142743,
      segments: { ftue: { v: 'play' } }, links: [{ kind: 'device', linkedAt: 1797088140914 }], data: { frCard: { n: 'Khách #9558', a: 'av3' } } },
    save: { _id: pid, levels: { bao: 3, khoi: 1 }, squad: { lead: 'khoi', mates: ['bao', '', '', ''] }, counters: { runs: 7, kills: 120 }, ftue: { step: 'play' } },
    wallets: [{ code: 'GOLD', balance: 5000, reserved: 0, updatedAt: 1797218038791 }, { code: 'GEM', balance: 260, reserved: 0, updatedAt: 1797218038791 }],
    items: [{ item: 'CREW_BAO', qty: 1, updatedAt: 1797218038791 }],
    purchases: [], mail: null,
    friends: a ? { list: [{ playerId: PB, since: 1797218038791, name: 'Bạn B', tag: '9302878', lastSeenAt: 1797218038791 }], outgoing: 1, incoming: 0, blocked: 2, blockedBy: 0, more: false } : { list: [], outgoing: 0, incoming: 0, blocked: 0, blockedBy: 0, more: false },
    logs: { source: 'loki', note: '', read: 3, hasMoreOlder: false, days: 7, lines: [{ at: new Date().toISOString(), level: 'warn', src: 'client', msg: 'slow frame <b>x</b>', attrs: '', traceId: '' }] },
    incidents: { range: '7d', groupsMatched: 1, groupsRead: 1, items: [{ incidentId: 'inc_1', kind: 'hang', title: 'Main thread đứng', scene: 'Port', appVersion: '0.3.276', platform: 'Android', deviceModel: 'SM-S901', osVersion: 'Android 14', at: Date.now() - 3600e3 }] },
    errors: { mail: { code: 'MAIL_X', message: 'hộp thư lỗi giả' } },
  };
}
function handle(b) {
  calls.push(b);
  if (b.action === 'event_targets') { const t = { base: gw.baseUrl, project: 'p', apiKey: 'k', apiSecret: 's' }; return [200, { ok: true, targets: { dev: t, live: t } }]; }
  if (b.action === 'editor_request') { gw.registered = b; return [200, { ok: true, playerId: b.playerId, label: 'hub-test', stage: b.stage }]; }
  if (b.action === 'player_extra') return [200, { ok: true, stage: b.stage, playerId: b.playerId, done: true, rows: 42, logins: [{ time: '2026-12-12 15:09:00', kind: 'device', plat: 'Android', app: '0.3.276', sdk: '0.1.40', country: 'VN', city: 'HCMC' }], profile: { country: 'VN', city: 'HCMC', minutes: 5, days: 1, devices: 1, paidUsd: 0, purchases: 0, network: 'organic' }, ledger: [] }];
  if (b.action !== 'player') return [400, { ok: false, error: { code: 'INVALID', message: 'action không hợp lệ' } }];
  if (b.q === '0000000') return [404, { ok: false, error: { code: 'NOT_FOUND', message: 'không có người chơi nào mang #ID 0000000' } }];
  if (b.q === 'boom') return [502, { ok: false, error: { code: 'GAMESPARK', message: 'GameSpark lỗi X' } }];
  const pid = b.q === '4159048' || b.q === PA ? PA : b.q === PB ? PB : PA;
  const v = view(pid);
  v.stage = b.stage;
  return [200, v];
}

// ---- GameSpark giả (mục Tặng quà): /rpc/p nhận AUTH_DEVICE, GIFT_LOG, GIFT_SEND như cloudcode thật ----
const gw = { calls: [], sent: {}, rows: [], designer: true, down: false, notReady: false, baseUrl: '' };
function gwHandle(b) {
  gw.calls.push(b);
  const t = b['@t'];
  if (t === 'AUTH_DEVICE') return { ok: true, accessToken: 'tok', expiresAt: Math.floor(Date.now() / 1000) + 3600, playerId: 'player_designer', deviceSecret: 'sec' };
  if (gw.notReady) return { ok: false, error: { code: 'UNKNOWN_TYPE', message: 'không có event' } };
  if (!gw.designer) return { ok: false, error: { code: 'LIVE_EDIT_DENIED', message: 'Tài khoản player_designer chưa có trong danh sách designer (live_config/_editors, md_live_editors).' } };
  if (t === 'GIFT_LOG') return { ok: true, rowsJson: JSON.stringify(gw.rows.filter(r => r.pid === b.playerId)), capsJson: JSON.stringify({ gold: 100000, gem: 1000, ticketX: 20, days: 30 }), meJson: JSON.stringify({ playerId: 'player_designer', label: 'Thương' }) };
  if (t === 'GIFT_SEND') {
    const g = { title: String(b.title).trim(), text: String(b.text || '').trim(), gold: b.gold || 0, gem: b.gem || 0, ticketX: b.ticketX || 0, days: b.days };
    if (g.gold > 100000) return { ok: false, error: { code: 'GIFT_INVALID', message: 'gold ' + g.gold + ' vượt trần 100000 mỗi lần tặng.' } };
    if (!g.gold && !g.gem && !g.ticketX) return { ok: false, error: { code: 'GIFT_INVALID', message: 'Chưa có phần thưởng nào (vàng, gem, vé X đều 0).' } };
    const out = { ok: true, applied: false, duplicate: false, giftJson: JSON.stringify(g), capsJson: '{}', mailId: '', logJson: '' };
    if (gw.sent[b.reqId]) { out.duplicate = true; out.mailId = gw.sent[b.reqId].mailId; return out; }
    if (b.dryRun !== false) return out;
    if (gw.down) return { ok: false, error: { code: 'NETWORK', message: 'x' } };
    const row = Object.assign({ _id: b.reqId, at: Date.now(), atVn: '10:00:00 15/12/2026', by: 'player_designer', label: 'Thương', pid: b.playerId, mailId: 'mail_' + b.reqId.slice(-6), expiresAt: Date.now() + g.days * 86400000 }, g);
    gw.sent[b.reqId] = row; gw.rows.unshift(row);
    out.applied = true; out.mailId = row.mailId;
    return out;
  }
  return { ok: false, error: { code: 'UNKNOWN_TYPE', message: t } };
}

let pass = 0, fail = 0;
function check(name, ok, detail) { ok ? pass++ : fail++; console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? '  — ' + detail : '')); }

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rs) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
      if (u === '/rpc/p' && req.method === 'POST') {
        let b = ''; req.on('data', c => b += c);
        req.on('end', () => { rs.writeHead(200, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(gwHandle(JSON.parse(b)))); });
        return;
      }
      if (u === '/gs' && req.method === 'POST') {
        let b = ''; req.on('data', c => b += c);
        req.on('end', () => { const [st, j] = handle(JSON.parse(b)); rs.writeHead(st, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(j)); });
        return;
      }
      fs.readFile(path.join(ROOT, u === '/' ? '/index.html' : u), (e, b) => {
        if (e) { rs.writeHead(404); rs.end('no'); return; }
        rs.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream' }); rs.end(b);
      });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await serve();
  const BASE = 'http://127.0.0.1:' + srv.address().port;
  gw.baseUrl = BASE;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, timezoneId: 'Asia/Ho_Chi_Minh' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 't@x', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  const txt = sel => p.$eval(sel, e => e.textContent);

  await p.goto(BASE + '/player.html?api=/gs');
  check('mở trang không gọi API khi chưa nhập', calls.length === 0, String(calls.length));
  await p.fill('#pl-q', '#4159048');
  await p.click('#pl-go');
  await p.waitForSelector('.pl-name');
  check('tra #ID gửi action player', calls.length === 1 && calls[0].action === 'player' && calls[0].q === '#4159048' && calls[0].stage === 'dev', JSON.stringify(calls[0]));
  const body = await txt('#pl-out');
  check('hiện tên, #ID, playerId', /Khách #9558/.test(body) && /#4159048/.test(body) && body.includes(PA), '');
  check('hiện ví GOLD/GEM và nhân vật', /GOLD/.test(body) && /GEM/.test(body) && /CREW_BAO/.test(body), '');
  check('hiện bộ đếm và cấp nhân vật', /runs/.test(body) && /kills/.test(body) && /khoi/.test(body), '');
  check('hiện số bạn, chặn', /Số bạn/.test(body) && /Đã chặn/.test(body), '');
  check('hiện sự cố có bản app + nền tảng', /0\.3\.276/.test(body) && /Android/.test(body), '');
  check('log warn hiện, HTML trong log không thành phần tử', /slow frame <b>x<\/b>/.test(body) && (await p.$$('#pl-out b')).length === 0, '');
  check('lỗi một phần hiện kèm mã', /MAIL_X/.test(body), '');
  const buttons = await p.$$eval('button, input[type=submit]', els => els.map(e => e.textContent.trim()));
  check('không có nút ghi (sửa/khoá/xoá)', !buttons.some(t => /lưu|xoá|xóa|khoá|ban|sửa/i.test(t)), buttons.join(' | '));
  await p.screenshot({ path: path.join(SHOTS, 'player-dev.png'), fullPage: true });

  await p.click('#pl-extra');
  await p.waitForFunction(() => /Đăng nhập gần đây/.test(document.getElementById('pl-out').textContent));
  check('nút tải thêm gọi player_extra', calls[calls.length - 1].action === 'player_extra' && /VN/.test(await txt('#pl-out')), '');

  const before = calls.length;
  await p.click('.pl-table a:has-text("Mở hồ sơ")');
  await p.waitForFunction(() => /Bạn B/.test(document.querySelector('.pl-name') && document.querySelector('.pl-name').textContent));
  check('liên kết bạn bè mở hồ sơ bạn (một lời gọi mới)', calls.length === before + 1 && calls[calls.length - 1].q === PB, p.url());

  const n = calls.length;
  await p.waitForTimeout(1500);
  check('không tự làm mới', calls.length === n, `${calls.length - n} lời gọi thêm`);

  await p.selectOption('#pl-stage', 'live');
  await p.fill('#pl-q', PA);
  await p.click('#pl-go');
  await p.waitForFunction(() => /LIVE/.test(document.querySelector('.pl-env') && document.querySelector('.pl-env').textContent));
  check('LIVE gửi stage=live', calls[calls.length - 1].stage === 'live', '');
  await p.screenshot({ path: path.join(SHOTS, 'player-live.png'), fullPage: false });

  await p.fill('#pl-q', '0000000');
  await p.click('#pl-go');
  await p.waitForSelector('#pl-banner:not([hidden])');
  check('NOT_FOUND hiện kèm mã', /NOT_FOUND/.test(await txt('#pl-banner')), await txt('#pl-banner'));
  await p.fill('#pl-q', 'boom');
  await p.click('#pl-go');
  await p.waitForFunction(() => /GAMESPARK/.test(document.getElementById('pl-banner').textContent));
  check('lỗi GameSpark hiện kèm mã', true, await txt('#pl-banner'));

  await p.goto(BASE + '/player.html?api=/gs&stage=dev&q=' + PA);
  await p.waitForSelector('.pl-name');
  check('mở bằng đường dẫn có q tự tra một lần', calls[calls.length - 1].q === PA, '');

  // ---------- Tặng quà ----------
  await p.goto(BASE + '/player.html?api=/gs&stage=dev&q=' + PA);
  await p.waitForSelector('.pl-name');
  const gwBefore = gw.calls.length;
  check('mở hồ sơ không đăng nhập GameSpark (mục Tặng quà chỉ mở khi bấm)', gwBefore === 0 && (await p.$('#pg-open')) !== null, String(gwBefore));
  await p.click('#pg-open');
  await p.waitForSelector('#pg-title');
  check('mở mục: đăng nhập rồi GIFT_LOG đúng người', gw.calls.map(c => c['@t']).join(',') === 'AUTH_DEVICE,GIFT_LOG' && gw.calls[1].playerId === PA, gw.calls.map(c => c['@t']).join(','));
  check('ô nhập ghi trần từ server, mặc định tiếng Anh', /tối đa 100\.000/.test(await txt('#pg-panel')) && (await p.inputValue('#pg-title')) === 'A gift from Boo Haul', '');
  check('Tặng quà khoá tới khi xem trước', await p.isDisabled('#pg-send'), '');
  check('"Quà đã tặng" trống ban đầu', /Chưa tặng quà nào/.test(await txt('#pg-history')), '');

  await p.fill('#pg-gold', '500'); await p.fill('#pg-gem', '20'); await p.fill('#pg-ticketX', '1'); await p.fill('#pg-days', '7');
  await p.click('#pg-previewbtn');
  await p.waitForFunction(() => !document.getElementById('pg-send').disabled);
  const prev = gw.calls[gw.calls.length - 1];
  check('xem trước = GIFT_SEND dryRun true, chưa gửi', prev['@t'] === 'GIFT_SEND' && prev.dryRun === true && Object.keys(gw.sent).length === 0 && /Vàng 500/.test(await txt('#pg-preview')) && /Gem 20/.test(await txt('#pg-preview')), JSON.stringify(prev));
  await p.fill('#pg-gold', '501');
  check('đổi ô thì xem trước bị huỷ, nút Tặng khoá lại', await p.isDisabled('#pg-send') && (await txt('#pg-preview')) === '', '');
  await p.fill('#pg-gold', '500');
  await p.click('#pg-previewbtn');
  await p.waitForFunction(() => !document.getElementById('pg-send').disabled);
  await p.click('#pg-send');
  await p.waitForSelector('#pg-modal');
  const dlg = await txt('#pg-modal');
  check('hộp xác nhận nêu môi trường, tên, #ID, playerId, quà, hạn', /DEV/.test(dlg) && /Khách #9558/.test(dlg) && /#4159048/.test(dlg) && dlg.includes(PA) && /Vàng 500 · Gem 20 · Vé X 1/.test(dlg) && /7 ngày/.test(dlg), dlg.slice(0, 200));
  check('chưa gửi khi mới mở hộp xác nhận', Object.keys(gw.sent).length === 0, '');
  await p.screenshot({ path: path.join(SHOTS, 'player-gift-confirm.png') });
  await p.click('#pg-cancel');
  check('Huỷ đóng hộp, vẫn chưa gửi', (await p.$('#pg-modal')) === null && Object.keys(gw.sent).length === 0, '');
  await p.click('#pg-send');
  await p.waitForSelector('#pg-modal');
  await p.dblclick('#pg-confirm');
  await p.waitForFunction(() => !document.getElementById('pg-modal'));
  await p.waitForFunction(() => /Mã thư/.test(document.getElementById('pg-msg').textContent));
  const real = gw.calls.filter(c => c['@t'] === 'GIFT_SEND' && c.dryRun === false);
  check('bấm đúp xác nhận chỉ gửi một lần (một reqId, một thư)', real.length === 1 && Object.keys(gw.sent).length === 1 && real[0].playerId === PA && real[0].gold === 500, String(real.length));
  check('"Quà đã tặng" hiện dòng vừa gửi: ai, quà, mã thư', /Thương/.test(await txt('#pg-history')) && /Vàng 500 · Gem 20 · Vé X 1/.test(await txt('#pg-history')) && /mail_/.test(await txt('#pg-history')), '');
  await p.screenshot({ path: path.join(SHOTS, 'player-gift-sent.png'), fullPage: true });

  await p.fill('#pg-gold', '100001');
  await p.click('#pg-previewbtn');
  await p.waitForFunction(() => /GIFT_INVALID/.test(document.getElementById('pg-msg').textContent));
  check('quà quá trần: lỗi kèm mã GIFT_INVALID, nút Tặng khoá', await p.isDisabled('#pg-send'), await txt('#pg-msg'));

  await p.fill('#pg-gold', '300'); await p.fill('#pg-gem', '0'); await p.fill('#pg-ticketX', '0');
  await p.click('#pg-previewbtn');
  await p.waitForFunction(() => !document.getElementById('pg-send').disabled);
  gw.down = true;
  await p.click('#pg-send'); await p.click('#pg-confirm');
  await p.waitForFunction(() => /NETWORK/.test(document.getElementById('pg-dlgmsg').textContent));
  gw.down = false;
  await p.click('#pg-confirm');
  await p.waitForFunction(() => !document.getElementById('pg-modal'));
  const sends2 = gw.calls.filter(c => c['@t'] === 'GIFT_SEND' && c.dryRun === false);
  check('lỗi gửi rồi thử lại: cùng reqId, tổng 2 thư (không nhân đôi)', sends2.length === 3 && sends2[1].reqId === sends2[2].reqId && Object.keys(gw.sent).length === 2, sends2.map(c => c.reqId.slice(-4)).join(','));

  await p.goto(BASE + '/player.html?api=/gs&stage=live&q=' + PA);
  await p.waitForSelector('.pl-name');
  await p.click('#pg-open');
  await p.waitForSelector('#pg-title');
  await p.fill('#pg-gold', '100');
  await p.click('#pg-previewbtn');
  await p.waitForFunction(() => !document.getElementById('pg-send').disabled);
  await p.click('#pg-send');
  await p.waitForSelector('#pg-modal');
  check('LIVE: hộp xác nhận ghi LIVE và cảnh báo người chơi thật', /ĐÂY LÀ LIVE/.test(await txt('#pg-modal')) && /LIVE/.test(await p.$eval('#pg-confirm', e => e.textContent)), '');
  await p.click('#pg-cancel');
  gw.designer = false;
  await p.goto(BASE + '/player.html?api=/gs&stage=live&q=' + PA);
  await p.waitForSelector('.pl-name');
  await p.click('#pg-open');
  await p.waitForFunction(() => /LIVE_EDIT_DENIED/.test(document.getElementById('pg-panel').textContent));
  await p.waitForFunction(() => /Đã đăng ký/.test(document.getElementById('pg-panel').textContent));
  check('không phải designer: báo LIVE_EDIT_DENIED, tự đăng ký stage live, không có form', (await p.$('#pg-title')) === null && gw.registered && gw.registered.stage === 'live' && gw.registered.playerId === 'player_designer', JSON.stringify(gw.registered));
  gw.designer = true; gw.notReady = true;
  await p.click('#pg-reload');
  await p.waitForFunction(() => /GIFT_NOT_READY/.test(document.getElementById('pg-panel').textContent));
  check('LIVE chưa có bản cloudcode: báo cần snapshot kèm mã GIFT_NOT_READY', /cần snapshot/.test(await txt('#pg-panel')), '');
  const realErrs2 = errs.filter(e => !/Failed to load resource/.test(e));
  check('không lỗi trang / console ở mục Tặng quà', realErrs2.length === 0, realErrs2.join(' ; '));

  const realErrs = errs.filter(e => !/Failed to load resource/.test(e));
  check('không lỗi trang / console (trừ 404/502 cố ý)', realErrs.length === 0, realErrs.join(' ; '));
  await b.close();
  srv.close();
  console.log(`\n${pass} passed, ${fail} failed. Ảnh: ${SHOTS}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
