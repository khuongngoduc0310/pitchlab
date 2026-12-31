'use strict';

// Fixed-input passing experiments. Identical random draws are paired across cases.
const path = require('node:path');
const cases = {
  short: { distance: 8 },
  medium: { distance: 22 },
  long: { distance: 42 },
  pressured: { distance: 8, pressure: 0.75, angle: 50, strain: 0.48, oneTouch: true },
  elite: { distance: 28, pressure: 0.85, angle: 95, strain: 0.9, intoSpace: true, skill: 19 },
  average: { distance: 28, pressure: 0.85, angle: 95, strain: 0.9, intoSpace: true, skill: 11 },
};

function uniforms(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCase(root, spec = {}) {
  if (typeof spec === 'string') spec = cases[spec];
  if (!spec) throw Error('Unknown passing trial');
  const { Match } = require(path.resolve(root, 'engine.js'));
  const m = new Match({ seed: 2071, analytics: false });
  for (const key of ['passWeight', 'deliveryError', 'interceptChance', 'redirectChance'])
    if (typeof m[key] !== 'function') throw Error('Missing Match.' + key);
  const p = m.squads[0][6],
    q = m.squads[0][7],
    rival = m.squads[1][6];
  const skill = spec.skill ?? 14,
    d = spec.distance ?? 8,
    pressure = spec.pressure ?? 0;
  Object.assign(p, {
    x: 36,
    y: 34,
    vx: 0,
    vy: 0,
    facing: 0,
    lookAngle: 0,
    energy: 1,
    passing: skill,
    technique: skill,
    composure: skill,
    decisions: skill,
    firstTouch: skill,
    vision: skill,
    balance: skill,
    agility: skill,
  });
  Object.assign(q, { x: 36 + d, y: 34 });
  Object.assign(rival, { x: 70, y: 50, vx: 0, vy: 0 });
  m.side = 0;
  m.active = [p, q, rival];
  m.onField = [[p, q], [rival]];
  Object.assign(m.ball, { x: p.x, y: p.y, vx: 0, vy: 0, owner: p.id, flight: null });
  const weight = m.passWeight(p, q, d, pressure);
  const o = {
    type: 'pass',
    to: q.id,
    weight: weight.weight,
    speed: weight.speed,
    target: { x: q.x, y: q.y },
    margin: 0.5,
    body: { angle: spec.angle ?? 10, strain: spec.strain ?? 0.1 },
    intoSpace: !!spec.intoSpace,
    oneTouch: !!spec.oneTouch,
  };
  return { m, p, q, rival, d, pressure, weight, o };
}

function sample(root, spec, count = 1000, seed = 2071) {
  const { m, p, d, pressure, weight, o } = makeCase(root, spec);
  m.actionRolls.delivery[p.id] = uniforms(seed);
  let w = 0,
    dir = 0,
    sqW = 0,
    sqDir = 0;
  for (let i = 0; i < count; i++) {
    const e = m.deliveryError(p, o, d, pressure);
    if (![e.weightError, e.directionError].every(Number.isFinite)) throw Error('Invalid delivery error');
    w += e.weightError;
    dir += e.directionError;
    sqW += e.weightError ** 2;
    sqDir += e.directionError ** 2;
  }
  return {
    count,
    weight,
    meanWeight: w / count,
    meanDirection: dir / count,
    rmsWeight: Math.sqrt(sqW / count),
    rmsDirection: Math.sqrt(sqDir / count),
  };
}

function interceptTrial(root, gap = 0.5, reach = 1, speed = 14, age = 0.4, skill = 14) {
  const { m, rival } = makeCase(root);
  Object.assign(rival, {
    x: 45,
    y: 34 + gap,
    defending: skill,
    anticipation: skill,
    positioning: skill,
    agility: skill,
    decisions: skill,
    acceleration: skill,
  });
  Object.assign(m.ball, { x: 45, y: 34, vx: speed, vy: 0, owner: null });
  const f = { kind: 'pass', age, from: 6, to: 7, decision: { crossing: false } };
  return m.interceptChance(rival, f, gap, reach);
}

function redirectTrial(root, control = {}, action = {}, skill = 14) {
  const { m, p, o } = makeCase(root, { skill });
  p.lastControl = { context: 'ground', outcome: 'clean', pace: 8, pressure: 0, t: m.t, ...control };
  Object.assign(o, action);
  return m.redirectChance(p, o);
}

function report(root, count = 1000) {
  return Object.fromEntries(Object.keys(cases).map((name) => [name, sample(root, name, count)]));
}

module.exports = { cases, makeCase, uniforms, sample, interceptTrial, redirectTrial, report };
if (require.main === module) {
  const root = process.argv[2] || path.resolve(__dirname, '..');
  const count = Number(process.argv[3] || 1000);
  if (!Number.isSafeInteger(count) || count < 1) throw Error('Sample count must be a positive integer');
  const rows = Object.fromEntries(
    Object.entries(report(root, count)).map(([name, r]) => [
      name,
      {
        n: r.count,
        weight: r.weight.weight,
        speed: +r.weight.speed.toFixed(2),
        meanWeight: +r.meanWeight.toFixed(3),
        meanDirection: +r.meanDirection.toFixed(3),
        rmsWeight: +r.rmsWeight.toFixed(3),
        rmsDirection: +r.rmsDirection.toFixed(3),
      },
    ]),
  );
  console.log('Project:', path.resolve(root));
  console.table(rows);
  console.table({
    interception: { near: interceptTrial(root, 0.5), far: interceptTrial(root, 0.95) },
    redirect: { clean: redirectTrial(root), stretched: redirectTrial(root, { outcome: 'stretched' }) },
  });
}
