// Exhaustive state exploration: for every level whose reachable state space fits
// the budget, walk every board a player can reach (no spare bottle), find which
// ones can still be finished by searching backwards from the won boards, and
// compare that ground truth with what the game says about each board
// (session.classify, the check behind the dead-end note and the fail card).
//
//   node tools/qa/explore.mjs [--cap 60000] [--levels 1-50] [--out qa-out]
//
// A wrong "dead" is a P1 (the game tells a player to give up on a blend that
// can be finished). "unknown" is allowed: the game then claims nothing.
import fs from 'node:fs';
import { LEVELS } from '../../src/levels.js';
import { legalMoves, pour, isWon, stateKey } from '../../src/engine.js';
import { solve } from '../../src/solver.js';
import { classify } from '../../src/session.js';
import { rulesFor, CHECK_LIMIT } from './model.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? d : process.argv[i + 1];
};
const CAP = Number(arg('cap', 60000));
const [L0, L1] = String(arg('levels', '1-50')).split('-').map(Number);
const OUT = arg('out', 'qa-out');

export function exploreLevel(L, cap = CAP) {
  const lv = LEVELS[L];
  const rules = rulesFor(lv);
  const start = lv.tubes.map((t) => t.slice());
  const id = new Map();
  const boards = [];
  const next = [];
  const add = (t) => {
    const k = stateKey(t, rules);
    if (id.has(k)) return id.get(k);
    id.set(k, boards.length);
    boards.push(t);
    next.push(null);
    return boards.length - 1;
  };
  add(start);
  for (let i = 0; i < boards.length; i++) {
    if (boards.length > cap) return { level: L + 1, complete: false, states: boards.length };
    const t = boards[i];
    if (isWon(t, rules)) {
      next[i] = [];
      continue;
    }
    next[i] = legalMoves(t, rules).map(([a, b]) => add(pour(t, a, b, rules).tubes));
  }
  // Backwards from the won boards: which boards can still be finished.
  const prev = boards.map(() => []);
  next.forEach((ns, i) => ns.forEach((j) => prev[j].push(i)));
  const good = new Uint8Array(boards.length);
  const queue = [];
  boards.forEach((t, i) => isWon(t, rules) && ((good[i] = 1), queue.push(i)));
  while (queue.length) {
    const j = queue.pop();
    for (const i of prev[j]) if (!good[i]) (good[i] = 1), queue.push(i);
  }
  const out = { level: L + 1, complete: true, states: boards.length, finishable: 0, dead: 0, stuck: 0, startFinishable: !!good[0], wrongDead: [], wrongOpen: [], unknownOnGood: 0, unknownOnDead: 0, deadDepth: 0 };
  // depth of each board from the start (BFS order is depth order)
  const depth = new Int32Array(boards.length).fill(-1);
  depth[0] = 0;
  for (let i = 0; i < boards.length; i++) for (const j of next[i] || []) if (depth[j] < 0) depth[j] = depth[i] + 1;
  let firstDead = Infinity;
  boards.forEach((t, i) => {
    const won = isWon(t, rules);
    if (good[i]) out.finishable++;
    else {
      out.dead++;
      firstDead = Math.min(firstDead, depth[i]);
      if (!next[i].length && !won) out.stuck++;
    }
    const c = classify(t, rules, solve, CHECK_LIMIT).state;
    if (c === 'dead' && good[i]) out.wrongDead.push(t);
    if (c === 'open' && !good[i]) out.wrongOpen.push(t);
    if (c === 'unknown') good[i] ? out.unknownOnGood++ : out.unknownOnDead++;
  });
  out.firstDeadAt = firstDead === Infinity ? null : firstDead;
  out.deadShare = +(out.dead / out.states).toFixed(3);
  out.wrongDead = out.wrongDead.slice(0, 3);
  out.wrongOpen = out.wrongOpen.slice(0, 3);
  return out;
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const rows = [];
  for (let L = L0 - 1; L <= L1 - 1; L++) {
    const r = exploreLevel(L);
    rows.push(r);
    console.log(
      r.complete
        ? `L${r.level}: ${r.states} states, ${r.dead} cannot be finished (${(r.deadShare * 100).toFixed(1)}%), ${r.stuck} with no pour, first trap after ${r.firstDeadAt} pours; wrong dead ${r.wrongDead.length}, wrong open ${r.wrongOpen.length}, unknown ${r.unknownOnGood + r.unknownOnDead}`
        : `L${r.level}: over ${CAP} states, sampled by sim.mjs instead`,
    );
  }
  fs.writeFileSync(`${OUT}/explore.json`, JSON.stringify(rows, null, 1));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
