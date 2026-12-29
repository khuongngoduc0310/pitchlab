'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, Runs, local, dist } = require('./engine.js');
function setup(side = 0, stage = 22) {
  const m = new Match({
    attackingStage: stage,
    vary: false,
    teams: [{ attack: '4-2-3-1' }, { attack: '4-2-3-1' }],
  });
  const own = m.squads[side],
    other = m.squads[1 - side];
  const at = (p, x, y) =>
    Object.assign(p, local(side, { x, y }), { vx: 0, vy: 0, facing: side ? Math.PI : 0 });
  for (const p of own) at(p, 30, 5 + p.n * 4);
  for (const p of other) at(p, 34, 4 + p.n * 3);
  at(other[0], 103, 34);
  at(other[3], 78, 26);
  at(other[4], 78, 44);
  at(other[1], 76, 9);
  at(other[2], 76, 59);
  const nine = own[8],
    ten = own[9],
    src = own[7];
  m.setPlayer(nine, { inRole: 'Advanced forward' }, true);
  at(nine, 70, 34);
  at(src, 54, 34);
  m.t = 16;
  m.receive(src, null);
  m.gainedAt = 0;
  m.transition = null;
  m.lastRegain = -10;
  src.readyAt = 16.25;
  Object.assign(m.ball, local(side, { x: 54, y: 34 }));
  Runs.clear(m);
  return { m, at, own, other, nine, ten, src };
}
test('club matches retain the selected stage across restarts and drills stay reproducible', () => {
  for (const attackingStage of [0, 22, 23, 24]) {
    const m = new Match({ attackingStage });
    assert.equal(new Match(m.configuration()).attackingStage, attackingStage);
  }
  assert.equal(new Match().attackingStage, 24);
  for (const opts of [{ fixture: 'lab' }, { scenario: 'flank' }, { roleSpacing: false }])
    assert.equal(new Match(opts).attackingStage, 0);
});
test('the striker signals, accelerates, holds the line and recovers when a gap closes at either end', () => {
  for (const s of [0, 1]) {
    const { m, at, nine, other } = setup(s);
    m.updateShape(true);
    const r = nine.run;
    assert.equal(r.kind, 'Run in behind');
    assert.equal(r.phase, 'prepare');
    assert.equal(m.attackPicture.line, 78);
    assert.ok(m.attackPicture.gaps.some((q) => q.y === 35));
    for (const [time, state] of [
      [0.34, 'signal'],
      [0.67, 'accelerate'],
      [1.2, 'commit'],
    ]) {
      m.t = 16 + time;
      m.updateShape();
      m.offBall(nine);
      assert.equal(nine.run.id, r.id);
      assert.equal(nine.run.phase, state);
      assert.ok(local(s, nine.target).x < 78);
      assert.ok(local(s, nine.run.destination).x > 78);
    }
    at(other[3], r.point.x, r.point.y);
    m.t += 0.2;
    m.updateShape();
    assert.equal(r.phase, 'abort');
    m.t += 0.4;
    m.updateShape();
    assert.equal(r.phase, 'recover');
    m.t += 1;
    m.updateShape();
    assert.equal(nine.run, null);
  }
});
test('a double movement requires the marker to follow the initial check', () => {
  for (const follows of [false, true]) {
    const { m, at, nine, other } = setup();
    at(nine, 74, 32);
    at(other[3], 75, 32);
    other[3].facing = Math.PI;
    m.updateShape(true);
    assert.equal(nine.run.kind, 'Double movement');
    assert.ok(nine.run.target.x < nine.x);
    if (follows) other[3].x -= 2;
    m.t += 1.1;
    m.updateShape();
    assert.equal(nine.run.phase, follows ? 'signal' : 'abort');
    assert.equal(m.runStats.doubleMoves, +follows);
  }
});
test('two willing attackers cannot reserve the same route or pull a holding midfielder out', () => {
  const { m, at, nine, own } = setup();
  at(own[10], 69, 28);
  m.updateShape(true);
  const routes = m.onField[0].filter((p) => p.run);
  assert.ok(routes.includes(nine));
  for (const a of routes) for (const b of routes) if (a !== b) assert.ok(dist(a.run.point, b.run.point) >= 7);
  assert.equal(own[5].run, null);
  m.setPlayer(nine, { inRole: 'Target forward', attack: { runs: 'Hold position' } });
  assert.equal(nine.run, null);
});
test('loss of possession, the whistle and a dismissal clear stale runs immediately', () => {
  for (const event of ['loss', 'dismiss', 'stop']) {
    const { m, nine, other } = setup();
    m.updateShape(true);
    assert.ok(nine.run);
    if (event === 'loss') m.receive(other[2], null);
    if (event === 'dismiss') m.dismiss(nine);
    if (event === 'stop') m.whistle('Throw-in', 0, 65, 0);
    assert.equal(nine.run, null);
    assert.equal(m.attackPicture, null);
  }
});

