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
  for (const group of ['groundFriendly', 'groundRival', 'cushion']) {
    assert.equal(
      ['clean', 'stretched', 'heavy', 'deflected'].reduce((n, outcome) => n + v[group + outcome], 0),
      v[group + 'Attempts'],
    );
    assert.ok(v[group + 'Pressed'] <= v[group + 'Attempts']);
    assert.ok(v[group + 'PressureSeconds'] <= v[group + 'Delay'] + 1e-8);
  }
  assert.ok(v.groundFriendlyAttempts > 0);
  assert.equal(v.lowSnaps, 0);
  assert.equal(v.pickupSnaps, 0);
  assert.equal(v.delayedSnaps, 0);
  assert.ok(v.delayedSnapReceipts <= v.completed + v.intercepted);
  const cohorts = [
    'passUnder12',
    'pass12to25',
    'passOver25',
    'weightSoft',
    'weightNormal',
    'weightDriven',
    'weightLofted',
    'weightUnspecified',
    'oneTouch',
    'weightOver',
    'weightUnder',
    'weightAccurate',
  ];
  for (const group of cohorts) {
    const outcomes = ['Completed', 'Intercepted', 'Heavy', 'Deflected', 'Dead', 'Unresolved'];
    assert.equal(
      outcomes.reduce((n, key) => n + v[group + key], 0),
      v[group + 'Passes'],
      group,
    );
  }
  assert.equal(v.passUnder12Passes + v.pass12to25Passes + v.passOver25Passes, v.normalPasses);
  assert.equal(
    v.weightSoftPasses +
      v.weightNormalPasses +
      v.weightDrivenPasses +
      v.weightLoftedPasses +
      v.weightUnspecifiedPasses,
    v.normalPasses,
  );
  assert.equal(v.weightOverPasses + v.weightUnderPasses + v.weightAccuratePasses, v.weightErrorSamples);
  assert.ok(v.oneTouchPasses <= v.normalPasses);
  assert.ok(v.interceptionPossessions <= v.interceptionContacts);
  assert.ok(v.interceptionContacts <= v.interceptionAttempts);
  assert.ok(v.interceptionProbability <= v.interceptionAttempts);
  const shotCategories = ['shotHeader', 'shotPenalty', 'shotOutsideFoot', 'shotInsideFoot'];
  const shotFields = ['Shots', 'Goals', 'XG', 'Saves', 'Blocks', 'Misses', 'OwnGoals', 'Unresolved'];
  for (const field of shotFields) {
    const total = shotCategories.reduce((n, group) => n + v[group + field], 0);
    assert.ok(Math.abs(total - v['shotAll' + field]) < 1e-8, field);
  }
  for (const group of [
    'shotAll',
    ...shotCategories,
    'shotFirstTime',
    'shotRunningFoot',
    'shotDriven',
    'shotLifted',
  ]) {
    const outcomes = ['Goals', 'Saves', 'Blocks', 'Misses', 'OwnGoals', 'Unresolved'];
    assert.equal(
      outcomes.reduce((n, field) => n + v[group + field], 0),
      v[group + 'Shots'],
      group,
    );
  }
  assert.equal(v.shotAllShots, v.shots);
  assert.ok(Math.abs(v.shotAllXG - v.xG) < 1e-8);
  assert.equal(v.scoreboardGoals, v.goals);
  assert.equal(v.shotAllGoals + v.scoreboardOwnGoals + v.otherScoreboardGoals, v.scoreboardGoals);
  assert.ok(v.shotDrivenShots + v.shotLiftedShots <= v.shotAllShots);
  const sample = aggregate([row, row]);
  assert.equal(sample.perMatch.goals, v.goals);
  assert.equal(sample.totals.peakSpeed, v.peakSpeed);
  assert.equal(sample.rates.passCompletion, v.completed / v.passes);
  assert.ok(Object.values(sample.rates).every(Number.isFinite));
});

test('CLI emits identical ordered JSON with one or multiple workers', () => {
  const { execFileSync } = require('node:child_process');
  const path = require('node:path');
  const args = [
    path.join(__dirname, 'validation/realism-metrics.cjs'),
    '--root',
    __dirname,
    '--start',
    '2071',
    '--count',
    '2',
    '--minutes',
    '0.25',
    '--workers',
  ];
  const run = (workers) => execFileSync(process.execPath, [...args, String(workers)], { encoding: 'utf8' });
  const serial = run(1);
  assert.equal(serial, run(2));
  assert.deepEqual(
    JSON.parse(serial).seeds.map((row) => row.seed),
    [2071, 2072],
  );
});
