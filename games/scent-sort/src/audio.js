// Sound for a small, enchanted perfumery. Everything is synthesized here:
// crystal flacons (inharmonic glass partials), liquid (bubbling filtered noise),
// "magic dust" sparkles through a ping-pong echo, harp runs and a soft music box.
// One stone-room reverb ties it together; a limiter keeps every peak under 0 dBFS.
let ctx = null;
let bus = null; // dry effects bus
let verbIn = null;
let echoIn = null;
let musicGain = null;
let sfxGain = null;
let muted = false;
let musicTimer = null;

// D major pentatonic: every random pick sounds sweet together.
const PENTA = [0, 2, 4, 7, 9];
const D4 = 293.66;
const note = (deg, oct = 0) => D4 * Math.pow(2, oct + Math.floor(deg / 5) + PENTA[((deg % 5) + 5) % 5] / 12);

function impulse(c, seconds, decay) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 6;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  limiter.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(limiter);
  sfxGain = ctx.createGain();
  sfxGain.connect(master);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.0001;
  musicGain.connect(master);
  bus = ctx.createGain();
  bus.connect(sfxGain);
  // Reverb: a warm room, a little over two seconds.
  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, 2.4, 2.6);
  const verbTone = ctx.createBiquadFilter();
  verbTone.type = 'lowpass';
  verbTone.frequency.value = 6500;
  const verbOut = ctx.createGain();
  verbOut.gain.value = 0.32;
  verb.connect(verbTone);
  verbTone.connect(verbOut);
  verbOut.connect(sfxGain);
  verbIn = verb;
  // Ping-pong echo for sparkles.
  const l = ctx.createDelay(1);
  const r = ctx.createDelay(1);
  l.delayTime.value = 0.19;
  r.delayTime.value = 0.29;
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  const pl = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  const pr = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
  if (pl.pan) pl.pan.value = -0.7;
  if (pr.pan) pr.pan.value = 0.7;
  echoIn = ctx.createGain();
  echoIn.connect(l);
  l.connect(pl);
  l.connect(r);
  r.connect(pr);
  r.connect(fb);
  fb.connect(l);
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.35;
  pl.connect(echoOut);
  pr.connect(echoOut);
  echoOut.connect(sfxGain);
  echoOut.connect(verb);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  startMusic();
}

export function setMuted(m) {
  muted = m;
  if (!ctx) return;
  const t = ctx.currentTime;
  sfxGain.gain.setTargetAtTime(m ? 0 : 1, t, 0.05);
  musicGain.gain.cancelScheduledValues(t);
  musicGain.gain.setTargetAtTime(m ? 0.0001 : 0.55, t, 0.3);
}
export function isMuted() {
  return muted;
}

function route(node, { verb = 0.5, echo = 0, pan = 0, dest = null } = {}) {
  let n = node;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node.connect(p);
    n = p;
  }
  n.connect(dest || bus);
  if (verb > 0) {
    const g = ctx.createGain();
    g.gain.value = verb;
    n.connect(g);
    g.connect(verbIn);
  }
  if (echo > 0) {
    const g = ctx.createGain();
    g.gain.value = echo;
    n.connect(g);
    g.connect(echoIn);
  }
}

function tone({ freq, type = 'sine', at = 0, dur = 0.3, gain = 0.2, slideTo = null, attack = 0.004, verb = 0.5, echo = 0, pan = 0, dest = null }) {
  const c = ensure();
  if (!c) return;
  // Partials above what the device can play are skipped (high bell partials on
  // the win reached 31 to 47 kHz and logged a warning on every win).
  const top = c.sampleRate / 2 - 200;
  if (freq >= top) return;
  if (slideTo) slideTo = Math.min(slideTo, top);
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.9);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  route(g, { verb, echo, pan, dest });
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ at = 0, dur = 0.3, gain = 0.15, freq = 1200, q = 1, slideTo = null, type = 'bandpass', verb = 0.4, wobble = 0, pan = 0 }) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + at;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  f.Q.value = q;
  if (wobble) {
    // Bubbling: the filter jumps around like air rising through liquid.
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.type = 'square';
    lfo.frequency.value = wobble;
    lg.gain.value = freq * 0.5;
    lfo.connect(lg);
    lg.connect(f.frequency);
    lfo.start(t);
    lfo.stop(t + dur);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  route(g, { verb, pan });
  src.start(t);
}

// A struck crystal flacon: inharmonic partials with long, shimmering tails.
function crystal(freq, at = 0, gain = 0.1, dur = 1.6, opts = {}) {
  [1, 2.756, 5.404, 8.93].forEach((m, k) => {
    tone({ freq: freq * m, at, dur: dur / (1 + k * 0.7), gain: gain / (1 + k * 1.6), attack: 0.002, verb: 0.7, ...opts });
  });
}

