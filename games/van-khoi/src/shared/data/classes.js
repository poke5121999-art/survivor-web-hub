// Classes, jobs, skills (M5-A). Pure data + small helpers shared by the server (src/server/classes.js), the client
// (src/client/skills.js) and the tests. Content follows docs/design/CLASSES.md; choices the doc leaves open are in
// docs/ASSUMPTIONS.md (A-31 and later).
//
// A skill is { id, cls, tier, branch, vi, en, type: 'C' (cast) | 'B' (passive), max, cost, cd, desc, spec | mods, req }
//   cost  : Năng (number) or 'K<n>' for n Khí (Đao Phong line)
//   cd    : cooldown in seconds
//   spec  : a primitive for the server { p: 'melee'|'proj'|'area'|'buff'|'dash'|'heal'|'shield'|'summon'|'util'|'wall', ... }
//           percentages are fractions of the weapon (1.6 = 160 %), ranges in metres, times in seconds
//   mods  : what a passive adds at max level; only the keys in APPLIED are used by the server today, the rest is
//           stored for the machine / vehicle / robot milestones (M6-M11)
//   req   : { id, lv } skill that must reach that level first (the third skill of a tier needs the second at 5)

export const LEVEL_CAP = 100;
export const TIER_LEVEL = [0, 1, 15, 35, 60, 90];          // level needed to be tier t (index 1..5)
export const TIER_CAP = [0, 15, 35, 60, 90, 100];          // highest level while in tier t (the next job change lifts it)
export const BAR_SLOTS = 8;                                // R G Z X C V H N (UX §3.7)
export const RE_PICK_MS = 30 * 60 * 1000;                  // UX.md §1: change class free in the first 30 minutes
export const APPLIED = new Set(['reduce', 'hpPct', 'dmg', 'crit', 'critDmg', 'pierce', 'regen', 'dmgPerMinion', 'doubleHit', 'drones',
  // M5 class/gear pass: machines, reach, x-ray, blasts, vehicles (hook: nothing drives yet), guns and crossbows, sword digging
  'machineSpeed', 'machineAura', 'machineSpeedBuff', 'machineBuild', 'reach', 'xray', 'blastResist', 'vehicleThrust', 'vehicleStable', 'vehicleMass', 'lift', 'vehicleHp', 'mountRate', 'turretSpin',
  'ceiling', 'vehicleShield', 'vehicleSpeed', 'spread', 'recoil', 'ammoCraft', 'reload', 'splinter', 'swordDig', 'khi', 'dmgPerKhi',
  // M6 tier 3: Ca Đêm (offline catch-up), Tay Gắp Đôi, Mắt Ưng, Giữ Cò, Phản Đòn, Hào Quang, Đứng Vững; droneDig / climb / reloadSpeed are hooks for drones and mounted weapons (M7-M10)
  'offlineMin', 'armStack', 'markBonus', 'holdFire', 'reflect', 'teamReduce', 'noKnock', 'droneDig', 'climb', 'reloadSpeed']);
export const need = L => Math.round(60 * Math.pow(L, 1.55));                 // PROGRESSION.md §1: XP from level L to L+1
export const resMax = L => 100 + 2 * L;                                       // CLASSES.md §1: Năng 100 + 2/level, 2 %/s back
export const lvFactor = (lv, max) => (max <= 1 ? 1 : 0.4 + 0.6 * (Math.max(1, lv) - 1) / (max - 1));   // A-32
export const STATS = ['luc', 'khe', 'tri', 'ben'];
export const STAT_VI = { luc: 'Lực', khe: 'Khéo', tri: 'Trí', ben: 'Bền' };
export const STAT_DESC = { luc: '+1 % sát thương cận chiến mỗi điểm', khe: '+1 % sát thương tầm xa, +0,3 % chí mạng', tri: '+1 % sức skill', ben: '+4 máu tối đa' };

// `en` is the short Vietnamese tag under a skill's name (kind of skill), not a translation
const C = (id, vi, max, cost, cd, desc, spec) => ({ id, vi, en: 'chủ động', type: 'C', max, cost, cd, desc, spec });
const B = (id, vi, max, desc, mods = {}) => ({ id, vi, en: 'nội tại', type: 'B', max, cost: 0, cd: 0, desc, mods });

