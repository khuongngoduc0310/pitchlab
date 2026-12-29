'use strict';
// Controlled situations from validation/finishing-v10.md. These use the live
// engine rather than a second match model that only runs in the tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  Match,
  Finishing: F,
  dist,
  local,
  heightAt,
  STEP,
  skillProfile,
  keeperChance,
  shotView,
} = require('./engine.js');
const scene = (scenario, extra = {}) => new Match({ scenario, seed: 2071, ...extra });
function until(m, read, seconds = 10) {
  const end = m.t + seconds;
  while (!read() && !m.ended && m.t < end) m.step();
  assert.ok(read(), 'No expected event before ' + end);
}
function launch(m) {
  until(m, () => m.ball.flight?.air);
  return m.ball.flight;
}

test('the defender and covering player have different aerial jobs and the receiver attacks the falling ball', () => {
  const m = scene('aerial', { positions: { 15: [94, 42] } }),
    f = launch(m),
    a = f.air;
  assert.equal(a.keeper.action, 'Stay');
  assert.notEqual(a.marker, a.cover);
  assert.notEqual(a.cover, null);
  assert.equal(m.players[a.cover].s, 1);
  assert.ok(a.coverSpot.x > a.arrival.x);
  assert.ok(a.intercept.age < f.duration);
  assert.ok(a.meeting.age <= f.duration);
  m.advance(0.22);
  assert.equal(m.players[a.marker].plan.label, 'Attack the dropping ball');
  assert.equal(m.players[a.cover].plan.label, 'Cover the second ball');
  assert.equal(m.players[a.keeper.id].plan.label, 'Set for the header');
  until(m, () => m.airLog.length);
  const r = m.airLog[0];
  assert.equal(r.marker, a.marker);
  assert.equal(r.cover, a.cover);
  assert.equal(r.contact.challenger, r.defender);
  assert.ok(r.z <= m.players[r.winner].jumpingReach * 0.036 + 1.8);
});

test('a cross has a descending and playable interception window, including when mirrored', () => {
  const m = scene('corner'),
    f = launch(m);
  const points = F.falling(f),
    mirror = F.falling({ ...f, startX: 105 - f.startX, startY: 68 - f.startY, x: 105 - f.x, y: 68 - f.y });
  assert.ok(points.length > 1);
  assert.equal(points.length, mirror.length);
  points.forEach((v, i) => {
    assert.ok(v.z >= 1.34 && v.z <= heightAt(f, v.age - STEP) + 1e-7);
    assert.ok(dist(v, local(1, mirror[i])) < 1e-6);
    assert.equal(v.z, mirror[i].z);
  });
  assert.deepEqual(F.falling({ ...f, peak: 0.5, endZ: 0 }), []);
});

test('keeper decisions require area, reach, a clear path and time to beat a runner', () => {
  for (const side of [0, 1]) {
    const m = new Match(),
      k = m.onField[side][0];
    for (const p of m.active) Object.assign(p, { x: 52, y: 62, vx: 0, vy: 0 });
    Object.assign(k, local(side, { x: 1.6, y: 34 }));
    const at = (x, z = 2.6, age = 2) => ({ ...local(side, { x, y: 34 }), age, z });
    const call = (q, points = [q]) => F.keeperCall(m, k, points, q);
    assert.equal(call(at(6)).action, 'Catch');
    assert.equal(call(at(6, 3.3)).action, 'Stay');
    assert.equal(call(at(6, 2.6, 0.18)).action, 'Stay');
    assert.equal(call(at(17)).action, 'Stay');
    Object.assign(m.onField[1 - side][8], at(11));
    assert.equal(call(at(6), [at(11, 2.12, 1.4), at(6, 1.69, 2)]).action, 'Stay');
    for (let i = 1; i < 7; i++) Object.assign(m.onField[side][i], at(1.8 + i * 0.68));
    assert.match(call(at(6)).reason, /crowded/);
  }
});

