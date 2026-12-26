# Khuôn cho gói nội dung

Đích số lượng lấy theo Chợ Phiên (đếm từ `games/bazaar/data`): 1.146 món, 498 kỹ năng, 48 thương nhân, 23 thầy dạy, 40 sự kiện, 83 quái có mặt trong lịch ngày.
Ở game này một **dòng part** có 4 dạng tiến hoá (Đồng, Bạc, Vàng, Kim cương); mỗi dạng có tên riêng và thêm một khả năng riêng, sạp càng về sau càng bán dạng cao. 287 dòng x 4 = 1.148 món. Bí kíp cũng vậy: 145 dòng x 4 = 580, trong đó 20 dòng chỉ dành cho đúng một linh thú.

## Một dòng part (`js/data/packs/<gói>.js`, `export default { parts: [...], sfx: {...} }`)

```js
{ id, name, slot, el, size, tier, mass, tags: ['luoi'], v: { dmg: [8, 12, 18, 28], cd: [5, 4.6, 4.2, 3.6] },
  text: 'Đánh trúng: gây {dmg}.',           // {k} lấy từ v, đúng bậc
  names: ['Tên Đồng', 'Tên Bạc', 'Tên Vàng', 'Tên Kim cương'],   // 4 tên khác nhau, bản sau nghe rõ là bản lên đời của bản trước
  perks: [null, { text, on?, run? }, { text, on?, run? }, { text, on?, run? }],   // khả năng THÊM khi lên bậc 1, 2, 3 (cộng dồn). Bậc 3 phải đổi cách chơi, không chỉ thêm số
  on: { ... trong trận ... }, run: { ... ngoài trận ... },
  src: undefined | 'drop' | 'legend', from: ['id-quai'],         // drop: chỉ rớt từ quái; legend: chỉ từ trùm, sự kiện hiếm (tier tối thiểu 2)
  look: 'mô tả hình khối', sig: 'ten-hieu-ung' }
```

- `slot`: `ring` (size 1, 2, 3 cung), `disk`, `joint`, `tip` (cần `tipKind`), `launcher`, `bag` (Đồ Rương: không lắp được, nằm trong rương mới có tác dụng, chỉ có `run`).
- `el`: lua, set, gio, dat, am, thep, doc. `tags`: luoi, no, nhac, co, an, thu, may (xem `parts2.js`).
- Sự kiện `on` (c, v, h): init, launch, tick (mỗi giây), hit (cung này chạm đối thủ), struck (cung này bị chạm), struckAny, clash, heavy, cd (hết hồi chiêu; cần v.cd), rail, grind, nearRim, foeWall, foeLift, foeLand, low (quay < 30%), click (mất khoá), dying, gotShield, guard, burst, stopping (3 cái cuối trả true để chặn), fired (h.p = part vừa ra đòn), dealt, evaded, blocked, youBurn, youPoison, youDrain, youCrit, youStun, youCharge, youReflect (h.n).
- Lệnh `c`: dmg(n,{delay,crit}), burn, poison, drain, drainOnly, shield, repair, maxLock, hurtSelf, spin, charge, energy, stun(s), slow(k,s), push, pull, lift, dash, ghost(s), refresh(n), hasteAdj(s), hasteAll(s,tag), adjacent(p), left(), right(), biggest(), trigger(p,k), copyNext(k), count(tag), countEl(el), is(p,tag), chance(pct), stat(khoá, lượng), shot(kind,fn), bolt(fn), fx(tên). Trạng thái: c.me / c.foe (lock, lockMax, spin, shield, burn, poison, charge, chargeMax, energy, purse, parts, sectors, scale), c.time, c.part (mem, dead, last, grow, amp, tier).
- `stat`: atk, knock, crit (điểm %), burnAmp, burnKeep, poisonAmp, reflect, prey, shieldAmp, drainAmp, drainRes, evade, absorb, grip, decay, recoil, rail, heavy, mass. Xem `match.js`.
- Sự kiện `run` (r, item, v, x), chạy cả khi nằm trong rương hoặc đang lắp: dayStart, hourStart, sold (chính nó bị bán), anySold, bought (chính nó), anyBought, upgraded, won, lost (x.pvp), reroll. Lệnh `r`: r.gain({gold, xp, lock, income, rage, prestige}), r.spawn(id, tier, item), r.addCharm(item, idBùa), r.s (trạng thái), r.all(), r.rnd(), r.int(n), r.upgradeRandom(n). `item.val` cộng vào giá bán, `item.grow` là phần lớn vĩnh viễn, `item.n` tự dùng để đếm. Đẻ đồ thì phải có trần (mỗi ngày một lần, hoặc bán xong là hết) để không lặp vô hạn.

