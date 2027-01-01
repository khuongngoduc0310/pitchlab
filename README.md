# PitchLab 1.6

PitchLab is an independent 11v11 football simulator. The default match is **Real Madrid vs Barcelona**, with both clubs using their own **4-2-3-1** tactics in and out of possession. Players still rotate, press and recover as play develops. **Teams** lets you choose any two men's clubs from the Premier League, La Liga, Ligue 1 or Bundesliga and edit their lineups and tactics; Real Madrid and Barcelona keep their curated 2026 squads.

Play the published build at [khuongngoduc0310.github.io/pitchlab](https://khuongngoduc0310.github.io/pitchlab/), or run `npm start` with Node and visit [the match](http://127.0.0.1:5226/). The default is two five-minute halves. The default curated match also works by opening **index.html** directly; the club picker loads its static squad files over HTTP, so use the server or Pages for other clubs.

## Watch a turn

Open [Analysis at seed 2071](http://127.0.0.1:5226/?seed=2071&view=analysis), select an off-ball runner, then press **Space** to pause. Use **Shift + →** to advance one tick. With **Options** enabled, the shirt edge shows body orientation, the cyan diamond shows gaze and the violet dot shows the direction of travel. The dot disappears below walking speed when the direction becomes unstable. The Inspector reports the angles relative to the chest.

Outfield players can glance back while running, slow down into a turn and plant before reversing a sprint. Defenders can face the ball while shuffling or backpedalling. A player with open shoulders can keep moving through a pass or shot. Aiming back across a run takes longer. [The movement study](validation/movement-v16.md) compares two sets of 48 matches before and after phases 0 and 1.

## Watch a first touch

Open [Prepare the counter at seed 2071](http://127.0.0.1:5226/?scenario=outlet&seed=2071). The drill starts paused with Eastport #7 Cruz selected. Step with **→** to 5.10 seconds, then use **Shift + →** to watch him meet the pass and bring it under control. At 5.40 seconds, **Inspector → Movement** shows a clean touch on a 24.4 m/s pass and 0.2 seconds to settle. The readout lasts up to three seconds of play.

A stretched touch buys a nearby defender time to challenge. A heavy touch, deflection or lost dribble leaves the ball in play for either team unless it crosses the line. Pressure, movement, body angle, delivery and player skill all affect the outcome. See the [phase 2 results](validation/control-v16.md) or run `npm run check:touch` for paired trials.

## Watch a one-touch pass

Open [Analysis at seed 2078](http://127.0.0.1:5226/?seed=2078&view=analysis) with the default teams and **Follow ball** on. Pause just before 11 seconds. Step with **Shift + →** to 11.07 seconds. Huijsen redirects the ball to Tchouaméni on his first touch. **Inspector → Movement** shows the driven pass leaving at 19.0 m/s.

The readout shows how far the kick fell short or ran long, then how far it missed sideways. Positive direction is right of the intended line as viewed by the passer. For the measurements and limits see [Phase 3 passing](validation/passing-v16.md). Run `npm run check:passing` for the controlled trials.

## Watch a first-time finish

Open the [10-minute shot map at seed 2074](http://127.0.0.1:5226/?seed=2074&minutes=10&speed=max&map=shots), select **00:20 Bellingham Goal** and turn off **All paths**. Bellingham meets the ball first time from 11.7 m. The keeper has 0.24 seconds to move after reacting. The driven ball crosses the line 0.4 m left of centre.

Select an open-play foot shot to see strike quality, body turn, running speed and whether the player shot first time. Strike quality describes contact. The separate xG estimate describes the scoring opportunity. See the [Phase 4 finishing results](validation/finishing-v16.md) or run `npm run check:strike` to compare controlled attempts.

## Live 2D views

Use the buttons below the pitch or the number keys. Switching views leaves the clock, ball and player decisions alone. Each view keeps its own layer settings until you reload the page. **Layers → Restore defaults** resets the current view.

| View | What to look for |
| --- | --- |
| [1 · Watch](http://127.0.0.1:5226/?view=watch) | The default. Gold marks the carrier. The closest opponent appears within 5.5 m. On a pass, look for the passer and intended receiver. Click a shirt or name to pin a player in green. |
| [2 · Tactical](http://127.0.0.1:5226/?view=tactical) | The selected team's formation lines, both sides’ attacking runs when in possession, the onside limit and intended passes. Choose the team in **Layers → Team shape** or **Tactics**. Try [Barcelona](http://127.0.0.1:5226/?view=tactical&team=1). |
| [3 · Analysis](http://127.0.0.1:5226/?view=analysis) | Both shapes and the Inspector's decision arrows. Turn on **Targets**, **Cover** or **Runs** in Layers. **Defence** opens the pressing overlay. **Shift + →** advances exactly one simulation tick. |

**Player positions.** A shirt's centre stays on its pitch coordinates, even in a duel or a free-kick wall. Shirts shrink in tight spaces to a readable compact size, and compact shirts keep their numbers. Priority labels use leader lines and perimeter placement in crowds, and crowded areas also name nearby teammates and opponents. **Layers → Player names** offers Contextual, All players or Off. All players hides secondary names that would cover a player, the ball or a higher-priority label.

**Ball movement.** When a player controls the ball, its icon can sit just outside the shirt. A short gold line and dot mark the contact point when the icon moves clear of it. During flight, the shadow stays at ground level and the ball rises with simulated height. The fading trail shows the last six recorded positions of that delivery.

**Timing.** The live view blends player movement, facing and ball position between adjacent ticks at the display refresh rate. It stays up to one tick behind the simulation while playing. Pause or step to see the exact tick. Possession changes, restarts and jumps cut directly to the new position. Max and event searches still run in batches.

## Follow an attacking run

[Pause on the first open run](http://127.0.0.1:5226/?runs=next) or [watch a full match with Runs enabled](http://127.0.0.1:5226/?minutes=90&seed=2071&runs=1). Press **R** to toggle Runs. **Next run** plays forward until a passer sees an open pass to a new runner, then pauses and selects that player. A passer can still prefer to dribble or choose someone else. Click **View** in the Inspector to switch between the runner and the passer. Press **→** to advance 0.3 seconds.

- **Green** marks an attacking run and **blue** marks support. The small ring shows the intended destination. A runner can brake short of it while waiting for the pass.
- A **yellow dashed arrow** points to the estimated meeting point. It can appear even if the passer chooses a different option. The vertical dashed line is the onside limit at the latest shape update. The engine checks the actual positions again at the kick.
- **Red** marks a blocked route, an offside position or a run being called off. The Inspector explains why. Turn off **Options** to hide the separate decision arrows.

Open **Stats → Attacking runs** or **Review runs** in the Inspector for both teams' totals and the latest 64 movement events. A one-two or third-man move counts as completed only when the intended runner receives the second pass. The **Pass map** identifies the type of run for a pass aimed at a recognised runner.

Club matches use all three stages by default. Compare [v1.3 movement](http://127.0.0.1:5226/?attack=0), [stage 22 runs](http://127.0.0.1:5226/?attack=22&runs=1) and [stage 23 passing](http://127.0.0.1:5226/?attack=23&runs=1) with the same seed. Stage 22 pauses at acceleration because the passing model starts in stage 23. [The validation report](validation/attack-v14.md) explains the stage comparisons and limitations.

## Watch players make space

[Follow Bellingham](http://127.0.0.1:5226/?lanes=1) or [follow Olmo](http://127.0.0.1:5226/?lanes=1&team=1&shirt=10). Press **Space** to pause and **→** to advance 0.3 seconds. Click any player and toggle **Targets** with **T**.

- Four dashed lines divide the pitch into five lanes. Left and right follow the selected team’s attacking direction. The highlighted strip shows the reserved lane. Diamonds mark formation anchors.
- A mint arrow runs from the original target to an adjusted one. **Inspector** shows the current lane, planned lane and actual distance to the teammate involved. Click that teammate’s name to follow them. Without an adjustment the readout shows the nearest outfield teammate.
- The players retain their jobs. For example, when the striker and attacking midfielder want the same pocket, the striker can keep the last line occupied while the midfielder offers a different angle. A free defender can shift beside a teammate who is tracking a runner.

Role spacing runs by default in club matches. [Disable role spacing](http://127.0.0.1:5226/?spacing=0) for comparison. The separate [forward movement preview](http://127.0.0.1:5226/?support=1&lanes=1) also supports the guides. Fixed teaching scenarios and lab fixtures retain their own positioning rules. All fixtures use the same outfield turning model. Read [the full-match comparison](validation/spacing-v13.md) for the assumptions, results and remaining limitations.

## Pick a team

Open **Teams** to choose two clubs from the Premier League, La Liga, Ligue 1 or Bundesliga. The picker filters by league or club name, swaps sides if you pick the club already used by the other team, and **Apply & restart** starts a fresh match with valid default elevens. Only those four men's top divisions are included. The club index and squads live in `data/` and are generated from the local player database by `node scripts/build-clubs.cjs --source <path-to-players.json>`; no save paths or source metadata are copied. Real Madrid and Barcelona are served from the curated 2026 squads in [squads.js](squads.js).

Open [Squads](http://127.0.0.1:5226/?squads=1) to choose players for either selected club. Pick a reserve to replace a starter or choose another starter to swap their slots. **Apply & restart** begins a new match. Closing the panel cancels the changes. **Default XIs** restores the original selections in the editor. Press **N** to cycle through name settings during play.

| Club | Goalkeeper | Back four, left to right | Midfield | Attack |
| --- | --- | --- | --- | --- |
| Real Madrid | Courtois | Cucurella, Huijsen, Konaté, Valverde | Tchouaméni, Camavinga | Diomande, Bellingham and Güler behind Mbappé |
| Barcelona | Joan García | Balde, Eric García, Cubarsí, Koundé | Rodri, Pedri | Gordon, Olmo and Yamal behind Raphinha |

Numbers 1–11 identify tactical slots. Instructions, marking assignments and roles stay with each slot. Ratings, familiarity and traits follow a player when two starters trade places. A reserve enters with their original profile. To keep your selections between visits, use **Tactics → Saved tactics**.

The curated squads in [squads.js](squads.js) are a selection from the local player database snapshot. The player IDs, ratings, positions and preferred feet come from the save, except **Yan Diomande**, whose profile is a curated PitchLab addition. The starting elevens, team tactics, roles and traits are PitchLab choices. The simulator uses first touch and dribbling for control, and marking, positioning and tackling for its combined defensive rating. The default curated match needs no network or game files; other clubs load the static files under `data/`.

The [original fixture](http://127.0.0.1:5226/?fixture=lab), teaching scenarios and historical benchmarks use Northbridge and Eastport. Scenarios pause the club match. **Return to match** resumes it with its lineups intact.

## Watch the defence rotate

Open one of these scenarios at seed 2071. Press **→** to advance 0.3 seconds or **Space** to play. The **Cover** layer is on by default in all three drills. Press **C** during a regular match to turn it on.

| Drill | What to watch |
| --- | --- |
| [Build a back three](http://127.0.0.1:5226/?scenario=backthree) | #2 Hart tucks in, #4 Rhodes shifts centrally and #5 Bennett protects the far channel. Watch #3 Hale wait, then run up the left. Try dragging a defender into Hart’s path before starting. |
| [Two inverted full-backs](http://127.0.0.1:5226/?scenario=twinbacks) | Both full-backs narrow into a compact four. Change #4 Rhodes to **Stepping centre-back** before playing. He waits for the other three to cover before joining Costa. |
| [Two wing-backs without a half-back](http://127.0.0.1:5226/?scenario=wingbacks) | Hale covers the left as Hart goes forward. After eight steps the opposition has dropped off and both flanks can advance. Compare **Keep an extra player back** and **Release both sides** in the attacking plan. |

The solid mint line connects the defenders. The dashed gold line connects the midfield screen. Arrows point toward assigned positions. **Forming · 3–2** means three defenders and two midfielders are taking up their positions. **Set** means they meet the spacing and cover checks. The numbers describe the cover behind the attack, excluding the goalkeeper.

Select a number in **Inspector** to see the player’s job. **Visualise positioning** opens the live tactical board. **Next loss** plays to Northbridge’s next turnover with cover assigned and pauses. In the back-three example it stops at 00:13. Select #5 Bennett to see why he protects the inside channel while Hale gets back.

See the [rotation report](validation/rotations-v11.md) for the decision rules, measured changes, trade-offs and test commands.

## Try aerial defence and shooting

Open a scene with seed 2071. Use **→** to step 0.3 seconds at a time or **Space** to play. Select **Targets** to see the expected arrival and the keeper’s intended route while the cross is in flight.

| Scene | What to compare |
| --- | --- |
| [Catch or punch](http://127.0.0.1:5226/?scenario=punch) | Eastport #1 Oscar Dale punches clear. Choose **Replay**, select Dale in the Inspector and open **Player attributes and instructions → Foot & skills**. Raise **Handling** from 3 to 15, apply and play again. Dale now catches the same corner. |
| [Contested header](http://127.0.0.1:5226/?scenario=aerial) | Watch Silva cross and Ward compete with Vale. The keeper stays back. Open **Stats → High balls → Headed shots** to inspect the direction, release speed and contact quality. |
| [Second ball](http://127.0.0.1:5226/?scenario=aerial) | Move Eastport #4 Vale from (94, 32) to (92, 27) before starting. Vale heads Silva’s cross clear and the players compete for the loose ball. |
| [Shoot or pass](http://127.0.0.1:5226/?scenario=opening) | Ward finds Brooks while Vale screens the goal. Drag Eastport #4 Vale behind Ward and away from the lane before pressing Play. Compare Ward’s shot and pass choices in Inspector. |

**Stats → High balls** shows who challenged, where the keeper planned to go and where the ball was actually met. Try a [full match with keeper decisions](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&map=keeper), a [header review](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&map=headers) or a [shot map](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&map=shots). These links open the report at full-time. See the [1.0 validation report](validation/finishing-v10.md) for the comparison with 0.9 and the new test seeds.

## Try set pieces, fouls and cards

Use **Tactics → Set pieces** to edit both teams. The preview always shows the attacking team going up. Choose a side of the pitch or a free-kick position to preview a different situation. **Apply changes** saves the routines and takers for this match. The location of the next restart depends on play.

| Example | What to watch |
| --- | --- |
| [Corner editor](http://127.0.0.1:5226/?scenario=corner&pieces=1) | Switch from far post to short. Choose Eastport and **Defend corners** to compare zonal, mixed and man-to-man marking. |
| [Free kick](http://127.0.0.1:5226/?scenario=freekick) | Watch Brooks shoot over a four-player wall. Try **Cross** or **Short** from the same spot. |
| [Penalty](http://127.0.0.1:5226/?scenario=penalty) | Change the taker. Watch the keeper on the line and the other players move in after the kick. |
| [Advantage](http://127.0.0.1:5226/?scenario=advantage) | Step through the challenge on Ward. Check the decision and any delayed booking in the referee report. |
| [Last defender](http://127.0.0.1:5226/?scenario=denial&report=1) | Close the report and move Eastport #5 Fox into the space between Ward and goal at the opening frame. Compare the decision on #4 Vale. |

The first three scenes start ready for the kick. Press **Space** to play or step forward eight times to see the release. Hover over a player during setup to see their job. A yellow badge marks a booked player. A dismissed player leaves the pitch and the team continues a player short.

**Stats → Referee report** lists fouls, cards and set pieces. Filter by the team committing fouls or taking restarts. [Play seed 2085 at Max](http://127.0.0.1:5226/?minutes=90&seed=2085&speed=max&map=referee) to see a second yellow and open the report automatically at full-time. See the [0.9 validation report](validation/pieces-v09.md) for the rules, limits and historical comparison.

## Explore the tactical visualiser

[Open Northbridge’s back three](http://127.0.0.1:5226/?scenario=stepup&board=1) or [plan Eastport’s shape](http://127.0.0.1:5226/?team=1&board=1). During a match, use **Tactics → Tactical visualiser**. Both teams attack to the right in this view.

1. Choose **On loss**, select a shirt and move the slider from attack to defence. Click the grass or pick one of nine zones to change the ball location. **On regain** reverses the trip. The distance and time estimate a straight run between two projected positions.
2. Compare **In possession** and **Out of possession**. Choose a formation, then **Swap in this phase**. For example, swap #4 Rhodes with #6 Costa in defence and check who plays at the back in attack. Each formation remembers its own assignments. The goalkeeper stays in goal.
3. Toggle **Role fit** to compare the shirts. Select a player to see available roles ranked by four attributes and familiarity with that position. Edit familiarity from 1 to 20. It affects movement and reaction time in the match. The score itself is advice.
4. Click a warning to inspect the player involved. **Reset edits** restores the original plan. Close to discard the draft or **Apply changes** to use it for the selected team.
5. Choose **Live** or **Inspector → Visualise positioning** for the paused match. The arrows show each player's current target. Switch back to a projected shape to edit.

### Three moves to try in 0.8

Start with the original positions, then replay after changing the cover or the available space. Each scene starts paused.

| Scene | What to watch |
| --- | --- |
| [Step out of a back three](http://127.0.0.1:5226/?scenario=stepup) | #4 Rhodes steps into midfield when two defenders remain behind. Move #6 Costa ahead of the ball and check Rhodes’s decision again. |
| [Cross the near post](http://127.0.0.1:5226/?scenario=poacher) | #9 Ward attacks the near post. Put a defender in his path and watch him wait on the shoulder. |
| [Release the second striker](http://127.0.0.1:5226/?scenario=partners) | #10 Park runs beyond Ward when Ward occupies the centre-backs. Close the channel to see Park support him instead. |

The [0.8 report](validation/planning-v08.md) explains all 15 new roles, the fit and timing estimates, and the results of 84 full matches.

## Try the moves introduced in 0.7

Each link opens a paused scene with seed 2071. Press **Space** to play, or **Right arrow** to advance by 0.3 seconds. Click a shirt to follow that player. **Replay** keeps edits to positions, roles and skills.

| Scene | What to watch |
| --- | --- |
| [Trade places on the right](http://127.0.0.1:5226/?scenario=exchange) | Watch #8 Brooks wait for #7 Silva to move inside. After five steps, Brooks can go around him with #6 Costa covering. Drag a defender into the outside lane before the first step to block the exchange. |
| [Prepare the counter](http://127.0.0.1:5226/?scenario=outlet) | Follow Eastport #7 Cruz while Northbridge attack. Stone intercepts a pass from Brooks and finds Cruz. After 13 seconds, open **Stats → Pass map**, select Eastport and set **Show** to **Outlet passes**. |
| [Contest a floated cross](http://127.0.0.1:5226/?scenario=aerial) | After ten steps open **Stats → High balls** and expand Ward’s header. Replay with a low cross, a different preferred foot for Silva or a lower jumping reach for Ward. |
| [Play to the target forward](http://127.0.0.1:5226/?scenario=knockdown) | Rhodes plays over the press. Watch #9 Ward meet the ball and #8 Brooks come underneath. The pass map records both the lofted pass and the headed layoff. |

The [0.7 results](validation/execution-v07.md) compare 384 crosses and 72 full matches, with totals from the earlier engine alongside them.

## Watch roles change during play

These three presets demonstrate the earlier role changes. Follow the partner link in the Inspector to see the other side of a decision.

| Example | What to watch |
| --- | --- |
| [When to invert](http://127.0.0.1:5226/?scenario=rotation) | #2 Hart starts wide for the goalkeeper. As the ball moves forward, #7 Silva holds the touchline and #6 Costa makes room for Hart to step inside. Watch the outlined target as well as the shirt. |
| [Two Half-backs](http://127.0.0.1:5226/?scenario=pair) | #6 Costa drops between the centre-backs while #8 Brooks stays in front. Move Costa higher than Brooks before pressing Play to change who drops. |
| [Deny the next pass](http://127.0.0.1:5226/?scenario=press) | In Defence, choose the green **D** row. Eastport #8 Stone closes a possible pass to Park while Vega pressures the ball. Press D to return to the unit view. |

See the [0.6 role checks](validation/roles-v06.md) for the original comparisons.

## Watch a full match

Open [90 minutes with Stats](http://127.0.0.1:5226/?minutes=90&seed=2071&tab=stats&speed=8) or [run straight through at Max](http://127.0.0.1:5226/?minutes=90&seed=2071&tab=stats&speed=max). **Seed → Match length** changes the duration. **Shuffle** picks a new seed. The Max setting advances the same engine in small batches, so you can still pause or change tactics.

Select **Stats → Shot map** during play or [run a full match and open the map](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&map=shots). Both teams attack toward the top. Larger circles show higher xG and a white centre marks a goal. Select a circle or a history row to highlight its flight in green. Switch **All paths** off to isolate it.

The arrow follows the ball from release to the goal line, a block, a keeper touch or the current position of a live shot. A parry that goes in shows both the touch and the crossing. The label gives height and lateral position from the attacker's perspective.

Expand **How is this xG calculated?** for the selected shot's numbers. PitchLab uses a heuristic estimate at release. For distance `r` in metres, it starts with `0.98 / (1 + exp((r − 8) / 5.7))` and adds a bonus of up to 0.55 for goal space left by the keeper. It checks nine paths across the goal for defenders. It multiplies the sum by the relative opening angle raised to 1.5, by `0.24 + 0.76 × clear fraction` and by `1 − 0.55 × pressure`. Pressure rises linearly from zero at 5 m to one at contact with the nearest opponent.

The engine limits that base to 0.002–0.94, then multiplies by `0.36 + 0.56 × contact quality` for headers or `1 − 0.16 × body strain − 0.08 × pressure` for kicks, with the kick multiplier limited to 0.67–1. Penalties use 0.76. Team xG sums the unrounded estimates. The simulated flight and actual contacts determine the result independently. These estimates have not been calibrated against real shot data.

The 90-minute clock includes added time in each half. By default the viewer speeds through long stoppages. Turn **Speed up breaks** off in match setup for continuous playback at the selected speed. This changes viewing time only. Shorter demonstrations compress the simulated breaks themselves and end at the selected minute.

Open **Stats → High balls → First contacts** for first touches, including unchallenged headers and keeper claims. Select an entry to see the intended recipient, reachable opponents, height, estimated chance of winning a duel and any subsequent loose-ball recovery. A headed layoff counts as a new pass. A clearance leaves the ball live until someone takes control or play stops.

The [original full-match study](validation/realism.md) compares the 0.4 match model with the earlier 89-shot match, tests fresh seeds and checks the effect of team settings.

## Read the maps

Open **Stats** during play or after the final whistle. The thumbnails update during play. Opening a map pauses the clock so every view covers the same passage of play. Close it to return to the previous playback state. Choose a team and player, select a half or drag the time handles. Both teams attack to the right by default. Clear **Both attack right** for the live pitch orientation.

**Control spells** count each gain of control once, including multi-touch dribbles. **Passes received** and **In final third** isolate passes that reached the player. Select **Activity → Receiving** to map the actual reception locations. See the [24-seed comparison and optional forward movement preview](validation/forward-movement.md).

These links replay seed 2071 at Max and open the selected view at full-time.

| View | What to try |
| --- | --- |
| [Heatmap](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=heat) | Choose #9 Mbappé and compare **In vs out** or **Role anchors**. Compare two players or halves on a shared colour scale. Activity also includes time on the ball, receptions and recoveries. |
| [Pass map](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=pass) | Select Real Madrid and choose a player to inspect their passing choices. Use **Filters → Type** to isolate headed layoffs. |
| [Receptions](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=receive) | Choose a receiver. Select a dot to trace the ball back to its source. |
| [Network](http://127.0.0.1:5226/?minutes=90&seed=2071&speed=max&tab=stats&map=network) | Choose a position basis, select a shirt to isolate the player and use **Minimum passes** to hide infrequent links. Select an arrow or a ranked pair to open its completed passes. |

Positions and actions are recorded in memory for the current match. A restart or reload starts a fresh record. Matches played in older builds need a replay. See the [map definitions and replay checks](validation/analysis.md) for the sampling method, statistics and limits.

## Watch the same attack two ways

Open **Scenarios → Overlap on the right → Compare runs**. Press **Play both** or scrub the time slider. The two runs use default roles, seed 2071 and the same starting positions. Only Northbridge’s right side changes. Compare #2 Hart’s position with #7 Silva’s after two seconds.

- With **Overlap**, Hart takes the touchline. Silva can carry inside and Costa shifts to cover.
- With **Underlap**, Hart moves through the inside channel. Silva has more room to carry wide.

For a live experiment, close the comparison and choose **Tactics → Attacking plan → Right side**. Press **Replay** to use the same starting positions. The comparison overlay always uses the default example.

With the server running, [open the comparison](http://127.0.0.1:5226/?scenario=flank&compare=1) or [start with an underlap](http://127.0.0.1:5226/?scenario=flank&rightRun=Underlap).

## Set up a team

1. Select Northbridge or Eastport in **Tactics**. Choose the formations for both phases.
2. Open **Roles & instructions**. Select a shirt and switch between **In possession** and **Out of possession** to assign independent roles. Both goalkeepers have role choices too. The formation board faces up. The match pitch keeps Northbridge attacking right.
3. Combine movement, passing length, passing risk, dribbling, receiving, shooting and crossing settings. Role defaults appear in each field. Green fields indicate role locks. Your previous preferences return when the role allows them. Edit multiple players before choosing **Apply changes**.
4. **Attacking plan** controls build-up, tempo, runs, passing, creativity, the final third, regains and keeper distribution. **Defensive plan** controls engagement, line behaviour, defensive width, traps, challenges and the response to losing the ball. Attacking width and defensive line have separate sliders on the main panel.
5. **Saved tactics** offers three quick changes for the selected team and three browser storage slots for complete setups. Save captures both teams, formations, phase assignments, position familiarity, roles, instructions, traits, foot, skills, set pieces and variation. Loading restarts the match or scenario with the current seed. The match clock, score and disciplinary record are excluded. The file and server versions can have separate storage.

Roles are remembered per player and position. An incompatible formation change selects an eligible role. Personal preferences stay with the player. Each player has one editable trait. Keepers also have reflexes, handling, reach and one-on-ones. Preferences affect available actions and their appeal. A field lock sets a role requirement. For example, a holding midfielder can support nearby passes while staying behind a run. **Stay on feet** excludes slides.

Open the sliders beside a player’s name, then **Foot & skills · edit**. Choose Right, Left or Either and edit nine ratings from 1 to 20. These cover weaker foot, first touch, technique, composure, off the ball, acceleration, crossing, heading and jumping reach. Older setups use the player’s defaults for missing ratings.

## Experiment without losing the match

**Scenarios** parks the current live match. Eight scenes use your tactics. Twenty presets start with example tactics. In all but the four arranged restarts, drag shirts before playing to change starting coordinates. Play, pause or step forward. **Replay** keeps your changes. **Reset positions** restores the original coordinates in editable scenes. **Return to match** restores the parked match and tactics. Save any experimental setup you want to keep.

- **A forward drops short** lets you pair #9 as a False nine with #7 as an Inside forward. The forward drops and the runner looks for an open channel. A defender can block it.
- **Build against pressure** and **Inverted full-back** show how distribution and positioning affect early passing options.
- **Counterattack** and **Defend a turnover** let you compare securing possession, releasing runners, regrouping and counterpressing.
- **Cross or cut back** and **Break down a low block** start in the final third. Compare cross type, width, receiving movement and shooting frequency.

## Inspect a decision

The short arc on each shirt shows which way the player faces. **Options** draws the chosen action and alternatives. The Inspector reports the foot and turn required when choosing a pass or shot. With **Targets** on, a dashed gold circle marks the projected meeting point for a high delivery. The actual contact depends on who gets within reach as the ball descends.

Click a shirt to pin that player, or use **Follow ball**. Select a choice to compare the player's decision, passing margin and tactical influences. The preference adjustment is one part of an action's score. The displayed choice percentage is the selection probability at that decision. It is distinct from estimated pass completion. **Review last decisions** retains 40 on-ball decisions. Use the sliders next to a name to see attributes and instructions.

**Defence** identifies the primary presser (P), cover (C), midfield screen (S) and the player denying a likely receiver (D) when available. The vertical dashed line shows the back line. **Marks** connects assigned opponents, **Shadow** shows the lane behind a presser, and **Threats** highlights three runners. **Challenges & handovers** includes pressure changes, attempts to deny a pass and runner handovers. Leaving Defence restores the player you pinned.

| Key | Effect |
| --- | --- |
| Space | Play or pause |
| 1 / 2 / 3 | Watch / Tactical / Analysis |
| Right arrow | Pause and advance 0.3 seconds |
| Shift + Right arrow | Pause and advance one tick (1/30 second) |
| D | Switch between Defence and Inspector |
| F | Focus on the pitch or restore the panel |
| S | Toggle formation lines |
| C | Toggle the back line, midfield screen and cover decisions |
| T | Toggle role anchors |
| O | Toggle decisions and pass alternatives |
| R | Toggle attacking runs |
| N | Cycle contextual names, all names and hidden names |
| V | Replay the last 12 seconds |

## Watch a replay

Use the **Replay** button in the transport row or press **V** to watch the last 12 seconds again. Press **Pause**, **Restart**, change between **0.5×** and **1×**, or drag the slider. Closing the replay returns to the live match in exactly the state it was before.

After a goal, the banner offers **Replay goal**. Archived goal passages stay available under **Highlights (N)**, which appears beside the latest-event ticker and is also offered at full time. Highlights are kept for the current match only; restarting or switching scenario clears them.

Replay records player positions, facing, cards, ball movement and who sent each delivery to whom. It never steps or changes the match, statistics or random draws. The buffer is cleared on restart or when another match is loaded, and the recorded passage stops at the goal tick.

## Implementation and checks

- **tactics.js** contains role settings, the resolver, attacking partnerships, transition rules, passing preferences and scenarios.
- **engine.js** advances 30 times per simulated second. Team shape updates every five ticks and on important events. Players decide individually. A live instruction change preserves committed kicks. Edits to a paused scenario at the start regenerate the initial decisions. The same seed, settings and timed changes reproduce a match. Turning off variation picks the highest-rated option. Physical execution can still vary.
- **defence.js** assigns pressure, cover, screens and markers, handles touches and resolves timed challenges. **field.js** draws the live 2D pitch. **app.js** manages the browser controls, scenarios and comparisons.
- **analytics.js** records match events and player positions, and computes filtered results. **analysis-ui.js** and **analysis.css** provide the previews and interactive charts. Headless runs can pass `analytics: false` to the Match constructor.
- **planning.js** computes fit, checks phase assignments and projects shape in isolated copies of the match. **board.js** and **board.css** provide the tactical visualiser.
- **pieces.js** assigns takers, runners, marking and walls. **rules.js** handles contact, advantage and discipline. **restarts.js** and **restarts.css** provide the editor and referee report.
- **finishing.js** predicts opportunities to intercept a high ball, chooses marking and cover, estimates header quality, weighs a pass against a shot and models first-time attempts, shot style, power and placement. **engine.js** resolves actual contact. **restarts.js** also draws the high-ball report.
- **rotations.js** checks cover and reserves positions before a wide run. **engine.js** handles movement, team changes and the handover to **defence.js**. `npm run check:rotations` replays 24 full matches with mirrored inverted full-back setups.
- **spacing.js** resolves overlapping role targets after tactical partnerships and defensive assignments. `npm run check:spacing` measures spacing and passing options in 24 club matches.
- **runs.js** coordinates off-ball movement, the timing of passes, combinations and box assignments. `npm run check:attack` measures 24 full club matches. `npm run study:attack` reproduces the 72 paired matches and both intermediate stages on the first 48 seeds.
- **replay.js** records a rolling 12-second visual buffer and builds interpolated snapshot views for the replay player. It never mutates or advances a match.
- Run `npm run check:graphics` to compare projected positions to the engine at 744 and 353 px. The script also compares the old shirt layout and checks label placement using estimated font metrics. Pass a seed with `npm run check:graphics -- 2085`.
- Run `npm run check:movement` for isolated turning, gaze and jockey trials. `npm run check:realism -- --start 2071 --count 1` prints JSON for a full club match. See the [measurement definitions and results](validation/movement-v16.md).
- Run `npm test` for the full suite. `npm run benchmark:finishing` prints the 156-match comparison without changing saved samples. `npm run benchmark:pieces` runs the earlier 108-fixture schedule with the current engine. `npm run check:restarts` replays 48 lab matches and counts shots from restarts and their follow-ups.
- `npm run benchmark:planning` runs the 84-match comparison. `npm run check:familiarity` repeats the 12 swapped fixtures with and without differences in positional familiarity.
- `npm run check:execution` compares high and low crosses. `npm run benchmark:execution` adds 12 specialist fixtures to the 60-match role check.
- `npm run check:roles` compares the role examples and two matched full fixtures. `npm run benchmark:roles` runs the 60-match check. `npm run benchmark:realism` runs twelve matches. `npm run study` writes the larger study to separate 1.1 files. The [tactical](validation/tactics.md) and [defensive](validation/defence.md) studies document earlier versions. Node 26 was used for testing.

## Limits

The xG estimate guides choices and has no direct control over goals. Facing, foot use, jumping and keeper judgement are simplified models. A contest uses the best reachable challenger on each side. Referee decisions are estimates for simulated challenges. Handball, dissent, injuries, in-match substitutions, suspensions and video review are outside this build. The results do not establish parity with Football Manager or with real matches.

**PitchLab-preview.mp4** and **PitchLab-defence.mp4** show the earlier 0.1 and 0.2 versions. Their timings differ from the current match model. Inter and Manrope include OFL licences in the fonts folder.
