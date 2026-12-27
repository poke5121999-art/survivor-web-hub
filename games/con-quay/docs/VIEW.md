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
| `js/view/beasts.js` | V2 | `BeastFx`: năm linh thú hiện hình và đánh, phân thân, hào quang theo Nộ. Tranh và máy màn lớn: `beast2d.js`, nhịp và đường bay: `beastfilm.js`, nét gió, nứt sàn: `beastwind.js` (xem "Chiêu cuối của năm linh thú") |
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

## Chiêu cuối của năm linh thú (chủ dự án duyệt 12-27)
Linh thú là TRANH VẼ, đủ màu, mực đen. Lần tung đầu của mỗi bên là một màn lớn; các lần sau nhỏ và nhanh. Đo bằng `node tools/aura.mjs` (lần đầu), `n=2` (lần sau), `port`, `lite`, `side=1`, `arena=`.
- LẦN ĐẦU, chừng 2,45 giây: dải mắt suốt màn 0,6 giây (sân đứng yên, hai thanh khoá vẫn thấy) → cắt thẳng sang máy hạ thấp, tranh mọc lên từ con quay mình 0,95 giây, cao chừng 70 % khung, sân tối 45 %, trời đất riêng của từng con → đánh 0,42 giây, cao tới 68 % → tan 0,45 giây, máy trả về khung trận ngay sau cú trúng.
- LẦN SAU, dưới 1,35 giây: dải mắt mảnh 0,25 giây, không hiện hình, tranh đánh cao tới 45 %, máy không tiến lại.
- Luôn luôn: hai con quay ở trong khung, không nhỏ quá 60 % lúc thường, không khung chớp. Lúc vuốt chạm, thân địch được che một phần tối đa 0,25 giây nhưng vành màu của nó vẫn sáng xuyên qua.

Cách làm:
- `js/data/banner.js` giữ mọi giờ; HUD (`fight.js` `banner()`, css `.ct`), sim đứng yên (`beasts.js`), hình (`beastfilm.js`) và tiếng (`audio.js` `ult`) cùng đọc nó.
- `beast2d.js`: `ART` (gốc tranh, mũi vuốt, cỡ, cách đánh), `paintBig` + `camBig` (màn lớn), `paint` (lần sau), `SKY` (lông lửa, sét, gió và lá, đá và bụi, lửa tím), `DEF` (đường bay của con quay, nét gió). Tranh đặt theo KHUNG HÌNH, không theo sân, nên không méo khi máy đổi góc.
- `beastfilm.js` `near({ hs, dur, path, fire, lead, camBig })`: `hs` là giây sim từ `ult` tới cú trúng (luật), `beasts.js` cho sim chạy nhanh hay chậm lại đúng trong khoảng đó để cú trúng tới đúng lúc hình cần. Con quay đang được dời thì gọi cả `arena.setTop` lẫn `arena.setTouch`.
- Ô thoáng (`beastwind.js` `winFs`): tranh và nét gió mờ đi quanh hai con quay. `uWy` là độ dẹt khi máy thấp, `uFr` để lửa vòng ra trước con quay mình, `U.grip` nới ô của địch lúc vuốt chạm.
- `camBig` thử mười lăm góc, chọn góc thấy cả hai con quay cạnh nhau mà máy ở gần nhất; luật nâng góc của `battle.js` (thành sân không che) được tính sẵn trong `look()`.
- Màu ra đúng như tranh: bậc thường đi ngược phép nén sáng của `post.js` (`un()` trong shader), bậc nhẹ ghi thẳng.
- Tranh mới: đặt `art/beast-<id>-rise|strike.webp` nền đen rồi chạy `python tools/bake-ulti.py <id>`. Dấu ✦ của máy vẽ để nguyên.
- Đo giờ khung: đặt `CQ_BUILD` TRƯỚC khi nạp `shoot.mjs`, không thì cả hai bên đều đo cùng một bản.

Soi khi nghi ngờ con số: `aura.mjs <id> shots=<thư mục> mask` tô phần bị tính, khung vàng là mảng cao nhất, vòng xanh là hai con quay.

