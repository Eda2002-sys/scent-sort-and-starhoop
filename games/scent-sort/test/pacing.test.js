import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE, schedule, promote } from '../src/pacing.js';
import * as EV from '../src/events.js';

test('new activities introduce themselves at least three wins apart, with every mix of features', () => {
  for (const on of [[], ['atelier'], ['atelier', 'detective', 'stories'], ['atelier', 'detective', 'window', 'stories']]) {
    const o = schedule(EV.OPENS, (f) => on.includes(f));
    const at = [...Object.values(o), ...(on.includes('atelier') ? [6] : [])].sort((a, b) => a - b);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= PACE.gap, `${on}: ${at}`);
  }
});
test('a player who met an event keeps it when it opens later', () => {
  const save = { level: 7, ev: { intro: { touch: true } } };
  const before = EV.OPENS.touch;
  EV.OPENS.touch = 9;
  assert.equal(EV.isOpen(save, 'touch'), true);
  assert.equal(EV.isOpen({ level: 7, ev: { intro: {} } }, 'touch'), false);
  EV.OPENS.touch = before;
});
test('two tiles glow at most and the others still say what waits', () => {
  assert.deepEqual(promote(['drop', 'post', 'shelf', 'daily']), ['daily', 'post']);
  const save = { level: 40, stars: {}, bottle: 2 };
  EV.initEvents(save);
  save.ev.petals = 9;
  EV.postDue(save);
  const html = EV.eventTiles(save, 0, { status: 'Today', ready: true }, null, { shelf: true });
  assert.ok((html.match(/activity available/g) || []).length <= PACE.promoted);
  assert.match(html, /Petal Drop/);
});
test('invented rivals and boats are labelled as played by the game', () => {
  const save = { level: 40, ev: { introPending: 'race', intro: {} } };
  assert.match(EV.pendingIntro(save).body, /game plays all four/);
  save.ev.introPending = 'night';
  assert.match(EV.pendingIntro(save).body, /sailed by the game/);
});
test('news that meets a story scene becomes a line on the win card and keeps its reward', () => {
  const save = { level: 24, stars: {}, bottle: 2 };
  EV.initEvents(save);
  for (const k of Object.keys(EV.OPENS)) save.ev.intro[k] = true;
  save.ev.race = { me: 4, rivals: [0, 0, 0, 0], start: 20 };
  const out = EV.foldNews(save, EV.onWin(save, { firstTry: true, stars: 3 }));
  assert.equal(out.card, null);
  assert.match(out.chips, /First at the market/);
  assert.match(out.chips, /12 petals/);
  assert.equal(save.bottle, 3);
  delete save.ev.intro.race;
  save.ev.race = null;
  save.ev.raceRest = 9;
  const quiet = EV.foldNews(save, EV.onWin(save, { firstTry: true, stars: 3 }));
  assert.equal(quiet.card, null);
  assert.equal(EV.onWin(save, { firstTry: true, stars: 3 }).card.title, 'Market Day', 'the introduction comes with the next win');
});
