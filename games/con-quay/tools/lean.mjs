// node tools/lean.mjs [id,id...] [seed,seed...] [json=<tệp>] : chạy trận thật trong trang battle.html, ghi mỗi khung độ nghiêng của trục SO VỚI MẶT SÀN dưới mũi (độ), tách lúc đánh, lúc hết sức quay, lúc lật.
import { serve, launch } from './shoot.mjs'; import fs from 'node:fs';
const A = process.argv.slice(2), P = A.filter((x) => !x.includes('=')), ids = (P[0] || 'banh-bao,vit-vang,ga-choi,gau-bong,keo-mut,nho-tim,lat-dat,nhim').split(','), seeds = (P[1] || '1,2').split(','), js = A.find((x) => x.startsWith('json='))?.slice(5);
const { s, base } = await serve(), b = await launch(), kill = setTimeout(() => process.exit(2), 100000), all = [], out = [];
for (const id of ids) for (const seed of seeds) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.error('LỖI TRANG', e.message));
  await p.goto(`${base}tools/battle.html?a=chu-tuoc&stage=early&rival=${id}&seed=${seed}&q=low&arena=market&gpu=lite&t=0`); await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
  const r = await p.evaluate(async () => { const { slopeAt } = await import('../js/sim/physics.js'), W = 7.5, o = []; for (let i = 0; i < 60 * 40 && window.V.phase === 'fight'; i++) { V.frame(1 / 60, false); for (const s of V.S) { if (s.gone || !s.visible) continue; const c = V.cur[s.side], r = Math.hypot(c[0], c[1]) || 1e-4, sl = slopeAt(Math.min(r, 1)), a = s.axis, l = Math.hypot(sl, 1), dot = (a.x * -c[0] / r * sl + a.y + a.z * -c[1] / r * sl) / l; o.push([s.side, +(Math.acos(Math.min(1, dot)) * 57.2958).toFixed(1), 0, s.tum && s.tum.t > 0 ? 1 : 0, +(r).toFixed(2)]); } } return { o, res: V.match.result && { how: V.match.result.how, win: V.match.result.win, time: V.match.result.time } }; });
  const f = r.o.filter((x) => x[0] === 1 && !x[3]).map((x) => x[1]).sort((x, y) => x - y), at = (k) => f[Math.floor((f.length - 1) * k)]; all.push(...f); out.push({ id, seed, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1), n: f.length, ...r.res }); console.log(JSON.stringify(out[out.length - 1])); await p.close();
}
all.sort((x, y) => x - y); console.log('cả thảy', all.length, 'khung: p50', all[all.length >> 1], 'p95', all[Math.floor(all.length * 0.95)], 'p99', all[Math.floor(all.length * 0.99)], 'max', all[all.length - 1]);
if (js) fs.writeFileSync(js, JSON.stringify(out)); clearTimeout(kill); await b.close(); s.close();
