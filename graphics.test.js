'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, dist, STEP } = require('./engine.js');
const {
  PitchView: {
    makeMotion,
    project,
    contextNames,
    layoutNames,
    shirtSize,
    shirtFloor,
    movementInfo,
    showMovement,
  },
  makeField,
} = require('./field.js');
const Replay = require('./replay.js');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);
const fresh = () => new Match({ minutes: 3, seed: 2071 });
const watch = { mode: 'watch', names: 'auto' };
const clusterPoints = [
  [50, 34],
  [51, 34],
  [52, 34],
  [51, 35],
  [52, 35],
  [51, 33],
];
const clusterIds = [0, 1, 2, 11, 12, 13];
function duel() {
  const m = fresh();
  const a = m.owner,
    b = m.squads[1][5];
  a.x = 47;
  a.y = 30;
  b.x = 48;
  b.y = 30;
  Object.assign(m.ball, { x: 47.4, y: 30, z: 0 });
  return { m, a, b };
}
function cluster(x = 50, y = 34) {
  const m = fresh();
  clusterIds.forEach((id, i) =>
    Object.assign(m.players[id], {
      x: x + clusterPoints[i][0] - 50,
      y: y + clusterPoints[i][1] - 34,
    }),
  );
  Object.assign(m.ball, { owner: 0, x: x + 0.4, y, z: 0, flight: null });
  return m;
}
test('duels project to one metre, even on phone widths and with a sparse list of active shirts', () => {
  const { m, a, b } = duel();
  m.active = m.active.filter((p) => p.id !== 1);
  const snapshot = m.players.map((p) => [p.x, p.y]);
  for (const width of [320, 353, 744, 1400]) {
    const frame = project(m, width);
    const lhs = frame.byId[a.id],
      rhs = frame.byId[b.id];
    close(dist(lhs, rhs) / frame.scale, 1);
    assert.ok(lhs.r < frame.byId[0].r);
    assert.equal(frame.byId[1], undefined);
    for (const q of frame.active) {
      close(q.x / frame.scale - 5, q.p.x);
      close(q.y / frame.scale - 4, q.p.y);
    }
  }
  assert.deepEqual(
    m.players.map((p) => [p.x, p.y]),
    snapshot,
  );
});
test('intermediate paints interpolate at fractional ticks, with shortest-angle turns and exact pause positions', () => {
  const { m, a } = duel(),
    motion = makeMotion();
  a.facing = Math.PI - 0.1;
  motion.capture(m);
  m.ticks++;
  a.x += 0.2;
  a.facing = -Math.PI + 0.1;
  m.ball.x += 0.4;
  const frame = project(m, 1150, motion.before(m), 0.5);
  const q = frame.byId[a.id];
  close(q.x / 10 - 5, 47.1);
  close(q.facing, Math.PI);
  close(frame.ball.x / 10 - 5, 47.6);
  const final = project(m, 1150, motion.before(m), 1);
  close(final.byId[a.id].x / 10 - 5, a.x);
  close(final.ball.x / 10 - 5, m.ball.x);
  close(a.x, 47.2);
});
test('look direction wraps independently of body and legacy frames remain usable', () => {
  const { m, a } = duel(),
    motion = makeMotion();
  a.facing = 0;
  a.lookAngle = Math.PI - 0.1;
  motion.capture(m);
  m.ticks++;
  a.lookAngle = -Math.PI + 0.1;
  const q = project(m, 1150, motion.before(m), 0.5).byId[a.id];
  close(q.facing, 0);
  close(q.lookAngle, Math.PI);
  delete a.lookAngle;
  assert.equal(movementInfo(a).look, null);
  close(project(m, 1150).byId[a.id].lookAngle, a.facing);
});
test('movement readout separates body-relative look and travel and hides stationary travel', () => {
  const p = { facing: 0, lookAngle: Math.PI / 2, vx: 0, vy: -2, motionMode: 'jockey', turnRate: -1 };
  assert.deepEqual(movementInfo(p), { mode: 'jockey', speed: 2, look: 90, travel: -90, turn: -1 });
  p.vy = 0;
  assert.equal(movementInfo(p).travel, null);
  assert.equal(showMovement({ mode: 'watch', options: true }), false);
  assert.equal(showMovement({ mode: 'tactical', options: true }), false);
  assert.equal(showMovement({ mode: 'analysis', options: false }), false);
  assert.equal(showMovement({ mode: 'analysis', options: true, defence: true }), false);
  assert.equal(showMovement({ mode: 'analysis', options: true }), true);
});
test('resets, stoppages, turnovers and teleports do not blend through old positions', () => {
  const { m, a } = duel(),
    motion = makeMotion();
  const next = (fn) => {
    motion.capture(m);
    m.ticks++;
    fn();
    assert.equal(motion.before(m), null);
  };
  next(() => (m.ball.owner = null));
  next(() => (m.ball.flight = { kind: 'shot' }));
  next(() => (m.ball.flight = { kind: 'loose' }));
  next(() => (m.ball.x += 22));
  next(() => (m.stop = { name: 'Free kick' }));
  next(() => (m.half = 2));
  next(() => (m.ticks += 20));
  next(() => (m.active = m.active.slice(1)));
  motion.capture(m);
  m.ticks++;
  a.x = 2;
  const q = project(m, 1150, motion.before(m), 0.25).byId[a.id];
  close(q.x, 70);
  assert.equal(motion.before(fresh()), null);
  motion.clear();
  assert.equal(motion.before(m), null);
});
test('carried ball has an accurate ground point and a separate visible icon, while an aerial shot only lifts vertically', () => {
  const { m, a, b } = duel();
  const { ball, byId, scale } = project(m, 744);
  const icon = { x: ball.iconX, y: ball.iconY };
  close(ball.x / scale - 5, m.ball.x);
  close(ball.y / scale - 4, m.ball.y);
  for (const p of [a, b]) assert.ok(dist(byId[p.id], icon) > ball.r + byId[p.id].r);
  m.ball.owner = null;
  m.ball.flight = { kind: 'shot', from: a.id, to: null };
  m.ball.z = 3;
  const shot = project(m, 744).ball;
  close(shot.iconX, shot.x);
  close(shot.ground, shot.y);
  close(shot.iconY, shot.y - 3 * scale * 0.63);
  assert.ok(shot.r > ball.r);
});
test('contextual names track pressure, the actual pass and an explicit pin', () => {
  const { m, a, b } = duel(),
    pin = 0;
  const names = (layers) => contextNames(m, project(m, 744), pin, layers);
  assert.deepEqual(
    [...names(watch)],
    [
      [a.id, 'owner'],
      [b.id, 'opponent'],
    ],
  );
  b.x = 95;
  b.y = 1;
  assert.equal(names(watch).has(b.id), false);
  m.ball.owner = null;
  m.ball.flight = { from: a.id, to: 3, kind: 'pass' };
  assert.deepEqual(
    [...names({ ...watch, pinned: true })],
    [
      [pin, 'focus'],
      [3, 'receiver'],
      [a.id, 'passer'],
    ],
  );
  assert.equal(names({ names: 'off', pinned: true }).size, 0);
  assert.equal(names({ names: 'all' }).size, 22);
});
test('priority name tags fit the pitch and clear both players, each other and the ball', () => {
  const { m, a, b } = duel();
  const intersect = (a, b) => a.x < b.x + b.w && a.y < b.y + b.h && a.x + a.w > b.x && a.y + a.h > b.y;
  for (const width of [320, 353, 744, 1200]) {
    const frame = project(m, width);
    const names = contextNames(m, frame, 0, { ...watch, pinned: true });
    const tags = layoutNames(frame, names, (t) => ({ w: t.length * 7 + 12, h: 18 }));
    assert.equal(tags.length, 3);
    const areas = frame.active.map((q) => ({ x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2 }));
    const ball = frame.ball;
    areas.push({ x: ball.iconX - ball.r, y: ball.iconY - ball.r, w: ball.r * 2, h: ball.r * 2 });
    for (const tag of tags) {
      assert.ok(tag.x >= 0 && tag.y >= 0 && tag.x + tag.w <= width && tag.y + tag.h <= frame.height);
      assert.ok(!areas.some((area) => intersect(area, tag)));
      if ([a.id, b.id].includes(tag.id) && frame.byId[tag.id].r < 4) assert.match(tag.text, /\d/);
      areas.push(tag);
    }
  }
});

