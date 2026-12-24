// Quick look at how difficulty grows with colors and empty tubes.
// Usage: node tools/curve.mjs
import { deal, measure } from '../src/generator.js';

const recipes = [
  [2, 1], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [12, 2], [8, 1], [10, 3],
];
for (const [colors, empties] of recipes) {
  const scores = [];
  let unsolved = 0;
  for (let s = 1; s <= 12; s++) {
    const m = measure(deal({ colors, empties, seed: s * 31 }));
    if (!m.solvable) unsolved++;
    else scores.push(m);
  }
  const avg = (k) => (scores.reduce((a, m) => a + m[k], 0) / Math.max(1, scores.length)).toFixed(2);
  console.log(
    `colors ${String(colors).padStart(2)} empties ${empties}: moves ${avg('solutionMoves')} stuck ${avg('stuckRate')} score ${avg('score')} unsolved ${unsolved}/12`,
  );
}
