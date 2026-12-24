/* Finds and measures the Celestial Motion boards: node tools/motion-bake.js  (writes js/motionboards.js)
   Each plan says which pieces stand where a board may put them. A flight is drawn first, then the hoops
   are set on it, so every board starts from a flight that works. Boards that ask for a finer aim, a
   finer moment or a finer pull than LIMITS are thrown away here and again in tests/motion.test.js. */
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort } = require('worker_threads');
const Sim = require('../js/sim.js'), Side = require('../js/side.js'), M = require('./motion-measure.js');
const LIMITS = { intro: { aim: 7, time: .6, pull: .14 }, adv: { aim: 4, time: .35, pull: .08 } };
const START = { x: 180, y: 588 }, DEG = Math.PI / 180;
const PLANS = [
  // hoops: o = on an orbit, s = standing. fast: seconds for one round
  { id: 'g1', mech: 'orbit', tier: 'intro', name: 'First Round', hoops: 'o', round: 6, say: 'The hoop follows its dotted path. Slide the moment, then pull: the sky waits for you.' },
  { id: 'g2', mech: 'orbit', tier: 'intro', name: 'Still and Moving', hoops: 'so', round: 6, say: 'One hoop stands, one goes round. The pale hoop shows where it will be.' },
  { id: 'g3', mech: 'orbit', tier: 'intro', name: 'Around the Rose', hoops: 'so', round: 6, planets: 1, turn: 25, say: 'A planet bends the flight. The hoop keeps its round.' },
  { id: 'g4', mech: 'orbit', tier: 'adv', name: 'Two Rounds', hoops: 'oo', round: 6, say: 'Two hoops, two paths, one moment for both.' },
  { id: 'g5', mech: 'orbit', tier: 'adv', name: 'Counterdance', hoops: 'oso', round: 5, planets: 1, turn: 20 },
  { id: 'g6', mech: 'orbit', tier: 'adv', name: 'Carousel', hoops: 'oo', round: 5, bar: 1, bump: 1 },
  { id: 'p1', mech: 'pulse', tier: 'intro', name: 'Breathing Planet', hoops: 's', pulses: [[1, 0]], beat: 1.5, turn: 25, say: 'This planet pulls on its bright beats and rests on its dark ones. The arcs around it are its beats.' },
  { id: 'p2', mech: 'pulse', tier: 'intro', name: 'Between Beats', hoops: 'ss', pulses: [[1, 0]], beat: 1.5, turn: 25, say: 'Choose which part of the flight is bent.' },
  { id: 'p3', mech: 'pulse', tier: 'intro', name: 'Slow Push', hoops: 'ss', pulses: [[1, 0, 0]], push: 1, beat: 1, turn: 20, say: 'A blue crystal pushes, on one beat of three.' },
  { id: 'p4', mech: 'pulse', tier: 'adv', name: 'Question and Answer', hoops: 'ss', pulses: [[1, 0], [0, 1]], beat: 1, turn: 50, say: 'Two planets take turns.' },
  { id: 'p5', mech: 'pulse', tier: 'adv', name: 'Three Steps', hoops: 'sss', pulses: [[1, .5, 0]], beat: .9, turn: 45, say: 'Full, half, rest: the ring shows how strong each beat is.' },
  { id: 'p6', mech: 'pulse', tier: 'adv', name: 'Tide and Mirror', hoops: 'ss', pulses: [[1, 0]], beat: 1, bar: 1, bump: 1, turn: 25 },
  { id: 's1', mech: 'switch', tier: 'intro', name: 'Open the Door', hoops: 's', door: 1, say: 'Fly through the gold star first: the bar it is tied to folds away.' },
  { id: 's2', mech: 'switch', tier: 'intro', name: 'Turn the Hoop', hoops: 'st', say: 'The star turns the hoop it is tied to. The dashed outline shows how it will stand.' },
  { id: 's3', mech: 'switch', tier: 'intro', name: 'Wake the Planet', hoops: 'ss', wake: 1, turn: 25, say: 'The star wakes a sleeping planet, and the flight bends.' },
  { id: 's4', mech: 'switch', tier: 'adv', name: 'Two Keys', hoops: 'st', door: 1, planets: 1, turn: 15, say: 'Two stars, two changes. Follow the lines.' },
  { id: 's5', mech: 'switch', tier: 'adv', name: 'Change of Mind', hoops: 'ss', wake: 1, bar: 1, bump: 1, turn: 20 },
  { id: 's6', mech: 'switch', tier: 'adv', name: 'Long Way Round', hoops: 'sst', wake: 1, turn: 30 }];

