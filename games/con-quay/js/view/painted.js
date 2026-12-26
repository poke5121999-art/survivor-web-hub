// Gọi luồng phụ tính ảnh. Mỗi lời hứa trả ảnh, hoặc null khi máy không có luồng phụ hay OffscreenCanvas: chỗ gọi tự làm trên trang như cũ.
let job = null;
/** n: cỡ ảnh lòng chảo và mặt đường (0: không cần). Gọi lần đầu ở js/early.js. */
export function painted(n = 0) {
  if (job) return job; const box = {}, K = ['noise', 'wok', 'atlas', 'cells'], end = () => { for (const k of K) box[k](null); }; job = {}; for (const k of K) job[k] = new Promise((ok) => { box[k] = ok; });
  try { if (typeof OffscreenCanvas === 'undefined') throw 0; const w = new Worker(new URL('./paint-worker.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module', name: String(n) }); w.onmessage = ({ data }) => box[data.k](data); if (!n) { box.noise(null); box.wok(null); } w.onerror = end; setTimeout(end, 8000); } catch { end(); }
  return job;
}
