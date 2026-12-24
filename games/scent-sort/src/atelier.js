// The Perfume Atelier: rules only (atelier-art.js draws, atelier-ui.js is the screen).
//
// A perfume is one top, one heart and one base note. Every note shows its character
// as points in five traits, and a blend is simply their sum, so the result can be
// read before it is made. There are no wrong blends.
//
// Which notes a player owns is worked out from the campaign progress each time; it is
// never stored. A note can therefore not be paid twice, lost or used up.
export const TRAITS = [
  { id: 'fresh', name: 'Fresh', color: '#3f9fb8', means: 'sea air, rain, citrus peel' },
  { id: 'floral', name: 'Floral', color: '#c9567f', means: 'petals, gardens, spring' },
  { id: 'warm', name: 'Warm', color: '#d9832b', means: 'spice, sunlight, a lit stove' },
  { id: 'woody', name: 'Woody', color: '#7d5a3a', means: 'timber, moss, old boats' },
  { id: 'sweet', name: 'Sweet', color: '#b88a1f', means: 'honey, fruit, warm milk' },
];
export const LAYERS = [
  { id: 'top', name: 'Top', means: 'the first impression' },
  { id: 'heart', name: 'Heart', means: 'the character' },
  { id: 'base', name: 'Base', means: 'what stays' },
];

// t: points in the order of TRAITS. level: owned once that level is finished.
export const INGREDIENTS = [
  { id: 'tidemint', name: 'Tidemint', layer: 'top', t: [4, 0, 0, 0, 0], color: '#58c3c4', level: 6, from: 'Grows between the harbor stones, just above the tide.' },
  { id: 'sunpeel', name: 'Sunpeel', layer: 'top', t: [2, 0, 2, 0, 0], color: '#f2b632', level: 6, from: 'Fruit rind dried on the bakery roof.' },
  { id: 'rainfern', name: 'Rainfern', layer: 'top', t: [2, 0, 0, 2, 0], color: '#5f9e6e', level: 16, from: 'Opens only while it rains.' },
  { id: 'dewpear', name: 'Dewpear', layer: 'top', t: [1, 0, 0, 0, 3], color: '#b9cf62', level: 28, from: 'Picked before the sun reaches the orchard.' },
  { id: 'moonrose', name: 'Moonrose', layer: 'heart', t: [0, 4, 0, 0, 0], color: '#e08aa6', level: 6, from: 'A pale rose that opens after dark.' },
  { id: 'honeybloom', name: 'Honeybloom', layer: 'heart', t: [0, 2, 0, 0, 2], color: '#efb95c', level: 6, from: 'The bees of Rose Bay will not leave it alone.' },
  { id: 'lanternlily', name: 'Lantern Lily', layer: 'heart', t: [2, 2, 0, 0, 0], color: '#a9a2dc', level: 10, from: 'White bells from the path to the lighthouse.' },
  { id: 'emberpetal', name: 'Emberpetal', layer: 'heart', t: [0, 1, 3, 0, 0], color: '#dd5f3c', level: 20, from: 'A red petal with a bite of pepper.' },
  { id: 'driftcedar', name: 'Driftcedar', layer: 'base', t: [1, 0, 0, 3, 0], color: '#a9784c', level: 6, from: 'Cedar that came home with the tide.' },
  { id: 'velvetbean', name: 'Velvet Bean', layer: 'base', t: [0, 0, 1, 0, 3], color: '#c79a63', level: 6, from: 'A dark pod with a soft, creamy scent.' },
  { id: 'goldresin', name: 'Goldresin', layer: 'base', t: [0, 0, 3, 1, 0], color: '#d98f2b', level: 13, from: 'Hardened drops from the old pine by the square.' },
  { id: 'nightmoss', name: 'Nightmoss', layer: 'base', t: [0, 1, 0, 3, 0], color: '#5c6a4a', level: 24, from: 'Velvety moss from the north side of the lighthouse.' },
  // Three rare notes, thanks from the neighbors. cases: letters solved (detective.js).
  { id: 'fogpearl', name: 'Fog Pearl', layer: 'top', t: [2, 1, 0, 0, 1], color: '#b9c9d6', cases: 4, from: 'Morning fog, caught in a jar. Do not ask Marin how.' },
  { id: 'inkflower', name: 'Inkflower', layer: 'heart', t: [0, 2, 0, 2, 0], color: '#5a4fae', cases: 8, from: 'Vito found it growing through a sack of old letters.' },
  { id: 'beaconamber', name: 'Beacon Amber', layer: 'base', t: [2, 0, 2, 0, 0], color: '#f0a440', cases: 12, from: 'It washes up under the lighthouse, still warm.' },
];
export const OPENS_AT = 6; // levels finished

