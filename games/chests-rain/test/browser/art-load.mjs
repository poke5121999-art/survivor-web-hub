// Owner atlases load like the asset packs: retried on 503/429, size checked against the index (the test host
// gzips JSON like GitHub Pages), optional. Session 1: every art file answers 503 first, one PNG 429 twice, one
// atlas PNG is gone (404): the game starts, the broken atlas is skipped with a log line, all others load.
// Session 2: no art/packs content at all (?artpack pointing nowhere): the game starts with code art.
import path from "node:path";
import { open, ready } from "./util.mjs";

const root = path.resolve(import.meta.dirname, "../..");
let failed = 0;
const check = (n, ok, info) => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${n}${info ? " " + info : ""}`); };

const seen = new Map();
const beforeGoto = (page) => page.route("**/art/test/packs1x/**", (route) => {
	const u = new URL(route.request().url()).pathname;
	const n = (seen.get(u) || 0) + 1;
	seen.set(u, n);
	if (u.endsWith("/loot.png")) return route.fulfill({ status: 404, body: "gone" });
	if (n === 1) return route.fulfill({ status: 503, body: "busy" });
	if (u.endsWith("/heroes.png") && n === 2) return route.fulfill({ status: 429, body: "slow down" });
	return route.continue();
});
{
	const { page, logs, close } = await open(root, { beforeGoto, query: "?artpack=test/packs1x" });
	try {
		await ready(page, 240000);
		const r = await page.evaluate(() => ({ atlases: ArtOv.atlases.map((a) => a.name), frames: ArtOv.frames.size, loot: ArtOv.has("loot_coin_0"), hero: ArtOv.has("hero_archer") }));
		check("game started with flaky art files", true);
		check("13 of 14 atlases loaded (loot.png missing)", r.atlases.length === 13 && !r.atlases.includes("loot"), JSON.stringify(r.atlases));
		check("frames of the loaded atlases present", r.hero && !r.loot, `(${r.frames} frames)`);
		check("skipped atlas is logged", logs.some((l) => l.includes("[art] atlas loot skipped")));
		const retried = [...seen.entries()].filter(([, n]) => n >= 2).length;
		check("art files were retried after 503", retried >= 14, `(${retried} files fetched more than once)`);
		check("no runtime errors", (await page.evaluate(() => Host.errors.length)) === 0);
	} finally { await close(); }
}
{
	const { page, logs, close } = await open(root, { query: "?artpack=test/none" });
	try {
		await ready(page, 240000);
		const r = await page.evaluate(() => ({ frames: ArtOv.frames.size, rs: Gfx.RS }));
		check("no atlases: game starts with code art at render scale 1", r.frames === 0 && r.rs === 1, JSON.stringify(r));
		check("no-atlas case logged once", logs.filter((l) => l.includes("[art] no owner atlases")).length === 1);
		check("no runtime errors", (await page.evaluate(() => Host.errors.length)) === 0);
	} finally { await close(); }
}
console.log(failed ? `FAIL art-load (${failed})` : "PASS art-load");
process.exitCode = failed ? 1 : 0;
