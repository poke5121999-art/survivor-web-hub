// The two voices on screen and in the speakers: the storyteller (tell) and the ringside commentator (js/voice.js decides, this file says it).
// Everything is behind ONE switch, off for now: turn it on for everybody by setting ON to true, or for one visit with ?voice=1.
// Off = no strip, no style sheet, no second match, nothing saved and no row in the settings (the page still preloads js/data/voice-lines.js with all other modules).
import { Match } from '../sim/match.js';
import { soundPref, voiceOut, onPause } from '../audio.js';
import { Caller, Book, Memory, Seer, readTime } from '../voice.js';

const ON = false;
/** The storyteller's lines can be READ while the voices are off: only the strip, no recording is loaded, the commentator stays silent. */
const READ = true;
const VQ = new URL(import.meta.url).search, KEY = 'conquay.voice', DT = 1 / 120;
/** The battle music as it plays: -19.4 LUFS in the file, gain 0.741 (audio/manifest.json), so -22 by the numbers; as it leaves the game it is 2 louder against the voices (tools/voice-mix.mjs). `over` 9 gives 6 to 7 LU over the bed, measured (house ladder: 5 to 9), and the bed dips under it. */
export const MIX = { bed: -22, over: 9, dip: -5, down: 0.15, up: 0.7 };
const NAME = { en: { keeper: 'Old Keeper', commentator: 'Ringside' }, zh: { keeper: '老看守', commentator: '场边解说' } }, STORY_MAX = 9;
const mem = { get: () => localStorage.getItem(KEY), set: (t) => { try { localStorage.setItem(KEY, t); } catch { /* storage full or closed: only the memory of lines is lost */ } } };

const LES = () => document.querySelector('.rm__les');
class Voice {
  constructor() { this.on = ON || new URLSearchParams(location.search).get('voice') === '1'; this.tells = this.on || READ; this.off = 0; this.held = 0; this.buf = new Map(); this.pack = {}; this.asked = {}; this.st = { t: 0, v: 1, k0: 1, k1: 1, e0: 0, e1: 0 }; if (this.tells) this.ready = this.load(); }
  /** Seconds of the player's time; stands still while the fight is paused. */
  now() { return ((this.held || performance.now()) - this.off) / 1000; }
  async load() {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../css/voice.css', import.meta.url).pathname + VQ }));
    const { LINES, LUFS } = await import('../data/voice-lines.js'); this.lufs = LUFS; const L = window.CQLANG; if (L?.sub) for (const l of LINES) l.subtitle = L.sub(l.id) || l.subtitle; /* the words on the strip follow the language chosen; the voices speak English */ this.name = NAME[L?.lang] || NAME.en; this.book = new Book(LINES); this.mem = new Memory(mem);
    this.box = Object.assign(document.createElement('div'), { id: 'vo', hidden: true, innerHTML: '<p><b></b><span></span></p>' }); document.querySelector('#app').append(this.box); [this.who, this.txt] = this.box.firstChild.children;
    this.caller = new Caller({ book: this.book, mem: this.mem, log: (globalThis.VOICELOG ||= new URLSearchParams(location.search).has('voicelog') ? [] : null), out: { say: (l, d) => this.say(l, d), stop: () => this.hush(), len: (l) => this.len(l) } });
    onPause.add((on) => { if (on && !this.held) this.held = performance.now(); else if (!on && this.held) { this.off += performance.now() - this.held; this.held = 0; } this.src?.playbackRate.setValueAtTime(on ? 0 : 1, 0); });
  }

