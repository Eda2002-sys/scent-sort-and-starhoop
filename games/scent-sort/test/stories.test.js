import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/stories.js';
import * as D from '../src/detective.js';
import * as A from '../src/atelier.js';
import { parseFlags } from '../src/flags.js';
import { castName } from '../src/portraits.js';
import { repair } from '../src/save.js';

const at = (level, extra = {}) => {
  const s = repair({ level, ...extra });
  A.initAtelier(s);
  S.initStories(s);
  return s;
};
const has = (text, w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i').test(text);
const answers = (b) => D.answers(b);
// Walks one episode to its last page.
const walk = (s, e, choice, { blend, swap, look = 0 } = {}) => {
  const run = S.start(s, e);
  while (run.step !== 'page') {
    if (run.step === 'choice') S.choose(e, run, choice);
    if (run.step === 'blend') run.blend = blend || answers(S.briefOf(e, run))[0];
    if (run.step === 'swap') run.swap = swap || S.optionOf(e, run).swap[0];
    if (run.step === 'bottle') run.look = look;
    S.advance(e, run);
  }
  return run;
};
const briefs = S.EPISODES.flatMap((e) => (e.brief ? [[e, {}]] : Object.keys(e.options).map((choice) => [e, { choice }])));

test('three episodes with two answers each, spread over the campaign', () => {
  assert.equal(S.EPISODES.length, 3);
  for (const e of S.EPISODES) assert.equal(Object.keys(e.options).length, 2);
  assert.deepEqual(S.EPISODES.map((e) => e.after), [22, 32, 43]);
});
for (const [e, run] of briefs) {
  test(`${e.title} ${run.choice || ''}: the letter says what is checked and can be solved, not by luck`, () => {
    const b = S.briefOf(e, run);
    D.phrases(b).forEach((p, i) => {
      const kinds = Object.keys(D.STRENGTH).filter((k) => D.STRENGTH[k].words.some((w) => has(p, w)));
      const traits = Object.keys(D.SCENT_WORDS).filter((t) => D.SCENT_WORDS[t].some((w) => has(p, w)));
      assert.deepEqual([kinds, traits], [[b.clues[i][0]], [b.clues[i][1]]], p);
    });
    const n = answers(b).length;
    assert.ok(n >= 1 && n <= 27 * 0.25, `${n}`);
    b.clues.forEach((_, i) => assert.ok(b.tray[0].some((top) => b.tray[1].some((heart) => b.tray[2].some((base) => !D.judge(b, { top, heart, base }).clues[i].ok))), D.phrases(b)[i]));
  });
}
test('a choice changes the perfume, what people say, the page and the later story', () => {
  for (const e of S.EPISODES) {
    const [x, y] = Object.values(e.options);
    for (const k of ['name', 'page', 'title']) assert.notEqual(x[k], y[k]);
    assert.notDeepEqual(x.after, y.after);
  }
  const open = S.episode('lanterns').open;
  assert.equal(new Set([open({}), open({ baker: 'garden' }), open({ baker: 'train' })].map((l) => JSON.stringify(l))).size, 3);
});
test('lines are short, moods and people exist, names fit a label', () => {
  const moods = ['neutral', 'smile', 'joy', 'sad', 'surprised', 'thinking'];
  for (const e of S.EPISODES) {
    const lines = [...e.open({}), ...Object.values(e.options).flatMap((o) => [...(o.reply || []), ...o.after])];
    for (const l of lines) {
      if (l.note) continue;
      assert.ok(castName(l.who) && moods.includes(l.mood), JSON.stringify(l));
      assert.ok(l.text.length <= 105, `${l.text.length}: ${l.text}`);
    }
    for (const o of Object.values(e.options)) {
      assert.equal(A.cleanName(o.name), o.name);
      for (const [b, c, l, a] of o.looks) assert.ok([A.BOTTLES, A.CAPS, A.LABELS, A.ACCENTS].every((list, i) => list.some((x) => x.id === [b, c, l, a][i])));
    }
  }
});
test('all paths to the end: one page and one perfume each, valid in the Atelier', () => {
  for (const e of S.EPISODES) for (const choice of Object.keys(e.options)) {
    const s = at(50);
    walk(s, e, choice);
    assert.deepEqual(S.keep(s, e), { first: true });
    assert.equal(S.keep(s, e), null, 'a second tap keeps nothing twice');
    assert.equal(s.atelier.creations.length, 1);
    const c = JSON.parse(JSON.stringify(s.atelier.creations[0]));
    A.initAtelier(s);
    assert.deepEqual(s.atelier.creations[0], c);
    assert.deepEqual(s.atelier.display, [c.id]);
  }
});
test('telling a story again replaces the page and the perfume, and keeps a name the player gave', () => {
  const s = at(50);
  const e = S.episode('baker');
  walk(s, e, 'garden');
  S.keep(s, e);
  walk(s, e, 'train');
  assert.equal(s.stories.told.baker.choice, 'garden', 'nothing changes before it is kept');
  assert.deepEqual(S.keep(s, e), { first: false });
  assert.equal(s.atelier.creations.length, 1);
  assert.equal(s.atelier.creations[0].name, 'The Night Train');
  A.rename(s, 'story-baker', 'Row Six');
  walk(s, e, 'garden');
  S.keep(s, e);
  assert.equal(s.atelier.creations[0].name, 'Row Six');
  walk(s, e, 'train');
  S.drop(s, e);
  assert.equal(s.stories.told.baker.choice, 'garden');
});
test('changing the choice clears what depended on it', () => {
  const e = S.episode('baker');
  const run = { step: 'choice', look: 2 };
  S.choose(e, run, 'garden');
  run.blend = answers(S.briefOf(e, run))[0];
  S.choose(e, run, 'train');
  assert.equal(run.blend, undefined);
  const e2 = S.episode('snow');
  const r2 = { step: 'choice', blend: answers(S.briefOf(e2, {}))[0], look: 0 };
  S.choose(e2, r2, 'mine');
  assert.ok(r2.blend, 'the snow page is solved before the choice');
  assert.ok(S.stepsOf(e2, r2).includes('swap'));
  S.choose(e2, r2, 'hers');
  assert.ok(!S.stepsOf(e2, r2).includes('swap'));
});
test('an episode is a side story: three perfumes on display stay where they are', () => {
  const s = at(50, { atelier: { creations: ['a', 'b', 'c'].map((id) => ({ id, top: 'tidemint', heart: 'moonrose', base: 'driftcedar', name: id })), display: ['a', 'b', 'c'] } });
  const before = [s.level, JSON.stringify(s.stars), JSON.stringify(s.ev)];
  const e = S.episode('snow');
  walk(s, e, 'hers');
  S.keep(s, e);
  assert.deepEqual(s.atelier.display, ['a', 'b', 'c']);
  assert.deepEqual([s.level, JSON.stringify(s.stars), JSON.stringify(s.ev)], before);
});
test('damaged progress goes back to the last step that still makes sense', () => {
  for (const bad of [null, 'x', [], { told: 3, runs: 'x', met: 5 }]) assert.deepEqual(at(50, { stories: bad }).stories.told, {});
  const s = at(50, { stories: { told: { baker: true, gone: true, snow: { choice: 'mine', swap: 'x' } }, runs: { lanterns: { step: 'after', choice: 'pier', blend: { top: 'gone' } }, snow: { step: 'zzz' } } } });
  assert.deepEqual(Object.keys(s.stories.told), ['baker', 'snow']);
  for (const id of ['baker', 'snow']) {
    const e = S.episode(id);
    assert.ok(D.judge(S.briefOf(e, s.stories.told[id]), s.stories.told[id].blend).solved);
    assert.ok(A.validDesign(S.designOf(e, s.stories.told[id])));
  }
  assert.equal(s.stories.told.snow.choice, 'mine');
  assert.equal(s.stories.runs.lanterns.step, 'blend');
  assert.equal(s.stories.runs.snow.step, 'open');
});
test('episodes open by level and need the Atelier and the letters', () => {
  assert.equal(S.stateOf(at(21), S.EPISODES[0]), 22);
  assert.equal(S.stateOf(at(22), S.EPISODES[0]), 'open');
  const f = parseFlags('stories:1');
  assert.deepEqual([f.stories, f.detective, f.atelier, f.window], [true, true, true, false]);
  const g = parseFlags('atelier:0', f);
  assert.deepEqual([g.stories, g.detective, g.atelier], [false, false, false]);
});
