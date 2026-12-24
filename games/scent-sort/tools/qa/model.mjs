// A model of one attempt at a level, built on the rules the game ships
// (engine.js, solver.js, rewind.js, session.js). It mirrors what main.js and
// board.js do with a pour, Undo, Hint, a spare bottle, Restart and a resume, so
// player agents can play thousands of attempts without a browser, and every step
// can be checked against the design contracts (contracts.mjs).
import { pour, pourAmount, legalMoves, isWon, cloneTubes, stateKey, rulesOf } from '../../src/engine.js';
import { solve } from '../../src/solver.js';
import { stepsToSafe } from '../../src/rewind.js';
import { UNDO_PER_LEVEL, HINTS_PER_LEVEL, classify, nudges, failOffers, hintOutcome, starsFor, counterView, interrupted, spareHelps } from '../../src/session.js';

export function rulesFor(lv) {
  return {
    capacity: lv.capacity || 4,
    seals: lv.seals ? lv.seals.slice() : null,
    recipe: lv.recipe ? { at: lv.recipe.at, notes: lv.recipe.notes.slice() } : null,
  };
}

// The game's own dead-end check uses a 40 000-state search (main.js checkDeadEnd).
export const CHECK_LIMIT = 40000;

export class Attempt {
  constructor(lv, { spares = 2, cache = new Map() } = {}) {
    this.lv = lv;
    this.par = lv.stats?.moves || 0;
    this.start = lv.tubes.map((t) => t.slice());
    this.cache = cache; // stateKey -> classification, shared across attempts of a level
    this.spares = spares;
    this.reset();
  }

  reset() {
    this.rules = rulesFor(this.lv);
    this.tubes = cloneTubes(this.start);
    this.hidden = this.tubes.map((t) => (this.lv.hidden && t.length ? Math.min(this.lv.hidden, t.length - 1) : 0));
    this.history = [];
    this.pours = 0;
    this.undoLeft = UNDO_PER_LEVEL;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.usedSpare = 0;
    this.invalid = 0;
    this.deadSince = null;
    this.situation = this.look();
  }

  // Track how long the player has poured inside a proven dead end (main.js deadSince).
  settle() {
    this.situation = this.look();
    if (this.situation.state !== 'dead') this.deadSince = null;
    else if (this.deadSince === null) this.deadSince = this.pours;
  }

  // The "Blend interrupted" card is up: no pour left, or too long in a dead end.
  interrupted() {
    return interrupted(this.situation.state, this.deadSince === null ? 0 : this.pours - this.deadSince);
  }

  // What the player sees: the tops of frosted bottles, never what is under the frost.
  view() {
    return this.tubes.map((t, i) => t.map((c, k) => (k < this.hidden[i] ? -1 : c)));
  }

  legal() {
    return legalMoves(this.tubes, this.rules).filter(([a, b]) => pourAmount(this.tubes, a, b, this.rules, { frosted: this.hidden[a] > 0 }) > 0);
  }

  look() {
    const key = stateKey(this.tubes, this.rules) + '#' + this.tubes.length;
    let c = this.cache.get(key);
    if (!c) {
      c = classify(this.tubes, this.rules, solve, CHECK_LIMIT);
      this.cache.set(key, c);
    }
    return c;
  }

  snapshot() {
    return { tubes: cloneTubes(this.tubes), hidden: this.hidden.slice(), seals: this.rules.seals ? this.rules.seals.slice() : null };
  }

  // A tap pair, as board.tap does it. Returns false (and changes nothing) when the game refuses.
  pour(a, b) {
    const n = pourAmount(this.tubes, a, b, this.rules, { frosted: this.hidden[a] > 0 });
    if (n === 0) {
      this.invalid++;
      return false;
    }
    this.history.push(this.snapshot());
    const res = pour(this.tubes, a, b, this.rules, { frosted: this.hidden[a] > 0 });
    this.tubes = res.tubes;
    const left = this.tubes[a].length;
    if (this.hidden[a] > Math.max(0, left - 1)) this.hidden[a] = Math.max(0, left - 1);
    this.pours++;
    this.settle();
    return true;
  }

  canUndo() {
    return this.undoLeft > 0 && this.history.length > 0;
  }

  // Undo, as main.js undoStep: taking back a spare returns it and costs no undo.
  undo() {
    if (!this.history.length) return false;
    const isSpare = this.history[this.history.length - 1].tubes.length < this.tubes.length;
    if (!isSpare && this.undoLeft <= 0) return false;
    const snap = this.history.pop();
    this.tubes = snap.tubes;
    this.hidden = snap.hidden;
    if (this.rules.seals) this.rules.seals = snap.seals;
    if (isSpare) {
      this.spares++;
      this.usedSpare--;
    } else {
      this.undoLeft--;
      this.pours = Math.max(0, this.pours - 1);
    }
    this.settle();
    return isSpare ? 'bottle' : true;
  }

  // A spare bottle: one more empty bottle on the shelf, recorded so Undo can take it back.
  addSpare() {
    if (this.spares <= 0) return false;
    this.history.push(this.snapshot());
    this.tubes = [...this.tubes, []];
    this.hidden = [...this.hidden, 0];
    if (this.rules.seals) this.rules.seals = [...this.rules.seals, null];
    this.spares--;
    this.usedSpare++;
    this.settle();
    return true;
  }

  hint() {
    if (this.hintsLeft <= 0) return { said: 'none' };
    const res = solve(this.tubes, { rules: this.rules, limit: 120000 });
    const said = hintOutcome(res);
    if (said === 'move') this.hintsLeft--;
    return { said, move: said === 'move' ? res.moves[0] : null, exhausted: !!res.exhausted };
  }

  // What the game points at and offers right now.
  rewindSteps() {
    if (!this.canUndo()) return 0;
    const k = stepsToSafe(this.history, this.tubes, this.rules, solve);
    return k && k <= this.undoLeft ? k : 0;
  }

  nudges() {
    const s = this.situation.state;
    return nudges(s, { rewind: s === 'dead' ? this.rewindSteps() : 0, undoLeft: this.undoLeft });
  }

  failOffers() {
    return failOffers({ undoLeft: this.undoLeft, rewind: this.rewindSteps(), spares: this.spares, bottleHelps: this.spares > 0 && spareHelps(this.tubes, this.rules, solve) });
  }

  // Restart (or "Try again"): the board comes back as dealt and every spare used is returned.
  restart() {
    this.spares += this.usedSpare;
    this.reset();
  }

  // What main.js saveResume keeps, and what a reload restores.
  saveResume() {
    return JSON.parse(JSON.stringify({ tubes: this.tubes, hidden: this.hidden, seals: this.rules.seals, history: this.history.slice(-UNDO_PER_LEVEL), pours: this.pours, undoLeft: this.undoLeft, hintsLeft: this.hintsLeft, usedSpare: this.usedSpare, spares: this.spares }));
  }

  resume(r) {
    this.tubes = r.tubes;
    this.hidden = r.hidden;
    this.rules.seals = r.seals;
    this.history = r.history;
    this.pours = r.pours;
    this.undoLeft = r.undoLeft;
    this.hintsLeft = r.hintsLeft;
    this.usedSpare = r.usedSpare;
    this.spares = r.spares;
    this.settle();
  }

  won() {
    return isWon(this.tubes, this.rules);
  }

  stars() {
    return starsFor(this.pours, this.par);
  }

  counter() {
    return counterView(this.pours, this.par);
  }
}

export { rulesOf };
