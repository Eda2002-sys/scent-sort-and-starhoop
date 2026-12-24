/* Starhoop: screens, input, the play loop, meta and events. */
(function (root) {
  'use strict';
  const { Sim, LEVELS, Meta, Audio, Catch, Diagnose, Pacing, Flags, Side } = root.SH;
  const $ = (id) => document.getElementById(id);
  const DEG = Math.PI / 180;
  const KEY = 'starhoop.v1';
  const params = new URLSearchParams(location.search);

  // ---------- save
  let save;
  try {
    const text = localStorage.getItem(KEY);
    if (Meta.unreadable(text)) localStorage.setItem(KEY + '.backup', text);   // never lose what could not be read
    save = Meta.load(text);
  } catch (e) { save = Meta.fresh(); }
  save.catch = Object.assign(Catch.fresh(), save.catch || {});
  // Play notes for playtests: kept in this browser, never sent (PLAYTEST.md).
  const J = root.SH.Journey.createJourney({ key: 'starhoop.journey', storage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) } });
  try { Flags.load(localStorage, location.search); } catch (e) { /* storage blocked: features stay off */ }
  save.side = Side.repair(save.side);
  let levelFrom = 0;
  const act = (id, step) => J.track('activity', { id, step });
  const paid = (kind, n, from) => { if (n > 0) J.track('reward', { kind, n, from }); };
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
  if (params.has('all')) save.unlocked = Math.max(save.unlocked, LEVELS.length);

  // ---------- renderer
  const canvas = $('board');
  const R = new root.SH.Renderer(canvas);
  function setTrail() { R.trail = Meta.TRAILS[save.trail].colors; R.clearSprites(); }
  setTrail();
  let pads = { top: 0, bottom: 0 };
  let aimPanelOpen = false;
  function layout() {
    const inPlay = inSide();
    pads = { top: inPlay ? Math.min(70, innerHeight * 0.09) : 0, bottom: inPlay ? (aimPanelOpen ? 158 : 64) + (trial && trial.pad ? trial.pad + (aimPanelOpen ? 26 : 0) : 0) : 0 };
    R.resize(pads.top, pads.bottom);
    R.clearSprites();
  }
  // the board fills the screen, but no planet, hoop, beacon or launch pad may sit under the HUD:
  // grow the top or bottom margin, 4 px at a time, until nothing touches (measured on the real
  // HUD boxes, so a narrow phone and a tablet each get their own fit)
  function fitBoard() {
    if (!inSide()) return;
    const parts = [...document.querySelectorAll('#hud .hudbar > *, #g-hoops .hb, #g-hoops .rules-btn, #g-sight.show, #g-run.on, #g-aim-open:not([hidden]), #g-aim-dock.on')].filter((el) => el.offsetParent || getComputedStyle(el).position === 'fixed');
    const rects = parts.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    for (let k = 0; k < 40; k++) {
      let up = false, down = false;
      for (const o of objBoxes()) for (const r of rects) {
        if (Math.min(r.right, o.x1) - Math.max(r.left, o.x0) > -4 && Math.min(r.bottom, o.y1) - Math.max(r.top, o.y0) > -4) {
          if (r.top + r.height / 2 < innerHeight / 2) up = true; else down = true;
        }
      }
      if (!up && !down) break;
      if (up) pads.top += 4; if (down) pads.bottom += 4;
      R.resize(pads.top, pads.bottom); R.clearSprites();
    }
  }

  // ---------- state
  let mode = 'home';         // home | play | shower
  const triedLevels = new Set();
  let level = null;          // the level being played
  let comet = null;          // the shot in flight
  let ready = false, aim = null, ghosts = [], cometsLeft = 3, cometsUsed = 0;
  let acc = 0, timeScale = 1, hitStop = 0, endTimer = 0, outcome = null;
  let longSightOn = false, flightPath = [], practiceAimOn = false;
  let showerLevel = null, showerTotal = 0, showerReturn = null;
  // Starcatch round state (D63)
  let catchLevel = null, catchBase = null, catchTaken = [], catchShots = 0, catchRet = null, cardBefore = false;
  const visit = { catchNudged: false };
  // An optional board (Observatory, Atlas, Starforge): any number of free flights, no comets, no lives,
  // no events. trial: { level, seed, title, tip, onWin(c), onMiss, leave, flights, ghost, grab, draw }
  let trial = null;
  const solving = () => mode === 'play' || mode === 'trial';
  function inSide() { return mode === 'play' || mode === 'shower' || mode === 'catch' || mode === 'trial'; }
  function sideLevel() { return mode === 'shower' ? showerLevel : mode === 'catch' ? catchLevel : level; }
  let skyIndex = 0;
  let tipShown = false;
  let handTimer = null;

  // ---------- haptics
  let lastBuzz = 0;
  // iPhone Safari has no vibrate(): since iOS 18 a tap on a switch control gives one system
  // haptic tick, so on those phones each buzz becomes one tick (patterns become one tick)
  let iosTick = null, lastTick = 0;
  if (!navigator.vibrate && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) {
    const lab = document.createElement('label'), inp = document.createElement('input');
    inp.type = 'checkbox'; inp.setAttribute('switch', ''); inp.tabIndex = -1;
    lab.setAttribute('aria-hidden', 'true'); lab.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    lab.appendChild(inp); document.body.appendChild(lab); iosTick = lab;
  }
  function buzz(ms) {
    if (!save.settings.haptics) return;
    if (iosTick) { const t = performance.now(); if (t - lastTick > 60) { lastTick = t; try { iosTick.click(); } catch (e) { /* ignore */ } } return; }
    if (!navigator.vibrate) return;
    // browsers refuse vibration before the first tap; do not ask until then
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    // small pulses closer than 35 ms blur into one: keep the first
    const now = performance.now(); if (typeof ms === 'number' && ms < 20 && now - lastBuzz < 35) return;
    lastBuzz = now;
    try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }

  // ---------- screens
  function show(id, on) { $(id).classList.toggle('on', on); }
  const skyComplete = () => LEVELS.every(l => !!save.stars[l.id]);
  function goHome() {
    if (drag) cancelDrag();
    mode = 'home'; trial = null; level = null; comet = null; aim = null; ready = false; resetAimPanel();
    R.setLevel(null); layout();
    show('hud', false); show('sheet', false); show('skyroom', false); show('home', true); $('g-tools').classList.remove('on'); closeCard();
    skyIndex = Math.min(Meta.CONSTELLATIONS.length - 1, Meta.constellationOf(Math.min(save.unlocked, LEVELS.length)));
    renderHome();
    if (skyComplete() && !save.skySeen) return skyFinale();
    if (save.run.introPending) runIntroCard();
  }

  // ---------- home
  const SHAPES = [
    // Kite
    { pts: [[50, 8], [80, 36], [50, 66], [20, 36], [50, 36], [53, 76], [44, 82], [58, 87], [46, 93], [56, 99]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 2], [1, 4], [4, 3], [2, 5], [5, 6], [6, 7], [7, 8], [8, 9]] },
    // Whale
    { pts: [[12, 52], [24, 40], [42, 34], [62, 36], [78, 46], [86, 60], [74, 70], [50, 72], [28, 66], [88, 34]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0], [4, 9]] },
    // Fox
    { pts: [[22, 14], [36, 34], [50, 30], [64, 34], [78, 14], [72, 50], [58, 70], [50, 86], [42, 70], [28, 50]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [1, 9], [3, 5]] },
    // Lantern
    { pts: [[50, 6], [50, 18], [32, 28], [68, 28], [26, 52], [74, 52], [32, 76], [68, 76], [42, 88], [58, 88]],
      lines: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 9], [2, 3], [6, 7]] },
    // Hoop
    { pts: [[50, 12], [77, 22], [88, 48], [77, 74], [50, 84], [23, 74], [12, 48], [23, 22], [50, 40], [50, 62]],
      lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [8, 9]] }
  ];

  let skyHit = [];
  // stars that were lit when the map was last drawn, to celebrate the new ones once
  let skySeen = null; const skyBorn = {};
  function noteNewStars(t) {
    const now = Object.keys(save.stars).filter((k) => save.stars[k]);
    if (skySeen && !(R.reduced)) now.forEach((k) => { if (!skySeen.has(k)) skyBorn[k] = t + 0.35; });
    skySeen = new Set(now);
  }
  function drawSky(animT) {
    const cv = $('sky'), g = cv.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const size = cv.clientWidth || 280;
    if (cv.width !== Math.round(size * dpr) || cv.height !== cv.width) { cv.width = cv.height = Math.round(size * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    const c = skyIndex, sh = SHAPES[c];
    const k = size / 100, pad = 0.08 * size;
    const P = sh.pts.map(([x, y]) => [pad + x * k * 0.84, pad + y * k * 0.84]);
    const lit = (i) => !!save.stars[c * 10 + i + 1];
    const done = save.constellations.includes(c);
    const t = animT || 0;
    // backdrop ring
    const bd = g.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
    bd.addColorStop(0, 'rgba(90,80,220,0.16)'); bd.addColorStop(1, 'rgba(90,80,220,0)');
    g.fillStyle = bd; g.beginPath(); g.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(170,180,255,0.14)'; g.lineWidth = 1;
    g.beginPath(); g.arc(size / 2, size / 2, size * 0.47, 0, Math.PI * 2); g.stroke();
    g.setLineDash([1, 7]); g.beginPath(); g.arc(size / 2, size / 2, size * 0.43, t * 0.05, t * 0.05 + Math.PI * 2); g.stroke(); g.setLineDash([]);
    // lines: lit when both ends are lit
    sh.lines.forEach(([a, b]) => {
      const on = lit(a) && lit(b);
      g.strokeStyle = on ? (done ? 'rgba(255,170,220,0.9)' : 'rgba(127,246,255,0.65)') : 'rgba(190,170,255,0.14)';
      g.lineWidth = on ? 2 : 1; g.setLineDash(on ? [] : [3, 5]);
      g.beginPath(); g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); g.stroke();
    });
    g.setLineDash([]);
    skyHit = [];
    P.forEach(([x, y], i) => {
      const id = c * 10 + i + 1;
      const isNext = id === save.unlocked;
      const on = lit(i);
      const r = on ? 6 : 4;
      const tier = LEVELS[id - 1]?.hard;
      if (tier) { g.save(); g.strokeStyle = tier === "super" ? "#ff9bcf" : "#c6a2ff"; g.lineWidth = 2; g.fillStyle = tier === "super" ? "#532650" : "#302255"; g.beginPath(); g.roundRect(x-13,y-13,26,26,7); g.fill(); g.stroke(); g.restore(); }
      if (on || isNext) {
        const rg = g.createRadialGradient(x, y, 0, x, y, 20);
        rg.addColorStop(0, on ? 'rgba(127,246,255,0.55)' : 'rgba(255,95,176,0.5)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, 20 + (isNext ? Math.sin(t * 4) * 3 : 0), 0, Math.PI * 2); g.fill();
      }
      // every star is a small four point sparkle; lit ones are bigger and white
      const tw = 1 + Math.sin(t * (1.3 + (i % 4) * 0.4) + i * 1.7) * 0.22;
      const sp = (on ? 9 : (isNext ? 8 : 5.5)) * tw, core = on ? 2.6 : (isNext ? 2.4 : 1.6);
      g.fillStyle = on ? '#ffffff' : (isNext ? '#ff8fd0' : 'rgba(205,200,255,0.5)');
      g.beginPath();
      g.moveTo(x, y - sp); g.quadraticCurveTo(x, y, x + sp, y); g.quadraticCurveTo(x, y, x, y + sp);
      g.quadraticCurveTo(x, y, x - sp, y); g.quadraticCurveTo(x, y, x, y - sp); g.fill();
      g.beginPath(); g.arc(x, y, core, 0, Math.PI * 2); g.fill();
      // every star carries its level number; lit ones show their rating as three marks
      g.textAlign = 'center';
      g.fillStyle = isNext ? '#fff' : (on ? 'rgba(255,255,255,0.75)' : (id <= save.unlocked ? 'rgba(205,200,255,0.7)' : 'rgba(205,200,255,0.32)'));
      g.font = (isNext ? '800 11px' : '700 9px') + ' system-ui'; g.fillText(id, x, y - (isNext ? 12 : 10));
      if (on) {
        const s = save.stars[id];
        for (let m = 0; m < 3; m++) {
          const mx = x - 7 + m * 7, my = y + 14;
          g.fillStyle = m < s ? '#ffd66e' : 'rgba(255,255,255,0.18)';
          g.beginPath(); g.moveTo(mx, my - 3); g.lineTo(mx + 3, my); g.lineTo(mx, my + 3); g.lineTo(mx - 3, my); g.fill();
        }
      }
      // a star lit since the map was last seen: one ring opens out from it
      const born = skyBorn[id];
      if (born != null) {
        const k = (t - born) / 1.2;
        if (k >= 0 && k < 1) {
          g.strokeStyle = 'rgba(255,230,160,' + (1 - k) + ')'; g.lineWidth = 2;
          g.beginPath(); g.arc(x, y, 8 + k * 30, 0, Math.PI * 2); g.stroke();
        } else if (k >= 1) delete skyBorn[id];
      }
      if (id <= LEVELS.length && (on || id <= save.unlocked)) skyHit.push({ x, y, id });
    });
  }

  // ---------- title: every few seconds a comet threads both O's of HOOP
  const heroTrail = [];
  let heroLastLoop = -1;
  function drawHero(t) {
    const wm = $('wordmark'), cv = $('hero');
    if (!wm || !cv || !wm.offsetParent) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = wm.clientWidth + 80, H = wm.clientHeight + 80;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const wr = wm.getBoundingClientRect(), os = wm.querySelectorAll('.o');
    const ctr = [...os].map((o) => { const r = o.getBoundingClientRect(); return [r.left - wr.left + 40 + r.width / 2, r.top - wr.top + 40 + r.height * 0.52, r.height * 0.3]; });
    if (ctr.length < 2) return;
    if (!isFinite(t) || t < 0) return; // the clock can start below zero: never index the path with a negative phase
    const PERIOD = 5.5, FLY = 1.6, ph = t % PERIOD, loop = Math.floor(t / PERIOD);
    if (loop !== heroLastLoop) { heroLastLoop = loop; heroTrail.length = 0; }
    if (ph < FLY + 0.8) {
      const k = Math.min(1, ph / FLY);
      // path: in from the upper left, down through the first O, a loop up and through the second, out to the right
      const [ax, ay, rr] = ctr[0], [bx, by] = ctr[1];
      const pts = [[-10, ay - 50], [ax - 30, ay - 30], [ax, ay], [ax + 6, ay + rr * 2.2], [(ax + bx) / 2, ay + rr * 2.8], [bx - 6, by + rr * 2.2], [bx, by], [bx + 30, by - 34], [W + 10, by - 56]];
      if (k < 1) {
        const f = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i;
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
        heroTrail.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
        if (heroTrail.length > 34) heroTrail.shift();
        // the letter flashes as the comet passes through it
        os.forEach((o, j) => { const [cx, cy] = ctr[j], hx = heroTrail[heroTrail.length - 1]; o.classList.toggle('hit', Math.hypot(hx[0] - cx, hx[1] - cy) < rr * 1.6); });
      } else { heroTrail.shift(); os.forEach((o) => o.classList.remove('hit')); }
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      const tr = R.trail, n = heroTrail.length;
      // the same tapered ribbon as the comet in play (no beads at the joints)
      if (n > 1) {
        const pr = tr[1] === 'prism';
        R.constructor.ribbon(g, [].concat(...heroTrail), 8, pr ? '' : R.constructor.hexA(tr[0]), pr ? '' : R.constructor.hexA(tr[1]), 0.95, pr, t);
      }
      g.globalAlpha = 1;
      if (k < 1 && n) {
        const [x, y] = heroTrail[n - 1];
        const rg = g.createRadialGradient(x, y, 0, x, y, 16);
        rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.3, 'rgba(160,240,255,0.6)'); rg.addColorStop(1, 'rgba(160,240,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, 16, 0, Math.PI * 2); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
  }

  function renderHome() {
    $('h-dust').querySelector('b').textContent = save.dust;
    $('h-sight').querySelector('b').textContent = save.longSight;
    const C = Meta.CONSTELLATIONS[skyIndex];
    let n = 0; for (let i = 1; i <= 10; i++) if (save.stars[skyIndex * 10 + i]) n++;
    $('c-name').textContent = 'The ' + C.name;
    $('c-count').textContent = save.constellations.includes(skyIndex) ? 'Complete · ' + Meta.TRAILS[C.trail].name + ' trail earned' : n + ' of 10 stars lit';
    // the whole campaign at a glance: five constellations of ten levels, tap one to look at it
    const camp = $('h-camp'); camp.innerHTML = '';
    Meta.CONSTELLATIONS.forEach((K, ci) => {
      let lit = 0; for (let i = 1; i <= 10; i++) if (save.stars[ci * 10 + i]) lit++;
      const open = ci * 10 + 1 <= save.unlocked, done = save.constellations.includes(ci);
      const b = document.createElement('button');
      b.className = 'cst' + (ci === skyIndex ? ' cur' : '') + (done ? ' done' : '') + (open ? '' : ' locked');
      b.setAttribute('aria-label', 'The ' + K.name + ', levels ' + (ci * 10 + 1) + ' to ' + (ci * 10 + 10) + (open ? ', ' + lit + ' of 10 lit' : ', locked'));
      b.innerHTML = '<b>' + K.name + '</b><span class="cbar"><i style="width:' + lit * 10 + '%"></i></span>';
      if (open) b.onclick = () => { if (skyIndex !== ci) { skyIndex = ci; Audio.soft(); renderHome(); } };
      else b.onclick = () => toastHome('The ' + K.name + ' opens at level ' + (ci * 10 + 1));
      camp.appendChild(b);
    });
    $('c-prev').disabled = skyIndex === 0;
    $('c-next').disabled = skyIndex >= Meta.CONSTELLATIONS.length - 1 || (skyIndex + 1) * 10 + 1 > save.unlocked;
    // the next level is the first one not cleared yet (after "Unlock all levels" too)
    let next = 1;
    while (next < Math.min(save.unlocked, LEVELS.length) && save.stars[next]) next++;
    const L = LEVELS[next - 1];
    const allDone = skyComplete();
    // sky complete: point at the first level still short of three stars
    let chase = 0; for (let i = 1; i <= LEVELS.length; i++) if ((save.stars[i] || 0) < 3) { chase = i; break; }
    $('h-play').dataset.go = allDone ? (chase || 1) : next;
    $('h-play-l').textContent = allDone ? (chase ? 'Chase 3 stars' : 'Sky complete') : 'Level ' + next;
    $('h-play-s').textContent = allDone ? (chase ? 'Level ' + chase + ' · ' + LEVELS[chase - 1].name : 'Every star at 3. Replay any level') :
      L.name + (L.hard ? (L.hard === 'super' ? '  ·  Super Hard' : '  ·  Hard') : '');
    $('h-play').classList.toggle('is-hard', !!(L.hard && !allDone));
    // the next unlock, counted in wins
    const nc = Meta.constellationOf(next);
    let left = 0; for (let i = 1; i <= 10; i++) if (!save.stars[nc * 10 + i]) left++;
    // what the next wins are for: the constellation's comet trail (the count is on the map)
    const trailName = Meta.TRAILS[Meta.CONSTELLATIONS[nc].trail].name;
    $('h-next').textContent = allDone ? (chase ? 'All 50 lit. Last goal: three stars on every level' : 'Every constellation is lit.') :
      (left === 1 ? 'One win left: the ' + Meta.CONSTELLATIONS[nc].name + ' and the ' + trailName + ' trail' :
        'Light the ' + Meta.CONSTELLATIONS[nc].name + ' to earn the ' + trailName + ' trail');
    // events
    if (allDone) {
      $('h-next').innerHTML = '<button id="sky-again">View the completed sky ✦</button>';
      $('sky-again').onclick = skyFinale;
    }
    renderActivities();
    noteNewStars(R.time);
    drawSky(R.time);
  }

  // ---------- optional activities: two on Home at most, all of them one tap away (js/pacing.js)
  const extras = [];   // features add themselves here: { id, name, open, ready, running, fresh, from, sub, bar, go }
  function activities() {
    const sh = save.shower, cc = save.catch, allDone = skyComplete();
    const showerOpen = save.unlocked > Meta.SHOWER_UNLOCK, runOpen = save.unlocked >= Meta.RUN_UNLOCK, cOpen = Catch.open(save);
    return [
      { id: 'shower', name: 'Comet Shower', open: showerOpen, near: save.unlocked >= Meta.SHOWER_UNLOCK - 2, ready: sh.shots > 0, running: sh.charge > 0, fresh: !sh.seen,
        sub: !showerOpen ? 'After level ' + Meta.SHOWER_UNLOCK : sh.shots > 0 ? 'PLAY · ' + sh.shots + (sh.shots === 1 ? ' shot' : ' shots') : sh.charge + ' / ' + Meta.SHOWER_FULL + ' charges · dust reward',
        bar: showerOpen ? (sh.shots > 0 ? 1 : sh.charge / Meta.SHOWER_FULL) : 0, go: () => (sh.shots > 0 ? showerReadyCard(() => { closeCard(); renderHome(); }) : showerInfoCard()) },
      { id: 'run', name: 'Meteor Run', open: runOpen, near: save.unlocked >= Meta.RUN_UNLOCK - 3, ready: false, running: save.run.active && save.run.stage > 0, fresh: !save.run.seen,
        sub: !runOpen ? 'From level ' + Meta.RUN_UNLOCK : save.run.active ? save.run.stage + ' / ' + Meta.RUN_LEN + ' · 80 dust prize' : allDone ? save.run.wins + ' runs finished' : '5 stages · 80 dust',
        bar: save.run.active ? save.run.stage / Meta.RUN_LEN : 0, go: runInfoCard },
      { id: 'catch', name: 'Starcatch', open: cOpen, near: save.unlocked >= Catch.UNLOCK - 2, ready: cc.rounds > 0, running: cc.sparks > 0, fresh: !cc.seen,
        sub: !cOpen ? 'After level ' + Catch.UNLOCK : cc.rounds > 0 ? 'Play · ' + cc.shards + '/' + Catch.SHARDS + ' stars → Long Sight' : cc.sparks + ' / ' + Catch.SPARKS + ' sparks · Long Sight',
        bar: cOpen ? (cc.rounds > 0 ? 1 : cc.sparks / Catch.SPARKS) : 0, go: () => (cc.rounds > 0 ? catchReadyCard(() => { closeCard(); renderHome(); }) : catchInfoCard()) }
    ].concat(extras.map((x) => x()));
  }
  const NOTE_NAME = { shower: 'comet shower', run: 'meteor run', catch: 'starcatch', atlas: 'celestial atlas', forge: 'starforge', sky: 'living sky', creator: 'starforge creator', motion: 'celestial motion' };
  const actHtml = (a) => '<span class="ev-ic ' + a.id + '"></span><span class="ev-txt"><b>' + a.name + '</b><em>' + a.sub + '</em></span><span class="meter' + (a.id === 'catch' ? ' gold' : '') + '"><i style="width:' + Math.round((a.bar || 0) * 100) + '%"></i></span>';
  function openActivity(a) {
    Audio.init(); Audio.tap();
    if (!a.open) return toastHome(a.name + ' opens ' + a.sub.charAt(0).toLowerCase() + a.sub.slice(1));
    a.go();
  }
  function renderActivities() {
    const all = activities(), shown = all.filter((a) => a.open || a.near), pick = Pacing.promote(shown);
    const box = $('h-events'); box.innerHTML = '';
    for (const id of pick) {
      const a = shown.find((x) => x.id === id), b = document.createElement('button');
      b.id = 'ev-' + id; b.className = 'event ' + id + (a.open ? '' : ' locked') + (a.open && a.ready ? ' ready' : '');
      b.innerHTML = actHtml(a); b.onclick = () => openActivity(a); box.appendChild(b);
      if (a.open) J.seen(NOTE_NAME[id] || id);
    }
    box.classList.toggle('one', pick.length === 1);
    $('h-more').style.display = shown.length > pick.length ? '' : 'none';
    $('h-more').textContent = 'All activities · ' + shown.length;
  }
  function activitiesCard() {
    const all = activities().filter((a) => a.open || a.near);
    openCard('<h2>Activities</h2><p class="sub">All optional. Nothing here runs out while you are away.</p><div class="acts">' +
      all.map((a) => '<button class="event ' + a.id + (a.open ? '' : ' locked') + '" id="act-' + a.id + '">' + actHtml(a) + '</button>').join('') +
      '</div><div class="btns"><button class="btn primary" id="b-ok">Back to the sky</button></div>');
    all.forEach((a) => { if (a.open) { J.seen(NOTE_NAME[a.id] || a.id); on('act-' + a.id, () => a.go()); } });
    on('b-ok', () => { closeCard(); renderHome(); });
  }
  $('h-more').onclick = () => { Audio.init(); Audio.tap(); activitiesCard(); };

  $('c-prev').onclick = () => { if (skyIndex > 0) { skyIndex--; Audio.soft(); renderHome(); } };
  $('c-next').onclick = () => { if (skyIndex < 4) { skyIndex++; Audio.soft(); renderHome(); } };
  $('sky').addEventListener('pointerup', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 26 * 26;
    skyHit.forEach((h) => { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < bd) { bd = d; best = h; } });
    if (best) { Audio.init(); Audio.tap(); startLevel(best.id); }
  });
  $('h-play').onclick = () => { Audio.init(); Audio.tap(); startLevel(+$('h-play').dataset.go || Math.min(save.unlocked, LEVELS.length)); };
  $('h-settings').onclick = () => { Audio.init(); Audio.tap(); settingsCard(); };
  // sound on or off in one tap from Home, or M on a keyboard
  function setSound(on) {
    save.settings.sound = on; Audio.setEnabled(on); persist();
    const b = $('h-mute'); b.classList.toggle('off', !on); b.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); b.setAttribute('aria-pressed', String(!on));
    const cb = document.getElementById('s-sound'); if (cb) cb.checked = on;
  }
  $('h-mute').onclick = () => { Audio.init(); setSound(!save.settings.sound); if (save.settings.sound) Audio.tap(); };
  addEventListener('keydown', (e) => { if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey) { setSound(!save.settings.sound); toast(save.settings.sound ? 'Sound on' : 'Sound off', 1000); } });
  $('h-sight').onclick = () => { Audio.init(); Audio.tap(); sightCard(); };
  $('h-dust').onclick = () => { Audio.init(); Audio.tap(); dustCard(); };
  function dustCard() {
    openCard('<h2>Stardust</h2><p class="sub">You have ' + save.dust + '</p>' +
      '<p>The green crystals in a level. Fly through them on a winning shot: each level pays for the most you ever caught there.</p>' +
      '<p>Spend ' + Meta.LONGSIGHT_PRICE + ' on a <b>Long Sight</b>: one comet with the full flight path.</p>' +
      '<div class="btns"><button class="btn cyan" id="b-ls">Long Sight</button><button class="btn" id="b-close">Close</button></div>');
    on('b-ls', () => sightCard()); on('b-close', () => closeCard());
  }
  function toastHome(msg) { $('h-next').textContent = msg; }

  // ---------- play
  function startLevel(id) {
    if (drag) cancelDrag();
    resetAimPanel(); aimMemory = null;
    level = Sim.prepare(LEVELS[id - 1]);
    mode = 'play';
    Audio.setKey(id); $('g-comets').classList.remove('last');
    show('home', false); show('sheet', false); show('hud', true); $('g-tools').classList.remove('on'); closeCard();
    trial = null; layout();
    R.setLevel(level);
    cometsLeft = Meta.COMETS; cometsUsed = 0; ghosts = []; comet = null; aim = null; outcome = null; hintPath = null; missCount = 0; lastMiss = null;
    longSightOn = false; practiceAimOn = false; ready = true; endTimer = 0;
    levelFrom = Date.now(); J.track('level_start', { level: id, again: !!save.stars[id] || triedLevels.has(id) }); triedLevels.add(id);
    if (id === 1 && !save.stars[1]) J.track('tutorial', { step: 'start' });
    $('g-num').textContent = id;
    $('g-name').textContent = level.name;
    const hb = $('g-hard');
    hb.className = 'hard' + (level.hard ? ' on' : '') + (level.hard === 'super' ? ' super' : '');
    hb.textContent = level.hard === 'super' ? 'Super Hard' : 'Hard';
    hb.parentNode.classList.toggle('is-hard', !!level.hard);
    // never cut the name with an ellipsis: if it does not fit beside the badge, leave it out
    const lv = hb.parentNode, nm = $('g-name'); lv.classList.remove('cut');
    requestAnimationFrame(() => { if (nm.scrollWidth > nm.clientWidth + 1) lv.classList.add('cut'); });
    renderComets(); renderHoops(null); renderSight();
    // Meteor Run starts by itself on a level that is not Hard
    if (Meta.canStartRun(save, level)) {
      Meta.startRun(save); act('meteor run', 'open'); persist();
      if (!save.run.seen) { save.run.seen = true; save.run.introPending = true; persist(); }
      toast('Meteor Run: reach 5 stages to earn 80 stardust', 2400);
    }
    renderRunTag();
    fitBoard();
    showTip();
    // the first Hard level hands over two Long Sights as it starts, when they can help,
    // not after it is won
    let gifted = level.id === Meta.LONGSIGHT_GIFT_AT && !!save.tips.sightPending;
    if (mode === 'play' && level.id === Meta.LONGSIGHT_GIFT_AT && !save.giftedLongSight) {
      save.giftedLongSight = true; save.longSight += 2; save.tips.sightPending = true; persist(); gifted = true;
      if (typeof renderSight === 'function') renderSight();
    }
    // on a Hard level, point at the help the player already owns (suggest, never spend it for them)
    const suggest = level.hard && save.longSight > 0;
    $('g-sight').classList.toggle('suggest', !!suggest);
    if (level.id >= 40 && !save.tips.fine) { save.tips.fine = 1; persist(); toast('Tip: hold your finger still while aiming to fine-tune', 3600); }
    else if (gifted) toast('First Hard level: 2 free Long Sights. Tap the eye to see the complete gold flight path', 4200);
    else if (level.hard && !level.tip) toast((level.hard === 'super' ? 'Super Hard: the last hoop of the sky' : 'Hard level: use your misses as guides') + (suggest ? '. Long Sight can help: tap the eye' : ''), 2800);
    // Detect actual board features, not just level numbers or a previously dismissed tip.
    const newRules = boardRules(level).filter(r => !save.tips['mechanic:' + r.id]);
    // Meteor Run explains itself on a level that did not follow another card
    const runNew = !!save.run.introPending && !cardBefore; cardBefore = false;
    if (newRules.length || runNew || gifted) mechanicCard(newRules, true, runNew, gifted);
  }

  function boardRules(L) {
    const rules = [], planets = L.planets || [], add = (id, icon, name, text) => rules.push({id,icon,name,text});
    if (planets.some(p => p.m > 0 && !p.pulse && p.kind !== 'hole')) add('gravity','●','Gravity planet','Planets pull the comet toward them. Aim to the side and follow the curved path.');
    if (planets.some(p => p.m < 0 && !p.pulse)) add('repel','⊖','Repelling planet','Blue planets push the comet away. Aim around their outward force.');
    if (L.rocks?.length) add('rock','◆','Asteroid','Touching a rock ends the flight. Aim around it.');
    if (L.hoops.some(h => h.orbit)) add('orbit','◌','Orbital gate','The hoop goes round its dotted path at a steady pace. The beads show the next half seconds. The sky waits while you aim: set the launch moment with the slider.');
    if (planets.some(p => p.pulse)) add('pulse','◉','Gravity pulse','The arcs around the planet are its beats, in order. A thick arc pulls or pushes, a thin one rests. The white mark shows where in the round you are.');
    if (L.switches?.length) add('switch','✦','Switch','Flying through the star changes what it is tied to: a bar folds away, a hoop turns to its dashed outline, or a sleeping planet wakes.');
    if (L.hoops.some(h => h.dir)) add('direction','→','One-way hoop','Cross the hoop in the direction of its arrow to light it.');
    if (L.worms?.length) add('wormhole','◎','Wormhole','Enter a glowing ring and emerge from its matching ring at the same speed. Matching colors link each pair.');
    if (L.bumpers?.length) add('bounce','╱','Bounce bar','The comet reflects off the bar. Use the bounce to turn a corner.');
    if (L.hoops.some(h => h.order)) add('order','①','Numbered hoops','Light the numbered hoops in ascending order. Unnumbered hoops can be crossed at any time.');
    if (L.nebulae?.length) add('nebula','☁','Nebula','The cloud slows the comet. Gravity bends a slower comet more strongly.');
    if (planets.some(p => p.kind === 'hole')) add('hole','◉','Black hole','Its strong gravity curves the path. Touching the dark core ends the flight; pass beside it.');
    return rules;
  }
  function mechanicCard(rules, isNew, runNew, gifted = false) {
    const rows = rules.map(r => '<div class="mechanic-row"><span class="mechanic-icon" aria-hidden="true" style="color:'+({wormhole:'#c08bff',hole:'#a3a5bd',repel:'#5cc8ff',gravity:'#ffcf9a',nebula:'#bb9dff',rock:'#a7b4c8',direction:'#ff8cc6',order:'#ff8cc6',bounce:'#83e8f0'}[r.id]||'#fff')+'">'+(r.id==='wormhole'?'<span style="font-size:11px;white-space:nowrap">◎↔◎</span>':r.icon)+'</span><div><b>'+r.name+'</b><p>'+r.text+'</p></div></div>').join('');
    openCard('<p class="kicker">'+(trial ? trial.title : 'Level '+level.id)+'</p><h2>'+(isNew ? (rules.length ? 'New mechanic' : gifted ? 'Your first Hard level' : 'Meteor Run unlocked') : 'How this level works')+'</h2>'+(!isNew ? '<p>Light every hoop in one flight, then reach the beacon. Pull back and release, or use Aim controls.</p>' : '')+rows+(gifted ? '<div class="reward-ledger"><strong>2 free Long Sights added</strong><p>Tap the eye before aiming to see the full flight path in gold. One is used only when you launch. If you miss twice, Aim help offers practice aim at no cost.</p></div>' : '')+(runNew ? '<div class="reward-ledger"><strong>Meteor Run</strong><p>Reach 5 stages for 80 stardust (enough for 2 Long Sights). A failed new level removes one stage, once per level.</p></div>' : '')+'<div class="btns"><button class="btn primary" id="b-mechanic">'+(isNew?'Try it':'Back to level')+'</button></div>');
    on('b-mechanic', () => { if (isNew) { rules.forEach(r => {save.tips['mechanic:'+r.id]=1;}); if(runNew) save.run.introPending=false; if(gifted) delete save.tips.sightPending; persist(); } closeCard(); });
  }

  function renderRunTag() {
    const el = $('g-run');
    if (save.run.active && mode === 'play') { el.textContent = 'METEOR RUN ' + save.run.stage + ' / ' + Meta.RUN_LEN; el.classList.add('on'); }
    else el.classList.remove('on');
  }

  // the element a tip introduces gets a ring on the board while the tip shows
  let spot = null;
  function spotFor(L) {
    const pl = L.planets || [], at = (o, r) => o ? { x: o.x, y: o.y, r } : null;
    switch (L.id) {
      case 1: return { x: L.start.x, y: L.start.y, r: 26 };
      case 2: return at(pl[0], (pl[0] || {}).r + 8);
      case 3: return at(L.hoops[0], L.hoops[0].w / 2 + 8);
      case 4: return at(pl[0], (pl[0] || {}).r + 10);
      case 6: return at(pl.find((p) => p.m < 0), 32);
      case 8: return at((L.rocks || [])[0], 24);
      case 9: return at(pl[0], (pl[0] || {}).r + 10);
      case 12: return at(L.hoops.find((h) => h.dir), L.hoops.find((h) => h.dir).w / 2 + 8);
      case 16: { const w = (L.worms || [])[0]; return w ? { x: w.ax, y: w.ay, r: w.r + 10 } : null; }
      case 22: { const b = (L.bumpers || [])[0]; return b ? { x: b.x, y: b.y, r: (b.len || 40) / 2 + 8 } : null; }
      case 27: return at(L.hoops.find((h) => h.order === 1), L.hoops[0].w / 2 + 8);
      case 32: return at((L.nebulae || [])[0], (L.nebulae[0] || {}).r + 6);
      case 38: return at(pl.find((p) => p.kind === 'hole'), 34);
    }
    return null;
  }

  // keep the level tip clear of the hoop counter and the Rules button above it on every screen size
  function clearTipOfHud() {
    const tipEl = $('g-tip'); tipEl.style.top = '';
    const above = [...document.querySelectorAll('#g-hoops .hb, #g-hoops .rules-btn')].map((e) => e.getBoundingClientRect().bottom).filter((y) => y > 0);
    if (!above.length) return;
    const need = Math.max(...above) + 8, now = parseFloat(getComputedStyle(tipEl).top) || 0;
    if (need > now) tipEl.style.top = need + 'px';
  }
  addEventListener('resize', () => { if (tipShown) clearTipOfHud(); });
  function showTip() {
    const tip = level.id === 1 ? 'Pull down anywhere to aim up. Fly through the pink hoop, then reach the beacon.' : level.tip || (level.id <= 9 ? 'Pull opposite the direction you want to fly. Light every hoop, then reach the beacon.' : 'Light all hoops in one shot, then reach the beacon.');
    tipShown = false;
    spot = null;
    if (tip && (!save.tips[level.id] || level.id <= 3)) {
      $('g-tip').textContent = tip; $('g-tip').classList.add('on'); tipShown = true; clearTipOfHud(); requestAnimationFrame(clearTipOfHud);
      spot = spotFor(level);
      placeTip();
    } else $('g-tip').classList.remove('on');
    const hand = $('g-hand');
    clearTimeout(handTimer);
    hand.classList.remove('on');
    if (level.id === 1 && !save.stars[1]) {
        handTimer = setTimeout(pointHand, 600);
    }
  }
  // the tip stays on screen until the first launch, so it must not hide the beacon or a hoop:
  // try the top first, then low above the start pad, and keep whichever covers nothing
  function placeTip() {
    const tip = $('g-tip'); if (!sideLevel()) return;
    tip.classList.remove('low'); tip.style.top = '';
    const objs = objBoxes();
    const hb = document.querySelector('#g-hoops .hb');
    const minTop = (hb ? hb.getBoundingClientRect().bottom : 90) + 8;
    const b0 = tip.getBoundingClientRect(), h = b0.height;
    const free = (y) => objs.every((o) => !(Math.min(b0.right, o.x1) - Math.max(b0.left, o.x0) > 0 && Math.min(y + h, o.y1) - Math.max(y, o.y0) > -4));
    // nearest free band to the top, then anywhere above the launch pad
    const low = innerHeight - 60 - (trial && trial.pad ? trial.pad + 16 : 0);
    for (let y = minTop; y + h < low; y += 6) if (free(y)) { tip.style.top = y + 'px'; return; }
    tip.style.top = minTop + 'px';
  }
  function pointHand() {
    const hand = $('g-hand'); if (!level) return;
    const p = worldToScreen(level.start.x, level.start.y);
    hand.style.left = (p.x - 28) + 'px'; hand.style.top = (p.y - 6) + 'px';
    hand.classList.remove('on'); void hand.offsetWidth; hand.classList.add('on');
  }
  function hideTip() {
    if (tipShown && mode === 'play' && level) { save.tips[level.id] = 1; persist(); }
    $('g-tip').classList.remove('on'); tipShown = false; spot = null;
    $('g-hand').classList.remove('on'); clearTimeout(handTimer);
  }

  function worldToScreen(x, y) { return { x: R.ox + x * R.s, y: R.oy + y * R.s }; }

  function renderComets() {
    const el = $('g-comets'); el.innerHTML = '';
    if (mode === 'trial') { el.innerHTML = '<span class="flights">' + (trial.flights ? trial.flights + (trial.flights === 1 ? ' flight' : ' flights') : 'Free flights') + '</span>'; return; }
    for (let i = 0; i < Meta.COMETS; i++) {
      const e = document.createElement('i');
      if (i >= cometsLeft) e.className = 'used';
      else if (cometsLeft === 1 && mode === 'play') e.className = 'last';
      el.appendChild(e);
    }
  }
  function renderHoops(c) {
    const el = $('g-hoops'); el.innerHTML = '';
    if (mode === 'shower') {
      const chip = document.createElement('div'); chip.className = 'hb gold';
      chip.innerHTML = '<span>Stardust '+save.dust+'</span><b>+' + showerTotal + ' this visit</b>';
      el.appendChild(chip); return;
    }
    if (mode === 'catch') {
      const chip = document.createElement('div'); chip.className = 'hb gold';
      const total = catchBase.dust.length, got = catchTaken.length;
      chip.setAttribute('aria-label', got + ' of ' + total + ' stars caught');
      const lab = document.createElement('span'); lab.textContent = 'Stars'; chip.appendChild(lab);
      const b = document.createElement('b'); b.textContent = got + '/' + total; chip.appendChild(b);
      const bonus = document.createElement('span'); bonus.textContent = 'All: +' + Catch.SWEEP_DUST + ' dust'; chip.appendChild(bonus);
      el.appendChild(chip); return;
    }
    if (!level || !solving()) return;
    const n = level.hoops.length; if (!n) return;
    const lit = c ? c.litCount : 0;
    const chip = document.createElement('div'); chip.className = 'hb' + (lit === n ? ' open' : '');
    chip.setAttribute('aria-label', lit + ' of ' + n + ' hoops lit');
    const lab = document.createElement('span'); lab.textContent = lit === n ? 'Reach beacon' : 'Light hoops'; chip.appendChild(lab);
    level.hoops.forEach((h, i) => { const e = document.createElement('i'); if (c && c.lit[i]) e.className = 'on'; chip.appendChild(e); });
    const b = document.createElement('b'); b.textContent = lit + '/' + n; chip.appendChild(b);
    el.appendChild(chip);
    const rule = document.createElement('button'); rule.className='rules-btn'; rule.textContent='Rules'; rule.setAttribute('aria-label','Explain this level’s mechanics');
    rule.onclick = e => { e.stopPropagation(); if (ready && !comet) { Audio.soft(); mechanicCard(boardRules(level), false, false); } };
    el.appendChild(rule);
    if (tipShown) clearTipOfHud();
  }
  function renderSight() {
    const b = $('g-sight');
    const showIt = mode === 'play' && (save.longSight > 0 || level.id >= Meta.LONGSIGHT_GIFT_AT);
    b.classList.toggle('show', showIt);
    b.classList.toggle('active', longSightOn);
    $('g-sight-n').textContent = save.longSight;
    b.querySelector('span').textContent = longSightOn ? 'Full path ON' : 'Long Sight';
    b.setAttribute('aria-pressed', String(longSightOn));
    b.disabled = false;
    if (!save.longSight) $('g-sight-n').textContent = '+';
    b.setAttribute('aria-label', save.longSight ? 'Long Sight, '+save.longSight+' left' : 'Get Long Sight');
  }
  $('g-sight').onclick = (e) => {
    e.stopPropagation();
    if (!ready || comet) return;
    if (mode !== 'play' || $('card').classList.contains('on')) return;
    if (!save.longSight) {
      openCard('<h2>Long Sight</h2><p>You have '+save.dust+' stardust.</p>'+exchangePanel()+
        '<div class="btns"><button class="btn" id="ls-no">Back to level</button></div>');
      on('ls-no', closeCard);
      exchangeAction(() => {
        closeCard(); longSightOn = true; renderSight();
        if (aim) setAim(aim.angle, aim.power);
        toast('Full path ON · applies when you launch', 2200);
      });
      return;
    }
    if (longSightOn) { longSightOn = false; Audio.soft(); }
    else if (save.longSight > 0) { longSightOn = true; $('g-sight').classList.remove('suggest'); Audio.tap(); toast('Long Sight ON: gold line shows the full flight', 2500); }
    renderSight();
    if (aim) setAim(aim.angle, aim.power);
  };
  $('g-back').onclick = (e) => {
    e.stopPropagation(); Audio.tap();
    if (comet) { toast('Let your comet finish its flight first.', 1500); return; }
    if (mode === 'shower') return endShower();
    if (mode === 'trial') return trial.leave();
    if (mode === 'catch') {
      if (catchShots === Catch.COMETS) return endCatch();
      openCard('<h2>End this round?</h2><p>Keep the stars you caught. You’ll lose '+catchShots+(catchShots===1?' unused comet.':' unused comets.')+'</p>'+
        '<div class="btns"><button class="btn primary" id="lv-stay">Keep playing</button><button class="btn" id="lv-go">End round</button></div>');
      on('lv-stay', closeCard); on('lv-go', () => { closeCard(); endCatch(); }); return;
    }
    // leaving after a shot is a miss for Meteor Run: ask first, so the step back is never a surprise
    if (mode === 'play' && save.run.active && cometsUsed > 0 && level && !save.stars[level.id] && !comet) {
      const losesStep = save.run.stage > 0 && save.run.backOn !== level.id;
      openCard('<h2>Leave this level?</h2><p>'+ (losesStep ? 'Meteor Run will drop to stage '+(save.run.stage-1)+' / '+Meta.RUN_LEN+'.' : 'Your Meteor Run stage is safe.')+' This attempt will end.</p>' +
        '<div class="btns"><button class="btn primary" id="lv-stay">Keep playing</button><button class="btn" id="lv-go">Leave</button></div>');
      on('lv-stay', closeCard);
      on('lv-go', () => { Meta.finishLevel(save, level, false, cometsUsed, 0); persist(); goHome(); });
      return;
    }
    goHome();
  };

  let toastT = null;
  function toast(msg, ms) {
    const el = $('g-toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms || 1800);
  }

  // ---------- input: drag back anywhere, release to launch
  let drag = null;
  const MIN_DRAG = 14;
  function dragScale() { return Math.max(150, Math.min(innerHeight * 0.36, 300)); }
  canvas.addEventListener('pointerdown', (e) => {
    if (!inSide() || aimPanelOpen || $('card').classList.contains('on')) return;
    if (mode === 'trial' && trial.grab && ready && !comet && !drag && trial.grab(e)) return;
    Audio.init();
    $('g-hand').classList.remove('on');
    if (!ready || comet) return;
    // a second finger never takes over a pull that is already going
    if (drag) return;
    // the player is aiming: get any message out of the way
    $('g-toast').classList.remove('on');
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, hist: [] };
    if (aimMemory) { aim = Object.assign({}, aimMemory, { preview: [] }); }
  });
  let aimMemory = null;
  const FINE = 0.25, FINE_HOLD = 320;
  let fineTimer = 0;
  function enterFine(ra, rp) {
    if (!drag || !aim || drag.fine) return;
    drag.fine = { ra, rp, a: aim.angle, p: aim.power };
    // the chip sits under the tip when a tip is showing, so neither covers the other
    const chip = $('g-fine'), tipEl = $('g-tip');
    chip.style.top = tipEl.classList.contains('on') ? (tipEl.getBoundingClientRect().bottom + 8) + 'px' : '';
    chip.classList.add('on');
    buzz(10); Audio.soft();
  }
  function leaveFine() { clearTimeout(fineTimer); $('g-fine').classList.remove('on'); }
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = drag.x0 - e.clientX, dy = drag.y0 - e.clientY;
    const len = Math.hypot(dx, dy);
    if (len < MIN_DRAG) { aim = null; restoreDragFeedback(); Audio.stretchEnd(); return; }
    const rawAngle = Math.atan2(dy, dx) / DEG;
    // pull length to power on a curve: the median winning shot uses 14% power, so a
    // relaxed half pull gives 25% and the soft end gets most of the finger travel
    const t = Math.max(0, Math.min(1, (len - MIN_DRAG) / dragScale()));
    const rawPower = t * t;
    // fine aim: hold the finger still for a moment and from then on the aim moves at a
    // quarter of the speed. On level 50 the winning window is 1 degree, about 3 px of finger
    // travel at a normal pull; in fine aim the same degree is about 13 px.
    let angle = rawAngle, power = rawPower;
    if (drag.fine) {
      let da = rawAngle - drag.fine.ra; da = ((da + 540) % 360) - 180;
      angle = drag.fine.a + da * FINE;
      power = Math.max(0, Math.min(1, drag.fine.p + (rawPower - drag.fine.rp) * FINE));
    } else {
      const still = drag.still;
      if (!still || Math.hypot(e.clientX - still.x, e.clientY - still.y) > 3) {
        drag.still = { x: e.clientX, y: e.clientY };
        clearTimeout(fineTimer);
        fineTimer = setTimeout(() => enterFine(rawAngle, rawPower), FINE_HOLD);
      }
    }
    drag.moved = true;
    if (tipShown) $('g-tip').classList.add('dim');
    setAim(angle, power);
    drag.hist.push({ t: e.timeStamp, x: e.clientX, y: e.clientY, angle, power });
    while (drag.hist.length > 2 && e.timeStamp - drag.hist[0].t > 160) drag.hist.shift();
  });
  // a finger rolls a few pixels as it lifts, which is a whole aim window on
  // a hard level: on release, go back to where the finger was resting
  function settleAim(e) {
    const h = drag.hist; if (!aim || h.length < 2 || drag.fine) return;
    const lift = h[h.length - 1];
    // a finger that rested before lifting did not roll: its last small correction was meant
    if (e.timeStamp - lift.t > 60) return;
    for (let i = h.length - 2; i >= 0; i--) {
      const s = h[i];
      if (lift.t - s.t > 90) break;
      if (Math.hypot(lift.x - s.x, lift.y - s.y) > 7) return; // a real move, keep it
      if (lift.t - s.t >= 40) { setAim(s.angle, s.power); return; }
    }
  }
  function setAim(angle, power) {
    const L = sideLevel();
    const step = Math.floor(power * 10), prevStep = aim ? Math.floor(aim.power * 10) : step;
    // Normal Sight is intentionally partial; the paid/earned assist reveals the whole flight.
    const early = mode === 'play' && L.id <= 9;
    const coached = mode === 'play' && save.settings.hints !== false && practiceAimOn;
    const duration = longSightOn || coached ? Sim.MAX_T + Sim.DT : (early ? 2.6 : !solving() ? Sim.MAX_T : trial ? trial.sight || 1.2 : L.hard ? 1.0 : 1.45);
    const result = (early || coached || longSightOn || !solving()) ? Sim.simulate(L, angle, power) : null;
    aim = { angle, power, long: longSightOn, coached, result, preview: Sim.preview(L, angle, power, duration / Sim.PREVIEW_T) };
    if (aimPanelOpen) updateAimPanel();
    if (drag) showDragFeedback();
    Audio.stretch(power);
    // a detent every tenth of power: you can feel the pull tighten
    if (step !== prevStep) buzz(power >= 1 ? 14 : 4);
  }
  // Use the same physics prediction for ordinary touch aiming as for precision controls.
  // This teaches the release timing without granting a winning shot or extra comet.
  function showDragFeedback() {
    if (!drag || !aim || !aim.result) return;
    const el = $('g-tip');
    if (!drag.tipSnapshot) drag.tipSnapshot = { text: el.textContent, on: el.classList.contains('on') };
    const won = aim.result.status === 'won';
    const next = aim.angle > 8 && aim.angle < 172 ? 'Pull down to aim upward' : mode === 'shower' ? (won ? 'Predicted reward: +'+(5*sideLevel().pads[aim.result.pad].mult)+' stardust' : 'No pad predicted · adjust aim') : mode === 'catch' ? 'Predicted catch: '+aim.result.dust+' stars' : won ? 'On target! Release to launch' : aim.result.lit + '/' + aim.result.of + ' hoops predicted · adjust your aim';
    const changed = el.textContent !== next;
    el.textContent = next;
    el.classList.remove('dim'); el.classList.add('on', 'live-aim');
    el.classList.toggle('on-target', mode==='catch' ? aim.result.dust>0 : won);
    if (changed) placeTip();
  }
  function restoreDragFeedback() {
    if (!drag || !drag.tipSnapshot) return;
    const el = $('g-tip'), old = drag.tipSnapshot;
    el.textContent = old.text; el.classList.toggle('on', old.on);
    el.classList.remove('live-aim', 'on-target', 'dim');
    delete drag.tipSnapshot;
    if (old.on) placeTip();
  }
  // A precision alternative to the slingshot: adjust the shot without spending a comet.
  function resetAimPanel() {
    aimPanelOpen = false;
    $('g-aim-dock').classList.remove('on'); $('hud').classList.remove('aiming'); $('g-aim-open').hidden = false;
  }
  function closeAimPanel(restore = true) {
    if (!aimPanelOpen) return;
    resetAimPanel(); if (restore && inSide()) { layout(); fitBoard(); if (tipShown) placeTip(); }
  }
  function updateAimPanel() {
    if (!aim) return;
    $('g-angle').value = aim.angle; $('g-power').value = aim.power;
    $('g-angle-v').textContent = Number((aim.angle + 90).toFixed(3)) + '°';
    $('g-power-v').textContent = Number((aim.power * 100).toFixed(1)) + '%';
    const lab = $('g-aim-label');
    lab.textContent = longSightOn ? 'Long Sight · full path' : aim.coached ? 'Practice assist · full path' : !solving() ? 'Preview your event shot' : 'Aim then launch';
    if (aim.result && mode === 'play') lab.textContent = (longSightOn ? 'Long Sight · ' : aim.coached ? 'Practice · ' : '') + (aim.result.status === 'won' ? 'On target! Launch when ready' : aim.result.lit + '/' + aim.result.of + ' hoops predicted');
    if (aim.result && mode === 'shower') lab.textContent = aim.result.status === 'won' ? 'Predicted reward: +' + (5 * sideLevel().pads[aim.result.pad].mult) + ' dust' : 'No pad predicted · adjust your shot';
    if (aim.result && mode === 'catch') lab.textContent = 'Predicted catch: ' + aim.result.dust + ' stars';
    lab.classList.toggle('target-ready', !!aim.result && (mode === 'catch' ? aim.result.dust > 0 : aim.result.status === 'won'));
    $('g-aim-help').textContent = mode === 'play' && level && missCount >= 2 ? 'Set practice aim' : 'Show guide';
  }
  $('g-aim-open').onclick = () => {
    if (!ready || comet || !inSide() || drag) return;
    Audio.init(); if (tipShown) hideTip(); aimPanelOpen = true;
    $('g-aim-dock').classList.add('on'); $('hud').classList.add('aiming');
    $('g-aim-help').hidden = mode !== 'play' || !level.witness || save.settings.hints === false;
    const w = aim || aimMemory || { angle: -90, power: 0.15 };
    layout(); fitBoard(); setAim(Math.max(-180,Math.min(0,w.angle)), w.power);
  };
  $('g-aim-close').onclick = () => { if (aim) aimMemory = {angle:aim.angle,power:aim.power}; aim = null; Audio.stretchEnd(); closeAimPanel(); };
  for (const id of ['g-angle','g-power']) $(id).oninput = () => { if (aimPanelOpen && ready && !comet && aim) setAim(id === 'g-angle' ? Number($(id).value) : aim.angle, id === 'g-power' ? Number($(id).value) : aim.power); };
  $('g-aim-fire').onclick = () => { if (ready && aim && !comet) { Audio.stretchEnd(); launch(); } };
  $('g-aim-help').onclick = () => {
    if (mode !== 'play' || !level.witness || !ready || save.settings.hints === false) return;
    J.track('hint', { kind: missCount >= 2 ? 'practice aim' : 'guide' });
    hintPath = Sim.preview(level,level.witness.angle,level.witness.power,3.5);
    if (missCount >= 2) {
      practiceAimOn = true;
      if (longSightOn) { longSightOn = false; renderSight(); }
      setAim(level.witness.angle, level.witness.power);
      toast('Practice aim set. Adjust it, then launch when ready.', 3000);
    } else toast('Gold dots show the starting direction. Match the power mark.', 3000);
  };
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') settleAim(e);
    const moved = drag.moved;
    restoreDragFeedback();
    drag = null; leaveFine();
    $('g-tip').classList.remove('dim');
    // a tap is not a shot: only a real pull launches (a tap used to re-fire the last aim)
    if (!aim || !moved) { aim = null; Audio.stretchEnd(); return; }
    // pulling toward the target aims the comet down and away: never spend a comet on that
    if (aim.angle > 8 && aim.angle < 172) {
      aim = null; Audio.stretchEnd(); Audio.soft();
      toast('Pull the other way: drag down, away from where you want to fly', 2600);
      if (level && level.id <= 3) pointHand();
      return;
    }
    launch();
  }
  canvas.addEventListener('pointerup', endDrag);
  // a cancelled pull never fires: the browser took the touch (a system gesture), the app lost
  // focus, or the screen turned. Only the finger that started the pull can cancel it.
  function cancelDrag() {
    if (!drag) return;
    restoreDragFeedback();
    drag = null; aim = null; leaveFine(); Audio.stretchEnd();
    $('g-tip').classList.remove('dim');
  }
  canvas.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) cancelDrag(); });
  canvas.addEventListener('lostpointercapture', (e) => { if (drag && e.pointerId === drag.id) cancelDrag(); });
  addEventListener('blur', cancelDrag);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelDrag(); });
  addEventListener('orientationchange', cancelDrag);

  // fine aim on a laptop: arrow keys nudge the last aim, space launches
  addEventListener('keydown', (e) => {
    if ((!inSide()) || !ready || comet || $('card').classList.contains('on') || /^(INPUT|BUTTON)$/.test(document.activeElement?.tagName || '')) return;
    const base = aim || aimMemory || { angle: -90, power: 0.5 };
    let a = base.angle, p = base.power, hit = true;
    if (e.key === 'ArrowLeft') a -= e.shiftKey ? 1 : 0.25;
    else if (e.key === 'ArrowRight') a += e.shiftKey ? 1 : 0.25;
    else if (e.key === 'ArrowUp') p = Math.min(1, p + 0.01);
    else if (e.key === 'ArrowDown') p = Math.max(0, p - 0.01);
    else if (e.key === ' ' || e.key === 'Enter') { if (aim) launch(); hit = false; e.preventDefault(); }
    else hit = false;
    if (hit) { e.preventDefault(); Audio.init(); if (tipShown) hideTip(); setAim(a, p); }
  });

  function launch() {
    if (!ready || comet || !aim || $('card').classList.contains('on')) return;
    const L = sideLevel();
    closeAimPanel(false);
    $('g-aim-open').hidden = true;
    if (tipShown) hideTip();
    Audio.duck(true);
    aimMemory = { angle: aim.angle, power: aim.power };
    comet = Sim.createShot(L, aim.angle, aim.power);
    comet.power = aim.power; comet.angle = aim.angle;
    // the same shot as the last miss, again: say so once instead of repeating the advice
    comet.repeat = !!(lastMiss && Math.abs(lastMiss.angle - aim.angle) < 0.6 && Math.abs(lastMiss.power - aim.power) < 0.04);
    comet.trail = []; flightPath = [comet.x, comet.y]; flightPath.breaks = [];
    Audio.launch(aim.power);
    buzz(12);
    R.burst(L.start.x, L.start.y, { n: 14, speed: 120, colors: R.trail[1] === 'prism' ? ['#fff'] : [R.trail[0], '#fff'], life: 0.4 });
    aim = null; practiceAimOn = false; ready = false; acc = 0; timeScale = 1; hitStop = 0; nearSlow = 0;
    if (mode === 'trial') { trial.flights++; renderComets(); if (trial.onLaunch) trial.onLaunch(); }
    if (mode === 'play') {
      cometsLeft--; cometsUsed++; renderComets();
      if (longSightOn) { J.track('hint', { kind: 'long sight' }); save.longSight--; longSightOn = false; persist(); renderSight(); }
    }
  }

  // ---------- simulation events to juice
  function handle(ev) {
    const L = sideLevel();
    for (const e of ev) {
      switch (e.type) {
        case 'hoop': {
          Audio.at(e.x).hoop(e.n - 1); Audio.at(null); buzz(15);
          R.hoopFx[e.i] = 1; if (L.motion) (comet.marks ||= []).push(e);
          R.burst(e.x, e.y, { n: 26, speed: 170, colors: ['#7dffe0', '#ffffff', '#ff9ccf'], life: 0.6, kind: 'star', size: 3 });
          R.ring(e.x, e.y, 'rgba(125,255,224,0.9)', 46, 0.45);
          const perfect = e.off < 0.25;
          if (perfect && comet) comet.perfects = (comet.perfects || 0) + 1;
          R.text(e.x, e.y - 14, perfect ? 'Perfect!' : (e.n + ' / ' + e.of), perfect ? '#fff2a8' : '#e9fff9', perfect ? 15 : 13);
          hitStop = 0.05;
          renderHoops(comet);
          if (e.n === e.of && L.hoops.length) { R.ring(L.portal.x, L.portal.y, 'rgba(120,255,230,0.9)', 70, 0.7); }
          break;
        }
        case 'clank': Audio.at(e.x).clank(e.speed); Audio.at(null); R.burst(e.x, e.y, { n: 8, speed: 90, colors: ['#ffd1ea'], life: 0.3 }); R.shake = Math.max(R.shake, 3); buzz(8); break;
        case 'bump': Audio.at(L.bumpers[e.i].x).bump(e.speed); Audio.at(null); R.bump[e.i] = 1; R.ring(L.bumpers[e.i].x, L.bumpers[e.i].y, 'rgba(198,255,107,0.9)', 40, 0.35); R.shake = Math.max(R.shake, 4); buzz(14); break;
        case 'warp': Audio.warp(); R.burst(e.fx, e.fy, { n: 16, speed: 110, colors: ['#c08bff', '#fff'], life: 0.4 }); R.burst(e.tx, e.ty, { n: 16, speed: 110, colors: ['#5dffc8', '#fff'], life: 0.4 }); comet.trail = []; buzz(10); break;
        case 'dust': if (mode === 'catch') { catchFx(e); break; } Audio.dust(comet.dustCount); R.burst(e.x, e.y, { n: 10, speed: 90, colors: ['#eaffb8', '#c6ff6b'], life: 0.4 }); R.text(e.x, e.y - 10, '+1', '#e2ffb0', 12); break;
        case 'locked': comet.beaconLocked = true; Audio.locked(); R.text(L.portal.x, L.portal.y - L.portal.r - 8, 'Light every hoop first', '#ffd1ea', 12); break;
        case 'wrongway': (comet.wrongHoops ||= new Set()).add(e.i); Audio.wrong(); R.text(e.x, e.y - 18, 'Wrong way', '#ffb3c8', 12); break;
        case 'order': (comet.orderHoops ||= new Set()).add(e.i); Audio.wrong(); R.text(e.x, e.y - 18, 'Not yet: ' + (comet.nextOrder) + ' first', '#ffb3c8', 12); break;
        case 'crash': Audio.crash(); buzz([30, 30, 40]); R.shake = 9; R.burst(e.x, e.y, { n: 40, speed: 220, colors: ['#ffffff', '#ffb3dc', '#ff8a5c', '#9d7bff'], life: 0.8, size: 3 }); R.ring(e.x, e.y, 'rgba(255,170,220,0.9)', 50, 0.5); break;
        case 'out': case 'drift': Audio.miss(); break;
        case 'switch': Audio.dust(4); Audio.soft(); buzz(14); R.burst(e.x, e.y, { n: 22, speed: 150, colors: ['#ffe08a', '#ffffff', '#7dffc8'], life: 0.5, kind: 'star', size: 3 }); R.ring(e.x, e.y, 'rgba(255,224,138,0.9)', 44, 0.45); break;
        case 'pad': break;
        case 'win': break;
      }
    }
  }

  // ---------- the loop
  const sideways = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse), (orientation: landscape) and (max-height: 460px)');
  let last = performance.now();
  function frame(now) {
    // the first rAF stamp can be older than the start time: never let time run backwards
    let dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    // a phone turned sideways: the board would be too small, so play waits
    if (sideways.matches) { requestAnimationFrame(frame); return; }
    if (mode === 'away') { requestAnimationFrame(frame); return; }   // the Living Sky draws itself
    if (mode === 'home') {
      // a home decoration must never stop the game loop: schedule the next frame first
      requestAnimationFrame(frame);
      try { R.frame({}, dt); if (Math.floor(now / 50) % 2 === 0) drawSky(R.time); drawHero(R.time); } catch (e) { console.warn('home art', e); }
      return;
    }
    $('g-aim-open').hidden = !ready || !!comet || aimPanelOpen || $('card').classList.contains('on');
    const aid = mode === 'play' && level && save.settings.hints !== false && missCount >= 2;
    $('g-aim-open').textContent = aid ? 'Aim help ✦' : 'Aim controls';
    $('g-aim-open').classList.toggle('assist-ready', !!aid);
    if (comet && comet.status === 'flying') stepComet(dt);
    else if (comet && endTimer > 0) {
      endTimer -= dt;
      if (comet.status === 'won' && solving()) {
        // spiral into the beacon
        const p = level.portal;
        comet.spin = (comet.spin || 0) + dt * 9;
        const k = Math.max(0, endTimer / 0.8);
        comet.x = p.x + Math.cos(comet.spin) * p.r * 0.7 * k;
        comet.y = p.y + Math.sin(comet.spin) * p.r * 0.26 * k;
        comet.scale = 0.4 + k * 0.6;
        pushTrail();
      }
      if (endTimer <= 0) afterShot();
    }
    const st = { comet, aim, ghosts, hint: hintPath, hintPower: hintPath && level && level.witness ? level.witness.power : null, spot: mode === 'play' ? spot : null, ready: ready && !aim };
    // first launch ever: a ghost pull shows the gesture until the first drag
    if (mode === 'play' && level && level.id === 1 && save.plays === 0 && ready && !aim && !comet && !drag) {
      const ph = (R.time % 2.2) / 2.2;
      const pw = ph < 0.15 ? 0 : Math.min(1, (ph - 0.15) / 0.5) * 0.5;
      if (pw > 0.02) { st.aim = { angle: -90, power: pw, preview: Sim.preview(level, -90, pw), demo: true }; st.ready = false; }
    }
    if (trial && trial.before) trial.before(R, dt);
    R.frame(st, dt);
    if (trial && trial.draw) trial.draw(R, dt);
    requestAnimationFrame(frame);
  }

  function pushTrail() {
    comet.trail.push(comet.x, comet.y);
    if (comet.trail.length > 70) comet.trail.splice(0, 2);
  }

  function stepComet(dt) {
    const L = sideLevel();
    if (hitStop > 0) { hitStop -= dt; return; }
    // slow motion on the final approach, when the beacon is open
    let target = trial && trial.slow ? 0.5 : 1;   // slow practice: the same steps, spent at half the pace
    if (solving() && comet.litCount === L.hoops.length) {
      const d = Math.hypot(comet.x - L.portal.x, comet.y - L.portal.y);
      if (d < 75) target = 0.42;
    }
    if (nearSlow > 0) { nearSlow -= dt; target = Math.min(target, 0.35); }
    timeScale += (target - timeScale) * Math.min(1, dt * 10);
    acc += dt * timeScale;
    const ev = [];
    while (acc >= Sim.DT && comet.status === 'flying') {
      const px = comet.x, py = comet.y, warpBefore = comet.warpSerial;
      Sim.step(L, comet, ev);
      const warped = comet.warpSerial !== warpBefore;
      if (comet.status === 'flying' && !warped) nearMiss(L.motion ? Sim.now(L, comet) : L, px, py);
      acc -= Sim.DT;
      if (warped) { flightPath.breaks.push(flightPath.length / 2); comet.trail = []; }
      if (warped || (Math.round(comet.t / Sim.DT) & 1) === 0) { pushTrail(); flightPath.push(comet.x, comet.y); }
    }
    if (ev.length) handle(ev);
    // sparks shed from a fast comet
    sparkT -= dt * timeScale;
    if (sparkT <= 0 && comet.status === 'flying') {
      const sp = Math.hypot(comet.vx, comet.vy);
      sparkT = sp > 300 ? 0.025 : 0.05;
      R.burst(comet.x, comet.y, { n: 1, speed: 30, colors: [R.trail[1] === 'prism' ? '#ffffff' : R.trail[0], '#ffffff'], life: 0.35, size: 1.5 });
    }
    if (comet.status !== 'flying') {
      flightPath.push(comet.x, comet.y);
      if (comet.status === 'won') {
        if (solving()) {
          const allPerfect = L.hoops.length > 1 && (comet.perfects || 0) === L.hoops.length;
          Audio.win(L.hoops.length, allPerfect); buzz([20, 40, 20, 40, 60]); R.flash = 1;
          if (allPerfect) R.text(L.portal.x, L.portal.y - L.portal.r - 14, 'Perfect shot!', '#fff2a8', 16);
          R.burst(L.portal.x, L.portal.y, { n: 60, speed: 260, colors: ['#ffffff', '#7dffe0', '#ff9ccf', '#c6ff6b'], life: 1.1, kind: 'star', size: 4 });
          R.ring(L.portal.x, L.portal.y, 'rgba(255,255,255,0.9)', 120, 0.8);
          R.shake = Math.max(R.shake, 4);
          // the shot becomes a constellation: each threaded hoop is a star on the line,
          // placed where the flight crossed it (its share of the path)
          {
            const fp = flightPath, m = fp.length / 2, stars = [];
            (comet.marks || L.hoops).forEach((h) => {
              let best = 0, bd = 1e9;
              for (let i = 0; i < m; i++) { const d = (fp[i * 2] - h.x) ** 2 + (fp[i * 2 + 1] - h.y) ** 2; if (d < bd) { bd = d; best = i; } }
              stars.push({ x: fp[best * 2], y: fp[best * 2 + 1], at: best / Math.max(1, m - 1) });
            });
            stars.push({ x: fp[fp.length - 2], y: fp[fp.length - 1], at: 1 });
            R.signature(fp, stars, allPerfect);
          }
          const px = L.portal.x, py = L.portal.y;
          setTimeout(() => { R.ring(px, py, 'rgba(125,255,224,0.8)', 190, 0.9); R.burst(px, py, { n: 24, speed: 340, colors: ['#7dffe0', '#ffffff'], life: 0.7, kind: 'star', size: 2 }); }, 180);
          endTimer = 0.8;
        } else { showerLanded(); endTimer = R.reduced ? .9 : (save.shower.shots ? 1.05 : 1.38); }
      } else {
        endTimer = 0.75;
      }
    }
  }

  // near misses: crossing a hoop's line just outside a post, or skimming past
  // an open beacon. Read-only on the flight, so the solver's numbers still hold.
  let nearSlow = 0, sparkT = 0;
  function nearMiss(L, px, py) {
    const c = comet;
    if (!solving()) return;
    if (!c.nearHoop) c.nearHoop = [];
    L.hoops.forEach((h, i) => {
      if (c.lit[i] || c.nearHoop[i]) return;
      if (Sim.nearHoop(h, px, py, c.x, c.y, 24)) { c.nearHoop[i] = true; c.near = true; flagNear(c.x, c.y); }
    });
    const p = L.portal;
    if (!c.nearPortal && c.litCount === L.hoops.length) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < p.r + 22) c.portalMin = Math.min(c.portalMin || 1e9, d);
      else if (c.portalMin && d > p.r + 30) { c.nearPortal = true; c.near = true; flagNear(p.x, p.y - p.r); }
    }
  }
  function flagNear(x, y) {
    nearSlow = 0.28;
    R.text(x, y - 16, 'So close', '#ffe08a', 13);
    R.ring(x, y, 'rgba(255,224,138,0.7)', 30, 0.35);
    Audio.near(); buzz(6);
  }

  // early levels: after the second miss, the start of a winning path shows as gold dots
  const HINT_UNTIL = 50;
  // a level that brings a new idea (it has a tip) is practice: up to nine comets, no fail
  // card. Hard levels and every other level keep three comets.
  const PRACTICE_MAX = 12;
  function practiceLevel(l) { return !!(l && !l.hard && (l.id <= 9 || l.tip)); }
  let lastMiss = null;
  let hintPath = null, missCount = 0;
  function maybeHint() {
    missCount++;
    if (hintPath || !level.witness || save.settings.hints === false) return false;
    // Offer help before the last comet, but never reveal the solution automatically.
    return missCount >= 2 && level.id <= HINT_UNTIL;
  }

  function afterShot() {
    Audio.duck(false);
    layout(); fitBoard();
    if (mode === 'shower') return showerNext();
    if (mode === 'catch') return catchNext();
    if (mode === 'trial') return trialNext();
    const c = comet;
    if (c.status === 'won') {
      const firstWin = !save.stars[level.id];
      const frontier = !save.stars[level.id];
      const res = Meta.finishLevel(save, level, true, cometsUsed, c.dustCount);
      res.catch = frontier ? Catch.addSparks(save, cometsUsed) : null;
      res.firstWin = firstWin;
      J.track('level_end', { level: level.id, result: 'win', ms: Date.now() - levelFrom }); if (level.id === 1 && firstWin) J.track('tutorial', { step: 'done' });
      res.shot = { id: 'c' + level.id, angle: c.angle, power: c.power };
      paid('stardust', res.dust, 'level'); if (res.run?.done) { act('meteor run', 'done'); paid('stardust', res.run.reward, 'meteor run'); }
      persist();
      comet = null;
      return winCard(res);
    }
    const hinted = maybeHint();
    lastMiss = { angle: c.angle, power: c.power };
    const previous = flightPath.slice(); previous.breaks = (flightPath.breaks || []).slice();
    ghosts.push(previous);
    if (ghosts.length > 3) ghosts.shift();
    const reason = missReason(c);
    comet = null;
    if (cometsLeft > 0) {
      ready = true; renderHoops(null);
      if (save.settings.hints !== false && missCount >= 2) { toast(reason + (cometsLeft === 1 ? ' · last comet' : '') + '. Aim help → Set practice aim.', 3600); Audio.soft(); }
      else if (hinted) { toast('Hint: follow the gold dots and pull to the gold mark', 3000); Audio.soft(); }
      // fine aim is taught when it is needed: the first near miss on a precise level
      else if (c.near && level.id >= 15 && !save.tips.fine) {
        save.tips.fine = 1; persist();
        toast('So close! Hold your finger still while aiming: the aim slows down for fine tuning', 3600);
      }
      else if (c.repeat) toast('Same shot as last time. Change the aim or the pull', 2600);
      else toast((c.near && (c.litCount > 0 || c.nearPortal) ? 'So close! ' : '') + reason + (cometsLeft === 1 ? '  ·  last comet' : ''), 2600);
      renderComets();
      // the last comet is announced three ways (text, a pulse on the counter, a
      // double tap on the hand), so a fail is never a surprise
      if (cometsLeft === 1) {
        const el = $('g-comets'); el.classList.remove('last'); void el.offsetWidth; el.classList.add('last');
        buzz([14, 70, 14]); Audio.lastOne();
      }
    } else if (practiceLevel(level) && cometsUsed < PRACTICE_MAX) {
      // a level that teaches a new idea is practice: the comets refill instead of a fail
      cometsLeft = Meta.COMETS; ready = true; renderHoops(null); renderComets();
      toast('Practice comets: three more tries' + (hintPath ? '. Follow the gold dots' : ''), 3000); Audio.soft();
    } else {
      const frontier = !save.stars[level.id];
      const res = Meta.finishLevel(save, level, false, cometsUsed, 0);
      res.catch = frontier ? Catch.addSparks(save, cometsUsed) : null;
      persist();
      J.track('level_end', { level: level.id, result: 'fail', ms: Date.now() - levelFrom });
      Audio.fail();
      failCard(res, reason);
    }
  }

  function startTrial(t) {
    if (drag) cancelDrag();
    resetAimPanel(); aimMemory = null; aim = null; comet = null;
    trial = Object.assign({ flights: 0 }, t); mode = 'trial'; level = Sim.prepare(t.level);
    Audio.setKey(1 + (t.seed % 5) * 10);
    show('home', false); show('sheet', false); show('hud', true); closeCard(); $('g-tools').classList.remove('on');
    layout(); R.setLevel(level, 400 + t.seed);
    ghosts = t.ghost ? [t.ghost] : []; hintPath = null; missCount = 0; lastMiss = null; spot = null; longSightOn = false; practiceAimOn = false; endTimer = 0; ready = true;
    $('g-num').textContent = t.mark || '✧'; $('g-name').textContent = t.name;
    $('g-hard').className = 'hard'; const lv = $('g-hard').parentNode, nm = $('g-name'); lv.classList.remove('is-hard', 'cut');
    requestAnimationFrame(() => { if (nm.scrollWidth > nm.clientWidth + 1) lv.classList.add('cut'); });
    renderComets(); renderHoops(null); renderSight(); renderRunTag(); fitBoard();
    clearTimeout(handTimer); $('g-hand').classList.remove('on');
    $('g-tip').classList.remove('on'); tipShown = false;
    if (t.tip) { $('g-tip').textContent = t.tip; $('g-tip').classList.add('on'); tipShown = true; placeTip(); }
  }
  // the board changed under the player's hands (a part moved): same flight rules, new layout
  function trialLevel(l) { level = Sim.prepare(l); trial.level = l; R.level = level; if (aim) aim = null; renderHoops(null); }
  function trialNext() {
    const c = comet, path = flightPath.slice(); path.breaks = (flightPath.breaks || []).slice();
    comet = null;
    if (c.status === 'won') return trial.onWin({ flights: trial.flights, angle: c.angle, power: c.power, perfects: c.perfects || 0, path });
    missCount++; lastMiss = { angle: c.angle, power: c.power };
    ghosts = save.side.ghost ? [path] : []; ready = true; renderHoops(null);
    toast((c.near && (c.litCount > 0 || c.nearPortal) ? 'So close. ' : '') + (c.repeat ? 'Same flight as before. Change the aim or the pull' : missReason(c)), 2800);
    if (trial.onMiss) trial.onMiss(c, path);
  }

  // advice from the player's own shot, not from the answer: the miss is replayed with
  // small changes (a stronger or softer pull, a little left or right). Advice is given
  // only when every change that does better points the same way; otherwise none.
  function powerAdvice(c) {
    if (c.power == null || c.angle == null || !level) return '';
    const tip = Diagnose.advise(level, c.angle, c.power);
    return tip ? '. ' + tip : '';
  }
  function missReason(c) {
    const lit = c.litCount, of = level.hoops.length;
    const hoops = of === 1 ? (lit ? 'the hoop lit' : 'the hoop missed') : (of ? lit + ' of ' + of + ' hoops' : '');
    switch (c.reason) {
      case 'planet': return 'Hit a planet' + (of ? ', ' + hoops : '');
      case 'hole': return 'Lost in the black hole' + (of ? ', ' + hoops : '');
      case 'rock': return 'Hit a rock' + (of ? ', ' + hoops : '');
      case 'drift': return 'Drifted too long' + (of ? ', ' + hoops : '');
      default:
        if (lit < of && c.orderHoops && [...c.orderHoops].some(i => !c.lit[i])) return 'Crossed a numbered hoop out of order. Light hoop ' + c.nextOrder + ' first';
        if (lit < of && c.wrongHoops && [...c.wrongHoops].some(i => !c.lit[i])) return 'Crossed a one-way hoop against its arrow';
        if (lit < of && c.beaconLocked) return 'Reached the beacon before lighting all hoops (' + lit + '/' + of + ')';
        return (lit < of ? (of === 1 ? 'Missed the hoop' : 'Missed: ' + hoops + ' lit') : 'Every hoop lit, then missed the beacon') + powerAdvice(c);
    }
  }

  // ---------- cards
  // a full page over the sky, for the optional modes: a title, a way back, one scrolling column
  function openSheet(title, html, back, onMount) {
    if (mode !== 'home') goHome();
    closeCard(); show('home', false); show('sheet', true);
    const el = $('sheet');
    el.innerHTML = '<header><button class="icon-btn" id="sh-back" aria-label="Back"><i class="ic-back"></i></button><h1>' + title + '</h1></header><div class="sh-body">' + html + '</div>';
    el.querySelector('.sh-body').scrollTop = 0;
    on('sh-back', back || goHome);
    if (onMount) onMount(el);
  }
  // the Living Sky takes the whole screen; the board and Home stop drawing meanwhile
  function goAway() { if (mode !== 'home') goHome(); closeCard(); mode = 'away'; show('home', false); show('sheet', false); show('skyroom', true); }
  function openCard(html, onMount) {
    if (drag) cancelDrag();
    const c = $('card'); c.classList.remove('revealing'); c._chimed = false; c.innerHTML = html;
    $('veil').classList.add('on'); c.classList.add('on'); c.scrollTop=0;
    const exit = c.querySelector('#b-retry') ? 'b-map' : c.querySelector('#s-done,#b-close,#ls-no,#lv-stay')?.id ||
      (c.querySelector('#b-buy') && mode === 'home' ? 'b-ok' : null);
    if (exit) {
      const x = document.createElement('button');
      x.className = 'card-x'; x.textContent = '×';
      x.setAttribute('aria-label', exit === 'b-map' ? 'Sky map' : 'Close');
      x.onclick = () => $(exit).click(); c.appendChild(x);
    }
    if (onMount) onMount(c);
  }
  function closeCard() { $('card').classList.remove('on'); $('veil').classList.remove('on'); }
  function on(id, fn) { const el = document.getElementById(id); if (el) el.onclick = () => { Audio.tap(); fn(); }; }

  // ---------- the constellation, drawn inside cards (win moment and the full reveal)
  function skyPts(c, size) {
    const k = size / 100, pad = 0.08 * size;
    return SHAPES[c].pts.map(([x, y]) => [pad + x * k * 0.84, pad + y * k * 0.84]);
  }
  function sparkle(g, x, y, sp, core, fill) {
    g.fillStyle = fill; g.beginPath();
    g.moveTo(x, y - sp); g.quadraticCurveTo(x, y, x + sp, y); g.quadraticCurveTo(x, y, x, y + sp);
    g.quadraticCurveTo(x, y, x - sp, y); g.quadraticCurveTo(x, y, x, y - sp); g.fill();
    g.beginPath(); g.arc(x, y, core, 0, Math.PI * 2); g.fill();
  }
  // o: { t, isLit(i), fresh: index of the star being added, arrived, lineP (0..1 for the new lines),
  //      reveal (0..1 draws every line in order), glow (0..1 extra shine) }
  function paintMini(cv, c, o) {
    const g = cv.getContext('2d'), size = cv.clientWidth, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(size * dpr) || cv.height !== cv.width) { cv.width = cv.height = Math.round(size * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
    const P = skyPts(c, size), sh = SHAPES[c], t = o.t || 0;
    const bd = g.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.5);
    bd.addColorStop(0, 'rgba(100,90,255,' + (0.14 + (o.glow || 0) * 0.25) + ')'); bd.addColorStop(1, 'rgba(100,90,255,0)');
    g.fillStyle = bd; g.fillRect(0, 0, size, size);
    const lit = (i) => i === o.fresh ? !!o.arrived : o.isLit(i);
    g.lineCap = 'round';
    sh.lines.forEach(([a, b], li) => {
      let p = 0;
      if (o.reveal != null) p = Math.max(0, Math.min(1, o.reveal * sh.lines.length - li));
      else if (lit(a) && lit(b)) p = (a === o.fresh || b === o.fresh) ? (o.lineP || 0) : 1;
      g.strokeStyle = 'rgba(190,180,255,0.13)'; g.lineWidth = 1; g.setLineDash([2, 5]);
      g.beginPath(); g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); g.stroke(); g.setLineDash([]);
      if (p > 0) {
        const from = (b === o.fresh) ? a : (a === o.fresh ? b : a), to = from === a ? b : a;
        const x = P[from][0] + (P[to][0] - P[from][0]) * p, y = P[from][1] + (P[to][1] - P[from][1]) * p;
        g.strokeStyle = 'rgba(127,246,255,0.35)'; g.lineWidth = 5;
        g.beginPath(); g.moveTo(P[from][0], P[from][1]); g.lineTo(x, y); g.stroke();
        g.strokeStyle = 'rgba(220,252,255,0.95)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(P[from][0], P[from][1]); g.lineTo(x, y); g.stroke();
      }
    });
    P.forEach(([x, y], i) => {
      const on = o.reveal != null ? o.reveal * sh.lines.length > 0.2 : lit(i);
      if (on) {
        const fresh = i === o.fresh && o.arrived;
        const rr = 14 + (fresh ? 8 + Math.sin(t * 6) * 3 : 0) + (o.glow || 0) * 6;
        const rg = g.createRadialGradient(x, y, 0, x, y, rr);
        rg.addColorStop(0, fresh ? 'rgba(255,240,170,0.8)' : 'rgba(127,246,255,0.5)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
        sparkle(g, x, y, o.mini ? 4.5 : fresh ? 11 : 8, o.mini ? 1.5 : fresh ? 3 : 2.4, '#ffffff');
      } else sparkle(g, x, y, 5, 1.5, 'rgba(205,200,255,0.45)');
    });
    if (o.ring > 0 && o.fresh != null) {
      const [x, y] = P[o.fresh], k = 1 - o.ring;
      g.strokeStyle = 'rgba(255,240,170,' + o.ring + ')'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 6 + k * 34, 0, Math.PI * 2); g.stroke();
    }
    return P;
  }
  function winCard(res) {
    const id = level.id;
    const finale = res.firstWin && skyComplete();
    const nextL = finale ? null : LEVELS[id];
    const rows = [];
    let d = 0.05;
    const row = (html) => { rows.push('<div class="row" style="animation-delay:' + d.toFixed(2) + 's">' + html + '</div>'); d += 0.055; };
    // the first stardust says what it is for, once
    const dustWhy = res.dust && !save.tips.dust ? ' <small class="why">buys Long Sight</small>' : '';
    if (dustWhy) { save.tips.dust = 1; persist(); }
    if (res.dust) row('<i class="ic-dust"></i> Stardust' + dustWhy + ' <b class="earned">+' + res.dust + '</b>');
    else if (res.dustFound) row('<i class="ic-dust"></i> Stardust <b>already found</b>');
    if (res.gift) row('<i class="ic-eye"></i> First Hard level: Long Sight <b>+' + res.gift.longSight + '</b>');
    // a meter that did not move this win is noise: show it only when it filled or opened
    if (res.shower?.full) row('<span>Comet Shower</span><b>Full · play ' + save.shower.shots + ' shots</b>');
    if (res.shower && (res.shower.open || res.shower.added > 0)) row('<span>Comet Shower</span><span class="meter"><i style="width:' + (res.shower.open ? 100 : res.shower.charge / Meta.SHOWER_FULL * 100) + '%"></i></span><b>' + (res.shower.open ? save.shower.shots + (save.shower.shots === 1 ? ' shot' : ' shots') + ' ready' : res.shower.charge + '/' + Meta.SHOWER_FULL) + '</b>');
    if (res.catch) row('<span>Starcatch</span><span class="meter gold"><i style="width:' + (res.catch.rounds ? 100 : res.catch.sparks / Catch.SPARKS * 100) + '%"></i></span><b>' + (res.catch.rounds ? res.catch.rounds + (res.catch.rounds === 1 ? ' round ready' : ' rounds ready') : res.catch.sparks + '/' + Catch.SPARKS) + '</b>');
    if (res.run && !res.run.done) row('Meteor Run' + (res.run.polish ? ', new best star' : '') + ' <b>' + res.run.stage + ' / ' + Meta.RUN_LEN + '</b>');
    if (save.streak >= 3) row('Win streak <b>' + save.streak + '</b>');
    const relief = cometsUsed >= 3 || (save.fails > 0 && res.stars === 1);
    const title = relief ? 'You did it!' : (res.stars === 3 ? 'Brilliant!' : 'Level clear');
    const myC = Meta.constellationOf(id), fresh = id - myC * 10 - 1;
    let litBefore = 0; for (let i = 1; i <= 10; i++) if (save.stars[myC * 10 + i] && (myC * 10 + i !== id || !res.firstWin)) litBefore++;
    const nc = Meta.constellationOf(id + 1);
    let left = 0; for (let i = 1; i <= 10; i++) if (!save.stars[nc * 10 + i]) left++;
    const nextLine = !nextL ? '' : (res.constellation ? '' : (left === 1 ? '1 more win to finish the ' + Meta.CONSTELLATIONS[nc].name : ''));
    openCard(
      '<h2>' + title + '</h2><p class="sub">Level ' + id + ' · ' + level.name + '</p>' +
      '<div class="stars"><i></i><i></i><i></i></div>' + (res.stars < 3 ? '<p class="starwhy">Win with the first comet for 3 stars</p>' : '') +
      '<div class="wsky"><canvas id="w-sky"></canvas><div class="wsky-l"><b>The ' + Meta.CONSTELLATIONS[myC].name + '</b><span id="w-count">' + (litBefore) + ' / 10</span></div></div>' +
      '<div class="rows">' + rows.join('') + '</div>' +
      (res.run && res.run.done ? '<div class="prize meteor" role="status"><b>Meteor Run · +'+res.run.reward+' stardust</b><small>Balance: '+save.dust+' · '+Meta.LONGSIGHT_PRICE+' per Long Sight</small></div>' : '') +
      (nextLine ? '<p class="note">' + nextLine + '</p>' : '') + '<div id="t-more"></div>' +
      '<div class="btns">' + (nextL ? '<button class="btn primary" id="b-next">Next: level ' + (id + 1) + (nextL.hard ? ' (Hard)' : '') + '</button>' : '<button class="btn primary" id="b-map">' + (finale ? 'Complete the sky' : 'See the sky') + '</button>') +
      (nextL ? '<button class="btn" id="b-map">Sky map</button>' : '') + '</div>',
      (c) => {
        c.querySelectorAll('.rows .row').forEach(r => {
          if (r.querySelector('.ic-eye,.ic-dust') || /ready$/.test(r.textContent)) r.classList.add('highlight');
        });
        const stars = c.querySelectorAll('.stars i');
        stars.forEach((s, i) => setTimeout(() => { s.classList.add('in'); if (i < res.stars) { s.classList.add('lit'); Audio.star(i); buzz(10); } }, 180 + i * 170));
        winSky(c, res, myC, fresh, litBefore);
        if (res.dust) Audio.dust(3);
        if (res.shot) host.winExtras.forEach((f) => f(c.querySelector('#t-more'), res.shot));
      });
    // at most one extra card follows a win (js/pacing.js); everything else waits on Home
    const after = (go, nextId) => () => {
      if (finale) return res.constellation ? constellationCard(res.constellation, skyFinale) : skyFinale();
      const card = Pacing.nextCard(save, res, visit); persist();
      cardBefore = !!card;
      if (card === 'constellation') return constellationCard(res.constellation, go);
      if (card === 'shower') return showerReadyCard(go, nextId);
      if (card === 'catch') { visit.catchNudged = true; return catchReadyCard(go, nextId ? { id: nextId } : null); }
      go();
    };
    on('b-next', after(() => startLevel(id + 1), id+1));
    on('b-map', after(goHome));
  }

  // the payoff: the level's star leaves the card, flies into the constellation and wires itself in
  function winSky(card, res, c, fresh, litBefore) {
    const cv = card.querySelector('#w-sky'); if (!cv) return;
    const isLit = (i) => !!save.stars[c * 10 + i + 1];
    const st = { t: 0, isLit, fresh: res.firstWin ? fresh : null, arrived: !res.firstWin, lineP: 1, ring: 0 };
    const t0 = performance.now();
    let flyEl = null, flown = false;
    const FLY_AT = 0.85, FLY_FOR = 0.62;
    const loop = (now) => {
      if (!cv.isConnected) return;
      const T = (now - t0) / 1000; st.t = T;
      if (res.firstWin && !flown && T >= FLY_AT) {
        flown = true;
        const from = card.querySelectorAll('.stars i')[Math.max(0, res.stars - 1)].getBoundingClientRect();
        const cr = card.getBoundingClientRect(), vr = cv.getBoundingClientRect();
        const P = skyPts(c, cv.clientWidth)[fresh];
        flyEl = document.createElement('div'); flyEl.className = 'flystar'; card.appendChild(flyEl);
        flyEl._a = [from.left + from.width / 2 - cr.left, from.top + from.height / 2 - cr.top + card.scrollTop];
        flyEl._b = [vr.left + P[0] - cr.left, vr.top + P[1] - cr.top + card.scrollTop];
        Audio.launch(0.4);
      }
      if (flyEl) {
        const k = Math.min(1, (T - FLY_AT) / FLY_FOR), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const [ax, ay] = flyEl._a, [bx, by] = flyEl._b, mx = (ax + bx) / 2 + 60, my = Math.min(ay, by) - 40;
        const x = (1 - e) * (1 - e) * ax + 2 * (1 - e) * e * mx + e * e * bx, y = (1 - e) * (1 - e) * ay + 2 * (1 - e) * e * my + e * e * by;
        flyEl.style.transform = 'translate(' + (x - 14) + 'px,' + (y - 14) + 'px) scale(' + (1.3 - e * 0.6) + ') rotate(' + (e * 260) + 'deg)';
        if (k >= 1) {
          flyEl.remove(); flyEl = null;
          st.arrived = true; st.lineP = 0; st.ring = 1;
          Audio.hoop(4); buzz([12, 30, 18]);
          const cnt = card.querySelector('#w-count'); if (cnt) { cnt.textContent = (litBefore + 1) + ' / 10'; cnt.classList.add('bump'); }
        }
      }
      if (st.arrived && st.lineP < 1) st.lineP = Math.min(1, st.lineP + 1 / 24);
      if (st.ring > 0) st.ring = Math.max(0, st.ring - 1 / 40);
      paintMini(cv, c, st);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  function failCard(res, reason) {
    const runLine = res.run ? (res.run.stepBack ? '<p>Meteor Run steps back to <b>' + res.run.stage + ' / ' + Meta.RUN_LEN + '</b>. Not over.</p>' : '') : '';
    const canSight = save.longSight > 0;
    const canBuy = !canSight && save.dust >= Meta.LONGSIGHT_PRICE && level.id >= Meta.LONGSIGHT_GIFT_AT;
    openCard(
      '<div class="failart" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<h2>Out of comets</h2><p class="sub">Level ' + level.id + ' · ' + level.name + '</p>' +
      '<p><span class="reason">' + reason + '</span></p>' +
      '<p class="note">Your last three flights stay on the board as guides. Adjust your next shot or use optional practice.</p>' + runLine +
      '<div class="btns">' +
      '<button class="btn primary" id="b-retry">Try again<small>' + Meta.COMETS + ' fresh comets</small></button>' +
      (save.settings.hints !== false && level.witness ? '<button class="btn cyan" id="b-practice">Practice with guidance<small>Set up a safe shot, then launch yourself</small></button>' : '') +
      (canSight ? '<button class="btn cyan" id="b-sight">Try again with Long Sight<small>you have ' + save.longSight + '</small></button>' : '') +
      (canBuy ? '<button class="btn cyan" id="b-buy">Long Sight for ' + Meta.LONGSIGHT_PRICE + ' stardust<small>reveals the full flight path</small></button>' : '') +
      (save.catch.rounds > 0 ? '<button class="btn gold" id="b-catch">Play Starcatch<small>win stars for Long Sight</small></button>' : '') +
      '<button class="btn" id="b-map">Sky map</button></div>');
    const keep = ghosts.slice();
    on('b-catch', () => {const ret={id:level.id,ghosts:keep.slice(),hint:hintPath,miss:missCount}; catchReadyCard(() => failCard(res,reason),ret);});
    const keepHint = hintPath, keepMiss = missCount;
    on('b-retry', () => { startLevel(level.id); ghosts = keep; hintPath = keepHint; missCount = keepMiss; });
    on('b-practice', () => { const id = level.id; startLevel(id); ghosts = keep; missCount = Math.max(keepMiss, level.hard ? 4 : 3); $('g-aim-open').click(); $('g-aim-help').click(); });
    on('b-sight', () => { startLevel(level.id); ghosts = keep; missCount = keepMiss; hintPath = keepHint; longSightOn = true; renderSight(); });
    on('b-buy', () => { if (!Meta.buyLongSight(save)) return; persist(); startLevel(level.id); ghosts = keep; missCount = keepMiss; hintPath = keepHint; longSightOn = true; renderSight(); });
    on('b-map', goHome);
  }

  function skyFinale() {
    const stars = Meta.totalStars(save);
    const chase = LEVELS.find(l => save.stars[l.id] < 3);
    const scenes = Meta.CONSTELLATIONS.map(c => '<figure><canvas aria-hidden="true"></canvas><figcaption>'+c.name+'</figcaption></figure>').join('');
    openCard('<p class="kicker">50 of 50 levels</p><h2>The sky is whole</h2>' +
      '<div class="whole-sky">'+scenes+'</div>' +
      '<p>From the first light of the Kite to the last star of the Hoop, your comet traced all five constellations.</p>' +
      '<div class="sky-score">★ '+stars+' / '+LEVELS.length*3+'</div>' +
      '<p class="note">'+(chase ? 'Every trail is yours. Replay levels to collect the remaining stars.' : 'Three stars on every level. Every trail unlocked.')+'</p>' +
      '<div class="btns"><button class="btn primary" id="sky-home">Return to sky map</button>' +
      (chase ? '<button class="btn" id="sky-chase">Chase 3 stars · Level '+chase.id+'</button>' : '')+'</div>', c => {
        const cvs = [...c.querySelectorAll('.whole-sky canvas')];
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const start = performance.now();
        function light(now) {
          if (!cvs[0].isConnected || !c.classList.contains('on')) return;
          const t = reduced ? 3 : (now-start)/1000;
          cvs.forEach((cv,i)=>paintMini(cv,i,{t,mini:true,reveal:Math.min(1,Math.max(0,(t-i*.28)/.8)),glow:.5}));
          if(t<2.1) requestAnimationFrame(light);
        }
        requestAnimationFrame(light);
      });
    const finish = () => { save.skySeen = true; persist(); };
    on('sky-home', () => { finish(); goHome(); });
    if (chase) on('sky-chase', () => { finish(); startLevel(chase.id); });
  }

  function constellationCard(c, next) {
    Audio.unlock(); buzz([30, 50, 30, 50, 80]);
    const tr = Meta.TRAILS[c.trail];
    const col = tr.colors[1] === 'prism' ? '#ffffff' : tr.colors[1];
    openCard('<p class="kicker">Constellation complete</p><h2 class="big">The ' + c.name + '</h2>' +
      '<div class="wsky reveal"><canvas id="r-sky"></canvas></div>' +
      '<div class="trailrow"><canvas id="r-trail"></canvas><div><small>New comet trail</small><b>' + tr.name + '</b></div></div>' +
      '<div class="btns"><button class="btn primary" id="b-wear">Fly with ' + tr.name + '</button><button class="btn" id="b-keep">Keep my trail</button></div>',
      (card) => {
        card.classList.add('revealing');
        const cv = card.querySelector('#r-sky'), tc = card.querySelector('#r-trail');
        const t0 = performance.now();
        const loop = (now) => {
          if (!cv.isConnected) return;
          const T = (now - t0) / 1000;
          const reveal = Math.min(1, T / 1.8);
          paintMini(cv, c.index, { t: T, isLit: () => true, reveal, glow: reveal >= 1 ? 0.5 + Math.sin(T * 3) * 0.5 : 0 });
          // a short comet sweep in the new trail colours
          const g = tc.getContext('2d'), w = tc.clientWidth, h = tc.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
          if (tc.width !== Math.round(w * dpr)) { tc.width = Math.round(w * dpr); tc.height = Math.round(h * dpr); }
          g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
          const ph = (T * 0.7) % 1;
          g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
          for (let i = 0; i < 26; i++) {
            const q = ph - i * 0.018; if (q < 0) continue;
            const x = q * (w + 30) - 15, y = h / 2 + Math.sin(q * 6) * h * 0.22;
            g.strokeStyle = tr.colors[1] === 'prism' ? 'hsl(' + ((T * 120 + i * 14) % 360) + ',100%,70%)' : (i < 8 ? tr.colors[0] : col);
            g.globalAlpha = 1 - i / 26; g.lineWidth = 6 * (1 - i / 26) + 1;
            g.beginPath(); g.arc(x, y, g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
          }
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
          if (T > 1.8 && !card._chimed) { card._chimed = true; Audio.win(); }
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      });
    on('b-wear', () => { save.trail = c.trail; persist(); setTrail(); next(); });
    on('b-keep', next);
  }

  function runIntroCard() {
    openCard('<h2>Meteor Run</h2><p class="sub">A new event</p>' +
      '<div class="event-brief"><span><b>5</b>Level wins</span><i>→</i><span><b>80</b>Stardust</span></div><p>A miss steps you back one stage, not all the way.</p>' +
      '<div class="btns"><button class="btn primary" id="b-go">Got it</button></div>');
    on('b-go', () => { save.run.introPending = false; persist(); closeCard(); renderHome(); });
  }
  function runInfoCard() {
    if (skyComplete() && !save.run.active) {
      openCard('<h2>Meteor Run</h2><p>All 50 levels are lit. No new runs remain.</p><p>Runs finished: '+save.run.wins+'</p><button class="btn" id="b-ok">Back to the sky</button>');
      return on('b-ok',closeCard);
    }
    if (save.unlocked < Meta.RUN_UNLOCK) return toastHome('Meteor Run opens at level ' + Meta.RUN_UNLOCK);
    openCard('<h2>Meteor Run</h2><p class="sub">' + (save.run.active ? 'Stage ' + save.run.stage + ' of ' + Meta.RUN_LEN : 'Starts on your next level that is not Hard') + '</p>' +
      '<p>Reach 5 stages to earn 80 stardust, enough for 2 Long Sights. Each new win advances one stage. A failed new level removes one stage at most once.</p><p>A replay that earns a new best star count advances the run too.</p><p class="note">Runs finished: ' + save.run.wins + ' · Stardust balance: '+save.dust+'</p>' +
      '<div class="btns"><button class="btn primary" id="b-ok">OK</button></div>');
    on('b-ok', () => { closeCard(); renderHome(); });
  }

  function settingsCard() {
    const trails = save.trails.map((k) => {
      const t = Meta.TRAILS[k];
      const bg = t.colors[1] === 'prism' ? 'conic-gradient(#ff5fb0,#ffd06b,#7dffe0,#7f9bff,#ff5fb0)' : 'radial-gradient(circle,' + t.colors[0] + ',' + t.colors[1] + ')';
      return '<button aria-pressed="' + (save.trail === k) + '" data-t="' + k + '" class="' + (save.trail === k ? 'sel' : '') + '" style="background:' + bg + '" aria-label="' + t.name + '"></button>';
    }).join('');
    openCard('<h2>Settings</h2>' +
      '<label class="toggle">Sound <input type="checkbox" id="s-sound"' + (save.settings.sound ? ' checked' : '') + '></label>' +
      '<label class="toggle">Music <input type="checkbox" id="s-music"' + (save.settings.music !== false ? ' checked' : '') + '></label>' +
      '<label class="toggle">Vibration <input type="checkbox" id="s-hap"' + (save.settings.haptics ? ' checked' : '') + '></label>' +
      '<label class="toggle">Automatic hints <input type="checkbox" id="s-hint"' + (save.settings.hints !== false ? ' checked' : '') + '></label>' +
      '<p class="sub" style="margin-top:12px">Trail · <b>' + Meta.TRAILS[save.trail].name + '</b></p><div class="trailswatch">' + trails + '</div>' +
      '<div class="btns two"><button class="btn" id="s-all">Unlock all levels</button>' +
      '<button class="btn" id="s-reset">Start over</button></div><div class="btns"><button class="btn primary" id="s-done">Done</button></div>' +
      '<p class="note kbd">On a keyboard: arrow keys fine-tune the aim, Space launches, M mutes.</p>');
    $('s-sound').onchange = (e) => setSound(e.target.checked);
    $('s-hap').onchange = (e) => { save.settings.haptics = e.target.checked; persist(); buzz(20); };
    $('s-music').onchange = (e) => { save.settings.music = e.target.checked; persist(); Audio.setMusic(e.target.checked); };
    $('s-hint').onchange = (e) => { save.settings.hints = e.target.checked; persist(); };
    document.querySelectorAll('.trailswatch button').forEach((b) => b.onclick = () => { save.trail = b.dataset.t; persist(); setTrail(); Audio.tap(); settingsCard(); });
    if (save.unlocked >= LEVELS.length) { $('s-all').disabled=true; $('s-all').textContent='All levels open'; }
    on('s-all', () => {
      openCard('<h2>Open all levels?</h2><p>This skips level locks until you start over. Your stars stay the same.</p><div class="btns"><button class="btn primary" id="unlock-no">Cancel</button><button class="btn" id="unlock-yes">Unlock all</button></div>');
      on('unlock-no', settingsCard);
      on('unlock-yes', () => { save.unlocked = LEVELS.length; persist(); closeCard(); renderHome(); });
    });
    on('s-reset', () => {
      openCard('<h2>Start over?</h2><p>Stars, stardust and trails are cleared.</p><div class="btns"><button class="btn primary" id="r-yes">Start over</button><button class="btn" id="r-no">Keep my progress</button></div>');
      on('r-yes', () => { save = Meta.fresh(); save.catch = Catch.fresh(); save.side = Side.repair(null); visit.catchNudged = false; persist(); setTrail(); goHome(); });
      on('r-no', settingsCard);
    });
    on('s-done', () => { closeCard(); renderHome(); });
  }

  function sightCard() {
    openCard('<h2>Long Sight</h2><p class="sub">You have ' + save.longSight + '</p>' +
      '<p>For one comet, the gold guide shows <b>the full flight path</b>. Tap the eye button in a level before you aim.</p>' +
      '<div class="btns"><button class="btn cyan" id="b-buy"' + (save.dust < Meta.LONGSIGHT_PRICE ? ' disabled' : '') + '>Buy one: ' + Meta.LONGSIGHT_PRICE + ' stardust<small>you have ' + save.dust + '</small></button>' +
      '<button class="btn primary" id="b-ok">OK</button></div>');
    on('b-buy', () => { if (Meta.buyLongSight(save)) { persist(); Audio.star(2); sightCard(); renderHome(); $('b-buy').disabled=true; $('b-buy').textContent='Added 1 Long Sight'; } });
    on('b-ok', () => { closeCard(); renderHome(); });
  }

  // ---------- Comet Shower (side event)
  function showerBoard() {
    const xs = [42, 92, 138, 180, 222, 268, 318], mult = [1, 2, 3, 10, 3, 2, 1];
    return Sim.prepare({
      id: 'shower', name: 'Comet Shower', start: { x: 180, y: 585 }, portal: { x: -999, y: -999, r: 0 },
      planets: [{ x: 180, y: 300, r: 26, m: 3.2, look: 4 }],
      bumpers: [{ x: 40, y: 360, r: 18 }, { x: 320, y: 360, r: 18 }],
      pads: xs.map((x, i) => ({ x, y: i === 3 ? 118 : 132 - Math.abs(i - 3) * 4, r: i === 3 ? 17 : 19, mult: mult[i] }))
    });
  }
  function showerReadyCard(next, nextId) {
    save.shower.announce = false; persist();
    if (!save.shower.seen) {
      openCard('<h2>Comet Shower</h2><p class="sub">Your wins filled the meter</p>' +
        '<div class="event-brief"><span><b>' + save.shower.shots + '</b>Comets</span><i>→</i><span><b>+5 to 50</b>Land on pads</span><i>→</i><span><b>Dust</b>Buy Long Sight</span></div><p>Drag back and release. Aim around the planet toward a numbered pad.</p>' +
        '<p>Each pad shows its stardust payout. The center pays 50. Spend '+Meta.LONGSIGHT_PRICE+' stardust to preview one comet’s full flight with Long Sight.</p><p class="note">Keep up to '+Meta.SHOWER_CARRY_CAP+' shots. Play some to make room for more.</p>' +
        '<div class="btns"><button class="btn primary" id="b-go">Play now</button><button class="btn" id="b-later">Later</button></div>');
    } else {
      openCard('<h2>Comet Shower is ready</h2><p class="sub">' + save.shower.shots + (save.shower.shots === 1 ? ' shot' : ' shots') + ' ready</p><p>Land on pads to earn 5 to 50 stardust per shot. '+Meta.LONGSIGHT_PRICE+' stardust buys Long Sight to preview one full flight. Store up to '+Meta.SHOWER_CARRY_CAP+' shots.</p>' +
        '<div class="btns"><button class="btn primary" id="b-go">Play now</button><button class="btn" id="b-later">Later</button></div>');
    }
    const acknowledge = () => { save.shower.seen = true; persist(); };
    on('b-go', () => { acknowledge(); startShower(nextId); });
    on('b-later', () => { acknowledge(); next(); });
  }
  function showerInfoCard() {
    openCard('<h2>Comet Shower</h2><p class="sub">' + save.shower.charge + ' / ' + Meta.SHOWER_FULL + '</p>' +
      '<p>Each new level win adds one charge, or two on a streak of three or more. Five charges give 3 shots. Each pad shows its stardust payout (5 to 50).</p><p>Spend '+Meta.LONGSIGHT_PRICE+' stardust on one Long Sight for a full predicted flight path.</p>' +
      '<div class="btns"><button class="btn primary" id="b-ok">OK</button></div>');
    on('b-ok', () => { closeCard(); renderHome(); });
  }
  function startShower(nextId) {
    closeCard();
    resetAimPanel(); aimMemory = null; hintPath = null; spot = null;
    act('comet shower', 'open'); mode = 'shower'; level = null; showerLevel = showerBoard(); showerTotal = 0; showerReturn = nextId || null;
    show('home', false); show('hud', true); layout();
    R.setLevel(showerLevel, 99);
    comet = null; aim = null; ghosts = []; ready = true; longSightOn = false;
    $('g-num').textContent = '★'; $('g-name').textContent = 'Comet Shower';
    $('g-hard').className = 'hard'; $('g-hard').parentNode.classList.remove('is-hard', 'cut');
    cometsLeft = save.shower.shots; renderShowerComets(); renderHoops(null); renderSight(); renderRunTag();
    $('g-tip').textContent = 'Drag back to aim. Land on a numbered pad to earn stardust.'; $('g-tip').classList.add('on'); tipShown = true; fitBoard(); placeTip();
  }
  function renderShowerComets() {
    const el = $('g-comets');
    el.classList.remove('last');
    el.innerHTML = '<i'+(save.shower.shots ? '' : ' class="used"')+'></i><b>×'+save.shower.shots+'</b>';
  }
  function collectStars(x, y, count) {
    if (R.reduced) return;
    const target = $('g-hoops').querySelector('b');
    if (!target) return;
    const from = worldToScreen(x,y), to = target.getBoundingClientRect();
    const tx = to.left + to.width/2 - from.x, ty = to.top + to.height/2 - from.y;
    for (let i=0; i<count; i++) {
      const star = document.createElement('span');
      star.className='paystar'; star.textContent='✦'; star.setAttribute('aria-hidden','true');
      star.style.left=(from.x-9)+'px'; star.style.top=(from.y-12)+'px';
      $('hud').appendChild(star);
      const a = i*2.4;
      const anim = star.animate([
        {transform:'scale(.25)',opacity:0},
        {transform:'translate('+Math.cos(a)*38+'px,'+Math.sin(a)*38+'px) scale(1.3)',opacity:1,offset:.32},
        {transform:'translate('+tx+'px,'+ty+'px) scale(.55)',opacity:0.3}
      ], {duration:620,delay:i*30,fill:'both',easing:'ease-in-out'});
      anim.onfinish = () => star.remove();
    }
    target.animate([{transform:'scale(1)'},{transform:'scale(1.2)',color:'#fff',textShadow:'0 0 12px gold'},{transform:'scale(1)'}],{duration:310,delay:550});
  }
  function showerLanded() {
    const p = showerLevel.pads[comet.pad];
    const gain = 5 * p.mult;
    showerTotal += gain; save.dust += gain; save.shower.total += gain; renderHoops(null);
    Meta.spendShowerShot(save); persist();
    Audio.pad(p.mult); buzz(p.mult >= 10 ? [30, 40, 30, 40, 60] : 20);
    R.burst(p.x, p.y, { n: p.mult >= 10 ? 70 : 30, speed: p.mult >= 10 ? 260 : 160, colors: ['#ffffff', '#ff9ccf', '#c6ff6b'], life: 0.9, kind: 'star', size: 3.5 });
    R.ring(p.x, p.y, 'rgba(255,255,255,0.9)', p.mult >= 10 ? 110 : 50, 0.6);
    collectStars(p.x,p.y,p.mult >= 10 ? 14 : 7);
    R.ring(p.x,p.y,'#ffda65',p.mult >= 10 ? 82 : 38,.85);
    R.text(Math.max(92, Math.min(268, p.x)), p.y + 67, '+' + gain + ' stardust', '#ffe289', p.mult>=10?24:20);
    if (p.mult >= 10) R.flash = 1;
    renderShowerComets();
  }
  function showerNext() {
    if (comet && comet.status !== 'won') {
      Meta.spendShowerShot(save); persist(); renderShowerComets();
      toast('No pad: ' + save.shower.shots + (save.shower.shots === 1 ? ' shot left' : ' shots left'));
    }
    comet = null;
    if (save.shower.shots > 0) { ready = true; renderHoops(null); return; }
    endShower();
  }
  function wallet(showPrice = true) {
    const price = Meta.LONGSIGHT_PRICE;
    return '<div class="wallet"><span>Stardust<b>'+save.dust+'</b></span><span>Long Sight<b>'+save.longSight+'</b></span></div>' +
      (showPrice ? '<p class="spend">'+(save.dust >= price ? 'Sky map · Trade '+price+' stardust for 1 Long Sight.' : (price-save.dust)+' more stardust for 1 Long Sight.')+'</p>' : '');
  }
  function exchangePanel() {
    const price = Meta.LONGSIGHT_PRICE;
    return '<div class="exchange"><strong>'+price+' stardust → 1 Long Sight</strong>Preview the full flight of one comet before launch.'+
      (save.dust >= price ? '<button class="btn cyan" id="trade">Buy 1 for '+price+' stardust</button>' :
       '<br>Earn '+(price-save.dust)+' more from green crystals or Comet Shower.')+'</div>';
  }
  function exchangeAction(done) {
    on('trade', () => {
      if ($('trade').disabled || !Meta.buyLongSight(save)) return;
      $('trade').disabled = true; persist(); Audio.star(2); buzz(20); done();
    });
  }
  function endShower() {
    ready = false;
    const left = save.shower.shots; act('comet shower', left ? 'leave' : 'done'); paid('stardust', showerTotal, 'comet shower');
    openCard('<p class="kicker">Comet Shower</p><h2>'+(left ? 'Shots saved' : 'Shower complete')+'</h2>' +
      (showerTotal ? '<div class="prize" role="status"><b>+'+showerTotal+' stardust</b><small>Added to your balance</small></div>' :
      '<p>No stardust collected. Aim for a glowing pad to earn its value.</p>') +
      wallet(false) + exchangePanel() + '<p class="note">'+(left ? left+(left===1?' shot':' shots')+' kept for next time' : 'Win new levels to refill the meter.')+'</p>' +
      '<div class="btns"><button class="btn primary" id="b-ok">'+(showerReturn ? 'Continue to level '+showerReturn : 'Back to the sky')+'</button>'+(showerReturn ? '<button class="btn" id="b-sky">Sky map</button>' : '')+'</div>');
    exchangeAction(() => {
      $('card').querySelector('.wallet').outerHTML = wallet(false);
      const receipt = $('card').querySelector('.prize small');
      if (receipt) receipt.textContent = 'Earned this visit · '+Meta.LONGSIGHT_PRICE+' spent';
      $('card').querySelector('.exchange').innerHTML = '<strong>+1 Long Sight saved</strong>Tap the eye in a level before aiming. Your next launch uses one.';
    });
    on('b-ok', () => showerReturn ? startLevel(showerReturn) : goHome()); on('b-sky', goHome);
  }

  // ---------- Starcatch (side game, D63)
  function catchReadyCard(next, ret) {
    const n = save.catch.rounds;
    if (!save.catch.seen) {
      openCard('<p class="kicker gold">New side game</p><h2>Starcatch</h2><p class="sub">Your comets left sparks</p>' +
        '<div class="event-brief"><span><b>3</b>Comets</span><i>→</i><span><b>' + Catch.SHARDS + '</b>Gold stars</span><i>→</i><span><b>+1</b>Long Sight</span></div><p>Stars carry over between rounds. Clear the board for <b>+'+Catch.SWEEP_DUST+' stardust</b>.</p>' +
        '<div class="btns"><button class="btn gold" id="b-go">Play now</button><button class="btn" id="b-later">Later</button></div>');
    } else {
      openCard('<h2>Starcatch is ready</h2><p class="sub">' + (n === 1 ? 'One round' : n + ' rounds') + ' · ' + save.catch.shards + ' / ' + Catch.SHARDS + ' stars to a Long Sight</p><p>Catch stars with 3 comets. Collect '+Catch.SHARDS+' stars across rounds for 1 Long Sight. Clear the board for +'+Catch.SWEEP_DUST+' stardust.</p>' +
        '<div class="btns"><button class="btn gold" id="b-go">Play now</button><button class="btn" id="b-later">Later</button></div>');
    }
    const acknowledge = () => { save.catch.seen = true; persist(); };
    on('b-go', () => { acknowledge(); startCatch(ret || null); });
    on('b-later', () => { acknowledge(); next(); });
  }
  function catchInfoCard() {
    openCard('<h2>Starcatch</h2><p class="sub">Sparks ' + save.catch.sparks + ' / ' + Catch.SPARKS + '</p>' +
      '<p>Every comet you fly in a new level adds a spark, hit or miss. ' + Catch.SPARKS + ' sparks open a round: 3 comets to collect the gold stars.</p>' +
      '<p><b>' + Catch.SHARDS + ' collected stars</b> make a Long Sight. Clear every star on one board for <b>+' + Catch.SWEEP_DUST + ' stardust</b>.</p>' +
      '<div class="btns"><button class="btn primary" id="b-ok">OK</button></div>');
    on('b-ok', () => { closeCard(); renderHome(); });
  }
  function startCatch(ret) {
    if (save.catch.rounds <= 0) return;
    closeCard();
    resetAimPanel(); aimMemory = null;
    act('starcatch', 'open'); catchRet = ret; mode = 'catch'; level = null;
    catchBase = Catch.board(save.catch.n, Sim); catchTaken = []; catchShots = Catch.COMETS;
    catchLevel = Sim.prepare(catchBase);
    show('home', false); show('hud', true); layout();
    R.setLevel(catchLevel, 300 + save.catch.n);
    comet = null; aim = null; ghosts = []; ready = true; longSightOn = false; hintPath = null; spot = null;
    $('g-num').textContent = '✦'; $('g-name').textContent = 'Starcatch';
    $('g-hard').className = 'hard'; $('g-hard').parentNode.classList.remove('is-hard', 'cut');
    cometsLeft = catchShots; renderComets(); renderHoops(null); renderSight(); renderRunTag();
    $('g-tip').textContent = 'Drag back, release through gold stars. 12 stars earn Long Sight.'; $('g-tip').classList.add('on'); tipShown = true;
    fitBoard(); placeTip();
  }
  function catchFx(e) {
    const n = catchTaken.length + comet.dustCount;
    Audio.dust(n); buzz(8);
    R.burst(e.x, e.y, { n: 16, speed: 120, colors: ['#fff6c8', '#ffcf4a', '#ff9f1c'], life: 0.55, kind: 'star', size: 3 });
    R.ring(e.x, e.y, 'rgba(255,214,102,0.85)', 26, 0.35);
    collectStars(e.x,e.y,2); R.text(e.x, e.y - 12, '+1', '#fff2a8', 16);
    const b = $('g-hoops').querySelector('b'); if (b) b.textContent = n + '/' + catchBase.dust.length;
    if (save.catch.shards + n === Catch.SHARDS) {
      Audio.unlock(); buzz([20,35,40]); toast('+1 Long Sight · full flight preview',1800);
    }
  }
  function catchNext() {
    const got = [];
    if (comet) catchLevel.dust.forEach((d, i) => { if (comet.dust[i]) got.push(d); });
    catchTaken = catchTaken.concat(got);
    catchShots--; cometsLeft = catchShots; comet = null;
    // caught stars leave the sky; the next comet flies the same field
    catchLevel = Sim.prepare(Object.assign({}, catchBase, { dust: catchBase.dust.filter((d) => !catchTaken.includes(d)) }));
    R.level = catchLevel;
    renderComets(); renderHoops(null);
    if (catchShots > 0 && catchLevel.dust.length) { ready = true; toast((got.length ? '+' + got.length + ' stars caught · ' : 'No stars that time · ') + catchShots + (catchShots === 1 ? ' comet left' : ' comets left'), 1800); return; }
    endCatch();
  }
  function endCatch() {
    if (!ready && !comet && $('card').classList.contains('on')) return; // result already settled
    if (catchShots === Catch.COMETS && !comet) { act('starcatch', 'leave'); return leaveCatch(); } // left before the first comet: the round is kept
    const total = catchBase.dust.length;
    const res = Catch.finish(save, catchTaken.length, total);
    act('starcatch', 'done'); paid('long sight', res.sight, 'starcatch'); paid('stardust', res.dust, 'starcatch');
    persist(); comet = null; ready = false;
    if (res.sight) { Audio.unlock(); buzz([20, 40, 20, 40, 60]); } else Audio.star(1);
    const pct = res.shards / Catch.SHARDS * 100;
    openCard('<p class="kicker gold">Starcatch</p><h2>' + res.caught + ' of ' + total + ' stars</h2>' +
      '<div class="catchart" aria-hidden="true" style="grid-template-columns:repeat(' + Math.ceil(total / 2) + ', 18px)">' + Array.from({ length: total }, (_, i) => '<i' + (i < res.caught ? ' class="on" style="animation-delay:' + (0.15 + i * 0.07).toFixed(2) + 's"' : '') + '></i>').join('') + '</div>' +
      (res.sight || res.dust ? '<div class="prize" role="status">'+
        (res.sight ? '<b>+'+res.sight+' Long Sight</b>' : '') +
        (res.dust ? '<strong>Clean sweep · +'+res.dust+' stardust</strong>' : '') +
        '<small>Added automatically</small></div>' : '') +
      '<div class="track"><span>Next Long Sight</span><b>'+res.shards+' / '+Catch.SHARDS+' stars</b></div>' +
      '<div class="progress-track"><i style="width:'+pct+'%"></i></div>' +
      '<p class="spend">Tap the eye in a level to preview one full flight with Long Sight.</p>' +
      (res.shards ? '<p class="spend">'+(Catch.SHARDS-res.shards)+' more to go. Stars carry over.</p>' : '') +
      (res.sight || res.dust ? wallet(false) : '') +
      '<div class="btns">' + (catchRet ? '<button class="btn primary" id="b-back">Back to level ' + catchRet.id + '</button>' : '<button class="btn primary" id="b-back">Back to the sky</button>') +
      (save.catch.rounds > 0 ? '<button class="btn gold" id="b-again">Play another round</button>' : '') + '</div>');
    on('b-back', leaveCatch);
    on('b-again', () => startCatch(catchRet));
  }
  function leaveCatch() {
    const ret = catchRet; catchRet = null; closeCard();
    if (ret && LEVELS[ret.id - 1] && ret.id <= save.unlocked) {
      startLevel(ret.id);
      if (ret.ghosts) { ghosts = ret.ghosts; hintPath = ret.hint || null; missCount = ret.miss || 0; }
      if (save.longSight > 0 && level.id >= Meta.LONGSIGHT_GIFT_AT) $('g-sight').classList.add('suggest');
    } else goHome();
  }

  // ---------- the optional modes live in their own files (js/observatory.js and the ones after it)
  const host = { get save() { return save; }, persist, R, Audio, J, $, openCard, closeCard, openSheet, goAway, SHAPES, skyPts, startLevel, on, toast, buzz, act, goHome, startTrial, trialLevel, boardRules, extras,
    get trial() { return trial; }, get ready() { return ready && !comet && mode === 'trial'; }, get flying() { return !!comet; }, get comet() { return comet; }, get aim() { return aim; }, get board() { return level; }, reaim: () => { if (aim && ready && !comet) setAim(aim.angle, aim.power); }, dropAim: () => { if (aim) aimMemory = { angle: aim.angle, power: aim.power }; aim = null; closeAimPanel(); }, skyComplete, setTrail, worldToScreen, canvas, layout, fitBoard, winExtras: [], boot: [] };
  (root.SH.modes || []).forEach((m) => m(host));

  // ---------- debug gallery: ?gallery shows every level with its intended flight
  function gallery() {
    const el = $('gallery'); el.classList.add('on');
    LEVELS.forEach((L) => {
      const f = document.createElement('figure');
      const cv = document.createElement('canvas');
      f.appendChild(cv);
      const cap = document.createElement('figcaption');
      cap.textContent = L.id + '. ' + L.name + (L.hard ? ' (' + L.hard + ')' : '');
      f.appendChild(cap); el.appendChild(f);
      requestAnimationFrame(() => {
        const r = new root.SH.Renderer(cv);
        r.resize(0, 0);
        const w = L.witness;
        const res = Sim.simulate(L, w.angle, w.power, { record: true });
        r.thumb(L, res.path);
        cap.textContent += res.status === 'won' ? '' : '  [witness ' + res.status + ']';
      });
    });
  }

  // read-only peek for debugging in the console
  root.SH.debug = () => ({ mode, ready, comet: !!comet, aim: !!aim, tipShown, drag: !!drag, cometsLeft, aimPanelOpen, longSightOn, previewPoints: aim?.preview?.length / 2 || 0, previewBreaks: aim?.preview?.breaks?.length || 0, ghostBreaks: ghosts.reduce((n,p)=>n+(p.breaks?.length||0),0) });
  // review aid: fire a shot, e.g. the level's witness: SH.shoot(SH.LEVELS[0].witness)
  // review aid: show the constellation reveal, e.g. SH.reveal(0)
  root.SH.reveal = (i) => constellationCard({ index: i, name: Meta.CONSTELLATIONS[i].name, trail: Meta.CONSTELLATIONS[i].trail }, closeCard);
  // review aid for the layout audit (tools/layout-audit.cjs): open any card, and list where the
  // board's objects are on screen (CSS px boxes, drawn extents, not physics radii)
  root.SH.cards = {
    settings: settingsCard, sight: sightCard, showerInfo: showerInfoCard, runInfo: runInfoCard, runIntro: runIntroCard,
    showerReady: () => showerReadyCard(closeCard), reveal: () => constellationCard({ index: 0, name: Meta.CONSTELLATIONS[0].name, trail: Meta.CONSTELLATIONS[0].trail }, closeCard),
    startOver: () => { settingsCard(); document.getElementById('s-reset').click(); },
    showerOver: () => { showerTotal = 24; endShower(); },
    catchReady: () => { save.catch.rounds = Math.max(1, save.catch.rounds); catchReadyCard(closeCard); },
    catchIntro: () => { save.catch.rounds = Math.max(1, save.catch.rounds); save.catch.seen = false; catchReadyCard(closeCard); },
    catchInfo: catchInfoCard,
    catchOver: () => { save.catch.rounds = Math.max(1, save.catch.rounds); startCatch(null); catchTaken = catchBase.dust.slice(0, 9); catchShots = 0; comet = { dust: [] }; endCatch(); }
  };
  root.SH.startCatch = () => { save.catch.rounds = Math.max(1, save.catch.rounds); startCatch(null); };
  root.SH.boardObjects = () => objBoxes();
  root.SH.boardRect = () => ({ x: R.ox, y: R.oy, w: Sim.W * R.s, h: Sim.H * R.s, top: pads.top, bottom: pads.bottom });
  function objBoxes() {
    const L = sideLevel(); if (!L) return [];
    const box = (name, x, y, rx, ry) => { const p = worldToScreen(x, y); return { name, x0: p.x - rx * R.s, y0: p.y - ry * R.s, x1: p.x + rx * R.s, y1: p.y + ry * R.s }; };
    const out = [];
    (L.planets || []).forEach((p, i) => out.push(box('planet ' + i, p.x, p.y, p.r, p.r)));
    (L.rocks || []).forEach((p, i) => out.push(box('rock ' + i, p.x, p.y, p.r, p.r)));
    L.hoops.forEach((h, i) => { if (h.orbit) return out.push(box('orbit ' + (i + 1), h.orbit.x, h.orbit.y, h.orbit.r + h.w / 2, h.orbit.r + h.w * .2));
      const e = Sim.hoopEnds(h); const p0 = worldToScreen(e[0], e[1]), p1 = worldToScreen(e[2], e[3]); const pad = 6 * R.s;
      out.push({ name: 'hoop ' + (i + 1), x0: Math.min(p0.x, p1.x) - pad, y0: Math.min(p0.y, p1.y) - pad, x1: Math.max(p0.x, p1.x) + pad, y1: Math.max(p0.y, p1.y) + pad }); });
    if (L.portal && !L.pads) { const p = L.portal; out.push(box('beacon', p.x, p.y - p.r * 0.2, p.r * 1.25, p.r * 0.7)); }
    (L.pads || []).forEach((p, i) => out.push(box('pad ' + i, p.x, p.y, p.r, p.r * 0.5)));
    (L.worms || []).forEach((w, i) => { out.push(box('wormhole ' + i + 'a', w.ax, w.ay, w.r, w.r)); out.push(box('wormhole ' + i + 'b', w.bx, w.by, w.r, w.r)); });
    (L.bumpers || []).forEach((b, i) => { const hl = (b.len || 90) / 2, c = Math.cos(b.a * DEG), sn = Math.sin(b.a * DEG); out.push(box('bumper ' + i, b.x, b.y, Math.abs(c * hl) + 4, Math.abs(sn * hl) + 4)); });
    out.push(box('launch pad', L.start.x, L.start.y, 25, 25));
    return out;
  }
  // review aid: the aim the player is holding right now (for touch tests)
  root.SH.aim = () => aim ? { angle: aim.angle, power: aim.power, fine: !!(drag && drag.fine) } : null;
  // review aids: open a level, and show an aim with its dotted line without firing
  root.SH.play = (id) => startLevel(id);
  root.SH.aim = (w) => { if (!ready || comet || !inSide()) return false; if (tipShown) hideTip(); setAim(w.angle, w.power); return true; };
  root.SH.shoot = (w) => { if (!ready || comet || !inSide()) return false; if (tipShown) hideTip(); setAim(w.angle, w.power); launch(); return true; };

  addEventListener('resize', () => { layout(); fitBoard(); if (mode === 'home') renderHome(); else if (tipShown) placeTip(); });
  setSound(save.settings.sound !== false);
  Audio.setMusic(save.settings.music !== false);
  // audio may only start from a gesture; iOS counts the end of a touch, so start (or resume) on both
  const wake = () => { Audio.init(); Audio.startMusic(); };
  addEventListener('pointerdown', wake, { passive: true });
  addEventListener('pointerup', wake, { passive: true });
  addEventListener('touchend', wake, { passive: true });
  if (params.has('gallery')) { gallery(); return; }
  root.SH.Journey.watchPage(window, J, { input: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', w: innerWidth, h: innerHeight });
  layout();
  // a mode may open the page itself (a sky that came with the link)
  if (host.boot.some((f) => f())) { /* opened */ }
  else if (params.get('level')) startLevel(Math.max(1, Math.min(LEVELS.length, Math.floor(Number(params.get('level')) || 1))));
  // first launch: straight onto Level 1, no menu before the first shot (the sky map comes with the first wins)
  else if (save.plays === 0 && save.unlocked === 1) startLevel(1);
  else goHome();
  requestAnimationFrame(frame);
  if (params.has('report')) root.SH.Journey.openReport(document, J, { game: 'Starhoop', goal: 3 });
})(typeof self !== 'undefined' ? self : this);
