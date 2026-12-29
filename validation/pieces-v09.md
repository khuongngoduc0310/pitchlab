# PitchLab 0.9 · Set pieces, fouls and cards

This report records version 0.9. The live links and validation commands now run version 1.1. See the [1.1 report](rotations-v11.md) for current results. The historical 0.9 sample is unchanged.

[Set up a corner](http://127.0.0.1:5226/?scenario=corner&pieces=1) or [watch a full match with a dismissal in 1.1](http://127.0.0.1:5226/?minutes=90&seed=2085&speed=max&map=referee).

## Stage 10 · Set pieces

Open **Tactics → Set pieces**. Each side can name outfield takers for corners, free kicks and penalties, plus an aerial target. Automatic selection uses attributes, with distance considered for short free kicks. Unavailable takers and conflicting assignments fall back to another eligible player. The editor keeps a draft for both sides until **Apply changes**. A preview does not advance the match or consume random draws.

- Corners can go to the near post, far post, edge of the area or a short option. Mixed varies the call with the seed and corner count. Compare mixed, zonal and man-to-man marking in **Defend corners**. The plan also assigns cover against counters.
- Free kicks support a shot, a cross or a short pass. A shot requires a range of at most 32 m and a lateral offset below 19 m. Automatic shoots inside 28 m when that central lane is available. Outside shooting range the taker crosses up to 39 m and passes short beyond it. A chosen short pass stays short. The free-kick planner also uses the defending side’s marking preference for runners.
- The keeper starts on the goal line for a penalty. Other players wait behind the spot, outside the area and arc. The kick uses finishing, composure, fatigue, ball flight and keeper reach. The 0.76 xG entry is a reporting estimate. Rebounds remain live.
- At a stoppage the teams move toward assigned positions. A short demo may finish positioning them at the restart. Live action resumes on release. The diagrams spread shirt numbers for legibility and keep the wall in order. Hover over a player on the live pitch during setup to see the assigned job.

The simulator takes its reference positions from [IFAB Law 13](https://www.theifab.com/laws/latest/free-kicks/), [Law 14](https://www.theifab.com/laws/latest/the-penalty-kick/) and [Law 17](https://www.theifab.com/laws/latest/the-corner-kick/). The routine choices, distance thresholds and timing are PitchLab design decisions. Throw-ins and goal kicks still use the existing restart logic.

## Stage 11 · Fouls and advantage

The referee evaluates contact from the challenge model. The decision considers contact type, lateness, speed, ball control, location, direction and covering defenders. A foul on the penalty-area boundary counts as inside. The referee can let a runner continue when there is a clear path. If the attack breaks down during the 2.5-second decision window, play can return to the original spot. A successful pass, shot or sufficient progress can settle the decision earlier.

Try [Play advantage](http://127.0.0.1:5226/?scenario=advantage). With seed 2071 the late challenge on Ward is reckless. Play continues and the referee shows the booking at the next stoppage. **Stats → Referee report** separates the contact time from the time a card is shown. Fouls are grouped by offending team and restarts by taking team. A recorded outcome for a delivery describes the first contact, which may precede a second ball or shot.

## Stage 12 · Discipline

The contact model distinguishes careless play, reckless challenges, persistent offences, stopping a promising attack, denying a clear chance and serious foul play. See [IFAB Law 12](https://www.theifab.com/laws/latest/fouls-and-misconduct/) for the underlying distinctions. PitchLab estimates intent and cover from movement and uses four fouls since the last caution as a persistence threshold. Its referee handles outfield contact. It omits handball, misconduct away from the ball, encroachment decisions, video review and suspensions.

- In [Last defender](http://127.0.0.1:5226/?scenario=denial&report=1), #4 Vale receives a straight red. Close the report and move #5 Fox to (88, 34) on the line between Ward and goal. With seed 2071, Ward plays on and the tactical caution is dropped. The same contact produces a different decision because there is cover.
- Booked players avoid new sliding challenges and become more selective. A second yellow adds one caution and one dismissal. Straight reds add one dismissal. The dismissed player leaves the formation, pitch, restart pool, movement sampling and future contests. The earlier heatmap and event record remain available. The remaining players keep their phase slots. Below seven players on either side the match ends, following the player minimum in [IFAB Law 3](https://www.theifab.com/laws/latest/the-players/).
- In the browser, seed 7608 finished Northbridge 3–0 Eastport with 33 shots, 26 fouls, five yellows and a dismissal. Eastport’s #10 Mori was booked at 10:32 and sent off for another reckless challenge at 55:20. The scoreboard showed ten Eastport players at full-time. The report listed two successful advantages and 29 routines taken.

## Full-match results

[Saved 0.9 fixtures](pieces-v09-samples.json) contain 108 complete matches. The default sample uses 2071–2106 and 7601–7612, the same 48 seeds as the [0.8 study](planning-v08-samples.json). All values below are combined per-match means. PitchLab’s [working targets](realism.md) are internal checks for this matchup.

| Default teams | 0.8 | 0.9 | Working range |
| --- | ---: | ---: | ---: |
| Shots | 30.60 | 32.46 | 23–30 |
| Goals | 3.73 | 4.31 | 2.5–3.5 |
| Estimated xG | 3.92 | 3.97 | — |
| On target | 10.19 | 10.10 | 7–11 |
| Outside the area | 6.48 | 8.46 | 7–11 |
| Headed shots | 1.60 | 3.46 | — |
| Corners awarded | 7.60 | 6.42 | 8–12 |
| Fouls | 23.46 | 22.75 | — |
| Passes | 973.75 | 992.08 | 800–1,050 |
| Completion | 80.78% | 80.57% | 78–86% |
| Ball live, minutes | 59.30 | 59.57 | 55–62 |

Of 1,092 fouls, 134 ended with successful advantage and 958 led to a restart, including 14 called back after initially playing on. The latter group of 958 comprised 941 free kicks and 17 penalties. There were 97 cautions and eight dismissals across seven fixtures. One dismissal came from a second caution. The 308 corners awarded yielded 303 deliveries. A half can end before a corner is taken.

### How much did restarts contribute?

The [restart check](restart-check.cjs) replays the 48 default fixtures with analytics disabled and checks each score, shot total and foul count against its recorded result. It counts shots by the taking team within ten seconds of release, ending the window at the next stoppage or opposing possession. It reads final shot outcomes to account for saves and parries.

| Source | Shots | Headers | Goals from shots |
| --- | ---: | ---: | ---: |
| Corner follow-up | 82 | 56 | 20 |
| Direct free kick | 88 | 0 | 3 |
| Free-kick follow-up | 105 | 54 | 9 |
| Penalty | 17 | 0 | 13 |
| Penalty follow-up | 1 | 0 | 1 |
| Total | 293 | 110 | 46 |

The window captures 18.8% of 1,558 attempts and 46 of 207 goals. Seven goals in the match totals arose from contacts outside the shot log. The window describes timing and possession. It cannot establish how many goals the new code added because the earlier engine also produced restarts and subsequent play changes after every decision. Corner follow-ups converted 20 of 82 shots. Reviewing marking, keeper claims and headed finishing on those deliveries is a useful next check. Average shots and goals remain above target, and corner frequency remains below target. This release leaves the separate open-play shooting experiment out.

### Alternative tactics

Each row contains 12 fixtures. The first four use seeds 2071–2082. The first row is a subset of the default sample. The last two use seeds 2083–2094 with swapped team instructions.

| Setup | Shots | Goals | xG | Fouls | Yellows | Reds | Direct free-kick shots |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Default subset | 31.67 | 5.25 | 4.06 | 23.83 | 1.92 | 0.33 | 2.33 |
| Specialist roles | 35.42 | 4.17 | 4.07 | 24.83 | 2.17 | 0.42 | 1.83 |
| Phase plans | 26.50 | 2.50 | 2.99 | 28.50 | 2.92 | 0.33 | 1.92 |
| Chosen routines | 33.58 | 4.83 | 4.15 | 24.33 | 2.25 | 0.33 | 0.00 |
| Swapped, all natural | 30.25 | 4.25 | 3.91 | 24.92 | 2.25 | 0.50 | 2.08 |
| Swapped, normal familiarity | 34.17 | 4.33 | 4.08 | 21.92 | 2.08 | 0.08 | 2.50 |

In the chosen routines, Northbridge aimed far-post corners at #5 with #7 delivering, crossed free kicks and defended zonally. Eastport took short corners and free kicks and marked man-to-man. The two sides took zero direct shots from free kicks, compared with 28 under default instructions. Small samples with different downstream play cannot rank the tactics.

## Reproduce the checks

Use Node 26 in the [PitchLab directory](../README.md).

- `npm test` includes the restart tests for both attacking directions and 96 free-kick combinations around the distance boundaries.
- `npm run benchmark:pieces` runs 108 matches and prints the results. The harness checks awards against fouls, cards against player counts, unresolved advantages, missing delivery outcomes and the existing shot and aerial accounting.
- `npm run check:restarts` repeats the 48 default games for the shot breakdown.
- `npm run check:familiarity` now verifies both groups of 12 swapped fixtures against the saved 1.1 results. These replays do not increase the sample size.
