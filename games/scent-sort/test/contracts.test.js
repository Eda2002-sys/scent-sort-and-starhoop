// Design contracts, checked on the rules the game ships (src/session.js) and on a
// short seeded slice of the QA simulation. The full runs live in tools/qa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { solve } from '../src/solver.js';
import { classify, nudges, failOffers, hintOutcome, starsFor, counterView, interrupted, DEAD_GRACE } from '../src/session.js';
import { rulesFor, Attempt } from '../tools/qa/model.mjs';
import { run } from '../tools/qa/sim.mjs';
import { exploreLevel } from '../tools/qa/explore.mjs';

const R = (lv) => rulesFor(lv);

test('phone playtest, Level 7 at 03:56: one pour left, still finishable, nothing is pointed at', () => {
  const board = [[1, 2, 9, 2], [5, 1, 9], [2], [9, 2, 9, 6], [5, 6, 6, 6], [5, 5], [1, 1]];
  const c = classify(board, R(LEVELS[6]), solve);
  assert.equal(c.state, 'open');
  assert.equal(c.legal, 1);
  assert.equal(5 + c.left <= counterView(0, LEVELS[6].stats.moves).mark, true, 'finishable within the three-star mark');
  assert.deepEqual(nudges(c.state, { undoLeft: 5 }), []);
});

test('phone playtest, Level 2 after one pour: nothing is pointed at', () => {
  const board = [[9, 1, 9], [1, 9, 1, 9], [1]];
  const c = classify(board, R(LEVELS[1]), solve);
  assert.equal(c.state, 'open');
  assert.deepEqual(nudges(c.state, { undoLeft: 5 }), []);
});

test('Spare is never pointed at, in any situation', () => {
  for (const s of ['open', 'dead', 'stuck', 'unknown', 'won'])
    for (const rewind of [0, 1, 3]) assert.ok(!nudges(s, { rewind, undoLeft: 5 }).includes('bottle'), s);
});

test('the fail card leads with a free Try again and offers only ways out that work', () => {
  for (const undoLeft of [0, 2, 5])
    for (const rewind of [0, 1, 4, 7])
      for (const spares of [0, 1, 3])
        for (const bottleHelps of [false, true]) {
          const o = failOffers({ undoLeft, rewind, spares, bottleHelps });
          assert.equal(o[0].id, 'restart');
          assert.equal(o[0].cost, null);
          assert.ok(o.slice(1).every((x) => !x.primary));
          assert.equal(o.some((x) => x.id === 'rewind'), !!rewind && rewind <= undoLeft);
          assert.equal(o.some((x) => x.id === 'bottle'), spares > 0 && bottleHelps);
          assert.ok(!o.some((x) => x.id === 'undo'), 'no plain Undo that may not help');
        }
});

test('stars follow pours only, and the counter always shows the stars the card will give', () => {
  for (const lv of LEVELS) {
    const par = lv.stats?.moves;
    if (!par) continue;
    let last = 3;
    for (let p = 0; p <= par * 3; p++) {
      const s = starsFor(p, par);
      assert.ok(s <= last, 'stars never go up with more pours');
      last = s;
      assert.equal(counterView(p, par).stars, s);
    }
  }
});

test('a search that runs out of budget is never called a dead end', () => {
  assert.equal(hintOutcome({ solvable: false, exhausted: false }), 'unsure');
  assert.equal(hintOutcome({ solvable: false, exhausted: true }), 'dead');
  // a big board with a tiny budget: the game must say unknown, not dead
  const lv = LEVELS[38];
  assert.notEqual(classify(lv.tubes, R(lv), solve, 50).state, 'dead');
});

test('only a proven failure interrupts the blend: at once, and never on an unsure search', () => {
  assert.equal(DEAD_GRACE, 0);
  assert.equal(interrupted('dead'), true);
  assert.equal(interrupted('stuck'), true);
  assert.equal(interrupted('open'), false);
  assert.equal(interrupted('unknown'), false);
});

