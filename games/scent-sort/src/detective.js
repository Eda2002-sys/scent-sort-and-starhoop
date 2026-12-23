// Scent Detective: letters from the neighbors, each describing a perfume in clues.
// Rules and content only (detective-ui.js is the screen).
//
// A clue is always a strength word and a scent word, and both are in Elodie's notebook,
// so a letter can be read, never guessed. A blend is right when every clue holds; most
// letters have more than one right answer. test/detective.test.js checks every letter.
import { TRAITS, LAYERS, INGREDIENTS, LABELS, ingredient, profile, solvedCount } from './atelier.js';

export const SCENT_WORDS = {
  fresh: ['rain', 'sea air', 'breeze'],
  floral: ['petals', 'roses', 'flowers', 'garden'],
  warm: ['fire', 'spice', 'sunlight', 'lamp'],
  woody: ['timber', 'moss', 'forest', 'boat', 'cedar'],
  sweet: ['honey', 'fruit', 'cream', 'sugar', 'baking'],
};
export const STRENGTH = {
  touch: { words: ['a touch of', 'a hint of'], rule: '1 or 2 points', test: (p, k) => p[k] >= 1 && p[k] <= 2 },
  clear: { words: ['plenty of', 'full of'], rule: '3 points or more', test: (p, k) => p[k] >= 3 },
  lead: { words: ['above all'], rule: 'more than any other', test: (p, k) => p.every((v, i) => i === k || v < p[k]) },
  none: { words: ['no', 'without'], rule: '0 points', test: (p, k) => p[k] === 0 },
};
export const TIERS = ['Plain words', 'Between the lines', 'A riddle'];

