/* Drafts for the optional boards: Observatory, Celestial Atlas and Starforge. A draft is a hand
   made layout plus what the flight must do. tools/side-bake.js finds the calmest flight that does
   it with the game's own physics, puts the hoops and the beacon on it, and measures the result.
   T: seconds to the beacon. need: warps, bumps, turn (degrees), slow (seconds inside a nebula).
   hoops: f = share of the flight. want: the aim window to aim for, in degrees. */
'use strict';
const P = (x, y, r, m, look) => ({ x, y, r, m, look: look || 1 });
const R = (x, y, r) => ({ x, y, r });
const REP = (x, y, r, m) => ({ x, y, r, m: -m, kind: 'repel' });
const HOLE = (x, y, m) => ({ x, y, r: 9, m, kind: 'hole' });
const BAR = (x, y, a, len) => ({ x, y, a, len: len || 90 });
const WORM = (ax, ay, bx, by, r) => ({ ax, ay, bx, by, r: r || 22 });
const NEB = (x, y, r, k) => ({ x, y, r, k: k || 1.6 });
const h = (f, w, o) => Object.assign({ f, w: w || 96 }, o);
const one = { dir: true };

/* Observatory: ten studies. kind names the idea; mark is the optional finer goal. */
const OBSERVATORY = [
  { id: 'o1', name: 'The Long Breath', kind: 'One flight', T: 1.9, want: 3.2, need: { turn: 100 },
    brief: 'Four hoops, one unbroken curve.', planets: [P(110, 400, 26, 3.4, 3), P(250, 220, 30, 4.4, 7)], hoops: [h(.2), h(.45), h(.66), h(.84)] },
  { id: 'o2', name: 'Two Doors', kind: 'Two routes', T: 1.5, want: 4, mirror: true, need: { turn: 25 },
    brief: 'Pass the planet on either side. Both ways reach the beacon.', planets: [P(180, 340, 30, 3.4, 5)], top: { hoop: [180, 170, 0, 120], portal: [180, 112, 32] } },
  { id: 'o3', name: 'Through the Needle', kind: 'Wormhole', T: 1.6, want: 3.5, need: { warps: 1, turn: 20 },
    brief: 'Your speed and direction survive the jump. Choose them before you enter.', planets: [P(245, 200, 26, 3.4, 9)], worms: [WORM(95, 420, 110, 250, 26)], hoops: [h(.3), h(.75)] },
  { id: 'o4', name: 'Angle of Return', kind: 'Reflection', T: 1.6, want: 3.5, need: { bumps: 1, turn: 40 },
    brief: 'What arrives at the bar leaves at the same angle.', bumpers: [BAR(285, 300, 90, 130)], rocks: [R(180, 330, 18)], hoops: [h(.3), h(.75)] },
  { id: 'o5', name: 'Push and Pull', kind: 'Two forces', T: 1.7, want: 3.5, need: { turn: 50 },
    brief: 'One body bends you in, the other bends you out.', planets: [P(110, 330, 28, 4, 4), REP(260, 270, 24, 3)], hoops: [h(.28), h(.55), h(.8)] },
  { id: 'o6', name: 'Slow Water', kind: 'Speed', T: 2.3, want: 3.2, need: { slow: .35, turn: 60 },
    brief: 'The cloud takes your speed. Gravity takes over where it does.', nebulae: [NEB(170, 390, 62, 1.7)], planets: [P(255, 235, 28, 3.4, 8)], hoops: [h(.25), h(.6), h(.82)] },
  { id: 'o7', name: 'Echo Chamber', kind: 'Two bounces', T: 1.8, want: 3, need: { bumps: 2 },
    brief: 'Plan the second bounce before the first.', bumpers: [BAR(300, 390, 90, 130), BAR(60, 270, 90, 130)], rocks: [R(180, 420, 16)], hoops: [h(.22), h(.52), h(.8)] },
  { id: 'o8', name: 'The Dark Turn', kind: 'Strong gravity', T: 1.8, want: 2.8, need: { turn: 70 },
    brief: 'Close enough to turn, far enough to leave.', planets: [HOLE(190, 290, 5)], hoops: [h(.35), h(.62), h(.84)] },
  { id: 'o9', name: 'Folded Sky', kind: 'Wormhole and bar', T: 1.9, want: 2.8, need: { warps: 1, bumps: 1 },
    brief: 'The jump moves you. The bar turns you.', worms: [WORM(270, 420, 90, 330, 26)], bumpers: [BAR(200, 150, 0, 150)], hoops: [h(.2), h(.55), h(.85)] },
  { id: 'o10', name: 'The Observatory', kind: 'Everything together', T: 2.3, want: 2.6, need: { warps: 1, turn: 45 },
    brief: 'Pull, push, jump. Read the whole sky, then let go once.', planets: [P(95, 400, 24, 3, 2), REP(285, 330, 20, 2)], worms: [WORM(190, 330, 250, 200, 24)], hoops: [h(.22), h(.6), h(.84)] },
];