// A celesta / music box note: bright sine plus a soft octave, quick decay.
function celesta(freq, at = 0, gain = 0.08, opts = {}) {
  tone({ freq, at, dur: 0.9, gain, attack: 0.003, verb: 0.6, ...opts });
  tone({ freq: freq * 2, at, dur: 0.35, gain: gain * 0.35, attack: 0.002, verb: 0.6, ...opts });
  tone({ freq: freq * 4.02, at, dur: 0.12, gain: gain * 0.15, attack: 0.001, verb: 0.3, ...opts });
}

// A harp pluck: triangle with a fast fall and a little body.
function harp(freq, at = 0, gain = 0.07, opts = {}) {
  tone({ freq, type: 'triangle', at, dur: 1.2, gain, attack: 0.003, verb: 0.7, ...opts });
  tone({ freq: freq * 2, type: 'sine', at, dur: 0.4, gain: gain * 0.4, attack: 0.002, verb: 0.5, ...opts });
}

// Magic dust: a quick scatter of very high pentatonic chimes through the echo.
function sparkle(at = 0, count = 6, gain = 0.03, spread = 0.25, octave = 2) {
  for (let i = 0; i < count; i++) {
    const deg = Math.floor(Math.random() * 7);
    tone({
      freq: note(deg, octave),
      at: at + (i / count) * spread + Math.random() * 0.02,
      dur: 0.35,
      gain: gain * (0.6 + Math.random() * 0.4),
      attack: 0.002,
      verb: 0.6,
      echo: 0.8,
      pan: Math.random() * 1.6 - 0.8,
    });
  }
}

// ---------- effects ----------

// Lifting a flacon: a soft crystal touch with a breath of sparkle.
export function sfxSelect() {
  crystal(note(4, 1), 0, 0.062, 0.9);
  sparkle(0.02, 3, 0.014, 0.12, 2);
}
export function sfxDeselect() {
  crystal(note(2, 1), 0, 0.05, 0.6);
}
// "Not here": a soft, low wooden knock, never an alarm.
export function sfxInvalid() {
  // The 150 Hz body alone could not be heard on a phone speaker, so the knock has two
  // short upper parts.
  tone({ freq: 150, type: 'sine', dur: 0.16, gain: 0.2, slideTo: 110, verb: 0.2 });
  for (const at of [0, 0.085]) tone({ freq: 430, type: 'triangle', at, dur: 0.075, gain: 0.13, slideTo: 330, verb: 0.2 });
}

// The pour: bubbling liquid, glugs that climb as the flacon fills, and a trail of
// dust so every pour feels a little enchanted.
export function sfxPour(layers, fillAfter, capacity, duration) {
  noise({ dur: duration, gain: 0.062, freq: 900, q: 1.4, wobble: 14, verb: 0.35 });
  noise({ dur: duration, gain: 0.025, freq: 3200, q: 0.7, slideTo: 2200, verb: 0.3 });
  const start = fillAfter - layers;
  const glugs = Math.max(2, layers * 2);
  for (let i = 0; i < glugs; i++) {
    const level = (start + ((i + 1) / glugs) * layers) / capacity;
    const at = (duration / glugs) * i + 0.03;
    const f = 240 + level * 380;
    tone({ freq: f, type: 'sine', at, dur: 0.09, gain: 0.12, slideTo: f * 1.7, verb: 0.35 });
  }
  sparkle(duration * 0.25, 4, 0.012, duration * 0.7, 3);
}

// Let the distinct outcome sound lead instead of competing with the music box.
function duckMusic(seconds) {
  if (!ctx || muted || !musicGain) return;
  const t = ctx.currentTime;
  const gain = musicGain.gain;
  gain.cancelScheduledValues(t);
  gain.setTargetAtTime(0.16, t, 0.035);
  gain.setTargetAtTime(0.55, t + seconds, 0.25);
}
// A bottle finished on the board. The stopper slides in and sits down with a small click
// (board.js: it lands after 0.24 s), and only then the glass rings.
export function sfxStopper(doneCount) {
  noise({ dur: 0.2, gain: 0.035, freq: 2600, q: 1.2, slideTo: 1500, verb: 0.2 });
  tone({ freq: 1250, type: 'triangle', at: 0.23, dur: 0.05, gain: 0.09, slideTo: 900, verb: 0.3 });
  sfxCork(doneCount, 0.24);
}
// The crystal rings, a celesta run climbs, and the key rises with each flacon done so
// the level builds to its end.
export function sfxCork(doneCount, at = 0) {
  duckMusic(0.45 + at);
  crystal(note(7 + (doneCount % 5), 1), at, 0.1, 2.0);
  const base = doneCount % 5;
  [0, 1, 2, 3, 5].forEach((d, i) => celesta(note(base + d, 1), at + 0.08 + i * 0.065, 0.06, { pan: -0.4 + i * 0.2 }));
  sparkle(at + 0.35, 8, 0.02, 0.5, 2);
}

