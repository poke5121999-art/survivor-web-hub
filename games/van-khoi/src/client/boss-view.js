// Boss fights on the client (M5 part D): the models, the red ground telegraphs, the boss bar at the top of the screen,
// hit and death effects. The server sends a 'boss' snapshot (10 Hz) to everyone within 100 m and 'bossfx' events;
// bosses and their adds are not in the 'mobs' list, so this view also gives the attack code its hit boxes (`targets`).
// No per-frame allocation: models, telegraph meshes and bar elements are created once and reused.
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { entLight } from './entlight.js?v=20261214c';
import { ID } from '../shared/blocks.js?v=20261214c';
import { BOSSES, ADD_DEFS } from '../shared/data/bosses.js?v=20261214c';
import { createBossModel } from './boss-models.js?v=20261214c';
import { ghostPaths, ghostLamps } from '../shared/ghosttrack.js?v=20261214c';   // M6 boss 3: the warning lamps along its loop, the Ghi Bẫy levers

const CSS = `
#bossbar{position:fixed;left:50%;top:14px;transform:translateX(-50%);zoom:var(--ui,1);width:min(660px,calc(64vw / var(--ui,1)));pointer-events:none;display:none;font:13px system-ui,sans-serif;color:#f3ead8;z-index:20;text-shadow:0 1px 3px #000}
#bossbar .bn{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px}
#bossbar .bn b{font:700 21px Georgia,serif;letter-spacing:.5px;color:#f4e6bd}
#bossbar .bn .ph{font-size:12px;opacity:.85}
#bossbar .hpw{position:relative;height:15px;border-radius:8px;background:#0009;box-shadow:0 0 0 1px #000a,0 0 0 2px #d9b25a66;overflow:hidden}
#bossbar .hpw i{position:absolute;left:0;top:0;bottom:0;display:block;border-radius:8px}
#bossbar .hp{background:linear-gradient(#e0553f,#9c2b1e);box-shadow:inset 0 2px 0 #ffffff33}
#bossbar .chip{background:#f0d890cc;transition:width .9s ease .3s}
#bossbar .hpw s{position:absolute;top:0;bottom:0;width:2px;background:#000c;margin-left:-1px}
#bossbar .bt{display:flex;gap:8px;margin-top:4px;align-items:center;min-height:20px}
#bossbar .bt span{padding:1px 8px;border-radius:9px;background:#0007;font-size:12px}
#bossbar .bt .sh{background:#2a6a2acc;color:#d6ffc8}#bossbar .bt .ex{background:#a6741acc;color:#fff0c0}#bossbar .bt .en{background:#a02a1acc;color:#ffd8d0}
#bossbar .bt .hpn{margin-left:auto;opacity:.8;background:none}
#bossbar.shield .hp{background:linear-gradient(#7a8f6a,#4a5c3c)}
#bossbar.exposed .hp{background:linear-gradient(#ffc24a,#c8791a)}
#b3hint{position:fixed;left:50%;top:27%;transform:translateX(-50%);zoom:var(--ui,1);max-width:min(760px,86vw);pointer-events:none;display:none;z-index:21;text-align:center;font:600 20px system-ui,sans-serif;color:#eafcff;text-shadow:0 2px 6px #000,0 0 2px #000;background:#06222acc;border:2px solid #7fe8ff;border-radius:12px;padding:10px 18px;box-shadow:0 0 24px #40d0ff55}
#b3hint b{color:#ffd84a}#b3hint small{display:block;margin-top:4px;font:500 15px system-ui,sans-serif;color:#cfefff}
#b3hint.now{border-color:#fff;background:#3a2a06dd;box-shadow:0 0 30px #ffd84a88}
`;
const tmpV = new THREE.Vector3(), tmpUp = new THREE.Vector3(0, 1, 0);
const appr = (c, t, k) => c + (t - c) * k;
const LEVER_WINDOW = BOSSES.dau_tau_ma.leverHold - 0.6;   // ACCEPT-M6 #4: white means a throw now works, with room for the click to reach the server

export class BossView {
  constructor(game) {
    this.g = game; this.scene = game.W.scene; this.bosses = new Map(); this.adds = new Map(); this.targets = []; this.hurt = new Map();
    if (!document.getElementById('bosscss')) { const st = document.createElement('style'); st.id = 'bosscss'; st.textContent = CSS; document.head.appendChild(st); }
    const bar = document.createElement('div'); bar.id = 'bossbar';
    bar.innerHTML = '<div class="bn"><b></b><span class="ph"></span></div><div class="hpw"><i class="chip"></i><i class="hp"></i></div><div class="bt"><span class="sh" style="display:none"></span><span class="ex" style="display:none"></span><span class="en" style="display:none"></span><span class="np" style="display:none"></span><span class="hpn"></span></div>';
    document.body.appendChild(bar); this.bar = bar; this.q = s => bar.querySelector(s); this.barKey = '';
    this.elName = this.q('.bn b'); this.elPh = this.q('.ph'); this.elHp = this.q('.hp'); this.elChip = this.q('.chip'); this.elSh = this.q('.sh'); this.elEx = this.q('.ex'); this.elEn = this.q('.en'); this.elNp = this.q('.np'); this.elHpn = this.q('.hpn');
    this.buildTelegraphs();
    // ACCEPT-M6 #4: the centre hint of boss 3 (Hơi Ma), and the cue state a player sees (also read by the live acceptance bot)
    const hint = document.createElement('div'); hint.id = 'b3hint'; document.body.appendChild(hint); this.hint = hint; this.hintUntil = 0; this.hintSeen = false;
    this.cue = { ghost: false, lever: [0, 0], urgent: [false, false], broke: -1, need: 3, stun: 0, hint: '' };
  }
  // M8 music: 0 when no boss near is fighting (asleep at its lair, rising is a fight), else 0.6..1 by phase, 1 enraged
  fightLevel() {
    let lv = 0;
    for (const v of this.bosses.values()) { const r = v.rec; if (!r || r.st === 'idle' || r.st === 'dead') continue; lv = Math.max(lv, r.en ? 1 : 0.6 + 0.4 * (r.np > 1 ? r.ph / (r.np - 1) : 0)); }
    return lv;
  }
  showHint(html, secs, now) { this.hint.innerHTML = html; this.cue.hint = this.hint.textContent; this.hint.style.display = 'block'; this.hintUntil = now + secs; }

