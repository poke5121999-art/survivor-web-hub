// The two voices, as pure rules: WHEN a line is spoken and WHICH one. No DOM, no sound, no clock of its own (js/ui/voice.js brings those),
// so test/con-quay-voice.mjs can run whole fights through it. It only listens: nothing here ever writes to a match.
// All times are real seconds of the player (speech does not get faster at x2); `plan` and `st.t` are seconds of the fight.
import { endOf } from './data/verbs.js';

export const RULES = {
  gap: 3.5,      // from the start of one line to the start of the next
  breath: 0.4,   // and never closer than this to the end of the last one
  fights: 3,     // a line is heard at most once in any run of this many fights
  after: 0.2,    // quiet after the ultimate has landed, before anybody speaks
  hushMax: 7,    // an ultimate that never lands (the fight ended, the foe left) stops holding the silence after this
  slots: 4,      // how many moments may wait at once
  koWait: 0.35,  // the knock-out cuts the line being spoken, then this long until its own line
  koRoom: 1.3,   // do not start a line this close to the knock-out
  lead: 0.08, hold: 0.5, back: 0.25, big: 0.1, stun: 0.4, wall: 1.2, linkT: 1, narrow: 0.12, upset: 0.45, quick: 6, holdFor: 5, holdQuiet: 3, name: 0.5, quiet: 6, quietRage: 80, streak: 3,
};
/** How long a moment stays worth talking about (s). Older than this and it is dropped. SCRIPT.md: 1.2 at most, less for what is over in a blink. */
const LIFE = { contact: 1, stun: 1, freeze: 1, dodge: 0.9, wall: 0.8, quiet: 0.3, hold_me: 0.3, hold_foe: 0.3 }, LIFE_MAX = 1.2;
/** Used when the data file gives a line no priority. */
const PRI = { ult: 9, ko: 9, comeback_me: 8, clutch: 8, low_me: 7, comeback_foe: 7, late: 7, enter: 6, low_foe: 6, contact: 5, lead_me: 5, lead_foe: 5, combo: 5, link: 5, big_me: 4, big_foe: 4, part_foe: 4, part_me: 4, hold_me: 2, hold_foe: 2, quiet: 1 };
/** What a new moment makes untrue. */
const UNDO = { lead_me: ['lead_foe', 'comeback_foe'], comeback_me: ['lead_foe', 'comeback_foe'], lead_foe: ['lead_me', 'comeback_me'], comeback_foe: ['lead_me', 'comeback_me'], clutch: ['low_me', 'low_foe'] };

/** Reading time of a subtitle: about 17 letters or 7 Chinese signs a second, plus a moment to find the strip. */
export function readTime(s) { let han = 0; for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x2e7f) han++; return Math.max(1.3, Math.min(9, 0.6 + han / 7 + (s.length - han) / 17)); }

/** What has been said, across fights and reloads. `store`: { get(), set(text) }. */
export class Memory {
  constructor(store) { this.store = store; let o = null; try { o = JSON.parse(store.get() || 'null'); } catch { /* broken save: start clean */ } this.n = o?.n | 0; this.h = o?.h || {}; this.w = o?.w | 0; this.f = o?.f || {}; }
  save() { this.store.set(JSON.stringify({ n: this.n, h: this.h, w: this.w, f: this.f })); }
  fight() { this.n++; for (const k in this.h) if (this.n - this.h[k] > 60) delete this.h[k]; this.save(); }
  free(id) { const a = this.h[id]; return a === undefined || this.n - a >= RULES.fights; }
  said(id) { this.h[id] = this.n; this.save(); }
}
/** Lines by trigger; `pick` takes the one unheard for the longest time. */
export class Book {
  constructor(lines) { this.lines = lines; this.id = new Map(); this.by = new Map(); for (const l of lines) { this.id.set(l.id, l); let a = this.by.get(l.trigger); if (!a) this.by.set(l.trigger, (a = [])); a.push(l); } }
  has(trig) { return this.by.has(trig); }
  /** The oldest free line of `trig` that is over within `room` seconds. `why.k` tells what was missing when there is none. */
  pick(trig, mem, room, len, why) {
    const a = this.by.get(trig); why.k = 'no line'; if (!a) return null; let best = null, old = Infinity, i0 = mem.n % a.length;
    for (let j = 0; j < a.length; j++) { const l = a[(i0 + j) % a.length]; if (!mem.free(l.id)) { if (why.k === 'no line') why.k = 'heard'; continue; } if (len(l) > room) { why.k = 'no room'; continue; } const at = mem.h[l.id] ?? -1; if (at < old) { old = at; best = l; } }
    return best;
  }
}

