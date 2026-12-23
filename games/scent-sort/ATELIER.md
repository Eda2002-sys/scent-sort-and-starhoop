# The Perfume Atelier

An optional side activity. The player makes a perfume of their own from one top, one heart and one base note, dresses the bottle, names it and keeps it. In development: open the game with `?flags=atelier:1`.

| Topic | Rule |
|---|---|
| Opens | After Level 6. One invitation, then a row under Home, Shelf. |
| Notes | 12: six at the start, then after Levels 10, 13, 16, 20, 24 and 28 |
| Ownership | Worked out from finished levels each time, never stored. A note cannot be paid twice or used up. |
| Character | Five traits. Every note has four points, a blend is their sum. |
| Look | 6 bottles, 4 stoppers, 6 labels, 5 details, all open from the start |
| Signature accords | 24 of the 64 blends have a name of their own and are written in a book when found |
| Kept | Every perfume, no limit. Up to three stand in the shop window. |
| Pays | Nothing. No petals, hints or spare bottles, so it never competes with the levels. |

A perfume is saved before its animation starts. A draft survives leaving the page.

Rules: `src/atelier.js`. Drawings: `src/atelier-art.js`. Screens: `src/atelier-ui.js`.
Checks: `test/atelier.test.js` and `node tools/browser/atelier.mjs 390 844` (add `reduced` for reduced motion).
