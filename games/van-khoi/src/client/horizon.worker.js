// Horizon terrain: a coarse heightmap of the world around the player, far beyond the loaded columns, so the skyline
// (mountains, coasts, the far side of a valley) is always there on every preset. Rebuilt when the player has moved.
import { SEA, BIOME } from '../shared/worldgen.js?v=20261212c';
import { genFor } from '../shared/gen.js?v=20261212c';
let sampleColumn = genFor(3).sampleColumn;
let seed = 0;
// surface class per sample: 0 grass, 1 sand, 2 stone, 3 snow, 4 redrock, 5 water, 6 forest, 7 desert sand, 8 swamp
function cls(s, slope) {
  if (s.h <= SEA) return 5;
  if (s.h <= SEA + 1) return s.biome === BIOME.SWAMP ? 8 : 1;
  if (s.h > SEA + 70) return slope > 6 ? 2 : 3;
  if (s.biome === BIOME.SNOW) return slope > 6 ? 2 : s.h > SEA + 8 ? 3 : 0;
  if (s.biome === BIOME.REDHILLS) return slope > 4 || s.h > SEA + 26 ? 4 : 0;
  if (s.biome === BIOME.DESERT) return 7;
  if (s.biome === BIOME.SWAMP) return 8;
  if (slope > 6) return 2;
  return s.biome === BIOME.BAMBOO ? 6 : 0;
}
self.onmessage = e => {
  const m = e.data;
  if (m.t === 'init') { seed = m.seed; sampleColumn = genFor(m.genVersion).sampleColumn; return; }
  if (m.t === 'build') {
    const t0 = performance.now(), { cx, cz, n, step } = m, N = n + 1, half = (n * step) / 2;
    const ox = Math.round(cx - half), oz = Math.round(cz - half);
    const h = new Float32Array(N * N), raw = new Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = sampleColumn(seed, ox + i * step, oz + j * step); raw[j * N + i] = s; h[j * N + i] = Math.max(s.h, SEA) + 1; }
    const c = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)], b = h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i];
      c[j * N + i] = cls(raw[j * N + i], Math.hypot(a, b) / (2 * step) * 4);
    }
    postMessage({ t: 'horizon', ox, oz, n, step, h, c, ms: performance.now() - t0 }, [h.buffer, c.buffer]);
  }
};
