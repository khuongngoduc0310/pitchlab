'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Match, STEP } = require('./engine.js');
const Replay = require('./replay.js');

function fingerprint(m) {
  return JSON.stringify({
    t: m.t,
    ticks: m.ticks,
    half: m.half,
    side: m.side,
    stats: m.stats,
    players: m.players.map((p) => ({
      id: p.id,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      energy: p.energy,
      sentOff: p.sentOff,
      yellows: p.yellows,
    })),
    ball: {
      x: m.ball.x,
      y: m.ball.y,
      z: m.ball.z,
      vx: m.ball.vx,
      vy: m.ball.vy,
      owner: m.ball.owner,
    },
    events: m.events.slice(0, 6).map((e) => [e.t, e.text, e.kind]),
    lastTouch: m.lastTouch,
    gainedAt: m.gainedAt,
  });
}

function roster() {
  return Array.from({ length: 22 }, (_, i) => ({
    id: i,
    s: i < 11 ? 0 : 1,
    n: (i % 11) + 1,
    last: 'P' + i,
    name: 'Player ' + i,
    playerId: i < 11 ? 'h' + i : 'a' + i,
  }));
}

function allMask() {
  return (1 << 22) - 1;
}

function syntheticClip({ frames }) {
  const n = frames.length;
  const clip = {
    times: new Float64Array(n),
    pos: new Float32Array(n * 22 * 3),
    active: new Uint32Array(n),
    yellow: new Uint32Array(n),
    ball: new Float32Array(n * 6),
    flight: new Uint8Array(n),
    roster: roster(),
    meta: { title: 'Test clip' },
  };
  frames.forEach((f, i) => {
    clip.times[i] = f.t;
    clip.active[i] = f.active ?? allMask();
    clip.yellow[i] = f.yellow ?? 0;
    clip.flight[i] = f.flight ?? 0;
    const ball = f.ball || {};
    clip.ball.set(
      [ball.x || 0, ball.y || 0, ball.z || 0, ball.vx || 0, ball.vy || 0, ball.owner ?? -1],
      i * 6,
    );
    for (const [id, p] of Object.entries(f.players || {})) {
      const at = i * 66 + Number(id) * 3;
      clip.pos[at] = p.x;
      clip.pos[at + 1] = p.y;
      clip.pos[at + 2] = p.facing || 0;
    }
  });
  return clip;
}

test('recording does not change seeded match state or the next random draw', () => {
  const a = new Match({ seed: 2071, minutes: 5, analytics: false });
  const b = new Match({ seed: 2071, minutes: 5, analytics: false });
  const rec = new Replay.Recorder({ seconds: 1 });
  rec.attach(b);
  rec.push(b);
  for (let i = 0; i < 600; i++) {
    a.step();
    b.step();
    rec.push(b);
  }
  assert.ok(a.ticks >= 600);
  assert.equal(fingerprint(a), fingerprint(b));
  assert.equal(a.physics(), b.physics());
});

test('capturing and clipping never mutate the live match', () => {
  const m = new Match({ seed: 2071, minutes: 5, analytics: false });
  m.advance(2);
  const before = fingerprint(m);
  const rec = new Replay.Recorder({ seconds: 1 });
  rec.attach(m);
  rec.push(m);
  const clip = rec.clip({ kind: 'test' });
  assert.ok(clip.times.length >= 1);
  assert.equal(fingerprint(m), before);
});

test('ring buffer wraps and clips keep chronological data', () => {
  const m = new Match({ seed: 2071, minutes: 5, analytics: false });
  const rec = new Replay.Recorder({ seconds: 0.1, hz: 30 });
  assert.equal(rec.capacity, 3);
  rec.attach(m);
  rec.push(m);
  const snapshots = [];
  for (let i = 0; i < 6; i++) {
    m.step();
    rec.push(m);
    snapshots.push({
      t: m.t,
      x: m.players[0].x,
      y: m.players[0].y,
      bx: m.ball.x,
    });
  }
  assert.equal(rec.length, 3);
  const clip = rec.clip({ profile: 'test' });
  const last = snapshots.slice(-3);
  assert.deepEqual([...clip.times], last.map((s) => s.t));
  assert.ok(Math.abs(clip.times[2] - clip.times[0] - rec.span()) < 1e-12);
  last.forEach((s, i) => {
    const at = i * 66;
    assert.ok(Math.abs(clip.pos[at] - s.x) < 1e-4);
    assert.ok(Math.abs(clip.pos[at + 1] - s.y) < 1e-4);
    assert.ok(Math.abs(clip.ball[i * 6] - s.bx) < 1e-4);
  });
});

test('archived clips and metadata are independent of later buffer writes', () => {
  const m = new Match({ seed: 2071, minutes: 5, analytics: false });
  const rec = new Replay.Recorder({ seconds: 0.2, hz: 30 });
  rec.attach(m);
  rec.push(m);
  for (let i = 0; i < 4; i++) {
    m.step();
    rec.push(m);
  }
  const clip = rec.clip({ kind: 'goal', title: 'Goal' });
  const times = [...clip.times];
  const pos = [...clip.pos];
  const rosterLast = clip.roster[0].last;
  clip.meta.title = 'Changed';
  clip.roster[0].last = 'Changed';
  for (let i = 0; i < 10; i++) {
    m.step();
    rec.push(m);
  }
  assert.deepEqual([...clip.times], times);
  assert.deepEqual([...clip.pos], pos);
  assert.deepEqual(
    [...clip.times].map((t) => Math.round(t * 1e6) / 1e6),
    times.map((t) => Math.round(t * 1e6) / 1e6),
  );
  assert.equal(clip.meta.title, 'Changed');
  assert.equal(clip.roster[0].last, 'Changed');
  const fresh = rec.clip({ kind: 'goal', title: 'Goal' });
  assert.equal(fresh.meta.title, 'Goal');
  assert.equal(fresh.roster[0].last, rosterLast);
});

