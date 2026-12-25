// Độ mịn của khối. fine: máy vẽ được bậc thường. Máy yếu (lite.js) dùng ít cạnh hơn vì con quay chỉ rộng chừng 40 tới 90 điểm ảnh.
// hi: trần số cạnh, thấp hơn trên máy cầm tay để dựng món nhanh và đổ bóng nhẹ.
const touch = !!globalThis.matchMedia?.('(pointer: coarse)').matches;
export const LOD = { fine: true, hi: touch ? 0.72 : 1 };
