// Diễn một lần cho hiểu: hai con quay nhỏ làm đúng trò của một động từ, một mối nối hay một thói của địch, kèm tối đa bốn chữ.
// play(key, me, foe): key là động từ (burn, ram...), mối nối (thorn, fume, crack, same_x) hay thói của địch (d_evade...); me, foe là địa chỉ ảnh.
import { w as t, has } from '../data/words.js';
import { icon } from './brief.js';
import { ICON_OF } from '../data/verbs.js';
const E = 'cubic-bezier(.3,.8,.3,1)', X = (v) => `translateX(${v}em)`;
/** Mỗi trò: [mình, địch, hình ở giữa], là các mốc của Web Animations; thiếu thì đứng yên. */
const hit = [{ transform: X(0) }, { transform: X(1.5), offset: 0.35 }, { transform: X(0.6), offset: 0.55 }, { transform: X(0) }], ACT = {
  ram: [hit, [{ transform: X(0) }, { transform: X(0), offset: 0.35 }, { transform: X(0.6) + ' rotate(75deg)', offset: 0.7 }, { transform: X(0.5) + ' rotate(60deg)' }], 0.35],
  cut: [[{ transform: X(0) }, { transform: X(1.4), offset: 0.2 }, { transform: X(0.9), offset: 0.35 }, { transform: X(1.4), offset: 0.5 }, { transform: X(0.9), offset: 0.65 }, { transform: X(1.4), offset: 0.8 }, { transform: X(0) }], [{ transform: X(0) }, { transform: X(0.2), offset: 0.22 }, { transform: X(0), offset: 0.35 }, { transform: X(0.2), offset: 0.52 }, { transform: X(0), offset: 0.65 }, { transform: X(0.2), offset: 0.82 }, { transform: X(0) }], 0.2],
  shield: [[{ transform: X(0) }, { transform: X(0), offset: 0.35 }, { transform: X(-0.15), offset: 0.5 }, { transform: X(0) }], [{ transform: X(0) }, { transform: X(-1.4), offset: 0.35 }, { transform: X(0.5), offset: 0.7 }, { transform: X(0) }], 0.3, 'me'],
  burn: [hit, [{ filter: 'none' }, { filter: 'none', offset: 0.35 }, { filter: 'sepia(1) saturate(5) hue-rotate(-30deg)', offset: 0.55 }, { filter: 'brightness(.35)' }], 0.35, 'foe'],
  poison: [hit, [{ filter: 'none' }, { filter: 'none', offset: 0.35 }, { filter: 'sepia(1) saturate(4) hue-rotate(50deg)', offset: 0.6 }, { filter: 'sepia(1) saturate(4) hue-rotate(50deg) brightness(.6)' }], 0.35, 'foe'],
  freeze: [hit, [{ filter: 'none', transform: 'rotate(0)' }, { filter: 'none', transform: 'rotate(160deg)', offset: 0.35 }, { filter: 'grayscale(1) brightness(1.5) sepia(.6) hue-rotate(160deg)', transform: 'rotate(170deg)', offset: 0.5 }, { filter: 'grayscale(1) brightness(1.5) sepia(.6) hue-rotate(160deg)', transform: 'rotate(170deg)' }], 0.35, 'foe'],
  zap: [[{ transform: 'scale(1)' }, { transform: 'scale(1.15)', offset: 0.3 }, { transform: 'scale(1)' }], [{ transform: X(0) }, { transform: X(0), offset: 0.35 }, { transform: X(0.15), offset: 0.45 }, { transform: X(-0.15), offset: 0.55 }, { transform: X(0.15), offset: 0.65 }, { transform: X(0) }], 0.3],
  evade: [[{ transform: X(0) }, { transform: X(2.6), offset: 0.5 }, { transform: X(0) }], [{ transform: 'none' }, { transform: 'none', offset: 0.2 }, { transform: 'translateY(-1.3em) rotate(-30deg)', offset: 0.45 }, { transform: 'none', offset: 0.8 }, { transform: 'none' }], 0.2, 'foe'],
  thorn: [[{ transform: X(0) }, { transform: X(0), offset: 0.35 }, { transform: X(0.35), offset: 0.45 }, { transform: X(0) }], [{ transform: X(0) }, { transform: X(-1.4), offset: 0.35 }, { transform: X(0.6) + ' rotate(80deg)', offset: 0.75 }, { transform: X(0.5) + ' rotate(65deg)' }], 0.35],
  back: [[{ transform: X(0) }, { transform: X(1.4), offset: 0.35 }, { transform: X(-0.8) + ' rotate(-40deg)', offset: 0.75 }, { transform: X(-0.6) }], [{ transform: X(0) }, { transform: X(0.1), offset: 0.4 }, { transform: X(0) }], 0.35, 'foe'],
  reach: [[{ transform: X(0) }, { transform: X(0), offset: 0.4 }, { transform: X(-0.7) + ' rotate(-30deg)', offset: 0.6 }, { transform: X(0) }], [{ transform: 'none' }, { transform: X(-0.9) + ' scaleX(1.7)', offset: 0.4 }, { transform: 'none', offset: 0.65 }, { transform: 'none' }], 0.4],
  boom: [[{ transform: X(0) }, { transform: X(1.4), offset: 0.3 }, { transform: X(1), offset: 0.45 }, { transform: X(-1.2) + ' rotate(-60deg)', offset: 0.8 }, { transform: X(-1) }], [{ transform: 'none' }, { transform: 'none', offset: 0.35 }, { transform: 'scale(1.8)', opacity: 0.7, offset: 0.55 }, { transform: 'scale(2.4)', opacity: 0 }], 0.45, 'foe'],
  stay: [hit, [{ transform: 'none' }, { transform: 'none', offset: 0.35 }, { transform: 'rotate(70deg)', offset: 0.55 }, { transform: 'rotate(-15deg)', offset: 0.8 }, { transform: 'none' }], 0.35],
};
/** Thói của địch và mối nối diễn bằng trò nào, kèm biểu tượng. */
const AS = { t_cong: ['ram', 'dmg'], t_thu: ['thorn', 'shield'], t_ben: ['burn', 'spin'], d_shield: ['stay', 'shield'], d_cut: ['back', 'dmg'], d_big: ['stay', 'heavy'], d_evade: ['evade', 'evade'], d_thorn: ['back', 'struck'], d_boom: ['boom', 'burn'], d_crit: ['back', 'crit'], d_stay: ['stay', 'spin'], d_burn: ['back', 'burn'], d_freeze: ['back', 'freeze'], d_reach: ['reach', 'push'], thorn: ['thorn', 'struck'], fume: ['poison', 'poison'], crack: ['ram', 'freeze'] };
export class Demo {
  constructor(el) { this.el = el; el.innerHTML = '<span><img alt=""><i></i><img alt=""></span><p></p>'; [this.a, this.i, this.b] = el.firstChild.children; this.p = el.lastChild; this.key = null; }
  play(key, me, foe) {
    if (key === this.key) return; this.key = key; clearTimeout(this.tm); if (!key) { this.el.classList.remove('on'); return; } const same = key.startsWith('same_') && key.slice(5), v = same || key, [act, ic] = AS[v] || [v, ICON_OF[v]], D = ACT[act]; if (!D) return this.play(null); const say = 'say_' + (same ? 'same' : key);
    if (this.a.getAttribute('src') !== me) this.a.src = me; if (this.b.getAttribute('src') !== foe) this.b.src = foe; this.i.innerHTML = icon(ic) + (same ? icon(ic) : ''); this.i.dataset.k = v; this.i.dataset.at = D[3] || ''; this.p.textContent = has(say) ? t(say) : ''; this.el.classList.add('on'); this.run(D);
  }
  run(D) { const o = { duration: 800, easing: E, fill: 'none' }; for (const [e, f] of [[this.a, D[0]], [this.b, D[1]]]) e.animate(f, o); this.i.animate([{ opacity: 0, scale: 0.3 }, { opacity: 0, scale: 0.3, offset: D[2] }, { opacity: 1, scale: 1.5, offset: D[2] + 0.1 }, { opacity: 1, scale: 1 }], o); this.tm = setTimeout(() => this.key && this.run(D), 1900); }
}
