/* PitchLab · rest defence. Plan in team coordinates, then let the existing
   movement model take each player to his station. Never move a shirt here. */
(function (root) {
  'use strict';
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const sign = (e) => Math.sign(e.z.y);
  const id = (e) => e.p.id;
  const flank = (e) => (sign(e) < 0 ? 'left' : 'right');
  const distance = (p, x, y) => Math.hypot(p.x - x, p.y - y);
  const available = (e, m) => e.p !== m.owner && e.p.recoverUntil <= m.t;
  const midfielder = (e) => ['CM', 'DM'].includes(e.ip.group);
  const sortAcross = (a, b) => a.z.y - b.z.y;
  const roles = (entries) => entries.filter((e) => e.ip.group === 'FB').sort(sortAcross);
  const isIFB = (e) => e.ip.special === 'tuck';
  function willing(e, t) {
    return (
      !e.ip.hold &&
      !e.ip.short &&
      !['invert', 'wideMaker'].includes(e.ip.special) &&
      e.p.energy > 0.38 &&
      t.overlap &&
      (sign(e) < 0 ? t.leftRun : t.rightRun) !== 'Hold'
    );
  }
  // Retain the flank in the central band and while a switch is in flight.
  function chooseSide(old, b, m, runners) {
    if (runners.length === 1) return sign(runners[0]);
    if (old && (Math.abs(b.y - 34) < 5 || m.ball.flight || m.t - old.since < 0.65)) return old.side;
    return b.y >= 34 ? 1 : -1;
  }
  function connected(line, b) {
    let min = 105,
      max = 0,
      prev = null;
    for (const e of line) {
      const { x, y } = e.here;
      min = Math.min(x, min);
      max = Math.max(x, max);
      const gap = prev ? y - prev.here.y : 0;
      if (prev && (gap < (line.length === 4 ? 5 : 8) || gap > (line.length === 2 ? 26 : 18))) return false;
      prev = e;
    }
    return max < b.x && max - min <= (line.length === 2 ? 9 : 6);
  }

  function plan({ m, s, b, deep, entries, centre, split, cover, outlet, state, local, duty }) {
    const t = m.teams[s],
      old = m.rest?.s === s ? m.rest : null;
    const flight = m.ball.flight;
    if (
      centre.length !== 2 ||
      state === 'Counterattack' ||
      state === 'Secure possession' ||
      m.stop ||
      m.restartKick ||
      flight?.restartEntry ||
      flight?.kind === 'loose' ||
      flight?.kind === 'shot' ||
      m.ended
    )
      return null;
    const backs = roles(entries);
    if (backs.length !== 2) return null;
    const inside = backs.filter(isIFB);
    const wings = backs.filter((e) => e.ip.name === 'Wing-back' || e.ip.special === 'advancedBack');
    const runners = backs.filter((e) => willing(e, t));
    if (
      b.x < (old ? 23 : 28) ||
      (!inside.length && !runners.length && !backs.some((e) => e.ip.special === 'invert'))
    )
      return null;

    const side = chooseSide(old, b, m, runners);
    const opponents = m.onField[1 - s].filter((p) => p.n !== 1).map((p) => local(s, p));
    // Count high outlets in reach of a quick pass. A late
    // lead or deficit affects risk only when the manager selected Balanced.
    const high = opponents.filter((q) => q.x < Math.min(deep + 10, b.x - 7)).length;
    const late = m.half === 2 && m.t >= m.duration * 0.82;
    const score = m.stats[s].goals - m.stats[1 - s].goals;
    const extra =
      t.cover === 'Keep an extra player back' ||
      (t.cover === 'Balanced' && (entries[0].ip.mentality <= -2 || (late && score > 0)));
    const push =
      t.cover === 'Release both sides' ||
      (t.cover === 'Balanced' && (entries[0].ip.mentality >= 2 || (late && score < 0)));
    const candidates = entries.filter(
      (e) =>
        midfielder(e) &&
        e !== split &&
        e !== outlet &&
        !e.ip.forward &&
        !['mobileMaker', 'halfSpace', 'free', 'late'].includes(e.ip.special) &&
        !(e.ip.source.width === 'Player' && e.ip.v.width === 'Stay wider') &&
        e.p.energy > 0.22 &&
        available(e, m),
    );
    const cost = (e) =>
      (e === cover ? -8 : 0) +
      (e.ip.hold ? -4 : 0) +
      (old?.screen.includes(id(e)) ? -5 : 0) +
      Math.abs(e.here.x - deep - 10) * 0.35 +
      Math.abs(e.here.y - 34) * 0.22 -
      e.p.positioning * 0.1;
    candidates.sort((a, b) => cost(a) - cost(b) || a.z.y - b.z.y);

    const centrePair = centre.slice().sort(sortAcross);
    const opposite = backs.find((e) => sign(e) !== side);
    const conventional = backs.every((e) => !['tuck', 'invert', 'wideMaker'].includes(e.ip.special));
    // A specialist inversion and existing wide exchanges keep their own
    // eligibility checks. Do not reserve the same outside lane twice.
    const paired = conventional && runners.length === 2;
    const asymmetric =
      paired &&
      !split &&
      !push &&
      (extra ||
        high >= 3 ||
        (wings.length === 2 && (high >= 2 || !candidates.length)) ||
        (!!old?.asymmetric && m.t - old.changed < 1.3));
    const tucked = inside.length && !split ? inside : asymmetric ? [opposite] : [];
    let line = split ? [centrePair[0], split, centrePair[1]] : [...centrePair, ...tucked].sort(sortAcross);
    const unit = {
      s,
      side,
      since: old?.side === side ? old.since : m.t,
      high,
      line: [],
      screen: [],
      released: [],
      waiting: [],
      stations: [],
      blocked: [],
      reason: '',
      ready: false,
      extra,
      push,
      step: null,
      coordinated: !!tucked.length || !!split,
      asymmetric,
      changed: old && old.asymmetric === asymmetric ? old.changed : m.t,
      retry: old ? { ...old.retry } : {},
    };
    const base = clamp(deep, 7, b.x - 4),
      offset = clamp((b.y - 34) * 0.12, -3, 3);
    const width = clamp(12.4 + (t.width - 50) * 0.035, 11, 14);
    const centreY = 34 + offset;
    const pin = (e, x, y, job, label, reason, partner) => {
      e.x = x;
      e.y = y;
      e.station = job;
      duty(e, label, reason, 'stay', partner);
    };
    const holdWide = (e, why) => {
      const y = 34 + sign(e) * clamp(Math.abs(e.z.y), 22, 28);
      pin(e, base + 4, y, 'wait', 'Stay wide', why);
      unit.blocked.push(id(e));
      unit.reason = why;
    };
    // A stepping CB may leave a compact four only after the other three
    // can cover. Prepare the three first, without releasing the CB yet.
    const step =
      inside.length === 2 &&
      !split &&
      centrePair.find((e) => e.ip.special === 'stepCB' && !e.ip.hold && !e.ip.short && available(e, m));
    let stepTo = null;
    if (step && b.x >= 38 && high < 3 && !m.lastPassBack && candidates.length) {
      const x = Math.min(b.x - 4, base + 11),
        y = 34 + sign(step) * 7;
      if (
        x > base + 5 &&
        !opponents.some((p) => distance(p, x, y) < 3.3) &&
        !entries.some((e) => e !== step && distance(e.here, x, y) < 4.4)
      ) {
        stepTo = { x, y };
        line = line.filter((e) => e !== step);
      }
    }
    unit.line = line.map(id);
    const readyLine = connected(line, b) && line.every((e) => available(e, m));
    const depth = Math.min(...line.map((e) => e.here.x));
    const screenReady = (e) =>
      available(e, m) && e.here.x >= depth + 2 && e.here.x < b.x && Math.abs(e.here.y - 34) <= 14;
    const stations = line.map((e, i) => ({
      e,
      x: base + (tucked.includes(e) ? 0.6 : 0),
      y: centreY + (i - (line.length - 1) / 2) * (line.length === 4 ? 10.4 : width),
    }));
    // A partner's intended move can clear the lane, his body cannot. A
    // blocked player waits outside rather than walking through a teammate.
    if (tucked.length)
      for (const q of stations) {
        const { e, x, y } = q;
        if (tucked.includes(e)) {
          const partner = centrePair.find((p) => sign(p) === sign(e));
          const route = (tx, ty) => {
            const dx = tx - e.here.x,
              dy = ty - e.here.y;
            return !opponents.some((p) => {
              const u = clamp(
                ((p.x - e.here.x) * dx + (p.y - e.here.y) * dy) / Math.max(1, dx * dx + dy * dy),
                0,
                1,
              );
              return (
                distance(p, tx, ty) < 3.2 ||
                (u > 0.15 && distance(p, e.here.x + u * dx, e.here.y + u * dy) < 1.65)
              );
            });
          };
          const dest = [
            [x, y],
            [x - 2, y + sign(e) * 2.4],
            [x + 1.8, y + sign(e) * 2.1],
          ].find(([tx, ty]) => route(tx, ty));
          if (!dest) {
            holdWide(e, 'An opponent blocks the route inside. Keep a wide passing angle.');
            continue;
          }
          const blocker = entries.find(
            (p) =>
              p !== e &&
              (distance(p.here, ...dest) < 4.3 ||
                (!line.includes(p) && p !== step && distance(p, ...dest) < 4.5)),
          );
          if (blocker) {
            holdWide(e, 'Wait for ' + blocker.p.last + ' to clear the ' + flank(e) + ' channel.');
            continue;
          }
          pin(
            e,
            ...dest,
            'line',
            'Join the back line',
            isIFB(e)
              ? 'Move inside as ' + partner.p.last + ' shifts across. Protect the ' + flank(e) + ' channel.'
              : 'Narrow on the far side while ' +
                  (side === 1 ? 'the right' : 'the left') +
                  ' back goes forward.',
            partner,
          );
        } else {
          const middle = Math.abs(y - centreY) < 1;
          pin(
            e,
            x,
            y,
            'line',
            middle ? 'Shift into the centre' : 'Balance the back line',
            middle
              ? 'Make room for ' + tucked[0].p.last + ' and protect the middle.'
              : 'Stay connected to the next defender and protect the ' + flank(e) + ' channel.',
            tucked[0],
          );
        }
      }
    if (split)
      for (const e of inside) {
        pin(
          e,
          base + 3,
          34 + sign(e) * 22,
          'support',
          'Protect the flank',
          split.p.last + ' is already between the centre-backs. Keep the outside channel covered.',
          split,
        );
      }
    const activeUnit = !!(inside.length || wings.length === 2 || asymmetric);
    const want =
      stepTo || inside.length === 2 || push || backs.some((e) => e.ip.special === 'invert')
        ? 1
        : line.length === 2 && wings.length === 2
          ? 3
          : 2;
    // Preserve an ordinary overlap's existing midfield rotation when it
    // already supplies a screen. Specialist jobs are not free midfielders.
    const screens = activeUnit
      ? candidates.slice(0, want)
      : cover && !cover.exchange && !cover.ip.forward && available(cover, m)
        ? [cover]
        : [];
    if (activeUnit) {
      screens.sort((a, b) => a.z.y - b.z.y);
      for (let i = 0; i < screens.length; i++) {
        const e = screens[i];
        const lateral = stepTo ? -sign(step) * 6 : (i - (screens.length - 1) / 2) * 11;
        const y = 34 + lateral + offset;
        const x = Math.min(b.x - 2, base + 9 + (e.ip.hold ? 0 : 2));
        const room = ([u, v]) =>
          !opponents.some((p) => distance(p, u, v) < 2.6) &&
          !entries.some(
            (q) =>
              q !== e &&
              !screens.includes(q) &&
              !line.includes(q) &&
              q !== step &&
              (distance(q, u, v) < 4 || distance(q.here, u, v) < 3.2),
          );
        const [tx, ty] = [
          [x, y],
          [x - 3, y],
          [x, y + (lateral > 0 ? -4 : 4)],
        ].find(room) || [x, y];
        pin(
          e,
          tx,
          ty,
          'screen',
          'Screen the centre',
          'Protect the pass through midfield while the back line shifts. Keep a return pass open.',
          line[1],
        );
      }
    }
    if (stepTo) {
      if (readyLine && !unit.blocked.length && screens.some(screenReady)) {
        pin(
          step,
          stepTo.x,
          stepTo.y,
          'screen',
          'Join the pivot',
          'Both inverted full-backs have arrived. Step up alongside ' + screens[0].p.last + '.',
          screens[0],
        );
        screens.push(step);
        unit.step = id(step);
      } else {
        pin(
          step,
          base + 1,
          centreY + sign(step) * 6,
          'support',
          'Wait for the back three',
          'Let both full-backs and the other centre-back get into position before stepping up.',
        );
        unit.reason = step.p.last + ' is waiting for cover before stepping up.';
      }
    }
    unit.screen = screens.map(id);
    const covered = screens.filter(screenReady).length;
    const enough =
      inside.length === 2 || split || (!candidates.length && push) ? 0 : extra && screens.length >= 2 ? 2 : 1;
    const formed = readyLine && !unit.blocked.length;
    unit.ready = formed && covered === screens.length && (!stepTo || unit.step !== null);
    for (const fb of runners) {
      if (fb.station) continue;
      const far = sign(fb) !== side;
      const strict = inside.length > 0 || !!split || asymmetric;
      const exposed = centre.some((e) => e.here.x > b.x + 3 || e.p.recoverUntil > m.t);
      const switching = old && old.side !== side && opposite.here.x > base + 9 && !push;
      let wait = '';
      if (strict && !formed) wait = unit.reason || 'Wait for the back line to close the gaps.';
      else if (exposed || switching) wait = 'Let the opposite side recover behind the ball.';
      else if (strict && covered < enough && !(asymmetric && !screens.length && high <= 2))
        wait = screens.length
          ? 'Wait for the midfield screen to get goal-side.'
          : 'No midfielder can protect the centre.';
      else if (!strict && far && !push && (!covered || !readyLine || high > covered + 1))
        wait = 'Keep the far channel covered until the centre is secure.';
      else if (!strict && high >= 3 && !covered && !push)
        wait = 'Their forwards are staying high. Wait for midfield support.';
      if (wait && old?.released.includes(id(fb))) unit.retry[id(fb)] = m.t + 0.8;
      if (!wait && unit.retry[id(fb)] > m.t) wait = 'Let the covering players settle before going again.';
      if (wait) {
        const recall = fb.here.x > base + 10;
        unit.waiting.push(id(fb));
        unit.reason ||= wait;
        pin(
          fb,
          base + 4,
          34 + sign(fb) * (recall ? 21 : 24),
          'wait',
          recall ? 'Recover the flank' : 'Delay the run',
          wait,
          screens[0] || line[1],
        );
      } else fb.cleared = !!(strict || push || (far && covered));
    }
    return unit;
  }

  // Snapshot the assignments after all eligible runs and partner decisions.
  // Store shirt ids and points only so the history never owns player objects.
  function finish(u, entries, world, b) {
    if (!u) return null;
    for (const e of entries) {
      const player = id(e);
      if (e.ip.special === 'invert' && e.action === 'Step into midfield') {
        u.screen.push(player);
        if (e.here.x >= b.x || Math.abs(e.here.y - 34) > 14) u.ready = false;
      }
      const kind =
        e.station || (u.line.includes(player) ? 'line' : u.screen.includes(player) ? 'screen' : null);
      if (e.ip.group === 'FB' && e.intent === 'run') u.released.push(player);
      if (kind || u.released.includes(player))
        u.stations.push({ id: player, kind: kind || 'run', target: world(u.s, e.x, e.y) });
    }
    u.shape = u.line.length + '–' + u.screen.length;
    u.status = u.ready ? 'Set' : 'Forming';
    if (!u.reason) {
      const runner = entries.find((e) => u.released.includes(id(e)));
      u.reason =
        u.released.length === 2
          ? 'Both flanks are free to advance.'
          : runner
            ? runner.p.last + ' is free to advance on the ' + flank(runner) + '.'
            : u.ready
              ? 'The central lanes are protected.'
              : 'Defenders are moving into position.';
    }
    return u;
  }
  // The match pitch, inspector and board share one read-only view. A recovery
  // shows current defensive targets, never the previous attacking destinations.
  function view(m) {
    if (m.ended || m.stop || m.restartKick) return null;
    const move = m.transition,
      loss = move?.rotation;
    if (!loss || m.t >= move.expires) return m.rest;
    const ids = new Set([...loss.line, ...loss.screen, ...loss.flanks.map((f) => f.id)]);
    return {
      ...loss,
      status: 'Recovering',
      released: [],
      waiting: [],
      blocked: [],
      reason: m.defence?.counter
        ? 'Counterpress first. The rest of the line protects the middle.'
        : 'Cover the inside channels while the wide players recover.',
      stations: [...ids].map((id) => ({
        id,
        kind: 'recover',
        target: m.players[id].assignment?.target || m.players[id].anchor,
      })),
    };
  }
  const api = { plan, finish, view };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchRotations = api;
})(globalThis);
