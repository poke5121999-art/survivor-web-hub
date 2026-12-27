// Hành Trình trên màn hình: mở đầu, chọn linh thú, chọn quà, bản đồ, rồi trận và phần thưởng. Luật ở js/run/road.js (r6/T/API.md), cảnh 3D ở view/roadshot.js và view/roadsets.js.
// Mọi thứ bấm được là nút thật (tay cầm và bàn phím đi theo nút: ui/pad.js), đặt đúng chỗ của vật trong cảnh. Chuột: rê là xem, bấm là chọn. Chạm: lần một xem, lần hai chọn.
import { lesson } from './road-why.js';
import { Road, spirits, record, bar as packBar } from '../run/road.js';
import { voice } from './voice.js';
import names from '../data/lang/en/road.js';
import texts from '../data/lang/en/roadui.js';
import { SPIRITS } from '../data/road.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { PART, nameOf } from '../data/parts.js';
import { charmPower } from '../data/combos.js';
import { signUrl } from './charm-sign.js';
import { w as W, has } from '../data/words.js';
import { ARENA } from '../run/league.js';
import { nick as nick0 } from '../run/lrun.js';
import { ICON, art, esc, faceOf, thumb } from './widgets.js';
import { play, playMusic, unlock } from '../audio.js';
import { byHand } from './fight.js';
import { MapShot, ICO, ICOL } from '../view/roadshot.js';
import { sceneReady } from '../view/formkit.js';
import { SCREENS } from './road-screens.js';

