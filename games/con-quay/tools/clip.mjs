// node tools/clip.mjs <ra.mp4> [p|l] [cặp.json] [fps=60] : quay một trận thật của game thành clip, từng khung một, kèm đúng tiếng của game.
// Đồng hồ của trang bị thay bằng đồng hồ ảo: mỗi khung tiến đúng 1/fps giây rồi mới chụp, nên máy chậm vẫn ra clip mượt.
// Tiếng: AudioContext thật được thay bằng OfflineAudioContext chạy theo cùng đồng hồ, cuối trận kết xuất ra wav.
// cặp.json: { a, b, seed, arena } với a, b là spec như Match nhận. Bỏ trống thì lấy hai build đầu bảng Pro.
import { serve, launch } from './shoot.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';

const [, , out = 'clip.mp4', kind = 'p', pair, fpsS = '60'] = process.argv, fps = +fpsS, kill = setTimeout(() => { console.error('quá 40 phút'); process.exit(2); }, 2400000);
const VP = kind === 'l' ? { width: 960, height: 540 } : { width: 1280, height: 720 };
const { s, base } = await serve(), br = await launch(), c = await br.newContext({ viewport: VP, deviceScaleFactor: 2 });
await c.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#hub-feedback-capture{display:none!important}'; document.head.append(st); });
  localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member' })); localStorage.setItem('conquay.speed', 1); localStorage.setItem('conquay.quality', 'high');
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
await p.mouse.click(4, 4); await p.addStyleTag({ content: '.fight__ctl,button[aria-label*=hụp],.gg-shot{display:none!important}' });
const cfg = pair ? JSON.parse(fs.readFileSync(pair, 'utf8')) : null;
await p.evaluate(async (cfg) => {
  const { PRO } = await import('./js/data/pro.js'); const a = cfg?.a || { ...PRO[0].spec, name: 'A' }, b = cfg?.b || { ...PRO[1].spec, name: 'B' };
  const v = await CQ.getView(); await v.load({ specs: [a, b], arena: cfg?.arena || 'temple' }); await new Promise((r) => setTimeout(r, 1500));
  CQ.go('fight'); v.noAdapt = true; VT.start(); window.DONE = null; CQ.fight.run({ me: a, foe: b, seed: cfg?.seed || 7, arena: cfg?.arena || 'temple', watch: 1 }).then((r) => { window.DONE = r; });
}, cfg);
// hai lần nạp (đã có sẵn trong bộ nhớ) vẫn cần thời gian thật
for (let i = 0; i < 200 && !(await p.evaluate(() => !!CQ.fight.m)); i++) { await p.evaluate(() => VT.step(0)); await new Promise((r) => setTimeout(r, 50)); }
const wavOnly = out.endsWith('.wav'); if (wavOnly) await p.evaluate(() => { window.SFXLOG = []; }); // chỉ lấy tiếng: không chụp hình, xong trong vài chục giây
const tmp = out.replace(/\.(mp4|wav)$/, ''), ff = wavOnly ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', tmp + '-v.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
let n = 0, tail = 0; const t0 = Date.now(), t00 = await p.evaluate(() => (VT.t - VT.t0) / 1000);
while (n < fps * 80) {
  const done = await p.evaluate(async (ms) => { await VT.step(ms); return !!window.DONE; }, 1000 / fps);
  if (wavOnly) { n++; if (done && ++tail > fps * 3) break; continue; }
  const jpg = await p.screenshot({ type: 'jpeg', quality: 95 }); if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  n++; if (n % (fps * 2) === 0) console.log(`${(n / fps).toFixed(0)} giây clip, ${((Date.now() - t0) / n).toFixed(0)} ms một khung`); if (done && ++tail > fps * 0.6) break;
}
if (ff) { ff.stdin.end(); await new Promise((r) => ff.on('close', r)); }
const sec = n / fps, w = await p.evaluate((x) => VT.wav(x), t00 + sec), res = await p.evaluate(() => ({ how: DONE?.how, win: DONE?.win, time: DONE?.time, hits: DONE?.hits, chain: DONE?.chain }));
fs.writeFileSync(tmp + '.pcm', Buffer.from(w.b64, 'base64')); console.log('đỉnh âm', w.pk.toFixed(3), JSON.stringify(res), sec.toFixed(1), 'giây');
if (wavOnly) { fs.writeFileSync(tmp + '.json', JSON.stringify(await p.evaluate(() => SFXLOG))); await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', tmp + '.pcm', '-ss', t00.toFixed(3), out], { stdio: 'inherit' }).on('close', r)); console.log('xong', out); await c.close?.(); process.exit(0); }
await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp + '-v.mp4', '-ss', t00.toFixed(3), '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', tmp + '.pcm', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', path.resolve(out)], { stdio: 'inherit' }).on('close', r));
clearTimeout(kill); await br.close(); s.close(); console.log('xong', path.resolve(out)); process.exit(0);
