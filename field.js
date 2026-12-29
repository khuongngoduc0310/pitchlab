(function () {
  'use strict';
  const isNode = typeof module === 'object' && module.exports;
  const { W, H, dist, local, Spacing } = isNode ? require('./engine.js') : window.PitchLab;
  const api = isNode ? module.exports : window.PitchLab;
  const ink = ['#8bc4ff', '#ff9a78'],
    accent = '#c7ff62';
  const kits = [
    ['#478dff', '#2567ed', '#1546b6'],
    ['#ff8060', '#f55238', '#bd3024'],
  ];
  const clubKits = [
    ['#ffffff', '#f9fbff', '#c5d3e7'],
    ['#1658be', '#b51d4e', '#164997'],
  ];
  // Rendering consumes two adjacent simulation ticks. Keep the previous values here,
  // never on the engine objects or in the recorded match.
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  const mix = (a, b, t) => a + (b - a) * t;
  const angleMix = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  const lookOf = (p) => (Number.isFinite(p.lookAngle) ? p.lookAngle : p.facing);
  function movementInfo(p) {
    const speed = Math.hypot(p.vx || 0, p.vy || 0);
    const degrees = (a) => Math.round((Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI);
    return {
      mode: p.motionMode || (speed > 0.15 ? 'moving' : 'idle'),
      speed,
      look: Number.isFinite(p.lookAngle) ? degrees(p.lookAngle - p.facing) : null,
      travel: speed > 0.15 ? degrees(Math.atan2(p.vy, p.vx) - p.facing) : null,
      turn: Number.isFinite(p.turnRate) ? p.turnRate : 0,
    };
  }
  const showMovement = (layers) => layers.mode === 'analysis' && layers.options && !layers.defence;
  const shirtSize = (width) => clamp(width * 0.01345, 6.55, 15);
  const shirtFloor = (width) => {
    const base = shirtSize(width);
    const scale = width / 115;
    return Math.max(1.85, Math.min(base * 0.52, scale * 0.8));
  };
  const COMPACT_RADIUS = 8;
  const NUMBER_RADIUS = 4;
  const lift = 0.63;
  function makeMotion() {
    const positions = new Float64Array(22 * 4);
    const trail = [];
    let previous = null;
    function clear() {
      previous = null;
      trail.length = 0;
    }
    function capture(m) {
      const b = m.ball;
      if (
        previous?.match !== m ||
        previous.ticks + 1 !== m.ticks ||
        previous.flight !== b.flight ||
        !b.flight ||
        m.stop ||
        m.restartKick
      )
        trail.length = 0;
      if (b.flight) {
        if (trail.length === 6) trail.shift();
        trail.push({ x: b.x, y: b.y, z: b.z });
      }
      for (const p of m.active) {
        const i = 4 * p.id;
        positions[i] = p.x;
        positions[i + 1] = p.y;
        positions[i + 2] = p.facing;
        positions[i + 3] = lookOf(p);
      }
      previous = {
        match: m,
        ticks: m.ticks,
        half: m.half,
        active: m.active,
        stop: m.stop,
        restart: m.restartKick,
        owner: b.owner,
        flight: b.flight,
        x: b.x,
        y: b.y,
        z: b.z,
        positions,
        trail,
      };
    }
    function before(m) {
      const a = previous;
      if (
        !a ||
        m !== a.match ||
        m.ticks !== a.ticks + 1 ||
        m.ended ||
        m.half !== a.half ||
        m.active !== a.active ||
        m.stop !== a.stop ||
        m.restartKick !== a.restart ||
        m.ball.owner !== a.owner ||
        m.ball.flight !== a.flight ||
        dist(m.ball, a) > 2.5
      )
        return null;
      return a;
    }
    return { capture, clear, before };
  }

  // Project world coordinates once. A crowded shirt shrinks symmetrically about
  // its true centre. Hit tests, team links and arrows all use that same centre.
  function project(m, width, previous = null, alpha = 1) {
    const scale = width / 115,
      r = shirtSize(width),
      floor = shirtFloor(width);
    const byId = [],
      active = [];
    const t = clamp(alpha, 0, 1);
    for (const p of m.active) {
      let { x, y, facing } = p;
      let lookAngle = lookOf(p);
      if (previous && t < 1) {
        const a = previous.positions,
          i = p.id * 4;
        if (Math.hypot(x - a[i], y - a[i + 1]) < 1) {
          x = mix(a[i], x, t);
          y = mix(a[i + 1], y, t);
          facing = angleMix(a[i + 2], facing, t);
          lookAngle = angleMix(a[i + 3], lookAngle, t);
        }
      }
      const q = { p, x: (x + 5) * scale, y: (y + 4) * scale, facing, lookAngle, r };
      for (const other of active) {
        const dx = q.x - other.x,
          dy = q.y - other.y;
        if (Math.abs(dx) > 2.2 * r || Math.abs(dy) > 2.2 * r) continue;
        const cap = Math.max(floor, Math.sqrt(dx * dx + dy * dy) * 0.47);
        q.r = Math.min(q.r, cap);
        other.r = Math.min(other.r, cap);
      }
      byId[p.id] = q;
      active.push(q);
    }
    const b = m.ball;
    const value = (key) => (previous && t < 1 ? mix(previous[key], b[key], t) : b[key]);
    const z = Math.max(0, value('z') || 0);
    const ball = {
      x: (value('x') + 5) * scale,
      y: (value('y') + 4) * scale,
      z,
      r: clamp(width * 0.0079, 4, 7.6) * (1 + Math.min(7, z) * 0.085),
    };
    const owner = byId[b.owner];
    ball.iconX = ball.x;
    ball.iconY = ball.y;
    if (owner) dockBall(ball, owner, active, width, (width * 76) / 115);
    ball.ground = ball.iconY;
    ball.iconY -= z * scale * lift;
    return { active, byId, ball, scale, width, height: (width * 76) / 115 };
  }

  // Keep a carried ball readable without moving the player. Free balls, passes
  // and shots always keep their actual ground contact and vertical projection.
  function dockBall(ball, owner, active, width, height) {
    const dir = Math.atan2(ball.y - owner.y, ball.x - owner.x);
    const reach = Math.max(dist(owner, ball), owner.r + ball.r + 1.7);
    let best = Infinity;
    for (const turn of [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2, -1.6, 1.6, -2.1, 2.1, -2.6, 2.6, Math.PI]) {
      const x = owner.x + Math.cos(dir + turn) * reach,
        y = owner.y + Math.sin(dir + turn) * reach;
      let cost = Math.abs(turn) + 8 * Math.max(0, ball.r + 2 - Math.min(x, y, width - x, height - y));
      for (const q of active) {
        if (q === owner) continue;
        const gap = q.r + ball.r + 1.8;
        if (Math.abs(q.x - x) < gap && Math.abs(q.y - y) < gap)
          cost += 4 * Math.max(0, gap - Math.hypot(q.x - x, q.y - y));
      }
      if (cost < best) {
        best = cost;
        ball.iconX = x;
        ball.iconY = y;
        if (!cost) break;
      }
    }
  }

  // The set-piece editor is a schematic with separated shirt numbers.
  // Never use this layout for the live pitch or a recorded replay.
  function spaceMarkers(markers, gap, wall, passes) {
    if (wall.length > 1) {
      const row = wall.map((id) => markers.find((m) => m.p.id === id));
      const first = row[0],
        last = row.at(-1);
      const cx = (first.x + last.x) / 2,
        cy = (first.y + last.y) / 2;
      const angle = Math.atan2(last.y - first.y, last.x - first.x);
      row.forEach((v, i) => {
        const offset = (i - (row.length - 1) / 2) * gap;
        v.x = cx + offset * Math.cos(angle);
        v.y = cy + offset * Math.sin(angle);
        v.fixed = true;
      });
    }
    for (let k = 0; k < passes; k++)
      for (let i = 0; i < markers.length; i++)
        for (let j = i + 1; j < markers.length; j++) {
          const a = markers[i],
            b = markers[j];
          const x = a.x - b.x,
            y = a.y - b.y;
          if (Math.abs(x) >= gap || Math.abs(y) >= gap || (a.fixed && b.fixed)) continue;
          const d = Math.hypot(x, y);
          if (d >= gap) continue;
          const shift = (gap - d) / (a.fixed || b.fixed ? 1 : 2);
          const sx = d ? (shift * x) / d : shift,
            sy = d ? (shift * y) / d : 0;
          if (!a.fixed) {
            a.x += sx;
            a.y += sy;
          }
          if (!b.fixed) {
            b.x -= sx;
            b.y -= sy;
          }
        }
  }
  api.spaceMarkers = spaceMarkers;
  function contextNames(m, scene, focus, layers) {
    const names = new Map();
    if (layers.names === 'off') return names;
    const add = (id, role) => {
      if (scene.byId[id] && !names.has(id)) names.set(id, role);
    };
    const owner = scene.byId[m.ball.owner],
      f = m.ball.flight;
    if (owner) add(owner.p.id, 'owner');
    if (layers.pinned || layers.mode === 'analysis') add(focus, 'focus');
    if (f) {
      add(f.to, 'receiver');
      if (f.kind !== 'loose') add(f.from, 'passer');
    }
    if (owner && !m.stop && !m.restartKick && !m.ended) {
      let best = 5.5 * scene.scale,
        nearest;
      for (const q of scene.active)
        if (q.p.s !== owner.p.s) {
          const d = dist(q, owner);
          if (d < best) {
            nearest = q.p.id;
            best = d;
          }
        }
      add(nearest, 'opponent');
      if (layers.names === 'auto') {
        const near = scene.active
          .filter((q) => q.p !== owner.p && dist(q.p, owner.p) <= 5.5)
          .sort((a, b) => dist(a.p, owner.p) - dist(b.p, owner.p));
        if (near.length >= 2) {
          const mates = near.filter((q) => q.p.s === owner.p.s).slice(0, 2);
          const rivals = near.filter((q) => q.p.s !== owner.p.s).slice(0, 2);
          for (const q of [...mates, ...rivals]) add(q.p.id, 'other');
        }
      }
    }
    if (m.stop || m.restartKick) add((m.stop || m.restartKick).taker, 'taker');
    if (layers.names === 'all') for (const q of scene.active) add(q.p.id, 'other');
    return names;
  }

  const rect = (x, y, w, h, pad = 0) => ({ x: x - pad, y: y - pad, w: w + 2 * pad, h: h + 2 * pad });
  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const PRIORITY_ROLES = new Set(['owner', 'focus', 'receiver', 'passer', 'opponent', 'taker']);
  function layoutNames(scene, names, measure, slots = new Map(), reserved = []) {
    const { active, byId, ball, width, height } = scene;
    const blocked = active.map((q) => rect(q.x - q.r, q.y - q.r, 2 * q.r, 2 * q.r, q.p.yellows ? 5 : 2));
    blocked.push(
      ...reserved,
      rect(ball.iconX - ball.r, ball.iconY - ball.r, ball.r * 2, ball.r * 2, 4),
      rect(ball.x - 2, ball.y - 2, 4, 4, 2),
    );
    const fits = (b) =>
      b &&
      b.x >= 1 &&
      b.y >= 1 &&
      b.x + b.w < width &&
      b.y + b.h < height &&
      !blocked.some((c) => overlaps(b, c));
    const choose = (id, candidates) => {
      const previous = slots.get(id);
      if (previous != null) {
        const kept = candidates.find((c) => c.slot === previous);
        if (kept && fits(kept.b)) return { ...kept.b, slot: kept.slot, text: kept.text };
      }
      const found = candidates.find((c) => fits(c.b));
      return found ? { ...found.b, slot: found.slot, text: found.text } : null;
    };
    function candidatesFor(x, y, r, role, text) {
      const { w, h } = measure(text);
      const gap = r + 6;
      const mid = clamp(x - w / 2, 2, width - w - 2);
      const out = [];
      const push = (slot, b) => out.push({ slot, b, text });
      push(0, rect(mid, y + gap, w, h));
      push(1, rect(mid, y - gap - h, w, h));
      push(2, rect(x + gap, y - h / 2, w, h));
      push(3, rect(x - gap - w, y - h / 2, w, h));
      if (role === 'other') return out;
      let slot = 4;
      for (const side of [-1, 1]) {
        const left = clamp(mid + side * w * 0.4, 2, width - w - 2);
        push(slot++, rect(left, y + gap, w, h));
        push(slot++, rect(left, y - gap - h, w, h));
        const edge = side < 0 ? x - gap - w : x + gap;
        push(slot++, rect(edge, y - h - 4, w, h));
        push(slot++, rect(edge, y + 4, w, h));
      }
      const offsets = PRIORITY_ROLES.has(role) ? [9, 18, 27, 36, 48, 60, 72] : [9, 18, 27, 36];
      for (const extra of offsets) {
        for (const sign of [-1, 1]) {
          const top = sign < 0 ? y - gap - extra - h : y + gap + extra;
          for (const shift of [0, -0.3, 0.3, -0.6, 0.6])
            push(slot++, rect(clamp(mid + shift * w, 2, width - w - 2), top, w, h));
          const left = sign < 0 ? x - gap - extra - w : x + gap + extra;
          for (const dy of [0, -1, 1, -2, 2])
            push(slot++, rect(left, y - h / 2 + dy * (h + 2), w, h));
        }
      }
      if (PRIORITY_ROLES.has(role)) {
        const x0 = clamp(x - w / 2, 4, width - w - 4);
        const y0 = clamp(y - h / 2, 4, height - h - 4);
        const edges = [
          rect(4, y0, w, h),
          rect(width - w - 4, y0, w, h),
          rect(x0, 4, w, h),
          rect(x0, height - h - 4, w, h),
        ].sort(
          (a, b) =>
            Math.hypot(a.x + a.w / 2 - x, a.y + a.h / 2 - y) -
            Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y),
        );
        edges.forEach((b, i) => push(200 + i, b));
      }
      return out;
    }
    const tags = [];
    for (const [id, role] of names) {
      const q = byId[id];
      if (!q) continue;
      const { p, x, y, r } = q;
      const fullName = (r < NUMBER_RADIUS ? p.n + '  ' : '') + p.last;
      let b = choose(id, candidatesFor(x, y, r, role, fullName));
      if (!b && role !== 'other')
        b = choose(id, candidatesFor(x, y, r, role, '#' + p.n));
      if (!b) continue;
      tags.push({
        ...b,
        id,
        role,
      });
      blocked.push(rect(b.x, b.y, b.w, b.h, 2));
    }
    return tags;
  }

  // Separate helpers also allow checking display geometry without a DOM.
  api.PitchView = { makeMotion, project, contextNames, layoutNames, shirtSize, shirtFloor, movementInfo, showMovement };
  function background(grass, width, height, scale) {
    grass.width = width;
    grass.height = height;
    const g = grass.getContext('2d', { alpha: false });
    g.fillStyle = '#21683e';
    g.fillRect(0, 0, width, height);
    const shade = g.createRadialGradient(
      width * 0.47,
      height * 0.47,
      0,
      width * 0.5,
      height * 0.5,
      width * 0.65,
    );
    shade.addColorStop(0, '#328052');
    shade.addColorStop(0.72, '#216b46');
    shade.addColorStop(1, '#18583f');
    g.fillStyle = shade;
    g.fillRect(0, 0, width, height);
    g.save();
    g.scale(scale, scale);
    g.translate(5, 4);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? 'rgba(190,255,175,.041)' : 'rgba(4,41,22,.075)';
      g.fillRect((W * i) / 16, -4, W / 16, H + 8);
    }
    g.fillStyle = 'rgba(4,34,26,.17)';
    g.fillRect(-5, -4, 115, 4);
    g.fillRect(-5, H, 115, 4);
    g.fillRect(-5, 0, 5, H);
    g.fillRect(W, 0, 5, H);
    g.restore();
    // The turf is generated once per resize. It never touches the match RNG.
    let state = 501;
    const data = g.getImageData(0, 0, width, height);
    for (let i = 0; i < data.data.length; i += 4) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      const n = (state / 4294967296 - 0.5) * 14;
      data.data[i] += n;
      data.data[i + 1] += n;
      data.data[i + 2] += n;
    }
    g.putImageData(data, 0, 0);
    g.save();
    g.scale(scale, scale);
    g.translate(5, 4);
    g.lineWidth = Math.max(0.17, 0.86 / scale);
    g.strokeStyle = 'rgba(228,250,228,.78)';
    g.fillStyle = 'rgba(232,251,231,.9)';
    const arc = (x, y, r, a = 0, b = 2 * Math.PI) => {
      g.beginPath();
      g.arc(x, y, r, a, b);
      g.stroke();
    };
    const dot = (x, y) => {
      g.beginPath();
      g.arc(x, y, 0.26, 0, Math.PI * 2);
      g.fill();
    };
    g.strokeRect(0, 0, W, H);
    g.beginPath();
    g.moveTo(W / 2, 0);
    g.lineTo(W / 2, H);
    g.stroke();
    arc(W / 2, 34, 9.15);
    dot(W / 2, 34);
    for (const side of [0, 1]) {
      g.save();
      if (side) {
        g.translate(W, H);
        g.rotate(Math.PI);
      }
      g.strokeRect(0, 13.84, 16.5, 40.32);
      g.strokeRect(0, 24.84, 5.5, 18.32);
      arc(11, 34, 9.15, -Math.acos(5.5 / 9.15), Math.acos(5.5 / 9.15));
      dot(11, 34);
      arc(0, 0, 1.1, 0, Math.PI / 2);
      arc(0, H, 1.1, -Math.PI / 2, 0);
      g.fillStyle = 'rgba(13,36,28,.46)';
      g.fillRect(-2.75, 30.4, 2.7, 7.8);
      g.fillStyle = 'rgba(217,243,245,.16)';
      g.fillRect(-2.5, 30.34, 2.5, 7.32);
      g.lineWidth = 0.07;
      g.strokeStyle = 'rgba(241,255,255,.62)';
      g.beginPath();
      for (let x = -2.4; x < 0; x += 0.48) {
        g.moveTo(x, 30.34);
        g.lineTo(x, 37.66);
      }
      for (let y = 30.34; y < 37.7; y += 0.46) {
        g.moveTo(-2.5, y);
        g.lineTo(0, y);
      }
      g.stroke();
      g.strokeStyle = '#f1faf5';
      g.lineWidth = 0.21;
      g.strokeRect(-2.5, 30.34, 2.5, 7.32);
      for (const y of [30.34, 37.66]) {
        g.fillStyle = 'white';
        dot(0, y);
      }
      g.restore();
    }
    g.restore();
  }
  function makeField(canvas) {
    const g = canvas.getContext('2d', { alpha: false });
    const grass = document.createElement('canvas');
    let scale = 1,
      ratio = 1,
      width = 0,
      r = 12;
    let hover = -1,
      view = null,
      destroyed = false;
    const motion = makeMotion();
    let scene = null;
    const marker = (p) => (scene?.byId[p.id]?.p === p ? scene.byId[p.id] : null);
    const px = (p) => (p === view.match.ball ? scene.ball.x : (marker(p)?.x ?? (p.x + 5) * scale));
    const py = (p) => (p === view.match.ball ? scene.ball.y : (marker(p)?.y ?? (p.y + 4) * scale));
    const size = (p) => marker(p)?.r ?? r;
    const tagSlots = new Map();
    let tags = [];
    const ellipse = (x, y, rad, color, stroke = 0) => {
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      if (stroke) {
        g.strokeStyle = color;
        g.lineWidth = stroke;
        g.stroke();
      } else {
        g.fillStyle = color;
        g.fill();
      }
    };
    function resize() {
      if (destroyed) return;
      const nextRatio = Math.min(2.5, window.devicePixelRatio || 1);
      if (width === canvas.clientWidth && ratio === nextRatio) return;
      width = canvas.clientWidth;
      if (!width) return;
      ratio = nextRatio;
      scale = width / 115;
      r = shirtSize(width);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(((width * 76) / 115) * ratio);
      background(grass, canvas.width, canvas.height, scale * ratio);
      // Resizing clears a canvas even while the simulation clock is paused.
      if (view) draw(view.match, view.id, view.layers, view.highlight, view.alpha);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    function arrow(p, target, color, dashed = false, stop = 1) {
      const x = px(p),
        y = py(p),
        dx = px(target) - x,
        dy = py(target) - y,
        len = Math.hypot(dx, dy);
      const end = len - stop,
        start = p === view.match.ball ? 0 : size(p) * 1.36,
        head = Math.min(8, r * 0.7);
      if (end < start + 3) return;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(dy, dx));
      g.lineCap = 'round';
      g.strokeStyle = color;
      g.lineWidth = dashed ? 1.45 : Math.max(1.75, r * 0.18);
      if (dashed) g.setLineDash([4, 5]);
      g.beginPath();
      g.moveTo(start, 0);
      g.lineTo(end, 0);
      g.stroke();
      g.setLineDash([]);
      if (end > head + start) {
        g.beginPath();
        g.moveTo(end - head, -head * 0.54);
        g.lineTo(end, 0);
        g.lineTo(end - head, head * 0.54);
        g.stroke();
      }
      g.restore();
    }
    function line(x, y, u, v, color, stroke) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.strokeStyle = color;
      g.lineWidth = stroke;
      g.stroke();
    }
    function rings(q, owner, selected) {
      const { x, y, r, p } = q;
      if (owner || selected || p.id === hover) {
        const compact = r < COMPACT_RADIUS;
        const pad = compact ? Math.max(2, r * 0.27) : 3.1;
        const color = owner ? '#ffe071' : selected ? accent : '#ffffff';
        ellipse(x, y, r + pad, '#1027258c', compact ? 2.4 : 3.9);
        ellipse(x, y, r + pad, color, compact ? 1.5 : 1.9);
      }
    }
    function playerDisc(q, owner) {
      const { p, x, y, r, facing } = q;
      const keeper = p.n === 1;
      const kit = keeper
        ? p.s
          ? ['#ffbd58', '#d97010', '#ba4e0b']
          : ['#b09dff', '#7852dc', '#5834b4']
        : (p.playerId ? clubKits : kits)[p.s];
      const striped = p.playerId && p.s && !keeper;
      const homeWhite = p.playerId && !p.s && !keeper;
      ellipse(x, y + r * 0.23, r + 0.7, '#08241f75');
      if (r < COMPACT_RADIUS) {
        ellipse(x, y, r, kit[1]);
        ellipse(x, y, r, '#102a32', Math.max(1, r * 0.16));
      } else {
        const jersey = striped
          ? g.createLinearGradient(x - r, y, x + r, y)
          : g.createLinearGradient(x, y - r, x, y + r);
        jersey.addColorStop(0, kit[0]);
        if (striped) {
          jersey.addColorStop(0.29, kit[0]);
          jersey.addColorStop(0.3, kit[1]);
          jersey.addColorStop(0.7, kit[1]);
          jersey.addColorStop(0.71, kit[2]);
        } else jersey.addColorStop(0.58, kit[1]);
        jersey.addColorStop(1, kit[2]);
        ellipse(x, y, r, jersey);
        ellipse(x, y, r, '#102a32', 1.15);
        if (r > 4.8) {
          if (!homeWhite) ellipse(x, y, r - 0.65, '#f4fcff82', 0.9);
          g.beginPath();
          g.arc(x, y, r - 0.1, facing - 0.55, facing + 0.55);
          g.strokeStyle = owner ? '#ffae3d' : homeWhite ? '#50798c' : striped ? '#ffadbb' : '#d5f3ff';
          g.lineWidth = clamp(r * 0.205, 1.4, 2.6);
          g.stroke();
        }
      }
      if (p.yellows) {
        const compact = r < COMPACT_RADIUS;
        const card = compact ? Math.max(5, r * 0.62) : Math.max(6, r);
        const left = x + r * 0.46;
        const top = y - r - (compact ? card * 0.3 : 0.34 * card);
        g.fillStyle = '#241e11';
        g.fillRect(left, top, card * 0.78, card * 1.05);
        g.fillStyle = '#ffda4e';
        g.fillRect(left + 1, top + 1, card * 0.78 - 2, card * 1.05 - 2);
      }
    }
    function movementCues(q) {
      const { p, x, y, r, lookAngle } = q;
      if (width < 220 || r < 4) return;
      function cue(angle, end, color, diamond) {
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        const start = r + 3;
        g.lineCap = 'round';
        if (diamond) g.setLineDash([2, 2]);
        line(start, 0, end, 0, '#102725', 3.4);
        line(start, 0, end, 0, color, 1.7);
        g.setLineDash([]);
        if (diamond) {
          g.beginPath();
          g.moveTo(end - 2.7, 0);
          g.lineTo(end, -2.7);
          g.lineTo(end + 2.7, 0);
          g.lineTo(end, 2.7);
          g.closePath();
          g.fillStyle = color;
          g.fill();
        } else {
          ellipse(end, 0, 2.6, '#102725');
          ellipse(end, 0, 1.7, color);
        }
        g.restore();
      }
      if (Number.isFinite(p.lookAngle)) cue(lookAngle, r + 9, '#64e7f3', true);
      if (Math.hypot(p.vx || 0, p.vy || 0) > 0.15) cue(Math.atan2(p.vy, p.vx), r + 17, '#d8afff', false);
    }
    function playerNumber(q) {
      const { p, x, y, r } = q;
      if (r < NUMBER_RADIUS) return;
      const keeper = p.n === 1;
      const homeWhite = p.playerId && !p.s && !keeper;
      const font = Math.max(6, Math.min(15, Math.round(r * 1.04)));
      const maxWidth = Math.max(6, r * 1.65);
      g.font = '780 ' + font + 'px Inter, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = Math.max(1.1, r * 0.14);
      g.strokeStyle = homeWhite ? '#f8fbff' : '#0b202b';
      g.strokeText(String(p.n), x, y + 0.4, maxWidth);
      g.fillStyle = homeWhite ? '#102d48' : '#ffffff';
      g.fillText(String(p.n), x, y + 0.4, maxWidth);
    }
    function drawLabels(m, p, layers, reserved) {
      const font = clamp(Math.round(width * 0.0154), width < 490 ? 10 : 11, 13);
      const face = '660 ' + font + 'px Inter,sans-serif';
      g.font = face;
      const names = contextNames(m, scene, p.id, layers);
      const measure = (text) => ({ w: Math.ceil(g.measureText(text).width) + 12, h: font + 7 });
      tags = layoutNames(scene, names, measure, tagSlots, reserved);
      tagSlots.clear();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const tag of tags) {
        const { x, y, w, h, id, text, role } = tag;
        const q = scene.byId[id];
        tagSlots.set(id, tag.slot);
        const tx = clamp(q.x, x + 3, x + w - 3),
          ty = clamp(q.y, y + 2, y + h - 2);
        const delta = Math.hypot(tx - q.x, ty - q.y);
        const frac = (q.r + 1.5) / delta;
        const owner = role === 'owner',
          selected = role === 'focus';
        if (tag.slot >= 2 || q.r < NUMBER_RADIUS)
          line(mix(q.x, tx, frac), mix(q.y, ty, frac), tx, ty, owner ? '#ffe990d9' : '#f1fffeed', 1);
        g.beginPath();
        g.roundRect(x, y, w, h, 5);
        g.fillStyle = owner
          ? '#ffecaf'
          : selected
            ? '#cdff7f'
            : role === 'opponent'
              ? '#102f5bfa'
              : '#0c222ce6';
        g.fill();
        g.strokeStyle = role === 'receiver' ? '#ace8fc' : '#10212a59';
        g.lineWidth = 1;
        g.stroke();
        g.fillStyle = owner || selected ? '#132f30' : '#f8ffff';
        g.fillText(text, x + w / 2, y + h / 2 + 0.4);
      }
    }
    function drawTrail(trail) {
      const b = scene.ball;
      let x = b.iconX,
        y = b.iconY;
      for (let i = trail.length - 1; i >= 0; i--) {
        const a = trail[i],
          tx = (a.x + 5) * scale,
          ty = (a.y + 4 - a.z * lift) * scale;
        const strength = 1 - (trail.length - i - 1) / 6;
        line(x, y, tx, ty, 'rgba(255,241,169,' + 0.66 * strength + ')', b.r * (0.25 + 0.3 * strength));
        x = tx;
        y = ty;
      }
    }
    function drawBall(m) {
      const { x, y, z, iconX: u, iconY: v, ground, r: b } = scene.ball;
      const air = ground - v;
      if (m.owner && Math.hypot(u - x, ground - y) > b + 1) {
        line(x, y, u, ground, '#18342d', 2.35);
        line(x, y, u, ground, '#ffe891', 1.1);
        ellipse(x, y, 1.45, '#ffda76');
        ellipse(x, y, 1.45, '#2b3926', 0.65);
      }
      g.beginPath();
      g.ellipse(u + 0.7, ground + b * 0.52, b * (1.02 + Math.min(4, z) * 0.06), b * 0.66, 0, 0, Math.PI * 2);
      g.fillStyle = '#081a21a6';
      g.fill();
      if (air > b) {
        ellipse(u, ground, 1.35, '#fff8b0');
        line(u, ground, u, v, '#ffed9996', 1.2);
      }
      ellipse(u, v, b + 2.25, '#ffee9482');
      ellipse(u, v, b + 1.15, '#13282e');
      ellipse(u, v, b, '#ffffff');
      const rotation = (x + 0.56 * y) / (scale * 1.05);
      ellipse(u, v, b * 0.345, '#142b38');
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 + rotation;
        ellipse(u + Math.cos(a) * b * 0.83, v + Math.sin(a) * b * 0.83, b * 0.165, '#1d3544');
      }
    }
    const jobs = [
      ['lead', 'P', '#ffca56'],
      ['cover', 'C', '#71f3ff'],
      ['screen', 'S', '#dbbcff'],
      ['jump', 'D', '#70f0af'],
    ];
    function drawUnit(m, layers, badges, reserved) {
      const u = m.defence;
      if (!u || !layers.defence || m.ended || m.stop) return;
      const bx = px(m.ball),
        by = py(m.ball),
        lead = m.players[u.lead];
      const at = (x, y) => ({ x, y });
      g.save();
      if (!badges) {
        g.beginPath();
        g.rect(5 * scale, 4 * scale, 105 * scale, 68 * scale);
        g.clip();
        // A projection behind the first defender indicates the obstructed passing angle.
        if (layers.shadow && lead && m.owner) {
          const dx = px(lead) - bx,
            dy = py(lead) - by,
            len = Math.hypot(dx, dy);
          if (len > r * 0.5 && len < scale * 22) {
            const ux = dx / len,
              uy = dy / len,
              length = scale * 13;
            const ex = px(lead) + ux * length,
              ey = py(lead) + uy * length;
            const cap = Math.min(6 * scale, r + (length * r) / Math.max(len, 4 * scale));
            const grad = g.createLinearGradient(px(lead), py(lead), ex, ey);
            grad.addColorStop(0, '#ffcf5966');
            grad.addColorStop(1, '#ffd36912');
            g.beginPath();
            g.moveTo(px(lead) - uy * r, py(lead) + ux * r);
            g.lineTo(ex - uy * cap, ey + ux * cap);
            g.lineTo(ex + uy * cap, ey - ux * cap);
            g.lineTo(px(lead) + uy * r, py(lead) - ux * r);
            g.closePath();
            g.fillStyle = grad;
            g.fill();
          }
        }
        const x = px(at(u.s ? 105 - u.line : u.line, 0));
        g.beginPath();
        g.moveTo(x, 4 * scale);
        g.lineTo(x, 72 * scale);
        g.setLineDash([9, 6]);
        g.lineWidth = 1.5;
        g.strokeStyle = '#a7f4ffc9';
        g.stroke();
        g.setLineDash([]);
        if (layers.marks)
          for (const q of m.onField[u.s]) {
            const target = m.players[q.assignment?.mate];
            if (!target) continue;
            g.beginPath();
            g.moveTo(px(q), py(q));
            g.lineTo(px(target), py(target));
            g.setLineDash([2, 4]);
            g.strokeStyle = q.id === u.jump ? '#70f0af' : '#fff6c6e6';
            g.lineWidth = 1.65;
            g.stroke();
            g.setLineDash([]);
            ellipse(px(target), py(target), r + 2, '#fff6c69a', 1.25);
          }
        if (layers.threats)
          for (const v of u.threats.slice(0, 3)) {
            const q = m.players[v.id],
              rad = r * (1.7 + v.value * 0.017);
            const grad = g.createRadialGradient(px(q), py(q), r, px(q), py(q), rad);
            grad.addColorStop(0, '#ff7f71a6');
            grad.addColorStop(1, '#ff927100');
            ellipse(px(q), py(q), rad, grad);
          }
        if (lead?.commit) {
          const x = px(lead.commit.aim),
            y = py(lead.commit.aim);
          ellipse(x, y, scale * lead.commit.reach, '#ffca5699', 1.3);
        }
      }
      for (const [key, letter, colour] of jobs) {
        const p = m.players[u[key]];
        if (!p) continue;
        const x = px(p),
          y = py(p);
        if (!badges) {
          ellipse(x, y, size(p) + 4, '#0a2029ab', 3.7);
          ellipse(x, y, size(p) + 4, colour, 2.1);
          if (key !== 'lead' && layers.options && dist(p, p.target) > 4)
            arrow(p, p.target, colour + 'a0', true, 2);
        } else {
          const radius = Math.max(5.4, Math.min(8, r * 0.64));
          const tx = x + (r + 2) * 0.75,
            ty = y - (r + 2) * 0.84;
          reserved.push(rect(tx - radius, ty - radius, 2 * radius, 2 * radius, 2));
          ellipse(tx, ty, radius + 1, '#0e221d');
          ellipse(tx, ty, radius, colour);
          g.fillStyle = '#0d1714';
          g.font = '800 ' + Math.max(8, Math.round(radius * 1.32)) + 'px Inter,sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(letter, tx, ty + 0.45);
        }
      }
      g.restore();
    }
    function drawCover(m, unit) {
      const line = '#88f5d3',
        screen = '#ffda82';
      g.save();
      g.lineJoin = 'round';
      const link = (ids, color, dashed) => {
        if (!ids.length) return;
        const shirts = ids.map((id) => m.players[id]);
        if (dashed) shirts.sort((a, b) => a.y - b.y);
        g.beginPath();
        shirts.forEach((p, i) => (i ? g.lineTo(px(p), py(p)) : g.moveTo(px(p), py(p))));
        g.lineWidth = r * 0.75;
        g.strokeStyle = color + '32';
        g.stroke();
        g.lineWidth = 2;
        if (dashed) g.setLineDash([5, 4]);
        g.strokeStyle = color;
        g.stroke();
        g.setLineDash([]);
        for (const p of shirts) ellipse(px(p), py(p), size(p) + 3, color, 1.9);
      };
      link(unit.line, line, false);
      link(unit.screen, screen, true);
      for (const post of unit.stations) {
        const p = m.players[post.id],
          dest = post.target;
        const color =
          post.kind === 'wait'
            ? '#ffad82'
            : post.kind === 'run'
              ? accent
              : unit.screen.includes(post.id)
                ? screen
                : line;
        if (post.kind === 'wait' || post.kind === 'run') ellipse(px(p), py(p), size(p) + 4, color, 2);
        if (dist(p, dest) * scale < r * 2 || p === m.owner) continue;
        arrow(p, dest, color + 'd0', true, r * 0.55);
        ellipse(px(dest), py(dest), r * 0.51, color + 'b0', 1.5);
      }
      g.restore();
    }
    function drawLanes(p) {
      const step = H / Spacing.lanes.length;
      const x = px({ x: 0 });
      g.save();
      if (p.spacing) {
        const i = p.s ? Spacing.lanes.length - 1 - p.spacing.lane : p.spacing.lane;
        g.fillStyle = '#90ffdd1c';
        g.fillRect(x, py({ y: i * step }), W * scale, step * scale);
      }
      g.strokeStyle = '#ceffee60';
      g.lineWidth = 1;
      g.setLineDash([7, 6]);
      g.beginPath();
      for (let i = 1; i < Spacing.lanes.length; i++) {
        const y = py({ y: i * step });
        g.moveTo(x, y);
        g.lineTo(x + W * scale, y);
      }
      g.stroke();
      g.restore();
      if (p.spacing?.peer != null) {
        const start = local(p.s, p.spacing.base);
        ellipse(px(start), py(start), 3, '#8fffe4', 1.6);
        arrow(start, p.spacing.target, '#8fffe4');
      }
    }
    function drawRuns(m, focus) {
      const c = m.attackPicture;
      if (!c || c.s !== m.side || m.ended || m.ball.flight?.air || m.ball.flight?.kind === 'shot') return;
      const x = px({ x: c.s ? W - c.line : c.line });
      g.save();
      g.setLineDash([6, 5]);
      g.beginPath();
      g.moveTo(x, py({ y: 0 }));
      g.lineTo(x, py({ y: H }));
      g.strokeStyle = '#fff3c685';
      g.lineWidth = 1.2;
      g.stroke();
      g.restore();
      for (const q of m.onField[c.s]) {
        const a = q.run;
        if (!a || a.phase === 'recover' || !a.destination || m.ball.flight?.to === q.id) continue;
        const offside = local(c.s, q).x > c.line + 0.34;
        const closed = offside || a.phase === 'abort' || a.read === 'Blocked' || a.read === 'Offside';
        const color = closed ? '#ff847c' : a.support ? '#86ccff' : '#8cff93';
        const preview = a.phase === 'prepare';
        const end = preview && a.kind === 'Double movement' ? a.target : a.destination;
        g.save();
        g.globalAlpha = preview && q !== focus ? 0.6 : 1;
        g.shadowBlur = 3;
        g.shadowColor = '#0c272a';
        if (
          a.meeting &&
          a.source === m.owner?.id &&
          !closed &&
          ['Selected', 'Other choice', 'Available'].includes(a.read)
        ) {
          arrow(m.owner, a.meeting, '#ffdb59', true, 3);
          ellipse(px(a.meeting), py(a.meeting), 3.4, '#ffdb59');
        }
        arrow(q, end, color, preview || closed, 4);
        ellipse(px(end), py(end), 3.3, color, 1.6);
        ellipse(px(q), py(q), size(q) + 3, color, 1.8);
        g.restore();
      }
    }
    function draw(m, id, layers, highlight, alpha = 1) {
      if (destroyed) return;
      if (view?.match !== m || view.layers.mode !== layers.mode) tagSlots.clear();
      view = { match: m, id, layers, highlight, alpha };
      if (width < 1) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(grass, 0, 0);
      g.scale(ratio, ratio);
      g.lineCap = 'round';
      const p = m.players[id].sentOff ? m.onField[m.players[id].s][0] : m.players[id];
      const set = m.stop?.piece || m.restartKick?.piece;
      const before = motion.before(m);
      scene = project(m, width, before, alpha);
      if (layers.targets && m.roleSpacing && !m.stop && !m.restartKick && !m.ended) drawLanes(p);
      const rest = layers.cover && !layers.defence && !set && window.PitchRotations.view(m);
      if (layers.shape && !set) {
        for (const s of [0, 1]) {
          if (rest && rest.s === s) continue;
          if (layers.mode === 'tactical' && s !== layers.team) continue;
          for (const q of m.onField[s]) {
            const link =
              m.rest?.coordinated && m.rest.s === s && m.slot(q).d === 0 && q.n !== 1
                ? m.rest.line.map((id) => m.players[id].n)
                : m.slot(q).line;
            if (link.length < 2 || link[0] !== q.n) continue;
            g.beginPath();
            link.forEach((n, i) => {
              const dest = m.squads[s][n - 1];
              if (i === 0) g.moveTo(px(dest), py(dest));
              else g.lineTo(px(dest), py(dest));
            });
            g.strokeStyle = ink[s] + '27';
            g.lineWidth = Math.max(4, r * 0.54);
            g.stroke();
            g.setLineDash([5, 4]);
            g.lineWidth = Math.max(1.35, r * 0.13);
            g.strokeStyle = s ? '#ffceabd6' : '#b6deffdc';
            g.stroke();
            g.setLineDash([]);
          }
        }
      }
      if (rest) drawCover(m, rest);
      if (set && layers.mode !== 'watch') {
        const taker = m.players[set.taker],
          dest = set.target != null ? set.jobs[set.target] : { x: taker.s ? 0 : 105, y: 34 };
        if (set.wall.length) {
          const at = m.stop || m.restartKick;
          g.save();
          g.setLineDash([5, 4]);
          ellipse(px(at), py(at), 9.15 * scale, '#ffda8399', 1.3);
          g.restore();
        }
        arrow(m.stop || m.restartKick, dest, accent, true, r + 3);
        for (const q of m.active) {
          const v = set.jobs[q.id];
          if (v.mate != null && layers.marks) arrow(v, set.jobs[v.mate], '#ffe0b4aa', true, 1);
          if (v.job === 'Wall' || q.id === set.target || q === taker)
            ellipse(px(q), py(q), size(q) + 3, v.job === 'Wall' ? '#ffce8b' : accent, 1.8);
        }
      }
      if (layers.targets && !set) {
        for (const q of m.onField[p.s]) {
          const dest = q.anchor,
            x = px(dest),
            y = py(dest);
          g.setLineDash([2, 3]);
          g.strokeStyle = q === p ? accent : '#ffffff8a';
          g.lineWidth = 1.1;
          g.beginPath();
          g.moveTo(px(q), py(q));
          g.lineTo(x, y);
          g.stroke();
          g.setLineDash([]);
          g.save();
          g.translate(x, y);
          g.rotate(Math.PI / 4);
          g.fillStyle = '#123d2bbb';
          const a = q === p ? 5 : 3.8;
          g.fillRect(-a, -a, a * 2, a * 2);
          g.strokeRect(-a, -a, a * 2, a * 2);
          g.restore();
        }
      }
      drawUnit(m, layers, false);
      const high = m.ball.flight?.air;
      if (high && layers.targets && !m.stop && !m.ended) {
        g.save();
        g.setLineDash([4, 3]);
        ellipse(px(high.arrival), py(high.arrival), scale * 1.65, '#ffdb83', 1.8);
        g.restore();
        if (high.keeper) {
          const call = high.keeper;
          arrow(m.players[call.id], call.at, accent, true, 2);
          ellipse(px(call.at), py(call.at), r * 0.68, accent, 1.7);
          if (high.marker != null) arrow(m.players[high.marker], high.intercept, '#ffd19d', true, 2);
          if (high.cover != null) arrow(m.players[high.cover], high.coverSpot, '#fff9', true, 2);
        }
      }
      const flight = m.ball.flight?.from === p.id ? m.ball.flight : null;
      if (layers.options && (p.plan || flight) && !m.stop && !m.ended) {
        const selected = highlight || flight?.decision || p.plan;
        if (p === m.owner || flight)
          for (const o of (flight?.choices || p.options).slice(0, 4)) {
            if (o !== selected && o.to != null) arrow(p, m.players[o.to], '#f1ffef9c', true, r + 3);
          }
        const dest =
          selected.to != null ? m.players[selected.to] : selected === p.plan ? p.target : selected.target;
        arrow(p, dest, '#ebffbd', false, selected.to == null ? 1 : r + 3);
        if (p !== m.owner && dist(p, dest) * scale > r * 1.9)
          ellipse(px(dest), py(dest), 3.4, '#efffcc', 1.3);
      }
      if (layers.runs && !layers.defence && !set && !m.stop && !m.restartKick) drawRuns(m, p);
      const f = m.ball.flight;
      if (f?.to != null && !layers.defence && (layers.passes || (layers.runs && f.decision?.route))) {
        arrow(m.ball, f, '#ffdb59', true, 1);
        ellipse(px(f), py(f), 3, '#ffe480', 1.6);
      }
      if (f) drawTrail(before?.trail || m.ball.trail || []);
      const rank = (q) => (q.p === m.owner ? 2 : q.p === p || q.p.id === hover ? 1 : 0);
      const ordered = scene.active.slice().sort((a, b) => rank(a) - rank(b));
      for (const q of ordered) playerDisc(q, q.p === m.owner);
      for (const q of ordered) playerNumber(q);
      for (const q of scene.active) {
        const selected = q.p === p && !layers.defence && (layers.pinned || layers.mode === 'analysis');
        rings(q, q.p === m.owner, selected);
      }
      if (showMovement(layers) && scene.byId[p.id]?.p === p) movementCues(scene.byId[p.id]);
      const reserved = [];
      drawUnit(m, layers, true, reserved);
      drawLabels(m, p, layers, reserved);
      drawBall(m);
    }
    function hit(e, m) {
      if (!scene || view?.match !== m) return -1;
      const bounds = canvas.getBoundingClientRect();
      const x = ((e.clientX - bounds.left) * width) / bounds.width,
        y = ((e.clientY - bounds.top) * scene.height) / bounds.height;
      const tag = tags.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (tag) return tag.id;
      let found = -1,
        min = Math.max(15, r * 1.55);
      for (const q of scene.active) {
        const d = Math.hypot(x - q.x, y - q.y);
        if (d < min) {
          found = q.p.id;
          min = d;
        }
      }
      return found;
    }
    function hoverAt(e, m) {
      const hint = document.getElementById('hover');
      hover = e ? hit(e, m) : -1;
      canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
      hint.hidden = hover < 0;
      if (hover >= 0) {
        const p = m.players[hover];
        const q = scene?.byId[p.id];
        const radius = q?.r ?? r;
        hint.style.left = Math.max(72, Math.min(width - 72, px(p))) + 'px';
        hint.style.top = (py(p) < 50 ? py(p) + radius + 33 : py(p) - radius - 9) + 'px';
        const job = (m.stop?.piece || m.restartKick?.piece)?.jobs[p.id]?.job;
        hint.textContent = '#' + p.n + ' ' + p.name + (job ? ' · ' + job : '');
      }
    }
    function destroy() {
      destroyed = true;
      view = null;
      scene = null;
      motion.clear();
      tagSlots.clear();
      tags = [];
      hover = -1;
      ro.disconnect();
    }
    return { draw, hit, hoverAt, resize, destroy, capture: motion.capture, clearMotion: motion.clear };
  }
  api.makeField = makeField;
})();
