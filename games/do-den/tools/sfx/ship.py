"""Chọn bản, cắt lặng đầu (để tiếng rơi đúng khung hình), chỉnh độ to theo tầng rồi ghi mp3 vào games/do-den/audio.

  python ship.py --src D:/casual-research/eleven-doden [--only cue1,cue2]

Tầng và mức đích (LUFS tích phân với nhạc/nền, momentary max 400 ms với tiếng ngắn) lấy từ thang của skill
game-audio-discipline: nhạc -19.5, nền -23.5 (-4), thường xuyên -17.5 (+2), phản hồi -13.5 (+6), stinger -12.5 (+7).
picks.json chọn bản cho từng tiếng ({"cue": 1}); không có thì lấy bản có lặng đầu ngắn nhất.
"""
import argparse, json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "audio"))
LEVELS = os.path.expanduser("~/.claude/skills/game-audio-discipline/scripts/audio_levels.py")
TARGET = {"music": -19.5, "ambience": -23.5, "routine": -17.5, "feedback": -13.5, "stinger": -12.5}
# Tiếng rắc nhiều đỉnh nhọn: mp3 vọt đỉnh sau khi mã hoá, cần hãm sâu hơn.
LIMIT = {"ice_crack": 0.6}
TIER = {
    "music_river": "music", "amb_river": "ambience",
    "tap_step": "routine", "bench_sit": "routine", "board_wood": "routine", "combo_chime": "routine", "boat_arrive": "routine",
    "blocked_bonk": "routine", "reveal_pop": "routine", "wake_chirp": "routine", "door_pop": "routine", "lift_whoosh": "routine",
    "ui_click": "routine", "ui_popup": "routine",
    "boat_depart": "feedback", "ice_crack": "feedback", "gate_open": "feedback", "charge_shimmer": "feedback",
    "booster_firefly": "feedback", "booster_shuffle": "feedback", "booster_seat": "feedback", "coin_tick": "feedback",
    "star_get": "feedback", "village_build": "feedback",
    "stinger_win": "stinger", "stinger_lose": "stinger", "banner_hard": "stinger", "banner_superhard": "stinger",
}


def run(cmd, check=True):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode and check:
        raise RuntimeError(f"{cmd[0]} exit {r.returncode}: {r.stderr[-400:]}")
    return r.stdout + r.stderr


def measure(path):
    out = run([sys.executable, LEVELS, path, "--json"], check=False)  # exit 1 chỉ nghĩa là lệch thang khi đo lẻ
    row = json.loads(out[out.index("{"):])["rows"][0]
    return row["level"], row["true_peak"]


def lead_silence(path):
    out = run(["ffmpeg", "-hide_banner", "-i", path, "-af", "silencedetect=n=-45dB:d=0.02", "-f", "null", "-"])
    for line in out.splitlines():
        if "silence_end" in line and "silence_start: 0" in out.split("silence_end")[0][-80:]:
            return float(line.split("silence_end:")[1].split("|")[0])
    return 0.0


def ship(cue, src_dir, picks, tmp):
    files = sorted(f for f in os.listdir(os.path.join(src_dir, cue)) if f.endswith(".mp3"))
    if not files:
        raise RuntimeError(f"{cue}: no generated file")
    if cue in picks:
        pick = files[picks[cue]]
    else:
        pick = min(files, key=lambda f: lead_silence(os.path.join(src_dir, cue, f)))
    src = os.path.join(src_dir, cue, pick)
    tier = TIER[cue]
    loop = tier in ("music", "ambience")
    stage = os.path.join(tmp, cue + ".wav")
    af = "anull" if loop else "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.005,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse"
    run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src, "-af", af, "-ar", "44100", stage])
    if not loop:
        dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", stage]).strip())
        faded = os.path.join(tmp, cue + "_f.wav")
        run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", stage, "-af", f"afade=t=out:st={max(0, dur - 0.04):.3f}:d=0.04", faded])
        stage = faded
    level, tp = measure(stage)
    gain = TARGET[tier] - level
    dst = os.path.join(OUT, cue + ".mp3")
    # Bộ hãm đỉnh ăn bớt tiếng có đầu nhọn, nên đo lại và bù phần thiếu thêm tối đa hai lượt.
    for _ in range(3):
        chain = f"volume={gain:.2f}dB,alimiter=limit={LIMIT.get(cue, 0.76)}:level=false:attack=1:release=40"
        run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", stage, "-af", chain, "-ar", "44100", "-b:a", "128k", dst])
        lv2, tp2 = measure(dst)
        if abs(TARGET[tier] - lv2) < 0.6:
            break
        gain += TARGET[tier] - lv2
    print(f"{cue:16s} {tier:9s} pick {pick[:2]}  {level:6.1f} -> {lv2:6.1f} (đích {TARGET[tier]:.0f})  TP {tp2:5.1f}")
    return {"cue": cue, "pick": pick, "tier": tier, "level": lv2, "tp": tp2}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--only", default="")
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    picks_path = os.path.join(HERE, "picks.json")
    picks = json.load(open(picks_path, encoding="utf-8")) if os.path.exists(picks_path) else {}
    only = set(x for x in a.only.split(",") if x)
    with tempfile.TemporaryDirectory() as tmp:
        rows = [ship(c, a.src, picks, tmp) for c in TIER if not only or c in only]
    json.dump(TIER, open(os.path.join(HERE, "tiers.json"), "w"), indent=1)
    bad = [r for r in rows if r["tp"] > -1.0]
    if bad:
        print("TP over -1 dBTP:", [r["cue"] for r in bad])
        return 1


if __name__ == "__main__":
    sys.exit(main())
