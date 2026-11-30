// Drop 10 reskin (owner override): the thief is the Lóc Cóc / Last Outlet delivery robot, built from the Xưởng Robot
// Lóc Cóc kit's own parts (lockparts.js: cube torso, pelvis, CRT head with the LED face, whip antenna, piston limbs,
// joints, boots, the 'claw' two-jaw gripper, the delivery crate) and its material (lockmat.js: worn olive-khaki paint
// with chips and scratches, the LED screen face, amber glow). The parts are placed on the PlayerAvatar's own skeleton,
// each one skinned 100 % to one bone and merged into ONE SkinnedMesh with ONE material, so every clip and procedural
// pose (arrest mugshot, cell, co-op locomotion, emotes, tools in hand) keeps working.
// First person: robotArm() turns a viewmodel glove into a robot forearm + the kit's claw; the two jaws are rigid meshes
// on the palm that close as the glove's thumb / middle fingers curl (the HandRig pose still drives the bones).
import * as THREE from 'three';
import { botMat, EMO } from './lockmat.js';
import { R, torsoCube, pelvisPart, headCrt, antennaWhip, clawBall, clawJaw, footBoot, piston, rod, joint, crate, PAINTS, palette } from './lockparts.js';

export { PAINTS };
const EYE = 0xc8ff9a;   // the kit scheme 'Ô liu gạch' eye colour (pale green LED)

// one robot material (the kit's botMat) with the delivery robot's palette; name kept for remotes.js / tests
export function robotMat(paint = PAINTS[0], seed = 7) {
  const m = botMat(palette(paint), { wear: 0.55, seed, dirt: 0.55, eye: EYE });
  const u = m.userData.u, f = headCrt().face;
  u.uFace.value.set(f.mode, EMO.neutral, 0, 0); u.uScr.value.set(...f.scr); u.uFace2.value.set(f.led, f.mouth, 0, 0);
  m.name = 'RobotPaint'; m.userData.lock = true;
  return m;
}
export function setRobotPaint(m, hex) { const u = m.userData.u; if (!u) return; u.uPal.value[0].setHex(hex); u.uPal.value[9].setHex(hex); }
// the local player's CUSTOMIZE look and seat (set by main; the arrest stage paints that seat's suspect with it)
export const LOCAL_LOOK = { look: null, seat: 0, P: null, L: null };
// drop 14 CUSTOMIZE: a cosmetic look on a robot material: paint = body, livery = trim + accent glow (js/sim/cosmetics.js)
export function setRobotLook(m, look, P, L) {
  const u = m && m.userData.u; if (!u || !look) return;
  const p = P[look.paint] || P[0], l = L[look.livery] || L[0], S = 'srgb', v = u.uPal.value;
  v[0].setRGB(p[1][0], p[1][1], p[1][2], S); v[9].setRGB(p[1][0], p[1][1], p[1][2], S); v[10].setRGB(p[2][0], p[2][1], p[2][2], S);
  v[1].setRGB(l[1][0], l[1][1], l[1][2], S); v[6].setRGB(l[2][0], l[2][1], l[2][2], S);
}

// ---- placement helpers ----
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
// basis with +y along d, +z toward fwd (made perpendicular), origin o, uniform scale k
function basis(o, d, fwd, k = 1) {
  _y.copy(d).normalize(); _z.copy(fwd).addScaledVector(_y, -fwd.dot(_y));
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z); _z.normalize(); _x.crossVectors(_y, _z).normalize();
  return new THREE.Matrix4().makeBasis(_x.clone().multiplyScalar(k), _y.clone().multiplyScalar(k), _z.clone().multiplyScalar(k)).setPosition(o);
}

