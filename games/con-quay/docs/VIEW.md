# Hợp đồng phần hình trận đấu

Nguồn mỹ thuật và nhịp: `D:/con-quay-ref/notes/VFX.md` (đọc hết trước khi viết), khung hình mẫu `D:/con-quay-ref/ref/<moment>/_sheet.jpg`.
Nguồn vật lý cho hình (nghiêng, tiến động, chiều bay): `D:/con-quay-ref/notes/PHYSICS.md` mục (d), (e).

## Hệ toạ độ
- Sim (`js/sim/match.js`): bát bán kính 1, `t.x, t.y` trên mặt phẳng, `t.z` độ cao so với mặt bát, góc tăng = thuận kim đồng hồ khi nhìn từ trên.
- Thế giới three.js: `W = 7.2` đơn vị cho 1 đơn vị sim. `x3 = x*W`, `z3 = y*W`, `y3 = (bowlY(r) + z)*W`. Một con quay (kit.js, bán kính 1) phóng theo `0.13*W = 0.936`. Điểm chạm sàn của mô hình là y = -0.74.
- Góc quay của mô hình: `rotation.y = -t.ang` (sim thuận kim đồng hồ). Độ nghiêng: trục = (lx, 1, ly) đã cộng 0.3 pháp tuyến bát.

## Tệp và chủ
| Tệp | Chủ | Việc |
|---|---|---|
| `js/view/battle.js` | V1 | `BattleView`: dựng cảnh, chạy trận, camera, đạo diễn nhịp (hit-stop, slow-mo), nối sự kiện sim với fx |
| `js/view/arena.js` | V1 | bát (shader ướt, sóng, đèn, lửa sàn, bóng), bàn, đám con quay quanh bàn, nền ảnh, đèn |
| `js/view/fx.js` | V1 | `Fx`: hạt, vệt, vòng, mảnh, sét... (bảng dưới) |
| `js/view/post.js` | V1 | HDR, bloom, ép màu, rung kính, khung va đập, mờ tia |
| `js/view/beasts.js` | V2 | `BeastFx`: năm linh thú hiện hình và đánh, phân thân, hào quang theo Nộ. Thân: `beast3d-<id>.js`, đường bay và máy quay: `beast3d-film.js` (xem "Hào quang nhỏ") |
| `js/view/sigfx.js` | V2 | `SIG[name](fx, ctx)`: hiệu ứng nhận diện của từng part (mọi tên trong `c.fx('...')`, `shot`, `bolt` của `js/data/*.js` và `js/sim/match.js`) |

## BattleView (V1)
```js
const v = new BattleView(canvas, { quality: 'low'|'mid'|'high', reduce: false }); // reduce: giảm chớp và rung
await v.load({ specs: [a, b], arena: 'toyshop'|'market'|'temple' });
v.start(match, { speed: 1, onEvent(e) {}, onDone(result) {} }); // onEvent phát ĐÚNG lúc sự kiện hiện hình (cho tiếng và HUD)
v.setSpeed(1|2|4); v.skip(); v.frame(dtSeconds); v.resize(w, h, { top, right, bottom, left }); // chừa mép cho HUD
v.screenPos(side) // {x,y} px, cho số sát thương
v.dispose();
```
- `match.step()` chạy theo đồng hồ trình diễn: hit-stop và slow-mo chỉ đổi số bước mỗi khung, không đổi kết quả.
- Sự kiện sim: `clash` (sa, sb là cung chạm nhau 0..5; pa, pb là part; power 0.5..2.4; heavy; nx,ny; da, db sát thương), `grind`, `dmg`, `burn`, `shield`, `shieldbreak`, `notch`, `drain`, `spin`, `repair`, `charge`, `stun`, `lift`, `land`, `push`, `wall`, `rail`, `dash`, `evade`, `block`, `use`, `shot`, `shothit`, `bolt`, `fx` (name, part), `ult`, `ulthit`, `hop`, `meteor`, `clones`, `clonehit`, `wallbreak`, `wallfix`, `molt`, `stance`, `low`, `ko` (how: burst|out|spin|time). Trạng thái đọc thẳng từ `match.t[side]`: spin (%), lock/lockMax, shield, charge, burn, energy, stun, ghost, sky, clones, wobble, parts[].{mem,ammo,dead,open,flash}.
- **Khoảnh khắc trúng đòn**: khi `clash`, mô hình phải xoay để đúng cung `sa`/`sb` quay mặt vào nhau, bớt mờ quay, để người chơi thấy PART NÀO vừa đánh.
- Đầu trận: 3-2-1, hai con quay từ bệ phóng lao xuống theo tư thế (`spec.stance`), tối đa 2,6 giây. Cuối trận: KO theo ba kiểu trong VFX.md, rồi tư thế thắng.

