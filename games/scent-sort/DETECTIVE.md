# Scent Detective

An optional side activity. A neighbor describes a memory in a letter, and the player finds the three notes that match it. In development: open the game with `?flags=detective:1` (it also turns on the Perfume Atelier, where its gifts are used).

| Topic | Rule |
|---|---|
| Where | The Customer orders tile at Home. The order of the current level is shown on the same page, so there is only one place for orders. |
| Opens | After Level 14, with Marin and Fia. Vito writes from Level 21, Ambrose from Level 31, after Elodie has met them. |
| Letters | 15, five in each tier. Up to three wait at a time and they never expire. |
| Clue | One strength word and one scent word. Both are in the notebook, and no word has two meanings. |
| Strength | a touch of, a hint of: 1 or 2 points. plenty of, full of: 3 or more. above all: more than any other. no, without: 0. |
| Tier 1 | Traits, needed points and current points are shown |
| Tier 2 | The needed points are shown, the notebook tells which trait a word means |
| Tier 3 | Only the letter and the notebook |
| Answers | 11 of the 15 letters accept more than one blend. At most a quarter of the possible blends are right, so luck rarely works. |
| Wrong answer | Costs nothing. Each missed clue says what the blend has and what it needs. |
| Gifts | A journal page for each letter. Rare notes at 4, 8 and 12 letters, Atelier labels at 6, 10 and 15. |

Only the solved letters are saved. Gifts are worked out from their number, so none can be paid twice. Solving a letter again can change the kept answer and pays nothing.

Rules and letters: `src/detective.js`. Screens: `src/detective-ui.js`.
Checks: `test/detective.test.js` tries every possible blend of every letter. `node tools/browser/detective.mjs 390 844` answers all of them by touch (`PART=1` or `PART=2` for half of it, `reduced` for reduced motion).
