# PitchLab 0.3 tactical validation

[Raw results](tactics-samples.json) cover 11 settings, each run over seeds 2071–2078. Every match lasts three simulated minutes. Both teams use the setting being tested. All other settings start at their team defaults. This is a sensitivity check for the original prototype.

| Comparison | Measure | First setting | Second setting |
| --- | --- | ---: | ---: |
| Much shorter / much more direct | Mean attempted pass length | 12.24 m | 20.96 m |
| Much lower / much higher tempo | Mean time on ball before a pass | 1.76 s | 1.41 s |
| Attacking width 10 / 90 | Mean outfield width | 51.35 m | 56.42 m |
| Low block with line 20 / high press with line 80 | Mean back line depth | 27.30 m | 42.95 m |
| Secure possession / counterattack | Forward progress two seconds after a regain | 1.82 m | 9.50 m |

The same random seed starts each pair. Changes to movement and decisions produce different later situations. Passing distance uses the intended release destination including execution scatter. Time on ball starts on receipt and ends when a pass launches. Attacking width uses the widest two attacking outfield players. Depth uses the back line’s middle player measured from the defended goal. For width and depth, the script samples every sixth tick during live outfield possession.

The regain measure is conditional. It uses the first live sample at least two seconds after the side changed and excludes possessions that ended before that sample. Changes at restarts can enter the sample. It does not measure retention or the probability of scoring. The block comparison changes engagement and line height together.

## Reproduce

Run `node compare-tactics.js 8 3` from the project directory using Node 26. The two arguments set the number of seeds and minutes per match. In each result, the row arrays contain seed, pass attempts, shots and goals. The recorded rows include both teams. The script also counts ticks where a player held possession for more than 12 seconds. This count was zero in all 88 trials.

Run `npm test` for 39 checks. The tests cover role availability, instruction conflicts, persistence, shape changes, both directions of a right flank run, a blocked channel, a cutback, a floated delivery, kick-off protection and replay. The eight fixed scenarios can be replayed in the browser before or after moving a shirt.

## Limits

A separate full-length run of seed 2071 finished 11–2 with 89 shots, 1,911 passes and 36 crosses. The match completed with finite player coordinates and energy, but those rates illustrate the need for balance work. The measurements above test whether controls affect play. They do not validate scoring realism or establish equivalence with a commercial engine.