// merge kit pieces { g (indexed, position/normal/aReg in kit part space), m (part -> bone local), bone } into one skinned
// geometry on body's skeleton. aOP keeps the part-space position for the material (wear noise, LED face).
function mergeSkinned(body, parts, bindW, mat) {
  const bones = body.skeleton.bones;
  const bmi = body.bindMatrix.clone().invert(), toBind = bones.map((b, i) => bmi.clone().multiply(bindW[i]));
  let nv = 0, ni = 0; for (const p of parts) { nv += p.g.attributes.position.count; ni += p.g.index.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), op = new Float32Array(nv * 3), reg = new Float32Array(nv), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let k = 0, o = 0; const v = new THREE.Vector3(), M = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const p of parts) {
    M.multiplyMatrices(toBind[p.bone], p.m); nm.getNormalMatrix(M);
    const P0 = p.g.attributes.position, N0 = p.g.attributes.normal, G0 = p.g.attributes.aReg, I0 = p.g.index.array, base = k;
    for (let i = 0; i < P0.count; i++, k++) {
      v.fromBufferAttribute(P0, i); op[k * 3] = v.x; op[k * 3 + 1] = v.y; op[k * 3 + 2] = v.z;
      v.applyMatrix4(M); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
      v.fromBufferAttribute(N0, i).applyMatrix3(nm).normalize(); nrm[k * 3] = v.x; nrm[k * 3 + 1] = v.y; nrm[k * 3 + 2] = v.z;
      reg[k] = G0.getX(i); si[k * 4] = p.bone; sw[k * 4] = 1;
    }
    for (let i = 0; i < I0.length; i++) idx[o++] = I0[i] + base;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aOP', new THREE.BufferAttribute(op, 3)); g.setAttribute('aReg', new THREE.BufferAttribute(reg, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  body.geometry.dispose(); body.geometry = g; body.material = mat;
  body.visible = true; body.frustumCulled = false; body.userData.robot = true;
  return { mesh: body, paint: mat, setPaint: (hex) => setRobotPaint(mat, hex), verts: k, tris: ni / 3 };
}

// a plain (unskinned) mesh of one kit geometry with aOP, placed by m
function kitMesh(g, m, mat) {
  const c = g.clone(); c.setAttribute('aOP', c.attributes.position.clone()); c.applyMatrix4(m);
  const mesh = new THREE.Mesh(c, mat); mesh.frustumCulled = false; return mesh;
}

