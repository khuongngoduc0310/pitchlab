'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Match, Defence, dist } = require('./engine.js');

// Isolate a forward driving through the centre, with a stopper stepping out
// and a second centre-back able to take over if the first one is beaten.
function fixture({ offset = 0, range = 0, policy = 'Balanced', personal = 'Team setting' } = {}) {
  const m = new Match({ fixture: 'lab', vary: false, seed: 2071 });
  const ward = m.players[8],
    vale = m.players[14],
    fox = m.players[15];
  m.ticks = 165;
  m.t = 5.5;
  for (const [i, q] of m.squads[1].entries()) {
    q.x = 43;
    q.y = 5 + i * 5;
    q.vx = q.vy = 0;
  }
  Object.assign(ward, { x: 75.5, y: 35.5, vx: 4.3, vy: 0, pressUntil: 0 });
  Object.assign(vale, { x: 76.3, y: 34.8, vx: 0.3, vy: 1 });
  Object.assign(fox, { x: 77.7, y: 41.7, vx: 0.9, vy: -3.2 });
  Object.assign(m.ball, { owner: ward.id, x: 76.3, y: 35.5, exposure: 0.8, touchLength: 0.8 });
  for (const q of [ward, vale, fox, m.ball]) q.x += offset;
  if (range) {
    vale.x = m.ball.x + range;
    vale.y = m.ball.y;
  }
  m.teams[1].tackling = policy;
  vale.defendingSetup.duel = personal;
  m.defence = null;
  m.updateShape(true);
  for (const q of m.squads[1]) m.offBall(q);
  return { m, ward, vale, fox };
}

function resolve(m, ...rolls) {
  m.ticks += 7;
  m.t = m.ticks / 30;
  m.physics = () => rolls.shift() ?? 0.8;
  m.tackle();
}

test('role presets lock pressing and the team and personal adjustments stay within 1–20', () => {
  const m = new Match({ teams: [{}, { press: 50 }] });
  const p = m.players[15],
    q = m.players[14];
  assert.equal(m.role(p, false), 'Stopping centre-back');
  assert.equal(m.role(q, false), 'Covering centre-back');
  m.setDefender(p, { intensity: 'Less often' });
  assert.deepEqual(Defence.pressure(m, p), { base: 8, team: 0, mod: 5, value: 13, locked: true });
  m.setTactics(1, { press: 100 });
  assert.equal(Defence.pressure(m, p).value, 20);
  m.setTactics(1, { press: 0 });
  assert.equal(Defence.pressure(m, q).value, 1);
  m.setTactics(1, { press: 50 });
  m.setDefender(p, { role: 'Central defender' });
  assert.deepEqual(Defence.pressure(m, p), { base: 8, team: 0, mod: -5, value: 3, locked: false });
  m.setDefender(p, { role: 'Goalkeeper', intensity: 'More often' });
  assert.equal(m.role(p, false), 'Central defender');
  assert.equal(Defence.pressure(m, p).value, 13);
});

test('engagement, line behaviour and pressing angle can change independently', () => {
  const m = new Match({ teams: [{}, { engagement: 'Low block', lineMode: 'Drop off' }] });
  assert.equal(m.defence.lead, null);
  const depth = m.defence.depth;
  m.setTactics(1, { lineMode: 'Step up' });
  assert.equal(m.defence.lead, null);
  assert.ok(m.defence.depth > depth);
  m.setTactics(1, { engagement: 'High press' });
  const { lead, cover, screen } = m.defence;
  assert.equal(new Set([lead, cover, screen]).size, 3);
  for (const [id, job] of [
    [lead, 'press'],
    [cover, 'cover'],
    [screen, 'screen'],
  ])
    assert.equal(m.players[id].assignment.task, job);
  const original = m.players[lead].target.y;
  assert.equal(m.defence.mode.lane, 'inside');
  m.setTactics(1, { trap: 'Inside' });
  assert.equal(m.defence.mode.lane, 'outside');
  assert.notEqual(m.players[lead].target.y, original);
});

