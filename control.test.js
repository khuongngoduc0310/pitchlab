'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, STEP, dist } = require('./engine');

// Start an actual recorded pass. Present it to the receiver one tick from
// contact, using the chosen outcome's quantile of the production model.
function arrival(wanted, { rival = false, nontarget = false } = {}) {
  const m = new Match({ fixture: 'lab', seed: 2071 });
  const passer = m.owner;
  m.launch(passer);
  const f = m.ball.flight,
    b = m.ball;
  const p = rival
    ? m.players[15]
    : nontarget
      ? m.players.find((q) => q.s === 0 && q.n > 1 && q.id !== f.to && q !== passer)
      : m.players[f.to];
  for (const q of m.players) Object.assign(q, { x: q.s ? 100 : 10, y: q.n * 4 });
  Object.assign(p, { x: 84, y: 34, facing: 0, lookAngle: 0, vx: 4, vy: 0, energy: 0.75 });
  const defender = m.onField[1 - p.s][5];
  Object.assign(defender, { x: 84, y: 35.65 });
  Object.assign(f, { age: 0.55, duration: 0.8, peak: 0, endZ: 0, air: null });
  Object.assign(b, { x: 83 - 18 * STEP, y: 34, vx: 18, vy: 0, z: 0 });
  m.t = 2;
  m.physics = () => 0;
  let draws = 0;
  m.actionRolls.reception[p.id] = () => {
    draws++;
    const { loss, stretch } = m.touchProfile(p, f);
    return wanted === 'clean'
      ? 0
      : wanted === 'stretched'
        ? 1 - loss - stretch / 2
        : wanted === 'heavy'
          ? 1 - loss * 0.5
          : 1 - loss * 0.05;
  };
  const prior = p.touches;
  const record = m.analytics.pending;
  m.travel();
  assert.equal(draws, 1);
  assert.equal(p.lastControl.outcome, wanted);
  assert.equal(record.endpoint.x, 83);
  assert.equal(record.endpoint.y, 34);
  assert.equal(m.analytics.pending, null);
  return { m, p, defender, record, b, prior, draws: () => draws };
}

test('a live first touch starts at impact and settles over successive ticks with a single pass credit', () => {
  for (const kind of ['clean', 'stretched']) {
    const { m, p, record, b, prior, draws } = arrival(kind);
    assert.equal(m.owner, p);
    assert.equal(p.touches, prior + 1);
    assert.equal(record.outcome, 'Complete');
    assert.equal(m.stats[p.s].completed, 1);
    assert.equal(b.x, 83);
    assert.equal(b.y, 34);
    const end = p.trap.until;
    assert(p.readyAt >= end);
    let previous = { x: b.x, y: b.y };
    while (m.t < end + STEP) {
      m.t += STEP;
      p.x += p.vx * STEP;
      m.syncBall();
      assert(dist(b, previous) < 1);
      assert.equal(m.owner, p);
      previous = { x: b.x, y: b.y };
    }
    assert.equal(p.trap, null);
    assert.equal(draws(), 1);
    assert.equal(m.analytics.passes.length, 1);
    assert.equal(m.analytics.touches.filter((e) => e.pass === record.id).length, 1);
  }
});

test('slowing to a stop brings the ball around the player without a sudden flip, including keepers', () => {
  for (const id of [0, 6]) {
    const m = new Match({ seed: 2071 });
    const p = m.players[id];
    Object.assign(p, { x: 40, y: 25, vx: -1, vy: 0, facing: 0 });
    m.receive(p, null);
    assert(m.ball.x < p.x);
    p.vx = 0;
    // The next touch points upfield, almost opposite the last stride.
    const turn = p.touch.next;
    while (m.t < turn + 0.5) {
      const previous = { x: m.ball.x, y: m.ball.y };
      const angle = Math.atan2(m.ball.y - p.y, m.ball.x - p.x);
      m.t += STEP;
      m.syncBall();
      const delta = Math.atan2(m.ball.y - p.y, m.ball.x - p.x) - angle;
      assert(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) <= 8 * STEP + 1e-8);
      assert(dist(previous, m.ball) < 1);
    }
    assert(m.ball.x > p.x);
  }
});

test('a stretched reception needs more time and makes the same immediate shot harder', () => {
  const prepare = (kind) => {
    const { m, p } = arrival(kind);
    m.updateShape(true);
    const choose = m.choose;
    m.choose = function (player, options) {
      const shot = options.find((o) => o.type === 'shot');
      assert.ok(shot);
      return choose.call(this, player, [shot], 1);
    };
    const earliest = p.readyAt;
    m.onBall(p);
    assert.equal(p.plan.type, 'shot');
    assert.ok(p.readyAt >= earliest);
    return { delay: p.readyAt - m.t, strain: p.plan.body.strain };
  };
  const clean = prepare('clean'),
    stretched = prepare('stretched');
  assert(stretched.delay > clean.delay);
  assert(stretched.delay > 0.46);
  assert(stretched.strain > clean.strain);
});

