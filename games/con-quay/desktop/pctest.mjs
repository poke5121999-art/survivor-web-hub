// node pctest.mjs <walk-key|walk-pad|pause|shots> <out dir> — the PC screens of js/ui/pc.js in headless Chrome with the GPU.
// Every run starts from an empty browser profile: the player's own save is never opened.
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(here, 'app'), [, , PLAN = 'pause', OUT = 'pcout'] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's', ...a);
let bad = 0; const ok = (v, t) => { if (!v) bad++; log(v ? 'PASS' : 'FAIL', t); return v; };
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, +(process.env.CQ_LIMIT || 400000));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), errors = [];
const base = `http://127.0.0.1:${server.address().port}/`;
async function page(w = 1920, h = 1080, prefs) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => errors.push(e.stack?.slice(0, 500) || e.message));
  await p.goto(base + 'js/run/league.js'); await p.evaluate((x) => { localStorage.setItem('conquay.meta', JSON.stringify({ league: 5, runs: 5, coached: 1, hand: 3, seen: [] })); if (x) localStorage.setItem('conquay.pc', JSON.stringify(x)); }, prefs);
  await p.goto(base + 'index.html?gpu=full'); await p.waitForFunction(() => window.READY && window.CQPC && window.CQPAD && CQ.settings, null, { timeout: 90000 }); await sleep(1800); return p;
}
const st = (p) => p.evaluate(() => ({ page: CQPC.page, paused: CQPC.paused, open: !document.querySelector('#modal').hidden, screen: CQ.screen, pc: JSON.parse(localStorage.getItem('conquay.pc') || '{}'), snd: JSON.parse(localStorage.getItem('conquay.sound') || '{}'), q: CQ.opts.quality, motion: CQ.opts.reduce, font: parseFloat(getComputedStyle(document.documentElement).fontSize) }));
/** Start a fight straight from the title (set-up, not input). */
const fight = (p, o = {}) => p.evaluate(async ({ watch, seed }) => { const { PRO } = await import('./js/data/pro.js'); const v = await CQ.getView(); v.noAdapt = true; CQ.go('fight'); CQ.fight.speed = 2; window.RES = CQ.fight.run({ me: { ...PRO[18].spec, name: 'Bạn' }, foe: { ...PRO[7].spec, name: 'Thanh Long' }, seed, arena: 'temple', watch }); }, { watch: 1, seed: 7, ...o });
const running = (p) => p.waitForFunction(() => CQPC.fighting() && CQ.fight.m.n > 30, null, { timeout: 60000 });
const sim = (p) => p.evaluate(() => ({ n: CQ.fight.m.n, sn: +CQ.fight.view.sn?.toFixed(3), a: CQ.fight.m.t[0].lock, z: CQ.fight.m.t[1].lock }));
const outcome = (p) => p.evaluate(async () => { const r = await window.RES, m = CQ.fight.m; return { win: r.win, how: r.how, time: r.time, total: r.total, lock: m.t.map((t) => t.lock), steps: m.n }; });
const replay = (p) => p.evaluate(async () => { const { Match } = await import('./js/sim/match.js'); const m0 = CQ.fight.m, m = new Match({ ...m0.t[0].spec, tape: m0.tape }, m0.t[1].spec, m0.seed); while (!m.over) { m.step(); m.events.length = 0; } return { win: m.result.win, time: m.result.time, lock: m.t.map((t) => t.lock), steps: m.n, tape: m0.tape }; });

async function pause() {
  const p = await page(1280, 800);
  // A: watched fight, never paused
  await fight(p); await running(p); const A = await outcome(p); log('unpaused', JSON.stringify(A));
  // B: same seed, paused three times by Esc and once by losing focus
  await p.evaluate(() => CQ.fight.close()); await fight(p); await running(p);
  for (let i = 0; i < 4; i++) {
    await sleep(900); if (i === 3) await p.evaluate(() => dispatchEvent(new Event('blur'))); else await p.keyboard.press('Escape'); await sleep(200);
    const s = await st(p), x = await sim(p); await sleep(2500); const y = await sim(p);
    ok(s.paused && s.page === 'pause' && JSON.stringify(x) === JSON.stringify(y), `pause ${i + 1}${i === 3 ? ' (focus lost)' : ''}: simulation stands still for 2.5 s ${JSON.stringify(y)}`);
    if (i === 0) await p.screenshot({ path: `${OUT}/paused.jpg`, type: 'jpeg', quality: 85 });
    await p.keyboard.press('Escape'); await sleep(300); const after = await st(p); ok(!after.paused && !after.open, 'Esc resumes');
  }
  const B = await outcome(p); ok(JSON.stringify(A) === JSON.stringify(B), 'paused fight ends exactly like the unpaused one ' + JSON.stringify(B));
  // C: a played fight. THẢ! pressed while paused must not enter the fight; pressed after it is on the tape, and the tape replays to the same end.
  await p.evaluate(() => CQ.fight.close()); await fight(p, { watch: 0 }); await running(p);
  await p.waitForFunction(() => CQ.fight.live, null, { timeout: 60000, polling: 30 }); await p.keyboard.press('Escape'); await sleep(300);
  const tape0 = await p.evaluate(() => CQ.fight.m.tape.length), ring = await sim(p); await p.keyboard.press(' '); await sleep(1200); await p.keyboard.press(' '); await p.mouse.click(1200, 400); await sleep(300);
  ok((await p.evaluate(() => CQ.fight.m.tape.length)) === tape0 && (await p.evaluate(() => CQ.fight.live)) && (await st(p)).paused, 'Space and clicks while paused do nothing to the fight');
  ok((await sim(p)).sn === ring.sn, `the THẢ! ring stands where it was (step ${ring.sn})`);
  await p.keyboard.press('Escape'); await sleep(80); await p.keyboard.press(' '); await sleep(300);
  const C = await outcome(p), R = await replay(p); ok(R.tape.some((x) => x[1] === 'u'), 'THẢ! after resuming is on the tape ' + JSON.stringify(R.tape));
  ok(C.win === R.win && C.time === R.time && JSON.stringify(C.lock) === JSON.stringify(R.lock), `the played, paused fight equals an unpaused replay of its inputs: ${JSON.stringify(C)}`);
  await p.close();
}

