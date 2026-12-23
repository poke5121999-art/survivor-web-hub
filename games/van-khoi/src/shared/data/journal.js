// Sổ Sinh Vật (A10-6, W-7.6): the text of every creature's page. Pure data and helpers, read by the server (what a page
// holds, the EXP for filling it) and by the client UI. Habitat and diet come from FAUNA where they can; the rest is written.
import { FAUNA, TAME } from './fauna.js?v=20261223a';

export const OBSERVE_S = 5;        // seconds of aiming at a species to fill its page
export const OBSERVE_RANGE = 24;   // metres
export const BIOME_VI = { plains: 'đồng bằng', meadow: 'đồng cỏ', forest: 'rừng', bamboo: 'rừng tre', river: 'sông', mountain: 'núi', snow: 'núi tuyết', cave: 'hang', beach: 'bờ biển', any: 'khắp nơi' };
export const LIGHT_VI = { day: 'ban ngày', night: 'ban đêm', dusk: 'lúc chạng vạng', dark: 'chỗ tối', any: 'mọi lúc' };
export const DIET_VI = { grass: 'cỏ', seeds: 'hạt', roots: 'rễ cây', weed: 'rong', duck_reed: 'Vịt Lau', carp_gold: 'Cá Chép Vàng', buffalo_wind: 'Trâu Gió' };
export const BEHAVIOUR_VI = { idle: 'đứng yên', wander: 'đi lang thang', eat: 'ăn', chase: 'đuổi theo', flee: 'bỏ chạy', sleep: 'ngủ', attack: 'tấn công', sit: 'ngồi chờ' };
// name and a line of behaviour per species (the model's own name lives in client/creatures.js under the same id)
export const JOURNAL = {
  buffalo_wind: { vi: 'Trâu Gió', note: 'Đi thành đàn, gặm cỏ cả ngày. Hiền cho tới khi bị đánh, lúc đó cả con húc lại. Có thể buộc Dây Cương để thuần và cưỡi.' },
  duck_reed: { vi: 'Vịt Lau', note: 'Bơi quanh bờ sậy, bay lên khi có người tới gần. Đẻ trứng ven nước.' },
  fox_ember: { vi: 'Cáo Đuôi Lửa', note: 'Ra săn lúc chạng vạng, nhút nhát. Cho ăn thịt sống ba lần trong ba ngày thì nó theo mình và biết ngồi chờ.' },
  boar_moss: { vi: 'Lợn Rêu', note: 'Bới rễ cây trong rừng. Bị đánh là lao thẳng vào, ngà cắm rất đau.' },
  crane_mist: { vi: 'Hạc Sương', note: 'Đứng một chân ở bãi nông rình cá. Rất cảnh giác, bay đi từ xa.' },
  carp_gold: { vi: 'Cá Chép Vàng', note: 'Bơi thành đàn dưới sông, ăn rong. Là mồi của Hạc Sương và Cáo.' },
  wolf_ash: { vi: 'Sói Tro', note: 'Săn theo đàn vào ban đêm, bám theo Trâu Gió. Ném cho nó khúc xương hai lần thì nó dịu lại và nhận mình làm chủ.' },
  skull_crawler: { vi: 'Bò Sọ', note: 'Bám trần hang, rơi xuống khi người đi qua. Nhai xương bằng hàm lớn.' },
  spore_wraith: { vi: 'Hồn Bào Tử', note: 'Trôi theo ánh đèn trong rừng tối, phun bào tử từ xa, hay làm tắt đuốc.' },
  mudling: { vi: 'Bùn Lăn', note: 'Từ bãi bùn lăn tới cắn, bị đánh vỡ thì tách ra hai cục nhỏ.' },
  lantern_ghost: { vi: 'Ma Đèn', note: 'Bay lập lờ về đêm, xách đèn ma. Sợ ánh sáng mạnh.' },
  rock_crab: { vi: 'Cua Đá', note: 'Nằm trong hang và bãi đá, mai cứng nên đòn nhẹ gần như vô dụng.' },
  deer_spot: { vi: 'Hươu Sao', note: 'Gặm cỏ ở bìa rừng, chạy rất nhanh khi thấy người.' },
  goat_crag: { vi: 'Dê Núi Đá', note: 'Leo trên vách núi, húc khi bị chọc giận.' },
  hen_forest: { vi: 'Gà Rừng', note: 'Mổ hạt quanh đồng cỏ, đẻ trứng. Chạy tán loạn khi giật mình.' },
  mob_rustbot: { vi: 'Rối Gỉ', note: 'Con rối đồng hồ bị bỏ quên, gỉ sét nhưng vẫn lên dây. Chỉ lang thang xa làng; ném bánh răng từ xa và vung càng khi áp sát.' },
};
export const SPECIES_IDS = Object.keys(FAUNA);
const list = (a, vi) => a.map(k => vi[k] || k).join(', ');
// the page of one species: everything the UI prints, as plain data
export function pageOf(sp) {
  const F = FAUNA[sp], J = JOURNAL[sp]; if (!F || !J) return null;
  const S = F.spawn;
  const habitat = list(S.biomes, BIOME_VI) + ' · ' + (LIGHT_VI[S.light] || S.light) + (S.water ? ' · dưới nước' : S.nearWater ? ' · gần nước' : '') + (S.minTier ? (S.minTier > 3 ? (S.biomes.includes('sky') ? ' · tới 170 m quanh đảo' : ' · xa làng hơn 300 m') : ' · chỉ xa làng hơn 250 m') : '');
  const diet = F.hostile === 2 && !F.diet ? 'Không ăn gì: săn người' : (DIET_VI[F.diet] || F.diet || 'không rõ') + (F.breed ? ` · thích ${F.breed}` : '');
  const stance = F.hostile === 2 ? 'Hung dữ' : F.hostile === 1 ? 'Phản công khi bị đánh' : 'Hiền, chạy trốn';
  return { sp, vi: J.vi, note: J.note, habitat, diet, stance, hp: F.hp, dmg: F.dmg, drops: F.drops.map(d => d[0]), tame: sp in TAME };
}
// EXP for filling one page: a little for tame prey, more for the dangerous
// Bột Mực for filling one page (W-7.6): 2, and one more for a dangerous species; ink is what the blueprints cost
export const pageInk = sp => 2 + (FAUNA[sp] && FAUNA[sp].hostile === 2 ? 1 : 0);
export const pageXp = sp => 4 + 2 * (FAUNA[sp] ? FAUNA[sp].xp : 1);
// M7: the creatures of the sky and the water roads (they are spawned by server/sky.js, not by distance, so the minTier line of
// the habitat would mislead: the page says where they really are)
Object.assign(BIOME_VI, { sky: 'quanh Đảo Trời', ocean: 'biển' });
Object.assign(JOURNAL, {
  mob_skyray: { vi: 'Cá Đuối Trời', note: 'Lượn vòng quanh Đảo Trời như cá dưới nước, ăn côn trùng bay trong mây. Hiền cho tới khi bị đánh, lúc đó quay lại quất đuôi. Vảy dùng làm Tù Và Gió.' },
  mob_bandit_raft: { vi: 'Bè Cướp', note: 'Một bè gỗ trôi trên sông hồ rộng xa làng, một người chèo và một cung thủ. Tên bay theo đường cong, bước sang bên là tránh được; đánh vỡ bè thì cướp rơi đồ.' },
});
