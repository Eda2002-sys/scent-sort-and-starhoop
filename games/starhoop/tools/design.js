/* Level designer. Each draft in tools/drafts.js is a layout (planets, rocks,
   bumpers, wormholes, nebulae) plus an intended shot. The intended flight is
   simulated, hoops, dust and the beacon are placed on it at given times,
   and the result is baked into js/levels.js. Then every level is measured.
   Run: node tools/design.js            (bake + measure)
        node tools/design.js 12 13      (only print those levels) */
'use strict';
const fs = require('fs');
const path = require('path');
const Sim = require('../js/sim.js');
const { analyze } = require('./analyze.js');
const drafts = require('./drafts.js');

const DEG = 180 / Math.PI;

function flight(layout, shot) {
  const L = Sim.prepare(Object.assign({}, layout, {
    hoops: [], dust: [], portal: { x: -999, y: -999, r: 0 }
  }));
  const s = Sim.createShot(L, shot.a, shot.p);
  const pts = [{ t: 0, x: s.x, y: s.y, vx: s.vx, vy: s.vy }];
  while (s.status === 'flying' && s.t < 6) {
    Sim.step(L, s, null);
    pts.push({ t: s.t, x: s.x, y: s.y, vx: s.vx, vy: s.vy });
  }
  return { pts, end: s.status === 'flying' ? 'flying' : s.reason, endT: s.t };
}

const RECT = { x0: 34, x1: 326, y0: 92, y1: 600 };
function playable(f, cap) {
  // flight time while the comet is still inside the play rectangle, capped
  let last = 0;
  for (const p of f.pts) {
    if (p.t > cap) break;
    if (p.x < RECT.x0 || p.x > RECT.x1 || p.y < RECT.y0 || p.y > RECT.y1) { if (p.t > 0.15) break; else continue; }
    last = p.t;
  }
  return last;
}

/* Find the shot near the draft's hint whose flight stays on screen for the
   wanted time; ties go to the shot closest to the hint. */
function turning(f, T) {
  let sum = 0, prev = null;
  for (const p of f.pts) {
    if (p.t > T) break;
    const h = Math.atan2(p.vy, p.vx);
    if (prev != null) { let d = h - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; sum += Math.abs(d); }
    prev = h;
  }
  return sum * DEG;
}

function chooseShot(layout, hint, want, bend) {
  let best = null;
  for (let da = -35; da <= 35; da += 1) {
    for (let dp = -0.35; dp <= 0.3501; dp += 0.025) {
      const shot = { a: hint.a + da, p: Math.max(0, Math.min(1, +(hint.p + dp).toFixed(3))) };
      const f = flight(layout, shot);
      const play = playable(f, want);
      const turn = turning(f, Math.min(play, want));
      const score = Math.min(play, want) * 10 + Math.min(turn, bend) / 15 - Math.abs(da) * 0.01 - Math.abs(dp) * 0.5;
      if (!best || score > best.score) best = { shot, score, play };
    }
  }
  return best;
}

function at(pts, t) {
  let best = pts[0];
  for (const p of pts) { if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p; }
  return best;
}

