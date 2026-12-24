// Builds level candidates and measures them, so each of the 50 levels is picked to
// hit a planned spot on the difficulty curve instead of being taken at random.
import { rng, solve, stuckRate } from './solver.js';
import { isSolvedTube, DEFAULT_CAPACITY } from './engine.js';

// Deal colors into full bottles, then add empty bottles.
// With a recipe, `capacity` of the colors are the perfume's notes: each gets one
// extra layer (one more filled bottle in all) and an empty crystal flacon is added.
// recipe can also be the notes themselves, base first, with a note asked for twice:
// every ask adds one layer of its color (recipes.js).
export function deal({ colors, empties, capacity = DEFAULT_CAPACITY, seed, recipe = false }) {
  const rand = rng(seed);
  const pool = [];
  for (let c = 0; c < colors; c++) for (let i = 0; i < capacity; i++) pool.push(c);
  let notes = null;
  if (Array.isArray(recipe)) {
    notes = recipe.slice();
    pool.push(...notes);
  } else if (recipe) {
    const ids = [...Array(colors).keys()];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    notes = ids.slice(0, capacity);
    pool.push(...notes);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const tubes = [];
  const filled = Math.ceil(pool.length / capacity);
  for (let t = 0; t < filled; t++) tubes.push(pool.slice(t * capacity, (t + 1) * capacity));
  for (let e = 0; e < empties; e++) tubes.push([]);
  // The crystal flacon stands in the middle of the board, where the eye goes first.
  let at = null;
  if (recipe) {
    at = Math.floor(tubes.length / 2);
    tubes.splice(at, 0, []);
  }
  return { tubes, rand, recipe: recipe ? { at, notes } : null };
}

// Reject deals that read as lazy: a finished bottle at the start, or three of a kind
// stacked, which hands the player a free move.
export function looksDealt(tubes, capacity) {
  for (const t of tubes) {
    if (t.length === 0) continue;
    if (isSolvedTube(t, capacity)) return false;
    let run = 1;
    for (let i = 1; i < t.length; i++) {
      run = t[i] === t[i - 1] ? run + 1 : 1;
      if (run >= 3) return false;
    }
  }
  return true;
}

// Seals go on filled bottles; each seal names a color that is not inside that bottle,
// so the player must finish that color elsewhere first.
export function placeSeals(tubes, count, rand) {
  if (!count) return null;
  const seals = tubes.map(() => null);
  const filled = tubes.map((t, i) => i).filter((i) => tubes[i].length > 0);
  for (let k = 0; k < count && filled.length; k++) {
    const pick = filled.splice(Math.floor(rand() * filled.length), 1)[0];
    const inside = new Set(tubes[pick]);
    const options = [...new Set(tubes.flat())].filter((c) => !inside.has(c) && !seals.includes(c));
    if (!options.length) continue;
    seals[pick] = options[Math.floor(rand() * options.length)];
  }
  return seals;
}

export function measure(tubes, rules) {
  const s = solve(tubes, { rules });
  if (!s.solvable) return { solvable: false };
  const p = stuckRate(tubes, { rules, runs: 100 });
  return {
    solvable: true,
    solutionMoves: s.moves.length,
    explored: s.explored,
    stuckRate: p.stuckRate,
    // One number to sort by: longer solutions and more stuck casual runs are harder.
    score: s.moves.length + 40 * p.stuckRate,
  };
}

// Try seeds for a recipe and return the candidate closest to the target score.
export function pickLevel(recipe, target, { tries = 50, startSeed = 1 } = {}) {
  const capacity = recipe.capacity ?? DEFAULT_CAPACITY;
  let best = null;
  for (let i = 0; i < tries; i++) {
    const seed = startSeed + i * 7919;
    const { tubes, rand, recipe: rec } = deal({ ...recipe, capacity, seed });
    if (!looksDealt(tubes, capacity)) continue;
    const seals = placeSeals(tubes, recipe.seals || 0, rand);
    const rules = { capacity, seals, recipe: rec };
    const m = measure(tubes, rules);
    if (!m.solvable) continue;
    // Frosted layers make a board harder to read than the model can see.
    const felt = m.score + (recipe.hidden || 0) * recipe.colors * 0.8;
    const gap = Math.abs(felt - target);
    if (!best || gap < best.gap) best = { tubes, seals, recipe: rec, seed, gap, felt, ...m };
    if (gap < 1) break;
  }
  return best;
}
