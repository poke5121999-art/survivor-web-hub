// M5 fauna (client): the Sổ Sinh Vật (journal UI, aim-to-observe), riding a tamed buffalo, taming feedback.
// Owned by Survival (survival.js): `s.fauna`. Nothing here runs per frame unless a creature is under the crosshair
// (one cheap ray test every 0.4 s) or the player is riding.
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { FAUNA } from '../shared/data/fauna.js?v=20261214c';
import { ITEM, ITEMS, itemName } from '../shared/data/items.js?v=20261214c';
import { JOURNAL, SPECIES_IDS, OBSERVE_S, OBSERVE_RANGE, BEHAVIOUR_VI, pageOf, pageXp } from '../shared/data/journal.js?v=20261214c';
import { createCreature, SPECIES } from './creatures.js?v=20261214c';
import { itemIcon } from './survival.js?v=20261214c';   // a cycle through survival.js is fine: only used once the game runs

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STAGE_VI = { young: 'non', adult: 'trưởng thành', old: 'già' };
const CSS = `
#fjv .card{width:96px;height:112px;background:#0000004d;border:1px solid #ffffff22;border-radius:8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;padding:4px 2px;position:relative}
#fjv .card:hover,#fjv .card.on{border-color:#f0d890;background:#d9b25a22} #fjv .card img{width:80px;height:80px;image-rendering:auto} #fjv .card span{font:600 11px system-ui;text-align:center;line-height:1.2;margin-top:2px}
#fjv .card.un img{opacity:.9} #fjv .card.un span{opacity:.5} #fjv .tag{display:inline-block;background:#0004;border:1px solid #ffffff2a;border-radius:10px;padding:1px 8px;margin:2px 3px 2px 0;font:12px system-ui}
#fjv a.drop{cursor:pointer;color:#f0d890;white-space:nowrap;margin-right:10px} #fjv h4{margin:10px 0 3px;font:600 13px Georgia,serif;color:#f0d890}
#fobs{position:fixed;left:50%;top:calc(50% + 34px);width:120px;margin-left:-60px;height:5px;background:#0008;border-radius:3px;overflow:hidden;display:none;z-index:20;pointer-events:none}
#fobs i{display:block;height:100%;background:#9fe0a0;width:0}
`;

export class FaunaView {
  constructor(surv) {
    this.s = surv; this.g = surv.g; this.pages = {}; this.riding = null; this.obs = { sp: null, t: 0, last: 0 }; this.lookAt = 0; this.sel = null; this.png = new Map();
    if (!document.getElementById('fjcss')) { const st = document.createElement('style'); st.id = 'fjcss'; st.textContent = CSS; document.head.appendChild(st); }
    document.body.insertAdjacentHTML('beforeend', '<div id="fobs"><i></i></div>');
  }

