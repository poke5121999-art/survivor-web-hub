# Máy Gắp Tí Hon

Bạn bị chiếc máy gắp thú gắp vào trong. Muốn thoát ra thì phải qua liên tiếp các trò chớp nhoáng 4–6 giây (kiểu WarioWare, làm bằng 3D). Toàn bộ model lấy từ 7 pack Kenney Mini (CC0). Kế hoạch đầy đủ ở `brain/plans/may-gap-ti-hon.md`.

Trạng thái: **pha 2** (2026-12-19). Có 16 trò chớp nhoáng, 2 trùm thật, đủ 209/209 model Mini và âm thanh đã đo mức. Pha 1 dựng pipeline asset, state machine, input chung, sảnh, gacha và 6 trò đầu.

## Trò

| Trò | Pack | Thao tác | File |
|---|---|---|---|
| GẮP! | Arcade | chạm đúng lúc thả móc | `m-gap.js` |
| NÉM RỔ! | Arcade | chạm khi kim lực nằm trong ô xanh; 2 quả, vào 1 là thắng | `m-nem.js` |
| DỪNG! | Arcade | chạm để phanh vòng quay, vòng chậm dần đều 0,7 s, kim chỉ ô vàng là thắng | `m-dung.js` |
| ĐỠ! | Arena | kéo để xoay khiên về phía lính đang giơ giáo; đỡ đủ 3 ngọn | `m-do.js` |
| ĐẨY RA! | Arena | giữ để chạy, húc đấu sĩ văng qua viền võ đài | `m-day.js` |
| TÌM KẺ LẠ! | Characters | chạm kẻ không phải người | `m-kela.js` |
| ĐƯA ĐỒ! | Characters | đọc bong bóng (kính, gậy, máy trợ thính, xe lăn, nạng, khẩu trang, va li…), chạm đúng người cần món mình cầm; 2 lượt | `m-dua.js` |
| MỞ RƯƠNG! | Dungeon | chạm để chạy: chìa rồi rương | `m-ruong.js` |
| NÉ BẪY! | Dungeon | giữ để đi, thả để chờ chông hạ; chông rung báo trước khi bật | `m-neb.js` |
| BẮN TRÚNG! | Forest | nhắm theo ngón tay, nhả để bắn | `m-ban.js` |
| QUA CẦU! | Forest | chạy tự động qua bục và cầu treo, chạm để nhảy chỗ hở | `m-cau.js` |
| TÍNH TIỀN! | Shop | chạm đúng quầy trong danh sách | `m-tien.js` |
| ĐẨY XE! | Shop | kéo trái phải lách xe đẩy qua lối đi tới quầy | `m-xe.js` |
| NHẢY! | Skate | chạm để ollie | `m-nhay.js` |
| GRIND! | Skate | giữ khi tới đầu rail, giữ suốt rail, thả trong vạch vàng cuối rail | `m-grind.js` |
| BAY! | Skate | trượt qua lại trong máng half-pipe, chạm khi đang lên tới mép để bay; 3 lần | `m-bowl.js` |
| Trùm TRỐN ORC | Dungeon | giữ để chạy: nhặt 6 xu, cổng mở, chạy ra cổng; orc nhanh dần từ 0,5 tới 0,7 lần tốc độ người chơi | `m-orc.js` |
| Trùm LINE SKATE | Skate | 8 trạm liền: bật qua hộp, grind, bật qua ghế, lên dốc bay và chạm để xoay, grind dài, bật qua pallet, grind, bật qua hộp | `m-line.js` |

Trùm nằm trong `BOSSES` (`micros.js`), ra ở trò thứ 10, 20, 30… và luân phiên nhau. TRỐN ORC dài 14 s, LINE SKATE 15 s ở ×1. Với trùm, tốc độ chỉ tăng theo căn bậc hai (ở ×2,2 còn khoảng 9,4 s và 10 s), thắng trùm được 3 vé.

