'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, Clubs, Tactics, Planning, Defence, defaults, local } = require('./engine.js');

const legacyPositions = [
  ['GK', 'RB', 'LB', 'CB', 'CB', 'DM', 'RM', 'DM', 'ST', 'AM', 'LM'],
  ['GK', 'RB', 'LB', 'CB', 'CB', 'DM', 'RW', 'CM', 'ST', 'CM', 'LW'],
];
const legacyRoles = [
  [
    'Goalkeeper',
    'Playmaking wing-back',
    'Full-back',
    'Ball-playing defender',
    'Central defender',
    'Holding midfielder',
    'Inverted winger',
    'Box-to-box midfielder',
    'Advanced forward',
    'Shadow striker',
    'Inside forward',
  ],
  [
    'Sweeper keeper',
    'Full-back',
    'Wing-back',
    'Central defender',
    'Ball-playing defender',
    'Deep-lying playmaker',
    'Inverted winger',
    'Mezzala',
    'Centre forward',
    'Central playmaker',
    'Inside forward',
  ],
];

// Observe the same starting positions with only the ball and its carrier moved.
// The legacy club shape/roles isolate movement behavior from current squad defaults.
function buildUp(side, x, y, forwardMovement, attacking) {
  const attackingCfg = {};
  for (const s of [0, 1])
    for (let i = 0; i < 11; i++)
      attackingCfg[11 * s + i] = { roles: { [legacyPositions[s][i]]: legacyRoles[s][i] } };
  Object.assign(attackingCfg, attacking || {});
  const defendingCfg = Object.fromEntries(Array.from({ length: 22 }, (_, i) => [i, { roles: {} }]));
  const teams = [0, 1].map((s) => ({
    attack: s ? '4-3-3' : '4-2-3-1',
    defend: s ? '4-3-3' : '4-2-3-1',
    width: s ? 56 : 65,
    line: s ? 47 : 55,
    press: s ? 54 : 66,
    risk: s ? 47 : 63,
    overlap: true,
    ...Defence.settings(),
    ...Tactics.defaults(),
  }));
  const m = new Match({
    forwardMovement,
    vary: false,
    teams,
    attacking: attackingCfg,
    defending: defendingCfg,
  });
  const carrier = m.squads[side][5];
  const at = local(side, { x, y });
  Object.assign(carrier, at);
  m.receive(carrier, null);
  m.transition = null;
  m.t = 10;
  m.gainedAt = 0;
  Object.assign(m.ball, at);
  m.updateShape(true);
  return m;
}

test('preview is opt-in, survives a match restart and leaves teaching scenarios alone', () => {
  const normal = new Match();
  assert.equal(normal.forwardMovement, false);
  const preview = new Match({ forwardMovement: true });
  assert.equal(new Match(preview.configuration()).forwardMovement, true);
  assert.equal(new Match({ forwardMovement: true, scenario: 'flank' }).forwardMovement, false);
  assert.equal(new Match({ forwardMovement: true, fixture: 'lab' }).forwardMovement, false);
});

test('a centre forward can lead the line during deep build-up and a winger can offer a shorter pass', () => {
  const striker = { 19: { roles: { ST: 'Centre forward' } } };
  const normal = buildUp(1, 20, 34, false, striker),
    preview = buildUp(1, 20, 34, true, striker);
  const nine = (m) => local(1, m.players[19].anchor);
  assert.equal(preview.players[19].duty.action, 'Lead the line');
  assert.ok(nine(preview).x > 52.5 && nine(preview).x > nine(normal).x + 12);
  const winger = { ...striker, 17: { roles: { RW: 'Inverted winger' } } };
  const right = buildUp(1, 41, 56, true, winger);
  const wing = right.players[17];
  assert.equal(wing.duty.action, 'Show down the line');
  assert.ok(local(1, wing.anchor).x < local(1, buildUp(1, 41, 56, false, winger).players[17].anchor).x - 4);
  const wide = buildUp(1, 41, 56, true, {
    ...striker,
    17: { roles: { RW: 'Inverted winger' }, width: 'Stay wider' },
  });
  assert.notEqual(wide.players[17].duty.action, 'Show down the line');
});

test('a central runner can change shoulder without moving the live player or overriding channel instructions', () => {
  const striker = { 8: { roles: { ST: 'Advanced forward' } } };
  const normal = buildUp(0, 43, 30, false, striker),
    preview = buildUp(0, 43, 30, true, striker);
  const runner = preview.players[8];
  assert.ok(Math.abs(runner.anchor.y - normal.players[8].anchor.y) > 5);
  assert.equal(runner.y, normal.players[8].y);
  assert.ok(runner.anchor.x < preview.shapes[0].limit);
  const manual = { 8: { roles: { ST: 'Advanced forward' }, runs: 'Attack channels' } };
  assert.deepEqual(
    buildUp(0, 43, 30, true, manual).players[8].anchor,
    buildUp(0, 43, 30, false, manual).players[8].anchor,
  );
});