// --- Thợ Máy (automation) -----------------------------------------------------------------------------------------
const THO_MAY = {
  1: [
    B('co_le_nhanh', 'Cờ Lê Nhanh', 10, 'Đặt/phá block máy móc nhanh hơn 50 %, tầm với +1 m.', { machineBuild: 0.5, reach: 1 }),
    C('bua_lap_rap', 'Búa Lắp Ráp', 10, 4, 0.8, 'Cận chiến 160 % vũ khí, 25 % làm choáng 1 s.', { p: 'melee', pct: 1.6, range: 3.2, arc: 100, stunChance: 0.25, stun: 1, kb: 0.8, fx: 'hammer' }),
    B('banh_rang_than', 'Bánh Răng Thần', 5, 'Máy trong 8 m quanh mình +15 % tốc độ.', { machineAura: 0.15 }),
  ],
  '2a': [
    B('nhip_day_chuyen', 'Nhịp Dây Chuyền', 10, 'Máy mình đặt +20 % tốc độ, −15 % sức ăn.', { machineSpeed: 0.2 }),
    B('kinh_soi_may', 'Kính Soi Máy', 1, 'Thấy tải/sức mạng xuyên tường trong 32 m.', { xray: 32 }),
    C('cu_nen_don_bay', 'Cú Nện Đòn Bẩy', 20, 10, 4, 'Sóng chấn 3 m, 240 % vũ khí, hất bay.', { p: 'area', at: 'self', r: 3, pct: 2.4, kb: 3, fx: 'quake' }),
  ],
  '3a': [
    B('ca_dem', 'Ca Đêm', 10, 'Máy trong chunk mình đứng chạy tiếp khi mình offline 30 phút (bù thời gian ×1,5).', { offlineMin: 30 }),
    B('tay_gap_doi', 'Tay Gắp Đôi', 5, 'Tay Gắp mình đặt gắp 2 vật/lần.', { armStack: 2 }),
    C('lo_chay_do', 'Lò Cháy Đỏ', 10, 30, 90, 'Máy trong 12 m ×2 tốc độ trong 30 s (máy móc mở ở M6+, hiệu ứng hiện ngay).', { p: 'util', dur: 30, r: 12, mods: { machineSpeedBuff: 1 }, fx: 'heat' }),
  ],
  '4a': [
    B('toi_uu_toan_phan', 'Tối Ưu Toàn Phần', 20, '+40 % sản lượng phụ (bột ×2 → ×2,4).', { machineOutput: 0.4 }),
    C('ban_ve_song', 'Bản Vẽ Sống', 10, 0, 20, 'Dán bản vẽ 16×16×16 đã lưu, tốn vật liệu, dựng tự động 64 block/s.', { p: 'util', dur: 5, mods: { blueprintBuild: 64 }, fx: 'rune' }),
    C('bua_troi', 'Búa Trời', 20, 40, 12, 'Búa rơi 5 m, 900 % vũ khí.', { p: 'area', at: 'aim', aimRange: 16, r: 5, pct: 9, kb: 2, fx: 'quake' }),
  ],
  '2b': [
    C('u_no', 'Ụ Nỏ', 20, 20, 3, 'Đặt ụ nỏ tồn tại 60 s, tối đa 2; mỗi phát 100 % vũ khí, 3 phát/s (từ kỷ 5 thành ụ súng).', { p: 'summon', kind: 'turret', at: 'aim', aimRange: 6, pct: 1, rate: 0.33, range: 14, dur: 60, max: 2, fx: 'turret' }),
    C('tuong_nhanh', 'Tường Nhanh', 10, 15, 8, 'Dựng tường 5×3 đá trong 0,5 s, tự rã sau 30 s.', { p: 'wall', w: 5, h: 3, ahead: 2.5, life: 30, fx: 'wall' }),
    B('gia_co', 'Gia Cố', 10, 'Block mình đặt chịu nổ +100 %.', { blastResist: 1 }),
  ],
  '3b': [
    C('u_phao_lua', 'Ụ Pháo Lửa', 20, 25, 6, 'Ụ phun lửa 6 m, 60/giây + cháy; tối đa 2, 45 s.', { p: 'summon', kind: 'turret', at: 'aim', aimRange: 6, pct: 0.6, rate: 0.2, range: 6, dur: 45, max: 2, burn: 0.4, burnDur: 3, fx: 'flame' }),
    C('min_banh_rang', 'Mìn Bánh Răng', 10, 15, 3, 'Đặt mìn 4 m, 500 % vũ khí; tối đa 5.', { p: 'summon', kind: 'mine', at: 'aim', aimRange: 5, pct: 5, r: 4, dur: 90, max: 5, fx: 'mine' }),
    C('sua_nong', 'Sửa Nóng', 10, 20, 15, 'Hồi 50 % máu ụ/phương tiện trong 6 m (với bản thân: 25 % máu).', { p: 'heal', pct: 0.25, fixR: 6, fixLife: 15, fx: 'repair' }),
  ],
  '4b': [
    C('phao_dai_di_dong', 'Pháo Đài Di Động', 20, 50, 30, 'Ụ pháo lớn, 300 % vũ khí mỗi phát, tối đa 1, 120 s.', { p: 'summon', kind: 'turret', at: 'aim', aimRange: 8, pct: 3, rate: 1, range: 24, dur: 120, max: 1, fx: 'cannon' }),
    C('luoi_dien', 'Lưới Điện', 10, 30, 20, 'Vùng 10 m làm chậm và gây 40/giây; 15 s.', { p: 'area', at: 'aim', aimRange: 14, r: 10, pct: 0, zone: { dur: 15, pctPerSec: 0.4 }, fx: 'arc' }),
    B('y_chi_thanh', 'Ý Chí Thành', 20, 'Ụ của mình +60 % máu và sát thương.', { turretDmg: 0.6 }),
  ],
  5: [
    C('co_may_vinh_cuu', 'Cỗ Máy Vĩnh Cửu', 10, 60, 120, '20 s: máy và ụ trong 20 m không tốn sức/đạn, ×2 tốc; +40 % sát thương.', { p: 'buff', dur: 20, mods: { dmg: 0.4, machineSpeedBuff: 1 }, fx: 'heat' }),
    B('troi_sinh_xuong', 'Trời Sinh Xưởng', 10, 'Công thức máy tốn ít hơn 25 % nguyên liệu.', { recipeCost: -0.25 }),
    C('banh_rang_nghin_nam', 'Bánh Răng Nghìn Năm', 10, 50, 30, 'Vòng bánh răng quay quanh 6 m, 400 %/giây, 12 s.', { p: 'summon', kind: 'orbit', follow: true, r: 6, pct: 2, rate: 0.5, dur: 12, max: 1, fx: 'orbit' }),
  ],
};

