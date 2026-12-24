// Four weeks of made-up players against the real event rules: node tools/pacing-sim.mjs
// It counts stops, offers and rewards. The clear rates are assumptions, so it finds clashes and
// piles of unused rewards. It says nothing about fun or about how many people come back.
import { readFileSync } from 'node:fs';
import * as EV from '../src/events.js';
import { DAILY_OPENS } from '../src/daily.js';
import { schedule, promote } from '../src/pacing.js';

const hard = new Set(readFileSync(new URL('../docs/levels-report.txt', import.meta.url), 'utf8').split('\n').filter((l) => /^L\d+:.*(hard|super)/.test(l)).map((l) => Number(l.match(/^L(\d+)/)[1]) - 1));
const SCENES = new Set([4, 9, 14, 19, 24, 29, 34, 39, 44, 49]); // a story scene or a chapter end follows these levels
const PLAYERS = [
  { name: 'New, every day', from: 0, plays: () => 3, clear: 0.85 },
  { name: 'Casual, weekends', from: 0, plays: (d) => (d % 7 > 4 ? 5 : 0), clear: 0.8 },
  { name: 'Highly engaged', from: 0, plays: () => 14, clear: 0.97 },
  { name: 'Back after 12 days', from: 20, plays: (d) => (d > 2 && d < 15 ? 0 : 4), clear: 0.85 },
];
const all = { ...EV.OPENS };
function month(p, seed, features, rule) {
  let s = seed * 7919 + 1;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  Object.assign(EV.OPENS, all, rule === 'now' ? schedule(all, () => features) : {});
  const save = { level: p.from, bottle: 2, stars: {}, seen: {}, atelier: { met: p.from > 6 } };
  EV.initEvents(save);
  save.ev.seed = seed;
  if (p.from) for (const k of Object.keys(all)) if (p.from >= all[k]) save.ev.intro[k] = true;
  const t = { wins: 0, two: 0, stops: 0, glow: 0, petals: 0, hints: 0, spare: save.bottle, done: null, news: [] };
  for (let d = 0; d < 28; d++) {
    const n = p.plays(d);
    if (!n) continue;
    if (save.level >= 2) { EV.postDue(save); const h = save.ev.bonusHints; EV.claimPost(save); t.hints += Math.max(0, save.ev.bonusHints - h); }
    for (let k = 0; k < n; k++) {
      if (save.level > 49) { t.done ??= d + 1; break; }
      const i = save.level, lv = { tag: hard.has(i) ? 'hard' : null };
      EV.beforeLevel(save, i, lv);
      if (r() > p.clear - (lv.tag ? 0.2 : 0)) { EV.onFail(save); continue; }
      const before = save.ev.petals;
      save.stars[i] = 2 + (r() < 0.6);
      save.level = i + 1;
      let out = EV.onWin(save, { firstTry: r() < 0.8, stars: save.stars[i], tag: lv.tag });
      t.petals += save.ev.petals - before;
      let stops = 0;
      if (rule === 'now' && SCENES.has(i)) out = EV.foldNews(save, out);
      if (out.card) { stops++; if (save.ev.introPending) t.news.push(save.level); out.card.onOk?.(); }
      const scene = SCENES.has(i);
      if (scene) stops++;
      if (features && !save.atelier.met && save.level >= 6 && (rule === 'before' || (!out.card && !scene))) { save.atelier.met = true; stops++; t.news.push(save.level); }
      t.wins++; t.stops += stops > 0; t.two += stops > 1;
      const ready = [save.ev.petals > 0 && EV.isOpen(save, 'drop') && 'drop', save.level >= DAILY_OPENS && k === 0 && 'daily', k === 0 && save.level >= 2 && 'post', features && save.level >= 10 && 'shelf'].filter(Boolean);
      t.glow = Math.max(t.glow, rule === 'now' ? promote(ready).length : ready.length);
    }
  }
  t.close = t.news.slice(1).filter((x, i) => x - t.news[i] < 3).length;
  return { ...t, left: save.ev.petals, spareLeft: save.bottle, hintLeft: save.ev.bonusHints };
}
for (const p of PLAYERS) {
  console.log(`\n${p.name}`);
  for (const features of [false, true]) for (const rule of ['before', 'now']) {
    const runs = Array.from({ length: 60 }, (_, i) => month(p, i + 1, features, rule));
    const m = (k) => (runs.reduce((a, x) => a + (x[k] || 0), 0) / runs.length).toFixed(1);
    const done = runs.filter((x) => x.done);
    console.log(`  ${features ? 'all features' : 'as released '} ${rule.padEnd(6)} stops after ${(100 * m('stops') / m('wins')).toFixed(0)}% of wins, two stops ${m('two')} times; new things under 3 wins apart ${m('close')}; glowing at once ${Math.max(...runs.map((x) => x.glow))}; petals earned ${m('petals')}; spare bottles left ${m('spareLeft')}, hints left ${m('hintLeft')}; last level on day ${done.length ? (done.reduce((a, x) => a + x.done, 0) / done.length).toFixed(0) + ` (${done.length} of 60)` : 'none'}`);
  }
}
