# Plan: game web free có gói IAP giả để tìm game có tiềm năng

Ngày 2026-12-19. Chủ dự án chốt: làm game free trên web (hub) trước, có gói nạp giả để tự trải nghiệm và xem con nào có tiềm năng. Chưa lên store, chưa mua lượt cài. Không làm thêm puzzle quá casual; Đò Đèn chưa đủ.

Plan mobile đầy đủ vẫn ở `brain/plans/mobile-iap-portfolio.md`. Luật thiết kế lấy từ phần A của plan đó (thang gói nạp A3, giữ chân A4, tuân thủ A6). Plan này chỉ là chặng web.

## Luật

- Gói nạp giả luôn ghi rõ "Mua thử, không trừ tiền". Không thu tiền thật, không xin thông tin thanh toán.
- Mọi gói chạy qua module chung `js/fake-shop.js` (một agent giữ). Game chỉ phát sự kiện (`win`, `fail`, `out_of_currency`, `feature_unlock`) và nhận vật phẩm qua `onGrant`.
- Thang gói theo A3: phiên 1 không bán gì; không popup trước lần thắng đầu; offer gắn với nhu cầu ngay lúc đó; mỗi lần mua có hoạt cảnh nhận quà.
- Mỗi game có ít nhất một luật mới so với game top cùng loại (A2.8), 3D bằng asset CC0 (Kenney ở `D:/kenney-ref`, KayKit ở `D:/kaykit-ref` hoặc tải từ GitHub `KayKit-Game-Assets`), chạy trên điện thoại (Xiaomi 17T, 2756x1268) và PC.
- Điều khiển: bắn/nhắm bằng chuột trái theo hướng chuột trên PC, kéo ngón trên điện thoại; không auto-aim, không phím lạ.
- Lên hub sớm, bump `rev`, kiểm trên Pages.

## Đo tiềm năng

Mỗi game ghi sự kiện vào module: phiên, màn, thắng/thua, offer hiện/bấm/mua giả, gói nào. Có trang tổng hợp trong game (`?stats=1`) để chủ dự án và đồng nghiệp xem lại. Gửi về Supabase nếu có bảng; nếu chưa thì giữ localStorage và ghi rõ là chưa gom.

Tiêu chí "có tiềm năng" khi chủ dự án và đồng nghiệp chơi `[ĐỀ XUẤT]`: muốn quay lại chơi ngày hôm sau; bấm thử ít nhất một gói vì muốn món đó chứ không vì tò mò; chơi phiên thứ hai dài hơn phiên đầu.

## Đợt 1

| Game | Thể loại | Luật mới | Asset |
|---|---|---|---|
| Hầm Rút Bài (`games/ham-rut-bai`) | roguelite hành động 3D kiểu Archero | Trước mỗi phòng, người chơi rút phòng kế tiếp từ 3 lá bài (quái nào, thưởng gì, rủi ro bao nhiêu) | KayKit Adventurers, Dungeon, Skeletons |
| Tiệm Máy Gắp (`games/tiem-may-gap`) | idle-arcade tycoon kiểu My Perfect Hotel | Hàng trong tiệm do người chơi tự gắp bằng máy gắp (kỹ năng); thuê nhân viên để tự động hoá về sau | Kenney Mini Arcade, Characters, Shop (đã nén ở `games/may-gap-ti-hon/models`) |

- [ ] Module `js/fake-shop.js` + `css/fake-shop.css` + test.
- [ ] Hầm Rút Bài bản chơi được: lõi, 1 chương, meta 2 trục, gói nạp giả, lên hub.
- [ ] Tiệm Máy Gắp bản chơi được: lõi, 3 khu mở rộng, gói nạp giả, lên hub.
- [ ] Phiên thẩm định riêng cho mỗi game: chơi thật, đọc log offer, đối chiếu A3/A4/A6, ảnh chụp.