function ready(s = 0) {
  const a = setup(s, 23);
  a.m.updateShape(true);
  a.m.t += 0.36;
  a.m.updateShape();
  a.nine.vx = s ? -3 : 3;
  return a;
}
test('the passer reads actual movement and can miss it with poor vision or a closed body', () => {
  const { m, nine, src } = ready();
  nine.vx = 0;
  assert.equal(Runs.read(m, src, nine, 19, 0, 1), null);
  nine.vx = 3;
  const vision = src.vision;
  src.vision = 1;
  assert.equal(Runs.read(m, src, nine, 19, 0.7, -1), null);
  assert.equal(nine.run.read, 'Unseen');
  src.vision = vision;
  const route = Runs.read(m, src, nine, 19, 0, 1);
  assert.ok(route.at.x > nine.x && route.at.x < route.point.x);
  assert.equal(m.runStats.recognised, 1);
  assert.equal(m.runStats.available, 1);
  m.onBall(src);
  assert.equal(m.runStats.recognised, 1);
  assert.ok(src.options.some((o) => o.route?.id === nine.run.id));
});
test('a covering defender midway along the flight can deny a free destination', () => {
  const { m, src, nine, at, other } = ready();
  const dest = { x: 77, y: 34 };
  const open = Runs.interceptMargin(m, src, dest, 19, 0.25);
  at(other[9], 65, 34);
  assert.ok(Runs.interceptMargin(m, src, dest, 19, 0.25) < open - 0.3);
  assert.equal(Runs.read(m, src, nine, 19, 0, 1), null);
  assert.equal(nine.run.read, 'Blocked');
});
test('an open-play pass can be cancelled early, never during the committed kick', () => {
  for (const locked of [true, false]) {
    const { m, src, nine, at, other } = ready();
    m.onBall(src);
    src.plan = src.options.find((o) => o.to === nine.id);
    assert.ok(src.plan.route);
    m.t += 0.12;
    src.readyAt = m.t + (locked ? 0.09 : 0.45);
    at(other[9], 66, 34);
    assert.equal(Runs.revised(m, src), !locked);
    assert.equal(m.runStats.cancelled, locked ? 0 : 1);
    if (!locked) assert.equal(nine.run.phase, 'abort');
  }
});
test('offside is checked against both teams at the instant of release, not the previous shape', () => {
  for (const s of [0, 1])
    for (const stepUp of [false, true]) {
      const { m, src, nine, at, other } = ready(s);
      m.onBall(src);
      src.plan = src.options.find((o) => o.to === nine.id);
      const old = m.shapes[s].limit;
      for (const d of other.slice(1)) at(d, stepUp ? 66 : 86, 5 + d.n * 4);
      at(nine, stepUp ? 70 : 82, 34);
      assert.equal(old, 78);
      m.launch(src);
      if (stepUp) assert.equal(m.stop.name, 'Offside');
      else assert.equal(m.ball.flight.to, nine.id);
    }
});
test('a signal can earn a short wait but the same reception cannot wait repeatedly', () => {
  const { m, src, nine } = ready();
  nine.vx = 0;
  const options = [];
  const opt = (type, label, score, target, why, extra) => ({ type, label, score, target, why, ...extra });
  Runs.read(m, src, nine, 19, 0, 1);
  Runs.choices(m, src, options, 0, opt);
  assert.equal(options[0]?.waitFor, nine.id);
  Runs.picked(m, src, options[0]);
  Runs.choices(m, src, options, 0, opt);
  assert.equal(options.length, 1);
  assert.ok(src.thinkAt < m.t + 0.3);
});

