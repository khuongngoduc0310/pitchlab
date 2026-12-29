'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, Defence, Tactics, FORMS, dist } = require('./engine.js');

const start = (scenario, cfg = {}) => new Match({ scenario, seed: 2071, vary: false, ...cfg });
const wingBack = () => start('flank', { attacking: { 1: { roles: { RB: 'Inverted wing-back' } } } });
const wide = (p) => Math.abs(p.anchor.y - 34);
function passTo(m, id) {
  const p = m.owner;
  p.plan = p.options.find((o) => o.type === 'pass' && o.to === id);
  assert.ok(p.plan);
  m.launch(p);
  m.updateShape();
}

test('the keeper keeps width available, then the inverted back moves as the ball advances', () => {
  const m = start('rotation'),
    hart = m.players[1];
  assert.equal(m.attackPhase, 'Build-up');
  assert.ok(wide(hart) > 23);
  assert.equal(hart.duty.action, 'Stay wide');
  assert.equal(hart.plan.type, 'shape');
  // Check the first inward movement. A return pass can send Hart wide again.
  while (m.t < 13 && !(hart.duty?.action === 'Step into midfield' && wide(hart) < 18 && hart.y < 57))
    m.step();
  assert.equal(hart.duty.action, 'Step into midfield');
  assert.ok(wide(hart) < 18);
  assert.ok(hart.y < 57);
  assert.equal(m.players[6].duty.partner, hart.id);
  assert.equal(m.players[5].duty.partner, hart.id);
  assert.ok(m.players[5].anchor.y < 34);
  assert.ok(hart.anchor.y > m.players[5].anchor.y + 7);
  const before = hart.y;
  m.receive(m.players[0], null);
  m.updateShape(true);
  assert.ok(wide(hart) > 23);
  assert.equal(hart.y, before);
  assert.equal(hart.duty.action, 'Stay wide');
});

test('a crowded midfield, missing cover and a narrow wing independently veto inversion', () => {
  for (const [id, location, explain] of [
    [7, { x: 53, y: 42 }, /occupied/],
    [18, { x: 53, y: 42 }, /occupied/],
    [5, { x: 80 }, /cover/],
    [6, { y: 37 }, /width/],
  ]) {
    const m = wingBack(),
      p = m.players[1];
    assert.ok(wide(p) < 10);
    const { x, y } = p;
    Object.assign(m.players[id], location);
    m.updateShape(true);
    m.offBall(p);
    assert.deepEqual([p.x, p.y], [x, y]);
    assert.ok(wide(p) > 22);
    assert.match(p.duty.reason, explain);
    assert.equal(p.duty.canRun, false);
    assert.equal(p.plan.type, 'shape');
    assert.equal(p.target, p.anchor);
    assert.notEqual(m.players[6].duty.action, 'Keep the width');
  }
});

test('two Half-backs use one gap and a second passing line. Moving the pivots reverses the choice', () => {
  for (const swap of [false, true]) {
    const points = Tactics.SCENARIOS.pair.points.slice();
    if (swap) [points[5], points[7]] = [points[7], points[5]];
    const m = start('pair', { positions: points }),
      a = m.players[swap ? 7 : 5],
      b = m.players[swap ? 5 : 7];
    assert.equal(a.duty.drop, true);
    assert.equal(b.duty.drop, false);
    assert.equal(b.duty.partner, a.id);
    assert.ok(b.anchor.x - a.anchor.x > 9);
    assert.ok(dist(a.target, b.target) > 11);
    assert.equal(b.plan.label, 'Keep the pivot');
    m.advance(2);
    assert.ok(dist(a, b) > 9);
    assert.equal(a.duty.drop, true);
    assert.equal(b.duty.drop, false);
  }
  const m = start('pair');
  Object.assign(m.players[18], { x: 11, y: 34 });
  m.updateShape(true);
  assert.ok(!m.squads[0].some((p) => p.duty.drop));
  assert.ok(dist(m.players[5].anchor, m.players[7].anchor) > 8);
});

test('paired holding midfielders offer staggered short passing angles and exchange cover', () => {
  const m = start('split', { teams: [{ attack: '4-2-3-1' }] });
  const pivots = [m.players[5], m.players[7]];
  for (const id of [5, 7]) {
    const holder = m.players[id],
      other = pivots.find((p) => p !== holder);
    m.receive(holder, null);
    m.updateShape(true);
    m.offBall(other);
    assert.ok(other.duty.outlet);
    assert.equal(other.duty.partner, id);
    assert.ok(!holder.duty.outlet);
    assert.ok(other.anchor.x > holder.anchor.x + 4);
    assert.ok(!other.options.some((o) => o.type === 'run'));
  }
});

