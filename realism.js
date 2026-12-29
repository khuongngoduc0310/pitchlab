'use strict';
// Full matches using the exact browser engine. No playback shortcuts or simulated totals.
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { availableParallelism } = require('node:os');
const { writeFileSync } = require('node:fs');
const { Match, defaults } = require('./engine.js');

const variants = {
  patient: {
    finalThird: 'Work into box',
    directness: 'Shorter',
    tempo: 'Lower',
    regain: 'Secure possession',
  },
  direct: {
    finalThird: 'Shoot on sight',
    directness: 'More direct',
    tempo: 'Higher',
    regain: 'Counterattack',
  },
  high: { engagement: 'High press', press: 88, transition: 'Counterpress', line: 76 },
  low: { engagement: 'Low block', press: 20, transition: 'Regroup', line: 25 },
};
function play({ seed, mode, familiarity }) {
  const team = variants[mode];
  const teams =
    mode === 'swapped' || mode === 'natural'
      ? [defaults(1, 'lab'), defaults(0, 'lab')]
      : mode === 'routines'
        ? [
            {
              corners: 'Far post',
              cornerTaker: 7,
              aerialTarget: 5,
              freeKicks: 'Cross',
              cornerDefence: 'Zonal',
            },
            { corners: 'Short', freeKicks: 'Short', cornerDefence: 'Man-to-man' },
          ]
        : team && [team, team];
  if (mode === 'natural') {
    familiarity = new Match({ fixture: 'lab', analytics: false }).configuration().familiarity;
    for (const ratings of familiarity) for (const pos of Object.keys(ratings)) ratings[pos] = 20;
  }
  const specialists =
    mode === 'specialists'
      ? {
          attacking: {
            1: { roles: { RB: 'Full-back' }, runs: 'Hold position' },
            7: { roles: { CM: 'Mezzala' } },
            8: { roles: { ST: 'Target forward' } },
          },
          defending: { 17: { roles: { RM: 'Wide outlet' } }, 19: { roles: { ST: 'Central outlet' } } },
          teams: [{}, { regain: 'Counterattack' }],
        }
      : mode === 'plans'
        ? {
            teams: [
              { attack: '3-4-3', defend: '4-1-4-1' },
              { attack: '4-2-3-1', defend: '4-4-2' },
            ],
            attacking: {
              0: { roles: { GK: 'Safety-first keeper' } },
              1: { roles: { RWB: 'Playmaking wing-back' } },
              2: { roles: { LWB: 'Advanced wing-back' } },
              3: { roles: { CB: 'Stepping centre-back' } },
              6: { roles: { RW: 'Wide forward' } },
              7: { roles: { CM: 'Box-to-box playmaker' } },
              8: { roles: { ST: 'Poacher' } },
              9: { roles: { CM: 'Holding midfielder' } },
              19: { roles: { ST: 'Centre forward' } },
              20: { roles: { AM: 'Free playmaker' } },
            },
            defending: {
              0: { roles: { GK: 'Line keeper' } },
              6: { roles: { RM: 'Inside outlet' } },
              19: { roles: { ST: 'Splitting outlet' } },
              20: { roles: { ST: 'Screening forward' } },
            },
            layouts: [{ defend: { '4-1-4-1': [1, 2, 3, 4, 6, 5, 7, 8, 9, 10, 11] } }],
          }
        : {};
  const m = new Match({ fixture: 'lab', seed, minutes: 90, teams, familiarity, ...specialists });
  const stronger = mode === 'homeStrong' ? 0 : mode === 'awayStrong' ? 1 : null;
  if (stronger != null) {
    for (const p of m.squads[stronger])
      for (const key of [
        'passing',
        'vision',
        'decisions',
        'pace',
        'finishing',
        'control',
        'defending',
        'anticipation',
        'tackling',
        'positioning',
        'reflexes',
        'handling',
        'reach',
        'oneOnOnes',
      ])
        if (key in p) p[key] = Math.min(20, p[key] + 3);
  }
  let phase = null;
  const followUps = [];
  while (!m.ended) {
    const before = m.shotLog.length,
      restarts = m.restartLog.length;
    m.step();
    if (m.restartLog.length !== restarts) phase = m.restartLog[restarts];
    if (phase && (m.side !== phase.side || m.t - phase.t > 10)) phase = null;
    if (phase && m.shotLog.length !== before && m.shotLog[before].side === phase.side)
      followUps.push({ phase, shot: m.shotLog[before] });
    if (m.stop) phase = null;
  }
  const [a, b] = m.stats;
  const sum = (k) => a[k] + b[k];
  const shotLog = m.shotLog;
  const tally = (f) => shotLog.filter(f).length;
  const outlets = m.analytics.passes.filter((p) => p.outlet);
  const layoffs = m.analytics.passes.filter((p) => p.type === 'Headed layoff');
  const reached = (p) => p.outcome === 'Complete' && p.receiver === p.to;
  const awarded = m.foulLog.filter((f) => f.advantage !== 'Played');
  const secondYellow = m.foulLog.filter((f) => f.card === 'Second yellow').length;
  const direct = m.restartLog.filter((r) => r.routine === 'Shoot');
  const calls = m.claimLog.filter((r) => r.action !== 'Stay');
  const fromCorners = followUps.filter((r) => r.phase.name === 'Corner');
  if (
    m.abandoned ||
    m.advantage ||
    m.pendingCards.length ||
    m.foulLog.length !== sum('fouls') ||
    m.foulLog.some((f) => f.card && f.shownAt == null) ||
    sum('yellows') !== m.foulLog.filter((f) => f.card === 'Yellow').length + secondYellow ||
    sum('reds') !== m.foulLog.filter((f) => f.card === 'Red').length + secondYellow ||
    sum('reds') !== 22 - m.active.length ||
    awarded.length !== sum('freeKicks') + sum('penalties') ||
    sum('advantages') !== m.foulLog.length - awarded.length ||
    m.restartLog.some((r) => !r.shot && r.outcome === 'In flight') ||
    m.t < 5400 ||
    !Number.isFinite(m.t) ||
    shotLog.length !== sum('shots') ||
    shotLog.some((q) => !Number.isFinite(q.xG) || q.result === 'in flight') ||
    m.stats.some(
      (s, i) =>
        s.shots < s.onTarget ||
        s.passes < s.completed ||
        s.onTarget !== m.stats[1 - i].saves + tally((q) => q.side === i && q.result === 'goal'),
    ) ||
    m.players.some((p) => !Number.isFinite(p.x + p.y + p.metres + p.energy + p.facing)) ||
    a.aerials !== b.aerials ||
    sum('aerialWins') !== a.aerials ||
    a.aerials !== m.airLog.filter((r) => r.contested).length ||
    sum('headedShots') !== tally((q) => q.header) ||
    sum('claims') !== m.airLog.filter((r) => r.outcome === 'Keeper claim').length ||
    sum('punches') !== m.airLog.filter((r) => r.outcome === 'Punch clear').length ||
    sum('clearances') !== m.airLog.filter((r) => r.outcome === 'Headed clearance').length ||
    m.claimLog.some((r) => r.outcome === 'In flight' || !Number.isFinite(r.at.x + r.at.y)) ||
    shotLog.some(
      (r) =>
        !Number.isFinite(r.speed) ||
        r.speed <= 0 ||
        r.header !== !!r.contact ||
        (r.contact && !(r.contact.quality > 0 && r.contact.quality <= 1)),
    ) ||
    sum('layoffs') !== layoffs.length ||
    sum('outletPasses') !== outlets.length ||
    m.stats.some((s) => s.released > s.rotations) ||
    sum('secondBalls') !== m.airLog.filter((r) => r.second != null).length ||
    sum('completed') !== m.analytics.passes.filter((p) => p.outcome === 'Complete').length ||
    sum('passes') !== m.analytics.passes.length
  )
    throw Error('Accounting or motion invariant failed for ' + mode + ' seed ' + seed);
  const row = {
    seed,
    mode,
    home: a.goals,
    away: b.goals,
    goals: sum('goals'),
    shots: sum('shots'),
    target: sum('onTarget'),
    xG: sum('xG'),
    outside: tally((q) => q.outside),
    longGoals: tally((q) => q.outside && q.result === 'goal'),
    otherGoals: sum('goals') - tally((q) => q.result === 'goal'),
    homeShots: a.shots,
    awayShots: b.shots,
    homePasses: a.passes,
    awayPasses: b.passes,
    homeCompleted: a.completed,
    awayCompleted: b.completed,
    close: tally((q) => q.range < 10),
    blocked: sum('blocks'),
    over: tally((q) => q.result === 'over'),
    saves: sum('saves'),
    parries: sum('parries'),
    woodwork: sum('woodwork'),
    corners: sum('corners'),
    throws: sum('throws'),
    fouls: sum('fouls'),
    yellows: sum('yellows'),
    reds: sum('reds'),
    secondYellow,
    advantages: sum('advantages'),
    calledBack: m.foulLog.filter((f) => f.advantage === 'Called back').length,
    freeKicks: sum('freeKicks'),
    direct: direct.length,
    directGoals: direct.filter((r) => r.shot.result === 'goal').length,
    takenCorners: m.restartLog.filter((r) => r.name === 'Corner').length,
    keptCorners: m.restartLog.filter((r) => r.name === 'Corner' && r.outcome === 'Retained').length,
    pens: tally((q) => q.penalty),
    passes: sum('passes'),
    pct: (100 * sum('completed')) / sum('passes'),
    length: sum('passMetres') / sum('passes'),
    crosses: sum('crosses'),
    aerialDuels: a.aerials,
    headers: sum('headers'),
    headedShots: sum('headedShots'),
    headedGoals: tally((q) => q.header && q.result === 'goal'),
    layoffs: sum('layoffs'),
    layoffsReached: layoffs.filter(reached).length,
    secondBalls: sum('secondBalls'),
    secondBallsRetained: m.airLog.filter(
      (r) => r.second != null && m.players[r.second].s === m.players[r.from].s,
    ).length,
    claims: sum('claims'),
    punches: sum('punches'),
    clearances: sum('clearances'),
    keeperDecisions: m.claimLog.length,
    comesForBall: calls.length,
    keeperFirst: calls.filter((r) => r.id === r.winner).length,
    plannedPunches: calls.filter((r) => r.action === 'Punch').length,
    beatenToHeader: calls.filter((r) => r.outcome === 'Headed shot').length,
    headedXG: shotLog.filter((s) => s.header).reduce((t, s) => t + s.xG, 0),
    underPressure: tally((q) => q.header && q.contact.pressure > 0),
    lowQuality: tally((q) => q.xG < 0.04),
    followUpShots: followUps.length,
    followUpGoals: followUps.filter((r) => r.shot.result === 'goal').length,
    cornerShots: fromCorners.length,
    cornerGoals: fromCorners.filter((r) => r.shot.result === 'goal').length,
    rotations: sum('rotations'),
    released: sum('released'),
    outletPasses: sum('outletPasses'),
    outletsReached: outlets.filter(reached).length,
    interceptions: sum('intercepts'),
    tackles: sum('tackles'),
    attempts: sum('attempts'),
    holds: sum('holds'),
    regains: sum('regains'),
    highWins: sum('highWins'),
    fastShots: tally((q) => q.quick),
    live: sum('possession') / 60,
    added: (m.t - 5400) / 60,
    km: m.players.reduce((v, p) => v + (p.n === 1 ? 0 : p.metres), 0) / 20000,
  };
  for (const k of Object.keys(row)) if (typeof row[k] === 'number') row[k] = +row[k].toFixed(4);
  return row;
}
function mean(rows) {
  const data = {};
  for (const k of Object.keys(rows[0]))
    if (typeof rows[0][k] === 'number' && k !== 'seed')
      data[k] = +(rows.reduce((n, r) => n + r[k], 0) / rows.length).toFixed(2);
  return data;
}
async function benchmark() {
  const full = process.argv[2] === 'study';
  const swapped = process.argv[2] === 'swap';
  const roles = process.argv[2] === 'roles';
  const finishing = process.argv[2] === 'finishing';
  const pieces = finishing || process.argv[2] === 'pieces';
  const planning = pieces || process.argv[2] === 'planning';
  const execution = planning || process.argv[2] === 'execution';
  const count = full ? 200 : swapped ? 50 : roles || execution ? 36 : Number(process.argv[2] ?? 12);
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('Expected a positive match count or study');
  const jobs = [];
  for (let i = 0; i < count; i++)
    jobs.push(
      swapped
        ? { seed: 2083 + i, mode: 'swapped' }
        : { seed: 2071 + i, mode: i < 12 ? 'baseline' : 'unseen' },
    );
  if (roles || execution)
    for (let i = 0; i < 12; i++) {
      jobs.push({ seed: 2083 + i, mode: 'swapped' }, { seed: 7601 + i, mode: 'fresh' });
    }
  if (execution) for (let i = 0; i < 12; i++) jobs.push({ seed: 2071 + i, mode: 'specialists' });
  if (planning) for (let i = 0; i < 12; i++) jobs.push({ seed: 2071 + i, mode: 'plans' });
  if (pieces)
    for (let i = 0; i < 12; i++)
      jobs.push({ seed: 2071 + i, mode: 'routines' }, { seed: 2083 + i, mode: 'natural' });
  if (full)
    for (let i = 0; i < 50; i++)
      for (const mode of [...Object.keys(variants), 'homeStrong', 'awayStrong'])
        jobs.push({ seed: 5000 + i, mode });
  if (finishing) for (let i = 0; i < 48; i++) jobs.push({ seed: 9101 + i, mode: 'holdout' });
  const result = await runMatches(jobs, swapped ? 3 : pieces ? 5 : 8);
  const groups = Object.groupBy(result, (row) => row.mode);
  const summary = Object.fromEntries(Object.entries(groups).map(([k, rows]) => [k, mean(rows)]));
  console.log(JSON.stringify({ match: result[0], summary }));
  if (process.argv[3])
    writeFileSync(process.argv[3], JSON.stringify({ summary, matches: result }, null, 2) + '\n');
}
async function runMatches(jobs, limit = 8) {
  const size = Math.min(jobs.length, Math.max(1, Math.min(limit, availableParallelism() - 2)));
  const result = [];
  let done = 0;
  await Promise.all(
    Array.from(
      { length: size },
      (_, i) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(__filename, { workerData: jobs.filter((_, j) => j % size === i) });
          worker.on('message', (row) => {
            result.push(row);
            if (++done % 50 === 0) console.error(done + ' / ' + jobs.length);
          });
          worker.on('error', reject);
          worker.on('exit', (code) =>
            code === 0 ? resolve() : reject(new Error('Worker exited with code ' + code)),
          );
        }),
    ),
  );
  return result.sort((a, b) => a.seed - b.seed || a.mode.localeCompare(b.mode, 'en'));
}
if (!isMainThread) for (const job of workerData) parentPort.postMessage(play(job));
else if (require.main === module)
  benchmark().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { play, mean, runMatches };
