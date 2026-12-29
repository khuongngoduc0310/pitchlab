'use strict';
// Identical sampling for PitchLab v0.1 and v0.2. No reliance on drawn marker positions.
const { Match, dist, local } = require(process.argv[2] || './engine.js');
function trial(seed, press) {
  const m = new Match({ fixture: 'lab', seed, teams: press == null ? undefined : [{ press }, { press }] });
  const a = {
    seed,
    frames: 0,
    press: 0,
    behind: 0,
    goalSide: 0,
    near: 0,
    dup: 0,
    overlap: 0,
    attempts: 0,
    wins: 0,
    shots: 0,
    goals: 0,
    passes: 0,
    complete: 0,
    oppThird: 0,
    high: 0,
  };
  const old = m.tackle;
  m.tackle = function () {
    const prev = this.lastTackle;
    old.call(this);
    if (this.lastTackle !== prev) a.attempts++;
  };
  for (let i = 0; i < 18000; i++) {
    m.step();
    const p = m.owner;
    if (m.stop || m.ended || !p || p.n === 1) continue;
    const dir = p.s ? -1 : 1;
    const deep = local(p.s, p).x < 35;
    a.frames++;
    if (deep) a.oppThird++;
    let markers = 0,
      pressers = 0,
      allBehind = true,
      near = false,
      front = false,
      dup = false;
    for (const d of m.squads[1 - p.s]) {
      if (d.n === 1) continue;
      const dx = dir * (d.x - p.x);
      if (dist(d, p) <= 3) {
        near = true;
        if (dx >= 0) front = true;
      }
      if (d.plan?.type === 'press') {
        pressers++;
        if (dx >= -0.5) allBehind = false;
      }
      if (d.plan?.type === 'mark' && Number.isInteger(d.plan.mate)) {
        const bit = 1 << d.plan.mate;
        if (markers & bit) dup = true;
        markers |= bit;
      }
    }
    if (pressers) {
      a.press++;
      if (allBehind) a.behind++;
      if (pressers > 1) a.overlap++;
    }
    if (dup) a.dup++;
    if (front) a.goalSide++;
    if (near) {
      a.near++;
      if (deep) a.high++;
    }
  }
  for (const s of m.stats) {
    a.wins += s.tackles;
    a.shots += s.shots;
    a.goals += s.goals;
    a.passes += s.passes;
    a.complete += s.completed;
  }
  if (Number.isFinite(m.stats[0].attempts)) a.attempts = m.stats[0].attempts + m.stats[1].attempts;
  return a;
}
const results = {};
const start = Number(process.argv[3] || 2071),
  count = Number(process.argv[4] || 10);
for (const pressure of process.argv.includes('--default') ? [null] : [null, 0, 100]) {
  const rows = Array.from({ length: count }, (_, i) => trial(start + i, pressure));
  const sums = Object.fromEntries(
    Object.keys(rows[0]).map((k) => [k, rows.reduce((acc, r) => acc + r[k], 0)]),
  );
  const pct = (a, b = sums.frames) => +((100 * a) / (b || 1)).toFixed(1);
  results[pressure ?? 'default'] = {
    summary: {
      matches: count,
      pressing: pct(sums.press),
      behind: pct(sums.behind, sums.press),
      goalSide3m: pct(sums.goalSide),
      near3m: pct(sums.near),
      high3m: pct(sums.high, sums.oppThird),
      duplicateMarks: pct(sums.dup),
      attempts: sums.attempts,
      tackles: sums.wins,
      shots: sums.shots,
      goals: sums.goals,
      passes: sums.passes,
      completed: pct(sums.complete, sums.passes),
    },
    rows,
  };
}
console.log(JSON.stringify(results, null, 2));
