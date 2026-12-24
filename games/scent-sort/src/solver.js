// Solver and difficulty measures used to design and check levels.
import { legalMoves, pour, isWon, stateKey, rulesOf } from './engine.js';

// Number of color boundaries plus layers sitting above a different color: 0 when solved.
// The recipe flacon counts the notes it still needs instead.
function heuristic(tubes, rules) {
  let h = 0;
  const r = rules?.recipe;
  tubes.forEach((t, k) => {
    if (r && r.at === k) {
      h += r.notes.length - t.length;
      return;
    }
    for (let i = 1; i < t.length; i++) if (t[i] !== t[i - 1]) h++;
  });
  return h;
}

// Best-first search. Returns { solvable, moves, explored }.
// moves is a short (not always shortest) solution as [from, to] pairs.
export function solve(start, options) {
  return searchSteps(start, options, false).next().value;
}
export function* searchSteps(start, { rules = {}, limit = 200000 } = {}, sliced = true) {
  const seen = new Map();
  const startKey = stateKey(start, rules);
  seen.set(startKey, null);
  // Simple binary heap on f = g + 2h.
  const heap = [];
  const push = (node) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f <= heap[i].f) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].f < heap[m].f) m = l;
        if (r < heap.length && heap[r].f < heap[m].f) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  push({ tubes: start, hidden: start.map((t, i) => rules.hidden?.[i] || 0), g: 0, f: 2 * heuristic(start, rules), key: startKey });
  let explored = 0;
  while (heap.length > 0) {
    if (sliced && explored && explored % 16 === 0) yield;
    const node = pop();
    explored++;
    const nodeRules = { ...rules, hidden: node.hidden };
    if (isWon(node.tubes, nodeRules)) {
      const path = [];
      let k = node.key;
      while (seen.get(k)) {
        const { prev, move } = seen.get(k);
        path.push(move);
        k = prev;
      }
      return { solvable: true, moves: path.reverse(), explored };
    }
    if (explored > limit) break;
    for (const [a, b] of legalMoves(node.tubes, nodeRules)) {
      const res = pour(node.tubes, a, b, nodeRules);
      const key = stateKey(res.tubes, { ...nodeRules, hidden: res.hidden });
      if (seen.has(key)) continue;
      seen.set(key, { prev: node.key, move: [a, b] });
      push({ tubes: res.tubes, hidden: res.hidden, g: node.g + 1, f: node.g + 1 + 2 * heuristic(res.tubes, rules), key });
    }
  }
  // exhausted: every reachable state was searched, so "unsolvable" is certain.
  return { solvable: false, moves: null, explored, exhausted: heap.length === 0 && explored <= limit };
}

// A seeded random so level checks are repeatable.
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

// A casual player model: prefers moves that finish or extend a run, avoids undoing
// the last move, otherwise picks at random. Returns the share of runs that get stuck.
export function stuckRate(start, { rules = {}, runs = 200, seed = 7, maxMoves = 300 } = {}) {
  const { capacity } = rulesOf(rules);
  const rand = rng(seed);
  let stuck = 0;
  let totalMoves = 0;
  for (let r = 0; r < runs; r++) {
    let tubes = start;
    let runRules = { ...rules };
    let last = null;
    const visited = new Set([stateKey(tubes, runRules)]);
    let won = false;
    for (let step = 0; step < maxMoves; step++) {
      if (isWon(tubes, runRules)) {
        won = true;
        break;
      }
      const options = legalMoves(tubes, runRules).filter(([a, b]) => !(last && last[0] === b && last[1] === a));
      const scored = [];
      for (const [a, b] of options) {
        const res = pour(tubes, a, b, runRules);
        const key = stateKey(res.tubes, { ...runRules, hidden: res.hidden });
        if (visited.has(key)) continue;
        const to = res.tubes[b];
        let score = rand();
        if (tubes[b].length > 0) score += 1.5; // stack on a matching color
        if (to.length === capacity && to.every((c) => c === to[0])) score += 3; // finish a tube
        if (rules.recipe && b === rules.recipe.at) score += 2; // add the next note
        if (res.tubes[a].length === 0) score += 0.5; // free a tube
        scored.push({ score, res, key, move: [a, b] });
      }
      if (scored.length === 0) break;
      scored.sort((x, y) => y.score - x.score);
      const pick = scored[0];
      tubes = pick.res.tubes;
      runRules = { ...runRules, hidden: pick.res.hidden };
      visited.add(pick.key);
      last = pick.move;
      totalMoves++;
    }
    if (!won) stuck++;
  }
  return { stuckRate: stuck / runs, avgMoves: totalMoves / runs };
}
