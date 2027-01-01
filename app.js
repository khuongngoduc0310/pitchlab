(function () {
  'use strict';
  const { Defence, Tactics, Match, FORMS, INSTRUCTIONS, STEP, dist, makeField, Analytics } = window.PitchLab;
  const { Clubs, FEET, skillsFor, skillProfile, bodyNote, Spacing, local } = window.PitchLab;
  const Replay = window.PitchReplay || null;
  const PitchClubs = window.PitchClubs || null;
  const $ = (s) => document.getElementById(s),
    $$ = (s) => Array.from(document.querySelectorAll(s));
  const icons = {
    shield: 'M12 3 4 6v5c0 4 3 8 8 10 5-2 8-6 8-10V6z',
    dice: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM8 8h.1M12 12h.1M16 16h.1',
    down: 'm6 9 6 6 6-6',
    right: 'm9 6 6 6-6 6',
    restart: 'M3 5v6h6M3.5 10a8.6 8.6 0 1 1 1.7 7.8',
    question: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M9 9a3 3 0 1 1 4.6 2.5Q12 12.5 12 14M12 17h.01',
    expand: 'M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5',
    collapse: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
    play: 'M6 4 20 12 6 20Z',
    pause: 'M6.5 4h3.3v16H6.5zM14.2 4h3.3v16h-3.3z',
    step: 'M5 5l10 7-10 7zM19 5v14',
    frame: 'M3 5h14v14H3zM8 9l4 3-4 3zM21 5v14',
    watch: 'M2 12Q6 4.8 12 4.8T22 12Q18 19.2 12 19.2T2 12ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
    layers: 'M3 7l9-4.5L21 7l-9 4.5L3 7Zm0 5 9 4.5 9-4.5M3 17l9 4.5 9-4.5',
    pass: 'M6 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0M8.5 14l2-1.5M13 10.5l2-1.5M16 5h5v5M18 7.5 21 5',
    replay: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v6h6M12 8v4l3 2',
    film: 'M4 5h16v14H4zM8 5v14m8-14v14M4 9h4m8 0h4M4 15h4m8 0h4',
    shape:
      'M6 6h.05M18 6h.05M6 18h.05M18 18h.05M8 6h8M8 18h8M6 8v8m12-8v8M8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    cover: 'M12 3 4 6v5c0 4 3 8 8 10 5-2 8-6 8-10V6zM8 11l3 3 5-5',
    target: 'M20 12a8 8 0 1 0-16 0 8 8 0 1 0 16 0M12 2v5m0 10v5M2 12h5m10 0h5M12 12h.1',
    route: 'M4 18 14 8m-4 0h4v4M4 11V4h7m3 16h6v-6',
    name: 'M3 5h18v14H3zM6.5 9h4v5h-4zM14 10h4m-4 4h3',
    pulse: 'M2 12h5l3-8 4 16 3-8h5',
    scan: 'M9 3H4v5M15 3h5v5M4 16v5h5m6 0h5v-5M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 17q5-5 10 0',
    tactic: 'M3 5l5 5M8 5l-5 5m13 5 5 5m0-5-5 5M4 20c11 0 6-15 16-15m-4-3 4 3-2 5',
    bars: 'M4 20v-6h3v6zM10.5 20V9h3v11zM17 20V4h3v16z',
    sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    arrow: 'M5 19 18 6M8 6h10v10',
    history: 'M3 4v6h6M3 10a9.3 9.3 0 1 1 1 7M12 7v6l3 2',
    shirt: 'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3q-4 5-8 0Z',
    close: 'M5 5l14 14M5 19 19 5',
    check: 'm4 12 5 5L20 6',
  };
  const icon = (k) =>
    '<svg viewBox="0 0 24 24" fill="' +
    (['play', 'pause'].includes(k) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="' +
    (k === 'dice' ? 2.2 : 1.8) +
    '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[k] +
    '"/></svg>';
  $$('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  function crestLabel(name) {
    const words = String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    if (!words.length) return '?';
    if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
    const middle = words.length > 2 ? words[1][0] : '';
    return (words[0][0] + middle + words[words.length - 1][0]).toUpperCase();
  }
  function crest(s, clubs, id, name) {
    if (clubs && (id === 1734 || id === 1708))
      return `<svg viewBox="0 0 42 46" aria-hidden="true">
        <path d="M3 6 21 2 39 6v15Q38 37 21 44 4 37 3 21Z" fill="${s ? '#184a98' : '#f9fbff'}" stroke="#e4c26e" stroke-width="2"/>
        ${s ? '<path d="M11 5v30l7 6V4zm13-1v37l7-6V5Z" fill="#a91947"/>' : '<path d="m5 27 28-21 5 2v6L10 35Z" fill="#d9e5ff"/>'}
        <text x="21" y="27" text-anchor="middle" fill="${s ? '#fff' : '#193a7d'}" font-family="Inter, sans-serif" font-weight="800" font-size="14">${s ? 'FCB' : 'RM'}</text>
      </svg>`;
    if (clubs) {
      const base = s ? '#d94b3a' : '#2f6cd3',
        dark = s ? '#8c221d' : '#183f82',
        label = crestLabel(name);
      return `<svg viewBox="0 0 42 46" aria-hidden="true"><path fill="${dark}" stroke="${base}" stroke-width="2" d="M3 6 21 2 39 6v15Q38 37 21 44 4 37 3 21Z"/><path fill="${base}" d="M6 8 21 5 36 8v13Q35 34 21 41 7 34 6 21Z"/><path fill="${dark}" opacity=".34" d="M21 5 36 8v13Q35 34 21 41Z"/><text x="21" y="27" text-anchor="middle" fill="#fff" font-family="Inter, sans-serif" font-weight="800" font-size="${
        label.length > 2 ? 10 : 13
      }">${esc(label)}</text></svg>`;
    }
    const base = s ? '#fa603e' : '#3784fc',
      dark = s ? '#ac2a23' : '#17449f';
    const symbol = s
      ? '<path d="m10 14 12 6 10-6v5L22 26l-12-7zm0 9 12 6 10-6q-1 7-10 12-10-5-12-12Z" fill="white"/><path d="m21 7 1.4 3.2L26 11l-2.7 2.3.6 3.3-2.9-1.5-3 1.5.7-3.3L16 11l3.5-.8Z" fill="#fff4b3"/>'
      : '<path d="M9 29V14l6-2v16zm18-1V12l6 2v15zM8 20h26v3H8zm8-11h10v3H16z" fill="#ebf6ff"/><path d="M14 21q7-13 14 0M13 31q4-3 8 0t8 0M17 35q4-2 8 0" fill="none" stroke="#effaff" stroke-width="2"/>';
    return (
      '<svg viewBox="0 0 42 46" aria-hidden="true"><path fill="' +
      dark +
      '" stroke="' +
      base +
      '" stroke-width="2" d="M3 6 21 2 39 6v15Q38 37 21 44 4 37 3 21Z"/><path d="M6 8 21 5 36 8v13Q35 34 21 41 7 34 6 21Z" fill="' +
      base +
      '"/><path fill="' +
      dark +
      '" opacity=".36" d="M21 5 36 8v13Q35 34 21 41Z"/>' +
      symbol +
      '</svg>'
    );
  }
  const shirt = (p) =>
    '<svg viewBox="0 0 56 56" aria-hidden="true"><path fill="' +
    (p.s ? '#ec4b33' : '#286ee6') +
    '" d="M19 4 8 8 1 21l10 5 3-4v29h28V22l3 4 10-5-7-13-11-4Q28 12 19 4Z"/><path d="M8 8 19 4l5 7-11 7zm40 0-11-4-5 7 11 7" fill="#ffffff24"/><path d="M18 4q10 11 20 0M3 18l10 5m30 0 10-5" stroke="white" stroke-width="2" fill="none"/><text x="28" y="37" font-family="Manrope" font-size="19" text-anchor="middle" fill="white" font-weight="800">' +
    p.n +
    '</text></svg>';
  const time = (t) =>
    String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const replayTime = (t) => {
    const safe = Math.max(0, Number(t) || 0);
    return String(Math.floor(safe / 60)).padStart(2, '0') + ':' + (safe % 60).toFixed(1).padStart(4, '0');
  };
  const pct = (n) => Math.round(n * 100) + '%';
  const show = (id, v) => {
    const el = $(id);
    if (el.textContent !== String(v)) el.textContent = v;
  };
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const query = new URLSearchParams(location.search);
  const defaultLayers = (mode) => ({
    mode,
    shape: mode !== 'watch',
    runs: mode === 'tactical',
    passes: mode === 'tactical',
    cover: false,
    targets: false,
    options: mode === 'analysis',
    names: 'auto',
    defence: false,
    marks: true,
    shadow: true,
    threats: false,
  });
  const freshViews = () =>
    Object.fromEntries(['watch', 'tactical', 'analysis'].map((k) => [k, defaultLayers(k)]));
  let views = freshViews();
  let layers = Object.hasOwn(views, query.get('view')) ? views[query.get('view')] : views.watch;
  let reviewAtFullTime = [
    'heat',
    'pass',
    'receive',
    'network',
    'referee',
    'keeper',
    'headers',
    'contacts',
    'shots',
  ].find((key) => query.get('map') === key);
  const lengths = [3, 5, 10, 20, 90];
  const requestedMinutes = Number(query.get('minutes'));
  const requestedSeed = Number(query.get('seed'));
  let match = new Match({
      fixture: query.get('fixture') === 'lab' ? 'lab' : 'clubs',
      forwardMovement: query.get('support') === '1',
      roleSpacing: query.get('spacing') !== '0',
      attackingStage: ['0', '22', '23'].includes(query.get('attack')) ? Number(query.get('attack')) : 24,
      minutes: lengths.includes(requestedMinutes) ? requestedMinutes : 10,
      seed:
        Number.isInteger(requestedSeed) && requestedSeed > 0 && requestedSeed <= 4294967295
          ? requestedSeed
          : 2071,
    }),
    running = true,
    speed = 1,
    fastBreaks = true,
    selected = 8,
    tab = layers.mode === 'analysis' ? 'inspect' : 'tactics',
    team = layers.mode === 'tactical' && query.get('team') === '1' ? 1 : 0;
  const recorder = Replay ? new Replay.Recorder({ seconds: 12 }) : null;
  const highlights = [];
  const MAX_HIGHLIGHTS = 20;
  const replayLayers = {
    mode: 'replay',
    shape: false,
    cover: false,
    targets: false,
    options: false,
    names: 'auto',
    runs: false,
    defence: false,
    marks: false,
    shadow: false,
    threats: false,
  };
  let recorderFailed = false,
    lastGoalClip = null,
    replayPlayer = null;
  let lastName = -1,
    shownPlan = null,
    highlight = null,
    lastEvent = null,
    lastStats = -1,
    acc = 0,
    last = performance.now(),
    lastPaint = -1;
  const surface = makeField($('pitch'));
  const matchTime = (t) => {
    const half = match.duration / 2;
    const second = t >= half + match.firstAdded && match.half === 2;
    const end = second ? match.periodEnd : half;
    if (t >= end && match.duration >= 5400 && t - end > 0.01) return (second ? '90+' : '45+') + time(t - end);
    return time(t - (second ? match.firstAdded : 0));
  };
  const current = () => match.players[selected];
  // Watching the pressing unit must leave an explicit player pin intact.
  const pitchFocus = () =>
    tab === 'defending'
      ? (match.defence.lead ?? match.defence.screen ?? match.defence.cover ?? match.holder.id)
      : selected;
  function tickCost() {
    const skip = match.stop && fastBreaks && match.duration >= 5400 && match.stop.name !== 'Half-time';
    return skip ? STEP / Math.max(1, 8 / speed) : STEP;
  }
  function renderPitch() {
    const smooth = running && speed !== 'max' && !seekLoss && !seekRun && !$('modal').open;
    const settings = { ...layers, team, pinned: !$('follow').checked && tab !== 'defending' };
    surface.draw(match, pitchFocus(), settings, highlight, smooth ? acc / tickCost() : 1);
  }
  function disableRecorder(err) {
    if (!recorderFailed) {
      recorderFailed = true;
      console.warn('PitchLab replay recording stopped.', err);
    }
    syncReplayControls();
  }
  function useMatch(next) {
    match = next;
    surface.clearMotion();
    highlights.length = 0;
    lastGoalClip = null;
    recorderFailed = false;
    if (recorder) {
      try {
        recorder.attach(match);
        recorder.push(match);
      } catch (err) {
        disableRecorder(err);
      }
    }
    syncReplayControls();
  }
  function recordTick() {
    if (!recorder || recorderFailed) return;
    try {
      recorder.push(match);
    } catch (err) {
      disableRecorder(err);
    }
  }
  function archiveGoal(side) {
    if (!recorder || recorderFailed) {
      lastGoalClip = null;
      return;
    }
    const event = match.events.find((e) => e.kind === 'goal');
    const title = event ? event.text : 'Goal · ' + match.teamNames[side];
    const shot = match.shotLog[match.shotLog.length - 1];
    const focus =
      shot && shot.side === side && shot.result === 'goal' && Number.isInteger(shot.id)
        ? shot.id
        : Number.isInteger(match.lastTouch)
          ? match.lastTouch
          : null;
    const meta = {
      kind: 'goal',
      title,
      at: matchTime(match.t),
      side,
      score: [match.stats[0].goals, match.stats[1].goals],
      focus,
    };
    let clip;
    try {
      clip = recorder.clip(meta);
    } catch (err) {
      disableRecorder(err);
      lastGoalClip = null;
      return;
    }
    if (!clip) {
      lastGoalClip = null;
      return;
    }
    highlights.push(clip);
    if (highlights.length > MAX_HIGHLIGHTS) highlights.shift();
    lastGoalClip = clip;
    syncReplayControls();
  }
  function stepMain() {
    if (match.ended) return;
    const g0 = match.stats[0].goals;
    const g1 = match.stats[1].goals;
    match.step();
    recordTick();
    const n0 = match.stats[0].goals;
    const n1 = match.stats[1].goals;
    if (n0 > g0) archiveGoal(0);
    else if (n1 > g1) archiveGoal(1);
  }
  function advanceMain(seconds) {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n && !match.ended; i++) stepMain();
  }
  useMatch(match);
  let seekLoss = false,
    seekRun = null;
  function changePlay(value) {
    running = value && !match.ended;
    if (running) surface.clearMotion();
    if (!running) {
      seekLoss = false;
      seekRun = null;
    }
    show('nextRun', seekRun ? 'Cancel' : 'Next run');
    show('nextLoss', seekLoss ? 'Cancel search' : 'Next loss');
    const play = $('play'),
      text = match.ended ? 'Restart' : running ? 'Pause' : 'Play';
    play.innerHTML = '<i data-icon>' + icon(match.ended ? 'restart' : running ? 'pause' : 'play') + '</i>';
    play.title = text + ' (Space)';
    play.setAttribute('aria-label', text);
    $('status').classList.toggle('paused', !running);
    show('status', match.ended ? 'Final' : running ? 'Live' : 'Paused');
    last = performance.now();
    matchKey();
    if (!running) renderPitch();
  }
  let scenarioConfiguration = '';
  function reset(opts = {}, fresh = false) {
    seekRun = null;
    const base = fresh
      ? {
          fixture: match.fixture,
          forwardMovement: match.forwardMovement,
          roleSpacing: match.roleSpacing,
          attackingStage: match.attackingStage,
        }
      : match.configuration();
    const next = new Match({
      seed: match.seed,
      minutes: match.duration / 60,
      ...base,
      scenario: match.scenario,
      positions: match.positions,
      ...opts,
    });
    useMatch(next);
    acc = 0;
    shownPlan = null;
    lastName = -1;
    lastEvent = null;
    lastStats = -1;
    highlight = null;
    show('seed', match.seed);
    syncTactics();
    scenarioConfiguration = match.scenario ? JSON.stringify(match.configuration()) : '';
    changePlay(!match.scenario);
    syncScene();
    update(true);
  }
  function toggle() {
    if (match.ended) reset();
    else changePlay(!running);
    if (match.scenario) syncScene();
  }
  $('restart').onclick = () => reset();
  $('play').onclick = toggle;
  function stepBy(seconds) {
    if (match.ended) return;
    changePlay(false);
    for (let i = 0; i < Math.round(seconds / STEP) && !match.ended; i++) {
      surface.capture(match);
      stepMain();
    }
    acc = 0;
    update(true);
  }
  $('step').onclick = () => stepBy(0.3);
  $('frameStep').onclick = () => stepBy(STEP);
  $('speed').onchange = (e) => {
    speed = e.target.value === 'max' ? 'max' : Number(e.target.value);
    surface.clearMotion();
  };
  function showLayers(on) {
    $('pitchLayers').hidden = !on;
    $('layerToggle').setAttribute('aria-expanded', String(on));
  }
  function syncView() {
    for (const b of $$('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === layers.mode));
    for (const b of $$('[data-layer], [data-draw]')) {
      const k = b.dataset.layer || b.dataset.draw;
      b.setAttribute('aria-pressed', String(layers[k]));
    }
    for (const k of ['shape', 'targets', 'options'])
      $('key' + k[0].toUpperCase() + k.slice(1)).hidden = !layers[k];
    $('nameMode').value = layers.names;
    $('shapeSide').hidden = layers.mode !== 'tactical';
    $('frameStep').hidden = layers.mode !== 'analysis';
  }
  function activateView(mode) {
    if (seekRun || seekLoss) changePlay(false);
    layers = views[mode];
    showLayers(false);
    syncView();
  }
  function changeView(mode) {
    activateView(mode);
    changeTab(mode === 'analysis' ? 'inspect' : mode === 'tactical' || tab === 'defending' ? 'tactics' : tab);
  }
  for (const b of $$('[data-view]')) b.onclick = () => changeView(b.dataset.view);
  $('layerToggle').onclick = () => showLayers($('pitchLayers').hidden);
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.view-tools') && !$('pitchLayers').hidden) showLayers(false);
  });
  document.addEventListener('focusin', (e) => {
    if (!e.target.closest('.view-tools') && !$('pitchLayers').hidden) showLayers(false);
  });
  $('presetReset').onclick = () => {
    if (seekRun) changePlay(false);
    views[layers.mode] = layers = defaultLayers(layers.mode);
    layers.defence = tab === 'defending' && $('defLayer').checked;
    syncView();
    update(true);
  };
  $('nameMode').onchange = () => {
    layers.names = $('nameMode').value;
    renderPitch();
  };
  $('shapeTeam').onchange = () => {
    team = Number($('shapeTeam').value);
    syncTactics();
    update(true);
  };
  function setLayer(name) {
    if (name === 'names') {
      layers.names = { auto: 'all', all: 'off', off: 'auto' }[layers.names];
    } else {
      if (name === 'runs' && !match.attackingStage) return;
      if (seekRun && (name === 'runs' || name === 'cover')) changePlay(false);
      layers[name] = !layers[name];
      if (name === 'runs' && layers.runs) layers.cover = false;
      if (name === 'cover' && layers.cover) layers.runs = false;
    }
    syncView();
    if (name === 'runs' && layers.runs) changeTab('inspect');
    else update(true);
  }
  function matchKey() {
    const f = match.ball.flight;
    const clean = layers.mode === 'watch' && !layers.shape && !layers.options && !layers.targets;
    const frame = layers.mode === 'analysis' && !running;
    $('keyMovement').hidden = !window.PitchLab.PitchView.showMovement(layers);
    $('keySelected').hidden = layers.mode !== 'analysis' && $('follow').checked;
    $('keyCarrier').hidden = !clean && !frame;
    $('keyCarrier').classList.toggle('frame-info', frame);
    if (frame) show('carrierText', match.t.toFixed(2) + ' s');
    else if (clean) {
      const text = match.ended
        ? 'Full-time'
        : match.stop?.name ||
          (match.owner
            ? match.owner.last
            : f?.to != null
              ? match.players[f.from].last + ' → ' + match.players[f.to].last
              : f?.kind === 'shot'
                ? 'Shot'
                : 'Loose ball');
      show('carrierText', text + (match.ball.z > 0.65 ? ' · ' + match.ball.z.toFixed(1) + ' m high' : ''));
    }
  }
  function coverPanel() {
    const visible = layers.cover && !layers.defence;
    const showRuns = layers.runs && !!match.attackingStage && !layers.defence;
    $('runsLayer').hidden = $('runReview').hidden = !match.attackingStage;
    $('runRead').hidden = $('runKey').hidden = !showRuns;
    $('nextRun').disabled = match.ended;
    $('mainKey').hidden = layers.defence || visible || showRuns;
    if (!$('mainKey').hidden) matchKey();
    if (match.attackingStage) show('runCount', match.runStats.received + ' found');
    if (showRuns && tab === 'inspect') runPanel();
    $('coverKey').hidden = !visible;
    const unit = visible && window.PitchRotations.view(match);
    $('coverRead').hidden = !unit;
    if (!visible) return;
    const status = unit
      ? unit.status + ' · ' + unit.shape
      : match.stop?.name || (match.ended ? 'Full-time' : match.attackPhase || 'Waiting for possession');
    show('coverStatus', status);
    $('coverKey').classList.toggle('inactive', !unit);
    if (!unit || tab !== 'inspect') return;
    show('coverTeam', match.teamNames[unit.s] + ' cover');
    show('coverState', status);
    show('coverReason', unit.reason);
    const row = (ids, style, title) =>
      ids.length
        ? '<div><span class="' +
          style +
          '">' +
          title +
          '</span><div>' +
          ids
            .map((id) => {
              const p = match.players[id];
              return (
                '<button data-guard="' +
                id +
                '" aria-label="Inspect ' +
                p.last +
                '" title="' +
                p.last +
                '" aria-pressed="' +
                (id === selected) +
                '">' +
                p.n +
                '</button>'
              );
            })
            .join('') +
          '</div></div>'
        : '';
    const markup = row(unit.line, 'coverLine', 'Back line') + row(unit.screen, 'coverScreen', 'Screen');
    const shirts = $('coverShirts');
    if (shirts.dataset.summary !== markup) {
      shirts.innerHTML = markup;
      shirts.dataset.summary = markup;
    }
  }
  $('coverShirts').onclick = (e) => {
    const button = e.target.closest('button[data-guard]');
    if (button) pin(+button.dataset.guard);
  };
  $$('[data-layer]').forEach((btn) => (btn.onclick = () => setLayer(btn.dataset.layer)));
  function changeTab(value) {
    if (value === 'defending' && layers.mode !== 'analysis') activateView('analysis');
    tab = value;
    layers.defence = value === 'defending' && $('defLayer').checked;
    $$('[data-tab]').forEach((btn) => {
      const t = btn.dataset.tab;
      btn.setAttribute('aria-pressed', String(t === tab));
      $(t).hidden = t !== tab;
    });
    highlight = null;
    syncTactics();
    update(true);
  }
  $$('[data-tab]').forEach((btn) => (btn.onclick = () => changeTab(btn.dataset.tab)));
  $$('[data-side]').forEach(
    (btn) =>
      (btn.onclick = () => {
        team = Number(btn.dataset.side);
        changeTab('tactics');
      }),
  );
  $('latest').onclick = () => changeTab('stats');
  function focusMode() {
    const on = document.body.classList.toggle('focus');
    $('full').innerHTML = '<i data-icon>' + icon(on ? 'collapse' : 'expand') + '</i>';
    surface.resize();
    renderPitch();
  }
  $('full').onclick = focusMode;
  function pin(id) {
    selected = id;
    $('follow').checked = false;
    changeTab('inspect');
  }
  function runPanel() {
    const p = current(),
      a = p.run,
      passer = a && match.players[a.source];
    const read = match.owner === p && p.runRead;
    const saved = match.ball.flight?.decision?.route && match.ball.flight;
    const flight = saved && (saved.to === p.id || saved.from === p.id) && saved;
    let title = 'Attacking runs',
      phase = '',
      why = '',
      peer;
    if (flight) {
      title = flight.decision.route.kind;
      phase = 'Released';
      why =
        match.players[flight.from].last +
        ' played the ball into the path of ' +
        match.players[flight.to].last +
        '.';
      peer = match.players[p.id === flight.to ? flight.from : flight.to];
    } else if (a) {
      title = a.kind;
      phase = a.phase[0].toUpperCase() + a.phase.slice(1);
      const room = match.attackPicture ? match.attackPicture.line - local(p.s, p).x : null;
      const offside = room != null && room < -0.34;
      const state = offside ? 'Offside' : a.read;
      why = a.why;
      peer = passer;
      if (!['abort', 'recover'].includes(a.phase)) {
        const comment = {
          'Other choice':
            passer === match.owner && passer.plan
              ? 'saw the run and chose “' + passer.plan.label + '”.'
              : 'saw the run and preferred another option.',
          Selected: 'chose this pass.',
          Blocked: 'saw a defender who could intercept.',
          Unseen: 'missed the signal.',
          'Waiting for movement': 'is waiting for movement.',
          Offside: 'cannot play the pass while the runner is offside.',
          Released: 'released the pass.',
        }[state];
        const first =
          a.origin != null && a.link
            ? 'First pass from ' + match.players[a.origin].last + ' to ' + passer.last + '. '
            : '';
        const context =
          a.marker != null ? 'Nearest defender at the start · ' + match.players[a.marker].last + '. ' : '';
        why =
          first +
          (comment ? passer.last + ' ' + comment : context || 'Looking for a pass from ' + passer.last + '.');
        if (room != null && !a.support && match.owner === passer)
          why += offside
            ? ' ' + (-room).toFixed(1) + ' m beyond the line.'
            : ' ' + Math.max(0, room).toFixed(1) + ' m onside.';
        if (a.meeting && ['Selected', 'Other choice'].includes(state))
          why += ' Pass distance ' + dist(passer, a.meeting).toFixed(1) + ' m.';
      }
    } else if (read) {
      peer = match.players[read.id];
      title = read.kind;
      phase = read.state;
      const pass = p.options.find((o) => o.route && o.to === peer.id);
      why =
        peer.last +
        ' offered a run. ' +
        (pass
          ? 'Estimated completion ' +
            pct(pass.chance) +
            '. Chance of choosing this pass ' +
            pct(pass.prob) +
            '.'
          : 'Select the runner to inspect the route.');
    } else {
      const active = match.onField[match.side].find(
        (q) => q.run && !['abort', 'recover'].includes(q.run.phase),
      );
      const event = match.runLog.find((q) => q.id === p.id);
      if (event) {
        phase = matchTime(event.t);
        title = event.kind;
        why = event.text;
      } else
        why = match.ended
          ? 'Open the review to see both teams’ runs.'
          : 'Select a highlighted player or advance to the next passing opportunity.';
      peer = active;
    }
    show('runName', title);
    show('runPhase', phase);
    show('runWhy', why);
    $('runPeer').hidden = !peer || peer.sentOff;
    if (peer) {
      show('runPeer', 'View ' + peer.last);
      $('runPeer').onclick = () => pin(peer.id);
    }
  }
  $('nextRun').onclick = () => {
    if (seekRun) {
      changePlay(false);
      return;
    }
    seekRun = { after: match.runSerial };
    seekLoss = false;
    changePlay(true);
  };
  $('follow').onchange = () => update(true);
  $('pitch').addEventListener('click', (e) => {
    const id = surface.hit(e, match);
    if (id >= 0) pin(id);
  });
  $('pitch').onpointermove = (e) => {
    if (e.pointerType !== 'touch') surface.hoverAt(e, match);
  };
  $('pitch').onpointerleave = () => surface.hoverAt(null, match);
  function planFor(p) {
    const f = match.ball.flight;
    if (f && f.from === p.id)
      return { plan: f.decision, all: f.choices, at: f.decisionAt, phase: 'Ball in flight' };
    return {
      plan: p.plan,
      all: p.options,
      at: p.decisionAt,
      phase: match.owner === p ? 'On the ball' : match.side === p.s ? 'Off the ball' : 'Defending',
    };
  }
  function readSpacing(p) {
    const a = p.spacing;
    const visible = match.roleSpacing && a && !match.stop && !match.ended && !match.restartKick;
    $('spacingRead').hidden = !visible;
    if (!visible) return;
    const nearest = match.onField[p.s]
      .filter((q) => q !== p && q.n !== 1)
      .sort((u, v) => dist(p, u) - dist(p, v))[0];
    const peer = match.players[a.peer] || nearest;
    const here = Spacing.lane(local(p.s, p).y);
    show('laneName', Spacing.lanes[here]);
    show('laneShift', here === a.lane ? 'Same lane' : '→ ' + Spacing.lanes[a.lane]);
    $('spacingWhy').hidden = !a.why;
    show('spacingWhy', a.why);
    $('spacingPeer').hidden = !peer;
    if (peer) {
      $('spacingPeer').dataset.id = peer.id;
      show(
        'spacingPeer',
        (a.why ? 'Spacing with ' : 'Nearest · ') + peer.last + ' · ' + dist(p, peer).toFixed(1) + ' m →',
      );
    }
  }
  function inspector(force) {
    const p = current(),
      d = planFor(p),
      ip = match.side === p.s;
    if (lastName !== p.id) {
      $('shirt').style.setProperty('--kit', p.s ? '#992045' : '#f3f7ff');
      $('shirt').style.setProperty('--kit-text', p.s ? 'white' : '#132d53');
      $('shirt').innerHTML = shirt(p);
      show('name', p.name);
      lastName = p.id;
      $('pick').title = 'Choose a player · ' + match.teamNames[p.s] + ' #' + p.n;
      $('sideLabel').style.color = p.s ? 'var(--red)' : 'var(--blue)';
      show('sideLabel', match.teamNames[p.s]);
    }
    show('role', match.slot(p).pos + ' · ' + match.role(p) + (p.yellows ? ' · Booked' : ''));
    show('attackingRole', match.role(p, true));
    show('defendingRole', match.role(p, false));
    const fit = match.fit(p, ip);
    readSpacing(p);
    show('fitNote', fit.pos + ' · ' + fit.grade + ' · Role fit ' + fit.score + '/100');
    $('attackingRole').parentElement.classList.toggle('live-role', ip);
    $('defendingRole').parentElement.classList.toggle('live-role', !ip);
    if ((force || d.plan !== shownPlan) && d.plan) {
      shownPlan = d.plan;
      highlight = null;
      show('decTime', matchTime(d.at));
      show('action', d.plan.label);
      show('why', d.plan.why);
      $('execution').hidden = !d.plan.body;
      if (d.plan.body) show('execution', bodyNote(d.plan.body));
      $('actionIcon').innerHTML = icon(
        d.plan.type === 'shape' ? 'shape' : d.plan.type === 'shot' ? 'target' : 'arrow',
      );
      const list = d.all.slice(0, 4);
      if (!list.includes(d.plan)) list[list.length - 1] = d.plan;
      $('choices').replaceChildren();
      for (const o of list) {
        const btn = document.createElement('button');
        const chosen = o === d.plan;
        btn.className = 'choice' + (chosen ? ' active' : '');
        btn.title = 'Inspect decision · ' + o.why;
        btn.innerHTML =
          '<span class="optionText">' +
          o.label +
          (chosen ? icon('check') : '') +
          '</span><strong>' +
          pct(o.prob) +
          '</strong><span class="track"><i style="width:' +
          pct(o.prob) +
          '"></i></span>';
        btn.onclick = () => details(p, d);
        btn.onpointerenter = () => {
          if (!running) {
            highlight = o;
            renderPitch();
          }
        };
        btn.onpointerleave = () => {
          highlight = null;
          renderPitch();
        };
        $('choices').append(btn);
      }
      if (d.all.length > 4) {
        const more = document.createElement('button');
        more.className = 'extra';
        more.textContent = 'See all ' + d.all.length + ' options';
        more.onclick = () => details(p, d);
        $('choices').append(more);
      }
    }
    const context = ip ? match.attackPhase : match.defence.trigger;
    show('phase', match.ended ? 'Full-time' : match.stop?.name || d.phase + ' · ' + context);
    const partner = match.players[ip ? p.duty?.partner : (p.assignment?.backup ?? p.assignment?.mate)];
    $('partner').hidden = !partner || match.ended || !!match.stop;
    if (partner) {
      const relation = ip ? 'Partner' : p.assignment.backup != null ? 'Cover' : 'Opponent';
      show('partner', relation + ' · #' + partner.n + ' ' + partner.last + ' →');
      $('partner').dataset.id = partner.id;
    }
    const meter = (id, n, unit) => {
      const value = n.toFixed(1) + ' <em>' + unit + '</em>';
      if ($(id).innerHTML !== value) $(id).innerHTML = value;
    };
    meter('distance', dist(p, p.anchor), 'm');
    meter('toTarget', dist(p, p.target), 'm');
    meter('velocity', Math.hypot(p.vx, p.vy), 'm/s');
    const movement = window.PitchLab.PitchView.movementInfo(p);
    const relative = (angle) =>
      angle == null
        ? '—'
        : Math.abs(angle) < 3
          ? 'ahead'
          : Math.abs(angle) >= 178
            ? 'behind'
            : Math.abs(angle) + '° ' + (angle > 0 ? 'right' : 'left');
    show('movementMode', movement.mode.charAt(0).toUpperCase() + movement.mode.slice(1));
    show(
      'movementDirections',
      'From body · Look ' + relative(movement.look) + ' · Travel ' + relative(movement.travel),
    );
    const control = p.lastControl;
    const outcomes = {
      clean: 'Clean control',
      stretched: 'Stretched touch',
      heavy: 'Heavy touch',
      deflected: 'Deflected touch',
      spill: 'Lost control',
    };
    const contexts = { ground: 'Ground reception', cushion: 'Aerial cushion', dribble: 'Dribble touch' };
    const recent =
      control &&
      Number.isFinite(control.t) &&
      match.t >= control.t &&
      match.t - control.t < 3 &&
      !match.stop &&
      !match.restartKick &&
      !match.ended &&
      !!outcomes[control.outcome];
    $('controlRead').hidden = !recent;
    if (recent) {
      $('controlRead').dataset.outcome = control.outcome;
      show('controlOutcome', outcomes[control.outcome]);
      const detail = [contexts[control.context] || 'Ball touch'];
      if (Number.isFinite(control.pace))
        detail.push(
          control.pace.toFixed(1) +
            (control.context === 'dribble' ? ' m/s running speed' : ' m/s ball speed'),
        );
      if (
        Number.isFinite(control.delay) &&
        control.delay >= 0.05 &&
        control.outcome !== 'spill' &&
        control.outcome !== 'deflected'
      )
        detail.push(control.delay.toFixed(1) + ' s to settle');
      show('controlDetail', detail.join(' · '));
    }
    const delivery = p.lastDelivery;
    const recentDelivery =
      delivery &&
      Number.isFinite(delivery.t) &&
      match.t >= delivery.t &&
      match.t - delivery.t < 3 &&
      !match.stop &&
      !match.restartKick &&
      !match.ended;
    $('deliveryRead').hidden = !recentDelivery;
    if (recentDelivery) {
      show(
        'deliveryOutcome',
        (delivery.weight || 'Pass') +
          (delivery.weight ? ' pass' : '') +
          (delivery.oneTouch ? ' · One touch' : ''),
      );
      const signedMetres = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1) + ' m';
      const detail = [];
      if (Number.isFinite(delivery.speed)) detail.push(delivery.speed.toFixed(1) + ' m/s');
      if (Number.isFinite(delivery.weightError)) {
        const error = delivery.weightError;
        detail.push(
          Math.abs(error) < 0.05
            ? 'On weight'
            : Math.abs(error).toFixed(1) + ' m ' + (error > 0 ? 'long' : 'short'),
        );
      }
      if (Number.isFinite(delivery.directionError))
        detail.push('Direction ' + signedMetres(delivery.directionError));
      show('deliveryDetail', detail.join(' · '));
    }
  }
  function update(force = false) {
    if (match.ended && running) changePlay(false);
    if (match.scenario && force) {
      if (match.t === 0 && !running && scenarioConfiguration !== JSON.stringify(match.configuration())) {
        const cfg = match.configuration();
        const next = new Match({
          ...cfg,
          minutes: match.duration / 60,
          seed: match.seed,
          scenario: match.scenario,
          positions: match.positions,
        });
        useMatch(next);
        scenarioConfiguration = JSON.stringify(cfg);
      }
      syncScene();
    }
    $('step').disabled = match.ended;
    $('frameStep').disabled = match.ended;
    $('nextLoss').disabled = match.ended;
    syncReplayControls();
    if ($('follow').checked) selected = match.holder.id;
    if (current().sentOff) selected = match.onField[current().s][0].id;
    $('defKey').hidden = !layers.defence;
    coverPanel();
    const t = match.t;
    show('clock', matchTime(t));
    const added = match.addedTime ? ' · +' + match.addedTime / 60 : '';
    show('half', match.ended ? 'Full-time' : (match.half === 1 ? '1st half' : '2nd half') + added);
    for (const side of [0, 1]) {
      show('score' + side, match.stats[side].goals);
      const t = match.teams[side];
      const reds = match.stats[side].reds;
      show(
        'system' + side,
        reds
          ? match.onField[side].length + ' players · ' + reds + ' red'
          : side === match.side
            ? t.attack
            : t.defend,
      );
    }
    if (force || lastEvent !== match.events[0]) {
      lastEvent = match.events[0];
      $('latest').querySelector('span').textContent = matchTime(lastEvent.t) + '  ·  ' + lastEvent.text;
    }
    const b = $('banner'),
      banner = match.abandoned
        ? 'Abandoned'
        : match.ended
          ? 'Full-time'
          : match.stop?.name || (match.advantage ? 'Advantage' : '');
    b.hidden = !banner;
    b.classList.toggle('routine', !!match.stop?.piece && !match.ended);
    if (banner) {
      const text =
        banner +
        (match.ended
          ? '<small>Restart or choose a new seed</small>' +
            (highlights.length
              ? '<button class="banner-action" type="button" data-highlights>Watch highlights (' +
                highlights.length +
                ')</button>'
              : '')
          : banner === 'Goal'
            ? '<small>' +
              (match.events.find((e) => e.kind === 'goal')?.text.split(' · ')[1] || '') +
              ' · ' +
              match.teamNames[1 - match.stop.side] +
              '</small>' +
              (lastGoalClip
                ? '<button class="banner-action" type="button" data-replay-goal>Replay goal</button>'
                : '')
            : '') +
        (match.stop?.piece
          ? '<small>#' +
            match.players[match.stop.taker].n +
            ' ' +
            match.players[match.stop.taker].last +
            ' · ' +
            match.stop.piece.routine +
            '</small>'
          : '') +
        (match.stop && match.stop.name !== 'Half-time'
          ? '<small>Restart in ' +
            Math.max(1, Math.ceil(match.stop.at - match.t)) +
            ' s' +
            (fastBreaks && match.duration >= 5400 && speed !== 'max' ? ' · fast playback' : '') +
            '</small>'
          : '');
      if (b.innerHTML !== text) b.innerHTML = text;
    }
    show('pieceNote', match.teams[team].corners + ' corners');
    if (tab === 'tactics')
      show(
        'effectivePhase',
        match.ended
          ? 'Full-time'
          : match.stop?.name || (match.side === team ? match.attackPhase : match.defence.trigger),
      );
    if (tab === 'inspect') inspector(force);
    if (tab === 'defending') updateDefence();
    if (tab === 'stats' && (force || lastStats !== Math.floor(t * 3))) renderStats();
    renderPitch();
    if (match.ended && reviewAtFullTime) {
      const view = reviewAtFullTime;
      reviewAtFullTime = null;
      if (view === 'referee') refereeReport();
      else if (['keeper', 'contacts', 'headers'].includes(view)) highReview(view);
      else if (view === 'shots') $('shotReview').click();
      else
        openMap(view, {
          side: query.get('team') === '1' ? 1 : team,
          shirt: Number(query.get('shirt')),
          activity: query.get('activity'),
        });
    }
  }
  function frame(now) {
    const elapsed = Math.max(0, Math.min(0.15, (now - last) / 1000));
    last = now;
    if (running && !$('modal').open && !document.hidden) {
      if (seekRun) {
        const until = performance.now() + 10;
        do {
          stepMain();
          const owner = match.owner;
          const runner =
            owner &&
            match.onField[match.side].find((q) => {
              const r = q.run;
              return (
                r &&
                r.id > seekRun.after &&
                r.source === owner.id &&
                !['abort', 'recover'].includes(r.phase) &&
                (match.attackingStage === 22
                  ? r.phase === 'accelerate'
                  : r.meeting && ['Selected', 'Other choice'].includes(r.read))
              );
            });
          if (runner) {
            changePlay(false);
            pin(runner.id);
            break;
          }
        } while (!match.ended && performance.now() < until);
        acc = 0;
      } else if (seekLoss) {
        // Run ordinary ticks. Stop at the actual turnover before the
        // recovering players have time to move, even at Max speed.
        const until = performance.now() + 10;
        do {
          const before = match.side;
          stepMain();
          const loss = match.transition?.rotation;
          if (before === 0 && match.side === 1 && loss && !match.stop && !match.ended) {
            changePlay(false);
            if (!layers.cover) setLayer('cover');
            pin(loss.flanks[0]?.id ?? loss.line[0]);
            break;
          }
        } while (!match.ended && performance.now() < until);
        acc = 0;
      } else if (speed === 'max') {
        const until = performance.now() + 10;
        do {
          advanceMain(0.2);
        } while (!match.ended && performance.now() < until);
        acc = 0;
      } else {
        acc += elapsed * speed;
        while (!match.ended) {
          const cost = tickCost();
          if (acc < cost) break;
          surface.capture(match);
          stepMain();
          acc -= cost;
        }
      }
      if (match.ended || match.ticks !== lastPaint) {
        lastPaint = match.ticks;
        update();
      } else if (running && speed !== 'max' && !seekLoss && !seekRun) renderPitch();
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
  });
  window.addEventListener('resize', () => {
    surface.resize();
    renderPitch();
  });
  function updateDefence() {
    const d = match.defence;
    if (!d) return;
    const side = d.s,
      t = match.teams[side],
      off = match.ended || match.stop;
    const primary = match.players[d.lead],
      carrier = match.players[d.carrier];
    show('defTeam', match.teamNames[side] + ' · ' + t.defend);
    $('defTeam').style.setProperty('--club', side ? 'var(--red)' : 'var(--blue)');
    show('blockType', t.engagement);
    show('blockDepth', Math.round(d.line) + ' m line');
    show('trigger', match.ended ? 'Full-time' : match.stop?.name || d.trigger);
    const way = d.mode.trap === 'Balanced' ? 'Guard the goal' : 'Force play ' + d.mode.trap.toLowerCase();
    const priority = off
      ? 'Play is stopped. The last assignments remain visible.'
      : (d.regroup ? 'Recover the block' : d.engaged ? way : 'Hold the block') +
        ' · ' +
        d.change.toLowerCase() +
        '.';
    show('priority', priority);
    $('denyKey').hidden = d.jump == null;
    for (const btn of $$('[data-job]')) {
      const k = btn.dataset.job,
        p = match.players[d[k]];
      if (k === 'jump') {
        btn.hidden = !p;
        if (!p) continue;
      }
      btn.disabled = !p;
      const title = p
        ? '#' + p.n + ' ' + p.last
        : { lead: 'Hold the block', cover: 'No cover in range', screen: 'No free midfielder' }[k];
      const hint = p
        ? k === 'jump'
          ? 'Deny ' + match.players[d.receiver].last + ' · ' + match.players[d.backup].last + ' covers'
          : p.plan?.label || match.role(p, false)
        : {
            lead: 'Waiting for a trigger',
            cover: 'Delay if isolated',
            screen: 'Protect through the back line',
          }[k];
      const signature = title + ' ' + hint + ' ' + (p ? Defence.pressure(match, p).value : '');
      if (btn.dataset.sig !== signature) {
        btn.dataset.sig = signature;
        btn.querySelector('b').textContent = title;
        btn.querySelector('small').textContent = hint;
        btn.querySelector('strong').textContent = p ? Defence.pressure(match, p).value : '–';
        btn.title = p ? 'Inspect ' + p.name + ' · ' + match.role(p, false) : hint;
      }
    }
    const free = match.ball.flight,
      owner = match.owner;
    const gap = primary ? dist(primary, match.ball) : null;
    const front = primary && carrier && (carrier.x - primary.x) * (side ? -1 : 1) >= 0;
    const exposed = owner ? Math.round((match.ball.exposure || 0) * 100) : 0;
    show(
      'duelTitle',
      free ? 'Ball in flight' : owner ? 'vs #' + owner.n + ' ' + owner.last : 'Ball pressure',
    );
    show('duelGap', !off && primary ? gap.toFixed(1) + ' m to ball' : '–');
    show(
      'duelState',
      off
        ? 'Stopped'
        : free
          ? free.kind === 'loose'
            ? 'Loose ball'
            : free.kind === 'shot'
              ? 'Shot'
              : 'Pass'
          : primary?.commit?.label || (!primary ? 'Holding shape' : front ? 'Goal-side' : 'Recovering'),
    );
    show('touchState', !off && owner ? 'Exposure ' + exposed + '%' : '');
    $('exposureBar').firstElementChild.style.width = (!off ? exposed : 0) + '%';
    const risk = d.threats[0];
    let text = 'No open runner';
    if (risk) {
      const q = match.players[risk.id],
        mark = match.squads[side].find((p) => p.assignment?.mate === risk.id);
      text = 'Top threat · ' + q.last + ' · ' + (mark ? 'marked by ' + mark.last : 'no assigned marker');
    }
    show('threat', text);
    $('threat').title = text;
  }
  $$('[data-job]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const id = match.defence[btn.dataset.job];
        if (id !== null) pin(id);
      }),
  );
  $('defLayer').onchange = () => {
    layers.defence = $('defLayer').checked;
    update(true);
  };
  $$('[data-draw]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const k = btn.dataset.draw;
        layers[k] = !layers[k];
        btn.setAttribute('aria-pressed', String(layers[k]));
        if (layers[k]) {
          $('defLayer').checked = true;
          layers.defence = true;
        }
        update(true);
      }),
  );
  $('duelLog').onclick = () => {
    const rows = match.defLog.map(
      (e) =>
        '<details class="event-detail"><summary><time>' +
        matchTime(e.t) +
        '</time> <i class="team-dot ' +
        (match.players[e.id].s ? 'away-dot' : 'home-dot') +
        '"></i> ' +
        e.text +
        '</summary><small>' +
        e.detail +
        '</small></details>',
    );
    const totals = match.stats
      .map(
        (s, i) =>
          '<div><h3>' +
          match.teamNames[i] +
          '</h3><p>' +
          s.tackles +
          ' / ' +
          s.attempts +
          ' won<br>' +
          s.knockaways +
          ' knocked loose<br>' +
          s.handovers +
          ' handovers<br>' +
          s.fouls +
          ' fouls</p></div>',
      )
      .join('');
    dialog(
      'Challenges & handovers',
      '<div class="roster">' +
        totals +
        '</div><small>Wins include knockaways. Attempts include interrupted challenges. Select an event for details.</small>' +
        (rows.join('') || '<p>Waiting for the first challenge or handover.</p>'),
    );
  };
  function selectField(id, label, items, selected) {
    return (
      '<label class="field">' +
      label +
      '<select id="' +
      id +
      '">' +
      items
        .map((item) => '<option' + (item === selected ? ' selected' : '') + '>' + item + '</option>')
        .join('') +
      '</select></label>'
    );
  }
  function planDialog(side) {
    const t = match.teams[side];
    const titles = {
      engagement: 'Line of engagement',
      lineMode: 'Back line',
      transition: 'After losing the ball',
      trap: 'Pressing trap',
      tackling: 'Challenges',
      crosses: 'Wide defence',
    };
    dialog(
      match.teamNames[side] + ' · Defensive plan',
      '<div class="policy-grid">' +
        Object.entries(Defence.TACTICS)
          .map(([key, values]) => selectField('team-' + key, titles[key], values, t[key]))
          .join('') +
        '</div>' +
        '<label class="field"><span>Defensive width · <output id="defWidthValue">' +
        t.defWidth +
        '</output></span><input type="range" min="0" max="100" value="' +
        t.defWidth +
        '" id="team-defWidth"></label>' +
        '<label class="switch setting keeper-setting"><input id="stopShort" type="checkbox" ' +
        (t.stopShort ? 'checked' : '') +
        '><span></span>Prevent short keeper distribution</label>' +
        '<p class="note">Engagement sets where the team steps out. The defensive line sets its depth. A pressing trap shapes the angle of approach.</p>' +
        '<button id="savePolicy" class="primary">Apply defensive plan</button>',
    );
    $('team-defWidth').oninput = (e) => show('defWidthValue', e.target.value);
    $('savePolicy').onclick = () => {
      const patch = { stopShort: $('stopShort').checked, defWidth: $('team-defWidth').valueAsNumber };
      for (const k of Object.keys(Defence.TACTICS)) patch[k] = $('team-' + k).value;
      match.setTactics(side, patch);
      syncTactics();
      update(true);
      modal.close();
    };
  }
  $('editBlock').onclick = () => planDialog(match.defence.s);
  $('planSettings').onclick = () => planDialog(team);
  const teamLabels = {
    mentality: 'Mentality',
    directness: 'Passing length',
    tempo: 'Tempo',
    build: 'Build-up',
    focus: 'Focus play',
    leftRun: 'Left side',
    rightRun: 'Right side',
    space: 'Pass targets',
    finalThird: 'Final third',
    delivery: 'Cross type',
    freedom: 'Creative freedom',
    regain: 'After winning the ball',
    keeperSpeed: 'Distribution speed',
    distribute: 'Distribute to',
    keeperLength: 'Keeper pass length',
    cover: 'Cover behind runs',
  };
  function attackDialog(side) {
    const t = match.teams[side];
    const group = (name, items) =>
      '<section class="plan-group"><h3>' +
      name +
      '</h3><div class="policy-grid">' +
      items.map((k) => selectField('team-' + k, teamLabels[k], Tactics.TEAM[k], t[k])).join('') +
      '</div></section>';
    dialog(
      match.teamNames[side] + ' · Attacking plan',
      '<div class="plan-columns">' +
        group('In possession', [
          'mentality',
          'tempo',
          'directness',
          'build',
          'space',
          'freedom',
          'focus',
          'finalThird',
        ]) +
        '<div>' +
        group('Movement & delivery', ['leftRun', 'rightRun', 'cover', 'delivery']) +
        '<label class="switch setting"><input type="checkbox" id="runsEnabled" ' +
        (t.overlap ? 'checked' : '') +
        '><span></span>Enable runs from full-back</label></div>' +
        group('After a regain', ['regain', 'keeperSpeed', 'distribute', 'keeperLength']) +
        '<div class="plan-tip"><h3>How the team adapts</h3><p id="planReadout"></p></div></div>' +
        '<button class="primary" id="applyAttack">Apply attacking plan</button>',
    );
    modal.className = 'team-editor';
    const advice = () => {
      const f = (k) => $('team-' + k).value,
        runs = $('runsEnabled').checked;
      for (const k of ['leftRun', 'rightRun', 'cover']) $('team-' + k).disabled = !runs;
      show(
        'planReadout',
        (runs ? 'Full-backs check for space and cover before a run. ' : 'Full-backs hold their lanes. ') +
          (f('regain') === 'Counterattack'
            ? 'Look for quick forward passes after a regain. '
            : f('regain') === 'Secure possession'
              ? 'Come short to keep the ball after a regain. '
              : 'Counter when defenders are outnumbered. ') +
          (f('space') === 'Mixed'
            ? 'Receivers choose how to meet each pass.'
            : 'A receiver’s own instructions take priority over team pass targets.'),
      );
    };
    $('dialogBody').onchange = advice;
    advice();
    $('applyAttack').onclick = () => {
      const patch = { overlap: $('runsEnabled').checked };
      for (const key of Object.keys(Tactics.TEAM)) patch[key] = $('team-' + key).value;
      match.setTactics(side, patch);
      syncTactics();
      update(true);
      modal.close();
    };
  }
  $('attackSettings').onclick = () => attackDialog(team);

  const ranges = [
    ['width', 'Attacking width'],
    ['line', 'Defensive line'],
    ['press', 'Pressing intensity'],
    ['risk', 'Passing risk'],
  ];
  for (const el of $$('select[data-set]')) {
    el.innerHTML = Object.keys(FORMS)
      .map((s) => '<option>' + s + '</option>')
      .join('');
    el.onchange = () => {
      match.setTactics(team, { [el.dataset.set]: el.value });
      update(true);
    };
  }
  for (const [name, label] of ranges) {
    const box = document.createElement('div');
    box.innerHTML =
      '<label><span class="section-title"><span>' +
      label +
      '</span><output id="v' +
      name +
      '"></output></span><input type="range" id="r' +
      name +
      '" min="0" max="100"></label>';
    $('ranges').append(box);
    $('r' + name).oninput = (e) => {
      show('v' + name, e.target.value);
    };
    $('r' + name).onchange = (e) => {
      match.setTactics(team, { [name]: Number(e.target.value) });
      update(true);
    };
  }
  function syncFixture() {
    const clubs = match.fixture === 'clubs';
    document.body.dataset.fixture = match.fixture;
    $('squadOpen').hidden = !clubs;
    if ($('teamsOpen')) $('teamsOpen').hidden = !clubs;
    document.querySelector('.tagline').textContent = match.forwardMovement
      ? 'Forward movement preview'
      : 'Match simulator · 1.6';
    document.title = 'PitchLab 1.6 — ' + match.teamNames.join(' vs ');
    match.teamNames.forEach((name, s) => ($('shapeTeam').options[s].textContent = name));
    $$('[data-club]').forEach((el) => (el.textContent = match.teamNames[el.dataset.club]));
    $$('[data-side]').forEach((el) => (el.title = 'Edit ' + match.teamNames[el.dataset.side] + ' tactics'));
    for (const s of [0, 1])
      $('crest' + s).innerHTML = crest(s, clubs, match.clubIds?.[s], match.teamNames[s]);
  }
  function syncTactics() {
    syncFixture();
    $('shapeTeam').value = String(team);
    const t = match.teams[team];
    $$('[data-team]').forEach((btn) =>
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.team) === team)),
    );
    $$('select[data-set]').forEach((el) => (el.value = t[el.dataset.set]));
    for (const [key] of ranges) {
      $('r' + key).value = t[key];
      show('v' + key, t[key]);
    }
    show(
      'policySummary',
      t.engagement +
        ' · ' +
        t.transition +
        ' · ' +
        (t.trap === 'Balanced' ? 'Neutral trap' : t.trap + ' trap'),
    );
    show('attackSummary', t.mentality + ' · ' + t.directness + ' passing · ' + t.tempo + ' tempo');
    $('overlap').checked = t.overlap;
    $('vary').checked = match.vary;
  }
  $$('[data-team]').forEach(
    (btn) =>
      (btn.onclick = () => {
        team = Number(btn.dataset.team);
        syncTactics();
        update(true);
      }),
  );
  $('overlap').onchange = (e) => {
    match.setTactics(team, { overlap: e.target.checked });
    update(true);
  };
  $('vary').onchange = (e) => {
    match.vary = e.target.checked;
    // Variation takes effect at the next decision.
    update(true);
  };
  function highReview(initial) {
    window.PitchRestarts.highBalls({ match, modal, dialog, matchTime, initial });
  }
  $('airReview').onclick = () => highReview();
  function renderStats() {
    lastStats = Math.floor(match.t * 3);
    window.PitchMaps.preview(match, team, !running);
    const [a, b] = match.stats;
    show('shotCount', match.shotLog.length + (match.shotLog.length === 1 ? ' attempt' : ' attempts'));
    show('airCount', match.airLog.length + (match.airLog.length === 1 ? ' contact' : ' contacts'));
    show('refNote', a.yellows + b.yellows + ' yellow · ' + (a.reds + b.reds) + ' red');
    show('liveTime', time(a.possession + b.possession));
    const distance = (s) => +(match.squads[s].slice(1).reduce((v, p) => v + p.metres, 0) / 10000).toFixed(1);
    const pos = Math.round((a.possession * 100) / (a.possession + b.possession || 1));
    const rows = [
      [
        'Possession',
        a.possession + b.possession ? pos : 50,
        a.possession + b.possession ? 100 - pos : 50,
        '%',
      ],
      ['Shots', a.shots, b.shots],
      ['On target', a.onTarget, b.onTarget],
      ['Expected goals (xG)', a.xG, b.xG],
      ['Outside the box', a.longShots, b.longShots],
      ['Hit woodwork', a.woodwork, b.woodwork],
      ['Corners', a.corners, b.corners],
      ['Throw-ins', a.throws, b.throws],
      ['Passes', a.passes, b.passes],
      [
        'Mean pass length',
        Math.round(a.passMetres / (a.passes || 1)),
        Math.round(b.passMetres / (b.passes || 1)),
        ' m',
      ],
      ['Crosses incl. cutbacks', a.crosses, b.crosses],
      ['Aerial duels won', a.aerialWins, b.aerialWins],
      ['Headed shots', a.headedShots, b.headedShots],
      ['Headed layoffs', a.layoffs, b.layoffs],
      ['Second balls won', a.secondBalls, b.secondBalls],
      ['High claims', a.claims, b.claims],
      ['Punches', a.punches, b.punches],
      ['Headed clearances', a.clearances, b.clearances],
      ['Rotations released', a.released, b.released],
      ['Outlet passes', a.outletPasses, b.outletPasses],
      ['Completed passes', a.completed, b.completed],
      [
        'Completion',
        Math.round((100 * a.completed) / (a.passes || 1)),
        Math.round((100 * b.completed) / (b.passes || 1)),
        '%',
      ],
      ['Interceptions', a.intercepts, b.intercepts],
      ['Final-third regains', a.highWins, b.highWins],
      ['Challenges', a.attempts, b.attempts],
      ['Tackles won', a.tackles, b.tackles],
      ['Fouls', a.fouls, b.fouls],
      ['Yellow cards', a.yellows, b.yellows],
      ['Red cards', a.reds, b.reds],
      ['Advantages played', a.advantages, b.advantages],
      ['Free kicks', a.freeKicks, b.freeKicks],
      ['Penalties', a.penalties, b.penalties],
      ['Saves', a.saves, b.saves],
      ['Parries', a.parries, b.parries],
      ['Blocks', a.blocks, b.blocks],
      ['Avg. outfield distance', distance(0), distance(1), ' km'],
    ];
    $('numbers').innerHTML = rows
      .map(
        ([label, x, y, suffix = '']) =>
          '<div class="stat"><div><b>' +
          (label === 'Expected goals (xG)' ? x.toFixed(2) : x) +
          suffix +
          '</b><small>' +
          label +
          '</small><b>' +
          (label === 'Expected goals (xG)' ? y.toFixed(2) : y) +
          suffix +
          '</b></div><div class="stat-line"' +
          (!x && !y ? ' style="opacity:.3"' : '') +
          '><span style="width:' +
          (x + y ? pct(x / (x + y)) : '50%') +
          '"></span></div></div>',
      )
      .join('');
    show('matchLength', match.duration / 60 + ' min match');
    const feed = match.events
      .map(
        (e) =>
          '<div class="event ' +
          e.kind +
          '"><time>' +
          matchTime(e.t) +
          '</time><i class="team-dot ' +
          (e.side == null ? '' : e.side ? 'away-dot' : 'home-dot') +
          '"></i><span>' +
          e.text +
          '</span></div>',
      )
      .join('');
    if (feed !== $('feed').innerHTML) $('feed').innerHTML = feed;
  }
  const modal = $('modal');
  function visualise(side = team, initial = 'loss') {
    window.PitchBoard.open({
      match,
      team: side,
      selected: current(),
      modal,
      dialog,
      matchTime,
      initial,
      applied(id) {
        team = side;
        syncTactics();
        if (tab === 'inspect') {
          selected = id;
          $('follow').checked = false;
        }
      },
    });
  }
  $('boardOpen').onclick = () => visualise();
  function setPieces() {
    window.PitchRestarts.editor({
      match,
      team,
      modal,
      dialog,
      apply(side, teams) {
        team = side;
        teams.forEach((t, s) => match.setTactics(s, window.PitchLab.Pieces.settings(t)));
        syncTactics();
        update(true);
      },
    });
  }
  function refereeReport() {
    window.PitchRestarts.report({ match, modal, dialog, matchTime });
  }
  $('pieceOpen').onclick = setPieces;
  $('refOpen').onclick = refereeReport;
  $('liveBoard').onclick = () => visualise(current().s, 'live');
  function openMap(view, filters = {}) {
    window.PitchMaps.open({ m: match, view, side: team, dialog, modal, matchTime, ...filters });
  }
  $$('[data-open-map]').forEach((button) => (button.onclick = () => openMap(button.dataset.openMap)));
  $('runReview').onclick = $('runHistory').onclick = () => {
    const s = match.runStats;
    const numbers = [
      ['Runs signalled', s.started],
      ['Seen by passer', s.recognised],
      ['Open at least once', s.available],
      ['Open but unseen', s.overlooked],
      ['Open but unused', s.declined],
      ['Passes cancelled', s.cancelled],
      ['Passes released', s.released],
      ['Runner received', s.received],
      ['Runs called off', s.aborted],
      ['Blindside runs', s.blindside],
      ['Double movements', s.doubleMoves],
      ['Box assignments', s.boxRuns],
      ['One-twos completed', s.oneTwoComplete],
      ['Third-man moves completed', s.thirdManComplete],
    ];
    dialog(
      'Attacking runs',
      '<p class="runIntro">Both teams · ' +
        matchTime(match.t) +
        ' · A runner can be seen while the passing lane is blocked. A combination counts only after the intended player controls the second pass.</p>' +
        '<div class="runGrid">' +
        numbers.map(([name, n]) => '<div>' + name + '<strong>' + n + '</strong></div>').join('') +
        '</div>' +
        '<h3>Recent movement</h3><div id="runEvents"></div>',
    );
    const list = $('runEvents');
    if (!match.runLog.length) list.textContent = 'No runs yet.';
    for (const e of match.runLog) {
      const row = document.createElement('div');
      const clock = document.createElement('time'),
        name = document.createElement('strong'),
        body = document.createElement('p');
      clock.textContent = matchTime(e.t);
      name.textContent = match.players[e.id].last + ' · ' + e.kind;
      name.className = e.side ? 'runAway' : 'runHome';
      body.textContent = e.text;
      row.append(clock, name, body);
      list.append(row);
    }
  };
  $('shotReview').onclick = () => {
    const shots = match.shotLog;
    const paths = shots.map(Analytics.shotPath);
    let visible = [],
      selectedShot = -1,
      showAll = true;
    const pitch =
      '<svg id="shotPitch" viewBox="-2 -4 72 39" aria-label="Shot locations and directions, attacking upwards" role="img">' +
      '<defs><pattern id="mow" width="68" height="10" patternUnits="userSpaceOnUse"><rect width="68" height="5" fill="#a6ead8" opacity=".035"/></pattern></defs>' +
      '<rect width="68" height="108" fill="url(#mow)"/><g stroke="#d9fbe59c" stroke-width=".22" fill="none">' +
      '<path d="M0 105V0H68V105M13.84 0v16.5h40.32V0M24.84 0v5.5h18.32V0M30.34 0v-2h7.32v2M26.688 16.5a9.15 9.15 0 0 0 14.624 0"/>' +
      '<circle cx="34" cy="11" r=".26" fill="white"/></g>' +
      '<g id="otherFlights" pointer-events="none"></g><g id="shotDots"></g>' +
      '<g id="chosenFlight" pointer-events="none"></g></svg>';
    dialog(
      'Shot map',
      '<div class="shot-filters"><button data-shots="both">All shots</button>' +
        match.teamNames
          .map(
            (name, s) =>
              '<button data-shots="' +
              s +
              '"><i class="team-dot ' +
              (s ? 'away-dot' : 'home-dot') +
              '"></i>' +
              name +
              '</button>',
          )
          .join('') +
        '<button id="allFlights" aria-pressed="true">All paths</button></div>' +
        '<div class="shot-layout"><div><div id="shotSummary"></div><div class="shot-field">' +
        pitch +
        '</div>' +
        '<p class="shot-key"><span>➜ Selected path</span> · Larger dots mean higher xG · White centre means goal</p>' +
        '<div id="shotDetail"></div><details id="shotEstimate" hidden><summary>How is this xG calculated?</summary>' +
        '<div id="shotFormula"></div></details></div><div id="shotList" aria-label="Shot history"></div></div>' +
        '<p class="shot-note">Both teams attack upwards. Arrows track the ball to the goal line, a save or a block. Height is shown below the pitch. PitchLab estimates xG before the ball travels.</p>',
    );
    modal.className = 'shot-editor';
    function drawPath(i, active) {
      const path = paths[i];
      if (path.length < 2) return '';
      const start = path.at(-2),
        end = path.at(-1);
      const d = dist(start, end);
      const color = active ? 'var(--accent)' : shots[i].side ? '#ff9d87' : '#95c8ff';
      const points = path.map((p) => p.x + ',' + p.y).join(' ');
      const angle = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
      const head = Math.min(d * 0.64, active ? 1.8 : 1.15);
      const line = '<polyline points="' + points + '" fill="none" stroke-linejoin="round" ';
      return (
        '<g fill="' +
        color +
        '" opacity="' +
        (active ? 1 : 0.52) +
        '">' +
        (active ? line + 'stroke="#123327" stroke-width=".72"/>' : '') +
        line +
        'stroke="' +
        color +
        '" stroke-width="' +
        (active ? 0.38 : 0.19) +
        '"/>' +
        (d < 1.5
          ? '<circle cx="' + end.x + '" cy="' + end.y + '" r=".46" stroke="#123327" stroke-width=".17"/>'
          : '<path d="M0 0L-1 -.49L-.78 0L-1 .49Z" transform="translate(' +
            end.x +
            ' ' +
            end.y +
            ') rotate(' +
            angle +
            ') scale(' +
            head +
            ')"/>') +
        (path.length === 3 ? '<circle cx="' + start.x + '" cy="' + start.y + '" r=".4"/>' : '') +
        '</g>'
      );
    }
    function renderPaths() {
      $('otherFlights').innerHTML = showAll
        ? visible
            .filter((i) => i !== selectedShot)
            .map((i) => drawPath(i, false))
            .join('')
        : '';
      $('chosenFlight').innerHTML = selectedShot >= 0 ? drawPath(selectedShot, true) : '';
    }
    $('allFlights').onclick = () => {
      showAll = !showAll;
      $('allFlights').setAttribute('aria-pressed', String(showAll));
      renderPaths();
    };
    function explain(shot) {
      const f = shot.estimate;
      $('shotEstimate').hidden = !shot.penalty && !f;
      if (shot.penalty) {
        $('shotFormula').textContent =
          'Every penalty starts at 0.76 xG. The kick and goalkeeper reaction determine the outcome.';
        return;
      }
      if (!f) return;
      const number = (v) => v.toFixed(3);
      const factors = [
        ['Distance at ' + shot.range.toFixed(1) + ' m', number(f.distance)],
        ['Keeper position bonus', '+ ' + number(f.keeper)],
        ['Goal angle of ' + Math.round((shot.angle * 180) / Math.PI) + '°', '× ' + number(f.angle)],
        ['Open paths between defenders', '× ' + number(f.lanes)],
        ['Nearby pressure', '× ' + number(f.pressure)],
        ['Base chance', number(f.base)],
        [shot.header ? 'Header contact' : 'Body balance and pressure', '× ' + number(f.contact)],
        ['Estimated chance', (shot.xG * 100).toFixed(1) + '%'],
      ];
      $('shotFormula').innerHTML =
        '<p>PitchLab checks nine paths across the goal. Add the keeper bonus to the distance value, then apply each multiplier.</p>' +
        factors.map(([label, v]) => '<div><span>' + label + '</span><b>' + v + '</b></div>').join('') +
        '<p>The base chance is limited to 0.002–0.940 before the final adjustment. Factors are rounded. This is a simulation estimate.</p>';
    }
    function endLabel(shot, index) {
      if (!shot.end) return '';
      const end = paths[index].at(-1),
        by = match.players[shot.end.by];
      const across = end.x - 34;
      const side =
        Math.abs(across) < 0.05
          ? 'Centre'
          : Math.abs(across).toFixed(1) + ' m ' + (across < 0 ? 'left' : 'right') + ' of centre';
      const label = by
        ? (shot.result === 'blocked' ? 'Blocked by ' : 'Keeper contact by ') + by.last
        : shot.via
          ? 'In off ' + match.players[shot.via.by].last
          : shot.result === 'in flight'
            ? 'In flight'
            : shot.result === 'whistle'
              ? 'Whistle'
              : end.y > 0.01
                ? 'Touchline'
                : 'Goal line';
      return '<p class="shot-end">' + label + ' · ' + side + ' · ' + shot.end.z.toFixed(1) + ' m high</p>';
    }
    function selectShot(index) {
      const shot = shots[index];
      if (!shot) return;
      selectedShot = index;
      renderPaths();
      explain(shot);
      const p = match.players[shot.id];
      $$('[data-attempt]').forEach((el) =>
        el.setAttribute('aria-pressed', String(Number(el.dataset.attempt) === index)),
      );
      const active = $('shotDots').querySelector('[data-attempt="' + index + '"]');
      if (active) $('shotDots').append(active);
      const where = shot.penalty ? 'Penalty' : shot.outside ? 'Outside the box' : 'Inside the box';
      const strike = !shot.header && !shot.penalty ? shot.strike : null;
      const strikeStats = [];
      if (strike) {
        if (strike.style === 'Driven' || strike.style === 'Lifted')
          strikeStats.push(['Strike', strike.style + (strike.weak ? ' · Weak' : '')]);
        if (Number.isFinite(strike.quality)) strikeStats.push(['Strike quality', pct(strike.quality)]);
        if (Number.isFinite(strike.turn)) strikeStats.push(['Body turn', Math.round(strike.turn) + '°']);
        if (Number.isFinite(strike.speed))
          strikeStats.push(['Player speed', strike.speed.toFixed(1) + ' m/s']);
        if (typeof shot.firstTime === 'boolean')
          strikeStats.push(['First-time shot', shot.firstTime ? 'Yes' : 'No']);
      }
      $('shotDetail').innerHTML =
        '<h3><span>' +
        matchTime(shot.t) +
        ' · #' +
        p.n +
        ' ' +
        p.name +
        '</span><b>' +
        shot.result +
        '</b></h3>' +
        '<p>' +
        where +
        (shot.header
          ? ' · header'
          : shot.foot
            ? ' · ' + shot.foot.toLowerCase() + ' foot' + (shot.weak ? ' (weaker)' : '')
            : '') +
        (shot.quick ? ' · within 10 s of a regain' : '') +
        '</p>' +
        '<div>' +
        [
          ['Distance', shot.range.toFixed(1) + ' m'],
          ['xG', shot.xG.toFixed(2)],
          ['Clear lane', pct(shot.visible)],
          ['Pressure', pct(shot.pressure)],
          ['Ball speed', shot.speed.toFixed(1) + ' m/s'],
          ...(shot.contact ? [['Contact', pct(shot.contact.quality)]] : []),
          ...strikeStats,
        ]
          .map(([name, v]) => '<span>' + name + '<strong>' + v + '</strong></span>')
          .join('') +
        '</div>' +
        endLabel(shot, index) +
        (shot.saveWindow
          ? '<p>Keeper ' +
            (shot.saveWindow.planted ? 'set' : 'moving') +
            ' at release · ' +
            shot.saveWindow.gap.toFixed(1) +
            ' m across · ' +
            shot.saveWindow.reaction.toFixed(2) +
            ' s to move after reacting.</p>'
          : '') +
        (shot.read?.edge > 0
          ? '<p>' +
            match.players[shot.read.alternative].last +
            ' offered a higher-rated opening before the shot.</p>'
          : '');
    }
    function filterShots(side) {
      $$('[data-shots]').forEach((btn) =>
        btn.setAttribute('aria-pressed', String(side === btn.dataset.shots)),
      );
      const list = shots
        .map((q, i) => ({ ...q, i }))
        .filter((q) => side === 'both' || String(q.side) === side);
      visible = list.map((q) => q.i);
      selectedShot = -1;
      $('shotEstimate').hidden = true;
      $('allFlights').disabled = list.length < 2;
      const depth = Math.max(35, ...visible.map((i) => paths[i][0].y + 4));
      $('shotPitch').setAttribute('viewBox', '-2 -4 72 ' + (depth + 4));
      const xG = list.reduce((sum, q) => sum + q.xG, 0);
      const goals = list.filter((q) => q.result === 'goal').length;
      const total = side === 'both' ? match.stats[0].goals + match.stats[1].goals : match.stats[side].goals;
      const other = total - goals;
      $('shotSummary').textContent =
        `${list.length} ${list.length === 1 ? 'shot' : 'shots'} · ${xG.toFixed(2)} xG · ` +
        `${goals} ${goals === 1 ? 'goal' : 'goals'} from shots` +
        (other > 0 ? ` · ${other} from other touches` : '');
      $('shotDots').innerHTML = list
        .map((q) => {
          const { x, y } = paths[q.i][0];
          const radius = 0.58 + Math.sqrt(q.xG) * 2.2;
          const color = q.side ? 'var(--red)' : 'var(--blue)';
          return (
            '<g data-attempt="' +
            q.i +
            '" transform="translate(' +
            x +
            ' ' +
            y +
            ')">' +
            '<title>' +
            matchTime(q.t) +
            ' · ' +
            match.players[q.id].last +
            ' · ' +
            q.result +
            '</title>' +
            '<circle r="' +
            radius +
            '" fill="' +
            color +
            '" stroke="#152428" stroke-width=".21"/>' +
            (q.result === 'goal' ? '<circle fill="white" r="' + radius * 0.54 + '"/>' : '') +
            '<circle class="dot-ring" fill="none" stroke-width=".28" r="' +
            (radius + 0.4) +
            '"/></g>'
          );
        })
        .join('');
      $('shotList').innerHTML = list
        .slice()
        .reverse()
        .map(
          (q) =>
            '<button data-attempt="' +
            q.i +
            '"><time>' +
            matchTime(q.t) +
            '</time><i class="team-dot ' +
            (q.side ? 'away-dot' : 'home-dot') +
            '"></i>' +
            '<strong>' +
            match.players[q.id].last +
            '</strong><span>' +
            q.result +
            '</span></button>',
        )
        .join('');
      $('shotList').scrollTop = 0;
      $('shotDetail').textContent = 'No shots yet. Return to the match to continue play.';
      if (list.length) selectShot(list.at(-1).i);
      else renderPaths();
      $$('[data-attempt]').forEach(
        (el) =>
          (el.onclick = () => {
            selectShot(Number(el.dataset.attempt));
            if (el.closest('svg'))
              $('shotList').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest' });
          }),
      );
    }
    $$('[data-shots]').forEach((btn) => (btn.onclick = () => filterShots(btn.dataset.shots)));
    filterShots('both');
  };
  function dialog(title, html) {
    disposeReplay();
    modal.className = '';
    $('dialogBody').onchange = null;
    show('dialogTitle', title);
    $('dialogBody').innerHTML = html;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  $('close').onclick = () => modal.close();
  modal.onclose = () => {
    disposeReplay();
    last = performance.now();
    highlight = null;
    update(true);
  };
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
  });
  function disposeReplay() {
    const player = replayPlayer;
    replayPlayer = null;
    if (!player) return;
    if (player.raf) cancelAnimationFrame(player.raf);
    player.raf = 0;
    if (player.surface && player.surface.destroy) player.surface.destroy();
    player.surface = null;
    player.view = null;
  }
  function syncReplayControls() {
    const replayButton = $('replay');
    if (replayButton) {
      const ready = !!(recorder && Replay && !recorderFailed && recorder.span() >= 0.5);
      replayButton.disabled = !ready;
      replayButton.title = ready
        ? 'Replay last 12 seconds (V)'
        : 'Replay last 12 seconds (V) - play a moment first';
    }
    const highlightsButton = $('highlights');
    if (highlightsButton) {
      highlightsButton.hidden = !highlights.length;
      highlightsButton.title = highlights.length ? 'Replay archived goals' : '';
      const label = $('highlightsLabel');
      if (label) label.textContent = 'Highlights (' + highlights.length + ')';
    }
  }
  function currentPassageClip() {
    if (!recorder || !Replay || recorderFailed || recorder.span() < 0.5) return null;
    try {
      return recorder.clip({
        kind: 'passage',
        title: 'Last 12 seconds',
        at: matchTime(match.t),
        focus: pitchFocus(),
        pinned: !$('follow').checked || tab === 'defending',
      });
    } catch (err) {
      disableRecorder(err);
      return null;
    }
  }
  function replayMarkup(clip, clipDuration) {
    const meta = clip.meta || {};
    const score = meta.score ? ' - ' + meta.score[0] + '-' + meta.score[1] : '';
    return (
      '<canvas id="replayPitch" class="replay-pitch" aria-label="Match replay"></canvas>' +
      '<div class="replay-controls">' +
      '<button id="replayToggle" class="soft" type="button" aria-label="Pause replay">Pause</button>' +
      '<button id="replayRestart" class="soft" type="button">Restart</button>' +
      '<label class="replay-speed">Speed <select id="replaySpeed" aria-label="Replay speed">' +
      '<option value="0.5">0.5x</option><option value="1" selected>1x</option></select></label>' +
      '<input id="replayTime" type="range" min="0" max="' +
      clipDuration +
      '" step="0.01" value="0" aria-label="Replay time">' +
      '</div>' +
      '<p class="replay-meta"><span id="replayMeta">' +
      esc((meta.title || '') + score + ' - ' + (meta.at || '')) +
      '</span><span id="replayClock">00:00.0 / ' +
      replayTime(clipDuration) +
      '</span></p>'
    );
  }
  function playClip(clip) {
    if (!clip || !Replay) return;
    const view = Replay.prepareView(clip);
    if (!view) return;
    const clipDuration = Replay.duration(clip);
    disposeReplay();
    const title = clip.meta && clip.meta.at ? 'Replay · ' + clip.meta.at : 'Replay';
    dialog(title, replayMarkup(clip, clipDuration));
    modal.className = 'replay';
    const canvas = $('replayPitch');
    if (!canvas) return;
    const surface = makeField(canvas);
    const state = {
      clip,
      view,
      surface,
      duration: clipDuration,
      time: 0,
      speed: 1,
      playing: clipDuration > 0,
      raf: 0,
      last: 0,
      focus: clip.meta && Number.isInteger(clip.meta.focus) ? clip.meta.focus : null,
    };
    replayPlayer = state;
    const draw = () => {
      if (replayPlayer !== state) return;
      const focus = Replay.applyView(state.view, state.clip, state.time, state.focus);
      const pinned = state.clip.meta?.pinned || state.clip.meta?.kind === 'goal';
      state.surface.draw(state.view.match, focus, { ...replayLayers, pinned, names: layers.names }, null);
      const slider = $('replayTime');
      if (slider) slider.value = String(Math.min(state.duration, Math.max(0, state.time)));
      const clock = $('replayClock');
      if (clock)
        clock.textContent =
          replayTime(state.time) +
          ' / ' +
          replayTime(state.duration) +
          (state.clip.meta?.at ? ' · ' + state.clip.meta.at : '');
    };
    const sync = () => {
      if (replayPlayer !== state) return;
      const toggle = $('replayToggle');
      if (toggle) {
        const label = state.playing
          ? 'Pause'
          : state.time >= state.duration && state.duration > 0
            ? 'Replay'
            : 'Play';
        toggle.textContent = label;
        toggle.setAttribute('aria-label', label + ' replay');
      }
      const meta = $('replayMeta');
      if (meta) {
        const info = state.clip.meta || {};
        const score = info.score ? ' - ' + info.score[0] + '-' + info.score[1] : '';
        meta.textContent = (info.title || '') + score + ' - ' + (info.at || '');
      }
    };
    const stopLoop = () => {
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
    };
    const tick = (now) => {
      if (replayPlayer !== state) return;
      state.raf = 0;
      if (!state.playing) return;
      const dt = Math.min(0.15, Math.max(0, (now - state.last) / 1000));
      state.last = now;
      state.time = Math.min(state.duration, state.time + dt * state.speed);
      if (state.time >= state.duration) {
        state.time = state.duration;
        state.playing = false;
      }
      draw();
      sync();
      if (state.playing) state.raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!state.playing) {
        if (state.time >= state.duration) state.time = 0;
        state.playing = true;
      }
      stopLoop();
      state.last = performance.now();
      state.raf = requestAnimationFrame(tick);
      sync();
    };
    const pause = () => {
      state.playing = false;
      stopLoop();
      sync();
    };
    const toggle = $('replayToggle');
    if (toggle)
      toggle.onclick = () => {
        if (state.playing) pause();
        else start();
      };
    const restart = $('replayRestart');
    if (restart)
      restart.onclick = () => {
        state.time = 0;
        state.playing = true;
        draw();
        start();
      };
    const speedSelect = $('replaySpeed');
    if (speedSelect)
      speedSelect.onchange = (e) => {
        state.speed = Number(e.target.value) === 0.5 ? 0.5 : 1;
      };
    const slider = $('replayTime');
    if (slider)
      slider.oninput = (e) => {
        state.playing = false;
        stopLoop();
        state.time = Math.max(0, Math.min(state.duration, Number(e.target.value) || 0));
        draw();
        sync();
      };
    draw();
    sync();
    if (state.playing) start();
  }
  function replayLast() {
    if (modal.open) return;
    const clip = currentPassageClip();
    if (clip) playClip(clip);
  }
  function openHighlights() {
    if (!highlights.length) return;
    disposeReplay();
    const rows = highlights
      .map((clip, i) => {
        const meta = clip.meta || {};
        const score = meta.score ? ' - ' + meta.score[0] + '-' + meta.score[1] : '';
        return (
          '<button class="highlight-row" type="button" data-highlight="' +
          i +
          '"><strong>' +
          esc(meta.at || '') +
          '</strong><span>' +
          esc((meta.title || 'Goal') + score) +
          '</span></button>'
        );
      })
      .join('');
    dialog(
      'Highlights',
      '<div class="highlight-list">' +
        rows +
        '</div><p class="note">Archived goal passages from this match. Replay does not change the score or statistics.</p>',
    );
    modal.className = 'highlights';
    $$('[data-highlight]').forEach((button) => {
      button.onclick = () => {
        const clip = highlights[Number(button.dataset.highlight)];
        if (clip) playClip(clip);
      };
    });
  }
  const replayButton = $('replay');
  if (replayButton) replayButton.onclick = replayLast;
  const highlightsButton = $('highlights');
  if (highlightsButton) highlightsButton.onclick = openHighlights;
  const banner = $('banner');
  if (banner)
    banner.addEventListener('click', (e) => {
      const target =
        e.target && e.target.closest ? e.target.closest('[data-replay-goal],[data-highlights]') : null;
      if (!target) return;
      e.preventDefault();
      if (target.hasAttribute('data-replay-goal')) {
        if (lastGoalClip) playClip(lastGoalClip);
      } else openHighlights();
    });
  async function openTeamPicker() {
    if (match.fixture !== 'clubs') return;
    if (!PitchClubs) {
      dialog('Choose teams', '<p>Team data is unavailable in this build.</p>');
      return;
    }
    dialog('Choose teams', '<div class="team-picker"><p class="tp-note">Loading clubs…</p></div>');
    modal.className = 'team-picker';
    let index;
    try {
      index = await PitchClubs.loadIndex();
    } catch (err) {
      $('dialogBody').innerHTML =
        '<div class="team-picker"><p class="tp-note">Could not load the club list. Check your connection and try again.</p></div>';
      console.warn('Club index failed.', err);
      return;
    }
    if (!modal.open) return;
    const byId = new Map();
    for (const league of index.leagues)
      for (const club of league.clubs)
        byId.set(club.id, { ...club, leagueId: league.id, leagueName: league.name });
    const currentIds =
      Array.isArray(match.clubIds) && match.clubIds.length === 2
        ? match.clubIds.slice()
        : (Clubs.teamIds || [1734, 1708]).slice();
    const state = {
      active: 0,
      leagueId: byId.get(currentIds[0])?.leagueId || index.leagues[0].id,
      query: '',
      selected: currentIds.slice(),
      busy: false,
    };
    dialog(
      'Choose teams',
      '<div class="team-picker">' +
        '<p class="tp-note">Premier League, La Liga, Ligue 1 and Bundesliga only. Real Madrid and Barcelona keep their approved 2026 squads.</p>' +
        '<div class="tp-slots" id="tpSlots"></div>' +
        '<div class="tp-tools">' +
        '<div class="tp-leagues" id="tpLeagues" role="tablist" aria-label="League"></div>' +
        '<label class="tp-search"><span>Search</span><input id="tpSearch" type="search" placeholder="Club name" autocomplete="off" spellcheck="false"></label>' +
        '</div>' +
        '<div class="tp-list" id="tpList" role="listbox" aria-label="Clubs"></div>' +
        '<div class="tp-actions">' +
        '<span id="tpStatus" role="status"></span>' +
        '<button class="soft" id="tpSwap" type="button">Swap sides</button>' +
        '<button class="primary" id="tpApply" type="button">Apply &amp; restart</button>' +
        '</div></div>',
    );
    modal.className = 'team-picker';
    const slotsEl = $('tpSlots'),
      leaguesEl = $('tpLeagues'),
      listEl = $('tpList'),
      searchEl = $('tpSearch'),
      statusEl = $('tpStatus'),
      applyEl = $('tpApply');
    function teamEntry(id) {
      return byId.get(id) || { id, name: match.teamNames[id === currentIds[0] ? 0 : 1] || 'Club', leagueName: '' };
    }
    function updateStatus() {
      const same = state.selected[0] === state.selected[1];
      const changed = state.selected[0] !== currentIds[0] || state.selected[1] !== currentIds[1];
      applyEl.disabled = state.busy || same;
      applyEl.textContent = state.busy
        ? 'Loading squads…'
        : changed
          ? 'Apply & restart'
          : 'Restart with these teams';
      statusEl.textContent = same
        ? 'Choose two different teams.'
        : state.busy
          ? 'Loading squads…'
          : '';
    }
    function renderSlots() {
      slotsEl.innerHTML = [0, 1]
        .map((s) => {
          const club = teamEntry(state.selected[s]);
          return (
            '<button type="button" class="tp-slot" data-tp-side="' +
            s +
            '" aria-pressed="' +
            (state.active === s) +
            '"><small>' +
            (s ? 'Away' : 'Home') +
            '</small><strong>' +
            esc(club.name) +
            '</strong><small>' +
            esc(club.leagueName || '') +
            '</small></button>'
          );
        })
        .join('<span class="tp-vs">vs</span>');
      for (const button of slotsEl.querySelectorAll('[data-tp-side]'))
        button.onclick = () => {
          state.active = Number(button.dataset.tpSide);
          renderSlots();
          renderList();
        };
    }
    function renderLeagues() {
      leaguesEl.innerHTML = index.leagues
        .map(
          (league) =>
            '<button type="button" role="tab" data-tp-league="' +
            league.id +
            '" aria-selected="' +
            (league.id === state.leagueId && !state.query) +
            '">' +
            esc(league.name) +
            '<small>' +
            league.clubs.length +
            '</small></button>',
        )
        .join('');
      for (const button of leaguesEl.querySelectorAll('[data-tp-league]'))
        button.onclick = () => {
          state.leagueId = button.dataset.tpLeague;
          state.query = '';
          searchEl.value = '';
          renderLeagues();
          renderList();
        };
    }
    function renderList() {
      const query = state.query.trim().toLowerCase();
      const source = query
        ? index.leagues.flatMap((league) =>
            league.clubs.map((club) => ({ ...club, leagueName: league.name })),
          )
        : (index.leagues.find((league) => league.id === state.leagueId)?.clubs || []).map((club) => ({
            ...club,
            leagueName: index.leagues.find((league) => league.id === state.leagueId)?.name || '',
          }));
      const clubs = source.filter((club) => !query || club.name.toLowerCase().includes(query));
      if (!clubs.length) {
        listEl.innerHTML = '<p class="tp-empty">No clubs match that search.</p>';
        return;
      }
      listEl.innerHTML = clubs
        .map((club) => {
          const sideIndex = state.selected.indexOf(club.id);
          const sideLabel = sideIndex >= 0 ? (sideIndex === 0 ? 'Home' : 'Away') : club.leagueName;
          return (
            '<button type="button" class="tp-club" data-tp-club="' +
            club.id +
            '" role="option" aria-selected="' +
            (sideIndex >= 0) +
            '"><strong>' +
            esc(club.name) +
            '</strong><small>' +
            esc(sideLabel) +
            '</small></button>'
          );
        })
        .join('');
      for (const button of listEl.querySelectorAll('[data-tp-club]'))
        button.onclick = () => {
          const id = Number(button.dataset.tpClub);
          if (state.selected[state.active] === id) return;
          const other = 1 - state.active;
          if (state.selected[other] === id) {
            const previous = state.selected[state.active];
            state.selected[state.active] = id;
            state.selected[other] = previous;
          } else state.selected[state.active] = id;
          renderSlots();
          renderList();
          updateStatus();
        };
    }
    searchEl.oninput = () => {
      state.query = searchEl.value;
      renderLeagues();
      renderList();
    };
    $('tpSwap').onclick = () => {
      state.selected = [state.selected[1], state.selected[0]];
      renderSlots();
      renderList();
      updateStatus();
    };
    applyEl.onclick = async () => {
      if (state.busy || state.selected[0] === state.selected[1]) return;
      state.busy = true;
      updateStatus();
      try {
        await PitchClubs.useTeams(state.selected);
        team = 0;
        reset(
          {
            fixture: 'clubs',
            forwardMovement: match.forwardMovement,
            roleSpacing: match.roleSpacing,
            attackingStage: match.attackingStage,
          },
          true,
        );
        modal.close();
      } catch (err) {
        state.busy = false;
        updateStatus();
        statusEl.textContent = 'Could not load those squads. Try again.';
        console.warn('Team selection failed.', err);
      }
    };
    renderSlots();
    renderLeagues();
    renderList();
    updateStatus();
  }
  $('teamsOpen').onclick = () => openTeamPicker();
  $('squadOpen').onclick = () => {
    const original = match.configuration().lineups;
    let lineups = original.map((xi) => xi.slice());
    const sideHTML = (s) => {
      const club = match.teamNames[s],
        side = match.squads[s];
      const order = side.slice().sort((a, b) => {
        if (a.n === 1 || b.n === 1) return a.n - b.n;
        const pa = match.slot(a, true),
          pb = match.slot(b, true);
        return pa.d - pb.d || pa.y - pb.y;
      });
      return `<section class="xi-side">
        <div class="xi-header"><span class="crest">${crest(s, true, match.clubIds?.[s], club)}</span>
          <div><h3>${club}</h3><small>${Clubs.squads[s].length} players</small></div>
          <strong>${match.teams[s].attack}</strong></div>
        ${order
          .map((p) => {
            const pos = match.slot(p, true).pos,
              i = p.n - 1;
            return `<label class="xi-row"><span>${p.n}</span><b>${pos}</b>
            <select aria-label="${club} · ${pos} · slot ${p.n}" data-xi="${s}" data-slot="${i}"></select>
            <small></small></label>`;
          })
          .join('')}
      </section>`;
    };
    dialog(
      'Starting elevens',
      `<div class="xi-grid">${sideHTML(0)}${sideHTML(1)}</div>
       <p class="xi-note">Numbers identify tactical slots. Choose a reserve or swap two starters. Roles stay with the slot.</p>
       <div class="xi-actions"><button class="soft" id="xiDefault">Default XIs</button>
         <span role="status" id="xiChanges"></span>
         <button class="primary" id="xiApply">Apply &amp; restart</button></div>`,
    );
    modal.className = 'xi-editor';
    const fields = $$('[data-xi]');
    function render() {
      let changed = 0;
      for (const field of fields) {
        const s = Number(field.dataset.xi),
          i = Number(field.dataset.slot);
        const xi = lineups[s],
          selected = xi[i];
        const pool = Clubs.squads[s].filter((p) => p.positions.includes('GK') === (i === 0));
        const player = pool.find((p) => p.playerId === selected);
        field.innerHTML = '';
        for (const starting of [false, true]) {
          const group = document.createElement('optgroup');
          group.label = starting ? 'Starting XI · swap' : 'Reserves';
          for (const p of pool) {
            if (xi.includes(p.playerId) !== starting) continue;
            const label = p.name + (p === player ? '' : ' · ' + p.positions.slice(0, 3).join('/'));
            group.append(new Option(label, p.playerId, false, p === player));
          }
          field.append(group);
        }
        field.value = String(selected);
        const row = field.closest('label'),
          foot = row.querySelector('small');
        foot.textContent = player.foot[0];
        foot.title = player.foot + ' foot';
        const edited = selected !== original[s][i];
        row.classList.toggle('xi-changed', edited);
        if (edited) changed++;
      }
      show('xiChanges', changed ? changed + (changed === 1 ? ' change' : ' changes') : '');
      $('xiApply').disabled = !changed;
    }
    for (const field of fields)
      field.onchange = () => {
        const xi = lineups[Number(field.dataset.xi)],
          i = Number(field.dataset.slot);
        const next = Number(field.value),
          other = xi.indexOf(next);
        if (other !== -1) xi[other] = xi[i];
        xi[i] = next;
        render();
      };
    $('xiDefault').onclick = () => {
      lineups = [0, 1].map((s) => Clubs.startingXI(s).map((p) => p.playerId));
      render();
    };
    $('xiApply').onclick = () => {
      reset(match.configuration(lineups));
      modal.close();
    };
    render();
  };
  function roster() {
    const teams = match.squads
      .map(
        (squad, s) =>
          '<div><h3>' +
          match.teamNames[s] +
          '</h3>' +
          squad
            .map(
              (p) =>
                '<button class="' +
                (p.id === selected ? 'chosen' : '') +
                (p.sentOff ? '" disabled data-player="' : '" data-player="') +
                p.id +
                '"><strong style="color:var(--' +
                (s ? 'red' : 'blue') +
                ')">' +
                p.n +
                '</strong>' +
                p.last +
                (p.sentOff ? ' · Sent off' : p.yellows ? ' · Booked' : '') +
                '<span>' +
                match.slot(p).pos +
                '</span></button>',
            )
            .join('') +
          '</div>',
      )
      .join('');
    dialog('Choose a player', '<div class="roster">' + teams + '</div>');
    $$('[data-player]').forEach(
      (btn) =>
        (btn.onclick = () => {
          const id = Number(btn.dataset.player);
          modal.close();
          pin(id);
        }),
    );
  }
  const attackLabels = {
    runs: 'Movement',
    width: 'Starting width',
    roam: 'Positioning',
    passing: 'Passing length',
    risk: 'Passing risk',
    dribble: 'Dribbling',
    route: 'Carry direction',
    shoot: 'Shooting',
    cross: 'Crossing',
    from: 'Cross from',
    receive: 'Receive',
  };
  const defLabels = {
    intensity: 'Trigger press',
    duel: 'Challenges',
    marking: 'Marking',
    discipline: 'Defensive line',
    tracking: 'Tracking',
    direction: 'Pressing trap',
  };
  const defId = {
    intensity: 'individualPress',
    duel: 'individualDuel',
    marking: 'individualMark',
    discipline: 'discipline',
    tracking: 'tracking',
    direction: 'direction',
  };
  const attrNames = [
    'vision',
    'decisions',
    'passing',
    'pace',
    'finishing',
    'defending',
    'control',
    'endurance',
    'positioning',
    'anticipation',
    'marking',
    'tackling',
    'agility',
    'strength',
    'aggression',
    'teamwork',
    'concentration',
    'bravery',
    'workRate',
    'balance',
  ];
  const acField = (k, a) => selectField('ip-' + k, attackLabels[k], Tactics.PLAYER[k], a[k]);
  function editor(start, ip = true, inspect = false) {
    const side = start.s,
      t = match.teams[side],
      squad = match.squads[side];
    const draft = new Map(
      squad.map((p) => [
        p.id,
        {
          inRole: match.role(p, true),
          role: match.role(p, false),
          trait: p.trait,
          skills: skillProfile(p),
          attack: { ...p.attackingSetup },
          ...p.defendingSetup,
        },
      ]),
    );
    let current = start;
    function board() {
      const buttons = squad
        .map((q) => {
          const z = match.slot(q, ip),
            selected = q === current;
          const x = 50 + z.y * 1.39,
            y = q.n === 1 ? 91 : 72 - z.d * 62;
          const role = ip ? draft.get(q.id).inRole : draft.get(q.id).role;
          return (
            '<button type="button" data-edit="' +
            q.id +
            '" style="left:' +
            x +
            '%;top:' +
            y +
            '%" aria-pressed="' +
            selected +
            '" title="' +
            z.pos +
            ' · ' +
            role +
            '"><b>' +
            q.n +
            '</b><span>' +
            q.last +
            '</span></button>'
          );
        })
        .join('');
      return (
        '<div class="pitch-board" style="--club:var(' +
        (side ? '--red' : '--blue') +
        ')"><svg viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#e0ffe246" stroke-width="1.2"><path d="M10 10h280v400H10z M10 210h280 M68 10v62h164V10 M111 10v23h78V10 M68 410v-62h164v62 M111 410v-23h78v23"/><circle cx="150" cy="210" r="39"/><circle cx="150" cy="210" r="2"/></g></svg>' +
        buttons +
        '</div>'
      );
    }
    function panel() {
      const p = current,
        d = draft.get(p.id),
        a = d.attack,
        pos = match.slot(p, ip).pos,
        keeper = p.n === 1;
      const fields = ip
        ? (keeper ? ['passing', 'risk'] : Object.keys(attackLabels)).map((k) => acField(k, a)).join('')
        : keeper
          ? ''
          : Object.keys(defLabels)
              .map((k) => selectField(defId[k], defLabels[k], Defence.PLAYER[k], d[k]))
              .join('');
      const roleField = ip
        ? selectField('inRole', 'In possession · ' + pos, Tactics.roles(pos), d.inRole)
        : selectField('outRole', 'Out of possession · ' + pos, Defence.roles(pos), d.role);
      dialog(
        match.teamNames[side] + ' · Roles & instructions',
        '<div class="edit-layout"><div class="shape-pane"><div class="phase-tabs"><button id="ipTab" aria-pressed="' +
          ip +
          '">In possession</button><button id="oopTab" aria-pressed="' +
          !ip +
          '">Out of possession</button></div>' +
          board() +
          '<p class="shape-info"><strong>' +
          t[ip ? 'attack' : 'defend'] +
          '</strong><span>Select a shirt to edit</span></p></div>' +
          '<div class="edit-fields"><div class="editor-name"><span style="color:var(' +
          (side ? '--red' : '--blue') +
          ')">#' +
          p.n +
          '</span> ' +
          p.name +
          '<span class="small-tag">' +
          pos +
          '</span></div><div class="policy-grid">' +
          roleField +
          selectField('playerTrait', 'Player trait', Tactics.TRAITS, d.trait) +
          '</div>' +
          '<p class="roleBrief" id="roleBrief"></p><div id="editFit"></div><div class="policy-grid">' +
          fields +
          '</div>' +
          (!ip && !keeper
            ? '<label class="field" id="markSelect">Marking target<select id="markNo"></select></label>'
            : '') +
          '<div class="policy-score" id="pressValue"></div><details class="player-attributes"><summary>Foot &amp; skills · edit</summary><div class="policy-grid skills">' +
          selectField('skill-foot', 'Preferred foot', FEET, d.skills.foot) +
          Object.entries(skillsFor(p))
            .map(([k, name]) =>
              selectField(
                'skill-' + k,
                name,
                Array.from({ length: 20 }, (_, i) => i + 1),
                d.skills[k],
              ),
            )
            .join('') +
          '</div></details><details class="player-attributes"><summary>Other attributes · 1–20</summary><div class="profile">' +
          attrNames
            .filter((k) => !Object.hasOwn(skillsFor(p), k))
            .map(
              (k) =>
                '<div>' +
                (k === 'oneOnOnes' ? 'One-on-ones' : k[0].toUpperCase() + k.slice(1)) +
                '<b>' +
                p[k] +
                '</b></div>',
            )
            .join('') +
          '</div><p>' +
          Math.round(p.metres) +
          ' m covered · ' +
          p.touches +
          ' possessions · ' +
          pct(p.energy) +
          ' energy</p></details></div></div>' +
          '<div class="edit-actions"><span>Changes apply to all edited players.</span><button class="primary" id="applyPlayer">' +
          (inspect ? 'Apply and inspect' : 'Apply changes') +
          '</button></div>',
      );
      modal.className = 'editor';
      $('ipTab').onclick = () => {
        ip = true;
        panel();
      };
      $('oopTab').onclick = () => {
        ip = false;
        panel();
      };
      $$('[data-edit]').forEach(
        (el) =>
          (el.onclick = () => {
            current = match.players[Number(el.dataset.edit)];
            panel();
          }),
      );
      const bind = (id, obj, key) => {
        $(id).onchange = () => {
          obj[key] = $(id).value;
          render();
        };
      };
      const field = (el, locked, val, title) => {
        el.disabled = locked;
        el.value = val;
        el.parentElement.classList.toggle('locked', locked);
        el.title = title;
        el.parentElement.title = title;
      };
      function render() {
        const fit = window.PitchLab.Planning.fit({ ...p, ...d.skills }, pos, ip ? d.inRole : d.role, ip);
        show(
          'editFit',
          'Fit ' +
            fit.score +
            '/100 · ' +
            fit.grade +
            ' at ' +
            pos +
            ' (' +
            fit.level +
            '/20) · ' +
            fit.attributes.map((a) => a.label + ' ' + a.value).join(', '),
        );
        if (ip) {
          const policy = Tactics.resolve(t, pos, { ...a, roles: { [pos]: d.inRole } }, d.trait);
          const locks = policy.locks.map((k) => attackLabels[k].toLowerCase());
          show('roleBrief', policy.brief + (locks.length ? ' Role locks ' + locks.join(' and ') + '.' : ''));
          for (const key in attackLabels) {
            const el = $('ip-' + key);
            if (!el) continue;
            const lock = policy.locks.includes(key);
            el.options[0].value = 'Role default';
            el.options[0].textContent =
              'Default · ' + (policy.values[key] || (key === 'roam' ? 'Keep shape' : Tactics.PLAYER[key][2]));
            field(
              el,
              lock,
              lock ? policy.v[key] : a[key],
              lock ? d.inRole + ' requires ' + policy.v[key] : policy.source[key] + ' · ' + policy.v[key],
            );
          }
          const lens = policy.distance > 0 ? 'Direct' : policy.distance < 0 ? 'Short' : 'Mixed';
          show(
            'pressValue',
            lens +
              ' passing · ' +
              Math.round(policy.risk * 100) +
              '% risk setting · ' +
              (policy.wait < 0.99
                ? 'Quicker release'
                : policy.wait > 1.01
                  ? 'Slower release'
                  : 'Normal release'),
          );
        } else if (keeper) {
          show(
            'roleBrief',
            d.role === 'Sweeper keeper'
              ? 'Start higher behind the back line and close down threats earlier.'
              : 'Stay close to the goal and protect the shooting angle.',
          );
          show('pressValue', 'Distribution options are in the attacking plan.');
        } else {
          const v = Defence.pressure(match, { ...p, defendingSetup: d }, d.role);
          field(
            $('individualPress'),
            v.locked,
            v.locked ? (v.mod > 0 ? 'More often' : 'Less often') : d.intensity,
            v.locked ? 'Set by ' + d.role : 'Personal pressing preference',
          );
          const byPos = d.marking === 'Specific position',
            spec = d.marking.startsWith('Specific');
          $('markSelect').hidden = !spec;
          if (spec) {
            const opp = match.squads[1 - p.s].slice(1),
              positions = [...new Set(opp.map((q) => match.slot(q, true).pos))];
            const key = byPos ? 'markPos' : 'markNo';
            if (byPos && !positions.includes(d.markPos)) d.markPos = positions[0];
            $('markNo').innerHTML = byPos
              ? positions
                  .map(
                    (z) =>
                      '<option value="' +
                      z +
                      '">' +
                      z +
                      ' · ' +
                      opp
                        .filter((q) => match.slot(q, true).pos === z)
                        .map((q) => '#' + q.n)
                        .join(', ') +
                      '</option>',
                  )
                  .join('')
              : opp.map((q) => '<option value="' + q.n + '">#' + q.n + ' ' + q.name + '</option>').join('');
            $('markNo').value = d[key];
            $('markNo').onchange = () => {
              d[key] = byPos ? $('markNo').value : Number($('markNo').value);
            };
          }
          const brief = Defence.describe(d.role);
          show('roleBrief', brief + (v.locked ? ' This role locks pressing.' : ''));
          const signed = (x) => (x >= 0 ? ' + ' + x : ' − ' + -x);
          show(
            'pressValue',
            'Press ' +
              v.value +
              '/20 · base ' +
              v.base +
              signed(v.team) +
              ' team' +
              signed(v.mod) +
              (v.locked ? ' role' : ' instruction'),
          );
        }
      }
      bind('playerTrait', d, 'trait');
      for (const key of Object.keys(d.skills)) {
        const el = $('skill-' + key);
        el.onchange = () => {
          d.skills[key] = key === 'foot' ? el.value : Number(el.value);
          render();
        };
      }
      bind(ip ? 'inRole' : 'outRole', d, ip ? 'inRole' : 'role');
      if (ip) {
        for (const k in attackLabels) if ($('ip-' + k)) bind('ip-' + k, a, k);
      } else if (!keeper) for (const key in defLabels) bind(defId[key], d, key);
      render();
      $('applyPlayer').onclick = () => {
        match.applyPlayers(draft);
        if (inspect) pin(current.id);
        modal.close();
      };
    }
    panel();
  }
  $('pick').onclick = () => roster();
  $('playerEdit').onclick = () => editor(current().s === team ? current() : match.squads[team][1], true);
  $('attributes').onclick = () => editor(current(), current().s === match.side, true);
  $('partner').onclick = () => pin(Number($('partner').dataset.id));
  $('spacingPeer').onclick = () => pin(Number($('spacingPeer').dataset.id));
  function details(p, d) {
    dialog(
      'Decision at ' + matchTime(d.at),
      '<p>#' +
        p.n +
        ' ' +
        p.name +
        ' · ' +
        match.teamNames[p.s] +
        '</p>' +
        (d.plan.context
          ? '<p class="roleBrief">' +
            d.plan.context.role +
            ' · ' +
            (d.plan.context.phase || 'Open play') +
            '<br>' +
            (d.plan.context.job || '') +
            '</p>'
          : '') +
        d.all
          .map(
            (o) =>
              '<div class="logItem"><h3>' +
              (o === d.plan ? '✓ ' : '') +
              o.label +
              ' · ' +
              pct(o.prob) +
              '</h3><p>' +
              o.why +
              (o.influence
                ? '</p><small>' +
                  o.influence +
                  ' · preference ' +
                  (o.tactical >= 0 ? '+' : '') +
                  o.tactical.toFixed(1) +
                  '</small><p>'
                : '') +
              '</p><small>Value ' +
              o.score.toFixed(1) +
              (o.margin != null ? ' · Interception margin ' + o.margin.toFixed(2) + ' s' : '') +
              '</small></div>',
          )
          .join('') +
        '<small>Choice percentages are rounded. A positive margin means the ball is predicted to arrive before the nearest defender.</small>',
    );
  }
  $('review').onclick = () => {
    const rows = match.history.map((item, i) => {
      const player = match.players[item.id];
      return (
        '<button class="past" data-decision="' +
        i +
        '"><small>' +
        matchTime(item.t) +
        '</small><i class="team-dot ' +
        (player.s ? 'away' : 'home') +
        '-dot"></i><span>' +
        player.last +
        ' · ' +
        item.label +
        '</span><i data-icon>' +
        icon('right') +
        '</i></button>'
      );
    });
    dialog(
      'Recent decisions',
      '<p>On-ball choices for both teams, newest first. Select a moment to see every option.</p>' +
        rows.join(''),
    );
    $$('[data-decision]').forEach(
      (btn) =>
        (btn.onclick = () => {
          const k = match.history[Number(btn.dataset.decision)];
          details(match.players[k.id], {
            at: k.t,
            plan: k.options.find((o) => o.label === k.label),
            all: k.options,
          });
          $('dialogBody').insertAdjacentHTML(
            'beforeend',
            '<button class="primary" id="back">Back to decisions</button>',
          );
          $('back').onclick = () => $('review').click();
        }),
    );
  };
  $('seedButton').onclick = () => {
    dialog(
      'Match setup',
      '<form id="setup"><label class="field">Match seed<span class="seed-row"><input id="newseed" type="number" min="1" max="4294967295" required step="1" value="' +
        match.seed +
        '"><button type="button" class="soft" id="randomSeed">Shuffle</button></span></label>' +
        '<label class="field">Match length<select id="length">' +
        lengths
          .map(
            (n) =>
              '<option value="' +
              n +
              '"' +
              (match.duration === 60 * n ? ' selected' : '') +
              '>' +
              n +
              ' minutes' +
              (n === 10 ? ' · Demo' : '') +
              '</option>',
          )
          .join('') +
        '</select></label>' +
        '<p>Keep the same seed and tactics to replay the match. Short demos compress breaks. A 90-minute match includes stoppages and added time.</p><label class="switch setting"><input type="checkbox" id="fastBreaks" ' +
        (fastBreaks ? 'checked' : '') +
        '><span></span>Speed up breaks in 90-minute matches</label><p>Use Max playback to see the full result quickly. The simulation still plays every tick.</p><label class="switch setting"><input type="checkbox" id="original"><span></span>Reset tactics and instructions</label>' +
        '<button type="submit" class="primary">Start match</button></form>',
    );
    $('randomSeed').onclick = () => ($('newseed').value = 1 + Math.floor(Math.random() * 4294967294));
    $('setup').onsubmit = (e) => {
      e.preventDefault();
      const seed = $('newseed').valueAsNumber,
        minutes = Number($('length').value);
      const fresh = $('original').checked;
      fastBreaks = $('fastBreaks').checked;
      modal.close();
      reset({
        seed,
        minutes,
        ...(fresh
          ? {
              teams: undefined,
              attacking: undefined,
              traits: undefined,
              skills: undefined,
              familiarity: undefined,
              layouts: undefined,
              defending: undefined,
              vary: true,
            }
          : {}),
      });
    };
  };
  // Keep the live match intact while experimenting on a separate, seeded pitch.
  let parked = null;
  function syncScene() {
    const c = Tactics.SCENARIOS[match.scenario];
    $('sceneBar').hidden = !c;
    $('resetScene').hidden = !!c?.restart;
    $('compareRuns').hidden = match.scenario !== 'flank';
    $('nextLoss').hidden = !c?.rotation;
    $('pitch').classList.toggle('movable', !!c && !c.restart && match.t === 0 && !running);
    $('sandbox').classList.toggle('scene-active', !!c);
    if (c) {
      show('sceneName', c.label);
      let hint = 'Drag a shirt to move it. Press Play or step through the move.';
      if (match.t)
        hint =
          c.rotation && window.PitchRotations.view(match)?.status === 'Recovering'
            ? 'Step forward to watch the recovery. Replay returns to the starting positions.'
            : 'Replay to return to the starting positions.';
      else if (c.rotation || match.scenario === 'opening' || match.scenario === 'punch') hint = c.tip;
      else if (c.restart && match.stop?.piece) {
        const { taker, target, routine } = match.stop.piece;
        const receiver = target == null ? '' : ' to ' + match.players[target].last;
        hint =
          match.players[taker].last +
          ' · ' +
          routine +
          receiver +
          '. Edit in Tactics → Set pieces, then press Play.';
      } else if (c.incident) hint = c.tip;
      show('sceneHint', hint);
    }
  }
  function reloadScene(key, positions) {
    const sample = Tactics.SCENARIOS[key];
    const opening = match.scenario !== key;
    if (!parked) {
      parked = {
        match,
        running,
        team,
        tab,
        selected,
        follow: $('follow').checked,
        views,
        mode: layers.mode,
        cover: layers.cover,
      };
      views = freshViews();
    }
    if (opening) activateView('analysis');
    const preset =
      opening &&
      (sample.example ||
        match.fixture === 'clubs' ||
        (parked.match.fixture === 'clubs' && Tactics.SCENARIOS[match.scenario]?.example))
        ? {
            fixture: 'lab',
            lineups: undefined,
            teams: undefined,
            attacking: undefined,
            defending: undefined,
            traits: undefined,
            skills: undefined,
            familiarity: undefined,
            layouts: undefined,
          }
        : opening && Tactics.SCENARIOS[match.scenario]?.example
          ? parked.match.configuration()
          : {};
    reset({ scenario: key, positions, ...preset });
    changePlay(false);
    selected = sample.focus ?? sample.owner;
    $('follow').checked = false;
    if (opening) {
      team = sample.view === 'defending' ? 1 : 0;
      if (sample.view === 'inspect' && !sample.rotation && !layers.targets) setLayer('targets');
      if (layers.cover !== !!(sample.rotation || parked.cover)) setLayer('cover');
      changeTab(sample.view || 'tactics');
    }
    syncScene();
    update(true);
  }
  $('nextLoss').onclick = () => {
    seekLoss = !seekLoss;
    changePlay(seekLoss);
    syncScene();
  };
  $('replayScene').onclick = () => reloadScene(match.scenario, match.positions);
  $('resetScene').onclick = () => reloadScene(match.scenario, undefined);
  $('backMatch').onclick = () => {
    if (!parked) return;
    const keep = parked;
    parked = null;
    useMatch(keep.match);
    team = keep.team;
    selected = keep.selected;
    $('follow').checked = keep.follow;
    views = keep.views;
    activateView(keep.mode);
    acc = 0;
    lastName = -1;
    lastEvent = null;
    lastStats = -1;
    shownPlan = null;
    show('seed', match.seed);
    changeTab(keep.tab);
    changePlay(keep.running);
    syncScene();
  };
  $('sandbox').onclick = () => {
    dialog(
      'Tactical scenarios',
      '<p>Test the same positions with different tactics. Your live match stays paused until you return.</p><div class="scene-list">' +
        Object.entries(Tactics.SCENARIOS)
          .map(
            ([key, c], i) =>
              '<button data-scene="' +
              key +
              '"><strong><i>' +
              String(i + 1).padStart(2, '0') +
              '</i>' +
              c.label +
              (c.example ? ' · Preset' : '') +
              '</strong><span>' +
              c.tip +
              '</span></button>',
          )
          .join('') +
        '</div>' +
        '<p class="note">Presets open with example tactics. Other scenes use your current setup. Replay keeps edits within the scene. Save experiments you want to keep before returning to the match.</p>',
    );
    modal.className = 'team-editor';
    $$('[data-scene]').forEach(
      (btn) =>
        (btn.onclick = () => {
          const key = btn.dataset.scene;
          modal.close();
          reloadScene(key);
        }),
    );
  };
  let drag = null;
  const pitch = $('pitch');
  pitch.addEventListener('pointerdown', (e) => {
    if (!match.scenario || Tactics.SCENARIOS[match.scenario].restart || running || match.t || e.button !== 0)
      return;
    const id = surface.hit(e, match);
    if (id < 0) return;
    drag = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, changed: false };
    pitch.setPointerCapture(e.pointerId);
  });
  pitch.addEventListener('pointermove', (e) => {
    if (!drag || drag.pointer !== e.pointerId || running) return;
    const bounds = pitch.getBoundingClientRect();
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5 && !drag.changed) return;
    drag.changed = true;
    const p = match.players[drag.id];
    p.x = Math.max(1, Math.min(104, ((e.clientX - bounds.left) * 115) / bounds.width - 5));
    p.y = Math.max(1, Math.min(67, ((e.clientY - bounds.top) * 76) / bounds.height - 4));
    if (p === match.owner) match.syncBall();
    renderPitch();
  });
  function drop(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const d = drag;
    drag = null;
    if (!d.changed) return;
    const pts = match.positions.slice(),
      p = match.players[d.id];
    if (e.type === 'pointerup') pts[d.id] = [p.x, p.y];
    reloadScene(match.scenario, pts);
    if (e.type === 'pointerup') {
      const intercept = (event) => event.stopImmediatePropagation();
      pitch.addEventListener('click', intercept, { capture: true, once: true });
      setTimeout(() => pitch.removeEventListener('click', intercept, true), 100);
    }
  }
  pitch.addEventListener('pointerup', drop);
  pitch.addEventListener('pointercancel', drop);
  function presets() {
    const storage = match.fixture === 'clubs' ? 'pitchlab-club-tactics' : 'pitchlab-v3-tactics';
    let saved = [],
      usable = true;
    try {
      const value = JSON.parse(localStorage.getItem(storage) || '[]');
      if (Array.isArray(value)) saved = value.slice(0, 3);
    } catch {
      usable = false;
    }
    const demo = [
      [
        'Patient build-up',
        {
          build: 'Play out of defence',
          tempo: 'Lower',
          directness: 'Shorter',
          regain: 'Secure possession',
          finalThird: 'Work into box',
          space: 'To feet',
          risk: 40,
          width: 55,
        },
      ],
      [
        'Press and counter',
        {
          press: 89,
          engagement: 'High press',
          transition: 'Counterpress',
          regain: 'Counterattack',
          tempo: 'Higher',
          line: 68,
          focus: 'Both flanks',
          directness: 'More direct',
          risk: 72,
        },
      ],
      [
        'Compact block',
        {
          press: 24,
          engagement: 'Low block',
          line: 30,
          transition: 'Regroup',
          defWidth: 32,
          cover: 'Keep an extra player back',
          regain: 'Counterattack',
          lineMode: 'Drop off',
          tackling: 'Stay on feet',
        },
      ],
    ];
    dialog(
      'Saved tactics',
      '<h3>Quick changes · ' +
        match.teamNames[team] +
        '</h3><p>Apply a group of team instructions and keep your other settings.</p><div class="quick-plans">' +
        demo.map(([label], i) => '<button data-example="' + i + '">' + label + '</button>').join('') +
        '</div><div class="divider"></div>' +
        '<h3>Saved setups · both teams</h3><p>Keep lineups, formations, roles, instructions and traits in this browser. Loading restarts the current match or scenario.</p>' +
        [0, 1, 2]
          .map(
            (i) =>
              '<div class="save-row"><b>Slot ' +
              (i + 1) +
              '</b><span id="slotInfo' +
              i +
              '">' +
              (saved[i] ? 'Saved' : 'Empty') +
              '</span><button data-write="' +
              i +
              '">' +
              (saved[i] ? 'Replace' : 'Save') +
              '</button><button data-read="' +
              i +
              '" ' +
              (saved[i] ? '' : 'disabled') +
              '>Load</button></div>',
          )
          .join('') +
        '<p id="storageNote" role="status">' +
        (usable ? '' : 'Saving is unavailable in this browser.') +
        '</p>',
    );
    $$('[data-example]').forEach(
      (b) =>
        (b.onclick = () => {
          match.setTactics(team, demo[Number(b.dataset.example)][1]);
          syncTactics();
          modal.close();
        }),
    );
    $$('[data-write]').forEach(
      (b) =>
        (b.onclick = () => {
          const i = Number(b.dataset.write);
          try {
            const entry = { config: match.configuration(), stamp: Date.now() };
            const next = saved.slice();
            next[i] = entry;
            localStorage.setItem(storage, JSON.stringify(next));
            saved = next;
            b.textContent = 'Replace';
            show('slotInfo' + i, 'Saved');
            document.querySelector('[data-read="' + i + '"]').disabled = false;
            show('storageNote', 'Both teams saved in slot ' + (i + 1) + '.');
          } catch {
            show('storageNote', 'The browser could not save this setup. Check storage permissions.');
          }
        }),
    );
    $$('[data-read]').forEach((b) => {
      const i = Number(b.dataset.read);
      if (Number.isFinite(saved[i]?.stamp))
        show('slotInfo' + i, new Date(saved[i].stamp).toLocaleDateString());
      b.onclick = async () => {
        try {
          const c = saved[i].config;
          if (
            !Array.isArray(c.teams) ||
            c.teams.length !== 2 ||
            !['attacking', 'defending', 'traits'].every((k) => Array.isArray(c[k]) && c[k].length === 22)
          )
            throw Error();
          if (Array.isArray(c.clubs) && c.clubs.length === 2 && c.clubs[0] !== c.clubs[1]) {
            if (!PitchClubs) throw Error();
            b.disabled = true;
            show('storageNote', 'Loading saved teams…');
            await PitchClubs.useTeams(c.clubs);
          }
          reset({
            lineups: c.lineups,
            teams: c.teams,
            attacking: c.attacking,
            defending: c.defending,
            traits: c.traits,
            skills: c.skills,
            familiarity: c.familiarity,
            layouts: c.layouts,
            vary: c.vary !== false,
          });
          modal.close();
        } catch {
          b.disabled = false;
          show('storageNote', 'Unable to read this setup.');
        }
      };
    });
  }
  $('saveLoad').onclick = presets;
  // Two real runs with one changed instruction. Keep the replay clock independent
  // of the paused live game so scrubbing never advances the user's match.
  function compareRuns() {
    const runs = ['Overlap', 'Underlap'],
      lastTick = 75;
    const frames = runs.map((rightRun) => {
      const m = new Match({ seed: 2071, scenario: 'flank', teams: [{ rightRun }] });
      return Array.from({ length: lastTick + 1 }, (_, tick) => {
        if (tick) m.step();
        return {
          points: m.players.map((p) => [p.x, p.y]),
          ball: [m.ball.x, m.ball.y],
          label: m.players[1].plan?.label,
        };
      });
    });
    dialog(
      'Right flank · Two runs from the same position',
      '<p class="compare-note">Northbridge · Seed 2071 · Default roles. Only the right full-back’s run changes. Both views show the same match time.</p>' +
        '<div class="duo">' +
        runs
          .map(
            (label, i) =>
              '<div><h3>' +
              label +
              '<small id="runState' +
              i +
              '"></small></h3><svg id="runPitch' +
              i +
              '" aria-label="' +
              label +
              ' on the right flank" viewBox="0 0 496 328"></svg></div>',
          )
          .join('') +
        '</div>' +
        '<div class="compare-key"><span class="hart-dot">2 · Hart</span><span class="silva-dot">7 · Silva</span><span>Northbridge attacks →</span></div>' +
        '<div class="scrub"><button id="playBoth">Play both</button><input id="bothTime" aria-label="Replay time" type="range" min="0" max="' +
        lastTick +
        '" value="60"><output id="bothNow"></output></div>' +
        '<p class="compare-note">Drag the time slider to follow the runs. In the overlap Hart takes the touchline and Silva carries inside. In the underlap Hart moves through the inside channel and Silva holds the wider lane.</p>',
    );
    modal.className = 'compare-editor';
    const stroke = ['#c2ff68', '#7fdcff'],
      ids = [1, 6];
    const xy = ([x, y]) => [(x - 45) * 8, (y - 29) * 8];
    const pair = ([x, y]) => x.toFixed(1) + ',' + y.toFixed(1);
    const text = (x, y, s, size, fill) =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="middle" font-family="Inter" font-weight="700" fill="' +
      fill +
      '" font-size="' +
      size +
      '">' +
      s +
      '</text>';
    const circle = ([x, y], r, fill, ink, width = 1.5) =>
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      fill +
      '" stroke="' +
      ink +
      '" stroke-width="' +
      width +
      '"/>';
    const draw = (tick) => {
      $('bothTime').value = tick;
      show('bothNow', (tick / 30).toFixed(2) + ' s');
      frames.forEach((arr, index) => {
        const f = arr[tick];
        show('runState' + index, f.label || '');
        let html = '<rect width="496" height="328" fill="#226741"/>';
        for (let x = 0; x < 496; x += 96)
          html += '<rect x="' + x + '" width="48" height="328" fill="#ffffff07"/>';
        html +=
          '<g stroke="#deffeb91" fill="none" stroke-width="1.5"><path d="M0 312H480V0 M348 0V201H480 M436 0V113H480 M60 0V312 M60 113A73 73 0 0 0 121 0 M333 0A73 73 0 0 0 348 98"/><circle cx="392" cy="40" r="2"/></g>';
        ids.forEach((id, k) => {
          html +=
            '<polyline points="' +
            arr
              .slice(0, tick + 1)
              .map((o) => pair(xy(o.points[id])))
              .join(' ') +
            '" stroke="' +
            stroke[k] +
            '" fill="none" stroke-width="3.5" stroke-linecap="round"/>' +
            circle(xy(arr[0].points[id]), 4, '#163f2d', stroke[k]);
        });
        const order = f.points
          .map((_, i) => i)
          .filter((i) => !ids.includes(i))
          .concat(ids);
        for (const id of order) {
          const pt = xy(f.points[id]),
            active = ids.indexOf(id),
            x = pt[0],
            y = pt[1];
          if (x < 10 || x > 486 || y < 10 || y > 318) continue;
          const on = active >= 0;
          html +=
            '<g opacity="' +
            (on ? 1 : 0.72) +
            '">' +
            circle(
              pt,
              on ? 13 : 10,
              id < 11 ? '#286def' : '#ed533e',
              on ? stroke[active] : '#f4f7f8',
              on ? 3 : 1.1,
            ) +
            text(x, y + 4, (id % 11) + 1, on ? 13 : 11, 'white') +
            '</g>';
        }
        const ball = xy(f.ball);
        html += circle([ball[0] + 9, ball[1] - 10], 5, '#fff', '#14231e');
        $('runPitch' + index).innerHTML = html;
      });
    };
    let raf = 0,
      initial = true;
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      show('playBoth', 'Play both');
    };
    $('bothTime').oninput = (e) => {
      initial = false;
      stop();
      draw(e.target.valueAsNumber);
    };
    $('playBoth').onclick = () => {
      if (raf) {
        stop();
        return;
      }
      const start = performance.now(),
        at = Number($('bothTime').value),
        tick0 = at >= lastTick || initial ? 0 : at;
      initial = false;
      show('playBoth', 'Pause');
      const frame = (now) => {
        if (!modal.open || !$('bothTime')) return;
        const tick = Math.min(lastTick, tick0 + Math.floor((now - start) * 0.015));
        draw(tick);
        if (tick >= lastTick) {
          stop();
          return;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    modal.addEventListener('close', () => cancelAnimationFrame(raf), { once: true });
    draw(60);
  }
  $('compareRuns').onclick = compareRuns;
  $('help').onclick = () =>
    dialog(
      'How to read the match',
      '<dl><dt>Match view</dt><dd>Press 1 for Watch, 2 for Tactical or 3 for Analysis. Watch follows the ball. Tactical shows the selected team’s shape, attacking runs and passes. Analysis opens the Inspector and adds a single-frame step. Layers customises each view separately.</dd>' +
        '<dt>Reading the pitch</dt><dd>Gold marks possession. A short line connects a displaced ball icon to its true contact point. The shadow marks a high ball’s ground position. A short arc shows which way each shirt faces. Shirts shrink in a challenge to keep the distance accurate.</dd>' +
        '<dt>Pick a player</dt><dd>Click a shirt or name to pin that player in green. Follow ball in the Inspector resumes tracking the carrier or passer. Contextual names also show the intended receiver and the closest opponent within 5.5 m.</dd>' +
        '<dt>Movement</dt><dd>In Analysis with Options on, the shirt edge shows body facing, a cyan dashed diamond shows where the selected player looks, and a violet dot shows travel. Travel is hidden at very low speed. Inspector shows the movement mode and directions relative to the body.</dd>' +
        '<dt>Tactics</dt><dd>Choose a team, then open Roles &amp; instructions. Select any shirt and switch phases. Role locks appear in green. Apply saves your changes to this match.</dd><dt>Scenarios</dt><dd>Compare moves from fixed positions. Drag shirts before kick-off. Replay keeps your tactical changes. Return to match restores the earlier live game.</dd>' +
        '<dt>Shape and targets</dt><dd>Dashed lines join each formation line. Diamonds mark role anchors. With Targets on, the club match shows five lanes and highlights the selected player’s planned lane. A mint arrow shows a spacing adjustment from the original target. The Inspector gives the reason and live distance to the teammate. A gold dashed circle marks expected high contact.</dd>' +
        '<dt>Foot and aerial play</dt><dd>Open Foot &amp; skills to edit finishing, heading, jumping reach or goalkeeper attributes. In Stats → High balls, compare first contacts, keeper decisions and headed shots. With Targets on, the gold circle shows the arrival and the green line shows the keeper’s plan.</dd>' +
        '<dt>Decisions</dt><dd>The arrow shows intent. Dotted alternatives show other passes. Pause and hover over a choice to preview it, or select one to compare the values. Choice % means how often this player would pick the option in this situation.</dd>' +
        '<dt>Tactical visualiser</dt><dd>In Tactics, move the ball between zones, select a shirt and compare its role fit. You can swap outfield players in one phase. On loss and On regain show estimated routes. Live shows the paused match. Apply changes to use the preview.</dd>' +
        '<dt>Set pieces</dt><dd>Choose takers, routines and corner marking in Tactics → Set pieces. Try a corner, free kick or penalty in Scenarios. These three scenes start in fixed positions.</dd>' +
        '<dt>Officiating</dt><dd>Stats → Referee report lists fouls, advantage decisions, cards and set pieces. A yellow mark identifies a booked player. A second yellow or straight red takes a player off the pitch.</dd>' +
        '<dt>Experiment</dt><dd>Change formation by phase in Tactics. Try pinning a full-back and disabling runs. Use the sliders beside a player’s name for instructions and attributes.</dd>' +
        '<dt>Defence</dt><dd>P pressures the carrier, C covers behind and S screens the central pass. D steps towards a likely receiver with cover in place. Choose an assignment to inspect it. Marks link assigned pairs. Shadow projects the space behind the presser. Threats highlights dangerous runners. The dashed line shows the median depth of the back line.</dd>' +
        '<dt>Match analysis</dt><dd>Open Stats and pick a map. Compare locations, inspect a pass or select a network link to see its passes. Drag the time handles to isolate a spell of play. Close the map to resume.</dd>' +
        '<dt>Cover</dt><dd>The solid mint line connects the back line. Gold links the midfield screen. Rings mark planned positions. Select a shirt number in Inspector to see the player’s job. In a rotation scenario, Next loss plays to a turnover and pauses.</dd>' +
        '<dt>Runs</dt><dd>Press R to inspect a club match. Green arrows show attacking runs, blue shows support and red marks blocked, offside or abandoned runs. A dashed yellow pass leads to the projected meeting point. The vertical line shows the onside limit. Next run plays forward to an open pass and pauses, even if the passer preferred another option.</dd>' +
        '<dt>Replay</dt><dd>Press V or use the Replay button to watch the last 12 seconds again. After a goal, Replay goal appears on the banner; archived goals stay available under Highlights. Replay never changes the match state.</dd>' +
        '<dt>Keyboard</dt><dd>D opens Defence. Space plays or pauses. → advances 0.3 s and Shift + → advances one tick. V replays the last passage. F focuses the pitch. S, C, T, O and R toggle Shape, Cover, Targets, Options and Runs. N cycles between contextual names, all names and no names.</dd>' +
        '<dt>Squads</dt><dd>Choose the starting elevens using players from a local save. Numbers 1–11 identify tactical slots. Applying a new XI starts a fresh match. Training scenarios use their original fictional players.</dd>' +
        '<dt>About PitchLab</dt><dd>Original experimental simulation. The default is two five-minute halves. Restarts, contact and officiating are simplified. Teams keep the same screen direction after half-time.</dd></dl>',
    );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('pitchLayers').hidden) {
      showLayers(false);
      $('layerToggle').focus();
      return;
    }
    if (modal.open || e.altKey || e.metaKey || e.ctrlKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))
      return;
    if (e.code === 'Space' && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return;
    const key = e.key.toLowerCase();
    const fn = {
      ' ': toggle,
      arrowright: () => stepBy(e.shiftKey ? STEP : 0.3),
      1: () => changeView('watch'),
      2: () => changeView('tactical'),
      3: () => changeView('analysis'),
      f: focusMode,
      d: () => changeTab(tab === 'defending' ? 'inspect' : 'defending'),
      s: () => setLayer('shape'),
      c: () => setLayer('cover'),
      r: () => setLayer('runs'),
      t: () => setLayer('targets'),
      o: () => setLayer('options'),
      n: () => setLayer('names'),
      v: replayLast,
      escape: () => {
        if (document.body.classList.contains('focus')) focusMode();
      },
    };
    if (Object.hasOwn(fn, key)) {
      e.preventDefault();
      if (!e.repeat || key === 'arrowright') fn[key]();
    }
  });
  syncView();
  changeTab(tab);
  changePlay(true);
  show('seed', match.seed);
  if (query.get('tab') === 'stats' || reviewAtFullTime) changeTab('stats');
  if (Array.from($('speed').options).some((o) => o.value === query.get('speed'))) {
    $('speed').value = query.get('speed');
    $('speed').dispatchEvent(new Event('change'));
  }
  const scenario = query.get('scenario');
  if (['1', 'next'].includes(query.get('runs')) && match.attackingStage && !scenario && !reviewAtFullTime) {
    changeView('analysis');
    if (layers.options) setLayer('options');
    if (!layers.runs) setLayer('runs');
    if (query.get('runs') === 'next') $('nextRun').click();
  }
  if (query.get('lanes') === '1' && match.roleSpacing && !scenario && !reviewAtFullTime) {
    changeView('analysis');
    if (!layers.targets) setLayer('targets');
    const side = query.get('team') === '1' ? 1 : 0;
    const n = Number(query.get('shirt')) || 10;
    pin((match.squads[side][n - 1] || match.squads[side][9]).id);
  }
  if (scenario && Object.hasOwn(Tactics.SCENARIOS, scenario)) {
    reloadScene(scenario);
    if (scenario === 'flank' && Tactics.TEAM.rightRun.includes(query.get('rightRun'))) {
      match.setTactics(0, { rightRun: query.get('rightRun') });
      syncTactics();
      update(true);
    }
  }
  if (scenario === 'flank' && query.get('compare') === '1') compareRuns();
  if (query.get('board') === '1' && !modal.open) visualise(query.get('team') === '1' ? 1 : team);
  if (query.get('pieces') === '1' && !modal.open) setPieces();
  if (query.get('report') === '1' && !modal.open) refereeReport();
  if (query.get('squads') === '1' && match.fixture === 'clubs' && !modal.open) $('squadOpen').click();
  document.fonts.ready.then(() => {
    surface.resize();
    update(true);
  });
  requestAnimationFrame(frame);
})();
