/* PitchLab | Each viewport uses the same 105 × 68 m plane. Drawing code
   never touches the match. Live thumbnails and the modal share renderers. */
(function (root) {
  'use strict';
  const { Analytics: A } = root.PitchLab;
  const $ = (id) => document.getElementById(id);
  const teamColor = ['#73b2ff', '#ff8069'];
  const colors = {
    assist: '#ffce58',
    key: '#cc99ff',
    progressive: '#67adff',
    complete: '#68edba',
    failed: '#ff7169',
    pending: '#eee',
  };
  const pct = (a, b = 1) => (b ? Math.round((a / b) * 100) + '%' : '—');
  const mmss = (seconds) => {
    const t = Math.floor(seconds + 1e-6);
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  };
  const rotate = (q, p) => A.local(q.normalize && q.side, p);
  const dir = (q) => (q.side && !q.normalize ? '← Attacking left' : 'Attacking right →');
  const drawSize = 111;
  function circle(c, x, y, r, fill, outline, width = 0.18) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (outline) {
      c.lineWidth = width;
      c.strokeStyle = outline;
      c.stroke();
    }
  }
  function pitch(canvas, layer, mini = false) {
    const c = canvas.getContext('2d');
    const width = mini ? 333 : 1332;
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = (width * 74) / drawSize;
    }
    const s = canvas.width / drawSize;
    c.setTransform(s, 0, 0, s, 3 * s, 3 * s);
    c.fillStyle = '#10392d';
    c.fillRect(-3, -3, 111, 74);
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? '#184937' : '#1b503d';
      c.fillRect(i * 10.5, 0, 10.5, 68);
    }
    if (layer) layer(c);
    const line = mini ? '#d4fae9aa' : '#deffeb98';
    c.beginPath();
    c.strokeStyle = line;
    c.lineWidth = mini ? 0.58 : 0.21;
    c.rect(0, 0, 105, 68);
    c.moveTo(52.5, 0);
    c.lineTo(52.5, 68);
    c.moveTo(61.65, 34);
    c.arc(52.5, 34, 9.15, 0, Math.PI * 2);
    for (const x of [0, 105]) {
      const sign = x ? -1 : 1;
      c.rect(x, 13.84, 16.5 * sign, 40.32);
      c.rect(x, 24.84, 5.5 * sign, 18.32);
      c.rect(x, 30.34, -1.75 * sign, 7.32);
      const angle = Math.acos(5.5 / 9.15),
        start = x ? Math.PI : 0;
      c.moveTo(x + 16.5 * sign, 34 + 9.15 * Math.sin(start - angle));
      c.arc(x + sign * 11, 34, 9.15, start - angle, start + angle);
    }
    c.stroke();
    for (const x of [11, 52.5, 94]) circle(c, x, 34, 0.27, line);
    return c;
  }

  // Smooth a weighted metre grid in two one-dimensional passes. The same
  // scale is shared by both panels when comparing two position distributions.
  function smooth(heat) {
    const { grid, weight, eventMap } = heat;
    const blur = new Float32Array(grid.length),
      out = new Float32Array(grid.length);
    const sigma = eventMap ? 2.2 : 3.4,
      radius = Math.ceil(3 * sigma);
    const kernel = Array.from({ length: radius + 1 }, (_, i) => Math.exp(-0.5 * (i / sigma) ** 2));
    if (weight > 0) {
      for (let y = 0; y < 69; y++)
        for (let x = 0; x <= 105; x++) {
          const n = y * 106 + x;
          if (!grid[n]) continue;
          for (let i = Math.max(0, x - radius); i <= Math.min(105, x + radius); i++)
            blur[n + i - x] += (grid[n] * kernel[Math.abs(i - x)]) / weight;
        }
      for (let y = 0; y < 69; y++)
        for (let x = 0; x <= 105; x++) {
          const n = y * 106 + x;
          if (!blur[n]) continue;
          for (let i = Math.max(0, y - radius); i <= Math.min(68, y + radius); i++)
            out[n + (i - y) * 106] += blur[n] * kernel[Math.abs(i - y)];
        }
    }
    return out;
  }
  const ramp = [
    [26, 82, 227, 0],
    [33, 107, 237, 144],
    [31, 202, 225, 185],
    [66, 216, 110, 206],
    [236, 230, 73, 226],
    [255, 127, 39, 240],
    [242, 51, 42, 248],
  ];
  function heatLayer(values, peak, q) {
    const sheet = document.createElement('canvas');
    sheet.width = 106;
    sheet.height = 69;
    const c = sheet.getContext('2d'),
      image = c.createImageData(106, 69);
    for (let k = 0; k < values.length; k++) {
      const t = 6 * Math.pow(Math.min(1, values[k] / (peak || 1)), 0.62);
      const a = Math.min(5, Math.floor(t));
      for (let i = 0; i < 4; i++)
        image.data[k * 4 + i] = ramp[a][i] + (ramp[a + 1][i] - ramp[a][i]) * (t - a);
    }
    c.putImageData(image, 0, 0);
    return (ctx) => {
      ctx.save();
      if (q.side && q.normalize) {
        ctx.translate(105, 68);
        ctx.rotate(Math.PI);
      }
      ctx.drawImage(sheet, 0.5, 0.5, 105, 68, 0, 0, 105, 68);
      ctx.restore();
    };
  }
  function shirt(c, p, n, side, r, focus) {
    const x = Math.min(106 - r, Math.max(r - 1, p.x)),
      y = Math.min(69 - r, Math.max(r - 1, p.y));
    circle(c, x, y + 0.23, r + 0.2, '#0d181b88');
    circle(c, x, y, r, focus ? '#c1fc68' : teamColor[side], '#ecf5f8', 0.22);
    c.fillStyle = '#101a26';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + Math.max(1.85, Math.min(2.65, r * 1.24)) + 'px Inter, sans-serif';
    c.fillText(n, x, y + 0.08);
    return { x, y };
  }
  function arrow(c, a, b, color, width, size, dash = false, offset = 0, begin = 0, stop = 0) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy) || 0.01;
    const x = dx / len,
      y = dy / len;
    const sx = a.x - y * offset + x * begin,
      sy = a.y + x * offset + y * begin;
    const ex = b.x - y * offset - x * stop,
      ey = b.y + x * offset - y * stop;
    const head = Math.min(size, Math.max(0, len - begin - stop) * 0.56);
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    if (dash) c.setLineDash([1.15, 0.88]);
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(ex - x * head * 0.74, ey - y * head * 0.74);
    c.stroke();
    c.beginPath();
    c.moveTo(ex, ey);
    c.lineTo(ex - head * (x + 0.54 * y), ey - head * (y - 0.54 * x));
    c.lineTo(ex - head * (x - 0.54 * y), ey - head * (y + 0.54 * x));
    c.closePath();
    c.fill();
    c.restore();
    if (offset) return { origin: { x: sx, y: sy }, endpoint: { x: ex, y: ey } };
  }
  const passColor = (p) =>
    p.assist
      ? colors.assist
      : p.key
        ? colors.key
        : p.progressive
          ? colors.progressive
          : p.complete
            ? colors.complete
            : p.outcome === 'In flight'
              ? colors.pending
              : colors.failed;
  function drawPasses(canvas, list, q, picked = null, mini = false) {
    const c = pitch(canvas, null, mini);
    const alpha = Math.min(0.88, Math.max(0.18, 4.5 / Math.sqrt(list.length || 1)));
    const paint = (p, focus) => {
      const start = rotate(q, p.origin),
        end = rotate(q, p.endpoint);
      const color = passColor(p);
      c.globalAlpha = focus ? 1 : picked ? 0.095 : mini ? Math.max(0.28, alpha) : p.key ? 0.98 : alpha;
      if (q.view !== 'receive' || focus) {
        if (focus) arrow(c, start, end, '#0b222ed9', 1.15, 2.4, p.cross);
        arrow(c, start, end, color, focus ? 0.69 : mini ? 0.58 : 0.28, focus ? 2 : 1.06, p.cross);
      }
      if (q.view === 'receive') circle(c, end.x, end.y, focus ? 1.3 : 0.75, color, '#fff', 0.13);
      if (focus) {
        circle(c, start.x, start.y, 0.86, color, '#fff', 0.29);
        circle(c, end.x, end.y, 1.48, null, '#ffffff', 0.26);
      }
    };
    for (const p of list) if (p !== picked) paint(p, false);
    if (picked) paint(picked, true);
    c.globalAlpha = 1;
  }
  function drawNetwork(canvas, network, q, minimum, mini = false) {
    const c = pitch(canvas, null, mini);
    const links = [];
    const peak = Math.max(1, ...network.nodes.map((n) => n.sent + n.received));
    const strongest = Math.max(1, network.edges[0]?.n || 0);
    const nodes = network.nodes.map((n) => ({
      ...n,
      ...rotate(q, n),
      r: 1.7 + 1.44 * Math.sqrt((n.sent + n.received) / peak),
    }));
    // Shift overlapping shirt labels only, leaving the measured locations intact.
    for (let iter = 0; iter < 6; iter++)
      for (const n of nodes)
        for (const m of nodes) {
          if (m.id <= n.id) continue;
          const dx = n.x - m.x,
            dy = n.y - m.y,
            d = Math.hypot(dx, dy);
          const diff = (n.r + m.r + 1.25 - d) * 0.5;
          if (diff <= 0) continue;
          const x = d ? (dx / d) * diff : diff,
            y = d ? (dy / d) * diff : 0;
          n.x += x;
          n.y += y;
          m.x -= x;
          m.y -= y;
        }
    for (const n of nodes) {
      n.x = Math.max(n.r, Math.min(105 - n.r, n.x));
      n.y = Math.max(n.r, Math.min(68 - n.r, n.y));
    }
    for (const edge of network.edges.slice().reverse()) {
      if (edge.n < minimum) continue;
      const a = nodes.find((n) => n.id === edge.from),
        b = nodes.find((n) => n.id === edge.to);
      const factor = Math.sqrt(edge.n / strongest);
      c.globalAlpha = 0.44 + factor * 0.55;
      const line = arrow(
        c,
        a,
        b,
        edge.n >= strongest * 0.62 ? '#d2ff78' : '#d2f8ee',
        0.11 + factor * 1.05,
        0.85 + factor * 1.05,
        false,
        0.85,
        a.r,
        b.r + 0.28,
      );
      if (!mini) links.push({ ...line, edge });
    }
    for (const n of nodes) {
      c.globalAlpha = n.sent + n.received === 0 ? 0.32 : 1;
      if (mini) circle(c, n.x, n.y, n.r, teamColor[q.side], '#fff', 0.4);
      else shirt(c, n, (n.id % 11) + 1, q.side, n.r, n.id === q.player);
    }
    c.globalAlpha = 1;
    return { nodes, links };
  }
  function point(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * 111) / rect.width - 3,
      y: ((event.clientY - rect.top) * 74) / rect.height - 3,
    };
  }
  function nearestPass(q, list, pos) {
    let nearest = null,
      score = 2.25;
    for (const p of list) {
      const a = rotate(q, p.origin),
        b = rotate(q, p.endpoint),
        x = b.x - a.x,
        y = b.y - a.y;
      const t =
        q.view === 'receive'
          ? 1
          : Math.max(0, Math.min(1, ((pos.x - a.x) * x + (pos.y - a.y) * y) / (x * x + y * y || 1)));
      const gap = Math.hypot(pos.x - a.x - t * x, pos.y - a.y - t * y) + 0.2 * (1 - t);
      if (gap < score) {
        score = gap;
        nearest = p;
      }
    }
    return nearest;
  }

  const tabs = { heat: 'Heatmap', pass: 'Pass map', receive: 'Receptions', network: 'Network' };
  const modes = {
    all: 'Overall',
    in: 'In possession',
    out: 'Out of possession',
    ball: 'On the ball',
    receive: 'Receiving',
    recover: 'Ball recoveries',
  };
  const comparisons = {
    '': 'Single map',
    phase: 'In vs out',
    halves: 'First vs second half',
    player: 'Two players',
    anchors: 'Role anchors',
  };
  const tagNames = {
    '': 'All passes',
    progressive: 'Progressive',
    finalThird: 'Final-third entries',
    intoBox: 'Box entries',
    key: 'Key passes',
    assist: 'Assists',
    pressured: 'Under pressure',
    cross: 'Crosses',
    outlet: 'Outlet passes',
  };
  const passLegend =
    Object.entries({
      complete: 'Complete',
      failed: 'Incomplete',
      progressive: 'Progressive',
      key: 'Key pass',
      assist: 'Assist',
    })
      .map(([k, v]) => '<span><i style="background:' + colors[k] + '"></i>' + v + '</span>')
      .join('') + '<span><i class="am-dashed"></i>Cross</span>';
  const select = (name, key, opts, value, disabled = false) =>
    '<label>' +
    name +
    '<select data-key="' +
    key +
    '"' +
    (disabled ? ' disabled' : '') +
    '>' +
    Object.entries(opts)
      .sort(([a], [b]) => Number(!b) - Number(!a))
      .map(
        ([id, label]) =>
          '<option value="' +
          id +
          '"' +
          (String(value ?? '') === id ? ' selected' : '') +
          '>' +
          label +
          '</option>',
      )
      .join('') +
    '</select></label>';
  const number = (p) => '#' + p.n + ' ' + p.last;
  const players = (team, placeholder = 'Whole team') => ({
    ...(placeholder && { '': placeholder }),
    ...Object.fromEntries(team.map((p) => [p.id, number(p)])),
  });
  const metrics = (rows) =>
    '<div class="am-metrics">' +
    rows
      .map(
        ([key, v, title]) =>
          '<div' +
          (title ? ' title="' + title + '"' : '') +
          '><span>' +
          key +
          '</span><b>' +
          v +
          '</b></div>',
      )
      .join('') +
    '</div>';
  const layout = (heading, id, caption, empty) =>
    '<div class="am-chart"><div class="am-caption"><b>' +
    heading +
    '</b><span>' +
    caption +
    '</span></div><div class="am-field"><canvas id="' +
    id +
    '" aria-label="' +
    heading +
    '" role="img"></canvas>' +
    (empty ? '<div class="am-empty">' + empty + '</div>' : '') +
    '</div></div>';
  const scale = '<div class="am-scale"><span>Less</span><i></i><span>More</span></div>';
  const legend = '<div class="am-legend">' + passLegend + '</div>';
  const segment = (label, fields, total) =>
    '<div class="am-distribution"><small>' +
    label +
    '</small><div>' +
    fields.map(([name, n]) => '<span>' + name + ' <b>' + pct(n, total) + '</b></span>').join('') +
    '</div>' +
    '<div class="am-share">' +
    fields.map(([, n]) => '<i style="width:' + (total ? (100 * n) / total : 0) + '%"></i>').join('') +
    '</div></div>';
  function mapStats(m, q, heat) {
    const { travel, weight, mean, touches, box, drift, thirds, lanes, live } = heat;
    const avg = q.player == null ? 11 : 1,
      selected = q.player != null;
    const fromGoal = mean ? A.local(q.side, mean).x.toFixed(1) + ' m' : '—';
    const loss = m.analytics.losses.filter(
      (e) =>
        (!selected ? Math.floor(e.id / 11) === q.side : e.id === q.player) && e.t >= q.start && e.t < q.end,
    ).length;
    const title = q.anchors ? 'Role anchors' : heat.eventMap ? 'Location summary' : 'Position summary';
    const movement = [
      [
        selected ? 'Live distance' : 'Mean distance',
        (travel / avg / 1000).toFixed(2) + ' km',
        'Excludes movement during stoppages',
      ],
      ['Anchor gap', live ? drift.toFixed(1) + ' m' : '—', 'Mean distance to the assigned formation anchor'],
    ];
    const events = [
      [
        'Control spells',
        touches,
        'One per gain of control, including receptions, regains and restarts. A dribble counts once.',
      ],
      ['In opponent box', box, 'Spells that start inside the opposition penalty area'],
      ['Passes received', heat.receptions, 'Completed passes at the moment the receiver gains control'],
      ['In final third', heat.finalThirdReceptions, 'Passes received in the attacking third'],
    ];
    const rows = [
      [
        heat.eventMap
          ? q.mode === 'receive'
            ? 'Passes received'
            : 'Recoveries'
          : q.mode === 'ball'
            ? 'On the ball'
            : 'Live time',
        heat.eventMap ? weight : mmss(weight / (q.mode === 'ball' ? 1 : avg)),
      ],
      ['Mean depth', fromGoal, 'Distance from own goal line'],
      ...(!heat.eventMap
        ? [
            [
              'Mean width',
              weight ? heat.width.toFixed(1) + ' m' : '—',
              'Average distance from the centre line running between the goals',
            ],
            [
              'Time in box',
              mmss(heat.boxTime / (q.mode === 'ball' ? 1 : avg)),
              'Live time in the opposition penalty area, averaged per player for a team position map',
            ],
          ]
        : [
            ['In opponent box', box],
            q.mode === 'receive'
              ? ['In final third', heat.finalThirdReceptions]
              : ['Outside box', touches - box],
          ]),
    ];
    const extra = heat.eventMap || q.anchors ? [] : [...movement, ...(q.mode === 'out' ? [] : events)];
    const compare = q.compare === 'phase' || q.compare === 'anchors';
    return (
      '<h3>' +
      title +
      '</h3>' +
      metrics(compare ? rows : rows.concat(extra)) +
      segment(
        'Pitch thirds',
        [
          ['Def.', thirds[0]],
          ['Mid.', thirds[1]],
          ['Att.', thirds[2]],
        ],
        weight,
      ) +
      segment(
        'Lanes',
        [
          ['Left', lanes[0]],
          ['Centre', lanes[1]],
          ['Right', lanes[2]],
        ],
        weight,
      ) +
      (compare && extra.length ? metrics(extra) : '') +
      (q.mode === 'all' && !q.anchors
        ? '<div class="am-loss">Possession losses <b>' + loss + '</b></div>'
        : '')
    );
  }
  function open({ m, view, side, modal, dialog, matchTime, shirt: selectedShirt, activity }) {
    const rec = m.analytics;
    const q = {
      side,
      player: m.squads[side].find((p) => p.n === selectedShirt)?.id ?? null,
      partner: null,
      mode: Object.hasOwn(modes, activity) ? activity : 'all',
      position: 'in',
      compare: '',
      other: side * 11 + 6,
      view,
      normalize: true,
      period: 'all',
      start: 0,
      end: m.t,
      tag: '',
      phase: '',
      delivery: '',
      outcome: '',
      direction: '',
      length: '',
      minimum: 0,
      filters: false,
    };
    const squad = () => m.squads[q.side],
      name = (id) => number(m.players[id]);
    const useWindow = () => ({ ...q, ...A.range(m, q.period, q.start, q.end) });
    const resetFilters = () =>
      Object.assign(q, {
        partner: null,
        tag: '',
        phase: '',
        delivery: '',
        direction: '',
        length: '',
        outcome: '',
        minimum: 0,
      });
    const max = Math.max(1, Math.ceil(m.t));
    const unique = (key, all) => ({
      '': all,
      ...Object.fromEntries(
        [...new Set(rec.passes.map((p) => p[key]).filter(Boolean))].sort().map((v) => [v, v]),
      ),
    });
    const deliveries = unique('type', 'All types'),
      phases = unique('phase', 'All phases');
    dialog(
      m.forwardMovement ? 'Analysis preview' : 'Match analysis',
      '<div id="amTabs" class="am-tabs"></div><div id="amControls"></div>' +
        '<div class="am-timeline"><div class="am-periods" id="amPeriods"></div>' +
        '<div class="am-range"><output id="amFrom"></output><div class="am-line"><div></div>' +
        '<input type="range" id="amStart" aria-label="Start of time range" min="0" max="' +
        max +
        '">' +
        '<input type="range" id="amEnd" aria-label="End of time range" min="0" max="' +
        max +
        '"></div><output id="amTo"></output></div></div>' +
        '<div id="amContent"></div><details class="am-help"><summary>How to read these maps</summary>' +
        '<p>Open play and live restarts are sampled five times a second. A change of possession starts a new sample. Position maps exclude all dead-ball movement. Each side of a comparison uses its share of selected time or events on a common colour scale. Shirts show average locations. Left and right follow the team’s direction. Wide lanes are the outer quarters of the pitch.</p>' +
        '<p>Each gain of control starts one spell. A player can take several touches during the same dribble. Passes received count only completed passes. Losses count turnovers in play and balls out for an opposing restart, excluding shots. A deflection costs possession only if the other team gets the ball. The reception map uses the actual recipient. Pass filters use the release time. Heatmap receptions use the time of control. For incomplete passes, the teammate filter uses the intended target.</p>' +
        '<p>Lengths measure straight-line ball travel to contact or the boundary. The match summary uses intended flight length. Forward and backward passes change depth by over 3 m. Progressive completions move at least 10 m closer to goal, or 5 m when starting in the attacking third. Pressure means an opponent within 2.5 m at release.</p>' +
        '<p>A key pass directly supplies the next shooter without another player receiving the ball. Expected assists (xA) add the xG of those shots. An assist requires a goal. Network arrows show completed passes. Shirt sizes reflect passes sent and received. Overlapping numbers separate slightly for readability.</p></details>',
    );
    modal.className = 'analysis-editor';
    const body = $('dialogBody');
    function controls() {
      const heat = q.view === 'heat',
        network = q.view === 'network';
      if (heat && q.compare === 'player') {
        if (q.player == null) q.player = q.side * 11 + 8;
        if (q.player === q.other) q.other = q.side * 11 + (q.player % 11 === 6 ? 8 : 6);
      }
      if (heat && q.compare === 'halves') q.period = 'all';
      $('amTabs').innerHTML = Object.entries(tabs)
        .map(
          ([k, v]) =>
            '<button data-tabmap="' + k + '" aria-pressed="' + (k === q.view) + '">' + v + '</button>',
        )
        .join('');
      const teamSelect = select('Team', 'side', m.teamNames, q.side);
      const person = select(
        'Player',
        'player',
        players(squad(), q.compare === 'player' && heat ? null : 'Whole team'),
        q.player,
      );
      const direction =
        '<label class="am-check"><input type="checkbox" data-key="normalize"' +
        (q.normalize ? ' checked' : '') +
        '>Both attack right</label>';
      const compare = heat ? select('Compare', 'compare', comparisons, q.compare) : '';
      const heatMode = heat
        ? select(
            'Activity',
            'mode',
            q.compare === 'anchors' ? Object.fromEntries(Object.entries(modes).slice(0, 4)) : modes,
            q.mode,
            q.compare === 'phase',
          )
        : '';
      const peer =
        heat && q.compare === 'player'
          ? select(
              'Compare with',
              'other',
              players(
                squad().filter((p) => p.id !== q.player),
                null,
              ),
              q.other,
            )
          : '';
      const positions = network
        ? select(
            'Positions',
            'position',
            { in: 'In possession', out: 'Out of possession', all: 'Overall' },
            q.position,
          )
        : '';
      const advanced = !!(q.partner != null || q.phase || q.direction || q.length || q.delivery || q.outcome);
      const tag = heat ? '' : select('Show', 'tag', tagNames, q.tag);
      const filterToggle = heat
        ? ''
        : '<button id="amFilter" class="am-button" aria-expanded="' +
          q.filters +
          '">Filters' +
          (advanced ? ' •' : '') +
          (q.filters ? ' −' : ' +') +
          '</button>';
      $('amControls').innerHTML =
        '<div class="am-controls">' +
        teamSelect +
        person +
        heatMode +
        compare +
        peer +
        positions +
        tag +
        filterToggle +
        direction +
        '</div>' +
        (!heat && q.filters
          ? '<div class="am-controls am-extra">' +
            (q.view === 'pass'
              ? select(
                  'Outcome',
                  'outcome',
                  { '': 'All attempts', complete: 'Complete', failed: 'Incomplete' },
                  q.outcome,
                )
              : '') +
            select(
              'Direction',
              'direction',
              { '': 'Any direction', forward: 'Forward', lateral: 'Lateral', backward: 'Backward' },
              q.direction,
            ) +
            select(
              'Length',
              'length',
              { '': 'Any length', short: 'Short · <12 m', medium: 'Medium · 12–25 m', long: 'Long · 25 m+' },
              q.length,
            ) +
            select('Type', 'delivery', deliveries, q.delivery) +
            select('Phase', 'phase', phases, q.phase) +
            select(
              q.view === 'receive' ? 'From' : network ? 'Partner' : 'To',
              'partner',
              players(
                squad().filter((p) => p.id !== q.player),
                'Any player',
              ),
              q.partner,
            ) +
            '<button class="am-button" id="amReset">Clear filters</button></div>'
          : '');
      body.querySelectorAll('[data-key]').forEach(
        (el) =>
          (el.onchange = () => {
            const key = el.dataset.key;
            q[key] =
              key === 'normalize'
                ? el.checked
                : ['side', 'player', 'partner', 'other'].includes(key)
                  ? el.value === ''
                    ? null
                    : Number(el.value)
                  : el.value;
            if (key === 'side') {
              q.player = null;
              q.other = q.side * 11 + 6;
              resetFilters();
            }
            if (key === 'player') {
              q.partner = null;
              q.minimum = 0;
            }
            if (q.compare === 'anchors' && ['receive', 'recover'].includes(q.mode)) q.mode = 'all';
            if (q.compare === 'phase') q.mode = 'all';
            controls();
            update();
            $('amControls')
              .querySelector('[data-key="' + key + '"]')
              ?.focus({ preventScroll: true });
          }),
      );
      if (!heat) {
        $('amFilter').onclick = () => {
          q.filters = !q.filters;
          controls();
        };
        if (q.filters)
          $('amReset').onclick = () => {
            resetFilters();
            controls();
            update();
          };
      }
      $('amTabs')
        .querySelectorAll('button')
        .forEach(
          (el) =>
            (el.onclick = () => {
              q.view = el.dataset.tabmap;
              if (q.view !== 'pass') q.outcome = '';
              if (q.view === 'network' && q.player == null) q.partner = null;
              if (q.view === 'heat' && q.compare === 'player' && q.player == null) q.compare = '';
              controls();
              update();
              modal.scrollTop = 0;
            }),
        );
    }
    function timeline() {
      const w = useWindow();
      const a = Math.min(m.t, w.start),
        b = Math.min(m.t, w.end);
      const halves = q.view === 'heat' && q.compare === 'halves';
      $('amPeriods').innerHTML = Object.entries({ all: 'Full match', first: '1st half', second: '2nd half' })
        .map(
          ([k, v]) =>
            '<button data-period="' +
            k +
            '" aria-pressed="' +
            (q.period === k) +
            '"' +
            ((k === 'second' && m.half === 1) || (halves && k !== 'all') ? ' disabled' : '') +
            '>' +
            v +
            '</button>',
        )
        .join('');
      $('amPeriods')
        .querySelectorAll('button')
        .forEach(
          (el) =>
            (el.onclick = () => {
              q.period = el.dataset.period;
              update();
            }),
        );
      $('amStart').value = Math.floor(a);
      $('amEnd').value = Math.ceil(b);
      $('amStart').disabled = $('amEnd').disabled = halves || m.t < 1;
      const half = m.duration / 2;
      const atBreak = m.half === 2 && b === half + m.firstAdded && m.firstAdded > 0;
      const endTime = atBreak ? mmss(half).split(':')[0] + '+' + mmss(m.firstAdded) : matchTime(b);
      $('amFrom').textContent = matchTime(a);
      $('amTo').textContent = endTime;
      $('amStart').setAttribute('aria-valuetext', matchTime(a));
      $('amEnd').setAttribute('aria-valuetext', endTime);
      const bar = body.querySelector('.am-line div');
      bar.style.left = (100 * a) / max + '%';
      bar.style.right = (100 * (max - b)) / max + '%';
    }
    const slide = (e) => {
      let start = +$('amStart').value,
        end = +$('amEnd').value;
      if (e.target === $('amStart')) start = Math.min(start, end - 1);
      else end = Math.max(end, start + 1);
      q.period = 'custom';
      q.start = Math.max(0, start);
      q.end = Math.min(m.t, end);
      update();
    };
    $('amStart').oninput = slide;
    $('amEnd').oninput = slide;
    function renderHeat(w) {
      const base = w.player == null ? m.teamNames[w.side] : name(w.player);
      let panels = [[base + ' · ' + modes[w.mode], w]];
      if (w.compare === 'phase')
        panels = [
          ['In possession', { ...w, mode: 'in' }],
          ['Out of possession', { ...w, mode: 'out' }],
        ];
      if (w.compare === 'halves')
        panels = [
          ['First half', { ...w, ...A.range(m, 'first') }],
          ['Second half', { ...w, ...A.range(m, 'second') }],
        ];
      if (w.compare === 'player')
        panels = [
          [base, w],
          [name(w.other), { ...w, player: w.other }],
        ];
      if (w.compare === 'anchors')
        panels = [
          ['Actual positions', w],
          ['Role anchors', { ...w, anchors: true }],
        ];
      const maps = panels.map(([title, state]) => {
        const heat = A.heat(rec, state);
        return { title, state, heat, field: smooth(heat) };
      });
      const peak = Math.max(...maps.map((panel) => Math.max(...panel.field)));
      const double = maps.length > 1;
      $('amContent').innerHTML =
        '<div class="' +
        (double ? 'am-compare' : 'am-single') +
        '">' +
        maps
          .map(({ title, state, heat }, i) => {
            const lead = layout(
              title,
              'amHeat' + i,
              dir(state),
              heat.weight ? '' : 'No activity in this selection',
            );
            const stats = mapStats(m, state, heat);
            return double
              ? '<div>' + lead + stats + '</div>'
              : '<div>' + lead + scale + '</div><div class="am-summary">' + stats + '</div>';
          })
          .join('') +
        '</div>' +
        (double ? scale : '');
      maps.forEach(({ field, state, heat }, i) => {
        const c = pitch($('amHeat' + i), heatLayer(field, peak, state));
        if (heat.mean) {
          const avg = rotate(state, heat.mean);
          if (state.player != null) shirt(c, avg, (state.player % 11) + 1, state.side, 2.25, false);
          else {
            circle(c, avg.x, avg.y, 1.1, '#101d2fb9', '#fff', 0.25);
            circle(c, avg.x, avg.y, 0.3, '#fff');
          }
        }
      });
    }

    function renderPass(w) {
      const list = A.passes(m, w),
        t = A.totals(list);
      const receptions = w.view === 'receive';
      const subject = w.player == null ? m.teamNames[w.side] : name(w.player);
      const label =
        w.partner == null
          ? subject
          : receptions
            ? name(w.partner) + ' → ' + subject
            : subject + ' → ' + name(w.partner);
      const heading =
        label +
        ' · ' +
        list.length +
        (receptions
          ? ' received'
          : w.outcome === 'complete'
            ? ' completed'
            : w.outcome === 'failed'
              ? ' incomplete'
              : list.length === 1
                ? ' attempt'
                : ' attempts');
      const rows = [
        ...(receptions
          ? [
              ['Received', t.count],
              ['Passer pressed', t.pressured],
            ]
          : [
              ['Completed', t.complete + ' / ' + t.count],
              ['Completion', pct(t.complete, t.count)],
            ]),
        ['Progressive', t.progressive],
        ['Mean travel', t.count ? t.length.toFixed(1) + ' m' : '—'],
        ['Into final third', t.finalThird],
        ['Into box', t.intoBox],
        [receptions ? 'Led to shots' : 'Key passes', t.key],
        [receptions ? 'Led to goals' : 'Assists', t.assist],
        [receptions ? 'Shot xG' : 'Expected assists', t.xa.toFixed(2)],
        ['Crosses', t.cross],
        ...(!receptions
          ? [
              [
                'Under pressure',
                t.pressComplete + ' / ' + t.pressured,
                'Completed out of attempted passes under pressure',
              ],
              ['Incomplete', t.failed],
            ]
          : []),
      ];
      const best = t.partnership;
      const partnership = best
        ? '<div class="am-best">Most passes together<strong>' +
          name(best.a) +
          ' & ' +
          name(best.b) +
          ' · ' +
          best.n +
          '</strong></div>'
        : '';
      const options = list
        .slice()
        .reverse()
        .map(
          (p) =>
            '<option value="' +
            p.id +
            '">' +
            matchTime(p.t) +
            ' · ' +
            name(p.from) +
            ' → ' +
            (p.complete ? name(p.receiver) : name(p.to)) +
            ' · ' +
            p.outcome +
            '</option>',
        )
        .join('');
      $('amContent').innerHTML =
        '<div class="am-single"><div>' +
        layout(heading, 'amPass', dir(w), list.length ? '' : 'No passes match these filters') +
        legend +
        (list.length
          ? '<div class="am-pick"><select aria-label="Inspect a pass" id="amChoice"><option value="">' +
            (receptions ? 'Select a reception to see its origin' : 'Select a line or choose a pass') +
            '</option>' +
            options +
            '</select><button id="amClear" class="am-button">Deselect</button></div>'
          : '') +
        '</div><div class="am-summary" id="amPassSummary"></div></div>';
      const canvas = $('amPass'),
        info = $('amPassSummary');
      function inspect(p) {
        drawPasses(canvas, list, w, p);
        if ($('amChoice')) {
          $('amChoice').value = p ? String(p.id) : '';
          $('amClear').disabled = !p;
        }
        if (!p) {
          info.innerHTML =
            '<h3>' +
            (receptions ? 'Received passes' : 'Passing summary') +
            '</h3>' +
            metrics(rows) +
            (!receptions && t.failed
              ? '<div class="am-loss">Possession lost after pass <b>' + t.lost + '</b></div>'
              : '') +
            partnership;
          return;
        }
        const dest = p.receiver != null ? name(p.receiver) : 'No contact';
        const ended =
          p.outcome === 'In flight'
            ? 'In flight'
            : p.complete
              ? 'Received by ' + dest
              : p.outcome + ' · ' + dest + (p.lost ? ' · Possession lost' : '');
        const chance = Number.isFinite(p.chance) ? pct(p.chance) : '—';
        const status = p.assist ? 'Assist' : p.key ? 'Key pass' : p.progressive ? 'Progressive' : p.outcome;
        info.innerHTML =
          '<h3><time>' +
          matchTime(p.t) +
          '</time> <span style="color:' +
          passColor(p) +
          '">' +
          status +
          '</span></h3>' +
          '<div class="am-path">' +
          name(p.from) +
          ' → ' +
          name(p.to) +
          '</div>' +
          '<div class="am-actual">' +
          ended +
          '</div>' +
          metrics([
            ['Travel', p.length.toFixed(1) + ' m'],
            ['Direction', p.direction[0].toUpperCase() + p.direction.slice(1)],
            ['Completion est.', chance],
            ['Pressure', pct(p.pressure)],
            ['Type', p.type + (p.outlet ? ' · Outlet' : '')],
            ...(p.run ? [['Runner', p.run]] : []),
            ['Phase', p.phase],
            ...(p.key
              ? [
                  ['Shot xG', p.xa.toFixed(2)],
                  ['Shot result', p.shot.result],
                ]
              : []),
          ]) +
          '<p class="am-why">' +
          (p.why || '') +
          '</p><div class="am-caption-text">' +
          p.role +
          ' · ' +
          p.instruction +
          (p.influence ? '<br>' + p.influence : '') +
          '</div>';
      }
      inspect(null);
      if (list.length) {
        canvas.onclick = (e) => inspect(nearestPass(w, list, point(canvas, e)));
        $('amChoice').onchange = (e) => inspect(list.find((p) => String(p.id) === e.target.value));
        $('amClear').onclick = () => inspect(null);
      }
    }
    function renderNetwork(w) {
      const list = A.passes(m, w),
        net = A.network(rec, w, list);
      const top = net.edges[0]?.n || 1;
      const cutoff = Math.min(top, w.minimum || net.edges[15]?.n || 1);
      const heading = 'Completed passes · ' + list.length;
      const ranked = net.edges
        .map(
          (edge, i) =>
            '<button data-edge="' +
            i +
            '" title="Open these completed passes"><span>' +
            name(edge.from) +
            ' → ' +
            name(edge.to) +
            '</span><b>' +
            edge.n +
            '</b></button>',
        )
        .join('');
      $('amContent').innerHTML =
        '<div class="am-single"><div>' +
        layout(
          heading,
          'amNet',
          dir(w),
          list.length && net.nodes.length ? '' : 'No completed links in this selection',
        ) +
        '<div class="am-threshold"><label>Minimum passes <b id="amCut">' +
        cutoff +
        '</b></label><input type="range" id="amMin" aria-label="Minimum passes per link" min="1" max="' +
        top +
        '" value="' +
        cutoff +
        '">' +
        '<span id="amLinks"></span></div><div class="am-caption-text">Select a shirt to isolate a player or an arrow to see the passes. Thicker arrows mean more passes.</div></div>' +
        '<div class="am-summary"><h3>Passing links</h3><div class="am-caption-text">Choose a link to inspect the passes.</div>' +
        '<div class="am-ranking">' +
        (ranked || 'No links yet') +
        '</div></div></div>';
      const canvas = $('amNet');
      let nodes, links;
      function redraw(min) {
        ({ nodes, links } = drawNetwork(canvas, net, w, min));
        $('amCut').textContent = min;
        $('amLinks').textContent = net.edges.filter((edge) => edge.n >= min).length + ' links';
        body
          .querySelectorAll('[data-edge]')
          .forEach((btn) => (btn.hidden = net.edges[+btn.dataset.edge].n < min));
      }
      redraw(cutoff);
      $('amMin').oninput = (e) => {
        q.minimum = +e.target.value;
        redraw(q.minimum);
      };
      function inspectLink(edge) {
        q.view = 'pass';
        q.player = edge.from;
        q.partner = edge.to;
        q.outcome = 'complete';
        q.filters = false;
        controls();
        update();
        modal.scrollTop = 0;
      }
      canvas.onclick = (e) => {
        const p = point(canvas, e);
        const node = nodes.find((n) => Math.hypot(n.x - p.x, n.y - p.y) < n.r + 0.85);
        // The hit targets already contain the rotation, offset and shirt radius
        // applied while drawing each of the two possible arrow directions.
        const link = !node && nearestPass({}, links, p);
        if (link) return inspectLink(link.edge);
        q.player = !node || node.id === q.player ? null : node.id;
        q.partner = null;
        q.minimum = 0;
        controls();
        update();
      };
      body
        .querySelectorAll('[data-edge]')
        .forEach((btn) => (btn.onclick = () => inspectLink(net.edges[+btn.dataset.edge])));
    }
    function update() {
      timeline();
      const w = useWindow();
      if (q.view === 'heat') renderHeat(w);
      else if (q.view === 'network') renderNetwork(w);
      else renderPass(w);
    }
    controls();
    update();
  }
  let lastMatch, lastKey;
  function preview(m, side, force = false) {
    const key = [side, Math.floor(m.t / 12), m.ended, m.analytics.passes.length === 0].join('.');
    if (!force && lastMatch === m && key === lastKey) return;
    lastKey = key;
    lastMatch = m;
    const q = { side, normalize: true, mode: 'all', view: 'pass' };
    const heat = A.heat(m.analytics, q),
      field = smooth(heat),
      list = A.passes(m, q);
    pitch($('miniHeat'), heatLayer(field, Math.max(...field), q), true);
    drawPasses($('miniPass'), list, q, null, true);
    const net = A.network(
      m.analytics,
      q,
      list.filter((p) => p.complete),
    );
    drawNetwork($('miniNetwork'), net, q, net.edges[11]?.n || 1, true);
    $('amClub').textContent = m.teamNames[side];
  }
  root.PitchMaps = { open, preview };
})(globalThis);