  // ---- telegraph pool: filled disc + growing disc + edge ring, or a rectangle (line) with a growing fill ------------------
  buildTelegraphs() {
    const mk = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, forceSinglePass: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    this.mat = { bg: mk(0xff3a2a, 0.2), fill: mk(0xff5a3a, 0.42), edge: mk(0xffb0a0, 0.95), bgR: mk(0xffa020, 0.18), fillR: mk(0xffb030, 0.4), edgeR: mk(0xffe0a0, 0.95), bgW: mk(0x1e90ff, 0.3), fillW: mk(0x2fb4ff, 0.55), edgeW: mk(0x0b5fd8, 0.95) };   // W: Phượng Bão's gust (wind, not a blow)
    const disc = new THREE.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2);
    const edge = new THREE.RingGeometry(0.955, 1, 64); edge.rotateX(-Math.PI / 2);
    const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2); plane.translate(0.5, 0, 0);
    this.pool = [];
    for (let i = 0; i < 44; i++) {   // boss 3 lights a whole lap of track in 5.5 m strips
      const grp = new THREE.Group(), o = { grp, bg: new THREE.Mesh(disc, this.mat.bg), fill: new THREE.Mesh(disc, this.mat.fill), edge: new THREE.Mesh(edge, this.mat.edge), lbg: new THREE.Mesh(plane, this.mat.bg), lfill: new THREE.Mesh(plane, this.mat.fill), ledge: new THREE.Mesh(plane, this.mat.edge) };
      o.bg.renderOrder = 2; o.fill.renderOrder = 3; o.edge.renderOrder = 4; o.lbg.renderOrder = 2; o.lfill.renderOrder = 3; o.ledge.renderOrder = 4;
      o.ledge.material = this.mat.edge; o.ledge.visible = false;
      grp.add(o.bg, o.fill, o.edge, o.lbg, o.lfill); grp.visible = false; this.scene.add(grp); this.pool.push(o);
    }
  }
  setTelegraph(o, c, now, calm) {   // c: [kind, shape, x, z, y, yaw, r|len, w, left, total, ring]
    const p = 1 - c[8] / c[9], line = c[1] === 'line', ring = c[10] === 1, g = o.grp;
    g.visible = true; g.position.set(c[2], c[4] + 0.07, c[3]);
    o.bg.visible = o.fill.visible = o.edge.visible = !line; o.lbg.visible = o.lfill.visible = line;
    const wind = c[0] === 'gio_quat', bg = wind ? this.mat.bgW : ring ? this.mat.bgR : this.mat.bg, fill = wind ? this.mat.fillW : ring ? this.mat.fillR : this.mat.fill, edge = wind ? this.mat.edgeW : ring ? this.mat.edgeR : this.mat.edge;
    if (o.bg.material !== bg) { o.bg.material = bg; o.fill.material = fill; o.edge.material = edge; o.lbg.material = bg; o.lfill.material = fill; }
    const pulse = calm ? 1 : 0.8 + 0.2 * Math.sin(now * 14) * (c[8] < 0.35 ? 1 : 0);   // flickers only in the last third of a second (off with "reduce flashes")
    if (line) {
      g.rotation.y = -c[5]; o.lbg.scale.set(c[6], 1, c[7]); o.lfill.scale.set(Math.max(0.01, c[6] * p), 1, c[7] * 0.96); o.lfill.position.y = 0.01;
      g.scale.setScalar(1);
    } else {
      g.rotation.y = 0; const r = c[6]; o.bg.scale.set(r, 1, r); o.edge.scale.set(r, 1, r); o.fill.scale.set(Math.max(0.01, r * p), 1, Math.max(0.01, r * p)); o.fill.position.y = 0.01; o.edge.position.y = 0.02;
    }
    g.scale.y = pulse;
  }

  // ---- server messages -----------------------------------------------------------------------------------------------------
  onServer(m) {
    if (m.t === 'boss') return this.onSnapshot(m.list);
    if (m.t === 'bossfx') return this.onFx(m);
  }
  ensure(map, id, key, rec) {
    let v = map.get(id); if (v) return v;
    const model = createBossModel(key); this.scene.add(model.root); const sz = BOSSES[key] ? BOSSES[key].size : (ADD_DEFS[key] ? ADD_DEFS[key].size : [1, 1, 1]), ent = entLight.add(model.root, Math.max(sz[0], sz[2]) * 0.55);
    v = { id, key, model, ent, pos: [rec.x, rec.y, rec.z], to: [rec.x, rec.y, rec.z], yaw: rec.yaw, toYaw: rec.yaw, hurt: 0, slam: 0, dead: 0, t: Math.random() * 10, cast: null, rec: null, warned: new Set(), tgt: null, speed: 0, sz: null };
    map.set(id, v); this.dirtyTargets = true; return v;
  }
  onSnapshot(list) {
    const seenB = new Set(), seenA = new Set();
    for (const r of list) {
      seenB.add(r.id); const v = this.ensure(this.bosses, r.id, r.k, r); v.rec = r; v.to[0] = r.x; v.to[1] = r.y; v.to[2] = r.z; v.toYaw = r.yaw;
      if (!v.tgt) { const B = BOSSES[r.k]; v.tgt = { id: r.id, pos: v.pos, size: B.size, scale: 1, dead: false }; this.dirtyTargets = true; }
      v.tgt.dead = r.st === 'dead' || r.st === 'burrow' || r.st === 'rise';
      for (const c of r.casts) if (c[9] - c[8] < 0.25) { const sig = c[0] + c[2] + c[3]; if (!v.warned.has(sig)) { v.warned.add(sig); if (v.warned.size > 40) v.warned.clear(); this.g.audio && this.g.audio.warn && this.g.audio.warn(c[10] ? 0.8 : c[1] === 'line' ? 1.1 : 1); } }
      for (const a of r.adds) {
        seenA.add(a[0]); const av = this.ensure(this.adds, a[0], a[1], { x: a[2], y: a[3], z: a[4], yaw: a[5] }); av.to[0] = a[2]; av.to[1] = a[3]; av.to[2] = a[4]; av.toYaw = a[5]; av.hpf = a[6]; av.atk = a[7];
        if (!av.tgt) { const D = ADD_DEFS[a[1]]; av.tgt = { id: a[0], pos: av.pos, size: D.size, scale: 1, dead: false }; this.dirtyTargets = true; }
        av.sz = r;
      }
    }
    for (const [id, v] of this.bosses) if (!seenB.has(id)) { entLight.remove(v.ent); v.model.dispose(); if (v.track) this.trackDispose(v); this.bosses.delete(id); this.dirtyTargets = true; }
    for (const [id, v] of this.adds) if (!seenA.has(id)) { entLight.remove(v.ent); v.model.dispose(); this.adds.delete(id); this.dirtyTargets = true; }
    if (this.dirtyTargets) { this.targets.length = 0; for (const v of this.bosses.values()) if (v.tgt) this.targets.push(v.tgt); for (const v of this.adds.values()) if (v.tgt) this.targets.push(v.tgt); this.dirtyTargets = false; }
  }
  onHit(m) {   // the server's reply to our own attack
    const v = this.bosses.get(m.id) || this.adds.get(m.id); if (!v) return false;
    v.hurt = 0.14; if (m.pos && this.g.fx) this.g.fx.burst(m.pos[0], m.pos[1] + (v.key === 'moc_quy' || v.key === 'giun_khoan' || v.key === 'dau_tau_ma' || v.key === 'phuong_bao' ? 1.4 : 0.4), m.pos[2], v.key === 'phuong_bao' || v.key === 'boss_storm_wisp' ? ID.snow : v.key === 'giun_khoan' || v.key === 'boss_mite' || v.key === 'dau_tau_ma' ? ID.iron_block : v.key === 'boss_ghost_wagon' ? ID.planks : ID.log, v.key === 'boss_sprout' ? 8 : 10);
    return true;
  }
  shake(x, z, k) {
    if (this.g.settings && this.g.settings.reduceMotion) return;
    const P = this.g.player.pos, d = Math.hypot(P[0] - x, P[2] - z); this.g.shake = Math.max(this.g.shake || 0, Math.min(1, k * (1 - d / 40)));
  }
  onFx(m) {
    const A = this.g.audio, v = this.bosses.get(m.id), B = BOSSES[m.k], fx = this.g.fx;
    const F = this.g.feel;
    if (m.k === 'dau_tau_ma' && this.trainFx(m, v, A, F, fx)) return;
    if (m.k === 'phuong_bao' && this.stormFx(m, v, A, F, fx)) return;
    if (m.e === 'hit') {
      if (v) v.slam = 0.3;
      if (fx) { const dirt = m.k === 'giun_khoan' ? ID.stone : ID.dirt; fx.burst(m.cx - 0.5, m.y + 0.2, m.cz - 0.5, dirt, m.k2 === 'rung_dat' || m.k2 === 'quet_duoi' ? 40 : 22); }
      this.shake(m.cx, m.cz, m.k2 === 'rung_dat' || m.k2 === 'chui_dat' ? 0.55 : 0.3); A && A.boom && A.boom(0.8, Math.hypot(this.g.player.pos[0] - m.cx, this.g.player.pos[2] - m.cz));
      if (m.k2 === 'chui_dat' && v) { v.under = 0; }
    } else if (m.e === 'engage') { this.g.toast(`${B.vi} đã thức!`); A && A.roar && A.roar(1); }
    else if (m.e === 'phase') { this.g.toast(`${B.vi}: ${m.vi}`); A && A.roar && A.roar(0.8); this.shake(m.x, m.z, 0.5); }
    else if (m.e === 'shield') { this.g.toast('Vỏ Rễ khép kín! Chặt bốn Rễ Cái để lộ lõi.'); A && A.roar && A.roar(0.6); }
    else if (m.e === 'stun') this.g.toast('Lõi đã lộ — đánh thật mạnh!');
    else if (m.e === 'enrage') { this.g.toast(`${B.vi} cuồng nộ!`); A && A.roar && A.roar(1.2); }
    else if (m.e === 'reset') this.g.toast(`${B.vi} lại ngủ yên.`);
    else if (m.e === 'rest') this.g.toast(`${B.vi} lượn chờ trên đấu trường, còn ${Math.round(m.hp * 100)} % máu. Quay lại trong ${Math.round(m.secs / 60)} phút thì trận đánh vẫn tiếp tục.`);
    else if (m.e === 'resume') this.g.toast(`${B.vi} lại lao vào trận (${Math.round(m.hp * 100)} % máu).`);
    else if (m.e === 'addDown') { if (fx) fx.burst(m.x - 0.5, m.y + 0.5, m.z - 0.5, ID.log, 14); }
    else if (m.e === 'down') {
      this.g.toast(`${B.vi} đã gục!`); this.shake(m.x, m.z, 0.9); A && A.boom && A.boom(1.2, 0);
      if (fx) for (let i = 0; i < 4; i++) fx.burst(m.x - 0.5 + (i % 2) * 1.5, m.y + 1 + i, m.z - 0.5 + (i >> 1) * 1.5, m.k === 'giun_khoan' ? ID.iron_block : ID.leaves, 40);
    }
  }

  // ---- per frame ---------------------------------------------------------------------------------------------------------------
  update(dt, P) {
    const k = Math.min(1, dt * 9), now = performance.now() / 1000, calm = this.g.settings && this.g.settings.reduceFlash;
    let first = null;
    if (this.bosses.size) for (const v of this.bosses.values()) {   // (size first: an empty Map still made an iterator every frame)
      const r = v.rec, st = r.st; v.t += dt;
      for (let a = 0; a < 3; a++) v.pos[a] += (v.to[a] - v.pos[a]) * k;
      let dy = v.toYaw - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; v.yaw += dy * k;
      v.slam = Math.max(0, v.slam - dt); v.hurt = Math.max(0, v.hurt - dt); if (st === 'dead') v.dead += dt;
      let cast = null, best = 9;
      for (const c of r.casts) { if (c[0] === 'dap_re_nho') continue; if (c[8] < best) { best = c[8]; cast = c; } }
      if (cast) { if (!v.cast) v.cast = [cast[0], 0]; v.cast[0] = cast[0]; v.cast[1] = 1 - cast[8] / cast[9]; } else v.cast = null;
      v.model.root.position.set(v.pos[0], v.pos[1], v.pos[2]); v.model.root.rotation.y = -v.yaw + Math.PI / 2;
      v.model.update(dt, { t: v.t, st, cast: v.cast, ex: r.ex, sh: r.sh, en: r.en, hot: r.ph >= 2, hurt: v.hurt, slam: v.slam, dead: v.dead, speed: 0, tk: r.tk, fl: r.fl });
      if (r.tk && r.h) this.trackUpdate(v, r, now, calm);
      if (!first || Math.hypot(v.pos[0] - P.pos[0], v.pos[2] - P.pos[2]) < first.d) first = { v, d: Math.hypot(v.pos[0] - P.pos[0], v.pos[2] - P.pos[2]) };
    }
    if (this.adds.size) for (const v of this.adds.values()) {
      const dx = v.to[0] - v.pos[0], dz = v.to[2] - v.pos[2]; v.pos[0] += dx * k; v.pos[1] += (v.to[1] - v.pos[1]) * k; v.pos[2] += dz * k;
      let dy = v.toYaw - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; v.yaw += dy * k;
      v.t += dt; v.hurt = Math.max(0, v.hurt - dt); const speed = Math.min(1, Math.hypot(dx, dz) * 9 / 2.5);
      v.model.root.position.set(v.pos[0], v.pos[1], v.pos[2]); v.model.root.rotation.y = -v.yaw + Math.PI / 2;
      let cast = null; if (v.key === 'boss_root' && v.sz) for (const c of v.sz.casts) if (c[0] === 'dap_re_nho' && Math.hypot(c[2] - v.pos[0], c[3] - v.pos[2]) < 40) { cast = [c[0], 1 - c[8] / c[9]]; break; }
      v.model.update(dt, { t: v.t, st: 'fight', cast, ex: 0, sh: 0, en: 0, hurt: v.hurt, slam: 0, dead: 0, speed, atk: v.atk });
    }
    // telegraphs for every boss in view
    let n = 0;
    if (this.bosses.size) for (const v of this.bosses.values()) for (const c of v.rec.casts) { if (n < this.pool.length) this.setTelegraph(this.pool[n++], c, now, calm); }
    for (let i = n; i < this.pool.length; i++) this.pool[i].grp.visible = false;
    this.stormUpdate(dt, now, calm);
    // the bar
    if (first) this.setBar(first.v.rec); else if (this.bar.style.display !== 'none') this.bar.style.display = 'none';
    if (this.hintUntil && (now > this.hintUntil || !first)) { this.hintUntil = 0; this.hint.style.display = 'none'; this.cue.hint = ''; }
  }
  setBar(r) {
    const B = BOSSES[r.k], key = r.id + ':' + r.ph + ':' + r.sh + ':' + r.ex + ':' + r.en + ':' + r.n + ':' + r.st + ':' + (r.tk ? r.tk[0] + ':' + r.tk[10] : '') + ':' + (r.fl ? r.fl[0] : '');
    if (this.bar.style.display !== 'block') { this.bar.style.display = 'block'; this.barKey = ''; }
    const f = Math.max(0, Math.min(1, r.hp / r.max)), w = (f * 100).toFixed(1) + '%' + r.max;
    if (this.lastW !== w) { this.lastW = w; this.elHp.style.width = (f * 100).toFixed(1) + '%'; this.elChip.style.width = (f * 100).toFixed(1) + '%'; this.elHpn.textContent = `${Math.ceil(r.hp).toLocaleString('vi-VN')} / ${r.max.toLocaleString('vi-VN')}`; }
    if (key === this.barKey) return; this.barKey = key;
    this.elName.textContent = B.vi; this.elPh.textContent = `Pha ${r.ph + 1}/${r.np} · ${r.pv}`;
    if (this.bar.dataset.k !== r.k) { this.bar.dataset.k = r.k; for (const s of this.bar.querySelectorAll('.hpw s')) s.remove(); for (const ph of B.phases) if (ph.at < 1) { const s = document.createElement('s'); s.style.left = ph.at * 100 + '%'; this.bar.querySelector('.hpw').appendChild(s); } }
    this.bar.classList.toggle('exposed', !!r.ex);
    const show = (el, on, txt) => { el.style.display = on ? '' : 'none'; if (on) el.textContent = txt; };
    const tm = r.tk ? r.tk[0] : -1;   // boss 3: Hơi Ma (bẻ Ghi Bẫy) / trật bánh
    const fm = r.fl ? r.fl[0] : -1;   // boss 4: high up (nothing reaches it) / grounded after a dive
    show(this.elSh, r.sh > 0 || tm === 3 || fm === 1 || fm === 2, fm === 1 || fm === 2 ? 'Bay vút lên · sắp bổ nhào, tránh khỏi dải đỏ' : tm === 3 ? `Hơi Ma · không chịu đòn · bẻ Ghi Bẫy khi cột sáng chớp trắng · hoặc phá Toa Ma ${Math.max(0, r.tk[10])}/${r.tk[11] || 3}` : `Vỏ Rễ · còn ${r.sh} rễ`); show(this.elEx, r.ex && r.st !== 'burrow', r.k === 'moc_quy' ? 'Lõi lộ · chịu thêm sát thương' : r.k === 'dau_tau_ma' ? 'Trật bánh · chịu thêm sát thương' : r.k === 'phuong_bao' ? 'Đáp đất · đánh ngay, chịu thêm sát thương' : 'Lộ đầu · chịu thêm sát thương'); show(this.elEn, r.en, 'Cuồng Nộ');
    this.bar.classList.toggle('shield', r.sh > 0 || tm === 3 || fm === 1 || fm === 2);
    show(this.elNp, r.n > 1, `${r.n} người · máu ×${[1, 1.35, 1.7, 2][Math.min(3, r.n - 1)]}`);
  }
  // ---- boss 3: the loop's warning lamps and the two Ghi Bẫy levers ------------------------------------------------------
  // Lamps: a post with a head beside the rails every 7 m (instanced, two meshes for all). Dim red at rest, blinking while it
  // revs, bright red where a strip of track is about to be run over, cyan while it is Hơi Ma. Levers: a handle that tilts
  // when thrown, a lamp that is grey (stuck), pulsing yellow (Hơi Ma: can be thrown), green (thrown), flashing white when the
  // train is less than 4 s from that switch (throw now).
  trackBuild(v, r) {
    const P = ghostPaths(Math.floor(r.h[0]), r.h[1], Math.floor(r.h[2])), lamps = ghostLamps(P), n = lamps.length, y = r.h[1];
    const post = new THREE.BoxGeometry(0.16, 1.5, 0.16); post.translate(0, 0.75, 0); const head = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const posts = new THREE.InstancedMesh(post, new THREE.MeshLambertMaterial({ color: 0x2a2f3a }), n), heads = new THREE.InstancedMesh(head, new THREE.MeshBasicMaterial({ color: 0xffffff }), n), m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < n; i++) { m4.makeTranslation(lamps[i][0], y, lamps[i][1]); posts.setMatrixAt(i, m4); m4.makeTranslation(lamps[i][0], y + 1.7, lamps[i][1]); heads.setMatrixAt(i, m4); heads.setColorAt(i, col.setHex(0x501818)); }
    posts.frustumCulled = heads.frustumCulled = false; this.scene.add(posts, heads);
    const beamGeo = new THREE.CylinderGeometry(0.45, 0.7, 16, 12, 1, true); beamGeo.translate(0, 8, 0);
    const levers = P.spurs.map(sp => { const g = new THREE.Group(); g.position.set(sp.lever[0], y + 0.6, sp.lever[2]); const h = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), new THREE.MeshLambertMaterial({ color: 0xc9a050 })); h.position.y = 0.55; const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x777777 })); l.position.y = 1.2; const pivot = new THREE.Group(); pivot.add(h, l); g.add(pivot);
      // ACCEPT-M6 #4: a beam of light over the lever, seen from anywhere in the ring while it is Hơi Ma (white when it is time)
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffd040, transparent: true, forceSinglePass: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.position.y = 0.9; beam.visible = false; g.add(beam);
      this.scene.add(g); return { g, pivot, lamp: l, sw: sp.sw, beam, urgent: false }; });
    v.track = { P, lamps, posts, heads, levers, col, lit: new Float32Array(n), last: -1 };
  }
  trackUpdate(v, r, now, calm) {
    if (!v.track) this.trackBuild(v, r);
    const T = v.track, tk = r.tk, mode = tk[0], blink = calm ? 1 : (Math.sin(now * 18) > 0 ? 1 : 0.35);
    // which lamps sit next to a strip of track that is about to be run over (the soonest strip wins its brightness)
    T.lit.fill(0);
    for (const c of r.casts) { if (c[0] !== 'lao_ray') continue; const urgency = 1 - Math.min(1, c[8] / 3), cx = c[2] + Math.cos(c[5]) * c[6] / 2, cz = c[3] + Math.sin(c[5]) * c[6] / 2;
      for (let i = 0; i < T.lamps.length; i++) { const L = T.lamps[i]; if (Math.abs(L[0] - cx) < 5 && Math.abs(L[1] - cz) < 5) T.lit[i] = Math.max(T.lit[i], 0.35 + 0.65 * urgency); } }
    const col = T.col;
    for (let i = 0; i < T.lamps.length; i++) {
      const k = T.lit[i];
      if (mode === 3) col.setRGB(0.25 + 0.7 * k * blink, 0.7 + 0.3 * k, 0.95);   // Hơi Ma: cyan, flashing where it comes
      else if (mode === 1) col.setRGB(blink, 0.08, 0.05);                         // revving: the whole loop blinks red
      else if (k > 0) col.setRGB(0.4 + 0.6 * k * blink, 0.06, 0.04);
      else col.setRGB(0.3, 0.09, 0.08);
      T.heads.setColorAt(i, col);
    }
    T.heads.instanceColor.needsUpdate = true;
    for (let i = 0; i < T.levers.length; i++) {
      const Lv = T.levers[i], st = tk[2 + i], eta = tk[4 + i], urgent = st === 1 && eta > 0.3 && eta < LEVER_WINDOW;   // a throw now holds the switch until the train is there
      Lv.pivot.rotation.z = appr(Lv.pivot.rotation.z, st === 2 ? -0.9 : 0.35, 0.2);
      Lv.lamp.material.color.setHex(st === 0 ? 0x666666 : st === 2 ? 0x40ff70 : urgent ? (blink > 0.5 ? 0xffffff : 0xffc020) : (Math.sin(now * 4) > 0 ? 0xffd040 : 0xb08020));
      Lv.lamp.scale.setScalar(urgent ? 1.6 : 1);
      Lv.beam.visible = st >= 1;   // Hơi Ma: yellow, breathing; white and wide when the train is under 4 s from this switch; green once thrown
      if (st >= 1) { Lv.beam.material.color.setHex(st === 2 ? 0x40ff70 : urgent ? 0xffffff : 0xffc020); Lv.beam.material.opacity = urgent ? (calm ? 0.6 : 0.45 + 0.25 * blink) : 0.22 + 0.1 * Math.sin(now * 4); Lv.beam.scale.set(urgent ? 1.8 : 1, 1, urgent ? 1.8 : 1); }
      if (urgent && !Lv.urgent) {   // the window opens: a bell, and the hint when the player stands at this lever
        const gp = Lv.g.position, me = this.g.player.pos; if (this.g.feel && this.g.feel.event) this.g.feel.event('boss.train.window', [gp.x, gp.y + 1, gp.z]);
        if (Math.hypot(me[0] - gp.x, me[2] - gp.z) < 12) this.showHint('Bẻ Ghi Bẫy NGAY! <small>Chuột phải vào cần ghi: tàu sắp tới ghi.</small>', 2.2, now);
      }
      Lv.urgent = urgent; this.cue.lever[i] = st; this.cue.urgent[i] = urgent;
    }
    this.cue.ghost = mode === 3; this.cue.broke = tk[10] ?? -1; this.cue.need = tk[11] || 3; this.cue.stun = tk[8];
    let urg = false; for (let i = 0; i < T.levers.length; i++) if (T.levers[i].urgent) urg = true;
    if (urg !== this.hintNow) { this.hintNow = urg; this.hint.classList.toggle('now', urg); }
  }
  trackDispose(v) { const T = v.track; this.scene.remove(T.posts, T.heads); T.posts.dispose(); T.heads.dispose(); for (const L of T.levers) { this.scene.remove(L.g); L.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } v.track = null; }
  // events of boss 3: whistle, steam, the switch thrown, the derail; returns true when handled
  trainFx(m, v, A, F, fx) {
    const P = this.g.player.pos, d = Math.hypot(P[0] - m.x, P[2] - m.z), ev = id => F && F.event && F.event(id, [m.x, m.y + 2, m.z]);
    if (m.e === 'engage') { this.g.toast('Đầu Tàu Ma hú còi! Đứng ngoài đường ray khi đèn đỏ sáng.'); ev('boss.train.whistle'); return true; }
    if (m.e === 'charge') { ev('boss.train.whistle'); this.shake(m.x, m.z, 0.25); return true; }
    if (m.e === 'ghost') {
      const now = performance.now() / 1000, need = m.need || 3;
      if (!this.hintSeen) this.showHint(`Hơi Ma: đầu tàu <b>không chịu đòn</b>.<small>Đứng cạnh cột sáng vàng (Ghi Bẫy). Khi cột <b>chớp trắng</b> và nghe tiếng chuông, bấm chuột phải vào cần ghi: tàu lao vào đường cụt và trật bánh.<br>Hoặc phá ${need} Toa Ma: hơi ma tan, tàu sụp xuống ray.</small>`, 9, now);
      else this.showHint(`Hơi Ma: bẻ Ghi Bẫy khi cột sáng chớp trắng, hoặc phá ${need} Toa Ma.`, 4.5, now);
      this.hintSeen = true; ev('boss.train.whistle'); return true;
    }
    if (m.e === 'immune') { this.showHint(`Đầu tàu đang là Hơi Ma, đánh không trúng.<small>Bẻ Ghi Bẫy (cột sáng vàng) khi nó chớp trắng · hoặc phá Toa Ma: ${m.n}/${m.need}</small>`, 3.5, performance.now() / 1000); return true; }
    if (m.e === 'wagonBurst') {
      ev('boss.train.wagon'); if (fx) fx.burst(m.x - 0.5, m.y + 1.5, m.z - 0.5, ID.snow, 16);
      if (m.ghost) this.showHint(m.n >= m.need ? 'Hơi ma tan!' : `Toa Ma vỡ: ${m.n}/${m.need}. Phá thêm ${m.need - m.n} toa để hơi ma tan.`, 2.5, performance.now() / 1000);
      return true;
    }
    if (m.e === 'derail' && m.why === 'wagons') { this.g.toast('Hơi ma tan: Đầu Tàu Ma sụp xuống ray! Đánh nó ngay (chịu thêm sát thương).'); ev('boss.train.derail'); this.shake(m.x, m.z, 0.9); if (fx) for (let i = 0; i < 4; i++) fx.burst(m.x - 0.5 + (i % 2) * 2 - 1, m.y + 1 + i, m.z - 0.5, i % 2 ? ID.iron_block : ID.snow, 26); return true; }
    if (m.e === 'lever') { ev('boss.train.lever'); return true; }
    if (m.e === 'divert') { this.g.toast('Ghi đã bẻ: tàu lao vào đường cụt!'); ev('boss.train.whistle'); return true; }
    if (m.e === 'derail') { this.g.toast('Đầu Tàu Ma trật bánh! Đánh nó ngay.'); ev('boss.train.derail'); this.shake(m.x, m.z, 0.9); if (fx) for (let i = 0; i < 5; i++) fx.burst(m.x - 0.5 + (i % 3) - 1, m.y + 1 + (i >> 1), m.z - 0.5, i % 2 ? ID.iron_block : ID.gravel, 30); return true; }
    if (m.e === 'rerail') { this.g.toast('Đầu Tàu Ma lại lên ray.'); ev('boss.train.whistle'); return true; }
    if (m.e === 'hit' && (m.k2 === 'phun_hoi' || m.k2 === 'xa_hoi')) { ev('boss.train.steam'); if (fx) { const n = m.k2 === 'xa_hoi' ? 5 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283; fx.burst(m.cx - 0.5 + Math.cos(a) * 2.5, m.y + 0.8, m.cz - 0.5 + Math.sin(a) * 2.5, ID.snow, 18); } } if (v) v.slam = 0.3; this.shake(m.cx, m.cz, 0.2); return true; }
    if (m.e === 'hit' && m.k2 === 'dam_cut') { ev('boss.train.derail'); return false; }
    void d; void A; return false;
  }
  // ---- boss 4: the storm over each lightning mark and the bolts ---------------------------------------------------------
  // Each Sét Đánh mark gets a column of pale light from a dark cloud 20 m up down to the ground: faint at first, brighter and
  // flickering as the wind-up runs out, so the spot reads from across the island and from above. When the strike lands a
  // jagged bolt of white boxes stands for 0.25 s and the ground bursts. Built once: 12 columns and clouds, 6 bolts of 7 segments.
  stormBuild() {
    const grp = new THREE.Group(), colG = new THREE.CylinderGeometry(0.3, 0.75, 20, 8, 1, true), cloudG = new THREE.CircleGeometry(3.4, 18), segG = new THREE.BoxGeometry(1, 1, 1);
    colG.translate(0, 10, 0); cloudG.rotateX(Math.PI / 2);
    const cols = [], bolts = [];
    for (let i = 0; i < 12; i++) {
      const col = new THREE.Mesh(colG, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, forceSinglePass: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      const cloud = new THREE.Mesh(cloudG, new THREE.MeshBasicMaterial({ color: 0x20263a, transparent: true, forceSinglePass: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })); cloud.position.y = 20;
      const g = new THREE.Group(); g.add(col, cloud); g.visible = false; grp.add(g); cols.push({ g, col, cloud });
    }
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xeaffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(), segs = []; for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(segG, boltMat); g.add(m); segs.push(m); } g.visible = false; grp.add(g); bolts.push({ g, segs, t: 0 }); }
    this.scene.add(grp); this.storm = { grp, cols, bolts, next: 0 };
  }
  stormBolt(x, y, z) {
    if (!this.storm) this.stormBuild(); const S = this.storm, B = S.bolts[S.next++ % S.bolts.length];
    let px = x, pz = z, py = y + 24; B.t = 0.25; B.g.visible = true;
    for (let k = 0; k < B.segs.length; k++) {   // a zigzag down to the mark: each segment a thin box from one kink to the next
      const ny = k === B.segs.length - 1 ? y : py - 24 / B.segs.length, nx = k === B.segs.length - 1 ? x : x + (Math.random() - 0.5) * 2.4, nz = k === B.segs.length - 1 ? z : z + (Math.random() - 0.5) * 2.4;
      const m = B.segs[k], dx = nx - px, dy = ny - py, dz = nz - pz, L = Math.hypot(dx, dy, dz);
      m.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2); m.scale.set(0.22, L, 0.22); m.quaternion.setFromUnitVectors(tmpUp, tmpV.set(dx / L, dy / L, dz / L)); px = nx; py = ny; pz = nz;
    }
  }
  stormUpdate(dt, now, calm) {
    const S = this.storm; let n = 0;
    for (const v of this.bosses.values()) if (v.key === 'phuong_bao') for (const c of v.rec.casts) {
      if (c[0] !== 'set_danh') continue; if (!S) { this.stormBuild(); return; }
      if (n >= S.cols.length) break; const C = S.cols[n++], p = 1 - c[8] / c[9], fl = calm ? 1 : 0.75 + 0.25 * Math.sin(now * 30 + n * 2);
      C.g.visible = true; C.g.position.set(c[2], c[4], c[3]); C.col.material.opacity = (0.06 + 0.42 * p * p) * fl; C.col.scale.set(0.6 + 0.8 * p, 1, 0.6 + 0.8 * p); C.cloud.material.opacity = 0.35 + 0.4 * p;
    }
    if (!S) return;
    for (let i = n; i < S.cols.length; i++) S.cols[i].g.visible = false;
    for (const B of S.bolts) if (B.g.visible) { B.t -= dt; B.g.visible = B.t > 0; B.segs[0].material.opacity = calm ? 0.8 : B.t > 0.12 ? 1 : (Math.sin(now * 60) > 0 ? 0.9 : 0.3); }
  }
  // events of boss 4: the screech, the climb and the dive, the bolts, the gust; returns true when handled
  stormFx(m, v, A, F, fx) {
    const ev = (id, y = 2) => F && F.event && F.event(id, [m.x, m.y + y, m.z]);
    if (m.e === 'engage') { this.g.toast('Phượng Bão thét lên! Tránh vòng sáng của sét, dải gió xanh và dải đỏ của cú bổ nhào.'); ev('boss.storm.screech'); return true; }
    if (m.e === 'thunder') { ev('boss.storm.thunder', 12); return true; }
    if (m.e === 'climb') { this.g.toast('Phượng Bão bay vút lên: nó sắp bổ nhào!'); ev('boss.storm.screech'); return true; }
    if (m.e === 'dive') { ev('boss.storm.dive'); return true; }
    if (m.e === 'land') { this.g.toast('Phượng Bão đáp đất: đánh ngay!'); this.shake(m.x, m.z, 0.6); if (fx) for (let i = 0; i < 4; i++) fx.burst(m.x - 0.5 + (i % 2) * 2 - 1, m.y + 0.3, m.z - 0.5 + (i >> 1) * 2 - 1, ID.cloudstone, 26); return true; }
    if (m.e === 'takeoff') { if (fx) fx.burst(m.x - 0.5, m.y + 1, m.z - 0.5, ID.snow, 30); return true; }
    if (m.e === 'hit' && m.k2 === 'set_danh') { this.stormBolt(m.cx, m.y, m.cz); ev('boss.storm.thunder', 1); this.shake(m.cx, m.cz, 0.45); if (fx) fx.burst(m.cx - 0.5, m.y + 0.2, m.cz - 0.5, ID.cloudstone, 30); if (v) v.slam = 0.3; return true; }
    if (m.e === 'hit' && m.k2 === 'gio_quat') { ev('boss.storm.gust'); if (v) v.slam = 0.3; if (fx) for (let d = 1; d < m.r; d += 2.5) fx.burst(m.cx - 0.5 + Math.cos(m.yaw || 0) * d, m.y + 0.8, m.cz - 0.5 + Math.sin(m.yaw || 0) * d, ID.snow, 10); this.shake(m.cx, m.cz, 0.25); return true; }
    if (m.e === 'hit' && m.k2 === 'bo_nhao') { ev('boss.storm.dive'); this.shake(m.cx, m.cz, 0.8); A && A.boom && A.boom(1, Math.hypot(this.g.player.pos[0] - m.cx, this.g.player.pos[2] - m.cz)); return true; }
    if (m.e === 'down') { this.g.toast('Phượng Bão đã gục! Gió lặng dần.'); this.shake(m.x, m.z, 0.9); A && A.boom && A.boom(1.2, 0); if (fx) for (let i = 0; i < 6; i++) fx.burst(m.x - 0.5 + (i % 3) - 1, m.y + 1 + (i >> 1), m.z - 0.5, i % 2 ? ID.snow : ID.cloudstone, 40); return true; }
    return false;
  }
  dispose() { for (const v of this.bosses.values()) { v.model.dispose(); if (v.track) this.trackDispose(v); } for (const v of this.adds.values()) v.model.dispose(); this.bar.remove(); this.hint.remove(); if (this.storm) { this.scene.remove(this.storm.grp); this.storm.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } }
}