`ĐỠ!` và `ĐẨY RA!` dùng chung `arenaYard()` (ở `m-do.js`). Hai trò cộng lại dùng đủ 22 model Arena, giá vũ khí bày thêm vũ khí và khiên của pack Characters. Model chưa có vai trò trong lối chơi được đặt làm đồ trang trí trong diorama hợp cảnh. Ví dụ: hộp máy khử rung tim (AED) treo trên cột ở quảng trường ĐƯA ĐỒ!, bowl nhỏ phía sau máng BAY!, nhà trên cây ở đích QUA CẦU!.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `index.html` | importmap có `?v=<rev>`, dòng đầu `<head>` là `js/game-gate.js` của hub |
| `js/main.js` | renderer, camera bay giữa các diorama, state machine `lobby → intro → play → result → speedUp/boss → over/escape`, HUD, API test `window.MGTH` |
| `js/input.js` | model input chung `{ down, held, released, ground, screen }` cho chuột và chạm. Space và mũi tên chỉ là cách thay thế |
| `js/micros.js` + `js/m-*.js` | bảng `MICRO`, mỗi trò một file |
| `js/kit.js` | `Diorama`: gốc toạ độ riêng, mâm xoay, nhân vật có mixer, bóng tròn gom một `InstancedMesh` |
| `js/assets.js` | nạp GLB nén meshopt, một vật liệu cho mỗi pack, clone nhân vật, clip dùng chung |
| `js/lobby.js` | sảnh bên trong lồng kính máy gắp, dùng đủ 20 model pack Arcade, cùng máy gacha |
| `js/save.js` | 29 nhân vật, lưu `localStorage` `mgth-save` |
| `models/` | đầu ra của pipeline (đừng sửa tay) |
| `ui/`, `audio/`, `fx/` | các file Kenney được chọn lẻ, chép bằng `tools/copy-media.sh` |
| `fonts/` | Baloo 2 (OFL), cắt còn Latin + tiếng Việt |

## Dựng asset

```sh
cd games/may-gap-ti-hon/tools
npm install                 # @gltf-transform 4.5.1 + meshoptimizer, node_modules không commit
node build-assets.mjs       # đọc D:/kenney-ref/mini-*/Models/GLB format, ghi ../models
sh copy-media.sh            # UI, âm thanh, hạt (cần ffmpeg)
node coverage.js            # đếm N/209 model được mã game nhắc tới
```

`build-assets.mjs` làm 5 việc:

1. Bỏ ảnh nhúng và tách `colormap.png` riêng cho từng pack. Runtime gắn một `MeshLambertMaterial` chung cho mỗi pack.
2. Gộp mesh con cùng vật liệu của model tĩnh (`flatten` + `join`).
3. Nén meshopt.
4. Gom 36 clip vào `anims.glb`, lấy từ `skate/character-skate-boy`. Đây là bản duy nhất có thêm 4 clip skate.
5. Bỏ animation khỏi 28 file nhân vật còn lại.

Lần dựng 2026-12-19 `[ĐO TRONG REPO]`: 209 model + 7 colormap đi từ 11 472 KB xuống 2 763 KB (24 %). Riêng nhân vật đi từ 7,0 MB xuống 0,87 MB. File `anims.glb` nặng 65 KB.

Clip dùng chung chạy được trên mọi pack vì 7 pack dùng cùng tên xương (`root, leg-left, leg-right, torso, arm-left, arm-right, head`). Bằng chứng nằm ở `tools/anim-check.html`: nhân vật chỉ còn mesh vẫn chạy được clip `walk` lấy từ `anims.glb`. Phép kiểm này cho thấy cả 7 binding đều nối được, xương tay xoay 0,94 rad, đỉnh skin dời 4–13 cm, đo trên 4 nhân vật của 3 pack.

`tools/lineup.html?pack=arcade` (hoặc `chars`) bày cả pack ra một màn để xem model.

