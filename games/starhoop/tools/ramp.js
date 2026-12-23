/* The difficulty ramp as people play it: runs the simulated players (tools/player.js) on
   every level and checks the curve.

   Clear rate here = cleared on the first play (three comets), the mean of the casual and the
   good player. Within three plays (nine comets, what was learnt kept) is reported too: it
   reaches 100% on the first twelve levels, so it cannot show their steps.

   Rules (the test in tests/levels.test.js runs the same checks):
   1. Every Hard or Super Hard level is harder than the levels around it: its clear rate is
      at least 10 points below the mean of the two playable levels before it and the one after.
   2. The level after a Hard level is a rest: at least 15 points above the Hard level.
   3. No walls: no ordinary level is more than 25 points below the mean of its ordinary
      neighbours (the nearest one on each side).
   4. The curve rises: the mean clear rate of the ordinary levels falls from each block of
      ten levels to the next (with 3 points of measuring slack).
   5. Levels 1 to 10 each bring something new: a new element, a new count of an element or
      of hoops, a new mix of elements, a sharper route (the winning flight turns more than
      any before it), or its own tip.
   node tools/ramp.js [runs]      prints the table and the checks; --write saves docs/RAMP.md */
'use strict';
const fs = require('fs'), path = require('path');
const { play } = require('./player.js');

function measure(levels, runs) {
  return levels.map((l) => {
    const c = play(l, 'casual', runs), g = play(l, 'good', runs);
    return { id: l.id, name: l.name, hard: l.hard || '', clear: (c.clear + g.clear) / 2, clear3: (c.within3 + g.within3) / 2,
      casual1: c.clear, casual3: c.within3, good1: g.clear, good3: g.within3, comets: ((c.comets || 9) + (g.comets || 9)) / 2 };
  });
}

function features(l) {
  const f = {};
  const add = (k, n) => { if (n) f[k] = n; };
  const pl = l.planets || [];
  add('planet', pl.filter((p) => !p.kind && p.m > 0).length);
  add('repulsor', pl.filter((p) => p.kind === 'repel' || p.m < 0).length);
  add('black hole', pl.filter((p) => p.kind === 'hole').length);
  add('rock', (l.rocks || []).length); add('bumper', (l.bumpers || []).length);
  add('wormhole', (l.worms || []).length); add('nebula', (l.nebulae || []).length);
  add('hoop', l.hoops.length);
  add('one-way hoop', l.hoops.filter((h) => h.dir).length); add('ordered hoop', l.hoops.filter((h) => h.order).length);
  return f;
}
// what a level brings that no earlier level had
const Sim = require('../js/sim.js');
// how much the winning flight turns, in degrees (sum of heading changes)
function turn(l) {
  const r = Sim.simulate(l, l.witness.angle, l.witness.power, { record: true });
  const p = r.path; let tot = 0, prev = null;
  for (let i = 2; i < p.length; i += 2) {
    const h = Math.atan2(p[i + 1] - p[i - 1], p[i] - p[i - 2]);
    if (prev != null) { let d = h - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; tot += Math.abs(d); }
    prev = h;
  }
  return Math.round(tot * 180 / Math.PI);
}
function newThings(levels) {
  const seen = {}, mixes = new Set();
  let maxTurn = 0;
  return levels.map((l) => {
    const f = features(l), out = [];
    const kinds = Object.keys(f).filter((k) => k !== 'hoop').sort().join('+');
    for (const k in f) {
      if (!seen[k]) out.push(k === 'hoop' ? f[k] + ' hoop' + (f[k] > 1 ? 's' : '') : k);
      else if (f[k] > seen[k]) out.push(f[k] + ' ' + k + (f[k] > 1 && !k.endsWith('s') ? 's' : ''));
      seen[k] = Math.max(seen[k] || 0, f[k]);
    }
    if (kinds.includes('+') && !mixes.has(kinds) && !out.length) out.push('mix: ' + kinds.replace(/\+/g, ' and '));
    mixes.add(kinds);
    const t = turn(l);
    if (t > maxTurn + 10 && !out.length && maxTurn > 0) out.push('sharper route (' + t + ' degree turn)');
    maxTurn = Math.max(maxTurn, t);
    return out;
  });
}

