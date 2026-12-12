// World renderer. Passes by preset:
//   low : one forward pass straight to the canvas (sky, opaque, cutout, water blended), tonemap + grade in the shaders.
//   med : sun/moon shadow map 1024 (48 m) -> HDR scene RT -> copy -> water with refraction/depth/foam -> bloom -> composite.
//   high: as med, shadow 2048 (72 m), MSAA x4, half-res SSAO, god rays.
import * as THREE from '../../../vendor/three.module.min.js?v=20261212h';
import { makeRain } from './rain.js?v=20261212h';
import { LAYERS, ID } from '../../shared/blocks.js?v=20261212h';
import { paintLayers, TS } from '../../shared/textures.js?v=20261212h';
import { atmosphere } from './atmosphere.js?v=20261212h';
import * as S from './shaders.js?v=20261212h';
import { hash2 } from '../../shared/hash.js?v=20261212h';
import { buildLod, buildHorizon } from './farlod.js?v=20261212h';
import { FACE_LAYER } from '../../shared/blocks.js?v=20261212h';

export const PRESETS = {
  // fog: distance where the fog is about half; horizon: [samples per side, metres per sample] of the far terrain
  low: { view: 5, fog: 210, horizon: [128, 10], scale: 0.7, dprCap: 1.5, shadow: 0, post: false, ssao: false, rays: false, msaa: 0, bump: 0, wind: 1 },
  med: { view: 8, fog: 300, horizon: [128, 12], scale: 0.85, dprCap: 2, shadow: 1024, shadowR: 48, post: true, ssao: false, rays: false, msaa: 0, bump: 1, wind: 1 },
  high: { view: 12, fog: 360, horizon: [144, 12], scale: 1, dprCap: 2, shadow: 2048, shadowR: 72, post: true, ssao: true, rays: true, msaa: 4, bump: 1, wind: 1 },
};
const L_OPAQUE = 1, L_CUTOUT = 2, L_LIQUID = 3;

