/* The Living Sky: a quiet place made of what the player has done. Finished constellations, Atlas
   fragments, Starforge artifacts and kept flights hang in one night sky; the player arranges them,
   listens to them, replays a flight, and may save a picture. A kept flight is only a board, an
   angle and a pull: the physics draws the same line from them every time. Nothing leaves the device. */
(function (root) {
  'use strict';
  const SH = root.SH;
  (SH.modes = SH.modes || []).push(function (host) {
    if (!SH.Flags.on('sky')) return;
    const OPENS = 10, { Side, Trials, Art, Sim, Meta } = SH, S = () => host.save.side.sky, room = host.$('skyroom'), TAU = Math.PI * 2;
    const SIZE = { c: .23, a: .25, f: .11, o: .17, s: .3 };       // share of the screen height at size 1
    // where new things settle, chosen so the first ones land in view
    const SPOTS = [[.5, .2], [.3, .36], [.7, .38], [.5, .52], [.2, .16], [.8, .15], [.14, .5], [.86, .54], [.36, .64], [.64, .66], [.07, .3], [.93, .32], [.22, .7], [.78, .74]];
    let cv, g, W = 0, H = 0, D = 1, world = 0, bg = null, fields = [], items = [], raf = 0, last = 0, t = 0, on = false, arranging = false, sel = null, press = null, replay = null, idle = 0;
    const cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1 }, glow = {}, reduced = () => host.R.reduced;
    let motes = [], meteor = null;

    // ---------- what the player owns
    function boardOf(id) { const n = id.slice(1), P = SH.PUZZLES; return id[0] === 'c' ? SH.LEVELS[n - 1] : (id[0] === 'o' ? P.OBSERVATORY : id[0] === 'a' ? P.ATLAS : P.FORGE).find((p) => p.id === id); }
    const boardFor = (q) => q.parts ? Side.withParts(boardOf(q.id), q.parts) : boardOf(q.id);
    const nameOf = (q) => (q.id[0] === 'c' ? 'Level ' + q.id.slice(1) + ' · ' : '') + boardOf(q.id).name;
    function owned() {
      const s = host.save, out = s.constellations.map((c) => ({ id: 'c:' + c, kind: 'c', at: c, name: 'The ' + Meta.CONSTELLATIONS[c].name, note: 'Ten levels, one shape' }));
      for (let w = 0; w < 4; w++) { const have = Side.fragmentsOf(s.side.atlas, w), n = have.filter(Boolean).length; if (n) out.push({ id: 'a:' + w, kind: 'a', at: w + 2, have, name: n === 7 ? Art.ATLAS[w].name : 'Fragments, ' + n + ' of 7', note: 'Celestial Atlas' }); }
      Object.keys(s.side.forge.done).forEach((id) => out.push({ id: 'f:' + id, kind: 'f', at: +id.slice(1), relic: id, name: Art.RELICS[id].name, note: 'Forged in ' + boardOf(id).name }));
      if (Object.keys(s.side.obs).length === 10) out.push({ id: 'o:ring', kind: 'o', at: 3, name: 'Observatory ring', note: 'Ten studies solved' });
      S().shots.forEach((q) => out.push({ id: 's:' + Side.shotKey(q), kind: 's', at: Math.round(Math.abs(q.angle) + q.power * 40) % 10, shot: q, name: nameOf(q), note: 'A flight you kept' }));
      return out;
    }
    /* New things find a place by themselves once. What the player put away stays away. */
    function settle() {
      const all = owned(), ids = new Set(all.map((o) => o.id)), s = S();
      s.put = s.put.filter((p) => ids.has(p.id));
      for (const o of all) { if (s.known.includes(o.id)) continue; s.known.push(o.id);
        const free = SPOTS.map((q) => ({ q, d: Math.min(9, ...s.put.map((p) => Math.hypot((p.x - q[0]) * 1.1, p.y - q[1]))) })), best = free.find((f) => f.d > .16);
        if (best) s.put.push({ id: o.id, x: best.q[0], y: best.q[1], k: 1 }); }
      s.known = s.known.filter((k) => ids.has(k)); host.persist();
      items = s.put.map((p) => Object.assign({ put: p, sprite: null }, all.find((o) => o.id === p.id)));
      listen();
    }
    function listen() { host.Audio.ambient(S().sound ? items.map((i) => ({ id: i.id, kind: i.kind, at: i.at })) : null, (id) => { glow[id] = 1; }); host.Audio.setMusic(S().sound); }

    // ---------- pictures of the elements
    function paintShot(c, q, size, quiet) { // in a box of size x size, the board as fine lines and the flight as light
      const L = Sim.prepare(boardFor(q)), path = Side.flightPath(Sim, boardOf(q.id) && boardFor(q), q.angle, q.power), k = size / 560;
      c.save(); c.translate(size / 2 - 180 * k, -62 * k); c.scale(k, k); c.globalAlpha = quiet ? .5 : .75; c.lineWidth = 1.6;
      L.planets.forEach((p) => { const gr = c.createRadialGradient(p.x - p.r * .3, p.y - p.r * .3, 1, p.x, p.y, p.r); gr.addColorStop(0, p.m < 0 ? '#cfeaff' : '#ffe3cf'); gr.addColorStop(1, p.kind === 'hole' ? '#0a0716' : p.m < 0 ? '#1f4fa8' : '#6b2f78'); c.fillStyle = gr; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); });
      L.hoops.forEach((h) => { c.save(); c.translate(h.x, h.y); c.rotate(h.a * Math.PI / 180); c.strokeStyle = '#ffb3dc'; c.beginPath(); c.ellipse(0, 0, h.w / 2, h.w * .13, 0, 0, TAU); c.stroke(); c.restore(); });
      L.bumpers.forEach((b) => { c.save(); c.translate(b.x, b.y); c.rotate((b.a || 0) * Math.PI / 180); c.strokeStyle = '#d9ff9e'; c.beginPath(); c.moveTo(-(b.len || 90) / 2, 0); c.lineTo((b.len || 90) / 2, 0); c.stroke(); c.restore(); });
      L.worms.forEach((w) => { c.strokeStyle = '#c9a2ff'; for (const [x, y] of [[w.ax, w.ay], [w.bx, w.by]]) { c.beginPath(); c.arc(x, y, w.r * .8, 0, TAU); c.stroke(); } });
      c.globalAlpha = 1; const colors = (Meta.TRAILS[q.trail] || Meta.TRAILS.comet).colors;
      c.strokeStyle = SH.Renderer.hexA(colors[0]).replace('A)', '.8)'); c.lineWidth = 1.8; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(path[0], path[1]); for (let i = 2; i < path.length; i += 2) (path.breaks.includes(i / 2) ? c.moveTo : c.lineTo).call(c, path[i], path[i + 1]); c.stroke();
      Trials.line(c, path, colors, 9); Art.sparkle(c, L.portal.x, L.portal.y, 13, 1); Art.sparkle(c, L.start.x, L.start.y, 7, .8);
      c.restore(); return { path, k };
    }
    function paintItem(c, o, size) {
      if (o.kind === 'a') return Art.atlas(c, +o.id.slice(2), size, o.have, { quiet: true });
      if (o.kind === 'f') return Art.relic(c, o.relic, size);
      if (o.kind === 's') return paintShot(c, o.shot, size);
      if (o.kind === 'o') { c.save(); c.translate(size / 2, size / 2); c.lineWidth = size * .012; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 1.05); c.strokeStyle = ['#ffe9ae', '#9fe9ff', '#d6c2ff'][i]; c.beginPath(); c.ellipse(0, 0, size * .43, size * .17, 0, 0, TAU); c.stroke(); c.restore(); } for (let i = 0; i < 10; i++) Art.sparkle(c, Math.cos(i * TAU / 10) * size * .43, Math.sin(i * TAU / 10) * size * .43, size * .025, .9); Art.sparkle(c, 0, 0, size * .09, 1); c.restore(); return; }
      const sh = host.SHAPES[o.at], P = host.skyPts(o.at, size), col = Meta.TRAILS[Meta.CONSTELLATIONS[o.at].trail].colors, a = col[1] === 'prism' ? '#e9f6ff' : col[0];
      c.save(); c.lineCap = 'round';
      for (const [w, al] of [[size * .035, .16], [size * .011, .85]]) { c.lineWidth = w; c.strokeStyle = SH.Renderer.hexA(a).replace('A)', al + ')'); c.beginPath(); sh.lines.forEach(([p, q]) => { c.moveTo(P[p][0], P[p][1]); c.lineTo(P[q][0], P[q][1]); }); c.stroke(); }
      P.forEach(([x, y], i) => Art.sparkle(c, x, y, size * (i % 3 ? .035 : .048), 1)); c.restore();
    }
    function sprite(o, size) {
      const px = Math.round(size * D), key = px + ':' + o.id; if (o.sprite && o.sprite.key === key) return o.sprite.cv;
      const s = document.createElement('canvas'), pad = Math.round(px * .12); s.width = s.height = px + pad * 2; const c = s.getContext('2d'); c.translate(pad, pad); c.scale(px / size, px / size); paintItem(c, o, size); o.sprite = { key, cv: s }; return s;
    }

    // ---------- the night itself, painted once per size
    function rng(seed) { let a = seed; return () => (a = (a * 48271) % 2147483647) / 2147483647; }
    function paintNight(c, w, h) {
      const r = rng(4711), gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#02030d'); gr.addColorStop(.42, '#0a0f33'); gr.addColorStop(.72, '#28205c'); gr.addColorStop(.88, '#6a3a78'); gr.addColorStop(1, '#c46a78'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) { const u = i / 25, x = w * (u * 1.2 - .1), y = h * (.62 - u * .5 + (r() - .5) * .12), rad = h * (.1 + r() * .16), q = c.createRadialGradient(x, y, 0, x, y, rad), hue = [[92, 120, 230], [170, 96, 210], [70, 160, 200]][i % 3]; q.addColorStop(0, `rgba(${hue},.11)`); q.addColorStop(1, `rgba(${hue},0)`); c.fillStyle = q; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 1500; i++) { const u = r(), v = (r() + r() + r() - 1.5) / 1.5; c.fillStyle = `rgba(${r() < .3 ? '255,226,214' : '214,228,255'},${(.08 + r() * .4) * (1 - Math.abs(v))})`; const s = h * (.0006 + r() * .0012); c.fillRect(w * (u * 1.2 - .1), h * (.62 - u * .5 + v * .17), s, s); }
      c.restore();
    }
    function paintStars(c, w, h, n, big, seed) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = Math.pow(r(), 1.25) * h * .86, s = h * big * (.4 + r() * .8); c.fillStyle = `rgba(${['255,255,255', '200,222,255', '255,226,205'][Math.floor(r() * 3)]},${.35 + r() * .6})`; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); if (big > .0013 && r() < .3) Art.sparkle(c, x, y, s * 3.4, .5); } }
    // three ridges, a small dome and someone at the telescope
    function paintLand(c, w, h) {
      const ridge = (base, amp, seed, color) => { const r = rng(seed), p = [r() * 9, r() * 9, r() * 9]; c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) { const u = x / h; c.lineTo(x, h * (base - amp * (.5 * Math.sin(u * 3.1 + p[0]) + .3 * Math.sin(u * 7.3 + p[1]) + .08 * Math.sin(u * 23 + p[2])))); } c.lineTo(w, h); c.fill(); return (x) => { const u = x / h; return h * (base - amp * (.5 * Math.sin(u * 3.1 + p[0]) + .3 * Math.sin(u * 7.3 + p[1]) + .08 * Math.sin(u * 23 + p[2]))); }; };
      ridge(.9, .035, 31, '#3a2a62'); const mist = c.createLinearGradient(0, h * .84, 0, h * .97); mist.addColorStop(0, 'rgba(255,190,190,0)'); mist.addColorStop(1, 'rgba(255,180,190,.2)'); c.fillStyle = mist; c.fillRect(0, h * .84, w, h * .16);
      ridge(.935, .04, 77, '#21183f'); const y = ridge(.965, .03, 13, '#0b0820'), u = h * .001, X = w * .67, Y = y(X) + 4 * u;
      c.fillStyle = '#0b0820'; c.fillRect(X - 26 * u, Y - 26 * u, 52 * u, 40 * u); c.beginPath(); c.arc(X, Y - 26 * u, 27 * u, Math.PI, 0); c.fill();
      c.save(); c.translate(X, Y - 28 * u); c.rotate(-.75); c.fillStyle = '#17113a'; c.fillRect(6 * u, -5 * u, 40 * u, 10 * u); c.restore();
      c.fillStyle = '#ffcf7a'; c.shadowColor = '#ffb347'; c.shadowBlur = 14 * u; c.fillRect(X - 5 * u, Y - 14 * u, 10 * u, 15 * u); c.shadowBlur = 0;
      const F = w * .36, G = y(F) + 2 * u; c.fillStyle = '#0b0820'; c.beginPath(); c.arc(F, G - 31 * u, 5.4 * u, 0, TAU); c.fill(); c.beginPath(); c.moveTo(F - 5 * u, G); c.lineTo(F - 5 * u, G - 21 * u); c.quadraticCurveTo(F, G - 28 * u, F + 5 * u, G - 21 * u); c.lineTo(F + 6 * u, G); c.fill();
      c.strokeStyle = '#0b0820'; c.lineWidth = 2.2 * u; c.beginPath(); c.moveTo(F + 20 * u, G - 22 * u); c.lineTo(F + 13 * u, G + 2 * u); c.moveTo(F + 20 * u, G - 22 * u); c.lineTo(F + 28 * u, G + 2 * u); c.stroke(); c.lineWidth = 5.4 * u; c.beginPath(); c.moveTo(F + 9 * u, G - 19 * u); c.lineTo(F + 33 * u, G - 36 * u); c.stroke();
      const r = rng(5); for (let i = 0; i < 26; i++) { const x = r() * w; if (Math.abs(x - X) < 60 * u || Math.abs(x - F) < 60 * u) continue; const q = y(x), s = (18 + r() * 26) * u; c.fillStyle = '#0b0820'; c.beginPath(); c.moveTo(x, q - s); c.lineTo(x + s * .26, q + 3 * u); c.lineTo(x - s * .26, q + 3 * u); c.fill(); }
    }
    const layer = (w, h, fn) => { const c = document.createElement('canvas'); c.width = Math.round(w * D); c.height = Math.round(h * D); const x = c.getContext('2d'); x.scale(D, D); fn(x, w, h); return { cv: c, w, h }; };
    function build() {
      D = Math.min(2, root.devicePixelRatio || 1); W = innerWidth; H = innerHeight; world = Math.max(W, H * .8); cv.width = Math.round(W * D); cv.height = Math.round(H * D);
      const m = 40; bg = layer(world + m * 2, H + m * 2, paintNight);
      fields = [[150, .0010, .35, 9], [90, .0015, .6, 21]].map(([n, b, k, seed]) => Object.assign(layer(world + m * 2, H + m * 2, (c, w, h) => paintStars(c, w, h, Math.round(n * world / H), b, seed)), { k }));
      fields.land = layer(world + m * 2, H + 14, (c, w, h) => { paintLand(c, w, h - 14); c.fillStyle = '#0b0820'; c.fillRect(0, h - 15, w, 15); });
      motes = Array.from({ length: reduced() ? 0 : 26 }, (_, i) => ({ x: Math.random() * world, y: Math.random() * H, s: .6 + Math.random() * 1.3, p: i * 2.4, v: 3 + Math.random() * 6 }));
      items.forEach((i) => (i.sprite = null)); clampCam();
    }
    const depth = (o) => .82 + (o.at % 4) * .08;      // nearer things move a little more with the camera
    const sizeOf = (o) => SIZE[o.kind] * H * o.put.k;
    const placeOf = (o) => ({ x: o.put.x * world, y: o.put.y * H });
    // world to screen, with the camera centred on the middle of the world
    const onScreen = (x, y, k) => ({ x: W / 2 + (x - world / 2 - cam.x * k) * cam.z, y: H / 2 + (y - H / 2 - cam.y * k) * cam.z });
    function clampCam() { const lim = (world - W) / 2 + (cam.tz - 1) * W * .5; cam.tx = Math.max(-lim, Math.min(lim, cam.tx)); cam.ty = Math.max(-H * .4 * (cam.tz - 1) - 1, Math.min(H * .4 * (cam.tz - 1) + 1, cam.ty)); }

    function frame(now) {
      if (!on) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; t += dt; idle += dt;
      const e = reduced() ? 1 : 1 - Math.pow(.02, dt); cam.x += (cam.tx - cam.x) * e; cam.y += (cam.ty - cam.y) * e; cam.z += (cam.tz - cam.z) * e;
      const sway = reduced() || press ? 0 : Math.sin(t / 9) * 7, rise = reduced() || press ? 0 : Math.cos(t / 13) * 4;
      g.setTransform(D, 0, 0, D, 0, 0);
      const lay = (l, k) => { const z = 1 + (cam.z - 1) * k, w = l.w * z, h = l.h * z; g.drawImage(l.cv, W / 2 - w / 2 - (cam.x + sway) * k * z, (l === fields.land ? H + 12 - h + (cam.z - 1) * H * .12 * k : H / 2 - h / 2) - (cam.y + rise) * k * z, w, h); };
      lay(bg, .12); fields.forEach((l) => lay(l, l.k));
      if (!reduced()) shootingStar(dt);
      items.forEach((o) => { const p = placeOf(o), d = depth(o), s = sizeOf(o), q = onScreen(p.x - sway * (d - .6), p.y - rise * (d - .6) + (reduced() ? 0 : Math.sin(t * .5 + o.at * 1.7) * 2.5), d), z = s * cam.z, im = sprite(o, s), gl = glow[o.id] || 0, big = z * 1.24;
        if (q.x + z < -40 || q.x - z > W + 40) return;
        if (gl > 0) { glow[o.id] = Math.max(0, gl - dt / 2.6); g.globalCompositeOperation = 'lighter'; const r = z * .62, rg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); rg.addColorStop(0, `rgba(190,215,255,${.2 * gl})`); rg.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = rg; g.fillRect(q.x - r, q.y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
        g.globalAlpha = sel && sel !== o ? .5 : .9 + gl * .1; g.drawImage(im, q.x - big / 2, q.y - big / 2, big, big); g.globalAlpha = 1;
        if (arranging) { g.setLineDash([4, 6]); g.strokeStyle = sel === o ? 'rgba(255,224,138,.95)' : 'rgba(190,210,255,.35)'; g.lineWidth = sel === o ? 2 : 1; g.beginPath(); g.arc(q.x, q.y, z * .56, 0, TAU); g.stroke(); g.setLineDash([]); }
        if (replay && replay.o === o) fly(q, z, dt); });
      g.fillStyle = 'rgba(255,240,220,.8)'; motes.forEach((m) => { m.y -= m.v * dt; m.x += Math.sin(t * .4 + m.p) * 4 * dt; if (m.y < -5) { m.y = H + 5; m.x = Math.random() * world; } const q = onScreen(m.x, m.y, 1.25); g.globalAlpha = (.22 + .2 * Math.sin(t + m.p)) * Math.min(1, m.y / H * 1.6); g.beginPath(); g.arc(q.x, q.y, m.s, 0, TAU); g.fill(); }); g.globalAlpha = 1;
      lay(fields.land, 1.12);
      room.classList.toggle('calm', idle > 5 && !arranging && !sel);
    }
    function shootingStar(dt) {
      if (!meteor) { meteor = { wait: 9 + Math.random() * 12 }; }
      if (meteor.wait > 0) { meteor.wait -= dt; if (meteor.wait <= 0) Object.assign(meteor, { x: W * (.1 + Math.random() * .5), y: H * (.05 + Math.random() * .25), k: 0 }); return; }
      meteor.k += dt / 1.3; if (meteor.k >= 1) { meteor = null; return; }
      const e = meteor.k, x = meteor.x + e * W * .55, y = meteor.y + e * H * .16, pts = []; for (let i = 0; i < 12; i++) pts.push(x - (11 - i) * W * .016, y - (11 - i) * H * .0047);
      const c = host.R.trail; SH.Renderer.ribbon(g, pts, 3, SH.Renderer.hexA(c[0]), SH.Renderer.hexA(c[1] === 'prism' ? '#9fb4ff' : c[1]), Math.sin(e * Math.PI) * .8, false, 0);
    }
    // the kept flight again: a comet along the same path, inside its picture in the sky
    function fly(q, z, dt) {
      const r = replay; r.k = Math.min(1.25, r.k + dt / r.len); const n = r.path.length / 2, i = Math.min(n - 1, Math.floor(Math.min(1, r.k) * n)), k = z / 560, from = Math.max(0, i - 26), cut = Math.max(0, ...r.path.breaks.filter((b) => b <= i));
      g.save(); g.translate(q.x - 180 * k, q.y - z / 2 - 62 * k); g.scale(k, k); const pts = r.path.slice(Math.max(from, cut) * 2, (i + 1) * 2), c = (Meta.TRAILS[r.o.shot.trail] || Meta.TRAILS.comet).colors;
      if (pts.length > 5 && r.k <= 1) SH.Renderer.ribbon(g, pts, 22, SH.Renderer.hexA(c[0]), SH.Renderer.hexA(c[1] === 'prism' ? '#9fb4ff' : c[1]), 1, false, 0);
      Art.sparkle(g, r.path[i * 2], r.path[i * 2 + 1], r.k > 1 ? 16 + (r.k - 1) * 120 : 11, r.k > 1 ? Math.max(0, 1 - (r.k - 1) * 4) : 1); g.restore();
      while (r.hoops.length && r.hoops[0] <= r.k) { r.hoops.shift(); host.Audio.hoop(r.n++); }
      if (r.k >= 1.25) { replay = null; host.Audio.star(2); }
    }
    function startReplay(o) {
      const L = Sim.prepare(boardFor(o.shot)), path = Side.flightPath(Sim, L, o.shot.angle, o.shot.power), res = Sim.simulate(L, o.shot.angle, o.shot.power, { events: true }), n = path.length / 2, m = path.length / 2;
      const hoops = L.hoops.map((h) => { let b = 0, bd = 1e9; for (let i = 0; i < m; i++) { const d = Math.hypot(path[i * 2] - h.x, path[i * 2 + 1] - h.y); if (d < bd) { bd = d; b = i; } } return b / n; }).sort((a, b) => a - b);
      replay = { o, path, k: 0, n: 0, len: Math.max(1.1, res.t * 1.15), hoops }; host.act('living sky', 'done');
    }

    // ---------- hands
    const hit = (x, y) => items.slice().reverse().find((o) => { const p = placeOf(o), q = onScreen(p.x, p.y, depth(o)); return Math.hypot(q.x - x, q.y - y) < Math.max(26, sizeOf(o) * cam.z * .46); });
    function down(e) { if (press) return; idle = 0; host.Audio.init(); const o = hit(e.clientX, e.clientY); press = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: cam.tx, cy: cam.ty, o, px: o && o.put.x, py: o && o.put.y, moved: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } }
    function move(e) {
      if (!press || e.pointerId !== press.id) return; const dx = e.clientX - press.x, dy = e.clientY - press.y; if (!press.moved && Math.hypot(dx, dy) < 6) return; press.moved = true; idle = 0;
      if (arranging && press.o) { if (sel !== press.o) pick(press.o); press.o.put.x = Math.max(.04, Math.min(.96, press.px + dx / cam.z / world)); press.o.put.y = Math.max(.06, Math.min(.84, press.py + dy / cam.z / H)); }
      else { cam.tx = press.cx - dx / cam.z; cam.ty = press.cy - dy / cam.z; clampCam(); }
    }
    function up(e) { if (!press || e.pointerId !== press.id) return; const p = press; press = null; if (p.moved) { if (arranging && p.o) host.persist(); return; } if (p.o) { host.Audio.soft(); pick(p.o); } else pick(null); }
    function look(o) { if (!o) { cam.tz = 1; cam.ty = 0; clampCam(); return; } const p = placeOf(o), d = depth(o); cam.tz = arranging ? 1 : Math.max(1, Math.min(1.9, H * .42 / sizeOf(o))); if (arranging) return; cam.tx = (p.x - world / 2) / d; cam.ty = (p.y - H * .44) / d; const lim = (world - W) / 2 + W * .5; cam.tx = Math.max(-lim, Math.min(lim, cam.tx)); }
    function pick(o) { sel = o; replay = null; if (o) glow[o.id] = 1; look(o); bar(); }

    // ---------- the few controls
    function bar() {
      const b = room.querySelector('.sk-bar'), s = S(); room.classList.toggle('arranging', arranging);
      const btn = (id, label, aria) => '<button id="' + id + '"' + (aria ? ' aria-label="' + aria + '"' : '') + '>' + label + '</button>';
      if (arranging) {
        const away = owned().filter((o) => !s.put.some((p) => p.id === o.id));
        b.innerHTML = '<div class="sk-tray">' + (away.length ? away.map((o, i) => '<button data-i="' + i + '" aria-label="Hang ' + o.name + '"><canvas aria-hidden="true"></canvas></button>').join('') : '<p>' + (items.length ? 'Everything you have earned is hanging here.' : 'Finish a constellation or keep a flight to begin.') + '</p>') + '</div><div class="sk-row">' +
          (sel ? btn('sk-less', '−', 'Smaller') + btn('sk-more', '+', 'Larger') + btn('sk-away', 'Put away') : '<span>Drag things where you like them</span>') + btn('sk-ok', 'Done') + '</div>';
        b.querySelectorAll('[data-i]').forEach((x) => { const o = away[+x.dataset.i], c = Art.fit(x.querySelector('canvas')); paintItem(c.g, o, c.w); x.onclick = () => { host.Audio.tap(); s.put.push({ id: o.id, x: Math.max(.08, Math.min(.92, .5 + cam.x / world)), y: .4, k: 1 }); host.persist(); refresh(); pick(items.find((q) => q.id === o.id)); }; });
        const scale = (f) => { sel.put.k = Math.max(.5, Math.min(1.8, +(sel.put.k * f).toFixed(3))); host.persist(); };
        host.on('sk-less', () => scale(1 / 1.15)); host.on('sk-more', () => scale(1.15)); host.on('sk-away', () => { s.put = s.put.filter((p) => p !== sel.put); host.persist(); sel = null; refresh(); bar(); }); host.on('sk-ok', () => { arranging = false; pick(null); });
      } else if (sel) {
        b.innerHTML = '<div class="sk-name"><b>' + sel.name + '</b><em>' + sel.note + '</em></div><div class="sk-row">' + (sel.kind === 's' ? btn('sk-fly', 'Replay') + btn('sk-pic', 'Save picture') + btn('sk-del', 'Let go') : '') + btn('sk-off', 'Whole sky') + '</div>';
        host.on('sk-fly', () => startReplay(sel)); host.on('sk-pic', () => picture(sel)); host.on('sk-off', () => pick(null)); host.on('sk-del', letGo);
      } else {
        b.innerHTML = '<div class="sk-row">' + btn('sk-arr', 'Arrange') + btn('sk-pic', 'Save picture') + '</div>' + (items.length ? '' : '<p>Your sky is waiting. Keep a flight after a win and it will hang here.</p>');
        host.on('sk-arr', () => { arranging = true; pick(null); }); host.on('sk-pic', () => picture(null));
      }
    }
    function letGo() {
      const o = sel; host.openCard('<h2>Let this flight go?</h2><p>' + o.name + ' leaves your sky. Your level progress stays.</p><div class="btns"><button class="btn primary" id="sk-keep">Keep it</button><button class="btn" id="sk-yes">Let it go</button></div>');
      host.on('sk-keep', host.closeCard); host.on('sk-yes', () => { S().shots = S().shots.filter((q) => q !== o.shot); sel = null; host.persist(); host.closeCard(); refresh(); pick(null); });
    }
    function refresh() { const old = items; settle(); items.forEach((i) => { const o = old.find((q) => q.id === i.id); if (o) i.sprite = o.sprite; }); }

    // ---------- a picture to keep, made on this device and saved only when the player asks
    function still(o) {
      const w = o ? 1600 : Math.round(2400 * world / H), h = o ? 2000 : 2400, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      paintNight(x, w, h); paintStars(x, w, h, Math.round(260 * w / h), .0011, 9); paintStars(x, w, h, Math.round(120 * w / h), .0016, 21);
      if (o) { x.save(); x.translate(w * .5 - h * .4, h * .06); paintShot(x, o.shot, h * .8); x.restore(); }
      else items.forEach((i) => { const s = SIZE[i.kind] * h * i.put.k; x.save(); x.translate(i.put.x * w - s / 2, i.put.y * h - s / 2); paintItem(x, i, s); x.restore(); });
      paintLand(x, w, h); x.textAlign = 'center'; x.fillStyle = 'rgba(255,246,236,.92)'; x.font = '700 ' + Math.round(h * .017) + 'px ui-rounded, system-ui, sans-serif'; x.fillText(o ? o.name : 'My Living Sky', w / 2, h * .977); x.fillStyle = 'rgba(255,246,236,.6)'; x.font = '600 ' + Math.round(h * .0115) + 'px ui-rounded, system-ui, sans-serif'; x.fillText('S T A R H O O P', w / 2, h * .991);
      return c;
    }
    function picture(o) {
      host.openCard('<h2>Your picture</h2><p class="sub">Making it on this device</p>');
      setTimeout(() => still(o).toBlob((blob) => {
        if (!blob) { host.openCard('<h2>No picture this time</h2><p>This browser could not make the image.</p><div class="btns"><button class="btn primary" id="b-close">Close</button></div>'); host.on('b-close', host.closeCard); return; }
        const url = URL.createObjectURL(blob), name = (o ? 'starhoop-flight-' + o.shot.id : 'my-living-sky') + '.png';
        host.openCard('<h2>Your picture</h2><img class="sk-img" id="sk-img" alt="' + (o ? o.name : 'Your Living Sky') + '" src="' + url + '"><p class="note">It stays on this device unless you share it yourself.</p><div class="btns"><a class="btn primary" id="sk-save" download="' + name + '" href="' + url + '">Save picture</a><button class="btn" id="b-close">Back to the sky</button></div>');
        host.on('b-close', () => { host.closeCard(); URL.revokeObjectURL(url); });
      }, 'image/png'), 60);
    }

    // ---------- coming and going
    function open() {
      host.act('living sky', 'open'); host.goAway(); S().seen = true; on = true; arranging = false; sel = null; press = null; replay = null; idle = 0; Object.assign(cam, { x: 0, y: 0, z: reduced() ? 1 : 1.12, tx: 0, ty: 0, tz: 1 });
      room.innerHTML = '<canvas id="sk-cv" role="img" aria-label="Your night sky"></canvas><header><button class="icon-btn" id="sk-back" aria-label="Back"><i class="ic-back"></i></button><button class="icon-btn" id="sk-sound"></button></header><div class="sk-bar"></div>';
      cv = room.querySelector('#sk-cv'); g = cv.getContext('2d'); cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { press = null; });
      const snd = room.querySelector('#sk-sound'), label = () => { snd.textContent = S().sound ? '♪' : '♪̸'; snd.classList.toggle('off', !S().sound); snd.setAttribute('aria-label', S().sound ? 'Sky sounds on' : 'Sky sounds off'); }; label();
      snd.onclick = () => { S().sound = !S().sound; host.persist(); label(); listen(); };
      host.on('sk-back', close); build(); settle(); bar(); last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function close() { on = false; cancelAnimationFrame(raf); host.Audio.ambient(null); host.Audio.setMusic(host.save.settings.music !== false); bg = null; fields = []; items = []; room.innerHTML = ''; host.goHome(); }
    addEventListener('resize', () => { if (on) build(); });

    /* The one new thing on a win card: keep this flight. Offered, never done by itself. */
    host.winExtras.push((el, q) => {
      if (!el || host.save.unlocked <= OPENS) return; const shot = Object.assign({ trail: host.save.trail }, q), key = Side.shotKey(shot), has = () => S().shots.some((s) => Side.shotKey(s) === key);
      el.innerHTML = '<button class="keep" id="t-keep">✦ Keep this flight in my sky</button>'; const b = el.firstChild, set = (text) => { b.textContent = text; b.disabled = true; }; if (has()) return set('✦ This flight is in your sky');
      b.onclick = () => { if (S().shots.length >= Side.SHOT_CAP) return set('Your sky holds ' + Side.SHOT_CAP + ' flights. Let one go first'); S().shots.push(Side.cleanShots([shot])[0]); host.persist(); host.act('living sky', 'start'); host.Audio.star(1); host.buzz(10); set('✦ Kept in your sky'); };
    });
    host.extras.push(() => { const isOpen = host.save.unlocked > OPENS; return { id: 'sky', name: 'Living Sky', open: isOpen, near: host.save.unlocked >= OPENS - 1, ready: false, running: false, fresh: !S().seen, sub: isOpen ? 'Your own night' : 'After level ' + OPENS, bar: 0, go: open }; });
    SH.LivingSky = { open, close, picture, still, items: () => items.map((o) => { const p = placeOf(o), q = onScreen(p.x, p.y, depth(o)); return { id: o.id, kind: o.kind, x: q.x, y: q.y, put: Object.assign({}, o.put) }; }), glow: () => Object.keys(glow).length };
  });
})(typeof self !== 'undefined' ? self : this);
