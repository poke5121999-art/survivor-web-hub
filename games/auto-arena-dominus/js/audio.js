/* Auto Arena browser sound. Plain IIFE -> window.AAS. Copies the Godot client's sound (shell/audio.gd, registry.ts voices):
   manifest in window.AAD.snd (audio_build.py), files in a/snd/<file>, decoded lazily and cached (LRU, capped).
   Nothing plays before AAS.unlock() (first user gesture). Music streams through <audio> (no 70 MB decoded PCM). */
(function () {
  "use strict";
  var M = null, ctx = null, unlocked = false, musicOn = true, sfxOn = true;
  var master, comp, sfxBus, musicBus, duck, uiBus;
  var buffers = {}, pending = {}, lru = [], bytes = 0, CAP = 32 * 1024 * 1024;
  var live = [], lastStart = {}, nextId = 1;
  var mode = null, menuTrack = null, menuEl = null, battleEl = null, menuG = null, battleG = null;
  var battleFade = 0, battleTrack = null, fadeTimer = 0;
  var UIMAX = 4;

  function man() { return M || (M = (window.AAD && window.AAD.snd) || null); }
  function pick(a) { return a && a.length ? a[(Math.random() * a.length) | 0] : null; }
  function gOf(key) { var g = M.g && M.g[key]; return g == null ? 1 : g; }
  function typeOf(w) { return (M.wt && w && M.wt[w]) || "unarm"; }

  /* ---- buffers ---- */
  function load(file, cb) {
    var b = buffers[file];
    if (b) { touch(file); if (cb) cb(b); return b; }
    if (pending[file]) { if (cb) pending[file].push(cb); return null; }
    pending[file] = cb ? [cb] : [];
    fetch(M.base + file).then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
      return new Promise(function (ok, no) { ctx.decodeAudioData(ab, ok, no); });
    }).then(function (buf) {
      buffers[file] = buf; bytes += buf.length * buf.numberOfChannels * 4; lru.push(file);
      while (bytes > CAP && lru.length > 1) { var o = lru.shift(), ob = buffers[o]; if (ob) { bytes -= ob.length * ob.numberOfChannels * 4; delete buffers[o]; } }
      var cbs = pending[file]; delete pending[file];
      for (var i = 0; i < cbs.length; i++) cbs[i](buf);
    }).catch(function () { delete pending[file]; });
    return null;
  }
  function touch(f) { var i = lru.indexOf(f); if (i >= 0 && i !== lru.length - 1) { lru.splice(i, 1); lru.push(f); } }

  /* ---- voice pool (registry.ts VOICES / voices.ts) ---- */
  function steal(v) {
    var k = live.indexOf(v); if (k >= 0) live.splice(k, 1);
    try { v.g.gain.cancelScheduledValues(0); v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.008); v.s.stop(ctx.currentTime + 0.05); } catch (e) {}
  }
  /* group: VOICES key or "ui"; file; gain: linear; bus: destination node. */
  function play(group, file, gain, bus, late) {
    if (!unlocked || !ctx) return;
    var buf = buffers[file];
    if (!buf) { load(file, late ? function (b) { start(group, file, b, gain, bus); } : null); return; }
    touch(file);
    start(group, file, buf, gain, bus);
  }
  function start(group, file, buf, gain, bus) {
    var now = ctx.currentTime, i, v;
    for (i = live.length - 1; i >= 0; i--) if (live[i].end <= now) live.splice(i, 1);
    var spec = group === "ui" ? { limit: UIMAX, gap: 0, detune: 0 } : M.voices[group];
    var key = group + ":" + file, last = lastStart[key];
    if (last != null && now - last < spec.gap) return;
    var n = 0, firstG = null, first = null;
    for (i = 0; i < live.length; i++) if (live[i].group === group) { n++; if (!firstG) firstG = live[i]; }
    if (n >= spec.limit && firstG) steal(firstG);
    if (live.length >= M.max) steal(live[0]);
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf;
    if (spec.detune) s.detune.value = (Math.random() * 2 - 1) * spec.detune;
    g.gain.value = gain * ((M.t && M.t[file]) || 1);
    s.connect(g); g.connect(bus);
    v = { id: nextId++, group: group, end: now + buf.duration, s: s, g: g };
    live.push(v); lastStart[key] = now;
    s.onended = function () { var k = live.indexOf(v); if (k >= 0) live.splice(k, 1); try { g.disconnect(); } catch (e) {} };
    s.start();
  }
  function sfx(group, file, gain) { if (sfxOn && file) play(group, file, gain, sfxBus, false); }

  /* ---- music ---- */
  function mkEl(file, loop) {
    var el = new Audio(); el.src = M.base + file; el.loop = loop; el.preload = "auto"; el.crossOrigin = "anonymous";
    var g = ctx.createGain(); g.gain.value = 0;
    ctx.createMediaElementSource(el).connect(g); g.connect(musicBus);
    return { el: el, g: g };
  }
  function applyMusic() {
    if (!unlocked) return;
    var t = ctx.currentTime;
    if (mode === "menu" && musicOn) {
      if (!menuEl) { menuTrack = pick(M.music.menu.files); menuEl = mkEl(menuTrack, true); }
      menuEl.g.gain.cancelScheduledValues(t); menuEl.g.gain.setTargetAtTime(M.music.menu.g, t, 0.12);
      if (menuEl.el.paused) menuEl.el.play().catch(function () {});
    } else if (menuEl) {
      menuEl.g.gain.cancelScheduledValues(t); menuEl.g.gain.setTargetAtTime(0, t, 0.08);
      var m = menuEl; setTimeout(function () { if (mode !== "menu" || !musicOn) m.el.pause(); }, 400);
    }
    if (mode === "battle" && musicOn) {
      if (!battleEl) { battleEl = mkEl(pick(M.music.battle.files), true); battleEl.g.gain.value = 0; }
      var b = M.music.battle;
      battleEl.g.gain.cancelScheduledValues(t); battleEl.g.gain.setValueAtTime(battleEl.g.gain.value, t);
      battleEl.g.gain.linearRampToValueAtTime(b.g, t + b["in"]);
      if (battleEl.el.paused) battleEl.el.play().catch(function () {});
    } else if (battleEl) endBattleMusic(mode === null && musicOn ? M.music.battle.out : 0.15);
  }
  function endBattleMusic(sec) {
    var be = battleEl; if (!be) return; battleEl = null;
    var t = ctx.currentTime;
    be.g.gain.cancelScheduledValues(t); be.g.gain.setValueAtTime(be.g.gain.value, t);
    be.g.gain.linearRampToValueAtTime(0, t + sec);
    setTimeout(function () { be.el.pause(); be.el.removeAttribute("src"); try { be.g.disconnect(); } catch (e) {} }, sec * 1000 + 150);
  }
  function duckMusic(db, hold) {
    if (!ctx) return;
    var t = ctx.currentTime, lin = Math.pow(10, -db / 20);
    duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t);
    duck.gain.linearRampToValueAtTime(lin, t + 0.15);
    duck.gain.setTargetAtTime(1, t + 0.15 + hold, 0.4);
  }

  /* ---- priming: decode a fight's files before the first blow so no sound lands late ---- */
  function prime(weapons) {
    if (!unlocked || !man()) return;
    var f = [], i, w, t;
    function add(a) { if (a) for (var j = 0; j < a.length; j++) f.push(a[j]); }
    var ws = weapons && weapons.length ? weapons.concat(["_"]) : ["_"];
    for (i = 0; i < ws.length; i++) {
      w = ws[i]; add(M.sw[w]); add(M.im[w]);
      t = w === "_" ? "unarm" : typeOf(w); add(M.ti[t]); add(M.ac[t]); add(M.bl[t]);
    }
    add(M.ti.unarm); add(M.bl.normal); add(M.th); add(M.ev); add(M.boss.swoosh); add(M.boss.impact);
    add(M.st.start); add(M.st.victory); add(M.st.defeat);
    ["hero", "boss", "boar", "tiger", "golem"].forEach(function (u) { var v = M.vc[u]; if (v) for (var p in v) add(v[p]); });
    for (i = 0; i < f.length; i++) if (!buffers[f[i]]) load(f[i]);
  }

  /* ---- API ---- */
  var AAS = {
    unlock: function () {
      if (unlocked) { if (ctx && ctx.state !== "running") ctx.resume(); return; }
      if (!man()) return;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC({ latencyHint: "interactive" });
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -6; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.2;
      master = ctx.createGain(); master.gain.value = 1;
      sfxBus = ctx.createGain(); musicBus = ctx.createGain(); duck = ctx.createGain();
      sfxBus.connect(comp); musicBus.connect(duck); duck.connect(comp); comp.connect(master); master.connect(ctx.destination);
      uiBus = ctx.createGain(); uiBus.gain.value = M.ui.g; uiBus.connect(sfxBus);
      unlocked = true;
      if (ctx.state !== "running") ctx.resume();
      applyMusic();
      for (var k in M.ui.cues) if (k === "tap" || k === "close" || k === "back") load(M.ui.cues[k][0]);
    },
    setMusic: function (on) { musicOn = !!on; applyMusic(); },
    setSfx: function (on) { sfxOn = !!on; if (!sfxOn) for (var i = live.length - 1; i >= 0; i--) steal(live[i]); },
    /* "menu" | "battle" | null. menu: one random track per visit, looped, resumes where it stopped. battle: a random track, fade in. */
    music: function (m) { if (m === mode) return; mode = m || null; applyMusic(); },
    ui: function (cue) {
      if (!sfxOn || !man()) return;
      if (cue === "flip") cue = "flip" + (1 + ((Math.random() * 3) | 0));
      var c = M.ui.cues[cue]; if (!c) return;
      var f = pick(c);
      if (!unlocked) return;
      play("ui", f, gOf("ui:" + cue), uiBus, true);
      if (cue === "level_up" || cue === "victory" || cue === "defeat" || cue === "level_up_skill") duckMusic(3, 0.5);
    },
    prime: prime,
    /* kind "hero" | "boss" | "pet"; weapon: weapon id (hero) or pet name "boar"|"tiger"|"golem" (kind "pet"). */
    swing: function (kind, weapon) {
      if (!man() || !unlocked) return;
      var f, v;
      if (kind === "pet" || kind === "boar" || kind === "tiger" || kind === "golem") {
        var pn = kind === "pet" ? weapon : kind; v = M.vc[pn]; if (v) sfx("beast", pick(v.attack), gOf("pet"));
        return;
      }
      if (kind === "boss") {
        sfx("swoosh", pick(M.boss.swoosh), gOf("sw"));
        if (Math.random() < 0.5) sfx("voice", pick(M.vc.thorn.prepare), gOf("vp"));
        return;
      }
      sfx("swoosh", pick(M.sw[weapon] || M.sw._), gOf("sw"));
      if (Math.random() < 0.5) sfx("voice", pick(M.vc.hero.prepare), gOf("vp"));
    },
    /* o: {crit, heavy, ko, weapon, pet (striker is a pet), boss (striker is the boss)}; heavy/ko share the plain row (as registry.ts). */
    hit: function (o) {
      if (!man() || !unlocked) return; o = o || {};
      var w = o.weapon || null, t = typeOf(w), f;
      if (o.pet) f = pick(M.ti.unarm);
      else if (o.boss) f = pick(M.boss.impact);
      else f = pick(M.im[w] || M.im._);
      sfx("impact", f, gOf("im"));
      if (o.crit && !o.pet) sfx("impact", pick(M.ti[t]), 0.7 * gOf("imc"));
    },
    block: function (weapon) { if (man()) sfx("guard", pick(M.bl[typeOf(weapon)]), gOf("bl")); },
    evade: function () { if (man()) sfx("swoosh", pick(M.ev), gOf("ev")); },
    hurtVoice: function () { if (man() && Math.random() < 0.3) sfx("voice", pick(M.vc.hero.hurt), gOf("vh")); },
    dieVoice: function () { if (man()) sfx("voice", pick(M.vc.hero.die), gOf("vd")); },
    battleStart: function () { if (!man()) return; sfx("sting", pick(M.st.start), gOf("st:start")); },
    victory: function () { AAS._end("victory"); },
    defeat: function () { AAS._end("defeat"); },
    _end: function (k) {
      if (!man()) return;
      sfx("sting", pick(M.st[k]), gOf("st:" + k));
      if (unlocked && sfxOn) duckMusic(3, 0.8);
      clearTimeout(fadeTimer);
      if (mode === "battle") fadeTimer = setTimeout(function () { if (mode === "battle") { mode = null; endBattleMusic(M.music.battle.out); } }, M.music.battle.after * 1000);
    },
    /* kind: "draw" | "throw" | "disarm" | "drop" | "land" | "bounce"; weapon id for draw/land/bounce. */
    weapon: function (kind, weapon) {
      if (!man()) return;
      if (kind === "draw") sfx("weapon", pick(M.ac[typeOf(weapon)]), gOf("wp"));
      else if (kind === "land") sfx("guard", pick(M.bl[typeOf(weapon)]), 0.6 * gOf("bl"));
      else if (kind === "bounce") sfx("guard", pick(M.bl[typeOf(weapon)]), 0.3 * gOf("bl"));
      else sfx("weapon", pick(M.th), gOf("wp"));
    },
    /* name: "snare" "firecracker" "tonic" "pickpocket" "slam" "rampage" "war-cry" "charm" "call-beast" "tamer"; default "tonic". */
    skill: function (name) {
      if (!man()) return; var s = M.sk[name || "tonic"]; if (!s) return;
      var f = pick(s.skillFx) || pick(s.impact) || pick(s.hitFx) || pick(s.swoosh);
      var g = (name === "slam" || name === "rampage" || name === "war-cry") && !s.skillFx ? "vp" : "sk";
      if (name === "rampage") { sfx("voice", pick(s.swoosh), gOf("vp")); sfx("voice", pick(s.skillFx), gOf("vp")); return; }
      if (name === "slam") { sfx("voice", pick(s.swoosh), gOf("vp")); return; }
      if (name === "war-cry") { sfx("voice", pick(s.swoosh), gOf("vp")); sfx("skill", pick(s.skillFx), gOf("sk")); return; }
      if (name === "snare") { sfx("swoosh", pick(s.swoosh), gOf("sw")); sfx("skill", pick(s.impact), gOf("sk")); return; }
      if (name === "firecracker") { sfx("swoosh", pick(s.swoosh), gOf("sw")); sfx("blast", pick(s.hitFx), gOf("sk")); return; }
      sfx("skill", f, gOf(g));
    },
    bossRise: function () { if (man()) sfx("voice", pick(M.vc.thorn.prepare), gOf("bv")); },
    /* name optional: "boar" | "tiger" | "golem" (random if omitted). */
    petHurt: function (name) { if (!man()) return; var v = M.vc[name || pick(["boar", "tiger", "golem"])]; if (v) sfx("beast", pick(v.hurt), gOf("pet")); },
    petDie: function (name) { if (!man()) return; var v = M.vc[name || pick(["boar", "tiger", "golem"])]; if (v) sfx("beast", pick(v.die), gOf("pet")); },
    /* test hooks */
    _state: function () { return { unlocked: unlocked, live: live.length, bytes: bytes, buffers: Object.keys(buffers).length, mode: mode }; }
  };
  window.AAS = AAS;
})();
