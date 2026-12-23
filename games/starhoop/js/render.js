/* Starhoop renderer: neon on ink. Draws the board, the comet, effects. */
(function (root) {
  'use strict';
  const Sim = root.SH.Sim;
  const TAU = Math.PI * 2, DEG = Math.PI / 180;

  const LOOKS = [
    { base: '#2fd6c3', light: '#b5fff3', dark: '#0d4f63', band: '#7ff0dd', ring: false },
    { base: '#ff7a8a', light: '#ffd6dc', dark: '#7a1f52', band: '#ffb0b8', ring: false },
    { base: '#9d7bff', light: '#e4d9ff', dark: '#30207a', band: '#c2adff', ring: true },
    { base: '#5cc8ff', light: '#dff4ff', dark: '#173f8c', band: '#9fe0ff', ring: false },
    { base: '#ff6fb5', light: '#ffd9ef', dark: '#6e1a63', band: '#ffa6d4', ring: true },
    { base: '#7be36a', light: '#e2ffd8', dark: '#1f5a4a', band: '#b5f59f', ring: false },
    { base: '#ff9a6b', light: '#ffe0cf', dark: '#7a2148', band: '#ffc2a3', ring: false }
  ];
  const WORM_COLORS = [['#c08bff', '#6a2bff'], ['#5dffc8', '#00a88a']];

  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  function R(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.dpr = 1; this.w = 0; this.h = 0; this.s = 1; this.ox = 0; this.oy = 0;
    this.time = 0; this.level = null; this.sprites = new Map();
    this.particles = []; this.texts = []; this.rings = [];
    this.shake = 0; this.flash = 0;
    this.bump = {}; this.hoopFx = {};
    this.stars = [];
    this.bg = null;
    this.trail = ['#7ff6ff', '#2bb8ff'];
    this.reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  R.prototype.resize = function (topPad, bottomPad) {
    const dpr = Math.min(2.5, root.devicePixelRatio || 1);
    const w = this.c.clientWidth, h = this.c.clientHeight;
    this.dpr = dpr; this.w = w; this.h = h;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    const availH = h - (topPad || 0) - (bottomPad || 0);
    this.s = Math.min(w / Sim.W, availH / Sim.H);
    this.ox = (w - Sim.W * this.s) / 2;
    this.oy = (topPad || 0) + (availH - Sim.H * this.s) / 2;
    this.makeStars();
    this.bg = null;
  };

  R.prototype.toWorld = function (px, py) { return { x: (px - this.ox) / this.s, y: (py - this.oy) / this.s }; };

  R.prototype.makeStars = function () {
    const r = rng(7);
    this.stars = [];
    const n = Math.round((this.w * this.h) / 2600);
    for (let i = 0; i < n; i++) {
      this.stars.push({ x: r() * this.w, y: r() * this.h, z: 0.3 + r() * 0.7, ph: r() * TAU, sp: 0.6 + r() * 2.2,
        c: r() < 0.15 ? '#ffd6f0' : (r() < 0.3 ? '#bfefff' : '#ffffff') });
    }
  };

  R.prototype.setLevel = function (level, seed) {
    this.level = level ? Sim.prepare(level) : null;
    this.seed = seed || (level ? level.id : 1);
    this.bg = null; this.particles = []; this.texts = []; this.rings = [];
    this.bump = {}; this.hoopFx = {}; this.sig = null;
  };

  /* The signature moment of a win: the whole flight redraws as one bright constellation line,
     launcher to beacon, and every hoop it threaded becomes a star. It runs in 0.6 s, inside the
     pause before the win card, and only draws: the physics has already finished. */
  R.prototype.signature = function (path, stars, perfect) {
    this.sig = { path: path.slice(), breaks: (path.breaks || []).slice(), stars: stars.slice(), t: this.reduced ? 1 : 0, gold: !!perfect };
  };
  R.prototype.drawSignature = function (dt) {
    const sg = this.sig; if (!sg) return;
    const g = this.g;
    sg.t = Math.min(1.6, sg.t + dt / 0.6);
    const n = sg.path.length / 2; if (n < 2) return;
    const grow = Math.min(1, sg.t), upto = Math.max(2, Math.floor(n * (1 - Math.pow(1 - grow, 3))));
    const fade = sg.t > 1 ? Math.max(0, 1 - (sg.t - 1) / 0.6) * 0.6 + 0.4 : 1;
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, a] of [[7, 0.16], [2.2, 0.9]]) {
      g.strokeStyle = (sg.gold ? 'rgba(255,214,120,' : 'rgba(255,240,200,') + (a * fade) + ')'; g.lineWidth = w;
      g.beginPath(); g.moveTo(sg.path[0], sg.path[1]);
      for (let i = 1; i < upto; i++) { if (sg.breaks.includes(i)) g.moveTo(sg.path[i * 2], sg.path[i * 2 + 1]); else g.lineTo(sg.path[i * 2], sg.path[i * 2 + 1]); }
      g.stroke();
    }
    // a star on each threaded hoop, lit as the line reaches it
    for (const st of sg.stars) {
      if (st.at > grow) continue;
      const k = Math.min(1, (grow - st.at) / 0.15 + (sg.t > 1 ? 1 : 0));
      const r = 3 + 5 * k;
      g.fillStyle = 'rgba(255,250,230,' + fade + ')';
      g.beginPath();
      for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, rr = j % 2 ? r * 0.32 : r; g.lineTo(st.x + Math.cos(a) * rr, st.y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    }
    g.restore();
  };

  // ---------- background: ink to indigo, soft nebula clouds per level
  R.prototype.paintBg = function () {
    const cv = document.createElement('canvas');
    cv.width = this.c.width; cv.height = this.c.height;
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height, D = this.dpr, M = Math.max(W, H);
    const r = rng(this.seed * 31 + 5);
    // deep space: near black at the top, a cold indigo floor
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#03040f'); grd.addColorStop(0.45, '#080b24'); grd.addColorStop(0.8, '#120c33'); grd.addColorStop(1, '#1b0d3a');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // each constellation has its own sky: one pair of nebula hues and one milky way angle per
    // chapter (Kite rose, Whale aurora, Fox ember, Lantern violet, Hoop prism), with a small
    // shift from level to level so no two boards are the same picture
    const lid = this.level && this.level.id;
    const chapter = lid ? Math.floor((lid - 1) / 10) : -1;
    const band = chapter >= 0 ? (chapter * 0.23 + 0.12 + ((lid % 10) - 5) * 0.012) % 1 : (this.seed * 0.37) % 1;
    const ang = -0.5 + band * 1.0, cx = W * (0.3 + band * 0.4), cy = H * 0.42;
    g.save(); g.translate(cx, cy); g.rotate(ang);
    const bw = M * 0.16;
    const bg = g.createLinearGradient(0, -bw, 0, bw);
    bg.addColorStop(0, 'rgba(90,110,255,0)'); bg.addColorStop(0.5, 'rgba(120,130,255,0.10)'); bg.addColorStop(1, 'rgba(90,110,255,0)');
    g.fillStyle = bg; g.fillRect(-M, -bw, 2 * M, 2 * bw);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 1400; i++) {
      const x = (r() * 2 - 1) * M, yy = (r() + r() + r() - 1.5) / 1.5 * bw;
      const a = 0.05 + r() * 0.35 * (1 - Math.abs(yy) / bw);
      g.fillStyle = 'rgba(' + (r() < 0.3 ? '255,220,240' : '210,225,255') + ',' + a + ')';
      g.fillRect(x, yy, D * (0.5 + r() * 0.8), D * (0.5 + r() * 0.8));
    }
    g.restore();
    // nebula clouds: clusters of soft blobs, two hues per sky so it stays coherent
    const pal = [['255,60,170', '110,70,255'], ['40,200,255', '120,80,255'], ['255,90,120', '255,60,200'], ['60,230,200', '70,110,255'], ['255,165,80', '140,80,255']];
    const pp = chapter >= 0 ? pal[[0, 1, 2, 4, 3][chapter]] : pal[(this.seed * 7) % pal.length];
    g.globalCompositeOperation = 'lighter';
    for (let c = 0; c < 3; c++) {
      const ox = W * (0.1 + r() * 0.8), oy = H * (0.1 + r() * 0.8), col = pp[c % 2];
      for (let k = 0; k < 14; k++) {
        const x = ox + (r() - 0.5) * W * 0.55, y = oy + (r() - 0.5) * H * 0.3, rad = M * (0.06 + r() * 0.16);
        const rg = g.createRadialGradient(x, y, 0, x, y, rad);
        rg.addColorStop(0, 'rgba(' + col + ',' + (0.035 + r() * 0.04) + ')'); rg.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
    // far stars, then a few bright ones with a cross glint
    for (let i = 0; i < W * H / (1100 * D * D); i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.15 + r() * 0.5) + ')';
      const sz = D * (0.4 + r() * 0.9);
      g.fillRect(r() * W, r() * H, sz, sz);
    }
    for (let i = 0; i < 5; i++) {
      // keep the big glints away from the HUD strips at the top and bottom
      const x = r() * W, y = H * 0.14 + r() * H * 0.7, L = D * (3 + r() * 4);
      const col = r() < 0.5 ? '255,235,250' : '210,240,255';
      const rg = g.createRadialGradient(x, y, 0, x, y, L * 0.7);
      rg.addColorStop(0, 'rgba(' + col + ',0.9)'); rg.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = rg; g.fillRect(x - L, y - L, 2 * L, 2 * L);
      g.strokeStyle = 'rgba(' + col + ',0.45)'; g.lineWidth = D * 0.7;
      g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    // vignette pulls the eye to the play area
    const vg = g.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.35, W / 2, H * 0.5, M * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,8,0.55)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    this.bg = cv;
  };

  // ---------- sprite cache
  R.prototype.sprite = function (key, size, draw) {
    let sp = this.sprites.get(key);
    if (sp) return sp;
    const px = Math.ceil(size * this.s * this.dpr);
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const g = cv.getContext('2d');
    g.translate(px / 2, px / 2); g.scale(px / size, px / size);
    draw(g);
    sp = { cv, size };
    this.sprites.set(key, sp);
    return sp;
  };
  R.prototype.clearSprites = function () { this.sprites.clear(); };

  R.prototype.blit = function (sp, x, y, scale, alpha) {
    const g = this.g, sz = sp.size * (scale || 1);
    if (alpha != null) g.globalAlpha = alpha;
    g.drawImage(sp.cv, x - sz / 2, y - sz / 2, sz, sz);
    if (alpha != null) g.globalAlpha = 1;
  };

  function glowSprite(color, size) {
    return function (g) {
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, size / 2);
      rg.addColorStop(0, color.replace('A', '1')); rg.addColorStop(0.25, color.replace('A', '0.45'));
      rg.addColorStop(1, color.replace('A', '0'));
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, size / 2, 0, TAU); g.fill();
    };
  }

  R.prototype.planetSprite = function (p) {
    const look = LOOKS[(p.look || 0) % LOOKS.length];
    const key = 'pl' + p.r + ':' + (p.look || 0) + ':' + (p.kind || '');
    const size = p.r * 2 + 24;
    return this.sprite(key, size, (g) => {
      const r = p.r;
      if (p.kind === 'repel') {
        const rg = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
        rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.35, '#bfe8ff'); rg.addColorStop(1, '#3a7bd5');
        g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
        // crystal facets
        g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.2;
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + 0.3;
          g.beginPath(); g.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25); g.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); g.stroke();
        }
        g.strokeStyle = 'rgba(160,230,255,0.9)'; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
        return;
      }
      // atmosphere glow
      const ag = g.createRadialGradient(0, 0, r * 0.9, 0, 0, r + 11);
      ag.addColorStop(0, look.base + '88'); ag.addColorStop(1, look.base + '00');
      g.fillStyle = ag; g.beginPath(); g.arc(0, 0, r + 11, 0, TAU); g.fill();
      // body
      const rg = g.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.05, 0, 0, r * 1.05);
      rg.addColorStop(0, look.light); rg.addColorStop(0.45, look.base); rg.addColorStop(1, look.dark);
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      // bands
      g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
      g.globalAlpha = 0.22; g.fillStyle = look.band;
      const rr = rng((p.look || 0) * 13 + r);
      for (let i = 0; i < 3; i++) {
        const y = (rr() * 1.4 - 0.7) * r;
        g.beginPath(); g.ellipse(0, y, r * 1.3, r * (0.07 + rr() * 0.08), -0.25, 0, TAU); g.fill();
      }
      // terminator shadow
      g.globalAlpha = 1;
      const sh = g.createRadialGradient(r * 0.55, r * 0.6, r * 0.2, r * 0.2, r * 0.25, r * 1.5);
      sh.addColorStop(0, 'rgba(10,6,40,0.55)'); sh.addColorStop(1, 'rgba(10,6,40,0)');
      g.fillStyle = sh; g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
      // rim light
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, r - 0.8, Math.PI * 1.05, Math.PI * 1.65); g.stroke();
    });
  };

  R.prototype.rockSprite = function (rk, i) {
    const key = 'rk' + rk.r + ':' + i;
    return this.sprite(key, rk.r * 2 + 16, (g) => {
      const r = rk.r, rr = rng(i * 17 + r);
      const n = 14, pts = [];
      let prev = 0.9;
      for (let k = 0; k < n; k++) { prev = Math.max(0.74, Math.min(1.04, prev + (rr() - 0.5) * 0.22)); const a = k * TAU / n; pts.push([Math.cos(a) * r * prev, Math.sin(a) * r * prev]); }
      const path = () => { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
      // a warning glow behind: rocks end the flight
      const wg = g.createRadialGradient(0, 0, r * 0.7, 0, 0, r + 7);
      wg.addColorStop(0, 'rgba(255,90,90,0.35)'); wg.addColorStop(1, 'rgba(255,90,90,0)');
      g.fillStyle = wg; g.beginPath(); g.arc(0, 0, r + 7, 0, TAU); g.fill();
      // body lit from the upper left
      const fg = g.createRadialGradient(-r * 0.45, -r * 0.5, r * 0.1, 0, 0, r * 1.15);
      fg.addColorStop(0, '#a99cc4'); fg.addColorStop(0.5, '#5d5280'); fg.addColorStop(1, '#221b38');
      path(); g.fillStyle = fg; g.fill();
      g.save(); path(); g.clip();
      for (let k = 0; k < 4; k++) {
        const cx = (rr() - 0.5) * r * 1.1, cy = (rr() - 0.5) * r * 1.1, cr = r * (0.12 + rr() * 0.16);
        g.fillStyle = 'rgba(20,14,40,0.55)'; g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(200,190,235,0.35)'; g.lineWidth = 0.9;
        g.beginPath(); g.arc(cx, cy, cr, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
      }
      // rim light on the lit side, shadow on the far side
      g.strokeStyle = 'rgba(230,220,255,0.7)'; g.lineWidth = 2;
      g.translate(1.2, 1.2); path(); g.stroke();
      g.restore();
      path(); g.strokeStyle = 'rgba(255,120,120,0.55)'; g.lineWidth = 1; g.stroke();
    });
  };

  // ---------- main draw
  R.prototype.frame = function (st, dt) {
    const g = this.g;
    this.time += dt;
    if (!this.bg) this.paintBg();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.bg, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawStars();
    if (!this.level) return;

    let sx = 0, sy = 0;
    if (this.shake > 0 && !this.reduced) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; this.shake *= Math.pow(0.0025, dt); if (this.shake < 0.3) this.shake = 0; }
    g.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * (this.ox + sx), this.dpr * (this.oy + sy));

    const L = this.level, t = this.time;
    this.drawNebulae(L, t);
    this.drawFields(L, t);
    this.drawGhosts(st.ghosts || []);
    if (st.hint) this.drawHint(st.hint, t);
    L.worms.forEach((w, i) => this.drawWorm(w, i, t));
    L.planets.forEach((p, i) => this.drawPlanet(p, i, t));
    L.rocks.forEach((rk, i) => this.blit(this.rockSprite(rk, i), rk.x, rk.y));
    L.bumpers.forEach((b, i) => this.drawBumper(b, i, t, dt));
    this.drawDust(L, st, t);
    if (L.pads) this.drawPads(L, st, t);
    else this.drawBeacon(L, st, t);
    L.hoops.forEach((hp, i) => this.drawHoop(hp, i, st, t, 'back'));
    this.drawLauncher(L, st, t);
    if (st.aim) { if (st.aim.demo) g.globalAlpha = 0.6; this.drawAim(L, st, t); g.globalAlpha = 1; }
    if (st.comet) this.drawComet(st.comet, st, t);
    L.hoops.forEach((hp, i) => this.drawHoop(hp, i, st, t, 'front'));
    if (st.spot) this.drawSpot(st.spot, t);
    this.drawSignature(dt);
    this.drawRings(dt);
    this.drawParticles(dt);
    this.drawTexts(dt);

    if (this.flash > 0) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = 'rgba(255,255,255,' + (this.flash * 0.35) + ')';
      g.fillRect(0, 0, this.c.width, this.c.height);
      this.flash = Math.max(0, this.flash - dt * 3);
    }
  };

  R.prototype.drawStars = function () {
    const g = this.g, t = this.time;
    for (const s of this.stars) {
      const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
      const y = (s.y + t * 4 * s.z) % this.h;
      g.globalAlpha = tw * s.z;
      g.fillStyle = s.c;
      const sz = s.z * 1.6;
      g.fillRect(s.x, y, sz, sz);
    }
    g.globalAlpha = 1;
    // a shooting star now and then (every 7 to 13 s): the sky is never a still picture
    if (this.reduced) return;
    if (!this.meteor || this.meteor.t > 1.2) {
      if (!this.meteorWait) this.meteorWait = t + 3 + Math.random() * 6;
      if (t > this.meteorWait) {
        const fromLeft = Math.random() < 0.5;
        this.meteor = { x: fromLeft ? Math.random() * this.w * 0.5 : this.w * (0.5 + Math.random() * 0.5), y: Math.random() * this.h * 0.4, dx: (fromLeft ? 1 : -1) * (220 + Math.random() * 120), dy: 90 + Math.random() * 60, t: 0, t0: t };
        this.meteorWait = t + 7 + Math.random() * 6;
      }
    }
    const m = this.meteor;
    if (m && m.t <= 1.2) {
      m.t = t - m.t0;
      const k = m.t / 1.2, x = m.x + m.dx * m.t, y = m.y + m.dy * m.t, len = 0.12;
      const a = Math.sin(Math.PI * Math.min(1, k)) * 0.75;
      const gr = g.createLinearGradient(x - m.dx * len, y - m.dy * len, x, y);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(220,240,255,' + a + ')');
      g.strokeStyle = gr; g.lineWidth = 1.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - m.dx * len, y - m.dy * len); g.lineTo(x, y); g.stroke();
    }
  };

  R.prototype.drawNebulae = function (L, t) {
    const g = this.g;
    for (const n of L.nebulae) {
      const rg = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 1.15);
      rg.addColorStop(0, 'rgba(255,120,200,0.30)'); rg.addColorStop(0.6, 'rgba(160,90,255,0.18)'); rg.addColorStop(1, 'rgba(120,60,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(n.x, n.y, n.r * 1.15, 0, TAU); g.fill();
      // drifting motes
      const rr = rng(Math.round(n.x * 7 + n.y));
      g.fillStyle = 'rgba(255,210,240,0.6)';
      for (let i = 0; i < 14; i++) {
        const a = rr() * TAU + t * (0.1 + rr() * 0.2), d = rr() * n.r * 0.9;
        g.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + i);
        g.beginPath(); g.arc(n.x + Math.cos(a) * d, n.y + Math.sin(a) * d, 1.2, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      g.setLineDash([3, 6]); g.strokeStyle = 'rgba(255,160,220,0.25)'; g.lineWidth = 1;
      g.beginPath(); g.arc(n.x, n.y, n.r, 0, TAU); g.stroke(); g.setLineDash([]);
    }
  };

  // gravity hint: thin rings that flow inward (pull) or outward (push), and motes that
  // drift the same way, so the force reads without a word
  R.prototype.drawFields = function (L, t) {
    const g = this.g;
    for (const p of L.planets) {
      if (p.kind !== 'hole') {
        const reach = p.r + 34 + Math.min(1, Math.abs(p.m) / 6) * 40, M = 10;
        for (let k = 0; k < M; k++) {
          let ph = ((t * 0.28 + k * 0.37) % 1);
          if (p.m > 0) ph = 1 - ph;
          const ang = k * TAU / M + 0.4 + (k % 2) * 0.2;
          const rad = p.r + 5 + ph * (reach - p.r - 5);
          const a = Math.sin(ph * Math.PI) * 0.55;
          g.fillStyle = p.kind === 'repel' ? 'rgba(170,230,255,' + a + ')' : 'rgba(225,210,255,' + a + ')';
          g.beginPath(); g.arc(p.x + Math.cos(ang) * rad, p.y + Math.sin(ang) * rad, 1.5, 0, TAU); g.fill();
        }
      }
      const strength = Math.min(1, Math.abs(p.m) / 6);
      const reach = p.r + 26 + strength * 44;
      const n = 3;
      for (let i = 0; i < n; i++) {
        let ph = ((t * 0.35 + i / n) % 1);
        if (p.m > 0) ph = 1 - ph;
        const rad = p.r + 4 + ph * (reach - p.r);
        const a = Math.sin(ph * Math.PI) * (0.10 + strength * 0.14);
        g.strokeStyle = p.kind === 'repel' ? 'rgba(150,220,255,' + a + ')' : (p.kind === 'hole' ? 'rgba(255,120,220,' + a + ')' : 'rgba(200,190,255,' + a + ')');
        g.lineWidth = 1.2;
        g.beginPath(); g.arc(p.x, p.y, rad, 0, TAU); g.stroke();
      }
    }
  };

  R.prototype.drawPlanet = function (p, i, t) {
    const g = this.g;
    if (p.kind === 'hole') {
      // accretion disk, photon ring, black core
      g.save(); g.translate(p.x, p.y);
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        g.save(); g.rotate(t * (0.8 + k * 0.4) + k);
        g.strokeStyle = k === 1 ? 'rgba(90,220,255,0.55)' : 'rgba(255,90,200,0.5)';
        g.lineWidth = 3 - k * 0.6;
        g.beginPath(); g.ellipse(0, 0, 26 - k * 4, 9 - k * 2, 0, 0, TAU * 0.8); g.stroke();
        g.restore();
      }
      const rg = g.createRadialGradient(0, 0, p.r, 0, 0, p.r + 18);
      rg.addColorStop(0, 'rgba(255,140,230,0.7)'); rg.addColorStop(1, 'rgba(255,140,230,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, p.r + 18, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, p.r, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, p.r + 0.6, 0, TAU); g.stroke();
      g.restore();
      return;
    }
    const look = LOOKS[(p.look || 0) % LOOKS.length];
    const wob = p.kind === 'repel' ? 1 + Math.sin(t * 3 + i) * 0.02 : 1;
    if (look.ring && p.kind !== 'repel') {
      g.strokeStyle = look.band + '99'; g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.42, -0.35, Math.PI, TAU); g.stroke();
    }
    this.blit(this.planetSprite(p), p.x, p.y, wob);
    if (look.ring && p.kind !== 'repel') {
      g.strokeStyle = look.band + 'cc'; g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.42, -0.35, 0, Math.PI); g.stroke();
    }
  };

  R.prototype.drawBumper = function (b, i, t, dt) {
    const g = this.g;
    let k = this.bump[i] || 0;
    if (k > 0) { k = Math.max(0, k - dt * 4); this.bump[i] = k; }
    if (b.len) {
      // a neon bar that flexes when hit
      g.save(); g.translate(b.x, b.y); g.rotate(b.a * DEG);
      const hl = b.len / 2, bow = k * 5;
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = 'rgba(180,255,90,' + (0.25 + k * 0.5) + ')'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-hl, 0); g.quadraticCurveTo(0, bow, hl, 0); g.stroke();
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = '#1b1240'; g.lineWidth = 9;
      g.beginPath(); g.moveTo(-hl, 0); g.quadraticCurveTo(0, bow, hl, 0); g.stroke();
      g.strokeStyle = '#c6ff6b'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(-hl, 0); g.quadraticCurveTo(0, bow, hl, 0); g.stroke();
      g.fillStyle = '#efffd0';
      g.beginPath(); g.arc(-hl, 0, 3.4, 0, TAU); g.arc(hl, 0, 3.4, 0, TAU); g.fill();
      g.lineCap = 'butt';
      g.restore();
      return;
    }
    const sc = 1 + k * 0.3;
    g.save(); g.translate(b.x, b.y); g.scale(sc, sc);
    g.globalCompositeOperation = 'lighter';
    const rg = g.createRadialGradient(0, 0, b.r * 0.4, 0, 0, b.r + 10);
    rg.addColorStop(0, 'rgba(180,255,90,' + (0.25 + k * 0.5) + ')'); rg.addColorStop(1, 'rgba(180,255,90,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, b.r + 10, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#1b1240'; g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.fill();
    g.strokeStyle = '#c6ff6b'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, b.r - 1.5, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(198,255,107,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, b.r * 0.55, 0, TAU); g.stroke();
    g.fillStyle = '#efffd0'; g.beginPath(); g.arc(0, 0, b.r * 0.18 + k * 3, 0, TAU); g.fill();
    g.restore();
  };

  R.prototype.drawWorm = function (w, i, t) {
    const g = this.g, col = WORM_COLORS[i % WORM_COLORS.length];
    [[w.ax, w.ay, 1], [w.bx, w.by, -1]].forEach(([x, y, dir]) => {
      g.save(); g.translate(x, y);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, w.r + 8);
      rg.addColorStop(0, '#05030f'); rg.addColorStop(0.55, col[1] + 'aa'); rg.addColorStop(1, col[1] + '00');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, w.r + 8, 0, TAU); g.fill();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = col[0]; g.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        g.save(); g.rotate(dir * t * 2.2 + k * TAU / 4);
        g.beginPath();
        for (let s = 0; s <= 20; s++) {
          const a = s / 20 * 2.4, d = w.r * (1 - s / 22);
          const px = Math.cos(a) * d, py = Math.sin(a) * d;
          s ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.globalAlpha = 0.7; g.stroke(); g.restore();
      }
      g.globalAlpha = 1;
      g.restore();
    });
  };

  // Starcatch: warm gold five-point wish stars that turn slowly and twinkle (D63)
  R.prototype.drawWishStars = function (L, taken, t) {
    const g = this.g;
    L.dust.forEach((d, i) => {
      if (taken[i]) return;
      const tw = 0.85 + Math.sin(t * 3.1 + i * 1.7) * 0.15;
      g.save(); g.translate(d.x, d.y + Math.sin(t * 1.6 + i) * 2); g.rotate(Math.sin(t * 0.7 + i) * 0.35);
      g.globalCompositeOperation = 'lighter';
      this.blit(this.sprite('wishglow', 34, glowSprite('rgba(255,196,64,A)', 34)), 0, 0, tw, 0.75);
      g.globalCompositeOperation = 'source-over';
      const R1 = 8.5 * tw, R2 = 3.6 * tw;
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? R2 : R1; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath();
      const gr = g.createLinearGradient(0, -R1, 0, R1); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.5, '#ffcf4a'); gr.addColorStop(1, '#ff9f1c');
      g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.9; g.stroke();
      g.restore();
    });
  };

  R.prototype.drawDust = function (L, st, t) {
    const g = this.g;
    const taken = (st.comet && st.comet.dust) || [];
    if (L.look === 'catch') return this.drawWishStars(L, taken, t);
    L.dust.forEach((d, i) => {
      if (taken[i]) return;
      const b = 1 + Math.sin(t * 4 + i) * 0.15;
      g.save(); g.translate(d.x, d.y + Math.sin(t * 2 + i) * 1.5); g.rotate(t * 0.8 + i);
      g.globalCompositeOperation = 'lighter';
      this.blit(this.sprite('dustglow', 26, glowSprite('rgba(200,255,120,A)', 26)), 0, 0, b, 0.6);
      g.globalCompositeOperation = 'source-over';
      // a faceted lime crystal: bright face, dark face, white edge
      const h = 6 * b, w = 4 * b;
      g.fillStyle = '#c6ff6b'; g.beginPath(); g.moveTo(0, -h); g.lineTo(w, 0); g.lineTo(0, h); g.closePath(); g.fill();
      g.fillStyle = '#6fd12a'; g.beginPath(); g.moveTo(0, -h); g.lineTo(-w, 0); g.lineTo(0, h); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(0, -h); g.lineTo(w, 0); g.lineTo(0, h); g.lineTo(-w, 0); g.closePath(); g.stroke();
      g.restore();
    });
  };

  R.prototype.drawBeacon = function (L, st, t) {
    const g = this.g, p = L.portal;
    const lit = st.comet ? st.comet.litCount : 0;
    const open = lit === L.hoops.length;
    const col = open ? '90,255,220' : '150,140,255';
    const pulse = open ? 1 + Math.sin(t * 5) * 0.06 : 1;
    g.save(); g.translate(p.x, p.y);
    g.globalCompositeOperation = 'lighter';
    // ground glow
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, p.r * 2 * pulse);
    rg.addColorStop(0, 'rgba(' + col + ',' + (open ? 0.45 : 0.26) + ')'); rg.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = rg; g.beginPath(); g.ellipse(0, 0, p.r * 2 * pulse, p.r * 1.1 * pulse, 0, 0, TAU); g.fill();
    // the beam: switches on when every hoop is lit
    const bh = p.r * (open ? 3.4 : 1.4), bw = p.r * 0.55;
    const beam = g.createLinearGradient(0, 0, 0, -bh);
    beam.addColorStop(0, 'rgba(' + col + ',' + (open ? 0.55 : 0.22) + ')'); beam.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = beam;
    g.beginPath(); g.moveTo(-bw, 0); g.lineTo(-bw * 0.35, -bh); g.lineTo(bw * 0.35, -bh); g.lineTo(bw, 0); g.closePath(); g.fill();
    if (open) {
      // motes rising in the beam
      for (let k = 0; k < 6; k++) {
        const ph = (t * 0.6 + k / 6) % 1;
        g.fillStyle = 'rgba(220,255,248,' + (1 - ph) * 0.9 + ')';
        g.beginPath(); g.arc(Math.sin(k * 2.3 + t) * bw * 0.5 * (1 - ph), -ph * bh, 1.4, 0, TAU); g.fill();
      }
    }
    // the pad: an outer ring that turns, a bright rim, a dark well
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(8,10,35,0.85)';
    g.beginPath(); g.ellipse(0, 0, p.r * 0.92, p.r * 0.34, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(' + col + ',' + (open ? 1 : 0.6) + ')'; g.lineWidth = 2.6;
    g.beginPath(); g.ellipse(0, 0, p.r * 0.92, p.r * 0.34, 0, 0, TAU); g.stroke();
    g.setLineDash([p.r * 0.32, p.r * 0.2]); g.lineDashOffset = -t * (open ? 30 : 8);
    g.strokeStyle = 'rgba(' + col + ',' + (open ? 0.8 : 0.55) + ')'; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(0, 0, p.r * 1.22, p.r * 0.46, 0, 0, TAU); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,' + (open ? 0.9 : 0.5) + ')'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(0, 0, p.r * 0.5, p.r * 0.18, 0, 0, TAU); g.stroke();
    // a core light in the well: dim and slow while locked, bright when open
    const core = g.createRadialGradient(0, 0, 0, 0, 0, p.r * 0.5);
    const cp = 0.5 + 0.5 * Math.sin(t * (open ? 6 : 2));
    core.addColorStop(0, 'rgba(255,255,255,' + (open ? 0.9 : 0.35 + cp * 0.15) + ')'); core.addColorStop(0.4, 'rgba(' + col + ',' + (open ? 0.55 : 0.25) + ')'); core.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = core; g.beginPath(); g.ellipse(0, 0, p.r * 0.5, p.r * 0.2, 0, 0, TAU); g.fill();
    if (open && !this.reduced) {
      // rings rise off the pad once a second: "land here"
      for (let k = 0; k < 2; k++) {
        const ph = (t * 0.9 + k * 0.5) % 1;
        g.strokeStyle = 'rgba(' + col + ',' + (1 - ph) * 0.7 + ')'; g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(0, -ph * p.r * 0.6, p.r * (0.95 + ph * 0.7), p.r * (0.35 + ph * 0.26), 0, 0, TAU); g.stroke();
      }
    }
    // one pip per hoop around the rim: lit pips are hoops done
    if (L.hoops.length) {
      const n = L.hoops.length;
      for (let k = 0; k < n; k++) {
        const a = Math.PI * (0.25 + 0.5 * (n === 1 ? 0.5 : k / (n - 1))) + Math.PI;
        const px = Math.cos(a) * p.r * 1.22, py = Math.sin(a) * p.r * 0.46;
        g.fillStyle = k < lit ? 'rgba(90,255,220,1)' : 'rgba(190,180,255,0.45)';
        g.beginPath(); g.arc(px, py, k < lit ? 2.6 : 2, 0, TAU); g.fill();
      }
    }
    g.globalCompositeOperation = 'source-over';
    if (!open && L.hoops.length) {
      // how many hoops are still dark
      const n = L.hoops.length - lit;
      g.fillStyle = 'rgba(20,14,60,0.9)'; g.strokeStyle = 'rgba(190,180,255,0.7)'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(0, -p.r * 0.95, 8.5, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = '800 10px ui-rounded, system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText(String(n), 0, -p.r * 0.95 + 3.6);
    }
    g.restore();
  };

  R.prototype.drawPads = function (L, st, t) {
    const g = this.g;
    L.pads.forEach((p) => {
      const big = p.mult >= 10;
      g.save(); g.translate(p.x, p.y);
      g.globalCompositeOperation = 'lighter';
      const col = big ? '255,110,200' : (p.mult >= 3 ? '120,200,255' : '150,255,200');
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, p.r * 1.5);
      rg.addColorStop(0, 'rgba(' + col + ',0.5)'); rg.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, p.r * 1.5 * (1 + (big ? Math.sin(t * 6) * 0.08 : 0)), 0, TAU); g.fill();
      g.strokeStyle = 'rgba(' + col + ',0.95)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.38, 0, 0, TAU); g.stroke();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#fff'; g.font = '900 ' + (big ? 14 : 12) + 'px system-ui, sans-serif'; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = '#101335'; g.strokeText('+' + 5*p.mult, 0, 4); g.fillText('+' + 5*p.mult, 0, 4);
      g.restore();
    });
  };

  R.prototype.drawHoop = function (h, i, st, t, half) {
    const g = this.g;
    const lit = st.comet && st.comet.lit ? st.comet.lit[i] : false;
    const fx = this.hoopFx[i] || 0;
    const a = h.a * DEG, rx = h.w / 2, ry = h.w * 0.17;
    const pop = 1 + fx * 0.18;
    g.save(); g.translate(h.x, h.y); g.rotate(a); g.scale(pop, pop);
    const start = half === 'back' ? Math.PI : 0, end = half === 'back' ? TAU : Math.PI;
    const back = half === 'back';
    // neon tube: wide soft glow, coloured body, white-hot core; the back half sits dimmer
    const glow = lit ? '60,255,210' : '255,50,150', body = lit ? '#3dffd0' : '#ff3d9a', core = lit ? '#eafff9' : '#ffe0f0';
    const dim = back ? 0.45 : 1;
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(' + glow + ',' + (0.10 * dim + fx * 0.2) + ')'; g.lineWidth = 16;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, start, end); g.stroke();
    g.strokeStyle = 'rgba(' + glow + ',' + (0.22 * dim + fx * 0.3) + ')'; g.lineWidth = 9;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, start, end); g.stroke();
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = back ? 0.55 : 1;
    g.strokeStyle = body; g.lineWidth = 4.6;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, start, end); g.stroke();
    g.strokeStyle = core; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(0, -0.6, rx, ry, 0, start, end); g.stroke();
    g.globalAlpha = 1; g.lineCap = 'butt';
    if (half === 'front') {
      // posts: small gems with a glow
      const gem = this.sprite('gem' + (lit ? 1 : 0), 22, glowSprite(lit ? 'rgba(120,255,225,A)' : 'rgba(255,110,190,A)', 22));
      g.globalCompositeOperation = 'lighter';
      this.blit(gem, -rx, 0, 1 + fx * 0.6); this.blit(gem, rx, 0, 1 + fx * 0.6);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(-rx, 0, 2.6, 0, TAU); g.arc(rx, 0, 2.6, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-over';
      if (h.dir) {
        // chevrons point the way through
        const dir = h.dir;
        g.save(); g.rotate(dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const off = ((t * 18) % 10);
        g.strokeStyle = lit ? 'rgba(220,255,248,0.95)' : 'rgba(255,230,245,0.95)'; g.lineWidth = 2.4; g.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          const x = k * 9 - 3 + off - 5;
          g.globalAlpha = 1 - Math.abs(k * 9 + off - 5) / 18;
          g.beginPath(); g.moveTo(x - 4, -6); g.lineTo(x + 2, 0); g.lineTo(x - 4, 6); g.stroke();
        }
        g.restore(); g.globalAlpha = 1;
      }
      if (h.order) {
        g.rotate(-a);
        g.fillStyle = lit ? '#7dffe0' : '#ff5fb0';
        g.beginPath(); g.arc(0, -ry - 12, 9, 0, TAU); g.fill();
        g.fillStyle = '#16093a'; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center';
        g.fillText(h.order, 0, -ry - 8);
      }
    }
    g.restore();
    if (fx > 0 && half === 'front') this.hoopFx[i] = Math.max(0, fx - 0.05);
  };

  R.prototype.drawLauncher = function (L, st, t) {
    const g = this.g, s = L.start;
    const tr = this.trail, ready = st.ready && !st.aim;
    g.save(); g.translate(s.x, s.y);
    // launch pad: a dark disc, a turning tick ring, a coloured rim
    const rg = g.createRadialGradient(0, 0, 4, 0, 0, 30);
    rg.addColorStop(0, 'rgba(10,12,40,0.9)'); rg.addColorStop(0.7, 'rgba(10,12,40,0.5)'); rg.addColorStop(1, 'rgba(10,12,40,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter';
    const rim = tr[1] === 'prism' ? '#ffffff' : tr[1];
    g.strokeStyle = rim; g.globalAlpha = ready ? 0.9 : 0.45; g.lineWidth = 1.6;
    g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.stroke();
    g.save(); g.rotate(t * 0.6);
    g.globalAlpha = ready ? 0.55 : 0.25; g.lineWidth = 1.2;
    for (let k = 0; k < 24; k++) {
      const a = k * TAU / 24, r0 = k % 6 === 0 ? 21 : 22.5;
      g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * 25, Math.sin(a) * 25); g.stroke();
    }
    g.restore();
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.restore();
    if (ready) {
      const b = 1 + Math.sin(t * 3) * 0.08;
      if (!this.reduced) {
        g.save(); g.globalCompositeOperation = 'lighter';
        const ph = (t * 0.7) % 1;
        g.strokeStyle = 'rgba(255,255,255,' + (1 - ph) * 0.35 + ')'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(s.x, s.y, 8 + ph * 18, 0, TAU); g.stroke();
        g.restore();
      }
      this.drawCometBody(s.x, s.y, b, st);
    }
  };

  R.prototype.drawAim = function (L, st, t) {
    const g = this.g, s = L.start, aim = st.aim;
    const a = aim.angle * DEG;
    const pull = 10 + aim.power * 34;
    const cx = s.x - Math.cos(a) * pull, cy = s.y - Math.sin(a) * pull;
    // the band from two fork tips to the pulled comet
    const nx = -Math.sin(a), ny = Math.cos(a);
    g.strokeStyle = 'rgba(255,120,200,0.85)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(s.x + nx * 16, s.y + ny * 16); g.lineTo(cx, cy); g.lineTo(s.x - nx * 16, s.y - ny * 16); g.stroke();
    // power arc: fills clockwise from the top as the pull gets stronger
    const PR = 27;
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 4;
    g.beginPath(); g.arc(s.x, s.y, PR, 0, TAU); g.stroke();
    g.strokeStyle = aim.power > 0.9 ? '#ff8fd0' : '#7ff6ff'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.arc(s.x, s.y, PR, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, aim.power)); g.stroke();
    g.lineCap = 'butt';
    // with a hint on, a gold mark shows how strong the hinted pull is
    if (st.hintPower != null) {
      const ha = -Math.PI / 2 + TAU * Math.max(0.02, st.hintPower);
      const near = Math.abs(aim.power - st.hintPower) < 0.06;
      g.strokeStyle = near ? '#fff3c4' : '#ffd66e'; g.lineWidth = near ? 4 : 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(s.x + Math.cos(ha) * (PR - 6), s.y + Math.sin(ha) * (PR - 6));
      g.lineTo(s.x + Math.cos(ha) * (PR + 7), s.y + Math.sin(ha) * (PR + 7)); g.stroke();
      g.lineCap = 'butt';
    }
    // dotted preview
    // the dots march outward, so the line reads as a direction, not a drawing
    const pts = aim.preview || [];
    const n = pts.length / 2;
    if (n > 1) {
      g.save(); g.lineWidth = aim.long ? 2.8 : 1.8; g.lineCap = 'round'; g.setLineDash(aim.long ? [6,5] : [3,5]);
      g.strokeStyle = aim.long ? 'rgba(255,214,110,.82)' : (aim.coached || aim.result?.status === 'won') ? 'rgba(173,255,190,.85)' : 'rgba(153,236,255,.65)';
      g.beginPath(); g.moveTo(s.x,s.y);
      for(let j=0;j<n;j++){if(pts.breaks?.includes(j))g.moveTo(pts[j*2],pts[j*2+1]);else g.lineTo(pts[j*2],pts[j*2+1]);} g.stroke(); g.restore();
    }
    const ph = (t * 2.2) % 1;
    for (let i = 0; i < n - 1; i++) {
      const k = i + ph, j = Math.floor(k), fr = k - j;
      if (pts.breaks?.includes(j + 1)) continue; // never interpolate across a teleport
      const x = pts[j * 2] + (pts[j * 2 + 2] - pts[j * 2]) * fr, y = pts[j * 2 + 1] + (pts[j * 2 + 3] - pts[j * 2 + 1]) * fr;
      const f = 1 - k / n, fadeIn = Math.min(1, k);
      g.fillStyle = aim.long ? 'rgba(255,232,158,' + (0.5 + f * 0.5) + ')' : (aim.coached || aim.result?.status === 'won') ? 'rgba(173,255,190,.9)' : 'rgba(220,250,255,' + ((0.48 + f * 0.5) * fadeIn) + ')';
      g.beginPath(); g.arc(x, y, 1.2 + f * 1.8, 0, TAU); g.fill();
    }
    if (n > 1) {
      const ex = pts[n * 2 - 2], ey = pts[n * 2 - 1];
      g.strokeStyle = aim.long ? '#ffd66e' : 'rgba(220,250,255,0.75)'; g.lineWidth = aim.long ? 2.5 : 1.5;
      g.beginPath(); g.arc(ex, ey, 4 + Math.sin(t * 6) * 1, 0, TAU); g.stroke();
    }
    this.drawCometBody(cx, cy, 1, st);
  };

  R.prototype.drawSpot = function (sp, t) {
    const g = this.g, r = sp.r * (1 + Math.sin(t * 3) * 0.05);
    g.save(); g.translate(sp.x, sp.y);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(127,246,255,0.18)'; g.lineWidth = 8;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.rotate(t * 0.8); g.setLineDash([7, 6]);
    g.strokeStyle = 'rgba(200,252,255,0.85)'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.restore();
  };

  R.prototype.drawHint = function (pts, t) {
    const g = this.g, n = pts.length / 2;
    const ph = (t * 1.6) % 1;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i += 2) {
      const f = 1 - i / n, wave = 0.6 + 0.4 * Math.sin((i / n - ph) * Math.PI * 2);
      g.fillStyle = 'rgba(255,214,110,' + (0.35 + 0.65 * Math.max(0.3, f) * wave) + ')';
      g.beginPath(); g.arc(pts[i * 2], pts[i * 2 + 1], 1.9 + f * 1.8, 0, TAU); g.fill();
    }
    g.restore();
  };

  R.prototype.drawGhosts = function (ghosts) {
    const g = this.g;
    ghosts.forEach((p, k) => {
      if (!p || p.length < 4) return;
      const last = k === ghosts.length - 1;
      g.strokeStyle = last ? 'rgba(200,230,255,0.48)' : 'rgba(200,230,255,0.14)';
      g.lineWidth = last ? 2 : 1.2; g.setLineDash([4, 5]);
      g.beginPath(); g.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) { if (p.breaks?.includes(i / 2)) g.moveTo(p[i], p[i + 1]); else g.lineTo(p[i], p[i + 1]); }
      g.stroke(); g.setLineDash([]);
    });
  };

  R.prototype.trailColor = function (i, n) {
    const tr = this.trail;
    if (tr[1] === 'prism') return 'hsl(' + ((this.time * 120 + i * 9) % 360) + ',100%,70%)';
    return i / n > 0.6 ? tr[0] : tr[1];
  };

  /* A comet tail as one tapered ribbon instead of separate round-capped strokes (those
     overlapped at every joint and drew a string of beads). pts: flat [x0, y0, x1, y1, ...],
     oldest first. Two passes: a wide soft glow, then a bright core that whitens toward the head. */
  function ribbon(g, pts, width, colA, colB, alpha, prism, time) {
    const n = pts.length / 2; if (n < 2) return;
    const L = [], Rt = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let dx = pts[b * 2] - pts[a * 2], dy = pts[b * 2 + 1] - pts[a * 2 + 1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const f = i / (n - 1), w = width * Math.pow(f, 1.4) * 0.5;
      L.push(pts[i * 2] - dy * w, pts[i * 2 + 1] + dx * w); Rt.push(pts[i * 2] + dy * w, pts[i * 2 + 1] - dx * w);
    }
    const path = () => { g.beginPath(); g.moveTo(L[0], L[1]); for (let i = 1; i < n; i++) g.lineTo(L[i * 2], L[i * 2 + 1]); for (let i = n - 1; i >= 0; i--) g.lineTo(Rt[i * 2], Rt[i * 2 + 1]); g.closePath(); };
    const grad = (inner) => {
      const gr = g.createLinearGradient(pts[0], pts[1], pts[n * 2 - 2], pts[n * 2 - 1]);
      if (prism) { for (let k = 0; k <= 4; k++) gr.addColorStop(k / 4, 'hsla(' + ((time * 120 + k * 70) % 360) + ',100%,' + (inner ? 75 : 62) + '%,' + (k / 4) + ')'); }
      else { gr.addColorStop(0, colB.replace('A', '0')); gr.addColorStop(0.55, colB.replace('A', inner ? '0.7' : '0.5')); gr.addColorStop(0.85, colA.replace('A', '0.95')); gr.addColorStop(1, inner ? 'rgba(255,255,255,1)' : colA.replace('A', '1')); }
      return gr;
    };
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * 0.45;
    g.fillStyle = grad(false); g.lineJoin = 'round'; g.lineWidth = width * 0.9; g.strokeStyle = g.fillStyle;
    path(); g.fill(); g.stroke();
    g.globalAlpha = alpha; g.fillStyle = grad(true); path(); g.fill();
    g.restore();
  }
  R.ribbon = ribbon;
  R.hexA = function (hex) { return hexA(hex); };

  R.prototype.drawCometBody = function (x, y, scale, st, vx, vy) {
    const g = this.g, t = this.time;
    // a four-point flare that turns slowly: the head reads as a light, not a dot
    if (!this.reduced) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.rotate(t * 0.9);
      const fl = 13 * scale;
      for (let k = 0; k < 2; k++) {
        g.rotate(Math.PI / 4 * k + (k ? 0 : 0));
        const gr = g.createLinearGradient(-fl, 0, fl, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,' + (k ? 0.35 : 0.6) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(-fl * (k ? 0.7 : 1), -0.7, fl * 2 * (k ? 0.7 : 1), 1.4);
        g.rotate(Math.PI / 2); g.fillRect(-fl * (k ? 0.7 : 1), -0.7, fl * 2 * (k ? 0.7 : 1), 1.4); g.rotate(-Math.PI / 2);
      }
      g.restore();
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    const tr = this.trail;
    const glow = tr[1] === 'prism' ? 'rgba(255,200,255,A)' : hexA(tr[1]);
    this.blit(this.sprite('cg' + glow, 46, glowSprite(glow, 46)), x, y, scale);
    g.restore();
    // the core: white with a coloured edge, stretched a little along the flight
    const sp = vx != null ? Math.hypot(vx, vy) : 0, st2 = Math.min(0.45, sp / 1400);
    g.save(); g.translate(x, y); if (st2 > 0.02) { g.rotate(Math.atan2(vy, vx)); g.scale(1 + st2, 1 - st2 * 0.4); }
    const cg = g.createRadialGradient(-1, -1, 0, 0, 0, 5.2 * scale);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.55, '#ffffff'); cg.addColorStop(1, this.trail[1] === 'prism' ? '#ffd6ff' : this.trail[0]);
    g.fillStyle = cg; g.beginPath(); g.arc(0, 0, 5 * scale, 0, TAU); g.fill();
    g.restore();
  };

  R.prototype.drawComet = function (c, st, t) {
    const g = this.g;
    const tr = c.trail || [];
    const n = tr.length / 2;
    if (n > 1) {
      const pr = this.trail[1] === 'prism';
      ribbon(g, tr.concat([c.x, c.y]), 9, pr ? '' : hexA(this.trail[0]), pr ? '' : hexA(this.trail[1]), 0.95, pr, this.time);
    }
    if (c.status === 'flying' || c.status === 'won') this.drawCometBody(c.x, c.y, c.scale || 1, st, c.vx, c.vy);
  };

  function hexA(hex) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',A)';
  }

  // ---------- effects
  R.prototype.burst = function (x, y, opts) {
    const o = Object.assign({ n: 18, speed: 140, life: 0.7, size: 2.4, colors: ['#ffffff'], grav: 0, drag: 2.2 }, opts);
    const max = this.reduced ? Math.ceil(o.n / 3) : o.n;
    for (let i = 0; i < max; i++) {
      const a = Math.random() * TAU, sp = o.speed * (0.35 + Math.random() * 0.65);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: o.life * (0.6 + Math.random() * 0.4), max: o.life,
        size: o.size * (0.6 + Math.random() * 0.7), color: o.colors[i % o.colors.length], grav: o.grav, drag: o.drag, kind: o.kind || 'dot' });
    }
  };
  R.prototype.ring = function (x, y, color, maxR, life) { this.rings.push({ x, y, color, maxR: maxR || 50, life: life || 0.5, t: 0 }); };
  R.prototype.text = function (x, y, str, color, size) { this.texts.push({ x, y, str, color: color || '#fff', size: size || 14, t: 0, life: 0.9 }); };

  R.prototype.drawParticles = function (dt) {
    const g = this.g;
    g.save(); g.globalCompositeOperation = 'lighter';
    const P = this.particles;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.life -= dt;
      if (p.life <= 0) { P.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k + p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.life / p.max;
      g.globalAlpha = Math.min(1, f * 1.4);
      g.fillStyle = p.color;
      if (p.kind === 'star') {
        g.save(); g.translate(p.x, p.y); g.rotate(f * 6);
        const s = p.size * (0.6 + f);
        g.beginPath();
        for (let j = 0; j < 8; j++) { const r = j % 2 ? s * 0.4 : s; const a = j * Math.PI / 4; j ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(r, 0); }
        g.closePath(); g.fill(); g.restore();
      } else {
        g.beginPath(); g.arc(p.x, p.y, p.size * (0.4 + f * 0.6), 0, TAU); g.fill();
      }
    }
    g.restore(); g.globalAlpha = 1;
  };

  R.prototype.drawRings = function (dt) {
    const g = this.g;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const f = r.t / r.life;
      if (f >= 1) { this.rings.splice(i, 1); continue; }
      const e = 1 - Math.pow(1 - f, 3);
      g.strokeStyle = r.color; g.globalAlpha = 1 - f; g.lineWidth = 3 * (1 - f) + 0.5;
      g.beginPath(); g.arc(r.x, r.y, 4 + e * r.maxR, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
  };

  R.prototype.drawTexts = function (dt) {
    const g = this.g;
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const x = this.texts[i];
      x.t += dt;
      const f = x.t / x.life;
      if (f >= 1) { this.texts.splice(i, 1); continue; }
      const pop = f < 0.15 ? 0.6 + f / 0.15 * 0.5 : 1.1 - Math.min(0.1, (f - 0.15));
      g.save(); g.translate(x.x, x.y - f * 22); g.scale(pop, pop);
      g.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
      g.font = '800 ' + x.size + 'px system-ui, sans-serif'; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = 'rgba(20,8,50,0.8)'; g.strokeText(x.str, 0, 0);
      g.fillStyle = x.color; g.fillText(x.str, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  };

  // A small static picture of a level (for the gallery and the level card)
  R.prototype.thumb = function (level, path) {
    this.setLevel(level);
    this.frame({ ghosts: path ? [path] : [], ready: true }, 0);
  };

  root.SH.Renderer = R;
})(typeof self !== 'undefined' ? self : this);
