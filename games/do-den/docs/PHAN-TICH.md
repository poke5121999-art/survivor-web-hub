# Phân tích Royal Match và Bus Fever Party!

Tài liệu nền cho Đò Đèn. Mỗi con số có nguồn ngay trong câu. Nhãn:
`[ĐO]` là số đo được (cửa hàng, AppMagic, tự đo trên clip/APK), `[ƯỚC]` là ước tính của bên thứ ba,
`[SUY]` là mình suy ra. Bản đầy đủ bằng tiếng Anh, kèm đường dẫn khung hình:
`D:/casual-research/market.md`, `D:/casual-research/clips.md`, `D:/casual-research/teardown.md` (ngoài git).

Lưu ý danh tính: gói `gridplus.busjam.carpuzzle` là **Bus Fever Party! của Lumi Games**, không phải "Grid Plus"
(Google Play, 10M+ lượt tải, 3.6 sao) `[ĐO]`. Lõi của nó là **chạm xe buýt** để xe chạy ra bãi, khách trên vòng
xoay tự lên xe cùng màu. Lõi "chạm khách để khách lên xe" là của Bus Jam (Rollic); Đò Đèn đi theo hướng này.

## 1. Doanh thu và quy mô

| | Royal Match | Bus Fever Party! |
|---|---|---|
| Doanh thu | ~1,37 tỉ USD năm 2025, giảm ~1% `[ƯỚC]` AppMagic | #26 theo IAP trong nhóm hybridcasual puzzle tháng 10/2026 `[ƯỚC]` AppMagic qua Gamigion |
| Lượt tải | 84 triệu năm 2025 `[ƯỚC]` PocketGamer.biz | #1 theo lượt tải, >15 triệu trong tháng 10/2026 `[ƯỚC]` |
| Thị trường | Mỹ ~53% chi tiêu `[ƯỚC]` | không có số theo nước |
| Doanh thu mỗi lượt tải | ~34 USD trọn đời `[ƯỚC]` Sensor Tower qua Naavik | rất thấp `[SUY]` từ khoảng cách #1 lượt tải / #26 IAP |

Kết luận `[SUY]`: Royal Match kiếm từ người trả tiền (IAP), không có quảng cáo trong game. Bus Fever Party! mua
người chơi bằng quảng cáo thưởng, IAP mỏng, nên đứng đầu lượt tải mà doanh thu thấp. Game cùng dòng kiếm tốt nhất
(Bus Traffic Fever! 7 triệu USD IAP tháng 10/2026, Color Block Jam 42 triệu USD IAP quý 2/2025) `[ƯỚC]` AppMagic
ghép cả hai: quảng cáo thưởng + gói khi thua + vé mùa + sự kiện mỗi ~5 màn.

## 2. Người chơi nhắm tới

- Match-3 nghiêng về nữ: 69% người kể tên một game match-3 là nữ `[ĐO]` khảo sát Quantic Foundry (cấp thể loại).
- Royal Match nhắm người "chơi để thấy mình giỏi khi giải đố", nằm giữa game đố đơn giản và game trang trí nặng
  `[ƯỚC]` Naavik. Người trả tiền chủ yếu ở Mỹ.
- Bus Fever Party!: 4.7 sao iOS nhưng 3.6 sao Android `[ĐO]`; gợi ý tệp Android trẻ hơn, quen quảng cáo `[SUY]`.
- Không có nguồn nào đo trực tiếp yếu tố "chill/ASMR". Xu hướng kế tiếp của dòng bus-jam là sắp cát kiểu ASMR
  (Jam Bus: Sandfall, +515% doanh thu tháng 10) `[ƯỚC]` AppMagic.

## 3. Thời lượng chơi và giữ chân

- Không có D1/D7/D30 công khai cho cả hai game. Mốc chung GameAnalytics 2025 `[ĐO]`: D1 top 25% > 30%,
  top 10% ~40%; D7 trung vị < 4%; phiên top 25% ~5,2 phút, top 10% ~8 phút; 5-10 phiên/ngày.
