// Independent audit of the 50 main levels, separate from the tool that built them.
// For every level it measures: colors, flacons, empty room, layers per flacon,
// frost and seals, starting fragmentation, a valid solution and its length, the
// proven shortest solution where a breadth-first search can finish, decision
// points along the solution, how often simulated players clear it, and, for
// frosted levels, whether the level is solvable in EVERY arrangement of the
// frosted layers a player could imagine (they see only what is above the frost).
// It also looks for duplicate and near-duplicate levels: the same layout up to a
// renaming of colors and a reordering of flacons.
//
// Usage: node tools/level-audit.mjs [--json out.json] [--quick]
import { writeFileSync } from 'node:fs';
import { LEVELS } from '../src/levels.js';
import { solve } from '../src/solver.js';
import { legalMoves, pour, isSolvedTube, isWon } from '../src/engine.js';
import { clearRate, rulesForLevel } from './player-sim.mjs';
import { frostWorlds } from './frost.mjs';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;

const colorsOf = (tubes) => [...new Set(tubes.flat())];
function fragments(tubes) {
  let n = 0;
  for (const t of tubes) for (let i = 1; i < t.length; i++) if (t[i] !== t[i - 1]) n++;
  return n;
}
const key = (tubes) => tubes.map((t) => t.join(',')).join('|');

// Shortest solution by breadth-first search, if it finishes inside the cap.
function shortest(start, rules, cap) {
  let frontier = [start];
  const seen = new Set([key(start)]);
  for (let depth = 0; depth < 80; depth++) {
    const next = [];
    for (const s of frontier) {
      if (isWon(s, rules)) return { proven: true, moves: depth };
      for (const [a, b] of legalMoves(s, rules)) {
        const t = pour(s, a, b, rules).tubes;
        const k = key(t);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push(t);
        if (seen.size > cap) return { proven: false, lowerBound: depth + 1 };
      }
    }
    if (!next.length) return { proven: true, moves: null };
    frontier = next;
  }
  return { proven: false };
}

// Along a solution, how many positions offer a real choice (3+ legal pours that
// are not simply moving a finished scent around).
function decisions(start, moves, rules) {
  let s = start;
  let choice = 0;
  let total = 0;
  for (const [a, b] of moves) {
    const legal = legalMoves(s, rules).filter(([x]) => !isSolvedTube(s[x], rules.capacity));
    total += legal.length;
    if (legal.length >= 3) choice++;
    s = pour(s, a, b, rules).tubes;
  }
  return { choice, avgOptions: +(total / Math.max(1, moves.length)).toFixed(1) };
}

// Canonical form up to color renaming and flacon order: relabel colors in order of
// first appearance after sorting flacons by their own shape, then try every order
// of flacons that share a shape signature (small, so brute force is fine).
function shape(t) {
  const m = new Map();
  return t.map((c) => (m.has(c) ? m.get(c) : (m.set(c, m.size), m.get(c)))).join('');
}
function canon(lv) {
  const tubes = lv.tubes.filter((t) => t.length).map((t) => t.slice());
  tubes.sort((a, b) => (shape(a) + ':' + a.length).localeCompare(shape(b) + ':' + b.length));
  const m = new Map();
  const relabeled = tubes.map((t) => t.map((c) => (m.has(c) ? m.get(c) : (m.set(c, m.size), m.get(c)))));
  return relabeled.map((t) => t.join('')).sort().join('|') + `#e${lv.tubes.filter((t) => !t.length).length}c${lv.capacity ?? 4}h${lv.hidden ?? 0}`;
}
// Near-duplicate: the largest number of flacons two levels share exactly under one
// consistent renaming of colors (depth-first search with a step cap). Sharing
// common patterns like "two of one color on top" is not enough.
function sharedFlacons(A, B, capSteps = 200000) {
  const a = A.filter((t) => t.length);
  const b = B.filter((t) => t.length);
  let best = 0;
  let steps = 0;
  const used = new Array(b.length).fill(false);
  const fwd = new Map();
  const back = new Map();
  function fits(x, y, added) {
    if (x.length !== y.length) return false;
    for (let k = 0; k < x.length; k++) {
      const f = fwd.get(x[k]);
      const g = back.get(y[k]);
      if (f === undefined && g === undefined) { fwd.set(x[k], y[k]); back.set(y[k], x[k]); added.push(x[k]); }
      else if (f !== y[k] || g !== x[k]) return false;
    }
    return true;
  }
  function go(i, matched) {
    if (++steps > capSteps) return;
    if (matched + (a.length - i) <= best) return;
    if (i === a.length) { best = Math.max(best, matched); return; }
    for (let j = 0; j < b.length; j++) {
      if (used[j]) continue;
      const added = [];
      if (fits(a[i], b[j], added)) {
        used[j] = true;
        go(i + 1, matched + 1);
        used[j] = false;
      }
      for (const c of added) { back.delete(fwd.get(c)); fwd.delete(c); }
    }
    go(i + 1, matched);
  }
  go(0, 0);
  return { shared: best, of: Math.max(a.length, b.length) };
}

