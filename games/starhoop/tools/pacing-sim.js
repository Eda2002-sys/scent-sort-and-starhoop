/* Four weeks of made-up players against the real rules: node tools/pacing-sim.js
   It counts cards, offers and rewards. The clear rates are assumptions, so it finds clashes and
   piles of unused rewards. It says nothing about fun or about how many people come back. */
'use strict';
const LEVELS = require('../js/levels.js'), Meta = require('../js/meta.js'), Catch = require('../js/starcatch.js'), P = require('../js/pacing.js');
const PLAYERS = [
  { name: 'New, every day', from: 1, plays: () => 5, clear: 0.6 },
  { name: 'Casual, weekends', from: 1, plays: (d) => (d % 7 > 4 ? 8 : 0), clear: 0.55 },
  { name: 'Highly engaged', from: 1, plays: () => 20, clear: 0.85 },
  { name: 'Back after 12 days', from: 24, plays: (d) => (d > 2 && d < 15 ? 0 : 8), clear: 0.65 },
];
function month(p, seed, rule) {
  let s = seed * 7919 + 1; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const save = Object.assign(Meta.fresh(), { catch: Catch.fresh() });
  for (let i = 1; i < p.from; i++) { save.stars[i] = 2; save.unlocked = i + 1; save.wins++; }
  const t = { wins: 0, cards: 0, most: 0, row: 0, rowMost: 0, dust: 0, spent: 0, sight: 0, used: 0, done: null, lost: 0, days: 0 };
  for (let d = 0; d < 28; d++) {
    const n = p.plays(d); if (!n) continue;
    t.days++; const visit = { catchNudged: false };
    const held = save.shower.shots + save.catch.rounds * 10 + save.dust;
    if (t.last != null && held < t.last) t.lost++;
    for (let k = 0; k < n; k++) {
      let id = 1; while (id <= 50 && save.stars[id]) id++;
      if (id > 50) { if (t.done == null) t.done = d + 1; break; }
      const L = LEVELS[id - 1];
      if (Meta.canStartRun(save, L)) Meta.startRun(save);
      const helped = save.longSight > 0 && L.hard && r() < 0.6; if (helped) { save.longSight--; t.used++; }
      const won = r() < p.clear * (L.hard ? 0.7 : 1) + (helped ? 0.2 : 0), comets = won ? 1 + Math.floor(r() * 3) : 3, before = save.dust;
      const res = Meta.finishLevel(save, L, won, comets, won ? Math.floor(r() * 4) : 0); t.dust += save.dust - before;
      Catch.addSparks(save, comets);
      if (!won) { if (!save.longSight && L.hard && Meta.buyLongSight(save)) { t.spent += 40; t.sight++; } continue; }
      t.wins++;
      let card;
      if (rule === 'now') card = P.nextCard(save, res, visit);
      else card = res.constellation ? 'constellation' : (res.shower && res.shower.open) || (save.shower.announce && save.shower.shots > 0) ? 'shower' : save.catch.rounds > 0 && !visit.catchNudged ? 'catch' : null;
      if (card === 'shower') { save.shower.announce = false; save.shower.seen = true; while (Meta.spendShowerShot(save)) { const g = [0, 5, 10, 15, 50][Math.floor(r() * 5)]; save.dust += g; t.dust += g; } }
      if (card === 'catch') { visit.catchNudged = true; save.catch.seen = true; const b = save.dust; save.longSight += 0; Catch.finish(save, 5 + Math.floor(r() * 7), 12); t.dust += save.dust - b; }
      t.row = card ? t.row + 1 : 0; t.rowMost = Math.max(t.rowMost, t.row); if (card) t.cards++;
    }
    // what waited is still there next time
    t.last = save.shower.shots + save.catch.rounds * 10 + save.dust;
    if (rule === 'now') { while (save.shower.shots > 0 && r() < 0.5) { Meta.spendShowerShot(save); save.dust += 10; t.dust += 10; } t.last = save.shower.shots + save.catch.rounds * 10 + save.dust; }
  }
  return Object.assign(t, { left: save.dust, sightLeft: save.longSight });
}
if (require.main === module) for (const p of PLAYERS) {
  console.log('\n' + p.name);
  for (const rule of ['before', 'now']) {
    const runs = Array.from({ length: 40 }, (_, i) => month(p, i + 1, rule)), m = (k) => (runs.reduce((a, x) => a + (x[k] || 0), 0) / runs.length).toFixed(1);
    console.log(`  ${rule.padEnd(6)} event cards after ${(100 * m('cards') / m('wins')).toFixed(0)}% of wins, at most ${Math.max(...runs.map((x) => x.rowMost))} wins in a row with a card; stardust earned ${m('dust')}, spent ${m('spent')}, unused ${m('left')}; Long Sight used ${m('used')}, unused ${m('sightLeft')}; last level on day ${runs.filter((x) => x.done).length ? (runs.filter((x) => x.done).reduce((a, x) => a + x.done, 0) / runs.filter((x) => x.done).length).toFixed(0) + ` (${runs.filter((x) => x.done).length} of 40)` : 'none'}; lost progress ${m('lost')}`);
  }
}
module.exports = { month, PLAYERS };
