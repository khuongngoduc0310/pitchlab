// PitchLab 1.3 — see validation/spacing-v13.md for the paired match sample.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, Spacing, dist, local } = require('./engine.js');

function settled(side = 0, options = {}) {
  const m = new Match({ vary: false, ...options });
  const p = m.squads[side][3];
  Object.assign(p, local(side, { x: 38, y: 34 }));
  m.receive(p, null);
  Object.assign(m.ball, { x: p.x, y: p.y });
  m.t = 9;
  m.gainedAt = 0;
  m.transition = null;
  for (const q of m.onField[1 - side]) Object.assign(q, local(side, { x: 96, y: 4 + 5 * q.n }));
  m.updateShape(true);
  return m;
}
// Isolate a conflict after the tactical planner has assigned each player a job.
function job(m, n, x, y, extra = {}) {
  const p = m.squads[m.side][n - 1];
  Object.assign(p, local(m.side, { x, y }));
  p.spacing = null;
  return { p, ip: p.ip, z: m.slot(p, true), x, y, here: { x, y }, ...extra };
}
function organise(m, entries, limit = 88, phase = 'Progression') {
  Spacing.attack(m, m.side, local(m.side, m.ball), entries, limit, phase);
}

test('club spacing is on by default, round-trips and leaves fixed drills intact', () => {
  assert.equal(new Match().roleSpacing, true);
  for (const cfg of [{ roleSpacing: false }, { scenario: 'flank' }, { fixture: 'lab' }]) {
    const m = new Match(cfg);
    assert.equal(m.roleSpacing, false);
    assert.equal(new Match(m.configuration()).roleSpacing, false);
  }
  const m = new Match({ forwardMovement: true });
  assert.ok(m.roleSpacing && new Match(m.configuration()).forwardMovement);
});
test('the five lanes are team-relative and the relationship ranges are symmetric', () => {
  for (const side of [0, 1]) {
    const ys = [6, 20, 34, 48, 62].map((y) => (side ? 68 - y : y));
    assert.deepEqual(
      ys.map((y) => Spacing.lane(local(side, { x: 40, y }).y)),
      [0, 1, 2, 3, 4],
    );
  }
  for (const [g, h, limits] of [
    ['CB', 'CB', [12, 20]],
    ['DM', 'CB', [8, 15]],
    ['CM', 'DM', [8, 14]],
    ['W', 'FB', [10, 18]],
    ['AM', 'ST', [8, 15]],
  ]) {
    const a = { group: g, flank: -1 },
      b = { group: h, flank: -1 };
    assert.deepEqual(Spacing.band(a, b), limits);
    assert.deepEqual(Spacing.band(b, a), limits);
  }
  assert.equal(Spacing.band({ group: 'W', flank: -1 }, { group: 'FB', flank: 1 })[1], Infinity);
});
test('a forward keeps depth while a ten finds another angle, independent of iteration and direction', () => {
  function resolve(s, reverse) {
    const m = settled(s, {
      teams: [
        { attack: '4-2-3-1', width: 50 },
        { attack: '4-2-3-1', width: 50 },
      ],
    });
    const st = job(m, 9, 70, 34),
      am = job(m, 10, 69, 35);
    organise(m, reverse ? [am, st] : [st, am], 71);
    assert.deepEqual([st.x, st.y], [70, 34]);
    assert.ok(dist(st, am) >= 7 && am.x <= 70.25);
    assert.equal(am.p.spacing.peer, st.p.id);
    assert.equal(am.p.spacing.lane, Spacing.lane(am.y));
    assert.deepEqual(local(s, am.p.spacing.target), { x: am.x, y: am.y });
    assert.deepEqual(local(s, am.p), am.here);
    return [am.x, am.y];
  }
  assert.deepEqual(resolve(0, true), resolve(0, false));
  resolve(1, true);
});
test('the back line slides laterally and a holding pivot stays between the ball and the defence', () => {
  const m = settled();
  const left = job(m, 5, 26, 32),
    right = job(m, 4, 26, 36),
    pivot = job(m, 6, 28, 31);
  // The other centre-back is carrying the ball, so use a different carrier.
  m.receive(m.players[7], null);
  Object.assign(m.ball, { x: 54, y: 14 });
  organise(m, [left, right, pivot]);
  assert.deepEqual([left.x, right.x, pivot.x, pivot.y], [26, 26, 28, 31]);
  assert.ok(right.y - left.y >= 11);
  assert.ok(left.y < 34 && right.y > 34);
});
test('a pivot and centre-back cannot widen an exposed central gap to improve spacing', () => {
  const m = settled();
  const pivot = job(m, 8, 52, 45);
  const screen = job(m, 6, 52, 43);
  const cb = job(m, 5, 33, 21);
  const other = job(m, 3, 33, 23, { station: 'line' });
  organise(m, [screen, pivot, cb, other]);
  assert.ok(pivot.y <= 46 && pivot.x <= 52);
  assert.ok(cb.y >= 21 && cb.x === 33);
  assert.deepEqual(cb.here, { x: 33, y: 21 });
});
test('a full-back can stagger with a winger without abandoning the outside lane', () => {
  const m = settled();
  const back = job(m, 3, 56, 8),
    wing = job(m, 11, 58, 11);
  organise(m, [back, wing]);
  assert.deepEqual([wing.x, wing.y], [58, 11]);
  assert.ok(dist(wing, back) > 7 && back.x <= 56 && back.y <= 13);
  assert.equal(back.p.spacing.peer, wing.p.id);
});
test('an inverted wing-back makes room for the pivot while a winger supplies width', () => {
  const m = settled();
  m.setPlayer(m.players[1], { inRole: 'Inverted wing-back' }, true);
  const pivot = job(m, 6, 46, 38),
    fb = job(m, 2, 46, 39, { intent: 'stay' }),
    wing = job(m, 7, 57, 62, { lane: -1 });
  assert.equal(fb.ip.special, 'invert');
  organise(m, [fb, pivot, wing]);
  assert.equal(fb.p.spacing.peer, pivot.p.id);
  assert.ok(dist(fb, pivot) >= 7 && fb.y > 34 && fb.y <= 50);
  assert.ok(wing.y >= 55);
});
test('rotation stations, coordinated runs, manual instructions and the receiving player have priority', () => {
  for (const lock of [
    { station: 'line' },
    { station: 'screen' },
    { exchange: true },
    { breakout: true },
    { intent: 'run', partner: 8 },
  ]) {
    const m = settled();
    const ten = job(m, 10, 66, 33, lock),
      st = job(m, 9, 65, 34);
    organise(m, [ten, st]);
    assert.deepEqual([ten.x, ten.y], [66, 33]);
    assert.equal(ten.p.spacing.rank, 0);
  }
  const m = settled();
  m.setPlayer(m.players[6], { attack: { width: 'Stay wider' } }, true);
  const seam = job(m, 7, 69, 56),
    st = job(m, 9, 69, 55);
  organise(m, [seam, st]);
  assert.equal(seam.y, 56);
  m.ball.flight = { kind: 'pass', to: seam.p.id, x: 67, y: 53 };
  organise(m, [seam, st]);
  assert.deepEqual(seam.p.spacing.target, { x: 67, y: 53 });
  assert.equal(seam.p.spacing.rank, 0);
});
test('passing options pay a cost for running into a reserved space, except for short play and goalmouth runs', () => {
  const m = settled();
  const st = job(m, 9, 66, 34),
    am = job(m, 10, 60, 26);
  organise(m, [am, st]);
  assert.ok(Spacing.cost(m, am.p, st) > 20);
  assert.equal(Spacing.cost(m, am.p, { x: 67, y: 12 }), 0);
  for (const dest of [
    { x: 90, y: 34 },
    { x: 39, y: 34 },
  ]) {
    st.p.spacing.target = dest;
    assert.equal(Spacing.cost(m, am.p, dest), 0);
  }
});
test('free defenders yield to the press, screen, marks and outlets without displacing the assignment', () => {
  for (const lock of [
    { task: 'press' },
    { task: 'cover' },
    { task: 'mark', mate: 6 },
    { task: 'anticipate' },
    { task: 'screen' },
    { task: 'recover' },
    { task: 'shape', outlet: true },
    { task: 'shape', screenPivot: 8 },
  ]) {
    const m = settled();
    const [first, free] = [m.players[16], m.players[20]];
    const set = { ...lock, target: { x: 65, y: 34 } },
      shape = { task: 'shape', target: { x: 65, y: 35 } };
    Object.assign(first, set.target);
    Object.assign(free, shape.target);
    const map = new Map([
      [first.id, set],
      [free.id, shape],
    ]);
    Spacing.defend(m, 1, { x: 67, y: 34 }, [free, first], map, {});
    assert.deepEqual(set, { ...lock, target: { x: 65, y: 34 } });
    assert.equal(free.spacing.peer, first.id);
    assert.ok(dist(shape.target, set.target) >= 7);
    assert.equal(shape.task, 'shape');
  }
});
test('short combinations, box play, loose balls and transitions are exempt', () => {
  const m = settled();
  for (const x of [41, 92]) {
    const st = job(m, 9, x, 34),
      am = job(m, 10, x, 35);
    organise(m, [st, am], 100);
    assert.deepEqual([am.x, am.y], [x, 35]);
  }
  const e = job(m, 10, 56, 35);
  for (const phase of ['Counterattack', 'Secure possession']) {
    organise(m, [e], 88, phase);
    assert.equal(e.p.spacing, null);
  }
  for (const f of [
    { kind: 'loose' },
    { kind: 'shot' },
    { kind: 'pass', air: {} },
    { kind: 'pass', restartEntry: {} },
  ]) {
    m.ball.flight = f;
    organise(m, [e]);
    assert.equal(e.p.spacing, null);
  }
});
test('changes of possession, dismissals and dead balls release reservations', () => {
  const m = settled();
  const am = job(m, 10, 65, 35),
    st = job(m, 9, 65, 34);
  organise(m, [am, st]);
  assert.equal(am.p.spacing.peer, st.p.id);
  m.dismiss(st.p);
  assert.equal(am.p.spacing, null);
  m.updateShape(true);
  assert.equal(st.p.spacing, null);
  assert.ok(m.active.every((q) => q.spacing?.peer !== st.p.id));
  m.receive(m.squads[1][2], null);
  assert.ok(m.active.every((q) => !q.spacing));
  m.t += 5;
  m.updateShape(true);
  assert.ok(m.active.some((q) => q.spacing));
  m.whistle('Throw-in', 1, 44, 0);
  assert.ok(m.active.every((q) => !q.spacing));
});
test('one or two inverted full-backs retain their reserved line and pivot screen', () => {
  for (const ids of [[1], [1, 2]]) {
    const m = settled();
    const p = m.players[10];
    Object.assign(p, { x: 64, y: 16 });
    m.receive(p, null);
    Object.assign(m.ball, { x: p.x, y: p.y });
    for (const id of ids) m.setPlayer(m.players[id], { inRole: 'Inverted full-back' }, true);
    m.updateShape(true);
    assert.equal(m.rest.line.length, 2 + ids.length);
    assert.ok(m.rest.screen.includes(5));
    assert.ok(ids.every((id) => m.rest.line.includes(id)));
    for (const id of [...m.rest.line, ...m.rest.screen]) {
      const q = m.players[id];
      assert.equal(q.spacing.rank, 0);
      assert.deepEqual(q.spacing.target, m.rest.stations.find((a) => a.id === id).target);
    }
  }
});
test('a box-to-box midfielder waits for real central cover before joining the second wave', () => {
  const m = settled(),
    p = m.players[10],
    runner = m.players[7];
  m.setPlayer(runner, { inRole: 'Box-to-box midfielder' }, true);
  m.setPlayer(m.players[9], { inRole: 'Attacking midfielder' }, true);
  m.receive(p, null);
  Object.assign(p, { x: 72, y: 10 });
  Object.assign(m.ball, { x: p.x, y: p.y });
  for (const q of m.onField[0]) {
    if (q !== p && q !== runner) Object.assign(q, { x: 90, y: 5 + 4 * q.n });
  }
  m.updateShape(true);
  assert.equal(runner.duty.action, 'Wait for cover');
  assert.equal(runner.duty.canRun, false);
  assert.ok(runner.anchor.x < p.x);
  Object.assign(m.players[3], { x: 49, y: 43 });
  Object.assign(m.players[4], { x: 52, y: 27 });
  m.updateShape(true);
  assert.equal(runner.duty.action, 'Arrive late');
  assert.equal(runner.duty.canRun, true);
});
test('a false nine stays higher without a runner and drops when a teammate supplies depth', () => {
  function position(runner) {
    const m = settled(),
      p = m.players[3];
    Object.assign(p, { x: 58, y: 17 });
    Object.assign(m.ball, { x: p.x, y: p.y });
    m.setPlayer(m.players[8], { inRole: 'False nine' }, true);
    if (!runner)
      for (const k of [2, 6, 7, 9, 10]) {
        m.setPlayer(
          m.players[k],
          { inRole: k === 9 ? 'Attacking midfielder' : undefined, attack: { runs: 'Hold position' } },
          true,
        );
      }
    m.updateShape(true);
    return m;
  }
  const hold = position(false).players[8],
    m = position(true),
    drop = m.players[8];
  assert.equal(hold.duty.action, 'Stay above midfield');
  assert.ok(hold.anchor.x > drop.anchor.x + 5);
  assert.equal(drop.duty.action, 'Drop to receive');
  assert.ok(m.players[drop.duty.partner].anchor.x > drop.anchor.x + 9);
});
test('the spacing priority follows the current tactical position after a live swap', () => {
  const m = settled();
  assert.ok(m.swapSlots(0, true, 9, 10));
  const ten = job(m, 9, 72, 35),
    nine = job(m, 10, 72, 34);
  assert.equal(ten.ip.group, 'AM');
  assert.equal(nine.ip.group, 'ST');
  organise(m, [ten, nine]);
  assert.equal(ten.p.spacing.peer, nine.p.id);
  assert.ok(dist(ten, nine) >= 7);
});
test('shape choices are repeatable with the same seed and independent of rendering cadence', () => {
  const a = new Match(),
    b = new Match();
  for (let i = 0; i < 900; i++) a.step();
  for (let i = 0; i < 30; i++) b.advance(1);
  assert.deepEqual(
    a.players.map((p) => [p.x, p.y, p.spacing]),
    b.players.map((p) => [p.x, p.y, p.spacing]),
  );
});
