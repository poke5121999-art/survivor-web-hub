/*
 * Bộ kiểm cho trang sửa thông số game (design.html).
 * Chạy qua HTTP thật, với một proxy GIẢ trong tiến trình thực hiện đúng hợp đồng
 * list/get/save trên các bảng nằm trong bộ nhớ (chỉ quests có sẵn, 29 bảng còn lại "chưa dán").
 * Nhãn (data/design-labels.js) được thay bằng bản cố định ở dưới để phép đo không đổi theo file nhãn thật.
 */
// PW / SHOTS / PW_CHANNEL / META (repo-meta checkout) override the author's machine paths (PW_CHANNEL=chrome runs playwright-core on installed Chrome).
const PW = process.env.PW || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || 'C:/Users/tamph/AppData/Local/Temp/claude/D--REPO-Meta/e97f08e7-4c36-4a2b-a58d-a5dc29bf4f23/scratchpad/shots';
const MIME = { '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const KNOWN = ['wallet_start', 'crew', 'tactics', 'upgrade', 'passives', 'gacha_banners', 'gacha_rules', 'shop_packs',
  'shop_rules', 'shop_exchange', 'loadout', 'quests', 'maps', 'run_reward', 'stage_houses', 'stage_theme_houses', 'stage_rules',
  'extract_quota', 'loot_cap', 'loot_sizes', 'loot_materials', 'loot_items', 'safes_chests', 'station_upgrades',
  'station_gear', 'station_healthpacks', 'station_vehicles', 'station_rules', 'gacha_wheel', 'foes', 'run_timers', 'modes', 'pvp_maps', 'skins', 'endless_rules', 'weapon_upgrade', 'upgrade_v2'];

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/design-defaults.js'), 'utf8'), sandbox);
const DEFAULTS = sandbox.window.DESIGN_DEFAULTS.tables;

// Cost guard copy is checked as shipped, so it comes from the real label file.
const realLabels = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data/design-labels.js'), 'utf8'), realLabels);

const LABELS_JS = 'window.DESIGN_LABELS = ' + JSON.stringify({
  feedback_link: realLabels.window.DESIGN_LABELS.feedback_link, starter_packs: realLabels.window.DESIGN_LABELS.starter_packs, history: realLabels.window.DESIGN_LABELS.history,
  shop_rules: realLabels.window.DESIGN_LABELS.shop_rules,
  quests: { title: 'Nhiệm vụ', blurb: 'Nhiệm vụ ngày.', effect: 'Từ lần gọi API kế tiếp.', expand: true,
    fields: { pick: { label: 'Số nhiệm vụ mỗi ngày', int: true, min: 1, unit: 'nhiệm vụ' },
      list: { label: 'Danh sách nhiệm vụ', cols: ['id', 'text', 'metric', 'need', 'reward.gold', 'reward.gem', 'reward.ticketX'],
        add: { button: '+ Thêm nhiệm vụ', idPrefix: { daily: 'd_', weekly: 'w_', ach: 'a_' }, item: { text: '', metric: 'runs', need: 1, reward: { gold: 100 } } } },
      'list.*.id': { label: 'Mã', re: '^[a-z0-9_]{1,40}$', unique: true, invalid: 'Mã sai dạng.' },
      'list.*.text': { label: 'Mô tả', re: '[^ ]', invalid: 'Nhập chữ người chơi thấy.' },
      'list.*.metric': { label: 'Đếm theo', choicesBy: realLabels.window.DESIGN_LABELS.quests.fields['list.*.metric'].choicesBy },
      'list.*.need': { label: 'Cần đạt', int: true, min: 1 },
      'list.*.reward.gold': { label: 'Thưởng vàng', unit: 'vàng', int: true, optional: true },
      'list.*.reward.gem': { label: 'Thưởng gem', int: true, optional: true },
      'list.*.reward.ticketX': { label: 'Vé', int: true, optional: true } } },
  gacha_banners: { title: 'Banner quay', rowLabels: { char: 'Banner nhân vật' },
    fields: { rate5: { label: 'Tỉ lệ 5★', pct: true, min: 0, max: 1, help: '0.006 = 0,6%' },
      weights: realLabels.window.DESIGN_LABELS.gacha_banners.fields.weights,
      'weights.*': realLabels.window.DESIGN_LABELS.gacha_banners.fields['weights.*'] } },
  stage_houses: { title: 'Các nhà trong ải', rowTitle: 'name',
    sections: [
      { title: 'Theme (xáo ngẫu nhiên mỗi ca)', rowTitle: 'name',
        noteWhen: { table: 'stage_rules', field: 'shuffleThemes', true: 'NOTE-BẬT', false: 'NOTE-TẮT' },
        fields: ['name', 'houseStyle', 'loot', 'materials', 'giaTriMul', 'ownFoes', 'boss', 'bossFromHouse'] }],
    fields: { name: { label: 'Tên nhà' } } },
  // Real labels: 10 sections, each filtered by `rows` to one theme's "<t>-1".."<t>-5".
  stage_theme_houses: realLabels.window.DESIGN_LABELS.stage_theme_houses,
  wallet_start: { title: 'Gói khởi đầu', blurb: 'Tài khoản mới nhận gì khi vào game lần đầu.', effect: 'Chỉ áp cho tài khoản tạo SAU khi lưu.',
    fields: { gold: { label: 'Vàng', unit: 'vàng', int: true, min: 0, help: 'Số vàng tài khoản mới có sẵn.' },
      gem: { label: 'Gem', unit: 'gem', int: true, min: 0 },
      mateTactics: { label: 'Chiến thuật 4 ô đồng đội', items: ['Ô 1', 'Ô 2', 'Ô 3', 'Ô 4'] } } },
  crew: { title: 'Nhân vật', blurb: 'Chỉ số từng nhân vật.', effect: 'Từ ca kế tiếp.', rowTitle: 'name',
    fields: { name: { label: 'Tên' }, hp: { label: 'Máu', int: true, min: 1 }, atk: { label: 'Sát thương', min: 0 },
      spd: { label: 'Tốc độ', min: 0 }, carry: { label: 'Sức mang', int: true }, 'skill.cd': { label: 'Hồi chiêu', unit: 'giây' } } },
  upgrade: realLabels.window.DESIGN_LABELS.upgrade,
  cost_guard: realLabels.window.DESIGN_LABELS.cost_guard,
  client_gate: realLabels.window.DESIGN_LABELS.client_gate,
  modes: realLabels.window.DESIGN_LABELS.modes,
  pvp_maps: realLabels.window.DESIGN_LABELS.pvp_maps,
  stage_rules: realLabels.window.DESIGN_LABELS.stage_rules,
  endless_rules: realLabels.window.DESIGN_LABELS.endless_rules,
  weapon_upgrade: realLabels.window.DESIGN_LABELS.weapon_upgrade,
  upgrade_v2: realLabels.window.DESIGN_LABELS.upgrade_v2,
}) + ';';

function hashDocs(docs) {
  const sortKeys = v => Array.isArray(v) ? v.map(sortKeys)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
  const sorted = docs.slice().sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0)).map(sortKeys);
  return crypto.createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
}

const fake = {
  // As on DEV: md_shop_rules pasted before the game read feedbackUrl (nor the starter hero switches, filled from design-defaults).
  tables: { shop_rules: [{ _id: 'default', paidGemToGem: 1 }], quests: JSON.parse(fs.readFileSync(path.join(process.env.META || 'D:/REPO_Meta', 'gamespark-config/quests.json'), 'utf8')),
    stage_houses: JSON.parse(JSON.stringify(DEFAULTS.stage_houses)),
    stage_theme_houses: JSON.parse(JSON.stringify(DEFAULTS.stage_theme_houses)), stage_rules: JSON.parse(JSON.stringify(DEFAULTS.stage_rules)),
    endless_rules: JSON.parse(JSON.stringify(DEFAULTS.endless_rules)),
    // As on DEV before fake online: pvp has neither fakeOnline nor fake.
    modes: [{ _id: 'coop', open: true }, { _id: 'pvp', open: false, unlockRuns: 2 }, { _id: 'endless_solo', open: true }, { _id: 'endless_coop', open: false }] },
  saves: [],
  guardSaves: [],
  guardReject: null,
  month: new Date().toISOString().slice(0, 7),
  guardRows: [
    { _id: 'relay', capUsd: 50, forceClosed: false, perGiB: 0.16, freeGiBPerCcu: 3, freeGiBCap: 150, perCcu: 0.16, freeCcu: 50, overheadBytes: 40, bytesFactor: 1 },
    { _id: 'vivox', capUsd: 0, forceClosed: false, reserve: 250, freePcu: 5000, stepPcu: 5000, perStep: 2000 }],
  guardMeters: {},
  // Client gate: null = no doc on GameSpark yet. gate_save runs the proxy's own checkGateDoc (loaded below).
  gateDoc: null,
  gateSaves: [],
  gateReject: null,
  checkGate: null,
  gateOff: null,
  hubBuild: null,
  // As a gs-design deployed before a table was added to KNOWN: list leaves it out.
  unlisted: [],
  gateView() { return { ok: true, exists: !!this.gateDoc, doc: JSON.parse(JSON.stringify(this.gateDoc || this.gateOff)) }; },
  guardView() { return { ok: true, rows: this.guardRows, meters: this.guardMeters, month: this.month }; },
  view(n) { const d = this.tables[n]; return { exists: !!d, docs: d || [], hash: hashDocs(d || []) }; },
  mutate(n, fn) { fn(this.tables[n]); },
  handle(body, auth) {
    if (auth !== 'Bearer tok') return [401, { ok: false, error: { code: 'UNAUTHENTICATED', message: 'token sai' } }];
    if (body.action === 'list') {
      const tables = {}; KNOWN.filter(n => !this.unlisted.includes(n)).forEach(n => { tables[n] = this.view(n); });
      return [200, { ok: true, project: 'repo-2d-topdown', env: 'dev', tables }];
    }
    if (body.action === 'guard') return [200, this.guardView()];
    if (body.action === 'gate') return [200, this.gateView()];
    if (body.action === 'gate_save') {
      this.gateSaves.push(body);
      const bad = this.gateReject || this.checkGate(body.doc);
      if (bad) return [400, { ok: false, error: { code: 'INVALID', message: bad } }];
      this.gateDoc = JSON.parse(JSON.stringify(body.doc));
      return [200, this.gateView()];
    }
    if (body.action === 'guard_save') {
      this.guardSaves.push(body);
      if (this.guardReject) return [400, { ok: false, error: { code: 'INVALID', message: this.guardReject } }];
      const i = this.guardRows.findIndex(r => r._id === body.doc._id);
      if (i >= 0) this.guardRows[i] = body.doc; else this.guardRows.push(body.doc);
      return [200, this.guardView()];
    }
    if (!KNOWN.includes(body.table)) return [400, { ok: false, error: { code: 'INVALID', message: 'bảng lạ' } }];
    if (body.action === 'get') return [200, Object.assign({ ok: true, table: body.table }, this.view(body.table))];
    if (body.action === 'save') {
      this.saves.push(body);
      const cur = this.view(body.table);
      if (cur.hash !== body.baseHash) {
        return [409, { ok: false, error: { code: 'CONFLICT', message: 'Bảng vừa được sửa ở nơi khác.' }, current: cur }];
      }
      const byId = {}; cur.docs.forEach(d => { byId[d._id] = hashDocs([d]); });
      const counts = { insert: 0, update: 0, delete: 0, unchanged: 0 };
      body.docs.forEach(d => { if (!(d._id in byId)) counts.insert++; else if (byId[d._id] === hashDocs([d])) counts.unchanged++; else counts.update++; });
      cur.docs.forEach(d => { if (!body.docs.some(x => x._id === d._id)) counts.delete++; });
      if (!body.dryRun) this.tables[body.table] = JSON.parse(JSON.stringify(body.docs));
      return [200, { ok: true, applied: !body.dryRun, dryRun: !!body.dryRun, changes: [], counts, hash: this.view(body.table).hash }];
    }
    return [400, { ok: false, error: { code: 'INVALID', message: 'action lạ' } }];
  },
};

let pass = 0, fail = 0;
const out = [];
function check(name, ok, detail) {
  if (ok) { pass++; out.push('  ✔ ' + name + (detail ? '  — ' + detail : '')); }
  else { fail++; out.push('  ✘ ' + name + (detail ? '  — ' + detail : '')); }
}

