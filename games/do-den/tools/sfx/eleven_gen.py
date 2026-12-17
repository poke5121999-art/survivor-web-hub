"""Generate sound effects and voice lines with ElevenLabs from a plan file, cached so a rerun only pays for what is missing.

  python eleven_gen.py --plan eleven_plan.json --out D:/sfx-research/eleven/out --budget 20000 [--only cue1,cue2] [--dry]

Plan shape:
  {"style": "suffix appended to every sfx prompt",
   "sfx": [{"cue": "door_slam", "prompt": "...", "dur": 1.2, "loop": false, "n": 3, "influence": 0.5}],
   "tts": [{"id": "<line hash>", "text": "...", "voice": "<voice_id>", "model": "eleven_flash_v2_5"}]}

Each request is keyed by a hash of everything sent, so editing one prompt re-pays only that cue.
Cost estimate: sfx 40 credits per second (duration is always set), tts 1 credit per character
(0.5 for flash/turbo). The run stops before the request that would cross --budget.
"""
import argparse, hashlib, json, os, sys, time, urllib.request, urllib.error

API = "https://api.elevenlabs.io"
KEY_FILE = os.path.expanduser("~/.config/elevenlabs/key")
SFX_MODEL = "eleven_text_to_sound_v3"


def key():
    with open(KEY_FILE, encoding="utf-8") as f:
        return f.read().strip()


def post(path, body, k, tries=4):
    data = json.dumps(body).encode()
    for i in range(tries):
        req = urllib.request.Request(API + path, data=data, method="POST",
                                     headers={"xi-api-key": k, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read()[:300].decode("utf-8", "replace")
            if e.code in (429, 500, 502, 503) and i < tries - 1:
                time.sleep(5 * (i + 1))
                continue
            raise RuntimeError(f"{path} http {e.code}: {msg}")
        except (urllib.error.URLError, TimeoutError) as e:
            if i < tries - 1:
                time.sleep(5 * (i + 1))
                continue
            raise RuntimeError(f"{path} network failure: {e}")


def rhash(obj):
    return hashlib.sha1(json.dumps(obj, sort_keys=True).encode()).hexdigest()[:10]


def jobs(plan, only):
    style = plan.get("style", "")
    for c in plan.get("sfx", []):
        if only and c["cue"] not in only:
            continue
        text = c["prompt"] + (", " + style if style and not c.get("noStyle") else "")
        body = {"text": text, "duration_seconds": c["dur"], "prompt_influence": c.get("influence", 0.5),
                "loop": bool(c.get("loop")), "model_id": SFX_MODEL}
        for v in range(c.get("n", 2)):
            h = rhash([body, v])
            yield (c["cue"], f"v{v}_{h}.mp3", "/v1/sound-generation?output_format=mp3_44100_128", body,
                   40 * c["dur"])
    for t in plan.get("tts", []):
        if only and t["id"] not in only and "tts" not in only:
            continue
        model = t.get("model", "eleven_flash_v2_5")
        body = {"text": t["text"], "model_id": model}
        if t.get("settings"):
            body["voice_settings"] = t["settings"]
        h = rhash([body, t["voice"]])
        rate = 0.5 if ("flash" in model or "turbo" in model) else 1.0
        yield ("tts", f"{t['id']}_{h}.mp3", f"/v1/text-to-speech/{t['voice']}?output_format=mp3_44100_128", body,
               rate * len(t["text"]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plan", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--budget", type=float, required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    plan = json.load(open(a.plan, encoding="utf-8"))
    only = set(x for x in a.only.split(",") if x)
    k = None if a.dry else key()
    spent = have = made = 0
    pending = []
    for cue, name, path, body, cost in jobs(plan, only):
        dst = os.path.join(a.out, cue, name)
        if os.path.exists(dst):
            have += 1
            continue
        pending.append((cue, dst, path, body, cost))
    total = sum(p[4] for p in pending)
    print(f"cached {have}, to make {len(pending)}, estimated {total:.0f} credits, budget {a.budget:.0f}")
    if a.dry:
        return
    os.makedirs(a.out, exist_ok=True)
    log = open(os.path.join(a.out, "gen.log"), "a", encoding="utf-8")
    for cue, dst, path, body, cost in pending:
        if spent + cost > a.budget:
            print(f"stop: next request would cross the budget ({spent:.0f}+{cost:.0f} > {a.budget:.0f})")
            break
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        try:
            audio = post(path, body, k)
        except RuntimeError as e:
            print(f"FAIL {cue}: {e}")
            log.write(json.dumps({"t": time.time(), "cue": cue, "error": str(e)}) + "\n")
            continue
        with open(dst + ".tmp", "wb") as f:
            f.write(audio)
        os.replace(dst + ".tmp", dst)
        spent += cost
        made += 1
        log.write(json.dumps({"t": time.time(), "cue": cue, "file": dst, "cost": cost, "body": body}) + "\n")
        print(f"ok {cue} {os.path.basename(dst)} ~{cost:.0f}")
    print(f"made {made}, estimated spend {spent:.0f}")


if __name__ == "__main__":
    sys.exit(main())
