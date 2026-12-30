'use strict';
// Repeatable restart and contact cases. See validation/pieces-v09.md for
// the distinction between the model's thresholds and the Laws of the Game.
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, Pieces, Rules, local, dist, Analytics, FORMS, STEP } = require('./engine.js');
const scene = (scenario, rest = {}) => new Match({ scenario, seed: 2071, ...rest });
const foul = { kind: 'stand', speed: 3, late: false, error: 0.25 };
const reckless = { ...foul, kind: 'slide', speed: 7, late: true };
function pair(m = new Match(), s = 0, x = 44) {
  const p = m.squads[s][8],
    d = m.squads[1 - s][3];
  Object.assign(p, local(s, { x, y: 34 }), { vx: 0, vy: 0 });
  Object.assign(d, local(s, { x: x - 1, y: 34 }), { vx: 0, vy: 0 });
  Object.assign(m.ball, { owner: p.id, x: p.x, y: p.y, flight: null });
  m.side = s;
  return { m, d, p };
}
test('each corner routine assigns one taker, cover, and a distinct available receiver on both sides', () => {
  for (const s of [0, 1])
    for (const corners of Pieces.options.corners) {
      const m = new Match();
      m.setTactics(s, { corners, cornerTaker: 7, aerialTarget: 5 });
      const at = local(s, { x: 104.5, y: 0.5 });
      m.whistle('Corner', s, at.x, at.y);
      const b = m.stop.piece;
      assert.equal(m.players[b.taker].n, 7);
      assert.equal(Object.keys(b.jobs).length, 22);
      assert.equal(Object.values(b.jobs).filter((j) => j.job === 'Protect counter').length, 2);
      assert.notEqual(b.taker, b.target);
      if (corners === 'Near post' || corners === 'Far post') {
        assert.equal(m.players[b.target].n, 5);
        assert.equal(local(s, b.jobs[b.target]).y < 34, corners === 'Near post');
      }
      for (const p of m.onField[1 - s]) assert.ok(dist(at, b.jobs[p.id]) > 9.15);
      m.restart();
      assert.equal(m.owner.plan.to, b.target);
      m.advance(0.6);
      assert.equal(m.restartLog.length, 1);
      assert.equal(m.restartLog[0].target, b.target);
      assert.equal(m.analytics.passes[0].type, 'Corner');
    }
});
test('corner marking changes responsibilities and consumes no extra random draws', () => {
  const a = scene('corner'),
    b = scene('corner');
  const links = (x) =>
    Object.values(x.jobs)
      .filter((j) => j.mate != null)
      .map((j) => j.mate);
  const preview = (cornerDefence) => Pieces.plan(a, a.stop, [a.teams[0], { ...a.teams[1], cornerDefence }]);
  assert.equal(links(preview('Zonal')).length, 0);
  assert.equal(new Set(links(preview('Mixed'))).size, 2);
  assert.equal(new Set(links(preview('Man-to-man'))).size, 3);
  a.advance(9);
  b.advance(9);
  assert.deepEqual(a.players, b.players);
  assert.deepEqual(a.restartLog, b.restartLog);
});
test('free kicks make a legal wall, protect the spot until release and produce a real shot', () => {
  for (const s of [0, 1]) {
    const m = new Match();
    const at = local(s, { x: 82, y: 32 });
    m.whistle('Free kick', s, at.x, at.y);
    const a = m.stop,
      b = a.piece;
    assert.equal(b.wall.length, 4);
    for (const p of m.onField[1 - s]) assert.ok(dist(at, b.jobs[p.id]) >= 9.15);
    for (const id of b.wall) for (const p of m.onField[s]) assert.ok(dist(b.jobs[p.id], b.jobs[id]) >= 1);
    m.restart();
    m.advance(0.5);
    assert.equal(dist(m.ball, at), 0);
    assert.equal(m.analytics.liveTicks, 0);
    assert.equal(m.stats[s].shots, 0);
    m.advance(0.1);
    assert.equal(m.shotLog[0].restart, 'Free kick');
    assert.equal(m.stats[s].shots, 1);
    assert.equal(m.ball.flight.decision.wall.length, 4);
    assert.equal(m.restartLog[0].shot, m.shotLog[0]);
  }
});
test('free kick selection has a receiver on both sides of the shooting and crossing limits', () => {
  for (const s of [0, 1])
    for (const freeKicks of Pieces.options.freeKicks)
      for (const range of [16.51, 23, 30, 32, 33, 39, 39.1, 40, 45.9, 46, 60, 102]) {
        const m = new Match();
        m.setTactics(s, { freeKicks });
        m.whistle('Free kick', s, s ? range : 105 - range, 34);
        if (range > 39) assert.equal(m.stop.piece.routine, 'Short');
        m.restart();
        const o = m.owner.plan;
        if (o.type === 'pass') {
          assert.equal(m.players[o.to].s, s);
          assert.notEqual(o.to, m.owner.id);
        } else assert.ok(o.type === 'shot' && range <= 32);
      }
});
test('penalties honour the designated shirt, arc, goal line and spot', () => {
  for (const s of [0, 1]) {
    const m = new Match();
    m.setTactics(s, { penaltyTaker: 10 });
    m.whistle('Penalty', s, s ? 11 : 94, 34);
    m.restart();
    assert.equal(m.owner.n, 10);
    const keeper = m.squads[1 - s][0];
    assert.equal(local(s, keeper).x, 105);
    for (const p of m.active)
      if (p !== keeper && p !== m.owner) {
        assert.ok(dist(p, m.ball) >= 9.15);
        assert.ok(local(s, p).x < 88.5);
      }
    m.advance(0.6);
    assert.equal(m.shotLog[0].range, 11);
    assert.equal(m.shotLog[0].penalty, true);
  }
});
test('saved choices survive a replay, stale or conflicting shirt choices fall back to eligible players', () => {
  const m = scene('corner');
  m.setTactics(0, { corners: 'Near post', cornerTaker: 5, aerialTarget: 5, penaltyTaker: 100 });
  const copy = scene('corner', m.configuration());
  assert.deepEqual(m.stop.piece, copy.stop.piece);
  assert.notEqual(copy.stop.piece.taker, copy.stop.piece.target);
  assert.equal(copy.teams[0].penaltyTaker, 0);
  copy.dismiss(copy.players[4]);
  copy.whistle('Corner', 0, 104.5, 0.5);
  assert.ok(!copy.players[copy.stop.taker].sentOff);
  assert.equal(copy.stop.piece.jobs[4], undefined);
});
test('contact on the line of either penalty area awards a penalty, a contact just outside a free kick', () => {
  for (const s of [0, 1])
    for (const x of [88.49, 88.5, 93]) {
      const { m, d, p } = pair(new Match(), s, x);
      m.foul(d, p, foul);
      assert.equal(m.stop.name, x >= 88.5 ? 'Penalty' : 'Free kick');
      assert.equal(m.stop.side, s);
      assert.equal(m.foulLog[0].card, null);
      assert.equal(m.stats[d.s].fouls, 1);
    }
});
test('denial needs a controlled goalward run and no cover, with the penalty-area ball challenge exception', () => {
  for (const s of [0, 1]) {
    const { m, d, p } = pair(new Match(), s, 91);
    p.vx = s ? -5 : 5;
    for (const q of m.onField[d.s].slice(1)) if (q !== d) Object.assign(q, local(s, { x: 45, y: 40 }));
    assert.equal(Rules.assess(m, d, p, foul).card, 'Yellow');
    assert.equal(Rules.assess(m, d, p, { ...foul, kind: 'obstruction' }).card, 'Red');
    p.vx = 0;
    assert.equal(Rules.assess(m, d, p, foul).card, null);
  }
  assert.equal(scene('denial').foulLog[0].card, 'Red');
  const covered = scene('denial', { positions: { 15: [88, 34] } });
  assert.notEqual(covered.foulLog[0].card, 'Red');
});
test('the same contact in the last-defender scene changes when Fox covers the goal', () => {
  const unopposed = scene('denial');
  assert.equal(unopposed.foulLog[0].card, 'Red');
  assert.equal(unopposed.onField[1].length, 10);
  const positions = structuredClone(unopposed.positions);
  positions[15] = [88, 34];
  const covered = scene('denial', { positions });
  assert.equal(covered.foulLog[0].cover, 1);
  assert.equal(covered.advantage?.advantage, 'Pending');
  covered.advance(6);
  assert.equal(covered.foulLog[0].advantage, 'Played');
  assert.equal(covered.foulLog[0].card, null);
  assert.equal(covered.onField[1].length, 11);
  const late = scene('advantage');
  // The booking follows the next stoppage, which depends on live play.
  while (!late.stop && !late.ended) {
    assert.equal(late.foulLog[0].shownAt, null);
    late.step();
  }
  assert.ok(late.stop);
  assert.equal(late.foulLog[0].shownAt, late.t);
  assert.equal(late.foulLog[0].advantage, 'Played');
  assert.equal(late.foulLog[0].card, 'Yellow');
  assert.ok(late.foulLog[0].shownAt > late.foulLog[0].t);
});
test('advantage retains the source location and rolls a lost ball back once', () => {
  const a = scene('advantage'),
    q = a.foulLog[0];
  assert.ok(a.advantage);
  a.receive(a.players[15], null);
  assert.equal(a.advantage, null);
  assert.equal(q.advantage, 'Called back');
  assert.equal(a.stop.name, 'Free kick');
  assert.equal(dist(a.stop, q), 0);
  assert.equal(a.stats[q.side].fouls, 1);
  assert.equal(a.stats[q.side].regains, 0);
  assert.equal(a.players[q.offender].yellows, 1);
});
test('successful advantage delays a reckless caution until a stoppage and removes a tactical-only caution', () => {
  for (const violent of [false, true]) {
    const m = new Match(),
      { p, d } = pair(m, 0, 64);
    p.vx = 5;
    for (const q of m.onField[d.s].slice(1)) if (q !== d) Object.assign(q, { x: 40, y: 4 });
    m.foul(d, p, { kind: 'obstruction', late: true, speed: violent ? 8 : 4 });
    assert.equal(m.advantage?.advantage, 'Pending');
    m.ball.x += 5;
    Rules.check(m);
    assert.equal(m.stats[0].advantages, 1);
    assert.equal(d.yellows, 0);
    m.whistle('Throw-in', 1, 42, 1);
    assert.equal(d.yellows, violent ? 1 : 0);
    assert.equal(m.pendingCards.length, 0);
  }
});
test('persistent offences, reckless contact and excessive force are distinct decisions', () => {
  const { m, d, p } = pair();
  d.fouls = 3;
  assert.equal(Rules.assess(m, d, p, foul).reason, 'Persistent fouling');
  assert.equal(Rules.assess(m, d, p, reckless).reason, 'Reckless contact');
  m.foul(d, p, { ...reckless, error: 1.8, speed: 10 });
  assert.equal(m.foulLog[0].reason, 'Serious foul play');
  assert.equal(m.stats[d.s].reds, 1);
  assert.equal(m.stats[d.s].yellows, 0);
});
test('a second booking removes the player without renumbering teammates or mutating the standard formation', () => {
  const { m, d, p } = pair();
  m.foul(d, p, reckless);
  assert.equal(d.yellows, 1);
  m.restart();
  m.advance(0.75);
  pair(m);
  m.foul(d, p, reckless);
  assert.equal(m.stats[d.s].reds, 1);
  assert.equal(m.stats[d.s].yellows, 2);
  assert.equal(m.foulLog[1].card, 'Second yellow');
  assert.ok(d.sentOff);
  assert.equal(m.active.length, 21);
  assert.equal(m.squads[1][d.n - 1], d);
  for (const name of Object.keys(FORMS)) {
    m.setTactics(d.s, { attack: name, defend: name });
    for (const q of m.onField[d.s])
      for (const ip of [true, false]) assert.ok(!m.slot(q, ip).line.includes(d.n));
  }
  assert.equal(new Match().active.length, 22);
  assert.ok(new Match().slot(new Match().players[d.id], false).line.includes(d.n));
});
test('a dismissed striker cannot kick off, play a pass, regain the ball or add heatmap samples', () => {
  const m = new Match();
  m.advance(2);
  const p = m.players[8],
    query = { player: p.id, side: 0 };
  const old = Analytics.heat(m.analytics, query).weight;
  m.dismiss(p);
  m.kickoff(0);
  assert.notEqual(m.owner, p);
  const x = p.x,
    y = p.y;
  for (let i = 0; i < 420; i++) {
    m.step();
    assert.notEqual(m.owner, p);
    assert.notEqual(m.ball.flight?.to, p.id);
    assert.ok(m.active.every((q) => q.assignment?.mate !== p.id));
  }
  assert.deepEqual([p.x, p.y], [x, y]);
  assert.equal(Analytics.heat(m.analytics, query).weight, old);
  assert.ok(!m.analytics.touches.some((q) => q.id === p.id && q.t > p.sentAt + STEP));
});
test('seven players can restart and a fifth dismissal ends the match', () => {
  const m = new Match();
  for (const p of m.squads[0].slice(1, 5)) m.dismiss(p);
  m.whistle('Corner', 0, 104.5, 0.5);
  assert.equal(Object.keys(m.stop.piece.jobs).length, 18);
  m.restart();
  m.advance(1);
  m.dismiss(m.squads[0][5]);
  assert.ok(m.abandoned && m.ended);
  const t = m.t;
  m.step();
  assert.equal(m.t, t);
});
