'use strict';
// Keep the swapped tactics and seeds fixed. Only the position ratings change.
const assert = require('node:assert/strict');
const { Match } = require('../engine.js');
const { runMatches, mean } = require('../realism.js');
const fixtures = require('./cover-v11-samples.json').matches;
const before = fixtures.filter((m) => m.mode === 'natural').map((m) => ({ ...m, mode: 'swapped' }));
const after = fixtures.filter((m) => m.mode === 'swapped');

async function check() {
  const allNatural = new Match({ fixture: 'lab', analytics: false }).configuration().familiarity;
  for (const ratings of allNatural) for (const pos of Object.keys(ratings)) ratings[pos] = 20;
  const jobs = Array.from({ length: 12 }, (_, i) => ({ mode: 'swapped', seed: 2083 + i }));
  const control = await runMatches(jobs.map((job) => ({ ...job, familiarity: allNatural })));
  const current = await runMatches(jobs);
  assert.deepEqual(control, before, 'All-natural control differs from 1.1');
  assert.deepEqual(current, after, 'Position ratings differ from the recorded 1.1 replay');
  for (const [label, rows] of [
    ['All natural', control],
    ['Position ratings', current],
  ]) {
    const { shots, goals, xG } = mean(rows);
    console.log(`${label} · ${rows.length} matched fixtures · ${shots} shots · ${goals} goals · ${xG} xG`);
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
