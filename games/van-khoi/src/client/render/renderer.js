// World renderer. Passes by preset:
//   low : one forward pass straight to the canvas (sky, opaque, cutout, water blended), tonemap + grade in the shaders.
//   med : sun/moon shadow map 1024 (48 m) -> HDR scene RT -> copy -> water with refraction/depth/foam -> bloom -> composite.
//   high: as med, shadow 2048 (72 m), MSAA x4, half-res SSAO, god rays.
//   low and med end with FXAA (render audit #19): low draws the world into an sRGB target instead of the canvas, med
//   composites into an 8-bit target; one full-screen pass then antialiases onto the canvas. noAA = true turns it off (A/B).
import * as THREE from '../../../vendor/three.module.min.js?v=20261223a';
import { makeRain } from './rain.js?v=20261223a';
import { LAYERS, ID } from '../../shared/blocks.js?v=20261223a';
import { paintLayers, TEXS as TS, PIXEL } from '../../shared/textures.js?v=20261223a';
import { atmosphere } from './atmosphere.js?v=20261223a';
import * as S from './shaders.js?v=20261223a';
import { hash2 } from '../../shared/hash.js?v=20261223a';
import { buildLod, buildHorizon, buildCityLod } from './farlod.js?v=20261223a';
import { Flora, L_FLORA } from '../flora-view.js?v=20261223a';
import { FACE_LAYER } from '../../shared/blocks.js?v=20261223a';

