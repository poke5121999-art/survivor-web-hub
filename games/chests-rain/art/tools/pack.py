#!/usr/bin/env python3
"""Pack loose PNGs into one TexturePacker "JSON Hash" atlas the game loads (see ART-SPEC.md).

    python3 art/tools/pack.py art/drop/heroes            # -> art/packs/heroes.png + heroes.json
    python3 art/tools/pack.py art/drop/heroes --scale 4  # every PNG is drawn at 4x the template size
    python3 art/tools/pack.py --all                      # every folder under art/drop/, then the index

Input folder: one PNG per frame id (`hero_archer_walk_r_0.png`), plus optional `_meta.json`:
    { "scale": 4, "filter": "linear", "anims": { "hero_archer_walk_r": { "fps": 8 } },
      "pivots": { "boss_queen_idle_0": [0.5, 0.95] } }
Pivot: where the code anchor (feet / centre, per ART-SPEC.md) sits in the image, normalized 0..1. Default:
the template's anchor (art/templates/<atlas>.json), which is right when the image keeps the template's
proportions (template size x scale). Draw on a bigger canvas than the template? Give the pivot.

Frames are trimmed (transparent borders removed, recorded in spriteSourceSize), packed with 2 px padding
and edge extrusion (no colour bleed under linear filtering), never rotated. Ids unknown to the templates
are packed too but listed as a warning (a typo means the game never draws that frame).
Finally art/packs/index.json is rewritten from every atlas JSON in art/packs/ (byte sizes for the loader).
"""
import argparse
import json
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
PACKS = os.path.join(ART, "packs")
TEMPLATES = os.path.join(ART, "templates")
DROP = os.path.join(ART, "drop")
PAD = 2
MAX_SIDE = 4096


def template_frames(name):
    p = os.path.join(TEMPLATES, name + ".json")
    if not os.path.exists(p):
        return {}
    with open(p) as f:
        return json.load(f).get("frames", {})


def all_template_ids():
    ids = {}
    if os.path.isdir(TEMPLATES):
        for fn in os.listdir(TEMPLATES):
            if fn.endswith(".json") and not fn.endswith(".4x.json"):
                with open(os.path.join(TEMPLATES, fn)) as f:
                    for k, v in json.load(f).get("frames", {}).items():
                        ids[k] = (fn[:-5], v)
    return ids


def shelf_pack(sizes, width):
    """sizes: list of (key, w, h). Tallest first, rows left to right. Returns {key: (x, y)}, height."""
    order = sorted(sizes, key=lambda s: (-s[2], -s[1], s[0]))
    x = y = PAD
    row = 0
    out = {}
    for key, w, h in order:
        if x + w + PAD > width:
            x = PAD
            y += row + PAD
            row = 0
        out[key] = (x, y)
        x += w + PAD
        row = max(row, h)
    return out, y + row + PAD


def pot(n):
    p = 1
    while p < n:
        p *= 2
    return p


