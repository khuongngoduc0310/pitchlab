'use strict';
// Contracts and reproducible scenes are described in validation/planning-v08.md.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Match, FORMS, Planning, Defence, Tactics, dist, local } = require('./engine.js');
const fx = (scenario, config = {}) => new Match({ scenario, seed: 2071, ...config });
const right = { x: 56, y: 57 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' differs from ' + b);
const coords = (m) => m.players.map((p) => [p.x, p.y, p.vx, p.vy]);

test('a stepping centre-back leaves two behind, and refuses with lost cover or congestion', () => {
  const normal = fx('stepup'),
    stopped = fx('stepup', { positions: { 5: [70, 35] } }),
    blocked = fx('stepup', { positions: { 19: [50, 41] } });
  assert.equal(normal.players[3].duty.action, 'Join the pivot');
  for (const m of [stopped, blocked]) {
    assert.equal(m.players[3].duty.action, 'Keep the back line');
    assert.ok(m.players[3].anchor.x < normal.players[3].anchor.x - 6);
  }
  normal.setTactics(0, { attack: '4-3-3' });
  assert.equal(normal.players[3].duty.action, 'Keep the back line');
});

test('the two new wing-backs choose different depths, with team and individual restrictions respected', () => {
  const player = (role, extras = {}, overlap = true) =>
    fx('flank', { teams: [{ overlap }], attacking: { 1: { roles: { RB: role }, ...extras } } }).players[1];
  const maker = player('Playmaking wing-back'),
    high = player('Advanced wing-back'),
    regular = player('Overlapping full-back');
  assert.equal(maker.duty.action, 'Offer the return pass');
  assert.ok(maker.anchor.x < regular.anchor.x - 10);
  assert.ok(high.anchor.x > regular.anchor.x + 4);
  assert.equal(high.duty.action, 'Attack the last line');
  assert.equal(player('Advanced wing-back', {}, false).duty.canRun, false);
  assert.equal(player('Playmaking wing-back', { runs: 'Hold position' }).duty.canRun, false);
  assert.equal(player('Advanced wing-back', { runs: 'Hold position' }).ip.source.runs, 'Locked by role');
});

test('a mobile playmaker needs cover and a second striker needs a partner and an open channel', () => {
  const m = fx('partners');
  assert.equal(m.players[7].duty.action, 'Create beyond the pivot');
  assert.equal(m.players[7].duty.partner, 5);
  assert.equal(m.players[9].duty.action, 'Break past the striker');
  assert.equal(m.players[9].duty.partner, 8);
  assert.equal(fx('partners', { positions: { 5: [70, 25] } }).players[7].duty.action, 'Help the first pass');
  assert.equal(fx('partners', { positions: { 15: [79, 26] } }).players[9].duty.action, 'Support the striker');
  const stand = fx('partners', {
    attacking: { ...Tactics.SCENARIOS.partners.example.attacking, 8: { roles: { ST: 'Advanced forward' } } },
    positions: { 8: [80, 39] },
  });
  assert.equal(stand.players[9].duty.action, 'Support the striker');
});

test('a free playmaker seeks an open pocket and a wide forward stretches the last line', () => {
  const m = fx('partners', { attacking: { 9: { roles: { AM: 'Free playmaker' } } } });
  assert.equal(m.players[9].duty.action, 'Roam into space');
  m.setPlayer(m.players[9], { attack: { width: 'Stay wider' } });
  assert.notEqual(m.players[9].duty.action, 'Roam into space');
  const wide = fx('stepup').players[6];
  assert.equal(wide.duty.action, 'Run beyond the full-back');
  assert.equal(wide.duty.intent, 'run');
});

test('a poacher attacks a free near post, while a centre forward checks for support', () => {
  const poacher = fx('poacher').players[8];
  assert.equal(poacher.duty.action, 'Dart to the near post');
  assert.equal(fx('poacher', { positions: { 14: [94, 37] } }).players[8].duty.action, 'Wait on the shoulder');
  const attacking = { 8: { roles: { ST: 'Centre forward' } } };
  assert.equal(fx('poacher', { attacking }).players[8].duty.action, 'Lead the line');
  assert.equal(fx('split', { attacking }).players[8].duty.action, 'Connect the attack');
});

test('the safety-first keeper prefers distance under pressure and the line keeper protects depth', () => {
  const keeper = (role) =>
    fx('split', { positions: { 19: [9, 34] }, vary: false, attacking: { 0: { roles: { GK: role } } } }).owner;
  const safe = keeper('Safety-first keeper'),
    ordinary = keeper('Goalkeeper');
  assert.ok(safe.options.some((q) => q.why.includes('Clear the central press')));
  assert.ok(dist(safe, safe.plan.target) > dist(ordinary, ordinary.plan.target));
  const depth = (role) =>
    local(1, fx('split', { defending: { 11: { roles: { GK: role } } } }).players[11].anchor).x;
  assert.ok(depth('Line keeper') < depth('Goalkeeper') && depth('Goalkeeper') < depth('Sweeper keeper'));
});

