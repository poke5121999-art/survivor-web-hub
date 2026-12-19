# Hầm Rút Bài

Roguelite hành động 3D kiểu Archero, màn dọc (chơi được cả trên PC). Bản thử miễn phí trên hub để chủ dự án và đồng nghiệp tự cảm nhận xem game có tiềm năng thương mại trên mobile không, kèm gói nạp **giả** ("Mua thử, không trừ tiền"). Kế hoạch gốc: `brain/plans/web-fake-iap-prototypes.md`; luật bán lấy từ `brain/plans/mobile-iap-portfolio.md` (A2, A3, A4, A6).

Trạng thái: bản chơi được đầu tiên (2026-12-19), rev `20261219a`. Hub card do coordinator thêm (file này không sửa `data/games.js`).

## Luật mới (A2.8): rút phòng kế tiếp từ 3 lá bài

Trước mỗi phòng người chơi rút phòng kế tiếp từ **3 lá**. Mỗi lá ghi rõ quái (loại và số lượng), phần thưởng (vàng, chọn kỹ năng, rương trang bị, hồi máu) và mức **rủi ro** (thấp / vừa / cao). Ba lá luôn có đủ ba mức rủi ro và luôn có ít nhất một lá kỹ năng, nên người chơi tự dựng con đường rủi ro đổi thưởng của mình.

- Rủi ro càng cao thì quái càng đông và dai hơn (x0,85 / x1,2 / x1,6 số quân; máu x1 / x1,08 / x1,18), đổi lại vàng x1 / x1,6 / x2,4, rương hạng cao hơn, thẻ kỹ năng cho 2 lần chọn.
- Phòng 5 và 10: cả 3 lá là **Tinh Anh** (một tinh anh cầm đầu, ba món thưởng khác nhau). Phòng 16: lá **trùm Vua Xương**. Một chương = 15 phòng + trùm.
- Rút bài chỉ phụ thuộc hạt giống + số phòng + tỉ lệ máu, gọi lại ra y hệt (có test).
- Khi hết phòng: xong rồi mới nhận phần thưởng của lá đã chọn (chọn 1 trong 3 kỹ năng, mở rương, v.v.).

## Điều khiển (luật của chủ dự án, không auto-aim, không phím lạ)

| | Đi | Bắn / nhắm |
|---|---|---|
| PC | W A S D (mũi tên cũng được) | giữ **chuột trái**: bắn theo hướng con trỏ; có vạch ngắm mờ |
| Cảm ứng | cần ảo ở nửa **trái** màn hình (cần hiện ở chỗ ngón chạm) | chạm giữ hoặc kéo ở nửa **phải**: bắn theo hướng ngón tay |

Vừa đi vừa bắn được. Esc hoặc nút tạm dừng để dừng ván.

## Vòng chơi

1. Vào hầm → chọn 1 trong 3 kỹ năng làm quà khởi hành.
2. Rút phòng → đánh (quái ra theo đợt, tối đa ~9 con cùng lúc) → dọn xong thì nhận thưởng của lá → rút phòng kế.
3. 15 phòng + trùm Vua Xương (4 đòn: lao thẳng có vạch báo, vòng đạn, đập đất, gọi lính khi dưới 60% máu).
4. **Không phí ván**: vàng và XP được nộp vào `MetaSave` sau mỗi phòng và khi chết; chết, bỏ ván hay thắng đều giữ.

### 15 kỹ năng cộng dồn (`js/data.js`)

Đa Tiễn, Nảy Tường, Lưỡi Xoay, Xuyên Thấu, Tay Nhanh, Sức Mạnh, Chí Mạng, Lửa Cháy, Băng Giá, Hút Máu, Sinh Lực, Giày Gió, Đạn Nổ, Bắn Sau Lưng, Sét Lan. Mỗi kỹ năng tối đa 2 đến 4 cấp; ghép với nhau (đa tiễn + nảy + xuyên) là chỗ vui.

### Quái

