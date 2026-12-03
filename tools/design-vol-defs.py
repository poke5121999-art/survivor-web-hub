# Gắn def = số mặc định của game (SfxLevels.DEFAULTS, thiếu thì 1) cho mọi nhãn stage_rules audio.vol.<cue> có trong SfxLevels.CUES,
# để trang Thông số game hiện thanh kéo cả khi bảng DEV chưa có khoá đó. Chạy lại thì chỉ sửa def lệch. usage: python3 tools/design-vol-defs.py <SfxLevels.cs> <design-labels.js>
import re, sys
src, labels = open(sys.argv[1]).read(), sys.argv[2]
cues = re.findall(r'"([a-z0-9_]+)"', src[src.index("CUES ="):src.index("};", src.index("CUES ="))])
defaults = {k: float(v) for k, v in re.findall(r'\{ "([a-z0-9_]+)", ([\d.]+) \}', src[src.index("DEFAULTS"):src.index("CUES =")])}
text = open(labels, encoding="utf-8").read()
seen, changed = set(), 0
def fix(m):
    global changed
    key = m.group(1)
    if key not in cues: return m.group(0)
    seen.add(key)
    out = '"audio.vol.%s": { def: %g, ' % (key, defaults.get(key, 1.0))
    if out != m.group(0): changed += 1
    return out
text = re.sub(r'"audio\.vol\.([a-z0-9_]+)": \{ ((?:def: [\d.]+, )?)', fix, text)
open(labels, "w", encoding="utf-8").write(text)
missing = [c for c in cues if c not in seen]
print("cues", len(cues), "| nhãn có def", len(seen), "| sửa", changed, "| cue chưa có nhãn:", missing)
