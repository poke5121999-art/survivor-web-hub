# Plan: dàn game mobile 3D nhỏ kiếm tiền bằng IAP + quảng cáo

Viết 2026-12-19, sửa cùng ngày theo phiên thẩm định độc lập `D:/casual-research/mobile-iap-2026-12/review-plan.md` (15 lỗi trích, 8 lỗ hổng). Nguồn research nằm ngoài git ở `D:/casual-research/mobile-iap-2026-12/` (mỗi số liệu có link và nhãn) và `D:/casual-research/market.md` (Royal Match, bus-jam, hybrid-casual). Plan chỉ trích kết luận. Muốn kiểm một con số thì mở file nguồn.

Nhãn:
- `[ĐO]` là số đo do chính chủ hoặc báo ngành công bố.
- `[TỰ BÁO]` là công ty hoặc dev tự kể, không ai kiểm.
- `[ƯỚC]` là ước tính của AppMagic, Sensor Tower hay vendor.
- `[SNIPPET]` là số chỉ thấy trong đoạn trích tìm kiếm, chưa mở trang.
- `[ĐỀ XUẤT]` là suy luận của plan, chưa ai đo.

## Tóm tắt

- Làm nhiều game mobile 3D nhỏ bằng asset CC0 miễn phí (Kenney, KayKit, Quaternius), theo kiểu phễu. Dựng rẻ nhiều ý tưởng, test thị trường trước khi làm sâu, giết phần lớn, dồn sức cho game qua cổng số. Publisher hyper-casual giữ khoảng 1/40 prototype `[SNIPPET, Ducky]`, nên cần hàng chục ứng viên mỗi quý, không phải 4.
- Chương trình chỉ chạy được khi có ngân sách mua lượt cài để test (mục G1). Không có ngân sách thì không cổng số nào đọc được, vì game mới gần như không có lượt cài tự nhiên và 12 người closed test không nói lên gì.
- Thứ tự:
  - P1: đưa một game sẵn có lên store trọn đường để chứng minh đường ống. Bộ đồ nghề dùng chung (kit) được tách ra từ chính game này.
  - P2: xưởng ý tưởng và test thị trường rẻ, trên dưới $100 mỗi ý tưởng.
  - P3: prototype và vertical slice cho ý tưởng qua test.
  - P4: store-ready.
  - P5: soft launch có mô hình LTV–CPI.
  - P6: scale và live-ops.
- Mỗi cổng do một phiên thẩm định riêng chấm theo vị từ đo được (mục E), không phải phiên đã làm game đó.

## Cách đọc

Mỗi ô `- [ ]` là một việc có bằng chứng kèm theo (file, log, ảnh, số đo, SHA). Chỉ đánh dấu khi bằng chứng đã có. Phần A là luật rút từ research. Phần B tới F là việc phải làm. Phần G là quyết định của chủ dự án, trong đó G1 chặn P2.

---

## A. Luật rút từ research

### A1. Chọn thể loại

Xếp hạng cho đội nhỏ có AI hỗ trợ, làm 3D low-poly (`1-genres.md` §5). Không tìm được bảng D1/D7 công khai theo thể loại; GameAnalytics đã bỏ phần chia thể loại. Nên retention phải tự đo.

| Hạng | Thể loại | Scope | Vì sao | Rủi ro kỹ thuật với three.js + Capacitor |
|---|---|---|---|---|
| 1 | Puzzle có meta, đạo cụ 3D (sort, screw, block, knit) | S/M | Màn xác định, sinh được bằng máy. IAP rẻ, phần lớn bán lúc người chơi thua: ở Screwdom, gói $1.99 cùng offer "Keep Up" chiếm hơn 30% IAP `[ƯỚC]`. Rất đông đối thủ. CPI hybrid ~$0,95 `[SNIPPET]`. | Thấp. Ít vật thể, ít anim. |
| 2 | Arcade đám đông / hố / idle-arcade (All in Hole, Mob Control) | S lõi, M meta | D1 cao nhất nhưng D30 yếu `[ĐO định tính, GameAnalytics]`. Ở Mob Control, vé bỏ qua quảng cáo chiếm ~15% lượt mua `[ƯỚC]`. | Cao. Hàng trăm nhân vật có anim chưa có benchmark WebView nào. Doanh thu dựa vào quảng cáo mà Capacitor chỉ có AdMob, không có mediation. |
| 3 | Idle / tycoon (My Perfect Hotel, Prison Life) | S/M | Meta rẻ nhất, đồ lặp lại hợp asset free. Trần IAP thấp. Số liệu thể loại chủ yếu là vendor tự báo. | Trung bình. Sống nhờ quảng cáo nên dính rủi ro AdMob không mediation. |
| 4 | Roguelite bản nhẹ (Archero 2, Capybara Go) | M lõi, L meta | Mảng roguelike +26% năm 2025 `[ƯỚC]`. Meta (đồ, gacha, pass) rất tốn công. ~75% doanh thu Survivor.io đến từ châu Á `[ĐO, Naavik]`. | Trung bình. |
| 5 | Tower defense nhẹ | M | Kenney có kit TD, nhưng doanh thu mỗi game nhỏ. | Trung bình. |

