// Việc nặng chạy lén ở nền (dịch shader, nướng ảnh nhiễu, dựng sân) cắt thành miếng vừa một khung và nhường cho ngón tay.
// Máy yếu dịch mỗi chương trình đồ hoạ mất 100 tới 300 ms NGAY trong tiến trình GPU: giao cả chục cái một lúc thì mọi khung hình của trang đứng theo, dù luồng chính vẫn rảnh. Vì thế mỗi nhịp chỉ giao một cái rồi đợi nó xong.
import { settle } from './lite.js';

const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
let gap = 16;
/** Nhường đúng một khung. */
export const frame = async () => { const t = performance.now(); await Promise.race([new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))), nap(120)]); gap += (performance.now() - t - gap) * 0.3; };
/** Miếng việc giữa hai khung, mili giây: máy khoẻ thì `ms`; khung đã chậm sẵn (quá tải) thì miếng to theo khung, kẻo mỗi khung 100 ms chỉ làm được 7 ms và nạp cả nửa phút. */
export const piece = (ms) => (gate.rush ? 30 : gap > 26 ? Math.min(50, Math.max(ms, gap * 0.9)) : ms);
let last = -1e9; for (const k of ['pointerdown', 'pointermove', 'pointerup']) globalThis.addEventListener?.(k, () => { last = performance.now(); }, { capture: true, passive: true });
/** `rush` bật khi người chơi đang đứng chờ chính việc này (đã bấm vào trận): bỏ mọi lần nhường. */
export const gate = { rush: false };
export const quiet = (ms = 600) => gate.rush || performance.now() - last > ms;
/** Nhường một khung; tay vừa chạm màn thì đợi yên đã, nhưng không đợi mãi. */
export async function beat(max = 2500) { if (gate.rush) return; await frame(); const t = performance.now(); while (!quiet() && performance.now() - t < max) await nap(60); }
/** Chạy một hàm sinh theo miếng chừng 20 ms. */
export async function drip(it) { for (;;) { const t = performance.now(); let v; do v = it.next(); while (!v.done && performance.now() - t < 20); if (v.done) return v.value; await beat(); } }
/** Chạy một hàm sinh theo miếng `ms` mili giây, mỗi khung một miếng, khung nào cũng vẽ kịp. Khác drip(): không đợi tay yên, vì có người đang chờ kết quả. Trả giá trị cuối. */
export async function spread(it, ms = 7) { for (;;) { const t = performance.now(), max = piece(ms); let r; do r = it.next(); while (!r.done && performance.now() - t < max); if (r.done) return r.value; await (gate.rush ? nap(0) : frame()); } }
/** Đợi các chương trình vừa giao dịch xong, không chặn luồng chính. Vật liệu bị bỏ giữa chừng (đổi sân, đổi trận) thì coi như xong: compileAsync của three gặp cảnh đó là ném lỗi trong bộ hẹn giờ và không bao giờ trả lời. */
export const linked = (r, mats, max = 15000) => new Promise((ok) => { const t = performance.now(), l = new Set(mats), f = () => { for (const m of l) { const p = r.properties.get(m).currentProgram; if (!p || p.isReady()) l.delete(m); } if (!l.size || performance.now() - t > max) ok(); else setTimeout(f, 8); }; f(); });
/** Việc GPU chạy nền xếp hàng một: đọc ảnh hay hỏi shader trong lúc khung vẽ khác còn đang dịch thì luồng chính phải đứng chờ cả hai. */
let line = Promise.resolve(); export const solo = (fn) => { const p = line.then(fn); line = p.catch(() => {}); return p; };
/** Dịch shader của mọi vật trong cảnh, mỗi nhịp một chương trình. `seen` nhớ thứ đã dịch giữa các lần gọi; `home` là cảnh cho đèn và môi trường khi vật chưa nằm trong đó. */
export async function compileSlow(r, scene, cam, seen = new Set(), home = scene) {
  const l = [], gl = r.getContext();
  scene.traverse((o) => { const A = o.geometry?.attributes || {}; for (const m of [o.material].flat()) { if (!m) continue; const k = [m.uuid, o.isInstancedMesh, !!o.instanceColor, o.isPoints, !!A.tangent, A.color?.itemSize].join(); if (!seen.has(k)) { seen.add(k); l.push([o, m]); } } });
  for (const [o, m] of l) {
    const made = await solo(async () => {
      const n = r.info.programs.length; r.compile({ traverse: (f) => f(o), traverseVisible() {} }, cam, home); if (r.info.programs.length === n || gate.rush) return false;
      await settle(gl); r.properties.get(m).currentProgram?.getUniforms(); return true;
    }); if (made) await beat();
  }
  if (gate.rush) await settle(gl);
}
/** Vẽ lần đầu đưa mọi khối lên GPU: mỗi nhịp chỉ cho vài vật hiện ra. `draw` vẽ một khung. */
export async function drawSlow(scene, draw) {
  const l = []; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) { l.push([o, o.layers.mask]); o.layers.mask = 0; } });
  try { for (let i = 0; i < l.length;) { const t = performance.now(), i0 = i; do l[i][0].layers.mask = l[i][1]; while (++i < l.length && (draw(), performance.now() - t < 20)); if (i === l.length) draw(); for (let j = i0; j < i; j++) l[j][0].layers.mask = 0; await beat(); } } finally { for (const [o, m] of l) o.layers.mask = m; }
}
/** Đưa một tấm canvas lớn lên GPU theo từng dải 128 hàng thay cho một lượt 300 ms, rồi trao lại cho three như thể nó tự đưa. */
export async function uploadSlow(r, tex) {
  const gl = r.getContext(), cv = tex.image, w = cv.width, h = cv.height, P = r.properties.get(tex), B = 128; if (gate.rush || P.__webglInit || h % B) return r.initTexture(tex);
  const b = document.createElement('canvas'), t = gl.createTexture(), bind = () => r.state.bindTexture(gl.TEXTURE_2D, t), q = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v); b.width = w; b.height = B; const g = b.getContext('2d', { willReadFrequently: true });
  bind(); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.SRGB8_ALPHA8, w, h);
  for (let y = 0; y < h; y += B) { g.clearRect(0, 0, w, B); g.drawImage(cv, 0, -y); bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, h - y - B, gl.RGBA, gl.UNSIGNED_BYTE, b); await beat(); }
  if (P.__webglInit || gl.isContextLost()) return gl.deleteTexture(t); // trong lúc đó đã có người vẽ tới nó và three tự đưa lên rồi
  bind(); gl.generateMipmap(gl.TEXTURE_2D); q(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); q(gl.TEXTURE_MAG_FILTER, gl.LINEAR); q(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); q(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(tex.anisotropy, r.capabilities.getMaxAnisotropy()));
  P.__webglInit = true; P.__webglTexture = t; P.__version = tex.version;
}
