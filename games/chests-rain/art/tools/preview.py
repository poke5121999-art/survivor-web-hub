#!/usr/bin/env python3
"""Preview sheets: every frame of an atlas, enlarged, with its id, size and a red anchor mark.

    python3 art/tools/preview.py                     # all art/templates/*.json -> *.preview.png
    python3 art/tools/preview.py art/packs/heroes.json
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)


def font(size):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/TTF/DejaVuSans.ttf",
              "/usr/share/fonts/dejavu/DejaVuSans.ttf"):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def sheet(json_path):
    with open(json_path) as f:
        d = json.load(f)
    meta = d.get("meta", {})
    scale = meta.get("scale", 1)
    src = Image.open(os.path.join(os.path.dirname(json_path), meta["image"])).convert("RGBA")
    frames = sorted(d["frames"].items())
    F = font(11)
    T = font(16)
    cells = []
    for k, v in frames:
        r = v["frame"]
        im = src.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
        logical = max(r["w"], r["h"]) / scale
        z = max(1, min(6, int(96 // max(1, logical)))) if scale == 1 else max(0.25, min(4.0, 96 / max(r["w"], r["h"])))
        im = im.resize((max(1, int(r["w"] * z)), max(1, int(r["h"] * z))), Image.NEAREST)
        cells.append((k, v, im, z))
    cw = max(170, max(c[2].width for c in cells) + 12)
    ch = max(c[2].height for c in cells) + 40
    cols = max(1, min(8, 1400 // cw))
    rows = (len(cells) + cols - 1) // cols
    W, H = cols * cw, rows * ch + 40
    out = Image.new("RGB", (W, H), (46, 46, 52))
    g = ImageDraw.Draw(out)
    title = f"{os.path.basename(json_path)}  -  {len(cells)} frames, scale {scale}.  {meta.get('note', '')}"
    g.text((8, 10), title[:200], fill=(255, 255, 255), font=T)
    for i, (k, v, im, z) in enumerate(cells):
        x, y = (i % cols) * cw, 40 + (i // cols) * ch
        g.rectangle((x + 2, y + 2, x + cw - 3, y + ch - 3), fill=(58, 58, 66))
        # Checker under the sprite so transparency reads.
        ox, oy = x + (cw - im.width) // 2, y + 6
        for cy in range(0, im.height, 8):
            for cx in range(0, im.width, 8):
                c = (78, 78, 86) if (cx // 8 + cy // 8) % 2 else (68, 68, 76)
                g.rectangle((ox + cx, oy + cy, min(ox + im.width, ox + cx + 8) - 1, min(oy + im.height, oy + cy + 8) - 1), fill=c)
        out.paste(im, (ox, oy), im)
        sp = v.get("spec", {})
        pv = v.get("pivot")
        if pv:
            ss = v.get("sourceSize", v["frame"])
            ax = ox + (pv["x"] * ss["w"] - v.get("spriteSourceSize", {}).get("x", 0)) * z
            ay = oy + (pv["y"] * ss["h"] - v.get("spriteSourceSize", {}).get("y", 0)) * z
            g.line((ax - 4, ay, ax + 4, ay), fill=(255, 40, 40))
            g.line((ax, ay - 4, ax, ay + 4), fill=(255, 40, 40))
        label = k
        g.text((x + 6, y + ch - 32), label[:30], fill=(235, 235, 235), font=F)
        info = f"{v['frame']['w']}x{v['frame']['h']}" + (f"  {sp.get('mood')}" if sp.get("mood") else "")
        g.text((x + 6, y + ch - 18), info, fill=(170, 170, 180), font=F)
    p = json_path[:-5] + ".preview.png"
    out.save(p, optimize=True)
    print(p, f"{W}x{H}")


def main():
    paths = sys.argv[1:]
    if not paths:
        t = os.path.join(ART, "templates")
        paths = [os.path.join(t, f) for f in sorted(os.listdir(t)) if f.endswith(".json") and not f.endswith(".4x.json") and f != "ids.json"]
    for p in paths:
        sheet(p)


if __name__ == "__main__":
    main()