def pack(folder, out_name=None, scale=None, packs=None):
    packs = packs or PACKS
    name = out_name or os.path.basename(os.path.normpath(folder))
    meta_in = {}
    mp = os.path.join(folder, "_meta.json")
    if os.path.exists(mp):
        with open(mp) as f:
            meta_in = json.load(f)
    scale = scale or meta_in.get("scale") or 1
    tmpl = all_template_ids()
    imgs = {}
    for fn in sorted(os.listdir(folder)):
        if not fn.lower().endswith(".png") or fn.startswith("_"):
            continue
        im = Image.open(os.path.join(folder, fn)).convert("RGBA")
        imgs[fn[:-4]] = im
    if not imgs:
        print(f"{name}: no PNG in {folder}", file=sys.stderr)
        return None
    unknown = [k for k in imgs if k not in tmpl]
    if unknown:
        print(f"{name}: WARNING {len(unknown)} id(s) not in any template (never drawn): {', '.join(unknown[:12])}", file=sys.stderr)
    trimmed = {}
    for k, im in imgs.items():
        bb = im.getbbox() or (0, 0, 1, 1)
        trimmed[k] = (im.crop(bb), bb)
    sizes = [(k, t.width, t.height) for k, (t, _) in trimmed.items()]
    area = sum((w + PAD) * (h + PAD) for _, w, h in sizes)
    width = min(MAX_SIDE, max(pot(int(area ** 0.5) + 1), pot(max(w for _, w, _ in sizes) + 2 * PAD)))
    pos, height = shelf_pack(sizes, width)
    while height > MAX_SIDE and width < MAX_SIDE:
        width *= 2
        pos, height = shelf_pack(sizes, width)
    if height > MAX_SIDE:
        sys.exit(f"{name}: frames do not fit a {MAX_SIDE}x{MAX_SIDE} atlas; split the folder")
    height = pot(height)
    sheet = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    frames = {}
    pivots = meta_in.get("pivots", {})
    for k, (t, bb) in trimmed.items():
        x, y = pos[k]
        # Extrude the border pixels into the padding so linear filtering never samples a neighbour.
        ext = t.resize((t.width + 2, t.height + 2), Image.NEAREST)
        ext.paste(t, (1, 1))
        sheet.paste(ext, (x - 1, y - 1))
        sheet.paste(t, (x, y))
        src = imgs[k]
        if k in pivots:
            pv = {"x": float(pivots[k][0]), "y": float(pivots[k][1])}
        elif k in tmpl and "pivot" in tmpl[k][1]:
            pv = tmpl[k][1]["pivot"]
        else:
            pv = {"x": 0.5, "y": 1.0}
        frames[k] = {
            "frame": {"x": x, "y": y, "w": t.width, "h": t.height},
            "rotated": False,
            "trimmed": (t.width, t.height) != src.size,
            "spriteSourceSize": {"x": bb[0], "y": bb[1], "w": t.width, "h": t.height},
            "sourceSize": {"w": src.width, "h": src.height},
            "pivot": pv,
        }
        if k in tmpl and "spec" in tmpl[k][1]:
            sp = tmpl[k][1]["spec"]
            frames[k]["spec"] = {"tsize": sp.get("tsize"), "anchor": sp.get("anchor")}
    os.makedirs(packs, exist_ok=True)
    meta = {
        "app": "chests-rain art/tools/pack.py",
        "version": "1",
        "image": name + ".png",
        "format": "RGBA8888",
        "size": {"w": width, "h": height},
        "scale": scale,
    }
    if meta_in.get("filter"):
        meta["filter"] = meta_in["filter"]
    if meta_in.get("anims"):
        meta["anims"] = meta_in["anims"]
    sheet.save(os.path.join(packs, name + ".png"), optimize=True)
    with open(os.path.join(packs, name + ".json"), "w") as f:
        json.dump({"frames": frames, "meta": meta}, f, indent=1)
    print(f"{name}: {len(frames)} frames, {width}x{height}, scale {scale}")
    return name


def write_index(packs=None):
    PACKS = packs or globals()["PACKS"]
    os.makedirs(PACKS, exist_ok=True)
    atlases = []
    for fn in sorted(os.listdir(PACKS)):
        if not fn.endswith(".json") or fn == "index.json":
            continue
        with open(os.path.join(PACKS, fn)) as f:
            meta = json.load(f).get("meta", {})
        png = meta.get("image", fn[:-5] + ".png")
        if not os.path.exists(os.path.join(PACKS, png)):
            print(f"index: {fn} has no {png}, skipped", file=sys.stderr)
            continue
        atlases.append({
            "name": fn[:-5], "json": fn, "png": png,
            "jsonBytes": os.path.getsize(os.path.join(PACKS, fn)),
            "pngBytes": os.path.getsize(os.path.join(PACKS, png)),
        })
    with open(os.path.join(PACKS, "index.json"), "w") as f:
        json.dump({"atlases": atlases}, f, indent=1)
    print(f"index: {len(atlases)} atlas(es) -> {os.path.relpath(os.path.join(PACKS, 'index.json'), os.path.dirname(ART))}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("folder", nargs="?")
    ap.add_argument("--name")
    ap.add_argument("--scale", type=int)
    ap.add_argument("--all", action="store_true", help="pack every folder under --drop (default art/drop)")
    ap.add_argument("--drop", default=DROP)
    ap.add_argument("--out", default=PACKS, help="atlas folder the game reads (default art/packs)")
    a = ap.parse_args()
    if a.all:
        for d in sorted(os.listdir(a.drop)):
            if os.path.isdir(os.path.join(a.drop, d)) and not d.startswith("_"):
                pack(os.path.join(a.drop, d), packs=a.out)
    elif a.folder:
        pack(a.folder, a.name, a.scale, packs=a.out)
    write_index(a.out)


if __name__ == "__main__":
    main()
