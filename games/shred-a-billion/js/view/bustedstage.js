// The arrest sets from level0 (Finale/Busted/Set): the booking room (x ~ 1000) and the cell (x ~ 1020), with their
// baked lightmaps (Game/BakedSet: albedo x lightmap x _LightScale), cameras and marks from the scene, the suspect avatar
// (art/avatar, the same PlayerAvatar as co-op players) and the placard. Driven by Arrest (beat clock) in arrest.js.
import * as THREE from 'three';
import { robotify, PAINTS, LOCAL_LOOK, setRobotLook } from './robot.js';
import { V } from '../rev.js';
import { loadSlice, buildMaterial } from './scenegraph.js';
import { loadGLB } from './gltf.js';
import { barsTravel, bulbSwing } from './arrest.js';
import { runClock } from '../sim/finale.js';
import { STRIPE, BEANIE } from './remotes.js';

const BD = { shadeK: 0.95, shadeAmb: 0.2, glowK: 1.6, bulbTint: [1.0, 0.5382355, 0.1788675],   // BulbLight colour (scene.json lights)
  bookingFov: 27, cellFov: 38, cellPullFov: 30, barsOpenOffset: 1.15, boltTurn: -90, pullLen: 8.5,
  // per-set exposure over the shared _LightScale 4, measured against the owner clip Nubigvy-u4E (3:05:33 booking 0.61x,
  // 3:05:44 cell 0.55x, 3:05:52 THE END 0.71x before this gain) [inferred: BakedSet's real per-set scale is not in the build]
  // Drop 8: three r160's MeshBasicMaterial divides the light map by pi (meshbasic_frag), so the BakedSet formula
  // albedo x lightmap x _LightScale needs a gain of exactly pi; the old 2.2 / 1.9 were that pi measured by eye
  setGain: { Booking: Math.PI, Cell: Math.PI },
  dynScale: 2,   // the point lights' Unity -> three intensity factor used for the Lit parts below (x2, matched to f23/f24)
  // key lights from level0 (Light m_Color / m_Intensity; direction = the transform's forward, z flipped); Unity URP
  // radiance = albedo x colour x N.L, three's Lambert divides by pi, so the intensity is scaled by keyK = pi
  key: { booking: { color: [1, 0.94, 0.84], i: 1.05, dir: [0.579, -0.19, 0.793] }, cell: { color: [1, 0.82, 0.58], i: 0.95, dir: [0, -0.386, 0.922] } }, keyK: Math.PI,
  backdrop: [0.035, 0.04, 0.06], bookingAmbient: [[0.5, 0.46, 0.44], [0.4, 0.36, 0.38], [0.28, 0.24, 0.28]], cellAmbient: [[0.3, 0.34, 0.48], [0.22, 0.25, 0.38], [0.14, 0.15, 0.24]] };
