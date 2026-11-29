// Exports the game's current code-drawn art as template atlases: the drawing spec for the owner's art.
//   node art/tools/export-templates.mjs            -> art/templates/*.png|.4x.png|.json|.4x.json + ids.json
// Every frame is what the game draws for one id, rendered by the game's own code in node (CpuCtx), with
// the parts the art replaces (bow, face, crown...) and without what stays code (shadows, rings, marks).
// Anchor/pivot = the point the code hangs the sprite from (ART-SPEC.md).
import fs from "node:fs";
import path from "node:path";
import { boot, ART, RGBA, fromImg, AtlasOut } from "./lib.mjs";

const OUT = path.join(ART, "templates");
const only = process.argv[2] || null;
const { E } = boot();
ArtHooks.install();
const log = (...a) => console.log(...a);
const errors = [];

// ---------------------------------------------------------------- recorder
// Wraps CpuCtx draws of tagged Imgs: keeps the target id and its parts, drops other ids, can force a pose,
// and records where the target body landed (for the anchor).
const REC = { on: false, target: null, body: null, force: null, forcePrefix: null, keepIds: null };
const cpuDraw = CpuCtx.prototype.DrawImageRawRect;
CpuCtx.prototype.DrawImageRawRect = function (img, sx, sy, sw, sh, dx, dy, dw, dh) {
	let t = img && img.$art_t;
	if (REC.on && t) {
		if (REC.force && t.role === "body" && t.id.startsWith(REC.forcePrefix) && img !== REC.force) {
			img = REC.force; t = img.$art_t;
			sx = 0; sy = 0; sw = img.width; sh = img.height; dw = img.width; dh = img.height;
		}
		const keep = t.id === REC.target || (REC.keepIds && REC.keepIds.has(t.id)) || t.role === "part";
		if (!keep || t.role === "white") return;
		if (t.id === REC.target && t.role === "body") {
			const W = img.width, H = img.height;
			const ax = t.ax * W / t.tw, ay = t.ay * H / t.th;
			REC.body = { tag: t, W, H, x: (dx + (ax - sx) * dw / sw) * this.ta + this.te, y: (dy + (ay - sy) * dh / sh) * this.td + this.tf };
		}
	}
	return cpuDraw.call(this, img, sx, sy, sw, sh, dx, dy, dw, dh);
};

const CW = 200, CH = 200, X = 100, Y = 150;
// Renders fn(ctx) on a transparent canvas; returns { img: RGBA cropped, ax, ay, tsize } or null.
function composite(target, fn, o = {}) {
	const img = G$E.MakeCanvas(o.w || CW, o.h || CH);
	const c = img.Ctx();
	REC.on = true; REC.target = target; REC.body = null; REC.force = o.force || null; REC.forcePrefix = o.forcePrefix || null; REC.keepIds = o.keepIds || null;
	try { fn(c); } catch (e) { errors.push(target + ": " + (e && e.message || e)); }
	REC.on = false; REC.force = null;
	const body = REC.body;
	if (!body) { errors.push(target + ": body not drawn"); return null; }
	const rgba = fromImg(img), bb = rgba.bbox();
	if (!bb) { errors.push(target + ": empty"); return null; }
	const ax = +(body.x - bb.x).toFixed(2), ay = +(body.y - bb.y).toFixed(2);
	if (ax < -2 || ay < -2 || ax > bb.w + 2 || ay > bb.h + 2) errors.push(target + ": anchor outside the frame (" + ax + "," + ay + ")");
	return { img: rgba.crop(bb), ax, ay, tsize: [body.tag.tw, body.tag.th] };
}
// A plain tagged Img as its own template.
function plain(img) {
	const t = img.$art_t;
	const r = fromImg(img);
	return { img: r, ax: t ? t.ax * img.width / t.tw : img.width / 2, ay: t ? t.ay * img.height / t.th : img.height, tsize: t ? [t.tw, t.th] : [img.width, img.height] };
}
function add(atlas, id, fr, spec) {
	if (!fr) return;
	atlas.add(id, fr.img, fr.ax, fr.ay, Object.assign({ tsize: fr.tsize, size: [fr.img.w, fr.img.h] }, spec));
}
const ES = () => G$E$s ?? G$E$cc();
function neutralTime(t = 1) { ES().time = t; ES().camX = 0; ES().camY = 0; }
const noop = (cls, names) => { const saved = names.map((n) => [n, cls[n]]); for (const n of names) cls[n] = () => undefined; return () => { for (const [n, f] of saved) cls[n] = f; }; };

