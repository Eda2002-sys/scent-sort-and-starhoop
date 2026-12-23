/* Measures a level: tries every aim on a grid and reports the share that wins.
   Used by tools/solve.js (writes docs/difficulty.json) and by the tests. */
'use strict';
const Sim = require('../js/sim.js');

const DEFAULT = { aStep: 0.25, powers: 36 };

function analyze(level, opts) {
  const o = Object.assign({}, DEFAULT, opts);
  const L = Sim.prepare(level);
  const aMin = (L.aim && L.aim[0] != null) ? L.aim[0] : -180;
  const aMax = (L.aim && L.aim[1] != null) ? L.aim[1] : 0;
  const nA = Math.round((aMax - aMin) / o.aStep) + 1;
  let wins = 0, total = 0;
  let best = { run: 0, angle: null, power: null };
  const fails = { planet: 0, hole: 0, rock: 0, out: 0, drift: 0 };
  let partial = 0; // lost with at least one hoop lit
  const winPowers = new Set();
  for (let pi = 0; pi < o.powers; pi++) {
    const power = pi / (o.powers - 1);
    let run = 0, runStart = 0;
    for (let ai = 0; ai < nA; ai++) {
      const angle = aMin + ai * o.aStep;
      const r = Sim.simulate(L, angle, power);
      total++;
      if (r.status === 'won') {
        wins++; winPowers.add(pi);
        if (run === 0) runStart = ai;
        run++;
        if (run > best.run) best = { run, angle: aMin + (runStart + (run - 1) / 2) * o.aStep, power };
      } else {
        run = 0;
        fails[r.reason] = (fails[r.reason] || 0) + 1;
        if (r.lit > 0) partial++;
      }
    }
  }
  return {
    winShare: wins / total,
    wins, total,
    window: best.run * o.aStep,   // widest run of winning angles, in degrees
    witness: best.angle == null ? null : { angle: +best.angle.toFixed(3), power: +best.power.toFixed(4) },
    powerBands: winPowers.size,
    fails, partialShare: partial / total
  };
}

module.exports = { analyze };
