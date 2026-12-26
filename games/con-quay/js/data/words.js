// Mọi chữ người chơi đọc ở các giải nhỏ (giải 1 tới 4) nằm hết ở đây; thêm tiếng nào thì thêm một cột cùng khoá rồi gọi setLang.
// Tên món, tên linh thú, tên địch thật nằm ở bảng dữ liệu của chúng (parts.js, beasts.js, rivals2.js), không chép lại ở đây.
// {x} là chỗ điền. Giải 1 và 2: mỗi màn tối đa 8 chữ, nên các câu ở đây phải ngắn như vậy ở mọi thứ tiếng.
export const WORDS = {
  vi: {
    go: 'QUAY!', again: 'Đánh lại', revenge: 'Giật lại {it}!', robbed: '{foe} giật mất {it}!', tha_teach: 'Bấm khi hai vòng khít', next: 'Tiếp', why: '{n} món {verb}: {sum}', why0: '{verb}: {sum}', lost_burst: 'VỠ RỒI', lost_out: 'VĂNG RỒI', lost_spin: 'HẾT ĐÀ', lost_time: 'KIỆT SỨC', won_time: 'KIỆT SỨC!', won_burst: 'BUNG!', won_out: 'VĂNG SÂN!', won_spin: 'CẠN SỨC!', bolt: 'ĐỘ!', choose: 'Chọn 1 món', sell: 'Bán', open: 'Mở', more: 'Chơi tiếp', set: 'Đi thôi', power: 'SỨC', me: 'Bạn', menu: 'Cài đặt', play: 'Chơi',
    // trận: nút ra chiêu cuối, điểm canh, dây cót
    tha: 'THẢ!', early: 'SỚM!', late: 'TRỄ!', perfect: 'CHUẨN!', counter: 'PHẢN ĐÒN!', over: 'NÉN +{n}%!', block: 'CHẶN!', cord: 'CĂNG DÂY!',
    peekFoe: 'Xem địch', peekMe: 'Xem mình', fightN: 'Trận {n}', chest: 'Rương, {n} trên {max} ô', saved: 'Lượt đang chơi được lưu lại', toTitle: 'Về màn chờ', all: 'Mở hết mọi thứ', allBtn: 'Mở hết', broke: 'Trận đấu gặp lỗi, vào lại nhé.',
    noPick: 'Không chọn được lúc này.', full: 'Hết lỗ rồi, bán bớt một món.', noLeave: 'Không rời được lúc này.', noFight: 'Không có trận nào.', chestFull: 'Rương đã đầy. Bán bớt một món trước.',
    cup: 'Giải', league1: 'Giải Ao Làng', league2: 'Giải Chợ Phiên', league3: 'Giải Huyện', league4: 'Giải Tỉnh', league5: 'Thần Thú', foe1: 'Nắp Keng',
    // con quay cuối giải tên là: linh thú + một trong các chữ này, theo hệ nhiều nhất
    topName: '{beast} {epi}', lua: 'Rực Lửa', set_: 'Sấm Sét', gio: 'Cuồng Phong', dat: 'Bàn Thạch', am: 'Bóng Đêm', bang: 'Băng Giá', doc: 'Kịch Độc', thep: 'Mình Đồng',
    // động từ trên thẻ món và mối nối giữa hai món kề nhau (data/verbs.js)
    v_burn: 'Đốt', v_poison: 'Độc', v_shield: 'Đỡ', v_cut: 'Chém', v_ram: 'Húc', v_freeze: 'Băng', v_zap: 'Giật', v_heal: 'Hồi', v_drain: 'Hút', v_dmg: 'Đánh', v_push: 'Đẩy', v_stun: 'Choáng', v_spin: 'Quay', v_evade: 'Né', v_crit: 'Chí mạng',
    l_same_burn: 'Cháy to', l_same_poison: 'Ngấm sâu', l_same_shield: 'Tường dày', l_same_cut: 'Chém liền', l_same_ram: 'Húc dồn', l_same_freeze: 'Đông cứng', l_same_zap: 'Giật mạnh', l_thorn: 'Gai', l_fume: 'Khói độc', l_crack: 'Đập vỡ',
    // địch làm gì, một chữ cạnh tên nó ở màn chờ
    d_shield: 'Đỡ', d_cut: 'Chém', d_big: 'To xác', d_evade: 'Né', d_thorn: 'Gai', d_boom: 'Nổ', d_crit: 'Nhọn', d_stay: 'Lì', d_burn: 'Nóng', d_freeze: 'Băng', d_reach: 'Vươn', done: 'Xong', move: 'Đổi chỗ',
    'rv:gau-bong': 'Gấu', 'rv:keo-mut': 'Kẹo Mút',
    // địch khoe trước trận (tối đa sáu chữ) và càu nhàu khi vỡ (tối đa bốn chữ)
    'bg:vit-vang': 'Ta chưa từng ướt lông.', 'bg:banh-bao': 'Nhân thịt đây, ai dám?', 'bg:ga-choi': 'Sáng nào ta cũng thắng.', 'bg:gau-bong': 'Ôm một cái là xong.', 'bg:nhim': 'Sờ thử đi, mềm lắm.', 'bg:keo-mut': 'Liếm xong mới được đánh.', 'bg:nho-tim': 'Đụng ta, giặt áo mệt.', 'bg:but-chi': 'Ta đã nháp trước trận.', 'bg:lat-dat': 'Cả đời ta chưa nằm.', 'bg:am-sieu-toc': 'Ba phút nữa ta sôi.', 'bg:tu-lanh': 'Mở cửa nhớ đóng lại.',
    'gr:nap-keng': 'Nắp chai thôi mà!', 'gr:vit-vang': 'Ướt lông rồi...', 'gr:banh-bao': 'Lòi nhân rồi...', 'gr:ga-choi': 'Mai gáy lại!', 'gr:gau-bong': 'Bung chỉ rồi...', 'gr:nhim': 'Rụng hết gai...', 'gr:keo-mut': 'Gãy que rồi!', 'gr:nho-tim': 'Thành nước ép...', 'gr:but-chi': 'Gãy ngòi, gọt lại.', 'gr:lat-dat': 'Nằm cũng êm.', 'gr:am-sieu-toc': 'Cạn nước rồi...', 'gr:tu-lanh': 'Mất điện rồi...',
    // thói quen của địch, tối đa năm chữ, từ trận 4: người chơi tự suy ra nên khắc bằng gì
    'hb:vit-vang': 'Né nhanh, ngấm độc dần', 'hb:banh-bao': 'Đỡ dày, chậm chạp', 'hb:ga-choi': 'Chém dồn, da mỏng', 'hb:gau-bong': 'Ôm trúng là giật món', 'hb:nhim': 'Đụng vào là đau', 'hb:keo-mut': 'Tay dài, vỏ mỏng', 'hb:nho-tim': 'Ngấm độc, vỡ là nổ', 'hb:but-chi': 'Đâm rất đau, vỏ mỏng', 'hb:lat-dat': 'Ngã rồi lại dậy', 'hb:am-sieu-toc': 'Càng lâu càng nóng', 'hb:tu-lanh': 'Đông cứng món của bạn',
    // thua vì đâu: nói nguyên nhân, không nói cách chữa
    c_main: '{who} {act} mất {n}', c_jam: '{it} bị Giáp chặn {n} lần', c_douse: 'Lửa độc bị hất ngược {n}', c_melt: 'Giáp bị đốt chảy {n}', c_miss: 'Đánh hụt {n} lần', c_spin: 'Bạn hết đà trước', c_time: 'Hết giờ, {who} còn khoẻ hơn', lose_l: 'mất {l}', gain_l: 'thêm {l}', last_f: 'Trận vừa rồi', cure: '{l} trị được.', w_same: 'gần như cũ', w_bad: 'bị {who} khắc', w_beat: 'khắc {who}', w_up: '+ lên bậc', w_split: 'chia bớt đòn', worn: '{who} còn trầy', hold: 'bám sân', hole5: 'Thêm 1 lỗ', ultSet: 'Tự tung chiêu', on: 'Bật', off: 'Tắt', or: 'hoặc', c_out: 'Bạn văng khỏi sân. Món nặng bám sân',
    build: '{a} cạnh {b}: {link} {n}', opens: 'Mở: {l}', open2: 'Sạp hàng, thêm 1 lỗ', open3: 'Thân quay, rương đồ', open4: 'Thế phóng, sự kiện', open5: 'Năm linh thú, mười ngày', flip: 'Lật hàng',
    // diễn cho hiểu, tối đa bốn chữ
    say_ram: 'Đâm mạnh, hất văng', say_cut: 'Nhiều nhát liên tiếp', say_shield: 'Chặn bớt đòn đánh', say_burn: 'Cháy dần từng giây', say_poison: 'Ngấm độc, khó né', say_freeze: 'Địch đứng hình', say_zap: 'Giật từ xa', say_same: 'Hai món cùng mạnh lên', say_thorn: 'Gai: ai húc vào thì đau', say_fume: 'Khói độc: lửa độc cộng dồn', say_crack: 'Đập vỡ: đóng băng rồi đập',
    say_d_shield: 'Vỏ dày, khó thủng', say_d_cut: 'Chạm là bị cào', say_d_big: 'To, khó hất văng', say_d_evade: 'Hay né đòn húc', say_d_thorn: 'Đụng vào là đau', say_d_boom: 'Vỡ ra là nổ', say_d_crit: 'Đâm trúng, rất đau', say_d_stay: 'Ngã rồi lại dậy', say_d_burn: 'Phun hơi nóng rát', say_d_freeze: 'Làm món đứng hình', say_d_reach: 'Đánh được từ xa',
    // kết liễu: chữ theo đúng cú cuối
    end_burn: 'CHÁY RỤI!', end_poison: 'TAN CHẢY!', end_cut: 'CHẺ ĐÔI!', end_ram: 'BẸP DÍ!', end_ult: 'BUNG!', end_out: 'BAY RỒI!', end_spin: 'HẾT HƠI!', end_time: 'HẾT GIỜ!',
    late_run: 'NƯỚC RÚT!', douse: 'Hất lửa', jam: 'Khựng', melt: 'Chảy giáp', ty_cong: 'Công', ty_thu: 'Thủ', ty_ben: 'Rút máu', ty_can: 'Cân', say_t_cong: 'Công dập được Rút máu', say_t_thu: 'Thủ chặn đứng Công', say_t_ben: 'Rút máu ngấm qua Thủ',
    // kèo: ai dễ thắng hơn, đo bằng cách đánh thử
    keo_good: 'Kèo thơm', keo_edge: 'Nhỉnh hơn', keo_even: 'Ngang cơ', keo_weak: 'Hơi đuối', keo_hard: 'Kèo khó', next_foe: 'Kế tiếp', fear: 'Sợ',
    // một câu sau trận: món giỏi nhất của mình, hoặc thứ đã đánh gục mình và món còn thiếu
    say_won: '{who} {act} {n}', say_lost: 'Thiếu {need}!', say_out: 'Bị hất văng. Thiếu {need}!', say_spin: 'Cạn sức quay. Thiếu {need}!',
    act_burn: 'đốt', act_poison: 'cắn độc', act_shield: 'đỡ', act_cut: 'chém', act_ram: 'húc', act_freeze: 'đông', act_zap: 'giật', act_ult: 'lao tới',
    'sv:vit-vang': 'Vịt', 'sv:banh-bao': 'Bánh Bao', 'sv:ga-choi': 'Gà', 'sv:gau-bong': 'Gấu', 'sv:nhim': 'Nhím', 'sv:keo-mut': 'Kẹo', 'sv:nho-tim': 'Nho', 'sv:but-chi': 'Bút', 'sv:lat-dat': 'Lật Đật', 'sv:am-sieu-toc': 'Ấm', 'sv:tu-lanh': 'Tủ',
    // giải 3 và 4: nhiều hiệp với một địch (ui/form3.js, ui/form4.js)
    roundN: 'HIỆP {n}', round_won: 'THẮNG HIỆP {n}', round_lost: 'THUA HIỆP {n}', set_won: 'THẮNG {n}', set_lost: 'THUA {n}', best: 'Hay nhất', rule_3: 'Ai thắng phải treo món hay nhất', rule_4: 'Con này ngã, con kia nhảy vào', pair: 'XẾP ĐỘI', back: 'Về xưởng', hole: 'Lỗ {n}', no_full: 'Không vừa chỗ này', no_bag: 'Rương đầy', no_busy: 'Đang giữa trận', no_gone: 'Món không còn', no_off: '', relay_me: 'DỰ BỊ VÀO SÂN!', relay_foe: 'ĐỊCH RA DỰ BỊ!', top_1: 'Ra trước', top_2: 'Dự bị', drum: 'TÙNG!',
    // tên ngắn hai chữ của món có tên dài
    'nick:bua-dap-da': 'Búa Đá', 'nick:que-kem': 'Cà Rem', 'nick:vot-muoi': 'Vợt Muỗi', 'nick:kim-thu-loi': 'Thu Lôi', 'nick:cuc-gach-xep-hang': 'Cục Gạch', 'nick:meo-mun': 'Mèo Mun',
  },
};
let L = WORDS.vi; export const setLang = (k) => { L = WORDS[k] || WORDS.vi; };
/** Đang đọc chữ gốc tiếng Việt. */
export const isSource = () => L === WORDS.vi;
export const has = (k) => k in L || k in WORDS.vi;
export const w = (k, v) => { const s = L[k] ?? WORDS.vi[k] ?? k; return v ? s.replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '') : s; };