Không làm đợt này:
- Merge: top 10 game ăn ~80% doanh thu và cần live-ops khổng lồ.
- Cozy farm, câu cá: sân của các game lâu đời.
- Gacha thú: cần nhiều sinh vật có anim riêng, asset free không đủ.
- Card: đồ hoạ 3D không giúp gì.

### A2. Luật lõi game (`5-cases.md`)

1. Mỗi game có một động từ và một ràng buộc. Pixel Flow là "bắn đúng màu" trong giới hạn ô chờ. Đội ~10 người, IAP vượt $100M trong ~9 tháng `[ƯỚC]`.
2. Thua phải học được, không ngẫu nhiên: màn xác định, người chơi thấy mình sai ở đâu.
3. Món bán là thứ gỡ giới hạn do chính màn chơi tạo ra (thêm ô, thêm trợ giúp), đặt đúng chỗ nghẽn. Screwdom bán ngay sau 3–4 phút đầu dễ `[ƯỚC, DoF]`.
4. Không phiên nào phí: thua vẫn có một con số lớn dần (Capybara Go).
5. Một lịch hẹn khan hiếm mỗi ngày (chìa, đèn), không thêm nhiều loại tiền.
6. Art dễ thương chung chung để CPI rẻ. Khác biệt nằm ở luật chơi; low-poly là đủ.
7. Tốc độ thử nghiệm thắng scope. Hungry Studio (Block Blast) kể chạy 50+ A/B mỗi tuần, ~97% thất bại, và có bot chơi giống người ~80% `[TỰ BÁO]`. Hai nguồn vênh nhau: hơn 10.000 hay ~25.000 test trong năm 2025.
8. Mỗi game phải có ít nhất một luật mới so với 5 game cùng loại đứng đầu store. Bản reskin có trần thấp: Color Pixel Shooter ~$140K/ngày, Pixel Flow hơn $500K/ngày `[ƯỚC, DoF]`. Vi phạm luật này là bị loại ở T1.

### A3. Thang gói IAP theo giai đoạn (`2-iap-timing.md` §9)

Luật chung:
- Không gì đòi tiền trước lần thắng đầu.
- Vòng chơi mới mở thì mới mở thêm một món bán (Survivor.io `[ĐO, Gamigion]`).
- Offer luôn gắn với nhu cầu ngay lúc đó.
- Lúc ra mắt chỉ 2–3 loại offer, 4–5 loại khi game đã chín `[ƯỚC, deck Playliner]`.

Không nguồn công khai nào cho tỉ lệ chuyển đổi theo từng offer. Đừng đặt mục tiêu chuyển đổi khi chưa đo.

