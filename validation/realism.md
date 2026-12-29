# PitchLab 0.4 match study

This is a historical run. The links now open the installed engine. See the [0.6 role study](roles-v06.md) and [0.7 match checks](execution-v07.md) for later replays.

## Replay the reported match

[Watch seed 2071](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=8&tab=stats) or [run it at maximum speed](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats). Use **Stats → Shot map** to inspect a shot. The browser and Node runs both finished 0–0. The teams had 19 and 14 attempts, 6 and 3 on target, and 2.27 and 1.08 estimated xG. The ball was live for 59 minutes and 47 seconds. Both halves had two minutes added.

The [0.3 baseline](v03-90-minutes.json) covers seeds 2071–2082 with default tactics and variation enabled. In the original 11–2 fixture, 43 of 89 shots followed within ten seconds of winning the ball back. Seven goals came from outside the box. The away keeper aimed toward the opposite side on all 41 observed reactions. Across the 12 runs his target was mirrored on 469 of 469 reactions. The home keeper had zero such errors in 488 reactions.

## Full-match results

Numbers are per match across both teams. The ranges are the working targets from the realism plan. They apply to the default matchup's average. No rule in the simulation limits the number of attempts or goals.

| Measure | 0.3 original 12 | 0.4 same 12 | 0.4 new 188 | 0.4 all 200 | Target |
| --- | ---: | ---: | ---: | ---: | ---: |
| Shots | 100.50 | 30.33 | 29.37 | 29.43 | 23–30 |
| Goals | 14.17 | 3.42 | 3.55 | 3.54 | 2.5–3.5 |
| Shots on target | 49.00 | 11.67 | 9.83 | 9.94 | 7–11 |
| Attempts outside the area | 59.83 | 8.33 | 8.13 | 8.14 | 7–11 |
| Passes | 1,881 | 1,032 | 1,034 | 1,033 | 800–1,050 |
| Pass completion | 87.8% | 82.1% | 82.2% | 82.2% | 78–86% |
| Ball in play, minutes | 87.49 | 60.09 | 60.20 | 60.19 | 55–62 |
| Corners | 0.08 | 8.92 | 7.39 | 7.48 | 8–12 |
| Distance per outfielder, km | 22.98 | 10.55 | 10.57 | 10.57 | 9–12 |

The 200 default matches had a median of 29 shots and 3 goals. Shots ranged from 18 to 44 and goals from 0 to 9. Five finished scoreless and 13 had seven or more goals. The original seed now produces one of those five goalless draws. The shot conversion rate was 11.81% excluding goals from other contacts. Estimated xG averaged 3.29.

Mean scoring was 0.04 goals above the target band. Corners fell 0.52 below it. An aggregate match average cannot establish that individual shots have the correct probability. For example, 2.82% of shots outside the penalty area went in.

## Tactical comparisons

Both teams received the same style changes for these 50-match groups. High wins count recoveries in the attacking third. Each style changes several settings together.

| Style | Shots | Outside the box | Goals | Mean pass length | High wins | Live minutes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Patient build-up | 24.96 | 2.24 | 3.64 | 14.02 m | 8.78 | 60.65 |
| Direct, shoot on sight | 39.90 | 15.50 | 3.96 | 20.41 m | 9.12 | 55.36 |
| High press | 31.80 | 8.66 | 3.90 | 18.41 m | 16.08 | 55.05 |
| Low block | 25.76 | 5.56 | 3.66 | 19.70 m | 5.30 | 66.64 |

The first low-block run averaged 41.92 shots. The engagement setting and defensive-line slider both pushed the back line deeper. Separating those effects lets the midfield compress the block, and attackers can switch play against a crowded area. A high press now needs a supporting player or a pressing trigger beyond midfield. The keeper and passers can also look for an outlet beyond the press. The direct setup still produces a high volume of attempts. Low blocks allow unusually long spells of uninterrupted play.

The final study replaces the first direct, high-press and low-block trials with all 150 reruns on the same seeds. The changes affected those settings only. One match from each of the six other groups was replayed as a check and matched every stored metric. The tactical trials informed tuning, so their results are exploratory.

## Team balance

Northbridge won 139 of 200 default games. On the 50 seeds used for the paired comparison, Northbridge averaged 17.68 shots to Eastport's 11.72. With team tactics exchanged, Northbridge averaged 11.64 and Eastport 18.18. The team using the initial Northbridge setup won 31 of the first 50 and 38 of the swapped 50. This suggests a strong tactical advantage in this matchup. It does not rule out smaller side or roster effects.

The attribute experiments also changed results. Improving Northbridge produced 49 wins and one draw in 50 matches. Improving Eastport produced 34 wins, six draws and ten losses. That is a large response to a three-point uplift across several skills. The magnitude remains unvalidated.

## What changed

- The carrier compares passing, shooting, waiting, shielding and carrying. Shooting value uses distance, angle, pressure, the keeper's position and nine sampled paths between the posts. A clear pass to a player in scoring range can beat a speculative shot. If the lane closes before the kick, the carrier can reconsider.
- Estimated xG describes the opportunity at release. It can differ from the earlier estimate shown in the decision history. Execution uses the shooter's finishing, pressure, fatigue and a seeded placement error. Keeper movement and shot contact use pitch coordinates on both sides. The keeper gets a single save opportunity as the ball passes his depth. Blocks, parries and rebounds leave the ball available for another contest.
- Defenders delay against closely controlled touches and take more risks when the ball gets away from the carrier. Centre-backs protect the goal on wide attacks. A late collision can result in a foul even without a committed tackle.
- Players adjust running intensity for the job and distance. Restarts use different delays, with some urgency for teams trailing late. Players reposition during the break. The 90-minute mode adds time per half. These choices affect the number of attacks without enforcing shot or goal quotas.

## Study design

Use `npm test` for the deterministic scenarios and `npm run study` to regenerate [500 full matches](realism-samples.json) and [50 swapped setups](swapped-samples.json). The simulations use the same 30 Hz engine as the viewer, with variation enabled. Worker threads distribute independent matches. Each worker checks player coordinates, shot records, saves and pass totals for consistency.

- The first 12 runs use the original seeds. The next 188 use seeds 2083–2270 with the same default teams. The new seeds provide the main check on how well these settings generalize. The 0.3 outside-box count used the player position. Version 0.4 uses the ball at release. Shots very near a line can change category.
- The 300 experiments share 50 seeds from 5000 through 5049. Both teams play a patient, direct, high-press or low-block style in four groups. The other two groups add three points, up to 20, to selected attributes on just one side. See [the runner](../realism.js) for the exact settings.
- In 50 more fixtures, the teams exchange default tactics and formations on seeds 2083–2132. Players and team-specific random streams stay on their original sides. This checks whether any advantage follows a tactical setup. The mirrored keeper scenarios in [the tests](../realism.test.js) isolate the geometry separately.

Possession time includes ball travel and loose balls. Pass counts include crosses and passes used for restarts. Goals from other contacts can appear on the scoreboard without a corresponding shot. Distance is the mean for the 20 outfield players. All results describe a fictional matchup. The chance model has no event-level training data.
