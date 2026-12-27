// Numbers of the Journey (HANH-TRINH.md): one run, four chapters on a branching map. Every tunable value is here; the rules are in run/road.js.
// Texts are keys only: gift_<id>, gift_<id>_t, node_<kind>, chapter_<n> (English source in lang/en/road.js).
export const HEARTS = 3;
/** Verb pieces every spirit can meet from the first run on, and the piece each spirit starts with. */
export const CORE = ['nanh-than', 'ot-hiem', 'ran-luc', 'ong-tiem', 'keo-deo', 'cuc-gach-xep-hang', 'mong-ho', 'meo-mun', 'oc-long', 'dao-xung', 'bua-dap-da', 'que-kem', 'vot-muoi', 'kim-thu-loi', 'coc-ngam-tien'];
export const START = { 'chu-tuoc': 'nanh-than', 'thanh-long': 'kim-thu-loi', 'bach-ho': 'mong-ho', 'huyen-vu': 'coc-ngam-tien', 'cuu-vi-ho': 'meo-mun' };
/** Health a spirit starts with, above or below the common base: keeps the five within reach of each other (tools/road.mjs, by spirit). */
export const BODY_OF = { 'chu-tuoc': 30, 'thanh-long': 24, 'bach-ho': -12, 'huyen-vu': 0, 'cuu-vi-ho': 0 };
/** Order in which spirits open: the chapter that must have been finished once, or this many finished runs (won or lost), so nobody is stuck. */
export const SPIRITS = [['chu-tuoc', 0, 0], ['thanh-long', 1, 99], ['bach-ho', 2, 8], ['huyen-vu', 3, 14], ['cuu-vi-ho', 4, 20]];
/** Two foes of one row are not equally strong: up to this share lighter or heavier (the chance bar on hover tells). */
export const JIT = 0.28;
/** Lost runs in a row that open the second spirit anyway. */
export const PITY = 3;
/** Node kinds: weight on the map, per chapter row (row 0 is always a fight, the last row always the tea house). */
export const MIX = { dau: 38, la: 26, kinh: 28, sap: 12, ruong: 9, quan: 12 };
/** My Shield never exceeds this share of my health (chapter 1 has its own, smaller cap in the fight rules). */
export const SHIELD_CAP = 0.4;
/** Pieces a single run draws from once packs are open: more would bury the wanted one. */
export const RUN_POOL = 36;
/** One boss of the three stands at the end of each chapter: never the one met in the run before, the very first run has the first of the list. Chapter 4 always ends with the Lion: after the first full win a guardian stands in front of him. */
export const LAST_BOSS = 'dau-lan', THIEF = 'gau-bong';
/** Fine tuning so the three bosses of a chapter are equally hard (tools/road.mjs, BOSSES=1). */
export const BOSS_K = { 'gau-bong': 0.97, 'noi-ap-suat': 1.11, 'ca-chep': 0.93, 'tu-lanh': 1.12, 'hop-he': 0.93, 'may-gap': 1.02, 'tu-dien': 1.07, 'banh-sinh-nhat': 1.08, 'dong-ho-bao-thuc': 1.28, 'dau-lan': 0.92, 'thuong-luong': 0.91, 'no-than': 1.36 };
/** My Burn and Poison grow with the chapters: foes gain health and Shield faster than flames gain bite (tools/road.mjs, BOSSES=1). [burn, poison] */
export const DOTS = { 1: [1.5, 1.05], 2: [2.4, 1.15], 3: [3.8, 1.7], 4: [4, 1.8] };
/** Every map holds this many rivals if it can be done fairly (each can be walked around). */
export const RIVALS_MIN = 2;
/** Chapters. suc: foe strength per row, then boss. lvl: my level (health, ultimate). gold: coins for a fight, a hard foe, the boss. silver: chance that a new piece comes one tier up. */
export const CH = {
  1: { rows: 6, lvl: 1, lock: 0, bag: 0, prize: 1, holes: [0, 3, 1, 4], holes3: [0, 1, 4, 2], lone: 4, day: 2, suc: [41, 59, 71, 85, 100], kinh: 1.3, trum: 140, first: { suc: [30, 50, 62, 74, 85], trum: 110 }, gold: [4, 7, 8], tier: [0, 0.15], dau: ['banh-bao', 'vit-vang', 'ga-choi', 'nhim', 'keo-mut'], hard: ['nho-tim', 'lat-dat'], bosses: ['gau-bong', 'noi-ap-suat', 'ca-chep'], ev: ['hop-qua', 'bai-phe', 'keo-co', 'ban-can', 'quay-co', 've-bua', 'mua-da', 'nga-ba', 'gieng-lang', 'cau-khi', 'thien', 'gac-xep-ong', 've-so', 'tram-dung-chan'] },
  2: { rows: 6, lvl: 2, lock: 20, bag: 2, prize: 2, holes: [0, 3, 1, 4, 2], day: 4, suc: [150, 182, 212, 238, 264], kinh: 1.25, trum: 328, gold: [5, 8, 10], tier: [0, 0.35, 0.05], dau: ['vit-vang', 'nhim', 'keo-mut', 'nho-tim', 'ga-choi', 'but-chi', 'banh-bao'], hard: ['lat-dat', 'am-sieu-toc', 'but-chi'], bosses: ['tu-lanh', 'hop-he', 'may-gap'], ev: ['cho-vay', 'dam-cuoi', 'cup-dien', 'dua-thuyen', 've-so', 'khach-tay', 'phien-doi-do', 'thay-boi', 'cam-do', 'lo-chung', 'ban-can', 'ruong-ba-khoa', 'keo-co', 'tram-dung-chan', 'hop-qua'] },
  3: { rows: 6, lvl: 4, lock: 0, bag: 3, prize: 2, holes: [0, 3, 1, 4, 2, 5], day: 6, suc: [310, 350, 390, 430, 470], kinh: 1.2, trum: 475, gold: [6, 10, 12], tier: [0, 0.5, 0.14, 0], dau: ['but-chi', 'cuc-tay', 'com-pa', 'rubik', 'dia-cau', 'o-khoa', 'heo-dat', 'yo-yo', 'kem-oc-que', 'con-doi'], hard: ['robot-cot', 'keo-tho-may', 'truc-thang', 'ban-nao'], bosses: ['tu-dien', 'banh-sinh-nhat', 'dong-ho-bao-thuc'], rule: 'blackboard', ev: ['bai-phe', 'quay-co', 'mua-da', 'bao-tu', 'thien-thach', 'nga-ba', 'ruong-ba-khoa', 'tho-khac', 'khach-tay', 'gac-xep-ong', 'cup-dien', 'keo-co', 've-bua', 'hop-qua'] },
  4: { rows: 6, lvl: 6, lock: 0, bag: 5, prize: 3, holes: [0, 3, 1, 4, 2, 5], day: 8, suc: [515, 570, 625, 670, 715], kinh: 1.12, trum: 612, gold: [7, 12, 0], tier: [0, 0.48, 0.26, 0.03], dau: ['ong-dia', 'ta-vang', 'den-kho', 'meo-than-tai', 'tac-ke', 'trung-kinh', 'bo-hung', 'ca-noc', 'chua-mot-cot', 'cay-da', 'to-pho'], hard: ['chan-tinh', 'hac-thiet', 'ma-troi', 'da-tang'], bosses: ['dau-lan', 'thuong-luong', 'no-than'], rule: 'second', ev: ['thien', 'bao-tu', 'thien-thach', 'dam-cuoi', 'gieng-lang', 'cau-khi', 'thay-boi', 'tho-khac', 'lo-chung', 've-bua', 'cho-vay', 'phien-doi-do', 'cam-do', 'dua-thuyen', 'mua-da'] },
};
/** Tales of the Journey. Every answer says exactly what it does (chances included). opts(run): [{ cost, n, m, off }], off = cannot be chosen now; texts are keys ev_<id>. do(run, i) returns { phase } or what was gained. */
const hp = (r) => 15 * r.s.ch + 10, more = (r, n) => n + 2 * (r.s.ch - 1), one = (r) => (r.s.ring.length > 1 ? 0 : 1), bet = (r) => 3 + r.s.ch;
const T = (art, opts, act) => ({ art: 'enc-' + art, opts, do: act });
export const TALES = {
  'hop-qua': T('mystery-gift', (r) => [{}, { n: more(r, 5) }], (r, i) => (i ? r.gain({ gold: more(r, 5) }) : r.givePart({}))),
  'bai-phe': T('scrapyard', (r) => [{}, { n: more(r, 4) }], (r, i) => (i ? r.gain({ gold: more(r, 4) }) : r.offerParts(3, () => true))),
  'keo-co': T('tug-of-war', (r) => [{ n: more(r, 9), m: 2 }, { n: more(r, 4) }], (r, i) => r.gain({ gold: i ? more(r, 4) : r.rnd() < 0.5 ? more(r, 9) : 2 })),
  'ban-can': T('balancing-bench', (r) => [{ cost: 3 + r.s.ch * 2, off: !r.canPick('upgrade') }, { n: 3 }], (r, i) => (i ? r.gain({ gold: 3 }) : r.offerUpgrade())),
  'quay-co': T('buried-rusty-top', (r) => [{ off: !r.s.ring.some((x) => x.tier < 3) }, { n: hp(r) }], (r, i) => (i ? r.gain({ lock: hp(r) }) : r.copyPart())),
  've-bua': T('five-beast-shrine', (r) => [{ cost: 3 + r.s.ch, off: !r.s.ring.length }, { n: 3 }], (r, i) => (i ? r.gain({ gold: 3 }) : r.offerCharm())),
  'mua-da': T('hailstorm', (r) => [{}, {}, { n: hp(r) }], (r, i) => (i === 2 ? r.gain({ lock: hp(r) }) : i ? r.upgradeRandom(1) : r.rnd() < 0.667 ? r.upgradeRandom(2) : r.gain({ gold: 2 }))),
  'gieng-lang': T('village-well', (r) => [{ cost: 3 }, { n: hp(r) }], (r, i) => (i ? r.gain({ lock: hp(r) }) : r.rnd() < 0.5 ? r.gain({ gold: 10 }) : r.givePart({ boost: 1 }))),
  'cho-vay': T('moneylender', (r) => [{ n: 8 + 3 * r.s.ch, m: hp(r) }, {}], (r, i) => (i ? r.gain({}) : r.gain({ gold: 8 + 3 * r.s.ch, lock: -hp(r) }))),
  'dam-cuoi': T('wedding-party', (r) => [{ cost: 5 + r.s.ch, off: r.s.hearts >= HEARTS }, {}], (r, i) => (i ? r.offerParts(2, () => true) : r.gain({ hearts: 1 }))),
  thien: T('waterfall-meditation', (r) => [{ n: Math.round(hp(r) * 1.4) }, { n: 8 }], (r, i) => r.gain(i ? { rage: 8 } : { lock: Math.round(hp(r) * 1.4) })),
  'bao-tu': T('magnet-storm', (r) => [{ off: !r.canPick('transmute') }, { n: 4 }], (r, i) => (i ? r.gain({ gold: 4 }) : r.offerTransmute())),
  'cup-dien': T('blackout', () => [{}, { n: 5 }], (r, i) => (i ? r.gain({ gold: 5 }) : r.givePart({ boost: 1 }))),
  'thien-thach': T('meteor-ore', (r) => [{ m: hp(r) }, { n: 6 }], (r, i) => { if (i) return r.gain({ gold: 6 }); r.gain({ lock: -hp(r) }); return r.upgradeRandom(2); }),
  'nga-ba': T('fork-road', (r) => [{ n: Math.round(hp(r) * 1.2) }, {}], (r, i) => (i ? r.offerParts(2, () => true) : r.gain({ lock: Math.round(hp(r) * 1.2) }))),
  'dua-thuyen': T('dragon-boat', (r) => [{ cost: bet(r), n: bet(r) * 2 }, { cost: bet(r), n: bet(r) * 5 }, { n: 2 }], (r, i) => r.gain({ gold: i === 2 ? 2 : r.rnd() < (i ? 0.25 : 0.6) ? bet(r) * (i ? 5 : 2) : 0 })),
  've-so': T('lottery-seller', () => [{ cost: 2, n: 30, m: 5 }, { cost: 4, n: 4 }], (r, i) => { if (i) return r.gain({ rage: 4 }); const k = r.rnd(); return r.gain({ gold: k < 0.1 ? 30 : k < 0.4 ? 5 : 0 }); }),
  'ruong-ba-khoa': T('three-lock-chest', (r) => [{ n: more(r, 8) }, {}, { off: !r.s.ring.length }], (r, i) => (i === 0 ? r.gain({ gold: more(r, 8) }) : i === 1 ? r.givePart({ boost: 1 }) : r.offerCharm())),
  'cau-khi': T('monkey-bridge', (r) => [{ off: one(r), it: r.weakest?.id, n: hp(r) * 2 }, { n: more(r, 10) }, { n: 3 }], (r, i) => { if (i === 2) return r.gain({ gold: 3 }); if (i) return r.gain({ gold: r.rnd() < 0.5 ? more(r, 10) : 0 }); r.lose(r.weakest); return r.gain({ lock: hp(r) * 2 }); }),
  'khach-tay': T('lost-tourist', (r) => [{ n: more(r, 5) }, { n: more(r, 10), m: hp(r) }, {}], (r, i) => (i === 2 ? r.givePart({}) : r.gain(i ? { gold: more(r, 10), lock: -hp(r) } : { gold: more(r, 5) }))),
  'phien-doi-do': T('barter-fair', (r) => [{ off: one(r), it: r.weakest?.id }, { n: more(r, 4) }], (r, i) => { if (i) return r.gain({ gold: more(r, 4) }); r.lose(r.weakest); return r.offerParts(3, () => true, { boost: 1 }); }),
  'thay-boi': T('fortune-teller', (r) => [{ cost: 3, n: Math.round(hp(r) * 1.8) }, { n: 5 }], (r, i) => r.gain(i ? { rage: 5 } : { lock: Math.round(hp(r) * 1.8) })),
  'tho-khac': T('seal-carver', (r) => [{ cost: 4 + r.s.ch, off: one(r) }, { n: 3 }], (r, i) => { if (i) return r.gain({ gold: 3 }); const l = [...r.s.ring].sort((a, b) => (a.charm ? 1 : 0) - (b.charm ? 1 : 0)).slice(0, 2); for (const x of l) r.addCharm(x, CHARM_POOL.common[r.int(CHARM_POOL.common.length)]); return { got: { up: l } }; }),
  'gac-xep-ong': T('grandpa-attic', (r) => [{}, { n: more(r, 6) }], (r, i) => (i ? r.gain({ gold: more(r, 6) }) : r.offerParts(1, () => true, { boost: 1 }))),
  'cam-do': T('pawn-shop', (r) => [{ off: one(r), it: r.weakest?.id, n: more(r, 12) }, { n: 9, m: hp(r) }, {}], (r, i) => { if (i === 2) return r.gain({}); if (i) return r.gain({ gold: 9, lock: -hp(r) }); r.lose(r.weakest); return r.gain({ gold: more(r, 12) }); }),
  'lo-chung': T('common-furnace', (r) => [{ off: one(r) || r.best.tier > 2 ? 1 : 0, it: r.weakest?.id, it2: r.best?.id }, { n: more(r, 4) }], (r, i) => { if (i) return r.gain({ gold: more(r, 4) }); r.lose(r.weakest); const b = r.best; b.tier = Math.min(3, b.tier + 1); r.say('merge', { it: b, loc: { zone: 'ring', at: b.at } }); return { got: { up: [b] } }; }),
  'tram-dung-chan': T('rest-stop', (r) => [{ cost: 4, n: Math.round(hp(r) * 1.6) }, { n: 2 }], (r, i) => r.gain(i ? { gold: 2 } : { lock: Math.round(hp(r) * 1.6) })),
};
export const LAST_CH = 4;
/** After a loss the same foe is this much weaker each time. */
export const LESS_K = 0.9, LESS_N = 0.88; // boss, anybody else (no consolation piece there)
/** Share of the strength ratio that goes straight into the blows, both ways (run/suc.js promise). */
export const SCORE = { row: 5, dau: 5, kinh: 15, trum: 40, heart: 10, win: 100 };
/** Charms: common ones lie in chests, rare ones come from hard foes. Spin charms wait until spin matters (chapter 3). */
export const CHARM_POOL = { common: ['chay', 'doc', 'giap', 'lanh', 'phong', 'thuc', 'sat', 'bang', 'loi'], rare: ['toc', 'doi', 'hacdieu', 'rang', 'reu'], late: ['hut', 'lay'] };
/** Starting gifts. kind: piece | gold | charm | rule. cost: what it takes (key gift_cost_<cost>). */
export const GIFTS = [
  { id: 'silver', kind: 'piece', tier: 1 }, { id: 'pair', kind: 'piece', pair: 1 }, { id: 'gold_piece', kind: 'piece', tier: 2, cost: 'heart' },
  { id: 'purse', kind: 'gold', n: 9 }, { id: 'loan', kind: 'gold', n: 18, cost: 'lock' },
  { id: 'charm', kind: 'charm', pool: 'common', n: 5 }, { id: 'rare_charm', kind: 'charm', pool: 'rare', cost: 'lock' },
  { id: 'polish', kind: 'piece', up: 1 },
  { id: 'shield', kind: 'rule', rule: 'save' }, { id: 'tough', kind: 'rule', rule: 'lock' }, { id: 'temper', kind: 'rule', rule: 'rage' },
  { id: 'tip', kind: 'rule', rule: 'tip' }, { id: 'wide', kind: 'rule', rule: 'wide' }, { id: 'tea', kind: 'rule', rule: 'tea' }, { id: 'hunter', kind: 'rule', rule: 'hunter' },
];
/** What the rule gifts do. save: the first lost fight costs no heart. lock: more health. rage: every fight starts with rage. tip: coins after every won fight. wide: rewards show one more piece. tea: the tea house does both. hunter: hard foes are weaker and pay more. */
export const RULE = { lock: 45, rage: 25, tip: 2, tea: 1, hunter: [0.88, 4], loan: -26 };
