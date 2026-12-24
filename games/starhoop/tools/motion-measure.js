/* How much a solved moving board forgives, measured around its solution. Every number is a whole
   unbroken run of wins: degrees of aim, seconds of launch moment, share of the pull. */
'use strict';
const Sim = require('../js/sim.js');
const flies = (P, a, p, c) => { P.clock = c; return Sim.simulate(P, a, p).status === 'won'; };
function run(ok, step, max) { let lo = 0, hi = 0; while (hi < max && ok(hi + step)) hi += step; while (lo > -max && ok(lo - step)) lo -= step; return [lo, hi]; }
function forgives(board, w) {
  const P = Sim.prepare(board); w = w || board.witness; if (!flies(P, w.angle, w.power, w.clock)) return null;
  const a = run((d) => flies(P, w.angle + d, w.power, w.clock), .25, 30), t = board.switches && !board.cycle ? [0, 0] : run((d) => flies(P, w.angle, w.power, w.clock + d), 3, board.cycle || 0), p = run((d) => w.power + d >= 0 && w.power + d <= 1 && flies(P, w.angle, w.power + d, w.clock), .01, 1);
  return { aim: a[1] - a[0], time: (t[1] - t[0]) * Sim.DT, pull: p[1] - p[0], mid: { angle: w.angle + (a[0] + a[1]) / 2, power: w.power + (p[0] + p[1]) / 2, clock: w.clock + (t[0] + t[1]) / 2 } };
}
/* Moves the solution to the middle of what works, so the measured room is on both sides. */
function centred(board, w) {
  const P = Sim.prepare(board); let best = w, f = forgives(board, w); if (!f) return null;
  for (let k = 0; k < 4; k++) for (const key of ['angle', 'clock', 'power']) { const q = Object.assign({}, best, { [key]: key === 'clock' ? Math.round(f.mid.clock) : +f.mid[key].toFixed(key === 'angle' ? 2 : 3) }); if (!flies(P, q.angle, q.power, q.clock)) continue; const g = forgives(board, q); if (g) { best = q; f = g; } }
  const c = board.cycle ? ((best.clock % board.cycle) + board.cycle) % board.cycle : 0; return { w: { angle: best.angle, power: best.power, clock: c }, f };
}
/* Does the mechanic matter? Share of launch moments at which the solution's own aim still wins, and whether it wins with the mechanic held still. */
function matters(board) {
  const w = board.witness, P = Sim.prepare(board), out = { moments: 1, still: false };
  if (board.cycle) { let n = 0; for (let k = 0; k < 40; k++) n += flies(P, w.angle, w.power, Math.round(board.cycle * k / 40)); out.moments = n / 40; }
  // still: some star is not needed, the same shot wins without it
  if (board.switches) out.still = board.switches.some((_, i) => flies(Sim.prepare(Object.assign({}, board, { switches: board.switches.map((s, k) => k === i ? Object.assign({}, s, { x: -500 }) : s) })), w.angle, w.power, w.clock));
  return out;
}
module.exports = { flies, forgives, centred, matters };
