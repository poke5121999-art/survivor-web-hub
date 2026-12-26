import { PACK_RIVALS } from './rivals2.js';
// Năm linh thú (lõi con quay) và 12 con quay dị (đối thủ giữa ngày).
// `ult(m, me, foe, s)`: m là trận (sim/match.js), s là hệ số theo cấp. `passive` cắm vào cùng hệ sự kiện với part.
/** Giải 1, 2 giữ số riêng của chúng (tam giác kiểu đã đo trên số đó); số sau là của trò chơi đầy đủ, cũng là số ghi trong chữ. */
const of = (m, small, full) => (m.small ? small : full);
export const BEASTS = {
  'chu-tuoc': {
    name: 'Chu Tước', title: 'Hoả Vũ Thiên Giáng', el: 'lua', dir: 1, tip: 'mui-phang', start: ['nanh-than', 'long-vu-ruc'],
    play: 'Đốt cho địch cháy rồi bổ nhào từ trên cao.',
    passiveName: 'Tâm Hoả', passiveText: 'Địch đang có từ 6 Cháy: đòn của bạn mạnh hơn 50%.',
    passive: { calc(c) { return c.foe.burn >= 6 ? of(c.m, 1.25, 1.5) : 1; } },
    ultName: 'HOẢ VŨ THIÊN GIÁNG', ultText: 'Bay vút khỏi sân, hoá phượng hoàng rồi bổ xuống: {41} sát thương, gây {14} Cháy, hất văng.',
    ult(m, me, foe, s) {
      me.sky = 1; m.hop(me, 1.5, 1.0);
      m.must(1.0, () => {
        me.sky = 0; me.x = foe.x * 0.98; me.y = foe.y * 0.98; me.z = 0; me.vz = 0;
        m.ev({ k: 'ulthit', side: me.side, x: foe.x, y: foe.y, n: 0, last: 1 });
        m.damage(me, foe, of(m, 36, 41) * s, { ult: 1 }); m.burn(me, foe, of(m, 12, 14) * s); m.push(me, foe, 1.7);
      });
    },
  },
  'thanh-long': {
    name: 'Thanh Long', title: 'Lôi Long Cửu Chuyển', el: 'set', dir: 1, tip: 'mui-banh-rang', start: ['kim-thu-loi', 'dao-xung'],
    play: 'Mỗi cú va nạp điện, đầy thì sét đánh.',
    passiveName: 'Vảy Sấm', passiveText: 'Mỗi cú va: nạp 1 điện và giật {15} sát thương. Cứ nhận đủ 12 điện: trời giáng một tia sét, gây {20} sát thương và Choáng 0,1 giây.',
    passive: { youCharge(c, v, h) { c.part.mem += h.n; if (c.part.mem >= 12) { c.part.mem = Math.min(11, c.part.mem - 12); c.bolt(() => { c.dmg(of(c.m, 9, 20) * c.me.scale); c.stun(of(c.m, 0.2, 0.1)); }); } }, clash(c) { c.charge(1); if (!c.m.small) c.dmg(15 * c.me.scale); } }, // giật mỗi cú va là phần của người mới: bàn ít món điện vẫn có việc cho linh thú làm
    ultName: 'LÔI LONG CỬU CHUYỂN', ultText: 'Hoá rồng xuyên qua địch năm lần, mỗi lần {8} sát thương và nạp 3 điện.',
    ult(m, me, foe, s) {
      me.haste = 1.6; m.must(4, () => { me.haste = 1; });
      for (let i = 0; i < 5; i++) m.must(0.15 + i * 0.24, () => {
        const a = m.R() * 6.283, r = 0.42;
        me.x = foe.x + Math.cos(a) * r; me.y = foe.y + Math.sin(a) * r; me.z = 0; me.ghost = 0.12;
        const l = Math.hypot(me.x, me.y); if (l > 0.85) { me.x *= 0.85 / l; me.y *= 0.85 / l; }
        me.vx = -Math.cos(a) * 3; me.vy = -Math.sin(a) * 3;
        m.ev({ k: 'ulthit', side: me.side, x: foe.x, y: foe.y, a, n: i, last: i === 4 });
        m.damage(me, foe, 8 * s, { ult: 1 }); m.charge(me, 3); if (i === 4) { m.push(me, foe, 1.3); m.stun(foe, 0.6); }
      });
    },
  },
  'bach-ho': {
    name: 'Bạch Hổ', title: 'Hổ Khiếu Phá Thành', el: 'gio', dir: 1, tip: 'mui-phang', start: ['mong-ho', 'chong-chong'],
    play: 'Không cần phá khoá: đánh văng địch khỏi sân.',
    passiveName: 'Săn Mồi', passiveText: 'Lực đẩy +25%. Địch đập vào thành sân: vồ theo, gây {16} sát thương. Địch ở sát vành: đòn của bạn mạnh hơn 15%.',
    passive: { init(c) { c.stat('knock', 0.25); }, foeWall(c) { c.dmg(of(c.m, 13, 16) * c.me.scale); }, calc(c) { return Math.hypot(c.foe.x, c.foe.y) > 0.7 ? 1.15 : 1; } },
    ultName: 'HỔ KHIẾU PHÁ THÀNH', ultText: 'Gầm vỡ một mảng thành sân trong 8 giây rồi vả địch {37} sát thương về phía lỗ thủng.',
    ult(m, me, foe, s) {
      const r = Math.hypot(foe.x, foe.y), a = r > 0.08 ? Math.atan2(foe.y, foe.x) : Math.atan2(foe.y - me.y, foe.x - me.x);
      m.breakWall(a, 0.5, 8);
      m.must(0.35, () => {
        m.ev({ k: 'ulthit', side: me.side, x: foe.x, y: foe.y, a, n: 0, last: 1 });
        m.damage(me, foe, of(m, 33, 37) * s, { ult: 1 }); m.stun(foe, 0.5); m.push(me, foe, 2.1, a);
      });
    },
  },
  'huyen-vu': {
    name: 'Huyền Vũ', title: 'Thái Sơn Áp Đỉnh', el: 'dat', dir: 1, tip: 'mui-bi', start: ['mai-rua', 'gach-bat-trang'],
    play: 'Nhiều Giáp, càng đỡ càng nặng, đè bẹp địch.',
    passiveName: 'Bàn Thạch', passiveText: 'Đang có Giáp: giảm 30% lực đẩy phải chịu và phản 95% sát thương.',
    passive: { struckAny(c, v, h) { if (c.me.shield > 0) c.dmg(h.dmg * of(c.m, 0.55, 0.95)); }, tick(c) { c.me.anchorBuff = c.me.shield > 0 ? 1.3 : 1; } },
    ultName: 'THÁI SƠN ÁP ĐỈNH', ultText: 'Nhận {80} Giáp, gọi núi đá rơi trúng địch: {36} cộng một nửa Giáp hiện có, Choáng 0,8 giây.',
    ult(m, me, foe, s) {
      m.shield(me, of(m, 60, 80) * s);
      m.ev({ k: 'meteor', side: me.side, t: 0.95 });
      m.must(0.95, () => {
        m.ev({ k: 'ulthit', side: me.side, x: foe.x, y: foe.y, n: 0, last: 1 });
        m.damage(me, foe, of(m, 20, 36) * s + me.shield * 0.5, { ult: 1 }); m.stun(foe, 0.8); m.push(me, foe, 1.0);
      });
    },
  },
  'cuu-vi-ho': {
    name: 'Cửu Vĩ Hồ', title: 'Ảo Ảnh Cửu Vĩ', el: 'am', dir: -1, tip: 'mui-kim', start: ['rang-doi', 'guong-vo'],
    play: 'Hút sức quay cho tới khi địch đổ.',
    passiveName: 'Nghịch Chuyển', passiveText: 'Quay ngược chiều kim đồng hồ. Mỗi cú va hút 0,8% sức quay.',
    passive: { clash(c) { c.drain(of(c.m, 0.7, 0.8)); } },
    ultName: 'ẢO ẢNH CỬU VĨ', ultText: 'Tách ba phân thân trong 6 giây, mỗi con cắn {5} và hút 0,7% sức quay. Bản thể né 22% đòn.',
    ult(m, me, foe, s) {
      me.mods.evade += 0.22; me.clones = 3; me.cloneT = 6;
      m.ev({ k: 'clones', side: me.side, n: 3, t: 6 });
      m.must(6, () => { me.mods.evade -= 0.22; me.clones = 0; });
      for (let i = 0; i < 9; i++) m.must(0.6 + i * 0.6, () => {
        m.ev({ k: 'clonehit', side: me.side, i: i % 3, x: foe.x, y: foe.y, last: i === 8 });
        m.damage(me, foe, 5 * s, { ult: 1 }); m.drain(me, foe, 0.7);
      });
    },
  },
  thep: {
    name: 'Lõi Thép', title: '', el: 'thep', dir: 1, tip: 'mui-goc', start: [], play: '', passiveName: '', passiveText: '', passive: {}, hidden: 1,
    ultName: 'XOÁY THÉP', ultText: 'Tăng tốc rồi húc mạnh: {20} sát thương.',
    ult(m, me, foe, s) { m.dashAt(me, foe, 1.5); m.must(0.5, () => { m.ev({ k: 'ulthit', side: me.side, x: foe.x, y: foe.y, n: 0, last: 1 }); m.damage(me, foe, 20 * s, { ult: 1 }); m.push(me, foe, 1.2); }); },
  },
};
export const BEAST_IDS = ['chu-tuoc', 'thanh-long', 'bach-ho', 'huyen-vu', 'cuu-vi-ho'];
/** Các con số nằm trong câu gốc, lấy ngay lúc nạp, trước khi tiếng khác đè chữ lên: p = nội tại, u = chiêu cuối. */
export const NUMS = Object.fromEntries(Object.entries(BEASTS).map(([id, b]) => { const n = (t) => [...t.matchAll(/\{?(\d+(?:,\d+)?)\}?/g)].map((m) => +m[1].replace(',', '.')); return [id, { p: n(b.passiveText), u: n(b.ultText) }]; }));
export const ultText = (id, s) => BEASTS[id].ultText.replace(/\{(\d+)\}/g, (_, n) => Math.round(n * s));

