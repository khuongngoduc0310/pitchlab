# PitchLab 1.1 · Collective rotations

[Build a back three](http://127.0.0.1:5226/?scenario=backthree) · [Two inverted full-backs](http://127.0.0.1:5226/?scenario=twinbacks) · [Two wing-backs](http://127.0.0.1:5226/?scenario=wingbacks)

Across 24 matched fixtures with one inverted full-back, the three defenders met the [planned spacing check](../plans/ifb-v11.md) in **90.8%** of sampled situations, up from **25.5%**. The two flanks gave similar results. Northbridge also completed fewer runs to the winger and took fewer shots in these games. The check measures one specific aspect of positioning. It does not establish the best tactics for a real team.

## How the movement works

**Stage 16 · Moving together.** [Attacking tactics](../tactics.js) calls [the controller](../rotations.js) during normal shape updates, every five 30 Hz ticks and when play requires a new plan. It reads the current phase slots, positions, available teammates and nearby opponents. A right inverted full-back joins on the right while his neighbouring centre-back shifts into the middle. The left side mirrors this. A teammate blocking the lane has to move first. An opponent can force a different angle or delay entry. The existing movement model controls acceleration and arrival.

**Stage 17 · Keeping cover.** The controller reserves the back line and midfield screen before evaluating overlaps and underlaps. Team instructions, willingness to run, energy, opponents staying high and late score pressure affect release. It can ask a far-side wing-back to narrow while the near side attacks. A full-back already on a run can be recalled. Two inverted full-backs normally form a compact four. A stepping centre-back can join midfield once the other three cover him. An already dropping half-back keeps his place. The new reorganisation applies to shapes with two centre-backs and a pair of full-backs. Existing three-centre-back formations retain their own routines.

[The match engine](../engine.js) carries the exposed flanks into [the defensive transition](../defence.js). Immediate pressure, counterpressing, explicit marking and cover take priority. Otherwise an available defender can guard the inside channel until a full-back recovers. The handover lasts up to 3.2 seconds. Reorganising a unit changes duties and targets, never the players’ current coordinates.

**Stage 18 · Following a rotation.** Press **C** for Cover. Mint links the back line and gold links the screen. The counts describe the assigned group. **Forming** indicates players are still moving into cover. **Set** indicates the current checks are met. **Recovering** shows the previous group with its current defensive targets. Choose a shirt number to inspect a job. The tactical visualiser uses a separate [preview](../planning.js) for edits and the actual running assignments in Live mode.

In the browser at seed 2071 the back-three drill showed 3–2 set with Hale free to advance at four seconds. **Next loss** ran normal ticks and paused at 00:13. Hale recovered while Bennett protected his inside channel. The two wing-backs started with 3–2 cover and moved to 2–3 after eight steps. The two inverted full-backs began in a 4–1. These are observed examples. Changing the starting positions can change the outcome.

## Matched inverted full-back fixtures

The [measurement script](rotation-check.cjs) ran against the saved copy of 1.0 and then 1.1. Both used the same seeds and settings, with analytics disabled. Only the indicated Northbridge full-back role changed from default. The [1.0 results](rotations-v10.json) and [1.1 results](rotations-v11.json) include every fixture. Each column totals 12 matches. Seeds 2071–2082 use Hart on the right and 9201–9212 use Hale on the left. These are different sets of opponents’ decisions and starting seeds. Compare versions within each side.

| Measure | Right 1.0 | Right 1.1 | Left 1.0 | Left 1.1 |
| --- | ---: | ---: | ---: | ---: |
| Eligible one-second samples | 4,826 | 5,710 | 5,179 | 5,000 |
| Connected back three | 24.5% | 91.2% | 26.4% | 90.4% |
| Stay wide while partner runs | 1,355 | 0 | 1,982 | 0 |
| New run instructions | 1,821 | 2,934 | 1,634 | 2,227 |
| Premature releases | 1,160 | 0 | 1,030 | 0 |
| Runs reaching winger depth | 97 | 98 | 214 | 178 |
| Possession losses beyond 40 m | 883 | 825 | 978 | 823 |
| Exposed flank at loss | 10 | 0 | 37 | 4 |
| Opponent shots within ten seconds of those losses | 3 | 3 | 6 | 4 |
| Northbridge shots | 150 | 161 | 216 | 184 |
| Northbridge goals | 18 | 9 | 28 | 26 |

- **Connected** requires all three behind the ball in lateral order, at most 6 m depth spread and 8–18 m between neighbours. Sample once per second during 11v11 play with a Northbridge #6–11 on the ball, 40–90 m from their goal, at least four seconds after gaining possession and five after the last restart.
- **Release** counts a change into a run duty at a shape update at least 3.2 seconds after gaining possession. It can recur during one attack. A premature release fails the geometry check or lacks a non-carrying midfielder within 14 m of centre, at least 2 m ahead of the deepest defender and behind the ball. These are also the criteria the controller aims to satisfy. Zero failures shows rule enforcement, with no guarantee the opponent cannot counter.
- **Reaching winger depth** requires gaining 5 m and getting within 2 m of the winger’s depth or beyond within six seconds, before another release, a stoppage or possession loss. This declined from 311 to 276. Starts increased from 3,455 to 5,161. Run instructions can still change frequently and a released player may choose a different action.
- **Exposed** counts the opposite full-back ahead of the ball at loss with none of the three defenders or midfielders behind it in that channel, more than 9 m from centre. Counter shots are counted until possession returns or play stops. Counts are too small to infer a reliable effect on concessions.

## Full-match comparison

The separate [156-match run](cover-v11-samples.json) repeated the [version 1.0 schedule](finishing-v10-samples.json). Each mean below includes both teams in the same 96 default fixtures. The 60 tactical variants remain separate. No shooting, finishing or goalkeeper parameters changed.

| Per match | 1.0 | 1.1 |
| --- | ---: | ---: |
| Shots | 26.60 | 24.03 |
| Shots on target | 9.35 | 7.95 |
| Goals | 3.00 | 2.41 |
| Estimated xG | 3.59 | 3.03 |
| Passes | 1,002.86 | 1,029.27 |
| Pass completion | 80.24% | 81.54% |
| Corners | 6.85 | 6.16 |
| Attempts from outside the area | 6.66 | 6.29 |
| Minutes in play | 59.68 | 61.43 |

Scoring is just below the [working target](realism.md) of 2.5–3.5 goals. Corners and outside attempts remain low. Ten of 231 goals came from other touches. The estimated 290.43 xG exceeded the 221 goals from shots. These fictional teams and tactical settings limit generalisation.

[Replay the 90-minute browser check](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=pass). Northbridge won 2–1 with 21 shots to seven. Pass attempts were 430 and 552. Brooks assisted Silva at 07:46. The **Prepare the counter** drill now explicitly tells Northbridge to release both sides so the example demonstrates the risk to an exposed flank.

## Reproduce with Node 26

- `npm test` runs 154 tests across eleven files, including [14 rotation tests](../rotations.test.js).
- `npm run check:rotations` replays 24 fixtures and checks both groups against the 1.0 sample. A repeat produced the same totals. To save an independent run, use `node validation/rotation-check.cjs . validation/rotation-replay.json`.
- `npm run benchmark:finishing` runs 156 games. Use `node realism.js finishing validation/cover-replay.json` to retain all rows.
- `npm run check:restarts` and `npm run check:familiarity` replay the relevant 1.1 controls. `npm run check:roles` and `npm run check:execution` exercise role and delivery scenarios. These replays are checks on existing fixtures and do not increase the main sample size.
