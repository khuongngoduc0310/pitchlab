'use strict';
// The checks use positions and duties available in both versions. No reads of
// the new controller's own verdict when scoring the shape or release.
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { availableParallelism } = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
function measure(Match, seed) {
  const right = seed < 9201;
  const m = new Match({
    fixture: 'lab',
    seed,
    minutes: 90,
    analytics: false,
    attacking: { [right ? 1 : 2]: { roles: { [right ? 'RB' : 'LB']: 'Inverted full-back' } } },
  });
  const [, rb, lb, rcb, lcb] = m.players;
  const [ifb, runner, wing] = right ? [rb, lb, m.players[10]] : [lb, rb, m.players[6]];
  assert.equal(ifb.ip.name, 'Inverted full-back');
  const [a, b, c] = right ? [lcb, rcb, rb] : [lb, lcb, rcb];
  const row = {
    samples: 0,
    shaped: 0,
    wideRun: 0,
    starts: 0,
    premature: 0,
    reached: 0,
    losses: 0,
    exposed: 0,
    counterShots: 0,
    shots: 0,
    goals: 0,
  };
  function connected() {
    const max = Math.max(a.x, b.x, c.x);
    return (
      max < m.ball.x &&
      max - Math.min(a.x, b.x, c.x) <= 6 &&
      b.y - a.y >= 8 &&
      b.y - a.y <= 18 &&
      c.y - b.y >= 8 &&
      c.y - b.y <= 18
    );
  }
  function screened() {
    return [5, 7, 9].some((i) => {
      const p = m.players[i];
      return (
        p !== m.owner && Math.abs(p.y - 34) <= 14 && p.x >= Math.min(a.x, b.x, c.x) + 2 && p.x < m.ball.x
      );
    });
  }
  let active = false,
    run = null,
    counter = -1;
  const shape = m.updateShape;
  m.updateShape = function (...args) {
    shape.apply(this, args);
    const next =
      this.side === 0 &&
      !this.stop &&
      this.active.length === 22 &&
      runner.duty?.intent === 'run' &&
      /^(Overlap|Underlap)/.test(runner.duty.action);
    if (next && !active && this.t - this.gainedAt >= 3.2) {
      row.starts++;
      if (!connected() || !screened()) row.premature++;
      run = { t: this.t, x: runner.x };
    }
    active = next;
  };
  while (!m.ended) {
    const side = m.side,
      shots = m.shotLog.length;
    m.step();
    if (m.stop || m.restartKick || m.active.length < 22) {
      active = false;
      run = null;
      counter = -1;
      continue;
    }
    if (side === 0 && m.side === 1 && m.ball.x > 40) {
      row.losses++;
      if (
        runner.x > m.ball.x &&
        ![a, b, c, ...[5, 7, 9].map((i) => m.players[i])].some(
          (p) => p.x < m.ball.x && (p.y - 34) * (right ? -1 : 1) > 9,
        )
      )
        row.exposed++;
      counter = m.t + 10;
    }
    if (m.side === 0) counter = -1;
    if (m.t <= counter && m.shotLog.length > shots && m.shotLog[shots].side === 1) row.counterShots++;
    if (m.side !== 0) {
      run = null;
      active = false;
      continue;
    }
    if (run && m.t - run.t > 6) run = null;
    if (run && runner.x >= run.x + 5 && runner.x >= wing.x - 2) {
      row.reached++;
      run = null;
    }
    if (
      m.ticks % 30 ||
      !m.owner ||
      m.owner.n <= 5 ||
      m.ball.x < 40 ||
      m.ball.x > 90 ||
      m.t - m.gainedAt < 4 ||
      m.t - (m.restartLog.at(-1)?.t ?? -1e3) < 5
    )
      continue;
    row.samples++;
    if (connected()) row.shaped++;
    if (ifb.duty?.action === 'Stay wide' && runner.duty?.intent === 'run') row.wideRun++;
  }
  row.shots = m.stats[0].shots;
  row.goals = m.stats[0].goals;
  return { seed, right, ...row };
}
function totals(rows) {
  const { seed, right, ...fields } = rows[0];
  return Object.fromEntries(Object.keys(fields).map((k) => [k, rows.reduce((n, r) => n + r[k], 0)]));
}
async function main() {
  const engine = path.resolve(process.argv[2] || path.join(__dirname, '..'), 'engine.js');
  const seeds = [2071, 9201].flatMap((start) => Array.from({ length: 12 }, (_, i) => start + i));
  const count = Math.max(1, Math.min(5, availableParallelism() - 2));
  const matches = [];
  await Promise.all(
    Array.from(
      { length: count },
      (_, i) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(__filename, {
            workerData: { engine, seeds: seeds.filter((_, j) => j % count === i) },
          });
          worker.on('message', (m) => matches.push(m));
          worker.on('error', reject);
          worker.on('exit', (code) => (code ? reject(Error('Worker exit ' + code)) : resolve()));
        }),
    ),
  );
  matches.sort((a, b) => a.seed - b.seed);
  assert.equal(matches.length, 24);
  const summary = [true, false].map((right) => totals(matches.filter((m) => m.right === right)));
  console.log(JSON.stringify(summary));
  if (process.argv[3])
    fs.writeFileSync(process.argv[3], JSON.stringify({ summary, matches }, null, 2) + '\n');
  else {
    const baseline = require('./rotations-v10.json');
    for (const [i, r] of summary.entries()) {
      const old = baseline.summary[i];
      assert.ok(r.starts > 0 && r.reached > 0 && r.shots > 0, 'Must still attack');
      assert.ok(r.shaped / r.samples > old.shaped / old.samples, 'Connected line time');
      assert.ok(r.premature / r.starts < old.premature / old.starts, 'Premature releases');
    }
  }
}
if (isMainThread)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
else {
  const { Match } = require(workerData.engine);
  for (const seed of workerData.seeds) parentPort.postMessage(measure(Match, seed));
}
