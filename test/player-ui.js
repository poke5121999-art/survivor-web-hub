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
  if (b.action === 'player_extra') return [200, { ok: true, stage: b.stage, playerId: b.playerId, done: true, rows: 42, logins: [{ time: '2026-12-12 15:09:00', kind: 'device', plat: 'Android', app: '0.3.276', sdk: '0.1.40', country: 'VN', city: 'HCMC' }], profile: { country: 'VN', city: 'HCMC', minutes: 5, days: 1, devices: 1, paidUsd: 0, purchases: 0, network: 'organic' }, ledger: [] }];
  if (b.action !== 'player') return [400, { ok: false, error: { code: 'INVALID', message: 'action không hợp lệ' } }];
  if (b.q === '0000000') return [404, { ok: false, error: { code: 'NOT_FOUND', message: 'không có người chơi nào mang #ID 0000000' } }];
  if (b.q === 'boom') return [502, { ok: false, error: { code: 'GAMESPARK', message: 'GameSpark lỗi X' } }];
  const pid = b.q === '4159048' || b.q === PA ? PA : b.q === PB ? PB : PA;
  const v = view(pid);
  v.stage = b.stage;
  return [200, v];
}

let pass = 0, fail = 0;
function check(name, ok, detail) { ok ? pass++ : fail++; console.log((ok ? '  ✔ ' : '  ✘ ') + name + (detail ? '  — ' + detail : '')); }

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rs) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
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

  const realErrs = errs.filter(e => !/Failed to load resource/.test(e));
  check('không lỗi trang / console (trừ 404/502 cố ý)', realErrs.length === 0, realErrs.join(' ; '));
  await b.close();
  srv.close();
  console.log(`\n${pass} passed, ${fail} failed. Ảnh: ${SHOTS}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