test('outside cover drops on the ball side in a back three, and a forward can screen a pivot', () => {
  const at = (role) =>
    local(
      1,
      fx('flank', { teams: [{}, { defend: '3-5-2' }], defending: { 15: { roles: { CB: role } } } })
        .players[15].anchor,
    );
  const wide = at('Wide covering centre-back'),
    regular = at('Central defender');
  assert.ok(wide.x < regular.x && wide.y < regular.y);
  const m = fx('split', { defending: { 20: { roles: { ST: 'Screening forward' } } } });
  const p = m.players[20],
    pivot = m.players[p.assignment.screenPivot];
  assert.equal(p.plan.label, 'Screen the pivot');
  assert.ok(pivot && pivot.s !== p.s && pivot !== m.owner);
  close(dist(m.owner, p.target) + dist(p.target, pivot), dist(m.owner, pivot));
});

test('inside and splitting outlets reserve distinct destinations relative to the opposing line', () => {
  const width = (id, pos, role) => {
    const p = fx('flank', { defending: { [id]: { roles: { [pos]: role } } } }).players[id];
    assert.ok(p.assignment.outlet);
    return Math.abs(p.assignment.target.y - 34);
  };
  assert.ok(width(17, 'RM', 'Inside outlet') < width(17, 'RM', 'Wide outlet'));
  assert.ok(width(19, 'ST', 'Splitting outlet') > width(19, 'ST', 'Central outlet'));
});

test('all phase roles have four valid key attributes and a bounded, transparent score', () => {
  const m = new Match(),
    seen = [new Set(), new Set()];
  for (const name of Object.keys(FORMS)) {
    m.setTactics(0, { attack: name, defend: name });
    for (const p of m.squads[0])
      for (const ip of [true, false]) {
        const pos = m.slot(p, ip).pos;
        for (const role of (ip ? Tactics : Defence).roles(pos)) {
          const fit = Planning.fit(p, pos, role, ip);
          seen[ip ? 0 : 1].add(role);
          assert.equal(new Set(fit.attributes.map((a) => a.key)).size, 4);
          assert.ok(
            fit.attributes.every((a) => a.value >= 1 && a.value <= 20),
            role,
          );
          assert.equal(fit.score, Math.round(5 * (0.7 * fit.ability + 0.3 * p.familiarity[pos])));
          assert.ok(fit.score > 0 && fit.score <= 100);
        }
      }
  }
  assert.deepEqual(
    seen.map((s) => s.size),
    [41, 29],
  );
});

test('familiarity changes recognition and response time without changing ability or moving the player instantly', () => {
  const run = (value) => {
    const m = fx('poacher', { familiarity: { 8: { ST: value } } }),
      p = m.players[8];
    const fit = m.fit(p),
      next = p.thinkAt,
      x = p.anchor.x;
    m.ball.x -= 15;
    m.updateShape();
    const shift = Math.abs(x - p.anchor.x);
    const before = coords(m);
    m.receive(m.players[17]);
    assert.deepEqual(coords(m), before);
    return { fit, next, shift, reaction: p.thinkAt };
  };
  const natural = run(20),
    newcomer = run(5);
  close(newcomer.next - natural.next, 0.135);
  close(newcomer.reaction - natural.reaction, 0.18);
  assert.ok(natural.shift > newcomer.shift);
  assert.equal(natural.fit.ability, newcomer.fit.ability);
  assert.ok(natural.fit.score > newcomer.fit.score);
});

test('swaps remap the neighbours of every shirt for one phase and one formation only', () => {
  const m = fx('stepup'),
    a = m.players[3],
    b = m.players[5];
  const snapshot = coords(m);
  const original = m.slot(a, true),
    originalDef = m.slot(a, false);
  assert.ok(m.swapSlots(0, false, 4, 6));
  assert.equal(m.slot(a, true), original);
  assert.equal(m.slot(a, false).pos, 'DM');
  assert.equal(m.slot(b, false).pos, 'CB');
  assert.equal(m.role(a, true), 'Stepping centre-back');
  assert.deepEqual(coords(m), snapshot);
  for (const p of m.squads[0]) {
    const z = m.slot(p, false);
    assert.ok(z.line.includes(p.n));
    for (const n of z.line) assert.deepEqual(m.slot(m.squads[0][n - 1], false).line, z.line);
  }
  m.setTactics(0, { defend: '4-4-2' });
  assert.equal(m.slot(a, false).pos, 'CB');
  m.setTactics(0, { defend: '4-1-4-1' });
  assert.equal(m.slot(a, false).pos, 'DM');
  assert.ok(m.swapSlots(0, false, 4, 6));
  assert.deepEqual(m.slot(a, false), originalDef);
  assert.deepEqual(m.layouts[0].defend, {});
});

