'use strict';

// Observe the simulation without consuming its random streams or changing its decisions.
const { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');
const path = require('node:path');

function simulate(root, seed, minutes) {
  const { Match, STEP } = require(path.join(root, 'engine.js'));
  const m = new Match({ seed, minutes, analytics: false });
  const v = {
    liveTicks: 0,
    playerTicks: 0,
    distance: 0,
    speedSum: 0,
    peakSpeed: 0,
    sprintTicks: 0,
    mismatchBall: 0,
    mismatchOffBall: 0,
    motionModeTicks: {},
    passes: 0,
    completed: 0,
    normalPasses: 0,
    normalPassQuick: 0,
    normalPassSameTick: 0,
    runningPasses: 0,
    launchesPass: 0,
    launchesShot: 0,
    runningShots: 0,
    passWaitSeconds: 0,
    shotWaitSeconds: 0,
    lowReceipts: 0,
    lowSnaps: 0,
    lowSnapMetres: 0,
    heavyTouches: 0,
    intercepted: 0,
    deflections: 0,
    offsides: 0,
    headers: 0,
    headedShots: 0,
    shots: 0,
    goals: 0,
    xG: 0,
    headedXG: 0,
    headedGoals: 0,
    outsideShots: 0,
    outsideGoals: 0,
    outsideXG: 0,
    saves: 0,
    normalShots: 0,
    movingFootShots: 0,
    movingNormalPasses: 0,
    decisionAngle: 0,
    releaseAngle: 0,
    shotSetup: 0,
    passSetup: 0,
    pressedPasses: 0,
    pressedCompleted: 0,
    pressedIntercepted: 0,
    settledReceipts: 0,
    pressedReceipts: 0,
    fastReceipts: 0,
    fastPressedReceipts: 0,
    settledLosses: 0,
    pressedLosses: 0,
    fastLosses: 0,
    fastPressedLosses: 0,
    dribbleSpills: 0,
    loosePickups: 0,
    pickupSnaps: 0,
    delayedSnapReceipts: 0,
    delayedSnaps: 0,
    delayedSnapMetres: 0,
  };
  // Flat counters keep totals and per-match aggregation compatible with older reports.
  const contactGroups = ['groundFriendly', 'groundRival', 'cushion'];
  const outcomes = ['clean', 'stretched', 'heavy', 'deflected'];
  for (const group of contactGroups) {
    for (const key of [
      'Attempts',
      'Delay',
      'Pressed',
      'PressureSeconds',
      'PlayerSpeed',
      'BallSpeed',
      ...outcomes,
    ])
      v[group + key] = 0;
  }
  const pressed = (p) => m.onField[1 - p.s].some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 9);
  const pressuredFlights = new WeakSet();
  if (typeof m.resolveTouch === 'function') {
    const resolveTouch = m.resolveTouch;
    m.resolveTouch = function (p, f, context, ...args) {
      const group =
        context === 'cushion'
          ? 'cushion'
          : context === 'ground'
            ? (this.players[f?.from]?.s ?? this.side) === p.s
              ? 'groundFriendly'
              : 'groundRival'
            : null;
      const pressure = group && pressed(p);
      const playerSpeed = Math.hypot(p.vx, p.vy);
      const ballSpeed = Math.hypot(this.ball.vx, this.ball.vy);
      const result = resolveTouch.call(this, p, f, context, ...args);
      if (group && outcomes.includes(result?.outcome)) {
        v[group + 'Attempts']++;
        v[group + result.outcome]++;
        v[group + 'Delay'] += Number.isFinite(result.delay) ? result.delay : 0;
        v[group + 'Pressed'] += +pressure;
        if (pressure && Number.isFinite(result.delay)) v[group + 'PressureSeconds'] += result.delay;
        v[group + 'PlayerSpeed'] += playerSpeed;
        v[group + 'BallSpeed'] += ballSpeed;
      }
      return result;
    };
  }
  // Arm after receive returns so the immediate touch is excluded. Count at most
  // one later jump for each controlled pass, even if subsequent syncs jump.
  let recentReceipt = null;
  const syncBall = m.syncBall;
  m.syncBall = function (...args) {
    const watch =
      recentReceipt && this.ball.owner === recentReceipt.id && this.t - recentReceipt.at <= 0.4 + 1e-8;
    const x = this.ball.x,
      y = this.ball.y;
    const result = syncBall.apply(this, args);
    if (watch && !recentReceipt.counted) {
      const jump = Math.hypot(this.ball.x - x, this.ball.y - y);
      if (jump > 1) {
        recentReceipt.counted = true;
        v.delayedSnaps++;
        v.delayedSnapMetres += jump;
      }
    }
    return result;
  };
  function lowContact(p, f) {
    if (
      f?.kind !== 'pass' ||
      m.players[f.from]?.s !== p.s ||
      f.air ||
      f.decision?.restart ||
      p.n === 1 ||
      m.ball.z >= 0.35
    )
      return null;
    const fast = Math.hypot(m.ball.vx, m.ball.vy) > 16;
    return pressed(p) ? (fast ? 'fastPressed' : 'pressed') : fast ? 'fast' : 'settled';
  }
  const teams = [0, 1].map(() => ({ passes: 0, completed: 0, shots: 0, goals: 0, xG: 0 }));
  const streak = new Uint16Array(m.players.length);
  const possession = new Int8Array(m.players.length).fill(-1);
  const receive = m.receive;
  m.receive = function (p, f, restart, immediate, ...controls) {
    const teammatePass = f?.kind === 'pass' && this.players[f.from]?.s === p.s;
    const low = !restart && !immediate && lowContact(p, f);
    const bx = this.ball.x,
      by = this.ball.y;
    const beforeOwner = this.ball.owner;
    // The same player can redirect a pass and win back a deflection within
    // 0.4 s. Close the first observation before the new syncBall call.
    recentReceipt = null;
    const result = receive.call(this, p, f, restart, immediate, ...controls);
    if (f?.kind === 'loose' && !restart && p.n !== 1 && this.ball.owner === p.id && beforeOwner !== p.id) {
      v.loosePickups++;
      if (Math.hypot(this.ball.x - bx, this.ball.y - by) >= 1) v.pickupSnaps++;
    }
    if (f?.kind === 'pass' && !restart && !immediate && this.ball.owner === p.id && beforeOwner !== p.id) {
      recentReceipt = { id: p.id, at: this.t, counted: false };
      v.delayedSnapReceipts++;
    }
    if (teammatePass && this.ball.owner === p.id && beforeOwner !== p.id) {
      v.completed++;
      if (pressuredFlights.has(f)) v.pressedCompleted++;
      teams[p.s].completed++;
      if (low) {
        const snap = Math.hypot(this.ball.x - bx, this.ball.y - by);
        v.lowReceipts++;
        v[low + 'Receipts']++;
        if (snap >= 1) {
          v.lowSnaps++;
          v.lowSnapMetres += snap;
        }
      }
    }
    if (
      f?.kind === 'pass' &&
      this.players[f.from]?.s !== p.s &&
      this.ball.owner === p.id &&
      beforeOwner !== p.id
    ) {
      v.intercepted++;
      if (pressuredFlights.has(f)) v.pressedIntercepted++;
    }
    return result;
  };
  const launch = m.launch;
  m.launch = function (p) {
    const o = p.plan;
    const speed = Math.hypot(p.vx, p.vy);
    const wait = Math.max(0, this.t - (p.receivedAt ?? this.t));
    const old = this.ball.flight;
    const result = launch.call(this, p);
    const f = this.ball.flight;
    if (!f || f === old || !o) return result;
    if (o.type === 'pass') {
      v.passes++;
      teams[p.s].passes++;
      if (pressed(p)) {
        v.pressedPasses++;
        pressuredFlights.add(f);
      }
      if (speed > 3) v.runningPasses++;
      v.launchesPass++;
      v.passWaitSeconds += wait;
      if (!o.restart && !o.header) {
        v.normalPasses++;
        v.passSetup += this.t - p.decisionAt;
        if (speed > 3) v.movingNormalPasses++;
        const ticks = Math.round(wait / STEP);
        if (ticks * STEP < 0.5) v.normalPassQuick++;
        if (ticks === 0) v.normalPassSameTick++;
      }
    } else if (o.type === 'shot') {
      if (!o.header && !o.restart && !o.penalty && o.body) {
        const a = Math.atan2(o.target.y - p.y, o.target.x - p.x) - p.facing;
        v.decisionAngle += o.body.angle;
        v.releaseAngle += (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 180) / Math.PI;
        v.normalShots++;
        v.shotSetup += this.t - p.decisionAt;
        if (speed > 3) v.movingFootShots++;
      }
      v.launchesShot++;
      v.shotWaitSeconds += wait;
      if (speed > 3) v.runningShots++;
    }
    return result;
  };
  const rebound = m.rebound;
  m.rebound = function (p, vx, vy, label, kind) {
    if (typeof label === 'string' && label.includes('takes a heavy touch')) {
      v.heavyTouches++;
      const low = lowContact(p, this.ball.flight);
      if (low) v[low + 'Losses']++;
    } else if (typeof label === 'string' && label.includes('deflects the pass')) {
      v.deflections++;
      const low = lowContact(p, this.ball.flight);
      if (low) v[low + 'Losses']++;
    } else if (typeof label === 'string' && label.includes('cuts out the pass')) v.deflections++;
    if (typeof label === 'string' && label.includes('loses control on the dribble')) v.dribbleSpills++;
    return rebound.call(this, p, vx, vy, label, kind);
  };
  const whistle = m.whistle;
  m.whistle = function (name, ...args) {
    if (name === 'Offside') v.offsides++;
    return whistle.call(this, name, ...args);
  };
  while (!m.ended) {
    m.step();
    if (m.stop || m.restartKick || m.ended) {
      streak.fill(0);
      possession.fill(-1);
      continue;
    }
    v.liveTicks++;
    for (const p of m.active) {
      if (p.n === 1 || p.sentOff) continue;
      const speed2 = p.vx * p.vx + p.vy * p.vy;
      const speed = Math.sqrt(speed2);
      v.playerTicks++;
      v.speedSum += speed;
      v.distance += speed * STEP;
      if (speed > v.peakSpeed) v.peakSpeed = speed;
      if (speed > 5) v.sprintTicks++;
      if (typeof p.motionMode === 'string')
        v.motionModeTicks[p.motionMode] = (v.motionModeTicks[p.motionMode] || 0) + 1;
      const hasBall = m.ball.owner === p.id ? 1 : 0;
      const backward = speed > 5 && p.vx * Math.cos(p.facing) + p.vy * Math.sin(p.facing) < -0.5 * speed;
      if (!backward) {
        streak[p.id] = 0;
        possession[p.id] = -1;
        continue;
      }
      if (possession[p.id] !== hasBall) {
        streak[p.id] = 0;
        possession[p.id] = hasBall;
      }
      if (++streak[p.id] === 10) v[hasBall ? 'mismatchBall' : 'mismatchOffBall']++;
    }
  }
  for (const s of [0, 1]) {
    const a = m.stats[s];
    teams[s].shots = a.shots;
    teams[s].goals = a.goals;
    teams[s].xG = a.xG;
    v.shots += a.shots;
    v.goals += a.goals;
    v.xG += a.xG;
    v.headers += a.headers;
    v.headedShots += a.headedShots;
    v.saves += a.saves;
    if (a.passes !== teams[s].passes || a.completed !== teams[s].completed)
      throw Error('Launch and reception counts diverged at seed ' + seed + ' side ' + s);
  }
  for (const s of m.shotLog) {
    if (s.header) {
      v.headedXG += s.xG;
      v.headedGoals += +(s.result === 'goal');
    }
    if (s.outside) {
      v.outsideShots++;
      v.outsideXG += s.xG;
      v.outsideGoals += +(s.result === 'goal');
    }
  }
  return {
    seed,
    score: m.stats.map((s) => s.goals),
    metrics: v,
    rates: rates(v),
    teams: teams.map((t) => ({ ...t, completion: ratio(t.completed, t.passes) })),
  };
}