| Giai đoạn | Kích hoạt | Món | Giá | Luật chống khó chịu | Nguồn |
|---|---|---|---|---|---|
| Phiên 1 | không | không bán, không quảng cáo | – | 0 popup, 0 interstitial | Meta best practices `[ƯỚC]` |
| Phiên 2–3 | lần đầu hết năng lượng/tiền | rewarded ad, người chơi tự chọn | free | trần 4–10 lần/ngày, thưởng nhỏ hơn hẳn giá trị gói | Travel Town 4/ngày `[ĐO, Gamigion]`; Meta `[ƯỚC]` |
| Ngày 1 | lần đầu "hết tiền", hoặc A/B giữa thua ở màn 3/màn 5 và ngay sau khi qua chương đầu (Capybara Go, quan sát clip) | gói khởi đầu một lần, có món cosmetic | $0.99–1.99, giá trị 3–5x | mỗi tài khoản một lần, hạn 36 giờ–5 ngày, tắt được | Meta `[ƯỚC]`; Android Dev 2016, BattleHand >50% chọn gói `[ĐO, cũ]` |
| Phiên 3+ | sau vài phiên | bỏ quảng cáo, kèm vé bỏ qua rewarded | $2.99–4.99 | chỉ nằm trong shop/badge; mua bất kỳ gói nào là tắt quảng cáo ép | Mob Control vé bỏ qua ~15% lượt mua `[ƯỚC]`; giá `[ĐỀ XUẤT]` |
| Mỗi lần thua sát nút | thua | tiếp tục: những lần đầu chỉ bằng xu (Pixel Flow 900 xu, quan sát clip); nấc tiền thật mở sau | ~$2, tăng dần ~$4–9 | giá đúng giá trị để chơi tiếp, cho xem thứ sắp mất, tối đa 2–3 nấc, non-payer được 1 lần hồi bằng ad mỗi phiên | Royal Match 2021–22 `[ĐO, Naavik, số cũ]` |
| Ngày 1–3 | mỗi tính năng mới mở | heo đất đầy dần khi chơi / quỹ tăng trưởng | $0.99–6.99 | heo đầy bằng chơi nên mua là "nhận cái mình đã kiếm" | Survivor.io `[ĐO, Gamigion]`; Royal Match Endless Treasure +20% doanh thu `[ĐO, 2021]` |
| Hết năng lượng | người chơi tự bấm ô trống | gói năng lượng bằng mức chi trung bình của họ | ATV | chỉ khi họ bấm, không bật lúc mở app | Travel Town `[ĐO, Gamigion]` |
| Ngày 5–7 | hết tuần 1 / sự kiện | pass tháng hoặc pass mùa | $4.99–9.99 | hiện cả đường free | Royal Pass +31% doanh thu 30 ngày, giá >$10 lời nhất `[ĐO, 2021]` |
| Ngày 2–7 | shop hằng ngày | offer xoay 24 giờ, giá trên ATV, cạnh một món rẻ | $2.99–19.99 | luôn có món free, không đồng hồ giả | Travel Town `[ĐO, Gamigion]` |
| Ngày 7–14 | sau lần mua đầu | thang giá theo người: $0.99 → $2.99 → $6.99 → $19.99 | | 1 tuần không mua thì hạ một bậc; non-payer không thấy bậc cá voi | deck vendor gán cho Royal Match `[ƯỚC]` |
| Ngày 14–30 | quay lại sau khi nghỉ / thắng lớn | chuỗi offer, VIP/thuê bao, 1+X | $9.99–19.99+ | 7 lần xem không mua thì ngừng; không chạy "+100%" quanh năm | deck Playliner `[ƯỚC]` |
| Luôn luôn | gói ngẫu nhiên | màn tỉ lệ trước khi mua, có đường mua thẳng bằng tiền | | xem A6 | Apple 3.1.1, Google Play `[ĐO, văn bản chính]` |

Interstitial:
- Chỉ đặt ở điểm ngắt tự nhiên, cách nhau ≥60–90 giây `[ƯỚC, Meta]`.
- Game puzzle không đặt trước khoảng màn 20 (Pixel Flow `[ƯỚC, DoF]`).
- Game casual nên chờ khoảng 2 tuần mới hiện cái đầu tiên `[ƯỚC, Unity]`.
- Người đã nạp không thấy interstitial.

"Nạp là phê" (`2-iap-timing.md` §5). Phần này đa số là lý thuyết thiết kế, chưa có số đo tách riêng:
- Mua xong thấy ngay sức mạnh tăng trên màn hình.
- Nén thời gian ("5 giờ chiến lợi phẩm ngay").
- Gỡ nỗi sợ mất: màn thua cho xem thứ sắp mất, rồi mới bán.
- Hoàn thành bộ sưu tập.
- Có món để khoe (khung avatar, skin).

Mỗi lần mua có hoạt cảnh nhận quà riêng `[ĐỀ XUẤT]`.

Đối chiếu với clip phiên đầu của game thật (`7-clip-offer-logs.md`). Mỗi game chỉ có 1 clip. Chỉ Pixel Flow có phiên đầu gần sạch: Royal Match bị cắt, còn Capybara Go và Survivor.io là tài khoản đã chơi lâu. Vì vậy đây là quan sát định tính, chưa phải số đo.

- Khớp: cả 4 game đều không có popup đòi tiền thật trước lần thắng đầu.
- Khớp: không thấy interstitial ép trong khoảng 60 phút footage. Pixel Flow không có ở màn 1–15, Royal Match không có ở màn 1–11.
- Lệch: tiếp tục khi thua ở Pixel Flow (màn 5) chỉ bán bằng xu (900 xu), không có nấc tiền thật. Survivor.io và Capybara Go không chào hồi sinh khi thua. Bảng A3 vì vậy đổi thành: những lần thua đầu chỉ bán tiếp tục bằng xu, nấc tiền thật chỉ mở sau khi người chơi đã có thói quen dùng xu `[ĐỀ XUẤT]`.
- Lệch: không game nào bật gói khởi đầu $0.99–1.99 lúc thua ở màn 3–5.
  - Capybara Go đẩy gói ~$5–6 qua một bước hướng dẫn bắt buộc, ngay sau khi qua chương đầu.
  - Royal Match bán pass $9.99 ở màn 37.
  - Survivor.io chỉ hiện gói $4.99/$9.99 khi người chơi tự mở shop.
  - Vì vậy giữ A/B cho thời điểm gói khởi đầu, và thêm nhánh "sau khi qua chương đầu".
- Chưa thấy: nút bỏ quảng cáo ở cả 4 game. Không kết luận được gì vì footage ngắn.

