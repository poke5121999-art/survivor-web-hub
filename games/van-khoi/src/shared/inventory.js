// Inventory rules shared by the server (authoritative) and the client (prediction, previews). A stack is
// { id, n, d? } where d holds per-item data (durability, rarity and rolled stats for gear).
import { ITEMS, ITEM, RECIPES, TAGS, SLOTS } from './data/items.js?v=20261212j';

export const INV_SIZE = 36;                 // 0..8 hotbar, 9..35 main
export const maxStack = id => (ITEMS[id] ? ITEMS[id].stack : 99);
const same = (a, b) => a && b && a.id === b.id && !a.d && !b.d;

export function newInventory() { return { slots: new Array(INV_SIZE).fill(null), equip: Object.fromEntries(SLOTS.map(s => [s, null])) }; }

// put n of id into the inventory (hotbar first, then main); returns what did not fit
export function addItem(inv, id, n = 1, d) {
  const S = inv.slots, mx = maxStack(id);
  if (!d) for (let i = 0; i < S.length && n > 0; i++) if (S[i] && S[i].id === id && !S[i].d && S[i].n < mx) { const k = Math.min(n, mx - S[i].n); S[i].n += k; n -= k; }
  for (let i = 0; i < S.length && n > 0; i++) if (!S[i]) { const k = Math.min(n, mx); S[i] = d ? { id, n: k, d: structuredClone(d) } : { id, n: k }; n -= k; }
  return n;
}
export function countItem(inv, test) { let c = 0; for (const s of inv.slots) if (s && test(s.id)) c += s.n; return c; }
export function removeItem(inv, test, n) {
  for (let i = inv.slots.length - 1; i >= 0 && n > 0; i--) { const s = inv.slots[i]; if (!s || !test(s.id)) continue; const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) inv.slots[i] = null; }
  return n === 0;
}

// Click semantics on one slot array with a cursor stack, like the genre: left = pick up / put down / merge / swap,
// right = pick half / put one. Returns the new cursor. `accept(stack)` can refuse a stack (equip slots, output slots).
export function clickSlot(arr, i, cursor, button, accept = () => true) {
  const s = arr[i];
  if (button === 0) {
    if (!cursor) { arr[i] = null; return s; }
    if (!accept(cursor)) return cursor;
    if (!s) { arr[i] = cursor; return null; }
    if (same(s, cursor)) { const k = Math.min(cursor.n, maxStack(s.id) - s.n); s.n += k; cursor.n -= k; return cursor.n ? cursor : null; }
    arr[i] = cursor; return s;
  }
  if (!cursor) { if (!s) return null; const h = Math.ceil(s.n / 2); s.n -= h; if (!s.n) arr[i] = null; return { ...s, n: h }; }
  if (!accept(cursor)) return cursor;
  if (!s) { arr[i] = { ...cursor, n: 1 }; cursor.n--; return cursor.n ? cursor : null; }
  if (same(s, cursor) && s.n < maxStack(s.id)) { s.n++; cursor.n--; return cursor.n ? cursor : null; }
  return cursor;
}

