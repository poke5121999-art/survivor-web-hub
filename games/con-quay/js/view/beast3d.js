// Nạp và rèn thân linh thú: def ở js/view/beast3d-<id>.js, khối và vật liệu ở beast3d-spirit.js, nét sợi ở beast3d-line.js, đường bay và máy quay ở beast3d-film.js.
//   const b = await makeBeast(id, { lite }); root.add(b.group); b.play(beastFx, U, now, dt); b.hide(); b.dispose()
import { frame, gate, piece } from './gently.js';
import { TAU, cl, sm, mix, floorY } from './sigkit.js';

const DEFS = { 'chu-tuoc': () => import('./beast3d-chu-tuoc.js'), 'thanh-long': () => import('./beast3d-thanh-long.js'), 'bach-ho': () => import('./beast3d-bach-ho.js'), 'huyen-vu': () => import('./beast3d-huyen-vu.js'), 'cuu-vi-ho': () => import('./beast3d-cuu-vi-ho.js') };
export const has3d = (id) => id in DEFS;
const FORGED = new Map();
/** Nhịp nghỉ giữa các bước rèn: hết 6 mili giây thì đợi khung sau (nhiều bước ngắn liền nhau vẫn dồn được vào một khung nếu chỉ nhường bằng setTimeout). */
const pace = () => { let t = performance.now(); return async () => { if (gate.rush || performance.now() - t < piece(6)) return; await frame(); t = performance.now(); }; };
/** Rèn hình khối một lần rồi giữ dùng chung (hai bên cùng một linh thú, trận sau). Nặn hồn tốn cả giây nên chia nhịp cho khỏi khựng; chỉ trả bộ nhớ card. */
async function forge(id, lite) { const key = id + (lite ? '|n' : ''); let o = FORGED.get(key); if (o) return o; const def = (await DEFS[id]()).default, g = await def.forge(lite, pace()); if ((o = FORGED.get(key))) return o; o = { def, ...g, refs: 0 }; FORGED.set(key, o); return o; }
export const warmForge = (id, lite) => (has3d(id) ? forge(id, lite).catch(() => {}) : null);
export async function makeBeast(id, o) { const g = await forge(id, o.lite); return g.def.make(id, g, o); }
export { cl, sm, mix, floorY, TAU };
