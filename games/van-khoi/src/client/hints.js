// The first ten minutes (acceptance M3, improvement 3): a short chain of goals shown at the top left until the
// quest system takes over (M5). Each goal is checked from the bag every second; progress is kept per world.
import { ITEM } from '../shared/data/items.js?v=20261213d';
import { ID } from '../shared/blocks.js?v=20261213d';

const GOALS = [
  { text: 'Chặt cây lấy gỗ (giữ chuột trái vào thân cây)', done: h => h.has(ID.log) || h.has(ID.pine_log) || h.has(ID.planks) },
  { text: 'Mở túi (E), chế Ván gỗ rồi Bàn Thợ, đặt Bàn Thợ xuống', done: h => h.has(ID.crafting_table) || h.flag('table') },
  { text: 'Ở Bàn Thợ, chế Gậy rồi Cuốc chim gỗ', done: h => h.has(ITEM.pick_wood) || h.has(ITEM.pick_stone) },
  { text: 'Đào đá lấy Đá cuội, chế Cuốc chim đá', done: h => h.has(ITEM.pick_stone) || h.has(ITEM.pick_copper) || h.has(ITEM.pick_iron) },
  { text: 'Chuẩn bị cho đêm: làm Đuốc (than + gậy), về làng hoặc dựng chỗ trú có cửa', done: h => h.has(ID.torch) && h.night() },
  { text: 'Đặt Lò Luyện, nung quặng sắt thành thỏi; Sổ Vạn Vật (B) chỉ cách làm mọi thứ', done: h => h.has(ITEM.iron_ingot) },
];
// the book, the bag, the map, the quest log and every other panel cover the HUD cards: the next-step card and the
// minimap hide meanwhile (acceptance M4 #19). Typing in the chat does not cover anything.
export const coversHud = (overlay, ui) => !!ui || (!!overlay && overlay !== 'chat');
export class Hints {
  constructor(game) { this.g = game; this.key = 'vankhoi.hints.' + game.worldId; this.i = +(localStorage.getItem(this.key) || 0); this.el = null; this.flags = new Set(); }
  start() {
    if (!(this.g.surv && this.g.surv.on) || this.i >= GOALS.length || this.g.qui) return;   // survival has chapter 1 (the 8-step tutorial in the quest tracker): one tracker, not two
    this.el = document.createElement('div'); this.el.id = 'hints';
    this.el.style.cssText = 'position:fixed;zoom:var(--ui,1);left:12px;top:52px;max-width:330px;background:#14110cb8;border-left:3px solid #c9a24a;border-radius:4px;padding:8px 12px;color:#f0e6d0;font:14px system-ui;z-index:4;pointer-events:none;transition:opacity .4s';
    document.body.appendChild(this.el); this.show(); this.timer = setInterval(() => this.check(), 1000);
  }
  setCovered(on) { if (this.el) this.el.style.visibility = on ? 'hidden' : 'visible'; }
  has(id) { const inv = this.g.surv.inv || []; return inv.some(s => s && s.id === id); }
  flag(k) { return this.flags.has(k); }
  night() { const t = this.g.time % 1; return t > 0.68 || t < 0.22; }
  mark(k) { this.flags.add(k); }
  show() { const gl = GOALS[this.i]; if (!gl || !this.el) return; this.el.innerHTML = `<div style="opacity:.7;font-size:12px">Việc tiếp theo · ${this.i + 1}/${GOALS.length}</div>${gl.text}`; }
  check() {
    const gl = GOALS[this.i]; if (!gl) return this.stop();
    if (gl.done(this)) { this.i++; localStorage.setItem(this.key, String(this.i)); if (this.i >= GOALS.length) { this.g.toast('Xong phần làm quen', 'Từ đây tự đi khám phá; Sổ Vạn Vật (B) có cách làm mọi thứ.'); this.stop(); } else this.show(); }
  }
  stop() { clearInterval(this.timer); if (this.el) { this.el.style.opacity = 0; setTimeout(() => this.el && this.el.remove(), 500); } }
}
