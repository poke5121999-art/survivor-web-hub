// node tools/thumb.mjs [giây sau khi chiêu cuối bắt đầu=1.5] [a] [b] — ảnh thẻ hub 640x360 chụp từ trận thật.
import { serve, launch, ROOT } from './shoot.mjs'; import path from 'node:path';
const at = (process.argv[2] || '1.35,1.8,3.1,3.4').split(',').map(Number), a = process.argv[3] || 'chu-tuoc', b = process.argv[4] || 'thanh-long', kill = setTimeout(() => process.exit(2), 100000);
const { s, base } = await serve(), br = await launch(), p = await br.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('LỖI', e.message));
await p.goto(`${base}tools/battle.html?a=${a}&b=${b}&stage=mid&seed=4&q=high&ev=1ult`); await p.waitForFunction(() => window.READY, null, { timeout: 60000 }); console.log(JSON.stringify(await p.evaluate(() => window.INFO)));
await p.screenshot({ path: 'D:/con-quay-ref/shots/thumb-0.png' }); clearTimeout(kill); await br.close(); s.close();
