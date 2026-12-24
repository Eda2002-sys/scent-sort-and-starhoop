/* Starcatch: Starhoop's side game (D63).

   Every comet flown in a level (hit or miss) drops a spark. Enough sparks open a Starcatch
   round: a small sky of wish stars around one or two planets, and three comets to sweep
   through them. Each star caught is a shard; shards become Long Sight, the help a player
   needs most on the hard stretch of the main sky. A clean sweep pays stardust too.

   Why sparks come from every comet, not only from wins: the economy run (tools/economy.js)
   showed that a player stuck on a hard level earned nothing at all while stuck. Here the
   misses themselves fill the meter, so being stuck turns into help.

   Pure functions so the tests and the economy run use exactly the game's rules. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Catch = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const UNLOCK = 12;        // opens once level 12 is won (after the first session and the Comet Shower)
  const SPARKS = 18;        // sparks for one round (about six plays of a level)
  const CAP = 2;            // rounds kept at most, so a long break is never wasted
  const COMETS = 3;         // comets in one round
  const STARS = 12;         // wish stars on a board
  const SHARDS = 12;        // stars for one Long Sight: one full board's worth
  const SWEEP_DUST = 25;    // stardust for catching every star in one round

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function fresh() { return { sparks: 0, rounds: 0, shards: 0, seen: false, n: 0, best: 0, sweeps: 0, earnedSight: 0 }; }

  function open(save) { return save.unlocked > UNLOCK; }

  /* After a level ends: one spark per comet flown. Returns what changed, for the cards. */
  function addSparks(save, comets) {
    if (!save.catch) save.catch = fresh();
    const c = save.catch;
    if (!open(save) || comets <= 0) return null;
    const before = c.rounds;
    c.sparks += comets;
    while (c.sparks >= SPARKS && c.rounds < CAP) { c.sparks -= SPARKS; c.rounds++; }
    if (c.rounds >= CAP) c.sparks = Math.min(c.sparks, SPARKS - 1);
    return { added: comets, sparks: c.sparks, rounds: c.rounds, ready: c.rounds > before };
  }

  /* A board for round n. The planets come from one of four shapes (set by n, with a seeded
     jitter); the stars are then laid along three real flights through that field, so every board
     can be swept with three comets, and one good flight catches about four stars. */
  function board(n, Sim) {
    Sim = Sim || (typeof require === 'function' ? require('./sim.js') : root.SH.Sim);
    const r = rng(7919 * (n + 1));
    const j = (v, a) => v + (r() * 2 - 1) * a;
    const shape = n % 4;
    const planets = [];
    if (shape === 0) planets.push({ x: j(180, 24), y: j(300, 24), r: 28, m: 3.4, look: 2 });
    else if (shape === 1) planets.push({ x: j(100, 10), y: j(310, 24), r: 24, m: 2.6, look: 1 }, { x: j(260, 10), y: j(250, 24), r: 24, m: 2.6, look: 3 });
    else if (shape === 2) planets.push({ x: j(180, 16), y: j(240, 20), r: 26, m: 3.0, look: 4 }, { x: j(180, 30), y: j(430, 10), r: 20, m: -1.6, look: 5 });
    else planets.push({ x: j(110, 14), y: j(260, 20), r: 22, m: 2.4, look: 1 }, { x: j(250, 14), y: j(380, 20), r: 22, m: -2.0, look: 5 });
    const base = { id: 'catch', name: 'Starcatch', look: 'catch', start: { x: 180, y: 585 }, portal: { x: -999, y: -999, r: 0 }, hoops: [], planets, dust: [] };
    const L = Sim.prepare(base);
    // three long, curved flights that stay on the board, each in a different direction
    const stars = [], flights = [];
    const far = (x, y) => stars.every((s) => (s.x - x) ** 2 + (s.y - y) ** 2 > 34 * 34);
    const sectors = [[-170, -115], [-115, -65], [-65, -10]];
    for (const [lo, hi] of sectors) {
      let pick = null, bestLen = 0;
      for (let k = 0; k < 60; k++) {
        const a = lo + r() * (hi - lo), p = 0.15 + r() * 0.7;
        const res = Sim.simulate(L, a, p, { record: true });
        const path = res.path; let len = 0, turn = 0;
        for (let i = 2; i + 1 < path.length; i += 2) len += Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1]);
        const inside = path.filter((v, i) => i % 2 ? (v > 70 && v < 530) : (v > 26 && v < 334)).length / path.length;
        const score = Math.min(len, 900) * inside;
        if (score > bestLen) { bestLen = score; pick = { a, p, path }; }
      }
      if (!pick) continue;
      flights.push({ angle: pick.a, power: pick.p });
      // four stars on this flight, spaced along its usable part
      const pts = []; for (let i = 0; i + 1 < pick.path.length; i += 2) { const x = pick.path[i], y = pick.path[i + 1]; if (y > 80 && y < 520 && x > 26 && x < 334) pts.push({ x, y }); }
      let placed = 0;
      for (let f = 0.12; f < 1 && placed < STARS / 3; f += 0.04) {
        const q = pts[Math.floor(f * (pts.length - 1))];
        if (q && far(q.x, q.y)) { stars.push({ x: q.x, y: q.y }); placed++; f += 0.14; }
      }
    }
    base.dust = stars.slice(0, STARS);
    base.flights = flights; // the three flights the stars were laid on (tests and economy run)
    return base;
  }

  /* A round is over: shards from the stars caught, Long Sight from full shards, stardust on a
     clean sweep. Returns what it paid, for the card. */
  function finish(save, caught, total) {
    if (!save.catch) save.catch = fresh();
    const c = save.catch;
    c.rounds = Math.max(0, c.rounds - 1); c.n++;
    c.best = Math.max(c.best, caught);
    c.shards += caught;
    let sight = 0;
    while (c.shards >= SHARDS) { c.shards -= SHARDS; sight++; }
    save.longSight += sight; c.earnedSight += sight;
    const sweep = total > 0 && caught >= total;
    if (sweep) { save.dust += SWEEP_DUST; c.sweeps++; }
    return { caught, sight, shards: c.shards, sweep, dust: sweep ? SWEEP_DUST : 0 };
  }

  return { UNLOCK, SPARKS, CAP, COMETS, STARS, SHARDS, SWEEP_DUST, fresh, open, addSparks, board, finish, rng };
});
