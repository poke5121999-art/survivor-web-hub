// Năm giải: chơi tới đâu mở tới đó. Bảng này chỉ nói giải nào CÓ gì; luật nằm ở lrun.js, màn hình ở ui/first.js.
// Tính năng chưa mở thì không vẽ gì hết: không ổ khoá, không ô xám, không "0/4". Giải 5 là trò chơi đầy đủ, không đi qua bảng này.
//   fights: số trận một lượt | holes: chỗ lắp trên vòng, mở dần theo thứ tự | drops: số món rớt sau từng trận
//   shop: số món sạp bày | sell, gold, hearts, chest, body (đĩa, khớp, mũi), places (chọn chỗ ghé), reroll, ev (sự kiện), foe (mức SỨC nhắm tới khi bốc địch từng trận; trận thứ 4, 6, 8 là bàn bóng nên đánh hay hơn quay dị cùng số), skill (bí kíp), stance (thế phóng) | beasts: linh thú chơi được
import { w as t } from '../data/words.js';
export const LAST = 5;
export const LEAGUES = {
  1: { fights: 4, holes: [0, 3, 1, 4], drops: [2, 3, 3], shop: 0, sell: 0, gold: 0, hearts: 0, chest: 0, body: 0, places: 0, reroll: 0, ev: 0, skill: 0, stance: 0, beasts: ['chu-tuoc'], ultFrom: 1 },
  2: { flip: 1, fights: 7, holes: [0, 3, 1, 4, 2], drops: [], shop: 3, sell: 1, gold: 1, hearts: 3, chest: 0, body: 0, places: 0, reroll: 0, ev: 0, skill: 0, stance: 0, beasts: ['chu-tuoc', 'thanh-long'], ultFrom: 0 },
  3: { fights: 8, holes: [0, 2, 4, 1, 3], drops: [], shop: 3, sell: 1, gold: 1, hearts: 3, chest: 1, body: 1, places: 2, reroll: 1, ev: 0, skill: 0, stance: 0, beasts: ['chu-tuoc', 'thanh-long', 'bach-ho'], ultFrom: 0, foe: [38, 48, 58, 56, 82, 104, 114, 126] },
  4: { fights: 9, holes: [0, 2, 4, 1, 3, 5], drops: [], shop: 4, sell: 1, gold: 1, hearts: 3, chest: 1, body: 3, places: 3, reroll: 1, ev: 1, skill: 1, stance: 1, beasts: ['chu-tuoc', 'thanh-long', 'bach-ho', 'huyen-vu'], ultFrom: 0, foe: [42, 54, 72, 91, 114, 152, 170, 216, 214] },
};
/** Tên giải, đọc từ bảng chữ. */
export const leagueName = (n) => t('league' + n);
/** Giải của người chơi. Chưa có số thì xếp một lần: đã chơi từ ba lượt, hoặc đang dở một lượt đầy đủ, thì mở hết. */
export function leagueOf(meta, fullRun = false) { return (meta.league ??= (meta.runs || 0) >= 3 || fullRun ? LAST : 1); }
/** Hết một lượt, thắng hay thua đều lên giải. Trả giải mới, hoặc 0 nếu không đổi. */
export function promote(meta, lg) { if (!lg || meta.league !== lg || lg >= LAST) return 0; return (meta.league = lg + 1); }
/** Con quay ráp ở giải 1 đi tiếp sang giải 2: đúng linh thú, đúng món, đúng lỗ. Máy không còn giữ (đổi máy, xoá dở) thì ba món quen của giải 1. */
export const CARRY = { beast: 'chu-tuoc', ring: [{ id: 'nanh-than', tier: 0, at: 0 }, { id: 'keo-deo', tier: 0, at: 3 }, { id: 'cuc-gach-xep-hang', tier: 0, at: 1 }] };
export const carryOf = (meta) => (meta.carry?.ring?.length ? meta.carry : CARRY);
export const openAll = (meta) => { meta.league = LAST; };
/** Sân của từng giải nhỏ; giải 5 dùng các sân cũ. */
export const ARENA = { 1: 'chao', 2: 'mam', 3: 'dia', 4: 'bat' };