function bake(d0) {
  let d = d0;
  const layout = {
    start: d.start || { x: 180, y: 585 },
    planets: d.planets || [], rocks: d.rocks || [], bumpers: d.bumpers || [],
    worms: d.worms || [], nebulae: d.nebulae || []
  };
  const want = d.portal.t;
  let shot = d.shot;
  let f = flight(layout, shot);
  const bend = d.bend != null ? d.bend : 70;
  if (!d.fixed && (playable(f, want) < want - 0.01 || turning(f, want) < bend * 0.8)) {
    const c = chooseShot(layout, d.shot, want, bend);
    shot = c.shot; f = flight(layout, shot);
  }
  const T = Math.min(want, playable(f, want));
  const scale = T / want; // squeeze the timings onto the playable part
  const problems = [];
  if (scale < 0.999) problems.push(`flight only ${T.toFixed(2)}s on screen of ${want}s wanted`);
  d = Object.assign({}, d, {
    hoops: (d.hoops || []).map(q => Object.assign({}, q, { t: q.t * scale })),
    dust: (d.dust || []).map(q => q.t != null ? Object.assign({}, q, { t: q.t * scale }) : q),
    portal: Object.assign({}, d.portal, d.portal.t ? { t: d.portal.t * scale } : {}),
    shot
  });
  const hoops = (d.hoops || []).map((h, i) => {
    const p = at(f.pts, h.t);
    if (p.t + 0.02 < h.t) problems.push(`hoop ${i + 1} at t=${h.t} but flight ended at ${f.endT.toFixed(2)} (${f.end})`);
    const heading = Math.atan2(p.vy, p.vx) * DEG;
    const a = heading + 90 + (h.tilt || 0);
    const c = Math.cos(a / DEG), s = Math.sin(a / DEG);
    const out = { x: +(p.x + c * (h.shift || 0)).toFixed(1), y: +(p.y + s * (h.shift || 0)).toFixed(1), a: +a.toFixed(1), w: h.w || 90 };
    if (h.dir) {
      const side = p.vx * (-s) + p.vy * c;
      out.dir = side > 0 ? 1 : -1;
    }
    if (h.order) out.order = h.order;
    clearObstacles(out, layout);
    if (out.x < 20 || out.x > 340 || out.y < 70 || out.y > 610) problems.push(`hoop ${i + 1} off screen (${out.x},${out.y})`);
    return out;
  });
  for (let i = 0; i < hoops.length; i++) for (let j = i + 1; j < hoops.length; j++) {
    const dd = Math.hypot(hoops[i].x - hoops[j].x, hoops[i].y - hoops[j].y);
    if (dd < (hoops[i].w + hoops[j].w) / 2 * 0.75) problems.push(`hoops ${i + 1} and ${j + 1} overlap`);
  }
  const pp = d.portal.x != null ? d.portal : at(f.pts, d.portal.t);
  if (d.portal.t && pp.t + 0.02 < d.portal.t) problems.push(`portal at t=${d.portal.t} but flight ended at ${f.endT.toFixed(2)} (${f.end})`);
  const portal = { x: +pp.x.toFixed(1), y: +pp.y.toFixed(1), r: d.portal.r || 28 };
  if (portal.x < 30 || portal.x > 330 || portal.y < 88 || portal.y > 610) problems.push(`portal off screen (${portal.x},${portal.y})`);
  const dust = (d.dust || []).map(q => {
    if (q.x != null) return { x: q.x, y: q.y };
    const p = at(f.pts, q.t);
    return { x: +(p.x + (q.dx || 0)).toFixed(1), y: +(p.y + (q.dy || 0)).toFixed(1) };
  });
  const level = Object.assign({ id: d.id, name: d.name }, d.hard ? { hard: d.hard } : {}, d.tip ? { tip: d.tip } : {}, d.guide ? { guide: d.guide } : {},
    { start: layout.start, portal, hoops }, strip(layout), dust.length ? { dust } : {},
    { witness: { angle: d.shot.a, power: d.shot.p } }, d.aim ? { aim: d.aim } : {});
  return { level, problems, flightEnd: f.end, endT: f.endT };
}

/* Slide a hoop along its own gate line (the flight still passes inside it)
   until its ring and posts clear planets, rocks and bars. */