test('every dead-end verdict on Levels 1 to 7 matches the full state space', () => {
  for (let L = 0; L < 7; L++) {
    const r = exploreLevel(L, 20000);
    assert.ok(r.complete && r.startFinishable, `L${L + 1} explored`);
    assert.equal(r.wrongDead.length, 0, `L${L + 1}: a finishable board called dead`);
    assert.equal(r.wrongOpen.length, 0, `L${L + 1}: an unfinishable board called open`);
  }
});

test('seeded players on Levels 1 to 12 break no design contract', () => {
  for (let L = 0; L < 12; L++)
    for (const a of ['first-time', 'random', 'mistake-maker', 'all-boosters', 'leaves-and-returns', 'tip-ignorer']) {
      const r = run(L, a, 1);
      assert.deepEqual(r.broke.map((b) => b.contract), [], `L${L + 1} ${a}`);
    }
});

test('an undone pour gives the pour back, so Undo is never worse than Restart for stars', () => {
  const lv = LEVELS[6];
  const a = new Attempt(lv);
  const [m] = a.legal();
  a.pour(m[0], m[1]);
  a.pour(...a.legal()[0]);
  assert.equal(a.pours, 2);
  a.undo();
  assert.equal(a.pours, 1);
});

test('level-start tips: the lesson comes first and never points at a tool the player lacks', async () => {
  const { startTips } = await import('../src/session.js');
  const nine = LEVELS[8].tip;
  assert.match(nine, /spare/i);
  assert.doesNotMatch(startTips({ tip: nine, spares: 0 }).first, /spare/i, 'Level 9 with no spare');
  assert.equal(startTips({ tip: nine, spares: 1 }).first, nine);
  assert.doesNotMatch(startTips({ tip: LEVELS[5].tip, hints: 0 }).first, /\bhint\b/i);
  // a bonus spare or an order never replaces the lesson, and the bonus is told once
  const t = startTips({ tip: LEVELS[10].tip, freeSpare: 1, spares: 1, spareTaught: true });
  assert.equal(t.first, LEVELS[10].tip);
  assert.match(t.then, /bonus spare/);
  assert.equal(startTips({ tip: LEVELS[10].tip, freeSpare: 1, spareTold: true }).then, null);
  // the first recipe level is Level 10, whose rule card names Sea Salt as the first note
  assert.equal(LEVELS.findIndex((l) => l.recipe), 9);
  assert.equal(LEVELS[9].recipe.notes[0], 9);
  // Spare's lesson is Level 9: no earlier level may teach it
  assert.equal(LEVELS.findIndex((l) => /spare/i.test(l.tip || '')), 8);
  // a player who met Level 9 with no spare is taught Spare when one first arrives
  assert.match(startTips({ tip: LEVELS[10].tip, spares: 2, spareTaught: false }).then, /Spare adds an empty bottle/);
  assert.match(startTips({ tip: LEVELS[10].tip, spares: 1, freeSpare: 1, spareTaught: false }).then, /Spare adds an empty bottle.*bonus/);
  assert.equal(startTips({ tip: LEVELS[10].tip, spares: 2, spareTaught: true }).then, null);
  for (const lv of LEVELS) {
    const f = startTips({ tip: lv.tip, spares: 0, hints: 0 }).first || '';
    assert.ok(!/spare|\bhint\b/i.test(f), `no tool tip without the tool: ${f}`);
  }
});

test('Note Pyramid: a wrong note is refused, and Undo takes a note back out (the rule card says so)', () => {
  const lv = LEVELS[9];
  const at = lv.recipe.at;
  const a = new Attempt(lv);
  const into = a.legal().filter(([, b]) => b === at);
  assert.ok(into.length, 'the first note can be poured in from the start');
  const before = a.tubes[at].length;
  a.pour(...into[0]);
  assert.equal(a.tubes[at].length, before + 1);
  assert.equal(a.tubes[at][before], lv.recipe.notes[before]);
  assert.ok(!a.legal().some(([x]) => x === at), 'nothing pours out of the crystal flacon');
  a.undo();
  assert.equal(a.tubes[at].length, before);
  // any other color is refused by the crystal flacon
  const wrong = a.tubes.findIndex((t, i) => i !== at && t.length && t[t.length - 1] !== lv.recipe.notes[0]);
  if (wrong >= 0) assert.equal(a.pour(wrong, at), false);
});