// Quay dị: mỗi con một trò. `trick` cắm vào hệ sự kiện như một part; `day` là ngày bắt đầu gặp.
const T = (id, name, day, trickName, trickText, trick, o) => ({ id, name, day, trickName, trickText, trick, ...o });
export const RIVALS = [
  T('nho-tim', 'Nho Tím', 1, 'Nổ Banh Xác', 'Khi bung thì nổ nước nho: gây 25% khoá tối đa của nó.', { dying(c) { c.dmg(c.me.lockMax * 0.25); c.fx('grape-burst'); } }, { mass: 8, tip: 'ball', color: '#7a2bd1', build: 'phao', weak: ['binhdien','khoacung','hutmau','phao'], art: 'enc-rival-grape' }),
  T('keo-mut', 'Kẹo Mút Đôi', 1, 'Tay Dài', 'Que kẹo vươn xa: mỗi cú va quật thêm một phát 3.', { clash(c) { c.dmg(3 * c.me.scale, { delay: 0.1 }); } }, { mass: 5, tip: 'semi', color: '#ff6fae', build: 'ngannhat', weak: ['gai','thanhtri','nangky','docco'], art: 'enc-rival-lollipops' }),
  T('trung-kinh', 'Trứng Đeo Kính', 1, 'Vỏ Cứng', 'Vỏ chặn trọn ba cú đầu, bể vỏ rồi thì quay nhanh hơn.', { init(c) { c.part.hp = 3; }, guard(c) { if (!c.part.hp) return false; c.part.hp--; c.fx(c.part.hp ? 'tile-crack' : 'tile-break'); if (!c.part.hp) c.me.haste = 1.5; return true; } }, { mass: 7, tip: 'ball', color: '#fff3dd', build: 'thanhtri', weak: ['ngannhat','thieu','dannhac','chimang'], art: 'enc-rival-egg' }),
  T('lat-dat', 'Lật Đật', 2, 'Không Chịu Ngã', 'Lần đầu sắp ngã thì bật dậy với 30% sức quay.', { stopping(c) { if (c.part.dead) return false; c.part.dead = 1; c.me.spin = 30; c.me.lx = c.me.ly = 0; c.fx('roly-poly'); return true; } }, { mass: 9, tip: 'ball', color: '#e23b3b', build: 'nangky', weak: ['vangsan','tunghung','thieu','phao'], art: 'enc-rival-roly-poly' }),
  T('da-tang', 'Đá Tảng', 2, 'Lì Đòn', 'Nặng gấp rưỡi, mỗi cú va nhận 3 Giáp.', { clash(c) { c.shield(3 * c.me.scale); } }, { mass: 20, tip: 'semi', color: '#8b8476', build: 'nangky', weak: ['thieu','hutmau','bongma','chusotien'], art: 'enc-rival-boulder' }),
  T('dia-cua', 'Đĩa Cưa', 3, 'Mài Sắc', 'Cứ 3 giây bén thêm: đòn mạnh hơn 6%.', { tick(c) { if (++c.part.mem % 3 === 0) { c.stat('atk', 0.06); c.fx('saw'); } } }, { mass: 7, tip: 'flat', color: '#c9d4e2', build: 'ngannhat', weak: ['thanhtri','gai','khoacung','nangky'], art: 'enc-rival-sawblade' }),
  T('sau-rieng', 'Sầu Riêng', 3, 'Gai Góc', 'Bị đánh thì đâm lại 35% sát thương.', { struckAny(c, v, h) { c.dmg(h.dmg * 0.35); c.fx('stake'); } }, { mass: 12, tip: 'ball', color: '#a5b33a', build: 'gai', weak: ['vangsan','thieu','hutmau','binhdien'], art: 'enc-rival-durian' }),
  T('dia-cau', 'Quả Địa Cầu', 4, 'Trọng Lực', 'Mỗi 4 giây hút bạn vào rồi húc.', { cd(c) { c.pull(1.8); c.fx('magnet'); } }, { mass: 14, tip: 'semi', cd: 4, color: '#2d8fd8', build: 'binhdien', weak: ['nangky','gai','tuthieu','docco'], art: 'enc-rival-globe' }),
  T('ta-vang', 'Tạ Vàng', 5, 'Cú Đấm Thép', 'Cú nặng gây thêm 14 sát thương.', { heavy(c) { c.dmg(14 * c.me.scale); c.fx('hammer'); } }, { mass: 22, tip: 'flat', color: '#ffc53d', build: 'docco', weak: ['bongma','tunghung','khoacung','ngannhat'], art: 'enc-rival-dumbbell' }),
  T('noi-com', 'Nồi Cơm Điện', 6, 'Chín Rồi!', 'Nấu 9 giây rồi bật nắp: phun hơi 28 sát thương và đẩy văng.', { cd(c) { c.dmg(28 * c.me.scale); c.push(1.9); c.fx('steam'); } }, { mass: 13, tip: 'semi', cd: 9, color: '#f1f1f1', build: 'thieu', weak: ['chimang','phao','docco','guong','daquay'], art: 'enc-rival-rice-cooker' }),
  T('pha-le', 'Pha Lê Cổ', 7, 'Khúc Xạ', 'Né 25% đòn, mỗi lần né phản 8.', { init(c) { c.stat('evade', 0.25); }, evaded(c) { c.dmg(8 * c.me.scale); c.fx('mirror'); } }, { mass: 11, tip: 'sharp', color: '#8ff2ff', build: 'guong', weak: ['daquay','guong','quanan','nangky'], art: 'enc-boss-crystal' }),
  T('hac-thiet', 'Hắc Thiết Quỷ', 8, 'Quỷ Nộ', 'Dưới nửa khoá: đòn mạnh hơn 50%, nhanh hơn 40%.', { click(c) { if (!c.part.dead && c.me.lock < c.me.lockMax / 2) { c.part.dead = 1; c.stat('atk', 0.5); c.me.haste = 1.4; c.fx('demon-rage'); } } }, { mass: 16, tip: 'flat', color: '#3a3f4c', build: 'tuthieu', weak: ['chusotien','quanan','dannhac','tuthieu','chimang'], art: 'enc-boss-black-iron' }),
  ...PACK_RIVALS,
];
export const RIVAL = Object.fromEntries(RIVALS.map((r) => [r.id, r]));
