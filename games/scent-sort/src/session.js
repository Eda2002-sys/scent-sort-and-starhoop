// Session rules for one attempt at a level: what the game decides about the
// board and the player's tools, kept free of the page so tests can check the
// very rules the game ships (tools/qa and test/contracts.test.js use them).
//
// Board situations (14 Dec phone playtest, docs/DESIGN-DECISIONS.md):
//   open     at least one legal pour, and the blend can still be finished
//   dead     legal pours remain, but a full search proved no finish exists
//   stuck    no legal pour at all: the blend is interrupted
//   unknown  legal pours remain and the search ran out of budget: nothing is
//            claimed (a solver timeout is never proof of a dead end)
//   won      the blend is finished
import { legalMoves, isWon } from './engine.js';

export const UNDO_PER_LEVEL = 5;
export const HINTS_PER_LEVEL = 1;

// Star marks from a level's par (the solver's pour count).
export function starMarks(par) {
  return { three: Math.ceil(par * 1.25), two: Math.ceil(par * 1.7) };
}

// Stars measure pours only. Undo, Hint and Spare never change them: the game
// never penalizes a tool it offers (a spare used to cap a level at two stars).
export function starsFor(pours, par) {
  if (!par) return 3;
  const { three, two } = starMarks(par);
  return pours <= three ? 3 : pours <= two ? 2 : 1;
}

// The header counter: pours so far and the next star mark still in reach.
export function counterView(pours, par) {
  const { three, two } = starMarks(par);
  const [stars, mark] = pours <= three ? [3, three] : pours <= two ? [2, two] : [1, 0];
  return { pours, stars, mark, text: `${pours}${mark ? ` ${'★'.repeat(stars)} ${mark}` : ''}` };
}

export function classify(tubes, rules, solve, limit = 40000) {
  if (isWon(tubes, rules)) return { state: 'won', legal: 0 };
  const legal = legalMoves(tubes, rules).length;
  if (legal === 0) return { state: 'stuck', legal };
  const res = solve(tubes, { rules, limit });
  if (res.solvable) return { state: 'open', legal, left: res.moves.length };
  return { state: res.exhausted ? 'dead' : 'unknown', legal };
}

// Stop on a proven failure; never on an inconclusive search.
export const DEAD_GRACE = 0;
export const interrupted = state => state === 'stuck' || state === 'dead';
// No unsolicited recovery pointers: the result card presents available tools.
export function nudges() { return []; }

// The buttons on the "Blend interrupted" card, in order. Trying again is first
// and free. Every other way out is offered only when it is known to work: Undo
// as "Undo N pours" when that many undos reach a board that can be finished, a
// spare bottle when one more empty bottle makes the blend finishable. A plain
// "Undo (5 left)" that cannot save the blend was offered on 33 of 50 levels
// (tools/qa contract offers-lead-somewhere, 14 Dec) and is gone.
export function failOffers({ undoLeft = 0, rewind = 0, spares = 0, bottleHelps = false } = {}) {
  const out = [{ id: 'restart', primary: true, cost: null }];
  if (rewind && rewind <= undoLeft) out.push({ id: 'rewind', steps: rewind, cost: 'undo' });
  if (spares > 0 && bottleHelps) out.push({ id: 'bottle', cost: 'spare' });
  return out;
}

// Whether one more empty bottle makes this board finishable (a search that runs
// out of budget does not count as yes).
export function spareHelps(tubes, rules, solve, limit = 120000) {
  const r = { ...rules, seals: rules.seals ? [...rules.seals, null] : null, hidden: [...(rules.hidden || tubes.map(() => 0)), 0] };
  return !!solve([...tubes, []], { rules: r, limit }).solvable;
}

// What the Hint button may say. A search that ran out of budget is not a dead end.
export function hintOutcome(res) {
  if (res.solvable) return res.moves.length ? 'move' : 'nearly';
  return res.exhausted ? 'dead' : 'unsure';
}

// The tip at level start, and an optional second one after it. The level's own
// lesson comes first: a bonus or an order never replaces it (second phone
// playtest, 14 Dec: the Level 10 and 11 lessons were replaced by "A bonus spare
// bottle waits in Spare" on every level). A tip never points at a tool the
// player does not have (Level 9 taught Spare with the counter at 0).
export function startTips({ tip = '', resume = false, gift = false, spares = 0, hints = 0, freeSpare = 0, spareTold = false, spareTaught = true } = {}) {
  if (resume) return { first: 'Your blend is just as you left it.', then: null };
  let t = tip || '';
  if (/spare/i.test(t) && spares <= 0) t = 'Out of room? Undo takes back a pour, and Restart is always free.';
  if (/\bhint\b/i.test(t) && hints <= 0) t = 'Stuck? Undo a few pours and look at the board again.';
  if (gift) t = 'Third try: Celeste left you an extra hint for this blend.';
  const later = [];
  if (spares > 0 && !spareTaught && !(freeSpare > 0 && !spareTold)) later.push(`Spare adds an empty bottle. You have ${spares}.`);
  if (freeSpare > 0 && !spareTold) later.push(spareTaught ? "Celeste's Touch: one bonus spare for this level." : 'Spare adds an empty bottle. One bonus spare is yours for this level.');
  if (!t) return { first: later[0] || null, then: later[1] || null };
  return { first: t, then: later[0] || null };
}