  // ───── one line, spoken or read
  /** Fetch the recordings of one speaker, behind everything else the page still wants. The storyteller's (small) with the first line he has; the commentator's only when a fight is ready on the screen (js/ui/fight.js). Until they are here, and if they never come, the line is read from the strip. */
  fetch(who) { if (!this.on) return null; return (this.asked[who] ||= this.ready.then(() => (this.book.lines.some((l) => l.speaker === who && l.size) ? fetch(new URL(`../../audio/voice/${who}.mp3`, import.meta.url).href.split('?')[0] + VQ, { priority: 'low' }) : null)).then((r) => { if (r && !r.ok) throw new Error('HTTP ' + r.status); return r?.arrayBuffer(); }).then((b) => { if (b) this.pack[who] = b; }).catch((e) => console.warn('voice recordings not loaded', who, e.message))); }
  sound(l) { return !!(l.size && this.pack[l.speaker] && soundPref.voice && soundPref.vol.voice > 0); }
  /** How long this line takes the player: the recording, or the time to read it. */
  len(l) { return this.sound(l) ? l.sec + 0.1 : readTime(l.subtitle); }
  say(l, d) {
    const id = (this.sayN = (this.sayN || 0) + 1), snd = this.sound(l); this.quiet();
    if (soundPref.subs) { this.who.textContent = this.name[l.speaker] || ''; this.txt.textContent = l.subtitle; this.box.dataset.who = l.speaker; this.box.hidden = false; this.box.style.translate = ''; this.box.style.opacity = 1; this.thin = false; const q = this.box.firstChild; this.at = { l: q.offsetLeft, t: this.box.offsetTop, w: q.offsetWidth, free: (this.box.clientWidth - q.offsetWidth) / 2 - (this.f?.bare ? 0.2 : 1) * parseFloat(getComputedStyle(this.box).paddingLeft) /* the big game has a button in each corner */, moved: 0, t0: 0 }; q.animate([{ opacity: 0, transform: 'translateY(.4em)' }, { opacity: 1, transform: 'none' }], { duration: 140, easing: 'ease-out' }); } else this.box.hidden = true;
    this.hideAt = this.now() + d; this.watch ||= setInterval(() => { if (this.now() >= this.hideAt) this.hush(); }, 50);
    if (snd) this.audio(l).then((b) => { const o = voiceOut(); if (!b || !o || id !== this.sayN || !this.watch) return; const s = o.ctx.createBufferSource(), g = o.ctx.createGain(); s.buffer = b; g.gain.value = 10 ** ((MIX.bed + MIX.over - this.lufs) / 20); s.connect(g); g.connect(o.bus); s.start(); this.src = s; this.srcG = g; o.dip(MIX.dip, MIX.down); }).catch((e) => console.warn('voice line not loaded', l.id, e.message));
  }
  /** Take the strip away and fade the voice within 60 ms. */
  hush() { clearInterval(this.watch); this.watch = 0; this.box.hidden = true; this.quiet(); const f = this.told; this.told = null; f?.(); }
  quiet() { const s = this.src; if (!s) return; this.src = null; const o = voiceOut(), t = o.ctx.currentTime; this.srcG.gain.setTargetAtTime(0, t, 0.015); s.stop(t + 0.08); o.dip(0, MIX.up); }
  /** Decoded recordings, the last twelve kept. */
  audio(l) { let p = this.buf.get(l.id); if (p) return p; const o = voiceOut(); if (!o) return Promise.resolve(null); p = o.ctx.decodeAudioData(this.pack[l.speaker].slice(l.at, l.at + l.size)); this.buf.set(l.id, p); p.catch(() => this.buf.delete(l.id)); if (this.buf.size > 12) this.buf.delete(this.buf.keys().next().value); return p; }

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
  async story(list, once = 0) { if (!this.tells) return; const id = (this.stN = (this.stN || 0) + 1); await this.ready; for (let i = 0; i < 60 && (this.caller.ending || LES() || (this.watch && !this.told)); i++) await new Promise((ok) => setTimeout(ok, 100)); if (LES() || id !== this.stN) return; /* a lesson for the newcomer stands on the screen: two texts of the keeper at once are one too many */ this.heard ||= new Set(); for (const m of list) { if (id !== this.stN || (once && this.heard.has(m))) continue; this.heard.add(m); if (!(await this.tell(m)) && this.cut) return; } }

