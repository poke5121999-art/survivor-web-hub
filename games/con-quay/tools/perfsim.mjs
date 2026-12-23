import { runMatch } from '../js/sim/match.js'; import { synthGhost } from '../js/run/run.js';
for (const d of [1, 6, 12]) { const t = performance.now(); let s = 0; for (let i = 0; i < 40; i++) s += runMatch(synthGhost(d, i), synthGhost(d, i + 99), i).time; console.log('ngày', d, ((performance.now() - t) / 40).toFixed(1), 'ms một trận,', (s / 40).toFixed(1), 'giây trận'); }
