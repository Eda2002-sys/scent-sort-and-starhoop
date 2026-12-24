/* Economy and side-event simulation: what does the meta pay and ask over a week of play?

   Simulated players (tools/player.js, the round 9 casual and good profiles) play the real
   levels in order, a few sessions a day for 7 days, through the real progression rules
   (js/meta.js finishLevel, Meteor Run, Comet Shower, Long Sight). Every stardust earned is
   logged by source, every spend by item, and the day and level each system first opens.

   HYPOTHESIS (labelled in the output):
   - Session size: a casual player plays 10 levels a day (two sessions of 5), a good one 18.
   - A player who fails a level twice in a row uses a Long Sight if they own one, or buys one
     when they have the stardust (the fail card offers both). Long Sight makes the preview
     2.2 times longer for that play, as in the game.
   - Comet Shower shots: a casual player lands on x1/x2/x3/x10 pads or misses with the
     probabilities in SHOWER_ODDS (the board is fixed, so these are judgement, not measured).

   Run: node tools/economy.js [--players 30] [--days 7] [--json out.json]
   Deterministic: seeded random numbers, so every run gives the same table. */
'use strict';
const LEVELS = require('../js/levels.js');
const Sim = require('../js/sim.js');
const { PROFILES, attempt, rng } = require('./player.js');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
// --meta path: run the week under another copy of the rules (for a before and after table)
const Meta = require(arg('meta', '../js/meta.js').replace(/^(?!\.|\/)/, require('path').resolve('.') + '/'));
const PLAYERS = +arg('players', 30), DAYS = +arg('days', 7);
const PER_DAY = { casual: 10, good: 18 };
const SHOWER_ODDS = {
  casual: [[0.30, 0], [0.30, 1], [0.20, 2], [0.12, 3], [0.08, 10]],
  good: [[0.15, 0], [0.25, 1], [0.25, 2], [0.20, 3], [0.15, 10]],
};
const prepared = LEVELS.map((l) => Sim.prepare(l));

function showerShot(r, odds) {
  let x = r(), acc = 0;
  for (const [p, m] of odds) { acc += p; if (x < acc) return 5 * m; }
  return 0;
}

// Hooks so a new side system can plug into the same week (see SIDE below)
const SIDE = [];
function addSide(sys) { SIDE.push(sys); }

function playerWeek(profile, seed) {
  const prof = PROFILES[profile], r = rng(seed);
  const save = Meta.fresh();
  const log = { earned: {}, spent: {}, opened: {}, plays: 0, wins: 0, fails: 0, lsUsed: 0, lsBought: 0,
    runsDone: 0, showers: 0, showerShots: 0, perDay: [], idleDust: [], side: {} };
  const earn = (src, n) => { if (n > 0) log.earned[src] = (log.earned[src] || 0) + n; };
  const spend = (what, n) => { log.spent[what] = (log.spent[what] || 0) + n; };
  const open = (what, day) => { if (!log.opened[what]) log.opened[what] = { day: day + 1, level: Math.min(save.unlocked, LEVELS.length) }; };
  const mem = {};
  let failRow = 0;
  for (const sys of SIDE) sys.init && sys.init(save, log);
  for (let day = 0; day < DAYS; day++) {
    for (const sys of SIDE) sys.newDay && sys.newDay(save, log, day);
    for (let n = 0; n < PER_DAY[profile]; n++) {
      if (save.unlocked > LEVELS.length) break;
      // HYPOTHESIS: a player stuck three plays in a row goes back to polish an earlier level
      // 40% of the time (the lowest star count, not Hard), then returns to the new level
      let id = save.unlocked;
      if (failRow >= 3 && r() < 0.4) {
        let low = null; for (let k = 1; k < save.unlocked; k++) { const st = save.stars[k] || 0; if (st && st < 3 && !prepared[k - 1].hard && (!low || st < (save.stars[low] || 0))) low = k; }
        if (low) id = low;
      }
      const L = prepared[id - 1];
      if (Meta.canStartRun(save, L)) { Meta.startRun(save); open('Meteor Run', day); }
      // Long Sight after two failed plays in a row
      let ls = false;
      if (failRow >= 2) {
        if (save.longSight > 0) { save.longSight--; ls = true; log.lsUsed++; }
        else if (save.dust >= Meta.LONGSIGHT_PRICE) { Meta.buyLongSight(save); spend('Long Sight', Meta.LONGSIGHT_PRICE); log.lsBought++; save.longSight--; ls = true; log.lsUsed++; }
      }
      mem[id] = mem[id] || { bestSeen: null, misses: 0 };
      mem[id].win = null;
      const shot = attempt(L, prof, r, ls ? { preview: Sim.PREVIEW_T * 2.2 } : {}, mem[id]);
      log.plays++;
      const dustBefore = save.dust, runBefore = save.run.wins;
      const res = Meta.finishLevel(save, L, !!shot, shot || 3, shot ? mem[id].win.dust : 0);
      earn('level pickups', res.dust || 0);
      if (save.run.wins > runBefore) { earn('Meteor Run', res.run.reward); log.runsDone++; }
      if (res.gift) open('Long Sight gift', day);
      if (res.constellation) open('Constellation ' + res.constellation.name, day);
      if (res.shower) open('Comet Shower meter', day);
      if (res.replay) { log.replays = (log.replays || 0) + 1; if (res.run && res.run.polish) log.polish = (log.polish || 0) + 1; }
      else if (shot) { log.wins++; failRow = 0; } else { log.fails++; failRow++; }
      for (const sys of SIDE) sys.afterLevel && sys.afterLevel(save, log, res, L, { shot, day, r, profile, earn, spend, open });
      // a full shower is played right away (the card's primary button)
      if (res.shower && res.shower.open) {
        open('Comet Shower', day); log.showers++;
        while (save.shower.shots > 0) { Meta.spendShowerShot(save); log.showerShots++; const g = showerShot(r, SHOWER_ODDS[profile]); save.dust += g; save.shower.total += g; earn('Comet Shower', g); }
      }
    }
    for (const sys of SIDE) sys.endDay && sys.endDay(save, log, day, { r, profile, earn, spend, open });
    log.stuckDays = (log.stuckDays || 0) + ((log.perDay.length && log.perDay[log.perDay.length - 1].level === Math.min(save.unlocked, LEVELS.length + 1) - 1) ? 1 : 0);
    log.perDay.push({ day: day + 1, level: Math.min(save.unlocked, LEVELS.length + 1) - 1, dust: save.dust, longSight: save.longSight });
  }
  log.endDust = save.dust; log.reached = save.unlocked - 1; log.longSightLeft = save.longSight;
  log.threeStars = Object.values(save.stars).filter((s) => s === 3).length;
  log.constellations = save.constellations.length;
  log.side = log.side || {};
  return log;
}

