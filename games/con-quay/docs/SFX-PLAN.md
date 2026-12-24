# Kế hoạch bộ tiếng, vòng 2 (đã làm đủ năm đợt, 24/12/2026)

Hiện trạng đo từ code 24/12/2026: 294 hiệu ứng món chia nhau 38 tiếng, 14 tiếng gánh 224 hiệu ứng (`el_wind` 24, `ui_snap` 23, `el_shadow` 18). Nhiều sự kiện trong trận chưa có tiếng riêng: đóng băng, tan băng, độc, choáng, né, chặn, đánh kép, đúng bài, vỡ món, bám thành.

Giá: ElevenLabs `eleven_text_to_sound_v3`, 10 credit một giây (đo 23/12: 112,8 giây hết 1.128). Còn 23.454 credit. Trần vòng này 2.000.

| Đợt | Tiếng | Giây × bản | Credit |
|---|---|---|---|
| 1. Chỗ đang câm | đóng băng, băng vỡ, độc, choáng, né, chặn, đánh kép, đúng bài, vỡ món, bám thành | 7,5 × 2 | 150 |
| 2. Cú va | nhẹ 4 bản, nặng 3 bản, chí mạng 3 bản | 10,4 | 104 |
| 3. Chiêu cuối | cửu vĩ hồ có tiếng riêng; phượng bổ nhào, rồng quét, hổ vồ, núi rơi | 20,2 | 202 |
| 4. Họ món | băng, nhớt độc, trống, chiêng chuông, pháo, đồng xu, thuỷ tinh, gỗ, lò xo, máy nổ, nước và hơi, giấy, côn trùng, xích roi | 14 × 2 | 280 |
| 5. Phần thưởng | lên đời, trọn bộ, mua | 3,9 × 2 | 78 |

Tổng lượt đầu khoảng 814, chừa phần còn lại để làm lại tiếng không đạt. Không tạo nhạc mới. Không tạo tiếng riêng cho từng món.

Thứ tự: đợt 1 và 2 gắn vào game, đo, đưa nghe trong trận. Đạt mới làm đợt 3 tới 5.

Cổng cho mỗi tiếng: đầu tiếng rơi đúng khung hình (lệch dưới 20 ms so với `onsetMs`), đỉnh không quá -1 dBTP, đúng bậc trong thang của skill `game-audio-discipline` so với nhạc nền, tối đa 3 bản kêu cùng lúc, chiêu cuối và kết liễu là to nhất. Đo cả trận bằng tiếng xuất từ `tools/clip.mjs`: -18 tới -16 LUFS.

Kết quả: 84 bản tạo ra, 883 credit, 36 tiếng vào game (`audio/SOURCES.md`). Sáu bản hỏng lời tả được tạo lại hoặc thay bằng tiếng tổng hợp (lò xo, pháo). Luật phát tiếng ở `js/audio.js`: `e.g` = 0 thì im, `tired()` làm tiếng lặp nhỏ dần, 1/4 giây tối đa 4 tiếng thường. Đo cả trận: `node tools/clip.mjs x.wav l <cặp đấu.json>`.

Còn thiếu: tai người nghe trên loa điện thoại.
