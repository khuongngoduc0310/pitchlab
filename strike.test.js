'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trial, saveTrial } = require('./validation/strike-check.cjs');

test('a settled player strikes more cleanly than a sprinting player', () => {
  const settled = trial('.', 'settled');
  const running = trial('.', 'running');
  assert(settled.quality > running.quality);
  assert(running.speed > settled.speed);
  assert(running.spread > settled.spread);
});

test('a player can put more power into a distant attempt at the cost of precision', () => {
  const close = trial('.', 'closeRange');
  const settled = trial('.', 'settled');
  const far = trial('.', 'longRange');
  assert(close.pace < settled.pace && settled.pace < far.pace);
  assert(close.spread < settled.spread && settled.spread < far.spread);
  assert(close.xG > settled.xG && settled.xG > far.xG);
  const lifted = (skill) => trial('.', { skill, keeperX: 97 });
  assert.equal(lifted(10).style, 'Lifted');
  assert.equal(lifted(19).style, 'Lifted');
  assert(lifted(19).verticalSpread < lifted(10).verticalSpread);
});

test('technical players place shots better than poor finishers', () => {
  const technical = trial('.', 'technical');
  const poor = trial('.', 'poor');
  assert(technical.quality > poor.quality);
  assert(technical.spread < poor.spread);
});

test('a first-time shot and pressure cost execution quality', () => {
  const settled = trial('.', 'settled');
  const firstTime = trial('.', 'firstTime');
  const pressured = trial('.', 'pressured');
  assert(settled.quality > firstTime.quality);
  assert(settled.quality > pressured.quality);
  assert(firstTime.spread > settled.spread);
  assert(pressured.spread > settled.spread);
});

test('turning and using the weak foot affect the strike', () => {
  const settled = trial('.', 'settled');
  const turned = trial('.', 'turned');
  const weak = trial('.', 'weakFoot');
  assert(turned.turn > settled.turn);
  assert(turned.quality < settled.quality);
  assert.equal(weak.weak, true);
  assert(weak.quality < settled.quality);
  assert(weak.spread > settled.spread);
});

test('keeper position changes the shooting opportunity', () => {
  const deep = trial('.', 'keeperDeep');
  const advanced = trial('.', 'keeperAdvanced');
  assert.equal(deep.style, 'Driven');
  assert.equal(advanced.style, 'Lifted');
  assert(advanced.pace < deep.pace);
  assert(Number.isFinite(deep.aim) && Number.isFinite(advanced.aim));
});

test('strike values are bounded and reflect mirrored pitch geometry', () => {
  for (const spec of ['settled', 'running', 'technical', 'poor', 'weakFoot', 'turned', 'pressured']) {
    const a = trial('.', spec, 0);
    const b = trial('.', spec, 1);
    for (const result of [a, b]) {
      assert(result.quality >= 0 && result.quality <= 1);
      assert(['Driven', 'Lifted'].includes(result.style));
      assert(result.pace > 0 && result.spread >= 0);
      assert(result.aim >= 0 && result.aim <= 68);
    }
    assert(Math.abs(a.quality - b.quality) < 1e-8);
    assert(Math.abs(a.spread - b.spread) < 1e-8);
    assert(Math.abs(a.aim + b.aim - 68) < 1e-8);
  }
});

test('keepers save closer and lower shots more readily when planted', () => {
  const close = saveTrial('.', { gap: 0.5 });
  const wide = saveTrial('.', { gap: 1.8 });
  const planted = saveTrial('.', { gap: 1.4, height: 1.4 });
  const moving = saveTrial('.', { gap: 1.4, height: 1.4, planted: false });
  const high = saveTrial('.', { gap: 1.4, height: 2.5 });
  for (const p of [close, wide, planted, moving, high]) assert(p >= 0 && p <= 1);
  assert(close > wide);
  assert(planted > moving);
  assert(planted > high);
});

test('fatigue and a blocked shooting lane increase the margin of error', () => {
  const settled = trial('.', 'settled');
  const tired = trial('.', 'tired');
  const blocked = trial('.', { blocker: { x: 94, y: 35 } });
  assert(tired.quality < settled.quality);
  assert(tired.spread > settled.spread);
  assert(blocked.xG < settled.xG);
  assert(blocked.spread > settled.spread);
});

test('first-time shots require a playable clean touch and suitable body shape', () => {
  const { makeCase } = require('./validation/strike-check.cjs');
  function chance(spec = {}, control = {}, body = {}) {
    const { m, p, view, Finishing } = makeCase('.', spec);
    Object.assign(p.lastControl, control);
    const shot = { type: 'shot', view, body: { angle: 10, strain: 0.1, ...body } };
    return Finishing.firstTimeChance(p, shot, m.t);
  }
  const skilled = chance({ skill: 19 });
  const poor = chance({ skill: 8 });
  assert(skilled > poor);
  assert.equal(chance({}, { outcome: 'stretched' }), 0);
  assert.equal(chance({}, { t: -1 }), 0);
  assert.equal(chance({}, {}, { angle: 100 }), 0);
});
