// Bộ part của con quay. Mỗi part là một dòng dữ liệu có hành vi riêng; sim gọi `on.<sự kiện>(c, v)`.
//   slot : ring (chiếm `size` cung, mỗi cung 60 độ) | disk | joint | tip | launcher
//   v    : số theo bậc [Đồng, Bạc, Vàng, Kim cương]; `text` nhúng {khoá}
//   look : hình dáng riêng mà view/parts3d.js phải dựng; `sig`: hiệu ứng nhận diện khi kích hoạt
// Sự kiện: init, launch, hit (cung này đánh trúng), struck (cung này bị đánh), struckAny (bị đánh bất kỳ đâu), guard (chặn đòn vào cung này),
//   clash (mọi va chạm), heavy (cú nặng), grind (ghì nhau), cd (theo hồi chiêu), tick (mỗi giây), rail (chạm vành), nearRim (bị hất sát vành),
//   half / low (sức quay lần đầu dưới 50 % / 30 %), click (khoá mất một nấc), gotShield, foeBurnTick, foeLift, foeWall, burst (sắp bung; trả true là cứu)
import { PART } from './part-ref.js';
import { TUNE } from './tune.js';
import { PARTS2, TAGS, TAG_OF } from './parts2.js';
import { PACKS } from './packs/index.js';
import { FORMS } from './forms.js';
export const TIERS = ['Đồng', 'Bạc', 'Vàng', 'Kim cương'];
export const ELEMENTS = {
  lua: { name: 'Lửa', color: '#ff6a1f', hot: '#ffd27a', deep: '#a3170a' },
  set: { name: 'Sét', color: '#35b8ff', hot: '#dff6ff', deep: '#123a9c' },
  gio: { name: 'Gió', color: '#3fe0b0', hot: '#eafff6', deep: '#0c6a63' },
  dat: { name: 'Đất', color: '#e0a63a', hot: '#fff0b8', deep: '#5a4a1c' },
  am: { name: 'Ám', color: '#b04bff', hot: '#ffc4ff', deep: '#3a0f6b' },
  doc: { name: 'Độc', color: '#8fe03a', hot: '#f2ffc4', deep: '#2c5a12' },
  thep: { name: 'Thép', color: '#b9c6d6', hot: '#ffffff', deep: '#3b4656' },
};

const R = (id, name, el, size, v, text, on, extra) => ({ id, name, slot: 'ring', el, size, v, text, on, ...extra });
const S = (slot) => (id, name, el, v, text, on, extra) => ({ id, name, slot, el, size: 1, v, text, on, ...extra });
const D = S('disk'), J = S('joint'), T = S('tip'), L = S('launcher');