  // ───── the fight (called by js/ui/fight.js)
  /** Tops are known: look ahead for the ultimates while the player is still getting ready, 3 ms at a time. By hand (auto off) nobody can know, then the rage bars are the guide. */
  scout(me, foe, seed) { if (!this.on) return; const id = (this.scN = (this.scN || 0) + 1); this.seen = [null, null]; if (!me.auto) return; const w = [0, 1].map((c) => new Seer(new Match(me, foe, seed), c)), go = () => { if (id !== this.scN) return; const i = this.want ?? (this.seen[0] ? 1 : 0); if (this.seen[i]) return; if (w[i].work(3, () => performance.now())) { this.seen[i] = w[i].plan; if (this.want === i) this.caller.foresee(w[i].plan); } setTimeout(go, 12); }; this.want = undefined; setTimeout(go, 200); }
  /** `f`: the fight screen, its match about to start. f.voiceCtx (optional): { hard, again, odds } from whoever starts the fight. */
  begin(f) {
    if (!this.on || !this.caller) return; this.f = f; const m = f.m, a = m.t[0].spec, b = m.t[1].spec, one = window.CQ?.first?.on ? window.CQ.first : null; this.hush();
    this.caller.begin(this.now(), { core: a.core, rival: b.rival || (one && one.run?.s.n === 0 ? 'nap-keng' : ''), links: a.links, odds: one?.tug?.p, again: !!b.worn, ...f.voiceCtx }); this.want = m.t[0].taut ? 1 : 0; if (this.seen?.[this.want]) this.caller.foresee(this.seen[this.want]);
  }
  event(e) { if (!this.on) return; this.caller?.on(e, this.now()); if (e.k === 'ko' && this.caller) this.fin ||= setInterval(() => { if (this.caller.ending) this.caller.tick(this.now(), this.st); else { clearInterval(this.fin); this.fin = 0; this.caller.live = false; } }, 50); } // the finish has its own clock: the last beat may fall after the fight screen has gone
  tick() {
    const f = this.f, c = this.caller, v = f?.view; if (!c?.live || c.over || this.held || v?.match !== f.m) return; if (f.m.over && v.phase !== 'fight' && v.phase !== 'ko') return this.leave(); // skipped to the end: no knock-out was seen
    const s = this.st, a = v.hud(0); s.k0 = a.lock / a.lockMax; s.e0 = a.energy; const b = v.hud(1); s.k1 = b.lock / b.lockMax; s.e1 = b.energy; s.t = (v.sn || 0) * DT; s.v = f.slowed ? f.speed * 0.25 : f.speed; c.tick(this.now(), s); if (!this.box.hidden) { let on = false; for (let i = 0; i < 2; i++) { const d = v.disc(i); if (this.at.free > 0) this.dodge(d); on = on || this.meets(d, 1.1, 0.8); } if (on !== this.thin) { this.thin = on; this.box.style.opacity = on ? 0.4 : 1; } }
  }
  /** Is a top (seen from above at a slant: flatter than round) under the strip? */
  meets(d, kx, ky) { const a = this.at, x = a.l + a.moved * a.free; return !!d && d.y + d.r * ky > a.t && d.x + d.r * kx > x && d.x - d.r * kx < x + a.w; }
  /** A top comes down to the foot of the screen, where the strip is: the strip steps aside, away from it, twice a second at most. Where stepping aside does not help (a top at each end), the strip turns see-through instead (tick). */
  dodge(d) { const a = this.at; if (!this.meets(d, 1.5, 1.6) || this.now() - a.t0 < 0.5) return; const to = d.x > a.l + a.w / 2 ? -1 : 1; if (to === a.moved) return; a.moved = to; a.t0 = this.now(); this.box.style.translate = to * a.free + 'px 0'; }
  leave() { this.scN++; if (this.caller?.live && !this.caller.over) this.caller.leave(); }
}
export const voice = new Voice();
window.CQVOICE = voice;
