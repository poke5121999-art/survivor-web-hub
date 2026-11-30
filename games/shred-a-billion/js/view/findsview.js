// World view of the finds and vault events: loose golden notes / relics / the Jackpot Crate (exported prefabs), the treasure
// chest with its beacon (TreasureChest: settle, lid 0.7 s to -108 deg, leave 0.8 s), the Golden Pallet (rise 1.2 s, sink 1.5 s),
// ceiling vents of the Money Delivery (flap -88 deg, hose slides 0.8 s), Gold Teller lamps (one per prize) and the FINDS board
// niches (silhouette until found). Numbers: rules/finds.md §A-E, rules/events.md §A.
import * as THREE from 'three';
import { coinify, coinifyMoneyAtlas, coinGeometry, coinAtlas, tierTint } from './coin.js';
import { loadSlice } from './scenegraph.js';
import { CHEST } from '../sim/finds.js';
import { T } from '../sim/i18n.js';

// FINDS board tag card (Game.World.Boards.BoardTooltip on LobbyBoards/RelicBoard/Face/Tooltip, text from
// RelicBoard.Describe): shown while the player aims at a niche within range 7. Card placed in face-local metres (x to the
// viewer's right, y up from the board root): left of the niche when it fits inside bounds (centre 0.725,1.65 half
// 2.175,1.85) at niche y + h/4, else right of it (or clamped) one niche-height + gap above; depth 0.438 in front; show
// damps at 18/s in, 12/s out, position at 20/s, scale 0.92 -> 1 (OutBack). Card size and colours measured on the owner
// clip 2:04:10-12 [inferred: the card prefab's RectTransform size is not in the dumps].
const TIP = { range: 7, gap: 0.12, half: [0.37, 0.45], bc: [0.725, 1.65], bh: [2.175, 1.85], depth: 0.438, w: 1.9, h: 0.86, px: 540,
  bg: '#3a4aa0', pill: '#1c2146', ok: '#ffc83d', bad: '#f04d4d', text: '#ffffff', dim: '#c9cdf0' };