export const PARTS = [
  // ───────────── LỬA: Nung chảy khoá theo thời gian
  R('nanh-than', 'Nanh Than', 'lua', 1, { dmg: [8, 12, 18, 28], burn: [5, 7, 10, 16] },
    'Đánh trúng: gây {dmg} sát thương và {burn} Cháy.',
    { hit(c, v) { c.dmg(v.dmg); c.burn(v.burn); } },
    { mass: 1.0, look: 'nanh cong bằng than nứt, khe nứt rực đỏ, mũi nanh cháy trắng', sig: 'ember-bite' }),
  R('long-vu-ruc', 'Lông Vũ Rực', 'lua', 1, { dmg: [6, 10, 15, 24], burn: [2, 3, 4, 6], cd: [4, 3.7, 3.4, 3] },
    'Mỗi {cd} giây phóng một lông vũ lửa: {dmg} sát thương, gây {burn} Cháy. Không cần chạm.',
    { cd(c, v) { c.shot('feather', () => { c.dmg(v.dmg); c.burn(v.burn); }); } },
    { mass: 0.6, look: 'ba phiến lông vũ mỏng xếp chồng, ánh cam sang vàng, gân sáng', sig: 'feather-shot' }),
  R('lo-ren', 'Lò Rèn Quay', 'lua', 2, { dmg: [8, 12, 18, 28], up: [0.3, 0.4, 0.6, 0.9] },
    'Đánh trúng: gây {dmg} sát thương. Mỗi nhịp Cháy trên địch rèn cứng cung này: +{up} sát thương tới hết trận.',
    { hit(c, v) { c.dmg(v.dmg + c.part.mem); }, foeBurnTick(c, v) { c.part.mem += v.up; } },
    { mass: 2.4, tier: 1, look: 'lò rèn thu nhỏ có cửa sổ lưới sắt, bên trong than hồng, ống bễ đồng', sig: 'forge-glow' }),
  R('banh-phao', 'Bánh Pháo Tết', 'lua', 2, { dmg: [10, 15, 23, 36] },
    'Có 8 viên. Mỗi lần đánh trúng nổ một viên: {dmg} và đẩy lùi. Viên cuối nổ gấp ba.',
    {
      init(c) { c.part.ammo = 8; },
      hit(c, v) {
        if (!c.part.ammo) return;
        c.part.ammo--;
        const last = !c.part.ammo;
        c.dmg(v.dmg * (last ? 3 : 1)); c.push(last ? 1.6 : 0.6);
        c.fx(last ? 'firecracker-last' : 'firecracker');
      },
    },
    { mass: 1.4, look: 'tràng pháo đỏ quấn quanh cung, ngòi vàng, từng viên biến mất khi nổ', sig: 'firecracker' }),
  R('canh-phuong', 'Cánh Phượng', 'lua', 3, { dmg: [10, 13, 18, 25], spin: [10, 13, 17, 22], burn: [8, 12, 18, 28] },
    'Đánh trúng: gây {dmg} sát thương. Lần đầu sức quay dưới 50%: xoè cánh, hồi {spin}% sức quay và gây {burn} Cháy.',
    { hit(c, v) { c.dmg(v.dmg); }, half(c, v) { c.part.open = 1; c.spin(v.spin); c.burn(v.burn); c.fx('phoenix-open'); } },
    { mass: 2.6, tier: 2, look: 'cánh phượng nhiều lớp lông kim loại đỏ vàng, có bản lề, xoè rộng khi kích hoạt', sig: 'phoenix-open' }),
  R('da-lua', 'Đá Lửa', 'lua', 1, { burn: [10, 15, 23, 36] },
    'Quẹt vành sân thì bén lửa: cú đánh kế tiếp của bất kỳ cung nào gây thêm {burn} Cháy.',
    { rail(c) { if (!c.part.mem) { c.part.mem = 1; c.fx('flint'); } }, clash(c, v) { if (c.part.mem) { c.part.mem = 0; c.burn(v.burn); c.fx('ember-bite'); } } },
    { mass: 1.1, look: 'khối đá lửa thô xám đen kẹp trong ngàm sắt, cạnh quẹt sáng', sig: 'flint' }),

  // ───────────── SÉT: Tích điện rồi xả
  R('kim-thu-loi', 'Kim Thu Lôi', 'set', 1, { dmg: [5, 8, 12, 19], ch: [2, 2, 3, 4] },
    'Bị đánh vào cung này: nạp {ch*2} điện. Đánh trúng: gây {dmg} sát thương, nạp {ch} điện.',
    { hit(c, v) { c.dmg(v.dmg); c.charge(v.ch); }, struck(c, v) { c.charge(v.ch * 2); c.fx('rod-spark'); } },
    { mass: 0.7, look: 'cột thu lôi ba khoanh sứ trắng, kim đồng nhọn vươn ra ngoài', sig: 'rod-spark' }),
  R('cuon-tesla', 'Cuộn Tesla', 'set', 2, { per: [2.6, 3.5, 5.4, 8.8], cd: [3.4, 3.2, 3, 2.6] },
    'Mỗi {cd} giây phóng tia sét: {per} sát thương cho mỗi điện đang có, rồi mất một nửa điện.',
    { cd(c, v) { const n = c.me.charge; if (n < 2) { c.charge(3); return; } c.bolt(() => c.dmg(v.per * n)); c.charge(-Math.floor(n / 2)); } },
    { mass: 1.8, look: 'cuộn dây đồng quấn dày quanh lõi đen, vòng xuyến bạc phía trên, tia điện nhỏ chạy', sig: 'tesla-bolt' }),
  R('dao-xung', 'Dao Xung', 'set', 1, { dmg: [7, 11, 17, 27], crit: [25, 30, 35, 45] },
    'Đánh trúng: gây {dmg} sát thương, {crit}% cơ hội chí mạng gấp đôi và chém bồi thêm nhát nữa.',
    { hit(c, v) { const k = c.chance(v.crit); c.dmg(v.dmg, { crit: k }); if (k) { c.dmg(v.dmg, { delay: 0.12 }); c.fx('pulse-cut'); } } },
    { mass: 0.7, look: 'lưỡi dao mỏng trong suốt viền xanh điện, chuôi có tụ điện', sig: 'pulse-cut' }),
  R('nam-cham', 'Nam Châm Trái Dấu', 'set', 2, { dmg: [18, 27, 41, 64], cd: [5, 4.6, 4.2, 3.8] },
    'Mỗi {cd} giây hút địch lao vào mình. Cú va kế tiếp gây thêm {dmg} sát thương.',
    { cd(c) { c.pull(1.5); c.part.mem = 1; c.fx('magnet'); }, clash(c, v) { if (c.part.mem) { c.part.mem = 0; c.dmg(v.dmg); } } },
    { mass: 2.2, look: 'nam châm chữ U nửa đỏ nửa xanh, hai cực bạc, mạt sắt bám', sig: 'magnet' }),
  R('ray-dien', 'Đường Ray Điện', 'set', 3, { hit: [9, 13, 19, 29], dmg: [20, 31, 47, 74] },
    'Đánh trúng: gây {hit} sát thương. Lướt vành sân thì nạp ray: phóng thẳng vào địch, cú va đó gây thêm {dmg} sát thương và Choáng 0,8 giây.',
    {
      hit(c, v) { c.dmg(v.hit); c.charge(1); },
      rail(c) { if (c.part.mem) return; c.part.mem = 1; c.dash(1.5); c.fx('rail-charge'); },
      clash(c, v) { if (c.part.mem) { c.part.mem = 0; c.dmg(v.dmg); c.stun(0.8); c.fx('rail-hit'); } },
    },
    { mass: 2.5, tier: 2, look: 'hai thanh ray thép song song uốn theo cung, tụ xanh phát sáng giữa các tà vẹt', sig: 'rail-charge' }),
  R('cau-chi', 'Cầu Chì', 'set', 1, { stun: [1.2, 1.5, 1.8, 2.2], sh: [15, 24, 38, 60] },
    'Khi khoá còn dưới 30%: cháy cầu chì, địch Choáng {stun} giây, nhận {sh} Giáp. Một lần mỗi trận.',
    { click(c, v) { if (c.part.dead || c.me.lock > c.me.lockMax * 0.3) return; c.part.dead = 1; c.stun(v.stun); c.shield(v.sh); c.fx('fuse-blow'); } },
    { mass: 0.6, look: 'ống thuỷ tinh hai đầu đồng, sợi chì sáng bên trong, cháy đen sau khi dùng', sig: 'fuse-blow' }),

  // ───────────── GIÓ: đẩy, hất, combo
  R('chong-chong', 'Chong Chóng Giấy', 'gio', 1, { knock: [3, 4.5, 7, 11], cap: [24, 36, 55, 85] },
    'Mỗi giây còn quay: +{knock}% lực đẩy (tối đa {cap}%).',
    { tick(c, v) { if (c.part.mem < v.cap) { c.part.mem = Math.min(v.cap, c.part.mem + v.knock); c.stat('knock', v.knock / 100); } } },
    { mass: 0.4, look: 'chong chóng giấy bốn cánh sọc màu có ghim đồng, tự quay riêng', sig: 'pinwheel' }),
  R('quat-ba-tieu', 'Quạt Ba Tiêu', 'gio', 2, { push: [1.2, 1.4, 1.65, 2], dmg: [10, 15, 23, 36], cd: [5.5, 5, 4.6, 4] },
    'Mỗi {cd} giây quạt một luồng gió đẩy địch ra vành. Đập vào thành sân thì chịu {dmg}.',
    { cd(c, v) { c.push(v.push); c.wallbang(v.dmg); c.fx('gust'); } },
    { mass: 1.0, look: 'quạt lá chuối gân nổi màu ngọc, nan vàng, xoè hình lá', sig: 'gust' }),
  R('mong-ho', 'Móng Hổ', 'gio', 1, { dmg: [3, 5, 8, 13] },
    'Đánh trúng: cào ba nhát, mỗi nhát {dmg}.',
    { hit(c, v) { for (let i = 0; i < 3; i++) c.dmg(v.dmg, { delay: i * 0.07 }); c.fx('triple-claw'); } },
    { mass: 0.9, look: 'ba vuốt cong trắng ngà mọc từ đệm lông vằn đen', sig: 'triple-claw' }),
  R('canh-nang', 'Cánh Nâng', 'gio', 2, { lift: [0.9, 1.05, 1.2, 1.4], dmg: [6, 9, 13, 21] },
    'Đánh trúng: xúc địch bay lên, rơi xuống chịu {dmg}. Đang bay thì dễ văng khỏi sân.',
    { hit(c, v) { c.lift(v.lift); c.onFoeLand(v.dmg); c.fx('upper'); } },
    { mass: 1.3, look: 'dốc xúc nghiêng sát đáy như lưỡi máy ủi khí động, khe gió phát sáng', sig: 'upper' }),
  R('vuot-cuong-phong', 'Vuốt Cuồng Phong', 'gio', 3, { dmg: [10, 14, 20, 29], up: [24, 28, 33, 39] },
    'Đánh trúng: gây {dmg} sát thương. Đánh liên tiếp trong 2 giây thì mỗi đòn mạnh thêm {up}% (tối đa bốn nấc).',
    {
      hit(c, v) {
        const p = c.part;
        p.combo = c.time - (p.last ?? -9) < 2 ? Math.min(4, (p.combo || 0) + 1) : 0;
        p.last = c.time;
        c.dmg(v.dmg * (1 + p.combo * v.up / 100));
        if (p.combo) c.fx('combo-slash');
      },
    },
    { mass: 1.9, tier: 2, look: 'năm lưỡi liềm xếp xoáy như mắt bão, khe hở lộ lõi ngọc lam', sig: 'combo-slash' }),
  R('sao-dieu', 'Sáo Diều', 'gio', 1, { en: [6, 8, 10, 14], dmg: [4, 6, 9, 14] },
    'Mỗi khi địch bị hất lên hoặc văng vào thành sân: sáo ngân, +{en} Nộ và gây {dmg} sát thương.',
    { foeLift(c, v) { c.energy(v.en); c.dmg(v.dmg); c.fx('flute'); }, foeWall(c, v) { c.energy(v.en); c.dmg(v.dmg); c.fx('flute'); } },
    { mass: 0.5, look: 'ba ống sáo tre lắp ngang có miệng gỗ khoét, dải lụa đỏ', sig: 'flute' }),

  // ───────────── ĐẤT: Giáp, phản, neo
  R('trong-dong', 'Trống Đồng', 'dat', 3, { sh: [5, 7, 11, 17], ref: [50, 60, 75, 95] },
    'Bị đánh vào cung này: nhận {sh} Giáp và ghi nhớ sát thương. Cứ lần thứ tư, trống nổi hiệu: dội lại {ref}% số đã nhớ.',
    {
      struck(c, v, h) {
        const p = c.part;
        c.shield(v.sh); p.mem += h.dmg; p.n = (p.n || 0) + 1;
        if (p.n < 4) { c.fx('drum'); return; }
        c.dmg(p.mem * v.ref / 100); c.push(1.2); p.n = 0; p.mem = 0; c.fx('drum-wave');
      },
    },
    { mass: 3.0, tier: 1, look: 'mặt trống đồng Đông Sơn: ngôi sao giữa, vòng chim Lạc chạm nổi, gỉ xanh', sig: 'drum-wave' }),
  R('gach-bat-trang', 'Gạch Bát Tràng', 'dat', 1, { n: [2, 2, 3, 3], sh: [10, 15, 23, 36] },
    'Chặn trọn {n} cú đánh vào cung này. Vỡ xong thì để lại {sh} Giáp.',
    {
      init(c, v) { c.part.hp = v.n; },
      guard(c, v) {
        const p = c.part;
        if (!p.hp) return false;
        p.hp--; c.fx('tile-crack');
        if (!p.hp) { p.dead = 1; c.shield(v.sh); c.fx('tile-break'); }
        return true;
      },
    },
    { mass: 1.5, look: 'gạch men trắng vẽ hoa lam, viền nâu, nứt dần theo số cú chặn', sig: 'tile-break' }),
  R('mai-rua', 'Mai Rùa', 'dat', 2, { sh: [10, 16, 26, 42], cd: [5, 4.7, 4.3, 3.8] },
    'Mỗi {cd} giây nhận {sh} Giáp. Đang có Giáp thì không bị Choáng.',
    { init(c) { c.me.stunImmuneShield = 1; }, cd(c, v) { c.shield(v.sh); c.fx('shell-up'); } },
    { mass: 2.3, look: 'mảng mai rùa lục giác xếp vòm, rãnh ngọc phát sáng', sig: 'shell-up' }),
  R('da-ong', 'Đá Ong', 'dat', 1, { sh: [4, 7, 10, 16], m: [3, 4, 5, 7] },
    'Đánh trúng: nhận {sh} Giáp. Mỗi lần nhận Giáp: nặng thêm {m}% tới hết trận.',
    { hit(c, v) { c.shield(v.sh); }, gotShield(c, v) { if (c.part.mem < 20) { c.part.mem++; c.stat('mass', v.m / 100); c.fx('stone-grow'); } } },
    { mass: 1.7, look: 'tảng đá ong đỏ nâu rỗ lỗ, mọc thêm khối khi nặng lên', sig: 'stone-grow' }),
  R('coc-bach-dang', 'Cọc Bạch Đằng', 'dat', 2, { dmg: [6, 9, 13, 20], ref: [25, 32, 40, 50] },
    'Bị đánh vào cung này: đâm ngược {dmg} cộng {ref}% sát thương vừa chịu. Kẻ lao càng nhanh càng đau.',
    { struck(c, v, h) { c.dmg((v.dmg + h.dmg * v.ref / 100) * h.speed); c.fx('stake'); } },
    { mass: 2.1, look: 'hàng cọc gỗ lim bịt sắt nhọn chĩa ra ngoài, dây thừng buộc', sig: 'stake' }),
  R('re-da', 'Rễ Đa', 'dat', 1, { grip: [18, 25, 35, 50], lock: [4, 6, 10, 16] },
    'Bám sàn: giảm {grip}% lực đẩy phải chịu. Lần nào bị hất ra sát vành thì hồi {lock} khoá.',
    { init(c, v) { c.stat('grip', v.grip / 100); }, nearRim(c, v) { c.repair(v.lock); c.fx('root'); } },
    { mass: 1.4, look: 'rễ cây đa xoắn bện quanh cung, mầm lá nhỏ, nhựa vàng', sig: 'root' }),

  // ───────────── ÁM: hút sức quay, đánh lừa
  R('rang-doi', 'Răng Dơi', 'am', 1, { dmg: [3, 5, 8, 12], dr: [1.6, 2.2, 3, 4.1] },
    'Đánh trúng: gây {dmg} sát thương và hút {dr}% sức quay.',
    { hit(c, v) { c.dmg(v.dmg); c.drain(v.dr); } },
    { mass: 0.7, look: 'hàm răng dơi đen bóng, hai nanh dài nhỏ giọt tím', sig: 'bat-bite' }),
  R('cao-su-den', 'Cao Su Đen', 'am', 2, { dr: [1.3, 1.8, 2.4, 3.3] },
    'Va chạm dính lại: hút {dr}% sức quay, gấp đôi nếu bạn đang quay yếu hơn. Ít bị dội ngược.',
    { init(c) { c.stat('recoil', -0.35); }, hit(c, v) { c.drain(v.dr * (c.me.spin < c.foe.spin ? 2 : 1)); c.stick(0.35); c.fx('rubber-grind'); } },
    { mass: 1.5, look: 'dải cao su lì có gờ như lốp xe, không phản chiếu, nứt ánh tím', sig: 'rubber-grind' }),
  R('guong-vo', 'Gương Vỡ', 'am', 1, { pct: [70, 85, 105, 140] },
    'Đánh trúng: lặp lại đòn đánh của món liền sau (theo chiều kim đồng hồ) ở mức {pct}%.',
    { hit(c, v) { c.copyNext(v.pct / 100); c.fx('mirror'); } },
    { mass: 0.8, look: 'mảnh gương ghép lệch phản chiếu bảy sắc trong khung bạc cổ', sig: 'mirror' }),
  R('man-suong', 'Màn Sương', 'am', 2, { dmg: [22, 33, 50, 78], t: [0.8, 1, 1.2, 1.5], cd: [6.5, 6, 5.6, 5] },
    'Mỗi {cd} giây tan thành sương {t} giây, đòn nào cũng xuyên qua. Hiện lại thì cú đầu gây thêm {dmg} sát thương.',
    { cd(c, v) { c.ghost(v.t); c.part.mem = 1; c.fx('mist'); }, clash(c, v) { if (c.part.mem) { c.part.mem = 0; c.dmg(v.dmg); } } },
    { mass: 1.0, look: 'lư hương đồng đen chạm mây, khói tím rỉ qua lỗ thoát', sig: 'mist' }),
  R('dong-ho-cat', 'Đồng Hồ Cát', 'am', 3, { rot: [0.09, 0.12, 0.16, 0.22], sp: [10, 13, 17, 23] },
    'Mỗi giây, địch hao sức quay nhanh thêm {rot}%/giây. Đến giây 18 thì lật cát: hồi {sp}% sức quay.',
    { tick(c, v) { c.foe.decayAdd += v.rot; const p = c.part; if (!p.flip && c.time > 18) { p.flip = 1; c.spin(v.sp); c.fx('hourglass'); } } },
    { mass: 1.8, tier: 2, look: 'hai bầu thuỷ tinh nằm ngang chứa cát tím phát sáng, khung đồng đen', sig: 'hourglass' }),
  R('mat-na-tuong', 'Mặt Nạ Tuồng', 'am', 1, { a: [12, 18, 27, 42], s: [13, 20, 31, 48], d: [3, 4, 5.5, 8] },
    'Đổi mặt sau mỗi đòn. Mặt đỏ: gây {a} sát thương. Mặt trắng: {s} Giáp. Mặt đen: hút {d}% sức quay.',
    {
      hit(c, v) {
        const k = c.part.mem++ % 3;
        if (k === 0) c.dmg(v.a); else if (k === 1) c.shield(v.s); else c.drain(v.d);
        c.fx(['mask-red', 'mask-white', 'mask-black'][k]);
      },
    },
    { mass: 0.9, tier: 1, look: 'mặt nạ hát bội ba mặt đỏ, trắng, đen gắn trên trục lật', sig: 'mask-red' }),

  // ───────────── THÉP: cơ khí, hệ nào cũng dùng được
  R('luoi-cua', 'Lưỡi Cưa', 'thep', 2, { dmg: [3, 4, 6, 9] },
    'Đánh trúng: cưa bốn nhát, mỗi nhát {dmg}. Ghì nhau thì cưa liên tục.',
    { hit(c, v) { for (let i = 0; i < 4; i++) c.dmg(v.dmg, { delay: i * 0.05 }); c.fx('saw'); }, grind(c, v) { c.dmg(v.dmg); } },
    { mass: 1.4, look: 'cung cưa đĩa thép răng xéo, rãnh thoát nhiệt, viền ánh lam nung', sig: 'saw' }),
  R('bua-ta', 'Búa Tạ', 'thep', 3, { dmg: [14, 21, 32, 50] },
    'Chỉ nện khi cung này trúng cú nặng: {dmg} và hất văng. Nặng một bên nên dễ lệch.',
    { heavy(c, v) { if (!c.mine) return; c.dmg(v.dmg); c.push(1.4); c.fx('hammer'); } },
    { mass: 5.0, look: 'đầu búa tạ gang đúc chữ nổi, cán gỗ cụt, cạnh mẻ', sig: 'hammer' }),
  R('dinh-tan', 'Đinh Tán', 'thep', 1, { up: [4, 6, 9, 14] },
    'Hai món kề bên gây thêm {up} sát thương mỗi lần đánh trúng.',
    { init(c, v) { c.adjBonus(v.up); } },
    { mass: 1.0, look: 'bản mã thép có sáu đinh tán đầu tròn, bulông lục giác', sig: 'rivet' }),
  R('bi-sat', 'Vòng Bi Sắt', 'thep', 2, { dmg: [8, 12, 19, 29], k: [25, 35, 45, 60] },
    'Quay trên 60%: bi văng ra ngoài, đánh trúng gây {dmg} sát thương và nặng tay hơn {k}%. Quay chậm: bi về tâm, hao sức quay ít đi {k}%.',
    {
      init(c) { c.part.out = true; },
      tick(c, v) { const out = c.me.spin > 60; if (out !== c.part.out) { c.part.out = out; c.fx('balls'); } c.me.decayMul = out ? 1 : 1 - v.k / 100; },
      hit(c, v) { if (c.part.out) c.dmg(v.dmg * (1 + v.k / 100)); },
    },
    { mass: 2.4, look: 'rãnh hở thấy chuỗi bi thép bóng, trượt ra vào theo tốc độ', sig: 'balls' }),
  R('lo-xo', 'Lò Xo Bật', 'thep', 1, { dmg: [8, 12, 18, 28] },
    'Đánh trúng: gây {dmg} sát thương, bật ra rồi lao lại ngay lập tức.',
    { hit(c, v) { c.dmg(v.dmg); c.rebound(1.1); c.fx('spring'); } },
    { mass: 0.8, look: 'lò xo thép nén giữa hai đế đỏ, nhún thật khi va', sig: 'spring' }),
  R('keo-deo', 'Kẹo Dẻo', 'thep', 1, { sh: [14, 21, 32, 50], sl: [15, 20, 26, 35] },
    'Bị đánh vào cung này: lún xuống, nhận {sh} Giáp, địch chậm {sl}% trong 2 giây.',
    { struck(c, v) { c.shield(v.sh); c.slow(v.sl / 100, 2); c.fx('jelly'); } },
    { mass: 1.0, look: 'gấu kẹo dẻo trong suốt đỏ dâu, lún và nảy khi chạm', sig: 'jelly' }),
  R('dong-xu-co', 'Đồng Xu Cổ', 'thep', 1, { dmg: [7, 11, 17, 26], g: [1, 1, 2, 3] },
    'Đánh trúng: gây {dmg} sát thương. Cứ 4 lần trúng thì rơi {g} vàng (tối đa ba lần mỗi trận).',
    { hit(c, v) { c.dmg(v.dmg); const p = c.part; p.n = (p.n || 0) + 1; if (p.n % 4 === 0 && p.n <= 12) { c.me.gold += v.g; c.fx('coin'); } } },
    { mass: 1.2, look: 'xâu tiền xu lỗ vuông buộc dây đỏ, đồng cũ bóng tay', sig: 'coin' }),
  R('oc-long', 'Ốc Long', 'thep', 1, { dmg: [15, 23, 35, 54], self: [4, 6, 8, 12] },
    'Đánh trúng: gây {dmg} sát thương, nhưng bạn mất {self} khoá.',
    { hit(c, v) { c.dmg(v.dmg); c.hurtSelf(v.self); c.fx('screw'); } },
    { mass: 1.0, look: 'ốc vít to đùng vặn chưa hết ren, lắc lư, gỉ cam', sig: 'screw' }),
  R('thuy-ngan', 'Thuỷ Ngân', 'thep', 2, { dmg: [10, 15, 23, 36], fix: [6, 9, 14, 21] },
    'Tự chảy về phía nhẹ: con quay luôn cân bằng. Đánh trúng: gây {dmg} sát thương và hồi {fix} khoá.',
    { init(c) { c.me.selfBalance = 1; }, hit(c, v) { c.dmg(v.dmg); c.repair(v.fix); c.fx('mercury'); } },
    { mass: 2.0, tier: 1, look: 'kim loại lỏng như gương gợn sóng trong máng đen', sig: 'mercury' }),

  // ───────────── ĐĨA NẶNG: khối lượng nằm ở đâu
  D('dia-goc', 'Đĩa Gốc', 'thep', { lock: [0, 20, 45, 90] }, 'Đĩa tập sự, chắc và lành. +{lock} khoá.', { init(c, v) { c.maxLock(v.lock); } },
    { mass: 6, phys: { inertia: 1.0 }, look: 'đĩa thép trơn dập số', sig: 'none', starter: 1 }),
  D('nhan-tinh-cau', 'Nhẫn Tinh Cầu', 'thep', { dc: [18, 23, 28, 36] }, 'Khối lượng dồn ra vành ngoài: hao sức quay chậm hơn {dc}%.', { init(c, v) { c.stat('decay', -v.dc / 100); } },
    { mass: 6, phys: { inertia: 1.35 }, look: 'vòng nhẫn dày ở mép, giữa rỗng chỉ có ba nan mảnh, như vành sao Thổ', sig: 'halo' }),
  D('dia-gang', 'Đĩa Gang Đặc', 'dat', { sh: [22, 35, 55, 88] }, 'Rất nặng, khó bị đẩy. Vào trận có sẵn {sh} Giáp.', { launch(c, v) { c.shield(v.sh); } },
    { mass: 11, phys: { inertia: 0.85 }, look: 'khối gang đen dày sần, mép sứt, chữ đúc nổi', sig: 'thud' }),
  D('dia-lech', 'Đĩa Lệch Tâm', 'gio', { heavy: [35, 48, 64, 88] }, 'Cố tình lệch: đường chạy ngoằn ngoèo, cú nặng mạnh hơn {heavy}%.', { init(c, v) { c.stat('heavy', v.heavy / 100); } },
    { mass: 7, phys: { inertia: 0.95, wobble: 0.35 }, look: 'đĩa khuyết hình trăng, nửa dày nửa mỏng, chấm sơn đỏ bên nặng', sig: 'offbeat' }),
  D('dia-nuoc', 'Đĩa Nước', 'gio', { abs: [12, 16, 21, 28] }, 'Nước sóng sánh bên trong nuốt {abs}% lực mọi cú nặng phải chịu.', { init(c, v) { c.stat('absorb', v.abs / 100); } },
    { mass: 7, phys: { inertia: 1.0, damp: 0.5 }, look: 'đĩa nhựa trong chứa nước xanh có bọt và cá vàng tí hon', sig: 'splash' }),
  D('dia-than', 'Đĩa Than', 'am', { n: [1, 1, 2, 2], cd: [5, 4.3, 4.6, 3.8] }, 'Mỗi {cd} giây rơi đúng phách: {n} món ngẫu nhiên hồi chiêu xong ngay.', { cd(c, v) { c.refresh(v.n); c.fx('beat'); } },
    { mass: 5, tier: 1, phys: { inertia: 1.05 }, look: 'đĩa nhạc than rãnh mịn, nhãn giữa đỏ cam, kim đĩa vàng', sig: 'beat' }),
  D('coi-xay', 'Cối Xay Đá', 'dat', { sh: [2, 3, 5, 8] }, 'Mỗi giây xay sức quay thành {sh} Giáp (hao thêm 0,4% mỗi giây).', { tick(c, v) { c.shield(v.sh); c.me.spin -= 0.4; } },
    { mass: 9, phys: { inertia: 1.1 }, look: 'thớt cối đá xám rãnh xoắn, tay quay gỗ', sig: 'mill' }),
  D('dia-song-sinh', 'Đĩa Song Sinh', 'set', { ch: [1, 1, 2, 3] }, 'Hai tầng quay ngược chiều: đòn hút sức quay lên mình chỉ còn một nửa. Mỗi cú va nạp {ch} điện.', { init(c) { c.stat('drainRes', 0.5); }, clash(c, v) { c.charge(v.ch); } },
    { mass: 7, tier: 1, phys: { inertia: 1.15 }, look: 'hai đĩa mỏng chồng nhau quay ngược chiều, khe giữa toé điện', sig: 'counter' }),

  // ───────────── KHỚP: độ cao và cách khoá bung
  J('khop-goc', 'Khớp Gốc', 'thep', { lock: [0, 30, 70, 140] }, 'Khớp ba chốt thường. +{lock} khoá.', { init(c, v) { c.maxLock(v.lock); } },
    { mass: 1, phys: { height: 0 }, look: 'khớp nhựa đen ba ngàm', sig: 'none', starter: 1 }),
  J('khop-lun', 'Khớp Lùn', 'dat', { d: [8, 11, 15, 21] }, 'Trọng tâm sát sàn: giảm {d}% lực đẩy, không bị xúc bay.', { init(c, v) { c.stat('grip', v.d / 100); c.me.noLift = 1; } },
    { mass: 1.6, phys: { height: -1 }, look: 'khớp bẹt rộng như đế giày sumo', sig: 'none' }),
  J('khop-ca-kheo', 'Khớp Cà Kheo', 'gio', { d: [15, 20, 26, 35] }, 'Đứng cao, bổ từ trên xuống: đòn mạnh hơn {d}%. Dễ lảo đảo hơn.', { init(c, v) { c.stat('atk', v.d / 100); } },
    { mass: 0.8, phys: { height: 1, wobble: 0.15 }, look: 'ba chân cà kheo tre buộc dây', sig: 'none' }),
  J('khop-chin-chot', 'Khớp Chín Chốt', 'thep', { l: [65, 105, 165, 270] }, 'Chín ngàm răng cưa: +{l} khoá.', { init(c, v) { c.maxLock(v.l); } },
    { mass: 1.4, phys: { height: 0 }, look: 'vành răng cóc chín chốt vàng', sig: 'ratchet' }),
  J('khop-tu-siet', 'Khớp Tự Siết', 'dat', { r: [3, 5, 8, 13] }, 'Mỗi lần bị đánh trúng thì xoay ngược hồi {r} khoá.', { struckAny(c, v) { c.repair(v.r); c.fx('tighten'); } },
    { mass: 1.2, tier: 1, phys: { height: 0 }, look: 'đai ốc lục giác có cờ-lê nhỏ tự quay', sig: 'tighten' }),
  J('khop-ve-sau', 'Khớp Ve Sầu', 'am', { l: [22, 28, 36, 50] }, 'Lần đầu sắp bung: lột xác, bỏ lại vỏ và đĩa nặng, sống tiếp với {l}% khoá, nhẹ và nhanh hơn.',
    { burst(c, v) { if (c.part.dead) return false; c.part.dead = 1; c.molt(v.l / 100); c.fx('cicada'); return true; } },
    { mass: 1, tier: 2, phys: { height: 0 }, look: 'vỏ ve sầu trong màu hổ phách ôm khớp, gân cánh', sig: 'cicada' }),
  J('khop-giam-chan', 'Khớp Giảm Chấn', 'thep', { cap: [12, 10, 8.5, 7] }, 'Không đòn đơn lẻ nào lấy quá {cap}% khoá tối đa.', { init(c, v) { c.me.capHit = v.cap / 100; } },
    { mass: 1.3, tier: 1, phys: { height: 0 }, look: 'phuộc xe máy tí hon, lò xo vàng quanh ti bạc', sig: 'none' }),

  // ───────────── MŨI: cách con quay chạy
  T('mui-goc', 'Mũi Bán Cầu', 'thep', { dc: [0, 5, 10, 16] }, 'Lượn vòng vừa phải. Hao sức quay chậm hơn {dc}%.', { init(c, v) { c.stat('decay', -v.dc / 100); } },
    { mass: 0.5, tipKind: 'semi', look: 'nửa cầu nhựa trong', sig: 'none', starter: 1 }),
  T('mui-phang', 'Mũi Phẳng', 'gio', { d: [13, 18, 24, 33] }, 'Lao cánh hoa quanh sân, húc liên tục. Đòn mạnh hơn {d}%, hao nhanh.', { init(c, v) { c.stat('atk', v.d / 100); } },
    { mass: 0.5, tipKind: 'flat', look: 'trụ phẳng đỏ có rãnh chữ thập', sig: 'none' }),
  T('mui-kim', 'Mũi Kim', 'thep', { dc: [15, 20, 26, 34] }, 'Đứng yên giữa sân như ngủ. Hao sức quay chậm hơn {dc}%. Bị đẩy là dễ chao.', { init(c, v) { c.stat('decay', -v.dc / 100); } },
    { mass: 0.4, tipKind: 'sharp', look: 'kim thép nhọn hoắt', sig: 'none' }),
  T('mui-bi', 'Mũi Bi Lăn', 'dat', { l: [35, 55, 90, 145] }, 'Viên bi tự lăn: bị đẩy thì trôi về giữa. +{l} khoá.', { init(c, v) { c.maxLock(v.l); } },
    { mass: 0.7, tipKind: 'ball', look: 'viên bi thép tự do trong ổ', sig: 'none' }),
  T('mui-cao-su', 'Mũi Cao Su', 'lua', { d: [22, 28, 36, 48] }, 'Bám sàn khét lẹt, nhanh nhất sân. Đòn mạnh hơn {d}%, sau 12 giây thì mòn.',
    { init(c, v) { c.stat('atk', v.d / 100); }, tick(c, v) { if (!c.part.dead && c.time > 12) { c.part.dead = 1; c.stat('atk', -v.d / 100); c.me.tipKind = 'semi'; c.fx('tire-worn'); } } },
    { mass: 0.6, tipKind: 'rubber', look: 'đế cao su đỏ rãnh như lốp đua, để lại vệt cháy', sig: 'skid' }),
  T('mui-banh-rang', 'Mũi Bánh Răng', 'set', { b: [30, 40, 55, 80] }, 'Ăn khớp vành răng: hay bám vành và phóng nhanh hơn {b}%.', { init(c, v) { c.stat('rail', v.b / 100); } },
    { mass: 0.6, tipKind: 'gear', look: 'bánh răng đồng 12 răng quanh trục', sig: 'rail-dash' }),
  T('mui-bang', 'Mũi Trượt Băng', 'gio', { sp: [8, 11, 15, 21] }, 'Gần như không ma sát: bị húc thì lướt đi thay vì khựng. Né hẳn {sp}% đòn.', { init(c, v) { c.stat('evade', v.sp / 100); } },
    { mass: 0.4, tipKind: 'ice', tier: 1, look: 'lưỡi giày trượt băng xanh trong', sig: 'frost' }),
  T('mui-bien-hinh', 'Mũi Biến Hình', 'am', { d: [15, 20, 26, 36] }, 'Trên nửa sức quay: phẳng, đòn mạnh hơn {d}%. Dưới nửa: thu lại thành kim, hao chậm hơn {d}%.',
    { init(c, v) { c.stat('atk', v.d / 100); }, half(c, v) { c.me.tipKind = 'sharp'; c.stat('atk', -v.d / 100); c.stat('decay', -v.d / 100); c.fx('morph'); } },
    { mass: 0.6, tipKind: 'flat', tier: 1, look: 'ống lồng nhiều lớp, kim giấu bên trong', sig: 'morph' }),

  // ───────────── BỆ PHÓNG: vài giây đầu
  L('day-keo', 'Dây Kéo', 'thep', { s: [0, 3, 6, 10] }, 'Dây rút răng cưa quen thuộc. +{s}% sức quay lúc ra sân.', { launch(c, v) { c.spin(v.s, { over: 1 }); } },
    { mass: 0, look: 'bệ đen có dây răng cam', sig: 'rip', starter: 1 }),
  L('kiem-phong', 'Kiếm Phóng', 'gio', { d: [22, 34, 52, 82] }, 'Tuốt kiếm phóng quay: một nhát chém chéo sân gây {d} sát thương lúc nhập trận.', { launch(c, v) { c.dmg(v.d, { delay: 0.5 }); c.fx('sword-entry'); } },
    { mass: 0, look: 'thanh kiếm lam lưỡi sáng xanh, con quay ở chuôi', sig: 'sword-entry' }),
  L('may-mai', 'Máy Mài', 'lua', { s: [17, 22, 28, 39], self: [12, 14, 16, 20] }, 'Mài nóng con quay: +{s}% sức quay (vượt 100%), nhưng bạn mất {self} khoá.', { launch(c, v) { c.spin(v.s, { over: 1 }); c.hurtSelf(v.self); c.fx('grinder-entry'); } },
    { mass: 0, look: 'máy mài góc cầm tay, đĩa đá toé lửa', sig: 'grinder-entry' }),
  L('na-thun', 'Ná Thun Khổng Lồ', 'dat', { d: [20, 30, 46, 72] }, 'Bắn vọt lên trời rồi giáng xuống giữa sân: gây {d} sát thương và hất địch ra.', { launch(c, v) { c.skyDrop(() => { c.dmg(v.d); c.push(1.2); c.fx('sky-drop'); }); } },
    { mass: 0, look: 'chạc cây to quấn dây thun đỏ', sig: 'sky-drop' }),
  L('trong-lenh', 'Trống Lệnh', 'dat', { e: [25, 32, 40, 55] }, 'Một hồi trống xuất quân: vào trận đã có {e} Nộ.', { launch(c, v) { c.energy(v.e); c.fx('drum'); } },
    { mass: 0, look: 'trống trận đỏ hai dùi bắt chéo', sig: 'drum' }),
  L('be-luc-lien', 'Bệ Lục Liên', 'set', { n: [3, 4, 5, 7], d: [7, 11, 16, 25] }, 'Ổ đạn xoay bắn kèm {n} con quay mini, mỗi con gây {d} sát thương.',
    { launch(c, v) { for (let i = 0; i < v.n; i++) c.shot('mini', () => c.dmg(v.d), 0.8 + i * 0.35); c.fx('revolver'); } },
    { mass: 0, tier: 1, look: 'ổ xoay sáu nòng mạ crôm, mỗi nòng một quay mini', sig: 'revolver' }),
];

