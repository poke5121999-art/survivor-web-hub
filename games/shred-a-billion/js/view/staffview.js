// Drop 12 (owner override): the staff robots in the world. A hovering Lóc Cóc helper built from the kit parts (CRT head
// with the LED face, cube torso, two piston arms with claws, an antenna, a hover ring underneath): ONE merged geometry
// shared by every robot, ONE kit material per robot (its own paint from STAFF.paints) -> one draw per hired robot.
// Built once on the first hire; nothing is allocated per frame. Placed from game.staff.bots (sim pos = the hover point).
import * as THREE from 'three';
import { torsoCube, headCrt, antennaWhip, claw, piston, R } from './lockparts.js';
import { tor, cyl } from './lockgeo.js';
import { robotMat } from './robot.js';
import { EMO } from './lockmat.js';
import { STAFF } from '../sim/staff.js';

const SCALE = 1.5;   // kit robot ~0.7 m -> ~1 m helper
function buildGeo() {
  const parts = [], M = (p, r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(s, s, s));
  const t = torsoCube(), h = headCrt();
  parts.push([t.geo, M([0, 0, 0])], [h.geo, M([0, t.neck, 0])], [antennaWhip(), M([0.1, t.neck + h.top - 0.01, -0.02])]);
  for (const s of [-1, 1]) {
    parts.push([piston(0.022, 0.2), M([s * 0.19, 0.24, 0.02], [Math.PI, 0, -s * 0.25])]);   // upper arm hanging down, slightly out
    parts.push([claw(R.B), M([s * 0.24, 0.04, 0.03], [0, 0, -s * 0.25], 1.6)]);
  }
  parts.push([tor(0.16, 0.022, R.DARK, 8, 24), M([0, -0.06, 0], [Math.PI / 2, 0, 0])], [cyl(0.12, 0.12, 0.012, R.GLOW, 20), M([0, -0.07, 0])]);
  let nv = 0, ni = 0; for (const [g] of parts) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), op = new Float32Array(nv * 3), reg = new Float32Array(nv), idx = new Uint32Array(ni);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(); let k = 0, o = 0;
  for (const [g, m] of parts) {
    nm.getNormalMatrix(m); const P = g.attributes.position, N = g.attributes.normal, G = g.attributes.aReg, I = g.index.array, base = k;
    for (let i = 0; i < P.count; i++, k++) {
      v.fromBufferAttribute(P, i); op.set([v.x, v.y, v.z], k * 3); v.applyMatrix4(m); pos.set([v.x, v.y, v.z], k * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nrm.set([v.x, v.y, v.z], k * 3); reg[k] = G.getX(i);
    }
    for (let i = 0; i < I.length; i++) idx[o++] = I[i] + base;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aOP', new THREE.BufferAttribute(op, 3)); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.scale(SCALE, SCALE, SCALE); g.computeBoundingSphere();
  return g;
}

export class StaffView {
  constructor(scene) { this.scene = scene; this.geo = null; this.views = []; this.t = 0; }
  update(dt, game) {
    const bots = game.staff.bots; this.t += dt;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i]; let v = this.views[i];
      if (!b.hired) { if (v) v.mesh.visible = false; continue; }
      if (!v) {
        if (!this.geo) this.geo = buildGeo();
        const mat = robotMat(STAFF.paints[i % STAFF.paints.length], 21 + i);
        const mesh = new THREE.Mesh(this.geo, mat); mesh.name = 'StaffRobot' + i; this.scene.add(mesh);
        v = this.views[i] = { mesh, mat, yaw: 0, face: -1 };
      }
      const m = v.mesh, dig = b.state === 'dig', bob = Math.sin(this.t * 3 + i * 1.7) * 0.06;
      m.visible = true;
      // the sim point is the hover point; the robot hangs under it (claws at the money when digging)
      m.position.set(b.pos[0], b.pos[1] - 1.05 + bob + (dig ? Math.sin(this.t * 14 + i) * 0.05 : 0), b.pos[2]);
      let dy = (b.heading || 0) - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); v.yaw += dy * Math.min(1, dt * 6);
      m.rotation.set(dig ? 0.25 : 0.08, v.yaw, 0);
      const face = b.full || b.value > 0 ? EMO.happy : dig ? EMO.strain : EMO.neutral;
      if (face !== v.face) { v.face = face; const u = v.mat.userData.u; if (u && u.uFace) u.uFace.value.y = face; }
    }
  }
}
