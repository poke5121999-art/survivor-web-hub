// M5-A client: class pick screen, skill tree panel (K), the 8-slot skill bar (bottom right) with cooldown sweeps, level/XP/Năng bars,
// and the skill effects. The server decides everything (src/server/classes.js); this file shows `cls` state, sends
// pickClass / learn / cast / jobChange / bar / ap, and plays `fx` events.
// Effects run in ONE pooled system: a fixed instanced mesh of 512 particles written straight into typed arrays,
// 10 ring meshes, 2 pillars, 16 emitters. Nothing is allocated per frame.
import { lockPointer } from './pointer.js?v=20261223a';
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { hcCombat, hcSkills, hcXp } from './hud-compact.js?v=20261223a';
import { CLASSES, CLASS_IDS, SKILLS, STATS, STAT_VI, STAT_DESC, TIER_LEVEL, TRIALS, treeFor, lvFactor, jobName, BAR_SLOTS, RE_PICK_MS } from '../shared/data/classes.js?v=20261223a';
import { ITEMS, ITEM } from '../shared/data/items.js?v=20261223a';
import { passiveSum } from '../shared/classmods.js?v=20261223a';
import { ClassPreview } from './class-preview.js?v=20261223a';
import { paintSkill, SKILL_SOUND, CLASS_PITCH } from './skillfx.js?v=20261223a';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BAR_ACTIONS = ['skill1', 'skill2', 'skill3', 'skill4', 'skill5', 'skill6', 'skill7', 'skill8'];   // R G Z X C V H N; Alt+1..8 casts the same slots
const FXCOL = { flame: '#ff7a3a', arc: '#7fd8ff', repair: '#6fe05a', gale: '#7fcfff', rage: '#ff5a4a', freeze: '#5fd8ff', ray: '#ffe58a', sword: '#f4f1ff', guard: '#5f9cff', dome: '#5fb8ff', heat: '#ff9a3a', smoke: '#aab2bc', swarm: '#ffd24a', bees: '#ffd24a', beam: '#ffd24a', shell: '#ffb050', wave: '#3a9cff', blast: '#ffb050', steam: '#b8d8f0', wind: '#8fd8ff', flare: '#ffd9a0' };
const CLSFX = { tho_may: '#ffa020', hoa_tieu: '#35a0ff', xa_thu: '#ff5030', kiem_khach: '#4aa0ff', co_su: '#30e8a8' };   // saturated, so additive light does not wash out to white on bright ground
const TIER_VI = ['', 'Bậc 1', 'Bậc 2', 'Bậc 3', 'Bậc 4', 'Bậc 5'];

const CSS = `
@property --p { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
@keyframes sksweep { from { --p: 360deg } to { --p: 0deg } }
@keyframes skready { 0% { box-shadow: 0 0 0 0 #fff8, inset 0 0 14px #fff8 } 100% { box-shadow: 0 0 0 10px #fff0, inset 0 0 0 #fff0 } }
@keyframes skshake { 25% { transform: translateX(-3px) } 75% { transform: translateX(3px) } }
@keyframes skrise { from { opacity: 0; transform: translateY(14px) scale(.97) } to { opacity: 1; transform: none } }
@keyframes skglow { 50% { box-shadow: 0 0 22px var(--c), inset 0 0 14px color-mix(in srgb, var(--c) 40%, transparent) } }
#skhud { position: fixed; right: 14px; bottom: 14px; z-index: 21; pointer-events: none; display: flex; align-items: flex-end; gap: 10px; font: 12px var(--f, system-ui); color: #f3e8d2; }
#skhud .lv { position: relative; width: 52px; height: 52px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #4a3320, #1c1210 70%); border: 2px solid var(--c, #d9b25a); box-shadow: 0 0 14px color-mix(in srgb, var(--c, #d9b25a) 45%, transparent), inset 0 0 8px #000; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; pointer-events: auto; cursor: pointer; }
#skhud .lv b { font: 700 19px var(--serif, Georgia, serif); color: #f6e3a6; text-shadow: 0 1px 0 #000 } #skhud .lv small { font-size: 9px; letter-spacing: .1em; color: #b9a98d; margin-top: 2px }
#skhud .mid { display: flex; flex-direction: column; gap: 5px; align-items: stretch }
#skhud .res { height: 7px; border-radius: 4px; background: #0009; box-shadow: 0 0 0 1px #000a, inset 0 1px 2px #000; overflow: hidden; position: relative }
#skhud .res i { display: block; height: 100%; background: linear-gradient(#7fd0ff, #2f7fd0); transition: width .25s }
#skhud .khi { display: none; gap: 4px; justify-content: center; height: 8px } #skhud .khi.on { display: flex } #skhud .khi s { width: 14px; height: 6px; transform: skewX(-25deg); background: #0008; border: 1px solid #8fb0d8aa; transition: background .15s } #skhud .khi s.f { background: #cfe6ff; box-shadow: 0 0 8px #8fb0d8 }
#skhud .row { display: flex; gap: 5px; padding: 5px; background: rgba(18,12,10,.74); border: 1px solid var(--gold-d, #8a6a2c); border-radius: 9px; box-shadow: 0 6px 18px #0008 }
.sk { position: relative; width: 41px; height: 41px; border-radius: 7px; background: #0006; border: 1px solid #d9b25a44; overflow: hidden }
.sk img { width: 100%; height: 100%; display: block; image-rendering: auto }
.sk em { position: absolute; left: 3px; top: 1px; font: 700 11px var(--f, system-ui); font-style: normal; color: #fff; text-shadow: 0 1px 2px #000, 0 0 4px #000 }
.sk.empty { background: repeating-linear-gradient(45deg, #ffffff06 0 6px, #0000 6px 12px), #0005; border-style: dashed } .sk.empty img { display: none }
.sk .ring { position: absolute; inset: 0; border-radius: 7px; padding: 2px; display: none; pointer-events: none; background: conic-gradient(var(--c, #f0d890) var(--p), #0000 0); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude }
.sk.cd .ring { display: block; animation: sksweep var(--d) linear forwards }
.sk .cdv { position: absolute; inset: 0; display: none; background: conic-gradient(rgba(8,6,5,.78) var(--p), transparent 0) }
.sk.cd .cdv { display: block; animation: sksweep var(--d) linear forwards } .sk.cd img { filter: saturate(.4) brightness(.8) }
.sk.rdy { animation: skready .5s ease-out } .sk.err { animation: skshake .25s }
.sk.low img { filter: grayscale(.8) brightness(.6) }
#skxp { position: fixed; left: 0; right: 0; bottom: 0; height: 6px; z-index: 21; background: #0008; pointer-events: none }
#skxp i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #8a6a2c, #f0d890); box-shadow: 0 0 10px #d9b25a88; transition: width .4s }
#skxp.full i { animation: skglow 1.4s infinite; --c: #f0d890 }
#skxp::after { content: attr(data-t); position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); font: 600 10px var(--f, system-ui); color: #d9c9a3aa; letter-spacing: .08em; text-shadow: 0 1px 2px #000; opacity: 0; transition: opacity .3s }
#skxp.show::after { opacity: 1 }
#clspick, #skills { z-index: 45 }
#clspick .wrap { zoom: var(--ui, 1); width: min(1180px, calc(96vw / var(--ui, 1))); max-height: calc(94vh / var(--ui, 1)); overflow: auto; text-align: center; animation: skrise .5s cubic-bezier(.2, 1, .3, 1) }
#clspick h1 { font: 700 40px/1.1 var(--serif, Georgia, serif); color: var(--gold, #d9b25a); margin: 0 0 6px; text-shadow: 0 2px 0 #000, 0 0 30px #d9b25a40; letter-spacing: .03em }
#clspick .sub { color: var(--dim, #b9a98d); margin: 0 0 22px; font-size: 15px }
#clspick .cards { display: grid; grid-template-columns: repeat(5, minmax(170px, 1fr)); gap: 14px; padding: 4px 8px 10px }
.cc { --c: #d9b25a; position: relative; text-align: left; padding: 16px 14px 14px; border-radius: 12px; cursor: pointer; background: linear-gradient(180deg, #2f1d17, #1a100d); border: 1px solid color-mix(in srgb, var(--c) 40%, #3a2a20); box-shadow: 0 10px 30px #0008, inset 0 1px 0 #ffffff10; transition: transform .22s cubic-bezier(.2, 1, .3, 1), box-shadow .22s, border-color .22s; overflow: hidden }
.cc::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--c) 32%, transparent), transparent 62%); opacity: .55; transition: opacity .3s; pointer-events: none }
.cc:hover { transform: translateY(-6px); border-color: var(--c) } .cc:hover::before { opacity: 1 }
.cc.on { transform: translateY(-8px); border-color: var(--c); box-shadow: 0 0 0 2px var(--c), 0 16px 40px #000a, 0 0 34px color-mix(in srgb, var(--c) 50%, transparent) }
.cc canvas { display: block; margin: 0 auto 8px; width: 132px; height: 165px }
.cc h3 { margin: 0; font: 700 22px var(--serif, Georgia, serif); text-align: center; color: #f6e3a6; text-shadow: 0 2px 0 #000 }
.cc .pil { text-align: center; text-transform: uppercase; letter-spacing: .16em; font-size: 11px; color: var(--c); margin: 3px 0 10px; font-weight: 600 }
.cc ul { margin: 0; padding: 0; list-style: none; font-size: 13px; line-height: 1.45; color: #e3d8c0 } .cc li { padding-left: 14px; position: relative; margin-bottom: 5px } .cc li::before { content: ''; position: absolute; left: 0; top: 7px; width: 6px; height: 6px; background: var(--c); transform: rotate(45deg) }
.cc .br { margin-top: 10px; padding-top: 9px; border-top: 1px solid #ffffff14; font-size: 12px; color: #b9a98d } .cc .br b { color: #f0d890; font-weight: 600 }
#clspick .go { margin-top: 18px; display: flex; gap: 12px; justify-content: center } #clspick .go button { min-width: 180px; font-size: 16px; padding: 13px 20px } #clspick .go button:disabled { opacity: .35; cursor: default; filter: none }
#skills .panel { width: min(1240px, calc(97vw / var(--ui, 1))); max-height: calc(88vh / var(--ui, 1)); margin-top: 34px; border-radius: 12px; padding: 16px 18px; display: flex; gap: 18px; animation: skrise .35s cubic-bezier(.2, 1, .3, 1) }
#skills h2 { margin: 0 0 10px; font: 600 12px var(--f, system-ui); letter-spacing: .14em; color: var(--dim, #b9a98d); text-transform: uppercase }
#skills .tree { flex: 1; min-width: 0 } #skills .side { width: 262px; flex: none; display: flex; flex-direction: column; gap: 14px }
#skills .grid { display: grid; grid-template-columns: repeat(5, minmax(150px, 1fr)); grid-template-rows: auto auto; gap: 10px }
.tc { --c: #d9b25a; padding: 8px; border-radius: 10px; background: linear-gradient(180deg, #ffffff0a, #0000001c); border: 1px solid #ffffff14; position: relative }
.tc.lock { opacity: .42; filter: saturate(.5) } .tc.mine { border-color: color-mix(in srgb, var(--c) 55%, #0000); background: linear-gradient(180deg, color-mix(in srgb, var(--c) 12%, #0000), #0000001c) }
.tc header { font: 600 11px var(--f, system-ui); letter-spacing: .08em; text-transform: uppercase; color: var(--dim, #b9a98d); margin: 0 0 6px; display: flex; justify-content: space-between; gap: 6px } .tc header b { color: #f0d890; letter-spacing: .02em; text-transform: none; font-size: 13px; font-family: var(--serif, Georgia, serif) } .tc header span { opacity: .8 }
.skn { display: flex; gap: 8px; align-items: center; padding: 5px; border-radius: 8px; border: 1px solid #ffffff12; background: #0004; cursor: pointer; margin-bottom: 5px; position: relative; transition: border-color .15s, background .15s, transform .12s }
.skn:hover { border-color: #f0d890; background: #d9b25a1c } .skn:active { transform: scale(.98) }
.skn img { width: 38px; height: 38px; border-radius: 6px; flex: none; filter: grayscale(.85) brightness(.7) } .skn.on img { filter: none; box-shadow: 0 0 10px color-mix(in srgb, var(--c) 55%, #0000) }
.skn b { display: block; font-weight: 600; font-size: 12.5px; line-height: 1.2; color: #efe6d2 } .skn small { color: #b9a98d; font-size: 11px }
.skn .pl { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 20px; height: 20px; border-radius: 50%; background: #3f8f5a; color: #fff; font: 700 15px/20px system-ui; text-align: center; display: none; box-shadow: 0 0 8px #3f8f5a } .skn.can .pl { display: block; animation: skglow 1.6s infinite; --c: #5fd080 }
.skn.max small { color: #f0d890 } .skn.need { opacity: .55 } .skn.drag { cursor: grab }
#skills .stat { display: flex; align-items: center; gap: 8px; padding: 3px 0; font-size: 13px } #skills .stat span { flex: 1 } #skills .stat b { min-width: 28px; text-align: right; color: #f0d890 } #skills .stat button { width: 24px; height: 24px; padding: 0; font-size: 15px; line-height: 1 }
#skills .box { padding: 10px 12px; border-radius: 10px; background: #0003; border: 1px solid #ffffff14 }
#skills .head { display: flex; gap: 12px; align-items: center } #skills .head canvas { width: 64px; height: 64px; flex: none; border-radius: 50%; box-shadow: 0 0 18px color-mix(in srgb, var(--c) 50%, #0000) }
#skills .head h3 { margin: 0; font: 700 20px var(--serif, Georgia, serif); color: #f6e3a6 } #skills .head small { color: #b9a98d; display: block }
#skills .xpb { height: 8px; border-radius: 4px; background: #0008; overflow: hidden; margin: 8px 0 3px } #skills .xpb i { display: block; height: 100%; background: linear-gradient(90deg, #8a6a2c, #f0d890) }
#skills .chips { display: flex; flex-wrap: wrap; gap: 5px } #skills .chip { padding: 3px 8px; border-radius: 10px; background: #d9b25a22; border: 1px solid #d9b25a55; font-size: 12px } #skills .chip.z { opacity: .4 } #skills .chip b { color: #f0d890 }
#skills .barset { display: flex; gap: 6px; align-items: center; margin-top: 10px } #skills .barset .sk { width: 42px; height: 42px } #skills .barset .sk.over { border-color: #f0d890; box-shadow: 0 0 12px #f0d890 }
#skills .jb { font-size: 13px; line-height: 1.5 } #skills .jb .brs { display: flex; gap: 6px; margin: 8px 0 } #skills .jb .brs button { flex: 1; padding: 8px 6px; font-size: 13px } #skills .jb .brs button.on { border-color: #f0d890; box-shadow: 0 0 10px #d9b25a66; background: linear-gradient(180deg, #8a3a22, #5a1a16) }
#skills .jb .tp { height: 6px; background: #0008; border-radius: 3px; overflow: hidden; margin: 4px 0 } #skills .jb .tp i { display: block; height: 100%; background: #5fd080 }
#skills .x { position: absolute; right: 10px; top: 8px; width: 30px; height: 30px; padding: 0; font-size: 16px }
#sktip { position: fixed; z-index: 70; pointer-events: none; background: #120d0af5; border: 1px solid #d9b25a; border-radius: 9px; padding: 10px 12px; max-width: 300px; display: none; font: 13px/1.5 var(--f, system-ui); color: #efe6d2; box-shadow: 0 8px 26px #000b }
#sktip h4 { margin: 0 0 2px; font: 700 16px var(--serif, Georgia, serif); color: #f6e3a6 } #sktip .m { color: #b9a98d; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; margin-bottom: 6px } #sktip .n { color: #9fe08a } #sktip .w { color: #ff9a8a }
@media (max-width: 900px) { #clspick .cards { grid-template-columns: repeat(2, 1fr) } #skills .panel { flex-direction: column; overflow: auto } #skills .side { width: auto } }
`;

