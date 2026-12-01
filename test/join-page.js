// Trang join.html: cổng member, đủ 8 bước, không tràn ngang ở 1280 / 390 px, nút Chép chép đúng khối lệnh,
// không lộ thứ nội bộ (host GitLab, IP WireGuard, khoá), và hub có link tới trang.
// Chạy: node test/join-page.js [thư mục ảnh]
const fs = require('fs'), path = require('path'), http = require('http');
const PW = process.env.PLAYWRIGHT_PATH || 'C:/Users/tamph/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core';
const { chromium } = require(PW);

const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.argv[2] || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
let pass = 0, fail = 0;
function check(ok, what) { if (ok) { pass++; console.log('ok   ' + what); } else { fail++; console.log('FAIL ' + what); } }

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  try {
    const anon = await browser.newPage();
    await anon.goto(base + 'join.html');
    await anon.waitForURL(/login\.html/, { timeout: 5000 }).catch(() => {});
    check(/login\.html\?next=join\.html/.test(anon.url()), 'chưa đăng nhập: về login.html?next=join.html (' + anon.url().replace(base, '') + ')');

    for (const [w, h, tag] of [[1280, 900, 'desktop'], [390, 844, 'phone']]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base.replace(/\/$/, '') });
      await ctx.addInitScript(() => localStorage.setItem('hub.session.v1', JSON.stringify({ kind: 'member', role: 'member', email: 'test@example.com' })));
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(base + 'join.html');
      check(/join\.html$/.test(page.url()), tag + ': member ở lại trang');
      check(await page.locator('.join-step').count() === 8, tag + ': đủ 8 bước');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(over <= 0, tag + ': không tràn ngang (dư ' + over + ' px)');
      if (tag === 'desktop') {
        const btn = page.locator('.join-copy').first();
        await btn.click();
        await page.waitForTimeout(150);
        check(await btn.textContent() === 'Đã chép', 'nút Chép đổi chữ');
        const clip = await page.evaluate(() => navigator.clipboard.readText());
        check(clip.startsWith('curl -fsSL https://claude.ai/install.sh') && clip.includes('claude --version'), 'chép đúng khối lệnh cài Claude Code');
        const text = await page.evaluate(() => document.body.innerText);
        check(!/gitlab\.hlo\.vn|10\.0\.\d+\.\d+|192\.168\.|sk-ant-|service_role|SUPABASE_/i.test(text), 'không lộ host nội bộ, IP hay khoá');
      }
      check(errors.length === 0, tag + ': không lỗi JS ' + errors.join(' | '));
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'join-' + tag + '.png'), fullPage: true });
      await ctx.close();
    }

    const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    check(/href="join\.html"/.test(idx), 'hub index có link tới join.html');
  } finally {
    await browser.close();
    server.close();
  }
  console.log('\n' + pass + '/' + (pass + fail) + ' ĐẠT');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(2); });