### A4. Giữ chân R1 / R7 (`3-retention.md` §6)

Làm theo thứ tự bằng chứng trên công sức:

1. Cắt và hoãn quảng cáo ép, popup trong 5–10 phút đầu. Một game cube-merge hyper-casual đi từ D1 39,3% lên 60%. Gỡ interstitial 45 giây là cú tăng lớn nhất, nhưng kết quả đến sau ~50 bản cập nhật trong 6 tháng `[TỰ BÁO]`.
2. Hướng dẫn gần như không chữ, dạy ngay trong lúc chơi. Hành động vui đầu tiên dưới 30 giây. Không có cảnh tutorial riêng.
3. Mở app dưới 3 giây, không bắt đăng nhập, không xin quyền lúc mở. Google Play coi ≥5 giây là chậm `[ƯỚC, qua GameGrowthAdvisor]`.
4. Mở hết móc chính trong 3–5 màn đầu. Mutt Runners (2015) mất 40% người chơi ở màn 4; dev chẩn đoán là do tính năng mở sau màn đó `[TỰ BÁO]`.
5. Juice trên hành động chính: hiệu ứng merge +15% thời gian chơi `[TỰ BÁO]`.
6. Độ khó răng cưa, 10 màn đầu rộng tay, thua thì thấy rõ "suýt được".
7. Cho sức mạnh nhanh lúc đầu, và xếp lịch mở khoá kế tiếp vào ngày 2–5.
8. Phiên 3–8 phút, có điểm dừng tự nhiên và một "việc dang dở" kéo người chơi quay lại.
9. Thang meta nhỏ, mở khoá dày, có trần cày.
10. Rewarded ad là cửa sổ tự chọn, thay cho interstitial.
11–15. Quà hằng ngày (streak dễ tha), bảng xếp hạng bất đồng bộ, sự kiện, push, clan. Bằng chứng yếu, chỉ làm sau khi qua cổng và phải có nhóm đối chứng.

### A5. Cổng số và cỡ mẫu (`3-retention.md` §5)

Luật cỡ mẫu:
- Một bản chỉ được quyết khi có ≥1.000 lượt cài; khi đó D1 sai số khoảng ±3 điểm.
- So hai bản hoặc hai nhánh A/B thì ≥1.500 lượt cài mỗi bên.
- Mọi quyết định ghi kèm CI 95%.
- Dưới 1.000 lượt cài, cổng chỉ ghi "chưa đọc được", không giết, không scale.

| Chỉ số | Giết nếu dưới | Sửa tiếp | Scale nếu trên | Nguồn |
|---|---|---|---|---|
| D1 Android | <25% sau 3 bản | 25–35% | ≥30% casual/puzzle, ≥38% hyper-casual | GameGrowthAdvisor (quy ước tác giả), Supersonic `[ƯỚC]`; dải giữa `[ĐỀ XUẤT]` |
| D7 | <8% casual, <5% HC | 8–12% | >12% (top 10% GameAnalytics); >18% mới đáng mua UA hybrid | GameAnalytics 2026 `[ĐO]`, GGA `[ƯỚC]` |
| D30 | <3% | 3–5% | ≥4% | GameAnalytics 2026 `[ĐO]` |
| D7 / D1 | giữ <20% | 20–50% | giữ >50% | Supersonic `[ƯỚC]`, phép tính `[ĐỀ XUẤT]` |
| Độ dài phiên | <3 phút | 3–6 | ≥6–9 | GameAnalytics 2025 `[ĐO]` |
| Số phiên/ngày | <2,5 | 2,5–4 | >4 | GameAnalytics 2025 `[ĐO]` |
| Hoàn thành màn 1→5 | <70% | 70–85% | >85% | `[ĐỀ XUẤT]` |
| Mở app / crash | ≥5 giây hoặc >1% DAU | 3–5 giây | <3 giây, <0,5% | Google Play qua GGA `[ƯỚC]` |
| Dùng rewarded D0/D1 | <5% | 5–10% | 10–15%+ | Supersonic `[ƯỚC]` |
| CPI test | >$1,0 hybrid | $0,3–1,0 | <$0,3 HC | Homa `[SNIPPET]`, Supersonic `[ƯỚC]` |
| CPI / LTV | ≥ LTV | 50–70% | 30–50% | GGA `[ƯỚC]` |

Tỉ lệ nạp (~2%) cần hàng chục nghìn người mỗi nhánh mới so được, nên không dùng làm chỉ số quyết định ở giai đoạn test.

### A6. Tuân thủ

