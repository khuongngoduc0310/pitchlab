'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeCase, sample, interceptTrial, redirectTrial } = require('./validation/passing-check.cjs');

test('pass weight increases with distance and remains finite', () => {
  const short = makeCase('.', 'short').weight;
  const medium = makeCase('.', 'medium').weight;
  const long = makeCase('.', 'long').weight;
  for (const result of [short, medium, long]) {
    assert(['Soft', 'Normal', 'Driven', 'Lofted'].includes(result.weight));
    assert(Number.isFinite(result.speed) && result.speed > 0);
  }
  assert(short.speed < medium.speed);
  assert(medium.speed < long.speed);
});

test('a direct long pass can be lofted while pressure changes short pass weight', () => {
  const long = makeCase('.', 'long');
  long.p.ip = { ...long.p.ip, distance: 1 };
  long.q.ip = { ...long.q.ip, special: 'target' };
  const lofted = long.m.passWeight(long.p, long.q, long.d, 0.8);
  assert.equal(lofted.weight, 'Lofted');
  assert.equal(makeCase('.', 'short').weight.weight, 'Soft');
  assert.notEqual(makeCase('.', 'pressured').weight.weight, 'Soft');
});

test('pressure and an awkward one-touch increase delivery error', () => {
  const easy = sample('.', 'short', 2000);
  const pressured = sample('.', 'pressured', 2000);
  assert(pressured.rmsWeight > easy.rmsWeight);
  assert(pressured.rmsDirection > easy.rmsDirection);
});

test('a skilled passer is more accurate on the same difficult delivery', () => {
  const elite = sample('.', 'elite', 2000);
  const average = sample('.', 'average', 2000);
  assert(elite.rmsWeight < average.rmsWeight);
  assert(elite.rmsDirection < average.rmsDirection);
});

test('interception chances fall with distance and pace within the reach gate', () => {
  const near = interceptTrial('.', 0.4);
  const far = interceptTrial('.', 0.95);
  const faster = interceptTrial('.', 0.4, 1, 25);
  const skilled = interceptTrial('.', 0.4, 1, 14, 0.4, 19);
  const weak = interceptTrial('.', 0.4, 1, 14, 0.4, 8);
  for (const chance of [near, far, faster, skilled, weak]) assert(chance >= 0 && chance <= 1);
  assert(near > far);
  assert(near > faster);
  assert(skilled > weak);
});

test('a settled touch offers a better first-time pass than a stretched or stale touch', () => {
  const clean = redirectTrial('.');
  const stretched = redirectTrial('.', { outcome: 'stretched' });
  const stale = redirectTrial('.', { t: -2 });
  const pressured = redirectTrial('.', { pressure: 0.9, pace: 22 });
  for (const chance of [clean, stretched, stale, pressured]) assert(chance >= 0 && chance <= 1);
  assert.equal(stretched, 0);
  assert.equal(redirectTrial('.', {}, { margin: -0.1 }), 0);
  assert.equal(redirectTrial('.', {}, { crossing: true }), 0);
  assert.equal(redirectTrial('.', { context: 'cushion' }), 0);
  assert(clean > stale);
  assert(clean > pressured);
});

test('redirect skill and body shape affect first-time passing', () => {
  const skilled = redirectTrial('.', {}, {}, 19);
  const weak = redirectTrial('.', {}, {}, 8);
  const open = redirectTrial('.', {}, { body: { angle: 5, strain: 0.05 } });
  const closed = redirectTrial('.', {}, { body: { angle: 150, strain: 1 } });
  assert(skilled > weak);
  assert(open > closed);
});

test('delivery errors reproduce and do not advance unrelated streams', () => {
  const a = makeCase('.', 'short');
  const b = makeCase('.', 'short');
  const first = a.m.deliveryError(a.p, a.o, a.d, a.pressure);
  const matching = b.m.deliveryError(b.p, b.o, b.d, b.pressure);
  assert.deepEqual(first, matching);
  a.m.deliveryError(a.p, a.o, a.d, a.pressure);
  assert.equal(a.m.physics(), b.m.physics());
  assert.equal(a.m.clockRoll(), b.m.clockRoll());
  assert.equal(a.m.actionRolls.reception[a.p.id](), b.m.actionRolls.reception[b.p.id]());
  assert.equal(a.m.actionRolls.finish[a.p.id](), b.m.actionRolls.finish[b.p.id]());
  assert.equal(a.m.actionRolls.delivery[a.q.id](), b.m.actionRolls.delivery[b.q.id]());
  assert.deepEqual(sample('.', 'average', 1000, 2071), sample('.', 'average', 1000, 2071));
  assert.notDeepEqual(sample('.', 'average', 1000, 2071), sample('.', 'average', 1000, 2072));
});