// A note settles into the recipe flacon: one bell, higher for each tier.
export function sfxNote(n) {
  crystal(note(n * 2, 1), 0.05, 0.07, 1.8);
  celesta(note(n * 2 + 4, 2), 0.12, 0.035);
}

// The recipe is complete: a slow rising chord over a warm low note, then sparkle.
export function sfxRecipe() {
  harp(note(0, -1), 0, 0.08);
  [0, 4, 7, 11, 14].forEach((d, i) => crystal(note(d, 1), 0.1 + i * 0.09, 0.06, 2.6));
  sparkle(0.6, 14, 0.03, 0.9, 3);
}

// Back-to-back finished flacons: a bright arpeggio that climbs higher each time.
export function sfxCombo(streak) {
  const top = Math.min(streak, 4);
  [0, 2, 4, 7].forEach((d, i) => crystal(note(d + top * 2, 2), 0.18 + i * 0.05, 0.05, 1.4));
  sparkle(0.3, 6 + top * 2, 0.025, 0.6, 3);
}

// A frosted layer clears: an icy wipe and a glassy shimmer.
export function sfxReveal() {
  noise({ dur: 0.45, gain: 0.06, freq: 4000, q: 0.6, slideTo: 11000, type: 'highpass', verb: 0.6 });
  [0, 2, 4].forEach((d, i) => celesta(note(d + 5, 1), 0.08 + i * 0.05, 0.035));
}

// A wax seal breaks: a dry crack, a breath of air, then an unlocking chime.
export function sfxSealBreak() {
  noise({ dur: 0.07, gain: 0.22, freq: 2200, q: 2.5, verb: 0.3 });
  noise({ at: 0.04, dur: 0.1, gain: 0.12, freq: 1100, q: 2, verb: 0.3 });
  noise({ at: 0.06, dur: 0.6, gain: 0.05, freq: 600, q: 0.5, slideTo: 3000, verb: 0.7 });
  [0, 2, 4, 5, 7].forEach((d, i) => harp(note(d, 0), 0.12 + i * 0.06, 0.06));
  sparkle(0.45, 6, 0.02, 0.4, 2);
}

// Level complete: a harp glissando up two octaves, a bell chord and a shimmer.
export function sfxWin() {
  duckMusic(1.35);
  for (let i = 0; i < 11; i++) harp(note(i, 0), i * 0.045, 0.055, { pan: -0.6 + i * 0.12 });
  [0, 2, 4, 7].forEach((d, i) => crystal(note(d, 1), 0.55 + i * 0.03, 0.05, 2.4));
  sparkle(0.6, 14, 0.022, 1.2, 2);
  noise({ at: 0.5, dur: 1.8, gain: 0.03, freq: 9000, q: 0.5, type: 'highpass', verb: 1 });
}

// A spare is a physical new glass bottle settling onto the shelf, not a selection tap.
export function sfxSpare() {
  duckMusic(0.55);
  tone({ freq: 210, slideTo: 145, dur: 0.13, gain: 0.12, verb: 0.22 });
  crystal(note(2, 1), 0.04, 0.07, 0.85);
  crystal(note(5, 1), 0.13, 0.062, 1.0);
  celesta(note(7, 1), 0.22, 0.065);
  sparkle(0.13, 5, 0.024, 0.25, 2);
}
// A gentle but distinct descending fail motif; never confused with a wrong tap.
export function sfxFail() {
  duckMusic(0.65);
  tone({freq: 196, slideTo: 110, type: 'sine', dur: 0.33, gain: 0.12, verb: 0.35});
  [0,-2,-4].forEach((d,i) => celesta(note(d,0),0.04+i*0.13,0.075));
  noise({at:0.13,dur:0.25,gain:0.035,freq:1400,slideTo:450,verb:0.4});
}
export function sfxUndo() {
  [4, 2, 0].forEach((d, i) => celesta(note(d, 1), i * 0.05, 0.04));
}
export function sfxTap() {
  crystal(note(4, 1), 0, 0.055, 0.5);
}
export function sfxCardIn() {
  noise({ dur: 0.35, gain: 0.055, freq: 3000, q: 0.5, slideTo: 900, verb: 0.6 });
  sparkle(0.05, 4, 0.012, 0.25, 3);
}

