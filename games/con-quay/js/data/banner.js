// Dải tên chiêu mở màn chiêu cuối: mắt linh thú và tên chiêu trong một dải chéo (js/ui/fight.js vẽ, css .bn). Sim đứng yên đúng chừng này giây rồi cú đánh lao ra từ dải (js/view/beasts.js).
export const BAN = { full: 0.5, slim: 0.25 };
/** first: lần tung đầu của bên đó trong trận; speed: tốc độ xem. */
export const banTime = (first, speed = 1) => (first ? BAN.full : BAN.slim) / Math.max(1, speed);
/** Giây từ lúc lao tới cú trúng, lần đầu, từng con: beast3d-<id>.js diễn đúng chừng này, audio.js cho tiếng nạp lên đỉnh đúng lúc ấy. */
export const DASH = { 'bach-ho': 0.34, 'chu-tuoc': 0.35, 'cuu-vi-ho': 0.35, 'huyen-vu': 0.35, 'thanh-long': 0.35 };
/** Lần tung đầu của linh thú: sau dải tên nó hiện NGUYÊN HÌNH thêm chừng này giây rồi mới gập vào con quay mà đánh. Các lần sau bỏ đoạn này. Lần sau lao chậm hơn một chút vì không có màn hiện hình. */
export const SHOW = 0.35, dashTime = (id, first) => (DASH[id] || 0.4) * (first ? 1 : 1.1);
export const ultTime = (first, id, speed = 1) => banTime(first, speed) + (first && DASH[id] ? SHOW / Math.max(1, speed) : 0);
