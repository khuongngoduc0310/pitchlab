/* PitchLab tactical policy. Coordinates are in metres measured from the team's own goal.
   Configuration is persistent. Decisions and partnerships describe one live situation. */
(function (root) {
  'use strict';
  const Rotations =
    typeof module !== 'undefined' && module.exports ? require('./rotations.js') : root.PitchRotations;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const group = (pos) =>
    ['LB', 'RB'].includes(pos)
      ? 'FB'
      : ['LWB', 'RWB'].includes(pos)
        ? 'WB'
        : ['LW', 'RW', 'LM', 'RM'].includes(pos)
          ? 'W'
          : pos;
  const TEAM = {
    mentality: [
      'Very defensive',
      'Defensive',
      'Cautious',
      'Balanced',
      'Positive',
      'Attacking',
      'Very attacking',
    ],
    directness: ['Much shorter', 'Shorter', 'Mixed', 'More direct', 'Much more direct'],
    tempo: ['Much lower', 'Lower', 'Normal', 'Higher', 'Much higher'],
    build: ['Play out of defence', 'Balanced', 'Bypass the press'],
    focus: ['Balanced', 'Left', 'Centre', 'Right', 'Both flanks'],
    leftRun: ['Hold', 'Overlap', 'Underlap'],
    rightRun: ['Hold', 'Overlap', 'Underlap'],
    space: ['Mixed', 'To feet', 'Into space'],
    finalThird: ['Balanced', 'Work into box', 'Shoot on sight', 'Early crosses'],
    delivery: ['Mixed', 'Low', 'Whipped', 'Floated'],
    freedom: ['Disciplined', 'Balanced', 'Expressive'],
    regain: ['Counterattack', 'Balanced', 'Secure possession'],
    keeperSpeed: ['Slow down', 'Normal', 'Release quickly'],
    distribute: ['Mixed', 'Centre-backs', 'Full-backs', 'Midfield', 'Forwards'],
    keeperLength: ['Mixed', 'Short', 'Long'],
    cover: ['Balanced', 'Keep an extra player back', 'Release both sides'],
  };
  function defaults() {
    return {
      mentality: 'Balanced',
      directness: 'Mixed',
      tempo: 'Normal',
      build: 'Balanced',
      focus: 'Balanced',
      leftRun: 'Overlap',
      rightRun: 'Overlap',
      space: 'Mixed',
      finalThird: 'Balanced',
      delivery: 'Mixed',
      freedom: 'Balanced',
      regain: 'Balanced',
      keeperSpeed: 'Normal',
      distribute: 'Mixed',
      keeperLength: 'Mixed',
      cover: 'Balanced',
      defWidth: 50,
    };
  }
  const INHERIT = 'Role default';
  const OPTIONS = {
    runs: ['Hold position', 'Balanced', 'Make forward runs', 'Come short', 'Attack channels'],
    width: ['Stay wider', 'Balanced', 'Sit narrower'],
    roam: ['Keep shape', 'Roam'],
    passing: ['Shorter', 'Mixed', 'More direct'],
    risk: ['Keep it simple', 'Balanced', 'Take more risks'],
    dribble: ['Less often', 'Balanced', 'More often'],
    route: ['Run wide', 'Balanced', 'Cut inside'],
    shoot: ['Less often', 'Balanced', 'More often'],
    cross: ['Less often', 'Balanced', 'More often'],
    from: ['Early', 'Mixed', 'Byline'],
    receive: ['To feet', 'Mixed', 'Into space'],
  };
  const PLAYER = Object.fromEntries(Object.entries(OPTIONS).map(([k, v]) => [k, [INHERIT, ...v]]));
  const TRAITS = [
    'None',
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
    'Comes deep',
    'Plays one-twos',
    'Dictates tempo',
    'Tries long shots',
    'Dives into tackles',
  ];
  const role = (brief, values = {}, locks = [], special = '') => ({ brief, values, locks, special });
  const ROLES = {
    'Safety-first keeper': role(
      'Stay near goal. Under pressure prefer a long pass toward the touchline over a short central pass.',
      { passing: 'More direct', risk: 'Keep it simple', dribble: 'Less often' },
      ['dribble'],
      'safety',
    ),
    'Stepping centre-back': role(
      'Step out of a back three into a vacant midfield lane while two defenders protect the middle.',
      { passing: 'Shorter', dribble: 'More often' },
      [],
      'stepCB',
    ),
    'Playmaking wing-back': role(
      'Stay below the winger for a return pass and look for a switch or a runner.',
      { risk: 'Take more risks', receive: 'To feet', cross: 'Less often', runs: 'Come short' },
      [],
      'wideMaker',
    ),
    'Advanced wing-back': role(
      'Run beyond the opposing full-back to receive high on the flank when the team can cover.',
      { runs: 'Make forward runs', receive: 'Into space', from: 'Byline' },
      ['runs'],
      'advancedBack',
    ),
    'Box-to-box playmaker': role(
      'Help the first pass from deep, then move beyond a holding partner to create between the lines.',
      { risk: 'Take more risks', roam: 'Roam', receive: 'To feet' },
      [],
      'mobileMaker',
    ),
    'Free playmaker': role(
      'Move across the pitch to find an unmarked pocket with a passing angle to the carrier.',
      { roam: 'Roam', receive: 'To feet', risk: 'Take more risks' },
      ['roam'],
      'free',
    ),
    'Second striker': role(
      'Support the striker at first. Attack the opposite shoulder when the striker checks short or pins a defender.',
      { runs: 'Make forward runs', receive: 'Into space' },
      ['runs'],
      'second',
    ),
    'Wide forward': role(
      'Stretch the last line, run beyond the outside defender and attack the far post on opposite-side deliveries.',
      { runs: 'Make forward runs', receive: 'Into space', cross: 'Less often', shoot: 'More often' },
      ['runs'],
      'wideRun',
    ),
    'Centre forward': role(
      'Connect with midfield when isolated and lead the line when support arrives.',
      { receive: 'To feet', passing: 'Mixed' },
      [],
      'linkNine',
    ),
    Poacher: role(
      'Stay between the posts on the last shoulder and dart across the nearest defender for a finish.',
      {
        runs: 'Make forward runs',
        roam: 'Keep shape',
        shoot: 'More often',
        dribble: 'Less often',
        receive: 'Into space',
      },
      ['runs', 'roam'],
      'poacher',
    ),
    Goalkeeper: role('Stay near the goal and offer a safe return pass.', { passing: 'Mixed' }),
    'Sweeper keeper': role(
      'Move up behind the line to receive and recycle passes.',
      { risk: 'Take more risks' },
      [],
      'sweep',
    ),
    'Playmaking keeper': role(
      'Offer a short outlet and initiate build-up.',
      { passing: 'Shorter', risk: 'Take more risks' },
      [],
      'maker',
    ),
    'Central defender': role(
      'Hold the back line and recycle possession.',
      { runs: 'Hold position', risk: 'Keep it simple' },
      ['runs'],
    ),
    'Ball-playing defender': role(
      'Stay connected to the back line and break lines with passes.',
      { runs: 'Hold position', risk: 'Take more risks' },
      ['runs'],
      'maker',
    ),
    'Wide centre-back': role(
      'Spread to support the outside channel and carry out of defence.',
      { width: 'Stay wider', dribble: 'More often' },
      ['width'],
      'wideCB',
    ),
    'Full-back': role('Support the winger while keeping a recovery route.', {
      runs: 'Balanced',
      width: 'Stay wider',
    }),
    'Overlapping full-back': role('Go around a winger who moves inside when cover is available.', {
      runs: 'Make forward runs',
      cross: 'More often',
      width: 'Stay wider',
    }),
    'Wing-back': role(
      'Advance into wide space and supply the penalty area.',
      { runs: 'Make forward runs', cross: 'More often', width: 'Stay wider', route: 'Run wide' },
      ['runs'],
    ),
    'Inverted full-back': role(
      'Start wide, then move inside as the centre-backs shift. Two inverted full-backs narrow together.',
      { runs: 'Hold position', width: 'Sit narrower' },
      ['runs', 'width'],
      'tuck',
    ),
    'Inverted wing-back': role(
      'Start wide. Step inside when the winger supplies width, the lane is open and teammates can cover.',
      { width: 'Sit narrower', passing: 'Shorter' },
      ['width'],
      'invert',
    ),
    'Holding midfielder': role(
      'Protect the centre behind the ball and cover advancing full-backs.',
      { runs: 'Hold position', roam: 'Keep shape', shoot: 'Less often' },
      ['runs', 'roam'],
      'hold',
    ),
    'Deep-lying playmaker': role(
      'Stay available in front of the defence and switch play.',
      { runs: 'Come short', risk: 'Take more risks', dribble: 'Less often' },
      [],
      'maker',
    ),
    'Half-back': role(
      'Drop into a free gap between the centre-backs. If a teammate takes it, stay in front.',
      { runs: 'Hold position', passing: 'Shorter' },
      ['runs'],
      'split',
    ),
    'Central midfielder': role('Connect nearby teammates and move into space between lines.'),
    'Box-to-box midfielder': role(
      'Support both penalty areas with late runs from midfield.',
      { runs: 'Make forward runs', roam: 'Roam' },
      [],
      'late',
    ),
    'Central playmaker': role(
      'Offer a passing angle and find runners ahead.',
      { risk: 'Take more risks', roam: 'Roam' },
      [],
      'maker',
    ),
    Mezzala: role(
      'Move into the outside half-space and support the winger.',
      { runs: 'Make forward runs', width: 'Stay wider', roam: 'Roam' },
      [],
      'halfSpace',
    ),
    'Advanced playmaker': role(
      'Find pockets between the lines and release runners.',
      { roam: 'Roam', risk: 'Take more risks', receive: 'To feet' },
      [],
      'maker',
    ),
    'Shadow striker': role(
      'Run beyond a dropping striker to attack the box.',
      { runs: 'Make forward runs', shoot: 'More often', receive: 'Into space' },
      ['runs'],
      'late',
    ),
    'Attacking midfielder': role('Link the midfield and striker in front of the penalty area.', {
      runs: 'Balanced',
      dribble: 'More often',
    }),
    'Wide midfielder': role('Supply the front line from a deeper wide position.', {
      width: 'Stay wider',
      cross: 'More often',
    }),
    Winger: role('Keep width, attack the outside shoulder and deliver crosses.', {
      width: 'Stay wider',
      route: 'Run wide',
      dribble: 'More often',
      cross: 'More often',
    }),
    'Inside forward': role(
      'Start wide and attack the space between full-back and centre-back.',
      { runs: 'Make forward runs', route: 'Cut inside', shoot: 'More often', cross: 'Less often' },
      ['route'],
      'inside',
    ),
    'Inverted winger': role(
      'Carry inside and combine with the overlapping player.',
      { route: 'Cut inside', dribble: 'More often' },
      [],
      'cut',
    ),
    'Wide playmaker': role(
      'Leave the outside lane and create from the half-space.',
      { width: 'Sit narrower', risk: 'Take more risks', roam: 'Roam' },
      [],
      'maker',
    ),
    'Channel forward': role('Run between centre-back and full-back.', {
      runs: 'Attack channels',
      receive: 'Into space',
    }),
    'Advanced forward': role(
      'Stay high, threaten the space behind and finish moves.',
      { runs: 'Make forward runs', receive: 'Into space', shoot: 'More often' },
      [],
      'high',
    ),
    'Target forward': role(
      'Pin the centre-backs and offer a central target for direct passes.',
      { roam: 'Keep shape', receive: 'To feet', dribble: 'Less often' },
      ['roam'],
      'target',
    ),
    'False nine': role(
      'Drop between the lines and draw a defender away for a runner.',
      { runs: 'Come short', roam: 'Roam', risk: 'Take more risks', receive: 'To feet' },
      ['runs'],
      'false9',
    ),
    'Deep-lying forward': role('Drop off the back line and bring runners into play.', {
      runs: 'Come short',
      receive: 'To feet',
      passing: 'Shorter',
    }),
  };
  const groups = {
    GK: ['Sweeper keeper', 'Goalkeeper', 'Playmaking keeper', 'Safety-first keeper'],
    CB: ['Ball-playing defender', 'Central defender', 'Wide centre-back', 'Stepping centre-back'],
    FB: [
      'Overlapping full-back',
      'Full-back',
      'Wing-back',
      'Inverted full-back',
      'Inverted wing-back',
      'Playmaking wing-back',
      'Advanced wing-back',
    ],
    WB: [
      'Wing-back',
      'Full-back',
      'Inverted wing-back',
      'Inverted full-back',
      'Playmaking wing-back',
      'Advanced wing-back',
    ],
    DM: [
      'Holding midfielder',
      'Deep-lying playmaker',
      'Half-back',
      'Central midfielder',
      'Box-to-box playmaker',
      'Box-to-box midfielder',
    ],
    CM: [
      'Central playmaker',
      'Central midfielder',
      'Box-to-box midfielder',
      'Mezzala',
      'Holding midfielder',
      'Deep-lying playmaker',
      'Box-to-box playmaker',
    ],
    AM: ['Advanced playmaker', 'Shadow striker', 'Attacking midfielder', 'Free playmaker', 'Second striker'],
    W: ['Winger', 'Wide midfielder', 'Inverted winger', 'Inside forward', 'Wide playmaker', 'Wide forward'],
    ST: [
      'Channel forward',
      'Advanced forward',
      'Target forward',
      'False nine',
      'Deep-lying forward',
      'Centre forward',
      'Poacher',
      'Second striker',
    ],
  };
  function roles(pos) {
    return groups[group(pos)] || groups.CM;
  }
  function roleName(pos, setup) {
    const name = setup?.roles?.[pos];
    return roles(pos).includes(name)
      ? name
      : { RW: 'Inverted winger', RM: 'Wide midfielder', LM: 'Wide midfielder' }[pos] || roles(pos)[0];
  }
  function setup(config = {}, legacy) {
    const out = { roles: {} };
    for (const [pos, r] of Object.entries(config.roles || {}))
      if (Object.hasOwn(groups, group(pos)) && roles(pos).includes(r)) out.roles[pos] = r;
    for (const [k, items] of Object.entries(PLAYER)) out[k] = items.includes(config[k]) ? config[k] : INHERIT;
    if (OPTIONS.runs.includes(legacy)) out.runs = legacy;
    if (OPTIONS.risk.includes(legacy)) out.risk = legacy;
    return out;
  }
  const level = (list, x) => list.indexOf(x) - (list.length - 1) / 2;
  const rating = (k, x) => level(OPTIONS[k], x);
  function resolve(team, pos, cfg, trait) {
    const name = roleName(pos, cfg),
      def = ROLES[name],
      v = {},
      source = {};
    for (const k in PLAYER) {
      const own = cfg[k] && cfg[k] !== INHERIT && !def.locks.includes(k);
      const fallback = def.values[k] || (k === 'roam' ? 'Keep shape' : OPTIONS[k][1]);
      v[k] = own ? cfg[k] : fallback;
      source[k] = def.locks.includes(k)
        ? 'Locked by role'
        : own
          ? 'Player'
          : def.values[k]
            ? 'Role'
            : 'Default';
    }
    const mentality = level(TEAM.mentality, team.mentality);
    const freedom = level(TEAM.freedom, team.freedom);
    const tempo = level(TEAM.tempo, team.tempo);
    const directness = level(TEAM.directness, team.directness);
    const risk = clamp(
      team.risk / 100 +
        mentality * 0.058 +
        rating('risk', v.risk) * 0.24 +
        (trait === 'Tries through balls' ? 0.055 : 0),
      0,
      1,
    );
    const keeper = pos === 'GK';
    const distance =
      keeper && team.keeperLength !== 'Mixed'
        ? team.keeperLength === 'Long'
          ? 2
          : -2
        : clamp(
            directness + rating('passing', v.passing) + (trait === 'Distributes short' ? -0.45 : 0),
            -2.5,
            2.5,
          );
    const pace = clamp(tempo + (keeper ? level(TEAM.keeperSpeed, team.keeperSpeed) * 1.65 : 0), -3, 3);
    const wait = 1 - 0.14 * pace - (trait === 'Dictates tempo' ? pace * 0.036 : 0);
    const hold = v.runs === 'Hold position',
      short = v.runs === 'Come short';
    return {
      name,
      pos,
      group: group(pos),
      ...def,
      v,
      source,
      trait,
      keeper,
      mentality,
      freedom,
      tempo: pace,
      distance,
      wait,
      risk,
      hold,
      short,
      forward: ['Make forward runs', 'Attack channels'].includes(v.runs),
      receive: v.receive !== 'Mixed' || source.receive === 'Player' ? v.receive : team.space,
      width: -rating('width', v.width) * 4 + (trait === 'Stays wide' ? 2 : 0),
      carry: rating('dribble', v.dribble) * 9 + (trait === 'Takes on defenders' ? 4 : 0),
      route: rating('route', v.route) + (trait === 'Cuts inside' ? 0.38 : 0),
      shoot:
        rating('shoot', v.shoot) * 8 +
        (team.finalThird === 'Shoot on sight' ? 5 : team.finalThird === 'Work into box' ? -13 : 0),
      cross: rating('cross', v.cross) * 11,
      roaming: v.roam === 'Roam' || (freedom > 0 && source.roam === 'Default'),
    };
  }
  function phase(m, s, b) {
    const t = m.teams[s],
      won = m.t - m.gainedAt < 3.2;
    if (won && t.regain === 'Secure possession') return 'Secure possession';
    if (
      won &&
      (t.regain === 'Counterattack' ||
        (m.owner &&
          b.x > 36 &&
          b.x < 78 &&
          m.onField[1 - s].filter((q) => q.n !== 1 && (s ? 105 - q.x : q.x) > b.x).length < 5))
    )
      return 'Counterattack';
    return b.x < 35 ? 'Build-up' : b.x < 70 ? 'Progression' : b.x < 88 ? 'Final third' : 'Penalty area';
  }
  // A duty is a preference for an action as well as a location. Commitments to
  // protect space and invitations to run have different effects in offBall().
  function duty(e, action, reason, intent, partner) {
    e.action = action;
    e.reason = reason;
    e.intent = intent;
    e.partner = partner?.p.id ?? null;
    e.canRun = intent === 'run' && !e.ip.hold && !e.ip.short;
  }
  function phaseJob(e, state, b, deep, limit, clear, lerp) {
    const { ip, z } = e;
    const build = state === 'Build-up',
      secure = state === 'Secure possession',
      counter = state === 'Counterattack',
      final = state === 'Final third' || state === 'Penalty area';
    const side = Math.sign(z.y) || Math.sign(b.y - 34) || 1;
    const near = side * (b.y - 34) >= 0;
    const link = (label, reason) => duty(e, label, reason, 'show');
    const stay = (label, reason) => duty(e, label, reason, 'stay');
    if (ip.keeper) {
      if (ip.special === 'safety') {
        e.x = Math.min(6, e.x);
        stay('Protect the goal', 'Leave space to clear toward the flank if the press arrives.');
      } else if (ip.special === 'maker' && (build || secure)) {
        e.y += clamp((b.y - 34) * 0.22, -3, 3);
        link('Open the return angle', 'Move across behind the ball to restart the build-up on either side.');
      } else if (ip.special === 'sweep' && !build) {
        stay('Support the high line', 'Move up behind the defenders to collect a pass back or a loose ball.');
      } else stay('Offer a safe return', 'Stay close to goal as the last passing option.');
      return;
    }
    if (ip.group === 'CB') {
      if (ip.special === 'wideCB' && !ip.hold && !ip.short) {
        const advance = !build && !secure && near && b.x > deep + 12 && clear(e.x + 4, e.y);
        e.x += advance ? 4 : -3;
        if (advance) link('Support the flank', 'Step into the free outside channel below the wide player.');
        else
          stay(
            'Protect the outside gap',
            'Stay connected to the centre while the ball is elsewhere or the lane is closed.',
          );
      } else if ((build || secure) && ip.special === 'maker') {
        e.y += side * 2;
        stay(
          'Open a passing angle',
          'Split to receive from the keeper and look for a pass through midfield.',
        );
      } else
        stay('Hold the back line', 'Keep a return pass available and protect the space behind the attack.');
      return;
    }
    if (ip.group === 'FB' || ip.group === 'WB' || ip.special === 'split') return;
    if (ip.hold) {
      if (ip.special === 'hold') e.x = Math.min(e.x, deep + (final ? 13 : 10));
      stay(
        'Hold position',
        ip.special === 'hold'
          ? 'Stay in front of the centre-backs and protect the pass through the middle.'
          : 'Keep the assigned position behind the move.',
      );
    } else if (secure) {
      e.x = lerp(e.x, b.x, ip.group === 'ST' ? 0.1 : 0.23);
      link('Give a short option', 'Stay close to the new carrier until the team has secured possession.');
    } else if (ip.special === 'target') {
      e.x = Math.min(limit - 1, e.x + (build ? 2 : 0));
      stay('Pin the centre-backs', 'Occupy the last line and offer a direct ball to feet for a layoff.');
    } else if (ip.special === 'false9' || (ip.group === 'ST' && ip.short)) {
      if (build) e.x += ip.special === 'false9' ? 4 : 2;
      if (final) e.x = Math.min(e.x, b.x + (ip.special === 'false9' ? 1 : 5));
      link(
        'Drop to receive',
        ip.special === 'false9'
          ? 'Come between the lines and look for a runner beyond.'
          : 'Offer a pass to feet and bring the supporting line into play.',
      );
    } else if (ip.short && ip.special !== 'maker') {
      link('Drop to receive', 'Step towards the ball to offer a short passing angle.');
    } else if (ip.special === 'maker') {
      if (ip.name === 'Deep-lying playmaker') {
        e.x = Math.min(e.x, deep + (final ? 15 : 10));
        link('Show below the ball', 'Offer a return pass in front of the defence and look for a switch.');
      } else if (ip.group === 'W') {
        if (!build && ip.source.width !== 'Player') e.y = lerp(e.y, 34 + side * 14, 0.72);
        link('Connect from the flank', 'Find a passing angle between the wide player and the centre.');
      } else {
        if (build && !ip.forward) e.x -= ip.group === 'AM' ? 2 : 4;
        link(
          build ? 'Help the build-up' : 'Find a pocket',
          build
            ? 'Come closer to the first pass out of defence.'
            : 'Offer an angle between opponents to release a runner.',
        );
      }
      if (ip.forward && !build) e.canRun = true;
    } else if (ip.special === 'late') {
      const shadow = ip.group === 'AM';
      e.x -= build ? 5 : 2;
      if (!counter)
        stay(
          shadow ? 'Wait behind the striker' : 'Delay the run',
          'Stay available until a forward opens a lane or a delivery is possible.',
        );
    } else if (ip.special === 'halfSpace') {
      if (ip.source.width !== 'Player') e.y = 34 + side * (build ? 12 : 15);
      if (build || !near)
        link('Offer an inside angle', 'Connect the flank with midfield before running beyond.');
    } else if (ip.group === 'W' && (build || ip.name === 'Wide midfielder')) {
      if (build) e.x -= 4;
      if (!ip.forward || build)
        link('Offer a wide outlet', 'Give the back line a way around pressure on the flank.');
    } else if (ip.group === 'W') {
      if (ip.special === 'inside' && !counter && b.x < 47) {
        link(
          'Stretch the back line',
          'Start outside the full-back and wait for the attack to reach the last line.',
        );
      } else if (ip.name === 'Winger' && near && final && !ip.forward) {
        e.x = Math.min(e.x, b.x + 9);
        link('Offer the cross', 'Stay on the outside shoulder to receive and deliver towards goal.');
      } else if (ip.special === 'cut') e.action = 'Offer an inside angle';
    } else if (ip.group === 'ST' && !ip.short) {
      if (ip.special === 'high') {
        e.x = Math.min(limit - 1, e.x + (counter ? 4 : 1));
        if (!build && ip.forward && clear(e.x, e.y))
          duty(
            e,
            'Run off the shoulder',
            'Stay onside and attack the space behind the last defender.',
            'run',
          );
      }
      if (ip.v.runs === 'Attack channels') {
        const lane = Math.sign(e.y - 34) || side;
        if (!clear(Math.min(e.x, limit - 1), e.y) && ip.source.width !== 'Player') {
          const other = 34 - 7 * lane;
          if (z.line.length === 1 && clear(Math.min(e.x, limit - 1), other)) {
            e.y = other;
            e.action = 'Switch shoulders';
            e.reason = 'The near channel is closed. Offer a pass behind the other centre-back.';
          }
        }
      }
      if (build && !ip.forward)
        stay('Occupy the last line', 'Give the team a reference point beyond midfield.');
    } else if (build && !ip.forward) {
      link('Connect the lines', 'Support the nearest passing triangle while the team plays out.');
    }
  }

  // Find duties by position, never by shirt number. Both flanks plan against the same snapshot.
  function create({ world, local, dist, point, lerp, Spacing, Runs }) {
    // The winger vacates first. The outside runner waits for separation,
    // and a pivot stays underneath until the rotation ends.
    function exchange(m, s, b, entries, cover, deep, limit, freeLane, state) {
      const t = m.teams[s],
        old = m.exchange;
      const cancel = (why) => {
        if (!old) return;
        m.exchange = null;
        m.exchangeAfter = m.t + 1.2;
        m.event(m.players[old.runner].last + ' · ' + why, s, 'shape');
      };
      if (
        m.t < m.exchangeAfter ||
        state === 'Secure possession' ||
        state === 'Counterattack' ||
        !t.overlap ||
        !cover ||
        cover.here.x > b.x + 2 ||
        b.x < 38 ||
        b.x > 88 ||
        m.ball.flight?.kind === 'loose' ||
        (old && (m.t - old.start > 5.5 || b.x < old.startX - 9))
      )
        return cancel('end the rotation and recover shape');
      const sign = old?.sign || Math.sign(b.y - 34);
      if ((b.y - 34) * sign < (old ? 2 : 8) || (sign > 0 ? t.rightRun : t.leftRun) !== 'Overlap')
        return cancel('the ball has left the flank');
      const flank = entries.filter((e) => Math.sign(e.z.y) === sign);
      const back = flank.find((e) => ['FB', 'WB'].includes(e.ip.group));
      const wing = flank.find((e) => e.ip.group === 'W') || (back?.ip.group === 'WB' ? back : null);
      const runner = flank.find((e) => e.ip.special === (wing === back ? 'wideCB' : 'halfSpace'));
      if (
        !runner ||
        runner.station ||
        cover.station ||
        !wing ||
        runner.p === m.owner ||
        runner.p.energy < 0.42 ||
        entries.filter((e) => e !== runner && e.ip.group === 'CB' && e.here.x < b.x + 3).length < 2 ||
        runner.ip.hold ||
        runner.ip.short ||
        (runner.ip.source.width === 'Player' && runner.ip.v.width === 'Sit narrower') ||
        (old && (old.runner !== runner.p.id || old.wing !== wing.p.id || old.cover !== cover.p.id)) ||
        (back !== wing && back && (back.canRun || back.ip.special === 'invert')) ||
        wing.ip.hold ||
        (wing.ip.v.route === 'Run wide' && wing.ip.source.route === 'Player') ||
        (wing.ip.v.width === 'Stay wider' && wing.ip.source.width === 'Player') ||
        (!old && (Math.abs(wing.here.x - b.x) > 15 || runner.here.x < b.x - (wing === back ? 23 : 16)))
      )
        return cancel('the outside run has lost its cover or its partner');
      const lane = 34 + sign * 28,
        pocket = 34 + sign * 14;
      const end = Math.min(limit - 1, Math.max(b.x + 8, wing.here.x + 4), 95);
      const insideX = Math.min(limit - 2, b.x + 3);
      if (
        end < b.x + 2 ||
        !freeLane(runner, end, lane, wing) ||
        (!old?.released && !freeLane(wing, insideX, pocket, runner))
      )
        return cancel('the exchange lane is occupied');
      if (!old) {
        m.exchange = {
          s,
          sign,
          runner: runner.p.id,
          wing: wing.p.id,
          cover: cover.p.id,
          start: m.t,
          startX: b.x,
          released: false,
        };
        m.stats[s].rotations++;
        m.event(wing.p.last + ' moves inside for ' + runner.p.last, s, 'shape');
      }
      const move = m.exchange;
      if (!move.released && (wing.here.y - 34) * sign < 21 && m.t - move.start >= 0.15) {
        move.released = true;
        m.stats[s].released++;
      }
      wing.x = insideX;
      wing.y = pocket;
      wing.lane = 1;
      duty(
        wing,
        'Move off the touchline',
        'Move into the inside channel and open the outside for ' + runner.p.last + '.',
        'stay',
        runner,
      );
      runner.x = move.released ? end : Math.min(b.x - 2, runner.here.x + 2);
      runner.y = move.released ? lane : 34 + sign * 21;
      const partner = wing === back ? 'wing-back' : 'winger';
      duty(
        runner,
        (move.released ? 'Go around the ' : 'Wait for the ') + partner,
        move.released
          ? wing.p.last + ' has cleared the lane. Run outside with ' + cover.p.last + ' covering.'
          : 'Let ' + wing.p.last + ' move infield before crossing into the outside lane.',
        move.released ? 'run' : 'stay',
        wing,
      );
      cover.x = Math.min(cover.x, deep + 10, b.x - 5);
      cover.y = 34 + sign * 8;
      duty(
        cover,
        'Cover the rotation',
        'Stay behind ' + runner.p.last + ' until the wide player returns.',
        'stay',
        runner,
      );
      for (const e of [runner, wing, cover]) e.exchange = true;
    }
    // Resolve the extra roles after the wide pairs have reserved their lanes.
    // A proposed run is a target only. Off-ball choice and movement still decide it.
    function specialists(m, s, b, entries, cover, deep, limit, free, state) {
      const build = state === 'Build-up',
        secure = state === 'Secure possession';
      const front = Math.min(98, limit - 1);
      let stepped = false;
      for (const e of entries) {
        const { ip, here } = e;
        if (
          e.exchange ||
          e.station ||
          e.drop ||
          e === cover ||
          ip.hold ||
          (ip.short && ip.special !== 'wideMaker') ||
          secure
        )
          continue;
        const side = Math.sign(e.z.y) || Math.sign(b.y - 34) || 1;
        const set = (x, y, action, reason, intent, partner) => {
          e.x = Math.min(x, front);
          e.y = y;
          duty(e, action, reason, intent, partner);
        };
        if (ip.special === 'stepCB') {
          const rest = entries.filter(
            (q) => q !== e && q.ip.group === 'CB' && !q.exchange && q.here.x < b.x && q.intent !== 'run',
          );
          const x = Math.min(deep + 11, b.x - 4),
            y = 34 + side * 7;
          if (!stepped && !build && rest.length >= 2 && x > deep + 5 && free(e, x, y) && !m.lastPassBack) {
            set(
              x,
              y,
              'Join the pivot',
              'Two defenders protect the middle. Move into the vacant passing lane.',
              'show',
              rest[0],
            );
            stepped = true;
          } else
            duty(
              e,
              'Keep the back line',
              'Wait for a free midfield lane and two defenders behind the ball.',
              'stay',
            );
        } else if (ip.special === 'mobileMaker') {
          const x = Math.min(front, deep + 23, b.x + 6),
            y = 34 + side * 11;
          if (!build && cover && cover.here.x < b.x && free(e, x, y))
            set(
              x,
              y,
              'Create beyond the pivot',
              cover.p.last + ' covers the centre. Receive between the lines to release a runner.',
              'show',
              cover,
            );
          else
            set(
              deep + 8,
              34 + side * 8,
              'Help the first pass',
              'Come underneath until another midfielder protects the centre.',
              'show',
              cover,
            );
        } else if (ip.special === 'free' && ip.freedom >= 0 && ip.source.width !== 'Player') {
          const spaces = [];
          for (const dx of [6, 13, -5])
            for (const dy of [0, -11, 11, -20, 20]) {
              const x = Math.min(front, Math.max(deep + 12, b.x + dx)),
                y = 34 + dy;
              const d = Math.hypot(x - b.x, y - b.y);
              if (d < 6 || d > 26 || !free(e, x, y)) continue;
              const rivalGap = Math.min(...m.onField[1 - s].map((r) => dist(world(s, x, y), r)));
              spaces.push({
                x,
                y,
                score:
                  Math.min(12, rivalGap) - Math.abs(d - 13) * 0.4 - Math.hypot(x - here.x, y - here.y) * 0.14,
              });
            }
          const best = spaces.sort((a, b) => b.score - a.score)[0];
          if (best)
            set(
              best.x,
              best.y,
              'Roam into space',
              'Leave the central channel if a clearer pocket opens within passing range.',
              'show',
            );
          else duty(e, 'Stay connected', 'All nearby pockets are occupied. Keep the return angle.', 'stay');
        } else if (ip.special === 'second') {
          const nine = entries.find((q) => q !== e && q.ip.group === 'ST' && q.ip.special !== 'second');
          const y = 34 + (nine?.here.y >= 34 ? -8 : 8),
            x = Math.min(front, b.x + 18);
          if (
            nine &&
            !build &&
            (nine.ip.short ||
              nine.ip.special === 'target' ||
              nine.here.x < nine.x - 4 ||
              nine.p === m.owner) &&
            x > here.x &&
            free(e, x, y)
          )
            set(
              x,
              y,
              'Break past the striker',
              nine.p.last + ' occupies the first defender. Attack the opposite shoulder.',
              'run',
              nine,
            );
          else
            set(
              nine ? Math.max(deep + 9, nine.here.x - 7) : deep + 20,
              y,
              'Support the striker',
              'Wait underneath for the striker to engage the back line and a channel to open.',
              'show',
              nine,
            );
        } else if (ip.special === 'wideRun' && e.action !== 'Attack the far post') {
          const x = Math.min(front, b.x + 21),
            y =
              34 +
              side * (e.lane === 1 ? 15 : ip.source.width === 'Player' ? clamp(23 + ip.width, 14, 28) : 23);
          if (!build && x > here.x + 1 && free(e, x, y))
            set(
              x,
              y,
              'Run beyond the full-back',
              'Start on the outside shoulder and attack the space behind the defence.',
              'run',
            );
          else
            set(
              Math.min(front - 2, e.x),
              y,
              'Stretch the last line',
              'Keep the defender wide until there is room to run beyond.',
              'stay',
            );
        } else if (ip.special === 'linkNine') {
          // In the preview, measure the check back from the forward line. Using only
          // the ball as a reference pulled the nine into his own half on goal kicks.
          const line = Math.min(e.x, front);
          const link = entries
            .filter((q) => q !== e && ['CM', 'AM', 'W', 'ST'].includes(q.ip.group))
            .sort((a, b) => dist(a.p, e.p) - dist(b.p, e.p))[0];
          if (!link || dist(link.p, e.p) > 14 || b.x < here.x - 22)
            set(
              m.forwardMovement
                ? Math.max(line - 8, Math.min(line - 4, b.x + 14))
                : Math.min(e.x - 5, b.x + 14),
              34 + side * 4,
              'Connect the attack',
              'The forward line is isolated. Come toward midfield to play a short return.',
              'show',
              link,
            );
          else
            set(
              Math.min(
                front,
                m.forwardMovement || (m.attackingStage && b.x > 44) ? Math.max(line, b.x + 14) : b.x + 14,
              ),
              34 + side * 4,
              'Lead the line',
              'Support is close. Occupy a centre-back and make room for the next pass.',
              'stay',
              link,
            );
        } else if (ip.special === 'poacher') {
          const y = 34 + (Math.sign(b.y - 34) || side) * 3;
          const x = Math.min(front, 99);
          if (b.x > 77 && Math.abs(b.y - 34) > 9 && free(e, x, y))
            set(
              x,
              y,
              'Dart to the near post',
              'Cross the marker as a wide delivery becomes possible.',
              'run',
            );
          else
            set(
              Math.min(front, Math.max(e.x, b.x + 15)),
              34 - side * 2,
              'Wait on the shoulder',
              'Stay between the posts and time the run for the final ball.',
              'stay',
            );
        }
      }
    }
    // Preview only. Pick a nearby pocket around the existing role anchor, after
    // overlaps and partnerships have reserved their lanes. The passer still
    // evaluates the real player position and the normal risk of interception.
    function offerBetweenMarkers(m, s, b, e, rivals, limit, spaceFor) {
      const { ip } = e;
      const high = ip.special === 'high';
      const waiting = ip.special === 'late' && ip.group === 'AM' && e.intent === 'stay';
      if (
        !(high || waiting || ip.special === 'linkNine') ||
        e.p === m.owner ||
        e.lane ||
        e.exchange ||
        e.station ||
        ip.hold ||
        ip.short ||
        ip.source.width === 'Player' ||
        ip.v.runs === 'Attack channels' ||
        (e.partner != null && high)
      )
        return;
      const x = Math.min(e.x, limit - 1);
      if (x < b.x - 3) return;
      const y = e.y,
        near = Math.sign(b.y - 34) || 1;
      function score(tx, ty) {
        const target = world(s, tx, ty);
        const dx = target.x - m.ball.x,
          dy = target.y - m.ball.y;
        const lengthSquared = Math.max(1, dx * dx + dy * dy);
        let lane = 4,
          room = 7;
        for (const rival of rivals) {
          const rx = rival.x - m.ball.x,
            ry = rival.y - m.ball.y;
          // Separate opponents along the pass from the marker at the receiving end.
          const u = (rx * dx + ry * dy) / lengthSquared;
          if (u > 0.08 && u < 0.94) lane = Math.min(lane, Math.hypot(rx - dx * u, ry - dy * u));
          room = Math.min(room, dist(target, rival));
        }
        return (
          lane +
          room -
          0.19 * Math.abs(ty - y) -
          0.23 * Math.abs(tx - x) -
          0.13 * Math.abs(e.here.y - ty) -
          0.14 * Math.abs(ty - b.y)
        );
      }
      // Moving needs to beat the original position by a clear margin.
      let best = score(x, y) + 1.2;
      for (const depth of [0, high ? 2 : 4]) {
        for (const offset of [6, -6, 10, -10, 0]) {
          const tx = x - depth,
            ty = y + offset * near;
          if (Math.abs(ty - 34) > 14 || !spaceFor(e, tx, ty) || tx < b.x - 3) continue;
          const value = score(tx, ty);
          if (value <= best) continue;
          best = value;
          e.x = tx;
          e.y = ty;
          e.reason = 'Move off the marker’s shoulder to open the passing lane. ' + ip.brief;
        }
      }
    }
    function organise(m, s, b, deep, span, limit) {
      const t = m.teams[s],
        team = m.onField[s],
        rivals = m.onField[1 - s],
        state = phase(m, s, b);
      const secure = state === 'Secure possession',
        counter = state === 'Counterattack',
        build = state === 'Build-up';
      const entries = team.map((p) => ({ p, z: m.slot(p, true), ip: p.ip, here: local(s, p) }));
      const job = (e, x, y, reason) => {
        e.x = x;
        e.y = y;
        e.reason = reason;
      };
      const clear = (x, y) => rivals.every((q) => dist(q, world(s, x, y)) > 3.3);
      const spaceFor = (e, x, y) => !entries.some((q) => q !== e && Math.hypot(q.x - x, q.y - y) < 4.7);
      const shortBuild = build && t.build === 'Play out of defence',
        skip = build && t.build === 'Bypass the press';
      const centre = entries.filter((e) => e.ip.pos === 'CB');
      const pivots = entries.filter((e) => e.ip.special === 'split');
      const splitY = 34 + (b.y - 34) * 0.12;
      // One drop per gap. Prefer the nearer pivot and retain the choice through
      // small movements. Losing possession clears these previous duties.
      const dropCost = (e) => Math.hypot(e.here.x - deep, e.here.y - splitY) - (e.p.duty?.drop ? 6 : 0);
      const split =
        !secure &&
        !counter &&
        centre.length === 2 &&
        clear(deep, splitY) &&
        !entries.some(
          (e) => !pivots.includes(e) && !e.ip.keeper && Math.hypot(e.here.x - deep, e.here.y - splitY) < 4.5,
        )
          ? pivots.sort((a, b) => dropCost(a) - dropCost(b) || a.p.id - b.p.id)[0]
          : null;
      const bands = b.y >= 34 ? [1, -1] : [-1, 1];
      const anchors = {};
      for (const e of entries) {
        const { p, z, ip } = e,
          side = Math.sign(z.y) || 1;
        const back = z.d === 0,
          mid = ip.group === 'DM' || ip.group === 'CM';
        let x = deep + span * z.d + (back ? 0 : ip.mentality * 1.75);
        let y = 34 + z.y * (0.81 + t.width * 0.0034) + 0.18 * (b.y - 34) + side * ip.width;
        if (ip.keeper) {
          job(
            e,
            clamp(
              2 + (b.x - 8) * (ip.special === 'sweep' ? 0.14 : 0.089) + (ip.special === 'maker' ? 2 : 0),
              2,
              19,
            ),
            34 + (b.y - 34) * 0.19,
            ip.brief,
          );
          phaseJob(e, state, b, deep, limit, clear, lerp);
          continue;
        }
        if (ip.pos === 'ST') x += 3;
        if (counter && !back && !ip.hold) x += ip.short ? 1 : 7;
        if (secure && !back) {
          x -= 4;
          y = lerp(y, b.y, 0.13);
        }
        if (shortBuild) {
          if (ip.pos === 'CB') {
            x -= 3;
            y += side * 4;
          }
          if (mid) x -= 4;
        }
        if (skip && z.d > 0.35) x += 7;
        if (ip.hold) x -= 2;
        else if (ip.short) x -= 6;
        else if (ip.forward && !['FB', 'WB'].includes(ip.group)) x += 3;
        if (ip.v.runs === 'Attack channels') y += b.y > 34 ? 6 : -6;
        if (ip.roaming && ip.freedom >= 0) y = lerp(y, b.y, ip.freedom > 0 ? 0.24 : 0.14);
        if (ip.special === 'wideCB') {
          y += side * 4;
          x += 4;
        }
        if (ip.special === 'high') x += 3;
        if (ip.special === 'target') y = lerp(y, 34, 0.7);
        if (ip.special === 'false9') x -= 5;
        if (split && ip.pos === 'CB') y += side * 4;
        if (e === split) {
          x = deep;
          y = splitY;
          e.drop = true;
        } else if (ip.special === 'split') {
          x = deep + 12;
          y = 34 + (b.y - 34) * 0.16 + side * (pivots.length > 1 ? 6 : 0);
        }
        if (ip.group === 'FB' || ip.group === 'WB') {
          x += back ? 5 : 0;
        }
        if (p.trait === 'Comes deep' && !ip.hold) x -= 3;
        if (p.trait === 'Runs in behind' && !ip.hold && !ip.short) x += 1.6;
        if (p.trait === 'Holds the line' && back) x -= 1;
        if (p.trait === 'Steps up' && back) x += 1;
        if (p.trait === 'Screens the back line' && mid) x -= 1.5;
        job(e, x, y, ip.brief);
        phaseJob(e, state, b, deep, limit, clear, lerp);
        if (e === split)
          duty(
            e,
            'Split the centre-backs',
            'Drop into the free gap and let the centre-backs spread.',
            'stay',
            pivots.find((q) => q !== e),
          );
        else if (ip.special === 'split')
          duty(
            e,
            'Keep the pivot',
            split
              ? split.p.last + ' has the gap. Stay available in front of the back line.'
              : 'No safe gap to drop into. Protect the space in front instead.',
            'stay',
            split,
          );
        else if (split && ip.pos === 'CB')
          duty(
            e,
            'Spread the back line',
            'Move wider to let ' + split.p.last + ' drop between the centre-backs.',
            'stay',
            split,
          );
      }
      // In a double pivot the midfielder on the ball side offers the next
      // pass. Keep the other behind as insurance. The central band keeps
      // possession switches from making the two exchange jobs each tick.
      const holders = entries.filter((e) => e.ip.group === 'DM' && e.ip.special === 'hold');
      let outlet = null;
      if (holders.length === 2) {
        const near =
          Math.abs(b.y - 34) > 5
            ? Math.sign(b.y - 34)
            : Math.sign(holders.find((e) => e.p.duty?.outlet)?.z.y || b.y - 34) || 1;
        outlet = holders.find((e) => Math.sign(e.z.y) === near);
        const safety = holders.find((e) => e !== outlet);
        // A player on the ball wants a forward angle from the other pivot.
        if (outlet.p === m.owner) outlet = safety;
        const spare = holders.find((e) => e !== outlet);
        const step = secure || shortBuild ? 13 : 17;
        outlet.x = Math.min(deep + step, limit - 2);
        outlet.y = 34 + Math.sign(outlet.z.y) * 9 + (b.y - 34) * 0.12;
        if (!clear(outlet.x, outlet.y)) outlet.x -= 3;
        outlet.outlet = true;
        duty(
          outlet,
          'Stagger the midfield',
          'Offer the next pass ahead of ' + spare.p.last + ' without running beyond the attack.',
          'show',
          spare,
        );
        duty(
          spare,
          'Guard the centre',
          outlet.p.last + ' offers the higher angle. Protect the back line.',
          'stay',
          outlet,
        );
      }
      const cover = entries
        .filter(
          (q) =>
            ['DM', 'CM'].includes(q.ip.group) &&
            q !== split &&
            q !== outlet &&
            !q.ip.forward &&
            q.ip.special !== 'mobileMaker',
        )
        .sort((a, b) => Number(b.ip.hold) - Number(a.ip.hold) || a.x - b.x)[0];
      let coverShift = 0,
        coverDrop = 0;
      // Check both the currently occupied space and the planned destinations.
      // A partner can vacate a planned lane, but cannot instantly vacate their body.
      const freeLane = (e, x, y, partner) =>
        clear(x, y) &&
        !entries.some(
          (q) =>
            q !== e &&
            (Math.hypot(q.here.x - x, q.here.y - y) < 4.4 ||
              (q !== partner && Math.hypot(q.x - x, q.y - y) < 4.7)),
        );
      const behind = centre.filter((q) => q.here.x < b.x + 6).length + Number(!!split && split.here.x < b.x);
      const supportBehind = cover && cover.here.x < b.x + 5;
      const unit = Rotations.plan({
        m,
        s,
        b,
        deep,
        entries,
        centre,
        split,
        cover,
        outlet,
        state,
        local,
        duty,
      });
      const waitForUnit =
        !unit &&
        centre.length <= 2 &&
        (entries.some((e) => e.ip.special === 'tuck') ||
          entries.filter((e) => e.ip.group === 'FB' && e.ip.name === 'Wing-back').length === 2);
      let advancing = null,
        inverted = null;
      for (const sign of bands) {
        const flank = sign === 1 ? 'Right' : 'Left';
        const fb = entries.find((e) => ['FB', 'WB'].includes(e.ip.group) && Math.sign(e.z.y) === sign);
        const wing = entries.find((e) => e.ip.group === 'W' && Math.sign(e.z.y) === sign);
        const plan = sign === 1 ? t.rightRun : t.leftRun;
        const outside = plan === 'Overlap';
        const progress = clamp((b.x - 21) / 28, 0, 1),
          support = clamp(0.63 + sign * clamp((b.y - 34) / 16, -1, 1) * 0.51, 0, 1);
        const strength = progress * support;
        let opened = 0;
        let insideBack = false;
        if (fb?.station) {
          // Its position is shared with the back line or reserved until cover arrives.
          insideBack = fb.station === 'line';
        } else if (fb?.ip.special === 'wideMaker' && !fb.ip.hold && !fb.ip.forward) {
          fb.x = Math.min(deep + 12, Math.max(deep + 2, b.x - 8));
          fb.y =
            34 +
            sign *
              (fb.ip.source.width === 'Player'
                ? clamp(21 + fb.ip.width, 14, 29)
                : wing && Math.abs(wing.here.y - 34) > 20
                  ? 16
                  : 24);
          if (!clear(fb.x, fb.y)) fb.x -= 4;
          duty(
            fb,
            'Offer the return pass',
            'Support below the wide player and look across the pitch for the next pass.',
            'show',
            wing,
          );
        } else if (fb && ['tuck', 'invert'].includes(fb.ip.special)) {
          const tuck = fb.ip.special === 'tuck';
          const destinationX = deep + (tuck ? 1 : 12),
            destinationY = 34 + sign * (tuck ? 14 : 8);
          const progressIn =
            secure || counter || m.ball.flight?.kind === 'loose' || (tuck && waitForUnit)
              ? 0
              : clamp((b.x - (tuck ? 10 : 15)) / (tuck ? 20 : 28), 0, 1);
          const width =
            wing &&
            sign * (wing.here.y - 34) >= 17 &&
            !(wing.ip.source.width === 'Player' && wing.ip.v.width === 'Sit narrower');
          const dual = inverted && cover && behind >= 2 && cover.here.x < b.x && !cover.ip.forward;
          const safe = tuck || (behind >= 2 && (supportBehind || behind >= 3) && (!inverted || dual));
          const room = freeLane(fb, destinationX, destinationY, tuck ? null : cover);
          const move = safe && room && (width || tuck) && !(fb.ip.hold && !tuck) ? progressIn : 0;
          const home = 34 + sign * clamp(Math.abs(fb.z.y) * (0.81 + t.width * 0.0034), 21, 29);
          fb.y = lerp(home, destinationY, move);
          fb.x = lerp(deep + (fb.z.d === 0 ? 5 : 11), destinationX, move);
          insideBack = move > 0;
          if (insideBack) {
            duty(
              fb,
              tuck ? 'Join the back line' : 'Step into midfield',
              tuck
                ? 'Tuck alongside the centre-backs as the build-up advances.'
                : wing.p.last + ' holds the width. Move into the open midfield lane.',
              'stay',
              tuck ? centre.find((q) => Math.sign(q.z.y) === sign) : wing,
            );
            if (!tuck) {
              inverted = fb;
              if (cover && !cover.station) {
                cover.y = dual ? 34 : lerp(cover.y, 34 - sign * 3, move);
                cover.x = Math.min(cover.x, deep + 10);
                duty(
                  cover,
                  'Balance the midfield',
                  'Stay behind the ball and leave the inside lane for ' + fb.p.last + '.',
                  'stay',
                  fb,
                );
              }
            }
          } else {
            duty(
              fb,
              'Stay wide',
              !progressIn
                ? 'Keep a wide passing angle until possession progresses.'
                : !safe
                  ? 'Wait for cover behind the ball before moving inside.'
                  : !room
                    ? 'The inside lane is occupied. Keep the wide outlet.'
                    : !width && !tuck
                      ? 'Keep the width until a teammate takes the outside lane.'
                      : 'Hold position prevents a move into midfield.',
              'stay',
              wing,
            );
          }
        } else if (fb) {
          const ip = fb.ip;
          const hasCover =
            !waitForUnit &&
            (fb.cleared ||
              ((behind >= 2 || (supportBehind && behind > 0)) &&
                (!advancing || (supportBehind && behind >= 2 && t.cover !== 'Keep an extra player back'))));
          const far = sign * (b.y - 34) < -7;
          const block =
            ip.hold ||
            ip.short ||
            plan === 'Hold' ||
            !t.overlap ||
            secure ||
            fb.p.energy <= 0.38 ||
            !hasCover ||
            (far && t.cover === 'Keep an extra player back');
          fb.canRun = false;
          if (!block) {
            const lane = 34 + sign * (outside ? 29 : 13);
            const high = ip.special === 'advancedBack' && !far && strength > 0.32;
            let x = fb.x + (fb.z.d === 0 ? 25 : 13) * strength * (ip.forward ? 1 : 0.74);
            if (high) {
              const marker = rivals
                .filter((p) => ['FB', 'WB'].includes(group(m.slot(p, false).pos)))
                .map((p) => local(s, p))
                .find((q) => sign * (q.y - 34) > 10);
              x = Math.min(limit - 1, Math.max(x + 6, Math.min(b.x + 19, (marker?.x ?? b.x) + 3)));
            }
            const lockedWide =
              outside && wing?.ip.source.width === 'Player' && wing.ip.v.width === 'Stay wider';
            const room = !lockedWide && freeLane(fb, Math.min(limit - 0.75, x), lane, wing);
            if (room && strength > 0.045) {
              fb.canRun = true;
              const move = far && t.cover !== 'Release both sides' && !unit?.coordinated ? 0.55 : 1;
              job(
                fb,
                lerp(fb.x, x, move),
                lerp(fb.y, lane, strength),
                flank +
                  ' ' +
                  plan.toLowerCase() +
                  ' · ' +
                  (outside ? 'use the outside lane' : 'run through the inside channel') +
                  (unit?.screen.length
                    ? ' with ' + m.players[unit.screen[0]].last + ' covering.'
                    : !unit && cover
                      ? ' with ' + cover.p.last + ' covering.'
                      : '.'),
              );
              opened = strength * clamp((fb.here.x - deep - 2) / 18, 0, 1);
              if (strength > 0.32) advancing ??= fb;
              duty(fb, outside ? 'Overlap out wide' : 'Underlap inside', fb.reason, 'run', wing);
              if (high)
                duty(
                  fb,
                  'Attack the last line',
                  'Cover is in place. Get beyond the wide defender for a pass in behind.',
                  'run',
                  wing,
                );
              coverShift += sign * opened;
              coverDrop += opened;
            } else if (!room)
              duty(fb, 'Delay the run', 'The intended lane is occupied. Wait behind the ball.', 'stay', wing);
          } else {
            fb.reason = ip.hold
              ? 'Hold position overrides the team run.'
              : !hasCover
                ? 'Delay the run until cover arrives.'
                : secure
                  ? 'Offer a safe pass after the regain.'
                  : 'Stay connected to the defensive line.';
            duty(fb, 'Hold the flank', fb.reason, 'stay', cover);
          }
        }
        if (wing) {
          const { ip } = wing;
          const inside = ip.special === 'inside' && b.x > 47;
          const narrow = inside
            ? Math.max(0.84, opened)
            : ip.special === 'cut'
              ? Math.max(progress * 0.37, opened)
              : opened;
          const target = 34 + sign * (inside ? 10 : 15);
          const holdWide = ip.v.width === 'Stay wider' && ip.source.width === 'Player';
          if (!holdWide && (outside || inside) && narrow > 0.01 && spaceFor(wing, wing.x, target)) {
            wing.y = lerp(wing.y, target, narrow);
            if (opened > 0.28) {
              wing.lane = 1;
              wing.reason = fb.p.last + ' has advanced outside. Offer a pass in the half-space.';
            }
          }
          if ((plan === 'Underlap' && opened > 0.12) || (insideBack && fb.ip.special === 'invert')) {
            wing.lane = -1;
            wing.y = lerp(wing.y, 34 + sign * 29, 0.7);
            duty(
              wing,
              'Keep the width',
              'Offer a wide pass while ' + fb.p.last + ' moves inside.',
              'stay',
              fb,
            );
          }
          if (wing.lane === 1) {
            wing.action = 'Move inside';
            wing.partner = fb.p.id;
          }
          // A high inverted winger can shorten an isolated near-side connection.
          // Keep deliberate runs, width instructions and occupied lanes intact.
          if (
            m.forwardMovement &&
            ip.special === 'cut' &&
            wing.z.d === 1 &&
            !ip.hold &&
            !ip.short &&
            !ip.forward &&
            ip.receive !== 'Into space' &&
            wing.p !== m.owner &&
            !wing.lane &&
            !secure &&
            !counter &&
            !holdWide &&
            sign * (b.y - 34) > 1 &&
            b.x < 67 &&
            wing.x > b.x + 17
          ) {
            const x = Math.max(wing.x - 9, b.x + 15);
            const y = 34 + sign * clamp(sign * (b.y - 34) + 7, 19, 28);
            if (spaceFor(wing, x, y)) {
              job(wing, x, y, 'Offer a wide outlet closer to the ball before cutting inside.');
              duty(wing, 'Show down the line', wing.reason, 'show', fb);
            }
          }
          if (
            b.x > 78 &&
            Math.abs(b.y - 34) > 13 &&
            sign * (b.y - 34) < 0 &&
            ip.forward &&
            !secure &&
            wing.lane !== -1 &&
            !holdWide &&
            freeLane(wing, Math.min(limit - 0.75, 93), 34 + sign * 7)
          ) {
            job(wing, 93, 34 + sign * 7, 'Attack the far post while the ball is on the opposite flank.');
            duty(
              wing,
              'Attack the far post',
              wing.reason,
              'run',
              entries.find((e) => e.p === m.owner),
            );
          }
        }
      }
      if (cover && !cover.station && coverDrop > 0.04 && !inverted) {
        job(
          cover,
          cover.x - 3 * coverDrop,
          cover.y + 8 * coverShift,
          'Protect the space behind the advancing wide player.',
        );
        if (cover.ip.special !== 'split') duty(cover, 'Cover the flank', cover.reason, 'stay', advancing);
      }
      for (const d of centre) if (!d.station) d.y += 4 * coverShift;
      // Roaming players look on both shoulders. Reserve each selected pocket
      // before the next player checks it. Fixed width and shape take precedence.
      if (!build && !secure)
        for (const e of entries) {
          if (
            e.ip.special !== 'maker' ||
            e.station ||
            !e.ip.roaming ||
            e.ip.freedom < 0 ||
            !['AM', 'CM', 'W'].includes(e.ip.group) ||
            e.ip.source.width === 'Player' ||
            e === cover ||
            e.lane ||
            e.p === m.owner
          )
            continue;
          const towards = Math.sign(b.y - e.y) || 1;
          const x = Math.min(e.x, limit - 1);
          const y = [0, 5, -5, 9, -9]
            .map((n) => e.y + n * towards)
            .find((y) => y >= 5 && y <= 63 && freeLane(e, x, y));
          if (y != null) e.y = y;
          else {
            e.x -= 4;
            duty(
              e,
              'Come underneath',
              'The forward pockets are occupied. Offer a return pass below them.',
              'show',
            );
          }
        }
      // A box-to-box player may be the last central support. Count real cover
      // before releasing him, including a full-back who has already tucked in.
      const settledShape = m.roleSpacing && !secure && !counter && Spacing.settled(m);
      if (settledShape && b.x > 35) {
        for (const e of entries) {
          if (
            e.ip.special !== 'late' ||
            e.ip.group === 'AM' ||
            e.station ||
            !e.ip.forward ||
            e.p === m.owner ||
            e.p.id === m.ball.flight?.to
          )
            continue;
          const guards = entries.filter(
            (q) =>
              q !== e &&
              !q.ip.keeper &&
              q.here.x < b.x - 3 &&
              (q.z.d <= 0.45 || q.ip.group === 'CM' || q.station) &&
              Math.abs(q.here.y - 34) <= 20 &&
              q.intent !== 'run' &&
              (!q.ip.forward || q.station),
          );
          if (guards.length >= 2) continue;
          e.awaitCover = true;
          e.x = Math.min(e.x, b.x - 5);
          duty(e, 'Wait for cover', 'Stay behind the ball until two teammates can cover the middle.', 'stay');
        }
      }
      const nine = entries.find((e) => e.ip.special === 'false9');
      if (nine && b.x > 35 && !secure) {
        const runner = entries
          .filter(
            (e) =>
              e !== nine &&
              !e.awaitCover &&
              !e.station &&
              e !== cover &&
              e.p !== m.owner &&
              e.lane !== -1 &&
              !e.ip.hold &&
              !e.ip.short &&
              !(e.ip.source.width === 'Player' && e.ip.v.width === 'Stay wider') &&
              e.z.d > 0.4 &&
              (e.ip.forward || e.ip.special === 'inside') &&
              e.ip.group !== 'WB',
          )
          .sort((a, b) => Math.abs(a.y - 34) - Math.abs(b.y - 34))[0];
        if (runner) {
          const exit = Math.sign(runner.y - 34) || 1;
          const y = [6, 2, 10]
            .map((offset) => 34 + exit * offset)
            .find((lane) => freeLane(runner, Math.min(limit - 0.75, nine.x + 14), lane));
          if (y !== undefined) {
            job(
              runner,
              Math.max(nine.x + 14, runner.x),
              y,
              'Attack the channel vacated by ' + nine.p.last + ' dropping short.',
            );
            nine.reason = 'Drop between lines to leave a lane for ' + runner.p.last + '.';
            nine.partner = runner.p.id;
            duty(runner, 'Run beyond the striker', runner.reason, 'run', nine);
          } else {
            duty(
              runner,
              'Delay the run',
              'The channel beyond ' + nine.p.last + ' is occupied. Offer a second pass.',
              'stay',
              nine,
            );
          }
        }
      }
      // A second wave needs a ball in a delivery position. Allocate the front
      // lane first and stagger the rest at the edge, including paired eights.
      const striker = entries.find((e) => e.ip.group === 'ST');
      const late = entries
        .filter(
          (e) =>
            e.ip.special === 'late' &&
            !e.station &&
            !e.awaitCover &&
            e.ip.forward &&
            e.intent !== 'run' &&
            e.p !== m.owner &&
            e.partner == null,
        )
        .sort((a, b) => b.z.d - a.z.d || b.here.x - a.here.x);
      let arrival = nine && entries.find((e) => e.intent === 'run' && e.partner === nine.p.id);
      for (const e of late) {
        if (secure || build || (b.x < (e.ip.group === 'AM' ? 59 : 70) && !counter)) continue;
        const edge = Math.min(85, limit - 5);
        const x = Math.min(limit - 0.75, Math.max(e.x + 6, Math.min(94, b.x + 9)));
        const side = Math.sign(e.z.y) || -Math.sign(b.y - 34) || 1;
        const y = !arrival && [6, 10, 2].map((n) => 34 + side * n).find((y) => freeLane(e, x, y));
        if (y && x > e.here.x - 2 && (!striker || striker.here.x > e.here.x || striker.ip.short)) {
          job(
            e,
            x,
            y,
            'The front line has engaged the defence. Arrive behind the first runner for the next pass.',
          );
          duty(e, 'Arrive late', e.reason, 'run', striker);
          arrival = e;
        } else {
          e.x = Math.min(edge, e.x);
          duty(
            e,
            'Wait for a cutback',
            arrival
              ? arrival.p.last + ' takes the first run. Stagger behind for a cutback.'
              : 'The forward lane is closed. Wait for the ball to come back out.',
            'stay',
            arrival,
          );
        }
      }
      exchange(m, s, b, entries, cover, deep, limit, freeLane, state);
      specialists(m, s, b, entries, cover, deep, limit, freeLane, state);
      if (m.forwardMovement && b.x > 22 && b.x < 82 && !counter && !secure) {
        for (const e of entries) offerBetweenMarkers(m, s, b, e, rivals, limit, spaceFor);
      }
      if (m.owner?.ip.special === 'target' && !secure && rivals.some((q) => dist(q, m.owner) < 3)) {
        const option = entries
          .filter(
            (e) =>
              ['CM', 'AM', 'W'].includes(e.ip.group) &&
              !e.ip.hold &&
              !e.exchange &&
              !e.station &&
              !e.lane &&
              e !== cover &&
              e.here.x < b.x &&
              dist(e.p, m.owner) < 20,
          )
          .sort((a, b) => dist(a.p, m.owner) - dist(b.p, m.owner))[0];
        if (option) {
          const y = 34 + Math.sign(option.here.y - 34) * 6;
          if (freeLane(option, b.x - 7, y)) {
            option.x = b.x - 7;
            option.y = y;
            duty(
              option,
              'Support the layoff',
              'Stay underneath ' + m.owner.last + ' for a quick return pass.',
              'stay',
              entries.find((e) => e.p === m.owner),
            );
          }
        }
      }
      // Retain the routes prepared before a regain for the first pass.
      const transition = m.transition;
      if (!secure && transition?.s === s && transition.first && m.t < transition.expires) {
        for (const route of transition.outlets) {
          const e = entries.find((q) => q.p.id === route.id);
          if (
            !e ||
            e.p === m.owner ||
            e.station ||
            e.exchange ||
            e.ip.hold ||
            e.ip.short ||
            e === cover ||
            e.drop
          )
            continue;
          const pos = local(s, route.target);
          const x = Math.min(limit - 1, pos.x + (counter ? 5 : 1));
          if (x <= b.x + 3 || !freeLane(e, x, pos.y)) continue;
          e.x = x;
          e.y = pos.y;
          e.breakout = true;
          duty(
            e,
            'Offer the first pass',
            'Stay in the space prepared before the regain while the ball carrier looks up.',
            counter ? 'run' : 'stay',
            entries.find((q) => q.p === m.owner),
          );
        }
      }
      if (m.roleSpacing) {
        // A false nine can only vacate the front if someone else supplies depth.
        if (
          settledShape &&
          nine &&
          nine.p !== m.owner &&
          m.ball.flight?.to !== nine.p.id &&
          b.x > 35 &&
          b.x < 82 &&
          nine.partner == null &&
          !entries.some(
            (q) =>
              q !== nine &&
              q.intent === 'run' &&
              Math.min(q.x, limit - 1) > nine.x + 7 &&
              Math.abs(q.y - 34) < 15,
          )
        ) {
          nine.x = Math.min(limit - 1, nine.x + 7);
          duty(
            nine,
            'Stay above midfield',
            'Keep a higher passing option until a teammate can run beyond.',
            'stay',
          );
        }
        if (m.attackingStage) Runs.plan(m, s, b, entries, limit, state);
        Spacing.attack(m, s, b, entries, limit, state);
      }
      for (const e of entries) {
        const { p } = e;
        if (secure) e.canRun = false;
        if (
          (!!p.duty?.exchange !== !!e.exchange || (e.exchange && e.action !== p.duty?.action)) &&
          p !== m.owner
        )
          p.thinkAt = m.t;
        if (p.duty?.canRun && e.canRun === false && p.plan?.type === 'run' && p !== m.owner) p.thinkAt = m.t;
        if ((p.duty?.station || e.station) && p.duty?.station !== e.station && p !== m.owner) p.thinkAt = m.t;
        p.duty = {
          station: e.station,
          action: e.action,
          intent: e.intent,
          partner: e.partner ?? null,
          drop: !!e.drop,
          outlet: !!e.outlet,
          exchange: !!e.exchange,
          breakout: !!e.breakout,
          reason: e.reason,
          phase: state,
          canRun: e.canRun ?? (!e.ip.hold && !e.ip.short),
          lane: e.lane || 0,
        };
        anchors[p.n] = world(s, clamp(e.x, 2, Math.min(100, limit - 0.75)), clamp(e.y, 3, 65));
      }
      return { anchors, state, rest: Rotations.finish(unit, entries, world, b) };
    }
    return organise;
  }
  // Resolve the requested pass separately from the receiver's actual movement.
  function passBias(t, ip, forward, d, y, through, partner, phase, returning) {
    const centre = Math.abs(y - 34);
    // Direct play rewards a longer way forward. A long retreat into pressure
    // must not earn the same bonus just because the distance is large.
    const lengthBias = ip.distance * clamp((d - 15) * 0.65, -7, 10);
    let score = ip.distance > 0 && d > 15 ? lengthBias * clamp((forward + 5) / 18, 0, 1) : lengthBias;
    if (t.focus !== 'Balanced') {
      const fit =
        t.focus === 'Centre'
          ? centre < 12
          : t.focus === 'Both flanks'
            ? centre > 15
            : t.focus === 'Right'
              ? y > 45
              : y < 23;
      score += fit ? 7 : -2;
    }
    if (phase === 'Build-up') {
      if (t.build === 'Play out of defence') score += d < 16 ? 6 : -4;
      if (t.build === 'Bypass the press') score += forward > 17 ? 9 : -2;
      if (ip.special === 'maker' && ip.keeper && ip.distance < 0 && d < 19) score += 4;
      if (ip.name === 'Ball-playing defender' && forward > 11 && partner.group !== 'CB') score += 3;
    }
    if (ip.name === 'Deep-lying playmaker' && forward >= 0 && d > 23 && centre > 16) score += 4;
    if (ip.special === 'wideMaker' && forward >= -3 && d > 23 && centre > 14) score += 6;
    if (['wideMaker', 'mobileMaker', 'free'].includes(ip.special) && through && forward > 4) score += 5;
    if (ip.special === 'linkNine' && d < 14 && forward < 3) score += 5;
    if (partner.special === 'poacher' && through && forward > 3 && centre < 8) score += 4;
    if (ip.special === 'target' && d < 14 && forward < 4) score += 5;
    if ((ip.special === 'false9' || ip.name === 'Deep-lying forward') && through && forward > 6) score += 4;
    if (ip.name === 'Wide midfielder' && centre < 13 && forward > 2) score += 3;
    if (phase === 'Counterattack') score += clamp(forward * 0.62, -6, 11);
    if (phase === 'Secure possession') score += d < 16 ? 8 : -7;
    if (through)
      score +=
        (ip.trait === 'Tries through balls' ? 6 : 0) +
        (ip.special === 'maker' ? 4 : 0) +
        (partner.receive === 'Into space' ? 3 : 0);
    if (returning && ip.trait === 'Plays one-twos') score += 17;
    if (ip.keeper) {
      const band =
        partner.pos === 'CB'
          ? 'Centre-backs'
          : ['FB', 'WB'].includes(partner.group)
            ? 'Full-backs'
            : partner.pos === 'ST'
              ? 'Forwards'
              : 'Midfield';
      if (band === t.distribute) score += 15;
      if (partner.special === 'target' && ip.distance > 0) score += 6;
    }
    return score;
  }
  // Starting positions are fixed across comparisons, even when a role or formation changes.
  const base = [
    [8, 34],
    [53, 61],
    [40, 8],
    [38, 43],
    [37, 25],
    [47, 35],
    [66, 57],
    [60, 42],
    [74, 34],
    [59, 26],
    [70, 12],
    [100, 34],
    [78, 12],
    [76, 55],
    [77, 27],
    [79, 41],
    [63, 35],
    [61, 16],
    [64, 47],
    [46, 30],
    [49, 39],
    [57, 55],
  ];
  function scene(label, tip, owner, moves = {}, loss = false) {
    const points = base.map((q, i) => moves[i] || q);
    return { label, tip, owner, points, loss };
  }
  const SCENARIOS = {
    backthree: {
      ...scene(
        'Build a back three',
        'Follow Hart as Rhodes moves across. Hale waits for cover before advancing on the left.',
        3,
        { 1: [41, 58], 3: [35, 41], 6: [52, 54], 7: [50, 39], 19: [43, 29], 20: [43, 44] },
      ),
      example: { attacking: { 1: { roles: { RB: 'Inverted full-back' } } } },
      focus: 1,
      view: 'inspect',
      rotation: true,
    },
    twinbacks: {
      ...scene(
        'Two inverted full-backs',
        'Watch both full-backs narrow. Change Rhodes to Stepping centre-back to see when he can join Costa.',
        6,
        { 1: [39, 51], 2: [39, 19], 3: [39, 41], 4: [39, 31], 5: [49, 30], 19: [52, 23], 20: [57, 38] },
      ),
      example: {
        attacking: { 1: { roles: { RB: 'Inverted full-back' } }, 2: { roles: { LB: 'Inverted full-back' } } },
      },
      focus: 3,
      view: 'inspect',
      rotation: true,
    },
    wingbacks: {
      ...scene(
        'Two wing-backs, no half-back',
        'Hale protects the far channel. Move the two high opponents deeper or change the cover instruction to compare.',
        6,
      ),
      example: { attacking: { 1: { roles: { RB: 'Wing-back' } }, 2: { roles: { LB: 'Wing-back' } } } },
      focus: 2,
      view: 'inspect',
      rotation: true,
    },
    punch: {
      ...scene(
        'Catch or punch',
        'Eastport’s keeper is short on handling. Compare this corner with Handling set to 15. Watch Stats → High balls → Keeper decisions.',
        6,
      ),
      example: {
        teams: [{ corners: 'Far post', cornerTaker: 7, aerialTarget: 5 }],
        skills: { 11: { handling: 3 } },
      },
      restart: ['Corner', 0, 104.5, 67.5],
      focus: 11,
      view: 'inspect',
    },
    opening: {
      ...scene(
        'Shoot or pass',
        'Vale screens Ward. Drag Vale away from goal to compare the shot with the pass to Brooks.',
        8,
        {
          8: [94, 34],
          7: [95, 28],
          10: [88, 15],
          6: [83, 52],
          11: [103, 35],
          12: [88, 16],
          14: [96, 34],
          15: [95, 40],
        },
      ),
      example: { teams: [{}] },
      focus: 8,
      view: 'inspect',
    },
    corner: {
      ...scene(
        'Attack the far post',
        'Silva delivers to Bennett. In Tactics → Set pieces, try a short corner or change Eastport’s marking.',
        6,
      ),
      example: { teams: [{ corners: 'Far post', cornerTaker: 7, aerialTarget: 5 }] },
      restart: ['Corner', 0, 104.5, 67.5],
      focus: 6,
      view: 'tactics',
    },
    freekick: {
      ...scene(
        'Over the wall',
        'Brooks lines up a direct free kick. Change the routine to a cross or a short pass and replay.',
        7,
      ),
      example: { teams: [{ freeKicks: 'Shoot', freeKickTaker: 8 }] },
      restart: ['Free kick', 0, 82, 38],
      focus: 7,
      view: 'tactics',
    },
    penalty: {
      ...scene(
        'Penalty under pressure',
        'Watch the keeper on the line. Change the penalty taker and compare the same kick.',
        8,
      ),
      example: { teams: [{ penaltyTaker: 9 }] },
      restart: ['Penalty', 0, 94, 34],
      focus: 8,
      view: 'tactics',
    },
    advantage: {
      ...scene(
        'Play advantage',
        'A late challenge catches Ward in stride. Watch the referee wait for the attack to develop. Check Stats → Referee report for the decision.',
        8,
        { 8: [68, 34], 14: [67.3, 33.5], 15: [82, 35], 16: [63, 45], 7: [66, 47], 6: [74, 53] },
      ),
      example: { teams: [{}] },
      incident: { d: 14, kind: 'obstruction', speed: 8.1 },
      focus: 8,
      view: 'inspect',
    },
    denial: {
      ...scene(
        'Last defender',
        'Vale catches Ward outside the box. Move Fox between Ward and goal before playing and compare the sanction.',
        8,
        { 8: [82, 34], 14: [81.2, 33.5], 15: [72, 43], 12: [79, 20], 13: [79, 52] },
      ),
      example: { teams: [{}] },
      incident: { d: 14, kind: 'stand', speed: 5.2 },
      focus: 8,
      view: 'stats',
    },
    stepup: {
      ...scene(
        'Step out of a back three',
        'Rhodes can leave the back line when two centre-backs remain and the midfield lane is clear. Move Costa ahead of the ball to remove the cover.',
        7,
        {
          1: [58, 60],
          2: [48, 9],
          3: [39, 49],
          4: [38, 20],
          5: [38, 33],
          6: [73, 52],
          7: [61, 34],
          8: [76, 33],
          9: [54, 20],
          10: [70, 11],
          13: [78, 53],
          14: [80, 41],
          15: [79, 24],
          16: [64, 22],
          17: [57, 12],
          18: [67, 41],
          19: [47, 29],
          20: [50, 55],
          21: [65, 60],
        },
      ),
      example: {
        teams: [{ attack: '3-4-3' }],
        attacking: {
          3: { roles: { CB: 'Stepping centre-back' } },
          1: { roles: { RWB: 'Playmaking wing-back' } },
          6: { roles: { RW: 'Wide forward' } },
        },
      },
      focus: 3,
      view: 'inspect',
    },
    poacher: {
      ...scene(
        'Cross the near post',
        'Ward waits for the ball to go wide. Try blocking his run with the nearest centre-back or switch him to a Centre forward.',
        6,
        {
          1: [68, 60],
          3: [49, 43],
          4: [50, 25],
          5: [60, 36],
          6: [91, 57],
          7: [76, 47],
          8: [86, 33],
          9: [80, 26],
          10: [88, 16],
          11: [102, 33],
          12: [91, 18],
          13: [94, 54],
          14: [89, 28],
          15: [94, 43],
          16: [80, 37],
          17: [78, 12],
          18: [83, 51],
          19: [48, 28],
          20: [54, 38],
          21: [74, 53],
        },
      ),
      example: {
        teams: [{ delivery: 'Low' }],
        attacking: { 6: { roles: { RW: 'Winger' }, cross: 'More often' }, 8: { roles: { ST: 'Poacher' } } },
      },
      focus: 8,
      view: 'inspect',
    },
    partners: {
      ...scene(
        'Release the second striker',
        'Ward draws the centre-backs while Park approaches from attacking midfield. Change Ward’s role or close the opposite shoulder to delay Park.',
        7,
        {
          1: [47, 60],
          3: [38, 43],
          4: [38, 26],
          5: [45, 31],
          6: [69, 57],
          7: [61, 42],
          8: [72, 39],
          9: [64, 32],
          10: [69, 10],
          13: [80, 52],
          14: [81, 37],
          15: [78, 21],
          16: [64, 19],
          17: [58, 9],
          18: [71, 48],
          19: [43, 25],
          20: [49, 50],
          21: [67, 62],
        },
      ),
      example: {
        teams: [{ attack: '4-2-3-1' }],
        attacking: {
          8: { roles: { ST: 'Target forward' } },
          9: { roles: { AM: 'Second striker' } },
          5: { roles: { DM: 'Holding midfielder' } },
          7: { roles: { DM: 'Box-to-box playmaker' } },
        },
      },
      focus: 9,
      view: 'inspect',
    },
    exchange: {
      ...scene(
        'Trade places on the right',
        'Silva moves inside before Brooks runs outside. Costa stays behind them. Drag a defender into the outside lane to cancel the move.',
        6,
        {
          1: [42, 59],
          5: [46, 35],
          6: [60, 58],
          7: [54, 43],
          8: [74, 31],
          13: [74, 50],
          18: [62, 33],
          21: [52, 53],
        },
      ),
      focus: 7,
      view: 'inspect',
      example: {
        attacking: {
          1: { roles: { RB: 'Full-back' }, runs: 'Hold position' },
          7: { roles: { CM: 'Mezzala' } },
        },
      },
    },
    outlet: {
      ...scene(
        'Prepare the counter',
        'Northbridge release both full-backs. Follow Cruz on the exposed flank and watch Eastport’s first pass after the regain.',
        6,
        {
          1: [69, 63],
          3: [53, 43],
          4: [53, 25],
          5: [62, 34],
          6: [77, 55],
          7: [74, 40],
          8: [83, 33],
          9: [69, 27],
          10: [74, 11],
          12: [87, 16],
          13: [78, 54],
          // Start Vale a couple of metres deeper so the counter drill can
          // develop through the cutback before Eastport look for Cruz.
          14: [91, 29],
          15: [88, 40],
          16: [78, 36],
          17: [57, 11],
          18: [75, 44],
          19: [64, 29],
          20: [63, 42],
          21: [74, 58],
        },
      ),
      focus: 17,
      view: 'inspect',
      example: {
        teams: [{ cover: 'Release both sides' }, { regain: 'Counterattack' }],
        defending: { 17: { roles: { RM: 'Wide outlet' } }, 19: { roles: { ST: 'Central outlet' } } },
      },
    },
    aerial: {
      ...scene(
        'Contest a floated cross',
        'Silva delivers from the right. Compare a floated cross with a low delivery or change Ward’s jumping reach and heading.',
        6,
        {
          1: [66, 60],
          3: [57, 43],
          4: [58, 24],
          5: [65, 33],
          6: [81, 57],
          7: [78, 41],
          8: [92, 34],
          9: [78, 29],
          10: [85, 12],
          12: [89, 15],
          13: [89, 56],
          14: [94, 32],
          15: [90, 43],
          16: [80, 30],
          17: [73, 21],
          18: [77, 47],
          21: [71, 56],
        },
      ),
      focus: 6,
      view: 'inspect',
      example: {
        teams: [{ delivery: 'Floated', finalThird: 'Early crosses' }],
        attacking: {
          6: { roles: { RW: 'Winger' }, cross: 'More often', dribble: 'Less often' },
          8: { roles: { ST: 'Target forward' } },
        },
        skills: { 6: { foot: 'Right', crossing: 18 } },
      },
    },
    knockdown: {
      ...scene(
        'Play to the target forward',
        'Rhodes looks over the press for Ward. Watch the supporting midfielder attack the knockdown or chase the loose ball.',
        3,
        {
          3: [41, 41],
          5: [43, 25],
          6: [66, 57],
          7: [65, 40],
          8: [74, 35],
          9: [60, 25],
          10: [68, 14],
          14: [78, 33],
          15: [80, 46],
          16: [56, 32],
          18: [56, 44],
          19: [45, 37],
          20: [48, 49],
        },
      ),
      focus: 8,
      view: 'inspect',
      example: {
        teams: [{ directness: 'More direct', distribute: 'Forwards', focus: 'Centre' }],
        attacking: { 8: { roles: { ST: 'Target forward' } }, 3: { passing: 'More direct' } },
      },
    },
    press: {
      ...scene(
        'Deny the next pass',
        'Watch Eastport #8 Stone close #10 Park as #9 Vega presses. Try a Central midfielder with More often at the same intensity.',
        5,
        {
          5: [51, 34],
          7: [60, 46],
          9: [59, 24],
          16: [67, 35],
          18: [64, 22],
          19: [54, 34],
          20: [58, 34],
          21: [61, 55],
        },
      ),
      example: {},
      focus: 18,
      view: 'defending',
    },
    flank: scene(
      'Overlap on the right',
      'Watch #2 Hart, #7 Silva and #6 Costa. Change the right side to Underlap and replay.',
      6,
      { 1: [56, 62], 5: [48, 36], 6: [64, 55], 13: [73, 51], 21: [57, 49] },
    ),
    nine: scene(
      'A forward drops short',
      'Assign False nine to #9 and Inside forward to #7. Look for the run beyond the striker.',
      7,
      { 8: [71, 35], 6: [68, 52] },
    ),
    split: scene(
      'Build against pressure',
      'Compare a short build-up with a direct release from the keeper.',
      0,
      {
        0: [6, 34],
        1: [18, 59],
        2: [17, 7],
        3: [13, 44],
        4: [14, 24],
        5: [26, 32],
        6: [42, 58],
        7: [32, 45],
        8: [51, 32],
        9: [35, 22],
        10: [38, 10],
        12: [51, 14],
        13: [53, 56],
        14: [54, 28],
        15: [55, 41],
        16: [38, 33],
        17: [29, 12],
        18: [27, 43],
        19: [18, 29],
        20: [20, 38],
        21: [30, 57],
      },
    ),
    invert: scene(
      'Inverted full-back',
      'Set #2 to Inverted wing-back and check who supplies width on the right.',
      3,
      { 1: [41, 58], 3: [35, 41], 6: [52, 54], 7: [50, 39], 19: [43, 29], 20: [43, 44] },
    ),
    counter: scene(
      'Counterattack',
      'Northbridge just won the ball. Compare Counterattack with Secure possession.',
      5,
      {
        1: [35, 58],
        2: [34, 11],
        3: [26, 43],
        4: [27, 25],
        5: [43, 35],
        6: [54, 56],
        7: [49, 45],
        8: [61, 30],
        9: [47, 22],
        10: [56, 11],
        12: [46, 9],
        13: [49, 49],
        14: [65, 31],
        15: [68, 44],
        16: [39, 32],
        17: [32, 13],
        18: [38, 43],
        19: [22, 26],
        20: [31, 38],
        21: [36, 54],
      },
      true,
    ),
    protection: scene(
      'Defend a turnover',
      'Eastport #8 has just regained possession. Change Northbridge’s reaction to losing it.',
      18,
      {
        1: [72, 59],
        5: [48, 42],
        6: [74, 53],
        7: [62, 40],
        18: [58, 42],
        19: [47, 25],
        20: [45, 39],
        21: [51, 55],
      },
      true,
    ),
    byline: scene(
      'Cross or cut back',
      'Compare a low cutback with a shot or an early delivery. Drag the winger back before replaying.',
      6,
      {
        1: [78, 61],
        3: [52, 41],
        4: [53, 22],
        5: [63, 38],
        6: [99, 53],
        7: [91, 41],
        8: [91, 34],
        9: [84, 27],
        10: [90, 19],
        12: [92, 17],
        13: [97, 55],
        14: [95, 31],
        15: [90, 34],
        16: [83, 32],
        17: [80, 19],
        18: [82, 44],
        21: [86, 55],
      },
    ),
    block: scene(
      'Break down a low block',
      'Try wider positions or a switch of play against two compact lines.',
      9,
      {
        1: [76, 61],
        2: [71, 10],
        3: [58, 43],
        4: [56, 26],
        5: [66, 35],
        6: [83, 55],
        7: [72, 44],
        8: [89, 32],
        9: [74, 25],
        10: [79, 11],
        12: [89, 17],
        13: [89, 50],
        14: [91, 27],
        15: [92, 40],
        16: [81, 34],
        17: [83, 16],
        18: [82, 43],
        19: [65, 27],
        20: [66, 42],
        21: [82, 54],
      },
    ),
  };
  // Reuse the same goalkeeper build for two controlled examples. Presets are
  // only applied on opening a scenario. Replay uses the edited configuration.
  SCENARIOS.rotation = {
    ...SCENARIOS.split,
    label: 'When to invert',
    tip: 'Watch Hart stay wide before stepping inside. Silva supplies width and Costa moves across to keep a passing angle.',
    example: { attacking: { 1: { roles: { RB: 'Inverted wing-back' } } } },
    focus: 1,
    view: 'inspect',
  };
  SCENARIOS.pair = {
    ...SCENARIOS.split,
    label: 'Two Half-backs',
    tip: 'Costa and Brooks share one gap. Drag the deeper midfielder higher and replay to change who drops.',
    example: {
      teams: [{ attack: '4-2-3-1' }],
      attacking: { 5: { roles: { DM: 'Half-back' } }, 7: { roles: { DM: 'Half-back' } } },
    },
    focus: 5,
    view: 'inspect',
  };
  const api = {
    SCENARIOS,
    TEAM,
    PLAYER,
    INHERIT,
    TRAITS,
    ROLES,
    defaults,
    group,
    roles,
    setup,
    roleName,
    resolve,
    phase,
    create,
    passBias,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchLabTactics = api;
})(globalThis);