/* Atlas: four weeks of seven. Each week starts gently and ends a little deeper. */
const wk = (list) => list;
const ATLAS = [
  ...wk([ // week 1, the Paper Boat: gravity, repulsion, rocks
    { name: 'Morning Drift', T: 1.4, want: 6, planets: [P(250, 330, 24, 2, 1)], need: { turn: 12 }, hoops: [h(.5, 110)] },
    { name: 'The Harbour Wall', T: 1.3, want: 5, rocks: [R(180, 330, 20), R(130, 320, 14)], planets: [P(80, 200, 22, 1.8, 4)], need: { turn: 15 }, hoops: [h(.35, 104), h(.75, 104)] },
    { name: 'Blue Lantern', T: 1.4, want: 7, planets: [REP(180, 300, 24, 2.4)], need: { turn: 25 }, hoops: [h(.32, 104), h(.75, 104)] },
    { name: 'Twin Anchors', T: 1.5, want: 5, planets: [P(90, 360, 22, 2.2, 6), P(280, 240, 22, 2.2, 8)], need: { turn: 35 }, hoops: [h(.33, 100), h(.72, 100)] },
    { name: 'A Wide Tack', T: 1.7, want: 4.5, planets: [P(180, 310, 32, 4.2, 9)], need: { turn: 80 }, hoops: [h(.4, 100), h(.76, 100)] },
    { name: 'Between Tides', T: 1.6, want: 4.5, planets: [P(95, 280, 24, 2.8, 2), REP(275, 330, 20, 2)], rocks: [R(190, 210, 14)], need: { turn: 45 }, hoops: [h(.33, 98), h(.74, 98)] },
    { name: 'Safe Shore', T: 1.9, want: 4.2, planets: [P(240, 390, 26, 3.2, 11), P(110, 210, 26, 3.2, 12)], need: { turn: 90 }, hoops: [h(.25, 98), h(.55, 98), h(.8, 98)] },
  ]),
  ...wk([ // week 2, the Snail: one-way hoops, wormholes
    { name: 'Soft Start', T: 1.4, want: 6, planets: [P(100, 330, 24, 2.2, 3)], need: { turn: 15 }, hoops: [h(.55, 110)] },
    { name: 'The Doorstep', T: 1.4, want: 5.5, worms: [WORM(180, 420, 180, 250, 30)], planets: [P(290, 200, 20, 1.6, 5)], need: { warps: 1 }, hoops: [h(.75, 108)] },
    { name: 'This Way Home', T: 1.6, want: 5, planets: [P(190, 300, 28, 3.8, 7)], need: { turn: 70 }, hoops: [h(.4, 104), h(.75, 104, one)] },
    { name: 'Spiral Stair', T: 1.6, want: 4.6, worms: [WORM(100, 400, 260, 330, 28)], planets: [P(140, 220, 24, 2.6, 10)], need: { warps: 1, turn: 25 }, hoops: [h(.28, 100), h(.76, 100)] },
    { name: 'Slow and Certain', T: 1.7, want: 4.5, planets: [P(110, 390, 24, 2.8, 13), REP(250, 260, 22, 2.2)], need: { turn: 50 }, hoops: [h(.32, 98), h(.74, 98, one)] },
    { name: 'Shell Game', T: 1.6, want: 4.3, worms: [WORM(265, 420, 90, 350, 27)], rocks: [R(180, 350, 16)], planets: [P(230, 200, 22, 2.2, 14)], need: { warps: 1, turn: 15 }, hoops: [h(.28, 98), h(.74, 98)] },
    { name: 'Garden Gate', T: 1.9, want: 4, planets: [P(250, 350, 28, 3.8, 15), P(100, 230, 22, 2.4, 1)], need: { turn: 90 }, hoops: [h(.25, 98), h(.52, 98), h(.8, 98, one)] },
  ]),
  ...wk([ // week 3, the Umbrella: bounce bars, numbered hoops
    { name: 'First Drops', T: 1.4, want: 6, planets: [REP(100, 320, 22, 1.8)], need: { turn: 10 }, hoops: [h(.55, 110)] },
    { name: 'Off the Awning', T: 1.4, want: 5.5, bumpers: [BAR(270, 340, 90, 150)], need: { bumps: 1 }, hoops: [h(.75, 108)] },
    { name: 'One, Two', T: 1.6, want: 4.8, planets: [P(180, 330, 28, 3.4, 4)], need: { turn: 60 }, hoops: [h(.35, 100, { order: 1 }), h(.74, 100, { order: 2 })] },
    { name: 'Puddle Jump', T: 1.6, want: 4.6, bumpers: [BAR(90, 330, 90, 140)], planets: [P(270, 230, 22, 2.4, 6)], need: { bumps: 1, turn: 20 }, hoops: [h(.28, 100), h(.76, 100)] },
    { name: 'Under the Eaves', T: 1.5, want: 4.4, bumpers: [BAR(200, 190, 20, 150)], need: { bumps: 1 }, rocks: [R(110, 380, 16)], hoops: [h(.35, 98), h(.78, 98)] },
    { name: 'Counting Rain', T: 1.8, want: 4.2, planets: [P(240, 380, 24, 3, 8), P(115, 230, 24, 3, 9)], need: { turn: 80 }, hoops: [h(.25, 98, { order: 1 }), h(.52, 98, { order: 2 }), h(.8, 98, { order: 3 })] },
    { name: 'Clear Weather', T: 1.8, want: 4, bumpers: [BAR(290, 330, 90, 150)], planets: [P(110, 250, 26, 3, 12)], need: { bumps: 1, turn: 40 }, hoops: [h(.24, 98), h(.55, 98), h(.8, 98)] },
  ]),
  ...wk([ // week 4, the Sleeping Cat: nebulae, black holes, small mixes
    { name: 'Quiet Paws', T: 1.5, want: 6, planets: [P(260, 300, 24, 2.2, 2)], need: { turn: 15 }, hoops: [h(.55, 110)] },
    { name: 'Warm Cloud', T: 1.9, want: 5, nebulae: [NEB(180, 380, 66, 1.3)], need: { slow: .25 }, planets: [P(90, 210, 22, 1.6, 3)], hoops: [h(.7, 106)] },
    { name: 'The Dark Window', T: 1.6, want: 4.8, planets: [HOLE(200, 310, 3)], need: { turn: 45 }, hoops: [h(.35, 102), h(.76, 102)] },
    { name: 'Dream Door', T: 1.7, want: 4.5, worms: [WORM(100, 400, 250, 300, 28)], nebulae: [NEB(240, 210, 50, 1)], need: { warps: 1 }, hoops: [h(.28, 100), h(.72, 100)] },
    { name: 'Curled Tail', T: 1.9, want: 4.2, planets: [P(180, 300, 34, 5, 13)], need: { turn: 90 }, hoops: [h(.38, 98), h(.62, 98), h(.82, 98)] },
    { name: 'Soft Landing', T: 1.8, want: 4.2, bumpers: [BAR(75, 330, 90, 140)], nebulae: [NEB(230, 260, 52, 1.2)], need: { bumps: 1, slow: .1 }, hoops: [h(.25, 98), h(.8, 98)] },
    { name: 'Until Morning', T: 2, want: 4.5, planets: [HOLE(110, 340, 2.6), P(260, 240, 24, 2.8, 15)], need: { turn: 90 }, hoops: [h(.28, 98), h(.55, 98), h(.82, 98)] },
  ]),
].map((d, i) => Object.assign({ id: 'a' + (i + 1) }, d));