- Nhịp màn trên clip `[ĐO]` (`clips.md`): Royal Match màn 1 ~40 s, màn 3-7 từ 22 đến 60 s, 2-4 s mỗi nước.
  Bus Fever: màn 1 ~13 s, màn 2 ~45 s, màn 4 ~95 s, màn 75 trên 5 phút.
- Royal Pass tăng D30 ~2% và doanh thu 31% trong 30 ngày đầu `[ƯỚC]` GameRefinery qua Naavik.

## 4. Âm thanh, hình ảnh, hoạt ảnh, cảm giác

| | Royal Match | Bus Fever Party! |
|---|---|---|
| Hình | 2D bóng loáng "nhựa hoạt hình", 4 màu đầu game, nền lâu đài đổi theo khu `[ĐO]` clip | 3D low-poly đồ chơi, camera gần như nhìn thẳng xuống, nền xám xanh cho xe nổi màu `[ĐO]` |
| Hoạt ảnh | nổ ô 150-250 ms, chuỗi kế tiếp sau ~400 ms, TNT 1,2-1,6 s, không rung màn hình `[ĐO]` | xe ra bãi ~0,5 s, 40 khách lên xe ~2 s, khói trắng sau xe `[ĐO]` |
| Ăn mừng thắng | ~8-10 s liên tục: chữ "ROYAL MATCH!", kèn, pháo, nước dư thành tên lửa, mưa xu, bấm để bỏ qua `[ĐO]` | "GREAT JOB!" + pháo giấy ~1,5 s `[ĐO]` |
| Âm | cả clip ~-16,8 LUFS, xung trầm mạnh khi nổ đặc biệt `[ĐO]` phổ âm | nhạc nền ~90 BPM bốn phách `[ĐO]` phổ âm |
| Chill/ASMR | chuỗi nổ liền mạch như một cử chỉ; mặt vua đổi theo số nước còn lại `[ĐO]` | vòng khách tự chảy vào xe: "xem dòng chảy" xen khoảnh khắc quyết định `[ĐO]` |
| Combo | ghép 4/5 ô ra tên lửa, chong chóng, TNT, bóng sáng; ghép hai món đặc biệt ra hiệu ứng lớn hơn `[ĐO]` lời bình | không có combo; căng thẳng nằm ở bãi đỗ đầy dần |

Bóc APK: xem mục 8.

## 5. Cách kiếm tiền

Royal Match `[ƯỚC]` AppMagic/Naavik:
- Xu là tiền cứng. 35% lần mua đầu là gói xu 1,99 USD; gói 6,99 USD (trợ giúp + xu) mang về nhiều doanh thu nhất (15%).
- Thua là lúc bán: "+5 nước, chơi tiếp 900 xu", kèm dải mời Royal Pass "+5 nước miễn phí" `[ĐO]` clip. Màn được
  chỉnh để thua sát nút. Thử thu tiền sau khi thắng đã thất bại.
- Royal Pass 30 bậc/tháng, mở ở màn 37, nâng trần mạng lên 8 `[ĐO]` trang hỗ trợ. Mạng: tối đa 5, hồi 30 phút.
- Không thấy quảng cáo nào trên clip, nhưng code trong APK có quảng cáo xen màn và quảng cáo thưởng (mục 8). Nhiều
  khả năng chỉ bật cho nhóm người chơi ít trả tiền `[SUY]`, khớp nhận xét của Sensor Tower.

Bus Fever Party! `[ƯỚC]` AppMagic qua Gamigion:
- Trợ giúp và chơi lại bằng quảng cáo thưởng hoặc xu; "Bus Supplies" 12 giờ một lần, vòng quay may mắn cần xem QC.
- Gói bỏ quảng cáo 12,97 USD chiếm 23,9% lần mua đầu nhưng chỉ 12% doanh thu.
- Người chơi chê: luôn bắt đầu với 4 chỗ, không có nâng cấp vĩnh viễn, phải xem QC giữa màn để thêm chỗ `[ĐO]` đánh giá App Store.

## 6. Giữ chân, sự kiện, meta

- Royal Match: luôn có vài sự kiện chạy song song; mở sự kiện đầu ở màn 23 (cuối phiên đầu, đầu phiên hai), chuỗi
  thắng ở 32, vé mùa ở 37 `[ƯỚC]` Gamigion. Meta dựng lâu đài bằng sao: thử bỏ meta đều thua bản có meta `[ƯỚC]` Naavik 2025.
