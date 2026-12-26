// Giải 3, sau mỗi hiệp: máy quay cắt sang bảng đen. Bên thắng treo món hay nhất, gạch thêm một nét, rồi tới hiệp sau. Cảnh ở view/board.js.
import { Board, DeskShot, HANG } from '../view/board.js';
import { flat } from '../view/formkit.js';
import { w as W } from '../data/words.js';
import { nick } from '../run/lrun.js';
import { receipt, valueOf } from '../data/value.js';
import { typeOf } from '../data/types.js';
import { tyIcon } from './types.js';
import { play } from '../audio.js';
import { esc } from './widgets.js';
import { nap } from './form.js';

export default class Form3 {
  constructor(F) { this.F = F; }
  names(foe) { return [W('me').toUpperCase(), foe.name.toUpperCase()]; }
  /** Bảng dựng một lần cho cả lần đấu; món đã treo ở các hiệp trước (kể cả lượt chơi lại từ bản lưu) treo sẵn. */
  need(ph, foe, upto) { const v = this.F.fight.view; if (this.board && this.board.v.arena !== this.ar) this.drop(); if (!this.board) { this.board = new Board(v, this.names(foe)); this.ar = v.arena; } for (const L of ph.set.log.slice(0, upto)) if (L.cut && !this.board.hung[L.cut.side]) this.board.hang(L.cut.side, flat(v, L.cut.id, L.cut.tier || 0, HANG)); return this.board; }
  drop() { this.shot?.close(); this.shot = null; this.board?.dispose(); this.board = null; }
  async between({ run, res, ph, me, foe, save }, ok) {
    const F = this.F, S = ph.set, L = S.log.at(-1), i = L.won ? 0 : 1, cut = L.cut, lg = run.s.lg, was = [S.me - (i ? 0 : 1), S.foe - (i ? 1 : 0)], mod = run.s.phase.kind === 'mod' ? run.s.phase : null, spares = mod ? mod.opts : [];
    F.show('is-say'); F.title(W(i ? 'round_lost' : 'round_won', { n: S.g }), i ? 'is-bad' : 'is-good'); play(i ? 'f_gong' : 'ui_levelup', { vol: 0.8 }); const t0 = performance.now();
    const b = this.need(ph, foe, S.log.length - 1), rule = F.rule(3), sh = (this.shot = new DeskShot(F.fight.view, b)); b.paint({ win: was, rule, need: S.need }); await ok(sh.build(me, foe, spares)); await ok(nap(Math.max(0, 900 - (performance.now() - t0))));
    F.hurry = () => { sh.reel.fast = 5; }; await ok(F.cut(() => { F.show('is-form'); F.title(''); F.fight.root.classList.add('is-off'); sh.open(); })); await ok(sh.reel.wait(0.35));
    // 1. món ăn công đầu sáng lên, đúng tên và số trên phiếu
    const src = cut && sh.piece(i, cut), r = cut && receipt(i ? foe.ring : me.ring, res, i, lg).find((x) => x.id === cut.id && (x.at == null || x.at === cut.at));
    if (src) { const e = this.mark(sh, src.c, i, `<small>${W('best')}</small><b>${esc(nick(cut.id))} <u>${r?.n ?? ''}</u></b>`); play('ui_merge', { vol: 0.9 }); await ok(sh.reel.wait(1.15)); e.remove(); // 2. bay lên đinh, phấn viền quanh
      play('launch_rip', { vol: 0.7, rate: 1.2 }); const hole = i ? null : src.c.clone(); await ok(sh.fly(i, cut, src)); play('ui_snap', { vol: 1, rate: 0.8 }); play('f_wood', { vol: 0.8 }); const o = b.outline(i); play('rim_scrape', { vol: 0.35, rate: 1.7 }); await ok(sh.reel.run(0.45, (k) => { o.material.uniforms.k.value = k; })); this.hole = hole; }
    // 3. gạch tỉ số
    { const s = b.tally(i, i ? S.foe : S.me); play('f_wood', { vol: 1, rate: 1.3 }); await ok(sh.reel.run(0.22, (k) => { s.material.uniforms.k.value = k; })); } await ok(sh.reel.wait(0.25)); sh.reel.fast = 1; F.hurry = null;
    // 4. chỗ trống chờ một món trong rương; bấm hoặc kéo, đổi ý bao nhiêu lần cũng được cho tới khi bấm HIỆP
    let pick = -1; if (mod) { F.hurry = null; await ok(sh.offer()); this.fill(run, mod, sh, me, cut, (n) => { pick = n; }); } await ok(F.go(W('roundN', { n: S.g + 1 }))); this.busy = 1; if (mod) { await ok(this.turn); const at = pick >= 0 ? this.at : null; run.mod(pick, at); save(); } this.busy = 0;
    const sc = F.card(W('roundN', { n: S.g + 1 }), () => sh.draw()); sh.close(); this.shot = null; F.fight.root.classList.remove('is-off'); return sc;
  }
  /** Vòng sáng và nhãn quanh một điểm trong cảnh. */
  mark(sh, p, side, html, cls = '') { const e = document.createElement('div'), put = () => { const [x, y] = sh.px(p), r = sh.unit(p) * 0.95; e.style.cssText = `left:${x}px;top:${y}px;--q:${r}px`; }; e.className = `fm__m ${side ? 'is-foe' : 'is-me'} ${cls}`; e.innerHTML = `<i></i><span>${html}</span>`; put(); this.F.cEl.append(e); const f = () => { if (!e.isConnected) return; put(); requestAnimationFrame(f); }; requestAnimationFrame(f); return e; }
  fill(run, ph, sh, me, cut, set) {
    const F = this.F, base = me.ring.filter((x) => x.at !== cut.at), hole = this.mark(sh, this.hole, 0, '', 'is-hole'); let cur = -1, chain = Promise.resolve(); this.turn = chain; const btn = sh.spare.map((q, i) => { const e = document.createElement('button'); e.className = 'fm__sp'; e.setAttribute('aria-label', `${nick(q.x.id)} ${valueOf(q.x, q.x.tier || 0, run.s.lg)}`); e.innerHTML = `<span class="ty-${typeOf(q.x.id)}">${tyIcon(typeOf(q.x.id))}<b>${valueOf(q.x, q.x.tier || 0, run.s.lg)}</b><small>${esc(nick(q.x.id))}</small></span>`; F.cEl.append(e); return e; });
    const place = () => sh.spare.forEach((q, i) => { const [x, y] = sh.px(q.home.p), u = sh.unit(q.home.p), s = Math.max(44, u * 1.35); btn[i].style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px`; btn[i].classList.toggle('is-in', cur === i); }); F.placed = place; const f = () => { if (this.shot !== sh || !btn[0].isConnected) return; place(); requestAnimationFrame(f); }; f();
    const onto = (i) => { // i = -1: gỡ ra, để trống
      const old = cur; if (i === old) i = -1; cur = i; set(i); play(i < 0 ? 'ui_click' : 'launch_rip', { vol: 0.6, rate: 1.5 }); hole.classList.toggle('is-full', i >= 0); place(); if (old >= 0) { const q = sh.spare[old]; q.m.o.visible = true; q.m.o.position.copy(this.hole); sh.move(q, q.home.p, q.home.q, 1, 0.3); } const it = i >= 0 ? sh.spare[i].x : null; this.at = it ? (run.canPlace(it, cut.at) ? cut.at : run.freeAt(it)) : null; const ring = it ? [...base, { ...it, at: this.at }] : base;
      if (i >= 0) { const q = sh.spare[i]; sh.move(q, this.hole, q.home.q, 0.62, 0.26).then(() => { if (cur === i) { play('ui_snap', { vol: 1 }); play('clash_light', { vol: 0.6 }); } }); }
      chain = this.turn = chain.then(async () => { if (this.shot !== sh || cur !== i) return; const done = await sh.swap({ ...me, ring }); if (done && cur === i && i >= 0) { const q = sh.spare[i]; q.mv++; q.m.o.visible = false; } }).catch((e) => console.warn('lắp món', e)); };
    btn.forEach((e, i) => { let d = null; e.addEventListener('pointerdown', (ev) => { if (this.busy || ev.button > 0) return; d = { x: ev.clientX, y: ev.clientY, on: 0 }; e.setPointerCapture?.(ev.pointerId); }); e.addEventListener('pointermove', (ev) => { if (!d) return; if (!d.on && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 10 && cur !== i) { d.on = 1; e.classList.add('is-drag'); } if (d.on) { const q = sh.spare[i]; q.mv = (q.mv || 0) + 1; q.m.o.position.copy(sh.under(ev.clientX, ev.clientY, q.home.p)); } });
      e.addEventListener('pointerup', (ev) => { const z = d; d = null; e.classList.remove('is-drag'); if (!z?.on) return; e.skip = 1; setTimeout(() => { e.skip = 0; }, 0); const [x, y] = sh.px(this.hole), near = Math.hypot(ev.clientX - x, ev.clientY - y) < sh.unit(this.hole) * 2.1; if (near) onto(i); else { const q = sh.spare[i]; sh.move(q, q.home.p, q.home.q, 1); } }); e.addEventListener('pointercancel', () => { const z = d; d = null; e.classList.remove('is-drag'); if (z?.on) { const q = sh.spare[i]; sh.move(q, q.home.p, q.home.q, 1); } }); e.addEventListener('click', (ev) => { if (ev.detail) e.blur(); /* bấm bằng chuột xong thì phím cách là HIỆP, không phải món này nữa */ if (e.skip || this.busy) return; onto(i); }); });
  }
  /** Hiệp quyết định đã xong: gạch nét cuối trên bảng rồi mới tới bảng kết quả. */
  async last({ ph, me, foe }, ok) {
    const F = this.F, S = ph.set, L = S.log.at(-1), i = L.won ? 0 : 1; const b = this.need(ph, foe, S.log.length - 1), sh = (this.shot = new DeskShot(F.fight.view, b)); b.paint({ win: [S.me - (i ? 0 : 1), S.foe - (i ? 1 : 0)], need: S.need }); await ok(sh.build(me, foe, [])); F.show('is-say'); await ok(F.cut(() => { F.show('is-form'); F.fight.root.classList.add('is-off'); sh.open(); })); F.hurry = () => { sh.reel.fast = 5; }; await ok(sh.reel.wait(0.35));
    const s = b.tally(i, i ? S.foe : S.me); play('f_wood', { vol: 1, rate: 1.3 }); await ok(sh.reel.run(0.25, (k) => { s.material.uniforms.k.value = k; })); F.title(W(i ? 'set_lost' : 'set_won', { n: `${S.me} - ${S.foe}` }), i ? 'is-bad' : 'is-good'); play(i ? 'f_gong' : 'crowd_cheer', { vol: 0.9 }); await ok(sh.reel.wait(1.1)); F.title(''); F.hurry = null; F.show('is-form is-end');
  }
  close() { this.drop(); this.F.fight.root.classList.remove('is-off'); }
}
