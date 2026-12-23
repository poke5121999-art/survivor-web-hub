// M7 sky on the client: the arrows of Bè Cướp (a shaft with fletching that flies the arc the server sent, so the player sees
// it coming and can step aside), the push of Phượng Bão's gust ('shove': the player is thrown along the lane for a moment,
// stronger than walking), and the shimmer of a Đá Dịch Chuyển trip. Meshes are made once and pooled; nothing allocates
// per frame.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { ID } from '../shared/blocks.js?v=20261223a';

const N_ARROWS = 24, fwd = new THREE.Vector3(0, 0, 1), tv = new THREE.Vector3();

export class SkyView {
  constructor(game) {
    this.g = game; this.scene = game.W.scene;
    const shaft = new THREE.BoxGeometry(0.05, 0.05, 0.9), tip = new THREE.BoxGeometry(0.09, 0.09, 0.14), feath = new THREE.BoxGeometry(0.16, 0.02, 0.18);
    tip.translate(0, 0, 0.5); feath.translate(0, 0, -0.38);
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a6a40 }), iron = new THREE.MeshLambertMaterial({ color: 0x6a6f78 }), red = new THREE.MeshLambertMaterial({ color: 0xb8402a });
    this.arrows = [];
    for (let i = 0; i < N_ARROWS; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(shaft, wood), new THREE.Mesh(tip, iron), new THREE.Mesh(feath, red)); g.visible = false; this.scene.add(g); this.arrows.push({ g, from: [0, 0, 0], to: [0, 0, 0], t: 0, dur: 1 }); }
    this.next = 0;
  }
  onServer(m) {
    if (m.t === 'arrow') { const a = this.arrows[this.next++ % N_ARROWS]; a.from = m.from; a.to = m.to; a.dur = m.dur; a.t = 0; a.g.visible = true; this.g.feel && this.g.feel.event && this.g.feel.event('mob.raft.bow', m.from); return true; }
    if (m.t === 'shove') { const P = this.g.player; P.shove = [m.v[0], m.v[2]]; P.shoveT = m.dur; if (P.vel) P.vel[1] = Math.max(P.vel[1], m.v[1]); this.g.feel && this.g.feel.event && this.g.feel.event('boss.storm.gust', P.pos); return true; }
    if (m.t === 'skyfx') { const fx = this.g.fx; if (fx) for (let i = 0; i < 6; i++) fx.burst(m.pos[0] - 0.5 + Math.cos(i) * 1.2, m.pos[1] + 0.3 + i * 0.35, m.pos[2] - 0.5 + Math.sin(i) * 1.2, ID.cloudstone, 14); this.g.feel && this.g.feel.event && this.g.feel.event('sky.warp', m.pos); return true; }
    return false;
  }
  update(dt) {
    for (const a of this.arrows) {
      if (!a.g.visible) continue; a.t += dt; const k = Math.min(1, a.t / a.dur);
      const arc = 4 * k * (1 - k) * Math.min(2.5, a.dur * 1.2), x = a.from[0] + (a.to[0] - a.from[0]) * k, y = a.from[1] + (a.to[1] - a.from[1]) * k + arc, z = a.from[2] + (a.to[2] - a.from[2]) * k;
      const vy = (a.to[1] - a.from[1]) + 4 * (1 - 2 * k) * Math.min(2.5, a.dur * 1.2);
      a.g.position.set(x, y, z); if (k < 1) a.g.quaternion.setFromUnitVectors(fwd, tv.set(a.to[0] - a.from[0], vy, a.to[2] - a.from[2]).normalize());
      if (a.t > a.dur + 0.6) a.g.visible = false;   // it sticks where it landed for a moment
    }
  }
  dispose() { for (const a of this.arrows) this.scene.remove(a.g); }
}
