// Draws the money pile: per 16x16-cell chunk an underlay heightfield (MoneyUnderlay texture, underlayTile 2 m)
import { V } from '../rev.js';
// and, near the camera, the real bundle meshes (MoneyPile.visuals/looks) merged into one geometry per chunk.
import * as THREE from 'three';
import { loadGLB } from './gltf.js';
import { NX, NZ, OX, OZ, CELL, T, hash3 } from '../sim/pile.js';
import { buildMaterial } from './scenegraph.js';
import { coinAtlas, coinUnderlay, coinGeometry, heroCoinGeometry, TIER_COINS, tierTint, isGemTier, gemify, gemTime } from './coin.js';

const CH = 16, NCH = 9;

const DENT = { max: 0.12 };   // deepest visual dent per cell (m): under one bundle's length, so walking stays believable
// drop 15: the far underlay keeps the tier only as a SUBTLE shade: each tier material normalised to its brightest channel and
// mixed 22 % into white over the gold texture (copper -> a slightly redder gold, silver / diamond -> a slightly cooler gold)
const UNDER_TINT = [0, 1, 2, 3, 4, 5].map(t => { const c = tierTint(t), m = Math.max(c[0], c[1], c[2], 1e-3); return c.map(v => 1 - 0.22 * (1 - v / m)); });
// drop 16: instance density per LOD ring (per money cell of 0.5 x 0.5 m): top-layer coins, chance of a stacked column, its
// max height, how deep the layer spreads; coin size; gem share in gem cells
// drop 17: coins thicker (h 0.026 -> 0.032, diameter / thickness 6.6 like the owner's wireframe reference); a 1.5 mm gap between the
// coins of a column; AO baked per instance (the original's MoneyPile aoMin 0.6 / aoRange 0.15 over drawDepth 0.18 m, scaled to our
// ~8 cm drawn coin layer and deepened to 0.42 for the owner's "each coin reads distinct" ask) + a cavity term from the 4 neighbours
const INST = { r: 0.105, h: 0.032, sink: 0.004, gemShare: 0.7, colGap: 0.0015, aoMin: 0.42, aoRange: 0.07, cavity: 0.35, heroSeg: 20,
  dense: { top: 10, col: 0.45, colMax: 6, depth: 0.032, seg: 10 }, mid: { top: 5, col: 0.2, colMax: 4, depth: 0.03, seg: 8 },   // drop 17: depth 0.05 / 0.04 -> 0.032 / 0.03: the coins sit on the underlay, not under it
  // the original draws every item to 150 m (MoneyPile maxDistance, drawnNotes 3 per column, no LOD): the far ring is 3 coins
  // per cell, low-poly
  far: { top: 3, col: 0, colMax: 0, depth: 0.02, seg: 6 } };