/* First meetings: one short board for each mechanic, for a player the campaign has not shown it to. */
const INTROS = [
  { id: 'i-gravity', rule: 'gravity', name: 'Gravity', say: 'Planets pull. Aim beside this one and watch the path bend.', T: 1.2, want: 9, planets: [P(260, 330, 26, 2.4, 1)], need: { turn: 14 }, hoops: [] },
  { id: 'i-repel', rule: 'repel', name: 'Repulsion', say: 'Blue bodies push. Let this one steer you.', T: 1.2, want: 9, planets: [REP(200, 330, 24, 2.2)], need: { turn: 20 }, hoops: [] },
  { id: 'i-rock', rule: 'rock', name: 'Asteroids', say: 'Asteroids end a flight. Go around.', T: 1.1, want: 9, rocks: [R(180, 340, 22)], planets: [P(300, 300, 18, 1.4, 2)], need: { turn: 6 }, hoops: [] },
  { id: 'i-direction', rule: 'direction', name: 'One-way hoops', say: 'The arrow shows which way to cross.', T: 1.1, want: 9, need: {}, planets: [P(90, 300, 20, 1.4, 5)], hoops: [h(.5, 130, one)] },
  { id: 'i-wormhole', rule: 'wormhole', name: 'Wormholes', say: 'Go in one ring, come out of its twin at the same speed.', T: 1.2, want: 8, worms: [WORM(180, 420, 250, 300, 34)], need: { warps: 1 }, hoops: [] },
  { id: 'i-bounce', rule: 'bounce', name: 'Bounce bars', say: 'A bar turns you like light on a mirror.', T: 1.2, want: 8, bumpers: [BAR(280, 360, 90, 170)], need: { bumps: 1 }, hoops: [] },
  { id: 'i-order', rule: 'order', name: 'Numbered hoops', say: 'Light 1 before 2.', T: 1.2, want: 8, need: {}, planets: [P(280, 330, 20, 1.4, 6)], hoops: [h(.35, 130, { order: 1 }), h(.72, 130, { order: 2 })] },
  { id: 'i-nebula', rule: 'nebula', name: 'Nebulae', say: 'A cloud slows you down. Pull a little harder.', T: 1.6, want: 9, nebulae: [NEB(180, 370, 64, 1.2)], need: { slow: .2 }, hoops: [] },
  { id: 'i-hole', rule: 'hole', name: 'Black holes', say: 'A small dark core with a strong pull. Pass beside it.', T: 1.3, want: 8, planets: [HOLE(250, 320, 2.6)], need: { turn: 25 }, hoops: [] },
];