## Âm thanh

Tiếng được chọn theo số đo, không theo tên file. Đo bằng `audio_levels.py` của skill game-audio-discipline (Mmax 400 ms cho clip ngắn, true peak):

```sh
python ~/.claude/skills/game-audio-discipline/scripts/audio_levels.py games/may-gap-ti-hon/audio \
  --volumes games/may-gap-ti-hon/tools/audio-volumes.json --tiers games/may-gap-ti-hon/tools/audio-tiers.json
```

- `copy-media.sh` mã hoá lại mọi file với -2 dB (libvorbis q5), vì vài file gốc chạm từ 0 tới +1,1 dBTP (`tick_002` +1,1, `open_003` 0,0). Sau bước này mọi file đều ≤ -1,8 dBTP.
- Game chưa có nhạc nền, nên bậc được neo theo mức tuyệt đối `[ĐỀ XUẤT]`: tiếng lặp lại (tap, tick, whoosh, swish, thud, click, grind) khoảng -24, tiếng phản hồi (drop, open, coin, clang, bump, crash) khoảng -19, tiếng chốt (win, lose, prize, speedup, over) khoảng -15. `GAIN` trong `js/fx.js` đặt mức đó, và `tools/audio-volumes.json` phải khớp với `GAIN`.
- Hệ số tăng bị chặn sao cho đỉnh khi phát vẫn ≤ -1 dBTP. Vì vậy `lose` chỉ lên được -18,4 thay vì -15, `tick` (click 20 ms) ở -29,7. Hai tiếng này nhỏ hơn bậc của chúng một chút.
- Tiếng mới của pha 2 `[ĐO TRONG REPO]` (độ dài / Mmax trước gain):

| Tên | Nguồn | Dài | Mmax |
|---|---|---|---|
| coin | interface-sounds glass_001 | 0,28 s | -21,5 |
| clang | impact-sounds impactMetal_medium_000 | 0,27 s | -22,1 |
| thud | impact-sounds impactSoft_medium_000 | 0,12 s | -21,1 |
| crash | impact-sounds impactPunch_medium_000 | 0,43 s | -18,6 |
| grind | impact-sounds impactMetal_light_000 | 0,38 s | -17,9 |
| bump | impact-sounds impactPlate_medium_001 | 0,62 s | -22,6 |
| swish | rpg-audio cloth1 | 0,66 s | -24,0 |
| click | casino-audio chip-lay-1 | 0,17 s | -24,9 |

  Các ứng viên bị loại: `handleCoins` (0,85 s, quá dài và +1 dBTP), `impactMining` (0,94 s), `drawKnife1` (-38,5, quá nhỏ).
- `sfx.play()` giới hạn mỗi tiếng 4 bản cùng lúc, hai lần phát cách nhau ít nhất 30 ms, và lệch cao độ ngẫu nhiên vài phần trăm cho tiếng lặp lại. Vì vậy tiếng grind và tiếng click của vòng quay không chồng thành một khối ồn.

## Kit 3D ngoài dòng Mini

Ảnh ghép ở `docs/shots/kit-cmp-minigolf.png`, `kit-cmp-toycar.png` và `kit-cmp-platformer.png`: hàng trên là model Mini, hàng dưới là model kit, cùng đèn và cùng vật liệu Lambert + colormap như trong game. **Pha 2 không dùng kit nào.** Bảng màu giống nhau, nhưng các kit có ô colormap chuyển màu (mặt bên `block-grass`, `item-box`, `item-cone` loang sáng tối theo chiều dọc), cạnh vát mảnh và tỉ lệ chi tiết khác. Model Mini thì phẳng từng ô và khối mập. Đặt cạnh nhau trong một diorama sẽ lộ chỗ trộn style. Riêng `platformer-kit/barrel` gần như giống `dungeon/barrel`, nhưng chỉ một món khớp thì không đủ để làm một trò.

## Test

