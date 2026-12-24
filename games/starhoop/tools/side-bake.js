/* Finds, bakes and measures the optional boards: node tools/side-bake.js  (writes js/puzzles.js)
   node tools/side-bake.js o3 a12   only prints those. Works in parallel on a few cores. */
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path');
const Sim = require('../js/sim.js'), Side = require('../js/side.js');
const { analyze } = require('./analyze.js');
const { tolerance } = require('./pull-tolerance.js');
const D = require('./side-drafts.js');
const RECT = { x0: 34, x1: 326, y0: 84, y1: 600 }, START = { x: 180, y: 585 }, DEG = 180 / Math.PI;
const FAR = { x: -999, y: -999, r: 0 };

function layoutOf(d) {
  const L = { start: d.start || START };
  for (const k of ['planets', 'rocks', 'bumpers', 'worms', 'nebulae']) if (d[k]) L[k] = d[k].map((o) => Object.assign({}, o));
  if (d.block) L.rocks = (L.rocks || []).concat(d.block);
  return d.parts ? Side.withParts(L, d.parts.map((p) => ({ type: p.type, x: p.at[0], y: p.at[1], a: p.a }))) : L;
}
function fly(L, a, p, T) {
  const s = Sim.createShot(L, a, p), pts = [[0, s.x, s.y, s.vx, s.vy]], ev = [];
  let slow = 0, turn = 0, near = 99;
  while (s.status === 'flying' && s.t < T) {
    const vx = s.vx, vy = s.vy; Sim.step(L, s, ev);
    let q = Math.atan2(s.vy, s.vx) - Math.atan2(vy, vx); if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI; turn += Math.abs(q);
    if (L.nebulae.some((n) => Math.hypot(s.x - n.x, s.y - n.y) < n.r)) slow += Sim.DT;
    if (s.t > .15 && (s.x < RECT.x0 || s.x > RECT.x1 || s.y < RECT.y0 || s.y > RECT.y1)) return null;
    for (const o of L.planets) near = Math.min(near, Math.hypot(s.x - o.x, s.y - o.y) - o.r);
    pts.push([s.t, s.x, s.y, s.vx, s.vy]);
  }
  if (s.t < T - .02) return null;
  return { pts, warps: ev.filter((e) => e.type === 'warp').length, bumps: ev.filter((e) => e.type === 'bump').length, slow, turn: turn * DEG, near };
}
const meets = (f, n) => f && f.warps >= (n.warps || 0) && f.bumps === (n.bumps || 0) && f.slow >= (n.slow || 0) && f.turn >= (n.turn || 0) && f.near > 9;