export const BOTTLES = [
  { id: 'harbor', name: 'Harbor' },
  { id: 'drop', name: 'Raindrop' },
  { id: 'lantern', name: 'Lantern' },
  { id: 'moon', name: 'Full Moon' },
  { id: 'column', name: 'Pier' },
  { id: 'shell', name: 'Seashell' },
];
export const CAPS = [
  { id: 'crystal', name: 'Cut crystal' },
  { id: 'brass', name: 'Ribbed brass' },
  { id: 'wood', name: 'Driftwood' },
  { id: 'bulb', name: 'Silk bulb' },
];
export const LABELS = [
  { id: 'arch', name: 'Ivory arch' },
  { id: 'ink', name: 'Ink band' },
  { id: 'wreath', name: 'Garden wreath' },
  { id: 'wave', name: 'Paper wave' },
  { id: 'seal', name: 'Wax seal' },
  { id: 'stamp', name: 'Postage stamp' },
  { id: 'letter', name: 'Love letter', cases: 6 },
  { id: 'chart', name: 'Sea chart', cases: 10 },
  { id: 'beacon', name: 'Night beacon', cases: 15 },
];
export const ACCENTS = [
  { id: 'none', name: 'Nothing' },
  { id: 'ribbon', name: 'Ribbon' },
  { id: 'tassel', name: 'Tassel' },
  { id: 'sprig', name: 'Dried sprig' },
  { id: 'charm', name: 'Shell charm' },
];

// Signature accords: blends with a name of their own, noted in the atelier's book when
// the player finds them. Every other blend is described by its strongest traits.
export const ACCORDS = [
  ['tidemint', 'moonrose', 'driftcedar', 'Garden by the Pier', 'Roses with their roots in salt.'],
  ['tidemint', 'moonrose', 'velvetbean', 'First Swim', 'Cold water, then a warm towel.'],
  ['tidemint', 'honeybloom', 'driftcedar', 'Beekeeper’s Boat', 'Honey carried across the bay.'],
  ['tidemint', 'honeybloom', 'velvetbean', 'Ice Cream Weather', 'Mint and cream on the sea wall.'],
  ['sunpeel', 'moonrose', 'driftcedar', 'Open Shutters', 'Morning light on a wooden floor.'],
  ['sunpeel', 'moonrose', 'velvetbean', 'Sunday Dress', 'Pressed, bright and a little proud.'],
  ['sunpeel', 'honeybloom', 'velvetbean', 'Bakery Queue', 'Worth getting up for.'],
  ['sunpeel', 'honeybloom', 'driftcedar', 'Orchard Ladder', 'Fruit, bees and warm timber.'],
  ['tidemint', 'lanternlily', 'driftcedar', 'Clear Horizon', 'Nothing between you and the island.'],
  ['tidemint', 'lanternlily', 'velvetbean', 'Clean Linen', 'Sheets that dried in the sea wind.'],
  ['sunpeel', 'lanternlily', 'goldresin', 'Lighthouse Stairs', 'Bright at the top, warm all the way up.'],
  ['tidemint', 'moonrose', 'goldresin', 'Late Ferry', 'Cool air outside, a lamp within.'],
  ['sunpeel', 'moonrose', 'goldresin', 'Golden Hour', 'The ten minutes when the bay turns gold.'],
  ['rainfern', 'moonrose', 'driftcedar', 'Rain on the Garden', 'Wet leaves and one open rose.'],
  ['rainfern', 'lanternlily', 'driftcedar', 'Forest Path', 'Green shade, white flowers.'],
  ['rainfern', 'honeybloom', 'velvetbean', 'Picnic in the Rain', 'Nobody minded.'],
  ['sunpeel', 'emberpetal', 'goldresin', 'Bonfire Night', 'Sparks over the beach.'],
  ['rainfern', 'emberpetal', 'goldresin', 'Stove and Storm', 'Rain on the glass, tea on the stove.'],
  ['tidemint', 'emberpetal', 'velvetbean', 'Night Market', 'Spice, sugar and sea air.'],
  ['rainfern', 'moonrose', 'nightmoss', 'Secret Courtyard', 'Behind the wall, somebody planted roses.'],
  ['tidemint', 'lanternlily', 'nightmoss', 'North Shore', 'The quiet side of the lighthouse.'],
  ['dewpear', 'honeybloom', 'velvetbean', 'Childhood Kitchen', 'Everything on the high shelf.'],
  ['dewpear', 'moonrose', 'nightmoss', 'Walled Orchard', 'Pears, petals and old stone.'],
  ['dewpear', 'emberpetal', 'goldresin', 'Harvest Supper', 'A long table and a late sun.'],
].map(([top, heart, base, name, line]) => ({ id: `${top}.${heart}.${base}`, top, heart, base, name, line }));