- Bus Fever Party!: sự kiện nhẹ, 3 sự kiện tới màn 25 `[ƯỚC]`; bản 1.3.8 thêm lưu đám mây và chế độ mù màu `[ĐO]`.
- Bus Traffic Fever!: một sự kiện mới khoảng mỗi 5 màn `[ƯỚC]`.

## 7. Thiết kế màn, khám phá cái mới, FTUE, mở khoá

- Royal Match màn 1-100 `[ƯỚC]` Gamigion: 11 vật cản mới trong 91 màn, khu mới ở màn 1/10/21/41/61/81; nhịp
  "cơ chế mới → 2-3 màn tập → gai khó → đôi khi siêu khó → màn thưởng". Màn khó đầu ở 39; khó ở ~x5, siêu khó ở
  x9 (59, 69, 79...), màn thở ở x0. Màn thường ~1,2 lần thử, siêu khó tới 2,5 lần thử.
- Royal Match giới thiệu cơ chế mới bằng thẻ trên màn tải và một bố cục dễ kích hoạt món đó; màn 1 có bàn tay, không
  có chữ `[ĐO]` clip. Vào màn 1 sau ~4 s mở game, thắng ở ~40 s; màn hình lâu đài hiện ngay sau màn 1 `[ĐO]`.
- Bus Jam có 16 vật cản chính thức (khách bí mật, đường hầm, băng, dây, nắm tay, khu khoá…) `[ĐO]` trang hỗ trợ Rollic.
  Bus Fever Party! mở trợ giúp ở màn 4/8/13, màn 4 có bàn tay chỉ trợ giúp "Free" `[ĐO]` clip.
- Không nguồn nào nói Dream Games làm màn bằng tay hay bằng máy. Một người chơi Bus Fever chê màn "trông như rải ngẫu
  nhiên" `[ĐO]` đánh giá; mình suy ra dòng bus-jam ít dùng bộ giải để chỉnh độ khó `[SUY]`.

## 8. Bóc APK

Bản tải về ngày 2026-12-17 từ apkpure: `D:/royalmatch-ref/royalmatch.xapk`, `D:/busfever-ref/busfever.xapk`.
Báo cáo đầy đủ ở `D:/casual-research/teardown.md`; bảng màn ở `royalmatch_levels.csv` và `busfever_levels.csv`.
Mọi số trong mục này là `[ĐO]` trên file trong APK, trừ chỗ ghi `[SUY]`.

**Công nghệ.** Royal Match chạy Unity 2021.3 IL2CPP, DOTween, Spine. Bus Fever chạy Unity 2022.3 bản Trung Quốc
(Tuanjie), IL2CPP, hệ tween tự viết. Hệ rung của Bus Fever gần như chép enum của Royal Match (41 kiểu rung) và thêm
3 kiểu: khách lên xe, xe đầy, xe đâm.

**Âm thanh.**
- Royal Match: 765 file, chỉ 2 bản nhạc (chơi -18,4 LUFS, nhà -16,2 LUFS). Tiếng nổ khi ghép 3 ô khoảng -30 LUFS
  (momentary max), tiếng UI -24, tiếng combo lớn -9 đến -10. Tiếng chạm thường thấp hơn combo khoảng 20 LU.
- Royal Match không có thang cao độ: 6 file `match_explode1..6` phát ngẫu nhiên. Leo thang bằng cách đổi sang tiếng khác.
- Bus Fever: 64 file, 1 bản nhạc -14,8 LUFS. Thang duy nhất là `passenger_up_01..03` (862, 872, 1057 Hz), khoảng -21,
  thấp hơn nhạc 6 LU. Banner màn thường/khó/siêu khó lần lượt -17,2 / -16,0 / -15,2 LUFS, to dần theo độ khó.
- Đỉnh thật vượt -1 dBTP ở 375/765 file Royal Match và 34/64 file Bus Fever.

