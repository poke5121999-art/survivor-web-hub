// Shared helpers for the art tools: boot the game in node, draw code art into CPU images, write PNGs and
// TexturePacker JSON Hash atlases.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { loadGame } from "../../test/node/load.mjs";

export const ART = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ROOT = path.resolve(ART, "..");

export function boot() {
	const g = loadGame();
	const E = (s) => g.eval(s);
	E("Unity.headlessMouse = true; Host.boot()");
	return { g, E };
}

// ---- PNG ----
const CRC = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
	return t;
})();
function crc(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
	const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
	const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
	const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
	return Buffer.concat([len, td, c]);
}
export function encodePNG(w, h, rgba) {
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
	return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ---- RGBA images (straight alpha) ----
export class RGBA {
	constructor(w, h, data) { this.w = w; this.h = h; this.d = data || new Uint8Array(w * h * 4); }
	bbox() {
		let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
		for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[(y * this.w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
		return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
	}
	crop(r) {
		const o = new RGBA(r.w, r.h);
		for (let y = 0; y < r.h; y++) {
			const sy = r.y + y;
			if (sy < 0 || sy >= this.h) continue;
			for (let x = 0; x < r.w; x++) {
				const sx = r.x + x;
				if (sx < 0 || sx >= this.w) continue;
				const s = (sy * this.w + sx) * 4, t = (y * r.w + x) * 4;
				o.d[t] = this.d[s]; o.d[t + 1] = this.d[s + 1]; o.d[t + 2] = this.d[s + 2]; o.d[t + 3] = this.d[s + 3];
			}
		}
		return o;
	}
	blit(src, dx, dy) {
		for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
			const tx = dx + x, ty = dy + y;
			if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
			const s = (y * src.w + x) * 4, t = (ty * this.w + tx) * 4;
			if (!src.d[s + 3]) continue;
			this.d[t] = src.d[s]; this.d[t + 1] = src.d[s + 1]; this.d[t + 2] = src.d[s + 2]; this.d[t + 3] = src.d[s + 3];
		}
	}
	scaleNN(k) {
		const o = new RGBA(this.w * k, this.h * k);
		for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
			const s = (((y / k) | 0) * this.w + ((x / k) | 0)) * 4, t = (y * o.w + x) * 4;
			o.d[t] = this.d[s]; o.d[t + 1] = this.d[s + 1]; o.d[t + 2] = this.d[s + 2]; o.d[t + 3] = this.d[s + 3];
		}
		return o;
	}
	png() { return encodePNG(this.w, this.h, this.d); }
}

// An Img's pixels (premultiplied, 0xAABBGGRR) as straight RGBA.
export function fromImg(img) {
	const w = img.width, h = img.height, o = new RGBA(w, h);
	for (let i = 0; i < w * h; i++) {
		const v = img.px[i] >>> 0, a = v >>> 24;
		if (!a) continue;
		const k = 255 / a;
		o.d[i * 4] = Math.min(255, Math.round((v & 255) * k));
		o.d[i * 4 + 1] = Math.min(255, Math.round(((v >>> 8) & 255) * k));
		o.d[i * 4 + 2] = Math.min(255, Math.round(((v >>> 16) & 255) * k));
		o.d[i * 4 + 3] = a;
	}
	return o;
}

// ---- Atlas writer ----
// Collects frames { id, img: RGBA (template, 1 logical px = 1 px), ax, ay (anchor in img px), info } and
// writes art/templates/<name>.png (native), <name>.4x.png (nearest x4 drawing guide), <name>.json (JSON Hash
// with pivot = anchor, plus per-id spec fields under "spec") and <name>.4x.json (same frames at scale 4).
export class AtlasOut {
	constructor(name, opts = {}) { this.name = name; this.frames = []; this.anims = {}; this.opts = opts; }
	add(id, img, ax, ay, spec = {}) {
		if (this.frames.some((f) => f.id === id)) throw new Error(this.name + ": duplicate id " + id);
		if (!img || !img.w) throw new Error(this.name + ": empty frame " + id);
		this.frames.push({ id, img, ax, ay, spec });
	}
	anim(base, fps, loop = true, note = "") { this.anims[base] = { fps, loop, ...(note ? { note } : {}) }; }
	write(dir) {
		const PAD = 2;
		const fr = this.frames.slice().sort((a, b) => b.img.h - a.img.h || a.id.localeCompare(b.id));
		const area = fr.reduce((n, f) => n + (f.img.w + PAD) * (f.img.h + PAD), 0);
		let W = 64;
		while (W * W < area * 1.3 || W < Math.max(...fr.map((f) => f.img.w)) + 2 * PAD) W *= 2;
		let x = PAD, y = PAD, row = 0;
		for (const f of fr) {
			if (x + f.img.w + PAD > W) { x = PAD; y += row + PAD; row = 0; }
			f.x = x; f.y = y; x += f.img.w + PAD; row = Math.max(row, f.img.h);
		}
		let H = 64;
		while (H < y + row + PAD) H *= 2;
		const sheet = new RGBA(W, H);
		const frames = {};
		for (const f of this.frames) {
			sheet.blit(f.img, f.x, f.y);
			frames[f.id] = {
				frame: { x: f.x, y: f.y, w: f.img.w, h: f.img.h }, rotated: false, trimmed: false,
				spriteSourceSize: { x: 0, y: 0, w: f.img.w, h: f.img.h }, sourceSize: { w: f.img.w, h: f.img.h },
				pivot: { x: +(f.ax / f.img.w).toFixed(4), y: +(f.ay / f.img.h).toFixed(4) },
				spec: { anchor: [f.ax, f.ay], ...f.spec },
			};
		}
		const meta = { app: "chests-rain art/tools/export-templates.mjs", version: "1", image: this.name + ".png", format: "RGBA8888", size: { w: W, h: H }, scale: 1, anims: this.anims, note: this.opts.note || "" };
		fs.mkdirSync(dir, { recursive: true });
		fs.writeFileSync(path.join(dir, this.name + ".png"), sheet.png());
		fs.writeFileSync(path.join(dir, this.name + ".json"), JSON.stringify({ frames, meta }, null, 1));
		const big = sheet.scaleNN(4);
		fs.writeFileSync(path.join(dir, this.name + ".4x.png"), big.png());
		const f4 = {};
		for (const [k, v] of Object.entries(frames)) {
			const m = (r) => Object.fromEntries(Object.entries(r).map(([a, b]) => [a, b * 4]));
			f4[k] = { ...v, frame: m(v.frame), spriteSourceSize: m(v.spriteSourceSize), sourceSize: m(v.sourceSize) };
		}
		fs.writeFileSync(path.join(dir, this.name + ".4x.json"), JSON.stringify({ frames: f4, meta: { ...meta, image: this.name + ".4x.png", size: { w: W * 4, h: H * 4 }, scale: 4 } }, null, 1));
		return { frames: this.frames.length, W, H };
	}
}
