// Luồng phụ dò món: đánh thử từng món trên đúng bàn của người chơi, chia đều các món mỗi vòng để lúc nào dừng cũng công bằng.
import { fight, seedOf } from './odds.js';
let job = null; const ch = new MessageChannel(), next = () => ch.port2.postMessage(0);
ch.port1.onmessage = () => { const j = job; if (!j) return; const s = seedOf(j.base, 9000 + j.k); for (let i = 0; i < j.l.length; i++) if (j.l[i] && fight(j.l[i].me, j.l[i].foe, s)) j.w[i]++; j.k++; postMessage({ id: j.id, k: j.k, w: j.w, end: j.k >= j.K }); if (j.k >= j.K) job = null; else next(); };
onmessage = ({ data }) => { const idle = !job; job = { ...data, k: 0, w: data.l.map(() => 0) }; if (idle) next(); };
