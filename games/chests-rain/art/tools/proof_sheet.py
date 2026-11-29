#!/usr/bin/env python3
"""Side-by-side proof sheets from test/browser/art-proof.mjs shots:
code art | test atlas at scale 1 (RS 1) | test atlas at scale 4 (RS 4), per scene, into art/proof/compare_*.png.
The 1x shots are enlarged x4 (nearest) to the size of the RS 4 shots so pixel detail can be compared."""
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(os.path.dirname(HERE), "proof")


def font(n):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",):
        if os.path.exists(p):
            return ImageFont.truetype(p, n)
    return ImageFont.load_default()


def main():
    for name in ("hero", "slime", "boss", "biome"):
        files = [f"{name}_code_rs1x.png", f"{name}_atlas1x.png", f"{name}_code_rs4x.png", f"{name}_atlas4x.png"]
        if not all(os.path.exists(os.path.join(P, f)) for f in files):
            print("missing", name)
            continue
        c1, a1, c4, a4 = [Image.open(os.path.join(P, f)).convert("RGB") for f in files]
        k = c4.width // c1.width
        c1, a1 = c1.resize((c1.width * k, c1.height * k), Image.NEAREST), a1.resize((a1.width * k, a1.height * k), Image.NEAREST)
        if name == "biome":
            # Whole frame is big: show a 1/2-size overview row and a 1:1 crop of the centre.
            tiles = [(c1, "code art (RS 1, x4)"), (a1, "test atlas scale 1 (RS 1, x4)"), (a4, "test atlas scale 4 (RS 4)")]
            cw, ch = 640, 360
            cx, cy = c4.width // 2 - cw // 2, c4.height // 2 - ch // 2
            crops = [(im.crop((cx, cy, cx + cw, cy + ch)), t) for im, t in tiles]
            small = [(im.resize((im.width // 4, im.height // 4), Image.LANCZOS), t) for im, t in tiles]
            rows = [small, crops]
        else:
            rows = [[(c1, "code art (RS 1, x4)"), (a1, "test atlas scale 1 (RS 1, x4)"), (c4, "code art (RS 4)"), (a4, "test atlas scale 4 (RS 4)")]]
        F = font(16)
        W = max(sum(im.width for im, _ in r) + 12 * (len(r) + 1) for r in rows)
        H = sum(max(im.height for im, _ in r) + 40 for r in rows) + 12
        out = Image.new("RGB", (W, H), (34, 34, 40))
        g = ImageDraw.Draw(out)
        y = 12
        for r in rows:
            x = 12
            for im, t in r:
                g.text((x, y), t, fill=(240, 240, 240), font=F)
                out.paste(im, (x, y + 26))
                x += im.width + 12
            y += max(im.height for im, _ in r) + 40
        p = os.path.join(P, f"compare_{name}.png")
        out.save(p, optimize=True)
        print(p, out.size)


if __name__ == "__main__":
    main()
