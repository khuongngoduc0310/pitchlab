// Compare real movements, not just tactical targets, at half-second intervals in 90-minute matches.
// An older project directory can be passed as the first argument for a frozen baseline.
'use strict';
const { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');
const { availableParallelism } = require('node:os');
const path = require('node:path');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');

function simulate(engine, seed, mode) {
  const { Match, dist, local, passWindow, Analytics: A } = engine;
  const m = new Match({
    minutes: 90,
    seed,
    attackingStage: { v22: 22, v23: 23, v14: 24 }[mode] || 0,
    forwardMovement: mode === 'preview',
    roleSpacing: mode !== 'baseline',
  });
  const runs = mode.startsWith('v') && require('./attack-metrics.cjs').monitor(m, engine);
  const counts = {
    samples: 0,
    pairSamples: 0,
    close: 0,
    persistent: 0,
    anchor: 0,
    defClose: 0,
    defPersistent: 0,
    freePersistent: 0,
    carriers: 0,
    angles: 0,
    triangles: 0,
    options: 0,
    width: 0,
    depth: 0,
    advanced: 0,
    exposed: 0,
    losses: 0,
    breakShots: 0,
  };
  const pairs = {};
  const last = new Int32Array(22 * 22).fill(-1000);
  const streak = new Uint16Array(last.length);
  const turnover = [-100, -100];
  let side = m.side,
    shots = 0,
    resumeAt = 3;
  function crowd(s, attacking) {
    const field = m.onField[s].filter((p) => p.n !== 1);
    for (let i = 0; i < field.length; i++) {
      const a = field[i];
      for (let j = i + 1; j < field.length; j++) {
        const b = field[j];
        // Protect short support around the ball and allow crowded goalmouth play.
        if (
          dist(a, m.ball) < 6 ||
          dist(b, m.ball) < 6 ||
          [a, b].some((p) => (p.x < 16.5 || p.x > 88.5) && Math.abs(p.y - 34) < 20.16)
        )
          continue;
        if (attacking) {
          counts.pairSamples++;
          if (dist(a.anchor, b.anchor) < 6) counts.anchor++;
        }
        if (dist(a, b) >= 6) continue;
        counts[attacking ? 'close' : 'defClose']++;
        const k = a.id * 22 + b.id;
        streak[k] = last[k] === m.ticks - 15 ? streak[k] + 1 : 1;
        last[k] = m.ticks;
        if (streak[k] >= 5) {
          counts[attacking ? 'persistent' : 'defPersistent']++;
          if (
            !attacking &&
            [a, b].some(
              (q) =>
                q.assignment?.task === 'shape' && q.assignment.screenPivot == null && !q.assignment.outlet,
            )
          )
            counts.freePersistent++;
          const key = (attacking ? 'IP ' : 'OOP ') + a.last + ' / ' + b.last;
          pairs[key] = (pairs[key] || 0) + 1;
        }
      }
    }
  }
  function support(p, field) {
    const rivals = m.onField[1 - p.s];
    const open = field.filter((q) => {
      const d = dist(q, p);
      return (
        q !== p &&
        d >= 5 &&
        d <= 22 &&
        local(p.s, q).x <= m.shapes[p.s].limit + 0.15 &&
        passWindow(p, q, rivals, 18) >= -0.12
      );
    });
    counts.carriers++;
    counts.options += open.length;
    let angle = false;
    for (let i = 0; i < open.length; i++)
      for (let j = i + 1; j < open.length; j++) {
        const a = open[i],
          b = open[j],
          ab = dist(a, b);
        const dot = ((a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y)) / (dist(a, p) * dist(b, p));
        if (dot > 0.866 || dot < -0.766 || ab < 5 || ab > 26) continue;
        angle = true;
        if (Math.max(passWindow(a, b, rivals, 18), passWindow(b, a, rivals, 18)) >= -0.12) {
          counts.angles++;
          counts.triangles++;
          return;
        }
      }
    if (angle) counts.angles++;
  }
  while (!m.ended) {
    m.step();
    if (runs) runs.sample();
    if (side !== m.side) {
      side = m.side;
      if (m.lastRegain === m.t) {
        counts.losses++;
        turnover[side] = m.t;
      }
    }
    if (m.stop || m.restartKick) {
      turnover.fill(-100);
      resumeAt = m.t + 3;
    }
    for (; shots < m.shotLog.length; shots++) {
      const shot = m.shotLog[shots];
      if (shot.t - turnover[shot.side] <= 10) counts.breakShots++;
    }
    if (
      m.ticks % 15 ||
      m.t < resumeAt ||
      m.ended ||
      m.t - m.gainedAt < 3 ||
      m.t - m.lastRegain < 3 ||
      m.ball.flight?.kind === 'loose' ||
      m.ball.flight?.kind === 'shot' ||
      m.ball.flight?.air
    )
      continue;
    counts.samples++;
    const field = m.onField[side].filter((p) => p.n !== 1);
    const x = field.map((q) => local(side, q).x),
      y = field.map((q) => q.y);
    counts.width += Math.max(...y) - Math.min(...y);
    counts.depth += Math.max(...x) - Math.min(...x);
    const bx = local(side, m.ball).x;
    if (bx >= 60) {
      counts.advanced++;
      if (x.filter((d) => d < bx - 3).length < 2) counts.exposed++;
    }
    crowd(side, true);
    crowd(1 - side, false);
    if (m.owner && m.owner.n !== 1) support(m.owner, field);
  }
  assert.ok(!m.abandoned);
  const summary = { seed, counts, pairs };
  if (runs) summary.attack = runs.finish();
  summary.dismissals = m.foulLog
    .filter((q) => q.card === 'Red' || q.card === 'Second yellow')
    .map((q) => (q.card === 'Red' ? q.reason : q.card));
  counts.quick = m.shotLog.filter((q) => q.quick).length;
  for (const k of ['passes', 'completed', 'shots', 'xG', 'goals', 'reds', 'fouls'])
    summary[k] = m.stats[0][k] + m.stats[1][k];
  summary.received = {};
  for (const p of m.players) {
    const q = { side: p.s, player: p.id, mode: 'receive' };
    const a = A.heat(m.analytics, q);
    assert.equal(a.weight, A.passes(m, { ...q, view: 'receive' }).length);
    summary.received[p.last] = a.weight;
  }
  return summary;
}

function summarise(rows) {
  const n = rows.length;
  const sum = (k, root = 'counts') => rows.reduce((s, row) => s + ((root ? row[root] : row)[k] || 0), 0);
  const round = (v) => Number(v.toFixed(3));
  const rate = (k, by = 'samples', unit = 100) => round((unit * sum(k)) / Math.max(1, sum(by)));
  return {
    matches: n,
    ...(rows[0].attack && { attack: require('./attack-metrics.cjs').summary(rows) }),
    pairSecondsPer100Seconds: Object.fromEntries(
      ['close', 'persistent', 'anchor', 'defClose', 'defPersistent', 'freePersistent'].map((k) => [
        k,
        rate(k),
      ]),
    ),
    options: rate('options', 'carriers', 1),
    anglePct: rate('angles', 'carriers'),
    trianglePct: rate('triangles', 'carriers'),
    width: rate('width', 'samples', 1),
    depth: rate('depth', 'samples', 1),
    exposedPct: rate('exposed', 'advanced'),
    losses: round(sum('losses') / n),
    breakShots: round(sum('breakShots') / n),
    quick: round(sum('quick') / n),
    dismissals: rows
      .flatMap((row) => row.dismissals)
      .reduce((o, why) => {
        o[why] = (o[why] || 0) + 1;
        return o;
      }, {}),
    ...Object.fromEntries(
      ['passes', 'completed', 'shots', 'xG', 'goals', 'reds', 'fouls'].map((k) => [
        k,
        round(sum(k, null) / n),
      ]),
    ),
    received: Object.fromEntries(
      Object.keys(rows[0].received).map((k) => [k, round(sum(k, 'received') / n)]),
    ),
    worst: Object.entries(Object.assign({}, ...rows.map((r) => r.pairs)))
      .map(([k]) => [k, round((sum(k, 'pairs') * 0.5) / n)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14),
  };
}
function compare(files) {
  assert.ok(files.length > 0 && files.length % 2 === 0, 'Pass one or more baseline and candidate file pairs');
  const read = (file) =>
    Array.isArray(file) ? file : JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')).rows;
  const before = [],
    after = [],
    batches = [];
  for (let i = 0; i < files.length; i += 2) {
    const a = read(files[i]),
      b = read(files[i + 1]);
    assert.ok(a.length);
    assert.deepEqual(
      a.map((r) => r.seed),
      b.map((r) => r.seed),
      'Seeds must match in the same order',
    );
    before.push(...a);
    after.push(...b);
    batches.push({ first: a[0].seed, last: a.at(-1).seed, before: summarise(a), after: summarise(b) });
  }
  assert.equal(new Set(before.map((r) => r.seed)).size, before.length, 'Use non-overlapping batches');
  if (before[0].attack || after[0].attack)
    assert.ok(
      [...before, ...after].every((r) => r.attack),
      'Use the same movement measurements on both sides',
    );
  const improved = (k, by, direction) =>
    after.filter(
      (row, i) =>
        direction * (row.counts[k] / row.counts[by] - before[i].counts[k] / before[i].counts[by]) > 0,
    ).length;
  return {
    batches,
    pooled: { before: summarise(before), after: summarise(after) },
    improved: {
      possession: improved('persistent', 'samples', -1),
      defence: improved('defPersistent', 'samples', -1),
      triangles: improved('triangles', 'carriers', 1),
      ...(before[0].attack && {
        completedThrough: after.filter((row, i) => row.attack.completed > before[i].attack.completed).length,
        intoBox: after.filter((row, i) => row.attack.intoBox > before[i].attack.intoBox).length,
        strikerHigh: after.filter((row, i) => row.attack.forwardHigh > before[i].attack.forwardHigh).length,
        twoZones: after.filter(
          (row, i) =>
            row.attack.twoZones / row.attack.wideSamples >
            before[i].attack.twoZones / before[i].attack.wideSamples,
        ).length,
        lessBoxCrowding: after.filter(
          (row, i) =>
            row.attack.duplicates / row.attack.wideSamples <
            before[i].attack.duplicates / before[i].attack.wideSamples,
        ).length,
      }),
    },
  };
}
if (isMainThread && require.main !== module) {
  module.exports = { compare, summarise };
} else if (isMainThread && process.argv[2] === '--compare') {
  console.log(JSON.stringify(compare(process.argv.slice(3)), null, 2));
} else if (!isMainThread) {
  const engine = require(workerData.engine);
  for (const seed of workerData.seeds) parentPort.postMessage(simulate(engine, seed, workerData.mode));
} else {
  const [dir = '.', length = '24', first = '2071', mode = 'default', threads = '5'] = process.argv.slice(2);
  const engine = path.resolve(dir, 'engine.js');
  assert.ok(['baseline', 'default', 'preview', 'v13', 'v22', 'v23', 'v14'].includes(mode));
  const seeds = Array.from({ length: +length }, (_, i) => +first + i);
  const rows = [],
    count = Math.min(availableParallelism(), +threads, seeds.length);
  assert.ok(count > 0);
  for (let i = 0; i < count; i++) {
    const worker = new Worker(__filename, {
      workerData: { engine, seeds: seeds.filter((_, j) => j % count === i), mode },
    });
    worker.on('message', (row) => rows.push(row));
  }
  process.on('beforeExit', () => {
    assert.equal(rows.length, seeds.length);
    rows.sort((a, b) => a.seed - b.seed);
    console.log(JSON.stringify({ summary: summarise(rows), rows }));
  });
}