Mọi test chạy Chromium thật (SwiftShader) và tự phục vụ gốc repo qua `test/may-gap-ti-hon-serve.js`. Đặt `PW_EXE` trỏ tới `chrome.exe` nếu playwright-core không tự tìm thấy trình duyệt.

```sh
node test/may-gap-ti-hon-sim.js     # 16 trò + 2 trùm: 2 lần thắng, 1 lần thua, 1 lần thắng ở ×2,2; 3 trò bằng chuột thật; một vòng chạy thật
ONLY=grind,orc node test/may-gap-ti-hon-sim.js   # chỉ chạy vài trò, bỏ phần vòng thật
node test/may-gap-ti-hon-shots.js 423x919 -p   # ảnh vào docs/shots (màn dọc); 919x423 -l cho màn ngang
node test/may-gap-ti-hon-perf.js             # ms/khung, p99, draw call ở 2756x1268
```

Đo pha 2 (2756x1268, SwiftShader, tháng 12/2026). Số ms chỉ dùng để so tương đối, draw call là số tuyệt đối. Cảnh tốn nhất là sảnh với 66 call, mọi trò từ 19 tới 45 call. Trùm TRỐN ORC 40 call, LINE SKATE 19 call.

Bot không gọi thẳng hàm thắng. Hàm `m.bot(want)` của mỗi trò trả về con trỏ NDC và trạng thái nhấn, `input.js` ghi kết quả đó vào model input y như sự kiện thật. Tham số `?fixed` cho bước thời gian cố định 1/60 s, nhờ vậy kết quả không phụ thuộc fps của máy test.

## Bẫy đã gặp

