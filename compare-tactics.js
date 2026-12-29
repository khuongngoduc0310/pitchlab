'use strict';
// Paired trials for the interactive prototype. Both sides use the tested setting.
// Each run starts from a new kick-off with the same random seed and squads.
const { Match, local } = require('./engine.js');
const count = Number(process.argv[2] || 8),
  minutes = Number(process.argv[3] || 3);
if (!Number.isInteger(count) || count < 1 || !(minutes > 0))
  throw Error('Expected a positive sample count and duration');
const treatments = {
  default: {},
  short: { directness: 'Much shorter' },
  direct: { directness: 'Much more direct' },
  slow: { tempo: 'Much lower' },
  fast: { tempo: 'Much higher' },
  narrow: { width: 10 },
  wide: { width: 90 },
  low: { engagement: 'Low block', line: 20 },
  high: { engagement: 'High press', line: 80 },
  secure: { regain: 'Secure possession' },
  counter: { regain: 'Counterattack' },
};
const results = {};
for (const [key, change] of Object.entries(treatments)) {
  let length = 0,
    passes = 0,
    shots = 0,
    goals = 0,
    n = 0,
    width = 0,
    depth = 0,
    wait = 0,
    kicks = 0,
    crosses = 0,
    transition = 0,
    gain = 0,
    stalled = 0;
  let rows = [];
  for (let i = 0; i < count; i++) {
    const seed = 2071 + i,
      m = new Match({ fixture: 'lab', seed, minutes, teams: [change, change] });
    let record = null;
    while (!m.ended) {
      const p = m.owner,
        flight = m.ball.flight;
      m.step();
      if (m.owner && m.t - m.owner.receivedAt > 12) stalled++;
      if (!flight && p && m.ball.flight?.kind === 'pass') {
        wait += m.t - p.receivedAt;
        kicks++;
      }
      if (m.gainedAt >= 0 && m.gainedAt !== record?.time) {
        record = { time: m.gainedAt, x: local(m.side, m.ball).x, side: m.side };
      }
      if (record && !record.done && m.t - record.time >= 2 && !m.stop && record.side === m.side) {
        transition++;
        gain += local(m.side, m.ball).x - record.x;
        record.done = true;
      }
      if (m.stop || m.ended || m.ticks % 6 || !m.owner || m.owner.n === 1) continue;
      const y = m.squads[m.side].slice(1).map((q) => q.y);
      const w = Math.max(...y) - Math.min(...y);
      width += w;
      depth += m.defence.line;
      n++;
    }
    const sums = (k) => m.stats[0][k] + m.stats[1][k];
    rows.push([seed, sums('passes'), sums('shots'), sums('goals')]);
    length += sums('passMetres');
    passes += sums('passes');
    shots += sums('shots');
    goals += sums('goals');
    crosses += sums('crosses');
  }
  const mean = (v, n) => +(v / Math.max(n, 1)).toFixed(2);
  results[key] = {
    passMetres: mean(length, passes),
    secondsToPass: mean(wait, kicks),
    attackingWidth: mean(width, n),
    line: mean(depth, n),
    gainAfterRegain: mean(gain, transition),
    passes,
    shots,
    goals,
    crosses,
    stallTicks: stalled,
    rows,
  };
}
console.log(JSON.stringify({ minutes, count, results }, null, 2));
