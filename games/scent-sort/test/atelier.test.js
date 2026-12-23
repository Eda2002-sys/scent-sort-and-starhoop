import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/atelier.js';
import { parseFlags } from '../src/flags.js';
import { repair } from '../src/save.js';

const at = (level, extra = {}) => {
  const s = repair({ level, stars: Object.fromEntries(Array.from({ length: level }, (_, i) => [i, 2])), ...extra });
  A.initAtelier(s);
  return s;
};
const draft = (s, d) => ((s.atelier.draft = { top: 'tidemint', heart: 'moonrose', base: 'driftcedar', name: 'Test', ...d }), s);

test('content: 12 notes, 4 per layer, 6 bottles, 4 caps, 6 labels, 24 accords, no id twice', () => {
  const own = (list) => list.filter((x) => !x.cases); // without the gifts of Scent Detective
  assert.equal(own(A.INGREDIENTS).length, 12);
  for (const l of A.LAYERS) assert.equal(own(A.INGREDIENTS).filter((i) => i.layer === l.id).length, 4);
  assert.deepEqual([A.BOTTLES.length, A.CAPS.length, own(A.LABELS).length], [6, 4, 6]);
  assert.ok(A.ACCORDS.length >= 20);
  for (const list of [A.INGREDIENTS, A.BOTTLES, A.CAPS, A.LABELS, A.ACCENTS, A.ACCORDS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  assert.equal(new Set(A.ACCORDS.map((a) => a.name)).size, A.ACCORDS.length);
  for (const a of A.ACCORDS) assert.ok(A.validDesign(a), a.name);
});
test('every note has four points, so no note is simply better', () => {
  for (const i of A.INGREDIENTS) assert.equal(i.t.reduce((a, b) => a + b, 0), 4, i.id);
});
test('every blend has a sentence, a color and a name that fits', () => {
  const of = (l) => A.INGREDIENTS.filter((i) => i.layer === l);
  const seen = new Set();
  for (const t of of('top')) for (const h of of('heart')) for (const b of of('base')) {
    const d = { top: t.id, heart: h.id, base: b.id };
    assert.equal(A.profile(d).reduce((x, y) => x + y, 0), 12);
    assert.ok(A.describe(d).length > 10);
    assert.match(A.tint(d), /^#[0-9a-f]{6}$/);
    for (let n = 0; n < 8; n++) assert.equal(A.cleanName(A.suggestName(d, n)), A.suggestName(d, n));
    seen.add(A.describe(d));
  }
  assert.ok(seen.size >= 12, `only ${seen.size} different descriptions`);
});
test('it opens after level 6 with a real choice, and notes keep coming one level at a time', () => {
  assert.equal(A.isOpen(at(5)), false);
  const s = at(6);
  assert.equal(A.isOpen(s), true);
  for (const l of A.LAYERS) assert.equal(A.ownedList(s, l.id).length, 2);
  const later = A.INGREDIENTS.filter((i) => i.level > 6).map((i) => i.level);
  assert.equal(new Set(later).size, later.length);
  assert.equal(A.ownedList(at(28)).length, 12);
});
test('a perfume is stored once, a second tap makes no second bottle', () => {
  const s = draft(at(6));
  const r = A.bottleDraft(s);
  assert.equal(r.accord.name, 'Garden by the Pier');
  assert.equal(r.fresh, true);
  assert.equal(A.bottleDraft(s), null);
  assert.equal(s.atelier.creations.length, 1);
  assert.deepEqual(s.atelier.display, ['p1']);
  assert.equal(A.bottleDraft(draft(s)).fresh, false, 'the same accord is found only once');
});
test('a note the player does not own cannot be bottled', () => {
  assert.equal(A.bottleDraft(draft(at(6), { top: 'dewpear' })), null);
  assert.equal(A.bottleDraft(draft(at(6), { top: 'moonrose' })), null);
});
test('the shop shelf holds three; the oldest makes room; nothing leaves the collection', () => {
  const s = at(6);
  for (let i = 0; i < 5; i++) A.bottleDraft(draft(s));
  assert.deepEqual(s.atelier.display, ['p1', 'p2', 'p3']);
  A.toggleDisplay(s, 'p5');
  assert.deepEqual(s.atelier.display, ['p2', 'p3', 'p5']);
  A.toggleDisplay(s, 'p3');
  assert.deepEqual(s.atelier.display, ['p2', 'p5']);
  assert.equal(s.atelier.creations.length, 5);
});
test('names: trimmed, no markup, at most 22 characters, never empty', () => {
  assert.equal(A.cleanName('  <b>Rose\n  Bay</b> '), 'bRose Bay/b');
  assert.equal(Array.from(A.cleanName('x'.repeat(60))).length, 22);
  const s = draft(at(6), { name: '   ' });
  assert.ok(A.bottleDraft(s).made.name.length > 2);
  assert.equal(A.rename(s, 'p1', '  '), false);
  assert.equal(A.rename(s, 'p1', 'Şafak'), true);
});
test('saving, loading and repairing keep the collection; damaged entries are dropped alone', () => {
  const s = draft(at(6));
  A.bottleDraft(s);
  const again = JSON.parse(JSON.stringify(s));
  A.initAtelier(again);
  assert.deepEqual(again.atelier, s.atelier);
  again.atelier.creations.push(null, { id: 'p9' }, { ...again.atelier.creations[0] }, { ...again.atelier.creations[0], id: 'p7', cap: 'gone' });
  again.atelier.display = ['p1', 'p1', 'nope', 'p7'];
  A.initAtelier(again);
  assert.deepEqual(again.atelier.creations.map((c) => c.id), ['p1', 'p7']);
  assert.equal(again.atelier.creations[1].cap, 'crystal');
  assert.deepEqual(again.atelier.display, ['p1', 'p7']);
  for (const bad of [null, 'x', [], 4]) assert.deepEqual(A.initAtelier({ atelier: bad }).creations, []);
});
test('features are off unless asked for, and 0 turns one off again', () => {
  assert.equal(parseFlags(null).atelier, false);
  assert.equal(parseFlags('atelier:1').atelier, true);
  assert.equal(parseFlags('all:1').atelier, true);
  assert.equal(parseFlags('atelier:0', { atelier: true }).atelier, false);
  assert.equal(parseFlags('nonsense:1').nonsense, undefined);
});
