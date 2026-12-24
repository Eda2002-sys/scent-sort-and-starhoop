/* Retunes one level toward a planned clear rate and aim window, keeping its idea.
   It changes hoop widths and the beacon first and moves pieces only a little (`move`, in px and
   degrees). A candidate counts only when the taught shot also wins with a small aim or pull error.
   Clear rate is the mean of the two simulated players (tools/player.js), not real people.
   node tools/retune.js <level> <clear %> <window from> <window to> [move] [seconds] [seed]
   Prints the best candidate as JSON on the last line. */
'use strict';
const Sim = require('../js/sim.js');
const LEVELS = require(process.env.LEVELS || '../js/levels.js');
const { analyze } = require('./analyze.js');
const { play } = require('./player.js');
const [id, clear, w0, w1, move = 0, secs = 50, seed0 = 1] = process.argv.slice(2).map(Number);
const base = LEVELS[id - 1], want = clear / 100;
let seed = 9973 * id + seed0; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), n1 = (v) => +v.toFixed(1);
const rate = (l, runs) => (play(l, 'casual', runs).clear + play(l, 'good', runs).clear) / 2;
const outside = (w) => w < w0 ? w0 - w : w > w1 ? w - w1 : 0;

function vary(from, amp) {
  const l = JSON.parse(JSON.stringify(from));
  const all = 1 + (r() - 0.5) * 0.5 * amp;
  l.hoops.forEach((h) => {
    h.w = Math.round(clamp(h.w * all * (1 + (r() - 0.5) * 0.3 * amp), 52, 154));
    if (move) { h.x = n1(clamp(h.x + (r() - 0.5) * 2 * move * amp, 30, 330)); h.y = n1(clamp(h.y + (r() - 0.5) * 2 * move * amp, 90, 540)); h.a = n1(h.a + (r() - 0.5) * 2 * move * amp); }
  });
  l.portal.r = Math.round(clamp(l.portal.r * (1 + (r() - 0.5) * 0.4 * amp), 24, 54));
  if (move) { l.portal.x = n1(clamp(l.portal.x + (r() - 0.5) * 2 * move * amp, 30, 330)); l.portal.y = n1(clamp(l.portal.y + (r() - 0.5) * 2 * move * amp, 80, 560)); }
  return l;
}
const holds = (l, w) => [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.01], [0, -0.01]].every(([a, p]) => Sim.simulate(Sim.prepare(l), w.angle + a, clamp(w.power + p, 0, 1)).status === 'won');
// stardust keeps its place along the flight: each speck goes to the nearest point of the taught flight
function dustOnPath(l) {
  const p = Sim.simulate(l, l.witness.angle, l.witness.power, { record: true }).path;
  for (const d of l.dust || []) { let best = 1e9, at = null; for (let i = 0; i < p.length; i += 2) { const q = Math.hypot(p[i] - d.x, p[i + 1] - d.y); if (q < best) { best = q; at = [p[i], p[i + 1]]; } } if (best > 4) { d.x = n1(at[0]); d.y = n1(at[1]); } }
}
function judge(l, runs) {
  const a = analyze(l, { aStep: 0.5 });
  if (!a.witness || a.window < 0.75) return null;
  if (!holds(l, a.witness)) return null;
  l.witness = a.witness;
  const off = outside(a.window);
  if (off > 3) return { fit: -10 - off };
  const c = rate(l, runs);
  return { fit: -Math.abs(c - want) * 10 - off, clear: c, window: a.window };
}
const end = Date.now() + secs * 1000; let best = null, tries = 0;
{ const l = JSON.parse(JSON.stringify(base)); const j = judge(l, 80); if (j) best = { l, ...j }; }
while (Date.now() < end) {
  tries++;
  const l = vary(best ? best.l : base, best && best.fit > -1.5 ? 0.35 : 1), j = judge(l, 60);
  if (!j || (best && j.fit <= best.fit)) continue;
  const c = j.clear == null ? null : judge(l, 200); // a second, larger look before it replaces the best one
  if (c && (!best || c.fit > best.fit)) best = { l, ...c };
}
const full = analyze(best.l); best.l.witness = full.witness; dustOnPath(best.l);
console.error(`L${id}: clear ${Math.round(rate(best.l, 300) * 100)}% (wanted ${clear}%), window ${full.window} (wanted ${w0} to ${w1}), ${tries} tries`);
console.log(JSON.stringify(best.l));
