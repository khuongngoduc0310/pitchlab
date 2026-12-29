'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  Match,
  Tactics,
  execution,
  skillProfile,
  dist,
  jumpHeight,
  heightAt,
  aerialRating,
} = require('./engine.js');
const fixture = (scenario, extra = {}) => new Match({ scenario, seed: 2071, ...extra });
const next = (m, condition, seconds = 6) => {
  const deadline = m.t + seconds;
  while (!condition() && m.t < deadline) m.step();
  assert.ok(condition(), 'Expected event by ' + deadline.toFixed(1) + ' s');
};

test('a rotation reserves three jobs before the runner leaves midfield', () => {
  const m = fixture('exchange'),
    runner = m.players[7],
    wing = m.players[6],
    cover = m.players[5];
  assert.equal(m.exchange.runner, runner.id);
  assert.equal(m.exchange.wing, wing.id);
  assert.equal(m.exchange.cover, cover.id);
  assert.equal(runner.duty.canRun, false);
  assert.equal(cover.duty.intent, 'stay');
  assert.ok(wing.target.y < wing.y);
  const y = runner.y;
  m.advance(0.6);
  assert.ok(!m.exchange.released);
  next(m, () => m.exchange?.released);
  assert.ok(wing.y < 55 && runner.y > y);
  assert.equal(runner.duty.canRun, true);
  assert.ok(runner.target.y > wing.y);
  assert.equal(m.stats[0].rotations, 1);
  assert.equal(m.stats[0].released, 1);
  assert.ok(cover.anchor.x < wing.x - 8);
  next(m, () => runner.options.some((o) => o.type === 'run'));
  assert.equal(runner.options.find((o) => o.type === 'run').label, 'Go around the winger');
  assert.equal(runner.options.find((o) => o.type === 'shape').label, 'Move into shape');
});

test('a back three can release a wide centre-back around the wing-back with two defenders behind', () => {
  const cfg = {
    teams: [{ attack: '3-5-2' }],
    attacking: { 3: { roles: { CB: 'Wide centre-back' } } },
    positions: { 1: [57, 57], 3: [44, 46], 5: [39, 34], 7: [49, 36] },
  };
  const m = fixture('exchange', cfg);
  assert.equal(m.exchange.runner, 3);
  assert.equal(m.exchange.wing, 1);
  assert.equal(m.players[3].plan.label, 'Wait for the wing-back');
  next(m, () => m.exchange?.released);
  assert.equal(m.players[3].duty.action, 'Go around the wing-back');
  assert.ok(m.players[3].target.y > m.players[1].y);
  assert.equal(m.players[4].duty.canRun, false);
  assert.equal(m.players[5].duty.canRun, false);
  const exposed = fixture('exchange', { ...cfg, positions: { ...cfg.positions, 5: [69, 32] } });
  assert.equal(exposed.exchange, null);
});

test('coverage, a fixed wide role, a blocked lane and a recycled pass independently cancel the exchange', () => {
  for (const reason of ['cover', 'width', 'block', 'recycle']) {
    const m = fixture('exchange');
    assert.ok(m.exchange);
    const old = m.players[7].y;
    if (reason === 'cover') m.players[5].x = 78;
    if (reason === 'width') m.setPlayer(m.players[6], { attack: { width: 'Stay wider' } });
    if (reason === 'block') Object.assign(m.players[13], { x: 69, y: 62 });
    if (reason === 'recycle') m.receive(m.players[0], null);
    m.updateShape(true);
    assert.equal(m.exchange, null, reason);
    assert.equal(m.players[7].y, old);
    assert.ok(!m.squads[0].some((p) => p.duty.exchange));
  }
});

test('an exposed rotation recovers on loss and the restart clears any remaining assignments', () => {
  const m = fixture('exchange', { teams: [{ transition: 'Regroup' }] });
  m.advance(1.6);
  const runner = m.players[7];
  Object.assign(runner, { x: 75, y: 60 });
  m.receive(m.players[16], null);
  m.updateShape(true);
  assert.equal(m.exchange, null);
  assert.equal(runner.duty, null);
  assert.equal(runner.assignment.rotation, true);
  assert.equal(runner.assignment.task, 'recover');
  assert.ok(runner.assignment.target.x < runner.x);
  assert.ok(m.transition.recover.includes(runner.id));
  assert.equal(runner.x, 75);
  m.kickoff(0);
  assert.equal(m.transition, null);
});