test('keeper role changes the distance of a planned run, including after restoring a setup', () => {
  const m = new Match();
  const k = m.players[11];
  for (const p of m.active) Object.assign(p, { x: 50, y: 12, vx: 0, vy: 0 });
  Object.assign(k, { x: 103, y: 34 });
  const spot = { x: 96, y: 34, z: 2.5, age: 2.3 };
  const action = (role) => {
    m.setPlayer(k, { role });
    return F.keeperCall(m, k, [spot], spot).action;
  };
  assert.equal(action('Line keeper'), 'Stay');
  assert.equal(action('Sweeper keeper'), 'Catch');
  const restored = new Match(m.configuration());
  assert.equal(restored.role(restored.players[k.id], false), 'Sweeper keeper');
});

test('catch and punch see the same ball, give the runner room and account for one contact only', () => {
  const a = scene('corner'),
    b = scene('punch');
  const left = launch(a),
    right = launch(b);
  assert.deepEqual(left.air.arrival, right.air.arrival);
  assert.equal(left.air.keeper.action, 'Catch');
  assert.equal(right.air.keeper.action, 'Punch');
  for (const m of [a, b]) {
    const f = m.ball.flight;
    m.advance(0.2);
    assert.equal(m.players[f.air.marker].plan.label, 'Protect the keeper’s run');
    assert.equal(m.players[f.air.keeper.id].plan.type, 'aerial');
    until(m, () => m.airLog.length);
    const row = m.airLog[0];
    assert.equal(row.keeper, m.claimLog[0]);
    assert.equal(row.winner, 11);
    assert.equal(row.keeper.outcome, row.outcome);
    assert.equal(m.stats[1].saves, 0);
    assert.equal(m.stats[0].completed, 0);
    assert.equal(m.stats[1].claims + m.stats[1].punches, 1);
    assert.equal(m.stats[1].headers, 0);
  }
  assert.equal(a.owner.id, 11);
  assert.equal(a.stats[1].claims, 1);
  assert.equal(b.owner, null);
  assert.equal(b.ball.flight.second, b.airLog[0]);
  assert.equal(b.stats[1].punches, 1);
  until(b, () => b.airLog[0].second != null);
  assert.equal(b.owner.id, b.airLog[0].second);
  assert.equal(b.stats[0].secondBalls + b.stats[1].secondBalls, 1);
});

test('a keeper call never awards possession if the player fails to reach the ball', () => {
  const m = scene('corner'),
    call = launch(m).air.keeper;
  assert.equal(call.action, 'Catch');
  const k = m.players[call.id];
  Object.assign(k, { x: 104, y: 18, recoverUntil: m.t + 6 });
  until(m, () => call.outcome !== 'In flight');
  assert.notEqual(call.winner, k.id);
  assert.equal(m.stats[1].claims + m.stats[1].punches, 0);
});

test('a keeper recording is closed when the period ends during the cross', () => {
  for (const half of [1, 2]) {
    const m = scene('corner'),
      f = launch(m);
    m.half = half;
    m.periodEnd = m.t + STEP;
    m.addedTime = 0;
    m.step();
    assert.equal(f.air.keeper.outcome, half === 1 ? 'Half-time' : 'Full-time');
    assert.equal(m.airLog.length, 0);
  }
});

test('heading contact reflects reach, body balance, direction of delivery and opposition', () => {
  const m = scene('aerial'),
    p = m.players[8],
    d = m.players[14];
  const ball = { x: 96, y: 34, z: 1.86 };
  const f = { startX: 75, startY: 34, x: 96, y: 34, duration: 1.4 };
  const won = { gap: 0.16, reach: 2.32 };
  const clean = F.contact(p, ball, f, won, null);
  const contested = F.contact(p, ball, f, won, { gap: 0.65, p: d });
  const stretched = F.contact(p, { ...ball, z: 2.31 }, f, { ...won, gap: 1.2 }, null);
  const across = F.contact(p, ball, { ...f, startX: 96, startY: 55 }, won, null);
  for (const other of [contested, stretched, across]) {
    assert.ok(other.quality < clean.quality);
    assert.ok(other.quality > 0);
  }
  const view = { range: 9, aim: 0 };
  const resolve = (c) => F.header(p, c, view, () => 0.52);
  assert.ok(resolve(clean).speed > resolve(stretched).speed);
  assert.ok(resolve(clean).offset < resolve(stretched).offset);
  assert.ok(resolve(clean).endZ < resolve(stretched).endZ);
  assert.ok(resolve(clean).speed > resolve({ ...clean, speed: 5 }).speed);
});

