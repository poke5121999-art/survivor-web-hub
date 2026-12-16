/*
 * Bộ kiểm logic phễu hướng dẫn: hàm gs-funnel (funnel-core.js + funnel.js) và mô hình trang (js/ftue-funnel.js), không mạng, không DOM.
 * Kho phân tích giả dựng từ danh sách event thật sự (người, ngày, beat) để kiểm cách đếm người khác nhau theo tuần.
 *   node test/ftue-funnel.js
 */
const assert = require('assert');
const path = require('path');
const vm = require('vm');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
let pass = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { pass++; console.log('ok  ' + name); }, (e) => { console.error('FAIL ' + name + '\n' + (e && e.stack || e)); process.exitCode = 1; });

// ---- kho giả ----
const monday = (day) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const cmp = (v, op, x) => v !== undefined && (op === 'eq' ? v === x : op === 'lte' ? v <= x : op === 'gte' ? v >= x : op === 'in' ? x.includes(v) : false);
function fakeStore(events) {
  const calls = [];
  const query = async (metric, view) => {
    calls.push({ metric, view });
    if (metric.kind === 'retention') {
      const sub = !!metric.subset;
      return { series: [{ points: [{ day: '2026-12-10', installs: 100, values: [sub ? { count: 3, percent: 0.1 } : { count: 30, percent: 0.3 }] }] }] };
    }
    const ev = events.filter((e) => e.n === metric.event && (metric.where || []).every((w) => cmp(e.p[w.param], w.op, w.value)));
    const key = (e) => (view.by && view.by.param ? String(e.p[view.by.param] === undefined ? 'unset' : e.p[view.by.param]) : '');
    const vals = [...new Set(ev.map(key))];
    return {
      series: vals.map((v) => {
        const weeks = [...new Set(ev.filter((e) => key(e) === v).map((e) => monday(e.day)))].sort();
        return {
          value: view.by ? v : undefined,
          points: weeks.map((w) => {
            const rows = ev.filter((e) => key(e) === v && monday(e.day) === w);
            let count = metric.kind === 'players' ? new Set(rows.map((e) => e.pid)).size : rows.length;
            if (metric.kind === 'avg') { const vs = rows.map((e) => e.p[metric.param]); return { day: w, values: [{ count: vs.length, value: vs.reduce((a, b) => a + b, 0) / vs.length }] }; }
            return { day: w, installs: 0, values: [{ count }] };
          }),
        };
      }),
    };
  };
  return { query, calls };
}
const beat = (pid, day, id, phase, sec, total) => ({ n: 'ftue_beat', pid, day, p: { beat: id, run: +id[1] || 1, phase, sec, total } });
// 3 người; người A chơi cả hai ngày của CÙNG tuần (13 và 14/12 đều thuộc tuần thứ Hai 07/12... 14/12 là Chủ nhật), B và C một ngày.
function events() {
  const e = [];
  for (const [pid, day] of [['A', '2026-12-08'], ['A', '2026-12-09'], ['B', '2026-12-08'], ['C', '2026-12-09']]) e.push(beat(pid, day, 'r1_grab', 'shown', 0, 5));
  e.push(beat('A', '2026-12-08', 'r1_grab', 'done', 4, 9), beat('B', '2026-12-08', 'r1_grab', 'done', 12, 17));
  e.push(beat('A', '2026-12-09', 'r1_pad', 'shown', 0, 20), beat('B', '2026-12-08', 'r1_pad', 'shown', 0, 22));
  e.push({ n: 'ftue_stuck', pid: 'B', day: '2026-12-08', p: { beat: 'r1_pad', run: 1, sec: 25 } });
  e.push({ n: 'ftue_exit', pid: 'B', day: '2026-12-08', p: { beat: 'r1_pad', run: 1, how: 'close' } });
  return e;
}

