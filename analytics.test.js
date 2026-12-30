'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Match, Analytics: A, STEP } = require('./engine.js');

const close = (actual, expected, eps = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < eps, actual + ' differs from ' + expected);
const sum = (xs) => xs.reduce((acc, n) => acc + n, 0);
const query = { side: 0, view: 'pass' };

test('heatmap counts spells, receptions and final-third receptions at control time in each direction', () => {
  for (const side of [0, 1]) {
    const id = 11 * side + 8;
    const rec = new A.Recorder();
    const touch = (t, x, pass) => ({ t, x: side ? 105 - x : x, y: 34, id, pass });
    rec.touches.push(touch(1, 40, 0), touch(2, 70, 1), touch(3, 90, null), touch(4, 94, 2));
    const query = { side, player: id, start: 1, end: 4 };
    const h = A.heat(rec, query);
    assert.deepEqual([h.touches, h.receptions, h.finalThirdReceptions, h.box], [3, 2, 1, 1]);
    const r = A.heat(rec, { ...query, mode: 'receive' });
    assert.equal(r.weight, h.receptions);
    assert.equal(r.thirds[2], h.finalThirdReceptions);
    assert.equal(r.box, 0);
    assert.equal(A.heat(rec, { ...query, mode: 'out' }).receptions, 0);
  }
});
function kick() {
  const m = new Match();
  const passer = m.owner;
  assert.equal(passer.plan.type, 'pass');
  m.launch(passer);
  const f = m.ball.flight;
  return { m, rec: m.analytics, f, passer, pass: m.analytics.pending };
}

test('The outlet filter tracks a prepared pass through release and reception without losing its type', () => {
  const m = new Match({ scenario: 'outlet', seed: 2071 });
  const q = { side: 1, view: 'pass', tag: 'outlet' };
  // Wait for the pass itself so a change of control time cannot skip flight.
  while (m.t < 10 && !m.analytics.pending?.outlet) m.step();
  const active = A.passes(m, q);
  assert.equal(active.length, 1);
  assert.equal(active[0].outcome, 'In flight');
  assert.equal(A.passes(m, { ...q, view: 'receive' }).length, 0);
  m.advance(4);
  const arrivals = A.passes(m, { ...q, view: 'receive', player: 17, delivery: 'Pass' });
  assert.equal(arrivals.length, 1);
  assert.equal(arrivals[0].id, active[0].id);
  assert.equal(arrivals[0].receiver, 17);
  assert.equal(A.passes(m, { ...q, side: 0 }).length, 0);
  assert.equal(A.passes(m, { ...q, delivery: 'Headed layoff' }).length, 0);
});