test('separate pre-regain outlets survive into one open counter pass only', () => {
  const m = fixture('outlet'),
    cruz = m.players[17],
    other = m.players[19];
  assert.equal(cruz.assignment.outlet, true);
  assert.ok(dist(cruz.assignment.target, other.assignment.target) > 9);
  next(m, () => m.side === 1 && m.owner?.plan?.breakout, 10);
  assert.equal(m.owner.plan.to, cruz.id);
  assert.equal(cruz.duty.breakout, true);
  assert.ok(m.transition.first);
  next(m, () => m.stats[1].outletPasses === 1);
  assert.equal(m.transition.first, false);
  assert.ok(m.squads[1].every((p) => !p.duty?.breakout));
});

test('secure possession and missing outlets do not manufacture a counter', () => {
  for (const secure of [true, false]) {
    const m = fixture('outlet');
    if (secure) m.setTactics(1, { regain: 'Secure possession' });
    else for (const p of m.squads[1]) if (p.assignment?.outlet) Object.assign(p, { x: 97, y: 55 });
    m.receive(m.players[16], null);
    m.updateShape(true);
    m.onBall(m.owner);
    if (!secure) assert.deepEqual(m.transition.outlets, []);
    assert.ok(m.squads[1].every((p) => !p.duty.breakout));
    assert.ok(!m.owner.options.some((o) => o.breakout));
  }
});

test('profiles round-trip and retain a valid foot and 1–20 skills through kickoffs', () => {
  const m = fixture('aerial'),
    p = m.players[6],
    heading = p.heading;
  m.setPlayer(p, {
    skills: { foot: 'Left', weakFoot: 3, firstTouch: 20, jumpingReach: 1, heading: 45, balance: 1 },
  });
  const cfg = m.configuration();
  assert.equal(p.heading, heading);
  assert.notEqual(p.balance, 1);
  m.kickoff(1);
  assert.equal(p.heading, heading);
  const copy = new Match(cfg);
  assert.deepEqual(skillProfile(p), skillProfile(copy.players[p.id]));
  cfg.skills[6].foot = 'invalid';
  cfg.skills[6].firstTouch = -1;
  const fallback = new Match(cfg);
  assert.equal(fallback.players[6].firstTouch, fallback.players[6].control);
  assert.equal(fallback.players[6].foot, 'Left');
  delete cfg.skills;
  assert.ok(new Match(cfg).players.every((q) => Number.isFinite(q.heading + q.firstTouch)));
});

test('a weak-foot cross costs time and accuracy, with matching geometry at both ends', () => {
  const option = (foot) => {
    const m = fixture('aerial', { skills: { 6: { foot, weakFoot: 3, crossing: 18 } } });
    return m.owner.options.find((o) => o.to === 8);
  };
  const good = option('Right'),
    weak = option('Left'),
    either = option('Either');
  assert.ok(weak.body.weak && !good.body.weak);
  assert.ok(good.chance > weak.chance && good.score > weak.score);
  assert.ok(weak.body.delay > good.body.delay);
  assert.equal(either.chance, good.chance);
  const p = fixture('aerial').owner;
  const target = { x: 92, y: 34 };
  const mirror = { ...p, s: 1, x: 105 - p.x, y: 68 - p.y, facing: Math.PI };
  const a = execution(p, target, 'cross', 0.6),
    b = execution(mirror, { x: 13, y: 34 }, 'cross', 0.6);
  assert.equal(a.foot, b.foot);
  assert.equal(a.angle, b.angle);
  assert.ok(Math.abs(a.delay - b.delay) < 1e-8);
});

test('facing persists at rest and the body turns gradually towards a chosen delivery', () => {
  const m = fixture('aerial'),
    p = m.owner;
  const forwards = execution(p, { x: p.x + 9, y: p.y }, 'pass', 0.8);
  const back = execution(p, { x: p.x - 9, y: p.y }, 'pass', 0.8);
  assert.ok(back.delay > forwards.delay && back.modifier < forwards.modifier);
  const before = p.facing;
  m.step();
  assert.ok(Math.abs(p.facing - before) > 0 && Math.abs(p.facing - before) < 0.25);
  m.advance(0.35);
  assert.ok(Math.abs(p.facing) > 0.4);
});

test('high and low deliveries to the same shirt have different contact windows', () => {
  function kick(delivery) {
    const m = fixture('aerial', { teams: [{ delivery, finalThird: 'Early crosses' }] });
    const p = m.owner;
    p.plan = p.options.find((o) => o.to === 8 && o.crossing);
    m.launch(p);
    return m;
  }
  const high = kick('Floated'),
    low = kick('Low'),
    f = high.ball.flight,
    g = low.ball.flight;
  assert.ok(f.air && !g.air);
  assert.equal(f.to, g.to);
  assert.ok(heightAt(f, f.duration / 2) > 3);
  assert.ok(heightAt(g, g.duration / 2) < 0.4);
  assert.equal(heightAt(f, f.duration * 2), 0);
  assert.ok(f.duration > g.duration);
  low.advance(2);
  assert.ok(!low.airLog.some((q) => q.from === 6 && q.to === 8));
});

