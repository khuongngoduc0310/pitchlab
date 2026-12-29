'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Match, STEP, shotView, keeperChance, heightAt, dist, Analytics } = require('./engine.js');
const { play } = require('./realism.js');

function chance(s = 0) {
  const m = new Match({ vary: false, minutes: 90 });
  const player = m.squads[s][8],
    rivals = m.squads[1 - s],
    keeper = rivals[0];
  for (const p of m.players) Object.assign(p, { x: 50, y: 5 + p.n, vx: 0, vy: 0 });
  Object.assign(keeper, { x: s ? 2 : 103, y: 34 });
  // The kickoff taker now faces the opening pass. Mirror the body and gaze
  // along with the synthetic shot positions at the two ends.
  Object.assign(player, { x: s ? 20 : 85, y: 34, facing: s ? Math.PI : 0, lookAngle: s ? Math.PI : 0 });
  m.side = s;
  m.receive(player, null);
  m.updateShape(true);
  m.onBall(player);
  return { m, player, rivals, keeper };
}
// Fixed incoming trajectory. Use the production travel and contact routines.
function shot(s = 0, y = 34, endZ = 0.45) {
  const scene = chance(s);
  const { m, player } = scene;
  player.plan = player.options.find((o) => o.type === 'shot');
  m.launch(player);
  const f = m.ball.flight;
  Object.assign(f, {
    startX: s ? 20 : 85,
    startY: 34,
    x: s ? 0 : 105,
    y,
    endZ,
    duration: 0.8,
    peak: 0.32,
    reaction: 0.15,
  });
  Object.assign(m.ball, { x: f.startX, y: f.startY, vx: s ? -25 : 25, vy: (y - 34) / 0.8 });
  return { ...scene, f };
}
function resolveFlight(m) {
  const f = m.ball.flight;
  for (let i = 0; i < 100 && m.ball.flight === f; i++) m.travel();
  assert.notEqual(m.ball.flight, f);
}

