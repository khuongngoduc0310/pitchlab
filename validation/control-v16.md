# PitchLab 1.6 first touch and ball control

Phase 2 keeps the ball at the point of contact and lets the player settle it over several ticks. In 96 club matches the engine recorded **zero immediate jumps of a metre or more in 73,975 low receptions**. The same check on the [phase 1 build](movement-v16.md) found 36,618 jumps in 67,662 receptions.

[Open the counter drill](http://127.0.0.1:5226/?scenario=outlet&seed=2071) and step to 8.70 seconds with **→**. Use **Shift + →** to watch Eastport #7 Cruz control the pass. At 9.00 seconds, **Inspector → Movement** shows a clean ground reception at 22.0 m/s and 0.2 seconds to settle. The readout stays visible for up to three seconds of live play. Settling time measures bringing the ball to the foot. Scanning, choosing an action, adjusting stride and releasing the ball take their own time.

## What changes in play

- The engine estimates difficulty using the ball's horizontal speed, height and approach relative to the receiver's chest, the receiver's reach, speed, movement with the ball and fatigue, nearby opposition, crosses and aerial contests. Pressure increases from zero at 4 m to full at 0.75 m. First touch, technique and composure contribute 50%, 30% and 20% of the skill adjustment.
- A clean reception brings the ball under control quickly. A stretched reception leaves the ball exposed longer and adds a temporary penalty to the next pass or shot. The player can decide what to do while settling. The engine waits until control is complete before releasing the ball. Choosing a shot no longer caps the wait at 0.46 seconds.
- A heavy touch knocks the ball roughly 1.45–2.93 m ahead if uninterrupted. A deflection can go out of play. A defender can cut out a pass without winning possession. A loose ball stays live and the pass map waits for recovery or a stoppage before assigning a loss. A recovery settles at its own contact point without another pass or skill roll.
- Winning an aerial contest allows a choice between cushioning and redirecting the ball. The player considers control risk before choosing. A cushion uses one reception draw. A directed header uses the existing heading check. Keeper claims use their existing handling model.
- A severe dribbling error can release the ball on a moving stride. This reuses the stride's random draw. A first step, a shielding touch and keeper touches cannot trigger this error. Each player's receptions use their existing seeded reception stream. A replay with the same version, settings and seed reproduces the same play.

## Controlled trials

Each row uses the same 1,000 draws. The slow pass travels at 3 m/s to an unmarked, stationary receiver facing the source. The difficult delivery is a 19 m/s cross with a defender 1.4 m away, the receiver moving at 6 m/s and the chest side-on. The three skill ratings move together. Delay averages only the clean and stretched outcomes.

| Delivery and skill out of 20 | Clean | Stretched | Heavy | Deflected | Mean time to settle |
| --- | ---: | ---: | ---: | ---: | ---: |
| Slow, 5 | 980 | 17 | 3 | 0 | 0.147 s |
| Difficult, 11 | 728 | 229 | 34 | 9 | 0.283 s |
| Difficult, 19 | 862 | 118 | 17 | 3 | 0.216 s |

The [recorded results](control-v16.json) include the other trials, sample totals, pooled rates, team totals, timings and one row per seed. The percentages describe this model and these fixtures. No tracking data was used to fit them.

## Match comparison

Both builds use the same 2026 Real Madrid and Barcelona squads and 4-2-3-1 tactics. Each build played 48 development matches on seeds 2071–2118 and another 48 on 8101–8148. Each match ran for 90 minutes plus stoppage time. The baseline is `2fff616`. Rates pool attempts within a sample. Counts below are per match.

| Measure | Development before | Development after | Check before | Check after |
| --- | ---: | ---: | ---: | ---: |
| Pass attempts | 1,108.06 | 1,129.65 | 1,082.29 | 1,131.67 |
| Pass completion | 74.07% | 77.66% | 74.02% | 77.84% |
| Completion under pressure at release | 64.38% | 68.81% | 64.62% | 69.07% |
| Ordinary passes released within 0.5 s | 6.06 | 1.85 | 5.77 | 2.04 |
| Dribbles breaking loose | 0 | 3.50 | 0 | 3.25 |
| Shots | 27.04 | 26.94 | 26.71 | 28.04 |
| Expected goals | 3.11 | 2.98 | 3.15 | 3.29 |
| Goals | 2.33 | 2.23 | 2.71 | 2.23 |

The new model resolved 82,930 teammate receptions through the ground path. Of those, 73,862 were clean, 7,694 stretched, 1,040 heavy and 334 deflected. The 1,362 high-ball cushions took 0.424 s on average when controlled, compared with 0.210 s for ground control. Of 18,418 ground interventions by opponents, 7,393 resulted in a deflection. The previous build did not classify all four outcomes.

| Ball movement check across 96 matches | Before | After |
| --- | ---: | ---: |
| At least 1 m immediately on a low reception | 36,618 / 67,662 | 0 / 73,975 |
| At least 1 m immediately on an outfield loose-ball pickup | 3,701 / 13,288 | 0 / 10,919 |
| More than 1 m in a later update within 0.4 s of pass control | 656 / 87,778 | 0 / 95,159 |

The immediate check compares horizontal ball position just before and after the engine awards control. Low receptions are completed teammate passes to outfield players below 0.35 m, excluding aerial deliveries, restarts and immediate redirects. The later check watches a broader group including interceptions and goalkeeper receptions. It counts at most one jump per reception, stops at the next possession and excludes immediate redirects. The three rows overlap and should be read separately.

### Tradeoffs to revisit

- The diagnostics mark pressure within 3 m and fast arrivals above 16 m/s. A fast, pressured low contact left the ball loose 2.36% of the time, compared with 1.14% on slower open contacts. Fast, pressured failures previously reached 5.35%. Stretched touches now preserve possession more often. Pass completion rose from 74.04% to 77.75% overall.
- Ordinary passes exclude headed passes and named restarts. Releases in under half a second fell from 5.92 to 1.95 per match. Neither build recorded a same-tick ordinary pass. Phase 3 should test deliberate first-time passing and pass weight.
- Scoring fell from 2.52 to 2.23 goals per match while xG stayed near 3.13. The same seeds diverge after decisions change, so this comparison cannot isolate a single cause. Finishing and keeper calibration remain separate work.

## Reproduction and regression checks

Run from PitchLab. To measure the baseline, append `--root PATH` to each metrics command with PATH pointing to a checkout of `2fff616`. Keep the measurement script from phase 2 for both runs.

```sh
npm test
npm run check:touch
npm run check:graphics
node validation/realism-metrics.cjs --start 2071 --count 48 --workers 5 --minutes 90
node validation/realism-metrics.cjs --start 8101 --count 48 --workers 5 --minutes 90
```

- The suite passed 258 tests. The [phase 2 lab replay](lab-v16-control-seed2071.json) records a 3–0 result and 31 shots. The test compares the same full match with and without analytics. The [phase 1 replay](lab-v16-seed2071.json) remains historical. The separate 90-minute club run on seed 2071 reproduced the saved metrics exactly.
- The counter drill starts Vale at (89, 28) and Stone at (78, 57) so that Moss can find Cruz after the interception. Moving Stone to (75, 44) restores the early cross and headed clearance. The club fixture and saved tactic format are unchanged.
- The graphics check sampled 5,090 frames at 744 and 353 px. Browser checks covered the selected player's readout, expiry and repeatability, including a 390 px viewport.
- A local Node 26 timing check alternated builds on six five-minute matches with analytics off after a five-minute warmup per build. Median time per engine tick was 77.8 µs before and 81.4 µs after. Samples overlapped. This excludes rendering.
