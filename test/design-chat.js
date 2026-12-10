/*
 * Ô "Chat chung: cấm chat" của trang design, chạy thật trên GameSpark DEV (dev-server, khoá client DEV): trang đăng nhập như một
 * người chơi DEV, gọi GCHAT_MOD.
 *   1. người chơi của trang chưa là designer: báo LIVE_EDIT_DENIED kèm playerId, trang tự đăng ký (editor_request stage dev)
 *      → dòng DEV md_live_editors stage dev
 *   2. thêm tạm vào cd_live_config/_editors: 50 tin gần nhất có tên + #id; tìm theo #id ra đúng tin của tài khoản thử; Cấm 1 giờ
 *      kèm lý do → danh sách cấm có dòng, tài khoản thử gửi thì GCHAT_MUTED; Ẩn tin → GCHAT_PULL không thấy; Hiện lại; Bỏ cấm →
 *      gửi được
 *   3. LIVE chưa có event (gateway giả UNKNOWN_TYPE / FEATURE_NOT_CONFIGURED cho GCHAT_MOD): ô báo "cần bản server kế tiếp"
 *   Dọn: bỏ cấm, bỏ ẩn, xoá doc _editors tạm (hay trả như cũ), xoá dòng md_live_editors bài thử tạo.
 *
 *   node test/design-chat.js        (cần ~/.hlo-gs/credentials, D:/REPO_Meta/tools/gs.mjs và gs-rpc.mjs, DEV có GCHAT_MOD)
 */
const PW = 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const GS = process.env.GS_MJS || 'D:/REPO_Meta/tools/gs.mjs';
const RPC = process.env.GS_RPC_MJS || 'D:/REPO_Meta/tools/gs-rpc.mjs';
const SHOTS = process.env.SHOTS || path.join(require('os').tmpdir(), 'design-chat');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const RUN = Math.random().toString(16).slice(2, 8);

