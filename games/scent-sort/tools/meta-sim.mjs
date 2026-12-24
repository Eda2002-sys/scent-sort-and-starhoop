// Meta economy simulation: drives the real events.js through all 50 levels with a
// casual and a good player, many runs each, and reports what every system pays,
// what the player can spend it on, and how much of it ends up used.
//
//   node tools/meta-sim.mjs            (500 runs per player)
//
// Player model (stated, so the numbers can be argued with):
//   - first-try clear chance per level = the measured casual / good rate in
//     docs/levels-report.txt; a lost attempt is a restart (EV.onFail);
//   - three stars: casual 50 %, good 85 % of wins;
//   - hints wanted per attempt: casual 1 on levels it clears under 90 % of the
//     time, plus 1 more on each retry; good 0.3 on Hard and Super Hard only;
//   - spare flacons wanted: casual on 60 % of retries, good on 10 % of retries;
//   - play days: casual 8 levels a day, good 15; the Morning Post is claimed once
//     a day; Petal Drop is played after every 5 levels and each petal scores the
//     3.1 points, measured by dropping petals in the real garden (12 Dec).
import { readFileSync } from 'node:fs';
import * as EV from '../src/events.js';

const report = readFileSync(new URL('../docs/levels-report.txt', import.meta.url), 'utf8');
const LV = [];
for (const line of report.split('\n')) {
  const m = line.match(/^L(\d+):/);
  if (!m) continue;
  const n = Number(m[1]);
  const c = line.match(/casual (\d+)%/);
  const g = line.match(/good (\d+)%/);
  LV[n - 1] = {
    casual: c ? Number(c[1]) / 100 : 1,
    good: g ? Number(g[1]) / 100 : 1,
    tag: /super/.test(line) ? 'super' : /hard/.test(line) ? 'hard' : null,
    finale: n % 10 === 0,
  };
}

const PLAYERS = {
  casual: { rate: 'casual', three: 0.5, perDay: 8, hintsWanted: (l, retry) => (l.casual < 0.9 ? 1 : 0) + (retry ? 1 : 0), flaconOnRetry: 0.6 },
  good: { rate: 'good', three: 0.85, perDay: 15, hintsWanted: (l) => (l.tag ? 0.3 : 0), flaconOnRetry: 0.1 },
};
const HINTS_PER_LEVEL = 1; // keep in step with main.js
const PTS_PER_PETAL = 3.1;

let seed = 7;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