// robotify(root): replace the PlayerAvatar "Body" SkinnedMesh under root by the robot (same skeleton). opts.paint: hex.
export function robotify(root, opts = {}) {
  let body = null; root.traverse(o => { if (!body && o.isSkinnedMesh && /^Body/.test(o.name)) body = o; });
  if (!body) root.traverse(o => { if (!body && o.isSkinnedMesh) body = o; });
  if (!body) return null;
  const sk = body.skeleton, bones = sk.bones, idx = new Map(bones.map((b, i) => [b.name.replace(/_\d+$/, '').replace(/\.\d+$/, ''), i]));
  const bindW = bones.map((b, i) => sk.boneInverses[i].clone().invert());
  const bp = (n) => idx.has(n) ? new THREE.Vector3().setFromMatrixPosition(bindW[idx.get(n)]) : null;
  const toLocal = (n, v, dir = false) => { const inv = sk.boneInverses[idx.get(n)]; return dir ? v.clone().transformDirection(inv) : v.clone().applyMatrix4(inv); };
  const hips = bp('Hips'), head = bp('Head'), chest = bp('Chest') || bp('Spine'), neck = bp('Neck') || head;
  const up = new THREE.Vector3().subVectors(head, hips).normalize();
  const sideRaw = new THREE.Vector3().subVectors(bp('UpperArm_R') || bp('Shoulder_R'), bp('UpperArm_L') || bp('Shoulder_L'));
  // forward: the Avatar node faces its -Z (avatarpose.js), carried into bind space through the hips
  root.updateMatrixWorld(true);
  const av = root.getObjectByName('Avatar') || root, hb = bones[idx.get('Hips')];
  const wf = av.getWorldDirection(new THREE.Vector3()).negate();
  const X = bindW[idx.get('Hips')].clone().multiply(hb.matrixWorld.clone().invert());
  let fwd = wf.transformDirection(X); fwd.addScaledVector(up, -fwd.dot(up)).normalize();
  if (fwd.lengthSq() < 0.5) fwd = new THREE.Vector3().crossVectors(up, sideRaw).normalize();
  const S = head.distanceTo(hips) / 0.55;   // 1 on the thief (hips -> head 0.55 m)
  const parts = [], has = (n) => idx.has(n);
  // a kit part with +y = robot up, +z = robot forward, origin at bind point p, scale k, on bone n (offset in robot axes)
  const put = (n, g, p, k, off = [0, 0, 0]) => {
    if (!has(n) || !g) return;
    const side = new THREE.Vector3().crossVectors(up, fwd).normalize();
    const o = p.clone().addScaledVector(side, off[0] * S).addScaledVector(up, off[1] * S).addScaledVector(fwd, off[2] * S);
    const m = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[idx.get(n)], basis(o, up, fwd, k * S));
    parts.push({ g, m, bone: idx.get(n) });
  };
  // a limb piece from a to b (bind points) on bone n: kit geometry along +y from 0 to len (built at real size)
  const limb = (n, a, b, g) => { if (!has(n) || !a || !b) return; const m = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[idx.get(n)], basis(a, new THREE.Vector3().subVectors(b, a), fwd, 1)); parts.push({ g, m, bone: idx.get(n) }); };
  const L = (a, b) => a.distanceTo(b);

  // ---- pelvis, waist, cube torso, delivery crate on the back ----
  const T = torsoCube(), kT = 1.3, PV = pelvisPart(T.w);
  put('Hips', PV.geo, hips, kT, [0, 0.02, 0]);
  if (has('Spine')) put('Spine', joint(0.05, R.DARK), bp('Spine'), 1, [0, 0.02, 0]);
  const tb = has('Chest') ? 'Chest' : 'Spine', tBase = hips.clone().addScaledVector(up, 0.07 * S);
  put(tb, T.geo, tBase, kT);
  put(has('Bag') ? 'Bag' : tb, crate(0.36, 0.3, 0.2), tBase, 1, [0, 0.21, -(0.13 * kT + 0.115)]);
  // ---- neck, CRT head with the LED face, whip antenna ----
  if (has('Neck')) limb('Neck', neck.clone().addScaledVector(up, -0.03 * S), head.clone().addScaledVector(up, 0.02 * S), rod(0.028 * S, L(neck, head) + 0.05 * S));
  const Hd = headCrt(), kH = 1.25;
  put('Head', Hd.geo, head, kH, [0, 0.0, 0.01]);
  const mt = Hd.mounts[2]; put('Head', antennaWhip(), head, kH, [mt[0] * kH, mt[1] * kH, mt[2] * kH + 0.01]);
  // ---- arms: shoulder ball, piston upper + lower arm, elbow joint, the claw gripper ----
  for (const sd of ['L', 'R']) {
    const ua = bp('UpperArm_' + sd), la = bp('LowerArm_' + sd), ha = bp('Hand_' + sd);
    if (!ua || !la || !ha) continue;
    put('UpperArm_' + sd, joint(0.05, R.DARK), ua, 1);
    limb('UpperArm_' + sd, ua, la, piston(0.03 * S, L(ua, la)));
    put('LowerArm_' + sd, joint(0.042, R.CHROME), la, 1);
    limb('LowerArm_' + sd, la, ha, piston(0.027 * S, L(la, ha)));
    // claw: kit -y along the arm, the jaws open front / back (they grip the placard's edge), scale 2.5
    const n = 'Hand_' + sd, d = new THREE.Vector3().subVectors(ha, la).normalize().negate();
    const m = new THREE.Matrix4().multiplyMatrices(sk.boneInverses[idx.get(n)], basis(ha, d, new THREE.Vector3().crossVectors(up, fwd), 2.5 * S));
    // basis: +y = up the arm (fingers at -y), +z = side, +x = forward / back: the jaws (kit x) open front-back
    parts.push({ g: clawBall(), m, bone: idx.get(n) });
    for (const s of [-1, 1]) parts.push({ g: clawJaw(s, R.A), m: m.clone().multiply(new THREE.Matrix4().makeRotationZ(-s * 0.18)), bone: idx.get(n) });
  }
  // ---- legs: piston thigh + shin, knee joint, boots ----
  for (const sd of ['L', 'R']) {
    const ul = bp('UpperLeg_' + sd), ll = bp('LowerLeg_' + sd), ft = bp('Foot_' + sd);
    if (!ul || !ll || !ft) continue;
    put('UpperLeg_' + sd, joint(0.045, R.CHROME), ul, 1);
    limb('UpperLeg_' + sd, ul, ll, piston(0.04 * S, L(ul, ll)));
    put('LowerLeg_' + sd, joint(0.045, R.DARK), ll, 1);
    limb('LowerLeg_' + sd, ll, ft, piston(0.036 * S, L(ll, ft)));
    put('Foot_' + sd, footBoot(R.B).geo, ft, Math.max(1.4, Math.abs(ft.dot(up)) / 0.05));   // kit sole at -0.05: ankle height / 0.05
  }
  const r = mergeSkinned(body, parts, bindW, robotMat(opts.paint ?? PAINTS[0]));
  // the thief's own extras (tux front, supporter badge) and the other primitives of the body are hidden
  root.traverse(o => { if (o !== body && o.isMesh && /^(TuxFront|SupporterBadge|Body)/.test(o.name)) { o.visible = false; o.userData.robotHidden = true; } });
  return r;
}

