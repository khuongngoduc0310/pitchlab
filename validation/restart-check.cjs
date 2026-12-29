'use strict';
// Follow each released routine for ten seconds, until the opponents take
// possession, or until play stops. Count shot-log results after the game
// so rebounds and parries have already been resolved.
const assert = require('node:assert/strict');
const { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');
const { availableParallelism } = require('node:os');
const { Match } = require('../engine.js');

function replay(row) {
  const m = new Match({ fixture: 'lab', minutes: 90, seed: row.seed, analytics: false });
  let phase = null;
  const shots = [];
  while (!m.ended) {
    const taken = m.restartLog.length;
    const attempts = m.shotLog.length;
    m.step();
    if (m.restartLog.length > taken) phase = m.restartLog[taken];
    if (phase && (m.t - phase.t > 10 || m.side !== phase.side)) phase = null;
    if (m.shotLog.length > attempts && phase) {
      const shot = m.shotLog[attempts];
      if (shot.side === phase.side) shots.push({ name: phase.name, shot, direct: phase.shot === shot });
    }
    if (m.stop) phase = null;
  }
  assert.deepEqual(
    [m.stats[0].goals, m.stats[1].goals, m.shotLog.length, m.foulLog.length],
    [row.home, row.away, row.shots, row.fouls],
    'Seed ' + row.seed,
  );
  const corners = shots.filter((s) => s.name === 'Corner');
  const goals = (rows) => rows.filter((s) => s.shot.result === 'goal').length;
  assert.deepEqual(
    [shots.length, goals(shots), corners.length, goals(corners)],
    [row.followUpShots, row.followUpGoals, row.cornerShots, row.cornerGoals],
    'Restart counts, seed ' + row.seed,
  );
  return shots.map(({ name, shot, direct }) => ({
    type: direct ? (shot.penalty ? 'Penalty' : 'Direct free kick') : name + ' follow-up',
    header: shot.header,
    goal: shot.result === 'goal',
  }));
}

async function main() {
  const { matches } = require('./cover-v11-samples.json');
  const rows = matches.filter((m) => ['baseline', 'unseen', 'fresh'].includes(m.mode));
  assert.equal(rows.length, 48);
  const workers = Math.min(5, Math.max(1, availableParallelism() - 2));
  const results = [];
  await Promise.all(
    Array.from(
      { length: workers },
      (_, i) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(__filename, { workerData: rows.filter((_, j) => j % workers === i) });
          worker.on('message', (r) => results.push(...r));
          worker.on('error', reject);
          worker.on('exit', (code) => (code ? reject(new Error('Worker exit ' + code)) : resolve()));
        }),
    ),
  );
  const groups = Object.groupBy(results, (r) => r.type);
  assert.equal(
    groups.Penalty.length,
    rows.reduce((n, v) => n + v.pens, 0),
  );
  assert.equal(
    groups['Direct free kick'].length,
    rows.reduce((n, v) => n + v.direct, 0),
  );
  for (const key of Object.keys(groups).sort()) {
    const group = groups[key];
    const headers = group.filter((v) => v.header).length;
    const goals = group.filter((v) => v.goal).length;
    console.log(
      key,
      group.length,
      group.length === 1 ? 'shot,' : 'shots,',
      headers,
      headers === 1 ? 'header,' : 'headers,',
      goals,
      goals === 1 ? 'goal' : 'goals',
    );
  }
}
if (isMainThread)
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
else for (const row of workerData) parentPort.postMessage(replay(row));