test('a header uses its own release height, contact quality, speed and shot record', () => {
  const m = scene('aerial');
  until(m, () => m.airLog.length);
  const first = m.airLog[0],
    s = m.shotLog[0],
    f = m.ball.flight;
  assert.equal(s.contact, first.contact);
  assert.ok(s.speed > 0 && s.speed <= 21);
  assert.equal(s.header, true);
  assert.equal(s.estimate.contact, 0.36 + 0.56 * s.contact.quality);
  assert.equal(s.xG, s.estimate.base * s.estimate.contact);
  assert.equal(f.startZ, first.z);
  assert.equal(first.keeper.outcome, 'Headed shot');
  assert.equal(s.foot, undefined);
  const rivals = m.onField[1],
    p = m.players[8];
  const view = shotView(p, rivals, first, first.defender);
  assert.ok(s.xG < view.xG);
  assert.equal(m.analytics.passes[0].shot, s);
});

test('moving the blocker changes a pass into a shot without changing instructions', () => {
  const m = scene('opening'),
    shot = m.owner.options.find((o) => o.type === 'shot');
  assert.equal(m.owner.plan.to, 7);
  assert.ok(shot.read.edge > 0.5 && shot.read.value > shot.view.xG);
  assert.equal(shot.read.alternative, 7);
  const other = scene('opening', { positions: { 14: [86, 23] } });
  assert.equal(other.owner.plan.type, 'shot');
  assert.equal(other.owner.plan.read.edge, 0);
  assert.ok(other.owner.plan.view.visible > shot.view.visible);
  assert.ok(other.owner.plan.score > shot.score);
});

test('closing defenders affect the decision before a shot and a rushed plant reduces its speed', () => {
  const m = scene('opening', { positions: { 14: [96, 36] } });
  const p = m.owner,
    d = m.players[14];
  const forecast = (vy) => {
    d.vy = vy;
    const shot = {
      type: 'shot',
      body: { delay: 0.05, strain: 0 },
      view: shotView(p, m.onField[1], m.ball),
      score: 80,
      why: '',
    };
    F.weigh(m, p, [shot]);
    return shot;
  };
  const still = forecast(0),
    closing = forecast(-6);
  assert.ok(closing.read.closing > still.read.closing && closing.score < still.score);
  const pace = (strain, pressure) => F.shotPace(p, { strain }, pressure, true, 0.42);
  assert.ok(pace(0, 0) > pace(0, 0.9));
  assert.ok(pace(0, 0.9) > pace(0.6, 0.9));
});

test('keeper balance is read when the shot is released, before a dive changes velocity', () => {
  const m = scene('opening', { positions: { 14: [86, 23] } });
  until(m, () => m.ball.flight?.kind === 'shot');
  const f = m.ball.flight,
    k = m.players[11];
  f.age = 0.34;
  const chance = (planted) => keeperChance(k, { ...f, planted }, 1.54, 1.4, 25);
  assert.ok(chance(true) > chance(false));
  const before = chance(true);
  k.vy = 7;
  assert.equal(before, chance(true));
});

test('new skills round trip, with outfield and goalkeeper attributes kept separate', () => {
  const a = scene('corner');
  a.setPlayer(a.players[11], { skills: { handling: 6, reflexes: 18, reach: 12, oneOnOnes: 21 } });
  a.setPlayer(a.players[8], { skills: { finishing: 19, handling: 19 } });
  const b = new Match(a.configuration());
  for (const id of [8, 11]) assert.deepEqual(skillProfile(a.players[id]), skillProfile(b.players[id]));
  assert.equal(b.players[11].handling, 6);
  assert.equal(b.players[11].oneOnOnes, 14);
  assert.equal(b.players[8].handling, undefined);
  assert.equal(b.players[8].finishing, 19);
});
