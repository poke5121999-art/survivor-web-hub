// Tấm hình của mọi hiệu ứng part, vẽ bằng canvas lúc nạp (không tệp ảnh): 64 ô 256 px + 4 hình sàn 512 px.
import * as THREE from '../../vendor/three.module.min.js';
import { cells, seed, CELL } from './sigcells.js';
export { seed, CELL };
let tex = null;
/** Vẽ từng ô một. Phải vẽ bằng CPU và ép xong ngay từng ô (getImageData): để mặc định thì 68 ô đầy bóng nhoè dồn hết cho GPU của máy yếu, cả trang đứng hình ba giây. */
export const atlas = () => { if (!tex) { const it = steps(); while (!it.next().done); } return tex; };
export async function warmAtlas(drip) { if (!tex) await drip(steps()); }
function* steps() { const cv = yield* cells((w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })); return (tex ||= wrap(cv)); }
const wrap = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
/** Nhận tấm hình đã vẽ ở luồng phụ, kèm chỗ của từng ô. */
export function atlasFrom(cv, at) { if (tex) return; Object.assign(CELL, at); tex = wrap(cv); }