- Một loại tiền cứng, giá luôn hiện bằng tiền thật (nguyên tắc EU CPC 2025, không bắt buộc nhưng là hướng của cơ quan bảo vệ người tiêu dùng `[ĐO]`).
- Gói ngẫu nhiên phải hiện tỉ lệ trước khi mua: Apple 3.1.1, Google Play, Hàn, Trung `[ĐO]`.
- Có đường mua thẳng bằng tiền, không bán loot box chỉ bằng tiền ảo, không bán loot box cho người dưới 16 tuổi khi thiếu đồng ý của phụ huynh. Đây là tiền lệ dàn xếp FTC–HoYoverse 2025, không phải luật chung, nhưng plan theo như luật.
- Đồng hồ đếm ngược phải thật, không có đồng hồ giả quanh năm.
- Quảng cáo chỉ quay cảnh có thật trong game. ASA (Anh) đã cấm quảng cáo của Pixel Flow, Kingshot, Farm Heroes Saga vào tháng 11/2026, và bác lý do "chế độ đang làm" `[ĐO]`.
- Không ép thua để bán hồi sinh. Luật độ khó phải giải thích được. Vụ Block Blast mới là cáo buộc từ một nguồn, chưa kiểm.
- Art dễ thương dễ bị coi là nhắm trẻ em. Cần quyết định Families/COPPA và gắn tag child-directed cho AdMob ở P4.

### A7. Cốt truyện và truyện tranh mở đầu (`6-narrative.md`)

Không có A/B công khai nào đo được story hay truyện mở đầu làm tăng D1, D7 hay tỉ lệ nạp. Bằng chứng hiện có:
- Khảo sát động lực: 31–32% người chơi puzzle thích nhập vai hoặc học điều mới `[ƯỚC, GameRefinery/Facebook]`.
- Kinh nghiệm kể lại: cutscene từng làm người chơi bỏ game ở Disney/Rovio, sửa bằng nút bỏ qua.
- Royal Kingdom có story nhưng chỉ ~$35k/ngày `[ƯỚC, DoF]`, nên story không tự tạo ra hit.

Luật:
- Chỉ dùng truyện ở game lấy nhân vật làm meta (puzzle trang trí, bí ẩn, kinh dị), hoặc khi truyện cũng là cảnh quảng cáo. Không dùng cho arcade, survivor, idle.
- Trước lần chạm đầu: tối đa 10 giây, 1–3 khung, nút bỏ qua hiện từ khung đầu. Bản 20–30 giây chỉ đặt sau lần thắng đầu hoặc giữa các chương.
- Bắt buộc có event `comic_shown`, `comic_skip` (kèm giây) và `comic_done`. Research không thấy Boo Haul có các event này; cần kiểm lại trước khi dùng số của Boo Haul.
- A/B ba nhánh theo lượt cài: không truyện, 3 khung ≤8 giây, truyện sau lần thắng đầu.
  - Chỉ số chính là D1 và thời gian tới lần chạm đầu.
  - Cỡ mẫu ~1.500 lượt cài mỗi nhánh để thấy chênh ±5 điểm, ~4.000 cho ±3 điểm.
  - Chạy ít nhất 7 ngày.
  - Dừng nhánh khi D1 thấp hơn đối chứng ≥2 điểm và CI 95% loại 0, hoặc thời gian tới lần chạm đầu tăng >5 giây, hoặc >60% bỏ qua mà D1 không tăng.
  - Chỉ giữ truyện khi D1 hoặc D7 tăng với CI 95% loại 0 `[ĐỀ XUẤT]`.

Flow comic của Boo Haul (`D:/REPO_Meta/tmp_comic_v10/`):
- Timeline 20 giây, 7 beat trong `comic-data.js`, tách khỏi phần vẽ.
- Thẻ trang bay lên sân khấu 1280x720.
- Giọng ElevenLabs có karaoke theo alignment, có nền âm.

Dùng lại được thành overlay HTML/CSS trên canvas three.js.

### A8. Tiền về tay (`4-tech.md` §5)

- Phí store:
  - Google Play: mức cũ là 15% cho $1M đầu mỗi năm. Từ 30/06/2026, ở Mỹ, Anh và EEA đổi thành phí dịch vụ 10% cộng phí billing 5%. Mức cho Việt Nam chưa xác nhận, tạm tính 15% `[theo tài liệu Google]`.
  - Apple: 30%, hoặc 15% nếu tham gia Small Business Program (doanh thu dưới $1M).
- RevenueCat: free tới $2,5k doanh thu theo dõi mỗi tháng, trên mức đó lấy 1%.
- Thuế: Google khấu trừ 2% trên doanh thu từ người dùng ở Việt Nam `[SNIPPET]`. Apple khấu trừ 2% thuế TNCN với cá nhân ở Việt Nam `[theo tài liệu Apple]`. Cần kế toán xác nhận.
- Mô hình LTV–CPI ở P5 phải trừ hết các khoản trên.

---

## B. P1: một game sẵn có đi trọn đường tới store, tách kit từ đó

Mục tiêu là chứng minh đường ống: build, ký, IAP, ads, analytics, duyệt store, crash report. Không tìm hit ở bước này, và không đọc D1/D7 từ closed test.