## Fx (V1 viết, V2 dùng). Mọi toạ độ là thế giới three.js, thời gian tính bằng giây theo đồng hồ fx.
```js
fx.sparks({ p, dir, n, speed:[a,b], cone, up, life:[a,b], size, drag, gravity, colors:[c0,c1,c2] })
fx.star(p, { size, color, life, rays })             // ngôi sao tia lệch, không đều
fx.ring(p, { r0, r1, width, color, life, normal, broken })
fx.crescent(p, { r, a0, sweep, color, life, tilt, width })
fx.ribbon({ color, width, life }) -> { push(p), end() }
fx.sprite(kind, p, { vel, size, life, rot, spin, color, add, grow }) // flame smoke puff feather leaf petal ink glyph mist
fx.chips({ p, n, kind, color, speed, dir, cone, size, life })       // shard plate chip coin splinter shell droplet
fx.bolt(p0, p1, { color, width, life, branches, jitter })
fx.beam(p0, p1, { color, width, life })
fx.light(p, { color, r, k, life })   fx.wave(p, { k, r })   fx.floor(kind, p, { r, color, life }) // fire frost crack scorch rune gust
fx.shake(amp, sec)  fx.flash(variant, color)  fx.stop(sec)  fx.slow(k, sec)  fx.aberr(k, sec)  fx.radial(k, sec)
fx.cam({ shot:'low'|'top'|'side'|'follow'|'sky'|'free', side, dur, fov, dist, pitch, yaw, ease }) // trả camera về mặc định khi hết dur
fx.dim(k, sec)                         // tối sân, giữ con quay sáng viền
fx.add(object3d, { life, update(t, k) }) // vật thể tự quản, fx tự dọn
fx.topPos(side) -> Vector3   fx.top(side) -> { group, model }   fx.color(side) -> bảng màu hệ
fx.time, fx.quality, fx.scene, fx.R (random riêng cho hình, không đụng RNG của sim)
```
Kho cố định, không cấp phát trong trận; hết chỗ thì ghi đè hạt cũ nhất.

## Ảnh vẽ tay
`art/` (đang vẽ dần, nguồn `D:/con-quay-ref/art/out`): `beast-<id>-rise.webp`, `beast-<id>-strike.webp` (nền đen tuyệt đối, ghép cộng hoặc dùng độ sáng làm alpha), `cutin-<id>.webp` (mắt linh thú 16:9), `emblem-<id>.webp`, `arena-<toyshop|market|temple>.webp`. Thiếu tệp nào thì phải chạy được bằng hình khối tạm, không vỡ.

## Ngân sách
Điện thoại Android tầm trung khá (Xiaomi 17T), 60 khung/giây. mid: ≤ 60 lượt vẽ lúc thường, ≤ 90 lúc chiêu cuối; bộ đệm HDR nửa độ chính xác; bloom từ 1/4 cỡ. Tối đa 3 chớp mỗi giây, chớp trắng ≤ 100 ms.

## Lúc mở game

Người mới (giải 1) vào là ra sân, nên đường này được xếp riêng; mọi lối khác vẫn đi `load()` đầy đủ như cũ.

1. `index.html` tải trước theo đúng thứ tự trong importmap: tệp của màn đấu, rồi phần còn lại của `main.js`. Tệp sau mốc `data-n` (linh thú, hiệu ứng món, sân giải 2 tới 4) chỉ tải khi trang đã xong. `tools/stamp.mjs` tự tính thứ tự này: thêm tệp mới thì chạy lại nó.
2. `js/early.js` chạy ngay khi tệp của màn đấu về đủ, không đợi `main.js`: dựng máy vẽ, sân, kho hạt và giao dịch shader. Luồng phụ (`paint-worker.js`, gọi qua `painted.js`) tính ảnh nhiễu, lòng chảo, mặt đường và hai tấm hình hiệu ứng từ lúc mã còn đang tải; không kịp hoặc máy không có thì trang tự tính, ra đúng cùng một ảnh.
3. `load({ soon: 1 })` dựng hai con quay, đợi đúng những shader đang nhìn thấy, rồi trả về. Màn che mở, máy quay liệng, nút QUAY! bấm được.
4. `_rest()` làm nóng phần còn lại giữa các khung hình, vẽ vào khung tạm. `settled()` giữ trận lại tới khi xong; bấm sớm thì cú bấm được nhớ và phần còn lại chạy hết tốc độ. Ảnh món, linh thú đợi tới lúc rảnh.

