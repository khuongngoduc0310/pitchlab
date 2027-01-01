'use strict';
// Controlled cases for plans/ifb-v11.md, played by the same engine as the field.
const test = require('node:test');
const assert = require('node:assert/strict');
const { view } = require('./rotations.js');
const { Match, Planning, local } = require('./engine.js');
const IFB = 'Inverted full-back';
const scene = (scenario, opts = {}) => new Match({ scenario, seed: 2071, ...opts });
const at = (p, x, y) => Object.assign(p, p.s ? { x: 105 - x, y: 68 - y } : { x, y });
function fixture(right = true, s = 0) {
  const m = new Match({
    seed: 2071,
    scenario: 'flank',
    teams: [
      { attack: '4-3-3', transition: 'Regroup' },
      { attack: '4-3-3', transition: 'Regroup' },
    ],
    attacking: { [11 * s + (right ? 1 : 2)]: { roles: { [right ? 'RB' : 'LB']: IFB } } },
  });
  const own = m.squads[s],
    [, rb, lb, rcb, lcb, dm] = own;
  const fb = right ? rb : lb,
    runner = right ? lb : rb,
    near = right ? rcb : lcb,
    far = right ? lcb : rcb;
  for (const p of m.squads[1 - s]) at(p, 12 + p.n, 4 + p.n * 5);
  at(fb, 38, right ? 48 : 20);
  at(runner, 39, right ? 7 : 61);
  at(near, 38, 34);
  at(far, 38, right ? 20 : 48);
  at(dm, 48, 32);
  at(own[7], 53, 42);
  at(own[9], 55, 23);
  const carrier = own[right ? 10 : 6];
  at(carrier, 64, right ? 12 : 56);
  m.receive(carrier, null);
  m.gainedAt = -7;
  m.transition = null;
  m.rest = null;
  m.updateShape(true);
  return { m, own, fb, runner, near, far, dm };
}
const positions = (m) => m.players.map((p) => [p.x, p.y, p.vx, p.vy]);
test('actual cover on either side, mirrored for both teams, releases just the other full-back', () => {
  for (const s of [0, 1])
    for (const right of [true, false]) {
      const { m, runner, fb, near, far } = fixture(right, s);
      assert.deepEqual(m.rest.line, right ? [far.id, near.id, fb.id] : [fb.id, near.id, far.id]);
      assert.ok(m.rest.ready);
      assert.deepEqual(m.rest.released, [runner.id]);
      assert.equal(runner.duty.intent, 'run');
      assert.equal(fb.duty.canRun, false);
      assert.ok(Math.abs(local(s, near.anchor).y - 34) < 5);
      const before = positions(m);
      m.setPlayer(runner, { attack: { runs: 'Hold position' } });
      assert.ok(!runner.duty.canRun && !runner.options.some((o) => o.type === 'run'));
      assert.deepEqual(positions(m), before);
    }
});
test('physical arrival and a stable midfield screen gate a release and loss of either recalls it', () => {
  const { m, runner, fb, own } = fixture();
  const between = positions(m);
  m.updateShape(true);
  assert.deepEqual(positions(m), between);
  at(fb, 40, 61);
  m.updateShape(true);
  m.offBall(runner);
  assert.ok(!m.rest.ready && !runner.duty.canRun);
  assert.equal(
    runner.options.some((o) => o.type === 'run'),
    false,
  );
  at(fb, 38, 48);
  m.updateShape(true);
  assert.equal(m.rest.waiting[0], runner.id);
  m.t += 1;
  m.updateShape(true);
  assert.equal(runner.duty.canRun, true);
  at(runner, 72, 8);
  for (const i of [5, 7, 9]) at(own[i], 80, 30);
  m.updateShape(true);
  assert.equal(runner.duty.action, 'Recover the flank');
  assert.match(runner.duty.reason, /screen/);
  assert.equal(runner.x, 72);
  assert.ok(runner.anchor.x < 50);
});
test('a partner clears his space before the IFB enters, while a blocked channel stays closed', () => {
  const { m, fb, near, runner } = fixture();
  at(fb, 40, 59);
  at(near, m.shapes[0].deep + 0.6, 44.4);
  m.updateShape(true);
  assert.equal(fb.duty.action, 'Stay wide');
  assert.match(fb.duty.reason, /Rhodes/);
  assert.equal(near.duty.action, 'Shift into the centre');
  assert.ok(near.anchor.y < 37);
  at(near, 38, 34);
  m.updateShape(true);
  assert.equal(fb.duty.action, 'Join the back line');
  assert.equal(runner.duty.canRun, false);
  Object.assign(m.players[20], { x: 41, y: 45.3 });
  Object.assign(m.players[19], { x: 43, y: 47.5 });
  m.updateShape(true);
  assert.ok(m.rest.blocked.includes(fb.id));
  assert.match(fb.duty.reason, /opponent/);
});
test('the back-three scenario shows a real shift and release during uninterrupted play', () => {
  const m = scene('backthree');
  assert.equal(m.rest.status, 'Forming');
  assert.equal(m.players[2].duty.canRun, false);
  const start = positions(m);
  // Rhodes has the ball at the start. His lateral shift follows his release.
  m.advance(5);
  assert.equal(m.rest.shape, '3–2');
  assert.ok(m.rest.released.includes(2));
  assert.ok(m.players[1].y < start[1][1] - 5);
  assert.ok(m.players[3].y < start[3][1] - 3);
  assert.ok(m.players[2].x > m.players[1].x);
});
test('two inverted full-backs narrow as four and a stepping defender waits for the other three', () => {
  const m = scene('twinbacks'),
    p = m.players[3];
  assert.equal(m.rest.shape, '4–1');
  assert.deepEqual(m.rest.line, [2, 4, 3, 1]);
  assert.equal(m.rest.released.length, 0);
  m.setPlayer(p, { inRole: 'Stepping centre-back' });
  assert.equal(m.rest.step, null);
  at(m.players[4], 39, 34);
  m.updateShape(true);
  assert.equal(m.rest.step, p.id);
  assert.equal(m.rest.shape, '3–2');
  assert.equal(m.rest.line.includes(p.id), false);
  assert.ok(m.rest.screen.includes(p.id));
  Object.assign(m.players[20], p.anchor);
  m.updateShape(true);
  assert.equal(m.rest.step, null);
  assert.equal(p.duty.station, 'line');
});
test('a dropping half-back, an inverted wing-back and a configured back three keep distinct jobs', () => {
  const { m, near, dm, fb } = fixture();
  at(near, 38, 43);
  m.setPlayer(dm, { inRole: 'Half-back' });
  assert.ok(dm.duty.drop);
  assert.deepEqual(m.rest.line, [4, 5, 3]);
  assert.equal(fb.duty.action, 'Protect the flank');
  assert.equal(new Set(m.rest.stations.map((r) => r.id)).size, m.rest.stations.length);
  const i = scene('flank', { attacking: { 1: { roles: { RB: 'Inverted wing-back' } } } });
  assert.equal(i.players[1].duty.action, 'Step into midfield');
  assert.ok(!i.rest.line.includes(1));
  assert.ok(i.rest.screen.includes(1));
  const separate = scene('stepup');
  assert.equal(separate.rest, null);
  assert.equal(separate.players[3].duty.action, 'Join the pivot');
});
test('two wing-backs change cover with the opponent outlets, cover policy and ball side', () => {
  const m = scene('wingbacks');
  assert.equal(m.rest.line[0], 2);
  assert.deepEqual(m.rest.released, [1]);
  assert.equal(m.players[5].ip.name, 'Holding midfielder');
  const side = m.rest.side;
  m.ball.y = 33;
  m.updateShape(true);
  assert.equal(m.rest.side, side);
  m.t += 1;
  m.ball.y = 9;
  m.updateShape(true);
  assert.equal(m.rest.side, -1);
  assert.deepEqual(m.rest.line, [4, 3, 1]);
  assert.equal(m.players[2].duty.canRun, false);
  m.setTactics(0, { cover: 'Release both sides' });
  assert.equal(m.rest.line.length, 2);
  m.setTactics(0, { cover: 'Keep an extra player back' });
  assert.equal(m.rest.line.length, 3);
  const open = scene('wingbacks', { positions: { 19: [85, 22], 20: [89, 45] } });
  assert.equal(open.rest.shape, '2–3');
  assert.equal(open.rest.released.length, 2);
});
test('pressure and the late score affect risk without overriding explicit cover settings', () => {
  const m = scene('wingbacks');
  m.half = 2;
  m.t = m.duration * 0.88;
  m.stats[1].goals = 1;
  m.updateShape(true);
  assert.deepEqual(m.rest.released, [1, 2]);
  m.stats[0].goals = 2;
  m.updateShape(true);
  assert.equal(m.rest.line.length, 3);
  assert.equal(m.rest.released.includes(2), false);
  m.setTactics(0, { cover: 'Release both sides' });
  assert.deepEqual(m.rest.released, [1, 2]);
});
test('loose balls and a quick counter cannot begin an uncovered overlap', () => {
  const { m, runner } = fixture();
  m.ball.flight = { kind: 'loose' };
  m.updateShape(true);
  assert.equal(m.rest, null);
  assert.equal(runner.duty.canRun, false);
  m.ball.flight = null;
  m.gainedAt = m.t;
  m.setTactics(0, { regain: 'Counterattack' });
  assert.equal(runner.duty.canRun, false);
  assert.equal(m.rest, null);
});
test('loss hands the exposed flank to available defenders and a whistle clears old routes', () => {
  const { m, runner } = fixture();
  at(runner, 76, 7);
  const before = positions(m);
  m.receive(m.players[19], null);
  m.updateShape(true);
  assert.deepEqual(positions(m), before);
  assert.equal(m.rest?.s === 0, false);
  assert.equal(view(m).status, 'Recovering');
  assert.equal(m.transition.rotation.flanks[0].id, runner.id);
  assert.ok(m.squads[0].some((q) => q.assignment?.flank === -1));
  assert.equal(runner.assignment.task, 'recover');
  m.whistle('Throw-in', 1, 42, 1);
  assert.equal(view(m), null);
  assert.equal(m.transition, null);
});
test('swaps, dismissals and shape previews cannot leave ghost partners or mutate live state', () => {
  const { m, near, fb } = fixture();
  const state = JSON.stringify([m.rest, m.players, m.events, m.history]);
  const preview = Planning.preview(m, 0, { x: 64, y: 12 });
  assert.deepEqual(preview.rest.line, m.rest.line);
  assert.equal(preview.rows[fb.n - 1].attack.action, 'Join the back line');
  assert.equal(JSON.stringify([m.rest, m.players, m.events, m.history]), state);
  m.swapSlots(0, true, near.n, 8);
  assert.ok(m.rest.line.includes(7) && !m.rest.line.includes(near.id));
  m.dismiss(fb);
  assert.equal(m.rest, null);
  m.updateShape(true);
  assert.equal(m.rest, null);
});
test('both inverted wing-backs can step into separate midfield lanes beside the holder', () => {
  const m = scene('flank', {
    attacking: {
      1: { roles: { RB: 'Inverted wing-back' } },
      2: { roles: { LB: 'Inverted wing-back' } },
    },
  });
  assert.deepEqual(m.rest.line, [4, 3]);
  assert.deepEqual(new Set(m.rest.screen), new Set([1, 2, 5]));
  const [, rb, lb, , , holder] = m.players;
  assert.ok(rb.anchor.y > holder.anchor.y + 5 && holder.anchor.y > lb.anchor.y + 5);
  assert.equal(m.rest.released.length, 0);
});

