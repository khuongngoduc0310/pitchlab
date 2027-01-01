'use strict';

// Fixed-input shot preparation trials. No outcome rolls or full matches are
// needed to compare the geometry and execution of otherwise identical shots.
const path = require('node:path');

const cases = {
  settled: {},
  closeRange: { range: 8 },
  longRange: { range: 22 },
  running: { velocity: 7 },
  technical: { skill: 19 },
  poor: { skill: 8 },
  firstTime: { firstTime: true },
  weakFoot: { weak: true },
  turned: { angle: 120, strain: 0.85 },
  pressured: { pressure: 0.9 },
  tired: { energy: 0.42 },
  keeperDeep: { keeperX: 103.5, keeperY: 33 },
  keeperAdvanced: { keeperX: 97, keeperY: 33 },
};

function makeCase(root, spec = {}, side = 0) {
  if (typeof spec === 'string') spec = cases[spec];
  if (!spec) throw Error('Unknown strike trial');
  const { Match, Finishing, shotView, keeperChance, W, H } = require(path.resolve(root, 'engine.js'));
  if (typeof Finishing.strike !== 'function') throw Error('Missing Finishing.strike');
  const m = new Match({ seed: 2071, analytics: false });
  const p = m.squads[side][8],
    k = m.squads[1 - side][0];
  const sign = side ? -1 : 1;
  const point = (x, y) => (side ? { x: W - x, y: H - y } : { x, y });
  const skill = spec.skill ?? 15;
  const origin = point(W - (spec.range ?? 15), 34);
  Object.assign(p, {
    ...origin,
    vx: sign * (spec.velocity ?? 0),
    vy: 0,
    facing: side ? Math.PI : 0,
    lookAngle: side ? Math.PI : 0,
    finishing: skill,
    technique: skill,
    composure: skill,
    balance: skill,
    agility: skill,
    firstTouch: skill,
    weakFoot: 14,
    energy: spec.energy ?? 1,
  });
  Object.assign(k, {
    ...point(spec.keeperX ?? 103.5, spec.keeperY ?? 33),
    vx: 0,
    vy: 0,
    facing: side ? 0 : Math.PI,
  });
  m.side = side;
  m.active = [p, k];
  m.onField = side ? [[k], [p]] : [[p], [k]];
  Object.assign(m.ball, { ...origin, vx: 0, vy: 0, z: 0, owner: p.id, flight: null });
  p.lastControl = {
    t: m.t,
    context: 'ground',
    outcome: 'clean',
    pace: 13,
    pressure: 0.1,
    difficulty: 0.25,
    canRedirect: true,
    ...spec.control,
  };
  const body = { angle: spec.angle ?? 10, weak: spec.weak ?? false, strain: spec.strain ?? 0.1 };
  const blockers = [k];
  if (spec.blocker) {
    const d = m.squads[1 - side][1];
    Object.assign(d, point(spec.blocker.x, spec.blocker.y));
    blockers.push(d);
    m.active.push(d);
    m.onField[1 - side].push(d);
  }
  const view = shotView(p, blockers, m.ball);
  const pressure = spec.pressure ?? 0;
  return { m, p, k, body, view, pressure, firstTime: !!spec.firstTime, Finishing, keeperChance };
}

function trial(root, spec, side = 0) {
  const { p, k, body, view, pressure, firstTime, Finishing } = makeCase(root, spec, side);
  return { ...Finishing.strike(p, body, view, k, pressure, firstTime), xG: view.xG, viewAim: view.aim };
}

function saveTrial(root, { gap = 1, height = 1, speed = 25, age = 0.34, planted = true } = {}) {
  const { k, view, keeperChance } = makeCase(root);
  const f = { duration: 0.6, age, reaction: 0.12, planted, view };
  return keeperChance(k, f, gap, height, speed);
}

function report(root) {
  return Object.fromEntries(Object.keys(cases).map((name) => [name, trial(root, name)]));
}

module.exports = { cases, makeCase, trial, saveTrial, report };
if (require.main === module) {
  const root = process.argv[2] || path.resolve(__dirname, '..');
  const rows = Object.fromEntries(
    Object.entries(report(root)).map(([name, r]) => [
      name,
      Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v])),
    ]),
  );
  console.log('Project:', path.resolve(root));
  console.table(rows);
  console.table({
    saves: {
      close: saveTrial(root, { gap: 0.5 }),
      wide: saveTrial(root, { gap: 2 }),
      planted: saveTrial(root),
      moving: saveTrial(root, { planted: false }),
    },
  });
}
