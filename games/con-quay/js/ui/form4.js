// Giải 4: con dự bị. Bàn lắp hai con quay cạnh nhau; trong trận mỗi bên có một con đứng chờ trên bệ, con này ngã thì trống nổi và con kia nhảy vào. Cảnh ở view/rim.js.
import * as THREE from '../../vendor/three.module.min.js';
import { Rim, LeapShot, PairShot, DRUM } from '../view/rim.js';
import { sceneReady } from '../view/formkit.js';
import { subFoe, subRing, sides } from '../run/forms.js';
import { mySub, duo } from '../run/duo.js';
import { sucTop } from '../run/suc.js';
import { w as W } from '../data/words.js';
import { nick } from '../run/lrun.js';
import { valueOf } from '../data/value.js';
import { typeOf } from '../data/types.js';
import { PART } from '../data/parts.js';
import { RIVAL, BEASTS } from '../data/beasts.js';
import { tyIcon } from './types.js';
import { play } from '../audio.js';
import { esc, art } from './widgets.js';
import { Keo, Tug } from './keo.js';
import { ARENA } from '../run/league.js';

const face = (f) => (f.rival && RIVAL[f.rival] ? art(RIVAL[f.rival].art) : art('emblem-' + (BEASTS[f.core] && f.core !== 'thep' ? f.core : 'neutral')));
export default class Form4 {
  constructor(F) { this.F = F; this.keo = new Keo(); }
  // ───── trong trận
  /** Trước hiệp đầu: hai bệ, hai con dự bị, chấm hai bên thanh máu. */
  async prepare(run, foe) {
    const F = this.F, v = F.fight.view, S = run.s.phase.set; if (this.rim && this.rim.ar !== v.arena) this.dropRim(); this.rim ||= new Rim(v); this.brisk ??= v.brisk; v.brisk = 1; const my = S?.up[0] ? null : mySub(run), his = S?.up[1] ? null : subFoe(S?.main || foe);
    this.pic = [[art('emblem-' + run.s.beast), art('emblem-' + run.s.beast)], [face(S?.main || foe), face({ core: 'thep' })]]; this.st = [S?.up[0] ? [0, 2] : [2, my ? 1 : -1], S?.up[1] ? [0, 2] : [2, 1]]; await this.rim.set(0, my); await this.rim.set(1, his); this.dress(S?.hurt || [0, 0]);
    const rule = this.ru ?? F.rule(4); this.ru = null; if (rule) { F.show('is-say'); F.ruleEl.textContent = rule; const id = F.id, e = F.ruleEl; setTimeout(() => { if (F.id === id && e.textContent === rule && F.el.className === 'is-say') { F.el.hidden = true; e.textContent = ''; } }, 6500); }
  }
  /** Chấm con quay cạnh thanh máu, vết thương trên thanh và trên mình con còn đứng. */
  dress(hurt) {
    const F = this.F, h = F.fight.h; this.coins(); for (const i of [0, 1]) { h[i].bar.querySelector('.fm4__scar')?.remove(); if (hurt[i] > 0.02) { const e = document.createElement('i'); e.className = 'fm4__scar'; e.style.setProperty('--w', (hurt[i] * 100).toFixed(1) + '%'); h[i].bar.querySelector('u').before(e); } try { this.rim.wound(i, hurt[i]); } catch (e) { console.warn('vết thương', e.message); } }
  }
  coins() {
    const root = this.F.fight.root; if (!this.box) { this.box = [0, 1].map((i) => { const e = document.createElement('div'); e.className = 'fm4__c fm4__c--' + (i ? 'foe' : 'me'); e.setAttribute('aria-hidden', 'true'); return e; }); addEventListener('resize', () => this.box[0].isConnected && this.seat()); } root.append(...this.box); root.classList.add('is-duo'); this.box.forEach((e, i) => { e.innerHTML = this.st[i].map((s, k) => (s < 0 ? '' : `<i data-s="${s}"><img src="${this.pic[i][k]}" alt=""></i>`)).join(''); }); this.seat();
  }
  seat() { const h = this.F.fight.h; if (!h) return; const a = h[0].el.getBoundingClientRect(), b = h[1].el.getBoundingClientRect(); this.box[0].style.cssText = `left:${a.right}px;top:${a.top}px;height:${a.height}px`; this.box[1].style.cssText = `right:${innerWidth - b.left}px;top:${b.top}px;height:${b.height}px`; }
  /** Một con ngã: trống, con dự bị nhảy vào. Từ lúc cắt cảnh tới lúc chạm sân 1,1 giây, chạm màn thì nhanh gấp năm. */
  async between({ out, ph }, ok) {
    const F = this.F, i = out.next.side, hurt = out.next.hurt, sh = (this.shot = new LeapShot(F.fight.view, this.rim)); void ph; this.st[i] = [0, 2]; F.hurry = () => { sh.reel.fast = 5; }; F.show('is-form'); F.fight.root.classList.add('is-off'); sh.open(i); this.toll(sh); await ok(sh.reel.wait(0.16)); await ok(sh.leap()); play('landing', { vol: 1 }); play('clash_heavy', { vol: 0.8, vary: 0 }); await ok(sh.reel.wait(0.1)); F.hurry = null;
    const c = F.card(W(i ? 'relay_foe' : 'relay_me'), () => sh.draw()); sh.close(); this.shot = null; this.rim.drop(i); F.fight.root.classList.remove('is-off'); return { ...c, ready: async () => { await c.ready(); this.dress(hurt); } };
  }
  toll(sh) { const e = document.createElement('div'), [x, y] = sh.px(DRUM); e.className = 'fm4__drum'; e.style.cssText = `left:${x}px;top:${y}px;--q:${sh.unit(DRUM) * 2.4}px`; e.innerHTML = `<i></i><i></i><i></i><b>${W('drum')}</b>`; this.F.cEl.append(e); play('f_drum', { vol: 1, rate: 0.72, vary: 0 }); play('f_gong', { vol: 0.4, rate: 0.8 }); play('f_drum', { vol: 0.9, rate: 0.8, delay: 0.3, vary: 0 }); }
  async last({ ph }) { const S = ph.set, i = S.log.at(-1).won ? 1 : 0; this.st[i] = this.st[i].map((s) => (s < 0 ? s : 0)); this.coins(); }