Lính Xương (đông, lao thẳng), Chiến Binh Xương (chậm, dai, vung đòn có báo trước), Sát Thủ Xương (báo vạch rồi lao), Pháp Sư Xương (giữ khoảng cách, bắn đạn chậm né được), Vua Xương (trùm). Tinh anh: máu x3, to hơn, vàng ánh, rơi nhiều hơn.

### Meta: chỉ hai trục

- **Cấp anh hùng** (XP kiếm từ quái, tự lên cấp, tối đa 30): +5% máu và +4% sát thương mỗi cấp.
- **Hàng 3 ô trang bị** (vũ khí, giáp, bùa) với 5 hạng hiếm (thường, tốt, hiếm, sử thi, huyền thoại) từ rương; nâng cấp bằng vàng (tới +10). Rương hiện món đồ, so với món đang đeo, rồi chọn trang bị hoặc bán.
- Anh hùng khác (Bóng Đêm, Man Tộc, Hiệp Sĩ, Pháp Sư) chỉ là **trang phục**, không đổi chỉ số.

### Lịch hẹn khan hiếm: 3 chìa mỗi ngày

Mỗi ngày 3 chìa miễn phí; mỗi chìa mở một **Hầm kho báu** (phòng thưởng: vào với bộ kỹ năng sẵn, quái tính theo độ sâu cao nhất bạn từng tới, thưởng vàng gấp 3 từ quái, 5 ngọc và một món trang bị từ hạng hiếm).

### Hầm Pass

30 bậc, 100 điểm mỗi bậc (phòng +10, hạ trùm +60). Cột miễn phí và cột cao cấp (mua thử). Mở khoá thêm trang phục: Bóng Đêm ở bậc 8 miễn phí, Man Tộc bậc 15 và Hiệp Sĩ bậc 30 cao cấp.

## Gói nạp giả (module `js/fake-shop.js` dùng chung)

Game chỉ nói chuyện với module qua cầu nối `js/shop-adapter.js` (không có module thì mọi hàm là no-op, game vẫn chạy). Danh mục ở `buildCatalog()` trong `js/data.js`, theo thang A3:

| Gói | Giá giả | Ghi chú |
|---|---|---|
| Gói Khởi Đầu | $1,99 | x4 giá trị: trang phục Pháp Sư + 300 ngọc + rương sử thi, mỗi tài khoản một lần, hạn 48 giờ |
| Túi ngọc | $0,99 / $4,99 / $9,99 / $19,99 | 80 / 450 / 1000 / 2200 ngọc |
| Bỏ quảng cáo | $3,99 | gồm 10 vé bỏ qua quảng cáo thưởng |
| Hầm Pass | $4,99 | mở cột cao cấp + 60 ngọc |
| Ưu đãi ngày | $2,99 | nội dung đổi theo ngày (3 mẫu) |
| Hồi sinh | 50 ngọc (+25 mỗi lần thêm) | ngọc trước, thiếu thì module chào gói ngọc nhỏ nhất đủ dùng; có đường xem quảng cáo giả |

