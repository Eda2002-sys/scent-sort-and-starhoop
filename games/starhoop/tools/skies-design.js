/* Finds layouts for the Creator's five example skies: node tools/skies-design.js  (writes tools/skies-drafts.json)
   Only a proposal. The skies in js/skies.js are then built from it in the real editor, with a real
   pointer, by tools/browser/creator.mjs --examples: the same way a player makes one. */
'use strict';
const fs = require('fs'), path = require('path'), Sim = require('../js/sim.js'), C = require('../js/skycode.js');
const { tolerance } = require('./pull-tolerance.js');
const WANT = [
  { title: 'Lantern Road', parts: ['anchor'], hoops: 2, window: 9, turn: 35 },
  { title: 'Side Door', parts: ['bar', 'rock'], hoops: 2, window: 7, bump: 1 },
  { title: 'Soft Push', parts: ['crystal', 'crystal', 'rock'], hoops: 2, window: 6, turn: 45 },
  { title: 'Two Rings', parts: ['gate', 'anchor'], hoops: 2, window: 6, warp: 1 },
  { title: 'Slow Water', parts: ['cloud', 'anchor', 'bar'], hoops: 3, window: 4, bump: 1, slow: .3 }];
let seed = 20261224; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = (a, b) => a + 12 * Math.floor(r() * ((b - a) / 12 + 1));
function widest(L) { const P = Sim.prepare(L); let best = { n: 0 }; for (let pi = 0; pi <= 10; pi++) { let run = 0; for (let a = -170; a <= -10; a += .5) { if (Sim.simulate(P, a, pi / 10).status === 'won') { run++; if (run > best.n) best = { n: run, angle: a - (run - 1) / 4, power: pi / 10 }; } else run = 0; } } return best; }
const out = WANT.map((w) => {
  let best = null;
  for (let n = 0; n < 60000 && !(best && best.miss < .12); n++) {
    const b = C.blank(); b.title = w.title; b.hoops = [];
    b.start.x = pick(96, 264); b.parts = w.parts.map((k) => { const p = { k, x: pick(60, 300), y: pick(156, 468) }; if (k === 'bar') p.a = 15 * Math.floor(r() * 12); if (k === 'gate') { p.x2 = pick(60, 300); p.y2 = pick(156, 420); } return p; });
    const L0 = C.toLevel(Object.assign({}, b, { beacon: { x: -900, y: -900 } })), P = Sim.prepare(L0), angle = -165 + r() * 150, power = r() * .8, s = Sim.createShot(P, angle, power), pts = [], ev = []; let turn = 0, slow = 0;
    const T = .9 + r() * 1.3; while (s.status === 'flying' && s.t < T) { const a0 = Math.atan2(s.vy, s.vx); Sim.step(P, s, ev); let d = Math.atan2(s.vy, s.vx) - a0; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; turn += Math.abs(d) * 57.3; for (const c of P.nebulae) if (Math.hypot(c.x - s.x, c.y - s.y) < c.r) slow += Sim.DT; pts.push([s.x, s.y, Math.atan2(s.vy, s.vx)]); }
    const has = (t) => ev.filter((e) => e.type === t).length; if (s.status !== 'flying' || turn < (w.turn || 0) || has('bump') < (w.bump || 0) || has('warp') < (w.warp || 0) || slow < (w.slow || 0)) continue;
    const at = (f) => pts[Math.min(pts.length - 1, Math.floor(f * pts.length))], cut = w.hoops === 2 ? [.35, .7] : [.28, .54, .78];
    b.beacon = { x: 12 * Math.round(at(1)[0] / 12), y: 12 * Math.round(at(1)[1] / 12) };
    b.hoops = cut.map((f) => { const q = at(f); return { x: 12 * Math.round(q[0] / 12), y: 12 * Math.round(q[1] / 12), a: ((Math.round((q[2] * 57.2958 + 90) / 15) * 15) % 180 + 180) % 180, s: 1 }; });
    if (Math.hypot(b.start.x - b.beacon.x, b.start.y - b.beacon.y) < 230) continue;
    try { C.strict(b); } catch (e) { continue; }
    const m = widest(C.toLevel(b)); if (!m.n) continue; const miss = Math.abs(Math.log(m.n / 2 / w.window)); if (!best || miss < best.miss) { const t = tolerance(C.toLevel(b), { aStep: .5 }); if (t.bands >= 2 && C.proves(b, m) === 'steady') best = { miss, b, m, bands: t.bands }; }
  }
  console.log(w.title, best && [best.m.n / 2, best.m.angle, best.m.power, 'bands ' + best.bands]); return { board: best.b, aim: { angle: best.m.angle, power: best.m.power } };
});
fs.writeFileSync(path.join(__dirname, 'skies-drafts.json'), JSON.stringify(out) + '\n');
