import test from 'node:test';
import assert from 'node:assert/strict';
import { THEME } from '../src/theme.js';
import { MARK_NAMES, markPath, inkOn } from '../src/marks.js';
import { INGREDIENTS } from '../src/atelier.js';
import { themeFor } from '../src/recipes-ui.js';

// The outline of a mark as a list of drawing calls.
const outline = (m) => {
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a.map((v) => (typeof v === 'number' ? +v.toFixed(3) : v))]) });
  markPath(ctx, m, 10);
  return calls;
};
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('every essence and every ingredient has a mark of its own', () => {
  assert.equal(new Set(THEME.marks).size, THEME.colors.length);
  const rare = themeFor(THEME, INGREDIENTS.map((i) => i.id));
  assert.equal(new Set(rare.marks).size, INGREDIENTS.length);
  for (const m of [...THEME.marks, ...rare.marks]) assert.ok(MARK_NAMES[m]);
});

test('all marks are different drawings and stay inside their circle', () => {
  const all = MARK_NAMES.map((_, m) => JSON.stringify(outline(m)));
  assert.equal(new Set(all).size, MARK_NAMES.length);
  for (const m of MARK_NAMES.keys()) for (const [k, ...a] of outline(m)) if (k === 'lineTo' || k === 'moveTo') assert.ok(Math.hypot(...a) < 14.5, `${MARK_NAMES[m]} ${k} ${a}`);
});

test('a mark is readable on its own color', () => {
  const rare = themeFor(THEME, INGREDIENTS.map((i) => i.id));
  for (const hex of [...THEME.colors, ...rare.colors]) assert.ok(ratio(inkOn(hex)[0], hex) >= 2.7, `${hex} ${ratio(inkOn(hex)[0], hex).toFixed(2)}`);
});

test('every essence belongs to a fragrance family, which shapes its stopper', () => {
  const rare = themeFor(THEME, INGREDIENTS.map((i) => i.id));
  for (const f of [...THEME.families, ...rare.families]) assert.ok(['floral', 'fresh', 'warm', 'woody'].includes(f), f);
  assert.equal(new Set(THEME.families).size, 4);
});
