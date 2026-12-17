# Đò Đèn: âm thanh

28 file tiếng trong `audio/`, sinh bằng ElevenLabs (sound generation, gói Starter, khoá ở `~/.config/elevenlabs/key`),
cân theo skill game-audio-discipline. Nhạc nền cũng sinh qua endpoint sound effect (loop 30 s), vì khoá này không có
quyền dùng endpoint tạo nhạc.

## Một họ tiếng

Cả bộ dùng chung một câu mô tả phong cách (`tools/sfx/plan.json`, trường `style`): ấm, mềm, chi tiết kiểu ASMR,
đầu tiếng tròn, đuôi ngắn, ít trầm. Chất liệu là gỗ, nước, tre, chuông, đèn giấy, cho khớp với bến sông đêm hội.
Chuỗi lên đò thẳng phát chuông theo thang ngũ cung đi lên, không dùng một file riêng cho từng bậc.

Hai game tham khảo, đo trên file bóc từ APK (`PHAN-TICH.md` mục 8):

- Royal Match để tiếng chạm thường thấp hơn tiếng combo lớn khoảng 20 LU, và không có thang cao độ. Nó leo thang bằng
  cách đổi sang tiếng khác.
- Bus Fever Party! chỉ có một thang cao độ 3 bậc cho khách lên xe, đặt thấp hơn nhạc khoảng 6 LU vì tiếng này phát
  hàng chục lần mỗi màn. Banner màn khó và siêu khó to dần theo độ khó.
- Cả hai đều có nhiều file vượt -1 dBTP: Royal Match 375/765 file, Bus Fever 34/64 file. Đò Đèn giữ mọi file ở mức
  -1,6 dBTP hoặc thấp hơn.

## Quy trình (dựng lại được)

```
python tools/sfx/eleven_gen.py --plan tools/sfx/plan.json --out D:/casual-research/eleven-doden --budget 2000
python tools/sfx/ship.py --src D:/casual-research/eleven-doden
python ~/.claude/skills/game-audio-discipline/scripts/audio_levels.py audio --volumes tools/sfx/volumes.json --tiers tools/sfx/tiers.json
python tools/sfx/session_mix.py
```

- `eleven_gen.py` sinh 2 bản mỗi tiếng, dừng trước khi vượt ngân sách credit. ElevenLabs từ chối thời lượng dưới 0,5 s.
- `ship.py` chọn bản có đoạn lặng đầu ngắn nhất, để tiếng rơi đúng khung hình. Sau đó cắt lặng đầu (-45 dB) và đuôi
  (-55 dB), chuẩn mức theo tầng, hãm đỉnh, rồi ghi `tiers.json`.
- `audio_levels.py` đo mức phát thật (mức file × âm lượng trong `js/audio.js`), so với nhạc nền.
- `session_mix.py` dựng 60 s chơi giả lập (bước chân, ghế, chuỗi chuông, đò rời bến, một trợ giúp, stinger thắng)
  với âm lượng đọc từ `js/audio.js`, rồi đo cả phiên.

## Kết quả đo [ĐO TRONG REPO, 2026-12-17]

Cả phiên 60 s: **-17,4 LUFS tích phân, đỉnh thật -1,9 dBTP**. Đích là -18..-16 LUFS và đỉnh ≤ -1 dBTP: ĐẠT.
Đầu ra có thêm DynamicsCompressor (threshold -4, ratio 20) để hãm đỉnh khi nhiều tiếng chồng nhau.

Mức từng file (`tools/sfx/levels.txt`). `played` là mức phát thật, `vsMus` là độ chênh so với nhạc nền:

