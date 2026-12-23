/* Does each intro level need its new element? (Cut the Rope's rule: a level that
   teaches a principle should not be passable without it.) For every level that
   introduces an element, remove or neutralise that element and re-solve. */
const LEVELS = require('../js/levels.js');
const { analyze } = require('./analyze.js');
const strip = {
  planet: (L) => ({ planets: L.planets.filter((p) => p.kind) }),
  repel: (L) => ({ planets: L.planets.filter((p) => p.kind !== 'repel') }),
  rock: (L) => ({ rocks: [] }),
  dir: (L) => ({ hoops: L.hoops.map((h) => Object.assign({}, h, { dir: 0 })) }),
  worm: (L) => ({ worms: [] }),
  bar: (L) => ({ bumpers: [] }),
  order: (L) => ({ hoops: L.hoops.map((h) => Object.assign({}, h, { order: 0 })) }),
  nebula: (L) => ({ nebulae: [] }),
  hole: (L) => ({ planets: L.planets.filter((p) => p.kind !== 'hole') })
};
const intro = { 2: 'planet', 6: 'repel', 8: 'rock', 12: 'dir', 16: 'worm', 22: 'bar', 27: 'order', 32: 'nebula', 38: 'hole' };
const rows = [];
for (const [id, el] of Object.entries(intro)) {
  const L = LEVELS[id - 1];
  const a = analyze(L), b = analyze(Object.assign({}, L, strip[el](L)));
  rows.push({ id: +id, el, withPct: +(a.winShare * 100).toFixed(2), withWin: a.window, withoutPct: +(b.winShare * 100).toFixed(2), withoutWin: b.window });
}
if (require.main === module) {
  console.log('level  element  win% with  window with  win% without  window without');
  rows.forEach((r) => console.log(String(r.id).padEnd(7) + r.el.padEnd(9) + String(r.withPct).padEnd(11) + String(r.withWin).padEnd(13) + String(r.withoutPct).padEnd(14) + r.withoutWin));
}
module.exports = { rows };

// For each element: every level that has it, and whether it changes the result there.
function matters(L, el) {
  const a = analyze(L), b = analyze(Object.assign({}, L, strip[el](L)));
  const rel = Math.abs(a.winShare - b.winShare) / Math.max(a.winShare, b.winShare, 1e-9);
  return { a: a.winShare, b: b.winShare, rel, need: b.winShare < a.winShare * 0.5, hurt: b.winShare > a.winShare * 1.5 };
}
const has = {
  planet: (L) => L.planets.some((p) => !p.kind), repel: (L) => L.planets.some((p) => p.kind === 'repel'), rock: (L) => L.rocks.length > 0,
  dir: (L) => L.hoops.some((h) => h.dir), worm: (L) => L.worms.length > 0, bar: (L) => L.bumpers.length > 0,
  order: (L) => L.hoops.some((h) => h.order), nebula: (L) => L.nebulae.length > 0, hole: (L) => L.planets.some((p) => p.kind === 'hole')
};
if (require.main === module && process.argv[2] === 'all') {
  for (const el of Object.keys(strip)) {
    const out = [];
    LEVELS.forEach((L0) => { const L = Object.assign({ planets: [], rocks: [], hoops: [], worms: [], bumpers: [], nebulae: [] }, L0); if (!has[el](L)) return; const m = matters(L, el); out.push(L.id + (m.need ? '!' : m.hurt ? '~' : (m.rel > 0.3 ? '*' : ''))); });
    console.log(el.padEnd(7), out.join(' '));
  }
  console.log("! = needed (win share halves without it), * = changes it by over 30%, ~ = the level is easier without it");
}
