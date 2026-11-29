"use strict";
// Owner art override (ART-SPEC.md). The game draws every sprite with code; when an atlas frame with the
// sprite's id is loaded, the hooks in js/art-hooks.js draw that frame instead and skip the code drawing.
// A missing frame (or no atlas at all) leaves the code drawing in place, so art can arrive piece by piece.
//
// Atlases: art/packs/index.json lists TexturePacker "JSON Hash" atlases ({ frames, meta }) with one PNG
// each. meta.scale = atlas pixels per logical (640 x 360) pixel. One GL texture per atlas, so consecutive
// frames from the same atlas batch into one draw (Gfx.Quad merges quads that share a texture).
//
// Frame placement. Every id has a code anchor: the logical point the code sprite hangs from (feet for
// characters and props, centre for pickups; ART-SPEC.md lists it per id). A frame's pivot (normalized in its
// sourceSize, TexturePacker "pivot") lands on that anchor; the frame covers sourceSize / meta.scale logical
// pixels. So art may be larger than the code sprite, and its detail survives when Gfx.RS > 1.
const ArtOv = {
	frames: new Map(),      // id -> frame
	atlases: [],            // { name, scale, tex, texW, w, h, frames: n }
	anims: new Map(),       // base id -> { n, fps, loop }
	maxScale: 1,
	enabled: true,
	// Counters for tests: ids drawn from an atlas, ids the code drew while a frame existed (must stay 0),
	// ids the hooks asked for (with or without a frame).
	drawnArt: new Map(),
	drawnCode: new Map(),
	asked: new Map(),
	violations: new Map(),
	_logged: new Set(),

	has(id) { return ArtOv.enabled && ArtOv.frames.has(id); },
	get(id) { return ArtOv.enabled ? ArtOv.frames.get(id) : undefined; },

	// Count a request for `id`; returns the frame or undefined.
	ask(id) {
		ArtOv.asked.set(id, (ArtOv.asked.get(id) || 0) + 1);
		return ArtOv.get(id);
	},

	// The code drew `id` itself. If a frame exists this is a hook bug: record it (the test fails on it).
	code(id) {
		ArtOv.drawnCode.set(id, (ArtOv.drawnCode.get(id) || 0) + 1);
		if (ArtOv.has(id)) ArtOv.violations.set(id, (ArtOv.violations.get(id) || 0) + 1);
	},

	logOnce(key, msg) {
		if (ArtOv._logged.has(key)) return;
		ArtOv._logged.add(key);
		console.warn("[art] " + msg);
	},

	// Picks the frame of an animation: ids `${base}_${i}`. Frame count and fps come from the atlas meta
	// (meta.anims[base]) or from the frames present; `fps` is the default. Returns the frame id or null.
	animId(base, t, fps, loop = true) {
		let a = ArtOv.anims.get(base);
		if (a === undefined) {
			let n = 0;
			while (ArtOv.frames.has(base + "_" + n)) n++;
			a = n ? { n, fps: 0, loop: true } : null;
			ArtOv.anims.set(base, a);
		}
		if (!a || !ArtOv.enabled) return null;
		const f = a.fps || fps || 8;
		let i = Math.floor(Math.max(0, t) * f);
		i = (a.loop && loop) ? i % a.n : Math.min(i, a.n - 1);
		return base + "_" + i;
	},

	// Draws frame `id` with its pivot at logical (x, y) in ctx space.
	// o.flip mirrors around the anchor, o.kx/o.ky scale the frame (code squash and stretch), o.white (0..1)
	// overlays the white silhouette (hit flash), o.alpha multiplies ctx.globalAlpha.
	draw(ctx, id, x, y, o) {
		const f = ArtOv.frames.get(id);
		if (!f) return false;
		const kx = (o && o.kx) || 1, ky = (o && o.ky) || 1;
		const lw = f.sw / f.scale * kx, lh = f.sh / f.scale * ky;
		let dx = x - f.px * lw, dy = y - f.py * lh;
		const ox = f.ox / f.scale * kx, oy = f.oy / f.scale * ky;
		const dw = f.w / f.scale * kx, dh = f.h / f.scale * ky;
		const flip = !!(o && o.flip);
		const a0 = ctx.globalAlpha;
		if (o && o.alpha !== undefined) ctx.globalAlpha = a0 * o.alpha;
		// Mirroring goes through the transform: DrawImageRawRect folds negative sizes back to positive.
		if (flip) { ctx.Save(); ctx.Translate(2 * x, 0); ctx.Scale(-1, 1); }
		ArtOv._blit(ctx, f.img, f, dx + ox, dy + oy, dw, dh);
		const white = o && o.white || 0;
		if (white > 0 && f.imgW) {
			const a1 = ctx.globalAlpha;
			ctx.globalAlpha = a1 * Math.min(1, white);
			ArtOv._blit(ctx, f.imgW, f, dx + ox, dy + oy, dw, dh);
			ctx.globalAlpha = a1;
		}
		if (flip) ctx.Restore();
		ctx.globalAlpha = a0;
		ArtOv.drawnArt.set(id, (ArtOv.drawnArt.get(id) || 0) + 1);
		return true;
	},

	_blit(ctx, img, f, dx, dy, dw, dh) {
		ctx.DrawImageRawRect(img, f.x, f.y, f.w, f.h, dx, dy, dw, dh);
	},

	// Registers an atlas from its TexturePacker JSON Hash. `tex`/`texW` are GL textures (browser) or null
	// (node tests: frames exist, drawing goes to the null Gfx).
	addAtlas(name, json, tex, texW) {
		const meta = json.meta || {};
		const scale = Number(meta.scale) || 1;
		const size = meta.size || { w: tex ? tex.width : 1, h: tex ? tex.height : 1 };
		const img = { width: size.w, height: size.h, yuvId: null, $art: tex, hd: scale, smooth: false, repeat: false };
		const imgW = texW ? { width: size.w, height: size.h, yuvId: null, $art: texW, hd: scale } : null;
		let n = 0;
		for (const [id, fr] of Object.entries(json.frames || {})) {
			if (fr.rotated) { ArtOv.logOnce("rot:" + id, name + ": frame " + id + " is rotated; repack without rotation"); continue; }
			const r = fr.frame, ss = fr.spriteSourceSize || { x: 0, y: 0, w: r.w, h: r.h }, src = fr.sourceSize || { w: r.w, h: r.h };
			const pv = fr.pivot || { x: 0.5, y: 1 };
			ArtOv.frames.set(id, {
				id, atlas: name, img, imgW, scale,
				x: r.x, y: r.y, w: r.w, h: r.h,
				ox: ss.x, oy: ss.y, sw: src.w, sh: src.h,
				px: pv.x, py: pv.y,
				tsize: fr.spec && Array.isArray(fr.spec.tsize) ? fr.spec.tsize : null,
			});
			n++;
		}
		for (const [base, a] of Object.entries(meta.anims || {})) {
			let cnt = 0;
			while (ArtOv.frames.has(base + "_" + cnt)) cnt++;
			if (cnt) ArtOv.anims.set(base, { n: cnt, fps: Number(a.fps) || 0, loop: a.loop !== false });
		}
		ArtOv.anims.forEach((v, k) => { if (v === null) ArtOv.anims.delete(k); });
		ArtOv.maxScale = Math.max(ArtOv.maxScale, scale);
		ArtOv.atlases.push({ name, scale, tex, texW, w: size.w, h: size.h, frames: n });
		return n;
	},

	// Render scale for Gfx.RS: the largest atlas scale, but no more than the screen can show
	// (device pixels across the 640-wide frame), capped at 4. `?rs=N` in the URL forces it.
	renderScale(devicePxWidth) {
		let rs = 1;
		if (ArtOv.maxScale > 1) rs = Math.min(ArtOv.maxScale, Math.max(1, Math.ceil(devicePxWidth / 640 - 0.15)), 4);
		try {
			const q = new URLSearchParams(location.search).get("rs");
			if (q) rs = Math.max(1, Math.min(4, Math.round(Number(q)) || 1));
		} catch (e) { }
		return Math.round(rs);
	},

	resetCounters() {
		ArtOv.drawnArt.clear(); ArtOv.drawnCode.clear(); ArtOv.asked.clear(); ArtOv.violations.clear();
	},

	report() {
		const o = (m) => Object.fromEntries([...m.entries()].sort());
		return { atlases: ArtOv.atlases.map((a) => ({ name: a.name, scale: a.scale, frames: a.frames })), drawnArt: o(ArtOv.drawnArt), drawnCode: o(ArtOv.drawnCode), violations: o(ArtOv.violations) };
	},
};

