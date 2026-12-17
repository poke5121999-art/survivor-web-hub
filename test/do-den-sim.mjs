// node test/do-den-sim.mjs — luật Đò Đèn, toàn bộ màn, và "mọi sự kiện đều có tiếng + tệp tiếng tồn tại".
import * as S from '../games/do-den/js/sim.js';
import { LEVELS } from '../games/do-den/js/levels.js';
import { SOUNDS } from '../games/do-den/js/audio.js';
import { solve } from '../games/do-den/tools/solve.mjs';
import { readFileSync, existsSync } from 'node:fs';

const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails.push(msg); };
const types = ev => ev.map(e => e.t).join(',');
const tap = (s, x, y) => S.step(s, { type: 'tap', x, y });

{
  const s = S.load({ id: 't1', benches: 2, boats: 'rg', grid: ['rrr', 'ggg'], mods: {} });
  check(types(tap(s, 0, 0)) === 'exit,board,combo', 'khách cùng màu đò lên thẳng đò');
  tap(s, 1, 0);
  check(types(tap(s, 2, 0)) === 'exit,board,combo,depart,arrive', 'đủ 3 khách thì đò rời bến và đò kế cập bến');
  check(S.boat(s).color === 'g' && s.departed.r === 1, 'đò kế là đò xanh, đã chạy 1 đò đỏ');
}
{
  const s = S.load({ id: 't2', benches: 2, boats: 'rg', grid: ['gr', 'rg', 'gr'], mods: {} });
  check(types(tap(s, 0, 0)) === 'exit,bench', 'khác màu thì ngồi ghế chờ');
  check(s.combo === 0 && s.bench.length === 1, 'ngồi ghế chờ thì ngắt chuỗi');
  const s2 = S.load({ id: 't2b', benches: 2, boats: 'rg', grid: ['gg', 'rr'], mods: {} });
  tap(s2, 0, 0);
  const ev = tap(s2, 1, 0);
  check(ev.some(e => e.t === 'lose') && s2.phase === 'lost', 'đầy 2/2 ghế chờ là thua');
}
{
  const s = S.load({ id: 't3', benches: 3, boats: 'rg', grid: ['gr', 'gr', 'gr'], mods: {} });
  tap(s, 0, 0); tap(s, 0, 1);
  const ev = [...tap(s, 1, 0), ...tap(s, 1, 1), ...tap(s, 1, 2)];
  check(ev.filter(e => e.t === 'board' && e.fromBench).length === 2, 'đò xanh cập bến thì 2 khách xanh ở ghế chờ tự lên');
}
{
  const s = S.load({ id: 't4', benches: 5, boats: 'rr', grid: ['r.r', 'rRr'], mods: {} });
  check(!S.at(s, 1, 1).hidden, 'khách che mặt có lối ra từ đầu thì hiện màu ngay');
  const s2 = S.load({ id: 't4b', benches: 5, boats: 'rr', grid: ['rrr', 'rrr', '#R#'], mods: {} });
  check(S.at(s2, 1, 2).hidden, 'khách che mặt bị vây thì còn ẩn');
  check(types(tap(s2, 1, 2)) === 'blocked', 'chạm khách ẩn thì bị chặn');
  const ev = [...tap(s2, 1, 0), ...tap(s2, 1, 1)];
  check(ev.some(e => e.t === 'reveal') && !S.at(s2, 1, 2).hidden, 'mở lối thì khách ẩn hiện màu');
}
{
  const s = S.load({ id: 't5', benches: 5, boats: 'rgg', grid: ['rrr', 'g.g', 'ggg'], mods: { '1,2': { ice: 1 } } });
  check(tap(s, 1, 2)[0].why === 'ice', 'khách đóng băng chưa đi được');
  tap(s, 0, 0); tap(s, 1, 0); const ev = tap(s, 2, 0);
  check(ev.some(e => e.t === 'thaw' && e.left === 0) && S.at(s, 1, 2).ice === 0, 'một chuyến đò rời bến làm tan 1 lớp băng');
}
{
  const s = S.load({ id: 't6', benches: 5, boats: 'rb', grid: ['rr', 'r^'], mods: { '1,1': { tunnel: { dir: 'u', queue: 'bbb' } } } });
  const ev = tap(s, 1, 0);
  check(ev.some(e => e.t === 'spawn' && e.color === 'b' && e.left === 2), 'ô trước nhà ga trống thì nhà ga nhả khách kế tiếp');
  check(S.census(s).b === 3, 'nhà ga đếm đủ khách trong hàng đợi');
}
{
  const s = S.load({ id: 't7', benches: 5, boats: 'rg', grid: ['r+r', 'r.g', '.gg'], mods: { '1,0': { gate: { color: 'r', need: 1 } } } });
  check(S.validate({ id: 't7', boats: 'rg', grid: ['r+r', 'r.g', '.gg'], mods: { '1,0': { gate: { color: 'r', need: 1 } } } }).length === 0, 'màn thử rào đủ khách');
  tap(s, 0, 0); tap(s, 2, 0);
  check(S.at(s, 1, 0).kind === 'gate', 'rào còn đóng khi chưa đủ đò màu đó');
  const ev = tap(s, 0, 1);
  check(ev.some(e => e.t === 'gate') && S.at(s, 1, 0) === null, 'rào đỏ mở khi một đò đỏ rời bến');
}
{
  const s = S.load({ id: 't8', benches: 5, boats: 'r', grid: ['r.', 'rr'], mods: { '0,1': { rope: [1, 1] } } });
  check(S.tappable(s).every(o => !(o.x === 0 && o.y === 1)), 'đôi bạn: một người bị chắn thì cả đôi chưa đi');
  tap(s, 0, 0);
  const ev = tap(s, 0, 1);
  check(ev.filter(e => e.t === 'exit').length === 2, 'đôi bạn đi cùng một lượt');
}
{
  const s = S.load({ id: 't9', benches: 5, boats: 'rr', grid: ['rrr', 'rrr'], mods: { '1,1': { sleep: true } } });
  check(tap(s, 1, 1)[0].why === 'sleep', 'khách ngủ gật không đi được');
  const ev = tap(s, 1, 0);
  check(ev.some(e => e.t === 'wake'), 'mở ô bên cạnh thì khách thức dậy');
}
{
  const s = S.load({ id: 't10', benches: 5, boats: 'rg', grid: ['ggg', 'rrr'], mods: {} });
  const ev = S.step(s, { type: 'magnet' });
  check(ev.filter(e => e.t === 'lift').length === 3 && s.departed.r === 1, 'Đom Đóm gọi đủ 3 khách đỏ dù bị chắn, đò chạy');
  const s2 = S.load({ id: 't11', benches: 5, boats: 'rgb', grid: ['rgb', 'rgb', 'rgb'], mods: {} });
  const sorted = o => JSON.stringify(Object.entries(o).sort());
  const before = sorted(S.census(s2));
  S.step(s2, { type: 'shuffle', seed: 99 });
  check(sorted(S.census(s2)) === before, 'Đổi Áo giữ nguyên số khách mỗi màu');
  const s3 = S.load({ id: 't12', benches: 5, boats: 'rg', grid: ['ggg', 'rrr'], mods: {} });
  S.step(s3, { type: 'lift', x: 0, y: 1 });
  check(S.boat(s3).seats === 1, 'Đèn Bay nhấc khách bị chắn lên thẳng đò');
  S.step(s3, { type: 'addBench' });
  check(s3.benchCap === 6, 'Thêm Ghế tăng sức chứa ghế chờ');
}
{
  const s = S.load({ id: 't13', benches: 5, boats: 'rrr', grid: ['rrr', 'rrr', 'rrr'], mods: {} });
  let charge = false;
  for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) charge = tap(s, x, y).some(e => e.t === 'charge') || charge;
  check(charge && s.charges === 1, '9 khách lên thẳng đò liền mạch nạp đầy 1 Đom Đóm');
  check(s.phase === 'won', 'hết đò là thắng');
}

