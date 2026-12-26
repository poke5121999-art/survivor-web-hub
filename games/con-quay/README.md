# Con Quay Thần Thú

Auto battler lấy vòng chơi của Chợ Phiên (`games/bazaar`), nhưng bàn đồ không phải một hàng ô mà là **các part của con quay**: vòng ngoài có sáu cung 60°, cộng đĩa nặng, khớp, mũi, bệ phóng. Hai con quay đấu bằng mô phỏng vật lý; **cung nào chạm đối thủ thì part ở cung đó ra đòn**.

## Luật chính

- Một ngày 5 giờ: ghé, ghé, quay dị (PvE), ghé, đấu người chơi khác (PvP, bàn do bot dựng). Thắng đủ 10 trận đó là vô địch; thua mất uy tín bằng số ngày, hết 20 uy tín là dừng.
- Ba cách thắng: **bung** (khoá về 0), **văng sân** (bị đẩy qua hố hoặc mảng thành vỡ), **cạn sức** (hết sức quay).
- Khối lượng từng part có thật: dồn một bên thì con quay lắc, hao sức quay nhanh hơn, nhưng cú đánh dao động mạnh hơn.
- Thế phóng khắc nhau vòng tròn: Thẳng khắc Nghiêng, Nghiêng khắc Bổ Nhào, Bổ Nhào khắc Thẳng.
- Vòng mở dần 3, 4, 5, 6 cung ở cấp 1, 3, 5, 7. Rương 4 tới 10 ô; Đồ Rương nằm trong rương là có tác dụng (đẻ đồ bán, tăng giá, bán đi lấy buff).
- **Khảm:** món 2 cung có 1 lỗ, 3 cung có 2 lỗ. Món 1 cung khảm vào thì không tốn cung, ra đòn cùng món chủ ở nửa sức. Đây là lời giải cho chuyện món to chiếm hết chỗ.
- **Dáng:** ít món, món nhẹ thì con quay nhỏ lại, chạy nhanh và hay đánh kép; nhiều món nặng thì phình to, khoá dày, khó bị hất. Khoan lỗ hoặc đắp chì từng món để chỉnh dáng và cân vòng (`js/sim/shape.js`).
- **Tôi luyện:** từ bậc Vàng, trả vàng để món ra đòn mạnh thêm 12% mỗi nấc, tối đa 5 nấc.
- **Đời:** mỗi dòng part có 4 đời, mỗi đời tên riêng, hình riêng, thêm một khả năng. Sạp càng về sau bán đời càng cao; mua đời cao của món đang có thì thay thẳng, giữ bùa và đồ khảm.
- **Quay dị** mang đúng một lối chơi, rớt món của lối đó, có món và bí kíp chỉ nó mới cho. Ngày 5, 8, 11 có trùm, thắng thì chọn một món huyền thoại. Từ ngày 3 luôn có ít nhất một con hợp bài của bạn ("Đúng bài": sát thương +25%).
- **Lên cấp là chọn giữa ba loại thưởng** (một món, vàng kèm Đồ Rương, quà linh thú; cấp 4, 7, 9, 12 có nâng bậc và bí kíp; cấp 10 có bùa). Ô hiện đúng hình thứ sẽ nhận vì mọi thứ đã rút sẵn.
- **Mốc 4 và 7 trận thắng:** chọn 1 trong 3 (huyền thoại, bùa kèm lên bậc, quà linh thú). Hết lượt được con quay đồng, bạc, vàng cho 4, 7, 10 trận thắng, nhớ theo từng linh thú (`conquay.meta.top`).
- Hết uy tín lần đầu thì còn một mạng cuối và chọn 1 trong 3 lối quay lại.
- **Nhiệm vụ in trên món:** thẻ có số đếm (2/4), hộp xem có việc phải làm và phần thưởng. Xong thì món hoá thành món khác (giữ bậc, bùa, đồ khảm, tôi luyện) hoặc được thưởng.
- Cứ năm món trong sạp có một món giảm một phần tư giá, thẻ giá màu xanh.

## Số lượng, lấy đích theo Chợ Phiên (đếm từ `games/bazaar/data`)

| | Chợ Phiên | Con Quay |
|---|---|---|
| Món | 1.146 | 288 dòng x 4 đời = 1.152 |
| Kỹ năng | 498 | 125 dòng x 4 bậc = 500 |
| Sạp, thầy | 48, 23 | 48, 23 |
| Sự kiện | 40 | 40, thêm 17 trạm bùa |
| Quái có trong lịch ngày | 83 | 83 (8 trùm) |
| Yểm bùa | 13 | 17 |