function check(levels, m) {
  const fails = [];
  const pct = (x) => Math.round(x * 100);
  const ord = (i) => !levels[i].hard;
  levels.forEach((l, i) => {
    if (l.hard) {
      const around = [];
      for (let j = i - 1; j >= 0 && around.length < 2; j--) if (ord(j)) around.push(m[j].clear);
      if (i + 1 < levels.length) around.push(m[i + 1].clear);
      const mean = around.reduce((a, b) => a + b, 0) / around.length;
      if (m[i].clear > mean - 0.10) fails.push(`L${l.id} ${l.hard}: ${pct(m[i].clear)}% is not 10 points below its neighbours (${pct(mean)}%)`);
      if (i + 1 < levels.length && m[i + 1].clear < m[i].clear + 0.15) fails.push(`L${l.id + 1} after ${l.hard} L${l.id}: ${pct(m[i + 1].clear)}% is not a rest (needs ${pct(m[i].clear) + 15}%)`);
    } else if (i > 0 && i + 1 < levels.length) {
      let a = i - 1; while (a >= 0 && !ord(a)) a--;
      let b = i + 1; while (b < levels.length && !ord(b)) b++;
      if (a >= 0 && b < levels.length) {
        const mean = (m[a].clear + m[b].clear) / 2;
        if (m[i].clear < mean - 0.25) fails.push(`L${l.id}: ${pct(m[i].clear)}% is a wall (neighbours L${levels[a].id} and L${levels[b].id} average ${pct(mean)}%)`);
      }
    }
  });
  const blocks = [];
  for (let b = 0; b < levels.length / 10; b++) {
    const xs = m.slice(b * 10, b * 10 + 10).filter((x, k) => ord(b * 10 + k)).map((x) => x.clear);
    blocks.push(xs.reduce((a, c) => a + c, 0) / xs.length);
  }
  for (let b = 1; b < blocks.length; b++) if (blocks[b] > blocks[b - 1] + 0.03) fails.push(`levels ${b * 10 + 1} to ${b * 10 + 10}: ordinary levels clear ${pct(blocks[b])}%, easier than the block before (${pct(blocks[b - 1])}%)`);
  const nw = newThings(levels);
  for (let i = 0; i < 10; i++) if (!nw[i].length && !levels[i].tip && !levels[i].hard) fails.push(`L${i + 1} brings nothing new`);
  return { fails, blocks, newThings: nw };
}

function table(levels, m, chk, before) {
  const pct = (x) => (x * 100).toFixed(0) + '%';
  const rows = levels.map((l, i) => {
    const b = before && before.find((x) => x.id === l.id);
    const nw = chk.newThings[i].join(', ') || (l.tip ? 'a new route (tip)' : '');
    return `| ${l.id} | ${l.name} | ${l.hard ? (l.hard === 'super' ? 'Super Hard' : 'Hard') : ''} | ${nw} | ${l.guide ? 'x' + l.guide : ''} | ${b ? pct(b.clear) : ''} | **${pct(m[i].clear)}** | ${pct(m[i].clear3)} | ${pct(m[i].casual1)} | ${pct(m[i].good1)} |`;
  });
  return rows.join('\n');
}

module.exports = { measure, check, newThings, features };

if (require.main === module) {
  const runs = +(process.argv.find((a) => /^\d+$/.test(a)) || 150);
  const levels = require(process.env.LEVELS || '../js/levels.js');
  const m = measure(levels, runs);
  const chk = check(levels, m);
  const beforeFile = process.env.BEFORE;
  const before = beforeFile ? JSON.parse(fs.readFileSync(beforeFile, 'utf8')) : null;
  for (const x of m) console.log(String(x.id).padStart(2), x.hard.padEnd(5), (x.clear * 100).toFixed(0).padStart(4) + '%', '  casual', (x.casual1 * 100).toFixed(0) + '/' + (x.casual3 * 100).toFixed(0), ' good', (x.good1 * 100).toFixed(0) + '/' + (x.good3 * 100).toFixed(0), ' ', x.name);
  console.log('blocks (ordinary levels):', chk.blocks.map((b) => (b * 100).toFixed(0) + '%').join(' > '));
  console.log(chk.fails.length ? 'FAILS:\n  ' + chk.fails.join('\n  ') : 'all ramp checks pass');
  if (process.argv.includes('--json')) fs.writeFileSync(process.argv[process.argv.indexOf('--json') + 1], JSON.stringify(m));
  if (process.argv.includes('--write')) {
    const md = fs.readFileSync(path.join(__dirname, 'ramp-head.md'), 'utf8')
      .replace('{{BLOCKS}}', chk.blocks.map((b) => (b * 100).toFixed(0) + '%').join(', '))
      .replace('{{CHECKS}}', chk.fails.length ? chk.fails.map((f) => '- ' + f).join('\n') : 'All five checks pass.')
      .replace('{{TABLE}}', table(levels, m, chk, before)).replaceAll('{{RUNS}}', String(runs));
    fs.writeFileSync(path.join(__dirname, '..', 'docs', 'RAMP.md'), md);
    console.log('docs/RAMP.md written');
  }
}
