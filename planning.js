/* PitchLab • phase assignments, role advice and isolated shape previews */
(function (root) {
  'use strict';
  const positions = ['GK', 'LB', 'RB', 'CB', 'LWB', 'RWB', 'DM', 'CM', 'LM', 'RM', 'AM', 'LW', 'RW', 'ST'];
  // Adjacent positions share some of their movements. Defaults are illustrative.
  const links = [
    'LB LWB LM LW',
    'RB RWB RM RW',
    'CB DM CM AM ST',
    'LB CB RB',
    'LM CM RM',
    'LW AM RW',
    'LW ST RW',
    'RWB DM LWB',
  ];
  const adjacent = Object.fromEntries(positions.map((k) => [k, new Set()]));
  for (const path of links) {
    const keys = path.split(' ');
    for (let i = 1; i < keys.length; i++) {
      adjacent[keys[i]].add(keys[i - 1]);
      adjacent[keys[i - 1]].add(keys[i]);
    }
  }
  function familiarity(starts, custom) {
    const values = {};
    for (const pos of positions) {
      if ((pos === 'GK') !== starts.includes('GK')) continue;
      const own = custom?.[pos];
      values[pos] =
        Number.isInteger(own) && own >= 1 && own <= 20
          ? own
          : starts.includes(pos)
            ? 20
            : starts.some((k) => adjacent[k].has(pos))
              ? 15
              : starts.some((k) => [...adjacent[k]].some((n) => adjacent[n].has(pos)))
                ? 10
                : 5;
    }
    return values;
  }
  function grade(value) {
    return value >= 18
      ? 'Natural'
      : value >= 14
        ? 'Accomplished'
        : value >= 10
          ? 'Competent'
          : value >= 6
            ? 'Learning'
            : 'Unfamiliar';
  }
  const identity = Array.from({ length: 11 }, (_, i) => i + 1);
  function layouts(forms, source) {
    const out = { attack: {}, defend: {} };
    for (const phase of Object.keys(out))
      for (const key of Object.keys(forms)) {
        const a = source?.[phase]?.[key];
        if (
          Array.isArray(a) &&
          a.length === 11 &&
          a[0] === 1 &&
          identity.every((n) => a.includes(n)) &&
          a.some((v, i) => v !== i + 1)
        )
          out[phase][key] = a.slice();
      }
    return out;
  }
  function slots(forms, key, order) {
    if (!order) return forms[key];
    const assigned = {};
    order.forEach((shirt, i) => {
      const original = forms[key][i + 1];
      assigned[shirt] = { ...original, line: original.line.map((n) => order[n - 1]) };
    });
    return assigned;
  }
  function swap(order, a, b) {
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 2 || a > 11 || b < 2 || b > 11 || a === b)
      return null;
    const list = (order || identity).slice(),
      i = list.indexOf(a),
      j = list.indexOf(b);
    [list[i], list[j]] = [b, a];
    return list;
  }
  const groups = [
    [/Line keeper/, 'reflexes handling oneOnOnes concentration'],
    [/Safety-first/, 'decisions passing composure technique'],
    [/Playmaking keeper/, 'passing vision firstTouch composure'],
    [/Sweeper keeper/, 'anticipation decisions acceleration handling'],
    [/Goalkeeper/, 'handling reflexes reach positioning'],
    [/Poacher/, 'finishing offTheBall anticipation composure'],
    [/Target forward/, 'heading jumpingReach strength firstTouch'],
    [/Second striker|Shadow striker/, 'offTheBall acceleration finishing anticipation'],
    [/Centre forward|Deep-lying forward|False nine/, 'firstTouch teamwork passing strength'],
    [
      /Wide forward|Inside forward|Channel forward|Advanced forward/,
      'acceleration offTheBall finishing pace',
    ],
    [/Box-to-box playmaker/, 'passing vision endurance offTheBall'],
    [/Stepping centre-back/, 'positioning firstTouch decisions passing'],
    [/Playmaking wing-back/, 'vision passing firstTouch endurance'],
    [/playmaker|Playmaking|Ball-playing|Inverted wing-back/, 'vision passing technique decisions'],
    [/Stopping|Pressing/, 'aggression workRate tackling anticipation'],
    [/Tracking|^Wide cover$/, 'workRate endurance positioning marking'],
    [/outlet/, 'pace offTheBall firstTouch decisions'],
    [/Screening|Holding midfielder|Half-back|Dropping/, 'positioning anticipation teamwork tackling'],
    [/Covering|Wide covering/, 'positioning pace anticipation marking'],
    [/Wide centre-back/, 'positioning passing pace strength'],
    [/defender|Inverted full-back/, 'marking positioning heading tackling'],
    [/Advanced wing-back/, 'offTheBall acceleration endurance crossing'],
    [/Inverted winger/, 'technique agility control firstTouch'],
    [/Box-to-box midfielder|Mezzala/, 'endurance offTheBall teamwork passing'],
    [/Attacking midfielder/, 'vision control passing offTheBall'],
  ];
  function fit(p, pos, role, ip) {
    let keys = groups.find(([re]) => re.test(role))?.[1];
    if (!keys)
      keys = !ip
        ? 'positioning marking tackling teamwork'
        : /back|Winger|Wide midfielder/.test(role)
          ? 'crossing pace endurance control'
          : 'passing decisions firstTouch teamwork';
    const attributes = keys
      .split(' ')
      .map((key) => ({ key, label: key.replace(/([A-Z])/g, ' $1').toLowerCase(), value: p[key] }));
    const level = p.familiarity[pos],
      ability = attributes.reduce((n, a) => n + a.value, 0) / attributes.length;
    return {
      role,
      pos,
      level,
      grade: grade(level),
      attributes,
      ability,
      score: Math.round(5 * (0.7 * ability + 0.3 * level)),
    };
  }
  // The preview is deliberately isolated. Rebuilding it must not touch this
  // match's decision clocks, pending pass, event counts or random streams.
  function preview(original, s, ball) {
    let rest = null;
    const { constructor: Match } = original;
    const frame = (inPossession) => {
      const m = new Match({ ...original.configuration(), seed: original.seed, analytics: false });
      m.side = inPossession ? s : 1 - s;
      const orient = (q) => (s ? { x: 105 - q.x, y: 68 - q.y } : { x: q.x, y: q.y });
      m.gainedAt = -10;
      m.defence = null;
      m.exchange = null;
      m.transition = null;
      Object.assign(m.ball, orient(ball), { owner: null, flight: null });
      for (const p of m.players) {
        const z = m.slot(p);
        p.energy = original.players[p.id].energy;
        p.assignment = null;
        p.duty = null;
        p.plan = null;
        p.commit = null;
        const bx = p.s === s ? ball.x : 105 - ball.x;
        const base = Math.max(10, Math.min(68, bx * 0.68 - (p.s === m.side ? 4 : 10)));
        const x = p.n === 1 ? 5 : Math.min(99, base + z.d * 35);
        p.x = p.s ? 105 - x : x;
        p.y = 34 + (p.s ? -z.y : z.y);
        p.anchor = { x: p.x, y: p.y };
      }
      const d = (p) => Math.hypot(m.ball.x - p.x, m.ball.y - p.y);
      const carrier = m.squads[m.side].slice().sort((a, b) => d(a) - d(b))[0];
      m.ball.owner = m.lastTouch = carrier.id;
      carrier.x = m.ball.x;
      carrier.y = m.ball.y;
      // Settle the neighbours once before measuring the role anchors.
      for (let i = 0; i < 2; i++) {
        m.updateShape(true);
        if (i === 0) for (const p of m.players) if (p !== carrier) Object.assign(p, p.anchor);
      }
      if (inPossession) rest = m.rest;
      return m.squads[s].map((p) => {
        const job = inPossession ? p.duty : p.assignment;
        const target = inPossession ? p.anchor : job?.target || p.anchor;
        const at = orient(target);
        return {
          x: at.x,
          y: at.y,
          anchor: orient(p.anchor),
          action: inPossession ? job?.action : job?.outlet ? 'Offer an outlet' : job?.task,
          why: inPossession ? job?.reason : job?.why,
          partner: inPossession ? job?.partner : job?.backup,
        };
      });
    };
    const ip = frame(true),
      oop = frame(false);
    const rows = original.squads[s].map((p, i) => {
      const a = ip[i],
        d = oop[i],
        distance = Math.hypot(d.x - a.x, d.y - a.y);
      const level = p.familiarity[original.slot(p, false).pos];
      const pace = (4.25 + 0.23 * p.pace) * (0.66 + 0.34 * p.energy);
      return {
        id: p.id,
        n: p.n,
        attack: a,
        defend: d,
        distance,
        longMove: distance > 26,
        seconds: distance / (pace * 0.78) + (20 - level) * 0.012,
        regainSeconds: distance / (pace * 0.78) + (20 - p.familiarity[original.slot(p, true).pos]) * 0.012,
      };
    });
    const warnings = [];
    const field = rows.slice(1),
      back = field.filter((q) => q.attack.x < ball.x - 2);
    const longest = field.slice().sort((a, b) => b.distance - a.distance)[0];
    if (ball.x > 38 && back.length < 3)
      warnings.push({ n: longest.n, text: 'Only ' + back.length + ' outfield players behind the ball.' });
    for (const row of field) {
      const p = original.players[row.id];
      // The longest route has a dedicated button, even for short transitions.
      if (row !== longest && row.longMove)
        warnings.push({ n: p.n, text: p.last + ' has ' + Math.round(row.distance) + ' m to recover.' });
      const near = field.find(
        (q) => q.n > p.n && Math.hypot(q.attack.x - row.attack.x, q.attack.y - row.attack.y) < 4.5,
      );
      if (near)
        warnings.push({
          n: p.n,
          text: p.last + ' and ' + original.players[near.id].last + ' share a lane within 4.5 m.',
        });
      if ([true, false].some((phase) => p.familiarity[original.slot(p, phase).pos] < 10))
        warnings.push({ n: p.n, text: p.last + ' is learning a position.' });
      if (p.ip.special === 'stepCB' && original.slot(p, true).line.length < 3)
        warnings.push({ n: p.n, text: p.last + ' needs two other centre-backs to step out.' });
    }
    if (rest?.blocked.length) warnings.push({ n: original.players[rest.blocked[0]].n, text: rest.reason });
    return { rows, ball: { ...ball }, warnings, behind: back.length, longest, rest };
  }
  const api = { familiarity, grade, layouts, slots, swap, fit, preview };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchPlanning = api;
})(globalThis);
