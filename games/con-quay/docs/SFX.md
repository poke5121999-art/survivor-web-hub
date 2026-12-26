# Con quay: sound design

Files: `audio/out/*.mp3`, `audio/out/manifest.json` (gains, caps, loop points), `audio/out/SOURCES.md`.
Labels: **[measured]** = read off a signal; **[source]** = published; **[choice]** = our decision, not proven. Nobody has listened to the set yet.

## 1. What the reference clips show [measured]

| Clip | Use | Findings |
|---|---|---|
| F502l7yuuPE, real Beyblade X, "no music" (first 100 s) | clash, launch | HF part of a clash falls 10 dB in 15 ms and 20 dB in 30 ms (median of 40 loudest). Clash stands 28 dB over the spin bed. Energy: 39% at 120-500 Hz, 15% at 0.5-2 kHz, 25% at 2-10 kHz, 4% below 120 Hz. |
| 6Iq83DUf52w, real battle, talk in places | clash rate | 110-130 s: 3.2 onsets/s, median gap 180 ms, HF -20 dB in about 290 ms (room and grind overlap). |
| Gsv8t5N4sCw, real battle | clash rate | 2.4 onsets/s, HF -10 dB in 40 ms, -20 dB in 190 ms, 19 dB over the bed. |
| SMWqvxgJ868, anime special (fan re-edit) | silence, impact | From 97 s the sound fades to below -80 dBFS and holds about 0.5 s; at 99.35 s it returns 50 dB or more louder within 50 ms, near full level in 150 ms. Loud onsets carry most energy at 0.12-5 kHz, only 3% below 120 Hz. |
| CF-nkJ6rBg4, PS1 top game | reference only | Music covers the effects (11 onsets found in 308 s), so no level or timing was taken from it. |

- Launch rip: the "no music" clip has a recurring 205-229 ms burst at 2-12 kHz (8.0, 17.5, 71.9, 78.9, 83.5 s and others). Read as the ripcord zip; that reading was not checked against the picture. Our `launch_rip` snaps at the manifest's `peakMs`, about 190 ms.
- Spin pitch against speed: **not established**. No tone in the real clips glided down with the spin; the whirr is broadband with weak lines at 120-420 Hz. The pitch rule in section 5 is a design choice.
- Rim scrape: not isolated in the clips. Length and colour are a choice.

Consequences: a clash is a very short crack over a low-mid knock, so the light clash is 0.26 s and the long ring is a separate file that can be capped. Sub-bass is an exaggeration added only for heavy events.

## 2. Practice taken from others [source]

