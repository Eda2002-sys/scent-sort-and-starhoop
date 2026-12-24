import test from 'node:test';
import assert from 'node:assert/strict';
import { pour, pourAmount, isWon, legalMoves, isSealed, recipeDone } from '../src/engine.js';
import { solve, stuckRate } from '../src/solver.js';
import { LEVELS } from '../src/levels.js';

test('pour moves the whole top run when it fits', () => {
  const res = pour([[1, 2, 2], [2]], 0, 1);
  assert.deepEqual(res.tubes, [[1], [2, 2, 2]]);
  assert.equal(res.moved, 2);
});

test('pour stops at capacity', () => {
  const res = pour([[2, 2, 2], [1, 2, 2]], 0, 1);
  assert.deepEqual(res.tubes, [[2, 2], [1, 2, 2, 2]]);
});

test('no pour onto a different color or into a full bottle', () => {
  assert.equal(pourAmount([[1], [2]], 0, 1), 0);
  assert.equal(pourAmount([[1], [1, 1, 1, 1]], 0, 1), 0);
});

test('a finished bottle stays put, an unfinished one may move to an empty bottle', () => {
  assert.equal(pourAmount([[1, 1, 1, 1], []], 0, 1), 0);
  assert.equal(pourAmount([[1, 1], []], 0, 1), 2);
});

test('win needs every bottle empty or full of one color', () => {
  assert.equal(isWon([[1, 1, 1, 1], [], [2, 2, 2, 2]]), true);
  assert.equal(isWon([[1, 1, 1], [1]]), false);
});

test('capacity 5 bottles', () => {
  const rules = { capacity: 5 };
  assert.equal(isWon([[1, 1, 1, 1, 1]], rules), true);
  assert.equal(pourAmount([[1], [1, 1, 1, 1]], 0, 1, rules), 1);
});

test('a sealed bottle opens only when its color is finished elsewhere', () => {
  const tubes = [[2, 1], [1, 1, 1], [3, 3, 3, 3]];
  const rules = { seals: [null, 2, null] };
  assert.equal(isSealed(tubes, 1, rules), true);
  assert.equal(pourAmount(tubes, 0, 1, rules), 0);
  const opened = { seals: [null, 3, null] };
  assert.equal(isSealed(tubes, 1, opened), false);
  assert.equal(pourAmount(tubes, 0, 1, opened), 1);
});

test('the recipe flacon takes only its next note, one layer at a time, and gives nothing back', () => {
  const rules = { recipe: { at: 2, notes: [1, 2, 3, 4] } };
  const tubes = [[2, 1, 1], [3, 3], []];
  assert.equal(pourAmount(tubes, 1, 2, rules), 0); // 3 is not the base note
  assert.equal(pourAmount(tubes, 0, 2, rules), 1); // only one layer of 1 goes in
  const next = pour(tubes, 0, 2, rules).tubes;
  assert.deepEqual(next[2], [1]);
  assert.equal(pourAmount(next, 2, 1, rules), 0); // nothing comes out
  assert.equal(pourAmount(next, 0, 2, rules), 0); // 1 again is not the next note
});

test('a level with a recipe is won only when the recipe is complete in order', () => {
  const rules = { recipe: { at: 0, notes: [1, 2, 3, 4] } };
  const sorted = [[1, 2, 3, 4], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3], [4, 4, 4, 4]];
  assert.equal(recipeDone(sorted, rules), true);
  assert.equal(isWon(sorted, rules), true);
  const short = [[1, 2, 3], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3, 3].slice(0, 4), [4, 4, 4, 4, 4].slice(0, 4)];
  assert.equal(isWon(short, rules), false);
});

test('solver finishes a recipe board and replaying it wins', () => {
  const rules = { recipe: { at: 4, notes: [0, 1, 2, 3] } };
  const start = [[0, 1, 2, 3], [3, 2, 1, 0], [0, 2, 1, 3], [1, 0, 3, 2], [], [], [0, 1, 2, 3]];
  const s = solve(start, { rules });
  assert.equal(s.solvable, true);
  let tubes = start;
  for (const [a, b] of s.moves) tubes = pour(tubes, a, b, rules).tubes;
  assert.equal(isWon(tubes, rules), true);
});

test('solver finds a solution and replaying it wins', () => {
  const start = [[1, 2, 1, 2], [2, 1, 2, 1], [], []];
  const { solvable, moves } = solve(start);
  assert.equal(solvable, true);
  let tubes = start;
  for (const [a, b] of moves) tubes = pour(tubes, a, b).tubes;
  assert.equal(isWon(tubes), true);
});

test('solver reports an impossible board', () => {
  const start = [[1, 2, 1, 2], [2, 1, 2, 1]];
  assert.equal(legalMoves(start).length, 0);
  assert.equal(solve(start).solvable, false);
});

test('stuck rate is 0 on a trivial board', () => {
  assert.equal(stuckRate([[1, 1, 1], [1]]).stuckRate, 0);
});

test('all shipped levels are solvable with their own rules', () => {
  assert.ok(LEVELS.length >= 5);
  LEVELS.forEach((lv, i) => {
    const rules = { capacity: lv.capacity ?? 4, seals: lv.seals ?? null, recipe: lv.recipe ?? null };
    const s = solve(lv.tubes, { rules, limit: 400000 });
    assert.equal(s.solvable, true, `level ${i + 1}`);
  });
});
