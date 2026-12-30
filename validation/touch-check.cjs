'use strict';

// Paired, fixed-input first-touch trials. The same uniform draws are supplied
// to each case so outcome differences reflect the delivery and player inputs.
const path = require('node:path');

const cases = {
  easy: { pace: 3, velocity: 0 },
  lowSkillSlow: { pace: 3, velocity: 0, skill: 5 },
  adverse: { pace: 19, velocity: 6, facing: Math.PI / 2, pressure: 1.4, crossing: true },
  tired: { pace: 13, velocity: 7, energy: 0.42 },
  fresh: { pace: 13, velocity: 7, energy: 1 },
  elite: { pace: 19, velocity: 6, facing: Math.PI / 2, pressure: 1.4, crossing: true, skill: 19 },
  average: { pace: 19, velocity: 6, facing: Math.PI / 2, pressure: 1.4, crossing: true, skill: 11 },
  cushion: { pace: 8, velocity: 1, height: 1.7, crossing: true, context: 'cushion' },
  highFast: { pace: 19, velocity: 5, height: 2.1, crossing: true, context: 'cushion' },
};

function makeCase(root, spec = {}, side = 0) {
  if (typeof spec === 'string') spec = cases[spec];
  if (!spec) throw Error('Unknown trial');
  const { Match, W, H } = require(path.resolve(root, 'engine.js'));
  const m = new Match({ seed: 2071, analytics: false });
  if (typeof m.touchProfile !== 'function' || typeof m.resolveTouch !== 'function')
    throw Error('This project does not provide the first-touch trial API.');
  const p = m.squads[side][6],
    mate = m.squads[side][5],
    rival = m.squads[1 - side][6];
  const sign = side ? -1 : 1;
  const point = (x, y) => (side ? { x: W - x, y: H - y } : { x, y });
  const facing = (spec.facing ?? Math.PI) + (side ? Math.PI : 0);
  const skill = spec.skill ?? 14;
  Object.assign(p, {
    ...point(52.5, 34),
    vx: sign * (spec.velocity ?? 0),
    vy: 0,
    facing,
    lookAngle: facing,
    turnRate: 0,
    energy: spec.energy ?? 1,
    firstTouch: skill,
    control: skill,
    technique: skill,
    composure: skill,
    balance: skill,
    agility: skill,
    target: point(65, 34),
  });
  Object.assign(mate, point(spec.mateNear ? 52.7 : 35, 34));
  Object.assign(rival, point(52.5, 34 + (spec.pressure ?? 20)));
  m.onField = side ? [[rival], [p, mate]] : [[p, mate], [rival]];
  m.active = [p, mate, rival];
  m.side = side;
  const f = { kind: 'pass', from: mate.id, to: p.id, decision: { crossing: !!spec.crossing } };
  Object.assign(m.ball, {
    ...point(52.1, 34),
    vx: sign * (spec.pace ?? 3),
    vy: 0,
    z: spec.height ?? 0,
    owner: null,
    flight: f,
  });
  return { m, p, mate, rival, f, context: spec.context ?? 'ground' };
}

// Independent uniform draws, shared across cases for paired comparisons.
function uniforms(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function sample(root, spec, count = 1000, seed = 2071, side = 0) {
  const { m, p, f, context } = makeCase(root, spec, side);
  const rng = uniforms(seed);
  m.actionRolls.reception[p.id] = rng;
  const profile = m.touchProfile(p, f, context);
  const counts = { clean: 0, stretched: 0, heavy: 0, deflected: 0 };
  let delay = 0,
    settled = 0;
  for (let i = 0; i < count; i++) {
    const result = m.resolveTouch(p, f, context);
    if (!Object.hasOwn(counts, result.outcome)) throw Error('Unexpected outcome: ' + result.outcome);
    if (!Number.isFinite(result.delay)) throw Error('Non-finite touch delay');
    counts[result.outcome]++;
    if (result.outcome === 'clean' || result.outcome === 'stretched') {
      delay += result.delay;
      settled++;
    }
  }
  return { profile, count, counts, settled, meanDelay: settled ? delay / settled : null };
}

function report(root, count = 1000) {
  return Object.fromEntries(Object.keys(cases).map((name) => [name, sample(root, name, count)]));
}

module.exports = { cases, makeCase, uniforms, sample, report };
if (require.main === module) {
  const root = process.argv[2] || path.resolve(__dirname, '..');
  const count = Number(process.argv[3] || 1000);
  if (!Number.isSafeInteger(count) || count < 1) throw Error('Sample count must be a positive integer');
  const rows = Object.fromEntries(
    Object.entries(report(root, count)).map(([name, r]) => [
      name,
      {
        n: r.count,
        ...r.counts,
        cleanPct: +((100 * r.counts.clean) / r.count).toFixed(1),
        settled: r.settled,
        meanDelay: r.meanDelay === null ? null : +r.meanDelay.toFixed(3),
        pressure: +r.profile.pressure.toFixed(3),
        pace: +r.profile.pace.toFixed(3),
        difficulty: +r.profile.difficulty.toFixed(3),
      },
    ]),
  );
  console.log('Project:', path.resolve(root));
  console.table(rows);
}
