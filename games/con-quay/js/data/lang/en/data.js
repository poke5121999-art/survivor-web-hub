// English for the data tables, keyed by table and id: part.<id>.<field>, rival.<id>.<field>, beast.<id>.<field>.
// Only what leagues 1 and 2 show. The {placeholders} are filled by the game.
const part = {
  'nanh-than': ['Ember Fang', 'On hit: {dmg} damage and {burn} Burn.'],
  'ot-hiem': ['Devil Chili', 'Every {cd}s: {burn} Burn. So spicy the piece to its right recharges {h}s sooner.'],
  'ran-luc': ['Green Viper', 'On hit: bites for {dmg} and adds {p} Poison.'],
  'ong-tiem': ['Syringe', 'On hit: injects {p} Poison. Each jab is {up}% stronger than the last (stacks 4 times).'],
  'keo-deo': ['Gummy', 'Hit here: it squishes. +{sh} Shield, foe {sl}% slower for 2s.'],
  'coc-ngam-tien': ['Money Toad', 'Hit here: +{sh} Shield. Finds a coin every morning: sells for +{val} coins.'],
  'mong-ho': ['Tiger Claw', 'On hit: three scratches, {dmg} each.'],
  'meo-mun': ['Black Cat', '{ev}% dodge. On hit: {dmg}. Right after a dodge it swipes back, half again as hard.'],
  'oc-long': ['Loose Bolt', 'On hit: {dmg} damage, but you lose {self} Health.'],
  'dao-xung': ['Pulse Blade', 'On hit: {dmg} damage. {crit}% chance to crit for double, then one extra cut.'],
  'bua-dap-da': ['Ice Block Hammer', 'On hit: {dmg} damage, +{x} for each frozen foe piece.'],
  'que-kem': ['Ice Pop', 'On hit: {dmg} damage and freezes a foe piece for {s}s. Sell it and you eat it: +{l} max Health.'],
  'vot-muoi': ['Bug Zapper', 'On hit: {dmg} damage. Your hits under {m} damage zap {z} extra (4 a second at most).'],
  'kim-thu-loi': ['Lightning Rod', 'Hit here: +{ch*2} Charge. On hit: {dmg} damage, +{ch} Charge.'],
  'long-vu-ruc': ['Blaze Feather', 'Every {cd}s fires a flaming feather: {dmg} damage, {burn} Burn. No contact needed.'],
  'cuc-gach-xep-hang': ['Queue Brick', 'Every {cd}s: +{sh} Shield. Triple with an empty slot beside it.'],
  'chong-chong': ['Paper Pinwheel', 'Every second you keep spinning: +{knock}% knockback (up to {cap}%).'],
  'mui-phang': ['Flat Tip', 'Loops the arena like a flower, ramming all the way. Hits {d}% harder, tires fast.'],
  'mui-banh-rang': ['Gear Tip', 'Meshes with the rim: grabs the edge and dashes {b}% faster.'],
  'mui-goc': ['Dome Tip', 'Circles calmly. Loses spin {dc}% slower.'],
  'dia-goc': ['Rookie Disk', 'Solid and honest. +{lock} Health.'],
  'khop-goc': ['Rookie Joint', 'Plain three-pin joint. +{lock} Health.'],
  'day-keo': ['Pull Cord', 'The good old toothed cord. +{s}% spin at launch.'],
};
const rival = {
  'vit-vang': ['Rubber Duck', 'Squeak!', 'When hit it squeaks: 35% chance to slip past the next one.'],
  'banh-bao': ['Pork Bun', 'Rising Dough', 'Every 3s it puffs up a size: 6% heavier, +4 Shield.'],
  'ga-choi': ['Fighting Rooster', 'Double Spur', 'Every third clash it leaps and kicks with both spurs, 5 each.'],
  'gau-bong': ['Giant Teddy', 'Come Get a Hug', 'Every 5s it pulls you into a bear hug: 60% slow for 1.2s, 9 damage, and it gets 11 Shield.'],
  nhim: ['Hedgehog', 'Pet Me Again', 'Every hit it takes: stabs back 2 and grows spikes, +0.8 next time.'],
  'keo-mut': ['Twin Lollipop', 'Long Reach', 'The stick reaches far: every clash lands an extra 3.'],
  'nho-tim': ['Grape Bunch', 'Juice Bomb', 'When it bursts, grape juice goes off for 25% of its max Health.'],
  'but-chi': ['Sharp Pencil', 'Sharpening', 'Arrives sharp: +12% crit. Every 3s sharpens 9% more and wears off 1% Health.'],
  'lat-dat': ['Roly-Poly', 'Never Stays Down', 'The first time it is about to fall, it pops back up with 30% spin.'],
  'am-sieu-toc': ['Electric Kettle', 'Whistle', 'At 10 Burn on you it whistles: 0.6s Stun, 10 damage. 5s later, again.'],
  'tu-lanh': ['Haunted Fridge', 'Deep Freeze', 'Every 6s it breathes cold: 12 damage, 0.7s Stun, then 40% slow for 2.5s.'],
};
const beast = {
  thep: { name: 'Steel Core', ultName: 'STEEL CYCLONE', ultText: 'Speeds up and rams hard: {20} damage.' },
  'chu-tuoc': { name: 'Phoenix', title: 'Skyfire Descends', play: 'Set them burning, then dive from above.', passiveName: 'Fire Heart', passiveText: 'Foe at 6 Burn or more: you hit 50% harder.', ultName: 'HEAVENFIRE DIVE', ultText: 'Soars out of the arena, turns phoenix and dives: {41} damage, {14} Burn, sends them flying.' },
  'thanh-long': { name: 'Azure Dragon', title: 'Nine Turns of Thunder', play: 'Every clash charges up. Full charge: lightning.', passiveName: 'Thunder Scales', passiveText: 'Each clash: 1 Charge and a {15} damage zap. Every 12 Charge: a bolt from the sky, {20} damage and 0.1s Stun.', ultName: 'NINEFOLD THUNDER', ultText: 'Turns dragon and pierces the foe five times: {8} damage and 3 Charge each.' },
};
const out = {};
for (const [id, [name, text]] of Object.entries(part)) Object.assign(out, { [`part.${id}.name`]: name, [`part.${id}.text`]: text });
for (const [id, [name, trickName, trickText]] of Object.entries(rival)) Object.assign(out, { [`rival.${id}.name`]: name, [`rival.${id}.trickName`]: trickName, [`rival.${id}.trickText`]: trickText });
for (const [id, f] of Object.entries(beast)) for (const [k, v] of Object.entries(f)) out[`beast.${id}.${k}`] = v;
export default out;