// drop 17: the near gem is a taller brilliant cut: pavilion, girdle, bezel ring, a small table (the drop 16 cut showed mostly a flat
// table and read as a disc); mid / far gems keep the cheap cut
const GEM_CUT = [new THREE.Vector2(0, -0.075), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.088, 0.024), new THREE.Vector2(0.052, 0.045), new THREE.Vector2(0, 0.045)];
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
    // drop 17: dense coins within heroR (m, xz) of the eye at build time draw the modelled hero coin; a dense chunk near the eye
    // rebuilds when the eye has moved heroStep from where it was built (time-sliced like every rebuild)
    this.heroR = opts.heroR ?? 4; this.heroStep = opts.heroStep ?? 1.5;
    // underlay = what shows in the gaps between coins: in the coin rings the painted heap is drawn at the real coin size (tile
    // / 1.75: its coins were 0.35 m wide, the pile coin is 0.2 m) and in shadow (x nearDark): deeper coins under the drawn ones,
    // not giant fused coins; faded in by how fully coins cover it (aCov) and by distance (uD0 .. uD1 m from the camera)
    this.nearDark = opts.nearDark ?? 0.28;
    this.undU = { uND: { value: this.nearDark }, uD0: { value: this.denseNear - 2 }, uD1: { value: this.itemsNear + 8 } };
  }

  async load(base) {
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
          float nf = vUT.a * (1.0 - smoothstep(uD0, uD1, distance(cameraPosition.xz, vUWP.xz)));
          gl_FragColor.rgb = gl_FragColor.rgb * 1.06 + vec3(1.0, 0.93, 0.7) * g * 0.55 * (1.0 - nf);
          vec3 tx = texture2D(map, vMapUv * 1.75).rgb; vec3 tn = dot(tx, vec3(0.3, 0.59, 0.11)) * vUT.rgb * uND;   // the heap at the real coin size, in shadow, in the cell's coin material
          gl_FragColor.rgb = mix(gl_FragColor.rgb, tn, nf); }`);
    };
    this.underMat.customProgramCacheKey = () => 'under-glint2';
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
    this.eye.copy(eye);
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
    if (!f.dirty.size) return 0;
    // closest dirty chunks first
    const list = [...f.dirty].sort((a, b) => {
      const [ax, az] = this.chunkCenter(a), [bx, bz] = this.chunkCenter(b);
      return Math.hypot(ax - eye.x, az - eye.z) - Math.hypot(bx - eye.x, bz - eye.z);
    });
    // drop 16 (fps): the rebuild budget is TIME, not a chunk count: always one chunk, then more only while under buildMs
    // (a dense chunk is ~3.4 ms on a desktop; three in one frame made a visible hitch on a phone)
    let n = 0; const t0 = performance.now();
    for (const i of list) {
      if (this.chunks[i] && (n >= this.budget || (this.budget < 50 && n > 0 && performance.now() - t0 > this.buildMs))) break;   // a load-time fill (budget 200+) is not time-sliced
      this.build(i); f.dirty.delete(i); n++;
    }
    for (const b of this.blockDirty) this.buildBlock(b); this.blockDirty.clear();
    return n;
  }

  build(i) {
    const f = this.f, cx0 = (i % NCH) * CH, cz0 = ((i / NCH) | 0) * CH;
    const [ccx, ccz] = this.chunkCenter(i);
    const near = this.ringAt(Math.hypot(ccx - this.eye.x, ccz - this.eye.z));
    let ch = this.chunks[i];
    if (!ch) { ch = this.chunks[i] = { under: null, items: null, near }; }
    ch.near = near;
    this.disposeMesh(ch, 'under'); this.disposeMesh(ch, 'items'); this.disposeMesh(ch, 'gilt'); this.disposeMesh(ch, 'gem');
    this.disposeMesh(ch, 'hItems'); this.disposeMesh(ch, 'hGilt'); this.disposeMesh(ch, 'hGem'); ch.raw = null; ch.nh = 0;
    const under = this.buildUnder(cx0, cz0);
    if (under) { ch.under = new THREE.Mesh(under, this.underMat); ch.under.matrixAutoUpdate = false; this.group.add(ch.under); }
    if (ch.far) { ch.far = null; this.blockDirty.add(this.blockOf(i)); }
    if (near) this.buildInst(ch, cx0, cz0, near, i);
  }
  // drop 16: instanced meshes share the coin / gem geometry: release only their instance buffers
  disposeMesh(ch, k) { if (ch[k]) { this.group.remove(ch[k]); if (ch[k].isInstancedMesh) ch[k].dispose(); else ch[k].geometry.dispose(); ch[k] = null; } }
  // LOD ring of a chunk centre at distance d: 2 dense (near), 1 mid (thinner), 0 none (the underlay only)
  ringAt(d) { const m = CH * CELL * 0.7; return d < this.denseNear + m ? 3 : d < this.itemsNear + m ? 2 : d < this.farDist + m ? 1 : 0; }

  // corner heights = mean of the up-to-4 money cells around the corner
  buildUnder(cx0, cz0) {
    const f = this.f, W = CH + 1;
    const H = new Float32Array(W * W), has = new Uint8Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      let s = 0, k = 0;
      for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const x = cx0 + i + dx, z = cz0 + j + dz;
        if (x < 0 || z < 0 || x >= NX || z >= NZ) continue;
        const c = z * NX + x; if (f.count[c] <= 0) continue;
        s += f.heightQ(c) * T - this.dent[c]; k++;
      }
      if (k) { H[j * W + i] = s / k - this.P.underlayDepth; has[j * W + i] = 1; }
    }
    const pos = [], col = [], uv = [], idx = [], cov = [];
    const vid = new Int32Array(W * W).fill(-1);
    const o = [0, 0, 0];
    const tile = this.P.underlayTile, shade = this.P.underlayShade; let mt = tierTint(0);
    const vert = (i, j) => {
      const k = j * W + i; if (vid[k] >= 0) return vid[k];
      const x = OX + (cx0 + i) * CELL, uz = OZ + (cz0 + j) * CELL, y = H[k];
      // normal from neighbours
      const hx = (H[j * W + Math.min(W - 1, i + 1)] || y) - (H[j * W + Math.max(0, i - 1)] || y);
      const hz = (H[Math.min(W - 1, j + 1) * W + i] || y) - (H[Math.max(0, j - 1) * W + i] || y);
      let nx = -hx / (2 * CELL), ny = 1, nz = hz / (2 * CELL); const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      this.light.at(x, y + 0.1, -uz, nx, ny, nz, o);
      const sl = 1 - this.P.slopeShade * (1 - ny) * 0.5;
      // drop 11: the neutral underlay takes the tier material of the cell at this corner (the nearest money cell)
      const ci = Math.min(NX - 1, cx0 + i), cj = Math.min(NZ - 1, cz0 + j), cc = cj * NX + ci;
      if (f.count[cc] > 0) mt = UNDER_TINT[this.P.lookOfTier[Math.max(0, f.surfaceTier(cc))]] || UNDER_TINT[0];
      // drop 17: aUT = this corner's light x the FULL tier material (the near gaps take the coins' own colour) + coin cover (alpha)
      { const ft = f.count[cc] > 0 ? tierTint(this.P.lookOfTier[Math.max(0, f.surfaceTier(cc))]) : tierTint(2), k = shade * sl * this.P.brightness * 1.6;
        cov.push(o[0] * k * ft[0], o[1] * k * ft[1], o[2] * k * ft[2], Math.min(1, Math.max(0, f.count[cc]) * T / 0.06)); }
      pos.push(x, y, -uz); col.push(o[0] * shade * sl * mt[0], o[1] * shade * sl * mt[1], o[2] * shade * sl * mt[2]); uv.push(x / tile, uz / tile);
      return (vid[k] = pos.length / 3 - 1);
    };
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const c = (cz0 + j) * NX + (cx0 + i);
      if (cx0 + i >= NX || cz0 + j >= NZ || f.count[c] <= 0) continue;
      const a = j * W + i, b = a + 1, cc = a + W, d = cc + 1;
      if (!(has[a] && has[b] && has[cc] && has[d])) continue;
      const va = vert(i, j), vb = vert(i + 1, j), vc = vert(i, j + 1), vd = vert(i + 1, j + 1);
      idx.push(va, vb, vc, vb, vd, vc);   // z flipped -> this winding faces up
    }
    if (!idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aUT', new THREE.Float32BufferAttribute(cov, 4));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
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
  buildInst(ch, cx0, cz0, ring, ci) {
    const f = this.f, P = this.P, D = ring === 3 ? INST.dense : ring === 2 ? INST.mid : { ...INST.far, top: this.farTop }, per = CH * CH * (D.top + D.colMax + 1);
    if (!this.scratch || this.scratch.cap < per) { const mkB = () => [new Float32Array(per * 16), new Float32Array(per * 3)]; this.scratch = { cap: per, c: mkB(), g: mkB(), t: mkB() }; }
    const S = this.scratch, n = { c: 0, g: 0, t: 0 }, m = _im, q = _iq, q2 = _iq2, e = _ie, sv = _is, tp = _itp, up = _iup, o = [0, 0, 0];
    let hcC = 0, cavC = 0;   // drop 17: per-cell AO inputs (surface height, cavity)
    const tilt = P.tiltDegrees * Math.PI / 180, sc = P.itemScale, br = P.brightness, fq = f.floorQ;
    const put = (kind, x, y, z, tx, yaw, tz, s, col) => {
      q.setFromUnitVectors(_iy, up); q2.setFromEuler(e.set(tx, yaw, tz)); q.multiply(q2); m.compose(tp.set(x, y, z), q, sv.set(s, s, s));
      const E = m.elements, rr = (kind.endsWith('g') ? 0.1 : INST.r) * s, dip = rr * Math.hypot(E[1], E[9]) / s;
      let yMin = y - dip; const cx = Math.floor((x - OX) / CELL), cz = Math.floor((-z - OZ) / CELL), fy = fq[Math.max(0, Math.min(NZ - 1, cz)) * NX + Math.max(0, Math.min(NX - 1, cx))] * T;
      if (yMin < fy + 0.001) { E[13] += fy + 0.001 - yMin; yMin = fy + 0.001; }
      for (let k = 0; k < 4; k++) { const ax = x + (k === 0 ? rr : k === 1 ? -rr : 0), az = z + (k === 2 ? rr : k === 3 ? -rr : 0), qx = Math.floor((ax - OX) / CELL), qz = Math.floor((-az - OZ) / CELL);
        if (qx >= 0 && qz >= 0 && qx < NX && qz < NZ && fq[qz * NX + qx] * T > yMin + 0.03) return; }
      // drop 17: baked AO: how far the instance's top sits under the cell surface (contact shadow of the coins above it) x the
      // cavity of the cell among its neighbours; a deep coin goes to aoMin, so the gaps between the top coins read dark
      const top = E[13] + (kind.endsWith('g') ? 0.115 : INST.h) * E[5], below = Math.max(0, hcC - top);
      const ao = (1 - (1 - INST.aoMin) * Math.min(1, below / INST.aoRange)) * (1 - INST.cavity * cavC) * (kind.endsWith('g') ? 0.6 : 1);   // gems: 0.6, so the lit facets do not clip to one flat colour
      const B = S[kind], i = n[kind]++; B[0].set(E, i * 16); B[1][i * 3] = col[0] * ao; B[1][i * 3 + 1] = col[1] * ao; B[1][i * 3 + 2] = col[2] * ao;
    };
    const col = [0, 0, 0];
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
      const x = cx0 + i, z = cz0 + j; if (x >= NX || z >= NZ) continue;
      const c = z * NX + x; if (f.count[c] <= 0) continue;
      const tier = f.surfaceTier(c), lk = P.lookOfTier[Math.max(0, tier)], look = this.looks[lk], gilt = f.giltMask[c] > 0, gemCell = isGemTier(lk);
      const hc = f.heightQ(c) * T - this.dent[c];
      const hx = (x + 1 < NX && f.count[c + 1] > 0 ? f.heightQ(c + 1) * T : hc) - (x > 0 && f.count[c - 1] > 0 ? f.heightQ(c - 1) * T : hc);
      const hz = (z + 1 < NZ && f.count[c + NX] > 0 ? f.heightQ(c + NX) * T : hc) - (z > 0 && f.count[c - NX] > 0 ? f.heightQ(c - NX) * T : hc);
      const shallow = hc - fq[c] * T < 0.08; if (shallow) up.set(0, 1, 0); else up.set(-hx / (2 * CELL), 1, hz / (2 * CELL)).normalize();
      { let sN = 0, kN = 0; for (const d of [1, -1, NX, -NX]) { const cn = c + d; if (cn >= 0 && cn < f.count.length && f.count[cn] > 0) { sN += f.heightQ(cn) * T - this.dent[cn]; kN++; } }
        hcC = hc; cavC = kN ? Math.min(1, Math.max(0, (sN / kN - hc) / 0.12)) : 0; }
      const fill = Math.min(1, f.count[c] * T / 0.06), nTop = Math.max(1, Math.round(D.top * fill));
      const wx = OX + (x + 0.5) * CELL, wz = -(OZ + (z + 0.5) * CELL);
      this.light.at(wx, hc + 0.1, wz, up.x, up.y, up.z, o);
      const tc = tierTint(lk, gilt), gc = tierTint(2, gilt), lean = shallow ? 0.1 : 1;
      const colour = (h, tcol) => { const vr = (1 + (h - 0.5) * look.variation * 2) * br; col[0] = o[0] * vr * look.tint.r * tcol[0]; col[1] = o[1] * vr * look.tint.g * tcol[1]; col[2] = o[2] * vr * look.tint.b * tcol[2]; return col; };
      for (let k = 0; k < nTop; k++) {
        const h1 = hash3(x, z, k * 5 + 1) / 4294967296, h2 = hash3(x, z, k * 5 + 2) / 4294967296, h3 = hash3(x, z, k * 5 + 3) / 4294967296, h4 = hash3(x, z, k * 5 + 4) / 4294967296;
        const px = OX + (x + h1) * CELL, pz = -(OZ + (z + h2) * CELL), prop = !shallow && h4 > 1 - P.propChance * 0.4;
        const tx = ((h1 - 0.5) * 2 * tilt + (prop ? (0.55 + 0.25 * h3) * Math.sign(h2 - 0.5) : 0)) * lean, tz = (h2 - 0.5) * 2 * tilt * lean, yaw = h3 * 6.283 + k;
        const y = hc - INST.sink - D.depth * (1 - (k + h4) / nTop) + (prop ? INST.r * 0.5 : 0);   // drop 17: strata by k (was h4 x depth)
        const gem = gemCell && h4 < INST.gemShare;
        put(gem ? 'g' : gilt ? 't' : 'c', px, y, pz, tx, yaw, tz, sc * (gem ? 0.9 + 0.25 * h3 : 1), colour(h3, gem ? tc : gemCell ? gc : tc));
      }
      // a column of stacked coins now and then
      const hcol = hash3(x, z, 991) / 4294967296;
      if (!shallow && D.col > 0 && hcol < D.col) {
        const h1 = hash3(x, z, 992) / 4294967296, h2 = hash3(x, z, 993) / 4294967296, nc = 2 + Math.floor((hash3(x, z, 994) / 4294967296) * (D.colMax - 1));
        const px = OX + (x + 0.2 + 0.6 * h1) * CELL, pz = -(OZ + (z + 0.2 + 0.6 * h2) * CELL), t = gilt ? 't' : 'c', tcol = gemCell ? gc : tc;
        for (let u = 0; u < nc; u++) { const hj = hash3(x, z, 995 + u) / 4294967296;
          put(t, px + (hj - 0.5) * 0.012, hc - INST.sink * 2 + u * (INST.h * sc + INST.colGap), pz + (h1 - 0.5) * 0.012, (hj - 0.5) * 0.06, hj * 6.283, (h2 - 0.5) * 0.06, sc, colour(hj, tcol)); }
      }
    }
    if (ring === 1) { ch.far = { c: [S.c[0].slice(0, n.c * 16), S.c[1].slice(0, n.c * 3)], g: [S.g[0].slice(0, n.g * 16), S.g[1].slice(0, n.g * 3)], t: [S.t[0].slice(0, n.t * 16), S.t[1].slice(0, n.t * 3)] };
      ch.n = n.c + n.g + n.t; this.blockDirty.add(this.blockOf(ci)); return; }
    const mk = (kind, geo, mat, key) => { const k = n[kind]; if (!k) return;
      const im = new THREE.InstancedMesh(geo, mat, k); im.instanceMatrix = new THREE.InstancedBufferAttribute(S[kind][0].slice(0, k * 16), 16);
      im.instanceColor = new THREE.InstancedBufferAttribute(S[kind][1].slice(0, k * 3), 3); im.matrixAutoUpdate = false; im.computeBoundingSphere(); ch[key] = im; this.group.add(im); };
    ch.n = n.c + n.g + n.t;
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