function ratio(a, b) {
  return b ? a / b : 0;
}
function rates(v) {
  return {
    meanSpeed: ratio(v.speedSum, v.playerTicks),
    sprintSeconds: v.sprintTicks / 30,
    sprintFraction: ratio(v.sprintTicks, v.playerTicks),
    passCompletion: ratio(v.completed, v.passes),
    quickPassFraction: ratio(v.normalPassQuick, v.normalPasses),
    snapFraction: ratio(v.lowSnaps, v.lowReceipts),
    pickupSnapFraction: ratio(v.pickupSnaps, v.loosePickups),
    delayedSnapFraction: ratio(v.delayedSnaps, v.delayedSnapReceipts),
    ...Object.fromEntries(
      ['groundFriendly', 'groundRival', 'cushion'].flatMap((group) => [
        ...['clean', 'stretched', 'heavy', 'deflected', 'Pressed'].map((outcome) => [
          group + outcome + 'Fraction',
          ratio(v[group + outcome], v[group + 'Attempts']),
        ]),
        [group + 'MeanDelay', ratio(v[group + 'Delay'], v[group + 'clean'] + v[group + 'stretched'])],
        ...['PlayerSpeed', 'BallSpeed'].map((key) => [
          group + 'Mean' + key,
          ratio(v[group + key], v[group + 'Attempts']),
        ]),
      ]),
    ),
    meanPassWait: ratio(v.passWaitSeconds, v.launchesPass),
    meanShotWait: ratio(v.shotWaitSeconds, v.launchesShot),
    runningPassFraction: ratio(v.movingNormalPasses, v.normalPasses),
    runningShotFraction: ratio(v.movingFootShots, v.normalShots),
    decisionDegrees: ratio(v.decisionAngle, v.normalShots),
    releaseDegrees: ratio(v.releaseAngle, v.normalShots),
    passSetupSeconds: ratio(v.passSetup, v.normalPasses),
    shotSetupSeconds: ratio(v.shotSetup, v.normalShots),
    pressedCompletion: ratio(v.pressedCompleted, v.pressedPasses),
    pressedInterceptions: ratio(v.pressedIntercepted, v.pressedPasses),
    unpressedCompletion: ratio(v.completed - v.pressedCompleted, v.passes - v.pressedPasses),
    unpressedInterceptions: ratio(v.intercepted - v.pressedIntercepted, v.passes - v.pressedPasses),
    ...Object.fromEntries(
      ['settled', 'pressed', 'fast', 'fastPressed'].map((k) => [
        k + 'LossRate',
        ratio(v[k + 'Losses'], v[k + 'Losses'] + v[k + 'Receipts']),
      ]),
    ),
    headerConversion: ratio(v.headedGoals, v.headedShots),
    saveFraction: ratio(v.saves, v.saves + v.goals),
    xGPerShot: ratio(v.xG, v.shots),
  };
}