**Thêm sau khi học lại Chợ Phiên:** lệnh `c.freeze(giây, sốPart)` (đóng băng part đối thủ), `c.regen(n)` (vá n khoá mỗi giây tới hết trận), `c.breakPart(n)` (phá hỏng part đối thủ, chỉ huyền thoại và trùm), `c.thaw()`, `c.stat('steal', 0.1)` (hút khoá theo sát thương); sự kiện `youFreeze`. Bùa: chay doc loi bang phong toc thuc giap lanh reu hut lay hacdieu sat doi rang vang (`c.part.charm`, `item.charm`). `c.slow` nay làm chậm cả hồi chiêu.

## Vị trí và kích thước là một nửa trò chơi

- Vòng có 6 cung, mở dần 3, 4 (cấp 3), 5 (cấp 5), 6 (cấp 7). Món 2 cung có 1 lỗ khảm, 3 cung có 2 lỗ: món 1 cung khảm vào thì ra đòn cùng món chủ, mạnh 50%, không tốn cung. 50% là cho mọi việc: sát thương, Cháy, Giáp, điện, Choáng, đóng băng, Nộ, hồi chiêu sớm (`c.ik`); món chạy khi bị đánh thì ăn theo cung của món chủ. Món tự ra đòn hay được món khác gọi thì cách lần trước ít nhất 0,3 giây, món có hồi chiêu thì ít nhất một phần tư hồi chiêu gốc (`LOOP`); bị chặn thì có sự kiện `cool` { side, part }. Choáng và đóng băng không khoá chết được (`STEADY`): hết rồi thì miễn cùng loại một nhịp, bị dồn trong 6 giây thì ngắn dần (Choáng và băng cộng chung sổ); giải 1, 2 không có luật này, bị chặn thì có `steady` { side, kind: 'stun' | 'freeze', part }.
- Ít nhất một nửa số part vòng phải nói tới vị trí, cỡ hay loại của món khác: kề bên, bên trái, bên phải, đối diện, món to nhất, chỉ mình nó, số part Lưỡi, đang khảm, cung còn trống...
- Món to phải đáng tiền nhưng có cách chống: để hở cung, chậm, nặng một bên.
- Mỗi part là mắt xích của ít nhất một lối build. `combos.js` có 20 lối; được đề xuất lối mới trong báo cáo, đừng tự sửa tệp đó.

## Mức số

Part 1 cung bậc Đồng: khoảng 8-12 sát thương mỗi lần trúng, hoặc tương đương; 2 cung ~2,1 lần; 3 cung ~3,3 lần. Bậc sau x1,5; x1,5; x1,55. Trận dài trung vị 11-12 giây, ~14 cú va, khoá 210 ở cấp 1 và ~1.300 ở cấp 12.

## Mô hình 3D và hiệu ứng (`js/view/packs/<gói>.js`, `export default { build: { id: (b, tier) => {} }, sig: { 'ten': (fx, ctx) => {} } }`)

Theo `docs/VIEW.md` và cách làm của `parts-a.js`, `sigfx.js`. Dưới 3.500 tam giác một part, vật liệu dùng chung của `kit.js`. **Bốn bậc phải khác hình** (thêm lưỡi, thêm tầng, thêm ngọc, cánh nở ra), nhìn ảnh nhỏ 80 px vẫn phân biệt được bậc và phân biệt được với mọi part khác. Hiệu ứng: có thể dùng lại tên trong `sigfx.js` khi hợp; hiệu ứng mới thì phải đọc được trong 0,2 giây và không che con quay.
`sfx: { 'ten-hieu-ung': ['tên tiếng trong audio/manifest.json', âm lượng 0..1, tốc độ 0.6..1.8] }` cho mọi tên hiệu ứng mới.

## Lời văn

Tiếng Việt đời thường, ngắn, vui, không dịch máy, không gạch ngang dài, số thập phân dùng dấu phẩy. Tên gợi đồ vật thật mà người Việt nhận ra ngay. Không dùng tên, hình của Beyblade hay game khác.

