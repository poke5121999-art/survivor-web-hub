// Nhiệm vụ in trên món: làm xong thì món biến hoá (`to`) hoặc được quà (`gift`). Nhánh nào xong trước thì ăn, nhánh kia mất.
// Luật và khuôn: docs/PACKS.md mục Nhiệm vụ. Bộ đếm nằm ở it.q, do run.js giữ.
// when(run, e, x): x = { it, loc } là chính món mang nhiệm vụ. Chỉ đọc trạng thái, không tung xúc xắc, không sửa gì.
// `to` luôn cùng chỗ lắp, cùng số cung với món gốc để đang nằm trên vòng vẫn vừa (riêng Trứng Gà nằm rương nên nở ra gì cũng được).
import { PART } from './part-ref.js';

// ── nhìn bàn đồ
/** Món vòng đang chiếm chỗ: chính nó, hoặc món chủ nếu nó đang được khảm. Nằm rương thì không có. */
const body = (r, x) => (x.loc.zone === 'ring' ? x.it : x.loc.zone === 'inlay' ? r.s.ring.find((h) => h.in?.includes(x.it)) : null);
/** Mọi món kề nó, tính như trong trận: hai bên, món đang khảm chung, và đồ khảm của hai bên. */
const near = (r, x) => {
  const b = body(r, x); if (!b) return []; const o = r.occupied(), n = PART[b.id].size, l = new Set([b, o[(b.at + n) % 6], o[(b.at + 5) % 6]].filter(Boolean));
  return [...l].flatMap((h) => [h, ...(h.in || [])]).filter((it) => it !== x.it);
};
const arcs = (r, x, d) => { const b = body(r, x), o = r.occupied(); return b ? Array.from({ length: PART[b.id].size }, (_, i) => o[(b.at + i + d) % 6]).filter((q) => q !== b) : null; };
const beside = (f, k = 1) => (r, e, x) => near(r, x).filter((it) => f(PART[it.id])).length >= k;
/** Trên con quay có đủ k món khác thoả f (tính cả thân và đồ khảm, không tính rương). */
const wears = (f, k) => (r, e, x) => isOn(r, x) && r.all().filter((y) => y.it !== x.it && y.loc.zone !== 'bench' && f(PART[y.it.id]) && !(y.loc.zone === 'inlay' && r.s.bench.some((h) => h.uid === y.loc.host))).length >= k;
/** Đang lắp trên con quay (kể cả khảm trong món đang lắp), không phải nằm rương. */
const isOn = (r, x) => x.loc.zone !== 'bench' && (x.loc.zone !== 'inlay' || !!body(r, x)), worn = (r, e, x) => isOn(r, x);
const facing = (r, e, x) => !!arcs(r, x, 3)?.some(Boolean);
const facingNone = (r, e, x) => { const l = arcs(r, x, 3); return !!l && !l.some(Boolean); };
const bothSides = (r, e, x) => { const b = body(r, x), o = r.occupied(); if (!b) return false; const p = o[(b.at + 5) % 6], q = o[(b.at + PART[b.id].size) % 6]; return !!p && !!q && p !== b && q !== b; };
const free = (r) => r.open - r.s.ring.reduce((n, it) => n + PART[it.id].size, 0);
/** Cung ngay cạnh nó đã mở mà còn trống. */
const gap = (r, e, x) => { const b = body(r, x); if (!b) return false; const o = r.occupied(); return [(b.at + 5) % 6, (b.at + PART[b.id].size) % 6].some((i) => i < r.open && !o[i]); };
const bagged = (r, e, x) => x.loc.zone === 'bench';
const set = (r, e, x) => x.loc.zone === 'inlay';
const tag = (t) => (p) => p.tags.includes(t), el = (k) => (p) => p.el === k, size = (n) => (p) => p.slot === 'ring' && p.size === n;
const bought = (f) => (r, e) => !!e.it && f(PART[e.it.id]);
const ko = (how) => (r, e, x) => e.how === how && isOn(r, x);
/** Vừa hạ con khó nhất trong ba con quay dị (hoặc trùm). */
const hardest = (r, e, x) => isOn(r, x) && r.s.phase.rival?.hard === 2;
const all = (...l) => (r, e, x) => l.every((f) => f(r, e, x));

const Q = (id, text, n, on, when, end) => ({ id, text, n, on, ...(when && { when }), ...end });
const to = (id) => ({ to: id }), gift = (g) => ({ gift: g });

