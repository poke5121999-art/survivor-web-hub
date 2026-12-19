# Tiệm Máy Gắp

Game idle-arcade 3D (kiểu My Perfect Hotel / Pizza Ready) cho hub, bản thử miễn phí có gói nạp **giả** (mua thử, không trừ tiền). Bạn mở một tiệm máy gắp nhỏ: chạy quanh tiệm, khách vào đổi xu, chơi máy, trả tiền; bạn nhặt tiền và đứng lên các ô mở khoá để thêm máy, nhân viên, trang trí, khu mới. Mục đích: để chủ dự án và đồng nghiệp tự cảm nhận game có tiềm năng thương mại trên mobile hay không (kế hoạch: `brain/plans/web-fake-iap-prototypes.md`, luật bán A2/A3/A4/A6 của `brain/plans/mobile-iap-portfolio.md`).

Dọc màn hình là chính, chơi được cả trên PC. Mọi chữ tiếng Việt có dấu.

## Luật mới (điểm khác game cùng thể loại)

Quà trong máy là **hàng tồn do chính bạn gắp**. Ở "kho gắp" cạnh cửa có một hố quà và một móc: chạm lần 1 dừng móc theo chiều ngang, chạm lần 2 dừng theo chiều sâu, móc thả xuống và kẹp quà gần nhất trong vòng tròn trắng. Quà vào túi, bạn mang đi giao vào từng máy. Máy chứa quà hiếm hút nhiều khách hơn (hệ số hấp dẫn theo bậc) và thu phí cao hơn (×1 / ×2,6 / ×7 / ×20). Vì vậy kỹ năng quyết định ở đầu game: nhắm đúng quà tím/vàng. Về sau thuê **Thợ Gắp** (tự gắp quà thường vào khay), **Giao Hàng** (mang từ khay vào máy), **Thu Ngân** (tự nhặt tiền) thì phần idle tiếp quản.

## Vòng chơi

1. Gắp quà ở kho (đứng yên trước kho là móc tự bật).
2. Ra ngoài giao quà vào máy (đứng gần máy, quà tự chuyển).
3. Khách vào → đổi xu ở quầy (tiền ra ở chồng tiền cạnh quầy) → chơi máy (tiền ra ở chồng tiền cạnh máy) → ăn snack nếu có quầy.
4. Nhặt tiền (đi qua chồng tiền), đứng lên ô mở khoá: vòng tiến độ chạy, đủ tiền thì mở.
5. Nâng cấp ở tờ "Nâng cấp": túi, giày, càng rộng, móc đa năng, giá vé, ngăn chứa; nâng cấp nhân viên ở tab "Nhân viên".

Ba khu mở tuần tự bằng ô cổng: Tiệm Lề Phố, Phố Đèn Neon, Sảnh Pha Lê. Mỗi khu có máy mới, quà hiếm hơn và khách mới. Luôn có ô kế tiếp trong khoảng 1–3 phút (khu 3 về sau thưa hơn, xem bảng).

Phần thưởng giữ chân: tiền ngoại tuyến tối đa 2 giờ (gấp đôi nếu xem quảng cáo), rương vàng mỗi ngày (một quà cực hiếm trở lên + tiền), nút ×2 thu nhập 3 phút bằng quảng cáo.

## Điều khiển

- Điện thoại / chuột: chạm đất để đi (chạm gần máy, khay, quầy, ô thì tự snap tới đúng điểm đứng). Ở kho gắp, chạm bất kỳ chỗ nào hoặc nút GẮP! để dừng móc. Nút "Ra ngoài" để rời kho.
- PC: WASD hoặc mũi tên để đi, Space để gắp, Esc đóng tờ.
- `?fixed` bước thời gian cố định (cho test), `?shop=1` hiện nút cửa hàng ngay phiên 1, `?stats=1` hiện bảng số liệu offer của FakeShop, `?cash=N` đặt tiền, `?seed=N` đặt hạt giống.

## Mô hình dữ liệu

Các hình dạng chốt trước khi viết sim (`js/data.js` + `js/sim.js`):

