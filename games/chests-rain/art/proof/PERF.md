# Frame time, Xiaomi 17T profile

Measured by `node test/browser/art-perf.mjs` (2026-11-28): headless Chromium, 1378 x 634 CSS px, DPR 2, touch, SwiftShader (software GL on the Linux box's CPU), funded stage-1 run with heroes placed, 8 s per config.

| config | render scale | backbuffer | frames in 8 s | Host.frame CPU median / p95 (ms) | frame interval median / p95 (ms) | ids from atlas | errors |
|---|---|---|---|---|---|---|---|
| before: drop 7 build 20261127a (no art hooks) | 1 | 640x360 | 96 | 7.6 / 12.9 | 83.3 / 100.0 | - | 0 |
| code art (no atlases) | 1 | 640x360 | 94 | 7.0 / 10.0 | 83.3 / 166.7 | 0 | 0 |
| test atlases, scale 1 | 1 | 640x360 | 97 | 6.5 / 10.6 | 83.3 / 166.7 | 77 | 0 |
| test atlases, scale 4, RS pinned to 4 | 4 | 2560x1440 | 7 | 13.8 / 26.9 | 1099.9 / 1116.7 | 68 | 0 |
| test atlases, scale 4, RS pinned to 1 | 1 | 640x360 | 96 | 7.2 / 12.2 | 83.3 / 150.0 | 67 | 0 |
| test atlases, scale 4, adaptive RS | 1 | 640x360 | 97 | 7.2 / 10.4 | 83.3 / 166.6 | 67 | 0 |

The "before" row is the drop 7 package measured with the same script and profile; the hooks add no measurable CPU time without art (run-to-run spread of the CPU median is about 1 ms).

Reading: the CPU column is the game's own work per frame (update + building draw batches; atlas frames add no CPU work beyond the code drawing they replace). The interval column includes rendering, which here runs in software: render scale 4 shades 16x the pixels of render scale 1, so on SwiftShader it is much slower. On the phone's GPU the same fill is 2560 x 1440 per pass (about the screen's own resolution); it has not been measured on the real device.
