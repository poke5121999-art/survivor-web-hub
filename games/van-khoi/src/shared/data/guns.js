// M8 guns and attachments as data (CONTENT §8, GDD §3.6, CLASSES §4). Pure numbers, shared by the server (rate, ammo, reload,
// damage), the client (recoil, spread, ADS, animation timing, sound, look) and the tests. No imports: items.js reads this file.
//
// Units: damage per bullet (pellet); rps = shots a second (the fastest the trigger cycles); mag = rounds; reload / reloadEmpty in
// seconds (a tactical reload with a round still chambered, and from empty; the shotgun loads shell by shell: start + n × shell + end);
// range and falloff in metres (full damage to falloff[0], linear down to falloff[2] × damage at falloff[1] and beyond);
// spread = half-angle of the cone in degrees, by state (hip standing still, ADS, plus moving / in the air / per round of bloom);
// recoil = the camera kick of each shot in degrees: `pattern[i] = [up, right]` for the i-th shot of a burst (the last row repeats,
// a burst ends after `burstReset` s without a shot); the kick angle of a shot is hypot(up, right) times the attachment / class /
// ADS factors (tests/m8-guns.test.mjs and the live bot measure it ±5 %); `keep` = the share of the kick that stays (the player
// pulls it down), the rest returns in `recover` s. ads = seconds to raise the sights; zoom = world FOV divisor with iron sights.
export const GUNS = {
  gun_pistol: {
    vi: 'Súng Ngắn "Sẻ"', en: 'Pistol "Sparrow"', kind: 'pistol', auto: false, dmg: 28, rps: 4, mag: 12, reload: 1.45, reloadEmpty: 1.85,
    range: 70, falloff: [22, 55, 0.7], pellets: 1, ammo: 'ammo_pistol', head: 2,
    spread: { hip: 1.5, ads: 0.3, move: 1.2, air: 3.5, bloom: 0.35, bloomMax: 2.0 },
    recoil: { pattern: [[2.4, 0.35], [2.4, -0.45], [2.5, 0.55], [2.5, -0.3], [2.6, 0.6], [2.6, -0.6]], burstReset: 0.4, keep: 0.3, recover: 0.22, ads: 0.8 },
    ads: 0.16, zoom: 1.2, slots: { optic: ['att_scope2'], muzzle: ['att_silencer'], mag: ['att_mag'], stock: ['att_stock'] },
    sound: { body: 1.0, pitch: 1.18, tail: 0.6 }, shell: 0.75,
  },
  gun_rifle: {
    vi: 'Súng Trường "Cò Lửa"', en: 'Rifle "Fire Stork"', kind: 'rifle', auto: true, dmg: 34, rps: 8, mag: 30, reload: 2.25, reloadEmpty: 2.75,
    range: 140, falloff: [45, 110, 0.72], pellets: 1, ammo: 'ammo_rifle', head: 2,
    spread: { hip: 2.2, ads: 0.22, move: 1.6, air: 4.5, bloom: 0.22, bloomMax: 2.4 },
    // climbs for the first eight rounds, then walks right, back left and settles (a pattern a player can learn and pull against)
    recoil: { pattern: [[1.0, 0.05], [1.15, 0.1], [1.25, 0.18], [1.3, 0.25], [1.3, 0.32], [1.25, 0.38], [1.15, 0.3], [1.0, 0.1], [0.9, -0.15], [0.85, -0.3], [0.85, -0.4], [0.85, -0.3], [0.8, -0.1], [0.8, 0.15], [0.8, 0.3], [0.8, 0.2]], burstReset: 0.3, keep: 0.4, recover: 0.25, ads: 0.75 },
    ads: 0.21, zoom: 1.35, slots: { optic: ['att_scope2', 'att_scope4', 'att_scope8'], muzzle: ['att_silencer'], mag: ['att_mag'], stock: ['att_stock'] },
    sound: { body: 1.15, pitch: 1.0, tail: 1.0 }, shell: 1,
  },
  gun_sniper: {
    vi: 'Súng Ngắm Xa "Hạc Xa"', en: 'Sniper "Far Crane"', kind: 'sniper', auto: false, dmg: 160, rps: 0.8, mag: 5, reload: 3.0, reloadEmpty: 3.6,
    range: 320, falloff: [320, 320, 1], pellets: 1, ammo: 'ammo_sniper', head: 2.5, pierce: 2, bolt: 0.95,
    spread: { hip: 4.5, ads: 0.0, move: 2.5, air: 7, bloom: 0, bloomMax: 0 },
    recoil: { pattern: [[6.0, 0.9], [6.0, -0.9]], burstReset: 1.6, keep: 0.15, recover: 0.45, ads: 0.85 },
    ads: 0.3, zoom: 1.5, slots: { optic: ['att_scope2', 'att_scope4', 'att_scope8'], muzzle: ['att_silencer'], mag: ['att_mag'], stock: ['att_stock'] },
    sound: { body: 1.5, pitch: 0.82, tail: 1.6 }, shell: 1.3,
  },
  gun_shotgun: {
    vi: 'Súng Chùm "Ngỗng Đá"', en: 'Shotgun "Stone Goose"', kind: 'shotgun', auto: false, dmg: 14, rps: 1.2, mag: 6, reload: 0.42, reloadStart: 0.4, reloadEnd: 0.35, perShell: true,
    range: 45, falloff: [9, 32, 0.25], pellets: 9, cone: 4.8, coneAds: 3.6, ammo: 'ammo_shell', head: 1.5, pump: 0.62,
    spread: { hip: 1.0, ads: 0.3, move: 0.8, air: 2.5, bloom: 0, bloomMax: 0 },
    recoil: { pattern: [[4.6, 1.0], [4.6, -1.1]], burstReset: 1.0, keep: 0.2, recover: 0.35, ads: 0.85 },
    ads: 0.2, zoom: 1.2, slots: { optic: ['att_scope2'], mag: ['att_mag'], stock: ['att_stock'] },
    sound: { body: 1.45, pitch: 0.78, tail: 1.3 }, shell: 1.2,
  },
  gun_launcher: {
    vi: 'Ống Phóng "Rồng Tre"', en: 'Launcher "Bamboo Dragon"', kind: 'launcher', auto: false, dmg: 260, rps: 0.5, mag: 1, reload: 3.0, reloadEmpty: 3.0,
    range: 160, falloff: [160, 160, 1], pellets: 1, ammo: 'rocket', ammoAlt: ['guided_missile'], rocket: { speed: 42, radius: 3, power: 6, guided: 36 },
    spread: { hip: 1.2, ads: 0.15, move: 1.5, air: 3, bloom: 0, bloomMax: 0 },
    recoil: { pattern: [[4.0, 0.4]], burstReset: 1.0, keep: 0.25, recover: 0.4, ads: 0.85 },
    ads: 0.28, zoom: 1.3, slots: { optic: ['att_scope2', 'att_scope4'] },
    sound: { body: 1.2, pitch: 0.6, tail: 1.2 }, shell: 0,
  },
};
// attachments: one per slot. Multipliers apply to the gun's own numbers (recoil = the kick, adsT = time to raise the sights).
export const ATTACH = {
  att_scope2: { vi: 'Kính ×2', en: 'Sight ×2', slot: 'optic', zoom: 2, adsT: 1.08, reticle: 'dot' },
  att_scope4: { vi: 'Kính ×4', en: 'Scope ×4', slot: 'optic', zoom: 4, adsT: 1.2, reticle: 'scope', sway: 0.5 },
  att_scope8: { vi: 'Kính ×8', en: 'Scope ×8', slot: 'optic', zoom: 8, adsT: 1.35, reticle: 'scope', sway: 1 },
  att_silencer: { vi: 'Giảm Thanh', en: 'Silencer', slot: 'muzzle', loud: 0.3, flash: 0.15, dmg: 0.95, range: 0.9, hear: 0.35 },
  att_mag: { vi: 'Băng Lớn', en: 'Extended magazine', slot: 'mag', mag: 1.5, reload: 1.1 },
  att_stock: { vi: 'Báng Chống Giật', en: 'Recoil stock', slot: 'stock', recoil: 0.75, adsT: 1.05, move: 0.85 },
};
export const SLOT_ORDER = ['optic', 'muzzle', 'mag', 'stock'];
export const SLOT_NAME = { optic: 'Kính', muzzle: 'Nòng', mag: 'Băng', stock: 'Báng' };
// the bomb (thrown) and the rocket's blast; power = seconds of bare-hand digging the blast still beats at its centre (explodeAt)
export const BOMB = { fuse: 2.4, radius: 4, power: 7, dmg: 220, throwV: 15 };
export const ROCKET_BLAST = { radius: 3, power: 6, dmg: 260 };
// the camera's recoil response (shared by the client camera and the tests): the transient part of a kick is reached through a fast
// chase (rate `chase` /s) and held `hold` s, so the peak of each kick is the data's angle (1 - e^(-chase·hold) > 99.5 %)
export const RECOIL_CAM = { chase: 70, hold: 0.085 };
