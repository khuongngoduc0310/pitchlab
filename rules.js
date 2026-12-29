/* PitchLab · Referee decisions for the contact model. No extra random draw. */
(function (root) {
  'use strict';
  const local = (s, p) => (s ? { x: 105 - p.x, y: 68 - p.y } : p);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // The playable direction, defenders left to beat and distance of the
  // touch are estimates of opportunity, not a fixed 'last man' rule.
  function assess(m, d, p, contact) {
    const at = local(p.s, p);
    const box = at.x >= 88.5 && Math.abs(at.y - 34) <= 20.16;
    const forward = p.vx * (p.s ? -1 : 1);
    const controls = distance(p, m.ball) <= 2.3;
    const running = controls && forward > 1.7 && forward > Math.abs(p.vy) * 0.75;
    const cover = m.onField[d.s].filter((q) => {
      const pos = local(p.s, q);
      if (q === d || q.n === 1 || pos.x < at.x - 0.4 || q.recoverUntil > m.t) return false;
      const cross = (pos.x - at.x) / Math.max(1, 105 - at.x);
      return Math.abs(pos.y - (at.y + (34 - at.y) * cross)) < 6 + Math.max(0, pos.x - at.x) * 0.18;
    }).length;
    const lane = Math.abs(at.y - 34);
    const goalward = forward > 3 && Math.abs(at.y + p.vy * Math.min(1.5, (105 - at.x) / forward) - 34) < 10;
    const denial = running && goalward && at.x > 76 && lane < 10 && cover === 0;
    const promising =
      running &&
      forward > 3.2 &&
      at.x > 57 &&
      lane < 15 &&
      (cover === 0 || (cover === 1 && goalward)) &&
      (contact.late || contact.kind === 'obstruction');
    const playsBall = contact.kind === 'slide' || contact.kind === 'stand';
    const excessive = contact.kind === 'slide' && contact.late && contact.speed >= 8.5 && contact.error > 1;
    const reckless =
      (contact.kind === 'slide' && (contact.late || contact.speed >= 6.2)) ||
      (contact.late && contact.speed > 7.7) ||
      contact.speed > 10.2;
    const repeated = d.fouls + 1 - d.lastCautionFoul >= 4;
    let card = null,
      reason = 'Careless contact';
    if (excessive) {
      card = 'Red';
      reason = 'Serious foul play';
    } else if (denial) {
      card = box && playsBall ? 'Yellow' : 'Red';
      reason =
        box && playsBall ? 'Denied a clear chance while challenging for the ball' : 'Denied a clear chance';
    } else if (reckless) {
      card = 'Yellow';
      reason = 'Reckless contact';
    } else if (repeated) {
      card = 'Yellow';
      reason = 'Persistent fouling';
    } else if (promising && !(box && playsBall)) {
      card = 'Yellow';
      reason = 'Stopped a promising attack';
    }
    const pathClear = !m.onField[d.s].some((q) => {
      const v = local(p.s, q);
      return v.x > at.x && v.x < at.x + 4.5 && Math.abs(v.y - at.y) < 1.6;
    });
    const playOn =
      pathClear &&
      !box &&
      !denial &&
      !excessive &&
      !(card && d.yellows) &&
      running &&
      forward > 3 &&
      at.x > 49 &&
      cover < 3 &&
      contact.kind !== 'slide';
    return {
      box,
      cover,
      playsBall,
      card,
      reason,
      playOn,
      promisingOnly: promising && !reckless && !repeated,
    };
  }
  function showCard(m, row) {
    if (!row.card || row.shownAt != null) return;
    const p = m.players[row.offender],
      stats = m.stats[p.s];
    row.shownAt = m.t;
    if (row.card === 'Yellow') {
      stats.yellows++;
      p.yellows++;
      p.lastCautionFoul = p.fouls;
      if (p.yellows === 2) row.card = 'Second yellow';
    }
    if (row.card !== 'Yellow') {
      stats.reds++;
      m.dismiss(p);
    }
    m.event(
      row.card + ' · #' + p.n + ' ' + p.last + ' · ' + row.reason,
      p.s,
      row.card === 'Yellow' ? 'yellow' : 'red',
    );
  }
  function flush(m) {
    for (const row of m.pendingCards) showCard(m, row);
    m.pendingCards.length = 0;
  }
  function restart(m, row) {
    const side = 1 - row.side;
    row.restart = row.box ? 'Penalty' : 'Free kick';
    showCard(m, row);
    if (m.ended) return;
    m.whistle(row.restart, side, row.box ? (side ? 11 : 94) : row.x, row.box ? 34 : row.y);
  }
  function foul(m, d, p, contact) {
    if (m.ended || m.stop || d.sentOff || p.sentOff || p.s === d.s || d.n === 1) return;
    if (m.advantage) settle(m, true);
    const verdict = assess(m, d, p, contact);
    const row = {
      t: m.t,
      side: d.s,
      offender: d.id,
      victim: p.id,
      x: p.x,
      y: p.y,
      kind: contact.kind,
      speed: contact.speed,
      late: !!contact.late,
      ...verdict,
      shownAt: null,
      restart: null,
      advantage: verdict.playOn ? 'Pending' : null,
    };
    d.fouls++;
    m.stats[d.s].fouls++;
    m.foulLog.push(row);
    m.event(d.last + ' fouls ' + p.last, d.s, 'foul');
    if (!verdict.playOn) return restart(m, row);
    m.advantage = row;
    d.recoverUntil = Math.max(d.recoverUntil, m.t + 0.5);
    m.replan = true;
    m.event('Advantage · ' + p.last, p.s, 'advantage');
  }
  function settle(m, played) {
    const a = m.advantage;
    if (!a) return;
    m.advantage = null;
    a.advantage = played ? 'Played' : 'Called back';
    if (!played) {
      m.event('No advantage · return to the foul', 1 - a.side, 'foul');
      restart(m, a);
      return;
    }
    m.stats[1 - a.side].advantages++;
    if (a.promisingOnly) {
      a.card = null;
      a.reason = 'Promising attack continued';
    }
    if (a.card) m.pendingCards.push(a);
  }
  function check(m) {
    const a = m.advantage;
    if (!a) return;
    const s = 1 - a.side;
    const advanced = local(s, m.ball).x - local(s, a).x;
    if (m.owner?.s === s && advanced >= 4) settle(m, true);
    else if (m.t - a.t >= 2.5) settle(m, m.owner?.s === s && advanced > 1);
  }
  const api = { assess, foul, settle, check, flush };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PitchRules = api;
})(globalThis);
