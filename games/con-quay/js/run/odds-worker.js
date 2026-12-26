// Luồng phụ của Kèo: nhận một cặp, đánh thử từng lát 4 trận, sau mỗi lát báo số trận thắng. Có câu hỏi mới thì bỏ câu cũ.
import { fight, seedOf } from './odds.js';
let job = null, busy = false; const ch = new MessageChannel(), next = () => ch.port2.postMessage(0);
ch.port1.onmessage = () => { const j = job; if (!j) { busy = false; return; } for (let k = 0; k < 4 && j.i < j.to; k++, j.i++) { const s = seedOf(j.base, j.i); if (s !== j.not) { j.n++; if (fight(j.me, j.foe, s)) j.w++; } } postMessage({ id: j.id, w: j.w, n: j.n, i: j.i }); if (j.i >= j.to) job = null; next(); };
onmessage = ({ data }) => { job = data; if (!busy) { busy = true; next(); } };
