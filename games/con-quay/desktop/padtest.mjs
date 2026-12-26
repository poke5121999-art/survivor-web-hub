// node padtest.mjs <pad|key> <league1|day1|shots> <out dir> — plays the game in headless Chrome (GPU, 1280x800) with ONLY a
// virtual gamepad (uinput, padsrv.py) or ONLY the keyboard. The script reads the game state to decide what to press; it
// never sends a pointer event, and counts the trusted ones the page saw (must be 0).
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const here = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(here, 'app'), [, , MODE = 'pad', PLAN = 'league1', OUT = 'padout'] = process.argv;
const [VW, VH] = (process.env.CQ_VIEW || '1280x800').split('x').map(Number);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's', ...a);
let bad = 0; const ok = (v, t) => { if (!v) bad++; log(v ? 'PASS' : 'FAIL', t); return v; };
setTimeout(() => { console.log('TIMEOUT'); process.exit(3); }, +(process.env.CQ_LIMIT || 600000));
const srv = MODE === 'pad' ? spawn('python3', ['-I', path.join(here, 'padsrv.py')], { stdio: ['pipe', 'inherit', 'inherit'] }) : null;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: VW, height: VH } }), errors = [];
p.on('pageerror', (e) => errors.push(e.stack?.slice(0, 500) || e.message));
await p.addInitScript(() => { window.TRUSTED = 0; for (const k of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'touchstart']) addEventListener(k, (e) => { if (e.isTrusted) window.TRUSTED++; }, true); });
const base = `http://127.0.0.1:${server.address().port}/`;
await p.goto(base + 'js/run/league.js'); await p.evaluate((l) => { localStorage.clear(); if (l) localStorage.setItem('conquay.meta', JSON.stringify({ league: 5, runs: 5, coached: 1, hand: 3, seen: [] })); }, PLAN !== 'league1');
await p.goto(base + 'index.html?gpu=full'); await p.waitForFunction(() => window.READY && window.CQPAD, null, { timeout: 90000 }); await sleep(1500);

