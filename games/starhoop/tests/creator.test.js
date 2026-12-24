'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js'), C = require('../js/skycode.js'), SKIES = require('../js/skies.js');
const { tolerance } = require('../tools/pull-tolerance.js');
let seed = 9; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647, int = (n) => Math.floor(r() * n);
const full = () => { let b = C.blank(); for (const k of ['hoop', 'hoop', 'hoop', 'gate', 'gate', 'bar', 'bar', 'cloud', 'cloud', 'rock', 'anchor']) { const q = C.add(b, k); assert.ok(q, k); b = q.board; } return b; };
// a code with these bytes and correct check bytes: what a careful attacker would send
const forged = (bytes) => 'SH1.' + C.to64(bytes.concat(C.check(bytes)));
const bytesOf = (code) => C.from64(code.slice(4)).slice(0, -2);

test('five example skies: valid, solvable, forgiving, and different', () => {
  assert.equal(SKIES.length, 5); assert.equal(new Set(SKIES).size, 5);
  for (const code of SKIES) { const q = C.open(code); assert.equal(q.ok, true); const t = tolerance(C.toLevel(q.board), { aStep: .5 }); assert.ok(Math.max(...t.windows) >= 4 && t.bands >= 2, q.board.title + ' ' + t.windows); assert.ok(q.board.title); }
  const used = new Set(SKIES.flatMap((c) => C.open(c).board.parts.map((p) => p.k))); assert.deepEqual([...used].sort(), [...C.KINDS].sort(), 'together they show every piece');
});
test('a sky comes back from its code exactly, and the same sky always has the same code', () => {
  for (const code of SKIES) { const a = C.open(code), b = C.seal(a.board, a.aim); assert.equal(b.code, code); assert.deepEqual(C.decode(code).board, a.board); }
  const b = full(); b.title = 'Gümüş Köprü 9'; const code = C.encode(b, { angle: -123.45678, power: .333 }), d = C.decode(code);
  assert.deepEqual(d.board, C.strict(b)); assert.ok(Math.abs(d.aim.angle + 123.4568) < 1e-9); assert.ok(code.length <= C.MAX_CODE);
});
test('the largest possible sky with the longest name still fits in a code', () => {
  const b = full(); b.title = '界'.repeat(40); const code = C.encode(b, { angle: -90, power: .5 }); assert.equal([...C.decode(code).board.title].length, C.TITLE); assert.ok(code.length <= C.MAX_CODE, code.length);
  b.title = '𠀀'.repeat(40); assert.ok(C.encode(b, { angle: -90, power: .5 }).length <= C.MAX_CODE, 'four byte letters too');
});
test('names keep letters of any alphabet and drop everything that is not a letter', () => {
  assert.equal(C.cleanTitle('  Şirin   Göl! '), 'Şirin Göl!'); assert.equal(C.cleanTitle('<script>alert("x")</script>'), 'scriptalertxscript');
  assert.equal(C.cleanTitle('a\u202Eb\u200Bc\u0000d\ne'), 'abcd e'); assert.equal(C.cleanTitle('http://evil.example/?a=b&c'), 'httpevilexample?abc'); assert.equal(C.cleanTitle('e\u0301'.normalize('NFD')), 'é');
  assert.equal(C.cleanTitle('Z\u0351\u036f\u0359algo'), 'Zalgo'); assert.equal(C.cleanTitle(null), ''); assert.equal([...C.cleanTitle('x'.repeat(1e6))].length, 24);
});
test('a sky is kept only with a flight that wins, and not with a hair wide one', () => {
  const q = C.open(SKIES[0]); assert.equal(C.seal(q.board, { angle: 20, power: 1 }).why, 'none'); assert.equal(C.seal(q.board, { angle: NaN, power: 1 }).ok, false); assert.equal(C.seal(q.board, null).ok, false);
  const L = Sim.prepare(C.toLevel(q.board)), win = (a) => Sim.simulate(L, a, q.aim.power).status === 'won'; let a = q.aim.angle, step = 8; while (step > 1e-6) { if (win(a + step)) a += step; else step /= 2; }
  assert.equal(C.seal(q.board, { angle: a - 2e-4, power: q.aim.power }).why, 'lucky');
});
test('a code whose proof does not work is refused, even with correct check bytes', () => {
  const q = C.open(SKIES[1]), code = C.encode(q.board, { angle: 30, power: .9 }); assert.equal(C.open(code).ok, false); assert.match(C.open(code).say, /solution/);
});
test('forged codes: every byte replaced by every value gives a legal sky or a refusal, never an accident', () => {
  for (const code of SKIES.slice(3)) { const src = bytesOf(code); let legal = 0;
    for (let i = 0; i < src.length; i++) for (let v = 0; v < 256; v++) { const o = src.slice(); o[i] = v; const q = C.open(forged(o));
      if (!q.ok) { assert.equal(typeof q.say, 'string'); continue; } legal++; assert.deepEqual(C.strict(q.board), q.board); assert.equal(C.proves(q.board, q.aim), 'steady'); assert.equal(C.encode(q.board, q.aim), q.code); }
    assert.ok(legal > 1); }
});
test('damaged, cut, padded, random and hostile text is refused quietly', () => {
  const c = SKIES[2];
  for (let i = 4; i < c.length; i++) assert.equal(C.open(c.slice(0, i)).ok, false, 'cut at ' + i);
  for (let n = 0; n < 4000; n++) { const i = 4 + int(c.length - 4), t = c.slice(0, i) + 'ABCxyz019_-'[int(11)] + c.slice(i + 1); const q = C.open(t); if (t !== c) assert.equal(q.ok, false); }
  for (let n = 0; n < 4000; n++) assert.equal(C.open(forged(Array.from({ length: 20 + int(120) }, () => int(256)))).ok, false);
  for (const t of [null, undefined, 7, {}, [], '', 'x'.repeat(1e7), 'SH1.' + 'A'.repeat(1e6), 'SH1.__proto__', c + 'A', 'SH01.' + c.slice(4), 'SH2.' + c.slice(4), '{"hoops":[]}']) assert.equal(C.open(t).ok, false);
  const src = bytesOf(c); assert.equal(C.open(forged(src.concat(0))).ok, false, 'no hidden bytes after the name');
});
test('objects that did not come from the editor are refused field by field', () => {
  const good = () => C.copy(C.open(SKIES[1]).board), no = (f) => { const b = good(); f(b); assert.throws(() => C.strict(b)); };
  for (const v of [NaN, Infinity, -12, 1e9, 181, '180', null, undefined, {}]) { no((b) => { b.start.x = v; }); no((b) => { b.beacon.y = v; }); no((b) => { b.hoops[0].x = v; }); no((b) => { b.parts[0].y = v; }); no((b) => { b.hoops[0].a = v; }); no((b) => { b.hoops[0].s = v; }); }
  no((b) => { b.hoops = []; }); no((b) => { b.hoops = Array(5).fill(b.hoops[0]); }); no((b) => { b.parts = Array(9).fill(b.parts[0]); }); no((b) => { b.parts[0].k = 'planet'; }); no((b) => { b.parts[0].k = 'constructor'; });
  no((b) => { b.parts[0].x = b.beacon.x; b.parts[0].y = b.beacon.y; }); no((b) => { b.hoops = { length: 1 }; }); assert.throws(() => C.strict(null)); assert.throws(() => C.strict([]));
  const b = good(); b.gravity = 99; b.parts[0].m = 1e9; b.hoops[0].w = 5000; const s = C.strict(b); assert.ok(!('gravity' in s) && !('m' in s.parts[0]) && !('w' in s.hoops[0]), 'unknown fields do not come along');
});
test('a dragged or added piece always ends where the rules allow it', () => {
  let moves = 0;
  for (let n = 0; n < 60; n++) { let b = C.blank(); for (let i = 0; i < 9; i++) { const q = C.add(b, ['hoop', ...C.KINDS][int(7)]); if (q) b = q.board; }
    for (let i = 0; i < 12; i++) { const all = C.pieces(b), q = all[int(all.length)], m = C.moveTo(b, q.ref, r() * 800 - 200, r() * 1200 - 250); if (m) { b = m; moves++; } const t = 'a' in q.o && C.turn(b, q.ref, r() < .5 ? 1 : -1); if (t) b = t; }
    assert.deepEqual(C.strict(b), Object.assign(C.copy(b), { title: '' })); }
  assert.ok(moves > 500);
});
test('counts stop at their limits and the last hoop stays', () => {
  let b = C.blank(); assert.equal(C.remove(b, ['hoop', 0]), null); assert.equal(C.remove(b, ['start']), null);
  for (let i = 0; i < 20; i++) { const q = C.add(b, 'rock'); if (q) b = q.board; } assert.equal(b.parts.length, C.PIECES.rock.max); assert.equal(C.add(b, 'planet'), null);
});
test('what the device keeps is checked again when it is read, and stays apart from the campaign save', () => {
  assert.deepEqual(C.repair('x'), C.repair(null));
  const s = C.repair({ seen: true, mine: [{ code: SKIES[0], best: 2, n: 3 }, { code: SKIES[0], best: 9 }, { code: SKIES[1] + 'A' }, null, { code: 7 }], got: Array.from({ length: 90 }, () => ({ code: SKIES[2], best: 'x', n: Infinity })), done: { e1: 2, e9: -4, __proto__: 5, x: 3 }, draft: { hoops: 4 } });
  assert.deepEqual(s.mine, [{ code: SKIES[0], best: 2, n: 3 }]); assert.deepEqual(s.got, [{ code: SKIES[2], best: 0, n: 0 }]); assert.deepEqual(s.done, { e1: 2 }); assert.equal(s.draft, null);
  assert.deepEqual(C.repair(JSON.parse(JSON.stringify(s))), s); assert.ok(C.KEY !== 'starhoop.v1');
});
test('a sky flies the same on a browser whose sine is a hair different', () => {
  const sin = Math.sin, cos = Math.cos;
  try { for (const u of [-4, 4]) { Math.sin = (x) => sin(x) * (1 + u * Number.EPSILON); Math.cos = (x) => cos(x) * (1 - u * Number.EPSILON); for (const c of SKIES) assert.equal(C.open(c).ok, true); } } finally { Math.sin = sin; Math.cos = cos; }
});