PARTS.push(...PARTS2, ...PACKS.flatMap((k) => k.parts));
export { TAGS };
for (const p of PARTS) { p.tags ??= TAG_OF[p.id] || []; const f = FORMS[p.id] || p.forms || p; p.names = f?.names || [p.name, p.name, p.name, p.name]; p.perks = f?.perks || []; p.tier ??= 0; p.mass ??= 1; p.phys ??= {}; }
for (const p of PARTS) PART[p.id] = p;
// Hệ số cân bằng nhân vào các số nói về sức mạnh; thời gian, số lần, ngưỡng thì giữ nguyên.
const SCALED = new Set('dmg k p g d sh burn pct ch up a l dr b h crit ref m lock sp fix ev push heal w kn po spin per knock lift grip heavy abs amp eat ext re u'.split(' '));
for (const [id, k] of Object.entries(TUNE)) if (PART[id]) PART[id].v = Object.fromEntries(Object.entries(PART[id].v).map(([n, l]) => [n, SCALED.has(n) ? l.map((x) => { const y = x * k; return Math.abs(y) >= 20 ? Math.round(y) : Math.round(y * 100) / 100; }) : l]));
// Vàng, số con, số tầng luôn là số nguyên: in ra bao nhiêu thì được bấy nhiêu.
for (const p of PARTS) for (const m of p.text.matchAll(/\{(\w+)\} (?:vàng|con|tầng|quả|viên)/g)) if (p.v[m[1]]) p.v = { ...p.v, [m[1]]: p.v[m[1]].map((x) => (x > 0 ? Math.max(1, Math.round(x)) : x)) };
PART['khop-o-cam'].v.k = PART['khop-o-cam'].v.k.map((x, i) => Math.max(x, 55 + 5 * i)); // món khảm vốn đã 50%: cân bằng xuống dưới mức đó thì lắp vào lại yếu đi
export { PART };
const VAL = new Map();
export const val = (p, tier) => {
  const k = p.id + tier;
  if (!VAL.has(k)) VAL.set(k, Object.fromEntries(Object.entries(p.v).map(([n, a]) => [n, a[tier]])));
  return VAL.get(k);
};
/** Mỗi bậc là một dạng tiến hoá: tên riêng, và cộng dồn khả năng thêm của mọi bậc tới đó. */
export const nameOf = (id, tier = 0) => PART[id]?.names[tier] || PART[id]?.name || id;
export const perksOf = (p, tier) => p.perks.slice(0, tier + 1).filter(Boolean);
const MERGED = new Map();
/** Bảng sự kiện của part ở một bậc: hành vi gốc rồi tới từng khả năng thêm. guard/burst/stopping trả true ngay khi có một cái nhận. */
export function hooks(p, tier) {
  const k = p.id + tier; if (MERGED.has(k)) return MERGED.get(k);
  const list = [p.on || {}, ...perksOf(p, tier).map((x) => x.on || {})], out = {};
  for (const o of list) for (const [e, f] of Object.entries(o)) (out[e] ||= []).push(f);
  for (const [e, l] of Object.entries(out)) out[e] = l.length === 1 ? l[0] : /^(guard|burst|stopping)$/.test(e) ? (c, v, h) => { for (const f of l) if (f(c, v, h)) return true; return false; } : (c, v, h) => { for (const f of l) f(c, v, h); };
  MERGED.set(k, out); return out;
}
/** Tác dụng ngoài trận (kể cả khi nằm trong rương): `run: { dayStart, hourStart, sold, anySold, bought, anyBought, upgraded, won, lost, reroll }`, mỗi hàm nhận (run, item, v, x). */
export const runHooks = (p, tier, ev) => { const l = []; if (p.run?.[ev]) l.push(p.run[ev]); for (const k of perksOf(p, tier)) if (k.run?.[ev]) l.push(k.run[ev]); return l; };
export const sockets = (id) => (PART[id].slot === 'ring' ? PART[id].size - 1 : 0);
/** Mọi con số in cho người chơi: từ 3 trở lên là số nguyên; nhỏ hơn thì một số lẻ, sát số nguyên thì làm tròn luôn. Giây dưới 10 giữ một số lẻ vì nửa giây là khác hẳn. */
export const num = (n, sec) => { const a = Math.abs(n), r = Math.round(n); return String(a >= (sec ? 10 : 3) || (!sec && r && Math.abs(n - r) < 0.1) ? r : a && a < 0.1 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10).replace('.', ','); };
/** Sau con số là giây, ở mọi tiếng: số giây thì giữ một số lẻ. */
export const SECS = /(?=( giây|s\b|[ -]seconds?\b| ?秒)?)/;
const FILL = new RegExp('\\{(\\w+)(?:\\*(\\d+))?\\}' + SECS.source, 'g');
/** Điền số vào câu: {khoá}, {khoá*3}. Đứng trước "giây" thì theo luật của giây. */
export const fillText = (s, v) => s.replace(FILL, (_, k, m, g) => (v[k] == null ? k : num(v[k] * (m || 1), !!g)));
export const fmt = (n) => num(n);
/** Món gốc bậc Đồng chưa cho gì: nói thẳng, không in số 0. */
export const isDead = (p, tier) => !!p.starter && Object.values(val(p, tier)).every((x) => !x);
export const describe = (p, tier) => {
  const v = val(p, tier);
  return isDead(p, tier) ? 'Đồ gốc, chưa có tác dụng gì. Nên thay sớm.' : fillText(p.text, v);
};