// ---------------------------------------------------------------- heroes
function heroes() {
	const A = new AtlasOut("heroes", { note: "Heroes, helpers, pets. Feet anchor. Facing right; the game mirrors for left unless <id>_l exists." });
	ArtHooks.ensureHeroTags();
	const H = [
		["archer", "normal", false, 1], ["hunter", "normal", true, 2], ["ranger", "normal", true, 3],
		["wizard", "explosive", false, 1], ["thunder", "explosive", true, 2], ["archmage", "explosive", true, 3],
		["rogue", "rogue", false, 1], ["assassin", "rogue", true, 2], ["nightblade", "rogue", true, 3],
		["swordsman", "sword", false, 1], ["knight", "sword", true, 2], ["blademaster", "sword", true, 3],
	];
	const tierSaved = G$LINES.Tier;
	const restore = noop(G$HEROES, ["EllipsePts", "NoteOutline"]);
	for (const [name, type, job, tier] of H) {
		G$LINES.Tier = (t) => (t === type ? tier : 1);
		const ids = [...ArtHooks.byId.keys()].filter((k) => k === "hero_" + name || k.startsWith("hero_" + name + "_"));
		for (const id of ids) {
			neutralTime(1);
			const h = new Hero();
			Object.assign(h, { type, job, st: 3, t: 1, facing: 1, x: X, y: Y, seed: 0.31, walking: false, army: false, k: 1, shots: 1, fired: 1, gap: 0.08 });
			const fr = composite(id, (c) => G$HEROES.Draw.$artOrig.call(G$HEROES, c, h), { force: ArtHooks.byId.get(id), forcePrefix: "hero_" + name });
			add(A, id, fr, { kind: "hero", hero: name, facing: "right (mirrored for left)", hides: "weapon, scarf, afterimages" });
		}
	}
	G$LINES.Tier = tierSaved;
	restore();
	// Helpers and pets: whole Imgs.
	for (const [id, img] of ArtHooks.byId) {
		if (!/^(helper_|pet_)/.test(id)) continue;
		add(A, id, plain(img), { kind: id.startsWith("pet_") ? "pet" : "helper", facing: "right (mirrored for left)" });
	}
	A.anim("hero_thunder", 2.2, true, "f0/f1 alternate: 2.2 fps idle, 5.5 fps casting (code timing)");
	A.anim("hero_archmage", 2.2, true, "f0/f1 alternate like the thunder mage");
	A.anim("helper_goblin_run", 9, true, "run0, run1, run2, run1");
	return A;
}

