'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../js/pacing.js');
const F = require('../js/flags.js');
const Meta = require('../js/meta.js');

const save = (o) => Object.assign(Meta.fresh(), { catch: { rounds: 0, seen: true, sparks: 0 } }, o);
test('a win is followed by one extra card at most, and what waits is kept', () => {
  const s = save({ wins: 20 }); s.shower.seen = true; s.shower.shots = 3; s.catch.rounds = 1;
  const visit = { catchNudged: false };
  assert.equal(P.nextCard(s, { constellation: { index: 0 }, shower: { open: true } }, visit), 'constellation');
  assert.equal(s.shower.announce, true, 'the shower still waits');
  s.wins++; assert.equal(P.nextCard(s, {}, visit), 'shower');
  s.shower.announce = false;
  for (let k = 1; k < P.PACE.gap; k++) { s.wins++; assert.equal(P.nextCard(s, {}, visit), null, 'quiet wins'); }
  s.wins++; assert.equal(P.nextCard(s, {}, visit), 'catch');
  assert.equal(s.shower.shots, 3); assert.equal(s.catch.rounds, 1);
});
test('an event met for the first time does not wait for quiet wins', () => {
  const s = save({ wins: 9, toldAt: 8 }); s.shower.shots = 3;
  assert.equal(P.nextCard(s, { shower: { open: true } }, {}), 'shower');
});
test('Home shows two activities at most: earned first, then started, then new', () => {
  const o = [{ id: 'a', open: true }, { id: 'b', open: true, fresh: true }, { id: 'c', open: true, ready: true }, { id: 'd', open: true, running: true }, { id: 'e', open: false, ready: true }];
  assert.deepEqual(P.promote(o), ['c', 'd']);
  assert.deepEqual(P.promote([]), []);
});
test('features in development are off by default and unknown names change nothing', () => {
  assert.ok(F.FEATURES.includes('creator')); assert.deepEqual(F.parse(''), Object.fromEntries(F.FEATURES.map((f) => [f, false])));
  assert.equal(F.parse('atlas:1,nope:1').atlas, true);
  assert.equal(F.parse('atlas:0', { atlas: true }).atlas, false);
  assert.ok(Object.values(F.parse('all:1')).every(Boolean));
  F.load({ getItem: () => '{broken', setItem() { throw new Error('blocked'); } }, '?flags=forge:1');
  assert.deepEqual(F.list(), ['forge']);
});
