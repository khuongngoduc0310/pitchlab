'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cases, makeCase, sample } = require('./validation/touch-check.cjs');

function profile(spec, side = 0) {
  const { m, p, f, context } = makeCase('.', spec, side);
  return m.touchProfile(p, f, context);
}

function outcome(spec, draw, side = 0) {
  const { m, p, f, context } = makeCase('.', spec, side);
  m.actionRolls.reception[p.id] = () => draw;
  return m.resolveTouch(p, f, context);
}

test('an easy ground pass is easier to control than a fast, contested, awkward one', () => {
  const easy = profile('easy');
  const adverse = profile('adverse');
  const easyResults = sample('.', 'easy');
  const adverseResults = sample('.', 'adverse');

  assert(easy.pace < adverse.pace);
  assert(easy.pressure < adverse.pressure);
  assert(easy.difficulty < adverse.difficulty);
  assert(easyResults.counts.clean / easyResults.count > 0.95);
  assert(easyResults.counts.clean > adverseResults.counts.clean);
  assert(
    easyResults.counts.heavy + easyResults.counts.deflected <
      adverseResults.counts.heavy + adverseResults.counts.deflected,
  );
  assert(easyResults.meanDelay < adverseResults.meanDelay);
});

test('pressure comes from opponents and increases control difficulty', () => {
  const open = { pace: 9, velocity: 2, pressure: 20 };
  const close = { ...open, pressure: 1.4 };
  const crowded = { ...open, mateNear: true };
  const a = profile(open),
    b = profile(close),
    c = profile(crowded);

  assert(b.pressure > a.pressure);
  assert(b.difficulty > a.difficulty);
  assert.equal(c.pressure, a.pressure);
  assert.equal(c.difficulty, a.difficulty);
});

test('fatigue and sprinting make a first touch harder', () => {
  const rested = profile('fresh');
  const tired = profile('tired');
  const standing = profile({ ...cases.fresh, velocity: 0 });

  assert(tired.difficulty > rested.difficulty);
  assert(rested.difficulty > standing.difficulty);
});

test('approach angle and movement with the pass matter', () => {
  const base = { pace: 12, velocity: 0, facing: Math.PI };
  const facingPass = profile(base);
  const sideOn = profile({ ...base, facing: Math.PI / 2 });
  const away = profile({ ...base, facing: 0 });
  const through = profile({ ...base, velocity: 4 });
  const against = profile({ ...base, velocity: -4 });

  assert(facingPass.difficulty < sideOn.difficulty);
  assert(sideOn.difficulty < away.difficulty);
  assert(through.difficulty < against.difficulty);
});

test('an elite receiver controls the same difficult delivery more often', () => {
  const elite = sample('.', 'elite', 2000);
  const average = sample('.', 'average', 2000);

  assert(elite.counts.clean > average.counts.clean);
  assert(elite.meanDelay < average.meanDelay);
  assert(elite.counts.deflected <= average.counts.deflected);
  assert(elite.counts.heavy + elite.counts.deflected < average.counts.heavy + average.counts.deflected);
});

test('even a low-skill player usually controls a slow, open pass', () => {
  const slow = sample('.', 'lowSkillSlow', 2000);
  assert(slow.counts.clean / slow.count > 0.9);
});

test('a high ball can be cushioned and its difficulty depends on the delivery', () => {
  const easy = sample('.', 'cushion');
  const fast = sample('.', 'highFast');

  assert(easy.counts.clean > 0);
  assert(fast.profile.difficulty > easy.profile.difficulty);
  assert(fast.counts.clean < easy.counts.clean);
  assert(Number.isFinite(easy.meanDelay));
});

test('a stretched touch takes longer to settle than a clean touch', () => {
  let clean, stretched;
  for (let i = 0; i < 100; i++) {
    const result = outcome('adverse', (i + 0.5) / 100);
    if (result.outcome === 'clean') clean = result;
    if (result.outcome === 'stretched') stretched = result;
  }

  assert(clean && stretched);
  assert(stretched.delay > clean.delay);
});

test('mirrored pitches produce equivalent profiles and paired outcomes', () => {
  for (const spec of ['easy', 'adverse', 'cushion']) {
    const left = sample('.', spec, 1000, 2071, 0);
    const right = sample('.', spec, 1000, 2071, 1);
    for (const key of ['pressure', 'pace', 'difficulty'])
      assert(Math.abs(left.profile[key] - right.profile[key]) < 1e-8, key);
    assert.deepEqual(left.counts, right.counts);
    assert(Math.abs(left.meanDelay - right.meanDelay) < 1e-8);
  }
});

test('profiling is random-free and resolution draws once from the reception stream', () => {
  const { m, p, f, context } = makeCase('.', 'adverse');
  let draws = 0;
  m.actionRolls.reception[p.id] = () => {
    draws++;
    return 0.5;
  };

  m.touchProfile(p, f, context);
  assert.equal(draws, 0);
  m.resolveTouch(p, f, context);
  assert.equal(draws, 1);
});

test('reception does not shift other random streams and repeated trials reproduce', () => {
  const a = makeCase('.', 'adverse');
  const b = makeCase('.', 'adverse');
  a.m.resolveTouch(a.p, a.f, a.context);

  assert.equal(a.m.physics(), b.m.physics());
  assert.equal(a.m.clockRoll(), b.m.clockRoll());
  assert.equal(a.m.rolls[a.p.id](), b.m.rolls[b.p.id]());
  assert.equal(a.m.touchRolls[a.p.id](), b.m.touchRolls[b.p.id]());
  assert.equal(a.m.actionRolls.delivery[a.p.id](), b.m.actionRolls.delivery[b.p.id]());
  assert.equal(a.m.actionRolls.finish[a.p.id](), b.m.actionRolls.finish[b.p.id]());
  assert.equal(a.m.actionRolls.reception[a.mate.id](), b.m.actionRolls.reception[b.mate.id]());
  assert.deepEqual(sample('.', 'adverse', 1000, 2071), sample('.', 'adverse', 1000, 2071));
  assert.notDeepEqual(sample('.', 'adverse', 1000, 2071).counts, sample('.', 'adverse', 1000, 2072).counts);
});