test('a natural turnover recalls the exposed runner and covers the inside channel', () => {
  for (const scenario of ['backthree', 'wingbacks']) {
    // Keep the near forward inside so Hale is exposed at the turnover.
    // Regroup isolates the recovery job from the counterpress tested below.
    // Both handovers occur in the opening minute, with cover available on the exposed side.
    const m = scene(
      scenario,
      scenario === 'backthree' ? { seed: 2078, positions: { 20: [43, 46] } } : { seed: 2079 },
    );
    m.setTactics(0, { transition: 'Regroup' });
    // A forced loose ball may be won back or go out before a team turns
    // its shape over. Observe the first actual handover in this match.
    while (m.transition?.rotation?.s !== 0 && !m.ended) m.step();
    const loss = view(m);
    assert.equal(loss?.status, 'Recovering');
    assert.equal(loss.s, 0);
    const twoWide = scenario === 'wingbacks';
    assert.deepEqual(
      loss.flanks.map((q) => q.id),
      twoWide ? [1, 2] : [2],
    );
    assert.ok(m.transition.recover.includes(2));
    assert.equal(m.defence.counter, false);
    const cover = m.players[twoWide ? 3 : 4].assignment;
    assert.equal(cover.task, 'recover');
    assert.equal(cover.flank, twoWide ? 1 : -1);
    for (const runner of loss.flanks) assert.equal(m.players[runner.id].assignment.task, 'recover');
    const t = m.transition.expires;
    while (m.t < t) m.step();
    assert.notEqual(view(m)?.flanks, loss.flanks);
  }
});

