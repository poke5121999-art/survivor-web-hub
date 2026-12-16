// Phễu hướng dẫn 3 ca: MỘT định nghĩa truy vấn dùng chung cho tools/ftue-funnel.mjs (CLI, qua MCP) và hàm Supabase gs-funnel của hub (qua admin API).
// Bản gốc ở đây (REPO_Meta/tools). Bản chép nguyên văn ở survivor-web-hub/supabase/functions/gs-funnel/funnel-core.js: sửa ở đây rồi
// `node tools/test-ftue-funnel-core.mjs <thư mục hub>` báo lệch. Chỉ dùng API chuẩn web (chạy được trong Deno lẫn Node), không import gì.
//
// computeFunnel(query, opts): query(metric, view) -> Promise<answer> của gs_analytics_query (analytics/game/query).
// Cách đếm "người": bucket TUẦN của kho (mỗi người một lần trong tuần lịch thứ Hai-Chủ nhật), cộng các tuần trong khoảng.
//   Trước đây cộng theo NGÀY nên một người qua nhiều ngày đếm nhiều lần. Còn sót: cùng một người làm lại cùng một beat ở hai tuần
//   lịch khác nhau (khoảng qua thứ Hai) đếm hai lần; hướng dẫn xong trong ngày đầu nên sai lệch nhỏ, kho không có cách đếm khác.
// Beat thuộc ca nào = tiền tố r1_/r2_/r3_ của id (client đặt đúng thế): nhờ vậy truy vấn không cần tách theo ca, 23 truy vấn thay cho ~50.
// Thứ tự beat = trung bình `total` lúc beat hiện. Trung vị / p90 nội suy tuyến tính từ lưới ngưỡng giây (xấp xỉ).

export const GRID = [5, 10, 15, 25, 40, 75, 150];
export const RANGES = [7, 14, 30, 90];
export const rangeFor = (days) => RANGES.find((r) => r >= days) || 90;
export const runOf = (beat) => { const m = /^r([123])_/.exec(beat); return m ? +m[1] : 0; };
const SKIP = /_skip$/;
const TEST_BEAT = /^smoke_/;   // beat do danh tính smoke (claude-smoke-*) gửi; kho không lọc được theo id người chơi nên loại theo tên beat
// Bảng beat (thứ tự chơi + tên Việt) đọc ONLINE từ md_ftue_rules.beats [{id, run, vi, optional?, after?}], truyền vào opts.beatsTable; không có danh sách cứng ở đây.

const where = (...c) => c.map(([param, op, value]) => ({ param, op, value }));
const sumPoints = (s) => (s.points || []).reduce((a, p) => a + (((p.values || [])[0] || {}).count || 0), 0);
// { giá trị by: tổng } từ câu trả lời tách theo param; bỏ unset/other.
export function byMap(a) {
  const m = {};
  for (const s of a.series || []) if (s.value !== undefined && s.value !== "unset" && s.value !== "other") m[s.value] = (m[s.value] || 0) + sumPoints(s);
  return m;
}
function avgMap(a) {
  const m = {};
  for (const s of a.series || []) {
    const pts = (s.points || []).map((p) => (p.values || [])[0]).filter((v) => v && typeof v.value === "number" && v.count !== 0);
    if (pts.length) m[s.value] = pts.reduce((x, v) => x + v.value, 0) / pts.length;
  }
  return m;
}
const byBeat = { by: { param: "beat" } };
const ev = (event, w) => ({ kind: "count", event, where: w });
const pl = (event, w) => ({ kind: "players", event, where: w });
const SHOWN = ["phase", "eq", "shown"], DONE = ["phase", "eq", "done"];

export function quantile(cdf, total, p) {
  if (!total) return null;
  const want = p * total;
  let prevT = 0, prevC = 0;
  for (const [t, c] of cdf) {
    if (c >= want) return c === prevC ? t : prevT + ((want - prevC) / (c - prevC)) * (t - prevT);
    prevT = t; prevC = c;
  }
  return null; // hơn ngưỡng lớn nhất
}

// Retention: n = cỡ nhóm (không subset: installs; có subset: count / percent của từng ngày vì installs vẫn là cả cohort), kept = số quay lại.
const sumRet = (a, subset) => ((a.series[0] || {}).points || []).reduce((x, p) => {
  const v = (p.values || [])[0] || {};
  const n = subset ? (v.percent > 0 ? Math.round(v.count / v.percent) : 0) : p.installs;
  return { n: x.n + n, kept: x.kept + (v.count || 0) };
}, { n: 0, kept: 0 });

