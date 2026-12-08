/*
 * Trang design ở môi trường LIVE, chạy thật nhưng trỏ "LIVE" vào GameSpark DEV (dev-server EVENT_LIVE_TARGET=dev): trang đăng nhập
 * như một người chơi (js/gs-player.js, khoá client), đọc/ghi qua LIVE_CONFIG_*.
 *   1. người mới: hiện playerId, trang tự đăng ký (gs-design editor_request) → dòng DEV md_live_editors đúng playerId, nhãn hub,
 *      stage live; chip báo "đã đăng ký, có quyền sau lần chụp snapshot tới"
 *   2. thêm playerId vào cd_live_config/_editors với nhãn khác → nhãn _editors thắng; gỡ khỏi _editors → dòng md một mình vẫn cho
 *      quyền: sửa quests daily.pick, hộp xem lại hiện đúng ô cũ → mới, nút lưu khoá tới khi tick xác nhận, lưu xong DEV đổi; tab
 *      Lịch sử có dòng đúng người, đúng ô
 *   3. trả pick như cũ, xoá dòng md_live_editors bài thử tạo, trả _editors như cũ
 *   4. gateway giả "chưa có event" (UNKNOWN_TYPE): trang báo "LIVE chưa có bản cloudcode hỗ trợ, cần snapshot"
 *
 *   node test/design-live-env.js        (tự mở dev-server ở cổng rảnh; cần ~/.hlo-gs/credentials và D:/REPO_Meta/tools/gs.mjs)
 */
const PW = 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const GS = process.env.GS_MJS || 'D:/REPO_Meta/tools/gs.mjs';
const SHOTS = process.env.SHOTS || path.join(require('os').tmpdir(), 'design-live-env');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const K = (id, p) => `[data-k="${id}|${p}"]`;

