#!/bin/sh
# Runs every test from the game folder. Browser tests need playwright-core at ~/.cache/pw-node.
# Machine rule (owner, 2026-11-27): one browser at a time, long harnesses one after another, each test under
# nice and its own timeout. The long play harnesses take 10-35 min each; the whole suite takes ~2 h.
# For runs from an agent session start it detached: setsid nohup sh test/run-all.sh > log 2>&1 &
# Usage: sh test/run-all.sh [screenshotDir]
set -u
cd "$(dirname "$0")/.."
OUT=${1:-/tmp}
fail=0
pass=0
RC=$(mktemp)
# run <timeout seconds> <command...>
run() {
	t=$1; shift
	echo "== $*"
	( timeout "$t" nice -n 10 "$@"; echo $? > "$RC" ) 2>&1 | grep -v '^    at \|^\[load\]'
	if [ "$(cat "$RC")" = "0" ]; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "!! FAILED ($(cat "$RC")): $*"; fi
}
run 600 node test/node/sim.mjs
run 900 node test/node/oracle-diff.mjs
run 1200 node test/node/bot.mjs 10
run 1800 node test/node/stages.mjs 1 4
run 600 node test/browser/save-reload.mjs
run 600 node test/browser/cards-panel.mjs
run 900 node test/browser/overlap.mjs "$OUT"
run 900 node test/browser/touch.mjs "$OUT"
run 900 node test/browser/load-retry.mjs
run 1800 node test/node/systems.mjs
run 7200 node test/node/endless.mjs
run 2400 node test/node/dungeon.mjs
run 3600 node test/node/events.mjs
run 2400 node test/node/campaign.mjs 1 2 3
# Owner art (ART-SPEC.md): override hooks, atlas loading, proof shots (code vs test atlases at 1x and 4x).
run 1200 node test/node/art-override.mjs
run 900 node test/browser/art-load.mjs
run 1800 node test/browser/art-proof.mjs
rm -f "$RC"
echo "passed $pass, failed $fail"
[ $fail -eq 0 ] && echo "ALL PASS" || echo "SOME FAILED"
[ $fail -eq 0 ]