test('counterpress takes priority at the same supported turnover on either flank', () => {
  // The natural loss can happen with no support. Hold the ball position,
  // available runners and covering defenders fixed for this comparison.
  for (const right of [true, false]) {
    let firstLoss;
    for (const transition of ['Regroup', 'Counterpress']) {
      const { m, runner } = fixture(right);
      m.setTactics(0, { transition });
      at(runner, 76, right ? 7 : 61);
      const receiver = m.players[19];
      Object.assign(receiver, { x: 64, y: right ? 11 : 57 });
      m.receive(receiver, null);
      m.updateShape(true);
      const loss = view(m);
      assert.equal(loss.status, 'Recovering');
      assert.equal(runner.assignment.task, 'recover');
      assert.equal(m.defence.counter, transition === 'Counterpress');
      if (m.defence.counter) {
        assert.deepEqual([m.t, m.owner.id, loss.flanks], firstLoss);
        assert.ok(!m.squads[0].some((p) => p.assignment?.flank));
        assert.equal(m.players[right ? 10 : 6].assignment.task, 'press');
      } else {
        firstLoss = [m.t, m.owner.id, loss.flanks];
        const cover = m.players[right ? 4 : 3].assignment;
        assert.equal(cover.task, 'recover');
        assert.equal(cover.flank, right ? -1 : 1);
      }
    }
  }
});

