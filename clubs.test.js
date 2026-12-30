'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Clubs = require('./squads.js');
const PitchClubs = require('./clubs.js');
const { Match, Tactics } = require('./engine.js');

const dataDir = path.join(__dirname, 'data');
const index = JSON.parse(fs.readFileSync(path.join(dataDir, 'clubs.json'), 'utf8'));
const allClubs = index.leagues.flatMap((league) => league.clubs.map((club) => ({ ...club, league: league.id })));
const POSITIONS = new Set(['GK', 'LB', 'RB', 'CB', 'LWB', 'RWB', 'DM', 'CM', 'LM', 'RM', 'AM', 'LW', 'RW', 'ST']);
const RATINGS = [
  'vision',
  'decisions',
  'passing',
  'pace',
  'finishing',
  'endurance',
  'dribbling',
  'technique',
  'firstTouch',
  'composure',
  'offTheBall',
  'acceleration',
  'crossing',
  'heading',
  'jumpingReach',
  'positioning',
  'anticipation',
  'marking',
  'tackling',
  'agility',
  'strength',
  'aggression',
  'teamwork',
  'concentration',
  'bravery',
  'workRate',
  'balance',
  'reflexes',
  'handling',
  'reach',
  'oneOnOnes',
];

function readSquad(id) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, 'squads', id + '.json'), 'utf8'));
}

