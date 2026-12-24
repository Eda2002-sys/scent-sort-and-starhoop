// Signature Recipes: one of the player's own Atelier perfumes, made at the sorting table.
// Rules only (recipes-ui.js is the screen, main.js runs the board).
//
// A recipe is a set of doses, base first ("BHHT" is one base, two heart, one top) and the
// shape of the board. The perfume fills it in: its three notes are three of the colors and
// the only thing the crystal flacon asks for. Other ingredients of the Atelier keep them
// company. The board is dealt from a seed made of the perfume and the recipe, so the same
// two always give the same board, and it opens only after the solver has finished it and
// the solution has been played back with the engine's own rules, without a spare bottle.
//
// Nothing new is collected. The mark stays on the perfume itself (creation.sig), so the
// Atelier, the Scent Album and the shop window all show the same bottle.
import { INGREDIENTS, ACCORDS, ingredient, owned, validDesign } from './atelier.js';
import { deal, looksDealt, placeSeals } from './generator.js';
import { solve } from './solver.js';
import { pour, isWon } from './engine.js';

export const OPENS_AT = 10; // the crystal flacon is taught in Level 10
export const TIERS = [
  { id: 1, name: 'Light mist', means: 'Few ingredients, plenty of room.' },
  { id: 2, name: 'Eau de parfum', means: 'More ingredients, and a twist from the shop.' },
  { id: 3, name: 'Extrait', means: 'The strongest dose of everything.' },
];
export const TIER_NEEDS = 2; // different recipes of one tier open the next

// colors: ingredients on the board. pours: how long the solution should at least be. level: the story level that teaches its twist.
export const RECIPES = [
  { id: 'r1', tier: 1, name: 'First Drops', doses: 'BHT', colors: 4, empties: 2, pours: 13 },
  { id: 'r2', tier: 1, name: 'Soft Veil', doses: 'BHHT', colors: 4, empties: 2, pours: 15 },
  { id: 'r3', tier: 1, name: 'Open Window', doses: 'BHTT', colors: 5, empties: 2, pours: 19 },
  { id: 'r4', tier: 1, name: 'Evening Wear', doses: 'BBHT', colors: 5, empties: 2, pours: 19 },
  { id: 'r5', tier: 2, name: 'Morning Fog', doses: 'BHHT', colors: 5, empties: 2, hidden: 1, pours: 19, level: 11 },
  { id: 'r6', tier: 2, name: 'Garden Party', doses: 'BHTT', colors: 6, empties: 1, pours: 23 },
  { id: 'r7', tier: 2, name: 'Sealed Letter', doses: 'BHHT', colors: 5, empties: 1, seals: 1, pours: 20, level: 21 },
  { id: 'r8', tier: 2, name: 'Grand Flacon', doses: 'BBHHT', colors: 5, empties: 1, capacity: 5, pours: 25, level: 31 },
  { id: 'r9', tier: 3, name: 'Behind Glass', doses: 'BBHT', colors: 6, empties: 1, hidden: 1, pours: 23, level: 11 },
  { id: 'r10', tier: 3, name: 'Full Cabinet', doses: 'BHHT', colors: 7, empties: 1, pours: 28 },
  { id: 'r11', tier: 3, name: 'Two Seals', doses: 'BHTT', colors: 6, empties: 2, seals: 2, pours: 23, level: 21 },
  { id: 'r12', tier: 3, name: 'Celeste’s Reserve', doses: 'BHHTT', colors: 6, empties: 1, capacity: 5, pours: 30, level: 31 },
];
export const recipe = (id) => RECIPES.find((r) => r.id === id);
const LAYER = { B: 'base', H: 'heart', T: 'top' };

