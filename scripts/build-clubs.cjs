'use strict';
/*
 * Build the browser-ready club index and squad files from the FM Web player database.
 *
 * Usage:
 *   node scripts/build-clubs.cjs --source "D:/Project/FM Web/public/data/players.json"
 *
 * The source data is derived from a local FM26 save. Only the four requested men's
 * top divisions are kept and no file paths or save metadata are copied to data/.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceArgIndex = process.argv.indexOf('--source');
const sourcePath =
  (sourceArgIndex >= 0 && process.argv[sourceArgIndex + 1]) ||
  process.env.FM_PLAYERS ||
  'D:/Project/FM Web/public/data/players.json';

const LEAGUES = [
  {
    id: 'premier-league',
    name: 'Premier League',
    clubs: [
      [600, 'AFC Bournemouth'],
      [602, 'Arsenal'],
      [603, 'Aston Villa'],
      [617, 'Brentford'],
      [618, 'Brighton & Hove Albion'],
      [622, 'Burnley'],
      [630, 'Chelsea'],
      [642, 'Crystal Palace'],
      [649, 'Everton'],
      [654, 'Fulham'],
      [671, 'Leeds United'],
      [676, 'Liverpool'],
      [679, 'Manchester City'],
      [680, 'Manchester United'],
      [688, 'Newcastle United'],
      [692, 'Nottingham Forest'],
      [722, 'Sunderland'],
      [728, 'Tottenham Hotspur'],
      [735, 'West Ham United'],
      [740, 'Wolverhampton Wanderers'],
    ],
  },
  {
    id: 'la-liga',
    name: 'La Liga',
    clubs: [
      [1688, 'Alavés'],
      [1664, 'Athletic Club'],
      [1686, 'Atlético Madrid'],
      [1708, 'Barcelona'],
      [1724, 'Celta Vigo'],
      [1707, 'Elche'],
      [1725, 'Espanyol'],
      [1710, 'Getafe'],
      [814087, 'Girona'],
      [1717, 'Levante'],
      [1726, 'Mallorca'],
      [1685, 'Osasuna'],
      [1729, 'Rayo Vallecano'],
      [1734, 'Real Madrid'],
      [1730, 'Real Betis'],
      [1741, 'Real Oviedo'],
      [1742, 'Real Sociedad'],
      [1754, 'Sevilla'],
      [1773, 'Valencia'],
      [1777, 'Villarreal'],
    ],
  },
  {
    id: 'ligue-1',
    name: 'Ligue 1',
    clubs: [
      [823, 'AJ Auxerre'],
      [875, 'Angers SCO'],
      [856, 'Le Havre AC'],
      [844, 'FC Metz'],
      [846, 'FC Nantes'],
      [2005, 'FC Lorient'],
      [858, 'LOSC Lille'],
      [868, 'Paris Saint-Germain'],
      [867, 'Paris FC'],
      [865, 'Olympique Lyonnais'],
      [866, 'Olympique de Marseille'],
      [826, 'AS Monaco'],
      [862, 'OGC Nice'],
      [871, 'RC Lens'],
      [872, 'RC Strasbourg Alsace'],
      [882, 'Stade Rennais FC'],
      [2061, 'Stade Brestois 29'],
      [886, 'Toulouse FC'],
    ],
  },
  {
    id: 'bundesliga',
    name: 'Bundesliga',
    clubs: [
      [917, '1. FSV Mainz 05'],
      [121182, '1. FC Union Berlin'],
      [916, '1. FC Köln'],
      [880294, '1. FC Heidenheim 1846'],
      [901, 'Bayer 04 Leverkusen'],
      [906, 'Borussia Dortmund'],
      [908, 'Borussia Mönchengladbach'],
      [914, 'Bayern München'],
      [912, 'Eintracht Frankfurt'],
      [2238, 'FC Augsburg'],
      [946, 'FC St. Pauli'],
      [947, 'Hamburger SV'],
      [91013387, 'RB Leipzig'],
      [944, 'Sport-Club Freiburg'],
      [948, 'SV Werder Bremen'],
      [879225, 'TSG 1899 Hoffenheim'],
      [960, 'VfB Stuttgart'],
      [961, 'VfL Wolfsburg'],
    ],
  },
];

// Curated 2026 squads already shipped in squads.js. Keep them as the source of truth.
const CURATED_IDS = new Set([1734, 1708]);

const FIELD_INDEX = {
  vision: 'Vision',
  decisions: 'Decisions',
  passing: 'Passing',
  pace: 'Pace',
  finishing: 'Finishing',
  endurance: 'Stamina',
  dribbling: 'Dribbling',
  technique: 'Technique',
  firstTouch: 'First Touch',
  composure: 'Composure',
  offTheBall: 'Off The Ball',
  acceleration: 'Acceleration',
  crossing: 'Crossing',
  heading: 'Heading',
  jumpingReach: 'Jumping Reach',
  positioning: 'Positioning',
  anticipation: 'Anticipation',
  marking: 'Marking',
  tackling: 'Tackling',
  agility: 'Agility',
  strength: 'Strength',
  aggression: 'Aggression',
  teamwork: 'Teamwork',
  concentration: 'Concentration',
  bravery: 'Bravery',
  workRate: 'Work Rate',
  balance: 'Balance',
  reflexes: 'Reflexes',
  handling: 'Handling',
  reach: 'Aerial Reach',
  oneOnOnes: 'One On Ones',
};

const POSITIONS = {
  GK: 'GK',
  DL: 'LB',
  DC: 'CB',
  DR: 'RB',
  WBL: 'LWB',
  WBR: 'RWB',
  DMC: 'DM',
  ML: 'LM',
  MC: 'CM',
  MR: 'RM',
  AML: 'LW',
  AMC: 'AM',
  AMR: 'RW',
  ST: 'ST',
};

// Shirt order for the default 4-2-3-1 shape in game (see FORMATIONS in engine.js).
const XI_SLOTS = [
  ['GK', { GK: 100 }],
  ['RB', { RB: 75, RWB: 65, CB: 20, RM: 15 }],
  ['LB', { LB: 75, LWB: 65, CB: 20, LM: 15 }],
  ['CB', { CB: 80, DM: 25, RB: 12, LB: 12 }],
  ['CB', { CB: 80, DM: 25, RB: 12, LB: 12 }],
  ['DM', { DM: 80, CM: 45, CB: 12 }],
  ['RM', { RM: 70, RW: 72, AM: 25, RB: 12, CM: 12 }],
  ['DM', { DM: 80, CM: 45, CB: 12 }],
  ['ST', { ST: 85, LW: 28, RW: 28, AM: 20 }],
  ['AM', { AM: 80, CM: 35, LW: 25, RW: 25, ST: 15 }],
  ['LM', { LM: 70, LW: 72, AM: 25, LB: 12, CM: 12 }],
];

function fail(message) {
  console.error('build-clubs: ' + message);
  process.exit(1);
}

if (!fs.existsSync(sourcePath)) fail('source database not found: ' + sourcePath);
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
if (!Array.isArray(source.attributes) || !Array.isArray(source.players))
  fail('unexpected player database format');

const attrIndex = Object.fromEntries(source.attributes.map((name, i) => [name, i]));
for (const name of Object.values(FIELD_INDEX))
  if (!(name in attrIndex)) fail('missing source attribute: ' + name);

const leagues = LEAGUES.map((league) => ({
  id: league.id,
  name: league.name,
  clubs: league.clubs
    .map(([id, name]) => ({ id, name, curated: CURATED_IDS.has(id) }))
    .sort((a, b) => a.name.localeCompare(b.name)),
}));
const allowed = new Map();
for (const league of leagues)
  for (const club of league.clubs) {
    if (allowed.has(club.id)) fail('duplicate club id ' + club.id);
    allowed.set(club.id, { ...club, league: league.id });
  }

const squadsByClub = new Map();
for (const player of source.players) {
  if (!allowed.has(player.clubId)) continue;
  let list = squadsByClub.get(player.clubId);
  if (!list) squadsByClub.set(player.clubId, (list = []));
  list.push(player);
}

function profile(row) {
  const values = row.attrs.trim().split(/\s+/).map(Number);
  if (values.length !== source.attributes.length || values.some((v) => !Number.isInteger(v) || v < 1 || v > 20))
    fail('invalid attributes for ' + row.name + ' (' + row.id + ')');
  if (!Array.isArray(row.pos) || !row.pos.length) fail('missing positions for ' + row.name);
  const positions = [...new Set(row.pos.map((p) => POSITIONS[p]).filter(Boolean))];
  if (!positions.length || positions.length !== row.pos.length)
    fail('unmapped position for ' + row.name + ': ' + row.pos.join(','));
  const ratings = {};
  for (const [key, name] of Object.entries(FIELD_INDEX)) ratings[key] = values[attrIndex[name]];
  const left = row.foot?.[0] ?? 10;
  const right = row.foot?.[1] ?? 10;
  const keeper = positions.includes('GK');
  const name = String(row.name || '').trim();
  const parts = name.split(/\s+/).filter(Boolean);
  return {
    playerId: row.id,
    name,
    last: parts.at(-1) || name,
    trait: 'None',
    positions,
    foot: right === left ? 'Either' : right > left ? 'Right' : 'Left',
    weakFoot: Math.min(left, right),
    control: keeper ? ratings.firstTouch : Math.round((ratings.firstTouch + ratings.dribbling) / 2),
    defending: Math.round((ratings.marking + ratings.tackling + ratings.positioning) / 3),
    ...ratings,
  };
}

function pickXI(entries) {
  const remaining = entries.slice();
  const xi = [];
  for (const [pos, bonuses] of XI_SLOTS) {
    if (!remaining.length) fail('not enough players to fill ' + pos);
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const { row, player } = remaining[i];
      if (pos === 'GK' && !player.positions.includes('GK')) continue;
      let bonus = 0;
      player.positions.forEach((p, index) => {
        if (!bonuses[p]) return;
        // The source lists a player's strongest positions first.
        bonus = Math.max(bonus, bonuses[p] - index * 10 - (index === 0 ? -18 : 0));
      });
      // Players with no affinity can still fill a slot at their ability if depth is thin.
      const score = Number.isFinite(row.ca) ? row.ca : Number.isFinite(row.pa) ? row.pa * 0.6 : 100;
      const total = score + bonus;
      if (total > bestScore) {
        best = i;
        bestScore = total;
      }
    }
    if (best < 0) fail('no suited player found for ' + pos);
    xi.push(remaining.splice(best, 1)[0]);
  }
  const bench = remaining.sort((a, b) => {
    const aca = Number.isFinite(a.row.ca) ? a.row.ca : -1;
    const bca = Number.isFinite(b.row.ca) ? b.row.ca : -1;
    return bca - aca || a.player.name.localeCompare(b.player.name) || a.player.playerId - b.player.playerId;
  });
  return [...xi, ...bench];
}

const dataDir = path.join(root, 'data');
const squadsDir = path.join(dataDir, 'squads');
fs.rmSync(squadsDir, { recursive: true, force: true });
fs.mkdirSync(squadsDir, { recursive: true });

const counts = {};
for (const league of leagues) {
  counts[league.id] = league.clubs.length;
  for (const club of league.clubs) {
    const rows = squadsByClub.get(club.id) || [];
    if (club.curated) continue;
    const ids = new Set();
    for (const row of rows) {
      if (ids.has(row.id)) fail('duplicate player id ' + row.id + ' in club ' + club.name);
      ids.add(row.id);
    }
    const entries = rows.map((row) => ({ row, player: profile(row) }));
    if (entries.length < 11) fail(club.name + ' has fewer than 11 players');
    if (!entries.some((e) => e.player.positions.includes('GK'))) fail(club.name + ' has no goalkeeper');
    const ordered = pickXI(entries).map((e) => e.player);
    const payload = {
      schema: 'pitchlab-squad/v1',
      id: club.id,
      name: club.name,
      league: league.id,
      players: ordered,
    };
    fs.writeFileSync(path.join(squadsDir, club.id + '.json'), JSON.stringify(payload) + '\n');
  }
}

const index = {
  schema: 'pitchlab-clubs/v1',
  source: 'Curated 2026 top-division squads from a local FM26 save',
  leagues,
  count: allowed.size,
};
fs.writeFileSync(path.join(dataDir, 'clubs.json'), JSON.stringify(index, null, 2) + '\n');

console.log(
  JSON.stringify(
    {
      clubs: allowed.size,
      generated: allowed.size - CURATED_IDS.size,
      counts,
      leagues: leagues.length,
    },
    null,
    2,
  ),
);
