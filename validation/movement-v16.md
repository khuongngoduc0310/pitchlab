# PitchLab 1.6 movement study

## Design

Phase 0 freezes the club fixture at `81ec891`. Both clubs use their 2026 squads and 4-2-3-1 tactics. The [baseline](movement-v16-before.json) records 48 development matches on seeds 2071–2118 and 48 separate checks on 8101–8148. Each match lasts 90 minutes plus simulated stoppage time. The files include totals, pooled rates, both teams and one row per seed. The trial on an empty pitch uses fixed attributes and targets. These are simulation comparisons. They do not establish a real-world target for turning or scoring.

Run from the project folder with Node. Use `--root PATH` to measure a separate checkout with the same scripts. Worker count changes scheduling only. Set `--count 1` to inspect a single seed.

```sh
npm run check:movement
node validation/realism-metrics.cjs --start 2071 --count 48 --workers 7 --minutes 90
node validation/realism-metrics.cjs --start 8101 --count 48 --workers 7 --minutes 90
```

- A sustained backwards sprint requires an outfield player moving over 5 m/s while the torso faces more than 120° away for ten consecutive live ticks. Each streak counts once. A change of ownership status or a stoppage resets it. Separate counts track the carrier and everyone off the ball.
- Distances integrate outfield speed during live play. Sprint seconds sum across players. The isolated turn time ends when speed along the requested direction reaches 80% of the starting sprint. The sideways offset when travel first comes within 15° of the requested direction describes the corner. The jockey trial measures speed after 0.4 s.
- Running releases exceed 3 m/s. Ordinary passes exclude headers and named restarts. Open-play foot shots exclude headers, penalties and named restarts. Decision and release angles use the intended shot target and torso. Setup starts when a player chooses an action. Waiting time starts when the player receives the ball. Quick passes take less than 0.5 s from receipt. Same-tick passes are a subset. An offside whistle before flight creates no pass.
- Pressure means an opponent within 3 m at release for passes and at contact for first touches. A fast arrival exceeds 16 m/s horizontally. Contact losses count loose heavy touches divided by those plus controlled low teammate passes in each group. These exclude keepers, immediate redirects, named restarts, aerial flights and heights at or above 0.35 m. A snap is a ball displacement of at least 1 m during a successful reception.
- Interceptions here require direct control by an opponent. Deflections remain separate. Outside-box and headed shot groups can overlap. Save fraction uses saves divided by saves plus goals. Rates with empty denominators return zero. Check the counts before interpreting them.
- Match physics and the clock retain their match-wide random streams. Existing decisions and dribble touches retain separate streams per player. Reception, delivery and finishing have independent seeded streams reserved for future work. Movement draws no random numbers. The diagnostic observer reads the simulation and reconciles its pass counts with both teams' match statistics.

## Phase 0 observations

On development seeds the original build averaged 52.8 sustained backwards sprints per match, 52.6 of them off the ball. Only 1.0% of ordinary passes left the player above 3 m/s. On seed 2071 there were 54 sustained backwards sprints and 438 of 803 eligible receptions displaced the ball at least 1 m. The latter is a baseline for later first-touch work.

## Phase 1 results

The [new measurements](movement-v16-after.json) cover the same seeds. Counts and distances below are averages per match. Percentages pool individual attempts within each sample.

| Measure | Development before | Development after | Holdout before | Holdout after |
| --- | ---: | ---: | ---: | ---: |
| Sustained backwards sprints | 52.79 | 0 | 52.04 | 0 |
| Ordinary passes released above 3 m/s | 1.01% | 15.52% | 0.95% | 15.81% |
| Open-play foot shots released above 3 m/s | 10.24% | 62.23% | 8.83% | 62.59% |
| Mean outfield speed, m/s | 2.75 | 2.67 | 2.77 | 2.68 |
| Outfield distance in live play, both teams, km | 190.60 | 182.46 | 189.35 | 180.60 |
| Time above 5 m/s | 10.24% | 10.19% | 10.48% | 10.19% |
| Passes | 1,148.2 | 1,108.1 | 1,128.1 | 1,082.3 |
| Completion | 77.00% | 74.07% | 76.45% | 74.02% |
| Completion under pressure | 69.17% | 64.38% | 68.70% | 64.62% |
| Completion without pressure | 89.86% | 88.42% | 89.08% | 88.28% |
| Shots | 25.00 | 27.04 | 26.35 | 26.71 |
| xG | 2.78 | 3.11 | 2.93 | 3.15 |
| Goals | 1.81 | 2.33 | 2.08 | 2.71 |
| Low receptions moving the ball at least 1 m | 54.92% | 54.09% | 55.21% | 54.15% |

At seed 2071 the club match went from 2–1 to 4–0, from 27 to 33 shots, and from 8 of 1,074 to 168 of 1,001 ordinary passes on the run. The same initial seed follows a different sequence once players reach different positions. Use the paired samples to judge the change.

### What the motion tests show

| Fixed trial | Before | After |
| --- | ---: | ---: |
| 90° turn from 7.93 m/s | 1.33 s | 1.73 s |
| 90° turn offset at alignment | 4.81 m | 5.94 m |
| 180° sprint reversal | 1.97 s | 2.10 s |
| Forward, lateral and backward jockey speed at 0.4 s, m/s | 2.42 / 2.42 / 2.42 | 2.41 / 1.54 / 1.06 |
| Largest torso turn while passing a nearby ball | 124.7° | 17.2° |

The player rounds a 90° turn and plants on a direct reversal. Body rotation is limited by agility, balance, energy and speed. The head can turn up to about 85° either way. Scan direction affects which passing lanes the player sees. Body orientation still determines the foot and setup. Existing control waits, turn costs and the time needed to brake can overlap. A standing player stays still when selecting a distant teammate. Kickoff and restart takers face their target and stay on the mark. Keepers retain their separate movement and reaction model.

In the fixed 6 m/s passing test the aligned player released after 0.24 s at about 5.49 m/s. Turning back took 0.88 s and the player came to a stop. These are scheduled delays, rounded to the next simulation tick during play.

### What remains open

Across the 96 matches, completion fell from 76.7% to 74.0%. The larger drop came under pressure. Total outfield distance fell about 4.4% while sprint time changed little. Running foot shots rose to 62.4%. These need review in play before tuning contact quality. Both samples still had zero same-tick ordinary passes, and roughly 54% of eligible receptions still moved the ball by at least a metre. First touch, pass weight, shooting dispersion, xG and keeper calibration were left for their own phases. No goal or pass quotas were applied.

### Repeatability and compatibility

- The [lab replay for seed 2071](lab-v16-seed2071.json) replaces the v1.1 numbers in the current regression test. The original [historical record](cover-v11-samples.json) remains intact. All fixtures share the same movement code. The analytics test compares a full 90 minutes with and without recording and accounts for each player’s live time after a dismissal.
- In the counter drill Vale starts at (91, 29) so Mori can intercept the cutback and find Cruz. The second-ball test reuses the former start at (89, 28) for the headed clearance. Separate tests compare the same turnover with and without a counterpress, and wait for a delayed booking at a stoppage. The club squads, tactics and saved settings are unchanged.
- A local Node 26 timing check used five 600-second samples with analytics enabled per build, after a 300-second warmup. Median engine time was 44 µs per tick before and 42 µs after. Run times overlapped. This measures simulation cost only.
- The graphics check verified player positions at 744 and 353 px over 5,041 sampled frames. Manual browser checks covered selecting an off-ball player, frame stepping, hiding the markers in Watch and reading the Inspector at a 390 px viewport. Gaze and movement markers are live analysis aids. The rolling replay keeps its original data format.
