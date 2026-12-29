# PitchLab v1.1 · Building a back three with an inverted full-back

**Proposed stages 16–18.** PitchLab 1.0 remains unchanged. The goal is to protect the centre and both channels when one full-back goes forward. Players must reach their positions through normal movement.

## The pattern to watch

Northbridge attacks up the page. A right-sided inverted full-back (IFB) changes the unit as follows. Mirror the roles for a left IFB.

```text
Out of possession             Established possession

                              Hale ↑             Silva wide

                                    Costa  +  helper
                                        (if available)

Hale  Bennett  Rhodes  Hart       Bennett  Rhodes  Hart
          Ellis                           Ellis
```

Hart becomes the right defender, Rhodes moves centrally and Bennett covers the left channel. Hale can go forward once the others can protect him. Costa screens the centre. A second midfielder can help if his instructions allow it. These are examples using the current shirts. Match assignments must follow the selected phase slots, including after a swap.

## What happens in 1.0

[Attacking shape](../tactics.js) checks Hart’s destination against current and planned positions. Rhodes’s existing target can block the move. The opposite full-back checks general cover separately. [Movement](../engine.js) still uses the original line for neighbour spacing. A player can have the duty **Join the back line** while the team is still spread out.

In a read-only check over 12 matches, Hart was told to stay wide while Hale had a forward-run duty in **1,355 of 4,826 samples (28.1%)**. The three defenders met a provisional spacing check in **1,182 samples (24.5%)**. These are snapshots. A block can be justified, and a run may have started earlier.

## Stage 16 · Coordinate the three defenders

1. In [tactics.js](../tactics.js), evaluate the unit before releasing either flank or assigning midfield rotations. Start with a back four, two available centre-backs and one IFB in settled possession. Keep the existing early build-up outlet. Skip new rotations during counters, loose balls and restarts.
2. Plan three distinct positions together, adjusted for ball location, team width, line depth and opponents. The centre-back beside the IFB shifts centrally. His partner protects the far channel. In [engine.js](../engine.js) use those three as neighbours for spacing while the move is active. Preserve the configured formation for other phases.
3. If Rhodes occupies Hart’s lane, give Rhodes a safe destination and let Hart wait for real clearance. If an opponent blocks the route, try a nearby angle, then hold width. Recheck before moving. Keep the assignment across small switches of play, with separate entry and exit conditions to prevent oscillation.

**Acceptance.** Both flanks work in mirrored drills. A teammate can vacate a lane, an opponent can deny it, and players never exchange places instantly. The three hold their order as the ball moves. An inverted wing-back retains his midfield behaviour.

## Stage 17 · Protect the team behind the ball

1. Track who is actually covering each channel and the midfield screen. Use **3–1** for three defenders with one holding midfielder and **3–2** when a second eligible midfielder can stay connected. Respect player instructions, fatigue and existing commitments.
2. Run the normal overlap or underlap decision only when cover is ready. Use actual positions and reachable space. A **Hold** instruction still wins. **Keep an extra player back** favours the second screen or holds the far full-back. **Release both sides** can accept one screen. Preserve the IFB’s holding duty and never force the other full-back to run.
3. Resolve competing duties once. A dropping half-back already protecting the middle can keep that job. Two IFBs must avoid competing for the same gap. Prefer retaining a safe existing line if roles conflict. Keep established back threes and fives on their existing paths. Prevent a stepping centre-back or midfield exchange from simultaneously using a player counted as cover.
4. Recheck during the run. If cover disappears, delay or recall the runner. On loss, pass the actual positions and uncovered flank to [defence.js](../defence.js). Protect the central threat while Hale recovers, then return to the configured defensive roles. Respect counterpress and marking commitments. Clear obsolete assignments after a turnover, stoppage, dismissal, tactical edit or replay.

**Acceptance.** No new overlap starts in the blocked-cover drill. A run remains possible once cover arrives. A turnover during the shift produces a visible recovery from the players’ actual positions. Scoreboard and replay behaviour stay deterministic for the same seed and settings.

## Stage 18 · Show and verify the rotation

- Add a dedicated IFB scene with the role preselected. Keep the existing inverted wing-back exercise separate. Let the user block Hart’s path, remove Costa or trigger a turnover.
- Use the same assignments in the [visualiser](../board.js), [isolated preview](../planning.js) and live Inspector. Show where players are, where they intend to go and which missing cover delays the run. Distinguish **Forming**, **3–1**, **3–2** and **Recovering**. Opening the preview must leave the match and random streams untouched.
- Add tests for the two sides, switches, blocked routes, competing roles, a ball-carrying centre-back, held full-backs, missing midfield cover, a red card, swapped shirts and a turnover mid-run. Keep all existing tests passing.
- Replay the baseline below. Log new run starts separately from ongoing runs. Measure time to form, time in a connected three, premature run starts, open channels after loss and chances conceded within ten seconds. Also track successful overlaps and chance creation so simply stopping attacks cannot pass the check.
- Verify on 12 additional seeds (9201–9212) with a mirrored setup and matching 1.0 controls. Check unchanged setups against the saved [1.0 fixtures](../validation/finishing-v10-samples.json). Report differences before changing any tuning.

**Release decision.** Require the controlled drills to pass, more time in a connected three and a lower share of premature runs in both seed groups. Review attacking output and turnover chances together. Keep the 1.0 shot and goalkeeper models unchanged during this comparison.

## Reproduce the initial measurement

Use 90-minute fixtures, seeds 2071–2082, default tactics and variation, analytics off. Set only Northbridge #2’s RB role to Inverted full-back. Sample after every 30th tick. Require 11v11, live play, no pending restart, at least four seconds since gaining the ball and five since the last logged restart. Northbridge must have an owner wearing #6–11 with the ball 40–90 m from its own goal line.

Count simultaneous Hart **Stay wide** and Hale **run** duties. Separately, count actual positions where all three are behind the ball, depth spread is at most 6 m, and Bennett, Rhodes and Hart have consecutive lateral gaps of 8–18 m in that order. These distances are provisional measurement choices for comparing versions. They are not movement limits or real-world benchmarks.

For the run comparison, instrument both versions at every shape update. Count the first switch into an overlap or underlap duty once per run. In the single-IFB drill, flag a start if the three fail the spacing check or if no midfielder is between the ball and the line in the central channel. Report flagged starts over total starts, plus the raw counts. A run already underway when cover disappears belongs in the recovery check. Zero starts cannot demonstrate an improvement.