| Tên | Trường chính |
|---|---|
| Prize | `{ id, name, tier 0..3, model, plush? }` 11 món: bình thuốc, hũ gốm, thùng gỗ, chìa khoá, 3 thú bông (zombie, rô-bốt, hiệp sĩ, người ngoài hành tinh), xu to, cúp, rương |
| Machine | `{ id, slot, type, stock:[prizeId], pile (tiền chờ nhặt), skin }`; loại ở `MACHINES` (phí gốc, thời gian chơi, sức chứa) |
| Customer | `{ id, state, x, z, plays, machine, snack, bubble }` máy trạng thái enter → queue → buy → choose → toMachine → play → (toSnack → snack) → leave; không lưu |
| Worker | `{ id, role: mechanic/runner/cashier/vip, lvl, home }` |
| Pad | `{ id, area, kind: machine/worker/deco/snack/gate, cost }` |
| Economy | hằng số `ECON`, `TIERS`, `UPGRADES` trong `data.js`; hàm `incomeMult`, `attract`, `incomePerMin`, `offlineEarnings` trong `sim.js` |
| Shop | quầy đổi xu, kho gắp (hố quà + khay), ô chứa quà trên mỗi máy |
| Save | `js/save.js`, khoá `tmg-save-v1`: tiền, ngọc, ô đã mở, máy và hàng tồn, nâng cấp, nhân viên, túi, khay, vị trí RNG, `lastSeen` |