Thêm 40 lối chơi, 36 tuyệt kỹ (`js/data/combos*.js`). Khuôn để viết thêm nội dung: `docs/PACKS.md`.

## Mã

| Thư mục | Việc |
|---|---|
| `js/sim/` | `physics.js` cơ học (bước 1/120 giây, có seed), `match.js` luật trận. Không đụng DOM, chạy được bằng Node |
| `js/run/run.js` | vòng chơi thuần dữ liệu, mọi thay đổi đi qua lệnh trả `{ ok, why }`. Ba ô thưởng khác loại dựng ở `_offer()`, trao ở `grant()`; nhiệm vụ đếm ở `questEv()` |
| `js/data/` | part, linh thú, bí kíp, chỗ ghé, `ghosts.js` (sinh bằng bot) |
| `js/view/` | three.js: `kit.js` + `parts-*.js` + `rivals3d.js` dựng khối, `top3d.js` lắp ráp, `workshop.js` xưởng, `battle.js`/`arena.js`/`fx.js`/`post.js` trận đấu, `beasts.js`/`sigfx.js` chiêu cuối và hiệu ứng từng part |
| `js/ui/`, `js/main.js` | HUD, kéo thả, các màn |

## Công cụ

- **`node tools/gate.mjs`: cổng phát hành, chạy trên máy linux, dưới 6 phút (4 Chrome cùng lúc), đèn đỏ thì không đăng.** Gồm bốn bài luật bên dưới, mọi món và quái qua đủ năm chiêu cuối ở hai bậc (`gate-view.mjs`), 12 trận thật ở bảy sân (`gate-fights.mjs`), người chơi mù ở giải 1 và 2, ngày 1 của game đầy đủ. `CQ_BUILD=<gốc bản khác>` để soát bản khác; `CQ_ONLY=nhìn` để chạy riêng một phần. Không soát: điện thoại, bậc mid, giải 3 trở lên
- `node test/con-quay-sim.mjs` (từ gốc repo): luật, từng part, bot chơi trọn lượt, hiệu ứng và tiếng đều tồn tại. `test/con-quay-pack.mjs [gói]` soát nội dung, `test/con-quay-content.mjs` soát sạp và bí kíp, `test/con-quay-fuzz.mjs` đấu bàn ngẫu nhiên.
- `node tools/autoplay.mjs bach-ho 3 p` : chơi thật bằng chuột. `CQ_URL=<địa chỉ Pages>/games/con-quay/` để chạy trên bản đã đẩy.
- Cân bằng: `node tools/lift.mjs 36 --write` đo món nào kéo tỉ lệ thắng trong lượt chơi thật rồi ghi hệ số vào `js/data/tune.js`; sau đó `node tools/bot.mjs 8 --ghosts` sinh lại kho bóng, `node tools/pro.mjs 8` tìm lại Pro Build. `tools/power.mjs` đo từng món đứng riêng, chỉ để tham khảo: món sống nhờ món khác sẽ ra kết quả sai.
- `tools/shapes.mjs` đo tỉ lệ thắng theo dáng; `tools/protune.mjs` kéo 40 lối về gần nhau sau mỗi lần chạy `pro.mjs`.
- `node tools/clip.mjs ra.mp4 p` quay một trận thành clip từng khung một, kèm đúng tiếng.
- `tools/battle.html?...&bench=1` đo từng khung cả trận; `tools/gallery.html`, `tools/fxlab.html` soi part và hiệu ứng.
- `node tools/stamp.mjs <rev>` đóng số bản trước khi đẩy; `rev` trong `data/games.js` phải trùng.

## Nhiệm vụ, quà linh thú, mốc thưởng: chỗ viết nội dung

`js/data/quests.js` (nhiệm vụ), `beast-gifts.js` (quà linh thú), `beast-only.js` (bí kíp, sự kiện riêng, trường `beast`), `milestones.js` (mốc 4, 7 và mạng cuối). Bảng nào trống thì game vẫn chạy. Sự kiện nhiệm vụ nghe được: `won lost wonPvp dayStart hourStart bought anyBought sold upgraded reroll visit ko move`; món và bí kíp khác nghe `questDone` qua khối `run`. Dời món miễn phí nên mỗi món mỗi giờ chỉ được tính `move` một lần. `match.js` đếm `arm`, `fix`, `shots` của từng món chỉ để kể ở bảng kết quả, luật không đọc.

