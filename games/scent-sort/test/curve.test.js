import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { clearRate, rulesForLevel } from '../tools/player-sim.mjs';

// The curve is checked against simulated players (tools/player-sim.mjs), not the
// solver: play testers cleared levels tagged Super Hard on the first try while
// the solver measure called them the hardest, and hit walls the measure missed.
// Rates are measured fresh here, so a hand edit to levels.js cannot fake them.
const rows = LEVELS.map((l, i) => {
  const rules = rulesForLevel(l);
  return {
    n: i + 1,
    tag: l.tag,
    casual: clearRate(l.tubes, rules, { kind: 'casual', runs: 80, seed: 3 }).rate,
    good: i > 1 ? clearRate(l.tubes, rules, { kind: 'good', runs: 40, seed: 5 }).rate : 1,
  };
});

// Every spike a player meets is one the game announced: inside a chapter every
// untagged level is clearly easier than the chapter's Hard, and Hard is easier
// than Super Hard. Eda's notes show real spikes often sat on unlabelled levels
// (Magic Sort L30 and L32).
test('difficulty tags match what simulated players feel, in every chapter', () => {
  for (let ch = 0; ch < 5; ch++) {
    const lv = rows.slice(ch * 10, ch * 10 + 10);
    const hard = Math.max(...lv.filter((l) => l.tag === 'hard').map((l) => l.casual));
    for (const l of lv.filter((x) => !x.tag)) {
      assert.ok(l.casual >= hard + 0.1, `L${l.n} casual ${l.casual} is not clearly easier than the chapter Hard (${hard})`);
    }
    for (const s of lv.filter((l) => l.tag === 'super')) {
      assert.ok(s.casual < hard, `Super Hard L${s.n} (${s.casual}) is not harder than the chapter Hard (${hard})`);
    }
  }
});

// No walls: every level can be cleared on a first try by some casual players, and
// a skilled player clears Hard and Super Hard more often than not (the old build
// had Super Hard 29 and Hard 45 at 0% to 1% for both players).
test('no level is a wall', () => {
  for (const r of rows) {
    assert.ok(r.casual >= 0.2, `L${r.n}: only ${r.casual} of casual players clear it`);
    if (r.tag) assert.ok(r.good >= 0.5, `L${r.n}: only ${r.good} of good players clear it`);
    // An ordinary level is never a skill check: nearly every good player clears it
    // (L48, an ordinary level, once sat at 72%, below its chapter's Hard).
    else assert.ok(r.good >= 0.85, `L${r.n} is ordinary but only ${r.good} of good players clear it`);
  }
});

// No stretch where the hard levels pile up: a Super Hard is followed by a finale
// the casual player clears easily (the 12 Dec measure found the L40 finale, right
// after the hardest level, to be the weakest ordinary level so far). Five levels
// holding one Hard and one Super Hard cost about 9 to 9.6 casual attempts by
// design; more than 10 means hard levels pile up beyond that designed pair.
test('relief follows every Super Hard and no stretch piles up', () => {
  for (const r of rows) if (r.tag === 'super' && rows[r.n]) assert.ok(rows[r.n].casual >= 0.85, `L${r.n + 1} after Super Hard L${r.n} is cleared only ${rows[r.n].casual}`);
  for (let s = 0; s + 5 <= rows.length; s++) {
    const tries = rows.slice(s, s + 5).reduce((a, r) => a + 1 / Math.max(r.casual, 0.01), 0);
    assert.ok(tries <= 10, `L${s + 1} to L${s + 5} cost ${tries.toFixed(1)} casual attempts`);
  }
});

// The first chapter teaches: every untagged level from 3 to 9 has its own lesson
// tip, and its Hard levels bite (the old Level 5 'Hard' was cleared 98% of the time).
test('chapter 1 teaches something on every level and its Hard levels bite', () => {
  for (let i = 2; i < 9; i++) if (!LEVELS[i].tag) assert.ok(LEVELS[i].tip, `L${i + 1} has no lesson`);
  for (const r of rows.slice(0, 10).filter((x) => x.tag)) assert.ok(r.casual <= 0.85, `Hard L${r.n} is cleared ${r.casual} of the time`);
});

test('the first chapter has no Super Hard, so the first wall waits for Level 19', () => {
  assert.equal(LEVELS.slice(0, 10).filter((l) => l.tag === 'super').length, 0);
  assert.equal(LEVELS.findIndex((l) => l.tag === 'super') + 1, 19);
});
