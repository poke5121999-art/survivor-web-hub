# Máy Gắp Tí Hon

Bạn bị chiếc máy gắp thú gắp vào trong. Muốn thoát ra thì phải qua liên tiếp các trò chớp nhoáng 4–6 giây (kiểu WarioWare, làm bằng 3D). Toàn bộ model lấy từ 7 pack Kenney Mini (CC0). Kế hoạch đầy đủ ở `brain/plans/may-gap-ti-hon.md`.

Trạng thái: **pha 1** gồm pipeline asset, state machine, input chung, sảnh, gacha và 6 trò (GẮP!, NHẢY!, MỞ RƯƠNG!, BẮN TRÚNG!, TÌM KẺ LẠ!, TÍNH TIỀN!). Game chưa lên hub.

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

## Test

Mọi test chạy Chromium thật (SwiftShader) và tự phục vụ gốc repo qua `test/may-gap-ti-hon-serve.js`. Đặt `PW_EXE` trỏ tới `chrome.exe` nếu playwright-core không tự tìm thấy trình duyệt.

```sh
node test/may-gap-ti-hon-sim.js     # mỗi trò: 2 lần thắng, 1 lần thua, 1 lần thắng ở ×2,2; 3 trò bằng chuột thật; một vòng chạy thật
node test/may-gap-ti-hon-shots.js 423x919 -p   # ảnh vào docs/shots (màn dọc); 919x423 -l cho màn ngang
node test/may-gap-ti-hon-perf.js             # ms/khung, p99, draw call ở 2756x1268
```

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
- **Màn dọc mà camera chỉ khớp theo chiều ngang** thì cảnh co lại giữa một khoảng trời trống. `poseFor()` cho phép cắt bớt hai mép và nhìn cao hơn, mỗi trò có thể đặt `fitP` riêng.

## Giấy phép

Model, UI, âm thanh và hạt là của Kenney (CC0), xem `fx/LICENSE-kenney.txt`. Font Baloo 2 theo SIL OFL 1.1. three.js theo giấy phép MIT (`vendor/LICENSE`).
