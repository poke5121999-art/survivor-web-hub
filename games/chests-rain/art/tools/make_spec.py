#!/usr/bin/env python3
"""Writes art/ART-SPEC.md: the guide (art/tools/spec_head.md) + one table per template atlas."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
T = os.path.join(ART, "templates")

ORDER = ["heroes", "monsters", "bosses", "loot"] + ["map_" + b for b in
         ["meadow", "forest", "snow", "desert", "swamp", "coast", "volcano", "crystal", "ruins", "sky"]]


def row(k, v):
    sp = v.get("spec", {})
    w, h = v["frame"]["w"], v["frame"]["h"]
    pv = v.get("pivot", {})
    ts = sp.get("tsize")
    notes = []
    for key in ("mood", "part", "hides", "scales", "facing", "note"):
        if sp.get(key):
            notes.append(("hides: " if key == "hides" else "") + str(sp[key]))
    if sp.get("optional"):
        notes.insert(0, "optional")
    if sp.get("biomeFree"):
        notes.append("biome-free id: `" + sp["biomeFree"] + "`")
    if sp.get("kind") == "tile":
        notes.append(f"{sp.get('share', 0)}% of the map")
    return f"| `{k}` | {w}x{h} | {pv.get('x', 0.5):.2f}, {pv.get('y', 1):.2f} | {ts[0]}x{ts[1] if ts else ''} | {'; '.join(notes)} |" if ts else \
        f"| `{k}` | {w}x{h} | {pv.get('x', 0.5):.2f}, {pv.get('y', 1):.2f} | | {'; '.join(notes)} |"


def main():
    with open(os.path.join(HERE, "spec_head.md")) as f:
        out = [f.read().rstrip() + "\n"]
    total = 0
    out.append("\n## Id tables (generated from art/templates by art/tools/make_spec.py)\n")
    out.append("Columns: id | template size (logical px = PNG px at scale 1) | pivot (x, y normalized in the frame) | "
               "size of the code sprite the frame stands for (`tsize`, used to scale art when the code draws that "
               "sprite bigger or smaller) | notes.\n")
    for name in ORDER:
        p = os.path.join(T, name + ".json")
        if not os.path.exists(p):
            continue
        with open(p) as f:
            d = json.load(f)
        fr = d["frames"]
        meta = d.get("meta", {})
        total += len(fr)
        out.append(f"\n### {name} ({len(fr)} ids)\n")
        out.append(meta.get("note", "") + "\n")
        out.append(f"Template: `templates/{name}.png` (1x), `templates/{name}.4x.png` (4x nearest guide), "
                   f"`templates/{name}.json`, preview `templates/{name}.preview.png`"
                   + (f", map layout `templates/{name}.layout.png`" if name.startswith("map_") else "") + ".\n")
        anims = meta.get("anims") or {}
        if anims:
            out.append("\nAnimations (ids `<base>_0..n`, fps): " + "; ".join(
                f"`{b}` {a.get('fps')} fps" + (f" ({a['note']})" if a.get("note") else "") for b, a in anims.items()) + "\n")
        out.append("\n| id | size | pivot | tsize | notes |\n|---|---|---|---|---|")
        for k in sorted(fr):
            out.append(row(k, fr[k]))
        out.append("")
    out.append(f"\nTotal: {total} ids.\n")
    with open(os.path.join(ART, "ART-SPEC.md"), "w") as f:
        f.write("\n".join(out))
    print("ART-SPEC.md:", total, "ids")


if __name__ == "__main__":
    main()