const byId = (list, id) => list.find((x) => x.id === id);
export const ingredient = (id) => byId(INGREDIENTS, id);
export const accordOf = (d) => ACCORDS.find((a) => a.top === d.top && a.heart === d.heart && a.base === d.base) || null;

export const isOpen = (save) => save.level >= OPENS_AT || save.stars[OPENS_AT - 1] != null;
export const solvedCount = (save) => Object.keys(save.detective?.solved || {}).length;
export const owned = (save, x) => (x.cases ? solvedCount(save) >= x.cases : !x.level || save.level >= x.level || save.stars[x.level - 1] != null);
export const ownedList = (save, layer) => INGREDIENTS.filter((i) => (!layer || i.layer === layer) && owned(save, i));
// The notes that finishing this level brings, for the win card (first clear only).
export const newAt = (levelIndex) => INGREDIENTS.filter((i) => i.level === levelIndex + 1);

export function profile({ top, heart, base }) {
  const sum = [0, 0, 0, 0, 0];
  for (const id of [top, heart, base]) ingredient(id)?.t.forEach((v, k) => (sum[k] += v));
  return sum;
}

const SIDE = { fresh: 'an airy', floral: 'a flowery', warm: 'a glowing', woody: 'a grounded', sweet: 'a soft, sweet' };
// One plain sentence: what leads, and what stands behind it.
export function describe(d) {
  const p = profile(d);
  const max = Math.max(...p);
  if (!max) return '';
  const lead = TRAITS.filter((_, k) => p[k] === max);
  if (lead.length > 2) return 'Balanced, with no note louder than the others.';
  if (lead.length === 2) return `${lead[0].name} and ${lead[1].name.toLowerCase()} in equal parts.`;
  const rest = TRAITS.map((t, k) => ({ t, v: p[k] })).filter((x) => x.t !== lead[0] && x.v >= 2).sort((a, b) => b.v - a.v);
  return rest.length ? `${lead[0].name}, with ${SIDE[rest[0].t.id]} side.` : `${lead[0].name}, and proud of it.`;
}

