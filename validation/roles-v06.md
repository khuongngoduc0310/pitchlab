# PitchLab 0.6 role checks

These results and saved samples describe 0.6. Local replay links run the installed version. See the [0.7 comparison](execution-v07.md) and [0.8 comparison](planning-v08.md) for later matches.

## What changed

1. **Phase and decisions.** A player's current job can change the formation target, the appeal of offering short, the option to run and the value of passing to a moving teammate. Build-up, progression, final third and penalty area use ball position. A regain can temporarily select counterattack or secure possession. A real pass in flight still takes priority for the intended receiver. The existing 31 attacking and 24 defending roles share these rules by position, role, instructions and context.
2. **Teammate coordination.** The attacking unit checks occupied space, proposed positions and protection against a turnover. A Half-back can reserve one central gap. Two holders stagger their passing angles. A winger can supply width for an inverted back, and the midfield shifts to make room. Late arrivals leave a second player available for a cutback. Closed lanes can cancel runs. The target moves first and the player has to get there.
3. **Defending.** Only one player pressures the ball. A second player in a pressing role can close a likely receiver if the team has cover. The selection uses opponent positions and movement, without reading the ball carrier's choice. A released pass can make the second player the primary presser. If bypassed, the player can recover inside. Tracking roles can follow runners and pass them to a free goal-side defender. Look for **D** in Defence and read **Challenges & handovers**.

The movement rules are in [tactics.js](../tactics.js), choice and execution in [engine.js](../engine.js) and defensive assignments in [defence.js](../defence.js). These are experimental rules for fictional players. The simulator uses shared position and role logic, so some roles can still make the same choice in a given situation.

## Controlled comparisons

These examples use seed 2071 with variation off. Distances are metres. Starting coordinates are identical across the role variants. An anchor is the desired formation position, distinct from the shirt's physical position.

| Observation | 0.5 | 0.6 |
| --- | ---: | ---: |
| [Inverted wing-back](http://127.0.0.1:5226/?scenario=rotation) starting anchor distance from the middle, player starts 25 m wide | 8.14 | 26.68 |
| [Two Half-backs](http://127.0.0.1:5226/?scenario=pair) starting anchor separation, players start 14.32 m apart | 1.90 | 14.43 |
| Hart's width minus Silva's after 2 s, [overlap](http://127.0.0.1:5226/?scenario=flank) | +12.85 | +12.85 |
| Hart's width minus Silva's after 2 s, [underlap](http://127.0.0.1:5226/?scenario=flank&rightRun=Underlap) | −1.56 | −1.63 |

The [role tests](../roles.test.js) also move an opponent or a teammate into the intended lane, remove cover, recycle to the keeper, lose the ball mid-move, switch which Half-back is closer and check a handover with and without a goal-side full-back. Six wide midfield and wing-back slots across formations are checked. The role inventory test exercises each eligible role for valid choices and motion targets. It does not establish that every combination of instructions produces distinct football.

## Does the role matter at the same pressing intensity?

The [pressing scene](http://127.0.0.1:5226/?scenario=press) isolates Eastport #8 Hugo Stone. Compare Pressing midfielder at the role default with Central midfielder set to More often. Both show 16/20. In a controlled opening, Stone steps across Park's passing lane in the first setup and contains him from his zone in the second. Vega presses Costa and Laurent protects the middle. Sending the pass to Park or playing across to the opposite flank tests two different exits from the move.

In 0.5, both setups produced identical play on every compared tick of both 90-minute fixtures. In 0.6 the first difference in **each** was Stone closing the pass to Park while Laurent protected the gap. The comparison uses ordinary match variation with the same seed.

| Seed | First difference, match seconds | Stone's receiver closures as pressing midfielder | Time assigned | Closures as central midfielder |
| --- | ---: | ---: | ---: | ---: |
| 2071 | 111.97 | 81 | 31.57 s | 0 |
| 2026 | 102.83 | 89 | 37.93 s | 0 |

A closure starts when the assignment begins or the identified receiver changes. These numbers count decisions, including short-lived ones. A closure can be abandoned and does not imply that a pass was prevented. Later events depend on previous movements, so divergent ticks are not independent evidence of successful defending. See the [raw comparison](role-check-v06.json).

## Match checks

The [60 full matches](roles-v06-samples.json) consist of 36 seeds from the [older study](realism-samples.json), 12 additional seeds and 12 runs with the two team tactical setups exchanged. The swapped matches reuse 2083–2094 with the squads kept on their original sides. The old and new 36-match rows use the same seed numbers and team settings. Values are means across both teams per game.

| Sample | Shots | On target | Goals | Estimated xG | Passes | Completed | Live minutes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.4, 2071–2106 | 29.69 | 10.67 | 3.83 | 3.37 | 1,026.00 | 82.38% | 59.89 |
| 0.6, 2071–2106 | 26.11 | 8.36 | 3.44 | 3.28 | 1,058.47 | 82.13% | 59.98 |
| 0.6, 7601–7612 | 26.25 | 9.00 | 3.83 | 3.37 | 1,070.67 | 82.54% | 60.69 |
| 0.6, all 48 default matches | 26.15 | 8.52 | 3.54 | 3.31 | 1,061.52 | 82.24% | 60.16 |
| 0.6, 12 tactical swaps | 27.50 | 9.33 | 3.92 | 3.84 | 1,057.33 | 82.08% | 59.94 |

**Remaining limits.** Across 48 default matches, shots ranged from 18 to 38 and goals from 0 to 8. Relative to the [working targets](realism.md), passes and goals averaged slightly high, while shots outside the area (6.25) and corners (6.92) averaged low. Northbridge averaged 17.04 shots to Eastport's 9.10. With tactics exchanged, Eastport took more shots, averaging 18.17 to 9.33. The two setups differ in formation, risk, pressure and other settings. This comparison does not isolate a single cause. The engine applies no match-total caps.

**Browser replay.** [Seed 2071 with maps](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=heat) finished 1–1 with 27 attempts and 1,092 passes. The two pass maps showed 308/393 and 588/699. The heatmap showed 62:52 of live play. These match the saved Node fixture at display precision. The analytics test compares a full recorded match against a separate run with recording disabled, including player states, ball, clock, statistics, shot log and decision history. It also checks the saved 0.6 totals. The original [0.5 replay record](analysis.md) remains available.

## Reproduce

Use Node 26 from the PitchLab folder. The commands below leave the saved fixtures unchanged.

```powershell
npm test
npm run check:roles
npm run benchmark:roles
```

The [comparison script](role-check.cjs) also accepts a path to another PitchLab folder as its first argument. To save a fresh 60-match sample for comparison, use `node realism.js roles validation/my-run.json` with a new output filename.
