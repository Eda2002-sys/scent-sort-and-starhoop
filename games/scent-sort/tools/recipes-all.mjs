// Builds every perfume the Atelier can make with every recipe (125 x 12) and proves each board.
//   node tools/recipes-all.mjs [part of] [parts]
import { INGREDIENTS } from '../src/atelier.js';
import { RECIPES, build, verify } from '../src/recipes.js';

const [part = 1, parts = 1] = process.argv.slice(2).map(Number);
const of = (l) => INGREDIENTS.filter((i) => i.layer === l).map((i) => i.id);
const stat = Object.fromEntries(RECIPES.map((r) => [r.id, { boards: 0, refused: 0, min: 99, max: 0, slowest: 0 }]));
let k = 0;
for (const top of of('top')) for (const heart of of('heart')) for (const base of of('base')) {
  if (k++ % parts !== part - 1) continue;
  for (const r of RECIPES) {
    const s = stat[r.id];
    const t = performance.now();
    const out = build({ top, heart, base, bottle: 'harbor', cap: 'crystal', label: 'arch', accent: 'none', name: 'x' }, r.id);
    s.slowest = Math.max(s.slowest, Math.round(performance.now() - t));
    if (!out.ok || !verify(out.level)) { s.refused++; console.log('REFUSED', top, heart, base, r.id, out.why); continue; }
    s.boards++;
    s.min = Math.min(s.min, out.level.stats.moves);
    s.max = Math.max(s.max, out.level.stats.moves);
  }
}
console.table(stat);
process.exit(Object.values(stat).some((s) => s.refused) ? 1 : 0);
