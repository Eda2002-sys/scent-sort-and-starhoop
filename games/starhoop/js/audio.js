/* Starhoop sound: every sound is synthesised with Web Audio, no files. */
(function (root) {
  'use strict';
  let ctx = null, master = null, comp = null, enabled = true;
  let stretchOsc = null, stretchGain = null, lastTick = -1;
  // a bright pentatonic scale for hoop chimes
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    // 'interactive' asks for the smallest output buffer the device allows (tap to sound)
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = enabled ? 0.55 : 0.0001;
    master.connect(comp); comp.connect(ctx.destination);
    buildMusic();
  }

  /* ---------- music: a slow generative pad in the level's key, synthesised like the rest.
     Four chords of 4 s each (I, vi, IV, V shapes), soft pentatonic notes on top at random,
     a low-pass and an echo so it sits behind the effects. It dips while a comet flies. */
  let mbus = null, mduck = null, musicOn = true, mtimer = 0, mnext = 0, mstep = 0;
  const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, 0, 2, 7]];
  const MUSIC_VOL = 0.32, BEAT = 1.7;
  function buildMusic() {
    mbus = ctx.createGain(); mbus.gain.value = 0.0001;
    mduck = ctx.createGain(); mduck.gain.value = 1;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1250; lp.Q.value = 0.4;
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.62;
    const fb = ctx.createGain(); fb.gain.value = 0.24;
    mbus.connect(lp); lp.connect(mduck); mduck.connect(comp);
    lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(mduck);
  }
  function mnote(freq, at, dur, vol, type) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq; o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + Math.min(2.2, dur * 0.35));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(mbus); o.start(at); o.stop(at + dur + 0.05);
  }
  // look ahead 1.2 s and schedule on the audio clock, so a busy frame never makes it stutter
  function mtick() {
    if (!ctx || !mbus) return;
    if (amb) return ambTick();
    const now = ctx.currentTime;
    if (mnext < now) mnext = now + 0.1;
    while (mnext < now + 1.2) {
      const bar = Math.floor(mstep / 4) % CHORDS.length, beat = mstep % 4;
      const root = 220 * Math.pow(2, key / 12);
      if (beat === 0) {
        CHORDS[bar].forEach((iv, i) => mnote(root * Math.pow(2, iv / 12), mnext, BEAT * 5.0, 0.055 - i * 0.008, 'sine'));
        mnote(root / 2 * Math.pow(2, CHORDS[bar][0] / 12), mnext, BEAT * 4, 0.05, 'sine');
      }
      if (beat === 1 || (beat === 3 && bar % 2 === 0)) {
        const sc = CHORDS[bar][(mstep + bar) % 4] + 12;
        mnote(root * Math.pow(2, sc / 12), mnext + BEAT / 3, 3.6, 0.022, 'sine');
      }
      mnext += BEAT; mstep++;
    }
  }
  /* The Living Sky plays itself: every element in the player's sky owns one tone, and the element
     shines when its tone sounds. A few elements make a quiet sky, many make a fuller one. */
  let amb = null;
  const VOICE = { c: [-12, 6.5, 0.05], a: [0, 5, 0.034], f: [12, 3.4, 0.022], o: [-5, 6, 0.04], s: [7, 2.8, 0.024] }, AIR = [0, 2, 4, 7, 9];
  function ambTick() {
    const now = ctx.currentTime; if (mnext < now) mnext = now + 0.1;
    while (mnext < now + 1.2) {
      if (mstep % 6 === 0) { mnote(110, mnext, 13, 0.045, 'sine'); mnote(mstep % 12 ? 164.81 : 146.83, mnext + 1, 11, 0.026, 'sine'); }
      if (amb.notes.length) {
        const n = amb.notes[Math.floor(Math.random() * amb.notes.length)], v = VOICE[n.kind] || VOICE.s, f = 220 * Math.pow(2, (v[0] + AIR[n.at % 5] + (n.at % 10 > 4 ? 12 : 0)) / 12);
        mnote(f, mnext, v[1], v[2], 'sine'); if (n.kind === 'f') mnote(f * 2.01, mnext, v[1] * 0.5, v[2] * 0.35, 'sine');
        const cb = amb.sound; setTimeout(() => cb(n.id), Math.max(0, (mnext - now) * 1000 + 250));
      }
      mnext += 1.5 + Math.random() * 1.7 - Math.min(0.8, amb.notes.length * 0.05); mstep++;
    }
  }
  function musicLevel() {
    if (!ctx || !mbus) return;
    const want = enabled && musicOn && !document.hidden;
    mbus.gain.setTargetAtTime(want ? MUSIC_VOL : 0.0001, ctx.currentTime, want ? 1.2 : 0.15);
    if (want && !mtimer) { mtick(); mtimer = setInterval(mtick, 400); }
    if (!want && mtimer) { setTimeout(() => { if (!(enabled && musicOn && !document.hidden)) { clearInterval(mtimer); mtimer = 0; } }, 600); }
  }
  // a phone that locks or switches app: sound stops at once and comes back on return
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { musicLevel(); setTimeout(() => { if (document.hidden && ctx.state === 'running') ctx.suspend(); }, 200); }
    else { ctx.resume(); musicLevel(); }
  });

  function hz(semi, base) { return (base || 523.25) * Math.pow(2, semi / 12); }
  // the hoop chimes change key each level (C, D, F, G, A), so a long session is not one phrase on repeat
  const KEYS = [0, 2, 5, 7, 9];
  let key = 0, pan = 0;
  const last = {};
  // the same sound twice inside 45 ms is one sound
  function gate(name) { const now = ctx ? ctx.currentTime : 0; if (last[name] && now - last[name] < 0.045) return false; last[name] = now; return true; }

  function tone(freq, opts) {
    if (!ctx || !enabled) return;
    const o = Object.assign({ type: 'sine', at: 0, a: 0.005, d: 0.25, vol: 0.3, slide: 0, detune: 0 }, opts);
    const t = ctx.currentTime + o.at;
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    // a little life in every note: a few cents of detune and a touch of volume, so repeats never sound stamped
    o.detune += (Math.random() - 0.5) * 14; o.vol *= 0.9 + Math.random() * 0.2;
    osc.type = o.type; osc.frequency.setValueAtTime(freq, t); osc.detune.value = o.detune;
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + o.a + o.d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + o.a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.a + o.d);
    osc.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); }
    else g.connect(master);
    osc.start(t); osc.stop(t + o.a + o.d + 0.05);
  }

  let noiseBuf = null;
  function noise(opts) {
    if (!ctx || !enabled) return;
    const o = Object.assign({ at: 0, d: 0.3, vol: 0.3, f0: 2000, f1: 400, q: 1, type: 'bandpass' }, opts);
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + o.at;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.type; f.Q.value = o.q;
    f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(o.f1, t + o.d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + o.d + 0.05);
  }

  const S = {
    init,
    setEnabled(v) { enabled = v; if (master && ctx) master.gain.setTargetAtTime(v ? 0.55 : 0.0001,ctx.currentTime,0.05); if (!v) S.stretchEnd(); musicLevel(); },
    setMusic(v) { musicOn = v; musicLevel(); },
    startMusic() { musicLevel(); },
    // notes: [{ id, kind, at }] or null for the ordinary music; sound(id) is called as each tone starts
    ambient(notes, sound) { amb = notes ? { notes, sound } : null; mnext = 0; mstep = 0; },
    ambientOn() { return !!amb; },
    // review aid: is the music running, how many beats are scheduled, the output latency
    musicState() { return { running: !!mtimer, beats: mstep, ctx: ctx ? ctx.state : 'none', baseLatencyMs: ctx && ctx.baseLatency != null ? +(ctx.baseLatency * 1000).toFixed(1) : null }; },
    // while a comet flies the music steps back so the hoop chimes lead
    duck(on) { if (mduck && ctx) mduck.gain.setTargetAtTime(on ? 0.75 : 1, ctx.currentTime, on ? 0.3 : 1.2); },
    setKey(levelId) { key = KEYS[Math.min(KEYS.length-1,Math.floor(Math.max(0,(levelId||1)-1)/10))]; },
    // where on the board the next sounds happen, x in world units (0 to 360)
    at(x) { pan = x == null ? 0 : Math.max(-0.6, Math.min(0.6, (x / 360) * 1.2 - 0.6)); return S; },
    tap() { if (!gate('tap')) return; tone(523.25, { type: 'sine', a: 0.025, d: 0.18, vol: 0.06 }); },
    soft() { tone(660, { type: 'sine', d: 0.08, vol: 0.1 }); },
    // the slingshot: a soft tone that rises with the pull, plus ticks
    stretch(power) {
      if (!ctx || !enabled) return;
      if (!stretchOsc) {
        stretchOsc = ctx.createOscillator(); stretchGain = ctx.createGain();
        stretchOsc.type = 'sine'; stretchGain.gain.value = 0.0001;
        stretchOsc.connect(stretchGain); stretchGain.connect(master); stretchOsc.start();
      }
      const t = ctx.currentTime;
      stretchOsc.frequency.setTargetAtTime(130 + power * 130, t, 0.03);
      stretchGain.gain.setTargetAtTime(0.012 + power * 0.015, t, 0.05);
      const tick = Math.floor(power * 10);
      if (tick !== lastTick) { lastTick = tick; tone(hz(SCALE[tick % SCALE.length],220), { type: 'sine', a: 0.02, d: 0.14, vol: 0.018 }); }
    },
    stretchEnd() {
      if (stretchGain && ctx) stretchGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      lastTick = -1;
    },
    launch(power) {
      S.stretchEnd();
      noise({ d: 0.7, vol: 0.075 + power * 0.035, f0: 400, f1: 1100, q: 0.8 });
      tone(196, { type: 'sine', a: 0.035, d: 0.6, vol: 0.09, slide: 1.5 });
    },
    hoop(n) {
      const s = SCALE[Math.min(SCALE.length - 1, n * 2)] + key;
      tone(hz(s,392), { type: 'sine', a: 0.035, d: 1.5, vol: 0.15 });
      tone(hz(s + 12,392), { type: 'sine', a: 0.05, d: 1.1, vol: 0.035, at: 0.08 });
      tone(hz(s + 7,392), { type: 'sine', a: 0.06, d: 0.8, vol: 0.025, at: 0.14 });
    },
    clank(speed) { if (!gate('clank')) return; tone(392, { type: 'sine', a: 0.02, d: 0.18, vol: 0.05 }); tone(523.25, { type: 'sine', a: 0.02, d: 0.3, vol: 0.025 }); },
    bump(speed) { if (!gate('bump')) return; tone(196, { type: 'sine', a: 0.035, d: 0.45, vol: 0.08, slide: 1.5 }); tone(392, { type: 'sine', a: 0.04, d: 0.28, vol: 0.035 }); },
    warp() { tone(220, { type: 'sine', a: 0.08, d: 0.8, vol: 0.07, slide: 2 }); tone(440, { type: 'sine', a: 0.08, d: 0.8, vol: 0.045, slide: 0.5, at: 0.12 }); },
    dust(n) { if (!gate('dust')) return; tone(hz(SCALE[n % 5]+12,392), { type: 'sine', a: 0.02, d: 0.4, vol: 0.04 }); },
    locked() { tone(220, { type: 'triangle', d: 0.18, vol: 0.12 }); tone(196, { type: 'triangle', d: 0.25, vol: 0.1, at: 0.09 }); },
    wrong() { tone(330, { type: 'sine', a: 0.03, d: 0.24, vol: 0.045 }); tone(262, { type: 'sine', a: 0.03, d: 0.32, vol: 0.035, at: 0.12 }); },
    crash() { noise({ d: 0.5, vol: 0.09, f0: 700, f1: 150, q: 0.7, type: 'lowpass' }); tone(196, { type: 'sine', a: 0.04, d: 0.6, vol: 0.07, slide: 0.65 }); },
    near() { noise({ d: 0.55, vol: 0.025, f0: 450, f1: 1050, q: 1.1, type: 'bandpass' }); tone(hz(7,392), { type: 'sine', a: 0.04, d: 0.55, vol: 0.045 }); },
    // two low, soft notes: a heads-up, not an alarm
    lastOne() { tone(hz(-5), { type: 'sine', d: 0.22, vol: 0.12, at: 0.25 }); tone(hz(-5), { type: 'sine', d: 0.3, vol: 0.1, at: 0.42 }); },
    miss() { tone(392, { type: 'sine', d: 0.3, vol: 0.1, slide: 0.6 }); },
    // the beacon resolves the climb: it picks up from the last hoop's note, walks up the same
    // scale and lands on the home note above it, with the home chord underneath. A perfect shot
    // (every hoop through its centre) adds a high shimmer on top.
    win(hoops, perfect) {
      const n = Math.max(0, (hoops || 0) - 1);
      const last = SCALE[Math.min(SCALE.length - 1, n * 2)];
      const home = Math.ceil((last + 1) / 12) * 12;              // next home note above the last hoop
      const walk = SCALE.filter((v) => v > last && v < home).slice(-2);
      [...walk, home].forEach((st, i) => tone(hz(st + key,392), { type: 'sine', a: 0.045, d: 0.85, vol: 0.075, at: i * 0.12 }));
      const at = (walk.length + 1) * 0.075;
      [home - 12, home - 8, home - 5].forEach((st) => tone(hz(st + key), { type: 'sine', d: 1.3, vol: 0.06, at }));
      tone(hz(home + key), { type: 'sine', d: 1.4, vol: 0.12, at });
      if (perfect) [home + 7, home + 12, home + 19].forEach((st, i) => tone(hz(st + key), { type: 'sine', d: 0.9, vol: 0.05, at: at + 0.12 + i * 0.06 }));
      noise({ d: 1.0, vol: 0.025, f0: 1500, f1: 650, q: 0.5, at: 0.05 });
    },
    star(i) { tone(hz(SCALE[i*2]+key,392), { type: 'sine', a: 0.04, d: 0.85, vol: 0.085 }); tone(hz(SCALE[i*2]+key+12,392), { type: 'sine', a: 0.05, d: 0.6, vol: 0.025 }); },
    fail() { [7, 4, 0].forEach((s, i) => tone(hz(s, 262), { type: 'sine', a: 0.05, d: 0.8, vol: 0.055, at: i * 0.2 })); },
    pad(mult) { const n = mult >= 10 ? 6 : mult + 1; for (let i = 0; i < n; i++) tone(hz(SCALE[i]+key,392), { type: 'sine', a: 0.04, d: 0.85, vol: 0.075, at: i * 0.12 }); },
    unlock() { [0, 7, 12, 19, 24].forEach((s, i) => tone(hz(s, 392), { type: 'sine', d: 0.9, vol: 0.12, at: i * 0.1 })); }
  };
  root.SH = root.SH || {}; root.SH.Audio = S;
})(typeof self !== 'undefined' ? self : this);
