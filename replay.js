/* PitchLab | Recorded visual replays. Reads match state only; never steps or mutates a match. */
(function (root) {
  'use strict';
  const COUNT = 22;
  const DEFAULT_SECONDS = 12;
  const HZ = 30;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  function wrapAngle(angle) {
    while (angle > Math.PI) angle -= 2 * Math.PI;
    while (angle < -Math.PI) angle += 2 * Math.PI;
    return angle;
  }

  function normalizeAngle(angle) {
    let a = angle;
    if (!Number.isFinite(a)) return 0;
    a %= 2 * Math.PI;
    if (a > Math.PI) a -= 2 * Math.PI;
    if (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  function rosterOf(match) {
    return match.players.slice(0, COUNT).map((p) => ({
      id: p.id,
      s: p.s,
      n: p.n,
      last: p.last,
      name: p.name,
      playerId: p.playerId == null ? null : p.playerId,
    }));
  }

  class Recorder {
    constructor({ seconds = DEFAULT_SECONDS, hz = HZ } = {}) {
      this.seconds = seconds;
      this.hz = hz;
      this.capacity = Math.max(2, Math.round(seconds * hz));
      this.times = new Float64Array(this.capacity);
      this.pos = new Float32Array(this.capacity * COUNT * 3);
      this.active = new Uint32Array(this.capacity);
      this.yellow = new Uint32Array(this.capacity);
      this.ball = new Float32Array(this.capacity * 6);
      this.flight = new Uint8Array(this.capacity);
      // One immutable description per delivery. Positions stay in the ring buffer.
      this.delivery = new Array(this.capacity);
      this.lastFlight = null;
      this.pass = null;
      this.next = 0;
      this.count = 0;
      this.roster = null;
    }

    attach(match) {
      this.roster = rosterOf(match);
      this.clear();
      return this;
    }

    clear() {
      this.next = 0;
      this.count = 0;
      this.lastFlight = this.pass = null;
      this.delivery.fill(null);
    }

    get length() {
      return this.count;
    }

    slotAt(i) {
      return (this.next - this.count + i + this.capacity * 2) % this.capacity;
    }

    span() {
      if (this.count < 2) return 0;
      const first = this.times[this.slotAt(0)];
      const last = this.times[this.slotAt(this.count - 1)];
      return Math.max(0, last - first);
    }

    push(match) {
      if (!match || !match.players || !match.ball) return this;
      if (!this.roster) this.roster = rosterOf(match);
      const slot = this.next;
      const pbase = slot * COUNT * 3;
      let active = 0,
        yellow = 0;
      for (let i = 0; i < COUNT; i++) {
        const p = match.players[i];
        const at = pbase + i * 3;
        if (!p) {
          this.pos[at] = 0;
          this.pos[at + 1] = 0;
          this.pos[at + 2] = 0;
          continue;
        }
        this.pos[at] = p.x;
        this.pos[at + 1] = p.y;
        this.pos[at + 2] = p.facing || 0;
        if (!p.sentOff) active |= 1 << i;
        if (p.yellows > 0) yellow |= 1 << i;
      }
      this.active[slot] = active;
      this.yellow[slot] = yellow;
      const b = match.ball;
      const bo = slot * 6;
      this.ball[bo] = b.x;
      this.ball[bo + 1] = b.y;
      this.ball[bo + 2] = b.z || 0;
      this.ball[bo + 3] = b.vx || 0;
      this.ball[bo + 4] = b.vy || 0;
      const owner = b.owner == null ? (match.owner ? match.owner.id : -1) : b.owner;
      this.ball[bo + 5] = owner == null ? -1 : owner;
      this.flight[slot] = b.flight ? 1 : 0;
      if (this.lastFlight !== b.flight) {
        this.lastFlight = b.flight;
        this.pass = b.flight
          ? Object.freeze({ from: b.flight.from, to: b.flight.to, kind: b.flight.kind })
          : null;
      }
      this.delivery[slot] = this.pass;
      this.times[slot] = match.t;
      this.next = (slot + 1) % this.capacity;
      if (this.count < this.capacity) this.count++;
      return this;
    }

    clip(meta = {}) {
      const n = this.count;
      if (!n || !this.roster) return null;
      const start = this.slotAt(0);
      const times = new Float64Array(n);
      const pos = new Float32Array(n * COUNT * 3);
      const active = new Uint32Array(n);
      const yellow = new Uint32Array(n);
      const ball = new Float32Array(n * 6);
      const flight = new Uint8Array(n);
      const delivery = new Array(n);
      for (let i = 0; i < n; i++) {
        const slot = (start + i) % this.capacity;
        times[i] = this.times[slot];
        const pfrom = slot * COUNT * 3;
        const pto = i * COUNT * 3;
        for (let j = 0; j < COUNT * 3; j++) pos[pto + j] = this.pos[pfrom + j];
        active[i] = this.active[slot];
        yellow[i] = this.yellow[slot];
        const bfrom = slot * 6;
        const bto = i * 6;
        for (let j = 0; j < 6; j++) ball[bto + j] = this.ball[bfrom + j];
        flight[i] = this.flight[slot];
        delivery[i] = this.delivery[slot];
      }
      return {
        times,
        pos,
        active,
        yellow,
        ball,
        flight,
        delivery,
        roster: this.roster.map((r) => ({ ...r })),
        meta: { ...meta },
      };
    }
  }

  function duration(clip) {
    if (!clip || !clip.times || clip.times.length < 2) return 0;
    return Math.max(0, clip.times[clip.times.length - 1] - clip.times[0]);
  }

  function prepareView(clip) {
    if (!clip || !clip.times || !clip.times.length || !clip.roster) return null;
    const players = clip.roster.slice(0, COUNT).map((r, i) => ({
      id: r.id ?? i,
      s: r.s,
      n: r.n,
      last: r.last,
      name: r.name,
      playerId: r.playerId == null ? undefined : r.playerId,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 0,
      sentOff: false,
      yellows: 0,
    }));
    return {
      match: {
        players,
        active: [],
        onField: [[], []],
        ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, owner: null, flight: null, exposure: 0 },
        owner: null,
        side: 0,
        ended: false,
        stop: null,
        restartKick: null,
        defence: null,
        roleSpacing: false,
        attackPicture: null,
      },
      flight: {},
      focus: 0,
    };
  }

  function locate(times, at) {
    const n = times.length;
    if (n <= 1 || at <= times[0]) return { a: 0, b: n > 1 ? 1 : 0, alpha: 0 };
    if (at >= times[n - 1]) return { a: n - 1, b: n - 1, alpha: 0 };
    let lo = 0,
      hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= at) lo = mid;
      else hi = mid;
    }
    const span = times[hi] - times[lo];
    return {
      a: lo,
      b: hi,
      alpha: span > 0 ? clamp((at - times[lo]) / span, 0, 1) : 0,
    };
  }

  function applyView(view, clip, offsetSeconds, focusId) {
    if (!view || !clip || !clip.times || !clip.times.length) return 0;
    const m = view.match;
    const n = clip.times.length;
    const t0 = clip.times[0];
    const total = duration(clip);
    const target = t0 + clamp(Number.isFinite(offsetSeconds) ? offsetSeconds : 0, 0, total);
    const { a, b, alpha } = locate(clip.times, target);
    const nearest = alpha >= 0.5 ? b : a;
    const maskA = clip.active[a];
    const maskB = clip.active[b];
    const maskN = clip.active[nearest];
    const yellowN = clip.yellow[nearest];
    const pbaseA = a * COUNT * 3;
    const pbaseB = b * COUNT * 3;
    const pbaseN = nearest * COUNT * 3;
    m.active.length = 0;
    m.onField[0].length = 0;
    m.onField[1].length = 0;
    for (let i = 0; i < COUNT; i++) {
      const p = m.players[i];
      if (!p) continue;
      const bit = 1 << i;
      const actA = (maskA & bit) !== 0;
      const actB = (maskB & bit) !== 0;
      const actN = (maskN & bit) !== 0;
      const ia = pbaseA + i * 3;
      const ib = pbaseB + i * 3;
      const inear = pbaseN + i * 3;
      const moved = Math.hypot(clip.pos[ib] - clip.pos[ia], clip.pos[ib + 1] - clip.pos[ia + 1]);
      if (actA && actB && a !== b && moved < 5) {
        p.x = clip.pos[ia] + (clip.pos[ib] - clip.pos[ia]) * alpha;
        p.y = clip.pos[ia + 1] + (clip.pos[ib + 1] - clip.pos[ia + 1]) * alpha;
        p.facing = normalizeAngle(clip.pos[ia + 2] + wrapAngle(clip.pos[ib + 2] - clip.pos[ia + 2]) * alpha);
      } else if (actN) {
        p.x = clip.pos[inear];
        p.y = clip.pos[inear + 1];
        p.facing = normalizeAngle(clip.pos[inear + 2]);
      } else {
        p.x = clip.pos[inear];
        p.y = clip.pos[inear + 1];
        p.facing = normalizeAngle(clip.pos[inear + 2]);
      }
      p.sentOff = !actN;
      p.yellows = yellowN & bit ? 1 : 0;
      if (!p.sentOff) {
        m.active.push(p);
        m.onField[p.s === 1 ? 1 : 0].push(p);
      }
    }

    const boA = a * 6;
    const boB = b * 6;
    const boN = nearest * 6;
    const ownerA = clip.ball[boA + 5];
    const ownerB = clip.ball[boB + 5];
    const flightA = clip.flight[a];
    const flightB = clip.flight[b];
    const jump = Math.hypot(clip.ball[boB] - clip.ball[boA], clip.ball[boB + 1] - clip.ball[boA + 1]);
    const snap =
      a === b ||
      ownerA !== ownerB ||
      flightA !== flightB ||
      jump > 8 ||
      clip.delivery?.[a] !== clip.delivery?.[b];
    const ball = m.ball;
    if (snap) {
      ball.x = clip.ball[boN];
      ball.y = clip.ball[boN + 1];
      ball.z = clip.ball[boN + 2];
      ball.vx = clip.ball[boN + 3];
      ball.vy = clip.ball[boN + 4];
    } else {
      ball.x = clip.ball[boA] + (clip.ball[boB] - clip.ball[boA]) * alpha;
      ball.y = clip.ball[boA + 1] + (clip.ball[boB + 1] - clip.ball[boA + 1]) * alpha;
      ball.z = clip.ball[boA + 2] + (clip.ball[boB + 2] - clip.ball[boA + 2]) * alpha;
      ball.vx = clip.ball[boA + 3];
      ball.vy = clip.ball[boA + 4];
    }
    const ownerId = clip.ball[boN + 5];
    const owner =
      ownerId >= 0 && m.players[ownerId] && !m.players[ownerId].sentOff ? m.players[ownerId] : null;
    m.owner = owner;
    ball.owner = owner ? owner.id : null;
    ball.flight = clip.flight[nearest] ? clip.delivery?.[nearest] || view.flight : null;
    // Rebuild history from the clip when scrubbing or seeking in either direction.
    ball.trail = [];
    if (ball.flight && clip.delivery) {
      for (let i = nearest - 1; i >= 0 && i >= nearest - 6 && clip.delivery[i] === ball.flight; i--) {
        const j = i * 6;
        ball.trail.unshift({ x: clip.ball[j], y: clip.ball[j + 1], z: clip.ball[j + 2] });
      }
    }
    ball.exposure = 0;

    let focus = focusId;
    if (!Number.isInteger(focus) || !m.players[focus] || m.players[focus].sentOff)
      focus = owner ? owner.id : m.active.length ? m.active[0].id : 0;
    view.focus = focus;
    return focus;
  }

  const api = { COUNT, Recorder, prepareView, applyView, duration };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchReplay = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