test('a recent loss allows a local counterpress or a deliberate regroup', () => {
  const m = new Match();
  m.gainedAt = m.t;
  m.setTactics(1, { transition: 'Regroup' });
  assert.equal(m.defence.trigger, 'Regroup');
  assert.equal(m.defence.lead, null);
  m.setTactics(1, { transition: 'Counterpress' });
  assert.equal(m.defence.trigger, 'Counterpress');
  assert.ok(m.defence.lead !== null);
  m.gainedAt = -6;
  m.ball.exposure = 0.9;
  m.updateShape();
  assert.equal(m.defence.trigger, 'Heavy touch');
});

test('specific shirt and position marking compete for a single opponent', () => {
  const m = new Match({ fixture: 'lab' }),
    winger = m.players[10];
  Object.assign(winger, { x: 71, y: 15, vx: 4, vy: 0 });
  const rb = m.players[12],
    cb = m.players[14];
  m.setDefender(rb, { marking: 'Specific position', markPos: 'LW' });
  m.setDefender(cb, { marking: 'Specific player', markNo: 11 });
  assert.equal(rb.plan.mate, winger.id);
  assert.notEqual(cb.plan.mate, winger.id);
  assert.ok(rb.target.x > winger.x);
  m.setDefender(rb, { marking: 'Zonal' });
  assert.equal(cb.plan.mate, winger.id);
  const map = m.defence.threats;
  assert.ok(map.every((t, i) => t.id !== m.owner.id && (!i || map[i - 1].value >= t.value)));
});

test('the exposed part of a running touch has a distinct distance and lasts less than one stride', () => {
  const m = new Match(),
    p = m.owner;
  Object.assign(p, { touch: null, vx: 6, vy: 0, plan: { type: 'carry' } });
  m.syncBall();
  const start = dist(p, m.ball);
  m.t = p.touch.cycle / 2;
  m.syncBall();
  assert.ok(dist(p, m.ball) > start + 0.5);
  assert.ok(m.ball.exposure > 0.4);
  m.t = p.touch.next;
  m.syncBall();
  assert.ok(Math.abs(dist(p, m.ball) - start) < 1e-6);
  assert.ok(m.ball.exposure < 0.01);
});

test('an exposed stride past a goal-side defender does not trigger a false handover', () => {
  const { m, ward, vale } = fixture({ range: 2, personal: 'Stay on feet' });
  Object.assign(vale, { x: ward.x + 0.6, y: ward.y + 2.4 });
  m.ball.x = ward.x + 0.43;
  m.updateShape(true);
  assert.equal(m.defence.lead, vale.id);
  m.t += 0.65;
  Object.assign(m.ball, { x: ward.x + 2, touchLength: 2, exposure: 1 });
  m.updateShape();
  assert.equal(m.defence.lead, vale.id);
  assert.equal(m.stats[1].handovers, 0);
});

test('a committed challenge has a delay, then a miss transfers pressure to cover', () => {
  const { m, ward, vale, fox } = fixture();
  assert.equal(m.defence.lead, vale.id);
  assert.equal(m.defence.cover, fox.id);
  assert.equal(vale.commit.kind, 'stand');
  m.tackle();
  assert.equal(m.defLog.length, 0);
  assert.equal(m.owner, ward);
  resolve(m, 0.999, 0.999);
  m.updateShape();
  for (const d of m.squads[1]) m.offBall(d);
  assert.equal(m.defence.lead, fox.id);
  assert.equal(fox.plan.type, 'press');
  assert.equal(vale.plan.type, 'recover');
  assert.ok(vale.beatenUntil > m.t);
  assert.equal(m.stats[1].handovers, 1);
  assert.deepEqual(
    m.defLog.map((e) => e.kind),
    ['handover', 'miss'],
  );
  assert.match(m.defLog[1].detail, /reach/);
});

test('a defender cannot win the old target after the ball moves or changes owner', () => {
  const { m, ward } = fixture();
  m.ball.y += 4;
  resolve(m, 0.99);
  assert.equal(m.owner, ward);
  assert.equal(m.stats[1].tackles, 0);
  assert.equal(m.defLog[0].kind, 'miss');
  const other = fixture();
  other.m.receive(other.m.players[6], null);
  assert.equal(other.vale.commit, null);
  assert.ok(other.vale.recoverUntil > other.m.t);
  assert.equal(other.m.stats[1].tackles, 0);
});