test('a heavy reception is a genuine race, including when a different teammate reaches the pass', () => {
  for (const opposition of [false, true]) {
    const { m, p, b, defender, record, prior, draws } = arrival('heavy', { nontarget: opposition });
    const f = b.flight;
    assert.equal(f.kind, 'loose');
    assert.equal(m.owner, null);
    assert.equal(m.lastTouch, p.id);
    assert.equal(record.outcome, 'Heavy touch');
    assert.equal(m.stats[0].completed, 0);
    assert.equal(p.touches, prior);
    assert.equal(m.analytics.losses.length, 0);
    assert(dist(p, f) >= 1 && dist(p, f) <= 3);
    assert.equal(b.x, 83);
    const winner = opposition ? defender : m.players[5];
    if (winner === p) throw Error('Use a different shirt for the recovery');
    Object.assign(winner, { x: p.x + 0.4, y: p.y });
    for (let n = 0; n < 12 && !m.owner; n++) {
      m.t += STEP;
      m.travel();
    }
    assert.equal(m.owner, winner);
    assert.equal(winner.lastControl, null);
    assert.ok(winner.trap);
    assert(Math.abs(b.x - winner.x - winner.trap.dx) < 1e-9);
    assert.equal(m.analytics.losses.length, Number(opposition));
    assert.equal(m.analytics.loosePass, null);
    assert.equal(m.stats[0].completed, 0);
    assert.equal(m.stats[1].intercepts, 0);
    assert.equal(draws(), 1);
  }
});

test('a glancing deflection can go out of play, and a controlled interception earns one regain', () => {
  const { m, p, b, record } = arrival('deflected');
  assert.equal(m.owner, null);
  assert.equal(record.outcome, 'Deflected');
  assert.equal(m.analytics.losses.length, 0);
  assert(b.vy > 0);
  b.y = 67.98;
  m.travel();
  assert.equal(m.stop.name, 'Throw-in');
  assert.equal(m.stop.side, 1 - p.s);
  assert.equal(m.analytics.losses.length, 1);
  assert.equal(m.analytics.loosePass, null);
  const cut = arrival('clean', { rival: true });
  assert.equal(cut.record.outcome, 'Intercepted');
  assert.equal(cut.m.stats[1].intercepts, 1);
  assert.equal(cut.m.stats[1].regains, 1);
  assert.equal(cut.m.analytics.losses.length, 1);
  const block = arrival('deflected', { rival: true });
  assert.equal(block.m.stats[1].intercepts, 0);
  assert.equal(block.m.owner, null);
  assert.equal(block.record.outcome, 'Deflected');
});

test('a heavy dribble can escape, but holding and fresh touches do not manufacture a turnover', () => {
  for (const type of ['carry', 'hold']) {
    const m = new Match({ seed: 2071 });
    const p = m.players[6],
      defender = m.players[15];
    m.receive(p, null);
    Object.assign(p, {
      x: 60,
      y: 34,
      vx: 7,
      vy: 0,
      control: 5,
      plan: { type, shield: type === 'hold' },
      target: { x: 68, y: 34 },
      touch: null,
    });
    m.touchRolls[p.id] = () => 0;
    m.syncBall();
    assert.equal(m.owner, p);
    assert.equal(p.touch.heavy, true);
    m.t = p.touch.next;
    m.syncBall();
    if (type === 'hold') {
      assert.equal(m.owner, p);
      continue;
    }
    assert.equal(m.owner, null);
    assert.equal(m.ball.flight.kind, 'loose');
    assert.equal(m.ball.flight.lostBy, p.id);
    assert.equal(p.lastControl.outcome, 'spill');
    assert.equal(m.analytics.losses.length, 0);
    Object.assign(defender, { x: 61.5, y: 34 });
    for (let n = 0; n < 12 && !m.owner; n++) {
      m.t += STEP;
      m.travel();
    }
    assert.equal(m.owner, defender);
    assert.equal(m.analytics.losses.length, 1);
    assert.equal(m.analytics.losses[0].id, p.id);
    assert.equal(m.analytics.losses[0].pass, null);
    assert.equal(m.stats[1].intercepts, 0);
  }
});

test('cushioning competes once and a failed high control keeps the original second-ball record', () => {
  for (const draw of [0, 0.99999]) {
    const m = new Match({ scenario: 'outlet', seed: 2071, positions: { 14: [91, 29], 18: [75, 44] } });
    let calls = 0;
    for (const p of m.players)
      m.actionRolls.reception[p.id] = () => {
        calls++;
        return draw;
      };
    while (!m.airLog.length && m.t < 5) m.step();
    const row = m.airLog[0],
      p = m.players[row.winner];
    assert.equal(calls, 1);
    assert.equal(p.lastControl.context, 'cushion');
    assert.equal(m.ball.z, row.z);
    if (!draw) {
      assert.equal(m.owner, p);
      assert.equal(row.outcome, 'Cushioned header');
      assert.equal(m.analytics.passes[0].outcome, 'Complete');
      assert.ok(p.trap);
      m.step();
      assert(m.ball.z > 0 && m.ball.z < row.z);
      assert.equal(calls, 1);
    } else {
      assert.equal(m.owner, null);
      assert.equal(row.outcome, 'Loose header');
      assert.equal(m.ball.flight.second, row);
      assert.equal(m.analytics.passes[0].outcome, 'Deflected');
      assert.equal(m.stats[0].completed, 0);
      assert.equal(row.second, null);
      m.receive(m.players[15], m.ball.flight);
      assert.equal(row.second, 15);
      assert.equal(m.stats[1].secondBalls, 1);
      assert.equal(calls, 1);
    }
  }
});