// ---------------------------------------------------------------- monsters
function newSlime(o) {
	const s = new Slime();
	Object.assign(s, { id: 3, x: X, y: Y, z: 0, squash: 1, state: "idle", spawnT: 1, facing: 1, flash: 0, lookX: 0, lookY: 1, hp: 1, maxHp: 1, zone: 0 }, o);
	return s;
}
function monsters() {
	const A = new AtlasOut("monsters", { note: "Slimes and event monsters. Bottom-centre anchor (where the body meets the ground)." });
	const S = G$SPR$s ?? G$SPR$cc();
	const types = ["blue", "pink", "king", "gold", "stone", "bandit", "coral", "puffer"];
	for (const type of types) {
		const d = G$SPR.DEF(type);
		const tiers = type === "blue" || type === "king" ? [0, 1, 2, 3] : [0];
		for (const gilded of [false, true]) {
			if (gilded && type === "gold") continue;
			for (const tier of gilded ? [0] : tiers) {
				neutralTime(1.7);
				const id = ArtHooks.slimeId(type, tier, gilded);
				const s = newSlime({ type, zone: tier, w: d.w, h: d.h });
				S.forceGilded = gilded;
				const fr = composite(id, (c) => G$SPR.DrawSlime.$artOrig.call(G$SPR, c, X, Y, s, 1.7, 1));
				S.forceGilded = false;
				add(A, id, fr, { kind: "slime", type, tier, gilded, hides: "face, shine, crown (king), sack/tail/branches", scales: "with squash and zone growth" });
			}
		}
	}
	for (let t = 1; t <= 3; t++) { const m = G$SPR.TierMark(t); if (m) add(A, "slime_mark_t" + t, plain(m.c), { kind: "mark", note: "zone tier mark above the slime" }); }
	const crown = G$SPR.CrownFor(28); add(A, "slime_king_crown", plain(crown.c), { kind: "part", note: "only drawn when the king has no art of its own" });
	const mim = G$SPR.MimicFor(24); add(A, "slime_mimic_lid", plain(mim.lid), { kind: "mimic" }); add(A, "slime_mimic_box", plain(mim.box), { kind: "mimic" });
	// MVP: body + face per biome palette; hat per biome is its own id.
	const keys = (G$BOSSART$s ?? G$BOSSART$cc()).KEYS;
	G$SPR.BakeHats();
	for (let b = 0; b < keys.length; b++) {
		const id = "slime_mvp_" + keys[b];
		const d = G$SPR.DEF("mvp");
		neutralTime(1.7);
		const s = newSlime({ type: "mvp", w: d.w, h: d.h, mvpBiome: b, mvpName: "MVP" });
		const restore = noop(G$SPR, ["DrawMvpAura"]);
		let fr = composite(id, (c) => G$SPR.DrawMvp.$artOrig.call(G$SPR, c, X, Y, s, 1.7, 1));
		restore();
		if (!fr) { const tmp = { v: null }; fr = plain(G$SPR.MvpBody(b, Math.round(d.w), Math.round(d.h), tmp).c); }
		add(A, id, fr, { kind: "mvp", biome: keys[b], hides: "face, hat" });
		const hat = S.HATS && S.HATS[b];
		if (hat) add(A, "slime_mvp_hat_" + keys[b], plain(hat.c), { kind: "part", note: "only drawn when the MVP has no art" });
	}
	// Events.
	ArtHooks.tagEvents();
	for (const [id, img] of ArtHooks.byId) if (/^event_(thief|slimelet|cart)/.test(id)) add(A, id, plain(img), { kind: "event", facing: id.startsWith("event_thief") ? "right (mirrored for left)" : "" });
	G$SPR.BakeToughExtras();
	for (const type of ["outlaw", "runner"]) {
		neutralTime(1.7);
		const d = G$SPR.DEF(type);
		const s = newSlime({ type, w: d.w, h: d.h });
		const fr = composite("slime_" + type, (c) => G$SPR.DrawTough(c, X, Y, s, 1.7, 1));
		add(A, "slime_" + type, fr, { kind: "event", hides: "gear / sack, face" });
	}
	G$SPR.DrawLuckyAt(G$E.MakeCanvas(4, 4).Ctx(), 0, 0, 0, 0, 0, 0);
	add(A, "event_lucky_body", plain(S.luckyBodyX.c), { kind: "event" });
	add(A, "event_lucky_lid", plain(S.luckyLidX.c), { kind: "event", note: "lifted 4 px per open step by code" });
	return A;
}

