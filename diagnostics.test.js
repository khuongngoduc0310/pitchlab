'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match } = require('./engine');
const { simulate, aggregate } = require('./validation/realism-metrics.cjs');

test('drawing from a reception stream cannot alter another player, action family or existing match rolls', () => {
  const a = new Match({ seed: 2071 }),
    b = new Match({ seed: 2071 });
  const first = a.actionRolls.reception[1]();
  assert.equal(first, b.actionRolls.reception[1]());
  const initial = new Set();
  for (const [key, group] of Object.entries(a.actionRolls)) {
    for (const p of a.players) {
      if (key === 'reception' && p.id === 1) continue;
      const value = group[p.id]();
      assert.equal(value, b.actionRolls[key][p.id]());
      initial.add(value);
    }
  }
  initial.add(first);
  assert.equal(initial.size, 3 * a.players.length);
  for (let i = 0; i < 100; i++) a.actionRolls.reception[1]();
  assert.equal(a.actionRolls.reception[0](), b.actionRolls.reception[0]());
  for (const key of ['delivery', 'finish']) assert.equal(a.actionRolls[key][1](), b.actionRolls[key][1]());
  for (const key of ['physics', 'clockRoll']) assert.equal(a[key](), b[key]());
  for (const key of ['rolls', 'touchRolls']) assert.equal(a[key][1](), b[key][1]());
});

test('diagnostics reproduce a plain match, partition contacts and distinguish quick passes from same-tick passes', () => {
  const seed = 2071,
    minutes = 1;
  const row = simulate(__dirname, seed, minutes);
  const m = new Match({ seed, minutes, analytics: false });
  while (!m.ended) m.step();
  for (const side of [0, 1]) {
    for (const key of ['passes', 'completed', 'shots', 'goals', 'xG'])
      assert.equal(row.teams[side][key], m.stats[side][key]);
  }
  const v = row.metrics;
  assert.ok(v.normalPasses > 0 && v.lowReceipts > 0);
  assert.equal(v.settledReceipts + v.pressedReceipts + v.fastReceipts + v.fastPressedReceipts, v.lowReceipts);
  assert.ok(v.normalPassSameTick <= v.normalPassQuick && v.normalPassQuick <= v.normalPasses);
  assert.ok(v.pressedCompleted + v.pressedIntercepted <= v.pressedPasses);
  const sample = aggregate([row, row]);
  assert.equal(sample.perMatch.goals, v.goals);
  assert.equal(sample.totals.peakSpeed, v.peakSpeed);
  assert.equal(sample.rates.passCompletion, v.completed / v.passes);
  assert.ok(Object.values(sample.rates).every(Number.isFinite));
});
