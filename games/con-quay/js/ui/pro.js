// Pro Build ở màn chờ: chọn hai build đã ráp tối đa rồi xem đấu. Dữ liệu do tools/pro.mjs tìm (js/data/pro.js).
import { PRO, PRO_WR } from '../data/pro.js';
import { BUILD } from '../data/combos.js';
import { BEASTS } from '../data/beasts.js';
import { wheel, esc } from './widgets.js';

let pick = [0, 1], side = 0;
const el = (p) => BUILD[p.build]?.el || BEASTS[p.spec.core].el;
/** Số trận thắng trên 100 của build i khi gặp build j, đo sẵn. */
const odds = (i, j) => PRO_WR[i]?.[j] ?? 50;

export function showPro(root) {
  const top = root.querySelector('.pro__list')?.scrollTop || 0, w = odds(pick[0], pick[1]);
  const S = (k) => { const p = PRO[pick[k]], b = BUILD[p.build]; return `<button class="pro__side el-${el(p)} ${side === k ? 'on' : ''}" data-side-pick="${k}">${wheel(p.spec)}<h3>${esc(b.name)}</h3><small>${esc(b.text)}</small></button>`; };
  root.innerHTML = `<div class="pro"><header><h2>Pro Build</h2><button class="btn btn--sm" data-t="title">Đóng</button></header>
    <div class="pro__duel">${S(0)}<div class="pro__vs">VS<small>${w}% : ${100 - w}%</small></div>${S(1)}</div>
    <div class="pro__list">${PRO.map((p, i) => `<button class="pro__b el-${el(p)} ${i === pick[0] ? 'a' : ''} ${i === pick[1] ? 'b' : ''}" data-pro="${i}"><b>${esc(BUILD[p.build].name)}</b><small>${esc(BEASTS[p.spec.core].name)}, thắng ${p.wr}%</small></button>`).join('')}</div>
    <div class="row"><button class="btn" data-pro-act="rand">Bốc cặp bất kỳ</button><button class="btn btn--big btn--fight" data-pro-act="go">Xem đấu!</button></div></div>`;
  root.querySelector('.pro__list').scrollTop = top;
}

export function proClick(e, root, watch) {
  const t = e.target.closest('[data-side-pick],[data-pro],[data-pro-act]'); if (!t) return false;
  if (t.dataset.sidePick != null) side = +t.dataset.sidePick;
  else if (t.dataset.pro != null) { pick[side] = +t.dataset.pro; side = 1 - side; }
  else if (t.dataset.proAct === 'rand') { const a = Math.floor(Math.random() * PRO.length); let b; do b = Math.floor(Math.random() * PRO.length); while (b === a && PRO.length > 1); pick = [a, b]; }
  else {
    const l = ['thang', 'nghieng', 'bo'], st = () => l[Math.floor(Math.random() * 3)], S = (k) => { const p = PRO[pick[k]]; return { ...structuredClone(p.spec), name: BUILD[p.build].name + (k && pick[0] === pick[1] ? ' (gương)' : ''), stance: st() }; };
    watch(S(0), S(1)); return true;
  }
  showPro(root); return true;
}
