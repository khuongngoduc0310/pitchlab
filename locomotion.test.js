'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { makeTrial, turnTrial, accelerationTrial, gazeTrial } = require('./validation/locomotion-check.cjs');

const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

test('a sprint reversal brakes and regains speed, with more delay than a quarter turn', () => {
  const quarter = turnTrial('.', 90);
  const reverse = turnTrial('.', 180);

  assert(quarter.startSpeed > 6 && reverse.startSpeed > 6);
  assert(quarter.time !== null && reverse.time !== null);
  assert(reverse.time > quarter.time && reverse.time < 3.5);
  assert(reverse.minSpeed < quarter.minSpeed);
  assert(reverse.minSpeed < 3);
  assert(reverse.overshoot > 0.3 && reverse.overshoot < 6);
  assert(quarter.cornerOffset !== null && quarter.cornerOffset < 8);
});

test('a reversal changes velocity and body angle continuously', () => {
  const { p, STEP, tick } = makeTrial('.', {
    x: 55,
    y: 34,
    vx: 7,
    vy: 0,
    facing: 0,
    lookAngle: 0,
    target: { x: 30, y: 34 },
  });
  let lowSpeed = false;
  let braked = false;
  let reversed = false;

  for (let i = 0; i < Math.ceil(3 / STEP); i++) {
    const before = { vx: p.vx, vy: p.vy, facing: p.facing };
    tick();
    const speed = Math.hypot(p.vx, p.vy);
    // One tick cannot instantly redirect a sprint or spin the shoulders.
    assert(Math.hypot(p.vx - before.vx, p.vy - before.vy) < 0.6);
    assert(Math.abs(angle(p.facing - before.facing)) < 0.35);
    assert(Math.abs(angle(p.facing - before.facing) - p.turnRate * STEP) < 1e-8);
    if (i < 3 && speed < 7 && p.motionMode === 'brake') braked = true;
    if (speed < 1.5) lowSpeed = true;
    if (p.vx < -5) {
      reversed = true;
      break;
    }
  }

  assert(braked && lowSpeed && reversed);
});

test('a defender facing the ball accelerates more readily forward than sideways or backwards', () => {
  const forward = accelerationTrial('.', 'forward');
  const lateral = accelerationTrial('.', 'lateral');
  const back = accelerationTrial('.', 'backpedal');

  assert(forward.speed > lateral.speed);
  assert(forward.speed > back.speed);
  assert(lateral.speed > 0.2 && back.speed > 0.2);
  assert.equal(lateral.mode, 'jockey');
  assert(Math.abs(angle(lateral.facing - Math.PI / 2)) < Math.PI / 3);
});

test('a runner can look toward a side ball without turning the body backwards', () => {
  const gaze = gazeTrial('.');

  assert(gaze.past);
  assert(gaze.speed > 5);
  assert(gaze.maxBody < Math.PI / 2);
  assert(gaze.maxGlance !== null && gaze.maxGlance > 0.35);
  assert(gaze.gazeGain > 0);
});

test('orientation crosses the angle boundary by the short route', () => {
  const { p, tick } = makeTrial('.', {
    x: 55,
    y: 34,
    vx: -4,
    vy: 0,
    facing: Math.PI - 0.03,
    lookAngle: Math.PI - 0.03,
    target: { x: 20, y: 32.9 },
  });
  let previous = p.facing;
  let totalTurn = 0;

  for (let i = 0; i < 12; i++) {
    tick();
    totalTurn += Math.abs(angle(p.facing - previous));
    previous = p.facing;
    assert(Number.isFinite(p.turnRate));
  }

  assert(totalTurn < 0.5);
  assert(Math.abs(angle(p.facing + Math.PI - 0.03)) < 0.3);
});

test('acceleration and energy affect an otherwise identical forward start', () => {
  const fast = accelerationTrial('.', 'forward', { acceleration: 19 });
  const slow = accelerationTrial('.', 'forward', { acceleration: 5 });
  const fresh = accelerationTrial('.', 'forward', { energy: 1 });
  const tired = accelerationTrial('.', 'forward', { energy: 0.5 });

  assert(fast.speed > slow.speed);
  assert(fresh.speed > tired.speed);
});

test('agility and balance improve a turn from the same initial sprint velocity', () => {
  function turn(agility, balance) {
    const { p, advance } = makeTrial('.', {
      x: 55,
      y: 34,
      vx: 7,
      vy: 0,
      facing: 0,
      lookAngle: 0,
      agility,
      balance,
      target: { x: 30, y: 34 },
    });
    advance(0.6);
    return { facing: Math.abs(angle(p.facing)), progress: -p.vx };
  }

  const agile = turn(19, 15);
  const lessAgile = turn(5, 15);
  const balanced = turn(15, 19);
  const lessBalanced = turn(15, 5);
  assert(agile.facing > lessAgile.facing);
  assert(balanced.progress > lessBalanced.progress);
});

