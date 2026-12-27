// The two voices on screen and in the speakers: the storyteller (tell) and the ringside commentator (js/voice.js decides, this file says it).
// The commentator is OFF until the player switches him on with the Voices setting (owner, 27/12 19:22: his calls say nothing). Off = he neither speaks nor writes, and nothing is looked ahead or loaded for him. ?voice=1 switches him on for one visit, ?voice=0 takes the whole engine out, both for measuring.
// The storyteller is read, not heard (KEEPER). One strip for both, so they can never lie on each other: while he tells, no call is spoken; a story waits for the end of a call.
import { Match } from '../sim/match.js';
import { soundPref, voiceOut, onPause } from '../audio.js';
import { Caller, Book, Memory, RULES, readTime } from '../voice.js';
import { Trace, Crier, screenClock, planning } from '../call.js';

const ON = true, KEEPER = false;
/** The storyteller's lines can be READ while the voices are off: only the strip, no recording is loaded, the commentator stays silent. */
const READ = true;
const VQ = new URL(import.meta.url).search, KEY = 'conquay.voice', DT = 1 / 120;
/** The battle music as it plays: -19.4 LUFS in the file, gain 0.741 (audio/manifest.json), so -22 by the numbers; as it leaves the game it is 2 louder against the voices (tools/voice-mix.mjs). `over` 9 gives 6 to 7 LU over the bed, measured (house ladder: 5 to 9), and the bed dips under it. */
export const MIX = { bed: -22, over: 9, dip: -5, down: 0.15, up: 0.7 };
const NAME = { en: { keeper: 'Old Keeper', commentator: 'Ringside' }, zh: { keeper: '老看守', commentator: '场边解说' } }, STORY_MAX = 9;
const mem = { get: () => localStorage.getItem(KEY), set: (t) => { try { localStorage.setItem(KEY, t); } catch { /* storage full or closed: only the memory of lines is lost */ } } };

const LES = () => document.querySelector('.rm__les');
class Voice {
  constructor() { const q = new URLSearchParams(location.search).get('voice'); this.on = ON ? q !== '0' : q === '1'; this.force = q === '1'; this.tells = this.on || READ; this.off = 0; this.held = 0; this.buf = new Map(); this.pack = {}; this.asked = {}; this.st = { t: 0, v: 1, k0: 1, k1: 1, e0: 0, e1: 0 }; if (this.tells) this.ready = this.load(); }
  /** Does the player want the commentator? */
  get talks() { return this.on && (this.force || soundPref.voice === true); }
  /** Seconds of the player's time; stands still while the fight is paused. */
  now() { return ((this.held || performance.now()) - this.off) / 1000; }
  async load() {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../css/voice.css', import.meta.url).pathname + VQ }));
    const { LINES, LUFS } = await import('../data/voice-lines.js'); this.lufs = LUFS; const L = window.CQLANG; if (L?.sub) for (const l of LINES) l.subtitle = L.sub(l.id) || l.subtitle; /* the words on the strip follow the language chosen; the voices speak English */ this.name = NAME[L?.lang] || NAME.en; if (this.talks) await this.pieces(); this.book = new Book(LINES); this.mem = new Memory(mem);
    this.box = Object.assign(document.createElement('div'), { id: 'vo', hidden: true, innerHTML: '<p><b></b><span></span></p>' }); document.querySelector('#app').append(this.box); [this.who, this.txt] = this.box.firstChild.children;
    this.caller = new Caller({ book: this.book, mem: this.mem, log: (globalThis.VOICELOG ||= new URLSearchParams(location.search).has('voicelog') ? [] : null), out: { say: (l, d) => this.say(l, d), stop: () => this.hush(), len: (l) => this.len(l) } });
    const why = new Set(), hold = (k, on) => { const was = why.size; on ? why.add(k) : why.delete(k); if (!was === !why.size) return; if (why.size) { const t = this.now(); this.cry?.hold(t, this.f?.view?.sn || 0); this.held = performance.now(); } else { this.off += performance.now() - this.held; this.held = 0; } this.src?.playbackRate.setValueAtTime(why.size ? 0 : this.rate || 1, 0); };
    onPause.add((on) => hold('menu', on)); document.addEventListener('visibilitychange', () => hold('tab', document.hidden));
  }

