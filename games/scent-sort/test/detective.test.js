import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/detective.js';
import * as A from '../src/atelier.js';
import { parseFlags } from '../src/flags.js';
import { repair } from '../src/save.js';

const at = (level) => {
  const s = repair({ level });
  A.initAtelier(s);
  D.initDetective(s);
  return s;
};
// Finds a dictionary word as a whole word.
const has = (text, w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`, 'i').test(text);

test('fifteen letters, five in each tier, from all four neighbours', () => {
  assert.equal(D.BRIEFS.length, 15);
  for (const t of [0, 1, 2]) assert.equal(D.BRIEFS.filter((b) => b.tier === t).length, 5);
  assert.equal(new Set(D.BRIEFS.map((b) => b.id)).size, 15);
  assert.deepEqual([...new Set(D.BRIEFS.map((b) => b.who))].sort(), ['ambrose', 'fia', 'marin', 'vito']);
});
test('no word in the notebook means two things', () => {
  const words = Object.values(D.SCENT_WORDS).flat();
  assert.equal(new Set(words).size, words.length);
});
for (const b of D.BRIEFS) {
  test(`${b.title}: every clue is one strength and one scent from the notebook, and says what is checked`, () => {
    const text = D.phrases(b);
    assert.equal(text.length, b.clues.length);
    text.forEach((p, i) => {
      const [kind, trait] = b.clues[i];
      const traits = Object.keys(D.SCENT_WORDS).filter((t) => D.SCENT_WORDS[t].some((w) => has(p, w)));
      const kinds = Object.keys(D.STRENGTH).filter((k) => D.STRENGTH[k].words.some((w) => has(p, w)));
      assert.deepEqual([kinds, traits], [[kind], [trait]], p);
    });
    assert.equal(new Set(b.clues.map((c) => c[1])).size, b.clues.length, 'one clue per trait');
  });
  test(`${b.title}: it can be solved, cannot be solved by luck, and no clue is empty`, () => {
    const all = b.tray[0].length * b.tray[1].length * b.tray[2].length;
    const n = D.answers(b).length;
    assert.ok(n >= 1 && n / all <= 0.25, `${n} of ${all}`);
    b.tray.forEach((ids, i) => ids.forEach((id) => assert.equal(A.ingredient(id).layer, A.LAYERS[i].id)));
    // every clue rules something out on its own tray
    b.clues.forEach((_, i) => assert.ok(b.tray[0].some((top) => b.tray[1].some((heart) => b.tray[2].some((base) => !D.judge(b, { top, heart, base }).clues[i].ok)))));
  });
}
test('several letters accept more than one answer', () => {
  assert.ok(D.BRIEFS.filter((b) => D.answers(b).length > 1).length >= 8);
});
test('every wrong clue comes with advice that names the scent and the numbers', () => {
  for (const b of D.BRIEFS) for (const top of b.tray[0]) for (const heart of b.tray[1]) for (const base of b.tray[2]) {
    for (const c of D.judge(b, { top, heart, base }).clues) assert.ok(c.ok ? c.say === '' : c.say.includes(c.name) || c.say.includes(c.name.toLowerCase()));
  }
});
test('nobody writes before Elodie has met them', () => {
  const who = (s) => new Set(D.BRIEFS.filter((b) => s.level >= b.after).map((b) => b.who));
  assert.deepEqual([...who(at(14))].sort(), ['fia', 'marin']);
  assert.equal(D.isOpen(at(13)), false);
  assert.ok(D.waiting(at(14)).length === 3);
  assert.ok(!D.waiting(at(19)).some((b) => b.who === 'vito'));
});
test('all fifteen in order: each gift is paid once, solving again pays nothing', () => {
  const s = at(50);
  const got = [];
  let n = 0;
  while (D.waiting(s).length) {
    const b = D.waiting(s)[0];
    const r = D.deliver(s, b, D.answers(b)[0]);
    assert.ok(r.solved && r.first);
    got.push(...r.gifts.map((g) => g.id));
    const again = D.deliver(s, b, D.answers(b).at(-1));
    assert.ok(again.solved && !again.first && !again.gifts.length);
    assert.equal(A.solvedCount(s), ++n);
  }
  assert.equal(n, 15);
  assert.deepEqual(got, ['fogpearl', 'letter', 'inkflower', 'chart', 'beaconamber', 'beacon']);
  assert.equal(D.nextGift(s), null);
});
test('a wrong answer costs nothing and changes nothing', () => {
  const s = at(20);
  const before = JSON.stringify(s);
  const r = D.deliver(s, D.brief('rainy'), { top: 'sunpeel', heart: 'moonrose', base: 'velvetbean' });
  assert.equal(r.solved, false);
  assert.equal(JSON.stringify(s), before);
});
test('damaged progress: solved letters stay solved, unknown ones are ignored', () => {
  const s = at(20);
  s.detective = { solved: { rainy: { top: 'gone' }, nope: 1, shift: null }, met: 'x' };
  D.initDetective(s);
  assert.deepEqual(Object.keys(s.detective.solved), ['rainy']);
  assert.ok(D.judge(D.brief('rainy'), s.detective.solved.rainy).solved);
  for (const bad of [null, [], 'x', { solved: 3 }]) assert.deepEqual(D.initDetective({ detective: bad }).solved, {});
});
test('the letters need the Atelier: asking for one turns on both, turning it off turns off both', () => {
  assert.deepEqual([parseFlags('detective:1').atelier, parseFlags('detective:1').detective], [true, true]);
  assert.equal(parseFlags('atelier:0', { atelier: true, detective: true }).detective, false);
});
