// Lưu/tải tiến trình (localStorage). Chỉ lưu phần cần thiết; khách và hố gắp dựng lại khi vào.
const KEY = 'tmg-save-v1';
const FIELDS = ['v', 'seed', 'rngN', 't', 'cash', 'gems', 'tickets', 'earned', 'area', 'padsDone', 'padPaid', 'machines', 'counterPile', 'snackPile', 'tray', 'up', 'workers',
  'boostLeft', 'passUntil', 'golden', 'vipOwned', 'daily', 'sessions', 'lastSeen', 'lastDay', 'flags', 'stats', 'mood', 'born', 'album', 'albumClaimed', 'branches', 'passFree', 'passPopups'];
export function serialize(S) {
  const o = {}; for (const k of FIELDS) o[k] = S[k];
  o.carry = S.p.carry.slice(); o.px = S.p.x; o.pz = S.p.z;
  o.workers = S.workers.map(w => ({ id: w.id, role: w.role, lvl: w.lvl, vip: w.vip, x: w.home.x, z: w.home.z }));
  o.machines = S.machines.map(m => ({ id: m.id, slot: m.slot, type: m.type, stock: m.stock.slice(), pile: m.pile, skin: m.skin || '' }));
  o.savedAt = Date.now();
  return o;
}
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
export function store(S) { try { localStorage.setItem(KEY, JSON.stringify(serialize(S))); } catch (e) { /* đầy bộ nhớ */ } }
export function wipe() { try { localStorage.removeItem(KEY); } catch (e) { /* bỏ qua */ } }
// Dựng lại state cho createSim từ bản lưu
export function hydrate(o) {
  const s = Object.assign({}, o);
  s.p = { x: o.px ?? 0, z: o.pz ?? 4.7, carry: o.carry || [] };
  s.workers = (o.workers || []).map(w => ({ id: w.id, role: w.role, lvl: w.lvl, vip: w.vip, x: w.x, z: w.z, st: 'idle', t: 0, carry: [], path: [], target: null, home: { x: w.x, z: w.z } }));
  return s;
}