const LAYER = ['board.layer.bill', 'board.layer.stack', 'board.layer.bundle', 'board.layer.brick', 'board.layer.crate'];
class BoardTip {
  constructor(scene) {
    const cv = this.cv = document.createElement('canvas'); cv.width = Math.round(TIP.w * TIP.px); cv.height = Math.round(TIP.h * TIP.px);
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(TIP.w, TIP.h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.mesh.rotation.y = Math.PI / 2; this.mesh.visible = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.show = 0; this.key = ''; this.at = null; this.pos = new THREE.Vector3();
  }
  draw(t) {
    const c = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, P = W / TIP.w / 1000;   // canvas px per mm
    c.clearRect(0, 0, W, H);
    const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    c.fillStyle = TIP.bg; rr(4, 4, W - 8, H - 8, 34 * P); c.fill();
    c.textBaseline = 'top'; let y = 40 * P; const x = 60 * P;
    c.fillStyle = t.tag; c.font = `600 ${64 * P}px Fredoka, sans-serif`; c.fillText(t.tagLine, x, y); y += 88 * P;
    c.fillStyle = TIP.text; c.font = `700 ${132 * P}px Fredoka, sans-serif`; c.fillText(t.title, x, y, W - 2 * x); y += 156 * P;
    c.font = `600 ${80 * P}px Fredoka, sans-serif`; c.fillText(t.desc, x, y, W - 2 * x); y += 100 * P;
    if (t.detail) { c.fillStyle = TIP.dim; c.font = `500 ${64 * P}px Fredoka, sans-serif`; c.fillText(t.detail, x, y, W - 2 * x); y += 88 * P; }
    if (t.action) { c.font = `700 ${78 * P}px Fredoka, sans-serif`; const aw = c.measureText(t.action).width + 70 * P; y += 12 * P;
      c.fillStyle = TIP.pill; rr(x - 10 * P, y, aw, 118 * P, 40 * P); c.fill(); c.fillStyle = t.ok ? TIP.ok : TIP.bad; c.fillText(t.action, x + 25 * P, y + 22 * P); }
    this.tex.needsUpdate = true;
  }
  // RelicBoard.Describe(index, ref tip) by relic state (seated / dug out / hint / deeper)
  describe(r, st) {
    const g = r.glow || { r: 1, g: 0.8, b: 0.4 }, mixw = (v) => Math.round(255 * ((1 - v) * 0.25 + v));
    const accent = st === 'found' ? `rgb(${mixw(g.r)},${mixw(g.g)},${mixw(g.b)})` : '#bfc3d6';   // tagLine = accent 25 % toward white; Palette.Locked off the board
    const layer = T(LAYER[Math.max(0, Math.min(4, r.minTier | 0))]);
    if (st === 'found') { const m = (r.modifiers || [])[0]; return { tag: accent, tagLine: T('board.relics.tag_found'), title: T(r.nameKey).toUpperCase(),
      desc: T(r.descKey, m ? '+' + Math.round(m.value * 100) + '%' : ''), detail: T(r.loreKey), action: T('board.relics.permanent'), ok: true }; }
    if (st === 'out') return { tag: accent, tagLine: T('board.relics.tag_out'), title: T('board.relics.unknown'), desc: T('board.relics.out'), action: T('board.relics.bring'), ok: true };
    if (st === 'hint') return { tag: accent, tagLine: T('board.relics.tag_hint'), title: T('board.relics.unknown'), desc: T('board.relics.hides', layer), detail: T('board.relics.keep'), action: T('board.relics.rare'), ok: true };
    return { tag: accent, tagLine: T('board.relics.tag_empty'), title: T('board.relics.empty'), desc: T('board.relics.deeper', layer), action: T('board.relics.dig', layer), ok: false };
  }
  update(dt, game, cam, root, niches) {
    let hit = null;
    if (root && niches && niches.length && cam) {
      const fx = niches[0].at.x, o = cam.position, d = (this.dv || (this.dv = new THREE.Vector3())).set(0, 0, -1).applyQuaternion(cam.quaternion);
      if (Math.hypot(o.x - root.x, o.z - root.z) <= TIP.range && d.x < -1e-3) {
        const k = (fx - o.x) / d.x, py = o.y + d.y * k, pz = o.z + d.z * k;
        for (const n of niches) if (Math.abs(pz - n.at.z) <= TIP.half[0] && Math.abs(py - n.at.y) <= TIP.half[1]) { hit = n; break; }
      }
    }
    if (hit && game.data.relics) {
      const r = game.data.relics.find(x => x.id === hit.id);
      if (r) {
        const st = game.finds.relicState(r), key = hit.id + '|' + st;
        if (key !== this.key) { this.key = key; this.draw(this.describe(r, st)); }
        // BoardTooltip.Show placement, face-local (u = metres to the viewer's right = -world z, v = up from the root)
        const u = -(hit.at.z - root.z), v = hit.at.y - root.y, w = TIP.w, h = TIP.h;
        const right = u + TIP.half[0] + TIP.gap + w / 2, left = u - TIP.half[0] - TIP.gap - w / 2;
        const xmax = TIP.bh[0] + TIP.bc[0] - w / 2, xmin = TIP.bc[0] - TIP.bh[0] + w / 2;
        let x, y;
        if (left < xmin) { x = right <= xmax ? right : Math.min(xmax, Math.max(xmin, left)); y = v + TIP.half[1] + TIP.gap + h / 2; } else { x = left; y = v + h * 0.25; }
        y = Math.min(TIP.bc[1] + TIP.bh[1] - h / 2, Math.max(TIP.bc[1] - TIP.bh[1] + h / 2, y));
        const target = (this.tv || (this.tv = new THREE.Vector3())).set(root.x + TIP.depth, root.y + y, root.z - x);
        if (!this.vis && this.show <= 0.05) this.pos.copy(target); else this.pos.lerp(target, 1 - Math.exp(-20 * dt));
        this.vis = true;
      } else this.vis = false;
    } else this.vis = false;
    this.show += ((this.vis ? 1 : 0) - this.show) * (1 - Math.exp(-(this.vis ? 18 : 12) * dt));
    const m = this.mesh; m.visible = this.show > 0.01;
    if (m.visible) { const k = this.show, c1 = 1.70158, ob = 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
      m.material.opacity = k; m.position.copy(this.pos); m.scale.setScalar(0.92 + 0.08 * Math.min(1, Math.max(0, ob))); }
  }
}

const sm = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
function group(slice, filter, relRe) {
  const g = new THREE.Group();
  for (const m of slice.group.children) {
    if (filter && !filter(m.userData.path)) continue;
    const c = m.clone(); c.material = m.material.clone(); c.matrixAutoUpdate = false; c.userData = { ...m.userData, base: m.matrix.clone() };
    if (relRe) c.userData.base = m.matrix.clone();
    g.add(c);
  }
  g.matrixAutoUpdate = true;
  for (const c of g.children) c.matrix.copy(c.userData.base);
  return g;
}

// Game/ChestGlow and Game/ChestBeam are custom shaders; their material floats drive these ports (the shader code is not in the
// build): glow = radial falloff^1.8 with 5 swirling hue spokes, shimmer 0.18; beam = camera-facing strip 0.95 wide x 3.6 tall,
// hue span 0.45, sat 0.55, soft 0.5 edges, pulse by beats (ChestBeacon: 4 beats every 0.32 s, rest 1.5 s)
function chestShaders(src) {
  const glow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uHue: { value: 0 }, uA: { value: 1 }, uFall: { value: 1.8 }, uSpokes: { value: 5 }, uSwirl: { value: 0.3 }, uSat: { value: 0.8 }, uInt: { value: 0.5 }, uShim: { value: 0.18 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; uniform float uT,uHue,uA,uFall,uSpokes,uSwirl,uSat,uInt,uShim;
      vec3 hsv(float h,float s,float v){ vec3 k=clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0,0.0,1.0); return v*mix(vec3(1.0),k,s); }
      void main(){ float r = length(vP.xz)*2.0; float a = pow(max(1.0-r,1e-6), uFall) * clamp(1.0-(vP.y+0.5),0.0,1.0);
        float ang = r < 1e-4 ? 0.0 : atan(vP.z, vP.x);
        float sp = 0.6 + 0.4*sin(ang*uSpokes + uT*uSwirl*6.2831 + r*3.0);
        float sh = 1.0 + uShim*sin(uT*9.0 + r*12.0);
        gl_FragColor = vec4(hsv(fract(uHue + ang/6.2831), uSat, 1.0) * a * sp * sh * uInt * uA, 1.0); }` });
  const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uHue: { value: 0 }, uA: { value: 1 }, uPulse: { value: 0 }, uH: { value: 3.6 }, uW: { value: 0.95 }, uSpan: { value: 0.45 }, uSat: { value: 0.55 }, uInt: { value: 0.9 }, uSoft: { value: 0.5 }, uBase: { value: 0.3 } },
    vertexShader: `uniform float uH,uW; varying vec2 vUv; void main(){ vUv = vec2(position.x+0.5, position.y);
      vec4 c = modelViewMatrix * vec4(0.0, position.y*uH, 0.0, 1.0); c.x += position.x*uW; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vUv; uniform float uT,uHue,uA,uPulse,uSpan,uSat,uInt,uSoft,uBase;
      vec3 hsv(float h,float s,float v){ vec3 k=clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0,0.0,1.0); return v*mix(vec3(1.0),k,s); }
      void main(){ float e = 1.0 - abs(vUv.x*2.0-1.0); float edge = smoothstep(0.0, uSoft, e); float fade = pow(max(1.0-vUv.y, 1e-6), 1.4);
        float a = edge * fade * (uBase + (1.0-uBase)*(0.6+0.4*uPulse));
        gl_FragColor = vec4(hsv(fract(uHue + vUv.y*uSpan - uT*0.05), uSat, 1.0) * a * uInt * uA, 1.0); }` });
  return { glow, beam };
}

export class FindsView {
  constructor(scene) { this.scene = scene; this.t = 0; this.pool = new Map(); }
  // metals (chest gold coins / brass / iron, URP Lit Metallic .7-.9) reflect the hall (an env captured once in main)
  setEnv(env) {
    if (!env || !this.chest) return; this.env = env;
    this.chest.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && m.metalness >= 0.5) { m.envMap = env; m.envMapIntensity = 1; m.needsUpdate = true; } });
  }
  stepStream(dt, game, on) {
    const N = this.stN, P = this.stP, V = this.stV, L = this.stL, R = this.stR, f = game.field;
    if (on) { this.stAcc += dt * 20; while (this.stAcc >= 1) { this.stAcc--; for (const v of this.ventList) { const i = this.stI; this.stI = (i + 1) % N;
      const a = Math.random() * 6.283, c = Math.random() * 0.061;   // 3.5 deg cone
      P[i * 3] = v.pos.x + (Math.random() - 0.5) * 0.3; P[i * 3 + 1] = v.pos.y - 1.6 - 0.4; P[i * 3 + 2] = v.pos.z + (Math.random() - 0.5) * 0.3;
      V[i * 3] = Math.cos(a) * c * 12; V[i * 3 + 1] = -12; V[i * 3 + 2] = Math.sin(a) * c * 12; L[i] = 1.6; R[i * 2] = Math.random() * 6.283; R[i * 2 + 1] = 0.9 + Math.random() * 0.3;
      const t = tierTint(Math.random() < 0.55 ? 0 : Math.random() < 0.6 ? 1 : 2); this.stC[i * 3] = t[0]; this.stC[i * 3 + 1] = t[1]; this.stC[i * 3 + 2] = t[2]; } } }
    let n = 0; const im = this.stream;
    for (let i = 0; i < N; i++) { if (L[i] <= 0) continue; L[i] -= dt; V[i * 3 + 1] -= 7.5 * dt;
      P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
      const ground = f.heightAt(P[i * 3], P[i * 3 + 2]); if (L[i] <= 0 || (Number.isFinite(ground) && P[i * 3 + 1] < ground)) { L[i] = 0; continue; }
      R[i * 2] += dt * 9; this.stQ.setFromEuler(this.stE.set(R[i * 2], R[i * 2] * 0.7, 0)); const k = R[i * 2 + 1]; this.stS.set(k, k, k);
      this.stM.compose(this.stX.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), this.stQ, this.stS);
      im.instanceColor.setXYZ(n, this.stC[i * 3], this.stC[i * 3 + 1], this.stC[i * 3 + 2]);
      im.setMatrixAt(n++, this.stM); }
    im.count = n; im.visible = n > 0; if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
  setChestTier(n) {
    this.chestTier = n; if (!this.lidMats) return;
    const m = this.lidMats[Math.max(0, Math.min(4, n - 1))];
    if (Array.isArray(this.lid.material)) { const a = this.lid.material.slice(); a[0] = m; this.lid.material = a; } else this.lid.material = m;
  }
  async load() {
    const [gn, rel, ch, pal, cr, dl] = await Promise.all(['gnote', 'relics', 'chest', 'pallet', 'crate', 'delivery'].map(n => loadSlice('./art/' + n + '/')));
    this.src = { gn, rel, ch, pal, cr };
    // drop 10 reskin (owner override): the golden note is a golden coin stack, crates and pallets carry coins
    for (const sl of [gn, pal, cr, dl]) if (sl && sl.group) { coinify(sl.group); coinifyMoneyAtlas(sl.group); }
    // chest: body + inside fixed, lid hinged at its node origin
    this.chest = group(ch); this.chest.visible = false; this.scene.add(this.chest);
    // TreasureChest/Model/InnerLight (level0 Light, read with UnityPy: point, sRGB (1, .82, .46), range 4.5, y 0.54), driven
    // up to innerLightPeak 6 while open (x1 in three units, matched to f09). It lights the coins and the lid lining.
    this.innerLight = new THREE.PointLight(new THREE.Color().setRGB(1, 0.82, 0.46, THREE.SRGBColorSpace), 0, 4.5, 2);
    this.innerLight.position.set(0, 0.54, 0); this.chest.add(this.innerLight);
    this.lid = this.chest.children.find(c => /Lid\/Mesh$/.test(c.userData.path));
    this.inside = this.chest.children.find(c => /Inside\/Mesh$/.test(c.userData.path) && c.material.name === 'M_ChestGold');   // coins: inner light while open (PopFx peaks at 6)
    this.beacon = this.chest.children.filter(c => /Beacon\//.test(c.userData.path));
    this.cs = chestShaders();
    // drop 14: chest TIER look from the project (TreasureChest.lidByLevel, level0 pid 121018: only the LID material changes per
    // chest level; the body is shared): L1 M_ChestWood (as built), L2 M_ChestLid2 teal-green (0.180, 0.549, 0.478), L3 M_ChestLid3
    // blue (0.208, 0.341, 0.659), L4 M_ChestLid4 purple (0.431, 0.247, 0.620), L5 M_ChestLid5 crimson (0.620, 0.169, 0.212); the
    // painted lids have no base texture, the chest_wood normal map, smoothness 0.42. Swapped once when the chest changes.
    this.chestTier = 0;
    if (this.lid) { const m0 = Array.isArray(this.lid.material) ? this.lid.material[0] : this.lid.material;
      this.lidMats = [m0, ...[[0.180, 0.549, 0.478], [0.208, 0.341, 0.659], [0.431, 0.247, 0.620], [0.620, 0.169, 0.212]].map(c => new THREE.MeshStandardMaterial({
        color: new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace), roughness: 0.58, metalness: 0, normalMap: m0.normalMap || null }))]; }
    for (const b of this.beacon) b.material = /Glow$/.test(b.userData.path) ? this.cs.glow : this.cs.beam;
    const glowMat = (m) => new THREE.MeshBasicMaterial({ map: m.map || null, color: m.color.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    // pallet + beams
    this.pallet = group(pal); this.pallet.visible = false; this.scene.add(this.pallet);
    for (const b of this.pallet.children.filter(c => /Beam\//.test(c.userData.path))) b.material = glowMat(b.material);
    // delivery vents (16): frame + inner static, flap and hose move
    this.vents = new Map();
    for (const m of dl.group.children) {
      const k = /Vents\/(Vent_\d+_\d+)\//.exec(m.userData.path); if (!k) continue;
      const c = m.clone(); c.matrixAutoUpdate = false; c.userData = { ...m.userData, base: m.matrix.clone() }; c.matrix.copy(m.matrix); this.scene.add(c);
      if (!this.vents.has(k[1])) this.vents.set(k[1], { parts: [], pos: null });
      const v = this.vents.get(k[1]); v.parts.push(c);
      if (/\/Frame$/.test(m.userData.path)) v.pos = new THREE.Vector3().setFromMatrixPosition(m.matrix);
    }
    this.ventList = [...this.vents.values()].filter(v => v.pos);
    // drop 14: the delivery STREAM (level0 Live/VaultEvents/Delivery, DeliveryFx + one Stream ParticleSystem per hatch: mesh
    // particles of the bundle mesh, start speed 12 down a 3.5 deg cone, gravity 7.5, life 1.6 s, 85 / s per hatch). Web: the
    // pile's coin (owner override), one InstancedMesh for all 16 hoses (one draw), 20 / s per hose [deviation: cost], a coin
    // ends when it reaches the money under it. Typed arrays, no allocation per frame; drawn only while a coin flies.
    { const N = this.stN = 512, g = coinGeometry({ r: 0.13, h: 0.03, seg: 10 }); g.translate(0, -0.015, 0);
      const im = this.stream = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: coinAtlas(false) }), N); im.count = 0; im.visible = false; im.frustumCulled = false;
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.scene.add(im);
      this.stP = new Float32Array(N * 3); this.stV = new Float32Array(N * 3); this.stL = new Float32Array(N); this.stR = new Float32Array(N * 2); this.stC = new Float32Array(N * 3); this.stI = 0; this.stAcc = 0;
      this.stM = new THREE.Matrix4(); this.stQ = new THREE.Quaternion(); this.stE = new THREE.Euler(); this.stS = new THREE.Vector3(); this.stX = new THREE.Vector3(); }
    // relic board niches + teller lamps are passed in by main (dynamic meshes of the hall)
    return this;
  }
  // one Group per world item (loose note / relic / crate)
  itemGroup(it) {
    let g = this.pool.get(it.id);
    if (g) return g;
    if (it.kind === 'note') g = group(this.src.gn);
    else if (it.kind === 'relic') g = group(this.src.rel, p => new RegExp(`/${it.id}/Model`).test(p));
    else g = group(this.src.cr);
    g.userData.kind = it.kind; this.scene.add(g); this.pool.set(it.id, g);
    return g;
  }
  setBoard(niches) { this.niches = niches;       // [{id, mesh, mat, base color}]
    for (const n of niches) n.at = new THREE.Vector3().setFromMatrixPosition(n.mesh.matrixWorld.equals(new THREE.Matrix4()) ? n.mesh.matrix : n.mesh.matrixWorld).add(new THREE.Vector3(0, 0.12, 0));   // the niche's centre sits a little above the relic model [inferred]
    this.tip = this.tip || new BoardTip(this.scene);
    // RelicNiche.emptyMark ("?") while the relic is not seated, and the name on the niche's label plate once it is
    // (owner 2:04:10: purple-grey "?" in the empty niches, "LUCKY PENNY" / "MONEY CLIP" in dark ink on the gold plates)
    const plane = (w, h, cw, ch) => { const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.y = Math.PI / 2; this.scene.add(m); return { m, cv, tex }; };
    const q = document.createElement('canvas'); q.width = q.height = 128; { const c = q.getContext('2d'); c.fillStyle = '#c4b3dc'; c.font = '700 112px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 64, 70); }
    const qTex = new THREE.CanvasTexture(q); qTex.colorSpace = THREE.SRGBColorSpace;
    for (const n of niches) {
      const p0 = new THREE.Vector3().setFromMatrixPosition(n.mesh.matrix);
      n.q = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: qTex, transparent: true, depthWrite: false })); n.q.rotation.y = Math.PI / 2;
      n.q.position.set(p0.x + 0.02, p0.y + 0.2, p0.z); this.scene.add(n.q);
      n.label = plane(0.66, 0.11, 512, 86); n.label.m.position.set(-11.639 + 0.006, p0.y - 0.155, p0.z); n.labelText = null;
    } }
  setLamps(lamps) { this.lamps = lamps; }          // [{i, mesh}]
  update(dt, game, cam) {
    this.t += dt;
    if (this.tip) { const rb = game.markers && game.markers.relicBoard; this.tip.update(dt, game, cam, rb ? (this.rbV || (this.rbV = new THREE.Vector3())).fromArray(rb) : null, this.niches); }
    const F = game.finds, live = new Set();
    for (const it of F.items) {
      if (it.state !== 'loose' && it.state !== 'held' && it.state !== 'flying') continue;
      const g = this.itemGroup(it); live.add(it.id); g.visible = true;
      const spin = it.state === 'held' ? 0 : this.t * 0.8 + (it.id.length * 1.7);
      const bob = it.state === 'held' ? 0 : 0.06 * Math.sin(this.t * 2 + it.id.length);
      g.position.set(it.pos[0], it.pos[1] + bob + (it.kind === 'note' ? 0.05 : 0), it.pos[2]);
      g.rotation.set(it.kind === 'note' ? (it.state === 'held' ? -1.1 : -0.25) : 0, it.state === 'held' ? Math.atan2(cam.position.x - it.pos[0], cam.position.z - it.pos[2]) + 0.5 : spin, 0);
      g.scale.setScalar(it.state === 'held' ? (it.kind === 'note' ? 0.55 : it.kind === 'crate' ? 0.6 : 0.7) : it.kind === 'note' ? 1.6 : 1);
    }
    for (const [id, g] of this.pool) if (!live.has(id)) g.visible = false;
    // chest
    const c = F.chest;
    this.chest.visible = !!c && c.state !== 'gone';
    if (this.chest.visible) {
      let s = 1, lidA = 0;
      if (c.state === 'opening') { const t = c.t; s = t < CHEST.squat ? 1 - 0.08 * Math.sin(t / CHEST.squat * Math.PI) : 1; lidA = sm((t - CHEST.squat) / CHEST.lid); }
      else if (c.state === 'open') lidA = 1;
      else if (c.state === 'leaving') { lidA = 1 - sm(c.t / 0.3); s = Math.max(0.001, 1 - sm(c.t / CHEST.leave)); }
      if ((c.n | 0) !== this.chestTier) this.setChestTier(c.n | 0);
      this.chest.position.set(c.x, c.curY, c.z); this.chest.rotation.set(0, -c.yaw * Math.PI / 180, 0); this.chest.scale.setScalar(s);
      if (this.inside && this.inside.material.emissive) { const k = c.state === 'opening' ? lidA : c.state === 'open' ? 1 : c.state === 'leaving' ? 1 - sm(c.t / 0.3) : 0; this.inside.material.emissive.setRGB(0.55 * k, 0.38 * k, 0.06 * k); }
      { const k = c.state === 'opening' ? lidA : c.state === 'open' ? 1 : c.state === 'leaving' ? 1 - sm(c.t / 0.3) : 0; this.innerLight.intensity = 6 * k; }   // x1: x2 blew out the lid lining against f09
      if (this.lid) { const r = new THREE.Matrix4().makeRotationX(108 * Math.PI / 180 * lidA)   /* Unity lidOpenEuler (-108,0,0); the z flip negates X rotations */; this.lid.matrix.copy(this.lid.userData.base).multiply(r); }
      const beam = c.state === 'buried' || c.state === 'ready', hue = (this.t * 0.06) % 1;
      // beacon anchor (TreasureChest.Beacon): (x, max(surfaceY, y + exposed*height) + 0.04, z), light 1 - 0.9*smoothstep(exposed)
      const surf = game.field.heightAt(c.x, c.z), anchor = Math.max(isFinite(surf) ? surf : c.curY, c.y + c.exposed * CHEST.h) + 0.04;
      const dy = (anchor - c.curY - 0.79) / Math.max(0.001, s);
      const ph = this.t % (4 * 0.32 + 1.5), beat = ph < 4 * 0.32 ? Math.max(0, 1 - (ph % 0.32) / 0.2) : 0, light = 1 - 0.9 * sm(c.exposed);
      for (const m of [this.cs.glow, this.cs.beam]) { m.uniforms.uT.value = this.t; m.uniforms.uHue.value = hue; m.uniforms.uA.value = light; }
      this.cs.beam.uniforms.uPulse.value = beat;
      for (const b of this.beacon) { b.visible = beam; b.matrix.makeTranslation(0, dy, 0).multiply(b.userData.base); }
    }
    // events: pallet
    const s = game.vaultEvents.s;
    const pal = s.kind === 2 && s.pos;
    this.pallet.visible = !!pal;
    if (pal) {
      const rise = sm(s.elapsed / 1.2), sink = s.claimedAt >= 0 ? sm((s.elapsed - s.claimedAt - 0.5) / 1.5) : sm((s.elapsed - s.duration) / 1.5);
      const y = s.pos[1] - 1.7 * (1 - rise) - 1.7 * sink;
      this.pallet.position.set(s.pos[0], y, s.pos[2]); this.pallet.rotation.y = this.t * 0.4;
      const warn = s.duration - s.elapsed < 6 && s.claimedAt < 0 ? 0.6 + 0.4 * Math.sin(this.t * 12) : 1;
      for (const b of this.pallet.children) if (/Beam\//.test(b.userData.path)) { b.material.opacity = 0.35 * (0.7 + 0.3 * Math.sin(this.t * 0.8 * Math.PI * 2)) * warn * (1 - sink); b.visible = s.claimedAt < 0; }
    }
    // delivery: flaps open and hoses slide down while it pumps
    const dlv = s.kind === 1, open = dlv ? sm((s.elapsed - 1.6) / 0.5) : 0, hose = dlv ? sm((s.elapsed - 2.1) / 0.8) * (s.elapsed > s.duration - 2 ? sm((s.duration - s.elapsed) / 0.8) : 1) : 0;
    for (const v of this.ventList) for (const p of v.parts) {
      if (/\/Flap\//.test(p.userData.path)) { const piv = new THREE.Vector3(v.pos.x - 0.65, v.pos.y, v.pos.z); const r = new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z).multiply(new THREE.Matrix4().makeRotationZ(-88 * Math.PI / 180 * open)).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z)); p.matrix.copy(r).multiply(p.userData.base); }
      else if (/\/Hose\//.test(p.userData.path)) p.matrix.copy(new THREE.Matrix4().makeTranslation(0, -1.6 * hose, 0)).multiply(p.userData.base);
    }
    this.stepStream(dt, game, dlv && hose > 0.95 && s.elapsed < s.duration - 2.2);
    // teller lamps: one lamp per prize paid
    if (this.lamps) for (const l of this.lamps) { const on = l.i < F.fed, blink = l.i === F.fed ? 0.5 + 0.5 * Math.sin(this.t * 4) : 0; l.mesh.material.color.setRGB(on ? 1.6 : 0.35 + 0.5 * blink, on ? 1.25 : 0.3 + 0.4 * blink, on ? 0.45 : 0.25); }
    if (this.niches) for (const n of this.niches) {
      const found = game.econ.relics.has(n.id);
      if (found === n.found) continue;                                    // only on a change (no per-frame strings)
      n.found = found; n.mesh.visible = found; n.mesh.material.color.copy(n.color);
      if (n.q) n.q.visible = !found;
      if (n.label) { const txt = found ? (() => { const r = (game.data.relics || []).find(x => x.id === n.id); return r ? T(r.nameKey).toUpperCase() : ''; })() : '';
        if (txt !== n.labelText) { n.labelText = txt; const c = n.label.cv.getContext('2d'); c.clearRect(0, 0, 512, 86); if (txt) { c.fillStyle = '#3a2a0c'; c.font = '700 58px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 256, 46, 490); } n.label.tex.needsUpdate = true; }
        n.label.m.visible = !!txt; }
    }
  }
  ventPoints() { return this.ventList.map(v => [v.pos.x, v.pos.y - 1.6, v.pos.z]); }
}