const DYN_N = 4;   // the set's point lights (Booking Fill/Rim, Cell BulbLight/Moon)
const SHOT = { pushIn: 2.4, front: 2.8, card1: 4.3, turn: 4.5, turnLen: 0.8, profile: 6.0, card2: 7.4, peek: 7.5 };
const outCubic = (k) => { k = clamp01(k); return 1 - (1 - k) ** 3; };
const inOutCubic = (k) => { k = clamp01(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;

export class BustedStage {
  constructor(o) { this.o = o; this.ready = false; this.photos = []; }
  async load() {
    const base = './art/finale/';
    const slice = await loadSlice(base);
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color().setRGB(...BD.backdrop, THREE.SRGBColorSpace);
    const tl = new THREE.TextureLoader(), lmCache = new Map();
    const lm = (info) => { if (lmCache.has(info.file)) return lmCache.get(info.file); const t = tl.load(base + 'tex/' + info.file + V); t.flipY = true; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; lmCache.set(info.file, t); return t; };   // uv2 keeps Unity's v-up orientation (uv0 is flipped by the exporter)
    this.parts = {};
    for (const mesh of slice.group.children.slice()) {
      const p = mesh.userData.path;
      if (!/^Finale\/Busted\/Set\/(Booking|Cell|Placard)/.test(p)) continue;
      const src = mesh.material.userData.src;
      if (src && src.shader === 'Game/BakedSet') {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(src.color[0], src.color[1], src.color[2]), map: mesh.material.map || null });
        if (src._LightMap) { m.lightMap = lm(src._LightMap); m.lightMapIntensity = ((src.floats && src.floats._LightScale) || 4) * (/\/Booking/.test(p) ? BD.setGain.Booking : /\/Cell/.test(p) ? BD.setGain.Cell : 1); }
        this.dynLight(m, (src.floats && src.floats._DynLight) || 0);
        mesh.material = m;
      } else if (src && /Unlit/.test(src.shader)) {
        mesh.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(src.color[0], src.color[1], src.color[2]), map: mesh.material.map || null });
      }
      // the lamp: the shade (FIN_RT_Enamel, URP Lit) is lit from inside by BulbLight in the original, its outside reads
      // dark green enamel in f24; three's point light just under the rim lit the outside yellow, so the shade keeps its
      // albedo under the cell ambient only (k measured against f24, parity region 'shade'). The glow (FIN_GlowBulb,
      // colour x9 HDR) is clamped so the bloom leaves a small spot as in f24 instead of a halo.
      if (/fin_bulb$/.test(p) && src && src.name === 'FIN_RT_Enamel') mesh.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(...[0, 1, 2].map(i => src.color[i] * (BD.bulbTint[i] * BD.shadeK + BD.shadeAmb))) });   // enamel x the bulb's warm colour = f24's olive
      if (/fin_bulb_glow$/.test(p)) mesh.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.78, 0.42).multiplyScalar(BD.glowK) });
      mesh.userData.base = mesh.matrix.clone();
      scene.add(mesh);
      const k = /fin_bars_door\/fin_bars_bolt$/.test(p) ? 'bolt' : /fin_bars_door$/.test(p) ? 'door' : /fin_bulb(\/fin_bulb_glow)?$/.test(p) ? 'bulb' : /Placard$/.test(p) ? 'placard' : null;
      if (k) (this.parts[k] ||= []).push(mesh);
    }
    // lights: the four set point lights + the ambient gradient per set (bookingAmbient / cellAmbient)
    for (const L of slice.meta.lights) {
      const l = new THREE.PointLight(new THREE.Color(...L.color), L.intensity * BD.dynScale, L.range, 2);   // Unity intensity -> three candela: x2, matched to f23/f24
      l.position.fromArray(L.pos); scene.add(l);
    }
    // the same lights for the baked set's _DynLight term (filled in place: the materials hold these arrays)
    const D = this.dynLights || (this.dynLights = { pos: [], col: [], range: [] });
    for (let i = 0; i < DYN_N; i++) { const L = slice.meta.lights[i];
      D.pos.push(L ? new THREE.Vector3().fromArray(L.pos) : new THREE.Vector3(0, -1000, 0)); D.col.push(L ? new THREE.Vector3(...L.color).multiplyScalar(L.intensity) : new THREE.Vector3()); D.range.push(L ? L.range : 1); }
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1.6); scene.add(this.hemi);
    // the two key lights (Booking/Light/BookingKey, Cell/Light/CellKey: realtime directional, disabled in the scene, switched
    // on per set by BustedDirector.LightSet). They light the URP Lit parts only (suspect, placard, cell bars); the baked set
    // ignores the main light colour (Game/BakedSet reads only its shadow).
    this.keys = {};
    for (const k of ['booking', 'cell']) { const K = BD.key[k], l = new THREE.DirectionalLight(new THREE.Color().setRGB(...K.color, THREE.SRGBColorSpace), K.i * BD.keyK);
      const at = k === 'booking' ? this.markerAt('Finale/Busted/Set/Booking/Mark', slice) : this.markerAt('Finale/Busted/Set/Cell/Spot1', slice);
      l.target.position.copy(at); l.position.copy(at).addScaledVector(new THREE.Vector3(...K.dir), -5); l.visible = false; scene.add(l, l.target); this.keys[k] = l; }
    this.setAmbient(BD.bookingAmbient);
    const mk = (path) => { const m = slice.meta.markers[path]; return m ? new THREE.Vector3().fromArray(m.p) : null; };
    this.pt = {
      bookWide: mk('Finale/Busted/Set/Booking/CameraWide'), book: mk('Finale/Busted/Set/Booking/Camera'), mark: mk('Finale/Busted/Set/Booking/Mark'),
      cellWide: mk('Finale/Busted/Set/Cell/CameraWide'), cell: mk('Finale/Busted/Set/Cell/Camera'), cellPull: mk('Finale/Busted/Set/Cell/CameraPull'),
      spots: [1, 2, 3, 4].map(i => mk('Finale/Busted/Set/Cell/Spot' + i)), placard: mk('Finale/Busted/Set/Placard'),
    };
    // marker rotations: the set cameras (BustedDirector.Dolly slerps the two transforms' rotations) and the cell spots
    const mq = (path) => { const m = slice.meta.markers[path]; if (!m || !m.m) return null; const q = new THREE.Quaternion(); new THREE.Matrix4().fromArray(m.m).decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };
    this.q = { bookWide: mq('Finale/Busted/Set/Booking/CameraWide'), book: mq('Finale/Busted/Set/Booking/Camera'), cellWide: mq('Finale/Busted/Set/Cell/CameraWide'),
      cell: mq('Finale/Busted/Set/Cell/Camera'), cellPull: mq('Finale/Busted/Set/Cell/CameraPull'), spots: [1, 2, 3, 4].map(i => mq('Finale/Busted/Set/Cell/Spot' + i)) };
    this.cam = new THREE.PerspectiveCamera(BD.bookingFov, innerWidth / innerHeight, 0.05, 60);
    // placard text (Name / Info / Charge are TextMeshPro labels in the original): a canvas on the board's face
    this.placardCv = document.createElement('canvas'); this.placardCv.width = 512; this.placardCv.height = 256;
    this.placardTex = new THREE.CanvasTexture(this.placardCv); this.placardTex.colorSpace = THREE.SRGBColorSpace;
    // the placard is one object (board + its labels) that PlayerAvatar.MugshotBegin places in the hands every frame
    const board = this.board = new THREE.Group(); board.position.copy(this.pt.placard || new THREE.Vector3(1000, 1.2, 1.5)); board.scale.setScalar(1.28); scene.add(board);
    board.updateMatrixWorld(true); const inv = board.matrixWorld.clone().invert();
    for (const m of this.parts.placard || []) { scene.remove(m); m.matrix.premultiply(inv); m.userData.base = m.matrix.clone(); board.add(m);
      // B_Board (URP Lit, linear 0.02) reads as a warm mid-grey slate in the owner clip (3:05:33, ~sRGB 109,110,89 on the
      // lit board): drawn unlit at that grey [inferred: the board's lighting in the original is not reproduced]
      if (m.material && m.material.name === 'B_Board') m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.40, 0.40, 0.37, THREE.SRGBColorSpace) }); }
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), new THREE.MeshBasicMaterial({ map: this.placardTex, transparent: true }));
    pm.position.set(0, 0, -0.012); pm.rotation.y = Math.PI; board.add(pm);
    this.placardMesh = board;
    // the suspect (PlayerAvatar, art/avatar): materials from avatar.json, node visibility from the exported active flags,
    // palette 0 tint on the C_Stripe / C_Beanie slots (PlayerAvatar.Tint uses a property block)
    try {
      const [g, meta] = await Promise.all([loadGLB('./art/avatar/avatar.glb' + V), fetch('./art/avatar/avatar.json' + V).then(r => r.json())]);
      const mats = meta.materials.map(m => buildMaterial('./art/avatar/', m));
      g.scene.traverse(o => {
        if (o.userData.active === false || o.userData.rendererEnabled === false) o.visible = false;
        if (o.isMesh) { const a = g.parser.associations.get(o.material); if (a && a.materials !== undefined) o.material = mats[a.materials]; o.frustumCulled = false; }
      });
      this.robot = robotify(g.scene);   // drop 10 reskin (owner override): the suspect is the delivery robot
      this.avatar = g.scene; this.clips = g.animations || []; this.avatarMeta = meta; scene.add(this.avatar);
      this.tints = { stripe: mats.filter(m => m && m.name === 'C_Stripe'), beanie: mats.filter(m => m && m.name === 'C_Beanie') };
      this.mixer = new THREE.AnimationMixer(this.avatar);
      this.avatarNode = this.avatar.getObjectByName('Avatar') || this.avatar; this.avatarRest = { p: this.avatarNode.position.clone(), q: this.avatarNode.quaternion.clone() };
      try { const { AvatarPose } = await import('./avatarpose.js'); this.pose = new AvatarPose(this.avatarNode); } catch (e) { this.pose = null; }
    } catch (e) { this.avatar = null; }
    this.ready = true;
    return this;
  }
  // Game/BakedSet adds the set's point lights (URP additional lights: colour x intensity x 1/d^2 x smooth range falloff
  // x N.L) scaled by _DynLight (0.12) on top of the light map; this is what lights the cell walls violet near the moon
  // window. N.L and the falloff follow URP's Lighting.hlsl [inferred: the BakedSet shader body is compiled only].
  dynLight(m, dyn) {
    if (!(dyn > 0)) return;
    const L = this.dynLights || (this.dynLights = { pos: [], col: [], range: [] });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDyn = { value: dyn }; sh.uniforms.uDynPos = { value: L.pos }; sh.uniforms.uDynCol = { value: L.col }; sh.uniforms.uDynRange = { value: L.range };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDynP; varying vec3 vDynN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvDynP = (modelMatrix * vec4(transformed, 1.0)).xyz; vDynN = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDynP; varying vec3 vDynN; uniform float uDyn; uniform vec3 uDynPos[${DYN_N}]; uniform vec3 uDynCol[${DYN_N}]; uniform float uDynRange[${DYN_N}];`)
        .replace('vec3 outgoingLight = reflectedLight.indirectDiffuse;', `vec3 outgoingLight = reflectedLight.indirectDiffuse;
  { vec3 n = normalize(vDynN); vec3 acc = vec3(0.0);
    for (int i = 0; i < ${DYN_N}; i++) { vec3 d = uDynPos[i] - vDynP; float d2 = max(dot(d, d), 1e-4); float f = d2 / (uDynRange[i] * uDynRange[i]); float s = clamp(1.0 - f * f, 0.0, 1.0);
      acc += uDynCol[i] * (s * s / d2) * max(dot(n, d * inversesqrt(d2)), 0.0); }
    outgoingLight += diffuseColor.rgb * acc * uDyn; }`);
    };
    m.customProgramCacheKey = () => 'bakedset-dyn';
  }
  markerAt(path, slice) { const m = slice.meta.markers[path]; return m ? new THREE.Vector3().fromArray(m.p) : new THREE.Vector3(); }
  setAmbient(a) {
    if (this.keys) { this.keys.booking.visible = a === BD.bookingAmbient; this.keys.cell.visible = a === BD.cellAmbient; } this.hemi.color.setRGB(...a[0], THREE.SRGBColorSpace); this.hemi.groundColor.setRGB(...a[2], THREE.SRGBColorSpace); this.hemi.intensity = 1.6 * (a === BD.cellAmbient ? BD.setGain.Cell : BD.setGain.Booking); }
  clip(re) { return this.clips && this.clips.find(c => re.test(c.name)); }
  play(re, loop = true) { if (!this.mixer) return; const c = this.clip(re); if (!c) return; if (this.action) this.action.fadeOut(0.2); this.action = this.mixer.clipAction(c); this.action.reset(); this.action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); this.action.clampWhenFinished = true; this.action.fadeIn(0.2).play(); }
  begin(arrest) {
    this.photos = []; this.T = arrest.o.T; this.rec = arrest.record;
    this.crew = (arrest.record.crew && arrest.record.crew.length ? arrest.record.crew : [{ s: 0, n: '' }]).slice(0, 4);
    this.cur = -1; this.suspect(0);
  }
  // one suspect per player in roster order (BustedDirector: Shots 9 s each, ShotScale 0.8 with >= 2 players): placard
  // name, the player's palette (PlayerAvatar.ApplyPalette), the mugshot pose from the start
  suspect(i) {
    this.cur = i; this.shot = 0;
    const p = this.crew[i], rec = this.rec, c = this.placardCv.getContext('2d');
    c.clearRect(0, 0, 512, 256); c.fillStyle = '#fff'; c.textAlign = 'center';
    c.font = '600 54px Fredoka, sans-serif'; c.fillText(p.n || this.T('net.player', (p.s | 0) + 1), 256, 70);
    c.font = '500 30px Fredoka, sans-serif'; c.fillText(rec.finisher >= 1 ? this.T('ending.placard.finisher', rec.finisher) : this.T('ending.placard.number', rec.booking || ''), 256, 122); c.fillText(this.T('ending.placard.time', runClock(rec.seconds)), 256, 160);
    c.fillStyle = '#f9c52f'; c.font = '600 28px Fredoka, sans-serif'; c.fillText(this.T('ending.placard.charge'), 256, 222);
    this.placardTex.needsUpdate = true;
    if (this.tints) { const s = STRIPE[(p.s | 0) & 3], b = BEANIE[(p.s | 0) & 3];
      for (const m of this.tints.stripe) m.color.setRGB(s[0], s[1], s[2], THREE.SRGBColorSpace); for (const m of this.tints.beanie) m.color.setRGB(b[0], b[1], b[2], THREE.SRGBColorSpace);
      if (this.robot) { this.robot.setPaint(PAINTS[(p.s | 0) & 3]); if (LOCAL_LOOK.look && (p.s | 0) === LOCAL_LOOK.seat) setRobotLook(this.robot.paint, LOCAL_LOOK.look, LOCAL_LOOK.P, LOCAL_LOOK.L); } }   // drop 14: the local player's CUSTOMIZE look
    this.placeAvatar('booking', 0);
    this.play(/^Idle$/);
    this.done = {}; if (this.pose) { this.pose.reset(); this.pose.mugshotBegin(this.board, SHOT.front); }
  }
  once(k) { if (this.done[k]) return false; this.done[k] = true; return true; }
  placeAvatar(where, yaw) {
    if (!this.avatar) return;
    const p = where === 'booking' ? this.pt.mark : this.pt.spots[0];
    if (this.avatarRest) { this.avatarNode.position.copy(this.avatarRest.p); this.avatarNode.quaternion.copy(this.avatarRest.q); }   // the mugshot turn rotates this node
    this.avatar.position.copy(p); this.avatar.rotation.set(0, yaw, 0);   // the avatar faces -z, toward the set cameras
    if (where !== 'booking' && this.q && this.q.spots[0]) this.avatar.quaternion.copy(this.q.spots[0]);   // EnterCell: SetPositionAndRotation(spot.position, spot.rotation)
  }
  // BustedDirector.Dolly(from, to, fromFov, toFov, k): lerp the position, slerp the rotation, lerp the fov (k clamped)
  dolly(from, to, f0, f1, k) {
    k = clamp01(k); const cam = this.cam, a = this.pt[from], b = this.pt[to], qa = this.q[from], qb = this.q[to];
    cam.position.lerpVectors(a, b, k);
    if (qa && qb) cam.quaternion.slerpQuaternions(qa, qb, k); else cam.lookAt(b);
    cam.fov = f0 + (f1 - f0) * k;
  }
  // BustedDirector.Shake: 0.42 s after the bars shut, 0.03 m x (1-u)^2 along right (sin 76 t) and up (cos, x0.7)
  shake(since) {
    const u = since / 0.42; if (!(u >= 0 && u < 1)) return;
    const amp = 0.03 * (1 - u) * (1 - u), w = since * 40 * 1.9, cam = this.cam;
    const r = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    cam.position.addScaledVector(r, Math.sin(w) * amp).addScaledVector(up, Math.cos(w) * amp * 0.7);
  }
  // a mugshot: render the booking camera into a small target and keep it as a PNG data URL
  capture() {
    const r = this.o.renderer, w = 320, h = 240;
    const cam = this.cam.clone(); cam.aspect = w / h; cam.updateProjectionMatrix();
    let px;
    // Bug 13 (drop 10): through the live frame's grade (post.capture), so the polaroid is not darker / harsher than the scene
    if (this.o.post && this.o.post.capture) px = this.o.post.capture(this.scene, cam, w, h);
    else { const rt = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace }), prev = r.getRenderTarget(); r.setRenderTarget(rt); r.render(this.scene, cam); r.setRenderTarget(prev); px = new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, px); rt.dispose(); }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    c.putImageData(img, 0, 0);
    try { this.photos.push(cv.toDataURL('image/png')); } catch (e) { }
  }
  update(dt, t, b, arrest) {
    if (this.mixer) this.mixer.update(dt);
    if (this.pose) this.pose.update(dt);            // PlayerAvatar LateUpdate poses on top of the clip
    const cam = this.cam; cam.aspect = innerWidth / innerHeight;
    if (t < b.strip) {                                                  // booking room
      const n = this.crew.length, scale = n >= 2 ? 0.8 : 1, len = (b.strip - b.shots) / n, raw = Math.max(0, t - b.shots);
      const i = Math.min(n - 1, Math.floor(raw / len)); if (i !== this.cur) this.suspect(i);
      const s = (raw - i * len) / scale, k = inOutCubic(clamp01(s / SHOT.pushIn));
      this.dolly('bookWide', 'book', BD.bookingFov + 5, BD.bookingFov, k); this.setAmbient(BD.bookingAmbient);
      if (this.pose) {
        if (s >= SHOT.front && this.once('blink1')) this.pose.mugshotBlink();
        if (s >= SHOT.turn && this.once('turn')) this.pose.mugshotTurn(SHOT.turnLen);
        if (s >= SHOT.profile && this.once('blink2')) this.pose.mugshotBlink();
        if (s >= SHOT.peek && this.once('peek')) this.pose.mugshotPeek();
      }
      if (this.shot === 0 && s >= SHOT.front) { this.shot = 1; this.flash(arrest); this.capture(); arrest.photoShow(this.photos[this.photos.length - 1]); }
      if (this.shot === 1 && s >= SHOT.card1 && this.once('card1')) arrest.photoFly();
      if (this.shot === 1 && s >= SHOT.profile) { this.shot = 2; this.flash(arrest); this.capture(); arrest.photoShow(this.photos[this.photos.length - 1]); }
      if (this.shot === 2 && s >= SHOT.card2 && this.once('card2')) arrest.photoFly();
      this.board.visible = true;
    } else {                                                             // cell
      this.board.visible = false;
      const c = Math.max(0, t - b.cell), a = Math.max(0, t - b.after);
      this.setAmbient(BD.cellAmbient);
      // beat 5: Dolly(cellWide -> cellCamera, fov+4 -> fov, OutCubic(c / 4.2)); beat 6: Pull = Dolly(cellCamera -> cellPull, InOutCubic(a / 8.5))
      if (t < b.after) this.dolly('cellWide', 'cell', BD.cellFov + 4, BD.cellFov, outCubic(c / 4.2));
      else this.dolly('cell', 'cellPull', BD.cellFov, BD.cellPullFov, inOutCubic(a / BD.pullLen));
      this.shake(c - 1.5 - 0.95);
      if (this.cellPlaced !== true) { this.cellPlaced = true; if (this.pose) { this.pose.mugshotEnd(); } this.placeAvatar('cell', 0); this.play(/^Idle$/); if (this.pose) this.pose.cellBegin(true); }   // the cell marks several spots (Cell/Spots); this port seats one avatar, the last suspect (gap)
      if (this.pose && c >= 1.5 + 0.95 && this.once('startle')) this.pose.cellStartle();      // the bars finish shutting
      if (this.pose && a >= 0.5 && this.once('shrug')) this.pose.cellShrug();
      // bars slam at 1.5 s, bolt turns at 0.62 s after it, the bulb swings
      const slam = c - 1.5, open = barsTravel(slam) * BD.barsOpenOffset;
      for (const m of this.parts.door || []) m.matrix.copy(m.userData.base).premultiply(new THREE.Matrix4().makeTranslation(open, 0, 0));
      const bk = clamp01((slam - 0.62) / 0.16), boltM = new THREE.Matrix4().makeTranslation(open, 0, 0);
      for (const m of this.parts.bolt || []) { const p = new THREE.Vector3().setFromMatrixPosition(m.userData.base); m.matrix.copy(boltM).multiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)).multiply(new THREE.Matrix4().makeRotationZ(BD.boltTurn * bk * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).multiply(m.userData.base); }
      const sw = slam > 0 ? bulbSwing(slam) : 0;
      for (const m of this.parts.bulb || []) { const p = new THREE.Vector3().setFromMatrixPosition(m.userData.base); m.matrix.makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationZ(sw * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).multiply(m.userData.base); }
    }
    cam.updateProjectionMatrix();
  }
  flash(arrest) {
    const el = arrest.el && arrest.el.querySelector('.aWhite'); if (!el) return;
    this.o.sfx('UiClick', { vol: 1.1 });
    el.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
  }
  end() { this.cellPlaced = false; if (this.pose) { this.pose.mugshotEnd(); this.pose.cellEnd(); } if (this.action) this.action.stop(); }
}
