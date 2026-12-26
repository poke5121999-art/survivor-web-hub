// node bench.mjs <start|frames|offline|save|pad|screens> — run it through headless.sh. PLAYWRIGHT=<path to playwright-core>.
// Electron and plain Chrome run the same prepared files (desktop/app) with the same GPU flags.
import { spawn, execSync } from 'node:child_process'; import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(here, 'app');
const GPU = ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--ozone-platform=wayland', '--no-sandbox', '--remote-debugging-port=0'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cqk-ud-'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));

async function launch(kind, { query = '', extra = {}, ud = tmp(), wrap = [], ready = true, wait = 150000 } = {}) {
  const packed = process.env.CQ_BIN, electron = packed || require(path.join(here, 'node_modules/electron'));
  const [bin, args] = kind === 'electron' ? [electron, [...(packed ? [] : [here]), ...GPU]]
    : ['/usr/bin/google-chrome', [...GPU, `--user-data-dir=${ud}`, '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--kiosk', `http://127.0.0.1:${server.address().port}/index.html${query}`]];
  const cmd = [...wrap, bin, ...args], vars = Object.assign({}, process['env'], { CQ_USERDATA: ud, CQ_PAGE: 'index.html' + query, CQ_FULL: '1' }, extra), t0 = Date.now(), log = [];
  const p = spawn(cmd[0], cmd.slice(1), { detached: true, env: vars });
  const ws = await new Promise((ok, no) => { const t = setTimeout(() => { let st = ''; try { st = execSync(`ps -L -o pid,tid,stat,wchan:32,comm --ppid ${p.pid} -p ${p.pid}`).toString().split('\n').slice(0, 14).join('\n'); } catch { /* gone */ } try { process.kill(-p.pid, 'SIGKILL'); } catch { /* gone */ } no(new Error('no devtools\n' + log.join('') + st)); }, wait); const on = (d) => { log.push(String(d)); const m = String(d).match(/DevTools listening on (ws:\S+)/); if (m) { clearTimeout(t); ok(m[1]); } }; p.stdout.on('data', on); p.stderr.on('data', on); });
  const b = await chromium.connectOverCDP(ws); let page;
  for (let i = 0; i < 1200 && !page; i++) { page = b.contexts()[0].pages().find((x) => /index\.html/.test(x.url())); if (!page) await sleep(50); }
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  if (ready) await page.waitForFunction(() => window.READY && performance.getEntriesByType('navigation')[0].loadEventEnd > 0, null, { timeout: 200000 });
  const title = ready && await page.evaluate(() => performance.timeOrigin + performance.getEntriesByType('navigation')[0].loadEventEnd) - t0;
  const close = async () => { const gone = new Promise((ok) => p.once('exit', ok)); await b.newBrowserCDPSession().then((s) => s.send('Browser.close')).catch(() => {}); await Promise.race([gone, sleep(6000)]); try { process.kill(-p.pid, 'SIGKILL'); } catch { /* already gone */ } };
  return { p, b, page, log, errors, title, ud, close };
}

// Same fight as the GPU comparison of the web build: PRO[18] against PRO[7], seed 7, temple, locks that never break.
const heavy = async () => {
  const { PRO } = await import('./js/data/pro.js'), v = await CQ.getView(), gl = v.r.getContext(), X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), D = gl.getExtension('WEBGL_debug_renderer_info');
  v.noAdapt = true; CQ.go('fight'); CQ.fight.run({ me: { ...PRO[18].spec, lock: 20000, name: 'Bạn' }, foe: { ...PRO[7].spec, lock: 20000, name: 'Thanh Long' }, seed: 7, arena: 'temple', watch: 1 });
  while (!CQ.fight.m) await new Promise((r) => setTimeout(r, 30)); await new Promise((r) => setTimeout(r, 1500));
  const G = [], F = [], pend = [], R = v.post.render.bind(v.post); let on = true;
  v.post.render = (...a) => { if (!on || !X) return R(...a); const Q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, Q); R(...a); gl.endQuery(X.TIME_ELAPSED_EXT); pend.push(Q); };
  let last = 0; const tick = (t) => { if (last) F.push(t - last); last = t; while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) { const Q = pend.shift(); if (!gl.getParameter(X.GPU_DISJOINT_EXT)) G.push(gl.getQueryParameter(Q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(Q); } if (on) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); await new Promise((r) => setTimeout(r, 10000)); on = false;
  const s = (a, k) => +[...a].sort((x, y) => x - y)[Math.floor(a.length * k)]?.toFixed(2);
  return { frames: F.length, ms50: s(F, 0.5), ms99: s(F, 0.99), over25: F.filter((x) => x > 25).length, gpu50: s(G, 0.5), gpu90: s(G, 0.9), gpu99: s(G, 0.99), inner: innerWidth + 'x' + innerHeight, canvas: v.r.domElement.width + 'x' + v.r.domElement.height, card: D ? gl.getParameter(D.UNMASKED_RENDERER_WEBGL) : '?', ua: navigator.userAgent.match(/Chrome\/[\d.]+/)[0] };
};

