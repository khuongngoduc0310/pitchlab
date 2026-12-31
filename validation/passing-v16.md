# PitchLab 1.6 passing execution

Phase 3 produced **29.09 deliberate first-time passes per match** across 96 matches, with overall pass completion almost unchanged at 77.74%. Players chose these passes very selectively. They completed 2,742 of 2,793 attempts, or 98.17%. That rate deserves further calibration against real match data.

## Watch a pass

Open [Analysis on seed 2078](http://127.0.0.1:5226/?seed=2078&view=analysis) with the default clubs. Leave **Follow ball** on. Pause before 11 seconds and use **Shift + →** to advance to 11.07 seconds. Huijsen receives at 20.2 m/s and immediately plays a driven pass towards Tchouaméni at 19.0 m/s. The live Inspector reports 0.6 m short and 0.3 m to the right of the intended line. Each readout lasts up to three seconds.

## What changed

- The passer chooses soft, normal, driven or lofted delivery before evaluating a lane. Distance, pressure, role, directness and whether the receiver wants the ball to feet or in space influence the choice. Running targets use the selected speed and a refined meeting point at release. A high delivery needs enough flight time to reach its apex.
- Two independent samples from the player's seeded delivery stream determine errors along and across the intended line. Passing, technique, composure, body strain and pressure influence their spread. A short kick also loses speed. The reported error describes the initial delivery, even if a defender intervenes before the ball reaches its target.
- The player must already have selected a safe pass to an outfield teammate. A clean, low incoming ball, turn no greater than 72°, open lane, target within 19 m and at least 2.25 m of space at the target are among the conditions. Skill and support affect whether the player redirects. The incoming pass ends at the exact point and tick of the outgoing kick. Crosses, headers and restarts keep their own delivery rules. Offside is still checked on release.
- A reachable defender's approach speed, facing, distance relative to reach, anticipation, defending, reaction time and ball speed affect the chance of contact. The [Phase 2 control model](control-v16.md) determines whether contact gives the defender possession or deflects the ball.

## Full matches

The baseline is `9108454`, which includes the club picker and Phase 2 physics. Both builds used Real Madrid and Barcelona with their default 2026 squads and two 4-2-3-1 formations. Each build ran 48 development seeds from 2071 to 2118 and 48 separate checks from 8101 to 8148. Matches ran for 90 minutes plus stoppage time. Counts are averages per match. Rates pool attempts. The [results file](passing-v16.json) contains per-seed rows, group totals, controlled trials and a review of seed 2071.

| Measure | Development before | Development after | Check before | Check after |
| --- | ---: | ---: | ---: | ---: |
| Passes | 1,129.65 | 1,118.83 | 1,131.67 | 1,113.29 |
| Completion | 77.66% | 77.76% | 77.84% | 77.72% |
| First-time passes | 0 | 27.79 | 0 | 30.40 |
| Passes within 0.5 s, including first-time | 1.85 | 29.96 | 2.04 | 32.60 |
| Shots | 26.94 | 29.35 | 28.04 | 29.33 |
| Expected goals | 2.98 | 3.37 | 3.29 | 3.40 |
| Goals | 2.23 | 2.60 | 2.23 | 2.83 |

The quick-pass counts exclude headers and named restarts. All 2,793 same-tick ordinary passes had the first-time flag. They represent 2.82% of 98,869 ordinary passes. On seed 2071 the player chose a pass in 245 situations where the engine evaluated a possible redirect. Only 63 cleared the safety checks. Players tried 16, averaging 11.1 m, and completed 15. This helps explain the high success rate. The model may still exclude too many difficult combinations.

### How outcomes varied

| Phase 3 group | Attempts | Completed | Intercepted and controlled | Whistle during flight |
| --- | ---: | ---: | ---: | ---: |
| Under 12 m | 38,036 | 84.10% | 8.87% | 0.59% |
| 12–25 m | 42,457 | 77.29% | 10.63% | 3.19% |
| Over 25 m | 18,376 | 60.90% | 13.99% | 5.82% |
| At least 1 m short | 16,582 | 69.14% | 14.20% | 3.33% |
| Within 1 m of intended weight | 61,448 | 83.82% | 8.19% | 1.43% |
| At least 1 m long | 16,557 | 70.89% | 10.92% | 6.79% |

Distance groups use the projected point before error when available, otherwise the flight endpoint. Weight groups only include deliveries with the new error model. They overlap the distance groups. The remaining outcomes include heavy touches, deflections and 16 ordinary passes with no recorded outcome. Historical zeroes for unrecorded weight errors and interception attempts mean the older engine lacked those measurements.

- With an opponent within 3 m of the passer at release, completion was 69.00%. With more space it was 91.20%. Underhit passes were intercepted more often and overhit passes more often ended in a whistle. The groups differ in distance and pressure, so these comparisons alone cannot establish causation.
- Outfield defenders made 16,944 contacts from 22,888 interception attempts. They controlled 10,177. More than one defender can try to intercept the same pass.
- On 1,000 paired difficult 28 m deliveries, root mean square weight error was 3.33 m for ratings of 19 and 4.94 m for ratings of 11. Lateral errors were 2.61 m and 3.90 m. On the same safe 8 m return the model gave those players 60.2% and 14.6% chances of choosing a redirect.
- The movement checks from Phase 2 recorded zero immediate metre-long jumps across 73,429 eligible low receptions and zero delayed jumps or loose-ball pickup jumps. Shots increased to 29.34 per match. Scoring averaged 2.72 goals against 3.38 xG. Phase 4 covers finishing and goalkeeper calibration. These samples measure the simulator on one matchup.

## Reproduce

Run the following commands from PitchLab. To repeat the comparison on the prior build, append `--root PATH` to both metrics commands with PATH pointing to a checkout of `9108454`. Use the current measurement script for both builds.

```sh
npm test
npm run check:passing
npm run check:graphics
node validation/realism-metrics.cjs --start 2071 --count 48 --workers 6 --minutes 90
node validation/realism-metrics.cjs --start 8101 --count 48 --workers 6 --minutes 90
```

All 274 tests passed. The [new lab replay](lab-v16-passing-seed2071.json) records a 5–1 result with 30 shots. The test compares the full match with and without recording. The [previous replay](lab-v16-control-seed2071.json) is preserved. Graphics checks sampled 4,828 frames at 744 and 353 px. The browser showed the same first-time pass as the test at 11.07 seconds.

Two drills use revised starting positions. In the counter drill Stone starts at (77, 56) so he can cut out Brooks's pass and find Cruz. In the back-three drill the near forward starts at (43, 49) to screen the early pass to Hart. The separate recovery test uses (43, 46) with Regroup to observe exposed runners. The defensive header test moves Vale into the path of a floated cross in the aerial drill. Club tactics, squad data and saved setups are unchanged.