// The liquids on the board. The drawings of the ingredients share many browns and golds,
// so here each one is moved apart: no two notes of one perfume are closer than CIEDE2000
// 18, or 8 for a color-blind eye (and each layer has its mark). Pairs that come closer (all within one layer) never
// meet on a board. tools/palette-check.py recipes measures it.
export const LIQUID = {
  tidemint: '#4cc6df', sunpeel: '#f3c400', rainfern: '#2f8f6b', dewpear: '#cdf46a', fogpearl: '#c3d3e0',
  moonrose: '#ef75a3', honeybloom: '#fff3d6', lanternlily: '#8b7be8', emberpetal: '#d3304f', inkflower: '#3730a3',
  driftcedar: '#7b491e', velvetbean: '#c2a789', goldresin: '#dc652b', nightmoss: '#39422a', beaconamber: '#f6a36a',
};
export const CLASH = [['tidemint', 'fogpearl'], ['sunpeel', 'dewpear'], ['velvetbean', 'beaconamber'], ['goldresin', 'beaconamber'], ['driftcedar', 'nightmoss']];
const clash = (a, b) => CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export const isOpen = (save) => (save.level >= OPENS_AT || save.stars[OPENS_AT - 1] != null) && (save.atelier?.creations || []).length > 0;

// ---------- what is allowed ----------
// Why a perfume cannot be made with a recipe, or null when it can.
export function refusal(d, r) {
  if (!r || !Number.isInteger(r.colors) || !/^B{1,2}H{1,2}T{1,2}$/.test(r.doses || '')) return 'This recipe cannot be read.';
  const cap = r.capacity ?? 4;
  if (r.doses.length > cap) return 'The recipe asks for more than the flacon holds.';
  if (!validDesign(d)) return 'This perfume needs one top, one heart and one base note.';
  const trio = [d.base, d.heart, d.top];
  if (new Set(trio).size < 3) return 'A note can be used once in a perfume.';
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) if (clash(trio[i], trio[j])) return 'Two of these notes look too much alike in the bottle.';
  if (r.colors < 3) return 'There is no room for the three notes.';
  if (company(d, r).length < r.colors - 3) return 'Not enough other ingredients to sort.';
  return null;
}

// The ingredients that stand around the perfume's own three: from the signature accords
// its notes belong to first, then the rest of the shelf.
function company(d, r, save = null) {
  const trio = [d.base, d.heart, d.top];
  const near = new Set(ACCORDS.filter((a) => trio.filter((id) => a[ingredient(id).layer] === id).length === 2).flatMap((a) => [a.base, a.heart, a.top]));
  const out = [];
  const list = INGREDIENTS.filter((i) => !i.cases && !trio.includes(i.id)).map((i, k) => ({ id: i.id, k: k + (near.has(i.id) ? 0 : 20) + (save && !owned(save, i) ? 40 : 0) }));
  for (const { id } of list.sort((a, b) => a.k - b.k)) {
    if (out.length >= r.colors - 3) break;
    if ([...trio, ...out].every((x) => !clash(x, id))) out.push(id);
  }
  return out;
}

function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000000) + 1;
}
const frost = (lv) => lv.tubes.map((t) => (lv.hidden && t.length ? Math.min(lv.hidden, t.length - 1) : 0));
export const rulesFor = (lv) => ({ capacity: lv.capacity ?? 4, seals: lv.seals ?? null, recipe: lv.recipe, hidden: frost(lv) });

// Checks a finished board from the outside: the right liquid in the right amount, and a
// solution that the engine accepts pour by pour. Returns its length, or null.
export function verify(lv) {
  const cap = lv.capacity ?? 4;
  const count = {};
  for (const t of lv.tubes) {
    if (t.length > cap) return null;
    for (const c of t) count[c] = (count[c] || 0) + 1;
  }
  if (lv.tubes[lv.recipe.at].length || lv.recipe.notes.length > cap) return null;
  for (let c = 0; c < lv.ids.length; c++) if (count[c] !== cap + lv.recipe.notes.filter((n) => n === c).length) return null;
  if (Object.keys(count).length !== lv.ids.length) return null;
  const res = solve(lv.tubes, { rules: rulesFor(lv), limit: 12000 });
  if (!res.solvable) return null;
  let tubes = lv.tubes;
  let rules = rulesFor(lv);
  for (const [a, b] of res.moves) {
    const next = pour(tubes, a, b, rules);
    if (!next) return null;
    tubes = next.tubes;
    rules = { ...rules, hidden: next.hidden };
  }
  return isWon(tubes, rules) ? res.moves : null;
}

