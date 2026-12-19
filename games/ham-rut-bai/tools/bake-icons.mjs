// Dựng icon kỹ năng / phần thưởng / quái / anh hùng bằng cách chụp chính model 3D (KayKit, CC0) trong Chrome.
// Chạy: node tools/bake-icons.mjs   (cần PW_EXE hoặc Chrome hệ thống; playwright-core ở ~/.cache/pw-node)
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..', '..'), OUT = path.join(HERE, '..', 'icons');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || path.join(process.env.HOME || process.env.USERPROFILE, '.cache/pw-node/node_modules/playwright-core'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, s) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': T[path.extname(p)] || 'application/octet-stream' }); s.end(b); } }); }).listen(8197);
const itemJobs = [
  ['multishot', 'weapon/arrow_bundle'], ['ricochet', 'weapon/shield_spikes_color'], ['orbit', 'weapon/dagger'], ['pierce', 'weapon/arrow'], ['rapid', 'weapon/quiver'], ['power', 'weapon/sword_2handed_color'],
  ['crit', 'weapon/axe_2handed'], ['burn', 'dungeon/torch_lit'], ['frost', 'weapon/spellbook_open'], ['vampire', 'weapon/mug_full'], ['vitality', 'dungeon/bottle_B_green'], ['boots', 'weapon/smokebomb'],
  ['explosive', 'dungeon/barrel_small'], ['backshot', 'weapon/crossbow_1handed'], ['chain', 'weapon/wand'],
  ['r-gold', 'dungeon/coin_stack_medium'], ['r-chest', 'dungeon/chest'], ['r-heal', 'dungeon/bottle_A_green'], ['r-skill', 'weapon/spellbook_closed'], ['r-key', 'dungeon/key'], ['r-chest-gold', 'dungeon/chest_gold'],
  ['g-weapon', 'weapon/sword_1handed'], ['g-armor', 'weapon/shield_badge_color'], ['g-charm', 'weapon/spellbook_closed'], ['coin', 'dungeon/coin_stack_small'],
].map(([name, id]) => ({ kind: 'item', name, id, rot: id.includes('arrow') || id.includes('dagger') || id.includes('sword') || id.includes('axe') || id.includes('wand') || id.includes('torch') ? [0.2, -0.5, -0.8] : null }));
const charJobs = [['e-minion', 'enemy/Skeleton_Minion'], ['e-warrior', 'enemy/Skeleton_Warrior'], ['e-rogue', 'enemy/Skeleton_Rogue'], ['e-mage', 'enemy/Skeleton_Mage'], ['e-boss', 'enemy/Skeleton_Warrior'],
  ['h-Rogue', 'hero/Rogue'], ['h-Rogue_Hooded', 'hero/Rogue_Hooded'], ['h-Mage', 'hero/Mage'], ['h-Knight', 'hero/Knight'], ['h-Barbarian', 'hero/Barbarian']].map(([name, id]) => ({ kind: 'char', name, id, anim: 'Idle' }));
const browser = await chromium.launch({ executablePath: process.env.PW_EXE || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('lỗi trang:', e.message));
  await page.goto('http://localhost:8197/games/ham-rut-bai/tools/bake.html');
  await page.waitForFunction(() => window.ready);
  const res = await page.evaluate(j => window.bake(j), itemJobs.concat(charJobs));
  fs.mkdirSync(OUT, { recursive: true });
  for (const [n, d] of Object.entries(res)) fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.from(d.split(',')[1], 'base64'));
  console.log('icon:', Object.keys(res).length);
} finally { await browser.close(); srv.close(); }