let fail = 0;
function check(name, ok, detail) {
  if (!ok) fail++;
  console.log((ok ? '✔ ' : '✘ ') + name + (detail ? ' — ' + detail : ''));
}
function gs(tool, args) {
  const out = execFileSync(process.execPath, [GS, 'json', tool, JSON.stringify(args)], { encoding: 'utf8', timeout: 120000 });
  return JSON.parse(out.slice(out.indexOf('{')));
}
const doc = (col, id) => (gs('gs_data_query', { collection: col, filter: { _id: id } }).docs || [])[0] || null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const { guest } = await import(pathToFileURL(RPC).href);
  const tg = await guest('design-chat-' + RUN);
  const port = 18000 + Math.floor(Math.random() * 2000);
  const dev = spawn(process.execPath, [path.join(ROOT, 'supabase/functions/gs-design/dev-server.mjs')], {
    env: Object.assign({}, process.env, { PORT: String(port), EVENT_LIVE_TARGET: 'dev', ACTOR_LABEL: 'design-chat' }), stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => dev.stdout.once('data', ok));
  const API = 'http://127.0.0.1:' + port;
  const srv = http.createServer((rq, rs) => {
    const u = decodeURIComponent(rq.url.split('?')[0]);
    fs.readFile(path.join(ROOT, u), (e, b) => {
      if (e) { rs.writeHead(404); rs.end(); return; }
      rs.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream' }); rs.end(b);
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const PAGE = 'http://127.0.0.1:' + srv.address().port + '/design.html?env=dev&poll=99999999&api=' + encodeURIComponent(API) + '#chat_mod';

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 'chat@test', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
  });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => check('không lỗi JS trên trang', false, e.message));
  const edBefore = doc('cd_live_config', '_editors');
  let playerId = '', msgId = 0;
  try {
    const sent = await tg.ev('GCHAT_SEND', { kind: 'text', text: 'design chat test ' + RUN });
    msgId = sent.j && sent.j.msg ? sent.j.msg.id : 0;
    check('tài khoản thử gửi một tin', !sent.err && msgId > 0, sent.err || String(msgId));

    // 1. chưa là designer
    await p.goto(PAGE);
    await p.waitForSelector('#dz-chat-err', { timeout: 60000 });
    const err1 = await p.textContent('#dz-chat-err');
    playerId = (/(player_[0-9a-f]+)/.exec(err1) || [])[1] || '';
    check('chưa là designer: báo LIVE_EDIT_DENIED kèm playerId của trang', /LIVE_EDIT_DENIED/.test(err1) && !!playerId, err1.slice(0, 160));
    await sleep(3000);
    const md = playerId && doc('md_live_editors', playerId);
    check('trang tự đăng ký: dòng DEV md_live_editors stage dev, nhãn hub', !!md && md.stage === 'dev' && md.label === 'design-chat', JSON.stringify(md));
    await p.screenshot({ path: path.join(SHOTS, '1-not-designer.png') });

    // 2. designer
    const list = ((edBefore && edBefore.editors) || []).filter((e) => e.playerId !== playerId).concat([{ playerId, label: 'design-chat' }]);
    if (edBefore) gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: '_editors' }, set: { editors: list } });
    else gs('gs_data_write', { op: 'insert', collection: 'cd_live_config', doc: { _id: '_editors', editors: list } });
    await p.click('#dz-chat-reload');
    await p.waitForSelector('#dz-chat-msgs', { timeout: 60000 });
    const nMsgs = await p.$$eval('#dz-chat-msgs .dz-chat-msg', (r) => r.length);
    check('designer: bảng tin gần nhất (≤ 50)', nMsgs > 0 && nMsgs <= 50, String(nMsgs));
    await p.fill('#dz-chat-q', '#' + tg.playerId);
    const rows = await p.$$eval('#dz-chat-msgs .dz-chat-msg', (r) => r.map((x) => x.textContent));
    check('tìm theo #id: chỉ tin của tài khoản thử', rows.length === 1 && rows[0].indexOf('design chat test ' + RUN) >= 0 && rows[0].indexOf(tg.playerId) >= 0, rows.length + ' dòng');
    await p.screenshot({ path: path.join(SHOTS, '2-search.png'), fullPage: true });
    await p.fill('#dz-chat-msgs [data-chat-reason="' + tg.playerId + '"]', 'thử cấm ' + RUN);
    await p.click('#dz-chat-msgs [data-chat-reason="' + tg.playerId + '"] ~ button[data-ban="60"]');
    await p.waitForSelector('#dz-chat-bans [data-pid="' + tg.playerId + '"]', { timeout: 30000 });
    const banTxt = await p.textContent('#dz-chat-bans [data-pid="' + tg.playerId + '"]');
    check('Cấm 1 giờ: danh sách cấm có dòng, lý do, người cấm', /còn (60 phút|1 giờ)/.test(banTxt) && banTxt.indexOf('thử cấm ' + RUN) >= 0 && banTxt.indexOf('design-chat') >= 0, banTxt.slice(0, 200));
    const m1 = await tg.ev('GCHAT_SEND', { kind: 'text', text: 'after ban ' + RUN });
    check('tài khoản bị cấm gửi: GCHAT_MUTED', m1.err === 'GCHAT_MUTED', m1.err || 'ok');
    await p.screenshot({ path: path.join(SHOTS, '3-banned.png'), fullPage: true });

    await p.click('#dz-chat-msgs [data-id="' + msgId + '"] button[data-hide]');
    await p.waitForSelector('#dz-chat-msgs .dz-chat-msg.is-hidden[data-id="' + msgId + '"]', { timeout: 30000 });
    const pl = await tg.ev('GCHAT_PULL', { since: 0 });
    check('Ẩn tin: GCHAT_PULL không còn tin ấy', !pl.err && !pl.j.msgs.some((m) => m.id === msgId), pl.err || '');
    await p.screenshot({ path: path.join(SHOTS, '4-hidden.png'), fullPage: true });
    await p.click('#dz-chat-msgs [data-id="' + msgId + '"] button[data-hide]');
    await p.waitForSelector('#dz-chat-msgs .dz-chat-msg[data-id="' + msgId + '"]:not(.is-hidden)', { timeout: 30000 });
    check('Hiện lại tin', true);

    await p.click('#dz-chat-bans button[data-unban="' + tg.playerId + '"]');
    await p.waitForSelector('#dz-chat-msgs [data-chat-reason="' + tg.playerId + '"]', { timeout: 30000 });
    const banRow = await p.$('#dz-chat-bans [data-pid="' + tg.playerId + '"]');
    check('Bỏ cấm: dòng cấm mất, nút cấm hiện lại', !banRow);
    await sleep(8500); // cooldown 8 s từ tin đầu
    const m2 = await tg.ev('GCHAT_SEND', { kind: 'quick', q: 1 });
    check('bỏ cấm thì gửi được', !m2.err, m2.err || 'ok');
    const log = gs('gs_data_query', { collection: 'cd_live_config_log', filter: { table: 'chat_mod', playerId }, limit: 20 }).docs || [];
    check('lịch sử cd_live_config_log: 4 dòng chat_mod của trang (cấm, ẩn, hiện, bỏ cấm)', log.length === 4, String(log.length));

    // 3. LIVE chưa có event
    for (const codeName of ['UNKNOWN_TYPE', 'FEATURE_NOT_CONFIGURED']) {
      const p2 = await ctx.newPage();
      await p2.route('**/rpc/**', async (route) => {
        const body = route.request().postData() || '';
        if (!/"@t":"GCHAT_MOD"/.test(body)) return route.continue();
        const id = (/"@id":(\d+)/.exec(body) || [])[1];
        await route.fulfill({ json: { '@id': Number(id), ok: false, error: { code: codeName, message: 'event GCHAT_MOD chưa có' } } });
      });
      await p2.goto(PAGE.replace('env=dev', 'env=live'));
      await p2.waitForSelector('#dz-chat-err', { timeout: 60000 });
      const t = await p2.textContent('#dz-chat-err');
      check('LIVE ' + codeName + ': báo "cần bản server kế tiếp"', /LIVE chưa có GCHAT_MOD: cần bản server kế tiếp/.test(t), t.slice(0, 160));
      if (codeName === 'UNKNOWN_TYPE') await p2.screenshot({ path: path.join(SHOTS, '5-live-not-ready.png') });
      await p2.close();
    }
  } finally {
    const cfg = doc('cd_chat_mod', 'config') || {};
    const bans = (cfg.bans || []).filter((x) => x.playerId !== tg.playerId);
    const hidden = (cfg.hidden || []).filter((x) => x !== msgId);
    if ((cfg.bans || []).length !== bans.length || (cfg.hidden || []).length !== hidden.length) {
      gs('gs_data_write', { op: 'update', collection: 'cd_chat_mod', filter: { _id: 'config' }, set: { bans, hidden } });
    }
    if (edBefore) gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: '_editors' }, set: { editors: edBefore.editors } });
    else gs('gs_data_write', { op: 'delete', collection: 'cd_live_config', filter: { _id: '_editors' } });
    if (playerId && doc('md_live_editors', playerId)) gs('gs_data_write', { op: 'delete', collection: 'md_live_editors', filter: { _id: playerId } });
    const back = doc('cd_live_config', '_editors');
    check('dọn: _editors như cũ, md_live_editors không còn dòng thử', (edBefore ? JSON.stringify(back && back.editors) === JSON.stringify(edBefore.editors) : !back) && !(playerId && doc('md_live_editors', playerId)));
    await b.close();
    srv.close();
    dev.kill();
  }
  console.log(fail ? fail + ' lỗi' : 'tất cả đạt');
  console.log('ảnh: ' + SHOTS);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
