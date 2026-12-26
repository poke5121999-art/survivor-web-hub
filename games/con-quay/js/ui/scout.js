// Dò trước ba món sẽ mời (LRun.cands, set3): chạy ngay lúc trận đang đánh nên tới màn chọn là có sẵn, người chơi không phải chờ.
export class Scout {
  boot() { if (this.w !== undefined) return; try { this.w = new Worker(new URL('../run/scout-worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data }) => { const c = this.cur; if (c && data.id === c.id) { c.k = data.k; c.r = data.w; if (data.end) c.ok(); } }; this.w.onerror = () => { this.w = null; this.cur?.ok(); }; } catch { this.w = null; } }
  /** Món cho trận `n` với bàn hiện tại của run. K: số trận thử mỗi món. */
  ask(run, n, K = 40) {
    this.cur = null; this.boot(); if (!this.w || n >= run.L.fights) return; const q = run.constructor.leagueWrap?.(structuredClone(run.s)) || new run.constructor(structuredClone(run.s)), l = q.cands(n), t = l.map((c) => q.trial(c, n)); { const z = run.constructor.leagueWrap?.(structuredClone(run.s)) || new run.constructor(structuredClone(run.s)), foe = z.foeSpec(n); z.s.n = n; z.s.phase = { kind: 'fight', foe }; t.push({ me: z.spec(), foe }); } /* phần cuối: giữ nguyên bàn, để thanh kèo có chỗ đứng ngay khi mở màn chọn */ let ok; const c = (this.cur = { id: (this.no = (this.no || 0) + 1), n, l, k: 0, r: t.map(() => 0), key: this.sig(run) }); c.done = new Promise((f) => { ok = f; }); c.ok = ok; this.w.postMessage({ id: c.id, base: (run.s.seed ^ (n * 977)) >>> 0, l: t, K });
  }
  sig(run) { return JSON.stringify(run.s.ring.map((x) => [x.id, x.tier, x.at])); }
  /** Thay món vừa bày. Chờ nhiều nhất `ms`; chưa đủ 8 trận mỗi món thì để nguyên cách bày thường. */
  async apply(run, n, ms = 1500) {
    this.base = null;     const c = this.cur; if (!c || c.n !== n || c.key !== this.sig(run)) return false; await Promise.race([c.done, new Promise((f) => setTimeout(f, ms))]); if (c.k < 8) return false; this.cur = null; const P = (i) => (c.r[i] + 0.5) / (c.k + 1), l = c.l.map((x, i) => ({ ...x, p: P(i) })), ok = run.recast(l), ph = run.s.phase, it = ph.opts || ph.stock?.map((x) => x.it) || []; this.base = P(c.l.length); if (!ph.win || ph.win.length !== it.length) ph.win = it.map((o) => l.find((x) => x.id === o.id && x.tier === o.tier)?.p ?? null); return ok;
  }
}