  // ───── bàn lắp hai con
  /** Trả 'go' khi bấm QUAY!, 'back' khi về xưởng. go(màn): đổi màn hình; extra: thế phóng. */
  async pair(run, { getView, go, save, extra, act }) {
    const F = this.F, id = F.id, v = (F.fight.view = await getView()); await sceneReady(v, ARENA[run.s.lg]); if (id !== F.id) return 'back'; const sh = (this.shot = new PairShot(v)); sh.build(); this.run = run; this.extra = extra; this.sel = this.due = null; this.ru = F.rule(4); this.busy = 0;
    const S = sides(run); await sh.load(0, this.specOf(0)); await sh.load(1, this.specOf(1)); if (id !== F.id) { sh.close(); return 'back'; } go(); F.show('is-form is-pair is-go'); F.fight.root.hidden = false; F.fight.root.classList.add('is-off'); F.ruleEl.textContent = this.ru; sh.open(); sh.bench(S.bench); this.ui(run, sh, save, act);
    return new Promise((ok) => { const done = (r) => { F.answer = null; F.placed = null; F.el.classList.remove('is-go'); this.off = 1; ok(r); }; F.goEl.firstChild.textContent = W('go'); this.due = null; const ask = (r) => { if (this.busy) { this.due = () => ask(r); return; } /* món còn đang bay: nhớ cú bấm, đáp xong mới đi */ play('ui_click'); done(r); }; F.answer = () => ask('go'); this.back.onclick = () => ask('back'); });
  }
  /** Rời bàn lắp. card: trả màn che chụp từ khung cuối cho trận sắp tới. */
  leavePair(card) { const F = this.F, sh = this.shot; this.shot = null; const c = card ? F.card(W('go'), () => sh.draw()) : null; sh?.close(); F.fight.root.classList.remove('is-off'); if (!card) { F.el.hidden = true; F.cEl.replaceChildren(); F.ruleEl.textContent = ''; } return c; }
  specOf(k) { return k ? mySub(this.run, this.extra) || { ...this.run.spec(this.extra), ring: [] } : this.run.spec(this.extra); }
  ui(run, sh, save, act) {
    const F = this.F, foe = run.s.phase.foe, box = F.cEl, mk = (t, c, h = '') => { const e = document.createElement(t); e.className = c; e.innerHTML = h; box.append(e); return e; }; box.replaceChildren(); this.off = 0; void act;
    this.back = mk('button', 'fm4__back', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'); this.back.setAttribute('aria-label', W('back')); const head = mk('div', 'fm4__vs', `<img src="${face(foe)}" alt=""><b>${esc(foe.name)}</b><span class="keo keo--p"></span>`); this.tug = new Tug(head.lastChild); this.tags = [0, 1].map((k) => mk('div', 'fm4__tag', `<b>${W('top_' + (k + 1))}</b><small></small>`)); this.dots = mk('div', 'fm4__dots'); this.spot = mk('div', 'fm4__bench'); this.spot.onclick = () => this.aim({ side: 'bench' });
    const f = () => { if (this.off || this.shot !== sh) return; this.place(); requestAnimationFrame(f); }; this.draw(); this.ask(1); requestAnimationFrame(f); void save; this.save = save;
  }
  /** Mọi thứ bấm được: món trên hai con, món trên sập, lỗ trống. */
  draw() {
    this.copy = null; const run = this.run, S = sides(run), L = []; [['main', 0], ['sub', 1]].forEach(([side, k]) => { const o = new Set(); for (const x of S[side]) { L.push({ side, k, at: x.at, x }); for (let j = 0; j < PART[x.id].size; j++) o.add((x.at + j) % 6); } for (let at = 0; at < run.open; at++) if (!o.has(at)) L.push({ side, k, at }); }); for (const x of S.bench) L.push({ side: 'bench', x });
    this.L = L; this.dots.replaceChildren(...L.map((q) => { const e = document.createElement('button'), x = q.x; q.e = e; e.className = 'fm4__d' + (x ? ' has' : '') + (q.side === 'bench' ? ' is-bench' : ''); if (x) { const n = valueOf(x, x.tier || 0, run.s.lg), ty = typeOf(x.id); e.setAttribute('aria-label', `${nick(x.id)} ${n}`); e.innerHTML = `<span class="ty-${ty}">${tyIcon(ty)}<b>${n}</b>${q.side === 'bench' ? `<small>${esc(nick(x.id))}</small>` : ''}</span>`; } else e.setAttribute('aria-label', W('hole', { n: q.at + 1 })); this.hand(q); return e; })); for (const k of [0, 1]) this.tags[k].lastChild.textContent = `${W('power')} ${k && !S.sub.length ? 0 : sucTop(this.specOf(k))}`; this.place(); this.mark();
  }
  where(q) { const sh = this.shot; if (q.side === 'bench') return sh.it.get(q.x.uid)?.home || new THREE.Vector3(0, 0.5, -10.7); const p = q.x && sh.part(q.k, q.at); return p ? p.c : sh.hole(q.k, q.at, q.x ? PART[q.x.id].size : 1); }
  place() { const sh = this.shot; for (const q of this.L) { q.p ||= this.where(q); const [x, y] = sh.px(q.p), u = sh.unit(q.p), s = Math.max(q.x ? 40 : 30, u * (q.side === 'bench' ? 1.7 : q.x ? 1.25 : 0.62)); q.e.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${s.toFixed(0)}px;height:${s.toFixed(0)}px`; } for (const k of [0, 1]) { const b = sh.standAt(k), [x, y] = sh.px(b); this.tags[k].style.cssText = `left:${x}px;top:${y}px`; } const [a, b, c, d] = sh.tray(); this.spot.style.cssText = `left:${a}px;top:${b}px;width:${c}px;height:${d}px`; }
  /** Đang cầm món nào thì chỗ thả được sáng lên. */
  mark() { const s = this.sel; this.F.el.classList.toggle('is-held', !!s); for (const q of this.L) { q.e.classList.toggle('is-sel', !!s && q.x?.uid === s.uid); q.e.classList.toggle('is-to', !!s && q.x?.uid !== s.uid && q.side !== 'bench' && this.fits(s.uid, q)); } }
  /** Đặt vào đó có được không: thử trên một bản sao của lượt chơi, chỗ không vừa thì không mời bấm. */
  fits(uid, q) { const R = this.run.constructor, c = R.leagueWrap(JSON.parse(this.copy ||= JSON.stringify(this.run.s))); return c.move(uid, q.side, q.at).ok; }
  hand(q) {
    const e = q.e, sh = this.shot; let d = null; e.addEventListener('click', (ev) => { if (ev.detail) e.blur(); if (e.skip || this.busy) return; if (this.sel && this.sel.uid !== q.x?.uid) { if (e.classList.contains('is-to')) return this.aim(q); if (!q.x) return; this.sel = null; } if (!q.x) return; this.sel = this.sel ? null : { uid: q.x.uid, q }; play('ui_click'); this.mark(); });
    if (!q.x) return; e.addEventListener('pointerdown', (ev) => { if (this.busy || ev.button > 0) return; d = { x: ev.clientX, y: ev.clientY }; e.setPointerCapture?.(ev.pointerId); });
    e.addEventListener('pointermove', (ev) => { if (!d) return; if (!d.m && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 10) { d.m = sh.lift(q); this.sel = { uid: q.x.uid, q }; this.mark(); play('ui_snap', { vol: 0.5 }); } if (d.m) { d.m.o.position.copy(sh.under(ev.clientX, ev.clientY, q.p)); const t = this.near(ev.clientX, ev.clientY); if (t !== this.hot) { this.hot?.e.classList.remove('is-hot'); t?.e.classList.add('is-hot'); this.hot = t; } } });
    const end = (ev, drop) => { const z = d; d = null; if (!z?.m) return; e.skip = 1; setTimeout(() => { e.skip = 0; }, 0); this.hot?.e.classList.remove('is-hot'); this.hot = null; const t = drop && (this.near(ev.clientX, ev.clientY) || (this.over(ev.clientX, ev.clientY) ? { side: 'bench' } : null)), p = z.m.o.position.clone(); sh.dropLift(z.m, q, !(t && t !== q)); if (t && t !== q) this.aim(t, p); else { this.sel = null; this.mark(); } }; e.addEventListener('pointerup', (ev) => end(ev, 1)); e.addEventListener('pointercancel', (ev) => end(ev, 0));
  }
  near(x, y) { let b = null, m = 1e9; for (const q of this.L) { if (q.side === 'bench' || !q.e.classList.contains('is-to')) continue; const [a, c] = this.shot.px(q.p), r = Math.hypot(a - x, c - y); if (r < m) { m = r; b = q; } } return b && m < Math.max(48, this.shot.unit(b.p) * 1.1) ? b : null; }
  over(x, y) { const r = this.spot.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; }
  /** Đặt món đang cầm vào chỗ t: { side, at } (lỗ có món thì đổi chỗ). from: điểm bắt đầu bay, nếu vừa kéo tới. */
  async aim(t, from) {
    const s = this.sel; if (!s || this.busy) return; this.sel = null; if (t.side === 'bench' && s.q.side === 'bench') return this.mark(); const run = this.run, sh = this.shot, key = () => { const q = sides(run); return [q.main, q.sub].map((l) => JSON.stringify(l)); }, old = key(), r = run.move(s.uid, t.side, t.side === 'bench' ? undefined : t.at); this.mark(); if (!r.ok) { play('ui_error'); sh.settle?.(); this.F.title(W('no_' + r.why)); setTimeout(() => this.F.title(''), 1000); this.draw(); return; }
    this.busy = 1; const was = this.tug.p, a = from || s.q.p, b = t.side === 'bench' ? new THREE.Vector3(0, 0.5, -10.7) : t.p; sh.hide(s.q); play('launch_rip', { vol: 0.5, rate: 1.5 }); const gone = this.off, un = await sh.fly(s.q.x, a, b, t.side === 'bench'); play('ui_snap', { vol: 1 }); play('clash_light', { vol: 0.6 }); if (gone || this.shot !== sh) return void un(); const S = sides(run), now = key(); await Promise.all([0, 1].map((k) => now[k] !== old[k] && sh.load(k, this.specOf(k)))); un(); if (this.shot !== sh) return; sh.bench(S.bench); this.save?.(); this.busy = 0; this.draw(); this.ask(0, was); this.due?.();
  }
  ask(fresh, was) { const run = this.run, s = run.s, foe = s.phase.foe, [me, him] = duo(run, run.spec(this.extra), foe, this.extra); let one = 1; const T = this.tug; this.keo.ask(me, him, { base: (s.seed ^ (s.day * 977 + (s.n || 0) * 31)) >>> 0, not: run.fightSeed?.() ?? -1, full: 96, cb: (p, n) => { if (this.off) return; T.set(p, n, !!one); if (one && was != null) T.moved(was); one = 0; } }); void subRing; void fresh; }
  dropRim() { this.rim?.dispose(); this.rim = null; }
  close() { this.off = 1; this.shot?.close(); this.shot = null; this.dropRim(); this.box?.forEach((e) => e.remove()); this.F.fight.root.classList.remove('is-duo'); const v = this.F.fight.view; if (v && this.brisk !== undefined) { v.brisk = this.brisk; } this.brisk = undefined; this.F.fight.root.classList.remove('is-off'); }
}
