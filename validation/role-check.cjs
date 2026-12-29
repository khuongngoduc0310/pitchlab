// Role comparisons introduced in PitchLab 0.6. Read-only checks of the provided engine.
// Run from PitchLab, or give the path to the project as the first argument.
'use strict';
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const { Match, Tactics, Defence, FORMS, dist } = require(path.join(dir, 'engine.js'));
const positions = [...new Set(Object.values(FORMS).flatMap((f) => Object.values(f).map((slot) => slot.pos)))];
const num = (v) => Number(v.toFixed(3));
const width = (p) => Math.abs(p.y - 34);
const scenario = (name, options = {}) =>
  new Match({
    minutes: 90,
    seed: 2071,
    scenario: name,
    vary: false,
    analytics: false,
    ...options,
  });

function comparePress(seed) {
  const id = 18; // Eastport #8
  function make(role, intensity) {
    return new Match({
      fixture: 'lab',
      minutes: 90,
      seed,
      analytics: false,
      defending: { [id]: { roles: { CM: role }, intensity } },
    });
  }
  const a = make('Pressing midfielder', 'Role default');
  const b = make('Central midfielder', 'More often');
  const c = make('Central midfielder', 'Role default');
  const settings = [a, b, c].map((m) => {
    const p = m.players[id];
    return [m.role(p, false), p.defendingSetup.intensity, Defence.pressure(m, p).value];
  });
  function differs(m, n) {
    if (
      m.ticks !== n.ticks ||
      m.ended !== n.ended ||
      m.side !== n.side ||
      m.ball.owner !== n.ball.owner ||
      m.ball.x !== n.ball.x ||
      m.ball.y !== n.ball.y ||
      m.ball.z !== n.ball.z
    )
      return true;
    for (let i = 0; i < 22; i++) {
      const p = m.players[i],
        q = n.players[i];
      if (
        p.x !== q.x ||
        p.y !== q.y ||
        p.anchor.x !== q.anchor.x ||
        p.anchor.y !== q.anchor.y ||
        p.plan?.type !== q.plan?.type ||
        p.assignment?.task !== q.assignment?.task
      )
        return true;
    }
    return false;
  }
  let differentTicks = 0,
    ticks = 0,
    firstChange = null,
    controlFirstChange = null;
  const denied = [null, null],
    starts = [0, 0],
    seconds = [0, 0];
  function observe(m, i) {
    const assignment = m.players[id].assignment;
    const receiver = m.ended || m.stop || assignment?.task !== 'anticipate' ? null : assignment.mate;
    if (receiver != null) {
      seconds[i] += 1 / 30;
      if (denied[i] !== receiver) starts[i]++;
    }
    denied[i] = receiver;
  }
  while (!a.ended || !b.ended) {
    a.step();
    b.step();
    ticks++;
    observe(a, 0);
    observe(b, 1);
    if (differs(a, b)) {
      differentTicks++;
      firstChange ??= {
        seconds: num(a.t),
        jobs: [a, b].map((m) => m.players[id].assignment?.task),
        receiver: a.players[a.defence?.receiver]?.last,
        cover: a.players[a.defence?.backup]?.last,
      };
    }
    if (controlFirstChange === null) {
      c.step();
      if (differs(a, c)) controlFirstChange = num(a.t);
    }
  }
  return {
    seed,
    player: a.players[id].name,
    settings,
    ticks,
    differentTicks,
    firstChange,
    denyStarts: starts,
    denySeconds: seconds.map(num),
    shotsEqual: isDeepStrictEqual(a.shotLog, b.shotLog),
    totalsEqual: isDeepStrictEqual(a.stats, b.stats),
    controlFirstChange,
  };
}
function checkInversion(role) {
  const m = scenario('split', { attacking: { 1: { roles: { RB: role } } } });
  const p = m.players[1];
  return {
    role: m.role(p, true),
    phase: m.attackPhase,
    ballDepth: num(m.ball.x),
    startingWidth: num(width(p)),
    anchorWidth: num(width(p.anchor)),
  };
}
function checkFlank(rightRun) {
  const m = scenario('flank', { teams: [{ rightRun }] });
  const hart = m.players[1],
    silva = m.players[6],
    decision = silva.plan.label;
  m.advance(2);
  return { rightRun, decision, hartWidthMinusSilvaAt2s: num(width(hart) - width(silva)) };
}
function checkPivot(second) {
  const m = scenario('split', {
    teams: [{ attack: '4-2-3-1' }],
    attacking: { 5: { roles: { DM: 'Half-back' } }, 7: { roles: { DM: second } } },
  });
  const a = m.players[5],
    b = m.players[7];
  return {
    roles: [m.role(a, true), m.role(b, true)],
    initialPlayerGap: num(dist(a, b)),
    initialAnchorGap: num(dist(a.anchor, b.anchor)),
  };
}
function checkNine(role) {
  const m = scenario('nine', {
    attacking: { 6: { roles: { RW: 'Inside forward' } }, 8: { roles: { ST: role } } },
  });
  return {
    role,
    wardDepth: num(m.players[8].anchor.x),
    silvaDepth: num(m.players[6].anchor.x),
    silvaJob: m.players[6].duty.reason,
  };
}
const slots = Object.entries(FORMS).flatMap(([form, f]) =>
  Object.values(f)
    .filter((slot) => ['RWB', 'RM'].includes(slot.pos))
    .map((slot) => [form, slot.pos, slot.d]),
);
console.log(
  JSON.stringify(
    {
      roles: [Tactics, Defence].map((module) => new Set(positions.flatMap((pos) => module.roles(pos))).size),
      wideSlots: slots,
      inversion: ['Full-back', 'Overlapping full-back', 'Inverted full-back', 'Inverted wing-back'].map(
        checkInversion,
      ),
      flank: ['Overlap', 'Underlap'].map(checkFlank),
      pair: ['Holding midfielder', 'Half-back'].map(checkPivot),
      nine: ['Channel forward', 'False nine'].map(checkNine),
      press: [2071, 2026].map(comparePress),
    },
    null,
    2,
  ),
);
