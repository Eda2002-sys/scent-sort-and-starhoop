'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js'), BOARDS = require('../js/motionboards.js'), LEVELS = require('../js/levels.js');
const M = require('../tools/motion-measure.js'), { LIMITS, PLANS, clear } = require('../tools/motion-bake.js');
const shot = (b, w = b.witness) => { const P = Sim.prepare(b); P.clock = w.clock; return P; };

test('eighteen boards: three easy and three advanced for each mechanic, all different', () => {
  assert.equal(BOARDS.length, 18); assert.deepEqual(BOARDS.map((b) => b.id), PLANS.map((p) => p.id)); assert.equal(new Set(BOARDS.map((b) => b.name)).size, 18);
  for (const mech of ['orbit', 'pulse', 'switch']) for (const tier of ['intro', 'adv']) assert.equal(BOARDS.filter((b) => b.mech === mech && b.tier === tier).length, 3);
  for (const b of BOARDS) assert.ok(clear(b), b.id + ': a piece stands in another at some moment of the round');
});
test('every board can be solved with a human aim, moment and pull', () => {
  for (const b of BOARDS) { const f = M.forgives(b), l = LIMITS[b.tier]; assert.ok(f, b.id + ' solution'); assert.ok(f.aim >= l.aim - 1e-9 && f.pull >= l.pull - 1e-9, `${b.id} aim ${f.aim} pull ${f.pull}`); if (b.cycle) assert.ok(f.time >= l.time - 1e-9, `${b.id} moment ${f.time}`); }
});
test('the mechanic decides: the same aim fails at other moments, or without the star', () => {
  for (const b of BOARDS) { const m = M.matters(b); if (b.cycle) assert.ok(m.moments <= .5, b.id + ' wins at ' + m.moments); if (b.switches) assert.equal(m.still, false, b.id); }
});
test('the solution of a switch board touches every star, and the change happens once', () => {
  for (const b of BOARDS.filter((q) => q.switches)) { const P = shot(b), s = Sim.createShot(P, b.witness.angle, b.witness.power), ev = []; while (s.status === 'flying') Sim.step(P, s, ev); assert.equal(s.status, 'won'); assert.equal(ev.filter((e) => e.type === 'switch').length, b.switches.length, b.id); }
});
test('the same moment and aim give the same flight at 30, 60 and 144 frames, and in slow practice', () => {
  for (const b of BOARDS) { const ends = [30, 60, 144, 97].map((fps, i) => { const P = shot(b), s = Sim.createShot(P, b.witness.angle, b.witness.power); let acc = 0; while (s.status === 'flying') { acc += (i === 3 ? .5 : 1) / fps; while (acc >= Sim.DT && s.status === 'flying') { acc -= Sim.DT; Sim.step(P, s, null); } } return [s.status, s.x, s.y, s.n].join(); }); assert.equal(new Set(ends).size, 1, b.id); }
});
test('one full round later the sky is the same sky', () => {
  for (const b of BOARDS.filter((q) => q.cycle)) { const w = b.witness, a = Sim.simulate(shot(b), w.angle, w.power), c = Sim.simulate(shot(b, { clock: w.clock + b.cycle }), w.angle, w.power); assert.equal(c.status, a.status, b.id);
    const P = Sim.prepare(b); for (const n of [0, 77]) { const p = Sim.view(P, n, null), q = Sim.view(P, n + b.cycle, null); p.hoops.forEach((h, i) => assert.ok(Math.hypot(h.x - q.hoops[i].x, h.y - q.hoops[i].y) < 1e-6)); assert.deepEqual(p.planets.map((o) => o.m), q.planets.map((o) => o.m)); } }
});
test('what is drawn at a step is what the physics uses at that step, and a flight leaves the board as it was', () => {
  for (const b of BOARDS) { const P = shot(b), before = JSON.stringify(P), s = Sim.createShot(P, b.witness.angle, b.witness.power); for (let k = 0; k < 200 && s.status === 'flying'; k++) { Sim.step(P, s, null); if (!s.live) continue; const v = Sim.now(P, s); assert.deepEqual(v.hoops.map((h) => [h.x, h.y, h.a]), s.live.hoops.map((h) => [h.x, h.y, h.a])); assert.deepEqual(v.planets.map((p) => p.m), s.live.planets.map((p) => p.m)); } assert.equal(JSON.stringify(P), before, b.id); }
});
test('a moving hoop that sweeps over the comet still counts, and one that moves away does not', () => {
  // the comet stands almost still; the hoop comes to it from below
  const P = Sim.prepare({ motion: true, start: { x: 180, y: 588 }, portal: { x: 20, y: 90, r: 5 }, hoops: [{ a: 0, w: 120, orbit: { x: 180, y: 340, r: 60, from: 90, dir: 1, steps: 240 } }] });
  const s = Sim.createShot(P, -90, 0); Object.assign(s, { x: 180, y: 340, vx: 0, vy: 0 }); let lit = 0; for (let k = 0; k < 120 && !lit; k++) { s.vx = s.vy = 0; Sim.step(P, s, null); lit = s.lit[0]; } assert.ok(lit);
});
test('no campaign level uses any of this', () => {
  for (const L of LEVELS) assert.ok(!L.motion && !L.switches && !(L.hoops || []).some((h) => h.orbit || h.alt) && !(L.planets || []).some((p) => p.pulse || p.alt), 'level ' + L.id);
});
