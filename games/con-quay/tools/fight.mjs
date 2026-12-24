// node tools/fight.mjs <thư mục> [p|l|pc] [day=4] [pvp=1] — vào trận thật từ giao diện, chụp theo nhịp, báo khung/giây.
import { serve, launch } from './shoot.mjs'; import fs from 'node:fs';
const out = process.argv[2], kind = process.argv[3] || 'p', day = +(process.argv[4] || 4), pvp = process.argv[5] !== '0', kill = setTimeout(() => { console.error('quá giờ'); process.exit(2); }, 170000); fs.mkdirSync(out, { recursive: true });
const VP = { p: { width: 390, height: 844 }, l: { width: 960, height: 440 }, pc: { width: 1366, height: 768 } }[kind];
const { s, base } = process.env.CQ_URL ? { base: process.env.CQ_URL } : await serve(), b = await launch(), c = await b.newContext({ viewport: VP, deviceScaleFactor: kind === 'pc' ? 1 : 2 });
await c.addInitScript(() => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); });
const p = await c.newPage(); let err = 0; p.on('pageerror', (e) => { err++; console.log('LỖI', e.message, (e.stack || '').split('\n').slice(1, 3).join(' ')); }); p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300))); p.on('response', (r) => r.status() >= 400 && console.log(r.status(), r.url()));
await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY, null, { timeout: 40000 }); await p.mouse.click(5, 5);
await p.evaluate(({ day, pvp }) => { const r = (CQ.run = CQ.Run.create('chu-tuoc', 77)); r.s.day = day; r.s.level = day; r.s.hour = pvp ? 4 : 2; const add = (id, t, at) => r.s.ring.push({ id, tier: t, at, uid: r.s.uid++ }); r.s.ring = []; add('banh-phao', 1, 0); add('nanh-than', 1, 2); add('long-vu-ruc', 1, 3); r.enterHour(); CQ.go('run'); CQ.layout(); CQ.render(); }, { day, pvp });
if (!pvp) { await p.click('[data-rival="1"]'); await p.click('[data-duel]'); } await p.waitForTimeout(600); const t0 = Date.now(); await p.click('[data-a=fight]'); await p.waitForTimeout(1100); await p.screenshot({ path: `${out}/${kind}-00-pull.png` });
await p.waitForTimeout(760 - 0); await p.keyboard.press('Space');
await p.evaluate(() => { window.FT = []; let l = performance.now(); const f = (t) => { FT.push(t - l); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
for (let i = 1; i <= 26; i++) { await p.waitForTimeout(i < 6 ? 420 : 900); const st = await p.evaluate(() => ({ m: !document.querySelector('#modal').hidden, t: CQ.fight.m?.time })); await p.screenshot({ path: `${out}/${kind}-${String(i).padStart(2, '0')}.png` }); if (st.m) break; }
const f = await p.evaluate(() => { const a = FT.slice(5).sort((x, y) => x - y); return { n: a.length, p50: a[a.length >> 1], p99: a[Math.floor(a.length * 0.99)], max: a[a.length - 1], gl: CQ.fight.view?.info?.() || null }; });
console.log('giây thật', (Date.now() - t0) / 1000, 'khung', JSON.stringify(f), 'lỗi', err); clearTimeout(kill); await b.close(); s?.close();