  /** His words stand on the strip, so the screen below need not write them a second time. */
  get reads() { return this.tells && !!soundPref.subs; }
  /** His short pieces, only for those who want him. */
  pieces() { return (this.got ||= import('../data/call-lines.js').then((m) => { this.pairs = m.PAIRS; return m.CALLS; }, () => []).then((l) => { this.callBy = new Map(l.map((x) => [x.id, x])); this.calls = l; })); }

  // ───── one line, spoken or read
  /** Fetch the recordings of one speaker, behind everything else the page still wants. The storyteller's (small) with the first line he has; the commentator's only when a fight is ready on the screen (js/ui/fight.js). Until they are here, and if they never come, the line is read from the strip. */
  fetch(who) { if (!this.on || (who === 'keeper' ? !KEEPER : !this.talks)) return null; return (this.asked[who] ||= this.ready.then(() => who === 'calls' && this.pieces()).then(() => ((who === 'calls' ? this.calls.length : this.book.lines.some((l) => l.speaker === who && l.size)) ? fetch(new URL(`../../audio/voice/${who}.mp3`, import.meta.url).href.split('?')[0] + VQ, { priority: 'low' }) : null)).then((r) => { if (r && !r.ok) throw new Error('HTTP ' + r.status); return r?.arrayBuffer(); }).then((b) => { if (b) this.pack[who] = b; }).catch((e) => console.warn('voice recordings not loaded', who, e.message))); }
  sound(l) { return !!((KEEPER || l.speaker !== 'keeper') && l.size && this.pack[l.speaker] && this.talks); }
  /** How long this line takes the player: the recording, or the time to read it. */
  len(l) { return this.sound(l) ? l.sec + 0.1 : readTime(l.subtitle); }
  say(l, d) {
    if (l.speaker === 'commentator' && LES()) return; // a lesson for the newcomer comes first
    const id = (this.sayN = (this.sayN || 0) + 1), snd = this.sound(l); this.quiet();
    if (soundPref.subs) { this.who.textContent = this.name[l.speaker] || ''; this.txt.textContent = l.subtitle; this.box.dataset.who = l.speaker; this.box.hidden = false; this.box.style.translate = ''; this.box.style.opacity = 1; this.thin = false; this.fit(); const q = this.box.firstChild; this.at = { l: q.offsetLeft, t: this.box.offsetTop, w: q.offsetWidth, free: (this.box.clientWidth - q.offsetWidth) / 2 - (this.f?.bare ? 0.2 : 1) * parseFloat(getComputedStyle(this.box).paddingLeft) /* the big game has a button in each corner */, moved: 0, t0: 0 }; q.animate([{ opacity: 0, transform: 'translateY(.4em)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); } else this.box.hidden = true;
    this.hideAt = this.now() + d; this.watch ||= setInterval(() => { if (this.now() >= this.hideAt) this.hush(); else this.fit(); }, 100);
    if (snd) this.audio(l).then((b) => { const o = voiceOut(); if (!b || !o || id !== this.sayN || !this.watch) return; const s = o.ctx.createBufferSource(), g = o.ctx.createGain(); s.buffer = b; g.gain.value = 10 ** ((MIX.bed + MIX.over - this.lufs) / 20); s.connect(g); g.connect(o.bus); s.start(); this.src = s; this.srcG = g; this.rate = 1; o.dip(MIX.dip, MIX.down); o.under(o.ctx.currentTime, o.ctx.currentTime + l.sec); }).catch((e) => console.warn('voice line not loaded', l.id, e.message));
  }
  /** Take the strip away and fade the voice within 60 ms. */
  hush() { clearInterval(this.watch); this.watch = 0; this.box.hidden = true; this.quiet(); const f = this.told; this.told = null; f?.(); }
  quiet() { const s = this.src; if (!s) return; this.src = null; const o = voiceOut(), t = o.ctx.currentTime; this.srcG.gain.setTargetAtTime(0, t, 0.015); s.stop(t + 0.08); o.free(); if (!this.cry) o.dip(0, MIX.up); }
  /** Decoded recordings, the last twelve kept. */
  audio(l) { const from = this.pack[l.speaker || 'calls']; let p = this.buf.get(l.id); if (p) return p; const o = voiceOut(); if (!o) return Promise.resolve(null); p = o.ctx.decodeAudioData(from.slice(l.at, l.at + l.size)); this.buf.set(l.id, p); p.catch(() => this.buf.delete(l.id)); if (this.buf.size > 24) this.buf.delete(this.buf.keys().next().value); return p; }

  // ───── the storyteller
  /** Tell one line, by id ('k_open_1') or by moment ('chapter:2': the one unheard longest). Resolves when it is over: true told to the end, false skipped (any press or key, which still does its own work) or nothing to tell. */
  async tell(id) {
    if (!this.tells) return false; await Promise.race([this.fetch('keeper'), new Promise((ok) => setTimeout(ok, 1500))]); await this.ready; const why = {}, l = this.book.id.get(id) || this.book.pick(id, { n: this.mem.n, h: this.mem.h, free: () => true }, STORY_MAX, (x) => this.len(x), why); if (!l || (!soundPref.subs && !this.sound(l))) return false;
    this.hush(); this.caller.mute = true; if (this.caller.speaking) this.caller.speaking = null; this.mem.said(l.id); const d = Math.min(STORY_MAX, this.len(l) + 0.3), t0 = this.now(); let cut = (this.cut = false); const skip = (e) => { if (e.isTrusted === false && !globalThis.VOICELOG) return; cut = this.cut = true; this.hush(); };
    globalThis.VOICELOG?.push({ t: +t0.toFixed(2), n: this.mem.n, k: 'tell', trig: id, x: l.id, d: +d.toFixed(2), text: l.subtitle });
    await new Promise((ok) => { this.say(l, d); this.told = ok; addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true); });
    removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); this.caller.mute = false; globalThis.VOICELOG?.push({ t: +this.now().toFixed(2), n: this.mem.n, k: 'told', x: l.id, cut, d: +(this.now() - t0).toFixed(2) }); return !cut;
  }

  /** Several moments one after another, for the screens of the journey: nothing waits for it. It lets a finish of the commentator end first; a press skips all that is left; a newer story takes the place of an older one. `once`: not again until the page is loaded anew. */
  async story(list, once = 0) { if (!this.tells) return; const id = (this.stN = (this.stN || 0) + 1); await this.ready; for (let i = 0; i < 80 && (this.caller.ending || this.cry || LES() || (this.watch && !this.told)); i++) await new Promise((ok) => setTimeout(ok, 100)); if (LES() || id !== this.stN) return; /* a lesson for the newcomer stands on the screen: two texts of the keeper at once are one too many */ this.heard ||= new Set(); for (const m of list) { if (id !== this.stN || (once && this.heard.has(m))) continue; this.heard.add(m); if (!(await this.tell(m)) && this.cut) return; } }

  // ───── the fight (called by js/ui/fight.js)
  /** Tops are known: run the fight ahead and write the call for it while the player is still getting ready, 3 ms at a time; first as the tops stand (at the speed chosen), then with the pulled cord, then the speeds for a change of mind. By hand (auto off) nobody can know: then js/voice.js follows what really happens. */
  scout(me, foe, seed) {
    const id = (this.scN = (this.scN || 0) + 1); this.jobs = null; if (!me.auto || !this.talks) return; this.pieces(); const J = (this.jobs = [0, 1].map((c) => ({ c, tr: null, P: {} }))); this.want = undefined;
    const spd = () => this.f?.speed || +(localStorage.getItem('conquay.speed') || 1), heard = (l) => { const a = this.mem.h[l]; return a !== undefined && this.mem.n + 1 - a < RULES.fights; }; let work = null; const T = (globalThis.VOICELOG ? (this.cost = { max: 0, sum: 0, n: 0 }) : null);
    const task = () => { for (const j of this.want == null ? J : [J[this.want]]) { if (!j.tr) return { j, w: new Trace(new Match(me, foe, seed), j.c) }; const s = spd(); if (!j.P[s]) return { j, s }; } for (const s of [1, 2]) { const j = J[this.want ?? 0]; if (!j.P[s]) return { j, s }; } return null; };
    const go = () => {
      if (id !== this.scN || this.jobs !== J) return; if (!this.calls) return void setTimeout(go, 60); const fight = this.cry?.zero != null, t0 = performance.now(), end = t0 + (fight ? 2 : 3); work ||= task(); if (!work) return; const { j, w, s } = work; if (this.want != null && j.c !== this.want) { work = null; return void setTimeout(go, 0); }
      if (w) { if (w.work(end - performance.now(), () => performance.now())) { j.tr = w; work = null; } }
      else { if (!work.g) { const R = screenClock(j.tr.ev, j.tr.m.n, s); work.R = R; work.g = planning(j.tr, R, this.calls, { foe: foe.rival, core: me.core, links: j.tr.m.t[0].spec.links, pairs: this.pairs, heard }); } let r; do r = work.g.next(); while (!r.done && performance.now() < end); if (r.done) { j.P[s] = { ...r.value, R: work.R }; work = null; } }
      if (T) { const d = performance.now() - t0; T.max = Math.max(T.max, d); T.sum += d; T.n++; } setTimeout(go, fight ? 34 : 12);
    }; setTimeout(go, 200);
  }
  /** `f`: the fight screen, its match about to start. f.voiceCtx (optional): { hard, again, odds } from whoever starts the fight. */
  begin(f) {
    this.f = f; this.end(); if (!this.talks || !this.caller) return; const m = f.m, a = m.t[0].spec, b = m.t[1].spec, one = window.CQ?.first?.on ? window.CQ.first : null; if (!this.told) this.hush();
    if (this.jobs && a.auto && !m.t[0].hand) { this.want = m.t[0].taut ? 1 : 0; this.mem.fight(); const j = this.jobs[this.want]; this.cryer = j; return; }
    this.caller.begin(this.now(), { core: a.core, rival: b.rival || (one && one.run?.s.n === 0 ? 'nap-keng' : ''), links: a.links, odds: one?.tug?.p, again: !!b.worn, ...f.voiceCtx });
  }
  /** The planned call is over or given up. */
  end() { const c = this.cry; this.cry = this.cryer = this.t0 = null; this.logS = 0; clearTimeout(this.more); if (!c) return; c.silence('left'); this.dipped = 0; voiceOut()?.dip(0, MIX.up); globalThis.VOICELOG?.push({ k: 'end', why: c.why }); }
  event(e) {
    if (!this.on || !this.caller) return; if (this.cryer) { if (e.k === 'fight') { this.t0 = this.now(); this.run(); } if (this.cry) this.cry.event(e); else if (e.k === 'ko') this.end(); return; }
    this.caller.on(e, this.now()); if (e.k === 'ko') this.fin ||= setInterval(() => { if (this.caller.ending) this.caller.tick(this.now(), this.st); else { clearInterval(this.fin); this.fin = 0; this.caller.live = false; } }, 50); // the finish has its own clock: the last beat may fall after the fight screen has gone
  }
  tick() {
    if (this.cryer) return this.run(); const f = this.f, c = this.caller, v = f?.view; if (!c?.live || c.over || this.held || v?.match !== f.m) return; if (f.m.over && v.phase !== 'fight' && v.phase !== 'ko') return this.leave(); // skipped to the end: no knock-out was seen
    const s = this.st, a = v.hud(0); s.k0 = a.lock / a.lockMax; s.e0 = a.energy; const b = v.hud(1); s.k1 = b.lock / b.lockMax; s.e1 = b.energy; s.t = (v.sn || 0) * DT; s.v = f.slowed ? f.speed * 0.25 : f.speed; c.tick(this.now(), s); if (!this.box.hidden) { let on = false; for (let i = 0; i < 2; i++) { const d = v.disc(i); if (this.at.free > 0) this.dodge(d); on = on || this.meets(d, 1.1, 0.8); } if (on !== this.thin) { this.thin = on; this.box.style.opacity = on ? 0.4 : 1; } }
  }
  /** On the journey's screens a question stands at the foot on the left and a button on the right: the strip takes what is free between them; where that is too narrow it hangs under the bar at the top. */
  fit() {
    const s = this.box.style, R = document.querySelector('#road'), W = innerWidth, seen = (e) => { const c = e.getBoundingClientRect(); return c.width && (e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true) ? c : null; }; if (!R || R.hidden || !R.querySelector) return; const ask = [...R.querySelectorAll('.rd__ask')].find(seen);
    if (!ask || R.dataset.mode === 'spirit') { if (this.fitted) { s.paddingLeft = s.paddingRight = s.top = s.bottom = ''; this.fitted = 0; } return; }
    const q = seen(ask), row = [q.top - 4, innerHeight]; let lo = q.right, hi = W; for (const e of [...R.querySelectorAll('button,.rd__lg'), ...document.querySelectorAll('#first .ft__go,#first .ft__flip')]) { const c = seen(e); if (!c || c.bottom < row[0] || c.top > row[1] || c.width > W * 0.6) continue; if (c.left + c.width / 2 > W / 2) hi = Math.min(hi, c.left); else lo = Math.max(lo, c.right); }
    this.fitted = 1; const wide = hi - lo > Math.max(300, W * 0.28); s.paddingLeft = wide ? lo + 14 + 'px' : '4vw'; s.paddingRight = wide ? W - hi + 14 + 'px' : '4vw'; if (wide) { s.top = 'auto'; s.bottom = 'calc(1.5vh + var(--sab,0px))'; } else { const b = R.querySelector('.rd__bar'), c = b && seen(b); s.top = (c ? c.bottom : 40) + 6 + 'px'; s.bottom = 'auto'; }
  }
  /** Is a top (seen from above at a slant: flatter than round) under the strip? */
  meets(d, kx, ky) { const a = this.at, x = a.l + a.moved * a.free; return !!d && d.y + d.r * ky > a.t && d.x + d.r * kx > x && d.x - d.r * kx < x + a.w; }
  /** A top comes down to the foot of the screen, where the strip is: the strip steps aside, away from it, twice a second at most. Where stepping aside does not help (a top at each end), the strip turns see-through instead (tick). */
  dodge(d) { const a = this.at; if (!this.meets(d, 1.5, 1.6) || this.now() - a.t0 < 0.5) return; const to = d.x > a.l + a.w / 2 ? -1 : 1; if (to === a.moved) return; a.moved = to; a.t0 = this.now(); this.box.style.translate = to * a.free + 'px 0'; }
  // ───── the planned call (js/call.js)
  /** Many times a second: tell the crier where the picture is; he hands over what is due. */
  run() {
    clearTimeout(this.more); const j = this.cryer, f = this.f, v = f?.view; if (!j) return; this.more = setTimeout(() => this.run(), 60); if (this.held || this.t0 == null) return;
    if (!this.cry) { if (!j.tr || !Object.keys(j.P).length) return; this.cry = new Crier(j.tr, (s) => j.P[s] || null, { say: (c, d) => this.speak(c, d), cancel: () => this.unsay() }); this.cry.start(this.t0); }
    const c = this.cry; if (!this.talks) return this.end(); c.tick(this.now(), { sn: v?.sn || 0, speed: f.speed, live: !!f.m && v?.match === f.m && v.phase === 'fight' }); if (c.speed !== this.logS && globalThis.VOICELOG) { this.logS = c.speed; const P = j.P[c.speed]; if (P) globalThis.VOICELOG.push({ k: 'plan', thread: P.thread, share: P.share, K: P.K, cues: P.cues, speed: c.speed, cost: this.cost }); } if (this.pack.calls && c.cues && c.cues !== this.asking) { this.asking = c.cues; for (const q of c.cues) this.audio(this.callBy.get(q.id)); }
    if (c.over && !this.watch) this.end();
  }
  /** Hand one call to the sound card, to start in d seconds, and put its words on the strip at that moment. */
  speak(c, d) {
    if (this.told || LES()) return; /* the storyteller or a lesson is being read */ const l = this.callBy.get(c.id), id = (this.spN = (this.spN || 0) + 1), rate = c.rate || 1, when = this.now() + d; this.mem.said(l.id); const o = voiceOut();
    if (this.pack.calls && o) this.audio(l).then((b) => { if (!b || id !== this.spN || this.held) return; const w = Math.max(0, when - this.now()), t = o.ctx.currentTime + w, s = o.ctx.createBufferSource(), g = o.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = 10 ** ((MIX.bed + MIX.over + 14 + c.heat) / 20); /* hot moments: a little faster, higher and louder */ s.connect(g); g.connect(o.bus); s.start(t); this.src = s; this.srcG = g; this.rate = rate; if (!this.dipped) { this.dipped = 1; o.dip(MIX.dip, 0.25); } o.under(t, t + l.sec / rate, c.hit != null ? t + l.punch / rate : null); const at = when - this.t0; globalThis.VOICELOG?.push({ k: 'call', x: l.id, ms: performance.now() + w * 1000, rate, at, punch: at + l.punch / rate, sec: l.sec / rate, n: c.n, on: c.hit != null, text: l.subtitle }); }).catch((e) => console.warn('call not loaded', l.id, e.message));
    clearTimeout(this.showT); this.showT = setTimeout(() => { if (id !== this.spN || this.held || LES()) return; if (soundPref.subs) { this.who.textContent = this.name.commentator; this.txt.textContent = window.CQLANG?.sub?.(l.id) || l.subtitle; this.box.dataset.who = 'commentator'; this.box.dataset.heat = c.heat; this.box.style.translate = ''; this.box.style.opacity = 1; this.box.hidden = false; this.fit(); const q = this.box.firstChild; this.at = { l: q.offsetLeft, t: this.box.offsetTop, w: q.offsetWidth, free: 0, moved: 0, t0: 0 }; } this.hideAt = this.now() + l.sec / rate + 0.4; clearInterval(this.watch); this.watch = setInterval(() => { if (this.now() < this.hideAt && !LES()) return this.fit(); clearInterval(this.watch); this.watch = 0; this.box.hidden = true; /* only the strip: the next line may already wait on the sound card */ }, 50); }, d * 1000);
  }
  /** Take back a call that is waiting, or fade the one being spoken. */
  unsay() { this.spN = (this.spN || 0) + 1; clearTimeout(this.showT); if (this.told) return; clearInterval(this.watch); this.watch = 0; this.box.hidden = true; this.quiet(); }
  leave() { if (this.cryer && !this.cry?.ko) this.end(); /* after a knock-out the last words may fall when the screen has gone */ this.scN = (this.scN || 0) + 1; if (this.caller?.live && !this.caller.over) this.caller.leave(); }
}
export const voice = new Voice();
window.CQVOICE = voice;