test('a keeper reacts to the ball at his depth in pitch coordinates, from either end', () => {
  for (const s of [0, 1])
    for (const y of [31, 37]) {
      const { m, keeper } = shot(s, y);
      m.offBall(keeper);
      assert.equal(keeper.plan.label, 'React to shot');
      assert.ok(Math.abs(keeper.target.y - (34 + (y - 34) * 0.9)) < 1e-8);
      assert.ok((keeper.target.y - 34) * (y - 34) > 0);
    }
});
test('mirroring the two ends preserves shot quality and a successful catch', () => {
  const left = shot(1, 35.5),
    right = shot(0, 32.5);
  assert.ok(Math.abs(left.f.log.xG - right.f.log.xG) < 1e-9);
  for (const { m, keeper, f } of [left, right]) {
    m.physics = () => 0;
    resolveFlight(m);
    assert.equal(f.log.result, 'saved');
    assert.equal(f.log.end.by, keeper.id);
    assert.equal(f.log.end.x, keeper.x);
    assert.ok(Math.abs(Analytics.shotPath(f.log).at(-1).x - 32.65) < 1e-7);
    assert.equal(Analytics.shotPath(f.log).at(-1).y, 2);
    assert.equal(m.owner, keeper);
    assert.equal(m.stats[keeper.s].saves, 1);
    assert.equal(m.stats[1 - keeper.s].onTarget, 1);
  }
});
test('the keeper waits for the interception plane and gets only one attempt', () => {
  const { m, keeper, f } = shot();
  let trials = 0;
  m.physics = () => {
    trials++;
    return 0.9999;
  };
  while (dist(keeper, m.ball) > 3.3) m.travel();
  assert.equal(f.keeperTried, false);
  assert.equal(trials, 0);
  resolveFlight(m);
  assert.equal(trials, 1);
  assert.equal(f.log.result, 'goal');
  assert.equal(m.stats[0].goals, 1);
  assert.equal(m.stats[1].saves, 0);
});
test('reflexes, reach, reaction delay, one-on-ones and ball speed affect the save window', () => {
  const { keeper: k, f } = shot();
  f.age = 0.64;
  const prob = (p = k, q = f, v = 26) => keeperChance(p, q, 1.25, 1, v);
  assert.ok(prob() > prob({ ...k, reflexes: 6 }));
  assert.ok(prob() > prob({ ...k, reach: 4 }));
  assert.ok(prob() > prob(k, { ...f, reaction: 0.6 }));
  assert.ok(prob() > prob(k, f, 32));
  const close = { ...f, duration: 0.43, age: 0.38 };
  assert.ok(prob(k, close) > prob({ ...k, oneOnOnes: 2 }, close));
});
test('a low handling rating turns an otherwise identical catch into a contestable parry', () => {
  for (const handling of [1, 20]) {
    const { m, keeper, f } = shot(0, 34.3);
    keeper.handling = handling;
    const rolls = [0, 0.55];
    m.physics = () => rolls.shift() ?? 0.5;
    resolveFlight(m);
    assert.equal(m.stats[1].saves, 1);
    if (handling === 20) assert.equal(m.owner, keeper);
    else {
      assert.equal(f.log.result, 'parried');
      assert.equal(m.ball.flight.kind, 'loose');
      assert.equal(m.ball.flight.from, keeper.id);
      assert.equal(m.owner, null);
    }
  }
});
test('tips behind at either end clear the post and award a corner', () => {
  for (const side of [0, 1]) {
    const { m, f, keeper } = shot(side, 35.3);
    const rolls = [0, 0.999, 0, 0.5, 0.5];
    m.physics = () => rolls.shift() ?? 0;
    resolveFlight(m);
    assert.equal(f.log.result, 'parried');
    assert.equal(m.stats[keeper.s].parries, 1);
    resolveFlight(m);
    assert.equal(m.stop.name, 'Corner');
    assert.equal(m.stop.side, side);
    assert.equal(m.stats[side].goals, 0);
    assert.equal(m.stats[side].corners, 1);
  }
});
test('the shot map keeps the same goal-up direction after a 180 degree rotation', () => {
  const a = { side: 0, x: 87, y: 19, end: { x: 105, y: 36.5, z: 1.1 } };
  const b = { side: 1, x: 18, y: 49, end: { x: 0, y: 31.5, z: 1.1 } };
  assert.deepEqual(Analytics.shotPath(a), [
    { x: 19, y: 18 },
    { x: 36.5, y: 0 },
  ]);
  assert.deepEqual(Analytics.shotPath(b), Analytics.shotPath(a));
  assert.equal(Analytics.shotPath({ side: 1, x: 40, y: 17 }).length, 1);
});
test('the reported xG can be reconstructed from its release factors and stays fixed in flight', () => {
  const { m, f } = shot(0, 40, 1);
  const log = f.log,
    v = log.estimate;
  const base = Math.max(0.002, Math.min(0.94, (v.distance + v.keeper) * v.angle * v.lanes * v.pressure));
  assert.equal(v.base, base);
  assert.equal(log.xG, base * v.contact);
  const before = log.xG;
  m.travel();
  assert.ok(log.end.x > 85 && log.end.x < 105);
  assert.equal(log.end.x, m.ball.x);
  assert.equal(log.end.z, m.ball.z);
  resolveFlight(m);
  assert.equal(log.xG, before);
  assert.ok(Math.abs(log.end.y - 40) < 1e-7);
});
test('a parry into the goal keeps both the keeper touch and the actual crossing', () => {
  const { m, f, keeper } = shot(0, 34.4);
  const rolls = [0, 0.999, 0, 0.5, 0.5];
  m.physics = () => rolls.shift() ?? 0;
  resolveFlight(m);
  assert.equal(f.log.result, 'parried');
  const contact = { ...f.log.end };
  assert.equal(contact.by, keeper.id);
  // Redirect the loose ball over the line, exercising the production goal check.
  Object.assign(m.ball, { vx: 12, vy: 0 });
  resolveFlight(m);
  assert.equal(f.log.result, 'goal');
  assert.deepEqual(f.log.via, contact);
  assert.equal(f.log.end.x, 105);
  assert.equal(Analytics.shotPath(f.log).length, 3);
});
test('a keeper cannot save a blocked shot and the deflection stays in play', () => {
  const { m, rivals, f } = shot();
  Object.assign(rivals[2], { x: 87, y: 34 });
  m.physics = () => 0.1;
  resolveFlight(m);
  assert.equal(f.log.result, 'blocked');
  assert.equal(f.log.end.by, rivals[2].id);
  assert.equal(f.log.end.x, 87);
  const contact = { ...f.log.end };
  m.travel();
  assert.deepEqual(f.log.end, contact);
  assert.equal(m.stats[0].onTarget, 0);
  assert.equal(m.stats[1].blocks, 1);
  assert.equal(m.stats[1].saves, 0);
  assert.equal(m.ball.flight.kind, 'loose');
  assert.equal(m.owner, null);
});
test('shots can miss high or wide and either piece of woodwork creates a live rebound', () => {
  for (const [y, z, result] of [
    [34, 3.1, 'over'],
    [40, 1, 'wide'],
    [37.66, 1, 'woodwork'],
    [34, 2.44, 'woodwork'],
  ]) {
    const { m, f } = shot(0, y, z);
    m.physics = () => 0.9999;
    assert.equal(heightAt(f, f.duration), z);
    resolveFlight(m);
    assert.equal(f.log.result, result);
    assert.ok(Math.abs(f.log.end.x - 105) < 1e-8);
    assert.ok(Math.abs(f.log.end.y - y) < 1e-8);
    assert.ok(Math.abs(f.log.end.z - z) < 1e-8);
    assert.equal(m.stats[0].onTarget, 0);
    assert.equal(m.stats[0].goals, 0);
    if (result === 'woodwork') {
      assert.equal(m.ball.flight.kind, 'loose');
      assert.ok(m.ball.vx < 0);
    } else assert.equal(m.stop.name, 'Goal kick');
  }
});
test('chance estimates respond to distance, angle, bodies in the lane and an unguarded goal', () => {
  const { player: p, rivals, keeper } = chance();
  const open = shotView(p, rivals);
  assert.ok(shotView({ ...p, x: 94 }, rivals).xG > open.xG);
  assert.ok(shotView({ ...p, y: 50 }, rivals).xG < open.xG);
  keeper.y = 47;
  assert.ok(shotView(p, rivals).xG > open.xG);
  keeper.y = 34;
  Object.assign(rivals[1], { x: 86.6, y: 34 });
  const blocked = shotView(p, rivals);
  assert.ok(blocked.visible < 0.2 && blocked.pressure > 0.6);
  assert.ok(blocked.xG < open.xG * 0.4);
});
test('a safer goal-scoring pass beats a screened effort and shooting instructions still change its appeal', () => {
  const { m, player: p, rivals } = chance();
  Object.assign(rivals[1], { x: 86.6, y: 34 });
  Object.assign(rivals[2], { x: 97, y: 12 });
  const receiver = m.squads[0][6];
  Object.assign(receiver, { x: 94, y: 42 });
  m.updateShape(true);
  const options = (style) => {
    m.setTactics(0, { finalThird: style });
    m.onBall(p);
    return [p.options.find((o) => o.type === 'shot'), p.options.find((o) => o.to === receiver.id)];
  };
  const [patient, pass] = options('Work into box');
  const [direct] = options('Shoot on sight');
  assert.ok(pass.shootingChance > patient.view.xG && pass.score > patient.score);
  assert.ok(direct.score > patient.score);
  assert.equal(direct.view.xG, patient.view.xG);
  assert.match(patient.why, /xG/);
});
test('dead balls permit repositioning and stop the possession clock, followed by a legal restart', () => {
  const m = new Match({ minutes: 90 });
  m.whistle('Throw-in', 1, 75, 1);
  const p = m.players[m.stop.taker];
  const before = dist(p, m.stop);
  assert.ok(m.stop.at >= 9 && m.stop.at <= 30);
  m.advance(2);
  assert.ok(dist(p, m.stop) < before);
  assert.equal(m.stats[0].possession + m.stats[1].possession, 0);
  m.advance(m.stop.at - m.t + 0.1);
  assert.equal(m.owner, p);
  assert.equal(p.plan.restart, 'Throw-in');
  assert.equal(m.lastRegain, -Infinity);
});
test('a throw directly into either net without a second touch cannot score', () => {
  for (const forward of [true, false]) {
    const m = new Match();
    Object.assign(m.ball, {
      owner: null,
      x: forward ? 104.9 : 0.1,
      y: 34,
      vx: forward ? 20 : -20,
      vy: 0,
      flight: { age: 0.1, duration: 1, kind: 'pass', from: 5, peak: 0, decision: { restart: 'Throw-in' } },
    });
    m.travel();
    assert.equal(m.stats[0].goals + m.stats[1].goals, 0);
    assert.equal(m.stop.name, forward ? 'Goal kick' : 'Corner');
  }
});
test('each half has its own added time while the shorter demonstration stays fixed', () => {
  const m = new Match({ minutes: 90 });
  m.ticks = 2700 / STEP - 1;
  m.lostTime = 92;
  m.step();
  assert.equal(m.addedTime, 120);
  assert.equal(m.half, 1);
  m.ticks = 2820 / STEP - 1;
  m.step();
  assert.equal(m.half, 2);
  assert.equal(m.firstAdded, 120);
  assert.equal(m.periodEnd, 5520);
  m.lostTime = 61;
  m.ticks = m.periodEnd / STEP - 1;
  m.step();
  assert.equal(m.addedTime, 60);
  m.ticks = 5580 / STEP - 1;
  m.step();
  assert.ok(m.ended);
});
test('full seed 2071 regression checks the old runaway rates, clocks and shot ledger', () => {
  const r = play({ mode: 'baseline', seed: 2071 });
  assert.ok(r.shots > 0 && r.shots < 65);
  assert.ok(r.goals < 13);
  assert.ok(r.live > 35 && r.live < 78 && r.added > 0);
  assert.ok(r.passes < 1500 && r.pct > 60 && r.pct < 95);
  assert.ok(r.target <= r.shots && r.saves <= r.target);
  assert.ok(r.outside < r.shots && r.km < 16);
});

