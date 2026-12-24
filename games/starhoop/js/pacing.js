/* When Starhoop asks for attention. Everything that is not the next level goes through here:
   - after a win at most one extra card, and a known event waits a few wins before it asks again;
   - Home shows two optional activities at most, the rest are one tap away under Activities.
   What a player earned never expires: it waits on Home (shots, rounds, fragments, challenges).
   Pure functions, used by the game, the tests and tools/pacing-sim.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Pacing = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PACE = {
    promoted: 2,   // optional activities shown on Home at the same time
    gap: 3         // wins between two event cards that open by themselves
  };

  /* The one card that may follow a win card, or null. res: what Meta.finishLevel returned;
     visit: { catchNudged } for this page visit. Remembers what still waits in the save. */
  function nextCard(save, res, visit) {
    if (res.shower && res.shower.open) save.shower.announce = true;
    if (res.constellation) return 'constellation';
    const rested = save.wins - (isFinite(save.toldAt) ? save.toldAt : -99) >= PACE.gap;
    let card = null;
    if (save.shower.announce && save.shower.shots > 0 && (rested || !save.shower.seen)) card = 'shower';
    else if (save.catch && save.catch.rounds > 0 && !visit.catchNudged && (rested || !save.catch.seen)) card = 'catch';
    if (card) save.toldAt = save.wins;
    return card;
  }

  /* Which activities Home shows. offers: [{ id, open, ready, running, fresh }] in a fixed order.
     Something earned and waiting comes first, then something started, then something new. */
  function promote(offers) {
    const rank = (o) => !o.open ? 0 : o.ready ? 4 : o.running ? 3 : o.fresh ? 2 : 1;
    return offers.map((o, i) => ({ o, i, r: rank(o) })).sort((a, b) => b.r - a.r || a.i - b.i)
      .slice(0, PACE.promoted).map((x) => x.o.id);
  }
  return { PACE, nextCard, promote };
});