test('crowded shirts keep a readable minimum radius without moving off their coordinates', () => {
  const m = cluster();
  for (const width of [320, 353, 744, 1100, 1400]) {
    const frame = project(m, width);
    const floor = shirtFloor(width);
    assert.ok(floor < shirtSize(width), 'floor must stay below the normal shirt radius');
    for (const id of clusterIds) {
      const q = frame.byId[id];
      assert.ok(q.r >= floor - 1e-9, `radius ${q.r} fell below floor ${floor} at ${width}`);
      close(q.x / frame.scale - 5, q.p.x);
      close(q.y / frame.scale - 4, q.p.y);
    }
  }
});

test('crowded context names add nearby players and priority labels use leader lines', () => {
  const m = cluster();
  for (const width of [353, 744, 1100, 1400]) {
    const scene = project(m, width);
    const context = contextNames(m, scene, 0, watch);
    assert.equal(context.get(0), 'owner');
    assert.equal([...context.values()].filter((r) => r === 'other').length > 0, true);
    assert.ok(context.size <= 6);
    const names = new Map([
      [0, 'owner'],
      [1, 'focus'],
      [2, 'passer'],
      [11, 'receiver'],
      [12, 'opponent'],
      [13, 'taker'],
      [3, 'other'],
    ]);
    const measure = (text) => ({ w: Math.ceil(text.length * 6.6) + 12, h: 18 });
    const slots = new Map();
    const tags = layoutNames(scene, names, measure, slots);
    const priority = [...names].filter(([, role]) => role !== 'other');
    for (const [id] of priority) assert.ok(tags.some((t) => t.id === id), `missing priority label ${id}`);
    const areas = scene.active.map((q) => ({ x: q.x - q.r, y: q.y - q.r, w: q.r * 2, h: q.r * 2 }));
    areas.push({
      x: scene.ball.iconX - scene.ball.r,
      y: scene.ball.iconY - scene.ball.r,
      w: scene.ball.r * 2,
      h: scene.ball.r * 2,
    });
    for (const tag of tags) {
      assert.ok(tag.x >= 0 && tag.y >= 0 && tag.x + tag.w <= width && tag.y + tag.h <= scene.height);
      assert.ok(!areas.some((a) => a.x < tag.x + tag.w && a.x + a.w > tag.x && a.y < tag.y + tag.h && a.y + a.h > tag.y));
      areas.push(tag);
    }
    assert.ok(tags.some((t) => t.slot >= 12));
    // Reusing the slots map keeps the same label placement.
    const again = layoutNames(scene, names, measure, new Map(tags.map((t) => [t.id, t.slot])));
    assert.deepEqual(
      again.map((t) => [t.id, t.slot, t.x, t.y]),
      tags.map((t) => [t.id, t.slot, t.x, t.y]),
    );
  }
});

