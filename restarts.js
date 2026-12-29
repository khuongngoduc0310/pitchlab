/* PitchLab · set-piece setup and match officials' decisions. */
(function (root) {
  'use strict';
  const { Pieces, local } = root.PitchLab;
  const $ = (id) => document.getElementById(id);
  const shirt = (p) => '#' + p.n + ' ' + p.last;
  const select = (id, label, options, current) =>
    `<label>${label}<select id="sp-${id}" aria-label="${label}">${options.map(([v, name]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`;
  const tabs = (items, key) =>
    `<div class="sp-tabs">${items.map(([k, name]) => `<button data-sptab="${k}" aria-pressed="${k === key}">${name}</button>`).join('')}</div>`;
  const strip = (pairs) =>
    `<div class="sp-facts">${pairs.map(([v, k]) => `<span><b>${v}</b>${k}</span>`).join('')}</div>`;
  const club = (s) => (s ? '#e65342' : '#357bef');
  const pitch = `<defs><pattern id="sp-turf" width="68" height="10" patternUnits="userSpaceOnUse"><rect width="68" height="10" fill="#18503b"/><rect width="68" height="5" fill="#1b5942"/></pattern>
    <marker id="sp-arrow" viewBox="0 0 5 6" refX="5" refY="3" markerWidth="5" markerHeight="6" orient="auto"><path d="M0 0L5 3 0 6Z" fill="#befb69"/></marker></defs>
    <rect x="-3" y="-3" width="74" height="57" fill="url(#sp-turf)"/>
    <g fill="none" stroke="#cbf6e094" stroke-width=".2"><path d="M0 53V0H68V53M13.84 0V16.5H54.16V0M24.84 0V5.5H43.16V0M30.34 0V-1.8H37.66V0M26.69 16.5A9.15 9.15 0 0 0 41.31 16.5M0 1A1 1 0 0 0 1 0M67 0A1 1 0 0 0 68 1"/></g><circle cx="34" cy="11" r=".25" fill="white"/>`;
  function preview(m, a, b) {
    const xy = (q) => {
      const v = local(a.side, q);
      return { x: v.y, y: 105 - v.x };
    };
    const markers = m.active
      .filter((p) => xy(b.jobs[p.id]).y <= 45)
      .map((p) => ({ p, ...xy(b.jobs[p.id]), fixed: p.id === b.taker }));
    root.PitchLab.spaceMarkers(markers, 3.54, b.wall, 9);
    const at = xy(a),
      dest =
        b.target == null ? { x: 34, y: 0 } : markers.find((v) => v.p.id === b.target) || xy(b.jobs[b.target]);
    const trace = `<path d="M${at.x} ${at.y} Q${(at.x + dest.x) / 2} ${(at.y + dest.y) / 2 + (a.name === 'Corner' ? 7 : 0)} ${dest.x} ${dest.y}" stroke="#c5ff77" stroke-width=".4" stroke-dasharray="1 .6" fill="none" marker-end="url(#sp-arrow)"/>`;
    return `<svg class="sp-pitch" viewBox="-3 -3 74 51" role="img" aria-label="${a.name} · ${m.teamNames[a.side]} attack the top goal · ${b.routine}">${pitch}
      ${b.wall.length ? `<circle cx="${at.x}" cy="${at.y}" r="9.15" stroke="#ffda8380" stroke-dasharray="1 .7" stroke-width=".2" fill="none"/>` : ''}
      ${trace}
      ${markers
        .map(({ p, x, y }) => {
          const focus = p.id === b.taker || p.id === b.target,
            wall = b.wall.includes(p.id);
          return `<g transform="translate(${x} ${y})"><title>${shirt(p)} · ${b.jobs[p.id].job}</title>
          ${focus ? '<circle r="2.15" fill="none" stroke="#c6ff69" stroke-width=".32"/>' : ''}
          <circle r="1.49" fill="${p.n === 1 ? '#b47734' : club(p.s)}" stroke="${wall ? '#ffda83' : '#ffffffbd'}" stroke-width="${wall ? 0.34 : 0.15}"/><text text-anchor="middle" y=".56" font-size="1.6" font-weight="750" fill="#fff">${p.n}</text></g>`;
        })
        .join('')}</svg>`;
  }
  function editor({ match: m, team, modal, dialog, apply }) {
    const teams = m.teams.map((t) => ({ ...t }));
    let s = team,
      mode = m.stop?.piece ? m.stop.name : 'Corner',
      side = 1,
      spot = 0;
    if (mode === 'Corner' && m.stop?.side === 1 - team && m.stop?.piece) mode = 'Defend';
    const pk = 'Penalty',
      fk = 'Free kick',
      ck = 'Corner';
    const menu = [
      [ck, 'Corners'],
      [fk, 'Free kicks'],
      [pk, 'Penalties'],
      ['Defend', 'Defend corners'],
    ];
    dialog('Set pieces', '<div id="sp-setup"></div>');
    modal.className = 'sp-modal';
    function render() {
      const defend = mode === 'Defend',
        attack = defend ? 1 - s : s,
        t = teams[s],
        name = defend ? ck : mode;
      const players = m.onField[s].slice(1);
      const taker = (k, label, exclude) =>
        select(
          k,
          label,
          [[0, 'Automatic'], ...players.filter((p) => p.n !== exclude).map((p) => [p.n, shirt(p)])],
          t[k] === exclude ? 0 : t[k],
        );
      const routine = (k, label) =>
        select(
          k,
          label,
          Pieces.options[k].map((v) => [v, v]),
          t[k],
        );
      const from =
        name === pk
          ? { x: 94, y: 34 }
          : name === ck
            ? { x: 104.5, y: 34 + side * 33.5 }
            : [
                { x: 82, y: 34 + side * 4 },
                { x: 79, y: 34 + side * 21 },
                { x: 71, y: 34 + side * 5 },
              ][spot];
      const a = { side: attack, name, ...local(attack, from) };
      const b = Pieces.plan(m, a, teams);
      const player = m.players[b.taker],
        q = m.players[b.target];
      const title = defend ? t.cornerDefence + ' marking' : b.routine;
      const note = defend
        ? 'Markers pick up a runner and zonal defenders protect the six-yard box.'
        : name === ck
          ? 'A mixed routine varies the target from one corner to the next. Short and edge routines use a supporting player.'
          : name === fk
            ? 'Shoot is available centrally up to 32 m. Wide free kicks favour a cross. Beyond 39 m the taker plays short.'
            : 'Only the taker and keeper start inside the penalty area. Teammates can chase a rebound after the kick.';
      const places = select(
        'spot',
        'Free kick position',
        [
          [0, 'Central · 23 m'],
          [1, 'Wide · 33 m'],
          [2, 'Deep · 34 m'],
        ],
        spot,
      );
      const foot = player.foot === 'Either' ? 'Either foot' : player.foot + ' foot';
      const key =
        name === pk
          ? [
              ['Finishing', player.finishing],
              ['Composure', player.composure],
            ]
          : name === fk
            ? [
                ['Technique', player.technique],
                ['Finishing', player.finishing],
              ]
            : [
                ['Crossing', player.crossing],
                ['Technique', player.technique],
              ];
      const detail = defend
        ? m.onField[s]
            .filter((p) => b.jobs[p.id].mate != null)
            .map((p) => shirt(p) + ' → ' + shirt(m.players[b.jobs[p.id].mate]))
            .join(' · ') || 'Guard the near post, goalmouth and far post.'
        : foot + ' · ' + key.map(([k, v]) => k + ' ' + v + '/20').join(' · ');
      $('sp-setup').innerHTML = `
        <div class="sp-toolbar">${select(
          'team',
          'Team',
          m.teamNames.map((v, i) => [i, v]),
          s,
        )}${tabs(menu, mode)}</div>
        <div class="sp-layout">
          <div>
            <div class="sp-preview-head"><strong>${m.teamNames[attack]} attack ↑</strong>${name === pk ? '' : `<div class="sp-sides">${[-1, 1].map((x) => `<button data-spside="${x}" aria-pressed="${side === x}">${x === 1 ? 'Right' : 'Left'}</button>`).join('')}</div>`}</div>
            ${preview(m, a, b)}
            <div class="sp-key"><span><i></i>${m.teamNames[0]}</span><span><i></i>${m.teamNames[1]}</span><span>◯ Taker / target</span>${b.wall.length ? `<span>${b.wall.length} in wall</span>` : ''}</div>
          </div>
          <div class="sp-control">
            <small>Projected routine</small><h3>${title}</h3>
            ${
              defend
                ? routine('cornerDefence', 'Marking scheme')
                : name === ck
                  ? routine('corners', 'Corner routine') +
                    taker('cornerTaker', 'Corner taker') +
                    taker('aerialTarget', 'Aerial target', player.n)
                  : name === fk
                    ? places +
                      routine('freeKicks', 'Free kick routine') +
                      taker('freeKickTaker', 'Free kick taker')
                    : taker('penaltyTaker', 'Penalty taker')
            }
            <div class="sp-player"><strong>${shirt(player)}${q ? ' → ' + shirt(q) : ''}</strong><small>${detail}</small></div>
            <p>${note}</p>
          </div>
        </div>
        <div class="sp-footer"><small>Preview only · Apply saves both teams for this match.</small><button id="sp-cancel">Cancel</button><button class="primary" id="sp-apply">Apply changes</button></div>`;
      for (const b of $('sp-setup').querySelectorAll('[data-sptab]'))
        b.onclick = () => {
          mode = b.dataset.sptab;
          render();
        };
      for (const b of $('sp-setup').querySelectorAll('[data-spside]'))
        b.onclick = () => {
          side = Number(b.dataset.spside);
          render();
        };
      for (const el of $('sp-setup').querySelectorAll('select'))
        el.onchange = () => {
          const k = el.id.slice(3);
          if (k === 'team') s = Number(el.value);
          else if (k === 'spot') spot = Number(el.value);
          else {
            t[k] = Pieces.shirts.includes(k) ? Number(el.value) : el.value;
            if (k === 'cornerTaker' && t.cornerTaker === t.aerialTarget) t.aerialTarget = 0;
          }
          render();
        };
      $('sp-cancel').onclick = () => modal.close();
      $('sp-apply').onclick = () => {
        apply(s, teams);
        modal.close();
      };
    }
    render();
  }
  function report({ match: m, modal, dialog, matchTime: time }) {
    dialog('Referee report', '<div id="sp-report"></div>');
    modal.className = 'sp-modal sp-ref';
    let tab = 'fouls',
      side = 'all';
    const kinds = {
      obstruction: 'Body check',
      stand: 'Standing challenge',
      slide: 'Sliding challenge',
      shoulder: 'Shoulder challenge',
    };
    function render() {
      const inScope = (q) => side === 'all' || q.side === Number(side);
      const incidents = m.foulLog.filter(inScope),
        restarts = m.restartLog.filter(inScope);
      const cards = incidents.filter((q) => q.shownAt != null);
      const reds = cards.filter((q) => q.card !== 'Yellow').length;
      const stats = strip([
        [incidents.length, 'Fouls'],
        [cards.filter((q) => q.card !== 'Red').length, 'Yellows'],
        [reds, 'Reds'],
        [incidents.filter((q) => q.advantage === 'Played').length, 'Played on'],
        [restarts.length, 'Routines taken'],
      ]);
      const entries = tab === 'pieces' ? restarts : tab === 'cards' ? cards : incidents;
      const rows = entries
        .slice()
        .sort((a, b) => (tab === 'cards' ? b.shownAt - a.shownAt : b.t - a.t))
        .map((q) => {
          const team = m.teamNames[q.side],
            piece = tab === 'pieces';
          const offender = m.players[q.offender];
          const title = piece
            ? q.name + ' · ' + q.routine
            : shirt(offender) + ' on ' + shirt(m.players[q.victim]);
          const outcome = piece
            ? q.shot?.result || q.outcome
            : q.shownAt != null
              ? q.card
              : q.card
                ? 'Decision pending'
                : q.restart || q.advantage;
          const badge = piece ? '' : q.shownAt == null ? '' : q.card === 'Yellow' ? 'yellow' : 'red';
          const desc = piece
            ? shirt(m.players[q.taker]) +
              (q.target == null ? '' : ' → ' + shirt(m.players[q.target])) +
              (q.wall ? ' · ' + q.wall + ' in wall' : '') +
              (q.name === 'Corner' ? ' · ' + q.mark + ' defence' : '')
            : kinds[q.kind] + ' · ' + q.reason + ' · ' + q.speed.toFixed(1) + ' m/s';
          const note = piece
            ? ''
            : [
                q.advantage ? 'Advantage · ' + q.advantage.toLowerCase() : '',
                q.restart && outcome !== q.restart ? q.restart : '',
                q.shownAt != null && q.shownAt !== q.t ? 'Card shown at ' + time(q.shownAt) : '',
              ]
                .filter(Boolean)
                .join(' · ');
          return `<div class="sp-incident"><time>${time(tab === 'cards' ? q.shownAt : q.t)}</time><div><strong>${title}</strong><small><b style="color:${q.side ? '#ff907f' : '#8db6ff'}">${team}</b> · ${desc}</small>${note ? `<small>${note}</small>` : ''}</div><span class="${badge}">${outcome}</span></div>`;
        })
        .join('');
      $('sp-report').innerHTML =
        `<div class="sp-toolbar">${select('view', 'Team', [['all', 'Both teams'], ...m.teamNames.map((v, i) => [String(i), v])], side)}${tabs(
          [
            ['fouls', 'Fouls'],
            ['cards', 'Cards'],
            ['pieces', 'Set pieces'],
          ],
          tab,
        )}</div>${stats}
      <p>${tab === 'pieces' ? 'Released corners, free kicks and penalties. Delivery outcomes describe first contact.' : tab === 'cards' ? 'Cards in order of issue. A second yellow counts as a caution and a dismissal.' : 'Fouls by the offending team. Advantage can run for up to 2.5 seconds.'}</p>
      <div class="sp-records">${rows || '<div class="sp-empty">No ' + (tab === 'pieces' ? 'set pieces taken' : tab) + ' yet.</div>'}</div>`;
      $('sp-view').onchange = (e) => {
        side = e.target.value;
        render();
      };
      for (const b of $('sp-report').querySelectorAll('[data-sptab]'))
        b.onclick = () => {
          tab = b.dataset.sptab;
          render();
        };
    }
    render();
  }
  function keeperDiagram(m, call) {
    const pos = (p) => {
      const v = local(1 - call.side, p);
      return [v.y, 105 - v.x];
    };
    const [x, y] = pos(call.origin);
    const [tx, ty] = pos(call.at);
    const [bx, by] = pos(call.delivery);
    const [ax, ay] = pos(call.arrival);
    const [cx, cy] = pos(call.contact || call.arrival);
    // Keep the route, first contact and keeper's start in their actual
    // positions. Any displaced shirt label gets a leader to its assignment.
    const occupied = [
      [x, y],
      [tx, ty],
      [ax, ay],
      [cx, cy],
    ];
    const job = (id, at) => {
      if (id == null) return '';
      const [u, v] = pos(at);
      const free = ([a, b]) => b > 0 && b < 30 && occupied.every(([x, y]) => Math.hypot(a - x, b - y) > 3.25);
      const sign = u <= 34 ? -1 : 1;
      const label = [
        [u, v],
        [u + sign * 3.8, v],
        [u, v + 4],
        [u - sign * 3.8, v],
        [u + sign * 6.6, v + 2],
      ].find(free) || [u, v];
      occupied.push(label);
      return `<path d="M${u} ${v} L${label.join(' ')}" stroke="#fffa" stroke-width=".19"/><g transform="translate(${label.join(' ')})"><title>${shirt(m.players[id])}</title><circle r="1.43" stroke="white" stroke-width=".14" fill="${club(call.side)}"/><text text-anchor="middle" y=".55" font-size="1.55" font-weight="700" fill="#fff">${m.players[id].n}</text></g>`;
    };
    return `<svg class="sp-pitch" viewBox="-3 -3 74 35" role="img" aria-label="${m.teamNames[call.side]} goalkeeper · ${call.action} · ${call.outcome}">${pitch}
       <path d="M${bx} ${by}L${ax} ${ay}" fill="none" stroke="#fff" stroke-dasharray=".8 .9" stroke-width=".34"/>
       <circle cx="${ax}" cy="${ay}" r="1.05" fill="none" stroke="white" stroke-width=".25"/>
       ${job(call.marker, call.intercept)}${job(call.cover, call.coverSpot)}
       <path d="M${x} ${y}L${tx} ${ty}" stroke="#c5ff77" stroke-width=".46" marker-end="url(#sp-arrow)"/>
       <circle cx="${x}" cy="${y}" r="1.06" fill="#e49344" stroke="#fff" stroke-width=".22"/>
       <circle cx="${tx}" cy="${ty}" r="1.1" fill="none" stroke="#c5ff77" stroke-width=".3"/>
       ${call.contact ? `<circle cx="${cx}" cy="${cy}" r=".68" stroke="#121a1b" stroke-width=".24" fill="white"/>` : ''}
       </svg>`;
  }
  function highBalls({ match: m, modal, dialog, matchTime: time, initial = 'contacts' }) {
    dialog('High balls', '<div id="high-review"></div>');
    modal.className = 'sp-modal air-modal';
    let tab = initial,
      side = 'all';
    const who = (id) => shirt(m.players[id]);
    const pct = (x) => Math.round(x * 100) + '%';
    const roleLine = (c) =>
      [
        c.marker == null ? '' : who(c.marker) + (c.action === 'Stay' ? ' challenges' : ' tracks the runner'),
        c.cover == null ? '' : who(c.cover) + ' covers',
      ]
        .filter(Boolean)
        .join(' · ');
    function render() {
      const scope = (s) => side === 'all' || Number(side) === s;
      const calls = m.claimLog.filter((c) => scope(c.side)).reverse();
      const entries = m.airLog.filter((c) => scope(m.players[c.winner].s)).reverse();
      const duels = entries.filter((e) => e.contested);
      const attempts = m.shotLog.filter((s) => s.header && scope(s.side)).reverse();
      const goalkeepers = tab === 'keeper';
      const shots = tab === 'headers';
      const rows = goalkeepers ? calls : shots ? attempts : entries;
      const description = goalkeepers
        ? 'Filter by defending team. The lines show the plan at release.'
        : shots
          ? 'Filter by shooting team. Contact quality estimates how cleanly the player met the ball.'
          : 'Filter by first-contact winner. A duel requires an eligible challenger on each side.';
      const items = rows.map((entry, i) => {
        const id = entry.id ?? entry.winner;
        const label = goalkeepers ? entry.action : shots ? entry.result : entry.outcome;
        return `<button data-high="${i}" aria-pressed="false"><time>${time(entry.t)}</time><i class="team-dot ${m.players[id].s ? 'away-dot' : 'home-dot'}"></i><b>${m.players[id].last}</b><span>${label}</span></button>`;
      });
      const info = goalkeepers
        ? [
            [calls.length, 'Decisions'],
            [calls.filter((c) => c.action === 'Stay').length, 'Stay'],
            [calls.filter((c) => c.action === 'Catch').length, 'Catch'],
            [calls.filter((c) => c.action === 'Punch').length, 'Punch'],
            [calls.filter((c) => c.winner === c.id).length, 'Won ball'],
          ]
        : shots
          ? [
              [attempts.length, 'Headers'],
              [attempts.filter((s) => s.contact.pressure > 0).length, 'Contested'],
              [attempts.filter((s) => ['goal', 'saved', 'parried'].includes(s.result)).length, 'On target'],
              [attempts.reduce((v, s) => v + s.xG, 0).toFixed(2), 'xG'],
              [attempts.filter((s) => s.result === 'goal').length, 'Goals'],
            ]
          : [
              [entries.length, 'Contacts'],
              [duels.length, 'Duels won'],
              [entries.filter((e) => e.outcome === 'Headed clearance').length, 'Cleared'],
              [entries.filter((e) => e.outcome === 'Keeper claim').length, 'Caught'],
              [entries.filter((e) => e.outcome === 'Punch clear').length, 'Punched'],
            ];
      $('high-review').innerHTML =
        `<div class="sp-toolbar">${select('airTeam', 'Team', [['all', 'Both teams'], ...m.teamNames.map((v, i) => [String(i), v])], side)}${tabs(
          [
            ['contacts', 'First contacts'],
            ['keeper', 'Keeper decisions'],
            ['headers', 'Headed shots'],
          ],
          tab,
        )}</div>
        ${strip(info)}<p>${description}</p>
        ${items.length ? `<div class="air-layout"><div id="air-detail"></div><div id="air-list">${items.join('')}</div></div>` : '<div class="sp-empty">No matching events yet. Play a corner or a floated cross to see how the players react.</div>'}`;
      $('sp-airTeam').onchange = (e) => {
        side = e.target.value;
        render();
      };
      for (const b of $('high-review').querySelectorAll('[data-sptab]'))
        b.onclick = () => {
          tab = b.dataset.sptab;
          render();
        };
      function inspect(i) {
        const entry = rows[i];
        const c = goalkeepers
          ? entry
          : shots
            ? m.airLog.find((r) => r.winner === entry.id && r.t === entry.t)?.keeper
            : entry.keeper;
        const player = m.players[entry.id ?? entry.winner];
        const heading = goalkeepers ? entry.action : shots ? entry.result : entry.outcome;
        let lines = [];
        if (goalkeepers) {
          lines.push(
            c.role + ' · ' + c.reason,
            c.winner != null
              ? who(c.winner) + ' · ' + c.outcome + ' at ' + c.contact.z.toFixed(2) + ' m.'
              : c.outcome,
          );
        } else if (shots) {
          const q = entry.contact;
          lines.push(
            entry.range.toFixed(1) +
              ' m from goal · ' +
              entry.xG.toFixed(2) +
              ' xG · ' +
              pct(q.quality) +
              ' contact quality.',
            (q.challenger == null ? 'Unchallenged' : 'Challenged by ' + who(q.challenger)) +
              ' · ' +
              q.gap.toFixed(2) +
              ' m to the ball.',
            'Incoming speed ' + q.speed.toFixed(1) + ' m/s · headed at ' + entry.speed.toFixed(1) + ' m/s.',
          );
        } else {
          lines.push(
            who(entry.from) +
              ' aimed for ' +
              who(entry.to) +
              '. First contact at ' +
              entry.z.toFixed(2) +
              ' m.',
          );
          lines.push(
            entry.contested
              ? who(entry.attacker) +
                  ' v ' +
                  who(entry.defender) +
                  ' · ' +
                  pct(entry.chance) +
                  ' chance for ' +
                  who(entry.attacker) +
                  '.'
              : 'Unopposed first contact.',
          );
          if (entry.safety) lines.push('Stretching to deflect the ball outside the post.');
          if (entry.second != null)
            lines.push(
              'Second ball won by ' +
                who(entry.second) +
                ' after ' +
                (entry.secondAt - entry.t).toFixed(1) +
                ' s.',
            );
          else if (['Loose header', 'Headed clearance', 'Punch clear'].includes(entry.outcome))
            lines.push(
              m.ball.flight?.second === entry && !m.stop && !m.ended
                ? 'Second ball still live.'
                : 'No recovery before play stopped.',
            );
        }
        if (c) {
          if (!goalkeepers) lines.push(who(c.id) + ' · ' + c.action + '. ' + c.reason);
          if (c.marker != null || c.cover != null) lines.push(roleLine(c));
        }
        $('air-detail').innerHTML =
          `<h3>${time(entry.t)} · ${shirt(player)} · ${heading}</h3>${c ? keeperDiagram(m, c) + '<small>Dashed delivery · <em>Keeper route</em> · Numbered assignments' + (c.contact ? ' · White dot at contact' : '') + '</small>' : ''}${lines.map((l) => '<p>' + l + '</p>').join('')}`;
        for (const b of $('air-list').children)
          b.setAttribute('aria-pressed', String(Number(b.dataset.high) === i));
      }
      if (items.length) {
        for (const b of $('air-list').children) b.onclick = () => inspect(Number(b.dataset.high));
        inspect(0);
      }
    }
    render();
  }
  root.PitchRestarts = { editor, report, highBalls };
})(window);
