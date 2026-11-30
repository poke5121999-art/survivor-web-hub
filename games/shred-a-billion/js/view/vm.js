// First-person viewmodel: Toolbelt/Sway/{Hand,Bucket,Shovel,Vacuum} from the original prefab (art/vm).
import { V } from '../rev.js';
// The original drives these with ToolMotion springs; here a light procedural version: walk bob, look lag,
// hand dart on grab, bucket dip on scoop, shovel wind-up/thrust from the sim phase, vacuum shake by spin,
// tool tilt while pouring, drop/raise on tool swap. Held_0..23 bills show how full the hand is.
import * as THREE from 'three';
import { loadGLB } from './gltf.js';
import { buildMaterial } from './scenegraph.js';
import { coinGeometry, coinAtlas, coinify, tierGeometry, isGemTier, gemify } from './coin.js';
import { robotArm } from './robot.js';

const NAMES = ['Hand', 'Bucket', 'Shovel', 'Vacuum'];
// HandTool scene values (mb, Player/CameraPivot/.../Hand): hold pose and held-bill fan
// drop 11 rigid handful, in claw kit units (jaw tips at y -0.067, wrist ball r 0.017): disc radius / thickness, stack step,
// centre height, jitter, tilt; the jaw opening for the stack [inferred to clear the jaws, checked by ~/shred-ref/dbg11 clip probe]
const GRIP = { r: 0.027, h: 0.0062, step: 0.0066, y: -0.06, jit: 0.0025, tilt: 0.04, open0: 0.03, openPer: 0.034 };   // drop 12 C2: coin 11.5 % of its diameter thick (was 6 %)
const HT = { holdArm: [-4, 10, 0], holdArmPos: [0, 0.01, 0], holdWrist: [-38, -6, -90], fanStep: 13, fanMax: 88, heldShown: 5, heldSize: 0.9, slotEuler: [0, -90, 0],
  poseRelaxed: { Thumb: 0.14, Index: 0.08, Middle: 0.12, Ring: 0.18, Pinky: 0.24 }, poseHold: { Thumb: 0.74, Index: 0.76, Middle: 0.82, Ring: 0.88, Pinky: 0.92 } };
const D2R = Math.PI / 180;
// Unity local Euler (degrees, applied Z then X then Y) -> three.js quaternion under the z-flip
function uq(e) {
  const qz = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), e[2] * D2R);
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), e[0] * D2R);
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e[1] * D2R);
  const q = qy.multiply(qx).multiply(qz);
  return new THREE.Quaternion(-q.x, -q.y, q.z, q.w);
}
// HandTool fan/seat values (mb, .../Toolbelt/Sway/Hand): FaceFan + PlaceSlot + the palm seat
const FAN = { up: [0.6, 1.0], tilt: 12, inset: 0.22, minLayer: 0.0025, stackBehind: 0.6, slotThick: 0.002, seatAlong: 0.45, seatLift: 1.25, seatTurn: 1,
  padR: 0.011, contactOpen: 90, contactOpenThumb: 90 };
// contactOpen is 30 in the data; with this rig's 49-68 degree hold curl, 30 degrees per joint still leaves the index
// and middle ends 7-10 cm in front of the seated bills (measured), which is the "fingers through the fan" the owner
// reported; the original also seats against measured pad radii we do not have, so the web opens each joint as far as
// needed (up to 90, i.e. straight) until every finger end is behind the bills [deviation; play_test checks it]   // padR: HandTool measures finger pad radii from the glove mesh at runtime (padPercentile 0.98); 11 mm is that radius on this glove [inferred]
// HandRig (mb, .../Hand/Model/Arm): joints[f*3+j], f = thumb, index, middle, ring, pinky; JointRotation =
// rest * AngleAxis(spread, spreadAxis[f]) (j = 0 only) * AngleAxis(JointDegrees(f, j) * pose[f], curlAxis)
const RIG = {
  fingers: ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'],
  curl: [[-0.510643, 0, 0.859793], [-0.534297, 0, 0.845297], [-0.553453, 0.099595, 0.826904], [-0.999351, 0, -0.03602], [-0.999272, 0, -0.038164], [-0.999272, 0.005312, -0.037793],
    [-0.999296, 0, -0.037523], [-0.999181, 0, -0.04046], [-0.999181, 0.006329, -0.039962], [-0.999257, 0, -0.038537], [-0.999074, 0, -0.043024], [-0.999074, 0.00747, -0.042371],
    [-0.999239, 0, -0.039009], [-0.998951, 0, -0.045799], [-0.998951, 0.008738, -0.044957]],
  spread: [[0.068858, 0, -0.997626], [0.03445, 0, -0.999406], [-0.038074, 0, 0.999275], [-0.03869, 0, 0.999251], [-0.041032, 0, 0.999158]],
  spreadWeights: [1.0, 1.5, 0.35, 0.6, 1.4], curlDegrees: [64, 90, 62], thumbDegrees: [26, 40, 48], spreadDegrees: 11, thumbOutDegrees: 28,
  // HandPose fields per finger + spread / thumbOut (HandTool.poseRelaxed / poseHold)
  relaxed: [0.14, 0.08, 0.12, 0.18, 0.24, 0.35, 0.35], hold: [0.74, 0.76, 0.82, 0.88, 0.92, -0.1, 0.12] };
