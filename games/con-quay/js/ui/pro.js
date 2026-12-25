// Pro Build ở màn chờ: chọn hai build đã ráp tối đa rồi xem đấu. Dữ liệu do tools/pro.mjs tìm (js/data/pro.js).
import { PRO, PRO_WR } from '../data/pro.js';
import { BUILD } from '../data/combos.js';
import { BEASTS } from '../data/beasts.js';
import { TEAM } from '../data/team.js';
import { wheel, esc, ICON, em } from './widgets.js';

/** Cặp mở màn: hai lối mạnh, khác linh thú, tỉ lệ thắng sát 50 nhất. */
const even = () => { let b = [0, 1], s = 1e9; const n = Math.min(16, PRO.length); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (PRO[i].spec.core !== PRO[j].spec.core) { const v = Math.abs((PRO_WR[i]?.[j] ?? 0) - 50) + (i + j) * 0.4; if (v < s) { s = v; b = [i, j]; } } return b; };
let pick = even(), side = 0;
const el = (p) => BUILD[p.build]?.el || BEASTS[p.spec.core].el;
/** Số trận thắng trên 100 của build i khi gặp build j, đo sẵn. */
const odds = (i, j) => PRO_WR[i]?.[j] ?? 50;

export function showPro(root) {
  const top = root.querySelector('.pro__list')?.scrollTop || 0, w = odds(pick[0], pick[1]);
  const S = (k) => { const p = PRO[pick[k]], b = BUILD[p.build]; return `<button class="pro__side ${side === k ? 'on' : ''}" style="--tm:${TEAM[k]}" data-side-pick="${k}"><em>${k ? 'Bên đỏ' : 'Bên xanh'}</em>${wheel(p.spec)}<h3>${esc(b.name)}</h3><small>${esc(b.text)}</small></button>`; };
  root.innerHTML = `<header class="top"><button class="back" data-t="title" aria-label="Quay lại">${ICON.back}</button><h2>Pro Build</h2></header><div class="pro">
    <div class="pro__duel">${S(0)}<div class="pro__vs"><b style="--tm:${TEAM[0]}">${w}%</b>cơ hội<br>thắng<b style="--tm:${TEAM[1]}">${100 - w}%</b></div>${S(1)}</div>
    <div class="pro__list">${PRO.map((p, i) => `<button class="pro__b el-${el(p)} ${i === pick[0] ? 'a' : ''} ${i === pick[1] ? 'b' : ''}" data-pro="${i}"><img class="em" src="${em(el(p))}" alt="" loading="lazy"><b>${esc(BUILD[p.build].name)}</b><small>${esc(BEASTS[p.spec.core].name)}</small><span class="pro__w" aria-label="Thắng ${p.wr}%">${p.wr}%</span></button>`).join('')}</div>
    <div class="row"><button class="btn" data-pro-act="rand">Bốc cặp khác</button><button class="btn btn--go" data-pro-act="go">Xem đấu</button></div></div>`;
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