const TITLE_MAX = 12000, COVER_MAX = 60000, KEY = 'conquay.road', TX = { ...names, ...texts, ...globalThis.CQLANG?.over }, nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), raf = () => Promise.race([new Promise((ok) => requestAnimationFrame(ok)), nap(120)]), FIGHT = { dau: 1, kinh: 1, trum: 1 }, PACKS = 12, nick = (id) => (id ? nick0(id) : '');
export const addTexts = (o) => Object.assign(TX, o, globalThis.CQLANG?.over); // tiếng đang chọn luôn đè lên tiếng Anh
/** Chữ của Hành Trình theo khoá. */
export const tr = (k, v) => { const s = TX[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
const foeName = (f) => (!f.rival && has(f.key) ? W(f.key) : TX[f.key] ? TX[f.key] : f.rival && RIVAL[f.rival] ? RIVAL[f.rival].name : has(f.key) ? W(f.key) : f.name), svg = (p, c = '', w = 2.3) => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const HEART = 'M12 21S2.500 14.800 2.500 8.400A5.200 5.200 0 0 1 12 5.600 5.200 5.200 0 0 1 21.500 8.400C21.500 14.800 12 21 12 21z', GEAR = (() => { const p = []; for (let k = 0; k < 8; k++) for (const [d, r] of [[-0.3, 7], [-0.19, 9.6], [0.19, 9.6], [0.3, 7]]) p.push((12 + r * Math.cos(k * Math.PI / 4 + d)).toFixed(1) + ' ' + (12 + r * Math.sin(k * Math.PI / 4 + d)).toFixed(1)); return `<circle cx="12" cy="12" r="3"/><path d="M${p.join('L')}z"/>`; })();
const MAPI = '<path d="M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20"/>', TOPI = '<path d="M3 9.500c0-1.700 4-3 9-3s9 1.300 9 3-4 3.200-9 3.200-9-1.500-9-3.200zM5.500 12.200L12 21l6.500-8.800M12 6.500V3"/>';
/** Dấu phấn của nút thành svg, cho bảng chú giải. */
const sign = (k) => { let d = ''; const f = (n) => (n * 9 + 12).toFixed(1); ICO[k]({ moveTo: (a, b) => { d += `M${f(a)} ${f(b)}`; }, lineTo: (a, b) => { d += `L${f(a)} ${f(b)}`; }, quadraticCurveTo: (a, b, c, e) => { d += `Q${f(a)} ${f(b)} ${f(c)} ${f(e)}`; } }); return `<i style="color:${ICOL[k]}">${svg(`<path d="${d}"/>`, '', 2)}</i>`; };
/** Khung gỗ của bảng con: vẽ một lần rồi dùng làm viền. */
function wood() { const c = document.createElement('canvas'); c.width = c.height = 120; const g = c.getContext('2d'); let z = 31; const R = () => (z = (z * 16807) % 2147483647) / 2147483647, bar = (rot) => { g.save(); g.translate(60, 60); g.rotate(rot); g.translate(-60, -60); g.fillStyle = '#a9672f'; g.fillRect(0, 0, 120, 26); for (let i = 0; i < 22; i++) { g.globalAlpha = 0.12 + R() * 0.2; g.strokeStyle = R() < 0.5 ? '#6b3a16' : '#d6924e'; g.lineWidth = 0.6 + R() * 1.6; const y = R() * 26; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + R() * 4 - 2, 80, y + R() * 4 - 2, 120, y); g.stroke(); } g.globalAlpha = 1; const q = g.createLinearGradient(0, 0, 0, 26); q.addColorStop(0, '#fff5'); q.addColorStop(0.2, '#fff0'); q.addColorStop(0.75, '#0000'); q.addColorStop(1, '#0009'); g.fillStyle = q; g.fillRect(0, 0, 120, 26); g.restore(); }; bar(Math.PI / 2); bar(-Math.PI / 2); bar(0); bar(Math.PI); g.clearRect(26, 26, 68, 68); return c.toDataURL(); }

export class Journey {
  /** d: { app, F (ui/first.js), fight, getView, go, meta, saveMeta, opts, settings, collection, shop } do main.js đưa. */
  constructor(d) {
    Object.assign(this, d); const el = (this.el = document.createElement('div')); el.id = 'road'; el.hidden = true; el.style.setProperty('--wood', `url(${wood()})`);
    el.innerHTML = '<div class="rd__s"></div><div class="rd__bar"></div><div class="rd__cover"></div>'; this.app.append(el); this.sEl = el.querySelector('.rd__s'); this.barEl = el.querySelector('.rd__bar'); this.covEl = el.querySelector('.rd__cover'); this.how = 'mouse';
    el.addEventListener('pointerdown', (e) => { this.how = e.pointerType || 'mouse'; unlock(); this.shot?.skip?.(); }, true);
    el.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const b = e.target.closest('[data-p]'); if (b) this.peek(b); }); el.addEventListener('pointerout', (e) => { if (e.pointerType !== 'touch' && e.target.closest('[data-p]') && !e.relatedTarget?.closest?.('[data-p]')) this.peek(null); });
    /* lùi một bước như ở bàn lắp: chuột phải ở đâu cũng được; chạm đất trống thì chỉ khi đang ở bước con (có nút lùi của bước đó) */ const stepBack = (deep) => { const b = el.querySelector('.rd__pop,.rm__set [data-k=back]') || el.querySelector(deep ? '.is-back[data-k=back]' : '[data-k=back],[data-k=undo]'); if (!b || this.busy || (!deep && el.dataset.mode === 'end')) return false; b.click(); return true; };
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); stepBack(false); });
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b && !e.target.closest('.rm__set,.rd__pop') && el.querySelector('.is-back[data-k=back]')) return void stepBack(true); if (!b || b.disabled || this.busy) return; if (b.dataset.p && this.how === 'touch' && this.peekEl !== b) { play('ui_click', { vol: 0.6 }); return this.peek(b); } this.tap(b.dataset.p ?? b.dataset.k, b); });
    addEventListener('resize', () => { if (this.on) requestAnimationFrame(() => this.place?.()); }); this.id = 0; setInterval(() => this.watch(), 300);
  }
  get on() { return !this.el.hidden; }
  get still() { return !!this.opts.reduce; }
  // ───── lưu
  saved() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v !== 1 || !s.road || !s.phase || s.phase.kind === 'over') return null; return Road.load(s); } catch { return null; } }
  save() { if (this.run) { if (this.run.log) this.run.log.length = 0; localStorage.setItem(KEY, JSON.stringify(this.run.s)); } }
  get rec() { return this.meta.road || {}; }

  /** Mọi cú bấm đi qua đây: nút ném lỗi (cả lỗi đến muộn) thì gỡ như màn hỏng, không để busy treo làm chết các nút. */
  tap(k, b) { try { const r = this.onPick?.(k, b), run = this.run; r?.catch?.((e) => (this.run === run ? this.slip(e) : console.warn('màn đã rời', e))); } catch (e) { this.slip(e); } }

  // ───── khung chung
  /** Mở một màn của Hành Trình: canvas trận hiện, lớp giải nhỏ và HUD trận cất. */
  open(mode) { this.id++; this.onPick = this.onPeek = this.place = this.back = null; this.peekEl = null; if (this.app.dataset.screen !== 'fight') this.go('fight'); this.fight.root.hidden = false; this.fight.root.classList.add('is-off'); this.el.hidden = false; this.el.dataset.mode = mode; this.el.classList.remove('is-peek', 'is-roll', 'is-bench'); /* is-bench tắt chuột của cả lớp chữ: sót lại là màn sau chết hết nút */ delete this.app.dataset.lg; document.documentElement.classList.add('box-up'); this.lit(); return this.id; }
  /** Nhường màn cho trận hay bàn lắp. */
  yield() { this.id++; this.onPick = this.place = null; this.sEl.innerHTML = ''; this.barEl.innerHTML = ''; this.el.dataset.mode = 'away'; this.fight.root.classList.remove('is-off'); }
  hide() { this.yield(); this.shot?.leave?.(); this.shot = null; this.dropMap(); this.el.hidden = true; document.documentElement.classList.remove('box-up'); if (this.fight.view && this.fight.view.phase === 'idle') this.fight.view.canvas.style.visibility = ''; }
  lit(any) { if (!any && !this.shot && !this.ms) return; const b = document.getElementById('boot'); if (b) { b.style.transition = 'opacity .25s'; b.style.opacity = 0; b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 280); } }
  /** Trong lúc đợi mà chuyến đã đổi (về màn mở đầu, dựng lại) thì vòng cũ đứng luôn ở đây, không quay lại giành màn. */
  async cover(ms = 160) { const run = this.run; await this._cover(ms); if (this.run !== run) await new Promise(() => {}); }
  async _cover(ms) { const e = this.covEl; if (e.dataset.on) return; e.dataset.on = 1; e.style.visibility = 'visible'; const a = e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: this.still ? 90 : ms, fill: 'forwards' }); await Promise.race([a.finished.catch(() => {}), nap(ms + 120)]); }
  /** Tên chương hiện trên màn che trong lúc nơi đó đang dựng. */
  card() { const c = this.run.s.ch, e = this.covEl; e.innerHTML = `<div><small>${tr('chapter', { n: c })}</small><b>${tr('chapter_' + c)}</b></div>`; if (!this.still) e.firstChild.animate([{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' }); return nap(this.still ? 500 : 1000); }
  uncover(ms = 240) { if (!this.fight.m && this.short?.()) return; const e = this.covEl; if (!e.dataset.on) return; delete e.dataset.on; const a = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: this.still ? 90 : ms, fill: 'forwards' }); const end = () => { if (!e.dataset.on) { e.style.visibility = 'hidden'; e.innerHTML = ''; } }; a.finished.then(end, () => {}); setTimeout(end, ms + 200); }
  peek(b) { if (this.peekEl === b || this.busy) return; this.peekEl?.classList.remove('is-p'); this.peekEl = b; b?.classList.add('is-p'); this.onPeek?.(b?.dataset.p ?? null, b); }
  /** Tay cầm, bàn phím đặt khung lên nút nào. */
  focusOn(e) { if (e?.dataset?.p != null && this.el.contains(e)) this.peek(e); }
  /** Thanh trên: y hệt nhau ở mọi màn của một chuyến. */
  bar(on = '') {
    const s = this.run.s, charms = s.ring.filter((x) => x.charm).map((x) => x.charm).slice(0, 3); this.barEl.innerHTML = `<img class="rd__em" src="${art('emblem-' + s.beast)}" alt=""><b class="rd__nm">${esc(BEASTS[s.beast].name)}</b><span class="rd__hp" aria-label="${s.hearts}">${[0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < s.hearts ? '' : 'no'}"><path d="${HEART}"/></svg>`).join('')}</span><img class="rd__co" src="${art('em-gold')}" alt=""><b class="rd__g">${s.gold}</b><i class="rd__sep"></i><span class="rd__ch">${[0, 1, 2].map((i) => (charms[i] ? `<img src="${signUrl(charms[i], 1)}" alt="${esc(tr('charm_' + charms[i]))}">` : '<i></i>')).join('')}</span><span class="rd__cn"><i>${tr('chapter', { n: s.ch })}</i> ${tr('chapter_' + s.ch)}</span><button data-k="map" class="${on === 'map' ? 'on' : ''}" aria-label="${tr('key_icons')}">${svg(MAPI)}</button><button data-k="top" aria-label="${tr('mytop')}">${svg(TOPI)}</button><button data-k="set" aria-label="${tr('settings')}">${svg(GEAR)}</button>`;
  }
  /** Nút của thanh trên. Trả true nếu đã lo. */
  barKey(k) { if (k === 'set') { play('ui_click'); this.prefs(); return true; } if (k === 'top') { play('ui_click'); this.showTop(); return true; } if (k === 'map') { play('ui_click'); this.showSigns(); return true; } return false; }
  /** Cài đặt mở đè lên màn đang đứng; back(): đã đóng, màn dưới còn nguyên. */
  prefs(done = () => {}, mid = 0) { return SCREENS.settings(this, done, mid); }
  slate(x, y, html, cls = '') { return `<div class="rd__sl ${cls}" style="left:${x};top:${y}">${html}</div>`; }
  /** Bảng con nổi giữa màn cho xem nhanh; chạm chỗ khác là đóng. */
  pop(html, cls = '') { this.sEl.querySelector('.rd__pop')?.remove(); const e = document.createElement('div'); e.className = 'rd__pop'; e.innerHTML = `<div class="rd__sl ${cls}">${html}</div>`; e.addEventListener('click', (q) => { q.stopPropagation(); e.remove(); }); this.sEl.append(e); }
  signs(l = ['dau', 'kinh', 'sap', 'quan', 'la', 'ruong']) { return `<div class="rd__sg">${l.map((k) => `${sign(k)}<span>${tr('node_' + k)}</span>`).join('')}</div>`; }
  showSigns() { if (this.sEl.querySelector('.rd__pop.is-signs')) return; this.pop(this.signs()); }
  showTop() { const r = this.run.s.ring; this.pop(`<h3>${tr('mytop')}</h3>${r.length ? `<div class="rd__pc">${r.map((x) => `<span><img src="${thumb(x)}" alt=""><b>${esc(nick(x.id) || nameOf(x.id, x.tier))}</b>${x.charm ? `<small>${esc(tr('charm_' + x.charm))}</small>` : ''}</span>`).join('')}</div>` : `<p>${tr('nothing')}</p>`}`); }

  // ───── cảnh
  async view(arena) { const v = (this.fight.view = await this.getView()); if (v.lite) await v.base; for (let i = 0; i < 4 && (v.arena?.theme !== arena || !v.fx); i++) await sceneReady(v, arena); await v.arena?.ready; /* sân khác đang dựng dở thì lượt đầu trả về đúng sân đó */ return v; }
  async swap(make) { const id = this.id, s = await make(); if (id !== this.id) { s.close(); return null; } const old = this.shot; this.shot = s; if (old && old !== s && old !== this.ms) old.close(); s.enter(); return s; }
  dropMap() { if (this.ms) { this.ms.close(); this.ms = null; } }
  spec(node, run = this.run) { return { me: { ...run.specFor(node), name: W('me'), ...byHand() }, foe: run.foeOf(node) }; }
  topSpec() { const s = this.run.s; return { core: s.beast, ring: s.ring.map(({ id, tier, at }) => ({ id, tier, at })), disk: s.disk, joint: s.joint, tip: s.tip }; }
  /** Nạp sẵn trận ở nút này phía sau bản đồ. Mỗi lúc một trận; muốn cái khác thì xếp sau. */
  ahead(id, src = this.run) { if (!id || (this.preId === id && src === this.run) || this.fight.view?.lite === undefined) return; this.want = id; if (this.preBusy) return; const n = src.node(id); if (!n?.foe) return; this.preId = src === this.run ? id : null; this.preBusy = 1; const { me, foe } = this.spec(n, src), run = this.run, key = JSON.stringify([me, foe]); if (key === this.preKey) { this.preBusy = 0; this.preId = id; return; } this.preKey = key; this.fight.view.ahead({ specs: [me, foe], arena: ARENA[run.s.ch] }).catch(() => { this.preId = this.preKey = null; }).finally(() => { this.preBusy = 0; if (this.run === run && this.want && this.want !== this.preId && run.next.includes(this.want)) this.ahead(this.want); }); }

  // ───── mở đầu
  async title() {
    this.run = null; this.id++; this.busy = 0; this.slips = 0; await this.cover(); this.clean(); const id = this.open('title'), open = this.saved(); playMusic('music_shop'); this.barEl.innerHTML = '';
    this.sEl.innerHTML = `<h1 class="rd__logo"><span>${tr('game_a')}</span><b>${tr('game_b')}</b></h1><nav class="rd__menu">${[open && 'continue', 'play', 'collection', 'settings', window.desktop?.quit && 'quit'].filter(Boolean).map((k) => `<button data-k="${k}">${tr(k)}</button>`).join('')}</nav>`;
    this.onPick = (k) => { play('ui_click'); if (k === 'continue') return this.resume(open); if (k === 'play') return open ? this.sure() : this.spirits(); if (k === 'collection') { if (SCREENS.collection) return SCREENS.collection(this, () => this.title()); this.hide(); return this.collection(); } if (k === 'settings') return this.prefs(); if (k === 'quit') window.desktop.quit(); };
    /* các nút không phụ thuộc hình 3D: hình hỏng hay quá lâu thì vẫn mở màn che, hình về sau tự hiện */
    const pic = async () => { const v = await this.view('bat'); if (id !== this.id) return; const { TitleShot } = await import('../view/roadsets.js'); if (await this.swap(async () => { const q = new TitleShot(v); await q.build(this.rec.last || 'chu-tuoc'); return q; })) { await raf(); await raf(); } };
    await Promise.race([pic().catch((e) => console.error('hình màn mở đầu', e)), nap(TITLE_MAX)]); if (id !== this.id) return; this.lit(1); this.uncover(500); this.early();
  }
  /** Người chơi còn đang đọc màn mở đầu: xin trước mọi tệp mà màn linh thú, quà, bản đồ và trận đầu sẽ cần, theo đúng thứ tự gặp. Mạng nghẽn vài giây thì nghẽn lúc này chứ không phải sau cú bấm. */
  early() {
    if (this._early) return; const pics = (this._early = []), get = (l) => Promise.all(l.map((n) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = n; pics.push(i); }))), L = spirits(this.rec), sel = (L.find((x) => x.open && x.id === this.rec.last) || L[0]).id, face = (w, f) => document.fonts?.load(`${w} 20px ${f}`, 'a\u2020').catch(() => {});
    (async () => { const S = await import('../view/roadsets.js'); await Promise.all([S.warmSpirit(sel), face(800, '"Be Vietnam Pro"'), get([...L.map((x) => art('emblem-' + x.id)), art('em-gold')])]); await Promise.all([face(400, '"Dela Gothic One"'), get([...['emblem-neutral', 'enc-rival-bottle-cap'].map(art), ...['cutin-' + sel, 'hud-psn', 'hud-burn', 'hud-shield', 'ui-sell'].map((k) => new URL(`../../art/${k}.webp`, import.meta.url).href)])]); for (const x of L) if (x.open && x.id !== sel) await S.warmSpirit(x.id); })().catch((e) => console.warn('xin trước', e.message));
  }
  sure() { const nav = this.sEl.querySelector('.rd__menu'); nav.innerHTML = `<p>${tr('drop_t')}<small>${tr('drop')}</small></p><button data-k="no">${tr('drop_no')}</button><button data-k="yes">${tr('drop_yes')}</button>`; this.onPick = (k) => { play('ui_click'); if (k === 'yes') this.spirits(); else this.title(); }; }

  // ───── chọn linh thú
  async spirits(sel = null) {
    await this.cover(120); const id = this.open('spirit'), L = spirits(this.rec), nextNeed = L.find((x) => !x.open)?.id; this.barEl.innerHTML = ''; sel ||= L.find((x) => x.open && x.id === this.rec.last)?.id || L[0].id; this.sEl.innerHTML = '<div class="rd__shade"></div><div class="rd__who"></div><div class="rd__rail"></div>';
    const who = this.sEl.querySelector('.rd__who'), rail = this.sEl.querySelector('.rd__rail'), draw = () => {
      const b = BEASTS[sel], first = !this.rec.runs, st = Road.start(sel, 1, { first }).s.ring[0]; who.innerHTML = `<p class="rd__q">${tr('pick_spirit')}</p><h2 data-b="${sel}">${esc(b.name)}</h2><p class="rd__hp">${`<svg viewBox="0 0 24 24"><path d="${HEART}"/></svg>`.repeat(3)}<img src="${art('em-gold')}" alt=""><b>0</b></p>${voice.reads ? '' : `<p class="rd__st">${tr(`sp_${sel}_1`)}<br>${tr(`sp_${sel}_2`)}</p>`}${st ? `<div class="rd__pt"><img src="${thumb(st)}" alt=""><span><small>${tr('starts')}</small><b>${esc(nick(st.id) || PART[st.id].name)}</b></span></div>` : `<div class="rd__pt is-none"><span><small>${tr('starts_none')}</small></span></div>`}${first ? '' : `<p class="rd__pk">${tr('packs', { n: packBar(this.rec, sel).open, all: PACKS })}</p>`}`;
      rail.innerHTML = `<button class="rd__bk" data-k="back">${svg('<path d="M15 4l-8 8 8 8"/>')}${tr('back')}</button><div class="rd__em5">${L.map((x) => `<button data-k="s:${x.id}" class="${x.open ? '' : 'no'} ${x.id === sel ? 'on' : ''}" ${x.open ? '' : 'aria-disabled="true"'} aria-label="${esc(BEASTS[x.id].name)}"><img src="${art('emblem-' + x.id)}" alt="">${x.open ? '' : ICON.lock}${x.id === nextNeed ? `<b>${tr('need', { n: x.need.chapter })}</b>` : ''}</button>`).join('')}</div><button class="rd__go" data-k="go">${tr('launch')}</button>`;
    }; draw(); this.back = () => this.title();
    this.onPick = (k) => { if (k === 'back') { play('ui_click'); return this.title(); } if (k === 'go') { play('launch_rip', { vol: 0.7 }); return this.launch(sel); } if (k.startsWith('s:')) { const q = L.find((x) => x.id === k.slice(2)); if (!q.open) { play('ui_error', { vol: 0.5 }); return; } if (q.id === sel) return; sel = q.id; play('ui_snap'); draw(); voice.story(['spirit:' + sel], 1); this.shot.set?.(sel); } };
    const v = await this.view('bat'); if (id !== this.id) return; const { SpiritShot } = await import('../view/roadsets.js'); const s = await this.swap(async () => { const q = new SpiritShot(v); await q.set(sel); return q; }); if (!s) return; await raf(); await raf(); this.lit(); this.uncover(); voice.story(this.rec.runs ? ['spirit:' + sel] : ['k_open_1', 'k_open_2', 'k_open_3'], 1);
  }
  launch(beast) { const m = this.rec; this.undo = null; this.run = Road.start(beast, undefined, { first: m.runs ? 0 : 1, packs: packBar(m, beast).open, meta: m, bonds: 1 }); this.meta.road = { ...m, last: this.run.s.beast }; this.saveMeta(); this.save(); window.RDT0 ??= performance.now(); return this.next(); }
  resume(run) { this.run = run; return this.next(); }
  /** Màn vẽ đã bị thay (đổi chất lượng hình, máy thu hồi WebGL): mọi cảnh đang giữ thuộc về màn cũ. Bỏ hết rồi vẽ lại đúng pha đang đứng. */
  renew() {
    const run = this.run; this.clean();
    if (!run || run.s.phase.kind === 'over') return this.title(); return this.resume(Road.load(structuredClone(run.s)));
  }
  watch() {
    if (this.el.hidden) return; { const now = performance.now(), on = this.covEl.dataset.on && !document.hidden; this.covT = on ? this.covT || now : 0; if (this.covT && now - this.covT > COVER_MAX) { this.covT = 0; return this.slip(new Error('màn che không mở ở màn ' + this.el.dataset.mode)); } }
    if (this.el.querySelector('.rm__set') || !document.querySelector('#modal')?.hidden) return; const gone = this.lost?.(); if (gone) this.stale = 1; if (!this.stale || (this.fight.m && !gone)) return; /* mất hình giữa trận thì đánh lại trận đó từ bản lưu, không để người chơi nhìn màn đen */ this.stale = 0; this.renew();
  }
  /** Trả mọi thứ đang mượn (bàn lắp, trận, cảnh) về chỗ cũ. Không bước nào được làm hỏng bước sau. */
  clean() {
    const F = this.F, go = (f) => { try { f(); } catch (e) { console.warn('dọn màn', e); } }; this.id++; this.busy = 0; this.preBusy = 0; this.preId = this.preKey = null; this.done = null; go(() => F.quit()); go(() => { if (this.fight.m) this.fight.close(); }); F.road = F.blind = null; F.picking = F.firm = 0; if (this.own) Object.assign(F, this.own); this.el.classList.remove('is-bench');
    this.el.querySelector('.rm__set')?.remove(); for (const x of [this.sEl, this.barEl]) x.inert = false; const s = this.shot; this.shot = null; if (s && s !== this.ms) go(() => s.close()); go(() => this.dropMap()); this.ms = null;
  }
  /** Một màn hỏng: lần đầu dựng lại đúng pha đó từ bản lưu; hỏng nữa mới về màn mở đầu, nơi còn nút Continue. Đi trọn một pha thì tính lại từ đầu. */
  slip(e) {
    console.error(e); const run = this.run, n = (this.slips = (this.slips || 0) + 1); this.lost?.(); this.stale = 0; if (!run || n > 1) return this.title();
    this.clean(); return this.resume(this.saved() || Road.load(structuredClone(run.s)));
  }

  // ───── vòng chính: vẽ lại từ phase
  async next() {
    const mine = this.run; try { for (const run = this.run; this.run === run;) { const k = run.s.phase.kind; if (SCREENS[k] && k !== 'over') await SCREENS[k](this); else if (k === 'gift') await this.gift(); else if (k === 'map') await this.map(); else if (k === 'fight') await this.duel(); else if (k === 'parts') await this.bench('loot'); else if (k === 'shop') await this.bench('stall'); else if (k === 'over') return await this.over(); else await this.ask(k); if (this.run === run) { this.save(); this.slips = 0; } } } catch (e) { if (this.run === mine) return this.slip(e); console.warn('màn đã rời', e); }
  }
  wait() { return new Promise((ok) => { this.done = ok; }); }

  // ───── quà
  async gift() {
    await this.cover(); const id = this.open('gift'), run = this.run, L = run.gifts, card = this.card(); this.bar(); this.dropMap(); const txt = (g) => { const v = { it: nick(g.it?.id || g.its?.[0]?.id), it2: nick(g.its?.[1]?.id), n: g.n }; if (g.its) v.it = nick(g.its[0].id); return tr(g.key + '_t', v); };
    this.sEl.innerHTML = `<div class="rd__gf">${L.map((g, i) => `<button data-p="${i}"><b>${tr(g.key)}</b><span>${txt(g)}${g.costKey ? `<em>${tr(g.costKey, { n: g.lose })}</em>` : ''}</span><i>${tr('take')}</i></button>`).join('')}</div><h2 class="rd__ask">${tr('gift_q')}</h2>`;
    const v = await this.view(ARENA[run.s.ch]); if (id !== this.id) return; const { GiftShot } = await import('../view/roadsets.js'); const s = await this.swap(async () => { const q = new GiftShot(v); await q.build(L, this.topSpec()); return q; }); if (!s) return;
    const bs = [...this.sEl.querySelectorAll('.rd__gf button')]; this.place = () => bs.forEach((b, i) => { const p = s.spot(i); b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; b.style.width = p.w + 'px'; b.style.height = p.h + 'px'; b.children.length && b.style.setProperty('--gw', L.length > 2 ? Math.abs(s.spot(1).x - s.spot(0).x) - 16 + 'px' : '14em'); }); s.aim(); this.place(); this.onPeek = (i) => { s.look(i == null ? null : +i); this.el.classList.toggle('is-peek', i != null); if (i != null) { play('ui_click', { vol: 0.25, rate: 1.3 }); if (run.map.rows[0].length < 2) guess(+i); } };
    /* chỉ có một trận chờ phía trước (chuyến đầu): đang ngắm món nào thì nạp luôn trận với món đó */ const guess = (i) => { try { const q = Road.load(structuredClone(run.s)); q.take(i); this.ahead(q.next[0], q); } catch (e) { console.warn('nạp trước', e.message); } };
    for (const q of run.map.rows[0]) if (q.foe) new Image().src = faceOf(q.foe); /* mặt địch của hàng đầu, xin từ lúc còn chọn quà */
    const got = this.wait(); this.onPick = async (k) => { if (this.barKey(k)) return; const i = +k; if (!L[i]) return; this.busy = 1; play('ui_buy'); play('f_whip', { vol: 0.5 }); this.el.classList.add('is-roll'); await s.take(i); play('ui_snap'); run.take(i); this.save(); this.busy = 0; this.done(); };
    await card; await raf(); await raf(); this.lit(); this.uncover(); voice.story(['chapter:' + run.map.ch, 'gift']); await got;
  }

  /** Vừa chốt ở bàn lắp mà chưa bước đi: về lại đúng bàn đó, như chưa chốt (?ban=moi). */
  async unpick() { const s = this.undo; this.undo = null; if (!s) return; await this.cover(); this.clean(); const run = Road.load(s); this.run = run; this.save(); return this.resume(run); }

  // ───── bản đồ
  async map() {
    const run = this.run, M = run.map, fresh = !this.ms || this.ms.map.ch !== M.ch || this.ms.v !== this.fight.view; await this.cover(130); if (fresh && !M.at && M.ch > 1) this.card(); const id = this.open('map'); this.bar('map'); const v = await this.view(ARENA[run.s.ch]); if (id !== this.id) return;
    if (fresh) { const old = this.ms; const s = await this.swap(async () => new MapShot(v)); if (!s) return; old?.close(); this.ms = s; s.load(M); } else { const old = this.shot; this.shot = this.ms; if (old && old !== this.ms) old.close(); this.ms.map = M; this.ms.pan = 0; /* bấm đi ngay lúc máy còn lướt từ trùm về thì cú lướt bị bỏ dở: không trả về 0 là cả chương nhìn lệch, nút kế nằm sát mép dưới */ this.ms.enter(); }
    const s = this.ms, next = run.next, boss = M.rows.at(-1)[0].id; const slide = s.settle(!fresh); s.seat(); s.dress(this.topSpec()); s.foe(boss); s.prune([]); s.paint({ next, hov: null }); s.look(); s.aim();
    const labels = next.map((q) => { const n = run.node(q); return `<button class="rd__n k-${n.kind}" data-p="${q}" aria-label="${tr('node_' + n.kind)}"><b>${tr('node_' + n.kind)}</b></button>`; }).join(''); this.sEl.innerHTML = `${labels}<button class="rd__boss" data-p="${boss}"><small>${tr('node_trum')}</small><b>${esc(foeName(run.node(boss).foe))}</b></button><h2 class="rd__ask">${tr('where')}</h2>${this.undo ? `<button class="rd__undo" data-k="undo">${tr('tb_undo')}</button>` : ''}${run.s.first && M.ch === 1 ? `<div class="rd__sl rd__key">${this.signs(['dau', 'sap', 'la', 'quan'])}</div>` : ''}<div class="rd__sl rd__tip"></div>`;
    const key = this.sEl.querySelector('.rd__key'), tip = this.sEl.querySelector('.rd__tip'), bs = [...this.sEl.querySelectorAll('.rd__n')], bossEl = this.sEl.querySelector('.rd__boss');
    this.place = () => { if (this.busy) return; for (const b of bs) { const p = s.px1(b.dataset.p), r = Math.max(24, p.r); b.style.left = p.x + 'px'; b.style.top = p.y + 'px'; b.style.width = b.style.height = r * 2 + 'px'; b.classList.toggle('is-lo', Math.abs(s.P[b.dataset.p][0] - s.at(s.map.at)[0]) > 2.6); } const p = s.px1(boss); bossEl.style.left = p.x + p.r * 1.12 + 'px'; bossEl.style.top = p.y - p.r * 0.55 + 'px'; bossEl.hidden = next.includes(boss); if (this.peekEl?.isConnected) { const q = s.px1(this.peekEl.dataset.p), w = tip.offsetWidth, h = tip.offsetHeight, m = q.r * 1.25 + 14, R = key ? key.offsetLeft - 4 : innerWidth, left = q.x < innerWidth / 2 ? q.x - m - w : q.x + m; tip.style.left = Math.max(10, Math.min(R - w - 10, left < 10 ? q.x + m : left > R - w - 10 ? q.x - m - w : left)) + 'px'; tip.style.top = Math.max(this.barEl.offsetHeight + 14, Math.min(innerHeight - h - 14, q.y - h * 0.6)) + 'px'; } };
    this.onPeek = (q, b) => { this.el.classList.toggle('is-peek', !!q); clearTimeout(this.preT); if (!q) { s.paint({ hov: null }); return; } const n = run.node(q); if (n.foe) { s.foe(q); if (next.includes(q)) this.preT = setTimeout(() => this.ahead(q), 180); } s.paint({ hov: q }); void b; play('ui_click', { vol: 0.25, rate: 1.3 }); tip.className = `rd__sl rd__tip k-${n.kind}`; tip.innerHTML = `<h3>${tr('node_' + n.kind)}</h3>${n.foe ? `<b>${esc(foeName(n.foe))}</b>` : ''}${n.kind === 'trum' ? bossLines(n.foe) : `<p>${tr(FIGHT[n.kind] ? 'win_' + n.kind : 'do_' + n.kind)}</p>`}${next.includes(q) ? `<button data-k="go">${tr('go')}</button>` : ''}`; tip.classList.toggle('is-boss', n.kind === 'trum'); this.place(); };
    const bossLines = (f) => ['rule', 'counter'].map((k) => `boss_${f?.rival}_${k}`).filter((k) => TX[k] || has(k)).map((k, i) => `<p class="${i ? 'is-c' : ''}">${esc(TX[k] || W(k))}</p>`).join('') || `<p>${tr('win_trum')}</p>`;
    const got = this.wait(); this.onPick = async (k) => { if (this.barKey(k)) return; if (k === 'undo') { play('ui_reroll', { vol: 0.5, rate: 0.9 }); return this.unpick(); } const q = k === 'go' ? this.peekEl?.dataset.p : k; if (!next.includes(q)) return; this.undo = null; this.busy = 1; clearTimeout(this.preT); const n = run.node(q); play('f_motor', { vol: 0.5, rate: 1.2 }); this.el.classList.remove('is-peek'); this.el.classList.add('is-roll'); if (n.foe) { this.ahead(q); setTimeout(() => { if (id === this.id) this.cover(150); }, this.still ? 60 : 400); } await s.roll(q); run.go(q); s.map = run.map; this.save(); this.busy = 0; this.done(); };
    const loop = () => { if (id !== this.id) return; this.place?.(); requestAnimationFrame(loop); }; loop(); await raf(); await raf(); this.lit(); this.uncover(); for (const q of next) if (run.node(q).foe) new Image().src = faceOf(run.node(q).foe); /* xin tranh mặt địch từ bây giờ, kẻo vào trận khung mặt còn trống */ if (next.length > 1) lesson(this.meta, () => this.saveMeta(), 'fork', this.sEl, { who: esc(foeName(run.node(boss).foe)) }); slide?.(); if (fresh && !M.done.length && !M.at) { s.intro(); if (M.ch > 1) voice.story(['chapter:' + M.ch]); } const f0 = next.find((q) => run.node(q).foe); if (f0) this.preT = setTimeout(() => { for (const q of next) if (run.node(q).foe) s.foe(q); this.ahead(f0); }, fresh ? 300 : 60); await got;
  }

  // ───── mượn bàn lắp và trận của giải nhỏ (ui/first.js)
  lend() { const F = this.F, own = (this.own ||= { save: F.save, lit1: F.lit1 }); F._take(this.run); this.app.dataset.lg = this.run.s.ch; this.app.dataset.road = 1; if (this.fight.view) this.fight.view.closer = this.run.s.ch === 1 ? 0.84 : 1; /* chương 1 sân trống, máy quay sát hơn */ F.save = () => this.save(); F.blind = () => this.cover(); F.lit1 = () => { own.lit1.call(F); this.uncover(); }; return () => { F.blind = null; F.save = own.save; F.lit1 = own.lit1; }; }
  away() { this.shot?.leave(); if (this.shot && this.shot !== this.ms) this.shot.close(); this.shot = null; this.yield(); }
  async duel() { await this.cover(); this.away(); this.preId = this.preKey = null; const back = this.lend(), n = this.run.here, tries = this.run.map.tries?.[n?.id] || 0, robbed = !!this.run.s.taken; this.fight.voiceCtx = { hard: n?.kind === 'kinh', again: tries > 0 }; if (n?.kind === 'trum') voice.story(['boss:' + (n.foe.rival || String(n.foe.key || '').replace('rv:', ''))]); try { this.out = await this.F.duel(); } finally { back(); this.fight.voiceCtx = null; } if (this.out?.taken) voice.story(['snatch', 'theft']); else if (this.out?.won && robbed) voice.story(['back']); this.save(); if (this.run?.s.phase.kind !== 'parts') { await this.cover(); this.F.close(); } }
  async bench(what) { const F = this.F, live = F.on && F.from; if (!live) { await this.cover(); this.away(); } const back = this.lend(); let t = 0; if (what === 'stall') { F.from = null; t = setInterval(() => { if (F.shopOn) { clearInterval(t); F.goEl.lastChild.textContent = tr('leave'); } }, 60); } try { await F[what](); } finally { back(); clearInterval(t); } this.save(); if (this.run?.s.phase.kind !== 'fight') { await this.cover(); F.close(); F.from = null; } }

  // ───── các màn chưa có hình riêng (S vẽ sau): một bảng con trên nền bản đồ
  async panel(title, sub, opts, low = '') {
    const id = this.open('ask'), run = this.run; this.bar(); if (!this.shot) { if (this.ms) { this.shot = this.ms; this.ms.map = run.map; this.ms.enter(); this.ms.seat(); this.ms.dress(this.topSpec()); this.ms.paint({ next: [], hov: null }); } else { const v = await this.view(ARENA[run.s.ch]); if (id !== this.id) return new Promise(() => {}); const s = (this.ms = await this.swap(async () => new MapShot(v))); s.load(run.map); s.seat(); s.dress(this.topSpec()); s.paint({ next: [] }); } } else if (this.shot === this.ms) this.ms.paint({ next: [], hov: null });
    this.sEl.innerHTML = `<div class="rd__pn"><div class="rd__sl"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}<div class="rd__op">${opts.map((o, i) => `<button data-k="${i}" ${o.off ? 'disabled' : ''}>${o.img ? `<img src="${o.img}" alt="">` : ''}<b>${o.t}</b>${o.s ? `<small>${o.s}</small>` : ''}</button>`).join('')}</div>${low}</div></div>`;
    await raf(); this.lit(); this.uncover(); return new Promise((ok) => { this.onPick = (k) => { if (this.barKey(k)) return; const i = +k; if (!opts[i] || opts[i].off) return; play('ui_click'); this.onPick = null; ok(i); }; });
  }
  async ask(k) {
    const run = this.run, s = run.s, ph = s.phase, it = (x) => ({ img: thumb(x), t: esc(nick(x.id) || nameOf(x.id, x.tier)) }), byUid = (u) => run.owned.find((x) => x.uid === u);
    if (k === 'lost') { const l = [{ t: tr('again') }, ...(ph.on ? [{ t: tr('onward'), s: tr('onward_t') }] : [])], i = await this.panel(tr('lost_t'), '', l); return void (i ? run.onward() : run.again()); }
    if (k === 'quan') { const l = [...(ph.heal ? [{ t: tr('heal'), run: () => run.heal() }] : []), ...ph.up.map((u) => ({ ...it(byUid(u)), t: tr('up', { it: esc(nick(byUid(u).id)) }), run: () => run.upgrade(u) })), { t: tr('leave'), run: () => run.leave() }], i = await this.panel(tr('node_quan'), tr('tea_t'), l); play('heal'); return void l[i].run(); }
    if (k === 'event') { const e = run.event, i = await this.panel(tr(e.key), tr(e.key + '_t'), e.opts.map((o) => ({ t: tr(o.key), s: tr(o.key + '_t', { n: o.n, m: o.m }), off: !o.ok }))); const r = run.pickEvent(i); if (!r?.ok && run.s.phase.kind === 'event') run.leave(); return; }
    if (k === 'charm') { const i = await this.panel(tr('charm_t'), '', [...ph.opts.map((c) => ({ t: esc(tr('charm_' + c)), s: esc(tr(`charm_${c}_t`, { n: charmPower(c, 1, 0) })) })), { t: tr('none') }]); if (i === ph.opts.length) return void run.pick(-1); const j = s.ring.length < 2 ? 0 : await this.panel(tr('charm_on'), '', s.ring.map(it)); play('ui_merge'); if (!run.pick({ uid: s.ring[j].uid, charm: ph.opts[i] })?.ok) run.pick(-1); return; }
    if (k === 'upgrade' || k === 'transmute') { const l = k === 'upgrade' ? (run.metal || run.owned).filter((x) => x.tier < 3) : s.ring, i = await this.panel(tr('pick_up'), '', [...l.map(it), { t: tr('none') }]); if (i === l.length || !run.pick(l[i].uid)?.ok) { if (!run.pick(-1)?.ok) run.toMap(); } return; }
    if (k === 'training') { const i = await this.panel(tr('pick_one'), '', [...ph.opts.map((q) => ({ t: String(q) })), { t: tr('none') }]); return void run.pick(i === ph.opts.length ? -1 : i); }
    console.warn('chưa có màn cho', k); run.toMap();
  }
  async over() {
    const run = this.run, ph = run.s.phase; this.save(); let opened = [], got = {}; if (!run.s.counted) { const r = record(this.rec, run.s); this.meta.road = { ...r.meta, last: run.s.beast, best: Math.max(this.rec.best || 0, ph.score) }; opened = r.open; got = r; run.s.counted = 1; this.saveMeta(); localStorage.removeItem(KEY); } voice.story([ph.won ? 'victory' : 'defeat']); if (SCREENS.over) { const k = await SCREENS.over(this, got); this.run = null; return k === 'title' ? this.title() : this.spirits(); }
    play(ph.won ? 'victory' : 'defeat', { vary: 0 }); const i = await this.panel(tr(ph.won ? (ph.ch > 1 ? 'won_all' : 'won') : 'over'), [tr('score', { n: ph.score }), ...opened.map((b) => tr('open_new', { who: BEASTS[b].name }))].join('<br>'), [{ t: tr('new_run') }, { t: tr('title') }]); this.run = null; return i ? this.title() : this.spirits();
  }
  /** Từ Cài đặt: về màn mở đầu, chuyến đang chơi được giữ. */
  quit() { this.save(); this.title(); }
}
