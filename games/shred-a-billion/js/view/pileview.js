// Draws the money pile: per 16x16-cell chunk an underlay heightfield (MoneyUnderlay texture, underlayTile 2 m)
import { V } from '../rev.js';
// and, near the camera, the real bundle meshes (MoneyPile.visuals/looks) merged into one geometry per chunk.
import * as THREE from 'three';
import { loadGLB } from './gltf.js';
import { NX, NZ, OX, OZ, CELL, T, hash3 } from '../sim/pile.js';
import { buildMaterial } from './scenegraph.js';
import { coinAtlas, coinUnderlay, coinGeometry, TIER_COINS, tierTint, isGemTier, gemify } from './coin.js';

const CH = 16, NCH = 9;

const DENT = { max: 0.12 };   // deepest visual dent per cell (m): under one bundle's length, so walking stays believable
// drop 15: the far underlay keeps the tier only as a SUBTLE shade: each tier material normalised to its brightest channel and
// mixed 22 % into white over the gold texture (copper -> a slightly redder gold, silver / diamond -> a slightly cooler gold)
const UNDER_TINT = [0, 1, 2, 3, 4, 5].map(t => { const c = tierTint(t), m = Math.max(c[0], c[1], c[2], 1e-3); return c.map(v => 1 - 0.22 * (1 - v / m)); });
export class PileView {
  constructor(field, light, opts = {}) {
    this.f = field; this.light = light;
    this.group = new THREE.Group();
    this.chunks = new Array(NCH * NCH).fill(null);
    this.itemsNear = opts.itemsNear ?? 26;      // m: chunks closer than this get real bundle meshes
    this.perCell = opts.perCell ?? 2;          // MoneyPile.drawnNotes = 3 in the original; 2 keeps phones fast
    this.budget = opts.rebuildsPerFrame ?? 3;
    // visual dents (m) carved where money is taken. One take removes a few notes of 0.32 mm each, which no surface
    // can show, while the owner video reads every grab as money leaving that spot: the drawn surface and bundles
    // are lowered around each take point, capped at DENT.max, cleared when the level is rebuilt [inferred feel, not a port]
    this.dent = new Float32Array(field.count.length); this.dentSeq = field.levelSeq;
    this.eye = new THREE.Vector3();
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
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvUWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vUWP;\nfloat uHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        { vec3 cell = floor(vUWP * 3.0); float h = uHash(cell); vec3 fn = normalize(vec3(uHash(cell + 1.7) - 0.5, 0.9, uHash(cell + 3.1) - 0.5));
          vec3 vd = normalize(cameraPosition - vUWP); float g = step(0.86, h) * pow(max(0.0, dot(fn, vd)), 24.0);
          gl_FragColor.rgb = gl_FragColor.rgb * 1.06 + vec3(1.0, 0.93, 0.7) * g * 0.55; }`);
    };
    this.underMat.customProgramCacheKey = () => 'under-glint1';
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
    for (let i = 0; i < NCH * NCH; i++) {
      const x = OX + ((i % NCH) * CH + CH / 2) * CELL, z = -(OZ + (((i / NCH) | 0) * CH + CH / 2) * CELL);
      const near = Math.hypot(x - eye.x, z - eye.z) < this.itemsNear + CH * CELL * 0.7;
      const ch = this.chunks[i];
      if (!ch || ch.near !== near) f.dirty.add(i);
    }
    if (!f.dirty.size) return 0;
    // closest dirty chunks first
    const list = [...f.dirty].sort((a, b) => {
      const [ax, az] = this.chunkCenter(a), [bx, bz] = this.chunkCenter(b);
      return Math.hypot(ax - eye.x, az - eye.z) - Math.hypot(bx - eye.x, bz - eye.z);
    });
    let n = 0;
    for (const i of list) {
      if (n >= this.budget && this.chunks[i]) break;
      this.build(i); f.dirty.delete(i); n++;
    }
    return n;
  }

  build(i) {
    const f = this.f, cx0 = (i % NCH) * CH, cz0 = ((i / NCH) | 0) * CH;
    const [ccx, ccz] = this.chunkCenter(i);
    const near = Math.hypot(ccx - this.eye.x, ccz - this.eye.z) < this.itemsNear + CH * CELL * 0.7;
    let ch = this.chunks[i];
    if (!ch) { ch = this.chunks[i] = { under: null, items: null, near }; }
    ch.near = near;
    this.disposeMesh(ch, 'under'); this.disposeMesh(ch, 'items'); this.disposeMesh(ch, 'gilt'); this.disposeMesh(ch, 'gem');
    const under = this.buildUnder(cx0, cz0);
    if (under) { ch.under = new THREE.Mesh(under, this.underMat); ch.under.matrixAutoUpdate = false; this.group.add(ch.under); }
    if (near) {
      const items = this.buildItems(cx0, cz0, false, false);
      if (items) { ch.items = new THREE.Mesh(items, this.itemMat); ch.items.matrixAutoUpdate = false; this.group.add(ch.items); }
      const gem = this.buildItems(cx0, cz0, false, true);   // drop 11: a chunk draws a gem mesh only where gem tiers lie
      if (gem) { ch.gem = new THREE.Mesh(gem, this.gemMat); ch.gem.matrixAutoUpdate = false; this.group.add(ch.gem); }
      const gilt = this.buildItems(cx0, cz0, true, null);
      if (gilt) { ch.gilt = new THREE.Mesh(gilt, this.giltMat); ch.gilt.matrixAutoUpdate = false; this.group.add(ch.gilt); }
    }
  }
  disposeMesh(ch, k) { if (ch[k]) { this.group.remove(ch[k]); ch[k].geometry.dispose(); ch[k] = null; } }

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
    const pos = [], col = [], uv = [], idx = [];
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
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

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
