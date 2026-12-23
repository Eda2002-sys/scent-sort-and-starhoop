/* Physics fairness and execution audit. For every level it samples the aim on a grid in the
   player's own terms (pull direction in 0.25 degree steps by pull length in 48 steps; power is
   pull length squared, as in the game), and reports:
   - routes: separate winning clusters, and the share of wins in the biggest one
   - execution: the best chance to win for a player who KNOWS where to aim, under finger error
       normal aim: the finger lands within about 3 px of the intended point (sd 3 px)
       fine aim:   hold still, the aim moves at quarter speed, so the same error is 0.75 px
     The finger error turns into an angle error that is large on a short pull and small on a
     long one: sd_angle = atan(err / pull length). HYPOTHESIS: the 3 px is a design estimate for
     a resting fingertip after the game's lift correction, not a measurement.
   - post wins: winning aims that bounce off a hoop post on the way (lucky banks)
   - slow wins: winning flights longer than 5 s (a loop that finds the beacon by drifting)
   It writes docs/PHYSICS-FAIRNESS.md and an angle by pull heatmap per level in docs/heatmaps/.
   Run: node tools/fairness.js [first last] */
'use strict';
const fs = require('fs');
const path = require('path');
const LEVELS = require('../js/levels.js');
const Sim = require('../js/sim.js');

const A_STEP = 0.25, NT = 48;
const SCALE = 300, MIN_DRAG = 14;      // px: pull length at full power on a 844 px tall phone
const ERR = { normal: 3, fine: 0.75 };
const [FIRST, LAST] = [+(process.argv[2] || 1), +(process.argv[3] || 50)];
const outDir = path.join(__dirname, '..', 'docs', 'heatmaps');
fs.mkdirSync(outDir, { recursive: true });

function measure(L0) {
  const L = Sim.prepare(L0);
  const aMin = (L.aim && L.aim[0] != null) ? L.aim[0] : -180, aMax = (L.aim && L.aim[1] != null) ? L.aim[1] : 0;
  const nA = Math.round((aMax - aMin) / A_STEP) + 1;
  const win = new Uint8Array(nA * NT);
  let wins = 0, postWins = 0, slowWins = 0;
  for (let ti = 0; ti < NT; ti++) {
    const t = ti / (NT - 1), power = t * t;
    for (let ai = 0; ai < nA; ai++) {
      const r = Sim.simulate(L, aMin + ai * A_STEP, power, { events: true });
      if (r.status === 'won') {
        win[ti * nA + ai] = 1; wins++;
        if (r.events.some((e) => e.type === 'clank')) postWins++;
        if (r.t > 5) slowWins++;
      }
    }
  }
  // clusters
  const lab = new Int32Array(nA * NT).fill(-1); const sizes = [];
  for (let i = 0; i < win.length; i++) {
    if (!win[i] || lab[i] >= 0) continue;
    const id = sizes.length; let n = 0; const q = [i]; lab[i] = id;
    while (q.length) {
      const k = q.pop(); n++;
      const ti = Math.floor(k / nA), ai = k % nA;
      for (const [dt, da] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t2 = ti + dt, a2 = ai + da; if (t2 < 0 || t2 >= NT || a2 < 0 || a2 >= nA) continue;
        const j = t2 * nA + a2; if (win[j] && lab[j] < 0) { lab[j] = id; q.push(j); }
      }
    }
    sizes.push(n);
  }
  const routes = sizes.filter((s) => s >= 4).length;
  const biggest = sizes.length ? Math.max(...sizes) / wins : 0;
  // execution: best expected win chance over all intended aims, Gaussian finger error
  function best(err) {
    let bestP = 0, at = null;
    for (let ti = 0; ti < NT; ti++) {
      const t = ti / (NT - 1), len = MIN_DRAG + t * SCALE;
      const sa = Math.atan(err / len) * 180 / Math.PI / A_STEP;   // in grid cells
      const st = (err / SCALE) * (NT - 1);                          // in grid cells
      const ra = Math.ceil(sa * 2.5), rt = Math.ceil(st * 2.5);
      const wa = [], wt = [];
      for (let d = -ra; d <= ra; d++) wa.push(Math.exp(-0.5 * (d / Math.max(1e-6, sa)) ** 2));
      for (let d = -rt; d <= rt; d++) wt.push(Math.exp(-0.5 * (d / Math.max(1e-6, st)) ** 2));
      const sumA = wa.reduce((x, y) => x + y, 0), sumT = wt.reduce((x, y) => x + y, 0);
      for (let ai = 0; ai < nA; ai++) {
        if (!win[ti * nA + ai]) continue;
        let p = 0;
        for (let dt = -rt; dt <= rt; dt++) {
          const t2 = ti + dt; if (t2 < 0 || t2 >= NT) continue;
          let row = 0;
          for (let da = -ra; da <= ra; da++) { const a2 = ai + da; if (a2 >= 0 && a2 < nA && win[t2 * nA + a2]) row += wa[da + ra]; }
          p += row / sumA * wt[dt + rt];
        }
        p /= sumT;
        if (p > bestP) { bestP = p; at = { angle: aMin + ai * A_STEP, power: t * t, pull: Math.round(len) }; }
      }
    }
    return { p: bestP, at };
  }
  const normal = best(ERR.normal), fine = best(ERR.fine);
  // heatmap svg: angle across, pull length down (short pull at the top)
  const W = nA, cell = 2, H = NT * 6;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * cell / 2}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#0b1026"/>`;
  for (let ti = 0; ti < NT; ti++) {
    let run = -1;
    for (let ai = 0; ai <= nA; ai++) {
      const on = ai < nA && win[ti * nA + ai];
      if (on && run < 0) run = ai;
      if (!on && run >= 0) { svg += `<rect x="${run}" y="${ti * 6}" width="${ai - run}" height="6" fill="#7dffe0"/>`; run = -1; }
    }
  }
  svg += `<text x="4" y="${H - 4}" fill="#9aa" font-size="10" font-family="sans-serif">L${L0.id} ${L0.name}: angle ${aMin} to ${aMax} across, pull short (top) to long (bottom)</text></svg>`;
  fs.writeFileSync(path.join(outDir, 'L' + String(L0.id).padStart(2, '0') + '.svg'), svg);
  return { id: L0.id, name: L0.name, hard: L0.hard || '', wins, share: wins / (nA * NT), routes, biggest, postShare: wins ? postWins / wins : 0, slowShare: wins ? slowWins / wins : 0, normal, fine };
}

