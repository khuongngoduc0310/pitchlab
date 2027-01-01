/* PitchLab · reading a delivery and preparing a finish. Distances are in metres. */
(function (root) {
  'use strict';
  function create({ clamp, local, world, dist, lead, jumpHeight, heightAt, inArea, shotView, STEP }) {
    // Estimate distance along the run after reacting, turning and accelerating.
    // This is only a plan. Contact still uses actual positions and height.
    function margin(p, at, age, hands) {
      const gap = dist(p, at);
      const along = ((at.x - p.x) * p.vx + (at.y - p.y) * p.vy) / Math.max(0.01, gap);
      const response = 0.08 + (20 - p.anticipation) * 0.009 + (hands ? (20 - p.reflexes) * 0.006 : 0);
      const run = Math.max(0, age - response);
      const top = (4.25 + p.pace * 0.23) * (0.66 + 0.34 * p.energy);
      const accel = 2.9 + 0.21 * p.acceleration;
      const accelerate = clamp((top - along) / accel, 0, run);
      const progress = along * accelerate + 0.5 * accel * accelerate ** 2 + top * (run - accelerate);
      return Math.max(0, progress) + (hands ? 1.45 : 1.14) - gap;
    }
    function falling(f) {
      const drop = [];
      let last = heightAt(f, (Math.ceil((f.duration * 0.5) / STEP) - 1) * STEP, true);
      for (let i = Math.ceil((f.duration * 0.5) / STEP); i * STEP <= f.duration + 0.14; i++) {
        const age = i * STEP,
          z = heightAt(f, age, true);
        if (z < 1.34 && z < last) break;
        if (z <= last && z <= 3.1) {
          const u = age / f.duration;
          const x = f.startX + (f.x - f.startX) * u,
            y = f.startY + (f.y - f.startY) * u;
          if (x <= 0 || x >= 105 || y <= 0 || y >= 68) break;
          drop.push({ x, y, z, age });
        }
        last = z;
      }
      return drop;
    }
    function keeperCall(m, k, drop, arrival) {
      const role = m.role(k, false);
      const here = local(k.s, arrival);
      const cover = world(k.s, clamp(here.x * 0.21, 1.2, 3.8), 34 + clamp((here.y - 34) * 0.28, -2.9, 2.9));
      const stay = (reason) => ({ id: k.id, action: 'Stay', role, at: cover, reason });
      if (k.recoverUntil > m.t || !inArea(k.s, k)) return stay('Recover into the goalmouth.');
      const depth = role === 'Line keeper' ? 5.7 : role === 'Sweeper keeper' ? 10.5 : 8.6;
      // A route to the eventual landing spot can still be too late. Check
      // the earliest height at which a runner could cut the delivery out.
      const first = drop.find((q) =>
        m.onField[1 - k.s].some(
          (p) =>
            p.n !== 1 &&
            p.recoverUntil <= m.t &&
            q.z <= jumpHeight(p, q.age) &&
            margin(p, q, q.age, false) >= 0,
        ),
      );
      let best = null;
      for (const at of drop) {
        if (first && (at.age > first.age + 0.01 || (at.age >= first.age - 0.04 && dist(k, at) > 4))) break;
        const gap = dist(k, at);
        if (!inArea(k.s, at) || at.z > 2.18 + k.reach * 0.042 || local(k.s, at).x > depth || gap > depth)
          continue;
        const spare = margin(k, at, at.age, true);
        if (spare < 0.24) continue;
        let traffic = 0;
        for (const p of m.active) {
          if (p === k) continue;
          const t = clamp(
            ((p.x - k.x) * (at.x - k.x) + (p.y - k.y) * (at.y - k.y)) / Math.max(0.1, gap * gap),
            0,
            1,
          );
          if (t < 0.08) continue;
          const d = Math.hypot(p.x - k.x - (at.x - k.x) * t, p.y - k.y - (at.y - k.y) * t);
          if (d < 1.8) traffic += (p.s === k.s ? 0.58 : 1) * (1 - d / 1.8);
        }
        const score =
          Math.min(1, spare * 0.6) +
          (k.bravery + k.anticipation - 25) * 0.045 +
          (role === 'Sweeper keeper' ? 0.3 : role === 'Line keeper' ? -0.35 : 0) -
          traffic * 0.63 -
          gap * 0.058 +
          0.43;
        if (!best || score > best.score + 0.14) best = { at, score, traffic, gap, spare };
      }
      if (!best)
        return stay(
          first
            ? 'A runner can meet the cross before a safe claim. Set for the finish.'
            : 'The dropping ball is beyond a safe run. Set for the finish.',
        );
      if (best.score < 0) return stay('The route is crowded. Let the defender challenge.');
      const risk =
        best.traffic * 0.53 +
        Math.max(0, 0.8 - best.spare) * 0.6 +
        Math.max(0, best.at.z - 2.3) * 0.58 +
        (first && first.age - best.at.age <= 0.11 ? 0.18 : 0);
      const punch = risk > 0.5 + (k.handling - 13) * 0.048;
      return {
        id: k.id,
        role,
        action: punch ? 'Punch' : 'Catch',
        at: best.at,
        traffic: best.traffic,
        reason: punch
          ? 'A clean catch is uncertain at this height. Punch away from goal.'
          : 'There is time and a clear route to gather the cross.',
      };
    }
    function defend(m, f, arrival) {
      const s = 1 - m.side;
      const field = m.onField[s];
      const z = local(s, arrival);
      const danger = z.x < 23 && Math.abs(z.y - 34) < 22;
      const drop = falling(f);
      const keeper = danger ? keeperCall(m, field[0], drop, arrival) : null;
      const receiver = m.players[f.to];
      const meeting =
        danger &&
        drop.find((q) => q.z <= jumpHeight(receiver, q.age) && margin(receiver, q, q.age, false) >= 0);
      const coming = keeper && keeper.action !== 'Stay';
      const candidates = [];
      for (const p of field) {
        if (p.n === 1 || p.recoverUntil > m.t) continue;
        const gap = dist(p, arrival);
        if (gap > 3 + f.duration * (4.25 + p.pace * 0.23)) continue;
        const at = danger && drop.find((q) => q.z <= jumpHeight(p, q.age) && margin(p, q, q.age, false) >= 0);
        if (!at && gap > 2 + f.duration * (4 + p.pace * 0.15)) continue;
        const cost =
          gap -
          0.08 * p.anticipation -
          0.08 * p.jumpingReach -
          (p.assignment?.mate === f.to ? 1 : 0) +
          (at ? (at.age - f.duration) * 7 : 5) -
          0.1 * p.marking;
        candidates.push({ p, cost, at: at || arrival });
      }
      candidates.sort((a, b) => a.cost - b.cost || a.p.id - b.p.id);
      const lead = candidates[0];
      // A single challenger takes the path of the ball. The next player
      // protects the goal side, leaving a clear route for a keeper who calls.
      const coverSpot = world(s, clamp(z.x - 3.1, 1.1, 17), 34 + clamp((z.y - 34) * 0.48, -5, 5));
      const screen = world(s, Math.min(20, z.x + 1.2), z.y + (z.y < 34 ? -1 : 1) * 1.25);
      const cover = danger
        ? field
            .slice(1)
            .filter((p) => p !== lead?.p && p.recoverUntil <= m.t && dist(p, coverSpot) < 11)
            .sort(
              (a, b) => dist(a, coverSpot) - dist(b, coverSpot) - 0.11 * (a.positioning - b.positioning),
            )[0]
        : null;
      return {
        marker: lead?.p.id ?? null,
        intercept: coming ? screen : lead?.at || arrival,
        meeting: meeting || arrival,
        keeper,
        cover: cover?.id ?? null,
        coverSpot,
      };
    }
    function clearance(m, p, ball, angle, contested) {
      // Direct a controllable clearance toward an unmarked teammate on
      // the same side of the box. Under pressure, get it away first.
      const forward = p.s ? -1 : 1;
      let target = angle,
        best = 0;
      for (const q of m.onField[p.s]) {
        if (q.n === 1 || q === p || (q.x - ball.x) * forward < 3) continue;
        const gap = dist(q, ball);
        if (gap > 11 || (q.y - ball.y) * Math.sign(angle) < 0.5) continue;
        const lane = Math.atan2(q.y - ball.y, (q.x - ball.x) * forward);
        if (Math.abs(lane) > 1.1) continue;
        const room = Math.min(7, ...m.onField[1 - p.s].map((d) => dist(d, q)));
        const merit = room - 3 - 0.35 * Math.abs(gap - 6);
        if (merit > best) {
          best = merit;
          target = lane;
        }
      }
      return angle + (target - angle) * clamp((p.heading + p.composure) / 36 - (contested ? 0.32 : 0), 0, 1);
    }
    function contact(p, ball, flight, won, opponent) {
      const vx = (flight.x - flight.startX) / flight.duration,
        vy = (flight.y - flight.startY) / flight.duration;
      const speed = Math.hypot(vx, vy);
      const gx = (p.s ? 0 : 105) - ball.x,
        gy = 34 - ball.y;
      const redirect =
        (1 - clamp((vx * gx + vy * gy) / Math.max(0.01, speed * Math.hypot(gx, gy)), -1, 1)) / 2;
      const stretch = clamp((ball.z - won.reach + 0.36) / 0.36, 0, 1);
      const pressure = opponent ? clamp(1.24 - opponent.gap * 0.47, 0, 1) : 0;
      const quality = clamp(
        0.93 +
          0.022 * (p.heading - 13) +
          0.012 * (p.balance - 13) -
          0.23 * stretch -
          0.16 * won.gap -
          0.19 * pressure -
          0.19 * redirect -
          0.15 * (1 - p.energy),
        0.08,
        0.98,
      );
      return {
        quality,
        pressure,
        redirect,
        speed,
        stretch,
        gap: won.gap,
        challenger: opponent?.p.id ?? null,
      };
    }
    // Unlike a foot shot, a header starts at the actual contact height and
    // returns some of the ball's pace. Reaching across it makes direction harder.
    function header(p, c, view, error) {
      const speed = clamp(
        6.4 + 0.22 * p.heading + 0.26 * c.speed + 4.65 * c.quality - 1.6 * c.redirect + error() * 1.6,
        8,
        21,
      );
      const width =
        1.44 +
        0.195 * view.range +
        2.65 * (1 - c.quality) +
        0.34 * (c.stretch - c.quality) +
        0.07 * (20 - p.heading);
      return {
        speed,
        offset: view.aim * (0.5 + 0.47 * c.quality) + width * error() * 1.25,
        endZ: clamp(
          1.77 -
            0.99 * c.quality +
            0.42 * c.stretch +
            error() * (1.48 + 0.09 * view.range + 1.3 * (1 - c.quality)),
          0.04,
          6.5,
        ),
      };
    }
    // Forecast the next fraction of a second using only current movement.
    // A better pass must already be among the player's playable options.
    function weigh(m, p, options) {
      const shot = options.find((o) => o.type === 'shot' && !o.restart);
      if (!shot) return;
      const { visible, xG, pressure, angle, outside } = shot.view;
      const blockers = m.onField[1 - p.s].map((d) => lead(d, 0.22 + shot.body.delay));
      const closing = Math.max(0, visible - shotView(p, blockers, m.ball).visible);
      const rush = clamp(pressure * (1.2 - 0.026 * p.composure) + 0.6 * shot.body.strain, 0, 1);
      // A possible first-time finish shortens the time a blocker has to close.
      // Estimate it here, then draw only if this player chooses to shoot.
      const immediate = firstTimeChance(p, shot, m.t);
      const closingRisk = closing * (1 - immediate);
      const own = xG * (1 - 0.48 * closingRisk) * (1 - 0.22 * rush);
      let next = null,
        value = 0;
      for (const o of options) {
        if (o.type !== 'pass' || !o.shootingChance || o.chance < 0.42) continue;
        const mate = m.players[o.to];
        const air = o.highTarget || (o.crossing && o.loft !== 'Low');
        const quality =
          o.shootingChance *
          o.chance *
          (0.52 + 0.014 * (mate.finishing + mate.firstTouch)) *
          (air ? 0.66 : 1);
        if (quality > value) {
          value = quality;
          next = o;
        }
      }
      const edge = clamp((value - own - 0.02) / 0.12, 0, 1);
      const screen = clamp((0.66 - visible) / 0.6, 0, 1);
      const acute = outside ? 0 : clamp((0.42 - angle) / 0.34, 0, 1);
      const read = (p.vision + p.decisions + p.composure) / 60;
      const smothered = clamp((pressure - 0.63) / 0.34, 0, 1);
      const penalty =
        (0.6 + 0.52 * read) *
        (9 * screen + 11 * closingRisk + 4.8 * rush + 6 * acute + 6 * edge + 4 * smothered);
      shot.score -= penalty * (outside ? 0.68 : 1);
      shot.read = { closing, rush, edge, alternative: next?.to ?? null, value };
      if (edge > 0) {
        next.score += edge * (5 + 9 * read);
        next.why += ' The receiver has a clearer shooting chance after allowing for the pass risk.';
        shot.why += ' ' + m.players[next.to].last + ' has a better opening.';
      } else if (closing > 0.2) shot.why += ' A defender is closing the shooting lane.';
      else if (acute > 0.4) shot.why += ' A tight angle favours recycling the ball.';
      else if (rush > 0.59) shot.why += ' A rushed setup limits placement.';
    }
    // Evaluate the strike without drawing randomness or consulting xG. The
    // chosen lane is in pitch coordinates, independent of attacking direction.
    function strike(p, body, view, keeper, pressure, firstTime = false) {
      const turn = body.angle;
      const speed = Math.hypot(p.vx, p.vy);
      const running = clamp((speed - 1.5) / 6.5, 0, 1.2);
      const weak = !!body.weak;
      const footCost = weak ? (21 - p.weakFoot) / 20 : 0;
      const incoming = firstTime ? p.lastControl : null;
      const rush = firstTime
        ? 0.065 + 0.12 * (incoming?.difficulty ?? 0.5) + Math.max(0, (incoming?.pace ?? 0) - 14) * 0.006
        : 0;
      const skill = (0.45 * p.finishing + 0.3 * p.technique + 0.15 * p.composure + 0.1 * p.balance) / 20;
      const quality = clamp(
        0.56 +
          0.48 * skill -
          running * (0.3 - 0.011 * p.balance) -
          (0.16 * turn) / 180 -
          0.09 * body.strain -
          0.21 * footCost -
          pressure * (0.3 - 0.008 * p.composure) -
          0.12 * (1 - p.energy) -
          rush,
        0.12,
        0.99,
      );
      const advance = local(keeper.s, keeper).x;
      const tight = clamp((0.48 - view.angle) / 0.36, 0, 1);
      const lift =
        0.11 * (p.technique - 14) +
        1.8 * (quality - 0.72) +
        0.37 * (advance - 3.5) +
        0.013 * (view.range - 14) -
        0.55 * tight -
        0.55 * pressure +
        0.5 * (1 - view.visible);
      const driven = lift < -0.17;
      const style = driven ? 'Driven' : 'Lifted';
      // Further out, commit more power if the plant and body shape allow it.
      const windup = clamp((view.range - 15) / 6, 0, 1) * quality * (firstTime ? 0.5 : 1);
      // Short finishes need less backswing, especially when the keeper
      // or a marker is closing. Blend continuously into a full strike.
      const short = clamp((16 - view.range) / 8, 0, 1);
      const pace =
        (driven ? 28.2 : 26.65) * (0.67 + quality * 0.33) +
        windup * 3.25 -
        short * (2.4 + 1.2 * pressure);
      const spread =
        (1.82 + 0.178 * view.range + 1.06 * (1 - view.visible) + 0.42 * tight) *
        (1.02 + 1.55 * (1 - quality));
      // Leave more margin inside the post when balance or sight is poor.
      const aim = 34 + view.aim * (0.65 + 0.29 * quality);
      // A controlled lift uses less vertical variation than a rushed toe under
      // the ball. Keep height error independent of the lateral sample.
      const verticalSpread = spread * (driven ? 0.31 : 0.57 - 0.25 * quality);
      return { style, quality, turn, weak, speed, pace, spread, verticalSpread, aim };
    }
    function firstTimeChance(p, o, now) {
      const c = p.lastControl;
      if (
        !c?.canRedirect ||
        c.t !== now ||
        c.context !== 'ground' ||
        c.outcome !== 'clean' ||
        o.type !== 'shot' ||
        o.restart ||
        !o.body ||
        o.body.angle > 76 ||
        o.body.strain > 0.66 ||
        o.view.visible < 0.32 ||
        o.view.range > 21 ||
        c.pace > 25
      )
        return 0;
      const skill = (p.firstTouch + p.technique + p.finishing + p.composure) / 4;
      return clamp(
        0.28 +
          (skill - 12) * 0.054 +
          (o.view.range < 11 ? 0.17 : 0) -
          o.body.angle * 0.0025 -
          c.difficulty * 0.19 -
          0.12 * c.pressure,
        0,
        0.82,
      );
    }
    function shotPace(p, body, pressure, driven, roll) {
      const clean = (driven ? 24 : 20) + 8 * roll;
      if (!body) return clean;
      // A rushed plant or a turn across the weaker foot costs ball speed.
      const rush = pressure * (1.25 - 0.032 * p.composure);
      const balance = clamp(1 - 0.12 * rush - 0.09 * body.strain - 0.08 * (1 - p.energy), 0.72, 1);
      return clean * balance;
    }
    return {
      defend,
      keeperCall,
      falling,
      margin,
      clearance,
      contact,
      header,
      weigh,
      shotPace,
      strike,
      firstTimeChance,
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { create };
  else root.PitchFinishing = { create };
})(globalThis);
