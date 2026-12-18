#!/bin/sh
# Chép đúng những file UI / âm thanh / hạt mà game dùng từ D:\kenney-ref (CC0), không chép cả pack.
# Chạy: sh tools/copy-media.sh [thư-mục-kenney]   (cần ffmpeg để thu nhỏ ảnh hạt 512px xuống 64px)
set -e
K="${1:-D:/kenney-ref}"
G="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$G/ui" "$G/audio" "$G/fx"

ui() { cp "$K/$1" "$G/ui/$2"; }
ui "ui-pack/PNG/Yellow/Default/button_rectangle_depth_gradient.png" btn-yellow.png
ui "ui-pack/PNG/Blue/Default/button_rectangle_depth_gradient.png" btn-blue.png
ui "ui-pack/PNG/Green/Default/button_rectangle_depth_gradient.png" btn-green.png
ui "ui-pack/PNG/Red/Default/button_rectangle_depth_gradient.png" btn-red.png
ui "ui-pack/PNG/Yellow/Default/button_round_depth_gradient.png" round-yellow.png
ui "ui-pack/PNG/Yellow/Default/star.png" star.png
ui "ui-pack/PNG/Grey/Default/star_outline_depth.png" star-empty.png
ui "ui-pack/PNG/Yellow/Default/arrow_decorative_w.png" arrow-w.png
ui "ui-pack/PNG/Yellow/Default/arrow_decorative_e.png" arrow-e.png
ui "input-prompts/Touch/Default/touch_tap.png" in-tap.png
ui "input-prompts/Touch/Default/touch_tap_hold.png" in-hold.png
ui "input-prompts/Touch/Default/touch_swipe_move.png" in-move.png
ui "input-prompts/Touch/Default/touch_finger_one.png" in-aim.png
ui "game-icons/PNG/White/1x/locked.png" ic-locked.png
ui "game-icons/PNG/White/1x/trophy.png" ic-trophy.png
ui "game-icons/PNG/White/1x/audioOn.png" ic-audio-on.png
ui "game-icons/PNG/White/1x/audioOff.png" ic-audio-off.png
ui "game-icons/PNG/White/1x/home.png" ic-home.png
ui "game-icons/PNG/White/1x/return.png" ic-return.png

# Âm thanh: giải mã rồi mã hoá lại với -2 dB để mọi file có đỉnh thật dưới -1 dBTP (vài file gốc chạm 0..+1 dBTP).
# Mức phát theo bậc đặt ở GAIN trong js/fx.js, đo bằng audio_levels.py (README, mục Âm thanh).
au() { ffmpeg -v error -y -i "$K/$1" -af volume=-2dB -c:a libvorbis -q:a 5 "$G/audio/$2"; }
au "interface-sounds/Audio/confirmation_002.ogg" win.ogg
au "interface-sounds/Audio/error_006.ogg" lose.ogg
au "interface-sounds/Audio/select_003.ogg" tap.ogg
au "interface-sounds/Audio/tick_002.ogg" tick.ogg
au "interface-sounds/Audio/maximize_006.ogg" whoosh.ogg
au "interface-sounds/Audio/drop_002.ogg" drop.ogg
au "interface-sounds/Audio/open_003.ogg" open.ogg
au "music-jingles/Audio/8-Bit jingles/jingles_NES00.ogg" speedup.ogg
au "music-jingles/Audio/8-Bit jingles/jingles_NES13.ogg" over.ogg
au "music-jingles/Audio/Pizzicato jingles/jingles_PIZZI10.ogg" prize.ogg
# Pha 2: chọn theo số đo (độ dài, Mmax, true peak), không theo tên file.
au "interface-sounds/Audio/glass_001.ogg" coin.ogg
au "impact-sounds/Audio/impactMetal_medium_000.ogg" clang.ogg
au "impact-sounds/Audio/impactSoft_medium_000.ogg" thud.ogg
au "impact-sounds/Audio/impactPunch_medium_000.ogg" crash.ogg
au "impact-sounds/Audio/impactMetal_light_000.ogg" grind.ogg
au "impact-sounds/Audio/impactPlate_medium_001.ogg" bump.ogg
au "rpg-audio/Audio/cloth1.ogg" swish.ogg
au "casino-audio/Audio/chip-lay-1.ogg" click.ogg

for p in star_06 smoke_04 spark_05 circle_05; do
  ffmpeg -v error -y -i "$K/particle-pack/PNG (Transparent)/$p.png" -vf scale=64:64:flags=lanczos "$G/fx/$p.png"
done
cp "$K/particle-pack/License.txt" "$G/fx/LICENSE-kenney.txt"
echo "đã chép: $(ls "$G/ui" | wc -l) ui, $(ls "$G/audio" | wc -l) âm thanh, $(ls "$G/fx" | wc -l) hạt"