// First-person robot arm on a viewmodel glove (bones Forearm, Palm, Thumb1-3, Index1-3, Middle1-3, ...): the glove mesh
// becomes a skinned robot forearm (kit piston + elbow band joint) and the claw's wrist ball; the claw's two jaws are
// rigid meshes on a pivot under the Palm bone. updateJaws() closes each jaw by its finger's curl (thumb jaw <- Thumb1/2,
// finger jaw <- Middle1/2), so HandRig's grip pose and the tools' fixed grips close the clamp. No human glove is drawn.
export function robotArm(glove, opts = {}) {
  const paintHex = opts.paint ?? PAINTS[0], lift = opts.lift ?? 0;   // lift: the held fan's seat height over the palm (bind units)
  const sk = glove.skeleton, bones = sk.bones, idx = new Map(bones.map((b, i) => [b.name.replace(/_\d+$/, ''), i]));
  const bindW = bones.map((b, i) => sk.boneInverses[i].clone().invert());
  const bp = (n) => idx.has(n) ? new THREE.Vector3().setFromMatrixPosition(bindW[idx.get(n)]) : null;
  const pa = bp('Palm') || bp('Wrist'), mid = bp('Middle1'), ix = bp('Index1'), pk = bp('Pinky1'), th = bp('Thumb3') || bp('Thumb2');
  if (!pa || !mid || !idx.has('Palm')) return null;
  const along0 = new THREE.Vector3().subVectors(mid, pa).normalize(), side = ix && pk ? new THREE.Vector3().subVectors(ix, pk).normalize() : new THREE.Vector3(1, 0, 0);
  let nrm = new THREE.Vector3().crossVectors(along0, side).normalize();
  // the palm side: the thumb end lies on it
  if (th && th.clone().sub(pa).dot(nrm) < 0) nrm.negate();
  const sz = mid.distanceTo(pa);   // palm length: the scale of everything below
  const mat = robotMat(paintHex, 11), parts = [], B = (n) => idx.get(n);
  const fb = idx.has('Forearm') ? 'Forearm' : 'Palm';
  const back = pa.clone().addScaledVector(along0, -sz * 6.5), wr = pa.clone().addScaledVector(along0, -sz * 0.35);
  const mOf = (n, M) => new THREE.Matrix4().multiplyMatrices(sk.boneInverses[B(n)], M);
  // forearm: the kit piston laid from the wrist back (its khaki sleeve is the part on screen, the chrome rod runs on
  // toward the elbow off screen), and a dark wrist collar
  parts.push({ g: piston(sz * 0.42, back.distanceTo(wr)), m: mOf(fb, basis(wr, along0.clone().negate(), nrm)), bone: B(fb) });
  parts.push({ g: rod(sz * 0.46, sz * 0.5), m: mOf('Palm', basis(wr.clone().addScaledVector(along0, -sz * 0.2), along0, nrm)), bone: B('Palm') });
  // the claw: kit -y toward the fingers, kit x (jaw opening) along the palm normal, scale so the jaw tips reach the
  // middle finger's middle joint (kit tip at y -0.067)
  // the claw's centre line is lifted to the fan's seat so the held coins sit between the jaws
  const k = (sz * 1.45) / 0.067, cm = basis(pa.clone().addScaledVector(nrm, lift), along0.clone().negate(), side, k);   // +y = back up the arm, +z = side
  // kit x of this basis = y x z = (-along0) x side = +/- nrm; turn it half round its y so kit +x is the palm side
  const kx = new THREE.Vector3().setFromMatrixColumn(cm, 0).normalize();
  if (kx.dot(nrm) < 0) cm.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  parts.push({ g: clawBall(), m: mOf('Palm', cm), bone: B('Palm') });
  const r = mergeSkinned(glove, parts, bindW, mat);
  // jaws: pivots at the wrist ball under the Palm bone (its local frame = bind frame via boneInverse)
  const palm = bones[B('Palm')], jaws = [];
  // a bone's bind-pose local rotation (parent bind^-1 x bind): the open hand, whatever pose the glb rests in
  const bindLocal = (b) => { if (!b) return null; const i = bones.indexOf(b), pi = bones.indexOf(b.parent); if (i < 0 || pi < 0) return b.quaternion.clone();
    const m = bindW[pi].clone().invert().multiply(bindW[i]), q = new THREE.Quaternion(); m.decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };
  const pivotM = mOf('Palm', cm);
  for (const s of [1, -1]) {   // +1: palm side = the thumb's jaw; -1: the back = the fingers' jaw
    const pivot = new THREE.Group(); pivot.name = 'Jaw' + (s > 0 ? 'Thumb' : 'Finger');
    pivotM.decompose(pivot.position, pivot.quaternion, pivot.scale);
    const jm = kitMesh(clawJaw(s, R.A), new THREE.Matrix4(), mat);
    pivot.add(jm); palm.add(pivot);
    const f = s > 0 ? 'Thumb' : 'Middle', b1 = bones[B(f + '1')], b2 = bones[B(f + '2')];
    jaws.push({ pivot, q0: pivot.quaternion.clone(), s, full: s > 0 ? 0.75 : 1.7, b1, b2, r1: bindLocal(b1), r2: bindLocal(b2) });
  }
  r.jaws = jaws; r.updateJaws = (close) => updateJaws(jaws, close);
  updateJaws(jaws);
  return r;
}
// jaw opening from the finger's curl: the angle of joints 1 + 2 away from their bind rotation (open hand). The kit's
// claw shape (0 rad) is the closed pincer: it is reached at the HandRig hold pose and the tools' fixed grips; a relaxed
// hand (curl ~0.3 rad) opens each jaw ~0.3 rad. full: the curl that closes the jaw (thumb chain curls less)
const _qa = new THREE.Quaternion(), _zAx = new THREE.Vector3(0, 0, 1);
function curlOf(b, r) { if (!b || !r) return 0; _qa.copy(r).invert().multiply(b.quaternion); return 2 * Math.acos(Math.min(1, Math.abs(_qa.w))); }
// close (0..1, optional): the grip intent when the caller knows it (the hand tool's hold blend): the HandRig contact
// solve opens the fingers behind the held fan, but the clamp stays shut on it
function updateJaws(jaws, close = null) {
  for (const J of jaws) {
    const k = close != null ? close : Math.min(1, (curlOf(J.b1, J.r1) + curlOf(J.b2, J.r2)) / J.full);
    const a = 0.4 * (1 - k);
    J.pivot.quaternion.copy(J.q0).multiply(_qa.setFromAxisAngle(_zAx, J.s * a));   // a jaw at kit +x opens away from x = 0 by turning +z
  }
}
