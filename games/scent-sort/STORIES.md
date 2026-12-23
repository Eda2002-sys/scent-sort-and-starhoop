# Rose Bay Stories

Three short episodes beside the campaign. In development: open the game with `?flags=stories:1` (it also turns on the Atelier and Scent Detective, which the episodes use).

| Episode | Opens after | The player | The choice |
|---|---|---|---|
| Nobody's Baker | Level 22 | blends a perfume for Fia's evening at the theater | who she wants to be that evening |
| The Page That Stuck | Level 32 | works out the smudged notes of a sixth perfume in Celeste's notebook | finish it as she wrote it, or add a line in Elodie's hand |
| The Night of the Lanterns | Level 43 | blends the night Nora was born, for Ambrose | the pier full of lanterns, or the morning after |

| Topic | Rule |
|---|---|
| Where | A row under Home, Shelf |
| What a choice changes | The letter or the blend, the perfume, what people say, the album page and the picture on the shop wall. The third story also remembers the first one. |
| Kept | One page, one picture and one perfume for each story, for good |
| Leaving | Possible at every step. The story waits where it was left. |
| Telling again | Free. A different ending replaces the first one only if the player says so, and never adds a second perfume. A name the player gave stays. |
| Continuity | No episode reveals who M. is or changes a campaign scene |
| Pays | No petals, no hints, no timers |

Text and rules: `src/stories.js`. Pictures: `src/stories-art.js`. Screens: `src/stories-ui.js`.
Checks: `test/stories.test.js`, and `PART=1` or `PART=2 node tools/browser/stories.mjs 390 844`.