test('ball progression staggers late arrivals and securing possession cancels early bursts', () => {
  const attacking = {
    7: { roles: { CM: 'Box-to-box midfielder' } },
    9: { roles: { CM: 'Box-to-box midfielder' } },
  };
  const m = start('byline', { attacking });
  const arrivals = [m.players[7], m.players[9]];
  const runner = arrivals.find((p) => p.duty.action === 'Arrive late');
  const cover = arrivals.find((p) => p.duty.action === 'Wait for a cutback');
  assert.ok(runner && cover);
  assert.ok(runner.anchor.x > cover.anchor.x + 5);
  assert.ok(!cover.options.some((o) => o.type === 'run'));
  assert.equal(runner.plan.type, 'run');
  const earlier = start('flank', { attacking });
  assert.ok([7, 9].every((id) => earlier.players[id].duty.action === 'Delay the run'));
  const secure = start('counter', { attacking, teams: [{ regain: 'Secure possession' }] });
  assert.ok(secure.squads[0].every((p) => !p.options.some((o) => o.type === 'run')));
});

test('a vacated lane drives a real run and a fixed width instruction keeps the winger out of it', () => {
  const attacking = { 8: { roles: { ST: 'False nine' } }, 6: { roles: { RW: 'Inside forward' } } };
  const m = start('nine', { attacking }),
    wing = m.players[6];
  assert.equal(wing.duty.partner, 8);
  assert.equal(wing.duty.intent, 'run');
  assert.equal(wing.plan.type, 'run');
  assert.ok(wing.target.x > m.players[8].target.x + 8);
  m.setPlayer(wing, { attack: { width: 'Stay wider' } });
  assert.notEqual(wing.duty.partner, 8);
  // A live edit interpolates the anchor. Let several replans take effect.
  m.advance(0.7);
  assert.ok(wide(wing) > 20);
});

test('a turnover discards the attacking partnership and redirects the wide player without a teleport', () => {
  const m = wingBack(),
    p = m.players[1];
  m.advance(0.4);
  const { x, y } = p;
  assert.equal(p.duty.intent, 'stay');
  m.receive(m.players[18], null);
  m.updateShape();
  m.offBall(p);
  assert.equal(p.duty, null);
  assert.ok(p.assignment);
  assert.notEqual(p.plan.label, 'Step into midfield');
  assert.deepEqual([p.x, p.y], [x, y]);
  assert.ok(m.squads[1].every((q) => !q.assignment));
});

test('matched 16/20 intensity changes the receiver decision, even before the carrier chooses a pass', () => {
  const press = start('press');
  const plain = start('press', {
    defending: { 18: { roles: { CM: 'Central midfielder' }, intensity: 'More often' } },
  });
  const stone = press.players[18],
    cm = plain.players[18];
  for (const m of [press, plain]) assert.equal(Defence.pressure(m, m.players[18]).value, 16);
  assert.equal(press.defence.lead, plain.defence.lead);
  assert.equal(press.defence.jump, 18);
  assert.equal(press.defence.receiver, 9);
  assert.equal(press.defence.backup, 16);
  assert.equal(press.players[16].assignment.task, 'screen');
  assert.equal(stone.plan.type, 'anticipate');
  assert.equal(cm.plan.type, 'mark');
  assert.ok(dist(stone.target, cm.target) > 1);
  assert.equal(press.squads[1].filter((p) => p.assignment?.mate === 9).length, 1);
  // The fixed-choice carrier actually looks the other way.
  assert.notEqual(press.owner.plan.to, 9);
  press.owner.plan = null;
  press.updateShape();
  assert.equal(press.defence.receiver, 9);
  const a = start('press');
  a.advance(0.9);
  plain.advance(0.9);
  assert.equal(a.owner, a.players[5]);
  assert.ok(dist(a.players[18], plain.players[18]) > 0.1);
});