test('reach, timing and goalkeeper area determine who can challenge, including on the mirrored pitch', () => {
  const m = fixture('aerial'),
    ward = m.players[8],
    k = m.players[11];
  const low = { ...ward, jumpingReach: 2 },
    tall = { ...ward, jumpingReach: 20 };
  const ball = { x: ward.x, y: ward.y, z: 2.15 };
  assert.ok(jumpHeight(tall, 1) > jumpHeight(low, 1));
  assert.equal(aerialRating(low, ball, 1), null);
  assert.equal(aerialRating(tall, ball, 0.09), null);
  assert.ok(aerialRating(tall, ball, 1));
  assert.equal(aerialRating({ ...tall, x: ward.x + 3 }, ball, 1), null);
  for (const s of [0, 1]) {
    const keeper = { ...k, s, x: s ? 99 : 6, y: 34 };
    const pos = { x: keeper.x, y: 34, z: 2.62 };
    assert.ok(aerialRating(keeper, pos, 1).hands);
    keeper.x = pos.x = 50;
    assert.equal(aerialRating(keeper, pos, 1), null);
  }
});

test('a contested header launches one shot at the contact point and credits the crossing pass once', () => {
  const m = fixture('aerial');
  next(m, () => m.airLog.length);
  const a = m.airLog[0],
    f = m.ball.flight;
  assert.equal(a.outcome, 'Headed shot');
  assert.ok(a.contested && a.chance > 0 && a.chance < 1);
  assert.equal(a.winner, 8);
  assert.equal(f.kind, 'shot');
  assert.equal(f.startZ, a.z);
  assert.equal(f.startX, a.x);
  assert.equal(m.stats[0].aerialWins, 1);
  assert.equal(m.stats[1].aerialWins, 0);
  assert.equal(m.shotLog.length, 1);
  assert.equal(m.shotLog[0].header, true);
  assert.equal(m.analytics.passes[0].shot, m.shotLog[0]);
  assert.equal(m.stats[0].completed, 1);
  m.advance(1);
  assert.equal(m.airLog.length, 1);
  assert.notEqual(m.shotLog[0].result, 'in flight');
});

test('the target meets a direct pass and the supporting player controls the headed layoff', () => {
  const m = fixture('knockdown');
  next(m, () => m.ball.flight?.air);
  assert.equal(m.ball.flight.air.support, 7);
  m.advance(0.3);
  assert.equal(m.players[7].plan.label, 'Read the knockdown');
  next(m, () => m.airLog.length > 0);
  assert.equal(m.airLog[0].outcome, 'Headed layoff');
  assert.equal(m.ball.flight.from, 8);
  assert.equal(m.ball.flight.to, 7);
  assert.equal(m.stats[0].passes, 2);
  assert.equal(m.stats[0].completed, 1);
  next(m, () => m.owner?.id === 7);
  assert.equal(m.stats[0].completed, 2);
  assert.deepEqual(
    m.analytics.passes.map((q) => [q.type, q.from, q.receiver]),
    [
      ['Lofted pass', 3, 8],
      ['Headed layoff', 8, 7],
    ],
  );
});

test('a defensive header keeps the ball live and records the actual second-ball winner exactly once', () => {
  // Use the original high defensive line for the clearance variant. Vale
  // starts deeper in the open-counter demonstration.
  const m = fixture('outlet', { positions: { 14: [89, 28] } });
  next(m, () => m.ball.flight?.second, 10);
  const row = m.ball.flight.second;
  assert.equal(row.outcome, 'Headed clearance');
  assert.equal(m.owner, null);
  assert.equal(row.second, null);
  const prior = m.stats.map((t) => t.secondBalls);
  next(m, () => row.second != null);
  assert.equal(row.second, m.owner.id);
  assert.equal(m.stats[m.side].secondBalls, prior[m.side] + 1);
  assert.ok(row.secondAt > row.t);
  assert.equal(m.analytics.passes.at(-1).outcome, 'Deflected');
});

test('the same seeded high contact is independent of map recording', () => {
  const m = fixture('aerial'),
    b = fixture('aerial', { analytics: false });
  m.advance(5);
  b.advance(5);
  for (const k of ['players', 'ball', 'airLog', 'shotLog', 'stats', 'events'])
    assert.deepEqual(m[k], b[k], k);
});
