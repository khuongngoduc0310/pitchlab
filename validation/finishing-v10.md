# PitchLab 1.0 · Aerial defending and finishing

These results describe version 1.0. The live links and replay commands use the current engine. See the [1.1 report](rotations-v11.md) for current checks and results.

On the 48 default fixtures used for [version 0.9](pieces-v09.md), shots fell from **32.46 to 26.27** per game and goals fell from **4.31 to 3.29**. The next 48 seeds averaged **26.94 shots and 2.71 goals**. Neither statistic is capped. The biggest unresolved issue is the gap between estimated chance quality and goals scored, particularly on headers.

## Watch the decisions

Use the [scene guide](../README.md) for the controls. Each example starts at seed 2071. Select **Targets** and advance with the right arrow. Select a player to read the decision in the Inspector.

### 13 · Defending a cross

In [Second ball](http://127.0.0.1:5226/?scenario=outlet), Vale challenges, Fox covers goal side and Laurent picks up the clearance. **Stats → High balls → First contacts** records the winner and the next recovery.

- [The planner](../finishing.js) samples the descending flight at the simulation step. Near goal it looks for the first playable height and position for each runner. The estimate uses current movement, response time, acceleration, pace, fatigue and reach.
- One defender attacks the flight. Marking, anticipation, time to intercept and an existing assignment count toward selection. A nearby teammate can cover behind the challenge. If the keeper comes out, the marker moves aside to protect the route.
- [The match engine](../engine.js) checks actual positions and height again on each step. The best reachable challenger on each side can contest the ball. A defender with time can direct a header toward support. A stretching defender near goal can steer the ball outside the post. A punch or a clearance leaves a live second ball.

### 14 · Goalkeeper decisions

In [Catch or punch](http://127.0.0.1:5226/?scenario=punch), Dale punches the corner with Handling 3. With Handling 15 he catches the same delivery. This comparison was also checked by changing the attribute in the browser.

The keeper checks the earliest point an attacker could meet the ball, the route through traffic, time to get there, reach and cover. The planning distance limits are 5.7 m for a Line keeper, 8.6 m for a Goalkeeper and 10.5 m for a Sweeper keeper. These are model choices. Handling and the risk at the planned contact help decide between catching and punching.

**Stats → High balls → Keeper decisions** separates intention from outcome. Calling for a ball does not reserve it. Both the keeper and the airborne ball must be in the keeper’s penalty area for a claim. A planned catch can become a punch. A keeper who stayed back can still meet a ball within reach.

### 15 · Heading and shot selection

- In [Contested header](http://127.0.0.1:5226/?scenario=aerial), compare the incoming pace with the speed of Ward’s header. The first contact can instead lead to control or a layoff. A header starts at contact height. Heading, balance, fatigue, stretch, separation, pressure and the change of direction affect the finish. The beaten challenger contributes pressure without counting again as an extra screen.
- In [Shoot or pass](http://127.0.0.1:5226/?scenario=opening), Ward favours Brooks while Vale blocks the shooting lane. Move Vale behind Ward before starting to see the choice change. The carrier projects closing defenders forward by 0.22 seconds plus the preparation time for the kick. A teammate’s chance is discounted for the risk of the pass and the difficulty of receiving it.
- The strike depends on foot preparation, pressure and balance. The keeper’s movement at release affects the time available for a save. The shot map shows speed, pressure and the keeper’s reaction window when available. Ball flight, blocks and saves resolve the outcome. The xG estimate guides choices.

## Default fixtures

[The saved 1.0 run](finishing-v10-samples.json) contains 156 full matches with two fictional teams. The 48 matched defaults use seeds 2071–2106 and 7601–7612, the same seeds as the [saved 0.9 run](pieces-v09-samples.json). The first 36 were used during tuning. The 48 held-out seeds 9101–9148 were run after the playing rules were fixed. The remaining 60 matches change tactics or player familiarity and are kept separate. Matching seeds fixes the starting conditions. Once a decision changes, subsequent events can diverge.

Per-game means include both teams. A dash indicates a measure absent from the earlier sample.

| Measure | 0.9 matched 48 | 1.0 matched 48 | 1.0 held-out 48 | 1.0 default 96 |
| --- | ---: | ---: | ---: | ---: |
| Shots | 32.46 | 26.27 | 26.94 | 26.60 |
| Goals | 4.31 | 3.29 | 2.71 | 3.00 |
| Shots on target | 10.10 | 9.02 | 9.69 | 9.35 |
| Estimated xG | 3.97 | 3.50 | 3.68 | 3.59 |
| Shots outside the box | 8.46 | 6.40 | 6.92 | 6.66 |
| Headed shots | 3.46 | 2.42 | 2.75 | 2.58 |
| Headed goals | 0.50 | 0.13 | 0.10 | 0.11 |
| Headed xG | — | 0.20 | 0.22 | 0.21 |
| Corners | 6.42 | 6.75 | 6.96 | 6.85 |
| Contested aerials | 17.65 | 12.31 | 11.75 | 12.03 |
| High claims | 1.10 | 2.67 | 2.31 | 2.49 |
| Punches | — | 1.04 | 1.65 | 1.34 |
| Headed clearances | — | 13.35 | 12.38 | 12.86 |
| Passes | 992.08 | 1004.73 | 1001.00 | 1002.86 |
| Pass completion | 80.57% | 80.07% | 80.41% | 80.24% |
| Minutes in play | 59.57 | 59.68 | 59.68 | 59.68 |

The 96 games ranged from 17 to 44 shots and zero to seven goals, with five goalless draws. Of 288 goals, 279 came from 2,554 recorded attempts and nine came from other touches. Across both default samples, shots, goals, shots on target, passes, completion and minutes in play fall within the [project’s working ranges](realism.md). These ranges describe averages for this matchup.

## What changed at restarts

The [restart check](restart-check.cjs) replays the 48 matched defaults with analytics disabled. It follows the team taking a restart for up to ten seconds after release, stopping at an interruption or loss of possession. Goals here use the final result of each shot.

| 1.0 matched fixtures | Attempts | Headers | Goals from shots |
| --- | ---: | ---: | ---: |
| Corner follow-up | 57 | 43 | 5 |
| Direct free kick | 97 | 0 | 3 |
| Free-kick follow-up | 89 | 46 | 12 |
| Penalty | 15 | 0 | 13 |
| Penalty follow-up | 1 | 0 | 1 |
| Total | 259 | 89 | 34 |

The [0.9 check](pieces-v09.md) found 46 goals from 293 restart attempts, including 20 goals from 82 corner attempts. In 1.0 the held-out fixtures produced 30 goals from 284 restart attempts, including four goals from 66 corner attempts. Changes to shot selection, marking and keeper decisions all affect later play, so this comparison cannot isolate any single change.

## Controlled comparisons

In [the delivery check](execution-check.cjs) Silva plays the same initial pass option to Ward over 48 seeds per setup. The table shows floated crosses. A second set of 192 low deliveries produced no headed shots from first contact.

| Floated delivery, seeds 2071–2118 | Ward first | Headed shots | Headed layoffs |
| --- | ---: | ---: | ---: |
| Target forward, heading 18 and jumping reach 18 | 44 | 31 | 10 |
| Same target, jumping reach 8 | 4 | 2 | 0 |
| Same target, marker with heading and jumping reach 20 | 9 | 6 | 1 |
| Advanced forward, heading 9 and jumping reach 10 | 1 | 0 | 0 |

The following full-match checks used 12 seeds per row. The default row is already in the matched 48. Each other row is a separate group. The last two rows use identical swapped tactics with different position ratings.

| Setup | Seeds | Shots | Goals | xG | Headed shots | Claims | Punches |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 2071–2082 | 26.83 | 3.00 | 3.32 | 2.42 | 2.08 | 1.17 |
| Phase plans | 2071–2082 | 21.42 | 1.08 | 2.26 | 4.08 | 1.42 | 0.92 |
| Set-piece routines | 2071–2082 | 23.67 | 2.75 | 3.16 | 2.58 | 3.33 | 1.08 |
| Specialist roles | 2071–2082 | 31.67 | 3.08 | 3.81 | 4.50 | 2.08 | 1.25 |
| Swapped, everyone natural | 2083–2094 | 26.33 | 2.75 | 3.77 | 2.42 | 3.25 | 0.83 |
| Swapped, normal position ratings | 2083–2094 | 29.58 | 3.75 | 3.82 | 2.17 | 2.67 | 0.67 |

## Limits and next checks

- The 96 default matches yielded 11 goals from 248 headers (4.44%) against 19.87 headed xG. Of those attempts, 132 had a reachable challenger. The matched seeds alone changed from 24 goals in 166 headers to six in 116. Across all shot types, 344.73 estimated goals exceeded the 279 goals scored from shots. More samples by distance, pressure and keeper position would help separate the chance estimate from the finishing model.
- Of 3,729 keeper decisions, 301 were calls to come out. Keepers got there first on 287 of those calls (95.3%). Only one call ended in an opponent’s headed shot. This may indicate overly cautious decisions. The 239 high claims and 129 punches count actual actions on all high balls, including balls met without a run.
- At 6.85 corners and 6.66 shots from outside the box per match, the defaults remain below the working ranges of 8–12 and 7–11. The variation between tactical setups also merits longer tests. The current calibration uses two fictional teams and project targets. It has no external match dataset behind it.

## Reproduce

Run these commands in the PitchLab directory with Node 26.

- `npm test` runs 140 tests across ten files, including the [13 new controlled checks](../finishing.test.js).
- `npm run benchmark:finishing` runs the [156 fixtures](../realism.js) and prints group means. To save a separate copy use `node realism.js finishing validation/finishing-replay.json`.
- `npm run check:restarts` verifies the 48 matched replays. `npm run check:familiarity` checks the two groups of 12 swapped fixtures against their saved rows.
- `npm run check:execution` runs 384 short delivery trials. `npm run check:roles` checks the role scenarios and two full matches.

[Replay seed 2071](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&map=keeper). The browser and saved fixture finished Northbridge 2–0 Eastport with shots of 13–7 and 2.54 total xG. The shot map distinguishes the goal by Silva from an own goal. High balls lists 45 keeper decisions and 53 first contacts. Bennett’s 21:21 header went over at 15.3 m/s after an 18.0 m/s delivery. Both the shot map and header report show 0.05 xG for the attempt.
