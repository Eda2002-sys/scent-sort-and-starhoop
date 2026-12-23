'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');

const base = { start: { x: 180, y: 585 }, portal: { x: 180, y: 150, r: 30 } };

test('a straight shot up flies to the beacon when there are no hoops', () => {
  const r = Sim.simulate(base, -90, 0.5);
  assert.strictEqual(r.status, 'won');
});

test('the same shot gives the same result every time (deterministic)', () => {
  const L = Object.assign({}, base, { planets: [{ x: 240, y: 330, r: 24, m: 3 }], hoops: [{ x: 160, y: 360, a: 0, w: 90 }] });
  const a = Sim.simulate(L, -97.3, 0.61, { record: true });
  const b = Sim.simulate(L, -97.3, 0.61, { record: true });
  assert.deepStrictEqual(a.path, b.path);
  assert.strictEqual(a.status, b.status);
});

test('the beacon stays shut until every hoop is lit', () => {
  const L = Object.assign({}, base, { hoops: [{ x: 300, y: 300, a: 0, w: 60 }] });
  const r = Sim.simulate(L, -90, 0.5, { events: true });
  assert.notStrictEqual(r.status, 'won');
  assert.ok(r.events.some(e => e.type === 'locked'));
});

test('a hoop crossed through its middle lights', () => {
  const L = Object.assign({}, base, { hoops: [{ x: 180, y: 380, a: 0, w: 80 }] });
  const r = Sim.simulate(L, -90, 0.5);
  assert.strictEqual(r.lit, 1);
  assert.strictEqual(r.status, 'won');
});

test('a one-way hoop lights only in its own direction', () => {
  // moving up means negative y; the hoop normal for a = 0 is (0, 1)
  const up = Object.assign({}, base, { hoops: [{ x: 180, y: 380, a: 0, w: 80, dir: -1 }] });
  const wrong = Object.assign({}, base, { hoops: [{ x: 180, y: 380, a: 0, w: 80, dir: 1 }] });
  assert.strictEqual(Sim.simulate(up, -90, 0.5).lit, 1);
  const w = Sim.simulate(wrong, -90, 0.5, { events: true });
  assert.strictEqual(w.lit, 0);
  assert.ok(w.events.some(e => e.type === 'wrongway'));
});

test('numbered hoops light only in order', () => {
  // the comet meets hoop "2" first, so it must not light; then "1" lights
  const L = Object.assign({}, base, { hoops: [{ x: 180, y: 450, a: 0, w: 80, order: 2 }, { x: 180, y: 300, a: 0, w: 80, order: 1 }] });
  const r = Sim.simulate(L, -90, 0.5, { events: true });
  assert.strictEqual(r.lit, 1);
  assert.ok(r.events.some(e => e.type === 'order'));
  assert.notStrictEqual(r.status, 'won');
});

test('a planet in the way ends the shot as a crash', () => {
  const L = Object.assign({}, base, { planets: [{ x: 180, y: 350, r: 24, m: 1 }] });
  const r = Sim.simulate(L, -90, 0.5);
  assert.strictEqual(r.status, 'lost');
  assert.strictEqual(r.reason, 'planet');
});

test('a repulsor pushes the comet away, an attractor pulls it in', () => {
  const pull = Object.assign({}, base, { portal: { x: -99, y: -99, r: 1 }, planets: [{ x: 260, y: 330, r: 10, m: 2 }] });
  const push = Object.assign({}, base, { portal: { x: -99, y: -99, r: 1 }, planets: [{ x: 260, y: 330, r: 10, m: -2, kind: 'repel' }] });
  const xAt = (L) => { const p = Sim.simulate(L, -90, 0.5, { record: true }).path; return p[p.length - 2]; };
  assert.ok(xAt(pull) > 180, 'pulled to the right');
  assert.ok(xAt(push) < 180, 'pushed to the left');
});

