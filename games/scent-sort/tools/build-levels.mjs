// Builds src/levels.js from the level plan below.
// Every level is measured (solvable, solution length, casual stuck rate) and the
// candidate closest to its planned difficulty is kept.
// Usage: node tools/build-levels.mjs
import { writeFileSync } from 'node:fs';
import { deal, looksDealt, placeSeals, measure } from '../src/generator.js';
import { clearRate } from './player-sim.mjs';
import { frostWorlds } from './frost.mjs';

// Chapter rhythm (10 levels): teach, build, build, build, HARD, relief, build, build,
// SUPER HARD, finisher. A new rule arrives at the start of a chapter on an easy board.
// t = target difficulty, h = frosted rows, s = sealed bottles, cap = layers per bottle,
// r = a crystal recipe flacon to fill with the perfume's notes in order.
// Signposting rule (checked by test/curve.test.js): in every chapter an untagged
// level is never harder than the chapter's Hard level, and Hard is below Super Hard,
// so every spike a player meets is one the game announced.
const PLAN = [
  // Chapter 1: the basics
  // Level 1 is Sea salt, so its liquid is the Sea Salt essence (9); Level 2 adds
  // Lemon peel in Amber (1). A play tester noticed L1 was named salt but poured pink.
  { hand: [[9, 9, 9], [9]], tip: 'Tap a bottle, then tap where to pour.' },
  { hand: [[9, 1, 9, 1], [1, 9, 1, 9], []], tip: 'Pour onto the same color, or into an empty bottle.' },
  // Levels 3 to 9 bring no new rule, so each one teaches one thing about the board
  // or a tool, in the moment it is useful (testers said 3 to 9 played the same).
  { c: 3, e: 2, t: 9, tip: 'Fill each bottle with a single scent.' },
  { c: 4, e: 1, t: 13, tip: 'Only one empty bottle today. Look before you pour.' },
  // No Hard tag before Level 9: Levels 1 to 5 should be all but unloseable, and the
  // first realistic fail comes in Levels 6 to 10 (docs/research/ftue-research.md).
  { c: 5, e: 2, t: 22, tip: 'The counter up top shows your pours against three stars.' },
  { c: 4, e: 2, t: 12, tip: 'Stuck? The hint shows a good next pour.' },
  { c: 5, e: 2, t: 18, tip: 'Undo takes back a pour, five times a level.' },
  { c: 6, e: 3, t: 20, tip: 'More bottles, more room. Finish one scent at a time.' },
  // The first chapter has no Super Hard: the first real wall waits for Level 19,
  // after the habit has formed (PocketGamer.biz on Magic Sort: difficulty that
  // escalates before the habit solidifies loses players).
  { c: 6, e: 2, t: 30, tag: 'hard', tip: 'Out of room? Spare adds an empty bottle, if you want one.' },
  { c: 4, e: 2, r: 1, t: 20, finale: true, intro: 'recipe' },
  // Chapter 2: frosted glass
  // Taught on the board, not by a card: after the bottling ceremony and two story
  // scenes, a fourth card in a row is the one that gets skipped, while the frosted
  // flacons are right there to try (docs/research/ftue-research.md, rule 3).
  { c: 4, e: 2, h: 1, t: 16, tip: 'Frost keeps a faint tint of the color underneath. Pour off the top to see it.' },
  { c: 5, e: 2, h: 1, t: 22 },
  { c: 6, e: 2, h: 1, t: 30 },
  { c: 6, e: 3, h: 2, t: 28 },
  { c: 7, e: 2, h: 1, t: 45, tag: 'hard' },
  { c: 5, e: 2, h: 1, t: 20 },
  { c: 7, e: 3, h: 2, t: 32 },
  { c: 7, e: 2, h: 1, t: 38 },
  { c: 9, e: 2, h: 2, t: 62, tag: 'super' },
  { c: 7, e: 2, h: 1, r: 1, t: 38, finale: true },
  // Chapter 3: wax seals
  { c: 4, e: 2, s: 1, t: 15, intro: 'seal' },
  { c: 5, e: 2, s: 1, t: 22 },
  { c: 6, e: 2, s: 1, h: 1, t: 32 },
  { c: 7, e: 3, s: 2, t: 34 },
  { c: 8, e: 2, s: 1, t: 50, tag: 'hard' },
  { c: 6, e: 3, s: 1, t: 22 },
  { c: 8, e: 3, s: 2, h: 1, t: 40 },
  { c: 7, e: 2, s: 1, t: 40 },
  { c: 9, e: 2, s: 2, h: 1, t: 70, tag: 'super' },
  { c: 8, e: 2, s: 1, r: 1, t: 44, finale: true },
  // Chapter 4: grand flacons (five layers)
  { c: 4, e: 2, cap: 5, t: 20, intro: 'grand' },
  { c: 5, e: 2, cap: 5, t: 26 },
  { c: 6, e: 2, cap: 5, h: 1, t: 36 },
  { c: 7, e: 3, cap: 5, s: 1, t: 38 },
  { c: 8, e: 2, cap: 5, t: 52, tag: 'hard' },
  { c: 6, e: 3, cap: 5, t: 26 },
  { c: 8, e: 3, cap: 5, h: 1, s: 1, t: 44 },
  { c: 9, e: 3, cap: 5, h: 1, t: 48 },
  { c: 10, e: 3, cap: 5, s: 2, t: 72, tag: 'super' },
  { c: 7, e: 3, cap: 5, r: 1, t: 48, finale: true },
  // Chapter 5: everything together
  { c: 6, e: 2, h: 1, r: 1, t: 36 },
  { c: 8, e: 3, s: 2, h: 1, t: 42 },
  { c: 9, e: 2, h: 1, t: 58 },
  { c: 8, e: 2, s: 1, h: 1, r: 1, t: 52 },
  { c: 10, e: 2, s: 1, h: 1, t: 72, tag: 'hard' },
  { c: 8, e: 3, t: 34 },
  { c: 9, e: 3, cap: 5, s: 1, h: 1, t: 55 },
  { c: 10, e: 2, h: 1, t: 64 },
  { c: 11, e: 2, s: 2, h: 2, t: 80, tag: 'super' },
  { c: 9, e: 2, s: 1, h: 1, r: 1, t: 56, finale: true },
];