test('view interpolation handles position, shortest facing angle, ball and cards', () => {
  const clip = syntheticClip({
    frames: [
      {
        t: 10,
        players: {
          0: { x: 10, y: 10, facing: 3.0 },
          1: { x: 20, y: 20, facing: 0 },
        },
        ball: { x: 50, y: 30, z: 0, vx: 2, vy: 1, owner: 0 },
      },
      {
        t: 11,
        active: allMask() & ~(1 << 2),
        yellow: 1 << 3,
        players: {
          0: { x: 12, y: 10, facing: -3.0 },
          1: { x: 20, y: 20, facing: 0 },
        },
        ball: { x: 52, y: 30, z: 2, vx: 2, vy: 1, owner: 0 },
      },
    ],
  });
  const view = Replay.prepareView(clip);
  assert.ok(view);
  assert.equal(Replay.duration(clip), 1);
  const focus = Replay.applyView(view, clip, 0.5, null);
  const p0 = view.match.players[0];
  assert.ok(Math.abs(p0.x - 11) < 1e-5);
  assert.ok(Math.abs(p0.y - 10) < 1e-5);
  assert.ok(Math.abs(Math.abs(p0.facing) - Math.PI) < 1e-4);
  assert.equal(view.match.players[2].sentOff, true);
  assert.equal(view.match.players[3].yellows, 1);
  assert.equal(view.match.active.length, 21);
  assert.equal(
    view.match.onField[0].length + view.match.onField[1].length,
    view.match.active.length,
  );
  assert.equal(view.match.owner.id, 0);
  assert.ok(Math.abs(view.match.ball.x - 51) < 1e-5);
  assert.ok(Math.abs(view.match.ball.z - 1) < 1e-5);
  assert.equal(focus, 0);

  const early = Replay.applyView(view, clip, 0.1, 2);
  assert.equal(early, 2);
  assert.equal(view.match.players[2].sentOff, false);
  const late = Replay.applyView(view, clip, 0.9, 2);
  assert.equal(late, 0);
  assert.equal(view.match.players[2].sentOff, true);
});

test('view snaps across ball discontinuities and handles edge offsets', () => {
  const clip = syntheticClip({
    frames: [
      {
        t: 0,
        players: { 0: { x: 10, y: 10, facing: 0 } },
        ball: { x: 50, y: 30, z: 0, vx: 1, vy: 0, owner: 0 },
      },
      {
        t: 1,
        players: { 0: { x: 12, y: 10, facing: 0 } },
        ball: { x: 90, y: 30, z: 0, vx: 1, vy: 0, owner: 0 },
      },
    ],
  });
  const view = Replay.prepareView(clip);
  Replay.applyView(view, clip, 0.4, 0);
  assert.equal(view.match.ball.x, 50);
  Replay.applyView(view, clip, 0.8, 0);
  assert.equal(view.match.ball.x, 90);
  Replay.applyView(view, clip, -5, 0);
  assert.equal(view.match.ball.x, 50);
  Replay.applyView(view, clip, 99, 0);
  assert.equal(view.match.ball.x, 90);
});

test('single-frame and empty clips stay finite and safe', () => {
  const clip = syntheticClip({
    frames: [
      {
        t: 5,
        players: { 0: { x: 11, y: 12, facing: 0.5 } },
        ball: { x: 40, y: 34, z: 0, vx: 0, vy: 0, owner: 0 },
      },
    ],
  });
  const view = Replay.prepareView(clip);
  assert.equal(Replay.duration(clip), 0);
  const focus = Replay.applyView(view, clip, 3, 0);
  assert.equal(focus, 0);
  assert.ok(Number.isFinite(view.match.ball.x));
  assert.ok(view.match.active.every((p) => Number.isFinite(p.x + p.y + p.facing)));
  assert.equal(Replay.prepareView(null), null);
  assert.equal(Replay.applyView(null, clip, 0, 0), 0);
  const empty = { ...clip, times: new Float64Array(0) };
  assert.equal(Replay.duration(empty), 0);
  assert.equal(Replay.applyView(view, empty, 0, 0), 0);
});

test('applyView clamps and exposes a valid selected player', () => {
  const clip = syntheticClip({
    frames: [
      {
        t: 0,
        active: allMask() & ~1,
        players: { 1: { x: 15, y: 15, facing: 1 } },
        ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, owner: -1 },
      },
      {
        t: STEP,
        active: allMask() & ~1,
        players: { 1: { x: 15, y: 15, facing: 1 } },
        ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, owner: -1 },
      },
    ],
  });
  const view = Replay.prepareView(clip);
  const focus = Replay.applyView(view, clip, 0, 0);
  assert.equal(focus, 1);
  assert.equal(view.match.players[1].sentOff, false);
  assert.ok(Number.isFinite(view.match.players[1].x));
});
