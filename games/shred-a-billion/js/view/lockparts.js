// Lóc Cóc robot kit parts used by the SHRED A BILLION robot (drop 10 reskin, owner override). The builders below are
// copied from the Xưởng Robot Lóc Cóc kit (hub-repo3d games/robot-loc-coc/js/parts.js, read-only source, 2026-11-30):
// TORSO.cube, pelvis, HEAD.crt, the 'claw' hand (two-jaw gripper), the 'boot' foot, the 'piston' limb, joint, crateGeo
// and the 'whip' antenna. Changes: the claw is also exposed as its three pieces (wrist ball + each jaw) so a jaw can ride
// a finger bone of the viewmodel rig; the antenna is returned as one static geometry. Every geometry is in kit part
// space (metres of a ~0.7 m kit robot); robot.js scales and places it on the avatar's bones.
import * as THREE from 'three';
import { R, tag, place, merge, rbox, fillet, lathe, cyl, sph, caps, bcyl, screw } from './lockgeo.js';

const P = Math.PI;
const prof = (pts, seg = 4) => fillet(pts, seg);
const facing = (g) => place(g, [0, 0, 0], [P / 2, 0, 0]);
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

// torso 'cube' (kit TORSO.cube). origin: bottom centre
export const torsoCube = () => memo('tcube', () => {
  const g = [place(rbox(0.32, 0.3, 0.26, 0.05, R.DECAL), [0, 0.15, 0]), place(rbox(0.28, 0.26, 0.015, 0.035, R.B), [0, 0.155, 0.127])];
  g.push(place(rbox(0.24, 0.22, 0.01, 0.03, R.DECAL), [0, 0.155, 0.133]));
  g.push(facing(bcyl(0.026, 0.014, 0.005, R.CHROME, 18)).translate(0.075, 0.09, 0.135), place(rbox(0.004, 0.02, 0.006, 0.002, R.DARK), [0.075, 0.1, 0.152]));
  for (let i = 0; i < 4; i++) g.push(place(rbox(0.06, 0.007, 0.006, 0.003, R.DARK), [-0.06, 0.07 + i * 0.016, 0.139]));
  for (const [x, y] of [[-0.125, 0.04], [0.125, 0.04], [-0.125, 0.27], [0.125, 0.27]]) g.push(screw([x, y, 0.136], 0.007));
  return { geo: merge(g), h: 0.3, w: 0.16, d: 0.13, sh: [0.155, 0.22, 0], neck: 0.3 };
});

// pelvis (kit pelvis(w, round = false)). origin at hip-joint height
export const pelvisPart = (w) => memo('p' + w.toFixed(3), () => {
  const hipX = Math.max(0.05, w * 0.55), g = [];
  g.push(rbox(w * 1.45, 0.07, w * 0.95, 0.02, R.DARK), place(rbox(w * 1.3, 0.012, w * 0.9, 0.005, R.B), [0, 0.035, 0]));
  for (const s of [-1, 1]) g.push(place(sph(0.03, R.CHROME, 14, 10), [s * hipX, -0.025, 0]));
  g.push(place(sph(0.034, R.DARK, 14, 10), [0, 0.05, 0]));
  return { geo: merge(g), top: 0.035, hipX };
});

// head 'crt' (kit HEAD.crt): old TV head with an LED dot-matrix screen face. origin: neck pivot
export const headCrt = () => memo('hcrt', () => {
  const g = [place(rbox(0.34, 0.25, 0.24, 0.05, R.A), [0, 0.135, 0]), place(rbox(0.3, 0.21, 0.02, 0.035, R.B), [0, 0.135, 0.115]), place(rbox(0.25, 0.165, 0.02, 0.03, R.SCREEN), [0, 0.135, 0.122])];
  g.push(place(bcyl(0.02, 0.02, 0.006, R.CHROME, 14), [0.17, 0.09, 0.04], [0, 0, -P / 2]), place(bcyl(0.016, 0.02, 0.006, R.CHROME, 14), [0.17, 0.17, 0.04], [0, 0, -P / 2]));
  for (let i = 0; i < 4; i++) g.push(place(rbox(0.012, 0.13, 0.008, 0.004, R.DARK), [-0.045 + i * 0.03, 0.135, -0.12]));
  g.push(place(rbox(0.12, 0.03, 0.12, 0.01, R.DARK), [0, 0.01, 0]));
  return { geo: merge(g), h: 0.26, w: 0.17, top: 0.26, face: { mode: 1, scr: [0, 0.135, 0.082, 0.48], led: 1, mouth: 1 }, mounts: [[0, 0.26, -0.02], [-0.12, 0.25, -0.02], [0.12, 0.25, -0.02]] };
});