function firstLeg() {
  const fixture = setup(0, 24),
    { m, at, own, other, nine, ten, src } = fixture;
  m.setPlayer(ten, { inRole: 'Attacking midfielder', trait: 'Plays one-twos' }, true);
  at(ten, 49, 25);
  at(own[6], 60, 48);
  at(other[7], 48, 23);
  at(other[8], 56, 50);
  m.ball.owner = null;
  m.ball.flight = {
    kind: 'pass',
    from: ten.id,
    to: src.id,
    startX: 49,
    startY: 25,
    x: 54,
    y: 34,
    duration: 0.8,
    age: 0.1,
  };
  m.updateShape(true);
  m.t += 0.36;
  m.updateShape();
  return fixture;
}
test('a first leg opens two distinct return options without deciding the next pass', () => {
  const { m, ten, own, src, other } = firstLeg();
  assert.equal(ten.run.link, 'oneTwo');
  assert.equal(own[6].run.link, 'thirdMan');
  for (const p of [ten, own[6]]) {
    assert.equal(p.run.origin, ten.id);
    assert.equal(p.run.source, src.id);
    assert.equal(p.run.phase, 'signal');
  }
  assert.ok(dist(ten.run.point, own[6].run.point) > 7);
  assert.equal(m.runStats.released, 0);
  m.receive(other[7], null);
  assert.equal(ten.run, null);
  assert.equal(own[6].run, null);
  assert.equal(m.runStats.oneTwoComplete + m.runStats.thirdManComplete, 0);
});
test('only control by the intended second receiver completes a combination', () => {
  for (const link of ['oneTwo', 'thirdMan'])
    for (const success of [false, true]) {
      const { m, src, own, other, ten } = firstLeg();
      m.t += 0.45;
      m.receive(src, m.ball.flight);
      m.updateShape();
      ten.vx = 3;
      own[6].vx = 3;
      m.onBall(src);
      assert.ok(src.options.some((o) => !o.route));
      src.plan = src.options.find((o) => o.route?.link === link);
      assert.ok(src.plan);
      m.launch(src);
      const f = m.ball.flight;
      assert.equal(f.decision.route.link, link);
      assert.equal(m.runStats[link + 'Complete'], 0);
      m.receive(success ? m.players[f.to] : other[2], f);
      assert.equal(m.runStats[link + 'Complete'], Number(success));
      assert.equal(m.runStats.received, Number(success));
    }
});
function crossSetup() {
  const s = 0,
    fixture = setup(s, 24),
    { m, at, own, other, nine, src } = fixture;
  at(src, 78, 8);
  Object.assign(m.ball, local(s, { x: 78, y: 8 }));
  at(nine, 86, 31);
  at(own[6], 82, 46);
  at(own[9], 76, 38);
  for (const q of other.slice(1, 5)) at(q, 95, 8 + q.n * 10);
  m.updateShape(true);
  return fixture;
}
test('a wide carrier gets separate central and far-post runs without stealing the late arrival', () => {
  const { m, at, nine, own, ten, src } = crossSetup();
  assert.equal(own[6].run.zone, 'Far post');
  assert.equal(nine.run.zone, 'Central finish');
  assert.equal(ten.duty.action, 'Arrive late');
  const box = m.attackPicture.box;
  assert.equal(new Set(box.map((q) => q.zone)).size, box.length);
  assert.ok(dist(nine.run.point, own[6].run.point) > 5.4);
  m.t += 0.42;
  m.updateShape();
  assert.equal(m.runStats.boxRuns, 2);
  at(src, 76, 28);
  Object.assign(m.ball, { x: 76, y: 28 });
  m.t += 0.2;
  m.updateShape();
  assert.equal(nine.run.phase, 'abort');
  assert.equal(m.attackPicture.box.length, 0);
});
test('new box assignments do not send a winger through the centre forward', () => {
  const { m, nine, own, at } = crossSetup();
  Runs.clear(m);
  at(own[6], 84, 27);
  at(nine, 86, 37);
  m.updateShape(true);
  assert.equal(own[6].run?.zone, undefined);
});
test('the same seed replays the same runs with or without map collection', () => {
  const matches = [true, false].map((analytics) => new Match({ minutes: 3, seed: 2071, analytics }));
  for (const m of matches) m.advance(90);
  const [a, b] = matches;
  assert.ok(a.runStats.started > 0);
  assert.ok(a.runLog.length <= 64);
  assert.deepEqual(a.runLog, b.runLog);
  assert.deepEqual(a.runStats, b.runStats);
  assert.deepEqual(
    a.players.map((p) => [p.x, p.y]),
    b.players.map((p) => [p.x, p.y]),
  );
});