  // "not hungry yet": a small pill with the time left until the animal eats again
  feedCd(m) {
    let el = document.getElementById('feedcd'); if (!el) { el = document.createElement('div'); el.id = 'feedcd'; el.style.cssText = 'position:fixed;left:50%;top:62%;transform:translateX(-50%);padding:5px 12px;background:#120d0acc;border:1px solid #d9b25a88;border-radius:999px;color:#f3e8d2;font:600 13px system-ui;z-index:12;pointer-events:none;display:none'; document.body.appendChild(el); }
    const end = performance.now() + m.ms, name = JOURNAL[m.sp] ? JOURNAL[m.sp].vi : m.sp; clearInterval(this.fcT);
    const tick = () => { const left = Math.max(0, end - performance.now()); if (left <= 0) { el.style.display = 'none'; clearInterval(this.fcT); return; } const s = Math.ceil(left / 1000); el.textContent = `${name} đói lại sau ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; el.style.display = 'block'; };
    tick(); this.fcT = setInterval(tick, 500); clearTimeout(this.fcH); this.fcH = setTimeout(() => { el.style.display = 'none'; clearInterval(this.fcT); }, 6000);   // shown for 6 s after the click
  }

  onServer(m) {
    switch (m.t) {
      case 'journal': this.pages = m.pages || {}; if (this.s.ui === 'journal') this.render(); return true;
      case 'journalPage': {
        this.g.feel && this.g.feel.event('journal.page'); this.g.toast(`Sổ Sinh Vật: thêm trang ${JOURNAL[m.sp] ? JOURNAL[m.sp].vi : m.sp} (+${m.xp} EXP${m.ink ? `, +${m.ink} Bột Mực` : ""})`);
        this.s.gain && this.s.gain('+' + m.xp + ' EXP'); return true;
      }
      case 'tamed': { const v = this.s.mobs.get(m.id); this.g.feel && this.g.feel.event('pet.tame', v ? [v.pos[0], v.pos[1] + 1, v.pos[2]] : null); return true; }
      case 'feedcd': this.feedCd(m); return true;
      case 'mount': this.riding = { id: m.id, seat: m.seat, at: 0, keys: '' }; this.g.player.vel = [0, 0, 0]; return true;
      case 'dismount': this.riding = null; if (m.pos) { this.g.player.pos = m.pos.slice(); this.g.player.vel = [0, 0, 0]; } return true;
    }
    return false;
  }

  // ---- riding: the server steers the buffalo, we send WASD + the camera yaw 10 times a second and sit where it is ----
  rideStep(dt, P, keys) {
    const R = this.riding; if (!R) return false;
    const v = this.s.mobs.get(R.id); if (!v) { this.riding = null; return false; }
    P.pos[0] = v.pos[0]; P.pos[1] = v.pos[1] + R.seat; P.pos[2] = v.pos[2]; P.vel[0] = P.vel[1] = P.vel[2] = 0;
    const f = (keys.has('forward') ? 1 : 0) - (keys.has('back') ? 1 : 0), s = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), now = performance.now(), k = f + ',' + s;
    if (now - R.at > 100 || (k !== R.keys && now - R.at > 40)) { R.at = now; R.keys = k; this.g.send({ t: 'ride', f, s, yaw: P.yaw }); }
    if (keys.has('sneak') && now - (R.down || 0) > 600) { R.down = now; this.g.send({ t: 'dismount' }); }
    return true;
  }

  // ---- observing: while the crosshair rests on a creature within range, tell the server (it counts the 5 s and checks the aim) ----
  update(dt, P) {
    const bar = $('#fobs'); if (!bar) return;
    if (this.g.overlay || this.s.dead || this.riding || !this.s.on) { if (this.obs.sp) this.stopObs(bar); return; }
    const now = performance.now(); if (now - this.lookAt < 400) { this.tickBar(bar, now); return; } this.lookAt = now;
    const hit = this.s.aimMob(this.g.player.eye(), this.g.player.dir(), OBSERVE_RANGE), v = hit && hit.mob;
    if (!v || !JOURNAL[v.sp]) { if (this.obs.sp) this.stopObs(bar); return; }
    this.g.send({ t: 'look', id: v.id });   // a known species too: the server adds the behaviours and stages it sees to the page
    if (this.pages[v.sp]) { if (this.obs.sp) this.stopObs(bar); return; }
    if (this.obs.sp !== v.sp || now - this.obs.last > 1500) this.obs = { sp: v.sp, t: 0, last: now, from: now }; else { this.obs.t += Math.min(1, (now - this.obs.last) / 1000); this.obs.last = now; }
    this.tickBar(bar, now);
  }
  tickBar(bar, now) { if (!this.obs.sp) return; bar.style.display = 'block'; bar.firstChild.style.width = Math.min(100, 100 * (this.obs.t + Math.min(0.4, (now - this.obs.last) / 1000)) / OBSERVE_S) + '%'; }
  stopObs(bar) { this.obs = { sp: null, t: 0, last: 0 }; bar.style.display = 'none'; }

  // ---- portraits: one creature drawn once into a small image with its own throwaway renderer (no lasting WebGL context) ----
  portraits(ids) {
    const need = ids.filter(k => !this.png.has(k)); if (!need.length) return;
    const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(192, 192, false); R.setPixelRatio(1);
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xdfeaff, 0x6a5a3a, 1.5)); const sun = new THREE.DirectionalLight(0xfff0d0, 2.2); sun.position.set(-3, 5, 4); sc.add(sun);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50), box = new THREE.Box3(), size = new THREE.Vector3(), ctr = new THREE.Vector3();
    for (const key of need) {
      const [sp, known] = key.split(':'), c = createCreature(sp, 0);
      c.update(0, { yaw: Math.PI / 2 - 0.6, action: 'idle', age: 1, t: 1.3 }); sc.add(c.root); c.root.updateMatrixWorld(true);
      c.root.traverse(o => { if (o.isMesh) o.material = known === '1' ? (o.userData.g ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true })) : new THREE.MeshBasicMaterial({ color: 0x0f0c0a }); });
      box.setFromObject(c.root); box.getSize(size); box.getCenter(ctr);
      const d = Math.max(size.y * 1.05, size.x * 0.85, size.z * 0.85) / (2 * Math.tan(14 * Math.PI / 180)) + size.z * 0.5;
      cam.position.set(ctr.x, ctr.y + size.y * 0.12, ctr.z + d); cam.lookAt(ctr.x, ctr.y - size.y * 0.02, ctr.z);
      R.render(sc, cam); this.png.set(key, R.domElement.toDataURL('image/png'));
      sc.remove(c.root); c.root.traverse(o => { if (o.isMesh && o.material && !o.material.entL) o.material.dispose(); }); c.dispose();
    }
    R.dispose(); R.forceContextLoss && R.forceContextLoss();
  }
  img(sp) { const k = sp + ':' + (this.pages[sp] ? 1 : 0); return this.png.get(k) || ''; }

  // ---- the journal UI ----
  toggle() { if (this.s.ui) this.s.close(); else this.open(); }
  open(sp) {
    const S = this.s; S.ui = 'journal'; this.g.overlay = 'inv'; document.exitPointerLock && document.exitPointerLock(); $('#svinv').style.display = 'flex';
    if (sp) this.sel = sp; else if (!this.sel) this.sel = SPECIES_IDS.find(k => this.pages[k]) || SPECIES_IDS[0];
    this.portraits(SPECIES_IDS.map(k => k + ':' + (this.pages[k] ? 1 : 0)));
    this.render();
  }
  render() {
    const P = $('#svinv .panel'), done = SPECIES_IDS.filter(k => this.pages[k]).length;
    P.innerHTML = `<div id="fjv" style="width:min(940px,calc(94vw / var(--ui,1)));height:min(calc(74vh / var(--ui,1)),600px);display:flex;flex-direction:column"><h3>Sổ Sinh Vật <span style="opacity:.6;font-size:12px">${done}/${SPECIES_IDS.length} trang · nhìn thẳng vào một loài trong ${OBSERVE_S} giây để ghi trang · <a data-book style="cursor:pointer;color:#f0d890">mở Sổ Vạn Vật</a></span></h3>
      <div style="flex:1;min-height:0;display:flex;gap:14px"><div id="fjl" style="width:340px;display:flex;flex-wrap:wrap;gap:6px;align-content:flex-start;overflow:auto">${SPECIES_IDS.map(k => `<div class="card${this.pages[k] ? '' : ' un'}${this.sel === k ? ' on' : ''}" data-sp="${k}"><img src="${this.img(k)}"><span>${this.pages[k] ? esc(JOURNAL[k].vi) : '???'}</span></div>`).join('')}</div>
      <div id="fjd" style="flex:1;overflow:auto;padding-left:14px;border-left:1px solid #ffffff22"></div></div></div>`;
    $('#fjl').onclick = e => { const c = e.target.closest('[data-sp]'); if (c) { this.sel = c.dataset.sp; this.render(); } };
    P.querySelector('[data-book]').onclick = () => this.s.openBook();
    this.detail();
  }
  detail() {
    const D = $('#fjd'), sp = this.sel, pg = sp && pageOf(sp), have = sp && this.pages[sp];
    if (!pg) { D.innerHTML = '<i style="opacity:.6">Chọn một loài bên trái.</i>'; return; }
    if (!have) { D.innerHTML = `<div style="display:flex;gap:14px"><img src="${this.img(sp)}" style="width:200px;height:200px"><div><div style="font:700 18px Georgia,serif">???</div><div style="opacity:.75;margin-top:8px;line-height:1.6">Chưa có trang này. Đứng cách tối đa ${OBSERVE_RANGE} m, ngắm thẳng vào con vật trong ${OBSERVE_S} giây để ghi lại: hình, nơi sống, thức ăn, tập tính và đồ rơi. Ghi xong được ${pageXp(sp)} EXP (một lần).</div></div></div>`; return; }
    const J = this.pages[sp], drops = pg.drops.map(k => `<a class="drop" data-item="${ITEM[k]}"><img src="${itemIcon(ITEM[k], 20)}" style="width:18px;height:18px;vertical-align:-4px;image-rendering:pixelated"> ${esc(itemName(ITEM[k]))}</a>`).join('');
    D.innerHTML = `<div style="display:flex;gap:14px"><img src="${this.img(sp)}" style="width:200px;height:200px"><div style="flex:1"><div style="font:700 20px Georgia,serif">${esc(pg.vi)}</div><div style="opacity:.6;font-size:12px">${esc(SPECIES[sp] ? SPECIES[sp].kind : '')} · ${pg.stance} · ${pg.hp} máu · ${pg.dmg} sát thương</div>
      <div style="margin-top:8px;line-height:1.55">${esc(pg.note)}</div></div></div>
      <h4>Nơi sống</h4><div>${esc(pg.habitat)}</div><h4>Thức ăn</h4><div>${esc(pg.diet)}</div>
      <h4>Tập tính đã thấy</h4><div>${(J.beh || []).map(b => `<span class="tag">${esc(BEHAVIOUR_VI[b] || b)}</span>`).join('') || '<i style="opacity:.6">chưa thấy gì</i>'}</div>
      <h4>Giai đoạn đã thấy</h4><div>${(J.st || []).map(b => `<span class="tag">${STAGE_VI[b] || b}</span>`).join('')}</div>
      <h4>Đồ rơi (bấm để xem cách chế trong Sổ Vạn Vật)</h4><div>${drops || '<i style="opacity:.6">không rơi gì</i>'}</div>`;
    D.onclick = e => { const a = e.target.closest('[data-item]'); if (a) this.s.openBook('', +a.dataset.item); };
  }
}
