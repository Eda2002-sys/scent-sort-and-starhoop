/* Simulated players: how often does a person, not a solver, clear each level?

   The aim window (tools/analyze.js) says how precise the winning shot is. It does not say
   whether a person can FIND that shot. This player only knows what a real player sees:

   1. The dotted preview. Before a shot the player sweeps the finger and looks at a number
      of previews (the first 0.3 s of flight). Each preview is judged the way a person reads
      it: did it pass a hoop, and how close does it end to the next hoop (or to the beacon).
   2. Their own past flights. After a miss the whole flight stays on the board as a faint
      line, so the next shot is a small correction near the best shot so far. The player
      judges those nearby aims by the full flight, with a judgement error that grows with
      the distance from the shot they actually saw.
   The preview length is the level's own: Sim.PREVIEW_T times level.guide (D55).
   3. The game's own help: gold dots after misses on early levels (the same rule as
      js/game.js, D47), and for a good player fine aim on levels 40 and later (D51).

   Then the hand adds noise: an angle error and a pull-length error.
   The profile numbers are HYPOTHESIS: a casual player and a good player, set from the
   persona playtests (round 7) and the 2 to 3 px finger roll measured in round 8.
   Deterministic: a seeded random generator, so every run gives the same table. */
'use strict';
const Sim = require('../js/sim.js');

const PROFILES = {
  casual: { looks: 20, fixes: 8, fixRange: 6, aimSd: 2.0, pullSd: 0.06, judgeSd: 35, fine: false },
  good:   { looks: 80, fixes: 30, fixRange: 4, aimSd: 0.9, pullSd: 0.03, judgeSd: 10, fine: true }
};
const COMETS = 3, HINT_UNTIL = 12, FIRST_HARD = 10;

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }

// the thing the player is steering for: the next hoop not yet lit (in order), else the beacon
function goal(L, s) {
  for (let i = 0; i < L.hoops.length; i++) {
    const h = L.hoops[i];
    if (s.lit[i]) continue;
    if (h.order && h.order !== s.nextOrder) continue;
    return h;
  }
  return L.portal;
}
// how a person reads a flight (or the first part of one): hoops lit count most, then how
// close the path came to the next goal; a crash seen in the preview looks bad
function readFlight(L, angle, power, seconds) {
  const s = Sim.createShot(L, angle, power);
  const steps = Math.round(seconds / Sim.DT);
  let best = 1e9, g = goal(L, s), lit = 0;
  for (let i = 0; i < steps && s.status === 'flying'; i++) {
    Sim.step(L, s, null);
    if (s.litCount !== lit) { lit = s.litCount; g = goal(L, s); best = 1e9; }
    const d = Math.hypot(s.x - g.x, s.y - g.y);
    if (d < best) best = d;
  }
  if (s.status === 'won') return { score: 1000, won: true };
  const crashed = s.status === 'lost' && s.reason !== 'drift' && s.reason !== 'out';
  return { score: s.litCount * 100 - Math.min(best, 400) * 0.25 - (crashed && seconds < 1 ? 60 : 0), won: false };
}

/* One sitting: up to `tries` plays of three comets. As in the game, "Try again" keeps the
   faint lines and the hint state (js/game.js failCard), so what was learnt carries over.
   Returns the try that cleared (1, 2, 3) and the comets used, or 0. */
function sitting(L, prof, r, opts, tries) {
  const mem = { bestSeen: null, misses: 0 };
  for (let k = 1; k <= tries; k++) {
    const shot = attempt(L, prof, r, opts, mem);
    if (shot) return { tryNo: k, comets: (k - 1) * COMETS + shot };
  }
  return { tryNo: 0, comets: tries * COMETS };
}

