// Copy the web game into desktop/app, without anything that only exists on the hub (login gate, hub favicon,
// hub capture button position, PWA manifest). Fails if a hub reference survives, so a changed index.html cannot slip through.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.join(here, '..'), out = path.join(here, 'app');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const d of ['css', 'js', 'art', 'audio', 'fonts', 'vendor']) fs.cpSync(path.join(game, d), path.join(out, d), { recursive: true });
const html = fs.readFileSync(path.join(game, 'index.html'), 'utf8').split('\n')
  .filter((l) => !/game-gate\.js|hub\.capture\.pos|rel="icon"|rel="manifest"/.test(l)).join('\n');
if (/\.\.\/\.\.\/|game-gate|hub\./.test(html)) throw new Error('a hub reference is still in index.html');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('desktop/app ready');
