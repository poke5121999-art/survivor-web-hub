#!/bin/bash
# run-all.sh <out dir> <step...> : run bench steps one after another, each in its own slot and compositor.
# Steps: steam offline offline-raw save pad screens start frames-800 frames-1080
cd "$(dirname "$0")"; O=$1; shift; mkdir -p "$O/shots"
export PLAYWRIGHT=${PLAYWRIGHT:-$HOME/twt-pw/node_modules/playwright-core} CQ_SHOTS=$O/shots CQ_LIMIT=850000
Q=${CQ_QUEUE-$HOME/bin/aa-slot}
for s in "$@"; do
  echo "$(date +%H:%M:%S) $s load $(cut -d' ' -f1 /proc/loadavg)" >> "$O/progress"
  case $s in
    steam) $Q timeout 300 ./headless.sh timeout 200 node_modules/.bin/electron steamtest.js --no-sandbox --ozone-platform=wayland ;;
    offline) CQ_NETLOG=$O/netlog.json $Q timeout 600 ./headless.sh node bench.mjs offline ;;
    offline-raw) CQ_ROOT=$(cd ../../.. && pwd) CQ_PAGE_RAW=games/con-quay/index.html $Q timeout 600 ./headless.sh node bench.mjs offline ;;
    frames-800) CQ_MON=1280x800 $Q timeout 900 ./headless.sh node bench.mjs frames 3 ;;
    frames-1080) CQ_MON=1920x1080 $Q timeout 900 ./headless.sh node bench.mjs frames 3 ;;
    screens) CQ_MON=1280x800 $Q timeout 900 ./headless.sh node bench.mjs screens ;;
    start-packed) CQ_BIN=$PWD/dist/linux-unpacked/$(cd dist/linux-unpacked && ls | grep -iE "^con-?quay" | head -1) $Q timeout 900 ./headless.sh node bench.mjs start 6 ;;
    *) $Q timeout 900 ./headless.sh node bench.mjs "$s" ;;
  esac > "$O/$s.log" 2>&1
  echo "$(date +%H:%M:%S) $s rc $?" >> "$O/progress"
done
echo done >> "$O/progress"
