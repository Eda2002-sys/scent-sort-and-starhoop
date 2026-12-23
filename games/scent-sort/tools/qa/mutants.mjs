// Mutation check for the QA system itself: put a known bad behavior back into
// the game's code, run the simulation, and require that a contract catches it.
// A contract that never fires on a mutant is a test that proves nothing.
//
//   node tools/qa/mutants.mjs
//
// Every file is restored afterwards, even when a run fails.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const MUTANTS = [
  {
    name: 'Spare pulses on a solvable board (the Level 2 and 7 playtest bug)',
    file: 'src/session.js',
    from: 'export function nudges(state, { rewind = 0, undoLeft = 0 } = {}) {',
    to: "export function nudges(state, { rewind = 0, undoLeft = 0 } = {}) {\n  if (state === 'open') return ['bottle'];",
    levels: '2-7',
    expect: 'never-push-spare',
  },
  {
    name: 'A search that ran out of budget is called a dead end',
    file: 'src/session.js',
    from: "return { state: res.exhausted ? 'dead' : 'unknown', legal };",
    to: "return { state: 'dead', legal };",
    // The game's real budget never runs out on boards players reach (qa:sim saw
    // no 'unknown' in 3 250 runs), so this one is caught by a budget-starved unit test.
    test: 'test/contracts.test.js',
    expect: 'never called a dead end',
  },
  {
    name: 'The fail card leads with a spare bottle',
    file: 'src/session.js',
    from: "const out = [{ id: 'restart', primary: true, cost: null }];",
    to: "const out = spares > 0 ? [{ id: 'bottle', primary: true, cost: 'spare' }, { id: 'restart', cost: null }] : [{ id: 'restart', primary: true, cost: null }];",
    levels: '4-4',
    expect: 'fail-offers-free-retry-first',
  },
  {
    name: 'The counter shows a different three-star mark than the card awards',
    file: 'src/session.js',
    from: 'const { three, two } = starMarks(par);\n  const [stars, mark]',
    to: 'const { three: t3, two } = starMarks(par);\n  const three = t3 + 2;\n  const [stars, mark]',
    levels: '3-9',
    expect: 'counter-agrees-with-stars',
  },
  {
    name: 'A pour overfills a bottle',
    file: 'src/engine.js',
    from: 'return Math.min(count, capacity - to.length);',
    to: 'return count;',
    levels: '5-9',
    expect: 'capacity-respected',
  },
];

const results = [];
for (const m of MUTANTS) {
  const src = fs.readFileSync(m.file, 'utf8');
  if (!src.includes(m.from)) {
    results.push(`SKIP ${m.name}: the code it changes has moved`);
    continue;
  }
  try {
    fs.writeFileSync(m.file, src.replace(m.from, m.to));
    let out = '';
    let failed = false;
    const cmd = m.test ? ['--test', m.test] : ['tools/qa/sim.mjs', '--seeds', '1', '--levels', m.levels, '--deep', '--out', '/tmp/qa-mutant'];
    try {
      out = execFileSync('node', cmd, { encoding: 'utf8', timeout: 600000, stdio: 'pipe' });
    } catch (e) {
      failed = true;
      out = String(e.stdout || '') + String(e.stderr || '');
    }
    const caught = m.test ? failed && out.includes(m.expect) : out.includes(m.expect);
    results.push(`${caught ? 'CAUGHT' : 'MISSED'} ${m.name} (expected ${m.expect})`);
  } finally {
    fs.writeFileSync(m.file, src);
  }
}
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('MISSED')) ? 1 : 0);
