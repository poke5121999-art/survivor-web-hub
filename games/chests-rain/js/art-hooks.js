"use strict";
// Routes the game's sprite drawing through owner atlases (js/art.js, ART-SPEC.md).
//
// How it works. The code bakes every sprite into an Img once (letter grids, procedural bodies). At bake
// time these hooks TAG each Img with a stable id (img.$art_t). Every draw of an Img ends in
// GpuCtx.DrawImageRawRect; for a tagged Img whose id has an atlas frame, that call draws the frame instead,
// placed by the tag's anchor (feet / bottom centre) and scaled by the Img's size relative to the template
// (slime and boss bodies are baked per squash size). Everything around it (positions, bob, squash, spawn
// clipping, flips, flashes, alpha) is still the game's own code.
//
// Parts the artist draws INTO the frame (a hero's bow, a slime's face, a boss's face and details) are code
// primitives, not Imgs. An entity draw runs inside a scope; when the entity has art ("over"), those part
// functions are skipped. ART-SPEC.md lists, per family, what is hidden and what stays code.
//
// Tag: { id, role: "body" | "white" | "part", mirror, blink, tw, th (template Img size), ax, ay (anchor in
// template px), alpha }. "white": draw the frame's white silhouette (hit flash). "part": an Img that belongs
// to the entity art (crown on the king, night overlay of a boss): drawn by its own frame if one exists,
// hidden when the entity is "over", else code.
const ArtHooks = {
	installed: false,
	scopes: [],
	byId: new Map(),
	_missed: new Set(),
	// Audit (tests): every untagged Img drawn on screen is hashed; if its pixels equal a tagged sprite whose id
	// has a frame, the code drew that sprite past the hooks (a copy the tagging missed): a violation.
	audit: false,
	pxHash: new Map(),
	_prefix: new Map(),
	_none: [],

	// ---------- tags ----------
	tag(img, id, o) {
		if (img == null || img.$art_t !== undefined) return img;
		const t = { id, role: "body", mirror: false, blink: false, tw: img.width, th: img.height, ax: img.width / 2, ay: img.height, alpha: 1 };
		if (o) Object.assign(t, o);
		img.$art_t = t;
		// First right-facing, non-white, non-blink Img of each id (the template exporter draws it).
		if (t.role === "body" && !t.mirror && !t.blink && !ArtHooks.byId.has(id)) ArtHooks.byId.set(id, img);
		if (ArtHooks.audit && t.role === "body" && !t.mirror && img.px) ArtHooks.pxHash.set(ArtHooks.fullHash(img), id);
		return img;
	},
	// r/l/wr/wl set (Sprites) or arrays of poses (Frames, HeroArt). `names` names the poses of arrays.
	tagSet(set, base, names, o) {
		if (set == null) return;
		const one = (k, i, extra) => {
			const v = set[k];
			if (v == null) return;
			const img = Array.isArray(v) ? v[i] : (i === 0 ? v : null);
			if (img == null) return;
			const id = names ? base + "_" + names[i] : base;
			const ref = Array.isArray(set.r) ? set.r[i] : set.r;
			const size = ref ? { tw: ref.width, th: ref.height } : {};
			ArtHooks.tag(img, id, Object.assign({}, o, size, extra, o && o.anchor ? o.anchor(ref || img) : {}));
		};
		const n = Array.isArray(set.r) ? set.r.length : 1;
		for (let i = 0; i < n; i++) {
			one("r", i, {});
			one("l", i, { mirror: true });
			one("wr", i, { role: "white" });
			one("wl", i, { role: "white", mirror: true });
		}
	},

	// ---------- scopes ----------
	scope() { const s = ArtHooks.scopes; return s.length ? s[s.length - 1] : null; },
	over() { const s = ArtHooks.scope(); return !!(s && s.over); },
	// True if any frame id equals `p` or starts with `p_`.
	hasPrefix(p) {
		if (!ArtOv.frames.size) return false;
		let v = ArtHooks._prefix.get(p);
		if (v === undefined) {
			v = false;
			for (const id of ArtOv.frames.keys()) if (id === p || id.startsWith(p + "_")) { v = true; break; }
			ArtHooks._prefix.set(p, v);
		}
		return v;
	},
	// Runs fn inside a scope. The scope is popped even when fn throws.
	run(scope, fn) {
		ArtHooks.scopes.push(scope);
		try { return fn(); } finally { ArtHooks.scopes.pop(); }
	},
	// Replaces cls[name] with a wrapper. `wrap(orig, args)` returns the result.
	wrap(cls, name, wrap) {
		const orig = cls[name];
		if (typeof orig !== "function") { console.warn("[art] hook target missing: " + name); return; }
		cls[name] = function (...a) { return wrap(orig, a); };
		cls[name].$artOrig = orig;
	},
	// Skips cls[name] while the current scope is "over" (its art replaces what the function draws).
	hide(cls, name, ret) {
		ArtHooks.wrap(cls, name, (orig, a) => (ArtHooks.over() ? ret : orig.apply(cls, a)));
	},
	// Wraps a getter/baker: tags what it returns.
	after(cls, name, tagFn) {
		ArtHooks.wrap(cls, name, (orig, a) => {
			const r = orig.apply(cls, a);
			try { tagFn(r, a); } catch (e) { ArtOv.logOnce("tag:" + name, "tagging " + name + " failed: " + (e && e.message || e)); }
			return r;
		});
	},

	// ---------- frame lookup ----------
	_pick(name, t) {
		if (ArtOv.frames.has(name)) return name;
		return ArtOv.animId(name, t, 8);
	},
	// Returns { id, mirror } or null. Variant order: left-drawn (`_l`) for mirrored Imgs, scope states,
	// blink, then the plain id (a still frame or an animation `${id}_0..n`).
	resolve(tag, sc) {
		let base = tag.id;
		if (sc && sc.remap) base = sc.remap(base) || base;
		const t = sc && sc.t !== undefined ? sc.t : (typeof G$E$s !== "undefined" && G$E$s ? G$E$s.time : 0);
		const names = [];
		if (sc && sc.states) for (const s of sc.states) names.push(base + "_" + s);
		if (tag.blink) names.push(base + "_blink");
		names.push(base);
		for (const n of names) {
			if (tag.mirror) { const l = ArtHooks._pick(n + "_l", t); if (l) return { id: l, mirror: false, base }; }
			const p = ArtHooks._pick(n, t);
			if (p) return { id: p, mirror: tag.mirror, base };
		}
		return { id: null, base };
	},

	// GpuCtx.DrawImageRawRect for tagged Imgs. Returns true if handled (frame drawn or hidden).
	draw(ctx, orig, img, tag, sx, sy, sw, sh, dx, dy, dw, dh) {
		const sc = ArtHooks.scope();
		if (tag.role === "part" && sc && sc.over && sc.hideParts !== false) return true;
		if (!ArtOv.enabled || !ArtOv.frames.size) return false;
		const r = ArtHooks.resolve(tag, sc);
		if (!r.id) {
			ArtOv.code(r.base);
			if (!ArtHooks._missed.has(r.base)) { ArtHooks._missed.add(r.base); console.info("[art] no frame for " + r.base + ": code art"); }
			return false;
		}
		const f = ArtOv.frames.get(r.id);
		if (sc && tag.role === "body") sc.drew = true;
		const W = img.width, H = img.height;
		if (tag.varSize) {
			// Template size from the frame spec; anchor scales with the piece.
			const ts = f.tsize || [W, H];
			tag = Object.assign({}, tag, { tw: ts[0], th: ts[1], ax: tag.ax * ts[0] / W, ay: tag.ay * ts[1] / H });
		}
		// Normalise negative source sizes the way DrawImageRawRect does.
		if (sw < 0) { sx += sw; sw = -sw; }
		if (sh < 0) { sy += sh; sh = -sh; }
		if (dw < 0) { dx += dw; dw = -dw; }
		if (dh < 0) { dy += dh; dh = -dh; }
		if (!(sw > 0 && sh > 0)) return true;
		// Source rect in template px (the Img may be baked at another size than the template).
		const qx = tag.tw / W, qy = tag.th / H;
		let s0 = sx * qx, s1 = (sx + sw) * qx, t0 = sy * qy, t1 = (sy + sh) * qy;
		if (r.mirror) { const a = tag.tw - s1, b = tag.tw - s0; s0 = a; s1 = b; }
		const kx = dw / (s1 - s0), ky = dh / (t1 - t0);
		// The frame in template px: its pivot sits on the tag anchor; it may overhang the Img.
		const fw = f.sw / f.scale, fh = f.sh / f.scale;
		const ox = tag.ax - f.px * fw, oy = tag.ay - f.py * fh;
		// Where the code cuts the Img (spawn rise, clip), cut the frame; uncut edges keep the overhang.
		const e = 0.01;
		const cx0 = s0 > e ? s0 : -1e9, cx1 = s1 < tag.tw - e ? s1 : 1e9;
		const cy0 = t0 > e ? t0 : -1e9, cy1 = t1 < tag.th - e ? t1 : 1e9;
		// Visible part of the trimmed frame, in template px.
		let v0 = Math.max(ox + f.ox / f.scale, cx0), v1 = Math.min(ox + (f.ox + f.w) / f.scale, cx1);
		let w0 = Math.max(oy + f.oy / f.scale, cy0), w1 = Math.min(oy + (f.oy + f.h) / f.scale, cy1);
		if (!(v1 > v0 && w1 > w0)) return true;
		const u0 = f.x + (v0 - ox) * f.scale - f.ox, u1 = f.x + (v1 - ox) * f.scale - f.ox;
		const q0 = f.y + (w0 - oy) * f.scale - f.oy, q1 = f.y + (w1 - oy) * f.scale - f.oy;
		const src = tag.role === "white" ? f.imgW : f.img;
		if (src == null) return true;
		const ddx = dx + (v0 - s0) * kx, ddy = dy + (w0 - t0) * ky, ddw = (v1 - v0) * kx, ddh = (w1 - w0) * ky;
		const a0 = ctx.globalAlpha;
		if (tag.alpha !== 1) ctx.globalAlpha = a0 * tag.alpha;
		if (r.mirror) {
			// Mirror inside the code's dest rect: x -> 2c - x around its centre.
			const c = dx + dw / 2;
			ctx.Save(); ctx.Translate(2 * c, 0); ctx.Scale(-1, 1);
			orig.call(ctx, src, u0, q0, u1 - u0, q1 - q0, ddx, ddy, ddw, ddh);
			ctx.Restore();
		} else {
			orig.call(ctx, src, u0, q0, u1 - u0, q1 - q0, ddx, ddy, ddw, ddh);
		}
		ctx.globalAlpha = a0;
		ArtOv.drawnArt.set(r.base, (ArtOv.drawnArt.get(r.base) || 0) + 1);
		return true;
	},

	fullHash(img) {
		if (img.$art_h !== undefined && img.$art_hv === img.version) return img.$art_h;
		let h = 2166136261 >>> 0;
		const px = img.px;
		for (let i = 0; i < px.length; i++) { h ^= px[i]; h = Math.imul(h, 16777619) >>> 0; }
		img.$art_h = img.width + "x" + img.height + ":" + h.toString(16);
		img.$art_hv = img.version;
		return img.$art_h;
	},
	auditDraw(img) {
		if (img.width * img.height > 160 * 160) return;
		const id = ArtHooks.pxHash.get(ArtHooks.fullHash(img));
		if (id && ArtOv.has(id)) {
			const k = "untagged copy of " + id;
			ArtOv.violations.set(k, (ArtOv.violations.get(k) || 0) + 1);
		}
	},

	installDraw() {
		const proto = GpuCtx.prototype;
		const orig = proto.DrawImageRawRect;
		proto.DrawImageRawRect = function (img, sx, sy, sw, sh, dx, dy, dw, dh) {
			const tag = img != null ? img.$art_t : undefined;
			if (tag !== undefined && ArtHooks.draw(this, orig, img, tag, sx, sy, sw, sh, dx, dy, dw, dh)) return;
			if (tag === undefined && ArtHooks.audit && img != null && img.px && ArtOv.frames.size) ArtHooks.auditDraw(img);
			orig.call(this, img, sx, sy, sw, sh, dx, dy, dw, dh);
		};
		proto.DrawImageRawRect.$artOrig = orig;
	},

	// =====================================================================================
	// Families
	// =====================================================================================

	// ---------- heroes ----------
	// Art name of a hero as the player sees it (tier by promotion).
	heroName(h) {
		const tier = h.job ? Math.max(2, G$LINES.Tier(h.type) | 0) : 1;
		const N = {
			normal: ["archer", "hunter", "ranger"], explosive: ["wizard", "thunder", "archmage"],
			rogue: ["rogue", "assassin", "nightblade"], sword: ["swordsman", "knight", "blademaster"],
		};
		const n = N[h.type];
		return n ? n[Math.min(3, tier) - 1] : (h.type || "unknown");
	},
	heroStates(h) {
		const s = [];
		if (h.walking && h.st >= 1 && h.st <= 3) s.push("walk");
		else if (h.st === 1) s.push("wind");
		else if (h.st === 2) s.push("act");
		return s;
	},
	POSES: {
		rogue: ["idle", "crouch", "dash", "cut"],
		sword: ["idle", "wind", "strike", "spin"],
		frames2: ["f0", "f1"],
		barb: ["idle", "crouch", "lift", "strain", "wind", "throw", "cheer"],
		goblin: ["stand", "run0", "run1", "run2", "scoop0", "scoop1", "wave0", "wave1"],
	},
	// Feet anchor of hero bodies: image px (w/2, h-1) sits on the hero's ground point (HEROES.Draw:
	// x0 = round(Sx - w/2), y0 = Sy - h + 1).
	heroAnchor(img) { return { ax: img.width / 2, ay: img.height - 1 }; },

	tagHeroes() {
		const H = G$HEROES$s ?? G$HEROES$cc();
		const P = ArtHooks.POSES;
		const o = { anchor: ArtHooks.heroAnchor };
		ArtHooks.tagSet(G$HEROES.BigBody("normal"), "hero_archer", null, o);
		ArtHooks.tagSet(G$HEROES.BigBody("explosive"), "hero_wizard", null, o);
		ArtHooks.tagSet(H.hunterV2, "hero_hunter", null, o);
		ArtHooks.tagSet(H.thunderV2, "hero_thunder", P.frames2, o);
		ArtHooks.tagSet(H.rogueV2, "hero_rogue", P.rogue, o);
		ArtHooks.tagSet(H.ASN_BIG, "hero_assassin", P.rogue, o);
		ArtHooks.tagSet(H.ASN, "hero_assassin", P.rogue, Object.assign({}, o, { sizeFrom: H.ASN_BIG }));
		for (const id of ["ranger", "archmage", "nightblade", "swordsman", "knight", "blademaster"]) {
			const a = G$SPRITEART.Hero(id);
			if (!a) continue;
			const n = a.r ? a.r.length : 0;
			const names = id === "nightblade" ? P.rogue : (id === "archmage" ? P.frames2 : (["swordsman", "knight", "blademaster"].includes(id) ? P.sword : null));
			ArtHooks.tagSet(a, "hero_" + id, names ? names.slice(0, n) : (n > 1 ? [...Array(n).keys()].map((i) => "p" + i) : ["p0"]), o);
		}
		// Grown / legacy sizes of the same heroes map to the same ids, scaled to the template.
		ArtHooks.retagSized(H.ASN, H.ASN_BIG);
		if (H.BARB_V2) H.BARB_V2.forEach((s, i) => ArtHooks.tagSet(s, "helper_barbarian_" + P.barb[i], null, o));
		if (H.BARB) H.BARB.forEach((s, i) => ArtHooks.tagSet(s, "helper_barbarian_" + P.barb[i], null, o));
		const G = H.GART;
		if (G) {
			ArtHooks.tagSet({ r: G.r, l: G.l, wr: G.wr, wl: G.wl }, "helper_goblin", P.goblin, o);
			ArtHooks.tagSet({ wr: G.yr, wl: G.yl, r: G.r }, "helper_goblin", P.goblin, o);
			if (G.sr) G.sr.forEach((img, i) => ArtHooks.tag(img, "helper_goblin_sack_" + i, ArtHooks.heroAnchor(img)));
			if (G.sl) G.sl.forEach((img, i) => ArtHooks.tag(img, "helper_goblin_sack_" + i, Object.assign({ mirror: true }, ArtHooks.heroAnchor(img))));
		}
		ArtHooks.tagSet(H.FAL_PERCH, "pet_falcon_perch", null, o);
		ArtHooks.tagSet(H.FAL_STOOP_V2, "pet_falcon_stoop", null, o);
		ArtHooks.tagSet(H.FAL_STOOP, "pet_falcon_stoop", null, Object.assign({}, o));
		if (H.FAL_FLY_V2) H.FAL_FLY_V2.forEach((s, i) => ArtHooks.tagSet(s, "pet_falcon_fly_" + i, null, o));
		if (H.FAL_FLY) H.FAL_FLY.forEach((s, i) => ArtHooks.tagSet(s, "pet_falcon_fly_" + i, null, o));
		// Legacy small falcon sprites share ids with the V2 ones; scale them to the V2 template size.
		ArtHooks.retagSized(H.FAL_STOOP, H.FAL_STOOP_V2);
		if (H.FAL_FLY && H.FAL_FLY_V2) H.FAL_FLY.forEach((s, i) => ArtHooks.retagSized(s, H.FAL_FLY_V2[i]));
		// Blink variants: same id, blink flag (the artist may add `<id>_blink`).
		const bo = H.blinkOf;
		if (bo && bo.ks) bo.ks.forEach((k, i) => {
			const v = bo.vs[i], t = k && k.$art_t;
			if (t && v && v.$art_t === undefined) v.$art_t = Object.assign({}, t, { blink: true });
		});
	},
	// Re-tags the Imgs of `small` with the template size and anchor of the matching Imgs in `big`.
	retagSized(small, big) {
		if (!small || !big) return;
		for (const k of ["r", "l", "wr", "wl"]) {
			const a = small[k], b = big[k];
			const pairs = Array.isArray(a) ? a.map((x, i) => [x, b && b[i]]) : [[a, b]];
			for (const [x, y] of pairs) {
				if (!x || !y || !x.$art_t || !y.$art_t) continue;
				x.$art_t = Object.assign({}, y.$art_t, { mirror: x.$art_t.mirror, role: x.$art_t.role });
			}
		}
	},

	installHeroes() {
		const scopeFor = (h) => {
			const name = ArtHooks.heroName(h);
			return { kind: "hero", name, over: ArtHooks.hasPrefix("hero_" + name), states: ArtHooks.heroStates(h), t: (G$E$s ? G$E$s.time : 0) + (h.seed || 0) };
		};
		ArtHooks.wrap(G$HEROES, "Draw", (orig, a) => {
			ArtHooks.ensureHeroTags();
			return ArtHooks.run(scopeFor(a[1]), () => orig.apply(G$HEROES, a));
		});
		// Weapons, scarves and afterimages are code lines drawn around the body: the hero art includes them.
		for (const f of ["DrawBow", "DrawStaff", "DrawBigBow", "DrawLongbow", "DrawWizStaff", "DrawScarf", "DrawDagger",
			"DrawLongScarf", "DrawCurvedBlade", "DrawShield", "SwordBlade", "SwordBladeGlint", "SwordShield", "SwordBanner",
			"DrawRogueTrail", "DrawAssassinTrail", "SwordSpinAfterimages"]) ArtHooks.hide(G$HEROES, f, undefined);
		// Barbarian and goblin helpers: their frames are whole Imgs, no hidden parts.
		ArtHooks.wrap(G$HEROES, "DrawBarb", (orig, a) => { ArtHooks.ensureHeroTags(); return orig.apply(G$HEROES, a); });
		ArtHooks.wrap(G$HEROES, "DrawGoblin", (orig, a) => { ArtHooks.ensureHeroTags(); return orig.apply(G$HEROES, a); });
		ArtHooks.wrap(G$HEROES, "DrawFalcons", (orig, a) => { ArtHooks.ensureHeroTags(); return orig.apply(G$HEROES, a); });
	},
	ensureHeroTags() {
		if (ArtHooks._heroTagged) return;
		ArtHooks._heroTagged = true;
		try { ArtHooks.tagHeroes(); } catch (e) { ArtOv.logOnce("heroes", "hero tagging failed: " + (e && e.stack || e)); }
	},

	// ---------- slimes ----------
	slimeId(text, tier, gilded) {
		return "slime_" + text + ((text === "blue" || text === "king") && tier > 0 ? "_t" + tier : "") + (gilded ? "_gilded" : "");
	},
	slimeText(s) {
		const S = G$SPR$s ?? G$SPR$cc();
		return s.type != null && S.TKI.has(s.type) ? s.type : "blue";
	},
	_baseBody: new Map(),
	installSlimes() {
		const S = () => G$SPR$s ?? G$SPR$cc();
		// Bodies: baked per (type, W, H, tier, gilded). Template size = the body at the type's base size.
		ArtHooks.after(G$SPR, "SlimeBody", (b, a) => {
			if (!b || !b.c || b.c.$art_t) return;
			const [tk, , , tier, gilded] = a;
			const id = ArtHooks.slimeId(tk, tier, gilded);
			let base = ArtHooks._baseBody.get(id);
			if (!base) {
				const d = G$SPR.DEF(tk);
				const bb = G$SPR.SlimeBody.$artOrig.call(G$SPR, tk, Math.max(5, Math.round(d.w)), Math.max(4, Math.round(d.h)), tier, gilded);
				base = { tw: bb.cw, th: bb.ch };
				ArtHooks._baseBody.set(id, base);
			}
			const o = { tw: base.tw, th: base.th, ax: base.tw >> 1, ay: base.th };
			// Body Imgs are cw x ch canvases drawn at (sx - (cw >> 1), sy - ch).
			ArtHooks.tag(b.c, id, Object.assign({ role: "body" }, o));
			ArtHooks.tag(b.w, id, Object.assign({ role: "white" }, o));
		});
		ArtHooks.after(G$SPR, "TierMark", (m, a) => {
			if (!m) return;
			ArtHooks.tag(m.c, "slime_mark_t" + a[0]);
			ArtHooks.tag(m.w, "slime_mark_t" + a[0], { role: "white" });
		});
		ArtHooks.after(G$SPR, "CrownFor", (c) => {
			if (!c || !c.c || c.c.$art_t) return;
			const base = G$SPR.CrownFor.$artOrig.call(G$SPR, 28);
			const o = { tw: base.c.width, th: base.c.height, ax: base.c.width / 2, ay: base.c.height, role: "part" };
			ArtHooks.tag(c.c, "slime_king_crown", o);
			ArtHooks.tag(c.w, "slime_king_crown", Object.assign({}, o, { role: "white" }));
		});
		ArtHooks.after(G$SPR, "MimicFor", (m) => {
			if (!m || !m.lid || m.lid.$art_t) return;
			const base = G$SPR.MimicFor.$artOrig.call(G$SPR, 24);
			const lo = { tw: base.lid.width, th: base.lid.height, ax: base.lid.width / 2, ay: base.lid.height };
			const bo = { tw: base.box.width, th: base.box.height, ax: base.box.width / 2, ay: base.box.height };
			ArtHooks.tag(m.lid, "slime_mimic_lid", lo); ArtHooks.tag(m.lidW, "slime_mimic_lid", Object.assign({ role: "white" }, lo));
			ArtHooks.tag(m.box, "slime_mimic_box", bo); ArtHooks.tag(m.boxW, "slime_mimic_box", Object.assign({ role: "white" }, bo));
		});
		ArtHooks.wrap(G$SPR, "MvpBody", (orig, a) => {
			const b = orig.apply(G$SPR, a);
			if (b && b.c && !b.c.$art_t) {
				const key = (G$BOSSART$s ?? G$BOSSART$cc()).KEYS[a[0]] || ("b" + a[0]);
				const d = G$SPR.DEF("mvp");
				const tmp = { v: null };
				const bb = G$SPR.MvpBody.$artOrig.call(G$SPR, a[0], Math.round(d.w), Math.round(d.h), tmp);
				const o = { tw: bb.cw, th: bb.ch, ax: bb.cw >> 1, ay: bb.ch };
				ArtHooks.tag(b.c, "slime_mvp_" + key, o);
				ArtHooks.tag(b.w, "slime_mvp_" + key, Object.assign({ role: "white" }, o));
			}
			return b;
		});
		ArtHooks.wrap(G$SPR, "DrawMvp", (orig, a) => {
			const s = a[3];
			const S0 = S();
			if (S0.HATS == null) G$SPR.BakeHats();
			if (S0.HATS) S0.HATS.forEach((h, i) => {
				const key = (G$BOSSART$s ?? G$BOSSART$cc()).KEYS[i] || ("b" + i);
				if (h && h.c && !h.c.$art_t) { ArtHooks.tag(h.c, "slime_mvp_hat_" + key, { role: "part" }); ArtHooks.tag(h.w, "slime_mvp_hat_" + key, { role: "white" }); }
			});
			const key = (G$BOSSART$s ?? G$BOSSART$cc()).KEYS[s.mvpBiome | 0];
			return ArtHooks.run({ kind: "slime", over: ArtHooks.hasPrefix("slime_mvp_" + key) }, () => orig.apply(G$SPR, a));
		});
		// Generic slimes: face, shine, rim and type accessories belong to the slime art.
		ArtHooks.wrap(G$SPR, "DrawSlime", (orig, a) => {
			const s = a[3];
			if (s == null) return orig.apply(G$SPR, a);
			let id;
			try {
				const text = ArtHooks.slimeText(s);
				const gilded = !!(S().forceGilded || G$CARDS.IsGilded(s));
				id = ArtHooks.slimeId(text, G$DATA.SlimeTier(s), gilded);
			} catch (e) { id = "slime_blue"; }
			return ArtHooks.run({ kind: "slime", id, over: ArtOv.has(id) || ArtHooks.hasPrefix(id + "_0") }, () => orig.apply(G$SPR, a));
		});
		for (const f of ["DrawFace", "GoldShine", "StoneRim", "DrawSack", "DrawTail", "DrawBranches", "OutlawGear", "RunnerSack"]) ArtHooks.hide(G$SPR, f, undefined);
		ArtHooks.hide(G$SPR, "DrawFaceA", true);
		// Outlaw and runner bodies are registered slime types (slime_outlaw, slime_runner); their gear and
		// sack are hidden with the face when the type has art (the DrawSlime scope above covers DrawTough).
		ArtHooks.wrap(G$SPR, "DrawLuckyAt", (orig, a) => {
			const S0 = S();
			if (S0.luckyBodyX == null) S0.luckyBodyX = G$SPR.BakeExtra(S0.LUCKY_BODY), S0.luckyLidX = G$SPR.BakeExtra(S0.LUCKY_LID);
			for (const [x, id] of [[S0.luckyBodyX, "event_lucky_body"], [S0.luckyLidX, "event_lucky_lid"]]) {
				if (x && x.c && !x.c.$art_t) { ArtHooks.tag(x.c, id); ArtHooks.tag(x.w, id, { role: "white" }); }
			}
			return orig.apply(G$SPR, a);
		});
		ArtHooks.wrap(G$EVENTS, "DrawThief", (orig, a) => { ArtHooks.tagEvents(); return orig.apply(G$EVENTS, a); });
		ArtHooks.wrap(G$EVENTS, "DrawSlimelet", (orig, a) => { ArtHooks.tagEvents(); return orig.apply(G$EVENTS, a); });
		ArtHooks.wrap(G$SPR, "DrawCoinRing", (orig, a) => {
			const d = a[3];
			if (d && ArtOv.frames.size && ArtHooks.hasPrefix(ArtHooks.coinId(d))) return;
			return orig.apply(G$SPR, a);
		});
	},
	tagEvents() {
		const E = G$EVENTS$s ?? G$EVENTS$cc();
		if (E.GOB && E.GOB[0] && !E.GOB[0].$art_t) {
			for (let i = 0; i < E.GOB.length; i++) {
				const left = i & 1, step = (i >> 1) & 3, face = (i >> 3) & 3, sack = i >> 5;
				const id = "event_thief_s" + sack + "_f" + face + "_" + step;
				const ref = E.GOB[i & ~1];
				// DrawThief puts the right-facing sprite at x = sx - 14.
				const o = { tw: ref.width, th: ref.height, ax: 14, ay: ref.height, mirror: !!left };
				ArtHooks.tag(E.GOB[i], id, o);
				if (E.GOB_WHITE && E.GOB_WHITE[i]) ArtHooks.tag(E.GOB_WHITE[i], id, Object.assign({ role: "white" }, o));
			}
		}
		if (E.SL && E.SL[0] && !E.SL[0].$art_t) {
			E.SL.forEach((img, i) => {
				const id = "event_slimelet_p" + (i >> 1) + "_v" + (i & 1);
				ArtHooks.tag(img, id);
				if (E.SL_WHITE && E.SL_WHITE[i]) ArtHooks.tag(E.SL_WHITE[i], id, { role: "white" });
			});
		}
		if (E.CART && !E.CART.$art_t) { ArtHooks.tag(E.CART, "event_cart"); if (E.CART_TILT) ArtHooks.tag(E.CART_TILT, "event_cart_tilt"); }
	},

	// ---------- bosses ----------
	MOODS: ["calm", "sleep", "wince", "roar", "hurt", "hurt2"],
	installBosses() {
		const B = () => G$BOSSART$s ?? G$BOSSART$cc();
		ArtHooks.wrap(G$BOSSART, "BodyFor", (orig, a) => {
			const body = orig.apply(G$BOSSART, a);
			const L = a[0];
			if (body && body.c && !body.c.$art_t && L) {
				const key = B().KEYS[L.kind] || ("k" + L.kind);
				if (!L.$artBase) {
					const bb = orig.call(G$BOSSART, L, L.rw, L.rh, false);
					L.$artBase = { tw: bb.cw, th: bb.ch };
				}
				const o = { tw: L.$artBase.tw, th: L.$artBase.th, ax: L.$artBase.tw >> 1, ay: L.$artBase.th };
				ArtHooks.tag(body.c, "boss_" + key, Object.assign({ role: "body" }, o));
				ArtHooks.tag(body.w, "boss_" + key, Object.assign({ role: "white" }, o));
				if (body.k) ArtHooks.tag(body.k, "boss_" + key + "_night", Object.assign({ role: "part" }, o));
			}
			return body;
		});
		ArtHooks.wrap(G$BOSSART, "Draw", (orig, a) => {
			const s = a[1];
			let key = null;
			try { const k = G$BOSSART.KindOf(s.bossDef); key = k >= 0 ? B().KEYS[k] : null; } catch (e) { }
			if (!key) return orig.apply(G$BOSSART, a);
			const sc = { kind: "boss", key, over: ArtHooks.hasPrefix("boss_" + key), states: [] };
			return ArtHooks.run(sc, () => orig.apply(G$BOSSART, a));
		});
		ArtHooks.wrap(G$BOSSART, "Mood", (orig, a) => {
			const m = orig.apply(G$BOSSART, a);
			const sc = ArtHooks.scope();
			if (sc && sc.kind === "boss") sc.states = m > 0 && m < ArtHooks.MOODS.length ? [ArtHooks.MOODS[m]] : [];
			return m;
		});
		for (const f of ["Details", "Decals", "Parts", "Mouth"]) ArtHooks.hide(G$BOSSART, f, undefined);
		ArtHooks.hide(G$BOSSART, "Face", undefined);
		// Guards and bugs of the boss fight: body Img per stage boss; their role marks stay code.
		ArtHooks.after(G$GAME, "PartBody", (b, a) => {
			if (!b || !b.c || b.c.$art_t) return;
			const [kind, map, C] = a;
			const key = B().KEYS[map] || ("m" + map);
			const id = (kind === 1 ? "guard_" : kind === 2 ? "bug_" : "part" + kind + "_") + key;
			// Template: the guard at its base size (22 x 17, GAME.MakePart), bugs at the first size seen.
			let base = ArtHooks._baseBody.get(id);
			if (!base) {
				const bb = kind === 1 ? G$GAME.PartBody.$artOrig.call(G$GAME, kind, map, C, 22, 17) : b;
				base = { tw: bb.cw, th: bb.ch };
				ArtHooks._baseBody.set(id, base);
			}
			const o = { tw: base.tw, th: base.th, ax: base.tw >> 1, ay: base.th };
			ArtHooks.tag(b.c, id, o);
			ArtHooks.tag(b.w, id, Object.assign({ role: "white" }, o));
		});
	},

	// ---------- loot ----------
	COIN_IDS: ["loot_coin", "loot_stack", "loot_bar", "loot_gem", "loot_crown"],
	coinId(d) {
		let t = 0;
		try { const c = (G$DATA$s ?? G$DATA$cc()).coins; for (let i = 0; i < c.length; i++) if (c[i].id === d.kind) t = i; } catch (e) { }
		return ArtHooks.COIN_IDS[t] || "loot_coin";
	},
	CHEST_TIERS: ["wood", "silver", "gold", "diamond"],
	CHEST_STATES: ["closed", "full", "open"],
	installLoot() {
		ArtHooks.wrap(G$SPR, "DrawCoin", (orig, a) => { ArtHooks.tagCoins(); return orig.apply(G$SPR, a); });
		ArtHooks.wrap(G$ITEMS, "DrawBag", (orig, a) => { ArtHooks.tagBags(); return orig.apply(G$ITEMS, a); });
		ArtHooks.after(G$GAME, "ChestImg", (img, a) => {
			if (!img || img.$art_t) return;
			const [, st, tier] = a;
			const t = Math.max(0, Math.min(3, tier | 0)), s = Math.max(0, Math.min(2, st | 0));
			const base = G$GAME.ChestImg.$artOrig.call(G$GAME, 32, s, t);
			ArtHooks.tag(img, "chest_" + ArtHooks.CHEST_TIERS[t] + "_" + ArtHooks.CHEST_STATES[s], { tw: base.width, th: base.height, ax: base.width / 2, ay: base.height });
		});
	},
	tagCoins() {
		const S = G$SPR$s ?? G$SPR$cc();
		const C = S.COIN;
		if (!C || !C.spin || (C.spin[0] && C.spin[0].$art_t)) return;
		C.spin.forEach((img, i) => ArtHooks.tag(img, "loot_coin_" + i));
		(C.tier || []).forEach((img, i) => { if (img) ArtHooks.tag(img, ArtHooks.COIN_IDS[i] || "loot_tier" + i); });
	},
	tagBags() {
		const A = G$ITEMS.Art();
		if (!A || !A.bag || (A.bag[0] && A.bag[0].$art_t)) return;
		A.bag.forEach((img, i) => ArtHooks.tag(img, "loot_bag_r" + i));
		if (A.bagW) A.bagW.forEach((img, i) => ArtHooks.tag(img, "loot_bag_r" + i, { role: "white" }));
		if (A.gem) A.gem.forEach((img, i) => ArtHooks.tag(img, "loot_rarity_gem_r" + i));
	},

	// ---------- world props ----------
	// After a stage map is built, every prop Img placed in the world gets an id from where it lives in
	// WORLD's tables (PT.rock[2].c -> prop_<biome>_rock_2). The artist can also give a biome-free id
	// (prop_rock_2): ids are looked up biome first.
	BIOMES: ["meadow", "snow", "desert", "forest", "swamp", "coast", "volcano", "crystal", "ruins", "sky"],
	biomeKey() { const W = G$WORLD$s ?? G$WORLD$cc(); return ArtHooks.BIOMES[W.mapBiome] || ("b" + W.mapBiome); },
	propNames() {
		const W = G$WORLD$s ?? G$WORLD$cc();
		const names = new Map(); // object -> path
		const seen = new Set();
		const rec = (o, path, d) => {
			if (o == null || typeof o !== "object" || seen.has(o) || d > 5) return;
			if (ArrayBuffer.isView(o) || o instanceof Img) return;
			seen.add(o);
			if (o instanceof G$WORLD$PropS || o instanceof G$WORLD$TreeT) { if (!names.has(o)) names.set(o, path); return; }
			if (Array.isArray(o)) { if (o.length > 4096) return; o.forEach((v, i) => rec(v, path + "_" + i, d + 1)); return; }
			if (o instanceof Map || o.ks) return;
			for (const k of Object.keys(o)) rec(o[k], path ? path + "_" + k : k, d + 1);
		};
		rec(W.PT, "", 0);
		const TT = W.TT;
		if (TT && TT.ks) {
			// TT: kind name -> TreeT[] (oak, pine, birch...).
			TT.ks.forEach((k, j) => (TT.vs[j] || []).forEach((t, i) => { if (t && !names.has(t)) names.set(t, "tree_" + k + "_" + i); }));
		}
		return names;
	},
	tagWorld() {
		const W = G$WORLD$s ?? G$WORLD$cc();
		if (!W.BIG) return;
		const biome = ArtHooks.biomeKey();
		const names = ArtHooks.propNames();
		const misc = new Map();
		const nameOf = (o, img) => {
			let n = names.get(o);
			if (n) return n.replace(/^_+/, "");
			// Set pieces built outside the tables: name by size and pixel hash (deterministic bake).
			let h = misc.get(img);
			if (!h) { h = "misc_" + img.width + "x" + img.height + "_" + ArtHooks.hashImg(img); misc.set(img, h); }
			return h;
		};
		const tagProp = (S) => {
			if (!S || !S.c || S.c.$art_t) return;
			const id = "prop_" + biome + "_" + nameOf(S, S.c);
			ArtHooks.tag(S.c, id, { ax: -S.ox, ay: -S.oy, fallback: id.replace("prop_" + biome + "_", "prop_") });
		};
		const tagTree = (T) => {
			if (!T || !T.can || T.can.$art_t) return;
			const id = "prop_" + biome + "_" + nameOf(T, T.can);
			const fb = (s) => ({ fallback: (id + s).replace("prop_" + biome + "_", "prop_") });
			ArtHooks.tag(T.trunk, id + "_trunk", Object.assign({ ax: -T.tox, ay: -T.toy }, fb("_trunk")));
			ArtHooks.tag(T.can, id + "_canopy", Object.assign({ ax: -T.cox, ay: -T.coy }, fb("_canopy")));
			if (T.ghost && T.ghost !== T.can) ArtHooks.tag(T.ghost, id + "_canopy", Object.assign({ ax: -T.cox, ay: -T.coy, tw: T.can.width, th: T.can.height, alpha: 0.45 }, fb("_canopy")));
			if (T.shd) ArtHooks.tag(T.shd, id + "_shadow", Object.assign({ ax: -T.sox, ay: -T.soy }, fb("_shadow")));
		};
		for (const p of W.BIG) {
			if (p.k === 1) tagTree(p.T);
			else if (p.k === 2 || p.k === 3) tagProp(p.S);
		}
		if (W.PT && W.PT.camp && W.PT.camp.banner) W.PT.camp.banner.forEach((S, i) => tagProp(S));
		if (W.FLAMES) W.FLAMES.forEach((img, i) => { if (img && !img.$art_t) ArtHooks.tag(img, "prop_" + biome + "_camp_flame_" + i, { ax: 4, ay: 12, fallback: "prop_camp_flame_" + i }); });
		ArtHooks.tagSmall(biome);
	},
	// Grass tufts, flowers and reeds: sub-rects of one atlas Img, each kind pre-leaned in 5 or 7 frames.
	// One id per kind (its upright frame); the lean frames draw the same art without lean.
	tagSmall(biome) {
		const W = G$WORLD$s ?? G$WORLD$cc();
		const atl = G$WORLD.AtlLive;
		if (!atl || !W.sF) return;
		const map = new Map(); // frame index -> { id, base frame }
		for (let i = 0; i < W.sF.length; i++) {
			const f0 = W.sF[i], half = W.sK[i] === 0 ? 3 : 2;
			if (map.has(f0 + half)) continue;
			const id = "small_" + biome + "_" + f0;
			for (let j = 0; j <= 2 * half; j++) map.set(f0 + j, { id, up: f0 + half, half });
		}
		const rects = new Map(); // "sx,sy" -> frame index
		for (const k of map.keys()) rects.set(W.FRsx[k] + "," + W.FRsy[k], k);
		atl.$art_atlas = { rects, map, W };
		atl.$art_t = { id: "small", role: "atlas", tw: atl.width, th: atl.height, ax: 0, ay: 0, mirror: false, blink: false, alpha: 1 };
	},
	hashImg(img) {
		let h = 2166136261 >>> 0;
		const px = img.px;
		if (!px) return "0";
		for (let i = 0; i < px.length; i += 3) { h ^= px[i]; h = Math.imul(h, 16777619) >>> 0; }
		return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
	},
	installWorld() {
		// Boss lair dressing: random-sized pieces from a few bake helpers. One id per helper; the art is
		// scaled to each piece's size (template size = the frame's spec.tsize).
		const LAIR = { LairBoulder: "boulder", LairPillar: "pillar", LairLog: "log", BakeRib: "rib", BakeGiantShroom: "shroom", BakeIceSpikes: "icespikes" };
		for (const [fn, kind] of Object.entries(LAIR)) ArtHooks.after(G$WORLD, fn, (sb) => { if (sb && typeof sb === "object") sb.$artKind = kind; });
		ArtHooks.after(G$WORLD, "LairSprite", (S, a) => {
			const kind = a[0] && a[0].$artKind;
			if (!kind || !S || !S.c || S.c.$art_t) return;
			const id = "prop_" + ArtHooks.biomeKey() + "_lair_" + kind;
			ArtHooks.tag(S.c, id, { ax: -S.ox, ay: -S.oy, varSize: true, fallback: "prop_lair_" + kind });
		});
		ArtHooks.wrap(G$WORLD, "InitStageMap", (orig, a) => {
			const r = orig.apply(G$WORLD, a);
			try { ArtHooks.tagWorld(); } catch (e) { ArtOv.logOnce("world", "world tagging failed: " + (e && e.stack || e)); }
			return r;
		});
	},

	install() {
		if (ArtHooks.installed) return;
		ArtHooks.installed = true;
		ArtHooks.installDraw();
		ArtHooks.installHeroes();
		ArtHooks.installSlimes();
		ArtHooks.installBosses();
		ArtHooks.installLoot();
		ArtHooks.installWorld();
		if (typeof ArtTerrain !== "undefined") ArtTerrain.install();
	},
};

