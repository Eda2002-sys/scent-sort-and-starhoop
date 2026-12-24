import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY, BACKUP, VERSION, loadSave, storeSave, repair } from '../src/save.js';

const store = (init = {}) => {
  const m = { ...init };
  return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => void (m[k] = String(v)) };
};
const FIRST = { level: 12, bottle: 3, seen: { basics: true }, scenes: { 'c1-open': true }, perfumes: 1, stars: { 0: 3, 1: 2 }, decor: { curtains: 'linen' }, ev: { petals: 9, touch: 2, bouquets: 1 }, daily: { streak: 4, best: 6, last: '2026-12-20', level: null } };

test('a save from the first public build keeps every value and gets a version', () => {
  const s = store({ [KEY]: JSON.stringify(FIRST) });
  const got = loadSave(s);
  assert.equal(got.v, VERSION);
  for (const k of Object.keys(FIRST)) assert.deepEqual(got[k], FIRST[k], k);
  assert.deepEqual(JSON.parse(s.m[BACKUP]), FIRST, 'the old save is kept before the step');
});
test('saving and loading again changes nothing', () => {
  const s = store({ [KEY]: JSON.stringify(FIRST) });
  const a = loadSave(s);
  storeSave(s, a);
  assert.deepEqual(loadSave(s), a);
});
test('a save from a newer build keeps its version and the fields this build does not know', () => {
  const got = loadSave(store({ [KEY]: JSON.stringify({ ...FIRST, v: 9, later: { a: 1 } }) }));
  assert.equal(got.v, 9);
  assert.deepEqual(got.later, { a: 1 });
});
test('text that is not a save is kept as a backup, and the game starts fresh', () => {
  const s = store({ [KEY]: '{oops' });
  assert.equal(loadSave(s).level, 0);
  assert.equal(s.m[BACKUP], '{oops');
});
test('damaged fields are repaired one by one, the good ones stay', () => {
  const got = repair({ ...FIRST, stars: { 0: 3, 1: 99, x: 2, 70: 3 }, level: 400, bottle: null, resume: { level: 2, tubes: null }, ev: { petals: 'x', touch: 8, race: {}, night: { step: 1 } } });
  assert.deepEqual(got.stars, { 0: 3, 1: 3 });
  assert.equal(got.level, 49);
  assert.equal(got.bottle, 2);
  assert.equal(got.resume, null);
  assert.deepEqual([got.ev.petals, got.ev.touch, got.ev.race, got.ev.night], [0, 3, null, null]);
  assert.deepEqual(got.decor, FIRST.decor);
});
test('blocked storage still gives a playable save', () => {
  const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
  assert.equal(loadSave(blocked).level, 0);
  assert.equal(storeSave(blocked, {}), false);
});
