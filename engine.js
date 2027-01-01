/* PitchLab | Original, illustrative football model. Spatial units are metres and seconds. */
(function (root) {
  'use strict';

  const W = 105,
    H = 68,
    STEP = 1 / 30;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const dist = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
  const point = (x, y) => ({ x: clamp(x, 1, W - 1), y: clamp(y, 1, H - 1) });
  const lead = (p, s) => point(p.x + p.vx * s, p.y + p.vy * s);
  const local = (side, p) => (side ? { x: W - p.x, y: H - p.y } : { x: p.x, y: p.y });
  const world = (side, x, y) => (side ? point(W - x, H - y) : point(x, y));
  const pretty = (value) => Math.round(100 * value) + '%';
  const Defence =
    typeof module !== 'undefined' && module.exports ? require('./defence.js') : root.PitchLabDefence;
  const Tactics =
    typeof module !== 'undefined' && module.exports ? require('./tactics.js') : root.PitchLabTactics;
  const Analytics =
    typeof module !== 'undefined' && module.exports ? require('./analytics.js') : root.PitchAnalytics;
  const Planning =
    typeof module !== 'undefined' && module.exports ? require('./planning.js') : root.PitchPlanning;
  const Rules = typeof module !== 'undefined' && module.exports ? require('./rules.js') : root.PitchRules;
  const Pieces = typeof module !== 'undefined' && module.exports ? require('./pieces.js') : root.PitchPieces;
  const Finishing = (
    typeof module !== 'undefined' && module.exports ? require('./finishing.js') : root.PitchFinishing
  ).create({ clamp, local, world, dist, lead, jumpHeight, heightAt, inArea, shotView, STEP });
  const Spacing = (
    typeof module !== 'undefined' && module.exports ? require('./spacing.js') : root.PitchSpacing
  ).create({ clamp, local, world, dist, passWindow, group: Tactics.group });
  const Runs = (
    typeof module !== 'undefined' && module.exports ? require('./runs.js') : root.PitchRuns
  ).create({ clamp, local, world, dist, passWindow });
  const organise = Tactics.create({ world, local, dist, point, lerp, Spacing, Runs });
  const defensive = Defence.create({ clamp, lerp, dist, point, local, world, lead, opt, STEP, Spacing });
  const Clubs = typeof module !== 'undefined' && module.exports ? require('./squads.js') : root.PitchSquads;
  const TEAM_NAMES = Clubs.names;
  const LAB_NAMES = ['Northbridge', 'Eastport'];
  const NAMES = [
    [
      'Ben Ellis',
      'Luca Hart',
      'Ryan Hale',
      'Noah Rhodes',
      'Kai Bennett',
      'Andre Costa',
      'Max Silva',
      'Theo Brooks',
      'Leon Ward',
      'Felix Park',
      'Jules Reed',
    ],
    [
      'Oscar Dale',
      'Dani Moss',
      'Isaac West',
      'Niko Vale',
      'Adrian Fox',
      'Remy Laurent',
      'Alex Cruz',
      'Hugo Stone',
      'Luis Vega',
      'Kenji Mori',
      'Eli Lane',
    ],
  ];
  // Attributes: vision, decisions, passing, pace, finishing, defending, control, endurance.
  const BASE = [
    [13, 14, 13, 10, 4, 18, 14, 15],
    [12, 13, 14, 17, 9, 15, 14, 17],
    [11, 14, 13, 16, 9, 15, 13, 18],
    [11, 15, 13, 13, 7, 18, 12, 16],
    [12, 16, 14, 12, 7, 17, 14, 15],
    [16, 17, 16, 13, 10, 16, 15, 18],
    [15, 14, 15, 18, 15, 8, 17, 15],
    [18, 17, 18, 14, 13, 13, 17, 17],
    [13, 15, 12, 16, 18, 7, 17, 15],
    [17, 16, 17, 15, 15, 10, 18, 15],
    [14, 14, 13, 19, 14, 9, 17, 16],
  ];
  const TRAITS = [
    'Distributes short',
    'Loves overlaps',
    'Stays wide',
    'Holds the line',
    'Steps up',
    'Screens the back line',
    'Cuts inside',
    'Tries through balls',
    'Runs in behind',
    'Finds pockets',
    'Takes on defenders',
  ];
  // Shirt order, from left to right in each line, with preferred attacking depth.
  const STRUCTURES = {
    '4-3-3': [
      [[3, 5, 4, 2], 0],
      [[6], 0.34],
      [[10, 8], 0.62],
      [[11, 9, 7], 1],
    ],
    '4-2-3-1': [
      [[3, 5, 4, 2], 0],
      [[6, 8], 0.4],
      [[11, 10, 7], 0.77],
      [[9], 1],
    ],
    '4-1-4-1': [
      [[3, 5, 4, 2], 0],
      [[6], 0.31],
      [[11, 10, 8, 7], 0.63],
      [[9], 1],
    ],
    '4-4-2': [
      [[3, 5, 4, 2], 0],
      [[11, 6, 8, 7], 0.53],
      [[10, 9], 1],
    ],
    '3-4-3': [
      [[5, 6, 4], 0],
      [[3, 10, 8, 2], 0.5],
      [[11, 9, 7], 1],
    ],
    '3-5-2': [
      [[5, 6, 4], 0],
      [[3, 10, 8, 2], 0.46],
      [[11], 0.69],
      [[9, 7], 1],
    ],
    '5-3-2': [
      [[3, 5, 6, 4, 2], 0],
      [[11, 10, 8], 0.52],
      [[9, 7], 1],
    ],
  };
  const FORMS = {};
  for (const [name, lines] of Object.entries(STRUCTURES)) {
    FORMS[name] = { 1: { pos: 'GK', d: 0, y: 0, line: [1] } };
    for (const [line, d] of lines)
      line.forEach((n, i) => {
        const m = line.length,
          wide = m >= 3 && (i === 0 || i === m - 1),
          flank = i === 0 ? 'L' : 'R';
        let pos =
          d === 0
            ? m >= 4 && wide
              ? flank + 'B'
              : 'CB'
            : d === 1
              ? wide
                ? flank + 'W'
                : 'ST'
              : wide
                ? flank + (n <= 3 ? 'WB' : 'M')
                : d < 0.45
                  ? 'DM'
                  : d > 0.65
                    ? 'AM'
                    : 'CM';
        const spread =
          m === 5 ? 28 : m === 4 ? 26 : m === 3 ? (d === 0 ? 18 : 24) : m === 2 ? (d === 1 ? 8 : 10) : 0;
        FORMS[name][n] = { pos, d, y: m === 1 ? 0 : ((2 * i) / (m - 1) - 1) * spread, line };
      });
  }

  const INSTRUCTIONS = [
    'Role default',
    'Hold position',
    'Make forward runs',
    'Take more risks',
    'Keep it simple',
    'Press more',
  ];
  function defaults(s, fixture = 'clubs') {
    const formation = fixture === 'clubs' && Clubs.formations[s];
    const club = fixture === 'clubs' && Clubs.tactics?.[s];
    return {
      attack: formation || (s ? '4-2-3-1' : '4-3-3'),
      defend: formation || (s ? '4-4-2' : '4-1-4-1'),
      width: s ? 56 : 65,
      line: s ? 47 : 55,
      press: s ? 54 : 66,
      risk: s ? 47 : 63,
      overlap: true,
      ...Defence.settings(),
      ...Tactics.defaults(),
      ...Pieces.defaults,
      ...(club || {}),
    };
  }
  function stream(seed) {
    let a = seed >>> 0;
    return function random() {
      a = (a + 0x6d2b79f5) >>> 0;
      let b = Math.imul(a ^ (a >>> 15), a | 1);
      b ^= b + Math.imul(b ^ (b >>> 7), b | 61);
      return ((b ^ (b >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Action families have independent sequences. Observing or drawing from one
  // player's stream never shifts another player, the match clock or contacts.
  const ACTION_SEEDS = { reception: 0x4156bae1, delivery: 0x2ea75c61, finish: 0x62d9f3bb };
  function actionStreams(seed, players) {
    return Object.fromEntries(
      Object.entries(ACTION_SEEDS).map(([kind, salt]) => [
        kind,
        players.map((p) => stream((seed ^ salt) + Math.imul(p.id + 1, 0x9e3779b1))),
      ]),
    );
  }
  const FEET = ['Right', 'Left', 'Either'];
  const SKILLS = {
    weakFoot: 'Weaker foot',
    firstTouch: 'First touch',
    technique: 'Technique',
    composure: 'Composure',
    offTheBall: 'Off the ball',
    acceleration: 'Acceleration',
    crossing: 'Crossing',
    heading: 'Heading',
    jumpingReach: 'Jumping reach',
  };
  const keeperSkills = {
    ...SKILLS,
    handling: 'Handling',
    reach: 'Reach',
    reflexes: 'Reflexes',
    oneOnOnes: 'One-on-ones',
  };
  const outfieldSkills = { ...SKILLS, finishing: 'Finishing' };
  function skillsFor(p) {
    return p.n === 1 ? keeperSkills : outfieldSkills;
  }
  function skillProfile(p) {
    return Object.fromEntries(['foot', ...Object.keys(skillsFor(p))].map((k) => [k, p[k]]));
  }
  function assignSkills(p, settings) {
    if (!settings) return false;
    let changed = false;
    for (const key of ['foot', ...Object.keys(skillsFor(p))]) {
      const v = settings[key];
      if (key === 'foot' ? !FEET.includes(v) : !Number.isInteger(v) || v < 1 || v > 20) continue;
      if (p[key] !== v) {
        p[key] = v;
        changed = true;
      }
    }
    return changed;
  }
  function wrapAngle(angle) {
    if (angle > Math.PI) return angle - 2 * Math.PI;
    if (angle < -Math.PI) return angle + 2 * Math.PI;
    return angle;
  }
  // Work in the player's frame. A pass across the body can require a
  // weaker foot or a longer setup. Crosses depend on the approach flank.
  function execution(p, target, kind, pressure = 0, controlStrain = 0) {
    const direction = Math.atan2(target.y - p.y, target.x - p.x);
    const angle = wrapAngle(direction - p.facing);
    const turn = Math.abs(angle) / Math.PI;
    const cross = kind === 'cross';
    const lateral = cross ? (p.y - 34) * (p.s ? -1 : 1) : Math.sin(angle);
    const preferred = p.foot === 'Either' || Math.abs(lateral) < 0.24;
    const foot = preferred && p.foot !== 'Either' ? p.foot : lateral < 0 ? 'Left' : 'Right';
    const weak = p.foot !== 'Either' && foot !== p.foot;
    const penalty = weak ? (20 - p.weakFoot) / 19 : 0;
    const strain =
      turn * (1.15 - p.agility * 0.032) * (0.55 + pressure) + penalty * (cross ? 0.8 : 0.45) + controlStrain;
    const delay = turn * (0.33 - 0.011 * p.technique) + penalty * 0.05;
    const modifier =
      (cross ? (p.crossing - 14) * 0.62 : 0) +
      (p.technique - 14) * 0.12 +
      (p.composure - 14) * pressure * 0.22 -
      strain * (kind === 'shot' ? 4 : 3);
    return { foot, weak, angle: Math.round(turn * 180), strain, delay, modifier };
  }
  function bodyNote(action) {
    return action.foot + ' foot' + (action.weak ? ' (weaker)' : '') + ' · ' + action.angle + '° turn';
  }
  function resetMotion(p, facing = p.facing) {
    p.trap = p.lastControl = p.lastDelivery = null;
    p.vx = p.vy = p.turnRate = 0;
    p.plantTime = 0;
    p.facing = p.lookAngle = facing;
    p.motionMode = 'set';
    p.setForRestart = false;
  }
  function setKicker(p) {
    const aim = Math.atan2(p.target.y - p.y, p.target.x - p.x);
    resetMotion(p, aim);
    p.setForRestart = true;
  }
  function brakingPower(p) {
    return (5.2 + p.agility * 0.14 + p.balance * 0.095) * (0.73 + 0.27 * p.energy);
  }
  function turnSpeed(p) {
    return (2.15 + 0.18 * p.agility + 0.045 * p.balance) * (0.72 + 0.28 * p.energy);
  }
  // Stop the shoulders at the requested angle without a fast change of spin.
  // Speed limits both the rate of rotation and how far the torso can lead a run.
  function turnBody(p, aim, speed) {
    const fatigue = 0.72 + 0.28 * p.energy;
    const rate = turnSpeed(p) * (1 - 0.55 * Math.min(1, speed / 8));
    const acceleration = (16 + p.agility + 0.6 * p.balance) * fatigue;
    let angle = wrapAngle(aim - p.facing);
    if (Math.abs(angle) > 3 && angle * p.turnRate < 0) angle -= Math.sign(angle) * 2 * Math.PI;
    const step = acceleration * STEP;
    const stop = Math.sqrt(2 * acceleration * Math.abs(angle) + step * step * 0.25) - step * 0.5;
    const wanted = Math.sign(angle) * Math.min(rate, stop);
    const spin = p.turnRate + clamp(wanted - p.turnRate, -step, step);
    p.turnRate = Math.abs(spin * STEP) >= Math.abs(angle) && spin * angle >= 0 ? angle / STEP : spin;
    p.facing = wrapAngle(p.facing + p.turnRate * STEP);
  }
  function glance(p, aim) {
    const previous = wrapAngle(p.lookAngle - p.facing);
    let offset = wrapAngle(aim - p.facing);
    // Keep the same shoulder when the ball is crossing directly behind the runner.
    if (Math.abs(offset) > 2.85 && offset * previous < 0) offset = -offset;
    const limit = 1.48;
    const step = 8.5 * STEP;
    const move = clamp(clamp(offset, -limit, limit) - previous, -step, step);
    p.lookAngle = wrapAngle(p.facing + clamp(previous + move, -limit, limit));
  }
  // A kick target describes the intended ball flight. Follow the existing
  // stride when open and plant for a ball played back across the run.
  function releaseStride(p, dx, dy, d) {
    const speed = Math.hypot(p.vx, p.vy);
    if (speed < 0.01 || d < 0.1) return 0;
    const stride = (p.vx * dx + p.vy * dy) / (speed * d);
    const shoulders = (Math.cos(p.facing) * dx + Math.sin(p.facing) * dy) / d;
    const alignment = Math.min(stride, shoulders);
    const close = clamp((0.83 - alignment) / 1.1, 0, 1);
    // Keep room to play a short ball even if the receiver is very close.
    const stop = (speed * speed) / (2 * Math.max(0.1, d - 1.5));
    return Math.max(0, 1 - (Math.max(stop, 1.6 + 8.1 * close) * STEP) / speed);
  }
  function kickSetup(p, body) {
    const speed = Math.hypot(p.vx, p.vy);
    const aim = Math.atan2(p.target.y - p.y, p.target.x - p.x);
    const closed = clamp((0.5 - Math.cos(aim - Math.atan2(p.vy, p.vx))) / 1.25, 0, 1);
    const plant = (Math.max(0, speed - 1.5) * closed) / brakingPower(p);
    const rotation = (Math.max(0, body.angle - 65) * Math.PI) / (180 * turnSpeed(p));
    return plant + rotation;
  }
  function outfieldMotion(p, ball, owns, liningUp, top, vx, vy) {
    const speed = Math.hypot(p.vx, p.vy);
    const wanted = Math.hypot(vx, vy);
    const stride = speed > 0.05 ? Math.atan2(p.vy, p.vx) : p.facing;
    const path = wanted > 0.05 ? Math.atan2(vy, vx) : stride;
    const target = owns ? p.target : ball;
    const dx = target.x - p.x,
      dy = target.y - p.y;
    const distance2 = dx * dx + dy * dy;
    const play = distance2 < 0.02 ? p.facing : Math.atan2(dy, dx);
    const receiving = !owns && ball.flight?.to === p.id;
    const jockey = !owns && p.plan?.mode === 'jockey' && distance2 < 36;
    const shield = owns && p.plan?.shield && p.plan.type === 'hold';
    const tracking = jockey || (!owns && wanted < 2.25 && speed < 3);
    const attention = owns || receiving || tracking || distance2 < 196 ? play : path;
    let aim = path;
    if (liningUp || shield || tracking || wanted < 0.12) aim = play;
    else if (receiving || (!owns && distance2 < 64)) {
      // Open up to the incoming pass while keeping a running stride.
      const open = receiving ? 0.72 : 0.3;
      aim = wrapAngle(path + clamp(wrapAngle(play - path), -open, open));
    }
    const lead = 0.3 + 2.85 * clamp((5.8 - speed) / 4.4, 0, 1) ** 2;
    const turn = wrapAngle(aim - stride);
    turnBody(p, wrapAngle(stride + clamp(turn, -lead, lead)), speed);
    glance(p, attention);

    const alignment = Math.cos(path - p.facing);
    const relative = Math.cos(path - stride);
    const reverse = wanted > 0.12 && relative < -0.72 && speed > 1.5;
    // A sprint U-turn loads the outside leg. Transfer weight at the stop,
    // and abandon the plant if the run straightens while still braking.
    if (reverse && speed > 4.5 && !tracking) {
      p.plantTime = 0.25 - (p.balance + p.agility) * 0.003 + (1 - p.energy) * 0.06;
    } else if (p.plantTime > 0 && speed > 0.5 && (relative > -0.45 || wanted < 0.12)) {
      p.plantTime = 0;
    }
    const pivot =
      p.plantTime > 0 || (!tracking && !shield && speed <= 1.5 && Math.abs(wrapAngle(aim - p.facing)) > 1.56);
    if (p.plantTime > 0 && speed <= 0.5) p.plantTime = Math.max(0, p.plantTime - STEP);
    // Forward, diagonal, shuffling and backwards steps share a continuous
    // speed curve. Limit the request, never clip existing sideways momentum.
    const fraction = alignment >= 0 ? 0.65 + 0.35 * alignment : 0.65 + 0.21 * alignment;
    const cap = top * (shield ? 0.25 : jockey ? Math.min(0.72, fraction) : fraction);
    const scale = reverse || pivot ? 0 : wanted > cap ? cap / wanted : 1;
    const ax = vx * scale - p.vx,
      ay = vy * scale - p.vy;
    const change = Math.hypot(ax, ay);
    const braking =
      speed > 0.05 && change > 0.01 ? clamp(-(ax * p.vx + ay * p.vy) / (change * speed), 0, 1) : 0;
    const energy = 0.73 + 0.27 * p.energy;
    const drive = (2.9 + p.acceleration * 0.21) * (0.89 + p.balance * 0.007) * fraction;
    const step = lerp(drive * energy, brakingPower(p), braking * braking) * STEP;
    const amount = change > step ? step / change : 1;
    p.vx += ax * amount;
    p.vy += ay * amount;
    const actual = Math.hypot(p.vx, p.vy);
    const facing = actual < 0.15 ? 1 : Math.cos(Math.atan2(p.vy, p.vx) - p.facing);
    if (reverse || (speed > 2 && braking > 0.8 && change > 0.2)) p.motionMode = 'brake';
    else if (pivot || (actual < 0.15 && Math.abs(p.turnRate) > 0.6)) p.motionMode = 'pivot';
    else if (shield) p.motionMode = 'shield';
    else if (jockey) p.motionMode = 'jockey';
    else if (actual < 0.15) p.motionMode = 'idle';
    else if (facing < -0.52) p.motionMode = 'backpedal';
    else if (facing < 0.44) p.motionMode = 'lateral';
    else p.motionMode = facing < 0.88 ? 'diagonal' : 'forward';
  }
  // Keep the goalkeeper's existing read, reach and dive response independent
  // of outfield stride limits.
  function keeperMotion(p, ball, owns, reacting, vx, vy) {
    const speed2 = p.vx * p.vx + p.vy * p.vy;
    const look = owns
      ? p.target
      : ball.flight?.to === p.id || speed2 < 2.25 || dist(p, ball) < 5
        ? ball
        : null;
    const dx = look ? look.x - p.x : p.vx,
      dy = look ? look.y - p.y : p.vy;
    const rate = (2.35 + 0.19 * p.agility) * (1 - 0.38 * clamp(speed2 / 64, 0, 1)) * (0.78 + p.energy * 0.22);
    const turn = dx * dx + dy * dy < 0.02 ? 0 : wrapAngle(Math.atan2(dy, dx) - p.facing);
    p.turnRate = clamp(turn / STEP, -rate, rate);
    p.facing = wrapAngle(p.facing + p.turnRate * STEP);
    p.lookAngle = p.facing;
    p.motionMode = 'keeper';
    const braking = vx * p.vx + vy * p.vy < speed2;
    const acceleration = reacting
      ? 14 + p.reflexes * 0.31
      : braking
        ? 5.6 + p.agility * 0.21
        : 2.9 + p.acceleration * 0.21;
    const change = Math.min(1, (acceleration * STEP) / (Math.hypot(vx - p.vx, vy - p.vy) || 1));
    p.vx = lerp(p.vx, vx, change);
    p.vy = lerp(p.vy, vy, change);
  }
  function labProfile(s, n) {
    const values = BASE[n - 1].map((a, i) => a + (s ? ((n + i) % 3) - 1 : 0));
    const [vision, decisions, passing, pace, finishing, defending, control, endurance] = values;
    const name = NAMES[s][n - 1];
    return {
      name,
      last: name.split(' ')[1],
      trait: TRAITS[n - 1],
      vision,
      decisions,
      passing,
      pace,
      finishing,
      defending,
      control,
      endurance,
      foot: [3, 5, 7, 10].includes(n) ? 'Left' : 'Right',
      weakFoot: 8 + ((n * 7 + s) % 8),
      technique: Math.round((passing + control) / 2),
      firstTouch: control,
      composure: Math.round((decisions + control) / 2),
      offTheBall: Math.round((vision + decisions + finishing) / 3),
      acceleration: Math.round((pace * 2 + control) / 3),
      crossing: [2, 3, 7, 11].includes(n) ? 15 : Math.max(5, passing - 3),
      heading: [5, 10, 10, 16, 17, 13, 9, 11, 17, 10, 9][n - 1],
      jumpingReach: [16, 11, 12, 16, 18, 14, 10, 12, 16, 10, 9][n - 1],
      ...(n === 1 ? { reflexes: 16, handling: 15, reach: 16, oneOnOnes: 14 } : {}),
    };
  }
  function makePlayer(s, n, profile = labProfile(s, n)) {
    return {
      id: 11 * s + n - 1,
      s,
      n,
      ...profile,
      facing: s ? Math.PI : 0,
      lookAngle: s ? Math.PI : 0,
      turnRate: 0,
      plantTime: 0,
      motionMode: 'set',
      setForRestart: false,
      trap: null,
      lastControl: null,
      lastDelivery: null,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      energy: 1,
      metres: 0,
      touches: 0,
      fouls: 0,
      yellows: 0,
      sentOff: false,
      lastCautionFoul: 0,
      pressUntil: 0,
      instruction: INSTRUCTIONS[0],
      anchor: { x: 0, y: 0 },
      target: { x: 0, y: 0 },
      options: [],
      plan: null,
      thinkAt: 0,
      readyAt: 0,
      previous: null,
      decisionAt: 0,
      delay: 0,
    };
  }
  function opt(type, label, score, target, why, extra = {}) {
    return { type, label, score, target, why, ...extra };
  }
  // Expected earliest arrival advantage anywhere on a ground pass. The player only
  // sees a short projection of defenders' velocity. Contacts use the real positions.
  function passWindow(a, b, rivals, speed) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    let margin = 2.5;
    for (const d of rivals) {
      const ux = d.x + d.vx * 0.15 - a.x,
        uy = d.y + d.vy * 0.15 - a.y;
      const u = clamp((ux * dx + uy * dy) / (len * len || 1) + 0.05, 0.06, 1);
      const r = Math.hypot(ux - u * dx, uy - u * dy);
      const arrive = 0.17 + Math.max(0, r - 0.8) / (3 + d.pace * 0.23);
      margin = Math.min(margin, arrive - (u * len) / speed);
    }
    return margin;
  }
  function nearest(p, players, exclude = null) {
    let best = 50;
    for (const q of players) if (q !== exclude) best = Math.min(best, dist(p, q));
    return best;
  }
  function receptionPressure(m, p) {
    return clamp((4 - nearest(p, m.onField[1 - p.s])) / 3.25, 0, 1);
  }
  // Inspect nine paths between the posts. A defender can close several adjacent
  // paths. The keeper influences placement separately from outfield obstruction.
  function shotView(p, rivals, origin = p, challenger = null) {
    const sign = p.s ? -1 : 1;
    const depth = Math.max(0.1, p.s ? origin.x : W - origin.x);
    const offset = origin.y - 34;
    const range = Math.hypot(depth, offset);
    const angle = Math.atan2(3.66 - offset, depth) + Math.atan2(3.66 + offset, depth);
    const angleFactor = clamp(angle / (2 * Math.atan2(3.66, range)), 0.03, 1);
    const keeper = rivals[0];
    const kx = (keeper.x - origin.x) * sign;
    const pressure = clamp(1 - nearest(origin, rivals) / 5, 0, 1);
    let open = 0,
      best = -Infinity,
      aim = 0,
      uncovered = 0;
    for (let i = -4; i <= 4; i++) {
      const y = 34 + i * 0.77;
      let clearance = 1;
      for (let j = 1; j < rivals.length; j++) {
        const d = rivals[j],
          dx = (d.x - origin.x) * sign;
        // A player already beaten in the jump cannot simultaneously form
        // a second full-height screen. Nearby pressure still affects contact.
        if (dx <= 0 || dx >= depth || d.id === challenger) continue;
        const dy = d.y - (origin.y + ((y - origin.y) * dx) / depth);
        const gap = (Math.abs(dy) * depth) / Math.hypot(depth, y - origin.y);
        clearance = Math.min(clearance, clamp((gap - 0.28) / 0.62, 0, 1));
      }
      const keeperGap = kx <= 0 ? 9 : Math.abs(keeper.y - (origin.y + ((y - origin.y) * kx) / depth));
      const space = clamp((keeperGap - 0.6) / 3, 0, 1);
      open += clearance;
      uncovered += space;
      const score = clearance + space * 0.63 - Math.abs(i) * 0.055;
      if (score > best) {
        best = score;
        aim = i * 0.77;
      }
    }
    const visible = open / 9;
    const unguarded = clamp((uncovered / 9 - 0.49) * 2.1, 0, 1);
    // A heuristic estimate for ranking choices. It never decides the outcome.
    const factors = {
      distance: 0.98 / (1 + Math.exp((range - 8) / 5.7)),
      keeper: 0.55 * unguarded,
      angle: Math.pow(angleFactor, 1.5),
      lanes: 0.24 + 0.76 * visible,
      pressure: 1 - 0.55 * pressure,
    };
    const quality = (factors.distance + factors.keeper) * factors.angle * factors.lanes * factors.pressure;
    return {
      range,
      angle,
      aim,
      visible,
      pressure,
      factors,
      xG: clamp(quality, 0.002, 0.94),
      outside: depth > 16.5 || Math.abs(offset) > 20.16,
    };
  }
  function keeperTarget(k, f) {
    // Both the trajectory and the returned position are in pitch coordinates.
    const x = k.x;
    const u = clamp((x - f.startX) / (f.x - f.startX), 0, 1);
    return point(x, clamp(lerp(f.startY, f.y, u), 29.9, 38.1));
  }
  function heightAt(f, age, airborne = !!f.air) {
    // For high passes the intended arrival is at head height. A missed
    // delivery continues down the same parabola until it reaches the ground.
    const u = clamp(age / f.duration, 0, airborne ? 2 : 1);
    return Math.max(0, (f.startZ || 0) * (1 - u) + (f.endZ || 0) * u + 4 * f.peak * u * (1 - u));
  }
  function inArea(s, at) {
    return local(s, at).x <= 16.5 && Math.abs(at.y - 34) <= 20.16;
  }
  function jumpHeight(p, time) {
    const preparation = clamp((time - 0.12) / 0.34, 0, 1);
    return 1.68 + (0.12 + 0.036 * p.jumpingReach) * preparation * (0.65 + 0.35 * p.energy);
  }
  function aerialRating(p, ball, time) {
    const gap = dist(p, ball);
    const hands = p.n === 1 && inArea(p.s, ball) && inArea(p.s, p);
    const reach = hands ? 2.18 + p.reach * 0.042 : jumpHeight(p, time);
    if (ball.z > reach || gap > (hands ? 1.8 : 1.54)) return null;
    const timing = clamp((time - 0.12) * 2.6, 0, 1);
    return {
      p,
      hands,
      gap,
      reach,
      score:
        (hands
          ? p.handling + 4
          : p.heading * 0.43 + p.jumpingReach * 0.28 + p.strength * 0.17 + p.bravery * 0.12) +
        (p.anticipation - 13) * 0.22 +
        (p.balance - 13) * 0.09 +
        (reach - ball.z) * 1.3 -
        gap * 3.2 -
        (1 - p.energy) * 3 -
        (1 - timing) * 2,
    };
  }
  function aerialPlan(m, f) {
    // Intercept a chip on the way down, before the intended ground endpoint.
    const u = f.endZ >= 1.55 ? 1 : (1 + Math.sqrt(Math.max(0, 1 - 1.72 / f.peak))) / 2;
    const pointOfArrival = point(lerp(f.startX, f.x, u), lerp(f.startY, f.y, u));
    const q = m.players[f.to],
      s = q.s;
    const defence = Finishing.defend(m, f, pointOfArrival);
    if (defence.keeper) {
      const k = m.players[defence.keeper.id];
      Object.assign(defence.keeper, {
        t: m.t,
        from: f.from,
        to: f.to,
        side: 1 - s,
        outcome: 'In flight',
        origin: { x: k.x, y: k.y },
        delivery: { x: f.startX, y: f.startY },
        arrival: pointOfArrival,
        marker: defence.marker,
        cover: defence.cover,
        intercept: defence.intercept,
        coverSpot: defence.coverSpot,
      });
      m.claimLog.push(defence.keeper);
    }
    const target = local(s, pointOfArrival);
    const supportSpot = world(s, target.x - 7, lerp(target.y, 34, 0.38));
    const support = m.onField[s]
      .filter(
        (p) =>
          p.id !== f.to &&
          p.id !== f.from &&
          p.n !== 1 &&
          !p.ip.hold &&
          p.ip.group !== 'CB' &&
          !p.duty?.exchange &&
          dist(p, supportSpot) < 11 &&
          local(s, p).x < target.x + 1,
      )
      .sort((a, b) => dist(a, supportSpot) - dist(b, supportSpot))[0];
    for (const id of [q.id, defence.marker, defence.cover, defence.keeper?.id, support?.id])
      if (id != null) m.players[id].thinkAt = Math.min(m.players[id].thinkAt, m.t + 0.07);
    return { arrival: pointOfArrival, ...defence, support: support?.id ?? null, supportSpot };
  }
  function onFrame(y, z) {
    return Math.abs(y - 34) < 3.66 && z < 2.44;
  }
  function keeperChance(k, f, gap, height, speed, arrival = f.age) {
    const close = f.duration < 0.48;
    const skill = close ? k.oneOnOnes : k.reflexes;
    const response = Math.max(0, arrival - f.reaction);
    const set = !f.log?.penalty && (f.planted ?? Math.hypot(k.vx, k.vy) < 3.1);
    // A balanced keeper can spread immediately at close range. A moving
    // keeper needs time to plant before reaching across the shot.
    const stretch = Math.min(1, response * (set ? 4.3 : 3.7)) * (0.52 + 0.061 * k.reach + (set ? 0.22 : 0));
    const spread = close && !f.log?.penalty ? 0.32 + (set ? 0.017 * k.oneOnOnes : 0) : 0;
    const reach = (0.58 + stretch + spread) * (0.85 + 0.15 * k.energy);
    // A fast ball arriving near the ground takes more time to get down to.
    // The keeper can still use a foot on a close-range spread.
    const low = !close && f.log?.strike ? Math.max(0, 0.6 - height) * 0.72 : 0;
    const needed = Math.hypot(gap, Math.max(0, height - 1.65) * 1.7, low);
    if (needed > reach + 0.32) return 0;
    return clamp(
      0.962 +
        (skill - 14) * 0.014 -
        Math.max(0, speed - 23) * (f.log?.strike ? 0.013 : 0.012) -
        0.15 * (1 - f.view.visible) -
        0.57 * Math.pow(needed / reach, 3),
      0,
      0.995,
    );
  }
  function freshStats() {
    return {
      goals: 0,
      passes: 0,
      completed: 0,
      shots: 0,
      xG: 0,
      longShots: 0,
      blocks: 0,
      parries: 0,
      woodwork: 0,
      throws: 0,
      corners: 0,
      holds: 0,
      regains: 0,
      highWins: 0,
      crosses: 0,
      cutbacks: 0,
      passMetres: 0,
      onTarget: 0,
      intercepts: 0,
      tackles: 0,
      possession: 0,
      saves: 0,
      attempts: 0,
      knockaways: 0,
      fouls: 0,
      yellows: 0,
      reds: 0,
      advantages: 0,
      freeKicks: 0,
      penalties: 0,
      handovers: 0,
      rotations: 0,
      released: 0,
      outletPasses: 0,
      aerials: 0,
      aerialWins: 0,
      headers: 0,
      headedShots: 0,
      layoffs: 0,
      secondBalls: 0,
      claims: 0,
      punches: 0,
      clearances: 0,
    };
  }
  function lateUrgency(m, s) {
    return clamp((m.t / m.duration - 0.76) / 0.24, 0, 1) * Math.sign(m.stats[1 - s].goals - m.stats[s].goals);
  }
  const restartTimes = {
    'Throw-in': [9, 30],
    'Goal kick': [19, 38],
    'Free kick': [16, 44],
    Offside: [11, 29],
    Corner: [21, 40],
    Goal: [30, 65],
    Penalty: [25, 50],
    'Half-time': [1.6, 1.6],
  };
  class Match {
    constructor({
      seed = 2071,
      minutes = 10,
      vary = true,
      analytics = true,
      teams,
      instructions,
      defending,
      attacking,
      traits,
      skills,
      familiarity,
      layouts,
      scenario,
      positions,
      fixture = 'clubs',
      lineups,
      forwardMovement = false,
      roleSpacing = true,
      attackingStage = 24,
    } = {}) {
      this.seed = seed >>> 0;
      this.duration = minutes * 60;
      this.vary = vary;
      const example = Object.hasOwn(Tactics.SCENARIOS, scenario) && Tactics.SCENARIOS[scenario].example;
      if (example) {
        teams ??= example.teams;
        attacking ??= example.attacking;
        defending ??= example.defending;
        skills ??= example.skills;
      }
      // The instructional drills use fixed participants and seeded decisions.
      this.fixture = Object.hasOwn(Tactics.SCENARIOS, scenario) || fixture === 'lab' ? 'lab' : 'clubs';
      const clubs = this.fixture === 'clubs';
      this.forwardMovement = clubs && forwardMovement === true;
      this.roleSpacing = clubs && roleSpacing !== false;
      this.attackingStage = this.roleSpacing && [22, 23, 24].includes(attackingStage) ? attackingStage : 0;
      this.runStats = Runs.stats();
      this.runLog = [];
      this.runSerial = 0;
      this.attackPicture = null;
      this.teamNames = (clubs ? TEAM_NAMES : LAB_NAMES).slice();
      this.clubIds = clubs ? (Array.isArray(Clubs.teamIds) ? Clubs.teamIds.slice() : []) : [];
      this.teams = [0, 1].map((s) => defaults(s, this.fixture));
      for (const s of [0, 1]) if (teams?.[s]) this.setTactics(s, teams[s], true);
      this.layouts = [0, 1].map((s) => Planning.layouts(FORMS, layouts?.[s]));
      this.slots = [{}, {}];
      for (const s of [0, 1]) this.rebuildSlots(s);
      this.squads = [0, 1].map((s) => {
        const xi = clubs ? Clubs.startingXI(s, lineups?.[s]) : null;
        return Array.from({ length: 11 }, (_, i) => makePlayer(s, i + 1, xi?.[i]));
      });
      this.players = this.squads.flat();
      this.active = this.players;
      this.onField = this.squads.slice();
      this.foulLog = [];
      this.restartLog = [];
      this.pendingCards = [];
      this.advantage = null;
      this.restartKick = null;
      this.players.forEach((p) => {
        Defence.setup(p, defending?.[p.id]);
        const start = defaults(p.s, this.fixture);
        const startPos = FORMS[start.attack][p.n].pos;
        const defPos = FORMS[start.defend][p.n].pos;
        if (clubs && !defending?.[p.id] && Clubs.defRoles?.[p.s]?.[p.n - 1])
          p.defendingSetup.roles[defPos] = Clubs.defRoles[p.s][p.n - 1];
        p.familiarity = Planning.familiarity(
          p.positions || [startPos, defPos],
          familiarity?.[p.id],
        );
        assignSkills(p, skills?.[p.id]);
        if (INSTRUCTIONS.includes(instructions?.[p.id])) p.instruction = instructions[p.id];
        if (p.instruction === 'Press more') p.defendingSetup.intensity = 'More often';
        if (Tactics.TRAITS.includes(traits?.[p.id])) p.trait = traits[p.id];
        p.attackingSetup = Tactics.setup(attacking?.[p.id], attacking?.[p.id] ? null : p.instruction);
        if (clubs && !attacking?.[p.id]) p.attackingSetup.roles[startPos] = Clubs.roles[p.s][p.n - 1];
        p.ip = this.profile(p);
      });
      this.rolls = this.players.map((p) => stream(this.seed + Math.imul(p.id + 1, 173893)));
      this.touchRolls = this.players.map((p) => stream((this.seed ^ 0x7a6c3d42) + p.id * 1731));
      this.actionRolls = actionStreams(this.seed, this.players);
      this.defLog = [];
      this.rest = null;
      this.exchange = null;
      this.exchangeAfter = 0;
      this.transition = null;
      this.replan = false;
      this.lastPassBack = false;
      this.lastPassAt = -5;
      this.physics = stream(this.seed ^ 0x21d3789);
      this.clockRoll = stream(this.seed ^ 0x72657374);
      this.periodEnd = this.duration / 2;
      this.lostTime = 0;
      this.addedTime = null;
      this.firstAdded = 0;
      this.ticks = 0;
      this.half = 1;
      this.t = 0;
      this.ended = false;
      this.stats = [freshStats(), freshStats()];
      this.analytics = analytics ? new Analytics.Recorder() : null;
      this.shotLog = [];
      this.airLog = [];
      this.claimLog = [];
      this.lastRegain = -Infinity;
      this.events = [];
      this.history = [];
      this.lastTouch = 0;
      this.side = 0;
      this.gainedAt = 0;

      this.ball = { x: 52.5, y: 34, z: 0, vx: 0, vy: 0, owner: null, flight: null };
      this.shapes = [];
      this.stop = null;
      this.defence = null;
      if (Object.hasOwn(Tactics.SCENARIOS, scenario)) this.startScenario(scenario, positions);
      else this.kickoff(0);
    }
    startScenario(key, positions) {
      const c = Tactics.SCENARIOS[key];
      this.scenario = key;
      this.positions = c.points.map(([x, y], i) => {
        const v = positions?.[i] || [x, y];
        return [
          clamp(Number.isFinite(v[0]) ? v[0] : x, 1, 104),
          clamp(Number.isFinite(v[1]) ? v[1] : y, 1, 67),
        ];
      });
      for (const p of this.players) {
        const [x, y] = this.positions[p.id];
        resetMotion(p, p.s ? Math.PI : 0);
        Object.assign(p, { x, y, anchor: point(x, y), target: point(x, y) });
      }
      const owner = this.players[c.owner];
      this.side = owner.s;
      this.gainedAt = c.loss ? 0 : -5;
      if (c.incident) owner.vx = 5;
      this.receive(owner, null);
      this.updateShape(true);
      for (const p of this.players) if (p !== owner) this.offBall(p);
      this.onBall(owner);
      this.event(c.label, owner.s, 'start');
      if (c.incident) {
        const d = this.players[c.incident.d];
        if (dist(d, owner) < 1.6) this.foul(d, owner, { ...c.incident, late: true, error: 0.5 });
      }
      if (c.restart) {
        this.whistle(...c.restart);
        // Training examples start already arranged so the marking is visible
        // before the first step. Normal match stoppages use regroup().
        for (const p of this.active) Object.assign(p, p.target);
        this.stop.at = 1.8;
        Object.assign(this.ball, { x: this.stop.x, y: this.stop.y });
      }
    }
    get owner() {
      return this.players[this.ball.owner] || null;
    }
    get holder() {
      return this.owner || this.players[this.lastTouch];
    }
    get phase() {
      return this.stop ? this.stop.name : this.t - this.gainedAt < 2.2 ? 'Transition' : 'Open play';
    }
    slot(p, ip = p.s === this.side) {
      return this.slots[p.s][ip ? 'attack' : 'defend'][p.n];
    }
    dismiss(p) {
      if (p.sentOff || p.n === 1) return;
      Object.assign(p, {
        sentOff: true,
        run: null,
        spacing: null,
        sentAt: this.t,
        commit: null,
        assignment: null,
        duty: null,
        plan: null,
        options: [],
        vx: 0,
        vy: 0,
        thinkAt: Infinity,
      });
      this.active = this.players.filter((q) => !q.sentOff);
      if (this.attackingStage) Runs.clear(this);
      this.onField[p.s] = this.squads[p.s].filter((q) => !q.sentOff);
      for (const q of this.onField[p.s]) if (q.spacing?.peer === p.id) q.spacing = null;
      this.rebuildSlots(p.s);
      this.rest = null;
      this.exchange = null;
      this.transition = null;
      this.replan = true;
      if (this.onField[p.s].length < 7) {
        this.abandoned = true;
        this.ended = true;
        this.analytics?.stop(this, 'Full-time', null);
        this.stop = null;
        this.event('Abandoned · fewer than seven players', p.s, 'end');
      }
    }
    foul(d, p, contact) {
      Rules.foul(this, d, p, contact);
    }
    rebuildSlots(side) {
      for (const phase of ['attack', 'defend']) {
        const key = this.teams[side][phase];
        this.slots[side][phase] = Planning.slots(FORMS, key, this.layouts[side][phase][key]);
        // Keep shirt identities and the original save intact. Bridge a vacancy
        // only between the remaining neighbours in the same formation line.
        if (this.onField && this.onField[side].length < 11) {
          const slots = this.slots[side][phase];
          this.slots[side][phase] = Object.fromEntries(
            Object.entries(slots).map(([k, v]) => [
              k,
              { ...v, line: v.line.filter((n) => !this.squads[side][n - 1].sentOff) },
            ]),
          );
        }
      }
    }
    swapSlots(side, ip, a, b) {
      if (![0, 1].includes(side) || typeof ip !== 'boolean') return false;
      const phase = ip ? 'attack' : 'defend',
        key = this.teams[side][phase];
      const order = Planning.swap(this.layouts[side][phase][key], a, b);
      if (!order) return false;
      if (order.every((v, i) => v === i + 1)) delete this.layouts[side][phase][key];
      else this.layouts[side][phase][key] = order;
      this.rebuildSlots(side);
      if (ip) for (const p of this.squads[side]) p.ip = this.profile(p);
      if (ip === (this.side === side)) this.refresh(side);
      return true;
    }
    fit(p, ip = true) {
      return Planning.fit(p, this.slot(p, ip).pos, this.role(p, ip), ip);
    }
    applyPlan(side, draft) {
      // Only the selected team's assignments, role choices and familiarity
      // are editable on this board. Commit them together, refreshing once.
      const active = side === this.side;
      const signature = () =>
        this.squads[side]
          .map((p) => {
            const z = this.slot(p, active);
            return [z.pos, z.y, z.d, this.role(p, active), p.familiarity[z.pos]].join('/');
          })
          .join('|');
      const before = signature();
      this.layouts[side] = Planning.layouts(FORMS, draft.layouts[side]);
      for (const phase of ['attack', 'defend']) this.teams[side][phase] = draft.teams[side][phase];
      this.rebuildSlots(side);
      for (const p of this.squads[side]) {
        const q = draft.players[p.id];
        p.attackingSetup.roles = { ...q.attackingSetup.roles };
        p.defendingSetup.roles = { ...q.defendingSetup.roles };
        p.familiarity = { ...q.familiarity };
        p.ip = this.profile(p);
      }
      if (before !== signature()) this.refresh(side);
    }
    role(p, ip = p.s === this.side) {
      return ip ? Tactics.roleName(this.slot(p, true).pos, p.attackingSetup) : Defence.role(this, p);
    }
    profile(p) {
      return Tactics.resolve(this.teams[p.s], this.slot(p, true).pos, p.attackingSetup, p.trait);
    }
    configuration(lineups) {
      // Instructions belong to tactical slots. Personal edits follow a player if the XI changes.
      const clubs = this.fixture === 'clubs';
      const xi = clubs && lineups ? [0, 1].map((s) => Clubs.startingXI(s, lineups[s])) : this.squads;
      const people =
        clubs && lineups
          ? xi.flat().map((q) => this.players.find((p) => p.playerId === q.playerId))
          : this.players;
      return {
        fixture: this.fixture,
        ...(this.forwardMovement && { forwardMovement: true }),
        ...(clubs && { roleSpacing: this.roleSpacing }),
        ...(clubs && { attackingStage: this.attackingStage }),
        ...(clubs && { lineups: xi.map((side) => side.map((p) => p.playerId)) }),
        ...(clubs && { clubs: this.clubIds.slice() }),
        teams: this.teams.map((t) => ({ ...t })),
        attacking: this.players.map((p) => Tactics.setup(p.attackingSetup)),
        defending: this.players.map((p) => ({ ...p.defendingSetup, roles: { ...p.defendingSetup.roles } })),
        traits: people.map((p) => p?.trait),
        skills: people.map((p) => p && skillProfile(p)),
        familiarity: people.map((p) => p && { ...p.familiarity }),
        layouts: this.layouts.map((r) => Planning.layouts(FORMS, r)),
        vary: this.vary,
      };
    }
    setDefender(p, cfg) {
      this.setPlayer(p, cfg);
    }
    applyPlayers(changes) {
      const edited = new Set();
      for (const [id, settings] of changes) {
        const p = this.players[id];
        if (this.setPlayer(p, settings, true)) edited.add(p.s);
      }
      for (const side of edited) this.refresh(side);
    }
    setPlayer(p, cfg, batch = false) {
      const a = this.slot(p, true).pos,
        d = this.slot(p, false).pos,
        def = p.defendingSetup,
        ip = p.attackingSetup;
      const before = JSON.stringify(ip),
        oldDef = JSON.stringify(def),
        oldTrait = p.trait;
      if (Tactics.TRAITS.includes(cfg.trait)) p.trait = cfg.trait;
      const skillsChanged = assignSkills(p, cfg.skills);
      const activePos = this.slot(p).pos,
        familiarBefore = p.familiarity[activePos];
      if (cfg.familiarity)
        for (const pos of Object.keys(p.familiarity)) {
          const value = cfg.familiarity[pos];
          if (Number.isInteger(value) && value >= 1 && value <= 20) p.familiarity[pos] = value;
        }
      if (INSTRUCTIONS.includes(cfg.instruction) && cfg.instruction !== p.instruction) {
        p.instruction = cfg.instruction;
        if (cfg.instruction === 'Press more') def.intensity = 'More often';
        else if (Tactics.PLAYER.runs.includes(cfg.instruction)) ip.runs = cfg.instruction;
        else if (Tactics.PLAYER.risk.includes(cfg.instruction)) ip.risk = cfg.instruction;
      }
      if (Tactics.roles(a).includes(cfg.inRole) && cfg.inRole !== this.role(p, true))
        ip.roles[a] = cfg.inRole;
      for (const [k, items] of Object.entries(Tactics.PLAYER))
        if (items.includes(cfg.attack?.[k])) ip[k] = cfg.attack[k];
      if (Defence.roles(d).includes(cfg.role) && cfg.role !== this.role(p, false)) def.roles[d] = cfg.role;
      for (const [k, values] of Object.entries(Defence.PLAYER)) if (values.includes(cfg[k])) def[k] = cfg[k];
      if (Number.isInteger(cfg.markNo) && cfg.markNo >= 2 && cfg.markNo <= 11) def.markNo = cfg.markNo;
      if (Object.values(FORMS).some((f) => Object.values(f).some((slot) => slot.pos === cfg.markPos)))
        def.markPos = cfg.markPos;
      p.ip = this.profile(p);
      const changed =
        skillsChanged ||
        familiarBefore !== p.familiarity[activePos] ||
        oldTrait !== p.trait ||
        (this.side === p.s ? before !== JSON.stringify(ip) : oldDef !== JSON.stringify(def));
      if (changed && !batch) this.refresh(p.s);
      return changed;
    }
    event(text, side = this.side, kind = 'play') {
      this.events.unshift({ t: this.t, text, side, kind });
      if (this.events.length > 65) this.events.pop();
    }
    kickoff(side) {
      if (this.attackingStage) Runs.clear(this);
      this.rest = null;
      this.exchange = null;
      this.exchangeAfter = 0;
      this.transition = null;
      this.side = side;
      this.lastRegain = -Infinity;
      this.gainedAt = this.t - 4;
      this.defence = null;
      this.lastPassBack = false;
      for (const p of this.active) {
        Defence.resetPlayer(p);
        p.spacing = null;
      }
      this.stop = null;
      Object.assign(this.ball, { x: 52.5, y: 34, z: 0, vx: 0, vy: 0, owner: null, flight: null });
      const planned = this.layouts[side].attack[this.teams[side].attack]?.[8] ?? 9;
      const kickShirt = this.squads[side][planned - 1].sentOff
        ? this.onField[side].slice(1).sort((a, b) => this.slot(b).d - this.slot(a).d)[0].n
        : planned;
      for (const p of this.active) {
        const a = this.slot(p),
          g = p.n === 1,
          atk = p.s === side;
        let x = g ? 5 : 16 + a.d * (atk ? 31 : 26),
          y = 34 + a.y * 0.94;
        if (atk && p.n === kickShirt) {
          x = 52.1;
          y = 34;
        } else if (atk && a.d > 0.82 && Math.abs(a.y) < 10) {
          x = 45;
          y = 34 + a.y;
        }
        const v = world(p.s, x, y);
        resetMotion(p, p.s ? Math.PI : 0);
        Object.assign(p, v, {
          target: v,
          anchor: v,
          thinkAt: this.t,
          plan: null,
          options: [],
          previous: null,
        });
      }
      const start = this.squads[side][kickShirt - 1];
      this.receive(start, null);
      this.updateShape(true);
      for (const p of this.active) if (p !== start) this.offBall(p);
      this.onBall(start, true);
      setKicker(start);
      start.readyAt = this.t + 1.05;
      this.event(this.teamNames[side] + ' kick off', side, 'start');
    }
    // The receiver can see the source of an incoming pass when facing
    // against its velocity. Running with it reduces the relative impact.
    touchProfile(p, f, context = 'ground', duel = null) {
      const b = this.ball;
      const pressure = receptionPressure(this, p);
      const pace = Math.hypot(b.vx, b.vy);
      const dx = pace > 0.1 ? b.vx / pace : 0,
        dy = pace > 0.1 ? b.vy / pace : 0;
      const blind = (1 + dx * Math.cos(p.facing) + dy * Math.sin(p.facing)) / 2;
      const stride = Math.hypot(p.vx, p.vy) / 8;
      const flow = (p.vx * dx + p.vy * dy) / 8;
      const speed = clamp((pace - 7) / 18, 0, 1.25);
      const reach = clamp((dist(b, p) - 0.7) / 0.7, 0, 1);
      const height = clamp(b.z / 2, 0, 1.25);
      const cushion = context === 'cushion';
      const crossing = !!f.decision?.crossing;
      const skill = (p.firstTouch * 0.5 + p.technique * 0.3 + p.composure * 0.2 - 13) / 10;
      const load =
        0.045 +
        speed * (0.34 + 0.17 * blind) +
        0.2 * pressure +
        0.17 * stride -
        0.105 * flow +
        0.12 * (1 - p.energy) +
        0.09 * reach +
        0.15 * height +
        (crossing ? 0.05 : 0) +
        (cushion ? 0.06 : 0) +
        (duel?.contested ? 0.08 : 0);
      const difficulty = clamp(load * (1 - 0.52 * skill), 0.02, 1.35);
      // A defender who reaches the lane may still only get a foot to the ball.
      const rival = p.s !== this.side;
      const interception = rival ? 0.27 + 0.2 * difficulty + (crossing ? 0.09 : 0) : 0;
      const loss = clamp(0.0025 + 0.126 * difficulty * difficulty + interception, 0, 0.83);
      const stretch = (1 - loss) * clamp(0.012 + 0.42 * difficulty ** 1.45, 0, 0.82);
      return { pressure, pace, difficulty, loss, stretch, height, rival };
    }
    resolveTouch(p, f, context = 'ground', duel = null, profile = this.touchProfile(p, f, context, duel)) {
      const { pressure, pace, difficulty, loss, stretch, height, rival } = profile;
      const roll = this.actionRolls.reception[p.id]();
      const severity = (roll - (1 - loss)) / loss;
      const outcome =
        roll >= 1 - loss
          ? rival || severity >= 0.76
            ? 'deflected'
            : 'heavy'
          : roll >= 1 - loss - stretch
            ? 'stretched'
            : 'clean';
      const delay =
        outcome === 'clean'
          ? 0.135 + difficulty * 0.13 + height * 0.19
          : outcome === 'stretched'
            ? 0.335 + difficulty * 0.23 + height * 0.19
            : 0;
      return {
        t: this.t,
        context,
        outcome,
        delay,
        pressure,
        pace,
        difficulty,
        severity: Math.max(0, severity),
      };
    }
    // Retain the original contact position. Exponential drag makes the
    // remaining travel converge to the intended loose-ball distance.
    knockOn(p, dx, dy, distance, label) {
      const b = this.ball;
      const x = p.x + dx * distance,
        y = p.y + dy * distance;
      const drag = 0.092;
      this.rebound(p, ((x - b.x) * drag) / STEP, ((y - b.y) * drag) / STEP, label, 'play');
      Object.assign(b.flight, { x, y, rollDrag: drag, peak: 0.11 });
    }
    controlPass(p, f, context, duel = null, profile = undefined) {
      const contact = this.resolveTouch(p, f, context, duel, profile);
      const rival = p.s !== this.side;
      contact.canRedirect = !rival && !f.air && !f.decision?.restart && this.ball.z < 0.35;
      p.previous = rival ? null : f.from;
      if (contact.outcome === 'clean' || contact.outcome === 'stretched') {
        this.receive(p, f, false, false, contact);
        return;
      }
      p.lastControl = contact;
      p.previous = null;
      p.thinkAt = this.t;
      const b = this.ball,
        severity = contact.severity;
      const incoming = contact.pace > 0.1 ? Math.atan2(b.vy, b.vx) : p.facing;
      const side = b.y < H / 2 ? -1 : 1;
      if (contact.outcome === 'heavy') {
        const angle = incoming + (severity - 0.38) * 1.25;
        this.knockOn(
          p,
          Math.cos(angle),
          Math.sin(angle),
          1.45 + severity * 1.95,
          p.last + ' takes a heavy touch',
        );
      } else if (rival) {
        // An intervention can block a pass without giving the defender
        // possession. In front of goal, direct it away from the centre.
        const deep = local(p.s, p).x < 20;
        const vx = deep ? (p.s ? -1 : 1) * (6 + severity * 8) : b.vx * (severity - 0.35);
        this.rebound(p, vx, b.vy * 0.4 + side * (10 + severity * 10), p.last + ' cuts out the pass', 'play');
      } else {
        const angle = incoming + side * (0.56 + (severity - 0.76) * 3.2);
        const pace = clamp(contact.pace * 0.46, 4, 13);
        this.rebound(
          p,
          Math.cos(angle) * pace,
          Math.sin(angle) * pace,
          p.last + ' deflects the pass',
          'play',
        );
      }
      if (duel) {
        duel.outcome = 'Loose header';
        b.flight.second = duel;
      }
    }
    spillDribble(p, dx, dy, severity) {
      const pace = Math.hypot(p.vx, p.vy);
      const pressure = receptionPressure(this, p);
      p.lastControl = { t: this.t, context: 'dribble', outcome: 'spill', delay: 0, pace, pressure };
      this.knockOn(p, dx, dy, 2.1 + 0.9 * severity, p.last + ' loses control on the dribble');
      this.ball.flight.lostBy = p.id;
      p.touch = p.trap = null;
      p.thinkAt = this.t;
    }
    receive(p, flight, restart = false, immediate = false, control = null) {
      if (p.sentOff) return;
      if (this.owner?.setForRestart) this.owner.setForRestart = false;
      p.setForRestart = false;
      if (this.advantage && !restart) {
        const lost = p.s === this.advantage.side;
        Rules.settle(this, !lost);
        if (lost) return;
      }
      if (flight?.restartEntry)
        flight.restartEntry.outcome = p.s === flight.restartEntry.side ? 'Retained' : 'Intercepted';
      const changed = this.side !== p.s;
      if (this.attackingStage >= 23) Runs.received(this, p, flight);
      if (this.attackingStage && (changed || restart)) Runs.clear(this);
      if (flight?.second && !restart) {
        const record = flight.second;
        record.second = p.id;
        record.secondAt = this.t;
        this.stats[p.s].secondBalls++;
        this.event(p.last + ' wins the second ball', p.s, 'play');
      }
      this.analytics?.receive(this, p, flight, restart);
      if (flight?.kind === 'pass') {
        if (!changed) this.stats[p.s].completed++;
        else {
          this.stats[p.s].intercepts++;
          this.event(p.last + ' intercepts the pass', p.s);
        }
      }
      if (changed) {
        // Preserve where players actually were when the ball changed hands.
        // Formation changes never move the shirts at the moment of a regain.
        const rest = this.rest;
        const retreat = this.onField[this.side].filter(
          (q) =>
            q.duty?.exchange ||
            (q.duty?.intent === 'run' && q.ip.group !== 'ST') ||
            rest?.step === q.id ||
            (rest && q.ip.group === 'FB' && local(q.s, q).x > this.shapes[q.s].deep + 10),
        );
        this.transition = {
          s: p.s,
          expires: this.t + 3.2,
          first: true,
          outlets: this.onField[p.s]
            .filter((q) => q !== p && q.assignment?.outlet && dist(q, q.assignment.target) < 12)
            .map((q) => ({ id: q.id, target: { ...q.assignment.target } })),
          recover: retreat.map((q) => q.id),
          rotation: rest && {
            line: rest.line,
            screen: rest.screen,
            s: this.side,
            shape: rest.shape,
            flanks: retreat
              .filter((q) => q.ip.group === 'FB')
              .map((q) => ({
                id: q.id,
                side: Math.sign(this.slot(q, true).y),
                x: q.x,
                y: q.y,
              })),
          },
        };
        this.rest = null;
        this.exchange = null;
        this.exchangeAfter = this.t + 0.9;
        this.side = p.s;
        this.gainedAt = this.t;
        if (this.roleSpacing) for (const q of this.active) q.spacing = null;
        if (!restart) {
          this.lastRegain = this.t;
          this.stats[p.s].regains++;
          if (local(p.s, p).x >= 70) this.stats[p.s].highWins++;
        }
        for (const teammate of this.active)
          teammate.thinkAt =
            this.t +
            0.07 +
            this.rolls[teammate.id]() * 0.27 +
            (20 - teammate.familiarity[this.slot(teammate).pos]) * 0.012;
      }
      if (restart) {
        this.rest = null;
        this.exchange = null;
        this.exchangeAfter = 0;
        this.transition = null;
        this.lastRegain = -Infinity;
        this.gainedAt = this.t - 5;
        // A dead ball ends the former press and any outstanding lane claims.
        this.defence = null;
        for (const q of this.active) {
          q.assignment = null;
          q.duty = null;
          q.spacing = null;
        }
      }
      for (const d of this.active) if (d.commit) defensive.abort(this, d);
      this.ball.owner = p.id;
      p.touch = null;
      p.lastControl = control;
      // Keep the actual point of contact, including the height of a cushion.
      // The foot takes the ball in over the following live ticks.
      // A loose-ball recovery already won the race. Cushion it at the
      // recovery point without rolling another pass or crediting a reception.
      const pickup = flight?.kind === 'loose' && p.n !== 1 && !immediate && !restart;
      const delay = control?.delay ?? (pickup ? 0.16 + this.ball.z * 0.115 : 0);
      p.trap =
        delay > 0
          ? {
              dx: this.ball.x - p.x,
              dy: this.ball.y - p.y,
              z: this.ball.z,
              vx: this.ball.vx - p.vx,
              vy: this.ball.vy - p.vy,
              delay,
              until: this.t + delay,
            }
          : null;
      p.receivedAt = this.t;
      this.replan = true;
      if (changed) this.lastPassBack = false;
      this.ball.flight = null;
      if (!p.trap) this.ball.z = 0;
      this.lastTouch = p.id;
      p.touches++;
      p.thinkAt = this.t;
      p.plan = null;
      const recovery = this.t - this.gainedAt < 3.2 ? this.teams[p.s].regain : 'Balanced';
      const wait = recovery === 'Counterattack' ? 0.78 : recovery === 'Secure possession' ? 1.18 : 1;
      const time = clamp((nearest(p, this.onField[1 - p.s]) - 2) / 8, 0, 1);
      const scan = p.n === 1 ? 2.4 : time * (local(p.s, p).x < 70 ? 1.35 : 0.32);
      const settling = control ? control.delay - 0.15 : 0;
      p.readyAt =
        this.t +
        (0.38 + scan + settling + (20 - p.control) * 0.038 + this.rolls[p.id]() * 0.35) *
          p.ip.wait *
          wait *
          (1 - lateUrgency(this, p.s) * 0.14);
      p.pressUntil = this.t + 0.085 + (p.control / 20) * 0.05;
      if (p.trap) p.readyAt = Math.max(p.readyAt, p.trap.until);
      if (control?.outcome === 'stretched') p.pressUntil = this.t + STEP;
      if (!immediate) this.syncBall();
    }
    syncBall() {
      const p = this.owner;
      if (!p) return;
      defensive.touchBall(this, p);
    }
    setTactics(side, patch, initial = false) {
      const t = this.teams[side],
        prev = { ...t };
      Object.assign(t, Pieces.settings(patch));
      for (const k of ['attack', 'defend'])
        if (typeof patch[k] === 'string' && Object.hasOwn(FORMS, patch[k])) t[k] = patch[k];
      for (const k of ['width', 'defWidth', 'line', 'press', 'risk'])
        if (Number.isFinite(patch[k])) t[k] = clamp(patch[k], 0, 100);
      for (const [key, values] of Object.entries({ ...Defence.TACTICS, ...Tactics.TEAM }))
        if (values.includes(patch[key])) t[key] = patch[key];
      for (const k of ['stopShort', 'overlap']) if (typeof patch[k] === 'boolean') t[k] = patch[k];
      const edits = Object.keys(t).filter((k) => prev[k] !== t[k]);
      if (initial || !edits.length) return;
      if (edits.some((k) => Object.hasOwn(Pieces.defaults, k)) && this.stop?.piece)
        Pieces.prepare(this, this.stop);
      if (edits.every((k) => Object.hasOwn(Pieces.defaults, k))) return;
      if (edits.includes('attack') || edits.includes('defend')) this.rebuildSlots(side);
      const isDefence = (k) =>
        Object.hasOwn(Defence.TACTICS, k) || ['press', 'line', 'defWidth', 'defend', 'stopShort'].includes(k);
      if (edits.some((k) => !isDefence(k))) for (const p of this.squads[side]) p.ip = this.profile(p);
      if (edits.some((k) => isDefence(k) === (side !== this.side))) this.refresh(side);
    }
    // An edit cannot cancel a kick, draw a new choice for the carrier, or change
    // the opponent's decision clocks. Off-ball roles refresh on the edited side.
    refresh(side) {
      if (this.attackingStage && (side == null || side === this.side)) Runs.clear(this);
      if (side == null || side === this.side) this.rest = null;
      if (this.transition?.rotation?.s === side) this.transition.rotation = null;
      if (this.ended || this.stop) return;
      this.updateShape(false, side);
      for (const p of side == null ? this.active : this.onField[side]) {
        if (p !== this.owner && !p.commit && this.ball.flight?.to !== p.id) this.offBall(p);
      }
    }
    updateShape(reset = false, editedSide) {
      if (editedSide == null) this.replan = false;
      const block = defensive.teamBlock(this, 1 - this.side, local(1 - this.side, this.ball));
      for (const s of [0, 1]) {
        if (editedSide != null && s !== editedSide) continue;
        const a = s === this.side,
          t = this.teams[s],
          b = local(s, this.ball),
          squad = this.onField[s];
        const rivals = this.onField[1 - s].map((d) => local(s, d).x).sort((x, y) => y - x);
        const limit = Math.max(52.5, rivals[1], b.x);
        const deep = a
          ? clamp(0.7 * b.x - 4 + (Tactics.TEAM.mentality.indexOf(t.mentality) - 3) * 1.5, 11, 64)
          : block.depth;
        const span = a ? clamp(42 - (b.x - 40) * 0.21, 28, 43) : block.span;
        let anchors;
        if (a) {
          const unit = organise(this, s, b, deep, span, limit);
          this.rest = unit.rest;
          anchors = unit.anchors;
          this.attackPhase = unit.state;
        } else {
          anchors = {};
          for (const p of squad) {
            p.duty = null;
            const slot = this.slot(p, false);
            if (p.n === 1) {
              const keeperRole = this.role(p, false);
              const sweep = keeperRole === 'Sweeper keeper';
              const depth =
                keeperRole === 'Line keeper'
                  ? clamp(1 + (b.x - 12) * 0.035, 1, 4)
                  : clamp(1.5 + (b.x - 12) * (sweep ? 0.146 : 0.094), 1.5, sweep ? 17 : 15);
              anchors[1] = world(s, depth, 34 + clamp(((b.y - 34) * depth) / Math.max(3, b.x), -3.15, 3.15));
              continue;
            }
            const [x, y] = defensive.adjustAnchor(this, p, slot, block, b, deep + span * slot.d, 34 + slot.y);
            anchors[p.n] = world(s, clamp(x, 3, 95), clamp(y, 3, 65));
          }
        }

        // Nearby members of the same line affect spacing. Bound their influence so a
        // single press or run cannot pull the whole team out of position.
        const partners = a && this.rest?.coordinated ? this.rest.line.map((id) => this.players[id].n) : null;
        for (const p of squad) {
          const line = partners?.includes(p.n) ? partners : this.slot(p).line,
            i = line.indexOf(p.n);
          const target = { ...anchors[p.n] };
          for (const n of [line[i - 1], line[i + 1]]) {
            if (!n) continue;
            const q = this.squads[s][n - 1],
              base = anchors[n];
            target.x += 0.14 * clamp(q.x - base.x, -6, 6);
            target.y += 0.13 * clamp(q.y - base.y, -7, 7);
          }
          const recognition = 1 - (20 - p.familiarity[this.slot(p).pos]) * 0.018;
          const movement = reset ? 1 : (a ? 0.41 : 0.28 + p.positioning * 0.01) * recognition;
          p.anchor = point(lerp(p.anchor.x, target.x, movement), lerp(p.anchor.y, target.y, movement));
        }
        this.shapes[s] = { limit, deep, span };
      }
      if (editedSide !== this.side) defensive.pickAssignments(this, block);
    }
    choose(p, options, temp = 5, ranked = false) {
      const r = this.rolls[p.id];
      options.sort((a, b) => b.score - a.score);
      let total = 0;
      for (const o of options) {
        const eligible = !ranked || options[0].score - o.score <= 4;
        const weight =
          this.vary && eligible ? Math.exp((o.score - options[0].score) / temp) : Number(o === options[0]);
        total += weight;
        o.prob = weight;
      }
      let roll = r(),
        pick = options[0];
      for (const o of options) {
        o.prob /= total;
        roll -= o.prob;
        if (roll <= 0) {
          pick = o;
          roll = 2;
        }
      }
      const job = this.side === p.s ? p.duty?.reason : p.assignment?.why;
      const phase = this.side === p.s ? this.attackPhase : this.defence?.trigger;
      for (const o of options) o.context = { role: this.role(p), phase, job };
      p.options = options;
      p.plan = pick;
      p.target = pick.target;
      p.decisionAt = this.t;
      return pick;
    }
    offBall(p) {
      const s = p.s,
        mates = this.onField[s],
        rivals = this.onField[1 - s],
        rng = this.rolls[p.id],
        a = p.anchor;
      const b = this.ball,
        slot = this.slot(p),
        inAttack = s === this.side;
      const here = local(s, p),
        home = local(s, a),
        at = local(s, b),
        gap = dist(p, b),
        f = b.flight;
      const ip = p.ip,
        hold = ip.hold || ip.short,
        runs = ip.forward;
      const prev = p.plan?.type;
      const interval = (0.24 + 0.018 * (20 - p.decisions) + rng() * 0.2) * (inAttack ? ip.wait : 1);
      p.thinkAt = this.t + interval + (20 - p.familiarity[slot.pos]) * 0.009;
      if (f?.air && f.age <= f.duration + 0.1 && p.recoverUntil <= this.t) {
        const { keeper, marker, cover, support, meeting, intercept, coverSpot, supportSpot } = f.air;
        const coming = keeper && keeper.action !== 'Stay';
        let job;
        if (keeper?.id === p.id)
          job = opt(
            coming ? 'aerial' : 'keeper',
            coming ? keeper.action + ' the cross' : 'Set for the header',
            100,
            keeper.at,
            keeper.reason,
          );
        else if (p.id === support)
          job = opt(
            'support',
            'Read the knockdown',
            100,
            supportSpot,
            'Stay underneath the first contact and prepare for a layoff or clearance.',
          );
        else if (p.id === cover)
          job = opt(
            'cover',
            'Cover the second ball',
            100,
            coverSpot,
            'Protect the goal side of the aerial contest and react to a loose header.',
          );
        else if (p.id === marker)
          job = opt(
            coming ? 'mark' : 'aerial',
            coming ? 'Protect the keeper’s run' : 'Attack the dropping ball',
            100,
            intercept,
            coming
              ? 'The keeper has called. Stay with the runner and leave the route clear.'
              : 'Meet the descending ball at a reachable height before the intended receiver.',
          );
        else if (p.id === f.to)
          job = opt(
            'aerial',
            'Challenge in the air',
            100,
            meeting,
            'Time the run and jump to direct the first touch.',
          );
        if (job) {
          this.choose(p, [job]);
          p.thinkAt = Math.min(this.t + 0.2, this.t + Math.max(STEP, f.duration - f.age + 0.1));
          return;
        }
      }
      if (f && f.to === p.id && f.kind === 'pass') {
        const dest = point(f.x, f.y);
        this.choose(p, [
          opt(
            'receive',
            'Meet the pass',
            100,
            dest,
            'The ball is travelling toward you. Arrive before the nearest defender.',
          ),
        ]);
        return;
      }
      if (p.n === 1) {
        const danger = at.x < 25,
          active = f?.kind === 'shot' && !inAttack;
        const position = active ? keeperTarget(p, f) : a;
        const opts = [
          opt(
            'keeper',
            active ? 'React to shot' : inAttack && p.duty ? p.duty.action : 'Guard the goal',
            active ? 99 : 78,
            position,
            active
              ? 'Move to the interception point and time the dive as the ball arrives.'
              : p.duty?.reason ||
                  'Stay between the ball and the centre of goal. Adjust depth with the back line.',
          ),
        ];
        if (
          !inAttack &&
          danger &&
          !active &&
          Math.abs(at.y - 34) < 12 &&
          at.x < (this.role(p, false) === 'Line keeper' ? 8 : 17) &&
          nearest(b, mates, p) > 3.4
        )
          opts.push(
            opt(
              'rush',
              'Narrow the angle',
              75 + (20 - at.x) * 1.2 + (this.role(p, false) === 'Sweeper keeper' ? 8 : 0),
              world(s, clamp(at.x * 0.38, 2, 6), 34 + (at.y - 34) * 0.38),
              'The attacker is close enough to threaten the goal. Move out to reduce the angle.',
            ),
          );
        this.choose(p, opts, 4);
        return;
      }
      if (!inAttack && defensive.decide(this, p)) return;
      if (inAttack && p.run && Runs.move(this, p, opt)) return;
      const back = slot.d < 0.36;
      const wing = /^(LW|RW|LM|RM)$/.test(slot.pos),
        full = /^(RB|LB|LWB|RWB)$/.test(slot.pos);
      const drift = dist(p, a),
        shape = 67 + Math.min(14, drift * 1.15) + (hold ? 18 : 0) + (prev === 'shape' ? 3 : 0);
      let action = 'Hold formation',
        reason = 'Keep a useful distance from the adjacent players as the team shifts with the ball.';
      if (
        inAttack &&
        full &&
        p.duty?.canRun &&
        !hold &&
        home.x > this.shapes[s].deep + 15 &&
        here.x < home.x + 4
      ) {
        action =
          (slot.y > 0 ? this.teams[s].rightRun : this.teams[s].leftRun) === 'Underlap'
            ? 'Underlap inside'
            : 'Overlap out wide';
        reason =
          'The attack has moved upfield. Give the winger room to come inside by advancing along the touchline.';
      } else if (drift > 8 && home.x > here.x + 5) {
        action = inAttack ? 'Push up in support' : 'Step up with the line';
        reason =
          'The team has shifted forward. Close the ' +
          Math.round(home.x - here.x) +
          ' m gap in depth to the role anchor.';
      } else if (drift > 8) {
        action = 'Recover position';
        reason =
          'Move ' + Math.round(drift) + ' m back toward the assigned lane to restore the team’s spacing.';
      } else if (inAttack && wing && this.teams[s].overlap && Math.abs(home.y - 34) < 19) {
        action = 'Move inside';
        reason = 'A wide teammate is advancing. Leave the outside lane free and offer an inside pass.';
      } else if (slot.pos === 'CB') {
        action = 'Hold the line';
        reason = 'Stay level with the other centre-back and protect the space behind midfield.';
      } else if (slot.pos === 'DM') {
        action = 'Screen the defence';
        reason = 'Shift across behind the ball to close the space left by a forward run.';
      }
      if (inAttack && p.duty) {
        reason = p.duty.reason;
        if (hold) action = ip.short ? 'Drop to receive' : 'Hold position';
        if (p.duty.action) action = p.duty.action;
      }
      const intent = p.duty?.intent;
      const opts = [opt('shape', action, shape + (hold ? 4 : 0) + (intent === 'stay' ? 9 : 0), a, reason)];
      if (inAttack) {
        const limit = this.shapes[s].limit;
        // Two support angles. A receiver values open space and a clear passing lane.
        const sign = home.y >= at.y ? 1 : -1;
        let best = null;
        for (const [dx, dy] of [
          [-4, sign * 6],
          [3, -sign * 4],
          [1, sign * 3],
        ]) {
          const dest = world(s, Math.min(limit - 0.65, home.x + dx), clamp(home.y + dy, 2.5, 65.5));
          const open = nearest(dest, rivals),
            span = dist(dest, b),
            friends = nearest(dest, mates, p);
          const value =
            Math.min(10, open) +
            Math.min(6, friends) +
            5 * clamp(passWindow(b, dest, rivals, 18), -0.7, 1) -
            0.26 * Math.abs(span - 14) -
            Spacing.cost(this, p, dest);
          if (!best || value > best.value) best = { value, dest };
        }
        if (intent !== 'stay' && (intent !== 'run' || best.value > 12))
          opts.push(
            opt(
              'offer',
              'Show for a pass',
              55 +
                (intent === 'show' ? 5 : 0) +
                best.value +
                (prev === 'offer' ? 5 : 0) -
                (back ? 7 : 0) +
                (ip.short ? 11 : 0) +
                (ip.roaming ? 4 : 0) +
                (p.trait === 'Finds pockets' ? 4 : 0) +
                (ip.special === 'maker' ? 3 : 0) -
                (ip.hold ? 11 : 0),
              best.dest,
              'Move into a clearer passing lane while keeping enough room to turn on the first touch.',
            ),
          );
        if (
          !hold &&
          p.duty?.canRun !== false &&
          (!p.run || p.duty?.partner != null) &&
          ((!back && !full) || full || ip.special === 'wideCB') &&
          this.attackPhase !== 'Secure possession'
        ) {
          const dest = world(
            s,
            Math.min(100, limit - 0.3, intent === 'run' && !full ? home.x : Math.max(home.x, here.x) + 7),
            clamp(
              full || intent === 'run' || ip.source.width === 'Player' ? home.y : home.y - sign * 3,
              3,
              65,
            ),
          );
          const space = nearest(dest, rivals);
          opts.push(
            opt(
              'run',
              intent === 'run'
                ? action
                : full
                  ? (slot.y > 0 ? this.teams[s].rightRun : this.teams[s].leftRun) === 'Underlap'
                    ? 'Underlap inside'
                    : 'Run beyond the winger'
                  : 'Run into space',
              54 +
                (intent === 'run' ? 8 : 0) +
                (intent === 'run' ? 0 : -Spacing.cost(this, p, dest)) +
                (p.offTheBall - 14) * 0.5 +
                Math.min(11, space) +
                (prev === 'run' ? 6 : 0) +
                (runs ? 13 : 0) +
                (p.trait === 'Runs in behind' ? 5 : 0) +
                (p.trait === 'Loves overlaps' && full ? 5 : 0) +
                (this.attackPhase === 'Counterattack' ? 7 : 0) +
                (slot.pos === 'ST' ? 9 : 0) +
                (at.x > 54 ? 5 : 0) -
                (ip.special === 'maker' ? 4 : 0) -
                (dist(dest, b) > 34 ? 12 : 0),
              dest,
              intent === 'run' ? reason : 'Attack the gap ahead and time the run against the defensive line.',
            ),
          );
        }
      }
      // A role can put its anchor on the same route as a forward run.
      // The shape choice still uses the lower, distance-based movement speed.
      if (opts.some((o) => o.type === 'run' && o.label === action)) {
        opts[0].label = 'Move into shape';
        opts[0].why = 'Keep the team’s spacing by moving toward the role anchor at a steady pace.';
      }
      this.choose(p, opts, 3.6 + (18 - p.decisions) * 0.12);
    }
    // Decide the weight before evaluating the lane or asking a runner to meet it.
    passWeight(p, q, d, pressure) {
      const forward = (q.x - p.x) * (p.s ? -1 : 1);
      const feet = q.ip.receive === 'To feet';
      const space = !feet && q.ip.receive === 'Into space' && forward > 2;
      const direct = p.ip.distance > 0 || this.teams[p.s].build === 'Bypass the press';
      if (d > 30 && forward > 8 && direct && (q.ip.special === 'target' || pressure > 0.5))
        return { weight: 'Lofted', speed: Math.min(23, 15 + 0.16 * d) };
      if (pressure < 0.48 && (d < 8 || (feet && d < 16) || (p.ip.special === 'hold' && !space && d < 12)))
        return { weight: 'Soft', speed: 9 + 0.35 * d };
      if (d > 26 || (d > 10 && (pressure > 0.55 || (space && (d > 17 || p.ip.special === 'maker')))))
        return { weight: 'Driven', speed: Math.min(26, 17.5 + 0.26 * d) };
      return { weight: 'Normal', speed: Math.min(21, 12.5 + 0.33 * d) };
    }
    // Independent longitudinal and lateral errors, measured in the pass frame.
    deliveryError(p, o, d, pressure) {
      const draw = this.actionRolls.delivery[p.id];
      const sample = () => draw() + draw() + draw() - 1.5;
      const skill = 0.5 * p.passing + 0.3 * p.technique + 0.2 * p.composure;
      const spread =
        d *
        (0.046 +
          (20 - skill) * 0.008 +
          pressure * (0.13 - 0.003 * p.composure) +
          (o.body?.strain || 0) * 0.061);
      const risk = (o.oneTouch ? 1.16 : 1) * (o.weight === 'Driven' ? 1.07 : o.weight === 'Soft' ? 0.83 : 1);
      return {
        weightError: clamp(sample() * spread * risk * (o.intoSpace ? 1.32 : 1), -d * 0.42, d * 0.42),
        directionError: sample() * spread * risk,
      };
    }
    redirectChance(p, o) {
      const c = p.lastControl;
      if (
        !c ||
        c.t !== this.t ||
        c.context !== 'ground' ||
        c.outcome !== 'clean' ||
        o.type !== 'pass' ||
        o.header ||
        o.crossing ||
        o.restart ||
        o.highTarget ||
        o.weight === 'Lofted' ||
        !o.body ||
        o.body.angle > 72 ||
        o.body.strain > 0.55 ||
        o.margin < 0.06 ||
        c.pace > 24
      )
        return 0;
      const q = this.players[o.to];
      if (
        !q ||
        q.sentOff ||
        q.s !== p.s ||
        q.n === 1 ||
        dist(p, o.target) > 19 ||
        nearest(o.target, this.onField[1 - p.s]) < 2.25
      )
        return 0;
      const skill = (p.technique + p.firstTouch + p.passing + p.composure) / 4;
      const support = o.delivery === 'Layoff' || o.to === p.previous || o.route?.link;
      return clamp(
        (skill - 8) * 0.057 +
          (support ? 0.17 : 0) -
          0.0025 * o.body.angle -
          0.15 * c.pressure -
          0.012 * Math.max(0, c.pace - 15),
        0,
        0.8,
      );
    }
    interceptChance(p, f, gap, reach) {
      const b = this.ball;
      const speed = Math.hypot(b.vx, b.vy);
      const dx = (b.x - p.x) / Math.max(0.05, gap),
        dy = (b.y - p.y) / Math.max(0.05, gap);
      const facing = dx * Math.cos(p.facing) + dy * Math.sin(p.facing);
      const closing = clamp((p.vx * dx + p.vy * dy) / 6, -1, 1);
      const reaction = clamp((f.age - 0.1) / 0.45, 0, 1);
      return clamp(
        0.65 +
          0.015 * p.defending +
          0.005 * (p.anticipation - 13) +
          0.09 * facing +
          0.09 * closing +
          0.09 * reaction -
          0.16 * (gap / reach) ** 2 -
          0.009 * (speed - 15),
        0.16,
        0.985,
      );
    }
    onBall(p, kick = false, restart = false) {
      const s = p.s,
        rng = this.rolls[p.id],
        t = this.teams[s],
        a = local(s, p);
      const rivals = this.onField[1 - s],
        goal = world(s, 104, 34);
      const pressure = clamp(1 - nearest(p, rivals) / 6, 0, 1);
      // A rushed follow-up inherits the difficulty of the touch. A player
      // who waits or takes a carry can recover their balance first.
      const controlStrain =
        p.lastControl?.outcome === 'stretched'
          ? (0.16 + p.lastControl.difficulty * 0.18) *
            clamp(1 - (this.t - p.lastControl.t) / (p.lastControl.delay + 0.35), 0, 1)
          : 0;
      const ip = p.ip;
      const late = lateUrgency(this, s) * 0.055;
      // A target with a defender at their back can play a short return or
      // protect the ball while help arrives. A free forward can turn normally.
      const pinned =
        ip.special === 'target' &&
        rivals.some((q) => dist(p, q) < 3 && local(s, q).x > a.x) &&
        (Math.cos(p.facing) * (s ? -1 : 1) < 0.4 || (p.previous != null && this.t - p.receivedAt < 1));
      const unsettled = this.t - this.lastRegain < 3.8 && this.attackPhase !== 'Counterattack';
      const patience = clamp(
        (0.5 - ip.risk) * 1.6 - ip.tempo * 0.18 - late * 6 + (unsettled ? 0.55 : 0),
        -1,
        1,
      );
      const support = this.onField[s].filter((q) => q !== p && q.n !== 1 && dist(p, q) < 18).length;
      // Reward finding the free side against a deep, crowded defence. Under
      // an advanced press look for an outlet beyond the first wave instead.
      const packed =
        this.defence.engage < 60 &&
        a.x > 63 &&
        rivals.filter((q) => q.n !== 1 && local(s, q).x > 69).length >= 6;
      const trappedDeep =
        this.defence.engage > 60 &&
        this.defence.engaged &&
        a.x < 42 &&
        rivals.filter((q) => dist(q, p) < 14).length >= 2;
      const risk = clamp(ip.risk + late, 0, 1);
      const lists = [],
        g = p.n === 1;
      const err = (20 - p.decisions) * 0.56 + pressure * (5.8 - p.composure * 0.2);
      const decisionNoise = () => (this.vary ? (rng() + rng() - 1) * err : 0);
      const scanRuns = this.attackingStage >= 23 && !kick && !g && !restart && !!this.attackPicture;
      const limit = this.attackingStage >= 23 ? Runs.lineAt(this, s) : this.shapes[s].limit;
      for (const q of this.onField[s]) {
        if (p === q) continue;
        const d = dist(p, q);
        if (d > (g ? 61 : 48) || d < 3 || (q.n === 1 && g)) continue;
        const qm = local(s, q),
          forward = qm.x - a.x;
        if (
          (!['Throw-in', 'Corner', 'Goal kick'].includes(restart) && qm.x > limit + 0.15 && qm.x > 52.5) ||
          (kick && forward > 1)
        )
          continue;
        const facing = ((q.x - p.x) * Math.cos(p.lookAngle) + (q.y - p.y) * Math.sin(p.lookAngle)) / d;
        const reach =
          18 + p.vision * 1.3 + (g ? 20 : 3) - Math.max(0, -facing) * pressure * (20 - p.anticipation);
        if (d > reach || (q.n === 1 && a.x > 38)) continue;
        const crossingZone =
          !kick &&
          !g &&
          restart !== 'Throw-in' &&
          a.x > 64 &&
          Math.abs(a.y - 34) > 14 &&
          qm.x > 80 &&
          Math.abs(qm.y - 34) < 14;
        const cutback = crossingZone && a.x > 91 && forward < -2;
        const early = t.finalThird === 'Early crosses' || ip.v.from === 'Early';
        const crossing = crossingZone && a.x >= (ip.v.from === 'Byline' ? 93 : early ? 65 : 76) && d > 8;
        const loft =
          crossing && !cutback
            ? t.delivery === 'Mixed'
              ? d > 23
                ? 'Floated'
                : 'Whipped'
              : t.delivery
            : 'Low';
        const deliveryPlan = !kick && !restart && !crossing ? this.passWeight(p, q, d, pressure) : null;
        const speed =
          deliveryPlan?.speed ??
          (restart === 'Throw-in'
            ? 14
            : crossing
              ? loft === 'Floated'
                ? 17
                : loft === 'Whipped'
                  ? 25
                  : 20
              : 13 + Math.min(11, d * 0.32));
        const highTarget =
          !crossing &&
          !kick &&
          !restart &&
          q.ip.special === 'target' &&
          forward > 14 &&
          d > 21 &&
          (ip.distance > 0 || (g && t.distribute === 'Forwards') || t.build === 'Bypass the press');
        const lifted = highTarget || deliveryPlan?.weight === 'Lofted';
        const eta = Math.max(d / speed, lifted ? Math.sqrt((8 * 3.1) / 9.81) : 0);
        const incoming = q.ip.receive;
        const intoSpace = incoming === 'Into space' && forward > 1;
        const projection = incoming === 'To feet' ? 0.23 : intoSpace ? 1.14 : 0.54 + 0.025 * p.vision;
        const route =
          scanRuns && !lifted && (!crossing || loft === 'Low')
            ? Runs.read(this, p, q, speed, pressure, facing)
            : null;
        const dest = route ? route.at : lead(q, Math.min(1.45, eta * projection));
        if (intoSpace && !route) dest.x = clamp(dest.x + (s ? -1 : 1) * Math.min(2.1, d * 0.09), 1, W - 1);
        const yGain = Math.abs(qm.y - 34) - Math.abs(a.y - 34);
        const margin = (route ? route.margin : passWindow(p, dest, rivals, speed)) + decisionNoise() * 0.025;
        const body = execution(p, dest, crossing ? 'cross' : 'pass', pressure, controlStrain);
        const clearance = nearest(dest, rivals);
        const bypass =
          !restart &&
          !kick &&
          !crossing &&
          forward > 13 &&
          d > 20 &&
          margin < -0.22 &&
          q.ip.group === 'ST' &&
          ip.distance >= 0 &&
          q.heading + q.jumpingReach >= 26 &&
          !intoSpace;
        const aerial = lifted || bypass || (crossing && loft !== 'Low');
        const aerialEdge = aerial ? (q.heading + q.jumpingReach - 26) * 0.012 : 0;
        const lane = !aerial ? margin : lerp(margin, (clearance - 2) * 0.15 + aerialEdge, 0.65);
        const chance = clamp(
          0.15 +
            0.84 / (1 + Math.exp(-lane / 0.22)) -
            0.002 * d -
            (18 - p.passing) * 0.012 -
            (crossing ? 0.09 : 0) -
            (kick || restart ? 0 : 0.035 * body.strain),
          0.04,
          0.98,
        );
        const through =
          forward > 9 &&
          (intoSpace || (route && !route.toFeet) || q.vx * (s ? -1 : 1) > 1.6) &&
          incoming !== 'To feet';
        const recycle = forward < -3 && d < 24 && clearance > 3;
        const switchPlay = Math.abs(qm.y - a.y) > 25 && (qm.y - 34) * (a.y - 34) < 0 && clearance > 5;
        const shootingChance = qm.x > 86 && Math.abs(qm.y - 34) < 15 && !g ? shotView(q, rivals, dest).xG : 0;
        const reward =
          23 +
          clamp(forward, -16, 22) * (0.59 + 0.65 * risk) -
          0.2 * yGain +
          Math.min(6, clearance) * 1.2 +
          45 * shootingChance;
        const cost = (1 - chance) * (31 - 13 * risk + (a.x < 40 ? 9 : 0));
        const response = packed
          ? switchPlay
            ? 10
            : recycle
              ? 7
              : crossing && clearance < 3
                ? -7
                : 0
          : trappedDeep
            ? forward > 15 && clearance > 3
              ? 10
              : clearance < 3
                ? -8
                : 0
            : 0;
        // Reward the observed run only when the passing lane is viable. A
        // proposed run alone is not evidence that the receiver has started.
        const release =
          (!scanRuns || !q.run) &&
          q.duty?.intent === 'run' &&
          q.plan?.type === 'run' &&
          q.vx * (s ? -1 : 1) > 1 &&
          forward > 1 &&
          chance > 0.54 &&
          clearance > 2;
        const breakout = q.duty?.breakout && forward > 4 && clearance > 2 && chance > 0.48;
        const layoff = pinned && d <= 13 && forward < 1 && clearance > 2 && margin > -0.12;
        const tactical =
          Tactics.passBias(t, ip, forward, d, qm.y, through, q.ip, this.attackPhase, q.id === p.previous) +
          (ip.special === 'safety' &&
          pressure > 0 &&
          t.keeperLength === 'Mixed' &&
          ip.source.passing !== 'Player'
            ? pressure * (forward > 18 && Math.abs(qm.y - 34) > 13 ? 26 : forward < 15 ? -14 : 0)
            : 0) +
          (highTarget ? 8 + clamp(aerialEdge * 22, -4, 4) : 0) +
          (breakout ? (this.attackPhase === 'Counterattack' ? 12 : 6) : 0) +
          (layoff ? 9 : 0) +
          (route ? route.bonus : release ? (ip.special === 'maker' ? 6 : 3) : 0) +
          response +
          (crossing
            ? ip.cross +
              (cutback ? 18 : 10) +
              (early && a.x < 82 ? 8 : 0) +
              (q.ip.special === 'target' ? 5 : 0)
            : 0);
        const value =
          42 +
          chance * reward -
          cost +
          0.25 * pressure * 14 -
          0.2 * Math.abs(14 - d) +
          (q.id === p.previous && route?.link !== 'oneTwo' ? -10 : 0) +
          (recycle ? -3 + patience * 3 + pressure * 10 : 0) +
          (switchPlay ? 8 + pressure * 4 : 0) +
          (restart === 'Throw-in' ? -Math.max(0, d - 12) * 1.8 : 0) +
          (unsettled && forward > 10 && clearance < 4 ? -5 : 0) +
          (g ? 7 : 0) +
          (kick || restart ? 0 : body.modifier) +
          tactical +
          decisionNoise();
        const delivery = layoff
          ? 'Layoff'
          : lifted || bypass
            ? 'Lofted pass'
            : crossing
              ? cutback
                ? 'Cutback'
                : loft + ' cross'
              : through
                ? 'Through ball'
                : incoming === 'To feet'
                  ? 'To feet'
                  : 'Pass';
        let why = kick
          ? 'Start play with a pass. '
          : crossing
            ? delivery + ' toward the box. '
            : forward > 9
              ? 'Gain ' + Math.round(forward) + ' m toward goal. '
              : forward < -4
                ? 'Recycle to a supporting teammate. '
                : 'Use a nearby passing angle. ';
        if (!crossing && switchPlay) why = 'Switch play to the unmarked side. ';
        if (route)
          why += 'Read ' + q.last + '’s ' + route.kind.toLowerCase() + ' and pass to the meeting point. ';
        else if (release) why += 'Release the run into space. ';
        if (breakout) why += 'Find the outlet prepared before the regain. ';
        if (
          ip.special === 'safety' &&
          pressure > 0 &&
          forward > 18 &&
          Math.abs(qm.y - 34) > 13 &&
          t.keeperLength === 'Mixed' &&
          ip.source.passing !== 'Player'
        )
          why += 'Clear the central press toward the flank. ';
        if (layoff) why += 'Lay the ball back before the defender can reach around. ';
        if (response > 0)
          why += packed ? 'Move the block across the pitch. ' : 'Escape the first line of pressure. ';
        if (shootingChance > 0.12) why += 'Find a teammate with a better view of goal. ';
        why += pretty(chance) + ' estimated completion.';
        lists.push(
          opt(
            'pass',
            (layoff
              ? 'Lay off to '
              : crossing || lifted || bypass
                ? delivery + ' to '
                : through
                  ? 'Lead '
                  : 'Pass to ') +
              '#' +
              q.n +
              ' ' +
              q.last,
            value,
            dest,
            why,
            {
              to: q.id,
              chance,
              speed,
              margin,
              ...(deliveryPlan && { weight: aerial ? 'Lofted' : deliveryPlan.weight }),
              ...(route && { route }),
              projection,
              intoSpace,
              delivery,
              crossing,
              restart,
              shootingChance,
              breakout: !!breakout,
              highTarget: lifted || bypass,
              body,
              loft,
              tactical,
              influence:
                ip.name +
                ' · ' +
                t.directness +
                ' passing · risk ' +
                Math.round(risk * 100) +
                '% · ' +
                q.last +
                ' receives ' +
                incoming.toLowerCase() +
                ' · ' +
                bodyNote(body),
            },
          ),
        );
      }
      if (!kick && !g && !restart) {
        if (a.x > 73 && dist(p, goal) < 31) {
          const view = shotView(p, rivals, this.ball);
          const { xG, range, visible, outside } = view;
          const body = execution(p, goal, 'shot', pressure, controlStrain);
          const preference =
            ip.shoot * (outside ? 1 : range < 11 ? 0.18 : 0.52) +
            (outside && p.trait === 'Tries long shots' ? 7 : 0);
          const score =
            63 +
            11.5 * Math.log(xG / 0.1) +
            body.modifier +
            preference -
            (outside ? 0 : 2.5) +
            (p.finishing - 14) * 0.95 -
            5 * view.pressure +
            (risk - 0.5) * 8 -
            Math.max(0, range - 22) * 1.4 +
            decisionNoise();
          lists.push(
            opt(
              'shot',
              'Shoot at goal',
              score,
              goal,
              range.toFixed(1) +
                ' m · ' +
                pretty(visible) +
                ' of the goal clear of defenders · ' +
                xG.toFixed(2) +
                ' estimated xG. Pressure, angle and keeper position affect the chance.',
              {
                tactical: preference,
                controlStrain,
                body,
                view,
                influence: ip.v.shoot + ' shooting · ' + t.finalThird + ' · ' + bodyNote(body),
              },
            ),
          );
        }
        let lane = null;
        const footSide = p.foot === 'Either' ? 0 : p.foot === 'Right' ? 1 : -1;
        const footRoute =
          Math.abs(a.y - 34) > 11 ? (-footSide * Math.sign(a.y - 34) * (20 - p.weakFoot)) / 20 : 0;
        const route =
          ip.route +
          (p.duty?.lane || 0) * (ip.source.route === 'Player' ? 0.4 : 1.75) +
          footRoute * (ip.source.route === 'Default' ? 1.35 : 0.4);
        for (const side of [-1, 0, 1]) {
          const dest = world(s, a.x + 5.4, clamp(a.y + side * 4 + (34 - a.y) * 0.11, 2.5, 65.5));
          const space = nearest(dest, rivals);
          // Anticipate the next step of the defender instead of always
          // choosing the most open endpoint through a blocking opponent.
          const laneSafety = passWindow(p, dest, rivals, 6.5);
          const turn = Math.abs(wrapAngle(Math.atan2(dest.y - p.y, dest.x - p.x) - p.facing));
          const value =
            Math.min(9, space) -
            turn * pressure * (20 - p.agility) * 0.09 -
            Math.abs(side) * 1.25 +
            side * Math.sign(34 - a.y) * route * 2.35 -
            Math.abs(local(s, dest).y - 34) * 0.085 +
            clamp(laneSafety, -0.6, 0.4) * (p.control * 0.28);
          if (!lane || value > lane.value) lane = { value, dest };
        }
        // Do not reward dribbling into the goal line or repeatedly selecting a stationary endpoint.
        const trapped = dist(p, lane.dest) < 1.35;
        const stalled = clamp((this.t - p.receivedAt - 3.2) * 3, 0, 22);
        const carry =
          63 -
          (pinned ? 6 : 0) -
          (trapped ? 42 : 0) -
          stalled -
          clamp(a.x - 95, 0, 10) * 3.4 +
          lane.value * 1.35 -
          16 * pressure +
          (pressure > 0.52 && lane.value < 3 ? -10 : 0) +
          (trappedDeep ? -9 : packed && lane.value < 3 ? -5 : 0) +
          (a.x > 78 && a.x < 94 && lane.value > 0 ? 4 : 0) +
          (unsettled && support < 2 ? -5 : 0) +
          ip.carry +
          (this.attackPhase === 'Secure possession' ? -9 : 0) +
          (p.control - 14) * 0.75 +
          (risk - 0.5) * 4 +
          decisionNoise();
        lists.push(
          opt(
            'carry',
            Math.abs(local(s, lane.dest).y - 34) < Math.abs(a.y - 34) - 1.5
              ? 'Carry inside'
              : Math.abs(local(s, lane.dest).y - 34) > Math.abs(a.y - 34) + 1.5
                ? 'Take the outside lane'
                : 'Carry forward',
            carry,
            lane.dest,
            'Look for space beyond the next defender.',
            {
              tactical: ip.carry + (this.attackPhase === 'Secure possession' ? -9 : 0),
              influence: ip.v.dribble + ' dribbling · ' + ip.v.route + ' · ' + p.trait,
            },
          ),
        );
        // A short pause has value when the shape is still forming, or when
        // turning away from the nearest presser can open up a passing lane.
        const nearby = rivals.reduce((q, d) => (dist(d, p) < dist(q, p) ? d : q));
        const shield = pressure > 0.25;
        const gap = Math.max(1, dist(p, nearby));
        const wait = shield
          ? point(p.x + (2 * (p.x - nearby.x)) / gap, p.y + (2 * (p.y - nearby.y)) / gap)
          : world(s, a.x + 1.4, a.y + (34 - a.y) * 0.06);
        const hold =
          56 +
          patience * 7 +
          (support < 2 ? 5 : 0) +
          (shield ? (p.strength + p.balance - 26) * 0.4 + pressure * 6 : 0) +
          (pinned ? 5 + Math.max(0, p.strength - nearby.strength) * 0.6 : 0) +
          (a.x > 87 ? -6 : 0) -
          Math.max(0, this.t - p.receivedAt - 0.4) * 12 +
          decisionNoise();
        lists.push(
          opt(
            'hold',
            pinned ? 'Hold up the ball' : shield ? 'Shield and turn away' : 'Wait for support',
            hold,
            wait,
            pinned
              ? 'Keep your body between the marker and the ball until a teammate arrives.'
              : shield
                ? 'Keep the ball on the far foot and find an outlet.'
                : 'Give teammates time to move into passing lanes.',
            { shield },
          ),
        );
      }
      if (!lists.length)
        lists.push(
          opt(
            'carry',
            'Retain the ball',
            70,
            world(s, a.x + 4, 34),
            'Wait for support and protect possession.',
          ),
        );
      if (scanRuns) Runs.choices(this, p, lists, pressure, opt);
      Finishing.weigh(this, p, lists);
      const picked = this.choose(
        p,
        lists,
        Math.max(1.2, 4.4 + (18 - p.decisions) * 0.35 + pressure * 1.9 + ip.freedom * 1.3),
      );
      // Keep the selected pass and its tactical context. Only a safe, open
      // lane at the instant of contact can bypass the normal settling time.
      if (p.lastControl?.canRedirect && p.trap && !kick && !restart) {
        const finish = Finishing.firstTimeChance(p, picked, this.t);
        if (finish > 0 && this.actionRolls.finish[p.id]() < finish) {
          picked.firstTime = true;
          picked.label = 'Shoot first time';
          picked.why += ' Strike the ball before the defence can close the lane.';
        }
        const chance = this.redirectChance(p, picked);
        if (chance > 0 && this.actionRolls.delivery[p.id]() < chance) {
          picked.oneTouch = true;
          picked.label = 'One touch · ' + picked.label;
          picked.why += ' Redirect the incoming ball before the lane closes.';
        }
      }
      if (picked.type === 'carry' || picked.type === 'hold') {
        const hold = picked.type === 'hold';
        if (hold) this.stats[s].holds++;
        p.thinkAt = this.t + ((hold ? 0.78 : 0.62) + rng() * 0.52) * ip.wait;
        p.readyAt = p.thinkAt + 0.14;
      } else {
        p.thinkAt = Infinity;
        p.readyAt = Math.max(p.readyAt, this.t + 0.13 + rng() * 0.18);
        if (!kick && !restart && picked.body) {
          p.readyAt += picked.body.delay;
          // Readiness and braking run concurrently. Schedule this once so
          // a late change of stride cannot keep pushing the kick away.
          if (!g) p.readyAt = Math.max(p.readyAt, this.t + kickSetup(p, picked.body));
        }
      }
      if (p.trap) p.readyAt = Math.max(p.readyAt, p.trap.until);
      if (scanRuns) Runs.picked(this, p, picked);
      this.history.unshift({
        t: this.t,
        id: p.id,
        label: picked.label,
        why: picked.why,
        prob: picked.prob,
        options: p.options,
      });
      this.history.length = Math.min(this.history.length, 40);
    }
    move(p) {
      const ball = this.ball,
        g = p.n === 1,
        kind = p.plan?.type;
      if (p.setForRestart && p === this.owner) return;
      defensive.steer(this, p);
      const owns = p === this.owner,
        liningUp = owns && (kind === 'pass' || kind === 'shot');
      const dx = p.target.x - p.x,
        dy = p.target.y - p.y,
        d = Math.hypot(dx, dy);
      const reacting =
        ball.flight?.kind === 'shot' && g && p.s !== this.side && ball.flight.age >= ball.flight.reaction;
      const sprint =
        reacting ||
        ['receive', 'rush', 'collect', 'aerial'].includes(kind) ||
        (kind === 'press' && d > 3) ||
        (kind === 'run' && (d > 6 || this.attackPhase === 'Counterattack'));
      const top = (4.25 + p.pace * 0.23) * (0.66 + 0.34 * p.energy);
      const recover =
        kind === 'recover' || (p.s !== this.side && local(p.s, p).x > local(p.s, ball).x && d > 9);
      const protect =
        !owns &&
        !g &&
        p.s !== this.side &&
        local(p.s, ball).x < 27 &&
        (kind === 'mark' || kind === 'cover' || p.plan?.mode === 'block');
      const intensity = sprint
        ? 1
        : liningUp && g
          ? 0.11
          : kind === 'hold'
            ? 0.23
            : owns
              ? this.t < p.evadeUntil
                ? 0.94
                : 0.68
              : recover
                ? 0.78
                : protect
                  ? 0.7
                  : kind === 'press'
                    ? 0.57
                    : d > 13
                      ? 0.66
                      : d > 5
                        ? 0.41
                        : 0.21;
      const maximum = top * intensity;
      const max = defensive.motionLimit(this, p, maximum, top);
      const desired = Math.min(
        max,
        d * (reacting ? 5.5 : kind === 'aerial' && ball.flight?.air?.keeper ? 3.4 : 2.1),
      );
      let vx = (dx / Math.max(d, 0.01)) * desired,
        vy = (dy / Math.max(d, 0.01)) * desired;
      if (liningUp && !g) {
        const follow = releaseStride(p, dx, dy, d);
        vx = p.vx * follow;
        vy = p.vy * follow;
      }
      for (const q of this.active) {
        if (q === p) continue;
        const x = p.x - q.x,
          y = p.y - q.y;
        if (Math.abs(x) > 3.2 || Math.abs(y) > 3.2) continue;
        const space = Math.hypot(x, y) || 0.001,
          comfort =
            p.s === q.s
              ? ball.flight?.air?.keeper && (kind === 'aerial' || q.plan?.type === 'aerial')
                ? 1.45
                : 3.15
              : 1.1;
        if (space < comfort) {
          const repel = ((comfort - space) * 2.5) / space;
          vx += x * repel;
          vy += y * repel;
        }
      }
      if (g) keeperMotion(p, ball, owns, reacting, vx, vy);
      else outfieldMotion(p, ball, owns, liningUp, top, vx, vy);
      const raw = Math.hypot(p.vx, p.vy);
      if (raw > top) {
        p.vx *= top / raw;
        p.vy *= top / raw;
      }
      const x = clamp(p.x + p.vx * STEP, 0.5, W - 0.5);
      const y = clamp(p.y + p.vy * STEP, 0.5, H - 0.5);
      p.metres += Math.hypot(x - p.x, y - p.y);
      p.x = x;
      p.y = y;
      p.energy = clamp(
        p.energy - STEP * ((raw * raw * 0.000009 * (24 - p.endurance)) / 8 - 0.000016),
        0.32,
        1,
      );
    }
    separateBodies() {
      // Steering anticipates most collisions. Project any remaining penetration
      // equally onto both players before a challenge is resolved.
      for (let i = 0; i < this.active.length; i++) {
        const p = this.active[i];
        for (let j = i + 1; j < this.active.length; j++) {
          const q = this.active[j],
            dx = p.x - q.x,
            dy = p.y - q.y;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
          const d = Math.hypot(dx, dy);
          if (d >= 1) continue;
          // The player on a dead-ball mark cannot be pushed off it.
          const shift = (1 - d) / (p.setForRestart || q.setForRestart ? 1 : 2),
            x = d ? (dx * shift) / d : shift,
            y = d ? (dy * shift) / d : 0;
          if (!p.setForRestart) {
            p.x = clamp(p.x + x, 0.5, W - 0.5);
            p.y = clamp(p.y + y, 0.5, H - 0.5);
          }
          if (!q.setForRestart) {
            q.x = clamp(q.x - x, 0.5, W - 0.5);
            q.y = clamp(q.y - y, 0.5, H - 0.5);
          }
        }
      }
    }
    launch(p) {
      p.setForRestart = false;
      p.trap = null;
      const o = p.plan,
        b = this.ball,
        rng = this.physics;
      const pressure = clamp(1 - nearest(p, this.onField[1 - p.s]) / 5, 0, 1);
      const shot = o.type === 'shot',
        error = () => rng() + rng() + rng() - 1.5;
      const executionError =
        o.body && !o.restart && !o.penalty
          ? clamp(
              1 +
                0.12 * o.body.strain +
                (14 - p.technique) * 0.008 +
                (o.crossing ? (14 - p.crossing) * 0.018 : 0),
              0.8,
              1.55,
            )
          : 1;
      let target, speed, peak, flightData;
      if (shot) {
        if (this.advantage) Rules.settle(this, true);
        const rivals = this.onField[1 - p.s],
          k = rivals[0];
        const view = shotView(p, rivals, b, o.contact?.challenger);
        const { range, outside } = view;
        const penalty = !!o.penalty;
        const head = o.contact;
        // A player may have opened up or slowed since choosing to shoot.
        const firstTime = !!o.firstTime;
        const body =
          !penalty && !head && !o.restart
            ? execution(p, world(p.s, 105, 34), 'shot', pressure, o.controlStrain)
            : o.body;
        const strike =
          body && !penalty && !head && !o.restart
            ? Finishing.strike(p, body, view, k, pressure, firstTime)
            : null;
        const setup = clamp(1 - 0.16 * (body?.strain || 0) - 0.08 * view.pressure, 0.67, 1);
        const contactFactor = head ? 0.36 + 0.56 * head.quality : setup;
        const xG = penalty ? 0.76 : view.xG * contactFactor;
        const quick = this.t - this.lastRegain <= 10;
        const log = {
          t: this.t,
          id: p.id,
          side: p.s,
          x: b.x,
          y: b.y,
          range,
          outside,
          xG,
          estimate: penalty ? null : { ...view.factors, base: view.xG, contact: contactFactor },
          angle: view.angle,
          end: { x: b.x, y: b.y, z: o.header || firstTime ? b.z : 0 },
          penalty,
          restart: o.restart || null,
          header: !!o.header,
          contact: head,
          read: o.read,
          foot: body?.foot,
          weak: body?.weak,
          ...(strike && { strike, firstTime }),
          quick,
          visible: view.visible,
          pressure: view.pressure,
          result: 'in flight',
        };
        this.shotLog.push(log);
        const stats = this.stats[p.s];
        stats.shots++;
        stats.xG += xG;
        if (outside) stats.longShots++;
        const strain =
          (20 - p.finishing) * 0.14 +
          pressure * (1.65 + (20 - p.composure) * 0.035) +
          (1 - p.energy) * 1.2 +
          (o.body?.strain || 0) * 0.48;
        const spread = penalty
          ? clamp(1.48 + (30 - p.composure - p.finishing) * 0.066 + (1 - p.energy) * 0.4, 1.05, 3.1)
          : (0.96 + range * 0.167 + strain + 1.6 * (1 - view.visible)) * executionError;
        let endZ;
        if (head) {
          const direction = Finishing.header(p, head, view, error);
          target = { x: p.s ? 0 : W, y: 34 + direction.offset };
          speed = direction.speed;
          endZ = direction.endZ;
          peak = Math.min(2.25, 1.226 * (dist(b, target) / speed) ** 2);
        } else if (strike) {
          const draw = this.actionRolls.finish[p.id];
          const scatter = () => draw() + draw() + draw() - 1.5;
          const driven = strike.style === 'Driven';
          const offset = scatter() * strike.spread;
          target = { x: p.s ? 0 : W, y: strike.aim + (p.s ? -offset : offset) };
          speed = strike.pace + (draw() - 0.5) * 3;
          endZ = Math.max(0.07, (driven ? 0.49 : 1.52) + scatter() * strike.verticalSpread);
          peak = Math.min(driven ? 0.38 : 1.7, 1.226 * (dist(b, target) / speed) ** 2);
        } else {
          const aim =
            penalty || rng() > 0.36 + p.decisions * 0.027 ? (rng() < 0.5 ? -1 : 1) * 2.35 : view.aim;
          target = { x: p.s ? 0 : W, y: 34 + aim + error() * spread * 1.32 };
          const driven = rng() < (range < 13 ? 0.68 : 0.43);
          speed = Finishing.shotPace(p, o.body, pressure, driven, rng());
          endZ = Math.max(0.07, (driven ? 0.38 : 1.67) + error() * spread * (driven ? 0.29 : 0.67));
          peak = Math.min(driven ? 0.38 : 1.7, 1.226 * (dist(b, target) / speed) ** 2);
        }
        if (o.restart === 'Free kick') {
          peak = clamp(1.64 + (p.technique - 12) * 0.044 + error() * 0.64, 1.2, 2.5);
          speed *= 0.92;
        }
        log.speed = speed;
        const anticipation = penalty ? 0 : clamp(k.anticipation - 10, 0, 10) * 0.004 * view.visible;
        const reaction =
          (penalty ? 0.31 : 0.125) +
          (20 - k.reflexes) * 0.011 +
          (1 - view.visible) * 0.115 -
          anticipation +
          (firstTime ? 0.04 : 0);
        // Read balance at release. A quick lateral response during the dive
        // should not make a previously set goalkeeper lose reach.
        const planted = Math.hypot(k.vx, k.vy) < 3.1;
        flightData = {
          startZ: o.header || firstTime ? b.z : 0,
          endZ,
          view,
          log,
          reaction,
          planted,
          keeperTried: false,
        };
        if (planted && !penalty) k.target = { x: k.x, y: k.y };
        k.thinkAt = this.t + reaction;
        this.event(
          p.last +
            (o.header ? ' heads at goal from ' : ' shoots from ') +
            Math.round(range) +
            ' m · ' +
            xG.toFixed(2) +
            ' xG',
          p.s,
          'shot',
        );
      } else {
        const q = this.players[o.to];
        const off =
          !['Goal kick', 'Corner', 'Throw-in'].includes(o.restart) &&
          local(p.s, q).x >
            (this.attackingStage >= 23 ? Runs.lineAt(this, p.s) : this.shapes[p.s].limit) + 0.34 &&
          local(p.s, q).x > 52.5;
        if (off) {
          if (this.attackingStage >= 23 && q.run)
            Runs.note(
              this,
              q,
              'Offside',
              q.run.kind + ' · beyond the line when ' + p.last + ' released the pass.',
            );
          this.whistle('Offside', 1 - p.s, q.x, q.y);
          return;
        }
        const d = dist(p, q),
          scatter =
            (o.header
              ? 0.1 + (20 - p.heading) * 0.009 + pressure * 0.075
              : (0.053 + (20 - p.passing) * 0.009 + pressure * 0.105 + (o.crossing ? 0.065 : 0)) *
                executionError) *
            d *
            (o.restart === 'Corner' || o.restart === 'Free kick'
              ? clamp(0.74 - (p.crossing - 12) * 0.022, 0.5, 0.92)
              : 1);
        const eta = Math.max(
          (o.weight ? dist(b, q) : d) / o.speed,
          o.highTarget ? Math.sqrt((8 * 3.1) / 9.81) : 0,
        );
        const projected = o.route
          ? Runs.release(this, p, q, o)
          : lead(q, Math.min(eta * (o.projection ?? 1), 1.45));
        if (o.intoSpace && !o.route)
          projected.x = clamp(projected.x + (p.s ? -1 : 1) * Math.min(2.1, d * 0.09), 1, W - 1);
        speed = o.speed;
        if (o.weight) {
          const range = Math.max(0.01, dist(b, projected));
          const dx = (projected.x - b.x) / range,
            dy = (projected.y - b.y) / range;
          const { weightError, directionError } = this.deliveryError(p, o, range, pressure);
          target = {
            x: projected.x + dx * weightError - dy * directionError,
            y: projected.y + dy * weightError + dx * directionError,
          };
          // A short delivery also arrives more slowly, giving opponents time
          // to step in. Keep the runner's intended meeting point for analysis.
          speed = clamp(o.speed * (1 + weightError / range), 6, 30);
          flightData = { projected, weightError, directionError, startZ: o.oneTouch ? b.z : 0 };
        } else {
          // Headers, crosses and dead-ball routines keep their specialist model.
          const paceError = error() * scatter * (o.intoSpace ? 1.45 : 1);
          target = {
            x: projected.x + error() * scatter + ((q.x - p.x) * paceError) / Math.max(1, d),
            y: projected.y + error() * scatter + ((q.y - p.y) * paceError) / Math.max(1, d),
          };
        }
        peak = o.header
          ? 0.18
          : o.highTarget
            ? 3.1
            : o.restart === 'Throw-in'
              ? 1.6
              : o.crossing
                ? o.loft === 'Floated'
                  ? 3.5
                  : o.loft === 'Whipped'
                    ? 1.55
                    : 0.25
                : !o.weight && d > 26 && rng() < (o.margin < 0 ? 0.5 : 0.25)
                  ? 1.8 + rng() * 2
                  : 0.12 + rng() * 0.26;
        if (o.crossing) {
          this.stats[p.s].crosses++;
          if (o.delivery === 'Cutback') this.stats[p.s].cutbacks++;
          this.event(p.last + ' · ' + o.label, p.s, 'pass');
        }
        this.stats[p.s].passMetres += dist(p, target);
        this.stats[p.s].passes++;
        if (o.breakout) this.stats[p.s].outletPasses++;
        q.thinkAt = this.t + 0.07;
      }
      this.lastPassBack = !shot && local(p.s, target).x < local(p.s, p).x - 3;
      this.lastPassAt = this.t;
      if (this.transition) this.transition.first = false;
      this.replan = true;
      const high = !shot && !o.header && o.restart !== 'Throw-in' && peak >= 1.5;
      // A floated delivery needs enough time to reach its apex under gravity.
      const duration = Math.max(0.05, dist(b, target) / speed, high ? Math.sqrt((8 * peak) / 9.81) : 0);
      b.owner = null;
      b.flight = {
        ...flightData,
        kind: o.type,
        from: p.id,
        to: o.to ?? null,
        decision: o,
        delivery: o.delivery,
        choices: p.options,
        decisionAt: p.decisionAt,
        x: target.x,
        y: target.y,
        startX: b.x,
        startY: b.y,
        age: 0,
        duration,
        peak,
        missed: new Set(),
      };
      if (!shot && o.header) b.flight.startZ = b.z;
      if (high) {
        b.flight.endZ = o.highTarget || o.crossing ? (peak >= 2 ? 1.84 : 1.56) : 0;
        b.flight.air = aerialPlan(this, b.flight);
      }
      b.exposure = 0;
      for (const d of this.active) if (d.commit) defensive.abort(this, d);
      b.vx = (target.x - b.x) / duration;
      b.vy = (target.y - b.y) / duration;
      p.lastDelivery = o.weight
        ? {
            t: this.t,
            weight: o.weight,
            oneTouch: !!o.oneTouch,
            speed: Math.hypot(b.vx, b.vy),
            weightError: b.flight.weightError,
            directionError: b.flight.directionError,
          }
        : null;
      this.analytics?.launch(this, p, o, pressure);
      p.thinkAt = this.t + 0.08;
    }
    rebound(from, vx, vy, label, kind) {
      const b = this.ball;
      if (b.flight?.restartEntry) b.flight.restartEntry.outcome = label;
      this.analytics?.loose(this, from);
      b.owner = null;
      b.vx = vx;
      b.vy = vy;
      b.exposure = 1;
      b.x = clamp(b.x, 0.05, W - 0.05);
      b.flight = {
        kind: 'loose',
        from: from.id,
        to: null,
        age: 0,
        duration: 0.42,
        peak: 0.21,
        x: b.x + vx * 0.42,
        y: b.y + vy * 0.42,
        startZ: b.z,
        missed: new Set(),
        decision: from.plan,
        choices: from.options,
        decisionAt: from.decisionAt,
      };
      this.lastTouch = from.id;
      this.replan = true;
      this.event(label, from.s, kind);
    }
    shotContact(f, startX, startY, dt) {
      const b = this.ball,
        rng = this.physics;
      const rivals = this.onField[1 - this.side],
        k = rivals[0];
      const speed = Math.hypot(b.vx, b.vy);
      const sign = this.side ? -1 : 1;
      const dx = b.x - startX,
        dy = b.y - startY;
      const at = (u, player) => {
        b.x = startX + dx * u;
        b.y = startY + dy * u;
        b.z = heightAt(f, f.age - dt * (1 - u));
        // Record the exact interception before a catch or rebound changes the ball.
        f.log.end = { x: b.x, y: b.y, z: b.z, by: player.id };
      };
      // Check the swept segment, including blockers close to the shooter in
      // the very first frame. A body gets one opportunity as the ball passes.
      let block = null,
        first = 2;
      for (let j = 1; j < rivals.length; j++) {
        const d = rivals[j];
        if (f.missed.has(d.id)) continue;
        const u = ((d.x - startX) * dx + (d.y - startY) * dy) / (dx * dx + dy * dy || 1);
        if (u < 0 || u > 1 || u >= first) continue;
        const gap = Math.hypot(d.x - startX - dx * u, d.y - startY - dy * u);
        const wall = f.decision?.wall?.includes(d.id);
        const set = wall || d.plan?.mode === 'block';
        const radius = 0.5 + d.positioning * 0.018 + (set ? 0.22 : 0);
        const z = heightAt(f, f.age - dt * (1 - u));
        if (gap > radius || z > (wall ? 1.78 + 0.025 * d.jumpingReach : set ? 1.96 : 1.72)) continue;
        f.missed.add(d.id);
        if (rng() < 0.53 + d.bravery * 0.019 + (set ? 0.1 : 0) - (0.21 * gap) / radius) {
          block = d;
          first = u;
        }
      }
      // Resolve once at the keeper's plane, not when entering a large radius.
      const u = (k.x - startX) / (dx || 1);
      if (!f.keeperTried && u >= 0 && u <= 1 && u < first && local(k.s, k).x < 16.5) {
        f.keeperTried = true;
        const gap = Math.abs(k.y - startY - dy * u);
        // The ball reaches the keeper partway through this tick. Use the
        // same instant for reaction, reach, height and the saved position.
        const arrival = f.age - dt * (1 - u);
        const z = heightAt(f, arrival);
        const chance = keeperChance(k, f, gap, z, speed, arrival);
        f.log.saveWindow = {
          gap,
          height: z,
          chance,
          reaction: Math.max(0, arrival - f.reaction),
          planted: f.planted,
        };
        const target = onFrame(f.y, f.endZ);
        if (rng() < chance && (target || (Math.abs(f.y - 34) < 4.5 && f.endZ < 2.8))) {
          at(u, k);
          if (target) {
            this.stats[this.side].onTarget++;
            this.stats[k.s].saves++;
          }
          const hold = clamp(
            0.52 + 0.026 * k.handling - 0.32 * gap - 0.025 * (speed - 19) - 0.1 * z,
            0.08,
            0.96,
          );
          if (rng() > hold) {
            this.stats[k.s].parries++;
            f.log.result = target ? 'parried' : 'tipped wide';
            const wide = b.y >= k.y ? 1 : -1;
            const behind = gap > 0.31 && rng() < 0.87;
            // A tip behind must travel far enough sideways to clear the post.
            // Angle a reflex save back into play if there is no such space.
            const across = 9 + rng() * 7;
            const clearance = Math.max(0.1, 3.95 - wide * (b.y - 34));
            const toward = Math.min(6 + rng() * 5, (across * local(k.s, b).x) / clearance);
            this.rebound(
              k,
              sign * (behind && toward > 1 ? toward : -4 - rng() * 6),
              wide * across,
              k.last + ' parries',
              'save',
            );
            b.flight.parry = f.log;
          } else {
            f.log.result = target ? 'saved' : 'wide';
            this.event(k.last + (target ? ' saves' : ' collects a wide shot'), k.s, target ? 'save' : 'play');
            k.previous = null;
            this.receive(k, f);
          }
          return true;
        }
      }
      if (!block) return false;
      at(first, block);
      this.stats[block.s].blocks++;
      f.log.result = 'blocked';
      const direction = rng() < 0.5 ? -1 : 1;
      this.rebound(
        block,
        sign * (rng() * 25 - 6),
        direction * (9 + rng() * 11),
        block.last + ' blocks the shot',
        'block',
      );
      return true;
    }
    airContact(f) {
      const b = this.ball,
        sides = [null, null];
      // A challenger must actually get underneath the descending ball.
      // Select each side's best reachable contact before drawing for the duel.
      for (const p of this.active) {
        if (
          p.id === f.from ||
          f.missed.has(p.id) ||
          p.recoverUntil > this.t ||
          p.commit ||
          Math.abs(p.x - b.x) > 1.8 ||
          Math.abs(p.y - b.y) > 1.8
        )
          continue;
        const rating = aerialRating(p, b, f.age);
        if (rating && p.id === f.air.marker && f.air.keeper?.action === 'Stay') {
          // A prepared defender can contest from the goal side. Reaching
          // the predicted spot early is useless without an actual contact.
          const inside = local(p.s, p).x <= local(p.s, b).x + 0.35;
          rating.score += (inside ? 0.65 : 0) + (p.marking - 12) * 0.09;
        }
        if (rating?.hands && p.id === f.air.keeper?.id && f.air.keeper.action !== 'Stay') rating.score += 1.2;
        if (rating && (!sides[p.s] || sides[p.s].score < rating.score)) sides[p.s] = rating;
      }
      const attack = sides[this.side],
        defence = sides[1 - this.side];
      if (!attack && !defence) return false;
      // Don't award a glancing touch at the outer edge of the reach circle
      // while the ball is still coming closer and will be playable next tick.
      // Check actual positions again then. No player may win above their reach.
      const single = attack || defence;
      if (
        !(attack && defence) &&
        single.gap > (single.hands ? 1.35 : 0.65) &&
        heightAt(f, f.age + STEP) >= 1.34 &&
        Math.hypot(
          single.p.x - b.x - (b.vx - single.p.vx) * STEP,
          single.p.y - b.y - (b.vy - single.p.vy) * STEP,
        ) <
          single.gap - 0.05
      )
        return false;
      const contested = !!(attack && defence);
      const chance = !attack ? 0 : !defence ? 1 : 1 / (1 + Math.exp((defence.score - attack.score) / 3.2));
      const won = contested ? (this.physics() < chance ? attack : defence) : attack || defence;
      const p = won.p,
        s = p.s,
        stats = this.stats[s],
        rival = s !== this.side;
      const row = {
        t: this.t,
        from: f.from,
        to: f.to,
        x: b.x,
        y: b.y,
        z: b.z,
        attacker: attack?.p.id ?? null,
        defender: defence?.p.id ?? null,
        marker: f.air.marker,
        cover: f.air.cover,
        intercept: f.air.intercept,
        keeper: f.air.keeper,
        restart: f.decision.restart || null,
        chance,
        winner: p.id,
        contested,
        outcome: '',
        second: null,
      };
      this.airLog.push(row);
      if (contested) {
        this.stats[0].aerials++;
        this.stats[1].aerials++;
        stats.aerialWins++;
      }
      for (const id of [f.to, f.air.marker, f.air.cover, f.air.support, f.air.keeper?.id])
        if (id != null) this.players[id].thinkAt = this.t;
      const contact = { x: b.x, y: b.y, z: b.z };
      const prefix = p.last + (contested ? ' wins the aerial duel' : ' meets the delivery');
      const clear = (reason) => {
        row.outcome = reason;
        const speed = 8 + this.physics() * 7;
        const angle = (b.y < 34 ? -1 : 1) * (0.32 + this.physics() * 0.7);
        let across =
          reason === 'Headed clearance' && f.air.keeper
            ? Finishing.clearance(this, p, b, angle, contested)
            : angle;
        // When the defender is stretching back toward goal, flick the ball
        // outside the post. It remains live and can still be recovered.
        const depth = local(s, b).x;
        const strain = (contested ? 0.29 : 0) + won.gap * 0.42 + Math.max(0, b.z - won.reach + 0.24);
        if (
          reason === 'Headed clearance' &&
          depth < 12 &&
          Math.abs(b.y - 34) < 13 &&
          strain > 0.55 &&
          this.physics() < clamp(strain * 0.75 - (p.heading - 13) * 0.022, 0.12, 0.85)
        ) {
          across = Math.sign(angle) * (Math.PI - Math.atan2(6.3 + Math.abs(angle) * 4, depth + 1));
          row.safety = true;
        }
        this.rebound(
          p,
          (s ? -1 : 1) * speed * Math.cos(across),
          speed * Math.sin(across),
          prefix + ' · ' + reason,
          'play',
        );
        b.flight.second = row;
        b.flight.duration = 0.62;
        b.flight.x = b.x + b.vx * 0.62;
        b.flight.y = b.y + b.vy * 0.62;
        b.flight.peak = 0.5;
        return true;
      };
      if (won.hands) {
        const crowded = contested ? 0.19 : 0;
        const hold = clamp(
          0.84 + (p.handling - 12) * 0.025 - won.gap * 0.09 - crowded - Math.max(0, b.z - 2.35) * 0.25,
          0.25,
          0.98,
        );
        if (f.air.keeper?.action === 'Punch' || this.physics() > hold) {
          stats.punches++;
          return clear('Punch clear');
        }
        row.outcome = 'Keeper claim';
        stats.claims++;
        p.previous = null;
        this.receive(p, f);
        this.event(p.last + ' claims the high ball', s, 'save');
        return true;
      }
      stats.headers++;
      if (rival) {
        stats.clearances++;
        return clear('Headed clearance');
      }
      const quality = Finishing.contact(p, b, f, won, defence);
      row.contact = quality;
      // A controlled header completes the original ball at the contact point.
      // Start a fresh shot or pass there without taking a ground touch first.
      const near = local(s, b),
        rivals = this.onField[1 - s];
      const view = shotView(p, rivals, b, quality.challenger);
      const options = [];
      if (near.x > 86 && view.range < 19 && Math.abs(near.y - 34) < 14 && view.visible > 0.16) {
        const value =
          71 +
          Math.log(Math.max(0.01, view.xG) / 0.1) * 10 +
          (p.heading - 13) * 0.8 +
          p.ip.shoot * 0.5 +
          12 * (quality.quality - 0.63) -
          Math.max(0, view.range - 12) * 0.76;
        options.push(
          opt(
            'shot',
            'Head at goal',
            value,
            world(s, 104, 34),
            'Direct the ball at goal. ' +
              pretty(quality.quality) +
              ' contact quality after allowing for reach, pressure and redirection.',
            { header: true, view, contact: quality, influence: 'Heading ' + p.heading + '/20' },
          ),
        );
      }
      for (const q of this.onField[s]) {
        if (q === p || q.n === 1) continue;
        const d = dist(b, q),
          a = local(s, q);
        if (d < 3 || d > 13 || a.x > near.x) continue;
        const opening = nearest(q, rivals);
        if (opening < 1.8) continue;
        const speed = 11 + 0.18 * p.heading,
          target = lead(q, Math.min(0.5, d / speed));
        const margin = passWindow(b, target, rivals, speed);
        if (margin < -0.34) continue;
        const value =
          60 +
          Math.min(7, opening) +
          clamp(margin * 5, -3, 4) +
          (p.ip.special === 'target' ? 9 : 0) +
          (q.id === f.air.support ? 5 : 0) -
          Math.abs(d - 7) * 0.9;
        options.push(
          opt(
            'pass',
            'Head down to ' + q.last,
            value,
            target,
            q.last + ' is free underneath the duel. Cushion the ball into the supporting run.',
            {
              to: q.id,
              speed,
              header: true,
              projection: 0.65,
              delivery: 'Headed layoff',
              margin,
              chance: clamp(0.67 + (p.heading - 12) * 0.012 + margin * 0.15, 0.3, 0.93),
              influence: 'Heading ' + p.heading + '/20',
            },
          ),
        );
      }
      const cushion = this.touchProfile(p, f, 'cushion', row);
      options.push(
        opt(
          'control',
          'Cushion the high ball',
          71 - cushion.stretch * 23 - cushion.loss * 50,
          point(p.x, p.y),
          'Bring the ball down and shield it while the next passing angle opens.',
        ),
      );
      const chosen = this.choose(p, options, 3.1, true);
      // Only a redirected header uses heading contact quality. A cushion
      // gets one reception roll, after the player has chosen to control it.
      if (chosen.type !== 'control') {
        const touch = clamp(0.48 + 0.48 * quality.quality + 0.008 * (p.heading - 12), 0.32, 0.96);
        if (this.physics() > touch) return clear('Loose header');
      }
      p.previous = f.from;
      row.outcome =
        chosen.type === 'shot'
          ? 'Headed shot'
          : chosen.type === 'pass'
            ? 'Headed layoff'
            : 'Cushioned header';
      this.history.unshift({
        t: this.t,
        id: p.id,
        label: chosen.label,
        why: chosen.why,
        prob: chosen.prob,
        options,
      });
      this.history.length = Math.min(40, this.history.length);
      this.event(prefix + ' · ' + chosen.label, s, 'play');
      if (chosen.type === 'control') {
        this.controlPass(p, f, 'cushion', row, cushion);
        return true;
      }
      this.receive(p, f, false, true);
      Object.assign(b, contact);
      p.plan = chosen;
      if (chosen.type === 'shot') stats.headedShots++;
      else stats.layoffs++;
      this.launch(p);
      return true;
    }
    travel() {
      const delivery = this.ball.flight;
      const call = delivery.air?.keeper;
      if (!call) return this.advanceBall();
      const count = this.airLog.length;
      this.advanceBall();
      if (this.ball.flight !== delivery) {
        const duel = this.airLog[count];
        call.outcome = duel?.outcome || 'No high contact';
        call.winner = duel?.winner ?? null;
        call.contact = duel ? { x: duel.x, y: duel.y, z: duel.z } : null;
      }
    }
    advanceBall() {
      const b = this.ball,
        f = b.flight;
      const shot = f.kind === 'shot';
      const startX = b.x,
        startY = b.y;
      const tx = b.vx ? ((b.vx > 0 ? W : 0) - b.x) / b.vx : Infinity;
      const ty = b.vy ? ((b.vy > 0 ? H : 0) - b.y) / b.vy : Infinity;
      const dt = Math.max(0, Math.min(STEP, tx, ty));
      f.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = heightAt(f, f.age);
      if (shot && f.log) {
        if (this.shotContact(f, startX, startY, dt)) return;
        // A paused map can be opened before the shot reaches its destination.
        f.log.end = { x: b.x, y: b.y, z: b.z };
      }
      if (f.rollDrag) {
        b.vx *= 1 - f.rollDrag;
        b.vy *= 1 - f.rollDrag;
      } else if (f.age > f.duration) {
        b.vx *= 0.97;
        b.vy *= 0.97;
      }
      if (ty <= STEP && ty < tx) {
        if (f.log) f.log.result = 'wide';
        this.whistle('Throw-in', 1 - this.players[f.from].s, b.x, b.y < 34 ? 1 : H - 1);
        return;
      }
      if (tx <= STEP) {
        const scorer = b.x > W / 2 ? 0 : 1;
        const post = Math.abs(Math.abs(b.y - 34) - 3.66) < 0.105 && b.z <= 2.54;
        const bar = Math.abs(b.z - 2.44) < 0.105 && Math.abs(b.y - 34) < 3.76;
        if (shot && (post || bar)) {
          if (f.log) f.log.result = 'woodwork';
          this.stats[scorer].woodwork++;
          this.rebound(
            this.players[f.from],
            -b.vx * 0.43,
            (this.physics() - 0.5) * 16,
            post ? 'Off the post' : 'Off the crossbar',
            'block',
          );
          return;
        }
        if (onFrame(b.y, b.z) && f.decision?.restart !== 'Throw-in') {
          if (f.log) f.log.result = 'goal';
          if (f.parry && f.parry.side === scorer && f.parry.result === 'parried') {
            f.parry.result = 'goal';
            f.parry.via = f.parry.end;
            f.parry.end = { x: b.x, y: b.y, z: b.z };
            this.stats[1 - scorer].saves--;
            this.stats[1 - scorer].parries--;
          }
          this.stats[scorer].goals++;
          if (shot && scorer === this.side) this.stats[scorer].onTarget++;
          const who = this.players[f.parry?.result === 'goal' ? f.parry.id : f.from];
          this.whistle('Goal', 1 - scorer, 52.5, 34, who.s === scorer ? who.last : 'Own goal');
        } else if (this.players[f.from].s === scorer) {
          if (f.log) f.log.result = b.z >= 2.44 ? 'over' : 'wide';
          this.whistle('Goal kick', 1 - scorer, scorer ? 5.5 : 99.5, 34);
        } else this.whistle('Corner', scorer, scorer ? 1 : 104, b.y < 34 ? 1 : 67);
        return;
      }
      if (shot || f.age < 0.085) return;
      if (f.air && b.z >= 1.34) {
        if (f.age > f.duration * 0.5 && heightAt(f, f.age - STEP) >= b.z && this.airContact(f)) return;
        // The high delivery cannot also be received on the ground this tick.
        return;
      }
      let candidate = null,
        best = Infinity;
      for (const p of this.active) {
        if ((p.id === f.from && f.age < (f.rollDrag ? 0.24 : 0.55)) || f.missed.has(p.id)) continue;
        if (f.kind === 'loose' && p.recoverUntil > this.t) continue;
        const keeper = p.n === 1 && local(p.s, p).x < 16.5 && Math.abs(p.y - 34) < 20;
        if (b.z > (keeper ? 2.65 : jumpHeight(p, f.age))) continue;
        const friendly = p.s === this.side,
          d = dist(p, b);
        const contest = f.decision?.crossing || (!friendly && local(p.s, p).x < 20);
        const reach = keeper ? 2 : friendly ? 1.32 : contest ? 1.46 : 1.22;
        if (d > reach || d > best) continue;
        if (!friendly && f.kind !== 'loose') {
          const chance = keeper ? 0.96 : this.interceptChance(p, f, d, reach);
          if (this.physics() > chance) {
            f.missed.add(p.id);
            continue;
          }
        }
        candidate = p;
        best = d;
      }
      if (candidate) {
        if (f.kind === 'pass' && candidate.n !== 1) {
          this.controlPass(candidate, f, 'ground');
          return;
        }
        candidate.previous = f.kind === 'pass' && candidate.s === this.side ? f.from : null;
        this.receive(candidate, f);
        return;
      }
      if (f.kind === 'loose' || f.age > f.duration + 0.15) {
        // Both teams chase loose balls. The defending team already has an assigned
        // player pursuing a knockaway from the instant it leaves the tackler.
        const slow = point(b.x + b.vx * 0.38, b.y + b.vy * 0.38);
        for (const squad of this.onField) {
          if (f.kind === 'loose' && squad !== this.onField[this.side] && this.defence?.lead != null) continue;
          let nearest = null,
            best = Infinity;
          for (const p of squad) {
            if (p.recoverUntil > this.t) continue;
            const d = dist(p, slow);
            if (d < best) {
              best = d;
              nearest = p;
            }
          }
          if (!nearest) continue;
          if (nearest.plan?.type !== 'collect')
            this.choose(nearest, [
              opt(
                'collect',
                'Chase loose ball',
                100,
                slow,
                'You are the nearest available teammate to the loose ball’s path.',
              ),
            ]);
          nearest.target = slow;
          nearest.thinkAt = this.t + 0.16;
        }
      }
    }
    tackle() {
      defensive.resolve(this);
    }
    whistle(name, side, x, y, scorer) {
      if (this.ball.flight?.air?.keeper) this.ball.flight.air.keeper.outcome = name;
      if (this.advantage) {
        const played =
          (name === 'Goal' && side === this.advantage.side) ||
          (side !== this.advantage.side && ['Corner', 'Penalty', 'Free kick'].includes(name));
        Rules.settle(this, played);
        if (!played) return;
      }
      Rules.flush(this);
      if (this.ended) return;
      if (this.attackingStage) Runs.clear(this);
      this.rest = null;
      this.transition = null;
      this.restartKick = null;
      if (this.roleSpacing) for (const q of this.active) q.spacing = null;
      if (this.ball.flight?.restartEntry) this.ball.flight.restartEntry.outcome = name;
      this.analytics?.stop(this, name, side);
      if (name === 'Corner') this.stats[side].corners++;
      if (name === 'Throw-in') this.stats[side].throws++;
      if (name === 'Free kick') this.stats[side].freeKicks++;
      if (name === 'Penalty') this.stats[side].penalties++;
      if (this.ball.flight?.log?.result === 'in flight') this.ball.flight.log.result = 'whistle';
      for (const d of this.active) if (d.commit) defensive.abort(this, d);
      const [min, max] = restartTimes[name];
      const lag = (min + this.clockRoll() * (max - min)) * (1 - 0.24 * lateUrgency(this, side));
      // Short demonstrations retain a fixed end time and compact breaks.
      const duration = name === 'Half-time' ? min : lag * Math.min(1, this.duration / 2700);
      const squad = this.onField[side];
      const taker =
        name === 'Goal kick'
          ? squad[0]
          : ['Penalty', 'Goal', 'Half-time'].includes(name)
            ? this.squads[side][8].sentOff
              ? squad[1]
              : this.squads[side][8]
            : squad.slice(1).reduce((p, q) => (dist(p, { x, y }) < dist(q, { x, y }) ? p : q));
      this.stop = {
        name,
        side,
        at: this.t + duration,
        taker: taker.id,
        x: clamp(x, 0.5, W - 0.5),
        y: clamp(y, 0.5, H - 0.5),
      };
      if (name === 'Goal') this.event('Goal · ' + scorer, 1 - side, 'goal');
      else this.event(name + ' · ' + this.teamNames[side], side, 'restart');
      Object.assign(this.ball, { owner: null, flight: null, vx: 0, vy: 0, z: 0 });
      Pieces.prepare(this, this.stop);
      for (const p of this.active) resetMotion(p);
      if (this.stop.piece) return;
      const start = local(side, this.stop);
      for (const p of this.active) {
        const attack = p.s === side,
          slot = this.slot(p, attack);
        const pos = local(p.s, this.stop);
        const base = attack ? clamp(start.x * 0.69 - 3, 11, 63) : clamp(pos.x * 0.62, 6, 51);
        const depth = base + slot.d * (attack ? 38 : 29);
        const spread = 34 + slot.y * (attack ? 0.96 : 0.76) + (pos.y - 34) * 0.2;
        let target = world(p.s, depth, spread);
        if (name === 'Goal' || name === 'Half-time')
          target = world(p.s, 16 + slot.d * (attack ? 31 : 26), 34 + slot.y * 0.94);
        if (p.n === 1)
          target = world(p.s, clamp(pos.x * 0.1, 2, 10), 34 + clamp((pos.y - 34) * 0.1, -1.6, 1.6));
        if (p === taker) target = point(x, y);
        else if (!attack && dist(target, this.stop) < 6) target = world(p.s, Math.max(2, pos.x - 6), spread);
        p.target = target;
      }
    }
    regroup() {
      const a = this.stop;
      const remaining = Math.max(0.1, a.at - this.t);
      for (const p of this.active) {
        const d = dist(p, p.target);
        const speed = a.piece
          ? clamp(d / remaining + 0.6, 1.4, 6.8)
          : p.id === a.taker
            ? clamp(d / remaining + 0.8, 2, 6)
            : d > 12
              ? 2.85
              : 1.3;
        const move = Math.min(d, speed * STEP);
        if (d > 0.01) {
          p.x = lerp(p.x, p.target.x, move / d);
          p.y = lerp(p.y, p.target.y, move / d);
          p.metres += move;
        }
        p.energy = Math.min(1, p.energy + STEP * 0.000022);
      }
      // Return the ball to the restart spot while the teams reset.
      const v = Math.min(1, (STEP * 12) / Math.max(0.01, dist(this.ball, a)));
      this.ball.x = lerp(this.ball.x, a.x, v);
      this.ball.y = lerp(this.ball.y, a.y, v);
    }
    restart() {
      const a = this.stop;
      this.stop = null;
      if (a.name === 'Goal' || a.name === 'Half-time') {
        this.kickoff(a.side);
        return;
      }
      const taker = this.players[a.taker];
      if (a.piece) for (const p of this.active) Object.assign(p, p.target, { vx: 0, vy: 0 });
      taker.x = a.x;
      taker.y = a.y;
      taker.previous = null;
      this.receive(taker, null, true);
      this.updateShape(false);
      // Publish both teams' new jobs on the restart tick, before they move.
      for (const p of this.active) if (p !== taker) this.offBall(p);
      if (a.piece) {
        Object.assign(this.ball, { x: a.x, y: a.y });
        this.choose(taker, [Pieces.action(this, a)]);
        taker.thinkAt = Infinity;
        taker.pressUntil = this.t + 0.65;
        this.restartKick = a;
      } else this.onBall(taker, false, a.name);
      setKicker(taker);
      taker.readyAt = this.t + 0.55;
    }
    step() {
      if (this.ended) return;
      this.t = ++this.ticks * STEP;
      Rules.check(this);
      if (this.t >= this.periodEnd && this.addedTime === null) {
        this.addedTime = this.duration >= 5400 ? Math.round(this.lostTime / 60) * 60 : 0;
        if (this.addedTime) this.event('Added time · ' + this.addedTime / 60 + ' min', null, 'start');
      }
      if (
        this.addedTime !== null &&
        this.t >= this.periodEnd + this.addedTime &&
        (this.duration < 5400 ||
          (this.stop?.name !== 'Penalty' && !this.owner?.plan?.penalty && this.ball.flight?.kind !== 'shot'))
      ) {
        if (this.half === 2) {
          if (this.ball.flight?.air?.keeper) this.ball.flight.air.keeper.outcome = 'Full-time';
          if (this.ball.flight?.restartEntry) this.ball.flight.restartEntry.outcome = 'Full-time';
          if (this.advantage) Rules.settle(this, true);
          Rules.flush(this);
          this.analytics?.stop(this, 'Full-time', null);
          if (this.attackingStage) Runs.clear(this);
          this.rest = null;
          this.transition = null;
          this.ended = true;
          this.stop = null;
          this.event('Full-time', null, 'end');
          return;
        }
        this.firstAdded = this.t - this.periodEnd;
        this.periodEnd = this.t + this.duration / 2;
        this.lostTime = 0;
        this.addedTime = null;
        this.half = 2;
        for (const p of this.active) p.energy = Math.min(1, p.energy + 0.035);
        this.whistle('Half-time', 1, 52.5, 34);
        return;
      }
      if (this.stop) {
        const name = this.stop.name;
        if (name !== 'Half-time')
          this.lostTime += STEP * (name === 'Goal' || name === 'Penalty' ? 0.85 : 0.11);
        this.regroup();
        if (this.t >= this.stop.at) this.restart();
        return;
      }
      // The referee has placed the ball. No live clock, challenge, encroachment
      // or movement off the mark before the first touch releases it.
      if (this.restartKick) {
        const a = this.restartKick,
          p = this.players[a.taker];
        if (this.t >= p.readyAt) {
          this.restartKick = null;
          this.launch(p);
          const f = this.ball.flight;
          if (f) {
            const entry = {
              t: this.t,
              side: a.side,
              name: a.name,
              x: a.x,
              y: a.y,
              taker: a.taker,
              routine: a.piece.routine,
              target: a.piece.target,
              wall: a.piece.wall.length,
              mark: a.piece.mark,
              shot: f.log || null,
              outcome: 'In flight',
            };
            this.restartLog.push(entry);
            if (!f.log) f.restartEntry = entry;
          }
        }
        return;
      }
      this.stats[this.side].possession += STEP;
      if (this.ticks % 5 === 0 || this.replan) this.updateShape();
      if (this.attackingStage >= 23 && this.owner?.plan?.route && Runs.revised(this, this.owner))
        this.owner.thinkAt = this.t;
      for (const p of this.active) {
        if (this.t + 1e-8 >= p.thinkAt) {
          if (this.owner === p) this.onBall(p);
          else this.offBall(p);
        }
      }
      this.analytics?.beforeMove(this);
      for (const p of this.active) this.move(p);
      this.analytics?.afterMove(this);
      this.separateBodies();
      if (this.owner) {
        if (!this.owner.plan?.penalty) this.syncBall();
        this.tackle();
        const p = this.owner;
        if (p?.plan && !p.trap && this.t >= p.readyAt && ['pass', 'shot'].includes(p.plan.type)) {
          const view = p.plan.view;
          if (view && view.visible > 0.38 && shotView(p, this.onField[1 - p.s], this.ball).visible < 0.12)
            this.onBall(p);
          else this.launch(p);
        }
      } else if (this.ball.flight) this.travel();
      if (this.replan && !this.stop) {
        this.updateShape();
        for (const p of this.active) if (p !== this.owner && p.thinkAt <= this.t) this.offBall(p);
      }
      // Publish one complete live decision with the new owner on the same tick.
      if (this.owner && !this.owner.plan) {
        const receiver = this.owner;
        this.onBall(receiver);
        if (receiver.plan.oneTouch || receiver.plan.firstTime) {
          receiver.lastControl.delay = 0;
          this.launch(receiver);
        }
      }
    }
    advance(seconds) {
      for (let i = 0, n = Math.round(seconds / STEP); i < n && !this.ended; i++) this.step();
    }
  }
  const api = {
    Clubs,
    Finishing,
    skillsFor,
    Rules,
    Pieces,
    Analytics,
    Planning,
    Defence,
    Tactics,
    Spacing,
    Runs,
    Match,
    FORMS,
    TEAM_NAMES,
    INSTRUCTIONS,
    STEP,
    W,
    H,
    dist,
    local,
    passWindow,
    shotView,
    keeperTarget,
    keeperChance,
    jumpHeight,
    aerialRating,
    FEET,
    SKILLS,
    execution,
    skillProfile,
    bodyNote,
    heightAt,
    defaults,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchLab = api;
})(globalThis);