function run(kind) {
  const P = PLAYERS[kind];
  const save = { level: 0, bottle: 2, stars: {}, ev: null };
  EV.initEvents(save);
  const ev = save.ev;
  ev.bonusHints = 3; // the starting stock main.js gives
  const t = {
    petalsIn: 0, petalsDropped: 0, bonusHintsIn: 0, bonusHintsUsed: 0, freeHintsUsed: 0, freeHintsGiven: 0,
    flaconsIn: 0, flaconsUsed: 0, raceWon: 0, raceLost: 0, nightWon: 0, nightLost: 0, touchFull: 0,
    attempts: 0, bloomRewards: 0, postClaims: 0, firstOpen: {},
  };
  let day = -1;
  let petalsBefore = 0;
  let bottleBefore = save.bottle;
  let bonusBefore = ev.bonusHints;
  const book = () => {
    // Count what arrived since the last look, by watching the save.
    if (ev.petals > petalsBefore) t.petalsIn += ev.petals - petalsBefore;
    if (save.bottle > bottleBefore) t.flaconsIn += save.bottle - bottleBefore;
    if (ev.bonusHints > bonusBefore) t.bonusHintsIn += ev.bonusHints - bonusBefore;
    petalsBefore = ev.petals;
    bottleBefore = save.bottle;
    bonusBefore = ev.bonusHints;
  };
  for (let i = 0; i < 50; i++) {
    save.level = i;
    for (const k of Object.keys(EV.OPENS)) if (t.firstOpen[k] == null && EV.isOpen(save, k)) t.firstOpen[k] = i + 1;
    // A new day: the Morning Post.
    const d = Math.floor(i / P.perDay);
    if (d !== day) {
      day = d;
      if (save.level >= 2) {
        EV.postDue(save); // sets up the post state, as opening the home does
        EV.claimPost(save);
        t.postClaims++;
        book();
      }
    }
    const l = LV[i];
    EV.beforeLevel(save, i, { tag: l.tag, finale: l.finale });
    let won = false;
    let retry = false;
    while (!won) {
      t.attempts++;
      const bon = EV.levelBonuses(save);
      t.freeHintsGiven += bon.hints;
      // Hints: the level's own three, then the event ones, then the stock.
      let want = P.hintsWanted(l, retry);
      want = Math.floor(want) + (rnd() < want % 1 ? 1 : 0);
      const fromLevel = Math.min(want, HINTS_PER_LEVEL);
      const fromBonus = Math.min(want - fromLevel, bon.hints);
      const fromStock = Math.min(want - fromLevel - fromBonus, ev.bonusHints);
      t.freeHintsUsed += fromBonus;
      t.bonusHintsUsed += fromStock;
      ev.bonusHints -= fromStock;
      bonusBefore = ev.bonusHints;
      if (retry && rnd() < P.flaconOnRetry && save.bottle > 0) {
        save.bottle--;
        t.flaconsUsed++;
        bottleBefore = save.bottle;
      }
      const chance = Math.min(1, l[P.rate] + (retry ? 0.25 : 0));
      if (rnd() < chance) {
        won = true;
        const stars = rnd() < P.three ? 3 : 2;
        save.stars[i] = Math.max(save.stars[i] || 0, stars);
        const r = EV.onWin(save, { firstTry: !retry, stars, tag: l.tag });
        if (r.card && /First at the market/.test(r.card.title)) t.raceWon++;
        if (r.card && /sold out first/.test(r.card.title)) t.raceLost++;
        if (r.card && /lighthouse/.test(r.card.title)) t.nightWon++;
        if (r.chips.includes('Lighthouse!')) t.nightWon++;
        if (ev.touch === 3) t.touchFull++;
        if (l.finale) save.bottle += 1;
        EV.payAlbumPages(save);
      } else {
        const card = EV.onFail(save);
        if (card && /lantern went out/.test(card.title)) t.nightLost++;
        retry = true;
      }
      book();
    }
    // Petal Drop every five levels: drop everything, pay the bloom track.
    if (EV.isOpen(save, 'drop') && i % 5 === 4 && ev.petals > 0) {
      t.petalsDropped += ev.petals;
      // Same rule as the garden: a tier pays when one petal's points cross it.
      for (; ev.petals > 0; ev.petals--) {
        const before = ev.bloom;
        ev.bloom += PTS_PER_PETAL;
        for (const b of EV.BLOOM) {
          if (before < b.pts && ev.bloom >= b.pts) {
            t.bloomRewards++;
            ev.bonusHints += b.hint || 0;
            save.bottle += b.flacon || 0;
            if (b.final) {
              ev.bloom -= b.pts;
              ev.bouquets++;
            }
          }
        }
      }
      petalsBefore = 0;
      book();
    }
  }
  t.bouquets = ev.bouquets;
  t.flaconStockEnd = save.bottle;
  t.hintStockEnd = ev.bonusHints;
  t.petalsEnd = ev.petals;
  t.days = day + 1;
  return t;
}

const N = Number(process.argv[2] || 500);
for (const kind of Object.keys(PLAYERS)) {
  const sum = {};
  for (let k = 0; k < N; k++) {
    const t = run(kind);
    for (const [key, v] of Object.entries(t)) if (typeof v === 'number') sum[key] = (sum[key] || 0) + v;
    if (k === 0) sum.firstOpen = t.firstOpen;
  }
  const avg = (key) => Math.round((sum[key] / N) * 10) / 10;
  console.log(`\n${kind} player, ${N} runs of Levels 1 to 50 (${avg('days')} play days, ${avg('attempts')} attempts)`);
  console.log(`  opens at level: ${JSON.stringify(sum.firstOpen)}`);
  console.log(`  petals earned ${avg('petalsIn')}, dropped ${avg('petalsDropped')}, bloom rewards ${avg('bloomRewards')}`);
  console.log(`  stocked hints earned ${avg('bonusHintsIn')}, used ${avg('bonusHintsUsed')}, left ${avg('hintStockEnd')}`);
  console.log(`  event hints at level start: given ${avg('freeHintsGiven')}, used ${avg('freeHintsUsed')}`);
  console.log(`  spare flacons earned ${avg('flaconsIn')}, used ${avg('flaconsUsed')}, left ${avg('flaconStockEnd')}`);
  console.log(`  bouquets in the window ${avg('bouquets')}`);
  console.log(`  Market Day won ${avg('raceWon')}, lost ${avg('raceLost')}; Night Crossing won ${avg('nightWon')}, lost ${avg('nightLost')}; Touch full ${avg('touchFull')} times`);
}