// ---- icons: drawn from the skill kind, tinted by class ------------------------------------------------------------
const icons = new Map();
function glyph(g, kind, col) {
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round';
  const L = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  switch (kind) {
    case 'melee': g.lineWidth = 4; g.beginPath(); g.arc(8, 40, 30, -1.25, -0.2); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(11, 38, 21, -1.2, -0.3); g.stroke(); L(34, 8, 38, 12); break;
    case 'dash': L(8, 14, 30, 14); L(4, 24, 34, 24); L(8, 34, 30, 34); L(30, 17, 40, 24, 30, 31); break;
    case 'proj': L(6, 38, 34, 10); g.beginPath(); g.moveTo(38, 6); g.lineTo(30, 10); g.lineTo(34, 14); g.closePath(); g.fill(); L(6, 38, 4, 30); L(6, 38, 14, 40); break;
    case 'area': g.beginPath(); g.arc(24, 24, 7, 0, 7); g.fill(); g.beginPath(); g.arc(24, 24, 15, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(24, 24, 21, 0.3, 5.9); g.stroke(); break;
    case 'heal': g.lineWidth = 7; L(24, 10, 24, 38); L(10, 24, 38, 24); break;
    case 'shield': g.beginPath(); g.moveTo(24, 6); g.lineTo(40, 12); g.lineTo(38, 28); g.quadraticCurveTo(34, 38, 24, 42); g.quadraticCurveTo(14, 38, 10, 28); g.lineTo(8, 12); g.closePath(); g.stroke(); g.globalAlpha = .3; g.fill(); g.globalAlpha = 1; break;
    case 'buff': L(12, 24, 24, 12, 36, 24); L(12, 36, 24, 24, 36, 36); break;
    case 'summon': g.beginPath(); g.arc(24, 26, 9, 0, 7); g.stroke(); g.beginPath(); g.arc(21, 25, 2, 0, 7); g.arc(28, 25, 2, 0, 7); g.fill(); L(24, 17, 24, 10); g.beginPath(); g.arc(24, 8, 3, 0, 7); g.fill(); L(14, 38, 34, 38); break;
    case 'wall': L(6, 14, 42, 14); L(6, 26, 42, 26); L(6, 38, 42, 38); L(16, 14, 16, 26); L(30, 26, 30, 38); L(36, 14, 36, 26); break;
    case 'util': g.beginPath(); g.arc(24, 24, 9, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L(24 + Math.cos(a) * 12, 24 + Math.sin(a) * 12, 24 + Math.cos(a) * 18, 24 + Math.sin(a) * 18); } break;
    default: g.beginPath(); g.moveTo(24, 8); g.lineTo(36, 24); g.lineTo(24, 40); g.lineTo(12, 24); g.closePath(); g.stroke(); g.globalAlpha = .35; g.fill(); g.globalAlpha = 1;   // passive: a gem
  }
}
export function skillIcon(id) {
  if (icons.has(id)) return icons.get(id);
  const s = SKILLS[id], K = CLASSES[s.cls], col = (s.spec && FXCOL[s.spec.fx]) || (K ? K.color : '#d9b25a');
  const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(18, 14, 2, 24, 24, 34); gr.addColorStop(0, '#4a3326'); gr.addColorStop(1, '#150d0a');
  g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
  g.globalAlpha = .22; g.fillStyle = col; g.beginPath(); g.arc(24, 24, 20, 0, 7); g.fill(); g.globalAlpha = 1;
  glyph(g, s.type === 'B' ? 'passive' : s.spec.p === 'proj' || s.spec.p === 'summon' && s.spec.kind === 'rain' ? 'proj' : s.spec.p, col);
  g.strokeStyle = col + '88'; g.lineWidth = 1.5; g.strokeRect(1, 1, 46, 46);
  const url = cv.toDataURL(); icons.set(id, url); return url;
}
function emblem(cv, K, tall) {   // class card art: a lit disc with the class glyph and drifting sparks (tall: the card's backdrop behind the 3D avatar)
  const g = cv.getContext('2d'), S = cv.width, c = S / 2; if (tall) g.translate(0, (cv.height - S) / 2);
  const gr = g.createRadialGradient(c, c * 0.8, S * 0.05, c, c, S * 0.5); gr.addColorStop(0, K.color + 'cc'); gr.addColorStop(0.55, K.color + '33'); gr.addColorStop(1, '#0000');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = K.color; g.lineWidth = 2; g.beginPath(); g.arc(c, c, S * 0.36, 0, 7); g.stroke(); g.globalAlpha = .4; g.beginPath(); g.arc(c, c, S * 0.43, 0, 7); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = '#1b120e'; g.beginPath(); g.arc(c, c, S * 0.33, 0, 7); g.fill();
  g.font = `${S * 0.4}px "Noto Serif", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = K.color; g.shadowColor = K.color; g.shadowBlur = 16; g.fillText(K.icon, c, c + S * 0.02); g.shadowBlur = 0;
  let sd = K.vi.length * 977; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = S * (0.3 + r() * 0.2); g.globalAlpha = .3 + r() * .6; g.fillStyle = '#fff6d0'; g.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 1.6, 1.6); }
  g.globalAlpha = 1;
}

// ---- the effect pool ------------------------------------------------------------------------------------------------
const NP = 768, NR = 10, NE = 16, NG = 160, NA = 4;   // sparks, flat rings, emitters, billboard glows, vertical arcs
export class Pool {
  constructor(scene) {
    this.px = new Float32Array(NP * 3); this.pv = new Float32Array(NP * 3); this.pt = new Float32Array(NP).fill(-1e9); this.pl = new Float32Array(NP); this.ps = new Float32Array(NP); this.pg = new Float32Array(NP); this.pc = new Float32Array(NP * 3);
    this.cur = 0; this.pk = new Float32Array(NP);   // pk > 0: the spark is a streak, stretched pk times along its velocity
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    const ma = this.mesh.instanceMatrix.array; for (let i = 0; i < NP; i++) { ma[i * 16] = ma[i * 16 + 5] = ma[i * 16 + 10] = 0; ma[i * 16 + 15] = 1; }
    // glows: soft round billboards (impact flashes, muzzle flashes, embers, steam), one instanced mesh with a procedural radial texture
    {
      const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2, a = Math.max(0, 1 - r), v = Math.round(255 * Math.pow(a, 1.1)); d.set([v, v, v, v], (y * N + x) * 4); }
      const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); tex.needsUpdate = true; tex.magFilter = tex.minFilter = THREE.LinearFilter;
      this.gmesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NG);
      this.gmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.gmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(NG * 3), 3); this.gmesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.gmesh.frustumCulled = false; this.gmesh.count = 0; scene.add(this.gmesh);
      this.gx = new Float32Array(NG * 3); this.gv = new Float32Array(NG * 3); this.gt = new Float32Array(NG).fill(-1e9); this.gl = new Float32Array(NG); this.gs0 = new Float32Array(NG); this.gs1 = new Float32Array(NG); this.gc = new Float32Array(NG * 3); this.gcur = 0; this.glive = 0;
      const ga = this.gmesh.instanceMatrix.array; for (let i = 0; i < NG; i++) { ga[i * 16 + 15] = 1; }
    }
    // arcs: vertical crescents and one full vertical ring that sweep and fade (slashes, shield discs); i 0-2 crescents, 3 a full ring
    {
      const cg = new THREE.RingGeometry(0.7, 1, 32, 1, Math.PI / 2 - 1.15, 2.3), fg = new THREE.RingGeometry(0.86, 1, 40);
      this.arcs = []; this.at = new Float32Array(NA).fill(1e9); this.al = new Float32Array(NA).fill(1); this.a0 = new Float32Array(NA); this.a1 = new Float32Array(NA); this.ao = new Float32Array(NA); this.ar = new Float32Array(NA); this.av = new Float32Array(NA);
      for (let i = 0; i < NA; i++) { const m = new THREE.Mesh(i < 3 ? cg : fg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; m.rotation.order = 'YXZ'; scene.add(m); this.arcs.push(m); }
    }
    // rings (flat, additive): shockwaves, crescents, domes' base
    const rg = new THREE.RingGeometry(0.82, 1, 48); rg.rotateX(-Math.PI / 2); const cg = new THREE.RingGeometry(0.55, 1, 28, 1, -1.0, 2.0); cg.rotateX(-Math.PI / 2);
    this.rings = []; this.rt = new Float32Array(NR).fill(1e9); this.rl = new Float32Array(NR).fill(1); this.r0 = new Float32Array(NR); this.r1 = new Float32Array(NR); this.ro = new Float32Array(NR);
    for (let i = 0; i < NR; i++) { const m = new THREE.Mesh(i < 7 ? rg : cg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; scene.add(m); this.rings.push(m); }
    const pg = new THREE.CylinderGeometry(0.55, 0.9, 1, 20, 1, true); pg.translate(0, 0.5, 0);
    this.pillars = [0, 1].map(() => { const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
    this.qt = new Float32Array(2).fill(1e9); this.ql = new Float32Array(2).fill(1); this.qh = new Float32Array(2);
    // emitters: [x, y, z] follow flag, until (s), acc, kind, colour index
    this.ex = new Float32Array(NE * 3); this.ef = new Uint8Array(NE); this.eu = new Float32Array(NE).fill(-1); this.ea = new Float32Array(NE); this.ek = new Uint8Array(NE); this.er = new Float32Array(NE); this.ec = new Float32Array(NE * 3);
    this.t = 0; this._c = [0, 0, 0];
  }
  spark(x, y, z, vx, vy, vz, life, size, c, delay = 0, grav = 0, stretch = 0) {
    const i = this.cur; this.cur = (i + 1) % NP; const k = i * 3; this.pk[i] = stretch;
    this.px[k] = x; this.px[k + 1] = y; this.px[k + 2] = z; this.pv[k] = vx; this.pv[k + 1] = vy; this.pv[k + 2] = vz;
    this.pt[i] = this.t + delay; this.pl[i] = life; this.ps[i] = size; this.pg[i] = grav; this.pc[k] = c[0]; this.pc[k + 1] = c[1]; this.pc[k + 2] = c[2];
  }
  // a soft billboard glow: grows from size s0 to s1 over `life`, fades out, optionally drifts
  glow(x, y, z, s0, s1, life, c, vx = 0, vy = 0, vz = 0, delay = 0) {
    const i = this.gcur; this.gcur = (i + 1) % NG; const k = i * 3;
    this.gx[k] = x; this.gx[k + 1] = y; this.gx[k + 2] = z; this.gv[k] = vx; this.gv[k + 1] = vy; this.gv[k + 2] = vz; this.gt[i] = this.t + delay; this.gl[i] = life; this.gs0[i] = s0; this.gs1[i] = s1; this.gc[k] = c[0] * 2.4; this.gc[k + 1] = c[1] * 2.4; this.gc[k + 2] = c[2] * 2.4;   // additive glows over a sunlit world need the push
  }
  // a vertical arc (i 0-2) or ring (i 3) facing along yaw (the cast direction), rolled by `roll` and swept by `sweep` radians over its life
  arc(i, x, y, z, yaw, roll, sweep, r0, r1, life, op, c) {
    i = Math.min(NA - 1, Math.max(0, i)); const m = this.arcs[i]; m.position.set(x, y, z); m.rotation.set(0, yaw, roll); m.material.color.setRGB(c[0], c[1], c[2]); m.visible = true;
    this.at[i] = this.t; this.al[i] = life; this.a0[i] = r0; this.a1[i] = r1; this.ao[i] = op; this.ar[i] = roll; this.av[i] = sweep; m.scale.setScalar(r0); m.material.opacity = op;
  }
  ring(i, x, y, z, yaw, r0, r1, life, op, c, crescent) {
    const k = crescent ? 7 + (i % 3) : i % 7, m = this.rings[k]; m.position.set(x, y, z); m.rotation.set(0, yaw, 0); m.material.color.setRGB(c[0], c[1], c[2]); m.visible = true;
    this.rt[k] = this.t; this.rl[k] = life; this.r0[k] = r0; this.r1[k] = r1; this.ro[k] = op; m.scale.setScalar(r0); m.material.opacity = op;
  }
  pillar(i, x, y, z, h, life, c) { const m = this.pillars[i]; m.position.set(x, y, z); m.material.color.setRGB(c[0], c[1], c[2]); m.visible = true; this.qt[i] = this.t; this.ql[i] = life; this.qh[i] = h; }
  emit(f, x, y, z, secs, kind, r, c) { let slot = -1; for (let i = 0; i < NE; i++) if (this.eu[i] < this.t) { slot = i; break; } if (slot < 0) slot = this.ecur = ((this.ecur | 0) + 1) % NE; this.ef[slot] = f; this.ex[slot * 3] = x; this.ex[slot * 3 + 1] = y; this.ex[slot * 3 + 2] = z; this.eu[slot] = this.t + secs; this.ek[slot] = kind; this.er[slot] = r; this.ea[slot] = 0; this.ec[slot * 3] = c[0]; this.ec[slot * 3 + 1] = c[1]; this.ec[slot * 3 + 2] = c[2]; }
  update(dt, ppos, cam) {
    this.t += dt; const t = this.t, ma = this.mesh.instanceMatrix.array, ca = this.mesh.instanceColor.array; let top = 0;   // draw only up to the last live mote (512 idle boxes were 6 k triangles every frame)
    for (let i = 0; i < NP; i++) {
      const age = t - this.pt[i], l = this.pl[i], o = i * 16, k = i * 3;
      if (age < 0 || age > l) { ma[o] = ma[o + 1] = ma[o + 2] = ma[o + 4] = ma[o + 5] = ma[o + 6] = ma[o + 8] = ma[o + 9] = ma[o + 10] = 0; continue; }
      top = i + 1; this.pv[k + 1] -= this.pg[i] * dt; this.px[k] += this.pv[k] * dt; this.px[k + 1] += this.pv[k + 1] * dt; this.px[k + 2] += this.pv[k + 2] * dt;
      const u = age / l, f = 1 - u * u, s = this.ps[i] * (0.4 + 0.6 * f), pk = this.pk[i], vx = this.pv[k], vy = this.pv[k + 1], vz = this.pv[k + 2], sp = Math.hypot(vx, vy, vz);
      if (pk > 0 && sp > 0.05) {   // a streak: z axis along the velocity (length s * pk), x and y across it
        const dx = vx / sp, dy = vy / sp, dz = vz / sp; let rx, ry, rz;
        if (Math.abs(dy) > 0.95) { rx = 0; ry = -dz; rz = dy; } else { rx = dz; ry = 0; rz = -dx; }   // right = up x dir (or x x dir near the vertical)
        const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl; const ux = dy * rz - dz * ry, uy = dz * rx - dx * rz, uz = dx * ry - dy * rx, L = s * pk;
        ma[o] = rx * s; ma[o + 1] = ry * s; ma[o + 2] = rz * s; ma[o + 4] = ux * s; ma[o + 5] = uy * s; ma[o + 6] = uz * s; ma[o + 8] = dx * L; ma[o + 9] = dy * L; ma[o + 10] = dz * L;
      } else { ma[o] = ma[o + 5] = ma[o + 10] = s; ma[o + 1] = ma[o + 2] = ma[o + 4] = ma[o + 6] = ma[o + 8] = ma[o + 9] = 0; }
      ma[o + 12] = this.px[k]; ma[o + 13] = this.px[k + 1]; ma[o + 14] = this.px[k + 2];
      ca[k] = this.pc[k] * f; ca[k + 1] = this.pc[k + 1] * f; ca[k + 2] = this.pc[k + 2] * f;
    }
    this.mesh.count = top; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < NR; i++) {
      const m = this.rings[i]; if (!m.visible) continue; const u = (t - this.rt[i]) / this.rl[i];
      if (u >= 1) { m.visible = false; continue; }
      m.scale.setScalar(this.r0[i] + (this.r1[i] - this.r0[i]) * (1 - (1 - u) * (1 - u))); m.material.opacity = this.ro[i] * (1 - u);
    }
    {   // glows: camera-facing quads
      const ga = this.gmesh.instanceMatrix.array, gc = this.gmesh.instanceColor.array, e = cam && cam.matrixWorld.elements; let gt = 0, live = 0;
      for (let i = 0; i < NG; i++) {
        const age = t - this.gt[i], l = this.gl[i], o = i * 16, k = i * 3;
        if (age < 0 || age > l) { ga[o] = ga[o + 1] = ga[o + 2] = ga[o + 4] = ga[o + 5] = ga[o + 6] = ga[o + 8] = ga[o + 9] = ga[o + 10] = 0; continue; }
        gt = i + 1; live++; const u = age / l, f = (1 - u) * (1 - u), s = this.gs0[i] + (this.gs1[i] - this.gs0[i]) * Math.sqrt(u);
        this.gx[k] += this.gv[k] * dt; this.gx[k + 1] += this.gv[k + 1] * dt; this.gx[k + 2] += this.gv[k + 2] * dt;
        if (e) { ga[o] = e[0] * s; ga[o + 1] = e[1] * s; ga[o + 2] = e[2] * s; ga[o + 4] = e[4] * s; ga[o + 5] = e[5] * s; ga[o + 6] = e[6] * s; ga[o + 8] = e[8] * 0.01; ga[o + 9] = e[9] * 0.01; ga[o + 10] = e[10] * 0.01; } else { ga[o] = ga[o + 5] = s; }
        ga[o + 12] = this.gx[k]; ga[o + 13] = this.gx[k + 1]; ga[o + 14] = this.gx[k + 2]; gc[k] = this.gc[k] * f; gc[k + 1] = this.gc[k + 1] * f; gc[k + 2] = this.gc[k + 2] * f;
      }
      this.glive = live; this.gmesh.count = gt; this.gmesh.instanceMatrix.needsUpdate = true; this.gmesh.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < NA; i++) {
      const m = this.arcs[i]; if (!m.visible) continue; const u = (t - this.at[i]) / this.al[i];
      if (u >= 1) { m.visible = false; continue; }
      m.scale.setScalar(this.a0[i] + (this.a1[i] - this.a0[i]) * (1 - (1 - u) * (1 - u))); m.rotation.z = this.ar[i] + this.av[i] * (1 - (1 - u) * (1 - u)); m.material.opacity = this.ao[i] * (1 - u * u);
    }
    for (let i = 0; i < 2; i++) { const m = this.pillars[i]; if (!m.visible) continue; const u = (t - this.qt[i]) / this.ql[i]; if (u >= 1) { m.visible = false; continue; } const w = 1 - u; m.scale.set(w * 0.8 + 0.2, this.qh[i] * Math.min(1, u * 8), w * 0.8 + 0.2); m.material.opacity = 0.55 * w; }
    for (let e = 0; e < NE; e++) {
      if (this.eu[e] < t) continue;
      this.ea[e] += dt; const step = this.ek[e] === 2 ? 0.05 : 0.09; if (this.ea[e] < step) continue; this.ea[e] -= step;
      const cx = this.ef[e] ? ppos[0] : this.ex[e * 3], cy = (this.ef[e] ? ppos[1] : this.ex[e * 3 + 1]), cz = this.ef[e] ? ppos[2] : this.ex[e * 3 + 2];
      const c = this._c; c[0] = this.ec[e * 3]; c[1] = this.ec[e * 3 + 1]; c[2] = this.ec[e * 3 + 2];
      const a = Math.random() * 6.283;
      if (this.ek[e] === 1) this.spark(cx + Math.cos(a) * this.er[e], cy + 0.1, cz + Math.sin(a) * this.er[e], 0, 1.4 + Math.random(), 0, 0.7, 0.09, c);          // aura: motes rise from a ring
      else if (this.ek[e] === 2) { const w = t * 5 + e; this.spark(cx + Math.cos(w) * this.er[e], cy + 1.3 + Math.sin(w * 1.3) * 0.25, cz + Math.sin(w) * this.er[e], 0, 0, 0, 0.35, 0.13, c); }   // orbiting orb with a trail
      else this.spark(cx + (Math.random() - 0.5) * this.er[e], cy + 0.9, cz + (Math.random() - 0.5) * this.er[e], 0, 0.3, 0, 0.5, 0.07, c);                    // zone / turret glow
    }
  }
}

export class Skills {
  constructor(g) {
    this.g = g; this.st = null; this.slots = []; this.prompted = false; this.pickSel = null; this.branchSel = 'a'; this.rgb = new Map();
    if (!document.getElementById('skcss')) { const st = document.createElement('style'); st.id = 'skcss'; st.textContent = CSS; document.head.appendChild(st); }
    document.body.insertAdjacentHTML('beforeend', `<div id="skxp" data-t=""><i></i></div>
      <div id="skhud" style="display:none"><div class="lv" title="Kỹ năng (K)"><b>1</b><small>CẤP</small></div><div class="mid"><div class="khi"></div><div class="res"><i></i></div><div class="row"></div></div></div>
      <div id="clspick" class="screen hidden"><div class="wrap"></div></div><div id="skills" class="screen see hidden"><div class="panel"></div></div><div id="sktip"></div>`);
    this.hud = $('#skhud'); this.row = $('#skhud .row'); this.pool = new Pool(g.W.scene); this.pool.ppos = this.ppos = [0, 0, 0];
    this.row.innerHTML = Array.from({ length: BAR_SLOTS }, (_, i) => `<div class="sk empty" data-i="${i}"><img><em></em><div class="cdv"></div><div class="ring"></div></div>`).join('');
    this.slotEls = [...this.row.children];
    for (const el of this.slotEls) el.addEventListener('animationend', e => { if (e.animationName === 'sksweep') { el.classList.remove('cd'); el.classList.add('rdy'); setTimeout(() => el.classList.remove('rdy'), 520); } });
    $('#skhud .lv').onclick = () => this.toggleTree();
    addEventListener('mousemove', e => { if (document.pointerLockElement) return; const tp = $('#sktip'); tp.style.left = Math.min(innerWidth - 320, e.clientX + 16) + 'px'; tp.style.top = Math.min(innerHeight - 220, e.clientY + 14) + 'px'; });
  }
  keyOf(i) { if (i === 0 && this.g.guns && this.g.guns.active) return 'Alt+1';   // UX §5: with a gun in hand R reloads, skill 1 moves to Alt+1
    const k = this.g.settings && this.g.settings.keys && this.g.settings.keys[BAR_ACTIONS[i]]; return k ? k.replace(/^Key/, '').replace(/^Digit/, '') : ''; }
  colour(name) { let c = this.rgb.get(name); if (!c) { const h = (FXCOL[name] || name || '#ffffff').replace('#', ''); c = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255]; this.rgb.set(name, c); } return c; }
  clsColour(id) { const s = SKILLS[id]; return (s && s.spec && FXCOL[s.spec.fx]) || (s && CLASSES[s.cls] && CLASSES[s.cls].color) || '#d9b25a'; }
  get on() { return this.g.surv && this.g.surv.on; }

  // ---- messages -----------------------------------------------------------------------------------------------------
  onServer(m) {
    if (m.t === 'fx') { this.fx(m); return true; }
    if (m.t !== 'cls') return false;
    if (m.err) { this.g.toast(m.err); this.slotEls.forEach(el => { el.classList.remove('err'); void el.offsetWidth; }); this.slotEls[this.lastSlot | 0] && this.slotEls[this.lastSlot | 0].classList.add('err'); return true; }
    if (m.part) {
      if (!this.st) return true;
      this.st.res = m.res; this.st.resMax = m.resMax; this.st.khi = m.khi; this.drawRes();
      if (m.cast) this.startCd(m.cast.id, m.cast.ms, m.cast.ms);
      return true;
    }
    const first = !this.st, old = this.st; this.st = m; this.mods = passiveSum(m.skills);   // the passives: dig time and reach on the client
    if (!this.on) return true;
    if (m.id) { this.hud.style.display = ''; this.hud.style.setProperty('--c', CLASSES[m.id].color); }
    this.drawBar(); this.drawRes(); this.drawXp(old); hcSkills(m);
    if (m.cd) for (const id in m.cd) this.startCd(id, SKILLS[id].cd * 1000, m.cd[id]);
    if (this.g.overlay === 'skills') this.drawTree();
    if (this.g.overlay === 'clspick' && m.id && !first) { this.closePanel(); this.g.toast(`Bạn là ${CLASSES[m.id].vi}`, 'Kỹ năng đầu tiên đã sẵn trên thanh kỹ năng'); }
    return true;
  }
  startCd(id, total, remain) {
    const i = this.st.bar.indexOf(id); if (i < 0) return; const el = this.slotEls[i];
    el.style.setProperty('--d', total / 1000 + 's'); el.style.animationDelay = ''; el.classList.remove('cd'); void el.offsetWidth;
    const cdv = el.querySelector('.cdv'); cdv.style.animationDelay = -((total - remain) / 1000) + 's'; el.classList.add('cd');
  }
  drawBar() {
    const s = this.st; if (!s) return;
    s.bar.forEach((id, i) => {
      const el = this.slotEls[i], img = el.querySelector('img'), em = el.querySelector('em'); em.textContent = this.keyOf(i); el.title = `${this.keyOf(i)} · Alt+${i + 1}`;
      if (id) { el.classList.remove('empty'); img.src = skillIcon(id); el.dataset.sk = id; } else { el.classList.add('empty'); el.dataset.sk = ''; }
    });
  }
  drawRes() {
    const s = this.st; if (!s) return; this.hud.querySelector('.res i').style.width = Math.min(100, 100 * s.res / s.resMax) + '%';
    const k = this.hud.querySelector('.khi'), has = s.skills && s.skills.khi_chuoi; k.classList.toggle('on', !!has);
    if (has) { if (k.children.length !== 5) k.innerHTML = '<s></s><s></s><s></s><s></s><s></s>'; for (let i = 0; i < 5; i++) k.children[i].classList.toggle('f', i < (s.khi | 0)); }
  }
  drawXp(old) {
    const s = this.st, el = $('#skxp'), full = s.need && s.level >= s.cap; el.querySelector('i').style.width = (s.need ? Math.min(100, 100 * s.xp / s.need) : 100) + '%';
    el.classList.toggle('full', !!full); el.dataset.t = full ? `Cấp ${s.level} — đã đủ cấp của bậc, hãy chuyển job (K)` : `Cấp ${s.level} · ${s.xp.toLocaleString('vi-VN')} / ${s.need.toLocaleString('vi-VN')} kinh nghiệm`;
    this.hud.querySelector('.lv b').textContent = s.level; hcXp(s, el); el.classList.add('show'); clearTimeout(this.xpT); this.xpT = setTimeout(() => el.classList.remove('show'), 2600);
    if (old && s.level > old.level) { this.g.toast(`Lên cấp ${s.level}!`, `+${5 * (s.level - old.level)} điểm tố chất, +${s.level - old.level} điểm kỹ năng`); this.g.audio && this.g.audio.ui && this.g.audio.ui(); }
  }

  // ---- keys ---------------------------------------------------------------------------------------------------------
  key(a, e, locked) {
    if (!this.on) return false;
    if (a === 'skills' && (!this.g.overlay || this.g.overlay === 'skills' || this.g.overlay === 'clspick')) { e.preventDefault(); if (this.st && !this.st.id) this.openPick(); else this.toggleTree(); return true; }
    if (e.altKey && /^Digit[1-8]$/.test(e.code) && locked && this.st && this.st.id) { e.preventDefault(); if (!e.repeat) this.cast(+e.code[5] - 1); return true; }   // Alt+1..8
    const i = BAR_ACTIONS.indexOf(a);
    if (i >= 0 && locked && this.st && this.st.id) { e.preventDefault(); if (!e.repeat) this.cast(i); return true; }
    return false;
  }
  cast(i) {
    hcCombat(); const id = this.st.bar[i]; this.lastSlot = i; if (!id) { this.g.toast('Ô kỹ năng trống', 'Mở bảng kỹ năng (K) rồi kéo kỹ năng vào ô'); return; }
    this.g.send({ t: 'cast', slot: i, dir: this.g.player.dir() });
  }

  // ---- panels ---------------------------------------------------------------------------------------------------------
  openOverlay(name) { this.g.overlay = name; document.exitPointerLock && document.exitPointerLock(); $('#' + name).classList.remove('hidden'); }
  closePanel() { const o = this.g.overlay; if (o !== 'skills' && o !== 'clspick') return; if (this.prev) this.prev.clear(); $('#' + o).classList.add('hidden'); $('#sktip').style.display = 'none'; this.g.overlay = null; lockPointer(); }
  toggleTree() { if (!this.st) return; if (this.g.overlay === 'skills') this.closePanel(); else if (!this.st.id) this.openPick(); else if (!this.g.overlay) { this.openOverlay('skills'); this.drawTree(); } }

  openPick() {
    if (this.g.overlay && this.g.overlay !== 'clspick' && this.g.overlay !== 'skills') return;
    if (this.g.overlay === 'skills') this.closePanel();
    this.pickSel = this.st && this.st.id || this.pickSel; this.openOverlay('clspick'); this.drawPick();
  }
  drawPick() {
    const w = $('#clspick .wrap'), cur = this.st && this.st.id, repick = this.st && this.st.repick;
    w.innerHTML = `<h1>Chọn con đường của bạn</h1><p class="sub">${cur ? (repick ? 'Bạn có thể đổi lớp miễn phí trong 30 phút đầu.' : 'Đã quá 30 phút đầu, không đổi lớp được nữa.') : 'Mỗi lớp mạnh ở một việc khác nhau. Đổi lớp tự do trong 30 phút đầu.'}</p><div class="cards">${CLASS_IDS.map(id => {
      const K = CLASSES[id], first = treeFor(id, 1, null)[0].skills.map(s => SKILLS[s]).find(s => s.type === 'C');
      return `<div class="cc${this.pickSel === id ? ' on' : ''}" data-id="${id}" style="--c:${K.color}"><canvas width="264" height="330"></canvas><h3>${K.vi}</h3><div class="pil">${K.pillar}</div><ul>${K.blurb.map(b => `<li>${esc(b)}</li>`).join('')}</ul><div class="br">Nhánh: <b>${K.branches.a}</b> · <b>${K.branches.b}</b><br>Kỹ năng đầu: <b>${first.vi}</b></div></div>`;
    }).join('')}</div><div class="go"><button class="ghost" id="cpx">${cur ? 'Đóng' : 'Để sau'}</button><button id="cpok" ${this.pickSel && (!cur || repick) ? '' : 'disabled'}>${this.pickSel ? (cur === this.pickSel ? 'Đang là ' + CLASSES[this.pickSel].vi : 'Chọn ' + CLASSES[this.pickSel].vi) : 'Chọn một lớp'}</button></div>`;
    this.startPreview(w);
    w.querySelectorAll('.cc').forEach(el => { el.onclick = () => { this.pickSel = el.dataset.id; this.drawPick(); }; });
    $('#cpx').onclick = () => this.closePanel(); $('#cpok').onclick = () => { if (this.pickSel && this.pickSel !== cur) this.g.send({ t: 'pickClass', id: this.pickSel }); else this.closePanel(); };
  }

  // UX-1.4: the cards show the class avatar in 3D. One ClassPreview (one render target on the game's own renderer) serves all five;
  // if it cannot start the 2D emblem stays.
  startPreview(w) {
    const cvs = [...w.querySelectorAll('.cc canvas')];
    cvs.forEach(cv => { const id = cv.closest('.cc').dataset.id, back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height; emblem(back, CLASSES[id], true); cv.getContext('2d').drawImage(back, 0, 0); cv._back = back; });
    try {
      this.prev ||= new ClassPreview(this.g.W.r); this.prev.clear();
      for (const cv of cvs) this.prev.add(cv, cv.closest('.cc').dataset.id, cv._back);
    } catch (e) { console.warn('class preview off:', e.message); this.prev = null; }
  }
  canLearn(s) {
    const st = this.st; if (!st || !st.id || (s.cls !== st.id && s.cls !== '*') || s.tier > st.tier) return false;
    if (s.tier >= 2 && s.tier <= 4 && s.branch !== st.branch) return false;
    const lv = st.skills[s.id] | 0; if (lv >= s.max || st.sp[s.tier] < 1) return false;
    return !(s.req && (st.skills[s.req.id] | 0) < s.req.lv);
  }
  node(id) {
    const s = SKILLS[id], st = this.st, lv = st.skills[id] | 0, can = this.canLearn(s), need = s.req && (st.skills[s.req.id] | 0) < s.req.lv;
    return `<div class="skn${lv ? ' on' : ''}${can ? ' can' : ''}${lv >= s.max ? ' max' : ''}${need ? ' need' : ''}${s.type === 'B' ? ' pas' : ''}${lv && s.type === 'C' ? ' drag' : ''}" data-id="${id}" ${lv && s.type === 'C' ? 'draggable="true"' : ''}><img src="${skillIcon(id)}"><div><b>${s.vi}</b><small>${s.type === 'B' ? 'bị động · ' : ''}${lv} / ${s.max}${need ? ` · cần ${esc(SKILLS[s.req.id].vi)} ${s.req.lv}` : ''}</small></div><span class="pl">+</span></div>`;
  }
  drawTree() {
    const st = this.st, K = CLASSES[st.id], P = $('#skills .panel'), ok = (t, b) => t <= st.tier && (t === 1 || t === 5 || b === st.branch);
    const cell = (t, b, row) => {
      const grp = (K ? Object.entries(K.skills).find(([k]) => parseInt(k, 10) === t && (!b || k.endsWith(b))) : null), ids = grp ? grp[1].map(s => s.id) : [], open = ok(t, b), jn = jobName(st.id, t, b), mine = open && t <= st.tier;
      const place = t === 1 || t === 5 ? `grid-row:1 / 3;` : `grid-row:${b === 'a' ? 1 : 2};`;
      return `<div class="tc${mine ? ' mine' : ''}${open ? '' : ' lock'}" style="grid-column:${t};${place}--c:${K.color}"><header><span>${TIER_VI[t]}${t > st.tier ? ' · cấp ' + TIER_LEVEL[t] : ''}</span><span>${t <= st.tier && st.sp[t] ? `<b style="color:#6fe05a">${st.sp[t]} điểm</b>` : ''}</span></header><header style="margin-top:-2px"><b>${jn}</b></header>${ids.map(id => this.node(id)).join('')}${t === 5 ? `<header style="margin-top:8px"><span>Ấn Kỷ chung</span></header>${['bung_tinh', 'buoc_dong_ho', 'ngung_khac', 'khien_ky_nguyen'].map(id => this.node(id)).join('')}` : ''}</div>`;
    };
    const cells = [cell(1, null), cell(2, 'a'), cell(2, 'b'), cell(3, 'a'), cell(3, 'b'), cell(4, 'a'), cell(4, 'b'), cell(5, null)].join('');
    const next = st.next, trial = st.trial, spent = k => st.pts[k];
    const jb = !next ? '<div class="jb">Đã ở bậc cao nhất.</div>' : trial ? `<div class="jb"><b>Thử Thách Nghề · ${TIER_VI[trial.tier]}</b><br>${esc(trial.vi)}<div class="tp"><i style="width:${Math.min(100, 100 * trial.kills / trial.need)}%"></i></div>Hạ quái ${trial.kills}/${trial.need}${trial.items.length ? '<br>Nộp: ' + trial.items.map(([k, n]) => `${esc(ITEMS[ITEM[k]].vi)} ×${n}`).join(', ') : ''}<div class="brs"><button class="ghost" id="jcancel">Bỏ</button><button id="jclaim" ${trial.kills >= trial.need ? '' : 'disabled style="opacity:.45"'}>Hoàn thành</button></div></div>`
      : st.level < next.level ? `<div class="jb">Chuyển lên <b>${TIER_VI[next.tier]}</b> khi đạt <b>cấp ${next.level}</b>.<br><small style="color:#b9a98d">${next.trial ? esc(next.trial.vi) : ''}</small></div>`
      : `<div class="jb"><b>Sẵn sàng chuyển lên ${TIER_VI[next.tier]}!</b>${next.tier === 2 ? `<div class="brs">${['a', 'b'].map(b => `<button class="${this.branchSel === b ? 'on' : ''}" data-b="${b}">${K.branches[b]}<br><small>${K.jobs['2' + b].vi}</small></button>`).join('')}</div>` : '<br>'}<small style="color:#b9a98d">${next.trial ? esc(next.trial.vi) : ''}</small><div class="brs"><button id="jstart">Nhận Thử Thách</button></div></div>`;
    const ap = STATS.map(k => `<div class="stat" title="${STAT_DESC[k]}"><span>${STAT_VI[k]}</span><b>${spent(k)}</b><button class="small" data-ap="${k}" ${st.ap ? '' : 'disabled style="opacity:.35"'}>+</button></div>`).join('');
    P.innerHTML = `<button class="ghost x" id="skx">✕</button><div class="tree"><h2>Cây kỹ năng · ${esc(st.job.vi)} <span style="opacity:.6">(${esc(st.job.en)})</span></h2><div class="grid">${cells}</div>
      <div class="barset"><span style="font-size:12px;color:#b9a98d;margin-right:4px">Thanh kỹ năng — kéo kỹ năng vào ô:</span>${st.bar.map((id, i) => `<div class="sk${id ? '' : ' empty'}" data-i="${i}"><img ${id ? `src="${skillIcon(id)}"` : ''}><em>${this.keyOf(i)}</em></div>`).join('')}</div></div>
      <div class="side" style="--c:${K.color}"><div class="box"><div class="head"><canvas width="128" height="128"></canvas><div><h3>${esc(st.job.vi)}</h3><small>${K.vi} · ${K.pillar}</small><small>Cấp ${st.level} / ${st.cap}</small></div></div><div class="xpb"><i style="width:${st.need ? 100 * st.xp / st.need : 100}%"></i></div><small style="color:#b9a98d">${st.need ? `${st.xp.toLocaleString('vi-VN')} / ${st.need.toLocaleString('vi-VN')} kinh nghiệm` : 'Cấp tối đa'}</small></div>
      <div class="box"><h2>Điểm kỹ năng</h2><div class="chips">${[1, 2, 3, 4, 5].map(t => `<span class="chip${st.sp[t] ? '' : ' z'}">${TIER_VI[t]}: <b>${st.sp[t]}</b></span>`).join('')}</div></div>
      <div class="box"><h2>Tố chất · còn ${st.ap} điểm</h2>${ap}<button class="small ghost" id="apauto" style="margin-top:6px;width:100%" ${st.ap ? '' : 'disabled style="opacity:.35;width:100%;margin-top:6px"'}>Tự chia theo lớp</button></div>
      <div class="box">${jb}</div>${st.repick ? '<button class="ghost small" id="repick">Đổi lớp (miễn phí 30 phút đầu)</button>' : ''}</div>`;
    emblem(P.querySelector('.head canvas'), K);
    $('#skx').onclick = () => this.closePanel();
    P.querySelectorAll('.skn').forEach(el => {
      const s = SKILLS[el.dataset.id];
      el.onclick = () => { if (this.canLearn(s)) { this.g.send({ t: 'learn', id: s.id }); this.g.audio && this.g.audio.ui && this.g.audio.ui(); } else this.g.toast(this.why(s)); };
      el.onmouseenter = () => this.tip(s); el.onmouseleave = () => { $('#sktip').style.display = 'none'; };
      el.ondragstart = e => { e.dataTransfer.setData('text/plain', s.id); };
    });
    P.querySelectorAll('.barset .sk').forEach(el => {
      el.ondragover = e => { e.preventDefault(); el.classList.add('over'); }; el.ondragleave = () => el.classList.remove('over');
      el.ondrop = e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (SKILLS[id]) this.g.send({ t: 'bar', slot: +el.dataset.i, id }); };
      el.oncontextmenu = e => { e.preventDefault(); this.g.send({ t: 'bar', slot: +el.dataset.i, id: null }); };
    });
    P.querySelectorAll('[data-ap]').forEach(b => { b.onclick = () => this.g.send({ t: 'ap', [b.dataset.ap]: 1 }); });
    const auto = $('#apauto'); if (auto) auto.onclick = () => { const w = K.auto, sum = STATS.reduce((a, k) => a + w[k], 0) || 1, m = { t: 'ap' }; let left = st.ap; for (const k of STATS) { m[k] = Math.floor(st.ap * w[k] / sum); left -= m[k]; } m.luc += left; this.g.send(m); };
    P.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => { this.branchSel = b.dataset.b; this.drawTree(); }; });
    const js = $('#jstart'); if (js) js.onclick = () => this.g.send({ t: 'jobChange', op: 'start', branch: this.branchSel });
    const jc = $('#jclaim'); if (jc) jc.onclick = () => this.g.send({ t: 'jobChange', op: 'claim' });
    const jx = $('#jcancel'); if (jx) jx.onclick = () => this.g.send({ t: 'jobChange', op: 'cancel' });
    const rp = $('#repick'); if (rp) rp.onclick = () => this.openPick();
  }
  why(s) {
    const st = this.st; if (s.tier > st.tier) return `Mở khi chuyển job lên ${TIER_VI[s.tier]}`;
    if (s.tier >= 2 && s.tier <= 4 && s.branch !== st.branch) return 'Kỹ năng của nhánh khác';
    if ((st.skills[s.id] | 0) >= s.max) return 'Đã đạt cấp tối đa';
    if (s.req && (st.skills[s.req.id] | 0) < s.req.lv) return `Cần ${SKILLS[s.req.id].vi} cấp ${s.req.lv} trước`;
    return 'Hết điểm kỹ năng của ' + TIER_VI[s.tier].toLowerCase();
  }
  lines(s, lv) {
    const f = lvFactor(Math.max(1, lv), s.max), sp = s.spec || {}, out = [], pc = v => Math.round(v * f * 100) + ' %';
    if (s.type === 'B') { for (const [k, v] of Object.entries(s.mods)) if (['reduce', 'hpPct', 'dmg', 'crit', 'critDmg'].includes(k)) out.push(`${{ reduce: 'Giảm sát thương nhận', hpPct: 'Máu tối đa', dmg: 'Sát thương', crit: 'Chí mạng (điểm %)', critDmg: 'Sát thương chí mạng' }[k]}: +${k === 'crit' ? Math.round(v * f) : pc(v)}`); return out; }
    if (sp.combo) out.push('Chuỗi: ' + sp.combo.map(v => pc(v)).join(' / ') + ' vũ khí');
    else if (sp.pct) out.push(`Sát thương: ${pc(sp.pct)} vũ khí${sp.hits > 1 ? ` × ${sp.hits}` : ''}${sp.n > 1 ? ` × ${sp.n}` : ''}${sp.zone ? '' : ''}`);
    if (sp.zone) out.push(`Vùng ${sp.r} m, ${pc(sp.zone.pctPerSec)}/giây, ${sp.zone.dur} s`);
    if (sp.p === 'heal') out.push(`Hồi ${pc(sp.pct)} máu tối đa`); if (sp.p === 'shield') out.push(`Lá chắn ${pc(sp.pct)} máu, ${sp.dur} s`);
    if (sp.mods) for (const [k, v] of Object.entries(sp.mods)) { const L = { dmg: 'Sát thương', speed: 'Tốc độ', reduce: 'Giảm sát thương nhận', nextDmg: 'Phát kế tiếp' }[k]; if (L) out.push(`${L}: +${pc(v)}`); }
    if (sp.dur && sp.p !== 'shield') out.push(`Kéo dài ${sp.dur} s`); if (sp.r && !sp.zone) out.push(`Bán kính ${sp.r} m`); if (sp.range && sp.p === 'melee') out.push(`Tầm ${sp.range} m`); if (sp.stun) out.push(`Choáng ${sp.stun} s`);
    return out;
  }
  tip(s) {
    const st = this.st, lv = st.skills[s.id] | 0, K = CLASSES[s.cls], tp = $('#sktip'), cost = s.type === 'B' ? '' : typeof s.cost === 'string' ? `Tốn ${s.cost.slice(1)} Khí` : s.cost ? `Tốn ${s.cost} Năng` : 'Không tốn Năng';
    const cur = this.lines(s, lv || 1), nxt = lv && lv < s.max ? this.lines(s, lv + 1) : null;
    tp.innerHTML = `<h4>${esc(s.vi)} <span style="font:400 11px system-ui;color:#b9a98d">${esc(s.en)}</span></h4><div class="m">${TIER_VI[s.tier]}${s.branch && K ? ' · ' + K.branches[s.branch] : ''} · ${s.type === 'C' ? 'chủ động' : 'bị động'} · cấp ${lv}/${s.max}</div><div>${esc(s.desc)}</div>
      ${s.type === 'C' ? `<div class="m" style="margin-top:6px">${cost} · hồi chiêu ${s.cd} s</div>` : ''}${cur.length ? `<div style="margin-top:4px">${cur.map(l => '• ' + esc(l)).join('<br>')}</div>` : ''}${nxt && nxt.length ? `<div class="n" style="margin-top:4px">Cấp sau: ${nxt.map(esc).join('; ')}</div>` : ''}
      ${s.req ? `<div class="${(st.skills[s.req.id] | 0) >= s.req.lv ? 'n' : 'w'}" style="margin-top:4px">Cần ${esc(SKILLS[s.req.id].vi)} cấp ${s.req.lv}</div>` : ''}${s.type === 'C' && lv ? '<div class="m" style="margin-top:4px">Kéo vào thanh kỹ năng để dùng</div>' : ''}`;
    tp.style.display = 'block';
  }

  // ---- effects -----------------------------------------------------------------------------------------------------
  fx(m) {
    const g = this.g, P = this.pool, mine = m.who === g.myId, calm = g.settings && g.settings.reduceFlash, q = g.fx ? g.fx.quality : 1;
    const name = m.k, c = this.colour(FXCOL[name] ? name : (m.sk && SKILLS[m.sk] && CLSFX[SKILLS[m.sk].cls]) || '#ffffff'), o = m.o, d = m.d, sp = n => Math.max(1, Math.round(n * q));
    const burst = (x, y, z, n, v, life = 0.5, size = 0.08) => { for (let i = 0; i < sp(n); i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e); P.spark(x, y, z, Math.cos(a) * r * v, e * v + 1, Math.sin(a) * r * v, life * (0.6 + Math.random() * 0.6), size, c, 0, 6); } };
    // R-18: a painter of skillfx.js draws the skill's own look; the sound, the dash itself and the shake stay here. Skills without a painter keep the generic look below.
    if (paintSkill(P, m, { q, calm, still: g.settings && g.settings.reduceMotion, mine })) {
      const kk = m.kind || name, cls = m.sk && SKILLS[m.sk] && SKILLS[m.sk].cls, at = m.at || m.o || m.to;
      if (g.feel && SKILL_SOUND[name] && at) g.feel.event(SKILL_SOUND[name], at, { pitch: CLASS_PITCH[cls] || 1, prio: mine ? 3 : 1 });
      if (kk === 'dash' && mine) { const b = m.to; g.player.pos = b.slice(); g.player.vel[0] = g.player.vel[2] = 0; if (b[1] > m.from[1] + 0.5) g.player.vel[1] = 0; }
      if (mine && !(g.settings && g.settings.reduceMotion)) { if (kk === 'melee' && m.hits && m.hits.length) g.shake = Math.min(1, g.shake + 0.12); else if (kk === 'area' && (m.r || 3) >= 3) g.shake = Math.min(1, g.shake + ((m.r || 3) >= 5 ? 0.3 : 0.12)); }
      return;
    }
    if (m.hits) for (const h of m.hits) burst(h[0], h[1], h[2], 9, 3.2, 0.4, 0.1);
    switch (m.kind || name) {
      case 'melee': {
        const yaw = Math.atan2(d[2], d[0]) , fx = o[0] + d[0] * 1.5, fz = o[2] + d[2] * 1.5, r = m.r || 3;
        P.ring(0, fx, o[1] - 0.5, fz, -yaw + (m.step === 1 ? 0.5 : m.step === 2 ? -0.5 : 0), r * 0.35, r * 0.62, 0.22, 0.85, c, true);
        for (let i = 0; i < sp(30); i++) { const a = (i / 30 - 0.5) * 1.9, ca = Math.cos(yaw + a), sa = Math.sin(yaw + a); P.spark(o[0] + ca * 1.2, o[1] - 0.45, o[2] + sa * 1.2, ca * 5, 0.3, sa * 5, 0.28, 0.07, c); }
        if (mine && !g.settings.reduceMotion && m.hits.length) g.shake = Math.min(1, g.shake + 0.12); break;
      }
      case 'proj': {
        const n = m.n || 1, len = Math.min(m.len || 20, 60), yaw = Math.atan2(d[2], d[0]);
        for (let s = 0; s < n; s++) {
          const a = n > 1 && m.spread ? (s - (n - 1) / 2) * m.spread * Math.PI / 180 : 0, dx = Math.cos(yaw + a) * Math.sqrt(1 - d[1] * d[1]), dz = Math.sin(yaw + a) * Math.sqrt(1 - d[1] * d[1]), steps = sp(Math.min(40, len * 1.4) / (n > 3 ? 2 : 1));
          for (let i = 0; i < steps; i++) { const u = (i + 1) / steps, dist = u * len; P.spark(o[0] + dx * dist, o[1] - 0.25 + d[1] * dist, o[2] + dz * dist, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0.22 + 0.1 * (1 - u), (m.w || 1) > 1.3 ? 0.2 : 0.12, c, dist / 70); }
        }
        break;
      }
      case 'area': {
        const at = m.at, r = m.r || 3; P.ring(1, at[0], at[1] - 0.8, at[2], 0, r * 0.2, r, 0.45, 0.9, c);
        P.ring(2, at[0], at[1] - 0.7, at[2], 0, r * 0.1, r * 0.7, 0.35, 0.6, c); burst(at[0], at[1] - 0.6, at[2], 22, 4.5, 0.6, 0.14);
        for (let i = 0; i < sp(14); i++) { const a = Math.random() * 6.283, rr = Math.random() * r; P.spark(at[0] + Math.cos(a) * rr, at[1] - 0.8, at[2] + Math.sin(a) * rr, 0, 3 + Math.random() * 3, 0, 0.5, 0.15, c, Math.random() * 0.1, 9); }
        if (m.dur) P.emit(0, at[0], at[1] - 0.8, at[2], Math.min(m.dur, 20), 0, r * 0.5, c);
        if (mine && !g.settings.reduceMotion) g.shake = Math.min(1, g.shake + (r >= 5 ? 0.3 : 0.12)); break;
      }
      case 'dash': {
        const a = m.from, b = m.to, n = sp(26);
        for (let i = 0; i < n; i++) { const u = i / n; P.spark(a[0] + (b[0] - a[0]) * u, a[1] + 0.3 + (b[1] - a[1]) * u + Math.random() * 1.1, a[2] + (b[2] - a[2]) * u, 0, 0.2, 0, 0.3, 0.12, c); }
        burst(a[0], a[1] + 0.2, a[2], 8, 2.5, 0.4); burst(b[0], b[1] + 0.2, b[2], 8, 2.5, 0.4);
        if (mine) { g.player.pos = b.slice(); g.player.vel[0] = g.player.vel[2] = 0; if (b[1] > a[1] + 0.5) g.player.vel[1] = 0; } break;
      }
      case 'heal': case 'shield': case 'buff': case 'util': {
        const p = mine ? g.player.pos : [o[0], o[1] - 1.6, o[2]], col = m.kind === 'heal' ? this.colour('repair') : c;
        P.ring(3, p[0], p[1] + 0.05, p[2], 0, 0.4, 1.7, 0.6, 0.9, col); P.ring(4, p[0], p[1] + 0.6, p[2], 0, 0.3, 1.3, 0.5, 0.6, col);
        for (let i = 0; i < sp(18); i++) { const a = Math.random() * 6.283; P.spark(p[0] + Math.cos(a) * 0.9, p[1] + 0.1, p[2] + Math.sin(a) * 0.9, 0, 1.6 + Math.random() * 1.6, 0, 0.8, 0.1, col, Math.random() * 0.15); }
        if (m.dur && m.kind !== 'heal') P.emit(mine ? 1 : 0, p[0], p[1], p[2], Math.min(m.dur, 12), 1, 0.9, col); break;
      }
      case 'summon': {
        const at = m.at; P.ring(5, at[0], at[1] - 0.9, at[2], 0, 0.3, (m.r || 2) * 0.5 + 0.6, 0.5, 0.8, c);
        for (let i = 0; i < sp(20); i++) P.spark(at[0] + (Math.random() - 0.5) * 0.6, at[1] - 0.8, at[2] + (Math.random() - 0.5) * 0.6, 0, 2 + Math.random() * 3, 0, 0.7, 0.12, c, 0, 2);
        if (m.skind === 'minion' || m.skind === 'orbit') P.emit(mine ? 1 : 0, at[0], at[1], at[2], Math.min(m.dur, 20), 2, m.skind === 'orbit' ? Math.min(m.r || 3, 5) : 1.3, c);
        else if (m.skind === 'turret') P.emit(0, at[0], at[1] - 0.5, at[2], Math.min(m.dur, 30), 3, 0.5, c);
        else if (m.skind === 'rain') { P.ring(6, at[0], at[1] - 0.8, at[2], 0, m.r * 0.3, m.r, 0.7, 0.5, c); } break;
      }
      case 'wall': { const at = m.at, px = m.px; for (let i = 0; i < sp(26); i++) { const w = (Math.random() - 0.5) * (m.w || 5); P.spark(at[0] + px[0] * w, at[1] + Math.random() * (m.h || 3), at[2] + px[1] * w, 0, 1.5, 0, 0.5, 0.14, c); } break; }
      case 'shot': { const a = o, b = m.to, n = 8; for (let i = 0; i < n; i++) { const u = i / n; P.spark(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 0, 0, 0, 0.14, 0.1, this.colour('#ffd27a'), u * 0.08); } break; }
      case 'boom': { P.ring(7, o[0], o[1] - 0.2, o[2], 0, 0.5, 4, 0.4, 0.9, this.colour('#ffb050')); burst(o[0], o[1], o[2], 24, 5, 0.6, 0.16); break; }
      case 'strike': { P.ring(8, o[0], o[1] + 0.1, o[2], 0, 0.3, 2, 0.3, 0.8, c); for (let i = 0; i < sp(8); i++) P.spark(o[0] + (Math.random() - 0.5) * 0.3, o[1] + 9 - i * 1.1, o[2] + (Math.random() - 0.5) * 0.3, 0, -26, 0, 0.3, 0.14, c); burst(o[0], o[1] + 0.2, o[2], 8, 3.4, 0.4); break; }
      case 'levelup': {
        const gold = this.colour('#f0d890'), p = mine ? g.player.pos : [o[0], o[1] - 1.6, o[2]]; P.pillar(0, p[0], p[1], p[2], 18, 1.4, gold); P.ring(3, p[0], p[1] + 0.05, p[2], 0, 0.5, 3.2, 0.9, 0.9, gold);
        for (let i = 0; i < sp(40); i++) { const a = Math.random() * 6.283, r = 0.4 + Math.random() * 0.8; P.spark(p[0] + Math.cos(a) * r, p[1] + 0.1, p[2] + Math.sin(a) * r, 0, 3 + Math.random() * 6, 0, 1.2, 0.12, gold, Math.random() * 0.3); }
        break;
      }
      case 'job': {   // AA-4.3: the pillar is the class's own colour, with the job name floating in it
        const kc = (CLASSES[m.cls] && CLASSES[m.cls].color) || '#9fe8ff', col = this.colour(CLSFX[m.cls] || kc), gold = this.colour('#f0d890'), p = mine ? g.player.pos : [o[0], o[1] - 1.6, o[2]];
        P.pillar(1, p[0], p[1], p[2], 40, 2.4, col); P.pillar(0, p[0], p[1], p[2], 24, 1.5, gold);
        P.ring(3, p[0], p[1] + 0.05, p[2], 0, 0.5, 5, 1.2, 0.9, col); P.ring(4, p[0], p[1] + 0.05, p[2], 0, 0.5, 3, 0.9, 0.8, col);
        for (let i = 0; i < sp(60); i++) { const a = Math.random() * 6.283, r = 0.3 + Math.random() * 1.2; P.spark(p[0] + Math.cos(a) * r, p[1] + 0.1, p[2] + Math.sin(a) * r, 0, 4 + Math.random() * 8, 0, 1.8, 0.14, Math.random() < 0.75 ? col : gold, Math.random() * 0.5); }
        if (mine && g.overlay) { this.jobWait = { job: m.job, kc }; break; }   // a dialog is open: the banner and toast wait for it to close (acceptance M6 #9)
        this.showJobLabel(m.job, kc, [p[0], p[1] + 3.3, p[2]]);
        if (mine) { g.toast('Chuyển job thành công!', m.job); g.audio && g.audio.ui && g.audio.ui(); } break;
      }
    }
  }

  // the job name as a sprite above the pillar, in the class colour, fading after a few seconds
  showJobLabel(text, color, at) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
    x.font = '700 64px "Noto Serif", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#000c'; x.strokeText(text, 256, 64); x.shadowColor = color; x.shadowBlur = 22; x.fillStyle = color; x.fillText(text, 256, 64); x.shadowBlur = 0; x.fillStyle = '#fff6d8'; x.globalAlpha = 0.35; x.fillText(text, 256, 62);
    if (this.jl) { this.g.W.scene.remove(this.jl); this.jl.material.map.dispose(); this.jl.material.dispose(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = this.jl = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); sp.scale.set(4, 1, 1); sp.position.set(at[0], at[1], at[2]); sp.renderOrder = 50; sp.userData.t = 0;
    this.g.W.scene.add(sp);
  }
  updateJobLabel(dt) { const s = this.jl; s.userData.t += dt; s.position.y += dt * 0.6; s.material.opacity = Math.max(0, Math.min(1, 1.5 - (s.userData.t - 3) / 1.5)); if (s.userData.t > 4.5) { this.g.W.scene.remove(s); s.material.map.dispose(); s.material.dispose(); this.jl = null; } }

  update(dt) {
    const g = this.g, p = g.player.pos; this.ppos[0] = p[0]; this.ppos[1] = p[1]; this.ppos[2] = p[2];
    this.pool.update(dt, this.ppos, g.W.camera);
    if (this.prev && g.overlay === 'clspick') this.prev.update(dt);
    if (this.jl) this.updateJobLabel(dt);
    if (this.jobWait && !g.overlay) { const w = this.jobWait; this.jobWait = null; this.showJobLabel(w.job, w.kc, [p[0], p[1] + 3.3, p[2]]); g.toast('Chuyển job thành công!', w.job); g.audio && g.audio.ui && g.audio.ui(); }
    if (g.overlay !== 'skills') { const tp = this.tipEl || (this.tipEl = $('#sktip')); if (tp.style.display !== 'none' && tp.style.display !== '') tp.style.display = 'none'; }
    // the class choice comes after the first two minutes of play, not on top of the first frame (a toast says K first);
    // never by itself in '__' test worlds, where scripts drive the game
    if (!this.prompted && this.st && !this.st.id && this.on && g.ready) {
      this.playT = (this.playT || 0) + (g.overlay ? 0 : dt);
      // idle clock: any held button, digging, a swing in flight, riding or a fight in the last 5 s resets it (acceptance M6 #9)
      const nowMs = performance.now(), tv = g.trainsView, vv = g.veh, fv = g.surv && g.surv.fauna;
      const busy = g.mouse.l || g.mouse.r || g.dig || g.vm.swing > 0.02 || (tv && tv.riding) || (vv && vv.riding) || (fv && fv.riding) || nowMs - (g.combatAt || -1e9) < 5000 || nowMs < ((g.surv && g.surv.atkCd) || 0) + 5000;
      this.idleT = busy || g.overlay ? 0 : (this.idleT || 0) + dt;
      if (!this.toldK && this.playT > 20) { this.toldK = true; g.toast && g.toast('Chọn con đường của bạn', 'Bấm K để chọn lớp: Thợ Máy, Hoa Tiêu, Xạ Thủ, Kiếm Khách, Cơ Sư.'); }
      const test = g.worldName && g.worldName.startsWith('__');
      if (!test && this.playT > 120 && this.idleT > 2 && !g.overlay && document.pointerLockElement === $('#c')) { this.prompted = true; this.openPick(); }
    }
  }
}