// Small-prop atlas and biome-free fallbacks need the generic draw to look a little further.
(() => {
	const draw = ArtHooks.draw;
	ArtHooks.draw = function (ctx, orig, img, tag, sx, sy, sw, sh, dx, dy, dw, dh) {
		if (tag.role === "terrain") return ArtTerrain.draw(ctx, orig, img, sx, sy, sw, sh, dx, dy, dw, dh);
		if (tag.role === "atlas") {
			const A = img.$art_atlas;
			const k = A && A.rects.get(sx + "," + sy);
			if (k === undefined) return false;
			const m = A.map.get(k), W = A.W;
			const up = m.up;
			// The upright frame's anchor: DrawSmall draws frame k at (x - FRox[k], y - FRoy[k]).
			const t = { id: m.id, role: "body", mirror: false, blink: false, tw: W.FRw[up], th: W.FRh[up], ax: W.FRox[up], ay: W.FRoy[up], alpha: 1 };
			// Lean frames have the same anchor convention; draw the art over the frame's own rect.
			const shim = { width: W.FRw[k], height: W.FRh[k] };
			const tk = Object.assign({}, t, { tw: W.FRw[k], th: W.FRh[k], ax: W.FRox[k], ay: W.FRoy[k] });
			return draw.call(ArtHooks, ctx, orig, shim, tk, 0, 0, W.FRw[k], W.FRh[k], dx, dy, dw, dh);
		}
		if (tag.fallback && !ArtHooks.hasPrefix(tag.id) && ArtHooks.hasPrefix(tag.fallback)) {
			return draw.call(ArtHooks, ctx, orig, img, Object.assign({}, tag, { id: tag.fallback, fallback: null }), sx, sy, sw, sh, dx, dy, dw, dh);
		}
		return draw.call(ArtHooks, ctx, orig, img, tag, sx, sy, sw, sh, dx, dy, dw, dh);
	};
})();