Game: Đò Đèn (`games/do-den`, puzzle bus-jam màn dọc, đã có phân tích Royal Match và Bus Fever). Puzzle là thể loại có rủi ro kỹ thuật thấp nhất ở A1 `[ĐỀ XUẤT]`.

Kiểu dữ liệu, đặt tên trước khi viết code:
- `OfferDef { id, trigger, when: {minSession, minWins, minDay, segment}, items, priceTier, valueMultiplier, oncePerAccount, ttlHours, capPerDay }` trong bảng `offers.json`. Game chỉ phát sự kiện, bộ máy tự áp luật A3.
- `Ledger`: một tiền cứng và một tiền mềm. Mọi thay đổi đi qua một hàm để log và kiểm.
- `AnalyticsEvent` là danh sách cố định: `ftue_step`, `level_start/win/fail`, `offer_shown/click/buy/dismiss`, `ad_offer/show/reward`, `session_start/end`, `purchase`, `comic_*`.
- `AdPolicy { firstInterstitialLevel, minGapSec, maxPerSession, rewardedCapPerDay, noAdsForPayers }`.

Việc:

- [ ] B1. Bọc game bằng Capacitor 8/9, asset đóng gói trong app, chạy offline, gỡ `game-gate.js` của hub. Bằng chứng: APK debug chạy trên Xiaomi 17T và một máy Android yếu (Mali hoặc Adreno đời thấp), kèm số giây mở app.
- [ ] B2. Chống WebView chết.
  - Theo dõi `isContextLost()` và tự nạp lại.
  - Texture nhỏ, mỗi lúc một cảnh (`4-tech.md` rủi ro 1).
  - Draw call ≤80 `[ĐỀ XUẤT]`. Nguồn chỉ nói >~150 draw call là lúc nên đổi engine.
  - Bằng chứng: test ép mất context, game hồi lại được.
- [ ] B3. IAP: dùng RevenueCat Capacitor, hoặc `cordova-plugin-purchase` v13 nếu không muốn phụ thuộc bên thứ ba. Play Billing ≥8. Có nút khôi phục giao dịch (restore purchases). Bằng chứng: mua thử bằng tài khoản test, hoá đơn được xác nhận, restore chạy được.
- [ ] B4. Quảng cáo: `@capacitor-community/admob` có UMP và ATT, theo `AdPolicy`. Bằng chứng: không có ad nào trong phiên 1; rewarded hiện đúng điểm.
- [ ] B5. Bộ máy offer ở bản tối thiểu, chỉ 3 loại: gói khởi đầu, tiếp tục khi thua, bỏ quảng cáo kèm vé bỏ qua. Bằng chứng: test giả lập 3 kiểu người chơi (không nạp, nạp nhỏ, quay lại sau khi nghỉ), log không có offer trước lần thắng đầu và không vượt trần.
- [ ] B6. Analytics: GameAnalytics JS hoặc Firebase Analytics, cộng Firebase Remote Config. Thêm Crashlytics hoặc Sentry. Bằng chứng: event hiện trên dashboard, một crash cố ý hiện trong báo crash.
- [ ] B7. Store-ready cho Play.
  - Listing: icon, 4 ảnh, mô tả, từ khoá.
  - Privacy policy URL.
  - Form Data safety, khai đủ AdMob và analytics.
  - Xếp hạng tuổi IARC, quyết định Families/COPPA.
  - Remote kill switch.
  - Bằng chứng: Play Console không còn mục đỏ.
- [ ] B8. Closed test, nếu tài khoản cá nhân: 12 người, chơi thật 14 ngày, không thì Play từ chối production. Chỉ kiểm event bắn đúng và funnel chạy. Không đọc D1/D7 ở bước này. Bằng chứng: bản lên track closed, dashboard có event của tester.
- [ ] B9. Gửi duyệt production Play.
  - iOS đi sau nếu chủ dự án mở tài khoản Apple. Guideline 4.2 chỉ đòi app vượt mức "website đóng gói". Thêm Game Center, haptics, IAP là lời khuyên trên forum `[ƯỚC]`.
  - Apple duyệt thường 1–3 ngày (Runway đo trung bình ~14,6 giờ). Dự phòng tới 2 tuần.
- [ ] B10. Tách kit: chỉ đưa vào `D:/mobile-games/kit/` những module đã chạy thật ở B1–B9 (repo riêng ngoài hub, vì app cần build riêng và khoá ký riêng `[ĐỀ XUẤT]`). Bằng chứng: game thứ hai dựng được từ kit, không phải chép tay.

Dời sang sau, khi một game qua T4:
- Bộ máy offer đầy đủ 11 tầng của A3, có giả lập 30 ngày.
- Hoạt cảnh nhận quà dùng chung.
- Module truyện tranh.

