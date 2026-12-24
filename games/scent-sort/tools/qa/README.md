# Scent Sort QA system


| Command | What it does | Time |
|---|---|---|
| `npm test` | Unit tests and design contracts. It includes the Level 2 and Level 7 states from the phone playtest, an exhaustive check of Levels 1 to 7, and seeded players on Levels 1 to 12. | about 1 min |
| `npm run qa:smoke` | Browser: first launch, nothing pushed on solvable boards, fail and retry. | about 30 s |
| `npm run qa:sim` | 13 player strategies x 5 seeds x 50 levels, every action checked against the contracts. Findings are shrunk to the shortest sequence. | about 3 min |
| `npm run qa:explore` | Walks the full state space of every level under 60 000 states and compares the game's dead-end verdicts with the ground truth. | about 15 min |
| `npm run qa:levels` | Level quality from the last explore and sim runs: do seals and frost change the best route, trap share, fails per run, and untagged spikes. | under 1 min |
| `npm run qa:browser` | All interface scenarios: fail paths, dead-end loop, spare and undo, stars, rapid input, reloads, settings, skipping story. | about 3 min |
| `npm run qa:mutants` | Puts known bad behavior back into the code and requires a contract to catch each one. | about 2 min |
| `npm run qa:rc` | Release candidate: `npm test`, the simulation, and the browser scenarios on the public page. | about 6 min |
| `node tools/qa/replay.mjs <level> <player> <seed>` | Replays one simulated run, action by action. | seconds |
| `node tools/qa/coverage.mjs --in qa-out` | Writes the coverage matrix from the latest outputs. | seconds |

**Files:**
- **model.mjs:** one attempt at a level, built on engine.js, solver.js, rewind.js and session.js: pour, Undo, Hint, Spare, Restart, leave and return.
- **agents.mjs:** the player strategies.
  - Each sees only what a player sees: frosted layers are unknown.
  - None calls the solver.
  - They differ in how they pour, when they use tools, when they give up and whether they leave.
- **contracts.mjs:** the design contracts, checked after every action. They are listed in docs/qa/STATE-MACHINE.md.
- **sim.mjs:** the seeded runner, with finding deduplication and shrinking.
- **explore.mjs:** exhaustive exploration and ground-truth comparison.
- **levels.mjs:** level quality and mechanic relevance (also used by test/levels-quality.test.js).
- **mutants.mjs:** checks that the checks catch something.

Outputs go to `qa-out/`, which git ignores.
