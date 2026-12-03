/*
 * Tab Skins, nhóm "7 ngày" của Nhiệm vụ và nút "Đưa lên LIVE" của trang design (design.html), nhãn THẬT (data/design-labels.js).
 * Chạy qua HTTP thật với: một proxy gs-design GIẢ (list/get/save/upload_skin/event_targets) và một cổng LIVE GIẢ (/fakegs/rpc/p:
 * AUTH_DEVICE, LIVE_CONFIG_GET/SET/HISTORY) trong tiến trình này. Không gọi GameSpark nào, không bao giờ chạm LIVE thật.
 *
 *   node test/design-skins.js      (SHOTS=thư-mục để đổi chỗ lưu ảnh; PW / PW_CHANNEL như design-editor.js)
 */
const PW = process.env.PW || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright';
const { chromium } = require(PW);
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || path.join(os.tmpdir(), 'design-skins');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

// ---- PNG tạo trong bộ nhớ (RGBA 8 bit) ----
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// noise: byte ngẫu nhiên, nén mức 0, để vượt giới hạn dung lượng; còn lại tô màu theo ô (mỗi cột một màu) để nhìn được hoạt hình.
function makePng(w, h, noise, cols) {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (1 + w * 4) + 1 + x * 4;
      if (noise) { raw[o] = Math.random() * 256; raw[o + 1] = Math.random() * 256; raw[o + 2] = Math.random() * 256; raw[o + 3] = 255; }
      else { const c = Math.floor(x / (w / (cols || 1))); raw[o] = 40 + c * 35; raw[o + 1] = y < h / 2 ? 160 : 90; raw[o + 2] = 200 - c * 20; raw[o + 3] = 255; }
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: noise ? 0 : 6 })), chunk('IEND', Buffer.alloc(0))]);
}

function hashDocs(docs) {
  const sortKeys = v => Array.isArray(v) ? v.map(sortKeys)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
  const sorted = docs.slice().sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0)).map(sortKeys);
  return crypto.createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
}
const clone = (v) => JSON.parse(JSON.stringify(v));

const HOUR = 3600e3;
const D7_TASKS = [];
['runs', 'loot', 'skills', 'kills', 'floors', 'pulls', 'quick'].forEach((m, i) => {
  D7_TASKS.push({ id: 's' + (i + 1) + 'a', day: i + 1, text: 'Task ' + (i + 1) + 'a', metric: m, need: 1 });
  D7_TASKS.push({ id: 's' + (i + 1) + 'b', day: i + 1, text: 'Task ' + (i + 1) + 'b', metric: 'vents', need: 2 });
});
const D7 = { _id: 'd7', deadlineDays: 10, list: D7_TASKS,
  dayRewards: [{ gold: 2000, gem: 60 }, { gold: 3000 }, { gem: 80 }, { gold: 4000 }, { gem: 90 }, { ticketX: 1 }, { skin: 'bao_lady', ticketX: 1, gem: 100 }] };

const quests = JSON.parse(fs.readFileSync('D:/REPO_Meta/gamespark-config/quests.json', 'utf8')).concat([D7]);
const crewDocs = [{ _id: 'bao', name: 'Bao' }, { _id: 'lan', name: 'Lan' }, { _id: 'tien', name: 'Tien' }];

let BASE = '';
const PNG_STILL = makePng(64, 128, false, 1), PNG_WALK = makePng(384, 128, false, 6);
const storedImg = {}; // sha -> Buffer, served at /img/<sha>.png
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
storedImg[sha(PNG_STILL)] = PNG_STILL; storedImg[sha(PNG_WALK)] = PNG_WALK;
const imgOf = (png, w, h, n) => Object.assign({ url: () => BASE + '/img/' + sha(png) + '.png', sha256: sha(png), bytes: png.length, w, h }, n ? { n } : {});
const resolveUrl = (o) => (o ? Object.assign({}, o, { url: o.url() }) : o);

function devSkins() {
  return [
    { _id: 'bao_lady', crew: 'bao', name: 'Flare Lady', ver: 1, price: [{ cur: 'gem', amount: 300 }, { cur: 'gold', amount: 50000 }], source: 'shop',
      from: 0, until: 0, order: 10, on: true, still: resolveUrl(imgOf(PNG_STILL, 64, 128)), walk: resolveUrl(imgOf(PNG_WALK, 384, 128, 6)) },
    { _id: 'lan_new', crew: 'lan', name: 'Lan Night', ver: 1, price: [], source: 'quest7d', from: 0, until: 0, order: 20, on: false },
  ];
}

const fake = {
  // Bảng trên DEV (qua proxy). Mọi bảng khác "chưa dán".
  tables: { skins: devSkins(), quests: clone(quests), crew: clone(crewDocs) },
  saves: [], uploads: [], liveCalls: [],
  // Bảng LIVE (cổng giả): bao_lady cũ giá khác, một skin chỉ có trên LIVE, quests daily khác DEV.
  live: {
    skins: { rev: 7, source: 'live', docs: [
      { _id: 'bao_lady', crew: 'bao', name: 'Flare Lady', ver: 1, price: [{ cur: 'gem', amount: 250 }], source: 'shop', from: 0, until: 0, order: 10, on: false },
      { _id: 'old_skin', crew: 'tien', name: 'Old One', ver: 1, price: [], source: 'event', from: 0, until: 0, order: 99, on: true }] },
    quests: { rev: 3, source: 'live', docs: (() => { const q = clone(quests); q.find(d => d._id === 'daily').pick = 99; return q; })() },
    crew: { rev: 1, source: 'md', docs: clone(crewDocs) },
  },
  liveHistory: [],
  view(n) { const d = this.tables[n]; return { exists: !!d, docs: d || [], hash: hashDocs(d || []) }; },
};

let KNOWN = [];

