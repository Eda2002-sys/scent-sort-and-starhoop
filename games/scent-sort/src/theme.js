// Essences: each color is a named perfume ingredient. Hues are spread so no two
// neighbors are easy to confuse (Magic Sort's hard levels put blue, cyan, lavender
// and purple side by side).
// Measured with CIEDE2000 (tools/palette-check.py): the closest pair is 16.8 for
// normal vision, 7.8 under deuteranopia and 9.1 under protanopia. The first palette
// scored 1.9 for Violet and Iris under deuteranopia, so those two now differ in
// lightness, not only in hue, and Amber and Bergamot were pulled apart the same way.
// Fig Leaf was darkened a step on 14 Dec: on a real phone it sat close to Sea Salt
// on Level 7 (20.9 then, now out of the five closest pairs, with no pair made worse).
export const ESSENCES = [
  { name: 'Rose', family: 'floral', hex: '#d8435f' },
  { name: 'Amber', family: 'warm', hex: '#e2b419' },
  { name: 'Fig Leaf', family: 'fresh', hex: '#35997f' },
  { name: 'Violet', family: 'floral', hex: '#4e3dce' },
  { name: 'Neroli', family: 'fresh', hex: '#f07a33' },
  { name: 'Iris', family: 'floral', hex: '#2570b0' },
  { name: 'Bergamot', family: 'fresh', hex: '#bddb70' },
  { name: 'Peony', family: 'floral', hex: '#e36fb6' },
  { name: 'Tobacco', family: 'woody', hex: '#8f5533' },
  { name: 'Sea Salt', family: 'fresh', hex: '#4cc6df' },
  { name: 'Vanilla', family: 'warm', hex: '#f3dfb0' },
  { name: 'Oud', family: 'woody', hex: '#3e2f4f' },
];

export const THEME = {
  colors: ESSENCES.map((e) => e.hex),
  names: ESSENCES.map((e) => e.name),
  marks: ESSENCES.map((_, i) => i), // marks.js
  families: ESSENCES.map((e) => e.family), // the shape of the stopper
  gold: '#d9b26a',
  goldLight: '#fbe7b5',
  goldDeep: '#8c6427',
  wood: '#5a3426',
  woodLight: '#8a5638',
};
