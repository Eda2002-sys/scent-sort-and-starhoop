# Starhoop: four optional modes

All in development and off by default. Turn them on with `?flags=all:1`, or one by one with `observatory:1`, `atlas:1`, `forge:1`, `sky:1`.

| Mode | Opens after | What it is | What it gives |
|---|---|---|---|
| Observatory | Level 50 | Ten studies in precise flying: one shot, two routes, doors, bumpers, pull and push | A gold ring and personal records |
| Celestial Atlas | Level 14 | One board a day from a fixed round of 28, the same for everyone on that date | A fragment. Seven make an original constellation |
| Starforge | Level 24 | Twelve boards where the player moves anchors, bars and crystals first, and a free forge | An artifact for each board, a trail for each group |
| Living Sky | Level 10 | The player's own night: constellations, fragments, artifacts and kept flights to arrange, replay and hear | A picture, only if the player saves one |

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
