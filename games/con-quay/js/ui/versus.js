// Màn ra mắt hai con quay, che từ lúc bấm "Vào sân" tới lúc sân sẵn sàng: bên trái là bạn, bên phải là địch, hình, tên, khoá.
// Hiện ngay khung sau cú chạm (tranh đã nạp sẵn lúc còn ở màn trước trận), đứng chờ bao lâu cũng được, rồi hai nửa trượt ra hai bên và trận bắt đầu ngay phía sau.
// Mọi chuyển động là transform/opacity để vẫn chạy khi luồng chính đang bận dựng sân.
import { BEASTS, RIVAL } from '../data/beasts.js';
import { STANCES } from '../sim/match.js';
import { ICON, art, esc } from './widgets.js';
import { play } from '../audio.js';

const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), MIN = 950, OPEN = 340;
const frame = () => Promise.race([new Promise((ok) => requestAnimationFrame(ok)), nap(200)]);

export class Versus {
  /** `shop`: xưởng 3D, mượn máy vẽ của nó để chụp con quay thật. */
  constructor(root, shop) {
    this.shop = shop; this.memo = new Map(); this.keep = new Map(); const el = (this.el = document.createElement('div')); el.className = 'vs'; el.hidden = true;
    el.innerHTML = [0, 1].map((s) => `<div class="vs__h vs__h--${s ? 'foe' : 'me'}"><div class="vs__bg"></div><div class="vs__top"></div><div class="vs__t"><h2></h2><p>${ICON.lock}<b></b><span></span></p></div></div>`).join('') + '<b class="vs__v">VS</b>';
    root.append(el); this.v = el.querySelector('.vs__v'); this.h = [...el.querySelectorAll('.vs__h')].map((x) => ({ x, bg: x.querySelector('.vs__bg'), top: x.querySelector('.vs__top'), n: x.querySelector('h2'), k: x.querySelector('p b'), st: x.querySelector('p span') }));
    el.addEventListener('click', () => { this.t0 = -1e9; this.hurry?.(); });
  }
  img(n) { let i = this.keep.get(n); if (!i) { i = new Image(); i.src = art(n); i.alt = ''; i.decode().catch(() => {}); if (this.keep.size > 10) this.keep.delete(this.keep.keys().next().value); this.keep.set(n, i); } return i; }
  /** Tranh sau lưng: quái thì chính là tranh của nó, linh thú thì tranh linh thú (bạn: đang lên, địch: đang bổ tới). */
  pic(spec, s) { return this.img(spec.rival ? RIVAL[spec.rival].art : !spec.core || spec.core === 'thep' ? 'emblem-neutral' : `beast-${spec.core}-${s ? 'strike' : 'rise'}`); }
  sig(x) { return JSON.stringify([x.core, x.ring, x.disk, x.joint, x.tip]); }
  /** Gọi lúc còn ở màn trước trận, máy đang rảnh: nạp tranh và chụp sẵn hai con quay. */
  async prep(me, foe) {
    const sg = this.sig(me) + this.sig(foe) + foe.rival; if (this.did === sg || this.busy) return; this.did = sg; this.busy = 1;
    try { this.pic(me, 0); this.pic(foe, 1); for (const x of [me, foe]) if (!x.rival) { await nap(120); await this.shot(x); } } catch (e) { console.warn('chưa chụp được con quay', e.message); } finally { this.busy = 0; }
  }
  /** Ảnh con quay đã ráp, chụp nhờ máy vẽ của xưởng rồi trả màn xưởng về như cũ trong cùng một nhịp nên mắt không thấy. */
  async shot(spec) {
    const k = this.sig(spec); if (this.memo.has(k)) return this.memo.get(k); const S = this.shop, build = S.lite ? (await import('../view/toplite.js')).buildTopLite : (await import('../view/top3d.js')).buildTop, w = S.canvas.width, h = S.canvas.height; if (w < 60 || h < 60) return null;
    const t = build({ ...spec, spinDir: BEASTS[spec.core]?.dir || 1 }, S.lite ? { rig: S.rig } : undefined), on = S.pivot.visible, fl = S.floor.visible, c = document.createElement('canvas'), n = Math.min(w, h); t.explode(0); t.group.position.y = -0.12; t.group.rotation.x = 0.1;
    S.pivot.visible = S.floor.visible = false; S.scene.add(t.group); t.update?.(0.4, 0.016, { omega: 0, parts: {} }); S.r.render(S.scene, S.cam); c.width = c.height = n; c.getContext('2d').drawImage(S.canvas, (w - n) / 2, (h - n) / 2, n, n, 0, 0, n, n);
    S.scene.remove(t.group); t.dispose?.(); S.pivot.visible = on; S.floor.visible = fl; S.r.render(S.scene, S.cam); S.dirty = true; if (this.memo.size > 3) this.memo.delete(this.memo.keys().next().value); this.memo.set(k, c); return c;
  }
  /** Trả { shown, ready, open }: shown xong khi hình đã lên màn; ready() đợi đủ lâu để kịp đọc; open() kéo màn. */
  show(me, foe, locks) {
    this.t0 = performance.now(); const el = this.el; clearTimeout(this.oT);
    [me, foe].forEach((x, s) => { const h = this.h[s], b = this.pic(x, s), t = x.rival ? null : this.memo.get(this.sig(x)); h.x.classList.toggle('is-pic', !!x.rival); h.x.classList.toggle('has-top', !!t); h.bg.replaceChildren(b); h.top.replaceChildren(...(t ? [t] : [])); h.n.innerHTML = esc(x.name); h.k.textContent = locks[s]; h.st.innerHTML = s || !x.stance ? '' : ICON[x.stance] + STANCES[x.stance].name; });
    el.hidden = false; const go = (e, K, o) => e.animate(K, { fill: 'both', easing: 'cubic-bezier(.2,.8,.2,1)', ...o });
    // nửa màn vào từ hai phía nhưng ngay khung đầu đã thấy: bắt đầu ở 12%, không phải ngoài màn
    this.A?.forEach((a) => a.cancel()); this.A = this.h.map((h, s) => go(h.x, [{ transform: `translateX(${s ? 12 : -12}%)`, opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 200 }));
    this.A.push(...this.h.map((h, s) => go(h.top, [{ transform: `translateX(${s ? 40 : -40}%) scale(.8)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 90 })), ...this.h.map((h) => go(h.x.querySelector('.vs__t'), [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: 160 })), go(this.v, [{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: 260 }));
    // chờ lâu thì hình vẫn thở, để biết máy không treo
    this.A.push(...this.h.map((h, s) => h.bg.animate([{ transform: 'scale(1.02)' }, { transform: `scale(1.09) translateX(${s ? -1.5 : 1.5}%)` }], { duration: 2600, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' })));
    play('count_tick'); play('go_hit', { delay: 0.3, vol: 0.7 });
    return {
      shown: (async () => { await frame(); await frame(); })(),
      cover: nap(230), // hai nửa đã khép kín: màn cũ phía sau gỡ được rồi
      ready: async () => { const left = MIN - (performance.now() - this.t0); if (left > 0) await Promise.race([nap(left), new Promise((ok) => { this.hurry = ok; })]); },
      open: () => this.open(),
    };
  }
  open() {
    this.A?.forEach((a) => a.cancel()); this.A = [...this.h.map((h, s) => h.x.animate([{ transform: 'none' }, { transform: `translateX(${s ? 104 : -104}%)` }], { duration: OPEN, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' })), this.v.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 200, fill: 'forwards' })];
    this.oT = setTimeout(() => this.hide(), OPEN + 40);
  }
  hide() { clearTimeout(this.oT); this.el.hidden = true; this.A?.forEach((a) => a.cancel()); this.A = null; }
}
