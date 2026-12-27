// Đạo diễn trận đấu: chạy sim theo đồng hồ trình diễn, dựng hai con quay, máy quay, và nối từng sự kiện sim với hiệu ứng.
// Sim chạy TRƯỚC hình LEAD bước (0,35 giây): nhờ vậy con quay kịp xoay đúng cung sắp chạm và cú KO có nhịp nín thở,
// mà kết quả không đổi. Vì thế HUD nên đọc `view.hud(side)` (trạng thái đúng lúc đang hiện) thay vì match.t[side].
import { fitBuffer } from './buffer.js';
import * as THREE from '../../vendor/three.module.min.js';
import { DT, C as PH, bowlY, slopeAt, POCKETS } from '../sim/physics.js';
import { Arena, TABLE_Y, needTheme } from './arena.js';
import { HAND } from '../sim/match.js';
import { endOf } from '../data/verbs.js';
import { Wake } from './wake.js';
import { profile, sway, gaze, topple, fallen, lay, clear, footprint, ground, FALL } from './stand.js';
import { Fx, PALETTE, W, TOP, col, CLEAR, CLEAR_B, maskMat, warmTextures, noiseTexture, atlasTexture, atlasLater, atlasGot, noiseGot } from './fx.js';
import { wokGot } from './arena-chao.js';
import { painted } from './painted.js';
import { TEAM } from '../data/team.js';
import { Post } from './post.js';
import { warmPaint } from './paintwarm.js';
import { buildTop, topSteps, Mem } from './top3d.js';
import { shapeOf } from '../sim/shape.js';
import { LOD } from './lod.js';
import { Builder, lathe, cyl, sector, torus, ball } from './kit.js';
import { RIVAL, BEASTS } from '../data/beasts.js';
import { PART } from '../data/parts.js';
import { weak, markWeak, liteMat, liteShieldMat, settle, toGeometry } from './lite.js';
import { buildPart } from './parts3d.js';
import { ArenaLite } from './arena-lite.js';
import { buildTopLite, liteModel, liteStatic, liteGeo } from './toplite.js';
import { kit } from './sigkit.js';
import { warmAtlas, atlas, atlasFrom } from './sigatlas.js';
import { gate, beat, drip, linked, spread, compileSlow, drawSlow, uploadSlow, piece } from './gently.js';
/** Gọi trước khi dựng BattleView: ảnh nhiễu tính theo miếng, khỏi đứng máy lúc còn ở màn chờ. */
export const prepare = () => warmTextures(drip);
/** Lối vào nhanh (js/early.js): chỉ cần ảnh nhiễu, tấm hình hạt tô sau khi sân đã lên hình. */
export const prepareFast = async () => { const p = await Promise.race([painted().noise, nap(0)]); if (p) noiseGot(p.d); noiseTexture(); atlasLater(); };
/** Ảnh lòng chảo và mặt đường từ luồng phụ, nếu kịp; không thì sân tự tính. */
export const wokReady = async () => { const p = await Promise.race([painted().wok, nap(700)]); if (p) wokGot(p.n, p.wok, p.asph, p.m); };

const SW = {}, FT = {}, TEAMC = TEAM.map((c) => new THREE.Color(c)), TAU = Math.PI * 2, V3 = THREE.Vector3, LEAD = 42, RING = 96, F = 26, UP = new V3(0, 1, 0);
// Ô nhớ của một ảnh chụp trạng thái
const X = 0, Y = 1, Z = 2, LX = 3, LY = 4, OM = 5, ANG = 6, SPIN = 7, LOCK = 8, LMAX = 9, SHIELD = 10, CHARGE = 11, BURN = 12, ENERGY = 13, STUN = 14, SKY = 15, GHOST = 16, DASH = 17, CLONES = 18, ALIVE = 19, VX = 20, VY = 21, DDIR = 22, HOT = 23, TAKEN = 24;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SKYH = 3.6; // trần hình của cú nhảy ở màn ngang
const P = new V3(), P2 = new V3(), P3 = new V3(), N = new V3(), T = new V3(), D = new V3(), A1 = new V3(), A2 = new V3(), AX = new V3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), CK = { sim: 0, fx: 0 };
const KIT = new Map(); // khung, ổ trống, vây của con quay trong sân: dựng một lần, mọi con dùng chung khối
const whole = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Nhường một khung giữa các bước nạp, để việc nạp không dồn thành một khung dài ngay lúc trận mở màn. Trang ẩn thì rAF không chạy nên có hạn. */
const keyOf = (o) => o.arena + JSON.stringify(o.specs);
const breath = () => gate.rush ? nap(0) : Promise.race([new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))), nap(120)]);
const HOTS = ['#fff6d8', '#ffb03a', '#b8320a'], SCOL = [null, null, null];
const sparkColors = (c) => { SCOL[0] = WHITE; SCOL[1] = c.core; SCOL[2] = c.mid; return SCOL; };
const QUIET = new Set(['clash', 'double', 'grind', 'notch', 'edge', 'dmg', 'wall', 'rail', 'fx', 'use', 'combo', 'shot', 'shothit', 'bolt', 'douse', 'jam', 'melt']);
const CHAR = new THREE.Color('#0d0908'), GLOW = new THREE.Color('#ff3a08'), WHITE = new THREE.Color('#ffffff'), DUST = new THREE.Color('#8fa3b8'), EMBER = ['#fff1b0', '#ff8a2a', '#7a1408'];

