// Boss fights on the client (M5 part D): the models, the red ground telegraphs, the boss bar at the top of the screen,
// hit and death effects. The server sends a 'boss' snapshot (10 Hz) to everyone within 100 m and 'bossfx' events;
// bosses and their adds are not in the 'mobs' list, so this view also gives the attack code its hit boxes (`targets`).
// No per-frame allocation: models, telegraph meshes and bar elements are created once and reused.
import * as THREE from '../../vendor/three.module.min.js?v=20261212j';
import { entLight } from './entlight.js?v=20261212j';
import { ID } from '../shared/blocks.js?v=20261212j';
import { BOSSES, ADD_DEFS } from '../shared/data/bosses.js?v=20261212j';
import { createBossModel } from './boss-models.js?v=20261212j';

const CSS = `
#bossbar{position:fixed;left:50%;top:14px;transform:translateX(-50%);width:min(660px,64vw);pointer-events:none;display:none;font:13px system-ui,sans-serif;color:#f3ead8;z-index:20;text-shadow:0 1px 3px #000}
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
`;
const tmpV = new THREE.Vector3();

export class BossView {
  constructor(game) {
    this.g = game; this.scene = game.W.scene; this.bosses = new Map(); this.adds = new Map(); this.targets = []; this.hurt = new Map();
    if (!document.getElementById('bosscss')) { const st = document.createElement('style'); st.id = 'bosscss'; st.textContent = CSS; document.head.appendChild(st); }
    const bar = document.createElement('div'); bar.id = 'bossbar';
    bar.innerHTML = '<div class="bn"><b></b><span class="ph"></span></div><div class="hpw"><i class="chip"></i><i class="hp"></i></div><div class="bt"><span class="sh" style="display:none"></span><span class="ex" style="display:none"></span><span class="en" style="display:none"></span><span class="np" style="display:none"></span><span class="hpn"></span></div>';
    document.body.appendChild(bar); this.bar = bar; this.q = s => bar.querySelector(s); this.barKey = '';
    this.elName = this.q('.bn b'); this.elPh = this.q('.ph'); this.elHp = this.q('.hp'); this.elChip = this.q('.chip'); this.elSh = this.q('.sh'); this.elEx = this.q('.ex'); this.elEn = this.q('.en'); this.elNp = this.q('.np'); this.elHpn = this.q('.hpn');
    this.buildTelegraphs();
  }