// antenna 'whip' on a head mount, static: two rods and a glowing tip (the kit springs it; here it rides the head bone)
export const antennaWhip = () => memo('awhip', () => {
  const rod = (len, r = 0.006, reg = R.DARK) => bcyl(r, len, r * 0.6, reg, 8);
  return merge([rod(0.09), place(rod(0.08, 0.004, R.CHROME), [0, 0.09, 0]), place(sph(0.018, R.GLOW, 12, 8), [0, 0.17, 0])]);
});

// hand 'claw' (kit hand('claw', reg)): origin wrist, fingers toward -y, the two jaws at -x / +x
export const clawBall = () => memo('cball', () => merge([place(sph(0.017, R.DARK, 12, 8), [0, 0, 0])]));
export const clawJaw = (s, reg) => memo('cjaw' + s + reg, () => merge([place(rbox(0.012, 0.045, 0.014, 0.005, reg), [s * 0.014, -0.026, 0], [0, 0, s * 0.3]), place(rbox(0.011, 0.025, 0.013, 0.005, reg), [s * 0.016, -0.055, 0], [0, 0, -s * 0.5])]));
export const claw = (reg) => memo('claw' + reg, () => merge([clawBall(), ...[-1, 1].map((s) => clawJaw(s, reg))]));

// foot 'boot' (kit foot('boot', reg)): origin ankle, sole at y = -fh, toe toward +z
export const footBoot = (reg) => memo('fboot' + reg, () => ({ geo: merge([place(lathe(prof([[0, 0, 0, R.RUBBER], [0.042, 0, 0.006, R.RUBBER], [0.044, 0.012, 0, R.RUBBER], [0.044, 0.015, 0, reg], [0.04, 0.035, 0.02, reg], [0, 0.05, 0, reg]]), 20, 1, 1.45), [0, -0.05, 0.02]), place(sph(0.016, R.DARK, 10, 8), [0, 0, 0])]), fh: 0.05 }));

// limb segments along +y from 0 to len (kit limbSeg 'piston' / 'rod')
export const piston = (r, len) => memo('lp' + r.toFixed(4) + len.toFixed(4), () => merge([bcyl(r * 1.3, len * 0.55, r * 0.5, R.B, 12), bcyl(r * 0.7, len, r * 0.3, R.CHROME, 10)]));
export const rod = (r, len) => memo('lr' + r.toFixed(4) + len.toFixed(4), () => bcyl(r, len, r * 0.5, R.DARK, 10));
export const joint = (r, reg) => memo('j' + r.toFixed(4) + reg, () => sph(r, reg, 14, 10));

// delivery crate (kit crateGeo): the parcel the delivery robot carries on its back. origin: centre
export const crate = (w = 0.42, h = 0.3, d = 0.32) => memo('crate' + w + h + d, () => {
  const g = [rbox(w, h, d, 0.012, R.A)];
  for (const s of [-1, 1]) {
    g.push(place(rbox(w + 0.01, 0.035, 0.02, 0.008, R.B), [0, s * (h / 2 - 0.02), d / 2]), place(rbox(w + 0.01, 0.035, 0.02, 0.008, R.B), [0, s * (h / 2 - 0.02), -d / 2]));
    g.push(place(rbox(0.035, h, 0.02, 0.008, R.B), [s * (w / 2 - 0.02), 0, d / 2]), place(rbox(0.035, h, 0.02, 0.008, R.B), [s * (w / 2 - 0.02), 0, -d / 2]));
    g.push(place(rbox(0.02, 0.04, 0.12, 0.01, R.DARK), [s * (w / 2 + 0.008), h * 0.15, 0]));
  }
  g.push(place(rbox(Math.hypot(w, h) * 0.9, 0.03, 0.016, 0.006, R.B), [0, 0, d / 2 + 0.004], [0, 0, Math.atan2(h, w)]));
  return merge(g);
});

// the Last Outlet delivery robot's palette (kit slots A, B, DARK, CHROME, SCREEN, LENS, GLOW, RUBBER, WHITE, DECAL, C):
// worn olive-khaki paint, sand-khaki trim, amber glow, the kit's own chrome / screen / rubber; DECAL paints like A
export const PAINTS = [0x7d7b4c, 0x9a5a34, 0x4f6f6a, 0x7a5470];   // co-op seats: olive khaki (host), rust, teal, plum
export function palette(paint = PAINTS[0]) { return [paint, 0xa8996a, 0x2b2a24, 0xc6cad0, 0x0a0f13, 0x04060a, 0xffc06b, 0x1c1c1f, 0xece7db, paint, 0xf2e3bc]; }
export { R, THREE };
