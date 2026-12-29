'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Match, Defence, Tactics, FORMS, dist } = require('./engine.js');

const scene = (scenario, team = {}, changes = [], extra = {}) => {
  const m = new Match({ scenario, teams: [team], vary: false, ...extra });
  if (!changes.length) return m;
  m.applyPlayers(new Map(changes));
  return new Match({ scenario, ...m.configuration(), ...extra });
};
function state(m) {
  return {
    time: m.t,
    side: m.side,
    ball: [m.ball.x, m.ball.y, m.ball.owner],
    stats: m.stats,
    history: m.history.map((h) => [h.id, h.at, h.label]),
    players: m.players.map((p) => [p.x, p.y, p.vx, p.vy, p.thinkAt, p.plan?.label]),
  };
}

test('changing opponent passing risk preserves the kickoff and all decision clocks', () => {
  for (const vary of [false, true]) {
    const a = new Match({ vary }),
      b = new Match({ vary });
    const intent = b.owner.plan,
      delay = b.owner.readyAt,
      risk = b.teams[1].risk;
    b.setTactics(1, { risk: 0 });
    assert.equal(b.owner.plan, intent);
    assert.equal(b.owner.readyAt, delay);
    assert.equal(b.history.length, 1);
    assert.equal(b.owner.plan.type, 'pass');
    assert.deepEqual(state(a), state(b));
    b.setTactics(1, { risk });
    a.advance(25);
    b.advance(25);
    assert.deepEqual(state(a), state(b));
  }
});

test('a change to one side preserves opponent decisions and committed kicks', () => {
  const m = new Match();
  m.advance(0.3);
  const old = m.owner.plan,
    others = m.squads[1].map((p) => [p.plan, p.thinkAt, p.anchor]);
  m.setTactics(0, { width: 20, tempo: 'Higher', rightRun: 'Underlap' });
  m.setPlayer(m.players[8], { inRole: 'False nine' });
  assert.equal(m.owner.plan, old);
  others.forEach(([plan, t, anchor], i) => {
    const q = m.squads[1][i];
    assert.equal(q.plan, plan);
    assert.equal(q.thinkAt, t);
    assert.equal(q.anchor, anchor);
  });
  assert.equal(m.history.length, 1);
});

test('the defensive line does not also move attacking centre-backs', () => {
  const a = new Match({ teams: [{ line: 0 }] }),
    b = new Match({ teams: [{ line: 100 }] });
  assert.deepEqual(a.players[3].anchor, b.players[3].anchor);
  const d = new Match({ teams: [{}, { defWidth: 0 }] }),
    e = new Match({ teams: [{}, { defWidth: 100 }] });
  assert.ok(Math.abs(d.players[12].anchor.y - 34) < Math.abs(e.players[12].anchor.y - 34));
});

test('all phase formations have usable role presets including both goalkeeper phases', () => {
  const match = new Match();
  for (const shape of Object.keys(FORMS)) {
    match.setTactics(0, { attack: shape, defend: shape });
    for (const p of match.squads[0]) {
      const pos = match.slot(p, true).pos;
      assert.ok(Tactics.roles(pos).includes(match.role(p, true)));
      assert.ok(Defence.roles(match.slot(p, false).pos).includes(match.role(p, false)));
      for (const r of Tactics.roles(pos)) {
        const cfg = Tactics.setup({ roles: { [pos]: r } });
        const resolved = Tactics.resolve(match.teams[0], pos, cfg, p.trait);
        assert.equal(resolved.name, r);
        assert.ok(resolved.brief);
        assert.ok(Number.isFinite(resolved.risk + resolved.width + resolved.distance));
        for (const key of resolved.locks) assert.ok(Tactics.PLAYER[key].includes(resolved.v[key]));
      }
    }
  }
});

