// node tools/soak.mjs [số trận=8] [auto|low|mid|high] : đấu liên tiếp nhiều cặp Pro khác nhau trong game thật, in nhịp khung và bộ nhớ sau từng trận (tìm rò rỉ, khựng).
//   Khung nào dài quá 40 ms trong trận thì in riêng: lúc nào, sự kiện sim nào, tốn vào đâu.
//   CQ_BUILD=<thư mục gốc bản khác>  đo bản khác (có games/con-quay bên trong)   CQ_URL=<địa chỉ>  đo trang đã đăng   CQ_CPU=4  làm chậm CPU 4 lần
//   CQ_PROBE=0  tắt đầu dò (chỉ đo nhịp khung)   CQ_TRACE=1  thêm dấu vết Chrome: GC và việc của tiến trình GPU   CQ_LONG=40  ngưỡng in   CQ_FROM=4  bắt đầu từ trận thứ 5
import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { serve, launch } from './shoot.mjs';
const E = process.env, N = +process.argv[2] || 8, q = process.argv[3] || 'mid', CPU = +E.CQ_CPU || 1, PROBE = E.CQ_PROBE !== '0', LONG = +E.CQ_LONG || 40;
const K = setTimeout(() => { console.log('quá giờ'); process.exit(2); }, 60000 + N * 45000 * Math.max(1, CPU / 2));
const own = E.CQ_BUILD ? (await import(pathToFileURL(path.join(E.CQ_BUILD, 'games/con-quay/tools/shoot.mjs')).href)).serve : serve;
const { s, base } = E.CQ_URL ? { base: E.CQ_URL } : await own(), b = await launch(), c = await b.newContext({ viewport: { width: 919, height: 423 }, deviceScaleFactor: 2, hasTouch: true });
await c.addInitScript((q) => { localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); localStorage.setItem('conquay.quality', q); }, q);
if (PROBE) await c.addInitScript(() => {
  // Đầu dò: cộng dồn mili giây từng loại việc trong khung hiện tại. Mục "gl." là phần chờ trong lệnh WebGL, nằm lồng trong mục vẽ.
  const cur = {}, P = window.PROBE = { cur, ev: [], take() { const o = { ...cur }; for (const k in cur) delete cur[k]; const ev = P.ev; P.ev = []; return { o, ev }; } };
  P.wrap = (o, k, name, note) => { const f = o[k]; if (typeof f !== 'function') return; o[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t; cur[name] = (cur[name] || 0) + d; cur['#' + name] = (cur['#' + name] || 0) + 1; note?.(a, d); } }; };
  const G = WebGL2RenderingContext.prototype;
  for (const k of ['linkProgram', 'compileShader', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformLocation', 'getActiveUniform', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'generateMipmap', 'bufferData', 'bufferSubData', 'readPixels', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'renderbufferStorageMultisample', 'blitFramebuffer', 'checkFramebufferStatus', 'getError']) P.wrap(G, k, 'gl.' + k);
  const D = AudioContext.prototype.decodeAudioData; let dec = 0; BaseAudioContext.prototype.decodeAudioData = function (...a) { dec++; const p = D.apply(this, a); P.dec = () => dec; p.finally(() => { dec--; cur['#giải mã tiếng'] = (cur['#giải mã tiếng'] || 0) + 1; }); return p; };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) (window.LOAF ||= []).push(e); }).observe({ type: 'long-animation-frame', buffered: true }); } catch { /* Chrome cũ */ }
});
const p = await c.newPage(); let err = 0;
p.on('crash', () => { console.log('TRANG CHẾT (Target crashed)'); process.exit(3); });
p.on('pageerror', (e) => { err++; console.log('LỖI', e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { err++; console.log('CON', m.text().slice(0, 160)); } });
const cdp = await c.newCDPSession(p); if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY); await p.waitForTimeout(+E.CQ_SETTLE || (process.platform === 'linux' ? 8000 : 2500 * Math.max(1, CPU / 2))); // máy linux bận: việc nền sau READY còn chạy chừng 8 giây
if (PROBE) await p.evaluate(async () => {
  // Ghi những kiểu phần tử HUD hiện lần đầu (lớp CSS mới, hoặc transform rời khỏi 0): Chrome dịch chương trình vẽ CSS đúng lúc này.
  const seen = new Set(), dom = PROBE.dom = []; new MutationObserver((l) => { for (const m of l) for (const el of m.type === 'childList' ? m.addedNodes : [m.target]) { if (!el.className?.replace) continue; const z = /scale[XY]\((0|1e-|0\.00\d*)\)/.test(el.style.transform) ? '=0' : '', k = (el.parentNode?.className?.split?.(' ')[0] || '') + '>' + el.tagName[0] + '.' + el.className.replace(/ /g, '.').replace(/\b(t|n|r|i)\d\b\.?|el-[a-z]+\.?/g, '') + z; if (!seen.has(k)) { seen.add(k); dom.push([performance.now(), k]); } } }).observe(document.querySelector('#fight'), { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  const v = await CQ.getView(), F = CQ.fight, W = PROBE.wrap; W(v, 'load', 'nạp'); W(v, '_run', 'sim'); W(v, '_event', 'sự kiện'); W(v, '_pose', 'tư thế'); W(v, '_ambient', 'hào quang'); W(v.post, 'render', 'vẽ'); W(F, 'sync', 'HUD'); W(F, 'on', 'HUD sự kiện'); W(v, 'resize', 'đổi cỡ');
  const ev = v._event; v._event = function (e) { PROBE.ev.push(e.k + (e.k === 'fx' ? ':' + e.name : '')); return ev.call(this, e); };
  const st = v.start; v.start = function (...a) { W(v.fx, 'update', 'hạt'); W(v.beast, 'update', 'linh thú'); W(v.beast, 'on', 'linh thú sự kiện'); window.T0 = performance.now(); return st.apply(this, a); };
});
const trace = []; if (E.CQ_TRACE) { cdp.on('Tracing.dataCollected', (d) => trace.push(...d.value)); await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'v8.gc', 'disabled-by-default-v8.gc', 'gpu', 'blink.user_timing', 'toplevel', 'viz', 'gpu.angle', 'disabled-by-default-gpu.angle', 'disabled-by-default-gpu.service', 'cc', 'media'] } }); }
let worst = 0, over = 0, tot = 0;
for (let i = +E.CQ_FROM || 0; i < N; i++) {
  const r = await p.evaluate(async ({ i, LONG }) => {
    const { PRO } = await import('./js/data/pro.js'), S = (k) => ({ ...structuredClone(PRO[k % PRO.length].spec), name: 'p' + k, stance: ['thang', 'nghieng', 'bo'][k % 3] }), v = await CQ.getView(), F = [], bad = [], P = window.PROBE; let on = 1, l = performance.now(), start = 0, load = 0, inf = v.r.info, pr0 = new Set(), tx0 = 0, ge0 = 0, hp0 = 0;
    // Mỗi nhịp rAF: khoảng cách tới nhịp trước là khung VỪA QUA; số đếm lấy lúc này cũng là của khung đó.
    const f = (t) => {
      const dt = t - l; l = t; const ph = v.phase, prs = inf.programs || [], tx = inf.memory.textures, ge = inf.memory.geometries, hp = performance.memory.usedJSHeapSize / 1e6, g = P?.take();
      if (!start && ph !== 'idle') { start = t; performance.mark('fight' + i); }
      else if (start) { F.push(dt); if (dt > LONG) { const nw = prs.filter((x) => !pr0.has(x)); performance.mark('long' + bad.length); bad.push({ at: (t - start - dt) / 1000, dt, ph, t, nw: nw.map((x) => x.name + '#' + x.id), tx: tx - tx0, ge: ge - ge0, hp: hp - hp0, dec: P?.dec?.() || 0, dom: (P?.dom || []).filter((d) => d[0] > t - dt - 45 && d[0] <= t - dt + 14).map((d) => d[1]), ...(g || { o: {}, ev: [] }) }); } }
      pr0 = new Set(prs); tx0 = tx; ge0 = ge; hp0 = hp; if (on) requestAnimationFrame(f);
    };
    CQ.go('fight'); const t0 = performance.now(), st = v.start; v.start = function (...a) { load = performance.now() - t0; v.start = st; return st.apply(this, a); };
    const pr = CQ.fight.run({ me: S(i * 3), foe: S(i * 3 + 7), seed: i + 1, arena: ['temple', 'market', 'toyshop'][i % 3], watch: 1 }); requestAnimationFrame(f); const r = await pr; on = 0; const m = v.r.info, W = F.slice().sort((a, b) => a - b);
    const L = window.LOAF || []; for (const x of bad) { const e = L.filter((e) => e.startTime < x.t && e.startTime + e.duration > x.t - x.dt - 5).sort((a, b) => b.duration - a.duration)[0]; if (e) x.loaf = `khung dài ${e.duration.toFixed(0)} chặn ${e.blockingDuration.toFixed(0)}: ` + e.scripts.map((s) => `${s.invoker} ${s.duration.toFixed(0)}`).join(', '); delete x.t; }
    CQ.fight.close(); await new Promise((k) => setTimeout(k, 300));
    return { r: { how: r.how, time: r.time, ults: r.ults }, load, info: v.loadInfo, p50: W[W.length >> 1], p99: W[W.length * 0.99 | 0], max: W.at(-1), over: W.filter((x) => x > 50).length, n: W.length, bad, geo: m.memory.geometries, tex: m.memory.textures, prog: m.programs.length, heap: performance.memory.usedJSHeapSize / 1e6 };
  }, { i, LONG });
  worst = Math.max(worst, r.max); over += r.over; tot += r.n; await cdp.send('HeapProfiler.collectGarbage').catch(() => {}); const live = (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6;
  console.log(i + 1, `${r.r.how} ${r.r.time.toFixed(1)}s chiêu cuối ${r.r.ults} | khung p50 ${r.p50.toFixed(1)} p99 ${r.p99.toFixed(1)} max ${r.max.toFixed(0)} >50ms: ${r.over}/${r.n} | nạp ${r.load.toFixed(0)}ms ${JSON.stringify(r.info)} | geo ${r.geo} tex ${r.tex} prog ${r.prog} heap ${r.heap.toFixed(0)}MB sống ${live.toFixed(0)}MB`);
  for (const x of r.bad) { const o = Object.entries(x.o).filter(([k, v]) => k[0] !== '#' && v > 1.5).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k} ${v.toFixed(0)}(${x.o['#' + k]})`).join(' '); console.log(`   ${x.dt.toFixed(0)}ms tại ${x.at.toFixed(2)}s [${x.ph}] | ${o || '-'} | shader mới ${x.nw.length}${x.nw.length ? ' ' + x.nw.slice(0, 8).join(',') : ''} tex +${x.tx} geo +${x.ge} heap ${x.hp.toFixed(1)}MB tiếng đang giải ${x.dec} | sự kiện ${x.ev.slice(0, 14).join(' ') || '-'} | HUD hiện lần đầu: ${x.dom.slice(0, 16).join(' ') || '-'} | ${x.loaf || ''}`); }
}
if (E.CQ_TRACE) {
  await new Promise((ok) => { cdp.on('Tracing.tracingComplete', ok); cdp.send('Tracing.end'); });
  const nm = {}; for (const e of trace) if (e.ph === 'M' && e.name === 'thread_name') nm[e.pid + ':' + e.tid] = e.args.name; let fight = '';
  const X = trace.filter((e) => e.ph === 'X' && e.dur > 8000 && !/RunTask|TaskQueue|ThreadPool|SimpleWatcher|MessagePump|Receive mojo/.test(e.name)).sort((a, b) => a.ts - b.ts), M = trace.filter((e) => /^(fight|long)\d+$/.test(e.name)).sort((a, b) => a.ts - b.ts);
  for (const m of M) { if (m.name.startsWith('fight')) { fight = m; continue; } console.log(`dấu vết ${fight.name} ${((m.ts - fight.ts) / 1e6).toFixed(2)}s:`, X.filter((e) => e.ts < m.ts && e.ts + e.dur > m.ts - 450000).map((e) => `${nm[e.pid + ':' + e.tid]}/${e.name}${e.args?.data?.type || ''} ${(e.dur / 1000).toFixed(0)}ms@${((e.ts - m.ts) / 1000).toFixed(0)}`).slice(-14).join(' ; ')); }
}
console.log(`TỔNG max ${worst.toFixed(0)} >50ms ${over}/${tot} lỗi ${err}`); clearTimeout(K); await b.close(); s?.close();