test('shooting preference and the long-shot trait affect the choice, not the physical chance estimate', () => {
  const { m, player } = chance();
  const option = (shoot, trait) => {
    m.setPlayer(player, { attack: { shoot }, trait });
    assert.equal(player.ip.v.shoot, shoot);
    m.onBall(player);
    return player.options.find((o) => o.type === 'shot');
  };
  const restrained = option('Less often', 'None');
  const eager = option('More often', 'None');
  const long = option('More often', 'Tries long shots');
  assert.ok(eager.score > restrained.score && long.score > eager.score);
  assert.equal(restrained.view.xG, long.view.xG);
});
test('a controlled touch offers a turn away from the nearest marker without forcing a tackle', () => {
  const { m, player, rivals } = chance();
  const d = rivals[1];
  Object.assign(d, { x: 86.35, y: 34.25 });
  m.updateShape(true);
  m.onBall(player);
  const option = player.options.find((o) => o.type === 'hold');
  assert.equal(option.shield, true);
  assert.ok(dist(option.target, d) > dist(player, d));
  player.plan = option;
  player.target = option.target;
  player.touch = null;
  m.syncBall();
  m.offBall(d);
  assert.ok(m.ball.x < player.x);
  assert.equal(d.commit, null);
});
test('a penalty starts at the spot for both sides without a carry or a false transition', () => {
  for (const s of [0, 1]) {
    const m = new Match({ minutes: 90 });
    m.whistle('Penalty', s, s ? 11 : 94, 34);
    m.advance(m.stop.at - m.t + 0.7);
    const q = m.shotLog[0];
    assert.equal(m.stats[s].shots, 1);
    assert.equal(q.side, s);
    assert.equal(q.range, 11);
    assert.equal(q.quick, false);
    assert.equal(q.penalty, true);
    assert.equal(q.xG, 0.76);
    assert.equal(q.estimate, null);
  }
});
test('flight outcome is independent of the xG reported in the shot record', () => {
  for (const estimate of [0.001, 0.98]) {
    const { m, f } = shot(0, 40, 1.1);
    f.log.xG = estimate;
    m.physics = () => 0;
    resolveFlight(m);
    assert.equal(f.log.result, 'wide');
    assert.equal(m.stats[0].goals, 0);
  }
});