// Each chapter has its own colour mood: the generator deals colours 0..n-1, and
// they are renamed here to the chapter's essences, signature ones first. On a
// recipe level the crystal flacon's notes become the perfume's real notes, base
// first (testers saw Harbor Dawn ask for Violet and Rose, and The Unsent Rose
// with no rose). Renaming colours changes no move, so solvability and the
// measured difficulty stay exactly the same.
const MOOD = [
  [9, 6, 5, 1, 2, 0, 3, 4, 7, 8, 10], // Harbor Dawn: sea salt, bergamot, iris, lemon gold
  [2, 1, 10, 4, 8, 0, 6, 3, 9, 5, 7], // Sunday Fig: fig leaf, honey amber, vanilla, orange
  [3, 5, 9, 7, 0, 2, 1, 6, 4, 8, 10], // Violet Ink: violet, iris, rain, peony
  [1, 8, 4, 10, 2, 0, 3, 5, 6, 9, 7], // Amber Lantern: amber, tobacco, neroli, vanilla
  [0, 4, 9, 7, 10, 1, 2, 3, 5, 6, 8], // The Unsent Rose: rose, neroli, sea salt, peony
];
const NOTES_OF = [
  { 4: [9, 6, 5, 1] }, // base sea salt, heart bergamot and iris, top lemon
  { 4: [10, 1, 4, 2] }, // base vanilla, heart honey and orange, top fig leaf
  { 4: [5, 9, 7, 3] }, // base iris, heart rain and peony, top violet
  { 5: [8, 1, 4, 2, 10] }, // base tobacco and amber, heart neroli and cedar green, top vanilla
  { 4: [10, 9, 4, 0], 5: [10, 9, 7, 4, 0] }, // the rose always on top
];
function recolor(best, ch) {
  const map = new Map();
  if (best.recipe) {
    const want = NOTES_OF[ch][best.recipe.notes.length];
    best.recipe.notes.forEach((c, k) => map.set(c, want[k]));
  }
  const used = new Set(map.values());
  const free = MOOD[ch].filter((c) => !used.has(c));
  const ids = [...new Set(best.tubes.flat())].sort((a, b) => a - b);
  for (const c of ids) if (!map.has(c)) map.set(c, free.shift());
  best.tubes = best.tubes.map((t) => t.map((c) => map.get(c)));
  if (best.seals) best.seals = best.seals.map((c) => (c == null ? c : map.get(c)));
  if (best.recipe) best.recipe = { at: best.recipe.at, notes: best.recipe.notes.map((c) => map.get(c)) };
}

