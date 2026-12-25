// Quà riêng của linh thú, là một trong ba ô khi lên cấp và ở mốc thắng. `text` tối đa 8 chữ, ba ô cộng cả tên tối đa 25 chữ; `icon` là mã trong TOKENS (js/ui/brief.js).
// do(run) trả { phase } khi còn phải chọn tiếp, giống do của sự kiện.
const G = (id, name, text, icon, act) => ({ id, name, text, icon, do: act });
const ring = (p) => p.slot === 'ring';
const charm = (id) => (r) => (r.s.ring.length ? { phase: { kind: 'charm', opts: [id] } } : r.gain({ gold: 5 }));
const own = (r) => r.offerTraining((t) => t.beast === r.s.beast, 3);
const outs = (r) => Math.min(5, r.s.hist.filter((h) => h.won && h.how === 'out').length);

export const BEAST_GIFT = {
  'chu-tuoc': [
    G('hoi-lua', 'Hơi Thở Phượng', 'Dán Bùa Cháy lên một món', 'burn', charm('chay')),
    G('long-phuong', 'Lông Phượng', 'Vào trận thêm 10 Nộ', 'rage', (r) => r.gain({ rage: 10 })),
    G('ca-phuong', 'Khúc Ca Phượng', 'Học bí kíp Chu Tước', 'skill', own),
  ],
  'thanh-long': [
    G('rau-rong', 'Râu Rồng', 'Dán Bùa Lôi lên một món', 'charge', charm('loi')),
    G('ngoc-rong', 'Ngọc Rồng', 'Chọn một món Sét bậc cao', 'set', (r) => r.offerParts(3, (p) => ring(p) && p.el === 'set', { boost: 1 })),
    G('van-rong', 'Vần Rồng', 'Học bí kíp Thanh Long', 'skill', own),
  ],
  'bach-ho': [
    G('vuot-ho', 'Vuốt Hổ', 'Dán Bùa Phong lên một món', 'push', charm('phong')),
    G('loc-rung', 'Lộc Rừng', '4 vàng, thêm 3 mỗi lần đánh văng', 'gold', (r) => r.gain({ gold: 4 + 3 * outs(r) })),
    G('tieng-gam', 'Tiếng Gầm', 'Học bí kíp Bạch Hổ', 'skill', own),
  ],
  'huyen-vu': [
    G('mai-cu', 'Mảnh Mai Cũ', 'Dán Bùa Hộ Thân lên một món', 'shield', charm('giap')),
    G('goc-nui', 'Góc Núi', 'Thêm nhiều khoá tối đa', 'lock', (r) => r.gain({ lock: Math.round(r.hpGift() * 1.8) })),
    G('loi-rua', 'Lời Rùa Già', 'Học bí kíp Huyền Vũ', 'skill', own),
  ],
  'cuu-vi-ho': [
    G('long-ho', 'Lông Hồ Ly', 'Dán Bùa Hút Hồn', 'drain', charm('hut')),
    G('do-trom', 'Đồ Trộm Được', 'Chọn món của linh thú khác', 'again', (r) => r.offerParts(3, ring, { boost: 1, any: 2 })),
    G('chuyen-ho', 'Chuyện Hồ Ly', 'Học bí kíp Hồ Ly', 'skill', own),
  ],
};