function clearObstacles(hp, layout) {
  const obs = [];
  layout.planets.forEach(p => obs.push({ x: p.x, y: p.y, r: (p.kind === 'hole' ? 22 : p.r + 8) }));
  layout.rocks.forEach(p => obs.push({ x: p.x, y: p.y, r: p.r + 6 }));
  layout.worms.forEach(w => { obs.push({ x: w.ax, y: w.ay, r: w.r + 8 }); obs.push({ x: w.bx, y: w.by, r: w.r + 8 }); });
  layout.bumpers.forEach(b => { if (b.len) { const c = Math.cos(b.a / DEG), s = Math.sin(b.a / DEG); for (let k = -2; k <= 2; k++) obs.push({ x: b.x + c * k * b.len / 4, y: b.y + s * k * b.len / 4, r: 10 }); } else obs.push({ x: b.x, y: b.y, r: b.r + 6 }); });
  const c = Math.cos(hp.a / DEG), s = Math.sin(hp.a / DEG);
  const bad = (x, y) => {
    let worst = 0;
    for (let k = -1; k <= 1; k += 0.25) {
      const px = x + c * hp.w / 2 * k, py = y + s * hp.w / 2 * k;
      for (const o of obs) { const d = Math.hypot(px - o.x, py - o.y); if (d < o.r) worst = Math.max(worst, o.r - d); }
    }
    return worst;
  };
  if (!bad(hp.x, hp.y)) return;
  const lim = hp.w / 2 - 14;
  let best = { off: 0, b: bad(hp.x, hp.y) };
  for (let off = -lim; off <= lim; off += 2) {
    const b = bad(hp.x + c * off, hp.y + s * off);
    if (b < best.b || (b === best.b && Math.abs(off) < Math.abs(best.off))) best = { off, b };
  }
  hp.x = +(hp.x + c * best.off).toFixed(1); hp.y = +(hp.y + s * best.off).toFixed(1);
}

function strip(layout) {
  const o = {};
  for (const k of ['planets', 'rocks', 'bumpers', 'worms', 'nebulae']) if (layout[k].length) o[k] = layout[k];
  return o;
}

/* The planned curve: widest winning aim window, in degrees.
   Falls from 9 deg at level 1 to about 2 at level 49; Hard levels sit at 55%,
   Super Hard at 45%, the level after a Hard gets 25% more room (relief). */
function target(id, hard, prevHard) {
  let t = 9 * Math.pow(2 / 9, (id - 1) / 48);
  if (hard === 'hard') t *= 0.55;
  if (hard === 'super') t *= 0.45;
  if (prevHard) t *= 1.25;
  return +t.toFixed(2);
}

function tune(level, want) {
  let m = analyze(level, { powers: 24 });
  // tilting can make a gate easier as well as harder, so keep the state
  // that came closest to the target, not simply the last one tried
  const snap = () => ({ hoops: level.hoops.map(h => ({ w: h.w, a: h.a, tilt: h.tilt })), r: level.portal.r, m });
  const score = mm => mm.window > 0 ? Math.abs(Math.log(mm.window / want)) : 99;
  let best = snap();
  for (let k = 0; k < 16; k++) {
    const ratio = m.window / want;
    if (ratio > 0.85 && ratio < 1.25) break;
    const grow = ratio <= 0.85 ? 1.1 : 0.92;
    let changed = false, widthChanged = false;
    level.hoops.forEach(h => { const w = Math.max(48, Math.min(140, Math.round(h.w * grow))); if (w !== h.w) { h.w = w; changed = true; widthChanged = true; } });
    // second lever when hoops are already at their narrowest: tilt them
    // (a tilted gate is narrower as the comet sees it), alternating sides
    if (!widthChanged && grow < 1) {
      level.hoops.forEach((h, i) => {
        const t = h.tilt || 0;
        if (Math.abs(t) < 40) { const nt = (i % 2 ? -1 : 1) * (Math.abs(t) + 10); h.a = +(h.a - t + nt).toFixed(1); h.tilt = nt; changed = true; }
      });
    }
    const r = Math.max(20, Math.min(42, Math.round(level.portal.r * (grow > 1 ? 1.06 : 0.96))));
    if (r !== level.portal.r) { level.portal.r = r; changed = true; }
    if (!changed) break;
    m = analyze(level, { powers: 24 });
    if (m.witness && score(m) < score(best.m)) best = snap();
  }
  level.hoops.forEach((h, i) => Object.assign(h, best.hoops[i]));
  level.portal.r = best.r;
  // fine pass: the coarse steps can jump from too easy straight to
  // unwinnable, so try small width cuts and 2 degree tilts from the best state
  // judge on the full grid the solver uses: the coarse grid can miss winning powers
  best.m = analyze(level);
  if (best.m.window > want * 1.25) {
    const base = snap();
    for (const dw of [0, 2, 4, 6]) for (const dt of [0, 2, 4, 6]) {
      if (!dw && !dt) continue;
      level.hoops.forEach((h, i) => {
        const b = base.hoops[i], sgn = Math.sign(b.tilt || (i % 2 ? -1 : 1));
        h.w = Math.max(48, b.w - dw); h.a = +(b.a + sgn * dt).toFixed(1); h.tilt = (b.tilt || 0) + sgn * dt;
      });
      level.portal.r = base.r;
      const mm = analyze(level);
      if (mm.witness && mm.window >= 1 && score(mm) < score(best.m)) best = snap(), best.m = mm;
    }
    level.hoops.forEach((h, i) => Object.assign(h, best.hoops[i]));
    level.portal.r = best.r;
  }
  return best.m;
}

