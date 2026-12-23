// Quests as data (M5-C; WORLDS §9, PROGRESSION §5, TDD §23). The main story chapters are fixed; side quests are made
// from templates that read the state of the world (ctx) and fill their slots: who, where, what, how many.
// Step types (the server's questEvent decides when one is done):
//   gather {item|'#tag', n}   count pickups          craft {item, n}           count crafts
//   have {item, n, deliver}   carry n (deliver: handed over at turn-in)
//   place {block|blocks, n, at?, r?}   place blocks (near `at`)               kill {sp|hostile|boss, n, at?, r?}
//   feed {n}  breed {n}       animals                arrive {at, r}            stand within r of a point
//   stone {n, fresh}          touch a Đá Dẫn Đường (fresh: one you did not know)   sleep {}  use a bed
//   talk {npc|role}           speak to someone       buy {item, n}             buy from a shop
import { STATION, masterName } from './stations.js?v=20261223a';
import { ITEM, itemName } from './items.js?v=20261223a';
import { valueOf } from './shops.js?v=20261223a';

export const MAX_OPEN_TOWN = 3, MAX_OPEN_PLAYER = 12, OFFER_DAYS = 3;
export const REWARD_RATE = 0.45;   // xu for delivered goods = 0.45 x value: above the shop's resale (<= 0.375) and below its cheapest price (>= 0.5625)
export const deliverPay = (item, n) => Math.floor(REWARD_RATE * valueOf(ITEM[item]) * n);
const stepText = s => {
  switch (s.type) {
    case 'gather': return `Thu nhặt ${s.n} ${s.item.startsWith('#') ? { '#log': 'khúc gỗ' }[s.item] || s.item.slice(1) : itemName(ITEM[s.item]).toLowerCase()}`;
    case 'craft': return `Chế ${s.n > 1 ? s.n + ' ' : ''}${itemName(ITEM[s.item]).toLowerCase()}`;
    case 'have': return `Mang ${s.n} ${itemName(ITEM[s.item]).toLowerCase()}`;
    case 'buy': return `Mua ${s.n} ${itemName(ITEM[s.item]).toLowerCase()} ở chợ`;
    case 'feed': return `Cho thú ăn ${s.n} lần`;
    case 'breed': return `Cho ${s.n} cặp thú sinh con`;
    case 'stone': return s.fresh ? 'Khắc ấn một Đá Dẫn Đường mới' : 'Chạm vào một Đá Dẫn Đường';
    case 'sleep': return 'Chạm vào giường để đặt điểm hồi sinh';
    default: return s.text || '';
  }
};
export const describeStep = s => s.text || stepText(s);
const S = (type, o) => ({ type, n: 1, prog: 0, ...o });

