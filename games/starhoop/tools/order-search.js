/* Random layout search for a numbered-hoops level where the numbers matter: a planet, two
   numbered hoops and a beacon placed at random (seeded). Keeps layouts whose aim window is at
   least MINW degrees and where the numbers remove at least BITE of the free wins.
   Run: node tools/order-search.js <seed> <seconds> [minw] [bite] */
'use strict';
const { analyze } = require('./analyze.js');
const [seed0, secs, MINW, BITE] = [+process.argv[2], +process.argv[3], +(process.argv[4] || 3), +(process.argv[5] || 0.3)];
let s = seed0 >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const R = (a, b) => +(a + r() * (b - a)).toFixed(1);
const coarse = { aStep: 0.5, powers: 16 };
const t0 = Date.now(); let n = 0, best = null;
while ((Date.now() - t0) / 1000 < secs) {
  n++;
  const L = { id: 27, start: { x: 180, y: 585 }, portal: { x: R(50, 310), y: R(90, 560), r: 30 },
    hoops: [{ x: R(50, 310), y: R(150, 480), a: R(-60, 60), w: 90, order: 1 }, { x: R(50, 310), y: R(150, 480), a: R(-60, 60), w: 90, order: 2 }],
    planets: r() < 0.6 ? [{ x: R(80, 280), y: R(180, 420), r: 24, m: R(2, 6), look: 26 }] : [], dust: [] };
  if (r() < 0.7) L.bumpers = [{ x: R(60, 300), y: R(90, 200), a: R(-25, 25), len: 130 }];
  if (Math.hypot(L.hoops[0].x - L.hoops[1].x, L.hoops[0].y - L.hoops[1].y) < 110) continue;
  const a = analyze(L, coarse); if (a.window < MINW) continue;
  const f = JSON.parse(JSON.stringify(L)); f.hoops.forEach((h) => delete h.order);
  const b = analyze(f, coarse); const bite = 1 - a.winShare / b.winShare;
  if (bite < BITE) continue;
  const fit = bite + a.window / 10;
  if (!best || fit > best.fit) { best = { fit, window: a.window, bite, L }; console.log(JSON.stringify(best)); }
}
console.error('tried', n);