// --- Hoa Tiêu (vehicles) --------------------------------------------------------------------------------------------
const HOA_TIEU = {
  1: [
    B('tay_lai_lua', 'Tay Lái Lụa', 10, 'Phương tiện mình lái: +20 % lực đẩy, +20 % ổn định.', { vehicleThrust: 0.2, vehicleStable: 0.2 }),
    C('nhay_du', 'Nhảy Dù', 1, 0, 10, 'Rơi chậm khi nhảy khỏi phương tiện: 6 s không nhận sát thương rơi.', { p: 'buff', dur: 6, mods: { noFall: 1 }, fx: 'wind' }),
    C('co_le_duong_dai', 'Cờ Lê Đường Dài', 10, 15, 20, 'Sửa 30 % máu phương tiện (với bản thân: hồi 30 % máu).', { p: 'heal', pct: 0.3, fx: 'repair' }),
  ],
  '2a': [
    C('lao_toi', 'Lao Tới', 20, 12, 10, 'Vọt tốc về phía ngắm; va chạm 600 % vũ khí trong 4 m, không hỏng phương tiện.', { p: 'dash', dist: 10, pct: 6, width: 2, fx: 'surge' }),
    B('than_nhe', 'Thân Nhẹ', 10, 'Phương tiện mình lái −25 % khối lượng hiệu dụng (bay thì thêm +15 % lực nâng).', { vehicleMass: -0.25, lift: 0.15 }),
    B('no_gan_xe', 'Nỏ Gắn Xe', 10, 'Vũ khí gắn trên phương tiện mình lái +30 % nhịp bắn.', { mountRate: 0.3 }),
  ],
  '3a': [
    C('phao_sang', 'Pháo Sáng', 10, 15, 20, 'Thả 3 pháo sáng làm lệch đòn nhắm của boss: giảm 30 % sát thương nhận 6 s.', { p: 'buff', dur: 6, mods: { reduce: 0.3 }, fx: 'flare' }),
    C('vong_luon', 'Vòng Lượn', 5, 10, 8, 'Lộn vòng né mọi sát thương 1 s.', { p: 'buff', dur: 1, mods: { invuln: 1 }, fx: 'wind' }),
    B('mat_ung', 'Mắt Ưng', 10, 'Đánh dấu mục tiêu 100 m, +25 % sát thương lên nó.', { markBonus: 0.25, crit: 5 }),
  ],
  '4a': [
    C('bao_canh', 'Bão Cánh', 20, 40, 25, 'Luồng gió sau đuôi 30 m, 300 %/giây: quét một đường dài 30 m, 300 % vũ khí, xuyên mục tiêu.', { p: 'proj', pct: 3, range: 30, pierce: 99, width: 1.6, ignoreBlocks: true, fx: 'gale' }),
    B('thang_luc', 'Thăng Lực', 20, 'Lực nâng phương tiện +40 %, trần bay +30 m.', { lift: 0.4, ceiling: 30 }),
    B('doi_hinh', 'Đội Hình', 10, 'Phương tiện bay của đồng đội trong 40 m +15 % tốc.', { teamSpeed: 0.15 }),
  ],
  '2b': [
    C('dam_mui', 'Đâm Mũi', 20, 12, 10, 'Húc về phía ngắm: 500 % vũ khí theo tốc độ, không hỏng phương tiện.', { p: 'dash', dist: 8, pct: 5, width: 2, fx: 'surge' }),
    B('vo_day', 'Vỏ Dày', 10, 'Phương tiện mặt đất/nước +40 % máu.', { vehicleHp: 0.4 }),
    B('thap_nhanh', 'Tháp Nhanh', 10, 'Bệ xoay quay nhanh +50 %.', { turretSpin: 0.5 }),
  ],
  '3b': [
    C('nap_lien_hoan', 'Nạp Liên Hoàn', 10, 20, 30, '5 s mọi vũ khí gắn phương tiện nạp ×3 nhanh; +30 % sát thương trong lúc đó.', { p: 'buff', dur: 5, mods: { dmg: 0.3, reloadSpeed: 3 }, fx: 'rune' }),
    B('xich_bam', 'Xích Bám', 10, 'Bánh xích/xe leo dốc 60°, không trượt.', { climb: 60 }),
    C('khoi_mu', 'Khói Mù', 5, 15, 25, 'Màn khói 12 m, quái mất mục tiêu.', { p: 'area', at: 'self', r: 12, pct: 0, calm: true, fx: 'smoke' }),
  ],
  '4b': [
    C('menh_lenh_toan_ham', 'Mệnh Lệnh Toàn Hạm', 20, 50, 40, '8 s: các ụ đồng minh bắn vào điểm mình đang ngắm (ụ là đồng minh, xem A-11).', { p: 'area', at: 'aim', aimRange: 40, r: 6, pct: 0, zone: { dur: 8, pctPerSec: 2.5 }, fx: 'barrage' }),
    B('giap_phan_ung', 'Giáp Phản Ứng', 10, 'Phát đạn đầu tiên mỗi 10 s vào phương tiện bị vô hiệu.', { vehicleShield: 1 }),
    C('tha_neo_sat', 'Thả Neo Sắt', 10, 25, 30, 'Phương tiện đứng chết, +60 % sát thương pháo, 10 s.', { p: 'buff', dur: 10, mods: { dmg: 0.6 }, fx: 'rune' }),
  ],
  5: [
    C('van_dam', 'Vạn Dặm', 10, 50, 90, '15 s: mọi phương tiện của đội ×1,5 tốc, không tốn nhiên liệu.', { p: 'buff', dur: 15, mods: { vehicleSpeed: 0.5 }, fx: 'wind' }),
    B('linh_hon_co_may', 'Linh Hồn Cỗ Máy', 10, 'Phương tiện mình lái tự hồi 1 %/s (và bản thân hồi 1 %/s).', { regen: 0.01 }),
    C('mua_thep', 'Mưa Thép', 10, 60, 60, 'Gọi 12 đạn pháo xuống vùng 10 m, 800 % mỗi đạn.', { p: 'summon', kind: 'rain', at: 'aim', aimRange: 40, r: 10, n: 12, pct: 8, dur: 3, hitR: 2.6, fx: 'shell' }),
  ],
};

