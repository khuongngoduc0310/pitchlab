'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, keeperChance } = require('./engine');
function cutback(stretch = false) {
  const m = new Match({ seed: 2071, fixture: 'lab' });
  const from = m.owner;
  m.launch(from);
  const b = m.ball,
    f = b.flight,
    p = m.players[f.to];
  for (const q of m.players) Object.assign(q, { x: q.s ? 60 : 40, y: 4 + q.n * 4, vx: 0, vy: 0 });
  Object.assign(m.squads[1][0], { x: 103, y: 34 });
  Object.assign(p, {
    x: 95,
    y: 34,
    vx: 1,
    vy: 0,
    energy: 1,
    facing: 0,
    lookAngle: 0,
    finishing: 19,
    technique: 19,
    composure: 19,
    firstTouch: 19,
  });
  Object.assign(b, { x: 95, y: 33.6, vx: 0, vy: 12, z: 0.05 });
  Object.assign(f, { age: 0.55, duration: 0.8, peak: 0.06, endZ: 0, air: null });
  m.actionRolls.reception[p.id] = () => {
    const { stretch: s, loss } = m.touchProfile(p, f);
    return stretch ? 1 - loss - s / 2 : 0;
  };
  let draws = 0;
  m.actionRolls.finish[p.id] = () => (draws++ === 0 ? 0 : 0.5);
  m.vary = false;
  m.step();
  return { m, p, b };
}

test('a first-time strike uses the actual incoming position, height and pass credit', () => {
  const { m, p, b } = cutback();
  const f = b.flight,
    shot = m.shotLog[0],
    pass = m.analytics.passes.at(-1);
  assert.equal(f.kind, 'shot');
  assert.equal(shot.firstTime, true);
  assert.equal(shot.id, p.id);
  assert.equal(shot.t, p.receivedAt);
  assert.equal(pass.ended, shot.t);
  assert.equal(pass.outcome, 'Complete');
  assert.equal(pass.shot, shot);
  assert.deepEqual(pass.endpoint, { x: shot.x, y: shot.y });
  assert.equal(f.startZ, b.z);
  assert.ok(f.startZ > 0);
  assert.equal(p.trap, null);
  assert.equal(m.owner, null);
  assert.equal(shot.strike.aim, f.y);
  assert.equal(shot.strike.pace, shot.speed);
  assert.equal(shot.xG, shot.estimate.base * shot.estimate.contact);
  const saved = structuredClone({ strike: shot.strike, estimate: shot.estimate, xG: shot.xG });
  m.advance(1);
  assert.notEqual(shot.result, 'in flight');
  assert.deepEqual({ strike: shot.strike, estimate: shot.estimate, xG: shot.xG }, saved);
});

test('a stretched reception must settle before the same shooting opportunity can be taken', () => {
  const { m, p } = cutback(true);
  assert.equal(m.owner, p);
  assert.equal(p.lastControl.outcome, 'stretched');
  assert.equal(p.plan.type, 'shot');
  assert.equal(m.shotLog.length, 0);
  const until = p.trap.until;
  assert(p.readyAt >= until);
  while (m.t < until) {
    assert.equal(m.shotLog.length, 0);
    m.step();
  }
  m.advance(2);
  assert.ok(m.shotLog[0].t >= until);
  assert.equal(m.shotLog[0].firstTime, false);
});

test('keeper reaction stops at the instant the shot crosses his position inside the tick', () => {
  const { m, b } = cutback();
  const f = b.flight;
  const arrival = (m.squads[1][0].x - b.x) / b.vx;
  while (b.flight === f && !f.keeperTried && f.age < 1) m.travel();
  assert(f.keeperTried);
  assert(arrival > f.reaction && arrival < f.age);
  assert(Math.abs(f.log.saveWindow.reaction - (arrival - f.reaction)) < 1e-9);
});

test('the keeper has less time to get down to a low foot shot than a chest-high ball', () => {
  const { m, b } = cutback();
  const k = m.squads[1][0];
  const f = { ...b.flight, duration: 0.63, age: 0.47 };
  const chance = (height, speed) => keeperChance(k, f, 1.5, height, speed);
  assert(chance(0.08, 27) < chance(1.25, 27));
  assert(chance(1.25, 30) < chance(1.25, 24));
  const before = chance(1.25, 27);
  f.log.xG = 0.001;
  assert.equal(chance(1.25, 27), before);
});

test('foot-shot placement follows the selected lane and ignores a changed xG estimate', () => {
  const { m, b } = cutback();
  const f = b.flight;
  const other = cutback();
  assert.deepEqual(f.log, other.b.flight.log);
  f.log.xG = 0.00001;
  other.b.flight.log.xG = 0.99999;
  m.advance(1);
  other.m.advance(1);
  assert.equal(f.log.result, other.m.shotLog[0].result);
  assert.deepEqual(f.log.end, other.m.shotLog[0].end);
});
