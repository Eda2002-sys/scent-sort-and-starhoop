import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyLevel, dailyWin, dayKey } from '../src/daily.js';
import { solve } from '../src/solver.js';

const fresh = () => ({ bottle: 0, ev: { petals: 0 } });

test('the daily level is the same for everyone on a date and solvable', () => {
  const d = new Date(2026, 11, 16);
  const a = dailyLevel(fresh(), d);
  const b = dailyLevel(fresh(), d);
  assert.deepEqual(a.tubes, b.tubes);
  const rules = { capacity: a.capacity || 4, seals: a.seals || null, recipe: a.recipe };
  assert.ok(solve(a.tubes, { rules }).solvable);
});

test('the streak grows on consecutive days, resets after a gap, and day 7 pays a flacon', () => {
  const s = fresh();
  for (let i = 0; i < 7; i++) {
    const d = new Date(2026, 11, 10 + i);
    dailyLevel(s, d);
    dailyWin(s, d);
  }
  assert.equal(s.daily.streak, 7);
  assert.equal(s.bottle, 1);
  assert.equal(dailyWin(s, new Date(2026, 11, 16)).repeat, true);
  dailyWin(s, new Date(2026, 11, 19));
  assert.equal(s.daily.streak, 1);
  assert.equal(s.daily.best, 7);
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
});