const kill = setTimeout(() => { console.log('TIMEOUT'); process.exit(2); }, +(process.env.CQ_LIMIT || 280000));
const mode = process.argv[2];
if (mode === 'start') for (let i = 0; i < +(process.argv[3] || 6); i++) for (const k of ['electron', 'chrome']) {
  try { const a = await launch(k, { wait: 45000 }); console.log(k, 'title ms', Math.round(a.title)); await a.close(); } catch (e) { console.log(k, 'HANG', e.message.slice(0, 1800)); }
}
if (mode === 'frames') for (let i = 0; i < +(process.argv[3] || 3); i++) for (const k of i % 2 ? ['chrome', 'electron'] : ['electron', 'chrome']) { const a = await launch(k, { query: '?gpu=full' }); await sleep(1500); console.log(k, JSON.stringify(await a.page.evaluate(heavy)), a.errors.length ? 'ERRORS ' + a.errors : ''); await a.close(); }
if (mode === 'offline') { // CQ_PAGE_RAW + CQ_ROOT list what the unprepared web tree would ask for; CQ_NETLOG records every request of Chromium's network stack
  const raw = process.env.CQ_PAGE_RAW, wrap = [];
  if (process.env.CQ_NETLOG) GPU.push('--log-net-log=' + process.env.CQ_NETLOG);
  const a = await launch('electron', { wrap, ready: !raw, extra: raw ? { CQ_PAGE: raw } : {} });
  if (raw) await sleep(20000); else { await a.page.evaluate(heavy); await a.page.evaluate(() => { CQ.showTitle(); CQ.showCodex(); CQ.showBook(); CQ.settings(); }); await sleep(3000); }
  console.log('gate scripts:', await a.page.evaluate(() => [...document.scripts].filter((s) => /game-gate/.test(s.src)).length), '| resources not from cq:', JSON.stringify(await a.page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => !/^(cq|data|blob):/.test(n)))));
  console.log('page now:', a.page.url());
  await a.close(); console.log(a.log.join('').split('\n').filter((l) => /^(BLOCKED|MISSING|RENDERER)/.test(l)).join('\n') || 'no BLOCKED / MISSING lines', a.errors);
}
if (mode === 'save') {
  const ud = tmp(), peek = (a) => a.page.evaluate(() => ({ button: document.querySelector('#title [data-t=continue]')?.innerText.replace(/\n/g, ' ') || null, keys: Object.keys(localStorage).filter((k) => k.startsWith('conquay.')) }));
  let a = await launch('electron', { ud }); console.log('1 fresh', JSON.stringify(await peek(a)));
  await a.page.click('[data-t=new]'); await a.page.click('[data-start]'); await sleep(2500); await a.close();
  console.log('save.json', fs.existsSync(ud + '/save.json') ? fs.statSync(ud + '/save.json').size + ' bytes ' + Object.keys(JSON.parse(fs.readFileSync(ud + '/save.json'))) : 'absent');
  a = await launch('electron', { ud }); console.log('2 restart', JSON.stringify(await peek(a))); await a.close();
  fs.rmSync(ud + '/Local Storage', { recursive: true, force: true });
  a = await launch('electron', { ud }); console.log('3 only save.json left (new machine)', JSON.stringify(await peek(a))); await a.close();
}
if (mode === 'pad') {
  const a = await launch('electron'), read = () => a.page.evaluate(() => [...navigator.getGamepads()].filter(Boolean).map((g) => ({ id: g.id, mapping: g.mapping, buttons: g.buttons.length, axes: g.axes.map((x) => +x.toFixed(1)), down: g.buttons.map((x, i) => (x.pressed ? i : -1)).filter((i) => i >= 0) })));
  await a.page.bringToFront(); console.log('before', JSON.stringify(await read()));
  const pad = spawn('python3', ['-I', path.join(here, 'pad.py')]); pad.stderr.pipe(process.stderr); const seen = new Set();
  for (let i = 0; i < 40; i++) { await sleep(150); seen.add(JSON.stringify(await read())); }
  console.log([...seen].join('\n')); console.log('screen after pad presses:', await a.page.evaluate(() => document.querySelector('#app').dataset.screen)); pad.kill(); await a.close();
}
if (mode === 'screens') {
  const a = await launch('electron'), p = a.page;
  const audit = (name) => p.evaluate((name) => {
    const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 4 && r.height > 4 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && s.visibility !== 'hidden' && s.pointerEvents !== 'none' && !e.closest('[hidden]'); };
    const hit = [...document.querySelectorAll('button,a,input,select,.card,.tile,.bodychip,[data-t],[data-a],[data-m],[data-b],[data-cell],[data-info],[data-tip]')].filter(seen);
    const nofocus = hit.filter((e) => e.tabIndex < 0 && !e.closest('button')), tiny = [];
    const w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const e = n.parentElement; if (n.textContent.trim() && seen(e) && parseFloat(getComputedStyle(e).fontSize) < 13) tiny.push(+parseFloat(getComputedStyle(e).fontSize).toFixed(1)); }
    return `${name}: ${hit.length} targets, ${nofocus.length} not focusable [${[...new Set(nofocus.map((e) => e.className || e.tagName))].slice(0, 5).join(' | ')}], texts under 13px font: ${tiny.length}${tiny.length ? ' (smallest ' + Math.min(...tiny) + ')' : ''}`;
  }, name);
  const say = async (n) => { await sleep(1200); console.log(await audit(n)); await p.screenshot({ path: path.join(process.env.CQ_SHOTS || os.tmpdir(), n + '.png') }); };
  // Keyboard only: Tab to a control matching the selector, then Enter.
  const key = async (sel) => { for (let i = 0; i < 60; i++) { await p.keyboard.press('Tab'); if (await p.evaluate((s) => document.activeElement?.matches(s), sel)) { await p.keyboard.press('Enter'); await sleep(1500); return true; } } return false; };
  await say('title'); console.log('keyboard: new', await key('[data-t=new]')); await say('beasts'); console.log('keyboard: start', await key('[data-start]')); await say('run-first');
  console.log('keyboard: first choice', await key('#panel .tile, #panel .card, #panel button')); await say('after-choice');
  console.log('screen/phase now', JSON.stringify(await p.evaluate(() => CQ.run && [document.querySelector('#app').dataset.screen, CQ.run.s.phase.kind])));
  await p.evaluate(() => CQ.settings()); await say('settings'); await p.keyboard.press('Escape');
  await p.evaluate(() => CQ.showCodex()); await say('codex'); await p.evaluate(() => CQ.showBook()); await say('book');
  await p.evaluate(() => CQ.showTitle()); console.log('keyboard: pro', await key('[data-t=pro]')); await say('pro');
  await p.evaluate(heavy); await say('fight'); console.log(a.errors); await a.close();
}
if (mode === 'pc') { // the desktop-only settings: window / fullscreen, quit button, window size and settings kept
  const ud = tmp(), win = (a) => a.page.evaluate(() => ({ desk: !!window.desktop, inner: innerWidth + 'x' + innerHeight, pc: localStorage.getItem('conquay.pc') }));
  let a = await launch('electron', { ud, extra: { CQ_FULL: '' } }); await a.page.evaluate(() => localStorage.setItem('conquay.meta', JSON.stringify({ league: 5, runs: 5, coached: 1, hand: 3, seen: [] }))); await sleep(1600); await a.page.reload(); await a.page.waitForFunction(() => window.READY && window.CQPC, null, { timeout: 60000 }); await sleep(2500); console.log('windowed start', JSON.stringify(await win(a)));
  await a.page.click('[data-t=settings]'); await a.page.click('[data-pc=full][data-pv="1"]'); await sleep(2000); console.log('fullscreen chosen', JSON.stringify(await win(a)));
  await a.close();
  a = await launch('electron', { ud, extra: { CQ_FULL: '' } }); await sleep(3000); console.log('restart keeps it', JSON.stringify(await win(a)));
  await a.page.click('[data-t=settings]'); await a.page.click('[data-pc=full][data-pv="0"]'); await sleep(2000); console.log('windowed chosen', JSON.stringify(await win(a)));
  await a.page.click('#modal [data-m=close]'); const gone = new Promise((ok) => a.p.once('exit', (c) => ok('process exited ' + c)));
  await a.page.click('#title [data-pc=quit]').catch((e) => console.log('quit click', e.message.split('\n')[0]));
  console.log('quit button (title, no run):', await Promise.race([gone, sleep(8000).then(() => 'STILL RUNNING')]));
  console.log('window.json', fs.existsSync(ud + '/window.json') ? fs.readFileSync(ud + '/window.json', 'utf8') : 'absent', '| save.json has conquay.pc:', 'conquay.pc' in JSON.parse(fs.readFileSync(ud + '/save.json', 'utf8')));
  a = await launch('electron', { ud }); await sleep(2000); await a.page.click('[data-t=new]'); await a.page.click('[data-start]'); await sleep(2500);
  await a.page.click('.hud__menu'); await a.page.click('#modal [data-pc=quit]'); console.log('quit inside a run asks:', await a.page.evaluate(() => document.querySelector('#modal h2')?.textContent));
  await a.page.click('#modal [data-pc="quit!"]').catch(() => {}); console.log('then:', await Promise.race([new Promise((ok) => a.p.once('exit', () => ok('process exited'))), sleep(8000).then(() => 'STILL RUNNING')])); await a.close().catch(() => {});
  console.log(a.errors);
}
clearTimeout(kill); server.close(); process.exit(0);
