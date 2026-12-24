import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { NOTE_ESSENCE, NOTES, noteLayers } from '../src/story.js';

test('every level note is carried by an essence that is on that level board', () => {
  assert.equal(NOTE_ESSENCE.length, 5);
  NOTE_ESSENCE.forEach((row, k) => {
    assert.equal(row.length, 10);
    assert.equal(NOTES[k].length, 10);
    row.forEach((c, i) => {
      const lv = LEVELS[k * 10 + i];
      assert.ok(lv.tubes.flat().includes(c), `Level ${k * 10 + i + 1} (${NOTES[k][i]}) has no essence ${c}`);
    });
  });
});

test('a perfume holds one layer per collected note, bottom first', () => {
  assert.equal(noteLayers(0, 0).length, 0);
  assert.equal(noteLayers(0, 10).length, 10);
  const some = Array.from({ length: 10 }, (_, i) => i === 2 || i === 5);
  assert.equal(noteLayers(1, some).length, 2);
});
