/* PitchLab • tactical visualiser. Only Apply commits the isolated draft. */
(function (root) {
  'use strict';
  const { Match, Planning, Tactics, Defence, FORMS, local } = root.PitchLab;
  const $ = (id) => document.getElementById(id);
  const labels = {
    attack: 'In possession',
    defend: 'Out of possession',
    loss: 'On loss',
    gain: 'On regain',
    live: 'Live',
  };
  const zones = [];
  for (const [third, x] of [
    ['Build-up', 23],
    ['Midfield', 56],
    ['Final third', 84],
  ])
    for (const [lane, y] of [
      ['left', 11],
      ['centre', 34],
      ['right', 57],
    ])
      zones.push({ x, y, label: third + ' · ' + lane });
  function select(id, label, options, value) {
    return `<select aria-label="${label}" id="${id}">${options.map(([key, text]) => `<option value="${key}" ${key === value ? 'selected' : ''}>${text}</option>`).join('')}</select>`;
  }
  const titles = {
    shape: 'Hold shape',
    mark: 'Mark a runner',
    anticipate: 'Deny the next pass',
    press: 'Apply pressure',
    screen: 'Screen the centre',
    recover: 'Recover position',
    cover: 'Cover the press',
  };
  const posName = (player, model, ip) => {
    const z = model.slot(player, ip);
    return (
      z.pos + (['CB', 'CM', 'ST', 'DM'].includes(z.pos) && z.y ? (z.y < 0 ? ' · left' : ' · right') : '')
    );
  };
  const format = (p) => '#' + p.n + ' ' + p.last;
  const choose = (id, fn) => {
    $(id).onchange = (e) => fn(e.target.value);
  };
  const metres = (n) => n.toFixed(1) + ' m';
  const viewPoint = (q) => ({ x: 30 + q.x * 10, y: 30 + q.y * 10 });
  const svgPitch = `<defs>
<pattern id="plTurf" width="175" height="740" patternUnits="userSpaceOnUse"><rect width="175" height="740" fill="#174c36"/><rect width="87.5" height="740" fill="#19553b"/></pattern>
<marker id="plArrow" orient="auto" markerWidth="4.5" markerHeight="4.5" refX="4.2" refY="2.25"><path d="M0 0L4.5 2.25L0 4.5Z" fill="#c4fc6c"/></marker>
</defs>
<rect width="1110" height="740" fill="url(#plTurf)"/>
<g fill="none" stroke="#d6fae887" stroke-width="2"><path d="M30 30H1080V710H30Z M555 30V710 M30 168.4H195V571.6H30M30 278.4H85V461.6H30M1080 168.4H915V571.6H1080M1080 278.4H1025V461.6H1080 M195 297A91.5 91.5 0 0 1 195 443 M915 297A91.5 91.5 0 0 0 915 443 M30 333H12V407H30M1080 333H1098V407H1080"/>
<circle cx="555" cy="370" r="91.5"/></g>
<g fill="#cce8d399"><circle cx="555" cy="370" r="4"/><circle cx="140" cy="370" r="4"/><circle cx="970" cy="370" r="4"/></g>`;
  function path(start, end, active) {
    const a = viewPoint(start),
      b = viewPoint(end);
    const len = Math.hypot(a.x - b.x, a.y - b.y);
    if (len < 29) return '';
    const ux = (b.x - a.x) / len,
      uy = (b.y - a.y) / len;
    return `<g stroke="${active ? '#c4fc6c' : '#eefaffbb'}" fill="none"><circle cx="${b.x}" cy="${b.y}" r="${active ? 13 : 10}" stroke-width="2.7"/>
    <path d="M${a.x} ${a.y}L${b.x - 14 * ux} ${b.y - 14 * uy}" stroke-width="${active ? 5 : 2.8}" ${active ? 'marker-end="url(#plArrow)"' : 'stroke-dasharray="8 5"'} /></g>`;
  }
  function open({ match, team, selected, modal, dialog, matchTime, initial = 'loss', applied }) {
    const original = () => new Match({ ...match.configuration(), analytics: false, seed: match.seed });
    let draft = original(),
      n = selected?.s === team ? selected.n : 8,
      mode = initial,
      ip = initial !== 'defend',
      ball = { ...zones[5] },
      fraction = 0,
      showFit = false,
      preview,
      dirty = false;
    const at = () => draft.squads[team][n - 1];
    const snapshot = () => mode === 'live';
    const scene = () => (snapshot() ? match : draft);
    const transition = () => mode === 'loss' || mode === 'gain';
    function measure() {
      for (const p of draft.squads[team]) p.energy = match.players[p.id].energy;
      preview = Planning.preview(draft, team, ball);
    }
    measure();
    dialog(
      match.teamNames[team] + ' · Tactical visualiser',
      `
    <div class="pl-layout">
      <div class="pl-main">
        <div id="plModes" class="pl-segments">${Object.entries(labels)
          .map(([id, label]) => `<button data-plmode="${id}">${label}</button>`)
          .join('')}</div>
        <div class="pl-info"><span id="plDirection">Attack →</span><div id="plZone"></div>
        <button id="plFit" aria-pressed="false">Role fit</button></div>
        <div class="pl-pitch" id="plPitch"></div>
        <div id="plCover" hidden></div>
        <div class="pl-legend" id="plLegend"></div>
        <div id="plAlerts" class="pl-alerts"></div>
      </div>
      <div class="pl-person">
        <div id="plPlayer"></div>
        <div id="plEdit"></div>
      </div>
    </div>
    <div class="pl-bottom"><span id="plStatus" aria-live="polite"></span><button id="plUndo">Reset edits</button><button class="primary" id="plApply">Apply changes</button></div>`,
    );
    modal.className = 'pl-modal';
    const club = team ? 'var(--red)' : 'var(--blue)';
    modal.style.setProperty('--club', club);
    const change = () => {
      dirty = true;
      measure();
      render();
    };
    function showMode(key) {
      mode = key;
      if (snapshot() && match.squads[team][n - 1].sentOff) n = match.onField[team][0].n;
      fraction = 0;
      if (mode === 'defend' || mode === 'gain') ip = false;
      if (mode === 'attack' || mode === 'loss') ip = true;
      render();
    }
    function pick(shirt) {
      n = shirt;
      render();
    }
    function draw() {
      const live = snapshot(),
        model = scene();
      const shownSide = live ? match.side === team : transition() ? ip : mode === 'attack';
      const current = live ? local(team, match.ball) : ball;
      const foot = viewPoint(current);
      let ink = svgPitch;
      if (!live) {
        const col = Math.floor(Math.min(2, current.x / 35)),
          row = Math.floor(Math.min(2, current.y / (68 / 3)));
        ink += `<rect x="${30 + col * 350}" y="${30 + row * (680 / 3)}" width="350" height="${680 / 3}" fill="#d8ff8613" stroke="#d8ff8650" stroke-width="2" stroke-dasharray="7 8"/>`;
      } else
        for (const rival of match.onField[1 - team]) {
          const pt = viewPoint(local(team, rival));
          ink += `<circle cx="${pt.x}" cy="${pt.y}" r="11" fill="${team ? '#71acff' : '#ff967b'}" opacity=".8" stroke="#ffffffb3" stroke-width="1.5"/>`;
        }
      const players = [];
      for (const r of preview.rows) {
        const q = model.players[r.id];
        if (live && q.sentOff) continue;
        const active = q.n === n;
        const start = live ? local(team, q) : mode === 'defend' || mode === 'gain' ? r.defend : r.attack;
        const end = live ? local(team, q.target) : mode === 'gain' ? r.attack : r.defend;
        const f = transition() ? fraction : 0;
        const pos = { x: start.x * (1 - f) + end.x * f, y: start.y * (1 - f) + end.y * f };
        const xy = viewPoint(pos);
        const fit = model.fit(q, shownSide);
        players.push({ r, q, active, start, end, pos, xy, fit });
      }
      const rest = live ? window.PitchRotations.view(match) : shownSide ? preview.rest : null;
      const showCover = rest && rest.s === team;
      $('plCover').hidden = !showCover;
      if (showCover) {
        const trace = (ids, color, dash) => {
          const dots = players.filter((p) => ids.includes(p.q.id)).sort((a, b) => a.pos.y - b.pos.y);
          if (!dots.length) return;
          if (dots.length > 1)
            ink +=
              '<polyline points="' +
              dots.map((d) => d.xy.x + ',' + d.xy.y).join(' ') +
              '" stroke="' +
              color +
              '" fill="none" stroke-width="4" stroke-linejoin="round" stroke-dasharray="' +
              dash +
              '"/>';
          for (const d of dots)
            ink +=
              '<circle cx="' +
              d.xy.x +
              '" cy="' +
              d.xy.y +
              '" r="36" stroke="' +
              color +
              '" stroke-width="3" fill="none"/>';
        };
        trace(rest.line, '#88f5d3', 'none');
        trace(rest.screen, '#ffda82', '8 5');
        $('plCover').innerHTML =
          '<strong>' +
          (live ? rest.status : 'Projected') +
          ' · ' +
          rest.shape +
          '</strong><span class="coverLine">Back line</span><span class="coverScreen">Screen</span><small>' +
          rest.reason +
          '</small>';
      }
      if (transition() || live) {
        for (const a of players.filter((e) => !e.active)) ink += path(a.pos, a.end, false);
        const a = players.find((e) => e.active);
        ink += path(a.pos, a.end, true);
      } else {
        const r = preview.rows[n - 1],
          key = mode === 'attack' ? 'attack' : 'defend';
        const partner = r[key].partner;
        const other = preview.rows.find((q) => q.id === partner);
        if (other) {
          const a = viewPoint(r[key]),
            b = viewPoint(other[key]);
          ink += `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" fill="none" stroke="#c4fc6c" stroke-dasharray="10 7" stroke-width="3"/>`;
        }
      }
      // Spread the markers for legibility, keeping the ball and measured routes fixed.
      const clearance = Math.max(32, (16 * 1110) / Math.max(300, $('plPitch').clientWidth));
      for (let round = 0; round < 6; round++) {
        for (const { xy } of players) {
          const dx = xy.x - foot.x,
            dy = xy.y - foot.y;
          const d = Math.hypot(dx, dy);
          if (d >= clearance) continue;
          xy.x = foot.x + clearance * (d ? dx / d : foot.x < 555 ? 1 : -1);
          xy.y = foot.y + clearance * (d ? dy / d : 0);
        }
        for (let i = 0; i < players.length; i++)
          for (let j = i + 1; j < players.length; j++) {
            const a = players[i].xy,
              b = players[j].xy,
              dx = b.x - a.x,
              dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d >= 69) continue;
            const force = (69 - d) / 2;
            const x = d ? (dx / d) * force : force,
              y = d ? (dy / d) * force : 0;
            a.x -= x;
            a.y -= y;
            b.x += x;
            b.y += y;
          }
      }
      const shirts = players
        .map(({ q, xy, active, fit }) => {
          const x = Math.max(44, Math.min(1066, xy.x)),
            y = Math.max(32, Math.min(687, xy.y));
          return `<button class="pl-dot" type="button" data-plshirt="${q.n}" style="left:${x / 11.1}%;top:${y / 7.4}%"
          aria-label="Inspect ${format(q)} · ${fit.pos}" title="${format(q)} · ${fit.role} · Fit ${fit.score}/100" aria-pressed="${active}">
          <b>${q.n}</b><small class="${showFit && fit.level < 10 ? 'pl-low' : ''}">${showFit ? fit.pos + ' · ' + fit.score : q.last}</small></button>`;
        })
        .join('');
      $('plPitch').innerHTML =
        `<svg viewBox="0 0 1110 740" aria-hidden="true">${ink}</svg>${shirts}<span class="pl-ball" aria-hidden="true" style="left:${foot.x / 11.1}%;top:${foot.y / 7.4}%"></span>`;
      for (const el of $('plPitch').querySelectorAll('button'))
        el.onclick = () => pick(Number(el.dataset.plshirt));
      $('plPitch').style.cursor = live ? 'default' : 'crosshair';
      $('plPitch').onclick = (e) => {
        if (live || e.target.closest('button')) return;
        const rect = $('plPitch').getBoundingClientRect();
        ball = {
          x: Math.round(Math.min(104, Math.max(1, ((e.clientX - rect.left) / rect.width) * 111 - 3))),
          y: Math.round(Math.min(67, Math.max(1, ((e.clientY - rect.top) / rect.height) * 74 - 3))),
        };
        measure();
        render();
      };
    }
    function panel() {
      const model = scene(),
        p = model.squads[team][n - 1],
        live = snapshot(),
        r = preview.rows[n - 1];
      const phase = live ? team === match.side : ip;
      const fit = model.fit(p, phase);
      const teamPlayers = model.onField[team];
      $('plPlayer').innerHTML = `<strong>${p.n}</strong>${select(
        'plPick',
        'Selected player',
        teamPlayers.map((q) => [q.n, q.name]),
        n,
      )}`;
      choose('plPick', (v) => pick(Number(v)));
      const roleInfo = phase ? Tactics.ROLES[fit.role].brief : Defence.describe(fit.role);
      const summary = live
        ? { action: p.plan?.label || 'Hold position', why: p.plan?.why || roleInfo }
        : phase
          ? r.attack
          : r.defend;
      const phaseName = phase ? 'attack' : 'defend';
      const scores = (phase ? Tactics : Defence)
        .roles(fit.pos)
        .map((role) => [role, Planning.fit(p, fit.pos, role, phase)])
        .sort((a, b) => b[1].score - a[1].score);
      const risks = [];
      if (phase)
        for (const key of p.ip.locks)
          if (p.attackingSetup[key] !== Tactics.INHERIT && p.attackingSetup[key] !== p.ip.v[key])
            risks.push('Role locks ' + key + ' to ' + p.ip.v[key].toLowerCase() + '.');
      if (!phase && Defence.pressure(model, p).locked && p.defendingSetup.intensity !== 'Role default') {
        const shift = Defence.pressure(model, p).mod;
        if (shift > 0 !== (p.defendingSetup.intensity === 'More often'))
          risks.push('The role overrides the individual press setting.');
      }
      const choices = teamPlayers
        .filter((q) => q.n > 1 && q !== p)
        .map((q) => [q.n, format(q) + ' · ' + posName(q, model, phase)]);
      const formatName = (ph) => model.slot(p, ph).pos + ' · ' + model.fit(p, ph).score;
      $('plEdit').innerHTML = `
    ${
      live
        ? `<div class="pl-live-head">${fit.pos} · ${fit.role}</div>`
        : `<div class="pl-segments pl-pair">${[true, false].map((ph) => `<button data-plphase="${ph}" aria-pressed="${ph === ip}">${ph ? 'In possession' : 'Out of possession'}<b>${formatName(ph)}</b></button>`).join('')}</div>
    <div class="pl-selectors">
      <label>Formation${select(
        'plForm',
        'Phase formation',
        Object.keys(FORMS).map((k) => [k, k]),
        draft.teams[team][phaseName],
      )}</label>
      <label>Swap in this phase${p.n === 1 ? '<small>Keeper fixed</small>' : select('plSwap', 'Swap in this phase', [[0, 'Choose teammate'], ...choices], 0)}</label>
    </div>
    <label class="pl-role">Role · ${posName(p, model, phase)}${select(
      'plRole',
      'Player role',
      scores.map(([role, rating]) => [role, role + ' · ' + rating.score]),
      fit.role,
    )}</label>`
    }
    <div class="pl-fitline"><strong>Role fit <b>${fit.score}</b> / 100</strong><span>${fit.grade} · ${fit.level}/20</span></div>
    <div class="pl-bars">${fit.attributes.map((a) => `<div><span>${a.label}</span><b>${a.value}</b><i style="--rating:${a.value * 5}%"></i></div>`).join('')}</div>
    ${
      live
        ? ''
        : `<div class="pl-familiar"><label for="plLevel">${fit.pos} familiarity</label>${select(
            'plLevel',
            'Position familiarity',
            Array.from({ length: 20 }, (_, i) => [20 - i, 20 - i + ' · ' + Planning.grade(20 - i)]),
            fit.level,
          )}</div>`
    }
    <div class="pl-job"><b>${titles[summary.action] || summary.action || fit.role}</b>
    <p>${summary.why || roleInfo}</p>
    ${risks.length ? `<small>${risks.join(' ')}</small>` : ''}
    </div>
    <details class="pl-help"><summary>How fit is calculated</summary><p>70% from the four ratings above and 30% from familiarity at this position. Familiarity affects how quickly the player reads the shape. Fit is advice. A position’s familiarity is shared across phases.</p><p>${roleInfo}</p></details>`;
      if (live) return;
      for (const button of $('plEdit').querySelectorAll('[data-plphase]'))
        button.onclick = () => {
          ip = button.dataset.plphase === 'true';
          if (!transition()) mode = ip ? 'attack' : 'defend';
          else fraction = ip === (mode === 'loss') ? 0 : 1;
          render();
        };
      choose('plForm', (key) => {
        draft.setTactics(team, { [phaseName]: key });
        change();
      });
      if (n !== 1)
        choose('plSwap', (num) => {
          if (draft.swapSlots(team, ip, n, Number(num))) change();
        });
      choose('plRole', (value) => {
        draft.setPlayer(p, ip ? { inRole: value } : { role: value });
        change();
      });
      choose('plLevel', (value) => {
        draft.setPlayer(p, { familiarity: { [fit.pos]: Number(value) } });
        change();
      });
    }
    function render() {
      const live = snapshot(),
        r = preview.rows[n - 1];
      for (const btn of $('plModes').children) btn.setAttribute('aria-pressed', btn.dataset.plmode === mode);
      $('plFit').setAttribute('aria-pressed', showFit);
      $('plDirection').textContent = live ? matchTime(match.t) + ' · Attack →' : 'Attack →';
      const key = zones.findIndex((z) => z.x === ball.x && z.y === ball.y);
      const list = zones.map((z, i) => [i, z.label]);
      if (key < 0) list.unshift([-1, 'Custom · ' + ball.x + ' × ' + ball.y + ' m']);
      $('plZone').innerHTML = live ? 'Match snapshot' : select('plArea', 'Ball position', list, key);
      if (!live)
        choose('plArea', (v) => {
          if (+v >= 0) {
            ball = { ...zones[+v] };
            measure();
            render();
          }
        });
      draw();
      panel();
      const q = scene().squads[team][n - 1];
      if (transition()) {
        const loss = mode === 'loss';
        $('plLegend').innerHTML = `<div class="pl-time"><span>${loss ? 'Attack' : 'Defence'}</span>
      <input id="plProgress" type="range" min="0" max="100" aria-label="Transition preview" value="${Math.round(100 * fraction)}"><span>${loss ? 'Defence' : 'Attack'}</span>
      <b>${metres(r.distance)} · ~${(loss ? r.seconds : r.regainSeconds).toFixed(1)} s</b></div>
      <small>${q.last} · Estimated straight-line route. Click the pitch to move the ball.</small>`;
        $('plProgress').oninput = (e) => {
          fraction = e.target.value / 100;
          // Keep the shirt badges and selected role on the nearer end of the route.
          const active = fraction < 0.5 ? loss : !loss;
          if (ip !== active) {
            ip = active;
            panel();
          }
          draw();
        };
      } else
        $('plLegend').innerHTML = live
          ? '<small>Current shirts → chosen targets. Small dots show opponents. Edits appear in the preview until you apply them.</small>'
          : '<small>Projected positions · Click the grass to place the ball or choose a zone. Select a shirt to inspect its job.</small>';
      const { longest, warnings, behind } = preview;
      $('plAlerts').innerHTML = live
        ? `<span>Match paused · ${match.side === team ? 'In possession' : 'Out of possession'} · ${q.last} is ${metres(Math.hypot(q.x - q.anchor.x, q.y - q.anchor.y))} from the role anchor</span>`
        : `<span>${behind} behind the ball</span>
          <button class="${longest.longMove ? 'pl-long' : ''}" data-plfocus="${longest.n}">Longest move · ${draft.players[longest.id].last} ${metres(longest.distance)}</button>
          ${warnings.map((w) => `<button data-plfocus="${w.n}">${w.text}</button>`).join('')}`;
      for (const b of $('plAlerts').querySelectorAll('button')) b.onclick = () => pick(+b.dataset.plfocus);
      $('plUndo').disabled = !dirty;
      $('plApply').disabled = !dirty;
      $('plStatus').textContent = dirty
        ? 'Preview only · Close to discard edits.'
        : live
          ? 'Live match · read only'
          : 'Shape preview · the match is paused.';
    }
    for (const btn of $('plModes').children) btn.onclick = () => showMode(btn.dataset.plmode);
    $('plFit').onclick = () => {
      showFit = !showFit;
      render();
    };
    $('plUndo').onclick = () => {
      draft = original();
      dirty = false;
      measure();
      render();
    };
    $('plApply').onclick = () => {
      match.applyPlan(team, draft);
      applied(at().id);
      modal.close();
    };
    render();
  }
  root.PitchBoard = { open };
})(window);