// Unity AngleAxis(t, a) is AngleAxis(t, (-ax, -ay, az)) in three.js under the z-flip
// HandTool reach timing (anticipateTime 0.04, dartTime 0.08 with dartEaseIn 2.2, settleTime 0.035, returnTime 0.26) and
// reachDepth 0.48 m; the anticipation pulls back by anticipatePos' 3.5 cm
const REACH = { a: 0.04, d: 0.08, s: 0.035, r: 0.26, depth: 0.48, back: -0.07, ease: 2.2 };
function reachCurve(t) {
  const R = REACH;
  if (t < R.a) return R.back * (t / R.a);
  if ((t -= R.a) < R.d) { const u = t / R.d; return R.back + (1 - R.back) * (1 - Math.pow(1 - u, R.ease)); }
  if ((t -= R.d) < R.s) return 1;
  if ((t -= R.s) < R.r) { const u = t / R.r; return 1 - u * u * (3 - 2 * u); }
  return 0;
}
const uAxis = (a) => new THREE.Vector3(-a[0], -a[1], a[2]).normalize();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qI = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _m1 = new THREE.Matrix4();

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(80, 1, 0.01, 20);   // ToolService.viewmodelFov 80, fovMatch 1
    this.scene.add(new THREE.HemisphereLight(0xfff2e0, 0x4a3f38, 2.2));
    const d = new THREE.DirectionalLight(0xfff0d8, 1.6); d.position.set(0.6, 1.5, 0.8); this.scene.add(d);
    this.t = 0; this.dart = 0; this.dip = 0; this.drop = 0; this.lagX = 0; this.lagY = 0;
    this.shown = -1;
    this.reachT = 1; this.reachAt = [0, 0, 0]; this.reachOn = false;
  }
  async load(base) {
    const meta = await fetch(base + 'toolbelt.json' + V).then(r => r.json());
    const mats = meta.materials.map(m => buildMaterial(base, m));
    const g = await loadGLB(base + 'toolbelt.glb' + V);
    g.scene.traverse(o => {
      if (o.isMesh) {
        const i = g.parser.json.materials.findIndex(x => x.name === o.material.name);
        if (i >= 0) o.material = mats[i];
        o.frustumCulled = false;
        if (o.userData && o.userData.rendererEnabled === false && !/^Held_/.test(o.name)) o.visible = false;
      }
    });
    this.root = g.scene;
    this.scene.add(this.root);
    this.sway = this.root.getObjectByName('Sway');
    this.tools = NAMES.map(n => this.sway.children.find(c => c.name === n));
    for (const c of this.sway.children) c.visible = false;
    this.models = this.tools.map(t => t && (t.children.find(c => c.name === 'Model') || t));
    this.base = this.models.map(m => m && { p: m.position.clone(), r: m.rotation.clone() });
    this.held = [];
    this.root.traverse(o => { const m = /^Held_(\d+)$/.exec(o.name); if (m) this.held[+m[1]] = o; });
    for (const h of this.held) if (h) h.visible = false;
    this.swayBase = this.sway.position.clone();
    const hand = this.tools[0];
    // GLTFLoader makes duplicate names unique ("Arm_1"), so match the base name inside the Hand subtree
    const find = (n) => { let r = null; hand.traverse(o => { if (!r && new RegExp('^' + n + '(_\\d+)?$').test(o.name)) r = o; }); return r; };
    this.model = this.models[0]; this.wrist = find('Wrist'); this.fan = find('Fan'); this.holdPoint = find('HoldPoint'); this.grabPoint = find('GrabPoint');
    this.modelRest = this.model.quaternion.clone(); this.wristRest = this.wrist.quaternion.clone();
    this.qHoldArm = uq(HT.holdArm); this.qHoldWrist = uq(HT.holdWrist); this.qSlot = uq(HT.slotEuler);
    // HandRig joints in rig order, with their curl / spread axes already in three.js space
    this.joints = [];
    RIG.fingers.forEach((fn, f) => { for (let j = 0; j < 3; j++) { const o = find(fn + (j + 1)); this.joints.push({ o, f, j, rest: o.quaternion.clone(), curl: uAxis(RIG.curl[f * 3 + j]), spread: j === 0 ? uAxis(RIG.spread[f]) : null,
      deg: (f === 0 ? RIG.thumbDegrees : RIG.curlDegrees)[j] }); } });
    this.pose = new Float32Array(7); this.open = new Float32Array(5);
    this.tips = RIG.fingers.map(fn => find(fn + '3_end') || find(fn + '3'));
    // bill length for PlaceSlot's (0.5 - fanInset) * slotLen pivot: the longest side of the held bill mesh
    const h0 = this.held[0]; let len = 0.15;
    if (h0) { h0.updateMatrixWorld(true); const bb = new THREE.Box3(); h0.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox); } }); const sz = bb.getSize(new THREE.Vector3()); len = Math.max(sz.x, sz.y, sz.z) || len; }
    this.billLen = len;
    // drop 11: coin materials shared by the handful, the bucket fill and the shovel load: [metal, gilt, gem]. The tier
    // material (copper .. ruby) rides the geometry's colour attribute (coin.js tierGeometry), gem tiers draw with the
    // gemified material (inner glow + twinkling glints, strong specular)
    const mk = (gilt, gem) => { const m = new THREE.MeshPhongMaterial({ map: coinAtlas(gilt), vertexColors: true, shininess: gem ? 160 : 70,
      specular: gem ? 0xcfd8e0 : 0x8a8a8a, emissive: gilt ? 0x4a3600 : 0x000000 }); return gem ? gemify(m) : m; };
    this.coinMat = [mk(false, false), mk(true, false), mk(false, true)];
    for (const hb of this.held) if (hb) hb.visible = false;   // the banknote fan slots are not used any more (handful below)
    this.heldGold = 0;
    coinify(this.root);   // bucket fill, shovel load
    // Bug 8 (drop 10): the bucket's FillBills (13 stacks, BucketTool.fillBills) rise with the bag fill and the shovel's
    // Load bills (6, ShovelTool.loadBills) show what the blade carries. Two shared materials (plain / gilt coin), no
    // allocation per frame; bottom-first order by height inside the bucket, name order on the blade.
    const kids = (tool, name) => { let g = null; this.tools[tool].traverse(o => { if (!g && o.name.replace(/_\d+$/, '') === name) g = o; }); return g ? g.children.filter(c => c.isMesh) : []; };
    this.fillBills = kids(1, 'FillBills').sort((a, b) => a.position.y - b.position.y);
    this.loadBills = kids(2, 'Load').sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
    this.billMat = this.coinMat;
    for (const b of [...this.fillBills, ...this.loadBills]) { b.visible = false; b.material = this.coinMat[0]; b.userData.s0 = b.scale.x;
      const g0 = b.userData.coinBase || b.geometry; b.userData.geo = [0, 1].map(gl => [0, 1, 2, 3, 4, 5].map(t => tierGeometry(g0, t, !!gl))); }
    this.fillTier = new Int8Array(this.fillBills.length); this.loadTier = new Int8Array(this.loadBills.length);
    this.fillPop = new Float32Array(this.fillBills.length * 2); this.loadPop = new Float32Array(this.loadBills.length * 2);
    this.fill = 0; this.load = 0; this.loadGilt = 0; this.loadT = 9;
    // drop 10 reskin (owner override): every glove + cuff + sleeve becomes the Lóc Cóc robot arm on the same skeleton: a
    // piston forearm + the kit's claw gripper (robot.js robotArm); no human glove is drawn in any pose
    const arms = new Map();
    this.root.traverse(o => { if (o.isSkinnedMesh && /^Glove/.test(o.name)) { const k = o.skeleton; if (!arms.has(k)) arms.set(k, []); arms.get(k).push(o); } });
    this.robotArms = 0; this.arms = [];
    for (const [, ms] of arms) { const r = robotArm(ms[0], { lift: FAN.padR * FAN.seatLift }); if (!r) continue; this.robotArms++; this.arms.push(r); r.tool = this.tools.findIndex(t => t && t.getObjectById(r.mesh.id)); r.isHand = r.tool === 0; for (const m of ms.slice(1)) m.visible = false; }
    // drop 11 (owner: "đồng xu cứng hơn tờ tiền", coins poked through the claw): the held money is a RIGID handful of
    // coins stacked between the claw's jaws, in the claw's own frame (the jaw pivots' frame: kit x = the jaw opening axis,
    // -y toward the jaw tips), so it can never leave the gripper. heldShown coins, each a disc on the jaw axis with a small
    // fixed jitter; the jaws open just enough for the stack (updateJaws close below)
    this.held = []; this.heldMeshes = [];
    const handArm = this.arms.find(r => r.isHand);
    if (handArm) {
      const J = handArm.jaws[0];
      this.grip = new THREE.Group(); this.grip.name = 'CoinGrip';
      this.grip.position.copy(J.pivot.position); this.grip.quaternion.copy(J.q0); this.grip.scale.copy(J.pivot.scale); J.pivot.parent.add(this.grip);
      const cg = coinGeometry({ r: GRIP.r, h: GRIP.h, seg: 16 }); cg.translate(0, -GRIP.h / 2, 0); cg.rotateZ(-Math.PI / 2);   // face normal -> kit +x
      this.heldGeo = [0, 1].map(gl => [0, 1, 2, 3, 4, 5].map(t => tierGeometry(cg, t, !!gl)));
      let sd = 17; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647) - 0.5;
      for (let i = 0; i < HT.heldShown; i++) {
        const m = new THREE.Mesh(this.heldGeo[0][0], this.coinMat[0]); m.name = 'HeldCoin_' + i; m.visible = false; m.frustumCulled = false;
        m.position.set(0, GRIP.y + rnd() * 2 * GRIP.jit, rnd() * 2 * GRIP.jit); m.rotation.set(rnd() * 6.28, rnd() * 2 * GRIP.tilt, rnd() * 2 * GRIP.tilt, 'XYZ');
        this.grip.add(m); this.held.push(m); this.heldMeshes.push([m]);
      }
    }
    this.heldTier = new Int8Array(HT.heldShown); this.heldN = 0;
    this.hold = 0;
    return this;
  }
  // which tier each of n shown coins is: proportional to the per-tier counts, low tiers first (back of the stack / bottom
  // of the bucket), high tiers on top. No allocation.
  tierSplit(counts, n, out) {
    let tot = 0; for (let t = 0; t < 6; t++) tot += counts[t] > 0 ? counts[t] : 0;
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n * tot; let acc = 0, t = 0; for (; t < 5; t++) { acc += counts[t] > 0 ? counts[t] : 0; if (f < acc) break; } out[k] = t; }
  }
  // HandTool.FaceFan + palm seat: the fan faces the camera (LookRotation(forward = camera-space fanUp projected
  // off the view ray, upwards = toward the camera)) tilted by fanTilt, the wrist turns so the palm's HoldPoint up
  // meets the fan's up (seatTurn), and the fan sits on the palm between the knuckles and the finger ends, lifted by
  // the finger pad radius x seatLift. No allocation: module temporaries only.
  faceFan(h) {
    const fan = this.fan, cam = this.camera;
    this.tools[0].updateWorldMatrix(true, true);
    const fanPos = _v1.setFromMatrixPosition(fan.matrixWorld);
    const toCam = _v2.setFromMatrixPosition(cam.matrixWorld).sub(fanPos).normalize();
    const up = _v3.set(FAN.up[0], FAN.up[1], 0).transformDirection(cam.matrixWorld);
    up.addScaledVector(toCam, -up.dot(toCam)).normalize();
    // three.js local axes under the z-flip: +Y = Unity up (toward the camera), -Z = Unity forward (fanUp)
    const zAx = _v4.copy(up).negate(), xAx = _v5.crossVectors(toCam, zAx).normalize();
    _m1.makeBasis(xAx, toCam, zAx); const qFan = _q3.setFromRotationMatrix(_m1);
    qFan.premultiply(_q1.setFromAxisAngle(xAx, -FAN.tilt * D2R));
    this.seatWrist(qFan, h);
  }
  seatWrist(qFan, h) {
    const w = this.wrist;
    if (this.holdPoint) {
      const hpUp = _v4.set(0, 1, 0).transformDirection(this.holdPoint.matrixWorld), fanUp = _v5.set(0, 1, 0).applyQuaternion(qFan);
      _q1.setFromUnitVectors(hpUp, fanUp); _q2.copy(_qI).slerp(_q1, FAN.seatTurn * h);   // world-space turn
      w.matrixWorld.decompose(_v1, _q1, _v2);                                            // wrist world rotation
      _q1.premultiply(_q2);                                                                // turned
      w.parent.matrixWorld.decompose(_v1, _q2, _v2); w.quaternion.copy(_q2.invert().multiply(_q1));
      w.updateMatrixWorld(true);   // faceFan updated everything above the wrist this frame
    }
    // seat position: between the knuckle line and the finger ends (seatAlong), lifted along HoldPoint up
    const J = this.joints, P = (k, v) => v.setFromMatrixPosition(J[k].o.matrixWorld);
    // the two joint pairs HandTool averages are not readable in the decompile; knuckles (Index1/Pinky1) to the middle
    // joints (Index2/Pinky2) keeps the seat on the palm whatever the curl [inferred]
    const a = P(3, _v1).add(P(12, _v2)).multiplyScalar(0.5), b = P(4, _v2).add(P(13, _v4)).multiplyScalar(0.5);
    a.lerp(b, FAN.seatAlong);
    // lift = pad radius x HandTool's lossyScale x seatLift (the hand is drawn at ~2.5x, so the radius scales with it)
    const sc = _v5.setFromMatrixScale(this.wrist.matrixWorld).x; this.lossy = sc;
    if (this.holdPoint) a.addScaledVector(_v4.set(0, 1, 0).transformDirection(this.holdPoint.matrixWorld), FAN.padR * sc * FAN.seatLift);
    // fan world pose -> local
    const fan = this.fan; fan.parent.matrixWorld.decompose(_v2, _q1, _v5);
    _q1.invert(); fan.quaternion.copy(_q1).multiply(qFan);
    fan.position.copy(a); fan.parent.worldToLocal(fan.position);
  }
  // HandTool contact solve (contactSolve, contactOpen 30 / contactOpenThumb 55): a finger whose end would pass in
  // front of the seated bills opens every joint, in 6-degree steps up to the limit, until the end rests behind the fan plane
  contact(h) {
    const fan = this.fan; fan.updateMatrixWorld(true);
    const nrm = _v1.set(0, 1, 0).transformDirection(fan.matrixWorld), o = _v2.setFromMatrixPosition(fan.matrixWorld);
    const face = 0;   // the fan plane: the bills sit on it and above it (toward the camera), so finger ends stay behind
    // warm start: begin one step below last frame's opening (the pose barely moves between frames), so a frame
    // usually costs one or two finger-chain updates instead of up to 15
    for (let f = 0; f < 5; f++) {
      const lim = (f === 0 ? FAN.contactOpenThumb : FAN.contactOpen) * h, tip = this.tips[f];
      let open = Math.min(lim, Math.max(0, this.open[f] - 6));
      if (open > 0) this.openFinger(f, open);
      while (open + 6 <= lim + 1e-6 && _v3.setFromMatrixPosition(tip.matrixWorld).sub(o).dot(nrm) >= face) { this.openFinger(f, 6); open += 6; }
      this.open[f] = open;
    }
  }
  openFinger(f, deg) { for (let j = 0; j < 3; j++) { const J = this.joints[f * 3 + j]; J.o.quaternion.multiply(_q1.setFromAxisAngle(J.curl, -deg * D2R)); } this.joints[f * 3].o.updateMatrixWorld(true); }
  // BucketTool.UpdateFill: _fill = Damp(_fill, BagFill01, 12, dt); bill i shows while fill > 0 and i <= count x fill,
  // popping in (pop 0.3, velocity 14; the spring constants are [inferred]). The gilded share of the bag is the top
  // stacks in the gilt coin (Bug 7's rule). Shovel: the blade's load clears after the toss (ShovelTool.ClearLoad).
  updateFills(dt, game, tool) {
    const B = this.fillBills, L = this.loadBills; if (!B || !this.billMat) return;
    const d = Math.min(dt, 0.05);
    const cap = game.bagCapacity(), units = game.bagUnits(), notes = game.bag[0] + game.bag[1] + game.bag[2] + game.bag[3] + game.bag[4] + game.bag[5];
    this.fill += (Math.min(1, Math.max(0, units / Math.max(1, cap))) - this.fill) * (1 - Math.exp(-12 * d));
    const nB = this.fill > 0.005 ? Math.min(B.length, Math.floor(B.length * this.fill) + 1) : 0;
    const gB = nB > 0 && (game.bagGilt || 0) > 0 ? Math.min(nB, Math.max(1, Math.round(nB * Math.min(1, game.bagGilt / Math.max(1, notes))))) : 0;
    this.fillShown = nB; this.fillGold = gB;
    if (tool === 1) { this.tierSplit(game.bag, nB, this.fillTier); this.pops(B, this.fillPop, nB, gB, d, this.fillTier); }
    // the web shovel has no follow-through phase (strike ends the swing), so the load is timed from the take: the coins
    // land on the blade with the fly FX (~0.28 s), then the toss clears it at 0.63 s (arrive + 0.06 + 0.16 toss +
    // a short hold) or when the next wind-up starts [inferred timing]
    this.loadT += d;
    if (this.loadT > 0.63 || (game.shovel && game.shovel.phase === 1)) { this.load = 0; this.loadGilt = 0; }
    if (tool === 2) this.pops(L, this.loadPop, this.loadT >= 0.28 ? this.load : 0, this.loadGilt, d, this.loadTier);
  }
  pops(list, P, n, gold, d, tiers) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i], on = i < n;
      if (on && !b.visible) { P[i * 2] = 0.3; P[i * 2 + 1] = 14; }
      b.visible = on; if (!on) continue;
      const gilt = i >= n - gold, t = tiers[i]; b.geometry = b.userData.geo[gilt ? 1 : 0][t]; b.material = this.coinMat[gilt ? 1 : isGemTier(t) ? 2 : 0];
      const v = P[i * 2 + 1] + (-300 * P[i * 2] - 18 * P[i * 2 + 1]) * d; P[i * 2 + 1] = v; P[i * 2] += v * d;
      b.scale.setScalar(b.userData.s0 * (1 + P[i * 2]));
    }
  }
  // drop 12 C3: the world point where picked-up money lands for the shown tool: the hand's coin fan, the top of the
  // bucket's fill stack, the shovel blade's load (vacuum / none: null, the caller keeps its old point). The viewmodel
  // has its own camera, so the point is mapped to the same screen spot and view depth in front of the world camera
  // (the coins then vanish under the tool drawn on top). No allocation: writes `out`.
  catchPoint(cam, out) {
    const t = this.shown, B = this.fillBills, L = this.loadBills;
    const node = t === 0 ? this.fan : t === 1 && B && B.length ? B[B.length - 1] : t === 2 && L && L.length ? L[0] : null;
    if (!node || !cam) return null;
    node.updateWorldMatrix(true, false); this.camera.updateMatrixWorld();
    const p = _v1.setFromMatrixPosition(node.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse);
    const d = Math.max(0.2, -p.z), tv = Math.tan(this.camera.fov * Math.PI / 360), tw = Math.tan(cam.fov * Math.PI / 360);
    const nx = p.x / (d * tv * this.camera.aspect), ny = p.y / (d * tv);
    _v2.set(nx * d * tw * cam.aspect, ny * d * tw, -d).applyMatrix4(cam.matrixWorld);
    out[0] = _v2.x; out[1] = _v2.y; out[2] = _v2.z; return out;
  }
  resize(aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
  onEvent(e) {
    if (e.type === 'take' && e.tool === 0) { this.dart = 1; this.reachT = 0; if (e.point) { this.reachAt[0] = e.point[0]; this.reachAt[1] = e.point[1]; this.reachAt[2] = e.point[2]; this.reachOn = !!e.point; } }
    if (e.type === 'take' && e.tool === 1) this.dip = Math.min(1, this.dip + 0.5);
    // ShovelTool.OnItemArrived: each item flying onto the blade shows the next load bill (the fly count of main.js)
    if (e.type === 'take' && e.tool === 2 && this.loadBills) { const nf = Math.min(3, 1 + Math.floor(Math.log10(e.n + 1)));
      this.loadT = 0; const l0 = this.load; this.load = Math.min(this.loadBills.length, this.load + nf);
      // each new load coin takes the take's top tier (game.js 'take' event)
      for (let i = l0; i < this.load; i++) this.loadTier[i] = Math.max(0, e.tier | 0);
      if (e.gilt > 0) this.loadGilt = Math.min(this.load, this.loadGilt + Math.max(1, Math.round(nf * Math.min(1, e.gilt / Math.max(1, e.n))))); }
    if (e.type === 'tool') this.drop = 1;
  }
  update(dt, game, player, look, cam) {
    if (!this.root) return;
    this.t += dt;
    const tool = game.tool;
    if (tool !== this.shown) { this.tools.forEach((t, i) => t && (t.visible = i === tool)); this.shown = tool; }
    // look lag + walk bob on the Sway node
    this.lagX += (-look[0] * 0.00025 - this.lagX) * Math.min(1, dt * 10);
    this.lagY += (look[1] * 0.00025 - this.lagY) * Math.min(1, dt * 10);
    const moving = player.grounded && Math.hypot(player.vel[0], player.vel[2]) > 0.5;
    const ph = player.walked * 1.9;
    const bob = moving ? 1 : 0;
    this.drop = Math.max(0, this.drop - dt / 0.25);
    const dropY = Math.sin(this.drop * Math.PI) * -0.12;
    this.sway.position.set(this.swayBase.x + this.lagX + Math.sin(ph) * 0.008 * bob, this.swayBase.y + this.lagY + Math.abs(Math.cos(ph)) * 0.01 * bob + dropY, this.swayBase.z);
    // per-tool motion on the Model node
    const m = this.models[tool], b = this.base[tool];
    if (!m) return;
    m.position.copy(b.p); m.rotation.copy(b.r);
    const pouring = !!game.stream;
    if (tool === 0) {
      this.dart = Math.max(0, this.dart - dt / 0.18);
      this.reachT += dt;
      const k = this.reachOn && cam ? reachCurve(this.reachT) : 0;
      if (k !== 0) {
        // HandTool reach: the grab point darts toward the aimed money (same direction on screen: the viewmodel camera has
        // the world camera's fov), reachDepth beyond where the hand rests, then returns
        const tgt = _v1.set(this.reachAt[0], this.reachAt[1], this.reachAt[2]); cam.worldToLocal(tgt);
        const gp = this.grabPoint ? _v2.setFromMatrixPosition(this.grabPoint.matrixWorld) : _v2.set(0.25, -0.2, -0.6);
        tgt.normalize().multiplyScalar(gp.length() + REACH.depth).sub(gp).multiplyScalar(k);
        if (m.parent) { const s = _v3.setFromMatrixScale(m.parent.matrixWorld); _q1.setFromRotationMatrix(_m1.extractRotation(m.parent.matrixWorld)).invert(); tgt.applyQuaternion(_q1).divide(s); }
        m.position.add(tgt);
      } else { const d = Math.sin(this.dart * Math.PI); m.position.z -= d * 0.1; m.position.y -= d * 0.03; }
      const held = game.handHeld(), cap = Math.max(1, game.handCap(1));
      // hold pose blends in while money is in the hand
      this.hold += ((held > 0 ? 1 : 0) - this.hold) * Math.min(1, dt * 12);
      const h = this.hold;
      // HandTool.FaceFan: model.localPosition = basePos + holdArmPos, localRotation = baseRot * Euler(holdArm); wrist = wristBase * Euler(holdWrist)
      m.position.x += HT.holdArmPos[0] * h; m.position.y += HT.holdArmPos[1] * h; m.position.z -= HT.holdArmPos[2] * h;
      m.quaternion.multiply(_q1.copy(_qI).slerp(this.qHoldArm, h));
      this.wrist.quaternion.copy(this.wristRest).multiply(_q1.copy(_qI).slerp(this.qHoldWrist, h));
      // HandRig.Apply(pose): relaxed -> hold
      for (let k = 0; k < 7; k++) this.pose[k] = RIG.relaxed[k] + (RIG.hold[k] - RIG.relaxed[k]) * h;
      for (const J of this.joints) {
        J.o.quaternion.copy(J.rest);
        if (J.spread) J.o.quaternion.multiply(_q1.setFromAxisAngle(J.spread, (J.f === 0 ? RIG.thumbOutDegrees * this.pose[6] : RIG.spreadDegrees * this.pose[5]) * RIG.spreadWeights[J.f] * D2R));
        J.o.quaternion.multiply(_q1.setFromAxisAngle(J.curl, J.deg * this.pose[J.f] * D2R));
      }
      const n = held > 0 ? Math.min(HT.heldShown, Math.max(1, Math.round(held / Math.max(1, cap) * HT.heldShown))) : 0;
      // Bug 7: the top (last laid) coins of the fan are gilded in the hand's gilded share; any gilt shows at least one
      const gh = game.handGilt || 0, nG = n > 0 && gh > 0 ? Math.min(n, Math.max(1, Math.round(n * Math.min(1, gh / held)))) : 0;
      this.heldGold = nG;
      if (n > 0) { this.faceFan(h); this.contact(h); }
      // the handful: coin i sits at its place on the jaw axis, stack centred between the jaws; tier by the hand's mix, the
      // gilded share on top (front, kit +x = the palm side facing the camera)
      this.heldN = n; this.tierSplit(game.hand, n, this.heldTier);
      for (let i = 0; i < this.held.length; i++) {
        const b = this.held[i]; b.visible = i < n; if (i >= n) continue;
        const gilt = i >= n - nG, t = this.heldTier[i];
        b.geometry = this.heldGeo[gilt ? 1 : 0][t]; b.material = this.coinMat[gilt ? 1 : isGemTier(t) ? 2 : 0];
        b.position.x = (i - (n - 1) / 2) * GRIP.step;
      }
    } else if (tool === 1) {
      this.dip = Math.max(0, this.dip - dt * 3);
      m.rotation.x -= this.dip * 0.35; m.position.y -= this.dip * 0.04;
    } else if (tool === 2) {
      const sh = game.shovel;
      if (sh.phase === 1) { m.rotation.x += sh.t * 0.55; m.position.z += sh.t * 0.06; }
      else if (sh.phase === 2) { m.rotation.x += (1 - sh.t) * 0.55 - sh.t * 0.5; m.position.z -= sh.t * 0.14; m.position.y -= sh.t * 0.05; }
    } else if (tool === 3) {
      const s = game.vac.spin;
      m.position.x += (Math.random() - 0.5) * 0.004 * s; m.position.y += (Math.random() - 0.5) * 0.004 * s;
    }
    if (pouring) { m.rotation.z += 0.6; m.rotation.x -= 0.3; m.position.y += 0.03; }
    this.updateFills(dt, game, tool);
    // the Lóc Cóc claw: each jaw closes by its finger's curl (after HandRig + contact solve set the bones)
    // only the shown tool's arms; hand tool: shut on the fan as the hold blends in, and on a carried find (golden note, relic, key)
    const carrying = game.finds && game.finds.carry ? 1 : 0;
    // the hand's jaws open just enough for the coin stack (GRIP.open0 + per coin), shut on a carried find
    const handClose = carrying ? 1 : this.heldN > 0 ? 1 - this.hold * Math.min(0.4, GRIP.open0 + this.heldN * GRIP.openPer) / 0.4 : this.hold;
    for (const r of this.arms) if (r.tool === tool) r.updateJaws(r.isHand ? handClose : null);
  }
}