## Nhiệm vụ in trên món (`js/data/quests.js`)

`QUEST = { '<id món>': [nhánh, nhánh?] }`, nhánh = `{ id, text, n, on, when?(run, e, x), to? | gift? }`. Nhánh nào đủ `n` trước thì món nhận phần thưởng của nhánh đó và hết nhiệm vụ.

- `text`: tối đa 6 chữ, bộ đếm n/n do giao diện vẽ. `on`: won, lost, wonPvp, dayStart, hourStart, bought, anyBought, sold (bán món khác, `e.it`), upgraded, reroll, visit (`e.id`, `e.teacher`), ko (chỉ khi mình thắng, `e.how`: burst, out, spin), move.
- `when`: `x = { it, loc }` là chính món đó. Dùng các hàm nhìn bàn có sẵn ở đầu tệp: `beside(f, k)` kề, `facing` / `facingNone` cung đối diện, `gap` kề cung trống, `wears(f, k)` đang đeo, `bagged` nằm rương, `set` đang khảm, `hardest` vừa hạ con khó nhất. Chỉ đọc, không sửa.
- `to`: món có sẵn, cùng chỗ lắp, cùng số cung, bậc thấp nhất không cao hơn món gốc. `gift`: grow (chỉ Đồ Ăn), val, tier, charm, gold, xp, lock.
- Nhiệm vụ hay thì đổi việc người chơi làm hôm nay: đặt cung nào, đánh con nào, giữ hay bán. Tránh "thắng N trận" trơn (cả game tối đa 8). Hai nhánh kéo về hai lối khác nhau. Xong trong 2 tới 4 ngày. Mỗi ngày có 2 trận nên nhánh thắng cần n từ 3 tới 5.
- Dòng ngắn ở `js/data/brief/quest.js`, khoá là id nhánh.

## Nội dung riêng của linh thú (`js/data/beast-only.js`, `beast-gifts.js`, `milestones.js`)

- Bí kíp và sự kiện có `beast: '<linh thú>'` thì chỉ linh thú đó gặp. Bí kíp phải nuôi thiên phú hoặc chiêu cuối của nó (`on.ult` nổ ngay trước chiêu cuối), không cộng sát thương chung.
- Bí kíp mới đo bằng cặp trận cùng bàn, cùng đối thủ, cùng seed, đánh cả hai phía sân: bậc đầu phải kéo tỉ lệ thắng lên 3 tới 9 điểm, bậc nào cũng không quá 14.
- Quà lên cấp: 3 món mỗi linh thú, `text` tối đa 8 chữ, ba ô cộng cả tên tối đa 25 chữ, `icon` là mã trong TOKENS (`js/ui/brief.js`).
- Đồ rớt: quay dị nào không phải trùm cũng phải có tên trong `from` của ít nhất một món `src: 'drop'` hợp lối của nó. Trùm chỉ rớt huyền thoại.

## Kiểm

`node test/con-quay-pack.mjs <gói>` (từ gốc repo) phải sạch. Ảnh: `node tools/shoot.mjs "tools/gallery.html?..." <png>`; script tự xếp hàng, cả máy tối đa 3 Chrome. Chỉ tắt tiến trình do chính mình mở, theo PID.

## Quay dị (`js/data/rivals2-a.js`, `rivals2-b.js`, mô hình `js/view/rivals2-*.js` theo `rivals3d.js`)

`{ id, name, day (1..11), trickName, trickText, trick: { ...on... }, mass, tip, cd?, color, art, els: ['lua'], build: 'id lối trong BUILDS', deck: ['id part', ...] (tuỳ chọn, thay cho món của lối), weak: ['3-5 id lối khắc nó'], teach: ['id bí kíp chỉ nó dạy'] (tuỳ chọn), boss: 1 (trùm) }`.
Mỗi con dạy một lối chơi: bộ đồ nó đeo phải cho người chơi thấy lối đó chạy ra sao, và trò riêng phải ăn khớp với lối đó. `weak` là các lối khắc nó, nói được vì sao.

## Sạp, thầy, sự kiện (`js/data/encounters2.js`), bí kíp (`js/data/training2.js`): theo khuôn trong `encounters.js`, `training.js`.