// filter: mảng điều kiện view.filter ({dim, op, value}); wantPct false bỏ 8 truy vấn phân vị.
// Trả về JSON thuần (lưu cache được): { range, filter, queries, beats{id:{...}}, order[], runs{1..3:{won,lost,quit,closed}}, endCount, d1, cohort, wantPct }.
export async function computeFunnel(query, opts = {}) {
  const range = rangeFor(opts.range || 7);
  const filter = opts.filter || [];
  const wantPct = opts.wantPct !== false;
  const includeTest = !!opts.includeTest;
  const table = (Array.isArray(opts.beatsTable) ? opts.beatsTable : []).filter((b) => b && typeof b.id === "string" && Number.isInteger(b.run));
  let queries = 0;
  const q = async (metric, view, bucket = "week") => {
    queries++;
    return query(metric, Object.assign({ range, bucket, show: "count" }, filter.length ? { filter } : {}, view || {}));
  };

  const shown = byMap(await q(pl("ftue_beat", where(SHOWN)), byBeat));
  const done = byMap(await q(pl("ftue_beat", where(DONE)), byBeat));
  const order = avgMap(await q({ kind: "avg", event: "ftue_beat", param: "total", per: "line", where: where(SHOWN) }, byBeat));
  const stuck = byMap(await q(pl("ftue_stuck"), byBeat));
  const exits = {};
  for (const how of ["quit", "close", "background"]) {
    const m = byMap(await q(pl("ftue_exit", where(["how", "eq", how])), byBeat));
    for (const b of Object.keys(m)) (exits[b] = exits[b] || {})[how] = m[b];
  }
  const runs = {};
  for (const run of [1, 2, 3]) runs[run] = byMap(await q(pl("ftue_run", where(["run", "eq", run])), { by: { param: "result" } }));

  // MỘT cohort cho mọi KPI: người gửi ít nhất một ftue_beat (không kể beat test, trừ khi includeTest). Thắng ca và D1 tính trong cohort này.
  // Cohort lọc beat test bằng danh sách beat ca 1 của bảng (where `in` tối đa 20 giá trị); bảng trống thì không lọc được ở mức người chơi.
  const cohortIds = table.filter((b) => b.run <= 1 && !b.after && !/_win$/.test(b.id)).map((b) => b.id).slice(0, 20);
  const cohortWhere = includeTest || !cohortIds.length ? undefined : where(["beat", "in", cohortIds]);
  const beatPlayers = sumPoints((await q(pl("ftue_beat", cohortWhere))).series[0] || {});
  const d1c = sumRet(await q({ kind: "retention", subset: Object.assign({ event: "ftue_beat", withinDays: 3 }, cohortWhere ? { where: cohortWhere } : {}), days: [1] }, {}, "day"), true);

  // Beat có cả bản _skip (người chơi được bỏ qua): tính vào beat gốc là đã tới đó, không thành dòng riêng.
  const ids = new Set([...Object.keys(shown), ...Object.keys(done), ...Object.keys(stuck), ...Object.keys(exits)]);
  const beats = {};
  for (const id of ids) {
    if (SKIP.test(id) || (!includeTest && TEST_BEAT.test(id))) continue;
    const skipped = done[id + "_skip"] || 0;
    beats[id] = {
      shown: Math.max(shown[id] || 0, done[id] || 0, skipped), done: done[id] || 0, skipped,
      stuck: stuck[id] || 0, quit: (exits[id] || {}).quit || 0, close: (exits[id] || {}).close || 0, background: (exits[id] || {}).background || 0,
      order: order[id] ?? null, p50: null, p90: null,
    };
  }
  if (wantPct) {
    const doneLines = byMap(await q(ev("ftue_beat", where(DONE)), byBeat));
    const cdf = {};
    for (const t of GRID) {
      const m = byMap(await q(ev("ftue_beat", where(DONE, ["sec", "lte", t])), byBeat));
      for (const b of Object.keys(beats)) (cdf[b] = cdf[b] || []).push([t, m[b] || 0]);
    }
    for (const b of Object.keys(beats)) {
      const total = doneLines[b] || 0;
      beats[b].doneLines = total;
      beats[b].p50 = quantile(cdf[b] || [], total, 0.5);
      beats[b].p90 = quantile(cdf[b] || [], total, 0.9);
    }
  }
  // Kết cục hướng dẫn (ftue_step end) và D1 theo kết cục (cohort: bucket ngày, mỗi người một cohort).
  const endCount = byMap(await q(pl("ftue_step", where(["to", "eq", "done"])), { by: { param: "end" } }));
  const all = sumRet(await q({ kind: "retention", days: [1] }, {}, "day"));
  const d1 = {};
  for (const end of ["finished", "quit", "skipped"]) {
    d1[end] = sumRet(await q({ kind: "retention", subset: { event: "ftue_step", withinDays: 3, where: where(["end", "eq", end]) }, days: [1] }, {}, "day"), true);
  }
  const sub = Object.values(d1).reduce((a, x) => ({ n: a.n + x.n, kept: a.kept + x.kept }), { n: 0, kept: 0 });
  d1.never = { n: Math.max(0, all.n - sub.n), kept: Math.max(0, all.kept - sub.kept) };

  // Thắng ca không có beat riêng: lấy từ ftue_run result=won của ca đó (người chơi gửi beat cũng gửi ftue_run).
  for (const n of [1, 2, 3]) {
    const won = runs[n].won || 0, id = `r${n}_win`;
    if (won > ((beats[id] && beats[id].shown) || 0)) beats[id] = Object.assign({ shown: 0, done: 0, skipped: 0, stuck: 0, quit: 0, close: 0, background: 0, order: null, p50: null, p90: null }, beats[id] || {}, { shown: won });
  }
  // Cohort chung: người gửi ít nhất một ftue_beat, hay người mở comic nếu nhiều hơn.
  const base = Math.max(beatPlayers, (beats.intro_comic && beats.intro_comic.shown) || 0);

  // KPI: cùng cohort `base`. null = không tính được trên cohort này (trang hiện "—").
  const won1 = runs[1].won || 0, won3 = runs[3].won || 0;
  const warn = [];
  const cap = (n, name) => { if (n > base) warn.push(`${name} ${n} > cohort ${base}`); return Math.min(n, base); };
  const w1 = base ? cap(won1, "ca 1 thắng") : null;
  let w3 = base ? cap(won3, "ca 3 thắng") : null;
  if (w1 !== null && w3 > w1) { warn.push(`xong cả 3 ca ${w3} > xong ca 1 ${w1}`); w3 = w1; }
  const kpi = { base, won1: w1, won3: w3, d1: base && d1c.n ? { n: d1c.n, kept: d1c.kept } : null, warn };
  if (warn.length && typeof console !== "undefined") console.warn("ftue funnel KPI lệch cohort: " + warn.join("; "));

  const rows = buildRows(beats, table, base);
  return { range, filter, queries, wantPct, includeTest, kpi, beats, rows, order: rows.map((r) => r.id), runs, endCount, d1, cohort: all, tableSize: table.length };
}

