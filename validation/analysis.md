# PitchLab 0.5 match analysis

These replay numbers describe 0.5. The [0.6 role study](roles-v06.md) and [0.7 replay](execution-v07.md) record the later matches. In 0.7 the pass map can also filter first passes to prepared outlets and separate headed layoffs by delivery type.

## Replay check

The [analytics tests](../analytics.test.js) play the default 90-minute fixture twice using seed 2071, once with recording enabled and once with it disabled. The two runs produced identical player and ball states, match statistics, event and decision histories, defensive log, shot log and clock. The score of 0–0, 33 shots and 1,027 pass attempts match the earlier [0.4 baseline](realism-samples.json). This checks that recording preserved the simulation for this fixture. It does not measure real-world predictive accuracy.

Both halves had two minutes of added time. The clock ran for 94 minutes, including 3,587.7 seconds of live play. The recorder kept 18,868 weighted position samples for 22 players.

| Measure | Northbridge | Eastport |
| --- | ---: | ---: |
| Attempts | 392 | 635 |
| Completed passes | 308 | 536 |
| Incomplete passes | 84 | 99 |
| Possession lost after a pass | 54 | 49 |
| Progressive completions | 53 | 61 |
| Final-third entries | 18 | 13 |
| Penalty-area entries | 7 | 3 |
| Key passes | 16 | 12 |
| Expected assists | 1.78 | 0.98 |
| Recoveries | 62 | 67 |

For a quick manual check, select Northbridge in the network. Bennett to Costa opens 20 completions. Brooks to Ward opens 12, with seven in the first half. Their 43:36 through ball led to a shot rated at 0.29 xG that the keeper parried.

## Positions

- Each sample covers up to six 30 Hz simulation ticks. A change of owner, team possession or a stoppage cuts the sample short. Locations and role anchors are measured at the beginning of the interval. The heatmap weights them by live seconds in the selected interval. Only live movement contributes to distance. A time handle cutting through a sample assigns distance in proportion to the overlap.
- The team map includes the goalkeeper. The dot or shirt marks the mean position. Team distance and time in the opponent box are per-player averages. **On the ball** counts only time under player control. Team possession also includes the ball in flight. A touch means the start of a spell of control. A recovery is a change of team in live play, consistent with the match counter.
- Depth measures distance from the team's own goal line. Width measures distance from the line joining both goals. The outside quarters of the pitch are the wide lanes. The anchor gap is the time-weighted distance from a player's assigned formation position. Players can leave that position to press or support a run.
- Movement maps use time. Reception and recovery heatmaps count events at the player's position. Blue through red shows increasing concentration. Comparison panels use a shared intensity scale after normalizing by each panel's total time or count. Read the totals alongside the colours.
- A half includes its own added time. Custom windows include the start and exclude the end, except at the latest available instant. The pass and reception views filter by release time. The receiving heatmap filters by time of control. A pass crossing the window boundary can therefore appear in only one view.

## Passes

- The recorder follows the engine's pass counter, including passes from restarts. Offside decisions made before launch are excluded. A completed pass requires teammate control. The line ends at the ball's actual contact or exit position, or its current position if play is paused mid-flight. A pass still flying at a period whistle ends there. The receiver filter uses the actual recipient for completions and the intended target otherwise.
- A loose touch or deflection ends the pass. Waiting for subsequent control or a restart distinguishes a lost ball from a failed pass the team recovers. The overall losses total also includes direct dispossessions. Shots do not count as pass losses.
- Length is the straight-line distance travelled from release to the recorded endpoint. The main match stats use intended flight distance. Short passes travel under 12 m, medium passes travel at least 12 m and under 25 m, and long passes travel at least 25 m. Forward and backward passes change depth by more than 3 m.
- Progressive completions reduce distance to the centre of goal by at least 10 m, or 5 m from inside the attacking third. Entries must cross into the final third or penalty area. The pressure filter uses an opponent within 2.5 m at release. The completion estimate comes from the passer's decision.
- A key pass directly supplies the next shooter without an intervening player taking control or a break in play. An assist requires that shot to score. Expected assists are the sum of the linked shot xG estimates. These definitions are specific to PitchLab.
- A network shirt sits at the player's time-weighted mean location for the chosen possession state. Nearby numbers are separated slightly for legibility. Size represents completed passes sent and received. Arrow width and the minimum filter refer to one direction. The partnership summary combines both directions within the active filters.

Run `node --test analytics.test.js` for the recording and aggregation checks or `npm test` for all suites.
