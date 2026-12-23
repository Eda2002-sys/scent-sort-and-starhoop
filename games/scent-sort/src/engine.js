// Core sort rules, independent of art and story.
// A tube is an array of layers, bottom first. A layer is a color id (small int).
//
// Rules object (optional everywhere):
//   capacity  layers per bottle (default 4)
//   seals     per bottle: a color id or null. A sealed bottle cannot be poured into
//             or out of until a bottle of that color is finished somewhere.
//   recipe    { at, notes }: the crystal recipe flacon (a perfume's note pyramid).
//             Bottle `at` starts empty and must be filled with exactly `notes`,
//             bottom (base note) first, one layer per pour. A note goes in only
//             when it is the next one the recipe asks for, and nothing comes out.
//             Each recipe note has one extra layer in the deal, so its own color
//             still fills a whole bottle.
// rules.hidden stores the count of unrevealed bottom layers for each bottle.

export const DEFAULT_CAPACITY = 4;

export function rulesOf(r) {
  if (typeof r === 'number') return { capacity: r, seals: null, recipe: null };
  return { capacity: r?.capacity ?? DEFAULT_CAPACITY, seals: r?.seals ?? null, recipe: r?.recipe ?? null };
}

export const isRecipe = (rules, i) => !!rules?.recipe && rules.recipe.at === i;

// The recipe flacon is complete when it holds every note in order.
export function recipeDone(tubes, rules) {
  const r = rules?.recipe;
  if (!r) return true;
  const t = tubes[r.at];
  return t.length === r.notes.length && t.every((c, k) => c === r.notes[k]);
}

export function cloneTubes(tubes) {
  return tubes.map((t) => t.slice());
}

export function topRun(tube, hidden = 0) {
  if (tube.length <= hidden) return { color: null, count: 0 };
  const color = tube[tube.length - 1];
  let count = 1;
  for (let i = tube.length - 2; i >= hidden && tube[i] === color; i--) count++;
  return { color, count };
}

export function isSolvedTube(tube, capacity = DEFAULT_CAPACITY, hidden = 0) {
  return hidden === 0 && tube.length === capacity && tube.every((c) => c === tube[0]);
}

export function finishedColors(tubes, capacity = DEFAULT_CAPACITY, rules = null) {
  const done = new Set();
  tubes.forEach((t, i) => {
    if (!isRecipe(rules, i) && isSolvedTube(t, capacity, rules?.hidden?.[i] || 0)) done.add(t[0]);
  });
  return done;
}

export function isSealed(tubes, i, rules) {
  const { capacity, seals } = rulesOf(rules);
  if (!seals || seals[i] == null) return false;
  return !finishedColors(tubes, capacity, rules).has(seals[i]);
}

// How many layers would move from tube a to tube b (0 means the pour is not legal).
// Legal moves use only exposed layers; equivalent-state pruning is solver-only.
export function pourAmount(tubes, a, b, rules, opts = {}) {
  const { capacity } = rulesOf(rules);
  if (a === b) return 0;
  const from = tubes[a];
  const to = tubes[b];
  if (!from || !to) return 0;
  if (from.length === 0 || to.length >= capacity) return 0;
  if (isSealed(tubes, a, rules) || isSealed(tubes, b, rules)) return 0;
  const { color, count } = topRun(from, rules?.hidden?.[a] || 0);
  if (!count) return 0;
  const { recipe } = rulesOf(rules);
  if (recipe) {
    if (a === recipe.at) return 0; // a note, once in, stays
    if (b === recipe.at) return to.length < recipe.notes.length && recipe.notes[to.length] === color ? 1 : 0;
  }
  if (isSolvedTube(from, capacity, rules?.hidden?.[a] || 0)) return 0;
  if (to.length > 0 && (to.length <= (rules?.hidden?.[b] || 0) || to[to.length - 1] !== color)) return 0;
  return Math.min(count, capacity - to.length);
}

export function pour(tubes, a, b, rules, opts = {}) {
  const n = pourAmount(tubes, a, b, rules, opts);
  if (n === 0) return null;
  const next = cloneTubes(tubes);
  const moved = next[a].splice(next[a].length - n, n);
  next[b].push(...moved);
  const hidden = next.map((t, i) => Math.min(rules?.hidden?.[i] || 0, Math.max(0, t.length - 1)));
  return { tubes: next, hidden, moved: n, color: moved[0] };
}

export function isWon(tubes, rules) {
  const { capacity } = rulesOf(rules);
  return recipeDone(tubes, rules) && tubes.every((t, i) => isRecipe(rules, i) || t.length === 0 || isSolvedTube(t, capacity, rules?.hidden?.[i] || 0));
}

export function legalMoves(tubes, rules) {
  const moves = [];
  // The seals depend only on this position, not on each potential move.
  const blocked = rules?.seals ? tubes.map((_,i) => isSealed(tubes,i,rules)) : null;
  const openRules = blocked ? { ...rules, seals:null } : rules;
  for (let a = 0; a < tubes.length; a++) {
    if (blocked?.[a] || !tubes[a].length) continue;
    for (let b = 0; b < tubes.length; b++) {
      if (!blocked?.[b] && pourAmount(tubes, a, b, openRules) > 0) moves.push([a, b]);
    }
  }
  return moves;
}

// Order-free key: two boards that differ only by tube order are the same puzzle.
// A sealed bottle keeps its seal in the key, since the seal belongs to the bottle.
export function stateKey(tubes, rules) {
  const { seals, recipe } = rulesOf(rules);
  return tubes
    .map((t, i) => (recipe && recipe.at === i ? 'r:' : '') + (seals && seals[i] != null ? `s${seals[i]}:` : '') + (rules?.hidden?.[i] || 0) + ':' + t.join(','))
    .sort()
    .join('|');
}