function aggregate(rows) {
  const metrics = {};
  for (const row of rows)
    for (const [k, val] of Object.entries(row.metrics)) {
      if (k === 'motionModeTicks') {
        metrics[k] ??= {};
        for (const [mode, n] of Object.entries(val)) metrics[k][mode] = (metrics[k][mode] || 0) + n;
      } else if (k === 'peakSpeed') metrics[k] = Math.max(metrics[k] || 0, val);
      else metrics[k] = (metrics[k] || 0) + val;
    }
  const teams = [0, 1].map((s) => {
    const t = { passes: 0, completed: 0, shots: 0, goals: 0, xG: 0 };
    for (const row of rows) for (const k of Object.keys(t)) t[k] += row.teams[s][k];
    return { ...t, completion: ratio(t.completed, t.passes) };
  });
  const perMatch = Object.fromEntries(
    Object.entries(metrics)
      .filter(([, v]) => typeof v === 'number')
      .map(([k, v]) => [k, k === 'peakSpeed' ? v : v / rows.length]),
  );
  return { totals: metrics, perMatch, rates: rates(metrics), teams };
}

function parse(args) {
  const opts = { root: process.cwd(), start: 2071, count: 1, workers: 1, minutes: 90 };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--') continue;
    const key = args[i].replace(/^--/, '');
    if (!Object.hasOwn(opts, key) || i + 1 >= args.length)
      throw Error('Unknown or incomplete argument: ' + args[i]);
    opts[key] = key === 'root' ? path.resolve(args[++i]) : Number(args[++i]);
  }
  for (const k of ['start', 'count', 'workers'])
    if (!Number.isSafeInteger(opts[k]) || opts[k] < (k === 'start' ? 0 : 1)) throw Error('Invalid ' + k);
  if (!Number.isFinite(opts.minutes) || opts.minutes <= 0) throw Error('Invalid minutes');
  return opts;
}

