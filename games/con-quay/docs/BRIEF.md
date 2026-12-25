# Câu của món, bí kíp, địch, sự kiện

Người chơi lười đọc phải hiểu món làm gì **ngay lần chạm đầu**. Vì vậy câu là tiếng Việt trọn vẹn, biểu tượng chỉ đứng kèm số để mắt bắt nhanh, không bao giờ đứng thay chữ. (Bản cũ viết bằng chuỗi biểu tượng; người thẩm định 25/12/2026 không đoán ra nên đã bỏ.)

## Tệp

- `js/data/brief/p0..p3.js`: món. `'id': [câu chính, khả năng bậc 2, bậc 3, bậc 4]`, bậc nào không có thì `''`.
- `js/data/brief/bk.js`: bí kíp, một câu. Bí kíp trùng mã với món nằm ở `SAME_ID`.
- `js/data/brief/foe.js`: câu ngắn của địch, linh thú, bùa, sạp.
- `js/data/quests.js`: nhiệm vụ. `js/data/terms.js`: từ khoá, mỗi từ một câu đủ và một câu ngắn. `js/ui/gloss.js` tự ghi nghĩa ngắn dưới câu trong ba lần đầu gặp từ đó.

## Cú pháp

- `<dmg {k}>` ra hình, số đậm và tên: "6 sát thương". `<dmg! {k}>` bỏ tên khi câu đã nói sẵn.
- `{k}`, `{k*3}` lấy từ `v` của món nên số tự đổi theo bậc. Số cố định thì viết thẳng.
- Tên đi kèm: dmg sát thương, burn Cháy, poison Độc, curse dấu Nguyền, charge điện, shield Giáp, heal khoá, lock khoá tối đa, spin và drain sức quay, rage Nộ, crit chí mạng, gold vàng, xp kinh nghiệm; cd, stun, freeze, haste giây.

## Một thứ một tên

| Viết | Không viết |
|---|---|
| địch | đối thủ, kẻ địch, "nó" khi chưa nói "địch" |
| người chơi khác | trận bóng, đấu trường |
| món | part |
| Rương | kho |
| bậc | đời |
| hồi khoá, mất khoá | vá, siết lại, lỏng |
| Cháy, nạp điện | Nung, Tích điện |
| dán bùa | yểm bùa |
| kinh nghiệm | XP |

## Luật viết

1. Khi nào trước, ra gì sau: "Đánh trúng: gây 6 sát thương và 4 Cháy."
2. Câu chính tối đa 24 chữ, khả năng 18, bí kíp 20, địch 7, nhiệm vụ 7. Hộp hiện nhiều nhất ba câu, dư thì nằm sau nút "Thêm N khả năng".
3. Số từ 3 trở lên là số tròn. Dưới 3 giữ một số lẻ vì làm tròn sẽ sai. Không có "+0", "0%". Món chưa có tác dụng thì nói thẳng.
4. Không bịa, không đổi nghĩa, không giấu cái giá phải trả. Số phải có trong câu gốc.
5. Đọc to lên. Phải đọc lại lần hai mới hiểu thì viết lại.

Kiểm: `node tools/brief.mjs`. In ra để đọc bằng mắt: `node tools/brief.mjs --print món` (hoặc `bk`, `foe`, `event`, `long`). Công cụ quét cả chữ viết thẳng trong giao diện.
