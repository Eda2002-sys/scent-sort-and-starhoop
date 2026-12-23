// What a player can know about frosted layers: the colors above the frost, and how
// many of each color are hidden in total (every color fills its flacons exactly).
// frostWorlds() samples arrangements of the hidden layers that agree with that and
// asks the solver whether each is solvable. A level whose believable arrangements
// are all solvable never makes a player's success depend on what is under the frost.
import { solve, rng } from '../src/solver.js';
import { isSolvedTube } from '../src/engine.js';

export function frostWorlds(lv, rules, samples = 30, limit = 120000, seed = 99) {
  const h = lv.hidden || 0;
  if (!h) return null;
  const cap = rules.capacity ?? 4;
  const slots = [];
  const pool = [];
  lv.tubes.forEach((t, i) => {
    const hid = t.length ? Math.min(h, t.length - 1) : 0;
    for (let k = 0; k < hid; k++) {
      slots.push([i, k]);
      pool.push(t[k]);
    }
  });
  const rand = rng(seed);
  let ok = 0;
  let unknown = 0;
  let bad = 0;
  let skipped = 0;
  for (let w = 0; w < samples; ) {
    const p = pool.slice();
    if (w > 0 || skipped) for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    const tubes = lv.tubes.map((t) => t.slice());
    slots.forEach(([i, k], n) => { tubes[i][k] = p[n]; });
    // An arrangement where a flacon starts already finished is not a real deal.
    if (tubes.some((t) => isSolvedTube(t, cap)) && skipped < 200) { skipped++; continue; }
    w++;
    const r = solve(tubes, { rules, limit });
    if (r.solvable) ok++;
    else if (r.exhausted) bad++;
    else unknown++;
  }
  return { samples, ok, unsolvable: bad, unknown, hiddenCells: slots.length };
}