// ---- main story (auto-accepted: the tutorial leads the player, PROGRESSION §5) ---------------------------------
export const MAIN = [
  { id: 'main1', title: 'Chương 1: Thức Dậy', giver: 'Bà Lão Gió', nation: 'dai_phong',
    intro: 'Con tỉnh rồi. Gió đã kể về con từ lúc con còn ngủ. Làng cần một đôi tay: nhặt gỗ, dựng bàn, đào đá, nhóm lửa, rồi dạy lũ quỷ trong Đền Bậc Thang biết sợ.',
    steps: [S('gather', { item: '#log', n: 4, text: 'Chặt 4 khúc gỗ (đánh vào thân cây)' }), S('craft', { item: 'pick_wood', text: 'Chế Bàn Thợ từ ván gỗ, rồi chế một cuốc chim gỗ ở bàn' }),
      S('gather', { item: 'cobble', n: 8, text: 'Đào 8 viên đá cuội (theo dấu đá lộ thiên; muốn xuống sâu thì đào bậc thang chéo, đừng đào thẳng xuống chân)' }), S('place', { block: 'furnace', text: 'Đặt một Lò Luyện' }), S('have', { item: 'cooked_meat', n: 1, text: 'Nướng một miếng thịt trong lò' }),
      S('sleep', {}), S('kill', { hostile: true, n: 3, text: 'Hạ 3 quái đêm' }), S('kill', { boss: 'moc_quy', text: 'Hạ Mộc Quỷ ở Đền Bậc Thang: chế Hạt Rễ Đen (Sổ Vạn Vật chỉ cách làm), tới đền theo la bàn của quest, cầm hạt bấm phải' })],
    reward: { xu: 200, xp: 400, items: [['torch', 8], ['cooked_meat', 4]], rep: 10 }, next: 'main2' },
  { id: 'main2', title: 'Chương 2: Tiếng Bánh Răng', giver: 'Bà Lão Gió', nation: 'dai_phong', needs: 'main1',
    intro: 'Quỷ đã lùi, nhưng dưới đất có tiếng gì đó nghiến. Dựng một guồng nước, nối trục, cho máy nghiền làm việc thay đôi vai con.',
    steps: [S('place', { block: 'waterwheel', text: 'Dựng một Guồng Nước' }), S('place', { block: 'crusher', text: 'Đặt một Cối Nghiền' }), S('place', { block: 'belt', n: 3, text: 'Đặt 3 đoạn Băng Chuyền' }),
      S('have', { item: 'copper_dust', n: 32, text: 'Có 32 bột đồng từ máy' }), S('kill', { boss: 'giun_khoan', text: 'Hạ Giun Khoan trong Mỏ Bỏ Hoang: chế Mồi Quặng (Sổ Vạn Vật chỉ cách làm), tới Hố Khoan theo la bàn của quest, cầm mồi bấm phải' })],
    reward: { xu: 500, xp: 1200, items: [['bua_tay_an', 1], ['travel_charm', 2]], rep: 10 }, next: 'main3' },
  // M6 (PROGRESSION §5): given by the Trưởng Ga of Ga Làng Gió (by: 'stationmaster'; in worlds without the NPC line, by Bà
  // Lão Gió, and the ride counts as done). ride {line, to}: arrive by NPC train at that station of the line (its index);
  // train {op: 'assemble', cargo}: put together a train with a wagon (a chest); train {op: 'trip', n}: n loops of a player
  // train's timetable that carried goods.
  { id: 'main3', title: 'Chương 3: Hơi Và Sắt', giver: masterName(STATION.village), by: 'stationmaster', nation: 'dai_phong', needs: 'main2',
    intro: 'Bánh răng quay rồi, giờ tới hơi nước. Lên chuyến tàu của ta một lần cho biết ray chạy ra sao, rồi tự đặt ray, dựng ga, ghép một đoàn tàu chở hàng của riêng con. Khi tàu con chạy đều, hãy xuống Hẻm Đá Son: ở đó có một đầu tàu chết mà chưa chịu nằm yên.',
    steps: [S('ride', { line: 'line_lang_gio', to: 1, text: `Đi tàu từ ${STATION.village} tới ${STATION.town0} (mua vé ở Trưởng Ga, bấm chuột phải vào toa khi tàu đỗ)` }),
      S('place', { block: 'boiler', text: 'Dựng một Nồi Hơi' }), S('place', { block: 'steam_engine', text: 'Đặt một Máy Hơi Nước' }),
      S('craft', { item: 'rail_x', n: 64, text: 'Chế 64 Ray ở Bàn Thợ (thép thì ra lò luyện)' }),
      S('place', { block: 'station', n: 2, text: 'Đặt 2 Nhà Ga cạnh hai đầu đường ray của bạn' }),
      S('train', { op: 'assemble', cargo: true, text: 'Ghép một tàu chở hàng: Bộ Bánh Toa trên ray, Ghế Lái, Bảng Lịch Trình và một toa có rương (bấm phải vào Bộ Bánh Toa)' }),
      S('train', { op: 'trip', n: 3, text: 'Cho tàu tự chạy 3 chuyến chở hàng giữa hai ga (Cửa Bốc Dỡ cạnh rương ở mỗi ga, sửa lịch ở Bảng Lịch Trình)' }),
      S('craft', { item: 'coi_tau_ma', text: 'Chế Còi Tàu Ma (tấm thép, tấm đồng thau, than)' }),
      S('kill', { boss: 'dau_tau_ma', text: 'Hạ Đầu Tàu Ma ở Vòng Ray Cổ, Hẻm Đá Son: theo la bàn, cầm còi bấm phải ở bàn thờ, bẻ Ghi Bẫy khi nó hoá Hơi Ma' })],
    reward: { xu: 900, xp: 3000, items: [['phoi_thep', 4], ['travel_charm', 2]], rep: 10 }, next: 'main4' },
  // M7 (PROGRESSION §5, chương 4): Bà Lão Gió sends the player up. vehicle {op, kind, y, alt}: done by the vehicle system's
  // event { type: 'vehicle.' + op, kind, y } (y >= the step's y for 'altitude'), or by one of the alternatives that work
  // without vehicles: { have: item } carrying it, { sky: true } standing on a sky island (the Đá Dịch Chuyển route).
  // site: the tracker points at that generated site (a world without it gets the item from Bà Lão Gió instead).
  { id: 'main4', title: 'Chương 4: Lên Trời', giver: 'Bà Lão Gió', nation: 'dai_phong', needs: 'main3',
    intro: 'Tàu chạy dưới đất rồi, giờ gió muốn con lên cao. Trên đồng cỏ có một chiếc khí cầu rơi, lõi neo của nó còn thở. Sửa nó, lên các đảo trời, rồi hỏi Thành Chìm đường tới tổ của Phượng Bão. Con chim ấy giữ gió của cả vùng này trong móng.',
    steps: [S('have', { item: 'loi_neo_hong', n: 1, site: 'wreck_airship', text: 'Tìm Xác Khí Cầu (theo la bàn), mở rương trong khoang lấy Lõi Neo Hỏng' }),
      S('vehicle', { op: 'activated', kind: 'balloon', alt: [{ have: 'anchor_core' }], text: 'Dựng khí cầu: sửa Lõi Neo ở Bàn Thợ Cơ (tấm thép, tấm đồng thau) rồi lắp vào khí cầu và cho nó bay' }),
      S('vehicle', { op: 'altitude', y: 90, alt: [{ sky: true }], text: 'Bay lên một đảo trời (cao trên 90 m) bằng khí cầu, hoặc dùng Đá Dịch Chuyển dưới chân đảo (bấm phải vào đá)' }),
      S('kill', { sp: 'mob_skyray', n: 2, text: 'Hạ 2 Cá Đuối Trời lượn quanh đảo trời (chúng hiền tới khi bị đánh) để lấy vây' }),
      S('have', { item: 'ban_do_gio', n: 1, site: 'sunken_city', text: 'Lặn xuống Thành Chìm, lấy Bản Đồ Gió trong rương ở đền giữa thành (Đèn Đáy Biển chỉ lối)' }),
      S('craft', { item: 'tu_va_gio', text: 'Chế Tù Và Gió (Vây Cá Đuối Trời, Đá Mây, tấm thép)' }),
      S('kill', { boss: 'phuong_bao', text: 'Hạ Phượng Bão ở Đấu Trường Mây: lên đảo, cầm Tù Và Gió bấm phải ở bàn thờ; né dải gió kẻo bị thổi khỏi đảo, đánh khi nó đáp đất sau cú bổ nhào' })],
    reward: { xu: 1500, xp: 6000, items: [['travel_charm', 3], ['steel_plate', 8]], rep: 12 }, next: null },
];
export const mainDef = id => MAIN.find(q => q.id === id);