function summarize(profile) {
  const logs = [];
  for (let i = 0; i < PLAYERS; i++) logs.push(playerWeek(profile, 9001 + i * 31 + (profile === 'good' ? 5 : 0)));
  const avg = (f) => logs.reduce((a, l) => a + f(l), 0) / logs.length;
  const med = (f) => { const v = logs.map(f).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  const srcs = [...new Set(logs.flatMap((l) => Object.keys(l.earned)))];
  const items = [...new Set(logs.flatMap((l) => Object.keys(l.spent)))];
  const opens = [...new Set(logs.flatMap((l) => Object.keys(l.opened)))];
  const earnedAll = avg((l) => Object.values(l.earned).reduce((a, b) => a + b, 0));
  const spentAll = avg((l) => Object.values(l.spent).reduce((a, b) => a + b, 0));
  const out = {
    profile, players: PLAYERS, days: DAYS,
    levelReached: med((l) => l.reached), winRate: avg((l) => l.wins / Math.max(1, l.wins + l.fails)),
    earned: Object.fromEntries(srcs.map((s) => [s, Math.round(avg((l) => l.earned[s] || 0))])),
    spent: Object.fromEntries(items.map((s) => [s, Math.round(avg((l) => l.spent[s] || 0))])),
    earnedTotal: Math.round(earnedAll), spentTotal: Math.round(spentAll),
    spentShare: earnedAll ? +(spentAll / earnedAll).toFixed(2) : 0,
    endDust: Math.round(avg((l) => l.endDust)),
    longSightUsed: +avg((l) => l.lsUsed).toFixed(1), longSightBought: +avg((l) => l.lsBought).toFixed(1), longSightLeft: +avg((l) => l.longSightLeft).toFixed(1),
    runsDone: +avg((l) => l.runsDone).toFixed(1), showers: +avg((l) => l.showers).toFixed(1),
    stuckDays: +avg((l) => l.stuckDays || 0).toFixed(1), replays: +avg((l) => l.replays || 0).toFixed(1), polishRunSteps: +avg((l) => l.polish || 0).toFixed(1),
    threeStars: Math.round(avg((l) => l.threeStars)), constellations: +avg((l) => l.constellations).toFixed(1),
    opened: Object.fromEntries(opens.map((o) => { const hit = logs.filter((l) => l.opened[o]); return [o, { share: +(hit.length / logs.length).toFixed(2), day: hit.length ? med((l) => (l.opened[o] || { day: 99 }).day) : null, level: hit.length ? med((l) => (l.opened[o] || { level: 99 }).level) : null }]; })),
    perDay: Array.from({ length: DAYS }, (_, d) => ({ day: d + 1, level: med((l) => l.perDay[d].level), dust: Math.round(avg((l) => l.perDay[d].dust)) })),
    side: {},
  };
  for (const sys of SIDE) if (sys.summary) out.side[sys.name] = sys.summary(logs, avg, med);
  return out;
}

function run() {
  const res = ['casual', 'good'].map(summarize);
  for (const s of res) {
    console.log('\n== ' + s.profile + ' player, ' + s.players + ' players x ' + s.days + ' days (HYPOTHESIS: ' + PER_DAY[s.profile] + ' plays a day) ==');
    console.log('median level reached ' + s.levelReached + ', win rate ' + (s.winRate * 100).toFixed(0) + '%, days with no new level ' + s.stuckDays);
    console.log('stardust earned ' + s.earnedTotal + ' ' + JSON.stringify(s.earned));
    console.log('stardust spent  ' + s.spentTotal + ' ' + JSON.stringify(s.spent) + ' (' + Math.round(s.spentShare * 100) + '% of earned)');
    console.log('stardust left at the end ' + s.endDust + ', Long Sight used ' + s.longSightUsed + ' (bought ' + s.longSightBought + ', left ' + s.longSightLeft + ')');
    console.log('replays ' + s.replays + ' (Meteor Run steps from new best stars ' + s.polishRunSteps + '), Meteor Runs finished ' + s.runsDone + ', Comet Showers ' + s.showers + ', 3-star levels ' + s.threeStars + ', constellations ' + s.constellations);
    console.log('opens (share of players, median day and level): ' + Object.entries(s.opened).map(([k, v]) => k + ' ' + Math.round(v.share * 100) + '% d' + v.day + ' L' + v.level).join('; '));
    console.log('per day (median level, mean dust): ' + s.perDay.map((d) => 'd' + d.day + ' L' + d.level + ' ' + d.dust).join(' | '));
    for (const [k, v] of Object.entries(s.side)) console.log(k + ': ' + JSON.stringify(v));
  }
  const at = process.argv.indexOf('--json');
  if (at > 0) require('fs').writeFileSync(process.argv[at + 1], JSON.stringify(res, null, 1));
  return res;
}

/* Starcatch (D63), on unless --no-catch. Sparks come from every comet flown on a new level
   (the game's rule, js/starcatch.js addSparks). A ready round is played at once (it opens by
   itself and sits on the fail card). The player aims each of the 3 comets the way they aim in a
   level: a number of looks, each judged by how many stars the flight would catch, with an
   error (HYPOTHESIS: 2.5 stars casual, 1.2 good), then the hand's angle and pull noise. */
const Catch = require('../js/starcatch.js');
const CATCH_JUDGE = { casual: 2.5, good: 1.2 };
function catchRound(save, prof, profile, r, gauss) {
  const base = Catch.board(save.catch.n, Sim);
  let left = base.dust.slice(), got = 0;
  for (let k = 0; k < Catch.COMETS && left.length; k++) {
    const L = Sim.prepare(Object.assign({}, base, { dust: left }));
    let top = -1e9, pick = null;
    for (let i = 0; i < prof.looks; i++) {
      const a = -175 + r() * 170, t = 0.1 + r() * 0.9;
      const sc = Sim.simulate(L, a, t * t).dust + gauss(r) * CATCH_JUDGE[profile];
      if (sc > top) { top = sc; pick = { a, t }; }
    }
    const a = pick.a + gauss(r) * prof.aimSd, t = Math.max(0, Math.min(1, pick.t + gauss(r) * prof.pullSd));
    const s = Sim.createShot(L, a, t * t); while (s.status === 'flying') Sim.step(L, s, null);
    const caught = left.filter((d, i) => s.dust[i]); got += caught.length;
    left = left.filter((d, i) => !s.dust[i]);
  }
  return { got, total: base.dust.length };
}
if (!process.argv.includes('--no-catch')) {
  const gaussR = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  addSide({
    name: 'Starcatch',
    init(save, log) { save.catch = Catch.fresh(); log.catch = { rounds: 0, stars: 0, sight: 0, dust: 0, sweeps: 0, firstDay: null }; },
    afterLevel(save, log, res, L, o) {
      const frontier = res.unlockedNext || !o.shot; // a fail is always on the frontier here; a win on it unlocks the next
      if (frontier) Catch.addSparks(save, o.shot || 3);
      while (save.catch.rounds > 0) {
        o.open('Starcatch', o.day);
        if (log.catch.firstDay == null) log.catch.firstDay = o.day + 1;
        const { got, total } = catchRound(save, PROFILES[o.profile], o.profile, o.r, gaussR);
        const f = Catch.finish(save, got, total);
        log.catch.rounds++; log.catch.stars += got; log.catch.sight += f.sight; log.catch.dust += f.dust; log.catch.sweeps += f.sweep ? 1 : 0;
        if (f.dust) o.earn('Starcatch sweep', f.dust);
      }
    },
    summary(logs, avg) {
      const r = avg((l) => l.catch.rounds);
      return { roundsPerWeek: +r.toFixed(1), starsPerRound: r ? +(avg((l) => l.catch.stars) / r).toFixed(1) : 0,
        longSightPerWeek: +avg((l) => l.catch.sight).toFixed(1), sweepsPerWeek: +avg((l) => l.catch.sweeps).toFixed(1), sweepDust: Math.round(avg((l) => l.catch.dust)) };
    },
  });
}

module.exports = { addSide, run, playerWeek };
if (require.main === module) run();