async function walk(mode) {
  const srv = mode === 'pad' ? spawn('python3', ['-I', path.join(here, 'padsrv.py')], { stdio: ['pipe', 'inherit', 'inherit'] }) : null;
  const p = await page(1920, 1080);
  const KEY = { a: 'Enter', b: 'Escape', start: 'm', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
  const press = async (n) => { if (srv) { srv.stdin.write(`d ${n}\n`); await sleep(80); srv.stdin.write(`u ${n}\n`); } else await p.keyboard.press(KEY[n]); await sleep(130); };
  const go = async (sel) => {
    for (let t = 0; t < 4; t++) {
      if (!(await p.evaluate(() => CQPAD.on && CQPAD.key))) await press('right');
      const w = await p.evaluate((s) => CQPAD.list().find((x) => { const d = document.elementFromPoint(x.x, x.y); return d && d.closest(s); })?.key, sel);
      if (!w) { await sleep(300); continue; }
      const route = await p.evaluate((k) => CQPAD.route(k), w); if (!route) { await press(['down', 'up', 'left', 'right'][t]); continue; }
      for (const d of route) await press(d); if ((await p.evaluate(() => CQPAD.key)) === w) return true;
    }
    return ok(false, 'cannot reach ' + sel);
  };
  const hit = async (sel) => { if (await go(sel)) await press('a'); await sleep(250); };
  const orphans = []; const reach = async (n) => { if (await p.evaluate(() => CQPAD.on && CQPAD.key)) { const o = await p.evaluate(() => CQPAD.orphans()); if (o.length) orphans.push(n + ': ' + o.join(' ')); } };
  await press('right'); await press('start'); ok((await st(p)).page === 'settings', 'title: settings open'); await reach('video');
  await hit('[data-pc=quality][data-pv=low]'); ok((await st(p)).q === 'low', 'quality low'); await hit('[data-pc=quality][data-pv=high]'); ok((await st(p)).q === 'high', 'quality high');
  await hit('[data-pc=res][data-pv="75"]'); ok((await st(p)).pc.res === 75, '3D sharpness 75%');
  const f0 = (await st(p)).font; await hit('[data-pc=ui][data-pv="130"]'); ok((await st(p)).pc.ui === 130 && (await st(p)).font > f0 * 1.2, `UI size 130% (root font ${f0} -> ${(await st(p)).font})`); await hit('[data-pc=ui][data-pv="100"]');
  await hit('[data-pc=shake][data-pv="0"]'); await hit('[data-pc=flash][data-pv="50"]'); ok((await st(p)).pc.shake === 0 && (await st(p)).pc.flash === 50, 'shake off, flashes soft');
  await hit('[data-pc=motion][data-pv="1"]'); ok((await st(p)).motion === true && (await st(p)).page === 'settings', 'reduce motion on'); await hit('[data-pc=motion][data-pv="0"]');
  await hit('[data-pc=tab][data-pv=sound]'); await reach('sound');
  for (const k of ['master', 'music', 'sfx']) { if (await go(`[data-vol=${k}]`)) { await press('left'); await press('left'); await press('left'); } ok((await st(p)).snd.vol?.[k] === 0.7, `${k} volume 70%`); }
  await hit('[data-pc=tab][data-pv=keys]'); await reach('keys'); await press('b'); ok(!(await st(p)).open, 'B / Esc closes');
  // in a fight: pause, settings, back, resume
  await fight(p); await running(p); await press(srv ? 'start' : 'b'); ok((await st(p)).paused, 'fight: paused'); await reach('pause');
  await hit('[data-pc=settings]'); ok((await st(p)).page === 'settings' && (await st(p)).paused, 'pause -> settings, still paused');
  await hit('[data-pc=tab][data-pv=video]'); ok(await p.evaluate(() => !!document.querySelector('[data-pc=quality][disabled]')), 'quality is locked during a fight');
  await press('b'); ok((await st(p)).page === 'pause', 'B goes back to the pause menu'); await press('b'); ok(!(await st(p)).open && !(await st(p)).paused, 'B resumes');
  await press(srv ? 'start' : 'b'); await hit('[data-pc=home]'); await p.waitForFunction(() => window.READY && window.CQ?.screen === 'title', null, { timeout: 60000 }); ok(true, 'pause -> back to the title');
  await p.reload(); await p.waitForFunction(() => window.READY && window.CQPC, null, { timeout: 60000 }); await sleep(800);
  const s = await st(p); ok(s.pc.res === 75 && s.pc.shake === 0 && s.snd.vol.music === 0.7 && s.q === 'high', 'settings survive a restart');
  ok(!orphans.length, 'unreachable targets: ' + (orphans.join(' | ') || 'none')); srv?.stdin.end(); await p.close();
}

async function shots() {
  for (const [w, h] of [[1920, 1080], [2560, 1440], [3840, 2160]]) {
    const p = await page(w, h), shot = (n) => p.screenshot({ path: `${OUT}/${w}-${n}.jpg`, type: 'jpeg', quality: 80 });
    log(w, 'root font', (await st(p)).font);
    await shot('title'); await p.evaluate(() => CQPC.open()); await sleep(500); await shot('video');
    for (const t of ['sound', 'keys']) { await p.click(`[data-pc=tab][data-pv=${t}]`); await sleep(400); await shot(t); }
    ok(await p.evaluate(() => { const r = document.querySelector('.pc').getBoundingClientRect(), box = document.querySelector('.pc'); return r.top >= 0 && r.bottom <= innerHeight && box.scrollHeight <= box.clientHeight + 2; }), `${w}: settings (keys tab) fit without scrolling`);
    await p.click('[data-pc=tab][data-pv=video]'); ok(await p.evaluate(() => { const box = document.querySelector('.pc'); return box.scrollHeight <= box.clientHeight + 2; }), `${w}: picture tab fits without scrolling`);
    await p.evaluate(() => CQPC.close()); await fight(p); await running(p); await sleep(1500); await shot('fight'); await p.keyboard.press('Escape'); await sleep(600); await shot('paused'); await p.close();
  }
  for (const ui of [80, 115, 130]) {
    const p = await page(1920, 1080, { ui }); await p.screenshot({ path: `${OUT}/ui${ui}-title.jpg`, type: 'jpeg', quality: 80 }); await p.evaluate(() => CQPC.open()); await sleep(500); await p.screenshot({ path: `${OUT}/ui${ui}-settings.jpg`, type: 'jpeg', quality: 80 });
    await p.evaluate(() => CQPC.close()); await p.click('[data-t=new]'); await sleep(600); await p.screenshot({ path: `${OUT}/ui${ui}-beasts.jpg`, type: 'jpeg', quality: 80 }); await p.click('[data-start]'); await sleep(2500); await p.screenshot({ path: `${OUT}/ui${ui}-run.jpg`, type: 'jpeg', quality: 80 }); await p.close();
  }
}

// Cost of pc.js in the heavy fight: the same page with and without its script tag, interleaved, frame intervals over 8 s.
// CQ_AB=lang compares Vietnamese against English instead (js/lang.js swaps text as the page changes).
async function perf() {
  const ab = process.env.CQ_AB === 'lang';
  const without = fs.readFileSync(path.join(APP, 'index.html'), 'utf8').split('\n').filter((l) => !l.includes('js/ui/pc.js')).join('\n');
  for (let i = 0; i < 3; i++) for (const on of [false, true]) {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); if (!on && !ab) await p.route('**/index.html*', (r) => r.fulfill({ contentType: 'text/html', body: without }));
    await p.goto(base + 'index.html?gpu=full' + (ab ? (on ? '&lang=en' : '&lang=vi') : '')); await p.waitForFunction(() => window.READY, null, { timeout: 90000 }); await sleep(2000); await fight(p); await sleep(6000);
    const x = await p.evaluate(() => new Promise((done) => { const F = []; let last = 0; const t0 = performance.now(), f = (t) => { if (last) F.push(t - last); last = t; if (performance.now() - t0 < 8000) requestAnimationFrame(f); else { F.sort((a, b) => a - b); done({ n: F.length, p50: +F[F.length >> 1].toFixed(2), p99: +F[Math.floor(F.length * 0.99)].toFixed(2), over25: F.filter((v) => v > 25).length, pc: !!window.CQPC, lang: window.CQLANG?.lang }); } }; requestAnimationFrame(f); }));
    log('frames', JSON.stringify(x)); await p.close();
  }
}
try { await ({ perf, pause, shots, 'walk-key': () => walk('key'), 'walk-pad': () => walk('pad') })[PLAN](); } catch (e) { ok(false, 'script error ' + e.stack.slice(0, 700)); }
ok(!errors.length, 'page errors: ' + (errors.slice(0, 3).join(' | ') || 'none'));
log(PLAN, bad ? bad + ' FAIL' : 'all pass'); await b.close(); server.close(); process.exit(bad ? 1 : 0);
