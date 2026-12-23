// Addendum 20: the character screen. Three steps on one stage:
//   select  the account's characters as cards (live bust, name, class, level, world) and "Tạo nhân vật mới"
//   pick    the class carousel; the centre panel (title plate, lore, rating bars from class data, start/max level) and the
//           two showcase characters (start look and job tier 5) in the class's scene
//   look    name, body, skin, hair style and colour, accents, the world to start in; the models follow every change
// Mouse, keyboard (← → Enter Esc), gamepad (d-pad / sticks, A, B, LB/RB) and touch (swipe the cards, drag a character).
// Every listener is added with one AbortController and removed on close; the WebGL context is released on close.
// Nothing is read from the DOM per frame: the cards are placed by this module, which hands their rectangles to the stage.
import { Stage, gearOf } from './charscreen-stage.js?v=20261223a';
import { classCard, PICKABLE, RATING_KEYS, RATING_VI, RATING_ENDS } from '../shared/data/class-intro.js?v=20261223a';
import { CLASSES, SKILLS, jobName, treeFor } from '../shared/data/classes.js?v=20261223a';
import { BODIES, SKINS, HAIRS, HAIR_COLS, ACCENTS, normLook, randomLook, randomName, defaultLook, NAME_MAX } from '../shared/charbook.js?v=20261223a';
import { SOUNDS, soundGainDb } from '../shared/data/feedback.js?v=20261223a';
import { playRecipe } from './feel-audio.js?v=20261223a';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (cur, to, dt, k) => cur + (to - cur) * Math.min(1, dt * k);
const hx = n => '#' + (n >>> 0).toString(16).padStart(6, '0');

