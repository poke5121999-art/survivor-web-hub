// M8 audio: renders the music kit and the reverb impulses off the main thread (client/music-dsp.js). Messages in:
// { keys: [...], sr } (sr: the AudioContext's rate, for the impulse responses); out: one { key, sr, data, ms } per key,
// the channel buffers transferred (not copied), then { done: true } when the queue is empty.
import { job } from './music-dsp.js?v=20261214c';
const queue = []; let sr = 48000, busy = false;
function pump() {
  if (!queue.length) { busy = false; postMessage({ done: true }); return; }
  busy = true; const key = queue.shift(), t0 = performance.now();
  try { const r = job(key, sr); postMessage({ key: r.key, sr: r.sr, data: r.data, ms: +(performance.now() - t0).toFixed(1) }, r.data.map(d => d.buffer)); }
  catch (e) { postMessage({ key, error: String(e && e.message || e) }); }
  setTimeout(pump, 0);   // one key per task: a new request can jump the queue between two keys
}
onmessage = e => {
  const m = e.data; if (m.sr) sr = m.sr;
  if (m.front) for (let i = m.keys.length - 1; i >= 0; i--) { const j = queue.indexOf(m.keys[i]); if (j >= 0) queue.splice(j, 1); queue.unshift(m.keys[i]); }
  else for (const k of m.keys) if (!queue.includes(k)) queue.push(k);
  if (!busy) pump();
};
