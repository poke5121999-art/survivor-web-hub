// Owner-art override test (js/art.js, js/art-hooks.js, js/art-terrain.js; ART-SPEC.md).
// Loads an atlas set (default: the throwaway test set art/test/packs1x, every template id), plays funded runs
// with the boss fight on a few stages through emulated input, and fails if:
//   - any id with an atlas frame was drawn by code (ArtOv.violations: the hook fell back to code while a frame
//     existed, or an untagged copy of a sprite with a frame reached the screen),
//   - a family never went through the atlas (heroes, slimes, the stage boss, loot, chest, props, small props,
//     terrain tiles),
//   - the guard does not fire: a sprite stripped of its tag on purpose must be reported (self-check).
// Usage: node test/node/art-override.mjs [packsDir=art/test/packs1x] [stages=1,9]
import fs from "node:fs";
import path from "node:path";
import { loadGame } from "./load.mjs";

const dir = process.argv[2] || "art/test/packs1x";
const stages = (process.argv[3] || "1,9").split(",").map(Number);
const g = loadGame();
const E = (s) => g.eval(s);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");

// Hooks and audit before boot: sprites baked at boot get tagged.
E("ArtHooks.audit = true; ArtHooks.install()");
const index = JSON.parse(fs.readFileSync(path.join(root, dir, "index.json"), "utf8"));
let frames = 0;
for (const a of index.atlases) {
	const json = JSON.parse(fs.readFileSync(path.join(root, dir, a.json), "utf8"));
	globalThis.__artJson = json;
	frames += E(`ArtOv.addAtlas(${JSON.stringify(a.name)}, __artJson, null, {})`);
}
console.log(`loaded ${frames} frames from ${index.atlases.length} atlases (${dir})`);
E("Unity.headlessMouse = true; Host.boot()");

const frame = () => E("Host.frame(1/60)");
const mouse = (x, y) => E(`Unity.mouseMove(${x * 2}, ${y * 2})`);
const held = {};
const setKeys = (want) => {
	for (const k of ["KeyW", "KeyA", "KeyS", "KeyD"]) {
		const on = want.has(k);
		if (on !== !!held[k]) { E(`Unity.domKey("${k}", ${on})`); held[k] = on; }
	}
};
const tap = (code) => { E(`Unity.domKey("${code}", true)`); frame(); E(`Unity.domKey("${code}", false)`); };
const click = (x, y) => { mouse(x, y); E("Unity.mouseButton(0, true)"); frame(); E("Unity.mouseButton(0, false)"); };