## C. P2: xưởng ý tưởng và test thị trường rẻ

Chặn bởi G1 (ngân sách). Đây là cách publisher làm: test creative/CPI trước, làm giữ chân sau (`3-retention.md` §2.2).

- [ ] C1. Mỗi tháng ra ≥10 thẻ ý tưởng `[ĐỀ XUẤT]`. Mỗi thẻ 1 trang gồm:
  - Động từ và ràng buộc.
  - 5 game cùng loại đứng đầu store (tên, link, doanh thu ước tính).
  - Luật mới mà cả 5 game đó không có.
  - Khoảnh khắc đòi tiền đầu tiên.
  - Móc D1 và móc D7.
  - Danh sách asset CC0 (pack, file).
  - Một câu kể quảng cáo bằng cảnh có thật.
  - Cổng T1 chấm thẻ.
- [ ] C2. Thẻ qua T1 được dựng prototype 3–5 ngày: chỉ lõi, 10 màn, đủ để quay 3 video gameplay thật 15–30 giây.
- [ ] C3. Test CPI. Chạy video trên mạng quảng cáo rẻ (Philippines hoặc nước tương tự), trỏ về store listing thật (closed hoặc open test) hoặc trang thử. Ngân sách ~$50–100 mỗi ý tưởng `[ĐỀ XUẤT]`. Đọc CTR, IPM, CPI và so với trung vị của chính các ý tưởng trong đợt. Chỉ ý tưởng có CPI thuộc nhóm tốt nhất mới đi tiếp. Bằng chứng: bảng so sánh có số của mọi ý tưởng.

Hạt giống cho đợt đầu. Mỗi cái phải tự chứng minh luật mới ở T1, không thì bị loại ngay `[ĐỀ XUẤT]`.

| Hạt giống | Thể loại | Đối thủ gần nhất | Luật mới cần chứng minh | Asset có sẵn |
|---|---|---|---|---|
| Tiệm Máy Gắp | idle-arcade | My Perfect Hotel, Pizza Ready | Hàng trong tiệm do chính người chơi gắp được bằng tay ở máy gắp; nhân viên tự động hoá việc gắp về sau. Cần kiểm xem store đã có game claw-tycoon nào làm vậy chưa. | Kenney Mini Arcade, Characters, Shop (đã nén trong Máy Gắp Tí Hon) |
| Đoàn Diễu Hành | arcade đám đông | Count Masters, Mob Control | Đoàn là một hàng nối đuôi có thứ tự màu, cổng chỉ nhận đúng màu ở đầu hàng. Rủi ro kỹ thuật cao (A1), phải qua cổng kỹ thuật ở T2. | Kenney Mini Characters, Mini Arena |
| Hiệp Sĩ Một Chạm | roguelite nhẹ | Capybara Go, Archero 2 | Chưa có luật mới. Phải tự viết ra ở T1, không thì loại. Meta tối đa 2 trục. | KayKit Adventurers + Dungeon |

Đã loại "Chất Hàng Lên Xe": nó là Bus Jam đổi skin, lại trùng thể loại với Đò Đèn.

## D. P3 đến P6: từ prototype tới live-ops

- [ ] D1. P3, vertical slice 2 tuần cho ý tưởng qua C3: FTUE 20 màn, một vòng meta, offer bản tối thiểu (B5), quảng cáo, analytics. Cổng T2, T3.
- [ ] D2. Cổng kỹ thuật theo thể loại: prototype phải đạt p99 ≤33 ms trên máy Mali đời thấp với số vật thể có anim đúng như thiết kế, rồi mới qua T2. Không đạt thì xét Unity cho game đó.
- [ ] D3. P4, store-ready cho game mới: lặp lại B7, thêm 3 creative quay cảnh thật và quyết định ngôn ngữ cho nước soft launch.
- [ ] D4. P5, soft launch.
  - Chọn nước: Philippines để test UX rẻ, Canada hoặc Úc để đọc chi tiêu.
  - Mua ≥1.000 lượt cài mỗi bản.
  - Đọc bảng A5 kèm CI.
  - Dựng mô hình LTV–CPI sau phí store, thuế và RevenueCat (A8).
  - Cổng T4: giết, sửa tiếp (tối đa 3 bản) hoặc scale.
- [ ] D5. P6, scale và live-ops.
  - Nhịp tối thiểu: màn mới mỗi 2 tuần, luôn có 1 sự kiện (Royal Match giữ ≥2 sự kiện `[ĐO, 2021]`).
  - Ước công người·tuần trước khi bật.
  - Luật dừng live-ops khi doanh thu tuần không trả nổi công.
  - Mở thang offer đầy đủ A3.
  - Game ăn quảng cáo có DAU vài nghìn trở lên thì xét Unity + mediation (MAX hoặc LevelPlay), vì AdMob không mediation làm thấp eCPM.