/* Flights that do what the draft asks, calmest first: the less a small aim or pull error moves them, the better. */
function flights(d, L) {
  const out = [];
  for (let a = -166; a <= -14; a += 2) for (let p = .15; p <= .951; p += .05) {
    const f = fly(L, a, p, d.T); if (!meets(f, d.need)) continue;
    let spread = 0;
    for (const [da, dp] of [[1.5, 0], [-1.5, 0], [0, .05], [0, -.05]]) {
      const g = fly(L, a + da, p + dp, d.T); if (!g || g.warps !== f.warps || g.bumps !== f.bumps) { spread += 80; continue; }
      const e = f.pts.at(-1), k = g.pts.at(-1); spread += Math.min(80, Math.hypot(e[1] - k[1], e[2] - k[2]));
    }
    const e = f.pts.at(-1), reach = Math.hypot(e[1] - START.x, e[2] - START.y);
    if (reach < 170) continue;
    out.push({ a, p, f, score: spread - Math.min(reach, 420) * .12 });
  }
  return out.sort((x, y) => x.score - y.score);
}
function boardFrom(d, L0, c) {
  const at = (t) => c.f.pts.reduce((m, q) => Math.abs(q[0] - t) < Math.abs(m[0] - t) ? q : m);
  const hoops = d.hoops.map((q) => {
    const [, x, y, vx, vy] = at(q.f * d.T), a = Math.atan2(vy, vx) * DEG + 90, hp = { x: +x.toFixed(1), y: +y.toFixed(1), a: +a.toFixed(1), w: q.w };
    if (q.dir) hp.dir = vx * -Math.sin(a / DEG) + vy * Math.cos(a / DEG) > 0 ? 1 : -1;
    if (q.order) hp.order = q.order;
    return hp;
  });
  const e = c.f.pts.at(-1), L = Object.assign({}, L0, { hoops, portal: { x: +e[1].toFixed(1), y: +e[2].toFixed(1), r: 32 } });
  return Side.clearBoard(L) ? L : null;
}
function wins(L, d, a, p) {
  const r = Sim.simulate(L, a, p, { events: true }); if (r.status !== 'won') return false;
  const n = (t) => r.events.filter((e) => e.type === t).length;
  return n('warp') >= (d.need.warps || 0) && (!d.need.bumps || n('bump') >= d.need.bumps);
}
/* The middle of the widest run of winning aims that also does what the board is about. */
function widest(L, d) {
  // every quarter of a degree, so a small hole inside a winning run is seen and not stood on; n counts half degrees
  const P = Sim.prepare(L); let best = { n: 0 };
  for (let pi = 0; pi <= 20; pi++) { let run = 0; for (let k = 0; k <= 640; k++) { const a = -170 + k * .25; if (wins(P, d, a, pi / 20)) { run++; if (run / 2 > best.n) best = { n: run / 2, angle: -170 + (k - Math.floor((run - 1) / 2)) * .25, power: pi / 20 }; } else run = 0; } }
  return best;
}
/* Can the board be won without moving anything? Stops at the first aim that wins twice in a row. */
function already(L) {
  const P = Sim.prepare(L);
  for (let pi = 0; pi <= 20; pi++) { let run = 0; for (let a = -170; a <= -10; a += .25) { run = Sim.simulate(P, a, pi / 20).status === 'won' ? run + 1 : 0; if (run > 1) return true; } }
  return false;
}
function size(L, k) { const c = JSON.parse(JSON.stringify(L)); c.hoops.forEach((q) => { q.w = Math.round(Math.max(58, Math.min(130, q.w * k))); }); c.portal.r = Math.round(Math.max(24, Math.min(40, c.portal.r * Math.sqrt(k)))); return c; }

/* A draft that has no good flight as drawn is nudged on the 12 unit grid (always the same nudges,
   so every run writes the same boards), and the best result is kept. */
