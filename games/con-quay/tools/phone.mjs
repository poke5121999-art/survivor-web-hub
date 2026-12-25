// Chrome trên điện thoại cắm USB, khoác áo giống Playwright vừa đủ cho các công cụ ở đây. Chủ dự án (25/12/2026): thử trên điện thoại, PC bận việc khác.
// shoot.mjs gọi sẵn; CQ_PC=1 thì quay về Chrome ẩn trên PC. CQ_VP=native: bỏ cỡ màn giả, dùng đúng màn của máy (đo tốc độ thì phải bật).
// Chỉ đụng tab do mình mở (nhận theo cổng máy chủ của mình). Một lúc một người: khoá ở PHONE_LOCK, ai giữ quá 12 phút coi như bỏ quên.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const E = process.env, SERIAL = E.CQ_PHONE || 'TO4TBUOVCQDQMFNV', LOCK = E.PHONE_LOCK || 'D:/con-quay-ref/r5/phone.lock', DEV = 9333, W = (ms) => new Promise((r) => setTimeout(r, ms));
const ADB = E.ADB || path.join(E.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages/Genymobile.scrcpy_Microsoft.Winget.Source_8wekyb3d8bbwe/scrcpy-win64-v5.0.1/adb.exe');
export const adb = (...a) => { for (let i = 0; ; i++) try { return execFileSync(ADB, ['-s', SERIAL, ...a], { timeout: 25000, maxBuffer: 6e7 }); } catch (e) { if (i > 2) throw e; } }; // PC đang nặng thì adb có lúc treo: thử lại
async function lock() { // xếp hàng đúng thứ tự: vé là một tệp trong queue/, giữ vé sống bằng cách chạm vào nó mỗi giây; vé im quá 20 giây là người đã bỏ. CQ_TICKET=<số vé cũ>: tiến trình chờ của chính mình chết giữa chừng thì vào lại đúng chỗ cũ
  const Q = path.join(path.dirname(LOCK), 'queue'), who = String(E.CQ_WHO || path.basename(process.cwd())), my = `${E.CQ_FIRST ? '0' : ''}${E.CQ_FIRST ? Date.now().toString().slice(1) : E.CQ_TICKET || Date.now()}-${who.replace(/[^\w-]/g, '')}-${process.pid}`, mine = path.join(Q, my); fs.mkdirSync(Q, { recursive: true }); fs.writeFileSync(mine, ''); const drop = () => fs.rmSync(mine, { force: true }); process.on('exit', drop);
  for (let t = 0; t < 7200; t++) {
    const now = new Date(); try { fs.utimesSync(mine, now, now); } catch { fs.writeFileSync(mine, ''); }
    const line = fs.readdirSync(Q).sort().filter((f) => { try { if (Date.now() - fs.statSync(path.join(Q, f)).mtimeMs < 20000) return true; fs.rmSync(path.join(Q, f), { force: true }); } catch { /* vừa rút vé */ } return false; });
    if (line[0] === my) try { fs.mkdirSync(LOCK); fs.writeFileSync(LOCK + '/who.txt', `${who} pid ${process.pid} ${now.toTimeString().slice(0, 8)}`); drop(); let on = 1; return () => { if (on) { on = 0; fs.rmSync(LOCK, { recursive: true, force: true }); } }; } catch { try { if (Date.now() - fs.statSync(LOCK).mtimeMs > 480000) fs.rmSync(LOCK, { recursive: true, force: true }); } catch { /* vừa nhả */ } }
    if (t === 0) console.error('xếp hàng chờ điện thoại, trước mình còn', line.indexOf(my), 'người, đang giữ:', (() => { try { return fs.readFileSync(LOCK + '/who.txt', 'utf8'); } catch { return 'không ai'; } })()); await W(1000);
  }
  throw new Error('chờ điện thoại quá 2 giờ');
}
export { lock };
const src = (f, a) => (typeof f === 'function' ? `(${f})(${a === undefined ? '' : JSON.stringify(a)})` : f);
const tabs = async () => (await (await fetch(`http://127.0.0.1:${DEV}/json/list`)).json()).filter((t) => t.type === 'page');
async function open(url) { // chỉ giữ lại tab có đúng cổng của mình
  const mine = new URL(url).host; adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main', '-a', 'android.intent.action.VIEW', '-d', `'${url}'`);
  for (let i = 0; i < 40; i++) { await W(500); try { const t = (await tabs()).find((x) => x.url.includes(mine)); if (t) return t; } catch { /* Chrome đang mở */ } } throw new Error('không mở được tab trên điện thoại');
}
export async function launchPhone() {
  const free = await lock(); process.on('exit', free); adb('forward', `tcp:${DEV}`, 'localabstract:chrome_devtools_remote'); adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); const all = [];
  const newContext = async (o = {}) => {
    const init = [], pages = [];
    const ctx = {
      addInitScript: async (f, a) => { init.push(src(f, a)); for (const p of pages) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: src(f, a) }); },
      newCDPSession: async (p) => ({ send: p.send, on: p.raw, off() {}, detach: async () => {} }), close: async () => { for (const p of pages.splice(0)) await p.close(); }, on() {}, pages: () => pages,
      newPage: async () => { const p = await page(o, init); pages.push(p); return p; },
    };
    all.push(ctx); return ctx;
  };
  return { newContext, newPage: async (o) => (await newContext(o)).newPage(), close: async () => { for (const c of all) await c.close().catch(() => {}); free(); }, version: () => 'phone', on() {} };
}
async function page(o, init) {
  let ws, tab, n = 0, vp = o.viewport || null; const wait = new Map(), raws = {}, hs = {}, emit = (k, v) => (hs[k] || []).forEach((f) => f(v));
  const send = (method, params = {}) => new Promise((ok, no) => { if (!ws || ws.readyState !== 1) return no(new Error('tab đã đóng')); wait.set(++n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); });
  const size = () => (vp && E.CQ_VP !== 'native' ? send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: Math.min(o.deviceScaleFactor || 2, 1456 / vp.width, 650 / vp.height), mobile: o.isMobile !== false }) : send('Emulation.clearDeviceMetricsOverride'));
  async function attach(url) {
    const origin = new URL(url); if (/^(127\.|localhost)/.test(origin.hostname)) adb('reverse', `tcp:${origin.port}`, `tcp:${origin.port}`);
    tab = await open(origin.origin + '/data/games.js'); ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('không nối được tab')); }); // đáp ở một tệp nhẹ để kịp gài init trước khi vào game
    ws.onclose = () => { for (const [, no] of wait.values()) no(new Error('tab đã đóng')); wait.clear(); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data); if (m.id) { const q = wait.get(m.id); wait.delete(m.id); if (q) m.error ? q[1](new Error(m.error.message)) : q[0](m.result); return; }
      (raws[m.method] || []).forEach((f) => f(m.params)); const x = m.params;
      if (m.method === 'Runtime.exceptionThrown') { const d = x.exceptionDetails, er = new Error((d.exception?.description || d.text).split('\n')[0]); er.stack = d.exception?.description || ''; emit('pageerror', er); }
      else if (m.method === 'Runtime.consoleAPICalled') emit('console', { type: () => x.type, text: () => x.args.map((a) => a.value ?? a.description ?? '').join(' '), location: () => ({}) });
      else if (m.method === 'Network.responseReceived') emit('response', { status: () => x.response.status, url: () => x.response.url }); else if (m.method === 'Inspector.targetCrashed') emit('crash');
    };
    for (const d of ['Page', 'Runtime', 'Network', 'Inspector']) await send(d + '.enable'); await size(); if (o.hasTouch !== false) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }).catch(() => {});
    for (const s of init) await send('Page.addScriptToEvaluateOnNewDocument', { source: s });
  }
  const evaluate = async (f, a) => { const r = await send('Runtime.evaluate', { expression: src(f, a), awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  let mx = 0, my = 0, held = 0; const mouse = (type, x) => send('Input.dispatchMouseEvent', { type, x: mx, y: my, button: held || type !== 'mouseMoved' ? x?.button || 'left' : 'none', buttons: held, clickCount: x?.clickCount || (type === 'mouseMoved' ? 0 : 1) });
  const FIND = (q, i) => `(()=>{const v=${JSON.stringify(q)}.includes(':visible'),l=[...document.querySelectorAll(${JSON.stringify(q)}.replace(/:visible/g,''))].filter(e=>!v||(e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'));return ${i < 0 ? 'l' : `l[${i}]`}})()`;
  const locator = (q, i = 0) => ({
    count: () => evaluate(FIND(q, -1) + '.length'), first: () => locator(q, 0), nth: (k) => locator(q, k), isVisible: () => evaluate(`(()=>{const e=${FIND(q, i)};return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'})()`), textContent: () => evaluate(`${FIND(q, i)}?.textContent`), innerText: () => evaluate(`${FIND(q, i)}?.innerText`), getAttribute: (k) => evaluate(`${FIND(q, i)}?.getAttribute(${JSON.stringify(k)})`),
    boundingBox: () => evaluate(`(()=>{const r=${FIND(q, i)}?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width,height:r.height}:null})()`), async waitFor({ timeout = 15000 } = {}) { for (const t = Date.now(); Date.now() - t < timeout; await W(120)) if (await this.isVisible()) return; throw new Error('chờ quá lâu: ' + q); },
    async click({ timeout = 15000 } = {}) { await this.waitFor({ timeout }); await evaluate(`${FIND(q, i)}.scrollIntoView({block:'nearest'})`); const r = await this.boundingBox(); await P.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); }, async tap(x) { return this.click(x); }, evaluate: (f, a) => evaluate(`(${f})(${FIND(q, i)},${JSON.stringify(a) ?? 'undefined'})`),
  });
  const P = {
    send, raw: (k, f) => (raws[k] ||= []).push(f), evaluate, locator, on: (k, f) => (hs[k] ||= []).push(f), once: (k, f) => (hs[k] ||= []).push(f), waitForTimeout: W, bringToFront: () => fetch(`http://127.0.0.1:${DEV}/json/activate/${tab.id}`),
    async goto(url, { timeout = 45000 } = {}) { // có lúc trang đứng im không tải (tab bị đẩy ra sau, đường adb reverse rớt): nối lại đường, đưa tab ra trước, mở lại
      if (!ws) await attach(url); for (let k = 0; ; k++) { let hit; const done = new Promise((r) => { hit = r; }); (raws['Page.loadEventFired'] ||= []).push(hit); await send('Page.navigate', { url }); if (await Promise.race([done.then(() => 1), W(timeout).then(() => 0)])) return; if (k > 1) throw new Error('mở trang quá lâu'); console.error('trang không tải, mở lại lần', k + 1); const u = new URL(url); if (/^(127\.|localhost)/.test(u.hostname)) adb('reverse', `tcp:${u.port}`, `tcp:${u.port}`); adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); await P.bringToFront().catch(() => {}); await send('Page.stopLoading').catch(() => {}); }
    },
    async reload() { await P.goto(await evaluate('location.href')); }, url: () => tab?.url, setViewportSize: async (v) => { vp = v; if (ws) await size(); }, viewportSize: () => vp,
    async addStyleTag({ content }) { const id = 'pw' + ++n; await evaluate(`{const s=document.createElement('style');s.id='${id}';s.textContent=${JSON.stringify(content)};document.head.append(s)}`); return { evaluate: (f) => evaluate(`(${f})(document.getElementById('${id}'))`) }; }, // uishots.mjs cần để soát tương phản
    async waitForFunction(f, a, { timeout = 60000 } = {}) { for (const t = Date.now(); Date.now() - t < timeout; await W(150)) { try { const v = await evaluate(src(f, a ?? undefined)); if (v) return v; } catch (e) { if (/tab đã đóng/.test(e.message)) throw e; } } throw new Error('chờ quá lâu: ' + String(f).slice(0, 80)); },
    async waitForSelector(q, x) { await locator(q).waitFor(x); return locator(q); }, click: (q, x) => locator(q).click(x), $: async (q) => ((await locator(q).count()) ? locator(q) : null), $eval: (q, f, a) => locator(q).evaluate(f, a),
    async screenshot({ path: f, type = /jpe?g$/.test(f || '') ? 'jpeg' : 'png', quality, clip } = {}) { const b = Buffer.from((await send('Page.captureScreenshot', { format: type, ...(type === 'jpeg' && { quality: quality || 80 }), ...(clip && { clip: { ...clip, scale: 1 } }) })).data, 'base64'); if (f) { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, b); } return b; },
    touchscreen: { async tap(x, y) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await W(40); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } },
    mouse: { async move(x, y, { steps = 1 } = {}) { const a = mx, b = my; for (let i = 1; i <= steps; i++) { mx = a + (x - a) * i / steps; my = b + (y - b) * i / steps; await mouse('mouseMoved'); } }, async down(x) { held = 1; await mouse('mousePressed', x); }, async up(x) { held = 0; await mouse('mouseReleased', x); }, async click(x, y, z) { mx = x; my = y; await mouse('mouseMoved'); await P.mouse.down(z); await P.mouse.up(z); } },
    keyboard: { async press(k) { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: { Escape: 27, Enter: 13, Tab: 9, ' ': 32 }[k] || k.charCodeAt(0) }); } },
    async close() { if (!ws) return; const id = tab.id; ws.close(); ws = null; await fetch(`http://127.0.0.1:${DEV}/json/close/${id}`).catch(() => {}); },
  };
  return P;
}