// --- Xạ Thủ (guns) ------------------------------------------------------------------------------------------------
const XA_THU = {
  1: [
    B('tay_vung', 'Tay Vững', 10, '−30 % tản đạn, −20 % giật.', { spread: -0.3, recoil: -0.2 }),
    C('lan_ne', 'Lăn Né', 5, 8, 3, 'Lăn 4 m, bất tử 0,3 s.', { p: 'dash', dist: 4, pct: 0, iframes: 0.3, fx: 'roll' }),
    B('dan_tu_che', 'Đạn Tự Chế', 10, 'Chế đạn được ×1,5.', { ammoCraft: 0.5 }),
  ],
  '2a': [
    B('nap_chop', 'Nạp Chớp', 10, 'Nạp tên/đạn nhanh +40 %.', { reload: 0.4 }),
    C('hai_tay', 'Hai Tay', 20, 20, 20, '6 s cầm hai vũ khí tầm xa một tay, ×2 nhịp (nỏ tay ở kỷ 2): +50 % sát thương skill.', { p: 'buff', dur: 6, mods: { dmg: 0.5, rate: 1 }, fx: 'rune' }),   // rate: a pistol in each hand fires twice as often (M8, shared/guns.js)
    B('mui_vo', 'Mũi Vỡ', 10, '20 % phát trúng vỡ thành mảnh hình nón 3 m phía sau mục tiêu.', { splinter: 0.2, dmg: 0.05 }),
  ],
  '3a': [
    C('binh_hoi_no', 'Bình Hơi Nổ', 20, 20, 8, 'Ném bình hơi nổ 4 m, 450 % vũ khí; từ kỷ 5 thành lựu đạn thật.', { p: 'area', at: 'aim', aimRange: 18, r: 4, pct: 4.5, kb: 2, frags: 6, fragPct: 0.5, fx: 'blast' }),
    B('giu_co', 'Giữ Cò', 10, 'Bắn liên tục +3 % sát thương mỗi phát (tối đa +30 %).', { holdFire: 0.3 }),
    B('thuoc_no_kheo', 'Thuốc Nổ Khéo', 5, 'Mình miễn sát thương nổ của chính mình.', { selfBlast: 1 }),
  ],
  '4a': [
    C('mua_dan', 'Mưa Đạn', 20, 50, 30, '4 s xoáy 360°, 12 phát/s, 120 % mỗi phát (tổng 1 440 %/s quanh mình trong 10 m).', { p: 'summon', kind: 'orbit', follow: true, r: 10, pct: 7.2, rate: 0.5, dur: 4, max: 1, fx: 'storm' }),
    B('dan_chay', 'Đạn Cháy', 10, 'Đạn gây cháy 40/giây 3 s.', { burn: 0.4 }),
    B('khong_ngung', 'Không Ngừng', 20, '30 % không tốn đạn.', { freeAmmo: 0.3 }),
  ],
  '2b': [
    C('nin_tho', 'Nín Thở', 10, 0, 6, 'Ngắm 2 s: kính không rung, phát sau +80 %.', { p: 'buff', dur: 4, mods: { nextDmg: 0.8 }, fx: 'focus' }),
    B('xuyen_thau', 'Xuyên Thấu', 10, 'Tên nỏ và đạn súng trường xuyên 2 mục tiêu và 1 block lá/gỗ.', { pierce: 1 }),
    C('nguy_trang', 'Ngụy Trang', 5, 10, 15, 'Đứng yên 2 s thì quái mất dấu: làm quái quanh 10 m quên mình.', { p: 'area', at: 'self', r: 10, pct: 0, calm: true, fx: 'smoke' }),
  ],
  '3b': [
    B('diem_yeu', 'Điểm Yếu', 10, 'Trúng đầu/điểm yếu ×2,5 (gốc ×2): +50 % sát thương chí mạng.', { critDmg: 0.5 }),
    C('dan_danh_dau', 'Đạn Đánh Dấu', 10, 15, 10, 'Mục tiêu trúng hiện xuyên tường 20 s, +20 % sát thương lên nó.', { p: 'proj', pct: 1.5, range: 60, pierce: 0, mark: { dur: 20, bonus: 0.2 }, fx: 'bolt' }),
    C('bay_day', 'Bẫy Dây', 10, 15, 12, 'Bẫy trói 3 s.', { p: 'area', at: 'aim', aimRange: 20, r: 3, pct: 0.5, stun: 3, fx: 'snare' }),
  ],
  '4b': [
    C('phat_cuoi', 'Phát Cuối', 20, 60, 45, 'Một phát 3 000 % vũ khí, xuyên mọi thứ trên 200 m.', { p: 'proj', pct: 30, range: 200, pierce: 99, width: 1, ignoreBlocks: true, fx: 'beam' }),
    B('tam_xa', 'Tầm Xa', 10, '+4 % sát thương mỗi 10 m khoảng cách (tối đa +40 %).', { dmg: 0.1 }),
    B('lanh_lung', 'Lạnh Lùng', 20, 'Chí mạng +20 %, sát thương chí mạng +40 %.', { crit: 20, critDmg: 0.4 }),
  ],
  5: [
    C('mua_kim_quang', 'Mưa Kim Quang', 10, 60, 60, 'Gọi 30 tia sáng xuống vùng 12 m, 500 % mỗi tia.', { p: 'summon', kind: 'rain', at: 'aim', aimRange: 40, r: 12, n: 30, pct: 5, dur: 5, hitR: 2, fx: 'ray' }),
    C('phat_xuyen_ky', 'Phát Xuyên Kỷ', 10, 50, 40, '3 phát bay thẳng theo tâm ngắm, xuyên mọi block và mục tiêu trên 120 m, 1 500 % mỗi phát (không dẫn đường).', { p: 'proj', pct: 15, range: 120, pierce: 99, n: 3, width: 1, ignoreBlocks: true, fx: 'beam' }),
    B('tay_khong_run', 'Tay Không Run', 10, 'Không giật, không tản khi ngắm.', { spread: -1, recoil: -1 }),
  ],
};

