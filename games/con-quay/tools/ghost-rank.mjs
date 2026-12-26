// node tools/ghost-rank.mjs : cho 16 bàn bóng của mỗi ngày đấu vòng tròn, ghi sức p (0..1, phần trận thắng) vào data/ghosts.js. Chạy lại sau mỗi lần sinh bóng.
import fs from 'node:fs'; import { GHOSTS } from '../js/data/ghosts.js'; import { runMatch } from '../js/sim/match.js';
const GF = new URL('../js/data/ghosts.js', import.meta.url), head = fs.readFileSync(GF, 'utf8').split("\n")[0].trim().replace(/ p là sức.*$/, '');
for (const [d, G] of GHOSTS.entries()) {
  const w = G.map(() => 0); for (let i = 0; i < G.length; i++) for (let j = 0; j < G.length; j++) if (i !== j) { const r = runMatch({ ...structuredClone(G[i]), name: 'a' }, { ...structuredClone(G[j]), name: 'b' }, 1000 * d + i * 16 + j); if (r.win === 0) w[i]++; else if (r.win === 1) w[j]++; }
  G.forEach((g, i) => { g.p = +(w[i] / (2 * (G.length - 1))).toFixed(2); }); G.sort((a, b) => a.p - b.p); console.log('ngày', d + 1, G.map((g) => g.p).join(' '));
}
fs.writeFileSync(GF, `${head} p là sức của bàn so với các bàn cùng ngày (tools/ghost-rank.mjs).\nexport const GHOSTS = ${JSON.stringify(GHOSTS)};\n`);
