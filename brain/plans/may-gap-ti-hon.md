# Máy Gắp Tí Hon (`games/may-gap-ti-hon`)

Chủ dự án giao ngày 2026-12-19: tự lên plan và dựng một game dùng **toàn bộ** asset Kenney dòng Mini. Game phải hay, lôi cuốn và độc lạ. Sau đó chủ dự án dặn thêm: asset Kenney nào tận dụng được thì dùng hết, kể cả kit 3D, âm thanh và UI.

## Ý tưởng

Bạn bị chiếc máy gắp thú trong khu trò chơi gắp vào trong. Mỗi "món quà" trong máy là một thế giới tí hon. Muốn thoát ra, bạn phải qua liên tiếp các **trò chớp nhoáng** dài 4–6 giây, kiểu WarioWare nhưng làm bằng 3D. Mỗi trò hiện một động từ lớn ("GẮP!", "NHẢY!", "BẮN!"), cho người chơi một thao tác, rồi xử thắng hoặc thua ngay.

- Có 4 mạng. Cứ qua 4 trò thì tốc độ tăng thêm 12% (tối đa ×2,2). Mỗi trò thứ 10 là một trò trùm dài 12–15 giây.
- Qua 30 trò là thoát khỏi máy và xem đoạn kết. Sau đó chơi tiếp chế độ vô tận để lấy kỷ lục.
- Vé thắng được dùng ở máy gacha (`mini-shop/gacha-machine`) để mở khoá nhân vật. Pack Characters có 26 nhân vật, cộng thêm skate boy/girl, soldier, archer, orc, human, employee, gamer. Nhân vật đang chọn là người chơi chính trong mọi trò.
- Sảnh chờ là bên trong máy gắp. Cảnh dựng bằng toàn bộ 20 model của pack Arcade, nhìn ra ngoài qua lớp kính.

Điểm độc lạ:

1. Một thao tác duy nhất cho mọi trò: chạm/nhấn chuột (có thể giữ), kéo để nhắm hoặc di chuyển. Theo luật hub: không phím lạ, không auto aim, bắn và móc bằng chuột trái theo hướng chuột.
2. Có trò dùng đồ hỗ trợ người khuyết tật trong pack Characters ("ĐƯA ĐỒ!": đưa kính, gậy, máy trợ thính, xe lăn đúng người cần). Hub chưa có game nào như vậy.
3. Chuyển cảnh là camera vụt giữa các diorama trên mâm xoay, nên cả game liền một mạch.

## Asset

Nguồn ở `D:\kenney-ref` (ngoài git, CC0). Có 7 pack Mini, tổng 209 model GLB. Cả 7 pack chung một rig nhân vật với 32 animation (Skate thêm `skate`, `skate-stand`, `skate-air`, `skate-grab`). Mỗi pack có một `colormap.png` riêng, md5 khác nhau, nên giữ riêng theo pack.

- **Cổng phủ asset:** `tools/coverage.js` đếm số model được dùng trong mã so với manifest. Chưa đạt 209/209 thì chưa xong.
- **Âm thanh, UI, font, kit:** các pack đã tải vào `D:\kenney-ref` gồm interface/impact/jingles/digital/casino/rpg/ui audio, ui-pack, game-icons, input-prompts, cursor-pack, kenney-fonts, particle-pack, minigolf-kit, toy-car-kit, platformer-kit, food-kit, furniture-kit, holiday-kit, coaster-kit.
- **Luật dùng kit:** kit nào cũng phải qua bước ghép ảnh cạnh pack Mini trước khi dùng. Lệch style thì bỏ, vì trộn style là lỗi số một của game dùng asset free.
- **Font:** font Kenney phải kiểm đủ dấu tiếng Việt. Thiếu dấu thì dùng font OFL có tiếng Việt (Baloo 2 hoặc Nunito) và đặt kèm file trong repo.
- **Pipeline:** `tools/build-assets.mjs` lấy model từ `D:\kenney-ref`, nén meshopt, rồi ghi vào `games/may-gap-ti-hon/models/<pack>/`. GitHub Pages tự gzip `.glb` (đo 2026-12-19).
  - Animation của nhân vật tách ra một file `anims.glb` dùng chung, lấy từ `character-skate-boy` vì đây là bản có đủ 36 clip. Các file nhân vật còn lại chỉ giữ mesh.
  - Lý do: đo trên KayKit Knight thì 76 clip chiếm phần lớn file. Bỏ animation thì file từ 3,66 MB xuống 148 KB.