// --- Kiếm Khách (melee) -------------------------------------------------------------------------------------------
const KIEM_KHACH = {
  1: [
    C('chem_ba_nhat', 'Chém Ba Nhát', 10, 0, 0.45, 'Chuỗi 3 đòn 120/140/200 % vũ khí (bấm nối trong 1,5 s).', { p: 'melee', combo: [1.2, 1.4, 2], range: 3.4, arc: 110, kb: 0.6, fx: 'slash' }),
    C('luot_chem', 'Lướt Chém', 10, 10, 4, 'Lướt 6 m, 220 % vũ khí.', { p: 'dash', dist: 6, pct: 2.2, width: 1.8, fx: 'surge' }),
    B('da_thep', 'Da Thép', 10, 'Giảm 15 % sát thương nhận.', { reduce: 0.15 }),
  ],
  '2a': [
    B('khi_chuoi', 'Khí Chuỗi', 10, 'Mỗi đòn trúng +1 Khí (tối đa 5), mỗi Khí +6 % sát thương.', { khi: 1, dmgPerKhi: 0.06 }),
    C('xoay_kiem', 'Xoáy Kiếm', 20, 'K2', 1, 'Xoay 3 m, 4 lần 180 % vũ khí; tốn 2 Khí.', { p: 'area', at: 'self', r: 3, pct: 7.2, kb: 1.5, fx: 'whirl' }),
    B('luc_pha', 'Lực Phá', 10, 'Đào bằng kiếm nhanh như cuốc cùng bậc.', { swordDig: 1 }),
  ],
  '3a': [
    C('van_kiem', 'Vạn Kiếm', 20, 'K3', 1.5, 'Đâm 8 nhát trước mặt, 150 % mỗi nhát; tốn 3 Khí.', { p: 'melee', pct: 1.5, hits: 8, range: 4.2, arc: 50, kb: 0.3, fx: 'thrust' }),
    B('phan_don', 'Phản Đòn', 10, '20 % phản 100 % sát thương cận chiến nhận.', { reflect: 0.2 }),
    C('buoc_gio', 'Bước Gió', 5, 8, 1, 'Nhảy vọt lên và tiến theo hướng ngắm.', { p: 'dash', dist: 5, up: 3, pct: 0, fx: 'wind' }),
  ],
  '4a': [
    C('tram_gio', 'Trảm Gió', 20, 'K5', 3, 'Sóng kiếm 20 m, 1 200 % vũ khí; tốn 5 Khí.', { p: 'proj', pct: 12, range: 20, pierce: 99, width: 2.4, ignoreBlocks: true, fx: 'wave' }),
    C('cuong_no', 'Cuồng Nộ', 10, 30, 90, '20 s +40 % sát thương, +20 % tốc.', { p: 'buff', dur: 20, mods: { dmg: 0.4, speed: 0.2 }, fx: 'rage' }),
    B('chem_goc', 'Chém Gốc', 20, '+60 % sát thương lên boss và cỗ máy.', { dmgBoss: 0.6 }),
  ],
  '2b': [
    C('gio_khien', 'Giơ Khiên', 10, 5, 1, 'Giữ khiên chặn 80 % sát thương phía trước trong 4 s.', { p: 'buff', dur: 4, mods: { reduce: 0.8 }, fx: 'guard' }),
    C('khieu_khich', 'Khiêu Khích', 10, 10, 15, 'Quái 12 m nhắm vào mình 6 s.', { p: 'area', at: 'self', r: 12, pct: 0, taunt: 6, fx: 'taunt' }),
    B('than_da', 'Thân Đá', 10, '+30 % máu tối đa.', { hpPct: 0.3 }),
  ],
  '3b': [
    C('dap_khien', 'Đập Khiên', 20, 15, 6, '350 % vũ khí, choáng 2 s, đẩy lùi.', { p: 'melee', pct: 3.5, range: 3, arc: 100, stun: 2, kb: 3, fx: 'bash' }),
    B('hao_quang_bao_ho', 'Hào Quang Bảo Hộ', 10, 'Đồng đội 10 m giảm 15 % sát thương.', { teamReduce: 0.15 }),
    B('dung_vung', 'Đứng Vững', 5, 'Không bị hất, không bị đẩy.', { noKnock: 1 }),
  ],
  '4b': [
    C('vom_thoi_gian', 'Vòm Thời Gian', 20, 40, 60, 'Vòm 6 m 6 s chặn đạn từ ngoài: giảm 90 % sát thương nhận.', { p: 'buff', dur: 6, mods: { reduce: 0.9 }, fx: 'dome' }),
    C('bua_phan_quyet', 'Búa Phán Quyết', 20, 40, 15, 'Đập đất 8 m, 900 % vũ khí, nâng block thành tường.', { p: 'area', at: 'self', r: 8, pct: 9, kb: 3, fx: 'quake' }),
    B('bat_khuat', 'Bất Khuất', 10, 'Một lần mỗi 5 phút: đòn chí tử để lại 1 máu, bất tử 2 s.', { lastStand: 1 }),
  ],
  5: [
    C('kiem_troi_giang', 'Kiếm Trời Giáng', 10, 60, 60, '6 thanh kiếm rơi vùng 10 m, 1 000 % mỗi thanh.', { p: 'summon', kind: 'rain', at: 'aim', aimRange: 30, r: 10, n: 6, pct: 10, dur: 2, hitR: 2.6, fx: 'sword' }),
    B('than_kiem_nhat', 'Thân Kiếm Nhất', 10, 'Đòn cận chiến 25 % đánh hai lần.', { doubleHit: 0.25 }),
    C('hon_khien', 'Hồn Khiên', 10, 50, 90, 'Lá chắn 30 % máu tối đa trong 10 s (cả đội 30 m khi có đồng đội).', { p: 'shield', pct: 0.3, dur: 10, fx: 'guard' }),
  ],
};

