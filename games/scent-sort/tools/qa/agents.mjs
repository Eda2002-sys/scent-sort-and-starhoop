// Player agents. Each sees only what a player sees (frosted layers are unknown,
// marked -1) and decides with its own habits. None of them calls the solver:
// the solver-driven checker lives apart, in explore.mjs, for technical proof.
// Agents differ in what they pour, when they reach for Undo, Hint or a spare,
// when they give up and try again, and whether they leave and come back.
//
// decide(view, s, rand, mem) returns one action:
//   { type: 'pour', move: [a, b] } | 'undo' | 'hint' | 'spare' | 'restart' | 'resume' | 'tap-bad'
// and onStuck(s, offers, rand, mem) picks a button on the "Blend interrupted" card.

const top = (t) => (t.length ? t[t.length - 1] : null);
const pure = (t) => t.length > 0 && t.every((c) => c === t[0] && c !== -1);

// How a player scores a pour from what is visible.
function looks(view, s, a, b, cap) {
  const from = view[a];
  const to = view[b];
  let v = 0;
  // The crystal recipe flacon shows its ghost layers: a pour it accepts is the note it asks for.
  if (s.rules.recipe && s.rules.recipe.at === b) return 5;
  if (to.length) v += 2; // stacking on a matching color
  if (to.length && pure(to)) v += 1.5;
  if (!to.length && pure(from)) v -= 3; // moving a finished-looking color into an empty bottle
  if (!to.length) v -= 0.5;
  const run = from.filter((_, k) => k >= from.length - 1).length;
  if (to.length + run >= cap && pure(to)) v += 2; // finishing a bottle
  if (from.length && from[from.length - 2] === -1) v += 0.8; // uncovering a frosted layer
  return v;
}

function bestBy(moves, score, rand, noise) {
  let best = null;
  let bv = -Infinity;
  for (const m of moves) {
    const v = score(m) + rand() * noise;
    if (v > bv) {
      bv = v;
      best = m;
    }
  }
  return best;
}

// The pour a player of this kind picks. memSize: how many recent boards it
// recognises; a pour that leads back to one of them looks pointless to it.
const pourOf = (s, view, rand, noise, memSize, mem) => {
  const legal = s.legal();
  if (!legal.length) return null;
  const cap = s.rules.capacity;
  const recent = (mem.views || []).slice(-memSize);
  const m = bestBy(
    legal,
    ([a, b]) => {
      const t = s.tubes.map((x) => x.slice());
      const c = t[a][t[a].length - 1];
      while (t[a].length && t[a][t[a].length - 1] === c && t[b].length < cap) t[b].push(t[a].pop());
      return looks(view, s, a, b, cap) - (recent.includes(JSON.stringify(t)) ? 4 : 0);
    },
    rand,
    noise,
  );
  return m;
};

