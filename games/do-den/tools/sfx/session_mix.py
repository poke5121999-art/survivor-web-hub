"""Dựng bản trộn 60 giây giống một màn chơi thật rồi đo độ to cả phiên (đích -18..-16 LUFS, đỉnh ≤ -1 dBTP).

  python session_mix.py [--out mix.wav]

Nhịp sự kiện lấy từ clip Bus Fever/Royal Match (D:/casual-research/clips.md): chạm mỗi ~1.1 s, 3 lần lên đò thì một
chuyến rời bến, 1/4 lần chạm vào ghế chờ, chuỗi chuông ngũ cung, một trợ giúp giữa màn, stinger thắng ở cuối.
Âm lượng từng tiếng đọc từ js/audio.js (SOUNDS.vol), giống hệt lúc game phát.
"""
import tempfile, argparse, json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.normpath(os.path.join(HERE, "..", "..", "audio"))
JS = os.path.normpath(os.path.join(HERE, "..", "..", "js", "audio.js"))
SR = 44100
PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]


def sounds():
    src = open(JS, encoding="utf-8").read()
    out = {}
    for m in re.finditer(r"^\s*(\w+):\s*\{ file: '(\w+)', tier: '(\w+)', vol: ([0-9.]+)", src, re.M):
        out[m.group(1)] = (m.group(2), float(m.group(4)))
    return out


def load(name):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(AUDIO, name + ".mp3"), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def resample(x, rate):
    if rate == 1:
        return x
    idx = np.arange(0, len(x) - 1, rate)
    i0 = idx.astype(int)
    f = (idx - i0)[:, None]
    return x[i0] * (1 - f) + x[i0 + 1] * f


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(tempfile.gettempdir(), "do-den-session_mix.wav"))  # ~10 MB, không để trong repo
    a = ap.parse_args()
    snd = sounds()
    buf = {k: load(f) for k, (f, v) in snd.items()}
    T = 60.0
    mix = np.zeros((int(SR * T), 2), np.float32)

    def put(key, t, gain=1.0, semis=0):
        x = resample(buf[key], 2 ** (semis / 12)) * snd[key][1] * gain
        i = int(t * SR)
        n = min(len(x), len(mix) - i)
        if n > 0:
            mix[i:i + n] += x[:n]

    for key in ("music", "ambience"):
        x = buf[key] * snd[key][1]
        for i in range(0, len(mix), len(x)):
            n = min(len(x), len(mix) - i)
            mix[i:i + n] += x[:n]
    rng = np.random.default_rng(7)
    t, combo, boards = 1.5, 0, 0
    while t < T - 4:
        put("tap", t)
        if rng.random() < 0.25:
            put("bench", t + 0.35); combo = 0
        else:
            put("board", t + 0.45); combo += 1; boards += 1
            put("chime", t + 0.45, semis=PENTA[min(combo - 1, 10)])
            if boards % 3 == 0:
                put("depart", t + 0.6); put("arrive", t + 1.2)
        if abs(t - 30) < 0.6:
            put("magnet", t + 0.2)
        t += 1.1 + rng.random() * 0.5
    put("win", T - 3.5)
    for k in range(6):
        put("coin", T - 2.0 + k * 0.08, semis=k % 5)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    import wave
    with wave.open(a.out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    # Game có bộ hãm đỉnh ở đầu ra (audio.js: DynamicsCompressor ngưỡng -4 dB, tỉ lệ 20); giả lập bằng alimiter.
    lim = a.out.replace(".wav", "_lim.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", a.out, "-af", "alimiter=limit=0.8:level=false:attack=2:release=120", lim], check=True)
    a.out = lim
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", a.out, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    summ = r[r.rfind("Summary:"):]
    I = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1))
    P = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ).group(1))
    ok = -18.5 <= I <= -15.5 and P <= -1.0
    print(f"phiên 60 s: {I:.1f} LUFS tích phân, đỉnh thật {P:.1f} dBTP → {'ĐẠT' if ok else 'LỆCH'} (đích -18..-16, ≤ -1)")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