// --- Cơ Sư (robots) -------------------------------------------------------------------------------------------------
const CO_SU = {
  1: [
    C('ban_nho', 'Bạn Nhỏ', 10, 10, 5, 'Gọi robot nhỏ theo sau, bắn 100 % vũ khí mỗi phát, 2 phát/s; tồn tại 5 phút.', { p: 'summon', kind: 'minion', follow: true, pct: 1, rate: 0.5, range: 12, dur: 300, max: 1, fx: 'minion' }),
    B('ngon_tay_lenh', 'Ngón Tay Lệnh', 5, 'Bảng Lệnh có thêm 2 dòng lệnh.', { cmdLines: 2 }),
    C('sua_tay', 'Sửa Tay', 10, 15, 10, 'Hồi 40 % máu robot/mech gần (với bản thân: 20 % máu).', { p: 'heal', pct: 0.2, fx: 'repair' }),
  ],
  '2a': [
    B('them_drone', 'Thêm Drone', 10, 'Điều khiển cùng lúc +2 drone (tối đa 6): robot/drone triệu hồi tối đa +2.', { drones: 2 }),
    C('lenh_tap_kich', 'Lệnh Tập Kích', 20, 20, 10, 'Mọi drone lao vào mục tiêu nhắm, 200 % mỗi drone (tối thiểu 1 đòn).', { p: 'area', at: 'aim', aimRange: 30, r: 4, pct: 2, perMinion: true, fx: 'swarm' }),
    B('pin_ben', 'Pin Bền', 10, 'Drone chạy lâu +60 %.', { droneLife: 0.6 }),
  ],
  '3a': [
    C('dan_ong', 'Đàn Ong', 20, 40, 30, 'Gọi 8 drone ong 15 s, mỗi con 60 % vũ khí mỗi phát.', { p: 'summon', kind: 'minion', follow: true, n: 8, pct: 0.6, rate: 0.5, range: 14, dur: 15, max: 8, fx: 'bees' }),
    B('tho_mo_cham', 'Thợ Mỏ Chăm', 10, 'Drone đào nhanh +50 %, tự về rương khi đầy.', { droneDig: 0.5 }),
    C('luoi_bao_ve', 'Lưới Bảo Vệ', 10, 25, 25, 'Drone tạo vòng chắn 40 % sát thương cho mình 8 s.', { p: 'buff', dur: 8, mods: { reduce: 0.4 }, fx: 'guard' }),
  ],
  '4a': [
    C('to_me', 'Tổ Mẹ', 20, 50, 40, 'Đặt tổ sinh drone, tối đa 12, 60 s: 4 drone ban đầu, mỗi con 80 % vũ khí.', { p: 'summon', kind: 'minion', follow: true, n: 4, pct: 0.8, rate: 0.5, range: 16, dur: 60, max: 12, fx: 'nest' }),
    B('tam_tri_bay', 'Tâm Trí Bầy', 10, 'Mỗi drone sống +3 % sát thương của cả bầy.', { dmgPerMinion: 0.03 }),
    C('tu_huy_day_chuyen', 'Tự Huỷ Dây Chuyền', 10, 40, 40, 'Drone nổ lần lượt, 600 % mỗi con (tiêu hao drone).', { p: 'area', at: 'self', r: 10, pct: 6, perMinion: true, consume: true, fx: 'blast' }),
  ],
  '2b': [
    B('khung_ben', 'Khung Bền', 10, 'Khung Cót / mech mình lái +30 % máu, +20 % tốc.', { mechHp: 0.3, mechSpeed: 0.2 }),
    C('dam_cot', 'Đấm Cót', 20, 15, 5, 'Đấm 700 % vũ khí, phá block 2 m (khi lái Khung Cót hoặc mech).', { p: 'melee', pct: 7, range: 3.6, arc: 90, kb: 2.5, fx: 'punch' }),
    B('khop_nhanh', 'Khớp Nhanh', 10, 'Khớp Xoay/Piston của mình nhanh +50 %.', { jointSpeed: 0.5 }),
  ],
  '3b': [
    C('bat_hoi', 'Bật Hơi', 10, 20, 8, 'Khung/mech bật cao 12 m bằng hơi (kỷ 3), từ kỷ 6 thành bay 8 s.', { p: 'dash', dist: 3, up: 12, pct: 0, fx: 'steam' }),
    C('no_vai', 'Nỏ Vai', 20, 30, 10, '8 mũi nỏ hơi bắn thẳng theo tâm ngắm, 300 % mỗi mũi (từ kỷ 5 thành tên lửa bay thẳng).', { p: 'proj', pct: 3, range: 40, pierce: 0, n: 8, spread: 7, width: 0.8, fx: 'bolt' }),
    B('lo_phan_ung', 'Lò Phản Ứng', 10, 'Mech hồi Năng 5/s (bản thân: +2 Năng/s).', { resRegen: 2 }),
  ],
  '4b': [
    C('che_do_titan', 'Chế Độ Titan', 20, 60, 90, 'Mech cao gấp 1,5, +50 % sát thương 20 s.', { p: 'buff', dur: 20, mods: { dmg: 0.5 }, fx: 'rage' }),
    C('phao_nguc', 'Pháo Ngực', 20, 50, 20, 'Tia 30 m, 1 500 % vũ khí.', { p: 'proj', pct: 15, range: 30, pierce: 99, width: 1.4, ignoreBlocks: true, fx: 'beam' }),
    B('giap_thich_ung', 'Giáp Thích Ứng', 10, 'Mech giảm 30 % loại sát thương vừa nhận nhiều nhất.', { mechAdapt: 0.3 }),
  ],
  5: [
    C('quan_doan_thep', 'Quân Đoàn Thép', 10, 60, 90, 'Mọi robot/drone/mech của đội ×2 sát thương 15 s (mình +100 %).', { p: 'buff', dur: 15, mods: { dmg: 1 }, fx: 'rage' }),
    B('y_thuc_co_may', 'Ý Thức Cỗ Máy', 10, 'Bảng Lệnh có thêm lệnh điều kiện phức và biến.', { cmdConditions: 1 }),
    B('loi_doi', 'Lõi Đôi', 10, 'Lái mech và điều khiển 3 drone cùng lúc.', { drones: 3 }),
  ],
};

