# Trailer (24/12/2026)

Bản dựng, kịch bản cắt và đồ nghề nằm ngoài repo ở `D:/con-quay-ref/trailer/`:

- `shoot.mjs <cfg.json> <ra> [prev]`: quay một trận bằng góc máy điện ảnh (`low`, `close`, `chase`, `foe`, `top`), đồng hồ ảo của `tools/clip.mjs`, tắt HUD nếu cfg không có `hud`. Chiêu cuối và cú kết liễu giữ góc máy của game.
- `pages/zz-build.html`, `pages/zz-text.html`: cảnh lắp con quay và lớp chữ. Chép tạm vào `tools/` lúc quay, quay xong thì xoá.
- `cuts.py`: bảng cắt theo phách 0,4 giây (150 BPM). `edit.py [prev|tieng]`: dựng, trộn, cân về -14 LUFS.
- Thứ tự: `prev` để coi thử 540p, đúng rồi mới dựng 1080p60.

Nhạc: "Volatile Reaction", Kevin MacLeod (incompetech.com), CC BY 4.0. Đăng ở đâu cũng phải ghi tên này.