// Toàn bộ màn: số khách khớp số chỗ, giải được, và độ khó đi theo nhịp (màn khó thấp hơn màn thường).
let unsolved = 0;
for (const L of LEVELS) {
  const errs = S.validate(L);
  if (errs.length) check(false, `màn ${L.id} lệch số khách: ${errs.join('; ')}`);
  if (solve(L, 120000).win !== true) unsolved++;
}
check(unsolved === 0, `${LEVELS.length} màn đều có lời giải (bộ giải DFS)`);
const avg = tag => { const a = LEVELS.filter(L => L.id > 3 && (L.tag || '') === tag).map(L => L.stats.casual); return a.reduce((x, y) => x + y, 0) / a.length; };
check(avg('siêu khó') < avg('khó') && avg('khó') < avg(''), `độ khó theo nhịp: thường ${avg('').toFixed(2)} > khó ${avg('khó').toFixed(2)} > siêu khó ${avg('siêu khó').toFixed(2)}`);

// Mọi loại sự kiện sim phát ra đều được main.js gắn tiếng/hiệu ứng, và mọi tệp tiếng tồn tại.
const main = readFileSync(new URL('../games/do-den/js/main.js', import.meta.url), 'utf8');
const silent = S.EVENT_TYPES.filter(t => !new RegExp(`case '${t}':`).test(main));
check(silent.length === 0, `mọi sự kiện có tiếng trong main.js (thiếu: ${silent.join(', ') || 'không'})`);
const missing = Object.values(SOUNDS).filter(s => !existsSync(new URL(`../games/do-den/audio/${s.file}.mp3`, import.meta.url))).map(s => s.file);
check(missing.length === 0, `đủ ${Object.keys(SOUNDS).length} tệp tiếng (thiếu: ${missing.join(', ') || 'không'})`);

console.log(fails.length ? `\n${fails.length} FAIL` : '\nall ok');
process.exit(fails.length ? 1 : 0);
