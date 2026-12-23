/* A rough new-player model for the first levels (HYPOTHESIS, used to find spikes, not to
   predict real numbers). Shot 1 aims straight at the first hoop (or the beacon) at medium
   power with hand noise. Each miss closes half the gap to a winning shot, the way the ghost
   lines and the preview help, plus noise. Prints mean tries to the first win and the share
   of players who win within the three comets of one attempt.
   Usage: node tools/firstsession.js [lastLevel]  */
'use strict';
const Sim = require('../js/sim.js');
const LEVELS = require('../js/levels.js');

function rngFrom(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// the game shows the start of a winning path after the second miss on levels 1 to 12 that are not Hard
const HINT_UNTIL = 12;
function player(level, r, hint) {
  const L = Sim.prepare(level);
  const tgt = L.hoops.length ? L.hoops[0] : L.portal;
  let a = Math.atan2(tgt.y - L.start.y, tgt.x - L.start.x) * 180 / Math.PI + gauss(r) * 4;
  let p = Math.min(1, Math.max(0, 0.5 + gauss(r) * 0.07));
  const w = level.witness;
  for (let n = 1; n <= 12; n++) {
    if (Sim.simulate(L, a, p).status === 'won') return n;
    if (hint && n >= 2) { a = w.angle + gauss(r) * 1.5; p = Math.min(1, Math.max(0, w.power + gauss(r) * 0.03)); continue; }
    a = a + (w.angle - a) * 0.5 + gauss(r) * 2.5;
    p = Math.min(1, Math.max(0, p + (w.power - p) * 0.5 + gauss(r) * 0.04));
  }
  return 13;
}

function measure(level, runs, noHint) {
  const r = rngFrom(level.id * 7919);
  const hint = !noHint && level.id <= HINT_UNTIL && !level.hard;
  let sum = 0, in3 = 0;
  for (let i = 0; i < runs; i++) { const n = player(level, r, hint); sum += n; if (n <= 3) in3++; }
  return { tries: sum / runs, in3: in3 / runs };
}

if (require.main === module) {
  const last = +process.argv[2] || 14;
  for (const lv of LEVELS.slice(0, last)) {
    const m0 = measure(lv, 500, true), m = measure(lv, 500);
    console.log(String(lv.id).padStart(2), (lv.name + '              ').slice(0, 16), (lv.hard || '').padEnd(5),
      'no hint: tries', m0.tries.toFixed(2), 'win in 3', (m0.in3 * 100).toFixed(0).padStart(3) + '%', ' | with hint: tries', m.tries.toFixed(2), 'win in 3', (m.in3 * 100).toFixed(0).padStart(3) + '%');
  }
}
module.exports = { measure, HINT_UNTIL };