test('player instructions combine across phases, survive formation changes and restore after unlocking', () => {
  const m = new Match(),
    p = m.players[8];
  m.setPlayer(p, {
    inRole: 'False nine',
    role: 'Tracking forward',
    attack: { runs: 'Make forward runs', risk: 'Keep it simple', passing: 'Shorter', dribble: 'More often' },
    duel: 'Stay on feet',
    trait: 'Finds pockets',
  });
  assert.equal(p.ip.v.runs, 'Come short');
  assert.equal(p.ip.source.runs, 'Locked by role');
  assert.equal(p.ip.v.risk, 'Keep it simple');
  assert.equal(p.ip.v.dribble, 'More often');
  assert.equal(m.role(p, false), 'Tracking forward');
  m.setPlayer(p, { inRole: 'Advanced forward' });
  assert.equal(p.ip.v.runs, 'Make forward runs');
  const q = m.players[5];
  m.setPlayer(q, { inRole: 'Half-back' });
  m.setTactics(0, { attack: '3-4-3' });
  assert.equal(q.ip.pos, 'CB');
  m.setTactics(0, { attack: '4-3-3' });
  assert.equal(q.ip.name, 'Half-back');
  const clone = new Match(m.configuration());
  assert.deepEqual(m.configuration(), clone.configuration());
  assert.equal(clone.players[8].trait, 'Finds pockets');
});

test('legacy personal instructions migrate and independent overrides remain separate', () => {
  const m = new Match({ fixture: 'lab', instructions: { 1: 'Hold position', 7: 'Take more risks', 12: 'Press more' } });
  assert.equal(m.players[1].ip.hold, true);
  assert.equal(m.players[7].ip.v.risk, 'Take more risks');
  assert.equal(m.players[12].defendingSetup.intensity, 'More often');
  const a = m.players[7];
  const risk = a.ip.risk;
  m.setPlayer(a, { attack: { passing: 'Shorter', shoot: 'Less often' } });
  assert.equal(a.ip.risk, risk);
  assert.ok(a.ip.distance < 0);
  assert.equal(a.ip.v.shoot, 'Less often');
});

test('overlap and underlap change actual runs, winger choices and midfield cover', () => {
  const over = scene('flank'),
    under = scene('flank', { rightRun: 'Underlap' }),
    stay = scene('flank', { overlap: false });
  assert.ok(over.players[5].anchor.y > stay.players[5].anchor.y + 3);
  assert.ok(over.players[1].anchor.y > under.players[1].anchor.y + 8);
  assert.ok(over.players[6].anchor.y < under.players[6].anchor.y - 6);
  assert.equal(over.owner.plan.label, 'Carry inside');
  assert.equal(under.owner.plan.label, 'Take the outside lane');
  over.advance(2);
  under.advance(2);
  assert.ok(over.players[1].y > over.players[6].y);
  assert.ok(under.players[1].y < under.players[6].y);
});

test('a hold instruction, inverted role or exhausted full-back rules out a run beyond the winger', () => {
  for (const cfg of [
    { attack: { runs: 'Hold position' } },
    { inRole: 'Inverted full-back' },
    { inRole: 'Inverted wing-back' },
  ]) {
    const m = scene('flank', {}, [[1, cfg]]);
    const rb = m.players[1];
    assert.ok(!rb.options.some((o) => o.type === 'run'));
    assert.equal(rb.duty.canRun, false);
  }
  const m = scene('flank');
  const p = m.players[1];
  p.energy = 0.25;
  m.updateShape();
  m.offBall(p);
  assert.ok(!p.options.some((o) => o.type === 'run'));
});

test('the false nine vacates a lane for a runner and does not take over an occupied channel', () => {
  const base = scene('nine'),
    moves = [
      [8, { inRole: 'False nine' }],
      [6, { inRole: 'Inside forward' }],
    ];
  const m = scene('nine', {}, moves);
  assert.ok(m.players[8].anchor.x < base.players[8].anchor.x - 7);
  assert.ok(m.players[6].anchor.x > m.players[8].anchor.x + 9);
  assert.match(m.players[6].duty.reason, /vacated/);
  const positions = m.positions.slice();
  positions[12] = [79, 36];
  positions[13] = [79, 40];
  positions[14] = [79, 44];
  const blocked = new Match({ ...m.configuration(), scenario: 'nine', positions });
  assert.doesNotMatch(blocked.players[6].duty.reason, /vacated/);
});

test('a new possession uses a short transition before returning to settled play', () => {
  const attack = scene('counter', { regain: 'Counterattack' }),
    secure = scene('counter', { regain: 'Secure possession' });
  assert.equal(attack.attackPhase, 'Counterattack');
  assert.equal(secure.attackPhase, 'Secure possession');
  assert.ok(attack.owner.readyAt < secure.owner.readyAt);
  // The wide runner is already close to the offside line. Check the spare
  // space in midfield separately from the capped wide run.
  assert.ok(attack.players[6].anchor.x < attack.shapes[0].limit);
  assert.ok(attack.players[6].anchor.x > secure.players[6].anchor.x);
  assert.ok(attack.players[7].anchor.x > secure.players[7].anchor.x + 7);
  attack.t = 4;
  attack.updateShape();
  assert.equal(attack.attackPhase, 'Progression');
});