const CSS = `
#cs { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; z-index: 35; overflow: hidden; color: var(--bone); font-family: var(--f); -webkit-tap-highlight-color: transparent; --c: #d9a441; }
#cs canvas.cs-gl { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#cs .cs-vig { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 75% 70% at 50% 45%, transparent 55%, rgba(6,4,3,.55)), linear-gradient(180deg, rgba(6,4,3,.55), transparent 14%, transparent 72%, rgba(6,4,3,.82)); }
#cs .cs-fade { position: absolute; inset: 0; background: #070504; opacity: 1; pointer-events: none; transition: opacity .7s ease; z-index: 9; }
#cs .cs-fade.off { opacity: 0; }
#cs .cs-hit { position: absolute; top: var(--top); bottom: var(--car); cursor: grab; touch-action: none; }
#cs .cs-hit:active { cursor: grabbing; }
#cs .cs-top { position: absolute; left: 0; right: 0; top: 0; height: var(--top); display: flex; align-items: center; gap: 12px; padding: 0 14px 0 84px; box-sizing: border-box; z-index: 3; }
#cs .cs-steps { flex: 1; display: flex; justify-content: center; align-items: center; gap: 10px; font: 600 12px/1 var(--f); letter-spacing: .14em; text-transform: uppercase; color: var(--dim); }
#cs .cs-steps b { opacity: .55; transition: opacity .3s, color .3s; font-weight: 600; white-space: nowrap; } #cs .cs-steps b.on { opacity: 1; color: var(--gold); }
#cs .cs-steps i { width: 38px; height: 1px; background: linear-gradient(90deg, transparent, var(--gold-d), transparent); }
#cs .cs-logo { font: 700 18px/1 var(--serif); color: var(--gold); letter-spacing: .06em; text-shadow: 0 2px 0 #000; white-space: nowrap; }
#cs button { font-family: var(--f); }
#cs .cs-tb { background: rgba(14,9,7,.62); border: 1px solid rgba(217,178,90,.45); color: var(--bone); padding: 7px 12px; font-size: 13px; border-radius: 4px; }
#cs .cs-tb:hover { border-color: var(--gold); background: rgba(40,24,16,.8); }
#cs .cs-tb.hid { visibility: hidden; }
#cs .cs-cap { position: absolute; bottom: calc(var(--car) + 4px); transform: translateX(-50%); text-align: center; pointer-events: none; z-index: 2; white-space: nowrap; text-shadow: 0 2px 6px #000, 0 0 2px #000; transition: opacity .3s; }
#cs .cs-cap small { display: block; font: 600 10px/1.2 var(--f); letter-spacing: .2em; text-transform: uppercase; color: var(--dim); }
#cs .cs-cap b { font: 600 15px/1.3 var(--serif); color: var(--bone); }
#cs .cs-cap em { display: block; font-style: normal; font-size: 10px; color: var(--dim); opacity: .8; margin-top: 2px; }
/* the centre panel: lacquer glass with stepped voxel corners and a gold hairline */
#cs .cs-panel { position: absolute; top: calc(var(--top) + 6px); bottom: calc(var(--car) + 8px); left: 50%; width: var(--pw); transform: translateX(-50%); z-index: 2; display: flex; flex-direction: column;
  background: linear-gradient(180deg, rgba(30,18,14,.94), rgba(16,10,8,.95)); box-shadow: inset 0 0 0 1px rgba(217,178,90,.55), inset 0 0 0 4px rgba(0,0,0,.35), inset 0 0 0 5px rgba(217,178,90,.18), 0 18px 50px rgba(0,0,0,.55);
  clip-path: polygon(0 10px, 5px 10px, 5px 5px, 10px 5px, 10px 0, calc(100% - 10px) 0, calc(100% - 10px) 5px, calc(100% - 5px) 5px, calc(100% - 5px) 10px, 100% 10px, 100% calc(100% - 10px), calc(100% - 5px) calc(100% - 10px), calc(100% - 5px) calc(100% - 5px), calc(100% - 10px) calc(100% - 5px), calc(100% - 10px) 100%, 10px 100%, 10px calc(100% - 5px), 5px calc(100% - 5px), 5px calc(100% - 10px), 0 calc(100% - 10px)); }
#cs.blur .cs-panel { backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
#cs .cs-pc { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: var(--pp); transition: opacity .16s ease, transform .16s ease; }
#cs .cs-pc.out { opacity: 0; transform: translateY(6px); }
#cs .cs-plate { position: relative; display: flex; align-items: center; gap: 12px; padding: 8px 14px 8px 10px; margin: 0 0 10px; background: linear-gradient(90deg, color-mix(in srgb, var(--c) 42%, #1a0f0b), color-mix(in srgb, var(--c) 14%, #120b08) 70%, transparent);
  clip-path: polygon(0 0, calc(100% - 14px) 0, calc(100% - 14px) 4px, calc(100% - 8px) 4px, calc(100% - 8px) 8px, 100% 8px, 100% calc(100% - 8px), calc(100% - 8px) calc(100% - 8px), calc(100% - 8px) calc(100% - 4px), calc(100% - 14px) calc(100% - 4px), calc(100% - 14px) 100%, 0 100%); }
#cs .cs-plate::after { content: ''; position: absolute; left: 0; right: 14px; bottom: 0; height: 1px; background: linear-gradient(90deg, var(--gold), transparent); }
#cs .cs-emb { flex: none; width: var(--emb); height: var(--emb); display: grid; place-items: center; font-size: calc(var(--emb) * .5); color: #1a0f0b; background: linear-gradient(135deg, color-mix(in srgb, var(--c) 70%, #fff), var(--c)); transform: rotate(45deg); box-shadow: 0 0 0 2px #1a0f0b, 0 0 0 3px var(--gold-d), 0 0 18px color-mix(in srgb, var(--c) 50%, transparent); }
#cs .cs-emb span { transform: rotate(-45deg); }
#cs .cs-plate h1 { margin: 0; font: 700 var(--h1)/1.05 var(--serif); color: #fff6e4; letter-spacing: .02em; text-shadow: 0 2px 0 rgba(0,0,0,.7), 0 0 18px color-mix(in srgb, var(--c) 40%, transparent); }
#cs .cs-plate small { display: block; margin-top: 3px; font: 600 11px/1.2 var(--f); letter-spacing: .16em; text-transform: uppercase; color: color-mix(in srgb, var(--c) 55%, var(--bone)); }
#cs .cs-tag { margin-left: auto; align-self: flex-start; font: 600 10px/1 var(--f); letter-spacing: .12em; text-transform: uppercase; padding: 5px 7px; border: 1px solid rgba(217,178,90,.5); color: var(--gold); background: rgba(0,0,0,.3); white-space: nowrap; }
#cs .cs-lore { flex: 0 1 auto; min-height: 30px; overflow: auto; padding-right: 4px; font: 400 var(--fs)/1.55 var(--f); color: #e9dcc4; scrollbar-width: thin; scrollbar-color: var(--gold-d) transparent; mask-image: linear-gradient(180deg, #000 calc(100% - 18px), transparent); -webkit-mask-image: linear-gradient(180deg, #000 calc(100% - 18px), transparent); }
#cs .cs-lore p { margin: 0 0 .7em; } #cs .cs-lore p:first-child::first-letter { font: 700 1.9em/1 var(--serif); float: left; margin: .05em .12em 0 0; color: var(--gold); }
#cs .cs-lore p:last-child { color: var(--dim); font-style: italic; }
#cs .cs-rates { display: grid; grid-template-columns: auto auto 1fr auto; gap: var(--rg) 8px; align-items: center; margin: 8px 0 6px; padding: 9px 10px; background: rgba(0,0,0,.28); box-shadow: inset 0 0 0 1px rgba(217,178,90,.18); font-size: 12px; }
#cs .cs-rates > span { font-weight: 600; color: var(--bone); white-space: nowrap; } #cs .cs-rates > small { color: var(--dim); font-size: 10px; text-align: right; } #cs .cs-rates > small.r { text-align: left; }
#cs .cs-pips { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; }
#cs .cs-pips.five { grid-template-columns: repeat(5, 1fr); gap: 4px; }
#cs .cs-pips i { height: var(--pip); background: rgba(255,255,255,.07); box-shadow: inset 0 -2px 0 rgba(0,0,0,.4); transition: background .25s ease, box-shadow .25s ease; }
#cs .cs-pips i.on { background: linear-gradient(180deg, color-mix(in srgb, var(--c) 65%, #fff), var(--c) 55%, color-mix(in srgb, var(--c) 70%, #000)); box-shadow: inset 0 1px 0 rgba(255,255,255,.45), inset 0 -2px 0 rgba(0,0,0,.35), 0 0 8px color-mix(in srgb, var(--c) 45%, transparent); }
#cs .cs-foot { display: flex; align-items: center; gap: 10px; margin-top: auto; padding-top: 6px; }
#cs .cs-path { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; margin: 6px 0 2px; font-size: 12px; }
#cs .cs-path span { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); } #cs .cs-path span + b + span, #cs .cs-path b + span { margin-left: 8px; }
#cs .cs-path b { font: 600 13px var(--serif); color: color-mix(in srgb, var(--c) 45%, var(--bone)); padding: 2px 7px; background: rgba(0,0,0,.3); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 35%, transparent); } #cs .cs-path i { color: var(--dim); font-style: normal; }
#cs.phone .cs-path { display: none; }
#cs .cs-lv { display: flex; gap: 14px; } #cs .cs-lv div { line-height: 1.1; } #cs .cs-lv small { display: block; white-space: nowrap; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); } #cs .cs-lv b { font: 700 var(--lvs)/1.1 var(--serif); color: var(--gold); }
#cs .cs-go { margin-left: auto; white-space: nowrap; position: relative; overflow: hidden; font: 700 var(--gos)/1 var(--serif); letter-spacing: .04em; padding: var(--gop); color: #fff3dc; background: linear-gradient(180deg, #b0362a, #7a1f18 60%, #5a1612); border: 1px solid var(--gold); border-radius: 0; cursor: pointer; text-shadow: 0 1px 0 #000;
  clip-path: polygon(0 6px, 6px 6px, 6px 0, calc(100% - 6px) 0, calc(100% - 6px) 6px, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 6px calc(100% - 6px), 0 calc(100% - 6px)); box-shadow: inset 0 1px 0 rgba(255,220,160,.4), inset 0 0 0 2px rgba(0,0,0,.25); transition: filter .12s, transform .12s; }
#cs .cs-go::after { content: ''; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,240,200,.35), transparent); animation: cs-sheen 3.2s ease-in-out infinite; }
@keyframes cs-sheen { 0%, 55% { left: -60%; } 100% { left: 130%; } }
#cs .cs-go:hover { filter: brightness(1.15); } #cs .cs-go:active { transform: translateY(1px) scale(.98); }
#cs .cs-go:focus-visible, #cs .cs-tb:focus-visible, #cs .cs-card:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
/* the carousel */
#cs .cs-car { position: absolute; left: 0; right: 0; bottom: 0; height: var(--car); z-index: 3; touch-action: pan-y; }
#cs .cs-arr { position: absolute; bottom: calc((var(--car) - var(--ch)) / 2 + var(--ch) / 2 - 22px); width: 34px; height: 44px; z-index: 4; font: 700 22px/1 var(--serif); color: var(--gold); background: rgba(14,9,7,.7); border: 1px solid rgba(217,178,90,.5); cursor: pointer; border-radius: 0; padding: 0; }
#cs .cs-arr:hover { background: rgba(60,30,20,.85); border-color: var(--gold); } #cs .cs-arr.l { left: 10px; } #cs .cs-arr.r { right: 10px; } #cs .cs-arr:disabled { opacity: .25; cursor: default; }
#cs .cs-card { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--ch); cursor: pointer; will-change: transform; transform-origin: 50% 50%; outline: none; }
#cs .cs-card .fr { position: absolute; inset: 0; box-shadow: inset 0 0 0 1px rgba(217,178,90,.35), inset 0 0 0 3px rgba(0,0,0,.55); transition: box-shadow .25s; pointer-events: none; }
#cs .cs-card.on .fr { box-shadow: inset 0 0 0 2px var(--gold), inset 0 0 0 4px rgba(0,0,0,.45), inset 0 0 22px color-mix(in srgb, var(--c) 45%, transparent), 0 0 0 1px rgba(0,0,0,.6), 0 0 26px color-mix(in srgb, var(--c) 55%, transparent); }
#cs .cs-card .nm { position: absolute; left: 0; right: 0; bottom: 0; height: var(--nh); display: flex; flex-direction: column; justify-content: center; padding: 0 6px; box-sizing: border-box; background: linear-gradient(180deg, rgba(10,6,5,.2), rgba(10,6,5,.92) 35%); text-align: center; }
#cs .cs-card .nm b { font: 700 var(--cn)/1.1 var(--serif); color: var(--bone); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 2px #000; }
#cs .cs-card .nm small { font-size: var(--cs2); color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: .04em; }
#cs .cs-card.on .nm b { color: #fff3d6; } #cs .cs-card.on .nm { background: linear-gradient(180deg, rgba(10,6,5,.2), color-mix(in srgb, var(--c) 30%, rgba(10,6,5,.92)) 35%); }
#cs .cs-card .ic { position: absolute; left: 5px; top: 5px; width: 18px; height: 18px; display: grid; place-items: center; font-size: 11px; color: #1a0f0b; background: var(--c); transform: rotate(45deg) scale(.85); opacity: .9; }
#cs .cs-card .ic span { transform: rotate(-45deg); }
#cs .cs-card.lock .win { position: absolute; inset: 3px 3px var(--nh) 3px; background: repeating-linear-gradient(45deg, rgba(255,255,255,.03) 0 6px, transparent 6px 12px), linear-gradient(180deg, #1a1210, #0c0807); display: grid; place-items: center; font: 700 calc(var(--ch) * .28)/1 var(--serif); color: rgba(217,178,90,.35); }
#cs .cs-card.lock { cursor: help; } #cs .cs-card.lock .nm b { color: var(--dim); }
#cs .cs-card.new .win { position: absolute; inset: 3px 3px var(--nh) 3px; display: grid; place-items: center; background: radial-gradient(circle at 50% 45%, rgba(217,178,90,.16), rgba(10,6,5,.75) 70%); }
#cs .cs-card.new .win i { font: 300 calc(var(--ch) * .36)/1 var(--serif); color: var(--gold); font-style: normal; text-shadow: 0 0 18px rgba(217,178,90,.6); }
#cs .cs-hint { position: absolute; left: 50%; transform: translateX(-50%); bottom: 4px; font-size: 10px; letter-spacing: .08em; color: rgba(185,169,141,.6); z-index: 4; pointer-events: none; white-space: nowrap; }
/* customise step */
#cs .cs-form { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: var(--rg); padding-right: 4px; scrollbar-width: thin; scrollbar-color: var(--gold-d) transparent; }
#cs .cs-row { display: grid; grid-template-columns: var(--lw) 1fr; align-items: center; gap: 8px; font-size: 13px; }
#cs .cs-row > span { color: var(--dim); font-size: 12px; letter-spacing: .04em; }
#cs .cs-name { position: relative; display: flex; gap: 6px; }
#cs .cs-name input { flex: 1; min-width: 0; font: 600 16px var(--serif); color: var(--bone); background: rgba(0,0,0,.4); border: 1px solid var(--gold-d); padding: 8px 10px; border-radius: 0; outline: none; transition: border-color .15s; }
#cs .cs-name input:focus { border-color: var(--gold); box-shadow: 0 0 0 2px rgba(217,178,90,.18); } #cs .cs-name input.bad { border-color: #d0604a; }
#cs .cs-err { min-height: 14px; font-size: 11px; color: #f08a6a; margin: -2px 0 0 calc(var(--lw) + 8px); }
#cs .cs-err.ok { color: #8fd08a; }
#cs .shake { animation: cs-shake .32s; } @keyframes cs-shake { 20% { transform: translateX(-5px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); } }
#cs .cs-step { display: flex; align-items: center; } #cs .cs-step b { flex: 1; text-align: center; font: 600 14px var(--serif); }
#cs .cs-step button, #cs .cs-dice { width: 30px; height: 30px; padding: 0; font: 700 16px/1 var(--serif); color: var(--gold); background: rgba(0,0,0,.35); border: 1px solid rgba(217,178,90,.45); border-radius: 0; cursor: pointer; }
#cs .cs-step button:hover, #cs .cs-dice:hover { border-color: var(--gold); background: rgba(60,30,20,.7); }
#cs .cs-sw { display: flex; flex-wrap: wrap; gap: 5px; }
#cs .cs-sw button { width: var(--sw); height: var(--sw); padding: 0; border: 0; border-radius: 0; cursor: pointer; background: var(--v); box-shadow: inset 0 1px 0 rgba(255,255,255,.3), inset 0 -2px 0 rgba(0,0,0,.35), 0 0 0 1px rgba(0,0,0,.6); transition: transform .12s; position: relative; }
#cs .cs-sw button:hover { transform: translateY(-2px); } #cs .cs-sw button.on { box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 0 0 2px #120b08, 0 0 0 3px var(--gold), 0 0 10px rgba(217,178,90,.5); transform: translateY(-2px); }
#cs .cs-sw button.cls { background: linear-gradient(135deg, var(--v) 50%, #120b08 50%); } #cs .cs-sw button.cls::after { content: '⟲'; position: absolute; inset: 0; display: grid; place-items: center; font-size: 11px; color: #fff; text-shadow: 0 1px 2px #000; }
#cs .cs-world { display: flex; gap: 6px; flex-wrap: wrap; } #cs .cs-world select, #cs .cs-world input { flex: 1; min-width: 110px; font: 13px var(--f); color: var(--bone); background: rgba(0,0,0,.4); border: 1px solid rgba(217,178,90,.4); padding: 6px 8px; border-radius: 0; }
#cs details.cs-adv { font-size: 12px; color: var(--dim); } #cs details.cs-adv summary { cursor: pointer; } #cs details.cs-adv div { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; align-items: center; }
#cs details.cs-adv input, #cs details.cs-adv select { font: 12px var(--f); color: var(--bone); background: rgba(0,0,0,.4); border: 1px solid rgba(217,178,90,.35); padding: 5px 6px; border-radius: 0; }
#cs .cs-acts { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
#cs .cs-ghost { white-space: nowrap; font: 600 13px var(--f); color: var(--bone); background: rgba(0,0,0,.35); border: 1px solid rgba(217,178,90,.45); padding: 9px 12px; border-radius: 0; cursor: pointer; }
#cs .cs-ghost:hover { border-color: var(--gold); background: rgba(60,30,20,.7); }
#cs .cs-meta { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; font-size: 13px; margin: 4px 0 10px; } #cs .cs-meta span { color: var(--dim); } #cs .cs-meta b { font-weight: 600; }
#cs .cs-join { display: flex; gap: 6px; margin-top: 8px; } #cs .cs-join input { width: 96px; font: 600 13px var(--f); letter-spacing: .1em; text-transform: uppercase; color: var(--bone); background: rgba(0,0,0,.4); border: 1px solid rgba(217,178,90,.4); padding: 6px 8px; border-radius: 0; }
#cs .cs-note { font-size: 11px; color: var(--dim); }
/* a phone in landscape: the panel keeps what matters (name, pips, the button); the look step uses the whole height */
#cs.phone .cs-rates > small { display: none; } #cs.phone .cs-rates { grid-template-columns: auto 1fr; padding: 6px 8px; margin: 4px 0; }
#cs.phone .cs-plate { padding: 5px 10px 5px 8px; margin-bottom: 6px; } #cs.phone .cs-plate small { font-size: 9px; letter-spacing: .1em; } #cs.phone .cs-tag { display: none; }
#cs.phone .cs-lore p:first-child::first-letter { font-size: 1em; float: none; margin: 0; color: inherit; } #cs.phone .cs-lore p + p { display: none; }
#cs.phone .cs-sel .cs-lore, #cs.phone .cs-sel .cs-xr { display: none; } #cs.phone .cs-meta { font-size: 12px; margin: 0 0 4px; gap: 2px 10px; }
#cs.phone.look .cs-panel { bottom: 8px; } #cs.phone .cs-row { font-size: 12px; } #cs.phone .cs-err { min-height: 12px; } #cs.phone .cs-name input { padding: 5px 8px; font-size: 14px; }
#cs.phone .cs-card .nm small { display: none; } #cs.phone .cs-card .nm { padding: 0 2px; }
#cs.phone .cs-step button, #cs.phone .cs-dice { width: 26px; height: 26px; } #cs.phone .cs-lv small { font-size: 9px; }
`;

