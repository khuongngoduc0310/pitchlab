'use strict';
// Sample both layouts on the same open-play ticks. The old spacing helper is
// still used for the schematic set-piece editor, never for the match.
const assert = require('node:assert/strict');
const { Match, dist } = require('../engine.js');
const { PitchView, spaceMarkers } = require('../field.js');

const seed = Number(process.argv[2] || 2071);
const m = new Match({ seed, minutes: 10 });
const samples = [744, 353].map((width) => ({
  width,
  ticks: 0,
  oldMoved: 0,
  duels: [],
  labels: 0,
  short: 0,
  missing: 0,
  slots: new Map(),
}));
while (!m.ended) {
  m.step();
  if (m.ticks % 3 || m.stop || m.restartKick || m.ended) continue;
  for (const s of samples) {
    const { width } = s;
    const view = PitchView.project(m, width);
    const { scale } = view;
    s.ticks++;
    const old = m.active.map((p) => ({ p, x: p.x * scale, y: p.y * scale }));
    spaceMarkers(old, Math.max(6.9, Math.min(17, width * 0.0141)) * 1.99, [], 3);
    if (old.some((q) => Math.hypot(q.x - q.p.x * scale, q.y - q.p.y * scale) > scale)) s.oldMoved++;
    for (const q of view.active) {
      const error = Math.hypot(q.x / scale - 5 - q.p.x, q.y / scale - 4 - q.p.y);
      assert.ok(error < 1e-9, 'Projected player moved on tick ' + m.ticks);
    }
    if (m.owner) {
      const gap = (markers) => {
        const owner = markers.find((q) => q.p === m.owner);
        return Math.min(...markers.filter((q) => q.p.s !== m.side).map((q) => dist(owner, q))) / scale;
      };
      const d = Math.min(...m.active.filter((p) => p.s !== m.side).map((p) => dist(m.owner, p)));
      if (d < 1.5) {
        const shown = gap(view.active);
        assert.ok(Math.abs(shown - d) < 1e-9);
        s.duels.push([d, gap(old), shown]);
      }
    }
    const names = PitchView.contextNames(m, view, m.holder.id, { mode: 'watch', names: 'auto' });
    // Fixed text metrics make the collision stress check reproducible in Node.
    const measure = (t) => ({
      w: Math.ceil(t.length * (width > 500 ? 6.7 : 6)) + 12,
      h: width > 500 ? 18 : 17,
    });
    const tags = PitchView.layoutNames(view, names, measure, s.slots);
    s.slots = new Map(tags.map((t) => [t.id, t.slot]));
    s.labels += names.size;
    s.short += tags.filter((t) => t.text.startsWith('#')).length;
    s.missing += names.size - tags.length;
  }
}
console.log('PitchLab 1.6 • seed ' + seed + ' • 10 minutes • every third open-play tick');
for (const s of samples) {
  const median = (i) => {
    const values = s.duels.map((row) => row[i]).sort((a, b) => a - b);
    return values.length ? values[Math.floor(values.length / 2)].toFixed(2) : '—';
  };
  console.log({
    width: s.width,
    frames: s.ticks,
    previousFramesWithOver1mShift: s.oldMoved,
    duels: s.duels.length,
    medianMetres: { engine: median(0), previous: median(1), current: median(2) },
    estimatedLabelFit: { requested: s.labels, numberOnly: s.short, skipped: s.missing },
  });
}