export const AGENTS = {
  // Plays the way the tips suggest, with little foresight; takes the main button when stuck.
  'first-time': {
    decide(view, s, rand, mem) {
      if (mem.fails >= 2 && s.hintsLeft > 0 && s.pours === 0) return { type: 'hint' };
      const m = pourOf(s, view, rand, 1.6, 6, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: (s, offers) => offers[0].id,
  },
  // Plays well, undoes a bad pour, never wanders.
  experienced: {
    decide(view, s, rand, mem) {
      if (s.situation.state === 'dead' && s.canUndo()) return { type: 'undo' };
      const m = pourOf(s, view, rand, 0.4, 20, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: (s, offers) => (offers.find((o) => o.id === 'rewind') || offers.find((o) => o.id === 'undo') || offers[0]).id,
  },
  // Pours fast, never reads, gives up early.
  impatient: {
    decide(view, s, rand, mem) {
      if (s.pours > (s.par || 15) * 1.6) return { type: 'restart' };
      const legal = s.legal();
      if (!legal.length) return { type: 'restart' };
      const stacking = legal.filter(([, b]) => view[b].length);
      const pool = stacking.length && rand() < 0.7 ? stacking : legal;
      return { type: 'pour', move: pool[Math.floor(rand() * pool.length)] };
    },
    onStuck: () => 'restart',
  },
  // Thinks two pours ahead on what it can see: avoids pours after which nothing sensible is left.
  strategic: {
    decide(view, s, rand, mem) {
      const legal = s.legal();
      if (!legal.length) return { type: 'restart' };
      const cap = s.rules.capacity;
      const recent = (mem.views || []).slice(-20);
      const m = bestBy(
        legal,
        ([a, b]) => {
          const t = s.tubes.map((x) => x.slice());
          const c = t[a][t[a].length - 1];
          while (t[a].length && t[a][t[a].length - 1] === c && t[b].length < cap) t[b].push(t[a].pop());
          if (recent.includes(JSON.stringify(t))) return -10;
          let after = 0;
          for (let i = 0; i < t.length; i++) for (let j = 0; j < t.length; j++) if (i !== j && t[i].length && t[j].length < cap && (!t[j].length || top(t[j]) === top(t[i]))) after++;
          return looks(view, s, a, b, cap) + Math.min(after, 6) * 0.4;
        },
        rand,
        0.2,
      );
      return { type: 'pour', move: m };
    },
    onStuck: (s, offers) => (offers.find((o) => o.id === 'rewind') || offers[0]).id,
  },
  // Any legal pour, uniformly.
  random: {
    decide(view, s, rand) {
      const legal = s.legal();
      return legal.length ? { type: 'pour', move: legal[Math.floor(rand() * legal.length)] } : { type: 'restart' };
    },
    onStuck: () => 'restart',
  },
  // A good player who slips: one pour in four is careless.
  'mistake-maker': {
    decide(view, s, rand, mem) {
      const legal = s.legal();
      if (!legal.length) return { type: 'restart' };
      if (rand() < 0.25) return { type: 'pour', move: legal[Math.floor(rand() * legal.length)] };
      if (s.situation.state === 'dead' && s.canUndo() && rand() < 0.5) return { type: 'undo' };
      return { type: 'pour', move: pourOf(s, view, rand, 0.4, 20, mem) };
    },
    onStuck: (s, offers, rand) => offers[Math.floor(rand() * offers.length)].id,
  },
  // Keeps failing on purpose for several attempts, then plays properly.
  'repeat-failer': {
    decide(view, s, rand, mem) {
      const legal = s.legal();
      if (!legal.length) return { type: 'restart' };
      if ((mem.fails || 0) < 3) return { type: 'pour', move: legal[Math.floor(rand() * legal.length)] };
      if (s.hintsLeft > 0 && s.pours === 0) return { type: 'hint' };
      return { type: 'pour', move: pourOf(s, view, rand, 0.4, 20, mem) };
    },
    onStuck: () => 'restart',
  },
  // Never touches Undo, Hint or Spare.
  'no-boosters': {
    decide(view, s, rand, mem) {
      const m = pourOf(s, view, rand, 0.6, 20, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: () => 'restart',
  },
  // Uses everything it is given, as early as it can.
  'all-boosters': {
    decide(view, s, rand, mem) {
      if (s.pours === 0 && s.hintsLeft > 0 && !mem.hinted) {
        mem.hinted = true;
        return { type: 'hint' };
      }
      if (s.spares > 0 && s.legal().length <= 2 && !mem.spared) {
        mem.spared = true;
        return { type: 'spare' };
      }
      // asks for a hint in a dead end too, and once more after the hints run out
      if (s.situation.state === 'dead' && !mem.deadHint) {
        mem.deadHint = true;
        return { type: 'hint' };
      }
      if (s.hintsLeft === 0 && !mem.emptyHint) {
        mem.emptyHint = true;
        return { type: 'hint' };
      }
      if (s.situation.state === 'dead' && s.canUndo()) return { type: 'undo' };
      const m = pourOf(s, view, rand, 0.6, 20, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: (s, offers) => (offers.find((o) => o.id === 'bottle') || offers.find((o) => o.id === 'rewind') || offers[0]).id,
  },
  // Ignores the tips: taps bottles the game refuses about a third of the time.
  'tip-ignorer': {
    decide(view, s, rand, mem) {
      if (rand() < 0.33) {
        const n = s.tubes.length;
        return { type: 'pour', move: [Math.floor(rand() * n), Math.floor(rand() * n)] };
      }
      const m = pourOf(s, view, rand, 1.2, 6, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: (s, offers) => offers[0].id,
  },
  // Restarts every few pours, as a player who dislikes the opening they got.
  restarter: {
    decide(view, s, rand, mem) {
      if ((mem.restarts || 0) < 4 && s.pours >= 2 + Math.floor(rand() * 6)) {
        mem.restarts = (mem.restarts || 0) + 1;
        return { type: 'restart' };
      }
      const m = pourOf(s, view, rand, 0.6, 20, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: () => 'restart',
  },
  // Leaves the game and comes back every few pours (a reload restores the saved blend).
  'leaves-and-returns': {
    decide(view, s, rand, mem) {
      if (s.pours && s.pours % 4 === 0 && mem.resumedAt !== s.pours) {
        mem.resumedAt = s.pours;
        return { type: 'resume' };
      }
      if (s.canUndo() && rand() < 0.1) return { type: 'undo' };
      const m = pourOf(s, view, rand, 0.6, 20, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: (s, offers) => (offers.find((o) => o.id === 'undo') || offers[0]).id,
  },
  // Replays until three stars: restarts as soon as the counter leaves three-star range.
  completionist: {
    decide(view, s, rand, mem) {
      if (s.par && s.counter().stars < 3 && (mem.restarts || 0) < 6) {
        mem.restarts = (mem.restarts || 0) + 1;
        return { type: 'restart' };
      }
      const m = pourOf(s, view, rand, 0.3, 20, mem);
      return m ? { type: 'pour', move: m } : { type: 'restart' };
    },
    onStuck: (s, offers) => (offers.find((o) => o.id === 'rewind') || offers[0]).id,
  },
};