class CsRootMarker {}
export function openCharScreen(O) {
  const { book, store, settings, audio } = O, ac = new AbortController(), sig = { signal: ac.signal };
  let style = document.getElementById('cs-style'); if (!style) { style = document.createElement('style'); style.id = 'cs-style'; style.textContent = CSS; document.head.appendChild(style); }
  const root = document.createElement('div'); root.id = 'cs'; root.__mark = new CsRootMarker();   // tools/a20-retain.mjs finds closed screens by this
  root.innerHTML = `<canvas class="cs-gl"></canvas><div class="cs-vig"></div>
    <div class="cs-hit l"></div><div class="cs-hit r"></div>
    <header class="cs-top"><button class="cs-tb cs-back">‹ Quay lại</button><div class="cs-steps"></div><button class="cs-tb cs-worlds">Thế giới</button><button class="cs-tb cs-set">Cài đặt</button><div class="cs-logo">Vạn Khối</div></header>
    <div class="cs-cap l"></div><div class="cs-cap r"></div>
    <main class="cs-panel"><div class="cs-pc"></div></main>
    <footer class="cs-car"><button class="cs-arr l" aria-label="Trước">‹</button><div class="cs-track"></div><button class="cs-arr r" aria-label="Sau">›</button></footer>
    <div class="cs-hint"></div><div class="cs-fade"></div>`;
  document.body.appendChild(root);
  const $ = s => root.querySelector(s), pc = $('.cs-pc'), track = $('.cs-track');
  const lowPreset = settings.preset === 'low'; if (!lowPreset) root.classList.add('blur');
  let stage;
  try { stage = new Stage($('.cs-gl'), { preset: settings.preset }); }
  catch (e) { console.warn('character screen: no WebGL', e); stage = null; }

  // ---- state ---------------------------------------------------------------------------------------------------------
  const S = { step: 'pick', sel: Math.max(0, PICKABLE.indexOf(O.start && O.start.cls)), cSel: 0, chars: [], info: new Map(), look: defaultLook(), name: '', world: { id: '', name: '', seed: '', mode: 'survival', trainPhysics: false }, worlds: [], busy: false };
  const cards = [];   // { el, kind, lift, liftT, s, sT, hover }
  let K = 1, off = 0, offT = 0, moving = true, cw = 100, ch = 130, gap = 10, carH = 160, W = 1, H = 1, lastHover = 0, timers = [];
  const later = (sec, f) => timers.push({ t: sec, f });

  // ---- sound -----------------------------------------------------------------------------------------------------------
  const wake = () => { try { audio.start(); } catch { /* no audio */ } };
  const snd = (id, pitch = 1) => { if (!audio.ctx || !SOUNDS[id]) return; playRecipe(audio.ctx, audio.master, SOUNDS[id], { gain: Math.pow(10, soundGainDb(id) / 20) * 0.9, pitch }); };

  // ---- layout ----------------------------------------------------------------------------------------------------------
  function layout() {
    // big screens: the whole screen is laid out at 1280x720-ish logical pixels and zoomed (1920x1080 -> 1.5, 1440p -> 2)
    const phone = innerHeight < 520 || innerWidth < 720; K = phone ? 1 : clamp(Math.min(innerWidth / 1280, innerHeight / 720), 1, 2);
    W = innerWidth / K; H = innerHeight / K; root.classList.toggle('phone', phone);
    root.style.zoom = K === 1 ? '' : String(K); root.style.width = W + 'px'; root.style.height = H + 'px';
    const top = phone ? 38 : clamp(H * 0.07, 46, 70);
    ch = Math.round(phone ? clamp(H * 0.17, 60, 90) : clamp(H * 0.19, 96, 210)); cw = Math.round(ch * (phone ? 0.92 : 0.76)); gap = Math.round(clamp(ch * 0.09, 6, 16)); carH = ch + (phone ? 16 : 34);
    const pw = Math.round(phone ? clamp(W * 0.46, 320, 460) : clamp(W * 0.38, 350, 560));
    const v = { '--top': top + 'px', '--car': carH + 'px', '--ch': ch + 'px', '--cw': cw + 'px', '--pw': pw + 'px', '--nh': Math.round(ch * 0.27) + 'px',
      '--pp': phone ? '10px 12px' : `${Math.round(clamp(H * 0.022, 12, 22))}px ${Math.round(clamp(pw * 0.05, 14, 26))}px`, '--h1': (phone ? 20 : clamp(pw * 0.065, 24, 36)) + 'px', '--emb': (phone ? 28 : clamp(pw * 0.08, 32, 44)) + 'px',
      '--fs': (phone ? 11.5 : clamp(H * 0.0165, 13, 18)) + 'px', '--rg': (phone ? 4 : clamp(H * 0.008, 5, 9)) + 'px', '--pip': (phone ? 7 : clamp(H * 0.011, 9, 13)) + 'px', '--lvs': (phone ? 15 : clamp(pw * 0.045, 17, 24)) + 'px',
      '--gos': (phone ? 14 : clamp(pw * 0.042, 16, 22)) + 'px', '--gop': phone ? '9px 14px' : `${Math.round(clamp(H * 0.016, 11, 16))}px ${Math.round(clamp(pw * 0.05, 18, 28))}px`,
      '--cn': (phone ? 10 : clamp(ch * 0.1, 12, 17)) + 'px', '--cs2': (phone ? 9 : clamp(ch * 0.07, 10, 12)) + 'px', '--sw': (phone ? 20 : clamp(H * 0.03, 22, 30)) + 'px', '--lw': (phone ? 74 : 92) + 'px' };
    for (const k in v) root.style.setProperty(k, v[k]);
    const pl = (W - pw) / 2, pr = pl + pw;
    $('.cs-hit.l').style.cssText = `left:0;width:${pl}px`; $('.cs-hit.r').style.cssText = `left:${pr}px;right:0`;
    $('.cs-cap.l').style.left = pl / 2 + 'px'; $('.cs-cap.r').style.left = (pr + W) / 2 + 'px';
    $('.cs-hint').style.display = phone ? 'none' : '';
    if (stage) stage.setLayout({ w: W * K, h: H * K, panelL: pl * K, panelR: pr * K, carTop: (H - carH) * K, topH: top * K });   // the stage works in screen pixels
    if (stage) stage.setCardSize((cw - 6) * 1.07 * K, (ch - Math.round(ch * 0.27) - 2) * 1.07 * K);   // the selected card's size: the portrait atlas slot
    moving = true;
  }

  // ---- carousel --------------------------------------------------------------------------------------------------------
  function buildCards() {
    track.innerHTML = ''; cards.length = 0; const port = [];
    const items = S.step === 'select' ? [...S.chars.map(c => ({ kind: 'char', c })), { kind: 'new' }] : [...PICKABLE.map(id => ({ kind: 'cls', id })), { kind: 'lock' }];
    items.forEach((it, i) => {
      const el = document.createElement('div'); el.className = 'cs-card ' + it.kind; el.tabIndex = -1; el.dataset.i = i;
      if (it.kind === 'cls') { const K = classCard(it.id); el.style.setProperty('--c', K.color); el.innerHTML = `<div class="fr"></div><div class="ic"><span>${K.icon}</span></div><div class="nm"><b>${K.vi}</b><small>${esc(K.home)}</small></div>`; port.push({ cls: it.id, look: defaultLook(), ...gearOf(it.id, false) }); }
      else if (it.kind === 'char') { const c = it.c, inf = S.info.get(c.id) || {}, cls = inf.cls || c.cls, K = CLASSES[cls]; el.style.setProperty('--c', K ? K.color : '#b9a98d'); el.innerHTML = `<div class="fr"></div>${K ? `<div class="ic"><span>${K.icon}</span></div>` : ''}<div class="nm"><b>${esc(c.name)}</b><small>${K ? esc(jobName(cls, inf.tier || 1, null)) : 'Chưa chọn lớp'} · Lv.${inf.level || 1}</small></div>`; port.push({ cls: cls || 'none', look: c.look, t5: (inf.tier || 1) >= 5, ...gearOf(cls, false) }); }
      else if (it.kind === 'new') { el.innerHTML = `<div class="win"><i>+</i></div><div class="fr"></div><div class="nm"><b>Tạo nhân vật mới</b><small>${S.chars.length} / 12</small></div>`; port.push(null); }
      else { el.innerHTML = `<div class="win">?</div><div class="fr"></div><div class="nm"><b>Lớp mới</b><small>Sắp mở</small></div>`; el.title = 'Lớp mới sẽ mở ở bản sau'; port.push(null); }
      track.appendChild(el); cards.push({ el, it, lift: 0, liftT: 0, s: 1, sT: 1, hover: false });
      el.addEventListener('pointerenter', () => { const c = cards[i]; c.hover = true; moving = true; if (i !== cur() && performance.now() - lastHover > 70) { lastHover = performance.now(); snd('cs.hover', 0.96 + i * 0.02); } }, sig);
      el.addEventListener('pointerleave', () => { cards[i].hover = false; moving = true; }, sig);
    });
    if (stage) stage.setCards(port);
    off = offT = targetOff(); moving = true;
  }
  const cur = () => (S.step === 'select' ? S.cSel : S.sel);
  function targetOff() {
    const n = cards.length, room = Math.max(cw, W - 110), fit = Math.floor((room + gap) / (cw + gap));
    if (n <= fit) return (n - 1) / 2;
    const half = (fit - 1) / 2; return clamp(cur(), half, n - 1 - half);
  }
  // place the cards (and hand their portrait rectangles to the stage) while anything moves; nothing when all is still
  function placeCards(dt) {
    offT = targetOff(); let still = Math.abs(offT - off) < 0.001; off = still ? offT : ease(off, offT, dt, 10);
    const sel = cur(), baseY = H - carH + (carH - ch) / 2 - 2, lift = Math.round(ch * 0.07);
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i]; c.liftT = i === sel ? lift : c.hover ? lift * 0.45 : 0; c.sT = i === sel ? 1.07 : 1;
      if (Math.abs(c.lift - c.liftT) > 0.05 || Math.abs(c.s - c.sT) > 0.001) { still = false; c.lift = ease(c.lift, c.liftT, dt, 12); c.s = ease(c.s, c.sT, dt, 12); } else { c.lift = c.liftT; c.s = c.sT; }
      const x = W / 2 + (i - off) * (cw + gap) - cw / 2, y = baseY - c.lift;
      c.el.style.transform = `translate(${x.toFixed(1)}px,${(y - H + carH).toFixed(1)}px) scale(${c.s.toFixed(4)})`;   // the strip's own frame starts at its top c.el.style.zIndex = i === sel ? 3 : c.hover ? 2 : 1;
      if (stage) { const nh = Math.round(ch * 0.27), px = x + cw / 2 - (cw / 2 - 3) * c.s, py = y + ch / 2 - (ch / 2 - 3) * c.s; stage.cardRect(i, px * K, py * K, (cw - 6) * c.s * K, ((ch - nh - 3) * c.s + 1) * K, i === sel ? 1 : c.hover ? 0.7 : 0.25); }
    }
    $('.cs-arr.l').disabled = sel <= 0; $('.cs-arr.r').disabled = sel >= cards.length - (S.step === 'pick' ? 2 : 1);
    return still;
  }

  // ---- steps -----------------------------------------------------------------------------------------------------------
  function steps() {
    const st = S.step === 'select' ? ['Nhân vật'] : ['Chọn lớp', 'Ngoại hình'];
    $('.cs-steps').innerHTML = st.map((s, i) => `<b class="${(S.step === 'pick' && i === 0) || (S.step === 'look' && i === 1) || S.step === 'select' ? 'on' : ''}">${i + 1 > 0 && st.length > 1 ? `${i + 1} · ` : ''}${s}</b>`).join('<i></i>');
    $('.cs-back').classList.toggle('hid', S.step === 'select' || (S.step === 'pick' && !S.chars.length));
    $('.cs-worlds').classList.toggle('hid', S.step !== 'select'); $('.cs-set').classList.toggle('hid', S.step !== 'select' && S.step !== 'pick');
    $('.cs-hint').textContent = S.step === 'look' ? 'Kéo nhân vật để xoay · Enter bắt đầu · Esc quay lại' : '← → đổi thẻ · kéo nhân vật để xoay · Enter ' + (S.step === 'select' ? 'vào game' : 'tiếp tục');
    $('.cs-car').style.visibility = S.step === 'look' ? 'hidden' : ''; if (stage) stage.cardsOff = S.step === 'look';
  }
  // the panel's content changes with a short cross-fade; its box never changes size
  let swapT = null;
  function panel(html, after) {
    if (swapT) { swapT.html = html; swapT.after = after; return; }
    pc.classList.add('out'); swapT = { html, after };
    later(0.16, () => { const s = swapT; swapT = null; pc.innerHTML = s.html; pc.classList.remove('out'); if (s.after) s.after(); });
  }
  function panelNow(html, after) { pc.innerHTML = html; if (after) after(); }

  function showClass(swap = true) {
    const id = PICKABLE[S.sel], K = classCard(id); root.style.setProperty('--c', K.color);
    const look = S.step === 'look' ? S.look : defaultLook();
    if (stage) stage.show({ cls: id, look, left: { t5: false, ...gearOf(id, false) }, right: { t5: true, ...gearOf(id, true) } }, swap);
    caps(`Khởi đầu`, K.vi, `Cấp ${K.startLevel}`, `Bậc 5`, K.job5, `Cấp 90 – ${K.maxLevel}`);
  }
  function caps(l1, l2, l3, r1, r2, r3) { $('.cs-cap.l').innerHTML = `<small>${esc(l1)}</small><b>${esc(l2)}</b><em>${esc(l3)}</em>`; $('.cs-cap.r').innerHTML = `<small>${esc(r1)}</small><b>${esc(r2)}</b><em>${esc(r3)}</em>`; }
  function infoHtml(id) {
    const K = classCard(id);
    return `<div class="cs-plate"><div class="cs-emb"><span>${K.icon}</span></div><div><h1>${K.vi}</h1><small>${esc(K.faction)} · ${esc(K.home)}</small></div><div class="cs-tag">${esc(K.pillar)}</div></div>
      <div class="cs-lore">${K.lore.map(p => `<p>${esc(p)}</p>`).join('')}</div>
      ${pathHtml(id)}
      <div class="cs-rates">${RATING_KEYS.map(k => `<span>${RATING_VI[k]}</span><small>${RATING_ENDS[k][0]}</small><div class="cs-pips" data-k="${k}" data-v="${K.ratings[k].v}" title="${RATING_VI[k]} ${K.ratings[k].v}/10">${'<i></i>'.repeat(10)}</div><small class="r">${RATING_ENDS[k][1]}</small>`).join('')}</div>
      <div class="cs-foot"><div class="cs-lv"><div><small>Cấp khởi đầu</small><b>Lv.${K.startLevel}</b></div><div><small>Cấp tối đa</small><b>Lv.${K.maxLevel}</b></div></div><button class="cs-go" data-act="next">Tạo nhân vật</button></div>`;
  }
  // the class's road: its first skill and the two branches of tier 2 (from the class data)
  function pathHtml(id) {
    const K = CLASSES[id], first = treeFor(id, 1, null)[0].skills.map(s => SKILLS[s]).find(s => s && s.type === 'C');
    return `<div class="cs-path"><span>Kỹ năng đầu</span><b>${esc(first ? first.vi : '—')}</b><span>Nhánh bậc 2</span><b>${esc(K.branches.a)}</b><i>·</i><b>${esc(K.branches.b)}</b></div>`;
  }
  // the pips fill one after another, from the class data
  function fillPips() { pc.querySelectorAll('.cs-pips').forEach(p => { const v = +p.dataset.v; p.querySelectorAll('i').forEach((el, j) => { el.style.transitionDelay = j * 28 + 'ms'; el.classList.toggle('on', j < v); }); }); }
  function pickClass(i, sound = true) {
    const n = PICKABLE.length; if (i === n) { snd('cs.deny'); hintFlash('Lớp mới sẽ mở ở bản sau'); return; }
    i = clamp(i, 0, n - 1); if (i === S.sel && S.step === 'pick' && pc.firstChild) return;
    const prev = S.sel; S.sel = i; moving = true;
    if (sound) { snd('cs.slide'); snd('cs.select'); later(0.28, () => { snd('cs.flourish.' + PICKABLE[i]); if (stage) stage.flourish(); }); }
    showClass(prev !== i || !stage || stage.sceneId == null);
    panel(infoHtml(PICKABLE[i]), fillPips);
  }
  function hintFlash(text) { const h = $('.cs-hint'), old = h.textContent; h.textContent = text; h.style.color = '#f0c070'; h.style.display = ''; later(1.8, () => { h.textContent = old; h.style.color = ''; }); }

  // ---- customise -------------------------------------------------------------------------------------------------------
  function swatches(key, list, color) {
    return `<div class="cs-sw" data-k="${key}">${list.map((o, j) => { const c = color(o, j); return `<button class="${S.look[key] === j ? 'on' : ''}${c.cls ? ' cls' : ''}" data-v="${j}" style="--v:${c.v}" title="${esc(o.vi)}"></button>`; }).join('')}</div>`;
  }
  function lookHtml() {
    const id = PICKABLE[S.sel], K = classCard(id), Kc = CLASSES[id];
    const step = (key, list) => `<div class="cs-step" data-k="${key}"><button data-d="-1" aria-label="Trước">‹</button><b>${esc(list[S.look[key]].vi)}</b><button data-d="1" aria-label="Sau">›</button></div>`;
    const wopts = `<option value="">Thế giới mới</option>${S.worlds.map(w => `<option value="${w.id}" ${S.world.id === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}`;
    return `<div class="cs-plate"><div class="cs-emb"><span>${K.icon}</span></div><div><h1>Ngoại hình</h1><small>${esc(K.vi)} · ${esc(K.home)}</small></div></div>
      <div class="cs-form">
        <div class="cs-row"><span>Tên</span><div class="cs-name"><input type="text" maxlength="${NAME_MAX}" placeholder="Tên nhân vật" value="${esc(S.name)}" spellcheck="false" autocomplete="off"><button class="cs-dice" data-act="rname" title="Tên ngẫu nhiên">⚄</button></div></div>
        <div class="cs-err"></div>
        <div class="cs-row"><span>Dáng người</span>${step('body', BODIES)}</div>
        <div class="cs-row"><span>Màu da</span>${swatches('skin', SKINS, o => ({ v: hx(o.hex) }))}</div>
        <div class="cs-row"><span>Kiểu tóc</span>${step('hair', HAIRS)}</div>
        <div class="cs-row"><span>Màu tóc</span>${swatches('hairCol', HAIR_COLS, (o, j) => ({ v: j ? hx(o.hex) : '#3a2a1e', cls: !j }))}</div>
        <div class="cs-row"><span>Điểm nhấn</span>${swatches('accent', ACCENTS, (o, j) => ({ v: j ? hx(o.trim) : Kc.color, cls: !j }))}</div>
        <div class="cs-row"><span>Thế giới</span><div class="cs-world"><select class="cs-wsel">${wopts}</select>${S.world.id ? '' : `<input class="cs-wname" maxlength="32" placeholder="Tên thế giới" value="${esc(S.world.name)}">`}</div></div>
        ${S.world.id ? '' : `<details class="cs-adv"><summary>Tuỳ chọn thế giới</summary><div><input class="cs-seed" maxlength="12" placeholder="Hạt giống (tuỳ chọn)" value="${esc(S.world.seed)}" style="width:130px"><select class="cs-mode"><option value="survival" ${S.world.mode === 'survival' ? 'selected' : ''}>Sinh tồn</option><option value="creative" ${S.world.mode === 'creative' ? 'selected' : ''}>Sáng tạo</option></select><label><input type="checkbox" class="cs-phys" ${S.world.trainPhysics ? 'checked' : ''}> Tàu vật lý thật</label></div></details>`}
      </div>
      <div class="cs-acts"><button class="cs-ghost" data-act="rand">⚄ Ngẫu nhiên</button><button class="cs-go" data-act="create">Bắt đầu hành trình</button></div>`;
  }
  function wireLook() {
    const inp = pc.querySelector('.cs-name input');
    inp.addEventListener('input', () => { S.name = inp.value; nameState(false); }, sig);
    pc.querySelector('.cs-wsel').addEventListener('change', e => { S.world.id = e.target.value; panelNow(lookHtml(), wireLook); }, sig);
    const wn = pc.querySelector('.cs-wname'); if (wn) wn.addEventListener('input', () => { S.world.name = wn.value; }, sig);
    const sd = pc.querySelector('.cs-seed'); if (sd) { sd.addEventListener('input', () => { S.world.seed = sd.value; }, sig); pc.querySelector('.cs-mode').addEventListener('change', e => { S.world.mode = e.target.value; }, sig); pc.querySelector('.cs-phys').addEventListener('change', e => { S.world.trainPhysics = e.target.checked; }, sig); }
    nameState(false);
  }
  function nameState(strict) {
    const inp = pc.querySelector('.cs-name input'), er = pc.querySelector('.cs-err'); if (!inp) return null;
    const r = book.check(S.name), show = strict || S.name.trim().length > 0;
    inp.classList.toggle('bad', show && !r.ok); er.className = 'cs-err' + (r.ok ? ' ok' : ''); er.textContent = !show ? '' : r.ok ? '✓ Tên dùng được' : r.err;
    return r;
  }
  function setLook(k, v) { S.look[k] = v; S.look = normLook(S.look); if (stage) stage.setLook(S.look); snd('cs.hover', 1.1); }
  function refreshLookRows() {
    pc.querySelectorAll('.cs-step').forEach(el => { const k = el.dataset.k, list = k === 'body' ? BODIES : HAIRS; el.querySelector('b').textContent = list[S.look[k]].vi; });
    pc.querySelectorAll('.cs-sw').forEach(el => { const k = el.dataset.k; el.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === S.look[k])); });
  }

  // ---- select ----------------------------------------------------------------------------------------------------------
  async function loadChars() {
    S.chars = book.list(); S.info.clear();
    for (const c of S.chars) S.info.set(c.id, await book.info(c));
  }
  function selectHtml() {
    const c = S.chars[S.cSel];
    if (!c) return `<div class="cs-plate"><div class="cs-emb"><span>+</span></div><div><h1>Nhân vật mới</h1><small>${S.chars.length} / 12 ô</small></div></div>
      <div class="cs-lore"><p>Mỗi nhân vật là một con đường riêng: một lớp, một dáng hình, một thế giới để bắt đầu. Chọn lớp, chỉnh ngoại hình, rồi bước vào Làng Gió Đầu Nguồn.</p><p>Nhân vật cũ vẫn ở nguyên chỗ, với túi đồ và cấp của họ.</p></div>
      <div class="cs-foot"><span class="cs-note">Enter để bắt đầu</span><button class="cs-go" data-act="new">Tạo nhân vật mới</button></div>`;
    const inf = S.info.get(c.id) || {}, cls = inf.cls || c.cls, K = cls ? classCard(cls) : null;
    return `<div class="cs-plate"><div class="cs-emb"><span>${K ? K.icon : '·'}</span></div><div><h1>${esc(c.name)}</h1><small>${K ? `${esc(jobName(cls, inf.tier || 1, null))} · ${esc(K.home)}` : 'Chưa chọn lớp'}</small></div><div class="cs-tag">Lv.${inf.level || 1}</div></div>
      <div class="cs-meta"><span>Lớp</span><b>${K ? esc(K.vi) + ` · bậc ${inf.tier || 1}` : 'Chọn trong game (phím K)'}</b><span>Thế giới</span><b>${inf.world ? esc(inf.world) : '<i style="color:#f0a080">đã xoá — sẽ mở thế giới mới</i>'}${inf.mode === 'creative' ? ' · Sáng tạo' : ''}</b><span>Lần chơi cuối</span><b>${c.lastPlayed ? new Date(c.lastPlayed).toLocaleString('vi-VN') : '—'}</b></div>
      <div class="cs-lore">${K ? `<p>${esc(K.lore[0])}</p>` : '<p>Nhân vật này có từ trước khi có màn tạo nhân vật. Lớp được chọn trong game.</p>'}</div>
      ${K ? `<div class="cs-rates cs-tiers"><span>Bậc nghề</span><small>1</small><div class="cs-pips five" data-v="${inf.tier || 1}">${'<i></i>'.repeat(5)}</div><small class="r">5</small>${RATING_KEYS.map(k => `<span class="cs-xr">${RATING_VI[k]}</span><small class="cs-xr">${RATING_ENDS[k][0]}</small><div class="cs-pips cs-xr" data-v="${K.ratings[k].v}">${'<i></i>'.repeat(10)}</div><small class="r cs-xr">${RATING_ENDS[k][1]}</small>`).join('')}</div>` : ''}
      <div class="cs-join"><input class="cs-code" maxlength="8" placeholder="Mã phòng"><button class="cs-ghost" data-act="join">Vào phòng bạn</button><span style="flex:1"></span><button class="cs-ghost" data-act="del" title="Xoá nhân vật (Delete)">Xoá</button></div>
      <div class="cs-foot"><span class="cs-note"></span><button class="cs-go" data-act="play">Vào game</button></div>`;
  }
  function selectChar(i, sound = true) {
    i = clamp(i, 0, S.chars.length); if (i === S.cSel && pc.firstChild) return; S.cSel = i; moving = true;
    if (sound) { snd('cs.slide'); snd('cs.select'); }
    const c = S.chars[i];
    if (c) {
      const inf = S.info.get(c.id) || {}, cls = inf.cls || c.cls || 'none', K = CLASSES[cls]; root.style.setProperty('--c', K ? K.color : '#d9b25a');
      if (stage) stage.show({ cls, look: c.look, left: { t5: (inf.tier || 1) >= 5, ...gearOf(cls, (inf.tier || 1) >= 5) }, right: { t5: true, ...gearOf(cls, true) } });
      caps(K ? `${K.vi} · Lv.${inf.level || 1}` : 'Lữ khách', c.name, inf.world || '', 'Đích đến', K ? jobName(cls, 5, null) : '—', 'Bậc 5');
      if (sound) later(0.28, () => { if (K) snd('cs.flourish.' + cls); });
    } else {
      const id = PICKABLE[S.sel]; root.style.setProperty('--c', '#d9b25a');
      if (stage) stage.show({ cls: id, look: defaultLook(), left: { t5: false, ...gearOf(id, false) }, right: { t5: true, ...gearOf(id, true) } });
      caps('Khởi đầu', CLASSES[id].vi, 'Cấp 1', 'Bậc 5', jobName(id, 5, null), 'Cấp 90 – 100');
    }
    panel(selectHtml(), fillPips);
  }

  // ---- step changes ----------------------------------------------------------------------------------------------------
  function go(step) {
    S.step = step; steps(); pc.classList.toggle('cs-sel', step === 'select'); root.classList.toggle('look', step === 'look');
    if (step === 'select') { buildCards(); S.cSel = clamp(S.cSel, 0, S.chars.length); pc.innerHTML = ''; selectChar(S.cSel, false); }
    else if (step === 'pick') { buildCards(); pc.innerHTML = ''; pickClass(S.sel, false); }
    else if (step === 'look') {
      if (!S.name) S.name = book.check(O.hubName || '').ok ? O.hubName : randomName(book.names());
      showClass(false); if (stage) stage.setLook(S.look);
      panel(lookHtml(), wireLook); snd('cs.select');
    }
    moving = true;
  }
  async function act(a, el) {
    wake();
    if (S.busy) return;
    if (a === 'next') { snd('cs.select'); go('look'); }
    else if (a === 'rand') { S.look = randomLook(); if (stage) stage.setLook(S.look); refreshLookRows(); snd('cs.slide'); snd('cs.flourish.' + PICKABLE[S.sel]); if (stage) stage.flourish(); }
    else if (a === 'rname') { S.name = randomName(book.names()); const i = pc.querySelector('.cs-name input'); if (i) i.value = S.name; nameState(true); snd('cs.hover'); }
    else if (a === 'create') {
      const r = nameState(true); if (!r || !r.ok) { snd('cs.deny'); const f = pc.querySelector('.cs-name'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); pc.querySelector('.cs-name input').focus(); return; }
      S.busy = true; snd('cs.create'); if (stage) stage.flourish(); $('.cs-fade').classList.remove('off');
      later(0.75, async () => {
        try { await O.create({ name: r.name, cls: PICKABLE[S.sel], look: S.look, world: { ...S.world } }); }
        catch (e) { S.busy = false; $('.cs-fade').classList.add('off'); snd('cs.deny'); const er = pc.querySelector('.cs-err'); if (er) { er.className = 'cs-err'; er.textContent = String(e.message || e); } }
      });
    }
    else if (a === 'new') { S.look = defaultLook(); S.name = ''; snd('cs.select'); go('pick'); }
    else if (a === 'play') { const c = S.chars[S.cSel]; if (!c) return act('new'); S.busy = true; snd('cs.create'); $('.cs-fade').classList.remove('off'); later(0.6, async () => { try { await O.play(c); } catch (e) { S.busy = false; $('.cs-fade').classList.add('off'); hintFlash(String(e.message || e)); } }); }
    else if (a === 'del') {
      const c = S.chars[S.cSel]; if (!c || !confirm(`Xoá nhân vật "${c.name}"? Túi đồ và cấp của nhân vật này mất hẳn; thế giới vẫn còn.`)) return;
      await O.remove(c); await loadChars(); if (!S.chars.length) { go('pick'); return; } S.cSel = clamp(S.cSel, 0, S.chars.length - 1); go('select');
    }
    else if (a === 'join') {
      const c = S.chars[S.cSel], code = (pc.querySelector('.cs-code') || {}).value || ''; if (!c || !code.trim()) { snd('cs.deny'); return; }
      S.busy = true; el.textContent = 'Đang vào…';
      try { await O.join(code.trim(), c); } catch (e) { S.busy = false; el.textContent = 'Vào phòng bạn'; snd('cs.deny'); hintFlash(O.joinError ? O.joinError(e) : String(e.message || e)); }
    }
  }
  function back() {
    if (S.busy) return; wake();
    if (S.step === 'look') { snd('cs.slide'); go('pick'); }
    else if (S.step === 'pick' && S.chars.length) { snd('cs.slide'); go('select'); }
  }
  function move(d) {
    wake();
    if (S.step === 'pick') pickClass(S.sel + d);
    else if (S.step === 'select') selectChar(S.cSel + d);
  }
  function enter() { if (S.step === 'pick') act('next'); else if (S.step === 'look') act('create'); else act(S.cSel < S.chars.length ? 'play' : 'new'); }

  // ---- input -----------------------------------------------------------------------------------------------------------
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (b) { act(b.dataset.act, b); return; }
    const card = e.target.closest('.cs-card'); if (card) { wake(); const i = +card.dataset.i; if (dragged) return; if (S.step === 'pick') pickClass(i); else if (S.step === 'select') selectChar(i); return; }
    const st = e.target.closest('.cs-step button'); if (st) { const k = st.parentElement.dataset.k, list = k === 'body' ? BODIES : HAIRS; setLook(k, (S.look[k] + +st.dataset.d + list.length) % list.length); refreshLookRows(); return; }
    const sw = e.target.closest('.cs-sw button'); if (sw) { setLook(sw.parentElement.dataset.k, +sw.dataset.v); refreshLookRows(); return; }
    if (e.target.closest('.cs-arr.l')) move(-1); else if (e.target.closest('.cs-arr.r')) move(1);
    else if (e.target.closest('.cs-back')) back(); else if (e.target.closest('.cs-worlds')) { wake(); O.worlds(); } else if (e.target.closest('.cs-set')) { wake(); O.settings(); }
  }, sig);
  root.addEventListener('dblclick', e => { const card = e.target.closest('.cs-card'); if (card && +card.dataset.i === cur()) enter(); }, sig);
  addEventListener('keydown', e => {
    if (!root.isConnected || document.getElementById('settings') && !document.getElementById('settings').classList.contains('hidden')) return;
    const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName);
    if (e.key === 'Enter') { if (document.activeElement && document.activeElement.classList.contains('cs-code')) { act('join', pc.querySelector('[data-act=join]')); return; } e.preventDefault(); enter(); return; }
    if (e.key === 'Escape') { if (typing) document.activeElement.blur(); else back(); return; }
    if (typing) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); move(-1); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); move(1); }
    else if (e.key === 'Backspace') back();
    else if (e.key === 'Delete' && S.step === 'select') act('del');
  }, sig);
  // swipe the cards (touch or mouse drag on the strip); a short tap still clicks a card
  let sw0 = null, dragged = false;
  const car = $('.cs-car');
  car.addEventListener('pointerdown', e => { if (e.target.closest('.cs-arr')) return; sw0 = { x: e.clientX, id: e.pointerId }; dragged = false; }, sig);
  car.addEventListener('pointermove', e => { if (!sw0 || e.pointerId !== sw0.id) return; const dx = (e.clientX - sw0.x) / K; if (Math.abs(dx) > Math.max(36, cw * 0.45)) { dragged = true; move(dx < 0 ? 1 : -1); sw0.x = e.clientX; } }, sig);
  const swEnd = () => { sw0 = null; setTimeout(() => { dragged = false; }, 0); };
  car.addEventListener('pointerup', swEnd, sig); car.addEventListener('pointercancel', swEnd, sig);
  // drag a character to turn it
  for (const [sel, side] of [['.cs-hit.l', 0], ['.cs-hit.r', 1]]) {
    const el = $(sel); let px = null;
    el.addEventListener('pointerdown', e => { wake(); px = e.clientX; el.setPointerCapture(e.pointerId); }, sig);
    el.addEventListener('pointermove', e => { if (px === null) return; if (stage) stage.drag(side, e.clientX - px); px = e.clientX; }, sig);
    el.addEventListener('pointerup', () => { px = null; }, sig); el.addEventListener('pointercancel', () => { px = null; }, sig);
  }
  addEventListener('resize', () => { layout(); }, sig);
  // gamepad: polled only once one has said hello
  let pads = false; const padPrev = new Uint8Array(8); let padRep = 0;
  addEventListener('gamepadconnected', () => { pads = true; }, sig);
  function pollPads(dt) {
    const list = navigator.getGamepads ? navigator.getGamepads() : null; if (!list) return;
    for (let k = 0; k < list.length; k++) {
      const p = list[k]; if (!p) continue; const B = p.buttons, ax = p.axes[0] || 0;
      const now = [B[14] && B[14].pressed || B[4] && B[4].pressed || ax < -0.6, B[15] && B[15].pressed || B[5] && B[5].pressed || ax > 0.6, B[0] && B[0].pressed, B[1] && B[1].pressed];
      for (let j = 0; j < 4; j++) {
        const on = now[j] ? 1 : 0, was = padPrev[j];
        if (on && (!was || (j < 2 && (padRep -= dt) < 0))) { if (j === 0) move(-1); else if (j === 1) move(1); else if (j === 2) enter(); else back(); if (j < 2) padRep = was ? 0.16 : 0.42; }
        padPrev[j] = on;
      }
      return;
    }
  }

  // ---- loop ------------------------------------------------------------------------------------------------------------
  let raf = 0, last = performance.now(), alive = true, frames = 0;
  const loop = now => {
    if (!alive) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frames++;
    for (let i = timers.length - 1; i >= 0; i--) { const T = timers[i]; T.t -= dt; if (T.t <= 0) { timers.splice(i, 1); T.f(); } }
    if (pads) pollPads(dt);
    if (moving) moving = !placeCards(dt);
    if (stage && !document.hidden) stage.frame(dt);
  };

  // ---- open ------------------------------------------------------------------------------------------------------------
  const ready = (async () => {
    S.worlds = (await store.all('worlds')).filter(w => !String(w.name || '').startsWith('__')).sort((a, b) => (b.lastPlayed || b.created) - (a.lastPlayed || a.created));
    await loadChars(); layout();
    go(S.chars.length && !(O.start && O.start.step === 'pick') ? 'select' : 'pick');
    raf = requestAnimationFrame(loop);
    later(0.25, () => $('.cs-fade').classList.add('off'));
  })();
  return {
    ready, root, S, get stage() { return stage; }, frames: () => frames,
    move, enter, back, act, go, pickClass, selectChar,
    close() {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); ac.abort(); timers.length = 0;
      if (stage) { stage.dispose(); stage = null; }
      root.remove(); const st = document.getElementById('cs-style'); if (st) st.remove();
    },
  };
}