**Hình và hoạt ảnh.** Royal Match có 7.892 hệ hạt, 1.363 clip hoạt ảnh, dài trung vị 0,53 s, phổ biến nhất 0,4 s.
Bus Fever có 767 hệ hạt, 525 clip hoạt ảnh, trung vị 0,33 s, đám đông dùng texture hoạt ảnh đỉnh (VAT).

**Kiếm tiền.**
- Royal Match có quảng cáo trong code: xen màn khi thắng, thua, bỏ màn; thưởng cho mạng, xu. Chuỗi "Level19Win" gợi ý
  quảng cáo bật từ khoảng màn 19 `[SUY]`. Có 33 kiểu gói bán, trong đó có gói màn cực khó, gói bỏ quảng cáo, gói
  khởi đầu, vé tuần. Giá và lịch bật đều lấy từ server.
- Bus Fever có 22 mã IAP: bỏ quảng cáo vĩnh viễn (mở ở màn 6 hoặc 9 tùy nhóm A/B), 4 gói người mới tới chuyên gia,
  vé VIP 3/7/15 ngày, 6 gói xu (hai nhóm A/B khác số xu), Fever Pass (màn 25), Travel Treasure (màn 20).
- Bus Fever cho xem quảng cáo thưởng để: thêm chỗ đỗ, hồi sinh, nhận xu, làm nhiệm vụ ngày, hồi mạng, quay thưởng.
  Có 18 điểm mở cửa hàng được theo dõi riêng, gồm cửa hàng khi thua và khi thắng.

**Giữ chân.**
- Royal Match: 51 loại sự kiện, 58 loại phần thưởng, hơn 169 khu cải tạo.
- Royal Match tự nới màn sau một số lần thử. Ví dụ ở bản dễ: màn 1-10 sau 5 lần, màn 11-15 sau 7 lần, màn 46-50 sau
  15 lần, màn 1001-1100 sau 450-650 lần. Bản khó bắt đầu từ màn 101. Cơ chế nới chính xác chưa đọc được `[SUY]`.
- Bus Fever mở nhiệm vụ ngày ở màn 3, gói trợ giúp ở màn 5, bỏ quảng cáo ở màn 6, Travel Treasure ở màn 20, Fever Pass
  ở màn 25, bảng xếp hạng ở màn 29 (đấu với 8 bot theo tuần).

**Màn chơi.**
- Royal Match giao kèm 15.100 màn. Số nước gần như giữ nguyên 23-29 suốt game; độ khó tăng bằng số mục tiêu mỗi màn
  (1,3 ở màn 1-10 lên 4,8 ở màn 10001+). Mục tiêu hoặc vật cản mới xuất hiện khoảng mỗi 10 màn tới màn 100, rồi thưa
  dần: Propeller 11, Cupboard 20, Box 21, TNT 31, Vase 41, Rocket 51, Lightball 61, Grass 71, Honey 91.
- Bus Fever có 744 file màn (4 bộ, A/B), mã hoá AES nên không đọc được lưới. Đọc được số khách mỗi màn: 60 ở màn 1,
  120 ở màn 2, tăng dốc tới khoảng màn 25 rồi đi ngang 300-330. Số màu ở 49 màn đầu tăng từ 3 lên 11. Độ khó đến từ
  số màu và xe đặc biệt, không từ độ dài.

## 9. Bài học cho Đò Đèn

1. Ghép hai mô hình: IAP kiểu Royal Match (gói 1,99, gói khi thua, vé mùa) cộng quảng cáo thưởng tự chọn mà Royal
   Match bỏ trống. Không thu tiền lúc thắng.
2. Thua là khoảnh khắc bán: "+2 ghế" bằng xu, hoặc xem QC (+1 ghế, một lần mỗi màn), hoặc gói cứu bến.
3. Gói bỏ quảng cáo là cửa vào, không phải nguồn chính.
4. Meta nhẹ + vé mùa sớm; sự kiện đầu ở cuối phiên đầu.
5. Răng cưa độ khó: cơ chế mới mỗi 3-5 màn, khó ở ~x4/x9, màn thở ở x0; dùng bộ giải để chỉnh độ khó thay vì rải ngẫu nhiên.
6. Sửa nỗi đau của Bus Fever: có đường nâng sức chứa ghế chờ lâu dài, không ép xem QC giữa màn.
