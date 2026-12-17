# Đò Đèn: thiết kế

Game đố xếp hàng theo màu, màn hình dọc, chủ đề bến sông Việt đêm hội hoa đăng. Đây là game gốc cùng thể loại
bus-jam: không dùng tên, nhân vật, hình, tiếng hay màn chơi của Royal Match hay Bus Fever Party!. Phân tích hai game
tham khảo ở `PHAN-TICH.md`, mức âm ở `AUDIO.md`.

## 1. Lõi chơi

Bến có một lưới khách đội nón lá, áo màu, tay cầm đèn lồng. Một con đò màu đang đậu, chở được 3 người.

- Chạm một khách có lối đi thông ra bến (hàng trên cùng). Khách cùng màu đò thì đi thẳng lên đò, khác màu thì ngồi ghế chờ.
- Đò đủ 3 người thì rời bến, đò kế cập bến và tự đón khách cùng màu đang ngồi ghế chờ.
- Thắng khi chở hết các đò. Thua khi ghế chờ đầy.
- Hai lớp thêm vào thể loại, học từ Royal Match:
  - **Chuỗi lên đò thẳng**: mỗi khách lên đò thẳng (không qua ghế) tăng combo, tiếng chuông đi lên theo thang ngũ cung,
    và nạp thanh đèn. Đầy 9 thì được một lần Đom Đóm miễn phí. Người chơi giỏi được thưởng ngay trong màn.
  - **Vật cản có luật riêng**: khách che mặt, băng, ngủ gật, nhà ga, đôi bạn buộc dây, rào màu, đèn sao.

Luật nằm trong `js/sim.js`. Đây là mô phỏng thuần dữ liệu: `step(state, action)` trả về danh sách sự kiện, phần hình
(`js/view3d.js`) xếp sự kiện thành dòng thời gian, phần tiếng phát đúng khung hình của từng sự kiện.

## 2. Vì sao kiếm nhiều hơn cả hai game

Tiền của Royal Match đến từ người trả tiền lúc thua sát nút. Bus Fever Party! có nhiều người chơi nhưng chỉ kiếm
được từ quảng cáo (xem `PHAN-TICH.md` mục 1, 5). Đò Đèn dùng cả hai nguồn, và tránh chỗ yếu của từng game:

| Nguồn | Royal Match | Bus Fever Party! | Đò Đèn |
|---|---|---|---|
| Gói rẻ cho lần mua đầu | gói xu 1,99 USD (35% lần mua đầu) | có | Gói Khởi Đầu 25.000đ: 1200 xu + 6 trợ giúp + mạng vô hạn 1 giờ, x5 giá trị |
| Bán lúc thua | +5 nước 900 xu | QC thưởng cho thêm chỗ | 3 lối: +2 ghế 300 xu (lần sau x1,5), QC +1 ghế (1 lần/màn), Gói Cứu Bến 25.000đ |
| Quảng cáo thưởng | có trong code, không thấy trên clip | dày, bị chê ép xem | tự chọn: x2 xu khi thắng, hồi sinh, xu miễn phí, hồi mạng |
| Quảng cáo xen màn | có trong code, không thấy trên clip | có | từ màn 16, 3 màn một lần, không bao giờ ngay sau khi thua |
| Bỏ quảng cáo | không có | 12,97 USD, 23,9% lần mua đầu | 79.000đ + 800 xu |
| Vé mùa | Royal Pass, mở ở màn 37 | Fever Pass, mở ở màn 25 | Vé Mùa Hoa Đăng, mở ở màn 35, 20 bậc, 99.000đ |
| Ống heo | không có | không có | mỗi màn thắng bỏ 120 xu, đầy 3000, đập 49.000đ |
| Nâng sức chứa | không | không, bị chê | Thêm Ghế là trợ giúp mua được; chuỗi thắng tặng trợ giúp đầu màn |

Quy tắc chung `[SUY]` từ dữ liệu Royal Match: không thu tiền lúc thắng, thắng thì chỉ thưởng. Quảng cáo xen màn đặt
sau màn 16 và sau màn thắng, để không chồng lên lúc người chơi vừa thua.

Doanh thu thật chỉ biết khi có người chơi thật. Mọi giao dịch trong bản này là mô phỏng: bấm mua là nhận ngay, không
trừ tiền, quảng cáo là một màn chờ 5 giây.

## 3. Giữ chân

- Mạng: tối đa 5, hồi 30 phút một mạng (như Royal Match). Gói khởi đầu và quà ngày tặng mạng vô hạn theo giờ.
- Meta dựng làng: mỗi màn thắng được 1 đèn, đèn dựng hạng mục. 4 khu × 5 hạng mục, khu sau mở khi xong khu trước.
  Royal Match đã thử bỏ meta và bản bỏ meta thua (`PHAN-TICH.md` mục 6).
