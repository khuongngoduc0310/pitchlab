// Run from the project root. Output is a summary, all individual passes stay in memory.
'use strict';
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { compare, summarise } = require('./spacing-check.cjs');
const schedule = [
  [2071, 24],
  [15001, 24],
  [28301, 12],
  [43101, 12],
];
function run(mode, first, count) {
  const result = execFileSync(
    process.execPath,
    [require.resolve('./spacing-check.cjs'), '.', count, first, mode],
    { encoding: 'utf8' },
  );
  return JSON.parse(result).rows;
}
function study(read = run) {
  const paired = [],
    stages = { v13: [], v22: [], v23: [], v14: [] };
  for (const [i, [first, count]] of schedule.entries()) {
    const seeds = Array.from({ length: count }, (_, j) => first + j);
    const batch = {};
    for (const mode of i < 2 ? Object.keys(stages) : ['v13', 'v14']) {
      const rows = read(mode, first, count, i);
      assert.deepEqual(
        rows.map((row) => row.seed),
        seeds,
      );
      assert.ok(rows.every((row) => row.attack && row.attack.wideSamples > 0));
      batch[mode] = rows;
      if (i < 2) stages[mode].push(...rows);
    }
    paired.push(batch.v13, batch.v14);
  }
  const result = compare(paired);
  result.stages = Object.fromEntries(Object.entries(stages).map(([mode, rows]) => [mode, summarise(rows)]));
  return result;
}
if (require.main === module) console.log(JSON.stringify(study(), null, 2));
module.exports = { run, study };
