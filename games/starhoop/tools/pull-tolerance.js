/* Pull tolerance: how many of eleven pull strengths (0, 0.1 ... 1) can win a level with an
   aim window of at least 2 degrees. A level that wins at only one strength asks the
   player to hit an exact pull length on top of an exact angle. The old window measure
   (best angle window at the best strength) could not see this: the old level 6 had a
   9 degree window but only at half power. node tools/pull-tolerance.js prints the table. */
'use strict';
const Sim = require('../js/sim.js');
function tolerance(level, opts) {
  const o = Object.assign({ minWindow: 2, aStep: 0.25 }, opts);
  const L = Sim.prepare(level), out = [];
  for (let pi = 0; pi <= 10; pi++) {
    let best = 0, run = 0;
    for (let a = -180; a <= 0; a += o.aStep) {
      if (Sim.simulate(L, a, pi / 10).status === 'won') { run++; if (run > best) best = run; } else run = 0;
    }
    out.push(best * o.aStep);
  }
  return { windows: out, bands: out.filter((w) => w >= o.minWindow).length, softWins: out[0] >= o.minWindow || out[1] >= o.minWindow, strongWins: out[7] >= o.minWindow || out[8] >= o.minWindow };
}
module.exports = { tolerance };
if (require.main === module) {
  const LEVELS = require('../js/levels.js');
  for (const l of LEVELS) { const t = tolerance(l); console.log(String(l.id).padStart(2), (l.hard || '').padEnd(5), 'bands', String(t.bands).padStart(2), '|', t.windows.map((w) => w.toFixed(1)).join(' ')); }
}