test('A full 90 with and without analytics matches the saved v1.6 seed 2071 replay', () => {
  // The v1.1 sample is retained for historical comparisons. All live fixtures
  // now use the same movement physics, including this lab match.
  const saved = require('./validation/lab-v16-control-seed2071.json');
  const exits = [[], []];
  function play(analytics) {
    const m = new Match({ fixture: 'lab', minutes: 90, seed: saved.seed, analytics });
    // The new replay includes a sending-off. Use the recorder-free match
    // clock to measure exactly how many player-seconds each side lost.
    if (!analytics) {
      const dismiss = m.dismiss;
      m.dismiss = function (p) {
        const active = !p.sentOff;
        dismiss.call(this, p);
        if (active && p.sentOff) exits[p.s].push(this.stats.map((s) => s.possession));
      };
    }
    while (!m.ended) m.step();
    return m;
  }
  const a = play(true),
    b = play(false);
  assert.equal(b.analytics, null);
  for (const k of [
    'ticks',
    't',
    'side',
    'firstAdded',
    'stats',
    'events',
    'defLog',
    'history',
    'shotLog',
    'airLog',
    'claimLog',
    'foulLog',
    'restartLog',
    'players',
    'ball',
  ])
    assert.deepEqual(a[k], b[k], k);
  const rec = a.analytics;
  assert.equal(a.ticks, saved.ticks);
  assert.equal(a.foulLog.length, saved.fouls);
  assert.equal(a.restartLog.length, saved.restarts);
  assert.deepEqual(
    a.stats.map((s) => s.goals),
    [saved.home, saved.away],
  );
  assert.equal(a.shotLog.length, saved.shots);
  assert.equal(a.airLog.filter((r) => r.contested).length, saved.aerialDuels);
  assert.equal(a.shotLog.filter((r) => r.header).length, saved.headedShots);
  assert.equal(a.airLog.filter((r) => r.outcome === 'Punch clear').length, saved.punches);
  assert.equal(a.claimLog.filter((r) => r.action !== 'Stay').length, saved.comesForBall);
  assert.equal(rec.passes.filter((p) => p.type === 'Headed layoff').length, saved.layoffs);
  assert.equal(a.stats[0].shots, saved.homeShots);
  assert.equal(a.stats[1].shots, saved.awayShots);
  assert.equal(a.stats[0].completed, saved.homeCompleted);
  assert.equal(a.stats[1].completed, saved.awayCompleted);
  assert.equal(rec.passes.length, saved.passes);
  assert.equal(rec.pending, null);
  assert.equal(rec.loosePass, null);
  assert.ok(rec.passes.every((p) => p.endpoint && p.ended >= p.t && p.outcome !== 'In flight'));
  close(rec.liveTicks * STEP, a.stats[0].possession + a.stats[1].possession);
  close((rec.liveTicks * STEP) / 60, saved.live, 0.000051);
  assert.ok(rec.liveTicks < a.ticks);
  assert.equal(rec.touches.length, sum(a.players.map((p) => p.touches)));
  for (const side of [0, 1]) {
    const q = { ...query, side },
      s = a.stats[side];
    const list = A.passes(a, q),
      totals = A.totals(list);
    assert.equal(list.length, side ? saved.awayPasses : saved.homePasses);
    assert.equal(list.length, s.passes);
    assert.equal(totals.complete, s.completed);
    assert.equal(totals.failed, s.passes - s.completed);
    assert.equal(totals.cross, s.crosses);
    close(sum(list.map((p) => p.plannedLength)), s.passMetres);
    assert.equal(A.heat(rec, { ...q, mode: 'receive' }).weight, s.completed);
    assert.equal(A.heat(rec, { ...q, mode: 'recover' }).weight, s.regains);
    assert.equal(A.passes(a, { ...q, view: 'receive' }).length, s.completed);
    assert.equal(
      totals.lost,
      rec.losses.filter((e) => e.pass != null && rec.passes[e.pass].side === side).length,
    );
    assert.ok(totals.lost < totals.failed);
    const halves = ['first', 'second'].map((k) => ({ ...q, ...A.range(a, k) }));
    assert.deepEqual(
      halves.flatMap((w) => A.passes(a, w).map((p) => p.id)),
      list.map((p) => p.id),
    );
    for (const [i, w] of halves.entries()) assert.ok(A.passes(a, w).every((p) => p.half === i + 1));
    const all = A.heat(rec, q),
      on = A.heat(rec, { ...q, mode: 'in' }),
      off = A.heat(rec, { ...q, mode: 'out' });
    assert.equal(exits[side].length, s.reds);
    const live = rec.liveTicks * STEP;
    const lost = sum(exits[side].map((at) => live - sum(at)));
    const lostOn = sum(exits[side].map((at) => s.possession - at[side]));
    close(all.weight, 11 * live - lost);
    close(on.weight, 11 * s.possession - lostOn);
    close(on.weight + off.weight, all.weight);
    close(sum(halves.map((w) => A.heat(rec, w).weight)), all.weight);
    close(sum(all.thirds), all.weight);
    close(sum(all.lanes), all.weight);
    close(sum(all.grid), all.weight, 0.05);
    const edges = A.network(rec, q, list);
    assert.equal(edges.nodes.length, 11);
    assert.equal(sum(edges.nodes.map((n) => n.sent)), s.completed);
    assert.equal(sum(edges.nodes.map((n) => n.received)), s.completed);
    assert.equal(sum(edges.edges.map((e) => e.n)), s.completed);
    for (const edge of edges.edges.slice(0, 4)) {
      const pairs = A.passes(a, { ...q, player: edge.from, partner: edge.to, outcome: 'complete' });
      assert.equal(pairs.length, edge.n);
    }
  }
});