const rows = [];
const t0 = Date.now();
for (let i = 0; i < LEVELS.length; i++) {
  const lv = LEVELS[i];
  const rules = rulesForLevel(lv);
  const n = i + 1;
  const filled = lv.tubes.filter((t) => t.length).length;
  const empties = lv.tubes.length - filled;
  const sol = solve(lv.tubes, { rules, limit: 400000 });
  const sh = quick ? { proven: false } : shortest(lv.tubes, rules, 250000);
  const dec = sol.solvable ? decisions(lv.tubes, sol.moves, rules) : null;
  const casual = quick ? null : clearRate(lv.tubes, rules, { kind: 'casual', runs: 120 }).rate;
  const good = quick ? null : clearRate(lv.tubes, rules, { kind: 'good', runs: 60 }).rate;
  const frost = frostWorlds(lv, rules, quick ? 8 : 30, 120000);
  const row = {
    level: n,
    tag: lv.tag || '',
    mechanics: [lv.hidden ? `frost${lv.hidden}` : '', lv.seals ? `seals${lv.seals.filter((x) => x !== null).length}` : '', lv.recipe ? 'recipe' : '', (lv.capacity ?? 4) === 5 ? 'grand5' : ''].filter(Boolean).join('+') || 'plain',
    colors: colorsOf(lv.tubes).length,
    flacons: lv.tubes.length,
    empties,
    capacity: lv.capacity ?? 4,
    fragments: fragments(lv.tubes),
    solvable: sol.solvable,
    solution: sol.solvable ? sol.moves.length : null,
    shortest: sh.proven ? sh.moves : null,
    shortestLowerBound: sh.proven ? null : sh.lowerBound ?? null,
    decisionPoints: dec?.choice ?? null,
    avgOptions: dec?.avgOptions ?? null,
    casual,
    good,
    frost,
    canon: canon(lv),
  };
  rows.push(row);
  process.stderr.write(`L${n} ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
}

// Duplicates and near-duplicates.
const dups = [];
for (let a = 0; a < rows.length; a++)
  for (let b = a + 1; b < rows.length; b++) {
    const A = rows[a], B = rows[b];
    if (A.canon === B.canon) { dups.push({ a: A.level, b: B.level, kind: 'identical up to color names and flacon order' }); continue; }
    const { shared, of } = sharedFlacons(LEVELS[a].tubes, LEVELS[b].tubes);
    if (shared >= 3 && shared / of >= 0.4) dups.push({ a: A.level, b: B.level, kind: `near: ${shared} of ${of} flacons identical under one color renaming` });
  }

const pct = (x) => (x == null ? '  -' : `${Math.round(x * 100)}`.padStart(3) + '%');
const lines = [];
lines.push('Level audit (tools/level-audit.mjs). "sol" is a valid solution from best-first search, not proven shortest;');
lines.push('"min" is proven shortest by breadth-first search (">n" = search capped, shortest is at least n).');
lines.push('"frost" = arrangements of the frosted layers a player could believe that are solvable / sampled.');
lines.push('');
lines.push('lvl tag    mechanics             col fl  em cap frag  sol  min  dec opts casual good  frost');
for (const r of rows) {
  const min = r.shortest != null ? String(r.shortest) : r.shortestLowerBound != null ? '>' + r.shortestLowerBound : '-';
  const fr = r.frost ? `${r.frost.ok}/${r.frost.samples}${r.frost.unknown ? ` (${r.frost.unknown}?)` : ''}` : '';
  lines.push(
    `${String(r.level).padStart(3)} ${r.tag.padEnd(6)} ${r.mechanics.padEnd(20)} ${String(r.colors).padStart(3)} ${String(r.flacons).padStart(3)} ${String(r.empties).padStart(3)} ${String(r.capacity).padStart(3)} ${String(r.fragments).padStart(4)} ${String(r.solution ?? 'NO').padStart(4)} ${min.padStart(4)} ${String(r.decisionPoints ?? '-').padStart(4)} ${String(r.avgOptions ?? '-').padStart(4)} ${pct(r.casual)}  ${pct(r.good)}  ${fr}`,
  );
}
lines.push('');
lines.push(`Unsolvable levels: ${rows.filter((r) => !r.solvable).map((r) => r.level).join(', ') || 'none'}`);
lines.push(`Duplicates and near-duplicates: ${dups.length ? '' : 'none'}`);
for (const d of dups) lines.push(`  L${d.a} and L${d.b}: ${d.kind}`);
const frostBad = rows.filter((r) => r.frost && r.frost.unsolvable);
lines.push(`Frosted levels with an unsolvable believable arrangement: ${frostBad.map((r) => `L${r.level} (${r.frost.unsolvable}/${r.frost.samples})`).join(', ') || 'none'}`);
console.log(lines.join('\n'));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ rows, dups }, null, 1));
