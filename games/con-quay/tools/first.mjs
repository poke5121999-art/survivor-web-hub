// Màn chờ → chọn linh thú → quà → ghé đâu → sạp đầu, như người chơi mới: mọi việc chiếm luồng chính quá 100 ms và hàm nào làm, cú chạm nào phải chờ lâu, mỗi màn bao lâu đủ hình, trận đầu chờ bao lâu.
// node tools/first.mjs [tệp ảnh ra, không đuôi]   CQ_KIND=nguội|ấm|cả hai (mặc định)   CQ_READ=ms đứng đọc ở màn chờ   CQ_NOPROF=1: chỉ đồng hồ trong trang, không gắn máy đo hàm
import { serve, launch } from './shoot.mjs';
const [, , out = 'D:/con-quay-ref/r5/F/first'] = process.argv, { s, base } = process.env.CQ_URL ? { base: process.env.CQ_URL } : await serve(), b = await launch(), ms = (t) => new Promise((r) => setTimeout(r, t)), READ = +process.env.CQ_READ || 6000, NOPROF = process.env.CQ_NOPROF, KIND = process.env.CQ_KIND || 'nguội,ấm';
setTimeout(async () => { console.log('hết lượt'); await b.close().catch(() => {}); process.exit(3); }, +process.env.CQ_MAX || 230000);
const p = await b.newPage({ viewport: { width: 800, height: 360 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); let err = 0; p.on('pageerror', (e) => { err++; console.log('LỖI TRANG', e.message); });

/** Gom các mẫu liền nhau không nghỉ thành từng việc dài, kể tên hàm chiếm nhiều nhất (kể cả hàm nó gọi). */
function busy(pr) {
  const N = new Map(pr.nodes.map((x) => [x.id, x])), par = new Map(); pr.nodes.forEach((x) => (x.children || []).forEach((k) => par.set(k, x.id)));
  const nm = (x) => x.callFrame.functionName + ' ' + x.callFrame.url.split('/').pop().split('?')[0] + ':' + (x.callFrame.lineNumber + 1), f0 = pr.startTime / 1000; let t = 0, seg = null; const out = [];
  pr.samples.forEach((id, i) => {
    const d = pr.timeDeltas[i] / 1000, n = N.get(id).callFrame.functionName; t += d;
    if (/^\((idle|program|root)\)$/.test(n)) { if (seg) { seg.gap += d; if (seg.gap > 3) { if (seg.ms > 100) out.push(seg); seg = null; } } return; }
    seg ||= { at: f0 + t, ms: 0, gap: 0, f: new Map() }; seg.gap = 0; seg.ms += d; const seen = new Set();
    for (let q = id; q; q = par.get(q)) { const m = nm(N.get(q)); if (!seen.has(m) && !/^\(/.test(m)) { seen.add(m); seg.f.set(m, (seg.f.get(m) || 0) + d); } }
  }); if (seg?.ms > 100) out.push(seg); return out;
}
const LOOK = () => { window.LT = []; window.EV = []; window.FR = []; { let t0 = performance.now(); const f = (t) => { if (t - t0 > 120) FR.push([Math.round(t0), Math.round(t - t0)]); t0 = t; requestAnimationFrame(f); }; requestAnimationFrame(f); } try { new PerformanceObserver((l) => { for (const e of l.getEntries()) LT.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (/^(pointerdown|pointerup|click)$/.test(e.name)) EV.push([e.name, Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch (e) { console.warn(e); } };
await p.goto(base + 'index.html'); await p.evaluate(() => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); });
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${LOOK})()` });
for (const kind of KIND.split(',')) {
  await p.evaluate(() => { for (const k of ['conquay.run', 'conquay.meta', 'conquay.coach']) localStorage.removeItem(k); });
  if (kind === 'nguội') await p.send('Network.clearBrowserCache').catch(() => {});
  if (!NOPROF) { await p.send('Profiler.enable'); await p.send('Profiler.setSamplingInterval', { interval: 1000 }); await p.send('Profiler.start'); }
  await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY);
  const marks = [], mark = async (n) => marks.push([n, await p.evaluate(() => Math.round(performance.now()))]); await mark('màn chờ');
  const whole = () => p.evaluate(async () => { const t = performance.now(); let first = 0; for (;;) { const l = [...document.querySelectorAll('#panel img,#band img,#bar img,#strip img')], n = document.querySelectorAll('#panel .tile,#panel .card').length; if (n && !first) first = performance.now() - t; if (n && l.length && l.every((i) => i.complete && i.naturalWidth) && !document.querySelector('.is-late')) return [Math.round(first), Math.round(performance.now() - t)]; if (performance.now() - t > 9000) return [Math.round(first), -1]; await new Promise((r) => setTimeout(r, 30)); } });
  await ms(READ); await p.click('[data-t="new"]'); await mark('chọn linh thú'); await ms(2500); await p.click('[data-start]'); await mark('quà'); const g = await whole(); await ms(300);
  const twice = async (q) => { for (let i = 0; i < 2; i++) { await p.click(q); await ms(450); } }; await twice('[data-gift="0"]'); await mark('ghé đâu'); const c = await whole(); await p.screenshot({ path: `${out}-stop.png` });
  await p.evaluate(() => { const r = CQ.run; r.s.phase.kind === 'choose' && (window.SHOP = r.s.phase.opts.findIndex((o, k) => r.dry((q) => q.choose(k)).s.phase.kind === 'shop')); }); const k = await p.evaluate(() => (window.SHOP >= 0 ? window.SHOP : 0)); await p.evaluate((n) => { const l = document.querySelectorAll('#panel .tile,#panel .card'); l[n]?.setAttribute('data-first', 1); }, k);
  await twice('[data-first]'); await mark('sạp đầu'); const w = await whole(); if (await p.evaluate(() => !!document.querySelector('[data-stock]'))) { await p.click('[data-stock="0"]'); await ms(900); await p.click('[data-stock="1"]'); await ms(900); } await ms(1200); await mark('trận đầu');
  const fight = await p.evaluate(async () => { const s = CQ.run.s; s.phase = { kind: 'fight', pvp: 1, foe: CQ.run.rollGhost() }; CQ.render(); await new Promise((r) => setTimeout(r, 1500)); const t = performance.now(), v = document.querySelector('.vs'); CQ.startFight(); await new Promise((r) => setTimeout(r, 60)); while (!v.hidden && performance.now() - t < 20000) await new Promise((r) => setTimeout(r, 20)); return [Math.round(performance.now() - t), JSON.stringify(CQ.fight.view?.loadInfo)]; }); await ms(1500);
  const pr = NOPROF ? null : busy((await p.send('Profiler.stop')).profile); const v = await p.evaluate(() => ({ LT, EV, FR, off: performance.timeOrigin, now: performance.now() })), end = v.now;
  console.log(`\n■ ${kind}: quà thẻ/hình ${g}, ghé đâu ${c}, sạp ${w}; chờ vào trận đầu ${fight[0]} ms ${fight[1]}`); marks.unshift(['mở trang', 0]);
  marks.forEach(([n, t], j) => { const z = marks[j + 1]?.[1] ?? end, l = v.LT.filter((x) => x[0] >= t && x[0] < z).sort((a, b) => b[1] - a[1]), e = v.EV.filter((x) => x[1] >= t - 700 && x[1] < z - 700).sort((a, b) => b[2] - a[2]); console.log(`  ${n.padEnd(14)} ${t}–${Math.round(z)}: ${l.length} việc >50, dài nhất ${l.slice(0, 6).map((x) => x[1] + '@' + x[0]).join(' ') || 0}; khung đứng ${v.FR.filter((x) => x[0] >= t && x[0] < z).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[1] + '@' + x[0]).join(' ') || 0}; chạm chờ lâu nhất ${e[0] ? e[0][2] + ' (' + e[0][0] + '@' + e[0][1] + ')' : '<16'}`); });
  const big = v.LT.reduce((a, x) => (x[1] > a[1] ? x : a), [0, 0]), T0 = pr?.length ? pr.reduce((a, x) => (x.ms > a.ms ? x : a)).at - big[0] : 0;
  if (pr) for (const x of pr.sort((a, b) => b.ms - a.ms).slice(0, 26)) console.log(`   ${Math.round(x.at - T0)} dài ${Math.round(x.ms)}: ` + [...x.f].filter(([q]) => !/^ /.test(q)).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([q, d]) => `${q.replace('three.module.min.js', '3')} ${Math.round(d)}`).join(' | '));
}
console.log('lỗi trang', err); await b.close(); s?.close(); process.exit(err ? 1 : 0);
