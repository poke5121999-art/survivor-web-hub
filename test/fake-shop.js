// node test/fake-shop.js — decideOffer (Node thuần) rồi FakeShop trong Chrome thật. Env: PW_EXE=<chrome.exe>, PLAYWRIGHT=<playwright-core>.
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');
const PW = process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core');
const { chromium } = require(PW);
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const fails = [];
const eq = (actual, expected, msg) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}${ok ? '' : ` (được ${JSON.stringify(actual)}, cần ${JSON.stringify(expected)})`}`);
  if (!ok) fails.push(msg);
};

const serve = () => new Promise((res) => {
  const srv = http.createServer((req, rsp) => {
    const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(ROOT)) { rsp.writeHead(403); return rsp.end(); }
    fs.readFile(p, (err, buf) => {
      if (err) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' });
      rsp.end(buf);
    });
  });
  srv.listen(0, () => res(srv));
});

async function unit() {
  const { decideOffer, newState } = await import(pathToFileURL(path.join(ROOT, 'js/fake-shop.js')).href);
  const now = 1e12;
  const offers = [
    { id: 'a', productId: 'p', trigger: 'out_of_currency', when: { minSession: 2, maxShows: 2, cooldownMin: 10 }, ttlHours: 1, oncePerAccount: true },
    { id: 'b', productId: 'q', trigger: 'fail', when: { minDay: 2 } }
  ];
  const st = (o) => ({ ...newState(now), sessions: 2, wins: 1, ...o });
  const ev = (name, t = now) => ({ name, now: t });
  eq(decideOffer(st({ sessions: 1 }), ev('out_of_currency'), offers), null, 'unit: phiên 1 không offer');
  eq(decideOffer(st({ wins: 0 }), ev('out_of_currency'), offers), null, 'unit: chưa thắng không offer');
  eq(decideOffer(st(), ev('out_of_currency'), offers).id, 'a', 'unit: phiên 2 sau thắng đầu có offer a');
  eq(decideOffer(st(), ev('win'), offers), null, 'unit: sai trigger không offer');
  eq(decideOffer(st({ purchases: { p: 1 } }), ev('out_of_currency'), offers), null, 'unit: đã mua thì oncePerAccount chặn');
  eq(decideOffer(st({ shows: { a: { n: 2, last: 0, first: now } } }), ev('out_of_currency'), offers), null, 'unit: chạm maxShows');
  eq(decideOffer(st({ shows: { a: { n: 1, last: now - 5 * 60000, first: now } } }), ev('out_of_currency'), offers), null, 'unit: trong hồi chiêu 10 phút');
  eq(decideOffer(st({ shows: { a: { n: 1, last: now - 11 * 60000, first: now - 11 * 60000 } } }), ev('out_of_currency'), offers).id, 'a', 'unit: hết hồi chiêu thì hiện lại');
  eq(decideOffer(st({ shows: { a: { n: 1, last: now - 3 * 3600000, first: now - 3 * 3600000 } } }), ev('out_of_currency'), offers), null, 'unit: quá ttl 1 giờ');
  eq(decideOffer(st(), ev('fail'), offers), null, 'unit: minDay 2 chưa tới ngày 2');
  eq(decideOffer(st(), ev('fail', now + 86400000), offers).id, 'b', 'unit: ngày 2 có offer b');
}

(async () => {
  await unit();
  const srv = await serve();
  const URL = `http://localhost:${srv.address().port}/test/fixtures/fake-shop-demo.html`;
  const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, timeout: 30000 });
  const errors = [];
  const newCtx = async (preseed) => {
    const ctx = await browser.newContext({ viewport: { width: 1102, height: 507 }, deviceScaleFactor: 2.5 });
    if (preseed) await ctx.addInitScript(preseed);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL);
    await page.waitForFunction(() => window.FS, null, { timeout: 8000 });
    return page;
  };
  const shown = (page) => page.evaluate(() => !!document.querySelector('.fs-ov'));
  const buyThrough = async (page, cardSel) => {
    await page.click(cardSel + ' .fs-btn--buy');
    await page.waitForSelector('.fs-confirm');
    const text = await page.textContent('.fs-confirm');
    // đo trong trang: từ lúc bấm xác nhận tới lúc onGrant chạy
    await page.evaluate(() => { window.__t0 = 0; document.querySelector('.fs-confirm .fs-btn--confirm').addEventListener('click', () => { window.__t0 = performance.now(); }, true); });
    const n = await page.evaluate(() => window.grants.length);
    await page.click('.fs-confirm .fs-btn--confirm');
    await page.waitForFunction((k) => window.grants.length > k, n, { timeout: 4000 });
    const ms = await page.evaluate(() => Math.round(performance.now() - window.__t0));
    await page.waitForFunction(() => !document.querySelector('.fs-ov'), null, { timeout: 2000 });
    return { text, ms };
  };

  try {
    // phiên 1
    let page = await newCtx();
    eq(await page.evaluate(() => FS.state().sessions), 1, 'đây là phiên 1');
    await page.evaluate(() => FS.event('out_of_currency'));
    eq(await shown(page), false, 'phiên 1: không popup khi hết tiền');
    await page.evaluate(() => FS.event('win'));
    await page.evaluate(() => FS.event('out_of_currency'));
    eq(await shown(page), false, 'phiên 1: thắng rồi vẫn không popup');
    await page.context().close();

    // phiên 2
    page = await newCtx(() => {
      if (!localStorage.getItem('fakeshop.demo.state')) localStorage.setItem('fakeshop.demo.state', JSON.stringify({ sessions: 1, firstTs: Date.now(), lastSeen: 1 }));
    });
    eq(await page.evaluate(() => FS.state().sessions), 2, 'đây là phiên 2');
    await page.evaluate(() => FS.event('out_of_currency'));
    eq(await shown(page), false, 'phiên 2: chưa thắng lần nào thì không offer');
    await page.evaluate(() => FS.event('win'));
    const o = await page.evaluate(() => FS.event('out_of_currency') && 'starter_out');
    eq(o, 'starter_out', 'phiên 2: hết tiền sau lần thắng đầu bật offer starter_out');
    eq(await page.evaluate(() => document.querySelectorAll('.fs-ov').length), 1, 'đúng một popup');
    const r = await buyThrough(page, '.fs-offer');
    eq(r.text.includes('Mua thử — không trừ tiền'), true, 'xác nhận có dòng "Mua thử — không trừ tiền"');
    eq(r.ms < 2000, true, `hoạt cảnh nhận quà dưới 2 s (${r.ms} ms)`);
    eq(await page.evaluate(() => window.grants), ['starter'], 'onGrant nhận gói starter');
    eq(await page.evaluate(() => window.gems), 300, 'kim cương được cộng 300');
    await page.evaluate(() => FS.event('out_of_currency'));
    eq(await shown(page), false, 'đã mua thì offer không hiện lại');
    await page.reload();
    await page.waitForFunction(() => window.FS);
    await page.evaluate(() => FS.event('out_of_currency'));
    eq(await shown(page), false, 'tải lại trang vẫn không hiện lại');

    // hồi sinh có tiền (300)
    let accepted = 0, declined = 0;
    await page.evaluate(() => { window.gems = 10; window.__acc = 0; window.__dec = 0; FS.offerRevive({ costHard: 5, onAccept: () => window.__acc++, onDecline: () => window.__dec++ }); });
    await page.click('.fs-revive .fs-btn--buy');
    await page.waitForFunction(() => window.__acc === 1);
    eq(await page.evaluate(() => [window.gems, window.__acc, window.__dec]), [5, 1, 0], 'hồi sinh đủ tiền: trừ 5, onAccept 1 lần');
    // hồi sinh thiếu tiền: hiện gói, mua xong tự hồi sinh
    await page.evaluate(() => { window.gems = 0; FS.offerRevive({ costHard: 5, onAccept: () => window.__acc++, onDecline: () => window.__dec++ }); });
    await page.waitForSelector('.fs-revive .fs-card');
    const r2 = await buyThrough(page, '.fs-revive');
    eq(r2.text.includes('Mua thử — không trừ tiền'), true, 'hồi sinh thiếu tiền: xác nhận mua thử có nhãn');
    await page.waitForFunction(() => window.__acc === 2);
    eq(await page.evaluate(() => [window.gems, window.__acc, window.grants.at(-1)]), [95, 2, 'gems_s'], 'hồi sinh thiếu tiền: mua gems_s (+100), trừ 5, hồi sinh');
    // từ chối
    await page.evaluate(() => { window.gems = 0; FS.offerRevive({ costHard: 5, onAccept: () => window.__acc++, onDecline: () => window.__dec++ }); });
    await page.click('.fs-revive .fs-btn--link');
    eq(await page.evaluate(() => [window.__acc, window.__dec]), [2, 1], 'hồi sinh: bấm Thôi gọi onDecline');
    await page.waitForFunction(() => !document.querySelector('.fs-ov'));

    // quảng cáo: trần 2/ngày
    const watch = async () => {
      await page.evaluate(() => FS.rewardedAd({ reason: 't', onReward: () => (window.rewards.push(1)) }));
      await page.waitForSelector('.fs-ad .fs-btn--buy:not([disabled])', { timeout: 4000 });
      await page.click('.fs-ad .fs-btn--buy');
    };
    await watch(); await watch();
    const third = await page.evaluate(() => FS.rewardedAd({ reason: 't', onReward: () => window.rewards.push(1) }));
    eq([third, await page.evaluate(() => window.rewards.length)], [false, 2], 'quảng cáo thưởng: trần 2/ngày, lần 3 bị chặn');

    // mua bỏ quảng cáo qua shop => vé bỏ qua
    await page.evaluate(() => FS.openShop('featured'));
    await page.waitForSelector('.fs-shop .fs-tab');
    eq(await page.evaluate(() => [...document.querySelectorAll('.fs-tab')].map((b) => b.textContent)), ['Nổi bật', 'Kim cương', 'Thẻ'], 'shop có 3 tab Nổi bật / Kim cương / Thẻ');
    const noAds = await page.evaluateHandle(() => [...document.querySelectorAll('.fs-card')].find((c) => c.textContent.includes('Bỏ quảng cáo')));
    await (await noAds.asElement()).$('.fs-btn--buy').then((b) => b.click());
    await page.click('.fs-confirm .fs-btn--confirm');
    await page.waitForFunction(() => window.grants.at(-1) === 'no_ads', null, { timeout: 4000 });
    await page.evaluate(() => { document.querySelectorAll('.fs-ov').forEach((n) => n.remove()); });
    const ticket = await page.evaluate(() => { let got = null; const ok = FS.rewardedAd({ reason: 't', onReward: (r) => (got = r.skipTicket) }); return [ok, got]; });
    eq(ticket, [true, true], 'có "bỏ quảng cáo": thưởng ngay bằng vé bỏ qua, qua cả trần');

    // số liệu
    const s = await page.evaluate(() => FS.summary());
    eq(s.offers.starter_out, { shown: 1, clicked: 1, bought: 1 }, 'stats: starter_out hiện 1, bấm 1, mua 1');
    eq([s.wins, s.fails, s.sessions], [1, 0, 2], 'stats: 1 thắng, 0 thua, 2 phiên');
    eq([s.ads.watched, s.ads.capped, s.ads.skipTickets], [2, 1, 1], 'stats: quảng cáo xem 2, bị trần 1, vé 1');
    eq(await page.evaluate(() => FS.stats().filter((e) => e.name === 'purchase').length), 3, 'stats: 3 lần mua (starter, gems_s, no_ads)');
    await page.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d); FS.renderStats(d); });
    eq(await page.evaluate(() => document.querySelector('.fs-stats').textContent.includes('starter_out')), true, 'renderStats vẽ dòng starter_out');
    await page.screenshot({ path: path.join(process.env.TEMP || '.', 'fake-shop-stats.png') });
    eq(errors, [], 'không có lỗi JS trong trang');
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(fails.length ? `\n${fails.length} FAIL` : '\ntất cả ok');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
