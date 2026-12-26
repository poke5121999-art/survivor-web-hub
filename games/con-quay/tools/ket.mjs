// node tools/ket.mjs [đường tới first.js] : vòng đã đầy, mọi món đưa ra đều là món ghép thì chọn vẫn phải được (lỗi kẹt ở rev 20261226a)
import { readFileSync } from 'node:fs'; import { LRun } from '../js/run/lrun.js';
const src = readFileSync(process.argv[2] || new URL('../js/ui/first.js', import.meta.url), 'utf8'), m = src.match(/\n  async where\(p, it\) \{(.*)\}\s*\r?\n/), where = new (Object.getPrototypeOf(async function () {}).constructor)('p', 'it', m[1]);
let ok = 0, bad = 0; for (let k = 1; k <= 60; k++) { const run = LRun.start('chu-tuoc', k, 1), ids = []; for (const id of LRun.pool(1)) { if (!run.free.length) break; if (ids.includes(id) || run.s.ring.some((x) => x.id === id)) continue; ids.push(id); run.s.ring.push({ ...run.item(id, 0), at: run.free[0] }); }
  run.s.n = 3; const it = run.item(ids[k % ids.length], 0); run.s.phase = { kind: 'parts', opts: [it, run.item(ids[(k + 1) % ids.length], 0)] }; if (run.free.length || !run.heir(it)) { console.log('chưa dựng đúng ca', run.free, !!run.heir(it)); process.exit(2); }
  const at = await where.call({ run, dropAt: null, place: async () => null }, {}, it), r = at == null ? null : run.pick(0, at); r?.ok && r.merged !== undefined || r?.ok ? ok++ : bad++; }
console.log('ghép khi vòng đầy: được', ok, 'kẹt', bad); process.exit(bad ? 1 : 0);
