#!/usr/bin/env python3
"""Throwaway test art for the proof: the templates recoloured and marked, at scale 1 and scale 4.

    python3 art/tools/make_test_art.py      -> art/test/drop1x/<atlas>/*.png, art/test/drop4x/<atlas>/*.png
    then pack: python3 art/tools/pack.py --drop art/test/drop4x --out art/test/packs4x  (same for 1x)

1x: hue rotated by 180 degrees (easy to tell from the code art, same pixels).
4x: nearest x4 of the same recolour plus a fine pattern only visible at 4x (a 1 px light diagonal hatch on
every 4x4 block and a 1 px magenta outline), so a screenshot shows whether the detail survives.
Tiles get a 4x checker/grid instead of the outline.
"""
import colorsys
import json
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
T = os.path.join(ART, "templates")
OUT = os.path.join(ART, "test")


def recolour(im):
    px = im.load()
    out = Image.new("RGBA", im.size)
    po = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            h = (h + 0.5) % 1.0
            s = min(1.0, s * 1.2 + 0.1)
            r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
            po[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
    return out


def mark4x(im, tile):
    big = im.resize((im.width * 4, im.height * 4), Image.NEAREST)
    p = big.load()
    a = im.load()
    for y in range(big.height):
        for x in range(big.width):
            r, g, b, al = p[x, y]
            if al == 0:
                continue
            if tile:
                if x % 16 == 0 or y % 16 == 0:
                    p[x, y] = (255, 255, 255, 255)
                elif (x // 4 + y // 4) % 2 == 0 and (x + y) % 4 == 0:
                    p[x, y] = (min(255, r + 70), min(255, g + 70), min(255, b + 70), al)
                continue
            # Outline: transparent neighbour in the 1x image.
            sx, sy = x // 4, y // 4
            edge = False
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = sx + dx, sy + dy
                if nx < 0 or ny < 0 or nx >= im.width or ny >= im.height or a[nx, ny][3] == 0:
                    if (dx == -1 and x % 4 == 0) or (dx == 1 and x % 4 == 3) or (dy == -1 and y % 4 == 0) or (dy == 1 and y % 4 == 3):
                        edge = True
            if edge:
                p[x, y] = (255, 0, 255, 255)
            elif (x % 4) == (y % 4):
                p[x, y] = (min(255, r + 60), min(255, g + 60), min(255, b + 60), al)
    return big


def main():
    names = [f[:-5] for f in sorted(os.listdir(T)) if f.endswith(".json") and not f.endswith(".4x.json") and f != "ids.json"]
    only = set(sys.argv[1:])
    n = 0
    for name in names:
        if only and name not in only:
            continue
        with open(os.path.join(T, name + ".json")) as f:
            d = json.load(f)
        sheet = Image.open(os.path.join(T, d["meta"]["image"])).convert("RGBA")
        d1 = os.path.join(OUT, "drop1x", name)
        d4 = os.path.join(OUT, "drop4x", name)
        os.makedirs(d1, exist_ok=True)
        os.makedirs(d4, exist_ok=True)
        for k, v in d["frames"].items():
            r = v["frame"]
            im = recolour(sheet.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"])))
            im.save(os.path.join(d1, k + ".png"))
            mark4x(im, v.get("spec", {}).get("kind") == "tile").save(os.path.join(d4, k + ".png"))
            n += 1
        with open(os.path.join(d4, "_meta.json"), "w") as f:
            json.dump({"scale": 4, "filter": "linear"}, f)
        with open(os.path.join(d1, "_meta.json"), "w") as f:
            json.dump({"scale": 1}, f)
    print("test art:", n, "frames x 2 scales")


if __name__ == "__main__":
    main()