- Chuỗi thắng: thắng liền tặng 1-3 trợ giúp đặt sẵn đầu màn, thua mất chuỗi.
- Sự kiện tuần Đua Đò Đêm Rằm: đua với 4 đối thủ máy, thắng màn để tiến.
- Quà ngày 7 ngày.
- Vé mùa: thắng màn tích sao, người cầm đèn sao cho thêm sao.

## 4. Thiết kế màn và khám phá cái mới

40 màn đầu do máy sinh và máy giải (`tools/gen.mjs`, `tools/solve.mjs`, `tools/plan.mjs`). Ba màn đầu làm tay.

1. Bộ sinh dựng một lượt chơi hoàn hảo bằng màu giả, chia nhóm 3 khách thành từng đò, rồi mới tô màu và rải vật cản.
   Nhờ vậy màn nào cũng giải được.
2. Bộ giải DFS kiểm lại. Bot "casual" (chọn khách đúng màu nếu có, không nhìn trước) chơi 200 lần để đo tỉ lệ thắng.
3. Đổi màu ngẫu nhiên tới khi tỉ lệ thắng của bot rơi vào khoảng đích của màn đó: thường 55-75%, khó 30-45%,
   siêu khó 12-26%, màn thở 82-100%.

Nhịp độ khó theo răng cưa của Royal Match, nén lại vì game web có phiên ngắn hơn:

| Màn | Thứ mới |
|---|---|
| 1 | chạm khách lên đò (bàn tay chỉ, không chữ) |
| 2 | ghế chờ; làng mở sau khi thắng |
| 3 | lối đi ra bến |
| 4 | trợ giúp Đom Đóm (tặng 2) |
| 6 | khách che mặt |
| 8 | trợ giúp Thêm Ghế (tặng 2) |
| 11 | khách đóng băng |
| 13 | trợ giúp Đổi Áo |
| 14 | màn khó đầu tiên |
| 15 | nhà ga |
| 17 | trợ giúp Đèn Bay |
| 19 | màn khó |
| 20 | chuỗi thắng (màn thở) |
| 21 | đôi bạn buộc dây |
| 23 | sự kiện tuần (cuối phiên đầu, như Royal Match ở màn 23) |
| 24 | màn khó |
| 26 | khách ngủ gật |
| 29 | màn siêu khó đầu tiên |
| 30 | đèn sao (màn thở) |
| 31 | rào màu |
| 34, 38 | màn khó |
| 35 | vé mùa |
| 39 | màn siêu khó |
| 40 | màn thở |

Mỗi cơ chế mới đến với một màn dễ dựng quanh chính nó, kèm thẻ "Mới!" ở đầu màn. Sau màn 40, game quay vòng các màn
từ 11 trở đi.

**Banner màn khó.** Màn khó và siêu khó mở bằng một banner và tiếng trống riêng, siêu khó to hơn. Bus Fever cũng
có banner tiếng to dần theo độ khó (`PHAN-TICH.md` mục 8).

**Nới màn sau nhiều lần thua.** Royal Match ghi trong dữ liệu số lần thử trước khi game nới màn: 5 lần ở màn 1-10,
7 lần ở màn 11-15 (`PHAN-TICH.md` mục 8). Đò Đèn tặng thêm 1 ghế chờ đầu màn sau 3 lần thua liền ở một màn (5 lần
nếu là màn khó), và nói rõ cho người chơi biết.

## 5. FTUE, tương tác, giao diện

- Người chơi mới vào thẳng màn 1, không qua menu (Royal Match vào màn 1 sau ~4 s).
- Màn 1-3 dạy bằng bàn tay chỉ và một dòng gợi ý, không có bảng chữ.
- Trợ giúp mới mở thì tặng 2 cái và bàn tay chỉ vào nút.
- Mọi nút bấm nằm ở nửa dưới màn hình, vừa tầm ngón cái. Trên cùng chỉ có thông tin.
- Mỗi cú chạm đều có hồi đáp: khách nhún, tiếng bước chân, rung nhẹ trên điện thoại. Chạm khách bị chắn: khách lắc
  đầu, tiếng "bonk" nhỏ, ô lối ra nháy.
- Thắng: đò rời bến, đèn trời bay lên, xu bay về ô xu.
- Thua: bảng nói rõ còn bao nhiêu đò thì xong, để người chơi thấy mình sắp thắng.

## 6. Kỹ thuật

- three.js r160, không có file model hay texture. Mọi thứ dựng bằng code.
- Mỗi khách là một geometry gộp, tô bằng vertex color. Màn 39 vẽ 112 draw call mỗi khung.
- Tiếng: 28 file mp3 sinh bằng ElevenLabs, cân theo skill game-audio-discipline (`AUDIO.md`).
- Lưu tiến trình ở localStorage `do-den-save-v1`.
- Kiểm thử: `node test/do-den-sim.mjs` (luật, 40 màn giải được, mỗi sự kiện có tiếng),
  `node test/do-den-play.js` (chơi bằng chuột thật trong Chromium, khung 423x919).