function noiseTexture() {   // 256x256 tileable value noise, 4 channels of different scales, for clouds and water
  const N = 256, d = new Uint8Array(N * N * 4);
  const tn = (x, y, p, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, tx = fx * fx * (3 - 2 * fx), ty = fy * fy * (3 - 2 * fy); const w = a => ((a % p) + p) % p; const h = (a, b) => hash2(w(a), w(b), s) / 4294967296; const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), e = h(x0 + 1, y0 + 1); return (a + (b - a) * tx) * (1 - ty) + (c + (e - c) * tx) * ty; };
  const fbm = (x, y, base, s) => { let v = 0, a = 0.5, p = base; for (let i = 0; i < 5; i++) { v += tn(x * p / N, y * p / N, p, s + i) * a; a *= 0.5; p *= 2; } return v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = fbm(x, y, 4, 1) * 255 / 0.97; d[o + 1] = fbm(x, y, 8, 9) * 255 / 0.97; d[o + 2] = fbm(x, y, 16, 17) * 255 / 0.97; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export class WorldRenderer {
  constructor(canvas, presetName = 'low') {
    this.canvas = canvas;
    this.gl3 = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.r = this.gl3; this.r.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1200);
    this.camera.layers.enable(L_OPAQUE); this.camera.layers.enable(L_CUTOUT); this.camera.layers.enable(L_LIQUID); this.camera.layers.enable(4);
    const atlasData = paintLayers(LAYERS);
    this.layerColor = LAYERS.map((_, L) => { let r = 0, g = 0, b = 0, n = 0; for (let i = L * TS * TS * 4; i < (L + 1) * TS * TS * 4; i += 16) { if (atlasData[i + 3] < 128) continue; r += atlasData[i]; g += atlasData[i + 1]; b += atlasData[i + 2]; n++; } return [r, g, b].map(v => Math.pow(v / Math.max(1, n) / 255, 2.2)); });
    const atlas = new THREE.DataArrayTexture(atlasData, TS, TS, LAYERS.length);
    atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.NearestFilter; atlas.anisotropy = 8; atlas.needsUpdate = true;
    this.atlas = atlas;
    this.noise = noiseTexture();
    const U = this.u = {
      uAtlas: { value: atlas }, uNoise: { value: this.noise }, uTime: { value: 0 }, uWind: { value: 1 },
      uZenith: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3() }, uMoonCol: { value: new THREE.Vector3() }, uAmbSky: { value: new THREE.Vector3() }, uAmbGround: { value: new THREE.Vector3() },
      uKeyDir: { value: new THREE.Vector3() }, uKeyCol: { value: new THREE.Vector3() }, uNight: { value: 0 }, uFogDist: { value: 100 },
      uShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uUseShadow: { value: 0 }, uShadowTexel: { value: 1 / 1024 },
      uBump: { value: 0 }, uBevel: { value: 1 }, uCutout: { value: 0 }, uBevelK: { value: Float32Array.from({ length: 256 }, (_, i) => (LAYERS[i] && /grass|dirt|sand|snow|gravel|clay|redsand|leaves|path|water|lava/.test(LAYERS[i]) ? 0.15 : 1)) },
      uDirect: { value: 1 }, uExposure: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      uSceneColor: { value: null }, uSceneDepth: { value: null }, uRefract: { value: 0 }, uNear: { value: 0.08 }, uFar: { value: 1200 },
      uLavaLayer: { value: LAYERS.indexOf('lava') }, cameraPosition: { value: new THREE.Vector3() }, uLodNear: { value: 80 }, uLodFog: { value: 1 }, uCave: { value: 0 },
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
      uExposure: U.uExposure, uBloomMix: { value: 0.09 }, uSat: { value: 1.08 }, uSunUV: { value: new THREE.Vector2() }, uSunVis: { value: 0 }, uRayCol: { value: new THREE.Vector3() }, uLift: U.uLift, uGain: U.uGain });
    this.parts = new Map(); this.groups = new Map(); this.dirtyGroups = new Set();
    this.time = 0.35;
    this.setPreset(presetName);
  }

  setPreset(name) {
    this.presetName = name; const p = this.p = PRESETS[name];
    this.view = p.view;
    this.u.uFogDist.value = p.fog;
    this.u.uLodNear.value = p.view * 16 - 12; this.u.uLodFog.value = 0.35;   // landmarks keep more contrast than the terrain
    this.u.uBump.value = p.bump; this.u.uDirect.value = p.post ? 0 : 1;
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
  disposeTargets() { for (const k of ['shadowRT', 'sceneRT', 'waterRT', 'aoRT']) if (this[k]) { this[k].dispose(); this[k] = null; } for (const b of [...(this.bloom || []), ...(this.bloomUp || [])]) b.dispose(); this.bloom = []; this.bloomUp = []; }

  resize(w = innerWidth, h = innerHeight) {
    const p = this.p, pr = Math.min(devicePixelRatio, p.dprCap) * p.scale;
    this.pixelRatio = pr; this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const W = Math.round(w * pr), H = Math.round(h * pr);
    for (const k of ['sceneRT', 'waterRT', 'aoRT']) if (this[k]) { this[k].dispose(); this[k] = null; }
    for (const b of [...this.bloom, ...this.bloomUp]) b.dispose(); this.bloom = []; this.bloomUp = [];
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
    for (const s of sites) if (s.grand) { const m = buildLod(s, id => this.layerColor[FACE_LAYER[id * 6 + 3]], this.u); m.layers.set(4); this.scene.add(m); this.lods.push(m); }
  }

  // --- columns -------------------------------------------------------------------------------------------------
  // Columns are drawn in 2x2 groups: one geometry per batch (opaque, cutout, liquid) per group, rebuilt by
  // concatenating the columns' vertex arrays when one of them changes (review / R15: draw calls).
  setColumn(cx, cz, m) { this.parts.set(cx + ',' + cz, m); this.markGroup(cx, cz); }
  dropColumn(cx, cz) { if (this.parts.delete(cx + ',' + cz)) this.markGroup(cx, cz); }
  hasColumn(cx, cz) { return this.parts.has(cx + ',' + cz); }
  get columns() { return this.parts; }
  markGroup(cx, cz) { this.dirtyGroups.add(Math.floor(cx / 2) + ',' + Math.floor(cz / 2)); }
  rebuildGroups(max = 6) {
    let n = 0;
    for (const g of this.dirtyGroups) {
      if (n++ >= max) break;
      this.dirtyGroups.delete(g);
      const [gx, gz] = g.split(',').map(Number);
      const old = this.groups.get(g); if (old) for (const m of old) { this.scene.remove(m); m.geometry.dispose(); }
      const meshes = [];
      for (const [key, mat, layer] of [['opaque', this.matOpaque, L_OPAQUE], ['cutout', this.matCutout, L_CUTOUT], ['liquid', this.matLiquid, L_LIQUID]]) {
        const list = [];
        for (let k = 0; k < 4; k++) { const cx = gx * 2 + (k & 1), cz = gz * 2 + (k >> 1), m = this.parts.get(cx + ',' + cz); if (m && m[key]) list.push([m[key], (k & 1) * 256, (k >> 1) * 256]); }
        if (!list.length) continue;
        let verts = 0; for (const [p] of list) verts += p.verts;
        const a = new Uint16Array(verts * 4), b = new Uint8Array(verts * 4); let o = 0;
        for (const [p, ox, oz] of list) { a.set(p.a, o * 4); b.set(p.b, o * 4); if (ox || oz) for (let i = o * 4, e = (o + p.verts) * 4; i < e; i += 4) { a[i] += ox; a[i + 2] += oz; } o += p.verts; }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('a', new THREE.BufferAttribute(a, 4)); geo.setAttribute('b', new THREE.BufferAttribute(b, 4));
        const q = verts / 4, idx = new Uint32Array(q * 6);
        for (let i = 0; i < q; i++) { const v = i * 4, j = i * 6; idx[j] = v; idx[j + 1] = v + 1; idx[j + 2] = v + 2; idx[j + 3] = v; idx[j + 4] = v + 2; idx[j + 5] = v + 3; }
        geo.setIndex(new THREE.BufferAttribute(idx, 1));
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(16, 96, 16), 100);
        const mesh = new THREE.Mesh(geo, mat); mesh.position.set(gx * 32, 0, gz * 32); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
        mesh.layers.set(layer); if (layer === L_LIQUID) mesh.renderOrder = 2;
        this.scene.add(mesh); meshes.push(mesh);
      }
      if (meshes.length) this.groups.set(g, meshes); else this.groups.delete(g);
    }
    return n;
  }
  // keep a column only within view + 2; returns how many were dropped
  prune(ccx, ccz) {
    let n = 0; const R = this.view + 2;
    for (const k of [...this.parts.keys()]) { const [x, z] = k.split(',').map(Number); if ((x - ccx) ** 2 + (z - ccz) ** 2 > R * R) { this.dropColumn(x, z); n++; } }
    return n;
  }

  // horizon terrain from horizon.worker.js; palette per surface class (see the worker)
  setHorizon(d) {
    const L = n => this.layerColor[LAYERS.indexOf(n)], mul = (c, k) => c.map(v => v * k);
    const pal = [mul(L('grass_top'), 0.85), L('sand'), L('stone'), L('snow'), L('redrock'), mul(L('water'), 0.6), mul(L('bamboo_leaves'), 0.7), L('redsand'), mul(L('clay'), 0.8)];
    if (this.horizon) { this.scene.remove(this.horizon); this.horizon.geometry.dispose(); this.horizon.material.dispose(); }
    this.horizon = buildHorizon(d, pal, this.u); this.horizon.layers.set(4); this.scene.add(this.horizon);
  }
  // underground factor 0..1 from the game (sky light at the camera); eased so walking into a cave fades
  set caveTarget(v) { this._caveT = v; }
  // weather (Addendum 12): w = {rain, storm, fog, wind} from shared/weather.js, eased; rain streaks on layer 4
  setWeather(w) { this._wx = w; if (!this.rain) { this.rain = makeRain(this.p.view <= 6 ? 900 : 2600); this.rain.layers.set(4); this.scene.add(this.rain); } }

  // --- frame ---------------------------------------------------------------------------------------------------
  updateAtmos(dt) {
    const a = this.atmos = atmosphere(this.time), U = this.u;
    U.uZenith.value.fromArray(a.zenith); U.uHorizon.value.fromArray(a.horizon); U.uSunDir.value.fromArray(a.sunDir); U.uSunCol.value.fromArray(a.sunCol);
    U.uMoonDir.value.fromArray(a.moonDir); U.uMoonCol.value.fromArray(a.moonCol); U.uAmbSky.value.fromArray(a.ambSky); U.uAmbGround.value.fromArray(a.ambGround);
    U.uKeyDir.value.fromArray(a.keyDir); U.uKeyCol.value.fromArray(a.keyCol); U.uNight.value = a.night;
    U.uExposure.value = 1 + a.night * 0.7;
    U.uCave.value += ((this._caveT || 0) - U.uCave.value) * Math.min(1, dt * 1.5);
    const W = this.wx || (this.wx = { rain: 0, storm: 0, fog: 0, flash: 0 }), T = this._wx || W, e = Math.min(1, dt * 0.4);
    W.rain += (T.rain - W.rain) * e; W.storm += (T.storm - W.storm) * e; W.fog += (T.fog - W.fog) * e;
    if (W.storm > 0.3 && Math.random() < dt * 0.08 * W.storm) { W.flash = 1; this.onThunder && this.onThunder(); }
    W.flash = Math.max(0, W.flash - dt * 5);
    const dim = 1 - 0.5 * W.rain - 0.25 * W.storm, grey = 0.55 * W.rain + 0.2 * W.storm, lum = c => 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];
    for (const u of [U.uZenith.value, U.uHorizon.value]) { const l = (u.x + u.y + u.z) / 3; u.set(u.x + (l - u.x) * grey, u.y + (l - u.y) * grey, u.z + (l - u.z) * grey).multiplyScalar(0.4 + 0.6 * dim); }
    U.uAmbSky.value.multiplyScalar(0.55 + 0.45 * dim); U.uAmbGround.value.multiplyScalar(0.6 + 0.4 * dim);
    U.uSunCol.value.multiplyScalar(dim * dim); U.uKeyCol.value.multiplyScalar(dim * dim);
    if (W.flash > 0) { const k = this.reduceFlash ? 0.15 : 1; U.uAmbSky.value.addScalar(W.flash * 1.2 * k); U.uZenith.value.addScalar(W.flash * 0.6 * k); }   // 'Giảm chớp sáng' (acceptance M3 #9)
    U.uFogDist.value = this.p.fog * (1 - 0.55 * W.fog - 0.3 * W.rain);
    if (this.rain) { const R = this.rain, ru = R.material.uniforms; R.visible = W.rain > 0.03 && U.uCave.value < 0.8; ru.uAmount.value = W.rain * (1 - U.uCave.value); ru.uTime.value = U.uTime.value; ru.uCam.value.copy(this.camera.position); ru.uLight.value = 0.35 + 0.65 * (1 - a.night * 0.8) * dim + W.flash; if (T.wind) ru.uWind.value.set(T.wind[0] * 0.3, T.wind[1] * 0.3); }
    // grade: warm lift at golden hour, cool at night
    const gold = Math.max(0, 1 - Math.abs(a.sunDir[1] - 0.12) * 5);
    U.uLift.value.set(0.012 + gold * 0.02, 0.01 + gold * 0.008, 0.02 + a.night * 0.03);
    U.uGain.value.set(1 + gold * 0.06 - a.night * 0.05, 1 + gold * 0.01, 1 - gold * 0.06 + a.night * 0.06);
  }

  render(dt) {
    const r = this.r, U = this.u, cam = this.camera, p = this.p;
    U.uTime.value += dt; this.updateAtmos(dt); this.rebuildGroups();
    cam.updateMatrixWorld(); U.cameraPosition.value.copy(cam.position);
    this.sky.position.copy(cam.position);
    const stats = { calls: 0, tris: 0 };
    const count = () => { stats.calls += r.info.render.calls; stats.tris += r.info.render.triangles; };
    r.info.autoReset = false; r.info.reset();
    if (p.shadow) {
      const sc = this.shadowCam, kd = U.uKeyDir.value, R = p.shadowR;
      // follow the camera, snapped to shadow texels so edges do not crawl
      const center = cam.position.clone().addScaledVector(cam.getWorldDirection(new THREE.Vector3()), R * 0.5);
      sc.position.copy(center).addScaledVector(kd, 200); sc.lookAt(center); sc.updateMatrixWorld();
      const texel = (2 * R) / p.shadow, inv = sc.matrixWorldInverse.clone();
      const c = center.clone().applyMatrix4(inv); c.x = Math.round(c.x / texel) * texel; c.y = Math.round(c.y / texel) * texel;
      const snapped = c.applyMatrix4(sc.matrixWorld); sc.position.copy(snapped).addScaledVector(kd, 200); sc.lookAt(snapped); sc.updateMatrixWorld();
      sc.near = 1; sc.far = 400; sc.updateProjectionMatrix();
      r.setRenderTarget(this.shadowRT); r.clear(true, true, true);
      this.sky.visible = false;
      sc.layers.set(L_OPAQUE); this.scene.overrideMaterial = this.matDepth; r.render(this.scene, sc);
      sc.layers.set(L_CUTOUT); this.scene.overrideMaterial = this.matDepthCut; r.render(this.scene, sc);
      this.scene.overrideMaterial = null; this.sky.visible = true;
      U.uShadowMat.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    }
    if (!p.post) {
      r.setRenderTarget(null); r.clear(true, true, true);
      cam.layers.set(0); cam.layers.enable(L_OPAQUE); cam.layers.enable(L_CUTOUT); cam.layers.enable(L_LIQUID); cam.layers.enable(4);
      U.uRefract.value = 0; this.matLiquid.depthTest = true; r.render(this.scene, cam); count();
      return stats;
    }
    // HDR scene: sky, opaque, cutout
    r.setRenderTarget(this.sceneRT); r.clear(true, true, true);
    cam.layers.set(0); cam.layers.enable(L_OPAQUE); cam.layers.enable(L_CUTOUT); cam.layers.enable(4);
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
    const sp = U.uSunDir.value.clone().multiplyScalar(500).add(cam.position).project(cam);
    const facing = cam.getWorldDirection(new THREE.Vector3()).dot(U.uSunDir.value);
    cu.uSunUV.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    cu.uSunVis.value = Math.max(0, facing) * Math.max(0, Math.min(1, U.uSunDir.value.y * 6 + 0.3)) * (1 - this.atmos.night);
    cu.uRayCol.value.copy(U.uSunCol.value).multiplyScalar(0.35);
    this.fsQuad.material = this.compMat; r.setRenderTarget(null); r.render(this.fsScene, this.fsCam);
    // count the world draws only once more for the stats (passes above are full-screen quads)
    stats.calls = r.info.render.calls; stats.tris = r.info.render.triangles;
    return stats;
  }
}
