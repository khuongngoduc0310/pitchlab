/* PitchLab | Passive match recording and analysis. Match time is in seconds.
   Stored positions are always in pitch coordinates, regardless of the viewer. */
(function (root) {
  'use strict';
  const HZ = 30,
    STRIDE = 6,
    CHUNK = 512,
    FIELDS = 5,
    COUNT = 22;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const spot = (p) => ({ x: p.x, y: p.y });
  const local = (s, p) => (s ? { x: 105 - p.x, y: 68 - p.y } : p);
  const inArea = (p) => p.x >= 88.5 && Math.abs(p.y - 34) <= 20.16;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const toGoal = (p) => Math.hypot(105 - p.x, 34 - p.y);
  const inWindow = (t, q) => t >= (q.start ?? 0) && t < (q.end ?? Infinity);
  const matches = (id, q) => Math.floor(id / 11) === q.side && (q.player == null || q.player === id);
  const hasShot = (p) => !!p.shot;
  const isAssist = (p) => p.shot?.result === 'goal';
  const completed = (p) => p.outcome === 'Complete';

  class Recorder {
    constructor() {
      this.frames = [];
      this.samples = 0;
      this.liveTicks = 0;
      this.base = new Float64Array(COUNT);
      this.touches = [];
      this.losses = [];
      this.passes = [];
      this.pending = null;
      this.loosePass = null;
      this.lastPass = null;
      this.started = -100;
    }
    // Cut spans on changes of control and breaks in play. This prevents the
    // last fraction of a live sample from being counted against the next owner.
    beforeMove(m) {
      const at = m.ticks - 1;
      const owner = m.ball.owner ?? -1;
      if (at - this.started >= STRIDE || at !== this.until || this.owner !== owner || this.side !== m.side) {
        const index = this.samples++ % CHUNK;
        if (!index)
          this.frames.push({
            count: 0,
            start: new Uint32Array(CHUNK),
            ticks: new Uint8Array(CHUNK),
            side: new Uint8Array(CHUNK),
            owner: new Int8Array(CHUNK),
            missing: new Uint32Array(CHUNK),
            data: new Float32Array(CHUNK * COUNT * FIELDS),
          });
        const f = this.frames.at(-1);
        this.index = index;
        this.frame = f;
        this.offset = index * COUNT * FIELDS;
        f.count++;
        f.start[index] = this.started = at;
        f.owner[index] = this.owner = owner;
        f.side[index] = this.side = m.side;
        let j = this.offset;
        for (const p of m.players) {
          if (p.sentOff) f.missing[index] |= 1 << p.id;
          f.data[j++] = p.x;
          f.data[j++] = p.y;
          f.data[j++] = p.anchor.x;
          f.data[j++] = p.anchor.y;
          this.base[p.id] = p.metres;
          j++;
        }
      }
      this.until = m.ticks;
      this.frame.ticks[this.index]++;
      this.liveTicks++;
    }
    afterMove(m) {
      // Distance comes from movement, not the jump between two sampled points.
      let j = this.offset + 4;
      for (const p of m.players) {
        this.frame.data[j] = p.metres - this.base[p.id];
        j += FIELDS;
      }
    }
    launch(m, p, option, pressure) {
      this.loosePass = null;
      if (option.type === 'shot') {
        if (this.lastPass?.receiver === p.id && this.lastPass.from !== p.id && !option.penalty)
          this.lastPass.shot = m.shotLog.at(-1);
        this.lastPass = null;
        return;
      }
      const f = m.ball.flight;
      const pass = {
        id: this.passes.length,
        side: p.s,
        t: m.t,
        half: m.half,
        from: p.id,
        to: f.to,
        origin: spot(m.ball),
        intended: spot(f),
        endpoint: null,
        receiver: null,
        outcome: 'In flight',
        pressure,
        chance: option.chance,
        why: option.why,
        influence: option.influence,
        phase: option.context?.phase || m.attackPhase,
        role: option.context?.role || m.role(p, true),
        instruction: p.ip.v.passing + ' · ' + p.ip.v.risk,
        type: option.restart || option.delivery || 'Pass',
        ...(option.weight && {
          weight: option.weight,
          oneTouch: !!option.oneTouch,
          speed: Math.hypot(m.ball.vx, m.ball.vy),
          weightError: f.weightError,
          directionError: f.directionError,
          projected: spot(f.projected),
        }),
        ...(option.route && { run: option.route.kind, combination: option.route.link || null }),
        cross: !!option.crossing,
        outlet: !!option.breakout,
        plannedLength: distance(p, f),
        lostAt: null,
        shot: null,
      };
      this.pending = pass;
      this.passes.push(pass);
      this.lastPass = null;
    }
    finish(m, outcome, receiver = null) {
      if (!this.pending) return;
      const pass = this.pending;
      pass.outcome = outcome;
      pass.receiver = receiver;
      pass.endpoint = spot(m.ball);
      pass.ended = m.t;
      this.pending = null;
      if (outcome === 'Complete') this.lastPass = pass;
    }
    loss(m, id, pass) {
      if (id == null || m.players[id].s !== m.side) return;
      if (pass) pass.lostAt = m.t;
      this.losses.push({ id, t: m.t, pass: pass?.id ?? null, ...spot(m.ball) });
    }
    receive(m, p, f, restart) {
      const changed = m.side !== p.s;
      const regain = changed && !restart;
      this.lastPass = null;
      const pass = f?.kind === 'pass' ? this.pending : null;
      if (pass) this.finish(m, changed ? 'Intercepted' : 'Complete', p.id);
      this.touches.push({
        t: m.t,
        id: p.id,
        regain,
        pass: pass && !changed ? pass.id : null,
        ...spot(p),
        anchor: spot(p.anchor),
      });
      if (regain && f?.kind !== 'shot') {
        const source = pass ?? this.loosePass;
        this.loss(m, source?.from ?? f?.lostBy ?? m.ball.owner, source);
      }
      this.loosePass = null;
    }
    loose(m, by) {
      if (this.pending) {
        // Contact ends the pass. Wait for control or a restart to decide
        // whether the passing team actually lost the ball.
        this.loosePass = this.pending;
        const glancing = by.lastControl?.t === m.t && by.lastControl.outcome === 'deflected';
        this.finish(m, by.s === m.side && !glancing ? 'Heavy touch' : 'Deflected', by.id);
      }
      this.lastPass = null;
    }
    stop(m, name, side) {
      const pass = this.pending ?? this.loosePass;
      if (side !== m.side && !['Half-time', 'Full-time', 'Goal'].includes(name))
        this.loss(m, pass?.from ?? m.ball.flight?.lostBy, pass);
      this.finish(m, name);
      this.loosePass = null;
      this.lastPass = null;
    }
    // All windows are half-open. Subtract overlap in ticks to split a sample
    // exactly when the range handle crosses its interior.
    visit(q, fn) {
      const start = (q.start ?? 0) * HZ,
        end = (q.end ?? Infinity) * HZ;
      const lo = q.player ?? q.side * 11,
        hi = q.player == null ? lo + 11 : lo + 1;
      const mode = q.mode || 'all';
      if (Math.floor(lo / 11) !== q.side) return;
      for (const block of this.frames) {
        const { data, count, ticks, owner, side } = block;
        if (block.start[0] >= end) break;
        if (block.start[count - 1] + ticks[count - 1] <= start) continue;
        for (let i = 0; i < count; i++) {
          const at = block.start[i];
          if (at >= end) break;
          const weight = Math.min(at + ticks[i], end) - Math.max(at, start);
          if (weight <= 0 || (mode === 'in' && side[i] !== q.side) || (mode === 'out' && side[i] === q.side))
            continue;
          let j = (i * COUNT + lo) * FIELDS;
          for (let id = lo; id < hi; id++, j += FIELDS) {
            if (block.missing[i] & (1 << id)) continue;
            if (mode === 'ball' && owner[i] !== id) continue;
            fn(
              id,
              data[j],
              data[j + 1],
              data[j + 2],
              data[j + 3],
              weight / HZ,
              (data[j + 4] * weight) / ticks[i],
            );
          }
        }
      }
    }
  }

  // An elapsed-seconds range includes added time in the relevant half. For
  // full coverage include events created exactly on the latest observed tick.
  function range(m, period = 'all', start = 0, end = m.t) {
    const cut = m.duration / 2 + m.firstAdded,
      until = m.t + 0.000001;
    if (period === 'first') return { start: 0, end: m.half === 1 ? until : cut };
    if (period === 'second') return { start: m.half === 1 ? until : cut, end: until };
    if (period === 'custom') return { start, end: end >= m.t ? until : end };
    return { start: 0, end: until };
  }

  function heat(rec, q) {
    const grid = new Float32Array(106 * 69);
    const thirds = [0, 0, 0],
      lanes = [0, 0, 0];
    const eventMap = q.mode === 'receive' || q.mode === 'recover';
    let weight = 0,
      xSum = 0,
      ySum = 0,
      travel = 0,
      drift = 0,
      touches = 0,
      receptions = 0,
      finalThirdReceptions = 0,
      box = 0,
      boxTime = 0,
      width = 0,
      live = 0;
    const put = (x, y, w) => {
      x = clamp(x, 0, 105);
      y = clamp(y, 0, 68);
      const i = Math.floor(x),
        j = Math.floor(y),
        fx = x - i,
        fy = y - j;
      const k = j * 106 + i;
      grid[k] += w * (1 - fx) * (1 - fy);
      if (fx) grid[k + 1] += w * fx * (1 - fy);
      if (fy) grid[k + 106] += w * (1 - fx) * fy;
      if (fx && fy) grid[k + 107] += w * fx * fy;
      const u = q.side ? 105 - x : x,
        v = q.side ? 68 - y : y;
      thirds[Math.min(2, Math.floor(u / 35))] += w;
      lanes[v < 17 ? 0 : v < 51 ? 1 : 2] += w;
      width += w * Math.abs(v - 34);
      if (inArea({ x: u, y: v })) boxTime += w;
      weight += w;
      xSum += x * w;
      ySum += y * w;
    };
    if (!eventMap)
      rec.visit(q, (id, x, y, ax, ay, dt, metres) => {
        travel += metres;
        live += dt;
        drift += Math.hypot(ax - x, ay - y) * dt;
        put(q.anchors ? ax : x, q.anchors ? ay : y, dt);
      });
    for (const e of rec.touches) {
      if (!matches(e.id, q) || !inWindow(e.t, q) || q.mode === 'out') continue;
      if ((q.mode === 'receive' && e.pass == null) || (q.mode === 'recover' && !e.regain)) continue;
      touches++;
      const position = local(q.side, e);
      if (e.pass != null) {
        receptions++;
        if (position.x >= 70) finalThirdReceptions++;
      }
      if (inArea(position)) box++;
      if (eventMap) put(e.x, e.y, 1);
    }
    return {
      grid,
      weight,
      travel,
      live,
      mean: weight ? { x: xSum / weight, y: ySum / weight } : null,
      thirds,
      lanes,
      touches,
      receptions,
      finalThirdReceptions,
      box,
      boxTime,
      width: weight ? width / weight : 0,
      drift: live ? drift / live : 0,
      eventMap,
    };
  }

  function describe(p, ball) {
    const end = p.endpoint || spot(ball);
    const a = local(p.side, p.origin),
      b = local(p.side, end);
    const gain = toGoal(a) - toGoal(b),
      complete = completed(p);
    const length = distance(a, b);
    return {
      ...p,
      endpoint: end,
      complete,
      length,
      progressive: complete && gain >= (a.x >= 70 ? 5 : 10),
      finalThird: complete && a.x < 70 && b.x >= 70,
      intoBox: complete && !inArea(a) && inArea(b),
      direction: b.x - a.x > 3 ? 'forward' : a.x - b.x > 3 ? 'backward' : 'lateral',
      band: length < 12 ? 'short' : length < 25 ? 'medium' : 'long',
      pressured: p.pressure >= 0.5,
      lost: p.lostAt != null,
      key: hasShot(p),
      assist: isAssist(p),
      xa: p.shot?.xG ?? 0,
    };
  }
  function passes(m, q) {
    const list = [];
    for (const p of m.analytics.passes) {
      if (p.side !== q.side || !inWindow(p.t, q)) continue;
      const other = completed(p) ? p.receiver : p.to;
      if (q.view === 'receive' && (!completed(p) || !matches(p.receiver, q))) continue;
      if (
        q.view === 'network' &&
        (!completed(p) || (q.player != null && p.from !== q.player && p.receiver !== q.player))
      )
        continue;
      if (q.view !== 'network' && q.view !== 'receive' && !matches(p.from, q)) continue;
      if (q.partner != null) {
        if (q.view === 'network') {
          if (p.from !== q.partner && other !== q.partner) continue;
        } else if ((q.view === 'receive' ? p.from : other) !== q.partner) continue;
      }
      const row = describe(p, m.ball);
      if (
        (q.outcome === 'complete' && !row.complete) ||
        (q.outcome === 'failed' && (row.complete || !p.endpoint))
      )
        continue;
      if ((q.direction && row.direction !== q.direction) || (q.length && row.band !== q.length)) continue;
      if (q.phase && row.phase !== q.phase) continue;
      if (q.delivery && p.type !== q.delivery) continue;
      if (q.tag && !row[q.tag]) continue;
      list.push(row);
    }
    return list;
  }
  function totals(list) {
    const results = {
      count: list.length,
      complete: 0,
      progressive: 0,
      intoBox: 0,
      finalThird: 0,
      key: 0,
      assist: 0,
      xa: 0,
      pressured: 0,
      pressComplete: 0,
      length: 0,
      cross: 0,
      failed: 0,
      lost: 0,
      partnership: null,
    };
    const pairs = new Map();
    for (const p of list) {
      for (const k of [
        'complete',
        'progressive',
        'intoBox',
        'finalThird',
        'key',
        'assist',
        'pressured',
        'cross',
        'lost',
      ])
        if (p[k]) results[k]++;
      if (p.pressured && p.complete) results.pressComplete++;
      results.length += p.length;
      results.xa += p.xa;
      if (!p.complete && p.endpoint && p.outcome !== 'In flight') results.failed++;
      if (p.complete && p.from !== p.receiver) {
        const a = Math.min(p.from, p.receiver),
          b = Math.max(p.from, p.receiver);
        const pair = pairs.get(a * COUNT + b) || { a, b, n: 0 };
        pair.n++;
        pairs.set(a * COUNT + b, pair);
        if (pair.n > (results.partnership?.n || 0)) results.partnership = pair;
      }
    }
    results.length /= Math.max(1, list.length);
    return results;
  }
  function network(rec, q, list) {
    const points = new Map(),
      edges = new Map();
    rec.visit({ ...q, player: null, mode: q.position || 'in' }, (id, x, y, ax, ay, dt) => {
      let node = points.get(id);
      if (!node) {
        node = { id, x: 0, y: 0, weight: 0, sent: 0, received: 0 };
        points.set(id, node);
      }
      node.x += x * dt;
      node.y += y * dt;
      node.weight += dt;
    });
    for (const node of points.values()) {
      node.x /= node.weight;
      node.y /= node.weight;
    }
    for (const p of list) {
      if (!p.complete) continue;
      const a = points.get(p.from),
        b = points.get(p.receiver);
      if (!a || !b) continue;
      a.sent++;
      b.received++;
      if (a === b) continue;
      const key = a.id * COUNT + b.id;
      let edge = edges.get(key);
      if (!edge) {
        edge = { from: a.id, to: b.id, n: 0 };
        edges.set(key, edge);
      }
      edge.n++;
    }
    return { nodes: [...points.values()], edges: [...edges.values()].sort((a, b) => b.n - a.n) };
  }
  // Rotate both ends of the real flight into the same goal-up pitch coordinates.
  // A save ends at contact unless a parry carried on across the line for a goal.
  function shotPath(shot) {
    return [shot, shot.via, shot.end].filter(Boolean).map((p) => {
      const at = local(shot.side, p);
      return { x: at.y, y: 105 - at.x };
    });
  }
  const api = { Recorder, range, heat, passes, network, totals, local, shotPath };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchAnalytics = api;
})(globalThis);
