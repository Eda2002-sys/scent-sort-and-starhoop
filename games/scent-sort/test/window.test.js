import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/window.js';
import { repair } from '../src/save.js';

const at = (level, extra = {}) => {
  const s = repair({ level, perfumes: Math.floor(level / 10), ...extra });
  W.initWindow(s);
  return s;
};
const orders = (p) => (p.kind === 'brief' ? [p.items.length, W.SLOTS] : [W.BEAM.length - Object.keys(p.fixed).length, p.items.length]);
const ways = ([n, k]) => Array.from({ length: k }, (_, i) => n - i).reduce((a, b) => a * b, 1);

test('twelve puzzles, four of each kind, each with an object of its own', () => {
  assert.equal(W.PUZZLES.length, 12);
  for (const k of W.KINDS) assert.equal(W.PUZZLES.filter((p) => p.kind === k.id).length, 4);
  assert.equal(new Set([...W.PUZZLES.map((p) => p.gift), ...W.START]).size, W.ITEMS.length);
});
for (const p of W.PUZZLES) {
  test(`${p.title}: every solution found holds, and there is more than one`, () => {
    const all = W.solutions(p);
    assert.ok(all.length >= 2, `${all.length}`);
    for (const s of all) assert.ok(W.check(p, s).done);
    if (p.kind !== 'gift') assert.ok(all.length / ways(orders(p)) <= 0.12, 'not solved by accident');
    for (const id of W.allItems(p)) assert.ok(W.item(id), id);
  });
  test(`${p.title}: from any start, following the hints ends in a solution`, () => {
    let seed = 7;
    const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
    for (let run = 0; run < 12; run++) {
      const now = {};
      // a few objects set down anywhere legal
      for (const id of p.items) {
        const r = p.kind === 'gift' ? [rnd(p.cols), rnd(p.rows), rnd(2)] : [rnd(p.kind === 'brief' ? 5 : 6), 0, 0];
        if (W.item(id).w === W.item(id).h) r[2] = 0;
        const free = p.kind === 'gift' ? W.inWay(p, now, id, r)?.length === 0 : ![...Object.values(now).map((v) => v[0]), ...Object.values(p.fixed || {})].includes(r[0]);
        if (free && rnd(2)) now[id] = r;
      }
      let n = 0;
      while (!W.check(p, now).done && n++ < 12) {
        const m = W.nextMove(p, now);
        const gone = p.kind === 'gift' ? W.inWay(p, now, m.id, m.place) : p.items.filter((o) => o !== m.id && now[o]?.[0] === m.place[0]);
        for (const o of gone) delete now[o];
        now[m.id] = m.place;
        // a brief can hold one object too many places: the hint may leave others where they are
      }
      assert.ok(W.check(p, now).done, JSON.stringify(now));
    }
  });
}
test('every rule can fail while the others hold', () => {
  for (const p of W.PUZZLES.filter((x) => x.kind === 'brief')) {
    p.rules.forEach((_, i) => {
      const loose = { ...p, id: `${p.id}-${i}`, rules: p.rules.filter((r, k) => k !== i) };
      assert.ok(W.solutions(loose).length > W.solutions(p).length, `${p.title}: ${p.rules[i].at(-1)}`);
    });
  }
  for (const p of W.PUZZLES.filter((x) => x.kind === 'gift' && x.rules)) {
    p.rules.forEach((_, i) => assert.ok(W.solutions({ ...p, id: `${p.id}-${i}`, rules: p.rules.filter((r, k) => k !== i) }).length > W.solutions(p).length));
  }
});
test('nothing overlaps and nothing leaves the gift box', () => {
  for (const p of W.PUZZLES.filter((x) => x.kind === 'gift')) for (const s of W.solutions(p)) {
    const seen = new Set((p.blocked || []).map(String));
    for (const id of p.items) for (const c of W.cells(id, s[id])) {
      assert.ok(!seen.has(String(c)) && c[0] >= 0 && c[1] >= 0 && c[0] < p.cols && c[1] < p.rows);
      seen.add(String(c));
    }
  }
});
test('all twelve in order: one object each, once; free display after the first of each kind', () => {
  const s = at(50);
  assert.equal(W.freeOpen(s), false);
  const got = [];
  let opened = 0;
  while (W.solvedCount(s) < 12) {
    const p = W.PUZZLES.find((q) => W.stateOf(s, q) === 'open');
    const r = W.finish(s, p, W.solutions(p)[0]);
    got.push(r.gift.id);
    opened += r.free;
    const again = W.finish(s, p, W.solutions(p)[1]);
    assert.ok(!again.first && !again.gift && !again.free);
  }
  assert.equal(new Set(got).size, 12);
  assert.equal(opened, 1);
  assert.equal(W.ownedItems(s).length, 16);
});
test('a wrong arrangement is not a finish', () => {
  const s = at(50);
  assert.equal(W.finish(s, W.puzzle('b1'), { amber: [0, 0, 0], shell: [5, 0, 0] }), null);
  assert.equal(W.solvedCount(s), 0);
});
test('customers ask only after Elodie has met them', () => {
  const s = at(12);
  s.window.solved.w1 = W.solutions(W.puzzle('w1'))[0];
  assert.equal(W.stateOf(s, W.puzzle('w2')), 14);
  assert.equal(W.stateOf(s, W.puzzle('w3')), 'later');
  assert.equal(W.isOpen(at(9)), false);
  assert.equal(W.isOpen(at(10)), true);
});
test('the window: perfumes on display always have a place, at most five objects', () => {
  const s = at(50, { window: { free: ['sea', 'rose', 'p:c1', 'book', 'honey'] } });
  assert.deepEqual(W.windowRow(s, ['c1']), ['sea', 'rose', 'p:c1', 'book', 'honey']);
  assert.deepEqual(W.windowRow(s, []), ['sea', 'rose', null, 'book', 'honey']);
  assert.deepEqual(W.windowRow(s, ['c1', 'c2', 'c3']), ['sea', 'rose', 'p:c1', 'p:c3', 'p:c2']);
  assert.deepEqual(W.windowRow(at(50), ['a', 'b']), [null, 'p:b', 'p:a', null, null]);
});
test('damaged progress is repaired, solved puzzles stay solved', () => {
  for (const bad of [null, [], 'x', { solved: 4, draft: 'x', free: 3 }, { free: [1, {}, 'gone', 'sea', 'sea'] }]) {
    const s = at(50, { window: bad });
    assert.equal(s.window.free.length, 5);
    assert.equal(W.solvedCount(s), 0);
  }
  const s = at(50, { window: { solved: { b1: true, g2: { hatbox: ['x'] }, zz: {} }, draft: { g1: { sea: [0, 0, 0], book: [0, 0, 0], honey: [9, 9, 0] }, w1: { sea: [0], rose: [0, 0, 0], shell: [3, 0, 0] } } } });
  assert.deepEqual(Object.keys(s.window.solved), ['b1', 'g2']);
  for (const id of ['b1', 'g2']) assert.ok(W.check(W.puzzle(id), s.window.solved[id]).done);
  assert.deepEqual(s.window.draft.g1, { sea: [0, 0, 0] });
  assert.deepEqual(s.window.draft.w1, { rose: [0, 0, 0], shell: [3, 0, 0] });
});
