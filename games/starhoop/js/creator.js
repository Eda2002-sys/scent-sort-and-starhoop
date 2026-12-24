/* Starforge Creator: arrange a sky, fly it to the beacon, name it, send it as a code.
   What a sky may contain and how a code is read: js/skycode.js. Names and codes are only ever
   put on the page as text, never as markup. */
(function (root) {
  'use strict';
  const SH = root.SH;
  (SH.modes = SH.modes || []).push(function (host) {
    if (!SH.Flags.on('creator')) return;
    const OPENS = 24, { SkyCode: C, Side, Trials } = SH, $ = host.$, LIST = SH.SKIES || [];
    let store; try { store = C.repair(JSON.parse(localStorage.getItem(C.KEY))); } catch (e) { store = C.repair(null); }
    const keep = () => { try { localStorage.setItem(C.KEY, JSON.stringify(store)); return true; } catch (e) { return false; } };
    const isOpen = () => host.save.unlocked > OPENS, pieceOpen = (k) => host.save.unlocked > C.PIECES[k].opens;
    const read = (code) => { const r = C.open(code); return r.ok ? r : null; };
    const flown = (n) => n === 1 ? 'Solved first flight' : 'Best: ' + n + ' flights';
    // the flag travels with the link only while the mode is in development
    const linkOf = (code) => location.href.split(/[?#]/)[0] + '?flags=creator:1#sky=' + code;
    const text = (el, s) => { if (el) el.textContent = s; };

    // ---------- the list
    const tile = (kind, i, cls, sub) => '<button class="study' + (cls ? ' done' : '') + '" data-kind="' + kind + '" data-i="' + i + '"><canvas aria-hidden="true"></canvas><b></b><em>' + sub + '</em></button>';
    function open() {
      host.act('creator', 'open'); store.seen = true; keep();
      const can = isOpen(), sub = (q, none) => q.best ? flown(q.best) : none;
      host.openSheet('Starforge Creator', '<p class="lead">Arrange a sky of your own, fly it once to prove it, then send it to a friend as a code.</p>' +
        '<div class="cr-top"><button class="btn primary" id="cr-new"' + (can ? '' : ' disabled') + '>' + (store.draft ? 'Continue your sky' : 'Make a sky') + (can ? '' : '<small>Opens after level ' + OPENS + '</small>') + '</button><button class="btn" id="cr-in">Open a code</button></div>' +
        (store.mine.length ? '<section class="tier"><header><h2>Your skies</h2><span>' + store.mine.length + ' of ' + C.MINE + '</span></header><div class="studies">' + store.mine.map((q, i) => tile('mine', i, true, 'Made by you')).join('') + '</div></section>' : '') +
        (store.got.length ? '<section class="tier"><header><h2>Sent to you</h2><span>' + store.got.length + ' of ' + C.GOT + '</span></header><div class="studies">' + store.got.map((q, i) => tile('got', i, q.best, sub(q, 'Not solved yet'))).join('') + '</div></section>' : '') +
        '<section class="tier"><header><h2>Examples</h2><span>Made in this editor</span></header><div class="studies">' + LIST.map((c, i) => tile('ex', i, store.done['e' + (i + 1)], store.done['e' + (i + 1)] ? flown(store.done['e' + (i + 1)]) : 'Not solved yet')).join('') + '</div></section>', host.goHome, (el) => {
        el.querySelectorAll('.study').forEach((b) => { const e = entry(b.dataset.kind, +b.dataset.i); text(b.querySelector('b'), e.name); Trials.picture(b.querySelector('canvas'), e.level, { seed: e.seed }); b.onclick = () => { host.Audio.tap(); detail(e); }; });
        host.on('cr-new', () => edit(store.draft || C.blank())); host.on('cr-in', () => ask(''));
      });
    }
    function entry(kind, i) {
      const q = kind === 'ex' ? { code: LIST[i] } : store[kind][i], r = read(q.code);
      return { kind, i, q, code: q.code, board: r.board, aim: r.aim, name: r.board.title || 'Untitled sky', level: C.toLevel(r.board), seed: 40 + C.check([...q.code].map((c) => c.charCodeAt(0)))[0] % 60 };
    }
    const picture = (c, e, path) => Trials.picture(c.querySelector('#cr-pic'), e.level, { seed: e.seed, path });
    const PLATE = '<div class="plate"><canvas id="cr-pic" aria-hidden="true"></canvas></div>';

    function detail(e, news) {
      const mine = e.kind === 'mine';
      host.openCard('<p class="kicker">' + (news || { mine: 'Your sky', got: 'Sent to you', ex: 'Example' }[e.kind]) + '</p><h2 id="cr-name"></h2>' + PLATE + '<div class="btns"><button class="btn primary" id="cr-play">Play</button><div class="btns two"><button class="btn" id="cr-share">Share</button>' +
        (isOpen() ? '<button class="btn" id="cr-copy">Change a copy</button>' : '') + '</div>' + (e.kind === 'ex' ? '' : '<button class="btn" id="cr-del">Remove</button>') + '<button class="btn" id="b-close">Back</button></div>', (c) => { text(c.querySelector('#cr-name'), e.name); picture(c, e); });
      host.on('cr-play', () => play(e)); host.on('cr-share', () => share(e)); host.on('b-close', open);
      host.on('cr-copy', () => { const go = () => edit(Object.assign(C.copy(e.board), { title: '' })); if (!store.draft) return go(); confirm('Leave the sky you are making?', 'Your unfinished sky is replaced by this copy.', 'Use the copy', go, () => detail(e, news)); });
      host.on('cr-del', () => confirm('Remove this sky?', mine ? 'Codes you already sent keep working.' : 'You can open its code again later.', 'Remove', () => { store[e.kind].splice(e.i, 1); keep(); open(); }, () => detail(e, news)));
    }
    function confirm(title, say, yes, go, back) {
      host.openCard('<h2>' + title + '</h2><p>' + say + '</p><div class="btns"><button class="btn primary" id="cr-no">Keep it</button><button class="btn" id="cr-yes">' + yes + '</button></div>');
      host.on('cr-no', back); host.on('cr-yes', go);
    }

    // ---------- playing a finished sky
    function play(e) {
      host.act('creator', 'start'); ed = null;
      host.startTrial({ level: e.level, seed: e.seed, title: 'Creator', name: e.name, mark: '✎', tip: 'Light every hoop in one flight, then reach the beacon.', sight: 1.45, leave: open, onWin: (w) => {
        const first = e.kind === 'ex' ? !store.done['e' + (e.i + 1)] : !e.q.best;
        if (e.kind === 'ex') { const k = 'e' + (e.i + 1); store.done[k] = Math.min(store.done[k] || 1e5, w.flights); } else { e.q.n++; e.q.best = Math.min(e.q.best || 1e5, w.flights); }
        keep(); host.act('creator', 'done');
        const best = e.kind === 'ex' ? store.done['e' + (e.i + 1)] : e.q.best;
        Trials.solved({ kicker: first ? 'Sky solved' : 'Solved again', title: '<span id="cr-name"></span>', art: PLATE, rows: [['Flights this visit', w.flights], ['Your best', best === 1 ? 'First flight' : best + ' flights']],
          onMount: (c) => { text(c.querySelector('#cr-name'), e.name); picture(c, e, w.path); },
          buttons: [['cr-list', 'Back to the Creator', open, 'primary'], ['cr-again', 'Fly it again', () => play(e)], ['cr-share', 'Share', () => share(e)]] });
      } });
    }

    // ---------- sending and opening
    function share(e) {
      const link = linkOf(e.code);
      host.openCard('<p class="kicker">Share</p><h2 id="cr-name"></h2><p>Send the link, or the code alone. It holds the sky, its name and the flight that proves it, and nothing about you.</p><textarea class="cr-code" id="cr-code" readonly rows="4" aria-label="Sky code"></textarea><p class="cr-say" id="cr-say" role="status"></p>' +
        '<div class="btns">' + (navigator.share ? '<button class="btn primary" id="cr-send">Send</button>' : '') + '<div class="btns two"><button class="btn' + (navigator.share ? '' : ' primary') + '" id="cr-link">Copy link</button><button class="btn" id="cr-only">Copy code</button></div><button class="btn" id="b-close">Done</button></div>', (c) => { text(c.querySelector('#cr-name'), e.name); c.querySelector('#cr-code').value = e.code; });
      const box = $('cr-code'), say = (s) => text($('cr-say'), s); box.onfocus = () => box.select();
      const copy = async (s, what) => {
        let ok = false; try { await navigator.clipboard.writeText(s); ok = true; } catch (x) { box.value = s; box.focus(); box.select(); try { ok = document.execCommand('copy'); } catch (y) { /* shown below */ } box.value = e.code; }
        say(ok ? what + ' copied' : 'Copying is blocked here. Hold the code above to copy it.'); };
      host.on('cr-link', () => copy(link, 'Link')); host.on('cr-only', () => copy(e.code, 'Code')); host.on('b-close', open);
      host.on('cr-send', () => navigator.share({ title: 'Starhoop', text: 'Can you fly my sky?', url: link }).catch(() => {}));
    }
    function ask(before, why) {
      host.openCard('<h2>Open a code</h2><p>Paste a sky code or a whole link.</p><textarea class="cr-code" id="cr-code" rows="4" maxlength="4000" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="Sky code or link" aria-describedby="cr-say"></textarea><p class="cr-say bad" id="cr-say" role="alert"></p><div class="btns"><button class="btn primary" id="cr-go">Open the sky</button><button class="btn" id="b-close">Back</button></div>',
        (c) => { c.querySelector('#cr-code').value = before || ''; text(c.querySelector('#cr-say'), why || ''); });
      typing($('cr-code')); host.on('b-close', open);
      host.on('cr-go', () => { const say = take($('cr-code').value); if (say) { text($('cr-say'), say); host.Audio.soft(); } });
    }
    /* Checks a code from outside, keeps it and shows it. Returns a sentence when it cannot. */
    function take(raw) {
      const r = C.open(raw); if (!r.ok) return r.say;
      for (const kind of ['mine', 'got']) { const i = store[kind].findIndex((q) => q.code === r.code); if (i >= 0) { detail(entry(kind, i), 'You have this sky'); return ''; } }
      const ex = LIST.indexOf(r.code); if (ex >= 0) { detail(entry('ex', ex)); return ''; }
      if (store.got.length >= C.GOT) return 'You keep ' + C.GOT + ' skies already. Remove one first.';
      store.got.unshift({ code: r.code, best: 0, n: 0 }); keep(); detail(entry('got', 0), 'A sky for you'); return '';
    }
    // letters typed in a field are not game keys
    const typing = (el) => { el.onkeydown = (e) => e.stopPropagation(); };

    // ---------- the editor. ed: { b: the sky, sel: the picked piece, hold: the piece under the finger }
    let ed = null, t = 0;
    function edit(board) {
      host.act('creator', 'start'); ed = { b: C.copy(board), sel: null, hold: null }; store.draft = ed.b; keep();
      const tip = 'Drag any piece. Tap one to turn or remove it. Pull from empty space to fly.';
      host.startTrial({ level: C.toLevel(ed.b), seed: 41, title: 'Creator', name: 'Your sky', mark: '✎', tip, sight: 1.45, leave: () => { ed = null; open(); }, onWin: named, grab, draw, onLaunch: () => { $('g-tools').classList.remove('on'); }, onMiss: tools });
      tools();
    }
    function change(b, ref) { if (!b) return false; ed.b = b; if (ref !== undefined) ed.sel = ref; store.draft = b; keep(); host.trialLevel(C.toLevel(b)); tools(); return true; }
    function named(w) {
      const shot = { angle: w.angle, power: w.power }, r = C.seal(ed.b, shot), full = store.mine.length >= C.MINE; $('g-tools').classList.remove('on');
      if (!r.ok) { host.openCard('<h2>Almost</h2><p>' + r.say + '</p><div class="btns"><button class="btn primary" id="cr-on">Back to the sky</button></div>'); return host.on('cr-on', () => edit(ed.b)); }
      host.openCard('<p class="kicker">It flies</p><h2>Name your sky</h2><p>You proved it can be solved, so it can be kept and shared.</p><input class="cr-title" id="cr-title" maxlength="' + C.TITLE + '" placeholder="Untitled sky" autocomplete="off" aria-label="Name of the sky" aria-describedby="cr-say"><p class="cr-say" id="cr-say" role="status"></p><div class="btns"><button class="btn primary" id="cr-save"' + (full ? ' disabled' : '') + '>Keep this sky</button><button class="btn" id="cr-on">Keep arranging</button></div>',
        (c) => { text(c.querySelector('#cr-say'), full ? 'You keep ' + C.MINE + ' skies already. Remove one first.' : 'Up to ' + C.TITLE + ' letters, numbers and spaces'); });
      const box = $('cr-title'); typing(box); box.value = ed.b.title;
      host.on('cr-on', () => edit(ed.b));
      host.on('cr-save', () => {
        const s = C.seal(Object.assign(C.copy(ed.b), { title: C.cleanTitle(box.value) }), shot); if (!s.ok) return text($('cr-say'), s.say);
        if (!store.mine.some((q) => q.code === s.code)) store.mine.unshift({ code: s.code, best: w.flights, n: 1 });
        store.draft = null; ed = null; if (!keep()) return text($('cr-say'), 'This browser does not let the game save. Copy the code from Share.');
        host.act('creator', 'done'); host.Audio.unlock(); share(entry('mine', store.mine.findIndex((q) => q.code === s.code)));
      });
    }

    function tools() {
      if (!ed) return; const el = $('g-tools'), p = ed.sel && C.at(ed.b, ed.sel), k = p && p.k; el.classList.add('on');
      const turns = k === 'hoop' || k === 'bar', gone = p && ed.sel[0] === 'part' || (k === 'hoop' && ed.b.hoops.length > 1);
      el.innerHTML = (turns ? '<button data-turn="-1" aria-label="Turn left">↺</button><button data-turn="1" aria-label="Turn right">↻</button>' : '') + (k === 'hoop' ? '<button data-size aria-label="Change the size of the hoop">Size</button>' : '') +
        (gone ? '<button data-del aria-label="Remove this piece">✕</button>' : '') + (turns || gone ? '' : '<button data-add>Add</button><button data-clear>Clear</button>');
      el.querySelectorAll('button').forEach((b) => b.onclick = (e) => { e.stopPropagation(); if (!host.ready) return; host.Audio.tap();
        if (b.dataset.turn) turn(+b.dataset.turn);
        else if ('size' in b.dataset) change(C.resize(ed.b, ed.sel)) || host.toast('No room for another size here', 1600);
        else if ('del' in b.dataset) change(C.remove(ed.b, ed.sel), null);
        else if ('add' in b.dataset) choose();
        else confirm('Clear this sky?', 'The board goes back to one hoop and a beacon.', 'Clear', () => edit(C.blank()), () => host.closeCard()); });
    }
    const turn = (dir) => { if (!ed.sel) return; const b = C.turn(ed.b, ed.sel, dir); if (!change(b)) host.toast('No room to turn here', 1500); };
    function choose() {
      const kinds = ['hoop', 'anchor', 'crystal', 'bar', 'rock', 'gate', 'cloud'], P = Object.assign({ hoop: { name: 'Hoop', say: 'Has to be lit', max: C.MAX_HOOPS, opens: 0 } }, C.PIECES);
      host.openCard('<h2>Add a piece</h2><p class="sub">' + ed.b.parts.length + ' of ' + C.MAX_PARTS + ' pieces, ' + ed.b.hoops.length + ' of ' + C.MAX_HOOPS + ' hoops</p><div class="cr-pick">' + kinds.map((k) => { const p = P[k], ok = k === 'hoop' || pieceOpen(k), can = ok && C.canAdd(ed.b, k);
        return '<button data-k="' + k + '"' + (can ? '' : ' disabled') + '><canvas aria-hidden="true"></canvas><span><b>' + p.name + '</b><em>' + (ok ? (C.canAdd(ed.b, k) ? p.say : 'No more fit in one sky') : 'After level ' + p.opens) + '</em></span></button>'; }).join('') + '</div><div class="btns"><button class="btn" id="b-close">Back</button></div>', (c) => {
        c.querySelectorAll('.cr-pick button').forEach((b) => { icon(b.querySelector('canvas'), b.dataset.k); b.onclick = () => { host.Audio.tap(); host.closeCard(); const r = C.add(ed.b, b.dataset.k); if (r) change(r.board, r.ref); else host.toast('No room left for this piece', 1800); }; }); });
      host.on('b-close', host.closeCard);
    }
    // each piece drawn by the board's own renderer, alone on an empty sky
    let ib = null, ir = null;
    function icon(cv, k) {
      if (!ib) { ib = document.createElement('canvas'); ib.style.cssText = 'position:fixed;left:-999px;top:0;width:360px;height:640px'; document.body.appendChild(ib); ir = new SH.Renderer(ib); ir.resize(0, 0); }
      const o = { k, x: 180, y: 320, a: k === 'bar' ? 150 : undefined, x2: 180, y2: -400 }, L = C.toLevel({ start: { x: -300, y: -300 }, beacon: { x: -300, y: -300 }, hoops: k === 'hoop' ? [{ x: 180, y: 320, a: 0, s: 1 }] : [], parts: k === 'hoop' ? [] : [o] });
      ir.setLevel(L, 7); ir.time = 1; ir.frame({ ghosts: [] }, 0);
      const d = ir.dpr, half = k === 'hoop' || k === 'cloud' || k === 'bar' ? 62 : 38; cv.width = cv.height = 88; cv.getContext('2d').drawImage(ib, (180 - half) * d, (320 - half) * d, half * 2 * d, half * 2 * d, 0, 0, 88, 88);
    }

    // ---------- moving a piece: the finger covers it, so the piece rides a little above a touch
    const far = (q, w) => { const len = q.k === 'hoop' ? C.SIZES[q.o.s] : q.k === 'bar' ? Side.PARTS.bar.len : 0; if (!len) return q.k === 'cloud' ? Math.max(0, Math.hypot(q.o.x - w.x, q.o.y - w.y) - 14) + 1 : Math.hypot(q.o.x - w.x, q.o.y - w.y);
      const c = Math.cos(q.o.a * Math.PI / 180), s = Math.sin(q.o.a * Math.PI / 180), u = Math.max(-len / 2, Math.min(len / 2, (w.x - q.o.x) * c + (w.y - q.o.y) * s)); return Math.hypot(w.x - q.o.x - c * u, w.y - q.o.y - s * u); };
    const world = (e) => host.R.toWorld(e.clientX, e.clientY);
    function grab(e) {
      if (!ed || ed.hold) return !!ed;
      const w = world(e), reach = Math.max(28, 26 / host.R.s); let best = null, bd = reach;
      for (const q of C.pieces(ed.b)) { const d = far(q, w); if (d < bd) { bd = d; best = q; } }
      if (!best) { if (ed.sel) { ed.sel = null; tools(); } return false; }   // empty space: this is a pull
      ed.sel = best.ref; ed.hold = { id: e.pointerId, ref: best.ref, dx: best.o.x - w.x, dy: best.o.y - w.y, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse', lift: 0, moved: false };
      try { host.canvas.setPointerCapture(e.pointerId); } catch (x) { /* the pointer is already gone */ }
      $('g-tip').classList.remove('on'); host.Audio.soft(); host.buzz(8); tools(); return true;
    }
    host.canvas.addEventListener('pointermove', (e) => {
      const h = ed && ed.hold; if (!h || e.pointerId !== h.id) return;
      if (!h.moved && Math.hypot(e.clientX - h.sx, e.clientY - h.sy) < 5) return;
      h.moved = true; if (h.touch) h.lift = Math.min(34 / host.R.s, h.lift + 6);
      const w = world(e); h.at = { x: w.x + h.dx, y: w.y + h.dy - h.lift }; h.to = C.setPlace(C.copy(ed.b), h.ref, h.at.x, h.at.y); h.err = C.placeError(h.to, h.ref);
    });
    host.canvas.addEventListener('pointerup', (e) => {
      const h = ed && ed.hold; if (!h || e.pointerId !== h.id) return; ed.hold = null; if (!h.moved) return;
      const b = h.err ? C.moveTo(ed.b, h.ref, h.at.x, h.at.y) : h.to; if (h.err) host.toast(h.err + (b ? '. Moved to the nearest free place' : ''), 1900);
      host.Audio.soft(); host.buzz(10); change(b);
    });
    host.canvas.addEventListener('pointercancel', (e) => { if (ed && ed.hold && e.pointerId === ed.hold.id) ed.hold = null; });
    // the same on a keyboard: T picks a piece, arrows with Alt move it, Q and E turn it, S sizes a hoop, Delete removes
    addEventListener('keydown', (e) => {
      if (!ed || !host.ready || $('card').classList.contains('on') || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase(), all = C.pieces(ed.b), step = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k], me = ed.sel && C.at(ed.b, ed.sel);
      if (k === 't') { const i = all.findIndex((q) => C.same(q.ref, ed.sel)); ed.sel = all[(i + 1) % all.length].ref; tools(); }
      else if (k === 'escape') { ed.sel = null; tools(); }
      else if (!me) return;
      else if (k === 'q' || k === 'e') turn(k === 'q' ? -1 : 1);
      else if (k === 's' && me.k === 'hoop') change(C.resize(ed.b, ed.sel));
      else if ((k === 'delete' || k === 'backspace')) change(C.remove(ed.b, ed.sel), null);
      else if (e.altKey && step) { for (let n = 1; n < 40; n++) { const c = C.setPlace(C.copy(ed.b), ed.sel, me.o.x + step[0] * n * C.STEP, me.o.y + step[1] * n * C.STEP), o = C.at(c, ed.sel).o; if ((o.x !== me.o.x || o.y !== me.o.y) && !C.placeError(c, ed.sel)) { change(c); break; } } }
      else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);

    // ---------- marks on the board: the picked piece, and where the held piece will stand
    function draw(R, dt) {
      t += dt; if (!ed || host.flying) return;
      const g = R.g, h = ed.hold && ed.hold.moved ? ed.hold : null; g.save(); g.setTransform(R.dpr * R.s, 0, 0, R.dpr * R.s, R.dpr * R.ox, R.dpr * R.oy);
      const ring = (q, color, w, fill) => { const len = q.k === 'hoop' ? C.SIZES[q.o.s] : q.k === 'bar' ? 96 : 0; g.strokeStyle = color; g.lineWidth = w; g.beginPath();
        if (len) { g.save(); g.translate(q.o.x, q.o.y); g.rotate(q.o.a * Math.PI / 180); const y = q.k === 'hoop' ? len * .17 + 10 : 14; g.roundRect ? g.roundRect(-len / 2 - 10, -y, len + 20, y * 2, y) : g.rect(-len / 2 - 10, -y, len + 20, y * 2); g.stroke(); if (fill) { g.fillStyle = fill; g.fill(); } g.restore(); }
        else { g.arc(q.o.x, q.o.y, { start: 32, beacon: 40, anchor: 31, crystal: 28, rock: 26, gate: 34, cloud: 58 }[q.k], 0, 7); g.stroke(); if (fill) { g.fillStyle = fill; g.fill(); } } };
      if (h) { // the grid shows only while a piece is held
        g.fillStyle = 'rgba(170,220,255,.22)'; for (let x = 36; x <= 324; x += 24) for (let y = 108; y <= 588; y += 24) { const d = Math.hypot(x - h.at.x, y - h.at.y); if (d < 110) { g.globalAlpha = 1 - d / 110; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } } g.globalAlpha = 1;
        const c = h.err ? '255,120,140' : '125,255,200'; ring(C.at(h.to, h.ref), 'rgba(' + c + ',.95)', 2.6, 'rgba(' + c + ',.16)');
      }
      if (ed.sel) { const q = C.at(ed.b, ed.sel); g.setLineDash([5, 5]); g.lineDashOffset = R.reduced ? 0 : -t * 8; if (q) ring(q, h ? 'rgba(200,220,255,.3)' : 'rgba(255,224,138,.95)', 2); g.setLineDash([]); }
      g.restore();
    }

    host.extras.push(() => { const n = store.mine.length, on = isOpen();
      return { id: 'creator', name: 'Creator', open: on, near: host.save.unlocked >= OPENS - 1, ready: false, running: !!store.draft, fresh: !store.seen, sub: on ? (n ? n + (n === 1 ? ' sky' : ' skies') + ' made' : 'Make a sky, share it') : 'After level ' + OPENS, bar: Math.min(1, n / 5), go: open }; });
    // a link with a sky in it opens on that sky, for a new player too: playing needs no progress
    const fromLink = () => { const m = /[#&]sky=([^&]*)/.exec(location.hash); if (!m) return false; history.replaceState(null, '', location.pathname + location.search); open(); const say = take(m[1]); if (say) ask('', say); return true; };
    host.boot.push(fromLink); addEventListener('hashchange', () => { if (!host.flying) fromLink(); });
    SH.Creator = { open, edit, play: (kind, i) => play(entry(kind, i)), take, store: () => store, board: () => ed && ed.b, at: () => ed ? C.pieces(ed.b).map((q) => Object.assign({ ref: q.ref, k: q.k }, q.o, (({ x, y }) => ({ sx: x, sy: y }))(host.worldToScreen(q.o.x, q.o.y)))) : [], OPENS };
  });
})(typeof self !== 'undefined' ? self : this);
