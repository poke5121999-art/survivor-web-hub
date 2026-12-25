// Giải nghĩa từ lạ ngay dưới câu của món, chỉ trong vài lần đầu gặp từ đó. Quen rồi thì thôi, để hộp ngắn lại.
import { termsIn } from '../data/terms.js';
const KEY = 'conquay.words', TIMES = 3; let seen = null;
const load = () => { if (!seen) try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { seen = {}; } return seen; };
/** Một từ người chơi chưa quen trong câu, kèm nghĩa ngắn. Không có thì trả chuỗi rỗng. */
export function gloss(text) {
  const s = load(), t = termsIn(text, 9).find(([, n]) => (s[n] || 0) < TIMES); if (!t) return '';
  s[t[1]] = (s[t[1]] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* không lưu được thì lần sau lại nhắc */ }
  return `<p class="gloss"><b>${t[1]}:</b> ${t[3]}</p>`;
}
