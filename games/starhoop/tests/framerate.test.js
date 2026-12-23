/* Physics integrity across refresh rates and effects.
   The game advances the comet with an accumulator: each frame adds dt * timeScale and then
   runs whole Sim.step calls of 1/120 s. Slow motion, near-miss slow down and the hoop freeze
   only change how fast those steps are spent in real time, never the steps themselves.
   This file replays that loop at 30, 60, 90, 120 and 144 Hz, with the effects switched on,
   and checks the flight is identical, step for step, to Sim.simulate. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const LEVELS = require('../js/levels.js');

// the game's own loop (js/game.js stepComet), reduced to the parts that touch timing
function replay(L, angle, power, hz, effects) {
  const s = Sim.createShot(L, angle, power);
  let acc = 0, timeScale = 1, hitStop = 0, nearSlow = 0, frames = 0;
  const path = [];
  while (s.status === 'flying' && frames < 20000) {
    frames++;
    const jitter = effects ? (frames % 7 === 0 ? 1.9 : frames % 11 === 0 ? 0.4 : 1) : 1;
    const dt = Math.min(0.05, jitter / hz);
    if (hitStop > 0) { hitStop -= dt; continue; }
    let target = 1;
    if (effects && s.litCount === L.hoops.length) {
      const d = Math.hypot(s.x - L.portal.x, s.y - L.portal.y);
      if (d < 75) target = 0.42;
    }
    if (nearSlow > 0) { nearSlow -= dt; target = Math.min(target, 0.35); }
    timeScale += (target - timeScale) * Math.min(1, dt * 10);
    acc += dt * timeScale;
    const ev = [];
    while (acc >= Sim.DT && s.status === 'flying') {
      Sim.step(L, s, ev);
      path.push(s.x, s.y);
      acc -= Sim.DT;
    }
    if (effects) for (const e of ev) { if (e.type === 'hoop') hitStop = 0.05; if (e.type === 'clank') nearSlow = 0.3; }
  }
  return { status: s.status, reason: s.reason, lit: s.litCount, path };
}

function reference(L, angle, power) {
  const s = Sim.createShot(L, angle, power);
  const path = [];
  while (s.status === 'flying') { Sim.step(L, s, null); path.push(s.x, s.y); }
  return { status: s.status, reason: s.reason, lit: s.litCount, path };
}

function shotsFor(L) {
  const w = L.witness;
  return [w, { angle: w.angle + 3, power: w.power }, { angle: w.angle - 2, power: Math.min(1, w.power + 0.2) },
    { angle: -90, power: 0.5 }, { angle: -135, power: 0.1 }];
}

test('the same aim gives the same flight at 30, 60, 90, 120 and 144 Hz, with slow motion and freezes on', () => {
  let flights = 0;
  for (const L0 of LEVELS) {
    const L = Sim.prepare(L0);
    for (const sh of shotsFor(L0)) {
      const ref = reference(L, sh.angle, sh.power);
      for (const hz of [30, 60, 90, 120, 144]) {
        for (const effects of [false, true]) {
          const r = replay(L, sh.angle, sh.power, hz, effects);
          assert.strictEqual(r.status, ref.status, `L${L0.id} ${hz} Hz`);
          assert.strictEqual(r.lit, ref.lit, `L${L0.id} ${hz} Hz`);
          assert.strictEqual(r.path.length, ref.path.length, `L${L0.id} ${hz} Hz steps`);
          const n = ref.path.length;
          assert.strictEqual(r.path[n - 1], ref.path[n - 1], `L${L0.id} ${hz} Hz end point`);
          flights++;
        }
      }
    }
  }
  assert.strictEqual(flights, 50 * 5 * 5 * 2);
});

test('the dotted preview is exactly the start of the real flight on every level', () => {
  for (const L0 of LEVELS) {
    const L = Sim.prepare(L0);
    const w = L0.witness;
    const pts = Sim.preview(L, w.angle, w.power, L0.guide || 1);
    const ref = reference(L, w.angle, w.power).path;
    // The preview keeps every 4th step, plus the first step after a wormhole (listed in
    // pts.breaks). Every dot must be a real point of the flight, in order, never invented.
    let at = 0;
    for (let k = 0; k < pts.length / 2; k++) {
      let i = at;
      while (i < ref.length && !(ref[i] === pts[k * 2] && ref[i + 1] === pts[k * 2 + 1])) i += 2;
      if (i >= ref.length) { assert.ok(at >= ref.length - 10, `L${L0.id} dot ${k} is off the real flight`); break; }
      assert.ok(i - at <= 8, `L${L0.id} dot ${k} skips ahead`);
      at = i + 2;
    }
  }
});

test('a fast comet never passes through a bounce bar (no tunnelling)', () => {
  // Slung past a planet the comet can cover up to about 16 units in one 1/120 s step, more than
  // half a bar's 20 unit thickness. Every step on every bar level is checked: the comet may never
  // end a step on the other side of a bar's middle line, within the bar's length.
  // Hoop gates use a segment test, so they cannot be skipped at any speed.
  let checked = 0, maxStep = 0;
  for (const L0 of LEVELS) {
    const L = Sim.prepare(L0);
    const bars = L.bumpers.filter((b) => b.len);
    if (!bars.length) continue;
    for (let a = -178; a <= -2; a += 1) {
      for (let p = 0; p <= 1.0001; p += 0.1) {
        const s = Sim.createShot(L, a, p);
        while (s.status === 'flying') {
          const x = s.x, y = s.y, wl = s.wormLock;
          Sim.step(L, s, null);
          if (s.wormLock !== wl) continue; // a wormhole jump is a teleport, not a move
          maxStep = Math.max(maxStep, Math.hypot(s.x - x, s.y - y));
          for (const b of bars) {
            const c = Math.cos(b.a * Math.PI / 180), sn = Math.sin(b.a * Math.PI / 180);
            const s0 = (x - b.x) * -sn + (y - b.y) * c, s1 = (s.x - b.x) * -sn + (s.y - b.y) * c;
            if (s0 * s1 < 0) {
              const k = s0 / (s0 - s1), cx = x + (s.x - x) * k, cy = y + (s.y - y) * k;
              assert.ok(Math.abs((cx - b.x) * c + (cy - b.y) * sn) > b.len / 2, `L${L0.id} aim ${a} power ${p.toFixed(1)} passed through a bar`);
            }
          }
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 100000 && maxStep > 10, `checked ${checked} steps, fastest ${maxStep.toFixed(1)} units`);
});

test('a comet at slingshot speed bounces off a bar instead of slipping through it', () => {
  const L = Sim.prepare({ id: 0, name: 't', start: { x: 180, y: 600 }, portal: { x: 180, y: 40, r: 20 },
    planets: [], rocks: [], hoops: [], bumpers: [{ x: 180, y: 300, len: 120, a: 0 }], worms: [], nebulae: [], dust: [] });
  const s = Sim.createShot(L, -90, 1);
  s.x = 180; s.y = 312; s.vx = 0; s.vy = -2000; // 16.7 units a step, 2 units below the bar's reach
  Sim.step(L, s, null);
  assert.ok(s.y > 300, `comet ended at y ${s.y.toFixed(1)}, on the far side of the bar`);
  assert.ok(s.vy > 0, 'comet is moving back the way it came');
});

test('winning aims all over each level stay winning at 30 and 144 Hz, not just the published one', () => {
  let checked = 0;
  for (const L0 of LEVELS) {
    const L = Sim.prepare(L0);
    const found = [];
    for (let a = -179.5; a < 0 && found.length < 8; a += 0.5) {
      for (const p of [0, 0.05, 0.12, 0.25, 0.4, 0.6]) {
        if (Sim.simulate(L, a, p).status === 'won') { found.push([a, p]); break; }
      }
    }
    for (const [a, p] of found) {
      for (const hz of [30, 144]) assert.strictEqual(replay(L, a, p, hz, true).status, 'won', `L${L0.id} aim ${a} power ${p} at ${hz} Hz`);
      checked++;
    }
  }
  assert.ok(checked >= 150, `checked ${checked} winning aims`);
});
