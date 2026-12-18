// Danh sách nhân vật chơi được (29 file character-* của 7 pack, chung một rig).
export const CHARACTERS = [
  { id: 'skate/character-skate-boy', name: 'Bé Trượt Ván' },
  { id: 'characters/character-male-a', name: 'Anh Kính Tròn' },
  { id: 'characters/character-female-a', name: 'Chị Búi Tóc' },
  { id: 'skate/character-skate-girl', name: 'Cô Trượt Ván' },
  { id: 'characters/character-male-b', name: 'Chú Hói Râu Rậm' },
  { id: 'characters/character-female-b', name: 'Cô Hai Búi' },
  { id: 'characters/character-male-c', name: 'Chú Cảnh Sát' },
  { id: 'characters/character-female-c', name: 'Chị Băng Đô' },
  { id: 'characters/character-male-d', name: 'Anh Áo Vest' },
  { id: 'characters/character-female-d', name: 'Cô Công Sở' },
  { id: 'characters/character-male-e', name: 'Bác Kính Lão' },
  { id: 'characters/character-female-e', name: 'Chị Bác Sĩ' },
  { id: 'characters/character-male-f', name: 'Cậu Áo Ba Lỗ' },
  { id: 'characters/character-female-f', name: 'Chị Tóc Nâu' },
  { id: 'characters/character-male-g', name: 'Cướp Biển Chột' },
  { id: 'characters/character-worker', name: 'Thợ Xây' },
  { id: 'characters/character-soldier', name: 'Lính Gác' },
  { id: 'characters/character-knight', name: 'Hiệp Sĩ' },
  { id: 'characters/character-raider', name: 'Thợ Săn Kho Báu' },
  { id: 'characters/character-robot', name: 'Rô-bốt' },
  { id: 'characters/character-alien', name: 'Người Ngoài Hành Tinh' },
  { id: 'characters/character-zombie', name: 'Thây Ma' },
  { id: 'arcade/character-gamer', name: 'Game Thủ' },
  { id: 'arcade/character-employee', name: 'Nhân Viên Khu Trò Chơi' },
  { id: 'shop/character-employee', name: 'Nhân Viên Tiệm' },
  { id: 'arena/character-soldier', name: 'Đấu Sĩ' },
  { id: 'forest/character-archer', name: 'Cung Thủ' },
  { id: 'dungeon/character-human', name: 'Lữ Khách Hầm Ngục' },
  { id: 'dungeon/character-orc', name: 'Orc' },
];
export const GACHA_COST = 3;
const KEY = 'mgth-save';
const DEF = () => ({ v: 1, best: 0, tickets: 3, unlocked: [CHARACTERS[0].id, CHARACTERS[1].id], current: CHARACTERS[0].id, runs: 0, muted: false });

export function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && s.v === 1) {
      const d = Object.assign(DEF(), s);
      d.unlocked = d.unlocked.filter(id => CHARACTERS.some(c => c.id === id));
      if (!d.unlocked.includes(d.current)) d.current = d.unlocked[0] || CHARACTERS[0].id;
      return d;
    }
  } catch (e) { /* save hỏng thì làm lại từ đầu */ }
  return DEF();
}
export function writeSave(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* hết chỗ/chế độ riêng tư */ } }
export const charName = id => (CHARACTERS.find(c => c.id === id) || { name: '?' }).name;
