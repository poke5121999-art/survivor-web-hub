// Draws the money pile: per 16x16-cell chunk an underlay heightfield (MoneyUnderlay texture, underlayTile 2 m)
import { V } from '../rev.js';
// and, near the camera, the real bundle meshes (MoneyPile.visuals/looks) merged into one geometry per chunk.
import * as THREE from 'three';
import { loadGLB } from './gltf.js';
import { NX, NZ, OX, OZ, CELL, T, hash3, FLOOR, INNER, HALF, CXH, CZH } from '../sim/pile.js';
import { buildMaterial } from './scenegraph.js';
import { bakedMaterial } from './lighting.js';
import { coinAtlas, coinUnderlay, coinGeometry, heroCoinGeometry, TIER_COINS, tierTint, isGemTier, gemify, gemTime } from './coin.js';

const CH = 16, NCH = 9, UB = 8;
// drop 18: the original's VaultLevelFloorsView (VaultBig/LevelFloors, level0 pid 106938) shows the CURRENT level's floor plate
// (Floor_N, `Apply(open)` activates floors[open - 1]) under the pile: a hole dug down to the lid shows this vault floor, never
// the next level's rooms. Plate = top at FLOOR[level - 1], half INNER x HALF, 0.4 m thick, material Vault_Floor (export
// ~/shred-ref/export/lfloors; the same material + textures the hall already loads), uv (x / 4, z / 4 + 1). The original breaks
// it into falling 2.5 m tiles when the level opens; here it just goes (see ~/shred-ref/step0/solid18.md).
const VAULT_FLOOR = { name: 'Vault_Floor', shader: 'Universal Render Pipeline/Lit', color: [0.7874122422164634, 0.6738594933434333, 0.6038273590607633, 1.0],
  _BaseMap: { file: 'vault_floor_hd_900a4a.webp', w: 512, h: 512, alpha: false, name: 'vault_floor_hd', wrap: [0, 0], scale: [1, 1], offset: [0, 0] },
  emission: [0, 0, 0], Metallic: 0, Smoothness: 0.3, Surface: 0, Cutoff: 0.5, AlphaClip: 0, Cull: 2, Blend: 0 };
const PLATE = { thick: 0.4, tile: 2.5 };

const DENT = { max: 0.12 };   // deepest visual dent per cell (m): under one bundle's length, so walking stays believable
// drop 15: the far underlay keeps the tier only as a SUBTLE shade: each tier material normalised to its brightest channel and
// mixed 22 % into white over the gold texture (copper -> a slightly redder gold, silver / diamond -> a slightly cooler gold)
const UNDER_TINT = [0, 1, 2, 3, 4, 5].map(t => { const c = tierTint(t), m = Math.max(c[0], c[1], c[2], 1e-3); return c.map(v => 1 - 0.22 * (1 - v / m)); });
// drop 16: instance density per LOD ring (per money cell of 0.5 x 0.5 m): top-layer coins, chance of a stacked column, its
// max height, how deep the layer spreads; coin size; gem share in gem cells
// drop 17: coins thicker (h 0.026 -> 0.032, diameter / thickness 6.6 like the owner's wireframe reference); a 1.5 mm gap between the
// coins of a column; AO baked per instance (the original's MoneyPile aoMin 0.6 / aoRange 0.15 over drawDepth 0.18 m, scaled to our
// ~8 cm drawn coin layer and deepened to 0.42 for the owner's "each coin reads distinct" ask) + a cavity term from the 4 neighbours
// drop 19: cover 17 / coverMax 27 = the original's coverage (2.2 x the cell); measured top-down (cov.mjs) that leaves 3.8 % of a deep cell open down to the backing, so 22 / 34 (+29 %: 1.3 % open; 27 / 41 = 0.6 %), same 0.176 m shell
// drop 19: density + placement + AO from the ORIGINAL (recon ~/shred-ref/step0/density19.md): coverage of deepDrawn 9 bundles
// (0.0615 m^2 each) per column = 17 coins (0.0329 m^2), steepCover x1.6 -> 27, over the original's 0.176 m deep shell
// (step 0.176 / 17); positions = BillQ low-discrepancy port; AO = the original aoMin 0.6 / aoRange 0.15
const INST = { r: 0.105, h: 0.032, sink: 0.004, gemShare: 0.7, colGap: 0.0015, aoMin: 0.6, aoRange: 0.15, cavity: 0.35, heroSeg: 20, cover: 22, coverMax: 34, faceMax: 6000, facePerM: 26, faceDrop: 0.5, faceH: 6, step: 9 * 0.0196 / 22,
  dense: { top: 10, col: 0.14, colMax: 16, depth: 0.032, seg: 10 }, mid: { top: 5, col: 0.08, colMax: 8, depth: 0.03, seg: 8 },   // drop 17: depth 0.05 / 0.04 -> 0.032 / 0.03: the coins sit on the underlay, not under it
  // the original draws every item to 150 m (MoneyPile maxDistance, drawnNotes 3 per column, no LOD): the far ring is 3 coins
  // per cell, low-poly
  far: { top: 3, col: 0, colMax: 0, depth: 0.02, seg: 6 } };
// drop 17: the near gem is a taller brilliant cut: pavilion, girdle, bezel ring, a small table (the drop 16 cut showed mostly a flat
// table and read as a disc); mid / far gems keep the cheap cut
const GEM_CUT = [new THREE.Vector2(0, -0.075), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.088, 0.024), new THREE.Vector2(0.052, 0.045), new THREE.Vector2(0, 0.045)];
// PileMath.BillQ port: the original's per-cell low-discrepancy item position (12-bit fractions of the cell) for note j
const _bq = [0, 0];
function billQ(salt, cell, j) {
  let u4 = Math.imul(salt ^ 0x2f0b3c1d, -0x3d4d51c3) ^ Math.imul(cell, -0x61c8864f) ^ 0xf7e0baa1;
  u4 = Math.imul((u4 >>> 15) ^ u4, 0x2c1b3c6d); let u2 = Math.imul((u4 >>> 12) ^ u4, 0x297a2d39); const u5 = ((u2 >>> 15) ^ u2) >>> 0; u2 >>>= 0;
  u4 = Math.imul(salt ^ 0x6a09e667, -0x3d4d51c3) ^ Math.imul(cell, -0x61c8864f) ^ Math.imul(j, -0x7a143589);
  u4 = Math.imul((u4 >>> 15) ^ u4, 0x2c1b3c6d); let u3 = Math.imul((u4 >>> 12) ^ u4, 0x297a2d39); u3 = ((u3 >>> 15) ^ u3) >>> 0;
  let a = ((u3 & 0x3ff | 1) + ((((Math.imul(u5 | 1, 0x1000) + Math.imul(j, -0x3ec05657)) >>> 0) >>> 20) - 0x200)) & 0xfff;
  let b = (((u3 >>> 10) & 0x3ff) - 0x200 + ((((u5 & 0xfffff000) + Math.imul(j, -0x6e1ef25a)) >>> 0) >>> 20)) & 0xfff;
  if (u5 & 0x20000000) a = 0xfff - a; if ((u2 >>> 29) & 2) b = 0xfff - b;
  if (u5 & 0x80000000) { const t = a; a = b; b = t; }
  _bq[0] = (a + 0.5) / 4096; _bq[1] = (b + 0.5) / 4096; return _bq;
}
// drop 20: pose classes: [cumulative share, min, max tilt (rad)]
const POSE = [[0.70, 0, 0.26], [0.94, 0.26, 0.7], [0.99, 0.7, 1.15], [1, 1.35, 1.57]];
const RIM8 = new Float64Array(16); for (let k = 0; k < 8; k++) { RIM8[k * 2] = Math.cos(k * Math.PI / 4); RIM8[k * 2 + 1] = Math.sin(k * Math.PI / 4); }
const _iq3 = new THREE.Quaternion();
const _im = new THREE.Matrix4(), _iq = new THREE.Quaternion(), _iq2 = new THREE.Quaternion(), _ie = new THREE.Euler(), _is = new THREE.Vector3(), _itp = new THREE.Vector3(), _iup = new THREE.Vector3(), _iy = new THREE.Vector3(0, 1, 0);
export class PileView {
  constructor(field, light, opts = {}) {
    this.f = field; this.light = light;
    this.group = new THREE.Group();
    this.chunks = new Array(NCH * NCH).fill(null);
    this.itemsNear = opts.itemsNear ?? 26;      // m: chunks closer than this get real bundle meshes
    this.perCell = opts.perCell ?? 2;          // MoneyPile.drawnNotes = 3 in the original; 2 keeps phones fast
    this.budget = opts.rebuildsPerFrame ?? 3;
    this.denseNear = opts.denseNear ?? 12;
    this.buildMs = opts.buildMs ?? 2;   // ms of chunk rebuilding per frame (after the first chunk)
    this.farDist = opts.farDist ?? 150;   // MoneyPile.maxDistance
    this.farTop = opts.farTop ?? INST.far.top; this.farSeg = opts.farSeg ?? INST.far.seg;   // quality knobs for the far ring only (the near ring is never thinned)   // drop 16: m: chunks closer than this draw the full coin density, then the mid ring
    this.inst = { coins: 0, gems: 0 }; this.blocks = []; this.blockDirty = new Set();
    // visual dents (m) carved where money is taken. One take removes a few notes of 0.32 mm each, which no surface
    // can show, while the owner video reads every grab as money leaving that spot: the drawn surface and bundles
    // are lowered around each take point, capped at DENT.max, cleared when the level is rebuilt [inferred feel, not a port]
    this.dent = new Float32Array(field.count.length); this.dentSeq = field.levelSeq;
    this.eye = new THREE.Vector3();
    // drop 17: dense coins within heroR (m, xz) of the eye draw the modelled hero coin; a dense chunk near the eye re-splits its
    // stored instances (partition) when the eye has moved heroStep from the last split
    this.underQ = new Set(); this.underMs = opts.underMs ?? 1; this.hot = []; this.hotTtl = opts.hotTtl ?? 800; this.hotMs = opts.hotMs ?? 5; this.hotEvery = opts.hotEvery ?? 4;   // drop 18: underlay pass budget (ms after the first block)
    this.heroR = opts.heroR ?? 4; this.heroStep = opts.heroStep ?? 1.5;
    // underlay = what shows in the gaps between coins. drop 18 (owner: a flat gridded sheet showed between the near coins): over
    // the whole coin range (dense + mid rings, to itemsNear + 2 m) it is a PLAIN dark matte fill in the cell's tier material
    // (x nearDark, a little lighter where coins cover the cell thinly), no texture; it fades to the gold heap texture of the far
    // underlay between itemsNear + 2 and itemsNear + 10 m
    this.nearDark = opts.nearDark ?? (0.6 * 0.6 * 0.8 / (1.08 * 1.6));   // aoMin x aoMin (it sits under the deepest, already aoMin-shaded item) x deepShade / (brightness x 1.6): 0.167
    this.undU = { uND: { value: this.nearDark }, uD0: { value: this.itemsNear + 2 }, uD1: { value: this.itemsNear + 10 } };
  }