## E. Phiên thẩm định và kiểm chứng

Luật:
- Phiên thẩm định là một agent mới, không phải agent đã làm game đó, dùng model khác nếu được. Lý do: người kiểm không được dùng chung giả định với người làm.
- Phiên chỉ đọc bằng chứng và tự chạy lại test, không sửa code.
- Kết quả ghi vào `review-T<n>.md` trong thư mục game: từng mục đạt hay trượt, kèm bằng chứng.

| Phiên | Đầu vào | Đạt khi (vị từ đo được) |
|---|---|---|
| T0 đường ống | APK, Play Console, dashboard, log B5 | B1–B9 có bằng chứng; mở app <3 giây trên máy yếu; log offer 0 vi phạm A3; restore purchases chạy |
| T1 ý tưởng | thẻ ý tưởng | Có đủ 5 game đối thủ (tên + link + ảnh). Phiên tự tìm trên store và chỉ ra được luật mới không có ở cả 5 game. Món bán gỡ giới hạn do màn tạo ra. Asset liệt kê tới tên file. Kịch bản quảng cáo chỉ dùng cảnh có trong prototype. |
| T2 vui | prototype, bot log, video | Bot thắng ≥70% ở 10 màn đầu. ≤5% màn bot luôn thắng hoặc luôn thua. Từ log, hành động đầu tiên <30 giây. Có 1 người thật chơi 15 phút, có ghi hình. Qua cổng kỹ thuật D2. |
| T3 slice | APK, analytics thử | p99 ≤33 ms, khung giật <1%, 0 crash/ANR trong 3 lần × 30 phút trên máy yếu. Mở app <3 giây. 0 popup/ad trước lần thắng đầu (đọc từ log event). Checklist A6 đủ. |
| T4 số | dashboard cohort | Mỗi bản ≥1.000 lượt cài. Từng dòng bảng A5 ghi số kèm CI 95%. Quyết định giết/sửa/scale đúng theo bảng. |
| T5 offer | log offer người thật | 0 vi phạm A3 trong log. Có tỉ lệ `offer_shown → click` theo từng offer. Review store dưới 3 sao có chữ "popup" hoặc "quảng cáo" được đếm và trích ra. |

Mỗi game còn có một lượt "thử như người mới": dùng tài khoản sạch, quay màn hình 10 phút đầu cho chủ dự án xem.

## F. Cách chạy agent

- P1: một agent làm Đò Đèn trọn đường, sau đó tách kit.
- P2–P3: tối đa 3–4 agent song song, mỗi agent một game một thư mục, theo skill `long-running-plan` (chế độ tiết kiệm mặc định). Không agent nào sửa kit trực tiếp; đề xuất sửa kit đi qua agent giữ kit.
- Mỗi agent dừng ở mỗi cổng, chờ phiên thẩm định. Agent không tự chấm mình.
- Số liệu ghi vào `docs/METRICS.md` của từng game để phiên sau đọc lại.
- Trước mỗi lần lên store, chạy cổng crash, fps, tối ưu của chủ dự án (đo A/B ms/khung, p99, phiên dài).

## G. Quyết định của chủ dự án

1. **Ngân sách test (chặn P2).**
   - Một lần đọc D1 cần ~1.000 lượt cài. Với CPI nước rẻ $0,1–0,3, mỗi lần đọc tốn khoảng $100–300 `[ĐỀ XUẤT, CPI ước]`.
   - Mỗi ý tưởng: test CPI ~$50–100, rồi tối đa 3 bản × $100–300 nếu qua.
   - Không có ngân sách thì chỉ làm được P1.
2. **Tài khoản store.**
   - Google Play cá nhân (closed test 12 người × 14 ngày) hay tổ chức (cần D-U-N-S).
   - Có mở Apple Developer ($99/năm) không.
3. **Kế toán** xác nhận phần thuế ở A8.

## Phụ lục: nguồn

- `D:/casual-research/mobile-iap-2026-12/1-genres.md`: thể loại, doanh thu, bảng xếp hạng.
- `.../2-iap-timing.md`: thang offer, luật chống khó chịu, quy định store.
- `.../3-retention.md`: động lực D1/D7, cổng publisher, postmortem.
- `.../4-tech.md`: Capacitor, IAP, ads, analytics, store, phí và thuế.
- `.../5-cases.md`: Pixel Flow, Screwdom, Block Blast, Capybara Go, Legend of Mushroom, Kingshot.
- `.../6-narrative.md`: cốt truyện và truyện tranh mở đầu.
- `.../7-clip-offer-logs.md`: thời điểm offer quan sát từ clip phiên đầu (4 game, footage yếu, §7 liệt kê clip cần thử lại).
- `.../review-plan.md`: phiên thẩm định plan bản đầu.
- `D:/casual-research/market.md`: Royal Match, bus-jam, hybrid-casual.