test('a wormhole moves the comet to its twin with the same velocity', () => {
  const L = Object.assign({}, base, { portal: { x: 80, y: 150, r: 30 }, worms: [{ ax: 180, ay: 420, bx: 80, by: 300, r: 20 }] });
  const r = Sim.simulate(L, -90, 0.5, { events: true });
  assert.ok(r.events.some(e => e.type === 'warp'));
  assert.strictEqual(r.status, 'won');
});

test('a bumper bounces the comet back instead of ending the shot', () => {
  const L = Object.assign({}, base, { portal: { x: -99, y: -99, r: 1 }, bumpers: [{ x: 180, y: 300, r: 20 }] });
  const r = Sim.simulate(L, -90, 0.5, { events: true, record: true });
  assert.ok(r.events.some(e => e.type === 'bump'));
  assert.strictEqual(r.reason, 'out');
  const lastY = r.path[r.path.length - 1];
  assert.ok(lastY > 585, 'it came back down');
});

test('a nebula slows the comet', () => {
  const free = Object.assign({}, base, { portal: { x: 180, y: 120, r: 20 } });
  const fog = Object.assign({}, free, { nebulae: [{ x: 180, y: 400, r: 80, k: 1.6 }] });
  assert.ok(Sim.simulate(fog, -90, 0.5).t > Sim.simulate(free, -90, 0.5).t);
});

test('the preview is a short piece of the real flight', () => {
  const L = Object.assign({}, base, { planets: [{ x: 240, y: 400, r: 20, m: 3 }] });
  const pv = Sim.preview(L, -95, 0.6);
  const full = Sim.simulate(L, -95, 0.6, { record: true }).path;
  assert.ok(pv.length > 4 && pv.length < full.length);
  // first preview point lies on the flown path
  const near = [];
  for (let i = 0; i < full.length; i += 2) near.push(Math.hypot(full[i] - pv[0], full[i + 1] - pv[1]));
  assert.ok(Math.min(...near) < 2);
});

test('a near miss is a crossing just outside a post, not through the gate or far away', () => {
  const h = { x: 180, y: 300, a: 0, w: 80 };
  // the gate runs from x 140 to 220 along y 300
  assert.strictEqual(Sim.nearHoop(h, 230, 310, 230, 290), true);   // 10 outside the right post
  assert.strictEqual(Sim.nearHoop(h, 180, 310, 180, 290), false);  // through the gate
  assert.strictEqual(Sim.nearHoop(h, 280, 310, 280, 290), false);  // 60 outside, too far
  assert.strictEqual(Sim.nearHoop(h, 230, 310, 230, 305), false);  // no crossing
});

test('a rock only ends the flight when the comet visibly touches it', () => {
  // the rock outline reaches at most 1.04 r, the comet core is 4.6: a pass just
  // outside that never crashes, a pass through the middle always does
  const r = 16, gap = 1.04 * r + 4.6 + 0.2;
  const by = Object.assign({}, base, { rocks: [{ x: 180 + gap, y: 380, r }] });
  assert.strictEqual(Sim.simulate(by, -90, 0.5).status, 'won');
  const hit = Object.assign({}, base, { rocks: [{ x: 180, y: 380, r }] });
  assert.strictEqual(Sim.simulate(hit, -90, 0.5).reason, 'rock');
});

test('a planet only ends the flight once the comet core overlaps it', () => {
  // a straight pass at r + 4.6 is visually a touch, not an overlap: no crash
  const L = Object.assign({}, base, { planets: [{ x: 180, y: 380, r: 20, m: 0 }] });
  const s = Sim.createShot(Sim.prepare(L), -90, 0.5);
  s.x = 180 + 20 + 4.6 - 0.01; // set alongside the planet's edge
  const P = Sim.prepare(L);
  let crashed = false;
  for (let i = 0; i < 400 && s.status === 'flying'; i++) { Sim.step(P, s, null); if (s.reason === 'planet') crashed = true; }
  assert.strictEqual(crashed, false);
});
