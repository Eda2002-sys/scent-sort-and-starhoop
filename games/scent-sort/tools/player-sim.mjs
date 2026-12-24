// Simulated players, to measure how hard a level feels to people rather than to
// a perfect solver. Play testers showed the gap: a player with no lookahead
// cleared levels tagged Super Hard on the first try, because the old measure came
// from the solver plus a bot that remembered every position it had ever seen.
//
// Two players, both with the game's own limits:
//   casual  reads only the top colors, likes stacking and finishing a flacon,
//           sometimes pours into an empty flacon for no reason, remembers only
//           the last few positions.
//   good    the same, plus one move of lookahead: it avoids moves that leave
//           fewer options.
// Both get the 5 undos the game gives. A player who runs out of moves undoes
// one pour and will not repeat it; with no undos left the attempt fails. An
// attempt also fails after 150 pours (a person gives up and restarts).
import { legalMoves, pour, isWon, stateKey, rulesOf } from '../src/engine.js';
import { rng } from '../src/solver.js';

const UNDOS = 5;
const PATIENCE = 150;
// Positions a player recognises as 'been here': a skilled player remembers more,
// and without it the good player shuffled in loops on Level 40 until it gave up.
const MEMORY = { casual: 6, good: 20 };

function score(tubes, a, b, res, rules, cap, kind, rand) {
  const from = tubes[a];
  const to = tubes[b];
  const after = res.tubes[b];
  const pureFrom = from.every((c) => c === from[0]);
  let s = rand() * (kind === 'casual' ? 1.6 : 0.6);
  if (to.length > 0) s += 2; // stack on a matching color
  if (after.length === cap && after.every((c) => c === after[0])) s += 3; // finish a flacon
  if (rules.recipe && b === rules.recipe.at) s += 2.5; // the next note into the crystal flacon
  if (to.length === 0) s += pureFrom ? -6 : 0.2; // moving a finished run into an empty is pointless
  if (res.tubes[a].length === 0) s += 0.4; // freeing a flacon
  // Keep options open: the change in available pours, not their count, so a big
  // board does not drown out stacking and the recipe (an early version did, and
  // its "good" player lost to the casual one on the Level 40 finale).
  if (kind === 'good') s += 0.4 * (legalMoves(res.tubes, rules).length - legalMoves(tubes, rules).length);
  return s;
}

export function playOnce(start, rulesIn, { kind = 'casual', seed = 1 } = {}) {
  const rules = { ...rulesOf(rulesIn), ...rulesIn };
  const cap = rules.capacity;
  const rand = rng(seed);
  let tubes = start;
  const history = []; // { tubes, move }
  const banned = new Map(); // stateKey -> Set of "a>b"
  const recent = [stateKey(tubes, rules)];
  let undos = UNDOS;
  let pours = 0;
  while (pours < PATIENCE) {
    if (isWon(tubes, rules)) return { won: true, pours, undosUsed: UNDOS - undos };
    const key = stateKey(tubes, rules);
    const ban = banned.get(key) || new Set();
    const last = history[history.length - 1]?.move;
    const options = [];
    for (const [a, b] of legalMoves(tubes, rules)) {
      if (ban.has(`${a}>${b}`)) continue;
      if (last && last[0] === b && last[1] === a) continue;
      const res = pour(tubes, a, b, rules);
      if (recent.includes(stateKey(res.tubes, rules))) continue;
      options.push({ a, b, res, s: score(tubes, a, b, res, rules, cap, kind, rand) });
    }
    if (!options.length) {
      if (!undos || !history.length) return { won: false, pours, undosUsed: UNDOS - undos };
      undos--;
      const h = history.pop();
      const k = stateKey(h.tubes, rules);
      if (!banned.has(k)) banned.set(k, new Set());
      banned.get(k).add(`${h.move[0]}>${h.move[1]}`);
      tubes = h.tubes;
      recent.length = 0;
      recent.push(k);
      continue;
    }
    options.sort((x, y) => y.s - x.s);
    const pick = options[0];
    history.push({ tubes, move: [pick.a, pick.b] });
    tubes = pick.res.tubes;
    pours++;
    recent.push(stateKey(tubes, rules));
    if (recent.length > MEMORY[kind]) recent.shift();
  }
  return { won: false, pours, undosUsed: UNDOS - undos };
}

// First-try clear rate over many simulated attempts.
export function clearRate(tubes, rules, { kind = 'casual', runs = 120, seed = 1 } = {}) {
  let wins = 0;
  let pours = 0;
  for (let r = 0; r < runs; r++) {
    const o = playOnce(tubes, rules, { kind, seed: seed + r * 131 });
    if (o.won) {
      wins++;
      pours += o.pours;
    }
  }
  return { rate: wins / runs, pours: wins ? pours / wins : null };
}

export function rulesForLevel(lv) {
  return { capacity: lv.capacity ?? 4, seals: lv.seals ?? null, recipe: lv.recipe ?? null };
}

// CLI: node tools/player-sim.mjs  prints a table for src/levels.js
if (import.meta.url === `file://${process.argv[1]}`) {
  const { LEVELS } = await import('../src/levels.js');
  console.log('lvl tag    casual  good   solver-moves  stuck(old)');
  LEVELS.forEach((lv, i) => {
    const rules = rulesForLevel(lv);
    const c = clearRate(lv.tubes, rules, { kind: 'casual' });
    const g = clearRate(lv.tubes, rules, { kind: 'good', runs: 60 });
    console.log(
      `${String(i + 1).padStart(3)} ${(lv.tag || '').padEnd(6)} ${(c.rate * 100).toFixed(0).padStart(5)}% ${(g.rate * 100).toFixed(0).padStart(5)}%  ${String(lv.stats?.moves ?? '-').padStart(6)}  ${lv.stats?.stuck ?? '-'}`,
    );
  });
}
