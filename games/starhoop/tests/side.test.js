'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Side = require('../js/side.js');
const P = require('../js/puzzles.js');
const LEVELS = require('../js/levels.js');
const { tolerance } = require('../tools/pull-tolerance.js');

const real = { sin: Math.sin, cos: Math.cos };
function nudged(ulps, fn) {
  const k = ulps * Number.EPSILON;
  Math.sin = (x) => real.sin(x) * (1 + k); Math.cos = (x) => real.cos(x) * (1 - k);
  try { return fn(); } finally { Math.sin = real.sin; Math.cos = real.cos; }
}
const solvedBoard = (p) => (p.answer ? Side.withParts(p, p.answer) : p);
const all = [...P.OBSERVATORY, ...P.ATLAS, ...P.INTROS, ...P.FORGE];

test('every optional board has a verified solution, on any browser, with room around it', () => {
  assert.deepEqual([P.OBSERVATORY.length, P.ATLAS.length, P.INTROS.length, P.FORGE.length], [10, 28, 9, 12]);
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  for (const p of all) {
    const L = solvedBoard(p), w = p.witness;
    for (const u of [-4, 0, 4]) assert.equal(nudged(u, () => Sim.simulate(L, w.angle, w.power).status), 'won', p.id);
    // half a degree either way still wins: about 1.5 px of finger, 6 px in fine aim
    for (const d of [-.5, .5]) assert.equal(Sim.simulate(L, w.angle + d, w.power).status, 'won', p.id + ' half a degree off');
    assert.ok(Side.clearBoard(L) || p.routes, p.id + ' reads clearly');
  }
});
test('no Observatory study asks for a pixel: at least two degrees of aim, at two pull strengths or more', () => {
  for (const p of P.OBSERVATORY) { const t = tolerance(p, { aStep: .5 }); assert.ok(t.bands >= 2, p.id + ' pulls ' + t.bands); assert.ok(Math.max(...t.windows) >= 2, p.id); }
});
test('Two Doors has two real routes', () => {
  const p = P.OBSERVATORY.find((q) => q.routes); assert.equal(p.routes.length, 2);
  for (const r of p.routes) assert.equal(Side.routeOf(p, Side.flightPath(Sim, p, r.angle, r.power)), r.id);
});
test('a record keeps the better flight and says when a board is solved for the first time', () => {
  const m = {}; const w = (flights, centre, angle) => ({ flights, centre, angle, power: .5 });
  assert.equal(Side.record(m, 'o1', w(4, 1, -90)).first, true);
  let r = Side.record(m, 'o1', w(6, 4, -80)); assert.deepEqual([r.first, r.better, m.o1.best, m.o1.angle, m.o1.n], [false, false, 4, -90, 2]);
  r = Side.record(m, 'o1', w(1, 0, -70)); assert.deepEqual([r.better, m.o1.best, m.o1.angle], [true, 1, -70]);
});
test('a damaged save keeps what can be read', () => {
  assert.deepEqual(Side.repair('x'), Side.repair(null));
  const s = Side.repair({ ghost: false, obs: { o1: { n: 'x', best: 2 }, o99: { n: 1 }, o2: 7 }, atlas: { done: { a28: { best: 3 }, a29: {} }, last: 'y' }, forge: { sand: [{ type: 'anchor', x: 101, y: 200 }, { type: 'bomb', x: 1, y: 1 }] }, sky: { shots: [{ id: 'c51', angle: 1, power: 1 }, { id: 'c5', angle: -90, power: .5 }, { id: 'c5', angle: -90, power: .5 }] } });
  assert.equal(s.ghost, false); assert.deepEqual(Object.keys(s.obs), ['o1']); assert.equal(s.obs.o1.best, 2);
  assert.deepEqual(Object.keys(s.atlas.done), ['a28']); assert.equal(s.atlas.last, 0);
  assert.deepEqual(s.forge.sand.map((p) => [p.type, p.x, p.y]), [['anchor', 96, 204]]);
  assert.equal(s.sky.shots.length, 1);
  assert.deepEqual(Side.repair(JSON.parse(JSON.stringify(s))), s, 'a repaired save opens unchanged');
});
test('a saved flight redraws the same path, broken only at wormholes', () => {
  for (const p of P.OBSERVATORY) {
    const a = Side.flightPath(Sim, p, p.witness.angle, p.witness.power), b = Side.flightPath(Sim, JSON.parse(JSON.stringify(p)), p.witness.angle, p.witness.power);
    assert.deepEqual(a, b); assert.equal(a.status, 'won'); if (!p.worms) assert.equal(a.breaks.length, 0);
  }
});