// {phrase} marks a clue in the letter; clues lists them in the same order.
// after: levels finished before this neighbor writes (nobody writes before Elodie has met them).
export const BRIEFS = [
  { id: 'rainy', tier: 0, who: 'marin', after: 14, title: 'A Rainy Morning',
    letter: 'A wet morning by the harbor, that is what I want to keep. It needs {plenty of rain}, {a touch of petals} from the window boxes, and {plenty of timber}, so it keeps its feet on the ground.',
    clues: [['clear', 'fresh'], ['touch', 'floral'], ['clear', 'woody']],
    tray: [['tidemint', 'sunpeel', 'rainfern'], ['moonrose', 'lanternlily'], ['driftcedar', 'velvetbean']],
    page: 'Marin wore it to work. The gulls followed the boat all the same.' },
  { id: 'shift', tier: 0, who: 'fia', after: 14, title: 'The Early Shift',
    letter: 'Before the street wakes up I stand by the oven for one minute and do nothing. Something {full of baking}, with {a hint of fire}. And {no moss}, please. It is a clean kitchen.',
    clues: [['clear', 'sweet'], ['touch', 'warm'], ['none', 'woody']],
    tray: [['sunpeel', 'tidemint', 'dewpear'], ['honeybloom', 'moonrose'], ['velvetbean', 'goldresin', 'driftcedar']],
    page: 'Fia keeps it beside the flour. Her minute has grown to three.' },
  { id: 'cliff', tier: 0, who: 'marin', after: 14, title: 'My Sister’s Cliff',
    letter: 'My sister grows roses where nothing should grow. So {above all, petals}. Then {a hint of sea air}, because the garden hangs over the water. And {no honey}. The bees have not found her yet.',
    clues: [['lead', 'floral'], ['touch', 'fresh'], ['none', 'sweet']],
    tray: [['tidemint', 'sunpeel', 'rainfern'], ['moonrose', 'lanternlily', 'honeybloom'], ['driftcedar', 'goldresin', 'nightmoss']],
    page: 'His sister sent back a cutting in wet newspaper. It has taken root.' },
  { id: 'market', tier: 0, who: 'fia', after: 14, title: 'Saturday Stalls',
    letter: 'Saturday, noon, every stall open. {Plenty of spice} in the air, {a touch of fruit} from the next table, and {a hint of rain}, because it always rains on market day.',
    clues: [['clear', 'warm'], ['touch', 'sweet'], ['touch', 'fresh']],
    tray: [['sunpeel', 'tidemint', 'rainfern'], ['emberpetal', 'honeybloom', 'moonrose'], ['goldresin', 'velvetbean']],
    page: 'It rained on Saturday. Fia says the perfume was right to insist.' },
  { id: 'pines', tier: 0, who: 'vito', after: 20, title: 'Pine Cones by Post',
    letter: 'A cousin in the mountains sends me pine cones in envelopes. I want my bag to smell like that: {above all, forest}. {A touch of petals} pressed in the paper. {No sugar}, I am not a cake.',
    clues: [['lead', 'woody'], ['touch', 'floral'], ['none', 'sweet']],
    tray: [['rainfern', 'dewpear', 'sunpeel'], ['lanternlily', 'moonrose', 'emberpetal'], ['driftcedar', 'nightmoss', 'goldresin']],
    page: 'Three people asked Vito whether he had been walking in the hills.' },

  { id: 'cupboard', tier: 1, who: 'fia', after: 14, title: 'Grandmother’s Cupboard',
    letter: 'When I was small I hid in her cupboard and nobody ever looked there. {Plenty of cream}, {a hint of timber} from the shelves, and {a touch of roses} from the soap.',
    clues: [['clear', 'sweet'], ['touch', 'woody'], ['touch', 'floral']],
    tray: [['dewpear', 'rainfern', 'tidemint'], ['honeybloom', 'lanternlily', 'moonrose'], ['velvetbean', 'driftcedar', 'goldresin']],
    page: 'Fia admits that her grandmother always knew where she was.' },
  { id: 'nets', tier: 1, who: 'marin', after: 14, title: 'Night Nets',
    letter: 'I mend the nets at night. {Plenty of sea air}, {plenty of boat} under me, {a hint of lamp} so I can see the knots, and {a touch of garden} from the shore when the wind turns.',
    clues: [['clear', 'fresh'], ['clear', 'woody'], ['touch', 'warm'], ['touch', 'floral']],
    tray: [['tidemint', 'sunpeel', 'rainfern'], ['lanternlily', 'moonrose', 'emberpetal'], ['driftcedar', 'goldresin', 'nightmoss']],
    page: 'The net held a whole winter. He gives half the credit to the bottle.' },
  { id: 'route', tier: 1, who: 'vito', after: 20, title: 'The Long Route',
    letter: 'The road over the hill, uphill both ways. {Above all, breeze}. {A hint of sunlight} at the top, {plenty of timber} in the fences I lean on, and {no fruit}. I ate it at the first bend.',
    clues: [['lead', 'fresh'], ['touch', 'warm'], ['clear', 'woody'], ['none', 'sweet']],
    tray: [['tidemint', 'rainfern', 'sunpeel'], ['lanternlily', 'honeybloom', 'emberpetal'], ['driftcedar', 'nightmoss', 'goldresin']],
    page: 'Vito now stops at the top on purpose. The letters can wait two minutes.' },
  { id: 'dance', tier: 1, who: 'fia', after: 14, title: 'First Dance',
    letter: 'My first dance, in the square, in my mother’s shoes. {Above all, roses} in my hair. {A touch of spice} from the punch. {Plenty of sugar}, because I had filled my pockets at home.',
    clues: [['lead', 'floral'], ['touch', 'warm'], ['clear', 'sweet']],
    tray: [['tidemint', 'rainfern', 'dewpear'], ['moonrose', 'honeybloom', 'emberpetal'], ['velvetbean', 'goldresin', 'nightmoss']],
    page: 'She danced behind the counter. The first customer of the day clapped.' },
  { id: 'stairs', tier: 1, who: 'ambrose', after: 30, title: 'The Stairs at Noon',
    letter: 'One hundred and twelve stairs, and at noon every one of them glows. {Plenty of sunlight}, {plenty of cedar} under my boots, and {a touch of flowers} somebody left on the landing. {Without honey}.',
    clues: [['clear', 'warm'], ['clear', 'woody'], ['touch', 'floral'], ['none', 'sweet']],
    tray: [['sunpeel', 'rainfern', 'dewpear'], ['emberpetal', 'lanternlily', 'moonrose'], ['goldresin', 'driftcedar', 'velvetbean']],
    page: 'Ambrose never found out who left the flowers. He has a list.' },

  { id: 'postcard', tier: 2, who: 'vito', after: 20, title: 'The Late Postcard',
    letter: 'It was three weeks late and still readable. So {plenty of rain}. {A touch of timber} from the old letterbox, {a touch of cream} from the paper, and {a hint of petals}, because somebody had pressed one inside.',
    clues: [['clear', 'fresh'], ['touch', 'woody'], ['touch', 'sweet'], ['touch', 'floral']],
    tray: [['rainfern', 'tidemint', 'dewpear'], ['honeybloom', 'moonrose', 'inkflower'], ['beaconamber', 'velvetbean', 'driftcedar']],
    page: 'The postcard is on the wall of the post office, petal and all.' },
  { id: 'fog', tier: 2, who: 'marin', after: 14, title: 'Steering by Nose',
    letter: 'Fog so thick that I steered by smell. {Above all, sea air}. {A hint of fire} from somebody’s chimney, {a hint of flowers}, so the shore was near. But {no baking}, so I was not yet home.',
    clues: [['lead', 'fresh'], ['touch', 'warm'], ['touch', 'floral'], ['none', 'sweet']],
    tray: [['tidemint', 'sunpeel', 'fogpearl'], ['lanternlily', 'inkflower', 'emberpetal'], ['beaconamber', 'driftcedar', 'goldresin']],
    page: 'He tells the story better every time. The fog gets thicker too.' },
  { id: 'winter', tier: 2, who: 'ambrose', after: 30, title: 'Winter Quarters',
    letter: 'Three months of storms, one chair, one stove. {Above all, fire}. {A touch of moss} comes through that wall whatever I do. {Plenty of fruit}, from the jars Fia sends up with the coal.',
    clues: [['lead', 'warm'], ['touch', 'woody'], ['clear', 'sweet']],
    tray: [['sunpeel', 'dewpear', 'fogpearl'], ['emberpetal', 'honeybloom', 'moonrose'], ['goldresin', 'velvetbean', 'beaconamber']],
    page: 'There are now two chairs up there. He says one is for his coat.' },
  { id: 'table', tier: 2, who: 'fia', after: 14, title: 'Ten Quiet Minutes',
    letter: 'After closing I sit down, alone, for ten minutes. {Above all, honey}. {A touch of breeze} when the door swings, {a hint of timber} from the old table, {a hint of flowers} from the glass on it.',
    clues: [['lead', 'sweet'], ['touch', 'fresh'], ['touch', 'woody'], ['touch', 'floral']],
    tray: [['dewpear', 'rainfern', 'fogpearl'], ['honeybloom', 'moonrose', 'inkflower'], ['velvetbean', 'goldresin', 'driftcedar']],
    page: 'The sign on her door now says: closed, except to friends.' },
  { id: 'light', tier: 2, who: 'ambrose', after: 30, title: 'One Light Left On',
    letter: 'For the evening when a boat is late. {Plenty of lamp}, {plenty of sea air}, {a hint of roses} from the pots by the door. And {without moss}: I scrubbed the steps for the occasion.',
    clues: [['clear', 'warm'], ['clear', 'fresh'], ['touch', 'floral'], ['none', 'woody']],
    tray: [['sunpeel', 'tidemint', 'rainfern'], ['lanternlily', 'emberpetal', 'moonrose'], ['beaconamber', 'velvetbean', 'goldresin']],
    page: 'The boat came in at half past ten. The light stayed on until eleven.' },
];
export const OPENS_AT = 14;

