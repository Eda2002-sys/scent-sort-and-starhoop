// Level mechanics must change the puzzle, not decorate it (tools/qa/levels.mjs).
// Level 23's seal never blocked the seal-free route until 14 Dec; a rebuild of
// src/levels.js must not bring that back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { sealsMatter, frostMatters } from '../tools/qa/levels.mjs';
import { rulesFor } from '../tools/qa/model.mjs';
import { solve } from '../src/solver.js';

test('on every sealed level the seals block part of the seal-free best route', () => {
  LEVELS.forEach((lv, i) => {
    if (!lv.seals) return;
    const m = sealsMatter(lv);
    assert.ok(m && m.blocked > 0, `L${i + 1}: seals never stand in the way`);
  });
});

test('on every frosted level the solution lifts from a frosted bottle', () => {
  LEVELS.forEach((lv, i) => {
    if (!lv.hidden) return;
    const m = frostMatters(lv);
    assert.ok(m && m.blind > 0, `L${i + 1}: frost hides nothing that matters`);
  });
});

test('every main level can be finished without a spare bottle', () => {
  assert.equal(LEVELS.length, 50);
  LEVELS.forEach((lv, i) => {
    if (!lv.stats?.moves) return;
    const r = rulesFor(lv);
    assert.ok(solve(lv.tubes, { rules: r, limit: 400000 }).solvable, `L${i + 1} needs a spare`);
  });
});
