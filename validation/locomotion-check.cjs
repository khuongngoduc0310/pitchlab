'use strict';

// Isolated, deterministic motion experiments. Only Match.move is advanced.
// Targets and ball positions stay fixed, and no other player can repel the subject.
const path = require('node:path');
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const speed = (p) => Math.hypot(p.vx, p.vy);
const heading = (p) => Math.atan2(p.vy, p.vx);
const rounded = (n) => (Number.isFinite(n) ? +n.toFixed(3) : null);

function makeTrial(root, overrides = {}) {
  const { Match, STEP, W, H } = require(path.resolve(root, 'engine.js'));
  const m = new Match({ seed: 2071, analytics: false });
  const p = m.squads[0][6];
  m.active = [p];
  m.side = 0;
  m.ball.owner = null;
  Object.assign(p, {
    x: 45,
    y: 34,
    vx: 0,
    vy: 0,
    facing: 0,
    energy: 1,
    pace: 16,
    acceleration: 15,
    agility: 15,
    balance: 15,
    plan: { type: 'run' },
    target: { x: 90, y: 34 },
    assignment: null,
    commit: null,
    recoverUntil: 0,
    ...overrides,
  });
  Object.assign(m.ball, { x: 52, y: 60, vx: 0, vy: 0, flight: null });
  function tick() {
    m.move(p);
    m.t += STEP;
    if (![p.x, p.y, p.vx, p.vy, p.facing, p.energy].every(Number.isFinite))
      throw Error('Non-finite player state');
    if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) throw Error('Player left pitch');
  }
  function advance(seconds) {
    for (let i = 0; i < Math.round(seconds / STEP); i++) tick();
  }
  return { m, p, STEP, tick, advance };
}

function turnTrial(root, degrees) {
  const { p, STEP, tick, advance } = makeTrial(root);
  advance(1.6);
  const start = { x: p.x, y: p.y, speed: speed(p) };
  const a = (degrees * Math.PI) / 180;
  p.target = { x: p.x + 25 * Math.cos(a), y: p.y + 25 * Math.sin(a) };
  let minimum = start.speed,
    overshoot = 0,
    distance = 0;
  let time = null,
    alignedTime = null,
    alignedOffset = null,
    previous = { x: p.x, y: p.y };
  for (let i = 1; i <= Math.ceil(4 / STEP); i++) {
    tick();
    const t = i * STEP,
      v = speed(p);
    minimum = Math.min(minimum, v);
    overshoot = Math.max(overshoot, p.x - start.x);
    distance += Math.hypot(p.x - previous.x, p.y - previous.y);
    previous = { x: p.x, y: p.y };
    if (alignedTime == null && v > 0.5 && Math.abs(angle(heading(p) - a)) < Math.PI / 12) {
      alignedTime = t;
      alignedOffset =
        Math.abs(p.x - start.x) * Math.abs(Math.sin(a)) + Math.abs(p.y - start.y) * Math.abs(Math.cos(a));
    }
    if (v * Math.cos(heading(p) - a) >= 0.8 * start.speed) {
      time = t;
      break;
    }
  }
  return {
    startSpeed: start.speed,
    minSpeed: minimum,
    time,
    alignedTime,
    overshoot,
    cornerOffset: alignedOffset,
    distance,
  };
}

function accelerationTrial(root, direction, attributes = {}) {
  // The defender faces the ball along +Y while moving forward, sideways or backwards.
  const { m, p, STEP, tick } = makeTrial(root, {
    facing: Math.PI / 2,
    s: 1,
    plan: { type: 'press', mode: 'jockey' },
    ...attributes,
  });
  m.side = 0;
  Object.assign(m.ball, { x: p.x, y: p.y + 2 });
  const delta = direction === 'forward' ? [0, 2] : direction === 'backpedal' ? [0, -2] : [2, 0];
  p.target = { x: p.x + delta[0], y: p.y + delta[1] };
  for (let i = 0; i < Math.round(0.4 / STEP); i++) tick();
  return {
    speed: speed(p),
    displacement: Math.hypot(p.x - 45, p.y - 34),
    facing: p.facing,
    mode: p.motionMode ?? null,
  };
}

function gazeTrial(root) {
  const { m, p, STEP, tick } = makeTrial(root, { vx: 6 });
  Object.assign(m.ball, { x: 52, y: 38 });
  let maxBody = 0,
    maxLook = 0,
    maxGlance = 0,
    gazeGain = 0,
    past = false,
    samples = 0;
  for (let i = 0; i < Math.round(2 / STEP); i++) {
    tick();
    if (p.x > m.ball.x + 2 && p.x < m.ball.x + 7) {
      past = true;
      maxBody = Math.max(maxBody, Math.abs(angle(p.facing)));
      if (Number.isFinite(p.lookAngle)) {
        maxLook = Math.max(maxLook, Math.abs(angle(p.lookAngle)));
        const ballAngle = Math.atan2(m.ball.y - p.y, m.ball.x - p.x);
        maxGlance = Math.max(maxGlance, Math.abs(angle(p.lookAngle - p.facing)));
        gazeGain += Math.abs(angle(ballAngle - p.facing)) - Math.abs(angle(ballAngle - p.lookAngle));
        samples++;
      }
    }
  }
  return {
    past,
    maxBody,
    maxLook: samples ? maxLook : null,
    maxGlance: samples ? maxGlance : null,
    gazeGain: samples ? gazeGain / samples : null,
    speed: speed(p),
  };
}

function report(root) {
  return {
    quarterTurn: turnTrial(root, 90),
    reversal: turnTrial(root, 180),
    jockeyForward: accelerationTrial(root, 'forward'),
    jockeyLateral: accelerationTrial(root, 'lateral'),
    jockeyBackpedal: accelerationTrial(root, 'backpedal'),
    gaze: gazeTrial(root),
  };
}

function print(root) {
  const results = report(root);
  console.log('Project:', path.resolve(root));
  console.table(
    Object.fromEntries(
      Object.entries(results).map(([k, v]) => [
        k,
        Object.fromEntries(
          Object.entries(v).map(([key, value]) => [key, typeof value === 'number' ? rounded(value) : value]),
        ),
      ]),
    ),
  );
}
module.exports = { makeTrial, turnTrial, accelerationTrial, gazeTrial, report };
if (require.main === module) print(process.argv[2] || path.resolve(__dirname, '..'));