  async load(base) {
    this.hallBase = base.replace(/items\/$/, 'hall/');
    const meta = await fetch(base + 'items.json' + V).then(r => r.json());
    const gltf = await loadGLB(base + 'items.glb' + V);
    this.meta = meta;
    const geoByMesh = {};
    for (const ch of gltf.scene.children) {
      const idx = +ch.name.slice(1);
      const m = ch.isMesh ? ch : ch.children.find(o => o.isMesh);
      if (m) geoByMesh[idx] = m.geometry;
    }
    this.vis = meta.visuals.map(v => ({ ...v, geo: geoByMesh[v.mesh] }));
    const P = meta.pile;
    this.P = P;
    // looks per tier (lookOfTier) -> cumulative weights
    this.looks = P.looks.map(l => ({ ...l, cum: l.weights.reduce((a, w, i) => (a.push((a[i - 1] || 0) + w), a), []) }));
    // only the materials the pile draws with are built (each build starts its texture downloads): the gold-realm bar /
    // reserve-underlay materials belong to the demo-only Golden Reserve pool and are never loaded
    const built = [], mat = (i) => built[i] || (built[i] = buildMaterial(base, meta.materials[i]));
    // drop 10 reskin (owner override): the bundle tiers are Bitcoin coins (js/view/coin.js); the banknote atlases,
    // the gilt atlas and the bill underlay are no longer downloaded
    for (let t = 0; t < 5; t++) {
      const C = TIER_COINS[t], a = this.vis[5 + t * 2], b = this.vis[6 + t * 2];
      if (a) { a.geo = coinGeometry(C); a.sink = 0.003; }
      if (b) { b.geo = coinGeometry({ ...C, stack: Math.max(1, C.stack - 1), tilt: 0.42 }); b.sink = 0.003; }
    }
    // drop 11: the neutral coin finish takes each tier's material from the vertex colour (copper .. emerald, see coin.js);
    // gem tiers (diamond, emerald) draw with the one shared gem material, gilded coins with the gilt finish
    this.itemMat = new THREE.MeshBasicMaterial({ map: coinAtlas(false), vertexColors: true, fog: true });
    this.gemMat = gemify(new THREE.MeshBasicMaterial({ map: coinAtlas(false), vertexColors: true, fog: true }));
    this.giltMat = new THREE.MeshBasicMaterial({ map: coinAtlas(true), vertexColors: true, fog: true });
    // drop 15: the far underlay is a gold coin heap with a faint metallic glint: sparse glints on a world-space grid that light
    // up when the view lines up with each glint's facet (moves with the camera only: no uniform, no per-frame cost)
    this.underMat = new THREE.MeshBasicMaterial({ map: coinUnderlay(), vertexColors: true, fog: true });
    this.underMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.undU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUWP; attribute vec4 aUT; varying vec4 vUT;').replace('#include <project_vertex>', '#include <project_vertex>\nvUWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vUT = aUT;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vUWP; varying vec4 vUT; uniform float uND, uD0, uD1;\nfloat uHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        { vec3 cell = floor(vUWP * 3.0); float h = uHash(cell); vec3 fn = normalize(vec3(uHash(cell + 1.7) - 0.5, 0.9, uHash(cell + 3.1) - 0.5));
          vec3 vd = normalize(cameraPosition - vUWP); float g = step(0.86, h) * pow(max(0.0, dot(fn, vd)), 24.0);
          float nf = 1.0 - smoothstep(uD0, uD1, distance(cameraPosition.xz, vUWP.xz));
          gl_FragColor.rgb = gl_FragColor.rgb * 1.06 + vec3(1.0, 0.93, 0.7) * g * 0.55 * (1.0 - nf);
          // drop 19: the deep backing in the cell's own coin tone, from the original's shades: aoMin 0.6 (the deepest item shade) x aoMin x deepShade 0.8 x underlayShade 0.85 of the lit tier colour (uND = aoMin^2 x deepShade / (brightness x 1.6), the 0.85 and the brightness x 1.6 are already in aUT), 20 % toward the luma; no texture, no grid
          float tl = dot(vUT.rgb, vec3(0.299, 0.587, 0.114)); vec3 tn = mix(vec3(tl), vUT.rgb, 0.9) * uND;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, tn, nf);
        }`);
    };
    this.underMat.customProgramCacheKey = () => 'under-glint14';
    // drop 16: the pile is INDIVIDUAL coins and gems (owner: the original draws individual bundles, not a merged patch):
    // per chunk one InstancedMesh of coins, one of gems, one of gilded coins; one instance per coin. Shared geometries.
    // per ring (3 dense, 2 mid, 1 far) a coin of 10 / 8 / 6 sides and a gem of 8 / 6 / 4 facets
    this.coinGeos = {}; this.gemGeos = {};
    for (const [rg, D] of [[3, INST.dense], [2, INST.mid], [1, { ...INST.far, seg: this.farSeg }]]) {
      this.coinGeos[rg] = coinGeometry({ r: INST.r, h: INST.h, seg: D.seg });
      if (rg === 1) this.coinGeos[rg].setDrawRange(0, D.seg * 3);   // far ring: only the face fan (the rim is sub-pixel at that range)
      const g = new THREE.LatheGeometry(rg === 3 ? GEM_CUT : [new THREE.Vector2(0, -0.075), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.07, 0.032), new THREE.Vector2(0, 0.032)], D.seg - 2).toNonIndexed();
      g.deleteAttribute('uv'); g.computeVertexNormals(); g.translate(0, 0.075, 0); this.gemGeos[rg] = g;   // a brilliant cut: pavilion, girdle, crown, table (flat facets)
    }
    // drop 17: ring 4 = the hero coins (modelled coin) and 12-facet gems of the dense ring near the eye
    this.coinGeos[4] = heroCoinGeometry({ r: INST.r, h: INST.h, seg: INST.heroSeg });
    { const g = new THREE.LatheGeometry(GEM_CUT, 12).toNonIndexed();
      g.deleteAttribute('uv'); g.computeVertexNormals(); g.translate(0, 0.075, 0); this.gemGeos[4] = g; }
    const shadeIt = (m, k0, k1, gem) => { m.onBeforeCompile = (sh) => {
      if (gem) sh.uniforms.uGemTime = gemTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vIShade; varying vec3 vIN; varying vec3 vIW;')
        .replace('#include <project_vertex>', `#include <project_vertex>
        { mat3 im = mat3(modelMatrix) * mat3(instanceMatrix); vIN = normalize(im * normal); vIShade = ${gem ? `${k0} + ${k1} * max(0.0, dot(vIN, normalize(vec3(0.45, 0.75, 0.5)))) + 0.12 * vIN.y` : `${k0} + ${k1} * max(0.0, vIN.y) - ${k0 * 0.55} * max(0.0, -vIN.y)`}; vIW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIShade; varying vec3 vIN; varying vec3 vIW;' + (gem ? '\nuniform float uGemTime;' : ''))
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vIShade;')
        .replace('#include <dithering_fragment>', gem ? `#include <dithering_fragment>
        { vec3 vd = normalize(cameraPosition - vIW); vec3 rf = reflect(-vd, normalize(vIN)); float sp = pow(max(0.0, dot(rf, normalize(vec3(0.45, 0.75, 0.5)))), 40.0);
          float tw = 0.75 + 0.25 * sin(uGemTime * 3.0 + dot(vIW, vec3(13.1, 7.3, 9.7)));
          float fh = fract(sin(dot(floor(normalize(vIN) * 6.0 + 0.5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);   // per facet (flat normals): light / dark facets like a cut stone
          gl_FragColor.rgb = gl_FragColor.rgb * (0.55 + 0.9 * fh) + vec3(1.0) * sp * 1.4 * tw; }` : `#include <dithering_fragment>
        { vec3 vd = normalize(cameraPosition - vIW); vec3 rf = reflect(-vd, normalize(vIN)); gl_FragColor.rgb += vec3(1.0, 0.92, 0.7) * pow(max(0.0, dot(rf, normalize(vec3(0.45, 0.75, 0.5)))), 90.0) * 0.6; }`);
    }; m.customProgramCacheKey = () => 'pileInst3' + (gem ? 'G' : 'C') + k0; return m; };
    // drop 17: sides 0.58 (was 0.7) and undersides down to 0.26 so a coin's edge and the coin under it separate from its face
    this.coinIMat = shadeIt(new THREE.MeshBasicMaterial({ map: coinAtlas(false), fog: true }), 0.58, 0.42, false);
    this.giltIMat = shadeIt(new THREE.MeshBasicMaterial({ map: coinAtlas(true), fog: true }), 0.58, 0.42, false);
    this.gemIMat = shadeIt(new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }), 0.3, 0.8, true);   // drop 17: facets lit by the light direction (0.3 .. 1.2): each facet reads, gems stop reading as flat blobs
    this.scratch = null;
    // precompute per-visual geometry arrays
    for (const v of this.vis) {
      if (!v.geo) continue;
      const g = v.geo;
      v.P = g.attributes.position.array; v.N = g.attributes.normal ? g.attributes.normal.array : null;
      v.U = g.attributes.uv ? g.attributes.uv.array : null; v.I = g.index ? g.index.array : null;
      v.nv = g.attributes.position.count;
    }
    this.tierTint = this.looks.map(l => [l.tint.r, l.tint.g, l.tint.b]);
    return this;
  }

  // drop 18: the current level's floor plate (VaultLevelFloorsView port, see VAULT_FLOOR)
  updatePlate() {
    const lv = this.f.level | 0; if (lv === this.plateLevel) return; this.plateLevel = lv;
    if (this.plate) { this.group.remove(this.plate); this.plate.geometry.dispose(); this.plate = null; }
    if (!(lv >= 1 && lv <= 4)) return;
    if (!this.plateMat) this.plateMat = bakedMaterial(buildMaterial(this.hallBase, VAULT_FLOOR));
    const y = FLOOR[lv - 1], h = INNER[lv - 1] * HALF, n = Math.max(1, Math.round(2 * h / PLATE.tile)), st = 2 * h / n, o = [0, 0, 0];
    const pos = [], col = [], uv = [], idx = [];
    const vert = (ux, vy, uz, nx, ny, nz, u, v) => { pos.push(ux, vy, -uz); this.light.at(ux, vy + 0.05, -uz, nx, ny, -nz, o); col.push(o[0], o[1], o[2]); uv.push(u, v); return pos.length / 3 - 1; };
    const top = [];   // the top face: a grid of the original's 2.5 m tiles, lit per vertex like the hall
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const ux = CXH - h + i * st, uz = CZH - h + j * st; top.push(vert(ux, y, uz, 0, 1, 0, ux / 4, -(uz / 4 + 1))); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = top[j * (n + 1) + i], b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    for (const [ax, az, bx, bz, nx, nz] of [[-h, -h, h, -h, 0, -1], [h, h, -h, h, 0, 1], [-h, h, -h, -h, -1, 0], [h, -h, h, h, 1, 0]]) {   // the 0.4 m slab edges (unity z)
      const p = [vert(CXH + ax, y, CZH + az, nx, 0, nz, (ax + az) / 4, 1), vert(CXH + bx, y, CZH + bz, nx, 0, nz, (bx + bz) / 4, 1), vert(CXH + ax, y - PLATE.thick, CZH + az, nx, 0, nz, (ax + az) / 4, 1.1), vert(CXH + bx, y - PLATE.thick, CZH + bz, nx, 0, nz, (bx + bz) / 4, 1.1)];
      const ex = pos[p[1] * 3] - pos[p[0] * 3], ez = pos[p[1] * 3 + 2] - pos[p[0] * 3 + 2], snx = nx, snz = -nz;   // outward in three space
      if (-ez * snx + ex * snz > 0) idx.push(p[0], p[2], p[1], p[1], p[2], p[3]); else idx.push(p[0], p[1], p[2], p[1], p[3], p[2]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeBoundingSphere();
    this.plate = new THREE.Mesh(g, this.plateMat); this.plate.name = 'levelFloor' + lv; this.plate.matrixAutoUpdate = false; this.group.add(this.plate);
  }

  chunkCenter(i) {
    const cx = i % NCH, cz = (i / NCH) | 0;
    return [OX + (cx * CH + CH / 2) * CELL, -(OZ + (cz * CH + CH / 2) * CELL)];
  }

  // a take at world (x, z): bowl of radius r (m), depth d (m) at the centre; the touched chunks rebuild (closest first)
  pluck(x, zThree, r, d) {
    const f = this.f, gcx = (x - OX) / CELL, gcz = (-zThree - OZ) / CELL, rc = r / CELL;
    if (!Number.isFinite(gcx) || !Number.isFinite(gcz) || !(rc > 0)) return;
    const x0 = Math.max(0, Math.floor(gcx - rc)), x1 = Math.min(NX - 1, Math.ceil(gcx + rc)), z0 = Math.max(0, Math.floor(gcz - rc)), z1 = Math.min(NZ - 1, Math.ceil(gcz + rc));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const c = iz * NX + ix; if (f.count[c] <= 0) continue;
      const u = Math.hypot(ix + 0.5 - gcx, iz + 0.5 - gcz) / rc; if (u >= 1) continue;
      this.dent[c] = Math.min(DENT.max, this.dent[c] + d * (1 - u * u));
      f.dirty.add(((iz / CH) | 0) * NCH + ((ix / CH) | 0));
    }
  }
  update(eye) {
    this.eye.copy(eye); this.updatePlate();
    const f = this.f;
    if (f.levelSeq !== this.dentSeq) { this.dentSeq = f.levelSeq; this.dent.fill(0); }
    // near/far state changes also need a rebuild (no per-frame allocation)
    let heroBest = Infinity, heroI = -1;
    for (let i = 0; i < NCH * NCH; i++) {
      const x = OX + ((i % NCH) * CH + CH / 2) * CELL, z = -(OZ + (((i / NCH) | 0) * CH + CH / 2) * CELL);
      const near = this.ringAt(Math.hypot(x - eye.x, z - eye.z));
      const ch = this.chunks[i];
      if (!ch || ch.near !== near) f.dirty.add(i);
      // drop 17: the hero disc follows the eye: a dense chunk within reach of it re-splits (partition, ~0.1 ms) after the eye
      // moved heroStep; chunks whose hero set is already empty and stays out of reach are skipped
      else if (near === 3 && ch.raw && !f.dirty.has(i) && Math.hypot(eye.x - ch.hx, eye.z - ch.hz) > this.heroStep && (ch.nh > 0 || Math.hypot(x - eye.x, z - eye.z) < this.heroR + CH * CELL * 0.75)) {
        const d = Math.hypot(x - eye.x, z - eye.z); if (d < heroBest) { heroBest = d; heroI = i; } }   // one re-split per frame, the closest
    }
    if (heroI >= 0) this.partition(this.chunks[heroI]);
    if (!f.dirty.size && !(f.takeLog && f.takeLog.length)) { this.underPass(); return 0; }
    // drop 20: HOT chunks (money is being taken in or next to them: a fast vacuum / dig) are rebuilt NOW, backing and coins, in the same frame, outside
    // the one-job-at-a-time slice (a burst otherwise starved them behind the nearest chunk's job for seconds: coins already gone showed the backing
    // and, between old and new states, the room). Capped at hotMs per frame (at least one chunk); distant chunks keep the budget.
    const tl = f.takeLog, nowMs = performance.now(); let nHot = 0;
    if (tl && tl.length) { for (let k = 0; k < tl.length; k += 3) this.hot.push(tl[k], tl[k + 1], tl[k + 2], nowMs + this.hotTtl); tl.length = 0; }
    for (let k = this.hot.length - 4; k >= 0; k -= 4) if (this.hot[k + 3] < nowMs) this.hot.splice(k, 4);
    this.hotFrame = (this.hotFrame | 0) + 1;
    if (this.hot.length && f.dirty.size && this.hotFrame % this.hotEvery === 0) {   // every hotEvery-th frame: a dense chunk costs ~5 ms (20 ms on a phone)
      const hl = []; for (const i of f.dirty) { const [ccx, ccz] = this.chunkCenter(i); let best = 1e9; for (let k = 0; k < this.hot.length; k += 4) { const d = Math.hypot(ccx - this.hot[k], ccz - this.hot[k + 1]) - (this.hot[k + 2] + 2 + CH * CELL * 0.71); if (d < best) best = d; } if (best < 0 && this.chunks[i] && this.chunks[i].near >= 2) hl.push([this.chunks[i].hotAt || 0, i]); }   // stalest first: every hot chunk is refreshed in turn
      if (hl.length) {
        hl.sort((a, b) => a[0] - b[0]);
        if (this.job && !hl.some(h => h[1] === this.job.i)) { f.dirty.add(this.job.i); this.job = null; }   // free the slot: the old meshes stay drawn, the chunk is redone later
        const th = performance.now();
        for (const [, i] of hl) { if (nHot > 0 && performance.now() - th > this.hotMs) break; if (this.job && this.job.i === i) { while (!this.job.gen.next().done); this.endJob(); }
          else { const ch = this.chunks[i]; if (ch && ch.under) { this.underQ.delete(i); this.buildUnder(ch, (i % NCH) * CH, ((i / NCH) | 0) * CH, 99); } this.build(i); }
          f.dirty.delete(i); nHot++; if (this.chunks[i]) this.chunks[i].hotAt = nowMs; }
      }
    }
    // closest dirty chunks first
    const list = [...f.dirty].sort((a, b) => {
      const [ax, az] = this.chunkCenter(a), [bx, bz] = this.chunkCenter(b);
      return Math.hypot(ax - eye.x, az - eye.z) - Math.hypot(bx - eye.x, bz - eye.z);
    });
    // drop 16 (fps): the rebuild budget is TIME, not a chunk count: always one chunk, then more only while under buildMs
    // (a dense chunk is ~3.4 ms on a desktop; three in one frame made a visible hitch on a phone)
    let n = 0; const t0 = performance.now();
    if (this.budget >= 50) { if (this.job) { while (!this.job.gen.next().done); this.job = null; } for (const i of list) { this.build(i); f.dirty.delete(i); n++; } }   // a load-time fill (budget 200+) is not time-sliced
    else {
      if (this.job) this.stepJob(t0);
      for (const i of list) {
        if (n > 0 && performance.now() - t0 > this.buildMs) break;
        if (this.job && this.job.i === i) continue;
        const ch = this.chunks[i], [ccx, ccz] = this.chunkCenter(i), near = this.ringAt(Math.hypot(ccx - eye.x, ccz - eye.z));
        if (!ch || near <= 1) { this.build(i); f.dirty.delete(i); n++; continue; }   // a new chunk fills at once; far / none rings are cheap
        if (this.job) continue;   // one heavy job at a time
        f.dirty.delete(i); this.startJob(i); n++; this.stepJob(t0);
      }
    }
    for (const b of this.blockDirty) this.buildBlock(b); this.blockDirty.clear();
    this.underPass();
    return n;
  }

  build(i) {
    const f = this.f, cx0 = (i % NCH) * CH, cz0 = ((i / NCH) | 0) * CH;
    const [ccx, ccz] = this.chunkCenter(i);
    const near = this.ringAt(Math.hypot(ccx - this.eye.x, ccz - this.eye.z));
    let ch = this.chunks[i];
    if (!ch) { ch = this.chunks[i] = { under: null, items: null, near }; }
    ch.near = near;
    // drop 18: the backing depends on the field only (not on the LOD ring): a ring change keeps it; an 8 x 8 block is rebuilt when
    // a hash of its cells + the 3-cell ring the UnderlayJob port reads (count, floor, dent, level) changed
    if (!ch.under) this.buildUnder(ch, cx0, cz0, 99); else this.underQ.add(i);   // first build: now; later changes: the underlay pass
    if (near) { const g = this.instGen(ch, cx0, cz0, near, i, false); while (!g.next().done); } else this.clearInst(ch, i);
  }
  // drop 19: a chunk's coin meshes (+ its share of the far block) go only when the replacement is ready
  clearInst(ch, i) {
    for (const k of ['items', 'gilt', 'gem', 'hItems', 'hGilt', 'hGem', 'deep']) this.disposeMesh(ch, k); ch.raw = null; ch.nh = 0;
    if (ch.far) { ch.far = null; this.blockDirty.add(this.blockOf(i)); }
  }
  // drop 19 (fps): a dense / mid chunk is rebuilt as a JOB over several frames (one row of 16 cells per step, steps while under
  // buildMs, at least one per frame), into its own scratch; the old meshes stay drawn until the job ends (17-27 coins per cell made
  // one chunk ~5 ms on a desktop = a 20+ ms hitch on a phone when built in one frame)
  startJob(i) {
    const cx0 = (i % NCH) * CH, cz0 = ((i / NCH) | 0) * CH, [ccx, ccz] = this.chunkCenter(i), near = this.ringAt(Math.hypot(ccx - this.eye.x, ccz - this.eye.z));
    let ch = this.chunks[i]; ch.near = near;
    if (!ch.under) this.buildUnder(ch, cx0, cz0, 99); else this.underQ.add(i);
    this.job = { i, gen: this.instGen(ch, cx0, cz0, near, i, true) };
  }
  // drop 20: when a chunk's new coins go in, its backing goes in the SAME frame (a stale backing that stood higher than the new coins hid them: a brown sheet)
  endJob() { const i = this.job.i, ch = this.chunks[i]; this.job = null; if (ch && ch.under) { this.underQ.delete(i); this.buildUnder(ch, (i % NCH) * CH, ((i / NCH) | 0) * CH, 99); } }
  stepJob(t0) {
    let first = true;
    while (this.job && (first || performance.now() - t0 < this.buildMs)) { first = false; if (this.job.gen.next().done) this.endJob(); }
  }
  // drop 16: instanced meshes share the coin / gem geometry: release only their instance buffers
  disposeMesh(ch, k) { if (ch[k]) { this.group.remove(ch[k]); if (ch[k].isInstancedMesh) ch[k].dispose(); else ch[k].geometry.dispose(); ch[k] = null; } }
  // LOD ring of a chunk centre at distance d: 2 dense (near), 1 mid (thinner), 0 none (the underlay only)
  ringAt(d) { const m = CH * CELL * 0.7; return d < this.denseNear + m ? 3 : d < this.itemsNear + m ? 2 : d < this.farDist + m ? 1 : 0; }

  // drop 18: the underlay pass (the original's UnderlayPass / UnderlayBudgetMs): changed 8 x 8 backing blocks are recomputed here,
  // at least one block per frame, more while under underMs; a chunk's mesh is re-merged once all its blocks are current
  underPass() {
    if (!this.underQ.size) return; const t0 = performance.now(); let first = true;
    for (const i of this.underQ) {
      if (!first && (this.budget < 50 && performance.now() - t0 > this.underMs)) break;
      const ch = this.chunks[i]; if (!ch) { this.underQ.delete(i); continue; }
      const left = this.buildUnder(ch, (i % NCH) * CH, ((i / NCH) | 0) * CH, this.budget >= 50 ? 99 : 1); first = false;
      if (!left) this.underQ.delete(i);
    }
  }
  underHash(cx0, cz0, w) {
    const f = this.f; let h = (f.levelSeq | 0) * 16777619 ^ 2166136261;
    for (let z = Math.max(0, cz0 - 3); z < Math.min(NZ, cz0 + w + 3); z++) for (let x = Math.max(0, cx0 - 3); x < Math.min(NX, cx0 + w + 3); x++) {
      const c = z * NX + x; h = Math.imul(h ^ f.count[c], 16777619); h = Math.imul(h ^ f.floorQ[c], 16777619); h = Math.imul(h ^ ((this.dent[c] * 1e5) | 0), 16777619); }
    return h;
  }
  // drop 18: the pile BACKING is a port of the original's PileRenderer+UnderlayJob (recon ~/shred-ref/step0/solid18.md):
  // 9 points per money cell (3 x 3 at half-cell spacing) at Surface(B-spline of Control) - depth; a HIDDEN cell (<= drawnNotes
  // notes, or its surface - depth at or under the floor) sits at floor - HiddenDepth 0.45; a point shared by neighbouring cells
  // on the same floor (within StepTolerance 0.45) takes the MIN of their heights, so a dug bowl keeps going down through the
  // floor (nothing to look under); SKIRTS only on a side whose neighbour is outside the field or on a floor > 0.45 away (stair
  // risers, the lid edge), down to the own floor (- BorderTuck 0.15 at the field border). Not ported: Lump (see solid18.md).
  buildUnderBlock(cx0, cz0) {   // one 8 x 8 block (the original's ChunkCells 8): typed arrays, merged per chunk by buildUnder
    // drop 19: UnderlayJob depth = underlayDepth + underlayStack, underlayStack = (deepDrawn x deepSpacing + DeepInset) x itemScale,
    // DeepInset = max(deepSpacing, look spacing) - deepSpacing / 2 (MoneyPile.c ~8450): 0.25 m under the top, below the deep shell;
    // hidden = count <= g.drawn = deepDrawn (full game)
    const f = this.f, P = this.P, inset = Math.max(P.deepSpacing, ...P.looks.map(l => l.spacing || 0)) - P.deepSpacing * 0.5;
    const depth = P.underlayDepth + (P.deepDrawn * P.deepSpacing + inset) * P.itemScale, drawn = P.deepDrawn, STEP = 0.45, HID = 0.45, TUCK = 0.15;
    const R = 3, S = UB + 2 * R, ox = cx0 - R, oz = cz0 - R;   // a margin of 3 cells: Shared needs own of the ring, Surface ctrl of 2 rings more
    const sc = this.uScr || (this.uScr = { top: new Float32Array(S * S), flo: new Float32Array(S * S), cnt: new Int32Array(S * S), ctrl: new Float32Array(S * S), own: new Float32Array(S * S * 9), gx: new Float32Array(S * S * 9), gz: new Float32Array(S * S * 9), hid: new Uint8Array(S * S) });
    const { top, flo, cnt, ctrl, own, gx, gz, hid } = sc;
    const L = (x, z) => (z - oz) * S + (x - ox);   // local index of a field cell (x, z) inside the margin block
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = Math.min(NX - 1, Math.max(0, ox + i)), z = Math.min(NZ - 1, Math.max(0, oz + j)), c = z * NX + x, k = j * S + i;
      flo[k] = f.floorQ[c] * T; cnt[k] = f.count[c]; top[k] = f.count[c] > 0 ? Math.max(flo[k], f.heightQ(c) * T - this.dent[c]) : flo[k];
    }
    const conn = (a, b) => { if (Math.abs(flo[a] - flo[b]) <= STEP) return true; return Math.max(flo[a], flo[b]) + 0.05 < Math.min(top[a], top[b]); };
    const at = (i, j) => Math.min(S - 1, Math.max(0, j)) * S + Math.min(S - 1, Math.max(0, i));
    for (let j = 1; j < S - 1; j++) for (let i = 1; i < S - 1; i++) {   // PileMath.Control
      const a = j * S + i; let v = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const b = at(i + dx, j + dz), w = (dx ? -0.125 : 1.25) * (dz ? -0.125 : 1.25); v += w * (conn(a, b) ? top[b] : top[a]); }
      ctrl[a] = v;
    }
    const W6 = new Float64Array(6), D6 = new Float64Array(6), flat = sc.flat || (sc.flat = new Uint8Array(S * S));
    for (let j = 2; j < S - 2; j++) for (let i = 2; i < S - 2; i++) {   // every cell of the 5 x 5 around on one floor: Connected is always true (same result, no per-tap test)
      const a = j * S + i; let ok = 1;
      for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(flo[at(i + dx, j + dz)] - flo[a]) > STEP) { ok = 0; break; }
      flat[a] = ok; }
    const surf = (a, px, pz, g) => {   // PileMath.Surface at world unity (px, pz) for local cell a; g[0], g[1] = gradient
      const fx = (px - OX) / CELL - 0.5, fz = (pz - OZ) / CELL - 0.5, nx = Math.round(fx), nz = Math.round(fz), tx = fx - nx, tz = fz - nz;
      W6[0] = 0.5 * (0.5 - tx) * (0.5 - tx); W6[1] = 0.75 - tx * tx; W6[2] = 0.5 * (tx + 0.5) * (tx + 0.5); W6[3] = 0.5 * (0.5 - tz) * (0.5 - tz); W6[4] = 0.75 - tz * tz; W6[5] = 0.5 * (tz + 0.5) * (tz + 0.5);
      D6[0] = tx - 0.5; D6[1] = -2 * tx; D6[2] = tx + 0.5; D6[3] = tz - 0.5; D6[4] = -2 * tz; D6[5] = tz + 0.5;
      let v = 0, gX = 0, gZ = 0;
      for (let b = 0; b < 3; b++) for (let q = 0; q < 3; q++) {
        const cxn = Math.min(NX - 1, Math.max(0, nx - 1 + q)), czn = Math.min(NZ - 1, Math.max(0, nz - 1 + b)), n = at(cxn - ox, czn - oz), cv = flat[a] || conn(a, n) ? ctrl[n] : ctrl[a];
        v += W6[q] * W6[3 + b] * cv; gX += D6[q] * W6[3 + b] * cv; gZ += W6[q] * D6[3 + b] * cv;
      }
      g[0] = gX / CELL; g[1] = gZ / CELL;
      if (v < flo[a]) { g[0] = g[1] = 0; return flo[a]; }
      return v;
    };
    const g2 = [0, 0], P2 = 2 * S + 1, pc = this.uPC || (this.uPC = { seq: new Int32Array(P2 * P2), v: new Float32Array(P2 * P2 * 3), n: 0 }); pc.n++;
    for (let j = 2; j < S - 2; j++) for (let i = 2; i < S - 2; i++) {   // own heights of the chunk + a ring of 1 (Execute, pass 1)
      const a = j * S + i, h = cnt[a] <= drawn || top[a] - depth <= flo[a]; hid[a] = h ? 1 : 0;
      for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) { const o = a * 9 + k * 3 + q;
        if (h) { own[o] = flo[a] - HID; gx[o] = gz[o] = 0; continue; }
        const pk = (2 * j + k) * P2 + 2 * i + q;   // a flat cell's Surface at a point is the same for every cell sharing it: computed once
        if (flat[a] && pc.seq[pk] === pc.n) { own[o] = pc.v[pk * 3]; gx[o] = pc.v[pk * 3 + 1]; gz[o] = pc.v[pk * 3 + 2]; continue; }
        own[o] = surf(a, OX + (ox + i + q * 0.5) * CELL, OZ + (oz + j + k * 0.5) * CELL, g2) - depth; gx[o] = g2[0]; gz[o] = g2[1];
        if (flat[a]) { pc.seq[pk] = pc.n; pc.v[pk * 3] = own[o]; pc.v[pk * 3 + 1] = g2[0]; pc.v[pk * 3 + 2] = g2[1]; } }
    }
    // a cell is drawn when it or a neighbour holds money on a floor (an empty cell far from money stays under the floor anyway)
    const shared = (a, i, j, q, k) => {   // UnderlayJob.Shared: min over the cells sharing point (q, k) of cell a
      let v = own[a * 9 + k * 3 + q]; const GX = 2 * i + q, GZ = 2 * j + k;
      for (let nj = Math.floor((GZ - 1) / 2); nj <= Math.floor(GZ / 2); nj++) for (let ni = Math.floor((GX - 1) / 2); ni <= Math.floor(GX / 2); ni++) {
        if (ni === i && nj === j) continue; const b = nj * S + ni, lq = GX - 2 * ni, lk = GZ - 2 * nj;
        if (lq < 0 || lq > 2 || lk < 0 || lk > 2 || Math.abs(flo[b] - flo[a]) > STEP || !(cnt[b] > 0 || top[b] <= flo[b] + 0.001)) continue;
        const w = own[b * 9 + lk * 3 + lq]; if (w < v) v = w; }
      return v;
    };
    const pos = [], col = [], uv = [], idx = [], cov = [], o = [0, 0, 0], tile = P.underlayTile, shade = P.underlayShade;
    const H9 = new Float32Array(9);
    // light: sampled once per point of the half-cell grid (a point shared by 2-4 cells has one height and ~one normal)
    const G2 = 2 * UB + 1, lk = this.uLK || (this.uLK = { seq: new Int32Array(G2 * G2), v: new Float32Array(G2 * G2 * 3), n: 0 }); lk.n++;
    let mt = UNDER_TINT[0], ft = UNDER_TINT[0], ca = 0, isSkirt = false;
    const tint = (gi, gk, sh, nx, ny, nz, px, py, pz) => {   // vertex colour (far texture) + aUT (near dark fill) for one vertex
      let r, gg, bb;
      if (gi >= 0) { const kk = gk * G2 + gi; if (lk.seq[kk] !== lk.n) { this.light.at(px, py + 0.1, pz, nx, ny, nz, o); lk.v[kk * 3] = o[0]; lk.v[kk * 3 + 1] = o[1]; lk.v[kk * 3 + 2] = o[2]; lk.seq[kk] = lk.n; }
        r = lk.v[kk * 3]; gg = lk.v[kk * 3 + 1]; bb = lk.v[kk * 3 + 2]; }
      else { this.light.at(px, py + 0.1, pz, nx, ny, nz, o); r = o[0]; gg = o[1]; bb = o[2]; }
      const k = sh * P.brightness * 1.6;
      col.push(r * sh * mt[0], gg * sh * mt[1], bb * sh * mt[2]);
      cov.push(r * k * ft[0], gg * k * ft[1], bb * k * ft[2], isSkirt ? -1 : ca);
    };
    for (let j = 0; j < UB; j++) for (let i = 0; i < UB; i++) {
      const x = cx0 + i, z = cz0 + j; if (x >= NX || z >= NZ) continue;
      const c = z * NX + x, a = L(x, z), li = i + R, lj = j + R;
      if (f.count[c] <= 0 && !(f.floorQ[c] > f.floorQReal[c])) { let near = false;   // an empty floor cell: drawn only when a neighbour holds money (its points dive under the floor)
        for (let dz = -1; dz <= 1 && !near; dz++) for (let dx = -1; dx <= 1; dx++) if (cnt[at(li + dx, lj + dz)] > 0) { near = true; break; }
        if (!near) continue; }
      isSkirt = false;
      for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) H9[k * 3 + q] = shared(a, li, lj, q, k);
      let mx = -Infinity; for (let n = 0; n < 9; n++) mx = Math.max(mx, H9[n]);
      { const lt = P.lookOfTier[Math.max(0, f.count[c] > 0 ? f.surfaceTier(c) : f.tierAtQ(f.heightQ(c)))]; mt = UNDER_TINT[lt] || UNDER_TINT[0]; ft = tierTint(lt); ca = Math.min(1, Math.max(0, f.count[c]) * T / 0.06); }
      if (mx > flo[a] - 0.05) {   // the top surface (all under the floor = nothing to draw)
        const v0 = pos.length / 3;
        for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) {
          const n = k * 3 + q, ux = OX + (x + q * 0.5) * CELL, uz = OZ + (z + k * 0.5) * CELL, y = H9[n];
          let nx = -gx[a * 9 + n], ny = 1, nz = gz[a * 9 + n]; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;   // three z = -unity z
          pos.push(ux, y, -uz); uv.push(ux / tile, uz / tile);
          tint(2 * i + q, 2 * j + k, shade * (1 - P.slopeShade * (1 - ny) * 0.5), nx, ny, nz, ux, y, -uz);
        }
        for (let k = 0; k < 2; k++) for (let q = 0; q < 2; q++) { const A = v0 + k * 3 + q, B = A + 1, C = A + 3, D = C + 1; idx.push(A, B, C, B, D, C); }   // z flipped -> faces up
      }
      // skirts: side 0 -z, 1 +z, 2 -x, 3 +x (unity); neighbour outside the field or on a floor > 0.45 away
      isSkirt = true;
      for (let s = 0; s < 4; s++) {
        const nxc = x + (s === 2 ? -1 : s === 3 ? 1 : 0), nzc = z + (s === 0 ? -1 : s === 1 ? 1 : 0), border = nxc < 0 || nzc < 0 || nxc >= NX || nzc >= NZ;
        if (!border && Math.abs(f.floorQ[nzc * NX + nxc] * T - flo[a]) <= STEP) continue;
        if (f.count[c] <= 0) continue;   // an empty cell has nothing to wall in
        const bot = flo[a] - (border ? TUCK : 0), pts = s === 0 ? [0, 1, 2] : s === 1 ? [6, 7, 8] : s === 2 ? [0, 3, 6] : [2, 5, 8];
        const snx = s === 2 ? -1 : s === 3 ? 1 : 0, snz = s === 0 ? 1 : s === 1 ? -1 : 0, v0 = pos.length / 3;   // outward normal, three space
        for (const n of pts) { const k = (n / 3) | 0, q = n % 3, ux = OX + (x + q * 0.5) * CELL, uz = OZ + (z + k * 0.5) * CELL, ht = hid[a] ? bot : H9[n], hb = Math.min(ht, bot);
          for (const yy of [ht, hb]) { pos.push(ux, yy, -uz); uv.push((s < 2 ? ux : uz) / tile, yy / tile); tint(-1, 0, shade * 0.9, snx, 0, snz, ux, yy, -uz); } }
        for (let m = 0; m < 2; m++) { const A = v0 + m * 2, B = A + 1, C = A + 2, D = A + 3;   // A top, B bottom of point m; C, D of point m + 1
          const ex = pos[C * 3] - pos[A * 3], ez = pos[C * 3 + 2] - pos[A * 3 + 2];   // (B - A) x (C - A) with B - A = (0, -h, 0): (-h ez, 0, h ex) -> sign of (-ez, ex)
          if (-ez * snx + ex * snz > 0) idx.push(A, B, C, C, B, D); else idx.push(A, C, B, C, D, B); }
      }
    }
    return { pos: new Float32Array(pos), col: new Float32Array(col), uv: new Float32Array(uv), cov: new Float32Array(cov), idx };
  }

  // drop 18: per chunk the backing is 4 blocks of 8 x 8 cells (the original rebuilds its underlay per 8-cell chunk / row band);
  // each block keeps its arrays and a hash of its cells + the 3-cell ring it reads; only changed blocks are recomputed, then
  // the 4 are concatenated into the chunk's one mesh (no extra draw calls)
  // max: changed blocks to recompute in this call; returns the number left (the chunk is merged once none is left)
  buildUnder(ch, cx0, cz0, max = 99) {
    const f = this.f; if (!ch.ub) ch.ub = [null, null, null, null]; let changed = ch.uPend || false, done = 0, left = 0;
    for (let b = 0; b < 4; b++) { const bx = cx0 + (b & 1) * UB, bz = cz0 + (b >> 1) * UB, h = this.underHash(bx, bz, UB);
      if (ch.ub[b] && ch.ub[b].h === h) continue;
      if (done >= max) { left++; continue; } done++; changed = true;
      if (bx >= NX || bz >= NZ) { ch.ub[b] = { h, pos: new Float32Array(0), col: new Float32Array(0), uv: new Float32Array(0), cov: new Float32Array(0), idx: [] }; continue; }
      ch.ub[b] = this.buildUnderBlock(bx, bz); ch.ub[b].h = h; }
    if (left) { ch.uPend = changed; return left; }
    ch.uPend = false; if (!changed && ch.under) return 0;
    let nv = 0, ni = 0; for (const u of ch.ub) { nv += u.pos.length / 3; ni += u.idx.length; }
    this.disposeMesh(ch, 'under'); if (!ni) return 0;
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), cov = new Float32Array(nv * 4), idx = new Uint32Array(ni);
    let ov = 0, oi = 0; for (const u of ch.ub) { const n = u.pos.length / 3; pos.set(u.pos, ov * 3); col.set(u.col, ov * 3); uv.set(u.uv, ov * 2); cov.set(u.cov, ov * 4);
      for (let k = 0; k < u.idx.length; k++) idx[oi + k] = u.idx[k] + ov; ov += n; oi += u.idx.length; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aUT', new THREE.BufferAttribute(cov, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    ch.under = new THREE.Mesh(g, this.underMat); ch.under.matrixAutoUpdate = false; this.group.add(ch.under); return 0;
  }

  // drop 16: one instance per coin / gem. Per money cell: `top` coins scattered over the whole cell (random yaw, the slope +
  // a random lean, a few propped up), sunk a little at random so they overlap in layers, plus at times a COLUMN of 2..colMax
  // stacked coins (the owner reference: a hoard of stacked columns). Gem cells mix faceted gems with gold coins. Colour =
  // baked light x look tint x tier material (instanceColor). C4: an instance whose rim dips under its cell floor is lifted;
  // one whose footprint reaches over a higher neighbour floor (a stair riser) is dropped. Instance buffers are made per
  // rebuild (dirty chunks only, never per frame).
  // drop 16 (fps): the far ring is drawn per BLOCK of 3 x 3 chunks (one InstancedMesh per kind per block) instead of per
  // chunk: up to 9 blocks x 3 kinds draw calls for the whole far room. Chunks keep their far instance data; a block is
  // re-assembled (a concatenation) when one of its chunks changes.
  blockOf(i) { return (((i / NCH) | 0) / 3 | 0) * 3 + ((i % NCH) / 3 | 0); }
  buildBlock(b) {
    let B = this.blocks[b]; if (!B) B = this.blocks[b] = { c: null, g: null, t: null };
    const bx = (b % 3) * 3, bz = ((b / 3) | 0) * 3, geo = { c: this.coinGeos[1], g: this.gemGeos[1], t: this.coinGeos[1] }, mat = { c: this.coinIMat, g: this.gemIMat, t: this.giltIMat };
    for (const k of ['c', 'g', 't']) {
      if (B[k]) { this.group.remove(B[k]); B[k].dispose(); B[k] = null; }
      let n = 0; for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) { const ch = this.chunks[(bz + dz) * NCH + bx + dx]; if (ch && ch.far) n += ch.far[k][1].length / 3; }
      if (!n) continue;
      const M = new Float32Array(n * 16), C = new Float32Array(n * 3); let o = 0;
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) { const ch = this.chunks[(bz + dz) * NCH + bx + dx]; if (!ch || !ch.far) continue; const F = ch.far[k];
        M.set(F[0], o * 16); C.set(F[1], o * 3); o += F[1].length / 3; }
      const im = new THREE.InstancedMesh(geo[k], mat[k], n); im.instanceMatrix = new THREE.InstancedBufferAttribute(M, 16); im.instanceColor = new THREE.InstancedBufferAttribute(C, 3);
      im.matrixAutoUpdate = false; im.computeBoundingSphere(); B[k] = im; this.group.add(im);
    }
  }
  *instGen(ch, cx0, cz0, ring, ci, own) {
    const f = this.f, P = this.P, D = ring === 3 ? INST.dense : ring === 2 ? INST.mid : { ...INST.far, top: this.farTop }, per = CH * CH * (Math.max(D.top, INST.coverMax) + D.colMax + 1) + (ring >= 2 ? INST.faceMax : 0);
    const sk = own ? 'jobScratch' : 'scratch';
    if (!this[sk] || this[sk].cap < per) { const mkB = () => [new Float32Array(per * 16), new Float32Array(per * 3)]; this[sk] = { cap: per, c: mkB(), g: mkB(), t: mkB(), d: mkB() }; }
    const S = this[sk], n = { c: 0, g: 0, t: 0, d: 0 }, m = _im, q = _iq, q2 = _iq2, e = _ie, sv = _is, tp = _itp, up = _iup, o = [0, 0, 0];
    let hcC = 0, cavC = 0, faceBudget = ring >= 2 ? INST.faceMax : 0;   // drop 17: per-cell AO inputs (surface height, cavity)
    const tilt = P.tiltDegrees * Math.PI / 180, sc = P.itemScale, br = P.brightness, fq = f.floorQ;
    // drop 19 (fps): put() runs ~100 k times per full rebuild: integer kinds (0 coin, 1 gem, 2 gilt, 3 deep), the cell's slope
    // quaternion once per cell (qUp), a fixed table of the 8 rim probe directions, the matrix copied with a plain loop
    const KS = [S.c, S.g, S.t, S.d], KN = new Int32Array(4), qUp = _iq3;
    const put = (kind, x, y, z, tx, yaw, tz, s, col) => {
      const isGem = kind === 1;
      q2.setFromEuler(e.set(tx, yaw, tz)); q.copy(qUp).multiply(q2); m.compose(tp.set(x, y, z), q, sv.set(s, s, s));
      const E = m.elements, rr = (isGem ? 0.1 : INST.r) * s, dip = rr * Math.sqrt(E[1] * E[1] + E[9] * E[9]) / s + (E[5] < 0 ? INST.h * s * -E[5] / s : 0);   // drop 20: a coin turned past on-edge has its TOP rim lowest: + the thickness
      // the footprint reaches rr + the thickness x the horizontal part of the coin's axis (a coin on edge: its top face sits beside its bottom face)
      const R = rr + (isGem ? 0.115 : INST.h) * Math.sqrt(E[1] * E[1] + E[9] * E[9]);
      let yMin = y - dip; const cx = Math.floor((x - OX) / CELL), cz = Math.floor((-z - OZ) / CELL), fy = fq[Math.max(0, Math.min(NZ - 1, cz)) * NX + Math.max(0, Math.min(NX - 1, cx))] * T;
      // the rim reaches into the neighbour cells (a dug pit's wall / stair): clear the highest floor under the coin's disc
      // (centre + 8 rim probes), unless that floor stands over the coin (> 0.03: the coin is skipped below)
      let fyM = fy; for (let k = 0; k < 8; k++) { const qx = Math.floor((x + RIM8[k * 2] * R - OX) / CELL), qz = Math.floor((-(z + RIM8[k * 2 + 1] * R) - OZ) / CELL);
        if (qx >= 0 && qz >= 0 && qx < NX && qz < NZ) { const fn = fq[qz * NX + qx] * T; if (fn > fyM && fn <= yMin + 0.03) fyM = fn; } }
      if (yMin < fyM + 0.001) { E[13] += fyM + 0.001 - yMin; yMin = fyM + 0.001; }
      for (let k = 0; k < 4; k++) { const ax = x + (k === 0 ? R : k === 1 ? -R : 0), az = z + (k === 2 ? R : k === 3 ? -R : 0), qx = Math.floor((ax - OX) / CELL), qz = Math.floor((-az - OZ) / CELL);
        if (qx >= 0 && qz >= 0 && qx < NX && qz < NZ && fq[qz * NX + qx] * T > yMin + 0.03) return; }
      // drop 17/19: baked AO by depth of the instance's top under the cell surface (original aoMin / aoRange) x the cell cavity
      const top = E[13] + (isGem ? 0.115 : INST.h) * E[5], below = Math.max(0, hcC - top);
      const ao = (1 - (1 - INST.aoMin) * Math.min(1, below / INST.aoRange)) * (1 - INST.cavity * cavC) * (isGem ? 0.6 : 1);   // gems: 0.6, so the lit facets do not clip to one flat colour
      const B = KS[kind], i = KN[kind]++, M = B[0], o16 = i * 16; for (let j = 0; j < 16; j++) M[o16 + j] = E[j];
      B[1][i * 3] = col[0] * ao; B[1][i * 3 + 1] = col[1] * ao; B[1][i * 3 + 2] = col[2] * ao;
    };
    const col = [0, 0, 0];
    for (let j = 0; j < CH; j++) { if (j) yield; for (let i = 0; i < CH; i++) {
      const x = cx0 + i, z = cz0 + j; if (x >= NX || z >= NZ) continue;
      const c = z * NX + x; if (f.count[c] <= 0) continue;
      const tier = f.surfaceTier(c), lk = P.lookOfTier[Math.max(0, tier)], look = this.looks[lk], gilt = f.giltMask[c] > 0, gemCell = isGemTier(lk);
      const hc = f.heightQ(c) * T - this.dent[c];
      const hx = (x + 1 < NX && f.count[c + 1] > 0 ? f.heightQ(c + 1) * T : hc) - (x > 0 && f.count[c - 1] > 0 ? f.heightQ(c - 1) * T : hc);
      const hz = (z + 1 < NZ && f.count[c + NX] > 0 ? f.heightQ(c + NX) * T : hc) - (z > 0 && f.count[c - NX] > 0 ? f.heightQ(c - NX) * T : hc);
      const shallow = hc - fq[c] * T < 0.08; if (shallow) up.set(0, 1, 0); else up.set(-hx / (2 * CELL), 1, hz / (2 * CELL)).normalize();
      qUp.setFromUnitVectors(_iy, up);
      { let sN = 0, kN = 0; for (const d of [1, -1, NX, -NX]) { const cn = c + d; if (cn >= 0 && cn < f.count.length && f.count[cn] > 0) { sN += f.heightQ(cn) * T - this.dent[cn]; kN++; } }
        hcC = hc; cavC = kN ? Math.min(1, Math.max(0, (sN / kN - hc) / 0.12)) : 0; }
      // drop 19: DrawnAt(SlopeFactor) = clamp(round(drawn x sf - 0.5), drawn, drawnMax) in coins (dense + mid; far keeps its few);
      // a thin layer only holds the items whose step stays above the floor (at least 2)
      const sf = Math.sqrt(1 + (hx / (2 * CELL)) ** 2 + (hz / (2 * CELL)) ** 2);
      let stepK = INST.step, nTop = ring >= 2 ? Math.min(INST.coverMax, Math.max(INST.cover, Math.round(INST.cover * sf - 0.5))) : Math.max(1, Math.round(D.top * Math.min(1, f.count[c] * T / 0.06)));
      // drop 19: a THIN / dug cell keeps its full cover: the coins lie flat (shallow: no lean, no props, no columns) in a layer compressed into the height
      // that is left (step = (height - sink - 4 mm) / (n - 1), at most INST.step); only a cell nearly empty (< 3 cm) thins out. The original draws one item per
      // note down to 1 and hides the backing of such a cell under the floor (UnderlayJob.Hidden), so what shows between its items is the floor.
      { const hh = hc - fq[c] * T;
        if (ring >= 2) nTop = Math.max(1, Math.round(Math.min(nTop, f.count[c]) * Math.min(1, hh / 0.03)));
        else nTop = Math.min(nTop, Math.max(2, 1 + Math.floor((hh - INST.sink) / INST.step)), f.count[c]);
        stepK = Math.min(INST.step, Math.max(0.0006, (hh - INST.sink - 0.004) / Math.max(1, nTop - 1))); }
      const wx = OX + (x + 0.5) * CELL, wz = -(OZ + (z + 0.5) * CELL);
      this.light.at(wx, hc + 0.1, wz, up.x, up.y, up.z, o);
      const tc = tierTint(lk, gilt), gc = tierTint(2, gilt), lean = shallow ? 0.1 : 1;
      const colour = (h, tcol) => { const vr = (1 + (h - 0.5) * look.variation * 2) * br; col[0] = o[0] * vr * look.tint.r * tcol[0]; col[1] = o[1] * vr * look.tint.g * tcol[1]; col[2] = o[2] * vr * look.tint.b * tcol[2]; return col; };
      for (let k = 0; k < nTop; k++) {
        const jn = f.count[c] - 1 - k, q = billQ(f.salt | 0, c, jn), h1 = q[0], h2 = q[1];   // the original's item k = note count-1-k
        const h3 = hash3(x, z, jn * 5 + 3) / 4294967296, h4 = hash3(x, z, jn * 5 + 4) / 4294967296;
        // drop 20: a metal-coin hoard tumbles far more than the original's flat paper bundles (an owner-led deviation, see STATUS): each coin
        // draws a pose class from its own hashes: settled (0-15 deg, 70 %), leaning (15-40, 24 %), steep (40-66, 5 %), on edge (77-90, 1 %),
        // in a random direction (not tied to where it sits in the cell); it still lies along the surface (qUp), the class only deviates from it.
        // A shallow (thin / dug) cell stays flat (lean), a gem tumbles a little less.
        const h5 = hash3(x, z, jn * 5) / 4294967296, h6 = hash3(x, z, jn * 5 + 1) / 4294967296, h7 = hash3(x, z, jn * 5 + 2) / 4294967296;
        const cls = h5 < POSE[0][0] ? POSE[0] : h5 < POSE[1][0] ? POSE[1] : h5 < POSE[2][0] ? POSE[2] : POSE[3];
        const th = (cls[1] + (cls[2] - cls[1]) * h6) * lean * (gemCell && h4 < INST.gemShare ? 0.6 : 1), az = h7 * 6.283185;
        const px = OX + (x + h1) * CELL, pz = -(OZ + (z + h2) * CELL);
        const tx = th * Math.cos(az), tz = th * Math.sin(az), yaw = h3 * 6.283 + k;
        const y = hc - INST.sink - (ring >= 2 ? k * stepK : D.depth * (1 - (k + h4) / nTop)) + INST.r * 0.5 * Math.max(0, Math.sin(th) - 0.3);   // a leaning coin sticks up out of the layer   // drop 19: one deepSpacing step per item from the top
        const gem = gemCell && h4 < INST.gemShare;
        // drop 19: the original's deep visual: past rank max(deepRank 4, (n + 1) / 2) an item uses the cheaper deep mesh (BuildJob,
        // visual + deepOffset); here a plain dense-ring coin of the mid ring's 8 sides (never a hero coin)
        const deep = ring === 3 && !gem && !gilt && k + 1 > Math.max(4, (nTop + 1) >> 1);
        put(gem ? 1 : gilt ? 2 : deep ? 3 : 0, px, y, pz, tx, yaw, tz, sc * (gem ? 0.9 + 0.25 * h3 : 1), colour(h3, gem ? tc : gemCell ? gc : tc));
      }
      // a column of stacked coins now and then (drop 20: neat TOWERS: flat coins stacked on each other and standing vertically, whatever
      // the slope under them, 2-16 high (most 3-8, the odd tall one), only a hair of jitter; the loose coins lie around their base)
      const hcol = hash3(x, z, 991) / 4294967296;
      if (!shallow && D.col > 0 && hcol < D.col) {
        const h1 = hash3(x, z, 992) / 4294967296, h2 = hash3(x, z, 993) / 4294967296, hn = hash3(x, z, 994) / 4294967296, nc = 2 + Math.floor(hn * hn * (D.colMax - 1));
        const px = OX + (x + 0.2 + 0.6 * h1) * CELL, pz = -(OZ + (z + 0.2 + 0.6 * h2) * CELL), t = gilt ? 2 : 0, tcol = gemCell ? gc : tc;
        const g = Math.sqrt(Math.max(0, sf * sf - 1)), y0 = hc - INST.sink * 2 - INST.r * sc * g * 0.9;   // set the base into a slope so the downhill edge does not float
        qUp.identity();
        for (let u = 0; u < nc; u++) { const hj = hash3(x, z, 995 + u) / 4294967296;
          put(t, px + (hj - 0.5) * 0.008, y0 + u * (INST.h * sc + INST.colGap), pz + (h1 - 0.5) * 0.008, (hj - 0.5) * 0.04, h1 * 6.283 + u * 0.12, (h2 - 0.5) * 0.04, sc, colour(hj, tcol)); }
      }
      // drop 19: a STEEP FACE (a dug / vacuumed pit's wall: the lower neighbour is > faceDrop below this cell's top) shows a cross-section of
      // coins, not the backing: facePerM coins per metre of face (about the same 2.2 x cover as the top), shingled against the wall,
      // from the top down to faceH m (the backing stays behind them as the last resort), budget faceMax per chunk
      if (faceBudget > 0) for (let s4 = 0; s4 < 4; s4++) {
        const ddx = s4 === 0 ? 1 : s4 === 1 ? -1 : 0, ddz = s4 === 2 ? 1 : s4 === 3 ? -1 : 0, xn = x + ddx, zn = z + ddz;
        if (xn < 0 || zn < 0 || xn >= NX || zn >= NZ) continue;
        const cn = zn * NX + xn, hn = f.count[cn] > 0 ? f.heightQ(cn) * T - this.dent[cn] : fq[cn] * T, drop = hc - hn;
        if (drop < INST.faceDrop) continue;
        const H = Math.min(drop, INST.faceH), nf = Math.min(faceBudget, Math.ceil(H * INST.facePerM)); faceBudget -= nf;
        const ox = ddx, oz = -ddz, wx2 = OX + (x + 0.5) * CELL + ox * (0.5 * CELL - 0.07), wz2 = -(OZ + (z + 0.5) * CELL) + oz * (0.5 * CELL - 0.07);   // three z = -unity z
        up.set(ox * 0.93, 0.36, oz * 0.93).normalize(); qUp.setFromUnitVectors(_iy, up);   // the disc faces out of the wall, leaning up a little (shingles)
        const hb = hash3(x, z, 700 + s4) / 4294967296;
        for (let k = 0; k < nf; k++) {
          const u1 = (k * 0.7548776662 + hb) % 1, v1 = (k * 0.5698402909 + hb * 3.1) % 1, h3 = hash3(x, z, 800 + s4 * 64 + k) / 4294967296;
          const along = (u1 - 0.5) * CELL * 0.95, y = hc - INST.sink - v1 * H;
          put(gilt ? 2 : 0, wx2 + Math.abs(oz) * along, y, wz2 + Math.abs(ox) * along, (h3 - 0.5) * 0.5, h3 * 6.283, (v1 - 0.5) * 0.5, sc, colour(h3, tc));
        }
      }
    } }
    this.clearInst(ch, ci);
    n.c = KN[0]; n.g = KN[1]; n.t = KN[2]; n.d = KN[3];
    if (ring === 1) { ch.far = { c: [S.c[0].slice(0, n.c * 16), S.c[1].slice(0, n.c * 3)], g: [S.g[0].slice(0, n.g * 16), S.g[1].slice(0, n.g * 3)], t: [S.t[0].slice(0, n.t * 16), S.t[1].slice(0, n.t * 3)] };
      ch.n = n.c + n.g + n.t; this.blockDirty.add(this.blockOf(ci)); return; }
    const mk = (kind, geo, mat, key) => { const k = n[kind]; if (!k) return;
      const im = new THREE.InstancedMesh(geo, mat, k); im.instanceMatrix = new THREE.InstancedBufferAttribute(S[kind][0].slice(0, k * 16), 16);
      im.instanceColor = new THREE.InstancedBufferAttribute(S[kind][1].slice(0, k * 3), 3); im.matrixAutoUpdate = false; im.computeBoundingSphere(); ch[key] = im; this.group.add(im); };
    ch.n = n.c + n.g + n.t + n.d;
    mk('d', this.coinGeos[2], this.coinIMat, 'deep');
    // drop 17: the dense ring keeps its instances and splits them into hero (modelled coin) / plain by distance to the eye; when
    // the eye moves only the split is redone (a copy of the stored instances, no placement / light work)
    if (ring === 3) { ch.raw = { c: [S.c[0].slice(0, n.c * 16), S.c[1].slice(0, n.c * 3)], g: [S.g[0].slice(0, n.g * 16), S.g[1].slice(0, n.g * 3)], t: [S.t[0].slice(0, n.t * 16), S.t[1].slice(0, n.t * 3)] }; this.heroMeshes(ch); this.partition(ch); return; }
    ch.raw = null; ch.nh = 0;
    mk('c', this.coinGeos[ring], this.coinIMat, 'items'); mk('g', this.gemGeos[ring], this.gemIMat, 'gem'); mk('t', this.coinGeos[ring], this.giltIMat, 'gilt');
  }
  // drop 17: per dense chunk and kind two InstancedMeshes made once per build (plain coin / hero coin, each sized for all the
  // chunk's instances, the chunk's bounding sphere); a re-split only rewrites their instance buffers and counts (no allocation)
  heroMeshes(ch) {
    const spec = { c: [this.coinGeos[3], this.coinIMat, 'items', 'hItems', this.coinGeos[4]], g: [this.gemGeos[3], this.gemIMat, 'gem', 'hGem', this.gemGeos[4]], t: [this.coinGeos[3], this.giltIMat, 'gilt', 'hGilt', this.coinGeos[4]] };
    for (const k of ['c', 'g', 't']) { const [M, C] = ch.raw[k], N = C.length / 3; if (!N) continue;
      const [geo, mat, key, hkey, hgeo] = spec[k];
      const a = new THREE.InstancedMesh(geo, mat, N); a.instanceMatrix = new THREE.InstancedBufferAttribute(M.slice(), 16); a.instanceColor = new THREE.InstancedBufferAttribute(C.slice(), 3); a.computeBoundingSphere();
      const h = new THREE.InstancedMesh(hgeo, mat, N); h.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(N * 16), 16); h.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); h.boundingSphere = a.boundingSphere.clone();
      for (const im of [a, h]) { im.matrixAutoUpdate = false; this.group.add(im); }
      ch[key] = a; ch[hkey] = h; }
  }
  partition(ch) {
    ch.hx = this.eye.x; ch.hz = this.eye.z; ch.nh = 0;
    const r2 = this.heroR * this.heroR, ex = this.eye.x, ez = this.eye.z;
    for (const [k, key, hkey] of [['c', 'items', 'hItems'], ['g', 'gem', 'hGem'], ['t', 'gilt', 'hGilt']]) { const a = ch[key], h = ch[hkey]; if (!a) continue;
      const [M, C] = ch.raw[k], N = C.length / 3, AM = a.instanceMatrix.array, AC = a.instanceColor.array, HM = h.instanceMatrix.array, HC = h.instanceColor.array; let na = 0, nh = 0;
      for (let i = 0; i < N; i++) { const dx = M[i * 16 + 12] - ex, dz = M[i * 16 + 14] - ez, hero = dx * dx + dz * dz < r2, TM = hero ? HM : AM, TC = hero ? HC : AC, o = hero ? nh++ : na++;
        for (let j = 0; j < 16; j++) TM[o * 16 + j] = M[i * 16 + j]; TC[o * 3] = C[i * 3]; TC[o * 3 + 1] = C[i * 3 + 1]; TC[o * 3 + 2] = C[i * 3 + 2]; }
      a.count = na; h.count = nh; a.visible = na > 0; h.visible = nh > 0; ch.nh += nh;
      for (const [im, n] of [[a, na], [h, nh]]) for (const at of [im.instanceMatrix, im.instanceColor]) { if (at.clearUpdateRanges) { at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); } at.needsUpdate = true; } }
  }
  // live instance count (coins + gems + gilt) over the built chunks
  instances() { let k = 0; for (const ch of this.chunks) if (ch && ch.n && ch.near) k += ch.n; return k; }

  buildItems(cx0, cz0, giltOnly = false, gemOnly = null) {
    const f = this.f, P = this.P;
    const list = [];
    let nv = 0, ni = 0;
    const per = this.perCell;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const x = cx0 + i, z = cz0 + j; if (x >= NX || z >= NZ) continue;
      const c = z * NX + x; if (f.count[c] <= 0) continue;
      if ((f.giltMask[c] > 0) !== giltOnly) continue;
      const tier = f.surfaceTier(c); const lk = P.lookOfTier[Math.max(0, tier)], look = this.looks[lk];
      if (gemOnly !== null && isGemTier(lk) !== gemOnly) continue;
      // slope of the cell for tilting
      const hc = f.heightQ(c) * T - this.dent[c];
      const hx = (x + 1 < NX && f.count[c + 1] > 0 ? f.heightQ(c + 1) * T : hc) - (x > 0 && f.count[c - 1] > 0 ? f.heightQ(c - 1) * T : hc);
      const hz = (z + 1 < NZ && f.count[c + NX] > 0 ? f.heightQ(c + NX) * T : hc) - (z > 0 && f.count[c - NX] > 0 ? f.heightQ(c - NX) * T : hc);
      // a thin column (< one bundle) shows fewer items
      const k = Math.min(per, Math.max(1, Math.ceil(f.count[c] * T / 0.06)));
      for (let n = 0; n < k; n++) {
        const h1 = hash3(x, z, n * 3 + 11) / 4294967296, h2 = hash3(x, z, n * 3 + 12) / 4294967296, h3 = hash3(x, z, n * 3 + 13) / 4294967296;
        let vi = look.visuals[0]; for (let w = 0; w < look.cum.length; w++) if (h3 * look.cum[look.cum.length - 1] <= look.cum[w]) { vi = look.visuals[w]; break; }
        const v = this.vis[vi]; if (!v || !v.geo) continue;
        list.push({ x, z, n, v, h1, h2, h3, hx, hz, hc, fy: f.floorQ[c] * T, look, mt: tierTint(lk, giltOnly) });
        nv += v.nv; ni += v.I ? v.I.length : v.nv;
      }
    }
    if (!list.length) return null;
    const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
    let pv = 0, pi = 0;
    const o = [0, 0, 0];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), tp = new THREE.Vector3(), up = new THREE.Vector3(), tmp = new THREE.Vector3();
    const tilt = P.tiltDegrees * Math.PI / 180, sc = P.itemScale;
    for (const it of list) {
      const wx = OX + (it.x + 0.15 + 0.7 * it.h1) * CELL, wuz = OZ + (it.z + 0.15 + 0.7 * it.h2) * CELL;
      // surface normal (three space): z flipped
      // drop 12 C4: a shallow cell (money a few coins deep on the dug-out floor) lays its coins on the floor: they follow
      // the floor's slope, no propped coin, a tenth of the random lean (a leaning coin would cut into the floor)
      const shallow = it.hc - it.fy < 0.08;
      up.set(-it.hx / (2 * CELL), 1, it.hz / (2 * CELL)).normalize();
      const yaw = it.h3 * Math.PI * 2 + it.n;
      const prop = !shallow && (hash3(it.x, it.z, it.n + 77) / 4294967296) < P.propChance * 0.5;
      const lean = shallow ? 0.1 : 1, tx = ((it.h1 - 0.5) * 2 * tilt + (prop ? P.propDegrees * Math.PI / 180 * (it.h2 - 0.5) : 0)) * lean, tz = (it.h2 - 0.5) * 2 * tilt * lean;
      q.setFromUnitVectors(tmp.set(0, 1, 0), up);
      q2.setFromEuler(e.set(tx, yaw, tz));
      q.multiply(q2);
      const y = it.hc - it.v.sink + (it.n === 0 ? 0 : -0.02 * it.n) + (prop ? P.propLift * 0.05 : 0);
      tp.set(wx, y, -wuz);
      s.set(sc, sc, sc);
      m.compose(tp, q, s);
      this.light.at(wx, y + 0.1, -wuz, up.x, up.y, up.z, o);
      const vr = 1 + (it.h3 - 0.5) * it.look.variation * 2;
      const tint = it.look.tint, br = P.brightness;
      const base = pv;
      const e2 = m.elements;
      let minY = Infinity;
      for (let k = 0; k < it.v.nv; k++) {
        const px = it.v.P[k * 3], py = it.v.P[k * 3 + 1], pz = it.v.P[k * 3 + 2];
        pos[pv * 3] = e2[0] * px + e2[4] * py + e2[8] * pz + e2[12];
        pos[pv * 3 + 1] = e2[1] * px + e2[5] * py + e2[9] * pz + e2[13]; if (pos[pv * 3 + 1] < minY) minY = pos[pv * 3 + 1];
        pos[pv * 3 + 2] = e2[2] * px + e2[6] * py + e2[10] * pz + e2[14];
        let shade = 1;
        if (it.v.N) { const ny = e2[1] * it.v.N[k * 3] + e2[5] * it.v.N[k * 3 + 1] + e2[9] * it.v.N[k * 3 + 2]; shade = 0.72 + 0.28 * Math.max(0, ny); }
        const l = shade * vr * br;
        const mt = it.mt;   // drop 11: the tier's material (coin.js TIER_MATS) on top of the baked light and the look tint
        col[pv * 3] = o[0] * l * tint.r * mt[0]; col[pv * 3 + 1] = o[1] * l * tint.g * mt[1]; col[pv * 3 + 2] = o[2] * l * tint.b * mt[2];
        if (it.v.U) { uv[pv * 2] = it.v.U[k * 2]; uv[pv * 2 + 1] = it.v.U[k * 2 + 1]; }
        pv++;
      }
      // drop 12 C4: no coin below the floor: the sink, the lower layers (-0.02 per layer), a pluck dent or a lean can push
      // an item's lowest vertex under the cell's floor; lift the whole item so it rests on the floor (+1 mm)
      if (minY < it.fy + 0.001) { const d = it.fy + 0.001 - minY; for (let k = base; k < pv; k++) pos[k * 3 + 1] += d; }
      // drop 13: a coin near its cell's edge can reach over a NEIGHBOUR cell whose floor is higher (a stair riser at the pit
      // rim): measure each vertex against the floor of the cell it lies over; a small dip (< 3 cm) lifts the item, a deeper
      // one (the coin would stick into the riser) collapses the item to a point (zero-area, not drawn as anything)
      // cheap gate first: only when a floor in the 3x3 cells around the item rises above the item's lowest point
      let hiF = -Infinity; { const fq = this.f.floorQ; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const qx = it.x + dx, qz = it.z + dz; if (qx >= 0 && qz >= 0 && qx < NX && qz < NZ) { const q = fq[qz * NX + qx]; if (q > hiF) hiF = q; } } }
      if (hiF * T > Math.max(minY, it.fy + 0.001) - 0.002) { let need = 0;
        for (let k = base; k < pv; k++) { const vx = Math.floor((pos[k * 3] - OX) / CELL), vz = Math.floor((-pos[k * 3 + 2] - OZ) / CELL);
          if (vx < 0 || vz < 0 || vx >= NX || vz >= NZ) continue; const d = this.f.floorQ[vz * NX + vx] * T + 0.001 - pos[k * 3 + 1]; if (d > need) need = d; }
        if (need > 0.03) { const x0 = pos[base * 3], y0 = pos[base * 3 + 1], z0 = pos[base * 3 + 2]; for (let k = base; k < pv; k++) { pos[k * 3] = x0; pos[k * 3 + 1] = y0; pos[k * 3 + 2] = z0; } }
        else if (need > 0) for (let k = base; k < pv; k++) pos[k * 3 + 1] += need; }
      if (it.v.I) for (let k = 0; k < it.v.I.length; k++) idx[pi++] = base + it.v.I[k];
      else for (let k = 0; k < it.v.nv; k++) idx[pi++] = base + k;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}
