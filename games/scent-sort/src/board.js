// The playable board: perfume flacons on the tiers of a perfumer's organ.
// Tap a flacon to lift it, tap another to pour. Rules come from engine.js; this file
// is input, motion and drawing.
import { pour, pourAmount, isWon, isSolvedTube, legalMoves, cloneTubes, isSealed, recipeDone } from './engine.js';
import * as sfx from './audio.js';
import { drawGlyph } from './marks.js';

const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex, amt, alpha = 1) {
  let [r, g, b] = rgb(hex);
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  return `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;
}

export class Board {
  constructor(canvas, { theme, onWin, onMove, onStuck, onSettled, onSealOpen, onCombo, onInvalid, reducedMotion = false }) {
    this.onInvalid = onInvalid;
    this.onCombo = onCombo;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.theme = theme;
    this.onWin = onWin;
    this.onMove = onMove;
    this.onStuck = onStuck;
    this.onSettled = onSettled;
    this.onSealOpen = onSealOpen;
    this.reducedMotion = reducedMotion;
    this.tubes = [];
    this.rules = { capacity: 4, seals: null };
    this.history = [];
    this.selected = -1;
    this.anim = null;
    this.queue = [];
    this.particles = [];
    this.time = 0;
    this.hint = null;
    this.cursor = -1; // the bottle the keyboard is on
    canvas.addEventListener('pointerdown', (e) => this.onPointer(e));
    this.resize();
    this.loop = this.loop.bind(this);
    this.last = performance.now();
    requestAnimationFrame(this.loop);
  }

  get capacity() {
    return this.rules.capacity;
  }

  isRecipe(i) {
    return !!this.rules.recipe && this.rules.recipe.at === i;
  }

  // Finished: a single-color flacon, or the crystal recipe flacon with every note in order.
  done(i, tubes = this.tubes) {
    return this.isRecipe(i) ? recipeDone(tubes, this.rules) : isSolvedTube(tubes[i], this.capacity, this.hidden[i]);
  }

  load(level) {
    const tubes = level.tubes;
    this.tubes = cloneTubes(tubes);
    this.rules = {
      capacity: level.capacity ?? 4,
      seals: level.seals ? level.seals.slice() : null,
      recipe: level.recipe ? { at: level.recipe.at, notes: level.recipe.notes.slice() } : null,
    };
    this.hidden = tubes.map((t) => (level.hidden && t.length ? Math.min(level.hidden, t.length - 1) : 0));
    this.rules.hidden = this.hidden;
    // The level's note: the essence that carries it, and its name (null in the daily).
    this.note = level.note || null;
    this.history = [];
    this.selected = -1;
    this.anim = null;
    this.queue = [];
    // Boards with ten or more essences show the symbols anyway: testers mixed up
    // close colours on 11 to 13 flacon boards with symbols off.
    this.autoSymbols = new Set(tubes.flat()).size >= 10;
    if (level.theme) this.theme = level.theme;
    if (this.theme.always) this.autoSymbols = true;
    this.locked = false;
    this.hint = null;
    const n = tubes.length;
    this.lift = Array(n).fill(0);
    this.shake = Array(n).fill(0);
    this.bubbles = Array(n).fill(0);
    this.reveal = Array(n).fill(0);
    this.corkT = tubes.map((t, i) => (this.done(i, tubes) ? 1 : 0));
    this.sealBreak = Array(n).fill(0);
    this.slosh = tubes.map(() => ({ a: 0, v: 0 })); // how far the surface leans, and how fast
    this.gleam = Array(n).fill(1); // light passing over a bottle that was just finished
    this.wasSealed = tubes.map((_, i) => isSealed(this.tubes, i, this.rules));
    this.particles = [];
    this.tags = [];
    this.intro = 0;
    this.shape = level.shelves || null;
    this.recipeName = level.recipeName || 'Recipe';
    this.streak = 0;
    this.callouts = [];
    this.layout();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = this.canvas.getBoundingClientRect();
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.tubes.length) this.layout();
  }

  // Flacons stand on one to three tiers, sized to the space.
  layout() {
    const n = this.tubes.length;
    // Space kept free at the top (event pill, order badge) and bottom (a lesson
    // tip), set by main.js, so no flacon ever sits under them.
    const padT = this.padTop || 0;
    const H = Math.max(120, this.h - padT - (this.padBottom || 0));
    const ratio = this.capacity === 5 ? 2.55 : 2.2;
    // Try one to three tiers and keep whichever gives the biggest flacons,
    // so crowded boards stay easy to tap on small phones.
    const sizeFor = (r) => {
      const per = Math.ceil(n / r);
      const spread = per >= 6 ? 1.22 : 1.3;
      return { r, per, spread, bw: Math.min(this.w / (per * spread + 0.35), (((H - 20) / r) * 0.68) / ratio, 82) };
    };
    let best = sizeFor(1);
    for (let r = 2; r <= 3; r++) {
      const t = sizeFor(r);
      if (t.bw > best.bw * 1.04) best = t;
    }
    // A designed shelf composition, when the level has one and it fits.
    let counts = null;
    if (this.shape) {
      const c = this.shape.slice();
      let extra = n - c.reduce((x, y) => x + y, 0);
      while (extra > 0) {
        c[c.indexOf(Math.min(...c))]++;
        extra--;
      }
      if (extra === 0) {
        const per = Math.max(...c);
        const spread = per >= 6 ? 1.22 : 1.3;
        const bwS = Math.min(this.w / (per * spread + 0.35), (((H - 20) / c.length) * 0.68) / ratio, 82);
        if (bwS >= best.bw * 0.9) {
          counts = c;
          best = { r: c.length, per, spread, bw: bwS };
        }
      }
    }
    const rows = best.r;
    const perRow = best.per;
    const bw = best.bw;
    const bh = bw * ratio;
    this.bw = bw;
    this.bh = bh;
    this.rows = [];
    this.slots = [];
    // Rows stack as tall as they need (flacon, stopper, room to lift it) and the
    // block is centred, so spare height gathers above and below the shelves,
    // where a tip can sit, instead of opening wide gaps between rows.
    const tierH = Math.min((H - bw * 0.4) / rows, bh + bw * 1.25);
    const block = tierH * rows + bw * 0.4;
    const top0 = padT + Math.max(0, (H - block) / 2);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      const count = counts ? counts[r] : r < rows - 1 ? perRow : n - perRow * (rows - 1);
      const gap = bw * best.spread;
      const y = top0 + bw * 0.2 + tierH * r + tierH * 0.5 + bh * 0.5 + bw * 0.25;
      const totalW = (count - 1) * gap;
      this.rows.push({ y, x0: this.w / 2 - totalW / 2 - bw * 0.95, x1: this.w / 2 + totalW / 2 + bw * 0.95 });
      for (let k = 0; k < count; k++, i++) this.slots.push({ x: this.w / 2 - totalW / 2 + k * gap, y });
    }
  }

  // ---------- input ----------
  onPointer(e) {
    sfx.unlockAudio();
    if (this.locked) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    let hit = -1;
    let best = Infinity;
    this.slots.forEach((s, i) => {
      const dx = Math.abs(px - s.x);
      if (dx < this.bw * 0.67 && py > s.y - this.bh - this.bw * 0.9 && py < s.y + this.bw * 0.4 && dx < best) {
        best = dx;
        hit = i;
      }
    });
    // Taps during a pour are kept (eight moves, sixteen taps) and played in order when
    // it ends, so a player who reads ahead never loses a move to the animation
    // (a play tester's 8 quick taps gave only 3 pours when this held one move).
    if (this.anim) {
      if (hit >= 0 && this.queue.length < 16) this.queue.push(hit);
      return;
    }
    if (hit < 0) {
      if (this.selected >= 0) {
        this.selected = -1;
        sfx.sfxDeselect();
      }
      return;
    }
    this.tap(hit);
  }

  canLift(i) {
    const t = this.tubes[i];
    if (t.length === 0 || this.isRecipe(i) || isSealed(this.tubes, i, this.rules)) return false;
    if (!isSolvedTube(t, this.capacity, this.hidden[i])) return true;
    // A finished flacon can still give the recipe flacon the note it waits for
    // (the rules allow it; tapping it only shook, 14 Dec review on Level 40).
    const r = this.rules.recipe;
    return !!r && t[t.length - 1] === r.notes[this.tubes[r.at].length];
  }

  tap(i) {
    this.hint = null;
    if (this.selected < 0) {
      if (!this.canLift(i)) {
        this.shake[i] = 1;
        sfx.sfxInvalid();
        if (isSealed(this.tubes, i, this.rules)) this.onSealOpen && this.onSealOpen({ blocked: true, color: this.rules.seals[i] });
        else if (!this.draining) this.onInvalid && this.onInvalid({ from: i, to: null });
        return;
      }
      this.selected = i;
      this.sway(i, 0.7);
      sfx.sfxSelect();
      return;
    }
    if (this.selected === i) {
      this.selected = -1;
      this.sway(i, -0.7);
      sfx.sfxDeselect();
      return;
    }
    const from = this.selected;
    // A frosted flacon may look like one scent and hide another: refusing to move it
    // into an empty flacon would tell the player what is under the frost (two
    // personas found it on Levels 15 and 20).
    const n = pourAmount(this.tubes, from, i, this.rules, { frosted: this.hidden[from] > 0 });
    if (n === 0) {
      this.shake[i] = 1;
      sfx.sfxInvalid();
      if (!this.draining) this.onInvalid && this.onInvalid({ from, to: i });
      if (this.canLift(i)) {
        this.selected = i;
        sfx.sfxSelect();
      }
      return;
    }
    this.startPour(from, i, n);
  }

  sway(i, push) {
    if (!this.reducedMotion) this.slosh[i].v += push;
  }

  snapshot() {
    return { tubes: cloneTubes(this.tubes), hidden: this.hidden.slice() };
  }

  startPour(from, to, n) {
    const color = this.tubes[from][this.tubes[from].length - 1];
    const res = pour(this.tubes, from, to, this.rules, { frosted: this.hidden[from] > 0 });
    this.history.push(this.snapshot());
    // A pour played from queued taps runs quicker: the player is already ahead.
    const chain = this.draining ? 0.6 : 1;
    const speed = (this.reducedMotion ? 0.5 : 1) * (this.fastPour ? 0.55 : 1);
    this.anim = {
      from,
      to,
      n,
      color,
      fromLevel: this.tubes[from].length,
      toLevel: this.tubes[to].length,
      layers: this.tubes[from].slice(),
      hiddenFrom: this.hidden[from],
      result: res.tubes,
      resultHidden: res.hidden,
      t: 0,
      // Travel and return are kept short (0.2 s each): reviews of sort games name slow
      // pours as a top annoyance, while the flow itself is the part players enjoy.
      phases: { move: 0.2 * speed * chain, tilt: 0.15 * speed * chain, flow: (0.2 + n * 0.13) * speed, back: 0.2 * speed },
    };
    this.selected = -1;
  }

  undo() {
    if (this.anim || this.history.length === 0) return false;
    const snap = this.history.pop();
    // Undoing a spare flacon takes it off the shelf again: every per-flacon array
    // shrinks with it (a ghost slot used to stay tappable and threw on tap, 14 Dec).
    const removed = this.tubes.length - snap.tubes.length;
    if (removed > 0) {
      for (const k of ['lift', 'shake', 'bubbles', 'reveal', 'corkT', 'sealBreak', 'gleam', 'slosh', 'wasSealed']) this[k].length = snap.tubes.length;
      if (this.rules.seals) this.rules.seals.length = snap.tubes.length;
    }
    this.tubes = snap.tubes;
    this.hidden = snap.hidden;
    this.rules.hidden = this.hidden;
    this.corkT = this.tubes.map((t, i) => (this.done(i) ? 1 : 0));
    this.wasSealed = this.tubes.map((_, i) => isSealed(this.tubes, i, this.rules));
    this.selected = -1;
    this.streak = 0;
    if (removed > 0) this.layout();
    sfx.sfxUndo();
    return removed > 0 ? 'bottle' : true;
  }

  // Put back a board saved mid-level (the player closed the app): its flacons,
  // frost and undo history, including spare flacons added before the close.
  restore({ tubes, hidden, history }) {
    while (this.tubes.length < tubes.length) {
      this.tubes.push([]);
      this.hidden.push(0);
      if (this.rules.seals) this.rules.seals.push(null);
      for (const k of ['lift', 'shake', 'bubbles', 'reveal', 'corkT', 'sealBreak']) this[k].push(0);
      this.gleam.push(1);
      this.slosh.push({ a: 0, v: 0 });
      this.wasSealed.push(false);
    }
    this.tubes = cloneTubes(tubes);
    this.hidden = tubes.map((t, i) => Math.min(hidden?.[i] || 0, Math.max(0, t.length - 1)));
    this.rules.hidden = this.hidden;
    this.history = history.map((h) => ({ tubes: cloneTubes(h.tubes), hidden: h.hidden.slice() }));
    this.corkT = this.tubes.map((t, i) => (this.done(i) ? 1 : 0));
    this.wasSealed = this.tubes.map((_, i) => isSealed(this.tubes, i, this.rules));
    this.selected = -1;
    this.layout();
  }

  addBottle() {
    if (this.anim) return false;
    this.history.push(this.snapshot());
    this.tubes.push([]);
    this.hidden.push(0);
    if (this.rules.seals) this.rules.seals.push(null);
    for (const k of ['lift', 'shake', 'bubbles', 'reveal', 'corkT', 'sealBreak']) this[k].push(0);
    this.gleam.push(0);
    this.slosh.push({ a: 0, v: 0 });
    this.wasSealed.push(false);
    this.layout();
    return true;
  }

  // ---------- frame loop ----------
  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.update(dt);
    this.draw();
    requestAnimationFrame(this.loop);
  }

  update(dt) {
    if (this.intro < 1) this.intro = Math.min(1, this.intro + dt * 2);
    for (let i = 0; i < this.tubes.length; i++) {
      const target = i === this.selected ? 1 : 0;
      this.lift[i] += (target - this.lift[i]) * Math.min(1, dt * 16);
      this.shake[i] = Math.max(0, this.shake[i] - dt * 3);
      this.bubbles[i] = Math.max(0, this.bubbles[i] - dt * 0.9);
      this.reveal[i] = Math.max(0, this.reveal[i] - dt * 1.5);
      this.gleam[i] = Math.min(1, this.gleam[i] + dt * 1.7);
      // Liquid settles like a damped spring: two or three small swings, then still.
      const q = this.slosh[i];
      if (q.a || q.v) {
        for (let k = 0; k < 4; k++) {
          q.v += (-190 * q.a - 7 * q.v) * (dt / 4);
          q.a += q.v * (dt / 4);
        }
        if (Math.abs(q.a) < 0.002 && Math.abs(q.v) < 0.02) q.a = q.v = 0;
      }
      if (this.sealBreak[i] > 0) this.sealBreak[i] = Math.min(1.5, this.sealBreak[i] + dt * 1.6);
      if (this.done(i) && !(this.anim && this.anim.to === i && !this.anim.committed))
        this.corkT[i] = Math.min(1, this.corkT[i] + dt * 2.6);
    }
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.vy += p.g * dt;
      p.vx *= 1 - p.drag * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      return p.life > 0;
    });
    if (this.callouts) for (const c of this.callouts) c.t += dt;
    const a = this.anim;
    if (!a) return;
    a.t += dt;
    const P = a.phases;
    if (!a.sounded && a.t > P.move + P.tilt * 0.6) {
      a.sounded = true;
      sfx.sfxPour(a.n, a.toLevel + a.n, this.capacity, P.flow);
    }
    if (a.t >= P.move + P.tilt + P.flow && !a.committed) {
      this.commit(a);
      // More moves are waiting: bring the flacon back quickly.
      if (this.queue.length) P.back *= 0.5;
    }
    if (a.t >= P.move + P.tilt + P.flow + P.back) {
      this.anim = null;
      this.sway(a.from, -(a.side || 1) * 1.6);
      if (isWon(this.tubes, this.rules)) {
        this.queue = [];
        this.locked = true;
        this.celebrate();
        setTimeout(() => this.onWin && this.onWin(), 900);
      } else if (legalMoves(this.tubes, this.rules).length === 0) {
        this.queue = [];
        this.onStuck && this.onStuck();
      } else if (this.onSettled && this.onSettled()) {
        this.queue = [];
      } else {
        this.draining = true;
        while (this.queue.length && !this.anim && !this.locked) {
          const shakes = this.shake.slice();
          this.tap(this.queue.shift());
          // A queued tap that no longer fits the board ends the plan: drop the rest.
          if (this.shake.some((v, k) => v > shakes[k])) {
            this.queue = [];
            this.selected = -1;
          }
        }
        this.draining = false;
      }
    }
  }

  commit(a) {
    a.committed = true;
    this.tubes = a.result;
    this.bubbles[a.to] = 1;
    this.sway(a.to, (a.side || 1) * 1.3);
    // A frosted layer clears when it comes to the top.
    const left = this.tubes[a.from].length;
    const oldHidden = this.hidden[a.from];
    this.hidden = a.resultHidden;
    this.rules.hidden = this.hidden;
    if (oldHidden > this.hidden[a.from]) {
      if (left > 0) {
        this.reveal[a.from] = 1;
        sfx.sfxReveal();
      }
    }
    if (!this.done(a.from)) this.corkT[a.from] = 0;
    const solved = this.done(a.to);
    this.streak = solved ? this.streak + 1 : 0;
    if (this.isRecipe(a.to)) {
      // Each note settles into the pyramid; the last one completes the perfume.
      if (solved) {
        sfx.sfxRecipe();
        this.corkT[a.to] = 0;
        if (!this.reducedMotion) this.gleam[a.to] = 0;
        this.burst(a.to, a.color);
        this.callouts.push({ text: 'Perfume composed!', x: this.slots[a.to].x, y: this.slots[a.to].y - this.bh - this.bw * 0.5, t: 0, color: this.theme.goldLight });
        this.onCombo && this.onCombo(3);
      } else sfx.sfxNote(this.tubes[a.to].length);
    } else if (solved) {
      const done = this.tubes.filter((t, k) => this.done(k)).length;
      sfx.sfxStopper(done);
      // Flacons finished on back-to-back pours: a named blend and a rising chord.
      if (this.streak >= 2) {
        const s = this.slots[a.to];
        const names = ['', '', 'Double blend!', 'Triple blend!', 'Grand blend!'];
        this.callouts.push({ text: names[Math.min(this.streak, 4)], x: s.x, y: s.y - this.bh - this.bw * 0.5, t: 0, color: this.theme.colors[a.color] });
        sfx.sfxCombo(this.streak);
        this.onCombo && this.onCombo(this.streak);
      }
      this.corkT[a.to] = 0;
      if (!this.reducedMotion) this.gleam[a.to] = 0;
      this.burst(a.to, a.color);
      // Finishing the essence that carries the level's note writes the note in.
      if (this.note && a.color === this.note.color) {
        const s = this.slots[a.to];
        const lift = this.streak >= 2 ? this.bw * 0.55 : 0;
        this.callouts.push({ text: `+ ${this.note.name}`, x: s.x, y: s.y - this.bh - this.bw * 0.5 - lift, t: 0, color: this.theme.goldLight });
      }
    }
    // Seals that open because a color was just finished.
    this.tubes.forEach((_, i) => {
      const now = isSealed(this.tubes, i, this.rules);
      if (this.wasSealed[i] && !now) {
        this.sealBreak[i] = 0.01;
        sfx.sfxSealBreak();
        this.sealShards(i);
        this.onSealOpen && this.onSealOpen({ opened: true, color: this.rules.seals[i] });
      }
      this.wasSealed[i] = now;
    });
    this.onMove && this.onMove({ solved, recipe: this.isRecipe(a.to), color: a.color, tubes: this.tubes });
  }

  // ---------- particles ----------
  burst(i, color) {
    if (this.reducedMotion) return;
    const s = this.slots[i];
    const hex = this.theme.colors[color];
    for (let k = 0; k < 30; k++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 90 + Math.random() * 230;
      const kind = k % 3 === 0 ? 'spark' : 'petal';
      this.particles.push({
        kind,
        x: s.x,
        y: s.y - this.bh - this.bw * 0.4,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        g: kind === 'petal' ? 160 : 380,
        drag: kind === 'petal' ? 1.6 : 0.4,
        life: 0.9 + Math.random() * 0.7,
        size: kind === 'petal' ? 4 + Math.random() * 4 : 2 + Math.random() * 3,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 10,
        color: kind === 'spark' ? this.theme.goldLight : hex,
      });
    }
  }

  sealShards(i) {
    if (this.reducedMotion) return;
    const s = this.slots[i];
    const hex = this.theme.colors[this.rules.seals[i]];
    for (let k = 0; k < 10; k++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = 60 + Math.random() * 140;
      this.particles.push({
        kind: 'shard',
        x: s.x,
        y: s.y - this.bh - this.bw * 0.05,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        g: 700,
        drag: 0.2,
        life: 0.8 + Math.random() * 0.4,
        size: 3 + Math.random() * 4,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 14,
        color: hex,
      });
    }
  }

  celebrate() {
    if (this.reducedMotion) return;
    for (let k = 0; k < 70; k++) {
      const hex = this.theme.colors[Math.floor(Math.random() * Math.min(8, this.theme.colors.length))];
      this.particles.push({
        kind: k % 4 === 0 ? 'spark' : 'petal',
        x: Math.random() * this.w,
        y: -20 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 60,
        vy: 60 + Math.random() * 120,
        g: 40,
        drag: 0.6,
        life: 2.2 + Math.random(),
        size: 4 + Math.random() * 5,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 6,
        color: k % 4 === 0 ? this.theme.goldLight : hex,
      });
    }
  }

  // ---------- flacon geometry ----------
  geom(w, h) {
    const r = w / 2;
    const bodyH = h * 0.8;
    const t = w * 0.075; // wall thickness
    const bt = h * 0.11; // heavy glass base
    return { r, bodyH, t, bt, neck: w * 0.19, br: w * 0.15, sr: w * 0.34 };
  }

  outerPath(ctx, w, h, cut = false) {
    const { r, bodyH, neck, br, sr } = this.geom(w, h);
    ctx.beginPath();
    // The recipe flacon is cut crystal: straight shoulders and corners, so its outline
    // alone tells it from the round bottles.
    if (cut) {
      ctx.moveTo(-neck, -h);
      ctx.lineTo(-neck, -bodyH);
      ctx.lineTo(-r * 0.56, -bodyH);
      ctx.lineTo(-r, -bodyH + sr * 0.8);
      ctx.lineTo(-r, -br);
      ctx.lineTo(-r + br, 0);
      ctx.lineTo(r - br, 0);
      ctx.lineTo(r, -br);
      ctx.lineTo(r, -bodyH + sr * 0.8);
      ctx.lineTo(r * 0.56, -bodyH);
      ctx.lineTo(neck, -bodyH);
      ctx.lineTo(neck, -h);
      ctx.closePath();
      return;
    }
    ctx.moveTo(-neck, -h);
    ctx.lineTo(-neck, -bodyH - h * 0.02);
    ctx.quadraticCurveTo(-neck, -bodyH + sr * 0.1, -r * 0.62, -bodyH + sr * 0.18);
    ctx.quadraticCurveTo(-r, -bodyH + sr * 0.3, -r, -bodyH + sr);
    ctx.lineTo(-r, -br);
    ctx.quadraticCurveTo(-r, 0, -r + br, 0);
    ctx.lineTo(r - br, 0);
    ctx.quadraticCurveTo(r, 0, r, -br);
    ctx.lineTo(r, -bodyH + sr);
    ctx.quadraticCurveTo(r, -bodyH + sr * 0.3, r * 0.62, -bodyH + sr * 0.18);
    ctx.quadraticCurveTo(neck, -bodyH + sr * 0.1, neck, -bodyH - h * 0.02);
    ctx.lineTo(neck, -h);
    ctx.closePath();
  }

  innerPath(ctx, w, h, cut = false) {
    const { r, bodyH, t, bt, neck, sr } = this.geom(w, h);
    const ri = r - t;
    const nk = neck - t * 0.55;
    ctx.beginPath();
    if (cut) {
      ctx.moveTo(-nk, -h + t * 0.4);
      ctx.lineTo(-nk, -bodyH + t);
      ctx.lineTo(-ri * 0.56, -bodyH + t);
      ctx.lineTo(-ri, -bodyH + sr * 0.8 + t * 0.6);
      ctx.lineTo(-ri, -bt - t);
      ctx.lineTo(-ri + t, -bt);
      ctx.lineTo(ri - t, -bt);
      ctx.lineTo(ri, -bt - t);
      ctx.lineTo(ri, -bodyH + sr * 0.8 + t * 0.6);
      ctx.lineTo(ri * 0.56, -bodyH + t);
      ctx.lineTo(nk, -bodyH + t);
      ctx.lineTo(nk, -h + t * 0.4);
      ctx.closePath();
      return;
    }
    ctx.moveTo(-nk, -h + t * 0.4);
    ctx.lineTo(-nk, -bodyH - h * 0.02);
    ctx.quadraticCurveTo(-nk, -bodyH + sr * 0.2 + t, -ri * 0.6, -bodyH + sr * 0.26 + t);
    ctx.quadraticCurveTo(-ri, -bodyH + sr * 0.36 + t, -ri, -bodyH + sr + t);
    ctx.lineTo(-ri, -bt - t);
    ctx.quadraticCurveTo(-ri, -bt, -ri + t * 1.5, -bt);
    ctx.lineTo(ri - t * 1.5, -bt);
    ctx.quadraticCurveTo(ri, -bt, ri, -bt - t);
    ctx.lineTo(ri, -bodyH + sr + t);
    ctx.quadraticCurveTo(ri, -bodyH + sr * 0.36 + t, ri * 0.6, -bodyH + sr * 0.26 + t);
    ctx.quadraticCurveTo(nk, -bodyH + sr * 0.2 + t, nk, -bodyH - h * 0.02);
    ctx.lineTo(nk, -h + t * 0.4);
    ctx.closePath();
  }

  // Liquid that stays level in the world while the flacon tilts. For each amount of
  // liquid we find the surface line that holds exactly that volume.
  drawLiquid(ctx, i, layers, level, w, h, angle, opts) {
    const { r, bodyH, t, bt, sr } = this.geom(w, h);
    const ri = r - t;
    const floor = -bt;
    const ceil = -bodyH + sr * 0.55;
    const usable = floor - ceil;
    const lh = usable / this.capacity;
    const k = -Math.tan(Math.max(-1.45, Math.min(1.45, angle)));
    const wi = ri * 2;
    const areaAt = (c) => {
      let a = 0;
      const n = 20;
      for (let s = 0; s < n; s++) {
        const x = -ri + ((s + 0.5) / n) * wi;
        const top = Math.max(c + k * x, -h);
        a += Math.max(0, floor - top);
      }
      return (a * wi) / n;
    };
    const surfaceFor = (amount) => {
      if (Math.abs(k) < 1e-4) return floor - amount * lh;
      const v = amount * lh * wi;
      let lo = -h - Math.abs(k) * ri * 2;
      let hi = floor + Math.abs(k) * ri;
      for (let it = 0; it < 26; it++) {
        const mid = (lo + hi) / 2;
        if (areaAt(mid) > v) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    };
    const list = layers.slice(0, Math.ceil(level - 1e-6));
    const flowAmt = opts.flowAmt || 0;
    if (opts.flowColor != null && flowAmt > 0) list.push(opts.flowColor);
    const bands = [];
    let acc = 0;
    list.forEach((c, idx) => {
      const isFlow = opts.flowColor != null && idx === list.length - 1 && flowAmt > 0;
      const amt = isFlow ? flowAmt : Math.min(1, Math.max(0, level - idx));
      if (amt <= 0) return;
      const hiddenLayer = !isFlow && idx < (opts.hidden || 0);
      bands.push({ c, from: acc, to: acc + amt, hidden: hiddenLayer, idx });
      acc += amt;
    });
    // Merge runs of the same visible color so they read as one body of liquid.
    const merged = [];
    for (const b of bands) {
      const last = merged[merged.length - 1];
      if (last && last.c === b.c && !last.hidden && !b.hidden) last.to = b.to;
      else merged.push({ ...b });
    }
    if (!merged.length) return;
    ctx.save();
    this.innerPath(ctx, w, h, this.isRecipe(i));
    ctx.clip();
    const X = r * 3;
    const marked = this.symbols || this.autoSymbols || this.contrast;
    // The surface swings, the layers under it only a little.
    const lean = Math.abs(angle) < 0.2 ? this.slosh[i].a : 0;
    const slope = (top) => k + lean * (top ? 1 : 0.25);
    merged.forEach((b, m) => {
      const yb = m === 0 ? h : surfaceFor(b.from);
      const yt = surfaceFor(b.to);
      const isTop = m === merged.length - 1;
      const kt = slope(isTop);
      const kb = slope(false);
      ctx.beginPath();
      ctx.moveTo(-X, yb + (m === 0 ? 0 : kb * -X));
      ctx.lineTo(X, yb + (m === 0 ? 0 : kb * X));
      const wob = isTop ? opts.wobble || 0 : 0;
      for (let s = 10; s >= 0; s--) {
        const x = -X + (s / 10) * X * 2;
        ctx.lineTo(x, yt + kt * x + Math.sin(this.time * 10 + s * 0.9) * wob);
      }
      ctx.closePath();
      if (b.hidden) {
        // Frosted glass: a matte, milky layer with an etched question mark. The
        // essence behind it shows through faintly, so a careful player can read it
        // and plan: hidden layers become a skill to read, not a coin to flip
        // (store reviews call blind "?" layers "a game of chance").
        const tint = this.theme.colors[b.c];
        const g = ctx.createLinearGradient(-ri, 0, ri, 0);
        g.addColorStop(0, mixHex('#c0aeba', tint, 0.72));
        g.addColorStop(0.5, mixHex('#f7e9ee', tint, 0.65));
        g.addColorStop(1, mixHex('#8c7b88', tint, 0.76));
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = Math.max(1, lh * 0.065);
        ctx.setLineDash([3,2]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        for (let d = 0; d < 26; d++) {
          const dx = ((d * 37) % 100) / 100;
          const dy = ((d * 61) % 100) / 100;
          ctx.fillRect(-ri + dx * wi, yt + (yb - yt) * dy, 1.4, 1.4);
        }
        ctx.restore();
        const cy = (Math.max(yt, ceil) + Math.min(yb, floor)) / 2;
        ctx.fillStyle = '#392A36';
        ctx.font = `900 ${Math.max(10, Math.round(lh * 0.85))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (Math.abs(angle) < 0.2) {
          ctx.strokeStyle = '#FFF5E9';
          ctx.lineWidth = 2.4;
          const qx = marked ? -ri * 0.30 : 0;
          ctx.strokeText('?', qx, cy);
          ctx.fillText('?', qx, cy);
        }
      } else {
        const hex = this.theme.colors[b.c];
        const g = ctx.createLinearGradient(-ri, 0, ri, 0);
        g.addColorStop(0, shade(hex, -0.22));
        g.addColorStop(0.2, shade(hex, 0.12));
        g.addColorStop(0.4, shade(hex, 0.3));
        g.addColorStop(0.72, shade(hex, 0.04));
        g.addColorStop(1, shade(hex, -0.3));
        ctx.fillStyle = g;
        ctx.fill();
        // Inner glow: light passing through the liquid from the window side.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ig = ctx.createRadialGradient(-ri * 0.3, (yt + Math.min(yb, floor)) / 2, 0, -ri * 0.3, (yt + Math.min(yb, floor)) / 2, ri * 1.2);
        ig.addColorStop(0, shade(hex, 0.3, 0.28));
        ig.addColorStop(1, shade(hex, 0, 0));
        ctx.fillStyle = ig;
        ctx.fill();
        ctx.restore();
        // Each layer ends in a faint bright line, like oils resting on each other.
        if (!isTop) {
          ctx.strokeStyle = shade(hex, 0.5, 0.45);
          ctx.lineWidth = Math.max(1, w * 0.018);
          ctx.beginPath();
          ctx.moveTo(-X, yt + kt * -X);
          ctx.lineTo(X, yt + kt * X);
          ctx.stroke();
        }
      }
      if (this.contrast && !isTop) {
        ctx.strokeStyle = '#1c0b08';
        ctx.lineWidth = Math.max(2, w * 0.045);
        ctx.beginPath();
        ctx.moveTo(-X, yt + kt * -X);
        ctx.lineTo(X, yt + kt * X);
        ctx.stroke();
      }
      // A just-cleared frosted layer glows for a moment.
      if (this.reveal[i] > 0 && b.idx === (opts.hidden || 0) && !b.hidden) {
        ctx.fillStyle = `rgba(255,255,255,${this.reveal[i] * 0.6})`;
        ctx.fill();
      }
      if (isTop) {
        // Meniscus: a thin bright ellipse, as if seen slightly from above.
        const hex = b.hidden ? '#e6dbe1' : this.theme.colors[b.c];
        ctx.save();
        ctx.translate(0, yt);
        ctx.transform(1, kt, 0, 1, 0, 0);
        ctx.fillStyle = shade(hex, 0.4, 0.75);
        ctx.beginPath();
        ctx.ellipse(0, 0, ri, Math.max(1.2, w * 0.03), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-ri * 0.25, -w * 0.01, ri * 0.4, Math.max(0.8, w * 0.018), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    // The round wall bends the light: the liquid is darker where the glass turns away.
    const wall = ctx.createLinearGradient(-ri, 0, ri, 0);
    wall.addColorStop(0, 'rgba(38,10,20,0.34)');
    wall.addColorStop(0.11, 'rgba(38,10,20,0)');
    wall.addColorStop(0.88, 'rgba(38,10,20,0)');
    wall.addColorStop(1, 'rgba(38,10,20,0.38)');
    ctx.fillStyle = wall;
    ctx.fillRect(-ri, surfaceFor(acc) + 1, wi, h);
    // Essence symbols: an etched mark per layer so colors never rely on hue alone.
    if (marked && Math.abs(angle) < 0.2) {
      for (const b of bands) {
        if (b.to - b.from < 0.6) continue;
        const cy = surfaceFor((b.from + b.to) / 2);
        // A frosted layer shows its mark faintly, as its color shows as a faint tint:
        // with symbols on, frost must tell a color-blind player as much as the tint
        // tells everyone else (a persona found frost unreadable without hue).
        if (b.hidden) ctx.globalAlpha = 0.75;
        const size = Math.min(lh * (this.contrast ? 0.34 : 0.28), ri * (b.hidden ? 0.30 : 0.5));
        drawGlyph(ctx, this.theme.marks[b.c], b.hidden ? ri * 0.38 : 0, cy, size, b.hidden ? '#e6d5dc' : this.theme.colors[b.c], this.contrast);
        ctx.globalAlpha = 1;
      }
    }
    // Rising bubbles after a pour.
    if (this.bubbles[i] > 0 && !opts.moving) {
      const top = surfaceFor(acc);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let q = 0; q < 6; q++) {
        const life = (this.time * 0.9 + q * 0.17) % 1;
        const by = lerp(floor - 2, top + 3, life);
        const bx = Math.sin(q * 2.1 + this.time * 3) * ri * 0.55;
        ctx.globalAlpha = this.bubbles[i] * (1 - life);
        ctx.beginPath();
        ctx.arc(bx, by, 1 + (q % 3) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawFlacon(ctx, i, x, y, angle, opts = {}) {
    const w = this.bw;
    const h = this.bh;
    const { r, bodyH, bt, neck, sr } = this.geom(w, h);
    const tube = opts.layers ?? this.tubes[i];
    const level = opts.level ?? tube.length;
    const hex0 = tube.length ? this.theme.colors[tube[tube.length - 1]] : null;
    ctx.save();
    ctx.translate(x, y);
    // Shelf shadow and a colored caustic, as light passes through the liquid.
    if (!opts.moving) {
      ctx.save();
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.75);
      sg.addColorStop(0, 'rgba(25,10,8,0.45)');
      sg.addColorStop(1, 'rgba(25,10,8,0)');
      ctx.fillStyle = sg;
      ctx.scale(1, 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (hex0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const cg = ctx.createRadialGradient(w * 0.35, w * 0.08, 0, w * 0.35, w * 0.08, w * 0.6);
        cg.addColorStop(0, shade(hex0, 0.2, 0.35));
        cg.addColorStop(1, shade(hex0, 0, 0));
        ctx.fillStyle = cg;
        ctx.scale(1, 0.25);
        ctx.beginPath();
        ctx.arc(w * 0.35, w * 0.3, w * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.rotate(angle);
    const lift = opts.scale ?? 1;
    ctx.scale(lift, lift);
    // Glow under a lifted flacon.
    if (opts.selected) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(0, -h * 0.45, 0, 0, -h * 0.45, h * 0.75);
      gg.addColorStop(0, 'rgba(255,220,150,0.35)');
      gg.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(-h, -h * 1.3, h * 2, h * 1.6);
      ctx.restore();
    }
    // The crystal recipe flacon stands in its own warm light.
    if (this.isRecipe(i) && !opts.moving) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const k = 0.8 + 0.2 * Math.sin(this.time * 2);
      const hg = ctx.createRadialGradient(0, -h * 0.5, 0, 0, -h * 0.5, h * 0.75);
      hg.addColorStop(0, `rgba(255,214,140,${0.42 * k})`);
      hg.addColorStop(0.6, `rgba(255,190,110,${0.14 * k})`);
      hg.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(-h, -h * 1.3, h * 2, h * 1.6);
      ctx.restore();
    }
    // Glass body behind the liquid.
    const cut = this.isRecipe(i);
    this.outerPath(ctx, w, h, cut);
    if (this.contrast) {
      ctx.fillStyle = 'rgba(28,12,10,0.86)';
      ctx.fill();
    }
    const back = ctx.createLinearGradient(-r, 0, r, 0);
    back.addColorStop(0, 'rgba(255,248,240,0.30)');
    back.addColorStop(0.3, 'rgba(255,248,240,0.10)');
    back.addColorStop(0.7, 'rgba(255,248,240,0.06)');
    back.addColorStop(1, 'rgba(255,248,240,0.26)');
    ctx.fillStyle = back;
    ctx.fill();
    this.drawLiquid(ctx, i, tube, level, w, h, angle, opts);
    // Heavy base: thick clear glass that picks up the color of the first layer.
    ctx.save();
    this.outerPath(ctx, w, h, cut);
    ctx.clip();
    const baseHex = tube.length ? this.theme.colors[tube[0]] : '#ffffff';
    const bg = ctx.createLinearGradient(0, -bt, 0, 0);
    bg.addColorStop(0, shade(baseHex, 0.4, opts.hidden ? 0.12 : 0.35));
    bg.addColorStop(1, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = bg;
    ctx.fillRect(-r, -bt, w, bt);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1, w * 0.022);
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, -bt);
    ctx.lineTo(r * 0.8, -bt);
    ctx.stroke();
    // The shop window mirrored in the glass: two panes that follow the curve on the left,
    // and the thin line of the far edge on the right.
    const top = -bodyH + sr * 0.75;
    const low = -bt * 1.5;
    const bar = lerp(top, low, 0.42);
    for (const [y0, y1, a0, a1] of [[top, bar - h * 0.012, 0.62, 0.34], [bar + h * 0.012, low, 0.34, 0.08]]) {
      const hl = ctx.createLinearGradient(0, y0, 0, y1);
      hl.addColorStop(0, `rgba(255,252,244,${a0})`);
      hl.addColorStop(1, `rgba(255,252,244,${a1})`);
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, y0 + sr * 0.18);
      ctx.quadraticCurveTo(-r * 0.7, y0, -r * 0.54, y0);
      ctx.lineTo(-r * 0.57, y1);
      ctx.quadraticCurveTo(-r * 0.7, y1, -r * 0.8, y1 - sr * 0.08);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,252,244,0.55)';
    ctx.lineWidth = Math.max(1, w * 0.025);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.79, top + sr * 0.3);
    ctx.lineTo(r * 0.79, lerp(top, low, 0.72));
    ctx.stroke();
    // The thick foot gathers the light of the lowest layer in a bright curve.
    ctx.strokeStyle = tube.length ? shade(baseHex, 0.62, 0.8) : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1, w * 0.03);
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -bt * 0.42);
    ctx.quadraticCurveTo(0, -bt * 0.08, r * 0.62, -bt * 0.42);
    ctx.stroke();
    // Shoulder glint.
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = Math.max(1, w * 0.03);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -bodyH + sr * 0.95, r * 0.55, Math.PI * 1.15, Math.PI * 1.42);
    ctx.stroke();
    ctx.restore();
    // Outline: a dark edge for contrast on the light wall, a bright rim inside it.
    this.outerPath(ctx, w, h, cut);
    ctx.lineWidth = this.contrast ? Math.max(5, w * 0.11) : Math.max(2, w * 0.05);
    ctx.strokeStyle = this.contrast ? '#1c0b08' : 'rgba(40,18,14,0.35)';
    ctx.stroke();
    ctx.lineWidth = this.contrast ? Math.max(2, w * 0.05) : Math.max(1, w * 0.022);
    ctx.strokeStyle = opts.selected || this.isRecipe(i) ? this.theme.goldLight : 'rgba(255,250,242,0.9)';
    ctx.stroke();
    // Gold collar at the base of the neck and a lip at the top.
    const gold = ctx.createLinearGradient(-neck * 1.4, 0, neck * 1.4, 0);
    gold.addColorStop(0, this.theme.goldDeep);
    gold.addColorStop(0.45, this.theme.goldLight);
    gold.addColorStop(0.6, this.theme.gold);
    gold.addColorStop(1, this.theme.goldDeep);
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.roundRect(-neck * 1.32, -bodyH - h * 0.045, neck * 2.64, h * 0.05, h * 0.015);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-neck * 1.12, -h - h * 0.012, neck * 2.24, h * 0.035, h * 0.012);
    ctx.fill();
    // One band of light crosses a bottle as it is finished.
    if (this.gleam[i] < 1 && !opts.moving) {
      const gx = lerp(-r * 2.4, r * 2.4, ease.inOutCubic(this.gleam[i]));
      ctx.save();
      this.outerPath(ctx, w, h, cut);
      ctx.clip();
      const gg = ctx.createLinearGradient(gx - r * 0.8, -r * 0.3, gx + r * 0.8, r * 0.3);
      gg.addColorStop(0, 'rgba(255,250,235,0)');
      gg.addColorStop(0.5, 'rgba(255,250,235,0.6)');
      gg.addColorStop(1, 'rgba(255,250,235,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(-r, -h, w, h);
      ctx.restore();
    }
    // Seal: wax over the mouth, tied with a ribbon, in the color that opens it.
    if (this.rules.seals && this.rules.seals[i] != null && !opts.moving) this.drawSeal(ctx, i, w, h);
    // Crystal stopper on a finished flacon.
    const ck = this.corkT[i] ?? 0;
    if (this.isRecipe(i)) {
      if (!opts.moving) this.drawRecipe(ctx, i, tube, w, h);
      if (opts.cork !== false && this.done(i) && ck > 0) this.drawStopper(ctx, w, h, tube[tube.length - 1], ck);
    } else if (opts.cork !== false && isSolvedTube(tube, this.capacity, opts.hidden || 0) && ck > 0) {
      this.drawStopper(ctx, w, h, tube[0], ck);
      if (ck > 0.4) this.tags.push([i, x, y, tube[0], (ck - 0.4) / 0.6]);
    }
    ctx.restore();
  }

  // The crystal recipe flacon: the notes still to add stand inside it as faint
  // ghost layers, base at the bottom, and the next one breathes; facets catch the
  // light, and the rim is gold.
  drawRecipe(ctx, i, tube, w, h) {
    const { r, bodyH, t, bt, sr } = this.geom(w, h);
    const notes = this.rules.recipe.notes;
    const floor = -bt;
    const ceil = -bodyH + sr * 0.55;
    const lh = (floor - ceil) / this.capacity;
    const ri = r - t;
    ctx.save();
    this.outerPath(ctx, w, h, true);
    ctx.clip();
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    // A darker glass behind the ghost layers: in front of the bright window (top
    // row, Level 10 on a phone, 14 Dec) the faint colors washed out to grey.
    if (tube.length < notes.length) {
      ctx.fillStyle = 'rgba(40, 24, 14, 0.34)';
      ctx.fillRect(-ri, floor - notes.length * lh, ri * 2, (notes.length - tube.length) * lh);
    }
    for (let k = tube.length; k < notes.length; k++) {
      const y0 = floor - (k + 1) * lh;
      const hex = this.theme.colors[notes[k]];
      const next = k === tube.length;
      ctx.globalAlpha = next ? 0.45 + 0.3 * pulse : 0.32;
      ctx.fillStyle = hex;
      ctx.fillRect(-ri, y0 + 1, ri * 2, lh - 2);
      ctx.globalAlpha = next ? 0.85 + 0.15 * pulse : 0.7;
      ctx.strokeStyle = hex;
      ctx.lineWidth = Math.max(1, w * 0.025);
      ctx.setLineDash([w * 0.07, w * 0.05]);
      ctx.strokeRect(-ri + 2, y0 + 2, ri * 2 - 4, lh - 4);
      ctx.setLineDash([]);
      if (this.symbols || this.autoSymbols || this.contrast) drawGlyph(ctx, this.theme.marks[notes[k]], 0, y0 + lh / 2, Math.min(lh * 0.28, ri * 0.5), '#4a3028', this.contrast);
    }
    ctx.globalAlpha = 1;
    // Facets: a few bright diagonal cuts across the crystal.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(1, w * 0.02);
    for (let k = 0; k < 3; k++) {
      const yy = -bodyH * (0.25 + k * 0.25);
      ctx.beginPath();
      ctx.moveTo(-r, yy + w * 0.25);
      ctx.lineTo(r, yy - w * 0.25);
      ctx.stroke();
    }
    ctx.restore();
    // A gold plaque on the shelf with the perfume's name.
    const pw = w * 1.25;
    const ph = Math.max(13, w * 0.24);
    const py = w * 0.1;
    // The plaque is wider than the flacon; at the end of a row on a narrow phone it
    // ran off the screen (Level 40 at 320 px), so it slides back inside the edge.
    const sx = this.slots[i]?.x ?? this.w / 2;
    const dx = Math.min(0, this.w - 3 - (sx + pw / 2)) + Math.max(0, 3 - (sx - pw / 2));
    ctx.save();
    ctx.translate(dx, 0);
    const pg = ctx.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, this.theme.goldLight);
    pg.addColorStop(1, this.theme.goldDeep);
    ctx.fillStyle = pg;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.roundRect(-pw / 2, py, pw, ph, ph * 0.3);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a2010';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fs = ph * 0.62;
    ctx.font = `italic 700 ${fs}px "Cormorant Garamond", Georgia, serif`;
    while (ctx.measureText(this.recipeName).width > pw * 0.9 && fs > 7) {
      fs -= 0.5;
      ctx.font = `italic 700 ${fs}px "Cormorant Garamond", Georgia, serif`;
    }
    let title = this.recipeName;
    while (ctx.measureText(title).width > pw * 0.94 && title.length > 4) title = `${title.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    ctx.fillText(title, 0, py + ph * 0.54);
    ctx.restore();
  }

  // The stopper falls in, sits down with a small give, and its shape names the family:
  // a bud for flowers, a drop for fresh notes, a ball for warm ones, a block for woods.
  drawStopper(ctx, w, h, color, ck) {
    const hex = this.theme.colors[color];
    const land = 0.62;
    const drop = ck < land ? (1 - (ck / land) ** 2) * w * 1.3 : 0;
    const give = ck < land || this.reducedMotion ? 0 : Math.sin(((ck - land) / (1 - land)) * Math.PI) * 0.12;
    const s = w * 0.3;
    ctx.save();
    ctx.translate(0, -h - drop);
    ctx.scale(1 + give, 1 - give);
    ctx.globalAlpha = Math.min(1, ck * 3);
    const g = ctx.createLinearGradient(-s, -s * 1.9, s, 0);
    g.addColorStop(0, shade(hex, 0.75, 0.96));
    g.addColorStop(0.5, shade(hex, 0.35, 0.93));
    g.addColorStop(1, shade(hex, -0.12, 0.96));
    ctx.fillStyle = g;
    ctx.beginPath();
    const facets = [];
    switch (this.theme.families[color]) {
      case 'floral':
        ctx.moveTo(-s * 0.38, 0);
        ctx.bezierCurveTo(-s * 1.15, -s * 0.45, -s * 0.95, -s * 1.25, -s * 0.8, -s * 1.75);
        ctx.quadraticCurveTo(-s * 0.5, -s * 1.6, -s * 0.36, -s * 1.3);
        ctx.quadraticCurveTo(-s * 0.2, -s * 1.75, 0, -s * 2);
        ctx.quadraticCurveTo(s * 0.2, -s * 1.75, s * 0.36, -s * 1.3);
        ctx.quadraticCurveTo(s * 0.5, -s * 1.6, s * 0.8, -s * 1.75);
        ctx.bezierCurveTo(s * 0.95, -s * 1.25, s * 1.15, -s * 0.45, s * 0.38, 0);
        facets.push([-s * 0.36, -s * 1.3, 0, -s * 0.15], [s * 0.36, -s * 1.3, 0, -s * 0.15]);
        break;
      case 'fresh':
        ctx.moveTo(-s * 0.38, 0);
        ctx.bezierCurveTo(-s * 1.25, -s * 0.55, -s * 0.5, -s * 1.35, 0, -s * 2.15);
        ctx.bezierCurveTo(s * 0.5, -s * 1.35, s * 1.25, -s * 0.55, s * 0.38, 0);
        facets.push([0, -s * 2, -s * 0.22, -s * 0.8], [-s * 0.22, -s * 0.8, -s * 0.1, -s * 0.1]);
        break;
      case 'woody':
        ctx.moveTo(-s * 0.45, 0);
        ctx.lineTo(-s * 0.95, -s * 0.28);
        ctx.lineTo(-s * 0.95, -s * 1.5);
        ctx.lineTo(-s * 0.7, -s * 1.72);
        ctx.lineTo(s * 0.7, -s * 1.72);
        ctx.lineTo(s * 0.95, -s * 1.5);
        ctx.lineTo(s * 0.95, -s * 0.28);
        ctx.lineTo(s * 0.45, 0);
        facets.push([-s * 0.95, -s * 1.42, s * 0.95, -s * 1.42], [-s * 0.45, -s * 1.42, -s * 0.45, -s * 0.05], [s * 0.45, -s * 1.42, s * 0.45, -s * 0.05]);
        break;
      default:
        ctx.arc(0, -s * 0.95, s * 0.95, 0, Math.PI * 2);
        facets.push([-s * 0.55, -s * 0.5, s * 0.55, -s * 0.5]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(50,20,16,0.4)';
    ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, w * 0.022);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of facets) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.42, -s * 1.12, s * 0.13, s * 0.26, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // A paper tag on a thread, naming the essence, swings in once the flacon is done.
  drawTag(ctx, i, w, h, color, k, at) {
    const { neck, bodyH } = this.geom(w, h);
    const name = this.theme.names[color];
    const swing = Math.sin(this.time * 1.8 + i) * 0.05 + (1 - ease.outBack(Math.min(1, k))) * 0.9;
    ctx.save();
    ctx.translate(neck * 1.2, -bodyH - h * 0.02);
    ctx.rotate(-0.5 + swing);
    ctx.globalAlpha = Math.min(1, k * 2);
    const len = h * 0.16;
    ctx.strokeStyle = 'rgba(120,80,40,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    ctx.translate(0, len);
    ctx.rotate(0.5);
    const fs = Math.max(8, Math.round(w * 0.17));
    ctx.font = `700 ${fs}px "Cormorant Garamond", Georgia, serif`;
    const chip = fs * 1.15;
    const tw = Math.max(w * 0.5, ctx.measureText(name).width + chip + fs * 1.1);
    const th = fs * 1.6;
    // at the end of a shelf it moves in, away from the edge of the screen
    ctx.translate(Math.min(0, this.w - 4 - (at + neck * 1.2 + len * 0.5 + tw / 2)), 0);
    ctx.fillStyle = 'rgba(40,18,10,0.25)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2 + 1.5, 2, tw, th, 3);
    ctx.fill();
    const pg = ctx.createLinearGradient(0, 0, 0, th);
    pg.addColorStop(0, '#fffaf0');
    pg.addColorStop(1, '#efdcbc');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-tw / 2 + th * 0.3, 0);
    ctx.lineTo(tw / 2 - th * 0.3, 0);
    ctx.lineTo(tw / 2, th * 0.3);
    ctx.lineTo(tw / 2, th);
    ctx.lineTo(-tw / 2, th);
    ctx.lineTo(-tw / 2, th * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.theme.gold;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = this.theme.colors[color];
    ctx.beginPath();
    ctx.arc(-tw / 2 + fs * 0.45 + chip / 2, th * 0.52, chip / 2, 0, Math.PI * 2);
    ctx.fill();
    drawGlyph(ctx, this.theme.marks[color], -tw / 2 + fs * 0.45 + chip / 2, th * 0.52, chip * 0.29, this.theme.colors[color]);
    ctx.fillStyle = '#4a2a1c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, chip / 2 + fs * 0.05, th * 0.56);
    ctx.restore();
  }

  drawSeal(ctx, i, w, h) {
    const hex = this.theme.colors[this.rules.seals[i]];
    const br = this.sealBreak[i];
    if (br >= 1) return;
    const alpha = br > 0 ? 1 - br : 1;
    const { neck, bodyH } = this.geom(w, h);
    ctx.save();
    ctx.globalAlpha = alpha;
    // Ribbon around the neck with two tails.
    ctx.fillStyle = shade(hex, -0.15);
    ctx.beginPath();
    ctx.roundRect(-neck * 1.15, -bodyH - h * 0.1, neck * 2.3, h * 0.04, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(neck * 0.9, -bodyH - h * 0.08);
    ctx.lineTo(neck * 2.1, -bodyH + h * 0.05);
    ctx.lineTo(neck * 1.6, -bodyH + h * 0.06);
    ctx.lineTo(neck * 0.7, -bodyH - h * 0.06);
    ctx.closePath();
    ctx.fill();
    // Wax disc on the mouth.
    const cy = -h - w * 0.02;
    const rr = w * 0.33;
    const wg = ctx.createRadialGradient(-rr * 0.3, cy - rr * 0.3, 1, 0, cy, rr * 1.1);
    wg.addColorStop(0, shade(hex, 0.35));
    wg.addColorStop(0.6, hex);
    wg.addColorStop(1, shade(hex, -0.4));
    ctx.fillStyle = wg;
    ctx.beginPath();
    for (let k = 0; k <= 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const rad = rr * (1 + (k % 2 ? 0.08 : -0.02));
      ctx.lineTo(Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    // Stamped with the mark of the essence that opens it.
    ctx.strokeStyle = shade(hex, -0.35);
    ctx.lineWidth = Math.max(1, w * 0.025);
    ctx.beginPath();
    ctx.arc(0, cy, rr * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    drawGlyph(ctx, this.theme.marks[this.rules.seals[i]], 0, cy, rr * 0.4, hex, this.contrast);
    ctx.restore();
  }

  // The tiers of the perfumer's organ: walnut planks with a brass edge.
  drawShelves(ctx) {
    for (const row of this.rows) {
      const x0 = Math.max(6, row.x0);
      const x1 = Math.min(this.w - 6, row.x1);
      const y = row.y;
      const th = Math.max(8, this.bw * 0.2);
      ctx.save();
      // A soft niche behind the row: the room dims a little where the flacons
      // stand, so glass and colors read against a bright window or busy shelf.
      // Drawn as a soft pool of shade that fades out on every side: a box with
      // straight edges here read as a web panel behind the shelf.
      const nh = this.bh * 1.25;
      const rx = (x1 - x0) / 2 + this.bw * 0.5;
      ctx.save();
      ctx.translate((x0 + x1) / 2, y);
      ctx.scale(rx / nh, 1);
      const niche = ctx.createRadialGradient(0, 0, 0, 0, 0, nh);
      // Darker on the top row, which stands in front of the bright window: on a
      // real phone the sunlight washed out the light liquids there (14 Dec).
      const top = row === this.rows[0] && this.rows.length > 1;
      niche.addColorStop(0, `rgba(30,12,8,${top ? 0.44 : 0.32})`);
      niche.addColorStop(0.5, `rgba(30,12,8,${top ? 0.3 : 0.2})`);
      niche.addColorStop(1, 'rgba(30,12,8,0)');
      ctx.fillStyle = niche;
      ctx.fillRect(-nh, -nh, nh * 2, nh);
      ctx.restore();
      ctx.fillStyle = 'rgba(20,8,6,0.35)';
      ctx.beginPath();
      ctx.roundRect(x0 + 4, y + th * 0.6, x1 - x0 - 8, th * 1.1, 6);
      ctx.fill();
      const g = ctx.createLinearGradient(0, y - th * 0.3, 0, y + th);
      g.addColorStop(0, '#9a6142');
      g.addColorStop(0.35, '#6b3c28');
      g.addColorStop(1, '#3c2018');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x0, y - th * 0.3, x1 - x0, th * 1.3, 5);
      ctx.fill();
      const brass = ctx.createLinearGradient(0, y + th * 0.55, 0, y + th);
      brass.addColorStop(0, this.theme.goldLight);
      brass.addColorStop(1, this.theme.goldDeep);
      ctx.fillStyle = brass;
      ctx.fillRect(x0 + 3, y + th * 0.55, x1 - x0 - 6, Math.max(2, th * 0.22));
      ctx.fillStyle = 'rgba(255,220,180,0.35)';
      ctx.fillRect(x0 + 3, y - th * 0.3, x1 - x0 - 6, 1.5);
      ctx.restore();
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.tubes.length) return;
    this.drawShelves(ctx);
    const a = this.anim;
    const introK = ease.outCubic(this.intro);
    this.tags = [];
    for (let i = 0; i < this.tubes.length; i++) {
      if (a && i === a.from) continue;
      const s = this.slots[i];
      const shakeX = Math.sin(this.shake[i] * 30) * this.shake[i] * this.bw * 0.14;
      const lifted = this.lift[i] * this.bw * 0.5;
      const dropIn = (1 - introK) * (30 + i * 10);
      const opts = { selected: i === this.selected, hidden: this.hidden[i], scale: 1 + this.lift[i] * 0.04 };
      if (a && i === a.to && !a.committed) {
        const P = a.phases;
        const ft = clamp01((a.t - P.move - P.tilt) / P.flow);
        opts.flowColor = a.color;
        opts.flowAmt = a.n * ease.inOutCubic(ft);
        opts.wobble = this.bw * 0.04 * Math.sin(ft * Math.PI);
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.intro * 1.6);
      this.drawFlacon(ctx, i, s.x + shakeX, s.y - lifted + dropIn, 0, opts);
      ctx.restore();
    }
    // Tags hang in front of every bottle, so the neighbor never covers a name.
    for (const [i, x, y, color, k] of this.tags) {
      ctx.save();
      ctx.translate(x, y);
      this.drawTag(ctx, i, this.bw, this.bh, color, k, x);
      ctx.restore();
    }
    if (this.cursor >= 0 && this.slots[this.cursor]) {
      const s = this.slots[this.cursor];
      const y = s.y - (this.lift[this.cursor] || 0) * this.bw * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(s.x - this.bw * 0.6, y - this.bh - this.bw * 0.2, this.bw * 1.2, this.bh + this.bw * 0.3, this.bw * 0.2);
      ctx.strokeStyle = '#2a1108';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#fff3cf';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    // Only an explicit Hint or the first tutorial moves show a destination.
    if (this.hint && !a && this.time < this.hint.until) this.drawHint(ctx);
    if (this.guide && !a) this.drawGuide(ctx);
    if (a) this.drawPouring(ctx, a);
    this.drawParticles(ctx);
    this.drawCallouts(ctx);
    this.drawMotes(ctx);
  }

  // Floating words for a combo: they rise, swell in, and fade.
  drawCallouts(ctx) {
    if (!this.callouts.length) return;
    this.callouts = this.callouts.filter((c) => c.t < 1.6);
    for (const c of this.callouts) {
      const k = Math.min(1, c.t / 0.25);
      const scale = 0.6 + 0.4 * ease.outBack(k);
      const alpha = c.t < 1.1 ? 1 : 1 - (c.t - 1.1) / 0.5;
      const fs = Math.max(22, Math.min(34, this.w * 0.075));
      const x = Math.max(fs * 3, Math.min(this.w - fs * 3, c.x));
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(x, c.y - c.t * 26);
      ctx.scale(scale, scale);
      ctx.font = `italic 700 ${fs}px "Cormorant Garamond", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = fs * 0.22;
      ctx.strokeStyle = 'rgba(58,32,20,.85)';
      ctx.strokeText(c.text, 0, 0);
      const g = ctx.createLinearGradient(0, -fs * 0.5, 0, fs * 0.5);
      g.addColorStop(0, '#fff6dc');
      g.addColorStop(0.55, this.theme.goldLight);
      g.addColorStop(1, c.color);
      ctx.fillStyle = g;
      ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
  }

  // Dust in the window light: slow golden motes that make the shop feel alive.
  drawMotes(ctx) {
    if (this.reducedMotion) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 28; k++) {
      const sx = ((k * 97.3) % 100) / 100;
      const sy = ((k * 53.7) % 100) / 100;
      const sp = 0.012 + (k % 5) * 0.004;
      const x = ((sx + this.time * sp * 0.6 + Math.sin(this.time * 0.4 + k) * 0.02) % 1) * this.w;
      const y = ((sy - this.time * sp + 1) % 1) * this.h;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.time * (0.8 + (k % 3) * 0.4) + k));
      const r = 0.8 + (k % 4) * 0.5;
      ctx.fillStyle = `rgba(255,226,170,${0.35 * tw})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // A few sparkles circle the lifted flacon.
    if (this.selected >= 0 && !this.anim) {
      const s = this.slots[this.selected];
      const cy = s.y - this.lift[this.selected] * this.bw * 0.5 - this.bh * 0.5;
      for (let k = 0; k < 6; k++) {
        const ang = this.time * 1.6 + (k / 6) * Math.PI * 2;
        const x = s.x + Math.cos(ang) * this.bw * 0.75;
        const y = cy + Math.sin(ang) * this.bh * 0.55;
        const tw = 0.5 + 0.5 * Math.sin(this.time * 6 + k * 2);
        ctx.fillStyle = `rgba(255,236,190,${0.8 * tw})`;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.time * 2);
        ctx.beginPath();
        const rr = 2.5 + tw * 2;
        for (let q = 0; q < 8; q++) {
          const rad = q % 2 === 0 ? rr : rr * 0.3;
          const aa = (q / 8) * Math.PI * 2;
          ctx.lineTo(Math.cos(aa) * rad, Math.sin(aa) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // Where the lifted flacon can go: a small gold chevron bobs over each valid mouth.
  drawTargets(ctx) {
    for (let i = 0; i < this.tubes.length; i++) {
      if (i === this.selected || pourAmount(this.tubes, this.selected, i, this.rules, { frosted: this.hidden[this.selected] > 0 }) === 0) continue;
      const s = this.slots[i];
      const bob = Math.sin(this.time * 6 + i) * 3;
      const y = s.y - this.bh - this.bw * 0.5 + bob;
      const cw = this.bw * 0.2;
      ctx.save();
      ctx.fillStyle = this.theme.goldLight;
      ctx.shadowColor = 'rgba(255,210,140,0.9)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(s.x - cw, y - cw * 0.6);
      ctx.lineTo(s.x, y + cw * 0.5);
      ctx.lineTo(s.x + cw, y - cw * 0.6);
      ctx.lineTo(s.x + cw * 0.6, y - cw * 0.9);
      ctx.lineTo(s.x, y - cw * 0.1);
      ctx.lineTo(s.x - cw * 0.6, y - cw * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // First-time guide: a hand taps the flacon to lift, then the one to pour into.
  drawGuide(ctx) {
    const target = this.selected === this.guide.from ? this.guide.to : this.selected >= 0 ? this.selected : this.guide.from;
    const s = this.slots[target];
    if (!s) return;
    const cyc = (this.time * 0.9) % 1;
    const press = cyc < 0.25 ? cyc / 0.25 : cyc < 0.45 ? 1 - (cyc - 0.25) / 0.2 : 0;
    const x = s.x + this.bw * 0.28;
    const y = s.y - this.bh * 0.45 + this.bw * 0.25 * (1 - press);
    const k = Math.max(0.7, this.bw / 60);
    ctx.save();
    // Tap ripple on the flacon.
    if (cyc > 0.2 && cyc < 0.7) {
      const r = (cyc - 0.2) / 0.5;
      ctx.strokeStyle = `rgba(255,236,190,${0.9 * (1 - r)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - this.bh * 0.5, this.bw * (0.3 + r * 0.6), this.bw * (0.3 + r * 0.6), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.translate(x, y);
    ctx.scale(k * (1 - press * 0.08), k * (1 - press * 0.08));
    ctx.rotate(-0.35);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#6b4226';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    // A simple pointing hand: index finger up, folded fingers, palm.
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.lineTo(-5, -26);
    ctx.quadraticCurveTo(0, -32, 5, -26);
    ctx.lineTo(5, -6);
    ctx.quadraticCurveTo(10, -11, 15, -5);
    ctx.quadraticCurveTo(20, -9, 24, -3);
    ctx.quadraticCurveTo(29, -6, 31, 1);
    ctx.lineTo(31, 16);
    ctx.quadraticCurveTo(30, 30, 16, 32);
    ctx.lineTo(2, 32);
    ctx.quadraticCurveTo(-8, 30, -12, 18);
    ctx.lineTo(-17, 6);
    ctx.quadraticCurveTo(-18, 0, -12, 1);
    ctx.lineTo(-5, 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(15, -5);
    ctx.lineTo(15, 6);
    ctx.moveTo(24, -3);
    ctx.lineTo(24, 7);
    ctx.stroke();
    ctx.restore();
  }

  // Celeste's hint: a golden glow under the flacon to lift and an arc to the target.
  drawHint(ctx) {
    const { from, to } = this.hint;
    const a = this.slots[from];
    const b = this.slots[to];
    if (!a || !b) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 6);
    ctx.save();
    const g = ctx.createRadialGradient(a.x, a.y - this.bh * 0.5, 0, a.x, a.y - this.bh * 0.5, this.bw * 1.1);
    g.addColorStop(0, `rgba(255,220,140,${0.35 + pulse * 0.25})`);
    g.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(a.x - this.bw * 1.2, a.y - this.bh * 1.1, this.bw * 2.4, this.bh * 1.3);
    const top = Math.min(a.y, b.y) - this.bh - this.bw * 0.9;
    const x1 = a.x;
    const y1 = a.y - this.bh - this.bw * 0.35;
    const x2 = b.x;
    const y2 = b.y - this.bh - this.bw * 0.35;
    ctx.strokeStyle = 'rgba(255,226,160,0.95)';
    ctx.lineWidth = Math.max(2.5, this.bw * 0.07);
    ctx.setLineDash([this.bw * 0.12, this.bw * 0.1]);
    ctx.lineDashOffset = -this.time * 30;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, top - this.bw * 0.4, x2, y2);
    // A dark edge first: on the bright window the pale arrow alone was lost.
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(52,20,12,0.72)';
    ctx.lineWidth += 4;
    ctx.stroke();
    ctx.restore();
    ctx.stroke();
    ctx.setLineDash([]);
    // Arrow head at the target.
    const ang = Math.atan2(y2 - (top - this.bw * 0.4), x2 - (x1 + x2) / 2);
    const hs = this.bw * 0.3;
    ctx.fillStyle = 'rgba(255,226,160,1)';
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang - 0.5) * hs, y2 - Math.sin(ang - 0.5) * hs);
    ctx.lineTo(x2 - Math.cos(ang + 0.5) * hs, y2 - Math.sin(ang + 0.5) * hs);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(52,20,12,0.72)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 0.5);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'petal') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath();
        ctx.ellipse(-p.size * 0.3, -p.size * 0.1, p.size * 0.4, p.size * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(0, -p.size * 0.7);
        ctx.lineTo(p.size * 0.8, p.size * 0.4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rr = k % 2 === 0 ? p.size * 1.8 : p.size * 0.4;
          const ang = (k / 8) * Math.PI * 2;
          ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawPouring(ctx, a) {
    const P = a.phases;
    const s0 = this.slots[a.from];
    const s1 = this.slots[a.to];
    // A full flacon needs less tilt to reach its mouth than a nearly empty one.
    const tilt = 1.0 + (1 - a.fromLevel / this.capacity) * 0.45;
    const mouthY = s1.y - this.bh - this.bw * 1.1;
    const holdFor = (sd) => s1.x - sd * this.bw * 0.08 - Math.sin(sd * (tilt + 0.2)) * this.bh;
    if (a.side == null) {
      // Pour from the side the flacon comes from, unless the tilted flacon would
      // leave the screen there: then pour from the other side (a pour into the
      // left column cut the flacon off at the screen edge).
      a.side = s1.x >= s0.x ? 1 : -1;
      const room = (sd) => (sd > 0 ? holdFor(sd) - this.bw * 0.7 : this.w - holdFor(sd) - this.bw * 0.7);
      if (room(a.side) < 4 && room(-a.side) > room(a.side)) a.side = -a.side;
    }
    const side = a.side;
    const maxAngle = side * tilt;
    const endAngle = maxAngle + side * 0.2;
    const holdX = holdFor(side);
    const holdY = mouthY + Math.cos(endAngle) * this.bh;
    let x;
    let y;
    let ang;
    let level = a.fromLevel;
    const t = a.t;
    if (t < P.move) {
      const k = ease.inOutCubic(t / P.move);
      x = lerp(s0.x, holdX, k);
      y = lerp(s0.y - this.bw * 0.5, holdY - this.bw * 0.3, k);
      ang = maxAngle * 0.3 * k;
    } else if (t < P.move + P.tilt + P.flow) {
      const kt = ease.outCubic(clamp01((t - P.move) / P.tilt));
      const ft = clamp01((t - P.move - P.tilt) / P.flow);
      x = holdX;
      y = lerp(holdY - this.bw * 0.3, holdY, kt);
      ang = lerp(maxAngle * 0.3, maxAngle, kt) + side * 0.2 * ease.inOutCubic(ft);
      level = a.fromLevel - a.n * ease.inOutCubic(ft);
    } else {
      const k = ease.inOutCubic(clamp01((t - P.move - P.tilt - P.flow) / P.back));
      x = lerp(holdX, s0.x, k);
      y = lerp(holdY, s0.y, k);
      ang = lerp(endAngle, 0, k);
      level = a.fromLevel - a.n;
    }
    // Keep the whole tilted flacon on screen: on boards with few, big flacons a pour
    // into the middle reached past the edge. The stream starts from the mouth
    // wherever it ends up, so it still lands in the target.
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    let lo = Infinity;
    let hi = -Infinity;
    for (const [px, py] of [[-this.bw / 2, 0], [this.bw / 2, 0], [-this.bw / 2, -this.bh], [this.bw / 2, -this.bh]]) {
      const X = px * cs - py * sn;
      lo = Math.min(lo, X);
      hi = Math.max(hi, X);
    }
    x = Math.min(Math.max(x, 3 - lo), this.w - 3 - hi);
    if (a.t >= P.move && a.t < P.move + P.tilt + P.flow) {
      const ft = clamp01((a.t - P.move - P.tilt) / P.flow);
      if (ft > 0 && ft < 1) this.drawStream(ctx, x, y, ang, s1, a, ft);
    }
    this.drawFlacon(ctx, a.from, x, y, ang, {
      layers: a.layers,
      level,
      moving: true,
      cork: false,
      hidden: a.hiddenFrom,
    });
  }

  drawStream(ctx, x, y, ang, s1, a, ft) {
    const mx = x + Math.sin(ang) * this.bh;
    const my = y - Math.cos(ang) * this.bh;
    const fill = (a.toLevel + a.n * ft) / this.capacity;
    const { bt, bodyH, sr } = this.geom(this.bw, this.bh);
    const surfaceY = s1.y - bt - fill * (bodyH - sr * 0.55 - bt);
    const tx = s1.x;
    const hex = this.theme.colors[a.color];
    const thin = ft > 0.85 ? (1 - ft) / 0.15 : ft < 0.08 ? ft / 0.08 : 1;
    const lw = this.bw * 0.15 * thin + 1;
    ctx.save();
    ctx.lineCap = 'round';
    // A round stream: dark edges, the color, then a highlight, with a slight
    // sway, so the pour reads as liquid falling and not a painted line.
    const sway = Math.sin(this.time * 9) * this.bw * 0.03 * thin;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.bezierCurveTo(mx + (tx - mx) * 0.6 + sway, my, tx + sway, my + (surfaceY - my) * 0.3, tx, surfaceY);
    };
    path();
    ctx.strokeStyle = shade(hex, -0.35);
    ctx.lineWidth = lw + 1.6;
    ctx.stroke();
    path();
    ctx.strokeStyle = hex;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.save();
    ctx.translate(-lw * 0.18, 0);
    path();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = lw * 0.25;
    ctx.stroke();
    ctx.restore();
    // Where the stream lands: a ripple ring on the surface and droplets thrown up.
    const ri = this.bw * 0.36;
    for (let k = 0; k < 2; k++) {
      const ph = (this.time * 2.2 + k * 0.5) % 1;
      ctx.globalAlpha = (1 - ph) * 0.55 * thin;
      ctx.strokeStyle = shade(hex, 0.45);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(tx, surfaceY, ri * (0.25 + ph * 0.75), ri * 0.16 * (0.25 + ph * 0.75), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = shade(hex, 0.3, 0.95);
    for (let k = 0; k < 7; k++) {
      const ph = (this.time * 3.4 + k * 0.143) % 1;
      const dir = Math.sin(k * 2.3);
      const dx = dir * this.bw * 0.26 * ph;
      const dy = -Math.sin(ph * Math.PI) * this.bw * (0.16 + (k % 3) * 0.05);
      ctx.globalAlpha = (1 - ph) * thin;
      ctx.beginPath();
      ctx.arc(tx + dx, surfaceY + dy, Math.max(1, this.bw * (0.025 + (k % 2) * 0.012)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function mixHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, k) => Math.round(v + (pb[k] - v) * t).toString(16).padStart(2, '0')).join('');
}