const rows = [];
for (const L of LEVELS) { if (L.id < FIRST || L.id > LAST) continue; rows.push(measure(L)); process.stdout.write('.'); }
console.log('');
if (FIRST === 1 && LAST === 50) {
  const pct = (x) => Math.round(x * 100) + '%';
  let md = '# Starhoop: physics fairness and execution audit\n\n';
  md += 'Generated by `node tools/fairness.js`. CALCULATED with the game\'s own physics: every level sampled by pull direction (0.25 degree steps) and pull length (48 steps, power = length squared, as in the game). Heatmaps per level: `docs/heatmaps/`.\n\n';
  md += '**Execution** is the best chance to win for a player who already knows where to aim, under finger error: about 3 px with a normal pull, 0.75 px with fine aim (hold still, quarter speed). A short pull turns the same finger error into a bigger angle error. HYPOTHESIS: the 3 px is a design estimate, not a measurement on phones.\n\n';
  md += '**Reading the two numbers together:** high execution with a small win share means the level is hard to *find* but easy to *do* once found (a logic puzzle). Low execution means it is hard to *do* even when you know the answer (an execution test).\n\n';
  md += '| Level | Type | Win share | Routes | Biggest route | Execution, normal | Execution, fine aim | Best pull | Post-bounce wins | Wins over 5 s | Kind |\n|---|---|---|---|---|---|---|---|---|---|---|\n';
  for (const r of rows) {
    const kind = r.normal.p >= 0.7 ? (r.share < 0.01 ? 'logic: hard to find, easy to do' : 'gentle') : r.fine.p >= 0.7 ? 'precise: fine aim makes it reliable' : 'execution test';
    md += `| ${r.id} ${r.name} | ${r.hard === 'super' ? 'Super Hard' : r.hard ? 'Hard' : ''} | ${(r.share * 100).toFixed(2)}% | ${r.routes} | ${pct(r.biggest)} | ${pct(r.normal.p)} | ${pct(r.fine.p)} | ${r.normal.at ? r.normal.at.pull + ' px' : ''} | ${pct(r.postShare)} | ${pct(r.slowShare)} | ${kind} |\n`;
  }
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'PHYSICS-FAIRNESS.md'), md);
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'fairness.json'), JSON.stringify(rows, null, 1));
}
for (const r of rows) console.log(`L${r.id}${r.hard ? '(' + r.hard + ')' : ''} share ${(r.share * 100).toFixed(2)}% routes ${r.routes} normal ${(r.normal.p * 100).toFixed(0)}% fine ${(r.fine.p * 100).toFixed(0)}% pull ${r.normal.at && r.normal.at.pull}px post ${(r.postShare * 100).toFixed(0)}% slow ${(r.slowShare * 100).toFixed(0)}%`);
