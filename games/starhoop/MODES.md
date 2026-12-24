# Starhoop: optional modes

All in development and off by default. Turn them on with `?flags=all:1`, or one by one with `observatory:1`, `atlas:1`, `forge:1`, `sky:1`, `creator:1`, `motion:1`.

| Mode | Opens after | What it is | What it gives |
|---|---|---|---|
| Observatory | Level 50 | Ten studies in precise flying: one shot, two routes, doors, bumpers, pull and push | A gold ring and personal records |
| Celestial Atlas | Level 14 | One board a day from a fixed round of 28, the same for everyone on that date | A fragment. Seven make an original constellation |
| Starforge | Level 24 | Twelve boards where the player moves anchors, bars and crystals first, and a free forge | An artifact for each board, a trail for each group |
| Living Sky | Level 10 | The player's own night: constellations, fragments, artifacts and kept flights to arrange, replay and hear | A picture, only if the player saves one |
| Starforge Creator | Level 24 to make, any time to play | The player arranges a whole sky, proves it with a flight, names it and sends it as a code or a link | Up to 24 own skies and 40 from others |
| Celestial Motion (experimental) | Level 20 | 18 boards in a sky that moves by a fixed rule: the player reads it, sets the launch moment, then pulls | None yet, only the best flight count |

## Rules

| Topic | Rule |
|---|---|
| Physics | The campaign's own `js/sim.js`. No second engine. |
| Cost | Flights are free. No comets, Stardust or Long Sight are spent or paid. |
| Time | No streak and no countdown. A missed Atlas day waits in the Atlas for good. |
| Date | The calendar date on the player's device decides the board. No connection is needed. |
| New mechanics | A board that uses something the player has not met starts with one short practice board. |
| Placing parts | Parts snap to a 12 unit grid, bars to 15 degrees. A part dropped in a bad place moves to the nearest free one. |
| Kept flights | A board, an angle and a pull, up to 24. The physics draws the same line every time. |
| Pictures and sounds | Made on the device. Nothing is sent anywhere. |

## Changing a board

1. Edit `tools/side-drafts.js`.
2. Run `node tools/side-bake.js` (about 45 seconds). It finds a solution, measures how much the aim and the pull may be off, and writes `js/puzzles.js`. `--search` also tries small moves of the pieces.
3. Run `node --test tests/side.test.js`, then `node tools/browser/modes.mjs OBSERVATORY` (or `ATLAS`, `FORGE`) from the top folder.

## Starforge Creator

| Topic | Rule |
|---|---|
| Pieces | One launch pad, one beacon, 1 to 4 hoops, up to 8 pieces. Each piece opens with the campaign level that teaches it. |
| Keeping a sky | Only after the maker flies it to the beacon. That flight travels in the code. |
| Fairness | The proof must also win a twentieth of a degree to each side, so it does not hang on one exact number. |
| Code | `SH1.` and at most 260 characters: version, places, turns, proof, name, check bytes (`js/skycode.js`). The same sky always gives the same code. |
| Opening a code | Length and alphabet first, then every field by range, then room between pieces, then the proof is flown again. One failure and nothing is kept. |
| Name | 24 letters, digits, spaces and `! ? , ' -`. Shown as text only. There is no word filter: a name is as private as the message it was sent in. |
| Link | The code sits after `#`, so the browser does not send it to the server. |
| Storage | Its own key, `starhoop.creator`. The campaign save is never written by it, and "Start over" does not remove skies. |

The five examples were built in the editor with a real pointer: `node tools/browser/creator.mjs --examples`. Their layouts come from `tools/skies-design.js`.
Check the whole flow in two separate browser profiles: `node tools/browser/creator.mjs 390 844` (or `1280 800` for a mouse).

## Celestial Motion

| Mechanic | What moves | What the player sees before flying |
|---|---|---|
| Orbital Gates | Hoops go round a dotted path at a steady pace | Beads for the next half seconds, and a pale hoop where the gate will be when the comet arrives |
| Gravity Pulses | A planet pulls or pushes in beats | One arc for each beat, as thick as its strength, and a white mark that walks along them |
| Celestial Switches | A star changes a second piece: a bar folds away, a hoop turns, a planet wakes | A line from the star to the piece, and a dashed outline of how it will stand |

- It is not a test of reflexes. The sky waits while the player aims. The launch moment is set on a slider, or with the comma and full stop keys.
- After a miss the moment stays where it was, so one thing can be changed at a time.
- Slow flight plays the same physics steps at half the pace. With reduced motion the sky starts held still.
- Time is counted in physics steps from the start of the round (`js/sim.js`), so the frame rate does not change a flight.
- Each mechanic has three introductory and three advanced boards. The advanced ones open after the first three.
- Storage: its own key, `starhoop.motion`. The campaign save is never written by it.

What a board must forgive (`LIMITS` in `tools/motion-bake.js`, checked in `tests/motion.test.js`):

| | Aim | Launch moment | Pull |
|---|---|---|---|
| Introductory | 7 degrees | 0.6 s | 14% |
| Advanced | 4 degrees | 0.35 s | 8% |

The mechanic must also matter: the same aim fails at half or more of the launch moments, and a switch board cannot be won when any one of its stars is taken away.
Boards: `node tools/motion-bake.js`. Play them all by touch: `node tools/browser/motion.mjs 390 844`.