function serve(port) {
  return new Promise(res => {
    const srv = http.createServer((req, rs) => {
      const u = decodeURIComponent(req.url.split('?')[0]);
      if (u === '/gs' && req.method === 'POST') {
        let b = ''; req.on('data', c => b += c);
        req.on('end', () => {
          const [st, j] = fake.handle(JSON.parse(b), req.headers.authorization);
          rs.writeHead(st, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify(j));
        });
        return;
      }
      if (u === '/games/repo2d-unity/version.json') {
        if (fake.hubBuild == null) { rs.writeHead(404); rs.end('no'); return; }
        rs.writeHead(200, { 'Content-Type': 'application/json' }); rs.end(JSON.stringify({ build: fake.hubBuild })); return;
      }
      if (u === '/data/design-labels.js') { rs.writeHead(200, { 'Content-Type': 'text/javascript' }); rs.end(LABELS_JS); return; }
      fs.readFile(path.join(ROOT, u === '/' ? '/index.html' : u), (e, b) => {
        if (e) { rs.writeHead(404); rs.end('no'); return; }
        rs.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream' }); rs.end(b);
      });
    });
    srv.listen(port, "127.0.0.1", () => res(srv));
  });
}

const K = (id, p) => `[data-k="${id}|${p}"]`;

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const core = await import(require('url').pathToFileURL(path.join(ROOT, 'supabase/functions/gs-design/core.js')).href);
  fake.checkGate = core.checkGateDoc;
  fake.gateOff = core.GATE_OFF;
  const srv = await serve(0);
  const BASE = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  // Fixed zone so the maintenance end time converts the same on every machine (UTC+7, no DST).
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Ho_Chi_Minh' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 't@x', accessToken: 'tok',
      refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  let dialogNo = false;
  const dialogs = [];
  p.on('dialog', d => { dialogs.push(d.message()); return dialogNo ? d.dismiss() : d.accept(); });

  const open = async n => { await p.click(`#dz-nav [data-table="${n}"]`); await p.waitForSelector('.dz-pane__head'); };
  const txt = sel => p.$eval(sel, e => e.textContent.trim());
  const dryDone = () => p.waitForFunction(() => /GameSpark báo/.test(document.getElementById('dz-dry').textContent));
  const barGone = () => p.waitForFunction(() => /^Chưa sửa gì/.test(document.getElementById('dz-bar-count').textContent));

  await p.goto(BASE + '/design.html?api=/gs&poll=300');
  await p.waitForSelector('#dz-nav .dz-chip--live');
  const items = await p.$$eval('#dz-nav .dz-nav__item', els => els.length);
  const chipQ = await txt('#dz-nav [data-table="quests"] .dz-chip');
  const chipF = await txt('#dz-nav [data-table="foes"] .dz-chip');
  check('sidebar liệt kê 43 bảng + tab Link trang góp ý + tab Gói tân thủ + mục Chi phí dịch vụ + mục Phát hành & bảo trì + Lịch sử', items === 48 &&
    (await txt('#dz-nav [data-table="cost_guard"]')) === 'Chi phí dịch vụ' &&
    (await txt('#dz-nav [data-table="history"]')) === 'Lịch sử chỉnh sửa' &&
    (await txt('#dz-nav [data-table="client_gate"]')) === 'Phát hành & bảo trì', String(items));
  check('quests là "Trên GameSpark"', chipQ === 'Trên GameSpark', chipQ);
  check('foes là "Chưa dán · số gốc"', chipF === 'Chưa dán · số gốc', chipF);

  // 1) sửa quests daily pick 5 -> 4
  await open('quests');
  const idleBar = await p.$eval('#dz-bar', e => ({ hidden: e.hidden, txt: document.getElementById('dz-bar-count').textContent,
    dis: document.getElementById('btn-review').disabled, title: document.getElementById('btn-review').title,
    discard: document.getElementById('btn-discard').hidden }));
  check('quests chưa sửa: thanh hiện, nút lưu disabled có title, nút huỷ ẩn', !idleBar.hidden && /^Chưa sửa gì/.test(idleBar.txt) &&
    idleBar.dis && /Sửa ít nhất một ô/.test(idleBar.title) && idleBar.discard, JSON.stringify(idleBar));
  const origDocs = JSON.parse(JSON.stringify(fake.tables.quests));
  const origHash = hashDocs(origDocs);
  await p.fill(K('daily', 'pick') + ' input', '4');
  const bar = await txt('#dz-bar-count');
  const old = await txt(K('daily', 'pick') + ' .dz-cell__old');
  check('sửa pick 5→4 hiện "1 thay đổi"', bar === '1 thay đổi', bar);
  check('ô đổi hiện "trước: 5"', /^trước: 5/.test(old), old);

  // 2) hộp xem lại + dry-run
  await p.click('#btn-review');
  await dryDone();
  const chg = await txt('#dz-changes'), dry = await txt('#dz-dry');
  check('hộp xem lại nêu thay đổi bằng lời', /Số nhiệm vụ mỗi ngày: 5 nhiệm vụ → 4 nhiệm vụ/.test(chg), chg);
  check('hộp xem lại hiện số đếm dry-run của fake', /sửa 1/.test(dry) && /giữ nguyên 2/.test(dry), dry);

  // 3) lưu
  await p.click('#btn-save');
  await barGone();
  const sv = fake.saves[fake.saves.length - 1];
  const expect = JSON.parse(JSON.stringify(origDocs)); expect.find(d => d._id === 'daily').pick = 4;
  check('lưu gửi baseHash đúng và đúng các doc đã sửa', sv && !sv.dryRun && sv.baseHash === origHash &&
    JSON.stringify(sv.docs) === JSON.stringify(expect), sv ? 'baseHash ' + sv.baseHash.slice(0, 8) : '');
  check('giá trị trong fake thành 4', fake.tables.quests.find(d => d._id === 'daily').pick === 4);
  check('sau lưu: kéo lại hiện 4, hết thay đổi', (await p.inputValue(K('daily', 'pick') + ' input')) === '4');

  // 4) số lẻ ở ô nguyên
  await p.fill(K('daily', 'pick') + ' input', '3.5');
  const er = await txt(K('daily', 'pick') + ' .dz-cell__err');
  const blocked = await p.$eval('#btn-review', e => e.disabled);
  check('số lẻ trong ô nguyên bị chặn lưu', blocked && /số nguyên/.test(er), er);
  await p.fill(K('daily', 'pick') + ' input', '0');
  const er2 = await txt(K('daily', 'pick') + ' .dz-cell__err');
  check('dưới min hiện lỗi tiếng Việt', /Không được nhỏ hơn 1/.test(er2), er2);
  await p.fill(K('daily', 'pick') + ' input', '4');
  await barGone();

  // 4b) thưởng nhiệm vụ và thêm nhiệm vụ
  const qBase = JSON.parse(JSON.stringify(fake.tables.quests));
  const dl = qBase.find(d => d._id === 'daily').list;
  const iLoot = dl.findIndex(q => q.id === 'd_loot'), iRun = dl.findIndex(q => q.id === 'd_run'), nNew = dl.length;
  const Q = (i, f) => K('daily', `list.${i}.${f}`);
  check('bảng nhiệm vụ mở sẵn, ô thưởng thấy ngay', await p.isVisible(Q(iLoot, 'reward.gold') + ' input'), '');
  const heads = await p.$$eval('.dz-sub:has([data-add="daily"]) thead th', ths => ths.map(t => t.textContent).join('|'));
  check('cột bảng nhiệm vụ đúng thứ tự, không lặp', heads === '#|Mã|Mô tả|Đếm theo|Cần đạt|Thưởng vàng (vàng)|Thưởng gem|Vé|', heads);
  const fit = await p.$eval('.dz-sub:has([data-add="daily"])', e => [e.scrollWidth, e.clientWidth, [...e.querySelectorAll('thead th')].map(t => Math.round(t.getBoundingClientRect().width)).join(',')]);
  check('bảng nhiệm vụ vừa khung ở 1280 px, không phải kéo ngang', fit[0] <= fit[1], fit.join(' / '));
  check('d_loot chưa có ngọc vẫn có ô ngọc trống', (await p.inputValue(Q(iLoot, 'reward.gem') + ' input')) === '', '');
  check('dòng đã lưu không có nút Bỏ', (await p.$$('.dz-sub:has([data-add="daily"]) .dz-sub__drop')).length === 0, '');
  await p.fill(Q(iLoot, 'reward.gem') + ' input', '25');
  await p.fill(Q(iRun, 'reward.gem') + ' input', '');
  check('thêm ngọc + bỏ ngọc = 2 thay đổi', (await txt('#dz-bar-count')) === '2 thay đổi', await txt('#dz-bar-count'));
  await p.click('[data-add="daily"]');
  const newId = await p.inputValue(Q(nNew, 'id') + ' input');
  check('dòng mới có mã d_new1', newId === 'd_new1', newId);
  const textErr = await txt(Q(nNew, 'text') + ' .dz-cell__err');
  check('dòng mới thiếu mô tả: báo lỗi và chặn lưu', /Nhập chữ người chơi thấy/.test(textErr) && await p.$eval('#btn-review', e => e.disabled), textErr);
  const opts = await p.$$eval(Q(nNew, 'metric') + ' option', os => os.map(o => o.value).join(','));
  check('Đếm theo của nhiệm vụ ngày chỉ có bộ đếm ngày', opts === 'runs,loot,skills,kills,floors,pulls,revives', opts);
  await p.fill(Q(nNew, 'id') + ' input', 'd_run');
  const dup = await txt(Q(iRun, 'id') + ' .dz-cell__err');
  check('mã trùng báo lỗi ở cả dòng cũ', /Trùng/.test(dup), dup);
  await p.fill(Q(nNew, 'id') + ' input', 'd_boss');
  check('sửa mã hết trùng thì dòng cũ hết lỗi', await p.$eval(Q(iRun, 'id') + ' .dz-cell__err', e => e.hidden), '');
  await p.fill(Q(nNew, 'text') + ' input', 'Hạ 3 con quái lớn');
  await p.selectOption(Q(nNew, 'metric') + ' select', 'kills');
  await p.fill(Q(nNew, 'need') + ' input', '3');
  await p.fill(Q(nNew, 'reward.gold') + ' input', '200');
  await p.click('[data-add="daily"]');
  const drops = await p.$$('.dz-sub:has([data-add="daily"]) .dz-sub__drop');
  check('hai dòng mới thì có hai nút Bỏ', drops.length === 2, String(drops.length));
  await drops[1].click();
  check('Bỏ dòng mới thứ hai: còn một nút Bỏ, không còn lỗi',
    (await p.$$('.dz-sub:has([data-add="daily"]) .dz-sub__drop')).length === 1 && await p.$eval('#btn-review', e => !e.disabled), '');
  await p.click('#btn-review');
  await dryDone();
  const chgQ = await txt('#dz-changes');
  check('xem lại gọi tên nhiệm vụ', chgQ.includes('Giao đủ 12.000 giá trị đồ · Thưởng gem: (không có) → 25') &&
    chgQ.includes('Đi 2 ca bất kỳ · Thưởng gem: 15 → (không có)') && chgQ.includes('Hạ 3 con quái lớn · Mã: (không có) → d_boss'), chgQ);
  await p.click('#btn-save');
  await barGone();
  const savedDaily = fake.tables.quests.find(d => d._id === 'daily').list;
  check('fake: d_loot có ngọc 25, d_run hết ngọc', JSON.stringify(savedDaily[iLoot].reward) === '{"gold":900,"gem":25}' &&
    JSON.stringify(savedDaily[iRun].reward) === '{"gold":600}', JSON.stringify([savedDaily[iLoot].reward, savedDaily[iRun].reward]));
  check('fake: nhiệm vụ mới lưu đúng hình', JSON.stringify(savedDaily[nNew]) ===
    '{"id":"d_boss","text":"Hạ 3 con quái lớn","metric":"kills","need":3,"reward":{"gold":200}}' && savedDaily.length === nNew + 1,
    JSON.stringify(savedDaily[nNew]));
  check('sau lưu: dòng mới thành dòng đã lưu, hết nút Bỏ', (await p.$$('.dz-sub:has([data-add="daily"]) .dz-sub__drop')).length === 0, '');
  await p.screenshot({ path: SHOTS + '/quests-add.png', fullPage: true });

  // 5) phần trăm
  await open('gacha_banners');
  const shown = await p.inputValue(K('char', 'rate5') + ' input');
  check('trường pct hiện phần trăm (0.006 → 0.6)', shown === '0.6', shown);
  await p.fill(K('char', 'rate5') + ' input', '1.5');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const stored = fake.tables.gacha_banners && fake.tables.gacha_banners.find(d => d._id === 'char').rate5;
  check('pct lưu thành phân số (1.5% → 0.015)', stored === 0.015, String(stored));
  await p.click('.dz-row[data-id="char"] .dz-more');
  const tuyetName = DEFAULTS.crew.find(d => d._id === 'tuyet').name;
  const wLabel = await p.$eval(K('char', 'weights.tuyet'), e => e.closest('.dz-fld').querySelector('.dz-fld__label').textContent.trim());
  const wLegend = await p.$eval(K('char', 'weights.tuyet'), e => e.closest('fieldset').querySelector('legend').textContent.trim());
  check('weights: mỗi ô mang tên xác từ bảng crew (keyNames), nhóm ghi "Tỉ lệ ra từng xác"', wLabel === tuyetName + ' (tuyet)' &&
    /^Tỉ lệ ra từng xác/.test(wLegend) && !(await p.$(K('char', 'weights.nga'))), wLabel + ' / ' + wLegend);
  await p.fill(K('char', 'weights.son') + ' input', '3');
  await p.click('#btn-review');
  await dryDone();
  const chgW = await txt('#dz-changes');
  const sonName = DEFAULTS.crew.find(d => d._id === 'son').name;
  check('weights: hộp xem lại gọi ô bằng tên xác', chgW.indexOf('Banner nhân vật · ' + sonName + ' (son): 1 → 3') === 0, chgW);
  await p.click('#btn-save');
  await barGone();
  const storedW = fake.tables.gacha_banners.find(d => d._id === 'char').weights;
  check('weights: lưu son = 3, các xác khác giữ 1', storedW.son === 3 && storedW.tuyet === 1 && Object.keys(storedW).length === 10, JSON.stringify(storedW));

  // 6) tạo bảng chưa dán, không sửa gì
  await open('foes');
  const label = await txt('#btn-review');
  check('bảng chưa dán, 0 sửa: nút ghi "Tạo bảng trên GameSpark"', label === 'Tạo bảng trên GameSpark', label);
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await p.waitForSelector('#dz-nav [data-table="foes"] .dz-chip--live');
  check('bảng được tạo trong fake với số gốc', JSON.stringify(fake.tables.foes) === JSON.stringify(DEFAULTS.foes), (fake.tables.foes || []).length + ' dòng');

  // ảnh chụp
  await open('wallet_start');
  await p.fill(K('default', 'gold') + ' input', '2500');
  await p.waitForTimeout(150);
  await p.screenshot({ path: SHOTS + '/settings.png' });
  await p.click('#btn-discard');
  await open('crew');
  await p.fill(K('bao', 'hp') + ' input', '110');
  await p.click('.dz-row[data-id="bao"] .dz-more');
  await p.waitForTimeout(150);
  await p.screenshot({ path: SHOTS + '/list.png' });
  await p.click('#btn-discard');
  await p.setViewportSize({ width: 390, height: 800 });
  await p.selectOption('#dz-select', 'quests');
  await p.waitForSelector('.dz-pane__head');
  await p.click('.dz-row[data-id="daily"] .dz-more');
  await p.screenshot({ path: SHOTS + '/mobile.png' });
  await p.setViewportSize({ width: 1280, height: 900 });

  // 7) xung đột: fake đổi khi người dùng đang có sửa
  await open('quests');
  await p.fill(K('daily', 'pick') + ' input', '2');
  fake.mutate('quests', d => { d.find(x => x._id === 'daily').pick = 9; });
  await p.waitForSelector('#dz-conflict:not([hidden])', { timeout: 5000 }).catch(() => {});
  const cv = await p.$eval('#dz-conflict', e => !e.hidden).catch(() => false);
  const keep = await p.inputValue(K('daily', 'pick') + ' input');
  check('fake đổi khi đang có sửa: hiện banner xung đột', cv);
  check('bản nháp của người dùng được giữ', keep === '2', keep);
  await p.click('#btn-reload');
  await p.waitForFunction(sel => document.querySelector(sel + ' input').value === '9', K('daily', 'pick'), { timeout: 5000 }).catch(() => {});
  check('"Tải bản mới" bỏ sửa và hiện 9', (await p.inputValue(K('daily', 'pick') + ' input')) === '9');

  // 8) fake đổi khi không có sửa: tự làm mới
  fake.mutate('quests', d => { d.find(x => x._id === 'daily').pick = 7; });
  await p.waitForFunction(sel => document.querySelector(sel + ' input').value === '7', K('daily', 'pick'), { timeout: 5000 }).catch(() => {});
  check('fake đổi khi không có sửa: giá trị tự cập nhật thành 7', (await p.inputValue(K('daily', 'pick') + ' input')) === '7');
  const tt = await p.$$eval('.dz-toast', els => els.map(e => e.textContent).join('|'));
  check('có toast "Bảng vừa được cập nhật"', /Bảng vừa được cập nhật/.test(tt), tt);

  // 9) bảng chia phần: stage_houses chỉ còn theme; stage_theme_houses chia 25 dòng thành 10 phần bằng `rows`
  await open('stage_houses');
  const secTitles = await p.$$eval('.dz-section__title', els => els.map(e => e.textContent));
  check('stage_houses chỉ còn phần Theme (không có "Khác")', secTitles.length === 1 && /^Theme/.test(secTitles[0]), secTitles.join(' | '));
  const themeRow = await txt('.dz-section:nth-of-type(1) .dz-row .dz-row__title');
  check('lưới theme: dòng đầu là tên theme', themeRow === DEFAULTS.stage_houses[0].name, themeRow);
  const noteOn = await txt('.dz-section:nth-of-type(1) .dz-section__note');
  check('ghi chú theme khi shuffleThemes bật', noteOn === 'NOTE-BẬT', noteOn);
  await p.fill(K('2', 'name') + ' input', 'Kim tự tháp mới');
  await p.click('#btn-review');
  await dryDone();
  const chg3 = await txt('#dz-changes');
  check('hộp xem lại: đổi trong phần theme gọi bằng tên theme', /^Kim tự tháp mới · Tên nhà/.test(chg3), chg3);
  await p.click('#btn-back');
  await p.click('#btn-discard');

  await open('stage_theme_houses');
  const thTitles = await p.$$eval('.dz-section__title', els => els.map(e => e.textContent));
  check('stage_theme_houses: 10 phần, 2 phần mỗi theme, không "Khác"/"Dòng khác"', thTitles.length === 10 &&
    /^Theme 1 · .* · Phòng và hành lang$/.test(thTitles[0]) && /^Theme 5 · .* · Độ khó và quái$/.test(thTitles[9]) &&
    !thTitles.some(t => /^(Khác|Dòng khác)$/.test(t)), thTitles.join(' | '));
  const perSec = await p.$$eval('.dz-section', els => els.map(sec => [...sec.querySelectorAll('.dz-row')].map(r => r.getAttribute('data-id')).join(',')));
  const wantSec = i => [1, 2, 3, 4, 5].map(n => (Math.floor(i / 2) + 1) + '-' + n).join(',');
  check('mỗi phần chỉ hiện đúng 5 dòng của theme mình (rows)', perSec.length === 10 && perSec.every((ids, i) => ids === wantSec(i)), perSec.slice(0, 3).join(' | '));
  const posRows = await p.$$eval('.dz-section:nth-of-type(3) .dz-row .dz-row__title', els => els.map(e => e.textContent));
  check('lưới theme 2 đọc "Nhà 1".."Nhà 5"', posRows.join(',') === 'Nhà 1,Nhà 2,Nhà 3,Nhà 4,Nhà 5', posRows.join(','));
  const layoutCols = await p.$$eval('.dz-section:nth-of-type(3) [data-k^="2-5|"]', els => els.filter(e => e.offsetParent).map(e => e.getAttribute('data-k').split('|')[1]));
  check('5 số phòng/hành lang nằm ngay trên lưới, không phải mở Chi tiết',
    ['extractRooms', 'privateRooms', 'sharedRooms', 'shortCorridors', 'longCorridors'].every(k => layoutCols.includes(k)), layoutCols.join(','));
  check('ô 2-5 extractRooms chỉ có một chỗ trên trang', (await p.$$(K('2-5', 'extractRooms'))).length === 1, '');
  await p.fill(K('2-5', 'extractRooms') + ' input', '7');
  const oldX = await txt(K('2-5', 'extractRooms') + ' .dz-cell__old');
  const rowFlags = await p.$$eval('.dz-section .dz-row.is-changed', els => els.map(e => e.closest('.dz-section').querySelector('.dz-section__title').textContent));
  check('"trước:" hiện ở ô đã sửa, chỉ phần phòng của theme 2 được đánh dấu đổi', /^trước: 3/.test(oldX) && rowFlags.length === 1 &&
    /^Theme 2 · .* · Phòng và hành lang$/.test(rowFlags[0]), oldX + ' / ' + rowFlags.join());
  await p.click('#btn-review');
  await dryDone();
  const chg2 = await txt('#dz-changes');
  check('hộp xem lại: dòng ghi theme rồi "Nhà 5"', /^Theme 2 · Kim tự tháp Ai Cập · Nhà 5 · Phòng extract: 3 phòng → 7 phòng/.test(chg2), chg2);
  await p.click('#btn-save');
  await barGone();
  const saved25 = fake.tables.stage_theme_houses;
  check('lưu gửi đủ 25 dòng, chỉ 2-5 extractRooms đổi', saved25.length === 25 && saved25.find(d => d._id === '2-5').extractRooms === 7 &&
    saved25.find(d => d._id === '1-5').extractRooms === 3, String(saved25.length));
  // A row no section's `rows` lists (theme 6 added on GameSpark) still shows, in "Dòng khác".
  fake.mutate('stage_theme_houses', d => { d.push(Object.assign({}, d.find(x => x._id === '1-1'), { _id: '6-1' })); });
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.waitForSelector('.dz-row[data-id="6-1"]', { timeout: 5000 }).catch(() => {});
  const orphan = await p.$$eval('.dz-section', els => els.map(sec => sec.querySelector('.dz-section__title').textContent + ':' +
    [...sec.querySelectorAll('.dz-row')].map(r => r.getAttribute('data-id')).join(',')).filter(t => t.indexOf('6-1') >= 0));
  check('dòng không phần nào liệt kê hiện ở "Dòng khác"', orphan.length === 1 && orphan[0] === 'Dòng khác:6-1', orphan.join(' | '));
  await p.screenshot({ path: SHOTS + '/theme-houses.png', fullPage: true });
  fake.mutate('stage_theme_houses', d => { d.splice(d.findIndex(x => x._id === '6-1'), 1); });

  fake.mutate('stage_rules', d => { d[0].shuffleThemes = false; });
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  await p.waitForTimeout(600);
  await open('quests');
  await open('stage_houses');
  const noteOff = await txt('.dz-section:nth-of-type(1) .dz-section__note');
  check('ghi chú theme đổi khi shuffleThemes tắt', noteOff === 'NOTE-TẮT', noteOff);
  await p.screenshot({ path: SHOTS + '/houses-split.png', fullPage: true });

  // 4) tab Chi phí dịch vụ
  fake.guardMeters[fake.month] = {
    _id: fake.month, at: Date.now(),
    relay: { bytes: 5 * 1073741824, minutes: 864000, peak: 12, costUsd: 12.5 }, vivox: { peak: 5100, costUsd: 2000 },
    live: { relay: 4, vivox: 5100 },
    gate: { relay: { open: true, why: null }, vivox: { open: false, why: 'cap' } } };
  await open('cost_guard');
  await p.waitForSelector('#guard-relay');
  check('nút lưu của bảng khác ẩn khi ở tab chi phí', await p.$eval('#dz-bar', e => e.hidden), '');
  const cards = await p.$$eval('.dz-guard', els => els.length);
  const relayCost = await txt('#guard-relay [data-role="cost"]');
  const relayStatus = await txt('#guard-relay [data-role="status"]');
  const vivoxStatus = await txt('#guard-vivox [data-role="status"]');
  const relayStats = await txt('#guard-relay .dz-stats');
  check('hai thẻ relay và vivox', cards === 2, String(cards));
  check('relay: ≈ $12.5 / ngưỡng $50, Mở', relayCost === '≈ $12.5 / ngưỡng $50' && relayStatus === 'Mở', relayCost + ' / ' + relayStatus);
  check('relay hiện GiB, đang dùng, cao nhất', relayStats.includes('Đang dùng4') && relayStats.includes('Cao nhất tháng12') && relayStats.includes('CCU trung bình tháng20') && relayStats.includes('Đã dùng (GiB)5'), relayStats);
  check('vivox: Đóng (chạm ngưỡng)', vivoxStatus === 'Đóng (chạm ngưỡng)', vivoxStatus);
  check('số đo mới: không có ghi chú cũ', (await p.$$('#guard-relay [data-role="stale"]')).length === 0, '');
  check('ghi chú "Đóng khi ước tính vượt ngưỡng"', /^Đóng khi ước tính vượt ngưỡng/.test(await txt('#guard-note')), '');
  check('giá đơn vị thu gọn mặc định', await p.$eval('#guard-relay .dz-guard__prices', e => !e.open), '');

  // số đo cũ hơn 5 phút -> ghi chú; thiếu hẳn -> "chưa có số đo"
  fake.guardMeters[fake.month].at = Date.now() - 10 * 60e3;
  await open('quests'); await open('cost_guard');
  await p.waitForSelector('#guard-relay [data-role="stale"]');
  check('số đo cũ > 5 phút hiện ghi chú đứng', /chưa có người dùng gần đây hoặc bộ đếm đứng/.test(await txt('#guard-relay [data-role="stale"]')), '');
  const savedMeters = fake.guardMeters; fake.guardMeters = {};
  await open('quests'); await open('cost_guard');
  await p.waitForSelector('#guard-relay [data-role="nometer"]');
  check('thiếu doc tháng: "Chưa có số đo tháng này"', /^Chưa có số đo tháng này/.test(await txt('#guard-relay [data-role="nometer"]')), '');
  fake.guardMeters = savedMeters;
  await open('quests'); await open('cost_guard');
  await p.waitForSelector('#guard-relay [data-role="cost"]');

  // lưu ngưỡng relay 50 -> 80
  await p.fill('#guard-relay-capUsd', '80');
  await p.click('#guard-relay-save');
  await p.waitForFunction(() => document.querySelector('#guard-relay [data-role="cost"]').textContent.includes('ngưỡng $80'));
  const sent = fake.guardSaves[fake.guardSaves.length - 1];
  check('lưu ngưỡng: gửi guard_save đủ trường, capUsd 80',
    sent.action === 'guard_save' && sent.doc._id === 'relay' && sent.doc.capUsd === 80 && sent.doc.forceClosed === false &&
    sent.doc.perGiB === 0.16 && Object.keys(sent.doc).length === 10 && !("reserve" in sent.doc), JSON.stringify(sent.doc));
  check('fake đã ghi capUsd 80', fake.guardRows.find(r => r._id === 'relay').capUsd === 80, '');

  // đóng tay vivox
  await p.click('#guard-vivox .dz-switch');
  await p.$eval('#guard-relay', e => e.setAttribute('data-old', '1'));
  await p.click('#guard-vivox-save');
  for (let i = 0; i < 50 && !fake.guardRows.find(r => r._id === 'vivox').forceClosed; i++) await p.waitForTimeout(100);
  
  // Lưu xong trang vẽ lại mọi thẻ: chưa vẽ lại mà gõ tiếp thì số vừa gõ bị xoá.
  await p.waitForFunction(() => { const e = document.getElementById('guard-relay'); return e && !e.hasAttribute('data-old'); });
  check('đóng tay vivox được gửi', fake.guardRows.find(r => r._id === 'vivox').forceClosed === true, '');

  // số sai: chặn ở máy khách, không gọi API
  const before = fake.guardSaves.length;
  await p.fill('#guard-relay-capUsd', '-5');
  const clientErr = await txt('#guard-relay-err');
  check('số âm bị chặn ở máy khách, nút lưu tắt', clientErr.startsWith('Ngưỡng đóng (USD / tháng): nhập một số từ 0 trở lên') &&
    await p.$eval('#guard-relay-save', e => e.disabled) && fake.guardSaves.length === before, clientErr);
  await p.fill('#guard-relay-capUsd', '80');

  // máy chủ trả 400: hiện đúng thông báo
  fake.guardReject = 'capUsd của "relay" là 1e999, phải là số từ 0 trở lên.';
  await p.fill('#guard-relay-capUsd', '90');
  await p.click('#guard-relay-save');
  await p.waitForFunction(() => !document.getElementById('guard-relay-err').hidden);
  const serverErr = await txt('#guard-relay-err');
  check('400 từ máy chủ hiện thông báo nguyên văn', serverErr === 'Dữ liệu không hợp lệ (INVALID): ' + fake.guardReject, serverErr);
  check('sau 400 nút lưu bật lại', await p.$eval('#guard-relay-save', e => !e.disabled), '');
  fake.guardReject = null;
  // The browser logs the deliberate 400 above; drop only that line.
  for (let i = errs.length - 1; i >= 0; i--) if (/status of 400/.test(errs[i])) errs.splice(i, 1);
  await p.screenshot({ path: SHOTS + '/cost-guard.png', fullPage: true });

  // 10) tab Phát hành & bảo trì (cd_client_gate)
  const GL = realLabels.window.DESIGN_LABELS.client_gate;
  await open('client_gate');
  await p.waitForSelector('#gate-maint-card');
  await p.waitForFunction(() => /chưa có/.test(document.getElementById('gate-hub-build').textContent));
  const g0 = await p.evaluate(() => ({
    bar: document.getElementById('dz-bar').hidden,
    missing: !document.getElementById('gate-missing').hidden,
    onNote: !document.getElementById('gate-on-note').hidden,
    pill: document.querySelector('#gate-maint-card [data-role="status"]').textContent,
    sw: document.getElementById('gate-maint').checked,
    mins: ['webgl', 'android', 'ios'].map(k => document.getElementById('gate-min-' + k).value).join(','),
    hub: document.getElementById('gate-hub-build').textContent,
    label: document.querySelector('label[for="gate-min-webgl"]').textContent }));
  check('chưa có doc: hiện số tắt cổng, ghi chú "chưa có dòng điều khiển", nút lưu chung ẩn',
    g0.bar && g0.missing && !g0.onNote && g0.pill === 'Mở' && !g0.sw && g0.mins === '0,0,0', JSON.stringify(g0));
  check('bản web trên hub: "chưa có", bỏ qua kiểm tra', g0.hub === 'Bản web trên hub: chưa có (bỏ qua kiểm tra)', g0.hub);
  check('nhãn bản tối thiểu nói bằng lời', /Bản thấp hơn số này không vào được game/.test(await txt('#gate-build-card .dz-guard__note')), g0.label);
  const fitGate = async () => p.evaluate(() => {
    const d = document.documentElement, pane = document.getElementById('dz-pane');
    const wide = [...pane.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > pane.getBoundingClientRect().right + 1).map(e => e.id || e.className);
    return { ok: d.scrollWidth <= d.clientWidth && pane.scrollWidth <= pane.clientWidth && !wide.length, info: [d.scrollWidth, d.clientWidth, pane.scrollWidth, pane.clientWidth].join('/') + ' ' + wide.slice(0, 3).join(',') };
  });
  const fit1280 = await fitGate();
  check('tab bảo trì vừa khung ở 1280 px, không kéo ngang', fit1280.ok, fit1280.info);

  // bật bảo trì: bấm Huỷ ở hộp hỏi thì không lưu gì
  dialogNo = true;
  await p.click('#gate-maint');
  dialogNo = false;
  check('bật bảo trì hỏi lại; Huỷ thì không gửi, công tắc về Tắt',
    dialogs[dialogs.length - 1] === GL.confirmOn && fake.gateSaves.length === 0 && !(await p.$eval('#gate-maint', e => e.checked)), dialogs[dialogs.length - 1]);

  // gõ lời nhắn + giờ (giờ máy UTC+7) rồi bật: lưu ngay cả doc
  const MSG = 'Bảo trì máy chủ, quay lại sau 30 phút.';
  await p.fill('#gate-msg', MSG);
  await p.fill('#gate-until', '2026-10-20T08:30');
  const utcTxt = await txt('#gate-until-utc');
  check('giờ máy 08:30 (UTC+7) hiện "Lưu là 2026-10-20 01:30 UTC"', utcTxt === 'Lưu là 2026-10-20 01:30 UTC', utcTxt);
  check('đếm ký tự lời nhắn', (await txt('#gate-msg-count')) === MSG.length + '/300 ký tự', await txt('#gate-msg-count'));
  await p.click('#gate-maint');
  await p.waitForFunction(() => document.querySelector('#gate-maint-card [data-role="status"]').textContent === 'Đang bảo trì');
  const sOn = fake.gateSaves[fake.gateSaves.length - 1];
  const wantOn = { _id: 'default', maintenance: { on: true, message: MSG, until: '2026-10-20T01:30:00Z' },
    netMaintenance: { eos: { on: false, message: '', until: null }, utp: { on: false, message: '', until: null } },
    minBuild: { webgl: 0, android: 0, ios: 0 }, storeUrls: { android: '', ios: '' } };
  check('bật bảo trì: gửi gate_save cả doc, until là UTC', fake.gateSaves.length === 1 && sOn.action === 'gate_save' &&
    JSON.stringify(sOn.doc) === JSON.stringify(wantOn), JSON.stringify(sOn.doc));
  check('sau khi bật: ghi chú đang bảo trì hiện, ghi chú chưa có doc ẩn', await p.$eval('#gate-on-note', e => !e.hidden) &&
    await p.$eval('#gate-missing', e => e.hidden) && fake.gateDoc.maintenance.on === true, '');

  // tắt: không hỏi, lưu ngay, giữ lời nhắn
  const dlgBefore = dialogs.length;
  await p.click('#gate-maint');
  await p.waitForFunction(() => document.querySelector('#gate-maint-card [data-role="status"]').textContent === 'Mở');
  check('tắt bảo trì không hỏi, lưu ngay, giữ lời nhắn', dialogs.length === dlgBefore && fake.gateSaves.length === 2 &&
    fake.gateDoc.maintenance.on === false && fake.gateDoc.maintenance.message === MSG && await p.$eval('#gate-on-note', e => e.hidden), '');

  // bản tối thiểu: số sai và link sai chặn ở máy khách, không gọi API
  const nBefore = fake.gateSaves.length;
  await p.fill('#gate-min-android', '12.5');
  const eNum = await txt('#gate-build-err');
  check('bản tối thiểu số lẻ: báo lỗi, nút lưu tắt, không gọi API', eNum === 'Android: nhập số nguyên từ 0 đến 1000000000.' &&
    await p.$eval('#gate-build-save', e => e.disabled) && fake.gateSaves.length === nBefore, eNum);
  await p.fill('#gate-min-android', '120');
  await p.fill('#gate-store-android', 'http://play.google.com/store/apps/details?id=vn.hlo.repo2d');
  const eUrl = await txt('#gate-build-err');
  check('link http (không https) bị chặn', eUrl === 'Link Google Play: để trống hoặc dán link bắt đầu bằng https://.' &&
    await p.$eval('#gate-build-save', e => e.disabled), eUrl);
  const STORE = 'https://play.google.com/store/apps/details?id=vn.hlo.repo2d';
  await p.fill('#gate-store-android', STORE);
  check('sửa đúng thì hết lỗi, nút lưu bật', await p.$eval('#gate-build-err', e => e.hidden) && await p.$eval('#gate-build-save', e => !e.disabled), '');
  await p.click('#gate-build-save');
  await p.waitForFunction(() => /Đã lưu bản tối thiểu/.test([...document.querySelectorAll('.dz-toast')].map(e => e.textContent).join('|')));
  const sB = fake.gateSaves[fake.gateSaves.length - 1];
  check('lưu bản tối thiểu: android 120 + link, phần bảo trì lấy bản đã lưu', sB.doc.minBuild.android === 120 && sB.doc.minBuild.webgl === 0 &&
    sB.doc.storeUrls.android === STORE && sB.doc.maintenance.on === false && sB.doc.maintenance.message === MSG, JSON.stringify(sB.doc));

  // máy chủ trả 400: hiện nguyên văn, nút lưu bật lại
  fake.gateReject = 'Bản tối thiểu ios là 7, thử lỗi máy chủ.';
  await p.fill('#gate-min-ios', '7');
  await p.click('#gate-build-save');
  await p.waitForFunction(() => /INVALID/.test(document.getElementById('gate-build-err').textContent));
  check('400 từ máy chủ hiện nguyên văn ở thẻ bản tối thiểu', (await txt('#gate-build-err')) === 'Dữ liệu không hợp lệ (INVALID): ' + fake.gateReject &&
    await p.$eval('#gate-build-save', e => !e.disabled) && fake.gateDoc.minBuild.ios === 0, await txt('#gate-build-err'));
  fake.gateReject = null;
  for (let i = errs.length - 1; i >= 0; i--) if (/status of 400/.test(errs[i])) errs.splice(i, 1);
  await p.fill('#gate-min-ios', '0');

  // có version.json trên hub: chặn bản web tối thiểu lớn hơn bản đang có
  fake.hubBuild = 1234;
  await open('quests'); await open('client_gate');
  await p.waitForFunction(() => /1234/.test(document.getElementById('gate-hub-build').textContent));
  await p.fill('#gate-min-webgl', '1300');
  const eHub = await txt('#gate-build-err');
  check('bản web tối thiểu > bản trên hub (1234): chặn với lời rõ', eHub.startsWith('Web: bản tối thiểu 1300 lớn hơn bản web đang có trên hub (1234)') &&
    await p.$eval('#gate-build-save', e => e.disabled), eHub);
  await p.fill('#gate-min-webgl', '1234');
  await p.click('#gate-build-save');
  for (let i = 0; i < 60 && fake.gateDoc.minBuild.webgl !== 1234; i++) await p.waitForTimeout(50);
  check('bản web tối thiểu bằng bản trên hub thì lưu được', fake.gateDoc.minBuild.webgl === 1234, String(fake.gateDoc.minBuild.webgl));
  // thẻ Bảo trì mạng: hai dòng EOS và Netcode, một nút Lưu
  const netRows = await p.$$eval('#gate-net-card section', els => els.map(e => e.querySelector('h4').textContent));
  check('thẻ bảo trì mạng có đúng hai dòng EOS và Netcode', netRows.join('|') === 'EOS (Epic Online Services)|Netcode (Unity Relay)', netRows.join('|'));
  check('bảo trì mạng mở đầu tắt cả hai, đếm 0/300', await p.$eval('#gate-net-eos', e => !e.checked) && await p.$eval('#gate-net-utp', e => !e.checked) &&
    (await txt('#gate-net-eos-count')) === '0/300 ký tự', await txt('#gate-net-eos-count'));
  const netBefore = fake.gateSaves.length;
  const NMSG = 'EOS đang bảo trì, dùng Local co-op nhé.';
  await p.fill('#gate-net-eos-msg', NMSG);
  await p.fill('#gate-net-eos-until', '2026-10-21T10:00');
  check('giờ dự kiến mạng 10:00 (UTC+7) hiện 03:00 UTC', (await txt('#gate-net-eos-utc')) === 'Lưu là 2026-10-21 03:00 UTC', await txt('#gate-net-eos-utc'));
  await p.fill('#gate-net-utp-msg', 'x'.repeat(300));
  await p.fill('#gate-net-eos-msg', NMSG);
  await p.click('#gate-net-eos');
  check('chỉ sửa mà chưa bấm Lưu thì không gửi gì', fake.gateSaves.length === netBefore, String(fake.gateSaves.length));
  dialogNo = true;
  await p.click('#gate-net-save');
  dialogNo = false;
  check('bật bảo trì mạng hỏi lại; Huỷ thì không gửi', fake.gateSaves.length === netBefore && /EOS \(Epic Online Services\)/.test(dialogs[dialogs.length - 1]), dialogs[dialogs.length - 1]);
  await p.click('#gate-net-save');
  await p.waitForFunction(() => /Đã lưu bảo trì mạng/.test([...document.querySelectorAll('.dz-toast')].map(e => e.textContent).join('|')));
  const sN = fake.gateSaves[fake.gateSaves.length - 1];
  const wantNet = { eos: { on: true, message: NMSG, until: '2026-10-21T03:00:00Z' }, utp: { on: false, message: 'x'.repeat(300), until: null } };
  check('lưu bảo trì mạng: gửi cả doc, phần khác giữ bản đã lưu', fake.gateSaves.length === netBefore + 1 && sN.action === 'gate_save' &&
    JSON.stringify(sN.doc.netMaintenance) === JSON.stringify(wantNet) && sN.doc.minBuild.webgl === 1234 && sN.doc.maintenance.on === false, JSON.stringify(sN.doc.netMaintenance));
  await p.fill('#gate-net-utp-msg', 'x'.repeat(301));
  check('ô lời nhắn mạng cắt ở 300 ký tự, nút Lưu vẫn bật', (await p.$eval('#gate-net-utp-msg', e => e.value.length)) === 300 &&
    (await txt('#gate-net-utp-count')) === '300/300 ký tự' && await p.$eval('#gate-net-save', e => !e.disabled), await txt('#gate-net-utp-count'));
  await p.fill('#gate-net-utp-msg', 'x'.repeat(300));
  await p.click('#gate-net-eos');
  const nOff = fake.gateSaves.length;
  await p.click('#gate-net-save');
  for (let i = 0; i < 60 && fake.gateDoc.netMaintenance.eos.on; i++) await p.waitForTimeout(50);
  check('tắt bảo trì mạng không hỏi lại, lưu eos tắt', fake.gateSaves.length === nOff + 1 && fake.gateDoc.netMaintenance.eos.on === false &&
    fake.gateDoc.netMaintenance.eos.message === NMSG, JSON.stringify(fake.gateDoc.netMaintenance.eos));
  await p.screenshot({ path: SHOTS + '/client-gate.png', fullPage: true });
  await p.setViewportSize({ width: 390, height: 800 });
  await p.waitForTimeout(150);
  const fit390 = await fitGate();
  check('tab bảo trì không kéo ngang ở 390 px', fit390.ok, fit390.info);
  await p.screenshot({ path: SHOTS + '/client-gate-mobile.png', fullPage: true });
  await p.setViewportSize({ width: 1280, height: 900 });
  // 11) Bật / tắt chế độ chơi: giả online dưới dòng pvp. DEV chưa có trường nào: hiện số seed, sửa lần đầu ghi cả khối fake.
  const seedFake = DEFAULTS.modes.find(d => d._id === 'pvp').fake;
  const F = k => K('pvp', 'fake.' + k);
  await open('modes');
  await p.waitForSelector('#reach-online:not([disabled])');
  const modeHeads = await p.$$eval('.dz-grid > thead th', ths => ths.map(t => t.textContent).join('|'));
  check('lưới chế độ có cột Mở và Số ca phải chơi, công tắc phụ nằm ở dòng dưới', modeHeads === 'Dòng|Mở cho người chơi|Số ca phải chơi để mở Đấu đội (ca)|', modeHeads);
  const sw = await p.$eval(K('pvp', 'fakeOnline') + ' input', e => ({ type: e.type, checked: e.checked, row: e.closest('tr').getAttribute('data-fake') }));
  check('dòng dưới pvp có công tắc Giả online, thiếu trường = tắt', sw.type === 'checkbox' && !sw.checked && sw.row === 'pvp', JSON.stringify(sw));
  const fakeCells = await p.$$eval('[data-fake="pvp"] [data-k^="pvp|fake."]', els => els.map(e => e.getAttribute('data-k').slice(9)));
  check('đủ ô màn tìm trận giả theo thứ tự seed', fakeCells.join() === Object.keys(seedFake).join(), fakeCells.join());
  check('thiếu khối fake: ô hiện số seed', (await p.inputValue(F('queueMin') + ' input')) === String(seedFake.queueMin) &&
    (await p.inputValue(F('pingMax') + ' input')) === String(seedFake.pingMax), '');
  check('Tên bot giả là hộp nhiều dòng chứa danh sách seed', await p.$eval(F('names') + ' textarea', (e, v) => e.value === v, seedFake.names), '');
  check('chưa sửa gì: thanh lưu sạch', /^Chưa sửa gì/.test(await txt('#dz-bar-count')), await txt('#dz-bar-count'));
  await p.click(K('pvp', 'fakeOnline') + ' input');
  check('bật Giả online = 1 thay đổi', (await txt('#dz-bar-count')) === '1 thay đổi', await txt('#dz-bar-count'));
  await p.fill(F('queueMin') + ' input', '5');
  check('sửa ô fake đầu tiên ghi cả khối: 1 + ' + Object.keys(seedFake).length + ' thay đổi',
    (await txt('#dz-bar-count')) === (1 + Object.keys(seedFake).length) + ' thay đổi', await txt('#dz-bar-count'));
  const oldQ = await txt(F('queueMin') + ' .dz-cell__old');
  check('ô đã sửa đánh dấu đổi, "trước: (không có)", dòng pvp đánh dấu đổi', oldQ === 'trước: (không có)' &&
    await p.$eval(F('queueMin'), e => e.classList.contains('is-changed')) &&
    await p.$eval('.dz-row[data-id="pvp"]', e => e.classList.contains('is-changed')), oldQ);
  await p.fill(F('countdown') + ' input', '2.5');
  const cdErr = await txt(F('countdown') + ' .dz-cell__err');
  check('đếm ngược số lẻ: lỗi số nguyên, chặn lưu', /số nguyên/.test(cdErr) && await p.$eval('#btn-review', e => e.disabled), cdErr);
  await p.fill(F('countdown') + ' input', '11');
  const cdErr2 = await txt(F('countdown') + ' .dz-cell__err');
  check('đếm ngược 11: lỗi trần 10', /Không được lớn hơn 10/.test(cdErr2), cdErr2);
  await p.fill(F('countdown') + ' input', '4');
  await p.fill(F('names') + ' textarea', 'An, Bình, Chi');
  await p.focus(F('pingMax') + ' input');
  await p.waitForTimeout(1000);
  check('poll (300 ms) không vẽ lại khung: ô đang gõ giữ focus',
    await p.evaluate(sel => document.activeElement === document.querySelector(sel + ' input'), F('pingMax')), '');
  const fitM = await p.evaluate(() => {
    const w = document.querySelector('#dz-pane .dz-grid__wrap');
    return [document.documentElement.scrollWidth, document.documentElement.clientWidth, w.scrollWidth, w.clientWidth];
  });
  check('chế độ chơi không cuộn ngang ở 1280 px (trang và lưới)', fitM[0] <= fitM[1] && fitM[2] <= fitM[3], fitM.join(' / '));
  await p.setViewportSize({ width: 390, height: 800 });
  const fitS = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  check('chế độ chơi không cuộn ngang ở 390 px', fitS[0] <= fitS[1], fitS.join(' / '));
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.click('#btn-review');
  await dryDone();
  const chgM = await txt('#dz-changes');
  check('xem lại gọi tên dòng và ô', chgM.includes('Đấu đội 5v5 · Giả online (1 người + 9 bot): (không có) → Bật') &&
    chgM.includes('Đấu đội 5v5 · Đủ người sớm nhất: (không có) → 5 giây'), chgM.slice(0, 160));
  await p.click('#btn-save');
  await barGone();
  const savedPvp = fake.tables.modes.find(d => d._id === 'pvp');
  check('fake: pvp lưu fakeOnline true và đủ khối fake đã sửa', savedPvp.fakeOnline === true &&
    JSON.stringify(savedPvp.fake) === JSON.stringify(Object.assign({}, seedFake, { queueMin: 5, countdown: 4, names: 'An, Bình, Chi' })),
    JSON.stringify(savedPvp).slice(0, 160));
  check('sau lưu công tắc Giả online bật', await p.$eval(K('pvp', 'fakeOnline') + ' input', e => e.checked), '');
  await p.waitForFunction(() => !document.querySelector('.dz-toast'), null, { timeout: 8000 }).catch(() => {});
  await p.screenshot({ path: SHOTS + '/modes-pvp-fake.png', fullPage: true });
  await p.fill(F('pingMax') + ' input', '200');
  check('khối fake đã có: sửa một ô = 1 thay đổi', (await txt('#dz-bar-count')) === '1 thay đổi', await txt('#dz-bar-count'));
  await p.click('#btn-discard');
  // 12) Bảng xếp hạng cuối trận dưới dòng pvp: doc chưa có khối score hiện số seed, sửa lần đầu ghi cả khối.
  const seedScore = DEFAULTS.modes.find(d => d._id === 'pvp').score;
  const S = k => K('pvp', 'score.' + k);
  const scoreCells = await p.$$eval('[data-fake="pvp"] [data-k^="pvp|score."]', els => els.map(e => e.getAttribute('data-k').slice(10)));
  check('khung Bảng xếp hạng cuối trận đủ ô theo thứ tự seed', scoreCells.join() === Object.keys(seedScore).join(), scoreCells.join());
  check('thiếu khối score: ô hiện số seed', (await p.inputValue(S('money') + ' input')) === String(seedScore.money) &&
    (await p.inputValue(S('assistWindow') + ' input')) === String(seedScore.assistWindow), '');
  check('chưa sửa score: thanh lưu sạch', /^Chưa sửa gì/.test(await txt('#dz-bar-count')), await txt('#dz-bar-count'));
  await p.fill(S('kill') + ' input', '4');
  check('sửa ô score đầu tiên ghi cả khối: ' + Object.keys(seedScore).length + ' thay đổi',
    (await txt('#dz-bar-count')) === Object.keys(seedScore).length + ' thay đổi', await txt('#dz-bar-count'));
  await p.fill(S('death') + ' input', '-1');
  check('điểm trừ âm: lỗi, chặn lưu', /nhỏ hơn 0/.test(await txt(S('death') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
  await p.fill(S('death') + ' input', '2');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const savedScore = fake.tables.modes.find(d => d._id === 'pvp').score;
  check('score: pvp lưu đủ khối với ô đã sửa', JSON.stringify(savedScore) === JSON.stringify(Object.assign({}, seedScore, { kill: 4, death: 2 })),
    JSON.stringify(savedScore));

  // 13) Số bot và đấu trường dưới dòng pvp: thiếu khối thì hiện số seed, sửa lần đầu ghi cả khối.
  const seedBots = DEFAULTS.modes.find(d => d._id === 'pvp').bots, seedArena = DEFAULTS.modes.find(d => d._id === 'pvp').arena;
  const B = k => K('pvp', 'bots.' + k), A = k => K('pvp', 'arena.' + k);
  const flat = (o, pre) => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object') ? flat(v, pre + k + '.') : [pre + k]);
  const botCells = await p.$$eval('[data-fake="pvp"] [data-k^="pvp|bots."]', els => els.map(e => e.getAttribute('data-k').slice(9)));
  check('khung Bot đấu đội đủ ô theo thứ tự seed (cả traits, redropCooldown)', botCells.join() === flat(seedBots, '').join() && botCells.length >= 40, botCells.length + ' ô');
  const arenaCells = await p.$$eval('[data-fake="pvp"] [data-k^="pvp|arena."]', els => els.map(e => e.getAttribute('data-k').slice(10)));
  check('khung Đấu trường đủ 3 ô', arenaCells.join() === Object.keys(seedArena).join(), arenaCells.join());
  const rawLabels = await p.evaluate(() => [...document.querySelectorAll('[data-fake="pvp"] [data-k^="pvp|bots."], [data-fake="pvp"] [data-k^="pvp|arena."]')]
    .map(c => c.closest('.dz-fld')).filter(Boolean).map(f => (f.querySelector('.dz-fld__label') || {}).textContent).filter(t => /^[a-z][A-Za-z]*$/.test(t || '')));
  check('mọi ô bot / đấu trường có nhãn tiếng Việt, không lộ tên trường', rawLabels.length === 0, rawLabels.join());
  const pvpLbl = await p.evaluate(() => {
    const c = document.querySelector('[data-k="pvp|unlockRuns"]'), f = document.querySelector('[data-k="pvp|arena.foeCount"]');
    const col = c && c.closest('td') ? c.closest('td').cellIndex : -1, ths = [...document.querySelectorAll('#dz-pane .dz-list > table > thead th, #dz-pane .dz-list thead th')].map(t => t.textContent);
    const fl = f && f.closest('.dz-fld') && (f.closest('.dz-fld').querySelector('.dz-fld__label') || {}).textContent;
    return { cell: !!c, head: ths.some(t => t.indexOf('Số ca phải chơi để mở Đấu đội') >= 0), foe: fl, val: c && (c.querySelector('input') || {}).value };
  });
  check('pvp: unlockRuns (2) và arena.foeCount có nhãn tiếng Việt', pvpLbl.cell && pvpLbl.head && pvpLbl.foe === 'Số quái to trên đấu trường' && pvpLbl.val === '2', JSON.stringify(pvpLbl));
  check('thiếu khối bots: ô hiện số seed', (await p.inputValue(B('swingArc') + ' input')) === String(seedBots.swingArc) &&
    (await p.inputValue(B('redropCooldown.pad') + ' input')) === String(seedBots.redropCooldown.pad) &&
    (await p.inputValue(A('lootCount') + ' input')) === String(seedArena.lootCount), '');
  check('chưa sửa bots: thanh lưu sạch', /^Chưa sửa gì/.test(await txt('#dz-bar-count')), await txt('#dz-bar-count'));
  await p.fill(B('swingArc') + ' input', '25');
  check('sửa ô bots đầu tiên ghi cả khối: ' + flat(seedBots, '').length + ' thay đổi', (await txt('#dz-bar-count')) === flat(seedBots, '').length + ' thay đổi', await txt('#dz-bar-count'));
  await p.fill(B('swingArc') + ' input', '181');
  check('swingArc 181: lỗi trần 180, chặn lưu', /Không được lớn hơn 180/.test(await txt(B('swingArc') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
  const brainCols = await p.$$eval('[data-fake="pvp"] .dz-sub th', ths => ths.map(t => t.textContent));
  check('kiểu não: bảng nhỏ, cột tiếng Việt theo thứ tự cols', brainCols.slice(1, 4).join() === 'Mã kiểu não,Tỉ lệ bốc,Nhặt đồ' && brainCols.length >= 13, brainCols.join());
  await p.fill(B('brains.0.jobs.hunt') + ' input', '11');
  check('kiểu não hunt 11: lỗi trần 10, chặn lưu', /Không được lớn hơn 10/.test(await txt(B('brains.0.jobs.hunt') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
  await p.fill(B('swingArc') + ' input', '25');
  await p.fill(B('brains.0.jobs.hunt') + ' input', '2.5');
  await p.fill(A('lootCount') + ' input', '20');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const savedBots = fake.tables.modes.find(d => d._id === 'pvp');
  const wantBots = JSON.parse(JSON.stringify(Object.assign({}, seedBots, { swingArc: 25 })));
  wantBots.brains[0].jobs.hunt = 2.5;
  check('bots + arena: pvp lưu đủ hai khối với ô đã sửa', JSON.stringify(savedBots.bots) === JSON.stringify(wantBots) &&
    JSON.stringify(savedBots.arena) === JSON.stringify(Object.assign({}, seedArena, { lootCount: 20 })), JSON.stringify(savedBots.bots).slice(0, 100));
  // 14) Bố cục đấu trường: bảng chưa dán nên hiện số gốc; rows và legend chỉ xem (khối chữ đơn cách), open sửa được.
  await open('pvp_maps');
  const navMaps = await txt('#dz-nav [data-table="pvp_maps"]');
  check('pvp_maps có trong thanh bên với tên tiếng Việt', navMaps.startsWith('Bố cục đấu trường 5v5'), navMaps);
  const mapRows = await p.$$eval('.dz-row', trs => trs.map(t => t.getAttribute('data-id') + ':' + t.querySelector('.dz-row__title').textContent).join());
  check('4 bố cục, tên tiếng Việt', mapRows === 'nga_tu:Ngã tư,phao_dai:Pháo đài,ban_co:Bàn cờ,classic:Cổ điển', mapRows);
  await p.click('.dz-row[data-id="nga_tu"] .dz-more');
  const seedMaps = DEFAULTS.pvp_maps;
  const pre = await p.$eval('pre[data-readonly="rows"]', e => ({ n: e.textContent.split('\n').length, w: e.textContent.split('\n')[0].length, ff: getComputedStyle(e).fontFamily }));
  check('rows là khối chữ đơn cách chỉ xem: ' + seedMaps[0].rows.length + ' hàng x ' + seedMaps[0].rows[0].length + ' cột',
    pre.n === seedMaps[0].rows.length && pre.w === seedMaps[0].rows[0].length && /mono|Consolas|Courier/i.test(pre.ff), JSON.stringify(pre));
  check('legend cũng chỉ xem, rows / legend không có ô nhập', await p.$$eval('pre[data-readonly="legend"]', e => e.length) > 0 &&
    await p.$$eval('[data-k*="|rows"], [data-k*="|legend"]', e => e.length) === 0, '');
  await p.click('.dz-row[data-id="classic"] input.dz-switch');
  check('bật / tắt bố cục = 1 thay đổi', (await txt('#dz-bar-count')) === '1 thay đổi', await txt('#dz-bar-count'));
  await p.click('#btn-discard');

  // 15) Lên cấp xác: bảng giá từng cấp + bảng chỉ số tăng theo xác (md_upgrade dạng mới).
  await open('upgrade');
  const stepGold = '[data-k^="default|steps."][data-k$=".star5.gold"]';
  const seedSteps = DEFAULTS.upgrade[0].steps;
  check('upgrade: bảng giá hiện 10 dòng', await p.$$eval(stepGold, e => e.length) === 10, '');
  check('upgrade: dòng 2 ghi "1 → 2"', (await p.$$eval('.dz-sub__table', ts => ts[0].querySelectorAll('tbody tr')[1].firstChild.textContent)) === '1 → 2', '');
  const upHeads = await p.$$eval('.dz-sub__table', ts => Array.from(ts[0].querySelectorAll('th')).map(t => t.textContent));
  check('upgrade: tiêu đề cột nêu hạng sao, có "Mảnh 5★"', upHeads.includes('Mảnh 3★') && upHeads.includes('Vàng 4★') && upHeads.includes('Mảnh 5★'), upHeads.join('|'));
  check('upgrade: không còn ô maxLevel / goldBase / shardPerLevel / statPerLevel',
    await p.$$eval('[data-k*="maxLevel"], [data-k*="goldBase"], [data-k*="shardPerLevel"], [data-k*="statPerLevel"]', e => e.length) === 0, '');
  check('upgrade: "Bỏ cấp cuối" bật được khi 10 dòng, không có nút Bỏ riêng từng dòng',
    !(await p.$eval('[data-drop-last]', e => e.disabled)) && await p.$$eval('.dz-sub__drop', e => e.length) === 0, '');
  await p.click('[data-add="default"]');
  const after11 = await p.$$eval(stepGold, e => e.length);
  const l5g = await p.inputValue(K('default', 'steps.10.star5.gold') + ' input'), l5s = await p.inputValue(K('default', 'steps.10.star5.shard') + ' input');
  check('upgrade: "Thêm cấp" thành 11 dòng, dòng cuối star5 {gold:2000,shard:1}, không có id',
    after11 === 11 && l5g === '2000' && l5s === '1' && await p.$$eval('[data-k$="steps.10.id"]', e => e.length) === 0, after11 + ' ' + l5g + '/' + l5s);
  await p.click('[data-drop-last]');
  check('upgrade: "Bỏ cấp cuối" về lại 10 dòng', await p.$$eval(stepGold, e => e.length) === 10, '');
  await p.click('[data-drop-last]');
  check('upgrade: bỏ được cả dòng cuối đã lưu (9 dòng, tính là thay đổi)', await p.$$eval(stepGold, e => e.length) === 9 &&
    !/^Chưa sửa gì/.test(await txt('#dz-bar-count')), await txt('#dz-bar-count'));
  await p.click('#btn-discard');
  const gcell = await p.$eval('[data-k="default|growth.0.crew"]', e => ({ t: e.textContent.trim(), inputs: e.querySelectorAll('input,select,textarea').length }));
  check('upgrade: ô đầu của bao ghi "Flare" và không phải ô nhập', gcell.t === 'Flare' && gcell.inputs === 0, JSON.stringify(gcell));
  check('upgrade: bảng chỉ số có đủ dòng xác', await p.$$eval('[data-k^="default|growth."][data-k$=".hp"]', e => e.length) === DEFAULTS.upgrade[0].growth.length, '');
  await p.fill(K('default', 'growth.0.hp') + ' input', '5');
  await p.fill(K('default', 'steps.9.star3.shard') + ' input', '10');
  await p.fill(K('default', 'steps.9.star5.shard') + ' input', '5');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await p.waitForSelector('#dz-nav [data-table="upgrade"] .dz-chip--live');
  const upSave = fake.saves.filter(x => x.table === 'upgrade' && !x.dryRun).pop();
  const upDoc = upSave && upSave.docs[0];
  check('upgrade: lưu gửi steps (10 dòng) và growth bao hp 5, steps[9] star3 10 / star5 5 / star4 giữ 1',
    upDoc && upDoc.steps.length === 10 && upDoc.growth[0].crew === 'bao' && upDoc.growth[0].hp === 5 &&
    upDoc.steps[9].star3.shard === 10 && upDoc.steps[9].star5.shard === 5 && upDoc.steps[9].star4.shard === 1 &&
    JSON.stringify(upDoc.steps.slice(0, 9)) === JSON.stringify(seedSteps.slice(0, 9)) && !('maxLevel' in upDoc), upDoc ? JSON.stringify(upDoc.growth[0]) : '');
  await p.waitForTimeout(3500);
  await p.locator('.dz-fld--wide').first().screenshot({ path: process.env.UPGRADE_SHOT || (SHOTS + '/upgrade.png') });
  check('upgrade: 1280 px không tràn ngang', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), '');

  await open('feedback_link');
  const fbInputs = await p.$$eval('.dz-pane input', els => els.map(x => x.value));
  check('Link trang góp ý: tab riêng chỉ một ô, số gốc là trang góp ý của hub',
    JSON.stringify(fbInputs) === JSON.stringify(['https://poke5121999-art.github.io/survivor-web-hub/feedback.html?game=repo2d-unity']), JSON.stringify(fbInputs));
  await open('shop_rules');
  const srInputs = await p.$$eval('.dz-pane input', els => els.map(x => x.value));
  check('Luật cửa hàng không còn ô link góp ý', JSON.stringify(srInputs) === '["1"]', JSON.stringify(srInputs));
  await open('feedback_link');
  await p.fill(K('default', 'feedbackUrl') + ' input', 'https://forms.gle/abc');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const fbSave = fake.saves.filter(x => x.table === 'shop_rules' && !x.dryRun).pop();
  check('lưu ở tab Link trang góp ý ghi md_shop_rules giữ paidGemToGem, kèm hai bảng công tắc gốc',
    fbSave && JSON.stringify(fbSave.docs) === JSON.stringify([{ _id: 'default', paidGemToGem: 1, feedbackUrl: 'https://forms.gle/abc', starterBasicChars: { linh: true, dung: true, mai: true, phuc: true, son: true }, starterVipChars: { tuyet: true, nga: true, khoi: true, van: false, hai: false } }]),
    fbSave ? JSON.stringify(fbSave.docs) : 'không lưu');
  await p.locator('.dz-pane').first().screenshot({ path: SHOTS + '/feedback_link.png' });
  await open('starter_packs');
  const spInputs = await p.$$eval('.dz-pane input:not([type=checkbox])', els => els.map(x => x.value));
  check('Gói tân thủ: 9 ô của shop_rules hiện số mặc định server khi bảng chưa có trường',
    JSON.stringify(spInputs) === JSON.stringify(['20', '500', '3000', '200', '0', '1500', '5000', '500', '5']), JSON.stringify(spInputs));
  const spSwitches = await p.$$eval('.dz-pane input.dz-switch', els => els.map(x => x.getAttribute('aria-label') + '=' + (x.checked ? 1 : 0)).join(' '));
  check('Gói tân thủ: bảng chưa có công tắc thì hiện mỗi nhân vật một công tắc theo số gốc (5★ băng đang mở bật)',
    spSwitches === 'Shade=1 Quake=1 Lure=1 Hook=1 Barb=1 Seraph=1 Blink=1 Oracle=1 Frost=0 Magnet=0', spSwitches);
  await p.fill(K('default', 'starterVipCost') + ' input', '1200');
  await p.click('.dz-pane input.dz-switch[aria-label="Hook"]');
  await p.click('.dz-pane input.dz-switch[aria-label="Frost"]');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const spSave = fake.saves.filter(x => x.table === 'shop_rules' && !x.dryRun).pop();
  check('lưu ở tab Gói tân thủ chỉ ghi trường đã sửa, giữ paidGemToGem, bảng công tắc ghi trọn (Hook tắt, Frost bật)',
    spSave && JSON.stringify(spSave.docs) === JSON.stringify([{ _id: 'default', paidGemToGem: 1, feedbackUrl: 'https://forms.gle/abc', starterBasicChars: { linh: true, dung: true, mai: true, phuc: false, son: true }, starterVipChars: { tuyet: true, nga: true, khoi: true, van: true, hai: false }, starterVipCost: 1200 }]),
    spSave ? JSON.stringify(spSave.docs) : 'không lưu');
  await p.locator('.dz-pane').first().screenshot({ path: SHOTS + '/starter_packs.png' });

  fake.unlisted = ['stage_theme_houses'];
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=unlisted#stage_theme_houses');
  await p.waitForSelector('.dz-pane .dz-unserved', { timeout: 10000 }).catch(() => {});
  const unservedChip = await txt('#dz-nav [data-table="stage_theme_houses"] .dz-chip');
  const unservedPane = await p.$eval('.dz-pane', el => el.textContent.trim()).catch(() => '');
  check('bảng function chưa liệt kê: chip báo "Server chưa có", không "Đang tải"', unservedChip === 'Server chưa có', unservedChip);
  check('bảng function chưa liệt kê: khung giữa báo cần deploy gs-design', /deploy lại gs-design/.test(unservedPane) && !/Đang tải/.test(unservedPane), unservedPane.slice(0, 120));
  fake.unlisted = [];

  // Nút ▶ nghe thử tiếng: mỗi audio.vol.<cue> có nút (mờ nếu nguồn Sonniss), tệp có thật, bấm không lỗi, voice.duck có nút nghe mức hạ.
  const SR = realLabels.window.DESIGN_LABELS.stage_rules.fields;
  const volKeys = Object.keys(SR).filter(k => /^audio\.vol\.[a-z_]+$/.test(k));
  const withSfx = volKeys.filter(k => SR[k].sfx);
  const sfxFiles = withSfx.filter(k => !SR[k].sfxLocked).map(k => SR[k].sfx);
  check('nhãn: 78 audio.vol, mọi trường sfx có base số hợp lệ', volKeys.length === 78 && withSfx.every(k => typeof SR[k].base === 'number' && SR[k].base > 0 && SR[k].base <= 1),
    volKeys.length + ' khoá');
  check('tệp data/sfx/<cue>.ogg + .mp3 có đủ cho cue có nút; cue Sonniss (tick, ui_click) KHÔNG có tệp',
    sfxFiles.every(c => fs.existsSync(path.join(ROOT, 'data/sfx', c + '.ogg')) && fs.existsSync(path.join(ROOT, 'data/sfx', c + '.mp3'))) &&
    withSfx.filter(k => SR[k].sfxLocked).every(k => !fs.existsSync(path.join(ROOT, 'data/sfx', SR[k].sfx + '.ogg'))),
    sfxFiles.length + ' cue');
  const vols = {}; volKeys.forEach(k => { vols[k.slice(10)] = 1; });
  fake.mutate('stage_rules', d => { d[0].audio = Object.assign({}, d[0].audio, { vol: vols }); d[0].voice = Object.assign({}, d[0].voice, { duck: 0.45 }); });
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=sfx#stage_rules');
  await p.waitForSelector('.dz-pane .dz-play', { timeout: 10000 }).catch(() => {});
  const btns = await p.$$eval('.dz-play', els => els.map(e => ({ cue: e.dataset.sfx, dis: e.disabled })));
  check('74 cue có nút ▶ (tick, ui_click và music mờ; 3 cue tổng hợp dread, drip, rain và độ to chung door không có nút) + 1 nút nghe mức hạ',
    withSfx.length === 74 && btns.length === withSfx.length + 1 && btns.filter(x => x.dis).length === 3, btns.length + ' nút, ' + btns.filter(x => x.dis).length + ' mờ');
  const served = [];
  p.on('response', r => { if (/data\/sfx\//.test(r.url())) served.push(r.status() + ' ' + r.url().split('/').pop()); });
  const hitBtn = p.locator('.dz-play[data-sfx="hit"]').first();
  await hitBtn.click();
  await p.waitForTimeout(1200);
  check('bấm ▶ hit tải đúng tệp, 200, không lỗi', served.length >= 1 && served.every(x => /^200 hit\.(ogg|mp3)$/.test(x)), served.join(','));
  await p.locator('.dz-play[data-sfx="room"]').last().click();
  await p.waitForTimeout(800);
  check('bấm ▶ nghe mức hạ (voice.duck) tải tiếng mẫu', served.some(x => /^200 room\./.test(x)), served.join(','));

  // Vòng tối quanh người (camera.near*): doc live chưa có khoá thì hiện số gốc từ nhãn (def), lưu mà không sửa thì KHÔNG ghi khoá, sửa một ô thì chỉ ghi ô đó.
  fake.mutate('stage_rules', d => { d[0].camera = { viewMin: 0.8, viewMax: 1.25, multiViewMax: 1, viewDefault: 1 }; d[0].shuffleThemes = true; });
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=near#stage_rules');
  await p.waitForSelector(K('default', 'camera.nearR') + ' input', { timeout: 10000, state: 'attached' }).catch(() => {});
  const nearVals = await p.$$eval('[data-k^="default|camera.near"] input', els => els.map(e => e.closest('[data-k]').getAttribute('data-k').slice(8) + '=' + e.value));
  check('camera.near*: doc live thiếu khoá vẫn hiện đủ 6 ô với số gốc 31,32,38,6,13 và sau tường 0', nearVals.sort().join(',') === 'camera.nearB=38,camera.nearBehindWall=0,camera.nearG=32,camera.nearIn=6,camera.nearOut=13,camera.nearR=31', nearVals.join(','));
  const friendVals = await p.$$eval('[data-k^="default|features.friends."] input', els => els.map(e => e.closest('[data-k]').getAttribute('data-k').slice(8) + '=' + e.value));
  check('features.friends.*: doc live thiếu khoá vẫn hiện 18 ô số gốc của server (inviteGapSec 30, pollSec 90, listPollSec 20)', friendVals.length === 18 && friendVals.includes('features.friends.inviteGapSec=30') && friendVals.includes('features.friends.pollSec=90') && friendVals.includes('features.friends.listPollSec=20'), friendVals.join(','));
  await p.fill(K('default', 'camera.nearR') + ' input', '20');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const nearSave = fake.saves.filter(x => x.table === 'stage_rules' && !x.dryRun).pop();
  const nc = nearSave && nearSave.docs[0].camera;
  check('lưu sửa nearR=20: camera chỉ thêm nearR, không ghi nearG/B/In/Out còn ở số gốc', nc && nc.nearR === 20 && !('nearG' in nc) && !('nearB' in nc) && !('nearIn' in nc) && !('nearOut' in nc) && nc.viewMin === 0.8, JSON.stringify(nc));

  // Khoá cấp một có def (endless_rules.pad*, 2026-12-10): DEV chưa có khoá thì vẫn hiện ô với số gốc; lưu chỉ ghi ô vừa sửa.
  fake.mutate('endless_rules', d => { ['padOn', 'padMode', 'padEvery', 'padStep', 'maxExtraPads', 'padFromHouse'].forEach(k => { delete d[0][k]; }); });
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=pads#endless_rules');
  await p.waitForSelector(K('default', 'padEvery') + ' input', { timeout: 10000, state: 'attached' }).catch(() => {});
  const padVals = await p.$$eval('[data-k^="default|pad"] input, [data-k="default|maxExtraPads"] input', els => els.map(e => e.closest('[data-k]').getAttribute('data-k').slice(8) + '=' + e.value));
  check('endless_rules pad*: doc live thiếu khoá vẫn hiện đủ 6 ô với số gốc', padVals.sort().join(',') === 'maxExtraPads=5,padEvery=3,padFromHouse=5,padMode=1,padOn=1,padStep=1', padVals.join(','));
  // offlineStartMaxSec (cloudcode !197, 2026-12-12): doc chưa có khoá thì hiện số gốc 1800 của server.
  const offMax = await p.$eval(K('default', 'offlineStartMaxSec') + ' input', e => e.value).catch(() => null);
  check('endless_rules offlineStartMaxSec: doc thiếu khoá vẫn hiện ô với số gốc 1800', offMax === '1800', String(offMax));
  await p.fill(K('default', 'padEvery') + ' input', '4');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const padSave = fake.saves.filter(x => x.table === 'endless_rules' && !x.dryRun).pop();
  const pd = padSave && padSave.docs[0];
  check('lưu sửa padEvery=4: chỉ ghi padEvery, 5 khoá pad còn ở số gốc không ghi', pd && pd.padEvery === 4 && !('padOn' in pd) && !('padMode' in pd) && !('padStep' in pd) && !('maxExtraPads' in pd) && !('padFromHouse' in pd) && pd.roomEvery === 2, JSON.stringify(pd));

  // audio.vol trên DEV chỉ có vài khoá (2026-12-03: 36/73, thiếu cả 8 khoá cửa nhà): khoá vắng vẫn hiện thanh với số mặc định của game (def),
  // lưu chỉ ghi khoá vừa sửa, các khoá vắng khác để trống để game giữ số của nó.
  fake.mutate('stage_rules', d => { d[0].audio = Object.assign({}, d[0].audio, { vol: { hinge_open: 0.7, hinge_close: 0.8 } }); });
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=voldef#stage_rules');
  await p.waitForSelector(K('default', 'audio.vol.door_vampire_open') + ' input', { timeout: 10000, state: 'attached' }).catch(() => {});
  const volShown = await p.$$eval(['door_vampire_open', 'door', 'trap_fire', 'loot_drop', 'hinge_open'].map(k => `[data-k="default|audio.vol.${k}"] input`).join(','),
    els => els.map(e => e.closest('[data-k]').getAttribute('data-k').slice(18) + '=' + e.value).sort().join(','));
  check('audio.vol: khoá vắng trên DEV hiện thanh với số mặc định (cửa ma cà rồng 100%, cửa chung 70%, bẫy lửa 50%, thả đồ 50%), khoá có sẵn giữ số DEV',
    volShown === 'door=70,door_vampire_open=100,hinge_open=70,loot_drop=50,trap_fire=50', volShown);
  await p.fill(K('default', 'audio.vol.door_vampire_open') + ' input', '60');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const volSave = fake.saves.filter(x => x.table === 'stage_rules' && !x.dryRun).pop();
  const savedVol = volSave && volSave.docs[0].audio && volSave.docs[0].audio.vol;
  check('lưu cửa ma cà rồng 60%: chỉ thêm door_vampire_open 0.6, không ghi door / trap_fire / loot_drop còn ở số mặc định',
    savedVol && savedVol.door_vampire_open === 0.6 && savedVol.hinge_open === 0.7 && savedVol.hinge_close === 0.8 && !('door' in savedVol) && !('trap_fire' in savedVol) && !('loot_drop' in savedVol), JSON.stringify(savedVol));

  // Não bot chỉnh online (stage_rules.bot, client G23_BotOnline, 2026-12-07): doc live chưa có khoá bot.* thì hiện số / kiểu code (def),
  // đổi kiểu mimic sang Đánh–lùi thì lưu đúng bot.tactics.mimic, không ghi các ô còn ở số code.
  fake.mutate('stage_rules', d => { d[0].bot = { supLootScale: 9 }; });
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=botonline#stage_rules');
  await p.waitForSelector(K('default', 'bot.tactics.mimic') + ' select', { timeout: 10000, state: 'attached' }).catch(() => {});
  const botShown = await p.$$eval('[data-k^="default|bot."] input, [data-k^="default|bot."] select',
    els => els.map(e => e.closest('[data-k]').getAttribute('data-k').slice(8) + '=' + e.value).sort().join(','));
  check('bot.*: khoá vắng hiện số code (tàng hình 1, bất tử 1, Thiên Thần 0,25 s, mimic lách, joker đánh–lùi)',
    /bot\.invisibleIgnoreFoes=1/.test(botShown) && /bot\.invulnerableCharge=1/.test(botShown) && /bot\.castAngelShotSec=0[.,]25/.test(botShown)
      && /bot\.tactics\.mimic=slip/.test(botShown) && /bot\.tactics\.joker=kite/.test(botShown), botShown.slice(0, 300));
  await p.selectOption(K('default', 'bot.tactics.mimic') + ' select', 'kite');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const botSave = fake.saves.filter(x => x.table === 'stage_rules' && !x.dryRun).pop();
  const sb = botSave && botSave.docs[0].bot;
  check('lưu mimic = Đánh–lùi: bot chỉ thêm tactics.mimic, giữ supLootScale, không ghi ô còn ở số code',
    sb && sb.supLootScale === 9 && sb.tactics && sb.tactics.mimic === 'kite' && Object.keys(sb.tactics).length === 1 && !('invisibleIgnoreFoes' in sb) && !('castAngelShotSec' in sb),
    JSON.stringify(sb));

  // Cách bot xử từng loại bẫy (stage_rules.bot.traps + bot.hazPad, client G23_BotOnline, 2026-12-07): khoá vắng hiện kiểu code (def),
  // đổi gai sang Canh nhịp và vũng độc sang Mặc kệ thì lưu đúng bot.traps.gai / doc, không ghi các ô còn ở kiểu code, không đụng bot.hazPad.
  fake.mutate('stage_rules', d => { d[0].bot = { supLootScale: 9 }; });
  await p.goto(BASE + '/design.html?api=/gs&poll=300&r=bottraps#stage_rules');
  await p.waitForSelector(K('default', 'bot.traps.gai') + ' select', { timeout: 10000, state: 'attached' }).catch(() => {});
  const trapShown = await p.$$eval('[data-k^="default|bot.traps."] select, [data-k="default|bot.hazPad"] input',
    els => els.map(e => e.closest('[data-k]').getAttribute('data-k').slice(8) + '=' + e.value).sort().join(','));
  check('bot.traps: khoá vắng hiện kiểu code (gai/băng/lửa/laser vòng, vũng độc / bẫy khói như code) và lề 8 px',
    /bot\.traps\.gai=detour/.test(trapShown) && /bot\.traps\.bang=detour/.test(trapShown) && /bot\.traps\.lua=detour/.test(trapShown) && /bot\.traps\.tia=detour/.test(trapShown)
      && /bot\.traps\.doc=react/.test(trapShown) && /bot\.traps\.khoi=react/.test(trapShown) && /bot\.hazPad=8/.test(trapShown), trapShown.slice(0, 300));
  await p.selectOption(K('default', 'bot.traps.gai') + ' select', 'wait');
  await p.selectOption(K('default', 'bot.traps.doc') + ' select', 'ignore');
  await p.click('#btn-review');
  await dryDone();
  await p.click('#btn-save');
  await barGone();
  const trapSave = fake.saves.filter(x => x.table === 'stage_rules' && !x.dryRun).pop();
  const st = trapSave && trapSave.docs[0].bot;
  check('lưu gai = Canh nhịp, vũng độc = Mặc kệ: bot.traps chỉ có gai + doc, giữ supLootScale, không ghi bang / lua / tia / khoi / hazPad còn ở số code',
    st && st.supLootScale === 9 && st.traps && st.traps.gai === 'wait' && st.traps.doc === 'ignore' && Object.keys(st.traps).length === 2 && !('hazPad' in st) && (!st.tactics || Object.keys(st.tactics).length === 0),
    JSON.stringify(st));

  // Nâng cấp vũ khí (repo-client agent/weapon-up): bảng chưa dán nên hiện số gốc trong game.
  await open('weapon_upgrade');
  const navWu = await txt('#dz-nav [data-table="weapon_upgrade"]');
  check('weapon_upgrade có trong thanh bên với tên tiếng Việt', navWu.startsWith('Nâng cấp vũ khí'), navWu);
  const wuGold = await p.$eval('[data-k="default|goldPerLevel"] input', el => el.value).catch(() => null);
  check('weapon_upgrade: Vàng mỗi cấp hiện số gốc 3000', wuGold === String(DEFAULTS.weapon_upgrade[0].goldPerLevel), String(wuGold));
  const wuPane = await txt('.dz-pane');
  check('weapon_upgrade: nhãn tiếng Việt (Cấp tối đa, Bảo hiểm, Đặc tính 5 bậc)', ['Cấp tối đa', 'Bảo hiểm: mỗi', 'Đặc tính 5 bậc'].every(x => wuPane.includes(x)), wuPane.slice(0, 80));
  await p.screenshot({ path: SHOTS + '/weapon-upgrade.png', fullPage: true });

  // Nâng cấp hero 20 cấp (cloudcode upgrade_v2): số gốc là bảng đang dùng, không cho thêm bớt cấp ở đây vì phải khớp plan.
  await open('upgrade_v2');
  const u2 = await txt('.dz-pane');
  check('upgrade_v2: nói rõ app mới đang dùng số gốc của server', /đang dùng đúng các số gốc này/.test(u2), u2.slice(80, 160));
  check('upgrade_v2: tên và nhãn tiếng Việt', ['20 cấp', 'Loại từng cấp', 'Hiệu ứng từng cung', 'Cấp giảm hồi chiêu của từng xác'].every(x => u2.includes(x)), u2.slice(0, 80));
  const u2Gold = await p.$eval('[data-k="default|steps.19.star3.gold"] input', el => el.value).catch(() => null);
  check('upgrade_v2: giá cấp 20 của 3★ là 18000', u2Gold === '18000', String(u2Gold));
  const u2Plan = await p.$eval('[data-k="default|plan.0"] select', el => el.value + ' ' + el.options.length).catch(() => null);
  check('upgrade_v2: loại cấp là ô chọn 3 mục', u2Plan === 'cung 3', String(u2Plan));
  check('upgrade_v2: ô loại cấp ghi số cấp, giá từng cấp đứng trước hiệu ứng', u2.includes('Cấp 20') && u2.lastIndexOf('0 → 1') > 0 && u2.lastIndexOf('0 → 1') < u2.lastIndexOf('Hiệu ứng từng cung') && u2.includes('Lần 2 ở cấp'), u2.slice(80, 200));
  check('upgrade_v2: không có nút Thêm cấp / Bỏ cấp cuối', !u2.includes('Thêm cấp') && !u2.includes('Bỏ cấp cuối'));
  await p.screenshot({ path: SHOTS + '/upgrade-v2.png', fullPage: true });
  await p.click('#btn-review');
  await dryDone();
  const overTxt = await txt('label[for="dz-takes-over"]');
  const locked = await p.$eval('#btn-save', e => e.disabled);
  await p.check('#dz-takes-over');
  check('upgrade_v2: tạo bảng phải tích xác nhận có tên môi trường', locked && /app mới trên DEV dùng giá và chỉ số 20 cấp theo bảng này/.test(overTxt) && !(await p.$eval('#btn-save', e => e.disabled)), overTxt);
  await p.uncheck('#dz-takes-over');
  check('upgrade_v2: bỏ tích thì nút khoá lại', await p.$eval('#btn-save', e => e.disabled));
  await p.click('#btn-back');

  const e = errs.filter(x => !/favicon|404/.test(x));
  check('không lỗi console', e.length === 0, e.slice(0, 2).join(' | '));

  await b.close();
  srv.close();
  console.log(out.join('\n'));
  console.log('\n' + '═'.repeat(52));
  console.log('  ' + (fail ? 'FAIL' : 'PASS') + '   ĐẠT ' + pass + '   HỎNG ' + fail);
  console.log('═'.repeat(52));
  process.exit(fail ? 1 : 0);
})();
