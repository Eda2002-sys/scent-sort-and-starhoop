'use strict';
// The planned difficulty curve, measured with simulated players and aim windows (not real people).
const test = require('node:test');
const assert = require('node:assert');
const LEVELS = require('../js/levels.js');
const measured = require('../docs/difficulty.json');
const { tolerance } = require('../tools/pull-tolerance.js');

test('every Hard level is harder than the level before it', () => {
  for (const r of measured) {
    if (!r.hard || r.id === 1) continue;
    const prev = measured[r.id - 2];
    assert.ok(r.window < prev.window, `level ${r.id} (${r.window}) vs ${prev.id} (${prev.window})`);
  }
});

test('the curve rises: each block of ten is harder on average than the one before', () => {
  const avg = (a) => a.reduce((s, r) => s + r.window, 0) / a.length;
  const blocks = [0, 1, 2, 3, 4].map((b) => avg(measured.slice(b * 10, b * 10 + 10)));
  for (let b = 1; b < blocks.length; b++) assert.ok(blocks[b] < blocks[b - 1], 'block ' + (b + 1) + ': ' + blocks.map(x => x.toFixed(2)).join(' > '));
});

test('level 50 is the hardest level', () => {
  const min = Math.min(...measured.map(r => r.window));
  assert.strictEqual(measured[49].window, min);
});

test('the ramp holds for simulated players (tools/ramp.js rules)', () => {
  const { measure, check } = require('../tools/ramp.js');
  const res = check(LEVELS, measure(LEVELS, 150));
  assert.deepStrictEqual(res.fails, []);
});

test('no early spike: an ordinary level up to 14 keeps at least half the pull tolerance of the two before it', () => {
  const ord = LEVELS.filter((l) => l.id <= 14 && !l.hard);
  const bands = ord.map((l) => tolerance(l).bands);
  for (let i = 2; i < ord.length; i++) {
    const before = (bands[i - 1] + bands[i - 2]) / 2;
    assert.ok(bands[i] >= before / 2 - 0.01, 'level ' + ord[i].id + ': ' + bands[i] + ' strengths against ' + before + ' before it');
  }
});
