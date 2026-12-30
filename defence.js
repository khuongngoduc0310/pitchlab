// PitchLab defensive model. All constants are illustrative tunings in metres and seconds.
// Coordinates in this module usually face upfield away from the defending goal.
(function (root) {
  'use strict';
  const TACTICS = {
    engagement: ['Low block', 'Mid block', 'High press'],
    lineMode: ['Step up', 'Balanced', 'Drop off'],
    transition: ['Regroup', 'Balanced', 'Counterpress'],
    trap: ['Inside', 'Balanced', 'Outside'],
    tackling: ['Stay on feet', 'Balanced', 'Get stuck in'],
    crosses: ['Stop crosses', 'Balanced', 'Invite crosses'],
  };
  const PLAYER = {
    intensity: ['Role default', 'Less often', 'More often'],
    duel: ['Team setting', 'Stay on feet', 'Get stuck in'],
    marking: ['Zonal', 'Tight', 'Specific player', 'Specific position'],
    discipline: ['Role default', 'Step out', 'Hold the line', 'Protect centre'],
    tracking: ['Role default', 'Track runners', 'Recover deeper', 'Stay forward'],
    direction: ['Team setting', 'Inside', 'Outside', 'Balanced'],
  };
  const presets = {
    GK: ['Goalkeeper', 'Sweeper keeper', 'Line keeper'],
    CB: ['Central defender', 'Stopping centre-back', 'Covering centre-back', 'Wide covering centre-back'],
    FB: ['Full-back', 'Pressing full-back', 'Holding full-back'],
    WB: ['Tracking wing-back', 'Pressing wing-back', 'Holding wing-back'],
    DM: ['Screening midfielder', 'Pressing defensive midfielder', 'Dropping midfielder', 'Wide cover'],
    CM: ['Central midfielder', 'Pressing midfielder', 'Screening midfielder', 'Wide cover'],
    AM: [
      'Pressing midfielder',
      'Tracking midfielder',
      'Central outlet',
      'Inside outlet',
      'Screening forward',
    ],
    W: ['Tracking winger', 'Wide outlet', 'Pressing winger', 'Inside outlet'],
    ST: ['Pressing forward', 'Tracking forward', 'Central outlet', 'Splitting outlet', 'Screening forward'],
  };
  const group = (pos) =>
    ['LB', 'RB'].includes(pos)
      ? 'FB'
      : ['LWB', 'RWB'].includes(pos)
        ? 'WB'
        : ['LW', 'RW', 'LM', 'RM'].includes(pos)
          ? 'W'
          : pos;
  function roles(pos) {
    return presets[group(pos)] || presets.CM;
  }
  function defaultRole(pos, n) {
    const key = group(pos);
    if (key === 'CB') return n === 4 ? presets.CB[1] : n === 5 ? presets.CB[2] : presets.CB[0];
    if (key === 'CM' && n === 6) return 'Screening midfielder';
    if (key === 'CM' && n === 8) return 'Pressing midfielder';
    return roles(pos)[0];
  }
  function role(m, p) {
    const pos = m.slot(p, false).pos;
    const chosen = p.defendingSetup?.roles?.[pos];
    return roles(pos).includes(chosen) ? chosen : defaultRole(pos, p.n);
  }
  const bias = (name) =>
    /^(Pressing|Stopping)/.test(name) ? 5 : /^(Covering|Holding|Screening)/.test(name) ? -5 : 0;
  function settings() {
    return {
      engagement: 'Mid block',
      lineMode: 'Balanced',
      transition: 'Balanced',
      trap: 'Outside',
      tackling: 'Balanced',
      crosses: 'Balanced',
      stopShort: false,
    };
  }
  function attributes(p) {
    const v = (x) => Math.min(20, Math.max(1, Math.round(x)));
    const f = p.defending,
      n = p.n;
    return {
      positioning: v(0.68 * f + 0.32 * p.decisions + (n === 5 ? 1 : 0)),
      anticipation: v((p.decisions * 2 + p.vision + f) / 4),
      marking: v(0.8 * f + 0.2 * p.decisions),
      tackling: v(f + (n === 4 ? 1 : 0)),
      agility: v(0.55 * p.pace + 0.45 * p.control),
      strength: v(0.5 * f + 0.25 * p.endurance + 3 + (n === 9 ? 5 : 0)),
      aggression: v(8 + ((n * 7 + p.s * 3) % 9)),
      teamwork: v((p.endurance + p.decisions) / 2),
      concentration: v(0.6 * p.decisions + 0.4 * f),
      bravery: v((p.endurance + f) / 2),
      workRate: v((p.endurance * 2 + p.pace) / 3),
      balance: v(0.5 * p.control + 0.25 * p.pace + 4),
    };
  }
  function setup(p, config = {}) {
    // The generated lab profiles need estimates. Club profiles already include these ratings.
    if (p.positioning === undefined) Object.assign(p, attributes(p));
    p.defendingSetup = {
      roles: { ...config.roles },
      intensity: 'Role default',
      duel: 'Team setting',
      marking: 'Zonal',
      discipline: 'Role default',
      tracking: 'Role default',
      direction: 'Team setting',
      markNo: 9,
      markPos: config.markPos || 'ST',
    };
    for (const [key, allowed] of Object.entries(PLAYER))
      if (allowed.includes(config[key])) p.defendingSetup[key] = config[key];
    if (Number.isInteger(config.markNo) && config.markNo > 1 && config.markNo <= 11)
      p.defendingSetup.markNo = config.markNo;
    resetPlayer(p);
  }
  function resetPlayer(p) {
    Object.assign(p, {
      duty: null,
      assignment: null,
      commit: null,
      recoverUntil: 0,
      challengeAt: 0,
      touch: null,
      evadeUntil: 0,
      beatenUntil: 0,
      contactAt: 0,
    });
  }
  // Independent 1..20 scale. The six paired roles in our notes motivated the
  // +/-5 contrast. The presets, thresholds and all uses at match time are ours.
  function pressure(m, p, name = role(m, p)) {
    const x = m.teams[p.s].press,
      slot = m.slot(p, false);
    const team = x < 13 ? -10 : x < 38 ? -5 : x < 63 ? 0 : x < 88 ? 5 : 10;
    const base = slot.pos === 'CB' ? 8 : slot.d > 0.68 ? 13 : slot.d > 0.28 ? 11 : 9;
    const roleShift = bias(name);
    const instruction = p.defendingSetup.intensity;
    const explicit = instruction === 'Less often' ? -5 : instruction === 'More often' ? 5 : 0;
    const mod = roleShift || explicit;
    return { base, team, mod, locked: !!roleShift, value: Math.max(1, Math.min(20, base + team + mod)) };
  }
  function create({ clamp, lerp, dist, point, local, world, lead, opt, STEP, Spacing }) {
    const sideSign = (s) => (s ? -1 : 1);
    const outfield = (m, s) => m.onField[s].slice(1);
    const actor = (m) =>
      m.owner || m.players[m.ball.flight?.to] || m.players[m.ball.flight?.lostBy] || m.holder;
    const goalGap = (s, p, b) => sideSign(s) * (b.x - p.x);
    const norm = (x, y) => Math.hypot(x, y) || 1;
    function stamp(m, text, id, kind, detail = '') {
      m.defLog.unshift({ t: m.t, id, kind, text, detail });
      if (m.defLog.length > 60) m.defLog.pop();
    }
    function teamBlock(m, s, b) {
      const t = m.teams[s],
        p = actor(m),
        old = m.defence?.s === s ? m.defence : null;
      const loss = m.t - m.gainedAt;
      const engage = { 'Low block': 44, 'Mid block': 60, 'High press': 74 }[t.engagement];
      const pressing = t.press / 100,
        ball = m.ball,
        short = p.n === 1 && t.stopShort;
      let close = 0,
        support = 0,
        nearest = 80,
        goalSide = 0;
      for (const d of m.onField[s])
        if (d.n !== 1) {
          const r = dist(d, ball);
          if (r < 13) close++;
          if (goalGap(s, d, m.owner || ball) > -0.4) {
            nearest = Math.min(nearest, r);
            if (r < 15) goalSide++;
          }
        }
      for (const f of m.onField[1 - s]) if (f.n !== 1 && dist(f, ball) < 12) support++;
      const open = nearest > 4.5;
      const counter =
        loss < 3.2 &&
        t.transition !== 'Regroup' &&
        close > 0 &&
        (t.transition === 'Counterpress'
          ? close + 1 >= support
          : close >= 2 && close >= support && goalSide > 0);
      const regroup = loss < 2.8 && !counter && t.transition !== 'Counterpress' && b.x > 24;
      const loose = ball.flight?.kind === 'loose',
        heavy = m.owner && ball.exposure > 0.66;
      const backPass = m.lastPassBack && m.t - m.lastPassAt < 1.6;
      const wide = Math.abs(b.y - 34) > 24;
      const trigger = loose
        ? 'Loose ball'
        : short
          ? 'Short goalkeeper outlet'
          : counter
            ? 'Counterpress'
            : regroup
              ? 'Regroup'
              : heavy
                ? 'Heavy touch'
                : backPass
                  ? 'Backward pass'
                  : wide
                    ? 'Touchline trap'
                    : b.x < 24
                      ? 'Protect the box'
                      : 'Settled block';
      const bonus = (heavy || backPass ? 7 : 0) + (wide ? 3 : 0);
      const threshold = engage + bonus + (pressing - 0.5) * 10;
      // A high press needs a second player in range. A trigger can justify a
      // solo jump but a clean build-up should not drag a whole line upfield.
      const supported =
        t.engagement !== 'High press' ||
        b.x <= 60 ||
        (goalSide >= 2 && close >= support) ||
        heavy ||
        backPass ||
        wide;
      const allowed =
        !regroup && (short || counter || loose || (supported && b.x <= threshold + (old?.engaged ? 2 : 0)));
      const extra = t.lineMode === 'Step up' ? 3 : t.lineMode === 'Drop off' ? -3 : 0;
      const runner = outfield(m, 1 - s).some(
        (q) => local(s, q).x < b.x + 1 && q.vx * sideSign(s) < -3.4 && Math.abs(q.y - 34) < 25,
      );
      // Engagement governs the forwards. Line height governs the back line.
      // When pinned at the box, keep the lines connected and protect depth.
      const retreat = t.engagement === 'Low block';
      const squeeze = t.engagement === 'High press';
      const space = retreat || squeeze ? clamp((b.x - 16) / 38, 0.12, 1) : 1;
      const lineShift = (t.line - 50) * 0.21 * space;
      const cover = squeeze && open ? (runner ? 4 : 2) : 0;
      const depth = clamp(
        0.62 * b.x - 1 + lineShift + extra + (open ? (runner ? -4 : -1.6) : 2.0) - cover,
        6.5,
        56,
      );
      const span = clamp(
        25 + Math.min(7, b.x * 0.085) + (counter ? 3 : 0) - (regroup ? 3 : 0) - (retreat ? 4.5 : 0),
        20,
        36,
      );
      return {
        s,
        trigger,
        engage,
        allowed,
        depth,
        span,
        regroup,
        counter,
        short,
        open,
        runner,
        wide,
        nearest,
        goalSide,
        change: open ? (runner ? 'Drop with the runner' : 'Protect depth') : 'Squeeze the space',
      };
    }
    function adjustAnchor(m, p, slot, block, b, x, y) {
      const t = m.teams[p.s],
        name = role(m, p),
        side = Math.sign(slot.y) || 1;
      const wide = Math.abs(b.y - 34),
        near = side * (b.y - 34) > 0;
      const shift = clamp((b.y - 34) * 0.36, -10, 10);
      const spread = (0.61 + t.defWidth * 0.0033) * (b.x < 30 ? 0.86 : 1);
      y = 34 + slot.y * spread + shift;
      if (slot.d === 0 && !near) y = lerp(y, 34, 0.21);
      if (slot.pos === 'CB') x += name.startsWith('Covering') ? -1.7 : name.startsWith('Stopping') ? 0.55 : 0;
      if (
        name === 'Wide covering centre-back' &&
        slot.y &&
        near &&
        wide > 12 &&
        b.x > 18 &&
        slot.line.length >= 3
      ) {
        x -= 2;
        y = lerp(y, 34 + side * 22, 0.58);
      }
      if (slot.pos === 'CB' && b.x < 27) {
        // On a wide attack the far centre-back must still protect the goal.
        y = lerp(y, 34, near ? 0.22 : 0.43);
        x -= 1.2;
      }
      if (name === 'Screening midfielder') {
        x = block.depth + 8.4;
        y = lerp(y, 34 + shift * 0.65, 0.34);
      }
      if (name === 'Dropping midfielder') {
        x = block.depth + 2.6;
        y = 34 + shift * 0.38;
      }
      if (name === 'Wide cover') {
        x = block.depth + 8;
        y = lerp(y, b.y, 0.46);
      }
      if (name.startsWith('Holding')) x -= 1.4;
      const tracking = name.startsWith('Tracking') && p.defendingSetup.tracking !== 'Stay forward';
      if (tracking) {
        x -= 5;
        if (group(slot.pos) === 'WB' && (block.regroup || b.x < 37))
          x = Math.min(x, block.depth + (near ? 4 : 1.5));
        else if (group(slot.pos) === 'W' && near && wide > 12) x = Math.min(x, block.depth + 11);
      }
      if (name.includes('outlet') && p.defendingSetup.tracking !== 'Recover deeper') {
        x = Math.max(x, Math.min(63, block.depth + 38));
        if (name === 'Wide outlet') y = lerp(y, 34 + side * 26, 0.7);
        else if (name === 'Inside outlet') y = lerp(y, 34 + side * 11, 0.82);
        else if (name === 'Splitting outlet') y = 34 + side * 18;
        else if (slot.pos === 'ST' && slot.line.length === 2) y = 34 + side * (near ? 12 : 8);
      }
      if (near && wide > 17 && ['FB', 'WB'].includes(group(slot.pos))) {
        const close = t.crosses === 'Stop crosses' ? 0.55 : t.crosses === 'Invite crosses' ? 0.06 : 0.27;
        y = lerp(y, b.y, close);
        x += close * 3;
      }
      const cfg = p.defendingSetup;
      if (cfg.discipline === 'Protect centre') y = lerp(y, 34, 0.31);
      if (cfg.discipline === 'Step out') x += 2;
      if (cfg.discipline === 'Hold the line' && slot.d === 0) x = block.depth;
      if (cfg.tracking === 'Recover deeper') x -= 4;
      if (cfg.tracking === 'Stay forward' && slot.d > 0.45) x += 6;
      if (block.regroup && slot.d <= 0.7) x -= 2;
      if (slot.d > 0.7 && !name.includes('outlet')) x = Math.min(x, block.engage + 2);
      return [clamp(x, 4, 92), clamp(y, 3, 65)];
    }

    // Evaluate the time to a point in the attacker's path, including a turn
    // and a recovery cost. A quick central defender is still expensive to pull out.
    function assess(m, p, b, at, block) {
      const s = p.s,
        here = local(s, p),
        name = role(m, p),
        effective = pressure(m, p, name).value;
      const gap = dist(p, b),
        front = at.x - here.x,
        radius = 5 + effective * 0.78 + m.teams[s].press * 0.04;
      const dx = b.x - p.x,
        dy = b.y - p.y,
        approach = (dx * p.vx + dy * p.vy) / Math.max(gap, 0.01);
      const closeRate = 4.1 + p.pace * 0.23;
      const eta = gap / closeRate + clamp(-approach * 0.055, -0.17, 0.39) + (20 - p.anticipation) * 0.02;
      const behind = front < -0.55;
      const last = m.slot(p, false).pos === 'CB' && at.x > 27;
      const exposed = here.x > block.depth + 8 && m.slot(p, false).d < 0.2;
      const sticky = m.defence?.s === s && m.defence?.lead === p.id && front >= -0.45;
      const score =
        eta +
        (behind ? 0.85 + Math.min(2, -front * 0.14) : 0) +
        (last ? 0.46 : 0) +
        (exposed ? 0.24 : 0) +
        (p.defendingSetup.discipline === 'Hold the line'
          ? 0.95
          : p.defendingSetup.discipline === 'Step out'
            ? -0.48
            : 0) +
        (p.defendingSetup.tracking === 'Stay forward' ? 0.65 : 0) +
        (name.includes('outlet') ? 1.05 : 0) -
        (sticky ? 0.48 : 0) -
        effective * 0.036 -
        (p.workRate - 12) * 0.017 +
        (p.recoverUntil > m.t ? 3 : 0) +
        (p.beatenUntil > m.t ? 1.7 : 0);
      const enabled =
        (block.allowed &&
          gap <
            radius +
              (block.counter ? 7 : 0) +
              (block.short ? 10 : 0) +
              (block.trigger === 'Heavy touch' ? 4 : 0) +
              (block.trigger === 'Touchline trap' ? 3 : 0)) ||
        gap < 4.4 ||
        (at.x < 24 && gap < 12);
      return { p, here, front, gap, score, effective, enabled, behind, eta };
    }
    function laneTarget(m, s, at, p) {
      const instruction = p?.defendingSetup.direction;
      const trap = instruction && instruction !== 'Team setting' ? instruction : m.teams[s].trap;
      const wide = at.y >= 34 ? 1 : -1;
      const sign = trap === 'Outside' ? wide : trap === 'Inside' ? -wide : 0;
      return { sign, trap, lane: sign === 0 ? 'goal' : trap === 'Outside' ? 'inside' : 'outside' };
    }
    function threatMap(m, s, at) {
      const ranked = [];
      for (const q of outfield(m, 1 - s)) {
        if (q === actor(m)) continue;
        const pos = local(s, lead(q, 0.44));
        const distance = norm(pos.x, pos.y - 34);
        const close = dist(q, m.ball);
        let gap = 18;
        for (const d of m.onField[s]) if (d.n !== 1) gap = Math.min(gap, dist(q, d));
        const run = clamp(-sideSign(s) * q.vx, 0, 7);
        const value = clamp(
          85 -
            distance * 1.08 -
            Math.abs(pos.y - 34) * 0.58 +
            run * 2.7 +
            Math.min(10, gap) * 1.6 +
            (q.finishing - 12) * 1.1 -
            (close > 40 ? 12 : 0) +
            (pos.x < at.x ? 6 : 0),
          1,
          100,
        );
        ranked.push({ id: q.id, pos, value });
      }
      return ranked.sort((a, b) => b.value - a.value || a.id - b.id);
    }
    // Read possible receivers from distance, movement and angle only. Never
    // inspect the carrier's selected pass. Once a ball is kicked its destination
    // is public and the regular lead/cover selection takes over.
    function nextReceiver(m, block, at, first, guard, screen, threats, ready, used) {
      if (
        !m.owner ||
        !first ||
        !guard ||
        !block.allowed ||
        block.regroup ||
        at.x < 23 ||
        first.gap > 9 ||
        first.front < -1 ||
        guard.commit
      )
        return null;
      const s = block.s;
      const trigger =
        block.counter ||
        block.short ||
        block.wide ||
        block.trigger === 'Heavy touch' ||
        block.trigger === 'Backward pass' ||
        m.teams[s].engagement === 'High press' ||
        first.gap < 5.5;
      if (!trigger || local(s, guard).x > at.x - 0.5) return null;
      let best = null;
      for (const p of outfield(m, s)) {
        const cfg = p.defendingSetup;
        if (
          !ready(p) ||
          !role(m, p).startsWith('Pressing') ||
          cfg.marking.startsWith('Specific') ||
          cfg.discipline === 'Hold the line' ||
          cfg.discipline === 'Protect centre' ||
          cfg.tracking === 'Stay forward' ||
          p.energy < 0.34
        )
          continue;
        const slot = m.slot(p, false),
          band = group(slot.pos),
          pos = local(s, p);
        const flank = ['WB', 'FB', 'W'].includes(band);
        const mid = ['DM', 'CM', 'AM'].includes(band);
        if ((mid && !screen) || (band === 'DM' && block.runner)) continue;
        // A central cover player must be close enough to actually protect
        // the space behind the player stepping out. A nominal role is not enough.
        const support = [screen, guard].find(
          (q) => q && local(s, q).x <= pos.x + 1 && dist(q, p) < 19 && !q.commit,
        );
        if (!support) continue;
        const range = 4 + p.anticipation * 0.29 + pressure(m, p).value * 0.21;
        for (const threat of threats) {
          if (used.has(threat.id)) continue;
          const q = m.players[threat.id],
            predicted = threat.pos;
          const distance = dist(m.owner, q),
            step = dist(p, q);
          const forward = at.x - predicted.x;
          if (
            distance < 5 ||
            distance > 24 ||
            step > range ||
            forward > 14 ||
            forward < -11 ||
            predicted.x < pos.x - 2 ||
            predicted.x < block.depth + 3 ||
            dist(p.anchor, q) > 17 ||
            dist(first.p, q) < 3 ||
            dist(guard, q) < 3
          )
            continue;
          if (flank && (predicted.y - 34) * Math.sign(slot.y) < 12) continue;
          if (mid && Math.abs(predicted.y - 34) > 21) continue;
          if (band === 'DM' && predicted.x > block.depth + 19) continue;
          const continuing = p.assignment?.task === 'anticipate' && p.assignment.mate === q.id;
          const value =
            step +
            Math.abs(distance - 12) * 0.35 -
            forward * 0.15 -
            (continuing ? 3 : 0) -
            (p.anticipation - 12) * 0.18;
          if (best && best.value <= value) continue;
          // With cover, step *across* the receiving shoulder towards the
          // incoming ball. A normal zonal mark stays on the goal side.
          const offset = Math.min(0.32, 3.2 / distance);
          const target = world(
            s,
            Math.min(predicted.x + 1.25, lerp(predicted.x, at.x, offset)),
            lerp(predicted.y, at.y, offset),
          );
          best = { p, q, support, target, value };
        }
      }
      return best;
    }
    // Reserve separate lanes behind the press. Allow for the actual offside
    // line, the marking distance and how far the outlet has to travel.
    function outletRoute(m, p, block, at, reserved) {
      const s = p.s,
        slot = m.slot(p, false),
        name = role(m, p);
      if (
        !name.includes('outlet') ||
        p.defendingSetup.tracking !== 'Role default' ||
        p.defendingSetup.marking.startsWith('Specific') ||
        block.counter ||
        at.x < 12
      )
        return null;
      const wide = name === 'Wide outlet';
      let side = Math.sign(slot.y) || (at.y >= 34 ? -1 : 1);
      if (name === 'Splitting outlet') {
        const partner = m.onField[s].find((q) => q !== p && m.slot(q, false).pos === 'ST');
        if (partner) side = 34 - local(s, partner).y >= 0 ? 1 : -1;
      }
      const opposition = m.onField[1 - s];
      const line = opposition.map((q) => local(s, q).x).sort((a, b) => b - a)[1];
      const depth = Math.min(
        Math.max(52.5, line) - 1.2,
        Math.max(40, block.depth + (slot.pos === 'AM' ? 29 : 37)),
      );
      if (depth < at.x + 4) return null;
      const lanes = wide
        ? [26, 20, 16]
        : name === 'Inside outlet'
          ? [11, 7, 14]
          : name === 'Splitting outlet'
            ? [18, 22, 15]
            : slot.pos === 'AM'
              ? [10, 5, -9]
              : [7, 13, 1];
      let best = null;
      for (const offset of lanes) {
        const target = world(s, depth, 34 + side * offset);
        if (reserved.some((q) => dist(q, target) < 9)) continue;
        const gap = Math.min(...opposition.map((q) => dist(q, target)));
        const value = Math.min(gap, 12) - dist(p, target) * 0.17 - dist(m.ball, target) * 0.09;
        if (gap > 3 && (!best || value > best.value)) best = { target, value };
      }
      return best?.target;
    }
    function pickAssignments(m, block) {
      const s = block.s,
        prior = m.defence?.s === s ? m.defence : null;
      const b = m.ball,
        f = b.flight,
        passing = f?.kind === 'pass' && f.age <= f.duration;
      const loose = f?.kind === 'loose';
      // A long stride can put the ball ahead of both players. Decide who has
      // actually been beaten relative to the carrier. Only tackles target the touch.
      const contact = m.owner || (loose ? lead(b, 0.32) : passing ? point(f.x, f.y) : b);
      const at = local(s, contact),
        squad = outfield(m, s);
      const pool = squad.map((p) => assess(m, p, contact, at, block)).sort((a, b) => a.score - b.score);
      const returning = new Map();
      for (const { p, front, gap } of pool) {
        const prev = p.assignment;
        if (
          !prior ||
          !prev ||
          p.commit ||
          loose ||
          !role(m, p).startsWith('Pressing') ||
          p.defendingSetup.marking.startsWith('Specific')
        )
          continue;
        if (prev.until > m.t && front < 2) returning.set(p.id, prev.until);
        if (
          prev.task === 'anticipate' &&
          actor(m)?.id !== prev.mate &&
          (front < -1 || block.regroup || !block.allowed || (passing && gap > 11))
        )
          returning.set(p.id, m.t + 1.35);
      }
      const available = pool.filter(
        (r) =>
          r.enabled &&
          r.p.recoverUntil <= m.t &&
          r.p.beatenUntil <= m.t &&
          (!returning.has(r.p.id) || r.gap < 2.4),
      );
      const active = pool.find((r) => r.p.commit);
      let first =
        active ||
        available.find((r) => !r.behind && (r.gap < 12 || r.front > -0.15)) ||
        available.find((r) => r.front >= -2 && r.gap < 3.2) ||
        available[0];
      const waiting = available.find(
        (r) =>
          r.p.assignment?.task === 'anticipate' &&
          r.p.assignment.mate === actor(m)?.id &&
          r.front >= -0.5 &&
          r.gap < 7,
      );
      if (!active && waiting && (!first || waiting.eta <= first.eta + 0.32)) first = waiting;
      // Retain a viable presser through small changes in angle. Once beaten,
      // give them a recovery run rather than immediately promoting them again.
      const sameCarrier = prior?.carrier === actor(m)?.id && prior?.loose === loose;
      const incumbent = sameCarrier ? available.find((r) => r.p.id === prior.lead) : null;
      if (!active && incumbent && first && incumbent !== first) {
        const holdTime = m.t - prior.since;
        const alongside = incumbent.gap < 3.3 && incumbent.front > -0.85 && first.gap > incumbent.gap + 1;
        const beaten = incumbent.front < -0.85;
        if (alongside || (!beaten && (holdTime < 0.47 || incumbent.score - first.score < 0.45)))
          first = incumbent;
        else if (beaten) incumbent.p.beatenUntil = m.t + 0.82;
      }
      if (loose) first = pool.filter((r) => r.p.recoverUntil <= m.t).sort((a, b) => a.eta - b.eta)[0];
      const leadId = first?.p.id ?? null;
      const mode = laneTarget(m, s, at, first?.p);
      const threats = threatMap(m, s, at);
      const map = new Map();
      const put = (p, task, target, why, more = {}) => map.set(p.id, { task, target, why, ...more });
      const defensiveLine = squad.filter((p) => m.slot(p, false).d === 0);
      const currentLine = defensiveLine.map((p) => local(s, p).x).sort((a, b) => a - b);
      const line = currentLine[Math.floor(currentLine.length / 2)] ?? block.depth;
      const critical = at.x < 20;
      let guard = null,
        screen = null;
      if (first) {
        const who = first.p;
        put(who, 'press', contact, block.trigger + ' · fastest available route to contain the ball.', {
          mode,
        });
        const guards = pool.filter(
          (r) =>
            r.p !== who &&
            !returning.has(r.p.id) &&
            !r.p.defendingSetup.marking.startsWith('Specific') &&
            !r.p.commit &&
            r.p.recoverUntil <= m.t &&
            r.gap < 23 &&
            r.front > -0.85 &&
            r.p.beatenUntil <= m.t,
        );
        const destination = world(s, at.x - 5.6, lerp(at.y, 34, 0.3));
        const rate = (r) =>
          dist(r.p, destination) +
          (role(m, r.p).startsWith('Covering') ? -2.2 : 0) +
          (prior?.cover === r.p.id ? -1.4 : 0) +
          (r.front < 1.5 ? 3 : 0) -
          (r.p.teamwork - 12) * 0.12;
        guard = guards.sort((a, b) => rate(a) - rate(b))[0]?.p;
        if (guard)
          put(
            guard,
            'cover',
            destination,
            'Stay goal-side of ' + who.last + ' and protect the route inside if the first challenge fails.',
          );
      }
      const vacant = (p) => !map.has(p.id);
      const ready = (p) => vacant(p) && p.recoverUntil <= m.t && p.beatenUntil <= m.t;
      // Leave the immediate pressure and cover intact on a turnover.
      const loss = m.transition;
      const rotation = loss?.s === 1 - s && m.t < loss.expires && !block.counter ? loss.rotation : null;
      if (loss?.s === 1 - s && m.t < loss.expires && !block.counter) {
        for (const id of loss.recover) {
          const p = m.players[id];
          if (
            !ready(p) ||
            p.defendingSetup.marking.startsWith('Specific') ||
            p.defendingSetup.tracking === 'Stay forward'
          )
            continue;
          const home = local(s, p.anchor);
          if (local(s, p).x < home.x + 4) continue;
          put(
            p,
            'recover',
            world(s, Math.min(home.x, Math.max(4, at.x - 4)), lerp(home.y, 34, 0.15)),
            'The move broke down. Get goal-side and recover the lane left open by the rotation.',
            { rotation: true },
          );
        }
      }
      for (const [id, until] of returning) {
        const p = m.players[id];
        if (!vacant(p)) continue;
        const home = local(s, p.anchor);
        put(
          p,
          'recover',
          world(s, Math.max(3, Math.min(at.x - 3, home.x)), lerp(home.y, 34, 0.25)),
          'The pass bypassed the press. Recover inside before stepping out again.',
          { until },
        );
        if (p.assignment?.task === 'anticipate')
          stamp(
            m,
            p.last + ' · recover inside',
            id,
            'recover',
            'The ball has bypassed the receiver being closed down.',
          );
      }
      const central = world(
        s,
        Math.max(block.depth + 2, Math.min(block.depth + 10, at.x - 4)),
        34 + (at.y - 34) * 0.25,
      );
      // An explicit mark wins over a generic screen. Two players cannot own the same runner.
      const used = new Set();
      function claim(p, threat, manual = false, tracking = false, handoff = null) {
        const q = m.players[threat.id],
          pos = threat.pos;
        const tight = p.defendingSetup.marking === 'Tight' || manual || critical;
        const gap = clamp(
          (tight ? 1.05 : 1.75) + (16 - p.marking) * 0.065 + (15 - p.concentration) * 0.03,
          0.8,
          2.7,
        );
        const markX = clamp(
          pos.x - gap,
          Math.max(3, local(s, p.anchor).x - (manual || tracking ? 17 : 10)),
          local(s, p.anchor).x + (manual ? 14 : 7),
        );
        put(
          p,
          'mark',
          world(s, Math.max(3, markX), lerp(pos.y, 34, tight ? 0.025 : 0.065)),
          (manual
            ? 'Assigned opponent. '
            : handoff
              ? 'Take over from ' + handoff.last + '. '
              : tracking
                ? 'Follow the runner back. '
                : '') +
            'Protect the goal side of ' +
            q.last +
            ' and close the forward passing lane.',
          { mate: q.id, threat: threat.value, tracking, handoff: handoff?.id ?? null },
        );
        used.add(q.id);
      }
      for (const p of squad)
        if (ready(p)) {
          const cfg = p.defendingSetup;
          if (!cfg.marking.startsWith('Specific')) continue;
          const desired = m.squads[1 - s][cfg.markNo - 1];
          const a = threats.find(
            (v) =>
              !used.has(v.id) &&
              (cfg.marking === 'Specific player'
                ? v.id === desired.id
                : m.slot(m.players[v.id], true).pos === cfg.markPos),
          );
          if (a && dist(p.anchor, m.players[a.id]) < 29) claim(p, a, true);
        }
      const protect = squad.filter(
        (p) =>
          ready(p) &&
          ['CM', 'DM', 'AM'].includes(m.slot(p, false).pos) &&
          dist(p, central) < 21 &&
          !role(m, p).includes('outlet'),
      );
      const guardCost = (p) =>
        dist(p, central) +
        (role(m, p) === 'Screening midfielder' ? -7 : 0) +
        (prior?.screen === p.id ? -2 : 0) -
        (rotation?.screen.includes(p.id) ? 3 : 0);
      screen = protect.sort((a, b) => guardCost(a) - guardCost(b))[0];
      if (screen)
        put(
          screen,
          'screen',
          central,
          'Protect the channel between the midfield and centre-backs. Cut out the pass into the striker.',
        );
      // Preserve the inside lane until the released full-back gets goal-side.
      // Pressure, cover, explicit marks and the primary screen take precedence.
      if (rotation && !critical)
        for (const lane of rotation.flanks) {
          const runner = m.players[lane.id],
            here = local(s, runner);
          if (here.x <= line + 5 || Math.sign(m.slot(runner, false).y) !== lane.side) continue;
          const protectors = rotation.line
            .map((id) => m.players[id])
            .filter(
              (p) =>
                ready(p) &&
                defensiveLine.includes(p) &&
                p !== runner &&
                !p.defendingSetup.marking.startsWith('Specific') &&
                p.defendingSetup.tracking !== 'Stay forward',
            );
          const target = world(s, Math.max(3, Math.min(line, at.x - 5)), 34 + lane.side * 13);
          const nearest = protectors.sort((a, b) => dist(a, target) - dist(b, target))[0];
          if (nearest && dist(nearest, target) < 19)
            put(
              nearest,
              'recover',
              target,
              'Protect the inside channel until ' + runner.last + ' gets back.',
              { rotation: true, flank: lane.side },
            );
        }
      const jump = nextReceiver(m, block, at, first, guard, screen, threats, ready, used);
      if (jump) {
        const { p, q, support, target } = jump;
        const why =
          first.p.last +
          ' presses the ball. Deny the next pass to ' +
          q.last +
          ' while ' +
          support.last +
          ' protects the gap.';
        put(p, 'anticipate', target, why, { mate: q.id, backup: support.id });
        used.add(q.id);
        if (p.assignment?.task !== 'anticipate' || p.assignment.mate !== q.id)
          stamp(m, p.last + ' → ' + q.last + ' · close the outlet', p.id, 'anticipate', why);
      }
      // Transfer a deep runner only to a free, goal-side defender already in
      // reach. The original tracker then returns to the adjacent inside lane.
      for (const threat of threats) {
        if (used.has(threat.id) || threat.pos.x > line + 6) continue;
        const q = m.players[threat.id];
        const tracker = squad.find(
          (p) =>
            ready(p) &&
            p.assignment?.tracking &&
            p.assignment.mate === q.id &&
            (p.defendingSetup.tracking === 'Track runners' ||
              (role(m, p).startsWith('Tracking') && p.defendingSetup.tracking !== 'Stay forward')),
        );
        if (!tracker) continue;
        const back = defensiveLine
          .filter(
            (p) =>
              ready(p) &&
              p !== tracker &&
              !p.defendingSetup.marking.startsWith('Specific') &&
              goalGap(s, p, q) >= -0.25 &&
              dist(p, q) < 6 &&
              dist(p.anchor, q) < 10,
          )
          .sort((a, b) => dist(a, q) - dist(b, q))[0];
        if (!back) continue;
        claim(back, threat, false, false, tracker);
        put(
          tracker,
          'recover',
          tracker.anchor,
          'Hand ' + q.last + ' to ' + back.last + ' and recover the inside lane.',
          { handoff: back.id },
        );
        stamp(
          m,
          tracker.last + ' → ' + back.last + ' · pass on the runner',
          tracker.id,
          'mark',
          q.last + ' has reached the back line.',
        );
      }
      for (const threat of threats) {
        if (used.has(threat.id) || threat.value < 27) continue;
        const opp = m.players[threat.id];
        let best = null,
          follow = false,
          cost = Infinity;
        for (const p of squad)
          if (ready(p)) {
            const cfg = p.defendingSetup,
              name = role(m, p),
              slot = m.slot(p, false);
            const wide = ['WB', 'W'].includes(group(slot.pos));
            const sameBand = wide
              ? (threat.pos.y - 34) * Math.sign(slot.y) > 9
              : Math.abs(threat.pos.y - 34) < 18;
            const tracking =
              cfg.tracking === 'Track runners' ||
              (name.startsWith('Tracking') &&
                cfg.tracking !== 'Stay forward' &&
                sameBand &&
                (opp.vx * sideSign(s) < -1.2 ||
                  p.assignment?.mate === opp.id ||
                  threat.pos.x <= local(s, p).x + 2));
            if (name.includes('outlet') && cfg.tracking === 'Role default' && !critical) continue;
            const limit = tracking
              ? 20
              : p.defendingSetup.tracking === 'Stay forward'
                ? 6
                : p.defendingSetup.marking === 'Tight'
                  ? 17
                  : critical
                    ? 15
                    : 11.5;
            const away = dist(p.anchor, opp);
            if (away > limit || dist(p, opp) > 21) continue;
            const value =
              away * 0.67 +
              dist(p, opp) * 0.4 +
              (tracking ? -4.5 : 0) +
              (name === 'Wide cover' && Math.abs(threat.pos.y - 34) > 13 ? -3 : 0) +
              (name.startsWith('Holding') && threat.pos.x > line + 6 ? 4 : 0) +
              (p.assignment?.mate === opp.id ? -2.1 : 0) -
              (p.marking - 12) * 0.08;
            if (value < cost) {
              best = p;
              follow = tracking;
              cost = value;
            }
          }
        if (best) claim(best, threat, false, follow);
      }
      const reserved = [];
      for (const p of squad)
        if (vacant(p)) {
          if (
            role(m, p) === 'Screening forward' &&
            ready(p) &&
            !critical &&
            at.x > 51 &&
            !p.defendingSetup.marking.startsWith('Specific') &&
            p.defendingSetup.tracking === 'Role default'
          ) {
            const pivot = m.onField[1 - s]
              .filter(
                (q) =>
                  q !== m.owner &&
                  ['CM', 'DM'].includes(m.slot(q, true).pos) &&
                  !used.has(q.id) &&
                  dist(q, p) < 19 &&
                  local(s, q).x < at.x - 3,
              )
              .sort((a, b) => dist(a, p) - dist(b, p))[0];
            if (pivot) {
              const portion = Math.min(0.55, 4 / dist(pivot, contact));
              put(
                p,
                'shape',
                point(lerp(pivot.x, contact.x, portion), lerp(pivot.y, contact.y, portion)),
                'Block the passing lane to ' + pivot.last + ' while leaving the press to a teammate.',
                { screenPivot: pivot.id },
              );
              used.add(pivot.id);
              continue;
            }
          }
          const route = ready(p) && outletRoute(m, p, block, at, reserved);
          if (route) {
            reserved.push(route);
            put(
              p,
              'shape',
              route,
              role(m, p) === 'Inside outlet'
                ? 'Move inside the opposing full-back to offer the first pass.'
                : role(m, p) === 'Splitting outlet'
                  ? 'Separate from the other striker and offer a pass into the outside channel.'
                  : 'Stay clear of the last defender and offer a route out if we win the ball.',
              { outlet: true },
            );
            continue;
          }
          const back = goalGap(s, p, contact) < -1 && dist(p, contact) < 13;
          if (back || p.beatenUntil > m.t) {
            const pos = local(s, p.anchor);
            put(
              p,
              'recover',
              world(s, Math.min(at.x - 4, pos.x), lerp(at.y, pos.y, 0.62)),
              'The ball is beyond you. Recover inside while the next defender confronts the carrier.',
            );
          } else
            put(
              p,
              'shape',
              p.anchor,
              block.regroup
                ? 'Regroup behind the ball before committing to a new press.'
                : 'Shift with the defensive line. Protect central space and maintain a connection to the next defender.',
            );
        }
      if (
        prior &&
        prior.lead != null &&
        leadId != null &&
        prior.lead !== leadId &&
        m.owner &&
        m.owner.id === prior.carrier
      ) {
        const old = m.players[prior.lead];
        if (goalGap(s, old, contact) < -0.5 || old.recoverUntil > m.t || old.beatenUntil > m.t) {
          m.stats[s].handovers++;
          stamp(
            m,
            old.last + ' → ' + first.p.last + ' · take over the pressure',
            leadId,
            'handover',
            (old.recoverUntil > m.t ? 'Recovering from a challenge. ' : 'Passed by the carrier. ') +
              first.p.last +
              ' is ' +
              first.gap.toFixed(1) +
              ' m from the ball' +
              (guard ? ' with ' + guard.last + ' covering.' : '.'),
          );
        }
      }
      if (m.roleSpacing) Spacing.defend(m, s, at, squad, map, block);
      for (const p of m.active) {
        const a = map.get(p.id) || null,
          prev = p.assignment;
        if (
          a?.task !== prev?.task ||
          a?.mate !== prev?.mate ||
          a?.backup !== prev?.backup ||
          a?.outlet !== prev?.outlet ||
          a?.tracking !== prev?.tracking ||
          a?.handoff !== prev?.handoff ||
          (!sameCarrier && a)
        ) {
          p.thinkAt = m.t;
          if (!a && p !== m.owner) p.plan = null;
        }
        p.assignment = a;
      }
      m.defence = {
        ...block,
        loose,
        engaged: !!first,
        lead: leadId,
        carrier: actor(m)?.id,
        cover: guard?.id ?? null,
        since: sameCarrier && prior?.lead === leadId ? prior.since : m.t,
        screen: screen?.id ?? null,
        jump: jump?.p.id ?? null,
        receiver: jump?.q.id ?? null,
        backup: jump?.support.id ?? null,
        threats,
        line,
        mode,
        eta: first?.eta,
        contact: point(contact.x, contact.y),
      };
      return m.defence;
    }
    function approach(m, p) {
      const s = p.s,
        b = m.ball,
        unit = m.defence,
        carry = actor(m);
      const waiting = b.flight?.kind === 'pass' && b.flight.age < b.flight.duration;
      const at = local(s, waiting ? unit.contact : carry);
      const me = local(s, p),
        gap = dist(p, waiting ? unit.contact : carry);
      const read = clamp((gap - 1) * 0.08, 0.12, 0.72) * (0.65 + p.anticipation * 0.018);
      const sign = sideSign(s);
      const dx = waiting ? 0 : carry.vx * sign * read,
        dy = waiting ? 0 : carry.vy * sign * read;
      const beaten = me.x > at.x + 0.48;
      const close = gap < 4.3 && !beaten;
      const heavy = b.exposure > 0.6,
        intensity = pressure(m, p).value;
      const isolation = unit.cover === null && at.x < 38;
      const braking = clamp(
        1.87 -
          (intensity - 10) * 0.038 +
          (isolation ? 0.53 : 0) -
          (heavy ? 0.52 : 0) +
          (p.positioning - 13) * 0.026,
        1.05,
        2.5,
      );
      const approachX = beaten ? 3.9 : close ? braking : 1.55;
      const curve = unit.mode.sign * (close ? 0.42 : Math.min(2.7, gap * 0.15));
      const x = at.x + dx - approachX;
      const y = at.y + dy + (34 - at.y) * (close ? 0.033 : 0.052) - curve;
      return { target: world(s, x, y), gap, at, beaten, close, intensity, heavy, waiting, isolation };
    }
    function decide(m, p) {
      const a = p.assignment;
      if (!a) return false;
      const opts = [],
        name = role(m, p),
        d = m.defence;
      const add = (mode, label, value, target, why, extra = {}) =>
        opts.push(opt(a.task, label, value, target, why, { mode, ...extra }));
      if (p.recoverUntil > m.t) {
        m.choose(p, [
          opt('recover', 'Regain balance', 100, p.anchor, 'Recover your footing before another challenge.', {
            mode: 'recover',
          }),
        ]);
        p.thinkAt = Math.min(p.recoverUntil, m.t + 0.15);
        return true;
      }
      if (a.task === 'press') {
        const v = approach(m, p),
          dest = v.target,
          block = d.mode.lane;
        const carrier = actor(m);
        const reach = challenge(m, p);
        const overrun = v.beaten && v.gap > 2;
        if (p.commit) {
          add(
            'commit',
            p.commit.label,
            110,
            p.commit.aim,
            'Committed to the ball. Recovery time depends on the challenge.',
          );
        } else if (d.loose) {
          add(
            'collect',
            'Contest loose ball',
            99,
            d.contact,
            'Race to the projected path before the opposition can recover the ball.',
          );
        } else if (v.waiting) {
          add(
            'close',
            'Press the receiver',
            95,
            dest,
            'Arrive on the goal side of ' + carrier.last + ' as the pass reaches them.',
          );
        } else if (overrun) {
          add(
            'angle',
            'Recover the inside lane',
            97,
            dest,
            'Recover toward goal from the inside. Avoid following the runner’s heels.',
          );
        } else {
          const turn =
            block === 'goal'
              ? 'Protect the central route.'
              : 'Deny the ' + block + ' pass and guide play ' + d.mode.trap.toLowerCase() + '.';
          const danger = v.at.x < 26 && Math.abs(v.at.y - 34) < 16;
          const shotThreat = danger && (carrier.plan?.type === 'shot' || v.gap < 6);
          const urgency = v.heavy || d.counter || d.short;
          const jockey = clamp(83 - (v.gap - 1.8) * 4 + (v.isolation ? 6 : 0) - (urgency ? 10 : 0), 18, 92);
          const closeValue = clamp(
            65 + (v.gap - 2) * 3.5 + (v.intensity - 10) * 0.6 + (urgency ? 10 : 0),
            30,
            95,
          );
          add(
            'jockey',
            v.isolation ? 'Delay the attacker' : 'Jockey ' + carrier.last,
            jockey,
            dest,
            (v.isolation ? 'Cover is still arriving. ' : 'Stay goal-side and mirror the next touch. ') + turn,
          );
          add('close', 'Close down ' + carrier.last, closeValue, dest, d.trigger + '. ' + turn);
          if (shotThreat)
            add(
              'block',
              'Block the shot',
              90,
              world(p.s, v.at.x - 1.6, lerp(v.at.y, 34, clamp(1.6 / Math.max(2, v.at.x), 0.06, 0.45))),
              'The carrier is facing goal in shooting range. Place your body across the shooting lane.',
            );
          if (reach) {
            const { kind, label, score, why, aim } = reach;
            add(kind, label, score, aim, why, { challenge: reach });
          }
        }
        p.thinkAt = m.t + (v.gap < 4 ? 0.098 : 0.22);
      } else if (a.task === 'cover') {
        const first = m.players[d.lead];
        add('cover', 'Cover ' + first.last, 94, a.target, a.why);
        const base = local(p.s, a.target);
        add(
          'depth',
          'Guard the inside lane',
          d.runner ? 92 : 78,
          world(p.s, base.x - 1.4, lerp(base.y, 34, 0.21)),
          'Hold an extra step of depth to protect against a burst past the presser.',
        );
      } else if (a.task === 'screen') {
        add('screen', 'Screen the forward pass', 92, a.target, a.why);
        add(
          'screen',
          'Protect the centre',
          d.regroup ? 93 : 80,
          p.anchor,
          'Maintain the connection between midfield and defence.',
        );
      } else if (a.task === 'anticipate') {
        const q = m.players[a.mate];
        add('anticipate', 'Close the outlet to #' + q.n + ' ' + q.last, 95, a.target, a.why, { mate: q.id });
        p.thinkAt = m.t + 0.18;
      } else if (a.task === 'mark') {
        const q = m.players[a.mate];
        add('mark', 'Track #' + q.n + ' ' + q.last, 90, a.target, a.why, { mate: q.id });
        if (!a.tracking && p.defendingSetup.marking === 'Zonal' && dist(p.anchor, a.target) < 8) {
          const dest = point(lerp(p.anchor.x, a.target.x, 0.65), lerp(p.anchor.y, a.target.y, 0.65));
          add(
            'contain',
            'Contain from the zone',
            a.threat < 48 ? 91 : 79,
            dest,
            'Keep the runner in view without abandoning the team’s shape.',
            { mate: q.id },
          );
        }
      } else if (a.task === 'recover') {
        add('recover', 'Recover goal-side', 95, a.target, a.why);
      } else {
        const stay = name.includes('outlet');
        add(
          'shape',
          a.screenPivot != null
            ? 'Screen the pivot'
            : stay
              ? 'Stay available'
              : d.regroup
                ? 'Regroup'
                : d.open && d.runner
                  ? 'Protect depth'
                  : 'Hold the line',
          90,
          a.target,
          stay && !a.outlet ? 'Remain available for an outlet pass if possession changes.' : a.why,
        );
      }
      // The team assignment limits the available actions. Only near ties are
      // sampled. A role change or a breach forces reconsideration immediately.
      const top = Math.max(...opts.map((v) => v.score));
      m.choose(p, opts, 1.6, true);
      if (p.plan?.challenge && p.plan.score >= top - 4) startChallenge(m, p, p.plan.challenge);
      return true;
    }
    function steer(m, p) {
      if (p.commit) {
        p.target = p.commit.aim;
        return;
      }
      if (
        p.assignment?.task !== 'press' ||
        p.s === m.side ||
        p.recoverUntil > m.t ||
        p.plan?.type !== 'press'
      )
        return;
      if (p.plan.mode === 'block') return;
      if (m.ball.flight?.kind === 'loose') {
        p.target = lead(m.ball, 0.32);
        return;
      }
      const v = approach(m, p);
      p.target = v.target;
      if (p.plan.mode === 'close' && v.gap < 3 && !v.beaten) {
        const b = local(p.s, actor(m)),
          x = local(p.s, p.target);
        p.target = world(p.s, Math.min(b.x - 0.88, x.x + 0.59), x.y);
      }
    }
    function motionLimit(m, p, max, top) {
      if (p.recoverUntil > m.t) return Math.min(max, top * (p.lastChallenge === 'slide' ? 0.14 : 0.42));
      if (p.commit) return top * 0.81;
      if (p.s === m.side) return max;
      if (p.plan?.mode === 'jockey' && dist(p, m.ball) < 3.4) {
        const pace = Math.hypot(m.ball.vx, m.ball.vy);
        return Math.min(top, Math.max(3.2, pace + 1.3));
      }
      return ['cover', 'recover', 'mark', 'screen', 'anticipate'].includes(p.assignment?.task)
        ? Math.min(top, max * 1.22)
        : max;
    }
    // The first touch starts where the incoming ball actually reached the
    // receiver. Dampen its relative velocity, then draw it onto the next step.
    function settle(m, p, fx, fy) {
      const b = m.ball,
        trap = p.trap;
      const elapsed = m.t - p.receivedAt;
      const u = clamp(elapsed / trap.delay, 0, 1);
      const stretched = p.lastControl?.outcome === 'stretched';
      const blend = u * u * (3 - 2 * u);
      const residual = elapsed * (1 - u) ** 2 * (stretched ? 0.36 : 0.18);
      const dx = lerp(trap.dx, 0.43 * fx, blend) + trap.vx * residual;
      const dy = lerp(trap.dy, 0.43 * fy, blend) + trap.vy * residual;
      const x = clamp(p.x + dx, 0.06, 104.94);
      const y = clamp(p.y + dy, 0.06, 67.94);
      if (elapsed > 0) {
        b.vx = (x - b.x) / STEP;
        b.vy = (y - b.y) / STEP;
        b.x = x;
        b.y = y;
      }
      b.z = trap.z * (1 - blend);
      b.touchLength = dist(p, b);
      b.exposure = clamp((b.touchLength - 0.43) / 1.15 + (stretched ? 0.32 : 0) * (1 - u), 0, 1);
      if (u >= 1) p.trap = null;
    }
    function touchBall(m, p) {
      const b = m.ball,
        speed = Math.hypot(p.vx, p.vy);
      const protecting = p.plan?.shield && p.plan.type === 'hold';
      const gap = protecting ? dist(p, p.target) : 0;
      const fx =
          gap > 0.1
            ? (p.target.x - p.x) / gap
            : speed > 0.72
              ? p.vx / speed
              : p.lastControl
                ? Math.cos(p.facing)
                : sideSign(p.s),
        fy =
          gap > 0.1
            ? (p.target.y - p.y) / gap
            : speed > 0.72
              ? p.vy / speed
              : p.lastControl
                ? Math.sin(p.facing)
                : 0;
      if (p.trap) return settle(m, p, fx, fy);
      const moving = speed > 1.0 && p.plan?.type === 'carry';
      if (!p.touch || m.t >= p.touch.next) {
        const rng = m.touchRolls[p.id],
          old = p.touch;
        const turn = old ? 1 - clamp(fx * old.fx + fy * old.fy, -1, 1) : 0;
        const strain = speed / 7 + 0.28 * turn + 0.3 * (1 - p.energy);
        const risk = clamp(
          0.045 + (15 - p.control) * 0.012 + strain * 0.084 + (old ? 0 : 0.075),
          0.025,
          0.38,
        );
        const roll = rng();
        const heavy = roll < risk;
        const peak = clamp(
          0.58 +
            (moving ? 0.82 : 0.16) * strain +
            (17 - p.control) * 0.029 +
            turn * 0.26 +
            (heavy ? 0.61 : 0) +
            (rng() - 0.5) * 0.2,
          0.42,
          2.12,
        );
        const cycle = moving ? 0.34 + 0.025 * speed + rng() * 0.1 : 0.34 + rng() * 0.14;
        // Only the most severe heavy steps escape. Reuse the same draw once
        // per stride. A shielding touch, restart or first contact cannot spill here.
        if (heavy && moving && old && p.n !== 1 && !p.setForRestart) {
          const spill = clamp(0.012 + 0.055 * (strain - 0.5) + 0.005 * (14 - p.control), 0, 0.14);
          if (roll < risk * spill) return m.spillDribble(p, fx, fy, 1 - roll / (risk * spill));
        }
        p.touch = { start: m.t, next: m.t + cycle, fx, fy, peak, heavy, cycle, heading: old?.heading };
      }
      const t = p.touch,
        progress = clamp((m.t - t.start) / t.cycle, 0, 1);
      const amplitude = Math.pow(Math.sin(progress * Math.PI), 0.84);
      const length = lerp(0.43, protecting ? Math.min(0.62, t.peak) : t.peak, amplitude);
      // Keep the ball on the last touch's trajectory during changes of direction.
      const ux = lerp(t.fx, fx, 0.44),
        uy = lerp(t.fy, fy, 0.44);
      let ax = ux / norm(ux, uy),
        ay = uy / norm(ux, uy);
      // As the receiver slows, the preferred foot direction can switch
      // from travel to torso. Sweep the ball around instead of flipping it.
      const angle = Math.atan2(ay, ax);
      if (t.heading != null) {
        const delta = angle - t.heading;
        const bend = Math.atan2(Math.sin(delta), Math.cos(delta));
        if (Math.abs(bend) > 8 * STEP) {
          const next = t.heading + Math.sign(bend) * 8 * STEP;
          ax = Math.cos(next);
          ay = Math.sin(next);
        }
      }
      t.heading = Math.atan2(ay, ax);
      b.x = clamp(p.x + ax * length, 0.12, 104.88);
      b.y = clamp(p.y + ay * length, 0.12, 67.88);
      b.vx = p.vx;
      b.vy = p.vy;
      b.exposure = clamp((length - 0.43) / 1.15, 0, 1);
      b.touchLength = length;
    }
    function challenge(m, d) {
      const p = m.owner;
      if (
        !p ||
        p.n === 1 ||
        m.ball.z > 0.85 ||
        d.commit ||
        d.recoverUntil > m.t ||
        m.t < d.challengeAt ||
        p.pressUntil > m.t
      )
        return null;
      const b = m.ball,
        gap = dist(d, b),
        range = dist(d, p);
      if (range > 3.6 || gap > 3.1) return null;
      const { duel } = d.defendingSetup,
        policy = duel === 'Team setting' ? m.teams[d.s].tackling : duel;
      const aggressive = policy === 'Get stuck in',
        safe = policy === 'Stay on feet';
      const booked = d.yellows > 0;
      const gx = goalGap(d.s, d, p),
        wrong = gx < -0.45;
      const angle =
        ((b.x - p.x) * (d.x - p.x) + (b.y - p.y) * (d.y - p.y)) /
        (Math.max(range, 0.1) * Math.max(b.touchLength, 0.2));
      const protectedBall = angle < -0.47;
      const urgency = local(d.s, p).x < 22;
      const exposure = b.exposure || 0;
      // Seeing the ball in reach is not enough to commit. Require an exposed
      // touch or a clean chance to step across the runner, especially in isolation.
      const threshold =
        0.84 +
        (safe ? 0.12 : aggressive ? -0.1 : 0) +
        (booked ? 0.08 : 0) +
        (m.defence.cover == null ? 0.09 : 0) -
        (urgency ? 0.02 : 0) -
        (d.tackling - 13) * 0.009;
      const dispossess = angle > 0.7 && gap < 0.35 && range < 1.32 && !wrong;
      if (exposure < threshold && !dispossess) return null;
      const margin = (d.tackling - 13) * 0.014;
      const miss = clamp(Math.hypot(d.vx - p.vx, d.vy - p.vy) / 9, 0, 1);
      const standingReach = 1.3 + margin + exposure * 0.21;
      let kind, label, reach, delay, why, tweak;
      if (!protectedBall && gap < standingReach && (!wrong || angle > 0.38)) {
        kind = 'stand';
        label = 'Standing tackle';
        reach = standingReach + 0.22;
        delay = 0.105 + (19 - d.anticipation) * 0.008;
        why = 'The ball is reachable on the next step. Aim for the exposed touch.';
        tweak = 0;
      } else if (range <= 1.4 && Math.abs(gx) < 1.1 && gap < 2.1 && d.strength + 2 >= p.balance && !safe) {
        kind = 'shoulder';
        label = 'Shoulder challenge';
        reach = 1.53;
        delay = 0.14;
        why = 'Running alongside the carrier. Use strength to contest the next touch.';
        tweak = -3;
      } else if (
        !safe &&
        !booked &&
        !wrong &&
        !protectedBall &&
        gap > 1.25 &&
        gap < 2.55 &&
        exposure > 0.37 &&
        (aggressive || d.trait === 'Dives into tackles' || (urgency && d.bravery > 12)) &&
        (m.defence.cover !== null || urgency)
      ) {
        kind = 'slide';
        label = 'Sliding tackle';
        reach = 2.36;
        delay = 0.18;
        why = 'The ball is beyond standing reach and exposed. A slide risks a long recovery.';
        tweak = -7;
      } else return null;
      const score =
        61 +
        exposure * 30 +
        (dispossess ? 7 : 0) +
        (aggressive ? 9 : safe ? -11 : 0) +
        tweak +
        (urgency ? 6 : 0) +
        (d.aggression - 11) * 0.6 +
        (d.tackling - 12) * 0.55 +
        (d.decisions - 12) * (exposure - 0.5) -
        miss * 4 +
        (m.defence.cover != null ? 2 : -4);
      const aim = point(b.x + p.vx * delay * 0.7, b.y + p.vy * delay * 0.7);
      return { kind, label, score, reach, delay, aim, why, owner: p.id, exposure, policy };
    }
    function startChallenge(m, d, ch) {
      d.commit = { ...ch, at: m.t + ch.delay };
      d.lastChallenge = ch.kind;
      d.challengeAt = m.t + ch.delay + 0.63;
      d.thinkAt = d.commit.at + 0.01;
      m.stats[d.s].attempts++;
    }
    function abort(m, d, late = false) {
      if (!d.commit) return;
      const slide = d.commit.kind === 'slide';
      d.commit = null;
      d.recoverUntil = m.t + (slide ? 1.25 : late ? 0.55 : 0.28) * (1.22 - d.agility * 0.016);
      d.thinkAt = m.t;
      if (late) d.beatenUntil = m.t + (slide ? 1.4 : 0.84);
    }
    function release(m, d, p, ch) {
      // Knock the ball away from the contest. It remains free until a real contact.
      const b = m.ball,
        speed = 4.6 + m.physics() * 3.4;
      const x = sideSign(d.s) * (0.4 + m.physics() * 0.38),
        y = (p.y > d.y ? 1 : -1) * (0.5 + m.physics() * 0.45);
      b.vx = speed * x;
      b.vy = speed * y;
      b.owner = null;
      b.exposure = 1;
      b.z = 0;
      b.flight = {
        kind: 'loose',
        from: d.id,
        lostBy: p.id,
        to: null,
        x: b.x + b.vx * 0.34,
        y: b.y + b.vy * 0.34,
        age: 0,
        duration: 0.34,
        peak: 0.12,
        missed: new Set(),
        decision: d.plan,
        choices: d.options,
        decisionAt: d.decisionAt,
      };
      m.lastTouch = d.id;
      p.recoverUntil = m.t + 0.22;
      p.thinkAt = m.t;
      d.thinkAt = m.t;
      m.event(d.last + ' knocks the ball loose', d.s, 'duel');
    }
    // A late body check can stop a runner even when a defender opts against
    // tackling. Test the initial collision, never reroll every frame of contact.
    function obstruct(m, d, p) {
      if (
        p.n === 1 ||
        d.n === 1 ||
        d.s === p.s ||
        d.recoverUntil > m.t ||
        d.challengeAt > m.t ||
        d.contactAt > m.t ||
        p.plan?.type !== 'carry' ||
        dist(p, d) > 1.1
      )
        return;
      const speed = Math.hypot(d.vx - p.vx, d.vy - p.vy);
      if (speed < 2) return;
      d.contactAt = m.t + 1;
      const late = goalGap(d.s, d, p) < -0.2;
      const caution = local(d.s, p).x < 17 ? 0.08 : 1;
      const reckless =
        d.defendingSetup.duel === 'Team setting' ? m.teams[d.s].tackling : d.defendingSetup.duel;
      const danger = (speed - 1) * 0.028 + (late ? 0.035 : 0) + (d.aggression - d.decisions) * 0.002;
      if (
        m.physics() <
        danger *
          caution *
          (d.yellows ? 0.45 : 1) *
          (reckless === 'Stay on feet' ? 0.55 : reckless === 'Get stuck in' ? 1.4 : 1)
      ) {
        stamp(
          m,
          'Obstruction · ' + d.last,
          d.id,
          'foul',
          'Late contact with ' + p.last + ' at ' + speed.toFixed(1) + ' m/s.',
        );
        m.foul(d, p, { kind: 'obstruction', speed, late, error: 0 });
      }
    }
    function resolve(m) {
      for (const d of m.active)
        if (d.commit) {
          const ch = d.commit,
            p = m.owner;
          if (!p || p.id !== ch.owner || p.s === d.s) {
            abort(m, d);
            continue;
          }
          if (m.t + 1e-8 < ch.at) continue;
          const b = m.ball,
            body = ch.kind === 'shoulder',
            slide = ch.kind === 'slide';
          const gap = dist(d, body ? p : b),
            error = dist(b, ch.aim);
          const speed = Math.hypot(d.vx - p.vx, d.vy - p.vy);
          const line = goalGap(d.s, d, p),
            badAngle = line < -0.54;
          const hit = gap <= ch.reach && (body || error < (slide ? 1.46 : 1.05));
          const attribute = body ? d.strength - p.balance : d.tackling - p.control;
          const success = clamp(
            0.48 +
              attribute * 0.038 +
              ch.exposure * 0.26 -
              (badAngle ? 0.18 : 0) -
              (body ? 0 : error * 0.12) -
              Math.max(0, speed - 5) * 0.023 +
              (d.balance - 12) * 0.008,
            0.1,
            0.95,
          );
          const wins = hit && m.physics() < success;
          abort(m, d, !wins);
          const desc = ch.label + ' · ' + d.last;
          const detail =
            'Against ' +
            p.last +
            ' · ' +
            Math.round(ch.exposure * 100) +
            '% exposure · ' +
            (badAngle ? 'trailing' : 'level or goal-side') +
            ' · ' +
            Math.round(ch.delay * 1000) +
            ' ms commitment · ' +
            gap.toFixed(2) +
            ' m ' +
            (body ? 'body' : 'ball') +
            ' gap / ' +
            ch.reach.toFixed(2) +
            ' m reach.';
          if (wins) {
            m.stats[d.s].tackles++;
            if (slide || m.physics() < 0.24 + speed * 0.022) {
              m.stats[d.s].knockaways++;
              stamp(m, desc + ' · loose ball', d.id, 'loose', detail);
              release(m, d, p, ch);
            } else {
              d.recoverUntil = m.t;
              d.previous = null;
              stamp(m, desc + ' · won possession', d.id, 'win', detail);
              m.event(d.last + ' takes the ball from ' + p.last, d.s, 'duel');
              m.receive(d, null);
            }
          } else {
            // In the area the defender pulls out of a marginal challenge.
            const area = local(d.s, p).x < 16.5 && Math.abs(p.y - 34) < 20.16;
            const illegal =
              dist(d, p) < 1.56 &&
              m.physics() <
                (area ? 0.32 : 1) *
                  clamp(
                    (slide ? 0.4 : body ? 0.29 : 0.19) +
                      (badAngle ? 0.1 : 0) +
                      (ch.policy === 'Get stuck in' ? 0.09 : 0) +
                      (d.aggression - d.decisions) * 0.012,
                    0.02,
                    0.5,
                  );
            if (illegal) {
              stamp(m, desc + ' · foul', d.id, 'foul', detail);
              m.foul(d, p, { kind: ch.kind, speed, late: badAngle, error });
            } else {
              stamp(m, desc + (hit ? ' · beaten' : ' · missed'), d.id, 'miss', detail);
              p.evadeUntil = m.t + 0.32;
            }
          }
          m.replan = true;
        }
      if (m.owner?.plan?.type === 'carry')
        for (const d of m.onField[1 - m.side]) {
          if (!d.commit && !m.advantage) obstruct(m, d, m.owner);
          if (m.stop || m.ended || m.advantage) break;
        }
    }
    return {
      teamBlock,
      adjustAnchor,
      pickAssignments,
      decide,
      steer,
      motionLimit,
      touchBall,
      challenge,
      resolve,
      abort,
    };
  }
  function describe(name) {
    if (name === 'Line keeper')
      return 'Stay close to the line and set for the shot. Only rush a close, central attacker or claim within a short run.';
    if (name === 'Sweeper keeper')
      return 'Start higher, close down attackers and consider a longer run for a high ball when the route is clear.';
    if (name === 'Wide covering centre-back')
      return 'In a back three or five, drop outside to protect the ball-side channel, then narrow near goal.';
    if (name === 'Screening forward')
      return 'When another player presses the build-up, stand in the passing lane to a nearby pivot.';
    if (name === 'Inside outlet') return 'Prepare a counter from the space inside the opposition full-back.';
    if (name === 'Splitting outlet')
      return 'Peel away from a strike partner to receive the first pass in a different channel.';
    if (name.startsWith('Pressing'))
      return 'Press the carrier or close a likely receiver with cover. Recover inside if bypassed.';
    if (name.startsWith('Tracking'))
      return 'Recover with a runner until a free goal-side defender can take over.';
    if (name.startsWith('Holding')) return 'Stay deeper and delay the press to protect the flank.';
    if (name.includes('outlet')) return 'Stay available for the first pass after a regain.';
    return (
      {
        'Stopping centre-back': 'Step up to confront a forward in front of the back line.',
        'Covering centre-back': 'Protect the space behind a teammate who steps out.',
        'Screening midfielder': 'Guard the central passing lane in front of the defence.',
        'Dropping midfielder': 'Drop toward the back line and protect the centre.',
        'Wide cover': 'Shift across early to support the ball-side full-back.',
      }[name] || 'Hold the team shape, mark nearby threats and press when appropriate.'
    );
  }
  const api = {
    TACTICS,
    PLAYER,
    describe,
    roles,
    defaultRole,
    role,
    pressure,
    settings,
    setup,
    resetPlayer,
    create,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchLabDefence = api;
})(globalThis);
