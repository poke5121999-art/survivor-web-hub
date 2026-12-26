// node enshots.mjs <out dir> [WxH] [lang] — pictures of leagues 1 and 2, settings and pause in another language, plus
// two checks on every picture: Vietnamese left on screen, and text that is clipped, off screen or wider than its button.
// Empty browser profile; the game is moved along through CQ (set-up, not a play test).
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(here, 'app'), [, , OUT = 'enshots', VIEW = '1920x1080', LANG = 'en'] = process.argv, [W, H] = VIEW.split('x').map(Number);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); fs.mkdirSync(OUT, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, +(process.env.CQ_LIMIT || 400000));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: W, height: H } }), errors = [];
p.on('pageerror', (e) => errors.push(e.stack?.slice(0, 400) || e.message));
const base = `http://127.0.0.1:${server.address().port}/`; await p.goto(`${base}index.html?gpu=full&lang=${LANG}`); await p.waitForFunction(() => window.READY && window.CQPC, null, { timeout: 90000 });
let n = 0; const got = new Set(), left = new Set(), tight = new Set();
const check = async (name) => {
  const r = await p.evaluate(() => {
    const VN = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/, vi = [], bad = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) {
      const e = t.parentElement, s = t.data.trim(); if (!s || e.closest('script,style,[hidden]')) continue; let o = 1, vis = true; for (let q = e; q; q = q.parentElement) { const c = getComputedStyle(q); o *= +c.opacity; if (c.visibility === 'hidden' || c.display === 'none') vis = false; } if (!vis || o < 0.2) continue;
      const g = document.createRange(); g.selectNodeContents(t); const k = g.getBoundingClientRect(); if (k.width < 2 || k.bottom < 0 || k.top > innerHeight) continue;
      if (VN.test(s) && !/Tiếng Việt/.test(s)) vi.push(s.slice(0, 60));
      const c = getComputedStyle(e), btn = e.closest('button'), br = btn?.getBoundingClientRect();
      if (k.right > innerWidth + 2 || k.left < -2) bad.push('off screen: ' + s.slice(0, 40));
      else if (c.overflow !== 'visible' && e.scrollWidth > e.clientWidth + 2) bad.push('clipped: ' + s.slice(0, 40));
      else if (br && br.width > 8 && !btn.matches('.ft__it') && (k.left < br.left - 3 || k.right > br.right + 3)) bad.push('wider than its button: ' + s.slice(0, 40));
    }
    for (const m of document.querySelectorAll('#modal:not([hidden]) .modal__box')) if (m.scrollHeight > m.clientHeight + 2) bad.push('panel taller than the screen by ' + (m.scrollHeight - m.clientHeight) + 'px');
    return { vi, bad };
  });
  for (const x of r.vi) left.add(`${name}: ${x}`); for (const x of r.bad) tight.add(`${name}: ${x}`);
};
const shot = async (name) => { if (got.has(name)) return; got.add(name); await check(name); await p.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 85 }); };
const st = () => p.evaluate(() => { const f = CQ.first, s = CQ.run?.s; return { on: f.on, vis: f.vis || [], stand: !!f.stand, sorting: !!f.sorting, shop: !!f.shopOn, wait: !!f.answer, busy: !!f.bolt.busy, live: !!CQ.fight.live, lg: s?.lg, n: s?.n, phase: s?.phase.kind, league: CQ.meta.league, screen: CQ.screen }; });
const say = (v) => p.evaluate((v) => CQ.first.answer?.(v), v);
let moved = false, t0 = Date.now(), fights = 0, lg2 = false, paused = false;
while (Date.now() - t0 < 260000) {
  if (!lg2 && (got.has('l1-choose-hole-pick') || Date.now() - t0 > 110000)) { // jump to league 2: its title, settings, then a run
    lg2 = true; await p.evaluate(() => { CQ.first.quit(); localStorage.removeItem('conquay.run'); CQ.run = null; CQ.meta.league = 2; CQ.showTitle(); }); await sleep(1500); await shot('title');
    await p.evaluate(() => CQPC.open()); await sleep(700); await shot('settings'); await p.click('[data-pc=tab][data-pv=keys]'); await sleep(500); await shot('controls'); await p.evaluate(() => { CQPC.close(); CQ.begin(); }); await sleep(1500); moved = true; continue; }
  const s = await st(), v = (k) => s.vis.includes(k), L = `l${s.lg}`;
  if (s.live && s.lg > 1 && !paused && got.has('l2-shop')) { paused = true; await sleep(600); await p.evaluate(() => CQPC.open()); await sleep(700); await shot('paused'); await p.evaluate(() => CQPC.close()); continue; }
  if (s.live) { await sleep(120); await shot(`${L}-fight-now`); await p.evaluate(() => CQ.fight.unleash()); await sleep(500); await shot(`${L}-fight-graded`); continue; }
  if (s.screen === 'fight' && !s.wait && s.phase === 'fight' && !s.busy && (await p.evaluate(() => CQ.fight.m?.n > 120 && CQ.fight.view?.phase === 'fight'))) { if (s.n >= 2 || s.lg > 1) await shot(`${L}-fight`); await sleep(400); continue; }
  if (!s.wait || s.busy) { await sleep(300); continue; }
  await sleep(900);
  if (v('end')) { await shot(`${L}-${v('go') && s.phase === 'over' ? 'cup-end' : 'new-beast'}`); await say('go'); }
  else if (v('slots') && !v('items')) { await shot(`${L}-swap`); await say('go'); }
  else if (s.shop) { await shot(`${L}-shop`); if (s.lg >= 2 && got.has('l2-shop')) { const bought = await p.evaluate(() => { const r = CQ.run, i = r.s.phase.stock.findIndex((x) => !x.sold && x.cost <= r.s.gold); if (i >= 0 && !window.BOUGHT) { window.BOUGHT = 1; CQ.first.answer(i); return true; } return false; }); if (!bought) await say('go'); } else await say('go'); }
  else if (v('items')) { await shot(`${L}-${v('slots') ? 'choose-hole' : 'spoils'}${s.n > 1 ? '-pick' : ''}`); await say(0); }
  else if (v('go') && v('move') && !moved) { moved = true; await shot(`${L}-ready`); await say('move'); }
  else if (v('go')) { if (s.stand) await shot(`${L}-ready${s.n ? '-foe' : '-first'}`); await say('go'); fights++; }
  else await sleep(300);
  if (s.lg >= 2 && got.has('l2-shop') && paused && got.has('l2-fight-graded')) break;
}
console.log('pictures', n, [...got].join(' '));
console.log('Vietnamese still on screen:', left.size); for (const x of [...left].slice(0, 60)) console.log('  ' + x);
console.log('text that does not fit:', tight.size); for (const x of tight) console.log('  ' + x);
console.log('page errors:', errors.slice(0, 3).join(' | ') || 'none'); await b.close(); server.close(); process.exit(0);
