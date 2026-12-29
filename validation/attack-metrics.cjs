// Additional measurements for v1.4. Observe the same physical criteria in both builds.
'use strict';
function monitor(m, { local, dist }) {
  const last = new Float64Array(22).fill(-10);
  let whistle;
  const v = {
    offsides: 0,
    bursts: 0,
    wideSamples: 0,
    occupied: 0,
    duplicates: 0,
    twoZones: 0,
    through: 0,
    completed: 0,
    intoBox: 0,
    advanced: 0,
    forwards: 0,
    forwardHigh: 0,
    forwardBox: 0,
  };
  function sample() {
    if (m.stop && m.stop !== whistle && m.stop.name === 'Offside') v.offsides++;
    whistle = m.stop;
    if (
      m.ticks % 15 ||
      m.ended ||
      m.stop ||
      m.restartKick ||
      m.ball.flight?.kind === 'loose' ||
      m.ball.flight?.kind === 'shot'
    )
      return;
    const s = m.side,
      b = local(s, m.ball);
    const wide = b.x > 72 && Math.abs(b.y - 34) > 14 && !m.ball.flight?.air;
    const inside = [];
    for (const p of m.onField[s]) {
      if (p.n === 1 || p === m.owner) continue;
      if (p.plan?.type === 'run' && (s ? -1 : 1) * p.vx > 1) {
        if (m.t - last[p.id] > 1.01) v.bursts++;
        last[p.id] = m.t;
      }
      if (!wide) continue;
      const a = local(s, p);
      if (a.x >= 88.5 && Math.abs(a.y - 34) <= 20.16) inside.push(a);
    }
    if (wide) {
      v.wideSamples++;
      v.occupied += inside.length;
      if (inside.some((a, i) => inside.some((q, j) => j < i && dist(a, q) < 4))) v.duplicates++;
      if (new Set(inside.map((p) => (p.y < 31 ? -1 : p.y > 37 ? 1 : 0))).size >= 2) v.twoZones++;
    }
  }
  function finish() {
    for (const p of m.analytics.passes) {
      const complete = p.outcome === 'Complete';
      if (p.type === 'Through ball') {
        v.through++;
        if (complete) v.completed++;
      }
      if (!complete || p.receiver == null || !p.endpoint) continue;
      const end = local(p.side, p.endpoint),
        forward = m.slot(m.players[p.receiver], true).pos === 'ST';
      const box = end.x >= 88.5 && Math.abs(end.y - 34) <= 20.16;
      if (end.x >= 70) v.advanced++;
      if (box) v.intoBox++;
      if (forward) {
        v.forwards++;
        if (end.x >= 70) v.forwardHigh++;
        if (box) v.forwardBox++;
      }
    }
    return { ...v, ...(m.attackingStage && m.runStats) };
  }
  return { sample, finish };
}
function summary(rows) {
  const sum = (k) => rows.reduce((n, row) => n + (row.attack[k] || 0), 0);
  const round = (v) => Number(v.toFixed(3));
  return {
    perMatch: Object.fromEntries(Object.keys(rows[0].attack).map((k) => [k, round(sum(k) / rows.length)])),
    xGPerShot: round(
      rows.reduce((n, r) => n + r.xG, 0) /
        Math.max(
          1,
          rows.reduce((n, r) => n + r.shots, 0),
        ),
    ),
    boxOccupants: round(sum('occupied') / Math.max(1, sum('wideSamples'))),
    duplicatePct: round((100 * sum('duplicates')) / Math.max(1, sum('wideSamples'))),
    twoZonesPct: round((100 * sum('twoZones')) / Math.max(1, sum('wideSamples'))),
  };
}
module.exports = { monitor, summary };
