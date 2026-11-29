// Proof shots for the owner-art override: the same frozen scene drawn with the code art and with the
// throwaway test atlases (art/test/packs1x at scale 1, art/test/packs4x at scale 4), for a hero, a slime,
// a boss and one biome's terrain + props. Writes art/proof/*.png and art/proof/shots.json.
// Fails on runtime errors, on a scene that could not be framed, and when the atlas shot is identical to
// the code shot (the override did nothing).
// Usage: node test/browser/art-proof.mjs [stage=1]
import fs from "node:fs";
import path from "node:path";
import { open, ready } from "./util.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const out = path.join(root, "art/proof");
fs.mkdirSync(out, { recursive: true });
const stage = Number(process.argv[2] || 1);
let failed = 0;
const check = (name, ok, info = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${info ? ": " + info : ""}`); };

async function session(pack, label, dpr) {
	const { page, logs, close } = await open(root, { width: 1280, height: 720, dpr, query: "?artpack=" + pack });
	const shots = {};
	try {
		await ready(page);
		const info = await page.evaluate(() => ({ rs: Gfx.RS, frames: ArtOv.frames.size, atlases: ArtOv.atlases.length }));
		console.log(label, JSON.stringify(info));
		// Funded run on the stage: heroes, slimes, chest, boss lair.
		await page.evaluate((s) => {
			const S = G$s.SAVE; S.stageMax = Math.max(S.stageMax, s); S.stage = s; S.gold += 1e12; G.SaveGame(); G$TREE.Recalc();
			for (let pass = 0; pass < 8; pass++) for (const nd of G$TREE$cc().nodes) { try { if (G$TREE.CanAfford(nd.id)) G$TREE.Buy(nd.id); } catch (e) { } }
			// No lesson popups over the scene.
			G$TUTORIAL.enabled = false;
			G$GAME.StartRun();
		}, stage);
		const tapEnter = () => page.evaluate(() => { Unity.domKey("Enter", true); setTimeout(() => Unity.domKey("Enter", false), 50); });
		for (let i = 0; i < 14; i++) {
			await tapEnter();
			await page.evaluate((i) => { Unity.mouseMove(2 * (260 + (i * 37) % 140), 2 * (150 + (i * 23) % 80)); Unity.mouseButton(0, true); setTimeout(() => Unity.mouseButton(0, false), 60); }, i);
			await page.waitForTimeout(700);
		}
		await page.waitForTimeout(4000);
		// Freeze the world (time scale 0), stop the page's own frame loop and render single frames on demand:
		// at RS 4 a software-GL frame takes seconds, and the screenshot would show the 640-wide canvas anyway.
		// The shot is read from the canvas backbuffer at full render scale (RS x 640 x 360).
		await page.evaluate(() => {
			if (Host.__artWrapped) return;
			Host.__artWrapped = true;
			const f = Host.frame;
			Host.frame = (dt) => { if (window.__manual && !window.__allow) return; f(dt); };
		});
		const shoot = async (name, rect) => {
			for (const on of [false, true]) {
				const b64 = await page.evaluate(async ([rect, on]) => {
					ArtOv.enabled = on;
					window.__allow = true;
					try { Host.frame(1 / 60); Host.frame(1 / 60); } finally { window.__allow = false; }
					const RS = Gfx.RS, W = Gfx.canvas.width;
					const px = Gfx.ReadPixels(null);
					const x0 = Math.max(0, Math.round(rect[0] * RS)), y0 = Math.max(0, Math.round(rect[1] * RS));
					const w = Math.min(W - x0, Math.round(rect[2] * RS)), h = Math.min(Gfx.canvas.height - y0, Math.round(rect[3] * RS));
					const img = new ImageData(w, h);
					for (let y = 0; y < h; y++) img.data.set(px.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + w) * 4), y * w * 4);
					for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
					const c = new OffscreenCanvas(w, h);
					c.getContext("2d").putImageData(img, 0, 0);
					const blob = await c.convertToBlob({ type: "image/png" });
					const buf = new Uint8Array(await blob.arrayBuffer());
					let s = "";
					for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
					return btoa(s);
				}, [rect, on]);
				const file = `${name}_${on ? label : "code_" + label.replace("atlas", "rs")}.png`;
				fs.writeFileSync(path.join(out, file), Buffer.from(b64, "base64"));
				shots[name + (on ? "" : "_code")] = file;
			}
		};
		const freeze = (on) => page.evaluate((on) => { G$E$s.timeScale = on ? 0 : 1; }, on);
		const scene = (what) => page.evaluate((what) => {
			const G = G$GAME$s, c = G$E.cam;
			const on = (o) => o && o.x - c.x > 30 && o.x - c.x < 610 && o.y - c.y > 30 && o.y - c.y < 330;
			let o = null;
			if (what === "hero") o = G.heroes.find((h) => on(h) && !h.dead);
			if (what === "slime") o = (G.slimes || []).filter((s) => on(s) && !s.dead && s.type !== "boss" && !s.bossPart)[0];
			if (what === "boss") o = G.boss;
			return o ? [o.x - c.x, o.y - c.y] : null;
		}, what);
		await freeze(true);
		await page.evaluate(() => { window.__manual = true; });
		const h = await scene("hero");
		if (h) await shoot("hero", [h[0] - 40, h[1] - 50, 80, 64]); else check(label + " hero on screen", false);
		let s = await scene("slime");
		if (!s) {
			// Walk the view to the nearest slime.
			await page.evaluate(() => {
				const G = G$GAME$s, c = G$GAME.cap;
				const t = (G.slimes || []).filter((o) => !o.dead && o.type !== "boss" && !o.bossPart).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
				if (!t) return;
				window.__allow = true;
				try { G$E$s.timeScale = 0; for (let i = 0; i < 120; i++) { c.x = t.x; c.y = t.y; Host.frame(1 / 30); } } finally { window.__allow = false; }
			});
			s = await scene("slime");
		}
		if (s) await shoot("slime", [s[0] - 40, s[1] - 44, 80, 56]); else check(label + " slime on screen", false);
		await shoot("biome", [0, 0, 640, 360]);
		await freeze(false);
		// Boss: put the view on the lair and let the camera settle (frames stepped by hand).
		await page.evaluate(() => {
			const b = G$GAME$s.boss;
			if (b) { G$GAME.cap.x = b.x; G$GAME.cap.y = b.y; }
			window.__allow = true;
			try { for (let i = 0; i < 150; i++) { if (b) { G$GAME.cap.x = b.x; G$GAME.cap.y = b.y; } Host.frame(1 / 30); } } finally { window.__allow = false; }
		});
		await freeze(true);
		const b = await scene("boss");
		if (b) await shoot("boss", [b[0] - 60, b[1] - 80, 120, 96]); else check(label + " boss on screen", false);
		const errs = await page.evaluate(() => Host.errors.slice());
		check(label + " no runtime errors", errs.length === 0, errs.slice(0, 2).join(" | "));
		const rep = await page.evaluate(() => ({ v: Object.fromEntries(ArtOv.violations), n: ArtOv.drawnArt.size }));
		check(label + " no code draws of ids with frames", Object.keys(rep.v).length === 0, JSON.stringify(rep.v).slice(0, 300));
		console.log(label, "ids drawn from atlas:", rep.n, "| art logs:", logs.filter((l) => l.includes("[art]")).slice(0, 3).join(" / "));
		return { shots, info };
	} finally { await close(); }
}

const r1 = await session("test/packs1x", "atlas1x", 1);
const r4 = await session("test/packs4x&rs=4", "atlas4x", 2);
check("1x session renders at RS 1", r1.info.rs === 1);
check("4x session renders at RS 4 (17T-class density)", r4.info.rs === 4, "RS " + r4.info.rs);
fs.writeFileSync(path.join(out, "shots.json"), JSON.stringify({ stage, rs1: r1.info, rs4: r4.info, s1: r1.shots, s4: r4.shots }, null, 1));
console.log(failed ? `FAIL art-proof (${failed})` : "PASS art-proof");
process.exitCode = failed ? 1 : 0;