// ---------- Celestial Atlas
const { execFileSync } = require('node:child_process');
const path = require('node:path');
test('the same calendar date gives the same board in every time zone', () => {
  const code = `const S=require(${JSON.stringify(path.join(__dirname, '../js/side.js'))});const out=[];for(const [m,d] of [[0,1],[2,29],[9,25],[11,24],[11,31]])for(const h of [0,1,2,3,12,23])out.push(S.slotOf(S.dayOf(new Date(2026,m,d,h,30))));console.log(out.join())`;
  const zones = ['Europe/Istanbul', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/London', 'Australia/Lord_Howe', 'America/Sao_Paulo'];
  const all = zones.map((TZ) => execFileSync(process.execPath, ['-e', code], { env: { ...process.env, TZ } }).toString());
  assert.equal(new Set(all).size, 1, 'one answer for every zone');
  const list = all[0].trim().split(','); for (let i = 0; i < list.length; i += 6) assert.equal(new Set(list.slice(i, i + 6)).size, 1, 'and the whole day long');
});
test('the board changes at midnight, one step a day, and the round starts on a Monday', () => {
  const at = (...a) => Side.dayOf(new Date(...a));
  assert.equal(at(2026, 11, 24, 23, 59, 59) + 1, at(2026, 11, 25, 0, 0, 0));
  assert.equal(new Date(Side.EPOCH * 864e5).getUTCDay(), 1);
  for (let d = Side.EPOCH - 60; d < Side.EPOCH + 800; d++) assert.equal(Side.slotOf(d + 1), (Side.slotOf(d) + 1) % 28);
  assert.deepEqual(Side.dateOf(at(2028, 1, 29)), { y: 2028, m: 1, d: 29, w: 2 });
});
test('missed days stay open, a clock set back closes nothing, a new player gets this round so far', () => {
  const day = Side.EPOCH + 28 * 5 + 9, a = Side.repair(null).atlas;
  Side.visitAtlas(a, day); assert.deepEqual(Side.openSlots(a, day), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  Side.visitAtlas(a, day - 4); assert.equal(Side.openSlots(a, day - 4).length, 10);
  Side.visitAtlas(a, day + 28); assert.equal(Side.openSlots(a, day + 28).length, 28, 'every past sky is open in the next round');
});
test('solving again, or an archived sky, never gives a second fragment or takes one away', () => {
  const a = Side.repair(null).atlas, w = { flights: 3, centre: 0, angle: -90, power: .5 };
  assert.equal(Side.record(a.done, 'a9', w).first, true); assert.equal(Side.record(a.done, 'a9', w).first, false); assert.equal(Side.record(a.done, 'a2', w).first, true);
  assert.deepEqual(Side.fragmentsOf(a, 1), [false, true, false, false, false, false, false]); assert.deepEqual(Side.fragmentsOf(a, 0).filter(Boolean).length, 1);
  assert.deepEqual(Side.repair({ atlas: a }).atlas, a, 'and a reload keeps them');
});

// ---------- Starforge
test('every forge board is unsolved as found, solvable by moving parts, and both places are allowed', () => {
  for (const p of P.FORGE) {
    assert.equal(p.parts.length, p.answer.length);
    for (const list of [p.parts, p.answer]) list.forEach((q, i) => { assert.equal(Side.placeError(p, list, i, q), '', p.id + ' part ' + i); assert.deepEqual(Side.snap(q), { type: q.type, x: q.x, y: q.y, a: q.a }, p.id + ' stands on the grid'); });
    const L = Sim.prepare(Side.withParts(p, p.parts)); let row = 0;
    for (let pw = 0; pw <= 1; pw += .1) { row = 0; for (let a = -170; a <= -10; a += .5) { row = Sim.simulate(L, a, pw).status === 'won' ? row + 1 : 0; assert.ok(row < 2, p.id + ' can be won without moving a part'); } }
  }
  assert.deepEqual([1, 2, 3].map((t) => P.FORGE.filter((p) => p.tier === t).length), [4, 5, 3]);
});
test('a dropped part always ends in a free place inside the forge', () => {
  let seed = 5; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const p of P.FORGE) for (let n = 0; n < 40; n++) {
    const parts = p.parts.map((q) => ({ ...q })), i = Math.floor(r() * parts.length), q = Side.nearestFree(p, parts, i, { type: parts[i].type, a: r() * 400 - 200, x: r() * 900 - 270, y: r() * 1300 - 300 });
    assert.ok(q, p.id); parts[i] = q; assert.equal(Side.placeError(p, parts, i, q), '', p.id);
  }
});
test('parts cannot stand on the launch pad, a hoop, the beacon or another part', () => {
  const p = P.FORGE[3], at = (x, y) => Side.placeError(p, p.parts, 0, { type: 'anchor', x, y });
  assert.match(at(p.portal.x, p.portal.y), /beacon/); assert.match(at(p.hoops[0].x, p.hoops[0].y), /hoop/); assert.match(at(p.parts[1].x, p.parts[1].y), /Another part/); assert.match(at(180, 560), /Outside/);
});

// ---------- Living Sky
test('a kept flight is a few numbers that draw the same winning line after any number of reloads', () => {
  const all = LEVELS.map((l) => ({ id: 'c' + l.id, w: l.witness, L: l })).concat(P.OBSERVATORY.map((l) => ({ id: l.id, w: l.witness, L: l })), P.ATLAS.map((l) => ({ id: l.id, w: l.witness, L: l })), P.FORGE.map((l) => ({ id: l.id, w: l.witness, L: Side.withParts(l, l.answer), parts: l.answer })));
  for (const e of all) {
    const shot = { id: e.id, angle: e.w.angle, power: e.w.power, trail: 'rose', parts: e.parts }, first = Side.flightPath(Sim, e.L, shot.angle, shot.power);
    let kept = Side.repair({ sky: { shots: [shot] } }).sky.shots; for (let i = 0; i < 3; i++) kept = Side.repair(JSON.parse(JSON.stringify({ sky: { shots: kept } }))).sky.shots;
    assert.equal(kept.length, 1, e.id); assert.ok(JSON.stringify(kept[0]).length < 420, e.id + ' is small');
    const board = kept[0].parts ? Side.withParts(e.L.id ? P.FORGE.find((q) => q.id === e.id) : e.L, kept[0].parts) : e.L, again = Side.flightPath(Sim, board, kept[0].angle, kept[0].power);
    assert.equal(again.status, 'won', e.id); assert.deepEqual(Array.from(again), Array.from(first), e.id);
  }
});
test('a damaged sky is repaired without losing the good flights, and it never grows past its limit', () => {
  const good = { id: 'c3', angle: -80, power: .5, trail: 'comet' }, s = Side.repair({ sky: { shots: [good, { id: 'c99', angle: 1, power: 1 }, { id: 'c4', angle: 'x', power: 1 }, null, { id: 'zz', angle: 1, power: 1 }], put: [{ id: 'c:0', x: NaN, y: 2 }, { id: 'c:1', x: .4, y: .4, k: 1 }], known: ['c:1', 7, null] } }).sky;
  assert.deepEqual(s.shots.map((q) => q.id), ['c3']); assert.ok(s.put.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))); assert.deepEqual(s.known, ['c:1']);
  assert.equal(Side.repair({ sky: { shots: Array.from({ length: 60 }, (_, i) => ({ ...good, angle: -80 + i / 10 })) } }).sky.shots.length, Side.SHOT_CAP);
});
