// Level quality: does each level's mechanic change the puzzle, how does it sit
// against its neighbours, and where do simulated players find it harder or easier
// than its tag says. Reads explore.json and sim.json when present.
//
//   node tools/qa/levels.mjs [--in qa-out]
import fs from 'node:fs';
import { LEVELS } from '../../src/levels.js';
import { solve } from '../../src/solver.js';
import { pourAmount, pour } from '../../src/engine.js';
import { rulesFor } from './model.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? d : process.argv[i + 1];
};
const IN = arg('in', 'qa-out');
const read = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const exp = read(`${IN}/explore.json`);
const sim = read(`${IN}/sim.json`);

// Does the best route found without the seals still work with them? If it does,
// the seals never stood in the way of the natural solution.
export function sealsMatter(lv) {
  const r = rulesFor(lv);
  const free = solve(lv.tubes, { rules: { ...r, seals: null }, limit: 200000 });
  if (!free.solvable) return null;
  let t = lv.tubes.map((x) => x.slice());
  let blocked = 0;
  for (const [a, b] of free.moves) {
    if (pourAmount(t, a, b, r) === 0) blocked++;
    t = pour(t, a, b, { ...r, seals: null }).tubes;
  }
  const withSeals = solve(lv.tubes, { rules: r, limit: 200000 });
  return { blocked, parFree: free.moves.length, par: withSeals.moves ? withSeals.moves.length : null };
}

// How many pours of the solution lift a layer from a still-frosted bottle: the
// frost hides information the player needs at that moment.
export function frostMatters(lv) {
  const r = rulesFor(lv);
  const res = solve(lv.tubes, { rules: r, limit: 200000 });
  if (!res.solvable) return null;
  let t = lv.tubes.map((x) => x.slice());
  const hidden = t.map((x) => (x.length ? Math.min(lv.hidden, x.length - 1) : 0));
  let blind = 0;
  for (const [a, b] of res.moves) {
    if (hidden[a] > 0) blind++;
    t = pour(t, a, b, r).tubes;
    if (hidden[a] > Math.max(0, t[a].length - 1)) hidden[a] = Math.max(0, t[a].length - 1);
  }
  return { blind, of: res.moves.length };
}

const shape = (lv) => `${lv.tubes.length}b/${new Set(lv.tubes.flat()).size}c/${lv.capacity || 4}`;
const winRate = (L, agents) => {
  if (!sim) return null;
  const row = sim.perLevel.find((r) => r.level === L + 1);
  if (!row) return null;
  const a = agents.map((k) => row.agents[k]).filter(Boolean);
  const won = a.reduce((x, y) => x + y.won, 0);
  const runs = a.reduce((x, y) => x + y.runs, 0);
  return runs ? won / runs : null;
};
// Fails per run for everyday players: how often the blend is interrupted.
const failRate = (L) => {
  if (!sim) return null;
  const row = sim.perLevel.find((r) => r.level === L + 1);
  const a = ['first-time', 'no-boosters', 'impatient', 'random'].map((k) => row.agents[k]);
  return a.reduce((x, y) => x + y.fails, 0) / a.reduce((x, y) => x + y.runs, 0);
};

function main() {
const rows = [];
const flags = [];
LEVELS.forEach((lv, L) => {
  const mech = [lv.hidden ? 'frost' : '', lv.seals ? 'seals' : '', lv.recipe ? 'recipe' : '', lv.capacity === 5 ? 'grand' : ''].filter(Boolean).join('+') || 'plain';
  const e = exp && exp.find((x) => x.level === L + 1);
  const traps = e && e.complete ? e.deadShare : null;
  const fr = failRate(L);
  const row = { L: L + 1, tag: lv.tag || '', mech, shape: shape(lv), par: lv.stats?.moves || null, traps, firstTrap: e && e.complete ? e.firstDeadAt : null, fails: fr };
  if (lv.seals) row.seals = sealsMatter(lv);
  if (lv.hidden) row.frost = frostMatters(lv);
  rows.push(row);
});
rows.forEach((r, i) => {
  const prev = rows[i - 1];
  const next = rows[i + 1];
  if (r.seals && r.seals.blocked === 0) flags.push(`L${r.L}: the seals never block the seal-free solution (decorative on the best route)`);
  if (r.frost && r.frost.blind === 0) flags.push(`L${r.L}: no pour of the solution lifts from a frosted bottle (frost hides nothing that matters)`);
  if (prev && prev.shape === r.shape && prev.mech === r.mech && Math.abs((prev.par || 0) - (r.par || 0)) <= 2) flags.push(`L${r.L}: same shape, mechanic and length as L${prev.L}`);
  if (r.L > 12 && r.traps === 0 && !r.tag) flags.push(`L${r.L}: no board can be lost (a breather after the tutorial)`);
  if (prev && next && r.fails != null && !r.tag && r.fails > 2 * Math.max(prev.fails, next.fails) && r.fails > 0.5) flags.push(`L${r.L}: untagged spike, ${r.fails.toFixed(2)} fails per run against ${prev.fails.toFixed(2)} and ${next.fails.toFixed(2)} either side`);
  if (r.tag && r.fails != null && prev && r.fails < prev.fails) flags.push(`L${r.L}: tagged ${r.tag} but fewer fails per run than L${prev.L}`);
});

const pct = (x) => (x == null ? '?' : (x * 100).toFixed(1) + '%');
console.log('| L | Tag | Mechanic | Shape (bottles/colors/cap) | Par | Traps | First trap | Fails per run | Mechanic check |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const r of rows) {
  const m = r.seals ? `seals block ${r.seals.blocked} of ${r.seals.parFree} free-route pours` : r.frost ? `${r.frost.blind} of ${r.frost.of} pours lift from frost` : '';
  console.log(`| ${r.L} | ${r.tag} | ${r.mech} | ${r.shape} | ${r.par ?? ''} | ${pct(r.traps)} | ${r.firstTrap ?? ''} | ${r.fails == null ? '?' : r.fails.toFixed(2)} | ${m} |`);
}
console.log('\nFlags:\n' + (flags.length ? flags.map((f) => '- ' + f).join('\n') : '- none'));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