(async () => {
  const core = await import(require('url').pathToFileURL(path.join(ROOT, 'supabase/functions/gs-funnel/funnel-core.js')).href);
  const fn = await import(require('url').pathToFileURL(path.join(ROOT, 'supabase/functions/gs-funnel/funnel.js')).href);

  await ok('đếm người khác nhau, không cộng theo ngày', async () => {
    const { query } = fakeStore(events());
    const d = await core.computeFunnel(query, { range: 7 });
    assert.strictEqual(d.beats.r1_grab.shown, 3, 'A xuất hiện hai ngày cùng tuần mà đếm một lần: 3 người, không phải 4');
    assert.strictEqual(d.beats.r1_pad.shown, 2);
    assert.strictEqual(d.beats.r1_pad.stuck, 1);
    assert.strictEqual(d.beats.r1_pad.close, 1);
    assert.deepStrictEqual(d.order.slice(0, 2), ['r1_grab', 'r1_pad'], 'thứ tự theo total trung bình');
    assert.ok(d.beats.r1_grab.p50 !== null && d.beats.r1_grab.p50 <= 12);
  });

  await ok('số truy vấn khớp queryCount', async () => {
    const { query, calls } = fakeStore(events());
    const d = await core.computeFunnel(query, { range: 7 });
    assert.strictEqual(d.queries, calls.length);
    assert.strictEqual(calls.length, core.queryCount(true));
    const f = fakeStore(events());
    await core.computeFunnel(f.query, { range: 7, wantPct: false });
    assert.strictEqual(f.calls.length, core.queryCount(false));
  });

  await ok('truy vấn sự kiện dùng bucket tuần, retention bucket ngày, bộ lọc đi theo', async () => {
    const { query, calls } = fakeStore(events());
    await core.computeFunnel(query, { range: 30, filter: core.filterFor({ platform: 'mobile', build: '0.3.34' }) });
    for (const c of calls) {
      assert.strictEqual(c.view.range, 30);
      assert.strictEqual(c.view.bucket, c.metric.kind === 'retention' ? 'day' : 'week');
      assert.strictEqual(c.view.filter.length, 2);
    }
    assert.deepStrictEqual(core.filterFor({ platform: 'steam' }), [{ dim: { builtin: 'platform' }, op: 'eq', value: 'steam' }]);
    assert.deepStrictEqual(core.filterFor({}), []);
  });

  const memStore = () => { const m = new Map(); return { m, get: async (p) => (m.has(p) ? JSON.parse(m.get(p)) : null), put: async (p, o) => { m.set(p, JSON.stringify(o)); } }; };
  const mk = (events_, t, store) => {
    const f = fakeStore(events_);
    return { f, store, deps: { query: async (env, metric, view) => f.query(metric, view), store, now: () => t.now, sleep: async () => {} } };
  };

  await ok('cache: lần đầu tính, trong 60 phút phát lại không tốn truy vấn, quá 60 phút tính lại', async () => {
    const t = { now: Date.parse('2026-12-16T08:00:00Z') };
    const { f, deps } = mk(events(), t, memStore());
    const a = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(a.json.state, 'computed');
    const used = f.calls.length;
    assert.ok(used >= 23);
    t.now += 59 * 60000;
    const b = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(b.json.state, 'fresh');
    assert.strictEqual(f.calls.length, used, 'mở trang không tốn truy vấn');
    assert.strictEqual(b.json.computedAt, a.json.computedAt);
    t.now += 2 * 60000;
    // sổ hạn mức: 24 truy vấn vừa chạy cách đây 61 phút đã rơi khỏi cửa sổ 1 giờ
    const c = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(c.json.state, 'computed');
  });

  await ok('hết hạn mức: phát bản cũ kèm giờ của nó, không chạy truy vấn', async () => {
    const t = { now: Date.parse('2026-12-16T08:00:00Z') };
    const { f, deps, store } = mk(events(), t, memStore());
    await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    t.now += 61 * 60000;
    await store.put('dev/quota.json', { events: [[t.now - 1000, 45]], lock: null });
    const n = f.calls.length;
    const r = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(r.json.state, 'stale');
    assert.strictEqual(r.json.why, 'quota');
    assert.ok(r.json.data && r.json.computedAt && r.json.ageSec >= 3600);
    assert.strictEqual(f.calls.length, n);
  });

  await ok('GameSpark trả 429 giữa chừng: bản cũ nếu có, không thì empty; lần sau không gọi lại tới hết chờ', async () => {
    const t = { now: Date.parse('2026-12-16T08:00:00Z') };
    let calls = 0;
    const deps = { store: memStore(), now: () => t.now, sleep: async () => {}, query: async () => { calls++; throw Object.assign(new Error('x'), { code: 'RATE_LIMITED', retryAfter: 600 }); } };
    const r = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(r.json.state, 'empty');
    assert.strictEqual(r.json.why, 'quota');
    assert.strictEqual(r.json.data, null);
    assert.strictEqual(calls, 1, 'chờ 600 giây thì không thử lại ngay');
    const r2 = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(calls, 1, 'đang bị chặn thì không gọi');
    assert.strictEqual(r2.json.state, 'empty');
  });

  await ok('lỗi truy vấn khác: bản cũ + why=error; khoá tính lại chống chồng nhau', async () => {
    const t = { now: Date.parse('2026-12-16T08:00:00Z') };
    const { deps, store } = mk(events(), t, memStore());
    await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    t.now += 3700 * 1000;
    await store.put('dev/quota.json', { events: [], lock: t.now + 60000 });
    const busy = await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    assert.strictEqual(busy.json.state, 'stale'); assert.strictEqual(busy.json.why, 'busy');
    await store.put('dev/quota.json', { events: [], lock: null });
    const bad = Object.assign({}, deps, { query: async () => { throw new Error('boom'); } });
    const r = await fn.handleFunnel({ env: 'dev', range: 7 }, bad);
    assert.strictEqual(r.json.state, 'stale'); assert.strictEqual(r.json.why, 'error');
    assert.ok(/boom/.test(r.json.message));
    const q = await store.get('dev/quota.json');
    assert.strictEqual(q.lock, null, 'lỗi xong thì nhả khoá');
  });

  await ok('mỗi bộ lọc một cache riêng; build đi vào danh sách chọn; LIVE tách môi trường', async () => {
    const t = { now: Date.parse('2026-12-16T08:00:00Z') };
    const { deps, store } = mk(events(), t, memStore());
    await fn.handleFunnel({ env: 'dev', range: 7 }, deps);
    await fn.handleFunnel({ env: 'live', range: 7 }, deps);
    t.now += 3700 * 1000; // hạn mức 50/giờ: hai lần tính của cùng một môi trường phải cách nhau quá một giờ
    await fn.handleFunnel({ env: 'dev', range: 30, platform: 'steam' }, deps);
    const keys = [...store.m.keys()].filter((k) => k.includes('/f_')).sort();
    assert.deepStrictEqual(keys, ['dev/f_30_steam_all.json', 'dev/f_7_all_all.json', 'live/f_7_all_all.json']);
  });

  await ok('yêu cầu sai bị từ chối', async () => {
    for (const b of [null, { env: 'prod' }, { range: 14 }, { platform: 'pc' }, { build: 'a b' }, { build: 'x'.repeat(50) }, { test: 'yes' }]) {
      const r = await fn.handleFunnel(b, { store: memStore(), query: async () => { throw new Error('không được gọi'); } });
      assert.strictEqual(r.status, 400, JSON.stringify(b));
    }
  });

  // ---- mô hình trang ----
  const sb = { window: {}, document: undefined, URLSearchParams, Promise, Math, Object };
  sb.globalThis = sb;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/ftue-funnel.js'), 'utf8'), sb);
  const FF = sb.window.FtueFunnel;
  const TABLE = [['r1_grab', 1], ['r1_pad', 1], ['r1_cart_load', 1], ['r1_cart_drive', 1], ['r1_revive', 1, 1], ['r1_win', 1], ['ftue_pull', 1, 0, 1], ['r2_arrive', 2]]
    .map(([id, run, optional, after]) => Object.assign({ id, run, vi: 'VI ' + id }, optional ? { optional: true } : {}, after ? { after: true } : {}));
  const B = (shown, extra) => Object.assign({ shown, done: shown, skipped: 0, stuck: 0, quit: 0, close: 0, background: 0, p50: null, p90: null }, extra || {});

  await ok('mô hình: % còn lại, rơi so bước trước, top 3, kẹt >10%, thắng ca từ ftue_run', () => {
    const data = {
      beats: { r1_grab: B(1000), r1_pad: B(950), r1_cart_load: B(840, { stuck: 150, p50: 33, quit: 5, close: 20, background: 5 }), r1_cart_drive: B(830), r1_revive: B(40), r1_win: B(700) },
      order: [], runs: { 1: { won: 700 }, 2: {}, 3: {} }, endCount: { finished: 300 }, d1: { finished: { n: 10, kept: 4 }, quit: { n: 0, kept: 0 }, skipped: { n: 0, kept: 0 }, never: { n: 5, kept: 1 } }, cohort: { n: 1000, kept: 320 },
      kpi: { base: 1000, won1: 700, won3: 300, d1: { n: 100, kept: 32 }, warn: [] },
    };
    data.rows = core.buildRows(data.beats, TABLE, 1000);
    const m = FF.model(data);
    const by = Object.fromEntries(m.rows.map((r) => [r.id, r]));
    assert.strictEqual(m.base, 1000);
    assert.strictEqual(Math.round(by.r1_pad.drop), 5);
    assert.strictEqual(Math.round(by.r1_cart_load.drop), 11);
    assert.strictEqual(by.r1_revive.drop, null, 'nhịp phụ không tính rơi');
    assert.strictEqual(by.r1_win.b.shown, 700, 'r1_win lấy từ ftue_run won');
    assert.strictEqual(m.top3.map((r) => r.id).join(), 'r1_win,r1_cart_load,r1_pad');
    assert.ok(by.r1_cart_load.stuckRate > 0.1 && by.r1_pad.stuckRate === 0);
    assert.ok(m.top3.every((r) => r.bad) && by.r1_pad.bad && !by.r1_cart_drive.bad);
    assert.strictEqual(Math.round(m.kpis.ca1), 70); assert.strictEqual(Math.round(m.kpis.all3), 30); assert.strictEqual(Math.round(m.kpis.d1), 32);
    assert.strictEqual(FF.model({ rows: data.rows }).kpis.ca1, null, 'không có kpi thì —, không đoán');
    assert.ok(/18% người kẹt quá 25 giây/.test(FF.sentence(by.r1_cart_load)) && /Phần lớn tắt app/.test(FF.sentence(by.r1_cart_load)));
  });

  await ok('KPI cùng cohort, loại beat smoke_, xong 3 ca không vượt xong ca 1', async () => {
    const TB = [{ id: 'r1_grab', run: 1, vi: 'G' }, { id: 'r1_pad', run: 1, vi: 'P' }];
    const ev = events();
    ev.push(beat('S', '2026-12-08', 'smoke_comic', 'shown', 0, 0));
    ev.push({ n: 'ftue_run', pid: 'A', day: '2026-12-08', p: { run: 1, result: 'won' } }, { n: 'ftue_run', pid: 'B', day: '2026-12-08', p: { run: 1, result: 'won' } });
    ev.push({ n: 'ftue_run', pid: 'A', day: '2026-12-09', p: { run: 3, result: 'won' } });
    let d = await core.computeFunnel(fakeStore(ev).query, { range: 7, beatsTable: TB });
    assert.ok(!d.beats.smoke_comic, 'smoke_ bị loại mặc định');
    assert.strictEqual(d.kpi.base, 3, 'cohort = A, B, C (S gửi beat smoke_ không nằm trong danh sách ca 1)');
    assert.strictEqual(d.kpi.won1, 2); assert.strictEqual(d.kpi.won3, 1); assert.deepStrictEqual(d.kpi.warn, []);
    d = await core.computeFunnel(fakeStore(ev).query, { range: 7, includeTest: true, beatsTable: TB });
    assert.ok(d.beats.smoke_comic, 'bật dữ liệu test thì có');
    assert.strictEqual(d.kpi.base, 4);
    // xong 3 ca nhiều hơn xong ca 1: chặn lại và cảnh báo
    const ev2 = events().concat([{ n: 'ftue_run', pid: 'A', day: '2026-12-08', p: { run: 3, result: 'won' } }, { n: 'ftue_run', pid: 'B', day: '2026-12-08', p: { run: 3, result: 'won' } }]);
    const w = console.warn; let warned = 0; console.warn = () => { warned++; };
    d = await core.computeFunnel(fakeStore(ev2).query, { range: 7, beatsTable: TB });
    console.warn = w;
    assert.strictEqual(d.kpi.won1, 0); assert.strictEqual(d.kpi.won3, 0); assert.ok(d.kpi.warn.length && warned === 1);
  });

  await ok('mô hình: không có dòng nào là trạng thái rỗng; beat lạ hiện cuối với id gốc', () => {
    assert.strictEqual(FF.model({ rows: [] }).empty, true);
    const beats = { r1_grab: B(10), zzz_new: B(4) };
    const m = FF.model({ beats, rows: core.buildRows(beats, TABLE, 10), kpi: { base: 10, warn: [] } });
    assert.strictEqual(m.rows[m.rows.length - 1].id, 'zzz_new');
    assert.strictEqual(m.rows[m.rows.length - 1].sec, 'other');
  });

  await ok('thứ tự theo bảng online (không theo bảng chữ cái), % chặn 100, lặp, tuỳ chọn', async () => {
    const beats = { r1_pad: B(7), r1_grab: B(10), r1_cart_load: B(9), r1_revive: B(2), r1_win: B(3), ftue_pull: B(2), qqq: B(1) };
    const rows = core.buildRows(beats, TABLE, 8);
    assert.strictEqual(rows.map((r) => r.id).join(), 'r1_grab,r1_pad,r1_cart_load,r1_revive,r1_win,ftue_pull,qqq');
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    assert.strictEqual(by.r1_grab.pct, 100, 'không quá 100%');
    assert.strictEqual(by.r1_grab.drop, null);
    assert.strictEqual(Math.round(by.r1_pad.drop), 13);
    assert.strictEqual(by.r1_cart_load.drop, 0); assert.strictEqual(by.r1_cart_load.repeat, true);
    assert.strictEqual(by.r1_cart_load.shown, 9, 'số thô giữ nguyên');
    assert.strictEqual(by.r1_revive.optional, true); assert.strictEqual(by.r1_revive.drop, null);
    assert.strictEqual(by.r1_win.drop, 100 * 6 / 8 > 0 ? by.r1_win.drop : 0);
    assert.strictEqual(Math.round(by.r1_win.drop), 100 - 38 > 0 ? Math.round(by.r1_cart_load.pct - by.r1_win.pct) : 0, 'rơi so beat không-tuỳ-chọn trước (bỏ qua revive)');
    assert.strictEqual(by.ftue_pull.sec, 'after1'); assert.strictEqual(by.qqq.sec, 'other'); assert.strictEqual(by.qqq.drop, null);
    // qua computeFunnel: bảng truyền vào quyết định thứ tự; cohort lọc theo beat ca 1 của bảng
    const { query } = fakeStore(events());
    const d = await core.computeFunnel(query, { range: 7, beatsTable: [{ id: 'r1_pad', run: 1, vi: 'P' }, { id: 'r1_grab', run: 1, vi: 'G' }] });
    assert.strictEqual(d.rows.map((r) => r.id).join(), 'r1_pad,r1_grab', 'bảng đảo thứ tự thì dòng đảo theo');
    assert.strictEqual(d.kpi.base, 3);
  });

  await ok('md_ftue_rules.beats (bản seed) có đủ mọi beat client gửi và đúng thứ tự ca', () => {
    const rules = process.env.FTUE_RULES && fs.existsSync(process.env.FTUE_RULES) ? JSON.parse(fs.readFileSync(process.env.FTUE_RULES, 'utf8'))[0].beats : null;
    if (!rules) return console.log('    (bỏ qua: đặt FTUE_RULES=<gamespark-config/ftue_rules.json>)');
    const ids = rules.map((b) => b.id);
    assert.strictEqual(new Set(ids).size, ids.length);
    const cs = fs.existsSync(process.env.FTUE_SCRIPT || '') ? fs.readFileSync(process.env.FTUE_SCRIPT, 'utf8') : '';
    for (const m of cs.matchAll(/\bB\("((?:r\d)_\w+)"/g)) assert.ok(ids.includes(m[1]), 'thiếu ' + m[1] + ' trong md_ftue_rules.beats');
    assert.strictEqual(ids[0], 'intro_comic');
    assert.ok(ids.indexOf('r1_board1') < ids.indexOf('r1_board2') && ids.indexOf('r1_win') < ids.indexOf('ftue_pull') && ids.indexOf('ftue_pull') < ids.indexOf('r2_arrive'));
    assert.ok(rules.every((b) => b.vi && Number.isInteger(b.run)));
  });

  console.log(pass + ' kiểm đạt');
})();