/** One ringside commentator. `out`: { say(line, seconds), stop(), len(line) → seconds }. `log`: null or an array to fill. */
export class Caller {
  constructor({ book, mem, out, log = null }) {
    this.book = book; this.mem = mem; this.out = out; this.log = log; this.why = { k: '' }; this.len = (l) => out.len(l);
    this.q = Array.from({ length: RULES.slots }, () => ({ on: false, trig: '', sub: '', pri: 0, at: 0, to: 0 })); this.live = false; this.mute = false; this.hit = new Float64Array(6); this.lk = [];
    this.end = this.start = -99;
  }
  note(k, trig, x, now) { this.log?.push({ t: +now.toFixed(2), n: this.mem.n, k, trig, x }); }
  /** A fight begins. ctx: { rival, core: [mine, theirs], links, odds, again, hard }. */
  begin(now, ctx) {
    this.mem.fight(); this.ctx = ctx; this.live = true; this.over = false; for (const s of this.q) s.on = false;
    this.end = Math.min(this.end, now); this.speaking = null; this.start = -99; this.hush = [0, 0]; this.quietTo = 0; this.side = 0; this.want = 0; this.wantAt = 0; this.lo = this.hi = 0; this.last = [false, false]; this.touched = false; this.sideAt = now; this.idle = now; this.koAt = 0; this.ko = null; this.plan = null; this.t = 0; this.st = null; this.rate = undefined;
    this.hit.fill(-99); this.lk.length = 0; for (const l of ctx.links || []) this.lk.push({ a: l.a, b: l.b, k: 'link:' + l.k, done: !this.book.has('link:' + l.k) });
    // who comes in: always for a new face; for somebody we know, every other fight is left to the first contact
    const key = ctx.rival || 'x', met = this.mem.f[key] | 0; this.mem.f[key] = met + 1; this.opened = !!(ctx.again || ctx.hard || met % 2 === 0); if (this.opened) this.add(ctx.again ? 'enter_again' : ctx.hard ? 'enter_hard' : 'enter', now, ctx.rival);
  }
  /** Seconds of the fight at which ultimates come, worked out beforehand on a second match; null: guess from the rage bars. */
  foresee(plan) { this.plan = plan; }
  add(trig, now, sub = '') {
    if (this.over && !trig.startsWith('ko')) return; const full = sub ? trig + ':' + sub : trig, l = this.book.by.get(full) || this.book.by.get(trig); if (!l) return;
    const pri = l[0].priority || PRI[trig] || 3, bad = UNDO[trig]; if (bad) for (const s of this.q) if (s.on && bad.includes(s.trig)) { s.on = false; this.note('drop', s.trig, 'no longer true', now); }
    let to = null; for (const s of this.q) if (s.on && s.trig === trig) to = s; if (!to) for (const s of this.q) if (!s.on) { to = s; break; }
    if (!to) { for (const s of this.q) if (!to || s.pri < to.pri) to = s; if (to.pri >= pri) return void this.note('drop', full, 'queue full', now); this.note('drop', to.trig, 'replaced by ' + trig, now); }
    to.on = true; to.trig = trig; to.sub = sub; to.pri = pri; to.at = now; to.to = now + (LIFE[trig] || LIFE_MAX);
  }
  /** One event of the fight, at the moment the player sees it. */
  on(e, now) {
    if (!this.live || this.over) return; const S = e.side, me = S === 0;
    switch (e.k) {
      case 'clash': if (!this.touched) { this.touched = true; this.idle = now; this.add('contact', now); } break;
      case 'ult': this.hush[S] = now + RULES.hushMax; this.quietTo = 0; this.core = e.core; if (this.speaking && now < this.end) this.note('overlap', this.speaking.id, 'still speaking when the ultimate began', now); this.note('hush', 'ult:' + e.core, S, now); break;
      case 'ulthit': case 'clonehit': if (this.hush[S] && (e.last || e.k === 'clonehit')) { this.hush[S] = 0; this.quietTo = now + RULES.after; this.note('land', 'ult:' + this.core, S, now); this.add('ult', now, this.core); } break;
      case 'dmg': if (!e.dot) { if (!e.ult && e.hp >= RULES.big) this.add(me ? 'big_foe' : 'big_me', now); if (!me) this.linked(e.part, now); } break;
      case 'use': case 'shield': if (me) this.linked(e.part, now); break;
      case 'burn': case 'poison': if (!me) this.linked(e.part, now); break;
      case 'notch': if (e.left === 1) { this.last[S] = true; this.add(this.last[1 - S] ? 'clutch' : me ? 'low_me' : 'low_foe', now); } break;
      case 'combo': if (me) this.add('combo', now, e.id); break;
      case 'late': this.add('late', now); break;
      case 'partbreak': this.add(me ? 'part_me' : 'part_foe', now); break;
      case 'stun': if (!me && e.t >= RULES.stun) this.add('stun', now); break;
      case 'freeze': if (!me) { this.add('freeze', now); this.linked(e.from, now); } break;
      case 'evade': this.add('dodge', now); break;
      case 'wall': if (e.v >= RULES.wall) this.add('wall', now); break;
      case 'ko': this.finish(e, now); break;
      default:
    }
  }
  /** A part of mine did something: with its neighbour inside a second, that is the pair at work. */
  linked(p, now) { if (!this.lk.length || p?.slot !== 'ring') return; this.hit[p.at] = now; for (const l of this.lk) if (!l.done && now - this.hit[l.a] <= RULES.linkT && now - this.hit[l.b] <= RULES.linkT) { l.done = true; this.add('link', now, l.k.slice(5)); } }
  finish(e, now) {
    this.over = true; this.hush[0] = this.hush[1] = 0; for (const s of this.q) if (s.on) { s.on = false; this.note('drop', s.trig, 'fight over', now); }
    if (this.speaking) { this.note('cut', this.speaking.id, 'knock-out', now); this.speaking = null; this.end = now; this.out.stop(); }
    const win = e.side === 1; this.mem.w = win ? this.mem.w + 1 : 0; this.mem.save(); const c = this.ctx, mine = this.st ? this.st.k0 : 1, L = [];
    if (win) { if (c.odds < RULES.upset) L.push('upset'); if (mine < RULES.narrow) L.push('narrow'); if (this.t < RULES.quick) L.push('quick'); L.push('ko_' + { out: 'out', spin: 'spin', time: 'time' }[e.how], 'ko_' + endOf(e), 'ko_break'); } else L.push('lost_' + e.how, 'lost');
    // the last beat: a NAME, only when it means something (a boss, a hard foe), or the third win in a row
    this.name = !win ? null : this.book.has('boss_down:' + c.rival) ? 'boss_down:' + c.rival : c.hard ? 'win:' + c.core : this.mem.w === RULES.streak ? 'streak' : null; this.ko = L; this.koAt = now + RULES.koWait;
  }
  /** Seconds until the next ultimate or the knock-out leaves no room to speak. */
  room(st) {
    if (this.plan) { let r = 99; const U = this.plan.u; for (let i = 0; i < U.length; i++) if (U[i] > st.t - 0.05) { r = (U[i] - st.t) / st.v - 0.1; break; } if ((this.plan.ko - st.t) / st.v < RULES.koRoom) r = 0; return r; }
    return Math.min(Math.max(0, 100 - st.e0) / Math.max(16, this.rate[0] * 2), Math.max(0, 100 - st.e1) / Math.max(16, this.rate[1] * 2)) / st.v;
  }
  /** Ten times a second. st: { t, v, k0, k1, e0, e1 } = second of the fight, speed, share of latches left, rage. */
  tick(now, st) {
    if (!this.live) return; if (this.speaking && now >= this.end) this.speaking = null;
    if (this.over) {
      if (this.speaking || this.mute || !this.ko || now < this.koAt) return; const L = this.ko, n = this.name; this.ko = this.name = null;
      for (const trig of L) { const l = this.book.pick(trig, this.mem, 9, this.len, this.why); if (l) { this.speak(l, trig, now, now - this.koAt); if (n) { this.ko = [n]; this.koAt = this.end + RULES.name; } break; } } return;
    }
    this.lead(now, st); this.t = st.t; this.st = st;
    for (let i = 0; i < 2; i++) if (this.hush[i] && now > this.hush[i]) { this.hush[i] = 0; this.quietTo = now; this.note('land', 'ult', 'never landed', now); }
    for (let i = 0; i < this.q.length; i++) if (this.q[i].on && now > this.q[i].to) { const s = this.q[i]; s.on = false; this.note('drop', s.trig, this.hush[0] || this.hush[1] ? 'moment passed in the silence' : 'moment passed', now); }
    if (this.speaking || this.mute || this.hush[0] || this.hush[1] || now < this.quietTo || now < this.start + RULES.gap || now < this.end + RULES.breath) { if (this.speaking) this.idle = now; return; }
    if (this.touched && now - this.idle > RULES.quiet && now - this.end > RULES.quiet && st.e0 < RULES.quietRage && st.e1 < RULES.quietRage) { this.idle = now; this.add('quiet', now); }
    if (this.touched && this.side && now - this.sideAt > RULES.holdFor && now - Math.max(this.end, this.idle) > RULES.holdQuiet) { this.idle = now; this.add(this.side > 0 ? 'hold_me' : 'hold_foe', now); }
    const room = this.room(st);
    for (;;) {
      let s = null; for (let i = 0; i < this.q.length; i++) { const x = this.q[i]; if (x.on && (this.touched || x.trig === 'enter' || x.trig === 'enter_hard' || x.trig === 'enter_again') && (!s || x.pri > s.pri || (x.pri === s.pri && x.at > s.at))) s = x; } if (!s) return;
      const full = s.sub ? s.trig + ':' + s.sub : s.trig; let l = s.sub && this.book.has(full) ? this.book.pick(full, this.mem, room, this.len, this.why) : null; if (!l && s.trig !== 'ult' && s.trig !== 'link') l = this.book.pick(s.trig, this.mem, room, this.len, this.why);
      s.on = false; if (l) return this.speak(l, full, now, now - s.at); this.note('drop', full, this.why.k === 'heard' ? 'heard within ' + RULES.fights + ' fights' : this.why.k === 'no room' ? 'no room before the ultimate or the end' : this.why.k, now);
    }
  }
  speak(l, trig, now, late) { const d = this.out.len(l); this.speaking = l; this.start = now; this.end = now + d; this.mem.said(l.id); if (this.log) this.log.push({ t: +now.toFixed(2), n: this.mem.n, k: 'say', trig, x: l.id, d: +d.toFixed(2), late: +late.toFixed(2), sim: +this.t.toFixed(2), text: l.subtitle }); this.out.say(l, d); }
  lead(now, st) {
    if (this.rate === undefined) { this.rate = [0, 0]; this.r0 = [st.e0, st.e1]; } else { const d = 0.1 * st.v, a = st.e0 - this.r0[0], b = st.e1 - this.r0[1]; if (a >= 0) this.rate[0] += (a / d - this.rate[0]) * 0.08; if (b >= 0) this.rate[1] += (b / d - this.rate[1]) * 0.08; this.r0[0] = st.e0; this.r0[1] = st.e1; }
    const d = st.k0 - st.k1, w = d > RULES.lead ? 1 : d < -RULES.lead ? -1 : 0; this.lo = Math.min(this.lo, d); this.hi = Math.max(this.hi, d);
    if (!w || w === this.side) { this.want = 0; return; } if (w !== this.want) { this.want = w; this.wantAt = now; return; } if (now - this.wantAt < RULES.hold) return;
    this.side = w; this.sideAt = now; this.want = 0; if (w > 0) { this.add(this.lo <= -RULES.back ? 'comeback_me' : 'lead_me', now); this.lo = d; this.hi = d; } else { this.add(this.hi >= RULES.back ? 'comeback_foe' : 'lead_foe', now); this.lo = d; this.hi = d; }
  }
  /** The finish still has something to say (the engine must go on ticking, fight screen or not). */
  get ending() { return this.live && this.over && !!(this.ko || this.speaking); }
  /** The fight was left. Tells whether a line may finish (it was over anyway). */
  leave() { const done = this.over; if (!done && this.speaking) { this.speaking = null; this.out.stop(); } this.live = false; return done; }
}

/** Look ahead on a second match with the same tops and seed, a few milliseconds at a time; the real one is never touched. */
export class Seer {
  constructor(m, cord) { this.m = m; if (cord) m.cord(); this.plan = { u: [], ko: 99 }; }
  /** Work for `ms` milliseconds; true when done. */
  work(ms, clock) { const m = this.m, end = clock() + ms; while (!m.over) { for (let i = 0; i < 20 && !m.over; i++) { m.step(); for (const e of m.events) if (e.k === 'ult') this.plan.u.push(e.time); m.events.length = 0; } if (clock() > end) return false; } this.plan.ko = m.time; return true; }
}
