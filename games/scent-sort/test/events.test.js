// Meta rules from docs/research/meta-research.md, checked on the real event code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as EV from '../src/events.js';
import { DAILY_OPENS } from '../src/daily.js';

const fresh = (level = 40) => {
  const save = { level, bottle: 2, stars: {}, ev: null };
  EV.initEvents(save);
  save.ev.post = { last: '', day: 0 };
  return save;
};

test('a restart costs one golden drop, not the whole streak (rule 6)', () => {
  const save = fresh();
  save.ev.touch = 3;
  EV.onFail(save);
  assert.equal(save.ev.touch, 2);
  EV.onFail(save);
  EV.onFail(save);
  EV.onFail(save);
  assert.equal(save.ev.touch, 0);
});

test('systems open at least five levels apart in the first 30 (rule 7)', () => {
  const at = [...Object.values(EV.OPENS), DAILY_OPENS].sort((a, b) => a - b);
  for (let k = 1; k < at.length; k++) if (at[k] < 30) assert.ok(at[k] - at[k - 1] >= 5, `${at[k - 1] + 1} and ${at[k] + 1} are too close`);
});

test('Home shows one tile per unlocked activity, running events first', () => {
  const save = fresh(45);
  save.ev.race = { me: 1, rivals: [0, 0, 0, 0], start: 40 };
  save.ev.night = { step: 2, lanterns: 3, curve: [100, 60, 40, 25, 15, 10, 6, 4] };
  const html = EV.eventTiles(save, 10, { status: 'Ready', ready: true });
  const keys = [...html.matchAll(/data-ev="(\w+)"/g)].map((m) => m[1]);
  assert.equal(new Set(keys).size, keys.length, 'no activity is listed twice');
  assert.deepEqual(keys.slice(0, 2), ['night', 'race']);
  assert.match(html, /Market Day/);
  assert.match(html, /Night Crossing/);
});

test('every event intro is a short goal: at most 35 words with the button left out', () => {
  for (const k of ['touch', 'drop', 'race', 'night']) {
    const save = fresh(45);
    for (const j of ['touch', 'drop', 'race', 'order', 'night']) save.ev.intro[j] = j !== k;
    const { card } = EV.onWin(save, { firstTry: true, stars: 3 });
    assert.ok(card, k);
    const words = card.body.replace(/<div class="chatter">[\s\S]*$/, '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
    assert.ok(words <= 35, `${k} intro has ${words} words`);
  }
});

test('the bloom track pays a first reward within about three levels of petals', () => {
  // A casual player earns about 5.9 petals a level (meta simulation) and a petal
  // scores 3.1 points in the real garden.
  assert.ok(EV.BLOOM[0].pts <= 3 * 5.9 * 3.1);
  assert.ok(EV.BLOOM.at(-1).final);
  assert.equal(EV.FLOWERS.length, 5);
});

test('a win after a restart keeps the drops the restart left (rule 6, blind review 15 Dec)', () => {
  const save = fresh();
  save.ev.touch = 3;
  EV.onFail(save);
  EV.onWin(save, { firstTry: false, stars: 3 });
  assert.equal(save.ev.touch, 2);
  EV.onWin(save, { firstTry: true, stars: 3 });
  assert.equal(save.ev.touch, 3);
});

test('a replayed level gets no customer order, so replays cannot farm petals', () => {
  const save = fresh();
  const lv = { finale: false };
  assert.equal(EV.orderDue(save, 31, lv), true);
  save.stars[31] = 2;
  assert.equal(EV.orderDue(save, 31, lv), false);
});
