// Frame time with and without owner art on the Xiaomi 17T profile (1378 x 634 CSS px landscape, DPR 2,
// touch). Configs: code art (?art=0, RS 1), test atlases at scale 1 (RS 1), test atlases at scale 4 (RS 4 on
// this screen). Each: a funded stage-1 run with heroes placed, then 8 s measured: CPU time inside Host.frame
// and the wall time between animation frames (headless Chromium renders GL in software, SwiftShader, so the
// wall time is dominated by fill rate and is far slower than a phone GPU; compare configs, not absolutes).
// Writes art/proof/PERF.md. Usage: node test/browser/art-perf.mjs
import fs from "node:fs";
import path from "node:path";
import { open, ready } from "./util.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const configs = [
	["code art (no atlases)", "?art=0"],
	["test atlases, scale 1", "?artpack=test/packs1x"],
	["test atlases, scale 4, RS pinned to 4", "?artpack=test/packs4x&rs=4"],
	["test atlases, scale 4, RS pinned to 1", "?artpack=test/packs4x&rs=1"],
	["test atlases, scale 4, adaptive RS", "?artpack=test/packs4x"],
];
const rows = [];
for (const [name, query] of configs.filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY))) {
	const { page, close } = await open(root, { width: 1378, height: 634, dpr: 2, mobile: true, query });
	try {
		await ready(page);
		await page.evaluate(() => {
			const S = G$s.SAVE; S.stage = 1; S.gold += 1e12; G.SaveGame(); G$TREE.Recalc();
			for (let pass = 0; pass < 8; pass++) for (const nd of G$TREE$cc().nodes) { try { if (G$TREE.CanAfford(nd.id)) G$TREE.Buy(nd.id); } catch (e) { } }
			G$TUTORIAL.enabled = false;
			G$GAME.StartRun();
		});
		for (let i = 0; i < 8; i++) {
			await page.evaluate((i) => { Unity.mouseMove(2 * (260 + (i * 37) % 140), 2 * (150 + (i * 23) % 80)); Unity.mouseButton(0, true); setTimeout(() => Unity.mouseButton(0, false), 60); }, i);
			await page.waitForTimeout(500);
		}
		await page.waitForTimeout(query.includes("rs=") || !query.includes("packs4x") ? 3000 : 30000);
		const r = await page.evaluate(() => new Promise((res) => {
			const f = Host.frame, cpu = [], wall = [];
			Host.frame = (dt) => { const t = performance.now(); f(dt); cpu.push(performance.now() - t); };
			let last = 0;
			const tick = (t) => { if (last) wall.push(t - last); last = t; if (wall.length < 2000) requestAnimationFrame(tick); };
			requestAnimationFrame(tick);
			setTimeout(() => {
				Host.frame = f;
				wall.length = Math.min(wall.length, 2000);
				const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
				const p95 = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length * 0.95)] : 0; };
				res({ rs: Gfx.RS, canvas: Gfx.canvas.width + "x" + Gfx.canvas.height, frames: cpu.length, cpuMed: med(cpu), cpuP95: p95(cpu), wallMed: med(wall), wallP95: p95(wall), atlasIds: ArtOv.drawnArt.size, errors: Host.errors.length });
			}, 8000);
		}));
		rows.push([name, r]);
		console.log(name, JSON.stringify(r));
	} finally { await close(); }
}
const f1 = (x) => x.toFixed(1);
let md = "# Frame time, Xiaomi 17T profile\n\n";
md += "Measured by `node test/browser/art-perf.mjs` (" + new Date().toISOString().slice(0, 10) + "): headless Chromium, 1378 x 634 CSS px, DPR 2, touch, ";
md += "SwiftShader (software GL on the Linux box's CPU), funded stage-1 run with heroes placed, 8 s per config.\n\n";
md += "| config | render scale | backbuffer | frames in 8 s | Host.frame CPU median / p95 (ms) | frame interval median / p95 (ms) | ids from atlas | errors |\n|---|---|---|---|---|---|---|---|\n";
for (const [n, r] of rows) md += `| ${n} | ${r.rs} | ${r.canvas} | ${r.frames} | ${f1(r.cpuMed)} / ${f1(r.cpuP95)} | ${f1(r.wallMed)} / ${f1(r.wallP95)} | ${r.atlasIds} | ${r.errors} |\n`;
md += "\nReading: the CPU column is the game's own work per frame (update + building draw batches; atlas frames add no CPU work beyond the code drawing they replace). ";
md += "The interval column includes rendering, which here runs in software: render scale 4 shades 16x the pixels of render scale 1, so on SwiftShader it is much slower. ";
md += "On the phone's GPU the same fill is 2560 x 1440 per pass (about the screen's own resolution); it has not been measured on the real device.\n";
fs.mkdirSync(path.join(root, "art/proof"), { recursive: true });
fs.writeFileSync(path.join(root, "art/proof/PERF.md"), md);
console.log(md);
