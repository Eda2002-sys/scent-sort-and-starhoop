/* Finds rules and objects that never matter: a one-way arrow or a hoop number whose removal
   leaves the set of winning aims unchanged, and a rock no aim ever touches. Each one is
   something the player must read that never changes an outcome.
   Grid: 0.5 degree by 24 pull steps. Run: node tools/dead-rules.js */
'use strict';
const LEVELS = require('../js/levels.js');
const Sim = require('../js/sim.js');
function grid(level, rockHits) {
  const L = Sim.prepare(level); const out = [];
  for (let ti = 0; ti < 24; ti++) { const p = (ti / 23) ** 2; for (let a = -180; a <= 0; a += 0.5) {
    const r = Sim.simulate(L, a, p, rockHits ? { events: true } : null);
    out.push(r.status === 'won' ? 1 : 0);
    if (rockHits && r.reason === 'rock') { const e = r.events.find((x) => x.type === 'crash'); rockHits[e.i] = (rockHits[e.i] || 0) + 1; }
  } }
  return out.join('');
}
for (const L0 of LEVELS) {
  const hits = {}; const base = grid(L0, hits); const notes = [];
  L0.hoops.forEach((h, i) => {
    if (h.dir) { const l = JSON.parse(JSON.stringify(L0)); delete l.hoops[i].dir; if (grid(l) === base) notes.push(`hoop ${i + 1} arrow never matters`); }
  });
  if (L0.hoops.some((h) => h.order)) { const l = JSON.parse(JSON.stringify(L0)); l.hoops.forEach((h) => delete h.order); if (grid(l) === base) notes.push('hoop numbers never matter'); }
  (L0.rocks || []).forEach((r, i) => { if (!hits[i]) notes.push(`rock ${i + 1} is never hit`); });
  if (notes.length) console.log(`L${L0.id} ${L0.name}${L0.hard ? ' (' + L0.hard + ')' : ''}: ${notes.join('; ')}`);
}
