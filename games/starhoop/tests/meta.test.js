'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Meta = require('../js/meta.js');
const LEVELS = require('../js/levels.js');

const L = (id) => LEVELS[id - 1];

test('stars: 3 for the first comet, 2 for the second, 1 for the third', () => {
  assert.deepStrictEqual([1, 2, 3].map(Meta.starsFor), [3, 2, 1]);
});

test('a win unlocks the next level and keeps the best stars', () => {
  const s = Meta.fresh();
  Meta.finishLevel(s, L(1), true, 2, 3);
  assert.strictEqual(s.unlocked, 2);
  assert.strictEqual(s.stars[1], 2);
  Meta.finishLevel(s, L(1), true, 3, 0);
  assert.strictEqual(s.stars[1], 2, 'a worse replay does not lower the stars');
  Meta.finishLevel(s, L(1), true, 1, 0);
  assert.strictEqual(s.stars[1], 3);
  assert.strictEqual(s.dust, 3);
});

test('ten wins finish a constellation and unlock its trail', () => {
  const s = Meta.fresh();
  let res;
  for (let i = 1; i <= 10; i++) res = Meta.finishLevel(s, L(i), true, 1, 0);
  assert.ok(res.constellation);
  assert.strictEqual(res.constellation.name, 'Kite');
  assert.ok(s.trails.includes('rose'));
});

test('the first Hard level gives two Long Sights, once', () => {
  const s = Meta.fresh();
  Meta.finishLevel(s, L(10), true, 1, 0);
  Meta.finishLevel(s, L(10), true, 1, 0);
  assert.strictEqual(s.longSight, 2);
});

test('Comet Shower: closed before level 8, then wins charge it and a full meter opens it', () => {
  const s = Meta.fresh();
  assert.strictEqual(Meta.finishLevel(s, L(3), true, 1, 0).shower, null);
  s.unlocked = 9;
  let opened = null;
  for (let i = 0; i < 5; i++) { s.streak = 0; const r = Meta.finishLevel(s, L(9 + i), true, 1, 0); if (r.shower.open) opened = r.shower; }
  assert.ok(opened, 'five single charges fill it');
  assert.strictEqual(s.shower.shots, Meta.SHOWER_SHOTS);
});

test('Comet Shower: a streak of 3 charges twice as fast', () => {
  const s = Meta.fresh(); s.unlocked = 9; s.streak = 5;
  const r = Meta.finishLevel(s, L(9), true, 1, 0);
  assert.strictEqual(r.shower.added, 2);
});

test('Comet Shower: unused shots carry over, up to the cap', () => {
  const s = Meta.fresh(); s.unlocked = 9; s.shower.shots = 8; s.shower.charge = 4; s.streak = 0;
  Meta.finishLevel(s, L(9), true, 1, 0);
  assert.strictEqual(s.shower.shots, Meta.SHOWER_CARRY_CAP);
});

test('Meteor Run never starts on a Hard level', () => {
  const s = Meta.fresh(); s.unlocked = 20;
  assert.strictEqual(Meta.canStartRun(s, L(20)), false);
  s.unlocked = 21;
  assert.strictEqual(Meta.canStartRun(s, L(21)), true);
});

test('Meteor Run: a fail steps back one stage, five wins finish it', () => {
  const s = Meta.fresh(); s.unlocked = 21; Meta.startRun(s);
  Meta.finishLevel(s, L(21), true, 1, 0);
  Meta.finishLevel(s, L(22), true, 1, 0);
  const f = Meta.finishLevel(s, L(23), false, 3, 0);
  assert.strictEqual(f.run.stage, 1);
  assert.ok(f.run.stepBack);
  assert.strictEqual(s.run.active, true, 'the run is not lost');
  const again = Meta.finishLevel(s, L(23), false, 3, 0);
  assert.strictEqual(again.run.stage, 1, 'failing the same level again does not step back a second time (D64)');
  assert.ok(!again.run.stepBack);
  let last;
  for (let i = 0; i < 4; i++) last = Meta.finishLevel(s, L(23 + i), true, 1, 0);
  assert.ok(last.run.done);
  assert.strictEqual(s.run.active, false);
  assert.strictEqual(s.run.wins, 1);
});

test('a broken save falls back to a fresh one', () => {
  assert.deepStrictEqual(Meta.load('not json'), Meta.fresh());
  assert.strictEqual(Meta.load(JSON.stringify({ v: 1, dust: 7 })).dust, 7);
});

test('replays: stars can improve, only new stardust pays, events do not move', () => {
  const s = Meta.fresh(); s.unlocked = 21; Meta.startRun(s);
  const first = Meta.finishLevel(s, L(21), true, 2, 3);
  assert.strictEqual(first.dust, 3);
  assert.strictEqual(s.run.stage, 1);
  const charge = s.shower.charge;
  const again = Meta.finishLevel(s, L(21), true, 1, 3);
  assert.strictEqual(again.replay, true);
  assert.strictEqual(again.dust, 0, 'the same stardust does not pay twice');
  assert.strictEqual(again.newBest, true, 'a better star count still counts');
  assert.strictEqual(s.run.stage, 2, 'a replay with a new best star count advances Meteor Run (D64)');
  assert.strictEqual(s.shower.charge, charge, 'a replay does not charge the Shower');
  const more = Meta.finishLevel(s, L(21), true, 1, 4);
  assert.strictEqual(more.dust, 1, 'one new stardust pays one');
  assert.strictEqual(s.run.stage, 2, 'a replay with no new best does not advance Meteor Run');
  const lost = Meta.finishLevel(s, L(21), false, 3, 0);
  assert.strictEqual(s.run.stage, 2, 'a failed replay does not step the run back');
  assert.strictEqual(lost.replay, true);
});