// ---------------------------------------------------------------- bosses
function bosses() {
	const A = new AtlasOut("bosses", { note: "Bosses (one per map) with face moods, guards and bugs. Bottom-centre anchor." });
	const keys = (G$BOSSART$s ?? G$BOSSART$cc()).KEYS;
	const G = G$GAME$s ?? G$GAME$cc();
	const moodSaved = G$BOSSART.Mood;
	for (let k = 0; k < keys.length; k++) {
		const bd = (G$DATA$s ?? G$DATA$cc()).bosses.get(keys[k]);
		ArtHooks.MOODS.forEach((mood, m) => {
			neutralTime(0);
			const s = newSlime({ type: "boss", bossDef: bd, w: bd.w, h: bd.h, r: bd.r, id: 0, lookY: 0.4, hp: m === 4 ? 0.45 : m === 5 ? 0.2 : 1, maxHp: 1, bossSleep: m === 1 });
			G$BOSSART.Mood = (...a) => { moodSaved.apply(G$BOSSART, a); return m; };
			const id = "boss_" + keys[k] + (m ? "_" + mood : "");
			const fr = composite("boss_" + keys[k], (c) => G$BOSSART.Draw.$artOrig.call(G$BOSSART, c, s, X, Y + 20, 0), { w: 260, h: 240 });
			G$BOSSART.Mood = moodSaved;
			add(A, id, fr, { kind: "boss", boss: bd.name, mood: mood, optional: m > 0, hides: "face, details, decals, accessories, night shading", scales: "with squash" });
		});
		// Guard and bug bodies of this boss's fight (colours follow the boss).
		G.stage = 2 * k + 1;
		G.boss = newSlime({ type: "boss", bossDef: bd, w: bd.w, h: bd.h });
		for (const d of [G.guardCols, G.bugCols]) if (d && d.clear) d.clear();
		const C = G$GAME.GuardCols();
		const gb = G$GAME.PartBody(1, k, C, 22, 17);
		add(A, "guard_" + keys[k], plain(gb.c), { kind: "guard", note: "visor, eyes, horns and role badge stay code-drawn on top" });
		const bug = G$GAME.PartBody(2, k, G$GAME.BugCols ? G$GAME.BugCols() : C, 9, 7);
		add(A, "bug_" + keys[k], plain(bug.c), { kind: "bug", note: "eyes stay code-drawn on top" });
		G.boss = null;
	}
	return A;
}

// ---------------------------------------------------------------- loot
function loot() {
	const A = new AtlasOut("loot", { note: "World pickups and the treasure chest. Bottom-centre anchor." });
	ArtHooks.tagCoins(); ArtHooks.tagBags();
	for (const [id, img] of ArtHooks.byId) if (/^loot_/.test(id)) add(A, id, plain(img), { kind: "loot" });
	for (let t = 0; t < 4; t++) for (let s = 0; s < 3; s++) {
		const img = G$GAME.ChestImg(32, s, t);
		add(A, img.$art_t.id, plain(img), { kind: "chest", note: "drawn at widths 16-46 by gold inside; art scales with the width (template = 32 wide)" });
	}
	A.anim("loot_coin", 5.6, true, "4 spin frames, a turn per 0.71 s");
	return A;
}