let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${info ? ": " + info : ""}`); };
const bossKeys = [];
for (const s of stages) {
	E(`(() => { const S = G$s.SAVE; S.stageMax = Math.max(S.stageMax, ${s}); S.stage = ${s}; S.gold += 1e12; G.SaveGame(); G$TREE.Recalc(); })()`);
	E(`(() => { for (let pass = 0; pass < 8; pass++) for (const nd of G$TREE$cc().nodes) { try { if (G$TREE.CanAfford(nd.id)) G$TREE.Buy(nd.id); } catch (e) { } } })()`);
	E("G$GAME.StartRun()");
	bossKeys.push(E(`(() => { const b = G$GAME.BossOf(${s}); return b ? b.key : null; })()`));
	let f = 0;
	while (f < 60 * 150) {
		const st = E("G$GAME.state");
		if (st !== "run" && st !== "end") break;
		if (f % 90 === 45) tap("Enter");
		if (st === "run") {
			if (f % 50 === 0) click(250 + (f * 7) % 140, 140 + (f * 13) % 80);
			const nav = E(`(() => { const b = G$GAME.boss, c = G$E.cam; if (!b || b.dead || G$GAME.challenge) return null; return [b.x - (c.x + G$E.ViewWidth() / 2), b.y - (c.y + G$E.ViewHeight() / 2), G$GAME.ChallengeOffered()]; })()`);
			const want = new Set();
			if (nav) {
				if (nav[0] > 60) want.add("KeyD"); else if (nav[0] < -60) want.add("KeyA");
				if (nav[1] > 60) want.add("KeyS"); else if (nav[1] < -60) want.add("KeyW");
				if (nav[2] && f % 30 === 0) tap("Space");
			} else if (E("G$GAME.challenge")) {
				const b = E("(() => { const b = G$GAME.boss, c = G$E.cam; return b ? [b.x - c.x, b.y - c.y] : null; })()");
				if (b) mouse(Math.max(10, Math.min(630, b[0])), Math.max(10, Math.min(350, b[1])));
			}
			setKeys(want);
		}
		frame();
		f++;
	}
	setKeys(new Set());
	for (let i = 0; i < 600 && E("G$GAME.state") !== "tree"; i++) { if (i % 60 === 30) tap("Enter"); frame(); }
	console.log(`stage ${s}: ${(f / 60).toFixed(0)} s played, state ${E("G$GAME.state")}`);
}

const rep = E("ArtOv.report()");
const art = Object.keys(rep.drawnArt);
const has = (re) => art.filter((k) => re.test(k));
check("no id drawn by code while its frame exists", Object.keys(rep.violations).length === 0, JSON.stringify(rep.violations).slice(0, 400));
check("heroes from the atlas", has(/^hero_/).length >= 2, has(/^hero_/).join(" "));
check("slimes from the atlas", has(/^slime_/).length >= 2, has(/^slime_/).slice(0, 12).join(" "));
for (const k of bossKeys) check(`boss ${k} from the atlas`, has(new RegExp("^boss_" + k + "$")).length === 1);
check("loot from the atlas", has(/^loot_/).length >= 2, has(/^loot_/).join(" "));
check("chest from the atlas", has(/^chest_/).length >= 1, has(/^chest_/).join(" "));
check("props from the atlas", has(/^prop_/).length >= 20, has(/^prop_/).length + " ids");
check("small props from the atlas", has(/^small_/).length >= 3, has(/^small_/).length + " ids");
check("terrain tiles", has(/^tile_/).length >= 3 && E("Gfx.terrainQuads || 0") > 0, has(/^tile_/).join(" ") + ", " + E("Gfx.terrainQuads || 0") + " terrain quads");
const errs = E("Host.errors.filter(e => !e.includes('CARDSPANEL') && !e.includes('sfx.unlock'))");
check("no runtime errors", errs.length === 0, errs.slice(0, 2).join(" | "));
const codeDrawn = Object.keys(rep.drawnCode).filter((k) => !E(`ArtOv.has(${JSON.stringify(k)})`));
console.log(`atlas ids drawn: ${art.length}; code ids drawn (no frame in this set): ${codeDrawn.length}${codeDrawn.length ? " e.g. " + codeDrawn.slice(0, 8).join(" ") : ""}`);

// Self-check: put an untagged copy of a coin frame in the game's coin table (what a missed cache would look
// like) and draw that coin. The audit must report it.
E(`(() => {
	ArtOv.violations.clear();
	const C = (G$SPR$s ?? G$SPR$cc()).COIN;
	const src = C.spin[1], cp = G$E.MakeCanvas(src.width, src.height);
	cp.px.set(src.px);
	C.spin[1] = cp;
	const d = new Drop(); d.kind = "coin"; d.spin = 0.3; d.state = "ground"; d.x = 100; d.y = 100; d.z = 0;
	G$SPR.DrawCoin(G$E$s.ctx, 100, 100, d, 0);
	C.spin[1] = src;
})()`);
const v2 = E("Object.fromEntries(ArtOv.violations)");
check("guard fires on an untagged sprite copy (self-check)", Object.keys(v2).some((k) => k.includes("loot_coin")), JSON.stringify(v2));

console.log(failed ? `FAIL art-override (${failed})` : "PASS art-override");
process.exitCode = failed ? 1 : 0;