```
file                         tier        sec metric  level    vol  played  vsMus     TP
amb_river.mp3                ambience  30.00 I       -23.9  0.750   -26.4   -4.0   -1.9
banner_hard.mp3              stinger    1.19 Mmax    -13.0  0.600   -17.4    5.0   -2.7
banner_superhard.mp3         stinger    1.45 Mmax    -12.9  0.750   -15.4    7.0   -3.5
bench_sit.mp3                routine    0.20 Mmax    -18.6  0.750   -21.1    1.3   -2.1
blocked_bonk.mp3             routine    0.33 Mmax    -17.9  0.750   -20.4    2.0   -4.4
board_wood.mp3               routine    0.31 Mmax    -18.0  0.750   -20.5    1.9   -3.6
boat_arrive.mp3              routine    0.37 Mmax    -18.0  0.750   -20.5    1.9   -2.0
boat_depart.mp3              feedback   0.70 Mmax    -14.0  0.750   -16.5    5.9   -2.0
booster_firefly.mp3          feedback   0.84 Mmax    -13.9  0.750   -16.4    6.0   -1.7
booster_seat.mp3             feedback   0.32 Mmax    -14.4  0.750   -16.9    5.5   -1.9
booster_shuffle.mp3          feedback   0.65 Mmax    -13.9  0.750   -16.4    6.0   -2.0
charge_shimmer.mp3           feedback   0.54 Mmax    -13.8  0.750   -16.3    6.1   -5.1
coin_tick.mp3                feedback   0.24 Mmax    -13.9  0.750   -16.4    6.0   -1.6
combo_chime.mp3              routine    0.41 Mmax    -17.9  0.750   -20.4    2.0   -6.1
door_pop.mp3                 routine    0.38 Mmax    -18.1  0.750   -20.6    1.8   -2.0
gate_open.mp3                feedback   0.41 Mmax    -14.0  0.750   -16.5    5.9   -1.6
ice_crack.mp3                feedback   0.40 Mmax    -15.2  0.750   -17.7    4.7   -3.5
lift_whoosh.mp3              routine    0.33 Mmax    -17.8  0.750   -20.3    2.1   -2.0
music_river.mp3              music     30.00 I       -19.9  0.750   -22.4    nan   -4.4
reveal_pop.mp3               routine    0.21 Mmax    -18.0  0.750   -20.5    1.9   -1.9
star_get.mp3                 feedback   0.59 Mmax    -13.9  0.750   -16.4    6.0   -3.2
stinger_lose.mp3             stinger    1.14 Mmax    -12.9  0.750   -15.4    7.0   -4.6
stinger_win.mp3              stinger    1.88 Mmax    -12.9  0.750   -15.4    7.0   -3.2
tap_step.mp3                 routine    0.31 Mmax    -17.7  0.750   -20.2    2.2   -1.9
ui_click.mp3                 routine    0.17 Mmax    -17.9  0.750   -20.4    2.0   -2.0
ui_popup.mp3                 routine    0.14 Mmax    -17.9  0.750   -20.4    2.0   -4.0
village_build.mp3            feedback   0.68 Mmax    -13.7  0.750   -16.2    6.2   -2.1
wake_chirp.mp3               routine    0.40 Mmax    -17.9  0.750   -20.4    2.0  -13.6
music bed: -22.4 LUFS
problems: 0
```

Thang: nhạc 0; môi trường -4; tiếng lặp (chạm, ghế, chuông) +1..+2; hồi đáp (đò rời bến, trợ giúp, xu, dựng làng)
+5..+6; stinger thắng/thua và banner siêu khó +7, banner khó +5. Không file nào lệch thang.

## Chống chồng tiếng

`js/audio.js` giới hạn số bản phát cùng lúc cho mỗi tiếng (`cap`), đặt khoảng nghỉ tối thiểu (`cd`), và lệch cao độ
ngẫu nhiên nhẹ mỗi lần phát. Nhạc nền hạ 3-6 dB khi có stinger hay banner (`duck`). Âm thanh chỉ bật sau cú chạm
đầu tiên; nhạc và tiếng có công tắc riêng trong Cài đặt.

## [BẪY ĐÃ SẬP]

- Bộ lọc `afade=t=out:st=0:d=0.001` của ffmpeg tắt tiếng cả clip, không chỉ 1 ms cuối.
- Bộ hãm đỉnh `alimiter` ăn bớt độ to, nên sau khi hãm phải đo lại và bù (tối đa 3 lượt).
- Bản trộn đầu đo -14,9 LUFS, đỉnh +0,2 dBTP: từng file đúng thang mà cả phiên vẫn quá to. Đo file lẻ chưa đủ, phải
  đo cả phiên.
