/* Starhoop progression: save data, stars, stardust, constellations,
   Comet Shower and Meteor Run. Pure functions so the tests can run them. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Meta = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COMETS = 3;                 // tries per level
  const SHOWER_UNLOCK = 8;          // Comet Shower opens after this level is won
  const SHOWER_FULL = 5;            // charges to fill the meter
  const SHOWER_SHOTS = 3;           // shots a full meter gives
  const SHOWER_CARRY_CAP = 9;       // unused shots kept, at most
  const RUN_UNLOCK = 16;            // Meteor Run starts from this level on
  const RUN_LEN = 5;                // wins in a row to finish a run
  const LONGSIGHT_PRICE = 40;       // stardust
  const LONGSIGHT_GIFT_AT = 10;     // first Hard level gives two for free

  const CONSTELLATIONS = [
    { name: 'Kite', trail: 'rose', from: 1 },
    { name: 'Whale', trail: 'aurora', from: 11 },
    { name: 'Fox', trail: 'ember', from: 21 },
    { name: 'Lantern', trail: 'violet', from: 31 },
    { name: 'Hoop', trail: 'prism', from: 41 }
  ];
  const TRAILS = {
    comet: { name: 'Comet', colors: ['#7ff6ff', '#2bb8ff'] },
    rose: { name: 'Rose', colors: ['#ffb3dc', '#ff4fa3'] },
    aurora: { name: 'Aurora', colors: ['#b8ffd9', '#2ee6a0'] },
    ember: { name: 'Ember', colors: ['#ffd0a8', '#ff6b3d'] },
    violet: { name: 'Violet', colors: ['#e2d1ff', '#9d6bff'] },
    prism: { name: 'Prism', colors: ['#ffffff', 'prism'] }
  };

  function fresh() {
    return {
      v: 1, unlocked: 1, stars: {}, dust: 0, longSight: 0, giftedLongSight: false,
      trail: 'comet', trails: ['comet'], constellations: [],
      streak: 0, bestStreak: 0,
      shower: { charge: 0, shots: 0, total: 0, seen: false },
      run: { active: false, stage: 0, wins: 0, seen: false },
      tips: {}, plays: 0, wins: 0, fails: 0, dustBest: {},
      settings: { sound: true, haptics: true }
    };
  }

  function load(raw) {
    try {
      const s = JSON.parse(raw);
      if (!s || s.v !== 1) return fresh();
      const f = fresh();
      return Object.assign(f, s, {
        shower: Object.assign(f.shower, s.shower), run: Object.assign(f.run, s.run),
        settings: Object.assign(f.settings, s.settings)
      });
    } catch (e) { return fresh(); }
  }

  function starsFor(cometsUsed) { return Math.max(1, 4 - cometsUsed); }

  function constellationOf(levelId) { return Math.floor((levelId - 1) / 10); }

  function totalStars(save) { return Object.values(save.stars).reduce((a, b) => a + b, 0); }

  /* Called when a level ends. level: the level object; won: true or false;
     cometsUsed: 1 to 3; dust: stardust picked up on the winning flight.
     Returns what happened, for the result card. The save is changed in place. */
  function finishLevel(save, level, won, cometsUsed, dust) {
    const out = { won, stars: 0, newBest: false, dust: 0, unlockedNext: false,
      shower: null, run: null, constellation: null, gift: null };
    save.plays++;
    // a replay of a cleared level: stars can improve, but it pays only stardust never
    // found there before and it does not move the events (no farming an easy level)
    // (a level counts as cleared once it has a star; "Unlock all levels" opens levels
    // without clearing them, so their first clears still move the events)
    const replay = !!save.stars[level.id];
    out.replay = replay;
    if (won) {
      save.wins++;
      const stars = starsFor(cometsUsed);
      out.stars = stars;
      if ((save.stars[level.id] || 0) < stars) { save.stars[level.id] = stars; out.newBest = true; }
      if (!save.dustBest) save.dustBest = {};
      const best = save.dustBest[level.id] || 0, got = dust || 0;
      const gain = Math.max(0, got - best);
      if (got > best) save.dustBest[level.id] = got;
      save.dust += gain; out.dust = gain; out.dustFound = got;
      if (level.id >= save.unlocked) { save.unlocked = level.id + 1; out.unlockedNext = true; }
      if (!replay) { save.streak++; save.bestStreak = Math.max(save.bestStreak, save.streak); }

      // a constellation is done when all ten of its levels have a star
      const c = constellationOf(level.id);
      if (c < CONSTELLATIONS.length && !save.constellations.includes(c)) {
        let all = true;
        for (let i = 1; i <= 10; i++) if (!save.stars[c * 10 + i]) { all = false; break; }
        if (all) {
          save.constellations.push(c);
          const trail = CONSTELLATIONS[c].trail;
          if (!save.trails.includes(trail)) save.trails.push(trail);
          out.constellation = { index: c, name: CONSTELLATIONS[c].name, trail };
        }
      }
      if (level.id === LONGSIGHT_GIFT_AT && !save.giftedLongSight) {
        save.giftedLongSight = true; save.longSight += 2; out.gift = { longSight: 2 };
      }
    } else {
      save.fails++;
      if (!replay) save.streak = 0;
    }
    out.shower = replay ? (level.id >= SHOWER_UNLOCK || save.unlocked > SHOWER_UNLOCK ? { charge: save.shower.charge, added: 0, open: false, replay: true } : null) : chargeShower(save, level, won);
    // a replay moves Meteor Run only when it earns a new best star count (at most twice a level,
    // so nothing can be farmed): a player stuck on a hard level can still keep a run alive by
    // polishing earlier stars (D64). A failed replay never steps the run back.
    const polish = replay && won && out.newBest;
    out.run = replay && !polish ? (save.run.active ? { before: save.run.stage, stage: save.run.stage, done: false, reward: 0, stepBack: false, replay: true } : null) : advanceRun(save, level, won);
    if (polish && out.run) out.run.polish = true;
    return out;
  }

  /* Comet Shower: wins charge it (two charges on a streak of 3 or more).
     A full meter becomes shots and the event opens by itself. */
  function chargeShower(save, level, won) {
    if (level.id < SHOWER_UNLOCK && save.unlocked <= SHOWER_UNLOCK) return null;
    if (!won) return { charge: save.shower.charge, added: 0, open: false };
    if (save.shower.shots >= SHOWER_CARRY_CAP) return {charge:save.shower.charge, added:0, open:false, full:true};
    const added = save.streak >= 3 ? 2 : 1;
    save.shower.charge += added;
    let open = false;
    if (save.shower.charge >= SHOWER_FULL) {
      save.shower.charge -= SHOWER_FULL;
      save.shower.shots = Math.min(SHOWER_CARRY_CAP, save.shower.shots + SHOWER_SHOTS);
      open = true;
    }
    return { charge: save.shower.charge, added, open, shots: save.shower.shots };
  }

  /* Meteor Run: 5 wins in a row. It only starts on a level that is not Hard,
     and a fail steps back one stage instead of ending the run. */
  function canStartRun(save, level) {
    return !save.run.active && level.id >= RUN_UNLOCK && !level.hard && !save.stars[level.id];
  }

  function startRun(save) { save.run.active = true; save.run.stage = 0; save.run.backOn = 0; }

  function advanceRun(save, level, won) {
    const r = save.run;
    if (!r.active) return null;
    const before = r.stage;
    // a fail steps back once per level: retrying the same hard level never costs a second stage (D64)
    let back = false;
    if (won) { r.stage++; r.backOn = 0; }
    else if (r.backOn !== level.id) { back = r.stage > 0; r.stage = Math.max(0, r.stage - 1); r.backOn = level.id; }
    let done = false, reward = 0;
    if (r.stage >= RUN_LEN) {
      done = true; reward = 80; save.dust += reward; r.wins++;
      r.active = false; r.stage = 0;
    }
    return { before, stage: done ? RUN_LEN : r.stage, done, reward, stepBack: back };
  }

  function spendShowerShot(save) {
    if (save.shower.shots <= 0) return false;
    save.shower.shots--; return true;
  }

  function buyLongSight(save) {
    if (save.dust < LONGSIGHT_PRICE) return false;
    save.dust -= LONGSIGHT_PRICE; save.longSight++; return true;
  }

  return { COMETS, SHOWER_UNLOCK, SHOWER_FULL, SHOWER_SHOTS, SHOWER_CARRY_CAP, RUN_UNLOCK, RUN_LEN,
    LONGSIGHT_PRICE, LONGSIGHT_GIFT_AT, CONSTELLATIONS, TRAILS,
    fresh, load, starsFor, constellationOf, totalStars, finishLevel, chargeShower,
    canStartRun, startRun, advanceRun, spendShowerShot, buyLongSight };
});