test('goalkeepers stay fixed, invalid layouts are ignored, and a striker swap follows the kickoff slot', () => {
  const invalid = {
    attack: { '4-3-3': [1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 11] },
    defend: { '4-1-4-1': [2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  };
  const m = new Match({ fixture: 'lab', layouts: [invalid], familiarity: { 8: { ST: 37 } } });
  assert.equal(m.players[8].familiarity.ST, 20);
  for (const [a, b] of [
    [1, 2],
    [2, 1],
    [4, 4],
    [2, 12],
    [4, 3.5],
  ])
    assert.equal(m.swapSlots(0, true, a, b), false);
  assert.deepEqual(m.layouts[0], { attack: {}, defend: {} });
  m.swapSlots(0, true, 7, 9);
  m.kickoff(0);
  assert.equal(m.owner.n, 7);
  assert.equal(m.slot(m.owner).pos, 'ST');
  assert.equal(m.slot(m.players[8], true).pos, 'RW');
});

test('phase edits round-trip, leave a pending kick intact and do not change the opponent’s plans', () => {
  const m = fx('stepup'),
    q = m.owner,
    decision = q.plan;
  const before = coords(m),
    prior = m.squads[1].map((p) => [p.plan, p.thinkAt]);
  const draft = new Match(m.configuration());
  draft.swapSlots(0, false, 4, 6);
  draft.setPlayer(draft.players[3], { role: 'Dropping midfielder', familiarity: { DM: 8 } });
  draft.setPlayer(draft.players[8], { inRole: 'Poacher' });
  assert.equal(m.slot(m.players[3], false).pos, 'CB');
  m.applyPlan(0, draft);
  assert.equal(q.plan, decision);
  assert.deepEqual(coords(m), before);
  assert.deepEqual(
    m.squads[1].map((p) => [p.plan, p.thinkAt]),
    prior,
  );
  const cfg = m.configuration(),
    restored = new Match(JSON.parse(JSON.stringify(cfg)));
  assert.deepEqual(restored.configuration(), cfg);
  assert.equal(restored.role(restored.players[3], false), 'Dropping midfielder');
  assert.equal(restored.role(restored.players[8], true), 'Poacher');
  assert.equal(restored.players[3].familiarity.DM, 8);
  draft.swapSlots(0, false, 4, 6);
  draft.players[3].familiarity.DM = 19;
  assert.deepEqual(m.configuration(), cfg);
});

test('legacy setups keep their roles and the starting positions have natural familiarity', () => {
  const m = new Match(),
    cfg = m.configuration();
  delete cfg.layouts;
  delete cfg.familiarity;
  const copy = new Match(cfg);
  assert.deepEqual(copy.configuration(), m.configuration());
  assert.ok(copy.players.every((p) => copy.fit(p, true).level === 20 && copy.fit(p, false).level === 20));
});

test('both teams can preview all zones in every formation with finite positions and measured distances', () => {
  const m = new Match();
  for (const name of Object.keys(FORMS))
    for (const side of [0, 1]) {
      m.setTactics(side, { attack: name, defend: name });
      m.swapSlots(side, false, 2, 8);
      for (const x of [23, 56, 84])
        for (const y of [11, 34, 57]) {
          const board = Planning.preview(m, side, { x, y });
          assert.equal(board.rows.length, 11);
          assert.equal(board.behind, board.rows.filter((q) => q.n !== 1 && q.attack.x < x - 2).length);
          // Some of the swapped shirts already know both positions.
          const learning = m.squads[side].filter((p) => [true, false].some((ip) => m.fit(p, ip).level < 10));
          assert.deepEqual(
            board.warnings.filter((w) => w.text.includes('learning a position')).map((w) => w.n),
            learning.map((p) => p.n),
          );
          for (const r of board.rows) {
            for (const pos of [r.attack, r.defend])
              assert.ok(pos.x >= 0 && pos.x <= 105 && pos.y >= 0 && pos.y <= 68);
            close(r.distance, dist(r.attack, r.defend));
            assert.ok(Number.isFinite(r.seconds + r.regainSeconds) && r.seconds >= 0);
          }
        }
    }
});

test('moving the preview ball and changing a draft cannot change the live trajectory or the random streams', () => {
  const a = fx('stepup'),
    b = fx('stepup');
  const first = Planning.preview(a, 0, right);
  assert.equal(first.rows[3].attack.action, 'Join the pivot');
  const deep = Planning.preview(a, 0, { x: 18, y: 13 });
  assert.notDeepEqual(first.rows[3].attack, deep.rows[3].attack);
  const draft = new Match(a.configuration());
  draft.swapSlots(0, false, 3, 9);
  const edited = Planning.preview(draft, 0, right);
  assert.ok(edited.warnings.some((w) => w.n === 9));
  assert.deepEqual(first, Planning.preview(a, 0, right));
  a.advance(30);
  b.advance(30);
  for (const key of ['stats', 'players', 'ball', 'history', 'events', 'shotLog', 'airLog'])
    assert.deepEqual(a[key], b[key], key);
});
