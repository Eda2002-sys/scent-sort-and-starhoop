import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/atelier.js';
import * as R from '../src/recipes.js';
import { parseFlags } from '../src/flags.js';
import { pour, isWon } from '../src/engine.js';
import { flaconSvg } from '../src/atelier-art.js';

const ids = (l) => A.INGREDIENTS.filter((i) => i.layer === l).map((i) => i.id);
const LOOK = { bottle: A.BOTTLES[0].id, cap: A.CAPS[0].id, label: A.LABELS[0].id, accent: A.ACCENTS[0].id };
const D = { ...LOOK, top: 'tidemint', heart: 'moonrose', base: 'driftcedar', name: 'Lamplight', id: 'c1' };
const saveWith = (more = {}) => {
  const save = { level: 40, stars: {}, perfumes: 4, ev: { petals: 24 }, bottle: 2, atelier: { creations: [{ ...D }, { ...D, id: 'c2', top: 'sunpeel', name: 'Two' }], display: ['c1'] }, ...more };
  A.initAtelier(save);
  R.initRecipes(save);
  return save;
};

test('off by default, and it needs the Atelier', () => {
  assert.equal(parseFlags('').recipes, false);
  assert.equal(parseFlags('recipes:1').atelier, true);
});

test('twelve recipes in three tiers of four, each different', () => {
  assert.equal(R.RECIPES.length, 12);
  for (const t of R.TIERS) assert.equal(R.RECIPES.filter((r) => r.tier === t.id).length, 4);
  assert.equal(new Set(R.RECIPES.map((r) => [r.doses, r.colors, r.empties, r.hidden, r.seals, r.capacity].join())).size, 12);
  assert.equal(new Set(R.RECIPES.map((r) => r.name)).size, 12);
  for (const r of R.RECIPES) for (const x of 'BHT') assert.ok(r.doses.includes(x), r.id);
  for (const r of R.RECIPES) assert.equal(A.tierOf({ sig: { [r.id]: 1 } }), r.tier);
});

// five of the 125 possible perfumes with every recipe, together all fifteen ingredients
// (tools/recipes-all.mjs builds all 1500)
const boards = [];
for (let k = 0; k < 5; k++) {
  const d = { ...LOOK, top: ids('top')[k], heart: ids('heart')[(k * 2 + 1) % 5], base: ids('base')[(k * 3 + 2) % 5] };
  for (const r of R.RECIPES) boards.push([d, r, R.build(d, r.id)]);
}

test('every board has the perfume as its goal and a proven solution without a spare', () => {
  for (const [d, r, out] of boards) {
    assert.ok(out.ok, `${d.top} ${d.heart} ${d.base} ${r.id}: ${out.why}`);
    const lv = out.level;
    assert.deepEqual(lv.ids.slice(0, 3), [d.base, d.heart, d.top]);
    assert.deepEqual(lv.recipe.notes.map((n) => A.ingredient(lv.ids[n]).layer[0]), [...r.doses].map((x) => x.toLowerCase()));
    assert.equal(lv.ids.length, r.colors);
    assert.equal(new Set(lv.ids).size, r.colors);
    let tubes = lv.tubes;
    let rules = R.rulesFor(lv);
    assert.ok(!isWon(tubes, rules));
    for (const [a, b] of R.verify(lv)) {
      const next = pour(tubes, a, b, rules);
      assert.ok(next);
      tubes = next.tubes;
      rules = { ...rules, hidden: next.hidden };
    }
    assert.ok(isWon(tubes, rules));
    assert.equal(tubes.length, lv.tubes.length);
  }
});

