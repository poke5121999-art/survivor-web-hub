/*
 * Tab "Thư" (cd_live_config/mail_campaigns) của trang design (design.html), nhãn THẬT (data/design-labels.js).
 *  1) Hàm thuần (js/mail-campaigns.js): giờ VN <-> epoch ms, lần gửi kế tiếp (một lần / ngày / tuần, until, cũ quá 24 giờ), luật dòng.
 *  2) Luật dòng của proxy (core.js mailRule) khớp với luật của trang.
 *  3) Trang thật qua HTTP với proxy gs-design GIẢ và cổng LIVE GIẢ: thêm thư, xem trước, Gửi ngay, lưu, Đưa lên LIVE (hộp xác nhận).
 *
 *   node test/design-mail.js      (SHOTS=thư-mục để đổi chỗ lưu ảnh; PW / PW_CHANNEL như design-editor.js)
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const MC = require('../js/mail-campaigns.js');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(os.tmpdir(), 'design-mail');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

let pass = 0, failN = 0;
const out = [];
function check(name, ok, detail) {
  if (ok) { pass++; out.push('  ✔ ' + name + (detail ? '  — ' + detail : '')); }
  else { failN++; out.push('  ✘ ' + name + (detail ? '  — ' + detail : '')); }
}
const clone = (v) => JSON.parse(JSON.stringify(v));
function hashDocs(docs) {
  const sortKeys = v => Array.isArray(v) ? v.map(sortKeys)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
  const sorted = docs.slice().sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0)).map(sortKeys);
  return crypto.createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
}

const H = 3600e3, D = 24 * H, W = 7 * D;
const T0 = Date.UTC(2026, 11, 1, 3, 0, 0); // 2026-12-01 10:00 giờ VN
const row = (o) => Object.assign({ _id: 'welcome_gift', title: 'Welcome gift', text: 'Thanks for playing!', gold: 500, gem: 10, ticketX: 0,
  sendAt: T0, repeat: 'none', until: 0, expiresDays: 7, audience: 'existing', on: true, note: '' }, o || {});

function pureTests() {
  // giờ VN
  check('vnToInput: 03:00 UTC = 10:00 giờ VN', MC.vnToInput(T0) === '2026-12-01T10:00' && MC.vnToInput(0) === '', MC.vnToInput(T0));
  check('inputToVn: 10:00 giờ VN = 03:00 UTC, ô trống = 0, vòng đi vòng về', MC.inputToVn('2026-12-01T10:00') === T0 && MC.inputToVn('') === 0 &&
    MC.inputToVn(MC.vnToInput(T0 + 60e3 * 17)) === T0 + 60e3 * 17, String(MC.inputToVn('2026-12-01T10:00')));
  check('inputToVn: qua nửa đêm VN sang ngày UTC trước', MC.inputToVn('2026-12-01T05:30') === Date.UTC(2026, 10, 30, 22, 30, 0), '');
  check('fmtVn', MC.fmtVn(T0) === '01/12/2026 10:00 (giờ VN)' && MC.fmtVn(0) === '', MC.fmtVn(T0));

  // lần gửi kế tiếp
  const ns = (o, now) => MC.nextSend(row(o), now);
  check('tắt: off', ns({ on: false }, T0).state === 'off', '');
  check('một lần, chưa tới giờ: scheduled, next = sendAt', ns({}, T0 - H).state === 'scheduled' && ns({}, T0 - H).next === T0, '');
  check('một lần, vừa qua giờ: due (tick kế tiếp gửi), không còn next', ns({}, T0 + 60e3).state === 'due' && ns({}, T0 + 60e3).next === null, '');
  check('một lần, quá 24 giờ: stale (cảnh báo, server không gửi)', ns({}, T0 + D).state === 'stale' && ns({}, T0 + D - 1).state === 'due' && MC.nextText(row(), T0 + 2 * D).warn === true, '');
  const dl = { repeat: 'daily' };
  check('hằng ngày, chưa tới: scheduled', ns(dl, T0 - 1).state === 'scheduled', '');
  const d3 = ns(dl, T0 + 3 * D + 2 * H);
  check('hằng ngày sau 3 ngày + 2 giờ: due, t = lần thứ 3, next = lần thứ 4', d3.state === 'due' && d3.t === T0 + 3 * D && d3.next === T0 + 4 * D, JSON.stringify(d3));
  const w2 = ns({ repeat: 'weekly' }, T0 + W + 3 * D);
  check('hằng tuần giữa hai lần (sau 3 ngày): waiting, next = tuần sau', w2.state === 'waiting' && w2.t === T0 + W && w2.next === T0 + 2 * W, JSON.stringify(w2));
  check('hằng tuần đúng giờ lần 2: due', ns({ repeat: 'weekly' }, T0 + W + 60e3).state === 'due', '');
  const u1 = ns({ repeat: 'daily', until: T0 + 2 * D }, T0 + 5 * D);
  check('until đã qua: lần cuối là k theo until, hơn 24 giờ thì ended, không next', u1.state === 'ended' && u1.next === null && u1.t === T0 + 2 * D, JSON.stringify(u1));
  const u2 = ns({ repeat: 'daily', until: T0 + 2 * D }, T0 + 2 * D + 3 * H);
  check('until: lần cuối còn trong 24 giờ thì due và hết next', u2.state === 'due' && u2.t === T0 + 2 * D && u2.next === null, JSON.stringify(u2));
  check('until bằng đúng một lần lặp vẫn được gửi (t <= until)', ns({ repeat: 'daily', until: T0 + D }, T0 + D + 60e3).t === T0 + D, '');
  check('until trước sendAt: ended', ns({ repeat: 'daily', until: T0 - 1 }, T0 + 60e3).state === 'ended' && ns({ repeat: 'daily', until: T0 - 1 }, T0 - H).state === 'ended', '');
  check('nextText: stale có cảnh báo, scheduled nêu giờ VN', MC.nextText(row(), T0 + 3 * D).warn && /KHÔNG gửi/.test(MC.nextText(row(), T0 + 3 * D).text) &&
    /01\/12\/2026 10:00 \(giờ VN\)/.test(MC.nextText(row(), T0 - H).text), MC.nextText(row(), T0 - H).text);

  // xem trước
  const pv = MC.preview(row({ ticketX: 2, gem: 0 }));
  check('preview: chip chỉ cho số > 0, "Expires in N days"', pv.chips.map(c => c.cur + c.amount).join(',') === 'gold500,ticketX2' && pv.expires === 'Expires in 7 days' &&
    MC.preview(row({ expiresDays: 1 })).expires === 'Expires in 1 day', pv.chips.map(c => c.label).join(','));

  // luật dòng
  check('dòng hợp lệ không có lỗi', Object.keys(MC.rowErrors(row(), [])).length === 0 && MC.rowError(row()) === null, '');
  const bad = (o, f) => { const e = MC.rowErrors(row(o), ['other']); return f in e; };
  const cases = [
    ['mã quá ngắn', { _id: 'ab' }, '_id'], ['mã có chữ hoa', { _id: 'Abc' }, '_id'], ['mã 41 ký tự', { _id: 'a'.repeat(41) }, '_id'],
    ['trùng mã', { _id: 'other' }, '_id'], ['tiêu đề trống', { title: '  ' }, 'title'], ['tiêu đề 81 ký tự', { title: 'x'.repeat(81) }, 'title'],
    ['nội dung 501 ký tự', { text: 'x'.repeat(501) }, 'text'], ['vàng âm', { gold: -1 }, 'gold'], ['ngọc lẻ', { gem: 1.5 }, 'gem'], ['vé là chữ', { ticketX: '3' }, 'ticketX'],
    ['chưa có giờ gửi', { sendAt: 0 }, 'sendAt'], ['lặp lạ', { repeat: 'monthly' }, 'repeat'], ['until trước sendAt khi lặp', { repeat: 'daily', until: T0 - 1 }, 'until'],
    ['hạn 0 ngày', { expiresDays: 0 }, 'expiresDays'], ['hạn 31 ngày', { expiresDays: 31 }, 'expiresDays'], ['người nhận lạ', { audience: 'all' }, 'audience'],
    ['on không phải boolean', { on: 1 }, 'on'], ['ghi chú 201 ký tự', { note: 'x'.repeat(201) }, 'note'],
  ];
  const missed = cases.filter(c => !bad(c[1], c[2])).map(c => c[0]);
  check('luật dòng bắt đủ ' + cases.length + ' ca sai', missed.length === 0, missed.join(', '));
  check('biên hợp lệ: hạn 1 và 30 ngày, tiêu đề 80, nội dung 500, until bằng sendAt, một lần có until cũ', ['', ''].length === 2 &&
    !bad({ expiresDays: 1 }, 'expiresDays') && !bad({ expiresDays: 30 }, 'expiresDays') && !bad({ title: 'x'.repeat(80) }, 'title') && !bad({ text: 'x'.repeat(500) }, 'text') &&
    !bad({ repeat: 'daily', until: T0 }, 'until') && !bad({ repeat: 'none', until: T0 - 1 }, 'until') && !bad({ text: '' }, 'text'), '');
}

// ---- trang thật ----
const fake = { tables: { mail_campaigns: [row({ _id: 'old_news', title: 'Old news', sendAt: T0 - 5 * D })] }, saves: [], liveCalls: [], liveSets: [],
  live: { mail_campaigns: { rev: 4, source: 'live', docs: [] } },
  view(n) { const d = this.tables[n]; return { exists: !!d, docs: d || [], hash: hashDocs(d || []) }; } };
let KNOWN = [], BASE = '';

function proxy(body, auth) {
  if (auth !== 'Bearer tok') return [401, { ok: false, error: { code: 'UNAUTHENTICATED', message: 'token sai' } }];
  if (body.action === 'list') { const tables = {}; KNOWN.forEach(n => { tables[n] = fake.view(n); }); return [200, { ok: true, tables }]; }
  if (body.action === 'guard' || body.action === 'gate') return [200, { ok: true, rows: [], meters: {}, month: '2026-12', exists: false, doc: {} }];
  if (body.action === 'event_targets') return [200, { ok: true, targets: { live: { base: BASE + '/fakegs', project: 'p', apiKey: 'k', apiSecret: 's' } } }];
  if (!KNOWN.includes(body.table)) return [400, { ok: false, error: { code: 'INVALID', message: 'bảng lạ' } }];
  if (body.action === 'get') return [200, Object.assign({ ok: true, table: body.table }, fake.view(body.table))];
  if (body.action === 'save') {
    fake.saves.push(body);
    const cur = fake.view(body.table);
    if (cur.hash !== body.baseHash) return [409, { ok: false, error: { code: 'CONFLICT', message: 'Bảng vừa được sửa ở nơi khác.' }, current: cur }];
    if (!body.dryRun) fake.tables[body.table] = clone(body.docs);
    return [200, { ok: true, applied: !body.dryRun, dryRun: !!body.dryRun, changes: [], counts: { insert: 0, update: 0, delete: 0, unchanged: 0 }, hash: fake.view(body.table).hash }];
  }
  return [400, { ok: false, error: { code: 'INVALID', message: 'action lạ' } }];
}
function gateway(body) {
  fake.liveCalls.push(body);
  const t = body['@t'];
  if (t === 'AUTH_DEVICE') return { ok: true, accessToken: 'live-tok', expiresAt: Math.floor(Date.now() / 1000) + 3600, playerId: 'player_fake', deviceSecret: 'rot' };
  if (t === 'LIVE_CONFIG_GET') {
    if (body.table !== '*') return { ok: true, meJson: JSON.stringify({ playerId: 'player_fake', allowed: true, label: 'test' }), tableJson: JSON.stringify(fake.live[body.table]) };
    const tables = {};
    Object.keys(fake.live).forEach(n => { tables[n] = { docs: fake.live[n].docs, rev: fake.live[n].rev, source: fake.live[n].source }; });
    return { ok: true, meJson: JSON.stringify({ playerId: 'player_fake', allowed: true, label: 'test' }), tableJson: JSON.stringify({ tables }) };
  }
  if (t === 'LIVE_CONFIG_SET') {
    const cur = fake.live[body.table];
    if (!cur || Number(body.baseRev) !== cur.rev) return { ok: false, error: { code: 'LIVE_EDIT_CONFLICT', message: 'rev đã đổi' } };
    const docs = JSON.parse(body.docsJson);
    if (!body.dryRun) { fake.liveSets.push({ table: body.table, docs, baseRev: Number(body.baseRev) }); cur.docs = docs; cur.rev++; }
    return { ok: true, applied: !body.dryRun, changesJson: JSON.stringify(docs.map(d => ({ p: d._id, from: '', to: '' }))) };
  }
  if (t === 'LIVE_CONFIG_HISTORY') return { ok: true, rowsJson: '[]', next: null };
  return { ok: false, error: { code: 'UNKNOWN_TYPE', message: t } };
}
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rs) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
      if (req.method === 'POST') {
        let b = ''; req.on('data', c => b += c);
        req.on('end', () => {
          const json = JSON.parse(b);
          let st = 200, j;
          if (u === '/gs') [st, j] = proxy(json, req.headers.authorization);
          else if (u === '/fakegs/rpc/p') j = gateway(json);
          else { st = 404; j = { ok: false }; }
          rs.writeHead(st, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(j));
        });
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
  pureTests();
  const core = await import(require('url').pathToFileURL(path.join(ROOT, 'supabase/functions/gs-design/core.js')).href);
  KNOWN = core.KNOWN;

  // proxy: bảng nằm trong KNOWN + LIVE_WHOLE, mailRule từ chối đúng các ca trang từ chối
  check('mail_campaigns là KNOWN và LIVE_WHOLE (cần deploy lại gs-design)', KNOWN.includes('mail_campaigns') && core.LIVE_WHOLE.includes('mail_campaigns'), '');
  const env = { project: 'x' };
  const noNet = () => { throw new Error('không được gọi mạng'); };
  const proxyBad = [];
  for (const [n, o] of [['mã ngắn', { _id: 'ab' }], ['tiêu đề trống', { title: '' }], ['vàng âm', { gold: -5 }], ['hạn 31', { expiresDays: 31 }], ['lặp lạ', { repeat: 'x' }],
    ['until trước sendAt', { repeat: 'weekly', until: 1 }], ['audience lạ', { audience: 'all' }], ['on sai', { on: 'yes' }], ['nội dung dài', { text: 'x'.repeat(501) }]]) {
    const r = await core.handleAction({ action: 'save', table: 'mail_campaigns', docs: [row(o)], baseHash: 'x', dryRun: true }, env, noNet);
    if (!(r.status === 400 && r.json.error.code === 'INVALID')) proxyBad.push(n + ':' + r.status);
  }
  check('proxy từ chối 9 dòng thư sai trước khi chạm mạng (INVALID)', proxyBad.length === 0, proxyBad.join(','));
  check('trang và proxy cùng một ý: dòng hợp lệ của trang không bị proxy chê', [row(), row({ repeat: 'weekly', until: T0 + W, audience: 'everyone', expiresDays: 30 })]
    .every(d => Object.keys(MC.rowErrors(d, [])).length === 0), '');

  const { chromium } = require(process.env.PW || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright');
  const srv = await serve();
  BASE = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, timezoneId: 'Asia/Ho_Chi_Minh' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 't@x', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  p.on('dialog', d => d.accept());
  const txt = sel => p.$eval(sel, e => e.textContent.trim());
  const K = (id, f) => `[data-k="${id}|${f}"]`;
  const dryDone = () => p.waitForFunction(() => /GameSpark báo/.test(document.getElementById('dz-dry').textContent));
  const barGone = () => p.waitForFunction(() => /^Chưa sửa gì/.test(document.getElementById('dz-bar-count').textContent));

  try {
    await p.goto(BASE + '/design.html?api=/gs&poll=60000#mail_campaigns');
    await p.waitForSelector('#dz-nav [data-table="mail_campaigns"]');
    await p.click('#dz-nav [data-table="mail_campaigns"]');
    await p.waitForSelector('#dz-mails');
    check('tab Thư có trong thanh bên, tiêu đề tab, thẻ thư cũ hiện', (await txt('#dz-nav [data-table="mail_campaigns"]')).includes('Thư') &&
      (await p.$$('.dz-mail[data-id="old_news"]')).length === 1, '');
    check('thư cũ (hơn 24 giờ, một lần): xem trước báo CẢNH BÁO không gửi', /KHÔNG gửi/.test(await txt('.dz-mail[data-id="old_news"] [data-next]')) &&
      await p.$eval('.dz-mail[data-id="old_news"] [data-next]', e => e.classList.contains('is-warn')), '');
    check('có nút Đưa lên LIVE… (cùng cơ chế tab Skins)', (await p.$$('#btn-deploy')).length === 1, '');

    // thêm thư
    await p.fill('#dz-mail-new', 'ab');
    await p.click('#btn-mail-add');
    check('mã ngắn: báo lỗi, không thêm', /3 đến 40/.test(await txt('#dz-mail-new-err')) && (await p.$$('.dz-mail')).length === 1, '');
    await p.fill('#dz-mail-new', 'old_news');
    await p.click('#btn-mail-add');
    check('mã trùng: báo lỗi', /Đã có thư mã này/.test(await txt('#dz-mail-new-err')), '');
    await p.fill('#dz-mail-new', 'gift_dec');
    await p.click('#btn-mail-add');
    await p.waitForSelector('.dz-mail[data-id="gift_dec"]');
    check('thư mới: TẮT sẵn, chưa tiêu đề → lỗi và khoá nút lưu', /Nhập tiêu đề/.test(await txt(K('gift_dec', 'title') + ' .dz-cell__err')) &&
      await p.$eval('#btn-review', e => e.disabled) && /Đang tắt/.test(await txt('.dz-mail[data-id="gift_dec"] [data-next]')), '');
    await p.click('[data-drop-mail="gift_dec"]');
    check('Bỏ thư mới thêm: thẻ biến mất, hết lỗi', (await p.$$('.dz-mail[data-id="gift_dec"]')).length === 0 && await p.$eval('#btn-review', e => e.disabled), '');
    await p.fill('#dz-mail-new', 'gift_dec');
    await p.click('#btn-mail-add');
    await p.waitForSelector('.dz-mail[data-id="gift_dec"]');

    const C = (f) => '.dz-mail[data-id="gift_dec"] ' + K('gift_dec', f);
    await p.fill(C('title') + ' input', 'December gift');
    await p.fill(C('text') + ' textarea', 'A thank-you for playing this month.');
    await p.fill(C('gold') + ' input', '1500');
    await p.fill(C('gem') + ' input', '25');
    await p.fill(C('expiresDays') + ' input', '14');
    check('xem trước: tiêu đề, chữ, chip vàng/ngọc (không chip vé), "Expires in 14 days"', await txt('.dz-mail[data-id="gift_dec"] .dz-mail__card h4') === 'December gift' &&
      /thank-you/.test(await txt('.dz-mail[data-id="gift_dec"] .dz-mail__card p')) &&
      (await p.$$eval('.dz-mail[data-id="gift_dec"] .dz-mail__chip', es => es.map(e => e.textContent))).join('|') === '1500 Gold|25 Gems' &&
      await txt('.dz-mail[data-id="gift_dec"] .dz-mail__exp') === 'Expires in 14 days', '');
    await p.fill(C('expiresDays') + ' input', '31');
    check('hạn 31 ngày bị chặn (tối đa 30)', /Không được lớn hơn 30/.test(await txt(C('expiresDays') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
    await p.fill(C('expiresDays') + ' input', '14');

    // giờ VN
    await p.fill(C('sendAt') + ' input', '2099-12-01T10:00');
    check('giờ gửi trong tương lai: "Lần gửi kế tiếp" ghi giờ VN', /01\/12\/2099 10:00 \(giờ VN\)/.test(await txt('.dz-mail[data-id="gift_dec"] [data-next]')) === false /* đang tắt */, '');
    await p.click(C('on') + ' .dz-switch');
    check('bật gửi: preview nêu lần gửi kế tiếp theo giờ VN', /01\/12\/2099 10:00 \(giờ VN\)/.test(await txt('.dz-mail[data-id="gift_dec"] [data-next]')) &&
      /Đang bật/.test(await txt('.dz-mail[data-id="gift_dec"] .dz-chip')), await txt('.dz-mail[data-id="gift_dec"] [data-next]'));
    await p.fill(C('sendAt') + ' input', '2026-12-01T10:00');
    await p.selectOption(C('repeat') + ' select', 'daily');
    await p.fill(C('until') + ' input', '2026-11-30T10:00');
    check('lặp tới trước giờ gửi: báo lỗi, khoá nút lưu', /sau giờ gửi đầu tiên/.test(await txt(C('until') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
    await p.fill(C('until') + ' input', '2026-12-20T10:00');
    await p.fill(C('note') + ' input', 'Owner approved');

    // Gửi ngay
    const untilWas = await p.$eval(C('until') + ' input', e => e.value);
    await p.fill(C('until') + ' input', '');   // hạn lặp trong bài là một ngày cố định, qua ngày ấy thì thư đã hết lịch
    const before = Date.now();
    await p.click('[data-send-now="gift_dec"]');
    await p.waitForSelector('.dz-mail[data-id="gift_dec"]');
    const nowVal = await p.$eval(C('sendAt') + ' input', e => e.value);
    const parsed = await p.evaluate(v => window.MailCampaigns.inputToVn(v), nowVal);
    check('Gửi ngay: sendAt = bây giờ (giờ VN trong ô, sai số < 2 phút), preview báo đã tới giờ', Math.abs(parsed - before) < 120e3 && /Đã tới giờ/.test(await txt('.dz-mail[data-id="gift_dec"] [data-next]')), nowVal);
    await p.fill(C('sendAt') + ' input', '2026-12-01T10:00');
    await p.fill(C('until') + ' input', untilWas);

    await p.screenshot({ path: path.join(SHOTS, 'mail-tab.png'), fullPage: false });
    await p.click('#btn-review');
    await dryDone();
    check('xem lại nêu thay đổi bằng lời, giờ theo giờ VN', /Tiêu đề \(người chơi thấy\)/.test(await txt('#dz-changes')) && /Giờ gửi \(giờ VN\)/.test(await txt('#dz-changes')), (await txt('#dz-changes')).slice(0, 200));
    await p.click('#btn-save');
    await barGone();
    const sv = fake.saves[fake.saves.length - 1], sd = sv.docs.find(d => d._id === 'gift_dec');
    check('lưu: đúng bảng mail_campaigns, đủ trường theo hợp đồng, sendAt/until epoch ms (VN = UTC+7)', sv.table === 'mail_campaigns' && !sv.dryRun &&
      sd.title === 'December gift' && sd.gold === 1500 && sd.gem === 25 && sd.ticketX === 0 && sd.expiresDays === 14 && sd.repeat === 'daily' && sd.audience === 'existing' && sd.on === true &&
      sd.sendAt === T0 && sd.until === Date.UTC(2026, 11, 20, 3, 0, 0) && sd.note === 'Owner approved' &&
      Object.keys(sd).sort().join(',') === '_id,audience,expiresDays,gem,gold,note,on,repeat,sendAt,text,ticketX,title,until', JSON.stringify(sd));

    // Đưa lên LIVE (hộp xác nhận)
    await p.click('#btn-deploy');
    await p.waitForSelector('#dz-deploy-rows .dz-deploy__row');
    const rows = await p.$$eval('.dz-deploy__row', els => els.map(e => e.querySelector('input').getAttribute('data-deploy') + ':' + e.querySelector('.dz-deploy__op').textContent + ':' + e.querySelector('input').checked));
    check('hộp Đưa lên LIVE: hai thư thêm mới, không tick sẵn, tên hiển thị theo tiêu đề', rows.includes('mail_campaigns|gift_dec:Thêm mới:false') && rows.includes('mail_campaigns|old_news:Thêm mới:false') &&
      /December gift/.test(await txt('#dz-deploy-rows')), rows.join(' ; '));
    check('nút ghi khoá tới khi tick xác nhận', await p.$eval('#btn-deploy-go', e => e.disabled), '');
    await p.check('[data-deploy="mail_campaigns|gift_dec"]');
    await p.check('#dz-deploy-confirm');
    await p.click('#btn-deploy-go');
    await p.waitForSelector('#dz-deploy-result .dz-deploy__hist, #dz-deploy-result li', { timeout: 20000 });
    check('ghi LIVE đúng một lần: bảng mail_campaigns, baseRev = rev đã đọc, chỉ thư được tick', fake.liveSets.length === 1 && fake.liveSets[0].table === 'mail_campaigns' &&
      fake.liveSets[0].baseRev === 4 && fake.liveSets[0].docs.map(d => d._id).join(',') === 'gift_dec', JSON.stringify(fake.liveSets.map(s => [s.table, s.baseRev, s.docs.map(d => d._id)])));
    await p.click('#btn-deploy-close');
    check('LIVE giả không bị gọi kiểu nào ngoài AUTH_DEVICE và LIVE_CONFIG_*', fake.liveCalls.every(c => /^(AUTH_DEVICE|LIVE_CONFIG_(GET|SET|HISTORY))$/.test(c['@t'])), '');

    // ---- thư báo bản mới: ô tích "Chặn app cũ quay" (cloudcode lib/mailcampaign.js syncGate) ----
    const G = '.dz-mail[data-id="new_version"] ';
    const open = async (envName) => {
      await p.goto(BASE + '/design.html?api=/gs&poll=60000&env=' + envName + '#mail_campaigns');
      await p.waitForSelector('#dz-nav [data-table="mail_campaigns"]');
      await p.click('#dz-nav [data-table="mail_campaigns"]');
      await p.waitForSelector('#dz-mails');
    };
    const NV = (f) => K('new_version', f), locked = () => p.$eval('#btn-save', e => e.disabled);
    await open('live');
    await p.fill('#dz-mail-new', 'new_version');
    await p.click('#btn-mail-add');
    await p.fill(NV('title') + ' input', 'New version');
    await p.fill(NV('text') + ' textarea', 'Update to get the new upgrades.');
    check('thư thường: ô chặn quay không tích', !(await p.isChecked('#dz-gate-new_version')) && !(await p.isVisible('#dz-gate-new_version-ios')), '');
    await p.check('#dz-gate-new_version');
    check('tích ô chặn quay: chọn sẵn cả Android và iOS', await p.isChecked('#dz-gate-new_version-android') && await p.isChecked('#dz-gate-new_version-ios'), await txt(G + '[data-mail-blocks]'));
    await p.click('#btn-review');
    await p.waitForSelector('#dz-live-confirm');
    check('thư còn TẮT: chưa chặn ai nên không đòi xác nhận chặn', (await p.$$('[data-gate-confirm]')).length === 0, '');
    await p.click('#btn-back');
    await p.click(NV('on') + ' .dz-switch');
    await p.click('[data-send-now="new_version"]');
    await p.screenshot({ path: path.join(SHOTS, '07-thu-chan-quay.png') });
    await p.click('#btn-review');
    await p.waitForSelector('#dz-live-confirm');
    const gt = await p.$eval('[data-gate-confirm]', e => e.parentNode.textContent);
    check('hộp xác nhận ghi môi trường, nền tảng và điều kiện cả hai store', /LIVE: gửi thư "New version"/.test(gt) && /Android và iOS/.test(gt) && /Chỉ bấm khi CẢ HAI store đã có bản mới/.test(gt), gt);
    await p.check('#dz-live-confirm');
    const l1 = await locked();
    await p.check('[data-gate-confirm]');
    const l2 = await locked();
    await p.uncheck('#dz-live-confirm');
    const l3 = await locked();
    check('phải tích đủ hai ô thì nút lưu mới mở', l1 && !l2 && l3, [l1, l2, l3].join());
    await p.check('#dz-live-confirm');
    await p.screenshot({ path: path.join(SHOTS, '08-thu-xac-nhan.png') });
    const n0 = fake.liveSets.length;
    await p.click('#btn-save');
    await barGone();
    const nv = fake.liveSets.length === n0 + 1 ? fake.liveSets[n0].docs.find(d => d._id === 'new_version') : null;
    check('một lần lưu gửi cả thư lẫn lệnh chặn; thư khác giữ nguyên', !!nv && nv.on === true && nv.gachaUpdate.join() === 'android,ios' &&
      fake.liveSets[n0].docs.some(d => d._id === 'gift_dec' && d.gachaUpdate === undefined), JSON.stringify(nv));
    const st2 = await core.handleAction({ action: 'save', table: 'mail_campaigns', docs: [nv], baseHash: 'x', dryRun: true }, env, noNet).then(r => r.status, () => 'qua luật dòng');
    check('proxy DEV nhận dòng có ô chặn quay', st2 !== 400, String(st2));
    await p.fill(NV('text') + ' textarea', 'Update now.');
    await p.click('#btn-review');
    await p.waitForSelector('#dz-live-confirm');
    check('sửa chữ của thư đang chặn: không đòi xác nhận lần nữa', (await p.$$('[data-gate-confirm]')).length === 0, '');
    await p.click('#btn-back');
    await p.uncheck('#dz-gate-new_version-ios');
    check('bỏ một nền tảng: cảnh báo thư vẫn tới mọi người', /vẫn tới MỌI người chơi/.test(await txt(G + '[data-mail-blocks]')), '');
    await p.uncheck('#dz-gate-new_version-android');
    check('bỏ cả hai: ô chính tắt theo', !(await p.isChecked('#dz-gate-new_version')), '');

    // Chép từ DEV: thư có chặn quay không được theo "Chọn tất cả"
    fake.tables.mail_campaigns = [row({ _id: 'gift_dec', title: 'December gift' }), row({ _id: 'block_mail', title: 'Blocker', gachaUpdate: ['android', 'ios'], on: true })];
    fake.live.mail_campaigns = { rev: 40, source: 'live', docs: [] };
    await open('dev');
    await p.click('#btn-deploy-top-live');
    await p.waitForSelector('[data-deploy="mail_campaigns|block_mail"]');
    await p.check('#dz-deploy-all');
    const br = await txt('[data-row="mail_campaigns|block_mail"]');
    check('"Chọn tất cả" bỏ thư có chặn quay, dòng ấy ghi rõ lý do', await p.isChecked('[data-deploy="mail_campaigns|gift_dec"]') &&
      !(await p.isChecked('[data-deploy="mail_campaigns|block_mail"]')) && /CHẶN APP CŨ QUAY \(Android và iOS\)/.test(br), br);
    await p.click('#btn-deploy-close');

    // nhỏ: 390 px không tràn ngang
    await p.setViewportSize({ width: 390, height: 900 });
    await p.click('#dz-nav [data-table="mail_campaigns"], #dz-select');
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('390 px: trang không tràn ngang', ov <= 0, String(ov));
    check('không lỗi trang / console', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) {
    check('chạy hết bài', false, e.stack || e.message);
  }
  await b.close(); srv.close();
  console.log(out.join('\n'));
  console.log('  ảnh: ' + SHOTS);
  console.log('\n════════════════════════════════════════════════════');
  console.log(`  ${failN ? 'FAIL' : 'PASS'}   ĐẠT ${pass}   HỎNG ${failN}`);
  console.log('════════════════════════════════════════════════════');
  process.exit(failN ? 1 : 0);
})();
