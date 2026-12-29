/* PitchLab · restart routines. Plan in attacking coordinates, then rotate once. */
(function (root) {
  'use strict';
  const options = {
    corners: ['Mixed', 'Near post', 'Far post', 'Short', 'Edge of area'],
    freeKicks: ['Automatic', 'Shoot', 'Cross', 'Short'],
    cornerDefence: ['Mixed', 'Zonal', 'Man-to-man'],
  };
  const shirts = ['cornerTaker', 'freeKickTaker', 'penaltyTaker', 'aerialTarget'];
  const defaults = {
    corners: 'Mixed',
    freeKicks: 'Automatic',
    cornerDefence: 'Mixed',
    cornerTaker: 0,
    freeKickTaker: 0,
    penaltyTaker: 0,
    aerialTarget: 0,
  };
  function settings(patch) {
    const next = {};
    for (const [k, v] of Object.entries(options)) if (v.includes(patch[k])) next[k] = patch[k];
    for (const k of shirts)
      if (patch[k] === 0 || (Number.isInteger(patch[k]) && patch[k] >= 2 && patch[k] <= 11))
        next[k] = patch[k];
    return next;
  }
  const local = (s, p) => (s ? { x: 105 - p.x, y: 68 - p.y } : { x: p.x, y: p.y });
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rank = (list, score) => list.slice().sort((a, b) => score(b) - score(a) || a.id - b.id);
  const air = (p) => p.heading + p.jumpingReach + 0.4 * p.strength;
  const pick = (list, n, fn) => list.find((p) => p.n === n) || rank(list, fn)[0];
  const direct = (p) => p.technique + p.finishing + 0.5 * p.composure;
  const delivery = (p) => p.crossing + p.technique + 0.5 * p.passing;
  function plan(m, a, teams = m.teams) {
    const { side: s, name } = a,
      start = local(s, a);
    const corner = name === 'Corner',
      penalty = name === 'Penalty',
      fk = name === 'Free kick';
    if (!corner && !penalty && !fk) return null;
    const t = teams[s],
      mark = teams[1 - s].cornerDefence;
    const near = start.y < 34 ? -1 : 1,
      range = Math.hypot(105 - start.x, start.y - 34);
    const shootable = range <= 32 && Math.abs(start.y - 34) < 19;
    const deep = fk && range > 39;
    const attackers = m.onField[s].slice(1),
      defence = m.onField[1 - s].slice(1);
    let routine = penalty ? 'Penalty' : corner ? t.corners : t.freeKicks;
    if (routine === 'Mixed') {
      // Stable across redraws and previews. The next corner may change sides.
      const k = (m.seed + Math.imul(17, m.stats[s].corners) + s * 3) >>> 0;
      routine = ['Near post', 'Far post', 'Short', 'Near post', 'Edge of area', 'Far post', 'Far post'][
        k % 7
      ];
    }
    if (fk) {
      if (routine === 'Automatic')
        routine = shootable && range < 28 ? 'Shoot' : range <= 39 ? 'Cross' : 'Short';
      if (routine === 'Shoot' && !shootable) routine = range <= 39 ? 'Cross' : 'Short';
      if (deep) routine = 'Short';
    }
    const taker = penalty
      ? pick(attackers, t.penaltyTaker, (p) => 2 * p.finishing + p.composure)
      : corner
        ? pick(attackers, t.cornerTaker, delivery)
        : pick(
            attackers,
            t.freeKickTaker,
            routine === 'Shoot'
              ? direct
              : routine === 'Cross'
                ? delivery
                : (p) => p.passing + 0.55 * p.technique - 0.55 * dist(p, a),
          );
    const jobs = {},
      wall = [];
    function place(p, x, y, job, mate = null) {
      jobs[p.id] = { ...local(s, { x: clamp(x, 1, 104), y: clamp(y, 1, 67) }), job, mate };
    }
    const keeper = m.onField[1 - s][0];
    const others = attackers.filter((p) => p !== taker);
    jobs[taker.id] = { x: a.x, y: a.y, job: 'Take ' + name.toLowerCase() };
    place(m.onField[s][0], clamp(start.x * 0.11, 3, 11), 34, 'Guard goal');
    place(keeper, 103.4, 34 + near * (corner ? 0.95 : 0.3), 'Guard goal');
    const result = { routine, taker: taker.id, target: null, jobs, wall, mark };
    if (penalty) {
      jobs[keeper.id] = { ...local(s, { x: 105, y: 34 }), job: 'Face penalty' };
      // Outside the area and the penalty arc, with room for the rebound.
      others.forEach((p, i) =>
        place(p, i < 2 ? 62 : 82, 14 + i * 4.6, i < 2 ? 'Protect counter' : 'Follow rebound'),
      );
      defence.forEach((p, i) => place(p, 84, 13 + i * 4.65, 'Clear rebound'));
      return result;
    }
    if (fk && shootable) {
      const n = Math.min(range < 24 ? 4 : 3, defence.length - 3);
      const along = (105 - start.x) / range,
        across = (34 - start.y) / range;
      const blockers = rank(defence, (p) => p.jumpingReach + p.bravery - 0.25 * dist(p, a)).slice(0, n);
      blockers.forEach((p, i) => {
        const shift = (i - (n - 1) / 2) * 0.86 + near * 0.58;
        place(p, start.x + 9.25 * along - shift * across, start.y + 9.25 * across + shift * along, 'Wall');
        wall.push(p.id);
      });
      place(keeper, 103.6, 34 - near * 0.75, 'Watch open side');
    }
    const short = routine === 'Short';
    const support = rank(others, (p) => p.passing + p.firstTouch - 0.25 * dist(p, a))[0];
    const shortSpot = {
      x: corner ? 96 : clamp(start.x + (start.x > 76 ? -4 : 6), 5, 96),
      y: corner ? 34 + near * 29 : start.y - near * 7,
    };
    if (short) {
      place(support, shortSpot.x, shortSpot.y, 'Show short');
      result.target = support.id;
    }
    const rest = others.filter((p) => !jobs[p.id]);
    if (!deep) {
      const target = pick(rest, t.aerialTarget, air);
      const far = routine === 'Far post' || (routine === 'Cross' && start.y < 34);
      const x = corner ? 97.6 : Math.max(90, Math.min(96, start.x + 8.5));
      const direction = far ? -near : near;
      const runners = [
        target,
        ...rank(
          rest.filter((p) => p !== target),
          air,
        ),
      ];
      place(target, x, 34 + direction * 5, far ? 'Attack far post' : 'Attack near post');
      place(runners[1], x - 1.4, 34 - direction * 5, far ? 'Attack near post' : 'Attack far post');
      place(runners[2], x - 2.6, 34, 'Attack centre');
      place(runners[3], 86, 34 + near * 6, 'Wait at edge');
      if (routine === 'Edge of area') result.target = runners[3].id;
      else if (!short && routine !== 'Shoot') result.target = target.id;
    }
    const spare = rest.filter((p) => !jobs[p.id]).sort((a, b) => m.slot(a, true).d - m.slot(b, true).d);
    spare.forEach((p, i) => {
      if (deep) {
        const z = m.slot(p, true);
        place(p, clamp(start.x * 0.62 + z.d * 38, 6, 81), 34 + z.y, 'Offer pass');
      } else if (i < 2) place(p, 60, i ? 46 : 22, 'Protect counter');
      else if (corner && i === 2) place(p, 96, 34 + near * 24, 'Short option');
      else place(p, 78 + (i % 2) * 3, 34 + (i % 2 ? 1 : -1) * (8 + i * 2), 'Second ball');
    });
    // Keep attackers clear of the wall, and give the taker working space.
    for (const p of others) {
      const pos = jobs[p.id];
      if (dist(pos, a) < 2 || wall.some((id) => dist(pos, jobs[id]) < 1.4)) {
        const v = local(s, pos);
        place(p, v.x - 2.5, v.y - near * 3.5, pos.job);
      }
    }
    const defenders = rank(
      defence.filter((p) => !jobs[p.id]),
      (p) => air(p) + p.marking,
    );
    const runners = others.filter((p) => jobs[p.id].job.startsWith('Attack')).sort((a, b) => air(b) - air(a));
    const zones = [
      [99, 34 + near * 4],
      [98, 34 - near * 4],
      [97, 34],
      [91, 34 + near * 6],
      [91, 34 - near * 6],
      [88, 34],
      [93, 34 + near * 13],
      [84, 34 - near * 15],
      [77, 34 + near * 12],
      [63, 34],
    ];
    defenders.forEach((p, i) => {
      if (deep) {
        const z = m.slot(p, false);
        place(p, clamp(start.x + 15 + (1 - z.d) * 26, 25, 96), 34 - z.y, 'Form block');
      } else if (i < runners.length && (mark === 'Man-to-man' || (mark === 'Mixed' && i < 2))) {
        const q = runners[i],
          at = local(s, jobs[q.id]);
        place(p, at.x + 1.1, at.y + near * 0.55, 'Mark #' + q.n, q.id);
      } else {
        const [x, y] = zones[i];
        place(
          p,
          x,
          y,
          i < 3 ? 'Guard six-yard box' : i < 6 ? 'Clear second ball' : i === 9 ? 'Outlet' : 'Cover channel',
        );
      }
    });
    for (const p of m.onField[1 - s]) {
      const v = local(s, jobs[p.id]);
      const min = corner ? 10.3 : 9.2;
      if (dist(v, start) < min) {
        const offset = near * (min + 0.25);
        place(p, v.x, start.y - offset, jobs[p.id].job, jobs[p.id].mate);
      }
      const q = local(s, jobs[p.id]);
      if (deep && start.x <= 16.5 && Math.abs(start.y - 34) <= 20.16 && q.x < 17)
        place(p, 17.2, q.y, 'Outside area');
    }
    return result;
  }
  function prepare(m, a) {
    const piece = plan(m, a);
    if (!piece) return;
    a.piece = piece;
    a.taker = piece.taker;
    for (const p of m.active) {
      const v = piece.jobs[p.id];
      p.target = { x: v.x, y: v.y };
    }
  }
  function action(m, a) {
    const { routine, target, wall } = a.piece;
    const p = m.players[a.taker];
    if (routine === 'Shoot' || routine === 'Penalty') {
      const penalty = routine === 'Penalty';
      return {
        type: 'shot',
        label: penalty ? 'Take penalty' : 'Direct free kick',
        score: 100,
        target: local(a.side, { x: 105, y: 34 }),
        why: penalty
          ? 'Shoot from the penalty spot.'
          : 'Lift the ball over the ' + wall.length + '-player wall.',
        restart: a.name,
        penalty,
        wall,
      };
    }
    const q = m.players[target],
      loft = routine === 'Near post' || routine === 'Far post' || routine === 'Cross';
    const type = loft ? 'Floated cross' : routine === 'Short' ? 'Short pass' : 'Cutback';
    return {
      type: 'pass',
      label: routine + ' to #' + q.n + ' ' + q.last,
      score: 100,
      target: { x: q.x, y: q.y },
      why: q.last + ' · ' + a.piece.jobs[q.id].job + '.',
      to: q.id,
      delivery: type,
      restart: a.name,
      speed: loft ? 18 : 17,
      projection: 0,
      margin: 0,
      loft: loft ? 'Floated' : 'Low',
      crossing: loft || routine === 'Edge of area',
      chance: clamp(0.73 + (p.passing - 13) * 0.014 - dist(p, q) * 0.006, 0.2, 0.94),
    };
  }
  const api = { options, shirts, defaults, settings, plan, prepare, action };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchPieces = api;
})(globalThis);