- **Bỏ animation phải dispose cả channel lẫn sampler rồi mới prune.** Nếu chỉ dispose `Animation` thì accessor keyframe vẫn còn được sampler giữ.
- **`prune()` xoá UV khi vật liệu không còn texture.** Vì vậy phải gọi `prune({ keepAttributes: true })`, nếu không cả pack hiện thành một màu.
- **Ảnh colormap phải tải xong rồi mới hiện model**, không thì nhân vật hiện đen sì trong vài khung đầu. `preload()` có chờ ảnh.
- **Một số model có nhiều mesh con** (display-cans có 15, shelf-bags có 9). Chưa gộp thì TÍNH TIỀN tốn 78 draw call, gộp rồi còn 41.
- **Mỗi skeleton clone có một texture xương trên GPU.** Bỏ diorama mà không gọi `skeleton.dispose()` là rò texture sau mỗi trò.
- **Không có font Kenney nào có dấu tiếng Việt.** Cả 12 font đều thiếu `ĐđơưảắỘởỮỸ` (kiểm cmap bằng fontTools). Game dùng Baloo 2 (OFL, `fonts/OFL-Baloo2.txt`).
- **Ảnh hạt trong Particle Pack có thể mang nền đen.** Shader lấy độ sáng làm độ phủ, nếu không hạt sẽ hiện thành ô vuông đen.
- **`intro → play` phải chờ diorama mới dựng xong.** Nếu không, khung kế tiếp sẽ cập nhật trò cũ hoặc `cur = null`.
- **Nhìn thẳng sau lưng thì nhân vật thành một khối màu** (BẮN TRÚNG! pha 1: thấy một khối đỏ, cung gắn vào xương tay gần như mất hẳn). Pha 2 đưa camera ra sau chếch trái, cung cầm dọc trước ngực ở tay trái và phóng ×1,75, có thêm mũi tên đặt sẵn trên dây. NÉ BẪY! cũng vì lý do này mà cho người chơi đi về phía camera (dựng hành lang theo trục x rồi xoay nhóm -90°).
- **Model có hoạt ảnh giữ nguyên nút có tên** sau pipeline: `dungeon/trap` có nút `spikes`, `arcade/prize-wheel` có `rotate-z`, `dungeon/gate` có `door`. Đẩy thẳng các nút này, khỏi cần `AnimationMixer`.
- **Vòng quay thưởng có sẵn kim xám ở đỉnh**, đừng vẽ thêm kim. Ô vàng cam nằm ở góc -22,5° trong hệ của `rotate-z` (đo bằng ảnh chụp). Viền sáng quanh ô thắng là con của `rotate-z` nên quay theo vòng.
- **Bot dự đoán phải khớp thứ tự cập nhật.** Bot chạy ở `beginFrame` trước `update`, mà `update` tăng thời gian/góc trước rồi mới xử lý chạm. Vì vậy bot của NÉM RỔ!, DỪNG!, BAY! tính trạng thái của khung kế tiếp (`t + 1/60`). Nếu bot nhìn khung hiện tại thì ở ×2,2 bước nhảy mỗi khung lớn hơn cửa sổ thắng và bot trượt.
- **Bong bóng nói là sprite trong suốt nên vẽ sau model đục.** Đặt sprite lùi sau icon 3D, để depth test che đúng thay vì đè lên icon.
- **Đồ đang cầm đặt trên đầu người chơi bị chiếu trùng lên người đứng giữa** khi camera nhìn từ trước mặt. Đặt món đó cạnh hông người chơi.
- **Tiếng lặp mỗi khung phải có trần.** Grind phát mỗi 0,13 s. Vòng quay kêu click mỗi lần qua một ô, ở ×2,2 là khoảng 13 lần mỗi giây, nên `sfx` có cooldown 30 ms và trần 4 bản cho mỗi tiếng.
- **Màn dọc mà camera chỉ khớp theo chiều ngang** thì cảnh co lại giữa một khoảng trời trống. `poseFor()` cho phép cắt bớt hai mép và nhìn cao hơn, mỗi trò có thể đặt `fitP` riêng.
- **`runMicro` (API test) làm rò cả diorama.** Hàm gán `oldD = cur.d; cur = null`, rồi `nextMicro` lại ghi đè `oldD = cur ? cur.d : null` thành null, nên diorama cũ không bao giờ được dispose. Perf đo liền 18 cảnh thấy draw call cộng dồn lên 214, và số texture cũng tăng. Giờ mọi chỗ chuyển cảnh đều dispose `oldD` cũ trước khi ghi đè. Thấy draw call tăng dần qua các cảnh thì nghi ngay chuyện rò.
- **Thời gian trò dùng `dt` bị kẹp ở 1/20 s**, nên khi SwiftShader chậm thì một trò dài hơn giờ thật nhiều lần. Vòng thật 4 trò cần tới 240 s chờ, 120 s là không đủ.
- **Bot trùm cần nhìn trước, không chỉ né khi orc đã tới gần.** TRỐN ORC thử 16 hướng: mỗi hướng tính khoảng cách tới mục tiêu, khoảng cách tới orc và độ lệch so với hướng cũ (để khỏi lắc qua lắc lại ở góc tường). Bot cũ chỉ lấy lực đẩy ngược nên bị kẹt ở góc.
- **LINE SKATE: bấm giữ ngay trước rail sinh ra một cạnh `down`**, và cạnh này kích hoạt ollie. Trong 0,7 trước rail thì không ollie. Bot nhảy qua chướng ngại tính điểm bật sao cho đỉnh cú nhảy nằm ngay trên vật (`u - V·VY/G`). Bật theo "đủ thời gian bay" là rơi trúng mép sau ở ×2,2.
- **ĐẨY XE: nhân viên đi ngang phải có hàng riêng.** Đặt giữa hai hàng vật cản chỉ cách nhau 1,0 thì không còn khe để lách.

## Giấy phép

Model, UI, âm thanh và hạt là của Kenney (CC0), xem `fx/LICENSE-kenney.txt`. Font Baloo 2 theo SIL OFL 1.1. three.js theo giấy phép MIT (`vendor/LICENSE`).