test('priority labels still resolve near a crowded corner', () => {
  const m = cluster(3, 3);
  const scene = project(m, 744);
  const names = new Map([
    [0, 'owner'],
    [1, 'focus'],
    [2, 'passer'],
    [11, 'receiver'],
  ]);
  const tags = layoutNames(scene, names, (text) => ({ w: Math.ceil(text.length * 6.6) + 12, h: 18 }));
  assert.equal(tags.length, 4);
  for (const tag of tags) {
    assert.ok(tag.x >= 0 && tag.y >= 0 && tag.x + tag.w <= 744 && tag.y + tag.h <= scene.height);
  }
});

test('trails use the last six positions from a single delivery and survive replay seeks', () => {
  const m = fresh(),
    motion = makeMotion(),
    rec = new Replay.Recorder({ seconds: 1 }).attach(m);
  const flight = { kind: 'pass', from: 8, to: 5 };
  m.ball.owner = null;
  m.ball.flight = flight;
  for (let i = 0; i < 10; i++) {
    m.ticks = i;
    m.t = i * STEP;
    m.ball.x = 40 + i * 0.5;
    if (i === 8) m.ball.flight = { kind: 'loose', from: 5, to: null };
    rec.push(m);
    if (i === 7)
      assert.deepEqual(
        motion.before(m).trail.map((p) => p.x),
        [40.5, 41, 41.5, 42, 42.5, 43],
      );
    if (i === 8) assert.equal(motion.before(m), null);
    motion.capture(m);
  }
  const clip = rec.clip(),
    v = Replay.prepareView(clip);
  flight.to = 9;
  rec.clear();
  Replay.applyView(v, clip, 9 * STEP);
  assert.equal(v.match.ball.flight.kind, 'loose');
  assert.deepEqual(
    v.match.ball.trail.map((p) => p.x),
    [44],
  );
  Replay.applyView(v, clip, 6 * STEP);
  assert.equal(v.match.ball.flight.to, 5);
  assert.deepEqual(
    v.match.ball.trail.map((p) => p.x),
    [40, 40.5, 41, 41.5, 42, 42.5],
  );
  Replay.applyView(v, clip, 0);
  assert.deepEqual(v.match.ball.trail, []);
});