// Ấn Kỷ chung (CLASSES.md §7): available to every class from tier 5
const SEALS = [
  C('bung_tinh', 'Ấn Bừng Tỉnh', 1, 40, 180, '+20 % mọi chỉ số 30 s.', { p: 'buff', dur: 30, mods: { dmg: 0.2, speed: 0.2, reduce: 0.2 }, fx: 'rage' }),
  C('buoc_dong_ho', 'Ấn Bước Đồng Hồ', 1, 30, 300, 'Dịch chuyển về trạm đã mở (nối với Đá Dẫn Đường ở M5-B).', { p: 'util', dur: 1, mods: {}, fx: 'rune' }),
  C('ngung_khac', 'Ấn Ngưng Khắc', 1, 40, 120, 'Đóng băng quái 10 m trong 3 s.', { p: 'area', at: 'self', r: 10, pct: 0, stun: 3, fx: 'freeze' }),
  C('khien_ky_nguyen', 'Ấn Khiên Kỷ Nguyên', 1, 30, 90, 'Miễn sát thương 2 s.', { p: 'buff', dur: 2, mods: { invuln: 1 }, fx: 'dome' }),
];

const BR = { a: 'a', b: 'b' };
const job = vi => ({ vi, en: '' });   // en: the tier/branch tag in Vietnamese, filled in below
export const CLASSES = {
  tho_may: {
    id: 'tho_may', vi: 'Thợ Máy', pillar: 'tự động hoá', color: '#d9a441', icon: '⚙', weapon: 'cle_tho_may',
    blurb: ['Dựng máy, băng chuyền và dây chuyền chạy suốt đêm', 'Đặt ụ nỏ, mìn và dựng tường để giữ làng', 'Cú búa nặng khi quái tới sát'],
    branches: { a: 'Xưởng', b: 'Lũy' }, auto: { luc: 2, khe: 0, tri: 2, ben: 1 },
    jobs: { 1: job('Thợ Máy'), '2a': job('Kỹ Sư Xưởng'), '3a': job('Quản Đốc'), '4a': job('Tổng Công Trình'),
      '2b': job('Thợ Lũy'), '3b': job('Kỹ Sư Thành Lũy'), '4b': job('Đại Tướng Lũy'), 5: job('Thiên Công') },
    skills: THO_MAY,
  },
  hoa_tieu: {
    id: 'hoa_tieu', vi: 'Hoa Tiêu', pillar: 'phương tiện', color: '#4f9fc9', icon: '✈', weapon: 'riu_hoa_tieu',
    blurb: ['Lái bè, goòng, tàu và sau này cả máy bay', 'Lao thẳng vào quái bằng cú húc tốc độ', 'Sửa chữa nhanh, nhảy dù khi bị hất khỏi xe'],
    branches: { a: 'Trời', b: 'Đất và Nước' }, auto: { luc: 1, khe: 2, tri: 1, ben: 1 },
    jobs: { 1: job('Hoa Tiêu'), '2a': job('Phi Công'), '3a': job('Ách Chủ Bài'), '4a': job('Thần Gió'),
      '2b': job('Thuyền Trưởng'), '3b': job('Đô Đốc Sắt'), '4b': job('Hạm Trưởng Bão'), 5: job('Thiên Hành Giả') },
    skills: HOA_TIEU,
  },
  xa_thu: {
    id: 'xa_thu', vi: 'Xạ Thủ', pillar: 'súng', color: '#c9573f', icon: '✦', weapon: 'dao_xa_thu',
    blurb: ['Bắn xa bằng nỏ rồi súng, nhắm đúng tâm', 'Lăn né, ném bình hơi, quét một phát xuyên cả hàng quái', 'Chọn bắn nhanh hay bắn tỉa một phát chí mạng'],
    branches: { a: 'Bắn nhanh', b: 'Bắn tỉa' }, auto: { luc: 0, khe: 3, tri: 1, ben: 1 },
    jobs: { 1: job('Xạ Thủ'), '2a': job('Tay Súng Nhanh'), '3a': job('Hoả Lực'), '4a': job('Bão Đạn'),
      '2b': job('Xạ Thủ Tỉa'), '3b': job('Mắt Diều'), '4b': job('Tử Thần Ngàn Bước'), 5: job('Thần Xạ') },
    skills: XA_THU,
  },
  kiem_khach: {
    id: 'kiem_khach', vi: 'Kiếm Khách', pillar: 'cận chiến', color: '#8fb0d8', icon: '⚔', weapon: 'kiem_kiem_khach',
    blurb: ['Chém ba nhát nối chuỗi, lướt vào giữa bầy quái', 'Da thép chịu đòn, nhánh khiên giữ vững hàng đầu', 'Dồn Khí để tung sóng kiếm xuyên cả đồng'],
    branches: { a: 'Đao Phong', b: 'Thiết Vệ' }, auto: { luc: 3, khe: 0, tri: 0, ben: 2 },
    jobs: { 1: job('Kiếm Khách'), '2a': job('Đao Phong'), '3a': job('Kiếm Vũ'), '4a': job('Kiếm Thánh Gió'),
      '2b': job('Thiết Vệ'), '3b': job('Khiên Thành'), '4b': job('Hộ Pháp Đồng Hồ'), 5: job('Thiên Kiếm') },
    skills: KIEM_KHACH,
  },
  co_su: {
    id: 'co_su', vi: 'Cơ Sư', pillar: 'robot', color: '#7fc9a6', icon: '◈', weapon: 'chia_van_co_su',
    blurb: ['Gọi robot nhỏ đi theo và bắn hộ bạn', 'Điều đàn drone lao vào mục tiêu đang ngắm', 'Về sau lái mech, bắn nỏ vai và pháo ngực'],
    branches: { a: 'Bầy', b: 'Giáp' }, auto: { luc: 1, khe: 1, tri: 2, ben: 1 },
    jobs: { 1: job('Cơ Sư'), '2a': job('Chủ Bầy'), '3a': job('Ong Thép'), '4a': job('Nữ Hoàng Bầy'),
      '2b': job('Kỵ Sĩ Máy'), '3b': job('Phi Hành Giáp'), '4b': job('Chiến Thần Titan'), 5: job('Thần Cơ') },
    skills: CO_SU,
  },
};
export const CLASS_IDS = Object.keys(CLASSES);

