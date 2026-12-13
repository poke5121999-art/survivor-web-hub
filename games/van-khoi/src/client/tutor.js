// Chapter 1 pointers (acceptance M5 #6). While the current step of "Chương 1" is one that needs a place (tree, stone, meat, bed) this asks
// the server for the nearest one every 3 s ({t:'tutor'}), puts the story waypoint marker on it (in-world beam + name + distance) and
// feeds the quest tracker, which shows an arrow and the distance. A waypoint the player set themselves is never overwritten.
const NAME = { tree: 'Cây', stone: 'Đá', animal: 'Thịt', bed: 'Giường' };
const STEPS = new Set([0, 2, 4, 5]);
export class TutorPointer {
  constructor(game) { this.g = game; this.cur = null; this.t = 2.5; this.sent = 0; }
  stepNow() {
    const A = this.g.qui && this.g.qui.q.active; if (!A) return -1;   // every frame: a loop, not find() with a new closure
    for (let i = 0; i < A.length; i++) { const q = A[i]; if (q.id === 'main1' && q.state === 'active') return Math.min(q.step, q.steps.length - 1); }
    return -1;
  }
  onServer(m) {
    if (m.t !== 'tutor') return false;
    if (m.step !== this.stepNow() || !m.kind) { this.clear(); return true; }
    this.cur = m; const st = this.g.story; if (!st) return true;
    if (!m.pos) { if (st.wp && st.wp.tut) st.clearWaypoint(false); if (this.g.qui) this.g.qui.upd(); return true; }
    const pos = [m.pos[0] + 0.5, m.pos[1] + (m.kind === 'animal' ? 1.2 : 1.5), m.pos[2] + 0.5];
    if (st.wp && !st.wp.tut) return true;   // the player's own marker wins; the tracker arrow still works
    if (st.wp && st.wp.label === NAME[m.kind]) { st.wp.pos = pos; if (st.wp.grp) st.wp.grp.position.set(pos[0], pos[1], pos[2]); st.wp.lastD = -1; }
    else st.setWaypoint(pos, false, NAME[m.kind]);
    if (this.g.qui) this.g.qui.upd();
    return true;
  }
  clear() { this.cur = null; const st = this.g.story; if (st && st.wp && st.wp.tut) st.clearWaypoint(false); if (this.g.qui) this.g.qui.upd(); }
  update(dt) {
    this.t += dt; const s = this.stepNow(), g = this.g; if (s !== this.last) { this.last = s; this.t = 3; if (this.cur && this.cur.step !== s) this.clear(); }
    if (this.t < 3) return; this.t = 0; if (!g.surv || !g.surv.on || g.surv.dead || (g.wake && g.wake.on)) return;
    if (!STEPS.has(s)) { if (this.cur) this.clear(); return; }
    g.send({ t: 'tutor' });
  }
}
