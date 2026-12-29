# Role spacing in PitchLab 1.3

## What changes on the pitch

The club match now plans off-ball movements using five lanes in each team's attacking direction. A lane can contain multiple players at different depths. Each player starts from the position already chosen by his role, tactical instructions and current phase.

1. The carrier, intended receiver, coordinated runs, back-line rotations and cover jobs reserve their positions first. Players with more freedom choose around those reservations. Ties use a stable shirt order. All the players still move through the existing acceleration and turning model.
2. The engine compares the planned positions with where teammates are likely to be after the next few strides. When a conflict appears, the more flexible player considers staying put, moving across and taking a step forward or back. He weighs a clear pass, available space, a different angle, the cost of moving and his previous decision. Anticipation, teamwork, decisions and movement attributes affect those scores.
3. An advanced forward can keep the last line occupied while a number ten finds another angle. A false nine stays higher if nobody runs beyond. A box-to-box midfielder waits for two teammates to cover the middle. A full-back can stagger behind the winger. Tucked-in full-backs and half-backs keep their assigned stations. These checks operate on positions and duties, so they continue to work after a lineup change.
4. Out of possession, established pressure, tracking, marking, screening, recovery and outlet assignments have priority. Only a free defender holding shape can yield. Close play, goalmouth traffic, contested high balls, dead balls and fast transitions retain their own behaviour. Defenders can still be close to one another on purpose.

The five default relationships are preferences in metres. Team width, phase and the jobs on either side affect whether a player moves. A player can choose to stay if the alternative would break his instructions or weaken the middle.

| Relationship | Preferred gap |
| --- | ---: |
| Centre-backs | 12–20 m |
| Centre-back and defensive midfielder | 8–15 m |
| Midfielders | 8–14 m |
| Same-side full-back and winger | 10–18 m |
| Attacking midfielder and striker | 8–15 m |

[Watch Bellingham](http://127.0.0.1:5226/?lanes=1) or [watch Olmo](http://127.0.0.1:5226/?lanes=1&team=1&shirt=8). Press **T** to toggle the lane guides. A mint arrow shows how the selected player's planned target changed. The linked distance in the Inspector uses the live player positions.

## Paired full matches

The [measurement script](spacing-check.cjs) ran Real Madrid against Barcelona for 90 minutes with the default starters and variation enabled. Each of 48 seeds ran once per movement model. The first 24 seeds were 2071–2094 and the second 24 were 15001–15024. Both batches informed development. The separate forward movement preview was off. The original v1.2 snapshot and the spacing-off control agreed on the original measurements for all 24 initial seeds. [Full results](spacing-v13.json) include both batches, individual reception averages and recurring close pairs.

| Measurement | Spacing off | Spacing on |
| --- | ---: | ---: |
| Persistent crowding in possession | 2.348 | 0.754 |
| Persistent crowding out of possession | 64.085 | 42.732 |
| Of which at least one defender has a free shape assignment | 33.652 | 20.328 |
| Close attacking anchors, any duration | 17.437 | 2.877 |
| Available short passes per carrier | 1.943 | 1.956 |
| Two distinct passing angles | 47.42% | 48.78% |
| Open passing triangle | 45.86% | 47.29% |
| Team width | 53.64 m | 53.66 m |
| Team depth | 44.69 m | 44.67 m |
| Advanced possession with fewer than two covering players | 0.129% | 0.147% |
| Shots within 10 seconds of a regain per match | 2.44 | 2.75 |
| Shots per match | 21.46 | 22.77 |
| Expected goals per match | 2.88 | 2.84 |
| Goals per match | 1.50 | 1.54 |
| Fouls per match | 24.35 | 23.56 |
| Total dismissals across 48 matches | 4 | 7 |

**Persistent crowding fell by 68% in possession and 33% out of possession.** Both measures improved on all 48 seeds. The frequency of open triangles increased on 37 seeds. Changes in average width and depth were under 0.03 m. During Madrid's defensive phases, Mbappé and Bellingham spent about 185 seconds per match in persistent close contact, down from 387. Barcelona's de Jong and Lewandowski still spent 258 seconds close together, often when screening and marking overlapped. Those assignments can legitimately require players to stay close.

**There are trade-offs.** Both batches showed a rise in shots soon after regains. Four dismissals for denying a clear chance occurred with spacing on, compared with one before. Each setting also produced three second yellows. This small number of events does not establish a change in the long-term rate. The referee and shooting rules stayed unchanged. Finishing remains low relative to the model's own expected goals. The tests cover these two starting elevens and these tactics. Other shapes and role combinations need separate match samples.

**Forward involvement varied.** Mbappé received 10.48 passes per match, up from 9.54. Lewandowski went from 20.65 to 23.69, Vinícius Jr. from 33.79 to 36.56 and Raphinha from 34.38 to 30.10. Bellingham remained at 17.00. More space does not guarantee more touches. The script checked every player's receiving heatmap against completed receptions on the pass map.

### How to read the measures

- The top four rows count seconds for each pair per 100 seconds of sampled open play. Multiple pairs can overlap. The script samples every half-second, excluding restarts and the next three seconds, the first three seconds after possession changes, loose balls, shots and aerial contests.
- A close pair is two outfield teammates under 6 m apart, with both outside either penalty area and at least 6 m from the ball. The persistent count starts at the fifth consecutive sample, two seconds after they first appear close. The same player filters apply to close anchors. A free shape assignment excludes designated outlets and pivot screens.
- Short options are onside outfield teammates 5–22 m away with an estimated pass window of at least −0.12 seconds. Two options must have 30–140 degrees between them and be 5–26 m apart. A triangle also needs an open link in at least one direction between those receivers. These are estimated opportunities, independent of which pass the carrier actually chooses.
- Team size uses the attacking outfield players' furthest positions on each axis. Cover is measured when the ball has reached 60 m from the attacking team's own goal. At least two outfield players must be 3 m or more behind the ball. Rates pool the eligible samples across matches.

### Repeat the comparison

Run from the PitchLab directory in PowerShell with Node 26. The four intermediate files contain per-seed results and can be kept outside the project. The last command prints a comparison in the same format as the retained JSON.

```powershell
$dir = Join-Path $env:TEMP ("pitchlab-spacing-" + [guid]::NewGuid())
New-Item -Path $dir -ItemType Directory | Out-Null
foreach ($first in 2071,15001) {
  foreach ($mode in "baseline","default") {
    node validation/spacing-check.cjs . 24 $first $mode | Out-File -Encoding utf8 "$dir/$first-$mode.json"
  }
}
node validation/spacing-check.cjs --compare "$dir/2071-baseline.json" "$dir/2071-default.json" "$dir/15001-baseline.json" "$dir/15001-default.json"
```

Use `npm test` for the automated checks. The [spacing tests](../spacing.test.js) cover mirrored lanes, role changes, width instructions, central protection, late runs, fixed duties, player dismissals and deterministic playback.