- **Nạp lười:** lần chơi đầu chỉ nạp sảnh và trò đầu tiên. Pack của trò kế được nạp trước, trong lúc người chơi đang chơi trò hiện tại.

## Trò chớp nhoáng (bản 1: 16 trò + 2 trùm)

| Pack | Trò | Thao tác |
|---|---|---|
| Arcade | GẮP! (claw-machine, prizes), NÉM RỔ! (basketball-game), DỪNG! (prize-wheel trúng ô vàng) | chạm đúng lúc |
| Arena | ĐỠ! (giơ khiên đúng hướng giáo bay tới), ĐẨY RA! (đẩy lính khỏi đấu trường) | kéo/chạm |
| Characters | TÌM KẺ LẠ! (alien/robot/zombie lẫn trong đám đông), ĐƯA ĐỒ! (đưa đồ hỗ trợ đúng người) | chạm chọn |
| Dungeon | MỞ RƯƠNG! (nhặt key rồi tới chest), NÉ BẪY! (đi qua lúc trap hạ) | di chuyển |
| Forest | BẮN TRÚNG! (bow vào target), QUA CẦU! (nhảy qua platform/bridge) | nhắm/chạm |
| Shop | TÍNH TIỀN! (chạm đúng món trong danh sách), ĐẨY XE! (lái shopping-cart giữa các kệ) | chạm/kéo |
| Skate | NHẢY! (ollie qua obstacle), GRIND! (giữ trên rail) | chạm/giữ |
| Trùm | TRỐN ORC (dungeon, vừa chạy vừa nhặt coin), LINE SKATE (chuỗi động tác qua bowl và half-pipe) | di chuyển + chạm |

Model chưa có trò dùng tới thì đặt làm đồ trang trí trong diorama của pack đó, để cổng phủ asset đạt 209/209.

## Dữ liệu

- `MICRO` là một bảng đăng ký trò: `{ id, pack, verb, hint, input: 'tap'|'hold'|'aim'|'move', base: giây, models: [...], create(ctx) → { update(dt, input), state: 'play'|'won'|'lost' } }`.
- Vòng chạy là một state machine: `lobby → intro → play → result → (speedUp | boss) → … → over | escape`.
- Input dùng chung một model: `{ down, held, released, ground: Vector3, screen }`. Phím Space và mũi tên chỉ là cách thay thế.
- Lưu `localStorage` `mgth-save`: kỷ lục, vé, nhân vật đã mở, nhân vật đang chọn. Có đồng bộ HubSave nếu đã đăng nhập.

## Cổng nghiệm thu

1. Phủ asset đạt 209/209 model Mini. Kit đã qua bước ghép ảnh thì được tính thêm.
2. Hiệu năng (luật crash · fps · tối ưu):
   - Đo ms/khung, p99 và draw call (`renderer.info.render.calls`) ở cỡ màn của điện thoại chủ dự án (Xiaomi 17T, 2756x1268, DPR cao).
   - Mỗi trò tối đa 80 draw call. Sàn lặp thì dùng `InstancedMesh`.
   - Không cấp phát mỗi khung trong vòng `update`.
3. Bot tự chơi `test/may-gap-ti-hon-sim.js` chạy hết 16 trò, mỗi trò thắng được và thua được.
4. Tự chơi nhiều lượt trên Pages, có ảnh chụp từng trò.
5. Đẩy lên hub (thẻ `may-gap-ti-hon`, thumbnail 640x360, kiểm cú pháp `data/games.js`) và kiểm trên Pages.

## Trạng thái

- [ ] Pha 1: pipeline asset, khung trò (state machine + input), sảnh, 6 trò, gacha.
- [ ] Pha 2: 10 trò còn lại + 2 trùm, âm thanh, UI.
- [ ] Pha 3: đánh bóng, cổng hiệu năng, bot, đẩy lên hub.
