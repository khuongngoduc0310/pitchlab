/* PitchLab | Open-play movement. All planning uses attacking coordinates.
   Players reserve routes, never the pass. Positions and ball movement remain in Match. */
(function (root) {
  'use strict';
  const stats = () => ({
    started: 0,
    recognised: 0,
    available: 0,
    overlooked: 0,
    declined: 0,
    released: 0,
    received: 0,
    aborted: 0,
    abandonedChecks: 0,
    waited: 0,
    cancelled: 0,
    doubleMoves: 0,
    blindside: 0,
    thirdMan: 0,
    oneTwo: 0,
    thirdManComplete: 0,
    oneTwoComplete: 0,
    boxRuns: 0,
    earlyStarts: 0,
  });
  const live = (r) => r && r.phase !== 'abort' && r.phase !== 'recover';
  function create({ clamp, local, world, dist, passWindow }) {
    function lineAt(m, s) {
      let first = 0,
        second = 0;
      for (const p of m.onField[1 - s]) {
        const x = s ? 105 - p.x : p.x;
        if (x >= first) {
          second = first;
          first = x;
        } else if (x > second) second = x;
      }
      return Math.max(52.5, second, local(s, m.ball).x);
    }
    function note(m, p, kind, text) {
      m.runLog.unshift({ t: m.t, id: p.id, side: p.s, kind, text, serial: p.run?.id });
      if (m.runLog.length > 64) m.runLog.pop();
    }
    function close(m, r) {
      if (!r || r.closed) return;
      r.closed = true;
      if (r.available && !r.played) m.runStats[r.seenOpen ? 'declined' : 'overlooked']++;
    }
    function clear(m) {
      for (const p of m.players) {
        close(m, p.run);
        p.run = null;
        p.runRead = null;
        p.nextRouteAt = 0;
      }
      m.attackPicture = null;
    }
    // One picture per shape update, before anybody chooses an action that tick.
    function picture(m, s, b, entries, line) {
      const f = m.ball.flight,
        src = m.owner || (f?.kind === 'pass' && m.players[f.to]);
      if (
        !src ||
        src.s !== s ||
        src.sentOff ||
        src.n === 1 ||
        m.t < 1.1 ||
        m.stop ||
        m.restartKick ||
        m.ended ||
        (f && (f.kind !== 'pass' || f.air || f.restartEntry))
      )
        return null;
      const at = m.owner ? local(s, src) : local(s, f);
      const defenders = m.onField[1 - s]
        .filter((p) => p.n !== 1)
        .map((p) => ({
          ...local(s, p),
          id: p.id,
          facing: p.facing - (s ? Math.PI : 0),
        }));
      const back = defenders.filter((q) => q.x >= line - 9).sort((u, v) => u.y - v.y);
      const gaps = [];
      for (let i = 1; i < back.length; i++) {
        const hi = back[i],
          lo = back[i - 1];
        if (hi.y - lo.y >= 5) gaps.push({ x: line, y: (lo.y + hi.y) / 2, width: hi.y - lo.y });
      }
      const pressure = clamp(1 - Math.min(...defenders.map((q) => dist(q, at))) / 6, 0, 1);
      const cover = entries.filter(
        (e) =>
          !e.ip.keeper &&
          e.p !== src &&
          e.here.x < at.x - 3 &&
          Math.abs(e.here.y - 34) < 21 &&
          e.z.d <= 0.45 &&
          e.intent !== 'run',
      );
      return {
        s,
        b,
        at,
        line,
        src: src.id,
        from: f?.from ?? null,
        incoming: f ? Math.max(0, f.duration - f.age) : 0,
        defenders,
        gaps,
        pressure,
        cover: cover.map((e) => e.p.id),
        occupied: entries.filter((e) => !e.ip.keeper).map((e) => ({ id: e.p.id, x: e.x, y: e.y })),
        routes: [],
        box: [],
      };
    }
    function locked(e, c) {
      const { p, ip } = e;
      return (
        ip.keeper ||
        p.id === c.src ||
        e.station ||
        e.exchange ||
        e.breakout ||
        e.outlet ||
        e.drop ||
        e.awaitCover ||
        ip.hold ||
        p.energy < 0.34 ||
        p.recoverUntil > c.time ||
        !['ST', 'AM', 'W', 'CM', 'DM'].includes(ip.group) ||
        (e.partner != null && e.intent === 'run') ||
        e.lane === -1 ||
        (ip.group === 'DM' && e.intent !== 'run') ||
        (ip.special === 'late' && e.intent === 'stay') ||
        (e.intent === 'stay' &&
          !ip.short &&
          !(c.wide && ip.special === 'linkNine' && e.action === 'Lead the line'))
      );
    }
    function marker(c, here) {
      let closest = null,
        d = Infinity;
      for (const q of c.defenders) {
        const gap = dist(q, here);
        if (gap < d) {
          d = gap;
          closest = q;
        }
      }
      return closest;
    }
    function free(c, dest) {
      let space = 12;
      for (const q of c.defenders) space = Math.min(space, dist(q, dest));
      return space;
    }
    function allowedY(e, y) {
      const { ip, z } = e,
        side = Math.sign(z.y);
      if (y < 3 || y > 65) return false;
      if (ip.source.width === 'Player' && Math.abs(y - e.y) > 2.5) return false;
      if (ip.group === 'W' && side * (y - 34) < (ip.v.width === 'Stay wider' ? 19 : 4)) return false;
      if (ip.group === 'ST' && Math.abs(y - 34) > 17) return false;
      if (ip.special === 'halfSpace' && side * (y - 34) < 6) return false;
      return true;
    }
    // Each player proposes runs through reachable gaps or off the outside shoulder.
    function proposals(m, c, e) {
      const { ip, p, here } = e,
        g = ip.group;
      const out = [];
      if (c.at.x < 32 || c.at.x > 92 || dist(here, c.at) > 39 || dist(here, c.at) < 5) return out;
      const fwd = here.x - c.at.x;
      const q = marker(c, here);
      const near = q && dist(here, q) < 5.5;
      const link =
        ip.short ||
        ip.special === 'maker' ||
        ip.special === 'linkNine' ||
        (g === 'AM' && !ip.forward) ||
        p.trait === 'Comes deep';
      if (link && fwd > 10 && fwd < 31 && e.partner == null && !e.station) {
        const x = Math.min(c.line - 2, here.x - 4, Math.max(c.at.x + 6, e.x));
        for (const y of [e.y, here.y - 4, here.y + 4]) {
          const dest = { x, y };
          if (!allowedY(e, y) || dist(here, dest) > 9 || dist(dest, c.at) < 5 || free(c, dest) < 3.2)
            continue;
          const lane = passWindow(world(c.s, c.at.x, c.at.y), world(c.s, x, y), m.onField[1 - c.s], 17);
          if (lane > -0.08 && (near || Math.abs(e.y - here.y) > 5))
            out.push({
              e,
              point: dest,
              kind: 'Drop short',
              support: true,
              score: 8 + free(c, dest) * 0.4 + lane,
            });
        }
      }
      if (
        ip.short ||
        c.cover.length < 2 ||
        c.pressure > 0.91 ||
        c.line > 100 ||
        fwd < -5 ||
        (g === 'CM' && (!ip.forward || c.at.x < 51)) ||
        (g === 'W' && !ip.forward && (ip.special !== 'cut' || c.at.x < 52)) ||
        here.x < c.line - 17 ||
        here.x > c.line + 0.8
      )
        return out;
      const carrier = m.players[c.src];
      const canSee = Math.cos(carrier.facing - (c.s ? Math.PI : 0));
      if (c.from == null && canSee < -0.55 && c.pressure > 0.35) return out;
      const direction = near ? Math.sign(here.y - q.y) || 1 : Math.sign(34 - here.y) || 1;
      const ys = [here.y, here.y + direction * 4.5, here.y - direction * 5, ...c.gaps.map((g) => g.y)];
      for (const y of ys) {
        if (!allowedY(e, y) || Math.abs(y - here.y) > 9 || Math.abs(y - e.y) > 12) continue;
        const point = { x: Math.min(100, c.line + clamp(3 + (p.pace - 10) * 0.42, 3, 8), here.x + 15), y };
        const travel = dist(point, here);
        if (travel < 4 || dist(c.at, point) > Math.min(43, 19 + carrier.vision * 1.45)) continue;
        const seam = free(c, { x: Math.min(c.line - 1, point.x), y });
        if (seam < 2.25 || free(c, point) < 2.6) continue;
        const lane = passWindow(
          world(c.s, c.at.x, c.at.y),
          world(c.s, Math.min(c.line - 1.5, point.x), y),
          m.onField[1 - c.s],
          20,
        );
        if (lane < -0.64 || (lane < -0.35 && g !== 'ST' && !near)) continue;
        const flank = near && Math.cos(q.facing) * (here.x - q.x) + Math.sin(q.facing) * (y - q.y) < -0.9;
        const fake =
          near &&
          dist(q, here) < 2.7 &&
          fwd > 7 &&
          here.x > c.line - 6 &&
          p.offTheBall + p.anticipation >= 27 &&
          Math.abs(y - here.y) > 3;
        const kind = fake
          ? 'Double movement'
          : flank
            ? 'Blindside run'
            : Math.abs(y - here.y) > 3
              ? 'Diagonal run'
              : 'Run in behind';
        const role = g === 'ST' ? 3 : g === 'W' ? 1.6 : 0;
        const score =
          role +
          0.7 * Math.min(7, seam) +
          0.18 * free(c, point) +
          0.12 * (p.offTheBall + p.decisions + p.teamwork - 36) +
          (flank ? 2 : 0) +
          (fake ? 2.8 : 0) +
          (ip.forward ? 1 : 0) +
          (p.trait === 'Runs in behind' ? 1 : 0) +
          (canSee + 1) * 0.65 -
          c.pressure * 2.5 -
          0.17 * Math.abs(here.y - y) -
          0.12 * travel +
          clamp(lane, -0.6, 0.35) * 5;
        if (score > 6.4) out.push({ e, point, score, kind, marker: q?.id, markStart: q?.x });
      }
      return out;
    }
    // On the first leg of A → B, a mobile A may look for a return pass.
    // A third player can use a different lane while defenders turn to B.
    function combine(m, c, e, offers) {
      if (
        c.from == null ||
        c.incoming < 0.17 ||
        c.cover.length < 2 ||
        c.pressure > 0.84 ||
        c.at.x < 38 ||
        c.at.x > 85 ||
        e.ip.short ||
        e.ip.group === 'DM' ||
        e.p.teamwork + e.p.offTheBall < 24
      )
        return;
      const f = m.ball.flight,
        source = local(c.s, { x: f.startX, y: f.startY });
      const first = dist(source, c.at),
        p = e.p,
        here = e.here;
      const second = dist(here, c.at),
        edge = here.x - c.at.x;
      const back = c.from === p.id;
      if (first < 4 || first > 25 || second < 4 || second > 23 || edge < -7 || edge > 15) return;
      if (back && (first > 17 || (p.trait !== 'Plays one-twos' && free(c, here) > 6))) return;
      if (!back && (free(c, here) > 8 || dist(source, here) < 5)) return;
      const outer = Math.sign(here.y - c.at.y) || Math.sign(e.z.y) || 1;
      const x = Math.min(98, c.line + 3, here.x + (back ? 9 : 7.5));
      if (x < Math.max(c.at.x + 2, here.x + 4)) return;
      for (const offset of [0, 4, -4]) {
        const point = { x, y: here.y + outer * offset };
        if (!allowedY(e, point.y) || free(c, point) < 3.3 || dist(c.at, point) < 6) continue;
        const margin = passWindow(f, world(c.s, x, point.y), m.onField[1 - c.s], 18);
        if (margin < -0.16) continue;
        const angle =
          Math.abs((source.x - c.at.x) * (point.y - c.at.y) - (source.y - c.at.y) * (point.x - c.at.x)) /
          (first * dist(c.at, point));
        if (!back && angle < 0.32) continue;
        offers.push({
          e,
          point,
          link: back ? 'oneTwo' : 'thirdMan',
          kind: back ? 'Give and go' : 'Third-man run',
          score:
            6.4 +
            angle * 2 +
            (p.teamwork - 12) * 0.22 +
            Math.min(0.7, margin) * 3 +
            (back && p.trait === 'Plays one-twos' ? 4 : 0),
        });
      }
    }
    // Allocate only reachable targets. Locked partnerships are reserved first.
    function boxOffers(c, e, offers) {
      const { ip, p, here } = e;
      if (
        !c.wide ||
        ip.short ||
        (ip.source.width === 'Player' && ip.v.width === 'Stay wider') ||
        here.x < 61 ||
        dist(c.at, here) < 5 ||
        e.lane === -1 ||
        e.station ||
        e.exchange ||
        e.awaitCover
      )
        return;
      const g = ip.group,
        side = Math.sign(c.at.y - 34);
      const central = g === 'ST',
        farSide = e.z.y * side < 0;
      const roles = [
        ['Near post', 95, 5, central ? 7 : ip.special === 'late' ? 3 : 1],
        ['Far post', 94, -7, farSide && g === 'W' ? 8 : central ? 4 : 2],
        ['Central finish', 90, 0, central ? 6 : ip.special === 'late' ? 5 : 2],
        ['Cutback', 84, 3, g === 'AM' || ip.special === 'maker' ? 7 : 3],
        ['Box edge', 79, -4, g === 'CM' || g === 'DM' ? 7 : 2],
      ];
      for (const [zone, x, dy, fit] of roles) {
        if (g === 'W' && (ip.v.width === 'Stay wider' || (!farSide && ip.special !== 'inside'))) continue;
        if ((g === 'DM' && zone !== 'Box edge') || (central && x < 87) || (g === 'W' && farSide && dy > 0))
          continue;
        if (g === 'W' && (x < 87 || (farSide && zone !== 'Far post') || (!farSide && zone === 'Far post')))
          continue;
        if (g === 'CM' && x > 90 && !ip.forward) continue;
        const point = { x, y: 34 + dy * side },
          travel = dist(here, point);
        if (travel > 23 || point.x < here.x - 7 || dist(point, c.at) < 5 || free(c, point) < 1.45) continue;
        if (ip.source.width === 'Player' && Math.abs(point.y - e.y) > 3) continue;
        // Arrive in time for a delivery from the current position or byline.
        const available = 1.1 + Math.min(2.4, (100 - c.at.x) / 7) + c.incoming;
        const eta = travel / (4.1 + p.pace * 0.18);
        if (eta > available + 0.35) continue;
        const score = 9 + fit + Math.min(5, free(c, point)) * 0.6 - eta * 1.15;
        offers.push({ e, point, kind: zone, zone, score, support: x < 87 });
      }
    }
    function phase(m, p, r, state) {
      if (r.phase === state) return;
      r.phase = state;
      r.since = m.t;
      p.thinkAt = m.t;
    }
    function abort(m, p, r, why) {
      if (!live(r)) return;
      r.why = why;
      m.runStats[r.phase === 'prepare' ? 'abandonedChecks' : 'aborted']++;
      phase(m, p, r, 'abort');
      p.nextRouteAt = m.t + 1.5 + (20 - p.teamwork) * 0.07;
      note(m, p, 'Abort', why);
      close(m, r);
    }
    function begin(m, c, offer) {
      const { e, point, kind, marker, markStart, support = false, zone, link } = offer,
        p = e.p;
      const r = (p.run = {
        id: ++m.runSerial,
        kind,
        point,
        marker,
        markStart,
        support,
        zone,
        link,
        source: c.src,
        origin: c.from,
        start: { ...e.here },
        startWorld: { x: p.x, y: p.y },
        startAt: m.t,
        phase: 'prepare',
        since: m.t,
        why: zone
          ? 'Reserve the ' + zone.toLowerCase() + ' area for a wide delivery.'
          : link === 'thirdMan'
            ? 'Break into space as the first pass travels.'
            : link === 'oneTwo'
              ? 'Move beyond the marker for a possible return pass.'
              : kind === 'Double movement'
                ? 'Check short and see whether the marker follows.'
                : support
                  ? 'Offer a clear angle underneath the ball.'
                  : 'Stay onside while the passer looks up.',
        delay: clamp(
          0.13 +
            (19 - p.anticipation) * 0.025 +
            (18 - p.offTheBall) * 0.014 +
            (20 - p.familiarity[e.z.pos]) * 0.01,
          0.1,
          0.62,
        ),
      });
      if (link) r.delay = Math.min(r.delay, c.incoming * 0.55);
      p.thinkAt = m.t;
      return r;
    }
    function progress(m, c, e, r) {
      const p = e.p,
        t = m.t,
        age = t - r.startAt;
      if (r.phase === 'abort' && t - r.since >= 0.32) phase(m, p, r, 'recover');
      if (r.phase === 'recover' && t - r.since > 0.8) {
        p.run = null;
        p.thinkAt = t;
        return;
      }
      if (!live(r)) return;
      if (locked(e, c) || (c.cover.length < 2 && !r.support))
        return abort(m, p, r, 'The team needs cover or a different role.');
      if (r.zone && (!c.wide || Math.sign(c.at.y - 34) !== r.wing))
        return abort(m, p, r, 'The delivery has moved away from this side.');
      if (r.source !== c.src) {
        // A supporting pass can keep the same lane open. Never turn an
        // interrupted combination into credit for a different passer.
        if (
          r.link ||
          c.from !== r.source ||
          dist(c.at, r.point) > 35 ||
          c.at.x < r.start.x - 25 ||
          (!r.zone && free(c, r.point) < 3)
        )
          return abort(m, p, r, 'The ball moved to a different teammate.');
        r.source = c.src;
        r.origin = c.from;
        r.read = null;
        r.meeting = null;
      }
      if (age > (r.support ? 2.1 : 3.4)) return abort(m, p, r, 'The passing opportunity has passed.');
      if (e.here.x > c.line + 1.2 && !r.support)
        return abort(m, p, r, 'Recover onside before the next pass.');
      if (free(c, r.point) < 1.3 && age > 0.4) return abort(m, p, r, 'A defender has closed the space.');
      if (r.phase === 'prepare' && age >= r.delay) {
        if (r.kind === 'Double movement') {
          const d = c.defenders.find((v) => v.id === r.marker);
          if (age < 0.55) return;
          if (!d || d.x > r.markStart - 0.6) {
            if (age < 1.05) return;
            return abort(m, p, r, 'The marker held position instead of following the check.');
          }
          m.runStats.doubleMoves++;
        }
        phase(m, p, r, 'signal');
        r.why = r.zone
          ? 'Take the ' + r.zone.toLowerCase() + ' lane and leave the next lane free.'
          : r.link
            ? 'Move for the next pass from ' + m.players[c.src].last + '.'
            : r.support
              ? 'Show the passer a short option.'
              : 'Start across the defender to signal the run.';
        m.runStats.started++;
        if (r.kind === 'Blindside run') m.runStats.blindside++;
        if (r.zone) m.runStats.boxRuns++;
        if (r.link) m.runStats[r.link]++;
        note(m, p, r.kind, r.why);
      } else if (r.phase === 'signal' && t - r.since >= 0.16) {
        phase(m, p, r, 'accelerate');
        r.why = r.support
          ? 'Separate from the marker to receive to feet.'
          : 'Accelerate into the gap while the lane is open.';
      } else if (r.phase === 'accelerate' && t - r.since > 0.32) {
        phase(m, p, r, 'commit');
        r.why = r.support
          ? 'Stay available for the short pass.'
          : 'Hold the route until the passer releases the ball.';
      }
      if (age > 1.2 && c.pressure > 0.9 && !r.support) abort(m, p, r, 'The passer is under heavy pressure.');
    }
    function reserve(m, c, e, r) {
      let x = r.point.x,
        y = r.point.y;
      const check = r.phase === 'prepare',
        signal = r.phase === 'signal';
      if (check) {
        x = r.start.x - (r.kind === 'Double movement' ? 3.5 : 0);
        y = r.start.y;
      } else if (signal) {
        x = r.start.x + clamp(x - r.start.x, -3, 2);
        y = r.start.y + clamp(y - r.start.y, -3, 3);
      }
      // A visible wind-up can trigger the final sprint. A player with poor
      // anticipation may go early, particularly when the passer is crowded.
      // The actual offside decision always uses the ball and bodies at release.
      const vx = Math.max(0, (c.s ? -1 : 1) * e.p.vx);
      const passer = m.owner,
        kick = passer?.plan;
      const cue =
        !check &&
        !signal &&
        !r.support &&
        x > c.line &&
        kick?.type === 'pass' &&
        kick.to === e.p.id &&
        (kick.route?.id === r.id || kick.intoSpace) &&
        passer.readyAt - m.t < clamp(0.46 + (16 - e.p.anticipation) * 0.035 + c.pressure * 0.28, 0.28, 0.82);
      if (cue && !r.breaking) {
        e.p.thinkAt = m.t;
        r.why = 'The passer is winding up. Sprint beyond the last defender.';
        m.runStats.earlyStarts++;
      }
      r.breaking = !!cue;
      if (!cue) x = Math.min(x, c.line - 0.7 - (vx * vx) / 18);
      r.target = world(c.s, x, y);
      r.destination = world(c.s, r.point.x, r.point.y);
      if (!check || r.kind === 'Double movement') {
        e.x = x;
        e.y = y;
        e.route = true;
        e.action = r.kind;
        e.reason = r.why;
        e.intent = r.support ? 'show' : 'run';
        e.canRun = !r.support;
      }
      c.routes.push(e.p.id);
      if (r.zone) c.box.push({ id: e.p.id, zone: r.zone, point: r.point });
    }
    // Test the approach as well as the destination. A winger crossing a
    // striker's path can block both players before either arrives.
    function converging(a, dest, b, end) {
      const ax = a.x - b.x,
        ay = a.y - b.y;
      const vx = dest.x - end.x - ax,
        vy = dest.y - end.y - ay;
      const t = clamp(-(ax * vx + ay * vy) / (vx * vx + vy * vy || 1), 0, 1);
      return t > 0 && Math.hypot(ax + t * vx, ay + t * vy) < 4.8;
    }
    function plan(m, s, b, entries, line, state) {
      const c = picture(m, s, b, entries, line);
      if (!c || state === 'Secure possession' || b.x < 23) {
        clear(m);
        return;
      }
      m.attackPicture = c;
      c.time = m.t;
      c.wide =
        m.attackingStage >= 24 &&
        c.cover.length >= 2 &&
        Math.abs(c.at.y - 34) > 14 &&
        c.at.x >= 70 &&
        c.line >= 81;
      const taken = [],
        offers = [];
      const stage = (point) => ({ x: Math.min(c.line - 0.9, point.x), y: point.y });
      for (const e of entries) {
        const p = e.p;
        if (p.id === c.src) {
          close(m, p.run);
          p.run = null;
          continue;
        }
        if (p.run) progress(m, c, e, p.run);
        if (live(p.run)) {
          reserve(m, c, e, p.run);
          taken.push({ ...stage(p.run.point), from: e.here });
        } else if (locked(e, c)) {
          if (e.intent === 'run' || e.exchange || e.station || e.action === 'Wait for a cutback')
            taken.push({ ...stage(e), from: e.here });
        } else if (!p.run && !(p.nextRouteAt > m.t) && !['pass', 'shot'].includes(m.owner?.plan?.type)) {
          if (m.attackingStage >= 24) {
            boxOffers(c, e, offers);
            if (!c.wide) combine(m, c, e, offers);
          }
          if (!c.wide || e.here.x < 61) offers.push(...proposals(m, c, e));
        }
      }
      // Existing routes keep priority. A second candidate may take another
      // channel, never the same one. There is no fixed number of runners.
      offers.sort((a, b) => b.score - a.score || a.e.p.n - b.e.p.n);
      for (const offer of offers) {
        const { e, point } = offer;
        const step = stage(point);
        if (e.p.run || taken.some((q) => dist(step, q) < (offer.zone ? 5.4 : 7))) continue;
        if (offer.zone && taken.some((q) => converging(e.here, step, q.from, q))) continue;
        if (
          offer.zone &&
          entries.some(
            (q) =>
              q !== e &&
              q.p.id !== c.src &&
              !live(q.p.run) &&
              q.x > 82 &&
              converging(e.here, step, q.here, stage(q)),
          )
        )
          continue;
        if (c.occupied.some((q) => q.id !== e.p.id && dist(step, q) < (offer.zone ? 4.8 : 5.6))) continue;
        if (entries.some((q) => q !== e && q.p.id !== c.src && dist(step, q.here) < 4.2)) continue;
        const r = begin(m, c, offer);
        if (r.zone) r.wing = Math.sign(c.at.y - 34);
        reserve(m, c, e, r);
        taken.push({ ...step, from: e.here });
      }
    }
    function move(m, p, opt) {
      const r = p.run;
      if (!live(r)) return false;
      const prepare = r.phase === 'prepare',
        slow = prepare || r.phase === 'signal' || r.support;
      m.choose(p, [
        opt(
          prepare ? 'shape' : slow ? 'offer' : 'run',
          prepare ? (r.kind === 'Double movement' ? 'Check short' : 'Prepare · ' + r.kind) : r.kind,
          90,
          r.target,
          r.why,
        ),
      ]);
      return true;
    }
    // Predict a reachable point from current momentum and the time needed to turn.
    // Use the same physical control point when comparing and executing a pass.
    function meet(q, point, seconds) {
      const d = dist(q, point);
      if (d < 0.1) return { ...point };
      const dx = (point.x - q.x) / d,
        dy = (point.y - q.y) / d;
      const turn = Math.acos(clamp(dx * Math.cos(q.facing) + dy * Math.sin(q.facing), -1, 1));
      const t = Math.max(0, seconds - (turn / (3.4 + q.agility * 0.19)) * 0.55);
      const top = (4.25 + q.pace * 0.23) * (0.66 + 0.34 * q.energy);
      const speed = clamp(q.vx * dx + q.vy * dy, 0, top),
        acc = 2.9 + q.acceleration * 0.21;
      const burst = Math.min(t, (top - speed) / acc);
      const travel = Math.min(d, speed * burst + acc * burst * burst * 0.5 + (t - burst) * top);
      return { x: q.x + dx * travel, y: q.y + dy * travel };
    }
    function interceptMargin(m, p, dest, speed, delay) {
      const rivals = m.onField[1 - p.s];
      let margin = passWindow(p, dest, rivals, speed);
      const duration = dist(p, dest) / speed;
      // Sample the approach too. A defender moving across a channel can
      // arrive before the ball even if the final receiving space is empty.
      for (const d of rivals) {
        for (const fraction of [0.25, 0.5, 0.75, 1]) {
          const x = p.x + (dest.x - p.x) * fraction,
            y = p.y + (dest.y - p.y) * fraction;
          const t = duration * fraction,
            lead = Math.min(0.45, (t + delay) * 0.45);
          const gap = Math.hypot(d.x + d.vx * lead - x, d.y + d.vy * lead - y);
          const arrival = 0.2 + Math.max(0, gap - 0.9) / (3 + d.pace * 0.21);
          margin = Math.min(margin, arrival - t - 0.13 * delay);
        }
      }
      return margin;
    }
    function read(m, p, q, speed, pressure, facing) {
      const r = q.run;
      if (!live(r) || r.source !== p.id || r.phase === 'prepare' || q.sentOff) return null;
      const delay = clamp((p.readyAt || 0) - m.t, 0.19, 1.45);
      const toFeet = r.support || q.ip.receive === 'To feet';
      const target = r.destination;
      const d = dist(q, target) || 1;
      const momentum = ((target.x - q.x) * q.vx + (target.y - q.y) * q.vy) / d;
      const showing =
        momentum > 0.45 || (dist(q, r.startWorld) > 0.7 && momentum > 0) || (r.support && d < 2);
      const perception =
        p.vision * 0.45 +
        p.anticipation * 0.3 +
        p.decisions * 0.15 +
        p.composure * 0.1 +
        facing * 3.4 -
        pressure * 3.6 -
        dist(p, q) * 0.115;
      const seen = showing && perception > 8.5 && m.t - r.startAt > (20 - p.anticipation) * 0.048;
      const eta = dist(p, q) / speed;
      const at = meet(q, target, toFeet ? Math.min(0.5, eta * 0.48) : eta + Math.min(0.45, delay));
      const margin = interceptMargin(m, p, at, speed, delay);
      const onside = local(p.s, q).x <= lineAt(m, p.s) + 0.15;
      const viable = showing && onside && margin > -0.12 && free(m.attackPicture, local(p.s, at)) > 1.9;
      r.margin = margin;
      if (seen && !r.recognised) {
        r.recognised = true;
        m.runStats.recognised++;
      }
      if (viable && !r.available) {
        r.available = true;
        m.runStats.available++;
      }
      if (seen && viable) r.seenOpen = true;
      r.read = !onside
        ? 'Offside'
        : !showing
          ? 'Waiting for movement'
          : !seen
            ? 'Unseen'
            : !viable
              ? 'Blocked'
              : 'Available';
      r.meeting = seen ? at : null;
      if (!seen || !viable) return null;
      return {
        id: r.id,
        kind: r.kind,
        point: { ...target },
        at,
        margin,
        toFeet,
        link: r.link,
        zone: r.zone,
        bonus: clamp(
          2.5 +
            p.decisions * 0.18 +
            Math.min(0.45, margin) * 6 +
            (r.link ? 2.3 : 0) +
            (local(p.s, at).x >= 70 && Math.abs(at.y - 34) < 16 ? 4 : 0),
          2,
          13,
        ),
      };
    }
    function choices(m, p, options, pressure, opt) {
      if (pressure > 0.45 || p.waitedAt === p.receivedAt || p.ip.tempo > 1.5 || p.n === 1) return;
      const runner = m.onField[p.s].find(
        (q) =>
          q.run?.source === p.id &&
          q.run.phase === 'signal' &&
          q.run.read === 'Waiting for movement' &&
          (q.x - p.x) * Math.cos(p.facing) + (q.y - p.y) * Math.sin(p.facing) > 0 &&
          dist(q, p) < 28 &&
          p.anticipation + p.vision >= 28,
      );
      if (!runner) return;
      options.push(
        opt(
          'hold',
          'Wait for ' + runner.last,
          72 + 5 * p.ip.risk - 12 * pressure,
          { x: p.x, y: p.y },
          'Take a short touch to see whether ' + runner.last + ' can get free.',
          { waitFor: runner.id },
        ),
      );
    }
    function picked(m, p, o) {
      p.runRead = null;
      if (o.waitFor != null) {
        p.waitedAt = p.receivedAt;
        p.thinkAt = m.t + 0.28;
        p.readyAt = Math.max(p.readyAt, p.thinkAt + 0.1);
        m.runStats.waited++;
      }
      for (const q of m.onField[p.s]) {
        const r = q.run;
        if (!live(r) || r.source !== p.id || !r.read) continue;
        if (o.route?.id === r.id) r.read = 'Selected';
        else if (r.read === 'Available') r.read = 'Other choice';
        if (r.read === 'Selected' || !p.runRead || p.runRead.state === 'Unseen')
          p.runRead = { id: q.id, state: r.read, kind: r.kind, at: m.t };
      }
    }
    function revised(m, p) {
      const o = p.plan;
      if (
        !o?.route ||
        o.type !== 'pass' ||
        p.readyAt - m.t <= 0.13 ||
        m.t - p.decisionAt < 0.1 ||
        m.t - (p.cancelAt ?? -10) < 1.2
      )
        return false;
      const q = m.players[o.to],
        r = q.run;
      const off = local(p.s, q).x > lineAt(m, p.s) + 0.4;
      const same = r?.id === o.route.id;
      const dest = meet(q, o.route.point, dist(p, q) / o.speed);
      const shut = interceptMargin(m, p, o.route.toFeet ? o.target : dest, o.speed, p.readyAt - m.t) < -0.28;
      if (same && live(r) && !off && !shut) return false;
      const reason = off
        ? 'The runner went offside.'
        : shut
          ? 'A defender cut off the pass.'
          : 'The runner pulled out.';
      note(m, p, 'Cancelled', reason + ' Look for a different pass.');
      p.cancelAt = m.t;
      m.runStats.cancelled++;
      if (same && live(r)) abort(m, q, r, reason);
      return true;
    }
    function release(m, p, q, o) {
      const r = q.run;
      if (!o.route) return null;
      if (r && r.id === o.route.id) {
        r.played = true;
        r.read = 'Released';
      }
      m.runStats.released++;
      note(m, p, 'Released', o.route.kind + ' · ' + q.last);
      // A first-time return starts at contact. Refine arrival for a moving runner.
      const origin = o.weight ? m.ball : p;
      let eta = dist(origin, q) / o.speed;
      if (o.weight && !o.route.toFeet) {
        const predicted = meet(q, o.route.point, eta);
        eta = dist(origin, predicted) / o.speed;
        if (o.highTarget) eta = Math.max(eta, Math.sqrt(8 * 3.1 / 9.81));
      }
      return meet(q, o.route.point, o.route.toFeet ? Math.min(0.5, eta * 0.48) : eta);
    }
    function received(m, p, f) {
      const signal = f?.decision?.route;
      if (!signal || f.kind !== 'pass' || p.id !== f.to || p.s !== m.players[f.from].s) return;
      m.runStats.received++;
      if (signal.link) m.runStats[signal.link + 'Complete']++;
      note(m, p, 'Received', signal.kind + ' · pass from ' + m.players[f.from].last);
    }
    return {
      stats,
      note,
      clear,
      lineAt,
      plan,
      move,
      read,
      choices,
      picked,
      revised,
      release,
      received,
      meet,
      interceptMargin,
    };
  }
  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchRuns = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