const VOICES = {
  marin: { yes: 'That is it. That is exactly it.', near: 'Close. I can nearly see it.', far: 'Hmm. That is somebody else’s memory.' },
  fia: { yes: 'Oh! I have to sit down. That is the one!', near: 'Nearly! Something is still in the oven.', far: 'Lovely, but not mine. Read my letter again?' },
  vito: { yes: 'Delivered to the right address.', near: 'Right street, wrong door.', far: 'Return to sender, I am afraid.' },
  ambrose: { yes: 'Yes. Well. Very good. Yes.', near: 'You are most of the way up the stairs.', far: 'I would not steer by that one.' },
};

const traitIndex = (id) => TRAITS.findIndex((t) => t.id === id);
export const brief = (id) => BRIEFS.find((b) => b.id === id);
export const phrases = (b) => [...b.letter.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);

// What each clue asks, and whether this blend gives it.
export function judge(b, d) {
  const p = profile(d);
  const text = phrases(b);
  const clues = b.clues.map(([kind, trait], i) => {
    const k = traitIndex(trait);
    const ok = STRENGTH[kind].test(p, k);
    return { kind, trait, name: TRAITS[k].name, phrase: text[i], ok, points: p[k], say: ok ? '' : advice(kind, k, p) };
  });
  const met = clues.filter((c) => c.ok).length;
  return { clues, met, solved: met === clues.length };
}
function advice(kind, k, p) {
  const name = TRAITS[k].name;
  const has = p[k] === 0 ? 'has none' : `has ${p[k]}`;
  if (kind === 'clear') return `${name} needs 3 or more. This blend ${has}.`;
  if (kind === 'touch') return p[k] ? `${name} should stay at 1 or 2. This blend has ${p[k]}.` : `${name} is missing. 1 or 2 points are enough.`;
  if (kind === 'none') return `There should be no ${name.toLowerCase()} note. This blend has ${p[k]}.`;
  const top = Math.max(...p.filter((_, i) => i !== k));
  const rival = TRAITS[p.findIndex((v, i) => i !== k && v === top)].name;
  return p[k] === top ? `${name} and ${rival.toLowerCase()} are equally strong. ${name} should lead alone.` : `${name} should lead, but ${rival.toLowerCase()} is stronger.`;
}
export function answers(b) {
  const out = [];
  for (const top of b.tray[0]) for (const heart of b.tray[1]) for (const base of b.tray[2]) if (judge(b, { top, heart, base }).solved) out.push({ top, heart, base });
  return out;
}
export function reaction(b, r) {
  const v = VOICES[b.who];
  if (r.solved) return { mood: 'joy', text: v.yes };
  return r.met * 2 >= r.clues.length ? { mood: 'thinking', text: v.near } : { mood: 'surprised', text: v.far };
}