function attempt(L, prof, r, opts, mem) {
  const id = L.id, hard = L.hard;
  const fine = prof.fine && id >= 40;
  const aimSd = prof.aimSd * (fine ? 0.5 : 1), pullSd = prof.pullSd * (fine ? 0.5 : 1);
  const hintsOn = opts.hints !== false;
  let bestSeen = mem.bestSeen, misses = mem.misses;
  for (let shot = 1; shot <= COMETS; shot++) {
    let intent = null;
    // gold dots: the start of the winning path is shown (same rule as the game)
    const need = id <= 5 ? 1 : 2;
    const hinted = hintsOn && L.witness && misses >= need && id <= HINT_UNTIL && (!hard || id === FIRST_HARD);
    if (hinted) intent = { a: L.witness.angle, t: Math.sqrt(L.witness.power) };
    else if (!bestSeen) {
      // first look: sweep the finger, read the short previews, keep the best looking one
      let top = -1e9;
      for (let k = 0; k < prof.looks; k++) {
        const a = -170 + r() * 160, t = 0.08 + r() * 0.9;
        const sc = readFlight(L, a, t * t, (opts.preview || Sim.PREVIEW_T) * (L.guide || 1)).score + gauss(r) * 8;
        if (sc > top) { top = sc; intent = { a, t }; }
      }
    } else {
      // a correction near the best flight so far, judged by the whole flight with an error
      // that grows with the distance from what was actually seen
      // when no hoop lit yet the miss says "try something else", not "nudge it": a wider search
      const lost = bestSeen.score < 50, range = prof.fixRange * (lost ? 4 : 1), dtR = lost ? 0.3 : 0.12;
      let top = bestSeen.score + gauss(r) * prof.judgeSd * 0.3; intent = { a: bestSeen.a, t: bestSeen.t };
      for (let k = 0; k < prof.fixes; k++) {
        const da = (r() * 2 - 1) * range, dt = (r() * 2 - 1) * dtR;
        const a = bestSeen.a + da, t = Math.max(0, Math.min(1, bestSeen.t + dt));
        const far = Math.abs(da) / prof.fixRange + Math.abs(dt) / 0.12;
        // farther from any flight actually seen, the guess is worse
        const sc = readFlight(L, a, t * t, 12).score + gauss(r) * prof.judgeSd * far;
        if (sc > top) { top = sc; intent = { a, t }; }
      }
    }
    // the hand
    const a = intent.a + gauss(r) * aimSd;
    const t = Math.max(0, Math.min(1, intent.t + gauss(r) * pullSd));
    const res = Sim.simulate(L, a, t * t);
    if (res.status === 'won') { mem.win = res; return shot; } // the winning flight (stardust picked up) for tools/economy.js
    misses++; mem.misses = misses;
    const seen = readFlight(L, a, t * t, 12);
    if (!bestSeen || seen.score > bestSeen.score) bestSeen = { a, t, score: seen.score };
    mem.bestSeen = bestSeen;
  }
  return 0;
}

/* Plays one level `runs` times with a profile. Returns the clear rate (cleared within three
   comets) and the mean comets used on a clear. */
function play(level, profileName, runs, opts) {
  const L = Sim.prepare(level);
  const prof = PROFILES[profileName];
  const r = rng(1000003 * level.id + (profileName === 'good' ? 7 : 1));
  let try1 = 0, try3 = 0, used = 0;
  for (let i = 0; i < runs; i++) {
    const s = sitting(L, prof, r, opts || {}, 3);
    if (s.tryNo === 1) try1++;
    if (s.tryNo) { try3++; used += s.comets; }
  }
  // clear: cleared on the first play (three comets); within3: within three plays (nine
  // comets, learning carried over); comets: mean comets spent by those who cleared
  return { clear: try1 / runs, within3: try3 / runs, comets: try3 ? used / try3 : null };
}

module.exports = { play, PROFILES, sitting, attempt, rng };

if (require.main === module) {
  const LEVELS = require(process.env.LEVELS || '../js/levels.js');
  const runs = +(process.argv[2] || 300);
  const out = [];
  for (const l of LEVELS) {
    const po = { preview: +process.env.PREVIEW || 0 }; const c = play(l, 'casual', runs, po), g = play(l, 'good', runs, po);
    out.push({ id: l.id, name: l.name, hard: l.hard || '', casual: +c.clear.toFixed(3), casual3: +c.within3.toFixed(3), good: +g.clear.toFixed(3), good3: +g.within3.toFixed(3), casualComets: c.comets && +c.comets.toFixed(2), goodComets: g.comets && +g.comets.toFixed(2) });
    process.stdout.write(l.id + ' ');
  }
  console.log();
  console.log(JSON.stringify(out));
}