function fakeFetch(url) {
  const relative = String(url).replace(/^data\//, '');
  const file = path.join(dataDir, relative);
  if (!fs.existsSync(file))
    return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
  return Promise.resolve({ ok: true, json: async () => JSON.parse(fs.readFileSync(file, 'utf8')) });
}

test('the club index keeps only the four requested men top divisions', () => {
  assert.equal(index.schema, 'pitchlab-clubs/v1');
  assert.equal(index.count, 76);
  assert.deepEqual(
    Object.fromEntries(index.leagues.map((league) => [league.name, league.clubs.length])),
    { 'Premier League': 20, 'La Liga': 20, 'Ligue 1': 18, Bundesliga: 18 },
  );
  assert.equal(new Set(allClubs.map((club) => club.id)).size, 76);
  assert.deepEqual(
    allClubs
      .filter((club) => club.curated)
      .map((club) => [club.id, club.name, club.league])
      .sort((a, b) => a[0] - b[0]),
    [
      [1708, 'Barcelona', 'la-liga'],
      [1734, 'Real Madrid', 'la-liga'],
    ],
  );
  assert.ok(!allClubs.some((club) => club.id >= 2000000000), 'women/youth clubs are excluded');
  assert.equal(JSON.stringify(index).includes('Sports Interactive'), false);
  assert.equal(JSON.stringify(index).includes('C:\\\\Users'), false);
});

test('every generated squad has valid player profiles and a default XI', () => {
  let players = 0;
  for (const club of allClubs) {
    if (club.curated) {
      assert.equal(fs.existsSync(path.join(dataDir, 'squads', club.id + '.json')), false);
      continue;
    }
    const squad = readSquad(club.id);
    assert.equal(squad.schema, 'pitchlab-squad/v1', club.name);
    assert.equal(squad.id, club.id, club.name);
    assert.equal(squad.name, club.name, club.name);
    assert.equal(squad.league, club.league, club.name);
    assert.ok(squad.players.length >= 11, club.name);
    assert.equal(new Set(squad.players.map((p) => p.playerId)).size, squad.players.length, club.name);
    assert.equal(squad.players[0].positions.includes('GK'), true, club.name + ' keeper in slot 1');
    assert.equal(
      squad.players.slice(0, 11).filter((p) => p.positions.includes('GK')).length,
      1,
      club.name + ' default XI has one keeper',
    );
    for (const player of squad.players) {
      players++;
      assert.ok(Number.isInteger(player.playerId), club.name);
      assert.ok(player.name && player.last && player.trait, player.name);
      assert.ok(Tactics.TRAITS.includes(player.trait), player.name + ' trait');
      assert.ok(player.positions.length > 0, player.name);
      assert.ok(player.positions.every((pos) => POSITIONS.has(pos)), player.name + ' positions');
      assert.ok(['Left', 'Right', 'Either'].includes(player.foot), player.name + ' foot');
      assert.ok(Number.isInteger(player.weakFoot) && player.weakFoot >= 1 && player.weakFoot <= 20);
      for (const key of ['control', 'defending', ...RATINGS])
        assert.ok(
          Number.isInteger(player[key]) && player[key] >= 1 && player[key] <= 20,
          player.name + ' ' + key + '=' + player[key],
        );
    }
    assert.ok(!JSON.stringify(squad).includes('C:\\\\Users'));
  }
  assert.ok(players > 5000);
});

test('a chosen club pair replaces the active squads and builds a playable club match', async () => {
  try {
    await PitchClubs.useTeams([602, 914], { fetch: fakeFetch });
    assert.deepEqual(Clubs.teamIds, [602, 914]);
    assert.deepEqual(Clubs.names, ['Arsenal', 'Bayern München']);
    const arsenal = readSquad(602);
    const bayern = readSquad(914);
    assert.equal(Clubs.squads[0].length, arsenal.players.length);
    assert.equal(Clubs.squads[1].length, bayern.players.length);

    const match = new Match({ minutes: 2, seed: 2071, analytics: false });
    assert.deepEqual(match.teamNames, ['Arsenal', 'Bayern München']);
    assert.deepEqual(match.clubIds, [602, 914]);
    assert.deepEqual(match.configuration().clubs, [602, 914]);
    assert.equal(match.players[0].last, arsenal.players[0].last);
    assert.equal(match.players[0].reflexes, arsenal.players[0].reflexes);
    assert.equal(match.players[11].last, bayern.players[0].last);
    assert.equal(match.players[11].handling, bayern.players[0].handling);
    assert.equal(match.role(match.players[0], true), Clubs.roles[0][0]);
    assert.equal(match.role(match.players[1], true), Clubs.roles[0][1]);
    match.advance(30);
    assert.ok(match.players.every((p) => Number.isFinite(p.x + p.y + p.target.x + p.target.y)));
    assert.deepEqual(new Match(match.configuration()).configuration().clubs, [602, 914]);

    await PitchClubs.useTeams([1734, 1708], { fetch: fakeFetch });
    assert.deepEqual(Clubs.teamIds, [1734, 1708]);
    assert.deepEqual(Clubs.names, ['Real Madrid', 'Barcelona']);
    const restored = new Match({ minutes: 1, seed: 2071, analytics: false });
    assert.equal(restored.players[0].last, 'Courtois');
    assert.equal(restored.players[8].last, 'Mbappé');
    assert.deepEqual(restored.clubIds, [1734, 1708]);
    assert.deepEqual(restored.configuration().clubs, [1734, 1708]);
  } finally {
    Clubs.setTeams([PitchClubs.curatedTeam(1734), PitchClubs.curatedTeam(1708)]);
  }
});

test('the club loader rejects invalid selections and restores cleanly after an error', async () => {
  await assert.rejects(() => PitchClubs.useTeams([602, 602], { fetch: fakeFetch }), /two different/);
  await assert.rejects(() => PitchClubs.useTeams([602, 999999], { fetch: fakeFetch }), /Could not load/);
  assert.deepEqual(Clubs.teamIds, [1734, 1708]);
  assert.deepEqual(Clubs.names, ['Real Madrid', 'Barcelona']);
});

test('the curated 2026 Real Madrid and Barcelona squads remain intact after switching', async () => {
  try {
    await PitchClubs.useTeams([676, 868], { fetch: fakeFetch });
    const curated = PitchClubs.curatedTeam(1734);
    assert.equal(curated.squad[0].last, 'Courtois');
    assert.equal(curated.squad[8].last, 'Mbappé');
    assert.equal(curated.squad[10].last, 'Diomande');
    assert.equal(PitchClubs.curatedTeam(1708).squad[0].last, 'Joan García');
  } finally {
    Clubs.setTeams([PitchClubs.curatedTeam(1734), PitchClubs.curatedTeam(1708)]);
  }
});
