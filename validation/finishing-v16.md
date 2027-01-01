# PitchLab 1.6 · Phase 4 finishing

[Open the short match](http://127.0.0.1:5226/?seed=2074&minutes=10&speed=max&map=shots) and select **00:20 Bellingham Goal**. His first-time drive travels at 24.0 m/s. At release he is moving at 1.2 m/s and turned 23° from goal. The shot map shows 73% strike quality and 0.37 xG. The first describes how well he can hit the ball. The second estimates the chance before the ball travels.

## What the engine does

- A clean low pass can become a first-time shot on the reception tick. The player must choose to shoot, have a clear enough lane and be able to redirect the ball. A difficult turn, heavy ball or stretched touch requires time to settle. The incoming pass ends where the shot begins, preserving pass credit and ball height.
- A defender closing the lane matters less if an immediate shot is available. At release, the engine checks body shape and the striking foot again. It weighs the nine lanes across goal, then adjusts aim for contact quality. Technique, pressure, range, angle, sight of goal and keeper depth influence the choice to drive or lift the ball. Each player has a seeded finishing stream for pace and independent horizontal and vertical errors.
- A short finish uses a shorter swing. At distance, a balanced shooter can add power. On headers, incoming speed and the quality of contact influence pace and how closely the player follows the chosen lane.
- The keeper reads a first-time shot 40 ms later. A low ball costs reach unless the keeper is spreading at close range. The engine measures time and height at the instant the shot crosses the keeper's position within a tick. Blocks, parries, rebounds and woodwork remain live.
- The xG formula stays fixed. The shot log stores the factors at release and adds `strike` and `firstTime` for open-play foot shots. Changing the recorded xG after release leaves the trajectory and result unchanged. Penalties and direct restarts keep their own kicking rules. The model has no lateral curve or spin-driven dip.

## Match comparison

The [data and per-seed rows](finishing-v16.json) cover Real Madrid and Barcelona with the default squads and tactics, 90 minutes plus stoppage time. The same 96 seeds compare [Phase 3](passing-v16.md) at `ae1312b` to Phase 4. The two builds can diverge after a single shot, so pairing is by seed. Seeds 10101–10148 were reserved for an independent check of the final settings.

The working targets are 2.5–3.5 scoreboard goals per match and an absolute difference of at most 0.50 between average shot goals and average xG. The latter is a chosen tolerance for this study. The gap below is shot goals minus xG per match. It excludes own goals and other goals without a credited scoring shot. Save rate is saves divided by saves plus shot goals. These are simulation checks against PitchLab’s heuristic xG model. They do not establish real-world calibration.

| Build and seeds | Shots/match | Goals/match | Shot goals/match | xG/match | Gap | Save rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Phase 3 · 2071–2118 | 29.35 | 2.60 | 2.48 | 3.37 | -0.89 | 78.0% |
| Phase 3 · 8101–8148 | 29.33 | 2.83 | 2.75 | 3.40 | -0.65 | 75.4% |
| Phase 3 · both | 29.34 | 2.72 | 2.61 | 3.38 | -0.77 | 76.7% |
| Phase 4 · 2071–2118 | 30.96 | 3.56 | 3.40 | 3.61 | -0.22 | 77.0% |
| Phase 4 · 8101–8148 | 30.42 | 3.10 | 2.92 | 3.53 | -0.61 | 78.2% |
| Phase 4 · both | 30.69 | 3.33 | 3.16 | 3.57 | -0.42 | 77.6% |
| Phase 4 · 10101–10148 | 29.63 | 3.23 | 3.17 | 3.53 | -0.36 | 75.8% |

## Where goals came from

Each entry shows **shots / goals / xG**. Headers, inside and outside foot shots and penalties partition the attempts. The last four rows overlap. Running means over 3 m/s on an open-play foot shot. Phase 3 did not record strike style or first-time finishes.

| Attempt | Phase 3 · 96 | Phase 4 · 96 | Phase 4 · 48 new |
| --- | ---: | ---: | ---: |
| All shots | 2817 / 251 / 324.95 | 2946 / 303 / 342.84 | 1422 / 152 / 169.28 |
| Headers | 191 / 19 / 18.23 | 186 / 14 / 17.76 | 107 / 6 / 10.62 |
| Foot inside box | 1707 / 194 / 248.93 | 1723 / 226 / 263.41 | 841 / 114 / 128.87 |
| Foot outside box | 901 / 23 / 44.12 | 1024 / 51 / 51.80 | 466 / 26 / 23.71 |
| Penalties | 18 / 15 / 13.68 | 13 / 12 / 9.88 | 8 / 6 / 6.08 |
| Running | 1535 / 108 / 195.23 | 1602 / 125 / 204.59 | 748 / 70 / 98.49 |
| First time | — | 56 / 19 / 17.52 | 33 / 7 / 9.22 |
| Driven | — | 1894 / 208 / 230.81 | 895 / 100 / 112.31 |
| Lifted | — | 627 / 59 / 80.57 | 322 / 33 / 38.51 |

## Reading the results

Both targets were met in the pooled development sample and in the independent 48 matches. Individual development batches varied. Seeds 2071–2118 averaged 3.56 goals, 0.06 above the target range. Seeds 8101–8148 fell 0.61 shot goals per match short of xG, missing the tolerance by 0.11. The seed 2071 rerun produced identical full-match metrics.

- The scoreboard shows 320 goals in the paired Phase 4 matches. Of those, 303 came from credited shots, seven were own goals and ten had no corresponding scoring shot. The new sample has 152 shot goals, one own goal and two other goals. All logged attempts resolved.
- Outside-box foot shots moved from 23 goals against 44.12 xG to 51 against 51.80 xG. Inside-box foot shots still fell short by 37.41 goals. The running subset shows the largest shortfall, with 125 goals against 204.59 xG. This suggests checking how much the xG estimate accounts for movement alongside the physical penalty for running. The overlapping groups cannot be added together.
- Headers converted at 7.5% in the paired matches and 5.6% on fresh seeds. Across all 144 matches they produced 20 goals against 28.38 xG. The Phase 3 header sample was closer to expectation. First-time shots produced 26 goals against 26.74 xG across the same 144 matches.
- An earlier version of the lifted shot averaged 3.81 scoreboard goals on seeds 8101–8148. A separate check on 9101–9148 averaged 3.25. The last revision reduced short-range power and allowed more wind-up from distance. Neither earlier result is included in the final samples. The settings were left unchanged after the 10101–10148 check.

## Controlled checks

At 15 m, with the same lane and keeper, the nominal pace and error scale change as follows. The error scale multiplies the seeded lateral sample. It is measured in metres at the goal line.

| Contact | Quality | Pace (m/s) | Error scale (m) |
| --- | ---: | ---: | ---: |
| Settled | 90% | 26.99 | 5.26 |
| Running at 7 m/s | 79% | 25.93 | 6.06 |
| First time | 81% | 26.11 | 5.92 |
| Weak foot | 83% | 26.31 | 5.77 |
| Turned 120° | 74% | 25.45 | 6.41 |

Moving the keeper forward changes the controlled attempt from driven to lifted. With the keeper deep, moving the shooter from 8 m to 22 m raises nominal pace from 24.89 to 30.22 m/s and widens the lateral error scale from 3.80 to 6.93 m.

## Reproduce

```sh
npm test
npm run check:graphics
npm run check:strike
node validation/realism-metrics.cjs --start 2071 --count 48 --minutes 90 --workers 3
```

Repeat with starts 8101 and 10101. For the baseline, use the same diagnostics script with `--root` pointing to a checkout of `ae1312b` for the first two batches. The JSON stores group totals, controlled trials and per-match arrays in the order given by `columns`.

All 289 tests passed. The graphics check covered 5,144 frames at each of 744 and 353 pixels. The full lab fixture now uses [Phase 4 seed 2071](lab-v16-strike-seed2071.json). The [Phase 3 fixture](lab-v16-passing-seed2071.json) is retained for comparison. The turnover test uses seeds 2078 and 2079 so the centre-back is available to cover the exposed side at the first handover. It checks the original flank assignments and every released runner's recovery.
