// Dải tên chiêu mở màn chiêu cuối: mắt linh thú và tên chiêu trong một dải chéo (js/ui/fight.js vẽ, css .ct). Sim đứng yên đúng chừng này giây rồi cú đánh lao ra từ dải (js/view/beasts.js).
export const BAN = { full: 0.6, slim: 0.25 };
/** first: lần tung đầu của bên đó trong trận; speed: tốc độ xem. */
export const banTime = (first, speed = 1) => (first ? BAN.full : BAN.slim) / Math.max(1, speed);
/** Giây từ lúc lao tới cú trúng, các lần sau (nhân 1,1): beast2d.js diễn đúng chừng này, audio.js cho tiếng nạp lên đỉnh đúng lúc ấy. */
export const DASH = { 'bach-ho': 0.34, 'chu-tuoc': 0.35, 'cuu-vi-ho': 0.35, 'huyen-vu': 0.35, 'thanh-long': 0.35 };
/** Lần tung đầu của linh thú: sau dải tên nó hiện NGUYÊN HÌNH thêm chừng này giây rồi mới gập vào con quay mà đánh. Các lần sau bỏ đoạn này. Lần sau lao chậm hơn một chút vì không có màn hiện hình. */
/** Lần tung đầu của linh thú: dải mắt suốt màn, cắt thẳng sang tranh linh thú mọc lên to chừng 70 % khung (show), rồi đánh từ trên xuống (dash), tan (out). Các lần sau: dải mảnh, tranh nhỏ, đánh luôn. */
export const BIGT = { show: 0.95, dash: 0.42, out: 0.45 }, isBig = (id, first) => !!first && !!DASH[id];
export const dashTime = (id, first) => (isBig(id, first) ? BIGT.dash : (DASH[id] || 0.4) * 1.1);
export const ultTime = (first, id, speed = 1) => banTime(first, speed) + (isBig(id, first) ? BIGT.show / Math.max(1, speed) : 0);