async function main() {
  const opts = parse(process.argv.slice(2));
  const n = Math.min(opts.workers, opts.count);
  let rows;
  if (n === 1)
    rows = Array.from({ length: opts.count }, (_, i) => simulate(opts.root, opts.start + i, opts.minutes));
  else {
    const groups = await Promise.all(
      Array.from(
        { length: n },
        (_, index) =>
          new Promise((resolve, reject) => {
            const w = new Worker(__filename, { workerData: { ...opts, index, n } });
            w.once('message', resolve);
            w.once('error', reject);
            w.once('exit', (code) => {
              if (code) reject(Error('Worker exited with code ' + code));
            });
          }),
      ),
    );
    rows = groups.flat().sort((a, b) => a.seed - b.seed);
  }
  process.stdout.write(
    JSON.stringify({
      schema: 1,
      start: opts.start,
      count: opts.count,
      minutes: opts.minutes,
      summary: aggregate(rows),
      seeds: rows,
    }) + '\n',
  );
}

if (!isMainThread) {
  const { root, start, count, minutes, index, n } = workerData;
  const rows = [];
  for (let i = index; i < count; i += n) rows.push(simulate(root, start + i, minutes));
  parentPort.postMessage(rows);
} else if (require.main === module) {
  main().catch((error) => {
    process.stderr.write(String(error.stack || error) + '\n');
    process.exitCode = 1;
  });
}
module.exports = { simulate, aggregate };