test('no two liquids of a board are on the list of look-alikes', () => {
  for (const [, , out] of boards) {
    const { ids: on } = out.level;
    for (const [a, b] of R.CLASH) assert.ok(!(on.includes(a) && on.includes(b)), `${a} ${b}`);
  }
  for (const i of A.INGREDIENTS) assert.match(R.LIQUID[i.id], /^#[0-9a-f]{6}$/);
});

test('the same perfume and recipe give the same board, another perfume another one', () => {
  assert.deepEqual(R.build(D, 'r6'), R.build(D, 'r6'));
  assert.notDeepEqual(R.build(D, 'r6').level.tubes, R.build({ ...D, top: 'sunpeel' }, 'r6').level.tubes);
});

test('what cannot be made is refused, with a reason', () => {
  const r = R.recipe('r1');
  for (const bad of [null, {}, { ...D, top: 'moonrose' }, { ...D, heart: 'nothing' }, { ...D, base: undefined }]) {
    assert.equal(typeof R.refusal(bad, r), 'string');
    assert.equal(R.build(bad || {}, 'r1').ok, false);
  }
  assert.equal(R.build(D, 'r99').ok, false);
  assert.equal(R.build(D, '__proto__').ok, false);
  for (const bad of [{ ...r, doses: 'BHHTTT' }, { ...r, doses: 'TB' }, { ...r, doses: 'BBHHT' }, { ...r, colors: 2 }, { ...r, colors: 99 }]) assert.equal(typeof R.refusal(D, bad), 'string');
  assert.equal(R.refusal(D, r), null);
});

test('a board that was changed is not accepted', () => {
  const lv = R.build(D, 'r2').level;
  assert.ok(R.verify(lv));
  const less = structuredClone(lv);
  less.tubes.find((t) => t.length).pop();
  assert.equal(R.verify(less), null);
  const full = structuredClone(lv);
  full.tubes[full.recipe.at] = [0];
  assert.equal(R.verify(full), null);
  const shut = structuredClone(lv);
  shut.seals = shut.tubes.map((t) => (t.length ? 0 : null)); // everything sealed: nothing can move
  assert.equal(R.verify(shut), null);
});

test('tiers and twists open one after the other', () => {
  const save = saveWith({ level: 10 });
  const at = (id) => R.stateOf(save, R.recipe(id));
  assert.ok(R.isOpen(save));
  assert.equal(R.isOpen({ ...save, level: 9 }), false);
  assert.equal(R.isOpen({ ...save, atelier: { creations: [] } }), false);
  assert.equal(at('r1'), 'open');
  assert.match(at('r6'), /2 more recipes of Light mist/);
  R.finish(save, 'c1', 'r1', 3);
  R.finish(save, 'c2', 'r1', 3); // the same recipe twice counts once
  assert.match(at('r6'), /1 more recipe of/);
  assert.equal(R.finish(save, 'c2', 'r3', 1).opened, true);
  assert.equal(at('r6'), 'open');
  assert.equal(at('r5'), 'After Level 11');
});

test('a finished bottle is marked once, keeps its best result and pays nothing', () => {
  const save = saveWith();
  const purse = JSON.stringify([save.ev, save.bottle, save.stars, save.level, save.perfumes]);
  const a = R.finish(save, 'c1', 'r1', 2);
  assert.ok(a.first && a.risen);
  const b = R.finish(save, 'c1', 'r1', 1);
  assert.ok(!b.first && !b.better && !b.risen);
  assert.ok(R.finish(save, 'c1', 'r1', 3).better);
  assert.deepEqual(save.atelier.creations[0].sig, { r1: 3 });
  assert.equal(save.atelier.creations.length, 2);
  assert.equal(JSON.stringify([save.ev, save.bottle, save.stars, save.level, save.perfumes]), purse);
  assert.equal(R.finish(save, 'gone', 'r1', 3), null);
  assert.equal(R.finish(save, 'c1', 'r99', 3), null);
  assert.deepEqual(R.madeIds(save), ['r1']);
});

test('old and damaged saves', () => {
  const old = { level: 40, stars: {}, atelier: { creations: [{ ...D }], display: ['c1'] } };
  A.initAtelier(old);
  R.initRecipes(old);
  assert.equal(old.atelier.creations[0].sig, undefined);
  assert.deepEqual(old.atelier.display, ['c1']);
  for (const sig of ['x', 5, [], { r1: 9 }, { zz: 3 }, { r1: 'a' }]) {
    const s = saveWith({ recipes: 'broken', atelier: { creations: [{ ...D, sig }], display: ['c1'] } });
    assert.equal(s.atelier.creations.length, 1);
    assert.equal(s.atelier.creations[0].sig, undefined);
    assert.equal(s.recipes.met, false);
  }
  const mixed = saveWith({ atelier: { creations: [{ ...D, sig: { r1: 2, r2: 7, evil: 1 } }], display: [] } });
  assert.deepEqual(mixed.atelier.creations[0].sig, { r1: 2 });
  // the marks survive a visit with the feature switched off, and a save and load
  const again = JSON.parse(JSON.stringify(mixed));
  A.initAtelier(again);
  assert.deepEqual(again.atelier.creations[0].sig, { r1: 2 });
});

test('the seal is on the bottle only when it was earned', () => {
  assert.ok(!flaconSvg(D, { size: 100 }).includes('fl-seal'));
  assert.ok(flaconSvg({ ...D, sig: { r9: 1 } }, { size: 100 }).includes('fl-seal'));
});