function deliveryTrial(type, direction, speed = 6) {
  const { m, p, tick } = makeTrial('.', {
    x: 79,
    y: 34,
    vx: direction * speed,
    vy: 0,
    facing: direction > 0 ? 0 : Math.PI,
    lookAngle: direction > 0 ? 0 : Math.PI,
    plan: null,
    readyAt: 0,
  });
  m.side = 0;
  m.ball.owner = p.id;
  Object.assign(m.ball, { x: p.x, y: p.y });
  const q = m.squads[0][8];
  Object.assign(q, { x: 89, y: 34, vx: 0, vy: 0 });
  for (const r of m.squads[1]) Object.assign(r, { x: 98, y: 5 + r.n });
  m.updateShape(true);
  // Hold the chosen option fixed so technique, release time and stride can
  // be compared without a different tactical choice masking their effect.
  const choose = m.choose;
  m.choose = function (player, options) {
    const pick = options.find((o) => o.type === type && (type === 'shot' || o.to === q.id));
    assert.ok(pick);
    return choose.call(this, player, [pick], 1);
  };
  m.onBall(p);
  const ready = p.readyAt;
  while (m.t < ready && m.t < 3) tick();
  assert.equal(p.readyAt, ready);
  assert.ok(m.t >= ready);
  const strain = p.plan.body.strain;
  const delta = p.x - 79;
  const release = Math.hypot(p.vx, p.vy);
  m.launch(p);
  assert.equal(m.ball.flight?.kind, type);
  return { ready, release, delta, strain };
}

for (const type of ['pass', 'shot']) {
  test('an aligned running ' + type + ' carries momentum, a reverse one needs time to brake', () => {
    const open = deliveryTrial(type, 1);
    const closed = deliveryTrial(type, -1);
    const standing = deliveryTrial(type, 1, 0);
    assert(open.release > 4 && open.delta > 0.5);
    assert(closed.ready > open.ready + 0.3);
    assert(closed.strain > open.strain);
    assert(closed.release < 1.5);
    assert.equal(standing.release, 0);
    assert.equal(standing.delta, 0);
  });
}

test('the planted leg releases after a sprint reversal and cancels if the route straightens', () => {
  const { p, tick, advance } = makeTrial('.', { vx: 7, target: { x: 12, y: 34 } });
  tick();
  assert(p.plantTime > 0);
  p.target = { x: 80, y: 34 };
  tick();
  assert.equal(p.plantTime, 0);
  p.target = { x: 12, y: 34 };
  let still = 0;
  for (let i = 0; i < 44; i++) {
    tick();
    if (p.motionMode === 'pivot' && Math.hypot(p.vx, p.vy) < 0.05) still++;
  }
  assert(still >= 2 && still <= 8);
  advance(1);
  assert(p.vx < -5 && p.plantTime === 0);
});

test('the taker stays on the mark and looks at the restart, with no stale turn after a whistle', () => {
  const { Match } = require('./engine');
  const m = new Match({ seed: 2071 });
  const starter = m.owner;
  const at = [starter.x, starter.y];
  const adjacent = m.players[6];
  Object.assign(adjacent, { x: starter.x + 0.4, y: starter.y, turnRate: 4, plantTime: 0.15 });
  m.separateBodies();
  assert.deepEqual([starter.x, starter.y], at);
  m.advance(0.6);
  assert.deepEqual([starter.x, starter.y], at);
  assert.equal(starter.motionMode, 'set');
  assert.equal(starter.lookAngle, starter.facing);
  m.whistle('Corner', 0, 104.5, 67.5);
  for (const q of m.active) {
    assert.equal(q.plantTime, 0);
    assert.equal(q.turnRate, 0);
    assert.equal(q.setForRestart, false);
    assert.equal(q.lookAngle, q.facing);
  }
  m.restart();
  const p = m.owner,
    target = p.plan.target;
  assert.equal(p.facing, Math.atan2(target.y - p.y, target.x - p.x));
  assert.equal(p.readyAt, m.t + 0.55);
  const spot = [p.x, p.y];
  m.advance(0.5);
  assert.equal(m.owner, p);
  assert.deepEqual([p.x, p.y], spot);
  assert.equal(p.motionMode, 'set');
  m.advance(0.1);
  assert(!m.restartKick);
  assert(!p.setForRestart);
  assert.equal(m.restartLog.length, 1);
});

test('neither a turn nor a glance advances any roll sequence or alters a saved tactic', () => {
  const { m, p, advance } = makeTrial('.', { vx: 7, target: { x: 12, y: 34 } });
  const { m: ref } = makeTrial('.');
  const skills = require('./engine').skillProfile(p);
  advance(2.1);
  assert.deepEqual(require('./engine').skillProfile(p), skills);
  assert.equal(m.physics(), ref.physics());
  assert.equal(m.clockRoll(), ref.clockRoll());
  for (const group of ['rolls', 'touchRolls']) assert.equal(m[group][p.id](), ref[group][p.id]());
  for (const group of Object.keys(m.actionRolls))
    assert.equal(m.actionRolls[group][p.id](), ref.actionRolls[group][p.id]());
});