test('a forward can leave the line during the wind-up, with the actual kick still subject to offside', () => {
  for (const s of [0, 1]) {
    const { m, at, nine, src } = setup(s, 23);
    m.updateShape(true);
    m.t += 0.36;
    m.updateShape();
    m.t += 0.69;
    m.updateShape();
    nine.vx = s ? -4 : 4;
    m.onBall(src);
    src.plan = src.options.find((o) => o.route?.id === nine.run.id);
    assert.ok(src.plan);
    src.readyAt = m.t + 1;
    m.updateShape();
    assert.ok(local(s, nine.run.target).x < 78);
    src.readyAt = m.t + 0.24;
    m.updateShape();
    assert.ok(local(s, nine.run.target).x > 78);
    assert.equal(m.runStats.earlyStarts, 1);
    at(nine, 78.6, 34);
    m.launch(src);
    assert.equal(m.stop.name, 'Offside');
    assert.equal(m.runLog[0].kind, 'Offside');
    assert.equal(m.runStats.released, 0);
  }
});
test('the original passer cannot claim a combination when the next player uses another teammate', () => {
  const { m, src, ten, own } = firstLeg();
  m.t += 0.45;
  m.receive(src, m.ball.flight);
  m.updateShape();
  m.ball.owner = null;
  m.ball.flight = {
    kind: 'pass',
    from: src.id,
    to: own[2].id,
    startX: 54,
    startY: 34,
    x: 43,
    y: 19,
    duration: 0.7,
    age: 0.15,
  };
  m.t += 0.25;
  m.updateShape();
  assert.equal(ten.run.phase, 'abort');
  assert.equal(m.runStats.oneTwoComplete, 0);
});
test('a receiver beyond the last defender can still be level with the ball', () => {
  for (const s of [0, 1]) {
    const { m, at, src, nine, other } = ready(s);
    m.onBall(src);
    src.plan = src.options.find((o) => o.to === nine.id);
    at(src, 82, 34);
    at(nine, 81, 24);
    Object.assign(m.ball, local(s, { x: 82, y: 34 }));
    assert.equal(Runs.lineAt(m, s), 82);
    m.launch(src);
    assert.equal(m.ball.flight.to, nine.id);
    assert.equal(m.analytics.passes.at(-1).run, 'Run in behind');
  }
});
