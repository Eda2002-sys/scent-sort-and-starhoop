# Scent Sort and Starhoop

Two small mobile web games.

- **Scent Sort**: a sorting puzzle in a perfume shop by the sea. [Play](https://eda2002-sys.github.io/scent-sort-and-starhoop/scent-sort.html)
- **Starhoop**: bend a comet through hoops with gravity. [Play](https://eda2002-sys.github.io/scent-sort-and-starhoop/starhoop.html)

## Where things are

| Path | What it is |
|---|---|
| `games/scent-sort/`, `games/starhoop/` | The only sources. Every change starts here. |
| `dist/` | Builds. Not committed. |
| `index.html`, `scent-sort.html`, `starhoop.html`, `media/` | The public release on GitHub Pages. Never edited by hand. |
| `release.json` | Name and checksums of the public release. The tests fail if a public file changes without it. |

## Commands

| Command | What it does |
|---|---|
| `npm test` | Tests of both games and the release check |
| `npm run build` | Builds `dist/scent-sort/` and `dist/starhoop/` |
| `node tools/browser/campaign.mjs starhoop` | Plays the 50 levels through the real page (`scent-sort --from 1 --to 14` for a part) |
| `node tools/browser/devices.mjs starhoop` | Opens the game on twelve screens, new and with progress |
| `node tools/browser/journey.mjs starhoop` | Checks the play notes, no connection and a return a day later (`PLAYTEST.md`) |
| `node tools/browser/saves.mjs scent-sort` | Opens the game with old, partial and damaged saves |

No packages to install: Node 22 or later, and Google Chrome for the browser checks.

## Saves

Progress lives in the player's browser. Keys never change (`perfumery.save`, `starhoop.v1`), fields are only added, and a damaged field is repaired on its own. See `games/scent-sort/src/save.js`.

## Releasing

1. `npm run build`, then copy the build of one game over its public file.
2. `node tools/check-release.mjs --accept "date and name"`.
3. Open a pull request. Merging it updates the public page.

## Archive

The tag `case-submission-2026-12-16` is the site as it was on 16 December 2026. To get a file back: `git show case-submission-2026-12-16:scent-sort.html`.
