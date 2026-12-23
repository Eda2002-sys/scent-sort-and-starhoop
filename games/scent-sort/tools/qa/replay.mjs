// Replays one simulated run and prints every action with the situation after it.
//   node tools/qa/replay.mjs <level> <agent> <seed>
import { run } from './sim.mjs';
const [L, agent, seed] = process.argv.slice(2);
const r = run(Number(L) - 1, agent, Number(seed));
r.log.forEach((a, i) => console.log(String(i + 1).padStart(3), JSON.stringify(a), '->', r.edges[i] || ''));
console.log(JSON.stringify(r.stats));
for (const b of r.broke) console.log('BROKE', b.contract, b.why || '', 'at action', b.at);
