/* Starforge Creator: what a player-made sky is, when it is allowed, and the code it travels in.
   Pure functions, no page. A code from someone else is untrusted: nothing is read from it before
   its length and alphabet are checked, every number is range checked, and a sky is accepted only
   after the simulator has flown the solution that came with it.

   Code, version 1:  SH1.<base64url>   bytes:
     1 version | 2 launch pad | 2 beacon | 1 hoops (high half) and pieces (low half)
     each hoop: 2 place, 1 size (high half) and turn (low half)
     each piece: 1 turn (high half) and kind (low half), 2 place, a wormhole: 2 more for its other end
     3 aim, 2 pull | 1 title length, title in UTF-8 | 2 check bytes
   Places are grid steps, so there is no way to write a place between or outside them. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./sim.js') : root.SH.Sim, node ? require('./side.js') : root.SH.Side);
  if (node) module.exports = api; else root.SH.SkyCode = api;
})(typeof self !== 'undefined' ? self : this, function (Sim, Side) {
  'use strict';
  const VERSION = 1, PREFIX = 'SH1.', STEP = 12, TURN = 15, TITLE = 24, MAX_CODE = 260;
  const SIZES = [84, 104, 124], BEACON_R = 32, MAX_HOOPS = 4, MAX_PARTS = 8, GATE_R = 24;
  const KINDS = ['anchor', 'crystal', 'bar', 'rock', 'cloud', 'gate'];
  // opens: the campaign level that shows the piece for the first time
  const PIECES = {
    anchor: { name: 'Gravity anchor', say: 'Pulls the comet', max: 4, opens: 0 }, crystal: { name: 'Repelling crystal', say: 'Pushes it away', max: 4, opens: 0 },
    bar: { name: 'Reflection bar', say: 'Bounces it', max: 4, opens: 0 }, rock: { name: 'Asteroid', say: 'Ends the flight', max: 4, opens: 8 },
    gate: { name: 'Wormhole', say: 'Two linked rings', max: 2, opens: 16 }, cloud: { name: 'Nebula', say: 'Slows it down', max: 2, opens: 32 } };
  // where each thing may stand
  const AREA = { start: [60, 480, 300, 588], beacon: [48, 108, 312, 492], hoop: [48, 108, 312, 516], part: [36, 108, 324, 516] };
  const areaOf = (k) => AREA[k] || AREA.part;
  const onGrid = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v / STEP) * STEP));
  const place = (k, x, y) => { const [x0, y0, x1, y1] = areaOf(k); return { x: onGrid(x, x0, x1), y: onGrid(y, y0, y1) }; };

  const blank = () => ({ title: '', start: { x: 180, y: 588 }, beacon: { x: 180, y: 120 }, hoops: [{ x: 180, y: 348, a: 0, s: 1 }], parts: [] });
  const copy = (b) => JSON.parse(JSON.stringify(b));

  /* Letters of any alphabet, digits, spaces and a few marks. Composed first, so an accent stays with
     its letter; loose marks, direction switches, line breaks, tags and addresses do not get through. */
  function cleanTitle(raw) {
    const s = String(raw == null ? '' : raw).slice(0, 400).normalize('NFC').replace(/\s+/g, ' ').replace(/[^\p{L}\p{Nd} !?,'-]/gu, '').replace(/ +/g, ' ').trim();
    return [...s].slice(0, TITLE).join('').trim();
  }

  // ---------- the sky as an ordinary level for the physics
  function solid(p) {
    switch (p.k) {
      case 'anchor': return [[p.x, p.y, Side.PARTS.anchor.r]];
      case 'crystal': return [[p.x, p.y, Side.PARTS.crystal.r]];
      case 'bar': return Side.discs({ x: p.x, y: p.y, a: p.a, len: Side.PARTS.bar.len });
      case 'rock': return [[p.x, p.y, 16]];
      default: return [];      // a cloud may lie over anything
    }
  }
  function toLevel(b) {
    const of = (k) => b.parts.filter((p) => p.k === k), L = Side.withParts({
      name: b.title || 'Untitled sky', start: { x: b.start.x, y: b.start.y }, portal: { x: b.beacon.x, y: b.beacon.y, r: BEACON_R },
      hoops: b.hoops.map((h) => ({ x: h.x, y: h.y, a: h.a, w: SIZES[h.s] })) }, b.parts.filter((p) => Side.PARTS[p.k]).map((p) => ({ type: p.k, x: p.x, y: p.y, a: p.a })));
    const rocks = of('rock'), clouds = of('cloud'), gates = of('gate');
    if (rocks.length) L.rocks = rocks.map((p) => ({ x: p.x, y: p.y, r: 16 }));
    if (clouds.length) L.nebulae = clouds.map((p) => ({ x: p.x, y: p.y, r: 54, k: 1.4 }));
    if (gates.length) L.worms = gates.map((p) => ({ ax: p.x, ay: p.y, bx: p.x2, by: p.y2, r: GATE_R }));
    return L;
  }

  /* Everything that can be picked up. ref finds the same piece again in a copy of the board. */
  function pieces(b) {
    const out = [{ ref: ['start'], k: 'start', o: b.start }, { ref: ['beacon'], k: 'beacon', o: b.beacon }];
    b.hoops.forEach((o, i) => out.push({ ref: ['hoop', i], k: 'hoop', o }));
    b.parts.forEach((o, i) => { out.push({ ref: ['part', i], k: o.k, o }); if (o.k === 'gate') out.push({ ref: ['part', i, 2], k: 'gate', o: { x: o.x2, y: o.y2 } }); });
    return out;
  }
  const same = (a, b) => !!a && !!b && a.join() === b.join();
  const at = (b, ref) => pieces(b).find((q) => same(q.ref, ref)) || null;
  const covers = (q) => q.k === 'start' ? [[q.o.x, q.o.y, 30]] : q.k === 'beacon' ? [[q.o.x, q.o.y, BEACON_R]] : q.k === 'gate' ? [[q.o.x, q.o.y, GATE_R]]
    : q.k === 'hoop' ? Side.hoopDiscs({ x: q.o.x, y: q.o.y, a: q.o.a, w: SIZES[q.o.s] }) : solid(q.o);
  /* Why the piece at ref cannot stand where it stands, or ''. */
  function placeError(b, ref) {
    const me = at(b, ref); if (!me) return 'Not on the board';
    const [x0, y0, x1, y1] = areaOf(me.k), d = covers(me);
    if (me.o.x < x0 || me.o.x > x1 || me.o.y < y0 || me.o.y > y1) return me.k === 'start' ? 'The launch pad stays near the bottom' : 'Outside the sky';
    if (d.some((q) => q[0] - q[2] < 8 || q[0] + q[2] > 352 || q[1] - q[2] < 70)) return 'Too close to the edge';
    for (const q of pieces(b)) if (!same(q.ref, ref) && Side.touch(d, covers(q), 4)) return { start: 'Too close to the launch pad', beacon: 'The beacon needs room', hoop: 'A hoop is in the way' }[q.k] || 'Something already stands here';
    return '';
  }
  function setPlace(b, ref, x, y) {
    const o = ref[0] === 'part' ? b.parts[ref[1]] : ref[0] === 'hoop' ? b.hoops[ref[1]] : b[ref[0]], q = place(ref[0] === 'part' ? o.k : ref[0], x, y);
    if (ref[2] === 2) { o.x2 = q.x; o.y2 = q.y; } else { o.x = q.x; o.y = q.y; }
    return b;
  }
  /* The same board with the piece moved to x, y or to the nearest place with room; null when there is none. */
  function moveTo(b, ref, x, y) {
    const c = setPlace(copy(b), ref, x, y); if (!placeError(c, ref)) return c;
    const cx = at(c, ref).o.x, cy = at(c, ref).o.y;
    for (let ring = 1; ring <= 45; ring++) {
      let best = null;
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
        setPlace(c, ref, cx + i * STEP, cy + j * STEP); if (placeError(c, ref)) continue;
        const o = at(c, ref).o, d = Math.hypot(o.x - x, o.y - y); if (!best || d < best.d) best = { d, x: o.x, y: o.y };
      }
      if (best) return setPlace(c, ref, best.x, best.y);
    }
    return null;
  }
  const count = (b, k) => k === 'hoop' ? b.hoops.length : b.parts.filter((p) => p.k === k).length;
  const canAdd = (b, k) => k === 'hoop' ? b.hoops.length < MAX_HOOPS : !!PIECES[k] && b.parts.length < MAX_PARTS && count(b, k) < PIECES[k].max;
  /* Adds a piece at the free place nearest to the middle. Returns { board, ref } or null. */
  function add(b, k) {
    if (!canAdd(b, k)) return null;
    const c = copy(b); let ref;
    if (k === 'hoop') { c.hoops.push({ x: 180, y: 264, a: 0, s: 1 }); ref = ['hoop', c.hoops.length - 1]; }
    else { const o = { k, x: 180, y: 300 }; if (k === 'bar') o.a = 0; if (k === 'gate') { o.x = 96; o.x2 = 264; o.y2 = 300; } c.parts.push(o); ref = ['part', c.parts.length - 1]; }
    const o = at(c, ref).o; let d = moveTo(c, ref, o.x, o.y);
    if (d && k === 'gate') d = moveTo(d, ref.concat(2), 264, 300);
    return d ? { board: d, ref } : null;
  }
  /* Removes a piece. The last hoop, the pad and the beacon stay. */
  function remove(b, ref) {
    const c = copy(b);
    if (ref[0] === 'hoop' && c.hoops.length > 1) c.hoops.splice(ref[1], 1); else if (ref[0] === 'part') c.parts.splice(ref[1], 1); else return null;
    return c;
  }
  /* Turns a hoop or a bar one step, skipping turns that would touch something. */
  function turn(b, ref, dir) {
    for (let n = 1; n < 12; n++) { const c = copy(b), o = at(c, ref).o; if (!('a' in o)) return null; o.a = (((o.a + dir * n * TURN) % 180) + 180) % 180; if (!placeError(c, ref)) return c; }
    return null;
  }
  function resize(b, ref) {
    for (let n = 1; n < 3; n++) { const c = copy(b), o = at(c, ref).o; o.s = (o.s + n) % 3; if (!placeError(c, ref)) return c; }
    return null;
  }

  // ---------- strict reading: only known fields, only allowed values. Throws a sentence for the player.
  const bad = (say) => Object.assign(new Error(say), { say });
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  function strict(raw) {
    const spot = (o, k, x = 'x', y = 'y') => {
      const [x0, y0, x1, y1] = areaOf(k), u = isObj(o) ? o[x] : null, v = isObj(o) ? o[y] : null;
      if (!Number.isInteger(u) || !Number.isInteger(v) || u % STEP || v % STEP || u < x0 || u > x1 || v < y0 || v > y1) throw bad('A piece stands outside the sky.');
      return [u, v];
    };
    const angle = (a) => { if (!Number.isInteger(a) || a < 0 || a >= 180 || a % TURN) throw bad('A piece is turned in a way the forge does not allow.'); return a; };
    if (!isObj(raw) || !Array.isArray(raw.hoops) || !Array.isArray(raw.parts)) throw bad('This is not a sky.');
    if (raw.hoops.length < 1 || raw.hoops.length > MAX_HOOPS) throw bad('A sky has one to four hoops.');
    if (raw.parts.length > MAX_PARTS) throw bad('This sky has too many pieces.');
    const [sx, sy] = spot(raw.start, 'start'), [bx, by] = spot(raw.beacon, 'beacon');
    const b = { title: cleanTitle(raw.title), start: { x: sx, y: sy }, beacon: { x: bx, y: by },
      hoops: Array.from(raw.hoops, (h) => { const [x, y] = spot(h, 'hoop'); if (h.s !== 0 && h.s !== 1 && h.s !== 2) throw bad('A hoop has an unknown size.'); return { x, y, a: angle(h.a), s: h.s }; }),
      parts: Array.from(raw.parts, (p) => {
        if (!isObj(p) || !KINDS.includes(p.k)) throw bad('This sky uses a piece this game does not know.');
        const [x, y] = spot(p, p.k), o = { k: p.k, x, y };
        if (p.k === 'bar') o.a = angle(p.a);
        if (p.k === 'gate') { const [u, v] = spot(p, 'gate', 'x2', 'y2'); o.x2 = u; o.y2 = v; }
        return o;
      }) };
    for (const k of KINDS) if (count(b, k) > PIECES[k].max) throw bad('This sky has too many pieces of one kind.');
    for (const q of pieces(b)) if (placeError(b, q.ref)) throw bad('Two pieces of this sky stand in each other, or at the edge.');
    return b;
  }

  // ---------- the solution. An aim is rounded the way the code stores it, before it is checked.
  const steps = (w) => [Math.round((w.angle + 360) * 1e4), Math.round(w.power * 65535)];
  const unstep = (a, p) => ({ angle: a / 1e4 - 360, power: p / 65535 });
  const roundAim = (w) => unstep(...steps(w));
  /* Flies the solution, and the same shot a twentieth of a degree to each side: a win that only
     exists at one exact number could come out differently on another phone. */
  function proves(b, w) {
    if (!isObj(w) || !Number.isFinite(w.angle) || !Number.isFinite(w.power) || Math.abs(w.angle) > 360 || w.power < 0 || w.power > 1) return 'none';
    const L = Sim.prepare(toLevel(b)), fly = (d) => Sim.simulate(L, w.angle + d, w.power).status === 'won';
    return !fly(0) ? 'none' : fly(-.05) && fly(.05) ? 'steady' : 'lucky';
  }

  // ---------- bytes
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function to64(bytes) { let s = '', n = 0, k = 0; for (const v of bytes) { n = (n << 8) | v; k += 8; while (k >= 6) { k -= 6; s += ABC[(n >> k) & 63]; } n &= (1 << k) - 1; } return k ? s + ABC[(n << (6 - k)) & 63] : s; }
  function from64(s) { const out = []; let n = 0, k = 0; for (const c of s) { n = (n << 6) | ABC.indexOf(c); k += 6; if (k >= 8) { k -= 8; out.push((n >> k) & 255); } n &= (1 << k) - 1; } return out; }
  function check(bytes) { let h = 0x811c9dc5; for (const v of bytes) { h ^= v; h = Math.imul(h, 0x01000193) >>> 0; } return [(h >>> 24) ^ ((h >>> 8) & 255), ((h >>> 16) & 255) ^ (h & 255)]; }

  function encode(board, aim) {
    const b = strict(board), [a, p] = steps(aim), o = [VERSION], put = (x, y) => o.push(x / STEP, y / STEP);
    put(b.start.x, b.start.y); put(b.beacon.x, b.beacon.y); o.push((b.hoops.length << 4) | b.parts.length);
    for (const h of b.hoops) { put(h.x, h.y); o.push((h.s << 4) | (h.a / TURN)); }
    for (const q of b.parts) { o.push(((q.a || 0) / TURN << 4) | KINDS.indexOf(q.k)); put(q.x, q.y); if (q.k === 'gate') put(q.x2, q.y2); }
    o.push((a >> 16) & 255, (a >> 8) & 255, a & 255, p >> 8, p & 255);
    const t = [...new TextEncoder().encode(b.title)]; o.push(t.length, ...t);
    return PREFIX + to64(o.concat(check(o)));
  }
  /* A pasted text or link: finds the one code in it. */
  function find(text) {
    const s = String(text == null ? '' : text).slice(0, 4000), m = /SH(\d{1,3})\.([A-Za-z0-9_-]+)/.exec(s);
    if (!m) throw bad(s.trim() ? 'There is no sky code in this text.' : 'Paste a code or a link first.');
    if (m[1] !== String(VERSION)) throw bad('This sky was made with another version of the game.');
    return m[0];
  }
  const damaged = () => bad('This code is cut short or damaged. Copy the whole code.');
  function decode(code) {
    if (typeof code !== 'string' || code.length > MAX_CODE) throw bad('This code is too long to be a sky.');
    if (!/^SH1\.[A-Za-z0-9_-]{24,}$/.test(code)) throw damaged();
    const all = from64(code.slice(PREFIX.length)), o = all.slice(0, -2), c = check(o);
    if (c[0] !== all[all.length - 2] || c[1] !== all[all.length - 1]) throw damaged();
    let i = 0; const next = () => { if (i >= o.length) throw damaged(); return o[i++]; }, spot = () => ({ x: next() * STEP, y: next() * STEP });
    if (next() !== VERSION) throw bad('This sky was made with another version of the game.');
    const raw = { start: spot(), beacon: spot(), hoops: [], parts: [] }, n = next(), nh = n >> 4, np = n & 15;
    if (nh < 1 || nh > MAX_HOOPS || np > MAX_PARTS) throw bad('This sky has too many pieces.');
    for (let k = 0; k < nh; k++) { const h = spot(), v = next(); raw.hoops.push({ x: h.x, y: h.y, a: (v & 15) * TURN, s: v >> 4 }); }
    for (let k = 0; k < np; k++) { const v = next(), q = Object.assign({ k: KINDS[v & 15] }, spot()); if (q.k === 'bar') q.a = (v >> 4) * TURN; if (q.k === 'gate') { const e = spot(); q.x2 = e.x; q.y2 = e.y; } raw.parts.push(q); }
    const aim = unstep(next() * 65536 + next() * 256 + next(), next() * 256 + next()), len = next(), t = []; if (len > TITLE * 4) throw damaged();
    for (let k = 0; k < len; k++) t.push(next());
    if (i !== o.length) throw damaged();
    try { raw.title = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(t)); } catch (e) { throw damaged(); }
    const b = strict(raw);
    // one sky, one code: anything that would not be written this way was not written by the game
    if (encode(b, aim) !== code) throw damaged();
    return { board: b, aim };
  }
  /* The whole gate for a code from anywhere: { ok, board, aim, code } or { ok: false, say }. */
  function open(text) {
    try {
      const code = find(text), d = decode(code);
      if (proves(d.board, d.aim) !== 'steady') return { ok: false, say: 'The solution that came with this sky does not work, so it cannot be played.' };
      return { ok: true, board: d.board, aim: d.aim, code };
    } catch (e) { return { ok: false, say: e.say || 'This code could not be read.' }; }
  }
  /* A finished sky and the flight that proved it: { ok, code } or { ok: false, why, say }. */
  function seal(board, shot) {
    try {
      const b = strict(board), w = roundAim(shot), p = proves(b, w);
      return p === 'steady' ? { ok: true, code: encode(b, w) } : { ok: false, why: p, say: p === 'lucky' ? 'That flight was a hair wide. Fly it once more, or give it a little more room.' : 'Fly this sky to the beacon first.' };
    } catch (e) { return { ok: false, why: 'board', say: e.say || 'This sky could not be kept.' }; }
  }

  // ---------- what this device keeps: apart from the campaign save, under its own key
  const KEY = 'starhoop.creator', MINE = 24, GOT = 40;
  const fresh = () => ({ v: 1, seen: false, draft: null, mine: [], got: [], done: {} });
  const whole = (v) => Number.isFinite(v) ? Math.max(0, Math.min(1e5, Math.floor(v))) : 0;
  function repair(raw) {
    const s = fresh(); if (!isObj(raw)) return s;
    const list = (l, cap) => { const seen = new Set(), out = [];
      for (const q of (Array.isArray(l) ? l : []).slice(0, 100)) { if (out.length >= cap) break; if (!isObj(q) || typeof q.code !== 'string' || seen.has(q.code)) continue; const r = open(q.code); if (!r.ok || r.code !== q.code) continue; seen.add(q.code); out.push({ code: q.code, best: whole(q.best), n: whole(q.n) }); }
      return out; };
    s.seen = raw.seen === true; s.mine = list(raw.mine, MINE); s.got = list(raw.got, GOT);
    for (const [k, v] of Object.entries(isObj(raw.done) ? raw.done : {})) if (/^e[1-9]$/.test(k) && whole(v)) s.done[k] = whole(v);
    try { if (raw.draft) s.draft = strict(raw.draft); } catch (e) { /* a damaged draft starts empty */ }
    return s;
  }

  return { VERSION, PREFIX, STEP, TURN, TITLE, MAX_CODE, SIZES, MAX_HOOPS, MAX_PARTS, KINDS, PIECES, AREA, KEY, MINE, GOT, blank, copy, cleanTitle, toLevel, pieces, at, same, placeError, setPlace, moveTo,
    count, canAdd, add, remove, turn, resize, strict, proves, roundAim, encode, decode, open, seal, repair, to64, from64, check };
});
