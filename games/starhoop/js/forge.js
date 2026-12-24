/* Starforge: the player moves a few parts of the sky, then lets the ordinary physics answer.
   Twelve boards and a free forge. Arranging and flying cost nothing. A solved board keeps an
   artifact; each finished group gives a new trail. Rules for placing parts: js/side.js. */
(function (root) {
  'use strict';
  const SH = root.SH;
  (SH.modes = SH.modes || []).push(function (host) {
    if (!SH.Flags.on('forge')) return;
    const OPENS = 24, { Side, Trials, Art, Meta } = SH, LIST = SH.PUZZLES.FORGE, S = () => host.save.side.forge, $ = host.$;
    const TIERS = [['First parts', 1, 'jade'], ['Working pairs', 2, 'dusk'], ['Open sky', 3, 'starlight']];
    const done = (p) => S().done[p.id], tierDone = (t) => LIST.filter((p) => p.tier === t).every(done);
    // a board opens after the one before it; the last four intro boards open the free forge
    const isOpen = (i) => i === 0 || !!done(LIST[i - 1]) || !!done(LIST[i]);
    // the free forge has one hoop and a beacon, so there is always something to aim at
    const SAND = { id: 'sand', name: 'Free forge', start: { x: 180, y: 585 }, portal: { x: 180, y: 118, r: 34 }, hoops: [{ x: 180, y: 216, a: 0, w: 110 }] };

    let base = null, parts = [], sel = -1, hold = null, fresh = [], t = 0, isSand = false;
    const rebuild = () => host.trialLevel(Side.withParts(base, parts));

    function open() {
      host.act('starforge', 'open'); S().seen = true; host.persist();
      const n = LIST.filter(done).length, sandOpen = tierDone(1);
      const html = TIERS.map(([name, tier, trail]) => { const row = LIST.filter((p) => p.tier === tier), k = row.filter(done).length;
        return '<section class="tier"><header><h2>' + name + '</h2><span>' + (k === row.length ? Meta.TRAILS[trail].name + ' trail earned' : k + ' of ' + row.length + ' · ' + Meta.TRAILS[trail].name + ' trail') + '</span></header><div class="relics">' +
          row.map((p) => { const i = LIST.indexOf(p), r = done(p); return '<button class="relic' + (r ? ' done' : '') + '" data-i="' + i + '"' + (isOpen(i) ? '' : ' disabled') + '><canvas aria-hidden="true"></canvas><b>' + p.name + '</b><em>' + (r ? Art.RELICS[p.id].name : isOpen(i) ? 'Ready' : 'After ' + LIST[i - 1].name) + '</em></button>'; }).join('') + '</div></section>'; }).join('');
      host.openSheet('Starforge', '<p class="lead">Move the sky, then let go. Arranging and flying are free, as often as you like.</p><div class="sh-count"><b>' + n + '</b> of 12 artifacts</div>' + html +
        '<button class="btn sand" id="fg-sand"' + (sandOpen ? '' : ' disabled') + '>Free forge<small>' + (sandOpen ? 'Your parts, your sky, no goal' : 'Opens after the four first parts') + '</small></button>' + (SH.Creator ? '<button class="btn sand" id="fg-make">Creator<small>Make a whole sky and send it to a friend</small></button>' : ''), host.goHome, (el) => {
        el.querySelectorAll('.relic').forEach((b) => { const p = LIST[+b.dataset.i], c = Art.fit(b.querySelector('canvas')); c.g.translate((c.w - c.h) / 2, 0); Art.relic(c.g, p.id, c.h, done(p) ? 1 : .16); b.onclick = () => { host.Audio.tap(); play(+b.dataset.i); }; });
        host.on('fg-sand', sandbox); host.on('fg-make', () => SH.Creator.open());
      });
    }

    // ---------- the board
    function start(level, list, o) {
      base = level; parts = list.map(Side.snap); fresh = list; sel = o.sand ? -1 : 0; hold = null; isSand = !!o.sand;
      host.startTrial({ level: Side.withParts(base, parts), seed: o.seed, title: 'Starforge', name: level.name, mark: '⬡', tip: o.tip || '', sight: 1.45, leave: o.leave, onWin: o.onWin, grab, draw, onLaunch: () => tools(false), onMiss: () => tools(true) });
      tools(true); host.layout(); host.fitBoard();
    }
    function play(i) {
      const p = LIST[i]; host.act('starforge', 'start');
      Trials.meetFirst(p, 'Starforge', open, () => start(p, done(p) && done(p).parts ? done(p).parts : p.parts, { seed: 71 + i, leave: open, tip: p.say || 'Move the glowing parts. More than one arrangement works.', onWin: (w) => win(i, w) }));
    }
    function win(i, w) {
      tools(false);
      const p = LIST[i], tier = TIERS[p.tier - 1], had = tierDone(p.tier), used = parts.map((q) => Object.assign({}, q));
      const res = Side.record(S().done, p.id, { flights: w.flights, centre: w.perfects, angle: w.angle, power: w.power, parts: used }), whole = !had && tierDone(p.tier);
      if (whole && !host.save.trails.includes(tier[2])) host.save.trails.push(tier[2]);
      host.persist(); host.act('starforge', 'done');
      const mine = p.answer.every((a) => used.some((q) => q.type === a.type && Math.hypot(q.x - a.x, q.y - a.y) < 40));
      const next = LIST[i + 1], tr = Meta.TRAILS[tier[2]];
      Trials.solved({ kicker: res.first ? 'Artifact forged' : 'Solved again', title: res.first ? Art.RELICS[p.id].name : p.name, sub: mine ? 'The sky held together.' : 'An arrangement of your own.',
        art: '<div class="figure small"><canvas id="fg-art" aria-hidden="true"></canvas></div>', rows: [['Flights this visit', w.flights], ['Your best', res.r.best === 1 ? 'First flight' : res.r.best + ' flights']],
        extra: whole ? '<div class="prize" role="status"><b>' + tr.name + ' trail</b><small>Choose it here or in Settings</small></div>' : '', shot: { id: p.id, angle: w.angle, power: w.power, parts: used },
        onMount: (c) => { const m = Art.fit(c.querySelector('#fg-art')); m.g.translate((m.w - m.h) / 2, 0); Art.relic(m.g, p.id, m.h); },
        buttons: [next ? ['fg-next', 'Next: ' + next.name, () => play(i + 1), 'primary'] : ['fg-list', 'Back to the Starforge', open, 'primary'], whole ? ['fg-trail', 'Use the ' + tr.name + ' trail', () => { host.save.trail = tier[2]; host.persist(); host.setTrail(); document.getElementById('fg-trail').disabled = true; document.getElementById('fg-trail').textContent = tr.name + ' trail in use'; }] : ['fg-again', 'Arrange it again', () => play(i)], next ? ['fg-list', 'Starforge', open] : null].filter(Boolean) });
      if (whole) host.Audio.unlock();
    }
    function sandbox() {
      host.act('starforge', 'start');
      start(SAND, S().sand.length ? S().sand : [{ type: 'anchor', x: 96, y: 336 }], { sand: true, seed: 97, leave: () => { keep(); open(); }, tip: 'Add up to six parts. Tap one to turn or remove it.',
        onWin: (w) => { keep(); host.openCard('<p class="kicker">Free forge</p><h2>It flies</h2><p>Your sky is kept as you left it.</p><div id="t-more"></div><div class="btns"><button class="btn primary" id="fg-on">Keep forging</button><button class="btn" id="fg-list">Starforge</button></div>'); host.on('fg-on', sandbox); host.on('fg-list', open); } });
    }
    const keep = () => { if (isSand) { S().sand = parts.map((q) => Object.assign({}, q)); host.persist(); } };

    // ---------- tools: turn, remove, add, start again
    function tools(on) {
      const el = $('g-tools'); el.classList.toggle('on', on); if (!on) return;
      const p = parts[sel], icon = { anchor: '●', crystal: '◆', bar: '╱' };
      el.innerHTML = (isSand && !p ? ['anchor', 'crystal', 'bar'].map((k) => '<button data-add="' + k + '" aria-label="Add a ' + Side.PARTS[k].name.toLowerCase() + '"' + (parts.length >= 6 ? ' disabled' : '') + '><i class="' + k + '">' + icon[k] + '</i>Add</button>').join('') : '') +
        (p && p.type === 'bar' ? '<button data-turn="-1" aria-label="Turn left">↺</button><button data-turn="1" aria-label="Turn right">↻</button>' : '') +
        (isSand && p ? '<button data-del aria-label="Remove this part">✕</button><button data-off aria-label="Done with this part">✓</button>' : '') + (!isSand ? '<button data-reset aria-label="Put the parts back">Reset</button>' : '');
      el.querySelectorAll('button').forEach((b) => b.onclick = (e) => { e.stopPropagation(); if (!host.ready) return; host.Audio.tap();
        if (b.dataset.turn) turn(+b.dataset.turn);
        else if (b.dataset.add) { const q = Side.nearestFree(base, parts, parts.length, { type: b.dataset.add, x: 180, y: 348, a: 0 }); if (q) { parts.push(q); sel = parts.length - 1; rebuild(); keep(); tools(true); } }
        else if ('del' in b.dataset) { parts.splice(sel, 1); sel = -1; rebuild(); keep(); tools(true); }
        else if ('off' in b.dataset) { sel = -1; tools(true); }
        else { parts = LIST.find((q) => q.id === base.id).parts.map(Side.snap); sel = 0; rebuild(); tools(true); } });
    }
    function turn(dir) {
      const p = parts[sel]; if (!p || p.type !== 'bar') return;
      // turning in a tight place: skip the angles that would touch something
      for (let k = 1; k < 12; k++) { const q = Side.snap(Object.assign({}, p, { a: p.a + dir * k * Side.PARTS.bar.turn })); if (!Side.placeError(base, parts, sel, q)) { parts[sel] = q; rebuild(); keep(); return; } }
      host.toast('No room to turn here', 1500);
    }

    // ---------- moving a part: the finger covers it, so the part rides a little above a touch
    const world = (e) => host.R.toWorld(e.clientX, e.clientY);
    function grab(e) {
      const w = world(e), reach = Math.max(30, 26 / host.R.s); let best = -1, bd = 1e9;
      parts.forEach((p, i) => { let d = Math.hypot(p.x - w.x, p.y - w.y);
        if (p.type === 'bar') { const c = Math.cos(p.a * Math.PI / 180), s = Math.sin(p.a * Math.PI / 180), u = Math.max(-48, Math.min(48, (w.x - p.x) * c + (w.y - p.y) * s)); d = Math.hypot(w.x - p.x - c * u, w.y - p.y - s * u); }
        if (d < reach && d < bd) { bd = d; best = i; } });
      if (best < 0) return false;
      const p = parts[best]; sel = best; hold = { id: e.pointerId, i: best, dx: p.x - w.x, dy: p.y - w.y, from: Object.assign({}, p), at: { x: p.x, y: p.y }, lift: 0, touch: e.pointerType !== 'mouse', sx: e.clientX, sy: e.clientY, moved: false };
      try { host.canvas.setPointerCapture(e.pointerId); } catch (x) { /* the pointer is already gone */ }
      $('g-tip').classList.remove('on'); host.Audio.soft(); host.buzz(8); tools(true); return true;
    }
    function move(e) {
      if (!hold || e.pointerId !== hold.id) return;
      if (!hold.moved && Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy) < 5) return;
      hold.moved = true; if (hold.touch) hold.lift = Math.min(34 / host.R.s, hold.lift + 6);
      const w = world(e), p = parts[hold.i]; hold.at = { x: w.x + hold.dx, y: w.y + hold.dy - hold.lift };
      const q = Side.snap(Object.assign({}, p, hold.at)); hold.err = Side.placeError(base, parts, hold.i, q); hold.to = q;
    }
    function drop(e) {
      if (!hold || e.pointerId !== hold.id) return;
      const h = hold; hold = null; if (!h.moved || !h.to) return;
      const q = Side.nearestFree(base, parts, h.i, h.to); parts[h.i] = q || h.from;
      if (h.err) host.toast(h.err + '. Moved to the nearest free place', 1900);
      host.Audio.soft(); host.buzz(10); rebuild(); keep(); tools(true);
    }
    const cancel = (e) => { if (hold && e.pointerId === hold.id) hold = null; };
    host.canvas.addEventListener('pointermove', move); host.canvas.addEventListener('pointerup', drop); host.canvas.addEventListener('pointercancel', cancel);
    // the same on a keyboard: Tab picks a part (T too), arrows with Alt move it, Q and E turn it
    addEventListener('keydown', (e) => {
      if (!host.trial || host.trial.title !== 'Starforge' || !host.ready || !parts.length || $('card').classList.contains('on')) return;
      const k = e.key.toLowerCase(), step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (k === 't') { sel = (sel + 1) % parts.length; tools(true); }
      else if (k === 'q' || k === 'e') turn(k === 'q' ? -1 : 1);
      else if (e.altKey && step && parts[sel]) { e.preventDefault(); e.stopImmediatePropagation(); for (let n = 1; n < 30; n++) { const p = parts[sel], q = Side.snap(Object.assign({}, p, { x: p.x + step[0] * n * Side.SNAP, y: p.y + step[1] * n * Side.SNAP })); if (!Side.placeError(base, parts, sel, q)) { parts[sel] = q; rebuild(); keep(); break; } } }
    }, true);

    // ---------- marks on the board: which parts move, where the held part will stand
    function draw(R, dt) {
      t += dt; if (host.flying) return;
      const g = R.g; g.save(); g.setTransform(R.dpr * R.s, 0, 0, R.dpr * R.s, R.dpr * R.ox, R.dpr * R.oy);
      const ring = (p, r, color, w) => { g.strokeStyle = color; g.lineWidth = w; if (p.type === 'bar') { g.save(); g.translate(p.x, p.y); g.rotate((p.a || 0) * Math.PI / 180); g.beginPath(); g.roundRect ? g.roundRect(-56, -14, 112, 28, 14) : g.rect(-56, -14, 112, 28); g.stroke(); g.restore(); } else { g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); } };
      if (hold && hold.moved) { // the snapping grid shows only while a part is held
        g.fillStyle = 'rgba(170,220,255,.22)'; const Z = Side.ZONE; for (let x = Z.x0; x <= Z.x1; x += 24) for (let y = Z.y0; y <= Z.y1; y += 24) { const d = Math.hypot(x - hold.at.x, y - hold.at.y); if (d < 110) { g.globalAlpha = 1 - d / 110; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } } g.globalAlpha = 1;
      }
      parts.forEach((p, i) => { const r = p.type === 'anchor' ? 31 : 28, held = hold && hold.moved && hold.i === i;
        g.setLineDash([5, 5]); g.lineDashOffset = R.reduced ? 0 : -t * 8; ring(p, r, held ? 'rgba(200,220,255,.3)' : i === sel ? 'rgba(255,224,138,.95)' : 'rgba(143,232,255,.6)', i === sel ? 2 : 1.4); g.setLineDash([]);
        if (held && hold.to) { const q = hold.to, c = hold.err ? '255,120,140' : '125,255,200'; ring(q, r, 'rgba(' + c + ',.95)', 2.6); g.fillStyle = 'rgba(' + c + ',.2)'; if (q.type === 'bar') { g.save(); g.translate(q.x, q.y); g.rotate((q.a || 0) * Math.PI / 180); g.fillRect(-48, -5, 96, 10); g.restore(); } else { g.beginPath(); g.arc(q.x, q.y, r - 6, 0, 7); g.fill(); } } });
      g.restore();
    }

    host.extras.push(() => { const n = LIST.filter(done).length, on = host.save.unlocked > OPENS;
      return { id: 'forge', name: 'Starforge', open: on, near: host.save.unlocked >= OPENS - 1, ready: false, running: n > 0 && n < 12, fresh: n === 0 && !S().seen,
        sub: on ? n + ' of 12 artifacts' : 'After level ' + OPENS, bar: n / 12, go: open }; });
    // for the tests: the parts as they stand, and where they are on screen
    SH.Forge = { open, play, sandbox, parts: () => parts.map((p) => Object.assign({ sx: host.worldToScreen(p.x, p.y).x, sy: host.worldToScreen(p.x, p.y).y }, p)), OPENS };
  });
})(typeof self !== 'undefined' ? self : this);