// What a level should feel like: the share of simulated casual players (see
// tools/player-sim.mjs) who clear it on the first try, by place in the chapter:
// intro, build, build, build, HARD, relief, build, build, SUPER HARD, finale.
// Every chapter starts a little harder than the last, and every chapter keeps the
// same rhythm, so a spike is always one the game announced. Chapter 1 has no
// Super Hard. The solver measure used before put Super Hard 29 at 0% for both
// players and Hard 5 at 98%: a flat start and walls later (Kerem rated the ramp 2/5).
const CLEAR = [
  [100, 100, 100, 92, 96, 100, 94, 90, 70, 94],
  [98, 95, 90, 88, 62, 98, 88, 85, 42, 88],
  [98, 93, 88, 85, 56, 98, 85, 82, 36, 90],
  [97, 92, 86, 83, 52, 97, 82, 82, 30, 90],
  [95, 88, 84, 80, 47, 96, 82, 84, 25, 88],
];
// The good player (one move of lookahead) must clear Hard and Super Hard often:
// they should be beatable with skill, not walls.
// Ordinary levels must be cleared by nearly every good player: the measured
// ramp (12 Dec) had L48, an ordinary level, at 72% for good players, harder than
// that chapter's Hard. Late chapters also get breathing room on both sides of the
// Super Hard (the finale after L39 had been the weakest ordinary level, 75%).
const GOOD_MIN = { hard: 0.8, super: 0.5, plain: 0.9 };

function pickBySim(spec, target, goodMin, { tries, startSeed }) {
  const capacity = spec.capacity;
  let best = null;
  for (let k = 0; k < tries; k++) {
    const seed = startSeed + k * 7919;
    const { tubes, rand, recipe: rec } = deal({ ...spec, seed });
    if (!looksDealt(tubes, capacity)) continue;
    const seals = placeSeals(tubes, spec.seals || 0, rand);
    const rules = { capacity, seals, recipe: rec };
    const m = measure(tubes, rules);
    if (!m.solvable) continue;
    const casual = clearRate(tubes, rules, { kind: 'casual', runs: 80, seed: 3 }).rate;
    const good = goodMin ? clearRate(tubes, rules, { kind: 'good', runs: 40, seed: 5 }).rate : null;
    let cost = Math.abs(casual * 100 - target) + (goodMin ? Math.max(0, goodMin - good) * 150 : 0);
    // Frost fairness (13 Dec audit): a player sees only what is above the frost. If
    // some arrangement of the hidden layers that agrees with what they see is
    // unsolvable, the level's fairness rests on luck. Such candidates pay a heavy
    // penalty; only proven-unsolvable arrangements count, not searches that ran
    // out of time, so levels that pass keep exactly the board they had.
    let frost = null;
    if (spec.hidden && (!best || cost < best.cost)) {
      frost = frostWorlds({ tubes, hidden: spec.hidden }, rules, 30, 120000);
      cost += 160 * (frost.unsolvable / frost.samples);
    }
    if (!best || cost < best.cost) best = { tubes, seals, recipe: rec, cost, casual, good, frost, ...m };
    if (cost < 3) break;
  }
  return best;
}

