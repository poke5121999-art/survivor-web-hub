// Món của các giải nhỏ nói bằng động từ: một hình, một chữ, một con số là đúng việc món đó làm. Chữ nằm ở words.js (khoá v_<động từ>, l_<mối nối>).
// Hai món kề nhau mà hợp nhau thì nối thành một mối: cả hai mạnh thêm LINK_K. Chỉ có ở giải nhỏ (spec.links); trò chơi đầy đủ có luật kề riêng trong từng món.
import { PART, val } from './parts.js';
/** món: [động từ, cách tính số]. */
const V = {
  'nanh-than': ['burn', (v) => v.dmg + v.burn], 'ot-hiem': ['burn', (v) => v.burn], 'ran-luc': ['poison', (v) => v.dmg + v.p], 'ong-tiem': ['poison', (v) => v.p],
  'keo-deo': ['shield', (v) => v.sh], 'coc-ngam-tien': ['shield', (v) => v.sh], 'cuc-gach-xep-hang': ['shield', (v) => v.sh], 'mong-ho': ['cut', (v) => v.dmg * 3], 'meo-mun': ['cut', (v) => v.dmg], 'dao-xung': ['cut', (v) => v.dmg],
  'oc-long': ['ram', (v) => v.dmg], 'bua-dap-da': ['ram', (v) => v.dmg], 'que-kem': ['freeze', (v) => v.s], 'vot-muoi': ['zap', (v) => v.dmg], 'kim-thu-loi': ['zap', (v) => v.dmg],
};
/** Biểu tượng của từng động từ, lấy trong bộ TOKENS (ui/brief.js). */
export const ICON_OF = { burn: 'burn', poison: 'poison', shield: 'shield', cut: 'dmg', ram: 'heavy', freeze: 'freeze', zap: 'charge' };
export const verbOf = (id) => V[id]?.[0] || null;
/** Cân sức từng món ở giải nhỏ (nhân chồng lên TUNE, nên đổi TUNE của món nào thì chia lại ở đây), đo bằng tools/types.mjs. Vào thẳng trận (sim/match.js, cả hai bên) và vào con số trên thẻ. */
export const VERB_K = { 'nanh-than': 0.759, 'ot-hiem': 3.6, 'ran-luc': 0.8, 'ong-tiem': 0.75, 'keo-deo': 1.4, 'coc-ngam-tien': 1.05, 'cuc-gach-xep-hang': 0.95, 'mong-ho': 1.01, 'meo-mun': 1.271, 'dao-xung': 2.381, 'oc-long': 0.52, 'bua-dap-da': 1.063, 'que-kem': 1.996, 'vot-muoi': 1.118, 'kim-thu-loi': 3.214 };
/** Hệ số của một món: riêng của nó nếu có, không thì của động từ. */
export const kOf = (id) => VERB_K[id] || VERB_K[V[id]?.[0]] || 1;
/** Con số in trên thẻ. */
export const verbNum = (it) => { const f = V[it.id]?.[1], n = f ? f(val(PART[it.id], it.tier || 0)) * kOf(it.id) : 0; return n < 3 ? Math.round(n * 10) / 10 : Math.round(n); };
const PAIR = { 'cut+shield': 'thorn', 'ram+shield': 'thorn', 'burn+poison': 'fume', 'freeze+ram': 'crack' };
/** Hai động từ đứng cạnh nhau thành mối gì; null là không hợp. Cùng động từ thì luôn hợp. */
export const linkOf = (a, b) => (!a || !b ? null : a === b ? 'same_' + a : PAIR[[a, b].sort().join('+')] || null);
export const LINK_K = 0.35;
/** Mọi mối trên vòng: [{ a, b, k }], a và b là cung, b đứng liền sau a. */
export function linksOf(ring) { const l = []; for (const x of ring || []) { const n = (x.at + PART[x.id].size) % 6, y = ring.find((q) => q.at === n); if (!y || y === x) continue; const k = linkOf(verbOf(x.id), verbOf(y.id)); if (k) l.push({ a: x.at, b: y.at, k }); } return l; }
/** Kiểu kết liễu: khoá vỡ thì theo cú cuối cùng, còn lại theo cách thua. */
export const endOf = (e) => (e.how !== 'burst' ? e.how : { burn: 'burn', poison: 'poison', ult: 'ult' }[e.by] || { burn: 'burn', poison: 'poison', cut: 'cut', ram: 'ram' }[verbOf(e.by)] || (e.by === 'core' || e.by === 'rival' ? 'ram' : 'ult'));