// The liquid takes its color from the three notes, the heart counting most. A plain
// average of opposite colors is gray, so the mix keeps its hue and stays a clear liquid.
const HSL = new Map();
function hsl(hex) {
  if (HSL.has(hex)) return HSL.get(hex);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, c = max - min;
  const s = c ? c / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !c ? 0 : max === r ? ((g - b) / c + 6) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  HSL.set(hex, [h * 60, s, l]);
  return HSL.get(hex);
}
export function tint(d) {
  let x = 0, y = 0, s = 0, l = 0;
  for (const [id, w] of [[d.top, 0.27], [d.heart, 0.46], [d.base, 0.27]]) {
    const [h, si, li] = hsl(ingredient(id)?.color || '#d9b26a');
    x += Math.cos((h * Math.PI) / 180) * w;
    y += Math.sin((h * Math.PI) / 180) * w;
    s += si * w;
    l += li * w;
  }
  const h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  s = Math.max(0.46, Math.min(0.78, s));
  l = Math.max(0.5, Math.min(0.66, l + 0.04));
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round((l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// ---------- names ----------
export const NAME_MAX = 22;
export const cleanName = (s) => Array.from(String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim();
const FIRST = {
  fresh: ['Morning', 'Open', 'Clear', 'Tidal'],
  floral: ['Blooming', 'Garden', 'Petal', 'Spring'],
  warm: ['Amber', 'Golden', 'Hearth', 'Evening'],
  woody: ['Cedar', 'Quiet', 'Harbor', 'Moss'],
  sweet: ['Honeyed', 'Velvet', 'Sugar', 'Sunday'],
};
const SECOND = ['Letter', 'Window', 'Promise', 'Promenade', 'Waltz', 'Secret', 'Bay', 'Hour'];
export function suggestName(d, n = 0) {
  const p = profile(d);
  const lead = TRAITS[p.indexOf(Math.max(...p))].id;
  const seed = p.reduce((s, v, k) => s + v * (k + 1), 0) + n;
  return `${FIRST[lead][seed % 4]} ${SECOND[(seed * 3 + n) % 8]}`;
}

// ---------- the saved collection ----------
export const DISPLAY_MAX = 3;
const LOOK = { bottle: BOTTLES, cap: CAPS, label: LABELS, accent: ACCENTS };

export function validDesign(d) {
  return !!d && typeof d === 'object' && LAYERS.every((l) => ingredient(d[l.id])?.layer === l.id);
}
function look(d) {
  const out = {};
  for (const [k, list] of Object.entries(LOOK)) out[k] = byId(list, d?.[k]) ? d[k] : list[0].id;
  return out;
}
// Repairs what is stored. A perfume that cannot be read is dropped; nothing else is.
export function initAtelier(save) {
  const a = save.atelier && typeof save.atelier === 'object' && !Array.isArray(save.atelier) ? save.atelier : {};
  const seen = new Set();
  a.creations = (Array.isArray(a.creations) ? a.creations : [])
    .filter((c) => validDesign(c) && typeof c.id === 'string' && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ ...c, ...look(c), name: cleanName(c.name) || suggestName(c) }));
  a.display = [...new Set(Array.isArray(a.display) ? a.display : [])].filter((id) => seen.has(id)).slice(0, DISPLAY_MAX);
  if (a.draft && typeof a.draft !== 'object') a.draft = null;
  a.met = a.met === true;
  save.atelier = a;
  return a;
}

const newId = (a) => {
  let n = a.creations.length + 1;
  while (a.creations.some((c) => c.id === `p${n}`)) n++;
  return `p${n}`;
};
export function draftOf(save) {
  const a = save.atelier;
  const d = a.draft || {};
  const out = { ...look(d), name: typeof d.name === 'string' ? d.name : '' };
  for (const l of LAYERS) {
    const i = ingredient(d[l.id]);
    out[l.id] = i && i.layer === l.id && owned(save, i) ? i.id : null;
  }
  a.draft = out;
  return out;
}
// Bottles the draft: it is stored before any animation, once. Calling it again without
// a new draft does nothing, so a double tap or a reload cannot make a second bottle.
export function bottleDraft(save) {
  const a = save.atelier;
  const d = a.draft;
  if (!validDesign(d) || !LAYERS.every((l) => owned(save, ingredient(d[l.id])))) return null;
  const accord = accordOf(d);
  const fresh = !!accord && !a.creations.some((c) => accordOf(c) === accord);
  const made = { id: newId(a), top: d.top, heart: d.heart, base: d.base, ...look(d), name: cleanName(d.name) || suggestName(d) };
  a.creations.push(made);
  a.draft = null;
  if (a.display.length < DISPLAY_MAX) a.display.push(made.id);
  return { made, accord, fresh };
}
export function rename(save, id, name) {
  const c = byId(save.atelier.creations, id);
  const n = cleanName(name);
  if (!c || !n) return false;
  c.name = n;
  return true;
}
// Puts a perfume on the shop shelf, or takes it off. When three are standing, the one
// that has stood longest makes room.
export function toggleDisplay(save, id) {
  const a = save.atelier;
  if (!byId(a.creations, id)) return false;
  if (a.display.includes(id)) a.display = a.display.filter((x) => x !== id);
  else a.display = [...a.display, id].slice(-DISPLAY_MAX);
  return true;
}
export const displayed = (save) => save.atelier.display.map((id) => byId(save.atelier.creations, id)).filter(Boolean);
export const foundAccords = (save) => ACCORDS.filter((a) => save.atelier.creations.some((c) => accordOf(c) === a));

// Signature Recipes (recipes.js) leaves its marks on the perfume itself. The strongest
// one shows on the bottle as a seal with one, two or three drops.
const SIG_TIER = { r1: 1, r2: 1, r3: 1, r4: 1, r5: 2, r6: 2, r7: 2, r8: 2, r9: 3, r10: 3, r11: 3, r12: 3 };
export const tierOf = (d) => Math.max(0, ...Object.keys(d?.sig || {}).map((k) => SIG_TIER[k] || 0));