test('the low block compresses its lines and a high press retains cover for an unpressured ball', () => {
  const m = new Match({
    teams: [{}, { line: 50, engagement: 'Mid block', lineMode: 'Balanced', transition: 'Balanced' }],
  });
  const depth = m.defence.depth,
    span = m.defence.span;
  m.setTactics(1, { engagement: 'Low block' });
  assert.equal(m.defence.depth, depth);
  assert.ok(m.defence.span < span);
  assert.equal(m.defence.lead, null);
  m.setTactics(1, { engagement: 'High press' });
  assert.equal(m.defence.open, true);
  assert.equal(m.defence.depth, depth - 2);
  assert.ok(m.defence.lead != null);
});

test('a compact block increases the appeal of switching play into open space', () => {
  const { m, player, rivals } = chance();
  Object.assign(player, { x: 76, y: 48 });
  const wide = m.players[6];
  Object.assign(wide, { x: 70, y: 17 });
  for (let i = 1; i <= 7; i++) Object.assign(rivals[i], { x: 82 + i, y: 30 + i });
  m.receive(player, null);
  const decision = (engagement) => {
    m.setTactics(1, { engagement });
    m.updateShape(true);
    m.onBall(player);
    return player.options.find((o) => o.to === wide.id);
  };
  const mid = decision('Mid block'),
    deep = decision('Low block');
  assert.ok(deep.score > mid.score);
  assert.match(deep.why, /Move the block/);
});

test('two nearby high pressers make an open forward outlet more attractive', () => {
  const { m, player, rivals } = chance();
  Object.assign(player, { x: 30, y: 34 });
  const receiver = m.players[6];
  Object.assign(receiver, { x: 48, y: 34 });
  Object.assign(rivals[1], { x: 32, y: 37 });
  Object.assign(rivals[2], { x: 33, y: 27 });
  m.receive(player, null);
  const outlet = (engagement) => {
    m.setTactics(1, { engagement });
    m.updateShape(true);
    m.onBall(player);
    return player.options.find((o) => o.to === receiver.id);
  };
  const mid = outlet('Mid block'),
    high = outlet('High press');
  assert.ok(m.defence.engaged);
  assert.ok(high.score > mid.score);
  assert.match(high.why, /Escape the first line/);
});
