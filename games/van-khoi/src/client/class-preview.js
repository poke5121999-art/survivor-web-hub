// UX-1.4: a small, live, rotating 3D preview of each class's avatar with its starting gear, on the class-pick cards.
// ONE shared renderer for all of them: the game's own WebGLRenderer draws the avatar into a small render target, the
// pixels are copied to the card's 2D canvas. No card owns a WebGL context. One card is redrawn per call (round robin), so
// five cards cost one 192x256 draw and one read-back per frame while the pick screen is open, and nothing otherwise.
import * as THREE from '../../vendor/three.module.min.js?v=20261213d';
import { Avatar } from './fx.js?v=20261213d';
import { Dresser } from './gear-visual.js?v=20261213d';
import { ITEM } from '../shared/data/items.js?v=20261213d';
import { CLASSES } from '../shared/data/classes.js?v=20261213d';

export const PW = 192, PH = 256;
// what each class wears and holds when it starts: real item ids, so the preview shows the gear the class will use
export const CLASS_LOOK = {
  tho_may: { equip: ['head_copper', 'chest_copper', 'hands_leather', 'belt_copper'], held: 'cle_tho_may' },
  hoa_tieu: { equip: ['head_leather', 'chest_leather', 'back:cloak_wind', 'feet_leather'], held: 'riu_hoa_tieu' },
  xa_thu: { equip: ['head_leather', 'chest_leather', 'legs_leather', 'hands_leather', 'belt_leather'], held: 'dao_xa_thu' },
  kiem_khach: { equip: ['head_iron', 'chest_iron', 'off:shield_wood', 'legs_leather'], held: 'kiem_kiem_khach' },
  co_su: { equip: ['chest_copper', 'hands_iron', 'legs_copper', 'belt_iron'], held: 'chia_van_co_su' },
};
const lookEquip = look => { const eq = {}; for (const k of look.equip) { const [slot, key] = k.includes(':') ? k.split(':') : [null, k], id = ITEM[key]; if (id === undefined) continue; const s = slot || slotOfKey(key); eq[s] = { id, n: 1, d: { r: 0 } }; } return eq; };
const SLOT_OF = { head: 'head', chest: 'chest', legs: 'legs', feet: 'feet', hands: 'hands', belt: 'belt' };
function slotOfKey(key) { return SLOT_OF[key.split('_')[0]] || 'chest'; }
const hex = c => parseInt(String(c).replace('#', ''), 16);
const LUT = (() => { const t = new Uint8Array(256); for (let i = 0; i < 256; i++) { const v = i / 255, s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; t[i] = Math.round(Math.min(1, s) * 255); } return t; })();

export class ClassPreview {
  constructor(renderer) {
    this.r = renderer; this.t = 0; this.next = 0; this.cards = new Map(); this.avatars = new Map();
    this.rt = new THREE.WebGLRenderTarget(PW, PH, { depthBuffer: true, samples: 4 });
    this.px = new Uint8Array(PW * PH * 4); this.off = document.createElement('canvas'); this.off.width = PW; this.off.height = PH; this.og = this.off.getContext('2d'); this.img = this.og.createImageData(PW, PH);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, PW / PH, 0.5, 20); this.cam.position.set(0, 1.08, 5.4); this.cam.lookAt(0, 0.98, 0);
    this.scene.add(new THREE.AmbientLight(0xfff0dc, 1.15)); const key = new THREE.DirectionalLight(0xffe9c8, 2.2); key.position.set(2.2, 3.2, 3.4); this.scene.add(key);
    this.rim = new THREE.DirectionalLight(0xffffff, 1.4); this.rim.position.set(-3, 1.6, -2.5); this.scene.add(this.rim);
    this.mats = new Map(); this.disc = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.05, 28), new THREE.MeshLambertMaterial({ color: 0x2a1c14 })); this.disc.position.y = -0.02; this.scene.add(this.disc);
  }
  // plain materials in place of the world-lit ones, with the class colour on the tunic and sash
  plain(m, K) {
    const c = m.color ? m.color.getHex() : 0xffffff, em = m.emissive ? m.emissive.getHex() : 0, vc = !!m.vertexColors, basic = !!m.isMeshBasicMaterial, key = c + ':' + em + ':' + vc + ':' + basic; let p = this.mats.get(key);
    if (!p) {   // the class outfit is in the avatar's vertex colours (R-12); glowing trims stay unlit
      p = basic ? m : new THREE.MeshLambertMaterial({ color: c, vertexColors: vc }); if (em && !basic) { p.emissive = new THREE.Color(em); p.emissiveIntensity = m.emissiveIntensity || 0.5; } this.mats.set(key, p);
    }
    return p;
  }
  avatar(id) {
    let a = this.avatars.get(id); if (a) return a;
    const K = CLASSES[id], look = CLASS_LOOK[id], av = new Avatar(id), dr = new Dresser(av);
    dr.set(lookEquip(look), ITEM[look.held], id); av.root.traverse(o => { if (o.isMesh && o.material) o.material = this.plain(o.material, K); });
    av.root.scale.setScalar(0.98); this.scene.add(av.root); a = { av, dr, K }; this.avatars.set(id, a); return a;
  }
  // register a card's canvas: it keeps `back` (the 2D art) and gets the avatar drawn over it
  add(canvas, id, back) { const a = this.avatar(id); this.cards.set(id, { cv: canvas, g: canvas.getContext('2d'), back, a, t0: Math.random() * 6 }); this.draw(id); }
  clear() { this.cards.clear(); }
  update(dt) {
    this.t += dt; const ids = [...this.cards.keys()]; if (!ids.length) return;
    this.draw(ids[this.next++ % ids.length]);   // one card per frame
  }
  draw(id) {
    const c = this.cards.get(id); if (!c) return; const r = this.r, { av, K } = c.a;
    const ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()), rtOld = r.getRenderTarget(), ac = r.autoClear;
    for (const o of this.avatars.values()) o.av.root.visible = o === c.a;
    av.root.position.set(0, 0, 0); av.root.rotation.y = this.t * 0.9 + c.t0; av.armR.rotation.x = -0.25 + Math.sin(this.t * 1.6 + c.t0) * 0.05;
    this.rim.color.set(K.color); this.disc.material.color.set(hex(K.color)).multiplyScalar(0.35);
    r.autoClear = true; r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(this.scene, this.cam);
    r.readRenderTargetPixels(this.rt, 0, 0, PW, PH, this.px);
    r.setRenderTarget(rtOld); r.setClearColor(cc, ca); r.autoClear = ac;
    const src = this.px, dst = this.img.data;   // flip vertically, linear -> sRGB (premultiplied alpha stays as is: alpha is 0 or 255 at the edge, MSAA blends it)
    for (let y = 0; y < PH; y++) { let s = (PH - 1 - y) * PW * 4, d = y * PW * 4; for (let x = 0; x < PW; x++, s += 4, d += 4) { const a = src[s + 3]; if (a === 0) { dst[d] = dst[d + 1] = dst[d + 2] = dst[d + 3] = 0; continue; } const k = 255 / a; dst[d] = LUT[Math.min(255, src[s] * k | 0)]; dst[d + 1] = LUT[Math.min(255, src[s + 1] * k | 0)]; dst[d + 2] = LUT[Math.min(255, src[s + 2] * k | 0)]; dst[d + 3] = a; } }
    this.og.putImageData(this.img, 0, 0);
    const g = c.g, W = c.cv.width, H = c.cv.height; g.clearRect(0, 0, W, H); g.drawImage(c.back, 0, 0, W, H); g.drawImage(this.off, (W - PW) / 2, (H - PH) / 2);
  }
}