// Browser side: decode PNGs into GL textures and route the pseudo images through Gfx.Ensure.
ArtOv.installGfx = function () {
	if (typeof Gfx === "undefined" || ArtOv._gfxInstalled) return;
	ArtOv._gfxInstalled = true;
	const ensure = Gfx.Ensure, ensureSmooth = Gfx.EnsureSmooth;
	const mine = (img, a, b, c, d) => {
		const t = img.$art;
		a.v = 0; b.v = 0; c.v = Math.fround(1 / img.width); d.v = Math.fround(1 / img.height);
		return t;
	};
	Gfx.Ensure = (img, a, b, c, d) => (img.$art !== undefined ? mine(img, a, b, c, d) : ensure(img, a, b, c, d));
	Gfx.EnsureSmooth = (img, a, b, c, d) => (img.$art !== undefined ? mine(img, a, b, c, d) : ensureSmooth(img, a, b, c, d));
};

// Uploads a decoded ImageBitmap (premultiplied) to a GL texture. Linear filtering for hi-res atlases
// (they are drawn smaller than their pixels whenever RS < scale), nearest for 1x pixel art.
ArtOv.upload = function (bmp, linear, name) {
	const gl = Gfx._gl;
	const t = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, t);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
	const f = linear ? gl.LINEAR : gl.NEAREST;
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	return { $gl: t, width: bmp.width, height: bmp.height, name: "Art " + name };
};