test('a loss with two advanced wing-backs starts recovery on both flanks', () => {
  const m = scene('wingbacks');
  m.setTactics(0, { transition: 'Regroup', cover: 'Release both sides' });
  at(m.players[1], 76, 61);
  at(m.players[2], 76, 7);
  m.receive(m.players[19], null);
  m.updateShape(true);
  assert.deepEqual(
    view(m).flanks.map((f) => f.id),
    [1, 2],
  );
  for (const id of [1, 2]) {
    assert.ok(m.transition.recover.includes(id));
    assert.equal(m.players[id].assignment.task, 'recover');
  }
});
test('positioning, targeting and team decisions replay exactly with the recorder disabled', () => {
  for (const name of ['backthree', 'wingbacks', 'twinbacks']) {
    const a = scene(name),
      b = scene(name, { analytics: false });
    for (let i = 0; i < 16; i++) {
      a.advance(0.3);
      b.advance(0.3);
      assert.deepEqual(a.rest, b.rest);
      assert.deepEqual(positions(a), positions(b));
      if (!a.rest) continue;
      const ids = [...a.rest.line, ...a.rest.screen, ...a.rest.released];
      assert.equal(new Set(ids).size, ids.length);
      for (const r of a.rest.stations) assert.ok(Number.isFinite(r.target.x + r.target.y));
    }
  }
});