test('Time bins split at control changes, do not bridge stoppages and use actual movement', () => {
  const m = new Match(),
    r = m.analytics;
  const p = m.players[0];
  Object.assign(p, { x: 10, y: 5, anchor: { x: 13, y: 9 } });
  const tick = (t, owner, side) => {
    m.ticks = t;
    m.side = side;
    m.ball.owner = owner;
    r.beforeMove(m);
    p.metres += 0.2;
    r.afterMove(m);
  };
  for (let i = 1; i <= 6; i++) tick(i, 0, 0);
  tick(7, null, 0);
  p.metres += 35;
  p.x = 90;
  p.y = 34;
  tick(80, 11, 1);
  const q = { side: 0, player: 0 };
  const h = A.heat(r, q);
  assert.equal(r.samples, 3);
  close(h.live, 8 * STEP);
  close(h.travel, 1.6);
  close(h.mean.x, 20);
  close(A.heat(r, { ...q, mode: 'ball' }).weight, 6 * STEP);
  close(A.heat(r, { ...q, mode: 'out' }).weight, STEP);
  close(A.heat(r, { ...q, start: 2 * STEP, end: 4 * STEP }).travel, 0.4);
  assert.equal(A.heat(r, { ...q, start: 0.5, end: 2 }).mean, null);
  const first = A.heat(r, { ...q, end: 0.2, anchors: true });
  close(first.drift, 5);
  close(first.mean.x, 13);
  close(first.mean.y, 9);
  close(h.boxTime, STEP);
  assert.equal(A.heat(r, { ...q, side: 1 }).weight, 0);
});

test('Control determines the endpoint, recipient, direction, filters and next-shot credit', () => {
  const { m, rec, pass, f, passer } = kick();
  const receiver = m.players[6];
  assert.notEqual(receiver.id, f.to);
  assert.equal(A.passes(m, { ...query, outcome: 'failed' }).length, 0);
  assert.equal(A.totals(A.passes(m, query)).failed, 0);
  assert.equal(pass.endpoint, null);
  const ball = { x: 91, y: 30 };
  m.t = 1;
  Object.assign(m.ball, ball);
  Object.assign(receiver, { x: 90, y: 30 });
  m.receive(receiver, f);
  assert.deepEqual(pass.endpoint, ball);
  assert.notDeepEqual(pass.endpoint, pass.intended);
  assert.equal(pass.to, f.to);
  assert.equal(pass.receiver, receiver.id);
  assert.equal(A.passes(m, { ...query, partner: f.to }).length, 0);
  const q = {
    ...query,
    player: passer.id,
    partner: receiver.id,
    direction: 'forward',
    length: 'long',
    outcome: 'complete',
    phase: pass.phase,
    tag: 'progressive',
    delivery: pass.type,
  };
  assert.equal(A.passes(m, q).length, 1);
  assert.equal(A.passes(m, { ...q, direction: 'lateral' }).length, 0);
  assert.equal(A.passes(m, { ...q, view: 'receive', player: receiver.id, partner: passer.id }).length, 1);
  assert.equal(A.passes(m, { ...q, view: 'network', player: receiver.id, partner: passer.id }).length, 1);
  assert.equal(A.passes(m, { ...q, view: 'network', player: null, partner: passer.id }).length, 1);
  assert.equal(A.passes(m, { ...q, view: 'network', player: null, partner: 1 }).length, 0);
  assert.equal(A.heat(rec, { side: 0, mode: 'receive', end: 1 }).weight, 0);
  const h = A.heat(rec, { side: 0, mode: 'receive', start: 1 });
  assert.equal(h.weight, 1);
  assert.equal(h.box, 1);
  assert.equal(h.mean.x, receiver.x);
  assert.equal(A.passes(m, { ...q, end: 1 }).length, 1);
  receiver.plan = { type: 'shot' };
  m.launch(receiver);
  assert.equal(pass.shot, m.shotLog[0]);
  assert.equal(A.passes(m, { ...q, tag: 'assist' }).length, 0);
  pass.shot.result = 'goal';
  const stats = A.totals(A.passes(m, q));
  for (const k of ['key', 'assist', 'progressive', 'finalThird', 'intoBox']) assert.equal(stats[k], 1, k);
  close(stats.xa, m.shotLog[0].xG);
});

