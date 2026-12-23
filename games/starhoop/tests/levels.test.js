'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const LEVELS = require('../js/levels.js');
const measured = require('../docs/difficulty.json');

test('there are 50 levels with ids 1 to 50', () => {
  assert.strictEqual(LEVELS.length, 50);
  LEVELS.forEach((L, i) => assert.strictEqual(L.id, i + 1));
});

test('every level is won by its solver witness, and by aims next to it (not a lucky pixel)', () => {
  for (const r of measured) {
    const L = LEVELS[r.id - 1];
    const w = r.witness;
    assert.ok(w, 'level ' + r.id + ' has a witness');
    for (const da of [-0.25, 0, 0.25]) {
      const res = Sim.simulate(L, w.angle + da, w.power);
      assert.strictEqual(res.status, 'won', `level ${r.id} at ${(w.angle + da).toFixed(2)} deg, power ${w.power}`);
    }
  }
});

test('the measurement file matches the levels (no stale numbers)', () => {
  assert.strictEqual(measured.length, LEVELS.length);
  measured.forEach((r) => assert.strictEqual(r.name, LEVELS[r.id - 1].name));
});

test('every aim window is at least 0.75 degrees (fair on a phone)', () => {
  for (const r of measured) assert.ok(r.window >= 0.75, `level ${r.id} window ${r.window}`);
});

test('the first session is gentle: levels 1 to 5 give at least 5 degrees', () => {
  for (const r of measured.slice(0, 5)) assert.ok(r.window >= 5, `level ${r.id} window ${r.window}`);
});

test('every Hard level is harder than the level before it', () => {
  for (const r of measured) {
    if (!r.hard || r.id === 1) continue;
    const prev = measured[r.id - 2];
    assert.ok(r.window < prev.window, `level ${r.id} (${r.window}) vs ${prev.id} (${prev.window})`);
  }
});

test('the curve rises: each block of ten is harder on average than the one before', () => {
  const avg = (a) => a.reduce((s, r) => s + r.window, 0) / a.length;
  const blocks = [0, 1, 2, 3, 4].map((b) => avg(measured.slice(b * 10, b * 10 + 10)));
  for (let b = 1; b < blocks.length; b++) assert.ok(blocks[b] < blocks[b - 1], 'block ' + (b + 1) + ': ' + blocks.map(x => x.toFixed(2)).join(' > '));
});

test('level 50 is the hardest level', () => {
  const min = Math.min(...measured.map(r => r.window));
  assert.strictEqual(measured[49].window, min);
});

test('every element is introduced with a one line tip the first time it appears', () => {
  const firsts = {};
  for (const L of LEVELS) {
    const kinds = [];
    if ((L.planets || []).some(p => !p.kind)) kinds.push('planet');
    if ((L.planets || []).some(p => p.kind === 'repel')) kinds.push('repel');
    if ((L.planets || []).some(p => p.kind === 'hole')) kinds.push('hole');
    if ((L.rocks || []).length) kinds.push('rock');
    if ((L.bumpers || []).length) kinds.push('bar');
    if ((L.worms || []).length) kinds.push('worm');
    if ((L.nebulae || []).length) kinds.push('nebula');
    if (L.hoops.some(h => h.dir)) kinds.push('dir');
    if (L.hoops.some(h => h.order)) kinds.push('order');
    for (const k of kinds) if (!firsts[k]) { firsts[k] = L.id; assert.ok(L.tip, `level ${L.id} introduces ${k} without a tip`); }
  }
  assert.strictEqual(Object.keys(firsts).length, 9);
});

test('every winning shot survives last-bit differences in Math.sin and Math.cos', () => {
  const { report } = require('../tools/robust.js');
  report.forEach((r) => assert.ok(r.ok, 'level ' + r.id + ': ' + r.bad.join(', ')));
  report.forEach((r) => assert.ok(r.drift < 1e-6, 'level ' + r.id + ' drifts ' + r.drift + ' px'));
});

test('the arrow and order intro levels show their rule firing', () => {
  // Level 12: a real share of all aims cross the arrow hoop the wrong way (it was 0.17%)
  const L12 = Sim.prepare(LEVELS[11]); let n = 0, wrong = 0;
  for (let pi = 0; pi < 12; pi++) for (let a = -180; a <= 0; a += 2) {
    n++; if (Sim.simulate(L12, a, pi / 11, { events: true }).events.some((e) => e.type === 'wrongway')) wrong++;
  }
  assert.ok(wrong / n > 0.03, 'Level 12 shows "wrong way" on ' + (wrong / n * 100).toFixed(2) + '% of aims');
  // Level 27: the winning flight itself meets hoop 2 before hoop 1
  const L27 = LEVELS[26]; const r = Sim.simulate(L27, L27.witness.angle, L27.witness.power, { events: true });
  assert.strictEqual(r.status, 'won');
  assert.ok(r.events.some((e) => e.type === 'order'), 'the Level 27 winning flight should show "out of order" once');
});


// D66: the ramp as simulated players meet it (tools/ramp.js): Hard is harder, the level after a
// Hard level is a rest, no walls, each block of ten is harder than the last, Levels 1 to 10 each
// bring something new. Deterministic (seeded players), so a level change that breaks it fails here.
test('the ramp holds for simulated players (tools/ramp.js rules)', () => {
  const { measure, check } = require('../tools/ramp.js');
  const res = check(LEVELS, measure(LEVELS, 150));
  assert.deepStrictEqual(res.fails, []);
});