const out = [];
const report = [];
PLAN.forEach((p, i) => {
  const n = i + 1;
  if (p.hand) {
    out.push({ tubes: p.hand, tip: p.tip });
    report.push(`L${n}: hand made`);
    return;
  }
  const recipe = { colors: p.c, empties: p.e, capacity: p.cap ?? 4, seals: p.s ?? 0, hidden: p.h ?? 0, recipe: !!p.r };
  const t0 = Date.now();
  // Frosted rows hide colors from people but not from the simulation, so those
  // levels aim a little higher.
  const target = Math.min(100, CLEAR[Math.floor(i / 10)][i % 10] + 3 * (p.h ?? 0));
  let best = pickBySim(recipe, target, GOOD_MIN[p.tag || 'plain'], { tries: 60, startSeed: n * 101 });
  // A level far from its aim gets a longer search on fresh seeds (L48 once came
  // out at 68% against an aim of 87% after 60 tries).
  if (best && best.cost > 8) {
    const more = pickBySim(recipe, target, GOOD_MIN[p.tag || 'plain'], { tries: 300, startSeed: n * 101 + 500000 });
    if (more && more.cost < best.cost) best = more;
  }
  // A frosted level that is still not fair under every believable arrangement gets
  // a long search of its own (L49 came out at 9 of 12 after the usual search).
  if (best && best.frost && best.frost.unsolvable > 0) {
    const more = pickBySim(recipe, target, GOOD_MIN[p.tag || 'plain'], { tries: 900, startSeed: n * 101 + 900000 });
    if (more && more.cost < best.cost) best = more;
  }
  if (!best) throw new Error(`L${n}: no solvable candidate`);
  recolor(best, Math.floor(i / 10));
  const lv = { tubes: best.tubes };
  if (p.cap) lv.capacity = p.cap;
  if (best.seals && best.seals.some((x) => x != null)) lv.seals = best.seals;
  if (best.recipe) lv.recipe = best.recipe;
  if (p.h) lv.hidden = p.h;
  if (p.tag) lv.tag = p.tag;
  if (p.tip) lv.tip = p.tip;
  if (p.intro) lv.intro = p.intro;
  if (p.finale) lv.finale = true;
  const good = best.good ?? clearRate(best.tubes, { capacity: recipe.capacity, seals: best.seals, recipe: best.recipe }, { kind: 'good', runs: 40, seed: 5 }).rate;
  lv.stats = { moves: best.solutionMoves, stuck: +best.stuckRate.toFixed(2), casual: +best.casual.toFixed(2), good: +good.toFixed(2), target };
  out.push(lv);
  report.push(
    `L${n}: aim ${target}% casual ${(best.casual * 100).toFixed(0)}% good ${(good * 100).toFixed(0)}% moves ${best.solutionMoves} ${p.tag || ''}${best.frost ? ` frost ${best.frost.samples - best.frost.unsolvable}/${best.frost.samples}` : ''} (${Date.now() - t0} ms)`,
  );
  console.log(report[report.length - 1]);
});

const body = out.map((l) => '  ' + JSON.stringify(l)).join(',\n');
writeFileSync(
  new URL('../src/levels.js', import.meta.url),
  `// Generated by tools/build-levels.mjs from its level plan. Do not edit by hand.\nexport const LEVELS = [\n${body},\n];\n`,
);
writeFileSync(new URL('../docs/levels-report.txt', import.meta.url), report.join('\n') + '\n');
console.log(`wrote ${out.length} levels`);