Luật phải giữ: kho hạt `Fx` có trước khi dịch shader (đèn của nó nằm trong cảnh, thêm sau là dịch lại hết). Mọi việc nạp và bỏ đi qua `_turn()`, xếp hàng một; `FightScreen.run()` có số lượt, trận bị bỏ thì dừng ở chỗ đang đợi. Bày thử hiệu ứng xong phải dọn cả `fx.clear()` lẫn `kit(fx).clear()`. Lỗi shader không còn tự in ra: mở trang với `?soi` để soát.

## Nhiều hiệp với một địch (giải 3 và 4, 12-26)
- `view.form`: cảnh riêng giữ khung hình (`Shot` ở `formkit.js`): `frame()` thấy có nó thì nhường hết, kể cả máy quay. `take()` cất trận cũ, `leave()` trả máy. `cam.near` lớn để cắt vành bát nằm giữa máy quay và bàn.
- `view.beside`: đồ sống suốt lần đấu, `tick(dt)` mỗi khung và `rest` (lùi, hạ, dời, mở góc máy quay). Giải 4 dùng cho hai bệ dự bị (`rim.js`).
- Bảng đen (`board.js`) dán lên đúng tấm bảng của sân `dia` qua hằng `BOARD`; dời tấm bảng trong `arena-dia.js` thì sửa cả hai.
- `spec.far`: con quay đứng xa, ít cạnh và gộp hết. Bệ dự bị thêm khoảng 0,2 ms mỗi khung ở 1920x1080.
- Thử: `node tools/gate-forms.mjs 3|4 full|lite`, tự bật luật trên trang của nó.

## Không khựng giữa các màn (12-26)

Dựng một con quay hay một quái mất 50 tới 180 ms, rèn một linh thú 150 tới 700 ms. Làm một mạch lúc người chơi đang nhìn là thấy khựng, nên mọi thứ đó đều cắt được thành miếng, mỗi khung một miếng:

- `spread(hàm sinh, ms)` trong `gently.js` chạy từng miếng. `topSteps`, `rivalSteps`, `partSteps`, `blurSteps` là bản cắt nhỏ; `buildTop`, `buildRival`, `buildPart` vẫn dựng một mạch, ra đúng cùng một khối.
- `rec(fn)` trong `kit.js` cho phép dừng GIỮA một món: hết giờ thì bỏ dở, lần sau chạy lại từ đầu và lấy hình cũ ra. Chỉ bọc hàm **trả về khối và không đụng gì khác** (không `b.add`, không rút số ngẫu nhiên dùng chung với bên ngoài). Bọc nhầm thì món ra sai hoặc hiện hình thay thế. Quái có khối dùng chung một dãy số ngẫu nhiên thì ghi vào `LUMP` (`rivals3d.js`).
- Linh thú: trong `forge` dùng `await netsSoon(beat, ...)` thay cho `nets(...)`, và `await beat()` đầu mỗi vòng lặp dài.
- `view.load({ calm: true })` khi màn khác đang hiện (giải đấu): chia nhỏ. Không có `calm` nghĩa là màn chờ đang che: làm dồn cho nhanh.
- `Bolt.ready(món, spec)` dựng sẵn món cho màn chọn đồ, `Bolt.first` làm nóng xưởng lúc còn ở nút QUAY!, `Workshop.touch` cho hai máy vẽ phụ chạm GPU lần đầu lúc màn che còn đó.
- Mượn khối của con quay khác để vẽ (như `Blink`) thì mượn cả `morphTargetInfluences`, vì Cánh Phượng có khối đích.