/** Con quay tạm khi buildTop chưa dựng được (quay dị chưa có mô hình). */
function standIn(spec, hex) {
  const b = new Builder(1), dk = new THREE.Color(hex).multiplyScalar(0.4).getStyle();
  b.add('gloss', lathe([[0.3, 0.14], [0.55, 0.16], [0.9, 0.1], [1, 0.02], [0.95, -0.1], [0.6, -0.14], [0.3, -0.14]], 48), hex); b.add('metal', torus(0.98, 0.05, 8, 48), '#cfd8e4'); b.add('metal', lathe([[0.001, 0.36], [0.18, 0.34], [0.3, 0.22], [0.34, 0.1]], 24), '#dfe6ee');
  for (let i = 0; i < 6; i++) b.add('metal', sector(0.62, 1.06, 0.1, 0.5, { y: 0.06, h: 0.12, bevel: 0.03 }), i % 2 ? hex : '#e8edf4', { spin: i * TAU / 6 });
  b.add('metal', lathe([[0.001, -0.74], [0.08, -0.7], [0.2, -0.52], [0.42, -0.48], [0.44, -0.33], [0.76, -0.3], [0.78, -0.16], [0.4, -0.13]], 32), dk);
  const group = new THREE.Group(), spinGroup = new THREE.Group(), g = b.build(); g.name = 'body'; spinGroup.add(g); group.add(spinGroup);
  return { group, spinGroup, parts: new Map([['core', { group: g, slot: 'core', id: 'body' }]]), update() {}, setBlur() {}, setMerged() {}, explode() {}, dispose() { g.traverse((m) => m.geometry?.dispose()); }, standIn: true };
}
/** Bệ phóng: vòng kẹp, thân súng và dây kéo. */
function launcher(hex) {
  const b = new Builder(1); b.add('matte', lathe([[0.42, 0.42], [0.62, 0.46], [0.66, 0.62], [0.6, 0.9], [0.3, 0.98], [0.001, 0.98]], 32), '#20242d'); b.add('gloss', torus(0.64, 0.055, 8, 40), hex, { at: [0, 0.6, 0] });
  b.add('gloss', new THREE.BoxGeometry(0.62, 0.3, 1.5), '#2b313d', { at: [0, 0.98, 0.5] }); b.add('gloss', new THREE.BoxGeometry(0.3, 0.12, 1.3), hex, { at: [0, 1.15, 0.52] }); b.add('matte', cyl(0.17, 0.2, 1.1, 14), '#171a21', { at: [0, 0.5, 1.1], rot: [0.28, 0, 0] });
  for (let i = 0; i < 3; i++) b.add('metal', new THREE.BoxGeometry(0.13, 0.34, 0.1), '#c9d2de', { at: [0.5, 0.3, 0], spin: i * TAU / 3 });
  b.add('metal', new THREE.BoxGeometry(1.5, 0.05, 0.12), '#d9e0ea', { at: [0.75, 0.99, 0.2] }); b.add('gloss', torus(0.17, 0.05, 8, 20), hex, { at: [1.6, 0.99, 0.2] });
  return b.build();
}
// Vỏ khiên: một mặt cầu dẹt, viền sáng và lưới lục giác, chỉ hiện khi có Giáp.
const shieldMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { c: { value: c }, k: { value: 0 }, t: { value: 0 }, h: { value: 0 } },
  vertexShader: 'varying vec3 n, v, p; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); p=position; n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }',
  fragmentShader: `varying vec3 n, v, p; uniform vec3 c; uniform float k, t, h; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); vec2 u=vec2(atan(p.z,p.x)*2.865,p.y*5.2); vec2 s=vec2(1.,1.732), a=mod(u,s)-s*.5, b=mod(u-s*.5,s)-s*.5; vec2 g=dot(a,a)<dot(b,b)?a:b; g=abs(g); float e=.5-max(g.x,dot(g,vec2(.5,.866)));
    float l=smoothstep(.07,.0,e); float r=pow(f,2.4)*1.4+l*(.12+.5*pow(f,1.5)+h*1.2)+h*.35; gl_FragColor=vec4(c*r*k*1.5,r*k*.12);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

export class BattleView {
  constructor(canvas, { quality = 'mid', reduce = false, fast = false } = {}) {
    this.fast = fast; this.quality = quality; this.reduce = reduce; this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'high-performance', alpha: false, stencil: false });
    this.lite = quality === 'low' && weak(r.getContext()); r.resetState(); if (this.lite) r.debug.checkShaderErrors = false; /* đọc nhật ký dịch là đứng chờ GPU */ // bậc nhẹ cho máy yếu: xem lite.js
    r.debug.checkShaderErrors = !!globalThis.location?.search.includes('soi'); // hỏi nhật ký từng chương trình là đứng chờ GPU: 0,3 giây lúc vào game. Soát shader thì mở trang với ?soi
    r.setClearColor('#05070d', 1); r.info.autoReset = true; r.shadowMap.enabled = false;
    if (quality === 'low') { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; }
    this.dprCap = { low: 1, mid: 1.5, high: 2 }[quality]; this.scene = new THREE.Scene(); this.cam3 = new THREE.PerspectiveCamera(40, 1, 0.5, 240);
    this.post = new Post(r, { quality, reduce }); this.post.camera = this.cam3; this.phase = 'idle'; this.speed = 1; this.margin = { top: 0, right: 0, bottom: 0, left: 0 }; this.w = 390; this.h = 844;
    this.c = { lx: 0, ly: 0, lz: 0, yaw: 0, pitch: 0.9, dist: 40, fov: 40, roll: 0 }; this.g = { ...this.c }; this.shot = null; this.punch = 0; this.kick = new V3(); this.time = 0; this.slowFrames = 0; this.level = 0; this.q = []; this.qh = 0; this.stats = { n: 0, sum: 0, max: 0, calls: 0 };
    this.snap = [new Float32Array(RING * F), new Float32Array(RING * F)]; this.cur = [new Float32Array(F), new Float32Array(F)]; this.bodies = []; this.quick = fast && !this.lite; if (!this.quick) { this.paint = warmPaint(); this.sigA = warmAtlas(drip).catch(() => {}); } for (const m of this.quick ? ['rivals3d'] : ['beasts', 'sigfx', 'rivals3d']) import(`./${m}.js`).catch(() => {}); // lấy trước khi trăm tệp tiếng chiếm hết đường tải ở lần chạm đầu
    if (this.lite) this.base = nap(50).then(() => this._base()).catch((e) => console.warn('dựng sẵn sân', e));
  }
  /** Bậc nhẹ: dựng sân, kho hạt và dịch mọi shader dùng chung ngay khi còn ở màn chính, nhường luồng chính giữa các bước. */
  async _base() {
    this.canvas.style && (this.canvas.style.visibility = 'hidden'); const { scene } = this; const pre = await ArenaLite.prep(this.r, 'temple', beat); this.arena = new ArenaLite(scene, this.r, { theme: 'temple', ...pre }); await beat(); await this.arena.load(); await beat();
    const rig = this.arena.rig; this.solid = liteMat(rig); const pal = [PALETTE.lua, PALETTE.set]; this.fx = new Fx({ scene, camera: this.cam3, arena: this.arena, post: this.post, director: this, quality: 'low', reduce: this.reduce, tops: [null, null], colors: pal, solid: this.solid }); await beat();
    await this.sigA; const K = kit(this.fx); await beat(); this.lau = pal.map((c) => { const g = liteStatic(launcher(c.hex), this.solid); return g; });
    const sh = new THREE.Mesh(new THREE.SphereGeometry(1, 4, 3), liteShieldMat(WHITE)); scene.add(sh); const bm = await import('./beasts.js').catch(() => null), keep = this.keep = await bm?.warmSet(scene, beat), seen = new Set(), slow = (s, cam) => compileSlow(this.r, s, cam, seen);
    await slow(scene, this.cam3); await beat(); await uploadSlow(this.r, atlas()); for (const t of [noiseTexture(), atlasTexture(), this.arena.map]) { this.r.initTexture(t); await settle(this.r.getContext()); await beat(); }
    const fx = this.fx, o = new V3(0, 1, 0), d = new V3(1, 0.4, 0); fx.sparks({ p: o, dir: d, n: 4 }); fx.star(o); fx.ring(o, { boom: 1 }); fx.crescent(o); fx.sprite('flame', o); fx.bolt(o, new V3(2, 1, 0)); fx.floor('fire', o, {}); for (const k in fx.chipSets) fx.chips({ p: o, kind: k, n: 1 }); const rb = fx.ribbon({ color: '#ffffff' }); rb.push(o); rb.push(new V3(1, 1, 0)); this._wake(1);
    K.q('needle', { p: o }); K.f('ringT', { p: o }); K.s({ f: (u, t, k, out) => out.set(u, 1, 0) }); this._camera(1, 1); fx.update(0.016, 0.016); K.update(); this.arena.update(0.016, 0.016); this.post.resize(this.w, this.h, 1);
    await slow(scene, this.cam3); await this.post.compile(slow); await settle(this.r.getContext()); await beat(); await drawSlow(scene, () => this.post.render(scene, this.cam3, 0.001, () => {})); await settle(this.r.getContext()); this.post.render(scene, this.cam3, 0.016, () => {}); await settle(this.r.getContext()); await beat(); this.post.impact('black', WHITE, null, 0.03); this.post.render(scene, this.cam3, 0.04, (v) => { this.fx.root.visible = !v; }); fx.clear(); this.wake.clear(); fx.update(0.001, 0.001); sh.removeFromParent(); keep?.removeFromParent(); // giữ vật liệu trong this.keep để chương trình không bị bỏ
  }
  /** Dựng sẵn sân của trận tới trong lúc màn khác đang hiện (0,5 tới 0,8 giây), kẻo khựng lúc vào sân. */
  warm(arena) { return (this.warmP ||= this._turn(() => this._warm(arena)).finally(() => { this.warmP = null; })); }
  /** Mọi việc dựng, bỏ sân và con quay xếp hàng một: việc sau đợi việc trước xong hẳn. Hai lượt nạp chồng nhau thì lượt sau bỏ mất vật liệu mà lượt trước đang đợi dịch. */
  _turn(fn) { const p = (this.line || Promise.resolve()).then(async () => { await this._endRest(); return fn(); }); this.line = p.catch(() => {}); return p; }
  async _warm(arena) {
    await needTheme(arena); if (this.lite || this.arena?.theme === arena) return; this.phase = 'idle';
    { this._unload(arena); this._leave(arena); if (!this.arena) { this.arena = new Arena(this.scene, this.r, { theme: arena, quality: this.quality }); if (this.quick && !this.fx) this._early(); await this.arena.load(); } }
  }
  /** Bỏ sân đang đứng nếu trận tới ở sân khác. _unload chỉ làm việc này khi đang có trận; chơi tiếp bản lưu thì sân là của màn mở đầu mà chưa có trận nào. */
  _leave(theme) { if (this.lite || !this.arena || this.arena.theme === theme) return; this.fx?.dispose(); this.arena.dispose(); this.fx = this.arena = null; }
  _pal(specs) { return specs.map((s) => { const rv = s.rival && RIVAL[s.rival], base = PALETTE[{ 'chu-tuoc': 'lua', 'thanh-long': 'set', 'bach-ho': 'gio', 'huyen-vu': 'dat', 'cuu-vi-ho': 'am' }[s.core] || 'thep']; if (!rv) return base; const c = new THREE.Color(rv.color); return { el: 'thep', core: c.clone().lerp(WHITE, 0.7), mid: c, dark: c.clone().multiplyScalar(0.25), hex: rv.color }; }); }
  _ctx() { return { e: null, side: 0, me: null, foe: null, p: new V3(), q: new V3(), color: null, foeColor: null, part: null, tier: 0, power: 1, match: null, view: this, partPos: (out) => this.partPos(this.ctx.side, this.ctx.part, out) }; }
  async _beasts(bm) { const { specs } = this; let b = null; try { b = new bm.BeastFx(this.fx, { sides: specs.map((s, i) => ({ core: s.core || 'thep', el: this.fx.colors[i].el, spec: s })), arena: this.arena, view: this }); await b.load?.(); b.root?.traverse((m) => { if (m.material && m !== b.screen) maskMat(m.material); }); return b; } catch (e) { console.warn('BeastFx lỗi', e); return null; } }

  // ───── Trận đầu tiên của một lần mở game: lên hình trước, làm nóng sau (js/early.js, docs/VIEW.md mục Lúc mở game).
  //   _early     sân, đèn và shader của sân: chạy khi phần còn lại của game còn đang tải.
  //   _loadSoon  hai con quay, đợi đúng những shader đang nhìn thấy rồi trả về: màn che mở, máy quay liệng, nút bấm được.
  //   _rest      hạt, hiệu ứng món, khung va đập, bản nhoè của con quay: từng miếng nhỏ giữa các khung hình, vẽ vào khung tạm nên không lộ.
  //   settled()  trận chỉ khai màn sau khi _rest xong phần cần; bấm sớm thì cú bấm được nhớ và phần còn lại làm nhanh hơn.
  /** Kho hạt phải có trước khi dịch: đèn của nó nằm trong cảnh, thêm đèn sau là mọi vật liệu dịch lại từ đầu. */
  _early() { this.fx = new Fx({ scene: this.scene, camera: this.cam3, arena: this.arena, post: this.post, director: this, quality: this.quality, reduce: this.reduce, tops: [null, null], colors: [PALETTE.lua, PALETTE.thep] }); this.kicked = new Set(); this.resize(this.w, this.h, this.margin); this.wait = [...this._kick(this.arena.group, true), ...this.post.first()]; }
  /** Giao dịch shader của mọi thứ dưới `root` chưa giao lần nào. vis: chỉ những thứ đang hiện. Không chờ. */
  _kick(root, vis) { const l = [], seen = this.kicked, r = this.r, old = r.getRenderTarget(); root[vis ? 'traverseVisible' : 'traverse']((o) => { for (const m of [o.material].flat()) { if (!m) continue; const k = [m.uuid, o.isInstancedMesh, !!o.instanceColor, o.isPoints, !!o.morphTargetInfluences, o.geometry?.attributes.color?.itemSize].join(); if (!seen.has(k)) { seen.add(k); l.push(o); } } }); if (!l.length) return []; r.setRenderTarget(this.post.on ? this.post.rt : null); const s = r.compile({ traverse: (f) => l.forEach(f), traverseVisible() {} }, this.cam3, this.scene); r.setRenderTarget(old); return s; }
  /** Như _kick nhưng chừng `ms` mili giây thì thôi. Trả true khi không còn gì chưa giao; các vật liệu đã giao dồn vào `out`. */
  _kickSome(root, out, ms) { const seen = this.kicked, t = performance.now(), q = []; root.traverse((o) => { if (o.material) q.push(o); }); for (const o of q) { const n = seen.size, s = this._kick({ traverse: (f) => f(o) }); if (seen.size > n) { out.push(...s); if (performance.now() - t > ms) return o === q[q.length - 1]; } } return true; }
  async _loadSoon({ specs, arena, also }) {
    const { scene } = this, tm = (this.loadInfo = {}); let t = performance.now(); const mark = (k) => { const n = performance.now(); tm[k] = Math.round(n - t); t = n; };
    this.canvas.style.visibility = 'hidden'; this.hurry = false; this.specs = specs; const pal = this._pal(specs);
    this.rivals = specs.some((s) => s.rival || s.look) ? await import('./rivals3d.js').catch(() => null) : null; mark('import'); const S = specs.map((s, i) => whole(this._side(s, i, pal[i], Infinity))); mark('tops'); // con quay không cần sân: ảnh lòng chảo còn đang tính ở luồng phụ thì dựng nó trước
    if (this.arena?.theme !== arena) { await wokReady(); await this._warm(arena); } mark('arena'); this.S = S; for (const s of S) { s.model.setMerged?.(true); this.wait.push(...this._kick(s.group, true)); }
    this.fx.tops = this.S; this.fx.colors = pal; this.fx.onCue = (n, d) => this.onCue?.(n, d); this.ctx = this._ctx(); this.SIG = {}; this.HIT = {}; this.beast = null;
    this.resize(this.w, this.h, this.margin); this.onIdle?.(); await linked(this.r, this.wait); this.wait = []; mark('shader'); this._camera(1, 1); this.post.render(scene, this.cam3, 0.016, () => {}); mark('draw'); this.restOn = true; this.also = also; this.warmed = new Promise((ok) => { this.warmedOk = ok; }); this.rest = this._rest().catch((e) => console.warn('làm nóng', e)).finally(() => this.warmedOk());
  }
  /** Trận sắp khai màn: đợi phần làm nóng còn lại, bỏ nhịp nghỉ. */
  settled() { this.hurry = true; if (!this.warmed) return Promise.resolve(); gate.rush = true; return this.warmed.then(() => { gate.rush = false; }); }
  async _endRest() { if (!this.rest) return; this.restOn = false; this.hurry = gate.rush = true; try { await this.rest; } finally { gate.rush = false; } this.rest = this.warmed = null; this.fx?.clear(); }
  /** Vẽ vào khung tạm: chỉ để GPU nhận khối và dựng đường ống, khung hình thật không thấy gì. */
  _ghost(only) { const r = this.r, forced = [], off = only ? [this.arena.group, ...this.S.map((s) => s.group)].filter((g) => g.visible) : []; for (const g of off) g.visible = false; this.fx.root.traverse((m) => { if (m.frustumCulled) { forced.push(m); m.frustumCulled = false; } }); r.setRenderTarget(this.post.on ? this.post.rt : null); r.render(this.scene, this.cam3); r.setRenderTarget(null); for (const m of forced) m.frustumCulled = true; for (const g of off) g.visible = true; }
  /** Hạt và hiệu ứng món: vẽ thử một lần cho mỗi kho hạt. Trả false nếu bị ngắt. */
  async _warmFx(slice, on) {
    const fx = this.fx, r = this.r;
    // hạt và hiệu ứng món: mỗi miếng bày ra, giao dịch, dọn đi ngay trong một nhịp; dịch xong thì bày lại để vẽ một lần
    const o = new V3(0, 1, 0), d = new V3(1, 0.4, 0), M = { t: [{ x: 0, y: 0, parts: [] }, { x: 0, y: 0, parts: [] }], R: Math.random, time: 0 }, jobs = [() => { fx.sparks({ p: o, dir: d, n: 4 }); fx.star(o); fx.ring(o); fx.crescent(o); fx.sprite('flame', o); fx.bolt(o, new V3(2, 1, 0)); }, () => { fx.floor('fire', o, {}); for (const k in fx.chipSets) fx.chips({ p: o, kind: k, n: 1 }); const rb = fx.ribbon({ color: '#ffffff' }); rb.push(o); rb.push(new V3(1, 1, 0)); fx.light(o); this._wake(1); }];
    for (const k in this.SIG) jobs.push(() => { const x = this.ctx, s = this.S[0]; x.e = { k: 'fx', name: k, side: 0, t: 0.3 }; x.side = 0; x.me = s; x.foe = this.S[1]; x.p.set(-1.5, 1, 0); x.q.set(1.5, 1, 0); x.color = s.color; x.foeColor = this.S[1].color; x.match = M; x.part = { at: 0, size: 1, slot: 'ring', def: { el: 'lua' }, tier: 0 }; try { this.SIG[k](fx, x); } catch (e) { console.warn('làm nóng', k, e.message); } });
    const show = (fn) => { const shot = this.shot, m = this.match; this.match = M; fn(); fx.update(0.016, 0.016); this.match = m; return () => { fx.clear(); this.wake?.clear(); kit(fx).clear(); /* việc hẹn giờ của hiệu ứng món nằm ở sổ riêng, không dọn thì nổ ra lúc khai màn */ fx.update(0.001, 0.001); this.shot = shot; this.punch = 0; this.post.imp.t = this.post.soft = 0; }; }, mats = [];
    for (const step of [() => this._kickSome(this.scene, mats, piece(5)), () => (this._ghost(1), true)]) { await slice((function* () { for (let i = 0; i < jobs.length;) { const i0 = i, hide = show(() => { const t = performance.now(); do jobs[i++](); while (i < jobs.length && performance.now() - t < piece(2)); }); if (!step()) i = i0; /* còn vật liệu chưa giao: khung sau bày lại đúng mấy thứ này */ hide(); yield; } })()); if (!on()) return false; if (mats.length) { await linked(r, mats); mats.length = 0; if (!on()) return false; } } fx.warmed = 1; return true;
  }
  async _warmTops(slice, pause, on) {
    const r = this.r;
    // hai con quay: bản rời, bản nhoè, vỏ khiên, bệ phóng. Khối quét của bản nhoè dựng trước, từng món một
    for (const s of this.S) { await slice(s.model.blurSteps?.() || [][Symbol.iterator]()); if (!on()) return false; if (s.model.blurSteps) { s.model.setBlur(0.5); s.model.setBlur(0); this._disc(s); if (!(await pause())) return false; } }
    const all = [], L = this.S.map((s) => { const mk = [() => { try { s.model.update?.(0, 0.016, { omega: 0, half: true, parts: {} }); s.model.update?.(0.1, 0.016, { omega: 0, half: false, parts: {} }); } catch (e) { console.warn('làm nóng part', e.message); } s.model.setMerged?.(false); s.model.setBlur?.(0.5); s.shield.visible = s.launcher.visible = true; }, () => { s.model.setMerged?.(true); s.model.setBlur?.(0.9); this._disc(s); s.shield.visible = s.launcher.visible = true; }], undo = () => { s.model.setMerged?.(true); s.model.setBlur?.(0); s.shield.visible = s.launcher.visible = false; }; return { s, mk, undo }; });
    for (const { s, mk, undo } of L) for (const f of mk) for (let done = false; !done;) { f(); done = this._kickSome(s.group, all, piece(5)) && this._kickSome(s.launcher, all, piece(5)); undo(); if (!(await pause())) return false; }
    await linked(r, all); if (!on()) return false; // cả hai con xong hết mới vẽ thử: vẽ là vẽ cả cảnh
    // vẽ thử để đưa khối lên GPU: mỗi khung vài mảnh, sân và mọi mảnh khác tạm không vẽ (giữ nguyên đèn, kẻo thành chương trình khác)
    for (const { s, mk, undo } of L) for (const f of mk) for (let at = 0, n = 1; at < n;) { const B = Math.round(piece(5)); /* máy quá tải: mỗi khung nhiều mảnh hơn */
      f(); const mine = [], l = []; for (const g of [s.group, s.launcher]) g.traverse((m) => { l.push([m, m.visible, m.frustumCulled]); m.visible = true; m.frustumCulled = false; if (m.geometry) mine.push(m); }); n = mine.length; const some = new Set(mine.slice(at, at + B)), off = [];
      this.scene.traverse((m) => { if (m.geometry && !some.has(m) && m.layers.mask) { off.push([m, m.layers.mask]); m.layers.mask = 0; } }); this._ghost(); for (const [m, k] of off) m.layers.mask = k; for (const [m, v, c] of l) { m.visible = v; m.frustumCulled = c; }
      undo(); at += B; if (!(await pause())) return false;
    }
    return true;
  }
  async _rest() {
    const fx = this.fx, r = this.r, on = () => this.restOn && !this.dead, pause = async () => { await breath(); return on(); }, slice = async (it) => { for (;;) { const t = performance.now(), max = this.hurry ? 30 : 7; let v; do v = it.next(); while (!v.done && performance.now() - t < max); if (v.done) return; if (!(await pause())) return; } }, tm = (this.restInfo = {}); let t0 = performance.now(); const mark = (k) => { const n = performance.now(); tm[k] = Math.round(n - t0); t0 = n; };
    await pause(); const mods = Promise.all([import('./sigfx.js').catch((e) => (console.warn('chưa có sigfx.js', e.message), null)), import('./beasts.js').catch((e) => (console.warn('chưa có beasts.js', e.message), null))]);
    this.paint ||= warmPaint(); const job = painted(), px = await job.atlas; if (px) atlasGot(px.d); await warmTextures(slice); if (!on()) return; r.initTexture(atlasTexture()); mark('hạt');
    { const c = await job.cells; if (c && on()) { const cv = document.createElement('canvas'); cv.width = c.b.width; cv.height = c.b.height; cv.getContext('2d', { willReadFrequently: true }).drawImage(c.b, 0, 0); c.b.close(); atlasFrom(cv, c.at); } } this.sigA = warmAtlas(slice); await this.sigA; if (!(await pause())) return; mark('hình món'); await uploadSlow(r, atlas()); if (!on()) return; mark('đưa lên GPU');
    const [sm, bm] = await mods; if (!on()) return; this.SIG = sm?.SIG || {}; this.HIT = sm?.HIT_SIG || {}; mark('mã');
    if (!(await this._warmFx(slice, on))) return; mark('hiệu ứng');
    if (!(await this._warmTops(slice, pause, on))) return; mark('con quay');
    await this.post.compile((s, c) => compileSlow(r, s, c)); if (!(await pause())) return; { const sil = (v) => this._sil(v); this.post.impact('black', WHITE, null, 0.03); this.post.render(this.scene, this.cam3, 0.02, sil); this.post.imp.t = 0; this.post.hot = 1; this.post.render(this.scene, this.cam3, 0.001, sil); } if (!(await pause())) return; mark('khung va đập');
    const pics = async () => { try { await this.also?.(); } catch (e) { console.warn(e); } this.also = null; }; if (!this.hurry) await pics(); if (!on()) return; mark('ảnh món'); /* bấm sớm thì khỏi đợi ảnh: trận đầu hiện biểu tượng, ảnh chụp sau trận */ await Promise.race([this.paint, nap(1500)]); if (!on()) return; mark('css'); fx.flashAt = [-9, -9, -9]; fx.lastImpact = -9; /* chớp vẽ thử không được tính vào hạn chớp của trận */ this.warmedOk();
    // Linh thú: trận đầu của giải 1 chưa có chiêu cuối. Người chơi còn đứng ở nút QUAY! thì dựng luôn; đã vào trận thì đợi trận xong.
    const free = async () => { while (on() && (this.hurry || !this.hold) && this.phase !== 'idle') await nap(120); return on(); }; if (!(await free())) return; if (this.also) await pics(); if (!bm?.BeastFx) return; for (const s of this.specs) { await bm.warmForge?.(s.core, false); if (!(await free())) return; } await breath(); const b = await this._beasts(bm); if (!b) return; await breath(); if (!on()) return b.dispose(); await linked(r, this._kick(b.root)); if (!(await free())) return b.dispose(); try { b.prewarm(() => this._ghost()); } catch (e) { console.warn(e); } this.beast = b; mark('linh thú');
  }
  /** Màn chờ đang che hết thì làm dồn cho nhanh; `calm` (giải đấu: bàn lắp, màn ra mắt đang hiện) thì mới chia miếng nhỏ theo khung. */
  async _fast(fn) { gate.rush = true; try { return await fn(); } finally { gate.rush = false; } }
  /** `calm`: màn khác đang hiện nên nhường từng khung cho nó êm. Quá 1,5 giây mà chưa xong thì máy đang quá tải, nhường nữa là đứng chờ mãi: thôi nhường, làm dồn như sau màn che. Trận đã nạp trước (ahead) thì chỉ đợi nốt phần còn lại, làm dồn ngay. */
  load(o) {
    this.hurry = this.asked = true; const f = this.fore; this.fore = null; if (f && f.key === keyOf(o)) return this._hurry(f.p, 0);
    const p = this._turn(() => (this.quick && !this.S && o.soon ? this._loadSoon(o) : o.calm ? this._load(o) : this._fast(() => this._load(o)))); return o.calm ? this._hurry(p, 1500) : p;
  }
  _hurry(p, ms) { const k = setTimeout(() => { gate.rush = true; }, ms); return p.finally(() => { clearTimeout(k); gate.rush = false; }); }
  /** Biết chắc trận tới từ lúc màn khác còn đang diễn (ra mắt linh thú): nạp cả trận từng miếng nhỏ ngay từ bây giờ. load() với đúng cặp đó và đúng sân đó thì nhận lại việc này. */
  ahead(o) { this.asked = true; const p = this._turn(() => this._load(o)); p.catch(() => { this.fore = null; }); this.fore = { key: keyOf(o), p }; return p; }
  async _load({ specs, arena = 'toyshop' }) {
    await needTheme(arena);
    if (this.quick) { this.quick = false; await warmTextures(drip); this.sigA ||= warmAtlas(drip).catch(() => {}); this.paint ||= warmPaint(); }
    if (this.lite) { const r0 = gate.rush; gate.rush = true; try { await this.base; } finally { gate.rush = r0; } this.onIdle?.(); this.onIdle = null; } // đã bấm vào trận: phần nền còn dở thì làm một mạch
    if (this.canvas.style && !this.form) this.canvas.style.visibility = 'hidden'; // các khung làm nóng không được lộ ra; start() hiện lại
    this.phase = 'idle'; /* đang nạp dở thì không diễn thế thua của trận trước */ this._unload(arena); this.specs = specs; const { scene } = this, tm = this.loadInfo = {}; let t = performance.now(); const mark = (k) => { const n = performance.now(); tm[k] = Math.round(n - t); t = n; };
    this._leave(arena);
    let art = null; if (this.lite) { art = this.arena.setTheme(arena); import('./beasts.js').then((m) => { for (const s of specs) if (!s.rival) m.prefetch(s.core); }).catch(() => {}); }
    if (!this.arena) { this.arena = new Arena(scene, this.r, { theme: arena, quality: this.quality }); mark('arena'); await this.arena.load(); mark('art'); }
    const pal = this._pal(specs);
    this.rivals = specs.some((s) => s.rival || s.look) ? await import('./rivals3d.js').catch(() => null) : null;
    { const S = []; for (let i = 0; i < 2; i++) { await breath(); S.push(await spread(this._side(specs[i], i, pal[i]))); } this.S = S; } // màn khác đang hiện (bàn lắp, màn ra mắt): từng miếng nhỏ mỗi khung
    mark('tops'); if (this.fx) { this.fx.tops = this.S; this.fx.colors = pal; this.fx.clear(); } else this.fx = new Fx({ scene, camera: this.cam3, arena: this.arena, post: this.post, director: this, quality: this.quality, reduce: this.reduce, tops: this.S, colors: pal }); mark('fx'); this.fx.onCue = (n, d) => this.onCue?.(n, d);
    this.ctx = this._ctx();
    const [bm, sm] = await Promise.all([import('./beasts.js').catch((e) => (console.warn('chưa có beasts.js', e.message), null)), import('./sigfx.js').catch((e) => (console.warn('chưa có sigfx.js', e.message), null))]);
    this.SIG = sm?.SIG || {}; this.HIT = sm?.HIT_SIG || {}; mark('import');
    if (bm?.BeastFx) this.beast = await this._beasts(bm);
    mark('beast'); await art; mark('art'); this.resize(this.w, this.h, this.margin); await this._prewarm(); mark('warm'); await Promise.race([this.paint, nap(3000)]); mark('css'); this._drop(this._old); this._old = null;
  }
  /** Địch to đứng chắn giữa máy quay và con quay của mình thì tan bớt theo lưới chấm (sáu phần trong). Vật liệu được nhân bản một lần lúc nạp, nên giữa trận không phải dựng shader. */
  _seen(root, side = 1) {
    const u = { value: 0 }, M = new Map(); root.traverse((x) => { if (!x.isMesh || !x.material || Array.isArray(x.material)) return; const src = x.material; if (src.transparent || src.userData.own) return; if (!M.has(src)) { const m = src.clone(), key = src.customProgramCacheKey?.() || ''; for (const k of Object.keys(src.userData)) m.userData[k] = src.userData[k];
      m.onBeforeCompile = (s, r) => { src.onBeforeCompile?.(s, r); s.uniforms.uSee = u; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uSee;\nvoid main() {\nif (uSee > 0.01) { float sg = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (sg < uSee) discard; }'); if (src.isMeshStandardMaterial && s.fragmentShader.includes('#include <opaque_fragment>')) { s.uniforms.uTeam = { value: TEAMC[side] }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uTeam;\nvoid main() {').replace('#include <opaque_fragment>', '{ float rf = 1. - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.); outgoingLight += uTeam * (rf * rf * rf * rf * 1.2); }\n#include <opaque_fragment>'); } /* viền sáng mảnh màu phe quanh mép, để nhìn liếc vẫn biết bên nào */ }; m.customProgramCacheKey = () => 'see-' + key; M.set(src, m); } x.material = M.get(src); });
    return { u, mats: [...M.values()] };
  }
  /** Mỗi khung: địch (bên 1) có đang che con quay của mình không. */
  _through(dt) {
    const a = this.S[0], b = this.S[1]; if (!b?.see) return; let k = 0; if (this.phase === 'fight' && a.visible && b.visible && !this.koE && !(this.shot && !this.shot.soft)) { const cam = this.cam3, da = cam.position.distanceTo(a.pos), db = cam.position.distanceTo(b.pos); if (db < da - 0.4) { P.copy(a.pos).project(cam); P2.copy(b.pos).setY(b.pos.y + 0.5 * b.hi).project(cam); const r = 1.15 * b.sc * TOP / (Math.tan(cam.fov * Math.PI / 360) * db), d = Math.hypot((P.x - P2.x) * cam.aspect, P.y - P2.y) / r; k = 1 - smooth(0.85, 1.25, d); } }
    b.seeK += (k - b.seeK) * (1 - Math.exp(-dt * (k > b.seeK ? 14 : 6))); b.see.u.value = b.seeK * 0.6; const h = (b.see.hull ||= b.model.spinGroup?.children.find((x) => x.isMesh && x.material.transparent && x.name !== 'glass')); if (h) h.material.opacity = b.model.blur * (b.model.asym ? 1 : 0.72) * (1 - 0.65 * b.seeK);
  }
  *_model(spec, side, color, dir, ms) {
    const look = spec.rival || spec.look, rv = look && this.rivals?.rivalSteps, it = (function* (v) { // cầm tay: trong sân con quay rộng 60 tới 90 điểm ảnh, bo thêm cạnh chỉ tốn máy (66% tam giác nữa)
      let m = rv ? yield* rv(look, {}, ms) : null; if (m) return v.lite ? liteModel(m, v.arena.rig) : m; if (spec.rival && !(spec.ring || []).length) throw new Error('quay dị chưa có mô hình');
      return v.lite ? buildTopLite({ ...spec, spinDir: dir }, { rig: v.arena.rig, team: TEAM[side], battle: true }) : yield* topSteps({ ...spec, spinDir: dir }, { mergeForBattle: spec.far ? 'all' : true, team: TEAM[side], kit: KIT, ms });
    })(this);
    for (;;) { const fine = LOD.fine; let r; if (LOD.hi < 1 || spec.far) LOD.fine = false; /* far: con dự bị đứng xa, ít cạnh và gộp hết */ try { r = it.next(); } catch (e) { if (!spec.rival) console.warn('buildTop', e); return standIn(spec, color.hex); } finally { LOD.fine = fine; } if (r.done) return r.value; yield; }
  }
  /** Hàm sinh: nhả nhịp giữa các khối. LOD là cờ chung của cả trang nên chỉ đổi trong lúc đang dựng. */
  *_side(spec, side, color, ms = 6) {
    const dir = spec.dir || BEASTS[spec.core || 'thep']?.dir || 1, model = yield* this._model(spec, side, color, dir, ms);
    const rim = this.lite ? null : this._seen(model.group, side), see = spec.rival || spec.look ? rim : null; if (see && spec.worn) for (const m of see.mats) { const old = m.onBeforeCompile, key = m.customProgramCacheKey(), k = Math.min(1, 0.55 + 0.15 * spec.worn).toFixed(2); m.onBeforeCompile = (s, r) => { old(s, r); if (!s.vertexShader.includes('#include <begin_vertex>') || !s.fragmentShader.includes('#include <color_fragment>')) return; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vSc;\nvoid main() {\nvSc = position;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vSc;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 q = vSc * 3.1; float n = sin(q.x + 1.7 * sin(q.y * 1.3)) * sin(q.y * 1.1 + 1.5 * sin(q.z)) * sin(q.z * 1.2 + 1.3 * sin(q.x * 1.4)) + 0.22 * sin(q.x * 7. + q.y * 5.) * sin(q.z * 8.); float w = smoothstep(0.02, 0.3, n) * ${k}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.012, 0.01), w * 0.93); }`); }; m.customProgramCacheKey = () => 'worn' + k + key; } /* vừa đánh thua nó: nó vào lại còn những mảng cháy sém của trận trước, và yếu đi thật */ const group = new THREE.Group(); const shp = model.shape || shapeOf(spec, RIVAL[spec.rival]?.mass || 0), sc = shp.scale, hi = sc * shp.thick * shp.tall; group.scale.set(TOP * sc, TOP * hi, TOP * sc); group.add(model.group); this.scene.add(group);
    if (spec.paw) { const p = this.lite ? new THREE.Mesh(toGeometry(liteGeo(spec.paw.id, spec.paw.tier || 0)), this.solid) : buildPart(spec.paw.id, spec.paw.tier || 0); const w = new THREE.Group(), c = new THREE.Box3().setFromObject(p).getCenter(new V3()); p.position.sub(c); w.add(p); w.position.set(0.72, 0.62, 0.72); w.rotation.set(0.3, -0.5, 0.5); w.scale.setScalar(0.85); (model.hold || model.spinGroup || model.group).add(w); } /* trùm giữ món nó vừa giật của người chơi (giải 1) */
    const sh = new THREE.Mesh((this.lite ? new THREE.SphereGeometry(1, 22, 12) : new THREE.SphereGeometry(1, 40, 20)).scale(1.28, 0.92, 1.28), this.lite ? liteShieldMat(color.mid) : shieldMat(color.mid)); sh.renderOrder = 7; sh.visible = false; group.add(sh);
    const lau = this.lite ? liteStatic(launcher(color.hex), this.solid) : launcher(color.hex); lau.visible = false; lau.scale.setScalar(TOP); this.scene.add(lau);
    const stand = profile(model, sc, hi); return { sc, hi, stand, see, rim, seeK: 0, scr: { x: 0, y: 0 }, side, spec, color, group, model, shield: sh, launcher: lau, pos: new V3(0, 2, 0), tip: new V3(), axis: new V3(0, 1, 0), vel: new V3(), ang: 0, om: 0, dir, blur: 0, hold: 0, spring: new V3(), sv: new V3(), nut: 0, off: new V3(), trail: null, grind: 0, st: { omega: 0, parts: {} }, partKeys: [...model.parts.keys()], emit: 0, auraT: 0, lean: 0, sk: 0, sh: 0, flicker: 0, faceN: -1, ring: new THREE.Color(TEAM[side]).multiplyScalar(0.42), coreC: new THREE.Color(TEAM[side]).multiplyScalar(0.5) /* bóng hắt trên sân mang màu phe, không mang màu linh thú: Chu Tước của bạn mà hắt bóng đỏ là đọc nhầm phe */, alive: true, visible: true };
  }
  /** Đĩa nhoè lấy màu trung bình quanh vòng nên bạc phếch: kéo lại độ bão hoà và hạ sáng để vẫn ra màu của con quay. */
  _disc(s) {
    s.model.spinGroup.traverse((m) => {
      if (m.name !== 'blur' || s.disc) return; s.disc = m; if (!this.lite && m.material.isMeshStandardMaterial) { const f = m.material.onBeforeCompile; m.material.onBeforeCompile = (h, r) => { f?.(h, r); h.fragmentShader = h.fragmentShader.replace('vec3 tint = mix(vec3(.55),', 'vec3 tint = mix(vec3(.55) * (1. - .9 * smoothstep(.03, .2, max(vGlow.r, max(vGlow.g, vGlow.b)))),'); }; m.material.needsUpdate = true; } /* nan sáng trắng không được tẩy mất màu phe ở mép */ const a = m.geometry.attributes.color, pos = m.geometry.attributes.position, rim = Math.max(...Array.from({ length: pos.count }, (_, i) => Math.hypot(pos.getX(i), pos.getZ(i)))), c = a.array, n = a.itemSize, sec = Array(6).fill(null), id = new THREE.Color(), nor = m.geometry.attributes.normal; if (s.model.iron) { id.set(TEAM[s.side]); for (let v = 0; v < pos.count; v++) { const L = s.model.slim, q = smooth(L ? 0.955 : 0.9, L ? 0.985 : 0.965, Math.hypot(pos.getX(v), pos.getZ(v)) / rim) * smooth(L ? 0.1 : -0.2, L ? 0.6 : 0.3, nor.getY(v)); [id.r, id.g, id.b].forEach((t, j) => { c[v * n + j] = lerp(c[v * n + j] * 0.62, t * 0.8, q); }); const k = 0.4 * q; m.geometry.attributes.aGlow?.setXYZ(v, id.r * k, id.g * k, id.b * k); } a.needsUpdate = true; return; } /* vành thép tiện: giữ màu thật, màu phe là một viền mảnh ở mép trên, sáng bằng viền của con quay mình */ let top = -9; for (let v = 0; v < pos.count; v++) if (Math.hypot(pos.getX(v), pos.getZ(v)) > rim * 0.9) top = Math.max(top, pos.getY(v)); for (const p of s.spec.ring || []) { const q = PART[p.id]; if (q) for (let i = 0; i < q.size; i++) sec[(p.at + i) % 6] = PALETTE[q.el].mid; }
      for (let i = 0, v = 0; i < c.length; i += n, v++) {
        // mỗi cung một vệt màu theo hệ của part ở đó, nên lúc quay tít vẫn nhận ra vòng gồm những gì
        const th = ((Math.atan2(pos.getZ(v), pos.getX(v)) / TAU * 6) % 6 + 6) % 6, k0 = Math.floor(th), fr = th - k0, w = Math.min(1, Math.min(fr, 1 - fr) * 7), pc = sec[k0]; if (pc) id.copy(pc).multiplyScalar(0.35 + 0.65 * w); else id.setRGB(0.05, 0.06, 0.08); const rv = Math.hypot(pos.getX(v), pos.getZ(v)); if (rv > rim * 0.62) { // vành và thành ngoài là thép tối ám nhẹ màu phe; màu phe thật chỉ nằm ở mép trên mỏng, như đèn viền hắt vào cạnh vát
          const wall = Math.abs(nor.getY(v)) < 0.3 && pos.getY(v) < top - 0.02, q = wall ? 0 : smooth(0.86, 0.96, rv / rim), G = m.geometry.attributes.aGlow; id.set(TEAM[s.side]); [id.r, id.g, id.b].forEach((t, j) => { c[i + j] = lerp([0.13, 0.145, 0.17][j] + t * 0.12, t * 0.8, q); }); if (n > 3) c[i + 3] = 0.97; const k = 0.02 + 0.4 * q; G?.setXYZ(v, id.r * k, id.g * k, id.b * k); continue;
        } if (n > 3) c[i + 3] = Math.min(0.97, 0.62 + 0.4 * c[i + 3]); const l = c[i] * 0.3 + c[i + 1] * 0.59 + c[i + 2] * 0.11, k = 1.9; for (let j = 0; j < 3; j++) { const t = [id.r, id.g, id.b][j]; c[i + j] = Math.max(0, Math.min(0.7, (l + (c[i + j] - l) * k * 0.45) * 0.5 * [0.94, 1, 1.12][j] + t * (0.18 + l) * 0.26)); } } a.needsUpdate = true;
    });
  }
  /** Bậc nhẹ: shader đã dịch từ _base, ở đây chỉ còn đưa hình khối và ảnh của trận này lên GPU. */
  async _warmLite() {
    const gl = this.r.getContext(), sil = (v) => this._sil(v); for (const s of this.S) { s.group.position.set(s.side ? 2 : -2, 1.2, 0); s.model.setMerged(true); s.model.setBlur(0.9); this._disc(s); s.shield.visible = s.launcher.visible = true; }
    this._camera(1, 1); this.r.compile(this.scene, this.cam3); await settle(gl); const forced = []; for (const s of this.S) s.group.traverse((m) => { forced.push(m, m.frustumCulled); m.frustumCulled = false; }); this.post.render(this.scene, this.cam3, 0.016, sil); await settle(gl); for (let i = 0; i < forced.length; i += 2) forced[i].frustumCulled = forced[i + 1];
    if (this.beast?.prewarm) { try { this.beast.prewarm(() => this.post.render(this.scene, this.cam3, 0.016, sil)); } catch (e) { console.warn(e); } await settle(gl); }
    this.fx.clear(); this.fx.update(0.001, 0.001); for (const s of this.S) { s.shield.visible = s.launcher.visible = false; s.model.setBlur(0); } this.post.render(this.scene, this.cam3, 0.016, sil); await settle(gl);
  }
  /** Làm nóng trước mỗi trận sau: cùng các bước với _rest, từng miếng nhỏ vì màn khác đang hiện. Hiệu ứng chỉ phải làm một lần cho mỗi sân. */
  async _prewarm() {
    if (this.lite) return this._warmLite(); const fx = this.fx, r = this.r, on = () => !this.dead, pause = async () => { await breath(); return on(); }, slice = (it) => spread(it), sil = (v) => this._sil(v); this.kicked ||= new Set();
    this._camera(1, 1); for (const s of this.S) { s.group.position.set(s.side ? 2 : -2, 1.2, 0); s.shield.visible = s.launcher.visible = false; }
    if (!fx.warmed && !(await this._warmFx(slice, on))) return; if (!(await this._warmTops(slice, pause, on))) return;
    if (!this.post.hot) { this.post.hot = 1; await this.post.compile((s, c) => compileSlow(r, s, c)); await breath(); this.post.impact('black', WHITE, null, 0.03); this.post.render(this.scene, this.cam3, 0.04, sil); await breath(); } this.post.imp.t = 0;
    if (this.beast) { await linked(r, this._kick(this.beast.root)); await breath(); try { this.beast.prewarm?.(() => this._ghost()); } catch (e) { console.warn(e); } await breath(); }
    this.match = null; fx.clear(); fx.update(0.001, 0.001); fx.flashAt = [-9, -9, -9]; fx.lastImpact = -9; this.post.render(this.scene, this.cam3, 0.016, sil); await settle(r.getContext()); // đợi GPU làm xong thật mà không đứng chờ, kẻo dồn sang khung đầu của trận
  }
  /** Khung va đập chỉ giữ bóng hai con quay (và mảnh bung). */
  _sil(on) {
    this.post.duo = this.S; this.post.team = TEAM;
    if (on) { this._vis = [this.arena.group.visible, this.fx.root.visible]; this.arena.group.visible = this.fx.root.visible = false; for (const s of this.S) { s._shv = s.shield.visible; s.shield.visible = false; if (s.disc) { s._dv = s.disc.visible; s.disc.visible = false; } } } else { [this.arena.group.visible, this.fx.root.visible] = this._vis; for (const s of this.S) { s.shield.visible = s._shv; if (s.disc) s.disc.visible = s._dv; } }
  }
  /** countdown: false thì vào thẳng nhịp rút dây (HUD đã tự đếm 3-2-1), con quay chạm sân sau ~0,5 giây. */
  start(match, { speed = 1, near = 0, countdown = true, onEvent = () => {}, onDone = () => {} } = {}) {
    this.stage = this.stageBig = -9; this.quiet = 0; this.seen = new Map(); this.lastK = {}; this.ultHit = undefined; CLEAR_B.uClrK.value = 1;
    this.paused = false; this.hold = this.windK = 0; this.near = near; this.canvas.style.visibility = 'visible';
    this.match = match; this.onEvent = onEvent; this.onDone = onDone; this.speed = this.fx.speed = speed; this.q.length = this.qh = 0; this.time = 0; this.T = 0; this.shown = 0; this.doneCalled = false; this.koE = null; this.vic = -1; this.brT = 0; this.clashN = 0; this.grindN = 0; this.lastRail = -9; this.lastLock = -99;
    this.fx.clear(); if (!this.beast) kit(this.fx).clear(); this.arena.reset(); this._freeBodies(); this.beast?.reset?.(); this.shot = null; this.lastSpark = 0;
    this.wake?.clear(); for (const s of this.S) { s.ang = match.t[s.side].ang; s.om = 0; s.blur = 0; s.hold = 0; s.spring.set(0, 0, 0); s.sv.set(0, 0, 0); s.off.set(0, 0, 0); s.alive = s.visible = true; s.group.visible = true; s.model.group.visible = true; s.model.setMerged?.(true); this._cut(s); if (s.wd) s.wd.ok = 0; s.sky0 = !!match.t[s.side].sky; s.gone = false; s.faceN = -1; s.shV = 0; }
    this._snap(); for (const e of match.events) { e.step = 0; this.q.push(e); } match.events.length = 0;
    this._interp(0); this.phase = 'count'; this.pt = countdown ? 0 : 1.12; this.countN = countdown ? 4 : 1;
    const g = this.c; g.yaw = 0.5; g.pitch = 0.62; g.dist = this._fit(5.4); g.lx = g.lz = 0; g.ly = 2;
  }
  /** Hai con quay đứng chờ trên bệ phóng, máy quay ghé sát, chưa chạy gì. Gọi start() với chính trận đó là rút dây ngay. */
  /** Máy quay mở màn của sân (nếu sân có): từ toàn cảnh liệng xuống khung đứng chờ. Xong hoặc bị cắt ngang thì lời hứa trả về. */
  sweep() { const i = this.arena?.T?.intro; if (!i) return Promise.resolve(); return new Promise((ok) => { this.swoop = { t: 0, dur: i.dur, at: i.at.bind(i), ok }; }); }
  landed() { const q = this.swoop; this.swoop = null; if (q && q.t < q.dur) this._camera(0, 1); q?.ok(); }
  stand(match) { const ev = [...match.events]; this.start(match, {}); match.events.push(...ev); this.q.length = this.qh = 0; this.hold = this.near = 1; this._count(0); this._pose(0); this._camera(1, 1); }
  /** Dọn sân trống làm phông cho màn lắp: bỏ con quay, mảnh vỡ, hạt; vẽ một khung rồi nghỉ. */
  bare() { if (!this.S) return; this.koE = this.shot = null; this.hold = 0; this.phase = 'idle'; for (const s of this.S) { s.visible = s.group.visible = s.launcher.visible = false; this.arena.setTop(s.side); } for (const b of this.bodies) b.o.visible = false; this.fx.clear(); this.arena.update(0.016, 0.016); this.phase = 'count'; this.hold = 1; this._camera(1, 1); this.phase = 'idle'; this.hold = 0; this.fx.update(0.001, 0.001); this.post.render(this.scene, this.cam3, 0.016, this._silf ||= (v) => this._sil(v)); }
  setSpeed(s) { this.speed = s; if (this.fx) this.fx.speed = s; }
  info() { return { calls: this.post.calls, tris: this.post.tris || this.r.info.render.triangles, quality: this.quality, lite: this.lite, level: this.level, dpr: this.dpr }; }
  setPaused(v) { this.paused = !!v; }
  /** Kết thúc trận và giấu canvas; ngữ cảnh WebGL giữ nguyên để load() trận sau dùng lại. */
  stop() { this.phase = 'idle'; this.paused = false; this.match = null; this.q.length = this.qh = 0; this.shot = null; if (this.S) { this.fx.clear(); this.beast?.reset?.(); this._freeBodies(); this.arena.reset(); } this.canvas.style.visibility = 'hidden'; }
  hud(side) { const c = this.cur[side]; return this._hud ||= [{}, {}], Object.assign(this._hud[side], { spin: c[SPIN], lock: c[LOCK], lockMax: c[LMAX], shield: c[SHIELD], charge: c[CHARGE], burn: c[BURN], energy: c[ENERGY], stun: c[STUN], clones: c[CLONES] }); }
  skip() {
    if (!this.match || this.phase === 'done') return; const m = this.match; while (!m.over) { m.step(); m.events.length = 0; }
    this.fx.clear(); this._snap(); this.T = m.n * DT; this.shown = m.n; this.q.length = this.qh = 0; for (let i = 0; i < RING; i++) for (const a of this.snap) a.copyWithin(i * F, (m.n % RING) * F, (m.n % RING) * F + F);
    for (const s of this.S) { s.group.visible = true; s.launcher.visible = false; s.off.set(0, 0, 0); } this._interp(m.n); this._pose(0.016); const L = this.S[1 - m.result.win]; if (m.result.how !== 'time') { L.group.visible = L.visible = false; } this.phase = 'win'; this.koE = { side: L.side, how: m.result.how }; this.pt = 0; this.arena.winWave(); this.onEvent({ k: 'ko', side: L.side, how: m.result.how, skipped: 1 });
  }
  resize(w, h, margin) {
    this.w = w; this.h = h; if (margin) Object.assign(this.margin, margin); const dpr = this.dpr = Math.min(this.dprCap, (globalThis.devicePixelRatio || 1)) * (this.level > 2 ? 0.7 : this.level > 1 ? 0.84 : 1);
    const sg = [w, h, dpr].join(); if (this.form && sg === this.sized) return; this.sized = sg; /* bản đồ đang hiện: đặt lại đúng cỡ cũ là xoá trắng khung */ this.dpr = fitBuffer(this.r, dpr, (d) => { this.r.setPixelRatio(d); this.r.setSize(w, h, false); }); if (this.canvas.style) { this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px'; } this.post.resize(w, h, this.dpr); this.cam3.aspect = w / h;
  }
  /** Chỗ đặt mũi tên màu phe: ngay trên đầu con quay. Trả null khi nó đã rời trận hay đang ẩn. */
  markPos(side) { const s = this.S?.[side]; if (!s || !s.visible || s.gone || (this.shot && !this.shot.soft)) return null; /* lúc máy quay diễn chiêu thì cất */ P.copy(s.pos); P.y += 1.35 * TOP * s.hi; P.project(this.cam3); const o = (s.mkp ||= { x: 0, y: 0 }); o.x = (P.x * 0.5 + 0.5) * this.w; o.y = (-P.y * 0.5 + 0.5) * this.h; return o; }
  /** Vòng ôm quanh con quay trên màn: tâm và bán kính theo điểm ảnh; null khi máy quay đang diễn chiêu. */
  disc(side) { const s = this.S?.[side]; if (!s || !s.visible || s.gone || this.phase !== 'fight' || (this.shot && !this.shot.soft) || this.stageBusy()) return null; P.copy(s.pos).project(this.cam3); const o = (s.dsc ||= {}); o.x = (P.x * 0.5 + 0.5) * this.w; o.y = (-P.y * 0.5 + 0.5) * this.h; o.r = 1.25 * s.sc * TOP / (Math.tan(this.c.fov * Math.PI / 360) * this.cam3.position.distanceTo(s.pos)) * this.h / 2; return o; }
  /** Tranh cắt cảnh đang phủ màn: đừng vẽ gì đè lên. */
  stageBusy() { return !!this.beast?.screen?.visible; }
  screenPos(side) { const s = this.S[side]; P.copy(s.pos); P.y += 0.8; P.project(this.cam3); const o = s.scr; o.x = (P.x * 0.5 + 0.5) * this.w; o.y = (-P.y * 0.5 + 0.5) * this.h; return o; } // trả cùng một đối tượng mỗi lần, đừng giữ lại
  partPos(side, part, out = new V3()) { const s = this.S[side]; if (!part || part.slot !== 'ring') { const y = { disk: -0.22, joint: -0.4, tip: -0.7, core: 0.35 }[part?.slot] ?? 0; return out.set(0, y * TOP, 0).applyQuaternion(s.group.quaternion).add(s.pos); } const a = (part.at + part.size / 2) * Math.PI / 3 + s.ang; return out.set(Math.cos(a) * 0.8 * TOP, 0.05, Math.sin(a) * 0.8 * TOP).applyQuaternion(s.group.quaternion).add(s.pos); }

  // ───── ảnh chụp trạng thái sim
  _snap() {
    const m = this.match, i = (m.n % RING) * F;
    for (let k = 0; k < 2; k++) { const t = m.t[k], a = this.snap[k]; a[i] = t.x; a[i + 1] = t.y; a[i + 2] = t.z; a[i + 3] = t.lx; a[i + 4] = t.ly; a[i + 5] = t.w; a[i + 6] = t.ang; a[i + 7] = t.spin; a[i + 8] = Math.max(0, t.lock); a[i + 9] = t.lockMax; a[i + 10] = t.shield; a[i + 11] = t.charge; a[i + 12] = t.burn; a[i + 13] = t.energy; a[i + 14] = t.stun; a[i + 15] = t.sky ? 1 : 0; a[i + 16] = t.ghost; a[i + 17] = t.dash; a[i + 18] = t.clones; a[i + 19] = t.state === 'spin' ? 1 : 0; a[i + 20] = t.vx; a[i + 21] = t.vy; a[i + 22] = t.dashDir; a[i + 23] = t.dashHot; a[i + 24] = t.taken; }
  }
  _run(to) {
    const m = this.match; while (m.n < to && !m.over) { m.step(); this._snap(); const ev = m.events; for (let i = 0; i < ev.length; i++) { ev[i].step = m.n; this.q.push(ev[i]); } ev.length = 0; }
  }
  _interp(s) {
    const n = Math.floor(s), f = s - n, i = (n % RING) * F, j = (Math.min(n + 1, this.match.n) % RING) * F;
    for (let k = 0; k < 2; k++) { const a = this.snap[k], c = this.cur[k]; const jump = Math.abs(a[j] - a[i]) + Math.abs(a[j + 1] - a[i + 1]) > 0.09; for (let q = 0; q < 25; q++) c[q] = q === ANG ? a[i + q] : q < 6 && !jump ? lerp(a[i + q], a[j + q], f) : a[i + q]; }
  }

  // ───── vòng lặp. Máy chậm thì bỏ khung chứ trận không chạy chậm lại: khung dài chia thành nhiều bước, chỉ vẽ bước cuối.
  frame(dt, render = true) {
    if (render && this.sizeDue) { this.sizeDue = false; this.resize(this.w, this.h); }
    if (this.form) return void (render && this.form.frame(dt)); /* màn giữa hai hiệp tự lo khung hình: view/formkit.js */ if (!this.S || this.phase === 'idle' || this.paused) return; dt = Math.min(dt, 0.125); if (dt > 0.052) { const n = Math.ceil(dt / 0.05); dt /= n; for (let i = 1; i < n && this.phase !== 'idle'; i++) this.frame(dt, false); } const fx = this.fx; const t0 = performance.now();
    fx.clock(dt, CK); this.time += dt; let fdt = CK.fx, sdt = CK.sim;
    if (this.phase === 'count') this._count(dt); else if (this.phase === 'fight') this._fight(sdt, dt); else if (this.phase === 'ko' || this.phase === 'win' || this.phase === 'done') this._after(sdt, dt);
    if (this.phase !== 'idle') this._pose(sdt, dt);
    fx.update(fdt, dt); this.wake?.draw(sdt); this.beast?.update?.(fdt); this.arena.update(fdt, dt); this.beside?.tick(fdt); /* bệ dự bị của giải 4: rim.js */ this._camera(dt);
    if (!render) this.post.imp.t = Math.max(0, this.post.imp.t - dt);
    if (render) { this._clear(); fx.setViewport(this.h * this.dpr, this.cam3); this.post.render(this.scene, this.cam3, dt, this._silf ||= (v) => this._sil(v)); const st = this.stats, ms = performance.now() - t0; st.n++; st.sum += ms; st.max = Math.max(st.max, ms); st.calls = Math.max(st.calls, this.post.calls); this._adapt(dt); }
  }
  /** Chép vị trí hai con quay trên khung vẽ cho shader hạt. */
  _clear() {
    const cam = this.cam3, H = this.post.on ? this.post.h : this.h * this.dpr, Wp = this.post.on ? this.post.w : this.w * this.dpr; CLEAR.uClrK.value = 0.16; { const hit = this.ultHit !== undefined && this.time - this.ultHit > 0.1, B = CLEAR_B.uClrK; B.value += ((hit ? 0.2 : this.time < this.stageBig ? 0.4 : 1) - B.value) * 0.16; }
    for (const s of this.S) { const v = CLEAR.uClr.value[s.side]; if (s.gone || s.body || !s.visible) { v.z = 0; continue; } P.copy(s.pos).applyMatrix4(cam.matrixWorldInverse); const z = -P.z; P.applyMatrix4(cam.projectionMatrix); v.set((P.x * 0.5 + 0.5) * Wp, (P.y * 0.5 + 0.5) * H, z > 0.5 ? TOP * s.sc * cam.projectionMatrix.elements[5] / z * H / 2 : 0, 0); }
  }
  _adapt(dt) { if (this.noAdapt || this.phase !== 'fight') return; this.slowFrames = dt > (this.lite ? 0.04 : 0.019) ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5); if (this.slowFrames > 40 && this.level < 4) { this.level++; this.post.level = this.level; this.slowFrames = -60; if (this.level === 2 || this.level === 3) this.sizeDue = true; /* đổi cỡ xoá trắng khung vừa vẽ: để tới đầu khung sau rồi vẽ đè ngay */ if (this.level === 4 && !this.lite) markWeak(); } }

  _count(dt) {
    if (this.hold) dt = 0; this.pt += dt * Math.min(this.speed, 2); const t = this.pt, STEP = 0.4, RIP = 1.2, FALL = 0.42, n = Math.max(0, 3 - Math.floor(t / STEP));
    if (n < this.countN && n > 0) { this.countN = n; this.onEvent({ k: 'count', n }); }
    for (const s of this.S) {
      const c = this.cur[s.side]; this.fx.toWorld(c[X], c[Y], 0, P); const gx = P.x, gy = P.y, gz = P.z, H = 3.4, out = 1.22;
      const u = clamp((t - RIP) / FALL, 0, 1), near = this.near, rx = near ? (s.side ? 0.85 + 0.75 * s.sc : -1.6) : gx * out, rz = near ? (s.side ? -0.35 : 0.35) : gz * out; // near: hai con đứng sát nhau cho người mới nhìn rõ (stand), rút dây thì mỗi con bay về chỗ của mình
      s.launcher.visible = !near && t < RIP + 0.5; const pull = smooth(0.1, RIP, t) * 0.25;
      s.launcher.position.set(rx, gy + H + pull + (t > RIP ? (t - RIP) * 9 + (t - RIP) ** 2 * 60 : 0), rz); s.launcher.rotation.y = Math.atan2(gx, gz) + (s.side ? 0.3 : -0.3); s.launcher.rotation.x = 0.12;
      s.cx = lerp(rx, gx, u); s.cz = lerp(rz, gz, u); if (this.hold && !s.side && this.windK) { s.cx += Math.sin(this.time * 83) * 0.05 * this.windK; s.cz += Math.cos(this.time * 71) * 0.05 * this.windK; } s.cy = gy + 0.74 * TOP * s.hi + lerp(H + pull, 0, u * u); s.countOm = t < RIP ? 0 : 1;
      if (t > RIP && !s.ripped) { s.ripped = true; }
    }
    if (t >= RIP && this.countN > 0) {
      this.countN = 0; this.onEvent({ k: 'rip' }); this.fx.flash('ink', this.S[0].color.mid, { p: P.set(0, 3, 0), sec: 0.042 }); this.punch = -0.12; this.fx.radial(0.7, 0.35); this.fx.shake(0.16, 0.25);
      for (const s of this.S) { P.set(s.cx, s.cy + 0.7, s.cz); this.fx.ring(P, { r0: 0.62, r1: 3.44, life: 0.28, color: s.color.core, width: 0.2, normal: UP }); this.fx.sparks({ p: P, dir: UP, cone: 85, n: 16, speed: [6, 16], colors: HOTS, up: 0 }); }
    }
    if (t >= RIP + FALL) { for (const s of this.S) { s.launcher.visible = false; s.ripped = false; if (!s.sky0) this._touch(s, 1.2); } this.phase = 'fight'; this.fight0 = 0; this.onEvent({ k: 'fight' }); this.fx.stop(0.05); }
  }
  _touch(s, v) {
    const fx = this.fx, c = this.cur[s.side]; fx.toWorld(c[X], c[Y], 0, P); P.y += 0.06; fx.ring(P, { r0: 0.55, r1: 1.72 + v * 1.4, width: 0.13 + v * 0.05, color: s.color.mid, life: 0.26, broken: 0.5 }); fx.sparks({ p: P, dir: UP, cone: 80, up: 0.05, n: 10 + v * 12, speed: [5, 9 + v * 5], colors: HOTS });
    for (let i = 0; i < 5 + v * 3; i++) { const a = i / (5 + v * 3) * TAU + fx.R(); D.set(Math.cos(a) * (2 + v), 0.5, Math.sin(a) * (2 + v)); fx.sprite('puff', P, { vel: D, size: 0.34, life: 0.5, color: DUST, alpha: 0.22, grow: 1.6, drag: 4 }); }
    fx.wave(P, { k: 0.35 + v * 0.2, r: 3 + v * 1.5 }); fx.light(P, { color: '#ffd9a0', r: 2.5 + v, k: 0.6, life: 0.2 }); fx.shake(0.05 * v, 0.16); s.bounce = 0.0001; this.onEvent({ k: 'touch', side: s.side, v });
  }
  _fight(sdt, dt) {
    const m = this.match, fx = this.fx; this.T += sdt; this.fight0 += dt; this._run(Math.floor(this.T / DT) + LEAD + 1); let s = this.T / DT; if (m.over && s >= m.n) { s = m.n; this.T = s * DT; }
    // cú kết liễu sắp tới: chậm lại, áp sát
    if (m.over && m.result.how !== 'time' && this.speed < 4) { const left = (m.n - s) * DT; if (left < 0.13 && left > 0) { fx.slow(0.3, dt * 2 + 0.05); this.fatal = 1; } }
    // dừng đúng bước chạm: hai lưỡi áp vào nhau trong lúc khựng hình, không trôi quá
    for (let i = this.qh; i < this.q.length && this.q[i].step <= s; i++) if (this.q[i].k === 'clash' || this.q[i].k === 'ko') { s = this.q[i].step; this.T = s * DT; break; }
    this.sn = s; this._interp(s);
    while (this.qh < this.q.length && this.q[this.qh].step <= s) this._event(this.q[this.qh++]);
    if (this.qh > 200 || this.qh >= this.q.length) { this.q.splice(0, this.qh); this.qh = 0; }
    for (const o of this.S) this._ambient(o, sdt, dt);
    if (this.koE) return; if (m.over && s >= m.n) { this._ko({ side: 1 - m.result.win, how: m.result.how, x: this.cur[1 - m.result.win][X], y: this.cur[1 - m.result.win][Y], vx: 0, vy: 0 }); }
  }

  // ───── tư thế con quay mỗi khung
  _pose(sdt, dt = sdt) {
    if (!this.match) return; // trận mới đang nạp, chưa có gì để đặt chỗ
    const fx = this.fx, count = this.phase === 'count';
    for (const s of this.S) {
      const c = this.cur[s.side]; if (s.body) { s.pos.copy(s.body.p); this.arena.setTop(s.side, s.pos, s.body.p.y > -0.5 ? TOP * 0.9 : 0, s.ring, s.coreC); this.arena.setTouch(s.side, 0, 0, 1, 0); continue; }
      if (!s.visible) { this.arena.setTop(s.side); this.arena.setTouch(s.side, 0, 0, 1, 0); continue; }
      let x = c[X] * W, z = c[Y] * W, h = c[Z] * W; const w = c[OM], aw = Math.abs(w);
      if (count) { x = s.cx; z = s.cz; }
      // dịch chuyển tức thời trong sim (bổ nhào, chiêu rồng) → hình trượt nhanh tới chỗ mới
      if (!count && s.lastX !== undefined) { const jx = s.lastX - x, jz = s.lastZ - z; if (Math.hypot(jx, jz) > 1.1 + Math.hypot(c[VX], c[VY]) * W * sdt * 2) { s.off.x += jx; s.off.z += jz; } } s.lastX = x; s.lastZ = z;
      if (c[SKY] && !count) { // đang trên trời: trôi dần về điểm rơi mà sim đã biết trước
        const L = this.snap[s.side], i = (this.match.n % RING) * F; if (!L[i + SKY]) { s.skx = lerp(s.skx ?? x, L[i] * W, 1 - Math.exp(-sdt * 12)); s.skz = lerp(s.skz ?? z, L[i + 1] * W, 1 - Math.exp(-sdt * 12)); } else { s.skx ??= x; s.skz ??= z; } x = s.skx; z = s.skz; s.lastX = x; s.lastZ = z; if (s.sky0 && this.T < 0.78) h = Math.max(h, 1.4 * W * (1 - Math.max(0, 0.3 - this.T) * 0.6)); } else { s.skx = s.skz = undefined; if (s.sky0 && !count) s.sky0 = false; }
      const e = Math.exp(-dt * 20); s.off.multiplyScalar(e); x += s.off.x; z += s.off.z;
      if (h > 0 && this.w > this.h) h = SKYH * (1 - Math.exp(-h / SKYH)); // màn ngang thấp: cú nhảy cao 10 đơn vị vẽ còn chừng 3,6 cho con quay ở trên trời vẫn nằm trong khung
      const r = Math.hypot(x, z) / W || 1e-4, nx = x / (r * W), nz = z / (r * W), fy = bowlY(Math.min(r, 1.1)) * W;
      if (s.bounce) { s.bounce += sdt; const b = s.bounce; h += b < 0.2 ? 4 * 0.34 * (b / 0.2) * (1 - b / 0.2) : b < 0.32 ? 4 * 0.11 * ((b - 0.2) / 0.12) * (1 - (b - 0.2) / 0.12) : 0; if (b > 0.32) s.bounce = 0; }
      // trục: nghiêng của sim + pháp tuyến bát + ngả vào tâm cua + lò xo giật khi trúng + chương động
      const sl = slopeAt(Math.min(r, 1)), sp = Math.hypot(c[VX], c[VY]), trav = Math.min(1, sp / 5) * 0.17;
      sway(s, c, { lx: c[LX], lz: c[LY], nx, nz, sl: count || h > 0.3 ? 0 : sl, trav, aw, w, sdt, mass: this.match.t[s.side].m }, SW); let ax = SW.x, az = SW.z; if (count) { ax = az = 0; }
      s.lean = Math.atan(Math.hypot(ax, az)); s.axis.set(ax, 1, az).normalize(); if (SW.rub > 0 && !count && !s.gone && h < 0.05 && (s.rubT = (s.rubT || 0) - sdt) < 0) { s.rubT = 0.16; const q = Math.hypot(ax, az) || 1, R = s.stand.rim * TOP; P2.set(x + ax / q * R, 0, z + az / q * R); P2.y = fx.floorY(P2.x, P2.z) + 0.05; fx.sparks({ p: P2, dir: UP, cone: 60, n: 3, speed: [2, 6], colors: HOTS, size: 0.035 }); } // vành quệt sàn
      s.tip.set(x, fy + h, z); P.copy(s.pos); s.pos.copy(s.tip).addScaledVector(s.axis, 0.74 * TOP * s.hi); if (s.fall) lay(s, s.tip, nx, nz, sl, { k: TOP, y: TOP * s.hi }); if (count) s.pos.set(s.cx, s.cy, s.cz); if (sdt > 0) s.vel.copy(s.pos).sub(P).divideScalar(sdt);
      s.group.position.copy(s.pos); s.group.quaternion.setFromUnitVectors(UP, s.axis); if (s.fall && s.fall.th > s.stand.touch + 0.06) ground(s, (a, b) => fx.floorY(a, b)); if (s.tum) this._tumbling(s, dt, sdt);
      // góc quay hình: có trần tốc độ để không nhấp nháy, và lái đúng cung sẽ chạm trước cú va ~80 ms
      const sg = Math.sign(w) || s.dir; let om = sg * Math.min(24, 2 + aw * 0.05), bl = smooth(320, 480, aw); if (count) { om = s.countOm ? s.dir * 24 : this.hold ? s.dir * (0.7 + (s.side ? 0 : 21 * (this.windK || 0) ** 1.5)) : 0; bl = s.countOm ? 0.8 : 0; } if (s.omOver !== undefined) { om = s.omOver; bl = Math.min(bl, s.blOver ?? 0); }
      const nc = s.gone || count ? null : this._nextClash(); let steer = false;
      if (nc && !s.hold) { const rem = (nc.step - this.sn) * DT; if (rem > 0 && rem < 0.085) { const dirA = Math.atan2(nc.ny, nc.nx) + (s.side ? Math.PI : 0), want = dirA - ((s.side ? nc.sb : nc.sa) + 0.5) * Math.PI / 3, nat = om * rem, d = wrap(want - s.ang - nat); s.ang += (nat + d) * Math.min(1, sdt / rem); steer = true; bl *= smooth(0.0, 0.085, rem) * 0.9; } }
      if (s.hold > 0) { s.hold -= dt; const u = clamp(1 - s.hold / s.holdD, 0, 1), q = u * u * u; om *= q; bl *= smooth(0.45, 1, u); }
      if (count && this.hold && (s.spec.rival || s.spec.look)) { s.ang = Math.PI / 2 + 0.2 + 0.35 * Math.sin(this.time * 0.9); steer = true; } // quay dị đứng chờ thì nhìn về phía người chơi
      if (!steer) s.ang = (s.ang + om * sdt) % (TAU * 64); s.blur += (bl - s.blur) * (1 - Math.exp(-dt * (bl < s.blur ? 40 : 9))); const M = s.model; M.spinGroup.rotation.y = -s.ang; if (Math.abs((M.blur || 0) - s.blur) > 0.004) { M.setBlur?.(s.blur); if (!s.disc && s.blur > 0) this._disc(s); }
      const st = s.st, mt = this.match.t[s.side]; st.omega = 0; if (!s.fall || !s.jam) { const o = this.S[1 - s.side], cp = this.cam3.position, eye = Math.atan2(cp.z - s.pos.z, cp.x - s.pos.x); /* mặt quay về phía đối thủ, nhưng lệch máy quay nhiều nhất 45 độ: người chơi luôn thấy mặt */ st.look = gaze(s, count && this.hold ? s.ang : eye + clamp(wrap(Math.atan2(o.pos.z - s.pos.z, o.pos.x - s.pos.x) - eye), -(s.model.peek || 0.78), s.model.peek || 0.78), dt); if (s.fall && s.fall.th > s.stand.touch * 0.97) s.jam = s.ang; } else st.look = s.look + s.ang - s.jam; /* vành cạ sàn thì vòng bi kẹt, thân đi theo vành */ st.dead = !!s.gone; st.half = c[SPIN] < 50; for (const p of mt.parts) { const key = p.slot === 'ring' ? 'ring' + p.at : p.slot; if (key === 'training' || key === 'launcher') continue; const o = st.parts[key] ||= { mem: new Mem(), dead: false, out: false, flash: 0 }; if (key === 'rival') { o.mem = p.mem; o.hp = p.hp; } else if (typeof p.mem === 'object') o.mem = p.mem; else { o.n = p.mem; o.mem.n = p.mem; } o.dead = !!p.dead; o.out = !!p.open; o.flash = p.flash ? Math.max(0, 1 - (this.T - p.flash) * 3) : 0; } M.update?.(this.time, sdt, st);
      const gh = c[GHOST] > 0 && !s.fall && !(performance.now() < (this.firm || 0)); /* firm: màn mối nối đang chiếu, khựng hình đúng nhịp tắt thì con quay biến mất cả giây */ s.model.group.visible = !gh || Math.floor(this.time * 40) % 2 === 0;
      // khiên
      s.sh += ((c[SHIELD] > 0.5 ? 0.35 + 0.65 * Math.min(1, c[SHIELD] / (c[LMAX] * 0.35)) : 0) - s.sh) * (1 - Math.exp(-dt * 12)); s.shield.visible = s.sh > 0.02 && !s.gone; const su = s.shield.material.uniforms; su.k.value = s.sh * 0.55; s.shV = (s.shV || 0) * Math.exp(-dt * 9); su.h.value = s.shV; s.shield.rotation.y += dt * 0.5;
      this.arena.setTop(s.side, s.pos, TOP * 1.02 * s.sc, s.ring, s.coreC); { const f = footprint(s, nx, nz, count ? 0 : sl, count ? s.cy : s.tum && s.tum.t > 0 ? Math.max(0, s.group.position.y - s.pos.y) : h, TOP, FT); this.arena.setTouch(s.side, f.x, f.z, f.r, f.k); }
    }
  }
  _nextClash() { const q = this.q; if (this._ncT === this.time) return this._nc; this._ncT = this.time; this._nc = null; for (let i = this.qh; i < q.length && q[i].step - this.sn < 11; i++) if (q[i].k === 'clash') { this._nc = q[i]; break; } return this._nc; }

  /** Vết xước của mũi và nét gió rứt từ vành (wake.js). Đổi hướng gắt (va, bật thành) là đứt gọn, vết mới bắt đầu; nhảy chỗ thì để lại một nhát chém thẳng. */
  _wind(s, c, sp, sdt) {
    const fx = this.fx, W0 = (s.wd ||= { x: 0, z: 0, px: 0, pz: 0, ok: 0 }), hot = c[DASH] > 0 || c[HOT] > 0;
    const mx = s.tip.x - W0.px, mz = s.tip.z - W0.pz, d = Math.hypot(mx, mz), had = W0.ok; W0.px = s.tip.x; W0.pz = s.tip.z; W0.ok = 1; if (sdt <= 0) return; if (c[GHOST] > 0) { this._cut(s); W0.hush = this.time + 0.12; return; } if (this.time < (W0.hush || 0)) return; // đang hoá thú xuyên qua đối thủ: con thú là hình chính, không kéo vệt
    if (had && d > 1.1) { this._cut(s); if (this.time < this.stageBig || c[GHOST] > 0) return; P.set(s.tip.x - mx, s.tip.y + 0.35, s.tip.z - mz); P2.set(s.tip.x, s.tip.y + 0.35, s.tip.z); fx.slash(P, P2, { color: TEAM[s.side], width: 0.2, life: 0.3 }); return; }
    if (sp > 0.25) { const x = c[VX] / sp, z = c[VY] / sp; if (x * W0.x + z * W0.z < 0.55 && (W0.x || W0.z)) this._cut(s); const k = 1 - Math.exp(-sdt * 26); W0.x += (x - W0.x) * k; W0.z += (z - W0.z) * k; const l = Math.hypot(W0.x, W0.z) || 1; W0.x /= l; W0.z /= l; }
    const skid = this._wake().run(s.side, { tip: s.tip, pos: s.pos, R: s.stand.rim * TOP, y: -0.1 * TOP * s.hi, dir: Math.sign(c[OM]) || s.dir, sp: sp * (hot ? 1.2 : 1), mass: this.match.t[s.side].m, on: !c[SKY] && s.tip.y - fx.floorY(s.tip.x, s.tip.z) < 0.12, dt: sdt, color: TEAMC[s.side] });
    if (skid < 0.3) s.skA = 1; else if (skid > 0.55 && s.skA) { s.skA = 0; /* mỗi cú trượt một nhúm, không rải suốt đường cua */ P.copy(s.tip); P.y += 0.04; D.set(-W0.x, 0.25, -W0.z); fx.sparks({ p: P, dir: D, cone: 24, n: 4, speed: [3, 7], colors: HOTS, size: 0.03, life: [0.1, 0.22] }); } // mũi trượt ngang khi cua gắt
  }
  /** Vết chạy, dựng một lần cho mỗi kho hạt. warm: bày ra để dịch shader và vẽ thử lúc nạp, khỏi khựng ngay giây đầu trận. */
  _wake(warm) { const fx = this.fx; if (!this.wake || this.wake.fx !== fx) { this.wake?.dispose(); this.wake = new Wake(fx, (x, z) => fx.floorY(x, z), this.lite ? 1.35 : 1); this.wake.fx = fx; fx.root.add(this.wake.mesh); } if (warm) this.wake.mesh.visible = true; return this.wake; }
  _cut(s) { this.wake?.cut(s.side); if (s.wd) s.wd.x = s.wd.z = 0; }

  // ───── hiệu ứng nền theo trạng thái: vệt chạy, ray, cháy, điện, hào quang
  _ambient(s, sdt, dt) {
    if (s.gone || !s.visible) return; const fx = this.fx, c = this.cur[s.side], sp = Math.hypot(c[VX], c[VY]), en = c[ENERGY] / 100, R = fx.R;
    this._wind(s, c, sp, sdt);
    // mình đang nén chiêu: ánh sáng dồn vào người, càng lâu càng gắt
    if (!s.side && this.match.t[0].hand && this.match.t[0].rdy != null) { const ov = this.match.overAt(this.sn); if (ov > 0) { s.ovT = (s.ovT || 0) - sdt; if (s.ovT < 0) { s.ovT = 0.05; const a = R() * TAU, r = (1.9 - 0.6 * ov) * s.sc; P.set(s.pos.x + Math.cos(a) * r, s.pos.y + 0.1 + R() * 0.8, s.pos.z + Math.sin(a) * r); fx.sprite('glow', P, { vel: D.set(-Math.cos(a) * 5, 0.6, -Math.sin(a) * 5), size: 0.16 + 0.2 * ov, life: 0.28, color: s.color.mid, add: 1, grow: -0.3 }); fx.sprite('glow', s.pos, { size: 1.6 + 2.2 * ov, life: 0.12, color: s.color.mid, add: 0.8, alpha: 0.25 + 0.4 * ov }); fx.light(s.pos, { color: s.color.mid, r: 4 + 4 * ov, k: 0.6 + 1.6 * ov, life: 0.12 }); if (ov > 0.6) fx.shake(0.06 * ov, 0.1); } } }
    // địch đang gồng chiêu cuối: lửa đỏ bốc quanh nó, thả chiêu lúc này là bẻ gãy (Match.winding)
    if (s.side && this.match.t[0].hand && c[ENERGY] >= HAND.brk && !(c[STUN] > 0)) { s.wdT = (s.wdT || 0) - sdt; if (s.wdT < 0) { s.wdT = 0.09; const a = R() * TAU; P.set(s.pos.x + Math.cos(a) * 1.1 * s.sc, s.pos.y - 0.2, s.pos.z + Math.sin(a) * 1.1 * s.sc); fx.sprite('flame', P, { vel: D.set(0, 3 + R() * 2, 0), size: 0.55, life: 0.4, color: '#ff3a1f', grow: 0.4, add: 0.8 }); fx.light(s.pos, { color: '#ff3a1f', r: 4.5, k: 1.1, life: 0.16 }); } }
    if (c[DASH] > 0) {
      s.dashT = (s.dashT || 0) + sdt; const a = Math.atan2(s.pos.z, s.pos.x), dd = c[DDIR]; this.arena.run(a, dd, 0.8, s.color.mid); T.set(-Math.sin(a) * dd, 0, Math.cos(a) * dd); P.set(Math.cos(a) * 0.935 * W, bowlY(0.935) * W + 0.12, Math.sin(a) * 0.935 * W);
      s.emit += sdt * 95; const n = Math.floor(s.emit); if (n > 0) { s.emit -= n; D.copy(T).multiplyScalar(-1); D.y = 0.12; fx.sparks({ p: P, dir: D, cone: 17, up: 0.12, n, speed: [7, 20], colors: HOTS, life: [0.16, 0.38], size: 0.05, spread: 0.2 }); }
      s.dl = (s.dl || 0) - sdt; if (s.dl <= 0) { s.dl = 0.05; fx.light(P, { color: '#ffb45a', r: 3, k: 0.9, life: 0.12 }); }
    } else if (s.dashT) { s.dashT = 0; this.runK = 0.8; this.runA = Math.atan2(s.pos.z, s.pos.x); this.runD = c[DDIR]; this.runC = s.color.mid; }
    if (s.side === 0 && this.runK > 0) { this.runK = Math.max(0, this.runK - dt * 3); this.arena.run(this.runA, this.runD, this.runK, this.runC); }
    if (s.grind > 0) { s.grind -= sdt; if (s.side === 0) this._grindTick(sdt); }
    s.auraT -= sdt; if (s.auraT > 0) return; s.auraT = 0.11; if (this._busy()) return; fx.at(0.45, () => this._status(s, c, en, R)); }
  _status(s, c, en, R) { const fx = this.fx;
    if (c[BURN] > 0.5) { const a = R() * TAU; P.set(s.pos.x + Math.cos(a) * 0.89, s.pos.y - 0.12, s.pos.z + Math.sin(a) * 0.89); D.set(s.vel.x * 0.25, 1.5 + R(), s.vel.z * 0.25); fx.sprite('flame', P, { vel: D, size: 0.3 + 0.26 * Math.min(1, c[BURN] / 12), life: 0.34, color: '#ff6a1f', grow: 0.35, alpha: 0.85, add: 0.7 }); }
    if (c[STUN] > 0 && R() < 0.7) { const a = this.time * 7; P.set(s.pos.x + Math.cos(a) * 0.98, s.pos.y + 0.75, s.pos.z + Math.sin(a) * 0.98); fx.sprite('flare', P, { size: 0.32, life: 0.22, color: '#ffe27a', grow: 0 }); }
    if (c[CHARGE] > 2 && R() < c[CHARGE] / 22) { const a = R() * TAU, b = a + 0.9 + R(); P.set(s.pos.x + Math.cos(a) * 1.17, s.pos.y + 0.1, s.pos.z + Math.sin(a) * 1.17); P2.set(s.pos.x + Math.cos(b) * 1.29, s.pos.y + 0.25 * R(), s.pos.z + Math.sin(b) * 1.29); fx.bolt(P, P2, { color: '#7fd0ff', width: 0.028, life: 0.08, branches: 1, jitter: 0.5 }); }
    if (en > 0.85 && R() < 0.5) this._aura(s, en);
  }
  _aura(s, en) {
    const fx = this.fx, R = fx.R, a = R() * TAU, el = s.color.el, c = s.color; P.set(s.pos.x + Math.cos(a) * 1.17, s.pos.y - 0.35, s.pos.z + Math.sin(a) * 1.17); D.set(-Math.sin(a) * s.dir * 2, 1.4, Math.cos(a) * s.dir * 2);
    if (el === 'lua') fx.sprite('flame', P, { vel: D.set(0, 1.9, 0), size: 0.2 + en * 0.2, life: 0.36, color: c.mid, add: 0.8 });
    else if (el === 'set') { P2.set(s.pos.x + Math.cos(a) * 1.7, fx.floorY(s.pos.x, s.pos.z) + 0.1, s.pos.z + Math.sin(a) * 1.7); fx.bolt(P, P2, { color: c.mid, width: 0.03, life: 0.09, branches: 1, jitter: 0.5 }); }
    else if (el === 'gio') fx.crescent(s.pos, { r: 1.05, r1: 1.5, a0: a, sweep: 1.5 * s.dir, color: c.mid, life: 0.3, width: 0.05, tilt: 0.2 });
    else if (el === 'dat') fx.sprite('puff', P, { vel: D.multiplyScalar(0.6), size: 0.2, life: 0.5, color: c.mid, alpha: 0.28, grow: 1.2 });
    else if (el === 'am') fx.sprite('wisp', P, { vel: D, size: 0.4, life: 0.5, color: c.mid, alpha: 0.6, spin: s.dir * 2 });
    else fx.sprite('flare', P, { size: 0.2, life: 0.12, color: c.core, grow: 0 });
  }

  // ───── sự kiện
  _contact(e) { this.fx.toWorld(e.x, e.y, (e.z || 0), P); P.y += 0.7 * TOP; return P; }
  // ───── thứ bậc hiệu ứng: mỗi lúc chỉ một món được diễn, phần còn lại lùi xuống nền
  /** Đang có chiêu cuối, tuyệt kỹ hay một món khác chiếm sân khấu. */
  _busy() { return this.time < this.stage; }
  /** Mức mở van 0..1 cho một sự kiện; 0 là không vẽ (luật và thanh máu vẫn chạy đủ; tiếng đi theo hình, đọc `e.g`). */
  _gain(e) {
    const t = this.time, big = t < this.stageBig;
    if (t < (this.quiet || 0) && QUIET.has(e.k)) return 0; // linh thú đang ở đỉnh: đồ của hai bên nhường sân (lưới gạch cam, tia, bóng nảy)
    switch (e.k) {
      case 'ult': this.ultHit = undefined; this.stage = this.stageBig = t + 1.9; return 1;
      case 'ulthit': case 'clones': case 'clonehit': this.ultHit ??= t; // rơi xuống nhánh dưới
      case 'meteor': this.stage = this.stageBig = Math.max(this.stageBig, t + 0.45); return 1;
      case 'ko': case 'wallbreak': case 'wallfix': return 1;
      case 'combo': if (big) return 0; this.stage = this.stageBig = t + 0.9; return 1;
      case 'edge': return big ? 0.4 : 1;
      case 'clash': if (e.heavy) { this.stage = Math.max(this.stage, t + 0.3); return big ? 0.6 : 1; } return big ? 0.3 : 0.62;
      case 'notch': case 'partbreak': return big ? 0.4 : 0.9;
      case 'fx': { // lần đầu trong trận một món ra đòn thì diễn trọn; sau đó phải chờ sân khấu trống và đủ lâu mới diễn lại
        const k = e.side + ':' + (e.part?.id || '') + e.name, last = this.seen.get(k); e.hero = false;
        if (big || t < this.stage || (last !== undefined && t - last < 5)) return 0.35;
        this.seen.set(k, t); this.stage = t + (last === undefined ? 0.75 : 0.5); e.hero = true; return last === undefined ? 1 : 0.7;
      }
      case 'shot': case 'shothit': case 'bolt': { const L = (this.lastK ||= {}), k = e.k + e.side; if (t - (L[k] ?? -9) < (e.k === 'bolt' ? 0.5 : 0.2)) return 0; L[k] = t; return big ? 0.25 : 0.55; }
      case 'dmg': return e.dot ? 0 : big ? 0.25 : 0.5;
      case 'burn': case 'poison': case 'drain': case 'shield': case 'repair': case 'spin': case 'stun': case 'evade': case 'use': case 'low': case 'melt': case 'jam': case 'douse': { const L = (this.lastK ||= {}), k = e.k + e.side; if (big || t - (L[k] ?? -9) < 0.45) return 0; L[k] = t; return 0.45; }
      case 'double': case 'block': case 'freeze': case 'thaw': case 'push': case 'dash': case 'stance': return big ? 0.25 : 0.55;
      case 'wall': case 'rail': case 'land': case 'lift': return big ? 0.4 : 0.8;
      default: return big ? 0.3 : 0.6;
    }
  }
  /** Trúng đòn chính của chiêu cuối: con quay địch lật nghiêng trên cạnh về phía thành sân rồi tự đứng dậy. Chỉ là hình, trận không đổi. */
  _tumble(s, f) { if (!f || !f.visible || f.gone || this.koE) return; const dx = f.pos.x - s.pos.x, dz = f.pos.z - s.pos.z, l = Math.hypot(dx, dz) || 1; f.tum = { t: -0.22, x: dx / l, z: dz / l }; } // chờ linh thú lướt qua rồi mới lật, kẻo thân nó che mất
  _tumbling(s, dt, sdt) {
    const q = s.tum; q.t += Math.max(sdt, dt * 0.55); if (q.t < 0) return; const u = q.t / 0.78; if (u >= 1 || this.koE || s.gone) { s.tum = null; return; }
    const v = (u - 0.62) / 0.38, a = u < 0.2 ? 1.22 * Math.sin(u / 0.2 * Math.PI / 2) : u < 0.62 ? 1.22 * (0.5 + 0.5 * Math.cos((u - 0.2) / 0.42 * Math.PI)) : 0.24 * Math.sin(v * 2 * TAU) * (1 - v), h = u < 0.55 ? 4 * 0.8 * (u / 0.55) * (1 - u / 0.55) : 0;
    s.group.quaternion.premultiply(Q.setFromAxisAngle(AX.set(q.z, 0, -q.x), a)); s.group.position.y += h; s.group.position.y += clear(s, this.fx.floorY(s.group.position.x, s.group.position.z) + h, TOP); // chỗ thấp nhất vừa chạm sàn, không lút
  }
  _event(e) {
    const fx = this.fx, s = e.side !== undefined ? this.S[e.side] : null, f = s ? this.S[1 - e.side] : null, x = this.ctx; if (this.koE && e.k !== 'fx') { return; }
    x.e = e; if (s) { x.side = e.side; x.me = s; x.foe = f; x.p.copy(s.pos); x.q.copy(f.pos); x.color = s.color; x.foeColor = f.color; x.part = e.part || null; x.tier = e.part?.tier || 0; x.match = this.match; x.power = e.v || e.power || 1; }
    let own = false; if (this.beast && s && BEASTK.has(e.k) || this.beast && (e.k === 'wallbreak' || e.k === 'wallfix')) { try { own = !!this.beast.on(e, x); } catch (er) { if (!this._be) { this._be = 1; console.warn('BeastFx.on', e.k, er); } } }
    if (e.k === 'ulthit' && e.last) this._tumble(s, f);
    const g = e.g = this._gain(e); if (g > 0) { fx.g = g; try { this['on_' + e.k]?.(e, s, f, own); } catch (er) { console.error('sự kiện', e.k, er); } fx.g = 1; }
    this.onEvent(e);
  }
  _fan(p, s, dirT, n, power, cone, cols) { const fx = this.fx; D.copy(T).multiplyScalar(dirT * 0.72).addScaledVector(N, (s.side ? 1 : -1) * -0.3); D.y = 0.3; fx.sparks({ p, dir: D, cone, up: 0.22, n, speed: [6, 17 + power * 7], life: [0.13, 0.3 + power * 0.06], size: 0.038 + power * 0.012, colors: cols }); }
  on_clash(e) {
    const fx = this.fx, [A, B] = this.S, p = this._contact(e), pw = e.power, now = this.time; N.set(e.nx, 0, e.ny); T.set(-e.ny, 0, e.nx); const heavy = e.heavy, da = Math.sign(this.cur[0][OM]) || 1, db = -(Math.sign(this.cur[1][OM]) || 1);
    const ca = e.pa ? PALETTE[e.pa.def.el] : A.color, cb = e.pb ? PALETTE[e.pb.def.el] : B.color, big = e.da >= e.db ? A : B, bc = big === A ? ca : cb, lo = big === A ? B : A;
    // con quay: đứng góc đúng cung, giật ngả ra xa, chương động
    const hold = heavy ? 0.42 : 0.2; for (const s of this.S) { s.hold = s.holdD = hold; s.blur = 0; const g = (s.side ? 1 : -1) * (heavy ? 5.2 : 2.6) * clamp(s === lo ? pw * 0.7 : pw * 0.4, 0.4, 1.4); s.sv.x += N.x * g; s.sv.z += N.z * g; s.nut = heavy ? 0.1 : 0.045; if (s.lookV !== undefined) s.lookV += s.dir * (heavy ? 26 : 9) * clamp(pw, 0.5, 1.6); s.shV = Math.max(s.shV || 0, this.cur[s.side][SHIELD] > 0 ? 1 : 0); }
    for (const [s, part, d] of [[A, e.pa, e.da], [B, e.pb, e.db]]) { if (!part || !(d > 0)) continue; this.partPos(s.side, part, P3); fx.sprite('flare', P3, { size: heavy ? 1.0 : 0.8, life: 0.13, color: PALETTE[part.def.el].mid, grow: 0.3, alpha: 0.45 }); if (heavy && s === big && this.HIT[part.id] && this.time >= (this.quiet || 0)) { const x = this.ctx; x.side = s.side; x.me = s; x.foe = this.S[1 - s.side]; x.p.copy(s.pos); x.q.copy(x.foe.pos); x.color = s.color; x.foeColor = x.foe.color; x.part = part; x.tier = part.tier; x.power = pw; x.match = this.match; try { this.SIG[this.HIT[part.id]]?.(fx, x); } catch (er) { console.warn(er); } } }
    this._contact(e); N.set(e.nx, 0, e.ny); T.set(-e.ny, 0, e.nx);
    const busy = now - this.lastSpark < 0.15 / 1; this.lastSpark = now; const m = busy ? 0.45 : 1, axis = this._screenAngle(p, T);
    if (!heavy) {
      fx.star(p, { size: 0.62 + 0.34 * pw, color: bc.core, life: 0.045, rays: 7, axis });
      this._fan(p, A, da, (9 + 7 * pw) * m, pw, 30, sparkColors(ca)); this._fan(p, B, db, (9 + 7 * pw) * m, pw, 30, sparkColors(cb)); if (!busy) fx.sparks({ p, dir: UP, cone: 55, up: 0.5, n: 6, speed: [4, 13], colors: HOTS });
      fx.light(p, { color: bc.mid, r: 4.2 + pw, k: 1.5, life: 0.2 }); fx.wave(p, { k: 0.28 + 0.12 * pw, r: 2.6 + pw }); fx.stop(0.033 + 0.012 * pw); fx.shake(0.05 * pw, 0.12); this.arena.hit(0.12 * pw);
      if (pw > 0.9) for (let i = 0; i < 2; i++) fx.gust(p, { side: i, a0: Math.atan2(T.z, T.x) + i * Math.PI + fx.R() * 0.4, sweep: 0.9 * (i ? db : da), r0: 0.55, r1: 1.5 + pw * 0.4, h1: 0.4, width: 0.045, sec: 0.09, life: 0.16 });
      this.punch = Math.max(this.punch, 0.018 * pw); return;
    }
    // ĐÒN NẶNG: khung sáng → bóng tối giữ hình → lưỡi liềm và tia bung trong nhịp chậm → khói, than hồng
    const huge = pw > 1.95; fx.stop(huge ? 0.13 : 0.095); fx.slow(0.32, huge ? 0.46 : 0.32); let imp = false; if (huge) imp = fx.flash('black', bc.mid, { p }); if (!imp) fx.flash('soft', bc.mid);
    fx.aberr(0.0025 + 0.001 * pw, 0.14); fx.radial(0.4 + 0.15 * pw, 0.2, p); fx.shake(0.2 + 0.1 * pw, 0.32); this.punch = 0.2 + (huge ? 0.06 : 0); this.kick.copy(N).multiplyScalar((big === A ? 1 : -1) * 0.5); this.arena.hit(0.8); this.arena.dip(0.05 * pw); this.arena.hop(0.1 * pw);
    fx.star(p, { size: 1.15 + 0.42 * pw, color: bc.mid, life: 0.07, rays: 9, axis }); 
    this._fan(p, A, da, 30 * m, pw * 1.25, 26, sparkColors(ca)); this._fan(p, B, db, 30 * m, pw * 1.25, 26, sparkColors(cb)); fx.sparks({ p, dir: UP, cone: 62, up: 0.35, n: 26, speed: [5, 24], colors: HOTS, life: [0.2, 0.6], size: 0.055 });
    fx.light(p, { color: bc.mid, r: 5.5, k: 1.5, life: 0.3 }); fx.wave(p, { k: 1, r: 7.5 }); fx.ring(p, { boom: 1, r0: 0.62, r1: 4.2, width: 0.3, color: bc.mid, life: 0.26, broken: 0.85, delay: 0.02 });
    const a0 = Math.atan2(T.z, T.x); for (let i = 0, n = 4; i < n; i++) fx.gust(p, { side: i % 2, a0: a0 + i / n * TAU + fx.R() * 0.6, sweep: (0.9 + fx.R() * 0.9) * (i % 2 ? db : da), r0: 0.7 + fx.R() * 0.3, r1: 2.1 + fx.R() * 1.3 + 0.4 * pw, h0: 0, h1: 0.2 + fx.R() * 1.3, width: 0.05 + fx.R() * 0.05, sec: 0.1 + fx.R() * 0.05, life: 0.2 + fx.R() * 0.12, delay: i * 0.008 });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + fx.R(); D.set(Math.cos(a) * 3.2, 0.5, Math.sin(a) * 3.2); fx.sprite('smoke', p, { vel: D, size: 0.36, life: 0.5, color: DUST, alpha: 0.2, grow: 1.4, drag: 2.8, delay: 0.04 }); }
    fx.sparks({ p, dir: UP, cone: 75, up: 0.5, n: 16, speed: [1.5, 6], life: [0.6, 1.1], drag: 1.8, gravity: 4, size: 0.035, colors: EMBER, stretch: 0.6, delay: 0.05 });
  }
  _screenAngle(p, dir) { const c = this.cam3; P2.copy(p).project(c); P3.copy(p).addScaledVector(dir, 0.5).project(c); return Math.atan2((P3.y - P2.y), (P3.x - P2.x) * c.aspect); }
  on_grind(e) { const c = this._contact(e); (this.gp ||= new V3()).copy(c); N.set(this.S[1].pos.x - this.S[0].pos.x, 0, this.S[1].pos.z - this.S[0].pos.z).normalize(); (this.gt ||= new V3()).set(-N.z, 0, N.x); for (const s of this.S) s.grind = 0.24; this.grindN++; this.fx.star(c, { size: 0.45, color: '#ffe2a8', life: 0.06, rays: 5 }); this.fx.light(c, { color: '#ffb45a', r: 2.8, k: 0.8, life: 0.16 }); }
  _grindTick(sdt) {
    const fx = this.fx; this.ge = (this.ge || 0) + sdt * 85; const n = Math.floor(this.ge); this.gp.addVectors(this.S[0].pos, this.S[1].pos).multiplyScalar(0.5); if (n < 1) return; this.ge -= n; const a = Math.sign(this.cur[0][OM]) || 1, b = -(Math.sign(this.cur[1][OM]) || 1);
    D.copy(this.gt).multiplyScalar(a); D.y = 0.18; fx.sparks({ p: this.gp, dir: D, cone: 9, up: 0.1, n: Math.ceil(n / 2), speed: [8, 20], colors: HOTS, size: 0.036, life: [0.1, 0.26], spread: 0.08 }); D.copy(this.gt).multiplyScalar(b); D.y = 0.18; fx.sparks({ p: this.gp, dir: D, cone: 9, up: 0.1, n: Math.ceil(n / 2), speed: [8, 20], colors: HOTS, size: 0.036, life: [0.1, 0.26], spread: 0.08 });
    this.gs = (this.gs || 0) - sdt; if (this.gs <= 0) { this.gs = 0.083; fx.star(this.gp, { size: 0.32 + fx.R() * 0.2, color: '#ffd890', life: 0.07, rays: 5 }); }
  }
  on_dmg(e, s) { const fx = this.fx; if (this.near && e.part?.slot === 'ring' && e.n > 1) { const o = this.S[1 - e.side]; if (o && !o.gone && this.time - (o.secT || -9) > 0.12) { o.secT = this.time; this.partPos(o.side, e.part, P2); fx.sprite('glow', P2, { size: 1.5, life: 0.26, color: PALETTE[e.part.def?.el]?.mid || o.color.mid, grow: 0.3, add: 0.9 }); } } if (e.dot === 2) { for (let i = 0; i < 3; i++) { const a = fx.R() * TAU; P.set(s.pos.x + Math.cos(a) * 0.8, s.pos.y + 0.1, s.pos.z + Math.sin(a) * 0.8); fx.sprite('glow', P, { vel: D.set(Math.cos(a) * 0.6, 1.6 + fx.R(), Math.sin(a) * 0.6), size: 0.2 + 0.12 * fx.R(), life: 0.6, color: '#8fe03a', grow: 0.8, delay: i * 0.05 }); } return; } if (e.dot) { P.copy(s.pos); D.set(0, 2.4, 0); fx.sprite('flame', P, { vel: D, size: 0.62, life: 0.4, color: '#ff5a18' }); return; } if (e.sh > 0) s.shV = 1; if (e.crit) { P.copy(s.pos); P.y += 0.3; fx.cross(P, { size: 2.6, life: 0.16, width: 0.07, color: '#fff2b0', rot: 0.6 }); fx.shake(0.12, 0.16); } }
  on_burn(e, s) { const fx = this.fx, n = Math.min(5, 1 + e.n * 0.6); for (let i = 0; i < n; i++) { const a = fx.R() * TAU; P.set(s.pos.x + Math.cos(a) * 0.98, s.pos.y, s.pos.z + Math.sin(a) * 0.98); fx.sprite('flame', P, { vel: D.set(Math.cos(a), 2.2, Math.sin(a)), size: 0.38, life: 0.4, color: '#ff7a1f', delay: i * 0.02 }); } }
  on_poison(e, s) { const fx = this.fx, n = Math.min(6, 2 + e.n * 0.5); for (let i = 0; i < n; i++) { const a = fx.R() * TAU; P.set(s.pos.x + Math.cos(a) * 0.95, s.pos.y + 0.05, s.pos.z + Math.sin(a) * 0.95); fx.sprite('glow', P, { vel: D.set(Math.cos(a) * 1.4, 1.4, Math.sin(a) * 1.4), size: 0.22, life: 0.5, color: i % 2 ? '#b8ff4a' : '#5fae1e', grow: 0.9, delay: i * 0.03 }); } }
  // Đóng băng: vỏ băng khép lại quanh đúng part đó, tan băng thì nứt ra.
  on_freeze(e, s) { const fx = this.fx; this.partPos(e.side, e.part, P2); fx.star(P2, { size: 0.8, color: '#e6fbff', life: 0.12, rays: 6 }); fx.ring(P2, { r0: 0.9, r1: 0.3, width: 0.12, color: '#bdf3ff', life: 0.22, normal: UP }); fx.chips({ p: P2, n: 7, kind: 'shard', color: ['#d8fbff', '#8fdcff'], speed: [1, 3], size: 0.17, life: 0.9, up: 0.5 }); for (let i = 0; i < 4; i++) fx.sprite('puff', P2, { vel: D.set(fx.R() - 0.5, 0.5, fx.R() - 0.5), size: 0.5, life: 0.7, color: '#c9f4ff', alpha: 0.35, grow: 1 }); fx.light(P2, { color: '#8fe6ff', r: 3, k: 1.3, life: 0.3 }); }
  on_thaw(e, s) { this.partPos(e.side, e.part, P2); this.fx.chips({ p: P2, n: 9, kind: 'shard', color: ['#eafdff', '#a9ecff'], speed: [3, 7], size: 0.13, life: 0.7 }); }
  // Tuyệt kỹ: dựng khoảnh khắc riêng, đủ hoành tráng nhưng không quá 0,5 giây và không lặp trong 1,2 giây.
  on_combo(e, s, f) {
    if (this.time - (s.kbT ?? -9) < 1.2) return; s.kbT = this.time; e.shown = true; const fx = this.fx, c = s.color, fn = this.SIG[e.id] || this.SIG['combo-burst']; if (fn) { fx.sig = e.id; try { fn(fx, this.ctx); } finally { fx.sig = ''; } fx.slow(0.45, 0.2); return; }
    P.copy(s.pos); fx.slow(0.45, 0.22); fx.ring(P, { r0: 0.6, r1: 4.6, width: 0.3, color: '#ffe27a', life: 0.42, broken: 0.35 }); fx.ring(P, { r0: 0.4, r1: 2.6, width: 0.16, color: c.core, life: 0.3, normal: s.axis }); fx.star(P, { size: 1.9, color: '#fff3c4', life: 0.16, rays: 10 }); fx.sparks({ p: P, dir: UP, cone: 85, n: 34, speed: [6, 18], colors: ['#ffffff', '#ffe27a', '#ff9a1f'], life: [0.2, 0.5] });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + s.ang; P2.set(P.x + Math.cos(a) * 1.1, P.y, P.z + Math.sin(a) * 1.1); fx.beam(P2, P3.set(P2.x, P2.y + 2.6, P2.z), { color: '#ffd65a', width: 0.12, life: 0.34, delay: i * 0.025 }); } fx.light(P, { color: '#ffd65a', r: 7, k: 2.2, life: 0.35 }); fx.shake(0.2, 0.25); fx.radial(0.35, 0.2, f.pos);
  }
  on_double(e, s, f) { const fx = this.fx; P.copy(f.pos); const a = fx.R() * TAU; for (const q of [-1, 1]) { D.set(Math.cos(a + q * 0.5), 0.12, Math.sin(a + q * 0.5)); P2.copy(P).addScaledVector(D, -1.5); P3.copy(P).addScaledVector(D, 1.5); fx.beam(P2, P3, { color: q > 0 ? '#ffffff' : s.color.core, width: 0.13, life: 0.2, delay: q > 0 ? 0.05 : 0 }); } fx.star(P, { size: 1.1, color: s.color.core, life: 0.13, rays: 6 }); fx.sparks({ p: P, n: 14, speed: [8, 18], colors: ['#ffffff', s.color.hex], life: [0.12, 0.3] }); }
  on_edge(e, s) { const fx = this.fx; P.copy(s.pos); fx.ring(P, { r0: 0.8, r1: 5, width: 0.26, color: '#7dffb0', life: 0.5, broken: 0.3 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P2.set(P.x + Math.cos(a) * 1.2, P.y, P.z + Math.sin(a) * 1.2); fx.sprite('glow', P2, { vel: D.set(0, 4, 0), size: 0.34, life: 0.6, color: '#7dffb0', delay: i * 0.03 }); } fx.shake(0.15, 0.2); }
  on_partbreak(e, s) { const fx = this.fx; this.partPos(e.side, e.part, P2); fx.stop(0.07); fx.chips({ p: P2, n: 16, kind: 'plate', color: ['#cfd8e4', '#5a6474', '#2a313d'], speed: [4, 11], size: 0.2, life: 1.4 }); fx.star(P2, { size: 1.2, color: '#fff0d0', life: 0.12, rays: 8 }); fx.shake(0.28, 0.3); }
  on_shield(e, s) { s.shV = 0.8; if (e.n > s.spec.level * 4 + 6) { P.copy(s.pos); this.fx.ring(P, { r0: 1.85, r1: 1.29, width: 0.1, color: s.color.core, life: 0.25, normal: UP }); } }
  /** Ba hình dạy tam giác, mỗi lúc một hình. */
  _les(k) { if (this.lesK !== k && this.time - (this.lesT ?? -9) < 1.1) return 0; this.lesK = k; this.lesT = this.time; return 1; }
  /** Món Công hất lửa và độc trên mình sang địch: ngọn lửa bị thổi bật ra, bay cả sang bên kia. */
  on_douse(e, s) { if (!this._les('douse')) return; const fx = this.fx, o = this.S[1 - e.side], n = Math.min(12, 4 + e.n); D.subVectors(o.pos, s.pos); const d = Math.max(0.6, D.length()); D.y = 0; D.normalize(); T.set(-D.z, 0, D.x); const x = D.x, z = D.z, tx = T.x, tz = T.z; for (let i = 0; i < n; i++) { const w = fx.R() - 0.5, v = d / 0.26; P.set(s.pos.x + x * 0.7 + tx * w * 1.6, s.pos.y + 0.15 + fx.R() * 0.4, s.pos.z + z * 0.7 + tz * w * 1.6); fx.sprite('flame', P, { vel: D.set(x * v, 1.2 + fx.R(), z * v), size: 0.5, life: 0.34, color: i % 3 ? '#ff7a1f' : '#b8ff4a', drag: 0.6, delay: i * 0.012 }); } for (let i = 0; i < 4; i++) { const a = fx.R() * TAU; fx.sprite('smoke', s.pos, { vel: D.set(Math.cos(a) * 1.6, 1.6, Math.sin(a) * 1.6), size: 0.5, life: 0.6, color: '#cfd6de', alpha: 0.3, grow: 1.2 }); } fx.gust(s.pos, { a0: Math.atan2(z, x) - 0.7, sweep: 1.4, r0: 1.0, r1: 2.4, h0: 0, h1: 0.5, width: 0.09, sec: 0.12, life: 0.24 }); }
  /** Món Công nện vào Giáp: khiên bật sáng, món đó nẩy tia rồi khựng. */
  on_jam(e, s) { if (!this._les('jam')) return; const fx = this.fx, o = this.S[1 - e.side]; o.shV = 1; this.partPos(s.side, e.part, P); fx.sprite('flare', P, { size: 1.1, life: 0.2, color: '#ffd77a', add: 1 }); fx.sparks({ p: P, dir: UP, cone: 70, up: 0.4, n: 10, speed: [2, 7], colors: HOTS, life: [0.15, 0.4], size: 0.045 }); fx.ring(o.pos, { boom: 1, r0: 1.1, r1: 1.7, width: 0.12, color: '#ffd77a', life: 0.22, normal: UP }); }
  /** Lửa độc làm Giáp chảy: giọt vàng nhỏ xuống sân. */
  on_melt(e, s) { if (!this._les('melt')) return; const fx = this.fx, n = Math.min(9, 4 + e.n * 0.5); fx.ring(s.pos, { boom: 1, r0: 1.35, r1: 1.0, width: 0.2, color: '#ff9a2a', life: 0.4, normal: UP }); fx.sprite('glow', s.pos, { size: 2.6, life: 0.35, color: '#ff9a2a', add: 0.8, alpha: 0.5 }); for (let i = 0; i < n; i++) { const a = fx.R() * TAU; P.set(s.pos.x + Math.cos(a), s.pos.y + 0.3, s.pos.z + Math.sin(a)); fx.sprite('glow', P, { vel: D.set(Math.cos(a) * 0.8, -1.6, Math.sin(a) * 0.8), size: 0.34, life: 0.5, color: i % 2 ? '#ffc93c' : '#ff8a2a', grow: -0.2, delay: i * 0.03 }); } }
  on_shieldbreak(e, s) { this.fx.chips({ p: s.pos, n: 12, kind: 'shell', color: [s.color.mid.getStyle(), '#e9f4ff'], speed: [3, 8], size: 0.17, life: 0.9 }); this.fx.ring(s.pos, { r0: 1.11, r1: 2.95, width: 0.16, color: s.color.core, life: 0.26, normal: UP, broken: 0.6 }); }
  on_notch(e, s) { const fx = this.fx; P.copy(s.pos); fx.chips({ p: P, n: 9, kind: 'chip', color: ['#cfd8e4', s.color.hex, '#7a8596'], speed: [4, 9], size: 0.13, life: 1.4 }); fx.chips({ p: P, n: 4, kind: 'splinter', color: '#eef3f9', speed: [5, 10], size: 0.12 }); fx.ring(P, { r0: 1.11, r1: 3.32, width: 0.2, color: '#ff5b4a', life: 0.3, normal: UP }); fx.cross(P, { size: 3.4, life: 0.2, width: 0.08, color: '#ffd0c4', rot: 0.4 }); fx.shake(0.18, 0.24); fx.aberr(0.008, 0.18); fx.slow(0.45, 0.16); this.punch = Math.max(this.punch, 0.06); }
  on_drain(e, s, f) {
    if (e.n < 0.45 || this.time - (this.dr || 0) < 0.16) return; this.dr = this.time; const fx = this.fx, n = Math.min(4, 1 + Math.floor(e.n)); for (let i = 0; i < n; i++) { const a = fx.R() * TAU; P.set(s.pos.x + Math.cos(a) * 0.9, s.pos.y, s.pos.z + Math.sin(a) * 0.9); P2.copy(f.pos); fx.bolt(P, P2, { color: '#c04bff', width: 0.035, life: 0.18, branches: 0, jitter: 0.28, delay: i * 0.03 }); D.copy(f.pos).sub(P).multiplyScalar(2.6); fx.sprite('glow', P, { vel: D, size: 0.2, life: 0.36, color: '#e58bff', drag: 0, grow: -0.3, delay: i * 0.03 }); }
  }
  on_repair(e, s) { if (e.n < 2) return; const fx = this.fx; for (let i = 0; i < 4; i++) { const a = fx.R() * TAU; P.set(s.pos.x + Math.cos(a) * 1.11, s.pos.y - 0.3, s.pos.z + Math.sin(a) * 1.11); fx.sprite('glow', P, { vel: D.set(0, 1.8, 0), size: 0.14, life: 0.6, color: '#7dffb0', delay: i * 0.05 }); } }
  on_spin(e, s) { if (e.n < 3) return; P.copy(s.tip); P.y += 0.1; for (let i = 0; i < 2; i++) this.fx.gust(P, { a0: s.ang + i * Math.PI, sweep: 1.5 * s.dir, r0: 1.0, r1: 1.5, h0: 0.3, h1: 0.7, width: 0.05, sec: 0.14, life: 0.18 }); }
  on_stun(e, s) { P.copy(s.pos); this.fx.ring(P, { r0: 0.62, r1: 2.09, width: 0.12, color: '#ffe27a', life: 0.3, normal: UP }); }
  on_lift(e, s) { const fx = this.fx; P.copy(s.tip); P.y += 0.1; fx.ring(P, { r0: 0.49, r1: 3.2, width: 0.24, color: '#e6fff6', life: 0.3 }); for (let i = 0; i < 2; i++) fx.crescent(s.pos, { r: 1, r1: 1.5, a0: i * Math.PI + 0.4, sweep: 2.2, color: '#d8fff0', life: 0.34, width: 0.2, tilt: 0.7 }); fx.wave(P, { k: 0.5, r: 3 }); }
  on_land(e, s) { if (this.fight0 < 0.02) return; const v = clamp(e.v, 0.8, 4), fx = this.fx; s.lastX = undefined; this._touch(s, v); s.sv.x += (fx.R() - 0.5) * 3; s.sv.z += (fx.R() - 0.5) * 3; if (v >= 2.6) { fx.toWorld(e.x, e.y, 0, P); fx.stop(0.07); fx.shake(0.34, 0.35); this.arena.dip(0.09); this.arena.hop(0.22); fx.floor('crack', P, { r: 2.6, color: s.color.mid, life: 2.4 }); fx.light(P, { color: s.color.mid, r: 8, k: 2, life: 0.4 }); fx.chips({ p: P, n: 9, kind: 'plate', color: ['#2a6a9c', '#1b4c74', '#6fa9cf'], dir: UP, cone: 55, speed: [4, 9], size: 0.16 }); fx.radial(0.6, 0.25, P); this.punch = 0.1; } }
  on_push(e, s) { if (e.v < 1.2) return; const fx = this.fx, a = e.a; P.copy(s.pos); fx.crescent(P, { r: 0.9, r1: 2.0, a0: a - 0.95, sweep: 1.9, color: '#f2fbff', life: 0.24, width: 0.26 }); D.set(-Math.cos(a), 0.2, -Math.sin(a)); for (let i = 0; i < 4; i++) fx.sprite('puff', s.tip, { vel: D.set(-Math.cos(a) * (2 + i) + (fx.R() - 0.5) * 2, 0.5, -Math.sin(a) * (2 + i) + (fx.R() - 0.5) * 2), size: 0.3, life: 0.45, color: DUST, alpha: 0.25, grow: 1.5 }); }
  on_wall(e, s) {
    const fx = this.fx, v = clamp(e.v / 2.5, 0.3, 2); P.set(e.x * 1.1 * W, s.pos.y, e.y * 1.1 * W); const sg = -(Math.sign(this.cur[s.side][OM]) || 1); T.set(-e.y * sg, 0.1, e.x * sg); D.copy(T); D.x -= e.x * 0.5; D.z -= e.y * 0.5; fx.sparks({ p: P, dir: D, cone: 26, n: 10 + 14 * v, speed: [6, 12 + 7 * v], colors: HOTS, up: 0.2 }); fx.star(P, { size: 0.5 + 0.4 * v, color: '#ffe6b8', life: 0.08, rays: 6 });
    fx.light(P, { color: '#ffcf8a', r: 3.4 + v, k: 1.2, life: 0.2 }); fx.shake(0.07 + 0.09 * v, 0.18); this.arena.hit(0.35 * v); s.sv.x -= e.x * 3 * v; s.sv.z -= e.y * 3 * v; s.nut = 0.06; this.arena.hop(0.06 * v); if (v > 1) { fx.stop(0.04); fx.ring(P, { r0: 0.37, r1: 2.46, width: 0.18, color: '#fff0d0', life: 0.24, normal: N.set(e.x, 0.2, e.y) }); fx.chips({ p: P, n: 5, kind: 'shard', color: '#7fc4ea', dir: D, cone: 50, speed: [3, 7], size: 0.12 }); }
  }
  on_rail(e, s) { const fx = this.fx, a = Math.atan2(s.pos.z, s.pos.x); P.set(Math.cos(a) * 0.935 * W, bowlY(0.935) * W + 0.15, Math.sin(a) * 0.935 * W); fx.stop(0.04); fx.star(P, { size: 1.0, color: '#ffe09a', life: 0.12, rays: 8 }); fx.sparks({ p: P, dir: UP, cone: 60, n: 18, speed: [6, 16], colors: HOTS, size: 0.07 }); fx.light(P, { color: '#ffb45a', r: 4, k: 1.6, life: 0.22 }); fx.aberr(0.004, 0.3); if (this.time - this.lastRail > 4 && !this.shot) { this.lastRail = this.time; this.cam({ shot: 'follow', side: s.side, dur: 0.5, dist: 13, pitch: 34, fov: 6, ease: 0.8, soft: 1 }); } }
  on_dash(e, s) { P.copy(s.pos); const fx = this.fx; D.copy(s.vel); D.y = 0; if (D.lengthSq() > 0.1) { D.normalize(); fx.ring(P, { r0: 0.49, r1: 2.34, width: 0.16, color: s.color.core, life: 0.24, normal: D }); } fx.sprite('flare', P, { size: 1, life: 0.12, color: s.color.core }); }
  on_evade(e, s) { const fx = this.fx; for (let i = 0; i < 2; i++) fx.gust(s.pos, { a0: fx.R() * TAU, sweep: 1.2 * s.dir, r0: 1.0, r1: 1.7, h0: 0, h1: 0.3, width: 0.05, sec: 0.09, life: 0.16, delay: i * 0.03 }); }
  on_block(e, s) { const fx = this.fx; s.shV = 1; P.copy(s.pos); P.y += 0.2; fx.ring(P, { r0: 1.23, r1: 2.09, width: 0.2, color: '#ffffff', life: 0.22, normal: UP }); fx.star(P, { size: 0.8, color: '#e8f4ff', life: 0.1, rays: 6 }); }
  on_use(e, s) { this.partPos(e.side, e.part, P); this.fx.sprite('flare', P, { size: 0.7, life: 0.16, color: PALETTE[e.part?.def?.el]?.core || s.color.core, grow: 0.3 }); }
  /** Bẻ gãy chiêu của địch: vòng sáng vỡ quanh nó. */
  on_counter(e, s, f) { const fx = this.fx; fx.stop(0.1); fx.star(f.pos, { size: 2.8, color: '#eafff3', life: 0.2, rays: 12 }); fx.ring(f.pos, { r0: 2.6, r1: 0.5, width: 0.3, color: '#ff4b36', life: 0.25, broken: 0.6 }); fx.ring(f.pos, { r0: 0.6, r1: 4.6, width: 0.3, color: '#7dffb0', life: 0.45 }); fx.chips({ p: f.pos, n: 12, kind: 'shard', color: ['#ff7a5a', '#7dffb0'], speed: [4, 9], size: 0.2 }); fx.shake(0.35, 0.3); }
  /** Phóng căng dây: tiếng nổ dưới mũi, một vòng sáng lan trên sàn. */
  on_cord(e, s) { const fx = this.fx; P.copy(s.tip); P.y += 0.06; fx.ring(P, { r0: 0.6, r1: 7, width: 0.34, color: '#ffe27a', life: 0.55 }); fx.ring(P, { r0: 0.4, r1: 4.2, width: 0.18, color: s.color.core, life: 0.4, broken: 0.4 }); fx.star(s.pos, { size: 2, color: '#fff3c4', life: 0.18, rays: 10 }); fx.sparks({ p: P, dir: UP, cone: 85, n: 40, speed: [7, 20], colors: ['#ffffff', '#ffe27a', '#ff9a1f'], life: [0.2, 0.6] }); fx.light(P, { color: '#ffd65a', r: 8, k: 2.2, life: 0.35 }); fx.wave(P, { k: 0.8, r: 7 }); fx.shake(0.3, 0.3); this.arena.hop(0.2); this.punch = 0.08; }
  on_molt(e, s) { this.fx.chips({ p: s.pos, n: 14, kind: 'shell', color: ['#a88a5c', '#6e5a3a'], speed: [3, 7], size: 0.2, life: 1.6 }); this.fx.ring(s.pos, { r0: 0.98, r1: 3.2, color: '#fff2c4', life: 0.35, normal: UP }); }
  on_stance(e, s, f) { const fx = this.fx; fx.beam(P.copy(s.pos), P2.copy(f.pos), { color: s.color.core, width: 0.16, life: 0.2 }); fx.star(f.pos, { size: 1.1, color: s.color.core, life: 0.14, rays: 7 }); fx.shake(0.12, 0.2); }
  on_low(e, s) { P.copy(s.pos); this.fx.ring(P, { r0: 1.97, r1: 1.23, width: 0.08, color: '#ff6a5a', life: 0.5, normal: UP }); }
  on_fx(e, s) { const fn = this.SIG[e.name]; if (!e.hero) { this.partPos(e.side, e.part, P); this.fx.g = 1; this.fx.sprite('flare', P, { size: 0.42, life: 0.14, color: PALETTE[e.part?.def?.el]?.core || s.color.core, grow: 0.2, alpha: 0.7 }); } else if (fn) { this.fx.sig = e.name; try { fn(this.fx, this.ctx); } finally { this.fx.sig = ''; } } else { this.partPos(e.side, e.part, P); const c = PALETTE[e.part?.def?.el] || s.color; this.fx.star(P, { size: 0.6, color: c.core, life: 0.12, rays: 6 }); this.fx.sparks({ p: P, n: 8, speed: [3, 9], colors: sparkColors(c) }); } }
  on_shot(e, s, f) { const fn = this.SIG['shot-' + e.kind] || this.SIG.shot; if (fn) return fn(this.fx, this.ctx); const c = PALETTE[e.el] || s.color; P.copy(s.pos); P.y += 0.35; D.copy(f.pos).sub(P).divideScalar(e.t); this.fx.sprite('glow', P, { vel: D, size: 0.42, life: e.t, color: c.mid, drag: 0, grow: 0 }); this.fx.sprite('flare', P, { size: 0.6, life: 0.1, color: c.core }); }
  on_shothit(e, s, f) { const fn = this.SIG['hit-' + e.kind] || this.SIG.shothit; if (fn) return fn(this.fx, this.ctx); const c = s.color; this.fx.star(f.pos, { size: 0.8, color: c.core, life: 0.11, rays: 7 }); this.fx.sparks({ p: f.pos, n: 14, speed: [5, 14], colors: HOTS }); this.fx.light(f.pos, { color: c.mid, r: 3.5, k: 1.2 }); }
  on_bolt(e, s, f) { if (this.SIG.bolt) return this.SIG.bolt(this.fx, this.ctx); const fx = this.fx; P.copy(f.pos); P2.copy(P); P2.y += 11; P2.x += 2; fx.bolt(P2, P, { width: 0.16, life: 0.26, branches: 5, jitter: 0.2 }); fx.star(P, { size: 1.4, color: '#dff6ff', life: 0.14, rays: 8 }); fx.light(P, { color: '#6fc8ff', r: 8, k: 2.4, life: 0.3 }); fx.sparks({ p: P, n: 26, speed: [6, 18], colors: ['#ffffff', '#8fdcff', '#1c4ad0'] }); fx.shake(0.18, 0.2); fx.wave(P, { k: 0.6, r: 4 }); }
  // Dự phòng khi chưa có linh thú: vẫn phải ra một chiêu cuối đọc được.
  on_ult(e, s, f, own) { if (own) return; const fx = this.fx, c = s.color; fx.stop(0.12); fx.dim(0.75, 0.9); fx.flash('black', c.mid, { p: s.pos }); fx.cam({ shot: 'low', side: e.side, dur: 0.9, dist: 9, pitch: 20 }); P.copy(s.tip); fx.floor('rune', P, { r: 3.2, color: c.mid, life: 1.4 }); fx.ring(P, { r0: 0.62, r1: 4.92, color: c.core, life: 0.5, broken: 0.4 }); P2.copy(P); P2.y += 9; fx.beam(P, P2, { color: c.mid, width: 0.7, life: 0.6 }); fx.slow(0.35, 0.6); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; P2.set(P.x + Math.cos(a) * 1.4, P.y, P.z + Math.sin(a) * 1.4); fx.sprite(c.el === 'lua' ? 'flame' : 'glow', P2, { vel: D.set(-Math.sin(a) * 2, 4, Math.cos(a) * 2), size: 0.6, life: 0.7, color: c.mid, delay: i * 0.03 }); } }
  on_ulthit(e, s, f, own) { if (own) return; const fx = this.fx, c = s.color, p = P3.copy(f.pos), last = !!e.last; fx.stop(last ? 0.13 : 0.03); if (last) { fx.slow(0.25, 0.4); fx.impact(c.mid, p); fx.shake(0.45, 0.4); fx.aberr(0.014, 0.25); fx.radial(0.8, 0.3, p); this.punch = 0.16; this.arena.dip(0.1); this.arena.hop(0.25); this.arena.hit(1); fx.floor(c.el === 'lua' ? 'fire' : c.el === 'dat' ? 'crack' : 'scorch', p, { r: 3.4, color: c.mid, life: 2.2 }); } fx.star(p, { size: last ? 2.6 : 1.2, color: c.core, life: 0.18, rays: 9 }); fx.sparks({ p, n: last ? 60 : 18, dir: UP, cone: 80, speed: [6, 24], colors: sparkColors(c), life: [0.2, 0.55], size: 0.06 }); fx.ring(p, { r0: 0.5, r1: last ? 6 : 2.6, width: 0.3, broken: 0.6, color: c.core, life: 0.4 }); fx.light(p, { color: c.mid, r: last ? 11 : 5, k: 2.6, life: 0.5 }); fx.wave(p, { k: 1, r: last ? 8 : 4 }); }
  on_meteor(e, s, f, own) { if (own) return; const fx = this.fx; fx.dim(0.5, e.t); fx.floor('rune', f.pos, { r: 2.4, color: s.color.mid, life: e.t }); P.copy(f.pos); P.y += 16; D.set(0, -16 / e.t, 0); fx.sprite('glow', P, { vel: D, size: 1.6, life: e.t, color: s.color.mid, drag: 0 }); }
  on_clones(e, s, f, own) { if (own) return; this.fx.ring(s.pos, { r0: 0.74, r1: 3.69, color: s.color.mid, life: 0.5, normal: UP }); }
  on_clonehit(e, s, f, own) { if (own) return; const fx = this.fx; P.copy(f.pos); const a = e.i * TAU / 3 + this.time; P2.set(P.x + Math.cos(a) * 3, P.y + 0.3, P.z + Math.sin(a) * 3); fx.beam(P2, P, { color: s.color.mid, width: 0.22, life: 0.18 }); fx.star(P, { size: 0.9, color: s.color.core, life: 0.1, rays: 6 }); }
  on_wallbreak(e, _s, _f, own) { this.br = { a: e.a, hw: e.hw, k: 0, on: true }; if (own) return; const fx = this.fx; P.set(Math.cos(e.a) * 1.14 * W, 2.4, Math.sin(e.a) * 1.14 * W); D.set(Math.cos(e.a), 0.5, Math.sin(e.a)); fx.chips({ p: P, n: 20, kind: 'plate', color: ['#1f6a9c', '#0d3f66', '#7cc0e6'], dir: D, cone: 45, speed: [5, 12], size: 0.4, life: 1.8 }); fx.shake(0.4, 0.4); fx.light(P, { color: '#ffffff', r: 8, k: 2, life: 0.3 }); }
  on_wallfix() { if (this.br) this.br.on = false; }
  on_ko(e) { this._ko(e); }

  // ───── KẾT LIỄU
  _ko(e) {
    if (e.how === 'time' && this.match?.nofall) e = { ...e, how: 'spin' }; // giải nhỏ hết giờ: con yếu hơn lảo đảo rồi gục, nhìn là biết ai thua
    if (this.koE) return; this.koE = e; this.beast?.reset?.(); fxClean(this.fx); this.phase = 'ko'; this.pt = 0; this.fatal = 0; const s = this.S[e.side], w = this.S[1 - e.side], fx = this.fx, c = this.cur[e.side]; s.gone = true; this._cut(s); s.shield.visible = false; this.how = e.how; this.koP = s.pos.clone(); this.winP = w.pos.clone(); this.shot = null; this.q.length = this.qh = 0;
    const kc = w.color; this.kind = endOf(e); fx.flashAt[2] = -9; fx.flashAt[0] = -9; fx.lastImpact = -9;
    if (e.how === 'burst' && (this.kind === 'burn' || this.kind === 'poison' || this.kind === 'ram')) this._crush(s, w);
    else if (e.how === 'burst') {
      fx.impact(kc.mid, s.pos); fx.stop(0.16); fx.slow(0.24, 0.85); fx.aberr(0.016, 0.35); fx.shake(0.5, 0.5); fx.radial(0.9, 0.35, s.pos); this.arena.dip(0.1); this.arena.hop(0.25); this.arena.hit(1);
      this._burstParts(s, w); if (this.kind === 'cut') this._halve(s, w); P.copy(s.pos); N.copy(s.pos).sub(w.pos); N.y = 0; if (N.lengthSq() < 0.01) N.set(1, 0, 0); N.normalize(); T.set(-N.z, 0, N.x);
      fx.star(P, { size: 2.6, color: '#fff3d0', life: 0.06, rays: 9, axis: this._screenAngle(P, T) }); D.copy(N); D.y = 0.5; fx.sparks({ p: P, dir: D, cone: 70, n: 80, speed: [6, 26], life: [0.25, 0.8], colors: sparkColors(kc), size: 0.055, up: 0.25 }); fx.ring(P, { r0: 0.74, r1: 6.77, width: 0.2, color: kc.mid, life: 0.36, broken: 0.8 }); fx.chips({ p: P, n: 14, kind: 'chip', color: ['#cfd8e4', s.color.hex, '#59657a'], speed: [3, 10], size: 0.12, life: 2.4 }); fx.light(P, { color: kc.mid, r: 10, k: 2.6, life: 0.5 }); fx.wave(P, { k: 1, r: 8 });
      this.cam({ shot: 'side', side: e.side, dur: 1.5, dist: 9.5, pitch: 24, ease: 0.16, at: this.koP });
    } else if (e.how === 'out') {
      fx.stop(0.1); const a = Math.atan2(e.y, e.x); this.outA = a; const b = s.body = this._body(s.group, s.pos, TOP * 0.9); s.body.keep = true; const sp = 7.4; b.v.set(Math.cos(a) * sp, 5.6, Math.sin(a) * sp); b.q.copy(s.group.quaternion); b.ax.set(-Math.sin(a), 0.35, Math.cos(a)).normalize(); b.w = -6.5; b.table = true; s.model.setBlur?.(0); this.glass = false; fx.radial(0.7, 0.3, s.pos); fx.shake(0.35, 0.3);
      this.cam({ shot: 'free', dur: 2.3, ease: 0.1, free: (g) => { const o = this.outA, r = 1.14 * W + 9.5, t = o + 0.32; g.yaw = Math.PI / 2 - t; g.lx = lerp(Math.cos(o) * 1.05 * W, s.pos.x, 0.75); g.lz = lerp(Math.sin(o) * 1.05 * W, s.pos.z, 0.75); g.ly = Math.max(0.5, s.pos.y * 0.8); g.pitch = 0.36; g.dist = this._k() * 9.8; void r; } });
    } else if (e.how === 'spin') { s.fall = fallen(s); s.jam = 0; s.omOver = s.dir * 9; s.blOver = 0; this.cam({ shot: 'side', side: e.side, dur: 2.2, dist: 9, pitch: 24, ease: 0.4 }); }
    else { this.cam({ shot: 'side', side: 1 - e.side, dur: 1.4, dist: 11, pitch: 30, ease: 0.5 }); }
    if (e.how !== 'time') this.onEvent({ k: 'finish', how: e.how, side: e.side });
  }
  /** Cháy thành tro, tan thành vũng, hay bẹp dí: con quay ở nguyên chỗ và biến hình, không văng mảnh. */
  _crush(s, w) {
    const fx = this.fx, k = this.kind, C = { burn: '#ff7a2a', poison: '#8fe03a', ram: '#fff0c8' }[k]; s.visible = false; s.model.setBlur?.(0); s.group.visible = true; s.sq = { k, t: 0, e: 0, sc: s.group.scale.clone(), p: s.group.position.clone(), x0: s.group.position.x, w }; if (k === 'burn' && s.see) this._mats(s); fx.light(s.pos, { color: C, r: 9, k: 2.2, life: 0.6 }); fx.shake(k === 'ram' ? 0.8 : 0.25, 0.4);
    if (k === 'ram') { fx.impact(w.color.mid, s.pos); fx.stop(0.16); fx.radial(0.9, 0.35, s.pos); this.arena.hop(0.35); this.arena.hit(1); fx.star(s.pos, { size: 3, color: '#fff3d0', life: 0.07, rays: 11 }); fx.ring(s.pos, { r0: 0.6, r1: 6, width: 0.3, color: '#ffe0a0', life: 0.4 }); fx.chips({ p: s.pos, n: 12, kind: 'chip', color: ['#cfd8e4', s.color.hex, '#59657a'], speed: [4, 11], size: 0.14, life: 2 }); } else { fx.stop(0.08); fx.slow(0.5, 0.5); fx.ring(s.pos, { r0: 0.5, r1: 3.4, width: 0.25, color: C, life: 0.5, broken: 0.6 }); }
    this.cam({ shot: 'side', side: s.side, dur: 1.6, dist: 7.6, pitch: 24, ease: 0.16, at: this.koP });
  }
  /** Nhớ màu các vật liệu của riêng con vừa cháy để nhuộm đen rồi trả lại. Chỉ quay dị có bản riêng (xem _seen); con quay thường dùng chung vật liệu với xưởng nên không nhuộm. */
  _mats(s) { const M = (s.sq.mats = new Map()); for (const m of s.see.mats) if (m.color) M.set(m, { c: m.color.clone(), e: m.emissive?.clone() }); }
  _char(q, k, hot) { for (const [m, o] of q.mats || []) { m.color.copy(o.c).lerp(CHAR, k * 0.94); if (o.e) m.emissive.copy(o.e).multiplyScalar(1 - k).lerp(GLOW, hot * 0.1); } }
  _crushStep(s, dt) {
    const q = s.sq, fx = this.fx, R = fx.R; if (!q || s.sq.done) return; q.t += dt; q.e -= dt; const t = q.t, g = s.group, floor = fx.floorY(q.p.x, q.p.z) + 0.05; let y = 1, xz = 1;
    if (q.k === 'ram') { y = t < 0.08 ? lerp(1, 0.1, t / 0.08) : 0.1 + 0.14 * Math.exp(-6 * (t - 0.08)) * Math.abs(Math.sin((t - 0.08) * 22)); xz = 1 + 0.42 * (1 - y); if (q.e < 0 && t < 0.4) { q.e = 0.05; const a = R() * TAU; P.set(q.p.x + Math.cos(a), floor + 0.1, q.p.z + Math.sin(a)); fx.sprite('puff', P, { vel: D.set(Math.cos(a) * 4, 0.8, Math.sin(a) * 4), size: 0.6, life: 0.7, color: DUST, alpha: 0.4, grow: 1.6 }); } }
    else if (q.k === 'poison') { const u = smooth(0, 1.15, t); y = lerp(1, 0.04, u); xz = lerp(1, 1.55, u); if (q.e < 0 && t < 1.4) { q.e = 0.03; const a = R() * TAU, r = R() * 1.3 * xz; P.set(q.p.x + Math.cos(a) * r, floor + 0.1 + R() * 0.9 * y, q.p.z + Math.sin(a) * r); fx.sprite(R() < 0.6 ? 'droplet' : 'mist', P, { vel: D.set(Math.cos(a) * 0.7, 1.2 + R() * 1.6, Math.sin(a) * 0.7), size: 0.16 + R() * 0.3, life: 0.7, color: R() < 0.5 ? '#8fe03a' : '#c8ff6a', add: 0.2, grow: 0.3 }); } }
    else { // cháy: đứng nguyên mà đen dần, nứt đỏ, rồi rã ra thành mảnh than; lửa nhỏ và sắc, chỉ liếm quanh mép nên luôn thấy rõ con quay
      this._char(q, smooth(0.04, 0.5, t), t < 0.6 ? smooth(0.15, 0.6, t) : Math.max(0, 1 - (t - 0.6) / 1.1) * 0.7); const B = this.bodies;
      if (t > 0.62 && !q.apart) { q.apart = 1; this._burstParts(s, q.w); for (const b of B) { b.v.multiplyScalar(0.36).setY(1.4 + R() * 2); b.w *= 0.5; } P.set(q.p.x, floor + 0.5, q.p.z); fx.chips({ p: P, n: 22, kind: 'chip', color: ['#2a2320', '#4a403a', '#120e0c'], speed: [1.5, 5], size: 0.13, life: 2.2 }); fx.sparks({ p: P, dir: UP, cone: 75, up: 0.5, n: 26, speed: [2, 9], colors: EMBER, life: [0.3, 0.8], size: 0.045 }); fx.light(P, { color: '#ff7a2a', r: 6, k: 1.8, life: 0.4 }); fx.shake(0.22, 0.25); }
      if (q.e < 0 && t < 1.8) { q.e = q.apart ? 0.05 : 0.03; const b = q.apart && B.length ? B[Math.floor(R() * B.length)] : null, a = R() * TAU; if (b) P.copy(b.p).setY(b.p.y + 0.1); else P.set(q.p.x + Math.cos(a) * 1.08 * s.sc, floor + 0.15 + R() * 0.8, q.p.z + Math.sin(a) * 1.08 * s.sc); fx.sprite('flame', P, { vel: D.set(0, 1.8 + R() * 1.6, 0), size: (b ? 0.2 : 0.28) + R() * 0.18, life: 0.32, color: ['#ff5a18', '#ff8a2a', '#ffc64a'][Math.floor(R() * 3)], add: 0.9, grow: -0.2 }); if (R() < 0.35) fx.sprite('glow', P, { vel: D.set((R() - 0.5) * 2, 2.5 + R() * 2, (R() - 0.5) * 2), size: 0.07, life: 0.8, color: '#ffb45a', add: 1, grow: -0.4 }); if (t > 0.5 && R() < 0.3) fx.sprite('smoke', P, { vel: D.set(0, 1.5, 0), size: 0.4, life: 0.9, color: '#5a5048', alpha: 0.3, grow: 1.2 }); }
      if (q.apart) return; if (t > 0.38) q.p.x = q.x0 + Math.sin(t * 90) * 0.03; }
    g.scale.set(q.sc.x * xz, q.sc.y * y, q.sc.z * xz); g.position.set(q.p.x, floor + (q.p.y - floor) * y, q.p.z);
  }
  /** Chẻ đôi: một nhát trắng xẻ ngang, mảnh bên nào bay về bên nấy. */
  _halve(s, w) { const fx = this.fx; N.copy(s.pos).sub(w.pos).setY(0).normalize(); T.set(-N.z, 0, N.x); P.copy(s.pos).addScaledVector(N, -3.4); P2.copy(s.pos).addScaledVector(N, 3.4); P.y += 0.5; P2.y += 0.3; fx.slash(P, P2, { color: '#ffffff', width: 0.34, life: 0.5 }); for (const b of this.bodies) { const d = Math.sign(D.copy(b.p).sub(s.pos).dot(T) || (b.part === 'core' ? 1 : -1)); b.v.copy(T).multiplyScalar(d * 5.4).setY(4.2); b.v.addScaledVector(N, 0.8); b.ax.copy(N).multiplyScalar(d); b.w = 4; b.roll = false; } }
  _body(obj, p, rad) { const b = { o: obj, p: p.clone(), v: new V3(), q: new THREE.Quaternion(), ax: new V3(1, 0, 0), w: 0, rad, n: 0, rest: false, flat: 0.3 }; this.bodies.push(b); return b; }
  _burstParts(s, w) {
    const M = s.model, R = this.fx.R; M.setBlur?.(0); M.setMerged?.(false); M.spinGroup.updateWorldMatrix(true, true); s.visible = false; const away = N.copy(s.pos).sub(w.pos).setY(0).normalize().clone(), kids = [...M.spinGroup.children].filter((g) => g.isGroup && g.name !== 'merged' && g.visible); s.homes = [];
    const wrap = (g, slot, i) => {
      const holder = new THREE.Group(); this.scene.add(holder); g.getWorldPosition(P); const ringPart = slot === 'ring', a = -g.rotation.y + s.ang; const cx = ringPart ? Math.cos(a) * 0.76 * TOP : 0, cz = ringPart ? Math.sin(a) * 0.76 * TOP : 0, cy = { core: 0.22, disk: -0.22, joint: -0.4, tip: -0.62 }[slot] || 0; const cen = new V3(cx, cy * TOP, cz).applyQuaternion(s.group.quaternion).add(s.pos);
      holder.position.copy(cen); holder.updateMatrixWorld(true); s.homes.push([g, g.parent, g.position.clone(), g.quaternion.clone(), g.scale.clone(), holder]); holder.attach(g);
      const b = this._body(holder, cen, slot === 'disk' ? 0.72 * TOP : ringPart ? 0.32 * TOP : slot === 'frame' ? 0.5 * TOP : 0.24 * TOP); b.part = slot; const u = i * 2.4 + R();
      if (ringPart) b.v.set(cx, 0, cz).normalize().multiplyScalar(6.2 + R() * 2.4).addScaledVector(away, 2.2).setY(6 + R() * 2.6); else b.v.copy(away).multiplyScalar(slot === 'disk' ? 3.8 : 1.6).add(D.set(Math.cos(u) * 1.6, 0, Math.sin(u) * 1.6)).setY({ core: 9.4, disk: 5.4, joint: 3.2, tip: 6.8 }[slot] ?? 3.6);
      b.ax.set(R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5).normalize(); b.w = (4 + R() * 7) * (R() < 0.5 ? -1 : 1); b.flat = slot === 'disk' ? 0.16 : 0.26; if (slot === 'disk') { b.roll = true; b.ax.set(-away.z, 0, away.x); b.w = 5; } return holder;
    };
    const frame = kids.find((k) => k.name === 'frame'); let i = 0; for (const k of kids) { if (k.name === 'frame' || k.name === 'socket') continue; let slot = 'ring'; for (const [, r] of M.parts) if (r.group === k) slot = r.slot; wrap(k, slot, i++); }
    if (frame) { const h = wrap(frame, 'frame', i++); for (const k of kids) if (k.name === 'socket') { s.homes.push([k, k.parent, k.position.clone(), k.quaternion.clone(), k.scale.clone(), null]); h.attach(k); } }
    s.group.visible = false;
  }
  _freeBodies() {
    for (const s of this.S || []) { if (s.sq) { s.group.scale.copy(s.sq.sc); for (const [m, o] of s.sq.mats || []) { m.color.copy(o.c); if (o.e) m.emissive.copy(o.e); } s.sq = null; } if (s.homes) { for (const [g, par, p, q, sc] of s.homes) { par.add(g); g.position.copy(p); g.quaternion.copy(q); g.scale.copy(sc); } for (const h of s.homes) h[5]?.removeFromParent(); s.homes = null; } s.body = null; s.fall = null; s.jam = 0; s.omOver = undefined; s.blOver = undefined; s.lastX = undefined; s.group.visible = true; }
    this.bodies.length = 0;
  }
  _stepBodies(dt) {
    const fx = this.fx;
    for (const b of this.bodies) {
      if (b.rest) continue; b.v.y -= 19 * dt; b.p.addScaledVector(b.v, dt); const r = Math.hypot(b.p.x, b.p.z) / W; let f = r > 1.24 ? TABLE_Y : r > 1.1 && !b.table ? 99 : bowlY(Math.min(r, 1.1)) * W; const nx = b.p.x / (r * W || 1), nz = b.p.z / (r * W || 1);
      if (!b.table && r > 1.06) { const vn = b.v.x * nx + b.v.z * nz; if (vn > 0 && b.p.y < 3.4) { b.v.x -= 1.6 * vn * nx; b.v.z -= 1.6 * vn * nz; b.p.x = nx * 1.06 * W; b.p.z = nz * 1.06 * W; f = bowlY(1.06) * W; } }
      const upr = b.roll && b.n > 0 ? 1 : Math.min(1, b.flat + 0.7 * Math.min(1, Math.abs(b.w) / 6)), low = f + b.rad * upr;
      if (b.p.y < low) {
        b.p.y = low; const v = -b.v.y; if (v > 0) { b.v.y = v > 0.9 ? v * 0.42 : 0; b.v.x *= 0.72; b.v.z *= 0.72; if (!b.roll) b.w *= 0.62; b.n++; if (v > 1.4) { P.set(b.p.x, f + 0.08, b.p.z); fx.sparks({ p: P, dir: UP, cone: 75, n: 5, speed: [2, 7], colors: HOTS, up: 0.1 }); this.onEvent({ k: 'clack', v, part: b.part }); if (b.table && b.n === 1) { this.arena.knock(b.p.x, b.p.z, 3.1, 0.8); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; fx.sprite('puff', P, { vel: D.set(Math.cos(a) * 3, 0.8, Math.sin(a) * 3), size: 0.5, life: 0.7, color: DUST, alpha: 0.3, grow: 1.7 }); } fx.shake(0.25, 0.3); this.onEvent({ k: 'thud', side: this.koE.side }); } } }
        if (!b.table) { const sl = slopeAt(Math.min(r, 1)) * 19 * dt * 0.6; b.v.x -= nx * sl; b.v.z -= nz * sl; }
        const sp = Math.hypot(b.v.x, b.v.z); if (b.roll) { b.ax.set(b.v.z, 0, -b.v.x).normalize(); b.w = sp / b.rad; b.v.x *= Math.exp(-0.35 * dt); b.v.z *= Math.exp(-0.35 * dt); b.age = (b.age || 0) + dt; if (b.age > 1.5) { b.roll = false; b.w = 5; } } else if (sp < 0.35 && Math.abs(b.w) < 1.2 && Math.abs(b.v.y) < 0.2) { b.rest = b.n > 2; } else { b.v.x *= Math.exp(-2.2 * dt); b.v.z *= Math.exp(-2.2 * dt); b.w *= Math.exp(-2.4 * dt); }
      }
      Q.setFromAxisAngle(b.ax, b.w * dt); b.q.premultiply(Q);
      if (b.roll && b.n > 0) { AX.set(0, 1, 0).applyQuaternion(b.q); A1.copy(b.ax); if (AX.dot(A1) < 0) A1.negate(); Q2.setFromUnitVectors(AX, A1); Q.identity().slerp(Q2, 1 - Math.exp(-dt * 14)); b.q.premultiply(Q); }
      else if (b.n > 1 && !b.table) { AX.set(0, 1, 0).applyQuaternion(b.q); A1.set(-nx * 0.2, AX.y < 0 ? -1 : 1, -nz * 0.2).normalize(); Q2.setFromUnitVectors(AX, A1); Q.identity().slerp(Q2, 1 - Math.exp(-dt * 7)); b.q.premultiply(Q); }
      else if (b.table && b.n > 1) { AX.set(0, 1, 0).applyQuaternion(b.q); A1.copy(AX).setY(0.72).normalize(); Q2.setFromUnitVectors(AX, A1); Q.identity().slerp(Q2, 1 - Math.exp(-dt * 6)); b.q.premultiply(Q); }
      b.o.position.copy(b.p); b.o.quaternion.copy(b.q);
    }
  }
  _after(sdt, dt) {
    this.pt += dt * (this.speed > 1 ? 1.5 : 1); const t = this.pt, e = this.koE, s = this.S[e.side], w = this.S[1 - e.side], fx = this.fx, c = this.cur[w.side], how = this.how || e.how; this._stepBodies(sdt); if (s.sq) this._crushStep(s, sdt);
    // con thắng lượn chậm dần về giữa
    if (how !== undefined) { const r = Math.hypot(c[X], c[Y]) || 1e-4, won = this.phase !== 'ko', k = Math.exp((won ? -9 : -1.6) * sdt), pull = won ? 0 : 1.6; c[VX] = c[VX] * k - c[X] * pull * sdt; c[VY] = c[VY] * k - c[Y] * pull * sdt; c[X] += c[VX] * sdt; c[Y] += c[VY] * sdt; if (r > 0.93) { c[X] *= 0.93 / r; c[Y] *= 0.93 / r; } if (s.fall) { const l = this.cur[s.side], dx = c[X] - l[X], dy = c[Y] - l[Y], d = Math.hypot(dx, dy) || 1e-4, m = (s.stand.rim + w.stand.rim) * TOP / W * 1.04, q = Math.min(m - d, sdt * 1.2); if (d < m) { c[X] += dx / d * q; c[Y] += dy / d * q; } } /* không lướt xuyên qua con đang đổ */ c[LX] *= k; c[LY] *= k; c[Z] = Math.max(0, c[Z] - sdt * 1.2); c[SKY] = 0; c[GHOST] = 0; c[SHIELD] = 0; c[DASH] = 0; if (Math.abs(c[OM]) < 240) c[OM] = w.dir * 240;  }
    let end = 2.15;
    if (this.phase === 'ko') {
      if (how === 'out' && s.body) {
        end = 2.5; const b = s.body, r = Math.hypot(b.p.x, b.p.z) / W;
        if (!this.glass && r > 1.1) { this.glass = true; const a = this.outA, k = w.color; fx.stop(0.12); fx.slow(0.14, 1.0); fx.impact(k.mid, b.p); fx.shake(0.5, 0.45); fx.aberr(0.014, 0.35); P.copy(b.p); N.set(Math.cos(a), 0.12, Math.sin(a)); T.set(-Math.sin(a), 0, Math.cos(a)); for (let i = -2; i <= 2; i++) { P2.copy(P).addScaledVector(T, i * 0.75); P2.y += (i % 2) * 0.7; fx.chips({ p: P2, n: 5, kind: 'shard', color: ['#8fe0ff', '#dff7ff', k.hex], dir: N, cone: 62, speed: [2, 9], size: [0.12, 0.42], life: [1.3, 2.4], gravity: 9 }); } fx.ring(P, { r0: 0.98, r1: 5.2, width: 0.2, color: '#6fd0ff', life: 0.42, normal: N, broken: 0.8 }); fx.star(P, { size: 2.6, color: '#bfeeff', life: 0.06, rays: 9 }); D.copy(N); fx.sparks({ p: P, dir: D, cone: 60, n: 60, speed: [4, 20], colors: ['#ffffff', '#a8e8ff', k.mid], life: [0.3, 0.8], gravity: 8 }); fx.light(P, { color: '#a8e4ff', r: 9, k: 2.4, life: 0.5 }); this.arena.hit(1); this.onEvent({ k: 'glass', side: e.side }); }
      } else if (how === 'spin') {
        end = 2.35; const f = s.fall; s.omOver = topple(s, t, dt); const u = clamp((t - FALL.rub) / (FALL.tip - FALL.rub), 0, 1); const cl = this.cur[e.side]; cl[VX] *= 0.94; cl[VY] *= 0.94; cl[X] += cl[VX] * dt * 0.5; cl[Y] += cl[VY] * dt * 0.5; cl[SHIELD] = 0;
        s.ck = (s.ck || 0) - dt; if (t > FALL.rub && t < FALL.end && s.ck <= 0) { s.ck = lerp(0.07, 0.2, u); P.set(s.tip.x + Math.cos(f.fz) * s.stand.rim * TOP, 0, s.tip.z + Math.sin(f.fz) * s.stand.rim * TOP); P.y = fx.floorY(P.x, P.z) + 0.06; fx.sparks({ p: P, dir: UP, cone: 70, n: 4, speed: [2, 6], colors: ['#ffe0b0', '#c8702a', '#401808'] }); this.onEvent({ k: 'clack', v: 1.5 * (1 - u), roll: 1 }); }
        if (t > (s.stand.rest > s.stand.touch + 0.05 ? 1.78 : FALL.end) && !s.puffed) { s.puffed = true; fx.sprite('puff', s.tip, { size: 0.8, life: 0.8, color: DUST, alpha: 0.3 }); s.ring.multiplyScalar(0.6); }
      } else if (how === 'burst') end = 2.3; else end = 1.3;
      if (this.brisk) end = Math.min(end, 1.5); if (t > end) { this.phase = 'win'; this.pt = 0; this._victory(w); }
    } else if (this.phase === 'win' || this.phase === 'done') {
      const u = clamp(t / 1.8, 0, 1); w.omOver = w.dir * lerp(14, 2.2, smooth(0, 0.8, u)); w.blOver = lerp(0.7, 0, smooth(0.05, 0.6, u)); s.puffed = false;
      this.em = (this.em || 0) + dt; if (this.em > 0.07 && t < 4) { this.em = 0; const a = fx.R() * TAU, r = 1 + fx.R() * 3; P.set(w.pos.x + Math.cos(a) * r, fx.floorY(w.pos.x, w.pos.z) + 0.2, w.pos.z + Math.sin(a) * r); fx.sprite('glow', P, { vel: D.set(0, 1.1 + fx.R(), 0), size: 0.09, life: 1.6, color: w.color.mid, drag: 0.2, grow: -0.4 }); }
      if (t > (this.brisk ? 0.2 : 1.15) && !this.doneCalled) { this.doneCalled = true; this.phase = 'done'; this.onDone(this.match.result); }
    }
  }
  _victory(w) {
    const fx = this.fx; this.vicA = this.c.yaw; w.vic = 1; this.arena.winWave(); this.onEvent({ k: 'victory', side: w.side }); w.shV = 0; P.copy(w.tip); P.y += 0.05; fx.ring(P, { r0: 0.74, r1: 5.54, width: 0.14, color: w.color.mid, life: 0.5, broken: 0.6 }); fx.wave(P, { k: 0.7, r: 7 }); fx.light(P, { color: w.color.mid, r: 8, k: 0.6, life: 1.2 }); P.y += 1.1; fx.after(0.55, () => { P.copy(w.pos); P.y += 0.35; fx.cross(P, { size: 2.2, width: 0.06, life: 0.3, color: '#ffffff', rot: 0.5 }); });
    const T0 = this.time; this.cam({ shot: 'free', dur: 1e9, ease: 0.3, free: (g) => { const u = Math.min(1, (this.time - T0) / 2.2); g.yaw = this.vicA + 0.75 * (1 - (1 - u) * (1 - u)) + (this.time - T0) * 0.05; g.lx = w.pos.x; g.lz = w.pos.z; g.ly = w.pos.y - (this.w > this.h ? 0.15 : -0.25); g.pitch = this.w > this.h ? 0.34 : 0.38; g.dist = this._k() * (this.w > this.h ? 7.6 : 6.4); } });
  }

  // ───── máy quay
  cam(o) { if (this.shot?.shot === 'free' && this.koE && !o.free) return; this.shot = { ease: 0.18, dur: 0.6, ...o, t: 0 }; }
  _k() { return Math.max(1, 0.4 / (Math.tan(this.fovR / 2) * this.innerAsp * 1.05)); }
  /** Khoảng cách để nửa bề ngang `hw` (và bề sâu tương ứng) lọt khung sau khi trừ mép HUD. */
  _fit(hw, pitch = this.g.pitch) { const th = Math.tan((this.fovR || 0.8) / 2) * (this.innerH || 1), tw = th * (this.innerAsp || 0.5); return Math.max(hw / tw, (hw * Math.sin(pitch) + 1.2) / th) + hw * 0.18; }
  /** Màn ngang: chừng nào còn đánh thì cả hai con quay phải nằm gọn trong phần sân trống. Đo ở khung vừa vẽ, con nào sắp lọt ra thì lùi máy nhanh, rồi tiến lại từ từ. */
  _keep(dt) {
    let r = 0; if (this.phase === 'fight' && this.w > this.h && this.S && !this.koE && !(this.shot && !this.shot.soft)) {
      const m = this.margin, cx = this.w / 2 + (m.left - m.right) / 2, cy = this.h / 2 + (m.top - m.bottom) / 2, hw = this.w / 2 * (this.clearX || 0.84) - 6, H = this.hole, pan = this.pan || 0; let need = -99, room = 99; const Q3 = [];
      for (const s of this.S) if (s.visible && !s.gone) {
        P2.copy(s.pos).project(this.cam3); const x = (P2.x * 0.5 + 0.5) * this.w, y = (-P2.y * 0.5 + 0.5) * this.h, u = 1.05 * s.sc * TOP / (Math.tan(this.c.fov * Math.PI / 360) * this.cam3.position.distanceTo(s.pos)) * this.h / 2;
        const lim = H && (x - u < H[0] || x + u > H[1]) ? H[3] : H ? H[2] : 58, y0 = y - pan; // giữa hai bảng khoá thì được lên cao, dưới dòng "vừa ra đòn" thì phải thấp hơn
        Q3.push(y0, u, lim); need = Math.max(need, lim - (y0 - u * 0.75)); room = Math.min(room, this.h - 8 - (y0 + u * 0.7)); r = Math.max(r, (Math.abs(x - cx) + u) / hw);
      }
      // còn chỗ phía dưới thì trượt cả hình xuống trước, hết chỗ mới lùi máy
      const go = clamp(Math.min(need, room), 0, 84); this.panTo = go; for (let i = 0; i < Q3.length; i += 3) { const y = Q3[i] + go, u = Q3[i + 1]; r = Math.max(r, y < cy ? (cy - y + u * 0.75) / Math.max(40, cy - Q3[i + 2]) : (y - cy + u * 0.7) / (this.h - 8 - cy)); }
      r *= this.backK || 1; // cỡ khi máy chưa lùi
    }
    else this.panTo = 0; { const a = this.pan || 0, b = this.panTo || 0; this.pan = a + (b - a) * (1 - Math.exp(-dt * (b > a ? 9 : 1.6))); }
    const want = clamp(r, 1, this.near ? 1.42 : 1.7), k = (this.backK ||= 1); return (this.backK = k + (want - k) * (1 - Math.exp(-dt * (want > k ? 12 : 1.2))));
  }
  /** Con cao (trùm có bệ) thì lùi máy vừa đủ cho đầu còn trong khung. lim: đỉnh đầu cao nhất tới đâu, 1 là mép trên; most: lùi nhiều nhất mấy lần. */
  _tall(g, lim, most) {
    const m = this.margin; lim *= Math.min(1, (2 * m.top + this.h - m.top - m.bottom) / this.h); /* chừa chỗ cho thanh ở dưới thì tâm khung đã lên cao */ const t = Math.tan((this.fovR || 0.6) / 2); let d = g.dist; for (const s of this.S) { if (!s.visible || s.gone || !s.model?.group) continue; if (s.headY === undefined) { s.group.updateMatrixWorld(true); const b = new THREE.Box3(), q = new THREE.Box3(); /* thân địch không nằm trong model.group: gom mọi khối đặc của con này */ s.group.traverseVisible((o) => { if (!o.isMesh || o.isInstancedMesh || o === s.shield || [o.material].flat()[0].transparent || !o.geometry.attributes.position) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.union(q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }); s.headY = b.isEmpty() ? 0 : b.max.y - s.pos.y; } if (s.headY < 2.2) continue; const y = s.pos.y + s.headY - g.ly, z = s.pos.z - g.lz, c = Math.cos(g.pitch), k = Math.sin(g.pitch); d = Math.max(d, (y * c - z * k) / (lim * t) + y * k + z * c); }
    g.dist = Math.min(d, g.dist * most);
  }
  _camera(dt, snap) {
    if (this.S) this._through(dt);
    const m = this.margin, iw = this.w - m.left - m.right, ih = this.h - m.top - m.bottom, g = this.g, c = this.c, port = this.w / this.h < 0.8, fov0 = port ? 40 : 34; this.innerH = ih / this.h; this.innerAsp = iw / ih; this.fovR = fov0 * Math.PI / 180; let rate = 3.2, fovAdd = 0;
    if (this.S && this.phase !== 'count') { // khung mặc định: theo hành động, ôm cả hai con, gần lại khi chúng áp sát
      const [A, B] = this.S, al = A.visible || A.body, bl = B.visible || B.body; P.set(0, 0, 0); if (al) P.addScaledVector(A.pos, bl ? 0.5 : 1); if (bl) P.addScaledVector(B.pos, al ? 0.5 : 1); { const dd = al && bl ? A.pos.distanceTo(B.pos) : 0, near = 1 - smooth(2.4, 8, dd); g.lx = P.x * (0.68 + 0.27 * near); g.lz = P.z * (0.68 + 0.25 * near) + 0.4; } g.ly = 0.7;
      let hot = false; if (this.phase === 'fight' && this.match) { const i = (this.match.n % RING) * F, a = this.snap[0], b = this.snap[1]; g.lx = lerp(g.lx, (a[i] + b[i]) * 0.5 * W * 0.85, 0.5); g.lz = lerp(g.lz, (a[i + 1] + b[i + 1]) * 0.5 * W * 0.85 + 0.4, 0.5); rate = 5; for (let k = this.qh; k < this.q.length; k++) if (this.q[k].k === 'clash') { hot = true; g.lx = this.q[k].x * W * 0.95; g.lz = this.q[k].y * W * 0.95 + 0.3; rate = 7; break; } if (this.S[0].hold > 0) { rate = 9; hot = true; } }
      // Màn ngang: hai con sát nhau thì máy quay lại gần chừng 19% và bám điểm giữa chúng nhiều hơn; tách ra thì lùi về như cũ. Mép con quay luôn nằm trong phần sân mà cột thẻ hai bên không che (clearX do HUD đo).
      const zoom = port || !(A.visible && B.visible) || this.koE ? 0 : 1 - smooth(2.6, 6, A.pos.distanceTo(B.pos)), pull = port ? 1 : lerp(0.42, 0.62, zoom), clear = this.clearX || 0.84; g.lx *= pull; if (!port) g.lz = g.lz * pull + 0.15;
      let need = 0; for (const s of this.S) if (s.visible) need = Math.max(need, port ? Math.abs(s.pos.x - g.lx) + 1.9 : (Math.abs(s.pos.x - g.lx) + 1.15 * s.sc) / clear, (Math.abs(s.pos.z - g.lz) + 1.7 * (this.closer || 1)) * (port ? 0.62 : 1.5));
      let high = 0; for (const s of this.S) if (s.visible && !s.gone) high = Math.max(high, s.pos.y - 2.4); high = clamp(high, 0, 4); need = port ? clamp(need, 5.9, 7.9) : clamp(need * (this.near ? 0.64 : 1), (this.near ? lerp(2.5, 1.9, zoom) : lerp(5.7, 4.75, zoom)) * (this.closer || 1), 7.3) + high * 0.55; if (!port) { g.ly = 0.3 + high * 0.45; rate = high > 0.2 ? 4.5 : 2.2; hot = false; } else if (hot) need = Math.min(need, 5.6); this.need = this.need === undefined ? need : this.need + (need - this.need) * (1 - Math.exp(-dt * (hot ? 6 : need > this.need ? 4 : 1.5))); g.yaw = port ? Math.sin(this.time * 0.23) * 0.05 : 0; g.pitch = port ? 0.95 : 0.70; g.dist = this._fit(this.need, port ? g.pitch : 0.62) * (this.near ? (this.S[1].sc > 1.25 ? 0.95 : 0.77) : 1); if (!port && this.phase === 'fight') this._tall(g, 1.08, 1.3);
    } else if (this.phase === 'count' && this.hold) { const b = this.S[1].sc; g.lx = 0.5 + 0.3 * b; g.lz = 0; g.ly = this.S[0].cy - 0.35 + Math.max(0, b - 1) * 1.5; g.yaw = Math.sin(this.time * 0.6) * 0.06; g.pitch = 0.5; g.dist = (5.3 + Math.max(0, b - 0.8) * 5.4) * Math.max(1, 2.1 / this.cam3.aspect); if (!port) this._tall(g, 1.2, 1.7); rate = 6; } else if (this.phase === 'count') { const u = smooth(0, 1.2, this.pt || 0); g.lx = g.lz = 0; g.ly = lerp(2.2, 0.8, smooth(1.2, 1.7, this.pt)); g.yaw = lerp(0.42, 0.05, u); g.pitch = lerp(0.62, 0.86, u); g.dist = this._fit(lerp(4.9, 7.2, u)) * (port ? 0.9 : 1); rate = 5; }
    { const r = this.near && (this.beside?.rest || this.arena?.T?.rest), q = r && (this.phase === 'count' ? this.hold && r.wait : this.phase === 'fight' && r.fight); if (q) { g.dist *= q.dist; g.pitch += q.pitch; g.lz += q.lz || 0; fovAdd += q.fov || 0; } } // sân xin lùi máy một chút cho thấy trọn mép
    g.roll = 0; const s = this.shot;
    if (s) {
      s.t += dt; if (s.t > s.dur) this.shot = null; else {
        const o = this.S[s.side ?? 0], k = this._k(), deg = Math.PI / 180; rate = 1.9 / Math.max(0.03, s.ease); fovAdd = s.soft ? s.fov || 0 : 0; const at = s.at || o.pos;
        if (s.free) s.free(g); else {
          if (!s.soft) { g.lx = at.x; g.ly = at.y + 0.3; g.lz = at.z; } const f = this.S[1 - (s.side ?? 0)].pos, line = Math.atan2(f.x - at.x, f.z - at.z);
          if (s.shot === 'low') { if (s.y0 === undefined) { const r = Math.hypot(at.x, at.z); s.y0 = r > 0.3 * W ? Math.atan2(-at.x, -at.z) : clamp(wrap(line + Math.PI) * 0.4, -0.7, 0.7); if (Math.abs(wrap((s.yaw ?? s.y0) - c.yaw)) > 1.1) c.yaw = (s.yaw ?? s.y0) + 0.25; } g.yaw = s.yaw ?? s.y0; g.pitch = (s.pitch ?? 15) * deg; g.dist = (s.dist ?? 9) * k; } else if (s.shot === 'top') { g.pitch = (s.pitch ?? 84) * deg; g.dist = (s.dist ?? 18) * k; }
          else if (s.shot === 'side') { if (s.y0 === undefined) { const r = Math.hypot(at.x, at.z); let y = line + Math.PI / 2; if (r > 0.3 * W ? Math.sin(y) * at.x + Math.cos(y) * at.z > 0 : Math.cos(y) < 0) y += Math.PI; if (r > 0.6 * W) y = Math.atan2(-at.x, -at.z); s.y0 = wrap(y); if (Math.abs(wrap((s.yaw ?? s.y0) - c.yaw)) > 1.1) c.yaw = (s.yaw ?? s.y0) + 0.25; } g.yaw = s.yaw ?? s.y0; g.pitch = (s.pitch ?? 22) * deg; g.dist = (s.dist ?? 11) * k; if (s.fov) fovAdd = s.fov - fov0; }
          else if (s.shot === 'follow') { if (!s.soft) { g.yaw = Math.atan2(-o.vel.x, -o.vel.z); g.pitch = (s.pitch ?? 25) * deg; g.dist = (s.dist ?? 10) * k; } else { g.pitch = lerp(g.pitch, (s.pitch ?? 40) * deg, 0.4); g.dist *= 0.86; } }
          else if (s.shot === 'sky') { g.ly = at.y + 1.5; g.pitch = (s.pitch ?? 12) * deg; g.dist = (s.dist ?? 14) * k; } else { if (s.pitch !== undefined) g.pitch = s.pitch * deg; if (s.yaw !== undefined) g.yaw = s.yaw * (Math.abs(s.yaw) > 6.3 ? deg : 1); if (s.dist) g.dist = s.dist * k; if (s.p) { g.lx = s.p.x; g.ly = s.p.y; g.lz = s.p.z; } }
          if (s.fov && !s.soft && s.shot !== 'side') fovAdd = s.fov - fov0;
        }
      }
    }
    if (port && s && !s.soft && s.shot !== 'low' && !this.beastShot) g.pitch = Math.max(g.pitch, 0.6);
    // không để thành sân che: nâng góc nhìn khi máy ở ngoài bát
    { const dx = Math.sin(g.yaw), dz = Math.cos(g.yaw), lipR = 8.75, b = g.lx * dx + g.lz * dz, q = b * b - (g.lx * g.lx + g.lz * g.lz - lipR * lipR); if (q > 0) { const tt = -b + Math.sqrt(q); if (tt > 0.5 && tt < g.dist) g.pitch = Math.max(g.pitch, Math.atan2(3.15 - g.ly + 0.4, tt)); } }
    const e = snap ? 1 : 1 - Math.exp(-dt * rate); c.lx += (g.lx - c.lx) * e; c.ly += (g.ly - c.ly) * e; c.lz += (g.lz - c.lz) * e; c.pitch += (g.pitch - c.pitch) * e; c.dist += (g.dist - c.dist) * e; c.yaw += wrap(g.yaw - c.yaw) * e; c.fov += (fov0 + fovAdd - c.fov) * e;
    let roll = 0; if (this.swoop) { const q = this.swoop, o = (this.swO ||= {}), w = (this.swW ||= {}); for (const k of ['lx', 'ly', 'lz', 'yaw', 'pitch', 'dist']) w[k] = g[k]; w.fov = fov0; q.t += dt * 1.1; q.at(Math.min(q.t, q.dur), w, o); for (const k of ['lx', 'ly', 'lz', 'yaw', 'pitch', 'dist', 'fov']) c[k] = o[k]; roll = o.roll || 0; if (q.t >= q.dur) this.landed(); }
    this.punch *= Math.exp(-dt * 5.5); this.kick.multiplyScalar(Math.exp(-dt * 7)); const fa = this.fatal ? 0.08 : 0; this.fa = (this.fa || 0) + (fa - (this.fa || 0)) * (1 - Math.exp(-dt * 12)); const d = c.dist * (1 - this.punch - this.fa) * this._keep(dt), cp = Math.cos(c.pitch), cam = this.cam3; P.set(c.lx + this.kick.x, c.ly, c.lz + this.kick.z);
    cam.position.set(P.x + Math.sin(c.yaw) * cp * d, P.y + Math.sin(c.pitch) * d, P.z + Math.cos(c.yaw) * cp * d); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] -= (m.left - m.right) / this.w; cam.projectionMatrix.elements[9] += (m.bottom - m.top) / this.h * -1 + (this.pan || 0) * 2 / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.lookAt(P); if (roll) cam.rotateZ(roll);
    const sh = this.fx ? this.fx.shakeNow() * d * 0.055 : 0; if (sh > 0.0005) { const t = this.time * 47; A1.setFromMatrixColumn(cam.matrixWorld, 0); cam.updateMatrixWorld(); A1.set(1, 0, 0).applyQuaternion(cam.quaternion); A2.set(0, 1, 0).applyQuaternion(cam.quaternion); cam.position.addScaledVector(A1, Math.sin(t) * sh).addScaledVector(A2, Math.sin(t * 1.31 + 1.7) * sh); cam.rotateZ(Math.sin(t * 0.83 + 0.6) * sh * 0.012); }
    cam.updateMatrixWorld();
    if (this.br) { const b = this.br; b.k += ((b.on ? 1 : 0) - b.k) * (1 - Math.exp(-dt * (b.on ? 18 : 5))); this.arena.breach(b.a, b.hw, b.k); if (!b.on && b.k < 0.01) { this.arena.breach(0, 0, 0); this.br = null; } }
  }
  /** Giữ sân và kho hạt cho trận sau nếu cùng phông; gọi không tham số thì bỏ hết. */
  _unload(theme) { if (!this.S) return; this._freeBodies(); for (const b of this.beast?.sides || []) for (const k in b) if (b[k]?.isTexture && !b[k].keep) b[k].dispose(); /* tranh cắt cảnh không nằm trên mesh nào lúc này */ this.beast?.dispose?.(); this.beast = null; for (const s of this.S) { s.group.removeFromParent(); s.launcher.removeFromParent(); } this._drop(this._old); this._old = this.S; this.S = null; this.fx.clear(); this.arena.reset(); if (!this.lite && this.arena.theme !== theme) { this.fx.dispose(); this.arena.dispose(); this.fx = this.arena = null; } }
  /** Con quay trận trước chỉ bỏ sau khi con mới biên dịch xong, để shader dùng chung khỏi phải dựng lại. */
  _drop(l) { for (const s of l || []) { s.model.dispose(); for (const m of s.rim?.mats || []) m.dispose(); s.shield.geometry.dispose(); s.shield.material.dispose(); s.launcher.traverse((m) => m.geometry?.dispose()); } }
  dispose() { this.dead = true; this.phase = 'idle'; this._unload(); this._drop(this._old); this._old = null; this.post.dispose(); this.r.dispose(); }
}
/** Cú KO phải trống tầm nhìn: bỏ tối sân và việc hẹn giờ còn sót của chiêu cuối. */
const fxClean = (fx) => { fx.dimGoal = 0; fx.dimT = 0; fx.sched.length = 0; };
const BEASTK = new Set(['ko', 'ult', 'ulthit', 'meteor', 'clones', 'clonehit']);
void POCKETS; void PH; void ball; void col;
