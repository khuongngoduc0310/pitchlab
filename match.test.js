'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, FORMS, STEP, W, H, passWindow, dist } = require('./engine');

test('all phase formations assign 11 shirts without orphaned line connections', () => {
  for (const form of Object.values(FORMS)) {
    assert.equal(Object.keys(form).length, 11);
    for (const [n, slot] of Object.entries(form)) assert(slot.line.includes(Number(n)));
  }
  const m = new Match();
  for (const attack of Object.keys(FORMS))
    for (const defend of Object.keys(FORMS)) {
      m.setTactics(0, { attack, defend });
      m.setTactics(1, { attack, defend });
      for (const p of m.players) assert(m.role(p, true) && m.role(p, false));
    }
});
test('a live change alters a target without teleporting anyone or resetting the clock', () => {
  const m = new Match();
  m.advance(4);
  const before = m.players.map((p) => [p.x, p.y, p.vx, p.vy]);
  const p = m.squads[m.side][6],
    a = { ...p.anchor };
  const t = m.t,
    score = m.stats.map((a) => a.goals);
  m.setTactics(m.side, { attack: '5-3-2', width: 10 });
  assert.deepEqual(
    before,
    m.players.map((p) => [p.x, p.y, p.vx, p.vy]),
  );
  assert(dist(p.anchor, a) > 1);
  assert.equal(t, m.t);
  assert.deepEqual(
    score,
    m.stats.map((a) => a.goals),
  );
});
test('right-back overlaps create width and change winger and holding midfielder targets', () => {
  const m = new Match({ fixture: 'lab' });
  const [gk, rb, lb, rcb, lcb, dm, rw] = m.squads[0];
  Object.assign(m.ball, { x: 60, y: 54 });
  Object.assign(rb, { x: 37, y: 60 });
  m.updateShape(true);
  const before = [rw.anchor.y, dm.anchor.y];
  rb.x = 65;
  m.updateShape(true);
  assert(rw.anchor.y < before[0] - 3);
  assert(dm.anchor.y > before[1] + 3);
  const forward = rb.anchor.x;
  m.setTactics(0, { overlap: false });
  m.updateShape(true);
  assert(rb.anchor.x < forward - 12);
  assert(!rb.options.some((o) => o.type === 'run'));
});
test('nearby players pull a line across with bounded influence', () => {
  const m = new Match();
  const cb = m.squads[0][3],
    mate = m.squads[0][4];
  mate.x = 2;
  m.updateShape(true);
  const base = cb.anchor.x;
  mate.x = 95;
  m.updateShape(true);
  assert(cb.anchor.x > base && cb.anchor.x < base + 2);
});
test('closing the passing lane reduces the arrival margin', () => {
  const rival = { x: 11, y: 7, vx: 0, vy: 0, pace: 16 };
  const a = { x: 0, y: 0 },
    b = { x: 20, y: 0 };
  const open = passWindow(a, b, [rival], 18);
  const closed = passWindow(a, b, [{ ...rival, y: 0 }], 18);
  assert(open > 0);
  assert(closed < 0);
  assert(open - closed > 0.5);
});
test('fixed seed and the same timed tactical edit replay identically', () => {
  function play(seed) {
    const m = new Match({ seed });
    m.advance(9);
    m.setTactics(0, { attack: '3-4-3', risk: 86 });
    m.advance(93);
    return [m.stats, m.events, m.players.map((p) => [p.x, p.y, p.plan?.label]), m.ball.x];
  }
  const a = play(2071);
  assert.deepEqual(play(2071), a);
  assert.notDeepEqual(play(2072), a);
});
test('turning off variation always chooses the maximum perceived utility', () => {
  const m = new Match({ vary: false });
  for (let i = 0; i < 240; i++) {
    m.advance(0.25);
    for (const p of m.players)
      if (p.plan) {
        assert.equal(p.plan.prob, 1);
        assert.equal(p.plan.score, p.options[0].score);
      }
  }
});
test('ball, player bounds, ownership and option distributions hold for a full demo', () => {
  const m = new Match();
  let airborne = 0,
    changes = 0,
    seen = new Set();
  for (let step = 0; step < 600 / STEP; step++) {
    const side = m.side;
    m.step();
    if (m.side !== side) changes++;
    const b = m.ball;
    if (b.flight) airborne++;
    if (!m.stop && !m.ended) {
      assert(Boolean(m.owner) !== Boolean(b.flight));
      assert(b.x >= 0 && b.x <= W && b.y >= 0 && b.y <= H && b.z >= 0);
      if (m.owner) {
        assert.equal(m.side, m.owner.s);
        assert(m.owner.plan);
        seen.add(m.owner.id);
      }
    }
    if (!(step % 10)) {
      assert.equal(m.players.length, 22);
      for (const p of m.players) {
        assert(p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
        assert(Number.isFinite(dist(p, p.target)));
        assert(Number.isFinite(dist(p, p.anchor)));
        if (p.plan) assert(Math.abs(p.options.reduce((s, o) => s + o.prob, 0) - 1) < 1e-9);
      }
    }
  }
  assert(m.ended && m.half === 2 && m.t === 600);
  assert(airborne > 0 && changes > 2 && seen.size >= 15);
  // A team may go ten minutes without a shot. Audit actual launches instead.
  assert(m.stats.every((s) => s.passes >= s.completed && s.completed > 0));
  assert.equal(m.stats[0].shots + m.stats[1].shots, m.shotLog.length);
  for (const s of [0, 1]) {
    assert(m.stats[s].onTarget <= m.stats[s].shots);
    assert(m.stats[1 - s].saves <= m.stats[s].onTarget);
  }
  assert.equal(m.events[0].text, 'Full-time');
  m.step();
  assert.equal(m.t, 600);
});
test('a ball crossing between the posts scores once and restarts with the other team', () => {
  const m = new Match();
  Object.assign(m.ball, {
    owner: null,
    flight: { age: 0, duration: 1, peak: 0, kind: 'shot', from: 8 },
    x: 104.8,
    y: 34,
    vx: 22,
    vy: 0,
  });
  m.step();
  assert.equal(m.stats[0].goals, 1);
  assert.equal(m.stop.name, 'Goal');
  const pause = m.stop.at - m.t;
  assert.ok(pause > 3.4);
  m.advance(pause + 0.05);
  assert.equal(m.stats[0].goals, 1);
  assert.equal(m.owner.s, 1);
});
test('long passes can be intercepted in transit by an opponent', () => {
  const m = new Match();
  const q = m.squads[1][6];
  q.x = 45;
  q.y = 25;
  m.physics = () => 0;
  m.stats[0].passes = 1;
  Object.assign(m.ball, {
    owner: null,
    flight: { age: 0.3, duration: 1, peak: 0.1, kind: 'pass', from: 8, to: 5, missed: new Set() },
    x: 44.4,
    y: 25,
    vx: 18,
    vy: 0,
  });
  m.travel();
  assert.equal(m.owner, q);
  assert.equal(m.stats[1].intercepts, 1);
  assert.equal(m.stats[0].completed, 0);
});