## Nguồn

- Vật lý, số đo và link: `docs/PHYSICS.md`. VFX và nhịp: `docs/VFX.md`. Tiếng: `docs/SFX.md`, `audio/SOURCES.md`.
- Clip gốc chủ dự án đưa: https://www.youtube.com/shorts/6udz-I6ClTo
- Tranh linh thú, chỗ ghé, nền: sinh bằng Google Flow (Nano Banana), còn dấu sao góc phải của Google. Khối 3D: toàn bộ bằng code. three.js r160 (MIT). Chữ: SIL OFL.

## Luật dễ nhìn của trận đấu

Học từ Beyblade Metal Fight trên PSP (bản Spin Blade 3 chạy lại) và hướng dẫn hiệu ứng của Riot. Sửa hiệu ứng thì giữ các luật này:

- **Chỉ làm màn ngang.** Cầm dọc thì hiện hình nhắc xoay. Màn xưởng theo khung Chợ Phiên: hàng trên là đồ của họ, hàng dưới là sáu cung của mình, rương góc trái, tiền góc phải, con quay 3D ở cột phải. Kéo thả, chạm hai lần, bán, ghép, hoàn tác nằm ở `js/ui/hands.js`; thử bằng cảm ứng thật với `node tools/hands.mjs`. Mỗi màn tối đa 25 chữ, `node tools/uishots.mjs` soát luật này cùng chữ đè, chữ cắt, nút nhỏ, ô trống.
- **Hai phe hai màu.** Bạn xanh, địch đỏ (`js/data/team.js`): vệt chạy, viền sơn trên thân con quay, viền HUD. Không vẽ thêm vòng hay quầng quanh con quay.
- **Mỗi lúc một món diễn.** `BattleView._gain` xếp thứ bậc: chiêu cuối, tuyệt kỹ, cú va nặng, rồi mới tới món. Lần đầu trong trận một món ra đòn thì diễn trọn hiệu ứng của nó, sau đó ít nhất 5 giây mới diễn lại, còn lại chỉ loé một chấm. `fx.at(g, fn)` là van: số hạt, độ sáng, rung, khựng nhân theo `g`.
- **Không hình thừa.** Hình nào không cho biết ai vừa làm gì thì không vẽ. Vòng tròn chỉ dành cho sóng nổ (`boom: 1` của `fx.ring`), sóng âm và món vốn hình vòng (danh sách `ROUND` trong `js/view/sigkit.js`).
- **Vùng sạch.** Hạt đè lên thân con quay tự mờ còn 20% (`CLEAR` trong `js/view/fx.js`).
- **Mỗi bên một con số.** Đòn trong 0,45 giây cộng dồn. Cháy và độc chỉ hiện trên thanh khoá.

Đo lại bằng `node tools/clutter.mjs l <cặp.json> [thư mục ảnh]`; kiểm xoay ngang bằng `node tools/turn.mjs`.

## Sạp riêng cho từng linh thú
Theo The Bazaar (đếm từ dữ liệu bản 19.2: mỗi hero 119 tới 155 món, gần như không chung; 8 trên 48 sạp mở kho mọi hero, chủ đề hẹp, không có đầu lượt):
- Sạp thường chỉ bán pool của linh thú mình (81 tới 88 món). Món cùng hệ thuộc hẳn linh thú hệ đó; món vòng hệ Thép và Độc chia cho 3 trên 5 linh thú. Danh sách ở `js/data/pools.js`, sinh bằng `node tools/pools.mjs`; thêm món, tuyệt kỹ hay lối chơi thì chạy lại.
- "Hàng lạ" (bảng `ANY` trong `js/data/encounters.js`) mở kho mọi linh thú từ ngày 3; Thuyền Buôn Phương Xa chỉ bán món linh thú khác. Vài sự kiện và đồ quái đang đeo cũng cho món ngoài pool.
- Sạp không đủ hàng cho linh thú nào thì linh thú đó không gặp (`serves` trong `run.js`).
- Đổi pool thì dựng lại đối thủ bóng: `node tools/bot.mjs 30 --ghosts`.

Bí kíp chỉ quái dạy: `js/data/teach.js`. Giải nghĩa từ khoá: `js/data/terms.js`, số phải khớp `js/sim/match.js`.
