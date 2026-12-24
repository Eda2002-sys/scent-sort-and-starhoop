/* Celestial Motion (experimental): a sky that moves by a rule the player can read before flying.
   Three mechanics: hoops on orbits, planets that pulse in beats, stars that change a second piece.
   Not a reflex game: the sky waits while the player aims, and the launch moment is set with a slider.
   The movement itself is in js/sim.js, the boards in js/motionboards.js (made by tools/motion-bake.js). */
(function (root) {
  'use strict';
  const SH = root.SH;
  (SH.modes = SH.modes || []).push(function (host) {
    if (!SH.Flags.on('motion')) return;
    const OPENS = 20, KEY = 'starhoop.motion', { Sim, Trials } = SH, $ = host.$, LIST = SH.MOTION, TAU = Math.PI * 2, DEG = Math.PI / 180;
    const KINDS = [['orbit', 'Orbital Gates', 'Hoops that go round. Choose the moment.', '◌'], ['pulse', 'Gravity Pulses', 'Planets that pull in beats. Choose which beats you meet.', '◉'], ['switch', 'Celestial Switches', 'A star you fly through changes something else.', '✦']];
    // its own small save: a list of solved boards, checked when it is read
    const done = {}; try { const raw = JSON.parse(localStorage.getItem(KEY)) || {}; for (const b of LIST) if (raw.done && Number.isFinite(raw.done[b.id]) && raw.done[b.id] >= 1) done[b.id] = Math.min(9999, Math.floor(raw.done[b.id])); } catch (e) { /* damaged or blocked: starts empty */ }
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, done })); } catch (e) { /* this visit only */ } };
    const of = (mech, tier) => LIST.filter((b) => b.mech === mech && (!tier || b.tier === tier)), introsDone = (mech) => of(mech, 'intro').every((b) => done[b.id]);
    const isOpen = (b) => { if (done[b.id]) return true; const row = of(b.mech, b.tier), i = row.indexOf(b); return (b.tier === 'intro' || introsDone(b.mech)) && (i === 0 || !!done[row[i - 1].id]); };
    const still = (b, n) => Sim.view(Sim.prepare(b), n == null ? b.witness.clock : n, null);

    function open() {
      host.act('motion', 'open');
      host.openSheet('Celestial Motion', '<p class="lead">The sky moves, always by the same rule. It waits while you aim, so there is no rush. Flights are free.</p>' + KINDS.map(([mech, name, say]) => { const all = of(mech);
        return '<section class="tier"><header><h2>' + name + '</h2><span>' + all.filter((b) => done[b.id]).length + ' of ' + all.length + '</span></header><p class="mo-say">' + say + '</p><div class="studies mo">' + all.map((b) => '<button class="study' + (done[b.id] ? ' done' : '') + '" data-id="' + b.id + '"' + (isOpen(b) ? '' : ' disabled') + '><canvas aria-hidden="true"></canvas><b>' + b.name + '</b><em>' + (done[b.id] ? (done[b.id] === 1 ? 'First flight' : 'Best: ' + done[b.id] + ' flights') : isOpen(b) ? 'Ready' : b.tier === 'adv' && !introsDone(mech) ? 'After the first three' : 'After the one before') + '</em></button>').join('') + '</div></section>'; }).join(''), host.goHome, (el) => {
        el.querySelectorAll('.study').forEach((t) => { const b = LIST.find((q) => q.id === t.dataset.id); Trials.picture(t.querySelector('canvas'), still(b), { seed: 60 + LIST.indexOf(b), path: null }); t.onclick = () => { host.Audio.tap(); play(b); }; });
      });
    }

    // ---------- the sky's own clock, in physics steps. It runs while the player watches, waits while they aim.
    let B = null, clock = 0, paused = false, slow = false, t = 0, last = null;
    const bar = document.createElement('div'); bar.id = 'g-moment'; bar.className = 'moment'; $('hud').appendChild(bar);
    const whole = () => ((Math.floor(clock) % B.cycle) + B.cycle) % B.cycle, secs = (n) => (n * Sim.DT).toFixed(1) + ' s';
    function play(b) {
      B = b; clock = 0; paused = host.R.reduced; slow = false; last = null; host.act('motion', 'start');
      host.startTrial({ level: b, seed: 60 + LIST.indexOf(b), title: 'Motion', name: b.name, mark: KINDS.find((k) => k[0] === b.mech)[3], tip: b.say || (b.cycle ? 'Choose a moment, then pull.' : 'The lines show what each star changes. Plan the whole flight, then pull.'), sight: b.tier === 'intro' ? 2.4 : 1.3, pad: b.cycle ? 64 : 0,
        leave: () => { shut(); open(); }, before, draw, onLaunch: () => { last = b.cycle ? whole() : 0; bar.classList.remove('on'); $('g-tools').classList.remove('on'); },
        onMiss: () => { clock = last; paused = true; show(); }, onWin: (w) => win(b, w) });
      show();
    }
    const shut = () => { B = null; bar.classList.remove('on'); $('g-tools').classList.remove('on'); };
    function show() {
      const T = $('g-tools'); T.classList.add('on');
      T.innerHTML = '<button id="mo-slow" aria-pressed="' + slow + '">' + (slow ? 'Slow: on' : 'Slow flight') + '</button>';
      T.firstChild.onclick = (e) => { e.stopPropagation(); if (!host.ready) return; host.Audio.tap(); slow = !slow; host.trial.slow = slow; show(); if (slow) host.toast('Half speed. The flight itself stays the same', 1900); };
      host.trial.slow = slow;
      bar.classList.toggle('on', !!B.cycle); if (!B.cycle) return;
      const p = (B.planets || []).find((q) => q.pulse), stripes = p ? 'linear-gradient(90deg,' + p.pulse.seq.map((s, i, a) => { const c = 'rgba(255,214,110,' + (.12 + s * .75) + ')'; return c + ' ' + (i / a.length * 100).toFixed(1) + '%,' + c + ' ' + ((i + 1) / a.length * 100 - 1).toFixed(1) + '%'; }).join(',') + ')' : 'linear-gradient(90deg,rgba(125,255,224,.25),rgba(125,255,224,.6))';
      bar.innerHTML = '<button id="mo-play"></button><label><span class="mo-l">Launch moment</span><input id="mo-at" type="range" min="0" max="' + (B.cycle - 1) + '" step="1" style="--track:' + stripes + '"></label><output id="mo-out"></output>';
      $('mo-at').oninput = () => { if (!host.ready) return; moment(+$('mo-at').value); };
      $('mo-play').onclick = (e) => { e.stopPropagation(); if (!host.ready) return; host.Audio.tap(); paused = !paused; if (!paused && host.aim) host.dropAim(); stamp(true); };
      stamp(true);
    }
    // the physics gets the new moment before the aim is drawn again
    function moment(n) { clock = n; paused = true; host.board.clock = whole(); stamp(true); host.reaim(); }
    let shown = -1;
    function stamp(force) {
      const n = whole(), b = $('mo-play'); if (!b || (!force && Math.abs(n - shown) < 6)) return; shown = n;
      $('mo-at').value = n; $('mo-out').textContent = secs(n); $('mo-at').setAttribute('aria-valuetext', secs(n) + ' into the round');
      const held = paused || !!host.aim; b.textContent = held ? '▶' : '❚❚'; b.setAttribute('aria-label', held ? 'Let the sky move' : 'Hold the sky still');
    }
    // comma and full stop move the moment from a keyboard
    addEventListener('keydown', (e) => { if (!B || !B.cycle || !host.ready || $('card').classList.contains('on') || (e.key !== ',' && e.key !== '.')) return; moment(whole() + (e.key === ',' ? -6 : 6)); e.preventDefault(); });

    // the board as it stands now goes to the renderer; the launch step goes to the physics
    // the slider sits right above the precision panel, whatever its height on this screen
    let above = null;
    function sit() { const d = $('g-aim-dock'), on = d.classList.contains('on'); if (on === above) return; above = on; bar.style.bottom = on ? Math.round(innerHeight - d.getBoundingClientRect().top + 6) + 'px' : ''; }
    addEventListener('resize', () => { above = null; });
    let wasHeld = false;
    function before(R, dt) {
      if (!B) return;   // solved: the last picture of the sky stays behind the card
      const c = host.comet; t += dt;
      if (c) { R.level = Sim.now(host.board, c); return; }
      if (B.cycle) { sit(); const held = !!host.aim; if (!held && !paused && host.ready) clock += dt / Sim.DT; if (held !== wasHeld) { wasHeld = held; stamp(true); } else stamp(false); host.board.clock = whole(); }
      R.level = Sim.view(host.board, B.cycle ? whole() : 0, null);
    }
    function win(b, w) {
      const first = !done[b.id], row = LIST.filter((q) => q.mech === b.mech), next = row[row.indexOf(b) + 1]; done[b.id] = Math.min(done[b.id] || 9999, w.flights); keep(); host.act('motion', 'done');
      const kind = KINDS.find((k) => k[0] === b.mech), opened = first && b.tier === 'intro' && introsDone(b.mech); shut();
      Trials.solved({ kicker: kind[1], title: b.name, sub: opened ? 'Three advanced boards are open.' : first ? 'You read the sky.' : 'Solved again.', art: '<div class="plate"><canvas id="mo-pic" aria-hidden="true"></canvas></div>', rows: [['Flights this visit', w.flights], ['Your best', done[b.id] === 1 ? 'First flight' : done[b.id] + ' flights']],
        onMount: (c) => Trials.picture(c.querySelector('#mo-pic'), still(b, last), { seed: 60 + LIST.indexOf(b), path: w.path }),
        buttons: [next && isOpen(next) ? ['mo-next', 'Next: ' + next.name, () => play(next), 'primary'] : ['mo-list', 'Back to Celestial Motion', open, 'primary'], ['mo-again', 'Fly it again', () => play(b)], next && isOpen(next) ? ['mo-list', 'Celestial Motion', open] : null].filter(Boolean) });
    }

    // ---------- what makes the rule visible: paths, beats, ties, and where things will be
    function draw(R) {
      if (!B) return; const g = R.g, L = R.level, c = host.comet, n = c ? c.from + c.n : B.cycle ? whole() : 0, sw = c ? c.sw : [];
      if (!L) return; g.save(); g.setTransform(R.dpr * R.s, 0, 0, R.dpr * R.s, R.dpr * R.ox, R.dpr * R.oy);
      const plan = !c && host.aim ? foresee(host.aim) : null;
      L.hoops.forEach((h, i) => { if (h.orbit) orbit(g, h, n); if (plan && h.orbit) ghost(g, h, plan.at[i]); });
      (L.planets || []).forEach((p) => { if (p.pulse) beats(g, p, n, R); });
      (B.switches || []).forEach((s, i) => star(g, s, i, !!sw[i], !!(plan && plan.sw[i]), R));
      g.restore();
    }
    function orbit(g, h, n) {
      const o = h.orbit, left = Math.round(o.steps / 60); g.strokeStyle = 'rgba(255,140,205,.42)'; g.lineWidth = 1.4; g.setLineDash([2, 6]); g.beginPath(); g.arc(o.x, o.y, o.r, 0, TAU); g.stroke(); g.setLineDash([]);
      // one bead for every half second still to come in the next two seconds, brightest first
      for (let k = 1; k <= Math.min(4, left - 1); k++) { const q = Sim.orbitAt(o, n + k * 60); g.fillStyle = 'rgba(255,205,232,' + (1 - k * .2) + ')'; g.beginPath(); g.arc(q.x, q.y, 3.4 - k * .45, 0, TAU); g.fill(); }
      const a = Math.atan2(h.y - o.y, h.x - o.x), d = o.dir || 1; g.save(); g.translate(h.x, h.y); g.rotate(a + d * Math.PI / 2); g.strokeStyle = '#ffe3f2'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-3, -5); g.lineTo(3, 0); g.lineTo(-3, 5); g.stroke(); g.restore();
      g.fillStyle = 'rgba(255,190,225,.5)'; g.beginPath(); g.arc(o.x, o.y, 2, 0, TAU); g.fill();
    }
    // the pale hoop: where the moving hoop will be when the comet of this aim gets to it
    function ghost(g, h, q) {
      if (!q) return; const c = q.lit ? '125,255,200' : '255,214,110';
      g.save(); g.translate(q.x, q.y); g.rotate(h.a * DEG); g.strokeStyle = 'rgba(' + c + ',.95)'; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(0, 0, h.w / 2, h.w * .17, 0, 0, TAU); g.stroke(); g.fillStyle = 'rgba(' + c + ',.13)'; g.fill(); g.restore(); g.setLineDash([]);
      g.fillStyle = 'rgba(' + c + ',1)'; g.beginPath(); g.arc(q.cx, q.cy, 3.4, 0, TAU); g.fill();
    }
    let memo = { key: '' };
    /* Flies the aim as far as the dotted line goes: where each moving hoop is when the comet is nearest, and which stars it touches. */
    function foresee(aim) {
      const key = [aim.angle, aim.power, host.board.clock].join(); if (memo.key === key) return memo;
      const P = host.board, s = Sim.createShot(P, aim.angle, aim.power), at = P.hoops.map(() => null), near = P.hoops.map(() => 1e9), T = B.tier === 'intro' ? 2.4 : 1.3;
      while (s.status === 'flying' && s.t < T) { Sim.step(P, s, null); const L = Sim.now(P, s); L.hoops.forEach((h, i) => { if (!h.orbit || (at[i] && at[i].lit)) return; const d = Math.hypot(s.x - h.x, s.y - h.y); if (s.lit[i] || d < near[i]) { near[i] = d; at[i] = { x: h.x, y: h.y, cx: s.x, cy: s.y, lit: s.lit[i] }; } }); }
      return memo = { key, at: at.map((q, i) => q && (q.lit || near[i] < 110) ? q : null), sw: s.sw };
    }
    function beats(g, p, n, R) {
      const q = p.pulse, len = q.seq.length, now = Sim.beatOf(q, n), part = (n % q.beat) / q.beat, r = p.r + 13, push = p.kind === 'repel', c = push ? '150,220,255' : '255,214,110', k = q.seq[now];
      // the reach of this beat, as a soft disc: strong, half or nothing
      if (k > 0) { const f = g.createRadialGradient(p.x, p.y, p.r, p.x, p.y, p.r + 74); f.addColorStop(0, 'rgba(' + c + ',' + (.3 * k * (R.reduced ? 1 : .8 + .2 * Math.cos(part * TAU))) + ')'); f.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = f; g.beginPath(); g.arc(p.x, p.y, p.r + 74, 0, TAU); g.fill(); }
      // one arc for each beat, as thick as its strength; the white mark walks along them and shows what comes next
      for (let i = 0; i < len; i++) { const a0 = -Math.PI / 2 + i / len * TAU + .09, a1 = -Math.PI / 2 + (i + 1) / len * TAU - .09, s = q.seq[i]; g.strokeStyle = s ? 'rgba(' + c + ',' + (i === now ? 1 : .55) + ')' : 'rgba(170,175,215,' + (i === now ? .8 : .4) + ')'; g.lineWidth = 1.5 + s * 4.5; g.beginPath(); g.arc(p.x, p.y, r, a0, a1); g.stroke(); }
      const a = -Math.PI / 2 + (now + part) / len * TAU; g.fillStyle = '#fff'; g.strokeStyle = '#1a1440'; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 4.6, 0, TAU); g.fill(); g.stroke();
      if (!k) { g.fillStyle = 'rgba(8,8,34,.5)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
    }
    function star(g, s, i, on, soon, R) {
      const ties = []; for (const key of ['hoops', 'planets', 'bumpers']) (B[key] || []).forEach((o) => { if (o.alt && o.alt.sw === i) ties.push([key, o]); });
      const c = on ? '125,255,200' : soon ? '255,240,180' : '255,214,110';
      for (const [key, o] of ties) {
        const d = Math.hypot(o.x - s.x, o.y - s.y) || 1; g.strokeStyle = 'rgba(' + c + ',' + (on || soon ? .9 : .5) + ')'; g.lineWidth = on || soon ? 2 : 1.4; g.setLineDash([3, 6]); g.lineDashOffset = R.reduced ? 0 : -t * 14; g.beginPath(); g.moveTo(s.x + (o.x - s.x) * 18 / d, s.y + (o.y - s.y) * 18 / d); g.lineTo(o.x, o.y); g.stroke(); g.lineDashOffset = 0;
        g.save(); g.translate(o.x, o.y); g.setLineDash([4, 4]); g.lineWidth = 1.8;
        if (key === 'hoops') { if (!on) { g.rotate(o.alt.set.a * DEG); g.beginPath(); g.ellipse(0, 0, o.w / 2, o.w * .17, 0, 0, TAU); g.stroke(); } }
        else if (key === 'bumpers') { g.rotate(o.a * DEG); g.globalAlpha = on ? .35 : 1; g.beginPath(); g.rect(-o.len / 2 - 7, -9, o.len + 14, 18); g.stroke(); }
        else { g.beginPath(); g.arc(0, 0, o.r + 9, 0, TAU); g.stroke(); if (!on) { g.setLineDash([]); g.fillStyle = 'rgba(8,8,34,.62)'; g.beginPath(); g.arc(0, 0, o.r + .5, 0, TAU); g.fill(); g.fillStyle = 'rgba(' + c + ',.95)'; g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('z z', 0, 4); } }
        g.restore(); g.setLineDash([]);
      }
      const k = s.r * (R.reduced || on ? 1 : 1 + Math.sin(t * 3) * .05); g.fillStyle = on ? 'rgba(20,60,60,.85)' : 'rgba(58,38,10,.85)'; g.strokeStyle = 'rgb(' + c + ')'; g.lineWidth = 2; g.beginPath(); g.arc(s.x, s.y, k, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgb(' + c + ')'; g.beginPath(); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4 - Math.PI / 2, q = j % 2 ? k * .28 : k * .8; g[j ? 'lineTo' : 'moveTo'](s.x + Math.cos(a) * q, s.y + Math.sin(a) * q); } g.closePath(); g.fill();
    }

    host.extras.push(() => { const n = Object.keys(done).length, on = host.save.unlocked > OPENS;
      return { id: 'motion', name: 'Celestial Motion', open: on, near: host.save.unlocked >= OPENS - 1, ready: false, running: n > 0 && n < LIST.length, fresh: !n, sub: on ? n + ' of ' + LIST.length + ' boards' : 'After level ' + OPENS, bar: n / LIST.length, go: open }; });
    SH.Motion = { open, play: (id) => play(LIST.find((b) => b.id === id)), done, hold: moment, clock: () => B && B.cycle ? whole() : 0, OPENS };
  });
})(typeof self !== 'undefined' ? self : this);
