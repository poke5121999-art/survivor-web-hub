// Standing story NPCs (M5-B2): Bà Lão Gió, the five job masters, one trader per station and the festival vendor. Unlike
// the villagers (npcs.js) they are fixed in place, invulnerable and never age: the server (story.js) puts each one on a
// real ground cell near its site once, the client (npcs-view.js) draws them like villagers with their own gear.
export const REACH = 6;                       // blocks: talking, trials, the shop and the daily quest all need this
export const FESTIVAL_EVERY = 8;              // game days (one game year): the last day of the year is the festival
export const FESTIVAL_FROM = 9, FESTIVAL_TO = 22;   // hours: stalls open, villagers gather on the plaza
export const festivalDay = days => { const d = Math.floor(days); return d > 0 && d % FESTIVAL_EVERY === FESTIVAL_EVERY - 1; };
export const festivalNow = days => festivalDay(days) && (days % 1) * 24 >= FESTIVAL_FROM && (days % 1) * 24 < FESTIVAL_TO;

// off: where to stand relative to the site's plaza (x, z in blocks); the server snaps it to the nearest free ground
export const WINDGRAN = { id: 'npc_windgran', name: 'Bà Lão Gió', job: 'windgran', role: 'windgran', kind: 'windgran', sex: 'f', age: 79, look: 5, nation: 'dai_phong', site: 'village', off: [-6, 3] };
export const MASTERS = [
  { id: 'npc_master_engineer', cls: 'tho_may', name: 'Thầy Bánh Răng', sex: 'm', age: 56, look: 0x1b9, off: [8, -6],
    hello: 'Máy không biết nói dối. Con dựng cho ta xem một cái chạy được, ta sẽ biết con là thợ hay là người hay mò.' },
  { id: 'npc_master_pilot', cls: 'hoa_tieu', name: 'Thầy Gió Ngược', sex: 'm', age: 49, look: 0x0d2, off: [10, 2],
    hello: 'Gió ngược mới dạy người ta lái. Xuôi chiều thì ai cũng bay được.' },
  { id: 'npc_master_gunner', cls: 'xa_thu', name: 'Thầy Ngắm Sao', sex: 'm', age: 52, look: 0x14a, off: [10, 9],
    hello: 'Nín thở, ngắm một vì sao, rồi mới bóp cò. Vội vàng là cách nhanh nhất để trượt.' },
  { id: 'npc_master_blade', cls: 'kiem_khach', name: 'Thầy Kiếm Tre', sex: 'm', age: 61, look: 0x0a3, off: [3, 12],
    hello: 'Tre uốn mà không gãy. Kiếm của ta dạy con điều đó, nếu con chịu im lặng nghe.' },
  { id: 'npc_master_mech', cls: 'co_su', name: 'Thầy Lõi Đỏ', sex: 'f', age: 47, look: 0x1c6, off: [-4, 11],
    hello: 'Lõi đỏ còn đang sáng là máy còn đang nghe lời. Ta dạy con cách giữ nó sáng.' },
].map(m => ({ ...m, job: 'master_' + m.cls, role: 'master', kind: 'master', nation: 'dai_phong', site: 'village' }));
// one trader per station (village, each Xích Thạch town, the clock tower stop): built from the towns the world has
export const traderOf = (site, nation, n) => ({ id: 'npc_trader_' + site.id, name: ['Thương nhân Gió', 'Thương nhân Cát', 'Thương nhân Đường Ray', 'Thương nhân Ốc Đảo'][n % 4], job: 'trader', role: 'trader', kind: 'trader', sex: n % 2 ? 'f' : 'm', age: 38 + n * 3, look: 0x2f1 + n * 37, nation, site: site.id, off: site.id === 'village' ? [-9, -2] : [7, -7] });
export const VENDOR = { id: 'npc_festival', name: 'Chủ Quầy Hội', job: 'trader', role: 'trader', kind: 'vendor', sex: 'f', age: 41, look: 0x2b5, nation: 'dai_phong', site: 'village', off: [6, 10] };
// label under the name (the client shows it instead of a villager's trade)
export const STORY_JOBS = {
  windgran: { vi: 'Người dẫn đường' },
  master_tho_may: { vi: 'Thầy Nghề · Thợ Máy' }, master_hoa_tieu: { vi: 'Thầy Nghề · Hoa Tiêu' }, master_xa_thu: { vi: 'Thầy Nghề · Xạ Thủ' },
  master_kiem_khach: { vi: 'Thầy Nghề · Kiếm Khách' }, master_co_su: { vi: 'Thầy Nghề · Cơ Sư' },
};
export const isStoryId = id => typeof id === 'string' && id.startsWith('npc_');

// UX-1.5: the wake-up scene of a new survival world (client/wake.js). Times in seconds; the lines are Bà Lão Gió's.
export const WAKE = {
  fade: 1.6, rise: 2.4, walkFrom: 9, stopAt: 1.9, walkSpeed: 2.2,
  lines: ['Dậy đi con. Gió đã thổi qua người con suốt đêm rồi.', 'Làng cần một đôi tay: nhặt gỗ, dựng bàn, đào đá, nhóm lửa, rồi dạy lũ quỷ trong Đền Bậc Thang biết sợ.', 'Việc cần làm hiện ở góc trên phải, đi theo mũi tên là tới. Đi nào.'],
  lineS: 4.2,
};