// ---- side quest templates ---------------------------------------------------------------------------------------
// ctx: { rng(), pick(list), town, other, day, fields, stones, items } ; make() returns null when the world state does not fit
const NAMES = { dai_phong: ['Bác Tư', 'Chị Mai', 'Ông Sáu', 'Cô Lan', 'Anh Thạch'], xich_thach: ['Bà Dara', 'Ông Khem', 'Chị Sena', 'Anh Bahir'], bac_tuyet: ['Bà Hild', 'Ông Torvan', 'Chị Ysa', 'Anh Brandt'], thuy_lien: ['Cô Hồng', 'Ông Ba Sông', 'Chị Út Nhỏ', 'Anh Tám Chèo'] };
const pos2 = (p, dx, dz) => [Math.round(p[0] + dx), Math.round(p[1]), Math.round(p[2] + dz)];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const ring = (ctx, lo, hi) => { const a = ctx.rng() * 6.283, d = lo + ctx.rng() * (hi - lo); return pos2(ctx.town.pos, Math.cos(a) * d, Math.sin(a) * d); };
const itemsOf = (ctx, list) => list.filter(k => ITEM[k] !== undefined);
const rep = (ctx, n) => ({ nation: ctx.town.nation, town: ctx.town.id, n });
const R = (ctx, { xu = 0, xp = 20, items = [], r = 2 }) => ({ xu: Math.round(xu), xp, items, rep: rep(ctx, r) });
const SPECIES_VI = { boar_moss: 'Lợn Rêu', wolf_ash: 'Sói Tro', mudling: 'Bùn Con', skull_crawler: 'Sọ Bò', spore_wraith: 'Bóng Bào Tử', rock_crab: 'Cua Đá' };