// Dòng phễu theo THỨ TỰ CHƠI của bảng (beat lạ xếp cuối, mục "other", theo `total` trung bình). pct = % còn lại so với cohort, chặn 100;
// drop = điểm % rơi so với dòng không-tuỳ-chọn liền trước; thấy nhiều người hơn dòng trước thì drop 0 và `repeat` (bỏ qua hay chơi lại), số thô giữ nguyên ở `shown`.
export function buildRows(beats, table, base) {
  const seen = new Set();
  const entries = [];
  for (const t of table) if (!seen.has(t.id) && beats[t.id] && beats[t.id].shown > 0) { seen.add(t.id); entries.push({ id: t.id, vi: t.vi || null, run: t.run, optional: !!t.optional, after: !!t.after, sec: t.after ? "after" + t.run : t.run === 0 ? "open" : "c" + t.run }); }
  Object.keys(beats).filter((id) => !seen.has(id) && beats[id].shown > 0).sort((a, b) => (beats[a].order ?? 1e9) - (beats[b].order ?? 1e9) || a.localeCompare(b))
    .forEach((id) => entries.push({ id, vi: null, run: runOf(id), optional: false, after: false, sec: "other", unknown: true }));
  let prev = null;
  return entries.map((e) => {
    const b = beats[e.id];
    const r = Object.assign({}, e, { shown: b.shown, done: b.done, skipped: b.skipped, stuck: b.stuck, quit: b.quit, close: b.close, background: b.background, p50: b.p50, p90: b.p90 });
    r.pct = base ? Math.min(100, (100 * b.shown) / base) : null;
    r.drop = null; r.repeat = false;
    if (!e.optional && !e.unknown && r.pct !== null) {
      if (prev) { const d = prev.pct - r.pct; r.drop = d > 0 ? d : 0; r.repeat = d < 0; }
      prev = r;
    }
    return r;
  });
}

// Số truy vấn một lần tính (để hàm giữ sổ hạn mức 60 truy vấn/giờ trước khi chạy).
export const queryCount = (wantPct = true) => 17 + (wantPct ? 1 + GRID.length : 0);

// Giá trị lọc của trang: nền tảng và bản build -> view.filter.
export function filterFor({ platform, build } = {}) {
  const f = [];
  if (platform === "mobile") f.push({ dim: { builtin: "platform" }, op: "in", value: ["android", "ios"] });
  else if (platform === "steam") f.push({ dim: { builtin: "platform" }, op: "eq", value: "steam" });
  if (build) f.push({ dim: { builtin: "app" }, op: "eq", value: String(build) });
  return f;
}