test('a clean tackle changes possession and a deflection stays contestable', () => {
  const { m, vale } = fixture();
  resolve(m, 0, 0.99);
  assert.equal(m.owner, vale);
  assert.equal(m.side, 1);
  assert.equal(m.stats[1].tackles, 1);
  assert.equal(m.defLog[0].kind, 'win');
  const other = fixture();
  resolve(other.m, 0, 0);
  assert.equal(other.m.owner, null);
  assert.equal(other.m.ball.flight.kind, 'loose');
  assert.equal(other.m.stats[1].knockaways, 1);
  other.m.updateShape();
  other.m.offBall(other.fox);
  assert.equal(other.fox.plan.mode, 'collect');
  assert.equal(other.m.defence.trigger, 'Loose ball');
  other.m.advance(0.15);
  assert.notEqual(other.m.owner, other.ward);
});

test('stay on feet excludes sliding even when an aggressive team would commit', () => {
  const risky = fixture({ policy: 'Get stuck in', range: 2 });
  assert.equal(risky.vale.commit.kind, 'slide');
  const cautious = fixture({ policy: 'Get stuck in', range: 2, personal: 'Stay on feet' });
  assert.equal(cautious.vale.commit, null);
  assert.ok(!cautious.vale.options.some((o) => o.mode === 'slide'));
  resolve(risky.m, 0.99, 0.99);
  assert.ok(risky.vale.recoverUntil > risky.m.t + 1);
});

test('a foul outside the area gives a free kick and one inside gives a penalty', () => {
  for (const [offset, name] of [
    [0, 'Free kick'],
    [15, 'Penalty'],
  ]) {
    const { m } = fixture({ offset });
    resolve(m, 0.999, 0);
    assert.equal(m.stop.name, name);
    assert.equal(m.stats[1].fouls, 1);
    assert.equal(m.stop.side, 0);
    const pause = m.stop.at - m.t;
    assert.ok(pause > 1.7);
    m.advance(pause + 0.05);
    assert.equal(m.stop, null);
    assert.equal(m.owner.s, 0);
    if (offset) assert.equal(m.owner.plan.label, 'Take penalty');
  }
});

test('accepting unchanged instructions and inspecting the team leave seeded play identical', () => {
  const a = new Match(),
    b = new Match();
  a.advance(3);
  b.advance(3);
  const p = a.players[14];
  a.setDefender(p, { ...p.defendingSetup, instruction: p.instruction, role: a.role(p, false) });
  for (const m of [a, b]) {
    m.advance(12);
    m.setTactics(0, { engagement: 'High press', transition: 'Regroup' });
    m.setDefender(m.players[1], { role: 'Pressing full-back', marking: 'Tight' });
    m.advance(55);
  }
  assert.deepEqual(a.stats, b.stats);
  assert.deepEqual(a.defLog, b.defLog);
  assert.deepEqual(
    a.players.map((q) => [q.x, q.y, q.plan.label]),
    b.players.map((q) => [q.x, q.y, q.plan.label]),
  );
});

test('live assignments are exclusive and only close defensive alternatives can be selected', () => {
  const m = new Match({ seed: 3203, minutes: 3 });
  let marked = 0;
  while (!m.ended) {
    m.step();
    if (m.stop || m.ended) continue;
    const unit = m.squads[1 - m.side].slice(1);
    const marks = unit.filter((p) => p.assignment?.task === 'mark').map((p) => p.assignment.mate);
    assert.equal(new Set(marks).size, marks.length);
    marked += marks.length;
    assert.ok(unit.filter((p) => p.assignment?.task === 'press').length <= 1);
    assert.ok(unit.filter((p) => p.commit).length <= 1);
    for (const p of unit) {
      if (p.plan?.type === 'collect' || !p.plan) continue;
      for (const opt of p.options) if (opt.score < p.options[0].score - 4) assert.equal(opt.prob, 0);
    }
  }
  assert.ok(marked > 100);
  assert.ok(m.stats.every((s) => s.attempts >= s.tackles && s.tackles >= s.knockaways));
});
