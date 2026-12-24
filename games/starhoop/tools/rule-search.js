/* Searches for a layout in which a level's rule really matters. Starting from the level as it
   is, it moves the hoops and the beacon a little (seeded random), and keeps a candidate when:
   - with the rule, the level is solvable with an aim window close to the level's target
   - without the rule (arrows or numbers removed), clearly more aims win: the rule removes at
     least `bite` of the free wins, so the obvious route is wrong and the player has to think
   Prints the best candidate as JSON. Run: node tools/rule-search.js <level> [tries] [bite] */
'use strict';
const LEVELS = require('../js/levels.js');
const { analyze } = require('./analyze.js');
const id = +process.argv[2], TRIES = +(process.argv[3] || 300), BITE = +(process.argv[4] || 0.3);
const base = LEVELS[id - 1];
const coarse = { aStep: 0.5, powers: 24 };
let seed = 12345 + id; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const free = (l) => { const c = JSON.parse(JSON.stringify(l)); c.hoops.forEach((h) => { delete h.dir; delete h.order; }); return c; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function score(l) {
  const withRule = analyze(l, coarse);
  if (withRule.window <= 0) return null;
  const without = analyze(free(l), coarse);
  const bite = 1 - withRule.winShare / Math.max(1e-9, without.winShare);
  return { window: withRule.window, share: withRule.winShare, bite };
}
const target = base.target;
let best = null;
const b0 = score(base);
console.error(`L${id} now: window ${b0.window}, bite ${(b0.bite * 100).toFixed(0)}%, target ${target}`);
for (let k = 0; k < TRIES; k++) {
  const l = JSON.parse(JSON.stringify(best ? best.level : base));
  const amp = best ? 0.5 : 1;
  l.hoops.forEach((h) => {
    if (r() < 0.7) { h.x = +clamp(h.x + (r() - 0.5) * 60 * amp, 30, 330).toFixed(1); h.y = +clamp(h.y + (r() - 0.5) * 60 * amp, 90, 540).toFixed(1); }
    if (r() < 0.6) h.a = +(h.a + (r() - 0.5) * 70 * amp).toFixed(1);
  });
  if (r() < 0.5) { l.portal.x = +clamp(l.portal.x + (r() - 0.5) * 80 * amp, 30, 330).toFixed(1); l.portal.y = +clamp(l.portal.y + (r() - 0.5) * 80 * amp, 80, 560).toFixed(1); }
  const s = score(l);
  if (!s || s.bite < BITE || s.window < 0.7 * target) continue;
  const fit = s.bite - Math.abs(s.window - target) / target;
  if (!best || fit > best.fit) { best = { level: l, fit, s }; console.error(`try ${k}: window ${s.window}, share ${(s.share * 100).toFixed(2)}%, bite ${(s.bite * 100).toFixed(0)}%`); }
}
if (best) { const full = analyze(best.level); best.level.witness = full.witness; console.log(JSON.stringify({ window: full.window, bite: best.s.bite, level: best.level })); }
else console.log('null');
