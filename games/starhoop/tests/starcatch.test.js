/* Starcatch (D63): the boards can be swept, sparks and shards pay as the cards say. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Meta = require('../js/meta.js');
const Catch = require('../js/starcatch.js');

test('every Starcatch board can be swept with its three comets', () => {
  for (let n = 0; n < 40; n++) {
    const B = Catch.board(n, Sim), L = Sim.prepare(B);
    assert.ok(B.dust.length >= 10 && B.dust.length <= Catch.STARS, 'board ' + n + ' has ' + B.dust.length + ' stars');
    const got = new Set();
    for (const f of B.flights) {
      const s = Sim.createShot(L, f.angle, f.power);
      while (s.status === 'flying') Sim.step(L, s, null);
      s.dust.forEach((t, i) => { if (t) got.add(i); });
    }
    assert.strictEqual(got.size, B.dust.length, 'board ' + n + ': its three flights catch every star');
    for (const d of B.dust) assert.ok(d.x > 20 && d.x < 340 && d.y > 70 && d.y < 530, 'board ' + n + ': stars stay clear of the HUD and the launch pad');
  }
});

test('the same round number always gives the same board', () => {
  assert.deepStrictEqual(Catch.board(5, Sim).dust, Catch.board(5, Sim).dust);
});

test('sparks: closed until level 12 is won, then one per comet, at most two rounds kept', () => {
  const s = Meta.fresh(); s.unlocked = Catch.UNLOCK;
  assert.strictEqual(Catch.addSparks(s, 3), null, 'not open before level 12 is won');
  s.unlocked = Catch.UNLOCK + 1;
  const a = Catch.addSparks(s, 3);
  assert.strictEqual(a.sparks, 3); assert.strictEqual(a.ready, false);
  for (let i = 0; i < 20; i++) Catch.addSparks(s, 3);
  assert.strictEqual(s.catch.rounds, Catch.CAP, 'rounds stop at the cap');
  assert.ok(s.catch.sparks < Catch.SPARKS, 'the meter never shows full while the cap holds');
});

test('a round pays shards into Long Sight, and a clean sweep pays stardust', () => {
  const s = Meta.fresh(); s.unlocked = 20; s.catch = Catch.fresh(); s.catch.rounds = 2;
  const a = Catch.finish(s, 7, 12);
  assert.strictEqual(a.sight, 0); assert.strictEqual(a.shards, 7); assert.strictEqual(a.sweep, false);
  const b = Catch.finish(s, 12, 12);
  assert.strictEqual(b.sight, 1, '7 + 12 stars make one Long Sight'); assert.strictEqual(b.shards, 7);
  assert.strictEqual(b.sweep, true); assert.strictEqual(s.dust, Catch.SWEEP_DUST);
  assert.strictEqual(s.longSight, 1); assert.strictEqual(s.catch.rounds, 0);
  assert.strictEqual(s.catch.n, 2, 'each round moves to the next board');
});
