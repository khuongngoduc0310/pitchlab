# Forward involvement in PitchLab 1.2

**Madrid’s centre-forward gets very little service. Barcelona’s centre-forward gets much of his service too deep.** The control and reception totals on the maps matched the simulation records in all 48 runs.

## Watch the same starting XI

These links play seed 2071 at maximum speed. The receiving heatmap opens at full time. Closing it returns to the match report.

| Player | Default | Forward movement preview |
| --- | --- | --- |
| Mbappé | [Watch](http://127.0.0.1:5226/?spacing=0&minutes=90&seed=2071&speed=max&map=heat&team=0&shirt=9&activity=receive) | [Watch](http://127.0.0.1:5226/?spacing=0&minutes=90&seed=2071&speed=max&map=heat&team=0&shirt=9&activity=receive&support=1) |
| Lewandowski | [Watch](http://127.0.0.1:5226/?spacing=0&minutes=90&seed=2071&speed=max&map=heat&team=1&shirt=9&activity=receive) | [Watch](http://127.0.0.1:5226/?spacing=0&minutes=90&seed=2071&speed=max&map=heat&team=1&shirt=9&activity=receive&support=1) |

## What the maps measure

**Overall** shows time spent in each location. **On the ball** counts time in control. A **control spell** starts when a player gains the ball, including restarts and regains. Several contacts in one uninterrupted dribble are a single spell. **Receiving** counts completed passes at the actual receiver’s location. A heatmap’s colour scale reflects the concentration of activity. Use the counts to compare how much service players get.

## Matched 90-minute results

Each cell shows the default average followed by the preview average across the same 24 seeds and both halves including added time. Targeted passes use the intended receiver. Receptions use the actual recipient, who can differ. Final-third receptions start at least 70 m up the 105 m pitch. Mean depth is the average of each match’s mean reception distance from the player’s own goal line. Halfway is 52.5 m.

| Player | Targeted | Received | Control spells | Received in final third | Mean depth (m) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mbappé | 17.96 → 36.50 | 9.33 → 22.17 | 18.67 → 34.75 | 5.63 → 12.58 | 72.80 → 71.70 |
| Bellingham | 26.08 → 42.17 | 17.00 → 29.50 | 24.21 → 38.00 | 4.38 → 4.79 | 58.97 → 58.32 |
| Vinícius Jr. | 48.63 → 47.92 | 33.96 → 32.04 | 52.08 → 49.54 | 9.04 → 10.38 | 59.69 → 60.82 |
| Rodrygo | 54.88 → 53.17 | 48.33 → 46.42 | 73.17 → 73.08 | 2.54 → 3.29 | 49.57 → 50.31 |
| Lewandowski | 36.79 → 42.42 | 21.00 → 18.21 | 31.92 → 27.42 | 2.92 → 4.46 | 48.00 → 62.24 |
| Yamal | 24.08 → 26.71 | 17.92 → 19.75 | 39.25 → 42.17 | 6.25 → 6.33 | 64.56 → 62.69 |
| Raphinha | 45.58 → 47.29 | 35.58 → 35.88 | 54.75 → 54.71 | 12.75 → 13.46 | 69.09 → 69.82 |
| Valverde | 102.08 → 94.42 | 94.54 → 86.83 | 106.58 → 97.96 | 0.42 → 0.92 | 38.38 → 38.48 |
| Tchouaméni | 105.38 → 87.92 | 95.71 → 81.08 | 107.29 → 91.00 | 0.13 → 0.29 | 33.53 → 32.91 |

## What changed

- In Madrid’s 4-2-3-1, the advanced forward often stays directly behind a marker. The shadow striker is also told to wait behind him. In the preview these roles can move off a marker’s shoulder when there is a clearer passing lane and space to receive.
- In Barcelona’s 4-3-3, the centre-forward’s original target is capped at 14 m ahead of the ball even when leading the line. The preview measures a check back from the forward line instead. Lewandowski receives higher but controls fewer passes overall.
- A near-side inverted winger in the front line can shorten a long connection during build-up. Yamal’s average receptions increase modestly. Barcelona still favour the left.
- The preview adjusts off-ball positions. The passing decision, challenge rules, shot selection and heatmap event definitions are unchanged. No player is guaranteed a pass. Named training drills retain their original behaviour.

## Limits and reproduction

The initial 12 seeds were 2071–2082. Twelve new seeds, 2083–2094, then checked the same preview. On those new seeds Mbappé’s receptions changed from 8.83 to 22.75 and Lewandowski’s mean depth from 49.08 to 61.61 m.

Across all 24 pairs, shots per match changed from 21.75 to 27.38, goals from 1.75 to 1.92, and total red cards from 2 to 11. The card count needs a larger check. Scoring remains below [PitchLab’s working range](realism.md). These results describe one pair of lineups and tactics. They do not establish real-world targets for either player.

Run `node validation/forward-movement.cjs` from the project directory. The [comparison script](forward-movement.cjs) verifies every player’s control count against the engine and their reception count against the pass map, then prints results for each sample. The preview is optional through `?support=1&spacing=0` or `new Match({forwardMovement:true, roleSpacing:false})`.