test('the press needs a trigger, a screen and a free player. Low blocks and explicit instructions win', () => {
  const high = start('press', { teams: [{}, { engagement: 'High press' }] });
  assert.equal(high.defence.jump, 18);
  const low = start('press', { teams: [{}, { engagement: 'Low block' }] });
  assert.equal(low.defence.jump, null);
  const m = start('press');
  m.players[16].recoverUntil = 5;
  m.updateShape();
  assert.notEqual(m.defence.jump, 18);
  for (const cfg of [
    { discipline: 'Hold the line' },
    { discipline: 'Protect centre' },
    { marking: 'Specific player', markNo: 10 },
    { tracking: 'Stay forward' },
  ]) {
    const edited = start('press');
    edited.setDefender(edited.players[18], cfg);
    assert.notEqual(edited.defence.jump, 18);
    if (cfg.marking) assert.equal(edited.players[18].assignment.mate, 9);
  }
});

test('closing the next pass can become sole pressure or a timed inside recovery after a bypass', () => {
  const m = start('press');
  passTo(m, 9);
  m.offBall(m.players[18]);
  assert.equal(m.defence.lead, 18);
  assert.equal(m.defence.jump, null);
  assert.equal(m.players[18].plan.label, 'Press the receiver');
  const missed = start('press'),
    p = missed.players[18];
  passTo(missed, 6);
  missed.offBall(p);
  assert.equal(p.plan.type, 'recover');
  assert.ok(p.target.x > p.x);
  assert.ok(p.assignment.until > missed.t);
  assert.notEqual(missed.defence.lead, p.id);
  assert.ok(missed.defLog.some((row) => row.kind === 'recover' && row.id === p.id));
  missed.advance(2);
  assert.equal(p.assignment?.until, undefined);
});

test('tracking adjusts both wing-back depths and the deeper wide midfield lines', () => {
  for (const formation of ['3-4-3', '3-5-2', '4-4-2', '5-3-2', '4-1-4-1', '4-2-3-1']) {
    const m = start('press', { teams: [{}, { defend: formation }] });
    const p = m.squads[1].find((q) => ['RWB', 'RM'].includes(m.slot(q, false).pos));
    const pos = m.slot(p, false).pos;
    assert.match(m.role(p, false), /^Tracking/);
    const home = p.anchor;
    m.setDefender(p, { role: pos === 'RWB' ? 'Pressing wing-back' : 'Pressing winger' });
    m.updateShape(true);
    assert.ok(home.x > p.anchor.x + 4, formation);
  }
});

test('a tracking winger hands a runner to an available goal-side full-back exactly once', () => {
  const m = start('press'),
    track = m.players[17],
    back = m.players[12],
    opp = m.players[10];
  assert.equal(track.assignment.mate, opp.id);
  assert.ok(track.assignment.tracking);
  Object.assign(opp, { x: 76, y: 11, vx: 4 });
  Object.assign(track, { x: 74, y: 12 });
  Object.assign(back, { x: 75 });
  m.updateShape();
  assert.equal(track.assignment.mate, opp.id);
  back.x = 78;
  m.updateShape();
  assert.equal(back.assignment.mate, opp.id);
  assert.equal(back.assignment.handoff, track.id);
  assert.equal(track.assignment.task, 'recover');
  m.updateShape();
  assert.equal(m.defLog.filter((row) => row.kind === 'mark').length, 1);
  assert.deepEqual(
    m.squads[1].filter((p) => p.assignment?.mate === opp.id).map((p) => p.id),
    [back.id],
  );
});

test('all eligible roles produce finite targets, legal choices and a phase or defensive duty', () => {
  const attack = new Set(),
    defence = new Set();
  for (const form of Object.keys(FORMS)) {
    const m = start('press', { teams: [{ attack: form }, { defend: form }] });
    for (const p of m.players) {
      const pos = m.slot(p).pos;
      const ip = p.s === 0;
      for (const name of (ip ? Tactics : Defence).roles(pos)) {
        if ((ip ? attack : defence).has(name)) continue;
        (ip ? attack : defence).add(name);
        m.setPlayer(p, ip ? { inRole: name } : { role: name });
        assert.equal(m.role(p), name);
        if (p === m.owner) m.onBall(p);
        else m.offBall(p);
        assert.ok(Number.isFinite(p.anchor.x + p.anchor.y + p.target.x + p.target.y + p.plan.score), name);
        if (ip) assert.equal(p.duty.phase, m.attackPhase);
        else if (p.n !== 1) assert.ok(p.assignment?.why, name);
        assert.ok(p.plan.prob > 0);
      }
    }
  }
  assert.deepEqual([attack.size, defence.size], [41, 29]);
});