// Loads the atlases named in art/packs/index.json. Runs before Gfx.Init (so Gfx.RS can follow the art);
// textures are made later by finishGfx(). Never throws: missing or broken atlases are logged and skipped.
// `fetchBytes(url, size)` is the page loader's fetch (retry with backoff, gzip-safe size check).
ArtOv.load = async function (fetchBytes, rev) {
	ArtOv._pending = [];
	let index;
	// ?artpack=<folder under art/> loads another atlas set (proof and tests); default art/packs.
	let dir = "art/packs/";
	try { const q = new URLSearchParams(location.search).get("artpack"); if (q && /^[\w-]+(\/[\w-]+)*$/.test(q)) dir = "art/" + q + "/"; } catch (e) { }
	ArtOv.dir = dir;
	try {
		index = JSON.parse(new TextDecoder().decode(await fetchBytes(dir + "index.json?v=" + rev)));
	} catch (e) {
		console.info("[art] no owner atlases (" + dir + "index.json: " + (e && e.message || e) + ")");
		return 0;
	}
	const off = (() => { try { return new URLSearchParams(location.search).get("art") === "0"; } catch (e) { return false; } })();
	if (off) { console.info("[art] owner atlases disabled by ?art=0"); return 0; }
	const jobs = (index.atlases || []).map(async (a) => {
		try {
			const json = JSON.parse(new TextDecoder().decode(await fetchBytes(dir + a.json + "?v=" + rev, a.jsonBytes)));
			const png = await fetchBytes(dir + a.png + "?v=" + rev, a.pngBytes);
			const bmp = await createImageBitmap(new Blob([png], { type: "image/png" }), { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });
			// White silhouette for hit flashes: same alpha, rgb = alpha.
			const c = new OffscreenCanvas(bmp.width, bmp.height);
			const g = c.getContext("2d");
			g.drawImage(bmp, 0, 0);
			g.globalCompositeOperation = "source-in";
			g.fillStyle = "#fff";
			g.fillRect(0, 0, bmp.width, bmp.height);
			const bmpW = await createImageBitmap(c, { premultiplyAlpha: "premultiply" });
			const scale = Number(json.meta && json.meta.scale) || 1;
			ArtOv.maxScale = Math.max(ArtOv.maxScale, scale);
			ArtOv._pending.push({ name: a.name || a.json, json, bmp, bmpW });
		} catch (e) {
			console.warn("[art] atlas " + (a.name || a.json) + " skipped: " + (e && e.message || e));
		}
	});
	await Promise.all(jobs);
	return ArtOv._pending.length;
};

// After Gfx.Init: make the textures and register the frames.
ArtOv.finishGfx = function () {
	ArtOv.installGfx();
	let n = 0;
	for (const p of ArtOv._pending || []) {
		const scale = Number(p.json.meta && p.json.meta.scale) || 1;
		const filter = p.json.meta && p.json.meta.filter;
		const linear = filter ? filter === "linear" : scale > 1;
		const tex = ArtOv.upload(p.bmp, linear, p.name);
		const texW = ArtOv.upload(p.bmpW, linear, p.name + " white");
		n += ArtOv.addAtlas(p.name, p.json, tex, texW);
		p.bmp.close && p.bmp.close();
		p.bmpW.close && p.bmpW.close();
	}
	ArtOv._pending = null;
	if (n) console.info("[art] " + n + " frames from " + ArtOv.atlases.length + " atlases, render scale " + Gfx.RS);
	return n;
};