test('tempo and directness operate independently of passing risk', () => {
  const slow = scene('split', { tempo: 'Much lower' }),
    fast = scene('split', { tempo: 'Much higher' });
  assert.ok(slow.owner.readyAt > fast.owner.readyAt);
  assert.equal(slow.owner.ip.risk, fast.owner.ip.risk);
  const short = scene('split', { directness: 'Much shorter' }),
    long = scene('split', { directness: 'Much more direct' });
  assert.equal(short.owner.ip.risk, long.owner.ip.risk);
  assert.ok(dist(long.owner, long.owner.plan.target) > dist(short.owner, short.owner.plan.target));
});

test('a cutback follows a low trajectory, counts as a pass and preserves the chosen explanation', () => {
  const m = scene('byline'),
    opt = m.owner.plan;
  assert.equal(opt.delivery, 'Cutback');
  assert.equal(opt.type, 'pass');
  m.advance(1.2);
  assert.equal(m.stats[0].cutbacks, 1);
  assert.equal(m.stats[0].crosses, 1);
  assert.equal(m.stats[0].passes, 1);
  assert.equal(m.ball.flight.decision, opt);
  assert.ok(m.ball.flight.peak < 0.4);
  assert.equal(opt.context.role, 'Inverted winger');
  assert.ok(opt.influence);
});

test('a wide player can deliver a floated cross toward an actual receiving target', () => {
  const positions = Tactics.SCENARIOS.byline.points.slice();
  positions[6] = [80, 57];
  const m = scene('byline', { delivery: 'Floated', finalThird: 'Early crosses' }, [], { positions });
  const cross = m.owner.options.find((o) => o.delivery === 'Floated cross');
  assert.ok(cross);
  m.owner.plan = cross;
  m.launch(m.owner);
  assert.ok(m.ball.flight.peak > 2);
  assert.equal(m.ball.flight.to, cross.to);
});

test('defensive positioning and trap preferences affect the active defender only', () => {
  const m = scene('flank');
  const d = m.players[m.defence.lead];
  assert.ok(d);
  m.setPlayer(d, { direction: 'Inside', discipline: 'Step out' });
  assert.equal(m.defence.mode.lane, 'outside');
  assert.equal(m.teams[1].trap, 'Outside');
});

test('all scenes replay from independent positions and arranged restarts keep their assigned places', () => {
  for (const [key, c] of Object.entries(Tactics.SCENARIOS)) {
    const a = scene(key, {}, [], { vary: true });
    const b = new Match({ scenario: key, positions: a.positions, ...a.configuration() });
    if (c.restart || key === 'denial') {
      assert.equal(a.owner, null);
      assert.equal(a.stop.name, c.restart?.[0] ?? 'Free kick');
      assert.equal(a.stop.taker, b.stop.taker);
      assert.ok(a.stop.piece && !a.players[a.stop.taker].sentOff);
      if (key === 'denial') assert.equal(a.players[c.incident.d].sentOff, true);
    } else assert.equal(a.owner.id, c.owner);
    a.advance(8);
    b.advance(8);
    assert.deepEqual(state(a), state(b));
    const x = c.points[1][0];
    a.positions[1][0] += 1;
    assert.equal(c.points[1][0], x);
    const moved = new Match({ scenario: key, positions: a.positions });
    if (c.restart) {
      assert.equal(moved.players[1].x, moved.stop.piece.jobs[1].x);
      assert.equal(moved.players[1].y, moved.stop.piece.jobs[1].y);
    } else assert.equal(moved.players[1].x, x + 1);
  }
});

test('the fixed-choice winger can escape the corner without endless dribbles', () => {
  const m = new Match({ vary: false, minutes: 3 });
  let max = 0;
  while (!m.ended) {
    m.step();
    if (m.owner) max = Math.max(max, m.t - m.owner.receivedAt);
  }
  assert.ok(max < 20);
  assert.ok(m.stats[0].passes + m.stats[1].passes > 10);
});
