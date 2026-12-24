/* Starhoop physics. Pure and deterministic: the same code runs in the game,
   the solver and the tests. World units: 360 wide, 640 tall, y down. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Sim = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 360, H = 640;
  const DT = 1 / 120;
  const MAX_T = 7;            // seconds before a comet "drifts"
  const VMAX = 560;           // units per second at full power
  const PMIN = 0.3;           // share of VMAX at zero power
  const G = 1.15e6;              // gravity scale
  const SOFT = 400;           // softening, keeps the pull finite near a planet
  const COMET_R = 6;
  const POST_R = 4;           // the two ends of a hoop
  // Hazards hurt a little inside their art, never outside it. The comet's white
  // core is drawn at 4.6, so a crash needs the core to overlap the body by about
  // half a pixel. Rock outlines are drawn between 0.74 and 1.04 of r (0.9 on
  // average), so a rock hurts from 0.88 of r. Goals stay as they were: the beacon
  // and hoops already accept the comet's centre anywhere inside the drawn shape.
  const HURT_R = 4;
  const ROCK_K = 0.88;
  const DUST_R = 13;
  const PREVIEW_T = 0.3;      // base time unit; the UI chooses the actual visible duration
  const BUMP_E = 0.97, POST_E = 0.7;
  const BAR_R = 4;        // half thickness of a bounce bar

  const DEG = Math.PI / 180;

  function speedFor(power) {
    const p = Math.max(0, Math.min(1, power));
    return VMAX * (PMIN + (1 - PMIN) * p);
  }

  function hoopEnds(h) {
    const c = Math.cos(h.a * DEG), s = Math.sin(h.a * DEG);
    const hw = h.w / 2;
    return [h.x - c * hw, h.y - s * hw, h.x + c * hw, h.y + s * hw];
  }

  // a near miss: the step from (px, py) to (x, y) crosses the hoop's line
  // outside the gate, within `margin` of a post. Read only, never changes a flight.
  function nearHoop(h, px, py, x, y, margin) {
    const c = Math.cos(h.a * DEG), s = Math.sin(h.a * DEG);
    const s0 = (px - h.x) * -s + (py - h.y) * c, s1 = (x - h.x) * -s + (y - h.y) * c;
    if (s0 === 0 || (s0 > 0) === (s1 > 0)) return false;
    const k = s0 / (s0 - s1);
    const cx = px + (x - px) * k, cy = py + (y - py) * k;
    const u = Math.abs((cx - h.x) * c + (cy - h.y) * s) - h.w / 2;
    return u > 0 && u < (margin || 24);
  }

  function normalize(level) {
    return Object.assign({
      hoops: [], planets: [], rocks: [], bumpers: [], worms: [], nebulae: [], dust: []
    }, level);
  }

  // ---------- a sky that moves (js/motion.js describes the pieces). Time is counted in whole physics
  // steps from the start of the sky's cycle, never in frames or seconds, so a launch moment and an aim
  // always give the same flight. A level without `motion` never comes through here.
  const TAU = Math.PI * 2;
  const orbitAt = (o, n) => { const a = o.from * DEG + (o.dir || 1) * TAU * n / o.steps; return { x: o.x + Math.cos(a) * o.r, y: o.y + Math.sin(a) * o.r }; };
  const beatOf = (p, n) => ((Math.floor(n / p.beat) % p.seq.length) + p.seq.length) % p.seq.length;
  /* The level as it stands at step n, with the switches in `sw` touched. */
  function view(level, n, sw) {
    const put = (o) => o.alt && sw && sw[o.alt.sw] ? Object.assign({}, o, o.alt.set) : o;
    const L = Object.assign({}, level);
    L.hoops = level.hoops.map((h) => h.orbit ? Object.assign({}, h) : put(h));
    L.planets = level.planets.map((p) => p.pulse ? Object.assign({ m0: p.m }, p) : put(p));
    L.bumpers = level.bumpers.map(put); L.rocks = level.rocks.map(put);
    return advance(L, n);
  }
  function advance(L, n) {
    for (const h of L.hoops) if (h.orbit) { const a = orbitAt(h.orbit, n), b = orbitAt(h.orbit, n - 1); h.x = a.x; h.y = a.y; h.mx = a.x - b.x; h.my = a.y - b.y; }
    for (const p of L.planets) if (p.pulse) p.m = p.m0 * p.pulse.seq[beatOf(p.pulse, n)];
    return L;
  }
  const now = (level, s) => level.motion ? view(level, s.from + s.n, s.sw) : level;

  function createShot(level, angleDeg, power) {
    const v = speedFor(power);
    return {
      from: Math.round(level.clock) || 0, n: 0, sw: (level.switches || []).map(() => false),
      x: level.start.x, y: level.start.y,
      vx: Math.cos(angleDeg * DEG) * v, vy: Math.sin(angleDeg * DEG) * v,
      t: 0, status: 'flying', reason: null,
      lit: level.hoops.map(() => false), litCount: 0, nextOrder: 1,
      dust: level.dust.map(() => false), dustCount: 0,
      wormLock: -1, warpSerial: 0, lockedShown: false, minPostGap: Infinity
    };
  }

  function bounceOff(s, cx, cy, r, e) {
    const dx = s.x - cx, dy = s.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    const nx = dx / d, ny = dy / d;
    const vn = s.vx * nx + s.vy * ny;
    if (vn < 0) {
      s.vx -= (1 + e) * vn * nx;
      s.vy -= (1 + e) * vn * ny;
    }
    s.x = cx + nx * (r + COMET_R + 0.01);
    s.y = cy + ny * (r + COMET_R + 0.01);
    return { nx, ny, speed: Math.abs(vn) };
  }

  // segment p0->p1 against segment q0->q1; returns t along p or -1
  function segHit(p0x, p0y, p1x, p1y, q0x, q0y, q1x, q1y) {
    const rx = p1x - p0x, ry = p1y - p0y, sx = q1x - q0x, sy = q1y - q0y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) return -1;
    const qpx = q0x - p0x, qpy = q0y - p0y;
    const t = (qpx * sy - qpy * sx) / den;
    const u = (qpx * ry - qpy * rx) / den;
    return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
  }

  function step(level, s, ev) {
    if (s.status !== 'flying') return s;
    if (level.motion) { s.n++; level = s.live = s.live ? advance(s.live, s.from + s.n) : view(level, s.from + s.n, s.sw); }
    let ax = 0, ay = 0;
    const P = level.planets;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const dx = p.x - s.x, dy = p.y - s.y;
      const d2 = dx * dx + dy * dy + SOFT;
      const f = G * p.m / d2;
      const inv = 1 / Math.sqrt(d2);
      ax += f * dx * inv; ay += f * dy * inv;
    }
    s.vx += ax * DT; s.vy += ay * DT;
    for (let i = 0; i < level.nebulae.length; i++) {
      const n = level.nebulae[i];
      const dx = s.x - n.x, dy = s.y - n.y;
      if (dx * dx + dy * dy < n.r * n.r) { const k = 1 - n.k * DT; s.vx *= k; s.vy *= k; }
    }
    const px = s.x, py = s.y;
    s.x += s.vx * DT; s.y += s.vy * DT;
    s.t += DT;

    // planets and black holes: a crash
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const dx = s.x - p.x, dy = s.y - p.y, rr = p.r + HURT_R;
      if (dx * dx + dy * dy < rr * rr) {
        s.status = 'lost'; s.reason = p.kind === 'hole' ? 'hole' : 'planet';
        ev && ev.push({ type: 'crash', x: s.x, y: s.y, what: s.reason, i });
        return s;
      }
    }
    for (let i = 0; i < level.rocks.length; i++) {
      const p = level.rocks[i];
      const dx = s.x - p.x, dy = s.y - p.y, rr = p.r * ROCK_K + HURT_R;
      if (dx * dx + dy * dy < rr * rr) {
        s.status = 'lost'; s.reason = 'rock';
        ev && ev.push({ type: 'crash', x: s.x, y: s.y, what: 'rock', i });
        return s;
      }
    }
    for (let i = 0; i < level.bumpers.length; i++) {
      const b = level.bumpers[i];
      if (b.len) {
        // a flat bar: a mirror bounce, so an aim error stays the same size
        const c = Math.cos(b.a * DEG), sn = Math.sin(b.a * DEG);
        let t = (s.x - b.x) * c + (s.y - b.y) * sn;
        t = Math.max(-b.len / 2, Math.min(b.len / 2, t));
        const qx = b.x + c * t, qy = b.y + sn * t;
        const dx = s.x - qx, dy = s.y - qy, rr = BAR_R + COMET_R;
        // swept check: a comet slung fast past a planet can cover more than half the bar's
        // thickness in one step and cross its middle line. Count that crossing as a hit and
        // push it back to the side it came from. At ordinary speeds the comet is caught
        // before the middle line, so this changes nothing there.
        const sidePrev = (px - b.x) * -sn + (py - b.y) * c;
        const sideNow = (s.x - b.x) * -sn + (s.y - b.y) * c;
        let crossed = false;
        if (sidePrev * sideNow < 0) {
          const k = sidePrev / (sidePrev - sideNow);
          const cx = px + (s.x - px) * k, cy = py + (s.y - py) * k;
          crossed = Math.abs((cx - b.x) * c + (cy - b.y) * sn) <= b.len / 2;
        }
        if (crossed || dx * dx + dy * dy < rr * rr) {
          // the normal is always the bar's own, even at its ends: a true mirror
          let nx = -sn, ny = c;
          if (crossed ? sidePrev < 0 : sideNow < 0) { nx = -nx; ny = -ny; }
          const vn = s.vx * nx + s.vy * ny;
          if (vn < 0) { s.vx -= (1 + BUMP_E) * vn * nx; s.vy -= (1 + BUMP_E) * vn * ny; }
          const along = (s.x - b.x) * c + (s.y - b.y) * sn;
          const lim = Math.max(-b.len / 2, Math.min(b.len / 2, along));
          s.x = b.x + c * lim + nx * (rr + 0.01); s.y = b.y + sn * lim + ny * (rr + 0.01);
          ev && ev.push({ type: 'bump', x: s.x, y: s.y, i, speed: Math.abs(vn) });
        }
        continue;
      }
      const dx = s.x - b.x, dy = s.y - b.y, rr = b.r + COMET_R;
      if (dx * dx + dy * dy < rr * rr) {
        const h = bounceOff(s, b.x, b.y, b.r, BUMP_E);
        ev && ev.push({ type: 'bump', x: s.x, y: s.y, i, speed: h.speed });
      }
    }

    if (level.switches) for (let i = 0; i < level.switches.length; i++) {
      const w = level.switches[i];
      if (!s.sw[i] && (s.x - w.x) ** 2 + (s.y - w.y) ** 2 < (w.r + COMET_R) ** 2) { s.sw[i] = true; s.live = null; ev && ev.push({ type: 'switch', i, x: w.x, y: w.y }); }
    }

    // hoops: posts bounce, the gate lights
    const Hs = level.hoops;
    for (let i = 0; i < Hs.length; i++) {
      const h = Hs[i];
      const e = hoopEnds(h);
      for (let k = 0; k < 2; k++) {
        const ex = e[k * 2], ey = e[k * 2 + 1];
        const dx = s.x - ex, dy = s.y - ey, rr = POST_R + COMET_R;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) {
          const b = bounceOff(s, ex, ey, POST_R, POST_E);
          ev && ev.push({ type: 'clank', x: s.x, y: s.y, i, speed: b.speed });
        }
      }
      // gate between the posts (shrunk so a post hit is not also a thread)
      const c = Math.cos(h.a * DEG), sn = Math.sin(h.a * DEG);
      const hw = h.w / 2 - POST_R;
      // a hoop that moved since the last step is crossed relative to its own movement
      const t = segHit(px + (h.mx || 0), py + (h.my || 0), s.x, s.y, h.x - c * hw, h.y - sn * hw, h.x + c * hw, h.y + sn * hw);
      if (t >= 0) {
        // crossing direction along the hoop's normal (-sin, cos)
        const side = (s.x - px - (h.mx || 0)) * (-sn) + (s.y - py - (h.my || 0)) * c;
        const dir = side > 0 ? 1 : -1;
        if (s.lit[i]) continue;
        if (h.dir && h.dir !== dir) { ev && ev.push({ type: 'wrongway', i, x: h.x, y: h.y }); continue; }
        if (h.order && h.order !== s.nextOrder) { ev && ev.push({ type: 'order', i, x: h.x, y: h.y }); continue; }
        s.lit[i] = true; s.litCount++;
        if (h.order) s.nextOrder++;
        // how centred the thread was: 0 centre, 1 edge
        const ix = px + (s.x - px) * t, iy = py + (s.y - py) * t;
        const off = Math.sqrt((ix - h.x) * (ix - h.x) + (iy - h.y) * (iy - h.y)) / Math.max(1, hw);
        ev && ev.push({ type: 'hoop', i, n: s.litCount, of: Hs.length, x: h.x, y: h.y, off });
      }
    }

    // wormholes: enter one end, leave the other with the same velocity
    for (let i = 0; i < level.worms.length; i++) {
      const w = level.worms[i];
      const da = (s.x - w.ax) ** 2 + (s.y - w.ay) ** 2;
      const db = (s.x - w.bx) ** 2 + (s.y - w.by) ** 2;
      const r2 = w.r * w.r;
      if (s.wormLock === i) {
        if (da > (w.r + 4) ** 2 && db > (w.r + 4) ** 2) s.wormLock = -1;
        continue;
      }
      if (da < r2) {
        const ox = s.x - w.ax, oy = s.y - w.ay;
        ev && ev.push({ type: 'warp', i, fx: s.x, fy: s.y, tx: w.bx + ox, ty: w.by + oy });
        s.x = w.bx + ox; s.y = w.by + oy; s.wormLock = i; s.warpSerial++;
      } else if (db < r2) {
        const ox = s.x - w.bx, oy = s.y - w.by;
        ev && ev.push({ type: 'warp', i, fx: s.x, fy: s.y, tx: w.ax + ox, ty: w.ay + oy });
        s.x = w.ax + ox; s.y = w.ay + oy; s.wormLock = i; s.warpSerial++;
      }
    }

    for (let i = 0; i < level.dust.length; i++) {
      if (s.dust[i]) continue;
      const d = level.dust[i];
      const dx = s.x - d.x, dy = s.y - d.y;
      if (dx * dx + dy * dy < DUST_R * DUST_R) {
        s.dust[i] = true; s.dustCount++;
        ev && ev.push({ type: 'dust', i, x: d.x, y: d.y });
      }
    }

    const pt = level.portal;
    const dx = s.x - pt.x, dy = s.y - pt.y;
    if (dx * dx + dy * dy < pt.r * pt.r) {
      if (s.litCount === Hs.length) {
        s.status = 'won';
        ev && ev.push({ type: 'win', x: s.x, y: s.y });
        return s;
      } else if (!s.lockedShown) {
        s.lockedShown = true;
        ev && ev.push({ type: 'locked', x: pt.x, y: pt.y });
      }
    } else s.lockedShown = false;

    // Comet Shower pads: landing on one ends the shot with its multiplier
    if (level.pads) {
      for (let i = 0; i < level.pads.length; i++) {
        const p = level.pads[i];
        const qx = s.x - p.x, qy = s.y - p.y;
        if (qx * qx + qy * qy < p.r * p.r) {
          s.status = 'won'; s.pad = i;
          ev && ev.push({ type: 'pad', i, mult: p.mult, x: p.x, y: p.y });
          return s;
        }
      }
    }

    if (s.x < -30 || s.x > W + 30 || s.y < -80 || s.y > H + 40) {
      s.status = 'lost'; s.reason = 'out';
      ev && ev.push({ type: 'out', x: s.x, y: s.y });
    } else if (s.t > MAX_T) {
      s.status = 'lost'; s.reason = 'drift';
      ev && ev.push({ type: 'drift', x: s.x, y: s.y });
    }
    return s;
  }

  /* Run one shot to the end. opts.record keeps the path (every 2nd step). */
  function simulate(level, angleDeg, power, opts) {
    level = level.__n ? level : prepare(level);
    const s = createShot(level, angleDeg, power);
    const rec = opts && opts.record;
    const ev = opts && opts.events ? [] : null;
    const path = rec ? [s.x, s.y] : null;
    let n = 0;
    while (s.status === 'flying') {
      step(level, s, ev);
      if (rec && (++n & 1) === 0) path.push(s.x, s.y);
    }
    return { status: s.status, reason: s.reason, lit: s.litCount, pad: s.pad, of: level.hoops.length,
      dust: s.dustCount, t: s.t, path, events: ev };
  }

  /* The dotted preview: the first PREVIEW_T seconds (times `mult`). */
  function preview(level, angleDeg, power, mult) {
    level = level.__n ? level : prepare(level);
    const s = createShot(level, angleDeg, power);
    const pts = []; pts.breaks = [];
    let seenWarp = s.warpSerial;
    const steps = Math.round(PREVIEW_T * (mult || 1) / DT);
    for (let i = 0; i < steps && s.status === 'flying'; i++) {
      step(level, s, null);
      if (i % 4 === 3 || s.warpSerial !== seenWarp) {
        if (s.warpSerial !== seenWarp) pts.breaks.push(pts.length / 2);
        pts.push(s.x, s.y); seenWarp = s.warpSerial;
      }
    }
    return pts;
  }

  function prepare(level) {
    const l = normalize(level);
    Object.defineProperty(l, '__n', { value: true });
    return l;
  }

  return { view, now, orbitAt, beatOf, W, H, DT, BAR_R, MAX_T, VMAX, PMIN, COMET_R, POST_R, DUST_R, PREVIEW_T,
    speedFor, hoopEnds, nearHoop, prepare, createShot, step, simulate, preview };
});
