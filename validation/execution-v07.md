# PitchLab 0.7 · Rotations, individual technique and high balls

This report preserves the 0.7 results. The [0.8 comparison](planning-v08.md) repeats these fixtures and adds 12 matches with the new roles and phase assignments.

The 48 default fixtures averaged **30.60 shots and 3.73 goals**, up from 26.15 and 3.54 on the same seeds in 0.6. The biggest change in shot location was inside the area. Of the 4.45 extra attempts per match, about 4.2 came from inside the box. The player and ball models remain experimental.

## Four moves to replay

Use **Right arrow** to step by 0.3 seconds. These examples use seed 2071. Changing a position, instruction or skill can change the decision before the ball leaves the passer.

| Scene | What happens | Change one thing |
| --- | --- | --- |
| [Trade places on the right](http://127.0.0.1:5226/?scenario=exchange) | Brooks waits until Silva has moved inside. Costa protects the space behind them. After five steps the Inspector distinguishes a forward run outside from moving into shape at a steadier pace. | Put a defender in the outside lane before play starts. |
| [Prepare the counter](http://127.0.0.1:5226/?scenario=outlet) | Cruz holds space while Eastport defend. Vale heads clear, Laurent gathers the loose ball and his first pass finds Cruz. Open **Stats → Pass map → Eastport → Show → Outlet passes** after 13 seconds. | Set Eastport’s response to a regain to **Secure possession**. |
| [Contest a floated cross](http://127.0.0.1:5226/?scenario=aerial) | Silva crosses to Ward. The high-ball review shows a 48% estimate for Ward against Vale at 2.23 m. Ward heads at goal after 2.77 seconds. | Set Silva’s preferred foot to Left. The same cross now needs his weaker right foot. Its selection probability falls from 42% to 27%. |
| [Play to the target forward](http://127.0.0.1:5226/?scenario=knockdown) | Ward meets Rhodes’s lofted ball after 3.03 seconds, then heads it down to Brooks. The two passes have separate entries. | Move Brooks away from the duel and inspect Ward’s alternatives. |

## What changed

**Stage 4 · Rotations and transitions.** [Attacking movement](../tactics.js) checks the winger, runner, cover, space, energy, team orders and individual instructions before reserving a flank. A Mezzala can go outside a winger when the full-back holds. In a back three, a wide centre-back can go outside a wing-back if two other centre-backs remain behind. The wide player must clear the lane before the runner is released. Recycling the ball, losing cover, an occupied lane or a turnover can end the move. The player still needs time to reach the new position.

[Defensive assignments](../defence.js) give central and wide outlets separate destinations based on defenders and available space. On a regain the team can use a nearby prepared route for the first pass, for up to 3.2 seconds. The carrier still weighs the other options. Securing possession, a blocked route or a restart can remove the opportunity. A player caught ahead of the ball on a failed rotation can recover goal-side if free of higher-priority defensive duties.

**Stage 5 · Individual execution.** [Player movement and decisions](../engine.js) track facing separately from velocity. Turn speed depends on agility, movement and fatigue. The player’s approach, foot preference, skill on the weaker side and pressure affect the choice, time needed and accuracy. The Inspector shows the turn required when the option was evaluated. The gold arc shows current facing. A player can turn between decision and release. All nine new ratings and the preferred foot travel with the setup.

**Stage 6 · First and second contact.** An approaching high pass draws the receiver, a potential marker and an available supporting player toward the projected contact. On the descent the best reachable player from each side can contest the ball. Reach, preparation time, approach distance, energy, heading and physical attributes matter. Keepers can claim or punch inside their area. A free contact counts separately from a duel.

A controlled header can lead to a shot, a headed layoff or a cushioned touch. Shots start at contact height and use the ordinary shot, block and save logic. A loose header, punch or clearance stays live until a player gains control or play stops. **Stats → High balls** records the contact and any second-ball winner. The [pass recorder](../analytics.js) counts a headed layoff as a separate pass and keeps its delivery type independent of tactical filters.

## Matched delivery check

The [trial script](execution-check.cjs) selects Silva’s existing cross to Ward and kicks immediately from identical starting positions. This isolates the delivery from the preceding decision. The engine plays the next five seconds. Each row uses the same 48 seeds, 2071–2118, for each of two deliveries. [All 384 trial results](execution-check-v07.json) are grouped by setup and delivery.

| Ward and marker | Ward first on floated ball | Headed shot from first contact | Northbridge recover loose ball | Eastport recover loose ball | Northbridge shoot within 5 s, floated | Ward receives low ball | Northbridge shoot within 5 s, low |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Target forward, heading 18, jumping reach 18 | 29 | 20 | 11 | 12 | 22 | 17 | 6 |
| Same forward, jumping reach 8 | 13 | 12 | 13 | 22 | 12 | 17 | 6 |
| Same 18/18 forward, Vale at 20/20 | 16 | 13 | 17 | 16 | 14 | 17 | 6 |
| Advanced forward, heading 9, reach 10, acceleration 19 | 7 | 5 | 22 | 20 | 6 | 13 | 14 |

Lowering only Ward’s jumping reach reduced his first contacts from 29 to 13. Low deliveries still reached him 17 times in each of those two setups. None of the 192 low crosses produced high contact. The advanced forward comparison changes both role and skills, so its result cannot isolate either.

“Ward first” includes unopposed headers. For example, the first row had 45 contested deliveries and three free contacts. Second-ball columns include only loose balls recovered during the observation window. A direct headed shot or controlled touch need not produce a loose ball. The five-second column counts trials with at least one Northbridge shot.

## Full matches

[Current results for 72 matches](execution-v07-samples.json) and [earlier results](roles-v06-samples.json) use the same default seeds, 2071–2106 and 7601–7612. Twelve fixtures swap the teams’ tactical defaults on seeds 2083–2094. Twelve more use specialist assignments on 2071–2082. All figures are match means for both teams combined, including added time. Completion is the mean of each match’s percentage.

| Sample | Shots | On target | Goals | xG | Passes | Completion | Live minutes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.6 defaults, 48 | 26.15 | 8.52 | 3.54 | 3.31 | 1,061.52 | 82.24% | 60.16 |
| 0.7 defaults, 48 | 30.60 | 10.19 | 3.73 | 3.92 | 973.75 | 80.78% | 59.30 |
| 0.7 swapped, 12 | 31.33 | 11.08 | 4.08 | 3.87 | 981.75 | 80.61% | 59.66 |
| 0.7 specialists, 12 | 33.58 | 11.50 | 3.92 | 4.15 | 894.33 | 77.80% | 55.59 |

| 0.7 sample | Aerial duels per match | Headed shots per match | Layoffs reaching intended player | Second balls won by original passing team |
| --- | ---: | ---: | ---: | ---: |
| Defaults | 9.46 | 1.60 | 153 / 178 | 310 / 599 |
| Swapped | 9.75 | 1.75 | 34 / 39 | 70 / 140 |
| Specialists | 19.75 | 2.92 | 42 / 56 | 126 / 252 |

The default lineups lack the specialist combinations for the new flank exchanges and prepared outlets. In the specialist group, Northbridge #2 held position, #8 played as a Mezzala and #9 as a Target forward. Eastport used a Wide outlet at #7, a Central outlet at #9 and Counterattack on regaining possession. Of **532 rotations started, 167 released the runner**. A release means the lane opened and the runner was free to go. It does not guarantee a pass. Of **290 passes to prepared outlets, 219 reached the intended player**. The group changed several instructions together.

### What remains uncertain

- The [working ranges](realism.md) are 23–30 shots and 2.5–3.5 goals per match. The default sample ranged from 17 to 43 shots and 1 to 9 goals. Attempts outside the area averaged 6.48 against a target of 7–11. Corners averaged 7.60 against 8–12.
- Crosses including cutbacks increased from 33.35 to 42.96 per default match. Attempts inside 10 m rose from 5.83 to 7.52, and outside the area from 6.25 to 6.48. Headed shots and close attempts can overlap. These comparisons do not isolate which change caused the increase.
- Northbridge averaged 19.96 shots against Eastport’s 10.65. The swapped group averaged 9.17 against 22.17. The tactical settings have a large effect with these two fictional squads. The groups have different sizes.
- Facing is a horizontal angle and aerial reach is an estimate. The model resolves one challenger per team at contact. The xG, decision and duel estimates have no measured external calibration.

## Browser replay and reproduction

The [90-minute replay with maps](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=heat) finished Northbridge 1–0 Eastport. The browser showed 32 shots, 42 high contacts, 61:49 live, and pass totals of 325/419 and 482/590. Of the 42 contacts, seven were contested. Park’s whipped cross at 01:00 set up Ward’s headed winner. The [replay test](../analytics.test.js) compares game state, logs and player decisions with recording enabled and disabled.

Run from the PitchLab directory with Node 26. The following commands leave the saved results unchanged.

```powershell
npm test
npm run check:execution
npm run benchmark:execution
```

For another saved run, supply a new filename to `node realism.js execution validation/my-execution-run.json`. [The match harness](../realism.js) checks motion, shot and save accounting, both sides’ duel counts, deliveries, recoveries and pass completion. [Scenario tests](../execution.test.js) cover blocked runs, loss of cover, transition resets, mirrored foot selection, timing and contact outcomes.