// each template: id, vi (name), weight, roles (jobs it suits; null: any), cooldown (game days per town), days (deadline), make(ctx)
export const TEMPLATES = [
  { id: 'fetch_goods', vi: 'Mang hàng về', weight: 5, roles: null, cooldown: 1, days: 3, make(ctx) {
    const k = ctx.pick(itemsOf(ctx, ['log', 'cobble', 'coal', 'raw_copper', 'clay', 'bamboo', 'sand', 'stick'])), n = 8 + Math.floor(ctx.rng() * 17);
    return { key: k, title: `Cần ${n} ${itemName(ITEM[k]).toLowerCase()}`, desc: `Kho của ${ctx.town.name} đang thiếu ${itemName(ITEM[k]).toLowerCase()}. Gom đủ ${n} rồi mang về cho tôi.`, steps: [S('have', { item: k, n, deliver: true })], reward: R(ctx, { xu: deliverPay(k, n), xp: 15 + n }) };
  } },
  { id: 'deliver_letter', vi: 'Đưa thư', weight: 4, roles: null, cooldown: 1, days: 3, make(ctx) {
    if (!ctx.other) return null; const d = dist(ctx.town.pos, ctx.other.pos);
    return { key: ctx.other.id, title: `Thư gửi ${ctx.other.name}`, desc: `Một lá thư cho người thân ở ${ctx.other.name}, cách chừng ${Math.round(d)} bước. Đừng làm ướt mực.`, give: [['thu_goi', 1]], consume: [['thu_goi', 1]], turnAt: ctx.other.pos, turnName: ctx.other.name,
      steps: [S('arrive', { at: ctx.other.pos, r: 14, text: `Mang thư tới ${ctx.other.name}` })], reward: R(ctx, { xu: 30 + d / 6, xp: 20 + Math.round(d / 15), items: [['torch', 4]] }), repOther: ctx.other };
  } },
  { id: 'hunt_pest', vi: 'Săn thú phá ruộng', weight: 4, roles: ['farmer'], cooldown: 1, days: 2, make(ctx) {
    if (!ctx.fields) return null; const sp = ctx.pick(['boar_moss', 'wolf_ash', 'mudling']), n = 3 + Math.floor(ctx.rng() * 3);
    return { key: sp, title: `${SPECIES_VI[sp]} phá ruộng`, desc: `${SPECIES_VI[sp]} đã giẫm nát ruộng ngoài bìa ${ctx.town.name}. Hạ ${n} con quanh vùng này.`, steps: [S('kill', { sp, n, at: ctx.town.pos, r: 150, text: `Hạ ${n} ${SPECIES_VI[sp]} gần ${ctx.town.name}` })], reward: R(ctx, { xu: 18 * n, xp: 20 + 6 * n, items: [['cooked_meat', 2]], r: 3 }) };
  } },
  { id: 'gather_crop', vi: 'Gặt lúa', weight: 4, roles: ['farmer'], cooldown: 1, days: 3, make(ctx) {
    if (!ctx.fields) return null; const n = 12 + Math.floor(ctx.rng() * 19);
    return { key: 'rice', title: `Cần ${n} hạt lúa`, desc: `Vụ này thiếu giống. Mang cho tôi ${n} hạt lúa, tôi trả công.`, steps: [S('have', { item: 'rice_grain', n, deliver: true })], reward: R(ctx, { xu: deliverPay('rice_grain', n), xp: 20 + n }) };
  } },
  { id: 'escort_trader', vi: 'Hộ tống thương nhân', weight: 3, roles: ['trader'], cooldown: 2, days: 3, make(ctx) {
    const a = ring(ctx, 70, 110), b = ring(ctx, 130, 190);
    return { key: 'escort' + Math.round(b[0]) + ',' + Math.round(b[2]), title: 'Hộ tống đoàn hàng', desc: 'Đoàn hàng ra bãi chợ phía ngoài. Đi trước dò đường, tới từng điểm hẹn.', turnAt: b, turnName: 'điểm hẹn cuối',
      steps: [S('arrive', { at: a, r: 10, text: 'Dò đường tới điểm hẹn thứ nhất' }), S('arrive', { at: b, r: 10, text: 'Tới điểm hẹn cuối' })], reward: R(ctx, { xu: 90, xp: 45, items: [['travel_charm', 1]], r: 4 }) };
  } },
  { id: 'repair_structure', vi: 'Sửa công trình', weight: 3, roles: ['builder', 'trader', 'farmer'], cooldown: 1, days: 3, make(ctx) {
    const at = ring(ctx, 18, 38), n = 6 + Math.floor(ctx.rng() * 7), blocks = ['planks', 'stone_brick', 'cobble'];
    return { key: 'repair' + Math.round(at[0]) + ',' + Math.round(at[2]), title: 'Vá lại cầu gãy', desc: `Lan can gần ${ctx.town.name} đã sập. Đặt ${n} khối ván, gạch đá hoặc đá cuội quanh chỗ hẹn.`, steps: [S('place', { blocks, n, at, r: 24, text: `Đặt ${n} khối quanh chỗ hẹn` })], reward: R(ctx, { xu: 4 * n + 20, xp: 25 + n, r: 3 }) };
  } },
  { id: 'find_lost_item', vi: 'Tìm đồ thất lạc', weight: 3, roles: null, cooldown: 1, days: 3, make(ctx) {
    const at = ring(ctx, 55, 110);
    return { key: 'lost' + Math.round(at[0]) + ',' + Math.round(at[2]), title: 'Tìm vật thất lạc', desc: `Tôi làm rơi vật gia truyền đâu đó phía ${Math.abs(at[0] - ctx.town.pos[0]) > Math.abs(at[2] - ctx.town.pos[2]) ? (at[0] > ctx.town.pos[0] ? 'đông' : 'tây') : (at[2] > ctx.town.pos[2] ? 'nam' : 'bắc')} ${ctx.town.name}. Tìm giúp tôi, có cột sáng ở chỗ nó rơi.`,
      spawn: { id: 'vat_that_lac', at, r: 4 }, steps: [S('have', { item: 'vat_that_lac', n: 1, deliver: true, mark: at, text: 'Tìm vật thất lạc (cột sáng cam)' })], reward: R(ctx, { xu: 70, xp: 45, items: [['rice_bowl', 2]], r: 3 }) };
  } },
  { id: 'smith_ore', vi: 'Quặng cho thợ rèn', weight: 4, roles: ['smith'], cooldown: 1, days: 3, make(ctx) {
    const k = ctx.pick(itemsOf(ctx, ['copper_ingot', 'iron_ingot', 'tin_ingot', 'raw_iron', 'raw_copper'])), n = 4 + Math.floor(ctx.rng() * 7);
    return { key: k, title: `Thợ rèn thiếu ${itemName(ITEM[k]).toLowerCase()}`, desc: `Lò rèn đã cạn ${itemName(ITEM[k]).toLowerCase()}. Mang ${n} cái tới, tôi không để cô/cậu về tay không.`, steps: [S('have', { item: k, n, deliver: true })], reward: R(ctx, { xu: deliverPay(k, n), xp: 20 + 3 * n, items: [['coal', 4]] }) };
  } },
  { id: 'clear_cave', vi: 'Dọn hang', weight: 3, roles: ['miner', 'guard', 'trader'], cooldown: 2, days: 3, make(ctx) {
    const at = ring(ctx, 90, 150), n = 4 + Math.floor(ctx.rng() * 3);
    return { key: 'cave' + Math.round(at[0]) + ',' + Math.round(at[2]), title: 'Dọn hang quái', desc: `Quái đã làm tổ trong hang cách ${ctx.town.name} chừng ${Math.round(dist(at, ctx.town.pos))} bước. Hạ ${n} con.`, steps: [S('kill', { hostile: true, n, at, r: 60, text: `Hạ ${n} quái quanh hang` })], reward: R(ctx, { xu: 22 * n, xp: 30 + 8 * n, items: [['torch', 6]], r: 4 }) };
  } },
  { id: 'feed_animals', vi: 'Cho thú ăn', weight: 3, roles: ['farmer'], cooldown: 1, days: 2, make(ctx) {
    const n = 3 + Math.floor(ctx.rng() * 3);
    return { key: 'feed', title: 'Cho thú ăn hộ', desc: `Tôi mắc việc đồng. Cho đàn gia súc quanh ${ctx.town.name} ăn ${n} lần (chuột phải vào thú với thức ăn nó thích).`, steps: [S('feed', { n })], reward: R(ctx, { xu: 10 * n, xp: 15 + 3 * n }) };
  } },
  { id: 'breed_animals', vi: 'Gây giống', weight: 2, roles: ['farmer'], cooldown: 2, days: 3, make(ctx) {
    return { key: 'breed', title: 'Gây thêm đàn', desc: 'Đàn nhà tôi thưa quá. Cho hai con trưởng thành cùng loài ăn món chúng thích để có thêm một con non.', steps: [S('breed', { n: 1 })], reward: R(ctx, { xu: 50, xp: 35, items: [['egg', 3]], r: 3 }) };
  } },
  { id: 'build_bench', vi: 'Dựng chỗ nghỉ', weight: 3, roles: ['builder', 'trader', 'cook'], cooldown: 2, days: 3, make(ctx) {
    const at = ring(ctx, 14, 40);
    return { key: 'bench' + Math.round(at[0]) + ',' + Math.round(at[2]), title: 'Dựng chỗ nghỉ chân', desc: `Khách bộ hành cần chỗ ngồi gần ${ctx.town.name}: đặt 2 ghế dài và 1 đèn lồng quanh chỗ hẹn.`, steps: [S('place', { block: 'bench', n: 2, at, r: 30, text: 'Đặt 2 ghế dài quanh chỗ hẹn' }), S('place', { block: 'lantern', n: 1, at, r: 30, text: 'Treo 1 đèn lồng' })], reward: R(ctx, { xu: 60, xp: 40, items: [['paper', 4]], r: 3 }) };
  } },
  { id: 'visit_landmark', vi: 'Tới mốc xa', weight: 3, roles: null, cooldown: 2, days: 4, make(ctx) {
    const L = (ctx.landmarks || []).find(l => dist(l.pos, ctx.town.pos) > 40); if (!L) return null;
    const steps = [S('arrive', { at: L.pos, r: 36, text: `Đi tới ${L.name}` })]; if (ctx.stones > 1) steps.push(S('stone', { n: 1, fresh: true }));
    return { key: 'lm' + L.name, title: `Vẽ đường tới ${L.name}`, desc: `Người lái buôn muốn biết đường tới ${L.name}. Đến tận nơi${ctx.stones > 1 ? ' và khắc ấn một Đá Dẫn Đường mới' : ''}, rồi về kể.`, steps, turnAt: ctx.town.pos, reward: R(ctx, { xu: 50 + dist(L.pos, ctx.town.pos) / 4, xp: 50, items: [['travel_charm', 1]], r: 4 }) };
  } },
  { id: 'trade_run', vi: 'Chuyến buôn', weight: 3, roles: ['trader'], cooldown: 2, days: 4, make(ctx) {
    if (!ctx.other) return null; const k = ctx.pick(itemsOf(ctx, ['lua', 'tra', 'do_gom', 'ca_muoi', 'long_thu', 'giay_dan', 'paper', 'copper_ingot'])), n = 3 + Math.floor(ctx.rng() * 3);
    return { key: k + '>' + ctx.other.id, title: `Chuyến buôn tới ${ctx.other.name}`, desc: `Mua ${n} ${itemName(ITEM[k]).toLowerCase()} ở chợ rồi giao cho người nhận ở ${ctx.other.name}. Nhận công theo giá hàng.`, turnAt: ctx.other.pos, turnName: ctx.other.name,
      steps: [S('buy', { item: k, n }), S('have', { item: k, n, deliver: true, mark: ctx.other.pos, text: `Giao ${n} ${itemName(ITEM[k]).toLowerCase()} ở ${ctx.other.name}` })], reward: R(ctx, { xu: deliverPay(k, n), xp: 40, r: 4 }), repOther: ctx.other };
  } },
  { id: 'cook_meal', vi: 'Bữa cơm đãi khách', weight: 3, roles: ['cook', 'farmer', 'trader'], cooldown: 1, days: 3, make(ctx) {
    const k = ctx.pick(itemsOf(ctx, ['cooked_meat', 'rice_bowl', 'cooked_fish'])), n = 3 + Math.floor(ctx.rng() * 4);
    return { key: k, title: `Cần ${n} ${itemName(ITEM[k]).toLowerCase()}`, desc: `Nhà có tiệc, mà bếp hết ${itemName(ITEM[k]).toLowerCase()}. Mang ${n} phần tới.`, steps: [S('have', { item: k, n, deliver: true })], reward: R(ctx, { xu: deliverPay(k, n), xp: 18 + 2 * n }) };
  } },
  { id: 'night_watch', vi: 'Canh đêm', weight: 3, roles: ['guard', 'trader', 'farmer'], cooldown: 1, days: 2, make(ctx) {
    const n = 3 + Math.floor(ctx.rng() * 3);
    return { key: 'watch', title: 'Canh đêm cho làng', desc: `Quái lảng vảng quanh ${ctx.town.name} lúc tối. Hạ ${n} con trong tầm mắt làng.`, steps: [S('kill', { hostile: true, n, at: ctx.town.pos, r: 130, text: `Hạ ${n} quái quanh ${ctx.town.name}` })], reward: R(ctx, { xu: 20 * n, xp: 25 + 7 * n, r: 4 }) };
  } },
];
export const TEMPLATE = Object.fromEntries(TEMPLATES.map(t => [t.id, t]));
export const giverName = (nation, rng) => { const l = NAMES[nation] || NAMES.dai_phong; return l[Math.floor(rng() * l.length)]; };
