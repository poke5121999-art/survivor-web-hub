// Baked per-vertex lighting that reproduces Unity URP's realtime light model for the vault's 61 lights
// (URP: diffuse = albedo * sum(color * intensity * distAtten * spotAtten * NdotL) + albedo * ambient; no 1/PI),
// so the phone draws one cheap unlit pass. Trilight ambient from level0 RenderSettings.
import * as THREE from 'three';

const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
// RenderSettings m_AmbientSkyColor / Equator / Ground (sRGB), intensity 1
export const AMBIENT = {
  sky: [lin(0.72), lin(0.66), lin(0.58)],
  equator: [lin(0.62), lin(0.58), lin(0.54)],
  ground: [lin(0.52), lin(0.52), lin(0.44)],
};
export const FOG = { color: [0.45, 0.42, 0.45], start: 45, end: 190 };

export class LightField {
  constructor(lights) {
    this.L = lights.filter(l => l.type !== 1).map(l => {
      const outer = (l.spot || 30) * Math.PI / 180 / 2;
      // URP: inner spot angle; when unset Unity uses inner = outer * (1 - 0.1)... keep the exported value when present
      const innerDeg = l.inner && l.inner > 0 ? l.inner : (l.spot || 30) * 0.8;
      const inner = innerDeg * Math.PI / 180 / 2;
      const cosO = Math.cos(outer), cosI = Math.cos(inner);
      const inv = 1 / Math.max(cosI - cosO, 1e-3);
      return { type: l.type, p: l.pos, d: l.dir, c: l.color.map(v => v * l.intensity), r2: l.range * l.range, invR2: 1 / (l.range * l.range), range: l.range, sInv: inv, sOff: -cosO * inv };
    });
    this.dirs = lights.filter(l => l.type === 1).map(l => ({ d: l.dir, c: l.color.map(v => v * l.intensity) }));
    // spatial hash (xz, 8 m) for range queries
    this.cell = 8; this.grid = new Map();
    this.L.forEach((l, i) => {
      const r = l.range, c = this.cell;
      for (let x = Math.floor((l.p[0] - r) / c); x <= Math.floor((l.p[0] + r) / c); x++)
        for (let z = Math.floor((l.p[2] - r) / c); z <= Math.floor((l.p[2] + r) / c); z++) {
          const k = x * 73856093 ^ z * 19349663;
          if (!this.grid.has(k)) this.grid.set(k, []);
          this.grid.get(k).push(i);
        }
    });
  }

  ambient(ny, out) {
    // Unity trilight: lerp ground->equator->sky by normal.y
    const a = AMBIENT;
    if (ny >= 0) for (let k = 0; k < 3; k++) out[k] = a.equator[k] + (a.sky[k] - a.equator[k]) * ny;
    else for (let k = 0; k < 3; k++) out[k] = a.equator[k] + (a.ground[k] - a.equator[k]) * -ny;
    return out;
  }

