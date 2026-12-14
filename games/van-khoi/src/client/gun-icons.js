// M8 item icons, drawn by code in the same 16-pixel style as the rest (survival.js itemIcon): the five guns side on, muzzle to the
// right, in their own colours (blued steel, brass, red / black lacquer, bamboo); attachments, ammunition, rockets, the bomb and the
// explosives chain. px(x, y, w, h, colour) fills cells of the 16 x 16 grid.
const ST = '#3a414a', ST_H = '#6d7884', ST_D = '#22272e', BR = '#d6ac4e', BR_D = '#9a7430', RED = '#8e2a1a', RED_H = '#b8442a', BLK = '#1c1814', BLK_H = '#3a322a', WOOD = '#7a4a26', WOOD_H = '#9a6232', BAM = '#a8984a', BAM_D = '#77692c', GLASS = '#5a9ac8';
export function drawM8Icon(it, g, px) {
  const k = it.key;
  switch (k) {
    case 'gun_pistol':
      px(4, 5, 10, 3, ST); px(4, 5, 10, 1, ST_H); px(13, 6, 2, 1, ST_D); px(5, 4, 1, 1, ST_H); px(12, 4, 1, 1, BR);
      px(4, 8, 7, 1, ST_D); px(7, 9, 3, 1, BR); px(9, 9, 1, 2, BR);
      px(4, 8, 3, 3, RED); px(3, 10, 3, 3, RED); px(3, 13, 3, 1, BR); px(4, 9, 1, 3, RED_H); return true;
    case 'gun_rifle':
      px(1, 6, 4, 2, RED); px(0, 7, 2, 3, RED); px(0, 9, 1, 1, BLK); px(1, 6, 4, 1, RED_H);
      px(5, 5, 4, 3, ST); px(5, 5, 4, 1, ST_H); px(5, 4, 4, 1, ST_D);
      px(9, 5, 4, 3, RED); px(9, 5, 4, 1, RED_H); px(10, 5, 1, 3, BR); px(12, 5, 1, 3, BR);
      px(13, 6, 3, 1, ST); px(14, 4, 1, 2, ST_H);
      px(6, 8, 2, 2, ST_D); px(6, 10, 2, 2, ST_D); px(7, 12, 2, 1, BR); px(5, 8, 1, 3, WOOD); return true;
    case 'gun_sniper':
      px(0, 7, 5, 2, BLK); px(0, 8, 2, 3, BLK); px(1, 7, 4, 1, BLK_H); px(2, 8, 2, 1, BR);
      px(5, 6, 4, 3, BLK); px(5, 6, 4, 1, BLK_H); px(9, 7, 3, 2, BLK);
      px(9, 7, 7, 1, ST); px(12, 6, 3, 1, ST_D); px(15, 7, 1, 1, ST_H);
      px(4, 3, 7, 2, ST_D); px(4, 3, 1, 3, ST); px(10, 3, 1, 3, ST); px(5, 3, 5, 1, ST_H); px(7, 2, 1, 1, ST_H);
      px(7, 6, 1, 1, BR); px(8, 5, 2, 1, ST_H); px(6, 9, 1, 2, BLK); return true;
    case 'gun_shotgun':
      px(0, 7, 5, 2, WOOD); px(0, 8, 2, 3, WOOD); px(1, 7, 4, 1, WOOD_H);
      px(5, 6, 3, 3, ST); px(5, 6, 3, 1, BR_D); px(5, 7, 1, 1, RED); px(6, 7, 1, 1, RED);
      px(8, 6, 8, 1, ST); px(8, 6, 8, 1, ST_H); px(8, 7, 7, 1, ST_D); px(15, 5, 1, 1, BR);
      px(9, 8, 4, 2, WOOD); px(9, 8, 4, 1, WOOD_H); px(6, 9, 1, 2, WOOD); return true;
    case 'gun_launcher':
      px(1, 6, 13, 4, BAM); px(1, 6, 13, 1, '#c8b860'); px(1, 9, 13, 1, BAM_D);
      for (const x of [4, 8, 11]) px(x, 6, 1, 4, BAM_D);
      px(0, 5, 2, 6, ST); px(13, 5, 3, 6, RED); px(15, 4, 1, 1, BR); px(15, 11, 1, 1, BR); px(14, 6, 1, 1, '#ffb030');
      px(6, 10, 2, 3, WOOD); px(10, 10, 2, 2, WOOD); px(9, 4, 1, 2, ST_H); return true;
    case 'att_scope2': px(4, 9, 8, 2, ST); px(4, 5, 2, 4, ST); px(10, 5, 2, 4, ST); px(4, 4, 8, 1, BR); px(6, 5, 4, 4, GLASS); px(7, 6, 2, 2, '#ff3a24'); return true;
    case 'att_scope4': px(2, 6, 12, 3, ST); px(1, 5, 3, 5, ST); px(12, 5, 3, 5, ST); px(2, 6, 12, 1, ST_H); px(4, 6, 1, 3, BR); px(11, 6, 1, 3, BR); px(7, 4, 2, 2, ST_H); px(5, 9, 1, 2, ST_D); px(10, 9, 1, 2, ST_D); px(14, 6, 1, 3, GLASS); return true;
    case 'att_scope8': px(0, 6, 16, 3, ST); px(0, 5, 4, 5, ST); px(12, 5, 4, 5, ST); px(0, 6, 16, 1, ST_H); px(4, 6, 1, 3, BR); px(12, 6, 1, 3, BR); px(7, 4, 2, 2, ST_H); px(6, 9, 1, 2, ST_D); px(10, 9, 1, 2, ST_D); px(15, 6, 1, 3, GLASS); return true;
    case 'att_silencer': px(1, 6, 14, 4, '#2a2622'); px(1, 6, 14, 1, '#4a443e'); px(3, 6, 1, 4, BR); px(12, 6, 1, 4, BR); px(15, 7, 1, 2, '#000'); return true;
    case 'att_mag': for (let i = 0; i < 6; i++) px(6 + Math.floor(i * i / 10), 2 + i * 2, 4, 2, i % 2 ? ST : ST_D); px(7, 14, 5, 1, BR); px(6, 2, 4, 1, BR); return true;
    case 'att_stock': px(2, 5, 9, 4, RED); px(2, 5, 9, 1, RED_H); px(1, 4, 2, 7, BLK); px(11, 6, 4, 2, ST); px(5, 9, 5, 2, RED); px(2, 6, 1, 1, BR); px(2, 9, 1, 1, BR); return true;
    case 'ammo_pistol': case 'ammo_rifle': case 'ammo_sniper': {
      const L = k === 'ammo_pistol' ? 5 : k === 'ammo_rifle' ? 8 : 11, xs = k === 'ammo_sniper' ? [5, 9] : [3, 7, 11];
      for (const x of xs) { const y0 = 14 - L; px(x, y0 + 2, 3, L - 2, BR); px(x, y0 + 2, 1, L - 2, '#f0d070'); px(x + 0.5, y0, 2, 2, k === 'ammo_sniper' ? ST_H : '#b86a3a'); px(x, 13, 3, 1, BR_D); }
      return true;
    }
    case 'ammo_shell': for (const x of [3, 7, 11]) { px(x, 4, 3, 7, '#a8321e'); px(x, 4, 1, 7, '#c8502e'); px(x, 11, 3, 3, BR); px(x, 4, 3, 1, '#6a1a10'); } return true;
    case 'rocket': case 'guided_missile': {
      px(2, 7, 9, 3, RED); px(2, 7, 9, 1, RED_H); px(11, 7, 2, 3, BR); px(13, 8, 2, 1, BR); px(0, 6, 2, 5, ST); px(1, 5, 1, 1, ST); px(1, 11, 1, 1, ST);
      if (k === 'guided_missile') { px(5, 6, 3, 1, '#7ad0ff'); px(6, 5, 1, 1, '#c8f0ff'); }
      return true;
    }
    case 'bomb': px(4, 5, 9, 9, '#1e1e20'); px(3, 7, 11, 5, '#1e1e20'); px(5, 6, 3, 2, '#4a4a50'); px(7, 3, 3, 2, BR); px(9, 1, 1, 2, '#b8a070'); px(10, 0, 2, 1, '#ffb030'); return true;
    case 'saltpeter': px(3, 6, 10, 7, '#e8e4d8'); px(4, 5, 7, 2, '#f6f4ee'); px(5, 8, 2, 2, '#ffffff'); px(9, 10, 2, 1, '#c8c2b0'); px(3, 12, 10, 1, '#b8b2a0'); return true;
    case 'acid': px(6, 2, 4, 3, '#8a9aa0'); px(5, 5, 6, 9, '#b8d8c8'); px(6, 8, 4, 5, '#a8e030'); px(6, 8, 2, 1, '#d8ff70'); px(5, 13, 6, 1, '#6a7a70'); return true;
    case 'high_explosive': px(3, 4, 10, 9, '#9a3020'); px(3, 4, 10, 2, '#c84a2a'); px(3, 8, 10, 1, '#e8c040'); px(6, 2, 4, 2, BR); px(7, 9, 2, 3, '#1a1a1a'); return true;
    case 'mach_dan': px(2, 4, 12, 8, '#1e3a2a'); px(2, 4, 12, 1, '#2e5a3e'); for (let i = 0; i < 4; i++) px(3 + i * 3, 6, 2, 1, '#c8d0d8'); px(6, 7, 4, 4, '#6a4aa8'); px(7, 8, 2, 2, '#c8a8ff'); px(3, 10, 10, 1, BR); return true;
  }
  return false;
}