let fail = 0;
function check(name, ok, detail) {
  if (!ok) fail++;
  console.log((ok ? '✔ ' : '✘ ') + name + (detail ? ' — ' + detail : ''));
}
function gs(tool, args) {
  const out = execFileSync(process.execPath, [GS, 'json', tool, JSON.stringify(args)], { encoding: 'utf8', timeout: 120000 });
  return JSON.parse(out.slice(out.indexOf('{')));
}
const liveDoc = (id) => gs('gs_data_query', { collection: 'cd_live_config', filter: { _id: id } }).docs[0] || null;
const mdEditors = () => gs('gs_data_query', { collection: 'md_live_editors', limit: 50 }).docs;

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const port = 18000 + Math.floor(Math.random() * 2000);
  const dev = spawn(process.execPath, [path.join(ROOT, 'supabase/functions/gs-design/dev-server.mjs')], {
    env: Object.assign({}, process.env, { PORT: String(port), EVENT_LIVE_TARGET: 'dev', ACTOR_LABEL: 'design-live-env' }), stdio: ['ignore', 'pipe', 'inherit'] });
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
  const PAGE = 'http://127.0.0.1:' + srv.address().port + '/design.html?env=live&api=' + encodeURIComponent(API);

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 'live@test', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const editorsBefore = liveDoc('_editors');
  const mdBefore = mdEditors().map((d) => d._id);
  let playerId = '';
  let pickBefore = null;
  try {
    await p.goto(PAGE);
    await p.waitForFunction(() => { const e = document.getElementById('dz-live-player'); return e && /^player_/.test(e.textContent); }, null, { timeout: 60000 });
    playerId = await p.textContent('#dz-live-player');
    const chip = await p.textContent('#dz-live-allowed');
    check('LIVE: trang đăng nhập người chơi, hiện playerId', /^player_/.test(playerId), playerId);
    check('người mới: chưa có quyền', !/^Designer:/.test(chip), chip);
    await p.waitForFunction(() => /Đã đăng ký designer \(design-live-env\), có quyền ghi LIVE sau lần chụp snapshot tới/.test((document.getElementById('dz-live-allowed') || {}).textContent || ''), null, { timeout: 30000 });
    check('trang tự đăng ký: báo có quyền sau snapshot tới', true, await p.textContent('#dz-live-allowed'));
    const row = mdEditors().find((d) => d._id === playerId);
    check('dòng DEV md_live_editors: đúng playerId, nhãn hub, stage live', !!row && row.label === 'design-live-env' && row.stage === 'live', JSON.stringify(row || null));
    const navItems = await p.$$eval('#dz-nav .dz-nav__item', (els) => els.map((e) => e.getAttribute('data-table')));
    check('LIVE chỉ hiện bảng chỉnh online + Lịch sử', navItems.indexOf('foes') < 0 && navItems.indexOf('cost_guard') < 0 && navItems.indexOf('quests') >= 0 && navItems.indexOf('history') >= 0, navItems.join(','));
    await p.screenshot({ path: path.join(SHOTS, '1-not-designer.png') });

    const list = ((editorsBefore && editorsBefore.editors) || []).concat([{ playerId, label: 'design-live-env-cd' }]);
    if (editorsBefore) gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: '_editors' }, set: { editors: list } });
    else gs('gs_data_write', { op: 'insert', collection: 'cd_live_config', doc: { _id: '_editors', editors: list } });
    // Server giữ câu trả lời md_live_editors 10 s trong cache: nạp lại trang tới khi chip khớp.
    const chipAfterReload = async (re) => {
      for (let i = 0; i < 12; i++) {
        await p.reload();
        try {
          await p.waitForFunction((src) => new RegExp(src).test((document.getElementById('dz-live-allowed') || {}).textContent || ''), re.source, { timeout: 8000 });
          return true;
        } catch (e) { /* thử lại */ }
      }
      return false;
    };
    check('có ở cả _editors và md: nhãn _editors thắng', await chipAfterReload(/^Designer: design-live-env-cd$/), await p.textContent('#dz-live-allowed'));
    if (editorsBefore) gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: '_editors' }, set: { editors: editorsBefore.editors } });
    else gs('gs_data_write', { op: 'delete', collection: 'cd_live_config', filter: { _id: '_editors' } });
    check('gỡ khỏi _editors: dòng md_live_editors một mình cho quyền', await chipAfterReload(/^Designer: design-live-env$/), await p.textContent('#dz-live-allowed'));
    const qBefore = liveDoc('quests');
    pickBefore = qBefore.rows.find((d) => d._id === 'daily').pick;

    const saveOnce = async (value) => {
      await p.click('#dz-nav [data-table="quests"]');
      await p.waitForSelector(K('daily', 'pick') + ' input');
      await p.fill(K('daily', 'pick') + ' input', String(value));
      await p.click('#btn-review');
      await p.waitForSelector('#dz-live-cells li', { timeout: 30000 });
      const cells = await p.$$eval('#dz-live-cells li', (els) => els.map((e) => e.textContent));
      const locked = await p.$eval('#btn-save', (e) => e.disabled);
      await p.check('#dz-live-confirm');
      const unlocked = await p.$eval('#btn-save', (e) => !e.disabled);
      await p.screenshot({ path: path.join(SHOTS, '2-review-' + value + '.png') });
      await p.click('#btn-save');
      await p.waitForFunction(() => /Đã lưu lên LIVE/.test(document.getElementById('dz-toasts').textContent), null, { timeout: 30000 });
      return { cells, locked, unlocked };
    };

    const up = await saveOnce(pickBefore + 1);
    check('hộp xem lại hiện đúng ô cũ → mới từ server', up.cells.length === 1 && up.cells[0] === 'daily.pick: ' + pickBefore + ' → ' + (pickBefore + 1), up.cells.join(' | '));
    check('nút lưu LIVE khoá tới khi tick xác nhận', up.locked && up.unlocked, JSON.stringify({ locked: up.locked, unlocked: up.unlocked }));
    const qAfter = liveDoc('quests');
    check('lưu thật: cd_live_config/quests daily.pick = ' + (pickBefore + 1), qAfter.rows.find((d) => d._id === 'daily').pick === pickBefore + 1, 'pick ' + qAfter.rows.find((d) => d._id === 'daily').pick);

    await p.click('#dz-nav [data-table="history"]');
    await p.waitForSelector('#dz-hist .dz-hist-row', { timeout: 30000 });
    const top = await p.$eval('#dz-hist .dz-hist-row', (e) => e.textContent);
    check('tab Lịch sử: dòng trên cùng đúng người và ô cũ → mới', top.indexOf(playerId) >= 0 && top.indexOf('design-live-env') >= 0 && top.indexOf('daily.pick: ' + pickBefore + ' → ' + (pickBefore + 1)) >= 0, top.slice(0, 200));
    const pageLbl = await p.textContent('#dz-hist-page');
    check('tab Lịch sử có phân trang: Trang 1, khoảng giờ của trang', /^Trang 1 · \d+ dòng · từ /.test(pageLbl) && await p.$eval('#dz-hist-prev', (e) => e.disabled), pageLbl);
    await p.selectOption('#dz-hist-table', 'modes');
    await p.waitForFunction(() => !document.querySelector('.dz-loading'), null, { timeout: 30000 });
    const modesRows = await p.$$eval('#dz-hist .dz-hist-row', (els) => els.map((e) => e.textContent));
    check('lọc theo bảng modes: không có dòng quests', modesRows.every((t) => t.indexOf('daily.pick') < 0), modesRows.length + ' dòng');
    await p.screenshot({ path: path.join(SHOTS, '3-history.png'), fullPage: true });

    await saveOnce(pickBefore);
    check('trả pick như cũ', liveDoc('quests').rows.find((d) => d._id === 'daily').pick === pickBefore, 'pick ' + pickBefore);
    pickBefore = null;


    // 5. Đưa lên LIVE (LIVE trỏ vào DEV): trang ở môi trường DEV, đọc LIVE qua cổng thật nhưng câu trả lời LIVE_CONFIG_GET bị sửa daily.pick
    //    (+1) để có một dòng lệch. Dòng được tick là daily; bản gộp gửi đi = bản LIVE đã đọc với daily thay bằng bản DEV, nên sau khi ghi
    //    cd_live_config/quests y nguyên trước đó (không đổi dữ liệu thật). Chỉ kiểm đường ghi LIVE_CONFIG_SET thật chạy được.
    {
      const qSnap = JSON.stringify(liveDoc('quests').rows);
      const p2 = await ctx.newPage();
      p2.on('pageerror', (e) => errs.push('p2 ' + e.message));
      let sets = 0;
      await p2.route('**/rpc/**', async (route) => {
        const body = route.request().postData() || '';
        if (/"@t":"LIVE_CONFIG_SET"/.test(body)) sets++;
        if (!/"@t":"LIVE_CONFIG_GET"/.test(body) || !/"table":"\*"/.test(body)) return route.continue();
        const res = await route.fetch();
        const j = await res.json();
        const t = JSON.parse(j.tableJson);
        t.tables.quests.docs.find((d) => d._id === 'daily').pick += 1;
        j.tableJson = JSON.stringify(t);
        await route.fulfill({ response: res, json: j });
      });
      await p2.goto(PAGE.replace('env=live', 'env=dev'));
      await p2.waitForSelector('#dz-nav [data-table="quests"]');
      await p2.waitForFunction(() => /Trên GameSpark/.test(document.querySelector('#dz-nav [data-table="quests"]').textContent), null, { timeout: 60000 });
      await p2.click('#dz-nav [data-table="quests"]');
      await p2.waitForSelector('#btn-deploy');
      await p2.click('#btn-deploy');
      await p2.waitForSelector('#dz-deploy-rows .dz-deploy__row', { timeout: 60000 });
      const rows = await p2.$$eval('.dz-deploy__row', (els) => els.map((e) => e.querySelector('input').getAttribute('data-deploy') + ':' + e.querySelector('input').checked));
      check('Đưa lên LIVE: dòng lệch quests|daily hiện, không tick sẵn', rows.join(',') === 'quests|daily:false', rows.join(','));
      await p2.check('[data-deploy="quests|daily"]');
      await p2.check('#dz-deploy-confirm');
      await p2.screenshot({ path: path.join(SHOTS, '5-deploy.png') });
      await p2.click('#btn-deploy-go');
      await p2.waitForSelector('#dz-deploy-result li', { timeout: 60000 });
      await p2.waitForFunction(() => /Đã đưa lên LIVE|LIVE|✘/.test(document.getElementById('dz-deploy-status').textContent) && !document.getElementById('btn-deploy-close').disabled, null, { timeout: 60000 });
      const st = await p2.textContent('#dz-deploy-status');
      check('Đưa lên LIVE: LIVE_CONFIG_SET thật được gọi một lần và thành công', sets === 1 && /^Đã đưa lên LIVE/.test(st), 'sets ' + sets + ' · ' + st);
      check('dữ liệu cd_live_config/quests y nguyên sau khi đưa (bản gộp = bản DEV)', JSON.stringify(liveDoc('quests').rows) === qSnap, '');
      await p2.close();
    }

    // 5b. Đưa lên STAGING một lần (chọn tất cả). Câu trả lời LIVE_CONFIG_GET bị sửa: thiếu nhóm stage_rules.camera, thiếu dòng quests
    //     daily, thiếu dòng test_campaign của thư. "Chọn tất cả" tick camera + daily, bỏ test_campaign; bản gộp = bản DEV nên dữ liệu
    //     y nguyên sau khi ghi. (Dev-server trỏ "LIVE" vào DEV nên STAGING cũng đi DEV: chỉ kiểm đường của trang.)
    {
      const qSnap = JSON.stringify(liveDoc('quests').rows), srSnap = JSON.stringify(liveDoc('stage_rules').fields);
      const p3 = await ctx.newPage();
      p3.on('pageerror', (e) => errs.push('p3 ' + e.message));
      const setTables = [];
      await p3.route('**/rpc/**', async (route) => {
        const body = route.request().postData() || '';
        const m = /"@t":"LIVE_CONFIG_SET".*?"table":"([a-z_]+)"/.exec(body);
        if (m) setTables.push(m[1] + (/"dryRun":false/.test(body) ? '' : '?'));
        if (!/"@t":"LIVE_CONFIG_GET"/.test(body) || !/"table":"\*"/.test(body)) return route.continue();
        const res = await route.fetch();
        const j = await res.json();
        const t = JSON.parse(j.tableJson);
        delete t.tables.stage_rules.docs.find((d) => d._id === 'default').camera;
        t.tables.quests.docs = t.tables.quests.docs.filter((d) => d._id !== 'daily');
        if (t.tables.mail_campaigns) t.tables.mail_campaigns.docs = t.tables.mail_campaigns.docs.filter((d) => d._id !== 'test_campaign');
        j.tableJson = JSON.stringify(t);
        await route.fulfill({ response: res, json: j });
      });
      await p3.goto(PAGE.replace('env=live', 'env=dev'));
      await p3.waitForSelector('#dz-nav [data-table="modes"]');
      await p3.waitForFunction(() => /Trên GameSpark/.test(document.querySelector('#dz-nav [data-table="modes"]').textContent), null, { timeout: 60000 });
      await p3.click('#dz-nav [data-table="modes"]');
      await p3.waitForSelector('#btn-deploy-staging');
      check('nút trên đầu trang: Đưa DEV lên STAGING / LIVE', await p3.isVisible('#btn-deploy-top-staging') && await p3.isVisible('#btn-deploy-top-live'), '');
      await p3.click('#btn-deploy-top-staging');
      await p3.waitForSelector('#dz-deploy-rows .dz-deploy__row', { timeout: 60000 });
      const title = await p3.textContent('#dz-dialog-title');
      const before = await p3.$$eval('.dz-deploy__row input', (els) => els.filter((e) => e.checked).length);
      await p3.check('#dz-deploy-all');
      const rows = await p3.$$eval('.dz-deploy__row input', (els) => els.map((e) => e.getAttribute('data-deploy') + ':' + e.checked).sort());
      check('STAGING: tiêu đề hộp và không dòng nào tick sẵn ở bảng khác', title === 'Đưa lên STAGING' && before === 0, title + ' · tick sẵn ' + before);
      const want = ['quests|daily:true', 'stage_rules|camera:true'].concat(rows.some((r) => r.startsWith('mail_campaigns|test_campaign')) ? ['mail_campaigns|test_campaign:false'] : []).sort();
      check('Chọn tất cả: tick daily + nhóm camera, bỏ dòng test', JSON.stringify(rows) === JSON.stringify(want), rows.join(','));
      // STAGING là một người chơi riêng của trang (thiết bị riêng trong localStorage): thêm vào _editors như chủ dự án làm trên staging.
      const stgId = await p3.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/-staging$/.test(k)) return JSON.parse(localStorage.getItem(k)).playerId; } return ''; });
      const curDoc = liveDoc('_editors');
      const stgList = ((curDoc && curDoc.editors) || []).concat([{ playerId: stgId, label: 'design-live-env-staging' }]);
      if (curDoc) gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: '_editors' }, set: { editors: stgList } });
      else gs('gs_data_write', { op: 'insert', collection: 'cd_live_config', doc: { _id: '_editors', editors: stgList } });
      check('STAGING đăng nhập người chơi riêng (khác LIVE)', /^player_/.test(stgId), stgId);
      await p3.check('#dz-deploy-confirm');
      await p3.screenshot({ path: path.join(SHOTS, '5b-deploy-staging.png') });
      await p3.click('#btn-deploy-go');
      await p3.waitForFunction(() => !/Đang ghi/.test(document.getElementById('dz-deploy-status').textContent) && !document.getElementById('btn-deploy-close').disabled, null, { timeout: 90000 });
      const st = await p3.textContent('#dz-deploy-status');
      check('STAGING: ghi thật quests + stage_rules, mỗi bảng một lần', /^Đã đưa lên STAGING \(2 bảng\)/.test(st) && JSON.stringify(setTables.sort()) === JSON.stringify(['quests', 'stage_rules']), setTables.join(',') + ' · ' + st);
      check('dữ liệu quests + stage_rules y nguyên sau khi đưa (bản gộp = bản DEV)', JSON.stringify(liveDoc('quests').rows) === qSnap && JSON.stringify(liveDoc('stage_rules').fields) === srSnap, '');
      await p3.close();
    }

    // 5c. Hộp "Đưa lên" đọc lại DEV mỗi lần mở, không nhớ bản lúc nạp trang; không tick sẵn gì; dòng xoá ô cần tick riêng, dòng test
    //     (kể cả bao_p2test) và skin tắt bị "Chọn tất cả" bỏ qua. Chỉ ghi DEV (daily.pick +1 rồi trả lại); không bấm nút ghi.
    {
      const qNow = liveDoc('quests');
      const origPick = qNow.rows.find((d) => d._id === 'daily').pick;
      const p4 = await ctx.newPage();
      p4.on('pageerror', (e) => errs.push('p4 ' + e.message));
      let injectDev = false;
      const p4route = async (route) => {
        const body = route.request().postData() || '';
        const isRpc = /"@t":"LIVE_CONFIG_GET"/.test(body) && /"table":"\*"/.test(body);
        const isHubList = !/"@t"/.test(body) && /"action":"list"/.test(body);
        if (!isRpc && !isHubList) return route.continue();
        const res = await route.fetch();
        const j = await res.json();
        if (isRpc) {
          // "STAGING" như thấy trong lúc này: daily.pick về giá trị cũ, có thêm ô zz_extra mà DEV không có.
          const t = JSON.parse(j.tableJson);
          const d = t.tables.quests.docs.find((x) => x._id === 'daily');
          d.pick = origPick; d.zz_extra = 7;
          j.tableJson = JSON.stringify(t);
        } else if (injectDev && j.tables) {
          j.tables.quests.docs.push({ _id: 'bao_p2test', pick: 1 });
          if (j.tables.skins && j.tables.skins.exists) j.tables.skins.docs.push({ _id: 'zz_off', name: 'Skin Off', on: false });
        }
        await route.fulfill({ response: res, json: j });
      };
      await p4.route('**/rpc/**', p4route);
      await p4.route(API, p4route);
      await p4.route(API + '/**', p4route);
      await p4.goto(PAGE.replace('env=live', 'env=dev') + '&poll=99999999');
      await p4.waitForSelector('#dz-nav [data-table="quests"]');
      await p4.waitForFunction(() => /Trên GameSpark/.test(document.querySelector('#dz-nav [data-table="quests"]').textContent), null, { timeout: 60000 });
      await p4.click('#dz-nav [data-table="quests"]');
      await p4.waitForSelector('#btn-deploy-top-staging');
      // DEV đổi SAU khi trang nạp xong.
      pickBefore = origPick;
      const qs = liveDoc('quests').rows;
      qs.find((d) => d._id === 'daily').pick = origPick + 1;
      gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: 'quests' }, set: { rows: qs } });
      injectDev = true;
      await p4.click('#btn-deploy-top-staging');
      await p4.waitForSelector('#dz-deploy-rows .dz-deploy__row', { timeout: 60000 });
      const R = (k) => '[data-row="' + k + '"]';
      const nTicked = () => p4.$$eval('#dz-deploy-rows input[data-deploy]', (els) => els.filter((e) => e.checked).length);
      const btnN = async () => { const m = /^Đưa (\d+) dòng/.exec(await p4.textContent('#btn-deploy-go')); return m ? +m[1] : 0; };
      check('hộp mở: không dòng nào tick sẵn', (await nTicked()) === 0, '');
      const dailyTxt = await p4.textContent(R('quests|daily'), { timeout: 5000 }).catch(async () => 'MISSING ' + (await p4.textContent('#dz-deploy-status')));
      check('DEV đổi sau khi nạp trang: hộp vẫn thấy (pick ' + origPick + ' → ' + (origPick + 1) + ')', dailyTxt.indexOf('STAGING hiện: ' + origPick + ' → sau khi đưa: ' + (origPick + 1)) >= 0 || new RegExp('STAGING hiện: ' + origPick + '[^→]*→ sau khi đưa: ' + (origPick + 1)).test(dailyTxt), dailyTxt.slice(0, 200));
      check('ô DEV không có: "sẽ XOÁ trên STAGING: zz_extra (đang 7)"', /sẽ XOÁ trên STAGING: [^(]*(zz_extra)?[^(]*\(đang 7\)/.test(dailyTxt) && await p4.$eval(R('quests|daily') + ' .dz-deploy__cells .is-danger', (e) => !!e), dailyTxt.slice(0, 200));
      check('dòng xoá ô: ô tick khoá tới khi tick xác nhận riêng', await p4.$eval(R('quests|daily') + ' input[data-deploy]', (e) => e.disabled), '');
      const testTxt = await p4.textContent(R('quests|bao_p2test'));
      check('bao_p2test hiện kèm nhãn "dòng test"', /dòng test/.test(testTxt), testTxt.slice(0, 120));
      const revTxt = await p4.textContent('[data-table="quests"] .dz-deploy__rev');
      check('mỗi bảng ghi bản DEV và rev STAGING', /^DEV bản \S+ · STAGING rev \d+$/.test(revTxt), revTxt);
      const sameTxt = await p4.textContent('#dz-deploy-same');
      check('bảng giống nhau gộp một dòng cuối', /^Giống nhau: /.test(sameTxt), sameTxt.slice(0, 120));
      const h3 = await p4.textContent('[data-table="quests"] h3');
      check('tiêu đề bảng: Tên hiển thị (khoá bảng)', / \(quests\)/.test(h3) && h3.indexOf('quests') > 0, h3);
      await p4.check('#dz-deploy-all');
      const tickedSet = await p4.$$eval('#dz-deploy-rows input[data-deploy]', (els) => els.filter((e) => e.checked).map((e) => e.getAttribute('data-deploy')));
      check('Chọn tất cả bỏ dòng test + dòng xoá ô', tickedSet.indexOf('quests|bao_p2test') < 0 && tickedSet.indexOf('quests|daily') < 0, tickedSet.join(','));
      if (await p4.$(R('skins|zz_off'))) {
        check('skin on:false bị Chọn tất cả bỏ qua', tickedSet.indexOf('skins|zz_off') < 0 && /skin đang TẮT/.test(await p4.textContent(R('skins|zz_off'))), '');
      }
      await p4.check('#dz-deploy-confirm');
      check('số trên nút = số dòng đang tick', (await btnN()) === tickedSet.length, (await p4.textContent('#btn-deploy-go')) + ' vs ' + tickedSet.length);
      await p4.check('[data-ack="quests|daily"]');
      await p4.check('[data-deploy="quests|daily"]');
      check('tick xác nhận riêng rồi mới tick được dòng xoá; nút đếm thêm 1', (await btnN()) === tickedSet.length + 1, await p4.textContent('#btn-deploy-go'));
      await p4.uncheck('[data-ack="quests|daily"]');
      check('bỏ tick xác nhận thì dòng xoá tự bỏ tick', !(await p4.isChecked('[data-deploy="quests|daily"]')) && (await btnN()) === tickedSet.length, '');
      const confTxt = await p4.textContent('.dz-deploy__confirm');
      check('chữ xác nhận STAGING: chỉ áp cho staging, LIVE không nhận', /chỉ áp cho staging; khi phát hành, LIVE không nhận các dòng này — phải đưa DEV lên LIVE riêng/.test(confTxt) && !/đưa staging lên LIVE thì đi theo/.test(confTxt), confTxt.slice(-140));
      await p4.screenshot({ path: path.join(SHOTS, '5c-deploy-guard.png') });
      await p4.close();
      qs.find((d) => d._id === 'daily').pick = origPick;
      gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: 'quests' }, set: { rows: qs } });
      pickBefore = null;
      check('DEV daily.pick trả như cũ', liveDoc('quests').rows.find((d) => d._id === 'daily').pick === origPick, '');
    }

    // LIVE chưa snapshot: gateway trả UNKNOWN_TYPE cho LIVE_CONFIG_*
    await p.route('**/rpc/**', async (route) => {
      const body = route.request().postData() || '';
      if (/"@t":"LIVE_CONFIG_/.test(body)) {
        await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ ok: false, error: { code: 'UNKNOWN_TYPE', message: 'không có lệnh LIVE_CONFIG_GET' } }) });
      } else await route.continue();
    });
    await p.reload();
    await p.waitForFunction(() => !document.getElementById('dz-banner').hidden, null, { timeout: 30000 });
    const banner = await p.textContent('#dz-banner');
    check('LIVE chưa có event: báo cần snapshot', /LIVE chưa có bản cloudcode hỗ trợ, cần snapshot/.test(banner), banner);
    await p.screenshot({ path: path.join(SHOTS, '4-no-event.png') });
    check('không có lỗi trang', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) {
    let dbg = ''; try { dbg = ' | dialog: ' + (await p.textContent('#dz-dialog')).slice(0, 400); } catch (x) { /* no dialog */ }
    check('chạy hết bài', false, e.message.split(String.fromCharCode(10))[0] + dbg);
  } finally {
    if (pickBefore !== null) {
      const q = liveDoc('quests');
      q.rows.find((d) => d._id === 'daily').pick = pickBefore;
      gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: 'quests' }, set: { rows: q.rows } });
    }
    if (editorsBefore) gs('gs_data_write', { op: 'update', collection: 'cd_live_config', filter: { _id: '_editors' }, set: { editors: editorsBefore.editors } });
    else if (liveDoc('_editors')) gs('gs_data_write', { op: 'delete', collection: 'cd_live_config', filter: { _id: '_editors' } });
    for (const d of mdEditors()) if (mdBefore.indexOf(d._id) < 0) gs('gs_data_write', { op: 'delete', collection: 'md_live_editors', filter: { _id: d._id } });
    const mdAfter = mdEditors().map((d) => d._id);
    check('trả md_live_editors như cũ (' + mdBefore.length + ' dòng)', JSON.stringify(mdAfter.sort()) === JSON.stringify(mdBefore.slice().sort()), mdAfter.join(','));
    await b.close(); srv.close(); dev.kill();
  }
  console.log('  ảnh: ' + SHOTS);
  console.log(fail ? 'KHÔNG ĐẠT' : 'ĐẠT');
  process.exit(fail ? 1 : 0);
})();