export const QUEST = {
  // ── Lửa
  'nanh-than': [Q('nanh-doi', 'Thắng khi cung đối diện có món', 4, 'won', facing, to('duoi-cao')), Q('nanh-lua', 'Thắng khi kề món Lửa', 5, 'won', beside(el('lua')), gift({ charm: 'chay' }))],
  'da-lua': [Q('dalua-no', 'Mua 4 món Nổ', 4, 'anyBought', bought(tag('no')), to('bat-lua-ga')), Q('dalua-kho', 'Thắng quay dị khó nhất', 2, 'won', hardest, gift({ charm: 'toc' }))],
  'binh-ga': [Q('ga-lua', 'Làm địch bung khi kề món Lửa', 4, 'ko', all(ko('burst'), beside(el('lua'))), gift({ charm: 'chay' })), Q('ga-bep', 'Thắng khi kề món Đồ Ăn', 4, 'won', beside(tag('an')), to('noi-ap-suat'))],
  'bap-nuong': [Q('bap-an', 'Thắng khi kề món Đồ Ăn', 4, 'won', beside(tag('an')), gift({ grow: 5 }))],
  // ── Sét
  'kim-thu-loi': [Q('kim-kho', 'Thắng quay dị khó nhất', 2, 'won', hardest, to('luon-dien')), Q('kim-set', 'Thắng khi kề món Sét', 4, 'won', beside(el('set')), gift({ charm: 'loi' }))],
  'dao-xung': [Q('xung-kham', 'Khảm trong món to đủ 2 sáng', 2, 'dayStart', set, gift({ charm: 'sat' })), Q('xung-luoi', 'Thắng khi kề món Lưỡi', 3, 'won', beside(tag('luoi')), gift({ charm: 'doi' }))],
  'cau-dao': [Q('caudao-may', 'Thắng khi kề hai món Máy', 3, 'won', beside(tag('may'), 2), gift({ charm: 'thuc' })), Q('caudao-nguoi', 'Thắng người chơi 2 trận', 2, 'wonPvp', worn, to('nhiet-ke'))],
  'que-kem': [Q('kem-may', 'Thắng khi kề món Máy', 4, 'won', beside(tag('may')), to('nhiet-ke')), Q('kem-kham', 'Khảm trong món to đủ 2 sáng', 2, 'dayStart', set, gift({ charm: 'bang' }))],
  'cong-to': [Q('congto-may', 'Thắng khi lắp 3 món Máy khác', 4, 'won', wears(tag('may'), 3), gift({ charm: 'loi' })), Q('congto-doi', 'Đổi hàng ở sạp 9 lần', 9, 'reroll', null, to('may-dien-tu'))],
  'bien-ap': [Q('bienap-doi', 'Thắng khi cung đối diện có món', 4, 'won', facing, gift({ charm: 'toc' }))],
  // ── Gió
  'chong-chong': [Q('chong-vang', 'Đánh văng địch 2 lần', 2, 'ko', ko('out'), gift({ charm: 'phong' })), Q('chong-trong', 'Thắng khi còn trống hai cung', 3, 'won', (r, e, x) => isOn(r, x) && free(r) >= 2, to('dieu-giay'))],
  'sao-dieu': [Q('sao-nhac', 'Thắng khi kề món Nhạc', 3, 'won', beside(tag('nhac')), gift({ charm: 'thuc' })), Q('sao-vang', 'Đánh văng địch 1 lần', 1, 'ko', ko('out'), to('du-luon'))],
  'mong-ho': [Q('mong-luoi', 'Thắng khi kề món Lưỡi', 3, 'won', beside(tag('luoi')), to('bu-me-rang')), Q('mong-nguoi', 'Thắng người chơi 2 trận', 2, 'wonPvp', worn, gift({ charm: 'doi' }))],
  'gang-dam': [Q('gang-vang', 'Đánh văng địch 2 lần', 2, 'ko', ko('out'), gift({ charm: 'phong' })), Q('gang-thu', 'Thắng khi kề món Thú', 4, 'won', beside(tag('thu')), to('cao-cao'))],
  'thuyen-buom': [Q('buom-trong', 'Thắng khi cung đối diện trống', 4, 'won', facingNone, gift({ charm: 'toc' }))],
  'dan-co': [Q('co-nho', 'Mua 9 món một cung', 9, 'anyBought', bought(size(1)), gift({ tier: 1 }))],
  // ── Đất
  'mai-rua': [Q('mai-dat', 'Thắng khi kề món Đất', 4, 'won', beside(el('dat')), gift({ charm: 'giap', lock: 20 })), Q('mai-kho', 'Thắng quay dị khó nhất', 1, 'won', hardest, to('cua-da'))],
  'sung-trau': [Q('sung-thua', 'Thua 2 trận', 2, 'lost', worn, to('u-moi')), Q('sung-trong', 'Thắng khi kề cung trống', 3, 'won', gap, to('chau-xuong-rong'))],
  'banh-chung': [Q('chung-de', 'Để trong rương 3 sáng', 3, 'dayStart', bagged, gift({ lock: 45, gold: 4 })), Q('chung-thu', 'Thắng khi kề món Thú', 4, 'won', beside(tag('thu')), gift({ charm: 'giap' }))],
  'cuc-gach-xep-hang': [Q('gach-trong', 'Thắng khi kề cung trống', 4, 'won', gap, gift({ charm: 'giap' })), Q('gach-dat', 'Thắng khi kề hai món Đất', 4, 'won', beside(el('dat'), 2), to('gach-bat-trang'))],
  'trung-ga': [Q('trung-choi', 'Thắng 4 trận', 4, 'won', null, to('ga-gio'))], // nhánh kia có sẵn trong món: để đủ sáng thì nở Gà Mái
  // ── Ám
  'rang-doi': [Q('rang-can', 'Thắng nhờ địch cạn sức quay', 2, 'ko', ko('spin'), gift({ charm: 'hut' })), Q('rang-thu', 'Thắng khi kề món Thú', 4, 'won', beside(tag('thu')), to('qua-mo'))],
  'guong-vo': [Q('guong-to', 'Thắng khi kề món 3 cung', 4, 'won', beside(size(3)), gift({ charm: 'doi' })), Q('guong-doi', 'Thắng khi cung đối diện có món', 4, 'won', facing, to('phao-thi'))],
  'tien-am-phu': [Q('tien-can', 'Thắng nhờ địch cạn sức quay', 2, 'ko', ko('spin'), to('bup-be-ghim')), Q('tien-de', 'Để trong rương 2 sáng', 2, 'dayStart', bagged, to('hinh-nhan'))],
  // ── Độc
  'la-ngon': [Q('ngon-kham', 'Khảm trong món to đủ 2 sáng', 2, 'dayStart', set, gift({ charm: 'doc' })), Q('ngon-thua', 'Thua 2 trận', 2, 'lost', null, to('am-sac'))],
  'bo-cap': [Q('cap-doc', 'Thắng khi kề món Độc', 4, 'won', beside(el('doc')), gift({ charm: 'doc' })), Q('cap-luoi', 'Thắng khi kề món Lưỡi', 4, 'won', beside(tag('luoi')), to('ran-luc'))],
  'to-ong': [Q('ong-thu', 'Thắng khi lắp 2 món Thú khác', 3, 'won', wears(tag('thu'), 2), to('con-ret')), Q('ong-thua', 'Thua 2 trận', 2, 'lost', worn, to('ca-noc'))],
  // ── Thép
  'oc-long': [Q('oc-thua', 'Thua 2 trận', 2, 'lost', worn, gift({ tier: 1, lock: 15 })), Q('oc-luoi', 'Thắng khi kề món Lưỡi', 3, 'won', beside(tag('luoi')), to('ban-nao'))],
  'dao-lam': [Q('lam-luoi', 'Thắng khi kề hai món Lưỡi', 3, 'won', beside(tag('luoi'), 2), gift({ charm: 'sat' })), Q('lam-kham', 'Khảm trong món to đủ 2 sáng', 2, 'dayStart', set, gift({ charm: 'doi' }))],
  'dong-xu-co': [Q('xu-giau', 'Sáng ra có từ 20 vàng', 2, 'dayStart', (r) => r.s.gold >= 20, gift({ charm: 'vang', val: 4 })), Q('xu-de', 'Để trong rương 2 sáng', 2, 'dayStart', bagged, to('hu-vang'))],
  'hu-vang': [Q('hu-giu', 'Để trong rương 3 sáng', 3, 'dayStart', bagged, gift({ val: 10 })), Q('hu-ban', 'Bán 3 món từ bậc Bạc', 3, 'sold', (r, e) => e.it?.tier >= 1, to('con-dau'))],
  'banh-mi': [Q('mi-an', 'Mua 4 món Đồ Ăn', 4, 'anyBought', bought(tag('an')), gift({ grow: 6 })), Q('mi-moc', 'Để trong rương 2 sáng', 2, 'dayStart', bagged, to('nam-doc'))],
  'trong-com': [Q('com-giua', 'Thắng khi hai bên đều có món', 4, 'won', bothSides, gift({ charm: 'thuc' })), Q('com-thay', 'Ghé 2 thầy dạy', 2, 'visit', (r, e) => e.teacher, gift({ tier: 1 }))],
  'binh-nhot': [Q('nhot-may', 'Thắng khi kề hai món Máy', 3, 'won', beside(tag('may'), 2), gift({ charm: 'toc' })), Q('nhot-doi', 'Thắng khi cung đối diện có món', 4, 'won', facing, to('day-cu-roa'))],
  'doc-co-kiem': [Q('kiem-mot', 'Thắng khi vòng chỉ có món này', 4, 'won', (r, e, x) => x.loc.zone === 'ring' && r.s.ring.length === 1, gift({ charm: 'hacdieu' })), Q('kiem-luoi', 'Thắng khi lắp 2 món Lưỡi khác', 4, 'won', wears(tag('luoi'), 2), gift({ charm: 'sat' }))],
  'banh-da': [Q('da-kin', 'Thắng khi vòng không còn trống', 4, 'won', (r, e, x) => isOn(r, x) && free(r) === 0, gift({ charm: 'toc' }))],
};