export const PRESETS = {
  // fog: distance where the fog is about half; horizon: [samples per side, metres per sample] of the far terrain
  low: { flora: 26, view: 5, fog: 210, horizon: [128, 10], scale: 0.7, dprCap: 1.5, shadow: 0, post: false, ssao: false, rays: false, msaa: 0, fxaa: 1, bump: 0, wind: 1 },
  med: { flora: 44, view: 8, fog: 300, horizon: [128, 12], scale: 0.85, dprCap: 2, shadow: 1024, shadowR: 48, post: true, ssao: false, rays: false, msaa: 0, fxaa: 1, bump: 1, wind: 1 },
  high: { flora: 64, view: 12, fog: 360, horizon: [144, 12], scale: 1, dprCap: 2, shadow: 2048, shadowR: 72, post: true, ssao: true, rays: true, msaa: 4, fxaa: 0, bump: 1, wind: 1 },
};
const L_OPAQUE = 1, L_CUTOUT = 2, L_LIQUID = 3;
// the quads' index pattern (0 1 2 0 2 3, +4 per quad), one cached array per type, grown when needed: each group's
// index is a view of it, not a new array filled per rebuild (16-bit while the group has at most 65536 vertices)
const QI = { u16: new Uint16Array(0), u32: new Uint32Array(0) };
function quadIndex(q) {
  const big = q * 4 > 65536, k = big ? 'u32' : 'u16';
  if (QI[k].length < q * 6) {
    const n = Math.max(q, big ? 32768 : 16384), arr = big ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
    for (let i = 0; i < n; i++) { const v = i * 4, j = i * 6; arr[j] = v; arr[j + 1] = v + 1; arr[j + 2] = v + 2; arr[j + 3] = v; arr[j + 4] = v + 2; arr[j + 5] = v + 3; }
    QI[k] = arr;
  }
  return QI[k].subarray(0, q * 6);
}
// a column part's bounds in 1/16 block (x0 y0 z0 x1 y1 z1), kept on the part
function partBounds(p) {
  const a = p.a; let x0 = 65535, y0 = 65535, z0 = 65535, x1 = 0, y1 = 0, z1 = 0;
  for (let i = 0, e = p.verts * 4; i < e; i += 4) { const x = a[i], y = a[i + 1], z = a[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  return [x0, y0, z0, x1, y1, z1];
}

function noiseTexture() {   // 256x256 tileable value noise, 4 channels of different scales, for clouds and water
  const N = 256, d = new Uint8Array(N * N * 4);
  const tn = (x, y, p, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, tx = fx * fx * (3 - 2 * fx), ty = fy * fy * (3 - 2 * fy); const w = a => ((a % p) + p) % p; const h = (a, b) => hash2(w(a), w(b), s) / 4294967296; const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), e = h(x0 + 1, y0 + 1); return (a + (b - a) * tx) * (1 - ty) + (c + (e - c) * tx) * ty; };
  const fbm = (x, y, base, s) => { let v = 0, a = 0.5, p = base; for (let i = 0; i < 5; i++) { v += tn(x * p / N, y * p / N, p, s + i) * a; a *= 0.5; p *= 2; } return v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = fbm(x, y, 4, 1) * 255 / 0.97; d[o + 1] = fbm(x, y, 8, 9) * 255 / 0.97; d[o + 2] = fbm(x, y, 16, 17) * 255 / 0.97; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const pseudo = n => { const x = Math.sin(n * 12.9898 + Math.random() * 78.233) * 43758.5453; return x - Math.floor(x); };

export class WorldRenderer {
  constructor(canvas, presetName = 'low') {
    this.canvas = canvas;
    this.gl3 = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    // a shader that fails to compile or link is a crash for the gates: three only logs it, so report it to window.__errors too
    // (once per program; three's own detailed log still goes to the console)
    this.gl3.debug.onShaderError = (gl, program, vs, fs) => {
      const log = s => (gl.getShaderInfoLog(s) || '').trim().split('\n')[0], msg = `shader error: ${log(fs) || log(vs) || gl.getProgramInfoLog(program) || 'link failed'}`;
      if (typeof window !== 'undefined' && window.__errors && window.__errors.length < 200) window.__errors.push(msg); console.error('THREE.WebGLProgram:', msg);
    };
    this.r = this.gl3; this.r.autoClear = false;
    // three's painter sorts, returning -1/0/1: its own return a.z - b.z, a float that the sort builtin boxes into a new
    // heap number on every compare (alloc profile, idle M5 #2). Same order.
    this.r.setOpaqueSort((a, b) => a.groupOrder !== b.groupOrder ? (a.groupOrder < b.groupOrder ? -1 : 1) : a.renderOrder !== b.renderOrder ? (a.renderOrder < b.renderOrder ? -1 : 1) : a.material.id !== b.material.id ? (a.material.id < b.material.id ? -1 : 1) : a.z !== b.z ? (a.z < b.z ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    this.r.setTransparentSort((a, b) => a.groupOrder !== b.groupOrder ? (a.groupOrder < b.groupOrder ? -1 : 1) : a.renderOrder !== b.renderOrder ? (a.renderOrder < b.renderOrder ? -1 : 1) : a.z !== b.z ? (a.z > b.z ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;   // render() updates the world matrices once a frame, not once per pass
    this.tv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; this.stats = { calls: 0, tris: 0 };
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1200);
    this.camera.layers.enable(L_OPAQUE); this.camera.layers.enable(L_CUTOUT); this.camera.layers.enable(L_LIQUID); this.camera.layers.enable(4); this.camera.layers.enable(L_FLORA);
    const atlasData = paintLayers(LAYERS);
    this.layerColor = LAYERS.map((_, L) => { let r = 0, g = 0, b = 0, n = 0; for (let i = L * TS * TS * 4; i < (L + 1) * TS * TS * 4; i += 16) { if (atlasData[i + 3] < 128) continue; r += atlasData[i]; g += atlasData[i + 1]; b += atlasData[i + 2]; n++; } return [r, g, b].map(v => Math.pow(v / Math.max(1, n) / 255, 2.2)); });
    const atlas = new THREE.DataArrayTexture(atlasData, TS, TS, LAYERS.length);
    atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.NearestFilter; atlas.anisotropy = 8; atlas.needsUpdate = true;
    if (PIXEL) { const tm = new URLSearchParams(location.search).get('texmin'); atlas.minFilter = tm === 'near' ? THREE.NearestFilter : tm === 'nmip' ? THREE.NearestMipmapLinearFilter : THREE.LinearMipmapLinearFilter; }   // ?tex=pixel: nearest mag keeps texels crisp near, linear mips average them far (nearest-mip shimmered)
    this.atlas = atlas;
    this.noise = noiseTexture();
    const U = this.u = {
      uAtlas: { value: atlas }, uNoise: { value: this.noise }, uTime: { value: 0 }, uWind: { value: 1 },
      uZenith: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3() }, uMoonCol: { value: new THREE.Vector3() }, uAmbSky: { value: new THREE.Vector3() }, uAmbGround: { value: new THREE.Vector3() }, uBounce: { value: new THREE.Vector3() },
      uKeyDir: { value: new THREE.Vector3() }, uKeyCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uFogDist: { value: 100 },
      uShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uUseShadow: { value: 0 }, uShadowTexel: { value: 1 / 1024 },
      uBump: { value: 0 }, uBevel: { value: PIXEL ? 0 : 1 }, uPixel: { value: PIXEL ? 1 : 0 }, uPixFm: { value: new Float32Array([0.39, 0.44, 0.34, 0.905, 0.9, 1, 0, 0]) }, uCutout: { value: 0 }, uBevelK: { value: Float32Array.from({ length: 256 }, (_, i) => (LAYERS[i] && /grass|dirt|sand|snow|gravel|clay|redsand|leaves|path|water|lava/.test(LAYERS[i]) ? 0.15 : 1)) },
      uDirect: { value: 1 }, uSrgbOut: { value: 0 }, uExposure: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      uSceneColor: { value: null }, uSceneDepth: { value: null }, uRefract: { value: 0 }, uNear: { value: 0.08 }, uFar: { value: 1200 },
      uLavaLayer: { value: LAYERS.indexOf('lava') },
      uUnder: { value: 0 }, uUnderK: { value: 0.15 }, uSurfY: { value: 0 }, uWaterCol: { value: new THREE.Vector3(0.03, 0.15, 0.18) }, uRain: { value: 0 }, uWet: { value: 0 }, uRip: { value: [new THREE.Vector4(0, 0, 9, 0), new THREE.Vector4(0, 0, 9, 0), new THREE.Vector4(0, 0, 9, 0)] }, cameraPosition: { value: new THREE.Vector3() }, uLodNear: { value: 80 }, uLodFog: { value: 1 }, uCave: { value: 0 },
      cameraPosition: { value: new THREE.Vector3() }, uLodNear: { value: 80 }, uLodFog: { value: 1 }, uCave: { value: 0 }, uHeld: { value: 0 }, uFlashP: { value: new THREE.Vector4(0, -999, 0, 1) }, uFlashC: { value: new THREE.Vector3() },
    };
    const mat = (vs, fs, extra = {}) => new THREE.RawShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: U, glslVersion: THREE.GLSL3, ...extra });
    this.matOpaque = mat(S.BLOCK_VS, S.BLOCK_FS);
    this.matCutout = mat(S.BLOCK_VS, S.BLOCK_FS, { side: THREE.DoubleSide });
    this.matCutout.onBeforeRender = () => {};
    this.matLiquid = mat(S.WATER_VS, S.WATER_FS, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const du = { uAtlas: U.uAtlas, uCutout: { value: 0 } }, du2 = { uAtlas: U.uAtlas, uCutout: { value: 1 } };
    this.matDepth = new THREE.RawShaderMaterial({ vertexShader: S.DEPTH_VS, fragmentShader: S.DEPTH_FS, uniforms: du, glslVersion: THREE.GLSL3 });
    this.matDepthCut = new THREE.RawShaderMaterial({ vertexShader: S.DEPTH_VS, fragmentShader: S.DEPTH_FS, uniforms: du2, glslVersion: THREE.GLSL3, side: THREE.DoubleSide });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat(S.SKY_VS, S.SKY_FS, { side: THREE.BackSide, depthWrite: false }));
    sky.frustumCulled = false; sky.renderOrder = -1; this.scene.add(sky); this.sky = sky;
    // full-screen passes
    this.fsScene = new THREE.Scene(); this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsQuad.frustumCulled = false; this.fsScene.add(this.fsQuad);
    const fsm = (fs, uniforms, extra = {}) => new THREE.RawShaderMaterial({ vertexShader: S.FS_VS, fragmentShader: fs, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, ...extra });
    this.copyMat = fsm(S.COPY_FS, { tColor: { value: null }, tDepth: { value: null } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.ssaoMat = fsm(S.SSAO_FS, { tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() } });
    this.downMat = fsm(S.BLOOM_DOWN_FS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.upMat = fsm(S.BLOOM_UP_FS, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.compMat = fsm(S.COMPOSITE_FS, { tScene: { value: null }, tDepth: { value: null }, tAO: { value: null }, tBloom: { value: null }, uUseAO: { value: 0 }, uUseBloom: { value: 1 }, uUseRays: { value: 0 },
      uUnder: U.uUnder, uTime: U.uTime, uExposure: U.uExposure, uBloomMix: { value: 0.09 }, uSat: { value: 1.08 }, uSunUV: { value: new THREE.Vector2() }, uSunVis: { value: 0 }, uRayCol: { value: new THREE.Vector3() }, uLift: U.uLift, uGain: U.uGain });
    this.fxaaMat = fsm(S.FXAA_FS, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.fxaaLin = fsm(S.FXAA_FS, this.fxaaMat.uniforms, { defines: { SRGB_IN: 1 } });
    this.flora = new Flora(U);   // M7: instanced undergrowth, one draw call per 2x2 column group that has some
    this.parts = new Map(); this.groups = new Map(); this.dirtyGroups = new Set(); this.dirtyAt = new Map(); this.center = null; this.gpuMs = 0;
    this.time = 0.35;
    this.setPreset(presetName);
  }

  setPreset(name) {
    this.presetName = name; const p = this.p = PRESETS[name];
    this.view = p.view;
    this.u.uFogDist.value = p.fog; this.flora.setRange(p.flora);
    this.u.uLodNear.value = p.view * 16 - 12; this.u.uLodFog.value = 0.45;   // the upper part of a landmark keeps more contrast than the terrain (farlod.js)
    this.u.uBump.value = PIXEL ? 0 : p.bump; this.u.uDirect.value = p.post ? 0 : 1;
    for (const m of [this.matOpaque, this.matCutout]) { if (p.post) delete m.defines.LOW; else m.defines.LOW = 1; m.needsUpdate = true; }
    this.u.uUseShadow.value = p.shadow ? 1 : 0;
    this.disposeTargets();
    if (!p.shadow) {   // the block shader still declares a shadow sampler: bind a cleared 1x1 depth texture to it
      const rt = new THREE.WebGLRenderTarget(1, 1); rt.depthTexture = new THREE.DepthTexture(1, 1); rt.depthTexture.compareFunction = THREE.LessEqualCompare;
      this.shadowRT = rt; this.u.uShadow.value = rt.depthTexture; this.r.setRenderTarget(rt); this.r.clear(true, true, true); this.r.setRenderTarget(null);
    }
    if (p.shadow) {
      const rt = new THREE.WebGLRenderTarget(p.shadow, p.shadow);
      rt.depthTexture = new THREE.DepthTexture(p.shadow, p.shadow); rt.depthTexture.compareFunction = THREE.LessEqualCompare;
      rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter;
      this.shadowRT = rt; this.u.uShadow.value = rt.depthTexture; this.u.uShadowTexel.value = 1 / p.shadow;
      const R = p.shadowR; this.shadowCam = new THREE.OrthographicCamera(-R, R, R, -R, 1, 400);
      this.shadowCam.layers.disableAll();
    }
    this.resize();
  }
  disposeTargets() { for (const k of ['shadowRT', 'sceneRT', 'waterRT', 'aoRT', 'aaRT']) if (this[k]) { this[k].dispose(); this[k] = null; } for (const b of [...(this.bloom || []), ...(this.bloomUp || [])]) b.dispose(); this.bloom = []; this.bloomUp = []; }

  resize(w = innerWidth, h = innerHeight) {
    const p = this.p, pr = Math.min(devicePixelRatio, p.dprCap) * p.scale;
    this.pixelRatio = pr; this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const W = Math.round(w * pr), H = Math.round(h * pr);
    for (const k of ['sceneRT', 'waterRT', 'aoRT', 'aaRT']) if (this[k]) { this[k].dispose(); this[k] = null; }
    for (const b of [...this.bloom, ...this.bloomUp]) b.dispose(); this.bloom = []; this.bloomUp = [];
    this.aaW = W; this.aaH = H;
    if (!p.post) return;
    const mk = (samples) => { const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples }); rt.depthTexture = new THREE.DepthTexture(W, H); rt.depthTexture.type = THREE.FloatType; return rt; };   // 32-bit float depth: coarser depth made the water fail its depth test in bands
    this.sceneRT = mk(p.msaa); this.waterRT = mk(0);
    if (p.ssao) this.aoRT = new THREE.WebGLRenderTarget(W >> 1, H >> 1);
    let bw = W >> 1, bh = H >> 1;
    for (let i = 0; i < 5; i++) { const o = { type: THREE.HalfFloatType }; this.bloom.push(new THREE.WebGLRenderTarget(Math.max(1, bw), Math.max(1, bh), o)); this.bloomUp.push(new THREE.WebGLRenderTarget(Math.max(1, bw), Math.max(1, bh), o)); bw >>= 1; bh >>= 1; }
  }

  // far LOD silhouettes of grand structures (drawn with the opaque layer, skipped by the shadow pass)
  addLandmarks(sites) {
    this.lods = this.lods || [];
    for (const s of sites) if (s.grand) {
      const col = id => this.layerColor[FACE_LAYER[id * 6 + 3]];
      const ms = s.plan ? buildCityLod(s, col, this.u) : [buildLod(s, col, this.u, this.presetName === 'low' ? 3 : 2)];   // a planned city: ≤ 4 quadrant meshes
      for (const m of ms) { m.layers.set(4); this.scene.add(m); this.lods.push(m); }
    }
  }

  // --- columns -------------------------------------------------------------------------------------------------
  // Columns are drawn in 2x2 groups: one geometry per batch (opaque, cutout, liquid) per group, rebuilt by
  // concatenating the columns' vertex arrays when one of them changes (review / R15: draw calls).
  setColumn(cx, cz, m) { this.parts.set(cx + ',' + cz, m); this.markGroup(cx, cz); }
  dropColumn(cx, cz) { if (this.parts.delete(cx + ',' + cz)) this.markGroup(cx, cz); }
  hasColumn(cx, cz) { return this.parts.has(cx + ',' + cz); }
  get columns() { return this.parts; }
  markGroup(cx, cz) { const g = Math.floor(cx / 2) + ',' + Math.floor(cz / 2); if (!this.dirtyGroups.has(g)) { this.dirtyGroups.add(g); this.dirtyAt.set(g, performance.now()); } }
  // Streaming at 22-30 m/s (M6 train, sprint flight) a new row of columns lands every half second. Rebuilt as they
  // came, six whole groups a frame in arrival order, a group was concatenated and uploaded again for each of its 4
  // columns. Now: a group waits (at most WAIT ms) while a column of it inside the view
  // is still missing, then the dirty groups go nearest first, those ahead of the camera before those behind, until
  // the frame's vertex budget is spent (one group at least). Index arrays and bounds are not rebuilt per group.
  rebuildGroups(budget = this.view >= 10 ? 160000 : 90000) {
    if (!this.dirtyGroups.size) return 0;
    const now = performance.now(), WAIT = 300, c = this.center, V2 = this.view * this.view, cam = this.camera, e = cam.matrixWorld.elements;
    const px = cam.position.x, pz = cam.position.z, fl = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / fl, fz = -e[10] / fl;
    const cand = this._cand || (this._cand = []); cand.length = 0;
    for (const g of this.dirtyGroups) {
      const i = g.indexOf(','), gx = +g.slice(0, i), gz = +g.slice(i + 1);
      if (c && now - this.dirtyAt.get(g) < WAIT) {   // a column of it still on its way: wait for it instead of rebuilding twice
        let wait = false;
        for (let k = 0; k < 4 && !wait; k++) { const cx = gx * 2 + (k & 1), cz = gz * 2 + (k >> 1); if ((cx - c[0]) ** 2 + (cz - c[1]) ** 2 <= V2 && !this.parts.has(cx + ',' + cz)) wait = true; }
        if (wait) continue;
      }
      const dx = gx * 32 + 16 - px, dz = gz * 32 + 16 - pz;
      cand.push([Math.hypot(dx, dz) - 0.5 * Math.max(0, dx * fx + dz * fz), g, gx, gz]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    let n = 0, verts = 0;
    for (const [, g, gx, gz] of cand) {
      if (n && verts >= budget) break;
      n++; this.dirtyGroups.delete(g); this.dirtyAt.delete(g);
      verts += this.buildGroup(g, gx, gz);
    }
    return n;
  }
  buildGroup(g, gx, gz) {
    const old = this.groups.get(g); if (old) for (const m of old) { this.scene.remove(m); m.geometry.dispose(); }
    const meshes = []; let total = 0;
    for (const [key, mat, layer] of [['opaque', this.matOpaque, L_OPAQUE], ['cutout', this.matCutout, L_CUTOUT], ['liquid', this.matLiquid, L_LIQUID]]) {
      const list = [];
      for (let k = 0; k < 4; k++) { const cx = gx * 2 + (k & 1), cz = gz * 2 + (k >> 1), m = this.parts.get(cx + ',' + cz); if (m && m[key]) list.push([m[key], (k & 1) * 256, (k >> 1) * 256]); }
      if (!list.length) continue;
      let verts = 0; for (const [p] of list) verts += p.verts;
      total += verts;
      const a = new Uint16Array(verts * 4), b = new Uint8Array(verts * 4); let o = 0;
      // bounds in 1/16 block, from each part's own bounds (computed once per part, not per rebuild)
      let x0 = 65535, y0 = 65535, z0 = 65535, x1 = 0, y1 = 0, z1 = 0;
      for (const [p, ox, oz] of list) {
        a.set(p.a, o * 4); b.set(p.b, o * 4); if (ox || oz) for (let i = o * 4, e = (o + p.verts) * 4; i < e; i += 4) { a[i] += ox; a[i + 2] += oz; } o += p.verts;
        const bb = p.bb || (p.bb = partBounds(p));
        if (bb[0] + ox < x0) x0 = bb[0] + ox; if (bb[3] + ox > x1) x1 = bb[3] + ox; if (bb[1] < y0) y0 = bb[1]; if (bb[4] > y1) y1 = bb[4]; if (bb[2] + oz < z0) z0 = bb[2] + oz; if (bb[5] + oz > z1) z1 = bb[5] + oz;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('a', new THREE.BufferAttribute(a, 4)); geo.setAttribute('b', new THREE.BufferAttribute(b, 4));
      geo.setIndex(new THREE.BufferAttribute(quadIndex(verts / 4), 1));
      // a sphere around what the group really holds (not a fixed r = 100 one): the camera and the shadow pass cull
      // groups behind the view, below the ground or outside the shadow box (acceptance M5 #1: high > 2 M tris)
      const hx = (x1 - x0) / 32, hy = (y1 - y0) / 32, hz = (z1 - z0) / 32;   // half extents in blocks (a.xyz is 1/16 block)
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 32, (y0 + y1) / 32, (z0 + z1) / 32), Math.hypot(hx, hy, hz) + 1.5);
      const wx = gx * 32, wz = gz * 32;   // and its box in world space: cullGroups() tests it per pass instead of the sphere
      const box = new THREE.Box3(new THREE.Vector3(wx + x0 / 16 - 1.5, y0 / 16 - 1.5, wz + z0 / 16 - 1.5), new THREE.Vector3(wx + x1 / 16 + 1.5, y1 / 16 + 1.5, wz + z1 / 16 + 1.5));
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(gx * 32, 0, gz * 32); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      mesh.frustumCulled = false; mesh.userData.box = box; mesh.userData.on = true;
      mesh.layers.set(layer); if (layer === L_LIQUID) mesh.renderOrder = 2;
      this.scene.add(mesh); meshes.push(mesh);
    }
    const fm = this.flora.build(this.parts, gx, gz); if (fm) { this.scene.add(fm); meshes.push(fm); }
    if (meshes.length) this.groups.set(g, meshes); else this.groups.delete(g);
    this.gList = null; this.drawRAt = null;   // new meshes: the dense-site cut is applied again
    return total;
  }
  // compile the programs of objects not drawn yet against the world pass's target (its colour space is part of the
  // program key: compiled against the canvas, the draw into the scene target would still need its own program)
  warm(objs) {
    const r = this.r, t = this.p.post ? this.sceneRT : this.aaTarget(); if (this.p.post && !t) return false;
    const was = r.getRenderTarget(); r.setRenderTarget(t || null);
    for (const o of objs) { try { r.compile(o, this.camera, this.scene); } catch (e) { /* compiled on first draw, as before */ } }
    r.setRenderTarget(was); return true;
  }
  // per pass: a group mesh is drawn when the dense-site cut keeps it and its box meets the camera's frustum (the box,
  // not three's bounding sphere: a 32 m group 80 m tall has a 47 m sphere, which let the shadow pass draw twice the
  // groups it needs). One flat list, no allocation per frame.
  cullGroups(cam) {
    let L = this.gList;
    if (!L) { L = this.gList = []; for (const ms of this.groups.values()) for (const m of ms) L.push(m); }
    const fr = this._fr || (this._fr = new THREE.Frustum()), pm = this._pm || (this._pm = new THREE.Matrix4());
    fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const cp = this.camera.position, px = cp.x, py = cp.y, pz = cp.z, fr2 = this.p.flora * this.p.flora;
    for (let i = 0; i < L.length; i++) {
      const m = L[i], u = m.userData; let v = u.on && fr.intersectsBox(u.box);
      if (v && u.flora) { const b = u.box, dx = Math.max(b.min.x - px, 0, px - b.max.x), dy = Math.max(b.min.y - py, 0, py - b.max.y), dz = Math.max(b.min.z - pz, 0, pz - b.max.z); v = dx * dx + dy * dy + dz * dz <= fr2; }   // undergrowth: only within the preset's range
      m.visible = v;
    }
  }
  // keep a column only within view + 2; returns how many were dropped
  prune(ccx, ccz) {
    let n = 0; const R = this.view + 2; this.center = [ccx, ccz];
    for (const k of [...this.parts.keys()]) { const [x, z] = k.split(',').map(Number); if ((x - ccx) ** 2 + (z - ccz) ** 2 > R * R) { this.dropColumn(x, z); n++; } }
    return n;
  }

  // horizon terrain from horizon.worker.js; palette per surface class (see the worker)
  setHorizon(d) {
    const L = n => this.layerColor[LAYERS.indexOf(n)], mul = (c, k) => c.map(v => v * k);
    const pal = [mul(L('grass_top'), 0.85), L('sand'), L('stone'), L('snow'), L('redrock'), mul(L('water'), 0.6), mul(L('bamboo_leaves'), 0.7), L('redsand'), mul(L('clay'), 0.8)];
    const split = this.presetName === 'low', keep = this.horizon && this.horizon.userData.split === split ? this.horizon.userData.material : null;
    if (this.horizon) { this.scene.remove(this.horizon); for (const m of this.horizon.children) m.geometry.dispose(); if (!keep) this.horizon.userData.material.dispose(); }
    this.horizon = buildHorizon(d, pal, this.u, split, keep); this.horizon.userData.split = split; this.horizon.traverse(o => o.layers.set(4)); this.scene.add(this.horizon);
  }
  // underground factor 0..1 from the game (sky light at the camera); eased so walking into a cave fades
  set caveTarget(v) { this._caveT = v; }
  // weather (Addendum 12): w = {rain, storm, fog, wind} from shared/weather.js, eased; rain streaks on layer 4
  setWeather(w) { this._wx = w; if (!this.rain) { this.rain = makeRain(this.p.view <= 6 ? 1800 : 6000); this.rain.layers.set(4); this.scene.add(this.rain); } }

  // the camera eye is inside water (on: bool, depth: metres of water above the eye); eased in updateAtmos
  setUnderwater(on, depth = 0) { this._uwT = on ? 1 : 0; this._uwD = depth; if (on) this.u.uSurfY.value = this.camera.position.y + depth; }
  // a splash ripple on the water surface at (x, z); amp in metres (0.03 soft .. 0.08 hard); three live at most, oldest replaced
  addRipple(x, z, amp = 0.05) {
    const R = this.u.uRip.value; let k = 0;
    for (let i = 0; i < R.length; i++) { if (R[i].w <= 0) { k = i; break; } if (R[i].z > R[k].z) k = i; }
    R[k].set(x, z, 0, amp);
  }
  // lightning: a bolt at azimuth az (rad) and distance dist (m) from the camera; flash, bolt billboard, then onThunder(dist)
  strike(az = Math.random() * 6.2832, dist = 300 + Math.pow(Math.random(), 1.5) * 3200) {
    const W = this.wx || (this.wx = { rain: 0, storm: 0, fog: 0, flash: 0 });
    W.flashT = 0; W.flash = 1; W.flashK = 1 - 0.5 * Math.min(1, dist / 3500);
    this.buildBolt(az, dist);
    this.onThunder && this.onThunder(dist, az);
  }
  // The bolt: a jagged ribbon (stem + two branches) in a vertical plane facing the camera at strike time, at most 420 m
  // away (angular size kept for farther strikes). Two additive meshes share the shape: a thin white core and a wide blue
  // glow. Geometry is allocated once; a strike only rewrites the position arrays.
  initBolt() {
    const SEG = 18, BR = 2, BSEG = 7, quads = SEG + BR * BSEG, mk = (r, g, b, op) => {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(quads * 4 * 3), idx = new Uint16Array(quads * 6);
      for (let i = 0; i < quads; i++) { const v = i * 4, j = i * 6; idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], j); }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mat = new THREE.MeshBasicMaterial({ transparent: true, forceSinglePass: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }); mat.color.setRGB(r, g, b);
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 6; m.layers.set(4); m.visible = false; this.scene.add(m); return m;
    };
    this.bolt = { SEG, BR, BSEG, core: mk(5, 5, 5.5), glow: mk(0.5, 0.8, 2.2) };
    this.bolt.glow.renderOrder = 5;
  }
  buildBolt(az, dist) {
    if (!this.bolt) this.initBolt();
    const B = this.bolt, cam = this.camera.position, D = Math.min(dist, 420), el = Math.min(1.0, Math.max(0.18, Math.atan(650 / dist)));
    const dx = Math.cos(az), dz = Math.sin(az), sx = -dz, sz = dx;   // direction to the strike and its horizontal perpendicular
    const bx = cam.x + dx * D, bz = cam.z + dz * D, topY = cam.y + D * Math.tan(el), botY = cam.y - D * 0.03;
    const amp = D * 0.03, drift = (Math.random() - 0.5) * D * 0.12;
    const pts = this._boltPts || (this._boltPts = new Float32Array((B.SEG + 1) * 2));   // stem points (u across, y up)
    for (let i = 0; i <= B.SEG; i++) { const t = i / B.SEG, edge = i === 0 || i === B.SEG ? 0 : 1; pts[i * 2] = drift * t + (Math.random() - 0.5) * 2 * amp * edge; pts[i * 2 + 1] = topY + (botY - topY) * t + (Math.random() - 0.5) * D * 0.012 * edge; }
    for (const [mesh, hw] of [[B.core, D * 0.0035], [B.glow, D * 0.016]]) {
      const P = mesh.geometry.attributes.position.array; let q = 0;
      const seg = (u0, y0, u1, y1, w0, w1) => {   // one quad between two points
        let nu = y1 - y0, ny = -(u1 - u0); const l = Math.hypot(nu, ny) || 1; nu /= l; ny /= l;
        const put = (u, y, w) => { for (const sgn of [-1, 1]) { P[q++] = bx + sx * (u + nu * w * sgn); P[q++] = y + ny * w * sgn; P[q++] = bz + sz * (u + nu * w * sgn); } };
        put(u0, y0, w0); put(u1, y1, w1);
      };
      for (let i = 0; i < B.SEG; i++) { const t = i / B.SEG; seg(pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3], hw * (1 - 0.55 * t), hw * (1 - 0.55 * (t + 1 / B.SEG))); }
      for (let b = 0; b < B.BR; b++) {   // branches leave the stem partway down and wander sideways and down
        const k = 4 + ((b * 5 + (pts[2] > 0 ? 1 : 0)) % 7), dir = b === 0 ? 1 : -1; let u = pts[k * 2], y = pts[k * 2 + 1];
        const len = (topY - botY) * 0.5 / B.BSEG;
        for (let i = 0; i < B.BSEG; i++) { const nu = u + dir * len * (0.15 + 0.5 * pseudo(b * 31 + i * 7 + k)) * 0.8 + (pseudo(i * 13 + b) - 0.5) * amp * 0.5, ny = y - len * (0.6 + pseudo(i * 17 + b * 3) * 0.5); seg(u, y, nu, ny, hw * 0.55 * (1 - i / B.BSEG), hw * 0.55 * (1 - (i + 1) / B.BSEG)); u = nu; y = ny; }
      }
      mesh.geometry.attributes.position.needsUpdate = true;
    }
    B.core.visible = B.glow.visible = true;
  }
  // --- frame ---------------------------------------------------------------------------------------------------
  updateAtmos(dt) {
    const a = this.atmos = atmosphere(this.time), U = this.u;
    U.uZenith.value.fromArray(a.zenith); U.uHorizon.value.fromArray(a.horizon); U.uSunDir.value.fromArray(a.sunDir); U.uSunCol.value.fromArray(a.sunCol);
    U.uMoonDir.value.fromArray(a.moonDir); U.uMoonCol.value.fromArray(a.moonCol); U.uAmbSky.value.fromArray(a.ambSky); U.uAmbGround.value.fromArray(a.ambGround);
    // Per frame. Number uniforms are stored only when they changed and vectors are scaled through their fields: a
    // uniform's value is a tagged field, so each store of a fractional number, and each fractional argument to
    // set() / multiplyScalar(), boxed a new double (at night and in rain, where the factors are not 0 or 1: idle
    // allocation, acceptance M6 #1). The eased weather values settle on a fixed number, and then nothing is stored.
    U.uKeyDir.value.fromArray(a.keyDir); U.uKeyCol.value.fromArray(a.keyCol); if (U.uNight.value !== a.night) U.uNight.value = a.night;
    { const ex = 1 + a.night * 0.7; if (U.uExposure.value !== ex) U.uExposure.value = ex; }
    { const cv = U.uCave.value, c2 = cv + ((this._caveT || 0) - cv) * Math.min(1, dt * 1.5); if (c2 !== cv) U.uCave.value = c2; }
    const W = this.wx || (this.wx = { rain: 0, storm: 0, fog: 0, flash: 0 }), T = this._wx || W, e = Math.min(1, dt * 0.4);
    W.rain += (T.rain - W.rain) * e; W.storm += (T.storm - W.storm) * e; W.fog += (T.fog - W.fog) * e;
    // the ground stays wet after the rain: it soaks up with the rain and dries over about 90 s
    W.wet = W.wet === undefined ? W.rain : W.rain > W.wet ? W.wet + (W.rain - W.wet) * Math.min(1, dt * 0.6) : Math.max(W.rain, W.wet - dt / 90);
    if (U.uRain.value !== W.rain) U.uRain.value = W.rain; if (U.uWet.value !== W.wet) U.uWet.value = W.wet;
    if (W.storm > 0.3 && !this.noStrikes && Math.random() < dt * 0.08 * W.storm) {   // most strikes in front of the player
      const cd = this.camera.getWorldDirection(this._v3 || (this._v3 = new THREE.Vector3())), front = Math.atan2(cd.z, cd.x);
      this.strike(Math.random() < 0.65 ? front + (Math.random() - 0.5) * 2.2 : Math.random() * 6.2832);
    }
    // flash envelope: a hard strike with a weaker return stroke ~0.14 s later; 'Giảm chớp sáng' gets one slow soft pulse instead
    W.flashT = (W.flashT === undefined ? 9 : W.flashT) + dt;
    { const t = W.flashT; W.flash = (this.reduceFlash ? Math.max(0, 1 - t * 2.5) : t > 0.6 ? 0 : Math.max(Math.exp(-t * 11), t > 0.14 ? 0.75 * Math.exp(-(t - 0.14) * 11) : 0)) * (W.flashK || 1); }
    if (this.bolt) { const B = this.bolt, on = W.flashT < 0.6 && W.flash > 0.02, op = Math.min(1, W.flash * 1.3) * (this.reduceFlash ? 0.35 : 1); B.core.visible = B.glow.visible = on; B.core.material.opacity = op; B.glow.material.opacity = op * 0.7; }
    const R3 = U.uRip.value; for (let i = 0; i < R3.length; i++) if (R3[i].w > 0) { R3[i].z += dt; if (R3[i].z > 3.5) R3[i].w = 0; }
    // underwater: the fog density grows with depth (visibility 20 m at the surface, 12 m from ~6 m down), its colour follows the daylight
    { const uw = U.uUnder; uw.value += ((this._uwT || 0) - uw.value) * Math.min(1, dt * 12); if (Math.abs(uw.value - (this._uwT || 0)) < 0.004) uw.value = this._uwT || 0; }
    const dim = 1 - 0.5 * W.rain - 0.25 * W.storm, grey = 0.55 * W.rain + 0.2 * W.storm;
    { const sk = 0.4 + 0.6 * dim; for (let i = 0; i < 2; i++) { const u = i ? U.uHorizon.value : U.uZenith.value, l = (u.x + u.y + u.z) / 3; u.x = (u.x + (l - u.x) * grey) * sk; u.y = (u.y + (l - u.y) * grey) * sk; u.z = (u.z + (l - u.z) * grey) * sk; } }   // no array or closure per frame
    { const s1 = 0.55 + 0.45 * dim, s2 = 0.6 + 0.4 * dim, s3 = dim * dim, A = U.uAmbSky.value, G = U.uAmbGround.value, S = U.uSunCol.value, K = U.uKeyCol.value;
      A.x *= s1; A.y *= s1; A.z *= s1; G.x *= s2; G.y *= s2; G.z *= s2; S.x *= s3; S.y *= s3; S.z *= s3; K.x *= s3; K.y *= s3; K.z *= s3; }
    if (W.flash > 0) { const k = this.reduceFlash ? 0.15 : 1; U.uAmbSky.value.addScalar(W.flash * 1.2 * k); U.uZenith.value.addScalar(W.flash * 0.6 * k); }   // 'Giảm chớp sáng' (acceptance M3 #9)
    { const fd = this.p.fog * (1 - 0.55 * W.fog - 0.3 * W.rain); if (U.uFogDist.value !== fd) U.uFogDist.value = fd; }
    if (U.uUnder.value > 0) {
      // M8: clearer and bluer, and it keeps more light at depth (Thành Chìm, 14-20 m down, was murky black): visibility about
      // 35 m near the surface and 20 m from 10 m down (was 20 and 12), the colour falls off half as fast with depth
      const dep = Math.min(this._uwD || 0, 12), amb = U.uAmbSky.value, l = 0.3 * amb.x + 0.6 * amb.y + 0.1 * amb.z, k = (0.06 + l * 0.6) * Math.exp(-dep * 0.05);
      U.uWaterCol.value.set(0.1 * k * 1.1, 0.58 * k * 1.1, 0.8 * k * 1.1); U.uUnderK.value = 0.085 + Math.min(dep, 10) * 0.006;
      U.uKeyCol.value.multiplyScalar(1 - 0.6 * U.uUnder.value); U.uAmbSky.value.multiplyScalar(1 - 0.35 * U.uUnder.value);
    }
    // ground bounce: the key light falling on the ground (x sun height) times a warm, grassy ground albedo; weaker at night
    // so moonlit sides stay dark (render audit #14)
    { const kc = U.uKeyCol.value, k = Math.max(0, U.uKeyDir.value.y) * 0.3 * (1 - 0.8 * a.night), B = U.uBounce.value; B.x = kc.x * k; B.y = kc.y * k * 0.93; B.z = kc.z * k * 0.74; }
    if (this.rain) { const R = this.rain, ru = R.material.uniforms; R.visible = W.rain > 0.03 && U.uCave.value < 0.8 && U.uUnder.value < 0.5; const am = W.rain * (1 - U.uCave.value), li = 0.35 + 0.65 * (1 - a.night * 0.8) * dim + W.flash; if (ru.uAmount.value !== am) ru.uAmount.value = am; ru.uTime.value = U.uTime.value; ru.uCam.value.copy(this.camera.position); if (ru.uLight.value !== li) ru.uLight.value = li; if (T.wind) { const wv = ru.uWind.value; wv.x = T.wind[0] * 0.3; wv.y = T.wind[1] * 0.3; } }   // stored only when changed: see the note above
    // grade: warm lift at golden hour, cool at night
    const gold = Math.max(0, 1 - Math.abs(a.sunDir[1] - 0.12) * 5);
    { const L = U.uLift.value, G = U.uGain.value; L.x = 0.012 + gold * 0.02; L.y = 0.01 + gold * 0.008; L.z = 0.02 + a.night * 0.03; G.x = 1 + gold * 0.06 - a.night * 0.05; G.y = 1 + gold * 0.01; G.z = 1 - gold * 0.06 + a.night * 0.06; }
  }

  // GPU time of a frame's world passes (EXT_disjoint_timer_query_webgl2, read back a few frames later), eased: main.js
  // paces the loop on it so the CPU never queues frames faster than the GPU draws them. gpuMs stays 0 without the extension.
  gpuTimer(begin) {
    const gl = this.r.getContext(), ext = this._tq === undefined ? (this._tq = gl.getExtension('EXT_disjoint_timer_query_webgl2')) : this._tq;
    if (!ext) return;
    const Q = this._tqs || (this._tqs = { free: [], busy: [] });
    if (begin) {
      while (Q.busy.length && gl.getQueryParameter(Q.busy[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = Q.busy.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.gpuMs = this.gpuMs ? this.gpuMs + (ms - this.gpuMs) * 0.1 : ms; } Q.free.push(q);
      }
      if (Q.busy.length > 6) return;   // results lag: skip timing this frame rather than pile up queries
      const q = Q.free.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); Q.cur = q;
    } else if (Q.cur) { gl.endQuery(ext.TIME_ELAPSED_EXT); Q.busy.push(Q.cur); Q.cur = null; }
  }

  // the FXAA source: low preset = the world itself (sRGB colour + depth), med = the composite (8-bit, no depth); made on first use
  aaTarget() {
    if (!this.p.fxaa || this.noAA) return null;
    if (!this.aaRT) { const low = !this.p.post; this.aaRT = new THREE.WebGLRenderTarget(this.aaW, this.aaH, { depthBuffer: low, colorSpace: low ? THREE.SRGBColorSpace : THREE.NoColorSpace }); }
    return this.aaRT;
  }
  fxaa() {
    const m = this.p.post ? this.fxaaMat : this.fxaaLin; m.uniforms.tSrc.value = this.aaRT.texture; m.uniforms.uTexel.value.set(1 / this.aaRT.width, 1 / this.aaRT.height);
    this.fsQuad.material = m; this.r.setRenderTarget(null); this.r.render(this.fsScene, this.fsCam);
  }
  render(dt) {
    this.gpuTimer(true); const st = this.renderPasses(dt); this.gpuTimer(false); return st;
  }
  renderPasses(dt) {
    const r = this.r, U = this.u, cam = this.camera, p = this.p;
    U.uTime.value += dt; this.updateAtmos(dt); this.rebuildGroups();
    cam.updateMatrixWorld(); U.cameraPosition.value.copy(cam.position);
    // dense sites on the low preset (main.js sets drawR): column groups beyond drawR columns are hidden and the far LOD
    // and the horizon take over from there, so a capital's streets stay inside the triangle budget
    const dr = this.drawR ? this.drawR * 16 + 8 : 0, lodNear = (this.drawR || this.view) * 16 - 12;
    if (U.uLodNear.value !== lodNear) U.uLodNear.value = lodNear;
    // (re-cut when the camera has moved 2 blocks, the radius changed or groups were rebuilt, not every frame)
    if ((dr || this._drawRWas) && (!this.drawRAt || this.drawRAt[2] !== dr || Math.abs(cam.position.x - this.drawRAt[0]) > 2 || Math.abs(cam.position.z - this.drawRAt[1]) > 2)) {
      for (const ms of this.groups.values()) { const m0 = ms[0], on = !dr || Math.hypot(m0.position.x + 16 - cam.position.x, m0.position.z + 16 - cam.position.z) <= dr; for (const m of ms) m.userData.on = on; }
      this._drawRWas = !!dr; this.drawRAt = dr ? [cam.position.x, cam.position.z, dr] : null;
    }
    this.sky.position.copy(cam.position); this.scene.updateMatrixWorld();
    const stats = this.stats; stats.calls = 0; stats.tris = 0;
    r.info.autoReset = false; r.info.reset();
    if (p.shadow) {
      const sc = this.shadowCam, kd = U.uKeyDir.value, R = p.shadowR;
      // follow the camera, snapped to shadow texels so edges do not crawl
      const center = this.tv[0], fwd = this.tv[1], c = this.tv[2]; center.copy(cam.position).addScaledVector(cam.getWorldDirection(fwd), R * 0.5);
      sc.position.copy(center).addScaledVector(kd, 200); sc.lookAt(center); sc.updateMatrixWorld();
      const texel = (2 * R) / p.shadow;
      c.copy(center).applyMatrix4(sc.matrixWorldInverse); c.x = Math.round(c.x / texel) * texel; c.y = Math.round(c.y / texel) * texel;
      const snapped = c.applyMatrix4(sc.matrixWorld); sc.position.copy(snapped).addScaledVector(kd, 200); sc.lookAt(snapped); sc.updateMatrixWorld();
      // depth range: casters up to 96 m sunward of the box, receivers up to R + 24 m past its centre (was 1..400: at a low
      // sun the box ran 200 m along the ground on the far side and drew every column there into the map for nothing)
      sc.near = 200 - R - 96; sc.far = 200 + R + 24; sc.updateProjectionMatrix(); this.cullGroups(sc);
      r.setRenderTarget(this.shadowRT); r.clear(true, true, true);
      this.sky.visible = false;
      r.sortObjects = false;   // depth only: draw order does not matter, and sorting the list allocates (alloc profile)
      sc.layers.set(L_OPAQUE); this.scene.overrideMaterial = this.matDepth; r.render(this.scene, sc);
      sc.layers.set(L_CUTOUT); this.scene.overrideMaterial = this.matDepthCut; r.render(this.scene, sc);
      // M6 trains built in code (client/train-fx.js L_SHADOW = 6): plain geometry, so a plain depth material
      // (7: the instanced wheels, with their own depth material: see L_SHADOW_INST)
      if (this.entShadow) { sc.layers.set(6); this.scene.overrideMaterial = this.matDepthEnt ||= new THREE.MeshBasicMaterial({ colorWrite: false }); r.render(this.scene, sc);
        sc.layers.set(7); this.scene.overrideMaterial = this.matDepthEntI ||= new THREE.MeshBasicMaterial({ colorWrite: false }); r.render(this.scene, sc); }
      this.scene.overrideMaterial = null; this.sky.visible = true; r.sortObjects = true;
      U.uShadowMat.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    }
    this.cullGroups(cam);
    if (!p.post) {
      const aa = this.aaTarget(); U.uSrgbOut.value = aa ? 1 : 0;
      r.setRenderTarget(aa); r.clear(true, true, true);
      cam.layers.set(0); cam.layers.enable(L_OPAQUE); cam.layers.enable(L_CUTOUT); cam.layers.enable(L_LIQUID); cam.layers.enable(4); cam.layers.enable(L_FLORA);
      U.uRefract.value = 0; this.matLiquid.depthTest = true; r.render(this.scene, cam); stats.calls += r.info.render.calls; stats.tris += r.info.render.triangles;
      if (aa) this.fxaa();
      return stats;
    }
    U.uSrgbOut.value = 0;
    // HDR scene: sky, opaque, cutout
    r.setRenderTarget(this.sceneRT); r.clear(true, true, true);
    cam.layers.set(0); cam.layers.enable(L_OPAQUE); cam.layers.enable(L_CUTOUT); cam.layers.enable(4); cam.layers.enable(L_FLORA);
    r.render(this.scene, cam);
    // copy colour + depth, then water reads the first copy while drawing into the second
    this.fsQuad.material = this.copyMat; this.copyMat.uniforms.tColor.value = this.sceneRT.texture; this.copyMat.uniforms.tDepth.value = this.sceneRT.depthTexture;
    r.setRenderTarget(this.waterRT); r.clear(true, true, true); r.render(this.fsScene, this.fsCam);
    U.uSceneColor.value = this.sceneRT.texture; U.uSceneDepth.value = this.sceneRT.depthTexture; U.uRefract.value = 1; this.matLiquid.depthTest = false;
    this.sky.visible = false; cam.layers.set(L_LIQUID); r.render(this.scene, cam); this.sky.visible = true;
    const W = this.waterRT.width, H = this.waterRT.height;
    if (p.ssao) {
      this.fsQuad.material = this.ssaoMat; this.ssaoMat.uniforms.tDepth.value = this.sceneRT.depthTexture;
      this.ssaoMat.uniforms.uProj.value.copy(cam.projectionMatrix); this.ssaoMat.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
      r.setRenderTarget(this.aoRT); r.render(this.fsScene, this.fsCam);
    }
    // bloom: 5 downsamples, then back up
    let src = this.waterRT.texture;
    this.fsQuad.material = this.downMat;
    for (let i = 0; i < this.bloom.length; i++) {
      const t = this.bloom[i]; this.downMat.uniforms.tSrc.value = src; this.downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.downMat.uniforms.uTexel.value.set(1 / (i === 0 ? W : this.bloom[i - 1].width), 1 / (i === 0 ? H : this.bloom[i - 1].height));
      r.setRenderTarget(t); r.render(this.fsScene, this.fsCam); src = t.texture;
    }
    this.fsQuad.material = this.upMat;
    let up = this.bloom[this.bloom.length - 1];
    for (let i = this.bloom.length - 2; i >= 0; i--) {
      this.upMat.uniforms.tSrc.value = up.texture; this.upMat.uniforms.tAdd.value = this.bloom[i].texture;
      this.upMat.uniforms.uTexel.value.set(1 / up.width, 1 / up.height);
      r.setRenderTarget(this.bloomUp[i]); r.render(this.fsScene, this.fsCam); up = this.bloomUp[i];
    }
    const cu = this.compMat.uniforms;
    cu.tScene.value = this.waterRT.texture; cu.tDepth.value = this.waterRT.depthTexture; cu.tAO.value = this.aoRT ? this.aoRT.texture : null; cu.tBloom.value = this.bloomUp[0].texture;
    cu.uUseAO.value = p.ssao ? 1 : 0; cu.uSat.value = 1.08 - this.atmos.night * 0.5; cu.uUseRays.value = p.rays ? 1 : 0;
    const sp = this.tv[0].copy(U.uSunDir.value).multiplyScalar(500).add(cam.position).project(cam);
    const facing = cam.getWorldDirection(this.tv[1]).dot(U.uSunDir.value);
    cu.uSunUV.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    cu.uSunVis.value = Math.max(0, facing) * Math.max(0, Math.min(1, U.uSunDir.value.y * 6 + 0.3)) * (1 - this.atmos.night);
    cu.uRayCol.value.copy(U.uSunCol.value).multiplyScalar(0.35);
    const aa = this.aaTarget();
    this.fsQuad.material = this.compMat; r.setRenderTarget(aa); r.render(this.fsScene, this.fsCam);
    // count the world draws only once more for the stats (passes above are full-screen quads)
    stats.calls = r.info.render.calls; stats.tris = r.info.render.triangles;
    if (aa) this.fxaa();
    return stats;
  }
}
