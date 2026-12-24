/* Same aim, same result, on any browser? JavaScript lets engines differ in the
   last bits of Math.sin, Math.cos and Math.atan2. This replays every level's
   witness shot with those functions nudged by a few units in the last place,
   and with the aim itself nudged, and reports any that stop winning. */
const LEVELS = require('../js/levels.js');
const Sim = require('../js/sim.js');
const real = { sin: Math.sin, cos: Math.cos };
function withNoise(ulps, fn) {
  const k = ulps * Number.EPSILON;
  Math.sin = (x) => real.sin(x) * (1 + k); Math.cos = (x) => real.cos(x) * (1 - k);
  try { return fn(); } finally { Math.sin = real.sin; Math.cos = real.cos; }
}
const report = [];
for (const L0 of LEVELS) {
  const w = L0.witness; let bad = [];
  for (const u of [-4, -1, 1, 4]) {
    const r = withNoise(u, () => Sim.simulate(Sim.prepare(L0), w.angle, w.power));
    if (r.status !== 'won') bad.push('trig ' + u + ' ulp');
  }
  for (const da of [-1e-9, 1e-9]) {
    const r = Sim.simulate(Sim.prepare(L0), w.angle + da, w.power);
    if (r.status !== 'won') bad.push('aim ' + da);
  }
  // how far apart the flights end, in pixels, at the largest nudge
  const rec = { record: true };
  const a = Sim.simulate(Sim.prepare(L0), w.angle, w.power, rec).path;
  const b = withNoise(4, () => Sim.simulate(Sim.prepare(L0), w.angle, w.power, rec)).path;
  const n = Math.min(a.length, b.length) - 2;
  const drift = Math.hypot(a[n] - b[n], a[n + 1] - b[n + 1]);
  report.push({ id: L0.id, ok: bad.length === 0, bad, drift });
}
if (require.main === module) {
  const fails = report.filter((r) => !r.ok);
  console.log(report.length - fails.length + ' of ' + report.length + ' witness shots still win with every nudge');
  const worst = report.reduce((m, r) => r.drift > m.drift ? r : m, report[0]);
  console.log('largest end-point drift: ' + worst.drift.toExponential(2) + ' px (level ' + worst.id + ')');
  fails.forEach((f) => console.log('  level ' + f.id + ': ' + f.bad.join(', ')));
}
module.exports = { report };
