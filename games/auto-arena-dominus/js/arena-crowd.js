/* ArenaCrowd: painted colosseum background + an animated front row of spectators.
   ArenaCrowd.mount(canvas, {bg, atlas, meta}) -> {hype(level, ms), wave(), resize(), pause(), resume(), destroy()} */
(function () {
  const BG_W = 1344, BG_H = 756;
  // Parapet lines in background pixels: spectators stand behind them, hidden below the line.
  const ROWS = [
    { x0: 0, x1: 258, y: 268 },
    { x0: 384, x1: 958, y: 299 },
    { x0: 1082, x1: 1344, y: 268 },
  ];
  const DRAW = 0.45;   // atlas px -> background px
  const STEP = 22;     // spacing between spectators, background px
  const FPS = 15;

  function mount(canvas, opt) {
    const ctx = canvas.getContext('2d');
    const dark = document.createElement('canvas');
    dark.width = opt.atlas.width; dark.height = opt.atlas.height;
    const dctx = dark.getContext('2d');
    dctx.drawImage(opt.atlas, 0, 0);
    dctx.globalCompositeOperation = 'source-atop'; dctx.fillStyle = 'rgba(40,20,10,0.32)'; dctx.fillRect(0, 0, dark.width, dark.height);
    const people = Object.keys(opt.meta.people).map(k => opt.meta.people[k]);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const fans = [];
    for (const r of ROWS) for (const depth of [1, 0]) {
      for (let x = r.x0 + (depth ? STEP / 2 : 4); x < r.x1 - 6; x += STEP + rnd() * 6 - 3) {
        fans.push({ x, line: r.y, depth, p: people[(rnd() * people.length) | 0], cheer: 0, until: 0, phase: rnd() * 6.28, flip: rnd() < .5 });
      }
    }
    fans.sort((a, b) => b.depth - a.depth);
    let hype = 0.08, hypeUntil = 0, waveAt = -1e9, view = { s: 1, ox: 0, oy: 0 }, raf = 0, last = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const s = Math.max(canvas.width / BG_W, canvas.height / BG_H);
      view = { s, ox: (canvas.width - BG_W * s) / 2, oy: (canvas.height - BG_H * s) / 2 };
      ctx.imageSmoothingQuality = 'high';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(opt.bg, view.ox, view.oy, BG_W * s, BG_H * s);
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 1000 / FPS) return;
      last = t;
      const level = t < hypeUntil ? hype : 0.08;
      const { s, ox, oy } = view;
      ctx.setTransform(s, 0, 0, s, ox, oy);
      // repaint only the stands strip from the background, then the fans over it
      ctx.drawImage(opt.bg, 0, 200, BG_W, 110, 0, 200, BG_W, 110);
      for (const f of fans) {
        const waveHit = Math.abs((t - waveAt) / 1400 * BG_W - f.x) < 60;
        if (t > f.until) {
          f.cheer = waveHit || rnd() < level ? 1 : 0;
          f.until = t + (f.cheer ? 500 + rnd() * 900 : 400 + rnd() * 1600);
        }
        const pose = f.cheer ? f.p.cheer : f.p.sit;
        const sc = DRAW * (f.depth ? 0.88 : 1);
        const w = pose[2] * sc, h = pose[3] * sc;
        const bob = f.cheer ? Math.abs(Math.sin(t / 130 + f.phase)) * 3 : Math.sin(t / 700 + f.phase) * 0.4;
        const lineY = f.line - (f.depth ? 7 : 0);
        const bottom = lineY + (f.cheer ? 9 : 13) * sc / DRAW - bob;
        ctx.save();
        ctx.beginPath(); ctx.rect(f.x - w, lineY - 60, w * 2, 60 + (f.depth ? 7 : 0)); ctx.clip();
        if (f.flip) { ctx.translate(f.x * 2, 0); ctx.scale(-1, 1); }
        ctx.drawImage(f.depth ? dark : opt.atlas, pose[0], pose[1], pose[2], pose[3], f.x - w / 2, bottom - h, w, h);
        ctx.restore();
      }
    }

    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(frame);
    return {
      hype(level = 0.85, ms = 1600) { hype = level; hypeUntil = performance.now() + ms; for (const f of fans) f.until = 0; },
      wave() { waveAt = performance.now(); },
      resize,
      // Stops the animation (no rAF while the arena is off screen); resume() starts it again without a repaint.
      pause() { cancelAnimationFrame(raf); raf = 0; },
      resume() { if (!raf) raf = requestAnimationFrame(frame); },
      destroy() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); },
    };
  }

  window.ArenaCrowd = { mount };
})();
