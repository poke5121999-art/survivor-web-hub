// Dáng con quay: tính từ đúng những món đang lắp, dùng chung cho luật trận, mô hình 3D và bảng chỉ số ở xưởng.
// Theo cách dân chơi độ quay thật: nhẹ và gọn thì chạy nhanh nhưng dễ văng, to và nặng thì trâu nhưng ì,
// nặng dồn ra vành thì quay bền, khoan lỗ cho nhẹ hay đắp chì cho nặng để chỉnh dáng và cân vòng. Số liệu gốc: docs/PHYSICS.md.
import { PART } from '../data/parts.js';

export const CLASS = [
  { k: 'sieu-nhe', name: 'Siêu nhẹ', text: 'Bé xíu, lao như tên bắn, hay kịp đánh hai lần. Trúng một cú nặng là bay.' },
  { k: 'nhe', name: 'Nhẹ', text: 'Gọn và nhanh. Đánh kép thường xuyên, bù lại khoá mỏng hơn.' },
  { k: 'vua', name: 'Vừa', text: 'Không nhanh không chậm, hợp mọi lối.' },
  { k: 'nang', name: 'Nặng', text: 'To và lì. Khoá dày, khó bị hất, đổi lại chạy chậm.' },
  { k: 'khong-lo', name: 'Khổng lồ', text: 'Một khối thép di động. Khoá dày nhất, gần như không nhúc nhích.' },
];
const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Độ món: -1 khoan lỗ (nhẹ đi 40%), 1 đắp chì (nặng thêm 60%). */
export const MOD_MASS = { '-1': 0.6, 0: 1, 1: 1.6 };
/** Khối lượng thật của một món vòng, tính cả độ và nửa phần món khảm. */
export const massOf = (r) => PART[r.id].mass * MOD_MASS[r.mod || 0] + (r.in || []).reduce((a, q) => a + PART[q.id].mass * MOD_MASS[q.mod || 0] * 0.5, 0);

export function shapeOf(spec, rivalMass = 0) {
  let ring = rivalMass * 0.6, fill = 0; for (const r of spec.ring || []) { ring += massOf(r); fill += PART[r.id].size; }
  const disk = PART[spec.disk?.id]?.mass ?? 6, joint = PART[spec.joint?.id], rest = (joint?.mass ?? 1) + (PART[spec.tip?.id]?.mass ?? 0.5), total = ring + disk + rest;
  const S = cl(0.72 * cl((total - 7.6) / 12.5, 0, 1) + 0.28 * Math.min(6, fill) / 6, 0, 1), c = S < 0.2 ? 0 : S < 0.4 ? 1 : S < 0.62 ? 2 : S < 0.8 ? 3 : 4;
  const height = joint?.phys?.height || 0;
  return {
    size: S, cls: c, name: CLASS[c].name, total, ring, fill,
    scale: (0.76 + 0.5 * S) * (spec.big || 1), // bề ngang mô hình và bán kính va chạm
    thick: 0.86 + 0.32 * S, tall: 1 + 0.16 * height, // dày mỏng, cao thấp
    agil: 1.36 - 0.64 * S, // chạy nhanh hay ì
    lock: 0.9 + 0.26 * S, // nhân vào khoá tối đa
    rim: ring / Math.max(0.1, total), // phần nặng nằm ngoài vành
  };
}
/** Nhanh hơn đối thủ bao nhiêu thì bấy nhiêu cơ hội đánh thêm một đòn trong cùng cú va. */
export const doubleChance = (mine, foe) => cl((mine.agil - foe.agil) * 1.7, 0, 0.6);
