// Seeded simulation: every agent plays every level, every action is checked
// against the design contracts, every finding is saved with its seed and the
// shortest action sequence that still shows it.
//
//   node tools/qa/sim.mjs [--seeds 3] [--levels 1-50] [--agents a,b] [--deep] [--out qa-out]
//
// Output: <out>/sim.json (per level and agent), <out>/findings.json (deduplicated,
// shrunk), <out>/coverage.md (situations and transitions reached).
import fs from 'node:fs';
import { LEVELS } from '../../src/levels.js';
import { rng } from '../../src/solver.js';
import { stateKey } from '../../src/engine.js';
import { Attempt } from './model.mjs';
import { AGENTS } from './agents.mjs';
import { CONTRACTS, checkStep, sealedNow, tally } from './contracts.mjs';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i < 0 ? d : process.argv[i + 1] ?? true;
};
const SEEDS = Number(arg('seeds', 3));
const [L0, L1] = String(arg('levels', '1-50')).split('-').map(Number);
const AG = arg('agents', null) ? String(arg('agents')).split(',') : Object.keys(AGENTS);
const DEEP = process.argv.includes('--deep');
const OUT = arg('out', 'qa-out');
const MAX_ACTIONS = 600;
const MAX_ATTEMPTS = 8;

// One run of one agent on one level. Returns the action log and anything that broke.
export function run(L, agentName, seed, { cache = new Map(), script = null, stopAt = null } = {}) {
  const lv = LEVELS[L];
  const agent = AGENTS[agentName];
  const rand = rng(seed * 7919 + L * 131 + agentName.length);
  const s = new Attempt(lv, { spares: 2, cache });
  const ctx = { tally: tally(s.tubes), deep: DEEP };
  const startKey = JSON.stringify(s.tubes) + JSON.stringify(s.hidden);
  const key = () => JSON.stringify(s.tubes) + JSON.stringify(s.hidden);
  const log = [];
  const broke = [];
  const edges = [];
  const stats = { won: false, attempts: 1, fails: 0, dead: 0, unknown: 0, invalid: 0, undos: 0, spares: 0, hints: {}, rewinds: 0, resumes: 0, stars: 0, pours: 0, actions: 0 };
  const mem = { fails: 0, views: [] };
  const seenDead = new Set();
  let resumeSave = null;
  let step = 0;
  const next = () => (script ? script[step] : null);

  while (stats.actions < MAX_ACTIONS && stats.attempts <= MAX_ATTEMPTS && !s.won()) {
    if (script && step >= script.length) break;
    const st0 = s.situation.state;
    let act;
    if (s.interrupted()) {
      if (st0 === 'dead') stats.interruptedDead = (stats.interruptedDead || 0) + 1;
      stats.fails++;
      mem.fails++;
      const offers = s.failOffers();
      const pick = script ? next().pick : agent.onStuck(s, offers, rand, mem);
      act = { type: 'stuck', pick };
    } else act = script ? next() : agent.decide(s.view(), s, rand, mem);
    step++;
    stats.actions++;

    const before = { key: key(), tubes: s.tubes.map((t) => t.slice()), rules: JSON.parse(JSON.stringify(s.rules)), sealed: sealedNow(s), recipeAt: s.rules.recipe ? s.rules.recipe.at : -1, prevKey: s.history.length ? JSON.stringify(s.history[s.history.length - 1].tubes) + JSON.stringify(s.history[s.history.length - 1].hidden) : null, startKey, spares: s.spares, usedSpare: s.usedSpare, pours: s.pours };
    const done = { ...act };
    if (act.type === 'pour') done.ok = s.pour(act.move[0], act.move[1]);
    else if (act.type === 'undo') {
      done.ok = !!s.undo();
      stats.undos++;
    } else if (act.type === 'spare') {
      done.ok = s.addSpare();
      if (done.ok) stats.spares++;
    } else if (act.type === 'hint') {
      const h = s.hint();
      Object.assign(done, { said: h.said, move: h.move, exhausted: h.exhausted });
      stats.hints[h.said] = (stats.hints[h.said] || 0) + 1;
      // a player who asked for a hint follows it (logged as its own pour)
      if (h.move && !script) done.follow = true;
    } else if (act.type === 'restart') {
      s.restart();
      stats.attempts++;
      mem.views = [];
    } else if (act.type === 'resume') {
      resumeSave = s.saveResume();
      const sp = s.spares;
      s.resume(JSON.parse(JSON.stringify(resumeSave)));
      stats.resumes++;
      done.ok = sp === s.spares;
    } else if (act.type === 'stuck') {
      const p = act.pick;
      if (p === 'restart') {
        s.restart();
        stats.attempts++;
        mem.views = [];
      } else if (p === 'undo') s.undo(), stats.undos++;
      else if (p === 'rewind') {
        const k = s.rewindSteps();
        for (let i = 0; i < k; i++) s.undo();
        stats.rewinds++;
      } else if (p === 'bottle') s.addSpare(), stats.spares++;
    }
    log.push(done);
    if (done.follow) {
      s.pour(done.move[0], done.move[1]);
      log.push({ type: 'pour', move: done.move, ok: true, hinted: true });
    }
    if (act.type === 'pour' && !done.ok) stats.invalid++;
    if (st0 === 'dead' && act.type === 'pour' && done.ok) stats.deadPours = (stats.deadPours || 0) + 1;
    if (act.type === 'pour' && done.ok) mem.views.push(JSON.stringify(s.tubes)), mem.views.length > 30 && mem.views.shift();

    const st1 = s.situation.state;
    const label = act.type === 'stuck' ? `${st0 === 'dead' ? 'interrupted' : 'fail'}:${act.pick}` : act.type === 'hint' ? `hint:${done.said}` : act.type === 'pour' ? (done.ok ? 'pour' : 'refused') : act.type;
    edges.push(`${st0} -${label}-> ${s.won() ? 'won' : st1}`);
    if (st1 === 'dead' && !seenDead.has(stateKey(s.tubes, s.rules))) {
      seenDead.add(stateKey(s.tubes, s.rules));
      stats.dead++;
    }
    if (st1 === 'unknown') stats.unknown++;

    const sb = act.type === 'stuck' ? null : checkStep(before, Object.assign(s, { key }), done);
    if (sb) broke.push({ contract: 'step:' + sb, at: log.length });
    for (const [name, c] of Object.entries(CONTRACTS)) {
      if (name === 'dead-is-proven' && !(st1 === 'dead' && stats.dead <= 3)) continue;
      const why = c(s, ctx);
      if (why) broke.push({ contract: name, why, at: log.length });
    }
    if (stopAt && broke.some((b) => b.contract === stopAt)) break;
  }
  if (s.won()) {
    stats.won = true;
    stats.stars = s.stars();
    stats.pours = s.pours;
    edges.push(`${'open'} -win-> card`);
  }
  return { stats, log, broke, edges };
}