// --- Thử Thách Nghề (job change trial): requirements for reaching tier t. Every class: a level, kills of hostile
// creatures, and items handed in. Kinds of tasks follow CLASSES.md in spirit; the exact quests come with the NPCs (M5-B).
const trial = (kills, items, vi) => ({ kills, items, vi });
export const TRIALS = {
  tho_may: { 2: trial(10, [['iron_ingot', 8]], 'Hạ 10 quái, nộp 8 thỏi sắt.'), 3: trial(30, [['iron_ingot', 16]], 'Hạ 30 quái, nộp 16 thỏi sắt.'), 4: trial(60, [['brass_ingot', 16]], 'Hạ 60 quái, nộp 16 thỏi đồng thau.'), 5: trial(100, [], 'Hạ 100 quái.') },
  hoa_tieu: { 2: trial(10, [['bamboo', 16]], 'Hạ 10 quái, nộp 16 cây tre.'), 3: trial(30, [['iron_ingot', 16]], 'Hạ 30 quái, nộp 16 thỏi sắt.'), 4: trial(60, [['brass_ingot', 16]], 'Hạ 60 quái, nộp 16 thỏi đồng thau.'), 5: trial(100, [], 'Hạ 100 quái.') },
  xa_thu: { 2: trial(10, [['feather', 8]], 'Hạ 10 quái, nộp 8 lông vũ.'), 3: trial(30, [['iron_ingot', 16]], 'Hạ 30 quái, nộp 16 thỏi sắt.'), 4: trial(60, [['brass_ingot', 16]], 'Hạ 60 quái, nộp 16 thỏi đồng thau.'), 5: trial(100, [], 'Hạ 100 quái.') },
  kiem_khach: { 2: trial(20, [], 'Hạ 20 quái.'), 3: trial(40, [['iron_ingot', 16]], 'Hạ 40 quái, nộp 16 thỏi sắt.'), 4: trial(70, [['brass_ingot', 16]], 'Hạ 70 quái, nộp 16 thỏi đồng thau.'), 5: trial(100, [], 'Hạ 100 quái.') },
  co_su: { 2: trial(8, [['copper_ingot', 6]], 'Hạ 8 quái, nộp 6 thỏi đồng.'), 3: trial(30, [['iron_ingot', 16]], 'Hạ 30 quái, nộp 16 thỏi sắt.'), 4: trial(60, [['brass_ingot', 16]], 'Hạ 60 quái, nộp 16 thỏi đồng thau.'), 5: trial(100, [], 'Hạ 100 quái.') },
};

// --- lookups ----------------------------------------------------------------------------------------------------------
export const SKILLS = {};          // id -> skill
export const TREE = {};            // classId -> [{ tier, branch, skills: [id...] }] in display order
function build() {
  for (const cid of CLASS_IDS) {
    const K = CLASSES[cid]; TREE[cid] = [];
    for (const [k, j] of Object.entries(K.jobs)) j.en = k === '1' ? 'bậc 1' : /[ab]$/.test(k) ? `bậc ${k[0]} · nhánh ${k[1]}` : `bậc ${k}`;
    for (const [key, list] of Object.entries(K.skills)) {
      const tier = parseInt(key, 10), branch = /[ab]$/.test(key) ? key.slice(-1) : null, ids = [];
      list.forEach((s, i) => {
        const full = { ...s, cls: cid, tier, branch };
        if (i === 2) full.req = { id: list[1].id, lv: Math.min(5, list[1].max) };   // CLASSES.md §1: third skill needs the second at level 5
        if (SKILLS[s.id]) throw new Error('duplicate skill id ' + s.id);
        SKILLS[s.id] = full; ids.push(s.id);
      });
      TREE[cid].push({ tier, branch, skills: ids });
    }
    TREE[cid].sort((x, y) => x.tier - y.tier || (x.branch || '').localeCompare(y.branch || ''));
  }
  SEALS.forEach(s => { SKILLS[s.id] = { ...s, cls: '*', tier: 5, branch: null }; });
}
build();
export const SEAL_IDS = SEALS.map(s => s.id);
export const skillOf = id => SKILLS[id] || null;
export const jobKey = (tier, branch) => (tier === 1 || tier === 5 ? tier : tier + branch);
export function jobName(cid, tier, branch, lang = 'vi') { const K = CLASSES[cid]; if (!K) return 'Người mới'; const j = K.jobs[jobKey(tier, branch)] || K.jobs[1]; return j[lang]; }
// the skills a character of this class, tier and branch can see in the tree, in display order
export function treeFor(cid, tier, branch) {
  const out = (TREE[cid] || []).filter(g => g.tier <= tier && (g.tier === 1 || g.tier === 5 || g.branch === branch));
  return out;
}
// value of a skill number at level lv (CLASSES.md: tuyến tính; A-32 starts at 40 % on level 1)
export const scaleAt = (v, lv, max) => v * lvFactor(lv, max);
// total SP a tier gives: 1 per level while in the tier, +3 on the job change (A-33)
export const spForTier = t => (TIER_CAP[t] - (t === 1 ? 1 : TIER_CAP[t - 1])) + (t === 1 ? 0 : 3);
