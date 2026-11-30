// Drop 12 (owner override, Mini-Mart style): the STAFF tab of the upgrades screen. One card per slot in three states:
// locked ("opens at Lv N"), hire (price), hired (four upgrade rows, each with its level, value and price). Built in code;
// the robot face icon is drawn once on a canvas. Buying goes through game.staff (co-op guests: a host command).
import { T } from '../sim/i18n.js';
import { Num } from '../sim/economy.js';
import { STAFF } from '../sim/staff.js';

const UI = './art/ui/';
let icon = '';
// a Lóc Cóc CRT head: khaki box, dark screen, two pale-green LED eyes, antenna with an amber tip
export function staffIcon() {
  if (icon) return icon;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  c.strokeStyle = '#2b2a24'; c.lineWidth = 3; c.beginPath(); c.moveTo(32, 16); c.lineTo(32, 5); c.stroke();
  c.fillStyle = '#ffc06b'; c.beginPath(); c.arc(32, 5, 4, 0, 6.283); c.fill();
  c.fillStyle = '#7d7b4c'; rr(6, 15, 52, 40, 9); c.fill(); c.strokeStyle = '#a8996a'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#0a0f13'; rr(12, 21, 40, 28, 6); c.fill();
  c.fillStyle = '#c8ff9a'; for (const x of [24, 40]) { c.beginPath(); c.arc(x, 33, 4.5, 0, 6.283); c.fill(); }
  c.fillRect(25, 41, 14, 2.5);
  return (icon = cv.toDataURL('image/png'));
}
const fmtStat = (k, v) => k === 'rate' ? (1 / v).toFixed(1) + '/s' : k === 'speed' ? v.toFixed(1) + ' m/s' : Num.short(v);
// what the staff tab can buy right now (the tab badge)
export function staffBuyable(g) {
  const s = g.staff, d = g.econ.dollars; let n = 0;
  s.bots.forEach((b, i) => { if (!b.hired) { if (s.unlocked(i) && s.hireCost(i) <= d) n++; } else for (let k = 0; k < 4; k++) if (s.upCost(i, k) <= d) n++; });
  return n;
}
export function staffSig(g) { return g.staff.bots.map((b, i) => (g.staff.unlocked(i) ? 1 : 0) + (b.hired ? 'h' + b.lv.join('') : '-')).join('|') + staffBuyable(g); }
// fill the grid and the info panel of the upgrades screen; after(n) re-renders and plays the buy / deny sound
export function renderStaff(g, grid, info, after, me = 0) {
  const s = g.staff, e = g.econ;
  grid.innerHTML = '';
  s.bots.forEach((b, i) => {
    const card = document.createElement('div'); const open = s.unlocked(i);
    card.className = 'ucard staff' + (open ? '' : ' locked');
    const head = `<img class="ic" src="${staffIcon()}" alt="" style="filter:hue-rotate(${i * 50}deg)"><div class="n">${T('staff.name', i + 1)}</div>`;
    if (!open) card.innerHTML = `${head}<div class="l"><img src="${UI}lock.webp" alt="" style="height:1.1em"></div><div class="e">${T('staff.locked', STAFF.slotLevels[i])}</div>`;
    else if (!b.hired) {
      const cost = s.hireCost(i), can = cost <= e.dollars;
      card.innerHTML = `${head}<div class="l"></div><div class="e">${T('staff.hire_desc')}</div><div class="bb${can ? '' : ' off'}" data-a="hire"><span>${T('staff.hire')}</span><span class="price${can ? '' : ' no'}"><img src="${UI}coin.webp" alt="">${Num.short(cost)}</span></div>`;
    } else {
      const st = s.statsOf(b), lvSum = b.lv[0] + b.lv[1] + b.lv[2] + b.lv[3];
      const rows = STAFF.stats.map((k, j) => { const c = s.upCost(i, j), max = b.lv[j] >= STAFF.maxLv, can = c <= e.dollars;
        const val = fmtStat(k, k === 'rate' ? st.interval : st[k === 'cap' ? 'cap' : k]);
        return `<div class="srow"><span>${T('staff.stat.' + k)}</span><span class="small">${b.lv[j]}/${STAFF.maxLv}</span><b class="g">${val}</b>` +
          (max ? `<span class="small">${T('shop.maxed')}</span>` : `<button class="sup sbtn${can ? '' : ' off'}" data-k="${j}">+<span class="price${can ? '' : ' no'}"><img src="${UI}coin.webp" alt="">${Num.short(c)}</span></button>`) + '</div>';
      }).join('');
      card.innerHTML = `${head}<div class="l">${lvSum}/${STAFF.maxLv * 4}</div><div class="srows">${rows}</div>`;
    }
    const hb = card.querySelector('[data-a="hire"]');
    if (hb) hb.addEventListener('click', (ev) => { ev.stopPropagation(); after(s.hire(i, me) ? 1 : 0); });
    card.querySelectorAll('.sup').forEach(bt => bt.addEventListener('click', (ev) => { ev.stopPropagation(); after(s.upgrade(i, +bt.dataset.k, me) ? 1 : 0); }));
    grid.appendChild(card);
  });
  const hired = s.bots.filter(b => b.hired).length;
  info.innerHTML = `<div class="lv">${T('staff.title')}</div><div class="bigIcon"><img src="${staffIcon()}" alt=""></div>
    <div class="nm">${T('staff.title')}</div><div class="ds">${T('staff.desc')}</div>
    <div class="fx">${T('staff.summary', hired, s.bots.length, s.delivered)}</div>`;
}