function main() {
  const only = process.argv.slice(2).map(Number).filter(Boolean);
  const out = [];
  let bad = 0;
  for (const d of drafts) {
    const b = bake(d);
    out.push(b.level);
    if (only.length && !only.includes(d.id)) continue;
    const prevHard = !!(drafts[drafts.indexOf(d) - 1] || {}).hard;
    // ease: a correction from the simulated players (tools/player.js): above 1 when people
    // find the shot harder than its aim window says, below 1 when a Hard level plays easy
    b.level.target = +(target(d.id, d.hard, prevHard) * (d.ease || 1)).toFixed(2);
    if (!process.env.NOTUNE) {
      const tm = tune(b.level, b.level.target);
      // keep a witness that still wins after tuning (the gallery draws it)
      if (tm.witness) b.level.witness = tm.witness;
    }
    const w = b.level.witness;
    const r = Sim.simulate(b.level, w.angle, w.power);
    const m = analyze(b.level);
    const flag = (r.status !== 'won' || b.problems.length) ? '  <-- ' + (r.status !== 'won' ? `intended shot ${r.status} (${r.reason}, ${r.lit}/${r.of})` : '') + ' ' + b.problems.join('; ') : '';
    if (flag) bad++;
    const fl = flight({ start: b.level.start, planets: b.level.planets || [], rocks: b.level.rocks || [], bumpers: b.level.bumpers || [], worms: b.level.worms || [], nebulae: b.level.nebulae || [] }, { a: w.angle, p: w.power });
    const tgt = b.level.target, ok = m.window >= tgt * 0.8 && m.window <= tgt * 1.3;
    process.stdout.write(ok ? '  ' : '* ');
    console.log(`${String(d.id).padStart(2)} ${(d.hard || '').padEnd(5)} ${d.name.padEnd(18)} share ${(m.winShare * 100).toFixed(2).padStart(6)}%  window ${m.window.toFixed(2).padStart(5)}/${tgt.toFixed(2).padStart(4)}deg  w ${b.level.hoops.map(x=>x.w).join(',')}  bands ${String(m.powerBands).padStart(2)}  turn ${turning(fl, 3).toFixed(0).padStart(4)}${flag}`);
  }
  const header = '/* Starhoop levels. Generated by tools/design.js from tools/drafts.js: edit the drafts, not this file. */\n';
  const body = `(function (root) {\n  const LEVELS = ${JSON.stringify(out)};\n  if (typeof module === 'object' && module.exports) module.exports = LEVELS;\n  else { root.SH = root.SH || {}; root.SH.LEVELS = LEVELS; }\n})(typeof self !== 'undefined' ? self : this);\n`;
  // with level numbers the other levels are not tuned, so writing would replace them with
  // untuned copies: print only (a full run writes)
  if (only.length) { console.log('\nprint only: run without level numbers to write js/levels.js'); return; }
  fs.writeFileSync(path.join(__dirname, '..', 'js', 'levels.js'), header + body);
  console.log(`\n${out.length} levels written, ${bad} flagged`);
}

if (require.main === module) main();
module.exports = { bake, flight, tune, target };
