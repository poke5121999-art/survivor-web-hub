// M5 passive skills made real: the pure functions that turn the `mods` a class has learned (summed by key) into numbers
// for the system they modify. The server (src/server/m5-class.js, classes.js, machines.js) and the client (dig time,
// reach) call the same functions, and tests call them with a stub where the target system (guns M7-M8, vehicles M7,
// explosions) does not exist yet. M is the object `clsMods(c)` / `passiveSum(skills)` returns: { key: number }.
import { SKILLS, lvFactor } from './data/classes.js?v=20261223a';

// every learned passive at its level, summed by key (the running buffs are added by the server on top)
export function passiveSum(skills) {
  const M = {};
  for (const id in skills || {}) {
    const s = SKILLS[id]; if (!s || s.type !== 'B') continue;
    const f = lvFactor(skills[id], s.max); for (const k in s.mods) M[k] = (M[k] || 0) + s.mods[k] * f;
  }
  return M;
}
const n = v => (Number.isFinite(+v) ? +v : 0);

// ---- machines (CL-2.1, CL-2.2) ----------------------------------------------------------------------------------------
// speed multiplier of one machine: the owner's Nhịp Dây Chuyền (machineSpeed), Bánh Răng Thần for anyone within 8 m
// (machineAura, a player standing near), Lò Cháy Đỏ / Cỗ Máy Vĩnh Cửu within 12 m (machineSpeedBuff, running buff)
export const AURA_R = 8, HEAT_R = 12;
export function machineSpeed(owner, aura, buff) { return (1 + n(owner && owner.machineSpeed)) * (1 + n(aura && aura.machineAura)) * (1 + n(buff && buff.machineSpeedBuff)); }
// Nhịp Dây Chuyền also cuts what the machine eats: -15 % stress at max level (0.2 speed), in proportion below
export const machineEat = owner => 1 - Math.min(0.5, n(owner && owner.machineSpeed) * 0.75);
export const buildTimeMult = (M, isMachine) => (isMachine ? 1 / (1 + n(M && M.machineBuild)) : 1);   // Cờ Lê Nhanh: machine blocks dig 50 % faster
export const reachBonus = M => n(M && M.reach);
export const xrayRange = M => n(M && M.xray);

// ---- explosions (CL-2.3) ----------------------------------------------------------------------------------------------
// a block the caster placed resists a blast (1 + blastResist) times as hard; selfBlast (Thuốc Nổ Khéo) spares the caster
export const blastResistOf = M => 1 + n(M && M.blastResist);
export function blastBreaks(power, dist, radius, hardness, M, placedByCaster) {
  const left = power * Math.max(0, 1 - dist / Math.max(0.001, radius));
  return left > hardness * (placedByCaster ? blastResistOf(M) : 1);
}

// ---- vehicles (CL-3.1, CL-3.2): base = { thrust, stable, mass, lift, hp, mountRate, turretSpin, ceiling, speed } ----------
export function vehicleMod(base, M) {
  const out = { ...base };
  const up = (k, mk, add) => { if (out[k] !== undefined) out[k] = out[k] * (1 + n(M[mk]) + (add || 0)); };
  up('thrust', 'vehicleThrust'); up('stable', 'vehicleStable'); up('mass', 'vehicleMass'); up('hp', 'vehicleHp'); up('mountRate', 'mountRate'); up('turretSpin', 'turretSpin');
  up('lift', 'lift'); if (out.ceiling !== undefined) out.ceiling += n(M.ceiling); up('speed', 'vehicleSpeed');
  if (out.climb !== undefined || n(M.climb) > 0) out.climb = Math.max(n(out.climb), n(M.climb));   // Xích Bám (M6)
  if (out.reload !== undefined) out.reload = n(out.reload) / (1 + Math.max(0, n(M.reloadSpeed)));   // Nạp Liên Hoàn (M6): the mounted weapon reloads faster
  out.shield = n(M.vehicleShield) > 0;   // Giáp Phản Ứng: the first hit every 10 s is void
  return out;
}

// ---- guns and crossbows (CL-4.1, CL-4.2) ------------------------------------------------------------------------------
// base = { spread (degrees), recoil (degrees of camera kick), reload (seconds) }; Tay Vững / Tay Không Run cut spread and
// recoil (never below zero), Nạp Chớp makes reloading (1 + reload) times faster
export function gunMod(base, M) {
  const cut = k => Math.max(0, 1 + n(M[k]));
  return { ...base, spread: n(base.spread) * cut('spread'), recoil: n(base.recoil) * cut('recoil'), reload: n(base.reload) / (1 + Math.max(0, n(M.reload))) };
}
// Đạn Tự Chế: ammunition crafted comes out (1 + ammoCraft) times, rounded half up
export const ammoCraftCount = (count, M) => Math.floor(count * (1 + n(M && M.ammoCraft)) + 0.5);
// Mũi Vỡ: with chance `splinter` a hit breaks into fragments that hurt what stands in a 3 m cone behind the target
export const SPLINTER = { range: 3, cos: Math.cos(35 * Math.PI / 180), pct: 0.5 };
export const splinterChance = M => Math.min(1, n(M && M.splinter));

// ---- tier 3 (M6): hooks and small rules shared by server and tests ----------------------------------------------------------
// Tay Gắp Đôi: an arm of the owner takes round(armStack) things per swing (1 at the first levels)
export const armStackOf = M => Math.max(1, Math.round(n(M && M.armStack)));
// Giữ Cò: +3 % per shot fired in a row, up to the skill's own cap (holdFire at max level 0.3); a pause longer than `gap` resets
export const HOLD_STEP = 0.03;
export const holdBonus = (shots, M) => Math.min(n(M && M.holdFire), HOLD_STEP * Math.max(0, shots));
// Mắt Ưng: +markBonus damage on the one creature the shooter has marked (within 100 m)
export const EAGLE_RANGE = 100;
// Phản Đòn: chance `reflect` to send the whole melee hit back; Hào Quang Bảo Hộ: allies within 10 m take teamReduce less
export const TEAM_R = 10;
export const reflectChance = M => Math.min(1, n(M && M.reflect));
export const teamReduceOf = M => Math.min(0.5, n(M && M.teamReduce));
// Đứng Vững: nothing pushes the player (the push system of M7 bosses/vehicles asks this); Thợ Mỏ Chăm: drones dig faster (M10)
export const knockScale = M => (n(M && M.noKnock) > 0 ? 0 : 1);
export const droneDigMult = M => 1 + n(M && M.droneDig);
// Nạp Liên Hoàn / Xích Bám: mounted weapons reload (1 + reloadSpeed) times faster, ground vehicles climb `climb` degrees (vehicles M7)
export const mountReload = (reload, M) => n(reload) / (1 + Math.max(0, n(M && M.reloadSpeed)));
export const climbOf = (base, M) => Math.max(n(base), n(M && M.climb));
// Ca Đêm: machines keep running for the time the owner was away, capped by offlineMin minutes and credited x1.5
export const NIGHT_BONUS = 1.5;
export const nightShiftSecs = (awayMs, M) => Math.max(0, Math.min(awayMs / 1000, n(M && M.offlineMin) * 60)) * NIGHT_BONUS;
