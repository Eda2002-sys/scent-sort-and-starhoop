import test from 'node:test';
import assert from 'node:assert/strict';
import { pour, legalMoves, cloneTubes } from '../src/engine.js';
import { solve } from '../src/solver.js';
import { stepsToSafe } from '../src/rewind.js';
import { LEVELS } from '../src/levels.js';
import { rulesForLevel } from '../tools/player-sim.mjs';

// Play a level badly on purpose (first legal pour each time, a fixed order) until the
// solver says the blend is lost, keeping the undo history the board keeps.
function playIntoDeadEnd(level, maxMoves = 60) {
  const rules = rulesForLevel(level);
  let tubes = cloneTubes(level.tubes);
  const history = [];
  for (let m = 0; m < maxMoves; m++) {
    const moves = legalMoves(tubes, rules);
    if (!moves.length) break;
    const [a, b] = moves[m % moves.length];
    history.push({ tubes: cloneTubes(tubes), hidden: [] });
    tubes = pour(tubes, a, b, rules).tubes;
    const res = solve(tubes, { rules, limit: 40000 });
    if (!res.solvable && res.exhausted) return { tubes, history, rules };
  }
  return null;
}

test('after a dead end, the rewind points at a snapshot the solver can finish', () => {
  let checked = 0;
  for (const level of LEVELS.slice(0, 30)) {
    const dead = playIntoDeadEnd(level);
    if (!dead) continue;
    const k = stepsToSafe(dead.history, dead.tubes, dead.rules, solve);
    assert.ok(k !== null, 'a finishable point exists, at worst the start');
    const back = dead.history[dead.history.length - k].tubes;
    assert.ok(solve(back, { rules: dead.rules, limit: 200000 }).solvable);
    // and it is the nearest one: one step less is still lost
    if (k > 1) assert.ok(!solve(dead.history[dead.history.length - k + 1].tubes, { rules: dead.rules, limit: 40000 }).solvable);
    checked++;
  }
  assert.ok(checked >= 5, `dead ends reached on ${checked} levels`);
});

test('the rewind never walks back past an added flacon', () => {
  const history = [{ tubes: [[1, 1], [2, 2], []] }, { tubes: [[1, 1], [2, 2], [], []] }];
  assert.equal(stepsToSafe(history.slice(0, 1), [[1], [2], [], []], {}, solve), null);
});