function rng(id) { let s = 7; for (const c of id) s = (s * 131 + c.charCodeAt(0)) % 2147483646 + 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; }
const round = (v, k = 1) => Math.round(v * k) / k, norm = (a) => ((round(a / 5) * 5) % 180 + 180) % 180;
const discsOf = (L) => [].concat(...L.planets.map(Side.discs), ...L.bumpers.map(Side.discs));
function clear(b) {
  const L = Sim.prepare(b), hs = L.hoops, solid = discsOf(L), pad = [[START.x, START.y, 30]], pt = [[L.portal.x, L.portal.y, L.portal.r]], stars = (b.switches || []).map((s) => [s.x, s.y, s.r]);
  if (pt[0][0] < 44 || pt[0][0] > 316 || pt[0][1] < 108 || pt[0][1] > 480 || Side.touch(pt, solid, 6) || Side.touch(pt, pad, 120)) return false;
  if (solid.some((q) => q[0] - q[2] < 10 || q[0] + q[2] > 350 || q[1] - q[2] < 84 || q[1] + q[2] > 530)) return false;
  for (let i = 0; i < solid.length; i++) if (Side.touch([solid[i]], pad, 10)) return false;
  if (stars.length && (Side.touch(stars, solid, 8) || Side.touch(stars, pt, 8) || Side.touch(stars, pad, 60) || stars.some((q) => q[0] < 26 || q[0] > 334 || q[1] < 100) || (stars[1] && Math.hypot(stars[0][0] - stars[1][0], stars[0][1] - stars[1][1]) < 60))) return false;
  const alts = hs.map((h) => h.alt ? [h, Object.assign({}, h, h.alt.set)] : [h]);
  for (let n = 0; n < (b.cycle || 1); n += 24) {
    const at = Sim.view(L, n, null).hoops, d = at.map((h, i) => [].concat(...alts[i].map((q) => Side.hoopDiscs(Object.assign({}, h, { a: q.a })))));
    for (let i = 0; i < d.length; i++) { if (d[i].some((q) => q[0] < 16 || q[0] > 344 || q[1] < 84 || q[1] > 545) || Side.touch(d[i], solid, 4) || Side.touch(d[i], pt, 4) || Side.touch(d[i], pad, 0) || Side.touch(d[i], stars, 4)) return false; for (let k = i + 1; k < d.length; k++) if (Side.touch(d[i], d[k], 4)) return false; }
  }
  return true;
}
function draft(p, r) {
  const at = (a, b) => a + r() * (b - a), spot = () => ({ x: 12 * round(at(4, 26)), y: 12 * round(at(14, 40)) }), b = { id: p.id, mech: p.mech, tier: p.tier, name: p.name, motion: true, start: START, planets: [], bumpers: [], hoops: [] };
  if (p.say) b.say = p.say;
  if (p.round) b.cycle = p.round * 120;
  if (p.pulses) { const beat = p.beat * 120; b.cycle = beat * p.pulses[0].length; for (const seq of p.pulses) b.planets.push(Object.assign(spot(), p.push ? { r: 18, m: -4.2, kind: 'repel' } : { r: 20, m: 4.6, look: 2 }, { pulse: { beat, seq } })); }
  if (p.planets) b.planets.push(Object.assign(spot(), { r: 20, m: 3.2, look: 1 }));
  if (p.bar) b.bumpers.push(Object.assign(spot(), { a: 15 * Math.floor(r() * 12), len: 96 }));
  const angle = round(at(-155, -25), 2), power = round(at(.02, .55), 100), clock = b.cycle ? 6 * Math.floor(r() * b.cycle / 6) : 0, marks = p.hoops.length + 1;
  const nS = (p.door ? 1 : 0) + (p.wake ? 1 : 0) + (p.hoops.includes('t') ? 1 : 0); let sleeper = null;
  if (p.wake) { sleeper = Object.assign(spot(), { r: 20, m: 0, look: 3, alt: { sw: 0, set: { m: 4.4 } } }); b.planets.push(sleeper); }
  // the flight without hoops: stars are set on it first, so the change they make is part of the flight
  const fly = () => { const P = Sim.prepare(Object.assign({}, b, { hoops: [], portal: { x: -999, y: -999, r: 0 }, clock })), s = Sim.createShot(P, angle, power), pts = [], ev = []; let turn = 0; while (s.status === 'flying' && s.t < 3.6) { const a = Math.atan2(s.vy, s.vx); Sim.step(P, s, ev); let d = Math.atan2(s.vy, s.vx) - a; d -= Math.round(d / 6.2832) * 6.2832; if (Math.abs(d) < .4) turn += Math.abs(d) / DEG; pts.push([s.x, s.y, Math.atan2(s.vy, s.vx), turn]); if (s.x < 30 || s.x > 330 || s.y < 96) break; } return { pts, ev, lost: s.status !== 'flying' }; };
  let f = fly(); if (f.pts.length < 60) return null;
  if (nS) { b.switches = []; for (let k = 0; k < nS; k++) { const q = f.pts[Math.floor(f.pts.length * (nS === 1 ? at(.16, .4) : k ? at(.42, .56) : at(.14, .26)))]; b.switches.push({ x: round(q[0]), y: round(q[1]), r: 14 }); if (p.wake && !k) { f = fly(); if (f.pts.length < 100) return null; } } }
  if (f.ev.filter((e) => e.type === 'bump').length < (p.bump || 0)) return null;
  const T = Math.floor(f.pts.length * at(.72, .99)) - 1, end = f.pts[T]; if (f.lost && T > f.pts.length - 6) return null; if (end[3] < (p.turn || 0)) return null;
  let sw = p.wake ? 1 : 0; const firstStar = b.switches ? b.switches.map((q) => f.pts.findIndex((z) => Math.hypot(z[0] - q.x, z[1] - q.y) < q.r)) : [];
  for (let i = 0; i < p.hoops.length; i++) {
    const n = Math.floor(T * ((i + 1) / marks + (marks < 3 ? at(-.1, .15) : at(-.07, .07)))), q = f.pts[n], a = norm(q[2] / DEG + 90), kind = p.hoops[i], h = { x: round(q[0]), y: round(q[1]), a, w: p.tier === 'intro' ? 108 : 96 };
    if (kind === 'o') { const R = round(at(30, 62)), th = at(0, 360), dir = r() < .5 ? 1 : -1; h.orbit = { x: round(q[0] - Math.cos(th * DEG) * R), y: round(q[1] - Math.sin(th * DEG) * R), r: R, dir, steps: b.cycle, from: round(((th - dir * 360 * (clock + n) / b.cycle) % 360 + 360) % 360) }; delete h.x; delete h.y; }
    if (kind === 't') { if (firstStar[sw] > n - 12) return null; h.alt = { sw, set: { a } }; h.a = norm(a + 90); /* edge on: only the star opens it */ sw++; }
    b.hoops.push(h);
  }
  b.portal = { x: round(end[0]), y: round(end[1]), r: p.tier === 'intro' ? 34 : 31 };
  if (p.door) { const n = Math.floor(T * at(.62, .9)), q = f.pts[n]; if (firstStar[sw] > n - 14) return null; b.bumpers.push({ x: round(q[0]), y: round(q[1]), a: norm(q[2] / DEG + 90), len: 96, alt: { sw, set: { x: -999, y: -999 } } }); }
  if (!b.planets.length) delete b.planets; if (!b.bumpers.length) delete b.bumpers;
  return { b, w: { angle, power, clock } };
}
function bake(p) {
  const r = rng(p.id), lim = LIMITS[p.tier]; let best = null, tried = 0, legal = 0; let since = 0;
  for (let n = 0; n < 150000 && (!best || best.score < 2.3); n++) {
    if (since > 250) break;   // counted in boards, not in time: every machine finds the same ones
    const d = draft(p, r); if (!d || !clear(d.b)) continue; legal++;
    const c = M.centred(d.b, d.w); if (!c) continue; tried++; if (best) since++;
    d.b.witness = c.w; const m = M.matters(d.b), f = c.f;
    if (f.aim < lim.aim || (p.tier === 'adv' && f.aim > 15) || (d.b.cycle && f.time < lim.time) || f.pull < lim.pull || m.still || (d.b.cycle && m.moments > (p.tier === 'adv' ? .35 : .5))) continue;
    // too easy an advanced board is not advanced; a board that nearly always works does not show its mechanic
    const cap = p.tier === 'adv' ? 2.4 : 3.2, score = Math.min(cap, f.aim / lim.aim, f.pull / lim.pull, d.b.cycle ? f.time / lim.time : 9) + (d.b.cycle ? .5 - m.moments : 0);
    if (!best || score > best.score) { best = { score, b: d.b, f, m }; since = 0; }
    if (tried > 2000) break;
  }
  return { id: p.id, legal, tried, best };
}
if (!isMainThread) parentPort.on('message', (id) => parentPort.postMessage(bake(PLANS.find((p) => p.id === id))));
else if (require.main === module) {
  const only = process.argv.slice(2), queue = PLANS.filter((p) => !only.length || only.includes(p.id)).map((p) => p.id), res = {}; let open = 0;
  const done = () => { for (const p of PLANS) { const q = res[p.id]; if (!q) continue; if (!q.best) { console.log('FAIL', p.id, p.name, q.legal, q.tried); process.exitCode = 1; continue; } const f = q.best.f; console.log('ok  ', p.id, p.name.padEnd(20), `aim ${f.aim.toFixed(1)}`.padEnd(10), `moment ${f.time.toFixed(2)}s`.padEnd(14), `pull ${(f.pull * 100).toFixed(0)}%`.padEnd(10), `wins at ${(q.best.m.moments * 100).toFixed(0)}% of moments`, JSON.stringify(q.best.b.witness)); }
    const file = path.join(__dirname, '..', 'js', 'motionboards.js'), old = fs.existsSync(file) ? require(file) : [], list = PLANS.map((p) => (res[p.id] && res[p.id].best && res[p.id].best.b) || old.find((b) => b.id === p.id)).filter(Boolean);
    fs.writeFileSync(file, `/* Generated by tools/motion-bake.js: edit the plans there, not this file. */\n(function (root) {\n  const BOARDS = [\n${list.map((b) => '    ' + JSON.stringify(b)).join(',\n')}\n  ];\n  if (typeof module === 'object' && module.exports) module.exports = BOARDS;\n  else { root.SH = root.SH || {}; root.SH.MOTION = BOARDS; }\n})(typeof self !== 'undefined' ? self : this);\n`); };
  for (let k = 0; k < 5; k++) { const w = new Worker(__filename), next = () => { const id = queue.shift(); if (!id) { w.terminate(); if (--open === 0) done(); return; } w.postMessage(id); }; open++; w.on('message', (q) => { res[q.id] = q; console.log(q.id, q.best ? 'found' : 'nothing', 'legal ' + q.legal, 'flown ' + q.tried); next(); }); w.on('error', (e) => { console.log(e); process.exit(1); }); next(); }
}
module.exports = { LIMITS, PLANS, clear };
