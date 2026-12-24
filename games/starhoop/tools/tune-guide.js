/* Guide tuner (D66). Measures every level with the simulated players (tools/player.js) at
   several dotted-line lengths, then picks for each level the length whose first-play clear
   rate is closest to a target curve. The guide only changes how far the dotted line reaches:
   hoops, planets and the winning flight stay as designed.

   Target (HYPOTHESIS, a design choice, checked by the ramp rules in tools/ramp.js):
   - ordinary levels: Levels 1 to 10 keep their own measured rate; then 72% in Levels 11 to 20,
     62% in 21 to 30, 52% in 31 to 40, 44% in 41 to 50, falling a little inside each block
   - Hard levels: 22 points below their block, Super Hard (Level 50): 30 points below
   - the level after a Hard level: 6 points above its block (a rest)

   node tools/tune-guide.js [runs]        prints the table
   node tools/tune-guide.js [runs] --write  writes the chosen guides into tools/drafts.js */
'use strict';
const fs = require('fs'), path = require('path');
const { play } = require('./player.js');
const LEVELS = require('../js/levels.js');
const GUIDES = [0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4];
const runs = +(process.argv.find((a) => /^\d+$/.test(a)) || 150);

const block = (id) => [0, 72, 62, 52, 44][Math.floor((id - 1) / 10)];
function target(l, prev) {
  if (l.id <= 10) return null;
  const b = block(l.id) - ((l.id - 1) % 10) * 0.6;
  if (l.hard === 'super') return b - 30;
  if (l.hard) return b - 22;
  if (prev && prev.hard) return b + 6;
  return b;
}
const rate = (l, g) => { const x = Object.assign({}, l, { guide: g }); return 100 * (play(x, 'casual', runs).clear + play(x, 'good', runs).clear) / 2; };

const out = [];
LEVELS.forEach((l, i) => {
  const t = target(l, LEVELS[i - 1]);
  if (t == null) { out.push({ id: l.id, guide: 1, clear: rate(l, 1), target: null }); return; }
  let best = null;
  for (const g of GUIDES) {
    if (!l.hard && g < 1) continue; // only Hard levels may get a shorter line than standard
    const c = rate(l, g), err = Math.abs(c - t) + (g - 1) * 1.5; // prefer the standard line
    if (!best || err < best.err) best = { g, c, err };
  }
  out.push({ id: l.id, name: l.name, hard: l.hard || '', guide: best.g, clear: best.c, target: t, before: rate(l, 1) });
  console.log(`${String(l.id).padStart(2)} ${(l.hard || '').padEnd(5)} target ${t.toFixed(0).padStart(3)}  before ${out[out.length - 1].before.toFixed(0).padStart(3)}  guide ${String(best.g).padEnd(4)} -> ${best.c.toFixed(0)}`);
});

if (process.argv.includes('--write')) {
  const f = path.join(__dirname, 'drafts.js');
  let s = fs.readFileSync(f, 'utf8');
  for (const o of out) {
    const re = new RegExp(`(\\{ id: ${o.id}, name: '[^']*',)( guide: [\\d.]+,)?`);
    s = s.replace(re, (m, head) => o.guide === 1 ? head : `${head} guide: ${o.guide},`);
  }
  fs.writeFileSync(f, s);
  console.log('guides written to tools/drafts.js');
}