- Three layers on the same downbeat: crack above 1 kHz, mid body, 30-60 Hz sine falling over 200-400 ms. Saturate the body so phones still read it; keep repeated game hits to a few hundred ms ([Violet Recording](https://violetrecording.com/how-to-make-impact-sounds/)).
- Pulling the background down before a big hit makes the hit feel larger than its level ([eXputer](https://exputer.com/features/what-makes-combat-hits-feel-heavy-action-games/)).
- Overwatch ranks sounds by importance to the player instead of letting the loudest win ([PC Gamer on the GDC 2016 talk](https://www.pcgamer.com/how-overwatch-uses-sound-to-pinpoint-threats-you-cant-see/)). The article gives no numbers.
- `DynamicsCompressorNode` has a fixed look-ahead that adds latency, always applies makeup gain, and has no side-chain input ([Web Audio spec](https://webaudio.github.io/web-audio-api/)). So ducking must be scripted gain ramps.
- Ogg Vorbis is fully supported in Safari only from 18.4 ([caniuse](https://caniuse.com/ogg-vorbis)). **We ship mp3**, which older iPhones also decode.

## 3. Event table

"vs music" is the played level against the bed (-22 LUFS). Priority: 5 is never dropped, 1 is dropped first. Pitch is the random `playbackRate` range.

| Event | Layers | Length | Pitch | Prio | Cap / gap | vs music | Lands on |
|---|---|---|---|---|---|---|---|
| clash_light x4 | steel tick + noise crack + 240 Hz knock | 0.26 s | ±6% | 2 | 3 / 45 ms | +3 | contact frame |
| clash_heavy x3 | sword clang + crack + 95 Hz thump | 0.7 s | ±6% | 3 | 2 / 90 ms | +6 | contact frame, first hit-stop frame |
| clash_crit x2 | anvil + slowed clang + crack + 52 Hz sub + debris at 70 ms | 1.2 s | ±3% | 4 | 1 / 250 ms | +8 | contact frame, first hit-stop frame |
| metal_ring | bowl ring + bell | 1.6 s | ±6%, by part weight | 1 | 2 / 120 ms | +1 | with heavy and critical |
| grind (loop) | grinder, levelled | 2.1 s loop | 0.9-1.1 by slip speed | 2 | 1 | +1 | contact longer than 80 ms; 50 ms in, 100 ms out |
| spin (loop) | fan + 110 Hz blade tone + flutter | 2.0 s loop | follows omega | 1 | 1 per top | -4 | landing to stop |
| rim_scrape | plastic scrape | 0.42 s | ±6% | 1 | 2 / 120 ms | +2 | first rim contact |
| rail_dash | ratchet zip + whoosh | 0.75 s | ±4% | 3 | 2 / 200 ms | +5 | rail engage; `peakMs` = release |
| launch_rip | ripcord zip + snap + thump | 0.6 s | ±3% | 5 | 2 | +8 | start `peakMs` before the top leaves the launcher |
| count_tick | bong + bell + click | 0.2 s | 1.0 / 1.06 / 1.12 for 3-2-1 | 5 | 1 | +4 | digit's first frame |
| go_hit | drum + anvil + chord | 1.0 s | none | 5 | 1 | +9 | "GO" first frame |
| landing | clack + thump | 0.45 s | ±6% | 3 | 2 / 60 ms | +5 | bowl contact |
| wobble | rattling coin | 1.7 s | ±4% | 3 | 1 / 500 ms | +3 | tilt passes the topple threshold |
| ring_out | whoosh + crash | 0.9 s | none | 5 | 1 | +8 | top crosses the rim; `peakMs` = ground |
| burst x2 | parts shatter + crack + anvil + sub | 1.3 s | none | 5 | 1 | +9 | parts separate |
| ult_charge | electric riser | 1.4 s | none | 4 | 1 | +6 | start 1.4 s before the cut-in |
| ult_cutin | blade + crack + sub | 0.9 s | none | 5 | 1 | +9 | cut-in panel's first frame |
| beast_bird / dragon / tiger / tortoise / qilin | cry + pitched copy + element | 1.2-2.1 s | none | 5 | 1 | +8 to +9 | beast's mouth opens, about 150 ms after the cut-in |
| el_fire / thunder / wind / earth / shadow | one element each | 0.4-0.9 s | ±5% | 3 | 2 / 80 ms | +5 to +7 | effect's first frame, about 30 ms after its clash; shadow peaks at `peakMs` |
| shield_up, heal | shimmer; bells | 0.7, 0.9 s | none | 3 | 1 / 150 ms | +5 | effect's first frame |
| ko_boom | anvil crack + explosion + 36 Hz sub + half-speed tail | 2.8 s | none | 5 | 1 | +10 | KO frame; the tail covers slow motion |
| crowd_cheer | arena roar | 2.9 s | none | 2 | 1 / 1.5 s | +4 | 0.5 s after KO, or on an ultimate |
| victory / defeat | brass and taiko / falling brass | 2.6 / 2.0 s | none | 5 | 1 | +8 / +6 | result banner |
| ui_click, reroll, error | Kenney | 0.07-0.4 s | ±3% | 2 | 1-2 | +1 to +4 | pointer **down** |
| ui_buy, sell, snap, merge, levelup | Kenney / bells | 0.3-0.95 s | ±3%, merge +1 semitone per tier | 4 | 1-2 | +4 to +8 | state change frame |
| music_shop / music_battle | 30 s loops, tempo about 100 BPM / 150 BPM requested | 30 s | none | 5 | 1 | 0 | crossfade 0.5 s |

## 4. Mix ladder and ducking

Bed -22 LUFS; ambience -26; routine -21 to -18; feedback -18 to -13; finishers -14 to -12. Every file is at or below -1.3 dBTP. Gains in the manifest already produce these levels, so do not add a second multiplier.

| Trigger | Music | Loops | Shape |
|---|---|---|---|
| clash_crit | -4 dB | -2 dB | 80 ms down, 250 ms hold, 600 ms up |
| just before an ultimate cut-in | -14 dB | mute | starts 0.3 s before the hit, 100 ms hold |
| beast cry | -5 dB | -3 dB | 1.8 s hold |
| just before KO | -20 dB | mute | 80-120 ms of near silence, inside the hit-stop; the anime clip holds 0.5 s, too long to repeat every match |
| ko_boom, victory, defeat | -6 dB | mute | 2.4 s hold, 600 ms up |

Never duck for light or heavy clashes: at 1-3 per second the music would pump.

## 5. WebAudio architecture

```
voice (BufferSource -> Gain -> StereoPanner) -> sfxBus --+
spin/grind loops ------------------> loopBus (duck) -----+-> master -> limiter -> destination
music A/B (crossfade) -> musicBus -> musicDuck ----------+
```

- `new AudioContext({latencyHint:'interactive'})`; call `resume()` on the first pointerup and again on `visibilitychange`.
- Fetch and `decodeAudioData` every effect during loading (about 0.5 MB of mp3); the two music files can follow. Never decode during a fight.
- **mp3 start delay:** some decoders keep the encoder padding (roughly 25-50 ms). After decoding, find the first sample above 10% of the peak and compare it with `onsetMs`; pass the excess as the `offset` in `start(when, offset)`.
- **Loops:** each loop file carries 100 ms of wrapped audio on both sides. Set `loop=true`, `loopStart`, `loopEnd` from the manifest and call `start(0, loopStart)`. Because the padding is periodic, the loop also closes when the decoder shifts the audio by up to 50 ms. Never loop the whole file.
- **Voices:** 24 in total, plus `maxVoices` and `minGapMs` per event. When full, stop the lowest priority, then the oldest, with a 10 ms fade. Round-robin: random, never the same variant twice.
- **Impact strength:** choose light, heavy or critical by impulse; inside a class scale the gain by 0.75-1.0 and lower the pitch up to 6% for heavier tops.
- **Spin:** `playbackRate = clamp(0.45 + 0.9 * omega/omega0, 0.45, 1.35)`, gain `0.25 + 0.75 * omega/omega0`, both through `setTargetAtTime(value, now, 0.05)`. Detune the second top by 7% so the two do not phase. Pan by x, at most ±0.5.
- **Limiter:** threshold -4, knee 0, ratio 20, attack 0.003, release 0.12. The spec's makeup gain for those values is about +2.3 dB, so put a 0.77 gain after it, or the mix leaves its target.
- Keep separate music and effects switches, saved between sessions.
- Schedule from the simulation event, not from the frame after it. When `outputLatency` is above 60 ms (Bluetooth), start predictable sounds early: countdown, launch, cut-in, KO.

## 6. Checks

Run from `audio/tools`: `build.py`, `merge.py`, `verify.py` (onset, seams), `phone.py`, `session_mix.py`, and the skill's `audio_levels.py` with `work/volumes.json` and `work/tiers.json`. Latest results are in `audio/work/levels.txt`, `verify.txt` and `session.txt`.

Still open: someone must listen to the set over the music on a phone; the beast cries and both music loops were chosen from spectra and envelopes only; frame sync can only be checked once the game exists.

## 7. Arena surface (js/surface.js)

The four league arenas (`chao`, `mam`, `dia`, `bat`) have their own material sound, made in code: no new files. The older arenas have no entry and sound exactly as before.

- **Data:** one entry per arena in `SURFACES`: ring frequencies with strength and decay (`modes`), filter over the shared metal sounds (`eq`), how soon those are cut (`dry`, `cut`), rattle, mesh grains, the scrape of the tip (`roll`), and played gains (`vol`). The battle music is in D major, so main notes are D or A.
- **Layers:** a shared metal sound gives the attack; `sf_tap`, `sf_hit`, `sf_crit`, `sf_wall`, `sf_land`, `sf_out` give the ring of the surface. Heavy hits drop `metal_ring` there. While a top spins, `sf_roll` runs beside `spin`, under the same key.
- **Filter and ambience** are on only while `music_battle` plays, so the workshop keeps its plain metal.
- **Ambience:** `mam` simmering broth, `dia` cicadas, `bat` a far temple drum and incense crackle. None on `chao`: leaves came out as plain hiss, and ducks or voices made in code would sound fake.
- **Cost:** built when the arena loads, in steps that yield every few ms: 0.2-0.35 s in total, 2-3.4 MB per arena, one arena kept at a time.
- **Tuning:** `node tools/surface-wav.mjs <dir>` writes every sound as a wav for `audio_levels.py`.

Played level in LU against the battle music, measured through the game's own audio graph (each event alone, mean of 2-4 variants; runs differ by about 1 LU):

| Event | before / old arenas | chao | mam | dia | bat | target |
|---|---|---|---|---|---|---|
| light hit | -2.3 | +1.3 | +0.8 | +0.3 | +1.4 | 0..+4 |
| heavy hit | +3.2 | +4.2 | +3.6 | +3.1 | +4.5 | 0..+4 routine, up to +9 |
| critical hit | +5.3 | +6.2 | +5.6 | +6.3 | +9.2 | +4..+10 |
| wall | -3.4 | +0.8 | +0.8 | +0.7 | +0.7 | 0..+4 |
| landing | +1.9 | +4.0 | +3.6 | +3.7 | +4.4 | +4..+9 |
| ring-out | +4.7 | +7.7 | +7.8 | +7.7 | +9.8 | +4..+10 |
| two tops spinning | -3.7 | -3.4 | -3.6 | -3.8 | -4.0 | -6..0 |
| ambience | - | - | -10.1 | -11.4 | -10.2 | at most -6 |