// The browser supplies real fonts and canvas. These stubs exercise draw order,
// coordinate transforms and hit testing separately from pixel appearance.
function canvasFixture(t) {
  const gradient = () => ({ addColorStop() {} });
  const context = new Proxy(
    {
      createRadialGradient: gradient,
      createLinearGradient: gradient,
      getImageData: () => ({ data: [] }),
      measureText: (text) => ({ width: text.length * 6.6 }),
      arc(x, y, r, from, to) {
        assert.ok(Number.isFinite(x + y + r + from + to) && r >= 0);
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  const canvas = {
    clientWidth: 744,
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 24, top: 30, width: 744, height: (744 * 76) / 115 }),
  };
  const mocks = {
    window: { devicePixelRatio: 2, PitchRotations: require('./rotations.js') },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    document: { createElement: () => canvas },
  };
  for (const key of Object.keys(mocks)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value: mocks[key], configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  const f = makeField(canvas);
  t.after(() => f.destroy());
  return f;
}
test('the nearest shirt and its contextual label select the correct player in a tackle', (t) => {
  const f = canvasFixture(t),
    { m, a, b } = duel();
  f.draw(m, a.id, watch, null);
  const scene = project(m, 744);
  const at = (x, y) => f.hit({ clientX: 24 + x, clientY: 30 + y }, m);
  const tags = layoutNames(scene, contextNames(m, scene, a.id, watch), (text) => ({
    w: Math.ceil(text.length * 6.6) + 12,
    h: 18,
  }));
  for (const p of [a, b]) {
    const q = scene.byId[p.id],
      tag = tags.find((t) => t.id === p.id);
    assert.equal(at(q.x, q.y), p.id);
    assert.equal(at(tag.x + tag.w * 0.5, tag.y + tag.h * 0.5), p.id);
  }
});
test('drawing every view between ticks leaves player movement, events, statistics and RNG unchanged', (t) => {
  const field = canvasFixture(t),
    m = fresh(),
    ref = fresh();
  const modes = [
    watch,
    { mode: 'tactical', shape: true, team: 0, passes: true, runs: true },
    { mode: 'analysis', shape: true, options: true, targets: true, names: 'all' },
    { mode: 'analysis', defence: true, marks: true, shadow: true, threats: true },
    { mode: 'analysis', cover: true, shape: true },
  ];
  for (let i = 0; i < 600; i++) {
    field.capture(m);
    m.step();
    ref.step();
    const settings = modes[i % modes.length];
    field.draw(m, m.holder.id, settings, null, 0.25);
    field.draw(m, m.holder.id, settings, null, 0.75);
  }
  const positions = (match) => match.players.map((p) => [p.x, p.y, p.facing, p.energy]);
  assert.deepEqual(positions(m), positions(ref));
  assert.deepEqual(m.ball, ref.ball);
  assert.deepEqual(m.stats, ref.stats);
  assert.deepEqual(m.events, ref.events);
  assert.equal(m.physics(), ref.physics());
});
