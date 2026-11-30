// Drop 14: CUSTOMIZE screen (owner video 1:12:10 "CUSTOMIZE YOUR THIEF": a tab row, item cards, a turning 3D preview in the
// Layout from the project (ThiefEditorPanel, ~/shred-ref/step0/step0.md): tabs THIEF, GEAR, HATS, PAINTS, DRONES, TRAILS, GOLD;
// set pages = 9 tiles (none + the 8 chest items) in 4 columns, GOLD page = 4 tiles (hat, paint, livery, trail). Not built: THIEF
// (outfit part colours: the free Color32 table is static code data not in the dump, and the thief parts do not exist on the
// robot) and GEAR (Supporter Pack DLC only). DRONES (Livery) is retargeted to the robot's trim like the other sets.
// middle with < > buttons, BACK / ESC), retargeted to the Lóc Cóc robot (owner override): tabs PAINTS / LIVERY / TRAILS /
// GOLD (the chest cosmetic sets, js/sim/cosmetics.js) + HATS (the wardrobe). The preview is the co-op robot avatar (the
// remotes' template, SkeletonUtils clone, own kit material) idling on a turntable in a small renderer that exists only while
// the screen is open (made on open, disposed on close: no cost during play). Locked items show "Open the chest on level N".
import * as THREE from 'three';
import { T } from '../sim/i18n.js';
import { SETS, SET_LEVEL, GOLD_ITEM, setOk } from '../sim/cosmetics.js';
import { HATS } from '../sim/finds.js';
import { robotMat, setRobotLook } from './robot.js';
import { clone as skeletonClone } from '../../vendor/SkeletonUtils.js';

const UI = './art/ui/';
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const css = (c) => c ? `rgb(${c.map(v => Math.round(v * 255)).join(',')})` : '#333';
const TABS = ['hats', 'paint', 'livery', 'trail', 'gold'];   // the project's ThiefEditorPanel order after THIEF / GEAR (not built: see header)
const D2R = Math.PI / 180;