// ---------------------------------------------------------------- map per biome
const BIOMES = ArtTerrain.BIOMES;
const MAP_OF = { meadow: 0, forest: 1, snow: 2, desert: 3, swamp: 4, coast: 5, volcano: 6, crystal: 7, ruins: 8, sky: 9 };
function buildMap(b, seed) {
	const key = BIOMES[b];
	const stage = 2 * MAP_OF[key] + 1;
	G$WORLD.SetBiome(G$WORLD.LookOf(key));
	G$WORLD.SetSize(1);
	(G$GAME$s ?? G$GAME$cc()).stage = stage;
	G$WORLD.InitStageMap(seed, stage);
	return G$WORLD$s ?? G$WORLD$cc();
}
function mapAtlas(b) {
	const key = BIOMES[b];
	const A = new AtlasOut("map_" + key, { note: "Map of " + key + ": tiling ground textures (tile_*) and props. Props: foot anchor." });
	// Props: union over 3 seeds; ids whose Img differs between seeds (random set pieces) are left out.
	const seen = new Map();
	for (const seed of [1234567, 7654321, 2468013]) {
		const W = buildMap(b, seed);
		const ids = new Map();
		for (const p of W.BIG) {
			const imgs = p.k === 1 ? [p.T.trunk, p.T.can, p.T.shd] : [p.S && p.S.c];
			for (const img of imgs) if (img && img.$art_t) ids.set(img.$art_t.id, img);
		}
		(W.PT && W.PT.camp && W.PT.camp.banner || []).forEach((S) => S && S.c && S.c.$art_t && ids.set(S.c.$art_t.id, S.c));
		(W.FLAMES || []).forEach((img) => img && img.$art_t && ids.set(img.$art_t.id, img));
		for (const [id, img] of ids) { const e = seen.get(id) || { img, n: 0 }; e.n++; seen.set(id, e); }
	}
	let skipped = 0;
	for (const [id, e] of [...seen].sort()) {
		if (id.includes("_misc_") && e.n < 3) { skipped++; continue; }
		if (id.includes("_lair_")) { const t = e.img.$art_t; e.img.$art_t = Object.assign({}, t, { tw: e.img.width, th: e.img.height }); }
		const t = e.img.$art_t;
		const part = id.endsWith("_trunk") ? "trunk" : id.endsWith("_canopy") ? "canopy (sways; a see-through copy is drawn when something stands behind)" : id.endsWith("_shadow") ? "shadow (optional; drawn in the shadow pass)" : "";
		add(A, id, plain(e.img), { kind: "prop", part, biomeFree: t.fallback || null });
	}
	A.anim("prop_" + key + "_camp_flame", 9, true, "campfire flames");
	// Small props (tufts, flowers, reeds): the upright frame of each kind.
	const W = G$WORLD$s ?? G$WORLD$cc();
	const atl = G$WORLD.AtlLive;
	if (atl && atl.$art_atlas) {
		const done = new Set();
		const src = fromImg(atl);
		for (const [, m] of atl.$art_atlas.map) {
			if (done.has(m.id)) continue;
			done.add(m.id);
			const k = m.up;
			const r = src.crop({ x: W.FRsx[k], y: W.FRsy[k], w: W.FRw[k], h: W.FRh[k] });
			if (!r.bbox()) continue;
			A.add(m.id, r, W.FRox[k], W.FRoy[k], { kind: "small", tsize: [W.FRw[k], W.FRh[k]], size: [r.w, r.h], note: "grass/flower; the code leans it in the wind with " + (2 * m.half + 1) + " pre-leaned frames, art is drawn upright" });
		}
	}
	// Ground textures: one 64 x 64 tile per palette group with a real crop when the map has one.
	const groups = ArtTerrain.groups(b);
	const PACKED = W.PACKED || G$WORLD.Packed();
	const groupOf = new Map();
	for (const [g, idx] of groups) for (const i of idx) groupOf.set(PACKED[i], g);
	const count = new Map();
	const chunks = [];
	for (let ci = 0; ci < W.NCX * W.NCY; ci++) {
		const ground = G$WORLD.BakeChunk.$artOrig.call(G$WORLD, ci, { v: null }, false, false);
		const fin = G$WORLD.BakeChunk.$artOrig.call(G$WORLD, ci, { v: null }, true, false);
		const gm = new Array(ground.width * ground.height);
		for (let i = 0; i < ground.px.length; i++) { const g = groupOf.get(ground.px[i]) || "?"; gm[i] = g; count.set(g, (count.get(g) || 0) + 1); }
		chunks.push({ ci, w: ground.width, h: ground.height, gm, fin: fromImg(fin) });
	}
	const total = [...count.values()].reduce((a, b) => a + b, 0);
	const tiles = [];
	for (const [g, idx] of groups) {
		const n = count.get(g) || 0;
		const share = n / total;
		const core = !!ArtTerrain.CORE[g];
		if (!core && share < 0.002) continue;
		// Best 64x64 window: the most pixels of this group (stride 32).
		let best = null;
		for (const ch of chunks) for (let y = 0; y + 64 <= ch.h; y += 32) for (let x = 0; x + 64 <= ch.w; x += 32) {
			let k = 0;
			for (let j = 0; j < 64; j += 4) for (let i = 0; i < 64; i += 4) if (ch.gm[(y + j) * ch.w + x + i] === g) k++;
			if (!best || k > best.k) best = { k, ch, x, y };
		}
		let tile;
		if (best && best.k >= 200) tile = best.ch.fin.crop({ x: best.x, y: best.y, w: 64, h: 64 });
		else {
			// Synthetic: the group's tones in a dithered noise.
			tile = new RGBA(64, 64);
			for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
				const v = (Math.sin(x * 0.37 + y * 0.11) + Math.sin(y * 0.29 - x * 0.07) + 2) / 4;
				const p = PACKED[idx[Math.min(idx.length - 1, Math.floor(v * idx.length))]];
				const o = (y * 64 + x) * 4;
				tile.d[o] = p & 255; tile.d[o + 1] = (p >>> 8) & 255; tile.d[o + 2] = (p >>> 16) & 255; tile.d[o + 3] = 255;
			}
		}
		const id = ArtTerrain.tileId(b, g);
		A.add(id, tile, 0, 0, { kind: "tile", group: g, core, share: +(share * 100).toFixed(2), tsize: [64, 64], size: [64, 64], note: (core ? ArtTerrain.CORE[g] + " texture" : "biome group '" + g + "'") + ", tiles seamlessly every 64 world px (any size works: the period is the frame size / scale)" });
		tiles.push(g);
	}
	// Map preview (1/4 scale) so the owner sees the shapes the tiles fill.
	const pw = Math.ceil(W.WW / 4), ph = Math.ceil(W.WH / 4);
	const prev = new RGBA(pw, ph);
	for (const ch of chunks) {
		const cx = (ch.ci % W.NCX) * 64, cy = ((ch.ci / W.NCX) | 0) * 64;
		for (let y = 0; y < ch.h; y += 4) for (let x = 0; x < ch.w; x += 4) {
			const s = (y * ch.w + x) * 4, t = ((cy + y / 4) * pw + cx + x / 4) * 4;
			prev.d[t] = ch.fin.d[s]; prev.d[t + 1] = ch.fin.d[s + 1]; prev.d[t + 2] = ch.fin.d[s + 2]; prev.d[t + 3] = 255;
		}
	}
	fs.mkdirSync(OUT, { recursive: true });
	fs.writeFileSync(path.join(OUT, "map_" + key + ".layout.png"), prev.png());
	log(`map_${key}: ${seen.size - skipped} props (${skipped} random set pieces left out), ${tiles.length} tile groups: ${tiles.join(" ")}`);
	return A;
}

// ---------------------------------------------------------------- main
const jobs = { heroes, monsters, bosses, loot };
for (let b = 0; b < BIOMES.length; b++) jobs["map_" + BIOMES[b]] = () => mapAtlas(b);
const index = fs.existsSync(path.join(OUT, "ids.json")) ? JSON.parse(fs.readFileSync(path.join(OUT, "ids.json"), "utf8")) : {};
for (const [name, job] of Object.entries(jobs)) {
	if (only && name !== only) continue;
	const t0 = Date.now();
	const A = job();
	const r = A.write(OUT);
	index[name] = A.frames.map((f) => f.id).sort();
	log(`${name}: ${r.frames} frames, ${r.W}x${r.H} (${Date.now() - t0} ms)`);
}
fs.writeFileSync(path.join(OUT, "ids.json"), JSON.stringify(index, null, 1));
if (errors.length) { console.log("ERRORS (" + errors.length + "):\n  " + errors.join("\n  ")); process.exitCode = 1; }
