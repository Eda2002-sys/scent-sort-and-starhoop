import test from 'node:test';
import assert from 'node:assert/strict';
import { createJourney, summarize } from '../src/journey.js';

const store = (init = {}) => ({ d: { ...init }, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } });
const make = (storage, clock) => createJourney({ key: 'j', storage, now: () => clock.t, later: () => 1 });

test('a visit is new after half an hour away, and a reload is not', () => {
  const s = store();
  const c = { t: 1e12 };
  let j = make(s, c);
  j.session();
  c.t += 60e3;
  j.pause();
  j = make(s, c);
  j.session();
  j.track('level_end', { level: 1, result: 'win', ms: 4000 });
  c.t += 26 * 3600e3;
  j.session();
  j.flush();
  const r = summarize(make(s, c).events());
  assert.deepEqual([r.sessions, r.returnSessions, r.playDays, r.minutes[0]], [2, 1, 2, 1]);
  assert.equal(r.firstSession.secondsToFirstWin, 60);
});
test('levels, activities and the place where a visit ended', () => {
  const t = 1e12;
  const r = summarize([
    { t, e: 'session' }, { t: t + 1, e: 'tutorial', step: 'start' }, { t: t + 2, e: 'level_start', level: 1 },
    { t: t + 3, e: 'level_end', level: 1, result: 'fail' }, { t: t + 4, e: 'level_start', level: 1, again: true },
    { t: t + 5, e: 'activity', id: 'daily', step: 'open' }, { t: t + 6, e: 'reward', kind: 'petals', n: 4 }, { t: t + 7, e: 'level_start', level: 2 },
  ], { goal: 1 });
  assert.deepEqual(r.levels[0], { level: 1, starts: 2, again: 1, wins: 0, fails: 1, quits: 1, medianWinSeconds: null });
  assert.deepEqual([r.tutorial, r.firstSession.completed, r.rewards.petals, r.activities.daily.open, r.stops[0]], ['left', false, 4, 1, 'during level 2']);
});
test('the player can stop the notes and delete them, and that is remembered', () => {
  const s = store();
  const c = { t: 5 };
  const j = make(s, c);
  j.track('session');
  j.setOff(true);
  j.track('level_start', { level: 1 });
  const k = make(s, c);
  assert.equal(k.isOff(), true);
  k.track('x');
  assert.deepEqual(k.events(), []);
});
test('blocked or damaged storage never stops the game', () => {
  const j = createJourney({ key: 'j', storage: { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }, later: () => 1 });
  j.track('session');
  j.flush();
  assert.equal(j.events().length, 1);
  assert.deepEqual(make(store({ j: '{"log":[null,{"e":4},{"e":"ok","t":1}]}' }), { t: 1 }).events(), [{ e: 'ok', t: 1 }]);
});
test('the list is capped', () => {
  const j = make(store(), { t: 1 });
  for (let i = 0; i < 3100; i++) j.track('x', { i });
  assert.equal(j.events().length, 3000);
});
test('nothing in the notes code can send anything', async () => {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('../src/journey.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /fetch\(|XMLHttp|sendBeacon|WebSocket|https?:/);
});