test('Interceptions and knockaways use actual contact and count a turnover only on loss', () => {
  const { m, f, rec, pass } = kick();
  m.receive(m.players[15], f);
  assert.equal(pass.outcome, 'Intercepted');
  assert.equal(pass.receiver, 15);
  assert.equal(A.passes(m, { ...query, outcome: 'failed', partner: f.to }).length, 1);
  assert.equal(A.passes(m, { ...query, view: 'network' }).length, 0);
  assert.equal(A.heat(rec, { side: 1, player: 15, mode: 'recover' }).weight, 1);
  assert.equal(rec.losses.length, 1);
  for (const by of [5, 14])
    for (const winner of [6, 16]) {
      const k = kick();
      k.m.rebound(k.m.players[by], 1, 1, 'Loose ball', 'play');
      const touched = { ...k.pass.endpoint };
      assert.equal(k.rec.losses.length, 0);
      assert.equal(k.pass.outcome, by === 5 ? 'Heavy touch' : 'Deflected');
      k.m.ball.x += 3;
      k.m.receive(k.m.players[winner], k.m.ball.flight);
      assert.deepEqual(k.pass.endpoint, touched);
      assert.equal(k.rec.losses.length, Number(winner === 16));
      assert.equal(A.totals(A.passes(k.m, query)).lost, Number(winner === 16));
      assert.equal(k.rec.lastPass, null);
    }
});

test('Whistles settle pending passes and prevent credit leaking into restarts', () => {
  for (const [kind, side, lost] of [
    ['Throw-in', 1, 1],
    ['Corner', 0, 0],
    ['Half-time', 1, 0],
    ['Full-time', null, 0],
  ]) {
    const { m, pass, rec } = kick();
    rec.stop(m, kind, side);
    assert.equal(pass.outcome, kind);
    assert.equal(rec.losses.length, lost);
    assert.equal(rec.pending, null);
  }
  const { m, pass, rec, f } = kick();
  const p = m.players[f.to];
  m.receive(p, f);
  m.whistle('Free kick', 0, 60, 30);
  m.receive(p, null, true);
  p.plan = { type: 'shot' };
  m.launch(p);
  assert.equal(pass.shot, null);
  assert.equal(rec.lastPass, null);
});

test('Added time belongs to the correct period, even before half-time', () => {
  const clock = { duration: 5400, half: 1, t: 2734, firstAdded: 0 };
  assert.ok(A.range(clock, 'first').end > clock.t);
  const early = A.range(clock, 'second');
  assert.equal(early.start, early.end);
  Object.assign(clock, { t: 4500, half: 2, firstAdded: 93 });
  assert.equal(A.range(clock, 'first').end, 2793);
  assert.equal(A.range(clock, 'second').start, 2793);
  assert.deepEqual(A.range(clock, 'custom', 100, 124), { start: 100, end: 124 });
});

test('Away passes and lanes use the team’s attacking direction without changing raw positions', () => {
  const { m, rec, pass } = kick();
  const origin = { x: 44, y: 29 },
    endpoint = { x: 11, y: 30 };
  Object.assign(pass, {
    side: 1,
    from: 14,
    to: 16,
    receiver: 16,
    outcome: 'Complete',
    origin,
    endpoint,
    pressure: 0.5,
    cross: true,
  });
  const q = { side: 1, player: 14, view: 'pass', tag: 'pressured' };
  const [away] = A.passes(m, q);
  assert.equal(away.direction, 'forward');
  assert.ok(away.progressive && away.finalThird && away.intoBox && away.cross);
  assert.deepEqual(A.local(1, away.endpoint), { x: 94, y: 38 });
  assert.deepEqual(pass.endpoint, endpoint);
  rec.touches.push({ t: 0, id: 14, regain: true, x: 6, y: 60 });
  const h = A.heat(rec, { ...q, mode: 'recover' });
  assert.deepEqual(h.lanes, [1, 0, 0]);
  assert.deepEqual(h.thirds, [0, 0, 1]);
  assert.equal(A.passes(m, { ...q, tag: 'key' }).length, 0);
});
