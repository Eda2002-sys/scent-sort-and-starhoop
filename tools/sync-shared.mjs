// games/shared/journey.js is the source; each game gets a copy in the form it loads.
//   node tools/sync-shared.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';

const at = (p) => new URL(`../games/${p}`, import.meta.url);
const src = readFileSync(at('shared/journey.js'), 'utf8');
const names = [...src.matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
const NOTE = '// Copy of games/shared/journey.js, written by tools/sync-shared.mjs. Do not edit here.\n';
const out = {
  'scent-sort/src/journey.js': NOTE + src,
  'starhoop/js/journey.js': `${NOTE}(function (root) {\n'use strict';\n${src.replace(/^export /gm, '')}\nconst api = { ${names.join(', ')} };\nif (typeof module === 'object' && module.exports) module.exports = api;\nelse { root.SH = root.SH || {}; root.SH.Journey = api; }\n})(typeof self !== 'undefined' ? self : this);\n`,
};
let bad = 0;
for (const [p, text] of Object.entries(out)) {
  if (!process.argv.includes('--check')) writeFileSync(at(p), text);
  else if (readFileSync(at(p), 'utf8') !== text) { bad++; console.log(`${p} is not in step with games/shared/journey.js`); }
}
process.exit(bad ? 1 : 0);