test('the one-way intro level needs its arrow: without it, more aims would win', () => {
  // Level 12 is symmetric: the comet can go round either side of the planet. The arrow lets
  // only one side count, so it decides the route (it removed no winning aim before 13 Dec).
  const share = (L) => { const P = Sim.prepare(L); let w = 0, n = 0; for (let ti = 0; ti < 16; ti++) for (let a = -180; a <= 0; a += 0.5) { n++; if (Sim.simulate(P, a, (ti / 15) ** 2).status === 'won') w++; } return w / n; };
  const withArrow = share(LEVELS[11]);
  const free = JSON.parse(JSON.stringify(LEVELS[11])); free.hoops.forEach((h) => delete h.dir);
  assert.ok(withArrow > 0 && withArrow < share(free) * 0.7, 'the arrow removes at least 30% of the free wins');
});

test('the shot the game teaches (hint dots, pull advice) wins on every level', () => {
  for (const L of LEVELS) {
    const w = L.witness;
    assert.strictEqual(Sim.simulate(L, w.angle, w.power).status, 'won', 'level ' + L.id + ' hint shot');
  }
});

// ---- learning-curve guards, added after a real first-time playtest (14 Dec): the old
// level 6 had a 9 degree window, but only at half power, and its tip said "pull harder".
const { tolerance } = require('../tools/pull-tolerance.js');
const Diagnose = require('../js/diagnose.js');

test('levels 1 to 14 forgive the pull: ordinary ones win at 3 or more pull strengths, tip levels at 4 or more', () => {
  for (const L of LEVELS.filter((l) => l.id <= 14 && !l.hard)) {
    const t = tolerance(L);
    assert.ok(t.bands >= (L.tip ? 4 : 3), 'level ' + L.id + ' wins at only ' + t.bands + ' pull strengths: ' + t.windows.join(' '));
  }
});

test('every level that teaches with a tip forgives the pull (4 or more strengths)', () => {
  for (const L of LEVELS.filter((l) => l.tip)) {
    const t = tolerance(L);
    assert.ok(t.bands >= 4, 'level ' + L.id + ' (tip) wins at only ' + t.bands + ' pull strengths');
  }
});

test('a tip never contradicts the physics: "pull further / harder" means strong pulls win', () => {
  for (const L of LEVELS.filter((l) => l.tip && /pull (further|harder)|stronger pull/i.test(l.tip))) {
    assert.ok(tolerance(L).strongWins, 'level ' + L.id + ' tells the player to pull harder, but strong pulls do not win');
  }
});

test('no early spike: an ordinary level up to 14 keeps at least half the pull tolerance of the two before it', () => {
  const ord = LEVELS.filter((l) => l.id <= 14 && !l.hard);
  const bands = ord.map((l) => tolerance(l).bands);
  for (let i = 2; i < ord.length; i++) {
    const before = (bands[i - 1] + bands[i - 2]) / 2;
    assert.ok(bands[i] >= before / 2 - 0.01, 'level ' + ord[i].id + ': ' + bands[i] + ' strengths against ' + before + ' before it');
  }
});

test('miss advice is never misleading: following it does strictly better from the same shot', () => {
  // a fixed spread of misses over levels 1 to 15, the stretch where the advice is read most
  let given = 0;
  for (const L of LEVELS.filter((l) => l.id <= 15)) {
    const P = Sim.prepare(L);
    for (let a = -150; a <= -30; a += 7.5) for (const p of [0.05, 0.3, 0.6, 0.95]) {
      if (Sim.simulate(P, a, p).status === 'won') continue;
      const d = Diagnose.diagnose(P, a, p); if (!d) continue;
      given++;
      const base = Diagnose.score(P, a, p);
      const tries = d.kind === 'stronger' ? Diagnose.POWER_STEPS.map((s) => [a, p + s]) : d.kind === 'softer' ? Diagnose.POWER_STEPS.map((s) => [a, p - s])
        : Diagnose.ANGLE_STEPS.map((s) => [d.kind === 'left' ? a - s : a + s, p]);
      const best = Math.max(...tries.filter(([, q]) => q >= -1e-4 && q <= 1 + 1e-4).map(([x, q]) => Diagnose.score(P, x, q)));
      assert.ok(best > base, 'level ' + L.id + ' shot ' + a + '/' + p + ': "' + d.text + '" does not help');
    }
  }
  assert.ok(given > 50, 'advice was given only ' + given + ' times');
});

test('aiming is taught before it is needed: the first level a straight pull cannot win has a tip', () => {
  // a second real playtest (14 Dec): levels 1 to 3 all fell to the same straight pull, then
  // level 4 asked for a curved swing with no word about aiming
  const straightWins = (L) => { const P = Sim.prepare(L); for (const p of [0, 0.3, 0.6, 1]) for (let d = -1.5; d <= 1.5; d += 0.5) if (Sim.simulate(P, -90 + d, p).status === 'won') return true; return false; };
  const first = LEVELS.find((L) => !straightWins(L));
  assert.ok(first && first.tip, 'level ' + (first && first.id) + ' is the first that needs aiming, but has no tip');
  assert.ok(first.id <= 3, 'aiming is first needed only on level ' + first.id);
});
