/* Level drafts. Each level: a layout, the intended shot (a = angle in degrees,
   -90 is straight up; p = power 0 to 1), then hoops, dust and the beacon placed
   on that flight at times t (seconds). tools/design.js bakes and measures them.
   hard: 'hard' or 'super'. tip: the one line shown the first time. */
'use strict';
const P = (x, y, r, m, look) => ({ x, y, r, m, look });
const R = (x, y, r) => ({ x, y, r });
const REP = (x, y, r, m) => ({ x, y, r, m: -m, kind: 'repel' });
const HOLE = (x, y, m) => ({ x, y, r: 9, m, kind: 'hole' });
const B = (x, y, r) => ({ x, y, r });
const BAR = (x, y, a, len) => ({ x, y, a, len: len || 90 });
const WORM = (ax, ay, bx, by, r) => ({ ax, ay, bx, by, r: r || 20 });
const NEB = (x, y, r, k) => ({ x, y, r, k: k || 1.6 });
const h = (t, w, extra) => Object.assign({ t, w }, extra);
const d = (t, dx, dy) => ({ t, dx, dy });

module.exports = [
  // ---- Constellation 1: the Kite (levels 1 to 10): the flick, gravity, curves
  { id: 1, name: 'First Light', bend: 0, tip: 'Pull down, let go. Thread the hoop to the beacon.',
    shot: { a: -90, p: 0.5 }, hoops: [h(0.5, 120)], portal: { t: 1.25, r: 38 }, dust: [d(0.3), d(0.75), d(0.95)] },
  { id: 2, name: 'The Pull', tip: 'Planets pull your comet off the dotted line.',
    planets: [P(255, 330, 26, 2.2, 1)], shot: { a: -98, p: 0.5 },
    hoops: [h(0.62, 110)], portal: { t: 1.35, r: 36 }, dust: [d(0.4), d(0.9), d(1.1)] },
  { id: 3, name: 'Two Rings', tip: 'Light every hoop to open the beacon.',
    planets: [P(95, 250, 22, 1.6, 2)], shot: { a: -84, p: 0.55 },
    hoops: [h(0.38, 110), h(0.85, 110)], portal: { t: 1.35, r: 34 }, dust: [d(0.6), d(1.05)] },
  { id: 4, name: 'Swing By', planets: [P(185, 300, 30, 3.2, 3)], shot: { a: -74, p: 0.45 },
    hoops: [h(0.55, 100), h(1.05, 100)], portal: { t: 1.6, r: 32 }, dust: [d(0.8), d(1.3)] },
  { id: 5, name: 'Twin Moons', planets: [P(80, 330, 20, 1.6, 4), P(285, 250, 20, 1.6, 5)], shot: { a: -93, p: 0.62 },
    hoops: [h(0.3, 100), h(0.75, 100)], portal: { t: 1.2, r: 32 }, dust: [d(0.52), d(0.95)] },
  { id: 6, name: 'The Push', tip: 'Blue planets push your comet away. Pull harder to fly past them.', bend: 35,
    planets: [REP(245, 320, 24, 2.4)], shot: { a: -95, p: 0.5 },
    hoops: [h(0.5, 100), h(1.05, 100)], portal: { t: 1.5, r: 32 }, dust: [d(0.8), d(1.3)] },
  { id: 7, name: 'Push and Pull', planets: [P(90, 300, 26, 2.6, 6), REP(275, 230, 22, 2.2)], shot: { a: -72, p: 0.55 },
    hoops: [h(0.42, 96), h(0.92, 96)], portal: { t: 1.45, r: 32 }, dust: [d(0.66), d(1.2)] },
  { id: 8, name: 'Stones', tip: 'Rocks break comets. Fly around them.',
    rocks: [R(150, 430, 14), R(235, 410, 16), R(205, 250, 18), R(120, 200, 12)], planets: [P(70, 180, 22, 2.2, 7)], shot: { a: -84, p: 0.66 },
    hoops: [h(0.33, 92), h(0.78, 92)], portal: { t: 1.3, r: 30 }, dust: [d(0.55), d(1.05)] },
  { id: 9, name: 'Half Orbit', planets: [P(180, 320, 40, 5.2, 8)], shot: { a: -58, p: 0.42 },
    hoops: [h(0.6, 92), h(1.2, 92)], portal: { t: 1.85, r: 30 }, dust: [d(0.9), d(1.5)] },
  { id: 10, name: 'Hairpin', hard: 'hard',
    planets: [P(262, 205, 26, 4.4, 9), P(100, 390, 24, 2.8, 10)], rocks: [R(180, 120, 14)], shot: { a: -104, p: 0.66 },
    hoops: [h(0.4, 72), h(0.9, 72), h(1.3, 72)], portal: { t: 1.7, r: 26 }, dust: [d(0.65), d(1.15), d(1.7)] },

  // ---- Constellation 2: the Whale (11 to 20): one-way hoops, wormholes
  { id: 11, name: 'Easy Breeze', planets: [P(70, 380, 22, 1.8, 11), P(290, 260, 22, 1.8, 12)], shot: { a: -88, p: 0.6 },
    hoops: [h(0.4, 100), h(0.9, 100)], portal: { t: 1.4, r: 32 }, dust: [d(0.65), d(1.15)] },
  { id: 12, name: 'One Way', tip: 'Arrow hoops light only when crossed the way they point.',
    // Round 6: the old layout's arrow rule fired on 0.17% of all aims, so the rule was
    // never seen. Now the arrow hoop stands upright to the right of the launcher and
    // points left: the straight shot at it crosses the wrong way (6.4% of aims fire it);
    // the winning shot goes up the right, is pulled back by the planet and crosses leftward.
    fixed: true, bend: 0,
    planets: [P(205, 280, 24, 10, 13)], shot: { a: -70, p: 0.55 },
    hoops: [h(0.70, 110, { dir: true, tilt: 118.92 })], portal: { t: 1.10, r: 32 }, dust: [d(0.35), d(0.9)] },
  { id: 13, name: 'Return Trip', guide: 4, planets: [P(250, 180, 28, 4.4, 14)], rocks: [R(110, 330, 16)], shot: { a: -80, p: 0.56 },
    hoops: [h(0.45, 90), h(1.15, 90, { dir: true })], portal: { t: 1.7, r: 30 }, dust: [d(0.9), d(1.6)] },
  { id: 14, name: 'Figure Eight', guide: 2, bend: 60, fixed: true, planets: [P(110, 400, 24, 3, 15), REP(250, 250, 22, 2.4)], shot: { a: -82, p: 0.55 },
    hoops: [h(0.4, 90), h(0.85, 90, { dir: true })], portal: { t: 1.28, r: 28 }, dust: [d(0.62), d(1.05)] },
  { id: 15, name: 'The Loop', guide: 4, hard: 'hard', planets: [P(180, 290, 34, 5.6, 16)], rocks: [R(60, 160, 14), R(300, 160, 14)], shot: { a: -66, p: 0.47 },
    hoops: [h(0.45, 72), h(1.0, 72, { dir: true }), h(1.55, 72, { dir: true })], portal: { t: 2.15, r: 26 }, dust: [d(0.75), d(1.3), d(1.85)] },
  { id: 16, name: 'Wormhole', tip: 'Fly into a wormhole, come out of its twin, same speed.',
    worms: [WORM(180, 400, 95, 230, 28)], shot: { a: -90, p: 0.55 },
    hoops: [h(0.65, 96)], portal: { t: 1.15, r: 32 }, dust: [d(0.25), d(0.9)] },
  { id: 17, name: 'Shortcut', guide: 4, worms: [WORM(290, 420, 70, 300, 22)], planets: [P(200, 190, 26, 3.2, 17)], rocks: [R(180, 330, 18), R(120, 360, 14)], shot: { a: -60, p: 0.5 },
    hoops: [h(0.8, 92), h(1.35, 92)], portal: { t: 1.9, r: 30 }, dust: [d(0.25), d(1.05)] },
  { id: 18, name: 'Behind the Wall', guide: 4, rocks: [R(60, 300, 16), R(100, 300, 16), R(140, 300, 16), R(180, 300, 16), R(220, 300, 16), R(260, 300, 16), R(300, 300, 16)],
    worms: [WORM(250, 450, 110, 200, 22)], planets: [P(260, 150, 24, 2.8, 18)], shot: { a: -70, p: 0.45 },
    hoops: [h(0.75, 92), h(1.2, 92, { dir: true })], portal: { t: 1.6, r: 30 }, dust: [d(0.3), d(1.15)] },
  // round 13 (D66): a softer planned pull and an earlier first hoop, so its wins form a patch people can find;
  // the flight still bends round both planets (without them the win share falls from 2.3% to 0.3%)
  { id: 19, name: 'Drift', guide: 2, planets: [P(110, 250, 26, 3.0, 19), P(260, 420, 22, 2.0, 20)], shot: { a: -80.2, p: 0.44 },
    hoops: [h(0.28, 96), h(0.86, 96), h(1.38, 96)], portal: { t: 1.9, r: 30 }, dust: [d(0.57), d(1.09)] },
  { id: 20, name: 'Long Way Round', guide: 4, hard: 'hard', worms: [WORM(80, 470, 280, 200, 20)], planets: [P(180, 330, 30, 4.2, 21)], rocks: [R(180, 180, 16)], shot: { a: -128, p: 0.42 },
    hoops: [h(0.5, 72, { dir: true }), h(1.05, 72), h(1.6, 72, { dir: true })], portal: { t: 2.2, r: 26 }, dust: [d(0.3), d(0.8), d(1.35)] },

  // ---- Constellation 3: the Fox (21 to 30): rock belts, bumpers, order
  { id: 21, name: 'Asteroid Belt', guide: 4, rocks: [R(40, 330, 14), R(85, 340, 15), R(130, 325, 13), R(235, 335, 15), R(280, 320, 13), R(325, 335, 15)], planets: [P(300, 190, 22, 2.2, 22)],
    shot: { a: -88, p: 0.6 }, hoops: [h(0.45, 90), h(1.0, 90)], portal: { t: 1.45, r: 30 }, dust: [d(0.7), d(1.2)] },
  { id: 22, name: 'Bank Shot', tip: 'Bars bounce your comet like a mirror. Use them to turn corners.', bend: 90,
    bumpers: [BAR(48, 300, 75, 110)], rocks: [R(200, 260, 18), R(240, 260, 18), R(160, 260, 18)], shot: { a: -112, p: 0.6 },
    hoops: [h(1.05, 100)], portal: { t: 1.5, r: 32 }, dust: [d(0.4), d(1.25)] },
  { id: 23, name: 'Zigzag', guide: 2, bend: 160, bumpers: [BAR(42, 420, 85, 110), BAR(318, 250, 95, 110)], shot: { a: -122, p: 0.6 },
    hoops: [h(0.65, 94), h(1.25, 94)], portal: { t: 1.8, r: 30 }, dust: [d(0.4), d(0.95)] },
  { id: 24, name: 'Pinball', guide: 1.25, bend: 100, bumpers: [BAR(318, 330, 100, 110)], planets: [P(110, 180, 24, 2.6, 23)], shot: { a: -66, p: 0.6 },
    hoops: [h(0.5, 90), h(1.1, 90, { dir: true })], portal: { t: 1.6, r: 30 }, dust: [d(0.3), d(0.85)] },
  { id: 25, name: 'Ricochet', guide: 0.8, hard: 'hard', bend: 170, bumpers: [BAR(318, 400, 98, 110), BAR(42, 250, 82, 110)], rocks: [R(180, 330, 16)], planets: [P(250, 140, 20, 2.0, 24)], shot: { a: -62, p: 0.66 },
    hoops: [h(0.5, 74), h(1.0, 74), h(1.45, 74)], portal: { t: 1.85, r: 26 }, dust: [d(0.3), d(0.8), d(1.25)] },
  { id: 26, name: 'Quiet Orbit', guide: 4, planets: [P(180, 300, 32, 4.2, 25)], shot: { a: -60, p: 0.5 },
    hoops: [h(0.5, 96), h(1.1, 96)], portal: { t: 1.7, r: 32 }, dust: [d(0.8), d(1.4)] },
  { id: 27, name: 'In Order', tip: 'Numbered hoops light in order: 1, then 2.',
    // Round 6: the old layout's order rule fired on 0% of aims. Now hoop 2 is below
    // hoop 1 on the way up, so a plain upward shot meets 2 first ("out of order" on 18%
    // of aims, and in every winning flight); the bar sends the comet back down through 2.
    fixed: true, bend: 0,
    bumpers: [BAR(200, 120, -8, 150)], shot: { a: -96, p: 0.55 },
    hoops: [h(0.8833, 100, { order: 1 }), h(1.975, 100, { order: 2 })], portal: { t: 2.325, r: 30 }, dust: [d(0.5), d(1.6)] },
  { id: 28, name: 'Count Three', guide: 4, planets: [P(250, 300, 26, 3.4, 27), P(100, 180, 22, 2.2, 28)], shot: { a: -105, p: 0.55 },
    hoops: [h(0.4, 88, { order: 1 }), h(0.95, 88, { order: 2 }), h(1.45, 88, { order: 3 })], portal: { t: 1.95, r: 28 }, dust: [d(0.7), d(1.2)] },
  { id: 29, name: 'Rebound Order', guide: 2, bend: 100, bumpers: [BAR(318, 320, 100, 110)], planets: [P(110, 200, 22, 2.6, 29)], shot: { a: -66, p: 0.58 },
    hoops: [h(0.35, 90, { order: 1 }), h(0.85, 90, { order: 2 }), h(1.35, 90)], portal: { t: 1.75, r: 28 }, dust: [d(0.6), d(1.1)] },
  { id: 30, name: 'Clockwork', guide: 4, hard: 'hard', bend: 140, planets: [P(180, 330, 30, 5.0, 30)], rocks: [R(60, 150, 14), R(300, 150, 14), R(180, 140, 14)], shot: { a: -55, p: 0.52 },
    hoops: [h(0.45, 74, { order: 1 }), h(1.0, 74, { order: 2 }), h(1.5, 74, { order: 3 })], portal: { t: 2.0, r: 26 }, dust: [d(0.8), d(1.35), d(1.85)] },
  { id: 31, name: 'Soft Landing', guide: 4, planets: [P(90, 260, 24, 2.4, 31), P(270, 260, 24, 2.4, 32)], shot: { a: -90, p: 0.55 },
    hoops: [h(0.45, 96), h(0.95, 96)], portal: { t: 1.4, r: 32 }, dust: [d(0.7), d(1.15)] },
  { id: 32, name: 'Nebula', guide: 2, tip: 'Nebulae slow your comet down. Slow comets bend more.',
    nebulae: [NEB(180, 380, 70, 1.4)], planets: [P(280, 220, 26, 3.4, 33)], shot: { a: -88, p: 0.62 },
    hoops: [h(0.65, 96), h(1.3, 96)], portal: { t: 1.95, r: 30 }, dust: [d(0.35), d(1.0)] },
  { id: 33, name: 'Mist Bend', guide: 4, nebulae: [NEB(120, 260, 60, 1.6)], planets: [P(240, 160, 24, 3.0, 34)], rocks: [R(260, 380, 16)], shot: { a: -100, p: 0.62 },
    hoops: [h(0.45, 90), h(1.0, 90), h(1.55, 90)], portal: { t: 2.0, r: 28 }, dust: [d(0.75), d(1.3)] },
  { id: 34, name: 'Fog Gate', guide: 4, nebulae: [NEB(260, 300, 60, 1.8)], worms: [WORM(100, 450, 260, 300, 20)], planets: [P(130, 170, 26, 3.2, 35)], shot: { a: -100, p: 0.5 },
    hoops: [h(0.55, 88), h(1.15, 88, { dir: true })], portal: { t: 1.75, r: 28 }, dust: [d(0.2), d(0.85)] },
  { id: 35, name: 'Deep Fog', guide: 0.8, hard: 'hard', nebulae: [NEB(180, 300, 80, 1.5)], planets: [P(70, 190, 24, 3.2, 36), P(290, 420, 22, 2.6, 37)], rocks: [R(260, 150, 14)], shot: { a: -80, p: 0.66 },
    hoops: [h(0.4, 70), h(0.95, 70, { dir: true }), h(1.5, 70)], portal: { t: 2.05, r: 26 }, dust: [d(0.7), d(1.25), d(1.8)] },
  // round 13 (D66): the rest after Deep Fog. Was one strong planet whose wins were a thin lob only; now two weak
  // planets off centre and room to aim (ease), so it plays as a rest
  { id: 36, name: 'Calm Water', guide: 2, ease: 2.2, planets: [P(95, 330, 24, 1.8, 38), P(265, 210, 22, 1.6, 39)], shot: { a: -75.1, p: 0.64 },
    hoops: [h(0.37, 96), h(0.91, 96)], portal: { t: 1.4, r: 32 }, dust: [d(0.64), d(1.16)] },
  { id: 37, name: 'Switchboard', bend: 90, worms: [WORM(70, 440, 290, 230, 20)], bumpers: [BAR(170, 110, 8, 110)], planets: [P(190, 360, 22, 2.0, 39)], shot: { a: -118, p: 0.5 },
    hoops: [h(0.65, 88), h(1.2, 88)], portal: { t: 1.75, r: 28 }, dust: [d(0.3), d(0.95)] },
  { id: 38, name: 'Event Horizon', guide: 3, tip: 'Black holes pull hard. Touch the core and the comet is gone.',
    planets: [HOLE(180, 300, 6.5)], shot: { a: -76, p: 0.55 },
    hoops: [h(0.45, 92), h(0.95, 92)], portal: { t: 1.55, r: 30 }, dust: [d(0.7), d(1.25)] },
  { id: 39, name: 'Gravity Well', guide: 4, bend: 100, planets: [HOLE(120, 260, 6), REP(270, 380, 22, 2.4)], shot: { a: -90, p: 0.6 },
    hoops: [h(0.4, 88), h(0.9, 88, { dir: true }), h(1.35, 88)], portal: { t: 1.8, r: 28 }, dust: [d(0.65), d(1.1)] },
  { id: 40, name: 'Singularity', guide: 2.5, hard: 'hard', planets: [HOLE(180, 280, 8), P(60, 470, 18, 1.4, 40)], rocks: [R(300, 420, 14), R(60, 150, 14)], nebulae: [NEB(270, 170, 50, 1.4)], shot: { a: -70, p: 0.6 },
    hoops: [h(0.35, 68), h(0.75, 68, { order: 1 }), h(1.15, 68, { order: 2 }), h(1.5, 68, { order: 3 })], portal: { t: 1.85, r: 26 }, dust: [d(0.6), d(1.05), d(1.55)] },

  // ---- Constellation 5: the Hoop (41 to 50): everything together
  // round 13 (D66): an earlier first hoop and a firmer planned pull, the rest after Singularity
  { id: 41, name: 'Old Friends', guide: 2, bend: 60, planets: [P(110, 300, 26, 3.0, 41)], bumpers: [BAR(318, 220, 100, 110)], shot: { a: -75.7, p: 0.68 },
    hoops: [h(0.23, 92), h(0.79, 92)], portal: { t: 1.35, r: 30 }, dust: [d(0.48), d(1.04)] },
  { id: 42, name: 'Crossroads', guide: 2, bend: 40, worms: [WORM(280, 470, 80, 260, 22)], planets: [REP(235, 330, 22, 2.4), P(90, 170, 22, 2.6, 42)], shot: { a: -100, p: 0.55 },
    hoops: [h(0.55, 86, { order: 1 }), h(1.05, 86, { order: 2 })], portal: { t: 1.6, r: 28 }, dust: [d(0.3), d(0.8)] },
  { id: 43, name: 'Lantern Walk', guide: 2.5, nebulae: [NEB(100, 380, 60, 1.4)], planets: [HOLE(250, 250, 5.5)], shot: { a: -100, p: 0.58 },
    hoops: [h(0.45, 86), h(0.95, 86, { dir: true }), h(1.45, 86)], portal: { t: 1.9, r: 28 }, dust: [d(0.7), d(1.2)] },
  { id: 44, name: 'Slalom', guide: 2.5, rocks: [R(120, 470, 14), R(240, 400, 14), R(120, 320, 14), R(240, 240, 14), R(120, 160, 14)], planets: [P(330, 330, 20, 2.0, 43), P(30, 280, 20, 2.0, 44)], shot: { a: -86, p: 0.62 },
    hoops: [h(0.35, 84), h(0.75, 84), h(1.15, 84)], portal: { t: 1.55, r: 28 }, dust: [d(0.55), d(0.95)] },
  { id: 45, name: 'Grand Tour', guide: 2.5, bend: 90, hard: 'hard', worms: [WORM(300, 470, 60, 330, 18)], bumpers: [BAR(250, 105, 12, 100)], planets: [P(180, 250, 28, 3.8, 45)], rocks: [R(180, 420, 16)], shot: { a: -140, p: 0.55 },
    hoops: [h(0.6, 66, { order: 1 }), h(1.05, 66, { order: 2, dir: true }), h(1.55, 66, { order: 3 })], portal: { t: 2.05, r: 25 }, dust: [d(0.3), d(0.85), d(1.3)] },
  { id: 46, name: 'Breathe', guide: 3, planets: [P(180, 330, 30, 3.6, 46)], shot: { a: -105, p: 0.5 },
    hoops: [h(0.5, 92), h(1.1, 92)], portal: { t: 1.7, r: 30 }, dust: [d(0.8), d(1.4)] },
  { id: 47, name: 'Undertow', guide: 1.25, nebulae: [NEB(180, 200, 70, 1.5)], bend: 50, planets: [P(80, 380, 24, 3.0, 47), REP(280, 300, 22, 2.6)], shot: { a: -95, p: 0.66 },
    hoops: [h(0.35, 82), h(0.75, 82, { dir: true }), h(1.15, 82), h(1.55, 82)], portal: { t: 1.85, r: 27 }, dust: [d(0.65), d(1.2)] },
  { id: 48, name: 'Two Doors', guide: 4, worms: [WORM(80, 450, 280, 160, 20), WORM(280, 450, 80, 300, 20)], rocks: [R(180, 300, 18)], planets: [P(180, 150, 22, 2.4, 48)], shot: { a: -60, p: 0.5 },
    hoops: [h(0.55, 84, { order: 1 }), h(1.05, 84, { order: 2 })], portal: { t: 1.55, r: 27 }, dust: [d(0.3), d(0.8)] },
  { id: 49, name: 'Dark Garden', guide: 3, planets: [HOLE(120, 200, 6), P(260, 340, 24, 3.0, 49)], bend: 110, nebulae: [NEB(110, 420, 50, 1.4)], shot: { a: -100, p: 0.55 },
    hoops: [h(0.45, 80), h(0.95, 80, { order: 1 }), h(1.45, 80, { order: 2 })], portal: { t: 1.95, r: 27 }, dust: [d(0.7), d(1.2)] },
  { id: 50, name: 'The Last Hoop', guide: 2.5, bend: 200, hard: 'super', planets: [HOLE(180, 330, 7), P(70, 160, 20, 2.0, 50), REP(300, 180, 20, 2.0)], worms: [WORM(300, 480, 60, 420, 18)], bumpers: [BAR(180, 100, 0, 90)], nebulae: [NEB(260, 300, 45, 1.3)], shot: { a: -40, p: 0.55 },
    hoops: [h(0.5, 64, { order: 1 }), h(0.95, 64, { order: 2, dir: true }), h(1.4, 64, { order: 3 }), h(1.85, 64)], portal: { t: 2.3, r: 24 }, dust: [d(0.3), d(0.75), d(1.2), d(1.65)] }
];