function rng(seed) { let s = seed; return () => (s = (s * 48271) % 2147483647) / 2147483647; }
function nudged(d, n) {
  if (!n) return d;
  let seed = n * 977 + 13; for (const c of d.id) seed = (seed * 31 + c.charCodeAt(0)) % 2147483646 + 1;
  const r = rng(seed), j = (v, k) => v + 12 * Math.round((r() * 2 - 1) * k), c = JSON.parse(JSON.stringify(d));
  if (c.parts) c.parts.forEach((p) => { p.at = [Math.max(48, Math.min(312, j(p.at[0], 3))), Math.max(120, Math.min(456, j(p.at[1], 4)))]; });
  else for (const k of ['planets', 'rocks', 'bumpers', 'worms', 'nebulae']) (c[k] || []).forEach((o) => { if ('ax' in o) { o.ax = j(o.ax, 2); o.ay = j(o.ay, 2); o.bx = j(o.bx, 2); o.by = j(o.by, 2); } else { o.x = j(o.x, 2); o.y = j(o.y, 3); } });
  return c;
}
const judge = (r, d) => r.fail ? 99 : Math.abs(Math.log(r.info.window / d.want)) + (r.info.window < d.want * .75 ? 5 : 0) + (r.info.bands < (d.parts ? 3 : 2) ? 5 : 0) + (r.info.found > 0 ? 20 : 0) + (r.info.badStart || r.info.badAnswer ? 20 : 0);
// which nudge won last time (tools/side-picks.json), so a normal run bakes each board once; --search looks again
const PICKS = path.join(__dirname, 'side-picks.json');
const picks = fs.existsSync(PICKS) && !process.argv.includes('--search') && !(workerData || {}).search ? JSON.parse(fs.readFileSync(PICKS, 'utf8')) : {};
function bake(d) {
  if (d.mirror) return bakeOne(d);
  if (d.id in picks) { const r = bakeOne(nudged(d, picks[d.id])); if (r.out && r.out.answer) r.info.ways = otherWays(r.out, d); r.pick = picks[d.id]; return r; }
  let best = null;
  for (let n = 0; n < 40; n++) { const r = bakeOne(nudged(d, n)), s = judge(r, d); r.pick = n; if (!best || s < best.s) best = { r, s }; if (best.s < .55 || (n > 12 && best.s < 1)) break; }
  if (best.r.out && best.r.out.answer) best.r.info.ways = otherWays(best.r.out, d);
  return best.r;
}
function bakeOne(d) {
  const L0 = layoutOf(d), P0 = Sim.prepare(Object.assign({}, L0, { hoops: [], portal: FAR }));
  let best = null, tried = 0;
  if (d.mirror) { const t = d.top; best = { L: Object.assign({}, L0, { hoops: [{ x: t.hoop[0], y: t.hoop[1], a: t.hoop[2], w: t.hoop[3] }], portal: { x: t.portal[0], y: t.portal[1], r: t.portal[2] } }) }; best.w = widest(best.L, d); }
  else for (const c of flights(d, P0).slice(0, 60)) {
    if (tried >= 7) break;
    const L = boardFrom(d, L0, c); if (!L) continue; tried++;
    for (const k of [1, .85, 1.2]) { const M = size(L, k); if (!Side.clearBoard(M)) continue; const w = widest(M, d), miss = Math.abs(Math.log(Math.max(.25, w.n * .5) / d.want)); if (w.n && (!best || miss < best.miss)) best = { L: M, w, miss }; if (miss < .2) break; }
    if (best && best.miss < .2) break;
  }
  if (!best || !best.w.n) return { id: d.id, fail: `no flight (${tried} tried, ${flights(d, P0).length} found)` };
  const L = best.L, w = { angle: +best.w.angle.toFixed(2), power: best.w.power };
  const m = analyze(L, { aStep: .5, powers: 21 }), tol = tolerance(L, { aStep: .5 });
  const out = { id: d.id, name: d.name, start: L.start, portal: L.portal, hoops: L.hoops };
  for (const k of ['planets', 'rocks', 'bumpers', 'worms', 'nebulae']) if (L[k] && L[k].length) out[k] = L[k];
  for (const k of ['kind', 'brief', 'say', 'rule', 'tier']) if (d[k]) out[k] = d[k];
  out.witness = w;
  const info = { id: d.id, name: d.name, window: +(best.w.n * .5).toFixed(2), share: m.winShare, bands: tol.bands };
  if (d.mirror) { out.routes = Side.routesOf(L, analyzeRoutes(L)); info.routes = out.routes.length; }
  if (d.parts) {
    const fixed = {}; for (const k of ['planets', 'rocks', 'bumpers', 'worms', 'nebulae']) { const all = (d[k] || []).concat(k === 'rocks' && d.block ? d.block : []); if (all.length) fixed[k] = all; else delete out[k]; }
    Object.assign(out, fixed, { parts: d.parts.map((p) => ({ type: p.type, x: p.from[0], y: p.from[1], a: p.type === 'bar' ? p.fromA : undefined })), answer: d.parts.map((p) => ({ type: p.type, x: p.at[0], y: p.at[1], a: p.type === 'bar' ? p.a : undefined })) });
    // the board as the player finds it must not already be solved: where a waiting part would help, it waits elsewhere
    const wait = [[84, 480], [276, 480], [48, 408], [312, 408], [180, 480], [48, 132], [312, 132], [180, 456], [300, 264], [60, 264], [120, 492]];
    for (let k = 0; k <= wait.length; k++) {
      if (k) out.parts = out.parts.map((q, i) => Object.assign({}, q, { x: wait[(k + i * 3) % wait.length][0], y: wait[(k + i * 3) % wait.length][1], a: q.type === 'bar' ? (k % 2 ? 0 : 90) : undefined }));
      if (out.parts.some((q, i) => Side.placeError(out, out.parts, i, q))) { info.found = 9; continue; }
      info.found = already(Side.withParts(out, out.parts)) ? 9 : 0; if (!info.found) break;
    }
    info.badStart = out.parts.filter((q, i) => Side.placeError(out, out.parts, i, q)).length; info.badAnswer = out.answer.filter((q, i) => Side.placeError(out, out.answer, i, q)).length;
  }
  return { id: d.id, out, info };
}
function analyzeRoutes(L) { const P = Sim.prepare(L), seen = []; for (let pi = 2; pi <= 20; pi++) for (let a = -170; a <= -10; a += .5) if (Sim.simulate(P, a, pi / 20).status === 'won') seen.push([a, pi / 20]); return seen; }
/* Different arrangements that also work: each part tried on a coarse grid with the others at the answer. */
function otherWays(o, d) {
  const found = [];
  o.answer.forEach((q, i) => {
    for (let x = 48; x <= 312; x += 24) for (let y = 120; y <= 492; y += 24) for (const a of q.type === 'bar' ? [0, 45, 90, 135] : [undefined]) {
      if (Math.hypot(x - q.x, y - q.y) < 40) continue;
      const parts = o.answer.map((z, k) => k === i ? { type: q.type, x, y, a } : z); if (Side.placeError(o, parts, i, parts[i])) continue;
      const L = Sim.prepare(Side.withParts(o, parts)); let run = 0, ok = false;
      for (const p of [.3, .5, .7, .9]) { for (let k = -165; k <= -15 && !ok; k += 1.5) { run = Sim.simulate(L, k, p).status === 'won' ? run + 1 : 0; ok = run >= 2; } run = 0; if (ok) break; }
      if (ok && !found.some((f) => f.i === i && Math.hypot(f.x - x, f.y - y) < 60)) found.push({ i, x, y });
      if (found.length >= 6) return;
    }
  });
  return found.length + 1;
}
const all = [...D.OBSERVATORY, ...D.ATLAS, ...D.INTROS, ...D.FORGE];
if (!isMainThread) { parentPort.on('message', (id) => parentPort.postMessage(bake(all.find((d) => d.id === id)))); }
else if (require.main === module) {
  const search = process.argv.includes('--search'), only = process.argv.slice(2).filter((a) => a[0] !== '-'), queue = all.filter((d) => !only.length || only.includes(d.id)).map((d) => d.id), res = {}; let open = 0;
  const done = () => {
    let bad = 0;
    for (const d of all) { const r = res[d.id]; if (!r) continue; if (r.fail) { bad++; console.log('FAIL', d.id, d.name, r.fail); continue; }
      const i = r.info, want = d.want, look = i.window < want * .7 || i.window > want * 2.6 || i.bands < 2 || i.found > 0 || i.badStart || i.badAnswer || (d.mirror && i.routes < 2); if (look) bad++;
      console.log(look ? 'LOOK' : 'ok  ', d.id.padEnd(12), d.name.padEnd(20), `window ${i.window}/${want}`.padEnd(16), `share ${(i.share * 100).toFixed(1)}%`.padEnd(13), `pulls ${i.bands}/11`, i.ways ? `ways ${i.ways} found ${i.found} bad ${i.badStart}${i.badAnswer}` : '', i.routes ? `routes ${i.routes}` : ''); }
    console.log(bad + ' to look at');
    const kept = fs.existsSync(PICKS) ? JSON.parse(fs.readFileSync(PICKS, 'utf8')) : {};
    for (const d of all) if (res[d.id] && res[d.id].pick != null) kept[d.id] = res[d.id].pick;
    fs.writeFileSync(PICKS, JSON.stringify(kept) + '\n');
    if (!only.length) { const pick = (l) => l.map((d) => res[d.id].out).filter(Boolean);
      const data = { OBSERVATORY: pick(D.OBSERVATORY), ATLAS: pick(D.ATLAS), INTROS: pick(D.INTROS), FORGE: pick(D.FORGE) };
      fs.writeFileSync(path.join(__dirname, '..', 'js', 'puzzles.js'), `/* Generated by tools/side-bake.js from tools/side-drafts.js: edit the drafts, not this file. */\n(function (root) {\n  const PUZZLES = ${JSON.stringify(data)};\n  if (typeof module === 'object' && module.exports) module.exports = PUZZLES;\n  else { root.SH = root.SH || {}; root.SH.PUZZLES = PUZZLES; }\n})(typeof self !== 'undefined' ? self : this);\n`); }
  };
  for (let k = 0; k < 6; k++) { const w = new Worker(__filename, { workerData: { search } }); const next = () => { const id = queue.shift(); if (!id) { w.terminate(); if (--open === 0) done(); return; } w.postMessage(id); }; open++; w.on('message', (r) => { res[r.id] = r; next(); }); w.on('error', (e) => { console.log(e); process.exit(1); }); next(); }
}
module.exports = { bake, fly, widest };
