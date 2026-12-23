# The Boutique Window

Part of Shop style. Twelve small arranging puzzles, and a shop window the player decorates freely. In development: open the game with `?flags=window:1`.

| Topic | Rule |
|---|---|
| Where | A row in Home, Shelf, Shop style. No page of its own at Home. |
| Opens | With the first finished perfume (Level 10), like the rest of Shop style |
| Balance | 4 puzzles. Weight times distance from the cord must be equal on both sides. |
| Boutique brief | 4 puzzles. Five places and up to four wishes from a customer: shape, color, scent family. |
| Presentation | 4 puzzles. A whole gift in one box. Objects can be turned, and later glass may not touch glass. |
| Order | The first of each kind is open from the start. Vito asks after Level 21, Ambrose after Level 31. |
| Answers | Every puzzle has at least two. Any arrangement that meets the wishes counts. |
| Hints | First a thought in words, then one object at a time. Free, no limit. |
| Reward | Each puzzle adds its object to the free display. 4 at the start, 16 in the end. No petals. |
| Free display | After the first puzzle of each kind. Five places. Perfumes from the Atelier can stand there too. |

Move an object by dragging, or tap it and tap a place. With a keyboard: Enter, arrows, R to turn, Backspace to put back.

Objects are worked out from the solved puzzles, so none can be paid twice. An unfinished arrangement is kept. The Atelier decides which perfumes are on display (up to three), the window decides where they stand.

Rules and puzzles: `src/window.js`. Drawings: `src/window-art.js`. Screens and touch: `src/window-ui.js`.
Checks: `test/window.test.js` finds every solution of every puzzle. `PART=1 node tools/browser/window.mjs 390 844` and `PART=2` solve them by touch.