## Hào quang nhỏ: chiêu cuối của năm linh thú (12-26)
Trận đấu là chuyện của hai con quay; linh thú là khí của một con quay, không phải một toà nhà. Chủ dự án đã chê ba lần vì nó to và choáng màn hình, nên cỡ là luật, đo bằng `node tools/aura.mjs`:
- HIỆN HÌNH (0,26 tới 0,85 giây, chỉ lần đầu của mỗi bên): linh thú bung nguyên hình một lần ở chỗ trống phía trên con quay mình. Cao tới 60% khung, phủ tới 20%, quá 12% không lâu hơn 0,4 giây, che con quay tới 25%.
- ĐÁNH (tới khoảng 1,2 giây): gập vào con quay, nhỏ và sắc. Cao tới 40%, che con quay tới 60%.
- Cả chiêu: phủ trung bình tới 12%, dài tới 1,9 giây, tối sân tới 30%, không khung chớp. Hai con quay luôn thấy, không nhỏ quá 60% lúc thường. Vành: chiêu không được làm mất thêm phía nào so với khung trước khi nổ, tới lúc trúng phải về số thường.
- Lần sau: dải mảnh 0,25 giây, không hiện hình, hết trong 1,35 giây.

Cách làm:
- `js/data/banner.js` giữ giờ của dải tên chiêu; HUD (`fight.js` `banner()`), sim đứng yên (`beasts.js`) và tiếng (`audio.js` `ult`) cùng đọc nó. Tên chiêu lấy ở `BEASTS[id].ultName`, `lang.js` đã phủ bản tiếng Anh lên.
- `near({ hs, dur, path, body, fire, ... })` trong `beast3d-film.js` lo cả năm con: hiện hình, lao, trúng, tan về lõi, máy quay. `hs` là giây sim từ `ult` tới cú trúng (luật), `dur` là giây thật muốn nó diễn ra: `beasts.js` cho sim chạy nhanh hay chậm lại đúng quãng đó, nên cú trúng khớp hình mà kết quả trận không đổi.
- Con quay của mình được dời theo `path` cùng linh thú. `turn` có số thì dùng `swoop()`: vòng ra khoảng sân trống rồi ập vào ngang màn hình, để thấy linh thú nghiêng mình và nét gió nằm trên nền sân.
- `lift()` chép nguyên dáng lúc trồi (`body` với `st.sw > 0`), phóng to, đặt vào chỗ trống giữa hai cột món. Cỡ từng con: `show: { h, w, ku, kr, thin }`. Nó nằm gần máy hơn con quay chứ không thật sự ở sau: `winFs`/`clear()` làm sợi sáng mờ đi trong vòng của hai con quay (`win` trong def: mờ bao nhiêu lúc đánh).
- Nét: `uFine` là nét mảnh bên trong sáng bao nhiêu, `uBold` là nét đậm và nét ở mép dày bao nhiêu. Khung thấp hơn 560 px (điện thoại) thì nét trong lùi (`show.fs`), nét viền dày gấp đôi, thân nhỏ lại theo `show.ks`; không làm thế thì hổ, rùa, cáo bị nhận nhầm. Bề dày sợi tính theo cạnh NGẮN của màn: tính theo bề cao thì màn dọc dày gấp 1,8 lần và che mất con quay.
- Con quay đang được dời thì `play` gọi cả `arena.setTop` lẫn `arena.setTouch`; thiếu cái sau là bóng sát sàn nằm lại chỗ cũ như một cái lỗ.
- Đo giờ khung: đặt `CQ_BUILD` TRƯỚC khi nạp `shoot.mjs`, không thì cả hai bên đều đo cùng một bản.
- `fit()` bù xa gần, `span()` đo bề cao linh thú đang chiếm rồi tự thu khi quá, `slash()` xén nét gió cho lọt khoảng đó. Muốn to nhỏ thì sửa `KN` trong tệp của con ấy rồi chạy lại `aura.mjs` với vài `seed=`.
- `wake()` là nét xé gió bám đúng quãng vừa bay, mỗi nét sống 0,13 tới 0,17 giây, tắt trước lúc chạm để không vắt ngang con quay mình. Nhát trúng vẽ đè (`top: 1`).

Năm lối đánh: Chu Tước lượn vòng cung rồi bổ xuống, hai nhát cánh chéo nhau. Thanh Long sượt qua địch năm lần theo đường sao năm cánh, thân đuổi theo đầu, mỗi lần một nhát sét. Bạch Hổ vồ thấp và thẳng, bốn vuốt song song. Huyền Vũ úp trên con quay như mũ giáp, nhảy lên rụt vào mai rồi nện xuống, rắn quật bồi. Cửu Vĩ Hồ lướt vòng bên sườn, chín đuôi quất chụm; đòn xong ba phân thân mới tách ra.

Soi khi nghi ngờ con số: `aura.mjs <id> shots=<thư mục> mask` tô phần bị tính, khung vàng là mảng cao nhất, vòng xanh là hai con quay.