  // irradiance (linear rgb) at point p with normal n
  at(px, py, pz, nx, ny, nz, out) {
    this.ambient(ny, out);
    const k = Math.floor(px / this.cell) * 73856093 ^ Math.floor(pz / this.cell) * 19349663;
    const list = this.grid.get(k);
    if (list) for (const i of list) {
      const l = this.L[i];
      const dx = l.p[0] - px, dy = l.p[1] - py, dz = l.p[2] - pz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= l.r2) continue;
      const id = 1 / Math.sqrt(Math.max(d2, 1e-6));
      const lx = dx * id, ly = dy * id, lz = dz * id;
      const ndl = nx * lx + ny * ly + nz * lz;
      if (ndl <= 0) continue;
      const f = d2 * l.invR2;
      let sm = 1 - f * f; if (sm < 0) sm = 0; sm *= sm;
      let att = sm / Math.max(d2, 1e-4);
      if (l.type === 0) {
        const cd = -(lx * l.d[0] + ly * l.d[1] + lz * l.d[2]);
        let s = cd * l.sInv + l.sOff; s = s < 0 ? 0 : s > 1 ? 1 : s;
        att *= s * s;
        if (att <= 0) continue;
      }
      const w = att * ndl;
      out[0] += l.c[0] * w; out[1] += l.c[1] * w; out[2] += l.c[2] * w;
    }
    for (const dl of this.dirs) {
      const ndl = -(nx * dl.d[0] + ny * dl.d[1] + nz * dl.d[2]);
      if (ndl > 0) { out[0] += dl.c[0] * ndl; out[1] += dl.c[1] * ndl; out[2] += dl.c[2] * ndl; }
    }
    return out;
  }

  // bake into a 'color' attribute of a world-space, non-indexed geometry
  bake(geo) {
    const P = geo.attributes.position, N = geo.attributes.normal;
    const n = P.count;
    const col = new Float32Array(n * 3);
    const o = [0, 0, 0];
    // a tessellated mesh repeats each vertex ~6x (non-indexed): identical (position, normal) bits give the identical
    // light, so cache by the six float32 bit patterns (open addressing) and compute each distinct vertex once
    const plain = P.array instanceof Float32Array && N.array instanceof Float32Array && !P.isInterleavedBufferAttribute && !N.isInterleavedBufferAttribute;
    if (!plain) {
      for (let i = 0; i < n; i++) { this.at(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), o); col[i * 3] = o[0]; col[i * 3 + 1] = o[1]; col[i * 3 + 2] = o[2]; }
    } else {
      const pb = new Int32Array(P.array.buffer, P.array.byteOffset, n * 3), nb = new Int32Array(N.array.buffer, N.array.byteOffset, n * 3);
      let size = 1; while (size < n * 2) size <<= 1;
      const slot = new Int32Array(size).fill(-1), mask = size - 1;   // slot -> first vertex index with that key
      for (let i = 0; i < n; i++) {
        const i3 = i * 3, a0 = pb[i3], a1 = pb[i3 + 1], a2 = pb[i3 + 2], b0 = nb[i3], b1 = nb[i3 + 1], b2 = nb[i3 + 2];
        let h = Math.imul(a0, 73856093) ^ Math.imul(a1, 19349663) ^ Math.imul(a2, 83492791) ^ Math.imul(b0, 2654435761) ^ Math.imul(b1, 40503) ^ Math.imul(b2, 97);
        h = (h ^ (h >>> 15)) & mask;
        let hit = -1;
        for (;;) {
          const j = slot[h];
          if (j < 0) { slot[h] = i; break; }
          const j3 = j * 3;
          if (pb[j3] === a0 && pb[j3 + 1] === a1 && pb[j3 + 2] === a2 && nb[j3] === b0 && nb[j3 + 1] === b1 && nb[j3 + 2] === b2) { hit = j; break; }
          h = (h + 1) & mask;
        }
        if (hit >= 0) { col[i3] = col[hit * 3]; col[i3 + 1] = col[hit * 3 + 1]; col[i3 + 2] = col[hit * 3 + 2]; continue; }
        this.at(P.array[i3], P.array[i3 + 1], P.array[i3 + 2], N.array[i3], N.array[i3 + 1], N.array[i3 + 2], o);
        col[i3] = o[0]; col[i3 + 1] = o[1]; col[i3 + 2] = o[2];
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
}

// Split triangles until no world-space edge is longer than maxEdge (so vertex lighting resolves spot pools).
// Typed-array version of the original object-per-vertex split (same LIFO order, same longest-edge rule and midpoints,
// so the output is identical) — it was the slowest boot step on phones.
export function tessellate(geo, maxEdge) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const P = g.attributes.position.array, N = g.attributes.normal ? g.attributes.normal.array : null;
  const U = g.attributes.uv ? g.attributes.uv.array : null;
  const m2 = maxEdge * maxEdge;
  // vertex pool (doubles, like the original JS numbers): 8 values per vertex p3 n3 u2
  let pool = new Float64Array(4096 * 8), nv = 0;
  const addV = (px, py, pz, nx, ny, nz, ux, uy) => {
    if ((nv + 1) * 8 > pool.length) { const q = new Float64Array(pool.length * 2); q.set(pool); pool = q; }
    const o = nv * 8; pool[o] = px; pool[o + 1] = py; pool[o + 2] = pz; pool[o + 3] = nx; pool[o + 4] = ny; pool[o + 5] = nz; pool[o + 6] = ux; pool[o + 7] = uy;
    return nv++;
  };
  const mid = (x, y) => { const a = x * 8, b = y * 8; return addV((pool[a] + pool[b]) / 2, (pool[a + 1] + pool[b + 1]) / 2, (pool[a + 2] + pool[b + 2]) / 2, (pool[a + 3] + pool[b + 3]) / 2, (pool[a + 4] + pool[b + 4]) / 2, (pool[a + 5] + pool[b + 5]) / 2, (pool[a + 6] + pool[b + 6]) / 2, (pool[a + 7] + pool[b + 7]) / 2); };
  const d = (x, y) => { const a = x * 8, b = y * 8; return (pool[a] - pool[b]) ** 2 + (pool[a + 1] - pool[b + 1]) ** 2 + (pool[a + 2] - pool[b + 2]) ** 2; };
  let cap = P.length * 2, outP = new Float32Array(cap), outN = new Float32Array(cap), outU = new Float32Array(cap / 3 * 2), no = 0;   // no = output vertices
  const emit = (v) => {
    if ((no + 1) * 3 > cap) { cap *= 2; const a = new Float32Array(cap); a.set(outP); outP = a; const b = new Float32Array(cap); b.set(outN); outN = b; const c = new Float32Array(cap / 3 * 2); c.set(outU); outU = c; }
    const o = v * 8; outP[no * 3] = pool[o]; outP[no * 3 + 1] = pool[o + 1]; outP[no * 3 + 2] = pool[o + 2];
    outN[no * 3] = pool[o + 3]; outN[no * 3 + 1] = pool[o + 4]; outN[no * 3 + 2] = pool[o + 5]; outU[no * 2] = pool[o + 6]; outU[no * 2 + 1] = pool[o + 7]; no++;
  };
  let stack = new Int32Array(3 * 1024), sp = 0;
  const push = (a, b, c) => { if (sp + 3 > stack.length) { const q = new Int32Array(stack.length * 2); q.set(stack); stack = q; } stack[sp++] = a; stack[sp++] = b; stack[sp++] = c; };
  for (let t = 0; t < P.length / 9; t++) {
    if (sp === 0) nv = 0;   // pool entries of finished triangles are no longer referenced (kept while a guard-tripped leftover is on the stack, as the original)
    const vi = [];
    for (let v = 0; v < 3; v++) {
      const i = t * 3 + v;
      vi.push(addV(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N ? N[i * 3] : 0, N ? N[i * 3 + 1] : 1, N ? N[i * 3 + 2] : 0, U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0));
    }
    push(vi[0], vi[1], vi[2]);
    let guard = 0;
    while (sp && guard++ < 100000) {
      const c = stack[--sp], b = stack[--sp], a = stack[--sp];
      const ab = d(a, b), bc = d(b, c), ca = d(c, a);
      const mx = Math.max(ab, bc, ca);
      if (mx <= m2) { emit(a); emit(b); emit(c); continue; }
      if (mx === ab) { const m = mid(a, b); push(a, m, c); push(m, b, c); }
      else if (mx === bc) { const m = mid(b, c); push(a, b, m); push(a, m, c); }
      else { const m = mid(c, a); push(a, b, m); push(m, b, c); }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(outP.slice(0, no * 3), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(outN.slice(0, no * 3), 3));
  if (U) out.setAttribute('uv', new THREE.BufferAttribute(outU.slice(0, no * 2), 2));
  return out;
}

// Unlit material that multiplies albedo by the baked vertex light and adds Unity emission.
export function bakedMaterial(src) {
  const m = new THREE.MeshBasicMaterial({ color: src.color, map: src.map || null, vertexColors: true, transparent: src.transparent,
    opacity: src.opacity, side: src.side, alphaTest: src.alphaTest || 0, depthWrite: src.depthWrite, fog: true });
  const em = src.emissive ? src.emissive.clone() : new THREE.Color(0, 0, 0);
  const emMap = src.emissiveMap || null;
  m.userData.emissive = em;
  if (em.r + em.g + em.b > 0) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uEmissive = { value: em };
      sh.uniforms.uEmMap = { value: emMap };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uEmissive;' + (emMap ? '\nuniform sampler2D uEmMap;' : ''))
        .replace('vec3 outgoingLight = reflectedLight.indirectDiffuse;',
          'vec3 outgoingLight = reflectedLight.indirectDiffuse + uEmissive' + (emMap ? ' * texture2D(uEmMap, vMapUv).rgb' : '') + ';');
    };
    m.customProgramCacheKey = () => 'em' + (emMap ? 'm' : '');
  }
  m.name = src.name;
  return m;
}