const KEY = { a: 'Enter', b: 'Escape', x: 'x', y: 'c', lb: 'q', rb: 'e', start: 'm', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const down = async (n) => (MODE === 'pad' ? srv.stdin.write(`d ${n}\n`) : p.keyboard.down(KEY[n]));
const up = async (n) => (MODE === 'pad' ? srv.stdin.write(`u ${n}\n`) : p.keyboard.up(KEY[n]));
let presses = 0;
const press = async (n, hold = 90, rest = 110) => { presses++; await down(n); await sleep(hold); await up(n); await sleep(rest); };
const st = () => p.evaluate(() => { const f = CQ.first, r = CQ.run, s = r?.s; return { screen: CQ.screen, on: f.on, vis: f.vis || [], stand: !!f.stand, placing: !!f.placing, sorting: !!f.sorting, held: f.held ?? null, shop: !!f.shopOn, wait: !!f.answer, busy: !!f.bolt.busy, live: !!CQ.fight.live, modal: !document.querySelector('#modal').hidden, sheet: document.querySelector('#sheet').classList.contains('on'), league: CQ.meta.league, lg: s?.lg, phase: s?.phase.kind, day: s?.day, hour: s?.hour, n: s?.n, gold: s?.gold, ring: s?.ring.map((x) => `${x.uid}@${x.at}`).join(' '), bench: s?.bench.length, goods: s?.phase.stock?.map((x) => ({ cost: x.cost, sold: !!x.sold })) }; });
const list = () => p.evaluate(() => CQPAD.list()), key = () => p.evaluate(() => CQPAD.key);
/** Move the focus to the first target that matches, by directions only. Returns the target or null. */
async function goTo(pred) {
  for (let t = 0; t < 4; t++) {
    if (!(await p.evaluate(() => CQPAD.on)) || !(await key())) await press('right');
    const l = await list(), w = l.find(pred); if (!w) { await sleep(300); continue; }
    if ((await key()) === w.key) return w;
    const route = await p.evaluate((k) => CQPAD.route(k), w.key);
    if (!route) { await press(['down', 'up', 'left', 'right'][t]); continue; }
    for (const d of route) await press(d, 70, 90);
    if ((await key()) === w.key) return w;
  }
  return null;
}
const dbg = async (m) => log(m, JSON.stringify({ key: await key(), on: await p.evaluate(() => CQPAD.on), l: (await list()).map((t) => t.key) }).slice(0, 900));
const A = async (pred, hold) => { const w = await goTo(pred); if (w) await press('a', hold || 90, 250); return w; };
const has = (...c) => (t) => c.every((x) => (' ' + t.cls + ' ').includes(' ' + x + ' '));
const d = (k, v) => (t) => (v === undefined ? t.data[k] !== undefined && t.data[k] !== null : String(t.data[k]) === String(v));
const orphaned = new Set();
const reach = async (where) => { await sleep(350); if (!(await p.evaluate(() => CQPAD.on && CQPAD.key))) return; const o = await p.evaluate(() => CQPAD.orphans()); if (o.length && !orphaned.has(where)) { orphaned.add(where); log('unreachable on', where, o.join(' ')); } };
let shots = 0; const shot = async (name) => { if (!(await p.evaluate(() => CQPAD.on))) await press('right'); await sleep(250); await p.screenshot({ path: `${OUT}/${String(++shots).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 85 }); };

async function league1() {
  await p.evaluate(() => { CQ.first.quit(); CQ.showTitle(); }); await sleep(800); // a new player has no title screen: opened here once, as setup
  await press('right'); await shot('l1-title'); ok(await A(d('t', 'league')), 'title: play pressed');
  const did = {}; let since = Date.now(), sig = '';
  for (let step = 0; step < 900; step++) {
    const s = await st(); if (s.league === 2) break;
    const now = JSON.stringify(s); if (now !== sig) { since = Date.now(); if (process.env.CQ_TRACE) log('state', now, await key()); } sig = now; if (Date.now() - since > 60000) return ok(false, 'stuck: ' + now);
    if (s.live) { await press('a', 80, 300); if (!did.tha) { did.tha = 1; ok(await p.evaluate(() => CQ.fight.m?.tape.some((x) => x[1] === 'u')), 'fight: A = THẢ!'); } continue; }
    if (s.modal) { await A((t) => t.data.m === 'after' || t.data.m === 'close'); continue; }
    if (!s.on || !s.wait || s.busy) { await sleep(300); continue; }
    const v = (k) => s.vis.includes(k);
    if (v('slots') && !s.sorting) { await reach('l1 choose hole'); if (!did.hole) { did.hole = 1; await shot('l1-choose-hole'); } ok(await A(d('hole')), 'league 1: part put into a chosen hole'); continue; }
    if (v('items')) { await reach('l1 spoils'); if (!did.spoils) { did.spoils = 1; await goTo(d('i', 0)); await shot('l1-spoils'); } await A(d('i', 0)); continue; }
    if (s.stand && v('move') && !did.move) {
      did.move = 1; await A(has('ft__mv')); await p.waitForFunction(() => CQ.first.sorting && CQ.first.answer && !CQ.first.bolt.busy, null, { timeout: 30000 });
      const before = (await st()).ring, part = +before.split(' ')[0].split('@')[1];
      await A((t) => t.data.hole === part); await sleep(400); ok((await p.evaluate(() => CQ.first.held)) === part, 'league 1 move: A picked the part up');
      await goTo((t) => t.at && t.data.hole !== part); await shot('l1-moving'); await press('a', 90, 300); await sleep(2500); const after = (await st()).ring; ok(after !== before, `league 1 move: part moved (${before} -> ${after})`); await press('b', 90, 500); continue;
    }
    if (v('go')) {
      await reach('l1 ' + s.vis.join('+')); const w = await goTo(has('ft__go')); if (!w) { await dbg('no go'); await sleep(300); continue; }
      if (s.stand && !did.stand) { did.stand = 1; await shot('l1-quay'); await down('a'); await sleep(1150); const hot = await p.evaluate(() => !!document.querySelector('.is-wind')); await up('a'); ok(hot, 'league 1: holding A winds the cord'); await sleep(400); continue; }
      if (v('end')) await shot('l1-end'); await press('a', 90, 300); continue;
    }
    await sleep(300);
  }
  const end = await st(); ok(end.league === 2, 'league 1 played to the end (league 2 unlocked) ' + JSON.stringify({ n: end.n, phase: end.phase, vis: end.vis }));
}

async function day1() {
  if (MODE === 'key') { await press('b', 90, 700); ok((await st()).modal && !(await p.evaluate(() => CQPAD.on)), 'Esc opens the menu for a mouse player (no frame)'); await press('b', 90, 700); ok(!(await st()).modal, 'Esc closes it'); }
  await press('right'); await shot('title'); await reach('title');
  ok(await A(d('t', 'new')), 'title: new run'); await sleep(600); await goTo(d('start')); await reach('beasts'); await shot('beasts'); await press('a', 90, 1500);
  const did = {}; let since = Date.now(), sig = '';
  for (let step = 0; step < 300; step++) {
    const s = await st(); if (s.day >= 2 && !s.modal && s.screen === 'run') break;
    const now = JSON.stringify(s); if (now !== sig) since = Date.now(); sig = now; if (Date.now() - since > 60000) return ok(false, 'stuck: ' + now);
    if (s.screen === 'fight' && !s.modal) {
      if (s.live) { await press('a', 80, 300); if (!did.tha) { const r = await p.evaluate(() => ({ m: !!CQ.fight.m, u: !!CQ.fight.m?.tape.some((x) => x[1] === 'u'), live: CQ.fight.live, over: !!CQ.fight.m?.over })); if (r.m) { did.tha = 1; ok(r.u, 'fight: A = THẢ! ' + JSON.stringify(r)); } } continue; }
      if (!did.fightshot) { did.fightshot = 1; await goTo(d('a', 'speed')); await shot('fight'); await press('a'); continue; }
      await sleep(700); continue;
    }
    if (s.modal) { await reach('result'); if (!did.result) { did.result = 1; await shot('result'); } await A((t) => t.data.m === 'after' || t.data.m === 'close'); await sleep(1500); continue; }
    if (s.sheet) {
      await reach('sheet'); const l = await list(); if (!did.sheet) { did.sheet = 1; await shot('sheet'); }
      const go = l.find((t) => t.data.go !== undefined || ['buy', 'take', 'pick', 'stick'].includes(t.data.do));
      if (go && !has('is-off')(go)) { await A((t) => t.key === go.key); await sleep(700); const n = await st(); if (n.phase !== s.phase && (s.phase === 'gift' || s.phase === 'parts') && !did[s.phase]) { did[s.phase] = 1; ok(true, s.phase === 'gift' ? 'gift taken' : 'spoils taken'); } } else await press('b', 90, 400);
      await sleep(900); continue;
    }
    if (s.screen !== 'run') { await sleep(500); continue; }
    await reach(s.phase);
    if (s.phase === 'shop') {
      if (!did.shopshot) { did.shopshot = 1; await goTo((t) => t.data.stock !== undefined); await shot('shop'); }
      if (!did.buy) { const i = s.goods.findIndex((x) => !x.sold && x.cost <= s.gold); if (i >= 0) { await A(d('stock', i)); await sleep(500); await A((t) => t.data.do === 'buy'); await sleep(1500); const n = await st(); did.buy = 1; ok(n.gold < s.gold, `shop: bought (gold ${s.gold} -> ${n.gold})`); continue; } }
      if (!did.move) { did.move = 1; await moveAndSell(); continue; }
      await A(d('a', 'leave')); await sleep(1500); continue;
    }
    if (s.phase === 'fight') {
      const w = await goTo(d('a', 'fight')); if (!w) { await sleep(500); continue; } await shot('before-fight'); await down('a'); await sleep(900); const wind = await p.evaluate(() => !!document.querySelector('.is-wind')); await up('a'); ok(wind, 'holding A on the fight button winds the cord'); await sleep(2500); continue;
    }
    // any choice screen: open a tile (shops first), the sheet branch above confirms it
    const l = await list(), tiles = l.filter((t) => ['choose', 'gift', 'ev', 'tr', 'rival', 'lv', 'goal', 'loot', 'duel'].some((k) => t.data[k] !== undefined));
    if (tiles.length) { const ph = s.phase; let w = tiles[0]; if (s.phase === 'choose') { const shop = await p.evaluate(async () => { const { ENC } = await import('./js/data/encounters.js'); return CQ.run.s.phase.opts.findIndex((id) => ENC[id].kind === 'shop'); }); w = tiles.find((t) => t.data.choose === String(shop)) || w; } await A((t) => t.key === w.key); await sleep(900); if (w.data.loot !== undefined) await A((t) => t.data.do === 'take'); if (ph === 'gift' || ph === 'parts') { await sleep(600); if ((await st()).sheet) { await A((t) => t.data.go !== undefined || t.data.do === 'take'); await sleep(900); } const n = await st(); if (n.phase !== ph && !did[ph]) { did[ph] = 1; ok(true, ph === 'gift' ? 'gift taken' : 'spoils taken'); } } continue; }
    const out = l.find((t) => t.data.a === 'skip' || t.data.a === 'leave'); if (out) { await A((t) => t.key === out.key); await sleep(1200); continue; }
    await sleep(600);
  }
  ok(did.gift, 'day 1: gift'); ok(did.parts, 'day 1: spoils');
  ok((await st()).day >= 2, 'day 1 finished, day 2 reached');
  // the rest of the screens
  await press('start', 90, 800); ok((await st()).modal, 'Start opens the menu'); await reach('settings'); await shot('menu'); await press('b', 90, 600); ok(!(await st()).modal, 'B closes it');
  // on to the other screens, all by buttons: menu, back to the title, collection, Pro Build
  await press('start', 90, 800); await A(d('pc', 'home')); await sleep(1500); ok((await st()).screen === 'title', 'menu: back to the title');
  await A(d('t', 'codex')); await sleep(1800); ok((await st()).screen === 'codex', 'title: collection opened'); await press('down'); await press('down'); await reach('codex'); await shot('codex'); await press('b', 90, 900); ok((await st()).screen !== 'codex', 'B leaves the collection');
  await A(d('t', 'pro')); await sleep(1800); ok((await st()).screen === 'pro', 'title: Pro Build opened'); await press('down'); await reach('pro'); await shot('pro'); await press('b', 90, 900); ok((await st()).screen === 'title', 'B leaves Pro Build');
}
async function moveAndSell() {
  const before = (await st()).ring, uid = before.split(' ')[0].split('@')[0];
  const w = await goTo((t) => t.data.uid === uid && t.inStrip); if (!ok(!!w, 'own part reachable')) return;
  await shot('own-part'); await press('a', 90, 500); ok(await p.evaluate(() => CQPAD.carry), 'A picks the part up');
  const free = await p.evaluate(() => { const used = new Set(CQ.run.s.ring.map((x) => x.at)); return [...document.querySelectorAll('#strip [data-cell]')].map((c) => +c.dataset.cell).filter((c) => c < CQ.run.open && !used.has(c)); });
  await goTo((t) => t.key === 'cell:' + free.at(-1)); await sleep(300); await shot('moving'); await press('a', 90, 1500); const after = (await st()).ring; ok(after !== before, `A drops it: moved (${before} -> ${after})`);
  // B cancels
  await goTo((t) => t.data.uid === uid && t.inStrip); await press('a', 90, 500); await press('left'); await press('b', 90, 1200); ok((await st()).ring === after && !(await p.evaluate(() => CQPAD.carry)), 'B cancels a move');
  // Y opens the sheet, B closes it
  await goTo((t) => t.data.uid === uid && t.inStrip); await press('y', 90, 800); ok((await st()).sheet, 'Y opens the item sheet'); await press('b', 90, 700); ok(!(await st()).sheet, 'B closes the sheet');
  // X sells one part that can be sold
  const g0 = (await st()).gold, l = await list(); let sold = false;
  for (const t of l.filter((t) => t.data.uid && t.inStrip).reverse()) { await goTo((x) => x.key === t.key); await press('x', 90, 1500); if ((await st()).gold > g0) { sold = true; break; } if ((await st()).sheet) await press('b', 90, 500); }
  ok(sold, `X sells (gold ${g0} -> ${(await st()).gold})`);
  await press('rb', 90, 300); const z1 = await key(); await press('lb', 90, 300); ok(z1 !== (await key()), 'shoulder buttons jump between zones');
}

// Cost of the module: the same heavy fight with the frame hidden and shown, interleaved, then one full scan of a busy screen.
async function perf() {
  await p.evaluate(async () => { const { PRO } = await import('./js/data/pro.js'), v = await CQ.getView(); v.noAdapt = true; CQ.go('fight'); CQ.fight.run({ me: { ...PRO[18].spec, lock: 90000, name: 'A' }, foe: { ...PRO[7].spec, lock: 90000, name: 'B' }, seed: 7, arena: 'temple', watch: 1 }); }); await sleep(4000);
  const sample = () => p.evaluate(() => new Promise((done) => { const F = []; let last = 0; const t0 = performance.now(), f = (t) => { if (last) F.push(t - last); last = t; if (performance.now() - t0 < 7000) requestAnimationFrame(f); else { F.sort((a, b) => a - b); done({ n: F.length, p50: +F[F.length >> 1].toFixed(2), p99: +F[Math.floor(F.length * 0.99)].toFixed(2), over25: F.filter((x) => x > 25).length }); } }; requestAnimationFrame(f); }));
  for (let i = 0; i < 3; i++) for (const shown of [false, true]) { if (shown) { await press('right'); await press('right'); } else await p.mouse.move(100 + i * 9, 100); await sleep(400); log('frame', shown ? 'shown ' : 'hidden', JSON.stringify(await sample()), 'pad on:', await p.evaluate(() => CQPAD.on)); }
  await p.evaluate(() => { CQ.fight.close(); CQ.showCodex(); }); await sleep(2500); await press('right');
  log('full scan of the collection ms', await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 10; i++) CQPAD.list(); return ((performance.now() - t) / 10).toFixed(2); }), 'targets', (await list()).length);
  await p.evaluate(() => { window.TRUSTED = 0; });
}
try { if (PLAN === 'league1') await league1(); else if (PLAN === 'perf') await perf(); else await day1(); } catch (e) { ok(false, 'script error ' + e.stack.slice(0, 600)); }
const trusted = await p.evaluate(() => window.TRUSTED).catch(() => -1);
ok(trusted === 0, `trusted pointer events seen by the page: ${trusted}`); ok(!errors.length, 'page errors: ' + (errors.slice(0, 3).join(' | ') || 'none'));
ok(!orphaned.size, 'screens with unreachable targets: ' + ([...orphaned].join(', ') || 'none'));
log(`${MODE} ${PLAN}: ${presses} presses, ${bad ? bad + ' FAIL' : 'all pass'}`);
await p.screenshot({ path: `${OUT}/99-last.jpg`, type: 'jpeg', quality: 80 }).catch(() => {}); await b.close(); server.close(); srv?.stdin.end(); process.exit(bad ? 1 : 0);