// The board for one perfume and one recipe: { ok, level } or { ok: false, why }.
export function build(d, id, save = null) {
  const r = recipe(id);
  const why = refusal(d, r);
  if (why) return { ok: false, why };
  const trio = [d.base, d.heart, d.top];
  const ids = [...trio, ...company(d, r, save)];
  const notes = [...r.doses].map((x) => 'BHT'.indexOf(x));
  const capacity = r.capacity ?? 4;
  const seed = seedOf(`${trio.join('.')}:${r.id}`);
  // The first dealt board that is long enough; if none of them is, the longest.
  let best = null;
  for (let k = 0; k < 12 && !(best && best.stats.moves >= r.pours); k++) {
    const dealt = deal({ colors: r.colors, empties: r.empties, capacity, seed: seed + k * 7919, recipe: notes });
    if (!looksDealt(dealt.tubes, capacity)) continue;
    const seals = placeSeals(dealt.tubes, r.seals || 0, dealt.rand);
    if (seals && seals.filter((x) => x != null).length !== r.seals) continue;
    const lv = { signature: r.id, ids, tubes: dealt.tubes, recipe: dealt.recipe };
    if (capacity !== 4) lv.capacity = capacity;
    if (seals) lv.seals = seals;
    if (r.hidden) lv.hidden = r.hidden;
    const moves = verify(lv);
    if (!moves) continue; // no proof, no board
    lv.stats = { moves: moves.length };
    if (!best || moves.length > best.stats.moves) best = lv;
  }
  if (best) return { ok: true, level: best };
  return { ok: false, why: 'No fair board was found for these three. Try another recipe.' };
}

// ---------- progress ----------
// Reads the marks on the player's perfumes. Damaged ones are dropped, the perfume stays.
export function initRecipes(save) {
  const s = save.recipes && typeof save.recipes === 'object' && !Array.isArray(save.recipes) ? save.recipes : {};
  s.met = s.met === true;
  save.recipes = s;
  for (const c of save.atelier.creations) {
    if (c.sig == null) continue;
    const sig = {};
    if (typeof c.sig === 'object') for (const r of RECIPES) if ([1, 2, 3].includes(c.sig[r.id])) sig[r.id] = c.sig[r.id];
    if (Object.keys(sig).length) c.sig = sig;
    else delete c.sig;
  }
  return s;
}
export const marksOf = (c) => RECIPES.filter((r) => c?.sig?.[r.id]);
export const madeIds = (save) => RECIPES.filter((r) => save.atelier.creations.some((c) => c.sig?.[r.id])).map((r) => r.id);
export const signed = (save) => save.atelier.creations.filter((c) => marksOf(c).length);
export { tierOf } from './atelier.js';

// 'open', or the reason in words.
export function stateOf(save, r) {
  const made = madeIds(save);
  if (r.level && save.level < r.level && save.stars[r.level - 1] == null) return `After Level ${r.level}`;
  if (r.tier > 1 && !made.includes(r.id)) {
    const left = TIER_NEEDS - RECIPES.filter((x) => x.tier === r.tier - 1 && made.includes(x.id)).length;
    if (left > 0) return `${left} more ${left === 1 ? 'recipe' : 'recipes'} of ${TIERS[r.tier - 2].name}`;
  }
  return 'open';
}

// The finished bottle. Safe to call twice: the best result is kept, nothing is paid.
export function finish(save, creationId, recipeId, stars) {
  const c = save.atelier.creations.find((x) => x.id === creationId);
  const r = recipe(recipeId);
  if (!c || !r) return null;
  const had = c.sig?.[r.id] || 0;
  const before = RECIPES.filter((x) => stateOf(save, x) === 'open').length;
  const tier = Math.max(0, ...marksOf(c).map((x) => x.tier));
  c.sig = { ...(c.sig || {}), [r.id]: Math.max(had, Math.min(3, Math.max(1, stars))) };
  return { creation: c, recipe: r, first: !had, better: had > 0 && c.sig[r.id] > had, risen: r.tier > tier, opened: RECIPES.filter((x) => stateOf(save, x) === 'open').length > before };
}