// ---------- music ----------
// A quiet music box over a warm pad: D, Bm, G, A, one chord every four seconds,
// with a sparse pentatonic melody. It starts on the first touch.
const CHORDS = [
  [0, 4, 7, 12],
  [-3, 0, 4, 9],
  [-7, -3, 0, 5],
  [-5, -1, 2, 7],
];
function pad(semis, at, dur) {
  semis.forEach((s, k) => {
    const f = D4 * Math.pow(2, (s - 12) / 12);
    [-6, 6].forEach((det) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      o.type = k === 0 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = det;
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.022, at + 1.2);
      g.gain.setValueAtTime(0.022, at + dur - 1.2);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.4);
      o.connect(lp);
      lp.connect(g);
      g.connect(musicGain);
      const vg = ctx.createGain();
      vg.gain.value = 0.5;
      g.connect(vg);
      vg.connect(verbIn);
      o.start(at);
      o.stop(at + dur + 0.5);
    });
  });
}
function startMusic() {
  if (musicTimer || !ctx) return;
  musicGain.gain.setTargetAtTime(muted ? 0.0001 : 0.55, ctx.currentTime, 1.5);
  let bar = 0;
  let next = ctx.currentTime + 0.2;
  const schedule = () => {
    while (next < ctx.currentTime + 2) {
      const chord = CHORDS[bar % CHORDS.length];
      pad(chord, next, 4);
      // Music box: 3 to 5 notes per bar from the chord's pentatonic neighbors.
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const deg = Math.floor(Math.random() * 8);
        const at = next + 0.25 + i * (3.4 / count) + Math.random() * 0.1;
        tone({ freq: note(deg, 1), at: at - ctx.currentTime, dur: 1.1, gain: 0.03, attack: 0.003, verb: 0.8, echo: 0.3, dest: musicGain });
      }
      next += 4;
      bar++;
    }
  };
  schedule();
  musicTimer = setInterval(schedule, 500);
}

// A notebook page turns: paper rustle and one soft chime.
// The Perfume Atelier: a drop of each note into the glass (base, heart, top rise in
// pitch), and the finished flacon being named.
export function sfxNoteDrop(k) {
  tone({ freq: note([0, 2, 4][k] ?? 0, 0) * 2.2, slideTo: note([0, 2, 4][k] ?? 0, 0), dur: 0.16, gain: 0.07, verb: 0.5 });
  noise({ at: 0.05, dur: 0.22, gain: 0.03, freq: 900 + k * 420, q: 3, wobble: 14 });
  celesta(note([0, 2, 4][k] ?? 0, 1), 0.07, 0.06);
}
export function sfxFlaconDone() {
  crystal(note(4, 1), 0, 0.06, 1.8);
  [0, 2, 4, 5].forEach((d, i) => harp(note(d, 1), 0.1 + i * 0.09, 0.055));
  sparkle(0.45, 7, 0.022, 0.5);
}
export function sfxPage() {
  noise({ dur: 0.28, gain: 0.07, freq: 2500, q: 0.6, slideTo: 1200, verb: 0.4 });
  noise({ at: 0.12, dur: 0.18, gain: 0.05, freq: 3500, q: 0.8, slideTo: 1800, verb: 0.4 });
  celesta(note(7, 1), 0.2, 0.04);
}

// Each character has a two-note motif when they start to speak.
const VOICES = { elodie: [4, 7], marin: [0, 2], fia: [2, 5], vito: [5, 4], ambrose: [-1, 2] };
export function sfxVoice(who) {
  const v = VOICES[who] || [0, 4];
  celesta(note(v[0], 1), 0, 0.035);
  celesta(note(v[1], 1), 0.09, 0.03);
}

// Phones: pause all sound when the game goes to the background, resume on return.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}

// Petal Drop: a soft wooden tick on each lavender sprig, pitched by row so a petal
// sounds like it is falling down a scale, and a jar chime that grows with its value.
let lastPeg = 0;
export function sfxPeg(row) {
  const c = ctx;
  if (!c || muted) return;
  if (c.currentTime - lastPeg < 0.035) return;
  lastPeg = c.currentTime;
  tone({ freq: 1400 - row * 90, type: 'sine', dur: 0.05, gain: 0.035, verb: 0.25 });
}
export function sfxJar(mult) {
  if (mult >= 6) {
    [0, 2, 4, 7, 9].forEach((d, i) => celesta(note(d + 2, 1), i * 0.05, 0.06));
    crystal(note(9, 1), 0.25, 0.08, 2);
    sparkle(0.2, 8, 0.02, 0.5, 2);
  } else if (mult >= 3) {
    [0, 2, 4].forEach((d, i) => celesta(note(d + 2, 1), i * 0.05, 0.05));
  } else {
    crystal(note(mult === 2 ? 3 : 1, 1), 0, 0.05, 0.8);
  }
}