Sim thuần (không THREE/DOM): RNG mulberry32 có hạt giống và bộ đếm để lưu/khôi phục, bước cố định (1/60 s trong trình duyệt, 1/30 s trong `balance.mjs`). Bot chạy headless dùng chính `sim.js`.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html` | importmap có `?v=20261219a`, `game-gate.js` đầu `<head>`, DOM HUD / tờ / hộp thoại |
| `js/data.js` | dữ liệu tĩnh: quà, máy, ô, nâng cấp, kinh tế, toạ độ |
| `js/sim.js` | mô phỏng xác định: người chơi, hố gắp, khách, nhân viên, ô, ngoại tuyến, mục tiêu dẫn đường |
| `js/world.js` | 3D: sàn/tường gộp theo pack, máy, nhân vật, InstancedMesh quà / tiền / bục / glow / bóng, camera, kho gắp |
| `js/ui.js` | DOM: HUD, mũi tên, thẻ giá ô, bong bóng cảm xúc, chữ nổi, tờ nâng cấp, hộp thoại |
| `js/shop-adapter.js` | cầu nối `js/fake-shop.js` (catalog, offer, onGrant). Không có fake-shop thì no-op |
| `js/main.js` | khởi động, nhập liệu, lưu, ngoại tuyến, vòng lặp, API test `window.TMG` |
| `js/fx.js`, `js/assets.js` | hạt, âm thanh, nạp GLB nén (chép từ `games/may-gap-ti-hon`) |
| `tools/balance.mjs`, `tools/bot.mjs` | mô phỏng cân bằng 60 phút và bot chơi |

## Nạp giả (FakeShop)

Game phát `win` (mỗi ô mở), `feature_unlock` (mỗi khu mới), `out_of_currency` (đứng trên ô không đủ tiền quá 2 giây, một lần mỗi lần đứng), `session_start`. Luật "phiên 1 không bán, không offer trước lần thắng đầu" do `fake-shop.js` giữ (`sessions < 2 || wins < 1` thì không offer) và game giấu thêm nút cửa hàng, ngọc+, quảng cáo trong phiên 1.

| Gói | Giá | Nhận |
|---|---|---|
| Gói Khởi Nghiệp (một lần) | $1,99 | Cô Mai VIP (gắp cực nhanh, hay ra quà hiếm), 300 ngọc, máy gắp mạ vàng |
| Túi / Hộp / Rương / Kho Ngọc | $0,99 / 4,99 / 9,99 / 19,99 | 80 / 480 / 1100 / 2400 ngọc |
| Bỏ Quảng Cáo + Vé | $3,99 | bỏ quảng cáo, 5 vé bỏ qua |
| Tăng Tốc 4 Giờ | $2,99 | ×2 thu nhập 4 giờ (cả khi vắng) |
| Mở Khu Sớm | $5,99 | vốn đúng bằng giá ô cổng khu kế + 150 ngọc, hiện ngay khi có khu mới |
| Tiệm Pass | $4,99 | 30 ngày +50% thu nhập, +2 ô túi, 150 ngọc |

Offer: `area_early_unlock` và `starter_unlock` ở `feature_unlock`; `starter_oc` rồi `boost_oc` ở `out_of_currency`; `pass_session` ở `session_start` từ phiên 3. Ngọc tiêu vào "Hồi hàng tức thì" (8) và "Gói vốn 15 phút" (20), tab Ngọc.

## Bảng cân bằng

`node tools/balance.mjs 60` mô phỏng người chơi "tối ưu" (gắp quà hiếm, nhặt tiền, mua nâng cấp rẻ) và "để yên" (chơi phút đầu, sau đó chỉ vào 1 phút mỗi 5 phút). Mục tiêu: ô đầu trong 30 giây, khu 2 ở khoảng phút 12, khu 3 ở phút 25–30. Kết quả `[ĐO TRONG REPO]` (phút kể từ lúc bắt đầu):

| Ô | Giá | Tối ưu | Để yên |
|---|---|---|---|
| p1 máy gắp #2 | 30 | 0,3 | 0,3 |
| p2 Thợ Gắp | 100 | 0,4 | 0,5 |
| p3 Ném Rổ | 200 | 1,0 | 0,9 |
| p4 chậu hoa | 150 | 0,7 | 0,8 |
| p5 quầy snack | 280 | 2,1 | 10,1 |
| p6 Thu Ngân | 410 | 1,5 | 5,0 |
| p8 Giao Hàng | 600 | 3,8 | 10,4 |
| p7 Pinball | 550 | 5,2 | 15,1 |
| p9 Máy Nhảy | 850 | 6,6 | 15,1 |
| **g2 mở Phố Đèn Neon** | 1 700 | **11,7** | 20,0 |
| q1–q11 (khu 2) | 940 – 4 940 | 12,2 – 26,4 | 20 – 45 |
| **g3 mở Sảnh Pha Lê** | 5 000 | **27,6** | 45,1 |
| r1–r8 (khu 3) | 4 500 – 18 000 | 28,4 – 55,7 | 50+ |

Thu nhập mỗi phút (trung bình mỗi 5 phút, người tối ưu): 1,0K, 1,1K, 2,3K, 3,1K, 4,0K, 5,0K, 5,6K, 5,4K, 6,1K. Người để yên: 0, 0, 0,5K, 0,5K, 0,8K, 1,4K rồi tăng chậm. Phút 0–12 ô tới đều 30–150 giây một ô; khu 3 về sau các ô giãn tới 5–10 phút (chưa lấp, xem "Còn thiếu").

Bảng giá các khu đã chỉnh bằng cách nhân hệ số theo khu (khu 1 ×0,85, khu 2 ×0,52, khu 3 ×0,5 so với bản đầu) vì thu nhập tăng nhanh hơn giá. Phí máy khu 2 trở lên nhân đôi và phí đổi xu theo khu (8 / 22 / 50) để thu nhập theo kịp.

Ngoại tuyến: `sim.offlineEarnings(giây)` = lượt chơi (nhỏ hơn giữa cầu khách và cung quà, cung gồm thợ gắp ×0,35 nếu chưa có Giao Hàng) × doanh thu mỗi lượt × hệ số thu nhập × 0,25 (× 0,6 nếu chưa có Thu Ngân), trần 2 giờ, dưới 60 giây bằng 0. Bản trước dùng 0,55 và 2 giờ vắng cho $121K, đủ mua cả khu 2 trong một lần mở lại, nên hạ xuống 0,25.

## Tài sản và giấy phép

- Mô hình: Kenney Mini Arcade, Mini Characters, Mini Shop, Mini Dungeon (quà), Mini Arena (cúp, sàn khu 3), CC0, đã nén ở `models/` (chép từ `games/may-gap-ti-hon/models`, pipeline ở đó), kèm `anims.glb` dùng chung. Thú bông là mesh nhân vật Mini lấy ở tư thế gốc.
- Âm thanh, CC0 Kenney: `audio/` gồm tap, tick, click, coin, drop, open, win, prize (từ game chị em), `unlock` (Music Jingles `jingles_HIT02`), `cash` (Casino Audio `chips-collide-2`), `pop` (Interface Sounds `maximize_006`). Cả ba file mới mã hoá lại -2 dB. Mức đo bằng `audio_levels.py`, `GAIN` trong `js/fx.js` đưa về bậc lặp -24, phản hồi -19, chốt -15 (Mmax), đỉnh thật ≤ -1 dBTP. Không có nhạc nền: pack Music Jingles chỉ có đoạn ngắn, dùng làm tiếng mở khoá.
- UI: `ui/` (Kenney UI Pack, CC0) chép từ game chị em; phần lớn giao diện vẽ bằng CSS.
- Hạt: Kenney Particle Pack, CC0 (`fx/`).
- Font Baloo 2 (OFL, `fonts/OFL-Baloo2.txt`), three.js (MIT, `vendor/LICENSE`).
- Không dùng kit ngoài dòng Mini (food-kit, furniture-kit, holiday-kit), vì `games/may-gap-ti-hon/README.md` đã ghi chúng lệch phong cách với Mini (colormap chuyển màu, tỉ lệ khác).

## Kiểm thử

```sh
export PW_EXE="C:/Program Files/Google/Chrome/Application/chrome.exe"
node tools/balance.mjs 60                  # bảng cân bằng (trong games/tiem-may-gap)
node test/tiem-may-gap-sim.js              # bot + chuột/WASD thật + lưu/tải + ngoại tuyến + rương + FakeShop thật
node test/tiem-may-gap-perf.js 2756x1268   # ms/khung, p99, draw call (423x919 cho màn dọc)
node test/tiem-may-gap-shots.js 423x919    # ảnh màn dọc vào docs/shots
```

`test/tiem-may-gap-sim.js` kiểm 24 điều. Sim xác định (hai lần cùng hạt giống giống hệt, hạt khác thì khác); chuột thật chạm đất đi tới kho, chạm đúng lúc gắp được quà, chạm vào máy giao quà, phím A đi sang trái; khách chơi và trả tiền; bot lên khu 2 (13,2 phút chơi, 11 ô, 6 máy, 3 nhân viên) và adapter nhận `feature_unlock` + `win`; lưu rồi tải lại trang giống hệt; ngoại tuyến 3 giờ bị chặn ở 2 giờ, hộp "Chào mừng trở lại" hiện và nhận được; rương ngày chỉ nhận một lần; `out_of_currency` làm FakeShop thật bật `starter_oc`, mua thử gói khởi nghiệp thì nhận VIP + máy vàng + 300 ngọc; không lỗi trang.

Đo hiệu năng `[ĐO TRONG REPO]` (SwiftShader headless, CPU nên ms chỉ để so tương đối): draw call tối đa 61 ở khu 3 đầy (15 máy, 8 nhân viên, 7 khách), 26–32 lúc khởi đầu; trần 80. Ở 423x919: 2,2–3,1 ms mỗi khung vẽ, p99 ≤ 19 ms; DOM 85 phần tử; texture ổn định 42 sau 50 phút (đã dọn skeleton khách rời tiệm).

## Cái bẫy đã sập

- Model nén meshopt dùng thuộc tính lượng tử hoá (Int16 chuẩn hoá). `mergeGeometries` văng lỗi vì kiểu mảng khác nhau; phải đổi sang Float32 từng thuộc tính (`floatGeom` trong `world.js`).
- Thú bông lấy từ mesh skin: phải dùng `SkinnedMesh.getVertexPosition` (tư thế gốc) và tính lại pháp tuyến, nếu không bị tối đen.
- Mỗi nhân vật clone có texture xương riêng; khách đi rồi phải `skeleton.dispose()`, nếu không texture tăng mãi (đo 78 sau 50 phút, giờ ổn định).
- Tường Mini có mặt trên xám đậm và dày 0,6: nhìn từ trên xuống thành thanh đen. Phải ép mỏng (`sz` 0,4, `sy` 0,85) và bỏ model có cửa sổ (hộp đen).
- Camera dọc: để theo người chơi thì mất sàn; kẹp theo khu người chơi đang đứng, nếu không khu 1 mất khỏi màn khi mở khu 2.
- `fake-shop.js` chỉ bật offer khi `sessions >= 2 && wins >= 1`: phải phát `win` mỗi lần mở ô, nếu không offer không bao giờ hiện. Test phải đặt `sessions` tay.
- Shell test mới mỗi lần gọi nên `PW_EXE` không giữ; `test/tiem-may-gap-lib.js` mặc định về Chrome hệ thống.
- Bot trong trình duyệt chạy bước 1/60 s còn `balance.mjs` dùng 1/30 s, nên mốc giữa hai nơi lệch vài phần trăm (khu 2 ở 11,7 so với 13,2 phút khi có chuột thật và tay nghề kém hơn bot).

## Còn thiếu / giả định

- Giả định: một lượt thưởng quảng cáo giả lấy thẳng từ `FakeShop.rewardedAd`; "vé bỏ qua" do FakeShop giữ, game chỉ ghi số vé nhận từ gói.
- Khu 3 mở được nhưng nội dung ngắn (11 ô) và giãn dần sau phút 40; chưa có đích cuối (prestige).
- Chưa có nhạc nền; chưa nghe thử trong trình duyệt thật (test chỉ kiểm số lần gọi và mức tiếng bằng số đo).
- Chưa thử trên điện thoại thật Xiaomi 17T, chỉ viewport 423x919, 1280x720 và 2756x1268.
- Thú bông còn nhỏ và tối so với đồ gốm; cần chủ dự án xem.
