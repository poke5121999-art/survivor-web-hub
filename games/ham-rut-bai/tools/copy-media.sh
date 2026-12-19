#!/bin/sh
# Chép đúng UI / âm thanh / hạt dùng trong game từ D:\kenney-ref (CC0). Cần ffmpeg.
# Âm thanh: đo đỉnh bằng volumedetect rồi đưa mọi file về đỉnh -3 dBFS để cân mức cùng một thang (mức phát tương đối đặt ở js/audio.js).
set -e
K="${1:-D:/kenney-ref}"
G="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$G/ui" "$G/audio" "$G/fx"
cp "$K/ui-pack-rpg-expansion/license.txt" "$G/ui/LICENSE-kenney.txt"
R="ui-pack-rpg-expansion/PNG"
for f in panel_beige panel_beigeLight panel_brown panel_blue panelInset_beige panelInset_brown panelInset_beigeLight buttonLong_beige buttonLong_beige_pressed buttonLong_blue buttonLong_blue_pressed buttonLong_brown buttonLong_brown_pressed buttonSquare_beige buttonSquare_brown buttonRound_beige buttonRound_brown iconCross_beige iconCheck_beige barBack_horizontalLeft barBack_horizontalMid barBack_horizontalRight barRed_horizontalLeft barRed_horizontalMid barRed_horizontalRight barGreen_horizontalLeft barGreen_horizontalMid barGreen_horizontalRight barBlue_horizontalLeft barBlue_horizontalBlue barBlue_horizontalRight barYellow_horizontalLeft barYellow_horizontalMid barYellow_horizontalRight; do
  [ -f "$K/$R/$f.png" ] || { echo "thiếu $f"; exit 1; }
  cp "$K/$R/$f.png" "$G/ui/$f.png"
done
A="ui-pack-adventure/PNG/Default"
for f in audioOn audioOff pause home gear; do cp "$K/game-icons/PNG/White/1x/$f.png" "$G/ui/g-$f.png"; done
for f in circle_05 smoke_04 spark_05 star_06; do cp "$K/particle-pack/PNG (Transparent)/$f.png" "$G/fx/$f.png" 2>/dev/null || true; done

au() { # nguồn đích
  src="$K/$1"
  peak=$(ffmpeg -v info -i "$src" -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \(-\?[0-9.]*\) dB.*/\1/p' | tail -1)
  gain=$(awk -v p="$peak" 'BEGIN{printf "%.2f", -3 - p}')
  ffmpeg -v error -y -i "$src" -af "volume=${gain}dB" -c:a libvorbis -q:a 4 "$G/audio/$2"
}
I=impact-sounds/Audio; U=interface-sounds/Audio; Q=rpg-audio/Audio; J="music-jingles/Audio"
au $U/pluck_001.ogg shoot.ogg
au $I/impactWood_light_001.ogg hit1.ogg
au $I/impactWood_light_003.ogg hit2.ogg
au $I/impactPunch_medium_001.ogg hit3.ogg
au $I/impactPunch_heavy_000.ogg kill.ogg
au $I/impactPlate_heavy_001.ogg boss-hit.ogg
au $I/impactSoft_heavy_000.ogg hurt.ogg
au $I/impactTin_medium_000.ogg bounce.ogg
au $I/impactMetal_heavy_002.ogg boom.ogg
au $I/impactBell_heavy_000.ogg boss.ogg
au $Q/handleCoins.ogg coin.ogg
au $Q/handleCoins2.ogg coins.ogg
au $Q/knifeSlice.ogg blade.ogg
au $Q/doorOpen_1.ogg door.ogg
au $Q/bookOpen.ogg chest.ogg
au $Q/metalLatch.ogg latch.ogg   # đỉnh thật sau mã hoá lại chạm -0,2 dBTP: hạ thêm 3 dB bên dưới
ffmpeg -v error -y -i "$G/audio/latch.ogg" -af volume=-3dB -c:a libvorbis -q:a 4 "$G/audio/latch2.ogg" && mv "$G/audio/latch2.ogg" "$G/audio/latch.ogg"
au $Q/footstep03.ogg step.ogg
au $U/select_003.ogg pick.ogg
au $U/confirmation_001.ogg ok.ogg
au $U/click_003.ogg click.ogg
au $U/back_002.ogg back.ogg
au $U/error_004.ogg no.ogg
au $U/open_003.ogg open.ogg
au $U/bong_001.ogg bong.ogg
au "$J/Hit jingles/jingles_HIT03.ogg" clear.ogg
au "$J/Hit jingles/jingles_HIT10.ogg" levelup.ogg
au "$J/Steel jingles/jingles_STEEL00.ogg" victory.ogg
au "$J/Hit jingles/jingles_HIT14.ogg" defeat.ogg
cp "$K/impact-sounds/License.txt" "$G/audio/LICENSE-kenney.txt"
echo "ok: $(ls "$G/audio" | wc -l) file âm thanh"
for c in yellow:Yellow blue:Blue green:Green red:Red; do n=${c%%:*}; d=${c##*:}; cp "$K/ui-pack/PNG/$d/Default/button_rectangle_depth_gradient.png" "$G/ui/btn-$n.png"; done
cp "$K/ui-pack/PNG/Yellow/Default/star.png" "$G/ui/star.png"
cp "$K/ui-pack/License.txt" "$G/ui/LICENSE-ui-pack.txt" 2>/dev/null || true