// Shortest action sequence that still breaks the same contract (one-at-a-time removal).
export function shrink(L, agentName, seed, log, contract, cache) {
  const fails = (seq) => run(L, agentName, seed, { cache, script: seq, stopAt: contract }).broke.some((b) => b.contract === contract);
  let seq = log.slice();
  const cut = seq.findIndex((_, i) => fails(seq.slice(0, i + 1)));
  if (cut >= 0) seq = seq.slice(0, cut + 1);
  for (let i = seq.length - 2; i >= 0; i--) {
    const t = seq.slice(0, i).concat(seq.slice(i + 1));
    if (fails(t)) seq = t;
  }
  return seq;
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const t0 = Date.now();
  const perLevel = [];
  const findings = new Map();
  const edgeCount = new Map();
  for (let L = L0 - 1; L <= L1 - 1; L++) {
    const cache = new Map();
    const row = { level: L + 1, agents: {} };
    for (const a of AG) {
      const agg = { runs: 0, won: 0, attempts: 0, fails: 0, dead: 0, unknown: 0, invalid: 0, undos: 0, spares: 0, rewinds: 0, resumes: 0, stars: [], pours: [], hints: {} };
      for (let seed = 1; seed <= SEEDS; seed++) {
        const r = run(L, a, seed, { cache });
        agg.runs++;
        for (const k of ['attempts', 'fails', 'dead', 'unknown', 'invalid', 'undos', 'spares', 'rewinds', 'resumes', 'deadPours', 'interruptedDead']) agg[k] = (agg[k] || 0) + (r.stats[k] || 0);
        for (const [k, v] of Object.entries(r.stats.hints)) agg.hints[k] = (agg.hints[k] || 0) + v;
        if (r.stats.won) agg.won++, agg.stars.push(r.stats.stars), agg.pours.push(r.stats.pours);
        for (const e of r.edges) edgeCount.set(e, (edgeCount.get(e) || 0) + 1);
        for (const b of r.broke) {
          const id = `${b.contract}@L${L + 1}`;
          if (findings.has(id)) {
            findings.get(id).seen++;
            continue;
          }
          const seq = shrink(L, a, seed, r.log, b.contract, cache);
          findings.set(id, { id, contract: b.contract, why: b.why || b.contract, level: L + 1, agent: a, seed, seen: 1, steps: seq.length, sequence: seq, repro: `node tools/qa/replay.mjs ${L + 1} ${a} ${seed}` });
        }
      }
      row.agents[a] = agg;
    }
    perLevel.push(row);
    const w = Object.values(row.agents);
    process.stdout.write(`L${L + 1}: won ${w.reduce((x, y) => x + y.won, 0)}/${w.reduce((x, y) => x + y.runs, 0)}, fails ${w.reduce((x, y) => x + y.fails, 0)}, dead ${w.reduce((x, y) => x + y.dead, 0)}, findings ${findings.size}\n`);
  }
  fs.writeFileSync(`${OUT}/sim.json`, JSON.stringify({ seeds: SEEDS, agents: AG, perLevel, edges: Object.fromEntries([...edgeCount].sort((a, b) => b[1] - a[1])), seconds: Math.round((Date.now() - t0) / 1000) }, null, 1));
  fs.writeFileSync(`${OUT}/findings.json`, JSON.stringify([...findings.values()], null, 1));
  console.log(`\n${perLevel.length} levels x ${AG.length} agents x ${SEEDS} seeds in ${Math.round((Date.now() - t0) / 1000)} s. Transitions: ${edgeCount.size} distinct. Findings: ${findings.size}.`);
  for (const f of findings.values()) console.log(`  ${f.id}: ${f.why} (agent ${f.agent}, seed ${f.seed}, ${f.steps} steps, seen ${f.seen}x)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
