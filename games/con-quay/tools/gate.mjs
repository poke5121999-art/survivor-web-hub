// node tools/gate.mjs [thư mục nhật ký] : CỔNG PHÁT HÀNH. Một lệnh, chạy trên máy linux, dưới 6 phút; dòng cuối là ĐÈN XANH (mã 0) hoặc ĐÈN ĐỎ (mã 1).
//   Có từ sau rev 20261226c: bản đó qua mọi bài thử luật và hai trận soak nhưng trận nào có Cánh Phượng cũng không vào được.
//   Gồm: soát mọi món, quái, linh thú qua đủ năm chiêu cuối ở hai bậc (gate-view.mjs) | 12 trận thật (gate-fights.mjs) | người chơi mù ở giải 1 và 2 | hai dạng đấu nhiều hiệp của giải 3, 4 (gate-forms.mjs) | Hành Trình: người chơi mù từ bản lưu mới (máy tính, điện thoại), tải lại giữa lượt, tiếng Anh mặc định, bản lưu của chế độ cũ (test/con-quay-road.mjs) | ngày 1 của game đầy đủ | bốn bài thử luật.
//   CQ_BUILD=<gốc bản khác>: soát bản đó bằng cổng của bản này.  CQ_SLOTS=4: số Chrome cùng lúc.  CQ_ONLY=nhìn,luật: chỉ chạy các phần có chữ đó.  CQ_PC=1 mới cho chạy trên Windows.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
if (process.platform === 'win32' && !process.env.CQ_PC) { console.log('Cổng này chạy trên máy linux, không chạy trên máy chủ dự án.'); process.exit(2); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), MINE = path.resolve(HERE, '../../..'), BUILD = path.resolve(process.env.CQ_BUILD || MINE), T0 = Date.now(), sec = (t) => Math.round((Date.now() - t) / 1000);
const OUT = path.resolve(process.argv[2] || path.join(os.homedir(), 'cq-gate', new Date().toISOString().slice(0, 16).replace(/\D/g, ''))), SLOTS = +process.env.CQ_SLOTS || 4, ONLY = (process.env.CQ_ONLY || '').split(',').filter(Boolean); fs.mkdirSync(OUT, { recursive: true });
const rev = (fs.readFileSync(path.join(BUILD, 'games/con-quay/index.html'), 'utf8').match(/20\d{6}[a-z]+/) || ['?'])[0];
const tool = (f, ...a) => [path.join(HERE, f), ...a], test = (f, ...a) => [path.join(MINE, 'test', f), ...a], rule = (f) => [path.join(BUILD, 'test', f)], few = (x) => +(x.match(/(\d+) trận/)?.[1] || 0) >= 3 || 'đánh được dưới 3 trận';
// [tên, lệnh, hạn giây, cần Chrome, điều phải thấy trong kết quả]. Việc dài xếp trước.
const JOBS = [
  ['trận thật 1-4', tool('gate-fights.mjs', 'full', '0', '4'), 260, 1], ['trận thật 5-8', tool('gate-fights.mjs', 'full', '4', '8'), 260, 1],
  ...[0, 1, 2].map((i) => [`nhìn đủ ${i + 1}/3`, tool('gate-view.mjs', 'full', String(i), '3'), 260, 1]),
  ['trận thật 9-12, bậc nhẹ', tool('gate-fights.mjs', 'lite', '8', '12'), 230, 1], ['người mù giải 1', test('con-quay-screen.mjs', '90', 'pc', '1', '1'), 170, 1, few], ['người mù giải 2', test('con-quay-screen.mjs', '90', 'pc', '2', '2'), 170, 1, few],
  ...['3', '4'].flatMap((g) => ['full', 'lite'].map((t) => [`giải ${g} nhiều hiệp${t === 'lite' ? ', nhẹ' : ''}`, tool('gate-forms.mjs', g, t), 200, 1])),
  ['Hành Trình đầu đời', test('con-quay-road.mjs', '210', 'pc', '1', 'mù'), 270, 1], ['Hành Trình điện thoại', test('con-quay-road.mjs', '210', 'phone', '2', 'mù'), 270, 1], ['Hành Trình bản lưu cũ', test('con-quay-road.mjs', '170', 'pc', '1', 'cũ'), 230, 1],
  ['ngày 1 game đầy đủ', tool('autoplay.mjs', 'chu-tuoc', '1', 'pc'), 170, 1, (x) => /dừng: \S+ ngày 2/.test(x) || 'không sang được ngày 2'], ['nhìn bậc nhẹ', tool('gate-view.mjs', 'lite', '0', '1'), 200, 1],
  ...['sim', 'content', 'pack', 'fuzz'].map((k) => ['luật ' + k, rule(`con-quay-${k}.mjs`), 330, 0]),
].filter((j) => !ONLY.length || ONLY.some((o) => j[0].includes(o)));
// chỉ tắt tiến trình con của chính mình; playwright nhận SIGTERM thì tự đóng Chrome
const live = new Set(), stop = (c) => { try { c.kill('SIGTERM'); } catch { /* đã thoát */ } setTimeout(() => { try { c.kill('SIGKILL'); } catch { /* đã thoát */ } }, 5000).unref(); };
for (const k of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(k, () => { for (const c of live) stop(c); console.log('ĐÈN ĐỎ: bị ngắt giữa chừng'); setTimeout(() => process.exit(1), 800); });
const run = ([name, cmd, max, web, must]) => new Promise((ok) => {
  const t = Date.now(), log = path.join(OUT, name.replace(/[^\p{L}\d]+/gu, '-') + '.log'), env = { ...process.env, CQ_PC: '1', CQ_BUILD: BUILD, CQ_SLOTS: String(SLOTS), CQ_MAX: String((max - 6) * 1000) }; let x = '', late = 0;
  const c = spawn('nice', ['-n', '4', process.execPath, ...cmd], { cwd: path.join(web ? MINE : BUILD, 'games/con-quay'), env }); live.add(c); const k = setTimeout(() => { late = 1; stop(c); }, max * 1000); c.stdout.on('data', (d) => { x += d; }); c.stderr.on('data', (d) => { x += d; });
  c.on('close', (code) => {
    clearTimeout(k); live.delete(c); fs.writeFileSync(log, x); const L = x.trim().split('\n').filter((q) => q.trim()), m = must ? must(x) : true, why = [late && `quá ${max} giây`, code && !late && 'mã ' + code, m !== true && m, /(^|\n)KẸT /.test(x) && 'có màn kẹt'].filter(Boolean).join(', '), out = !!why && (late || /HẾT GIỜ|quá giờ/.test(L.at(-1) || '')) && !L.some((q) => /^(HỎNG \[|LỖI|KẸT )/.test(q) && !/quá giờ/.test(q)) && !/ lỗi: /.test(L.at(-1) || '');
    const r = { name, red: !!why, out, why: why + (out ? ', HẾT GIỜ mà chưa thấy lỗi' : ''), last: L.at(-1) || '', bad: L.filter((q) => /^\s*(HỎNG|KẸT|LỖI|TRƯỢT|✗|Error|TypeError|\S*Error:|page\.)|thủ phạm/.test(q)), slow: L.filter((q) => /^KHUNG DÀI/.test(q)) };
    console.log(`${r.red ? 'ĐỎ  ' : 'xanh'} ${String(sec(t)).padStart(4)}s  ${name}${why ? ' (' + why + ')' : ''}  ${r.last.slice(0, 170)}`); ok(r);
  });
});
console.log(`Cổng phát hành: rev ${rev} | ${BUILD} | ${JOBS.length} phần, ${SLOTS} Chrome cùng lúc | nhật ký ${OUT}`);
const q = JOBS.filter((j) => j[3]), res = [], lane = async () => { while (q.length) res.push(await run(q.shift())); };
await Promise.all([...JOBS.filter((j) => !j[3]).map(async (j) => res.push(await run(j))), ...Array.from({ length: SLOTS }, (_, i) => new Promise((r) => setTimeout(r, i * 1500)).then(lane))]);
const red = res.filter((r) => r.red), slow = res.flatMap((r) => r.slow.map((x) => `  ${r.name}: ${x.slice(10)}`));
if (slow.length) console.log('\nKhung dài hơn 100 ms giữa trận (chỉ để biết: máy đang chạy nhiều Chrome một lúc):\n' + slow.join('\n'));
if (red.length) { console.log('\nChỗ hỏng:'); for (const r of red) console.log(`  ${r.name}: ${r.why}\n` + (r.bad.length ? r.bad : [r.last]).slice(0, 6).map((x) => '    ' + x.trim().slice(0, 420)).join('\n')); }
console.log(`\n${red.length || !res.length ? 'ĐÈN ĐỎ' : 'ĐÈN XANH'}: rev ${rev}, ${res.length - red.length}/${res.length} phần đạt, ${sec(T0)} giây${red.length && red.every((r) => r.out) ? ' (chỉ vì HẾT GIỜ, chưa thấy lỗi nào: máy đang quá tải, chạy lại)' : ''}${ONLY.length ? ' (CHỈ CHẠY MỘT PHẦN, không đủ để phát hành)' : ''}`); process.exit(red.length || !res.length ? 1 : 0);
