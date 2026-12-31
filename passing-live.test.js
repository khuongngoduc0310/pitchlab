'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, STEP, dist } = require('./engine');

test('an open-play redirect completes one pass and starts the next at the same place and tick', () => {
  const m = new Match({ seed: 2078 });
  while (m.t < 15 && !m.ball.flight?.decision?.oneTouch) m.step();
  const f = m.ball.flight;
  assert.ok(f?.decision?.oneTouch);
  const p = m.players[f.from];
  const [incoming, outgoing] = m.analytics.passes.slice(-2);
  assert.equal(incoming.receiver, p.id);
  assert.equal(incoming.outcome, 'Complete');
  assert.equal(incoming.ended, outgoing.t);
  assert.deepEqual(incoming.endpoint, outgoing.origin);
  assert.equal(p.receivedAt, m.t);
  assert.equal(p.lastControl.outcome, 'clean');
  assert.equal(p.lastControl.delay, 0);
  assert.equal(p.trap, null);
  assert.equal(m.owner, null);
  assert.equal(m.analytics.pending, outgoing);
  assert.equal(outgoing.oneTouch, true);
  assert.equal(outgoing.weight, p.lastDelivery.weight);
  assert.equal(outgoing.speed, Math.hypot(m.ball.vx, m.ball.vy));
  assert.equal(m.analytics.touches.filter((x) => x.pass === incoming.id).length, 1);
  assert.equal(outgoing.type, f.decision.delivery);
  m.advance(2);
  assert.notEqual(outgoing.outcome, 'In flight');
  assert.equal(m.analytics.passes.length, m.stats[0].passes + m.stats[1].passes);
});

// Keep the intended point fixed, then vary a single component of the kick.
function release(weightError, directionError = 0) {
  const m = new Match({ seed: 2071 });
  const p = m.owner,
    q = m.players[6] === p ? m.players[7] : m.players[6];
  for (const t of m.players) Object.assign(t, { x: t.s ? 103 : 8, y: 55, vx: 0, vy: 0 });
  Object.assign(p, { x: 70, y: 12 });
  Object.assign(m.ball, { x: 70, y: 12, z: 0 });
  Object.assign(q, { x: 98, y: 12 });
  p.plan = { type: 'pass', to: q.id, weight: 'Driven', speed: 22, delivery: 'Pass', target: q };
  m.deliveryError = () => ({ weightError, directionError });
  m.launch(p);
  assert.equal(m.ball.flight.kind, 'pass');
  assert.equal(m.ball.flight.projected.x, 98);
  assert.equal(m.ball.flight.x, 98 + weightError);
  assert.equal(m.ball.flight.y, 12 + directionError);
  return { m, q, record: m.analytics.pending };
}

test('an overhit delivery runs out of play while a short pass lets a recovering opponent step in', () => {
  const long = release(9),
    short = release(-9),
    square = release(0, 2);
  assert(long.m.ball.vx > square.m.ball.vx);
  assert(square.m.ball.vx > short.m.ball.vx);
  assert.equal(short.m.ball.vy, 0);
  assert.equal(square.m.ball.flight.directionError, 2);
  assert.equal(square.m.ball.flight.weightError, 0);
  for (const { m, q } of [long, short]) {
    q.y += 4; // The runner checks away after the ball has left the foot.
    const d = m.players[14];
    Object.assign(d, { x: 87, y: 18, vy: -5, facing: -Math.PI / 2 });
    m.physics = () => 0;
    m.actionRolls.reception[d.id] = () => 0;
    for (let i = 0; i < 90 && !m.owner && !m.stop; i++) {
      d.y = Math.max(12, d.y + d.vy * STEP);
      m.t += STEP;
      m.travel();
    }
  }
  assert.equal(short.m.owner?.id, 14);
  assert.equal(short.record.outcome, 'Intercepted');
  assert.equal(long.m.stop?.name, 'Goal kick');
  assert.equal(long.record.weightError, 9);
});

test('the same defender has a better chance arriving in stride than late, retreating or looking away', () => {
  const { m } = release(0);
  const d = m.players[14],
    f = m.ball.flight;
  Object.assign(d, { x: 71, y: 12, facing: Math.PI, vx: -4 });
  const chance = () => m.interceptChance(d, f, dist(d, m.ball), 1.22);
  f.age = 0.6;
  const ready = chance();
  d.vx = 4;
  assert(chance() < ready);
  d.vx = -4;
  d.facing = 0;
  assert(chance() < ready);
  d.facing = Math.PI;
  f.age = 0.1;
  assert(chance() < ready);
});
