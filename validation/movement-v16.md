# PitchLab 1.6 movement study

## Design

Phase 0 freezes the club fixture at `81ec891`. Both clubs use their 2026 squads and 4-2-3-1 tactics. The [baseline](movement-v16-before.json) records 48 development matches on seeds 2071–2118 and 48 separate checks on 8101–8148. Each match lasts 90 minutes plus simulated stoppage time. The files include totals, pooled rates, both teams and one row per seed. The trial on an empty pitch uses fixed attributes and targets. These are simulation comparisons. They do not establish a real-world target for turning or scoring.

Run from the project folder with Node. Use `--root PATH` to measure a separate checkout with the same scripts. Worker count changes scheduling only. Set `--count 1` to inspect a single seed.

```sh
npm run check:movement
node validation/realism-metrics.cjs --start 2071 --count 48 --workers 7 --minutes 90
node validation/realism-metrics.cjs --start 8101 --count 48 --workers 7 --minutes 90
```

- A sustained backwards sprint requires an outfield player moving over 5 m/s while the torso faces more than 120° away for ten consecutive live ticks. Each streak counts once. A change of ownership status or a stoppage resets it. Separate counts track the carrier and everyone off the ball.
- Distances integrate outfield speed during live play. Sprint seconds sum across players. The isolated turn time ends when speed along the requested direction reaches 80% of the starting sprint. The sideways offset when travel first comes within 15° of the requested direction describes the corner. The jockey trial measures speed after 0.4 s.
- Running releases exceed 3 m/s. Ordinary passes exclude headers and named restarts. Open-play foot shots exclude headers, penalties and named restarts. Decision and release angles use the intended shot target and torso. Setup starts when a player chooses an action. Waiting time starts when the player receives the ball. Quick passes take less than 0.5 s from receipt. Same-tick passes are a subset. An offside whistle before flight creates no pass.
- Pressure means an opponent within 3 m at release for passes and at contact for first touches. A fast arrival exceeds 16 m/s horizontally. Contact losses count loose heavy touches divided by those plus controlled low teammate passes in each group. These exclude keepers, immediate redirects, named restarts, aerial flights and heights at or above 0.35 m. A snap is a ball displacement of at least 1 m during a successful reception.
- Interceptions here require direct control by an opponent. Deflections remain separate. Outside-box and headed shot groups can overlap. Save fraction uses saves divided by saves plus goals. Rates with empty denominators return zero. Check the counts before interpreting them.
- Match physics and the clock retain their match-wide random streams. Existing decisions and dribble touches retain separate streams per player. Reception, delivery and finishing have independent seeded streams reserved for future work. Movement draws no random numbers. The diagnostic observer reads the simulation and reconciles its pass counts with both teams' match statistics.

## Phase 0 observations

On development seeds the original build averaged 52.8 sustained backwards sprints per match, 52.6 of them off the ball. Only 1.0% of ordinary passes left the player above 3 m/s. On seed 2071 there were 54 sustained backwards sprints and 438 of 803 eligible receptions displaced the ball at least 1 m. The latter is a baseline for later first-touch work.
