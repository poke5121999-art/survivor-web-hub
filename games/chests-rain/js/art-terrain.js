"use strict";
// Terrain art (ART-SPEC.md, "Map tiles"). The game bakes the ground of each 256 px chunk pixel by pixel:
// GroundPx(x, y) returns a palette index, and every index belongs to a named colour group of the biome
// palette (WORLD.P.Names: "ga3" = 4th grass tone of the meadow, "b5.wa2" = 3rd water tone of the coast...).
// That classification IS the map shape. The artist supplies one tiling texture per group
// (tile_<biome>_<material>), and the ground is drawn as: texture(world x, y) x the code tone's brightness
// relative to the group's middle tone. So paths, water, shores, nests, the lair and the map border keep
// exactly the code's shapes and shading, and need 4 textures per biome (ground, path, water, edge) plus
// optional ones for biome-specific groups. Pixels painted by DrawDetails (docks, boardwalk, decals, flat
// tufts) and groups without a texture keep the code colour.
//
// Drawing: a chunk keeps its code colour Img and gets a material map (RGBA8: R = texture slot or 255,
// G = brightness x 128). Gfx.TerrainQuad samples the slot's texture at full atlas resolution, so 4x tiles
// stay sharp when Gfx.RS > 1.
const ArtTerrain = {
	BIOMES: ["meadow", "snow", "desert", "forest", "swamp", "coast", "volcano", "crystal", "ruins", "sky"],
	CORE: { ga: "ground", da: "path", wa: "water", fl: "edge" },
	MAX_SLOTS: 16,
	_biomes: new Map(),   // biome index -> { key, groups, slotOf: Int16Array(palette idx -> slot), shade: Uint8Array, slots: [{id, frame}] }
	_active: new Map(),   // biome index -> bool (any tile frame)
	stats: { chunks: 0, ms: 0 },

	// Palette groups of a biome: { group name -> [palette indices] } (index = WORLD.PACKED index, 1-based).
	groups(b) {
		const P = G$WORLD$P$s ?? G$WORLD$P$cc();
		const pre = b === 0 ? "" : "b" + b + ".";
		const out = new Map();
		P.Names.forEach((n, i) => {
			let g = null;
			if (b === 0) { if (/^(ga|da|wa|fl)\d+$/.test(n)) g = n.replace(/\d+$/, ""); }
			else if (n.startsWith(pre)) g = n.slice(pre.length).replace(/\d+$/, "");
			if (g == null) return;
			if (!out.has(g)) out.set(g, []);
			out.get(g).push(i + 1);
		});
		return out;
	},
	material(group) { return ArtTerrain.CORE[group] || group; },
	tileId(b, group) { return "tile_" + ArtTerrain.BIOMES[b] + "_" + ArtTerrain.material(group); },
	lum(packed) { return 0.2126 * (packed & 255) + 0.7152 * ((packed >>> 8) & 255) + 0.0722 * ((packed >>> 16) & 255); },

	// Slot table for biome b from the loaded frames. Returns null when the biome has no tile art.
	biome(b) {
		let B = ArtTerrain._biomes.get(b);
		if (B !== undefined) return B;
		B = null;
		const W = G$WORLD$s ?? G$WORLD$cc();
		const groups = ArtTerrain.groups(b);
		const slots = [];
		const PACKED = W.PACKED || G$WORLD.Packed();
		const slotOf = new Int16Array(PACKED.length).fill(-1);
		const shade = new Uint8Array(PACKED.length).fill(128);
		let atlas = null;
		for (const [g, idx] of groups) {
			const id = ArtTerrain.tileId(b, g);
			const f = ArtOv.get(id);
			if (!f) continue;
			if (atlas && f.img !== atlas) { ArtOv.logOnce("tiles:" + b, id + ": all tile_" + ArtTerrain.BIOMES[b] + "_* frames must be in one atlas; skipped"); continue; }
			if (slots.length >= ArtTerrain.MAX_SLOTS) { ArtOv.logOnce("tilesmax:" + b, "more than " + ArtTerrain.MAX_SLOTS + " tile groups for " + ArtTerrain.BIOMES[b]); break; }
			atlas = f.img;
			const s = slots.length;
			slots.push({ id, f, group: g });
			const ref = ArtTerrain.lum(PACKED[idx[idx.length >> 1]]) || 1;
			for (const i of idx) {
				slotOf[i] = s;
				shade[i] = Math.max(0, Math.min(255, Math.round(128 * ArtTerrain.lum(PACKED[i]) / ref)));
			}
		}
		if (slots.length) B = { b, key: ArtTerrain.BIOMES[b], slots, slotOf, shade, atlas, packed: PACKED };
		ArtTerrain._biomes.set(b, B);
		return B;
	},
	current() {
		const W = G$WORLD$s ?? G$WORLD$cc();
		if (!ArtOv.enabled || !ArtOv.frames.size) return null;
		return ArtTerrain.biome(W.mapBiome | 0);
	},

	// Material map of a baked chunk. `ground` = chunk pixels before details, `final` = after details
	// (before Calm). Details are where they differ.
	buildMat(B, ground, final, w, h) {
		const W = G$WORLD$s ?? G$WORLD$cc();
		if (!B.rev) {
			// packed colour -> palette index; this biome's groups win collisions.
			B.rev = new Map();
			const P = B.packed;
			for (let i = 1; i < P.length; i++) if (!B.rev.has(P[i])) B.rev.set(P[i], i);
			for (let i = 1; i < P.length; i++) if (B.slotOf[i] >= 0) B.rev.set(P[i], i);
		}
		void W;
		const m = new Uint8Array(w * h * 4);
		for (let i = 0; i < w * h; i++) {
			const k = i * 4;
			m[k + 3] = 255;
			if (final[i] !== ground[i]) { m[k] = 255; continue; }
			const idx = B.rev.get(ground[i]);
			const s = idx !== undefined ? B.slotOf[idx] : -1;
			if (s < 0) { m[k] = 255; continue; }
			m[k] = s;
			m[k + 1] = B.shade[idx];
		}
		return m;
	},

	install() {
		ArtHooks.wrap(G$WORLD, "BakeChunk", (orig, a) => {
			const [ci, err, details, worker] = a;
			const B = details ? ArtTerrain.current() : null;
			if (!B) return orig.apply(G$WORLD, a);
			const t0 = (typeof performance !== "undefined" ? performance.now() : Date.now());
			// Same steps as WORLD.BakeChunk, with a copy of the ground before the details are painted.
			const img = orig.call(G$WORLD, ci, err, false, worker);
			if (img == null) return null;
			const W = G$WORLD$s ?? G$WORLD$cc();
			const x0 = (ci % W.NCX) * 256, y0 = ((ci / W.NCX) | 0) * 256;
			const ground = img.px.slice();
			const c = img.Ctx();
			c.Save();
			c.Translate(-x0 | 0, -y0 | 0);
			try { G$WORLD.DrawDetails(c, x0, y0, img.width, img.height, worker); } catch (e) { err.v = e; }
			c.Restore();
			if (worker && W.chunkStop) return null;
			const mat = ArtTerrain.buildMat(B, ground, img.px, img.width, img.height);
			G$WORLD.CalmChunk(img);
			img.releaseCpuAfterUpload = true;
			img.$terrain = { mat, w: img.width, h: img.height, x0, y0, B, tex: null };
			img.$art_t = { id: "terrain", role: "terrain" };
			ArtTerrain.stats.chunks++;
			ArtTerrain.stats.ms += (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
			return img;
		});
	},

	// GpuCtx.DrawImageRawRect for a terrain chunk: emit a terrain quad in the same place.
	draw(ctx, orig, img, sx, sy, sw, sh, dx, dy, dw, dh) {
		const T = img.$terrain;
		if (!ArtOv.enabled) return false;
		if (!T || typeof Gfx.TerrainQuad !== "function") { ArtOv.code("terrain"); return false; }
		const B = T.B;
		const x0 = dx * ctx.ta + ctx.te, x1 = (dx + dw) * ctx.ta + ctx.te;
		const y0 = dy * ctx.td + ctx.tf, y1 = (dy + dh) * ctx.td + ctx.tf;
		const uOff = { v: 0 }, vOff = { v: 0 }, uS = { v: 0 }, vS = { v: 0 };
		const colTex = Gfx.Ensure(img, uOff, vOff, uS, vS);
		// Colour texel rect of the chunk (page offset in texels) and the sampled sub-rect.
		const col = [uOff.v / uS.v, vOff.v / vS.v];
		Gfx.TerrainQuad(ctx.target | 0, colTex, col, T, B, Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1),
			T.x0 + sx, T.y0 + sy, sw, sh, Math.min(1, ctx.PaintAlpha()));
		for (const s of B.slots) ArtOv.drawnArt.set(s.id, (ArtOv.drawnArt.get(s.id) || 0) + 1);
		return true;
	},
};
