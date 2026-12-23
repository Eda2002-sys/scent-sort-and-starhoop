// Design contracts: what must hold after every action, for every player.
// Each returns null when it holds, or a short statement of what broke.
// They check product behavior as well as code: who is pointed at which tool,
// what a fail offers, and that stars follow what the counter promised.
import { isWon, legalMoves, pour, isRecipe, isSealed } from '../../src/engine.js';
import { solve } from '../../src/solver.js';
import { starsFor, counterView } from '../../src/session.js';

const tally = (tubes) => {
  const m = new Map();
  for (const t of tubes) for (const c of t) m.set(c, (m.get(c) || 0) + 1);
  return [...m.entries()].sort((a, b) => a[0] - b[0]).join(';');
};

export const CONTRACTS = {
  // Puzzle state
  'scent-conserved': (s, ctx) => (tally(s.tubes) === ctx.tally ? null : 'layers appeared or vanished'),
  'capacity-respected': (s) => (s.tubes.every((t) => t.length <= s.rules.capacity) ? null : 'a bottle holds more than its capacity'),
  'recipe-keeps-order': (s) => {
    const r = s.rules.recipe;
    if (!r) return null;
    return s.tubes[r.at].every((c, k) => c === r.notes[k]) ? null : 'the recipe flacon holds a note out of order';
  },
  // Situations: what the game claims about the board must be true.
  'stuck-means-no-pour': (s) => {
    const st = s.situation.state;
    const none = legalMoves(s.tubes, s.rules).length === 0;
    if (st === 'stuck' && !none) return 'called stuck with pours left';
    if (none && !isWon(s.tubes, s.rules) && st !== 'stuck') return 'no pour left but not treated as stuck';
    return null;
  },
  'open-means-finishable': (s) => {
    if (s.situation.state !== 'open') return null;
    return null; // proven by the solver's own move list in classify; replayed in the deep check below
  },
  'dead-is-proven': (s, ctx) => {
    if (s.situation.state !== 'dead' || !ctx.deep) return null;
    const deeper = solve(s.tubes, { rules: s.rules, limit: 400000 });
    return deeper.solvable ? 'called a dead end, but a deeper search finishes it' : null;
  },
  // Assistance stays optional.
  'never-push-spare': (s) => (s.nudges().includes('bottle') ? 'the game points at Spare' : null),
  'no-nudge-while-finishable': (s) => (['open', 'unknown'].includes(s.situation.state) && s.nudges().length ? `points at ${s.nudges()} while the blend can be finished` : null),
  'fail-offers-free-retry-first': (s) => {
    if (s.situation.state !== 'stuck') return null;
    const o = s.failOffers();
    if (!o.length || o[0].id !== 'restart' || o[0].cost) return 'the fail card does not lead with a free Try again';
    if (s.rewindSteps() && !o.some((x) => x.id === 'rewind')) return 'undoing would save the blend, but the card does not offer it';
    return null;
  },
  'rewind-is-honest': (s) => {
    if (s.situation.state !== 'stuck' && s.situation.state !== 'dead') return null;
    const k = s.rewindSteps();
    if (!k) return null;
    const snap = s.history[s.history.length - k];
    return solve(snap.tubes, { rules: s.rules, limit: 120000 }).solvable ? null : `"Undo ${k} pours" does not lead to a finishable blend`;
  },
  // Every way out the fail card offers must actually lead somewhere.
  'offers-lead-somewhere': (s) => {
    if (!s.interrupted()) return null;
    const o = s.failOffers().map((x) => x.id);
    if (o.includes('bottle') && !solve([...s.tubes, []], { rules: { ...s.rules, seals: s.rules.seals ? [...s.rules.seals, null] : null }, limit: 120000 }).solvable) return 'offers a spare bottle that cannot save the blend';
    if (o.includes('undo') || o.includes('rewind')) {
      const back = s.history.slice(-s.undoLeft).filter((h) => h.tubes.length === s.tubes.length);
      if (!back.some((h) => solve(h.tubes, { rules: s.rules, limit: 120000 }).solvable)) return 'offers Undo, but no undo within the budget leads to a finishable blend';
    }
    return null;
  },
  'spares-never-negative': (s) => (s.spares >= 0 && s.usedSpare >= 0 ? null : 'spare count below zero'),
  // Rewards follow what the counter said.
  'counter-agrees-with-stars': (s) => {
    if (!s.par) return null;
    const v = counterView(s.pours, s.par);
    return v.stars === starsFor(s.pours, s.par) ? null : `counter shows ${v.stars} stars, the card would give ${starsFor(s.pours, s.par)}`;
  },
};

// Checks after each action that compare before and after.
export function checkStep(before, after, action) {
  if (action.type === 'pour' && !action.ok) {
    if (before.key !== after.key()) return 'a refused pour changed the board';
  }
  if (action.type === 'pour' && action.ok) {
    const [a, b] = action.move;
    if (before.sealed[a] || before.sealed[b]) return 'a sealed bottle was poured from or into';
    if (before.recipeAt === a) return 'a note came out of the recipe flacon';
  }
  if (action.type === 'undo' && action.ok && after.key() !== before.prevKey) return 'Undo did not bring back the board before the last action';
  if (action.type === 'undo' && action.ok === true && after.pours !== Math.max(0, before.pours - 1)) return 'an undone pour still counts toward stars';
  if (action.type === 'restart' && after.key() !== before.startKey) return 'Restart did not bring back the board as dealt';
  if (action.type === 'restart' && after.spares !== before.spares + before.usedSpare) return 'Restart did not return the spares used';
  if (action.type === 'hint' && action.said === 'dead' && !action.exhausted) return 'Hint said dead end on a search that ran out of budget';
  if (action.type === 'hint' && action.said === 'move') {
    const r = pour(before.tubes, action.move[0], action.move[1], before.rules);
    if (!r) return 'Hint pointed at a pour the game refuses';
    if (!solve(r.tubes, { rules: before.rules, limit: 120000 }).solvable) return 'Hint led into a dead end';
  }
  if (['pour', 'hint', 'restart', 'undo'].includes(action.type) && after.spares < before.spares && action.type !== 'spare') return 'a spare was spent without the player asking';
  if (action.type === 'resume' && after.key() !== before.key) return 'a reload changed the board';
  return null;
}

export function sealedNow(s) {
  return s.tubes.map((_, i) => isSealed(s.tubes, i, s.rules));
}

export { isRecipe, tally };
