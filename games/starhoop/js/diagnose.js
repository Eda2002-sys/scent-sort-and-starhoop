/* Advice after a miss, worked out from the player's own shot.
   The miss is replayed with small changes: a stronger or softer pull, the aim a little
   left or right. A change counts only when it does strictly better (wins, or lights
   more hoops). If some changes win, only those count. Advice is given only when every
   change that counts points the same way; when the cause is unclear the game says
   nothing rather than guess.
   Pure and deterministic, so the tests run the same code. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./sim.js') : root.SH.Sim);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Diagnose = api; }
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  'use strict';

  const POWER_STEPS = [0.12, 0.25];
  const ANGLE_STEPS = [1.5, 3, 5];

  function score(level, angle, power) {
    const r = Sim.simulate(level, angle, Math.max(0, Math.min(1, power)));
    return r.status === 'won' ? 100 : (r.lit || 0);
  }

  // returns { kind: 'stronger' | 'softer' | 'left' | 'right', text } or null
  function diagnose(level, angle, power) {
    const L = level.__n ? level : Sim.prepare(level);
    const base = score(L, angle, power);
    if (base >= 100) return null;
    const better = [];
    for (const d of POWER_STEPS) {
      if (power + d <= 1.0001) { const s = score(L, angle, power + d); if (s > base) better.push({ kind: 'stronger', s, d }); }
      if (power - d >= -0.0001) { const s = score(L, angle, power - d); if (s > base) better.push({ kind: 'softer', s, d }); }
    }
    // screen left and right only mean something for a shot that goes up the screen
    const up = Math.sin(angle * Math.PI / 180) < -0.3;
    for (const d of ANGLE_STEPS) {
      // a smaller angle turns the shot anticlockwise on screen: to the left when it flies up
      const sl = score(L, angle - d, power); if (sl > base) better.push({ kind: up ? 'left' : 'turn', s: sl, d });
      const sr = score(L, angle + d, power); if (sr > base) better.push({ kind: up ? 'right' : 'turn', s: sr, d });
    }
    if (!better.length) return null;
    // changes that win decide first; only when none wins do the ones that light more count
    const wins = better.filter((b) => b.s >= 100);
    const pool = wins.length ? wins : better;
    const kinds = new Set(pool.map((b) => b.kind));
    if (kinds.size !== 1 || kinds.has('turn')) return null;
    const kind = pool[0].kind;
    const text = { stronger: 'Try a stronger pull', softer: 'Try a softer pull',
      left: 'Aim a little to the left', right: 'Aim a little to the right' }[kind];
    return { kind, text };
  }

  function advise(level, angle, power) { const d = diagnose(level, angle, power); return d ? d.text : ''; }

  return { diagnose, advise, score, POWER_STEPS, ANGLE_STEPS };
});
