// node tools/autoplay.mjs [linh thú] [số ngày=3] [l|pc] [thư mục ảnh] — chơi thật bằng chuột từ màn chờ: mua, kéo thả, chọn, vào sân, bấm tiếp tục. Dò lỗi trang và chỗ kẹt.
import { serve, launch } from './shoot.mjs'; import fs from 'node:fs';
const beast = process.argv[2] || 'bach-ho', days = +(process.argv[3] || 3), kind = process.argv[4] || 'l', out = process.argv[5], T0 = Date.now(), LIMIT = 560000, kill = setTimeout(() => { console.error('quá giờ'); process.exit(2); }, LIMIT + 20000); if (out) fs.mkdirSync(out, { recursive: true });
const VP = { l: { width: 960, height: 440 }, pc: { width: 1366, height: 768 } }[kind];
const { s, base } = process.env.CQ_URL ? { base: process.env.CQ_URL } : await serve(), b = await launch(), c = await b.newContext({ viewport: VP }); let err = 0, bad = 0;
await c.addInitScript(() => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); localStorage.setItem('conquay.meta', localStorage.getItem('conquay.meta') || JSON.stringify({ league: 5, runs: 5, coached: 1 })); navigator.getGamepads = () => []; if (!localStorage.getItem('conquay.speed')) localStorage.setItem('conquay.speed', 2); });
const p = await c.newPage(); p.on('pageerror', (e) => { err++; console.log('LỖI', e.message, (e.stack || '').split('\n').slice(1, 3).join(' ')); }); p.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) { bad++; console.log(r.status(), r.url()); } });
await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY, null, { timeout: 60000 }); const w = (ms) => p.waitForTimeout(ms), click = async (sel) => { const e = p.locator(sel).first(); await e.click({ timeout: 6000 }); await w(380); }, twice = async (sel) => { await click(sel); if (await p.locator(sel + '.armed').count()) await click(sel); }; // ô lựa chọn: chạm lần đầu để xem, lần nữa để chọn
await click('[data-t=new]'); if (await p.locator('[data-m=fresh]').count()) await click('[data-m=fresh]'); await click(`[data-b=${beast}]:visible`); await click('[data-start]'); await w(500);
const hist = []; let n = 0, stuck = 0, lastKey = '', fights = 0;
while (Date.now() - T0 < LIMIT) {
  const st = await p.evaluate(() => { const r = CQ.run, ph = r.s.phase; return { scr: CQ.screen, modal: !document.querySelector('#modal').hidden, k: ph.kind, day: r.s.day, hour: r.s.hour, gold: r.s.gold, wins: r.s.wins, pr: r.s.prestige, lv: r.s.level, ring: r.s.ring.map((x) => x.id + x.tier), bench: r.s.bench.length, stock: (ph.stock || []).map((x) => ({ c: x.cost, s: !!x.sold, slot: x.it.id })), n: (ph.opts || []).length }; });
  const key = JSON.stringify(st); stuck = key === lastKey ? stuck + 1 : 0; lastKey = key; if (stuck > (st.scr === 'fight' ? 80 : 25)) { console.log('KẸT', key); await p.screenshot({ path: (out || '.') + '/ket.png' }); break; }
  if (st.scr === 'end' || st.day > days) { console.log('dừng:', st.scr, 'ngày', st.day, 'thắng', st.wins, 'uy tín', st.pr, 'cấp', st.lv, st.ring.join(' ')); if (out) await p.screenshot({ path: `${out}/${kind}-end.png` }); break; }
  if (st.modal) { if (out) await p.screenshot({ path: `${out}/${kind}-${String(++n).padStart(3, '0')}-ketqua.png` }); await click('[data-m=after]').catch(() => {}); fights++; await w(300); continue; }
  if (st.scr === 'fight') { await w(700); continue; }
  if (out) await p.screenshot({ path: `${out}/${kind}-${String(++n).padStart(3, '0')}-${st.k}.png` });
  if (st.k === 'gift') await twice(`[data-gift="${n % 3}"]`);
  else if (st.k === 'charm') { if (!st.ring.length) await click('[data-a=skip]'); else { await p.locator('#strip .can').first().click({ force: true }); await w(150); await click('[data-do=stick]').catch(() => click('[data-a=skip]')); } }
  else if (st.k === 'choose') await twice('[data-choose="' + (st.hour === 0 ? 0 : 1) + '"]');
  else if (st.k === 'shop') {
    const i = st.stock.findIndex((x) => !x.s && x.c <= st.gold); if (i < 0 || st.bench > 4) { await click('[data-a=leave]'); continue; }
    if (n % 2) { await click(`[data-stock="${i}"]`); await click('[data-do=buy]').catch(async () => { await click('[data-m=sheet]').catch(() => {}); await click('[data-a=leave]'); }); }
    else { const A = await p.evaluate((i) => { const q = document.querySelector(`[data-stock="${i}"]`).getBoundingClientRect(), o = document.querySelector(`#strip [data-cell="${Math.floor(Math.random() * CQ.run.open)}"]`).getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2, o.x + o.width / 2, o.y + o.height / 2]; }, i); await p.mouse.move(A[0], A[1]); await p.mouse.down(); await p.mouse.move(A[2], A[3], { steps: 8 }); await w(60); await p.mouse.up(); await w(250); const same = await p.evaluate((i) => !CQ.run.s.phase.stock?.[i]?.sold, i); if (same) await click('[data-a=leave]'); }
  } else if (st.k === 'event') await (await p.locator('[data-ev]:not(.is-off)').count() ? twice('[data-ev]:not(.is-off)') : click('[data-a=leave]'));
  else if (st.k === 'parts') { await click('[data-loot="0"]'); await click('[data-do=take]'); await w(100); if (await p.evaluate(() => CQ.run.s.phase.kind === 'parts')) { await click('[data-m=sheet]').catch(() => {}); await click('[data-a=skip]'); } }
  else if (st.k === 'training') await twice('[data-tr="0"]'); else if (st.k === 'level') await twice(`[data-lv="${n % 3}"]`); else if (st.k === 'mile' || st.k === 'fate') { await twice(`[data-goal="${n % 3}"]`); if (await p.evaluate((k) => CQ.run.s.phase.kind === k, st.k)) await twice('[data-goal="1"]'); }
  else if (st.k === 'upgrade' || st.k === 'transmute') {
    const q = await p.evaluate((k) => { const r = CQ.run, cap = r.s.day < 4 ? 1 : r.s.day < 8 ? 2 : 3, x = r.all().find(({ it, loc }) => loc.zone === 'ring' && (k === 'transmute' || it.tier < cap)) || r.all().find(({ it, loc }) => loc.zone !== 'inlay' && k === 'upgrade' && it.tier < cap), e = x && [...document.querySelectorAll(`[data-uid="${x.it.uid}"]`)].map((n) => n.querySelector('span') || n)[0]; if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, st.k);
    if (q) { await p.mouse.click(...q); await w(420); await click('[data-do=pick]').catch(() => {}); } else await click('[data-a=skip]').catch(() => {}); }
  else if (st.k === 'rivals') { await click('[data-rival="0"]'); await click('[data-duel]'); }
  else if (st.k === 'fight') { hist.push(`N${st.day}${st.hour === 4 ? 'P' : 'E'}`); await click('[data-st=' + ['thang', 'nghieng', 'bo'][n % 3] + ']'); if (await p.locator('[data-a=peek]').count()) await click('[data-a=peek]'); await click('[data-a=fight]'); await w(700); }
}
console.log('trận', fights, '| lỗi trang', err, '| tệp hỏng', bad, '| giây', Math.round((Date.now() - T0) / 1000)); clearTimeout(kill); await b.close(); s?.close(); process.exit(err || bad ? 1 : 0);
