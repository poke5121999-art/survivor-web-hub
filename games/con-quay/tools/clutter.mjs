// node tools/clutter.mjs <p|l> <cặp.json> [thư mục ảnh] : đo trận đấu rối tới đâu, trên khung màn điện thoại.
// Cứ 0,1 giây vẽ hai lần cùng một khung, có và không có hiệu ứng, rồi trừ nhau. In: phần màn bị hiệu ứng phủ, phần con quay bị che,
// phần màn cháy trắng, cỡ con quay trên màn, số chữ đang hiện, phần màn HUD chiếm. Khung va đập và chiêu cuối tính riêng.
import { serve, launch } from './shoot.mjs';
import fs from 'node:fs';
const [, , kind = 'l', pair, dir] = process.argv, kill = setTimeout(() => { console.error('quá 8 phút'); process.exit(2); }, 480000);
const VP = kind === 'l' ? { width: 919, height: 423 } : { width: 1280, height: 720 };
const { s, base } = await serve(), br = await launch(), c = await br.newContext({ viewport: VP, deviceScaleFactor: 2, hasTouch: true });
await c.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#hub-feedback-capture{display:none!important}'; document.head.append(st); });
  localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); localStorage.setItem('conquay.speed', 1); localStorage.setItem('conquay.quality', 'mid');
  const R = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), st: setTimeout.bind(window), ct: clearTimeout.bind(window) }, VT = (window.VT = { on: false, t: 0, q: [], tm: [], id: 1e6 });
  performance.now = () => (VT.on ? VT.t : R.now());
  window.requestAnimationFrame = (f) => { if (VT.on) { VT.q.push(f); return ++VT.id; } return R.raf((t) => (VT.on ? VT.q.push(f) : f(t))); };
  window.setTimeout = (f, ms = 0, ...a) => { if (!VT.on) return R.st(f, ms, ...a); const id = ++VT.id; VT.tm.push({ id, at: VT.t + ms, f: () => f(...a) }); return id; };
  window.clearTimeout = (id) => { VT.tm = VT.tm.filter((x) => x.id !== id); R.ct(id); };
  VT.start = () => { VT.t = R.now(); VT.t0 = VT.t; VT.on = true; VT.seen = new WeakMap(); };
  VT.step = async (ms) => {
    VT.t += ms; for (;;) { const due = VT.tm.filter((x) => x.at <= VT.t).sort((a, b) => a.at - b.at)[0]; if (!due) break; VT.tm.splice(VT.tm.indexOf(due), 1); due.f(); await null; await null; }
    const q = VT.q; VT.q = []; for (const f of q) f(VT.t);
    for (const a of document.getAnimations()) { if (!VT.seen.has(a)) { VT.seen.set(a, VT.t); a.pause(); } const e = a.effect.getComputedTiming().endTime, t = VT.t - VT.seen.get(a); if (t >= e) { try { a.finish(); } catch { a.currentTime = t; } } else a.currentTime = t; }
    await null;
  };
  const SEC = 90, SR = 48000; let off;
  window.AudioContext = function () { off = new OfflineAudioContext(2, SEC * SR, SR); VT.a0 = null; return new Proxy(off, { get(o, k) { if (k === 'currentTime') return VT.on ? Math.max(0, (VT.t - VT.t0) / 1000) : 0; if (k === 'state') return 'running'; if (k === 'resume' || k === 'suspend') return async () => {}; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } }); };
  VT.wav = async (sec) => { const b = await off.startRendering(), n = Math.min(b.length, Math.floor(sec * SR)), L = b.getChannelData(0), Q = b.getChannelData(1), o = new Int16Array(n * 2); let pk = 0; for (let i = 0; i < n; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, Q[i])) * 32767; pk = Math.max(pk, Math.abs(L[i])); } const u = new Uint8Array(o.buffer); let r = ''; for (let i = 0; i < u.length; i += 32768) r += String.fromCharCode(...u.subarray(i, i + 32768)); return { b64: btoa(r), pk }; };
});
const p = await c.newPage(); p.on('pageerror', (e) => console.log('LỖI', e.message)); await p.goto(base + 'index.html'); await p.waitForFunction(() => window.READY, null, { timeout: 90000 });
await p.mouse.click(4, 4); const cfg = JSON.parse(fs.readFileSync(pair, 'utf8'));
await p.evaluate(async (cfg) => {
  const v = await CQ.getView(); await v.load({ specs: [cfg.a, cfg.b], arena: cfg.arena || 'temple' }); await new Promise((r) => setTimeout(r, 1200));
  CQ.go('fight'); v.noAdapt = true; VT.start(); window.DONE = null; CQ.fight.run({ me: cfg.a, foe: cfg.b, seed: cfg.seed || 7, arena: cfg.arena || 'temple', watch: 1 }).then((r) => { window.DONE = r; });
  const W = Math.round(innerWidth / 3), H = Math.round(innerHeight / 3), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  const V = v.scene.position.constructor, A = new V(), B = new V(), R = new V();
  window.PROBE = () => {
    if (v.phase !== 'fight' || v.post.imp.t > 0) return { skip: v.post.imp.t > 0 ? 1 : 2 };
    const shot = (on) => { v.fx.root.visible = on; v.post.render(v.scene, v.cam3, 0, v._silf); g.drawImage(v.canvas, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; }, soft = v.post.soft, off = shot(false); v.post.soft = soft; const on = shot(true);
    const tops = v.S.map((s) => { A.copy(s.pos).project(v.cam3); R.setFromMatrixColumn(v.cam3.matrixWorld, 0); B.copy(s.pos).addScaledVector(R, 0.98 * (s.sc || 1)).project(v.cam3); const x = (A.x + 1) / 2 * W, y = (1 - A.y) / 2 * H, r = Math.abs(B.x - A.x) / 2 * W; return { x, y, r, n: 0, c: 0 }; });
    let cov = 0, hot = 0; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const d = Math.max(Math.abs(on[i] - off[i]), Math.abs(on[i + 1] - off[i + 1]), Math.abs(on[i + 2] - off[i + 2])) / 255; if (d > 0.14) cov++; if (Math.min(on[i], on[i + 1], on[i + 2]) > 225) hot++;
      for (const t of tops) if (Math.hypot(x - t.x, (y - t.y) * 1.25) < t.r) { t.n++; if (d > 0.22) t.c++; } }
    const vis = (e) => { const o = +getComputedStyle(e).opacity; return o > 0.15 && e.textContent.trim(); }, box = (q) => [...document.querySelectorAll(q)].filter(vis);
    const words = [...box('.fx-num>div.on'), ...box('.cue>div'), ...box('.chain.on'), ...box('.arcs>b')], dots = [...document.querySelectorAll('.arcs>i')].filter((e) => +getComputedStyle(e).opacity > 0.15).length;
    let hud = 0; for (const e of document.querySelectorAll('.fh')) { const r = e.getBoundingClientRect(); hud += r.width * r.height; }
    return { ult: document.querySelector('#fight').classList.contains('is-ult') ? 1 : 0, cov: cov / (W * H), hot: hot / (W * H), top: Math.max(...tops.map((t) => (t.n ? t.c / t.n : 0))), px: Math.min(...tops.map((t) => t.r * 6)), words: words.length, dots, nums: box('.fx-num>div.on').length, hud: hud / (innerWidth * innerHeight), out: tops.some((t) => t.x < 0 || t.y < 0 || t.x > W || t.y > H) ? 1 : 0 };
  };
}, cfg);
for (let i = 0; i < 200 && !(await p.evaluate(() => !!CQ.fight.m)); i++) { await p.evaluate(() => VT.step(0)); await new Promise((r) => setTimeout(r, 50)); }
const rows = []; let n = 0; if (dir) fs.mkdirSync(dir, { recursive: true });
for (let t = 0; t < 700; t++) {
  const r = await p.evaluate(async () => { for (let i = 0; i < 6; i++) await VT.step(1000 / 60); return { r: PROBE(), done: !!window.DONE, ph: CQ.fight.view.phase }; });
  if (r.done) break; if (!r.r.skip) rows.push(r.r); else if (r.r.skip === 1) n++;
  if (dir && (r.ph === 'fight') && t % 8 === 0) await p.screenshot({ path: `${dir}/${String(t).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 88 });
}
const q = (l, k, f) => { const a = l.map((x) => x[k]).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * f))] : 0; }, pc = (x) => (x * 100).toFixed(0) + '%';
for (const [nm, l] of [['thường', rows.filter((x) => !x.ult)], ['chiêu cuối', rows.filter((x) => x.ult)]]) console.log(`${nm} (${l.length} khung): phủ màn giữa ${pc(q(l, 'cov', 0.5))} p90 ${pc(q(l, 'cov', 0.9))} | con quay bị che giữa ${pc(q(l, 'top', 0.5))} p90 ${pc(q(l, 'top', 0.9))} | cháy trắng p90 ${pc(q(l, 'hot', 0.9))} | chữ giữa ${q(l, 'words', 0.5)} p90 ${q(l, 'words', 0.9)} | đốm bay p90 ${q(l, 'dots', 0.9)} | con quay nhỏ nhất ${q(l, 'px', 0.5).toFixed(0)} px | HUD ${pc(q(l, 'hud', 0.5))} | ra khỏi khung ${pc(l.filter((x) => x.out).length / Math.max(1, l.length))}`);
const shown = rows.filter((x) => x.nums).length; console.log('khung va đập', n, '| khung có số', shown); if (!shown) { console.error('HỎNG: cả trận không hiện số sát thương nào'); process.exitCode = 1; } clearTimeout(kill); await br.close(); s.close(); process.exit();
