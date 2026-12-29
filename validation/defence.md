# PitchLab 0.2 defensive checks

The baseline is PitchLab 0.1. Both versions use fictional squads. The figures describe the simulator’s own behaviour. They do not establish realism or parity with another engine.

## Default tactics

Each model played 20 matches of ten simulated minutes using seeds 2071–2080 and 3201–3210. The same seed starts each pair. Once an action changes, the two matches can take different paths. The percentages pool simulation ticks across matches.

| Measure | 0.1 | 0.2 |
| --- | ---: | ---: |
| Live ticks with an outfield player in possession | 237,116 | 250,618 |
| Active press during those ticks | 95.3% | 70.8% |
| All pressers trailing the carrier during an active press | 72.9% | 8.6% |
| Defender level or goal-side within 3 m | 6.8% | 24.7% |
| Defender within 3 m in any direction | 50.4% | 43.9% |
| At least two defenders assigned to the same runner | 18.0% | 0.0% |
| Shots across both teams | 539 | 127 |
| Goals across both teams | 81 | 18 |

Defenders stayed between the carrier and goal more often. They also pressed less often and gave up more space at times. The drop in shots is large. Further tuning should check whether attackers have enough ways past a settled block and whether pressure in the attacking third fits the selected tactics. The action rate remains high for a full-length match.

| Seed range | Pressers trailing, 0.1 → 0.2 | Goal-side within 3 m, 0.1 → 0.2 | Shots, 0.1 → 0.2 |
| --- | ---: | ---: | ---: |
| 2071–2080 | 73.1% → 9.2% | 6.7% → 24.2% | 277 → 69 |
| 3201–3210 | 72.6% → 8.0% | 6.9% → 25.2% | 262 → 58 |

## How to reproduce the measurements

Run these commands in the PitchLab folder with Node. The first command runs the default game and two experiments with both teams’ pressing sliders at 0 and 100. The second runs the additional seeds with default tactics only.

```sh
npm test
node compare.js ./engine.js 2071 10
node compare.js ./engine.js 3201 10 --default
```

The [recorded data](defence-samples.json) contains per-seed counts and summaries for both versions. The first command argument accepts a different PitchLab engine module for comparison. The 0.1 rows preserve the pre-change run. The shipped application runs 0.2.

- **Sampling** uses the pitch coordinates after every simulation step at 30 Hz. It skips stoppages, goalkeeper possession and balls in flight. No screen offsets are involved.
- **Pressing** counts ticks with at least one outfield defender executing a press plan. That includes jockeying, closing down and challenges. A trailing press means all active pressers are more than 0.5 m behind the carrier along the direction of attack. Only active pressing ticks enter that denominator.
- **Goal-side pressure** counts ticks when any outfield defender is at most 3 m from the carrier and level or closer to the defended goal line. All sampled possession ticks enter the denominator, including times without an active press. It measures longitudinal position and proximity, not whether a particular shot was blocked.
- **Duplicate marks** count ticks where two or more marking plans target the same attacker. **Shots** and **goals** use full match totals, including the intervening flights and restarts.
- **Tackle statistics** changed with the underlying model. In 0.2, starting a challenge counts as an attempt even if the carrier passes before contact. Tackles won include knockaways that either side can recover. The two versions’ tackle counts use different event rules.
- **Sensitivity** on seeds 2071–2080 with 0.2 shows active pressing on 58.2% of sampled ticks at minimum pressing and 75.9% at maximum. The line of engagement remains a separate control.

## Live checks

A complete three-minute match ran in the browser at 16× speed through half-time, full-time and restart. Tests also exercised the role lock, changing the pressing trap, specific marking, threat overlays, challenge history and tactical persistence. Desktop and narrow layouts were checked from 320 to 1920 pixels. A separate 90-minute simulation of seed 2071 reached full-time with finite positions and energy. It finished 4–2 with 53 shots and 710 challenge attempts across the teams, illustrating the pace of this experimental model.
