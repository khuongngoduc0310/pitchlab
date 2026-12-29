# PitchLab 0.8 · Roles, familiarity and the tactical visualiser

[Open the back three](http://127.0.0.1:5226/?scenario=stepup&board=1) and select #4 Rhodes. Compare his role in attack with his job after a turnover. Move the ball toward either touchline, then select **On loss** and follow his run back. **Live** shows what he is doing in the actual paused match.

## What changes on the pitch

The seven formations now offer 41 roles in possession and 29 out of possession, counted separately. A player can have a different position and role in each phase. The new choices respond to the available space, cover, teammates and instructions.

| In possession | Decision to look for |
| --- | --- |
| Safety-first keeper | Stays close to goal and favours a long pass toward the touchline when pressed. |
| Stepping centre-back | Joins midfield from a back three when the lane is open and two defenders remain behind. [Try removing the cover](http://127.0.0.1:5226/?scenario=stepup). |
| Playmaking wing-back | Offers a return pass below the winger and looks to switch play. |
| Advanced wing-back | Runs high beyond the opposing full-back if the flank is open and covered. |
| Box-to-box playmaker | Helps the first pass, then advances beyond a holding partner. |
| Free playmaker | Looks across the pitch for an unmarked pocket within reach of the ball carrier. |
| Second striker | Supports the striker until the striker draws a defender or comes short, then runs beyond on the other side. [Watch Park and Ward](http://127.0.0.1:5226/?scenario=partners). |
| Wide forward | Stretches the last line and attacks the far post from the opposite flank. |
| Centre forward | Drops to link play when isolated and leads the line when support arrives. |
| Poacher | Waits on the last shoulder, then cuts toward the near post if the lane opens. [Block Ward’s run](http://127.0.0.1:5226/?scenario=poacher). |

The existing Box-to-box midfielder is also available at defensive midfield.

| Out of possession | Decision to look for |
| --- | --- |
| Line keeper | Protects the goal line and is reluctant to rush out unless the threat is close and central. |
| Wide covering centre-back | Drops toward the exposed side of a back three or five as the ball comes across. |
| Inside outlet | Waits inside the opposing full-back for the first pass after a regain. |
| Splitting outlet | Moves away from a strike partner to give the team a separate passing lane. |
| Screening forward | Blocks the route to the opposing pivot when free to do so. |

## Assignments, fit and timing

**Swap in this phase** exchanges two outfield shirts for one team, formation and phase. The positional neighbours change with the assignment. The goalkeeper stays in the first slot. Role choices follow the player and position. The other team keeps its plan. Saved tactics and replays include the assignments and ratings. Older setups start with their original order and default familiarity values.

**Familiarity** is shared by the two phases at the same position. The original starting positions for each player receive 20. Related positions start at 15, positions two steps away at 10 and the others at 5. You can edit any current position from 1 to 20. The grades are Natural (18–20), Accomplished (14–17), Competent (10–13), Learning (6–9) and Unfamiliar (1–5).

**Role fit** is an advisory score out of 100. It uses 70% of the mean of four role attributes and 30% of familiarity, multiplied by five and rounded. For example, an attribute mean of 16 and familiarity of 10 produce a score of 71. The engine uses the individual skills and familiarity directly. It never applies a second bonus for a high fit score.

Each point below 20 adds 9 milliseconds to the off-ball decision interval and 12 milliseconds to the scheduled reaction to a turnover. It also reduces the fraction of the remaining distance covered by each normal positional target update by 1.8% of its base value. At 5/20 those changes are 135 ms, 180 ms and a 27% reduction. They affect how quickly the player adjusts to a new shape. Physical pace and technique stay the same.

## Reading the preview

The visualiser builds two independent copies of the setup. For each phase it places the ball, gives it to the nearest player on the appropriate side, and runs two shape updates to account for neighbours. The endpoints are the attacking position and the defensive assignment target, falling back to the defensive position when there is no specific assignment. The selected team always attacks to the right.

The slider traces the straight line between these endpoints. Travel time uses 78% of the player's energy-adjusted top speed plus the destination position’s familiarity delay. It omits turns, obstacles and changes to the ball position. Shirt markers can move slightly apart for readability. The measurements use the original coordinates. Use **Live** to check real player locations, opponents and immediate targets. Previewing a change leaves the clock, random sequences, committed kicks and match statistics alone.

A highlighted route exceeds 26 m. Other checks flag an attacking pair less than 4.5 m apart, familiarity below 10, or a stepping centre-back without two other centre-backs. When the ball is more than 38 m up the pitch, the board warns if fewer than three outfield players are at least 2 m behind it. The selected player’s panel also explains conflicts between role requirements and individual instructions. These thresholds, fit weights and reaction times are design choices for the prototype.

## 84 full matches

Run `npm run benchmark:planning` for the current results. [Saved 0.8 matches](planning-v08-samples.json) and [saved 0.7 matches](execution-v07-samples.json) retain the individual records. Each row shows per-match averages for both teams combined. The first two rows compare the same 12 seeds, a subset of the 48 default matches.

| Setup | Matches | Shots | On target | Goals | xG | Passes | Completion | Live minutes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Default, seeds 2071–2082 | 12 | 30.92 | 9.67 | 3.00 | 3.84 | 983.75 | 80.70% | 60.01 |
| New roles and phase assignments, same seeds | 12 | 22.33 | 7.00 | 2.75 | 2.79 | 970.67 | 80.49% | 60.95 |
| All defaults, 2071–2106 and 7601–7612 | 48 | 30.60 | 10.19 | 3.73 | 3.92 | 973.75 | 80.78% | 59.30 |
| Earlier specialist roles, 2071–2082 | 12 | 33.58 | 11.50 | 3.92 | 4.15 | 894.33 | 77.80% | 55.59 |
| Swapped team tactics, 2083–2094 | 12 | 30.58 | 8.50 | 3.50 | 3.81 | 971.75 | 80.51% | 58.89 |

- All recorded fields matched 0.7 for the 48 default and 12 earlier specialist fixtures. The 12 swapped fixtures changed. In 0.7 those averaged 31.33 shots and 4.08 goals. Switching team tactics now puts some players in less familiar positions.
- The new trial uses Northbridge in a 3-4-3 attacking and 4-1-4-1 defending, with #5 and #6 exchanged only in defence. Eastport attacks in a 4-2-3-1 and defends in a 4-4-2. Both teams also change multiple roles. The reduced shot count reflects this whole setup. These 12 matches cannot isolate the effect of any single role or the familiarity settings.
- The default figures still exceed the [working ranges](realism.md) of 23–30 shots and 2.5–3.5 goals. Shots from outside the area (6.48) and corners (7.60) are below the respective ranges of 7–11 and 8–12. The experiment uses two fictional teams and makes no claim of real-world or commercial engine parity.

## Isolating familiarity

The 0.8 familiarity check replayed the 12 swapped fixtures twice with the same teams, tactics and seeds. These 24 additional runs were separate from the table above. The [current check](familiarity-check.cjs) now uses the [1.1 controls](rotations-v11.md) for both sets of position ratings.

| Position ratings | Shots | Goals | xG | Recorded fields matched |
| --- | ---: | ---: | ---: | --- |
| Everyone set to 20 | 31.33 | 4.08 | 3.87 | All 12 fixtures from 0.7 |
| Individual familiarity | 30.58 | 3.50 | 3.81 | All 12 fixtures from 0.8 |

Changing familiarity alone reproduced the difference for these teams and seeds. The small change in xG and larger swing in actual goals are a reason to avoid treating the goal difference as a general effect of unfamiliar positions.

## Reproduction checks

[Replay the browser check](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=heat). Seed 2071 finished 1–0 with 32 shots and 42 high-ball contacts. The heatmap covered 61 minutes and 49 seconds of live play. Northbridge completed 325 of 419 passes and Eastport completed 482 of 590. These totals matched the saved match.

Run `npm test` for the eight suites. The 16 checks in [planning.test.js](../planning.test.js) cover open and blocked runs, keeper and defensive choices, all role scores, familiarity, phase assignments, pending kicks and older saves. The preview checks exercise both teams across all seven formations and nine ball zones. A paired seeded run also checks that using the preview leaves the original match unchanged after 30 simulated seconds.