  // ---- telegraph pool: filled disc + growing disc + edge ring, or a rectangle (line) with a growing fill ------------------
  buildTelegraphs() {
    const mk = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
    this.mat = { bg: mk(0xff3a2a, 0.2), fill: mk(0xff5a3a, 0.42), edge: mk(0xffb0a0, 0.95), bgR: mk(0xffa020, 0.18), fillR: mk(0xffb030, 0.4), edgeR: mk(0xffe0a0, 0.95) };
    const disc = new THREE.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2);
    const edge = new THREE.RingGeometry(0.955, 1, 64); edge.rotateX(-Math.PI / 2);
    const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2); plane.translate(0.5, 0, 0);
    this.pool = [];
    for (let i = 0; i < 12; i++) {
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
    const bg = ring ? this.mat.bgR : this.mat.bg, fill = ring ? this.mat.fillR : this.mat.fill, edge = ring ? this.mat.edgeR : this.mat.edge;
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
    for (const [id, v] of this.bosses) if (!seenB.has(id)) { entLight.remove(v.ent); v.model.dispose(); this.bosses.delete(id); this.dirtyTargets = true; }
    for (const [id, v] of this.adds) if (!seenA.has(id)) { entLight.remove(v.ent); v.model.dispose(); this.adds.delete(id); this.dirtyTargets = true; }
    if (this.dirtyTargets) { this.targets.length = 0; for (const v of this.bosses.values()) if (v.tgt) this.targets.push(v.tgt); for (const v of this.adds.values()) if (v.tgt) this.targets.push(v.tgt); this.dirtyTargets = false; }
  }
  onHit(m) {   // the server's reply to our own attack
    const v = this.bosses.get(m.id) || this.adds.get(m.id); if (!v) return false;
    v.hurt = 0.14; if (m.pos && this.g.fx) this.g.fx.burst(m.pos[0], m.pos[1] + (v.key === 'moc_quy' || v.key === 'giun_khoan' ? 1.4 : 0.4), m.pos[2], v.key === 'giun_khoan' || v.key === 'boss_mite' ? ID.iron_block : ID.log, v.key === 'boss_sprout' ? 8 : 10);
    return true;
  }
  shake(x, z, k) {
    if (this.g.settings && this.g.settings.reduceMotion) return;
    const P = this.g.player.pos, d = Math.hypot(P[0] - x, P[2] - z); this.g.shake = Math.max(this.g.shake || 0, Math.min(1, k * (1 - d / 40)));
  }
  onFx(m) {
    const A = this.g.audio, v = this.bosses.get(m.id), B = BOSSES[m.k], fx = this.g.fx;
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
    for (const v of this.bosses.values()) {
      const r = v.rec, st = r.st; v.t += dt;
      for (let a = 0; a < 3; a++) v.pos[a] += (v.to[a] - v.pos[a]) * k;
      let dy = v.toYaw - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; v.yaw += dy * k;
      v.slam = Math.max(0, v.slam - dt); v.hurt = Math.max(0, v.hurt - dt); if (st === 'dead') v.dead += dt;
      let cast = null, best = 9;
      for (const c of r.casts) { if (c[0] === 'dap_re_nho') continue; if (c[8] < best) { best = c[8]; cast = c; } }
      if (cast) { if (!v.cast) v.cast = [cast[0], 0]; v.cast[0] = cast[0]; v.cast[1] = 1 - cast[8] / cast[9]; } else v.cast = null;
      v.model.root.position.set(v.pos[0], v.pos[1], v.pos[2]); v.model.root.rotation.y = -v.yaw + Math.PI / 2;
      v.model.update(dt, { t: v.t, st, cast: v.cast, ex: r.ex, sh: r.sh, en: r.en, hot: r.ph >= 2, hurt: v.hurt, slam: v.slam, dead: v.dead, speed: 0 });
      if (!first || Math.hypot(v.pos[0] - P.pos[0], v.pos[2] - P.pos[2]) < first.d) first = { v, d: Math.hypot(v.pos[0] - P.pos[0], v.pos[2] - P.pos[2]) };
    }
    for (const v of this.adds.values()) {
      const dx = v.to[0] - v.pos[0], dz = v.to[2] - v.pos[2]; v.pos[0] += dx * k; v.pos[1] += (v.to[1] - v.pos[1]) * k; v.pos[2] += dz * k;
      let dy = v.toYaw - v.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; v.yaw += dy * k;
      v.t += dt; v.hurt = Math.max(0, v.hurt - dt); const speed = Math.min(1, Math.hypot(dx, dz) * 9 / 2.5);
      v.model.root.position.set(v.pos[0], v.pos[1], v.pos[2]); v.model.root.rotation.y = -v.yaw + Math.PI / 2;
      let cast = null; if (v.key === 'boss_root' && v.sz) for (const c of v.sz.casts) if (c[0] === 'dap_re_nho' && Math.hypot(c[2] - v.pos[0], c[3] - v.pos[2]) < 40) { cast = [c[0], 1 - c[8] / c[9]]; break; }
      v.model.update(dt, { t: v.t, st: 'fight', cast, ex: 0, sh: 0, en: 0, hurt: v.hurt, slam: 0, dead: 0, speed, atk: v.atk });
    }
    // telegraphs for every boss in view
    let n = 0;
    for (const v of this.bosses.values()) for (const c of v.rec.casts) { if (n < this.pool.length) this.setTelegraph(this.pool[n++], c, now, calm); }
    for (let i = n; i < this.pool.length; i++) this.pool[i].grp.visible = false;
    // the bar
    if (first) this.setBar(first.v.rec); else if (this.bar.style.display !== 'none') this.bar.style.display = 'none';
  }
  setBar(r) {
    const B = BOSSES[r.k], key = r.id + ':' + r.ph + ':' + r.sh + ':' + r.ex + ':' + r.en + ':' + r.n + ':' + r.st;
    if (this.bar.style.display !== 'block') { this.bar.style.display = 'block'; this.barKey = ''; }
    const f = Math.max(0, Math.min(1, r.hp / r.max)), w = (f * 100).toFixed(1) + '%' + r.max;
    if (this.lastW !== w) { this.lastW = w; this.elHp.style.width = (f * 100).toFixed(1) + '%'; this.elChip.style.width = (f * 100).toFixed(1) + '%'; this.elHpn.textContent = `${Math.ceil(r.hp).toLocaleString('vi-VN')} / ${r.max.toLocaleString('vi-VN')}`; }
    if (key === this.barKey) return; this.barKey = key;
    this.elName.textContent = B.vi; this.elPh.textContent = `Pha ${r.ph + 1}/${r.np} · ${r.pv}`;
    if (this.bar.dataset.k !== r.k) { this.bar.dataset.k = r.k; for (const s of this.bar.querySelectorAll('.hpw s')) s.remove(); for (const ph of B.phases) if (ph.at < 1) { const s = document.createElement('s'); s.style.left = ph.at * 100 + '%'; this.bar.querySelector('.hpw').appendChild(s); } }
    this.bar.classList.toggle('shield', r.sh > 0); this.bar.classList.toggle('exposed', !!r.ex);
    const show = (el, on, txt) => { el.style.display = on ? '' : 'none'; if (on) el.textContent = txt; };
    show(this.elSh, r.sh > 0, `Vỏ Rễ · còn ${r.sh} rễ`); show(this.elEx, r.ex && r.st !== 'burrow', r.k === 'moc_quy' ? 'Lõi lộ · chịu thêm sát thương' : 'Lộ đầu · chịu thêm sát thương'); show(this.elEn, r.en, 'Cuồng Nộ');
    show(this.elNp, r.n > 1, `${r.n} người · máu ×${[1, 1.35, 1.7, 2][Math.min(3, r.n - 1)]}`);
  }
  dispose() { for (const v of this.bosses.values()) v.model.dispose(); for (const v of this.adds.values()) v.model.dispose(); this.bar.remove(); }
}