Sự kiện phát đi: `win` (sau mỗi phòng, sau khi thắng chương), `fail` (chết), `out_of_currency` (không đủ vàng để nâng cấp), `feature_unlock` (lần đầu qua 3 phòng: Hầm Pass), `session_start`. Luật chống phiền theo A3: **phiên 1 không bán gì** và không popup trước lần thắng đầu (cả hai do `decideOffer` của module chặn), chỉ chào hồi sinh khi chết từ phòng 5 trở đi (phiên 1 chỉ chào khi đủ ngọc sẵn), quảng cáo thưởng chỉ hiện từ phiên 2 và sau lần clear đầu, có trần theo ngày của module. Số liệu: thêm `?stats=1` vào URL game.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html` | `game-gate.js` của hub ở dòng đầu `<head>`, importmap có `?v=<rev>` (rev `20261219a`) |
| `js/sim.js` | **mô phỏng thuần** (không DOM, không three.js, không Date, không Math.random): phòng, quái, đạn, kỹ năng, rút bài. Kiểu dữ liệu `RoomCard`, `Room`, `Enemy`, `RunState` ở đầu file |
| `js/meta.js` | `MetaSave`: vàng, ngọc, XP, trang bị, chìa, Pass; lưu `localStorage` khoá `hrb-save` |
| `js/data.js` | kỹ năng, quái, hạng hiếm, Pass, danh mục gói giả |
| `js/rng.js` | mulberry32, `fork(salt)` cho từng phòng |
| `js/bot.js` | bot chơi bằng đúng input người chơi (dùng trong test và `?` console: `HRB.auto = true`) |
| `js/view.js` | cảnh 3D: hầm dựng từ KayKit, nhân vật có xương, InstancedMesh cho sàn, tường, đạn, xu, bóng đổ |
| `js/input.js` | điều khiển PC + cảm ứng theo luật trên |
| `js/ui.js`, `css/game.css` | HUD, sảnh, thẻ rút phòng, thẻ kỹ năng, rương, kết quả, Hầm Pass |
| `js/main.js` | dây nối, vòng lặp cố định 1/60 s, hit-stop, rung màn hình (có cài đặt tắt), API test `window.HRB` |
| `js/audio.js`, `js/fx.js`, `js/assets.js` | âm thanh Kenney, hạt, nạp model |
| `models/`, `icons/`, `ui/`, `audio/`, `fx/`, `fonts/` | đầu ra của `tools/` (đừng sửa tay) |
| `docs/shots/` | ảnh chụp màn hình dọc `-p` và PC `-pc` |

## Asset (không có asset tự vẽ trong 3D)

| Nguồn | Dùng cho | Giấy phép |
|---|---|---|
| KayKit Character Pack Adventures 1.0 (Kay Lousberg) | 5 anh hùng, nỏ, kiếm, rìu, gậy, mũi tên, dao găm, ống tên… | CC0 |
| KayKit Character Pack Skeletons 1.0 | 4 loại quái, vũ khí và khiên quái | CC0 |
| KayKit Dungeon Remastered 1.0 | sàn, tường, cửa, cột, đuốc, rương, đồng xu, thùng, bình | CC0 |
| Kenney UI Pack + RPG Expansion + game-icons | nút, thanh máu và XP, biểu tượng | CC0 |
| Kenney Particle Pack | hạt (sao, khói, tia sáng) | CC0 |
| Kenney Impact / Interface / RPG Audio + Music Jingles | toàn bộ tiếng | CC0 |
| Baloo 2 (cắt còn Latin + tiếng Việt) | phông chữ | OFL |
| `ui/gem.svg` | biểu tượng ngọc (tự vẽ SVG, vì không pack nào có model ngọc) | tự làm, dùng tự do |

Icon kỹ năng, phần thưởng, quái, anh hùng được **chụp từ chính model 3D** bằng `tools/bake-icons.mjs` (35 icon).

Dựng lại asset: `cd tools && npm install && node build-assets.mjs && sh copy-media.sh && node bake-icons.mjs`. Nguồn KayKit nằm ở `D:/kaykit-ref/{adv,skel,dungeon}` (tải từ GitHub `KayKit-Game-Assets` bằng curl).

`build-assets.mjs`: bỏ ảnh nhúng (mỗi model một ảnh bảng màu riêng tách ra `models/tex/`), bỏ vũ khí/khiên/mũ thừa của nhân vật, **gộp các mảnh da thành một mesh** (nhân vật còn 1 draw call da), bỏ mắt phát sáng, gộp mesh con của vật tĩnh, nén meshopt, cắt 95 clip còn 34 và dồn vào `anims.glb` dùng chung (hai pack nhân vật cùng bộ 41 xương). Lần dựng 2026-12-19: 38,5 MB còn 2,8 MB (7,2%).

## Kiểm thử và đo

```sh
export PW_EXE="C:/Program Files/Google/Chrome/Application/chrome.exe"
node test/ham-rut-bai-sim.js      # 52 kiểm tra: sim thuần trong Node + game thật trong Chrome (Playwright)
node test/ham-rut-bai-balance.mjs 1   # bot chơi 12 ván headless ở cấp anh hùng 1 (đối số = cấp), xem độ khó
node test/ham-rut-bai-perf.js     # draw call, tam giác, ms/khung theo từng cảnh
node test/ham-rut-bai-shots.js    # chụp docs/shots/
ONLY=D node test/ham-rut-bai-sim.js   # chỉ chạy mục D (điều khiển); A..E
```

`test/ham-rut-bai-sim.js` kiểm: sim xác định; bot hạ trùm sau 15 phòng; mỗi lần rút luôn đủ 3 lá, đủ 3 mức rủi ro, có lá kỹ năng; phòng 5, 10 toàn Tinh Anh, phòng 16 lá trùm; chết vẫn giữ vàng + XP; meta áp vào chỉ số; 3 chìa mỗi ngày; kho báu; trong Chrome: bot thắng trùm qua đúng các nút giao diện, DOM đủ 3 thẻ mỗi lần rút, `event('win')` phát sau mỗi lần clear, không popup phiên 1, chết trước phòng 5 không chào hồi sinh còn từ phòng 6 thì chào và trừ 50 ngọc, mua thử gói ngọc chạy `onGrant`, WASD + chuột trái + cần chạm đúng luật, không lỗi trang.

### Độ khó (bot cấp 1 / cấp 6, 12 ván mỗi mức) `[ĐO TRONG REPO]`

Bot chơi giỏi hơn người (né hoàn hảo, nhắm tức thì), nên coi đây là cận trên. Cấp 1: thắng 3/12, tới trung bình phòng 10,9. Cấp 6: thắng 9/12, trung bình phòng 15,1. Một chương dài khoảng 2,5 đến 4 phút.

### Hiệu năng `[ĐO TRONG REPO]` (390x844, Chrome + SwiftShader, tức vẽ bằng CPU nên ms/khung là cận trên)

| Cảnh | draw call | tam giác | vẽ p50 / p99 ms | quái cùng lúc |
|---|---|---|---|---|
| sảnh (3D anh hùng) | 11 | 29.259 | 1.3 / 4.3 | 0 |
| phòng 3. bầy lính | 21 | 51.243 | 1.6 / 10.9 | 4 |
| phòng 8. hỗn chiến. đủ kỹ năng | 32 | 76.508 | 1.7 / 15.2 | 1 |
| phòng 10 tinh anh + đàn em | 29 | 75.364 | 1.5 / 7.8 | 5 |
| phòng 14. 3 đợt. tối đa quái | 33 | 80.951 | 1.7 / 6.8 | 1 |
| tối đa: 12 quái đủ loại + tinh anh | 41 | 92.477 | 2.6 / 16.9 | 12 |
| trùm Vua Xương | 20 | 36.240 | 1.1 / 7.5 | 1 |

Draw call tối đa **41 / 80** (cảnh 12 quái đủ loại + tinh anh). Ngân sách 80 còn dư gần một nửa; gần 100 nghìn tam giác ở cảnh nặng nhất vẫn nhẹ với GPU điện thoại. Cột p99 dính cả những khung chung CPU với tiến trình khác trên máy test nên chỉ để tham khảo.

Chi phí sim: khoảng 10 đến 45 µs mỗi bước 1/60 s (bot đang chơi), dưới 0,3% ngân sách một khung 60 fps. Không cấp phát lớn mỗi khung: hạt, đạn vẽ, xu, bóng đổ đều dùng vùng đệm cố định; số sát thương nổi dùng 36 phần tử DOM tái sử dụng; quái lấy từ bể dựng sẵn (không clone lúc chơi); `warmUp()` vẽ thử một khung với mọi loại vật thể để không khựng ở lần đầu thấy trùm. Máy yếu: độ phân giải tự hạ từng 0,25 khi khung > 30 ms (không tăng lại giữa chừng).

### Âm thanh `[ĐO TRONG REPO]`

Mọi file được đưa về đỉnh -3 dBFS (`copy-media.sh`), rồi mức phát đặt theo bậc ở `js/audio.js` (`tools/audio-volumes.json`, đo bằng `audio_levels.py`, Mmax 400 ms): tiếng lặp dày (bắn, trúng đòn, nhặt xu) quanh -30 đến -33, phản hồi (hạ quái, trúng đòn lên người, nổ, cửa, rương) quanh -18 đến -24, chốt sự kiện (hết phòng, lên cấp, thắng, thua, trùm) quanh -15 đến -17. Không có nhạc nền (Kenney chỉ có jingle). Mỗi tiếng có giới hạn bản chạy cùng lúc và khoảng cách tối thiểu. `latch.ogg` bị hạ thêm 3 dB vì đỉnh thật sau mã hoá lại chạm -0,2 dBTP.

## Bẫy đã gặp

- `join()` của gltf-transform **không gộp mesh có skin**: phải tự nối attribute và index (`mergeSkinned` trong `build-assets.mjs`), nếu không mỗi nhân vật 6 đến 9 draw call.
- Mesh nén meshopt nằm trong toạ độ chuẩn hoá `[-1,1]`; kích thước thật ở ma trận của node. `InstancedMesh` dựng tay từ `mesh.geometry` mà bỏ qua `matrixWorld` cho ra đồng xu và mũi tên khổng lồ. `instanced()` và `mkInst()` đều nhân ma trận gốc vào.
- Pack nhân vật có mắt vật liệu `Glow` riêng (không ảnh): giữ lại là thêm 1 draw call mỗi quái, nên bỏ mắt.
- Mỗi anh hùng có ảnh bảng màu riêng; tra ảnh theo `manifest.json` thay vì dùng một ảnh chung.
- Chụp màn hình lúc game vừa tự hạ độ phân giải ra khung 3D trống (đổi kích thước canvas là xoá đệm). Ảnh chụp dùng DPR 1.
- `offerRevive` của FakeShop cần `currency.hard.get()` và `spend()`; không có là hỏng.
- Test điều khiển: phòng không còn quái sẽ tự clear và tắt input. Phải có một con canh cửa bất động và bất tử để phòng ở pha combat; vật cản làm đạn chết ngay nên xoá hết trong phòng thử.
- Cạnh tranh tải: SwiftShader chậm nên `dt` bị kẹp 0,1 s và sim chạy chậm hơn đồng hồ. Test dựa vào điều kiện (`waitForFunction`) chứ không vào thời gian.

## Giả định đã chọn (chủ dự án đang ngủ, chưa hỏi)

- Phòng trùm chỉ có **một** lá (Vua Xương), không phải ba.
- Hồi sinh tối đa 2 lần mỗi ván, giá 50 ngọc rồi 75; ngọc khởi điểm 60 (đủ cho một lần hồi sinh ở phiên 1).
- Anh hùng khác nhau chỉ là trang phục; chỉ số khác nhau chỉ đến từ cấp và trang bị.
- Trang bị mới mở giữa ván có tác dụng ngay (tỉ lệ máu giữ nguyên).
- Hầm kho báu cho bộ kỹ năng sẵn để thành phòng thưởng dễ, không phải thử thách.
- Quảng cáo thưởng (+20 ngọc ở sảnh, nhân đôi vàng ở màn kết quả) chỉ hiện từ phiên 2 của FakeShop.

## Việc còn mở

- Chưa chơi thử trên điện thoại thật (Xiaomi 17T); chỉ có cảm ứng giả lập bằng PointerEvent và viewport 390x844.
- Chưa có nhạc nền. Chưa có kỹ năng chủ động hay nhiều chương.
- Chưa gom số liệu mua giả về Supabase ngoài những gì module FakeShop đã làm.