/* Starforge: parts the player may move. zone: where parts may stand [x0, y0, x1, y1].
   The answer stands in parts[].at; the player finds them at parts[].from. */
const A = (at, from, o) => Object.assign({ type: 'anchor', at, from }, o);
const C = (at, from, o) => Object.assign({ type: 'crystal', at, from }, o);
const M = (at, from, a, fromA, o) => Object.assign({ type: 'bar', at, from, a, fromA: fromA == null ? 0 : fromA }, o);
const FORGE = [
  { id: 'f1', tier: 1, name: 'First Weight', say: 'Drag the gravity anchor. Its pull bends the flight.', T: 1.5, want: 6, block: [R(180, 250, 24)], parts: [A([180, 348], [276, 492])], need: { turn: 50 }, hoops: [h(.42, 104)] },
  { id: 'f2', tier: 1, name: 'First Mirror', say: 'Move the bar, then turn it with the arrows.', T: 1.4, want: 6, block: [R(180, 300, 24)], parts: [M([288, 336], [96, 468], 90, 0)], need: { bumps: 1 }, hoops: [h(.75, 110)] },
  { id: 'f3', tier: 1, name: 'First Crystal', say: 'The crystal pushes. Put it where the flight should turn away.', T: 1.3, want: 6, block: [R(270, 330, 18)], parts: [C([204, 348], [84, 480])], need: { turn: 25 }, hoops: [h(.6, 108)] },
  { id: 'f4', tier: 1, name: 'A Pair of Hands', say: 'Two parts. One turns you in, the other sends you on.', T: 1.6, want: 5, parts: [A([96, 384], [276, 480]), C([264, 264], [84, 480])], need: { turn: 50 }, hoops: [h(.35, 104), h(.75, 104)] },
  { id: 'f5', tier: 2, name: 'Corner Light', T: 1.6, want: 4.5, block: [R(180, 390, 18), R(180, 240, 18)], parts: [M([300, 372], [84, 456], 90, 45), A([120, 216], [276, 480])], need: { bumps: 1, turn: 30 }, hoops: [h(.3, 100), h(.76, 100)] },
  { id: 'f6', tier: 2, name: 'The Long Way', T: 1.9, want: 4.5, block: [R(180, 180, 20)], parts: [A([180, 324], [60, 480]), A([276, 216], [300, 480])], need: { turn: 60 }, hoops: [h(.32, 100), h(.58, 100), h(.82, 100)] },
  { id: 'f7', tier: 2, name: 'Borrowed Door', T: 1.6, want: 4.5, worms: [WORM(100, 400, 250, 320, 28)], parts: [A([156, 192], [276, 480])], need: { warps: 1, turn: 25 }, hoops: [h(.28, 100), h(.76, 100)] },
  { id: 'f8', tier: 2, name: 'Double Reflection', T: 1.8, want: 4, block: [R(180, 420, 16)], parts: [M([300, 396], [84, 480], 90, 0), M([60, 276], [276, 480], 90, 0)], need: { bumps: 2 }, hoops: [h(.5, 100), h(.8, 100)] },
  { id: 'f9', tier: 2, name: 'Quiet Pressure', T: 1.6, want: 4.5, planets: [P(110, 250, 24, 2.8, 7)], parts: [C([252, 324], [84, 480]), C([204, 144], [276, 480])], need: { turn: 40 }, hoops: [h(.34, 104), h(.74, 104)] },
  { id: 'f10', tier: 3, name: 'Three Voices', T: 2, want: 3.6, parts: [A([96, 396], [60, 492]), M([288, 288], [180, 456], 90, 0), C([120, 180], [300, 492])], need: { bumps: 1, turn: 50 }, hoops: [h(.25, 98), h(.55, 98), h(.82, 98)] },
  { id: 'f11', tier: 3, name: 'Night Current', T: 2.1, want: 3.6, nebulae: [NEB(180, 340, 54, 1.2)], parts: [A([276, 264], [60, 480]), A([84, 216], [300, 480])], need: { turn: 50, slow: .12 }, hoops: [h(.28, 98), h(.6, 98), h(.84, 98)] },
  { id: 'f12', tier: 3, name: 'Your Own Sky', T: 1.9, want: 3.4, worms: [WORM(276, 408, 84, 384, 26)], parts: [A([192, 276], [180, 492]), M([300, 180], [60, 492], 90, 0), C([84, 168], [300, 492])], need: { warps: 1, turn: 60 }, hoops: [h(.22, 98), h(.55, 98), h(.8, 98)] },
];
module.exports = { OBSERVATORY, ATLAS, INTROS, FORGE };
