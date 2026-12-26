// Ba kiểu con quay: CÔNG thắng BÀO, BÀO thắng THỦ, THỦ thắng CÔNG. Mỗi món một kiểu; kiểu của con quay là kiểu có nhiều món nhất, hoà thì Cân bằng.
// Khắc nhau bằng ba luật nhìn thấy được trong trận (sim/match.js, chỉ bật ở giải nhỏ), không phải bằng phần trăm giấu sau lưng:
//   hất   (Công > Rút máu)  món Công đánh trúng: một phần lửa và độc trên mình văng ngược vào địch.  sự kiện `douse` { side, n, part }
//   khựng (Thủ > Công)  món Công đánh vào Giáp: món đó khựng một nhịp, chưa đánh tiếp được.       sự kiện `jam`   { side, t, part }
//   chảy  (Rút máu > Thủ)   lửa và độc cắn vào con đang có Giáp: Giáp chảy thêm một phần.            sự kiện `melt`  { side, n }
export const TYPES = ['cong', 'ben', 'thu'];
/** Kiểu này thắng kiểu nào, và thua kiểu nào. */
export const BEATS = { cong: 'ben', ben: 'thu', thu: 'cong' }, LOSES = { ben: 'cong', thu: 'ben', cong: 'thu' };
/** Số của ba luật. douse: phần lửa độc văng ra mỗi cú (Big: giải 3, 4, nơi món to và đánh thưa hơn), back: mỗi điểm văng gây bấy nhiêu sát thương | jam: khựng mấy giây | melt: mỗi điểm lửa độc cắn làm chảy thêm bấy nhiêu Giáp | all: 1 là bật cả ở trò chơi đầy đủ (giải 5), mặc định tắt. */
export const TRI = { douse: 0.11, douseBig: 0.9, back: 1.7, jam: 1.3, melt: 0.7, all: 0 };
const VT = { cut: 'cong', ram: 'cong', zap: 'cong', shield: 'thu', freeze: 'thu', burn: 'ben', poison: 'ben' };
export const typeOfVerb = (v) => VT[v] || null;
export const VERBS_OF = { cong: ['cut', 'ram', 'zap'], ben: ['burn', 'poison'], thu: ['shield', 'freeze'] };
// Món nói bằng gì thì thuộc kiểu đó: đốt, độc, hút sức quay là Rút máu; giáp, vá khoá, băng, né là Thủ; món chỉ giúp món khác thì không có kiểu; còn lại là Công.
const L = (s) => s.split(' '), PT = {};
for (const id of L('nanh-than long-vu-ruc canh-phuong da-lua rang-doi cao-su-den than-to-ong den-troi bep-than-hoa ot-hiem duoi-cao nui-lua mat-troi nhang-vong dau-lan ran-luc oc-sen la-ngon binh-ruou-ran am-sac dam-lay thung-phuy binh-axit ong-vo-ve to-ong ong-tiem trung-ky-sinh nam-doc con-ret binh-xit xa-vuong vac-ngu-doc nhiet-ke may-say dia-doi gieng-can bach-tuoc banh-xeo met-bun-dau vo-sau-rieng dong-ho-cat')) PT[id] = 'ben';
for (const id of L('cau-chi trong-dong gach-bat-trang mai-rua da-ong re-da mat-na-tuong keo-deo thuy-ngan chay-gia bong-doi noi-pho que-kem tu-da dieu-giay coc-ngam-tien cuc-gach-xep-hang banh-chung nghe-da nha-ong xe-rua ruong-bac-thang thanh-co-loa hinh-nhan ca-noc may-khau may-ep-mia lau-cu-lao')) PT[id] = 'thu';
for (const id of L('guong-vo cau-dao chuong-gio chuong-cua cot-dien du-quay voi-rong phao-thi ban-cau-co binh-nhot')) PT[id] = null;
export const typeOf = (id) => (id in PT ? PT[id] : 'cong');
/** Trò riêng của địch giải 1, 2 cũng tính như một món (ôm và giáp là Thủ, đá và đâm là Công). */
const TRICK = { 'vit-vang': 'ben', 'banh-bao': 'thu', 'ga-choi': 'cong', 'gau-bong': 'thu', nhim: 'ben', 'keo-mut': 'cong', 'nho-tim': 'ben', 'but-chi': 'cong', 'lat-dat': 'thu', 'am-sieu-toc': 'ben', 'tu-lanh': 'thu' };
/** Kiểu của địch giải 3, 4, đo bằng trận thật (tools/types.mjs foe, BIG=1, 75 hạt mỗi kiểu): trò riêng của chúng nặng hơn món đang đeo nên không đếm món. 'can': không sợ kiểu nào hơn hẳn. */
export const BIG_TYPE = {};
for (const id of L('ban-nao com-pa cuc-tay dau-lan dia-cua ga-choi keo-mut keo-tho-may lon-nuoc-ngot may-xay meo-than-tai yo-yo')) BIG_TYPE[id] = 'cong';
for (const id of L('bot-bien chan-tinh chao-ran chom-chom den-kho hac-thiet nho-tim truc-thang tu-lanh')) BIG_TYPE[id] = 'ben';
for (const id of L('bach-tuoc banh-bao bua-dinh ca-noc cho-ben-thanh chua-mot-cot da-tang gach-xep gau-bong hop-he keo-cao-su ong-dia pha-le tac-ke thap-rua tra-sua trung-kinh xe-lu')) BIG_TYPE[id] = 'thu';
for (const id of L('am-sieu-toc banh-mi-thit bap-rang bo-hung but-chi cay-da con-doi dia-cau dong-ho-bao-thuc hai-dang heo-dat kem-oc-que lat-dat lo-vi-song luon-dien may-khoan nhim noi-com o-khoa robot-cot rubik sau-rieng ta-vang to-pho trong-boi tuong-ot vit-vang xe-cuu-hoa xich-lo')) BIG_TYPE[id] = 'can';
/** Kiểu của cả con quay: 'cong' | 'ben' | 'thu', hoặc 'can' (Cân bằng) khi hoà hay chưa có món nào. */
export function typeOfTop(spec) { if (spec?.type) return spec.type; const n = { cong: 0, ben: 0, thu: 0 }; for (const r of spec?.ring || []) { const t = typeOf(r.id); if (t) n[t]++; } if (spec?.rival && TRICK[spec.rival]) n[TRICK[spec.rival]]++; const [a, b] = TYPES.map((t) => [t, n[t]]).sort((x, y) => y[1] - x[1]); return a[1] > b[1] ? a[0] : 'can'; }
/** Động từ đánh thắng từng địch giải 1, 2, đo bằng tools/types.mjs foe, xếp từ sợ nhất. */
export const FEAR = {"banh-bao": ["poison", "burn"], "vit-vang": ["ram", "zap", "cut"], "ga-choi": ["shield", "freeze"], "gau-bong": ["burn", "poison"], "nhim": ["ram", "zap", "cut"], "keo-mut": ["shield", "freeze"], "nho-tim": ["cut", "ram", "zap"], "but-chi": ["freeze", "shield"], "lat-dat": ["burn", "poison"], "am-sieu-toc": ["zap", "cut", "ram"], "tu-lanh": ["burn", "poison"]};
/** Động từ mà địch này sợ, để hiện "Sợ:". Cân bằng thì không sợ gì. */
export const fearOf = (foe) => (!foe?.tri && FEAR[foe?.rival]) || VERBS_OF[LOSES[typeOfTop(foe)]] || [];
