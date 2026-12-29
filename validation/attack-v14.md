# PitchLab 1.4 · Attacking movement

[Watch the first open run](http://127.0.0.1:5226/?runs=next) · [Full results](attack-v14.json) · [Study script](attack-study.cjs)

**The clearest gain was how teammates shared the box.** In 48 of 72 paired matches the attackers occupied different parts of the box more often during wide play. The number of passes received inside the box rose in 46 pairs. The two strikers' combined final-third receptions increased in 31 pairs, so there is little evidence for a consistent improvement on that measure.

## What changed

- **Stage 22** builds a shared picture of the ball, likely next carrier, defensive line, gaps, pressure, existing jobs and cover. Eligible players propose routes. A player can check short, change direction if the marker follows, move across the defender's blind side, run diagonally or threaten behind. Players prepare, signal, accelerate and commit. A closed opportunity can trigger an abort and recovery. Existing duties such as cover, holding position and paired rotations take priority.
- **Stage 23** estimates whether the passer sees the actual movement. The passer weighs body angle, pressure, a reachable meeting point and defenders' arrival times along the path. A short wait, another pass or a carry can win. Before the last 0.13 seconds of the kick the passer can reconsider a route. A wind-up can trigger a sprint. The offside check uses the ball and second-last opponent at release, the halfway line and PitchLab's existing 0.34 m tolerance.
- **Stage 24** proposes a return run or a third player's run during the first ground pass. Completion requires the intended player to control the second pass. During wide attacks, eligible players compete for the near post, centre, far post, cutback and box edge. The planner checks likely paths, onside waiting positions and destinations. It can leave a zone empty. The far winger favours the far post.

The movement layer runs in club matches. The original lab fixture and teaching scenarios keep their earlier movement. There are no changes to shooting, goalkeeping or disciplinary calibration. Deliberate coordinated decoys are outside this version.

## Full-match comparison

Both teams combined. Values are means per 90-minute fixture including stoppage time, except for rates and xG per shot. The fixture is Real Madrid 4-2-3-1 against Barcelona 4-3-3. Every pair starts with the same seed, squads and instructions. Different actions change the subsequent match.

| Measure | v1.3 | v1.4 |
| --- | ---: | ---: |
| Completed through balls | 34.85 | 40.56 |
| All final-third receptions | 71.29 | 70.51 |
| All receptions inside the box | 8.39 | 9.51 |
| Strikers' final-third receptions | 9.14 | 9.31 |
| Strikers' receptions inside the box | 2.31 | 2.47 |
| Mbappé's receptions anywhere | 10.65 | 11.74 |
| Lewandowski's receptions anywhere | 23.50 | 22.07 |
| Wide play with at least two box zones occupied | 19.57% | 22.13% |
| Wide play with two attackers less than 4 m apart in the box | 1.43% | 1.13% |
| Mean off-ball attackers in the box during wide play | 0.666 | 0.661 |
| Persistent attacking proximity outside the box, pair-seconds per 100 s | 0.768 | 0.829 |
| Passing triangles available in settled possession | 47.51% | 48.11% |
| Advanced play with fewer than two outfield players covering | 0.14% | 0.17% |
| Shots within 10 s of a regain | 2.94 | 2.76 |
| Offside whistles | 0.28 | 0.29 |
| Shots | 22.78 | 23.17 |
| Model xG per shot | 0.124 | 0.131 |
| Model xG | 2.83 | 3.02 |
| Goals | 1.63 | 1.78 |

The average number in the box stayed similar. Players spread across it more often. Outside the box, persistent proximity increased slightly. Total final-third receptions fell a little and the two strikers did not benefit equally. Offside remains rare. Goals fell short of model xG in both versions. These results describe this simulation and fixture. They do not establish real-world calibration.

## Separate checks for each stage

The first 48 seeds were run at every stage. Each column includes all earlier stages.

| Measure | v1.3 | 22 | 23 | 24 |
| --- | ---: | ---: | ---: | ---: |
| Completed through balls | 34.48 | 35.04 | 38.94 | 40.73 |
| Box receptions | 8.52 | 8.69 | 9.31 | 9.13 |
| Strikers' final-third receptions | 9.04 | 9.88 | 9.67 | 9.44 |
| Two occupied box zones | 19.57% | 18.65% | 19.26% | 21.25% |
| Close pairs in the box | 1.40% | 1.32% | 1.24% | 1.18% |
| Shots | 22.77 | 22.56 | 22.65 | 23.48 |
| Model xG | 2.84 | 2.79 | 3.07 | 3.02 |

Stage 23 had the most box receptions on these seeds. Stage 24 had the best distribution across zones, with a small trade-off in box receptions. The extra through balls partly reflect an expanded pass classification for recognised runs into space. Reception coordinates and box occupancy use the same definitions in all builds.

Across all 72 v1.4 games, passers sent 43.79 passes per match to recognised runs and the intended runner controlled 31.94. Completed combinations averaged 7.31 third-man moves and 1.90 one-twos. The model recorded 577.40 signals and 396.68 aborted runs per match. Signals include short movements that never become full sprints. A passer might see a blocked run, or see a run and choose a different action. The review retains the latest 64 events and cumulative match totals.

## Measurement and reproduction

- Seeds 2071–2094 and 15001–15024 were used for stage comparisons. The additional 28301–28312 batch was inspected during tuning. Only 43101–43112 was held out until the final version. In that last group, box receptions rose from 7.58 to 10.17, two-zone occupation rose from 19.62% to 23.13% and striker final-third receptions fell from 9.33 to 9.08. This small batch cannot establish a general effect.
- [The movement monitor](attack-metrics.cjs) counts successful pass endpoints, including passes starting in the same area. A box reception can therefore be a short pass between two players already in the box. The final third starts at 70 m on the attacking axis. The penalty area starts at 88.5 m and extends 20.16 m to either side of centre.
- Every half second, the monitor checks open play with the ball beyond 72 m and over 14 m from the centre axis. It excludes dead balls, restart setups, loose balls, shots and high flights. It counts off-ball outfield players inside the box and uses a 6 m central strip to separate left, centre and right. Rates use eligible samples as their denominator. The [existing spacing study](spacing-v13.md) separately counts persistent pairs outside the boxes in settled play.
- The comparison used the frozen v1.3 project as its baseline. The current engine with `attack=0` reproduced the complete recorded baseline row at seed 2071. The study validates seed alignment, match completion and agreement between reception maps and pass records.
- From the PitchLab folder, run `npm test` for the suites or `npm run check:attack` for a 24-match sample. `npm run --silent study:attack` prints the 240-game study as JSON. The stored report contains the four paired batches, pooled values, counts of improved seeds and the 48-seed stage summaries. All study scripts leave the stored report untouched.
