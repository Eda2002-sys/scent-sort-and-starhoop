/* Rules shared by Starhoop's optional modes (Observatory, Celestial Atlas, Starforge, Living Sky):
   dates, first-time rewards, snapping parts, saved flights. Pure functions, no page, no clock of
   its own, so the game, the tests and the board tool all use the same code. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.SH = root.SH || {}; root.SH.Side = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DEG = Math.PI / 180;

  // ---------- Starforge parts
  const PARTS = {
    anchor: { name: 'Gravity anchor', r: 20, m: 3.2 },
    crystal: { name: 'Repelling crystal', r: 18, m: -2.6 },
    bar: { name: 'Reflection bar', len: 96, turn: 15 }
  };
  const SNAP = 12;                                       // parts stand on a 12 unit grid
  const ZONE = { x0: 36, y0: 108, x1: 324, y1: 504 };    // and never at the launch pad or under the top bar
  const snap = (p) => ({ type: p.type,
    x: Math.max(ZONE.x0, Math.min(ZONE.x1, Math.round(p.x / SNAP) * SNAP)),
    y: Math.max(ZONE.y0, Math.min(ZONE.y1, Math.round(p.y / SNAP) * SNAP)),
    a: p.type === 'bar' ? (((Math.round((p.a || 0) / PARTS.bar.turn) * PARTS.bar.turn) % 180) + 180) % 180 : undefined });

  /* The board with the parts standing on it, as an ordinary level for the physics. */
  function withParts(level, parts) {
    const L = Object.assign({}, level);
    const bodies = parts.filter((p) => p.type !== 'bar').map((p) => p.type === 'anchor'
      ? { x: p.x, y: p.y, r: PARTS.anchor.r, m: PARTS.anchor.m, look: 8, part: true }
      : { x: p.x, y: p.y, r: PARTS.crystal.r, m: PARTS.crystal.m, kind: 'repel', part: true });
    const bars = parts.filter((p) => p.type === 'bar').map((p) => ({ x: p.x, y: p.y, a: p.a || 0, len: PARTS.bar.len, part: true }));
    L.planets = (level.planets || []).concat(bodies);
    L.bumpers = (level.bumpers || []).concat(bars);
    return L;
  }

  // the discs an object covers, used for every "is there room" question
  function discs(o) {
    if (o.len) { const c = Math.cos((o.a || 0) * DEG), s = Math.sin((o.a || 0) * DEG), out = []; for (let k = -2; k <= 2; k++) out.push([o.x + c * k * o.len / 4, o.y + s * k * o.len / 4, 9]); return out; }
    return [[o.x, o.y, o.kind === 'hole' ? 20 : o.r]];
  }
  const partDiscs = (p) => discs(p.type === 'bar' ? { x: p.x, y: p.y, a: p.a, len: PARTS.bar.len } : { x: p.x, y: p.y, r: PARTS[p.type].r });
  function hoopDiscs(h) { const c = Math.cos(h.a * DEG), s = Math.sin(h.a * DEG), out = []; for (const k of [-1, -.5, 0, .5, 1]) out.push([h.x + c * h.w / 2 * k, h.y + s * h.w / 2 * k, 9]); return out; }
  const solids = (L) => [].concat(...(L.planets || []).map(discs), ...(L.rocks || []).map(discs), ...(L.bumpers || []).map(discs),
    ...(L.worms || []).map((w) => [[w.ax, w.ay, w.r], [w.bx, w.by, w.r]]));
  const touch = (a, b, gap) => a.some((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < p[2] + q[2] + gap));

  /* Why a part cannot stand here, or '' when it can. */
  function placeError(level, parts, i, p) {
    const d = partDiscs(p);
    if (d.some((q) => q[0] - q[2] < 12 || q[0] + q[2] > 348)) return 'Too close to the edge';
    if (p.x < ZONE.x0 || p.x > ZONE.x1 || p.y < ZONE.y0 || p.y > ZONE.y1) return 'Outside the forge';
    if (touch(d, [[level.start.x, level.start.y, 34]], 0)) return 'Too close to the launch pad';
    if (touch(d, [[level.portal.x, level.portal.y, level.portal.r]], 6)) return 'The beacon needs room';
    if (touch(d, [].concat(...level.hoops.map(hoopDiscs)), 2)) return 'A hoop is in the way';
    if (touch(d, solids(level), 4)) return 'Something already stands here';
    if (parts.some((q, k) => k !== i && touch(d, partDiscs(q), 4))) return 'Another part stands here';
    return '';
  }
  /* The nearest allowed place around p, so a drop is never refused without a place to go. */
  function nearestFree(level, parts, i, p) {
    const s = snap(p); if (!placeError(level, parts, i, s)) return s;
    for (let ring = 1; ring <= 40; ring++) {
      let best = null;
      for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const q = snap({ type: p.type, a: s.a, x: s.x + dx * SNAP, y: s.y + dy * SNAP }); if (placeError(level, parts, i, q)) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y); if (!best || d < best.d) best = { d, q };
      }
      if (best) return best.q;
    }
    return null;
  }

  /* A baked board is readable: hoops and beacon stand clear of bodies, of each other and of the pad. */
  function clearBoard(L) {
    const hs = L.hoops.map(hoopDiscs), S = solids(L), pt = [[L.portal.x, L.portal.y, L.portal.r]];
    if (hs.some((h) => touch(h, S, 0) || touch(h, [[L.start.x, L.start.y, 26]], 0) || h.some((q) => q[0] < 14 || q[0] > 346 || q[1] < 74 || q[1] > 560))) return false;
    if (touch(pt, S, 8) || L.portal.x < 44 || L.portal.x > 316 || L.portal.y < 96 || L.portal.y > 540) return false;
    for (let i = 0; i < hs.length; i++) { if (touch(hs[i], pt, 6)) return false; for (let k = i + 1; k < hs.length; k++) if (touch(hs[i], hs[k], 4)) return false; }
    return true;
  }

  // ---------- routes: on which side of the board's first body did the flight pass?
  function routeOf(level, path) {
    const p = (level.planets || [])[0]; if (!p) return '';
    for (let i = 2; i < path.length; i += 2) if ((path[i - 1] - p.y) * (path[i + 1] - p.y) <= 0) return path[i] < p.x ? 'left' : 'right';
    return '';
  }
  function routesOf(level, shots) {
    const Sim = typeof require === 'function' ? require('./sim.js') : self.SH.Sim, L = Sim.prepare(level), out = {};
    for (const [a, p] of shots) { const id = routeOf(level, Sim.simulate(L, a, p, { record: true }).path); if (id) (out[id] = out[id] || []).push([a, p]); }
    return Object.keys(out).sort().map((id) => { const l = out[id], m = l[Math.floor(l.length / 2)]; return { id, angle: m[0], power: m[1] }; });
  }

  // ---------- what the modes keep in the save
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, d, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
  const whole = (v, d, hi) => Math.floor(num(v, d, 0, hi));
  const KEYS = { obs: /^o([1-9]|10)$/, atlas: /^a([1-9]|1\d|2[0-8])$/, forge: /^f([1-9]|1[0-2])$/ };
  function records(raw, key) {
    const out = {};
    for (const [id, r] of Object.entries(isObj(raw) ? raw : {})) {
      if (!KEYS[key].test(id) || !isObj(r)) continue;
      const q = { n: Math.max(1, whole(r.n, 1, 1e6)), best: Math.max(1, whole(r.best, 1, 1e4)), centre: whole(r.centre, 0, 9), angle: num(r.angle, -90, -360, 360), power: num(r.power, .5, 0, 1) };
      if (r.gold === true) q.gold = true;
      if (Array.isArray(r.ways)) q.ways = r.ways.filter((w) => w === 'left' || w === 'right').slice(0, 2);
      if (Array.isArray(r.parts)) q.parts = cleanParts(r.parts, 3);
      out[id] = q;
    }
    return out;
  }
  function cleanParts(list, max) {
    return (Array.isArray(list) ? list : []).filter((p) => isObj(p) && PARTS[p.type] && isFinite(p.x) && isFinite(p.y)).slice(0, max).map(snap);
  }
  /* Opens the modes' part of a save field by field: what is damaged gets its default, the rest stays. */
  function repair(raw) {
    const s = isObj(raw) ? raw : {}, at = isObj(s.atlas) ? s.atlas : {}, fo = isObj(s.forge) ? s.forge : {}, sk = isObj(s.sky) ? s.sky : {};
    const met = {}; for (const k of Object.keys(isObj(s.met) ? s.met : {})) if (/^[a-z]{3,12}$/.test(k)) met[k] = 1;
    return { ghost: s.ghost !== false, met, obs: records(s.obs, 'obs'),
      atlas: { done: records(at.done, 'atlas'), first: whole(at.first, 0, 1e6), last: whole(at.last, 0, 1e6), whole: (Array.isArray(at.whole) ? at.whole : []).filter((w) => w >= 0 && w < 4) },
      forge: { done: records(fo.done, 'forge'), sand: cleanParts(fo.sand, 6), seen: fo.seen === true },
      sky: { shots: cleanShots(sk.shots), put: cleanPut(sk.put), sound: sk.sound !== false, seen: sk.seen === true, known: (Array.isArray(sk.known) ? sk.known : []).filter((k) => typeof k === 'string' && k.length < 100).slice(0, 120) } };
  }
  /* A solved board: keeps the best numbers and the flight that made them. Says whether it was the first time. */
  function record(map, id, w) {
    const old = map[id], first = !old, better = first || w.flights < old.best || (w.flights === old.best && w.centre > old.centre);
    const r = map[id] = Object.assign({}, old, { n: (old ? old.n : 0) + 1 });
    if (better) Object.assign(r, { best: w.flights, centre: w.centre, angle: w.angle, power: w.power }, w.parts ? { parts: w.parts } : {});
    if (w.way) r.ways = [...new Set((r.ways || []).concat(w.way))];
    return { first, better: better && !first, r };
  }

  // ---------- saved flights: a board, an angle, a pull. The physics always draws the same path from them.
  const SHOT_CAP = 24, SHOT_ID = /^(c([1-9]|[1-4]\d|50)|o([1-9]|10)|a([1-9]|1\d|2[0-8])|f([1-9]|1[0-2]))$/;
  function cleanShots(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((q) => isObj(q) && SHOT_ID.test(q.id) && isFinite(q.angle) && isFinite(q.power))
      .map((q) => Object.assign({ id: q.id, angle: num(q.angle, -90, -360, 360), power: num(q.power, .5, 0, 1), trail: typeof q.trail === 'string' ? q.trail.slice(0, 12) : 'comet' }, q.parts ? { parts: cleanParts(q.parts, 3) } : {}))
      .filter((q) => { const k = shotKey(q); if (seen.has(k)) return false; seen.add(k); return true; }).slice(-SHOT_CAP);
  }
  const shotKey = (q) => q.id + ':' + q.angle.toFixed(4) + ':' + q.power.toFixed(4) + ':' + (q.parts || []).map((p) => [p.type, p.x, p.y, p.a || 0].join(',')).join(';');
  function cleanPut(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter((q) => isObj(q) && typeof q.id === 'string' && /^[a-z]+:[\w:.,;-]{1,90}$/.test(q.id) && isFinite(q.x) && isFinite(q.y) && !seen.has(q.id) && seen.add(q.id))
      .slice(0, 40).map((q) => ({ id: q.id, x: num(q.x, .5, .04, .96), y: num(q.y, .4, .06, .84), k: num(q.k, 1, .5, 1.8) }));
  }
  /* The whole path of a shot, sampled as the game samples it, with the places where a wormhole breaks the line. */
  function flightPath(Sim, level, angle, power) {
    const L = Sim.prepare(level), s = Sim.createShot(L, angle, power), path = [s.x, s.y]; path.breaks = []; let n = 0, w = 0;
    while (s.status === 'flying') { Sim.step(L, s, null); n++; if (s.warpSerial !== w) { w = s.warpSerial; path.breaks.push(path.length / 2); path.push(s.x, s.y); } else if (!(n & 1)) path.push(s.x, s.y); }
    path.push(s.x, s.y); path.status = s.status; return path;
  }

  // ---------- Atlas calendar. A day is the date on the player's own calendar, so everyone who
  // reads "24 December" plays the same board, whatever the time zone.
  const EPOCH = 20458;       // Monday 5 January 2026, in days since 1 January 1970
  const CYCLE = 28;
  const dayOf = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const slotOf = (day) => (((day - EPOCH) % CYCLE) + CYCLE) % CYCLE;
  const dateOf = (day) => { const d = new Date(day * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() }; };
  const cycleOf = (day) => Math.floor((day - EPOCH) / CYCLE);
  /* Remembers the first and the latest day seen. A clock set back never closes a board again. */
  function visitAtlas(atlas, day) {
    atlas.first = atlas.first ? Math.min(atlas.first, day) : day; atlas.last = Math.max(atlas.last, day); return atlas;
  }
  /* Boards that may be played: today's, every earlier one of this round of 28 days, and all of
     them once the player has been here since an earlier round. Solved boards always stay open. */
  function openSlots(atlas, day) {
    const last = Math.max(atlas.last, day), all = cycleOf(atlas.first || day) < cycleOf(last), out = [];
    for (let i = 0; i < CYCLE; i++) if (all || i <= slotOf(last) || i === slotOf(day) || atlas.done['a' + (i + 1)]) out.push(i);
    return out;
  }
  const fragmentsOf = (atlas, week) => Array.from({ length: 7 }, (_, k) => !!atlas.done['a' + (week * 7 + k + 1)]);

  return { PARTS, SNAP, ZONE, snap, discs, hoopDiscs, touch, withParts, placeError, nearestFree, clearBoard, routeOf, routesOf,
    repair, record, cleanParts, cleanShots, cleanPut, shotKey, SHOT_CAP, flightPath, EPOCH, CYCLE, dayOf, slotOf, dateOf, visitAtlas, openSlots, fragmentsOf };
});
