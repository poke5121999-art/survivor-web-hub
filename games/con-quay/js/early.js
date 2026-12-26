// Chạy trước main.js: main.js phải đợi hơn trăm tệp về đủ mới chạy được dòng đầu, còn màn đấu chỉ cần chừng hai phần ba số đó.
// Người đang ở giải nhỏ vào là ra sân ngay, nên dựng máy vẽ và sân luôn trong lúc phần còn lại còn đang tải. Người ở màn chính thì không làm gì.
import { ARENA } from './run/league.js';
import { painted } from './view/painted.js';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
export function guessQuality() { const m = navigator.deviceMemory || 4, c = navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches; return touch ? (m >= 6 && c >= 8 ? 'mid' : 'low') : c >= 8 ? 'high' : 'mid'; }
export const quality = () => { const q = localStorage.getItem('conquay.quality') || 'auto'; return q === 'auto' ? guessQuality() : q; };
/** Sân sắp ra, hoặc null nếu lần mở này không vào thẳng trận. Chỉ đoán: đoán sai thì load() dựng lại đúng sân. */
function next() { const meta = read('conquay.meta'), s = read('conquay.run'), live = s.v === 1 && s.phase && s.phase.kind !== 'over'; if (live && !s.lg) return null; const lg = live ? s.lg : meta.league ?? ((meta.runs || 0) >= 3 ? 5 : 1); return lg === 1 || (lg === 2 && live) /* chưa ra mắt linh thú cũng dựng trước: màn ra mắt nạp luôn trận đầu */ ? (live && s.phase.kind !== 'fight' ? null : ARENA[lg]) : null; }
export const early = { view: null };
/** Hành Trình (ui/road.js) mở ở sân đình đêm; ?leagues: các giải cũ. */
const ROAD = !window.CQ_LEAGUES && !new URLSearchParams(location.search).has('classic'), at = ROAD ? ARENA[4] : next(), q = quality(), canvas = document.getElementById('battle');
if (at && q !== 'low' && canvas) {
  painted(ROAD || at === 'chao' ? 1024 : 0); /* chảo của chương 1 cũng tính trước ở luồng phụ */ early.view = import('./view/battle.js').then(async ({ BattleView, prepareFast, wokReady }) => { await prepareFast(); const v = new BattleView(canvas, { quality: q, fast: true, reduce: localStorage.getItem('conquay.reduce') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches }); v.resize(innerWidth, innerHeight, { top: Math.min(44, innerHeight * 0.1), right: 0, bottom: 0, left: 0 }); (at === 'chao' ? wokReady() : Promise.resolve()).then(() => (v.asked ? 0 : v.warm(at))).catch((e) => console.warn('dựng sân sớm', e)); /* trận đã hỏi tới trước thì load() tự lo sân */ return v; });
  early.view.catch(() => {}); // rớt mạng: main.js thử lại
}
