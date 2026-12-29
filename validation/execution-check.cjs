'use strict';
// Controlled trial. Select the existing pass option and kick immediately so
// the starting positions and delivery choice stay matched across treatments.
const { Match, Tactics } = require('../engine.js');
const assert = require('node:assert/strict');
const presets = Tactics.SCENARIOS.aerial.example;
function trial(seed, delivery, profile) {
  const m = new Match({
    scenario: 'aerial',
    seed,
    teams: [{ ...presets.teams[0], delivery }],
    skills: { ...presets.skills, ...profile.skills },
    attacking: { ...presets.attacking, 8: { roles: { ST: profile.role } } },
  });
  const p = m.owner,
    cross = p.options.find((o) => o.to === 8 && o.crossing);
  assert.ok(cross, seed + ' missing cross');
  p.plan = cross;
  p.target = cross.target;
  m.launch(p);
  const f = m.ball.flight;
  assert.equal(!!f.air, delivery !== 'Low');
  m.advance(5);
  const first = m.airLog.find((row) => row.from === p.id && row.to === 8);
  const original = m.analytics.passes[0];
  const shot = m.shotLog.find((q) => q.side === 0);
  return {
    contact: Number(!!first),
    duel: Number(!!first?.contested),
    wardFirst: Number(
      first ? first.winner === 8 : original.outcome === 'Complete' && original.receiver === 8,
    ),
    headedShot: Number(first?.outcome === 'Headed shot'),
    layoff: Number(first?.outcome === 'Headed layoff'),
    secondWon: Number(first?.second != null && m.players[first.second].s === 0),
    secondLost: Number(first?.second != null && m.players[first.second].s === 1),
    shotWithinFive: Number(!!shot),
  };
}
const profiles = {
  target: { role: 'Target forward', skills: { 8: { heading: 18, jumpingReach: 18 } } },
  runner: { role: 'Advanced forward', skills: { 8: { heading: 9, jumpingReach: 10, acceleration: 19 } } },
  lowReach: { role: 'Target forward', skills: { 8: { heading: 18, jumpingReach: 8 } } },
  strongMarker: {
    role: 'Target forward',
    skills: { 8: { heading: 18, jumpingReach: 18 }, 14: { heading: 20, jumpingReach: 20 } },
  },
};
const results = [];
for (const delivery of ['Floated', 'Low'])
  for (const [name, profile] of Object.entries(profiles)) {
    const runs = Array.from({ length: 48 }, (_, i) => trial(2071 + i, delivery, profile));
    const totals = Object.fromEntries(
      Object.keys(runs[0]).map((k) => [k, runs.reduce((v, x) => v + x[k], 0)]),
    );
    results.push({ name, delivery, matches: runs.length, ...totals });
  }
console.log(JSON.stringify({ firstSeed: 2071, lastSeed: 2118, results }, null, 2));