// ---------- the saved part ----------
export function initDetective(save) {
  const src = save.detective && typeof save.detective === 'object' && !Array.isArray(save.detective) ? save.detective : {};
  const solved = {};
  const old = src.solved && typeof src.solved === 'object' ? src.solved : {};
  for (const b of BRIEFS) {
    const d = old[b.id];
    if (!d) continue;
    // an answer that cannot be read does not cost the player the solved letter
    solved[b.id] = LAYERS.every((l) => ingredient(d[l.id])?.layer === l.id) ? { top: d.top, heart: d.heart, base: d.base } : answers(b)[0];
  }
  save.detective = { ...src, solved, met: src.met === true };
  return save.detective;
}
export const isOpen = (save) => save.level >= OPENS_AT || save.stars[OPENS_AT - 1] != null;
const reached = (save, n) => save.level >= n || save.stars[n - 1] != null;
// Up to three letters wait on the counter, in order.
export const waiting = (save) => BRIEFS.filter((b) => !save.detective.solved[b.id] && reached(save, b.after)).slice(0, 3);
export const journal = (save) => BRIEFS.filter((b) => save.detective.solved[b.id]);

// Answers a letter. Notes and labels follow from how many different letters are solved
// (atelier.js), so solving the same one again can change the answer but pays nothing.
export function deliver(save, b, d) {
  const r = judge(b, d);
  if (!r.solved) return { ...r, first: false, gifts: [] };
  const first = !save.detective.solved[b.id];
  const before = solvedCount(save);
  save.detective.solved[b.id] = { top: d.top, heart: d.heart, base: d.base };
  const after = solvedCount(save);
  const gifts = [...INGREDIENTS.map((x) => ({ ...x, kind: 'note' })), ...LABELS.map((x) => ({ ...x, kind: 'label' }))].filter((x) => x.cases > before && x.cases <= after);
  return { ...r, first, gifts };
}
export const nextGift = (save) => {
  const n = solvedCount(save);
  return [...INGREDIENTS.map((x) => ({ ...x, kind: 'note' })), ...LABELS.map((x) => ({ ...x, kind: 'label' }))].filter((x) => x.cases > n).sort((a, b) => a.cases - b.cases)[0] || null;
};
