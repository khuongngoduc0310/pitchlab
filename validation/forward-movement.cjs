// Compare both club XIs with and without the optional movement preview.
// All involvement counts use the same time of control as the heatmap.
'use strict';
const assert = require('node:assert/strict');
const { availableParallelism } = require('node:os');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { Match, Analytics: A } = require('../engine.js');

function measure(seed, forwardMovement) {
  const m = new Match({ minutes: 90, seed, forwardMovement, roleSpacing: false });
  while (!m.ended) m.step();
  assert.ok(!m.abandoned);
  const players = m.players.map((p) => {
    const filter = { side: p.s, player: p.id };
    const heat = A.heat(m.analytics, filter);
    const received = A.heat(m.analytics, { ...filter, mode: 'receive' });
    assert.equal(p.touches, heat.touches);
    assert.equal(heat.receptions, received.weight);
    assert.equal(heat.finalThirdReceptions, received.thirds[2]);
    assert.equal(heat.receptions, A.passes(m, { ...filter, view: 'receive' }).length);
    return {
      name: p.last,
      targeted: m.analytics.passes.filter((pass) => pass.to === p.id).length,
      received: heat.receptions,
      control: heat.touches,
      third: heat.finalThirdReceptions,
      box: heat.box,
      depth: received.mean ? A.local(p.s, received.mean).x : null,
    };
  });
  const totals = {};
  for (const k of ['shots', 'goals', 'passes', 'completed', 'reds'])
    totals[k] = m.stats[0][k] + m.stats[1][k];
  return { seed, forwardMovement, players, totals };
}

if (isMainThread) {
  const jobs = Array.from({ length: 48 }, (_, i) => [2071 + Math.floor(i / 2), Boolean(i % 2)]);
  const results = [];
  const mean = (rows, k) => {
    const valid = rows.filter((r) => r[k] != null);
    return valid.length ? Number((valid.reduce((sum, r) => sum + r[k], 0) / valid.length).toFixed(2)) : null;
  };
  function summary(list) {
    const totals = list.map((m) => m.totals);
    const average = (rows, keys) => Object.fromEntries(keys.map((k) => [k, mean(rows, k)]));
    return {
      matches: list.length,
      ...average(totals, Object.keys(totals[0])),
      players: Object.fromEntries(
        list[0].players.map((p, i) => [
          p.name,
          average(
            list.map((m) => m.players[i]),
            ['targeted', 'received', 'control', 'third', 'box', 'depth'],
          ),
        ]),
      ),
    };
  }
  const count = Math.min(6, availableParallelism());
  for (let i = 0; i < count; i++) {
    const worker = new Worker(__filename, { workerData: jobs.filter((_, n) => n % count === i) });
    worker.on('message', (r) => results.push(r));
  }
  process.on('beforeExit', () => {
    assert.equal(results.length, jobs.length);
    results.sort((a, b) => a.seed - b.seed);
    const report = {};
    for (const [set, filter] of [
      ['initial', (m) => m.seed < 2083],
      ['holdout', (m) => m.seed >= 2083],
      ['all', () => true],
    ])
      report[set] = Object.fromEntries(
        [false, true].map((on) => [
          on ? 'preview' : 'default',
          summary(results.filter((m) => m.forwardMovement === on && filter(m))),
        ]),
      );
    console.log(JSON.stringify(report, null, 2));
  });
} else {
  for (const job of workerData) parentPort.postMessage(measure(...job));
}
