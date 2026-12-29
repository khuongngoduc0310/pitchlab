/* PitchLab • Off-ball relationships. Work in attacking coordinates for both sides.
   A reservation belongs to a role for one shape update. It never moves a player. */
(function (root) {
  'use strict';

  const lanes = ['Left wing', 'Left half-space', 'Centre', 'Right half-space', 'Right wing'];
  const lane = (y) => Math.min(4, Math.max(0, Math.floor((y * 5) / 68)));
  const wideBack = (g) => g === 'FB' || g === 'WB';
  const midfield = (g) => g === 'DM' || g === 'CM' || g === 'AM';
  const box = (a) => (a.x > 88.5 || a.x < 16.5) && Math.abs(a.y - 34) < 20.16;
  const bands = {
    centreBacks: [12, 20],
    pivot: [8, 15],
    midfield: [8, 14],
    flank: [10, 18],
    link: [8, 15],
    other: [7.6, Infinity],
  };
  function band(a, b) {
    const g = a.group,
      h = b.group;
    if (g === 'CB' && h === 'CB') return bands.centreBacks;
    if ((g === 'CB' && h === 'DM') || (h === 'CB' && g === 'DM')) return bands.pivot;
    if (midfield(g) && midfield(h)) return bands.midfield;
    if ((g === 'AM' && h === 'ST') || (h === 'AM' && g === 'ST')) return bands.link;
    if (a.flank * b.flank > 0 && ((wideBack(g) && h === 'W') || (wideBack(h) && g === 'W')))
      return bands.flank;
    return bands.other;
  }
  function settled(m) {
    const f = m.ball.flight;
    return (
      !m.stop &&
      !m.restartKick &&
      !m.ended &&
      m.t - m.gainedAt >= 2.2 &&
      (!f || (f.kind === 'pass' && !f.air && !f.restartEntry))
    );
  }
  // Committed duties take precedence. The tie break must not depend on iteration order.
  function priority(e) {
    if (e.fixed) return 0;
    if (e.group === 'CB') return 1;
    if (e.group === 'DM' && (!e.ip || e.ip.hold)) return 2;
    if (e.group === 'ST') return 3;
    if (e.group === 'W' || e.ip?.special === 'invert') return 4;
    if (wideBack(e.group)) return 5;
    if (e.group === 'DM') return 6;
    return e.group === 'CM' ? 7 : 8;
  }
  const order = (a, b) => a.rank - b.rank || a.p.n - b.p.n;
  const offsets = [
    [0, 0],
    [0, 4],
    [0, -4],
    [0, 7],
    [0, -7],
    [-4, 0],
    [-4, 5],
    [-4, -5],
    [4, 0],
    [4, 5],
    [4, -5],
  ];
  function create({ clamp, local, world, dist, passWindow, group }) {
    function entry(p, z, base, group, fixed, ip, job) {
      const dir = p.s ? -1 : 1,
        here = local(p.s, p);
      const lead = { x: here.x + dir * p.vx * 0.55, y: here.y + dir * p.vy * 0.55 };
      const e = { p, z, base, group, fixed, ip, job, here, lead, flank: Math.sign(z.y), point: base };
      e.rank = priority(e);
      return e;
    }
    // Preserve what the role has been asked to do. Change the passing angle or
    // stagger the depth without exchanging duties or releasing a covering player.
    function permitted(e, c, dx, dy, attacking) {
      const { ip, group: g, flank: f, job } = e;
      if (c.y < 3 || c.y > 65 || c.x < 3 || box(c)) return false;
      if ((g === 'CB' || (!attacking && e.z.d === 0)) && dx) return false;
      if (f && (g === 'W' || wideBack(g) || g === 'CB') && f * (c.y - 34) < 2) return false;
      // Do not trade central protection for a clear pass. A covering player
      // who is already wide may come inside but cannot be drawn further out.
      const central =
        g === 'CB' ||
        (g === 'DM' && job.intent !== 'run') ||
        (attacking && ip.special === 'invert' && Math.abs(e.base.y - 34) <= 14);
      if (central && Math.abs(c.y - 34) > Math.max(12, Math.abs(e.base.y - 34))) return false;
      if (!attacking) {
        if (Math.abs(dy) > 5 && e.z.d === 0) return false;
        if (
          e.p.defendingSetup.discipline === 'Protect centre' &&
          Math.abs(c.y - 34) > Math.abs(e.base.y - 34) + 3
        )
          return false;
        return dx === 0 || (e.z.d > 0.15 && dx < 0);
      }
      if ((ip.hold || job.intent === 'run' || ip.special === 'high') && dx) return false;
      if ((ip.short || wideBack(g) || g === 'DM' || job.intent === 'stay') && dx > 0) return false;
      if (ip.source.width === 'Player' && dy) return false;
      if (ip.special === 'invert' && Math.abs(c.y - 34) > Math.max(16, Math.abs(e.base.y - 34))) return false;
      if (ip.special === 'halfSpace' && f && (c.y - 34) * f < 5) return false;
      if (job.lane === 1 && f * (c.y - 34) > 19) return false;
      if (
        (job.lane === -1 || ip.v.width === 'Stay wider') &&
        f &&
        (g === 'W' || wideBack(g)) &&
        f * (c.y - 34) < Math.min(21, f * (e.base.y - 34))
      )
        return false;
      return true;
    }

    function projected(e, c) {
      // Limit the prediction to a few strides. A distant target should not
      // reserve the whole path, especially during an overlap.
      const t = Math.min(1, 3.6 / (dist(e.lead, c) || 1));
      return { x: e.lead.x + (c.x - e.lead.x) * t, y: e.lead.y + (c.y - e.lead.y) * t };
    }
    function links(e, taken, b, attacking, scale) {
      const nearby = [];
      const next = projected(e, e.base);
      for (const q of taken) {
        const d = dist(e.base, q.point);
        if (d > 29 && dist(e.base, q.lead) > 14 && dist(next, q.next) > 8) continue;
        const [lo, hi] = band(e, q);
        const min = attacking ? lo * scale : (e.group === 'CB' && q.group === 'CB' ? 9 : 8.4) * scale;
        // Only close a large gap to a natural neighbour. Opposite flanks, deep
        // support and runs that intentionally stretch a line should stay apart.
        const max =
          attacking &&
          d < hi + 6 &&
          q.job.intent !== 'run' &&
          e.job.intent !== 'run' &&
          !q.fixed &&
          !e.ip.hold &&
          (e.flank * q.flank >= 0 || (e.group === 'CB' && q.group === 'CB'))
            ? hi * scale
            : Infinity;
        const shadow =
          attacking &&
          dist(e.base, b) < 25 &&
          dist(q.point, b) > 5 &&
          dist(q.point, b) < dist(e.base, b) - 2 &&
          sameAngle(b, e.base, q.point);
        const crossing = dist(next, q.next) < 6.4 && dist(e.here, q.here) < 16;
        nearby.push({ q, min, max, need: Math.max(min - d, d - max, crossing ? 1 : 0, shadow ? 1 : 0) });
      }
      return nearby;
    }
    // Are both options hidden behind one another from the ball carrier's view?
    function sameAngle(b, c, q) {
      const x = c.x - b.x,
        y = c.y - b.y,
        u = q.x - b.x,
        v = q.y - b.y;
      const dot = x * u + y * v;
      return dot > 0 && Math.abs(x * v - y * u) < 0.25 * dot;
    }
    function score(e, c, near, b, m, attacking, dx, dy, previous) {
      const p = e.p,
        g = e.group;
      const awareness =
        (p.teamwork + p.anticipation + p.decisions + (attacking ? p.offTheBall : p.positioning)) / 60;
      const next = projected(e, c);
      let penalty = 0;
      for (const { q, min, max } of near) {
        const gap = dist(c, q.point);
        penalty += Math.max(0, min - gap) ** 2 + 0.19 * Math.max(0, gap - max) ** 2;
        penalty += 0.65 * Math.max(0, 6.5 - dist(next, q.next)) ** 2;
        if (attacking && gap < 18 && lane(c.y) === lane(q.point.y) && Math.abs(c.x - q.point.x) < 6)
          penalty += 2;
        if (attacking && gap < 24 && dist(q.point, b) > 5 && dist(c, b) < 25 && sameAngle(b, c, q.point))
          penalty += 4;
      }
      let value = -penalty * awareness - 0.13 * (dx * dx + dy * dy) - 0.22 * dist(c, e.here);
      if (previous && previous.attacking === attacking && previous.peer != null)
        value -= 0.36 * Math.min(8, dist(c, previous.point));
      if (!attacking) return value - 0.18 * Math.abs(dx) - (e.z.d === 0 ? 0.25 * Math.abs(dy) : 0);
      const dest = world(p.s, c.x, c.y),
        rivals = m.onField[1 - p.s];
      let space = 7;
      for (const r of rivals) space = Math.min(space, dist(dest, r));
      value += space * p.offTheBall * 0.042;
      if (dist(b, c) < 28 && dist(b, c) > 5) {
        const margin = passWindow(m.ball, dest, rivals, 18);
        value += (clamp(margin, -0.4, 0.4) * (e.ip.special === 'maker' ? 11 : 7) * p.decisions) / 15;
      }
      // Prefer a passing triangle to simply extending the same line.
      if (g === 'AM' || g === 'CM' || g === 'DM') {
        if (dx < 0 && (e.ip.short || g === 'AM')) value += 1.2;
        if (e.ip.special === 'halfSpace') value -= 0.36 * Math.abs(15 - e.flank * (c.y - 34));
        if (e.ip.special === 'late' && e.job.intent !== 'run' && dx > 0) value -= 3;
      }
      if (g === 'W' || wideBack(g)) {
        if (e.ip.special === 'inside' && lane(c.y) === 2) value -= 1.6;
        if (e.ip.special === 'cut' || e.ip.v.width === 'Stay wider') value += 0.38 * dy * e.flank;
      }
      return value;
    }

    function resolve(m, s, b, list, attacking, limit) {
      const taken = [];
      const width = attacking ? m.teams[s].width : m.teams[s].defWidth;
      const scale = clamp(1 + (width - 50) * 0.0025, 0.88, 1.12) * (attacking && b.x > 78 ? 0.9 : 1);
      for (const e of list.sort(order)) {
        const { p, base } = e;
        let conflict = null;
        if (!e.fixed) {
          const near = links(e, taken, b, attacking, scale);
          for (const link of near) if (link.need > (conflict?.need ?? 0.4)) conflict = link;
          if (conflict) {
            let best = -Infinity;
            for (const [dx, dy] of offsets) {
              const c = { x: base.x + dx, y: base.y + dy };
              if ((dx || dy) && (c.x > limit || dist(c, b) < 5 || !permitted(e, c, dx, dy, attacking)))
                continue;
              const value = score(e, c, near, b, m, attacking, dx, dy, p.spacing);
              if (value > best) {
                best = value;
                e.point = c;
              }
            }
          }
        }
        const moved = dist(e.point, base) > 0.1;
        const peer = moved ? conflict.q.p : null;
        const why = !peer
          ? ''
          : !attacking
            ? 'Cover the space beside ' + peer.last + '.'
            : e.point.x < base.x
              ? 'Drop a few metres to open a different angle from ' + peer.last + '.'
              : e.point.x > base.x
                ? 'Step forward to give ' + peer.last + ' room.'
                : 'Move across to give ' + peer.last + ' a separate passing lane.';
        p.spacing = {
          attacking,
          point: e.point,
          base,
          peer: peer?.id ?? null,
          why,
          rank: e.rank,
          lane: lane(e.point.y),
          target: world(s, e.point.x, e.point.y),
        };
        if (moved) {
          if (attacking) {
            e.job.x = e.point.x;
            e.job.y = e.point.y;
          } else {
            e.job.target = p.spacing.target;
          }
        }
        e.next = projected(e, e.point);
        taken.push(e);
      }
    }
    function attack(m, s, b, entries, limit, state) {
      const enabled = settled(m) && state !== 'Secure possession' && state !== 'Counterattack';
      const list = [],
        edge = Math.min(100, limit - 0.75);
      for (const e of entries) {
        const { p, z, ip } = e;
        if (!enabled || ip.keeper) {
          p.spacing = null;
          continue;
        }
        const receiving = m.ball.flight?.to === p.id;
        const base =
          p === m.owner
            ? e.here
            : receiving
              ? local(s, m.ball.flight)
              : { x: clamp(e.x, 2, edge), y: clamp(e.y, 3, 65) };
        const fixed =
          p === m.owner ||
          receiving ||
          e.route ||
          e.station ||
          e.drop ||
          e.exchange ||
          e.breakout ||
          e.outlet ||
          ip.special === 'tuck' ||
          ip.special === 'split' ||
          ip.special === 'hold' ||
          ip.source.runs === 'Player' ||
          (e.partner != null && (e.intent === 'run' || ip.special === 'false9')) ||
          box(base) ||
          dist(base, b) < 6 ||
          dist(e.here, b) < 6;
        list.push(entry(p, z, base, ip.group, !!fixed, ip, e));
      }
      if (enabled) resolve(m, s, b, list, true, edge);
    }
    function defend(m, s, b, squad, map, block) {
      const enabled = settled(m) && !block.counter && !block.regroup && b.x >= 20;
      const list = [];
      for (const p of squad) {
        const job = map.get(p.id);
        if (!enabled || !job?.target) {
          p.spacing = null;
          continue;
        }
        const z = m.slot(p, false),
          base = local(s, job.target);
        const fixed =
          job.task !== 'shape' ||
          job.screenPivot != null ||
          job.outlet ||
          p.commit ||
          p.recoverUntil > m.t ||
          p.beatenUntil > m.t ||
          dist(base, b) < 7 ||
          dist(p, m.ball) < 6 ||
          box(base);
        list.push(entry(p, z, base, group(z.pos), !!fixed, null, job));
      }
      if (enabled) resolve(m, s, b, list, false, 95);
    }
    // A free offer or speculative run can undo the team's work. Test against the
    // frozen reservations, never another player's freshly sampled decision.
    function cost(m, p, dest) {
      const a = p.spacing;
      if (!a?.attacking || !settled(m) || box(dest) || dist(dest, m.ball) < 6 || dist(p, m.ball) < 6)
        return 0;
      let penalty = 0;
      for (const q of m.onField[p.s]) {
        if (q === p || !q.spacing?.attacking || q === m.owner) continue;
        const d = dist(dest, q.spacing.target);
        penalty = Math.max(penalty, Math.max(0, 7.5 - d) * (q.spacing.rank <= a.rank ? 3.5 : 2));
      }
      return penalty;
    }
    return { lanes, lane, band, settled, attack, defend, cost };
  }
  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchSpacing = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