// o: { finds, flags, tpl (remotes template or null), onChange(), onClose(), sfx(name) }
export class Customize {
  constructor(root, o) { this.root = root; this.o = o; this.tab = 'paint'; this.yaw = 0.5; this.hold = 0; this.open = false; }
  show() {
    this.open = true;
    this.root.innerHTML = `<div class="screen" id="custScreen"><div class="panel cust">
      <div class="ptitle">${esc(T('custom.title'))}</div><button class="pclose sbtn" id="cClose">✕</button>
      <div class="tabs" id="cTabs"></div>
      <div class="custBody"><div class="custList" id="cList"></div>
        <div class="custPrev"><canvas id="cCanvas" width="320" height="400"></canvas><button class="sbtn cl" id="cL">‹</button><button class="sbtn cr" id="cR">›</button></div>
        <div class="custNote" id="cNote"></div></div>
      <div class="foot"><span><b>ESC</b>${esc(T('menu.hint.close'))}</span></div></div></div>`;
    const $ = (id) => this.root.querySelector('#' + id);
    $('cClose').addEventListener('click', () => this.close());
    $('custScreen').addEventListener('pointerdown', (e) => { if (e.target.id === 'custScreen') this.close(); });
    // SupporterStage: idle spin 14 deg/s, the turn buttons 160 deg/s while held, drag 0.45 deg per pixel
    for (const [id, d] of [['cL', -1], ['cR', 1]]) { const b = $(id); b.addEventListener('pointerdown', () => { this.hold = d; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { this.hold = 0; }); }
    { const cv = $('cCanvas'); let lx = null; cv.addEventListener('pointerdown', (e) => { lx = e.clientX; }); addEventListener('pointerup', () => { lx = null; });
      cv.addEventListener('pointermove', (e) => { if (lx === null) return; this.yaw += (e.clientX - lx) * 0.45 * D2R; lx = e.clientX; }); }
    this.render(); this.startPreview($('cCanvas'));
  }
  close() { this.stopPreview(); this.open = false; this.root.innerHTML = ''; this.o.onClose && this.o.onClose(); }
  // the items of a tab: [label, swatch css, owned, selected, pick()]
  items(tab) {
    const F = this.o.finds, fl = this.o.flags, L = F.look, out = [];
    if (tab === 'hats') { for (const h of HATS) if (h.id !== 11) out.push([T('hat.' + h.key), h.id ? `url(${UI}hat_${h.key}.webp)` : '', F.hatOk(h.id), F.hat === h.id, () => { F.hat = h.id; }, 'hat']); return out; }
    if (tab === 'gold') { const h = HATS.find(x => x.id === 11); if (h) out.push([T('hat.' + h.key), `url(${UI}hat_${h.key}.webp)`, F.hatOk(h.id), F.hat === h.id, () => { F.hat = F.hat === h.id ? 0 : h.id; }, 'hat']); }   // GoldPieces 4: hat, paint, livery, trail
    const kinds = tab === 'gold' ? ['paint', 'livery', 'trail'] : [tab];
    for (const k of kinds) SETS[k].forEach((e, i) => {
      if (tab === 'gold' ? i !== GOLD_ITEM : i === GOLD_ITEM) return;
      const c = k === 'trail' ? (e[1] ? `radial-gradient(${css(e[1])}, ${css(e[2])})` : '#333') : `linear-gradient(135deg, ${css(e[1])} 60%, ${css(e[2])} 60%)`;
      out.push([T(k + '.' + e[0]), c, setOk(fl, k, i), L[k] === i, () => { L[k] = (tab === 'gold' && L[k] === i) ? 0 : i; }, k, i]);
    });
    return out;
  }
  render() {
    const $ = (id) => this.root.querySelector('#' + id); if (!$('cTabs')) return;
    $('cTabs').innerHTML = TABS.map(t => `<button class="tab sbtn${t === this.tab ? ' sel' : ''}" data-t="${t}">${esc(T('custom.tab.' + t))}</button>`).join('');
    $('cTabs').querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { this.tab = b.dataset.t; this.o.sfx && this.o.sfx('sfx_tab_upgrades'); this.render(); }));
    const lvl = this.tab === 'gold' ? SET_LEVEL.gold : SET_LEVEL[this.tab];
    $('cList').innerHTML = this.items(this.tab).map(([n, c, ok, sel], j) => `<button class="custCard sbtn${sel ? ' sel' : ''}${ok ? '' : ' locked'}" data-j="${j}" ${ok ? '' : 'disabled'}>
      <i class="sw" style="background:${c}${/^url/.test(c) ? ';background-size:contain;background-repeat:no-repeat;background-position:center' : ''}"></i><span>${esc(n)}</span>${ok ? (sel ? '<b>✓</b>' : '') : '<em>🔒</em>'}</button>`).join('');
    const list = this.items(this.tab);
    $('cList').querySelectorAll('.custCard').forEach(b => b.addEventListener('click', () => { const it = list[+b.dataset.j]; if (!it || !it[2]) return; it[4](); this.o.sfx && this.o.sfx('sfx_ui_click'); this.o.onChange && this.o.onChange(); this.applyPreview(); this.render(); }));
    const owned = list.filter(x => x[2]).length;
    $('cNote').innerHTML = `<div class="nm">${esc(T('custom.tab.' + this.tab))}</div><div class="ds">${esc(T('custom.note.' + this.tab))}</div>` +
      (this.tab !== 'hats' && owned < list.length ? `<div class="small">${esc(T('set.locked', lvl))}</div>` : '');
  }
  // ---- the turning preview ----
  startPreview(cv) {
    const tpl = this.o.tpl; if (!tpl || !cv) return;
    try {
      const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(cv.width, cv.height, false); r.outputColorSpace = THREE.SRGBColorSpace;
      const sc = this.sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xfff2e0, 0x3a3f58, 2.2)); const d = new THREE.DirectionalLight(0xfff0d8, 2); d.position.set(1.5, 3, 2.5); sc.add(d);
      const cam = this.cam = new THREE.PerspectiveCamera(30, cv.width / cv.height, 0.1, 30); cam.position.set(0, 1.05, 4.2); cam.lookAt(0, 0.85, 0);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.06, 40), new THREE.MeshStandardMaterial({ color: 0x2a3154, roughness: 0.6 })); disc.position.y = -0.03; sc.add(disc);
      const bot = this.bot = skeletonClone(tpl.scene); this.mat = robotMat(); bot.traverse(o => { if (o.isMesh && o.material && o.material.userData && o.material.userData.lock) o.material = this.mat; });
      sc.add(bot);
      const idle = tpl.split && tpl.split.Idle; if (idle) { this.mix = new THREE.AnimationMixer(bot); this.mix.clipAction(idle.lo).play(); this.mix.clipAction(idle.up).play(); }
      // trail preview: a ring of sparkles drifting off the robot's back
      const N = 48, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      this.tr = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sc.add(this.tr); this.trN = N;
      this.applyPreview();
      let last = performance.now(); const loop = (now) => { if (!this.r) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; this.frame(dt, now / 1000); this.raf = requestAnimationFrame(loop); };
      this.raf = requestAnimationFrame(loop);
    } catch (e) { console.warn('customize preview', e); this.stopPreview(); }
  }
  applyPreview() {
    if (!this.mat) return; const L = this.o.finds.look; setRobotLook(this.mat, L, SETS.paint, SETS.livery);
    const t = SETS.trail[L.trail] || SETS.trail[0]; this.trC = t[1] ? [new THREE.Color().setRGB(...t[1], 'srgb'), new THREE.Color().setRGB(...t[2], 'srgb')] : null; this.tr.visible = !!t[1];
  }
  frame(dt, t) {
    this.yaw += dt * (this.hold ? this.hold * 160 : 14) * D2R; this.bot.rotation.y = this.yaw;
    if (this.mix) this.mix.update(dt);
    if (this.tr.visible) { const P = this.tr.geometry.attributes.position.array, C = this.tr.geometry.attributes.color.array;
      for (let i = 0; i < this.trN; i++) { const u = ((t * 0.35 + i / this.trN) % 1), a = this.yaw + Math.PI + (i % 6 - 2.5) * 0.12, rr = 0.25 + u * 0.6;
        P[i * 3] = Math.sin(a) * rr; P[i * 3 + 1] = 0.15 + u * 0.9 + 0.05 * Math.sin(i * 7 + t * 3); P[i * 3 + 2] = Math.cos(a) * rr;
        const c = this.trC[i & 1], f = 1 - u; C[i * 3] = c.r * f; C[i * 3 + 1] = c.g * f; C[i * 3 + 2] = c.b * f; }
      this.tr.geometry.attributes.position.needsUpdate = true; this.tr.geometry.attributes.color.needsUpdate = true; }
    this.r.render(this.sc, this.cam);
  }
  stopPreview() {
    if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0;
    if (this.r) { this.sc && this.sc.traverse(o => { if (o.geometry && o !== this.bot && !o.isSkinnedMesh) o.geometry.dispose(); }); if (this.mat) this.mat.dispose(); this.r.dispose(); this.r.forceContextLoss(); }
    this.r = null; this.sc = null; this.bot = null; this.mat = null; this.mix = null;
  }
}
