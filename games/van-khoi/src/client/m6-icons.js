// M6: icons of the train items that are not blocks (blocks draw themselves): Thước Ray, Xe Goòng, Bè Tre. 16 × 16 pixel art
// drawn by code like every other icon (survival.js itemIcon calls this first).
export function drawM6Icon(it, g, px) {
  if (it.key === 'thuoc_ray') {   // a folding brass rule with a rail section at its end
    for (let i = 0; i < 11; i++) { px(2 + i, 12 - i, 2, 2, '#d9b25a'); if (i % 2 === 0) px(3 + i, 13 - i, 1, 1, '#6a4a14'); }
    px(11, 2, 4, 2, '#8e939c'); px(12, 4, 2, 2, '#5a6068'); px(10, 6, 6, 1, '#8a5a32'); return true;
  }
  if (it.key === 'rail_sw') {   // Ghi Ray Giao Cắt: a straight rail with a branch peeling off to the upper right, a brass blade at the fork, a lamp
    px(1, 9, 14, 1, '#8e939c'); px(1, 12, 14, 1, '#8e939c'); for (let x = 2; x < 15; x += 3) px(x, 8, 1, 6, '#8a5a32');
    for (let i = 0; i < 6; i++) { px(7 + i, 8 - i, 2, 1, '#8e939c'); px(6 + i, 11 - i, 2, 1, '#8e939c'); }
    px(5, 9, 4, 1, '#d9b25a'); px(8, 8, 2, 1, '#d9b25a'); px(2, 2, 3, 3, '#2a1a12'); px(3, 3, 1, 1, '#7cff9a'); return true;
  }
  if (it.key === 'ship_counter') {   // Quầy Gửi Hàng: a wooden counter with a wrapped parcel and a brass bell
    px(1, 8, 14, 6, '#8a5a32'); px(1, 7, 14, 2, '#b07a44'); px(1, 8, 14, 1, '#d9b25a'); px(2, 10, 12, 3, '#5a3a22'); px(3, 11, 4, 1, '#d9b25a');
    px(3, 2, 6, 5, '#e8dcb8'); px(3, 4, 6, 1, '#a8742e'); px(5, 2, 1, 5, '#a8742e'); px(11, 5, 3, 2, '#d9b25a'); px(12, 4, 1, 1, '#f0d890'); return true;
  }
  if (it.key === 'minecart') {   // an iron tub on two wheels
    px(2, 5, 12, 6, '#6a727c'); px(3, 6, 10, 4, '#3a3e44'); px(2, 5, 12, 1, '#9aa3ad'); px(4, 11, 3, 3, '#1a1a1a'); px(9, 11, 3, 3, '#1a1a1a'); px(5, 12, 1, 1, '#8e939c'); px(10, 12, 1, 1, '#8e939c'); return true;
  }
  if (it.key === 'raft_bamboo') {   // five lashed culms seen from above, two cross ties
    for (let k = 0; k < 5; k++) { px(2, 3 + k * 2, 12, 2, k & 1 ? '#a8b04a' : '#c8c860'); px(2 + (k * 5) % 10, 3 + k * 2, 1, 2, '#6a7a2a'); }
    px(4, 2, 2, 12, '#8a5a32'); px(10, 2, 2, 12, '#8a5a32'); return true;
  }
  return false;
}