// --- crafting ------------------------------------------------------------------------------------------------------
const tagOf = key => key.startsWith('#') ? TAGS[key.slice(1)].map(k => ITEM[k]) : [ITEM[key]];
export function keyMatches(key, id) { return tagOf(key).includes(id); }
// grid: array of item ids or 0, size w*w (w = 2 hand, 3 table). Returns { recipe } or null.
export function matchRecipe(grid, w, station = 'table') {
  let x0 = w, y0 = w, x1 = -1, y1 = -1;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (grid[y * w + x]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
  for (const r of RECIPES) {
    if (r.station === 'table' && w < 3) continue;
    if (r.station === 'blueprint_table' && station !== 'blueprint_table') continue;
    const rh = r.grid.length, rw = Math.max(...r.grid.map(l => l.length));
    if (rw !== gw || rh !== gh) continue;
    for (const mirror of [false, true]) {
      let ok = true;
      for (let y = 0; y < rh && ok; y++) for (let x = 0; x < rw && ok; x++) {
        const ch = (r.grid[y][mirror ? rw - 1 - x : x] || ' '), id = grid[(y0 + y) * w + x0 + x];
        ok = ch === ' ' ? !id : !!id && keyMatches(r.keys[ch], id);
      }
      if (ok) return r;
    }
  }
  return null;
}

// --- gear rarity and rolls (Addendum 4, WORLDS §6) ------------------------------------------------------------------
export const RARITY = [
  { key: 'thuong', vi: 'Thường', color: '#c8c8c8', w: 600, rolls: 0 }, { key: 'tot', vi: 'Tốt', color: '#4cd964', w: 250, rolls: 1 },
  { key: 'hiem', vi: 'Hiếm', color: '#3b9cff', w: 100, rolls: 2 }, { key: 'quy', vi: 'Quý', color: '#b05cff', w: 40, rolls: 3 },
  { key: 'huyen', vi: 'Huyền Thoại', color: '#ff9a1f', w: 9, rolls: 4 }, { key: 'ky', vi: 'Kỷ Vật', color: '#ffe27a', w: 1, rolls: 5 },
];
export const STAT_VI = { def: 'Thủ', hp: 'Máu', atk: 'Công', speed: 'Tốc chạy', luck: 'May mắn', crit: 'Chí mạng %', regen: 'Hồi máu', block: 'Đỡ đòn' };
const ROLL_POOL = [['hp', 4, 12], ['atk', 1, 3], ['def', 1, 3], ['crit', 1, 4], ['regen', 1, 2], ['luck', 1, 4]];
// rnd() in [0,1); bonus shifts weight toward rarer results (place tier, mob tier, pity)
export function rollGear(rnd, bonus = 0) {
  const ws = RARITY.map((r, i) => r.w * (i ? 1 + bonus * i : 1)), sum = ws.reduce((a, b) => a + b, 0);
  let x = rnd() * sum, r = 0; while (x >= ws[r]) { x -= ws[r]; r++; }
  const rolls = [];
  for (let k = 0; k < RARITY[r].rolls; k++) { const [stat, lo, hi] = ROLL_POOL[Math.floor(rnd() * ROLL_POOL.length)]; rolls.push([stat, lo + Math.floor(rnd() * (hi - lo + 1)) * (1 + r * 0.25) | 0]); }
  return { r, rolls, enh: 0 };
}
// total stats from equipped gear: base * (1 + 0.05 * enh) + rolls, plus set bonuses (2 / 4 pieces of one set)
export function gearStats(equip) {
  const out = { def: 0, hp: 0, atk: 0, speed: 0, luck: 0, crit: 0, regen: 0, block: 0 }, sets = {};
  for (const slot of SLOTS) {
    const s = equip[slot]; if (!s) continue; const g = ITEMS[s.id].gear; if (!g) continue;
    const k = 1 + 0.05 * ((s.d && s.d.enh) || 0);
    for (const [st, v] of Object.entries(g.base)) out[st] += v * k;
    if (s.d && s.d.rolls) for (const [st, v] of s.d.rolls) out[st] += v;
    if (g.set) sets[g.set] = (sets[g.set] || 0) + 1;
  }
  for (const n of Object.values(sets)) { if (n >= 2) out.hp += 10; if (n >= 4) out.def += 3; }
  for (const k in out) out[k] = Math.round(out[k] * 10) / 10;
  return out;
}
export function slotAccepts(slot, stack) {
  const g = stack && ITEMS[stack.id] && ITEMS[stack.id].gear, t = stack && ITEMS[stack.id] && ITEMS[stack.id].tool;
  if (slot === 'main') return !!(t || (g && g.slot === 'main'));
  if (!g) return false;
  return g.slot === slot || (g.slot === 'ring' && (slot === 'ring1' || slot === 'ring2'));
}