test('the default match starts Real Madrid and Barcelona in 4-2-3-1 in both phases', () => {
  const m = new Match();
  assert.deepEqual(m.teamNames, ['Real Madrid', 'Barcelona']);
  assert.equal(m.events[0].text, 'Real Madrid kick off');
  assert.deepEqual(
    m.squads.map((team) => team.map((p) => p.last)),
    [
      [
        'Courtois',
        'Valverde',
        'Cucurella',
        'Konaté',
        'Huijsen',
        'Tchouaméni',
        'Güler',
        'Camavinga',
        'Mbappé',
        'Bellingham',
        'Diomande',
      ],
      [
        'Joan García',
        'Koundé',
        'Balde',
        'Cubarsí',
        'Eric García',
        'Rodri',
        'Yamal',
        'Pedri',
        'Raphinha',
        'Olmo',
        'Gordon',
      ],
    ],
  );
  const positions = 'GK RB LB CB CB DM RM DM ST AM LM';
  for (const s of [0, 1]) {
    for (const phase of ['attack', 'defend']) {
      assert.equal(defaults(s)[phase], '4-2-3-1');
      assert.equal(m.teams[s][phase], '4-2-3-1');
      assert.equal(m.squads[s].map((p) => m.slot(p, phase === 'attack').pos).join(' '), positions);
    }
    for (const p of m.squads[s]) {
      assert.equal(m.role(p, true), Clubs.roles[s][p.n - 1]);
      assert.equal(p.familiarity[m.slot(p, true).pos], 20);
    }
  }
  assert.deepEqual(m.slot(m.players[5], true).line, [6, 8]);
  assert.deepEqual(m.slot(m.players[16], true).line, [6, 8]);
  assert.deepEqual(m.slot(m.players[18], true).line, [6, 8]);
});

test('the offline squads have 50 distinct identities and use their own ratings', () => {
  assert.deepEqual(
    Clubs.squads.map((s) => s.length),
    [25, 25],
  );
  assert.equal(new Set(Clubs.squads.flat().map((p) => p.playerId)).size, 50);
  for (const player of Clubs.squads.flat()) {
    assert.ok(Tactics.TRAITS.includes(player.trait));
    assert.ok(player.positions.every((pos) => Object.hasOwn(Planning.familiarity(player.positions), pos)));
    for (const [key, rating] of Object.entries(player))
      if (typeof rating === 'number' && key !== 'playerId')
        assert.ok(Number.isInteger(rating) && rating >= 1 && rating <= 20, player.name + ' ' + key);
  }
  const { players } = new Match();
  const [keeper, striker, winger] = [players[0], players[8], players[17]];
  assert.deepEqual([keeper.reflexes, keeper.handling, keeper.foot], [19, 16, 'Left']);
  assert.deepEqual([striker.pace, striker.finishing, striker.marking, striker.acceleration], [19, 18, 4, 19]);
  assert.deepEqual([winger.foot, winger.weakFoot, winger.vision, winger.passing], ['Left', 10, 18, 17]);
});

test('a changed XI survives saving, keeps roles in their slots and moves skills with the player', () => {
  const m = new Match();
  m.setPlayer(m.players[8], { skills: { finishing: 5 }, trait: 'Comes deep', familiarity: { LW: 13 } });
  const xi = m.configuration().lineups;
  [xi[0][8], xi[0][10]] = [xi[0][10], xi[0][8]];
  const keeper = Clubs.squads[1].find((p) => p.last === 'ter Stegen');
  const sub = Clubs.squads[1].find((p) => p.last === 'Gavi');
  xi[1][0] = keeper.playerId;
  xi[1][7] = sub.playerId;
  const next = new Match(JSON.parse(JSON.stringify(m.configuration(xi))));
  assert.equal(next.players[8].last, 'Diomande');
  assert.equal(next.players[10].last, 'Mbappé');
  assert.equal(next.players[10].finishing, 5);
  assert.equal(next.players[10].trait, 'Comes deep');
  assert.equal(next.players[10].familiarity.LW, 13);
  assert.equal(next.role(next.players[8], true), 'Channel forward');
  assert.equal(next.role(next.players[10], true), 'Winger');
  for (const [id, person] of [
    [11, keeper],
    [18, sub],
  ])
    for (const [key, v] of Object.entries(person)) assert.deepEqual(next.players[id][key], v, key);
  assert.deepEqual(new Match(next.configuration()).configuration(), next.configuration());
  assert.equal(new Match().players[8].finishing, 18);
  assert.equal(m.players[11].last, 'Joan García');
  next.advance(30);
  assert.ok(next.active.every((p) => Number.isFinite(p.x + p.y + p.target.x + p.target.y)));
});

test('lineups reject duplicate, missing, wrong-club and out-of-position goalkeeper selections', () => {
  const xi = new Match().configuration().lineups;
  for (const mutate of [
    (a) => a.pop(),
    (a) => (a[2] = a[4]),
    (a) => (a[4] = xi[1][4]),
    (a) => ([a[8], a[0]] = [a[0], a[8]]),
    (a) => (a[3] = Clubs.squads[0][11].playerId),
  ]) {
    const ids = xi[0].slice();
    mutate(ids);
    assert.throws(() => new Match({ lineups: [ids, xi[1]] }), /Real Madrid/);
  }
});

test('training exercises and historic replays stay independent of live club matches', () => {
  const clubs = new Match();
  const drill = new Match({ scenario: 'flank' });
  const legacy = new Match({ fixture: 'lab' });
  for (const m of [drill, legacy]) {
    assert.deepEqual(m.teamNames, ['Northbridge', 'Eastport']);
    assert.equal(m.players[1].last, 'Hart');
    assert.equal(m.teams[0].attack, '4-3-3');
    assert.deepEqual(new Match(m.configuration()).teamNames, m.teamNames);
  }
  assert.equal(clubs.players[1].last, 'Valverde');
  assert.equal(clubs.teams[0].attack, '4-2-3-1');
});