function proxy(body, auth) {
  if (auth !== 'Bearer tok') return [401, { ok: false, error: { code: 'UNAUTHENTICATED', message: 'token sai' } }];
  if (body.action === 'list') { const tables = {}; KNOWN.forEach(n => { tables[n] = fake.view(n); }); return [200, { ok: true, tables }]; }
  if (body.action === 'guard' || body.action === 'gate') return [200, { ok: true, rows: [], meters: {}, month: '2026-11', exists: false, doc: {} }];
  if (body.action === 'event_targets') return [200, { ok: true, targets: { live: { base: BASE + '/fakegs', project: 'p', apiKey: 'k', apiSecret: 's' } } }];
  if (body.action === 'upload_skin') {
    const buf = Buffer.from(body.data, 'base64');
    const h = sha(buf);
    fake.uploads.push({ kind: body.kind, n: body.n, bytes: buf.length, sha: h });
    storedImg[h] = buf;
    return [200, { ok: true, url: BASE + '/img/' + h + '.png', sha256: h, bytes: buf.length, w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }];
  }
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

// Cổng LIVE giả: đúng hình LIVE_CONFIG_* mà trang đọc (js/design.js liveCall).
function gateway(body) {
  fake.liveCalls.push(body);
  const t = body['@t'];
  if (t === 'AUTH_DEVICE') return { ok: true, accessToken: 'live-tok', expiresAt: Math.floor(Date.now() / 1000) + 3600, playerId: 'player_fake', deviceSecret: 'rot' };
  if (t === 'LIVE_CONFIG_GET') {
    const tables = {};
    Object.keys(fake.live).forEach(n => { tables[n] = { docs: fake.live[n].docs, rev: fake.live[n].rev, source: fake.live[n].source }; });
    return { ok: true, meJson: JSON.stringify({ playerId: 'player_fake', allowed: true, label: 'test' }), tableJson: JSON.stringify({ tables }) };
  }
  if (t === 'LIVE_CONFIG_SET') {
    const cur = fake.live[body.table];
    if (!cur) return { ok: false, error: { code: 'LIVE_DOCS_INVALID', message: 'bảng lạ' } };
    if (Number(body.baseRev) !== cur.rev) return { ok: false, error: { code: 'LIVE_EDIT_CONFLICT', message: 'rev đã đổi' } };
    const docs = JSON.parse(body.docsJson);
    const cells = [];
    docs.forEach(d => { const o = cur.docs.find(x => x._id === d._id); if (!o || hashDocs([o]) !== hashDocs([d])) cells.push({ p: d._id, from: '', to: '' }); });
    if (!body.dryRun) {
      fake.liveSets.push({ table: body.table, docs, baseRev: Number(body.baseRev) });
      cur.docs = docs; cur.rev++;
      fake.liveHistory.unshift({ table: body.table, atVn: '2026-11-30 21:00', label: 'test', playerId: 'player_fake', env: 'live', changes: cells.map(c => ({ p: c.p, from: '', to: '' })) });
    }
    return { ok: true, applied: !body.dryRun, changesJson: JSON.stringify(cells) };
  }
  if (t === 'LIVE_CONFIG_HISTORY') return { ok: true, rowsJson: JSON.stringify(fake.liveHistory.slice(0, body.limit || 50)), next: null };
  return { ok: false, error: { code: 'UNKNOWN_TYPE', message: t } };
}
fake.liveSets = [];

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
      const m = u.match(/^\/img\/([0-9a-f]{64})\.png$/);
      if (m) { const b = storedImg[m[1]]; if (!b) { rs.writeHead(404); rs.end(); return; } rs.writeHead(200, { 'Content-Type': 'image/png' }); rs.end(b); return; }
      fs.readFile(path.join(ROOT, u === '/' ? '/index.html' : u), (e, b) => {
        if (e) { rs.writeHead(404); rs.end('no'); return; }
        rs.writeHead(200, { 'Content-Type': MIME[path.extname(u)] || 'application/octet-stream' }); rs.end(b);
      });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

let pass = 0, failN = 0;
const out = [];
function check(name, ok, detail) {
  if (ok) { pass++; out.push('  ✔ ' + name + (detail ? '  — ' + detail : '')); }
  else { failN++; out.push('  ✘ ' + name + (detail ? '  — ' + detail : '')); }
}
const K = (id, p) => `[data-k="${id}|${p}"]`;

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const core = await import(require('url').pathToFileURL(path.join(ROOT, 'supabase/functions/gs-design/core.js')).href);
  KNOWN = core.KNOWN;
  // skinRule (server): từng luật của hợp đồng VFX skin. Mỗi ca đổi một chỗ trên một skin hợp lệ rồi đọc lý do bị từ chối.
  {
    const img = (n) => ({ url: 'https://x.test/a.png', sha256: 'a'.repeat(64), bytes: 10, w: 48 * n, h: 48, n, fps: 24 });
    const base = { _id: 'vfx_t', crew: 'bao', name: 'T', ver: 1, price: [], source: 'shop', on: true };
    const rule = (vfx, extra) => core.skinRule({ ...base, ...extra, vfx });
    const ok = { a: { ...img(8), follow: true, layer: 'behind' }, b: { ...img(6), start: { on: 'frame', of: 'a', frame: 7 }, layer: 'top', order: 99, dx: -480, dy: 480, size: 960 } };
    check('skinRule VFX: object đầy đủ hợp lệ, dòng cũ chỉ có ảnh cast hợp lệ, vfxMode không có vfx vô hại',
      rule(ok) === null && rule({ cast: img(8) }) === null && core.skinRule({ ...base, vfxMode: 'add' }) === null && rule({ w: { ...img(4), start: { on: 'always' }, follow: true } }) === null, String(rule(ok)));
    const bad = [
      ['vfxMode lạ', null, /vfxMode.*replace, add/, { vfxMode: 'mix' }],
      ['behind không follow', { a: { ...img(8), layer: 'behind' } }, /behind chỉ dùng khi bật follow/],
      ['front follow false', { a: { ...img(8), layer: 'front', follow: false } }, /front chỉ dùng khi bật follow/],
      ['always không follow', { a: { ...img(8), start: { on: 'always' }, play: 'loop' } }, /luôn hiện.*bật follow/],
      ['always play once', { a: { ...img(8), start: { on: 'always' }, follow: true, play: 'once' } }, /play là loop/],
      ['loop không always', { a: { ...img(8), play: 'loop' } }, /loop chỉ đi với/],
      ['frame of không có', { a: { ...img(8), start: { on: 'frame', of: 'zz', frame: 0 } } }, /không có phần VFX nào tên đó/],
      ['frame of chính nó', { a: { ...img(8), start: { on: 'frame', of: 'a', frame: 0 } } }, /chính nó/],
      ['frame of phần always', { a: { ...img(8), start: { on: 'always' }, follow: true }, b: { ...img(8), start: { on: 'frame', of: 'a', frame: 0 } } }, /luôn hiện, không có khung/],
      ['frame vòng', { a: { ...img(8), start: { on: 'frame', of: 'b', frame: 0 } }, b: { ...img(8), start: { on: 'frame', of: 'c', frame: 0 } }, c: { ...img(8), start: { on: 'frame', of: 'a', frame: 0 } } }, /thành vòng/],
      ['frame >= n', { a: img(8), b: { ...img(8), start: { on: 'frame', of: 'a', frame: 8 } } }, /vượt số khung \(8\)/],
      ['frame âm', { a: img(8), b: { ...img(8), start: { on: 'frame', of: 'a', frame: -1 } } }, /start\.frame/],
      ['start.on lạ', { a: { ...img(8), start: { on: 'later' } } }, /start\.on/],
      ['at âm', { a: { ...img(8), start: { on: 'skill', at: -1 } } }, /start\.at/],
      ['before thiếu', { a: { ...img(8), start: { on: 'skillEnd' } } }, /start\.before/],
      ['play lạ', { a: { ...img(8), play: 'twice' } }, /\.play/],
      ['anchor lạ', { a: { ...img(8), anchor: 'hand' } }, /\.anchor/],
      ['layer lạ', { a: { ...img(8), layer: 'sky' } }, /\.layer/],
      ['dx 481', { a: { ...img(8), dx: 481 } }, /\.dx.*-480 đến 480/],
      ['dy -481', { a: { ...img(8), dy: -481 } }, /\.dy/],
      ['size 0', { a: { ...img(8), size: 0 } }, /\.size/],
      ['size 961', { a: { ...img(8), size: 961 } }, /\.size/],
      ['order 100', { a: { ...img(8), order: 100 } }, /\.order/],
      ['order 1,5', { a: { ...img(8), order: 1.5 } }, /\.order/],
      ['glow chuỗi', { a: { ...img(8), glow: 'yes' } }, /\.glow/],
      ['9 phần', Object.fromEntries('abcdefghi'.split('').map(k => [k, img(8)])), /tối đa 8 phần/],
    ];
    for (const [n, vfx, re, extra] of bad) {
      const r = vfx ? rule(vfx, extra) : core.skinRule({ ...base, ...extra, vfx: { a: img(8) } });
      check('skinRule VFX từ chối: ' + n, typeof r === 'string' && re.test(r), String(r));
    }
  }
  const srv = await serve();
  BASE = 'http://127.0.0.1:' + srv.address().port;
  // Dựng lại dữ liệu có URL ảnh sau khi biết cổng.
  fake.tables.skins = devSkins();
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Ho_Chi_Minh' });
  await ctx.addInitScript(() => {
    window.__SKIN_ART_UPLOAD_FORCE = true;   // bộ test cũ chạy với cờ SKIN_ART_UPLOAD bật; ca cuối kiểm cờ tắt
    localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 't@x', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  p.on('dialog', d => d.accept());
  const txt = sel => p.$eval(sel, e => e.textContent.trim());
  const overflow = () => p.evaluate(() => ({ doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    pane: document.getElementById('dz-pane').scrollWidth - document.getElementById('dz-pane').clientWidth }));
  const dryDone = () => p.waitForFunction(() => /GameSpark báo/.test(document.getElementById('dz-dry').textContent));
  const barGone = () => p.waitForFunction(() => /^Chưa sửa gì/.test(document.getElementById('dz-bar-count').textContent));

  try {
    await p.goto(BASE + '/design.html?api=/gs&poll=60000');
    await p.waitForSelector('#dz-nav .dz-chip--live');

    // ---------- 0) hàm thuần: trình duyệt và proxy cùng một luật ảnh ----------
    const cases = [
      ['still', 0, 1000, { w: 64, h: 128 }], ['still', 0, 1000, { w: 64, h: 127 }], ['still', 0, 1000, null], ['still', 0, 600 * 1024, { w: 64, h: 128 }],
      ['still', 0, 1000, { w: 2049, h: 128 }], ['still', 0, 1000, { w: 64, h: 2050 }], ['walk', 6, 1000, { w: 384, h: 128 }], ['walk', 5, 1000, { w: 384, h: 128 }],
      ['walk', 0, 1000, { w: 384, h: 128 }], ['walk', 33, 1000, { w: 396, h: 128 }], ['walk', 1.5, 1000, { w: 384, h: 128 }], ['other', 0, 1, { w: 1, h: 2 }],
    ];
    const browser = await p.evaluate(cs => cs.map(c => window.DesignEditor.skinImageError(c[0], c[1], c[2], c[3])), cases);
    const server = cases.map(c => core.skinImageError(c[0], c[1], c[2], c[3]));
    check('luật ảnh skin: trình duyệt và proxy trả cùng một lời cho 12 ca', JSON.stringify(browser) === JSON.stringify(server) &&
      browser.filter(Boolean).length === 10, JSON.stringify(browser.map(x => x && x.slice(0, 22))));
    const sz = await p.evaluate(b64 => { const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return window.DesignEditor.pngSize(u); }, PNG_WALK.toString('base64'));
    check('đọc cỡ PNG từ IHDR (384×128)', sz && sz.w === 384 && sz.h === 128, JSON.stringify(sz));

    // ---------- 1) tab Skins ----------
    const navTitle = await txt('#dz-nav [data-table="skins"] .dz-nav__title');
    check('sidebar có tab Skins', /Skins/.test(navTitle), navTitle);
    await p.click('#dz-nav [data-table="skins"]');
    await p.waitForSelector('.dz-skin');
    const ids = await p.$$eval('.dz-skin', els => els.map(e => e.getAttribute('data-id')));
    check('một thẻ cho mỗi dòng, xếp theo thứ tự hiện', ids.join(',') === 'bao_lady,lan_new', ids.join(','));
    const ov1 = await overflow();
    check('tab Skins ở 1280 px không tràn ngang', ov1.doc <= 0 && ov1.pane <= 0, JSON.stringify(ov1));
    const pv = await p.$eval('.dz-skin[data-id="bao_lady"] [data-pv="walk"]', e => ({ n: e.getAttribute('data-n'), anim: getComputedStyle(e).animationName,
      steps: getComputedStyle(e).animationTimingFunction, bg: getComputedStyle(e).backgroundImage.slice(0, 30), w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }));
    check('xem trước đi bộ: hoạt hình dz-walk, steps(6), khung 96 px cao', pv.n === '6' && pv.anim === 'dz-walk' && /steps\(6/.test(pv.steps) && pv.h === 96, JSON.stringify(pv));
    const still = await p.$eval('.dz-skin[data-id="bao_lady"] [data-pv="still"]', e => ({ w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }));
    check('xem trước ảnh đứng: chỉ hàng trên (64 px ngang × 96 cao ứng với 64×64 ×1,5)', still.h === 96 && still.w === 96, JSON.stringify(still));
    const none = await p.$eval('.dz-skin[data-id="lan_new"] .dz-skin__none', e => e.textContent);
    check('skin chưa có ảnh riêng: báo dùng art có sẵn trong game', /art có sẵn/.test(none), none);
    // đo thật: ảnh đã tải được (độ rộng ảnh nền hợp lệ) — gọi Image với cùng URL
    const loaded = await p.evaluate(u => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = u; }), BASE + '/img/' + sha(PNG_WALK) + '.png');
    check('ảnh walk tải được từ URL của dòng', loaded && loaded[0] === 384 && loaded[1] === 128, JSON.stringify(loaded));
    await p.screenshot({ path: path.join(SHOTS, 'skins-tab.png'), fullPage: true });

    // ---------- 2) sửa trường, giá, thời gian bán ----------
    const C = (id, f) => `.dz-skin[data-id="${id}"] ${K(id, f)}`;
    const crewOpts = await p.$$eval(C('bao_lady', 'crew') + ' option', os => os.map(o => o.value + '=' + o.textContent));
    check('dropdown xác lấy từ bảng characters', crewOpts.join('|') === '=(chọn xác)|bao=Bao (bao)|lan=Lan (lan)|tien=Tien (tien)', crewOpts.join('|'));
    const srcOpts = await p.$$eval(C('bao_lady', 'source') + ' option', os => os.map(o => o.value));
    check('nguồn: shop / 7 ngày / sự kiện', srcOpts.join(',') === 'shop,quest7d,event', srcOpts.join(','));
    const curOpts = await p.$$eval(C('bao_lady', 'price.0.cur') + ' option', os => os.map(o => o.value));
    check('loại tiền: gold / gem / ticketX / paidGem (Ngọc nạp)', curOpts.join(',') === 'gold,gem,ticketX,paidGem', curOpts.join(','));
    await p.fill(C('bao_lady', 'name') + ' input', 'Flare Lady II');
    await p.fill(C('bao_lady', 'price.0.amount') + ' input', '280');
    await p.click('[data-add-price="bao_lady"]');
    const rows3 = await p.$$('.dz-skin[data-id="bao_lady"] [data-price]');
    check('+ Thêm giá thêm loại tiền chưa có (ticketX), tối đa 4', rows3.length === 3 &&
      (await p.$eval(C('bao_lady', 'price.2.cur') + ' select', e => e.value)) === 'ticketX', String(rows3.length));
    await p.click('[data-add-price="bao_lady"]');
    check('+ Thêm giá tiếp theo là Ngọc nạp (paidGem)', (await p.$$('.dz-skin[data-id="bao_lady"] [data-price]')).length === 4 &&
      (await p.$eval(C('bao_lady', 'price.3.cur') + ' select', e => e.value)) === 'paidGem', '');
    await p.click('[data-add-price="bao_lady"]');
    check('đã đủ 4 loại tiền thì không thêm nữa', (await p.$$('.dz-skin[data-id="bao_lady"] [data-price]')).length === 4, '');
    await p.click('[data-del-price="bao_lady|3"]');
    await p.click('[data-del-price="bao_lady|1"]');
    check('Xoá giá bỏ đúng dòng', (await p.$$eval('.dz-skin[data-id="bao_lady"] [data-price] select', es => es.map(e => e.value))).join(',') === 'gem,ticketX', '');
    await p.fill(C('bao_lady', 'from') + ' input', '2026-12-01T10:00');
    await p.fill(C('bao_lady', 'until') + ' input', '2026-12-01T09:00');
    check('ngừng bán trước bắt đầu bán: báo lỗi, khoá nút lưu', /Ngừng bán phải sau/.test(await txt(C('bao_lady', 'until') + ' .dz-cell__err')) &&
      await p.$eval('#btn-review', e => e.disabled), '');
    await p.fill(C('bao_lady', 'until') + ' input', '2026-12-08T10:00');
    await p.click(C('bao_lady', 'on') + ' .dz-switch');
    await p.fill(C('bao_lady', 'order') + ' input', '5');
    await p.click('#btn-review');
    await dryDone();
    const chg = await txt('#dz-changes');
    check('xem lại nêu thay đổi bằng lời, giờ bán theo giờ VN', /Tên hiện cho người chơi: Flare Lady → Flare Lady II/.test(chg) && /Bắt đầu bán \(giờ VN\): không giới hạn → 2026-12-01 10:00 giờ VN/.test(chg) &&
      /Bật bán: Bật → Tắt/.test(chg), chg.slice(0, 400));
    await p.click('#btn-save');
    await barGone();
    const sv = fake.saves[fake.saves.length - 1];
    const sd = sv.docs.find(d => d._id === 'bao_lady');
    const t0 = Date.UTC(2026, 11, 1, 3, 0, 0), t1 = Date.UTC(2026, 11, 8, 3, 0, 0);
    check('lưu: from/until là epoch ms đúng (VN = UTC+7), giá, tên, on, order', sd.from === t0 && sd.until === t1 && sd.name === 'Flare Lady II' && sd.on === false && sd.order === 5 &&
      JSON.stringify(sd.price) === '[{"cur":"gem","amount":280},{"cur":"ticketX","amount":100}]' && sd.ver === 1, JSON.stringify({ from: sd.from, until: sd.until, price: sd.price, ver: sd.ver }));
    check('lưu gửi baseHash đúng', sv.baseHash && !sv.dryRun, '');
    // xoá cửa sổ bán: ô trống = 0 = không giới hạn
    await p.fill(C('bao_lady', 'from') + ' input', '');
    check('xoá giờ bắt đầu = không giới hạn (0), hiện "trước:" bằng chữ', (await txt(C('bao_lady', 'from') + ' .dz-cell__old')).includes('trước: 2026-12-01 10:00 giờ VN'), '');
    await p.click('#btn-discard');
    await barGone();

    // ---------- 3) thêm skin ----------
    await p.fill('#dz-skin-new', 'Bad-ID');
    await p.click('#btn-skin-add');
    check('mã skin sai dạng bị chặn', /chữ thường không dấu/.test(await txt('#dz-skin-new-err')), '');
    await p.fill('#dz-skin-new', 'bao_lady');
    await p.click('#btn-skin-add');
    check('mã trùng bị chặn', /Đã có skin mã này/.test(await txt('#dz-skin-new-err')), '');
    await p.fill('#dz-skin-new', 'bao');
    await p.click('#btn-skin-add');
    check('mã trùng mã xác gốc bị chặn', /trùng mã xác gốc/.test(await txt('#dz-skin-new-err')), await txt('#dz-skin-new-err'));
    await p.fill('#dz-skin-new', 'tien_gold');
    await p.click('#btn-skin-add');
    await p.waitForSelector('.dz-skin[data-id="tien_gold"]');
    const fresh = await p.evaluate(() => ({ on: document.querySelector('.dz-skin[data-id="tien_gold"] [data-k="tien_gold|on"] input').checked,
      none: !!document.querySelector('.dz-skin[data-id="tien_gold"] .dz-skin__none'), drop: !!document.querySelector('[data-drop-skin="tien_gold"]') }));
    check('skin mới: tắt sẵn, chưa có ảnh, có nút Bỏ', !fresh.on && fresh.none && fresh.drop, JSON.stringify(fresh));
    check('skin mới chưa có tên: báo lỗi và khoá nút lưu', /Nhập tên skin/.test(await txt(C('tien_gold', 'name') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
    await p.click('[data-drop-skin="tien_gold"]');
    check('Bỏ skin mới thêm: thẻ biến mất, hết lỗi', (await p.$$('.dz-skin[data-id="tien_gold"]')).length === 0 && await p.$eval('#btn-review', e => e.disabled), '');
    await p.fill('#dz-skin-new', 'tien_gold');
    await p.click('#btn-skin-add');
    await p.waitForSelector('.dz-skin[data-id="tien_gold"]');
    await p.fill(C('tien_gold', 'name') + ' input', 'Tien Gold');

    // ---------- 4) tải ảnh lên: kiểm trong trình duyệt, từ chối ca sai ----------
    const up = async (kind, id, buf, name, n) => {
      if (n !== undefined) await p.fill(`[data-n="${id}"].dz-drop__n`, String(n));
      await p.setInputFiles(`input[data-file="${kind}|${id}"]`, { name: name || kind + '.png', mimeType: 'image/png', buffer: buf });
    };
    const msgOf = (kind, id) => txt(`[data-msg="${kind}|${id}"]`);
    const nUp0 = fake.uploads.length;
    await up('still', 'tien_gold', makePng(64, 127, false, 1));
    await p.waitForFunction(() => /chia hết cho 2/.test(document.querySelector('[data-msg="still|tien_gold"]').textContent));
    check('ảnh đứng cao lẻ bị từ chối ngay ở trình duyệt', /chia hết cho 2/.test(await msgOf('still', 'tien_gold')), await msgOf('still', 'tien_gold'));
    await up('walk', 'tien_gold', makePng(384, 128, false, 6), 'w.png', 5);
    await p.waitForFunction(() => /không chia hết cho 5/.test(document.querySelector('[data-msg="walk|tien_gold"]').textContent));
    check('ảnh đi bộ n=5 với rộng 384 bị từ chối (lưới sai)', /không chia hết cho 5 khung/.test(await msgOf('walk', 'tien_gold')), await msgOf('walk', 'tien_gold'));
    await up('still', 'tien_gold', makePng(2049, 128, false, 1));
    await p.waitForFunction(() => /tối đa 2048/.test(document.querySelector('[data-msg="still|tien_gold"]').textContent));
    check('ảnh rộng 2049 px bị từ chối', /tối đa 2048 px/.test(await msgOf('still', 'tien_gold')), await msgOf('still', 'tien_gold'));
    const big = makePng(1000, 200, true);
    await up('still', 'tien_gold', big);
    await p.waitForFunction(() => /tối đa 512 KB/.test(document.querySelector('[data-msg="still|tien_gold"]').textContent));
    check('ảnh nặng quá 512 KB bị từ chối', big.length > 512 * 1024 && /tối đa 512 KB/.test(await msgOf('still', 'tien_gold')), big.length + ' byte');
    await up('still', 'tien_gold', Buffer.from('not a png at all, just text........................'), 'x.png');
    await p.waitForFunction(() => /không phải ảnh PNG/.test(document.querySelector('[data-msg="still|tien_gold"]').textContent));
    check('tệp không phải PNG bị từ chối', true, '');
    check('không ca sai nào được gửi lên proxy', fake.uploads.length === nUp0, String(fake.uploads.length - nUp0));

    // ---------- 5) tải ảnh hợp lệ ----------
    await up('still', 'tien_gold', PNG_STILL);
    await p.waitForSelector('.dz-skin[data-id="tien_gold"] [data-pv="still"]');
    await up('walk', 'tien_gold', PNG_WALK, 'w.png', 6);
    await p.waitForSelector('.dz-skin[data-id="tien_gold"] [data-pv="walk"]');
    const upl = fake.uploads.slice(nUp0);
    check('hai ảnh hợp lệ được gửi đi đúng byte (sha256 khớp tệp)', upl.length === 2 && upl[0].sha === sha(PNG_STILL) && upl[1].sha === sha(PNG_WALK) && upl[1].n === 6 && upl[0].kind === 'still', JSON.stringify(upl.map(x => x.kind + ':' + x.sha.slice(0, 8))));
    const rowT = await p.evaluate(() => { const c = document.querySelector('.dz-skin[data-id="tien_gold"]'); return c.querySelector('.dz-drop__info').textContent + ' | ' + c.querySelectorAll('.dz-drop__info')[1].textContent; });
    check('khung tải hiện cỡ và số khung sau khi lên', /64×128 px/.test(rowT) && /384×128 px.*6 khung/.test(rowT), rowT);
    // dòng đã lưu: đổi ảnh thì ver +1, hoàn lại thì ver về cũ
    const PNG_STILL2 = makePng(64, 128, false, 2);
    await up('still', 'bao_lady', PNG_STILL2);
    await p.waitForFunction(() => /Phiên bản ảnh 2/.test(document.querySelector('.dz-skin[data-id="bao_lady"] .dz-skin__left').textContent));
    check('đổi ảnh của skin đã lưu: phiên bản ảnh 1 → 2', true, '');
    await up('still', 'bao_lady', PNG_STILL);
    await p.waitForFunction(() => /Phiên bản ảnh 1/.test(document.querySelector('.dz-skin[data-id="bao_lady"] .dz-skin__left').textContent));
    check('đưa ảnh về đúng ảnh đã lưu: phiên bản ảnh về 1', true, '');
    await up('still', 'bao_lady', PNG_STILL2);
    await p.waitForFunction(() => /Phiên bản ảnh 2/.test(document.querySelector('.dz-skin[data-id="bao_lady"] .dz-skin__left').textContent));
    // kéo thả
    const PNG_WALK2 = makePng(192, 128, false, 3);
    await p.evaluate(b64 => {
      const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const dt = new DataTransfer(); dt.items.add(new File([u], 'drop.png', { type: 'image/png' }));
      const z = document.querySelector('[data-drop="walk|lan_new"]');
      z.querySelector('.dz-drop__n').value = '3';
      z.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
      z.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    }, PNG_WALK2.toString('base64'));
    await p.waitForSelector('.dz-skin[data-id="lan_new"] [data-pv="walk"]');
    check('kéo thả ảnh đi bộ vào khung hoạt động (n=3)', fake.uploads[fake.uploads.length - 1].sha === sha(PNG_WALK2) &&
      (await p.$eval('.dz-skin[data-id="lan_new"] [data-pv="walk"]', e => e.getAttribute('data-n'))) === '3', '');
    // ---------- VFX chiêu + full art (tuỳ chọn) ----------
    await p.click('[data-sec="vfx:lan_new"] > summary');
    check('VFX: mặc định đang chọn "Dùng VFX mặc định", chưa có khung tải', await p.$eval('[data-vfx-default="lan_new"]', e => e.checked) && (await p.$$('.dz-skin[data-id="lan_new"] [data-drop^="vfx:"]')).length === 0, '');
    await p.uncheck('[data-vfx-default="lan_new"]');
    await p.waitForSelector('[data-vfx-add="lan_new"]');
    check('bỏ chọn mặc định: có ô chọn thay/chồng VFX gốc, nút Thêm VFX, chưa có phần nào',
      (await p.$$eval('[data-vfx-mode="lan_new"] option', os => os.map(o => o.value + '=' + o.textContent).join('|'))) === 'replace=Thay VFX gốc của chiêu|add=Chồng lên VFX gốc' &&
      (await p.$$('.dz-skin[data-id="lan_new"] [data-drop^="vfx:"]')).length === 0, '');
    const vmsg = () => txt('[data-vfx-msg="lan_new"]');
    const vf = (part, f) => `[data-vf="lan_new:${part}:${f}"]`;
    const order = () => p.$$eval('[data-vfx-layers="lan_new"] li', ls => ls.map(l => l.getAttribute('data-vfx-row')).join(','));
    const addPart = async (nm) => {
      await p.fill('[data-vfx-new="lan_new"]', nm);
      await p.click('[data-vfx-add="lan_new"]');
    };
    const PNG_VFX = makePng(384, 48, false, 8), PNG_VFX2 = makePng(288, 48, false, 6);
    await addPart('Bad Name');
    check('tên phần sai dạng bị từ chối, chưa thêm phần', /sai dạng/.test(await vmsg()) && (await p.$$('[data-vfx-part]')).length === 0, await vmsg());
    for (const nm of ['cocoon', 'wings']) { await addPart(nm); await p.waitForSelector(`[data-drop="vfx:${nm}|lan_new"]`); }
    check('Thêm VFX hai lần: hai khung tải; phần mới nằm ngay trên "Sàn" (trên xuống: cocoon, Nhân vật, wings, Sàn)',
      (await p.$$('.dz-skin[data-id="lan_new"] [data-drop^="vfx:"]')).length === 2 && (await order()) === '@char,cocoon,wings,@floor', await order());
    const nV0 = fake.uploads.length;
    await p.fill('[data-n="lan_new:cocoon"].dz-drop__n', '0');
    await p.setInputFiles('input[data-file="vfx:cocoon|lan_new"]', { name: 'v.png', mimeType: 'image/png', buffer: makePng(384, 48, false, 8) });
    await p.waitForFunction(() => /từ 1 đến 64/.test(document.querySelector('[data-msg="vfx:cocoon|lan_new"]').textContent));
    check('VFX n=0 bị từ chối ngay ở trình duyệt, không gửi proxy', fake.uploads.length === nV0, '');
    await p.fill('[data-n="lan_new:cocoon"].dz-drop__n', '8');
    await p.setInputFiles('input[data-file="vfx:cocoon|lan_new"]', { name: 'v.png', mimeType: 'image/png', buffer: PNG_VFX });
    await p.waitForSelector('.dz-skin[data-id="lan_new"] [data-pv="vfx:cocoon"]');
    check('VFX cocoon tải lên: gửi kind vfx đúng byte, có xem trước hoạt hình 8 khung', fake.uploads[fake.uploads.length - 1].kind === 'vfx' && fake.uploads[fake.uploads.length - 1].sha === sha(PNG_VFX) &&
      (await p.$eval('[data-pv="vfx:cocoon"]', e => e.getAttribute('data-n'))) === '8', '');
    await p.fill('[data-n="lan_new:wings"].dz-drop__n', '6');
    await p.setInputFiles('input[data-file="vfx:wings|lan_new"]', { name: 'w.png', mimeType: 'image/png', buffer: PNG_VFX2 });
    await p.waitForSelector('.dz-skin[data-id="lan_new"] [data-pv="vfx:wings"]');
    // wings bắt đầu khi cocoon chạy tới khung 3
    await p.selectOption(vf('wings', 'start.on'), 'frame');
    await p.fill(vf('wings', 'start.frame'), '3');
    await p.press(vf('wings', 'start.frame'), 'Tab');
    check('wings chờ khung 3 của cocoon; ô "Chờ phần" chỉ có cocoon', await p.$eval(vf('wings', 'start.of'), e => [...e.options].map(o => o.value).join()) === 'cocoon' && await p.$eval(vf('wings', 'start.frame'), e => e.value) === '3', '');
    await p.fill(vf('wings', 'start.frame'), '8');
    await p.press(vf('wings', 'start.frame'), 'Tab');
    check('khung 8 vượt số khung (8) của cocoon: bị từ chối kèm lý do, giữ khung 3', /vượt số khung \(8\)/.test(await vmsg()) && await p.$eval(vf('wings', 'start.frame'), e => e.value) === '3', await vmsg());
    check('cocoon không chọn được "chờ khung" của wings (tránh vòng)', await p.$eval(vf('cocoon', 'start.on'), e => [...e.options].find(o => o.value === 'frame').disabled), '');
    await p.selectOption(vf('cocoon', 'start.on'), 'always');
    check('cocoon "luôn hiện" bị từ chối vì wings đang chờ khung của nó', /luôn hiện/.test(await vmsg()) && await p.$eval(vf('cocoon', 'start.on'), e => e.value) === 'skill', await vmsg());
    await p.fill(vf('wings', 'dx'), '99999');
    await p.press(vf('wings', 'dx'), 'Tab');
    check('dx 99999 bị từ chối (ngoài -480..480)', /từ -480 đến 480/.test(await vmsg()), await vmsg());
    // lớp "sau lưng" bắt buộc bám người: wings bám người mà cocoon (không bám) nằm trên nó trong vùng sau lưng thì không có lớp nào hợp lệ
    await p.click(vf('wings', 'follow'));   // click, không check(): trang từ chối nên ô không đổi
    check('bật bám cho wings khi cocoon (không bám) nằm trên nó: trang từ chối vì lớp behind cần follow ở mọi phần dưới, giữ follow tắt',
      /không bám người/.test(await vmsg()) && !(await p.$eval(vf('wings', 'follow'), e => e.checked)), await vmsg());
    // danh sách lớp: kéo thả wings lên trên "Nhân vật"
    await p.dragAndDrop('[data-vfx-row="wings"]', '[data-vfx-row="@char"]');
    const o1 = await order();
    check('kéo wings lên trên "Nhân vật": wings đứng trên dòng Nhân vật', o1.split(',').indexOf('wings') < o1.split(',').indexOf('@char'), o1);
    await p.click('[data-vfx-down="wings"]');
    const o2 = await order();
    check('nút Xuống đưa wings xuống dưới "Nhân vật"', o2.split(',').indexOf('wings') > o2.split(',').indexOf('@char'), o2);
    await p.click('[data-vfx-up="wings"]');
    check('nút Lên đưa wings lại lên trên "Nhân vật"', await order() === o1, await order());
    check('lớp: Sàn và Nhân vật là hai dòng cố định không kéo được', (await p.$$eval('[data-vfx-row^="@"]', ls => ls.every(l => l.getAttribute('draggable') === 'false' && !l.querySelector('button')))), '');
    await p.check(vf('wings', 'follow'));
    check('wings trước mặt nhân vật + bám người: lớp front', /lớp front/.test(await txt('[data-vfx-part="lan_new:wings"] .dz-vfx__head')), await txt('[data-vfx-part="lan_new:wings"] .dz-vfx__head'));
    check('wings chạy theo chiêu: loop bị khoá', await p.$eval(vf('wings', 'play'), e => [...e.options].find(o => o.value === 'loop').disabled), '');
    // gỡ phần: wings (chờ cocoon) về "sau khi bấm chiêu"
    await p.click('[data-vfx-remove="lan_new:cocoon"]');
    await p.waitForFunction(() => !document.querySelector('[data-pv="vfx:cocoon"]'));
    check('"Gỡ phần này" bỏ cocoon; wings hết chờ khung (về sau khi bấm chiêu)', await p.$eval(vf('wings', 'start.on'), e => e.value) === 'skill', '');
    await p.check('[data-vfx-default="lan_new"]');
    check('chọn lại "Dùng VFX mặc định": hết khung tải', (await p.$$('.dz-skin[data-id="lan_new"] [data-drop^="vfx:"]')).length === 0, '');
    await p.click('[data-sec="vfx:lan_new"] > summary');
    await p.uncheck('[data-vfx-default="lan_new"]');
    // dựng lại cấu hình cuối cùng để lưu: cocoon sau lưng (bám, thân), wings trước mặt (bám, chờ khung 3 của cocoon)
    await p.selectOption('[data-vfx-mode="lan_new"]', 'add');
    for (const nm of ['cocoon', 'wings']) { await addPart(nm); await p.waitForSelector(`[data-drop="vfx:${nm}|lan_new"]`); }
    await p.setInputFiles('input[data-file="vfx:cocoon|lan_new"]', { name: 'v.png', mimeType: 'image/png', buffer: PNG_VFX });
    await p.waitForSelector('[data-pv="vfx:cocoon"]');
    await p.fill('[data-n="lan_new:wings"].dz-drop__n', '6');
    await p.setInputFiles('input[data-file="vfx:wings|lan_new"]', { name: 'w.png', mimeType: 'image/png', buffer: PNG_VFX2 });
    await p.waitForSelector('[data-pv="vfx:wings"]');
    await p.selectOption(vf('wings', 'start.on'), 'frame');
    await p.fill(vf('wings', 'start.frame'), '3');
    await p.press(vf('wings', 'start.frame'), 'Tab');
    await p.dragAndDrop('[data-vfx-row="wings"]', '[data-vfx-row="@char"]');
    await p.check(vf('wings', 'follow'));
    await p.check(vf('cocoon', 'follow'));
    await p.selectOption(vf('cocoon', 'anchor'), 'body');
    await p.check(vf('wings', 'flip'));
    await p.check(vf('wings', 'glow'));
    for (const [f, v] of [['dx', '10'], ['dy', '20'], ['size', '64']]) { await p.fill(vf('wings', f), v); await p.press(vf('wings', f), 'Tab'); }
    check('cấu hình cuối: trên xuống wings, Nhân vật, cocoon, Sàn; không còn lỗi', await order() === 'wings,@char,cocoon,@floor' && !(await vmsg()), await order() + ' / ' + await vmsg());
    await p.click('[data-sec="fullart:lan_new"] > summary');
    await p.uncheck('[data-fullart-default="lan_new"]');
    await p.waitForSelector('[data-drop="fullart|lan_new"]');
    const nF0 = fake.uploads.length;
    await up('fullart', 'lan_new', makePng(4097, 64, false, 1));
    await p.waitForFunction(() => /tối đa 4096/.test(document.querySelector('[data-msg="fullart|lan_new"]').textContent));
    check('full art 4097 px bị từ chối với lý do GPU, không gửi proxy', /GPU/.test(await msgOf('fullart', 'lan_new')) && fake.uploads.length === nF0, await msgOf('fullart', 'lan_new'));
    await up('fullart', 'lan_new', makePng(512, 768, false, 1));
    await p.waitForSelector('.dz-skin[data-id="lan_new"] [data-pv="fullart"]');
    check('full art hợp lệ tải lên, có ảnh xem trước', fake.uploads[fake.uploads.length - 1].kind === 'fullart', '');
    await p.check('[data-fullart-default="lan_new"]');
    check('"Dùng full art mặc định" gỡ ảnh', !(await p.$('[data-pv="fullart"]')), '');
    // đổi n của ảnh đã lên
    await p.fill('[data-n="lan_new"].dz-drop__n', '5');
    await p.press('[data-n="lan_new"].dz-drop__n', 'Tab');
    await p.waitForFunction(() => /không chia hết cho 5/.test(document.querySelector('[data-msg="walk|lan_new"]').textContent));
    check('đổi n thành 5 (192 không chia hết) bị từ chối, n giữ 3', await p.$eval('[data-n="lan_new"].dz-drop__n', e => e.value) === '3', '');
    check('tab Skins sau khi tải ảnh vẫn không tràn ngang', (await overflow()).doc <= 0 && (await overflow()).pane <= 0, JSON.stringify(await overflow()));
    await p.screenshot({ path: path.join(SHOTS, 'skins-uploaded.png'), fullPage: true });

    // lưu và kiểm dữ liệu gửi đi
    await p.fill(C('tien_gold', 'price.0.amount') + ' input', '1').catch(() => {});
    await p.click('[data-add-price="tien_gold"]');
    await p.click('#btn-review');
    await dryDone();
    await p.click('#btn-save');
    await barGone();
    const sv2 = fake.saves[fake.saves.length - 1];
    const tg = sv2.docs.find(d => d._id === 'tien_gold'), bl = sv2.docs.find(d => d._id === 'bao_lady');
    check('lưu skin mới: still/walk đủ url, sha256, bytes, w, h, n; ver 1', tg.still.sha256 === sha(PNG_STILL) && tg.still.w === 64 && tg.still.h === 128 && /\/img\/[0-9a-f]{64}\.png$/.test(tg.still.url) &&
      tg.walk.n === 6 && tg.walk.w === 384 && tg.walk.bytes === PNG_WALK.length && tg.ver === 1 && tg.on === false, JSON.stringify(tg.walk));
    const vfxImg = (png, w, n) => ({ url: BASE + '/img/' + sha(png) + '.png', sha256: sha(png), bytes: png.length, w, h: 48, n });
    const lnSaved = sv2.docs.find(d => d._id === 'lan_new');
    let vfxSame = true, vfxDiff = '';
    try {
      require('assert').deepStrictEqual(JSON.parse(JSON.stringify({ vfxMode: lnSaved.vfxMode, vfx: lnSaved.vfx })), {
        vfxMode: 'add',
        vfx: {
          cocoon: Object.assign(vfxImg(PNG_VFX, 384, 8), { anchor: 'body', follow: true, layer: 'behind' }),
          wings: Object.assign(vfxImg(PNG_VFX2, 288, 6), { start: { on: 'frame', of: 'cocoon', frame: 3 }, dx: 10, dy: 20, size: 64, follow: true, flip: true, glow: true, layer: 'front' }),
        },
      });
    } catch (e) { vfxSame = false; vfxDiff = String(e.message).slice(0, 600); }
    check('lưu: vfxMode add + hai phần VFX khớp đúng object mong đợi (wings chờ khung 3 của cocoon, front/behind, chỉ ghi trường khác mặc định)', vfxSame, vfxDiff);
    const lnHttps = JSON.parse(JSON.stringify(lnSaved).split(BASE).join('https://x.test'));
    check('skinRule của server nhận đúng object đã lưu', core.skinRule(lnHttps) === null, String(core.skinRule(lnHttps)));
    check('lưu skin đã có ảnh mới: ver = 2', bl.ver === 2 && bl.still.sha256 === sha(PNG_STILL2), 'ver ' + bl.ver);

    // ---------- 6) nhóm 7 ngày của Nhiệm vụ ----------
    await p.click('#dz-nav [data-table="quests"]');
    await p.waitForSelector('.dz-section');
    const secTitles = await p.$$eval('.dz-section__title', es => es.map(e => e.textContent));
    check('Nhiệm vụ có nhóm "7 ngày" riêng', secTitles.includes('7 ngày') && secTitles.length === 2, secTitles.join(' / '));
    const d7Row = '.dz-row[data-id="d7"]';
    const dl = await p.inputValue(K('d7', 'deadlineDays') + ' input');
    check('hạn hoàn thành (deadlineDays) hiện 10', dl === '10', dl);
    const d7Sub = '.dz-sub:has([data-k^="d7|list."])';
    const heads = await p.$$eval(d7Sub + ' thead th', ths => ths.map(t => t.textContent).join('|'));
    check('bảng nhiệm vụ 7 ngày: cột Ngày, Đếm theo, Cần đạt, Mô tả', heads === '#|Ngày|Đếm theo|Cần đạt|Mô tả|Mã nhiệm vụ', heads);
    const nrows = await p.$$eval(d7Sub + ' tbody tr', trs => trs.length);
    check('đúng 14 dòng nhiệm vụ', nrows === 14, String(nrows));
    check('7 ngày không có nút thêm nhiệm vụ, ngày/tuần vẫn có', (await p.$$('[data-add="d7"]')).length === 0 && (await p.$$('[data-add="daily"]')).length === 1, '');
    const mOpts = await p.$$eval(K('d7', 'list.0.metric') + ' option', os => os.map(o => o.value).join(','));
    check('Đếm theo 7 ngày: runs,loot,skills,kills,floors,pulls,quick,vents', mOpts === 'runs,loot,skills,kills,floors,pulls,quick,vents', mOpts);
    const dayOpts = await p.inputValue(K('d7', 'list.13.day') + ' input');
    check('cột Ngày là số 1..7 (dòng cuối = 7)', dayOpts === '7', dayOpts);
    await p.fill(K('d7', 'list.0.day') + ' input', '8');
    check('ngày 8 bị chặn (tối đa 7)', /Không được lớn hơn 7/.test(await txt(K('d7', 'list.0.day') + ' .dz-cell__err')) && await p.$eval('#btn-review', e => e.disabled), '');
    await p.fill(K('d7', 'list.0.day') + ' input', '1');
    const rHeads = await p.$$eval('.dz-sub:has([data-k^="d7|dayRewards."]) thead th', ths => ths.map(t => t.textContent).join('|'));
    check('7 ô quà: Vàng, Ngọc, Vé Xác, Skin', /Vàng.*\|Ngọc.*\|Vé Xác.*\|Skin/.test(rHeads) && (await p.$$('.dz-sub:has([data-k^="d7|dayRewards."]) tbody tr')).length === 7, rHeads);
    const skinOpts = await p.$$eval(K('d7', 'dayRewards.6.skin') + ' option', os => os.map(o => o.value + '=' + o.textContent));
    check('ô skin: danh sách từ bảng Skins, có "không tặng skin"', skinOpts[0] === '=(không tặng skin)' && skinOpts.some(x => x.startsWith('bao_lady=Flare Lady')) && skinOpts.some(x => x.startsWith('tien_gold=')), skinOpts.join('|'));
    check('quà ngày 7 chọn sẵn bao_lady', (await p.$eval(K('d7', 'dayRewards.6.skin') + ' select', e => e.value)) === 'bao_lady', '');
    await p.selectOption(K('d7', 'dayRewards.1.skin') + ' select', 'tien_gold');
    await p.fill(K('d7', 'dayRewards.1.ticketX') + ' input', '2');
    await p.selectOption(K('d7', 'dayRewards.6.skin') + ' select', '');
    await p.click('#btn-review');
    await dryDone();
    const chgQ = await txt('#dz-changes');
    check('xem lại 7 ngày nói rõ: skin ngày 2 và bỏ skin ngày 7', /Ngày 2 · Skin: \(không có\) → Tien Gold \(tien_gold\)/.test(chgQ) && /Ngày 7 · Skin: Flare Lady II \(bao_lady\) → \(không có\)/.test(chgQ), chgQ.slice(0, 500));
    await p.click('#btn-save');
    await barGone();
    const q2 = fake.tables.quests.find(d => d._id === 'd7');
    check('lưu: ngày 2 có skin, ngày 7 hết key skin (không để chuỗi rỗng), vé ngày 2 = 2', q2.dayRewards[1].skin === 'tien_gold' && q2.dayRewards[1].ticketX === 2 &&
      !('skin' in q2.dayRewards[6]) && q2.dayRewards[6].ticketX === 1, JSON.stringify([q2.dayRewards[1], q2.dayRewards[6]]));
    const ov2 = await overflow();
    check('Nhiệm vụ (có nhóm 7 ngày) ở 1280 px không tràn ngang', ov2.doc <= 0 && ov2.pane <= 0, JSON.stringify(ov2));
    await p.screenshot({ path: path.join(SHOTS, 'quests-7day.png'), fullPage: true });

    // ---------- 7) Đưa lên LIVE ----------
    // Hàm thuần.
    const pure = await p.evaluate(() => {
      const L = [{ _id: 'a', x: 1 }, { _id: 'b', x: 2 }, { _id: 'z', x: 9 }], D = [{ _id: 'a', x: 1 }, { _id: 'b', x: 3, y: { k: 1 } }, { _id: 'c', x: 4 }];
      const diff = window.DesignEditor.deployDiff(D, L).map(d => d.id + ':' + d.op);
      const merged = window.DesignEditor.deployMerge(L, D, { b: true, c: true });
      const gone = window.DesignEditor.deployMerge(L, D, { z: true }).map(d => d._id);
      const none = window.DesignEditor.deployMerge(L, D, {});
      return { diff, merged: merged.map(d => d._id + (d.x)), gone, none: JSON.stringify(none) === JSON.stringify(L), sameKeysOrder: window.DesignEditor.deployDiff([{ _id: 'a', p: { b: 1, a: 2 } }], [{ _id: 'a', p: { a: 2, b: 1 } }]).length };
    });
    check('deployDiff chỉ nêu dòng thêm/đổi/chỉ có trên LIVE, bỏ qua dòng giống (kể cả khác thứ tự khoá)', pure.diff.join(',') === 'b:change,c:add,z:remove' && pure.sameKeysOrder === 0, pure.diff.join(','));
    check('deployMerge: chỉ dòng được chọn đổi, dòng LIVE khác giữ nguyên, dòng chỉ-trên-LIVE chỉ mất khi được chọn',
      pure.merged.join(',') === 'a1,b3,z9,c4' && pure.gone.join(',') === 'a,b' && pure.none, JSON.stringify(pure));

    await p.click('#dz-nav [data-table="skins"]');
    await p.waitForSelector('#btn-deploy');
    const liveSetsBefore = fake.liveSets.length;
    await p.click('#btn-deploy');
    await p.waitForSelector('#dz-deploy-rows .dz-deploy__row');
    const rows = await p.$$eval('.dz-deploy__row', els => els.map(e => ({ t: e.closest('[data-table]').getAttribute('data-table'), cb: e.querySelector('input').getAttribute('data-deploy'), on: e.querySelector('input').checked,
      op: e.querySelector('.dz-deploy__op').textContent })));
    const key = r => r.cb + ':' + r.op + ':' + (r.on ? 'x' : '-');
    check('hộp Đưa lên LIVE: skins — bao_lady đã đổi (tick), tien_gold + lan_new thêm mới (tick), old_skin chỉ có trên LIVE (KHÔNG tick)',
      ['skins|bao_lady:Đã đổi:x', 'skins|lan_new:Thêm mới:x', 'skins|tien_gold:Thêm mới:x', 'skins|old_skin:Chỉ có trên LIVE:-'].every(k => rows.map(key).includes(k)), rows.map(key).join(' ; '));
    check('hộp hiện cả bảng khác lệch (quests daily) nhưng chỉ bảng đang mở được tick sẵn', rows.some(r => r.cb === 'quests|daily' && !r.on && r.op === 'Đã đổi') &&
      rows.filter(r => r.on).every(r => r.t === 'skins'), '');
    check('bảng giống nhau (crew) không hiện dòng nào', !rows.some(r => r.t === 'crew'), '');
    check('nút ghi khoá tới khi tick xác nhận', await p.$eval('#btn-deploy-go', e => e.disabled) && /Đưa 3 dòng/.test(await txt('#btn-deploy-go')), await txt('#btn-deploy-go'));
    const dov = await p.evaluate(() => { const d = document.getElementById('dz-dialog'); return d.scrollWidth - d.clientWidth; });
    check('hộp Đưa lên LIVE ở 1280 px không tràn ngang', dov <= 0, String(dov));
    await p.screenshot({ path: path.join(SHOTS, 'deploy-dialog.png') });
    await p.uncheck('[data-deploy="skins|lan_new"]');
    await p.check('#dz-deploy-confirm');
    check('bỏ tick một dòng: nút đếm lại (2 dòng) và mở khoá', !(await p.$eval('#btn-deploy-go', e => e.disabled)) && /Đưa 2 dòng/.test(await txt('#btn-deploy-go')), await txt('#btn-deploy-go'));
    await p.click('#btn-deploy-go');
    await p.waitForSelector('#dz-deploy-result .dz-deploy__hist', { timeout: 20000 });
    const sets = fake.liveSets.slice(liveSetsBefore);
    check('ghi LIVE đúng một lần, đúng bảng skins, baseRev = rev LIVE đã đọc', sets.length === 1 && sets[0].table === 'skins' && sets[0].baseRev === 7, JSON.stringify(sets.map(s => [s.table, s.baseRev])));
    const ids2 = sets[0].docs.map(d => d._id);
    const wrote = sets[0].docs.find(d => d._id === 'bao_lady');
    check('LIVE nhận bản DEV của bao_lady + tien_gold, GIỮ old_skin, không có lan_new (bỏ tick)', ids2.join(',') === 'bao_lady,old_skin,tien_gold' && wrote.name === 'Flare Lady II' && wrote.still.sha256 === sha(PNG_STILL2), ids2.join(','));
    const resTxt = await txt('#dz-deploy-result');
    check('kết quả hiện từng bảng và dòng Lịch sử LIVE mới nhất', /✔ .*Skins.*2 dòng/.test(resTxt) && /Lịch sử LIVE, dòng mới nhất/.test(resTxt), resTxt);
    check('bảng quests (không tick) không bị đụng ở LIVE', !fake.liveSets.some(s => s.table === 'quests') && fake.live.quests.docs.find(d => d._id === 'daily').pick === 99, '');
    await p.screenshot({ path: path.join(SHOTS, 'deploy-result.png') });
    await p.click('#btn-deploy-close');

    // Lần hai: tick dòng "chỉ có trên LIVE" thì mới bị xoá khỏi LIVE.
    await p.click('#btn-deploy');
    await p.waitForSelector('#dz-deploy-rows .dz-deploy__row');
    const left = await p.$$eval('.dz-deploy__row', els => els.filter(e => e.closest('[data-table="skins"]')).map(e => e.querySelector('input').getAttribute('data-deploy') + ':' + e.querySelector('input').checked));
    check('mở lại: skins còn lan_new (thêm mới) và old_skin; bao_lady/tien_gold đã giống LIVE', left.join(',') === 'skins|lan_new:true,skins|old_skin:false', left.join(','));
    await p.uncheck('[data-deploy="skins|lan_new"]');
    await p.check('[data-deploy="skins|old_skin"]');
    await p.check('#dz-deploy-confirm');
    await p.click('#btn-deploy-go');
    await p.waitForSelector('#dz-deploy-result .dz-deploy__hist', { timeout: 20000 });
    const last = fake.liveSets[fake.liveSets.length - 1];
    check('tick tường minh dòng chỉ-có-trên-LIVE thì mới bị xoá khỏi LIVE', last.table === 'skins' && last.docs.map(d => d._id).join(',') === 'bao_lady,tien_gold', last.docs.map(d => d._id).join(','));
    await p.click('#btn-deploy-close');

    // Quests: mặc định tick các dòng đã đổi của bảng đang mở.
    await p.click('#dz-nav [data-table="quests"]');
    await p.waitForSelector('#btn-deploy');
    await p.click('#btn-deploy');
    await p.waitForSelector('#dz-deploy-rows .dz-deploy__row');
    const qrows = await p.$$eval('.dz-deploy__row', els => els.map(e => e.querySelector('input').getAttribute('data-deploy') + ':' + e.querySelector('input').checked));
    check('mở từ Nhiệm vụ: daily, d7 (đã đổi/thêm mới) tick sẵn; skins còn lan_new KHÔNG tick', qrows.includes('quests|daily:true') && qrows.includes('quests|d7:false') === false && qrows.includes('skins|lan_new:false'), qrows.join(','));
    await p.click('#btn-deploy-close');
    // xung đột: LIVE vừa đổi sau khi đọc
    await p.click('#btn-deploy');
    await p.waitForSelector('#dz-deploy-rows .dz-deploy__row');
    fake.live.quests.rev += 1;
    await p.check('#dz-deploy-confirm');
    const sets3 = fake.liveSets.length;
    await p.click('#btn-deploy-go');
    await p.waitForFunction(() => /vừa được sửa ở nơi khác/.test(document.getElementById('dz-deploy-status').textContent), null, { timeout: 15000 });
    check('LIVE đổi giữa chừng: báo xung đột, không ghi gì', fake.liveSets.length === sets3, await txt('#dz-deploy-status'));
    await p.click('#btn-deploy-close');

    check('LIVE giả không bị gọi kiểu nào ngoài AUTH_DEVICE và LIVE_CONFIG_*', fake.liveCalls.every(c => /^(AUTH_DEVICE|LIVE_CONFIG_(GET|SET|HISTORY))$/.test(c['@t'])), [...new Set(fake.liveCalls.map(c => c['@t']))].join(','));
    check('không lỗi trang / console', errs.length === 0, errs.slice(0, 3).join(' | '));

    // ---------- cờ SKIN_ART_UPLOAD tắt (mặc định): chỉ còn thông số, không ô tải ảnh ----------
    const ctx2 = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'Asia/Ho_Chi_Minh' });
    await ctx2.addInitScript(() => {
      localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', email: 't@x', accessToken: 'tok', refreshToken: 'r', expiresAt: Date.now() + 3600e3 }));
    });
    const p2 = await ctx2.newPage();
    await p2.goto(BASE + '/design.html?api=/gs&poll=60000#skins');
    await p2.waitForSelector('#dz-nav .dz-chip--live');
    await p2.waitForSelector('.dz-skin');
    const off = await p2.evaluate(() => ({
      art: document.querySelectorAll('.dz-skin .dz-drop, .dz-skin__drops, [data-sec^="vfx:"], [data-vfx-default], [data-sec^="full"], input[type=file], .dz-skin__left, [data-pv]').length,
      note: (document.querySelector('[data-skin-art-note]') || {}).textContent || '',
      fields: ['name', 'crew', 'source', 'on', 'from', 'until', 'order'].filter(k => document.querySelector('.dz-skin [data-f="' + k + '"], .dz-skin [data-path="' + k + '"]')).length,
      blurb: /bản build/.test((document.querySelector('.dz-pane__blurb') || {}).textContent || '') && !/đổi ảnh không cần/.test(document.body.textContent),
      price: !!document.querySelector('.dz-skin .dz-skin__f--wide'),
    }));
    check('cờ tắt: không còn ô tải ảnh / VFX / full art, có dòng ghi chú art từ bản build', off.art === 0 && /bản build/.test(off.note) && off.blurb && off.price, JSON.stringify(off));
    await (await p2.$('.dz-skin')).screenshot({ path: path.join(SHOTS, 'skins-art-off.png') });
    await ctx2.close();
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
